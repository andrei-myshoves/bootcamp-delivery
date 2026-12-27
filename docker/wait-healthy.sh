#!/bin/sh
set -eu

CONTAINER="${1:?container name is required}"
TIMEOUT="${2:-60}"

case "$TIMEOUT" in
    '' | *[!0-9]*)
        echo "FAIL: timeout must be a whole number of seconds, got '$TIMEOUT'" >&2
        exit 1
        ;;
esac

fail() {
    echo "FAIL: $1" >&2
    docker inspect --format '{{json .State.Health}}' "$CONTAINER" >&2 || true
    docker logs --tail 50 "$CONTAINER" >&2 || true
    exit 1
}

elapsed=0
health=unknown
while [ "$elapsed" -le "$TIMEOUT" ]; do
    running=$(docker inspect --format '{{.State.Running}}' "$CONTAINER" 2>/dev/null) || fail "container $CONTAINER does not exist"
    [ "$running" = "true" ] || fail "container $CONTAINER stopped with exit code $(docker inspect --format '{{.State.ExitCode}}' "$CONTAINER")"

    health=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$CONTAINER")
    case "$health" in
        healthy)
            echo "ok: $CONTAINER is healthy after ${elapsed}s"
            exit 0
            ;;
        unhealthy) fail "$CONTAINER is unhealthy" ;;
        none) fail "$CONTAINER has no HEALTHCHECK" ;;
    esac

    sleep 1
    elapsed=$((elapsed + 1))
done

fail "$CONTAINER was not healthy within ${TIMEOUT}s (status: $health)"
