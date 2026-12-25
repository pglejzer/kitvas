#!/usr/bin/env bash
# Makes a project that depends on an installed package of plain DOM code (no Angular, React or Vue), which kitvas
# cannot compile, and creates the kitvas workspace.
# Runs in the case workspace. Needs the plugin folder to find scripts/kitvas.ts.
# The eval gives a scaffold no CLAUDE_PLUGIN_ROOT, so the folder is found from this script's own path.
set -euo pipefail

ROOT="${CLAUDE_PLUGIN_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)}"
if [ -z "$ROOT" ] || [ ! -f "$ROOT/scripts/kitvas.ts" ]; then
  echo "scaffold: cannot find scripts/kitvas.ts three folders above this script; set CLAUDE_PLUGIN_ROOT to the kitvas plugin folder" >&2
  exit 1
fi

# The eval's sandbox hides files esbuild reads above the project; see evals/lib/sandbox.sh.
. "$(dirname "${BASH_SOURCE[0]}")/../../lib/sandbox.sh"
prepare_home

cat > package.json <<'JSON'
{
  "name": "plain-app",
  "version": "1.0.0",
  "private": true,
  "dependencies": {
    "plain-widgets": "1.0.0"
  }
}
JSON

mkdir -p node_modules/plain-widgets
cat > node_modules/plain-widgets/package.json <<'JSON'
{"name":"plain-widgets","version":"1.0.0","main":"index.js"}
JSON
cat > node_modules/plain-widgets/index.js <<'JS'
exports.makeButton = function makeButton(label) {
  const el = document.createElement('button');
  el.textContent = label;
  el.className = 'pw-button';
  return el;
};
JS
if [ ! -f node_modules/plain-widgets/index.js ]; then
  echo "scaffold: expected plain-widgets in node_modules" >&2
  exit 1
fi

node "$ROOT/scripts/kitvas.ts" init --json
