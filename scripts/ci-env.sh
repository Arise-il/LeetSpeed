#!/usr/bin/env bash
# Validate or build only. Never start the stack or read a developer's .env.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
case ${1:-} in
  compose|images) ;;
  *) echo 'Usage: bash scripts/ci-env.sh compose|images' >&2; exit 2 ;;
esac
endpoint=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
[[ $endpoint == unix://* ]] || { echo 'Use a local Docker daemon' >&2; exit 1; }
tmp=$(mktemp -d /tmp/leetspeed-ci.XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
project=ls-ci-$(openssl rand -hex 10)
# Generate a separate set for production syntax checks. Never print resolved values.
python3 - "$tmp" <<'PY'
import pathlib, re, secrets, sys
root = pathlib.Path(sys.argv[1])
for mode in ('local', 'production'):
    values = {}
    for line in pathlib.Path('.env.example').read_text().splitlines():
        if not re.match(r'^[A-Z_]+=', line):
            continue
        key, value = line.split('=', 1)
        if re.match(r'GOOGLE_CLIENT_|JWT_|DB_PASSWORD|APP_DB_|POSTGRES_EXPORTER_|GRAFANA_', key):
            value = secrets.token_hex(32)
        values[key] = value
    if mode == 'production':
        site = 'https://ci.invalid'
        values.update(SERVER_NAME='ci.invalid', FRONTEND_URL=site, CORS_ORIGIN=site,
                      GOOGLE_CALLBACK_URL=site+'/api/auth/google/callback',
                      COMPOSE_PROFILES='', SMTP_LOCAL_SINK='false', SMTP_HOST='smtp.invalid',
                      SMTP_PORT='587', SMTP_REQUIRE_TLS='true', SMTP_SECURE='false',
                      SMTP_USER='fixture', SMTP_PASSWORD=secrets.token_hex(32))
    (root / mode).write_text(''.join(f'{k}={v}\n' for k,v in values.items()))
PY
dk() { env -i HOME="$HOME" PATH="$PATH" DOCKER_HOST="$endpoint" docker "$@"; }
dc() {
  local mode=$1
  shift
  dk compose \
    -p "$project" --env-file "$tmp/$mode" -f docker-compose.yml "$@"
}
if [[ $1 == compose ]]; then
  dc local config -q
  dc local -f docker-compose.local.yml config -q
  dc local -f docker-compose.local.yml -f docker-compose.dev.yml config -q
  dc production -f docker-compose.production.yml config -q
else
  # A random project owns only these tags. Never prune shared images or volumes.
  tags=("$project-backend:latest" "$project-migration:latest" "$project-nginx:latest")
  existing=$(dk image ls -q --filter "reference=$project-*")
  [[ -z $existing ]] || exit 1
  cleanup() {
    local rc=$? tag
    rm -rf -- "$tmp"
    for tag in "${tags[@]}"; do
      if dk image inspect "$tag" >/dev/null 2>&1; then
        dk image rm "$tag" >/dev/null || rc=1
      fi
    done
    exit "$rc"
  }
  trap cleanup EXIT
  dc local build backend migration nginx
  dk image inspect "${tags[@]}" >/dev/null
fi
