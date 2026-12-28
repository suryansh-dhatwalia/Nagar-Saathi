#!/usr/bin/env bash
# Builds NagarSaathi and publishes it to the S3 bucket + CloudFront distribution
# created by deploy/cloudformation.yml.
#
# Usage (from the frontend folder):  npm run deploy
#         STACK_NAME=nagarsaathi AWS_REGION=ap-south-1 npm run deploy
set -euo pipefail

STACK_NAME="${STACK_NAME:-nagarsaathi}"
AWS_REGION="${AWS_REGION:-ap-south-1}" # Mumbai
export AWS_REGION

cd "$(dirname "$0")/../frontend"

command -v aws >/dev/null || { echo "AWS CLI not found. Install it: https://aws.amazon.com/cli/"; exit 1; }

output() {
  aws cloudformation describe-stacks --stack-name "$STACK_NAME" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}

BUCKET="$(output BucketName)"
DIST_ID="$(output DistributionId)"
URL="$(output WebsiteURL)"
[ -n "$BUCKET" ] && [ "$BUCKET" != "None" ] || { echo "Stack '$STACK_NAME' not found in $AWS_REGION. Create it first (see DEPLOY.md)."; exit 1; }

echo "==> Building"
npm ci
npm run build

echo "==> Uploading hashed assets (cached for 1 year)"
aws s3 sync dist/assets "s3://$BUCKET/assets" --delete \
  --cache-control "public, max-age=31536000, immutable"

echo "==> Uploading other files (always revalidated)"
aws s3 sync dist "s3://$BUCKET" --delete --exclude "assets/*" \
  --cache-control "no-cache"

echo "==> Clearing CloudFront cache"
aws cloudfront create-invalidation --distribution-id "$DIST_ID" --paths "/*" \
  --query "Invalidation.Id" --output text

echo "==> Done: $URL  (changes appear within a few minutes)"
