#!/usr/bin/env bash
# Usage: scripts/set-ca.sh 0xCONTRACT  → writes the CA into public/brand.js, redeploys, pushes.
set -euo pipefail
CA="${1:?usage: scripts/set-ca.sh 0xCONTRACT}"
[[ "$CA" =~ ^0x[0-9a-fA-F]{40}$ ]] || { echo "not an EVM address: $CA"; exit 1; }
cd "$(dirname "$0")/.."
sed -i.bak -E "s|ca:'[^']*'|ca:'$CA'|" public/brand.js && rm public/brand.js.bak
grep -n "ca:'" public/brand.js
npx -y wrangler@4 deploy
git add public/brand.js && git commit -m "Set CA $CA" && git push
