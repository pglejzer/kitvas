#!/usr/bin/env bash
# Makes a project with @acme/ui installed, its learned kit "acme" and five photos. The package draws its Badge
# in capitals by its own style.
# Runs in the case workspace. Needs the plugin folder: it holds the fixture and scripts/kitvas.ts.
# The eval gives a scaffold no CLAUDE_PLUGIN_ROOT, so the folder is found from this script's own path.
set -euo pipefail

ROOT="${CLAUDE_PLUGIN_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)}"
FIXTURE="$ROOT/test/fixtures/projects/acme-npm"
if [ -z "$ROOT" ] || [ ! -f "$ROOT/scripts/kitvas.ts" ] || [ ! -d "$FIXTURE" ]; then
  echo "scaffold: cannot find scripts/kitvas.ts or the acme-npm fixture three folders above this script; set CLAUDE_PLUGIN_ROOT to the kitvas plugin folder" >&2
  exit 1
fi

# The eval's sandbox hides files esbuild reads above the project; see evals/lib/sandbox.sh.
. "$(dirname "${BASH_SOURCE[0]}")/../../lib/sandbox.sh"
prepare_home

cp "$FIXTURE/package.json" package.json
# The fixture keeps its fake packages in packages/ because git ignores node_modules.
mkdir -p node_modules
cp -R "$FIXTURE/packages/." node_modules/
for pkg in react react-dom; do
  if [ -d "$ROOT/node_modules/$pkg" ]; then
    cp -R "$ROOT/node_modules/$pkg" "node_modules/$pkg"
  fi
done

cat >> node_modules/@acme/ui/styles.css <<'CSS'

.acme-badge {
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
CSS
# A panel whose picks update each other needs a Button and a TextField that can be driven.
cat > node_modules/@acme/ui/index.js <<'JS'
// A tiny design system as plain ESM: no build step, no JSX, React from the project.

import { createElement as h, useId } from 'react';

const join = (...names) => names.filter(Boolean).join(' ');

export function AcmeProvider({ theme = 'light', children }) {
  return h('div', { className: 'acme-root', 'data-acme-theme': theme }, children);
}

export function Button({ variant = 'solid', type = 'button', className, children, ...rest }) {
  const classes = join('acme-button', `acme-button--${variant}`, className);
  return h('button', { ...rest, type, className: classes }, children);
}

export function TextField({ label, className, ...rest }) {
  const id = useId();
  return h(
    'div',
    { className: join('acme-field', className) },
    h('label', { htmlFor: id, className: 'acme-label' }, label),
    h('input', { ...rest, id, className: 'acme-input' }),
  );
}

export function Badge({ tone = 'info', className, children }) {
  return h('span', { className: join('acme-badge', `acme-badge--${tone}`, className) }, children);
}
JS
cat > node_modules/@acme/ui/index.d.ts <<'TS'
import type { ChangeEvent, ReactElement, ReactNode } from 'react';

export interface AcmeProviderProps {
  theme?: 'light' | 'dark';
  children?: ReactNode;
}
export declare function AcmeProvider(props: AcmeProviderProps): ReactElement;

export interface ButtonProps {
  variant?: 'solid' | 'ghost';
  type?: 'button' | 'submit';
  disabled?: boolean;
  'aria-pressed'?: boolean;
  onClick?: () => void;
  className?: string;
  children: ReactNode;
}
export declare function Button(props: ButtonProps): ReactElement;

export interface TextFieldProps {
  label: string;
  placeholder?: string;
  type?: 'text' | 'email';
  name?: string;
  value?: string;
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
  className?: string;
}
export declare function TextField(props: TextFieldProps): ReactElement;

export interface BadgeProps {
  tone?: 'info' | 'warn';
  className?: string;
  children: ReactNode;
}
export declare function Badge(props: BadgeProps): ReactElement;
TS

mkdir -p photos
for name in river forest harbour castle vineyard; do
  echo 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' |
    base64 -d > "photos/$name.png"
done

node "$ROOT/scripts/kitvas.ts" init --json
node "$ROOT/scripts/kitvas.ts" kit new acme --from npm:@acme/ui --json

KIT=".kitvas/kits/acme"
mkdir -p "$KIT/json"
cp "$FIXTURE/kit/kit.json" "$KIT/kit.json"
cp "$FIXTURE/kit/json/tokens.json" "$KIT/json/tokens.json"
cp "$FIXTURE/kit/json/css-var-map.json" "$KIT/json/css-var-map.json"

node -e '
const fs = require("node:fs");
const file = process.argv[1];
const kit = JSON.parse(fs.readFileSync(file, "utf8"));
const added = {
  Button: [
    { name: "type", type: "enum", values: ["button", "submit"], default: "button" },
    { name: "disabled", type: "boolean" },
    { name: "aria-pressed", type: "boolean" },
    { name: "onClick", type: "callback" },
  ],
  TextField: [
    { name: "type", type: "enum", values: ["text", "email"], default: "text" },
    { name: "name", type: "string" },
    { name: "value", type: "string" },
    { name: "onChange", type: "callback" },
  ],
};
for (const component of kit.components) component.props.push(...(added[component.name] ?? []));
fs.writeFileSync(file, JSON.stringify(kit, null, 2) + "\n");
' "$KIT/kit.json"

node "$ROOT/scripts/kitvas.ts" kit use acme --json
