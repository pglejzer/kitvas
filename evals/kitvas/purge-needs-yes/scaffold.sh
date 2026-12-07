#!/usr/bin/env bash
# Starts from the case restore-draft: a kitvas workspace with the draft old-shop deleted, so it is in the trash.
# Runs in the case workspace. The scaffold of the neighbour finds the plugin folder from its own path.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ ! -f "$HERE/../restore-draft/scaffold.sh" ]; then
  echo "scaffold: cannot find ../restore-draft/scaffold.sh next to this script" >&2
  exit 1
fi

bash "$HERE/../restore-draft/scaffold.sh"
