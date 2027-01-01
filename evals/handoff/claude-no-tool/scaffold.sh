#!/usr/bin/env bash
# The project of the case figma-no-mcp: a built draft "shop" (version 1), with no tool that sends it anywhere.
set -euo pipefail

bash "$(dirname "${BASH_SOURCE[0]}")/../figma-no-mcp/scaffold.sh"
