#!/usr/bin/env bash
# Saves the data of OwnCashFlow. The service "backup" in compose.yaml runs this script in its container,
# so keep it in the same folder as compose.yaml. Usage, in that folder:
#   docker compose run --rm backup now
set -euo pipefail

# BACKUP_DIR of .env, as the container sees it.
readonly folder=/backups

# The file to remove if the script fails.
unfinished=

finish() {
    local result=$?
    if [[ -n "$unfinished" ]]; then
        rm -f "$unfinished" || true
        echo "No backup was made. The reason is above." >&2
    fi
    exit "$result"
}
trap finish EXIT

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

case "${1-}" in
    now)
        name="manual-$(date -u +%Y-%m-%dT%H%M%SZ).dump"
        save "$name"
        echo "Saved $name"
        ;;
    *)
        echo "Usage: docker compose run --rm backup now" >&2
        exit 2
        ;;
esac
