#!/usr/bin/env bash
# Put ProofCard behind nginx with a free Let's Encrypt certificate.
# Usage (on the server, after the domain's A record points here):
#   sudo bash deploy/https.sh yourdomain.com you@email.com
set -euo pipefail
DOMAIN="${1:?usage: https.sh <domain> <email>}"
EMAIL="${2:?usage: https.sh <domain> <email>}"
PORT="$(grep -E '^PORT=' /opt/proofcard/.env 2>/dev/null | cut -d= -f2)"; PORT="${PORT:-8787}"

export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a
apt-get update -y
apt-get install -y nginx certbot python3-certbot-nginx

cat > /etc/nginx/sites-available/proofcard <<EOF
server {
    listen 80;
    server_name ${DOMAIN};
    location / {
        proxy_pass http://127.0.0.1:${PORT};
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF
ln -sf /etc/nginx/sites-available/proofcard /etc/nginx/sites-enabled/proofcard
nginx -t && systemctl reload nginx

command -v ufw >/dev/null && ufw allow 'Nginx Full' || true

certbot --nginx -d "${DOMAIN}" --non-interactive --agree-tos -m "${EMAIL}" --redirect
systemctl reload nginx
echo
echo "Done: https://${DOMAIN}"
