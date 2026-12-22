# PostgreSQL and upload recovery

Player profiles reference files in the uploads volume. Keep the database and
uploads from one maintenance window together. A database dump alone cannot
recover avatars.

## Prepare a backup

Use a trusted Linux checkout, Bash, GNU Make and coreutils, Python 3, Git,
`flock`, Docker Compose v2.24.4+ and a local Docker socket. The local
`postgres:18` image supplies the database and archive tools. Use an encrypted
filesystem with enough space for the new set and a separate restore.
Keep backups outside Git and Docker build contexts, under a private parent
owned by the operator. Do not use a shared writable directory.

| Selection | Source project | Settings |
|---|---|---|
| `MODE=dev` | `leetspeed-dev` | `.env` |
| `MODE=prod` | `leetspeed-prod` | `.env` |
| `MODE=prod TARGET=vps` | `leetspeed-vps` | `.env.production` |

Run on the selected host. No command connects over SSH. For an existing
recovery project, `MODE=prod TARGET=leetspeed-recovery-<name>` backs up that
project using local settings. Legacy unqualified `make up` projects are outside
these selectors. Check project names and volumes before scheduling downtime.

For local production, run the following from the current checkout.

```bash
store="$HOME/leetspeed-backups"
install -d -m 700 "$store"
local_prod() {
  docker compose -p leetspeed-prod --env-file .env \
    -f docker-compose.yml -f docker-compose.local.yml --profile local-mail "$@"
}
local_prod stop nginx backend
make backup MODE=prod BACKUP_DIR="$store" RETENTION_DAYS=7
local_prod start backend nginx
```

For development, use the dev project, append `-f docker-compose.dev.yml`
and substitute `frontend` for `nginx`. For a VPS, follow the
[pre-upgrade instructions](VPS.md#pre-upgrade-backup). Leave the database up.
Pause external writers, migrations and deployments throughout. The script
checks running services and upload mounts before and after capture. It cannot
detect every external SQL writer. On failure, investigate and restart the
previous services when safe. Always check service health after restarting.

A successful run prints the UTC directory containing `database.dump`,
`uploads.tar`, `manifest` and `SHA256SUMS`. The manifest records the source,
timestamp and checkout revision. Record the running image IDs separately.
The script publishes the directory after validation using a same-filesystem
rename. An interrupted run can leave a hidden partial directory. Investigate
it before cleanup. Never restore it.

## Retention, scheduling and off-host copies

- Each successful backup checks complete sets from the same project in that
  directory. Sets older than seven days are eligible for deletion. Override
  with `RETENTION_DAYS=1` through `9999`. Keep long-term archives in a
  separate location. Investigate damaged sets and monitor available space.
- Schedule a maintenance wrapper, for example at 03:15 UTC daily with
  `15 3 * * * /opt/leetspeed-ops/nightly-backup` on a UTC host. Supply the
  operator's PATH, HOME and local Docker socket. The operator must provide
  this wrapper. Lock the full job with `flock`, enter the reviewed checkout,
  record active services, pause writers, run the backup and use an exit trap
  to restart only previously running services. Alert on failure, missed runs,
  stale backups and failed health checks. Coordinate with releases.
- Separately protect the environment files, TLS state, deployment revision
  and image list. Encrypt the complete recovery materials before transfer.
  Use an authenticated destination in a separate failure domain, restricted
  write credentials and independent retention or immutable storage. Keep
  decryption keys separately. Verify the remote copy and rehearse restoring
  from it regularly. No scheduling, encryption or transfer happens automatically.

## Restore into a new project

Obtain a trusted copy, decrypt it into private storage and verify its provenance.
Checksums detect corruption. Anyone able to replace the archive can also
replace the checksums. A database dump can contain executable SQL.
Use a new project name for each attempt, starting with `leetspeed-recovery-`
and followed by 1–32 lowercase letters, digits or hyphens, starting with a
letter or digit. Use the matching settings selector to provision roles.
The example uses local settings and publishes no ports.

```bash
setdir="$HOME/leetspeed-backups/20261221T120000Z"  # replace with the verified set
project=leetspeed-recovery-drill01
make restore MODE=prod BACKUP="$setdir" RESTORE_PROJECT="$project"
drill() {
  docker compose -p "$project" --env-file .env \
    -f docker-compose.yml -f docker-compose.local.yml "$@"
}
drill exec -T database psql -X -U app_user -d transcendence \
  -c 'SELECT count(*) FROM "User";' \
  -c 'SELECT migration_name FROM "_prisma_migrations" ORDER BY migration_name;'
docker run --rm --pull never --network none \
  --mount "type=volume,src=${project}_uploads_data,dst=/uploads,readonly" \
  postgres:18 sha256sum /uploads/avatar.png  # substitute a known avatar path
drill stop database
```

Compare results with records and hashes captured from the paused source.
Check file ownership and representative accounts. The restore checks the
archives before provisioning PostgreSQL, rejects existing destinations and
loads the dump as `app_user` in one transaction. Uploads are extracted as
the application's UID 1000. A failure can leave a partial, isolated project.
Preserve it for inspection and retry under a fresh name. No traffic is
switched. Follow the [rollback procedure](VPS.md#rollback) before cutover.

For a disposable rehearsal run `bash tests/recovery/run.sh`. It applies the
repository migration SQL and records migration names in a fixture table.
It checks rows, avatar hashes, refusal paths and retention, then removes only
its own temporary projects. On hosts without CPU quota support use
`RECOVERY_NO_CPU_LIMITS=1` for that test only.

## Private monitoring review

The deployment helper starts the application services only. Before enabling
monitoring, review the resolved port bindings and the following access paths.

- Grafana binds to `127.0.0.1:3001`. Keep anonymous access and sign-up disabled.
  Use an authorized SSH tunnel such as
  `ssh -N -L 127.0.0.1:3301:127.0.0.1:3001 operator@host` and open
  `http://127.0.0.1:3301`. Use a unique admin password and viewer accounts.
  Changing the environment alone does not rotate an existing admin account.
- Keep PostgreSQL, Prometheus and exporters unpublished. Check the Prometheus
  targets API from its container. Expect the configured jobs to report
  `up == 1`. Also verify `nginx_up` and `pg_up`, the Grafana datasource
  health and all three dashboards. Investigate missing panels separately.
- The PostgreSQL exporter uses the dedicated `monitoring` login with
  `pg_monitor`. Rotate the database role and exporter setting together.
  The database init script runs only on new storage. Keep credentials out
  of command output and restrict Docker access. The NGINX exporter reads
  internal stub status on port 8080.
- cAdvisor mounts the host root, system and Docker directories and Docker
  and containerd sockets. Read-only socket mounts can still allow privileged
  API calls. Avoid starting the full stack on a sensitive host without a
  separate host-access review. A mount-free test can verify scraping but
  cannot establish full host metric coverage.
