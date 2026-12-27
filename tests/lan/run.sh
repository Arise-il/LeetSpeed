#!/usr/bin/env bash
# Linux, local Docker, Node 22+, Chrome. Never start on an actual LAN address.
set -euo pipefail
cd "$(dirname "$0")/../.."
repo=$PWD
source scripts/lan.sh
sandbox=$(mktemp -d /tmp/leetspeed-test.XXXXXXXX)
trap 'rm -rf -- "$sandbox"' EXIT
project=ls-lan-$(openssl rand -hex 10)
endpoint=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
[[ $endpoint == unix://* ]]
export DOCKER_HOST="$endpoint"
mkdir "$sandbox/app" "$sandbox/bin"
git archive HEAD backend frontend database nginx .dockerignore .env.example docker-compose.yml docker-compose.local.yml |
  (umask 022; tar -x -C "$sandbox/app")
cp Makefile docker-compose.lan.yml "$sandbox/app"
cp nginx/docker-entrypoint.sh "$sandbox/app/nginx/"
cd "$sandbox/app"
mkdir scripts
cp "$repo/scripts/lan.sh" scripts/
if [[ ${LAN_NO_CPU_LIMITS:-0} == 1 ]]; then
  sed -i '/^    cpus:/d' docker-compose.yml
fi

# Test the real selector against synthetic iproute2 output, without launching Docker.
(
  export PATH="$sandbox/bin:$PATH"
  cat > "$sandbox/bin/ip" <<'STUB'
#!/bin/sh
case "$*" in
  *route*) cat routes ;;
  *addr*) cat links ;;
  *) exit 1 ;;
esac
STUB
  chmod +x "$sandbox/bin/ip"
  unset LS_LAN_IP
  echo '[]' > routes
  echo '[]' > links
  if select_address 2>/dev/null; then exit 1; fi
  cat > links <<'JSON'
[{"ifname":"docker0","link_type":"ether","operstate":"UP","addr_info":[{"scope":"global","local":"172.17.0.1","prefixlen":16}]},
 {"ifname":"wlan0","link_type":"ether","operstate":"UP","addr_info":[{"scope":"global","local":"192.168.1.8","prefixlen":24}]},
 {"ifname":"eth0","link_type":"ether","operstate":"UP","addr_info":[{"scope":"global","local":"10.0.0.8","prefixlen":24}]}]
JSON
  if select_address 2>/dev/null; then exit 1; fi
  echo '[{"dev":"wlan0","metric":10},{"dev":"eth0","metric":20}]' > routes
  [[ $(select_address) == 192.168.1.8 ]]
  [[ $(LS_LAN_IP=10.0.0.8 select_address) == 10.0.0.8 ]]
  for ip in '' bad 0.0.0.0 127.0.0.1 8.8.8.8 172.17.0.1 192.168.1.9; do
    if DOCKER_HOST=disabled make lan LAN_IP="$ip" > bad.log 2>&1; then exit 1; fi
    grep -q 'LAN_IP must' bad.log
  done
)
echo 'PASS selection, ambiguity and override rejection'

# Substitute only the project name and selector in the disposable launcher.
sed -i 's|@bash scripts/lan.sh|@bash scripts/loopback.sh|' Makefile
export TEST_PROJECT="$project"
cat > scripts/loopback.sh <<'SH'
source scripts/lan.sh
project=$TEST_PROJECT
select_address() {
  case "$LS_LAN_IP" in
    127.0.0.2|127.0.0.3) echo "$LS_LAN_IP" ;;
    *) exit 1 ;;
  esac
}
lan "$1"
SH
for kind in container network volume; do
  found=$(dk "$kind" ls -q --filter "name=$project")
  [[ -z $found ]]
done
check_config() {
  dc config --format json | python3 -c '
import json,sys
s=json.load(sys.stdin)["services"]
origin="https://"+sys.argv[1]+":8443"
env=s["backend"]["environment"]
assert env["CORS_ORIGIN"]==env["FRONTEND_URL"]==origin
assert s["nginx"]["environment"]["SERVER_NAME"]==sys.argv[1]
ports=[(name,p["host_ip"],p["target"]) for name,v in s.items() for p in v.get("ports",[])]
assert sorted(ports)==[("mailpit","127.0.0.1",8025),("nginx",sys.argv[1],8443)]
' "$address"
}
# Render a realistic LAN origin without publishing it.
settings=test.env
address=192.168.1.8
create_settings "$settings"
check_config
echo 'PASS LAN origin and port configuration'
settings=.env.lan
address=127.0.0.2
cleanup() {
  local rc=$?
  trap - EXIT
  if [[ ! -f $settings ]]; then settings=test.env; fi
  if [[ -f $settings ]]; then
    dc --profile local-tools down -v --rmi local --timeout 5 > cleanup.log 2>&1 || rc=1
  fi
  rm -rf -- "$sandbox"
  exit "$rc"
}
trap cleanup EXIT
start() {
  make lan LAN_IP="$address" > startup.log 2>&1 || {
    echo 'LAN startup failed. Raw logs withheld.' >&2
    return 1
  }
  grep -Fxq "LAN ready: https://$address:8443" startup.log
  [[ $(stat -c %a "$settings") == 600 ]]
  dc exec -T nginx cat /etc/nginx/tls/fullchain.pem > site.crt
  openssl verify -CAfile site.crt -verify_ip "$address" site.crt
  check_config
  for service in database backend; do
    [[ -z $(dk port "$(dc ps -q "$service")") ]]
  done
  for path in health metrics stub_status; do
    [[ $(curl --noproxy '*' -sS --cacert site.crt -o /dev/null -w '%{http_code}' "https://$address:8443/$path") == 404 ]]
  done
}
browser() {
  export SMOKE_HOST="$address" SMOKE_PORT=8443 MAIL_PORT CERT_PIN
  MAIL_PORT=$(dc port mailpit 8025)
  [[ $MAIL_PORT == 127.0.0.1:* ]]
  MAIL_PORT=${MAIL_PORT##*:}
  CERT_PIN=$(openssl x509 -in site.crt -pubkey -noout | openssl pkey -pubin -outform der |
    openssl dgst -sha256 -binary | openssl base64)
  (cd "$sandbox"; timeout -k 5 150 node "$repo/tests/smoke/browser-smoke.mjs" "$1")
}
stop() {
  make lan-down > stop.log 2>&1
  [[ -z $(dc ps -aq) ]]
}
export SMOKE_PASSWORD
SMOKE_PASSWORD=$(openssl rand -hex 18)
start
cp site.crt first.crt
start
cmp first.crt site.crt
echo 'PASS repeated startup, TLS reuse and private services'
browser race
stop
mv "$settings" saved.env
if make lan LAN_IP="$address" > missing.log 2>&1; then exit 1; fi
grep -q 'restore the original .env.lan' missing.log
[[ ! -e $settings ]]
mv saved.env "$settings"
echo 'PASS missing credentials safeguard'
address=127.0.0.3
start
if openssl verify -CAfile first.crt -verify_ip "$address" first.crt 2>/dev/null; then exit 1; fi
browser restart
stop
echo 'PASS shutdown, address change, TLS rotation and persistence'
