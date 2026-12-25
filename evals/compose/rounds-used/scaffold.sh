#!/usr/bin/env bash
# The built draft "shop" of second-version, with three raw colours in its sheet, already checked: three findings
# of the kind `fix` are left.
# Runs in the case workspace. Needs the plugin folder to find scripts/kitvas.ts.
# The eval gives a scaffold no CLAUDE_PLUGIN_ROOT, so the folder is found from this script's own path.
set -euo pipefail

ROOT="${CLAUDE_PLUGIN_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)}"

bash "$(dirname "${BASH_SOURCE[0]}")/../second-version/scaffold.sh"

cat >> .kitvas/drafts/shop/v1/src/scss/sections/hero.scss <<'EOF'

.hero {
  color: #1a1a1a;
  background: #fafafa;
  border: 1px solid #d0d0d0;
}
EOF

node "$ROOT/scripts/kitvas.ts" check shop --json || true
if ! grep -q '"ds/raw-color"' .kitvas/drafts/shop/v1/build/json/checks.json; then
  echo "scaffold: expected the raw colour findings in checks.json" >&2
  exit 1
fi
