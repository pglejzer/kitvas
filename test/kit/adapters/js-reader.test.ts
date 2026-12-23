import assert from 'node:assert/strict';
import { cpSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Described, DescribedComponent, DescribedProp } from '../../../src/compile/index.ts';
import { createKitCompiler } from '../../../src/kit/adapters/kit-compiler.ts';
import { createTypeReader } from '../../../src/kit/adapters/type-reader.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

const FIXTURES = join(PLUGIN_ROOT, 'test', 'fixtures', 'compile', 'react');

/** A project with the folder `jsx-ui` under `src/` and the package `js-ui` installed. */
const project = tempDir('kitvas-js-');
cpSync(join(FIXTURES, 'jsx-ui'), join(project, 'src', 'jsx-ui'), { recursive: true });
cpSync(join(FIXTURES, 'js-ui'), join(project, 'node_modules', 'js-ui'), { recursive: true });

const compiler = createKitCompiler();

async function done(read: Promise<Described | undefined>): Promise<Described> {
  const described = await read;
  assert.ok(described, 'a React source');
  return described;
}

let folderRead: Promise<Described> | undefined;
/** One read of the folder of ES modules for every test. */
const readFolder = (): Promise<Described> => {
  folderRead ??= done(
    compiler.describe(project, { type: 'repo', path: 'src/jsx-ui' }, undefined, [], project),
  );
  return folderRead;
};

let packageRead: Promise<Described> | undefined;
/** One read of the package of compiled CommonJS for every test. */
const readPackage = (): Promise<Described> => {
  packageRead ??= done(
    compiler.describe(project, { type: 'npm', package: 'js-ui' }, undefined, [], project),
  );
  return packageRead;
};

function component(described: Described, name: string): DescribedComponent {
  const found = described.components.find((one) => one.name === name);
  assert.ok(found, `no component ${name}`);
  return found;
}

function prop(one: DescribedComponent, name: string): DescribedProp {
  const found = one.props.find((item) => item.name === name);
  assert.ok(found, `no prop ${name} of ${one.name}`);
  return found;
}

const names = (one: DescribedComponent): string[] => one.props.map((item) => item.name);

test('a folder of JavaScript modules: its components, its hook, a constant skipped', async () => {
  const described = await readFolder();
  assert.deepEqual(described.components.map((one) => one.name).sort(), [
    'Count',
    'Frame',
    'Note',
    'Tag',
  ]);
  assert.deepEqual(
    described.helpers.map((one) => one.name),
    ['useToggle'],
  );
  assert.deepEqual(described.skipped, [{ name: 'SIZES', why: 'not a component' }]);
  assert.deepEqual(described.missing, []);
  assert.deepEqual(component(described, 'Tag').import, { from: 'src/jsx-ui/Tag', name: 'Tag' });
});

test("a script module's function makes nothing: the checker types its values loosely", async () => {
  const read = await createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project)({
    kind: 'repo',
    modules: ['src/jsx-ui/helpers.js'],
  });
  const toggle = read.exports.find((one) => one.name === 'useToggle');
  assert.deepEqual([toggle?.makes, toggle?.params, toggle?.argument], ['', [], null]);
});

test('propTypes first, in their order, then a name the function reads with its default', async () => {
  const tag = component(await readFolder(), 'Tag');
  assert.deepEqual(tag.props, [
    { name: 'size', type: 'enum', values: ['s', 'm'], required: true, description: 'The size.' },
    { name: 'onPick', type: 'callback' },
    { name: 'kind', type: 'union' },
    { name: 'tone', type: 'string', default: 'warm' },
  ]);
});

test('a JSDoc type of the props is read whole', async () => {
  const note = component(await readFolder(), 'Note');
  assert.deepEqual(note.props, [
    // TypeScript lists the union's members in its own order.
    { name: 'shade', type: 'enum', values: ['dark', 'light'], required: true },
    { name: 'label', type: 'string', required: true },
  ]);
});

test('forwardRef is read through to the function it wraps', async () => {
  const frame = component(await readFolder(), 'Frame');
  assert.deepEqual(prop(frame, 'level'), { name: 'level', type: 'number', default: 1 });
  assert.equal(prop(frame, 'children').type, 'node');
});

test('memo is read through, and a prop nothing declares is open', async () => {
  const count = component(await readFolder(), 'Count');
  assert.ok(!names(count).includes('value'));
  assert.ok(count.open.includes('props.value'));
});

test("a typed module's component gives the literal defaults its function destructures", async () => {
  writeFileSync(
    join(project, 'src', 'stamp.tsx'),
    [
      "import { forwardRef } from 'react';",
      '',
      'export type StampProps = {',
      '  tone?: string;',
      '  /** @default 3 */',
      '  size?: number;',
      '  label?: string;',
      '};',
      '',
      "const LABEL = 'Stamp';",
      '',
      "export function Stamp({ tone = 'warm', size = 1, label = LABEL }: StampProps) {",
      '  return <p title={tone}>{label.repeat(size)}</p>;',
      '}',
      '',
      '// The same props type, with a default of its own.',
      'export const Seal = forwardRef<HTMLParagraphElement, StampProps>(',
      "  ({ tone: shade = 'cold', size }, ref) => <p ref={ref} title={shade}>{size}</p>,",
      ');',
      '',
    ].join('\n'),
  );
  const read = await createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project)({
    kind: 'repo',
    modules: ['src/stamp.tsx'],
  });
  /** The default of each prop of a component, by name; '' for none. */
  const defaults = (name: string): Record<string, string> =>
    Object.fromEntries(
      (read.exports.find((one) => one.name === name)?.signatures.at(-1) ?? [])
        .filter((item) => !item.fromReact && item.name !== 'ref')
        .map((item) => [item.name, item.tags.find((tag) => tag.name === 'default')?.text ?? '']),
    );
  // The doc tag wins over the code, and a default that is no literal is not read.
  assert.deepEqual(defaults('Stamp'), { tone: '"warm"', size: '3', label: '' });
  assert.deepEqual(defaults('Seal'), { tone: '"cold"', size: '3', label: '' });
});

test('a package of compiled CommonJS: components two levels under the entry', async () => {
  const described = await readPackage();
  assert.deepEqual(described.components.map((one) => one.name).sort(), ['Chip', 'Panel']);
  assert.deepEqual(component(described, 'Chip').import, { from: 'js-ui', name: 'Chip' });
  assert.ok(described.skipped.some((one) => one.name === 'Sizes' && one.why === 'not a component'));
  assert.deepEqual(described.missing, []);
});

test('propTypes inside the NODE_ENV conditional, with defaultProps', async () => {
  const chip = component(await readPackage(), 'Chip');
  assert.deepEqual(chip.props, [
    { name: 'tone', type: 'enum', values: ['warm', 'cool'], default: 'warm' },
    { name: 'label', type: 'string', required: true },
  ]);
});

test('a class component: its propTypes, and a this.props read nothing declares is open', async () => {
  const panel = component(await readPackage(), 'Panel');
  assert.deepEqual(prop(panel, 'open'), { name: 'open', type: 'boolean' });
  assert.ok(!names(panel).includes('title'));
  assert.ok(panel.open.includes('props.title'));
});
