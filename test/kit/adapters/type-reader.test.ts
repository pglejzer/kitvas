import assert from 'node:assert/strict';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { ExportFacts, PropFacts, ReadTypes, TypeFacts } from '../../../src/compile/index.ts';
import { createTypeReader } from '../../../src/kit/adapters/type-reader.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

const FIXTURES = join(PLUGIN_ROOT, 'test', 'fixtures', 'compile', 'react');

const reader = createTypeReader({ roots: [PLUGIN_ROOT] });

/** A project with `fixture-ui` installed. */
const npmProject = tempDir('kitvas-types-');
cpSync(join(FIXTURES, 'fixture-ui'), join(npmProject, 'node_modules', 'fixture-ui'), {
  recursive: true,
});

let npmRead: Promise<ReadTypes> | undefined;
/** One read of the package for every test that asks the same request. */
const readNpm = (): Promise<ReadTypes> => {
  npmRead ??= reader(
    npmProject,
    undefined,
  )({
    kind: 'npm',
    modules: ['fixture-ui', 'fixture-ui/extra'],
  });
  return npmRead;
};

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

test("a component's props: literals, open values, docs and tags", async () => {
  const button = exported(await readNpm(), 'Button');
  assert.equal(button.module, 'fixture-ui');
  assert.equal(button.component, true);

  // TypeScript lists a union's members in its own order, not as they are written.
  const tone = prop(button, 'tone');
  assert.deepEqual([...tone.type.literals].sort(), ['plain', 'solid']);
  assert.deepEqual(tone.type.kinds, []);
  assert.equal(tone.optional, true);
  assert.equal(tone.doc, 'How loud it is.');
  assert.ok(tone.tags.some((tag) => tag.name === 'default' && tag.text === "'solid'"));

  const size = prop(button, 'size');
  assert.deepEqual([...size.type.literals].sort(), ['lg', 'sm']);
  assert.deepEqual(size.type.kinds, ['string']);

  assert.equal(prop(button, 'icon').type.node, true);
  assert.deepEqual(prop(button, 'onPress').type.kinds, ['callable']);
  assert.equal(prop(button, 'label').optional, false);
  assert.deepEqual(prop(button, 'items').type.kinds, ['array']);
  assert.deepEqual(prop(button, 'shape').type.kinds, ['object']);
});

test("a prop the component takes from React's attributes says so and where", async () => {
  const type = prop(exported(await readNpm(), 'Button'), 'type');
  assert.equal(type.fromReact, true);
  assert.deepEqual(type.declaredBy, ['ButtonHTMLAttributes']);
  // A prop of the package's own is not React's.
  assert.equal(prop(exported(await readNpm(), 'Button'), 'tone').fromReact, false);
});

test('each value is read once, from the first module of the request that exports it', async () => {
  const read = await readNpm();
  assert.equal(exported(read, 'Badge').module, 'fixture-ui/extra');
  assert.equal(read.exports.filter((entry) => entry.name === 'Button').length, 1);
  assert.equal(exported(read, 'Button').module, 'fixture-ui');
  assert.deepEqual(read.missing, []);
});

test("a component's static components are its members, keyed as the values they hold", async () => {
  const read = await readNpm();
  const card = exported(read, 'Card');
  assert.deepEqual(
    card.members.map((member) => member.name),
    ['Section', 'Footer'],
  );
  const section = card.members.find((member) => member.name === 'Section');
  assert.equal(section?.key, exported(read, 'CardSection').key);
});

test('a generic element type, a context, a hook, a function and an exotic component', async () => {
  const read = await readNpm();
  const as = prop(exported(read, 'Box'), 'as');
  assert.equal(as.type.elementType, true);
  assert.equal(as.type.generic, true);

  assert.equal(exported(read, 'ThemeContext').context, true);
  assert.deepEqual(exported(read, 'ThemeContext').members, []);

  const useTheme = exported(read, 'useTheme');
  assert.equal(useTheme.component, false);
  assert.equal(useTheme.callable, true);
  assert.equal(useTheme.doc, 'Reads the theme.');

  assert.equal(exported(read, 'formatPrice').callable, true);

  const slot = exported(read, 'Slot');
  assert.equal(slot.component, true);
  const children = prop(slot, 'children');
  assert.equal(children.type.element, true);
  assert.equal(children.type.node, false);
});

test('a module that does not resolve is missing', async () => {
  const read = await reader(
    npmProject,
    undefined,
  )({
    kind: 'npm',
    modules: ['fixture-ui', 'fixture-missing'],
  });
  assert.deepEqual(read.missing, ['fixture-missing']);
  assert.equal(exported(read, 'Button').module, 'fixture-ui');
});

test("a project's modules are read by their project paths, each value once", async () => {
  const project = tempDir('kitvas-types-');
  cpSync(join(FIXTURES, 'repo-ui'), project, { recursive: true });

  const read = await reader(
    project,
    undefined,
  )({
    kind: 'repo',
    modules: ['src/ui/button.tsx', 'src/ui/menu.tsx'],
  });
  // menu.tsx imports and passes on the button: it is still read once, from its own module.
  assert.deepEqual(
    read.exports.map((entry) => [entry.name, entry.module]),
    [
      ['Button', 'src/ui/button.tsx'],
      ['Menu', 'src/ui/menu.tsx'],
    ],
  );
  assert.deepEqual(read.missing, []);
  const button = exported(read, 'Button');
  assert.equal(button.component, true);
  assert.equal(prop(button, 'label').optional, false);
});

/**
 * A project with `shapes-ui` installed, whose own source augments the package's variants: a module
 * under the package, declared in a file its tsconfig includes.
 */
const shapesProject = tempDir('kitvas-types-');
cpSync(join(FIXTURES, 'shapes-ui'), join(shapesProject, 'node_modules', 'shapes-ui'), {
  recursive: true,
});
mkdirSync(join(shapesProject, 'src'), { recursive: true });
writeFileSync(
  join(shapesProject, 'tsconfig.json'),
  `${JSON.stringify({ compilerOptions: { strict: true, jsx: 'react-jsx' }, include: ['src'] })}\n`,
);
writeFileSync(
  join(shapesProject, 'src', 'theme.ts'),
  [
    "import 'shapes-ui/extra';",
    '',
    "declare module 'shapes-ui/extra' {",
    '  interface ChipVariants {',
    '    soft: true;',
    '  }',
    '}',
    '',
  ].join('\n'),
);

let shapesRead: Promise<ReadTypes> | undefined;
const readShapes = (): Promise<ReadTypes> => {
  shapesRead ??= reader(
    shapesProject,
    undefined,
  )({
    kind: 'npm',
    modules: ['shapes-ui', 'shapes-ui/extra'],
  });
  return shapesRead;
};

/** Facts with nothing set: each case names only what differs. */
const NONE: TypeFacts = {
  literals: [],
  kinds: [],
  returns: [],
  node: false,
  element: false,
  elementType: false,
  generic: false,
  unknown: false,
};

/** The facts with their literals sorted: TypeScript lists a union's members in its own order. */
const sortedFacts = (facts: TypeFacts): TypeFacts => ({
  ...facts,
  literals: [...facts.literals].sort(),
});

test("a value of React's constructor union has the props of each member's signatures", async () => {
  const tray = exported(await readShapes(), 'Tray');
  assert.equal(tray.component, true);
  // The function member's call signature and the class member's construct signature.
  assert.equal(tray.signatures.length, 2);
  for (const signature of tray.signatures) {
    assert.deepEqual(signature.map((item) => item.name).sort(), ['children', 'open', 'side']);
  }
  const side = prop(tray, 'side');
  assert.deepEqual(sortedFacts(side.type), { ...NONE, literals: ['left', 'right'] });
  assert.equal(side.optional, true);
  assert.equal(side.doc, 'The side it opens from.');
  const open = prop(tray, 'open');
  assert.deepEqual(open.type, { ...NONE, kinds: ['boolean'] });
  assert.equal(open.optional, false);
});

test('a generic signature with conditional props is read as JSX resolves it: by its default', async () => {
  const frame = exported(await readShapes(), 'Frame');
  assert.equal(frame.component, true);
  // `C` is `'div'`: the props of a div are its own, `children` among them.
  assert.equal(prop(frame, 'children').type.node, true);
  assert.equal(prop(frame, 'children').optional, true);
  assert.deepEqual(prop(frame, 'padded').type, { ...NONE, kinds: ['boolean'] });
});

test('a generic signature with no default is read by its constraint and keeps its own props', async () => {
  const pill = exported(await readShapes(), 'Pill');
  assert.equal(pill.component, true);
  assert.deepEqual(sortedFacts(prop(pill, 'tone').type), { ...NONE, literals: ['loud', 'quiet'] });
  assert.equal(prop(pill, 'tone').optional, true);
});

test('a prop typed by a type parameter stays generic and takes what its constraint takes', async () => {
  const multiple = prop(exported(await readShapes(), 'Switch'), 'multiple');
  // Resolved, `multiple` would be its default `false`; its declaration says what it takes.
  assert.deepEqual(multiple.type, { ...NONE, kinds: ['boolean'], generic: true });
  assert.equal(multiple.optional, true);
});

test("a union of props has every branch's props; the first branch's required ones stay required, the others optional", async () => {
  const menu = exported(await readShapes(), 'Menu');
  assert.deepEqual(menu.signatures[0]?.map((item) => item.name).sort(), [
    'href',
    'label',
    'onPick',
    'tone',
  ]);
  const label = prop(menu, 'label');
  assert.deepEqual(label.type, { ...NONE, kinds: ['string'] });
  assert.equal(label.optional, false);
  const href = prop(menu, 'href');
  assert.deepEqual(href.type, { ...NONE, kinds: ['string'] });
  const onPick = prop(menu, 'onPick');
  assert.deepEqual(onPick.type, { ...NONE, kinds: ['callable'], returns: [] });
  // The first branch as TypeScript lists the union (its own order, not the source's) keeps its
  // required props: a use with them is a valid use of that branch, so exactly one of the two is.
  assert.notEqual(href.optional, onPick.optional);
  // Its type is the union of its branches' types.
  assert.deepEqual(sortedFacts(prop(menu, 'tone').type), {
    ...NONE,
    literals: ['plain', 'solid'],
  });
});

test("a provider typed with React's provider props has its value declared by React", async () => {
  const scope = exported(await readShapes(), 'Scope');
  const value = prop(scope, 'value');
  assert.equal(value.fromReact, true);
  assert.deepEqual(value.declaredBy, ['ProviderProps']);
  assert.equal(value.optional, false);
});

test('a callable prop says what its first call signature returns, one kind each', async () => {
  const desk = exported(await readShapes(), 'Desk');
  const returns = (name: string) => prop(desk, name).type.returns;
  assert.deepEqual(returns('onPick'), ['string']);
  assert.deepEqual(returns('onCount'), ['number']);
  assert.deepEqual(returns('onList'), ['array']);
  assert.deepEqual(returns('onDone'), []);
  assert.deepEqual(returns('onAny'), []);
  assert.deepEqual(returns('label'), []);
  assert.deepEqual(prop(desk, 'onPick').type, {
    ...NONE,
    kinds: ['callable'],
    returns: ['string'],
  });
});

test("an Omit whose properties are only an index signature has its first argument's props", async () => {
  const shelf = exported(await readShapes(), 'Shelf');
  assert.equal(shelf.component, true);
  const level = prop(shelf, 'level');
  assert.deepEqual(level.type, { ...NONE, kinds: ['number'] });
  assert.equal(level.optional, true);
  assert.equal(
    shelf.signatures[0]?.some((item) => item.name === 'ref'),
    false,
  );
});

test("the project's own augmentation of the package joins the read", async () => {
  const chip = exported(await readShapes(), 'Chip');
  assert.equal(chip.module, 'shapes-ui/extra');
  assert.deepEqual(sortedFacts(prop(chip, 'variant').type), {
    ...NONE,
    literals: ['outline', 'soft', 'solid'],
  });
});

test('a prop of `unknown` and a prop of an enum are unknown', async () => {
  const chip = exported(await readShapes(), 'Chip');
  assert.equal(prop(chip, 'value').type.unknown, true);
  // JSX takes no string for an enum's member: the kit can say nothing of it.
  assert.equal(prop(chip, 'kind').type.unknown, true);
  assert.equal(prop(chip, 'variant').type.unknown, false);
});
