#!/usr/bin/env bash
# ProofCard installer for Ubuntu/Debian. Run from the unzipped proofcard folder:  sudo bash deploy/install.sh
set -euo pipefail
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
id proofcard >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin proofcard
mkdir -p /opt/proofcard
cp -r server.mjs first-call.mjs package.json lib public fixtures README.md LICENSE /opt/proofcard/
if [ ! -f /opt/proofcard/.env ]; then cp .env.example /opt/proofcard/.env; fi
chown -R proofcard:proofcard /opt/proofcard
chmod 600 /opt/proofcard/.env
cp deploy/proofcard.service /etc/systemd/system/proofcard.service
systemctl daemon-reload
systemctl enable proofcard
echo
echo "Now put your key in /opt/proofcard/.env (CG_API_KEY=...), set BASIC_AUTH if the site is public, then:"
echo "  sudo systemctl restart proofcard && sudo systemctl status proofcard --no-pager"
