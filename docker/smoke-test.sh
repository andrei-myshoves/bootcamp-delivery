#!/bin/sh
set -eu

BASE_URL="${1:-http://127.0.0.1:8080}"
MODE="${2:-app}"

fail() {
    echo "FAIL: $1" >&2
    exit 1
}

status_of() {
    curl -s --max-time 10 -o /dev/null -w '%{http_code}' "$BASE_URL$1" || true
}

body_of() {
    curl -s --max-time 10 "$BASE_URL$1" || true
}

expect_status() {
    actual=$(status_of "$1")
    [ "$actual" = "$2" ] || fail "$1 returned $actual, expected $2"
    echo "ok: $1 -> $actual"
}

wait_until_healthy() {
    attempt=0
    until [ "$(status_of /healthz)" = "200" ]; do
        attempt=$((attempt + 1))
        [ "$attempt" -lt 30 ] || fail "/healthz did not answer 200"
        sleep 1
    done
}

check_app() {
    expect_status /healthz 200

    for route in / /profile /deliverymethod /sign-in/code; do
        expect_status "$route" 200
        body_of "$route" | grep -q 'id="root"' || fail "$route did not return index.html"
    done

    asset=$(body_of / | grep -o '/assets/[^"]*\.js' | head -n 1 || true)
    [ -n "$asset" ] || fail "index.html references no JavaScript asset"
    expect_status "$asset" 200
    curl -sI --max-time 10 "$BASE_URL$asset" | grep -qi '^cache-control:.*immutable' || fail "$asset is not cached as immutable"

    expect_status /assets/missing.js 404
}

check_api() {
    [ "$(status_of /api/v1/delivery/points)" = "200" ] || fail "/api/v1/delivery/points was not proxied to the API"
    body_of /api/v1/delivery/points | grep -q '"points"' || fail "/api/v1/delivery/points returned no points"
    echo "ok: /api/v1/delivery/points -> API"
}

wait_until_healthy

case "$MODE" in
    app) check_app ;;
    api) check_api ;;
    *) fail "unknown mode $MODE" ;;
esac
