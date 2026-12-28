#!/usr/bin/env bash
# One-time setup of a fresh AWS Lightsail server (Ubuntu 24.04) for NagarSaathi.
# Run it ON the server:   DOMAIN=nagarsaathi.in bash setup-server.sh
# Safe to run again: it never replaces an existing database, settings file or photos.
#
# It installs Node.js 22, PostgreSQL, nginx and certbot; creates the database with a random
# password; writes the server settings to /etc/nagarsaathi/backend.env (readable by root only);
# and prepares these folders:
#   /opt/nagarsaathi/backend      the API code (replaced on every update)
#   /var/www/nagarsaathi          the website files (replaced on every update)
#   /var/lib/nagarsaathi/media    photos and videos (kept forever; never touched by updates)
set -euo pipefail
DOMAIN="${DOMAIN:?Run it as: DOMAIN=your-domain.in bash setup-server.sh}"
HERE="$(cd "$(dirname "$0")" && pwd)"

echo "== Installing Node.js 22, PostgreSQL, nginx and certbot"
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl gnupg nginx postgresql certbot python3-certbot-nginx rsync unzip openssl
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

echo "== Folders"
id nagarsaathi >/dev/null 2>&1 || sudo useradd --system --home-dir /var/lib/nagarsaathi --shell /usr/sbin/nologin nagarsaathi
sudo mkdir -p /opt/nagarsaathi/backend /var/www/nagarsaathi /var/lib/nagarsaathi/media /var/lib/nagarsaathi/data /etc/nagarsaathi
sudo chown -R "$USER:$USER" /opt/nagarsaathi /var/www/nagarsaathi   # updates are copied in as you
sudo chown -R nagarsaathi:nagarsaathi /var/lib/nagarsaathi           # the API writes photos and videos here
sudo chmod 755 /var/lib/nagarsaathi /var/lib/nagarsaathi/media       # nginx may read photos and videos

echo "== Database and settings"
ENV_FILE=/etc/nagarsaathi/backend.env
if ! sudo test -f "$ENV_FILE"; then
  DB_PASSWORD="$(openssl rand -hex 24)"
  if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='nagarsaathi'" | grep -q 1; then
    sudo -u postgres psql -q -c "CREATE ROLE nagarsaathi LOGIN PASSWORD '$DB_PASSWORD'"
  else
    sudo -u postgres psql -q -c "ALTER ROLE nagarsaathi PASSWORD '$DB_PASSWORD'"
  fi
  sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='nagarsaathi'" | grep -q 1 || sudo -u postgres createdb -O nagarsaathi nagarsaathi
  SETUP_CODE="$(openssl rand -hex 8)"
  sudo tee "$ENV_FILE" >/dev/null <<SETTINGS
# NagarSaathi server settings. Readable by root only. Never copy these into chat, Git or the website.
NODE_ENV=production
PORT=4000
# PostgreSQL on this same server (it never leaves the machine, so no SSL is needed).
DATABASE_URL=postgres://nagarsaathi:$DB_PASSWORD@localhost:5432/nagarsaathi
JWT_SECRET=$(openssl rand -hex 48)
# Photos and business videos (kept when the app is updated).
MEDIA_DIR=/var/lib/nagarsaathi/media
LOCAL_DATA_DIR=/var/lib/nagarsaathi/data
# nginx is the only proxy in front of the API.
TRUST_PROXY=1
# Typed once on https://$DOMAIN/admin to create the admin password. Delete this line afterwards.
ADMIN_SETUP_CODE=$SETUP_CODE
# Your Google OAuth Web Client ID (for "Sign in with Google").
GOOGLE_CLIENT_ID=
SETTINGS
  sudo chmod 600 "$ENV_FILE"
  echo "   Settings written to $ENV_FILE"
  echo "   ADMIN SETUP CODE (write it down; you type it on /admin once): $SETUP_CODE"
else
  echo "   $ENV_FILE already exists: left unchanged."
fi

echo "== The API service, the web server and the helper command"
sudo cp "$HERE/nagarsaathi.service" /etc/systemd/system/nagarsaathi.service
sudo sed "s/YOUR-DOMAIN/$DOMAIN/g" "$HERE/nginx-nagarsaathi.conf" | sudo tee /etc/nginx/sites-available/nagarsaathi >/dev/null
sudo ln -sf /etc/nginx/sites-available/nagarsaathi /etc/nginx/sites-enabled/nagarsaathi
sudo rm -f /etc/nginx/sites-enabled/default
sudo install -m 755 "$HERE/nagarsaathi-command.sh" /usr/local/bin/nagarsaathi
sudo systemctl daemon-reload
sudo systemctl enable nagarsaathi >/dev/null
sudo nginx -t && sudo systemctl reload nginx

echo
echo "Done. Next, from your Mac: copy the website and API here (deploy/lightsail/deploy.sh),"
echo "then turn on HTTPS:  sudo certbot --nginx -d $DOMAIN -d www.$DOMAIN --redirect"
