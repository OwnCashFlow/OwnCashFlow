# Runs build tools in containers. Sourced by the other scripts, from the root of the repo.

# Prints the image, with its tag, that a Dockerfile or Compose file uses. Reading it there
# keeps the scripts on the same versions, also after a Dependabot update.
# Usage: image_in <file> <image name>
image_in() {
    local images
    images=$(sed -nE "s/^(FROM| *image:) +($2:[^ ]+).*/\2/p" "$1" | sort --unique)
    if [[ -z "$images" || "$images" == *$'\n'* ]]; then
        echo "Expected one version of the image $2 in $1, found: ${images:-none}" >&2
        return 1
    fi
    echo "$images"
}

MAVEN_IMAGE=$(image_in backend/Dockerfile maven)
NODE_IMAGE=$(image_in frontend/Dockerfile node)

# Files written to the bind mounts must belong to the caller. With rootless Docker,
# container root already is the caller; otherwise run as the caller's IDs.
user_args=()
if [[ "$(docker info --format '{{.SecurityOptions}}')" != *rootless* ]]; then
    user_args=(--user "$(id -u):$(id -g)")
fi

# Usage: maven [docker option...] -- <maven argument...>
maven() {
    local docker_args=()
    while [[ "$1" != -- ]]; do
        docker_args+=("$1")
        shift
    done
    shift
    mkdir -p .cache/m2
    docker run --rm "${user_args[@]}" "${docker_args[@]}" \
        -e HOME=/tmp -e MAVEN_CONFIG=/tmp/.m2 \
        -v "$PWD/backend:/workspace" \
        -v "$PWD/.cache/m2:/m2" \
        -w /workspace \
        "$MAVEN_IMAGE" \
        mvn --batch-mode --no-transfer-progress -Dmaven.repo.local=/m2 "$@"
}

# Usage: node_shell <shell command>
node_shell() {
    mkdir -p .cache/npm
    docker run --rm "${user_args[@]}" \
        -e HOME=/tmp -e npm_config_cache=/npm -e npm_config_update_notifier=false \
        -v "$PWD/frontend:/workspace/frontend" \
        -v "$PWD/backend/openapi.json:/workspace/backend/openapi.json:ro" \
        -v "$PWD/.cache/npm:/npm" \
        -w /workspace/frontend \
        "$NODE_IMAGE" \
        sh -c "$1"
}
