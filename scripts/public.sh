#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Reuse private settings generation and the local-socket Docker wrapper.
source scripts/lan.sh
project=leetspeed-public
settings=.env.public
host=closed.invalid
endpoint=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
public_compose() {
  env -i HOME="$HOME" PATH="$PATH" DOCKER_HOST="$endpoint" PUBLIC_HOST="$host" \
    docker compose -p "$project" --env-file "$settings" --profile local-mail \
    -f docker-compose.yml -f docker-compose.local.yml -f docker-compose.public.yml "$@"
}
service_id() {
  dk ps -q --filter "label=com.docker.compose.project=$project" --filter "label=com.docker.compose.service=$1"
}
close_demo() {
  local service id
  for service in cloudflared nginx; do
    id=$(service_id "$service") || return 1
    if [[ -n $id ]]; then dk stop "$id" >/dev/null || return 1; fi
  done
}
validate_settings() {
  [[ -f $settings && ! -L $settings && -O $settings && $(stat -c %a "$settings") == 600 ]] || return 1
  python3 - "$settings" <<'PY'
from pathlib import Path
import re, sys
defaults = dict(line.split('=', 1) for line in Path('.env.example').read_text().splitlines()
                if re.match(r'^[A-Z_]+=', line))
keys = set()
secrets = set()
for line in Path(sys.argv[1]).read_text().splitlines():
    key, sep, value = line.partition('=')
    if not sep or key in keys or key not in defaults:
        sys.exit(1)
    keys.add(key)
    if re.match('GOOGLE_CLIENT_|JWT_|DB_PASSWORD|APP_DB_|POSTGRES_EXPORTER_|GRAFANA_', key):
        if not re.fullmatch('[0-9a-f]{64}', value) or len(set(value)) < 8 or value in secrets:
            sys.exit(1)
        secrets.add(value)
    elif value != defaults[key]:
        sys.exit(1)
sys.exit(keys != defaults.keys())
PY
}
tunnel_host() {
  local id started
  id=$(service_id cloudflared)
  [[ -n $id ]] || return 1
  started=$(dk inspect --format '{{.State.StartedAt}}' "$id")
  dk logs --since "$started" "$id" 2>&1 | awk '
    /https:\/\/[a-z0-9-]+\.trycloudflare\.com[[:space:]]*\|[[:space:]]*$/ {
      h=$0; sub(/^.*https:\/\//,"",h); sub(/[[:space:]|]+$/,"",h)
      if (h ~ /^[a-z0-9]([a-z0-9-]*[a-z0-9])?\.trycloudflare\.com$/ && length(h)<=81) hosts[h]=1
    }
    END {if(length(hosts)!=1) exit 1; for(h in hosts) print h}'
}
ready() {
  local id actual service
  actual=$(tunnel_host) && [[ $actual == "$host" ]] || return 1
  for service in nginx backend database; do
    id=$(service_id "$service")
    [[ -n $id && $(dk inspect -f '{{.State.Health.Status}}' "$id") == healthy ]] || return 1
  done
  public_compose exec -T nginx wget -q -T 3 -O /dev/null http://cloudflared:2000/ready &&
    public_compose exec -T nginx wget -q -T 3 --header "Host: $host" -O /dev/null http://127.0.0.1:8081/
}
no_demo_accounts() {
  local count
  count=$(public_compose exec -T database psql -XAt -v ON_ERROR_STOP=1 -U postgres -d transcendence <<'SQL'
SELECT count(*) FROM "User"
WHERE role = 'ADMIN' OR lower(username) IN ('othman','abdellatif','yassine','hamza','ayoub','salma','imane')
   OR lower(email) ~ '^(othman|abdellatif|yassine|hamza|ayoub|salma|imane)@leetspeed[.]ma$';
SQL
)
  [[ $count == 0 ]]
}
action=${1:-}
exec 9<scripts/public.sh
flock -n 9 || { echo 'Another public demo operation is running.' >&2; exit 1; }
if [[ $action == down-or-local ]]; then
  shift
  active=$(dk ps -aq --filter "label=com.docker.compose.project=$project")
  if [[ -z $active ]]; then exec "$@"; fi
fi
[[ $endpoint == unix://* ]] || { echo 'Public demos require a local Docker socket.' >&2; exit 1; }
case $action in
  down-or-local)
    close_demo
    scratch=$(mktemp -d)
    trap 'rm -rf -- "$scratch"' EXIT
    settings=$scratch/down.env
    create_settings "$settings"
    public_compose down
    ;;
  url)
    host=$(tunnel_host) && validate_settings && ready || { echo 'Public demo unavailable.' >&2; exit 1; }
    printf 'https://%s\n' "$host"
    ;;
  public)
    [[ -z ${LS_MODE:-}${LS_TARGET:-}${LS_RELEASE:-} ]] || exit 1
    trap 'rc=$?; if (( rc )); then close_demo; fi' EXIT
    trap 'exit 130' INT TERM
    if [[ ! -e $settings && ! -L $settings ]]; then
      existing=$(dk volume ls -q --filter "label=com.docker.compose.project=$project")
      [[ -z $existing ]] || { echo 'Restore the matching .env.public before startup.' >&2; exit 1; }
      create_settings "$settings"
    fi
    validate_settings || { echo 'Unsafe public demo settings.' >&2; exit 1; }
    if host=$(tunnel_host) && ready && no_demo_accounts; then printf 'https://%s\n' "$host"; exit 0; fi
    close_demo
    host=closed.invalid
    public_compose build nginx backend migration
    public_compose up -d --force-recreate --no-deps cloudflared
    for ((i=0;i<30;i++)); do
      if host=$(tunnel_host); then break; fi
      sleep 1
    done
    [[ -n $host ]] || { echo 'Tunnel did not provide a valid hostname.' >&2; exit 1; }
    public_compose up --no-build --wait --wait-timeout 150 backend
    no_demo_accounts || { echo 'Public demo refuses privileged or seeded accounts.' >&2; exit 1; }
    public_compose run --rm --no-deps -T --entrypoint wget nginx -q -T 5 -O /dev/null http://cloudflared:2000/ready
    [[ $(tunnel_host) == "$host" ]]
    public_compose up --no-build --wait --wait-timeout 60 nginx
    ready
    printf 'https://%s\n' "$host"
    ;;
  *) exit 2 ;;
esac
