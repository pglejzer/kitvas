// What a prop takes, in words a maker of a page can write a value from (`PropFacts.takes`).

import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { PropFacts } from '../../../../src/compile/index.ts';
import { createTypeReader } from '../../../../src/kit/adapters/type-reader.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { tempDir } from '../../../helpers/tmp.ts';

/** `count` members of one interface, each a string. */
const members = (name: string, count: number): string =>
  Array.from({ length: count }, (_, index) => `${name}${index + 1}: string`).join('; ');

const TYPES = `
import type { CSSProperties, HTMLAttributes, MouseEvent, ReactElement, ReactNode } from 'react';
type Harbour = 'ebbhaven' | 'lanternsund' | 'skarvik';
interface Crossing { id: string; from: Harbour; departs?: string; fare: number }
interface Seat { row: number; mark: string; taken?: boolean }
type Extra = { name: string; price: number };
interface Passenger { name: string; born: Date }
interface Trip { lead: Passenger; others: Passenger[]; back: Trip | null; paid: Extra }
interface Column<T> { key: string; cell: (row: T) => ReactNode }
interface Held<T> { value: T; 'data-at'?: string }
interface Wide { ${members('part', 13)} }
interface Berth { ${members('extra', 40)}; deck?: Seat }
interface Finish { ${members('shade', 90)} }
interface Frame extends HTMLAttributes<HTMLElement> { at: Harbour; pressed?: boolean }
interface Plain extends HTMLAttributes<HTMLElement> {}
interface Stack extends Array<Extra> {}
type Loads = Record<Harbour, number>;
declare class Desk { readonly size: number }
${Array.from(
  { length: 9 },
  (_, index) =>
    `interface Step${index + 1} { ${members('detail', 6)}; next: ${index === 8 ? 'string' : `Step${index + 2}`} }`,
).join('\n')}
export declare function Board(props: {
  onChoose?: (crossing: Crossing) => void;
  rows: Seat[][];
  options: Extra[];
  trip: Trip;
  columns: Column<Seat>[];
  loose: Held<ANY>;
  choices: Harbour[];
  onPress: (event: MouseEvent, at: Date) => void;
  look: { base: CSSProperties };
  desk: Desk;
  wide: Wide;
  berth: Berth;
  finish: Finish;
  frame: Frame;
  plain: Plain;
  stack: Stack;
  loads: Loads;
  steps: Step1;
  children: ReactNode | ((scope: { hours: number; minutes: number }) => ReactNode);
  draw: (berth: { ${members('longerName', 12)} }, size: { width: number; height: number }) => ReactNode;
  label: ReactNode;
  tone: Harbour;
}): ReactElement;
export {};
`.replace('ANY', ['a', 'ny'].join(''));

async function readProps(): Promise<PropFacts[]> {
  const project = tempDir('kitvas-types-takes-');
  const home = join(project, 'node_modules', 'board-ui');
  mkdirSync(home, { recursive: true });
  const pkg = { name: 'board-ui', version: '1.0.0', types: 'index.d.ts', main: 'index.js' };
  writeFileSync(join(home, 'package.json'), JSON.stringify(pkg));
  writeFileSync(join(home, 'index.d.ts'), TYPES);
  writeFileSync(join(home, 'index.js'), '');
  const read = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);
  const { exports } = await read({ kind: 'npm', modules: ['board-ui'] });
  return exports.find((entry) => entry.name === 'Board')?.signatures[0] ?? [];
}

const props = readProps();

async function takes(name: string): Promise<string | undefined> {
  const found = (await props).find((prop) => prop.name === name);
  assert.ok(found, `no prop ${name}`);
  return found.takes;
}

const HARBOUR = 'Harbour = "ebbhaven" | "lanternsund" | "skarvik"';
const SEAT = 'Seat = { row: number; mark: string; taken?: boolean }';
const EXTRA = 'Extra = { name: string; price: number }';

test('a callback says what the object it is handed holds, and the values of a union under a name', async () => {
  assert.equal(
    await takes('onChoose'),
    `(crossing: Crossing) => void; Crossing = { id: string; from: Harbour; departs?: string; fare: number }; ${HARBOUR}`,
  );
  assert.equal(await takes('choices'), `Harbour[]; ${HARBOUR}`);
});

test('an own type in a list, in a list of lists and under an alias is spelled out', async () => {
  assert.equal(await takes('rows'), `Seat[][]; ${SEAT}`);
  assert.equal(await takes('options'), `Extra[]; ${EXTRA}`);
});

test('a type met inside another is spelled once, one that holds itself too', async () => {
  assert.equal(
    await takes('trip'),
    `Trip; Trip = { lead: Passenger; others: Passenger[]; back: Trip | null; paid: Extra }; Passenger = { name: string; born: Date }; ${EXTRA}`,
  );
});

test('a generic type is spelled under its name alone, with what it holds here', async () => {
  assert.equal(
    await takes('columns'),
    `Column<Seat>[]; Column = { key: string; cell: (row: Seat) => ReactNode }; ${SEAT}`,
  );
  assert.equal(
    await takes('loose'),
    'Held<unknown>; Held = { value: unknown; "data-at"?: string }',
  );
});

test("a type of React's or of TypeScript's lib and a class are named only", async () => {
  for (const name of ['onPress', 'look', 'desk']) {
    assert.doesNotMatch((await takes(name)) ?? '= none', / = /, name);
  }
});

test('a type is spelled whole, a longer one by the names of its members, and one whose names are too many is named only', async () => {
  assert.equal(await takes('wide'), `Wide; Wide = { ${members('part', 13)} }`);
  const names = Array.from({ length: 40 }, (_, index) => `extra${index + 1}`).join('; ');
  assert.equal(await takes('berth'), `Berth; Berth = { ${names}; deck? }`);
  assert.equal(await takes('finish'), 'Finish');
});

test("the members a type has from React's or TypeScript's lib are left out", async () => {
  assert.equal(
    await takes('frame'),
    `Frame; Frame = { at: Harbour; pressed?: boolean; … }; ${HARBOUR}`,
  );
  assert.equal(await takes('plain'), 'Plain');
  assert.equal(await takes('stack'), 'Stack');
  assert.match((await takes('loads')) ?? '', /; Loads = \{ ebbhaven: number; /);
});

test('the text grows to 600 characters: the type that is too long for the rest is said by its names, and none it holds', async () => {
  const text = (await takes('steps')) ?? '';
  assert.ok(text.length <= 600, `${text.length}`);
  assert.match(text, /; next: Step5 \}; Step5 = \{ detail1; .*; next \}$/);
});

test('a node or a function of data says so, with the members of the data', async () => {
  assert.equal(
    await takes('children'),
    'ReactNode | ((scope: { hours: number; minutes: number; }) => ReactNode)',
  );
  // Too long for one text: each parameter is written by itself.
  assert.match(
    (await takes('draw')) ?? '',
    /^\(berth: \{ .*, size: \{ width: number; height: number; \}\) => ReactNode$/,
  );
});

test('a prop whose kind says what it takes has no text of it', async () => {
  assert.equal(await takes('label'), undefined);
  assert.equal(await takes('tone'), undefined);
});
