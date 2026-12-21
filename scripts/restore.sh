#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/backup.sh"

project_name=${LS_RESTORE_PROJECT:-}
recovery_name "$project_name" || fail 'supply RESTORE_PROJECT=leetspeed-recovery-<unique-name>'
[[ ${LS_TARGET:-local} == local || $LS_TARGET == vps ]] || fail 'invalid environment'
setup
project=$project_name
backup_path=$(private_dir "${LS_BACKUP:-}")
exec 9<"$(dirname "$backup_path")"
flock -sn 9 || fail 'storage busy'
verify "$backup_path"

# A named, stopped helper reserves the project across simultaneous restore attempts.
# Never use "down" or remove any destination data, even on failure.
reservation=$(dk create --name "ls-restore-lock-${project#leetspeed-recovery-}" --network none --pull never postgres:18 true)
trap 'dk rm -v "$reservation" >/dev/null' EXIT
for kind in container network volume; do
  flags=(-q)
  if [[ $kind == container ]]; then flags+=(-a); fi
  found=$(dk "$kind" ls "${flags[@]}" --filter "label=com.docker.compose.project=$project")
  [[ -z $found ]] || fail 'project already exists'
  found=$(dk "$kind" ls "${flags[@]}" --filter "name=$project")
  [[ -z $found ]] || fail 'destination name in use'
done
dc up --no-deps --no-build --pull never --wait --wait-timeout 90 database
empty=$(db psql -XAt -U postgres -d transcendence -v ON_ERROR_STOP=1 \
  -c "SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace")
[[ $empty == 0 ]] || fail 'database not empty'
create_uploads
uploads '' sh -ec 'test -z "$(ls -A /uploads)" && chown 1000:1000 /uploads'
db pg_restore --exit-on-error --single-transaction --no-owner --role=app_user \
  -U postgres -d transcendence < "$backup_path/database.dump"
uploads '' setpriv --reuid=1000 --regid=1000 --clear-groups \
  tar --no-same-owner --no-same-permissions --keep-old-files -xf - -C /uploads < "$backup_path/uploads.tar"
echo "Restored into $project. Verify records and uploads before use. No application services started."
