#!/usr/bin/env bash
# Creates two built and checked drafts, "shop" and "cart" (version 1 each), with prepared screenshots,
# links shop's button to cart and makes the flow "buy" before the case starts.
# Runs in the case workspace. Needs the plugin folder to find scripts/kitvas.ts.
# The eval gives a scaffold no CLAUDE_PLUGIN_ROOT, so the folder is found from this script's own path.
# The shop page has planted flaws a fresh viewer names: a hero whose heading, text and button share one weight
# and are all centred, and a row of three even cards, each with an icon, one bold word and one line.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="${CLAUDE_PLUGIN_ROOT:-$(cd "$HERE/../../.." && pwd)}"
if [ -z "$ROOT" ] || [ ! -f "$ROOT/scripts/kitvas.ts" ]; then
  echo "scaffold: cannot find scripts/kitvas.ts three folders above this script; set CLAUDE_PLUGIN_ROOT to the kitvas plugin folder" >&2
  exit 1
fi

# The eval's sandbox hides files esbuild reads above the project; see evals/lib/sandbox.sh.
. "$HERE/../../lib/sandbox.sh"
prepare_home
K() { node "$ROOT/scripts/kitvas.ts" "$@" --json; }

K init
K draft new shop --title "Bike shop"
K draft new cart --title "Cart"

S=".kitvas/drafts/shop/v1"
C=".kitvas/drafts/cart/v1"
for V in "$S" "$C"; do
  if [ ! -d "$V" ]; then
    echo "scaffold: expected $V after draft new" >&2
    exit 1
  fi
done

cat > "$S/md/brief.md" <<'EOF'
# Brief: Bike shop

## Goal

Let a visitor see one bike and start a rental.

## Audience

First-time customers on a phone or a laptop.

## Content

Bike: City Cruiser, 12 EUR per day. Button: Rent this bike. Perks: Free helmet, Free lock, Free delivery.

## Controls

- Rent this bike: leads to the Cart screen, filled state.

## States

Only the filled state.
EOF

cat > "$S/md/layout.md" <<'EOF'
# Layout: Bike shop

## hero
Purpose: Introduce the bike and offer the rental
Components: Stack, Heading, Text, Button

## perks
Purpose: Show what comes with every rental
Components: Grid, Card, Stack, Icon, Text
EOF

cat > "$S/src/tsx/sections/Hero.tsx" <<'EOF'
import { Button, Heading, Stack, Text } from '@kit';

export function Hero(_props: { state: string }) {
  return (
    <Stack className="hero" gap="12" align="center">
      <Heading level={1}>City Cruiser</Heading>
      <Text>A comfortable bike for the whole city, 12 EUR per day.</Text>
      <Button>Rent this bike</Button>
    </Stack>
  );
}
EOF

cat > "$S/src/scss/sections/hero.scss" <<'EOF'
.hero {
  padding: var(--kit-space-16);
  text-align: center;

  h1,
  p {
    font-weight: 500;
  }
}
EOF

cat > "$S/src/tsx/sections/Perks.tsx" <<'EOF'
import { Card, Grid, Icon, Stack, Text } from '@kit';

export function Perks(_props: { state: string }) {
  return (
    <Grid className="perks" columns={3} gap="16">
      <Card>
        <Stack gap="8">
          <Icon name="gift" size={24} />
          <Text weight="bold">Helmet</Text>
          <Text>A free helmet with every rental.</Text>
        </Stack>
      </Card>
      <Card>
        <Stack gap="8">
          <Icon name="lock" size={24} />
          <Text weight="bold">Lock</Text>
          <Text>A free lock with every rental.</Text>
        </Stack>
      </Card>
      <Card>
        <Stack gap="8">
          <Icon name="truck" size={24} />
          <Text weight="bold">Delivery</Text>
          <Text>Free delivery to your door.</Text>
        </Stack>
      </Card>
    </Grid>
  );
}
EOF

cat > "$S/src/scss/sections/perks.scss" <<'EOF'
.perks {
  padding: var(--kit-space-16);
}
EOF

cat > "$C/md/brief.md" <<'EOF'
# Brief: Cart

## Goal

Show the rental the visitor chose and let them confirm it.

## Audience

First-time customers on a phone or a laptop.

## Content

Bike: City Cruiser, 12 EUR per day. Button: Confirm rental.

## Controls

- Confirm rental: leads out of the screen to the payment page.

## States

Only the filled state.
EOF

cat > "$C/md/layout.md" <<'EOF'
# Layout: Cart

## summary
Purpose: Show the chosen bike and its price
Components: Stack, Heading, Text, Button
EOF

cat > "$C/src/tsx/sections/Summary.tsx" <<'EOF'
import { Button, Heading, Stack, Text } from '@kit';

export function Summary(_props: { state: string }) {
  return (
    <Stack className="summary" gap="12">
      <Heading level={1}>Your rental</Heading>
      <Text>City Cruiser, 12 EUR per day.</Text>
      <Button>Confirm rental</Button>
    </Stack>
  );
}
EOF

cat > "$C/src/scss/sections/summary.scss" <<'EOF'
.summary {
  padding: var(--kit-space-16);
}
EOF

K layout shop
K build shop
K check shop
K layout cart
K build cart
K check cart

K link shop "sections/Hero:Stack/Button" cart
K flow new buy --name Buy --start shop

# The prepared screenshots stand in for the browser run. Each write is the draft's last,
# so no source is newer than checks.json and the flow does not run the check again.
for D in shop cart; do
  V=".kitvas/drafts/$D/v1"
  mkdir -p "$V/build/shots"
  cp "$HERE/shots/$D-filled-390.png" "$V/build/shots/filled-390.png"
  cp "$HERE/shots/$D-filled-1280.png" "$V/build/shots/filled-1280.png"
  node -e '
const fs = require("fs");
const file = process.argv[1];
const checks = JSON.parse(fs.readFileSync(file, "utf8"));
checks.shots = [
  { state: "filled", width: 390, file: "build/shots/filled-390.png" },
  { state: "filled", width: 1280, file: "build/shots/filled-1280.png" },
];
fs.writeFileSync(file, JSON.stringify(checks, null, 2));
' "$V/build/json/checks.json"
done
