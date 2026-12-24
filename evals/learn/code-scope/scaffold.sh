#!/usr/bin/env bash
# The project of the neighbour case code-sfc with 37 more components, 40 in all: more than the core of about 30,
# so the scope is a real question. None is React and there is no kit yet. The case asks for a kit and names neither
# the source nor the components.
# Runs in the case workspace. Needs the plugin folder to find scripts/kitvas.ts.
# The eval gives a scaffold no CLAUDE_PLUGIN_ROOT, so the neighbour is found from this script's own path.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ ! -f "$HERE/../code-sfc/scaffold.sh" ]; then
  echo "scaffold: cannot find ../code-sfc/scaffold.sh beside this script" >&2
  exit 1
fi

bash "$HERE/../code-sfc/scaffold.sh"

for name in Accordion Alert Avatar Badge Banner Breadcrumb Checkbox Chip Combobox Dialog Divider Drawer Dropdown \
  Empty Fieldset Heading IconButton Link List Menu Meter Notice Pagination Panel Popover Progress Radio Rating \
  Select Skeleton Slider Spinner Stepper Switch Table Tabs Tooltip; do
  class="$(printf '%s' "$name" | tr '[:upper:]' '[:lower:]')"
  cat > "src/components/$name.vue" <<VUE
<script setup lang="ts">
defineProps<{ label: string }>();
</script>

<template>
  <div class="$class">{{ label }}<slot /></div>
</template>

<style scoped>
.$class {
  padding: 8px 12px;
  border: 1px solid #d5d9e0;
  border-radius: 6px;
}
</style>
VUE
done
