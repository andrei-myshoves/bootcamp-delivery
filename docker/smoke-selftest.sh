#!/bin/sh
set -eu

IMAGE="${1:?image is required}"
DIR=$(cd "$(dirname "$0")" && pwd)
NO_API_TEMPLATE=$(mktemp)
SUFFIX=$$
NO_API="smoke-no-api-$SUFFIX"
NO_BACKEND="smoke-no-backend-$SUFFIX"
UNHEALTHY="smoke-unhealthy-$SUFFIX"
STARTING="smoke-starting-$SUFFIX"
STOPPED="smoke-stopped-$SUFFIX"

cleanup() {
    docker rm -f "$NO_API" "$NO_BACKEND" "$UNHEALTHY" "$STARTING" "$STOPPED" >/dev/null 2>&1 || true
    rm -f "$NO_API_TEMPLATE"
}
trap cleanup EXIT

expect() {
    expected=$1
    reason=$2
    description=$3
    shift 3

    if output=$("$@" 2>&1); then
        result=pass
    else
        result=fail
    fi

    if [ "$result" != "$expected" ]; then
        echo "$output" >&2
        echo "FAIL: $description should $expected, but it did $result" >&2
        exit 1
    fi

    case "$output" in
        *"$reason"*) ;;
        *)
            echo "$output" >&2
            echo "FAIL: $description did $result without the expected message: $reason" >&2
            exit 1
            ;;
    esac
    echo "ok: $description: $result, as expected"
}

sed '/location \/api\//,/^    }/d' "$DIR/nginx/default.conf.template" >"$NO_API_TEMPLATE"
chmod 644 "$NO_API_TEMPLATE"
grep -q 'location /api/' "$NO_API_TEMPLATE" && { echo "FAIL: could not remove /api/ from the template" >&2; exit 1; }

docker run -d --name "$NO_API" -p 18081:8080 \
    -v "$NO_API_TEMPLATE:/etc/nginx/templates/default.conf.template:ro" "$IMAGE" >/dev/null
docker run -d --name "$NO_BACKEND" -p 18082:8080 \
    -e API_ORIGIN=https://nonexistent.invalid -e API_HOST=nonexistent.invalid "$IMAGE" >/dev/null
docker run -d --name "$UNHEALTHY" --health-cmd false --health-interval 1s --health-retries 1 "$IMAGE" >/dev/null
docker run -d --name "$STARTING" --health-cmd 'sleep 60' --health-interval 60s "$IMAGE" >/dev/null
docker run -d --name "$STOPPED" --entrypoint true "$IMAGE" >/dev/null

expect fail "returned the application's index.html" "the API route check without location /api/" sh "$DIR/smoke-test.sh" http://127.0.0.1:18081 api-route
expect pass "ok: /assets/missing.js -> 404" "the app check without location /api/" sh "$DIR/smoke-test.sh" http://127.0.0.1:18081 app
expect pass "is not served by the app, it answered 502" "the API route check with an unavailable API" sh "$DIR/smoke-test.sh" http://127.0.0.1:18082 api-route
expect fail "the API returned 502" "the external API check with an unavailable API" sh "$DIR/smoke-test.sh" http://127.0.0.1:18082 api
expect fail "is unhealthy" "waiting for an unhealthy container" sh "$DIR/wait-healthy.sh" "$UNHEALTHY" 20
expect fail "was not healthy within 3s" "waiting for a container that stays starting" sh "$DIR/wait-healthy.sh" "$STARTING" 3
expect fail "stopped with exit code" "waiting for a stopped container" sh "$DIR/wait-healthy.sh" "$STOPPED" 20
