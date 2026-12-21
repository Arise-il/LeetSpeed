#!/bin/sh
set -eu

exec ./node_modules/.bin/prisma migrate deploy --config prisma7.config.ts
