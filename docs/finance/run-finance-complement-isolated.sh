#!/usr/bin/env bash
# Ensaio isolado do complemento financeiro. Copia só a ESTRUTURA pública da base ligada
# (nenhuma linha), carrega-a num cluster descartável por socket Unix, sem TCP, e corre os testes.
# Se o complemento já estiver aplicado na base, testa as definições reais em vigor.
set -euo pipefail
ROOT="$(realpath "$(dirname "$0")/../..")"
BASE=/tmp/liveteka-finance-complement
RESULTS=/tmp/liveteka-finance-complement-results
if test -e "$BASE"; then echo 'Cluster já existe; recusa de sobreposição.'; exit 1; fi
mkdir -p "$BASE/data" "$BASE/socket" "$RESULTS"
pg_dump --schema-only --no-owner -n public | sed -E '/^\\(un)?restrict/d; /sandbox_exec/d; /^CREATE SCHEMA public;/d; /^(CREATE|ALTER) PUBLICATION/d; s/(lower\(btrim\(u\.email\)\)=)'"'[^']+'"'/\1'"'manager@local.test'"'/g' > "$RESULTS/schema.sql"
psql -At > "$RESULTS/storage.sql" <<'SQL'
select 'create policy "'||policyname||'" on storage.objects for '||cmd||' to '||array_to_string(roles,',')||coalesce(' using ('||qual||')','')||coalesce(' with check ('||with_check||')','')||';' from pg_policies where schemaname='storage' and policyname like 'subscription_proofs%';
SQL
PGBIN="$(dirname "$(readlink -f "$(command -v initdb)")")"
PATH="$PGBIN:$PATH"
RUN=()
if test "$(id -u)" = 0; then chown -R "$(id -u lovable):$(id -g lovable)" "$BASE"; RUN=(setpriv --reuid="$(id -u lovable)" --regid="$(id -g lovable)" --clear-groups); fi
cleanup(){ "${RUN[@]}" env -i PATH="$PATH" pg_ctl -D "$BASE/data" -m immediate -w stop > "$RESULTS/cleanup.log" 2>&1 || true; rm -rf "$BASE"; }
trap cleanup EXIT
"${RUN[@]}" env -i PATH="$PATH" initdb -D "$BASE/data" -U postgres --auth=trust --no-locale -E UTF8 > "$RESULTS/init.log"
"${RUN[@]}" env -i PATH="$PATH" pg_ctl -D "$BASE/data" -l "$BASE/postgres.log" -o "-c listen_addresses='' -k $BASE/socket -p 55449" -w start > /dev/null
LOCAL=(env -i PATH="$PATH" psql -X -q -v ON_ERROR_STOP=1 -h "$BASE/socket" -p 55449 -U postgres)
"${LOCAL[@]}" -f "$ROOT/src/lib/__tests__/fixtures/finance-complement-prelude.sql"
"${LOCAL[@]}" -f "$RESULTS/schema.sql" > /dev/null
"${LOCAL[@]}" -c 'set search_path=public' -f "$RESULTS/storage.sql"
cd "$ROOT"
set +e
env -i PATH="$PATH" HOME=/root FINANCE_COMPLEMENT_LOCAL=1 bun node_modules/vitest/vitest.mjs run src/lib/__tests__/finance-complement.integration.test.ts --maxWorkers=1 --reporter=verbose > "$RESULTS/tests.log" 2>&1
rc=$?
set -e
cat "$RESULTS/tests.log"
exit "$rc"
