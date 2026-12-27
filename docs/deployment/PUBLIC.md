# Run a temporary internet demo

From the repository root, run `make public` on a Linux host with Bash, Python 3,
flock, Make and local Docker Compose v2.24.4 or newer. This starts a real
Cloudflare Quick Tunnel. Anyone with the URL can reach the game and register.
Use disposable player accounts and data. The host needs outbound internet access.

Share the HTTPS URL printed at the end of startup. Run `make url` to retrieve
the current address after startup. Both commands check the connector, application
and hostname locally. A second device on another network can verify the complete
path through Cloudflare. Keep the host awake and Docker running throughout.

## Accounts and network access

The first start generates independent credentials in `.env.public` with mode 0600.
Keep this file private and retain it with the demo's database volume. Startup
rejects unsafe settings, seeded player identities and administrator accounts.
The dedicated `leetspeed-public` project retains player profiles and avatars
between sessions. Use password login. Google sign-in requires a registered
callback address and is disabled for these temporary hosts.

Mailpit captures verification and password-reset messages locally. On the host,
find its private inbox address with this command and open it using HTTP.

```sh
docker port leetspeed-public-mailpit-1 8025/tcp
```

The operator can verify each disposable player's email. Treat the inbox and its
links as credentials. PostgreSQL, the backend, the inbox and monitoring services
have no public routes. Nginx blocks admin and Google authentication paths and
disables demo access logging. Treat Docker logs as private.

## Restart and shutdown

Running `make public` again reuses a healthy demo. After an interrupted tunnel,
run it again and share the newly reported URL. The browser binds session cookies
to the hostname. Sign in again after a change and request fresh email links.
If startup fails, check internet access and Docker, then retry. Restore the
original settings file if it has been lost while the database still exists.

Run **`make down`** to close an active demo and release its tunnel. It preserves
the demo's database, uploads and credentials. Once the demo is down, ordinary
`make down` resumes its usual local-project behavior. The old public address
can show a Cloudflare error page after shutdown.

## Isolated validation

`bash tests/public/run.sh` substitutes a local TLS reverse proxy for cloudflared,
uses disposable PostgreSQL and pins the test certificate in two Chrome profiles.
It requires Node 22+ and Chrome. For a rootless daemon without CPU delegation,
`PUBLIC_NO_CPU_LIMITS=1` removes CPU limits in the disposable test copy.
