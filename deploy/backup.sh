#!/usr/bin/env bash
# Saves and restores the data of OwnCashFlow. The service "backup" in compose.yaml runs this script in its container,
# so keep it in the same folder as compose.yaml. Usage, in that folder:
#   docker compose run --rm backup now
#   docker compose run --rm backup restore <file>
# With DAILY_BACKUPS in .env, the service also keeps running and makes a backup every day.
set -euo pipefail

# BACKUP_DIR of .env, as the container sees it.
readonly folder=/backups

# A restore fills the first one. Afterwards, the second one is what the first one has replaced.
readonly restoring=owncashflow_restoring replaced=owncashflow_replaced

# The names of the daily backups, for find. Anything else in the folder is left alone.
readonly daily_names='daily-[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9].dump'

# Exists while the daily backups wait for a household. For the health check, which is a process of its own.
readonly waiting=/tmp/waiting-for-household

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
    refuse "The app is still connected to the database. Stop it with: docker compose stop backend. If it is stopped, a daily backup may be running: try again in a few minutes."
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
        refuse "If the app is running, stop it with \"docker compose stop backend\". Otherwise a daily backup may be running. Then try again."
    unfinished_database=
    failure=

    dropdb "$replaced" || echo "The replaced database is still there. The next restore removes it." >&2
    echo "Restored $1"
    echo "The data from before the restore is in $saved_name"
    echo "Now start the app: docker compose up --detach --wait"
}

usage() {
    echo "Usage: docker compose run --rm backup now" >&2
    echo "       docker compose run --rm backup restore <file>" >&2
    exit 2
}

# The time for the name of a file.
now() {
    date -u +%Y-%m-%dT%H%M%SZ
}

# Usage: check_daily_setting
check_daily_setting() {
    # The limit keeps the number within what Bash can calculate with.
    if [[ ! "$DAILY_BACKUPS" =~ ^[1-9][0-9]{0,8}$ ]]; then
        refuse "DAILY_BACKUPS in .env must be a whole number above 0, such as 30. It is \"$DAILY_BACKUPS\"."
    fi
}

# Usage: daily_name [hours]
# The name of the daily backup of today, or of the day that it was this many hours ago.
daily_name() {
    date -u -d "@$(($(date +%s) - ${1-0} * 3600))" +daily-%Y-%m-%d.dump
}

# Usage: make_daily <file name>
# Makes the backup if it is missing. Don't call this in a condition, for the same reason as save.
make_daily() {
    local name="$1" attempt household
    # First, so that a failure below is never taken for waiting.
    rm -f "$waiting"
    if [[ -e "$folder/$name" ]]; then
        return
    fi

    # After a restart of the machine, Docker starts this container without waiting for the database.
    for ((attempt = 0; attempt < 60; attempt++)); do
        if pg_isready --quiet; then
            break
        fi
        sleep 1
    done
    # At the very first start, the backend may not have created the tables yet.
    # Not inside a condition, where a failed query would look like a missing household.
    household=$(query "$PGDATABASE" "SELECT to_regclass('public.household') IS NOT NULL")
    if [[ "$household" == t ]]; then
        household=$(query "$PGDATABASE" "SELECT EXISTS (SELECT FROM household)")
    fi
    if [[ "$household" != t ]]; then
        echo "Daily backups start within an hour after a household has been set up."
        touch "$waiting"
        return
    fi

    # Left behind if the container was stopped during a backup.
    rm -f "$folder"/daily-*.dump.partial
    save "$name"
    echo "Saved $name"
}

# Usage: delete_old_daily <file name of today>
# Does nothing without today's backup, so failures never use up the good ones.
delete_old_daily() {
    local old
    if [[ ! -e "$folder/$1" ]]; then
        return
    fi
    # The names sort by date. Later ones than today's come from a wrong clock. They don't count and are left alone.
    find "$folder" -maxdepth 1 -type f -name "$daily_names" |
        awk -v today="$folder/$1" '$0 <= today' |
        sort -r | tail -n "+$((DAILY_BACKUPS + 1))" |
        while read -r old; do
            rm -f "$old"
            echo "Deleted ${old##*/}"
        done
}

# Usage: run_daily
# Never returns.
run_daily() {
    # Without this, the container would ignore the signal and stop only after 10 seconds.
    trap 'exit 0' TERM INT
    while true; do
        # In a process of its own, so that a failure ends only that one. It says why and removes its file. Both
        # run in the background, because Bash handles signals during "wait", but not during other commands.
        bash "$0" daily-once &
        wait $! || true
        sleep 3600 &
        wait $!
    done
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
    # Without the setting, this is someone who called the service without a command.
    daily:1)
        if [[ -n "$DAILY_BACKUPS" ]]; then
            check_daily_setting
            run_daily
        fi
        usage
        ;;
    # The next two are for the service itself.
    daily-once:1)
        failure="No daily backup was made."
        check_daily_setting
        name=$(daily_name)
        make_daily "$name"
        failure="Not all old daily backups were deleted."
        delete_old_daily "$name"
        ;;
    healthy:1)
        if [[ -e "$waiting" ]]; then
            exit
        fi
        # 26 hours are one day, the hour until the next check, and an hour to spare. The name has to fit too,
        # because a copy of an old backup can have a new time.
        for hours in 0 24 26; do
            file="$folder/$(daily_name "$hours")"
            if [[ -e "$file" && -n "$(find "$file" -mmin "-$((26 * 60))")" ]]; then
                exit
            fi
        done
        refuse "There is no daily backup from the last 26 hours."
        ;;
    *)
        usage
        ;;
esac
