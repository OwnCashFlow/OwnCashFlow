# Builds the current code and runs it with the reference Compose setup, for scripts that test the whole app.
# Sourced by them after containers.sh, from the root of the repo. Doesn't touch a running instance.

# These win over the environment of the caller, and deploy/.env is not read.
export DB_PASSWORD="test-$RANDOM$RANDOM"
export BIND_ADDRESS=127.0.0.1
export PORT=0 # any free port
# Doesn't exist, so the start fails if it would use published images instead of the build.
export APP_VERSION=test-builds-its-own
# The defaults count, whatever the caller has set.
unset ACTION_LOG DAILY_BACKUPS MIN_PASSWORD_LENGTH METRICS_TOKEN METRICS_BIND_ADDRESS METRICS_PORT DOMAIN

# Scripts can add more files, which then also count when everything is removed.
compose_files=(--file deploy/compose.yaml --file deploy/compose.build.yaml)

# Usage: compose <argument...>
compose() {
    docker compose --project-name "$project" --env-file /dev/null "${compose_files[@]}" "$@"
}

finish() {
    local result=$?
    trap - EXIT
    if ((result != 0)); then
        echo "==> $0 failed. Logs:" >&2
        compose logs --no-color >&2 || true
    fi
    echo "==> Removing $project"
    # The tests of scripts/e2e, which still run when the script is stopped early.
    docker rm --force "$project-tests" >/dev/null 2>&1 || true
    if ! compose down --volumes --rmi local --timeout 5; then
        echo "Not everything of $project could be removed." >&2
        result=1
    fi
    rm -rf "$BACKUP_DIR"
    exit "$result"
}

# Usage: build_app <name>
# Builds the images of $project without starting anything. When the script ends, everything of $project is
# removed, with the folder for its backups, and after a failure the logs are printed before that.
build_app() {
    # Unique per run. Containers, networks, the volume and the built images all carry this name.
    project="owncashflow-$1-$$-$RANDOM"
    BACKUP_DIR=$(mktemp -d)
    export BACKUP_DIR
    trap finish EXIT

    # Copies what scripts/check downloaded into the cache mount of backend/Dockerfile. In CI, that
    # directory comes from a cache and the mount is always empty. Maven downloads what is missing.
    # Files already in the mount stay untouched, because another build may be reading them.
    if [[ -d .cache/m2 ]]; then
        echo "==> Copying .cache/m2 into the build cache"
        local maven_image
        maven_image=$(image_in backend/Dockerfile maven)
        docker build --quiet --output type=cacheonly --file - .cache/m2 <<EOF ||
FROM $maven_image
COPY . /seed
RUN --mount=type=cache,target=/root/.m2 \
    mkdir -p /root/.m2/repository && cp -r --update=none /seed/. /root/.m2/repository/
EOF
            echo "Could not copy .cache/m2. Maven downloads the dependencies instead." >&2
    fi

    echo "==> Building $project"
    compose build
}

# Usage: start_app <name>
# Builds the app, starts it from scratch as $project and waits until it is healthy. Removes it like build_app.
start_app() {
    build_app "$1"
    echo "==> Starting $project"
    compose up --detach --wait --wait-timeout 300
}
