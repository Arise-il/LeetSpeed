#!/usr/bin/env bash
# Exercise the production launcher against a local HTTPS reverse proxy that emits
# Cloudflare-shaped logs. The mock replaces the connector image and entrypoint.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
repo=$PWD
tmp=$(mktemp -d /tmp/ls-public-test.XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
project=ls-public-$(openssl rand -hex 10)
endpoint=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
[[ $endpoint == unix://* ]]
export DOCKER_HOST="$endpoint"
docker_cmd() { env -i HOME="$HOME" PATH="$PATH" DOCKER_HOST="$endpoint" docker "$@"; }
[[ -z $(docker_cmd ps -aq --filter "label=com.docker.compose.project=$project") ]]
[[ -z $(docker_cmd volume ls -q --filter "label=com.docker.compose.project=$project") ]]
mkdir "$tmp/app" "$tmp/mock"
git archive HEAD backend frontend nginx database .env.example .dockerignore docker-compose.yml docker-compose.local.yml scripts/lan.sh |
  (umask 022; tar -xf - -C "$tmp/app")
for f in Makefile docker-compose.public.yml scripts/public.sh nginx/public.conf nginx/dockerfile nginx/docker-entrypoint.sh frontend/src/pages/SignInPage.tsx frontend/src/components/auth/AuthCard.tsx; do
  cp -p "$f" "$tmp/app/$f"
done
cd "$tmp/app"
if [[ ${PUBLIC_NO_CPU_LIMITS:-0} == 1 ]]; then sed -i '/^    cpus:/d' docker-compose.yml; fi
sed -i "s/^project=leetspeed-public$/project=$project/;s/-f docker-compose.public.yml /-f docker-compose.public.yml -f mock.yml /" scripts/public.sh
cat > mock.yml <<'YAML'
services:
  cloudflared:
    image: nginxinc/nginx-unprivileged:stable-alpine
    entrypoint: [/bin/sh, /mock/start]
    command: []
    user: "101:101"
    read_only: false
    volumes: ["../mock:/mock:ro"]
    ports: ["127.0.0.1::8443"]
YAML
cat > "$tmp/mock/start" <<'SH'
set -eu
echo "INF | https://$(cat /mock/host) |"
exec nginx -c /mock/nginx.conf -g 'daemon off;'
SH
cat > "$tmp/mock/nginx.conf" <<'NGINX'
pid /tmp/mock.pid;
events {}
http {
  access_log off;
  error_log /dev/stderr crit;
  server { listen 2000; location = /ready { if (-f /mock/offline) { return 503; } return 200; } }
  server {
    listen 8443 ssl;
    ssl_certificate /mock/cert.pem;
    ssl_certificate_key /mock/key.pem;
    resolver 127.0.0.11 valid=1s;
    location / {
      set $origin nginx:8081;
      proxy_http_version 1.1;
      proxy_set_header Host $http_host;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection $http_connection;
      proxy_pass http://$origin;
    }
  }
}
NGINX
openssl req -x509 -nodes -newkey rsa:2048 -days 1 -subj /CN=fixture-a.trycloudflare.com \
  -addext subjectAltName=DNS:fixture-a.trycloudflare.com,DNS:fixture-b.trycloudflare.com \
  -keyout "$tmp/mock/key.pem" -out "$tmp/mock/cert.pem" 2>/dev/null
chmod 755 "$tmp/mock"
chmod 644 "$tmp/mock/"*
dc() {
  env -i HOME="$HOME" PATH="$PATH" DOCKER_HOST="$endpoint" PUBLIC_HOST=closed.invalid docker compose \
    -p "$project" --env-file .env.public --profile local-mail -f docker-compose.yml -f docker-compose.local.yml \
    -f docker-compose.public.yml -f mock.yml "$@"
}
cleanup() {
  local rc=$?
  trap - EXIT
  if [[ -f .env.public ]]; then dc down --volumes --rmi local --timeout 4 >"$tmp/cleanup" 2>&1 || rc=1; fi
  rm -rf -- "$tmp"
  exit "$rc"
}
trap cleanup EXIT
start() {
  if ! make public > "$tmp/start" 2>&1; then
    echo 'Demo startup failed' >&2
    tail -8 "$tmp/start" | cut -c1-140 >&2
    dc logs --no-color --no-log-prefix nginx | tail -5 >&2
    dc logs --no-color --no-log-prefix nginx 2>/dev/null | grep -E "Permission denied|cannot open|\[emerg\]" | head -3 >&2 || true
    return 1
  fi
}
unavailable() { if make url >/dev/null 2>&1; then return 1; fi; }
reject() { if make public > "$tmp/start" 2>&1; then return 1; fi; }
export SMOKE_PUBLIC_HOST=fixture-a.trycloudflare.com SMOKE_PORT MAIL_PORT CERT_PIN SMOKE_PASSWORD
echo invalid.example > "$tmp/mock/host"
chmod 644 "$tmp/mock/host"
unavailable
reject
grep -q 'did not provide a valid hostname' "$tmp/start"
unavailable
echo 'PASS unavailable tunnel and untrusted hostname'
cp .env.public "$tmp/settings"
sed -i 's/^JWT_ACCESS_SECRET=.*/JWT_ACCESS_SECRET=unsafe/' .env.public
reject
grep -q 'Unsafe public demo settings' "$tmp/start"
cp "$tmp/settings" .env.public
echo "$SMOKE_PUBLIC_HOST" > "$tmp/mock/host"
start
[[ $(make -s url) == "https://$SMOKE_PUBLIC_HOST" ]]
touch "$tmp/mock/offline"
unavailable
rm "$tmp/mock/offline"
[[ $(make -s url) == "https://$SMOKE_PUBLIC_HOST" ]]
id=$(dc ps -q cloudflared)
start
[[ $(dc ps -q cloudflared) == "$id" ]]
echo 'PASS safe configuration and repeated start'
browser() {
  SMOKE_PORT=$(dc port cloudflared 8443 | cut -d: -f2)
  MAIL_PORT=$(dc port mailpit 8025 | cut -d: -f2)
  (cd "$tmp"; timeout -k 5 180 node "$repo/tests/smoke/browser-smoke.mjs" "$1")
}
CERT_PIN=$(openssl x509 -in "$tmp/mock/cert.pem" -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | openssl base64)
SMOKE_PASSWORD=$(openssl rand -hex 18)
browser race
request() {
  curl -sS --noproxy '*' --cacert "$tmp/mock/cert.pem" --connect-to "$1:443:127.0.0.1:$SMOKE_PORT" \
    -o /dev/null -w '%{http_code}' "https://$1$2"
}
for route in /admin /api/admin /api/auth/google /metrics /health /stub_status; do
  [[ $(request "$SMOKE_PUBLIC_HOST" "$route") == 404 ]]
done
for service in nginx database backend; do [[ -z $(docker_cmd port "$(dc ps -q "$service")") ]]; done
make down > "$tmp/down" 2>&1
unavailable
[[ -z $(dc ps -q) ]]
export SMOKE_PUBLIC_HOST=fixture-b.trycloudflare.com
echo "$SMOKE_PUBLIC_HOST" > "$tmp/mock/host"
start
browser restart
[[ $(request fixture-a.trycloudflare.com /) == 421 ]]
echo 'PASS changed origin, old host rejection and private routes'
dc exec -T database psql -Xq -v ON_ERROR_STOP=1 -U postgres -d transcendence -c "UPDATE \"User\" SET username='othman' WHERE id=(SELECT min(id) FROM \"User\");" >/dev/null
reject
grep -q 'refuses privileged or seeded accounts' "$tmp/start"
unavailable
make down > "$tmp/down" 2>&1
[[ -z $(dc ps -q) ]]
echo 'PASS account gate and shutdown'
