#!/usr/bin/env bash
# Authorization-only test. Disposable Unix-socket cluster; no cloud credentials or TCP.
set -euo pipefail
ROOT="$(realpath "$(dirname "$0")/../..")"
BASE=/tmp/liveteka-finance-permissions
RESULTS=/tmp/liveteka-finance-permissions-results
if test -e "$BASE"; then echo 'Cluster já existe; recusa de sobreposição.'; exit 1; fi
mkdir -p "$BASE/data" "$BASE/socket" "$RESULTS"
PGBIN="$(dirname "$(readlink -f "$(command -v initdb)")")"
PATH="$PGBIN:$PATH"
RUN=()
if test "$(id -u)" = 0; then chown -R "$(id -u lovable):$(id -g lovable)" "$BASE"; RUN=(setpriv --reuid="$(id -u lovable)" --regid="$(id -g lovable)" --clear-groups); fi
cleanup(){ "${RUN[@]}" env -i PATH="$PATH" pg_ctl -D "$BASE/data" -m immediate -w stop > "$RESULTS/cleanup.log" 2>&1 || true; rm -rf "$BASE"; }
trap cleanup EXIT
"${RUN[@]}" env -i PATH="$PATH" initdb -D "$BASE/data" -U postgres --auth=trust --no-locale > "$RESULTS/init.log"
"${RUN[@]}" env -i PATH="$PATH" pg_ctl -D "$BASE/data" -l "$BASE/postgres.log" -o "-c listen_addresses='' -k $BASE/socket -p 55448" -w start
cd "$ROOT"
set +e
env -i PATH="$PATH" HOME=/root FINANCE_PERMISSIONS_LOCAL=1 bun node_modules/vitest/vitest.mjs run src/lib/__tests__/finance-permission-separation.integration.test.ts --maxWorkers=1 --reporter=verbose > "$RESULTS/tests.log" 2>&1
rc=$?
set -e
cat "$RESULTS/tests.log"
exit "$rc"
