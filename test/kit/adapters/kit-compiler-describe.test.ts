import assert from 'node:assert/strict';
import { cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { createKitCompiler } from '../../../src/kit/adapters/kit-compiler.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

const FIXTURES = join(PLUGIN_ROOT, 'test', 'fixtures', 'compile', 'react');

/** A project with `fixture-ui` installed. */
const project = tempDir('kitvas-describe-');
cpSync(join(FIXTURES, 'fixture-ui'), join(project, 'node_modules', 'fixture-ui'), {
  recursive: true,
});

test('an installed package is described from its types, end to end', async () => {
  const described = await createKitCompiler().describe(
    project,
    { type: 'npm', package: 'fixture-ui' },
    undefined,
    [],
    project,
  );
  assert.ok(described);
  assert.equal(described.source.type, 'npm');
  assert.deepEqual(described.missing, []);
  assert.deepEqual(described.components.map((one) => one.name).sort(), [
    'Badge',
    'Box',
    'Button',
    'Card',
    'CardFooter',
    'CardSection',
    'SheetPanel',
    'SheetRoot',
    'Slot',
  ]);
  const footer = described.components.find((one) => one.name === 'CardFooter');
  assert.deepEqual(footer?.import, { from: 'fixture-ui', name: 'Card', member: 'Footer' });
  assert.deepEqual(
    described.helpers.map((one) => one.name),
    ['useTheme'],
  );
  const skipped = described.skipped.map((one) => one.name);
  assert.ok(skipped.includes('ThemeContext'));
  assert.ok(skipped.includes('formatPrice'));
  assert.deepEqual(described.styles, ['fixture-ui/styles.css']);
});

/** Writes `text` at `path` of `root`, with its folders. */
function write(root: string, path: string, text: string): void {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

/** A project: a typed package whose only sheet is in a subfolder, and a package that sets its names. */
function themed(): string {
  const root = tempDir('kitvas-describe-theme-');
  write(
    root,
    'node_modules/demo-core/package.json',
    JSON.stringify({
      name: 'demo-core',
      version: '1.0.0',
      types: 'index.d.ts',
      peerDependencies: { react: '*' },
    }),
  );
  write(
    root,
    'node_modules/demo-core/index.d.ts',
    "import type * as React from 'react';\nexport declare function Demo(props: { label: string }): React.ReactElement;\n",
  );
  write(
    root,
    'node_modules/demo-core/css/core.css',
    '.demo { color: var(--demo-a); background: var(--demo-b); }\n',
  );
  write(
    root,
    'node_modules/demo-theme/package.json',
    JSON.stringify({ name: 'demo-theme', version: '2.0.0', style: 'theme.css' }),
  );
  write(root, 'node_modules/demo-theme/theme.css', ':root { --demo-a: red; --demo-b: blue; }\n');
  return root;
}

test('a sheet in a subfolder of a package takes the theme sheet of a neighbour', async () => {
  const root = themed();
  const described = await createKitCompiler().describe(
    root,
    { type: 'npm', package: 'demo-core' },
    undefined,
    ['demo-theme'],
    root,
  );
  assert.ok(described);
  assert.deepEqual(described.styles, ['demo-theme/theme.css']);
  assert.equal(described.unset, 0);
});

test('a sheet in a subfolder of a package counts its names unset with no neighbour', async () => {
  const root = themed();
  const described = await createKitCompiler().describe(
    root,
    { type: 'npm', package: 'demo-core' },
    undefined,
    [],
    root,
  );
  assert.ok(described);
  assert.equal(described.unset, 2);
});

test('a folder of modules is described from outside the workspace, with nothing written there', async () => {
  const root = tempDir('kitvas-describe-deep-');
  write(
    root,
    'src/tiles/parts/Tile.jsx',
    'export function Tile({ label }) {\n  return <span>{label}</span>;\n}\n',
  );
  const described = await createKitCompiler().describe(
    root,
    { type: 'repo', path: 'src/tiles' },
    undefined,
    [],
    tempDir('kitvas-describe-work-'),
  );
  assert.ok(described);
  // A component in a subfolder, with no types.
  assert.deepEqual(
    described.components.map((one) => one.name),
    ['Tile'],
  );
  assert.deepEqual(readdirSync(root), ['src']);
});
