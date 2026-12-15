#!/bin/sh
# Starts a throwaway Statping server for the end-to-end tests: a fresh
# directory and SQLite database each run, sample data, known admin login.
# Listens on 127.0.0.1 only.
set -eu
cd "$(dirname "$0")/.."
BIN="$(realpath "${STATPING_BIN:-../build/statping-next-linux-amd64}")"
DIR="$PWD/.server"
rm -rf "$DIR"
mkdir -p "$DIR"
E2E_ROOT="$PWD"
cd "$DIR"
export STATPING_DIR="$DIR"
export DB_CONN=sqlite
export SAMPLE_DATA=true
export ADMIN_USER=admin
export ADMIN_PASSWORD=admin
export NAME="Statping E2E"
export DESCRIPTION="End-to-end test server"
export DOMAIN="http://127.0.0.1:${E2E_PORT:-18585}"
export DISABLE_COLORS=true
# Theme compiling: sassc as in the Docker image, else the frontend's sass
if [ -z "${SASS:-}" ]; then
	if command -v sassc >/dev/null 2>&1; then
		SASS="$(command -v sassc)"
	elif [ -x "$E2E_ROOT/../frontend/node_modules/.bin/sass" ]; then
		SASS="$(realpath "$E2E_ROOT/../frontend/node_modules/.bin/sass")"
	fi
fi
export SASS="${SASS:-}"; [ "$SASS" = none ] && SASS=""
exec "$BIN" --ip 127.0.0.1 --port "${E2E_PORT:-18585}"
