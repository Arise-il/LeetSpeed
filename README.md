# LeetSpeed

LeetSpeed is a multiplayer typing game. Practice solo, join a quick race, or invite friends to a private room for up to four players. After each race, check your typing speed, accuracy, and rank.

This is my personal copy of [Ykabili/transcendence](https://github.com/Ykabili/transcendence), the `ft_transcendence` project I built with four teammates at 1337. I’m continuing development here to try new features and improve the typing experience.

## Changes in this copy

### 2026-12-27

#### B5 — Self-hosting LeetSpeed

- **Added** — `make lan` for playing over HTTPS on the same network.
- **Added** — `make public` to start a temporary internet demo and `make url` to show its ready address.
- **Added** — A home deployment target that uses a permanent domain and a named Cloudflare Tunnel, with instructions for moving player data to a new host.

[Read how I made LeetSpeed playable from another device.](#making-leetspeed-playable-from-another-device)

### 2026-12-22

#### B4 — Backend CI fixes

- **Fixed** — TypeScript errors and backend tests that still expected older API responses.
- **Improved** — Test coverage for authentication, friendships, player profiles, and race input validation.
- **Removed** — Obsolete backend planning instructions.

[Read how I fixed the failing backend CI checks.](#fixing-the-failing-backend-ci-checks)

### 2026-12-21

#### B4 — Recovery and continuous integration

- **Added** — A single command to back up PostgreSQL and uploaded files together and check their integrity.
- **Improved** — Backup retention and restore safeguards to prevent overwriting existing player data.
- **Added** — GitHub Actions checks for both apps, Docker builds, multiplayer races, and data recovery.
- **Added** — A manual production release workflow that checks the selected commit and waits for CI to pass.

[Read how I protected player data and automated release checks.](#protecting-player-data-and-automating-release-checks)

#### B3 — Testing and deployment

- **Added** — Automated smoke tests that follow two players through a multiplayer race.
- **Added** — Separate development and production workflows with independent databases and file storage.
- **Improved** — Deployment checks to prevent accidentally targeting a VPS or deploying the wrong commit.
- **Added** — Instructions for deploying to a VPS, backing up player data, and rolling back a release.

[Read how I tested multiplayer races and prepared for deployment.](#testing-and-preparing-for-deployment)

#### B2 — Production infrastructure

- **Improved** — Docker builds and startup order so the application waits for database migrations to finish.
- **Improved** — Database setup so fresh installations include typing texts without creating demo accounts.
- **Added** — Local HTTPS certificates and a separate process for issuing and renewing production certificates.
- **Improved** — Google sign-in and email configuration for production.

[Read how I made startup, HTTPS, and sign-in more reliable.](#building-a-reliable-production-infrastructure)

#### B1 — Environment and browser connections

- **Added** — Environment templates for local development and production, with documented configuration settings.
- **Improved** — Browser and server communication so players can connect to multiplayer rooms through the deployed website.
- **Improved** — Credential handling and Socket.IO origin validation.

[Read about the problems I encountered and how I solved them.](#preparing-leetspeed-for-production)

## My role in the original project

As product owner and frontend developer, I helped set priorities and built the typing practice screen, live race view, and results screen. I also connected player profiles and the leaderboard to the API and added chat previews and unread message indicators to private rooms.

## Tech stack

- **Frontend** — React, TypeScript, Tailwind CSS, Vite
- **Backend** — NestJS, Socket.IO, Prisma, PostgreSQL
- **Deployment** — Docker Compose, NGINX

## Preparing LeetSpeed for production

When I started preparing LeetSpeed for deployment, I discovered that several parts of the application depended on my local development environment. Everything could work on my machine while still causing problems for players accessing the game through another device or domain.

### Missing environment variables

The original environment template was missing several settings required by Docker Compose, including email credentials, browser origins, and seed account passwords. This made setting up the project from a fresh clone unnecessarily difficult.

I completed the local environment template and created a separate production template. I also documented each setting and added validation so missing required values are easier to identify before starting the application.

### Multiplayer connections and localhost

The Socket.IO server was configured to accept a fixed development origin. This could prevent players from connecting to multiplayer rooms when the website was hosted under a different domain.

I replaced the hardcoded origin with an environment-based configuration and added server-side validation for polling requests and WebSocket upgrades. The browser can now use the website’s own address to communicate with the backend.

### Protecting sensitive configuration

I also noticed that some services received credentials they didn't need and that production environment files could accidentally be committed.

I updated the Git and Docker ignore rules and removed unnecessary credentials from the database monitoring service.

### How I verified the changes

I tested the application in an isolated Docker environment using two players. Both players successfully signed in, joined the same room, established WebSocket connections, and exchanged chat messages. I also verified that database records and uploaded files survived a restart.

The review exposed existing backend test failures and a TLS private key committed to the repository. I removed the key in B2, but it remains in Git history and must never be reused.

## Building a reliable production infrastructure

### Starting with a fresh database

Starting the PostgreSQL container didn’t guarantee that the database was ready to accept connections. I configured Docker Compose to wait for PostgreSQL, run the migrations once, and start the backend only if they succeeded. NGINX then waits for the backend to pass its health check.

The old setup also created demo accounts during startup. Players need texts to type, so I moved the default texts into a migration that skips existing entries. I made demo accounts and friendships optional with `make seed-demo` for local development.

### HTTPS, Google sign-in, and email

After removing the shared certificate and private key, I configured local installations to generate their own certificates. For production, I added a [Certbot workflow](nginx/README.md) to issue the first certificate and renew it.

With NGINX handling HTTPS, the backend needed to recognize the public address players used to sign in. I configured it to trust the proxy and added a one-time check that ties each Google callback to the browser that started the login. I also added checks for the email server’s encryption settings. I tested these flows with temporary certificates, simulated Google responses, and a local inbox.

## Testing and preparing for deployment

### Checking a race from both players’ screens

A successful login couldn’t tell me whether two players saw the same race results. I built a [smoke test](tests/smoke/README.md) that opens two independent Chrome sessions, registers two players, and compares their live progress and final rankings.

During testing, Chrome sometimes left a page before the WebSocket connection finished opening. I made the test wait for the connection before moving on. A later run hit a rate limit while creating a room and passed on retry. That intermittent failure remains open.

### Keeping development and production separate

Inside Docker, Vite tried to reach the backend through `localhost`, which pointed back to the frontend container. I switched the proxy to the backend’s Docker service name. I also raised the memory limit for development so the backend compiler could keep watching for changes.

I gave `make dev` and `make prod` separate databases and upload volumes. I verified that changes reloaded during development and that player data survived production restarts. Deploying to a VPS requires an explicit target and the full commit hash. I tested the [backup, restore, and rollback steps](docs/deployment/VPS.md) locally in isolation. I haven’t deployed to a live VPS.

## Protecting player data and automating release checks

### Recovering player data safely

PostgreSQL stores the path to each player’s avatar, while the image lives in a separate Docker volume. Restoring the database alone could bring back a profile with a missing photo.

I added `make backup` to save both together while writes are paused. By default, it keeps seven days of backups. I made `make restore` check the files for corruption and require a new, isolated project. During a [recovery drill](docs/deployment/RECOVERY.md), I compared the restored player records and avatar checksum with the originals. Both matched.

### Automating application checks

As I added more tests, it became easy to miss a step when checking changes by hand. I moved the builds and tests into [GitHub Actions](.github/workflows/ci.yml) so each pull request to `main` gets the same checks. When three backend checks failed, I reproduced the same errors on `main` and `feat/operations`.

### Preventing accidental deployments

I kept [production releases](docs/deployment/CI.md) separate so merging a change can’t deploy it. A release requires a manual request for the latest commit on `main`. I tested the safeguards locally with a simulated server. Deployment is disabled by default. Before enabling it, I need to configure GitHub’s approval rules and set up restricted server access.

## Fixing the failing backend CI checks

The game built successfully and two players could finish a race, so I wanted to understand why GitHub Actions still reported failures. The production build excludes test files, while the TypeScript check includes them. Some tests still read lists from `data` after the API switched to `items`. Others used mock services that were missing methods the backend now calls.

I updated the tests to match the current API and supplied the missing dependencies. One race test still expected the server to reject inputs sent less than 100 milliseconds apart. I checked the Git history and found that the server had dropped that rule. Without changing the game logic, I tested that the server accepts up to 50 actions per batch and rejects larger batches without changing the player’s progress.

The backend type check passed locally, along with all 125 unit tests and 38 integration tests. None were skipped. The updated tests still need to run on GitHub Actions.

## Making LeetSpeed playable from another device

### Playing on the same network

On a phone, `localhost` points back to the phone. Using the host computer’s IP also meant the HTTPS certificate and multiplayer connections had to recognize that address. I made `make lan` select a private IP, issue a certificate for it, and use the same HTTPS address for login and live races. I verified chat, racing, and reconnecting from a second device. The [LAN guide](docs/deployment/LAN.md) explains how to check the certificate before signing in.

### Sharing a temporary demo

The first real Cloudflare URL was longer than the names I had tested. NGINX rejected it at startup, so I increased the space it reserves for hostnames. The launcher now reports the URL after the connector and application pass their readiness checks. I tested a race across two networks, then shut down the tunnel and verified that the URL stopped serving the game. The [public demo guide](docs/deployment/PUBLIC.md) covers starting and stopping a session.

### Hosting on a permanent domain

For a stable address and Google sign-in, I added a named tunnel that routes one configured hostname to NGINX. During testing, Compose tried to copy the routing configuration into the connector’s read-only filesystem. I fixed startup by generating the file on the host and mounting it read-only. I verified the OAuth redirect, container restart, and restoration of a database record and an avatar in isolation. Live DNS, Google sign-in, and email delivery still need verification on a configured domain. The [home hosting guide](docs/deployment/HOME.md) covers setup and migration.
