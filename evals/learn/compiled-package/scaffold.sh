#!/usr/bin/env bash
# Makes a project that depends on an installed Angular package and its base package (the compile fixtures
# ng-tiny and ng-tiny-base, copied into node_modules/), and creates the kitvas workspace. It does not call
# `kit new`: the case asks the skill to learn the package.
# Runs in the case workspace. Needs the plugin folder: it holds the fixtures and scripts/kitvas.ts.
# The eval gives a scaffold no CLAUDE_PLUGIN_ROOT, so the folder is found from this script's own path.
set -euo pipefail

ROOT="${CLAUDE_PLUGIN_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)}"
FIXTURES="$ROOT/test/fixtures/compile"
if [ -z "$ROOT" ] || [ ! -f "$ROOT/scripts/kitvas.ts" ] || [ ! -d "$FIXTURES/ng-tiny" ] || [ ! -d "$FIXTURES/ng-tiny-base" ]; then
  echo "scaffold: cannot find scripts/kitvas.ts or the compile fixtures ng-tiny and ng-tiny-base three folders above this script; set CLAUDE_PLUGIN_ROOT to the kitvas plugin folder" >&2
  exit 1
fi

# The eval's sandbox hides files esbuild reads above the project; see evals/lib/sandbox.sh.
. "$(dirname "${BASH_SOURCE[0]}")/../../lib/sandbox.sh"
prepare_home

cat > package.json <<'JSON'
{
  "name": "tiny-app",
  "version": "1.0.0",
  "private": true,
  "dependencies": {
    "ng-tiny": "1.0.0",
    "ng-tiny-base": "1.0.0"
  }
}
JSON

mkdir -p node_modules
cp -R "$FIXTURES/ng-tiny" node_modules/ng-tiny
cp -R "$FIXTURES/ng-tiny-base" node_modules/ng-tiny-base
if [ ! -f node_modules/ng-tiny/package.json ] || [ ! -f node_modules/ng-tiny-base/package.json ]; then
  echo "scaffold: expected ng-tiny and ng-tiny-base in node_modules" >&2
  exit 1
fi

node "$ROOT/scripts/kitvas.ts" init --json
