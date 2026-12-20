// `trialKit`: the examples of a kit read from types, tried in the catalog round after round, and
// kit.json written with what drew. The browser is a fake that draws from a table of codes; the
// trial's rules are the compiler's own. The package and its components are invented.

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type {
  Described,
  DescribedComponent,
  DescribedProvider,
  Drawing,
} from '../../../src/compile/index.ts';
import { trialKit } from '../../../src/kit/app/compile-trial.ts';
import { describedEntry } from '../../../src/kit/domain/described/entry.ts';
import type { DrawExamples, DrawnExample } from '../../../src/kit/ports/draw.ts';
import type { Json } from '../helpers/project-kit.ts';
import {
  asJson,
  compileDeps,
  fakeCompiler,
  KIT_ID,
  kitDir,
  kitText,
  packageKitJson,
  packageProject,
  writeKitFile,
} from './fixtures.ts';

const PACKAGE_NAME = 'fixture-ui';

/** A component with words for children: its example, alone and opening; no bare form. */
function piece(name: string, words: string): DescribedComponent {
  const example = { title: 'Default', code: `<${name}>${words}</${name}>`, imports: [name] };
  return {
    name,
    import: { from: PACKAGE_NAME, name },
    description: `${name} of the test package.`,
    deprecated: false,
    host: { tags: [], role: null },
    controls: [],
    props: [],
    pairs: [],
    parts: [],
    styling: [],
    example,
    opening: `<${name}>`,
    alone: example,
    bare: null,
    open: [],
  };
}

const providerOf = (name: string): DescribedProvider => ({
  import: { from: PACKAGE_NAME, name },
  props: {},
  bindings: {},
});

const describedOf = (
  components: DescribedComponent[],
  providers: DescribedProvider[] = [],
): Described => ({
  source: { type: 'npm', package: PACKAGE_NAME, version: '1.0.0' },
  components,
  helpers: [],
  styleProps: [],
  styles: [],
  skipped: [],
  missing: [],
  providers,
});

/** A project whose npm kit holds `components` as the compile wrote them, and `providers`. */
const npmProject = (components: DescribedComponent[], providers: Json[] = []): string =>
  packageProject(
    packageKitJson({
      source: { type: 'npm', package: PACKAGE_NAME, version: '1.0.0' },
      components: components.map((one) => asJson(describedEntry(one))),
      runtime: {
        packages: [
          { name: PACKAGE_NAME, version: '1.0.0' },
          { name: 'react', version: '19.3.1' },
        ],
        entry: 'generated/kit.ts',
        styles: { files: [], generated: 'none', imports: [] },
        providers,
        clientOnly: false,
      },
    }),
  );

type RawKit = {
  components: {
    name: string;
    deprecated?: boolean;
    examples: { code: string; imports: string[] }[];
  }[];
  runtime: { providers: { import: { name: string } }[]; styles: { files: string[] } };
};

const kitOf = (project: string): RawKit => JSON.parse(kitText(project, 'kit.json')) as RawKit;

const examplesOf = (project: string, name: string) =>
  kitOf(project).components.find((one) => one.name === name)?.examples ?? [];

/** What a page holds: the example's code, the providers around it, the kit's style files. */
type Page = { code: string; providers: string[]; files: string[] };

/** A page that threw past the example's boundary. */
const THREW: Partial<Drawing> = { shown: false, clean: false };

/**
 * A browser that draws each asked example of kit.json as it stands on disk: shown, clean and with a
 * font unless `answer` says otherwise. It records the keys and the providers of each draw, and how
 * many drawing sessions were opened and closed.
 */
function drawing(answer: (page: Page) => Partial<DrawnExample> = () => ({})) {
  const calls: { keys: string[] | undefined; providers: string[] }[] = [];
  const sessions = { opened: 0, closed: 0 };
  const draw: DrawExamples = (project) => {
    sessions.opened += 1;
    return Promise.resolve({
      async draw(keys) {
        const kit = kitOf(project);
        const providers = kit.runtime.providers.map((one) => one.import.name);
        calls.push({ keys: keys === undefined ? undefined : [...keys], providers });
        const every = kit.components.flatMap((one) =>
          one.examples.map((each, index) => ({ key: `${one.name}.${index + 1}`, code: each.code })),
        );
        const asked = keys === undefined ? every : every.filter((one) => keys.includes(one.key));
        return asked.map(({ key, code }) => ({
          key,
          shown: true,
          clean: true,
          tags: {},
          font: true,
          missing: [],
          provides: {},
          inner: {},
          deprecations: [],
          ...answer({ code, providers, files: kit.runtime.styles.files }),
        }));
      },
      async close() {
        sessions.closed += 1;
      },
    });
  };
  return { calls, draw, sessions };
}

const trial = (project: string, described: Described, draw: DrawExamples) => {
  const { kits, kitWriter } = compileDeps(project, fakeCompiler());
  return trialKit({ kits, kitWriter, draw }, project, KIT_ID, described);
};

const CARD = piece('Card', 'Card words');
const BADGE = piece('Badge', 'New');
const FOLD_ROOT = piece('FoldRoot', 'Fold root');
const FOLD_ITEM = piece('FoldItem', 'Fold item');

/** FoldItem throws unless a FoldRoot holds it. */
const foldDraw = () =>
  drawing(({ code }) => (code.includes('<FoldItem') && !code.includes('<FoldRoot') ? THREW : {}));

test('no browser: kit.json stays as the compile wrote it, and the report says so', async () => {
  const project = npmProject([CARD]);
  const before = kitText(project, 'kit.json');
  const report = await trial(project, describedOf([CARD], [providerOf('PaintProvider')]), () =>
    Promise.resolve(undefined),
  );
  assert.equal(report.browser, false);
  assert.equal(kitText(project, 'kit.json'), before);
  assert.equal(existsSync(join(kitDir(project), 'styles', 'page.css')), false);
});

test('a page provider under which the failing sample draws is kept and written', async () => {
  const project = npmProject([CARD, BADGE]);
  const { calls, draw } = drawing(({ code, providers }) =>
    code.includes('<Card') && !providers.includes('PaintProvider') ? THREW : {},
  );
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('PaintProvider')]),
    draw,
  );
  assert.deepEqual(calls, [
    // Round 0: every example.
    { keys: undefined, providers: [] },
    // The candidate, judged on the first example of each failing name.
    { keys: ['Card.1'], providers: ['PaintProvider'] },
    // Every example again under the provider kept.
    { keys: undefined, providers: ['PaintProvider'] },
  ]);
  assert.deepEqual(kitOf(project).runtime.providers, [asJson(providerOf('PaintProvider'))]);
  assert.deepEqual(report.providers, ['PaintProvider']);
  assert.deepEqual(report.open, []);
});

test('a provider only its own family needs is never put around the page: its family takes it by name', async () => {
  const sheetProvider = piece('SheetProvider', 'Sheet provider');
  const sheet = piece('Sheet', 'Sheet words');
  const sheetItem = piece('SheetItem', 'Sheet item');
  const project = npmProject([sheetProvider, sheet, sheetItem]);
  const { calls, draw } = drawing(({ code, providers }) =>
    code.includes('<SheetItem') &&
    !code.includes('<SheetProvider') &&
    !providers.includes('SheetProvider')
      ? THREW
      : {},
  );
  const report = await trial(
    project,
    describedOf([sheetProvider, sheet, sheetItem], [providerOf('SheetProvider')]),
    draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, []);
  assert.deepEqual(report.providers, []);
  assert.ok(calls.every((call) => call.providers.length === 0));
  assert.deepEqual(
    examplesOf(project, 'SheetItem').map((each) => each.code),
    ['<SheetProvider><Sheet><SheetItem>Sheet item</SheetItem></Sheet></SheetProvider>'],
  );
});

test("the kit's own providers are never touched, and no provider round runs", async () => {
  const own = { import: { from: PACKAGE_NAME, name: 'ToneProvider' }, props: {}, bindings: {} };
  const project = npmProject([CARD, BADGE], [own]);
  // Card never draws, whatever wraps it.
  const { calls, draw } = drawing(({ code }) => (code.includes('<Card') ? THREW : {}));
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('PaintProvider')]),
    draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, [own]);
  assert.ok(calls.every((call) => call.providers.join() === 'ToneProvider'));
  // Nothing drew: the compiled example stays, named open.
  assert.deepEqual(
    examplesOf(project, 'Card').map((each) => each.code),
    ['<Card>Card words</Card>'],
  );
  assert.deepEqual(report.open, ['Card']);
});

test('a part that throws alone ends with its name-chain example, its imports written', async () => {
  const project = npmProject([FOLD_ROOT, FOLD_ITEM]);
  const { calls, draw } = foldDraw();
  const report = await trial(project, describedOf([FOLD_ROOT, FOLD_ITEM]), draw);
  // Round 0 draws every example; each next round one own variant: the button, then the name chain.
  assert.deepEqual(
    calls.map((call) => call.keys),
    [undefined, ['FoldItem.1'], ['FoldItem.1']],
  );
  const [item, ...more] = examplesOf(project, 'FoldItem');
  assert.equal(more.length, 0);
  assert.equal(item?.code, '<FoldRoot><FoldItem>Fold item</FoldItem></FoldRoot>');
  assert.deepEqual([...(item?.imports ?? [])].sort(), ['FoldItem', 'FoldRoot']);
  assert.deepEqual(
    examplesOf(project, 'FoldRoot').map((each) => each.code),
    ['<FoldRoot>Fold root</FoldRoot>'],
  );
  assert.deepEqual(report.open, []);
  assert.ok(kitText(project, 'generated/kit.ts').includes('FoldItem'));
});

test('one drawing session serves every round of a trial and is closed once, at its end', async () => {
  const project = npmProject([FOLD_ROOT, FOLD_ITEM]);
  const { calls, draw, sessions } = foldDraw();
  await trial(project, describedOf([FOLD_ROOT, FOLD_ITEM]), draw);
  assert.equal(calls.length, 3);
  assert.deepEqual(sessions, { opened: 1, closed: 1 });
});

test('the drawing session is closed also when a round fails to draw', async () => {
  const project = npmProject([FOLD_ROOT, FOLD_ITEM]);
  // Round 0 draws; the next round's page breaks.
  const fold = drawing(({ code }) => {
    if (fold.calls.length > 1) throw new Error('The page broke');
    return code.includes('<FoldItem') && !code.includes('<FoldRoot') ? THREW : {};
  });
  await assert.rejects(
    trial(project, describedOf([FOLD_ROOT, FOLD_ITEM]), fold.draw),
    /The page broke/,
  );
  assert.deepEqual(fold.sessions, { opened: 1, closed: 1 });
});

test('two compiles with the same drawings give the same kit.json, byte for byte', async () => {
  const project = npmProject([FOLD_ROOT, FOLD_ITEM]);
  const compiled = kitText(project, 'kit.json');
  const described = describedOf([FOLD_ROOT, FOLD_ITEM]);
  await trial(project, described, foldDraw().draw);
  const first = [kitText(project, 'kit.json'), kitText(project, 'generated/kit.ts')];
  // The next compile writes the examples from the types again before its trial.
  writeKitFile(project, 'kit.json', compiled);
  await trial(project, described, foldDraw().draw);
  assert.deepEqual([kitText(project, 'kit.json'), kitText(project, 'generated/kit.ts')], first);
});

/** The page sheet with the system's fonts (ADR 0142). */
const SYSTEM_PAGE = [
  'body {',
  '  margin: 0;',
  '  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;',
  '}',
  '',
].join('\n');

test('no font and no base: the page sheet with the system fonts is written once and listed', async () => {
  const project = npmProject([CARD]);
  // The page keeps a font only once the kit lists a page sheet.
  const { draw } = drawing(({ files }) => ({ font: files.includes('styles/page.css') }));
  const report = await trial(project, describedOf([CARD]), draw);
  assert.equal(report.base, 'system');
  assert.equal(kitText(project, 'styles/page.css'), SYSTEM_PAGE);
  assert.deepEqual(kitOf(project).runtime.styles.files, ['styles/page.css']);

  await trial(project, describedOf([CARD]), draw);
  assert.deepEqual(kitOf(project).runtime.styles.files, ['styles/page.css']);
  assert.equal(kitText(project, 'styles/page.css'), SYSTEM_PAGE);
});

test('a provider that gives the page its font alone is never kept: the page sheet is written instead', async () => {
  const project = npmProject([CARD, BADGE]);
  // Card never draws; the page keeps a font under the provider or with the page sheet.
  const { calls, draw } = drawing(({ code, providers, files }) =>
    code.includes('<Card')
      ? { ...THREW, font: false }
      : { font: providers.includes('PaintProvider') || files.includes('styles/page.css') },
  );
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('PaintProvider')]),
    draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, []);
  assert.deepEqual(report.providers, []);
  assert.equal(report.base, 'system');
  assert.deepEqual(kitOf(project).runtime.styles.files, ['styles/page.css']);
  // The candidate is judged once on the failing sample, never again for the font.
  assert.deepEqual(
    calls.filter((call) => call.providers.length > 0).map((call) => call.keys),
    [['Card.1']],
  );
});

/** A component that imports as a member of a group, its example written the way a page writes it. */
const GROUP_ITEM: DescribedComponent = {
  ...piece('GroupItem', 'Item words'),
  import: { from: PACKAGE_NAME, name: 'Group', member: 'Item' },
  example: {
    title: 'Default',
    code: '<Group.Item>Item words</Group.Item>',
    imports: ['Group'],
  },
};

/** The deprecation line a page that draws `mark` reports. */
const noticing = (mark: string, line: string) =>
  drawing(({ code }) => ({ deprecations: code.includes(mark) ? [line] : [] }));

const deprecatedOf = (project: string): string[] =>
  kitOf(project)
    .components.filter((one) => one.deprecated === true)
    .map((one) => one.name);

test('a deprecation line that names a component by its import marks it deprecated', async () => {
  const old = piece('Old', 'Old words');
  const project = npmProject([CARD, old]);
  const { draw } = noticing('<Old', 'Warning: Old is deprecated.');
  await trial(project, describedOf([CARD, old]), draw);
  assert.deepEqual(deprecatedOf(project), ['Old']);
});

test('a member part is named as name.member, in any quoting', async () => {
  const project = npmProject([CARD, GROUP_ITEM]);
  const { draw } = noticing('Group.Item', '`<Group.Item />` is deprecated');
  await trial(project, describedOf([CARD, GROUP_ITEM]), draw);
  assert.deepEqual(deprecatedOf(project), ['GroupItem']);
});

test('a notice for a member part does not mark the component that holds it', async () => {
  const group = piece('Group', 'Group words');
  const project = npmProject([group, GROUP_ITEM]);
  const { draw } = noticing('Group.Item', '`<Group.Item />` is deprecated');
  await trial(project, describedOf([group, GROUP_ITEM]), draw);
  assert.deepEqual(deprecatedOf(project), ['GroupItem']);
});

test('a notice that names one of its props is about that prop, and marks nothing', async () => {
  const menu: DescribedComponent = {
    ...piece('Menu', 'Menu words'),
    props: [{ name: 'children', type: 'node' }],
  };
  const project = npmProject([CARD, menu]);
  const { draw } = noticing('<Menu', '[fixture-ui: Menu] `children` is deprecated');
  await trial(project, describedOf([CARD, menu]), draw);
  assert.deepEqual(deprecatedOf(project), []);
});

/** Draws the notice `line` on the page whose code holds `mark`, and returns the marked names. */
async function markedBy(
  components: DescribedComponent[],
  mark: string,
  line: string,
): Promise<string[]> {
  const project = npmProject(components);
  await trial(project, describedOf(components), noticing(mark, line).draw);
  return deprecatedOf(project);
}

test('a notice marks its subject, never the replacements named after "is deprecated"', async () => {
  const tabbyRow: DescribedComponent = {
    ...piece('TabbyRow', 'Row words'),
    import: { from: PACKAGE_NAME, name: 'Tabby', member: 'Row' },
  };
  const floatBacker: DescribedComponent = {
    ...piece('FloatBacker', 'Float words'),
    import: { from: PACKAGE_NAME, name: 'Float', member: 'Backer' },
  };
  // A member part, replaced by a sum of other components.
  assert.deepEqual(
    await markedBy(
      [piece('Rack', 'a'), piece('Tabby', 'b'), tabbyRow],
      '<TabbyRow>',
      'Warning: [fixture-ui: Tabby.Row] `Tabby.Row` is deprecated. Please use `Rack.Compact + Tabby + Row` instead.',
    ),
    ['TabbyRow'],
  );
  // A name in the middle of a sentence, with the notice's own ellipsis.
  assert.deepEqual(
    await markedBy(
      [piece('Lister', 'a'), piece('Listy', 'b')],
      '<Lister>',
      'The `Lister` component is deprecated … please use `Listy` instead.',
    ),
    ['Lister'],
  );
  // A replacement that is a member part.
  assert.deepEqual(
    await markedBy(
      [piece('Backer', 'a'), floatBacker],
      '<Backer>',
      '`Backer` is deprecated. Please use `Float.Backer` instead.',
    ),
    ['Backer'],
  );
});

test('a prop named after "is deprecated" is a replacement too, so it does not clear the subject', async () => {
  const lister: DescribedComponent = {
    ...piece('Lister', 'a'),
    props: [{ name: 'size', type: 'string' }],
  };
  assert.deepEqual(
    await markedBy([lister], '<Lister>', '`Lister` is deprecated, please use `size` instead.'),
    ['Lister'],
  );
});

const RACK_SLOT: DescribedComponent = {
  ...piece('RackSlot', 'Slot words'),
  import: { from: PACKAGE_NAME, name: 'Rack', member: 'Slot' },
};
const RACK_GAP: DescribedComponent = {
  ...piece('RackGap', 'Gap words'),
  import: { from: PACKAGE_NAME, name: 'Rack', member: 'Gap' },
};

test("a member in the subject is its owner's name too, and the owner is not marked", async () => {
  assert.deepEqual(
    await markedBy(
      [piece('Rack', 'Rack words'), RACK_SLOT],
      '<RackSlot>',
      'Warning: [fixture-ui: Rack] `Rack.Slot` is deprecated. Please use `items` instead.',
    ),
    ['RackSlot'],
  );
  assert.deepEqual(
    await markedBy(
      [piece('Rack', 'Rack words'), RACK_SLOT, RACK_GAP],
      '<RackSlot>',
      '[fixture-ui: Rack] `Rack.Slot and Rack.Gap` is deprecated.',
    ),
    ['RackSlot', 'RackGap'],
  );
});

test('a variant whose page warns of another component deprecated did not draw, whatever it imports', async () => {
  const rack: DescribedComponent = {
    ...piece('Rack', 'Rack words'),
    parts: ['RackSlot'],
    bare: { title: 'Default', code: '<Rack />', imports: ['Rack'] },
  };
  const project = npmProject([rack, RACK_SLOT]);
  // Rack's children trigger the library's notice about its part; its bare form does not.
  const { draw } = drawing(({ code }) => ({
    deprecations:
      code.includes('<Rack>') || code.includes('<RackSlot>')
        ? ['Warning: [fixture-ui: Rack] `Rack.Slot` is deprecated.']
        : [],
  }));
  await trial(project, describedOf([rack, RACK_SLOT]), draw);
  assert.deepEqual(
    examplesOf(project, 'Rack').map((each) => each.code),
    ['<Rack />'],
  );
  // The part's own notice does not count against it.
  assert.deepEqual(
    examplesOf(project, 'RackSlot').map((each) => each.code),
    ['<RackSlot>Slot words</RackSlot>'],
  );
  assert.deepEqual(deprecatedOf(project), ['RackSlot']);
});

/** A parent whose whole example holds a part, and the part, whose example is that whole. */
const WHOLE = {
  title: 'Default',
  code: '<Shelf><ShelfItem>Item words</ShelfItem></Shelf>',
  imports: ['Shelf', 'ShelfItem'],
};
const SHELF: DescribedComponent = {
  ...piece('Shelf', 'Shelf words'),
  parts: ['ShelfItem'],
  example: WHOLE,
};
const SHELF_ITEM: DescribedComponent = { ...piece('ShelfItem', 'Item words'), example: WHOLE };

test('a whole that draws only with a deprecated part is no drawing for its parent, and the part keeps it', async () => {
  const project = npmProject([SHELF, SHELF_ITEM]);
  const { calls, draw } = noticing(
    '<ShelfItem',
    '`ShelfItem` is deprecated. Please use `Other` instead.',
  );
  await trial(project, describedOf([SHELF, SHELF_ITEM]), draw);
  // Round 0 draws both wholes; the next round tries Shelf's first own variant, never ShelfItem's.
  assert.equal(calls[0]?.keys, undefined);
  assert.deepEqual(calls[1]?.keys, ['Shelf.1']);
  assert.deepEqual(
    examplesOf(project, 'Shelf').map((each) => each.code),
    ['<Shelf>Shelf words</Shelf>'],
  );
  // The part's own notice does not count against it.
  assert.deepEqual(
    examplesOf(project, 'ShelfItem').map((each) => each.code),
    [WHOLE.code],
  );
  assert.deepEqual(deprecatedOf(project), ['ShelfItem']);
});

test('a name that only holds the import name inside a longer word is not named', async () => {
  const old = piece('Old', 'Old words');
  const project = npmProject([CARD, old]);
  const { draw } = noticing('<Card', 'Warning: OldFashioned is deprecated.');
  await trial(project, describedOf([CARD, old]), draw);
  assert.deepEqual(deprecatedOf(project), []);
});

test('one shown example whose page has no font is enough for the page sheet, as verify reads it', async () => {
  const project = npmProject([CARD, BADGE]);
  // Card's page has a font of its own; Badge's keeps one only once the kit lists a page sheet.
  const { draw } = drawing(({ code, files }) => ({
    font: code.includes('<Card') || files.includes('styles/page.css'),
  }));
  const report = await trial(project, describedOf([CARD, BADGE]), draw);
  assert.equal(report.base, 'system');
  assert.equal(kitText(project, 'styles/page.css'), SYSTEM_PAGE);
  assert.deepEqual(kitOf(project).runtime.styles.files, ['styles/page.css']);
});
