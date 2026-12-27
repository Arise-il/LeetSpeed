# Play on the same Wi-Fi

Use LAN mode only on a trusted private network. On the Linux host you need GNU Make,
Bash, Python 3, iproute2, flock, OpenSSL, curl and local Docker with Compose v2.24.4+
(for port overrides). Normal startup stays on loopback.

## Start and join

1. Connect both devices to the same trusted network. Run `make lan` from the repository root.
   It picks an active private IPv4 address, preferring the lowest-metric default route.
   If several addresses qualify or the wrong network is preferred, check `ip -4 addr show up`
   and run `make lan LAN_IP=192.168.1.42` with your host's actual Wi-Fi or Ethernet IP.
   Loopback, public, unassigned and common virtual addresses are rejected.
2. Wait for **LAN ready**. Open the printed HTTPS URL on both devices, including port
   8443. Using localhost, a hostname or another IP changes the browser origin and can
   break certificate validation, cookies and live connections.
3. Verify the certificate as described below before entering credentials. Use disposable
   accounts and password login. Mailpit captures verification mail locally. The host
   can open the printed loopback inbox and verify each account. Keep the inbox and
   token links private. Google login and external mail are not configured.
4. Create a room, join from the other device, exchange messages, race and reload to
   check reconnection. Run `make lan-down` when finished, even if Wi-Fi is disconnected.
   Running `make lan` again briefly interrupts connections while the proxy restarts.

## Verify HTTPS

The LAN project creates a self-signed server certificate with the selected IP in its
subject alternative name. The host can export the public certificate by substituting
its actual address here.

```sh
openssl s_client -connect 192.168.1.42:8443 </dev/null 2>/dev/null |
  openssl x509 -out leetspeed-lan.crt
openssl x509 -in leetspeed-lan.crt -noout -fingerprint -sha256
```

Compare the SHA-256 fingerprint on each client with the one printed directly by
`make lan`. Trust only that exact certificate for this server using a browser or
device that supports per-server trust. Never share the private key or disable TLS
checks. Some phones require a trusted issuing authority and cannot use this leaf
certificate. Remove temporary trust after play. A new IP or less than a day left
on the 90-day certificate triggers replacement on startup. Verify the new fingerprint
and sign in again after an address change.

## Network and data boundaries

Only Nginx publishes TCP 8443 on the selected IP. Binding an address does not filter
clients by source. Check that Docker and host firewall policy restrict incoming traffic
to the trusted subnet and interface. Avoid public Wi-Fi, router port forwarding and
public tunnels. If only the host can connect, check the IP, port, firewall and guest
Wi-Fi or access-point client isolation. Use a network that permits peer connections.

The separate `leetspeed-lan` Compose project keeps PostgreSQL, avatars and TLS in
its own volumes. Shutdown retains them. Protect the generated `.env.lan` (mode 0600)
and keep it with your backups. Restore it if lost instead of replacing database
credentials. Internal services have no LAN ports. Mailpit's web interface uses a
random host-loopback port that can change on restart.

## Isolated checks

Run `bash tests/lan/run.sh` with Node 22+, Google Chrome and free loopback port
8443. It tests synthetic interface data, then uses disposable Docker resources,
two Chrome profiles and pinned certificates on 127.0.0.2 and 127.0.0.3.
`LAN_NO_CPU_LIMITS=1` removes CPU limits only from the temporary test copy when
rootless Docker lacks CPU delegation. Physical Wi-Fi and device trust require a
separate check.
