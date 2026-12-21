# LeetSpeed

LeetSpeed is a multiplayer typing game. Practice solo, join a quick race, or invite friends to a private room for up to four players. After each race, check your typing speed, accuracy, and rank.

This is my personal copy of [Ykabili/transcendence](https://github.com/Ykabili/transcendence), the `ft_transcendence` project I built with four teammates at 1337. I’m continuing development here to try new features and improve the typing experience.

## Changes in this copy

### 2026-12-21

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
