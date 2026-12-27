#!/bin/sh
set -eu

# Only a single DNS name may enter the template or certificate paths.
name=${SERVER_NAME:?Set SERVER_NAME}
label='[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?'
case "$name" in
    *[!a-z0-9.-]*) echo "Invalid SERVER_NAME" >&2; exit 1 ;;
esac
if [ "${#name}" -gt 253 ] || ! printf '%s\n' "$name" | grep -Eq "^$label(\\.$label)*$"; then
    echo "Invalid SERVER_NAME" >&2
    exit 1
fi

tls=/etc/nginx/tls
template=nginx.conf
HSTS=
if [ "${TLS_MODE:-local}" = production ]; then
    case "$name" in
        *.[a-z]*) ;;
        *) echo "Production requires a public DNS name" >&2; exit 1 ;;
    esac
    HSTS='max-age=86400'
fi
export HSTS

case "${1:-serve}" in
    lan-cert)
        cd "$tls"
        umask 077
        # A numeric server name needs an IP SAN. Only the LAN project uses this volume.
        if openssl x509 -in fullchain.pem -checkend 86400 -noout >/dev/null 2>&1 &&
           openssl verify -CAfile fullchain.pem -verify_ip "$name" fullchain.pem >/dev/null 2>&1 &&
           openssl pkey -in privkey.pem -pubout -out key.pub 2>/dev/null &&
           openssl x509 -in fullchain.pem -pubkey -noout | cmp -s key.pub -; then
            rm -f key.pub
            exit 0
        fi
        rm -f key.pub
        openssl req -x509 -newkey rsa:2048 -nodes -days 90 \
            -subj "/CN=$name" -addext "subjectAltName=IP:$name" \
            -addext "basicConstraints=critical,CA:FALSE" -addext "extendedKeyUsage=serverAuth" \
            -keyout privkey.new -out fullchain.new
        openssl verify -CAfile fullchain.new -verify_ip "$name" fullchain.new
        mv privkey.new privkey.pem
        mv fullchain.new fullchain.pem
        exit 0
        ;;
    local-cert)
        cd "$tls"
        if [ -e privkey.pem ] || [ -e fullchain.pem ]; then
            test -s privkey.pem && test -s fullchain.pem || exit 1
            openssl x509 -in fullchain.pem -noout -checkend 0
            openssl verify -CAfile fullchain.pem -verify_hostname "$name" fullchain.pem
            exit 0
        fi
        umask 077
        openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
            -subj "/CN=$name" -addext "subjectAltName=DNS:$name,IP:127.0.0.1" \
            -keyout privkey.pem -out fullchain.pem
        exit 0
        ;;
    bootstrap)
        template=bootstrap.conf
        echo ready > /tmp/ready
        ;;
    issue|renew)
        test "${TLS_MODE:-}" = production
        if [ "$1" = issue ]; then
            certbot certonly --non-interactive --agree-tos --keep-until-expiring \
                --email "${ACME_EMAIL:?Set ACME_EMAIL}" --cert-name "$name" \
                --webroot -w /var/www/acme -d "$name"
        else
            certbot renew --non-interactive --cert-name "$name" --webroot -w /var/www/acme
        fi
        # Publish only the serving pair. Nginx never mounts Certbot's account data.
        umask 077
        live=/etc/letsencrypt/live/$name
        for file in fullchain.pem privkey.pem; do
            cp -L "$live/$file" "$tls/$file.new"
            chmod 600 "$tls/$file.new"
            chown 101:101 "$tls/$file.new"
        done
        mv "$tls/fullchain.pem.new" "$tls/fullchain.pem"
        mv "$tls/privkey.pem.new" "$tls/privkey.pem"
        exit 0
        ;;
    public) template=public.conf; export BLOCK_GOOGLE='auth/google|' ;;
    home) template=public.conf; export BLOCK_GOOGLE='' ;;
    serve) ;;
    *) echo "Unexpected Nginx mode" >&2; exit 1 ;;
esac

envsubst '${SERVER_NAME} ${HSTS} ${BLOCK_GOOGLE}' < "/etc/nginx/templates/$template" > /tmp/nginx.conf
nginx -t -c /tmp/nginx.conf
exec nginx -c /tmp/nginx.conf -g 'daemon off;'
