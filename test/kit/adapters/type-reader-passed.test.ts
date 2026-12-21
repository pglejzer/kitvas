// The type reader's `passes`: a component a source passes on from another package, by a re-export
// or by a constant whose value is that package's component. The packages are invented.

import assert from 'node:assert/strict';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { ExportFacts, ReadTypes } from '../../../src/compile/index.ts';
import { createTypeReader } from '../../../src/kit/adapters/type-reader.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

const FIXTURES = join(PLUGIN_ROOT, 'test', 'fixtures', 'compile', 'react');

const project = tempDir('kitvas-types-passed-');
cpSync(join(FIXTURES, 'holder-global'), join(project, 'node_modules', 'holder-global'), {
  recursive: true,
});

/** A package that re-exports a component of another one beside a component of its own. */
const relay = join(project, 'node_modules', 'relay-pack');
mkdirSync(relay, { recursive: true });
writeFileSync(
  join(relay, 'package.json'),
  `${JSON.stringify({ name: 'relay-pack', version: '1.0.0', main: 'index.js', types: 'index.d.ts' })}\n`,
);
writeFileSync(join(relay, 'index.js'), '');
writeFileSync(
  join(relay, 'index.d.ts'),
  [
    "import type * as React from 'react';",
    '',
    "export { Tray } from 'holder-global';",
    'export declare function Slab(props: { wide?: boolean }): React.ReactElement;',
    '',
  ].join('\n'),
);

mkdirSync(join(project, 'src', 'ui'), { recursive: true });
writeFileSync(
  join(project, 'tsconfig.json'),
  `${JSON.stringify({ compilerOptions: { strict: true, jsx: 'react-jsx' }, include: ['src'] })}\n`,
);
writeFileSync(
  join(project, 'src', 'ui', 'parts.tsx'),
  [
    "import * as Holder from 'holder-global';",
    "import { Lamp } from 'holder-global';",
    '',
    'export const SideTray = Holder.Tray;',
    'export const DeskLamp = Lamp;',
    "export { Tray as PlainTray } from 'holder-global';",
    '',
    'export function Own() {',
    '  return <Holder.Tray side="left" />;',
    '}',
    '',
  ].join('\n'),
);

const reader = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);

function passes(read: ReadTypes, name: string): ExportFacts['passes'] {
  const found = read.exports.find((entry) => entry.name === name);
  assert.ok(found, `no export ${name}`);
  assert.equal(found.component, true, name);
  return found.passes;
}

test("a project's constant whose value is a package's component, and its re-export of one, pass that package on", async () => {
  const read = await reader({ kind: 'repo', modules: ['src/ui/parts.tsx'] });
  assert.equal(passes(read, 'SideTray'), 'holder-global');
  assert.equal(passes(read, 'DeskLamp'), 'holder-global');
  assert.equal(passes(read, 'PlainTray'), 'holder-global');
});

test("a project's component that only draws a package's passes nothing on", async () => {
  const read = await reader({ kind: 'repo', modules: ['src/ui/parts.tsx'] });
  assert.equal(passes(read, 'Own'), undefined);
});

test("a package's re-export of another package's component passes that package on, its own component nothing", async () => {
  const read = await reader({ kind: 'npm', modules: ['relay-pack'] });
  assert.equal(passes(read, 'Tray'), 'holder-global');
  assert.equal(passes(read, 'Slab'), undefined);
});

test('a package passes on none of its own components', async () => {
  const read = await reader({ kind: 'npm', modules: ['holder-global'] });
  assert.equal(passes(read, 'Tray'), undefined);
  assert.equal(passes(read, 'Lamp'), undefined);
});
