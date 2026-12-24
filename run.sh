#!/usr/bin/env bash
# Usage: run.sh   (needs local PostgreSQL 15+ and a superuser connection via PG* variables)
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=lh_test
dropdb --if-exists $DB; createdb $DB
q() { psql -X -q -v ON_ERROR_STOP=1 -d $DB -f "$1" >/dev/null; }
apply() { for f in supabase/migrations/*.sql; do q "$f"; done; for i in 1; do q supabase/seed/001_providers_categories.sql; done; }
undo() { for f in $(ls -r supabase/rollback/*.sql); do q "$f"; done; }
roles_reset() { psql -X -q -d postgres -c "drop role if exists anon, authenticated, service_role" >/dev/null; }
roles_reset
q tests/local/supabase_stub.sql
echo "1) apply";            apply
echo "2) isolation tests";  psql -X -v ON_ERROR_STOP=1 -d $DB -f tests/rls/isolation_test.sql 2>&1 | grep -E "PASS|FAIL|ERROR|ALL"
echo "3) rollback";         undo
left=$(psql -X -At -d $DB -c "select count(*) from pg_tables where schemaname='public'")
[ "$left" = 0 ] || { echo "rollback left $left tables"; exit 1; }
echo "4) re-apply + retest"; apply
psql -X -v ON_ERROR_STOP=1 -d $DB -f tests/rls/isolation_test.sql 2>&1 | grep -E "ALL|FAIL|ERROR"
dropdb $DB; roles_reset
