# LeetSpeed

LeetSpeed is a multiplayer typing game. Practice solo, join a quick race, or invite friends to a private room for up to four players. After each race, check your typing speed, accuracy, and rank.

This is my personal copy of [Ykabili/transcendence](https://github.com/Ykabili/transcendence), the `ft_transcendence` project I built with four teammates at 1337. I’m continuing development here to try new features and improve the typing experience.

## Changes in this fork

I’ll list new features and improvements here as I release them.

<!-- Replace the sentence above with the first entry. Add newer entries at the top.

### YYYY-MM-DD

- **Added** — Describe the new feature and where players can find it.
- **Improved** — Explain what changed and how it helps players.

Omit any line that doesn't apply.
-->

## My role in the original project

As product owner and frontend developer, I helped set priorities and built the typing practice screen, live race view, and results screen. I also connected player profiles and the leaderboard to the API and added chat previews and unread message indicators to private rooms.

## Tech stack

- **Frontend** — React, TypeScript, Tailwind CSS, Vite
- **Backend** — NestJS, Socket.IO, Prisma, PostgreSQL
- **Deployment** — Docker Compose, NGINX

## Run locally

Clone this fork, then follow the [original setup guide](https://github.com/Ykabili/transcendence#instructions) to configure `.env`, Google OAuth, SMTP, and local HTTPS. From the project root, run the following command.

```bash
docker compose up -d --build
```

Once the services are ready, open [https://localhost](https://localhost).
