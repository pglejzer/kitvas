import assert from 'node:assert/strict';
import { cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { ExportFacts, PropFacts, ReadTypes, TypeFacts } from '../../../src/compile/index.ts';
import { createTypeReader } from '../../../src/kit/adapters/type-reader.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

const FIXTURES = join(PLUGIN_ROOT, 'test', 'fixtures', 'compile', 'react');

/** A reader of a project that holds the workspace too, unless the test names another folder. */
const reader = (project: string, resolve: undefined, workspace = project) =>
  createTypeReader({ roots: [PLUGIN_ROOT] })(project, resolve, workspace);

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

test('a namespace export is no component and holds its components as members', async () => {
  const read = await readNpm();
  const sheet = exported(read, 'Sheet');
  assert.equal(sheet.component, false);
  assert.deepEqual(sheet.members.map((member) => member.name).sort(), [
    'Panel',
    'Root',
    'Section',
    'Trigger',
  ]);
  const held = (name: string) => sheet.members.find((member) => member.name === name);
  // A member that is also a flat export is that value: a function, and a constant of a type.
  assert.equal(held('Section')?.key, exported(read, 'CardSection').key);
  assert.equal(held('Trigger')?.key, exported(read, 'Slot').key);
  assert.notEqual(held('Panel')?.key, held('Trigger')?.key);
  assert.equal(held('Panel')?.doc, 'The panel of the sheet.');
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

test('a project outside the workspace is read the same, and nothing is written into it', async () => {
  const project = tempDir('kitvas-types-');
  cpSync(join(FIXTURES, 'repo-ui'), project, { recursive: true });
  const before = readdirSync(project);
  const workspace = tempDir('kitvas-types-work-');
  const read = await reader(
    project,
    undefined,
    workspace,
  )({ kind: 'repo', modules: ['src/ui/button.tsx'] });
  assert.equal(prop(exported(read, 'Button'), 'label').optional, false);
  assert.deepEqual(readdirSync(project), before);
  assert.deepEqual(readdirSync(workspace), ['.kitvas']);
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
  takesTag: false,
  generic: false,
  unknown: false,
  enumeration: false,
  named: '',
  family: '',
  takesEmpty: false,
  takesElement: false,
  elements: [],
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

test("a prop typed by a type parameter in a union's first branch alone stays generic", async () => {
  const as = prop(exported(await readShapes(), 'Ticket'), 'as');
  // Resolved, `as` would be its default `'div'`; its declaration takes any element type.
  assert.equal(as.type.generic, true);
  assert.equal(as.type.elementType, true);
  assert.equal(as.optional, true);
});

test("a union of props has every branch's props; the required ones of the branch requiring the fewest stay required, the others optional", async () => {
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
  // Both branches require two props: the tie goes to the first as TypeScript lists the union (its
  // own order, not the source's). A use with its required props is valid, so exactly one of the two is.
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

test('a union whose branches all declare a pair, each requiring one, keeps the required one of the first as TypeScript lists them', async () => {
  const read = await readShapes();
  // Behind an intersection, behind React's props-with-children, behind a forwarded ref.
  const pairs: [string, string, string][] = [
    ['Strip', 'caption', 'captionedBy'],
    ['Tabset', 'value', 'defaultValue'],
    ['Passcode', 'render', 'children'],
  ];
  for (const [name, one, other] of pairs) {
    const entry = exported(read, name);
    // A use with the first branch's required props is a valid use: exactly one of the two is.
    assert.notEqual(prop(entry, one).optional, prop(entry, other).optional, name);
  }
  // A prop every branch has optional stays optional.
  assert.equal(prop(exported(read, 'Strip'), 'dense').optional, true);
});

test('a prop the chosen branch requires has the facts of that branch, not of the union', async () => {
  const lock = exported(await readShapes(), 'Lock');
  const children = prop(lock, 'children');
  assert.equal(children.optional, false);
  // The union's children take a string and an element, a node; each branch's takes one of them.
  assert.equal(children.type.node, false);
  assert.notEqual(children.type.element, children.type.kinds.includes('string'));
  assert.equal(prop(lock, 'forward').optional, false);
});

test('an element joined with a string or a number is no branch; its array of elements takes the empty array', async () => {
  const read = await readShapes();
  for (const [name, kinds] of [
    ['Roster', ['array', 'object']],
    ['RosterHandle', ['object']],
  ] as const) {
    const children = prop(exported(read, name), 'children');
    assert.equal(children.optional, false, name);
    assert.deepEqual(children.type.kinds, kinds, name);
  }
  // A string joined with the empty object is still a string.
  assert.deepEqual(prop(exported(await readNpm(), 'Button'), 'size').type.kinds, ['string']);
});

test("an intersection's prop one member types loosely takes its facts from the member that types it", async () => {
  const stack = exported(await readShapes(), 'Stack');
  const children = prop(stack, 'children');
  assert.equal(children.type.unknown, false);
  assert.equal(children.type.node, false);
  assert.deepEqual(children.type.kinds, ['array', 'object']);
  assert.equal(children.optional, false);
  // Typed loosely by every member that has it, it stays unknown.
  assert.equal(prop(stack, 'extra').type.unknown, true);
});

test('a callable prop returns a node or an element by the tests of a prop, read from any signature', async () => {
  const finder = exported(await readShapes(), 'Finder');
  const returns = (name: string) => prop(finder, name).type.returns;
  assert.equal(returns('renderField'), 'node');
  // A generic signature is read as it is declared.
  assert.equal(returns('renderHandle'), 'element');
  // An intersection of signatures returns what every one of them takes.
  assert.deepEqual(returns('getKey'), ['number']);
  assert.deepEqual(returns('label'), []);
});

test('a template literal is no plain string and has a sample it takes', async () => {
  const id = prop(exported(await readShapes(), 'Splitter'), 'id');
  assert.equal(id.optional, false);
  assert.equal(id.type.kinds.includes('string'), false);
  // Each `${string}` hole a short word, each `${number}` hole `0`, of the first member.
  assert.match(id.type.sample ?? '', /^[a-z]+:([a-z]+|0)$/);
  // A plain string has none.
  assert.equal(prop(exported(await readShapes(), 'Splitter'), 'label').type.sample, undefined);
});

test("an Omit whose properties are only an index signature has its first argument's props", async () => {
  const shelf = exported(await readShapes(), 'Shelf');
  assert.equal(shelf.component, true);
  const level = prop(shelf, 'level');
  assert.deepEqual(level.type, { ...NONE, kinds: ['number'], number: 1 });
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
  assert.equal(prop(chip, 'value').takes, 'unknown');
  // JSX takes no string for an enum's member: the kit can say nothing of it.
  assert.equal(prop(chip, 'kind').type.unknown, true);
  assert.equal(prop(chip, 'variant').type.unknown, false);
});

test('a prop and a value export of one declared type share its key', async () => {
  const read = await readShapes();
  const provider = exported(read, 'PaintProvider');
  const palette = prop(provider, 'palette');
  assert.notEqual(palette.type.named, '');
  const value = exported(read, 'basePalette');
  assert.equal(value.component, false);
  assert.equal(value.valueType, palette.type.named);
  // A component's own type keys nothing; a node, a primitive and another declaration differ.
  assert.equal(provider.valueType, '');
  assert.equal(prop(provider, 'children').type.named, '');
  assert.equal(prop(exported(read, 'FoldItem'), 'value').type.named, '');
  const unit = prop(exported(read, 'RulerProvider'), 'unit');
  assert.notEqual(unit.type.named, '');
  assert.notEqual(unit.type.named, palette.type.named);
});

test('a literal union and an anonymous function type have no key', async () => {
  const read = await readShapes();
  assert.equal(prop(exported(read, 'Tray'), 'side').type.named, '');
  assert.equal(prop(exported(read, 'Desk'), 'onPick').type.named, '');
});

test('a deprecated children prop and a deprecated static member carry the tag', async () => {
  const deck = exported(await readShapes(), 'Deck');
  assert.ok(prop(deck, 'children').tags.some((tag) => tag.name === 'deprecated'));
  const card = deck.members.find((member) => member.name === 'Card');
  assert.ok(card?.tags.some((tag) => tag.name === 'deprecated'));
});

test('one declared prop reached through different types has the same doc, tags and holder', async () => {
  const read = await readShapes();
  const direct = prop(exported(read, 'BadgeDirect'), 'text');
  const mapped = prop(exported(read, 'BadgeMapped'), 'text');
  assert.equal(direct.doc, "The badge's text.");
  assert.ok(direct.tags.some((tag) => tag.name === 'since' && tag.text === '2'));
  assert.deepEqual(direct.declaredBy, ['BadgeBase']);
  assert.equal(mapped.doc, direct.doc);
  assert.deepEqual(mapped.tags, direct.tags);
  assert.deepEqual(mapped.declaredBy, direct.declaredBy);
});

/** A project with `maker-ui` installed: functions that make the values its components take. */
const makerProject = tempDir('kitvas-types-');
cpSync(join(FIXTURES, 'maker-ui'), join(makerProject, 'node_modules', 'maker-ui'), {
  recursive: true,
});

let makerRead: Promise<ReadTypes> | undefined;
const readMakers = (): Promise<ReadTypes> => {
  makerRead ??= reader(makerProject, undefined)({ kind: 'npm', modules: ['maker-ui'] });
  return makerRead;
};

test('a class and the function returning it share a family, whatever their type arguments', async () => {
  const read = await readMakers();
  const bag = prop(exported(read, 'Box'), 'bag');
  const makeBag = exported(read, 'makeBag');
  assert.notEqual(bag.type.family, '');
  assert.equal(makeBag.makes, bag.type.family);
  // Another argument is another `named` key, never another family.
  const other = prop(exported(read, 'Plot'), 'bag');
  assert.notEqual(other.type.named, bag.type.named);
  assert.equal(other.type.family, bag.type.family);
  // The maker's first parameter's props, read as a component's are.
  assert.deepEqual(
    makeBag.params.map((item) => [item.name, item.optional]),
    [['items', false]],
  );
});

test('an alias with a default type argument and the function returning it share a family', async () => {
  const read = await readMakers();
  const handle = prop(exported(read, 'Panel'), 'handle');
  const makeHandle = exported(read, 'makeHandle');
  assert.notEqual(handle.type.family, '');
  assert.notEqual(handle.type.family, prop(exported(read, 'Box'), 'bag').type.family);
  assert.equal(makeHandle.makes, handle.type.family);
  const name = makeHandle.params.find((item) => item.name === 'name');
  assert.deepEqual(name?.type.kinds, ['string']);
});

test("a type declared only in TypeScript's lib has no family, and its maker makes none", async () => {
  const read = await readMakers();
  const at = prop(exported(read, 'Plot'), 'at');
  // `named` stays as it was: the date's own key.
  assert.notEqual(at.type.named, '');
  assert.equal(at.type.family, '');
  assert.equal(exported(read, 'makeDate').makes, '');
  assert.deepEqual(exported(read, 'makeDate').params, []);
});

test('a component makes nothing and has no params; a primitive and a node have no family', async () => {
  const read = await readMakers();
  const box = exported(read, 'Box');
  assert.equal(box.makes, '');
  assert.deepEqual(box.params, []);
  assert.equal(prop(box, 'children').type.family, '');
  assert.equal(prop(exported(read, 'Panel'), 'handle').type.takesEmpty, false);
  const name = exported(read, 'makeHandle').params.find((item) => item.name === 'name');
  assert.equal(name?.type.family, '');
});

test('an object every member of which is optional takes the empty object; a class instance does not', async () => {
  const plot = exported(await readMakers(), 'Plot');
  assert.equal(prop(plot, 'config').type.takesEmpty, true);
  assert.equal(prop(plot, 'rows').type.takesEmpty, true);
  assert.equal(prop(plot, 'bag').type.takesEmpty, false);
  assert.equal(prop(plot, 'at').type.takesEmpty, false);
});

test('a type with a required member that the empty array is assignable to is an array too', async () => {
  const read = await readMakers();
  const items = exported(read, 'makeBag').params.find((item) => item.name === 'items');
  assert.ok(items?.type.kinds.includes('array'), String(items?.type.kinds));
  // With no required member every object takes it: no array. A class an array lacks: no array.
  const plot = exported(read, 'Plot');
  assert.deepEqual(prop(plot, 'config').type.kinds, ['object']);
  assert.deepEqual(prop(plot, 'rows').type.kinds, ['object']);
  assert.deepEqual(prop(plot, 'bag').type.kinds, ['object']);
  assert.deepEqual(prop(exported(read, 'Panel'), 'handle').type.kinds, ['object']);
});

test("a maker whose first parameter is no plain object takes that parameter's value, never its members", async () => {
  const read = await readMakers();
  const makePaths = exported(read, 'makePaths');
  assert.equal(makePaths.makes, prop(exported(read, 'Orchard'), 'grove').type.family);
  assert.notEqual(makePaths.makes, '');
  // An array's own members (`length`, its iterator) are no params.
  assert.deepEqual(makePaths.params, []);
  assert.equal(makePaths.argument?.name, 'paths');
  assert.equal(makePaths.argument?.optional, false);
  assert.deepEqual(makePaths.argument?.type.kinds, ['array']);

  const makeLabel = exported(read, 'makeLabel');
  assert.equal(makeLabel.makes, prop(exported(read, 'Tag'), 'label').type.family);
  assert.deepEqual(makeLabel.params, []);
  assert.deepEqual(makeLabel.argument?.type.kinds, ['string']);

  // A rest parameter is optional: the call may leave it out.
  const makeScheme = exported(read, 'makeScheme');
  assert.equal(makeScheme.makes, prop(exported(read, 'Theme'), 'scheme').type.family);
  assert.deepEqual(makeScheme.params, []);
  assert.equal(makeScheme.argument?.optional, true);

  // A plain object's members are the params, and no argument is passed whole.
  assert.equal(exported(read, 'makeBag').argument, null);
  assert.equal(exported(read, 'makeHandle').argument, null);
  assert.equal(exported(read, 'Orchard').argument, null);
});

test('a type that no plain function fits is no callable: an exotic component reads as other', async () => {
  const holder = exported(await readShapes(), 'Holder');
  // A forward-ref and a memo component need a `$$typeof`; React makes them, an example cannot write one.
  assert.deepEqual(prop(holder, 'slot').type.kinds, ['other']);
  assert.deepEqual(prop(holder, 'memoSlot').type.kinds, ['other']);
  // A plain function type stays callable, whatever its parameters.
  assert.deepEqual(prop(holder, 'onPick').type.kinds, ['callable']);
  assert.deepEqual(prop(holder, 'onRead').type.kinds, ['callable']);
});

test("a type takes an element when React's element is assignable to it and it is not unknown", async () => {
  const taker = exported(await readShapes(), 'Taker');
  const takes = (name: string) => prop(taker, name).type.takesElement;
  // An element beside a render function, a node, an element alone.
  assert.equal(takes('beside'), true);
  assert.equal(takes('node'), true);
  assert.equal(takes('element'), true);
  // A string beside a function that returns an element, a loose type, a string.
  assert.equal(takes('textOrFn'), false);
  assert.equal(takes('loose'), false);
  assert.equal(takes('text'), false);
});

test("a type takes a tag when a string tag is assignable to it: React's element type does, a component type does not", async () => {
  const taker = exported(await readShapes(), 'TagTaker');
  assert.equal(prop(taker, 'tagged').type.elementType, true);
  assert.equal(prop(taker, 'tagged').type.takesTag, true);
  assert.equal(prop(taker, 'made').type.elementType, true);
  assert.equal(prop(taker, 'made').type.takesTag, false);
});

test("a provider's optional object prop lists the same-module values that fit it, in export order", async () => {
  const read = await readShapes();
  // A partial alias and a mapped deep partial, each fed by full values of the module.
  assert.deepEqual(prop(exported(read, 'SkinProvider'), 'skin').fits, ['lightSkin', 'darkSkin']);
  assert.deepEqual(prop(exported(read, 'LookProvider'), 'look').fits, ['baseLook']);
});

test('a value with no property in common, a function and a component not named for a provider fit nothing', async () => {
  const read = await readShapes();
  const fits = prop(exported(read, 'SkinProvider'), 'skin').fits ?? [];
  assert.equal(fits.includes('skinNote'), false);
  assert.equal(fits.includes('makeSkin'), false);
  assert.equal(prop(exported(read, 'SkinPanel'), 'skin').fits, undefined);
  // A prop that is no object type of a name takes none.
  assert.equal(prop(exported(read, 'SkinProvider'), 'children').fits, undefined);
});

test('a prop typed by a numeric or a string enum says it is an enum; a loose or literal type does not', async () => {
  const read = await readShapes();
  const gauge = exported(read, 'Gauge');
  assert.equal(prop(gauge, 'level').type.enumeration, true);
  assert.equal(prop(gauge, 'kind').type.enumeration, true);
  // Still unknown: the kit lists no value for it.
  assert.equal(prop(gauge, 'level').type.unknown, true);
  const chip = exported(read, 'Chip');
  assert.equal(prop(chip, 'value').type.enumeration, false);
  assert.equal(prop(chip, 'variant').type.enumeration, false);
});

test('a function whose first parameter is an array or a primitive is no component, one of props or `unknown` is', async () => {
  const read = await readShapes();
  for (const name of ['Tally', 'Shout']) {
    assert.equal(exported(read, name).component, false, name);
    assert.equal(exported(read, name).callable, true, name);
  }
  assert.equal(exported(read, 'Beacon').component, true);
  assert.equal(exported(read, 'Whisper').component, true);
});

test("a maker's required parameters after the first are its rest, each with its kind", async () => {
  const read = await readMakers();
  // A first parameter that is a plain value: the second is the rest; the optional third is left out.
  const makeLatch = exported(read, 'makeLatch');
  assert.equal(makeLatch.argument?.name, 'label');
  assert.deepEqual(
    makeLatch.rest.map((item) => [item.name, item.type.kinds]),
    [['on', ['boolean']]],
  );
  // A first parameter that is an object of params: the second still follows.
  const makeGrid = exported(read, 'makeGrid');
  assert.deepEqual(
    makeGrid.params.map((item) => item.name),
    ['rows'],
  );
  assert.deepEqual(
    makeGrid.rest.map((item) => [item.name, item.type.kinds]),
    [['size', ['number']]],
  );
  // One parameter only: no rest.
  assert.deepEqual(exported(read, 'makeBag').rest, []);
  assert.deepEqual(exported(read, 'Box').rest, []);
});

test('a function whose return has no family makes nothing and has no params', async () => {
  const read = await readNpm();
  // A string's apparent members are no params: a function that makes nothing has none.
  for (const name of ['formatPrice', 'useTheme', 'Button']) {
    assert.equal(exported(read, name).makes, '', name);
    assert.deepEqual(exported(read, name).params, [], name);
    assert.equal(exported(read, name).argument, null, name);
  }
});
