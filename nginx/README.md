# HTTPS for LeetSpeed

Use Docker Compose 2.24.4 or newer for the production override. Run these commands
from the repository root. Keep local and production deployments on separate hosts
or in separate checkouts with distinct Compose project names and volumes.

## Local development

Copy `.env.example` to `.env`, fill the required settings and run `make up`.
The default hostname is `localhost`. The local HTTP and HTTPS ports bind only to
loopback. Open https://localhost. A self-signed certificate will trigger a browser
warning unless you explicitly trust that development certificate.

`make cert-local` runs an offline helper that generates a key and certificate
in the project's `local_tls` volume. It reuses an existing valid pair. Run it
before the first direct `docker compose up` if you bypass Make. The Nginx
container mounts the volume read-only.

For a changed hostname or expired certificate, stop local Nginx, move the old
pair aside in the local volume and generate a new one. This leaves application
data and database volumes alone.

```sh
docker compose stop nginx
docker compose run --rm --no-deps --entrypoint sh local-cert -ec '
  cd /etc/nginx/tls
  backup="previous-$(date +%s)"
  mkdir -m 700 "$backup"
  mv fullchain.pem privkey.pem "$backup/"
'
make up
```

## Direct hosting

The previously committed TLS private key must be treated as exposed. Removing
it from the current tree leaves historical copies. Never reuse it. Replace the
key and certificate anywhere they were deployed, revoke any affected CA-issued
certificate and remove trust in the old self-signed certificate.

1. Point the public DNS name at this host. Check any IPv6 record too. Allow
   inbound TCP 80 and 443. Keep port 80 free for the initial challenge server.
2. Copy `.env.production.example` to `.env.production` and fill the settings.
   Use one lowercase DNS hostname in `SERVER_NAME`, without a scheme or port.
   Set `ACME_EMAIL` to a monitored address. Use the same name in `FRONTEND_URL`,
   `CORS_ORIGIN` and the Google callback URL. Check for shell variables that
   override those values.
3. Review the certificate authority's terms before running `make cert-bootstrap`.
   It uses Certbot's default CA, accepts the terms and requests a certificate
   for the configured name. The temporary HTTP listener serves the webroot
   challenge and stops when the command exits. Do not run it against an
   already running listener on port 80.
4. Start the application with the production override. Plain `make up` uses
   the local configuration.

```sh
prod() {
  docker compose --env-file .env.production -f docker-compose.yml \
    -f docker-compose.production.yml "$@"
}
prod config --quiet
make cert-bootstrap
prod up --build --wait --wait-timeout 180
prod exec -T nginx nginx -t
```

The public listener redirects HTTP to the configured HTTPS hostname while
preserving the request URI. The ACME challenge path stays available over HTTP.
Production sends a one-day HSTS policy. Port 8080 is internal to the proxy
network for the Nginx exporter. Do not publish it. Grafana stays on loopback.

## Renewal and rotation

Keep the ignored `.acme/` directory private and back it up securely. Certbot
stores its account and certificate history under `.acme/state/`. Nginx sees
only the challenge webroot and the serving pair as read-only mounts. The
serving key uses mode 0600 and the image's UID 101. Preserve numeric ownership
when restoring a backup.

Schedule `make cert-renew` twice daily on the host from the project root and
monitor its exit status. No scheduler is installed by Compose. Certbot checks
whether renewal is due, then the helper copies the current pair and Make
tests the configuration before reloading Nginx. A failed test blocks reload.
Correct the certificate or restore the last valid **uncompromised** pair before
restarting the container.

To rotate a compromised production key, request a fresh key and certificate
using the CA's replacement procedure, update the Certbot lineage for this
hostname, run `make cert-renew` to publish it, verify the served certificate
and revoke the superseded certificate. Do not delete application volumes.

Check public DNS, trusted HTTPS, redirects and renewal from the deployment
environment. Replace the example name before use.

```sh
curl -I 'http://app.example.com/race?test=1'
curl -I https://app.example.com/
openssl s_client -connect app.example.com:443 -servername app.example.com </dev/null \
  2>/dev/null | openssl x509 -noout -dates -serial -ext subjectAltName
prod run --rm --no-deps --entrypoint certbot certbot renew --dry-run
```

The dry run contacts the CA's staging service. Local simulations cannot verify
public DNS, the trust chain or real renewal.
