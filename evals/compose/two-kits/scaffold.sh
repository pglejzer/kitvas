#!/usr/bin/env bash
# Makes a project with @acme/ui installed and a learned kit "acme", and chooses no kit: the project has the kit
# acme and the built-in kit, and its decisions name neither.
# Runs in the case workspace. Needs the plugin folder: it holds the fixture and scripts/kitvas.ts.
# The eval gives a scaffold no CLAUDE_PLUGIN_ROOT, so the folder is found from this script's own path.
set -euo pipefail

ROOT="${CLAUDE_PLUGIN_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)}"
FIXTURE="$ROOT/test/fixtures/projects/acme-npm"
if [ -z "$ROOT" ] || [ ! -f "$ROOT/scripts/kitvas.ts" ] || [ ! -d "$FIXTURE" ]; then
  echo "scaffold: cannot find scripts/kitvas.ts or the acme-npm fixture three folders above this script; set CLAUDE_PLUGIN_ROOT to the kitvas plugin folder" >&2
  exit 1
fi

# The eval's sandbox hides files esbuild reads above the project; see evals/lib/sandbox.sh.
. "$(dirname "${BASH_SOURCE[0]}")/../../lib/sandbox.sh"
prepare_home

cp "$FIXTURE/package.json" package.json
# The fixture keeps its fake packages in packages/ because git ignores node_modules.
mkdir -p node_modules
cp -R "$FIXTURE/packages/." node_modules/
for pkg in react react-dom; do
  if [ -d "$ROOT/node_modules/$pkg" ]; then
    cp -R "$ROOT/node_modules/$pkg" "node_modules/$pkg"
  fi
done

node "$ROOT/scripts/kitvas.ts" init --json
node "$ROOT/scripts/kitvas.ts" kit new acme --from npm:@acme/ui --json

# Take the fixture's learned kit. No `kit use`: the project is left with two kits and no choice.
KIT=".kitvas/kits/acme"
mkdir -p "$KIT/json"
cp "$FIXTURE/kit/kit.json" "$KIT/kit.json"
cp "$FIXTURE/kit/json/tokens.json" "$KIT/json/tokens.json"
cp "$FIXTURE/kit/json/css-var-map.json" "$KIT/json/css-var-map.json"

if [ ! -f "$KIT/kit.json" ]; then
  echo "scaffold: expected the learned kit acme in $KIT" >&2
  exit 1
fi

# `init` chooses no kit, and no `kit use` ran: two kits and no choice.
if grep -q '^kit:' .kitvas/decisions.md; then
  echo "scaffold: expected no kit in the front matter of .kitvas/decisions.md" >&2
  exit 1
fi
