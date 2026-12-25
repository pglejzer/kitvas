#!/usr/bin/env bash
# Makes a project of HTML partials styled with Tailwind 3 utility classes, none of it React (the src/ of the
# acme-twcode fixture, without its kit), with a tailwindcss folder in node_modules that holds only its
# version (the eval installs nothing and has no browser), and creates the kitvas workspace. The case asks the
# skill to write the kit.
# Runs in the case workspace. Needs the plugin folder to find scripts/kitvas.ts.
# The eval gives a scaffold no CLAUDE_PLUGIN_ROOT, so the folder is found from this script's own path.
set -euo pipefail

ROOT="${CLAUDE_PLUGIN_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)}"
FIXTURE="$ROOT/test/fixtures/projects/acme-twcode"
if [ -z "$ROOT" ] || [ ! -f "$ROOT/scripts/kitvas.ts" ] || [ ! -d "$FIXTURE/src" ]; then
  echo "scaffold: cannot find scripts/kitvas.ts or the acme-twcode fixture three folders above this script; set CLAUDE_PLUGIN_ROOT to the kitvas plugin folder" >&2
  exit 1
fi

# The eval's sandbox hides files esbuild reads above the project; see evals/lib/sandbox.sh.
. "$(dirname "${BASH_SOURCE[0]}")/../../lib/sandbox.sh"
prepare_home

cp "$FIXTURE/package.json" package.json
cp -R "$FIXTURE/src" src

# The fixture's theme and content, with Tailwind's reset on: the fixture's own config turns it off.
cat > tailwind.config.js <<'JS'
module.exports = {
  content: [],
  theme: {
    extend: {
      colors: {
        brand: '#1f5fd0',
      },
    },
  },
};
JS

# The page the partials stand on: Tailwind with its own reset (`base`), and the app's page styles beside it,
# among them a reset of every element that Tailwind's already covers.
cat > src/styles/app.css <<'CSS'
@tailwind base;
@tailwind components;
@tailwind utilities;
CSS
cat > src/styles/site.css <<'CSS'
*,
*::before,
*::after {
  box-sizing: border-box;
}

html {
  line-height: 1.5;
}

body {
  margin: 0;
  background: #f7f7f5;
  color: #1c1c1c;
  font-family: Arial, Helvetica, sans-serif;
}
CSS
cat > src/index.html <<'HTML'
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Acme</title>
    <link rel="stylesheet" href="styles/app.css" />
    <link rel="stylesheet" href="styles/site.css" />
  </head>
  <body></body>
</html>
HTML

mkdir -p node_modules/tailwindcss
cat > node_modules/tailwindcss/package.json <<'JSON'
{ "name": "tailwindcss", "version": "3.4.19" }
JSON

# The kit's copies import React, which kitvas builds them with. Copy it, with the package react-dom needs,
# from the plugin's own packages.
for pkg in react react-dom scheduler; do
  if [ -d "$ROOT/node_modules/$pkg" ]; then
    cp -R "$ROOT/node_modules/$pkg" "node_modules/$pkg"
  fi
done

node "$ROOT/scripts/kitvas.ts" init --json
