#!/usr/bin/env bash
# Step 4 (MongoDB): backup and restore, one command each. Run by test-db.sh from spikes/db-mongodb/.
set -euo pipefail

AUTH='-u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin'
count() { docker compose exec -T runner node mongodb/count.js </dev/null; }
in_db() { docker compose exec -T mongodb sh -c "$1"; }

mkdir -p backup
BEFORE="$(count)"
echo "Before backup:  $BEFORE"

echo 'Backup command:  mongodump --db spike --archive > backup/mongodb.archive'
in_db "mongodump --quiet $AUTH --db spike --archive" </dev/null > backup/mongodb.archive
echo "Backup file:    $(wc -c < backup/mongodb.archive | tr -d ' ') bytes"

in_db "mongosh --quiet $AUTH --eval 'db.getSiblingDB(\"spike\").dropDatabase()'" </dev/null >/dev/null 2>&1
WIPED="$(count)"
echo "After wipe:     $WIPED"

echo 'Restore command: mongorestore --archive < backup/mongodb.archive'
in_db "mongorestore --quiet $AUTH --archive" < backup/mongodb.archive
AFTER="$(count)"
echo "After restore:  $AFTER"

if [ "$BEFORE" = "$AFTER" ] && [ "$WIPED" != "$BEFORE" ]; then
  echo "RESULT|4|Backup, wipe, restore|OK|database|identical after restore ($AFTER); mongodump / mongorestore, one command each"
else
  echo "RESULT|4|Backup, wipe, restore|FAIL|nobody|before: $BEFORE / after: $AFTER"
  exit 1
fi
