#!/usr/bin/env bash
# Reproducible M2-only local validation. No managed database, credentials or email provider.
set -euo pipefail
ROOT="$(realpath "$(dirname "$0")/../..")"
BASE=/tmp/liveteka-m2-isolated
RESULTS=/tmp/liveteka-m2-results
if test -e "$BASE"; then
  echo 'Refused: local cluster path already exists; inspect it before a new run.' >&2
  exit 1
fi
mkdir -p "$BASE/data" "$BASE/socket" "$RESULTS"
RUN=()
if test "$(id -u)" = 0; then
  UID_LOCAL="$(id -u lovable)"
  GID_LOCAL="$(id -g lovable)"
  chown -R "$UID_LOCAL:$GID_LOCAL" "$BASE"
  RUN=(setpriv --reuid="$UID_LOCAL" --regid="$GID_LOCAL" --clear-groups)
fi
# Only the cluster created by this invocation is stopped and removed.
cleanup() {
  "${RUN[@]}" env -i PATH="$PATH" pg_ctl -D "$BASE/data" -m immediate -w stop > "$RESULTS/cleanup.log" 2>&1 || true
  rm -rf "$BASE"
}
trap cleanup EXIT
"${RUN[@]}" env -i PATH="$PATH" initdb -D "$BASE/data" -U postgres --auth=trust --no-locale > "$RESULTS/init.log"
"${RUN[@]}" env -i PATH="$PATH" pg_ctl -D "$BASE/data" -l "$BASE/postgres.log" -o "-c listen_addresses='' -k $BASE/socket -p 55444" -w start
# TCP is disabled; auth=trust is scoped to this ephemeral local socket, never the app.
env -i PATH="$PATH" psql -h "$BASE/socket" -p 55444 -U postgres -c "SELECT current_setting('listen_addresses') AS tcp_listeners,inet_server_addr() IS NULL AS unix_socket" > "$RESULTS/isolation.txt"
sha256sum "$ROOT/docs/finance/m2-seguranca-final-2026-12-01.sql" > "$RESULTS/sql.sha256"
cd "$ROOT"
env -i PATH="$PATH" HOME=/root M2_ISOLATED_TEST=1 bun node_modules/vitest/vitest.mjs run \
  src/lib/__tests__/m2-isolated.integration.test.ts src/lib/__tests__/m2-proposal-review.test.ts \
  --maxWorkers=1 --reporter=verbose --reporter=json --outputFile="$RESULTS/results.json" \
  > "$RESULTS/tests.log" 2>&1
cat "$RESULTS/isolation.txt"
tail -9 "$RESULTS/tests.log"
