# Production smoke tests

Run this from a trusted checkout on a development machine. The runner builds
the committed application at `HEAD` using the production Docker targets and
the local HTTPS configuration. It uses the smoke scripts in the working tree.
Uncommitted application edits are excluded.

## Requirements and command

Use Linux, Bash, Git, GNU tar and timeout, awk, OpenSSL, Node.js 22 or newer,
Google Chrome (`google-chrome` with a working sandbox), and a local Docker
Engine with Compose 2.24.4 or newer. Run as a regular user with Docker access.
Image builds may download images and dependencies. No npm installation on
the host, populated environment file or provider account is required.

From the repository root run

```bash
bash tests/smoke/run.sh
```

If the daemon lacks CPU quota support, run

```bash
SMOKE_NO_CPU_LIMITS=1 bash tests/smoke/run.sh
```

This removes CPU limits only for the disposable database, API and proxy.
It does not verify production resource enforcement.

## What to expect

The script prints a unique project name. It creates a private temporary
directory, generates disposable settings from the example, runs the local
certificate helper, and starts PostgreSQL, migrations, the API, Nginx and
Mailpit. Only HTTPS and the mail viewer bind to random loopback ports.
Chrome trusts the generated certificate key for these runs only. Mailpit
captures email. The Google settings are placeholders.

| Check | Expected evidence |
| --- | --- |
| Clean startup | Nine reference passages, zero users and no finished matches |
| Two Chrome sessions | Alice and Boris register with example addresses, confirm their own Mailpit links and sign in |
| Deep links and refresh | Each direct visit to `/profile` refreshes the session and displays the correct identity |
| Profile and avatar | Both users change names and upload generated 48 × 48 PNG files |
| Practice and leaderboard | A typed word advances the exercise, both edited names appear in the ranking |
| Private room | One player creates a room and the other joins by code. Both receive the other player's chat |
| Race | Both players become ready and reach the same match and passage through the UI |
| Progress and results | Both screens agree on distinct lane positions, then on the two final rows, including speed, accuracy and mistakes |
| Reconnect | After exiting the race, one browser opens the room deep link, establishes another WebSocket and exchanges fresh chat |
| Restart | After stopping and starting PostgreSQL, the API and proxy, one finished match and two scored placements remain. Fresh browser profiles sign in and load the edited names and avatars |

These are two automated Chrome processes on one host. The suite does not
test physical devices, live OAuth, external mail, public DNS or CA issuance.
Reconnection covers the room after the race, not an interruption mid-race.

## Results and teardown

Require exit code zero, including cleanup. A failed step or timeout exits
nonzero. The runner summarizes logs without printing URLs, message bodies,
cookies or raw exceptions. An anonymous session may receive a 401 on its
initial refresh. Other HTTP errors and server error markers fail the run.
A positive `sensitive_queries` count warns that application logs contain
sensitive query parameters. Keep raw logs private.

On success, failure or a handled interrupt the runner removes only its
temporary Compose project, local build images, volumes, browser profiles
and temporary files. Shared Docker caches and pulled images may remain.
Do not run cleanup commands against your normal project.

After a hard interruption, inspect the exact project printed at startup
before removing anything. For example, set `project` to that specific
`ls-smoke-…` name and inspect its Docker labels.

```bash
docker ps -a --filter "label=com.docker.compose.project=$project"
docker volume ls --filter "label=com.docker.compose.project=$project"
docker network ls --filter "label=com.docker.compose.project=$project"
```

Remove only confirmed disposable resources. If startup fails, check local
Docker access, available disk space, image downloads and CPU quota support.
If a browser step fails, check the reported step and the sanitized counts.
Rerunning creates a new project with independent data.
