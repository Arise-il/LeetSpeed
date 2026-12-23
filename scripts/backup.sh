#!/usr/bin/env bash
# Shared helpers are also used by restore.sh.
set -euo pipefail
umask 077
cd "$(dirname "${BASH_SOURCE[0]}")/.."

fail() { echo "Recovery refused: $*" >&2; exit 1; }
recovery_name() { [[ $1 =~ ^leetspeed-recovery-[a-z0-9][a-z0-9-]{0,31}$ ]]; }

setup() {
  local target=${LS_TARGET:-local}
  settings=.env
  files=(-f docker-compose.yml -f docker-compose.local.yml)
  case "$target:${LS_MODE:-}" in
    local:dev) project=leetspeed-dev; files+=(-f docker-compose.dev.yml) ;;
    local:prod) project=leetspeed-prod ;;
    home:prod)
      exec 8<scripts/home-tunnel.sh
      flock -n 8 || fail 'home deployment or recovery is busy'
      project=leetspeed-home; settings=.env.home
      [[ -f $settings && ! -L $settings && -O $settings && $(stat -c %a "$settings") == 600 ]] ||
        fail 'use an owner-only .env.home (mode 0600)'
      files=(-f docker-compose.yml) ;;
    vps:prod) project=leetspeed-vps; settings=.env.production
      files=(-f docker-compose.yml -f docker-compose.production.yml) ;;
    leetspeed-recovery-*:prod) recovery_name "$target" || fail 'invalid recovery source'
      project=$target ;;
    *) fail 'specify MODE=dev or MODE=prod and a valid target' ;;
  esac
  [[ -s $settings ]] || fail "missing $settings"
  endpoint=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
  [[ $endpoint == unix://* ]] || fail 'local Docker socket required'
  dk image inspect postgres:18 >/dev/null
  dc config -q
}

dk() { env -i HOME="$HOME" PATH="$PATH" DOCKER_HOST="$endpoint" docker "$@"; }
dc() { dk compose -p "$project" --env-file "$settings" "${files[@]}" "$@"; }
db() { dc exec -T database "$@"; }
helper() { dk run --rm -i --pull never --network none --security-opt no-new-privileges "$@"; }

private_dir() {
  [[ $1 == /* && -d $1 && ! -L $1 && -O $1 ]] || fail 'use an existing absolute directory you own'
  local path
  path=$(realpath -e -- "$1")
  local checkout
  checkout=$(pwd -P)
  [[ $path != "$checkout" && $path != "$checkout/"* && $(stat -c %a "$path") == 700 ]] ||
    fail 'use a private directory (0700) outside the checkout'
  printf '%s\n' "$path"
}

# Starting the database alone does not provision the backend's volume.
create_uploads() {
  local name=${project}_uploads_data token
  token=$(cat /proc/sys/kernel/random/uuid)
  dk volume create --label "com.docker.compose.project=$project" \
    --label com.docker.compose.volume=uploads_data --label "recovery.id=$token" "$name" >/dev/null
  [[ $(dk volume inspect -f '{{index .Labels "recovery.id"}}' "$name") == "$token" ]] ||
    fail 'uploads volume already exists'
}

# Only named Compose volumes belonging to this project may be mounted.
uploads() {
  local volume=${project}_uploads_data owner
  owner=$(dk volume inspect -f '{{index .Labels "com.docker.compose.project"}}' "$volume")
  [[ $owner == "$project" ]] || fail 'missing or foreign uploads volume'
  helper --mount "type=volume,source=$volume,target=/uploads,volume-nocopy${1:+,$1}" \
    postgres:18 "${@:2}"
}

# Never let an archive supply filenames to sha256sum or extract links/devices.
verify() (
  cd "$1" || exit 1
  python3 - <<'PY' || exit 1
import datetime, pathlib, re, tarfile
files = ['manifest', 'database.dump', 'uploads.tar', 'SHA256SUMS']
if {p.name for p in pathlib.Path('.').iterdir()} != set(files):
    raise SystemExit('Unexpected or incomplete backup')
for name in files:
    p = pathlib.Path(name)
    if p.is_symlink() or not p.is_file() or not p.stat().st_size:
        raise SystemExit('Invalid backup file')
lines = pathlib.Path('SHA256SUMS').read_text().splitlines()
if len(lines) != 3 or any(not re.fullmatch('[a-f0-9]{64}  '+re.escape(n), line)
                          for n, line in zip(files, lines)):
    raise SystemExit('Invalid checksum list')
metadata = pathlib.Path('manifest').read_text()
match = re.fullmatch(r'leetspeed-pg18-v1\nsource=leetspeed-[a-z0-9-]+\n'
                     r'created=([0-9]{8}T[0-9]{6}Z)\ncheckout=[a-f0-9]{40}\n', metadata)
if not match:
    raise SystemExit('Invalid backup manifest')
datetime.datetime.strptime(match[1], '%Y%m%dT%H%M%SZ')
with tarfile.open('uploads.tar', 'r:') as archive:
    for item in archive:
        path = pathlib.PurePosixPath(item.name)
        if path.is_absolute() or '..' in path.parts or not (item.isfile() or item.isdir()):
            raise SystemExit('Unsafe upload entry')
PY
  sha256sum --strict --check --status SHA256SUMS || exit 1
  helper --user postgres postgres:18 pg_restore --file=/dev/null < database.dump >/dev/null
)

quiet_source() {
  local active writers
  active=$(dk ps -q --filter "volume=${project}_uploads_data")
  writers=$(dc ps --status running --services)
  [[ -z $active && ! $writers =~ (backend|migration) ]] || fail 'stop writers and migration before backup'
}

backup() {
  setup
  local root stamp days=${LS_RETENTION:-7}
  [[ $days =~ ^[1-9][0-9]{0,3}$ ]] || fail 'RETENTION_DAYS must be 1 to 9999'
  [[ -z ${LS_RESTORE_PROJECT:-} && -z ${LS_BACKUP:-} ]] || fail 'unexpected restore options'
  root=$(private_dir "${LS_BACKUP_DIR:-}")
  exec 9<"$root"
  flock -n 9 || fail 'storage busy'
  quiet_source
  stamp=$(date -u +%Y%m%dT%H%M%SZ)
  partial=$(mktemp -d "$root/.partial.XXXXXXXX")
  trap 'rm -rf -- "$partial"' EXIT
  db pg_dump -U postgres -Fc transcendence > "$partial/database.dump"
  uploads readonly tar -C /uploads -cf - . > "$partial/uploads.tar"
  quiet_source
  local revision
  revision=$(git rev-parse --verify HEAD)
  printf 'leetspeed-pg18-v1\nsource=%s\ncreated=%s\ncheckout=%s\n' "$project" "$stamp" "$revision" > "$partial/manifest"
  (cd "$partial" && sha256sum manifest database.dump uploads.tar > SHA256SUMS)
  verify "$partial"
  [[ ! -e $root/$stamp ]] || fail 'timestamp collision'
  mv -T -- "$partial" "$root/$stamp"
  trap - EXIT
  echo "Backup ready: $root/$stamp"

  # Retire only intact sets from this source. Leave damaged or unrelated files for review.
  local old cutoff
  cutoff=$(date -u -d "$days days ago" +%Y%m%dT%H%M%SZ)
  for old in "$root"/????????T??????Z; do
    [[ -d $old && ! -L $old && ${old##*/} =~ ^[0-9]{8}T[0-9]{6}Z$ && ${old##*/} < $cutoff ]] || continue
    [[ -f $old/manifest && ! -L $old/manifest ]] || continue
    grep -Fxq "source=$project" "$old/manifest" || continue
    grep -Fxq "created=${old##*/}" "$old/manifest" || continue
    if verify "$old"; then
      rm -- "$old"/{manifest,database.dump,uploads.tar,SHA256SUMS}
      rmdir -- "$old"
    else
      echo "Retained invalid set ${old##*/} for manual review" >&2
    fi
  done
}

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then backup; fi
