#!/usr/bin/env bash
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
#
# One-time setup for the scan mirror: creates the R2 bucket, an API token that can
# read and write objects in that bucket only, and stores its S3 keys as GitHub secrets
# in an environment that only the main branch can use.
#
# Run it on your own computer. Needs curl, jq, gh (signed in, with admin rights on the
# repo) and sha256sum or shasum.
#
# You need a temporary "bootstrap" Cloudflare API token with these permissions:
#   Account > Workers R2 Storage > Edit      (to create the bucket)
#   Account > Account API Tokens > Edit      (to create the scoped token)
# Create it at https://dash.cloudflare.com/profile/api-tokens (or under Manage Account >
# Account API Tokens), and delete it when this script finishes.
#
# usage: tools/mirror/setup-r2.sh [account-id] [bucket-name]
#   The script asks for the bootstrap token without echoing it. You can also set
#   CF_BOOTSTRAP_TOKEN in the environment instead.
#   Optional env: REPO (default cmorterud/verba), GH_ENV (default r2-mirror),
#   TOKEN_NAME (default verba-ci-mirror).
set -euo pipefail

ACCT=${1:-${CF_ACCOUNT_ID:-}}
BUCKET=${2:-verba-scans}
REPO=${REPO:-cmorterud/verba}
GH_ENV=${GH_ENV:-r2-mirror}
TOKEN_NAME=${TOKEN_NAME:-verba-ci-mirror}
API=https://api.cloudflare.com/client/v4

die() { echo "error: $*" >&2; exit 1; }
for tool in curl jq gh; do command -v "$tool" >/dev/null || die "$tool is not installed"; done
if command -v sha256sum >/dev/null; then sha() { sha256sum | cut -d' ' -f1; }
elif command -v shasum >/dev/null; then sha() { shasum -a 256 | cut -d' ' -f1; }
else die "need sha256sum or shasum"; fi
[[ $BUCKET =~ ^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$ ]] || die "bucket names use lowercase letters, digits and hyphens"

[ -n "$ACCT" ] || read -rp "Cloudflare account ID: " ACCT
[ -n "$ACCT" ] || die "no account ID"
CF=${CF_BOOTSTRAP_TOKEN:-}
[ -n "$CF" ] || { read -rsp "Bootstrap Cloudflare API token (not shown): " CF; echo; }
[ -n "$CF" ] || die "no token"

# Keep tokens out of the process list: curl reads the auth header from a private file.
umask 077
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
printf 'Authorization: Bearer %s\n' "$CF" > "$TMP/auth"
unset CF CF_BOOTSTRAP_TOKEN

cf() {  # cf METHOD PATH [JSON-BODY] -> prints the response body; fails on success:false
  local method=$1 path=$2 body=${3:-}
  local args=(-sS -X "$method" -H @"$TMP/auth" -H "Content-Type: application/json" "$API$path")
  [ -n "$body" ] && args+=(--data "$body")
  local out; out=$(curl "${args[@]}") || die "request failed: $method $path"
  if [ "$(jq -r '.success' <<<"$out")" != "true" ]; then
    echo "$out" | jq '{errors, messages}' >&2
    return 1
  fi
  printf '%s' "$out"
}

echo "== 1. Bucket $BUCKET"
if cf GET "/accounts/$ACCT/r2/buckets/$BUCKET" >/dev/null 2>&1; then
  echo "already exists"
else
  cf POST "/accounts/$ACCT/r2/buckets" "$(jq -nc --arg n "$BUCKET" '{name: $n}')" >/dev/null \
    || die "couldn't create the bucket (does the bootstrap token have Workers R2 Storage Edit?)"
  echo "created"
fi

echo "== 2. Permission group for writing objects in one bucket"
groups=$(cf GET "/accounts/$ACCT/tokens/permission_groups") \
  || die "couldn't list permission groups (does the bootstrap token have Account API Tokens Edit?)"
PG=$(jq -r '[.result[] | select(.name == "Workers R2 Storage Bucket Item Write")][0].id // empty' <<<"$groups")
[ -n "$PG" ] || die "no 'Workers R2 Storage Bucket Item Write' permission group found"
echo "Workers R2 Storage Bucket Item Write = $PG"

echo "== 3. Token $TOKEN_NAME, limited to bucket $BUCKET"
old_ids=$(cf GET "/accounts/$ACCT/tokens?per_page=100" | jq -r --arg n "$TOKEN_NAME" '.result[] | select(.name == $n) | .id')
body=$(jq -nc --arg name "$TOKEN_NAME" --arg pg "$PG" \
  --arg res "com.cloudflare.edge.r2.bucket.${ACCT}_default_${BUCKET}" \
  '{name: $name, policies: [{effect: "allow", permission_groups: [{id: $pg}], resources: {($res): "*"}}]}')
created=$(cf POST "/accounts/$ACCT/tokens" "$body") || die "couldn't create the token"
KEY_ID=$(jq -r '.result.id' <<<"$created")
SECRET=$(jq -r '.result.value' <<<"$created" | tr -d '\n' | sha)
unset created
echo "created token $KEY_ID (the S3 access key ID is the token's id; the secret is the sha256 of its value)"

echo "== 4. GitHub environment $GH_ENV on $REPO, main branch only"
gh api -X PUT "repos/$REPO/environments/$GH_ENV" --input - >/dev/null <<'EOF'
{"deployment_branch_policy": {"protected_branches": false, "custom_branch_policies": true}}
EOF
if ! gh api "repos/$REPO/environments/$GH_ENV/deployment-branch-policies" --jq '.branch_policies[].name' | grep -qx main; then
  gh api -X POST "repos/$REPO/environments/$GH_ENV/deployment-branch-policies" -f name=main -f type=branch >/dev/null
fi

echo "== 5. Secrets in $GH_ENV"
printf '%s' "$ACCT"   | gh secret set R2_ACCOUNT_ID        --env "$GH_ENV" --repo "$REPO"
printf '%s' "$KEY_ID" | gh secret set R2_ACCESS_KEY_ID     --env "$GH_ENV" --repo "$REPO"
printf '%s' "$SECRET" | gh secret set R2_SECRET_ACCESS_KEY --env "$GH_ENV" --repo "$REPO"
printf '%s' "$BUCKET" | gh secret set R2_BUCKET            --env "$GH_ENV" --repo "$REPO"
unset SECRET

if [ -n "$old_ids" ]; then
  echo "== 6. Older tokens named $TOKEN_NAME"
  read -rp "Revoke $(wc -w <<<"$old_ids" | tr -d ' ') older token(s) with this name? [y/N] " yn
  if [[ $yn == [yY]* ]]; then
    for id in $old_ids; do cf DELETE "/accounts/$ACCT/tokens/$id" >/dev/null && echo "revoked $id"; done
  fi
fi

cat <<EOF

Done. Bucket $BUCKET, token $TOKEN_NAME (objects in $BUCKET only), and four secrets in
the GitHub environment $GH_ENV, usable from the main branch only.

Now delete the bootstrap token in the Cloudflare dashboard (My Profile > API Tokens, or
Manage Account > Account API Tokens). It can create tokens, so it shouldn't stay around.
EOF
