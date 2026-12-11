#!/bin/bash
set -e

psql -v ON_ERROR_STOP=1 \
    --username "$POSTGRES_USER" \
    --dbname "$POSTGRES_DB" <<'SQL'

\getenv app_password APP_DB_PASSWORD
\getenv monitoring_password POSTGRES_EXPORTER_PASSWORD

CREATE ROLE app_user WITH LOGIN PASSWORD :'app_password';

GRANT CONNECT ON DATABASE transcendence TO app_user;
GRANT USAGE, CREATE ON SCHEMA public TO app_user;

CREATE ROLE monitoring WITH LOGIN PASSWORD :'monitoring_password';

GRANT CONNECT ON DATABASE transcendence TO monitoring;
GRANT pg_monitor TO monitoring;

SQL

echo "Database roles initialized successfully."
