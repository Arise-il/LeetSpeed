#!/usr/bin/env bash
# Offline connector validation plus a disposable mock deployment. No provider accounts.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
release=$(git rev-parse HEAD)
endpoint=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
[[ $endpoint == unix://* ]]
export DOCKER_HOST="$endpoint"
tmp=$(mktemp -d /tmp/ls-home-test.XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
project=leetspeed-home-test-$(openssl rand -hex 10)
dk() { env -i HOME="$HOME" PATH="$PATH" DOCKER_HOST="$endpoint" docker "$@"; }
for kind in container network volume; do
  flags=(-q)
  [[ $kind != container ]] || flags+=(-a)
  found=$(dk "$kind" ls "${flags[@]}" --filter "name=$project")
  [[ -z $found ]]
done
mkdir "$tmp/app" "$tmp/release" "$tmp/store"
git archive HEAD | (umask 022; tar -x -C "$tmp/release")
cp -a "$tmp/release/." "$tmp/app"
for path in Makefile scripts/{deploy,backup,restore,home-tunnel}.sh nginx/{public.conf,docker-entrypoint.sh} docker-compose.home.yml; do
  cp -p "$path" "$tmp/app/$path"
done
# Exercise release checks against the committed snapshot while testing pending files in app.
export GIT_DIR GIT_WORK_TREE="$tmp/release" GIT_INDEX_FILE="$tmp/index"
GIT_DIR=$(git rev-parse --absolute-git-dir)
git read-tree HEAD
cd "$tmp/app"
if [[ ${HOME_NO_CPU_LIMITS:-0} == 1 ]]; then sed -i '/^    cpus:/d' docker-compose.yml; fi
python3 - "$tmp/credentials.json" <<'PY' >.env.home
import base64,json,pathlib,secrets,sys,uuid
p=pathlib.Path(sys.argv[1])
identifier=str(uuid.uuid4())
p.write_text(json.dumps(dict(TunnelID=identifier, AccountTag=secrets.token_hex(16),
                            TunnelSecret=base64.b64encode(secrets.token_bytes(32)).decode())))
for line in pathlib.Path(".env.production.example").read_text().splitlines():
    if not line or line.startswith("#"): continue
    k,v=line.split("=",1)
    print(k+"="+(v.replace("example.com","fixture.test") or secrets.token_hex(32)))
print("TUNNEL_ID="+identifier)
print("TUNNEL_CREDENTIALS_FILE="+str(p))
PY
original=(-f docker-compose.yml -f docker-compose.home.yml)
dc() {
  env -i HOME="$HOME" PATH="$PATH" DOCKER_HOST="$endpoint" docker compose -p "$project" --env-file .env.home "${original[@]}" "$@"
}
dc config --format json | python3 -c '
import json,sys
c=json.load(sys.stdin); s=c["services"]
assert not any(v.get("ports") for v in s.values())
assert set(s["cloudflared"]["networks"])=={"home-tunnel"}
assert all("home-tunnel" not in v["networks"] for k,v in s.items() if k not in ("nginx","cloudflared"))
assert s["cloudflared"]["read_only"]
'
dc config --format json | bash scripts/home-tunnel.sh
cp .env.home.ingress "$tmp/config.yml"
image=$(dc config --format json | python3 -c 'import json,sys; print(json.load(sys.stdin)["services"]["cloudflared"]["image"])')
dk run --rm --network none --user 0 --mount "type=bind,src=$tmp/config.yml,dst=/config.yml,readonly" "$image" tunnel --config /config.yml ingress validate
for pair in 'app.fixture.test http://nginx:8081' 'other.fixture.test http_status:404'; do
  read -r domain origin <<< "$pair"
  result=$(dk run --rm --network none --user 0 --mount "type=bind,src=$tmp/config.yml,dst=/config.yml,readonly" "$image" tunnel --config /config.yml ingress rule "https://$domain")
  [[ $result == *"$origin"* ]]
done
for override in '' docker-compose.local.yml docker-compose.production.yml; do
  opts=(-f docker-compose.yml)
  [[ -z $override ]] || opts+=(-f "$override")
  if [[ $override == docker-compose.local.yml ]]; then opts+=(--profile local-mail); fi
  list=$(dk compose --env-file .env.home "${opts[@]}" config --services)
  [[ $list != *cloudflared* ]]
done
# Nginx must accept a valid multi-label DNS name up to the 253-byte limit.
long_host=$(python3 -c 'print(".".join(["a"*63]*3 + ["b"*61]))')
dk run --rm --network none --add-host backend:127.0.0.1 --env "SERVER_NAME=$long_host" \
  --mount "type=bind,src=$PWD/nginx/public.conf,dst=/tmp/template,readonly" \
  --entrypoint sh nginxinc/nginx-unprivileged:stable-alpine -ec \
  'envsubst "$1" < /tmp/template > /tmp/test.conf; nginx -t -c /tmp/test.conf' sh '${SERVER_NAME} ${BLOCK_GOOGLE}'
echo 'PASS offline ingress matching, long hostname, isolation and default deployment selection'

# Replace the connector inside the private test copy before calling the launcher.
cat > mock.yml <<'YAML'
services:
  cloudflared:
    image: nginxinc/nginx-unprivileged:stable-alpine
    entrypoint: [/bin/sh, -ec]
    command: ["test -r /etc/cloudflared/credentials.json && exec sleep 86400", "${TUNNEL_ID}"]
    healthcheck:
      test: [CMD, sh, -ec, "test -s /etc/cloudflared/config.yml && test -r /etc/cloudflared/credentials.json"]
      interval: 1s
networks:
  home-tunnel:
    internal: true
YAML
sed -i "s/project=leetspeed-\$target/project=$project/;s/files=(-f docker-compose.home.yml)/files=(-f docker-compose.home.yml -f mock.yml)/" scripts/deploy.sh
sed -i "s/leetspeed-home/$project/g" scripts/{backup,restore}.sh
original+=(-f mock.yml)
[[ $(dc config --format json | python3 -c 'import json,sys; print(json.load(sys.stdin)["services"]["cloudflared"]["image"])') == nginxinc/nginx-unprivileged:stable-alpine ]]
cleanup() {
  local rc=$?
  trap - EXIT
  cp "$tmp/settings" .env.home
  dc down -v --rmi local --timeout 3 >"$tmp/cleanup" 2>&1 || rc=1
  rm -rf -- "$tmp"
  exit "$rc"
}
cp .env.home "$tmp/settings"
trap cleanup EXIT
run() { make "$@" MODE=prod TARGET=home; }
deploy() { run deploy RELEASE="$release" >"$tmp/deploy" 2>&1; }
reject() {
  if deploy; then echo "Unexpected successful deployment" >&2; exit 1; fi
  grep -Fq "$1" "$tmp/deploy" || { tail -4 "$tmp/deploy" >&2; return 1; }
  [[ -z $(dc ps -q cloudflared) ]]
}
if run deploy >"$tmp/refuse" 2>&1; then exit 1; fi
grep -Fq 'supply RELEASE' "$tmp/refuse"
if run deploy RELEASE=0000000000000000000000000000000000000000 >"$tmp/refuse" 2>&1; then exit 1; fi
grep -Fq 'HEAD does not match' "$tmp/refuse"
mv "$tmp/credentials.json" "$tmp/saved"
reject 'missing or invalid tunnel credential'
mv "$tmp/saved" "$tmp/credentials.json"
chmod 644 "$tmp/credentials.json"
reject 'owner-only'
chmod 600 "$tmp/credentials.json"
sed -i 's/^TUNNEL_ID=.*/TUNNEL_ID=11111111-1111-4111-8111-111111111111/' .env.home
reject 'does not match'
cp "$tmp/settings" .env.home
sed -i 's@^GOOGLE_CALLBACK_URL=.*@GOOGLE_CALLBACK_URL=https://other.fixture.test/api/auth/google/callback@' .env.home
reject 'Check production DNS name'
cp "$tmp/settings" .env.home
echo 'PASS missing credentials, permissions, UUID and callback mismatch'
deploy || { tail -4 "$tmp/deploy" >&2; exit 1; }
probe() {
  dc exec -T backend node -e '
  (async()=>{for(const [host,path,status] of [["app.fixture.test","/",200],["other.fixture.test","/",421],["app.fixture.test","/metrics",404],["app.fixture.test","/api/auth/google",302]]){
    const r=await new Promise((resolve,reject)=>require("node:http")
      .get("http://nginx:8081"+path,{headers:{host}},resolve).on("error",reject));
    r.resume();
    if(r.statusCode!==status)throw Error(path+" "+r.statusCode);
    if(status===302 && new URL(r.headers.location).searchParams.get("redirect_uri")!=="https://app.fixture.test/api/auth/google/callback") throw Error("OAuth callback");
  }})().catch(e=>{console.error(e.message);process.exit(1)})'
}
probe
dc exec -T database psql -Xq -v ON_ERROR_STOP=1 -U app_user -d transcendence -c "CREATE TABLE home_restore_fixture (n integer); INSERT INTO home_restore_fixture VALUES (17)"
dc exec -T backend sh -ec 'echo avatar-fixture > /app/uploads/home-fixture'
id=$(dc ps -q cloudflared)
[[ $(dk inspect -f '{{.HostConfig.RestartPolicy.Name}}' "$id") == unless-stopped ]]
dc restart nginx cloudflared >"$tmp/restart" 2>&1
dc up --no-build --wait --wait-timeout 90 cloudflared >"$tmp/up" 2>&1
probe
run down >"$tmp/down" 2>&1
[[ -z $(dc ps -aq) ]]
echo 'PASS home startup, OAuth redirect, wrong Host, restart and shutdown'

dc up --wait --no-deps database >"$tmp/db" 2>&1
run backup BACKUP_DIR="$tmp/store" >"$tmp/backup" 2>&1
sets=("$tmp/store"/*)
if run restore BACKUP="${sets[0]}" RESTORE_PROJECT="$project" >"$tmp/collision" 2>&1; then exit 1; fi
grep -q 'project already exists' "$tmp/collision"
# Delete only this randomly named fixture to simulate a fresh destination.
dc down -v >"$tmp/remove" 2>&1
run restore BACKUP="${sets[0]}" RESTORE_PROJECT="$project" >"$tmp/restore" 2>&1
count=$(dc exec -T database psql -XAt -U postgres -d transcendence -c 'SELECT n FROM home_restore_fixture')
restored=$(dk run --rm --network none --mount "type=volume,source=${project}_uploads_data,target=/uploads,readonly" postgres:18 cat /uploads/home-fixture)
[[ $restored == avatar-fixture && $count == 17 && -z $(dc ps -q cloudflared) ]]
echo 'PASS home backup, occupied destination refusal and isolated fresh-host restore'
