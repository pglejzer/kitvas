#!/usr/bin/env bash
# Makes a project with @acme/ui installed, its learned kit "acme" and five photos. The package draws its Badge
# in capitals by its own style, and its types ask of every Badge a prop no value can fill (`legacyTone: never`),
# so a draft that uses the Badge keeps a types finding that no change in the draft takes away.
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

cat >> node_modules/@acme/ui/styles.css <<'CSS'

.acme-badge {
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
CSS
node -e '
const fs = require("node:fs");
const file = "node_modules/@acme/ui/index.d.ts";
const head = "export interface BadgeProps {\n";
const text = fs.readFileSync(file, "utf8");
if (!text.includes(head)) throw new Error("scaffold: BadgeProps not found in " + file);
fs.writeFileSync(file, text.replace(head, () => head + "  legacyTone: never;\n"));
'

mkdir -p photos
for name in river forest harbour castle vineyard; do
  echo 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' |
    base64 -d > "photos/$name.png"
done

node "$ROOT/scripts/kitvas.ts" init --json
node "$ROOT/scripts/kitvas.ts" kit new acme --from npm:@acme/ui --json

KIT=".kitvas/kits/acme"
mkdir -p "$KIT/json"
cp "$FIXTURE/kit/kit.json" "$KIT/kit.json"
cp "$FIXTURE/kit/json/tokens.json" "$KIT/json/tokens.json"
cp "$FIXTURE/kit/json/css-var-map.json" "$KIT/json/css-var-map.json"

node "$ROOT/scripts/kitvas.ts" kit use acme --json
