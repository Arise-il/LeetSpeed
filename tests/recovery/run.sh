#!/usr/bin/env bash
# No host ports, existing project settings, real accounts or external downloads.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
repo=$PWD
GIT_DIR=$(git rev-parse --absolute-git-dir)
export GIT_DIR
endpoint=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
[[ $endpoint == unix://* ]] || exit 1
id=$(openssl rand -hex 9)
src=leetspeed-recovery-src-$id
dst=leetspeed-recovery-dst-$id
tmp=$(mktemp -d /tmp/ls-recovery.XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
mkdir "$tmp/app" "$tmp/store"
cp -r Makefile scripts database docker-compose*.yml "$tmp/app/"
cd "$tmp/app"
chmod 755 database/init.sh
if [[ ${RECOVERY_NO_CPU_LIMITS:-0} == 1 ]]; then
  sed -i '/^    cpus:/d' docker-compose.yml
fi
python3 - "$repo/.env.example" <<'PY' >.env
import re, secrets, sys
for line in open(sys.argv[1]):
    if re.match('^[A-Z_]+=', line):
        key, value = line.rstrip().split('=', 1)
        if re.match('GOOGLE_CLIENT_|JWT_|DB_PASSWORD|APP_DB_|POSTGRES_EXPORTER_|GRAFANA_', key):
            value = secrets.token_hex(24)
        print(key+'='+value)
PY
# Use the same helpers as the operators, with random private project names.
source scripts/backup.sh
LS_MODE=prod
LS_TARGET=$src
setup
for kind in container network volume; do
  existing=$(dk "$kind" ls -q --filter "name=$id")
  [[ -z $existing ]] || exit 1
done
cleanup() {
  local rc=$?
  trap - EXIT
  if [[ -n ${busy:-} ]]; then dk rm -fv "$busy" >/dev/null || rc=1; fi
  for project in "$src" "$dst"; do
    dc down --timeout 3 --volumes > "$tmp/down" 2>&1 || rc=1
  done
  rm -rf -- "$tmp"
  exit "$rc"
}
trap cleanup EXIT
dc up --no-deps --pull never --no-build --wait --wait-timeout 90 database
create_uploads
sql() { db psql -XAtq -v ON_ERROR_STOP=1 -U app_user -d transcendence "$@"; }
# Apply the repository SQL in order, tracking a disposable migration ledger.
sql -c 'CREATE TABLE "_prisma_migrations" (migration_name text PRIMARY KEY)'
for migration in "$repo"/backend/app/prisma/migrations/*/migration.sql; do
  sql < "$migration"
  name=$(basename "$(dirname "$migration")")
  sql -c "INSERT INTO \"_prisma_migrations\" VALUES ('$name')"
done
sql <<'SQL'
INSERT INTO "User" (username, email, "avatarUrl") VALUES
('fixture', 'fixture@example.invalid', '/uploads/avatar.png'),
('second', 'second@example.invalid', NULL);
SQL
printf '%s' 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=' |
  base64 -d | uploads '' sh -ec 'cat > /uploads/avatar.png'
snapshot() {
  sql -c 'SELECT * FROM "User" ORDER BY id; SELECT * FROM "_prisma_migrations" ORDER BY migration_name; SELECT * FROM "Paragraph" ORDER BY id'
  uploads readonly sha256sum /uploads/avatar.png
}
snapshot > "$tmp/before"
reject() {
  if "$@" > "$tmp/rejection" 2>&1; then fail 'expected refusal'; fi
}
save() { make backup MODE=prod TARGET="$src" BACKUP_DIR="$tmp/store" "$@"; }
recover() { make restore MODE=prod BACKUP="$1" RESTORE_PROJECT="$2"; }
busy=$(dk run --pull never --network none --rm -d -v "${src}_uploads_data:/uploads" postgres:18 sleep 120)
reject save
grep -q 'stop writers' "$tmp/rejection"
dk stop -t 1 "$busy" >/dev/null
busy=
reject save RETENTION_DAYS=0
chmod 755 "$tmp/store"
reject save
chmod 700 "$tmp/store"
save
setdir=$(find "$tmp/store" -mindepth 1 -maxdepth 1 -type d)
[[ $(stat -c %a "$setdir") == 700 && $(stat -c %a "$setdir/database.dump") == 600 ]]
reject make restore MODE=prod BACKUP="$setdir"
reject recover "$setdir" leetspeed-prod
busy=$(dk create --network none --pull never --name "$dst-existing" postgres:18 true)
reject recover "$setdir" "$dst"
grep -q 'destination name in use' "$tmp/rejection"
dk rm -v "$busy" >/dev/null
busy=
reject recover "$setdir" "$src"
grep -q 'project already exists' "$tmp/rejection"
cp -r "$setdir" "$tmp/bad"
rm "$tmp/bad/uploads.tar"
reject recover "$tmp/bad" "$dst"
grep -q "incomplete backup" "$tmp/rejection"
cp "$setdir/uploads.tar" "$tmp/bad/"
printf x >> "$tmp/bad/database.dump"
reject recover "$tmp/bad" "$dst"
cp "$setdir/database.dump" "$tmp/bad/"
ln -s /etc/passwd "$tmp/unsafe"
tar -cf "$tmp/bad/uploads.tar" -C "$tmp" unsafe
checksums() { (cd "$1" && sha256sum manifest database.dump uploads.tar > SHA256SUMS); }
checksums "$tmp/bad"
reject recover "$tmp/bad" "$dst"
grep -q 'Unsafe upload entry' "$tmp/rejection"
echo 'PASS stopped writers, private storage, retention bounds, explicit targets, incomplete, corrupt and unsafe backups'
recover "$setdir" "$dst"
project=$dst
snapshot > "$tmp/after"
cmp "$tmp/before" "$tmp/after"
reject recover "$setdir" "$dst"
snapshot > "$tmp/again"
cmp "$tmp/before" "$tmp/again"
project=$src
snapshot > "$tmp/source"
cmp "$tmp/before" "$tmp/source"
echo 'PASS records, migration ledger, avatar checksum and source/target preservation'
for stamp in 20000101T000000Z 20000102T000000Z; do
  cp -r "$setdir" "$tmp/store/$stamp"
  sed -i "s/^created=.*/created=$stamp/" "$tmp/store/$stamp/manifest"
  checksums "$tmp/store/$stamp"
done
printf x >> "$tmp/store/20000102T000000Z/database.dump"
mkdir "$tmp/store/unrelated"
save
[[ ! -e $tmp/store/20000101T000000Z && -d $tmp/store/20000102T000000Z &&
   -d $tmp/store/unrelated && -d $setdir ]]
echo 'PASS retention preserved damaged, unrelated and recent sets'
