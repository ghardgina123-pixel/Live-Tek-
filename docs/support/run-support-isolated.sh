#!/usr/bin/env bash
# Ensaio isolado do Centro de Comunicação e do chat: PostgreSQL local descartável,
# apenas socket Unix (TCP desativado) e ambiente limpo. Nunca toca a base Live Teká.
set -euo pipefail
ROOT="$(realpath "$(dirname "$0")/../..")"
BASE=/tmp/liveteka-support-isolated
RESULTS=/tmp/liveteka-support-results
if test -e "$BASE"; then echo 'Cluster local já existe; recusa de sobreposição.'; exit 1; fi
mkdir -p "$BASE/data" "$BASE/socket" "$RESULTS"
# O binário em /usr/bin é uma ligação: sem o caminho real, o PostgreSQL procura os módulos em /usr/lib e o initdb falha.
PGBIN="$(dirname "$(readlink -f "$(command -v initdb)")")"
PATH="$PGBIN:$PATH"
RUN=()
if test "$(id -u)" = 0; then chown -R "$(id -u lovable):$(id -g lovable)" "$BASE"; RUN=(setpriv --reuid="$(id -u lovable)" --regid="$(id -g lovable)" --clear-groups); fi
cleanup(){ "${RUN[@]}" env -i PATH="$PATH" pg_ctl -D "$BASE/data" -m immediate -w stop > "$RESULTS/cleanup.log" 2>&1 || true; rm -rf "$BASE"; }
trap cleanup EXIT
"${RUN[@]}" env -i PATH="$PATH" initdb -D "$BASE/data" -U postgres --auth=trust --no-locale > "$RESULTS/init.log"
"${RUN[@]}" env -i PATH="$PATH" pg_ctl -D "$BASE/data" -l "$BASE/postgres.log" -o "-c listen_addresses='' -k $BASE/socket -p 55446" -w start
cd "$ROOT"
set +e
env -i PATH="$PATH" HOME=/root SUPPORT_LOCAL_TEST=1 bun node_modules/vitest/vitest.mjs run src/lib/__tests__/support-center.integration.test.ts --maxWorkers=1 --reporter=verbose > "$RESULTS/tests.log" 2>&1
rc=$?
set -e
cat "$RESULTS/tests.log"
exit $rc
