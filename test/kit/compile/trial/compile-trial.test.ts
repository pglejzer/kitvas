// `trialKit`: the examples of a kit read from types, tried in the catalog round after round, and
// kit.json written with what drew. The browser is a fake that draws from a table of codes; the
// trial's rules are the compiler's own. The package and its components are invented.

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../src/compile/index.ts';
import type { DrawnExample } from '../../../../src/kit/ports/draw.ts';
import { asJson, kitDir, kitText, writeKitFile } from '../fixtures.ts';
import {
  describedOf,
  drawing,
  examplesOf,
  kitOf,
  npmProject,
  PACKAGE_NAME,
  type Page,
  piece,
  providerOf,
  THREW,
  trial,
} from './trial-fixtures.ts';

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
  // Round 0 draws every example; the probe draws the failing alone once with no mark; each next
  // round one own variant: the button, then the name chain.
  assert.deepEqual(
    calls.map((call) => call.keys),
    [undefined, ['FoldItem.1'], ['FoldItem.1'], ['FoldItem.1']],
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
  assert.equal(calls.length, 4);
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
  ':where(body) {',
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

test('a notice that calls its subject legacy marks it, never the replacement named after it', async () => {
  assert.deepEqual(
    await markedBy(
      [piece('Lister', 'a'), piece('Listy', 'b')],
      '<Lister>',
      'Warning: [fixture-ui: Lister] `Lister` is legacy usage, please use `Listy` instead.',
    ),
    ['Lister'],
  );
  assert.deepEqual(
    await markedBy(
      [piece('Rack', 'Rack words'), RACK_SLOT],
      '<RackSlot>',
      '`Rack.Slot` is legacy. Use `items` of `Rack`.',
    ),
    ['RackSlot'],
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

test('a page sheet is written when the page of a kept example drawn after round 0 has no font', async () => {
  const project = npmProject([FOLD_ROOT, FOLD_ITEM]);
  // Round 0 shows only FoldRoot, with a font; FoldItem draws only inside FoldRoot, with none.
  const { draw } = drawing(({ code }) => {
    if (!code.includes('<FoldItem')) return {};
    return code.includes('<FoldRoot') ? { font: false } : THREW;
  });
  const report = await trial(project, describedOf([FOLD_ROOT, FOLD_ITEM]), draw);
  assert.equal(report.base, 'system');
  assert.equal(kitText(project, 'styles/page.css'), SYSTEM_PAGE);
  assert.deepEqual(kitOf(project).runtime.styles.files, ['styles/page.css']);
});

test('a page with no font of an example the trial does not keep writes no page sheet', async () => {
  const project = npmProject([FOLD_ROOT, FOLD_ITEM]);
  // Every FoldItem example outside FoldRoot is shown with no font and not clean; inside it draws.
  const { draw } = drawing(({ code }) =>
    code.includes('<FoldItem') && !code.includes('<FoldRoot') ? { clean: false, font: false } : {},
  );
  const report = await trial(project, describedOf([FOLD_ROOT, FOLD_ITEM]), draw);
  assert.equal(report.base, 'kept');
  assert.equal(existsSync(join(kitDir(project), 'styles', 'page.css')), false);
  assert.deepEqual(kitOf(project).runtime.styles.files, []);
});

/** Card throws bare; under DropProvider the page shows and its own mark never lands; PaintProvider draws it. */
const dropOrPaint = ({ code, providers }: Page): Partial<DrawnExample> => {
  if (!code.includes('<Card') || providers.includes('PaintProvider')) return {};
  return providers.includes('DropProvider') ? { tags: {} } : THREW;
};

test('a provider that shows the page without its children never counts: the one whose mark lands is kept', async () => {
  const project = npmProject([CARD, BADGE]);
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('DropProvider'), providerOf('PaintProvider')]),
    drawing(dropOrPaint).draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, [asJson(providerOf('PaintProvider'))]);
  assert.deepEqual(report.providers, ['PaintProvider']);
});

test('a kit whose only candidate drops its children keeps no provider', async () => {
  const project = npmProject([CARD, BADGE]);
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('DropProvider')]),
    drawing(dropOrPaint).draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, []);
  assert.deepEqual(report.providers, []);
});

test('two candidates that draw alike: the first one, the bare one, is kept', async () => {
  const project = npmProject([CARD, BADGE]);
  const bound = {
    ...providerOf('ShellProvider'),
    bindings: { theme: { from: PACKAGE_NAME, name: 'plainSkin' } },
  };
  const { draw } = drawing(({ code, providers }) =>
    code.includes('<Card') && !providers.includes('ShellProvider') ? THREW : {},
  );
  await trial(project, describedOf([CARD, BADGE], [providerOf('ShellProvider'), bound]), draw);
  assert.deepEqual(kitOf(project).runtime.providers, [asJson(providerOf('ShellProvider'))]);
});

const ZONE = piece('Zone', 'Zone words');
const IDLE = piece('Idle', 'Idle words');
const ZONE_CONTEXT = 7;

/** Zone's drawing provides context 7; each of `needy` throws without a Zone page, missing `lacks`. */
const zoned = (lacks: number, needy: string[]) =>
  drawing(({ code, providers }) => {
    if (code.includes('<Zone')) return { provides: { Zone: [ZONE_CONTEXT] } };
    if (needy.some((name) => code.includes(`<${name}`)) && !providers.includes('Zone')) {
      return { ...THREW, missing: [lacks] };
    }
    return {};
  });

test('a component whose clean drawing provides a context that examples of two families miss is a page provider, whatever its name', async () => {
  const project = npmProject([CARD, BADGE, ZONE, IDLE]);
  const { calls, draw } = zoned(ZONE_CONTEXT, ['Card', 'Badge']);
  const report = await trial(
    project,
    describedOf([CARD, BADGE, ZONE, IDLE], [providerOf('Idle'), providerOf('Zone')]),
    draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, [asJson(providerOf('Zone'))]);
  assert.deepEqual(report.providers, ['Zone']);
  // Idle gives no context: it is never tried around the page.
  assert.ok(calls.every((call) => !call.providers.includes('Idle')));
});

test('a component that provides a context no failing example misses is never tried around the page', async () => {
  const project = npmProject([CARD, BADGE, ZONE]);
  const { calls, draw } = zoned(9, ['Card', 'Badge']);
  const report = await trial(project, describedOf([CARD, BADGE, ZONE], [providerOf('Zone')]), draw);
  assert.deepEqual(kitOf(project).runtime.providers, []);
  assert.deepEqual(report.providers, []);
  assert.ok(calls.every((call) => call.providers.length === 0));
});

test('a context only one family misses makes no page provider: its example keeps its own wrapper', async () => {
  const project = npmProject([CARD, BADGE, ZONE]);
  const { calls, draw } = zoned(ZONE_CONTEXT, ['Card']);
  const report = await trial(project, describedOf([CARD, BADGE, ZONE], [providerOf('Zone')]), draw);
  assert.deepEqual(kitOf(project).runtime.providers, []);
  assert.deepEqual(report.providers, []);
  assert.ok(calls.every((call) => call.providers.length === 0));
  assert.deepEqual(
    examplesOf(project, 'Card').map((each) => each.code),
    ['<Zone><Card>Card words</Card></Zone>'],
  );
});

const GROUP = piece('GroupA', 'Group words');
const LAYER = piece('LayerB', 'Layer words');
const SEALED = piece('Sealed', 'Sealed words');

/** GroupA and LayerB throw only while the page marks them; Sealed throws whatever the page does. */
const markSensitive = ({ code, unmarked }: Page): Partial<DrawnExample> => {
  if (code.includes('<Sealed')) return THREW;
  const own = ['GroupA', 'LayerB'].find((name) => code.includes(`<${name}`));
  return own !== undefined && !unmarked.includes(own) ? THREW : {};
};

test('a component whose example throws only while it carries the mark is written unmarked, its example kept; one that throws either way is not', async () => {
  const project = npmProject([GROUP, LAYER, SEALED]);
  const { calls, draw } = drawing(markSensitive);
  const report = await trial(project, describedOf([GROUP, LAYER, SEALED]), draw);
  const flagged = (name: string) => kitOf(project).components.find((one) => one.name === name);
  assert.equal(flagged('GroupA')?.unmarked, true);
  assert.equal(flagged('LayerB')?.unmarked, true);
  assert.equal(flagged('Sealed')?.unmarked, undefined);
  assert.deepEqual(
    examplesOf(project, 'GroupA').map((each) => each.code),
    ['<GroupA>Group words</GroupA>'],
  );
  assert.deepEqual(
    examplesOf(project, 'LayerB').map((each) => each.code),
    ['<LayerB>Layer words</LayerB>'],
  );
  assert.deepEqual(report.open, ['Sealed']);
  // One probe: every candidate's alone at once, with every candidate unmarked.
  const probes = calls.filter((call) => call.keys?.includes('GroupA.1'));
  const first = probes.find((call) => call.keys?.length === 3);
  assert.deepEqual([...(first?.keys ?? [])].sort(), ['GroupA.1', 'LayerB.1', 'Sealed.1']);
});

const VEIL = piece('Veil', 'Veil words');
const HUSH = piece('Hush', 'Hush words');

/** Both throw while the page marks them; unmarked, Veil's page shows its words and Hush's, a closed overlay, shows nothing. */
const blankUnmarked = ({ code, unmarked }: Page): Partial<DrawnExample> => {
  const own = ['Veil', 'Hush'].find((name) => code.includes(`<${name}`));
  if (own === undefined) return {};
  if (!unmarked.includes(own)) return THREW;
  return own === 'Hush' ? { content: false } : {};
};

test('the unmarked probe writes unmarked only where its page shows something: one that draws nothing with no mark stays marked and open', async () => {
  const project = npmProject([VEIL, HUSH]);
  const report = await trial(project, describedOf([VEIL, HUSH]), drawing(blankUnmarked).draw);
  const flagged = (name: string) => kitOf(project).components.find((one) => one.name === name);
  assert.equal(flagged('Veil')?.unmarked, true);
  assert.equal(flagged('Hush')?.unmarked, undefined);
  assert.deepEqual(
    examplesOf(project, 'Veil').map((each) => each.code),
    ['<Veil>Veil words</Veil>'],
  );
  assert.deepEqual(report.open, ['Hush']);
});

const TIP = piece('Tip', 'Tip words');
const FADE = piece('Fade', 'Fade words');

/** Tip throws alone and holding a button draws clean with no mark of it; Fade throws everywhere. */
const unlandedOrThrows = ({ code }: Page): Partial<DrawnExample> => {
  if (code.includes('<Fade')) return THREW;
  if (!code.includes('<Tip')) return {};
  return code.includes('<button') ? { tags: {} } : THREW;
};

test('a component none of whose variants landed is written with its first clean variant and named open; one with no clean variant keeps the compiled example, open', async () => {
  const project = npmProject([TIP, FADE, CARD]);
  const report = await trial(
    project,
    describedOf([TIP, FADE, CARD]),
    drawing(unlandedOrThrows).draw,
  );
  assert.deepEqual(
    examplesOf(project, 'Tip').map((each) => each.code),
    ['<Tip><button type="button">Tip</button></Tip>'],
  );
  assert.deepEqual(
    examplesOf(project, 'Fade').map((each) => each.code),
    ['<Fade>Fade words</Fade>'],
  );
  assert.deepEqual(report.open, ['Tip', 'Fade']);
  assert.equal(report.drawn, 1);
});

test('a kit whose every alone draws is written with no unmarked flag and no probe draw', async () => {
  const project = npmProject([CARD, BADGE]);
  const { calls, draw } = drawing();
  await trial(project, describedOf([CARD, BADGE]), draw);
  assert.equal(calls.length, 1);
  assert.equal(kitText(project, 'kit.json').includes('unmarked'), false);
});

test('a kit whose examples all draw with no provider keeps none and tries none', async () => {
  const project = npmProject([CARD, ZONE]);
  const { calls, draw } = drawing(({ code }) =>
    code.includes('<Zone') ? { provides: { Zone: [ZONE_CONTEXT] } } : {},
  );
  const report = await trial(
    project,
    describedOf([CARD, ZONE], [providerOf('PaintProvider'), providerOf('Zone')]),
    draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, []);
  assert.deepEqual(report.providers, []);
  assert.ok(calls.every((call) => call.providers.length === 0));
});
