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
  assert.deepEqual(names(step), ['id', 'title', 'place']);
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

test("an object's optional flags of an initial state are members too, no other optional one", async () => {
  const start = await typeOf('Drawer', 'start');
  assert.deepEqual(
    start.members?.map((one) => [one.name, one.optional]),
    [
      ['defaultOpen', true],
      ['name', false],
    ],
  );
  // Also of an object the empty one fills: `defaultName` is no flag.
  const options = exported(await readPackage('values-ui'), 'useLedger').argument?.type;
  assert.equal(options?.takesEmpty, true);
  assert.deepEqual(names(options), ['defaultOpened']);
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

test("a type the page's elements fill says so only where TypeScript's DOM lib declares it", async () => {
  assert.equal((await typeOf('Spot', 'target')).global, 'ref');
  assert.equal((await typeOf('Spot', 'anchor')).global, 'element');
  assert.equal((await typeOf('Spot', 'host')).global, 'element');
  // An element is assignable to the first three; none is the DOM lib's. The last takes no element.
  for (const name of ['style', 'data', 'named', 'view']) {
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

test("a holder's pushes are its required store's functions that take one item", async () => {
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
