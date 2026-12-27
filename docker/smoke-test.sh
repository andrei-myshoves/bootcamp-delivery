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

is_app_page() {
    grep -q 'id="root"' "$1"
}

check_api_route() {
    response=$(mktemp)
    meta=$(curl -s --max-time 75 -o "$response" -w '%{http_code} %{content_type}' "$BASE_URL/api/v1/delivery/points" || true)
    status=${meta%% *}
    content_type=${meta#* }

    if is_app_page "$response"; then
        rm -f "$response"
        fail "/api/v1/delivery/points returned the application's index.html: /api/ is not proxied"
    fi
    rm -f "$response"

    [ "$status" != "000" ] || fail "/api/v1/delivery/points did not answer"
    echo "ok: /api/ is not served by the app, it answered $status ${content_type:-without Content-Type}"
}

check_api() {
    response=$(mktemp)
    meta=$(curl -s --max-time 10 -o "$response" -w '%{http_code} %{content_type}' "$BASE_URL/api/v1/delivery/points" || true)
    status=${meta%% *}
    content_type=${meta#* }
    has_points=no
    grep -q '"points"' "$response" && has_points=yes
    rm -f "$response"

    [ "$status" = "200" ] || fail "the API returned $status for /api/v1/delivery/points"
    case "$content_type" in
        *json*) ;;
        *) fail "the API returned $content_type instead of JSON" ;;
    esac
    [ "$has_points" = "yes" ] || fail "the API response has no points"
    echo "ok: the API returned the delivery points"
}

wait_until_healthy

case "$MODE" in
    app) check_app ;;
    api-route) check_api_route ;;
    api) check_api ;;
    *) fail "unknown mode $MODE" ;;
esac
