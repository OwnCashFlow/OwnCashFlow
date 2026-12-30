#!/usr/bin/env bash
# Saves and restores the data of OwnCashFlow. The service "backup" in compose.yaml runs this script in its container,
# so keep it in the same folder as compose.yaml. Usage, in that folder:
#   docker compose run --rm backup now
#   docker compose run --rm backup restore <file>
set -euo pipefail

# BACKUP_DIR of .env, as the container sees it.
readonly folder=/backups

# A restore fills the first one. Afterwards, the second one is what the first one has replaced.
readonly restoring=owncashflow_restoring replaced=owncashflow_replaced

# The file and the database to remove if the script fails, and what to say then.
unfinished=
unfinished_database=
failure=

finish() {
    local result=$?
    if [[ -n "$unfinished" ]]; then
        rm -f "$unfinished" || true
    fi
    if [[ -n "$unfinished_database" ]]; then
        dropdb --if-exists --force "$unfinished_database" || true
    fi
    if ((result != 0)) && [[ -n "$failure" ]]; then
        echo "$failure The reason is above." >&2
    fi
    exit "$result"
}
trap finish EXIT

# Usage: refuse <reason and what to do>
refuse() {
    echo "$1" >&2
    exit 1
}

# Usage: save <file name>
# A file gets its name only once it is complete and readable. If anything fails before, the script ends and
# nothing is left of the file. Don't call this in a condition, such as after "if": Bash would then ignore failures.
save() {
    local file="$folder/$1" partial="$folder/$1.partial"
    unfinished="$partial"

    # Only the owner may read the file, from the first byte on.
    umask 077
    # Without the sign-in sessions, so that nobody can use one from a backup. Their empty tables are included.
    pg_dump --format=custom --file="$partial" \
        --exclude-table-data='spring_session' --exclude-table-data='spring_session_attributes'
    # Reads all of the data. With --list, it would read only the table of contents.
    pg_restore --file=/dev/null "$partial"
    mv "$partial" "$file"
    unfinished="$file"
    # This script runs as root, but the files belong to whoever owns the folder. This comes last: in a shared
    # folder with the sticky bit, root without all its rights can't rename or remove the files of others.
    chown "$(stat -c %u:%g "$folder")" "$file"
    unfinished=
}

# Usage: query <database> <SQL>
query() {
    psql --no-psqlrc --quiet --tuples-only --no-align --set=ON_ERROR_STOP=1 --dbname="$1" --command="$2"
}

# Usage: refuse_running_app
refuse_running_app() {
    local attempt
    # The health check of the database connects too, but only for a moment. The app stays connected.
    for ((attempt = 0; attempt < 5; attempt++)); do
        if [[ "$(query postgres "SELECT count(*) FROM pg_stat_activity
                WHERE datname = '$PGDATABASE' AND backend_type = 'client backend'")" == 0 ]]; then
            return
        fi
        sleep 1
    done
    refuse "The app is still connected to the database. Stop it with: docker compose stop backend"
}

# Usage: schema_version <database>
# Prints the version, such as 1.10, or nothing if the database has none.
schema_version() {
    if [[ "$(query "$1" "SELECT to_regclass('public.flyway_schema_history') IS NOT NULL")" == t ]]; then
        query "$1" "SELECT array_to_string(max(string_to_array(version, '.')::int[]), '.')
            FROM flyway_schema_history WHERE success"
    fi
}

# Usage: restore <file name>
# Works on a second database, so the present data stays as it is until the two are swapped at the end.
# Don't call this in a condition, for the same reason as save.
restore() {
    local file="$folder/$1" taken_at present_version backup_version newest saved_name

    # The backend accepts nothing else either.
    if [[ "$ACTION_LOG" != on && "$ACTION_LOG" != off ]]; then
        refuse "ACTION_LOG in .env must be \"on\" or \"off\"."
    fi
    if [[ "$1" == */* ]]; then
        refuse "Give only the name of the file, without a folder. It has to be in the folder for backups."
    fi
    if [[ ! -f "$file" ]]; then
        refuse "There is no file \"$1\" in the folder for backups. Check its name, or put it there."
    fi
    # From the file itself, because it may have been renamed.
    taken_at=$(pg_restore --list "$file" |
        sed -nE 's/^; Archive created at ([0-9-]{10}) ([0-9:]{8}) UTC$/\1T\2Z/p') && [[ -n "$taken_at" ]] ||
        refuse "\"$1\" is damaged or not a backup of OwnCashFlow. Use another one."
    refuse_running_app
    present_version=$(schema_version "$PGDATABASE")
    if [[ -z "$present_version" ]]; then
        refuse "The database is still empty. Start the app once with \"docker compose up --detach --wait\", stop it with \"docker compose stop backend\", and try again."
    fi

    echo "Loading $1"
    # Left behind if an earlier restore was interrupted. All they contain is also in a file.
    dropdb --if-exists "$restoring"
    dropdb --if-exists "$replaced"
    # Without what someone may have added to the default template.
    createdb --template=template0 "$restoring"
    unfinished_database="$restoring"
    pg_restore --exit-on-error --single-transaction --dbname="$restoring" "$file" ||
        refuse "\"$1\" could not be loaded. If it is damaged, use another one."

    backup_version=$(schema_version "$restoring")
    if [[ -z "$backup_version" ]]; then
        refuse "\"$1\" is not a backup of OwnCashFlow. Use another one."
    fi
    newest=$(printf '%s\n' "$present_version" "$backup_version" | sort -V | tail -n 1)
    if [[ "$newest" != "$present_version" ]]; then
        refuse "The backup is from a newer version of the app: its schema has the version $backup_version, the present one $present_version. Update the app and start it once, then try again."
    fi

    # The log came with version 0.7 of the app. This is the only trace of what was done after the backup.
    if [[ "$ACTION_LOG" == on && "$(query "$restoring" "SELECT to_regclass('public.action') IS NOT NULL")" == t ]]; then
        query "$restoring" "INSERT INTO action (household_id, type, new_values)
            SELECT id, 'BACKUP_RESTORED', jsonb_build_object('takenAt', '$taken_at') FROM household"
    fi

    saved_name="before-restore-$(now).dump"
    save "$saved_name"
    # Both or none. PostgreSQL refuses if the app has connected in the meantime.
    psql --no-psqlrc --quiet --set=ON_ERROR_STOP=1 --dbname=postgres --single-transaction \
        --command="ALTER DATABASE $PGDATABASE RENAME TO $replaced" \
        --command="ALTER DATABASE $restoring RENAME TO $PGDATABASE" ||
        refuse "If the app is running, stop it with \"docker compose stop backend\" and try again."
    unfinished_database=
    failure=

    dropdb "$replaced" || echo "The replaced database is still there. The next restore removes it." >&2
    echo "Restored $1"
    echo "The data from before the restore is in $saved_name"
    echo "Now start the app: docker compose up --detach --wait"
}

# The time for the name of a file.
now() {
    date -u +%Y-%m-%dT%H%M%SZ
}

case "${1-}:$#" in
    now:1)
        failure="No backup was made."
        name="manual-$(now).dump"
        save "$name"
        echo "Saved $name"
        ;;
    restore:2)
        failure="Nothing was restored, and the present data is unchanged."
        # Otherwise dropdb reports each database that doesn't exist, as it should be.
        export PGOPTIONS="--client-min-messages=warning"
        restore "$2"
        ;;
    *)
        echo "Usage: docker compose run --rm backup now" >&2
        echo "       docker compose run --rm backup restore <file>" >&2
        exit 2
        ;;
esac
