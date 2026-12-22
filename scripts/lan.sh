#!/usr/bin/env bash
set -euo pipefail
umask 077
project=leetspeed-lan
fail() { echo "LAN: $*" >&2; exit 1; }

select_address() {
  python3 - "${LS_LAN_IP:-}" <<'PY'
import ipaddress, json, re, subprocess, sys

def ip(*args):
    return json.loads(subprocess.check_output(['ip', '-j', '-4', *args]))

private = [ipaddress.ip_network(n) for n in ('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16')]
candidates = {}
for link in ip('-d', 'addr', 'show', 'up'):
    name = link['ifname']
    if (link.get('link_type') != 'ether' or link.get('operstate') != 'UP'
            or link.get('linkinfo', {}).get('info_kind') not in (None, 'vlan', 'bond')
            or re.match(r'^(docker|br-|virbr|veth|tun|tap|tailscale|wg|vmnet|vboxnet)', name)):
        continue
    for info in link.get('addr_info', []):
        if info['scope'] != 'global' or info.get('deprecated') or info.get('tentative'):
            continue
        addr = ipaddress.ip_interface(f"{info['local']}/{info['prefixlen']}")
        if (any(addr.ip in net for net in private) and
                addr.ip not in (addr.network.network_address, addr.network.broadcast_address)):
            candidates[str(addr.ip)] = name

override = sys.argv[1]
if override:
    if override not in candidates:
        sys.exit('LAN_IP must be an assigned private IPv4 address on an active LAN interface.')
    print(override)
elif not candidates:
    sys.exit('No active private IPv4 LAN address found.')
else:
    routes = [r for r in ip('route', 'show', 'default') if r.get('dev') in candidates.values()]
    preferred = set()
    for route in routes:
        if route.get('metric', 0) == min(r.get('metric', 0) for r in routes):
            preferred.update(a for a, dev in candidates.items()
                             if dev == route['dev'] and route.get('prefsrc', a) == a)
    choices = preferred or set(candidates)
    if len(choices) != 1:
        sys.exit('Multiple LAN addresses. Select one with make lan LAN_IP=<address>.')
    print(choices.pop())
PY
}

dk() { env -i PATH="$PATH" HOME="$HOME" DOCKER_HOST="$endpoint" docker "$@"; }
dc() {
  env -i PATH="$PATH" HOME="$HOME" DOCKER_HOST="$endpoint" LAN_IP="$address" \
    docker compose -p "$project" --env-file "$settings" --profile local-mail \
    -f docker-compose.yml -f docker-compose.local.yml -f docker-compose.lan.yml "$@"
}

# Generate independent database and signing keys once. Never import a developer's .env.
create_settings() {
  python3 - "$1" <<'PY'
from pathlib import Path
import re, secrets, sys
with Path(sys.argv[1]).open('x') as out:
    for line in Path('.env.example').read_text().splitlines():
        if re.match(r'^[A-Z_]+=', line):
            key, value = line.split('=', 1)
            if re.match('GOOGLE_CLIENT_|JWT_|DB_PASSWORD|APP_DB_|POSTGRES_EXPORTER_|GRAFANA_', key):
                value = secrets.token_hex(32)
            print(key + '=' + value, file=out)
PY
}

lan() {
  local action=$1 address settings=.env.lan endpoint existing
  [[ $action == lan || $action == lan-down ]] || fail 'use make lan or make lan-down'
  [[ -z ${LS_MODE:-}${LS_TARGET:-}${LS_RELEASE:-} ]] || fail 'do not combine LAN and deployment options'
  # Shutdown must still work after disconnecting from Wi-Fi.
  address=127.0.0.1
  if [[ $action == lan ]]; then address=$(select_address); fi
  endpoint=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
  [[ $endpoint == unix://* ]] || fail 'use a local Docker daemon'
  exec 9<scripts/lan.sh
  flock -n 9 || fail 'another LAN operation is running'
  tmp=$(mktemp -d /tmp/leetspeed-lan.XXXXXXXX)
  trap 'rm -rf -- "$tmp"' EXIT
  if [[ $action == lan-down ]]; then
    settings=$tmp/down.env
    create_settings "$settings"
    dc down
    return
  fi

  if [[ ! -e $settings && ! -L $settings ]]; then
    existing=$(dk volume ls -q --filter "name=^${project}_postgres18_data$")
    [[ -z $existing ]] || fail 'restore the original .env.lan for the existing database'
    create_settings "$settings"
  fi
  [[ -f $settings && ! -L $settings && -O $settings && $(stat -c %a "$settings") == 600 ]] ||
    fail 'use a private .env.lan owned by you (mode 0600)'
  dc config -q
  dc --profile local-tools build local-cert nginx backend migration
  # Stop the old listener before replacing a certificate or changing interfaces.
  dc stop nginx
  dc run --rm --no-deps -T local-cert
  [[ $(select_address) == "$address" ]] || fail 'network changed during startup, try again'
  if ! dc up --no-build --wait --wait-timeout 180 nginx ||
     [[ $(dc port nginx 8443) != "$address:8443" ]] ||
     ! dc exec -T nginx cat /etc/nginx/tls/fullchain.pem > "$tmp/lan.crt" ||
     ! curl --noproxy '*' --fail --silent --show-error --max-time 10 \
       --cacert "$tmp/lan.crt" "https://$address:8443/" -o /dev/null; then
    dc stop nginx
    fail 'HTTPS readiness failed'
  fi
  printf 'LAN ready: https://%s:8443\n' "$address"
  openssl x509 -in "$tmp/lan.crt" -noout -fingerprint -sha256
  printf 'Host-only test inbox: http://%s\n' "$(dc port mailpit 8025)"
}

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then
  cd "$(dirname "$0")/.."
  lan "${1:-}"
fi
