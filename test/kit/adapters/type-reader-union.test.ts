import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { ExportFacts, PropFacts, ReadTypes } from '../../../src/compile/index.ts';
import { createTypeReader } from '../../../src/kit/adapters/type-reader.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

/** A project with one invented package whose components take a union of props. */
const project = tempDir('kitvas-union-');
const pkg = join(project, 'node_modules', 'union-ui');
mkdirSync(pkg, { recursive: true });
writeFileSync(
  join(pkg, 'package.json'),
  `${JSON.stringify({ name: 'union-ui', version: '1.0.0', main: 'index.js', types: 'index.d.ts' })}\n`,
);
writeFileSync(join(pkg, 'index.js'), '');
writeFileSync(
  join(pkg, 'index.d.ts'),
  [
    "import type * as React from 'react';",
    '',
    'interface GateBase {',
    "  span?: 'one' | 'two';",
    "  mood?: 'calm' | 'loud';",
    '}',
    'interface GateToChild extends GateBase {',
    '  children: React.ReactElement;',
    "  target: 'child';",
    '}',
    'interface GateInjects extends GateBase {',
    '  children: React.ReactNode;',
    '}',
    'interface GateToRoot extends GateInjects {',
    "  target: 'root';",
    '}',
    '',
    '/** The first branch requires two props, the second only `children`. */',
    'export declare function Gate(props: GateToChild | GateInjects | GateToRoot): React.ReactElement;',
    '',
    '/** The first branch requires two props, the second none. */',
    'export declare function Anchor(',
    "  props: { href: string; as: 'a'; label?: string } | { label?: string; onPress?: () => void },",
    '): React.ReactElement;',
    '',
    '/** Each branch requires one prop. */',
    'export declare function Pair(',
    '  props: { one: string; extra?: number } | { other: string; extra?: number },',
    '): React.ReactElement;',
    '/** A tie: the first branch requires an object, the second a string. */',
    'export declare function Dated(',
    '  props: { value: Date; label: string } | { value: string; label: string },',
    '): React.ReactElement;',
    '',
    '/** A tie where every branch also requires a node, which takes objects beside strings. */',
    'export declare function Marked(',
    '  props:',
    '    | { value: Date; label: React.ReactNode }',
    '    | { value: string; label: React.ReactNode }',
    '    | { value: number; label: React.ReactNode },',
    '): React.ReactElement;',
    '',
    '/** A tie of two plain branches. */',
    'export declare function Plain(',
    '  props: { value: number; label: string } | { value: string; label: string },',
    '): React.ReactElement;',
    '',
    '/** A clock of some numbers, and any number. */',
    'export declare function Dial(props: { clock: 12 | 24; hour: number }): React.ReactElement;',
    '',
    '/** Both branches require the word that tells them apart. */',
    'export declare function Group(',
    "  props: { mode: 'one'; value?: string } | { mode: 'many'; value?: string[] },",
    '): React.ReactElement;',
    '',
    '/** Each prop takes a tuple, `range` nothing else. */',
    'export declare function Drawn(props: {',
    '  icon: string | [path: string, opacity: number];',
    '  range: [from: number, to: number];',
    '  spans: readonly (readonly [string, number])[];',
    '}): React.ReactElement;',
    '',
  ].join('\n'),
);
mkdirSync(join(project, 'src'), { recursive: true });
writeFileSync(
  join(project, 'tsconfig.json'),
  `${JSON.stringify({ compilerOptions: { strict: true, jsx: 'react-jsx' }, include: ['src'] })}\n`,
);

let read: Promise<ReadTypes> | undefined;
const readUnions = (): Promise<ReadTypes> => {
  read ??= createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project)({
    kind: 'npm',
    modules: ['union-ui'],
  });
  return read;
};

function exported(types: ReadTypes, name: string): ExportFacts {
  const found = types.exports.find((entry) => entry.name === name);
  assert.ok(found, `no export ${name}`);
  return found;
}

function prop(entry: ExportFacts, name: string): PropFacts {
  const found = entry.signatures[0]?.find((item) => item.name === name);
  assert.ok(found, `no prop ${name} of ${entry.name}`);
  return found;
}

test('a union keeps required the props of the branch that requires the fewest: the discriminant turns optional', async () => {
  const gate = exported(await readUnions(), 'Gate');
  const target = prop(gate, 'target');
  assert.equal(target.optional, true);
  // `children` is read from the branch that requires it alone: a node, not an element.
  const children = prop(gate, 'children');
  assert.equal(children.optional, false);
  assert.equal(children.type.node, true);
  // The props every branch has stay as they are.
  assert.equal(prop(gate, 'span').optional, true);
  assert.equal(prop(gate, 'mood').optional, true);
});

test('a union with a branch that requires nothing has no required prop', async () => {
  const anchor = exported(await readUnions(), 'Anchor');
  for (const name of ['href', 'as', 'label', 'onPress']) {
    assert.equal(prop(anchor, name).optional, true, name);
  }
});

test('on a tie the first branch whose required props are plain wins over one with an object', async () => {
  const dated = prop(exported(await readUnions(), 'Dated'), 'value');
  assert.deepEqual(dated.type.kinds, ['string']);
});

test('a required node is plain, as it takes a string: the branch with an object beside it still loses the tie', async () => {
  const marked = prop(exported(await readUnions(), 'Marked'), 'value');
  assert.deepEqual(marked.type.kinds, ['string']);
});

test('on a tie of two plain branches the first still wins', async () => {
  const plain = prop(exported(await readUnions(), 'Plain'), 'value');
  assert.deepEqual(plain.type.kinds, ['number']);
});

// Only the first branch's word was read, so a kit offered no other.
test('a union of numbers says its first, a plain number none', async () => {
  const dial = exported(await readUnions(), 'Dial');
  assert.deepEqual(prop(dial, 'clock').type.kinds, ['number']);
  assert.equal(prop(dial, 'clock').type.number, 12);
  assert.equal(prop(dial, 'clock').takes, '12 | 24');
  assert.equal(prop(dial, 'hour').type.number, undefined);
});

test('a required word that tells the branches apart has the words of them all, its own branch first', async () => {
  const group = exported(await readUnions(), 'Group');
  const mode = prop(group, 'mode');
  assert.equal(mode.optional, false);
  assert.deepEqual(mode.type.literals, ['one', 'many']);
});

test("a union whose branches each require one prop keeps the first branch's required one", async () => {
  const pair = exported(await readUnions(), 'Pair');
  assert.equal(prop(pair, 'one').optional, false);
  assert.equal(prop(pair, 'other').optional, true);
  assert.equal(prop(pair, 'extra').optional, true);
});

test('a tuple that takes no empty array is no kind beside another branch', async () => {
  const drawn = exported(await readUnions(), 'Drawn');
  assert.deepEqual(prop(drawn, 'icon').type.kinds, ['string']);
  assert.deepEqual(prop(drawn, 'range').type.kinds, ['array']);
});

test('a tuple says what each of its places holds, in a list too', async () => {
  const drawn = exported(await readUnions(), 'Drawn');
  assert.deepEqual(
    prop(drawn, 'range').type.tuple?.map((one) => one.kinds),
    [['number'], ['number']],
  );
  assert.deepEqual(
    prop(drawn, 'spans').type.item?.tuple?.map((one) => one.kinds),
    [['string'], ['number']],
  );
});
