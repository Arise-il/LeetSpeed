#!/usr/bin/env bash
# Read the resolved Compose model through stdin. Never log credentials or environment.
set -eu
python3 -c '
import base64, binascii, json, os, pathlib, re, stat, sys, tempfile, uuid
def refuse(reason):
    sys.exit("Home tunnel refused: " + reason)

services = json.load(sys.stdin)["services"]
connector = services["cloudflared"]
host = services["nginx"]["environment"]["SERVER_NAME"]
label = r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
if len(host) > 253 or not re.fullmatch(rf"(?:{label}\.)+[a-z](?:[a-z0-9-]{{0,61}}[a-z0-9])?", host):
    refuse("invalid permanent DNS name")
try:
    tunnel = connector["command"][-1]
    if str(uuid.UUID(tunnel)) != tunnel:
        raise ValueError
except ValueError:
    refuse("invalid tunnel UUID")
mount = next(v for v in connector["volumes"] if v["target"] == "/etc/cloudflared/credentials.json")
path = pathlib.Path(mount["source"])
try:
    if path != path.resolve(strict=True) or path.is_relative_to(pathlib.Path.cwd()):
        refuse("use a credential file outside the checkout without symbolic links")
    info = path.stat()
    if not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) not in (0o400,0o600):
        refuse("tunnel JSON must be an owner-only regular file")
    record = json.loads(path.read_bytes())
    if (record["TunnelID"] != tunnel or not re.fullmatch(r"[a-fA-F0-9]{32}",record["AccountTag"])
            or len(base64.b64decode(record["TunnelSecret"],validate=True)) < 32):
        refuse("credential does not match the selected tunnel")
except (OSError, KeyError, TypeError, ValueError, binascii.Error):
    refuse("missing or invalid tunnel credential")

# JSON is a YAML subset understood by cloudflared. A bind mount keeps the
# credential and generated configuration readable with a read-only container root.
config = {
    "tunnel": tunnel,
    "credentials-file": "/etc/cloudflared/credentials.json",
    "ingress": [{"hostname": host, "service": "http://nginx:8081"}, {"service": "http_status:404"}],
}
with tempfile.NamedTemporaryFile(mode="w", prefix=".env.home.ingress.", dir=".", delete=False) as out:
    try:
        json.dump(config, out)
        out.flush()
        os.replace(out.name, ".env.home.ingress")
    finally:
        pathlib.Path(out.name).unlink(missing_ok=True)
'
