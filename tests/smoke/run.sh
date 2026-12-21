#!/usr/bin/env bash
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../.."
for tool in bash docker git tar openssl node google-chrome timeout mktemp awk; do
  command -v "$tool" >/dev/null || { echo "Missing $tool" >&2; exit 1; }
done
node -e 'if (parseInt(process.versions.node) < 22) process.exit(1)' || { echo "Node 22+ required" >&2; exit 1; }
# Only local Docker sockets. Refuse remote contexts before creating resources.
endpoint=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
[[ $endpoint == unix://* ]] || { echo "Local Docker required" >&2; exit 1; }
project=ls-smoke-$(openssl rand -hex 10)
tmp=$(mktemp -d /tmp/leetspeed-smoke.XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
git archive HEAD backend frontend database nginx docker-compose.yml .dockerignore .env.example |
  (umask 022; tar -x -C "$tmp")
cd "$tmp"
# Isolate Compose interpolation from the caller's application and project settings.
port=$(node -e 'const s=require("net").createServer();s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')
export SMOKE_PORT="$port"
node --input-type=module <<'JS' > .env
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
for (const line of readFileSync('.env.example','utf8').split('\n')) {
  if (!/^[A-Z_]+=/.test(line)) continue;
  const [key,value] = line.split('=');
  const generate = /^(GOOGLE_CLIENT_|JWT_|DB_PASSWORD|APP_DB_|POSTGRES_EXPORTER_|GRAFANA_)/.test(key);
  const setting = generate ? randomBytes(32).toString('hex') :
    value.replace('https://localhost', 'https://localhost:' + process.env.SMOKE_PORT);
  console.log(key + '=' + setting);
}
JS
files=(-f docker-compose.yml -f "$here/docker-compose.smoke.yml")
if [[ ${SMOKE_NO_CPU_LIMITS:-0} == 1 ]]; then
  echo 'Using temporary CPU override'
  printf 'services:\n  backend:\n    cpus: !reset null\n  nginx:\n    cpus: !reset null\n  database:\n    cpus: !reset null\n' > cpu.yml
  files+=(-f cpu.yml)
fi
local_docker() {
  env -i HOME="$HOME" PATH="$PATH" DOCKER_HOST="$endpoint" SMOKE_PORT="$port" docker "$@"
}
dc() {
  local_docker compose -p "$project" --env-file .env --profile local-mail "${files[@]}" "$@"
}
dc config -q
# Only project-owned resources may be removed. Fail closed on a collision.
for kind in container network volume; do
  found=$(local_docker "$kind" ls -q --filter "name=$project")
  [[ -z $found ]] || exit 1
done
cleanup() {
  local rc=$?
  trap - EXIT
  set +e
  # Emit counts only. Even ordinary access lines may contain tokens.
  if dc logs --no-color nginx backend database migration > logs 2>&1; then
    # Summarize only known patterns, never URLs, referrers or error bodies.
    awk '
      tolower($0) ~ /error|fatal|panic|exception/ { errors++ }
      /HTTP\/[0-9.]+" 5[0-9][0-9]/ { server++ }
      /HTTP\/[0-9.]+" 4[0-9][0-9]/ {
        if (/POST \/api\/auth\/refresh HTTP\/[0-9.]+" 401/) anonymous++
        else {
          client++
          match($0, /HTTP\/[0-9.]+" 4[0-9][0-9]/)
          code = substr($0,RSTART+RLENGTH-3,3)
          area = "other"
          if (/ \/socket.io\//) area="socket"
          if (/ \/uploads\//) area="uploads"
          if (/ \/assets\//) area="assets"
          if (/ \/api\//) area="api"
          if (/ \/api\/auth\//) area="auth"
          print "Unexpected HTTP status",code,area
        }
      }
      /[?&](token|code|state)=/ { sensitive++ }
      END {
        printf "Log review: errors=%d HTTP_5xx=%d other_4xx=%d refresh_401=%d sensitive_queries=%d\n", errors,server,client,anonymous,sensitive
        if (server || client || errors) exit 1
      }' logs || rc=1
  else
    echo 'Log collection failed' >&2
    rc=1
  fi
  if ! dc --profile local-tools down --timeout 5 --volumes --rmi local > teardown 2>&1; then
    echo "Cleanup failed for $project" >&2
    rc=1
  fi
  for kind in container network volume; do
    remaining=$(local_docker "$kind" ls -q --filter "label=com.docker.compose.project=$project") || rc=1
    if [[ -n $remaining ]]; then
      echo "Leftover $kind resources in $project" >&2
      rc=1
    fi
  done
  rm -rf -- "$tmp" || rc=1
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT TERM
stack() {
  dc "$@" >> build.log 2>&1 || { echo "Compose $1 failed. Raw output withheld." >&2; return 1; }
}
echo "Building isolated project $project"
stack run --rm --no-deps --build -T local-cert
stack up --build --wait --wait-timeout 150 nginx mailpit
export MAIL_PORT CERT_PIN SMOKE_PASSWORD
MAIL_PORT=$(dc port mailpit 8025 | cut -d: -f2)
SMOKE_PASSWORD=$(openssl rand -hex 18)
CERT_PIN=$(dc exec -T nginx openssl x509 -in /etc/nginx/tls/fullchain.pem -pubkey -noout |
  openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | openssl base64)
snapshot() {
  dc exec -T database psql -XAt -v ON_ERROR_STOP=1 -U postgres -d transcendence <<'SQL'
SELECT (SELECT count(*) FROM "User"),
       (SELECT count(*) FROM "Match" WHERE status='FINISHED'),
       (SELECT count(*) FROM "MatchParticipant" WHERE wpm > 0 AND position IS NOT NULL),
       (SELECT count(*) FROM "Paragraph");
SQL
}
[[ $(snapshot) == '0|0|0|9' ]] || { echo 'Unexpected initial data'; exit 1; }
timeout -k 5 150 node "$here/browser-smoke.mjs" race
[[ $(snapshot) == '2|1|2|9' ]] || { echo 'Missing race data'; exit 1; }
echo 'Restarting database, API and proxy'
stack stop nginx backend database
stack up --wait --wait-timeout 100 nginx
[[ $(snapshot) == '2|1|2|9' ]] || { echo 'Persistence failed'; exit 1; }
timeout -k 5 80 node "$here/browser-smoke.mjs" restart
echo 'PASS restart and persistence'
