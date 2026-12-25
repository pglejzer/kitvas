import assert from 'node:assert/strict';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { ExportFacts, PropFacts, ReadTypes, TypeFacts } from '../../../src/compile/index.ts';
import { createTypeReader } from '../../../src/kit/adapters/type-reader.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

const FIXTURES = join(PLUGIN_ROOT, 'test', 'fixtures', 'compile', 'react');
const PACKAGES = ['values-ui', 'holder-store', 'holder-global', 'ts-base', 'js-base'];

/** A project with the packages installed and two components of its own, one around a package's. */
const project = tempDir('kitvas-types-values-');
for (const name of PACKAGES) {
  cpSync(join(FIXTURES, name), join(project, 'node_modules', name), { recursive: true });
}
mkdirSync(join(project, 'src', 'ui'), { recursive: true });
writeFileSync(
  join(project, 'tsconfig.json'),
  `${JSON.stringify({ compilerOptions: { strict: true, jsx: 'react-jsx' }, include: ['src'] })}\n`,
);
writeFileSync(
  join(project, 'src', 'ui', 'corner.tsx'),
  [
    "import { Tray as PackageTray } from 'holder-global';",
    '',
    'export function Corner() {',
    '  return (',
    '    <section>',
    '      <PackageTray side="left" />',
    '    </section>',
    '  );',
    '}',
    '',
  ].join('\n'),
);
writeFileSync(
  join(project, 'src', 'ui', 'plate.tsx'),
  'export function Plate() {\n  return <section>Plate</section>;\n}\n',
);

/** A package of what a component may be given: each line one kind of value. */
const given = join(project, 'node_modules', 'given-ui');
mkdirSync(given, { recursive: true });
writeFileSync(
  join(given, 'package.json'),
  `${JSON.stringify({ name: 'given-ui', version: '1.0.0', main: 'index.js', types: 'index.d.ts' })}\n`,
);
writeFileSync(join(given, 'index.js'), '');
writeFileSync(
  join(given, 'index.d.ts'),
  [
    "import type * as React from 'react';",
    '',
    'export declare class Rack<T> {',
    '  constructor(size?: number);',
    '  readonly size: number;',
    '  put(item: T): void;',
    '}',
    'export declare function RackView(props: { rack: Rack<string> }): React.ReactElement;',
    '',
    'type Loose = ReturnType<typeof JSON.parse>;',
    'export declare function SlotList(props: {',
    '  slots: Loose[] | { name: string }[];',
    '  loose: Loose[];',
    '}): React.ReactElement;',
    '',
    'export declare function Badge(props: {',
    '  slot: React.ForwardRefExoticComponent<{ a?: string }>;',
    '  plain: React.ComponentType<{ a?: string }>;',
    "  tag: 'div' | 'span';",
    '}): React.ReactElement;',
    '',
    'export declare function Frame(props: {',
    '  host: HTMLDivElement;',
    '  handle: React.RefObject<HTMLDivElement>;',
    '  root: React.RefObject<HTMLElement>;',
    '  view: Window;',
    '}): React.ReactElement;',
    '',
    'declare class Kind {',
    '  private readonly stamp: number;',
    '  readonly name: string;',
    '}',
    'export declare const Kinds: {',
    '  round: Kind;',
    '  square: Kind;',
    "  'two-part': Kind;",
    '  label: string;',
    '};',
    'export declare const plainKind: Kind;',
    'export declare function Loader(props: { kind: Kind; spare?: Kind }): React.ReactElement;',
    '',
    'type Loop = () => Loop[] | { loop: Loop };',
    'export declare function Grip(props: {',
    '  helper: { subscribe: (at: number) => { key: string; dispose: () => void } };',
    '  onEnd: () => void;',
    '  loop: Loop;',
    '}): React.ReactElement;',
    '',
    "declare enum Level { low = 'low', high = 'high' }",
    'export declare function Sheet(props: {',
    '  data: {',
    '    caption?: string;',
    '    head?: string[];',
    '    width?: string | number;',
    '    dense?: boolean;',
    '    count?: number;',
    "    status?: 'error' | 'done';",
    '    level?: Level;',
    '    onSort?: () => void;',
    '    render?: () => React.ReactNode;',
    '    label?: string | ((at: number) => string);',
    '    note?: React.ReactNode;',
    '    pick?: number | (() => void);',
    '  };',
    '  frame: { size: number } & React.HTMLAttributes<HTMLElement>;',
    '}): React.ReactElement;',
    '',
    'declare class Stamp {',
    '  private readonly at: number;',
    '  readonly year: number;',
    '}',
    'type Scope = { loose: Loose; year: number; stamp: Stamp };',
    'export declare function Month(props: {',
    '  children?: React.ReactNode | ((scope: Scope) => React.ReactNode);',
    '  renderFoot?: (scope: { last: Stamp }) => React.ReactElement;',
    '  onPick?: (scope: Scope) => void;',
    '}): React.ReactElement;',
    'export declare function MonthDay(props: {',
    '  stamp: Stamp;',
    '  spare?: Stamp;',
    '  place: { row: number };',
    '}): React.ReactElement;',
    '',
    '// Without it a declaration file exports the classes above too.',
    'export {};',
    '',
  ].join('\n'),
);

const reader = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);
const reads = new Map<string, Promise<ReadTypes>>();
/** One read of each package for every test that asks for it. */
function readPackage(name: string): Promise<ReadTypes> {
  const known = reads.get(name);
  if (known !== undefined) return known;
  const read = reader({ kind: 'npm', modules: [name] });
  reads.set(name, read);
  return read;
}

function exported(read: ReadTypes, name: string): ExportFacts {
  const found = read.exports.find((entry) => entry.name === name);
  assert.ok(found, `no export ${name}`);
  return found;
}

function prop(entry: ExportFacts, name: string): PropFacts {
  const found = entry.signatures[0]?.find((item) => item.name === name);
  assert.ok(found, `no prop ${name} of ${entry.name}`);
  return found;
}

/** The facts of one prop's type in `values-ui`. */
async function typeOf(component: string, name: string): Promise<TypeFacts> {
  return prop(exported(await readPackage('values-ui'), component), name).type;
}

const names = (facts: TypeFacts | undefined): string[] | undefined =>
  facts?.members?.map((member) => member.name);

const member = (facts: TypeFacts | undefined, name: string): PropFacts | undefined =>
  facts?.members?.find((one) => one.name === name);

test("an array's item is read, and an object's required members to two levels", async () => {
  const step = (await typeOf('Trail', 'steps')).item;
  assert.deepEqual(names(step), ['id', 'title', 'place', 'hint']);
  assert.deepEqual(member(step, 'title')?.type.kinds, ['string']);
  const place = member(step, 'place')?.type;
  assert.deepEqual(names(place), ['row', 'cell']);
  const cell = member(place, 'cell')?.type;
  assert.deepEqual(cell?.kinds, ['object']);
  assert.equal(cell?.members, undefined);
  // The array itself is no object of members.
  assert.equal((await typeOf('Trail', 'steps')).members, undefined);
});

test("an object's levels count from the prop that takes it, wherever else it is held", async () => {
  await typeOf('Trail', 'steps');
  const place = await typeOf('Pin', 'place');
  assert.deepEqual(names(place), ['row', 'cell']);
  assert.deepEqual(names(member(place, 'cell')?.type), ['name']);
});

test("an object's optional flags of an initial state are members too, no other optional flag", async () => {
  const start = await typeOf('Drawer', 'start');
  assert.deepEqual(
    start.members?.map((one) => [one.name, one.optional]),
    [
      ['defaultOpen', true],
      ['name', false],
    ],
  );
  // Also of an object the empty one fills, beside its plain strings.
  const options = exported(await readPackage('values-ui'), 'useLedger').argument?.type;
  assert.equal(options?.takesEmpty, true);
  assert.deepEqual(names(options), ['defaultOpened', 'defaultName', 'color']);
});

test('an object that holds a list of itself ends', async () => {
  const twig = await typeOf('Hedge', 'twig');
  assert.deepEqual(names(twig), ['name', 'twigs']);
  assert.deepEqual(member(twig, 'twigs')?.type.kinds, ['array']);
});

test("a member that holds null says so, React's ref object's `current` too", async () => {
  const state = await typeOf('Dock', 'state');
  assert.equal(member(state, 'since')?.nullable, true);
  assert.equal(member(state, 'label')?.nullable, undefined);
  const frame = await typeOf('Dock', 'frame');
  assert.deepEqual(names(frame), ['current']);
  assert.equal(member(frame, 'current')?.nullable, true);
  // A ref to what is no element of the page.
  assert.equal(frame.global, undefined);
});

test("a class of TypeScript's lib is named with the required parameters `new` takes", async () => {
  const { constructs } = await typeOf('Upload', 'file');
  assert.equal(constructs?.name, 'File');
  assert.deepEqual(
    constructs?.params.map((param) => param.type.kinds),
    [['array'], ['string']],
  );
  assert.equal((await typeOf('Upload', 'day')).constructs?.name, 'Date');
  // The page makes its elements, and only the package its own classes and interfaces.
  assert.equal((await typeOf('Upload', 'into')).constructs, undefined);
  assert.equal((await typeOf('Upload', 'into')).global, 'element');
  assert.equal((await typeOf('MonthCell', 'day')).constructs, undefined);
  assert.equal((await typeOf('Reader', 'adapter')).constructs, undefined);
});

test('a required object prop of any component lists the values of its module that fit it', async () => {
  const component = exported(await readPackage('values-ui'), 'Reader');
  assert.deepEqual(prop(component, 'adapter').fits, ['plain']);
  // An optional prop of a component not named for a provider, and one the empty object fills.
  assert.equal(prop(component, 'spare').fits, undefined);
  assert.equal(prop(component, 'options').fits, undefined);
});

test('a generic component is given the fits of its resolved props: a class passed as it is', async () => {
  const layout = prop(exported(await readPackage('values-ui'), 'Scroller'), 'layout');
  assert.equal(layout.optional, false);
  // The abstract base is no class the prop takes.
  assert.deepEqual(layout.fits, ['RowLayout']);
});

test('a prop typed by an interface lists the class of the module whose instance fits it', async () => {
  const read = await readPackage('values-ui');
  assert.deepEqual(prop(exported(read, 'Bin'), 'choice').instances, ['Chosen']);
  assert.deepEqual(prop(exported(read, 'Rows'), 'choice').instances, ['Chosen']);
  assert.equal(prop(exported(read, 'Bin'), 'choice').fits, undefined);
  assert.equal(prop(exported(read, 'Reader'), 'adapter').instances, undefined);
});

test('a class `new` makes says so, with what its constructor takes', async () => {
  const read = await readPackage('values-ui');
  const chosen = exported(read, 'Chosen');
  assert.equal(chosen.constructs, true);
  assert.equal(chosen.argument?.name, 'limit');
  assert.deepEqual(chosen.argument?.type.kinds, ['number']);
  assert.deepEqual(chosen.rest, []);
  assert.equal(exported(read, 'RowLayout').constructs, true);
  assert.equal(exported(read, 'RowLayout').argument, null);
  // An abstract class, a value and a component.
  for (const name of ['Layout', 'plain', 'Reader']) {
    assert.equal(exported(read, name).constructs, false, name);
  }
});

test('a class or function with type parameters of its own says so; a plain class does not', async () => {
  const read = await readPackage('values-ui');
  assert.equal(exported(read, 'RowLayout').generic, true);
  assert.equal(exported(read, 'gather').generic, true);
  assert.equal(exported(read, 'Chosen').generic, undefined);
});

test('a function whose object parameter is required says so; one that may be left out, or is no object, does not', async () => {
  const read = await readPackage('values-ui');
  const makeNotices = exported(read, 'makeNotices');
  assert.equal(makeNotices.takesObject, true);
  assert.deepEqual(
    makeNotices.params.map((param) => [param.name, param.optional]),
    [['max', true]],
  );
  for (const name of ['useLedger', 'gather', 'RowLayout']) {
    assert.equal(exported(read, name).takesObject, undefined, name);
  }
});

test('an interface that only extends one type has the family of that type; one that adds a member has its own', async () => {
  const { makes } = exported(await readPackage('values-ui'), 'useShelving');
  assert.notEqual(makes, '');
  // Generic, and through two names.
  assert.equal((await typeOf('ShelfView', 'source')).family, makes);
  assert.equal((await typeOf('ShelfView', 'model')).family, makes);
  const wide = (await typeOf('ShelfView', 'wide')).family;
  assert.notEqual(wide, '');
  assert.notEqual(wide, makes);
});

test('props under another name have the families of the props they name, each once', async () => {
  const read = await readPackage('values-ui');
  const board = exported(read, 'Board').propsFamilies;
  assert.equal(new Set(board).size, 2);
  assert.deepEqual(exported(read, 'Panel').propsFamilies, board);
});

test("a type the page's elements fill says so only where TypeScript's DOM lib declares it", async () => {
  assert.equal((await typeOf('Spot', 'target')).global, 'ref');
  assert.equal((await typeOf('Spot', 'anchor')).global, 'element');
  assert.equal((await typeOf('Spot', 'host')).global, 'element');
  assert.equal((await typeOf('Spot', 'view')).global, 'window');
  // An element is assignable to each; none is the DOM lib's.
  for (const name of ['style', 'data', 'named']) {
    assert.equal((await typeOf('Spot', name)).global, undefined, name);
  }
});

test('a render function says what it is handed, by the key a prop of that type has', async () => {
  const day = (await typeOf('MonthCell', 'day')).named;
  assert.notEqual(day, '');
  assert.deepEqual((await typeOf('MonthBody', 'children')).handed, { named: day, fits: [] });
});

test('a render function handed an object lists the components that take its every member', async () => {
  const handed = (await typeOf('Picker', 'renderInput')).handed;
  assert.notEqual(handed?.named, '');
  // `BareField` lacks a member one level down.
  assert.deepEqual(handed?.fits, ['Field']);
  assert.deepEqual((await typeOf('Picker', 'renderText')).handed, { named: '', fits: [] });
  // No parameter, and a callback that draws nothing.
  assert.equal((await typeOf('Picker', 'renderEnd')).handed, undefined);
  assert.equal((await typeOf('Picker', 'onPick')).handed, undefined);
});

test("a type that takes React's style says so, and a record's item does", async () => {
  assert.equal((await typeOf('Paint', 'look')).takesStyle, true);
  const parts = await typeOf('Paint', 'parts');
  assert.deepEqual(parts.kinds, ['object']);
  assert.equal(parts.takesStyle, undefined);
  assert.equal(parts.item?.takesStyle, true);
  assert.equal((await typeOf('Paint', 'tints')).item?.takesStyle, true);
  // No `color`: the sample would be a member it does not know.
  const widths = (await typeOf('Paint', 'widths')).item;
  assert.deepEqual(widths?.kinds, ['object']);
  assert.equal(widths?.takesStyle, undefined);
  assert.equal((await typeOf('Paint', 'anything')).takesStyle, undefined);
  assert.equal((await typeOf('Paint', 'tone')).takesStyle, undefined);
});

/** The facts of one prop in `given-ui`. */
const givenProp = async (component: string, name: string): Promise<PropFacts> =>
  prop(exported(await readPackage('given-ui'), component), name);

test('a class `new` makes, makes the family of its instances, whatever their type arguments', async () => {
  const { family } = (await givenProp('RackView', 'rack')).type;
  assert.notEqual(family, '');
  const rack = exported(await readPackage('given-ui'), 'Rack');
  assert.equal(rack.makes, family);
  assert.equal(rack.argument?.optional, true);
});

test("of several arrays, the item is the first one's that says what it holds", async () => {
  assert.deepEqual(names((await givenProp('SlotList', 'slots')).type.item), ['name']);
  assert.equal((await givenProp('SlotList', 'loose')).type.item?.unknown, true);
});

test('a type that takes everything is unknown, and no node, element or component', async () => {
  const { item } = (await givenProp('SlotList', 'loose')).type;
  assert.deepEqual(
    [item?.unknown, item?.node, item?.element, item?.elementType],
    [true, false, false, false],
  );
});

test('a prop that takes only a component React made says so; its kind stays', async () => {
  const slot = (await givenProp('Badge', 'slot')).type;
  assert.equal(slot.takesExotic, true);
  assert.equal(slot.elementType, false);
  assert.deepEqual(slot.kinds, ['other']);
  assert.equal((await givenProp('Badge', 'plain')).type.takesExotic, undefined);
  assert.equal((await givenProp('Badge', 'tag')).type.takesExotic, undefined);
});

test("one tag's element, a ref to an element and the window are the page's own, never made by their class", async () => {
  const globals = { host: 'element', handle: 'ref', root: 'ref', view: 'window' };
  for (const [name, global] of Object.entries(globals)) {
    const { type } = await givenProp('Frame', name);
    assert.equal(type.global, global, name);
    assert.equal(type.constructs, undefined, name);
    assert.equal(type.members, undefined, name);
  }
});

test('a required object prop lists the values that fit it, then the members of the plain objects that do not', async () => {
  assert.deepEqual((await givenProp('Loader', 'kind')).fits, [
    'plainKind',
    'Kinds.round',
    'Kinds.square',
  ]);
  assert.equal((await givenProp('Loader', 'spare')).fits, undefined);
});

test('a required prop only a class fills names the render functions handed one, by the member that fits, never a loose one', async () => {
  const { key } = exported(await readPackage('given-ui'), 'Month');
  assert.deepEqual((await givenProp('MonthDay', 'stamp')).handedBy, [
    { key, prop: 'children', member: 'stamp' },
    { key, prop: 'renderFoot', member: 'last' },
  ]);
  assert.equal((await givenProp('MonthDay', 'spare')).handedBy, undefined);
  // A literal of its members is written.
  assert.equal((await givenProp('MonthDay', 'place')).handedBy, undefined);
});

test('a function that returns an object has the facts of that object; one that returns itself ends', async () => {
  const helper = (await givenProp('Grip', 'helper')).type;
  assert.deepEqual(names(member(helper, 'subscribe')?.type.result), ['key', 'dispose']);
  assert.equal((await givenProp('Grip', 'onEnd')).type.result, undefined);
  assert.deepEqual((await givenProp('Grip', 'loop')).type.result?.kinds, ['array', 'object']);
});

test("an object's optional arrays, plain strings, unions of string literals or that hold a string, and functions that return a node are members marked optional; a lone number, an enum, a function that returns nothing, a union of neither and React's attributes are not", async () => {
  const data = (await givenProp('Sheet', 'data')).type;
  assert.deepEqual(
    data.members?.map((one) => [one.name, one.optional]),
    [
      ['caption', true],
      ['head', true],
      ['width', true],
      ['status', true],
      ['render', true],
      ['label', true],
      ['note', true],
    ],
  );
  const frame = names((await givenProp('Sheet', 'frame')).type);
  assert.ok(frame?.includes('size'));
  assert.equal(frame?.includes('className'), false);
});

test("a holder's pushes are its required store's functions that take one item, none that draws it", async () => {
  const read = await readPackage('holder-store');
  assert.deepEqual(exported(read, 'Holder').pushes, [
    { of: 'store', path: ['add'], argument: ['title', 'body'] },
    { of: 'store', path: ['remove'], argument: 'words' },
  ]);
  assert.deepEqual(exported(read, 'Shelf').pushes, []);
  assert.deepEqual(exported(read, 'makeStore').pushes, []);
});

test("a holder with no store is pushed to by the functions its declaration's folder exports, not by its text constants", async () => {
  const read = await readPackage('holder-global');
  // The folder also exports the text constants `ONLY_DIGITS` and `ONLY_CHARS`: their `concat` is the lib's.
  assert.deepEqual(exported(read, 'Tray').pushes, [
    { of: '', path: ['notify'], argument: 'words' },
    { of: '', path: ['notify', 'success'], argument: 'words' },
  ]);
  assert.deepEqual(exported(read, 'Lamp').pushes, []);
});

test("a project's component that renders a package's is pushed to by that package's functions", async () => {
  const read = await reader({ kind: 'repo', modules: ['src/ui/corner.tsx', 'src/ui/plate.tsx'] });
  assert.deepEqual(exported(read, 'Corner').pushes, [
    { of: '', path: ['notify'], argument: 'words', from: 'holder-global' },
    { of: '', path: ['notify', 'success'], argument: 'words', from: 'holder-global' },
  ]);
  assert.deepEqual(exported(read, 'Plate').pushes, []);
});

test('a declared class whose `render` only React declares is a base', async () => {
  const read = await readPackage('ts-base');
  assert.equal(exported(read, 'TsBase').base, true);
  for (const name of ['TsPanel', 'TsWide', 'TsNote']) {
    assert.equal(exported(read, name).base, false, name);
  }
});

test('a script class with no `render`, its own or a parent class of the package, is a base', async () => {
  const read = await readPackage('js-base');
  assert.equal(exported(read, 'JsBase').base, true);
  for (const name of ['JsPanel', 'JsWide', 'JsNote']) {
    assert.equal(exported(read, name).base, false, name);
  }
});
