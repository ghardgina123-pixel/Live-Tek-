#!/usr/bin/env bash
set -euo pipefail
ROOT="$(realpath "$(dirname "$0")/../..")"
BASE=/tmp/liveteka-c3-isolated
RESULTS=/tmp/liveteka-c3-results
if test -e "$BASE"; then echo 'Cluster local já existe; recusa de sobreposição.'; exit 1; fi
mkdir -p "$BASE/data" "$BASE/socket" "$RESULTS"
RUN=()
if test "$(id -u)" = 0; then chown -R "$(id -u lovable):$(id -g lovable)" "$BASE"; RUN=(setpriv --reuid="$(id -u lovable)" --regid="$(id -g lovable)" --clear-groups); fi
cleanup(){ "${RUN[@]}" env -i PATH="$PATH" pg_ctl -D "$BASE/data" -m immediate -w stop > "$RESULTS/cleanup.log" 2>&1 || true; rm -rf "$BASE"; }
trap cleanup EXIT
"${RUN[@]}" env -i PATH="$PATH" initdb -D "$BASE/data" -U postgres --auth=trust --no-locale > "$RESULTS/init.log"
"${RUN[@]}" env -i PATH="$PATH" pg_ctl -D "$BASE/data" -l "$BASE/postgres.log" -o "-c listen_addresses='' -k $BASE/socket -p 55445" -w start
cd "$ROOT"
env -i PATH="$PATH" HOME=/root CONJUNTO3_LOCAL_TEST=1 bun node_modules/vitest/vitest.mjs run src/lib/__tests__/conjunto3.integration.test.ts --maxWorkers=1 --reporter=verbose > "$RESULTS/tests.log" 2>&1
cat "$RESULTS/tests.log"
