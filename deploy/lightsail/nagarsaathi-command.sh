#!/usr/bin/env bash
# Helper on the Lightsail server:  nagarsaathi <command>
#   status | logs | restart                 the API service
#   create-admin                            create or reset the Super Admin password
#   move-photos-to-files                    move photos still stored inside the database into files
#   restore-media FILE.zip                  put photos and videos from a "download everything" ZIP back
set -euo pipefail
run_node() {
  sudo bash -c "set -a; . /etc/nagarsaathi/backend.env; set +a; cd /opt/nagarsaathi/backend && exec runuser -u nagarsaathi --preserve-environment -- node $*"
}
case "${1:-}" in
  status) systemctl status nagarsaathi --no-pager ;;
  logs) sudo journalctl -u nagarsaathi -n 200 -f ;;
  restart) sudo systemctl restart nagarsaathi && sleep 2 && curl -fsS http://127.0.0.1:4000/api/health && echo ;;
  create-admin) run_node scripts/create-admin.js ;;
  move-photos-to-files) run_node scripts/move-photos-to-files.js ;;
  restore-media)
    ZIP="${2:?Usage: nagarsaathi restore-media FILE.zip}"
    sudo unzip -n "$ZIP" 'photos/*' 'videos/listings/*' -d /var/lib/nagarsaathi/media
    sudo chown -R nagarsaathi:nagarsaathi /var/lib/nagarsaathi/media
    echo "Photos and videos restored (existing files were kept). Restore the data with Admin → Data Backup → Restore From File, using data/nagarsaathi-backup.json from the same ZIP."
    ;;
  *) sed -n '2,7p' "$0" | sed 's/^# \{0,1\}//' ; exit 1 ;;
esac
