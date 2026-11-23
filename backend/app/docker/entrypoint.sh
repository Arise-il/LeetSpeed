#!/bin/sh
set -eu

npx prisma generate
npx prisma migrate deploy
npx prisma db seed

exec "$@"
