#!/usr/bin/env bash
# Makes backend-bundle.zip for AWS Elastic Beanstalk (Node.js platform): upload it in the
# Elastic Beanstalk console with "Upload and deploy". Secrets stay out of the zip: settings
# go in Elastic Beanstalk's environment properties instead.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -f backend-bundle.zip
zip -r backend-bundle.zip package.json package-lock.json src migrations scripts certs .platform \
  -x "*.DS_Store" -x "*.env" -x "*.env.*" -x "*.pem.key" -x "*.key" >/dev/null
# Double-check: refuse to produce a zip that contains an env file, a private key or local data.
if unzip -Z1 backend-bundle.zip | grep -E '(^|/)\.env|\.key$|(^|/)\.data/' >/dev/null; then
  rm -f backend-bundle.zip
  echo "Refused: a secrets file would have been included in the zip." >&2
  exit 1
fi
echo "Created $(pwd)/backend-bundle.zip"
