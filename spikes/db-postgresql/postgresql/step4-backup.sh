#!/usr/bin/env bash
# Step 4 (PostgreSQL): backup and restore, one command each. Run by test-db.sh from spikes/db-postgresql/.
set -euo pipefail

count() { docker compose exec -T runner node postgresql/count.js </dev/null; }
in_db() { docker compose exec -T postgresql sh -c "$1"; }

mkdir -p backup
BEFORE="$(count)"
echo "Before backup:  $BEFORE"

echo 'Backup command:  pg_dump -U $POSTGRES_USER -d $POSTGRES_DB -Fc > backup/postgresql.dump'
in_db 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' </dev/null > backup/postgresql.dump
echo "Backup file:    $(wc -c < backup/postgresql.dump | tr -d ' ') bytes"

in_db 'psql -q -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "DROP TABLE IF EXISTS workflows, events, processing_log, hook_events CASCADE"' </dev/null >/dev/null 2>&1
WIPED="$(count)"
echo "After wipe:     $WIPED"

echo 'Restore command: pg_restore -U $POSTGRES_USER -d $POSTGRES_DB < backup/postgresql.dump'
in_db 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < backup/postgresql.dump
AFTER="$(count)"
echo "After restore:  $AFTER"

if [ "$BEFORE" = "$AFTER" ] && [ "$WIPED" != "$BEFORE" ]; then
  echo "RESULT|4|Backup, wipe, restore|OK|database|identical after restore ($AFTER); pg_dump / pg_restore, one command each"
else
  echo "RESULT|4|Backup, wipe, restore|FAIL|nobody|before: $BEFORE / after: $AFTER"
  exit 1
fi
