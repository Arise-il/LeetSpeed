# CI and controlled releases

## Pull requests and main

[CI](../../.github/workflows/ci.yml) runs on pull requests targeting `main`,
pushes to `main`, manual requests and calls from the manual release workflow.
It uses disposable GitHub-hosted runners, a read-only contents token and
commit-pinned actions. It never requests an environment or deployment
secrets. Checkout credentials are removed before running project code.
Keep release credentials out of repository and organization secrets available
to this repository. A contributor can change the code executed by a PR.

| Check | What runs |
|---|---|
| `frontend` | Node 22, locked install, ESLint, TypeScript and Vite build |
| `backend-lint`, `backend-types`, `backend-build` | Separate jobs with Prisma generation and the corresponding NestJS project commands |
| `backend-unit`, `backend-integration` | Vitest unit and end-to-end suites on separate runners |
| `compose` | Base, local, development and production configuration validation |
| `images` | Build and inspect backend, migration and NGINX images without publishing |
| `recovery` | PostgreSQL 18 and upload recovery in disposable projects |
| `smoke` | Two Chrome profiles, Mailpit, local HTTPS, a multiplayer race and restart verification |

A failed check blocks the release. Existing backend type and test failures
remain visible. Do not enable deployment or waive required checks to bypass
them. Inspect individual results, including skipped tests. A push never
triggers the production workflow.

## Configure GitHub before enabling releases

1. Leave the repository Actions variable `PRODUCTION_DEPLOY_ENABLED` unset.
   Keep default token permissions read-only. Require approval for untrusted
   fork workflows and disable write tokens and secrets for fork PRs.
   Use hosted runners only. Never run PR code on the deployment server.
2. Protect `main` with a branch rule or ruleset. Require reviewed PRs,
   dismiss stale approvals and restrict bypasses, force pushes and deletion.
   Require review of workflow and deployment changes by trusted maintainers.
   After the first hosted CI run, select the ten checks above by their actual
   GitHub check names. Keep the rule active for administrators.
3. Create the **production** environment. Allow deployments only from the
   selected branch `main`, with no tag rules or PR refs. Require a trusted
   reviewer, prevent self-review and disable administrator bypass. If the
   repository plan cannot enforce these settings, leave releases disabled.
   Verify the environment policy before adding secrets. The YAML alone
   cannot enforce reviewer or branch settings on GitHub.
4. Add **environment-only** secrets. Use `VPS_HOST` for the DNS name or IPv4
   address, `VPS_USER` for a dedicated account, `VPS_SSH_KEY` for its private
   key and `VPS_KNOWN_HOSTS` for the matching OpenSSH host key on port 22.
   Verify the host key fingerprint independently with the server operator.
   Never accept a key collected during the release. Keep application settings,
   TLS keys and database credentials on the host.
5. Set up and test the host restriction below, verify backup recovery and
   review the first hosted checks. Only then set the **repository** variable
   `PRODUCTION_DEPLOY_ENABLED` to exactly `true`. The variable is a switch,
   not a substitute for environment protection. Remove it to disable new
   releases. Cancel pending requests separately.

## Prepare the host

Follow the [VPS runbook](VPS.md) for the checkout, private configuration,
TLS and Docker setup. The runner sends only `deploy <40-character-sha>`.
It does not transfer source, run Git operations on the server or open an
interactive session. An operator must prepare the reviewed checkout first.
Restrict the dedicated public key in the server's `authorized_keys` with
`restrict,command="/usr/local/sbin/leetspeed-release"` before the key type
and public key. Do not give this key an unrestricted shell.

The following is a host-side forced-command example for an operator to
install outside the repository, owned by root and protected from writes by
the release account. Adjust the checkout path and Docker environment for
the host. Restrict access to host logs. Docker access is highly privileged.

```bash
#!/usr/bin/env bash
set -euo pipefail
umask 077
[[ ${SSH_ORIGINAL_COMMAND:-} =~ ^deploy\ ([0-9a-f]{40})$ ]]
release=${BASH_REMATCH[1]}
cd /srv/leetspeed
exec 9>"$HOME/.leetspeed-release.lock"
flock -n 9
[[ $(git rev-parse --verify HEAD) == "$release" ]]
changes=$(git status --porcelain --untracked-files=all)
[[ -z $changes ]]
exec make deploy MODE=prod TARGET=vps RELEASE="$release" >>"$HOME/leetspeed-release.log" 2>&1
```

## Release and rollback

1. Record the previous SHA, image IDs and settings. Pause writers and follow
   the [pre-upgrade backup](VPS.md#pre-upgrade-backup) and
   [recovery drill](RECOVERY.md#restore-into-a-new-project). Keep the previous
   storage intact. Have an operator prepare the clean, pinned checkout.
   Plan for downtime while checks and approval are pending.
2. In Actions choose **Production release**, **Run workflow**, branch
   `main`, and enter the full lowercase SHA of the current reviewed tip.
   The [manual workflow](../../.github/workflows/deploy.yml) checks the
   repository, protected branch, enablement and exact SHA, then runs the
   same CI workflow at that revision without inherited release secrets.
3. The independent reviewer verifies the SHA, CI results, backup and
   rollback plan before approval. The deployment job rechecks the current
   `main` tip after approval. If it changed, prepare a fresh release.
   Production runs are serialized. Do not cancel an active migration.
4. Check application health, TLS, sign-in, uploads and a two-player race
   using the [pinned release checks](VPS.md#start-the-pinned-release).
   The runner suppresses remote output. Inspect private host logs on failure.
5. On failure pause releases, keep writes stopped and follow the
   [rollback procedure](VPS.md#rollback). An older SHA cannot pass this
   workflow's main-tip check. The operator must verify schema compatibility
   before a manual rollback. Recover incompatible data into fresh storage
   with explicit approval before switching traffic. Never reset live volumes.

## Local validation

Use a disposable checkout with Node 22, Bash, Python 3, OpenSSL, Docker
Compose v2.24.4+, Chrome and actionlint. Run each check independently.
Use a separate test host or isolated runner with no live services or secrets.
The example database URL is an inert fixture for Prisma generation and
mocked tests. The recovery and browser checks create real disposable data.

```bash
actionlint .github/workflows/ci.yml .github/workflows/deploy.yml
bash -n scripts/ci-env.sh
(cd frontend && npm ci && npm run lint && npm run typecheck && npm run build)
(
  cd backend/app || exit 1
  export DATABASE_URL=postgresql://fixture@127.0.0.1:1/test
  npm ci && node_modules/.bin/prisma generate --config prisma7.config.ts || exit 1
  npm run lint
  node_modules/.bin/tsc --noEmit
  npm run build
  npm test
  npm run test:e2e
)
bash scripts/ci-env.sh compose
bash scripts/ci-env.sh images
docker pull postgres:18
bash tests/recovery/run.sh
bash tests/smoke/run.sh
git diff --check
```

Use the individual exit codes. The command list does not aggregate failures.
The smoke runner archives Git HEAD. Local validation cannot verify GitHub
reviewers, branch restrictions, runner availability or protected secrets.
Check these in GitHub after a manual push. Verify a PR starts CI only and a
push to main starts no deployment. Keep releases disabled during verification.

See GitHub's [environment protection rules](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)
and [secure use guidance](https://docs.github.com/en/actions/reference/security/secure-use).
