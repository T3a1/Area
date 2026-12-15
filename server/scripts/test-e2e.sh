#!/usr/bin/env bash
# Runs the e2e tests (vitest.config.e2e.ts) against a real PostgreSQL.
# - DATABASE_URL set (CI, or your own database): run the tests against it.
# - DATABASE_URL unset: start a throwaway postgres:18 container (same image as
#   docker-compose.yml) on a free local port, run the tests, remove it on exit.
# The tests create and drop their own databases, so the user must be allowed
# to create databases (the image's POSTGRES_USER is a superuser).
# Extra arguments go to vitest, e.g. `npm run test:e2e -- src/engine`.
set -euo pipefail

run_tests() {
  vitest run --config ./vitest.config.e2e.ts "$@"
}

if [ -n "${DATABASE_URL:-}" ]; then
  run_tests "$@"
  exit
fi

command -v docker >/dev/null || {
  echo "DATABASE_URL is not set and docker is not available: set DATABASE_URL or install Docker" >&2
  exit 1
}

container="area-e2e-db-$$"
cleanup() { docker rm -f "$container" >/dev/null 2>&1 || true; }
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

echo "Starting throwaway PostgreSQL ($container)..."
docker run -d --rm --name "$container" \
  -e POSTGRES_DB=area -e POSTGRES_USER=area -e POSTGRES_PASSWORD=area \
  -p 127.0.0.1::5432 postgres:18 >/dev/null

# Check over TCP: during its first start the image runs a temporary server on
# the Unix socket only, which would make a plain pg_isready answer too early.
for _ in $(seq 60); do
  if docker exec "$container" pg_isready -q -h 127.0.0.1 -U area -d area; then
    break
  fi
  sleep 1
done
docker exec "$container" pg_isready -q -h 127.0.0.1 -U area -d area || {
  echo "PostgreSQL did not become ready in 60 s" >&2
  docker logs "$container" >&2 || true
  exit 1
}

port="$(docker port "$container" 5432/tcp | head -n1 | sed 's/.*://')"
export DATABASE_URL="postgres://area:area@127.0.0.1:${port}/area"
echo "PostgreSQL ready on 127.0.0.1:${port}"

run_tests "$@"
