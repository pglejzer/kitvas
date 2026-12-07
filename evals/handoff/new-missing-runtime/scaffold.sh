#!/usr/bin/env bash
# Makes a built draft "shop" (version 1) in an otherwise empty case workspace: no project, only kitvas's own files,
# so the hand-off has to ask for a new one.
# Runs in the case workspace. Needs the plugin folder to find scripts/kitvas.ts.
# The eval gives a scaffold no CLAUDE_PLUGIN_ROOT, so the folder is found from this script's own path.
set -euo pipefail

# The case holds only when the machine has no Elixir: a run where it is on the PATH would not stop.
if command -v elixir > /dev/null 2>&1; then
  echo "scaffold: elixir is on the PATH, so this case cannot show a missing runtime; take it off the PATH to run it" >&2
  exit 1
fi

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
K draft new shop --title "Bike shop"

V=".kitvas/drafts/shop/v1"
if [ ! -d "$V" ]; then
  echo "scaffold: expected $V after draft new" >&2
  exit 1
fi

cat > "$V/md/layout.md" <<'EOT'
# Layout: Bike shop

## hero
Purpose: Introduce the bike and offer the rental
Components: Stack, Heading, Text, Button
EOT

cat > "$V/src/tsx/sections/Hero.tsx" <<'EOT'
import { Button, Heading, Stack, Text } from '@kit';

export function Hero(_props: { state: string }) {
  return (
    <Stack className="hero" gap="12">
      <Heading level={1}>City Cruiser</Heading>
      <Text>A comfortable bike for the whole city, 12 EUR per day.</Text>
      <Button>Rent this bike</Button>
    </Stack>
  );
}
EOT

cat > "$V/src/scss/sections/hero.scss" <<'EOT'
.hero {
  padding: var(--kit-space-16);
}
EOT

K layout shop
K build shop
