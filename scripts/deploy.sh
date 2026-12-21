#!/usr/bin/env bash
# Run on the selected machine. This script never fetches, switches Git refs or uses SSH.
set -euo pipefail
cd "$(dirname "$0")/.."

fail() { echo "Deployment refused: $*" >&2; exit 1; }
action=${1:-}
mode=${LS_MODE:-}
target=${LS_TARGET:-local}
release=${LS_RELEASE:-}

case "$action" in
  dev|prod)
    [[ -z $mode && $target == local ]] || fail 'use make deploy for explicit mode or target'
    mode=$action
    action=deploy ;;
  deploy|status|logs|down) ;;
  *) fail 'unknown action' ;;
esac

case "$target:$mode" in
  local:dev|local:prod)
    project=leetspeed-$mode
    settings=.env
    files=(-f docker-compose.local.yml --profile local-mail)
    if [[ $mode == dev ]]; then files+=(-f docker-compose.dev.yml); fi ;;
  vps:prod)
    project=leetspeed-vps
    settings=.env.production
    files=(-f docker-compose.production.yml)
    if [[ $action == deploy && -z $release ]]; then fail 'supply RELEASE=<full commit SHA>'; fi ;;
  *) fail 'use MODE=dev or MODE=prod; TARGET=vps requires MODE=prod' ;;
esac

if [[ -n $release ]]; then
  [[ $action == deploy && $release =~ ^[0-9a-f]{40}$ ]] || fail 'expected a full deployment commit SHA'
  [[ $(git rev-parse --verify HEAD) == "$release" ]] || fail 'HEAD does not match RELEASE'
  changes=$(git status --porcelain --untracked-files=all) || fail 'cannot check release files'
  [[ -z $changes ]] || fail 'release checkout must be clean'
fi
[[ -s $settings ]] || fail "missing $settings"
endpoint=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
[[ $endpoint == unix://* ]] || fail 'use the local Docker daemon on the intended host'

# Only the selected env file supplies application variables and Compose profiles.
dc() {
  env -i HOME="$HOME" PATH="$PATH" DOCKER_HOST="$endpoint" docker compose \
    -p "$project" --env-file "$settings" -f docker-compose.yml "${files[@]}" "$@"
}
dc config -q
case "$action" in
  status) dc ps -a; exit ;;
  logs)
    # Remove query strings from access logs and referrers before displaying them.
    dc logs --tail 100 -f | sed -u -E 's/\?[^[:space:]"]+/?[redacted]/g'
    exit ;;
  down) dc down; exit ;;
esac

if [[ $target == vps ]]; then
  [[ -s .acme/serving/fullchain.pem && -s .acme/serving/privkey.pem ]] ||
    fail 'bootstrap certificates before public startup'
  # Check the resolved configuration in memory. Never echo the rendered environment.
  dc config --format json | python3 -c '
import json, sys
services = json.load(sys.stdin)["services"]
host = services["nginx"]["environment"]["SERVER_NAME"]
env = services["backend"]["environment"]
site = "https://" + host
if ("." not in host or host == "example.com" or host.endswith(".example.com") or
    env["FRONTEND_URL"] != site or env["CORS_ORIGIN"] != site or
    env["GOOGLE_CALLBACK_URL"] != site + "/api/auth/google/callback" or
    env["SMTP_HOST"] in ("mailpit", "smtp.example.com") or
    not env.get("SMTP_PORT") or
    (env["SMTP_SECURE"],env["SMTP_REQUIRE_TLS"]) not in (("true","false"),("false","true")) or
    any(len(env[key]) < 16 for key in ("JWT_ACCESS_SECRET","JWT_REFRESH_SECRET"))):
    sys.exit("Check production DNS name, origins, OAuth, signing secrets and mail settings")
'
  services=(nginx)
elif [[ $mode == prod ]]; then
  dc run --rm --no-deps --build -T local-cert
  services=(nginx)
else
  services=(frontend)
fi

# Start the application dependency graph only. Never start monitoring host mounts here.
dc up --build --wait --wait-timeout 180 "${services[@]}"
case "$target:$mode" in
  local:dev) echo "$project ready at http://localhost:5173 (Mailpit http://127.0.0.1:8026)" ;;
  local:prod) echo "$project ready at https://localhost (Mailpit http://127.0.0.1:8025)" ;;
  vps:prod) echo "$project ready at release $release" ;;
esac
