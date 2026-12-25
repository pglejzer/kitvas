#!/usr/bin/env bash
# Makes a project of single-file components that work as families, none of it React (the acme-family fixture:
# src/components with Field, Control, Bar, Action and Pair, and the small BarMark the bar draws), with a tiny
# icon package in node_modules that the action draws one icon of, and creates the kitvas workspace. The case asks
# the skill to write the kit.
# Runs in the case workspace. Needs the plugin folder to find scripts/kitvas.ts.
# The eval gives a scaffold no CLAUDE_PLUGIN_ROOT, so the folder is found from this script's own path.
set -euo pipefail

ROOT="${CLAUDE_PLUGIN_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)}"
FIXTURE="$ROOT/test/fixtures/projects/acme-family"
if [ -z "$ROOT" ] || [ ! -f "$ROOT/scripts/kitvas.ts" ] || [ ! -d "$FIXTURE/src/components" ]; then
  echo "scaffold: cannot find scripts/kitvas.ts or the acme-family fixture three folders above this script; set CLAUDE_PLUGIN_ROOT to the kitvas plugin folder" >&2
  exit 1
fi

# The eval's sandbox hides files esbuild reads above the project; see evals/lib/sandbox.sh.
. "$(dirname "${BASH_SOURCE[0]}")/../../lib/sandbox.sh"
prepare_home

cp "$FIXTURE/package.json" package.json
cp -R "$FIXTURE/src" src
cp "$FIXTURE/index.html" index.html

# The action is a link when it gets an address and a button when it gets none.
cat > src/components/Action.vue <<'VUE'
<script lang="ts">
import CheckIcon from 'acme-icons/Check.vue';

export default {
  name: 'AcmeAction',
  components: { CheckIcon },
  props: {
    href: { type: String },
  },
};
</script>

<template>
  <a v-if="href" class="action" :href="href"><CheckIcon /> <slot /></a>
  <button v-else class="action" type="button"><CheckIcon /> <slot /></button>
</template>

<style lang="scss" scoped>
.action {
  padding: 6px 12px;
  border: 0;
  border-radius: 6px;
  background: #1f5fd0;
  font-family: Arial, Helvetica, sans-serif;
  font-size: 14px;
  line-height: 20px;
  color: #ffffff;
}
</style>
VUE

# The kit's copies import React, which kitvas builds them with. Copy it, with the package react-dom needs,
# from the plugin's own packages.
mkdir -p node_modules
for pkg in react react-dom scheduler; do
  if [ -d "$ROOT/node_modules/$pkg" ]; then
    cp -R "$ROOT/node_modules/$pkg" "node_modules/$pkg"
  fi
done

# Vue 2: kitvas compiles the .vue files of a Vue 3 project itself, and here an agent writes the kit.
mkdir -p node_modules/vue
cat > node_modules/vue/package.json <<'JSON'
{ "name": "vue", "version": "2.7.16" }
JSON

mkdir -p node_modules/acme-icons
cat > node_modules/acme-icons/package.json <<'JSON'
{ "name": "acme-icons", "version": "1.0.0", "license": "MIT" }
JSON
cat > node_modules/acme-icons/Check.vue <<'VUE'
<template>
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
    <path d="M4 12l5 5L20 6" />
  </svg>
</template>
VUE

node "$ROOT/scripts/kitvas.ts" init --json
