# LeetSpeed

LeetSpeed is a multiplayer typing game. Practice solo, join a quick race, or invite friends to a private room for up to four players. After each race, check your typing speed, accuracy, and rank.

This is my personal copy of [Ykabili/transcendence](https://github.com/Ykabili/transcendence), the `ft_transcendence` project I built with four teammates at 1337. I’m continuing development here to try new features and improve the typing experience.

## Changes in this copy

### 2026-12-21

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

The review exposed existing backend test failures and a previously committed TLS private key that still needs replacement before production use.
