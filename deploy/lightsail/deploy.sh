#!/usr/bin/env bash
# Puts the latest website and API on your Lightsail server. Run it on your Mac from anywhere:
#   LIGHTSAIL_HOST=13.233.x.x LIGHTSAIL_KEY=~/Downloads/LightsailDefaultKey-ap-south-1.pem bash deploy/lightsail/deploy.sh
# (or `npm run deploy` in frontend/ or backend/ with the same two settings).
# Photos, videos, the database and the server settings stay on the server and are never touched.
set -euo pipefail
HOST="${LIGHTSAIL_HOST:?Set LIGHTSAIL_HOST to your Lightsail static IP (or domain).}"
KEY="${LIGHTSAIL_KEY:?Set LIGHTSAIL_KEY to the SSH key file you downloaded from Lightsail.}"
USER_AT="${LIGHTSAIL_USER:-ubuntu}@$HOST"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SSH=(ssh -i "$KEY" -o StrictHostKeyChecking=accept-new)

echo "== Building the website"
(cd "$ROOT/frontend" && npm ci --no-audit --no-fund >/dev/null && npm run build >/dev/null)

echo "== Copying the website"
rsync -az --delete -e "${SSH[*]}" "$ROOT/frontend/dist/" "$USER_AT:/var/www/nagarsaathi/"

echo "== Copying the API (no secrets, no local data)"
rsync -az --delete -e "${SSH[*]}" \
  --exclude node_modules --exclude .data --exclude '.env' --exclude '.env.*' --exclude '*.key' --exclude test \
  "$ROOT/backend/" "$USER_AT:/opt/nagarsaathi/backend/"
rsync -az -e "${SSH[*]}" "$ROOT/deploy/lightsail/" "$USER_AT:/opt/nagarsaathi/deploy/"

echo "== Installing and restarting"
"${SSH[@]}" "$USER_AT" 'cd /opt/nagarsaathi/backend && npm ci --omit=dev --no-audit --no-fund >/dev/null && sudo systemctl restart nagarsaathi && sleep 3 && curl -fsS http://127.0.0.1:4000/api/health && echo'
echo "Done: the site is updated."
