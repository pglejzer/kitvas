#!/usr/bin/env bash
# Creates the kitvas workspace with two drafts, old-shop and new-shop, so the case starts with a draft to
# delete and one that must stay.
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

K() { node "$ROOT/scripts/kitvas.ts" "$@" --json; }

K init
K draft new old-shop --title "Old shop"
K draft new new-shop --title "New shop"
