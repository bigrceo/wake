#!/usr/bin/env bash
# Run once the wakehl.xyz zone is active on Cloudflare: binds the Worker to the apex and www.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 - <<'PY'
import re;p='wrangler.jsonc';s=open(p).read()
if '"routes"' not in s:
    s=s.replace('"workers_dev": true,','"workers_dev": true,\n  "routes": [{ "pattern": "wakehl.xyz", "custom_domain": true }, { "pattern": "www.wakehl.xyz", "custom_domain": true }],')
open(p,'w').write(s)
PY
npx -y wrangler@4 deploy
