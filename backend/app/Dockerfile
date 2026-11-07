FROM node:20-bookworm-slim AS base

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

FROM base AS dev

ENV NODE_ENV=development

COPY package*.json ./
RUN npm ci

COPY . .
RUN DATABASE_URL=postgresql://postgres:postgres@db:5432/transcendence?schema=public npx prisma generate

ENTRYPOINT ["/app/docker/entrypoint.sh"]
CMD ["npm", "run", "start:dev"]

FROM base AS build

COPY package*.json ./
RUN npm ci

COPY . .
RUN DATABASE_URL=postgresql://postgres:postgres@db:5432/transcendence?schema=public npx prisma generate \
    && npm run build \
    && npm prune --omit=dev

FROM base AS prod

ENV NODE_ENV=production

COPY --from=build --chown=node:node /app/package*.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --from=build --chown=node:node /app/docker/entrypoint.sh /app/docker/entrypoint.sh

# The schema generates Prisma's client under src/. Keep that generated output
# writable for the non-root runtime user without copying application sources.
RUN mkdir -p /app/src/generated && chown -R node:node /app/src

USER node

ENTRYPOINT ["/app/docker/entrypoint.sh"]
CMD ["node", "dist/main"]
