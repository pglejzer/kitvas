#!/usr/bin/env bash
# The project of the neighbour case code-sfc: components that are not React, and no kit yet. The case asks for a
# kit and names neither the source nor the components.
# Runs in the case workspace. Needs the plugin folder to find scripts/kitvas.ts.
# The eval gives a scaffold no CLAUDE_PLUGIN_ROOT, so the neighbour is found from this script's own path.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ ! -f "$HERE/../code-sfc/scaffold.sh" ]; then
  echo "scaffold: cannot find ../code-sfc/scaffold.sh beside this script" >&2
  exit 1
fi

bash "$HERE/../code-sfc/scaffold.sh"
