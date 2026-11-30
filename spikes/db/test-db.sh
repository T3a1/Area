#!/usr/bin/env bash
# Runs the five persistence checks against one database and prints a summary table.
# Usage: ./test-db.sh mongodb|postgresql      Output is also saved in results/<database>.log
set -uo pipefail
cd "$(dirname "$0")"

usage() {
  echo "Usage: $0 mongodb|postgresql" >&2
  exit 2
}

DB="${1:-}"
case "$DB" in
  mongodb|postgresql) ;;
  *) usage ;;
esac

mkdir -p results
LOG="results/$DB.log"
: > "$LOG"
say() { echo "$@" | tee -a "$LOG"; }

trap 'echo; echo "== Cleaning up =="; docker compose down -v' EXIT

say "== $DB: starting the database and the Node.js runner =="
docker compose up -d --wait "$DB" runner || exit 1
docker compose exec -T runner npm install --no-audit --no-fund --loglevel=error </dev/null || exit 1
say "Server version: $(docker compose exec -T "$DB" sh -c 'postgres --version 2>/dev/null || mongod --version | head -n 1' </dev/null)"

# run_step <number> <title> <command...>
run_step() {
  number="$1"; title="$2"; shift 2
  say ""
  say "=== STEP $number: $title ==="
  if ! "$@" </dev/null 2>&1 | tee -a "$LOG" | sed '/^RESULT|/d'; then
    if ! grep -q "^RESULT|$number" "$LOG"; then
      echo "RESULT|$number|$title|FAIL|nobody|the step crashed, see the output above" >> "$LOG"
    fi
  fi
}

run_step 1 "Variable-size workflows, query by trigger" docker compose exec -T runner node "$DB/step1-workflows.js"
run_step 2 "Two concurrent workers on 100 pending events" docker compose exec -T runner node "$DB/step2-workers.js"
run_step 3 "Deduplication of external event ids" docker compose exec -T runner node "$DB/step3-dedup.js"
run_step 4 "Backup and restore" bash "$DB/step4-backup.sh"
run_step 5 "Integrity on account deletion (bonus)" docker compose exec -T runner node "$DB/step5-integrity.js"

RESULTS="$(grep '^RESULT|' "$LOG")"

say ""
say "=== SUMMARY: $DB ==="
say "OK = the database does it alone. GAP = the database does not; 'Done by' says who has to."
say ""
echo "$RESULTS" | awk -F'|' '
  BEGIN { printf "%-5s %-40s %-6s %-9s %s\n", "Step", "Check", "Status", "Done by", "Detail" }
        { printf "%-5s %-40s %-6s %-9s %s\n", $2, $3, $4, $5, $6 }' | tee -a "$LOG"

say ""
say "=== CODE SIZE: $DB (lines, blanks and comments excluded) ==="
for file in "$DB"/db.js "$DB"/step1-workflows.js "$DB"/step2-workers.js "$DB"/step3-dedup.js "$DB"/step4-backup.sh "$DB"/step5-integrity.js; do
  say "$(printf '%4s  %s' "$(grep -cvE '^[[:space:]]*(//|#|$)' "$file")" "$file")"
done

say ""
if echo "$RESULTS" | grep -q '|FAIL|'; then
  say "== $DB: at least one check FAILED =="
  exit 1
fi
say "== $DB: done, full output in $LOG =="
