// The tidy rounds: an example kept inside a component of another family gives way to a plainer
// place, and nothing else is drawn. Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../../src/compile/domain/described.ts';
import { putFirst, tidyRound } from '../../../../../src/compile/domain/front/react/trial/tidy.ts';
import type {
  Drawing,
  Trial,
  Tried,
} from '../../../../../src/compile/domain/front/react/trial/trial.ts';
import { chosenExamples } from '../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import { CLEAN, drawing, drawn, ex, NO_MARKS, THREW, unit } from '../../../fixtures/react-trial.ts';

const NOTHING = new Set<string>();

const flags = (...names: string[]) => names.map((name) => ({ name, type: 'boolean' as const }));

/** A variant of `name` that landed, in `chain`; `over` changes its drawing. */
const drew = (
  name: string,
  code: string,
  chain: string[] = [],
  over: Partial<Drawing> = {},
): Tried => ({
  example: ex(code, [...chain, name]),
  chain,
  drawing: drawing({ shown: true, clean: true, classed: [name], ...over }),
});

/** The plain example of `name`, which drew and provides `contexts`. */
const plain = (name: string, contexts: number[] = []): [string, Tried[]] => [
  name,
  [drew(name, `<${name}>${name}</${name}>`, [], { provides: { [name]: contexts } })],
];

/** `name` alone, which showed nothing and missed context 1, then the example it kept in `chain`. */
const missing = (name: string, code: string, chain: string[]): [string, Tried[]] => [
  name,
  [
    {
      example: ex(`<${name} />`, [name]),
      chain: [],
      drawing: drawing({
        shown: true,
        clean: true,
        tags: NO_MARKS,
        rendered: { [name]: '' },
        misses: { [name]: [1] },
      }),
    },
    drew(name, code, chain),
  ],
];

/** The tidy rounds as `trialKit` plays them; only a variant whose code is among `draws` draws. */
function tidied(kit: DescribedComponent[], start: [string, Tried[]][], draws: string[]) {
  let trial: Trial = new Map(start);
  const rounds: Map<string, string[]>[] = [];
  for (let pass = 0; pass < 3; pass++) {
    const round = tidyRound(kit, trial, NOTHING);
    if (round.size === 0) break;
    rounds.push(new Map([...round].map(([name, all]) => [name, all.map((v) => v.example.code)])));
    trial = drawn(trial, round, (_, { example }) => (draws.includes(example.code) ? CLEAN : THREW));
    putFirst(trial, round);
  }
  return { rounds, kept: chosenExamples(kit, trial, NOTHING) };
}

const DIALOG_CODE = '<Dialog onClose={() => {}} />';
const DIALOG = unit('Dialog', {
  props: [...flags('open'), { name: 'onClose', type: 'callback', required: true }],
  opening: '<Dialog onClose={() => {}}>',
  example: ex(DIALOG_CODE, ['Dialog']),
  alone: ex(DIALOG_CODE, ['Dialog']),
  bare: ex(DIALOG_CODE, ['Dialog']),
});
const PICKER = unit('Picker', { props: flags('multiple', 'invalid', 'demoMode') });
const OPEN_DIALOG = '<Dialog open onClose={() => {}} />';

test('a component another family opened stands alone in the one state that draws it, and its part in it (Dialog, DialogPanel)', () => {
  const panel = '<Dialog open onClose={() => {}}><DialogPanel /></Dialog>';
  const { kept } = tidied(
    [PICKER, DIALOG, unit('DialogPanel')],
    [
      plain('Picker', [1, 2, 3]),
      missing('Dialog', `<Picker>${DIALOG_CODE}</Picker>`, ['Picker']),
      missing(
        'DialogPanel',
        '<Picker><Dialog onClose={() => {}}><DialogPanel /></Dialog></Picker>',
        ['Picker', 'Dialog'],
      ),
    ],
    [OPEN_DIALOG, panel],
  );
  assert.deepEqual(kept.get('Dialog'), ex(OPEN_DIALOG, ['Dialog']));
  assert.deepEqual(kept.get('DialogPanel'), ex(panel, ['Dialog', 'DialogPanel']));
});

test('the button a component holds stays in it (Fade)', () => {
  const held = '<button type="button">Fade</button></Fade>';
  const { kept } = tidied(
    [PICKER, unit('Fade', { props: flags('show') })],
    [
      plain('Picker', [1, 2, 3]),
      missing('Fade', `<Picker multiple invalid demoMode><Fade>${held}</Picker>`, ['Picker']),
    ],
    [`<Fade show>${held}`],
  );
  assert.deepEqual(kept.get('Fade'), ex(`<Fade show>${held}`, ['Fade']));
});

test('a part goes back into its own parent, in one state of that parent (SheetContent)', () => {
  const held = '<SheetContent>Sheet content</SheetContent>';
  const { kept } = tidied(
    [DIALOG, unit('Sheet', { props: flags('open') }), unit('SheetContent')],
    [
      plain('Dialog', [1]),
      plain('Sheet'),
      missing('SheetContent', `<Dialog open defaultOpen modal>${held}</Dialog>`, ['Dialog']),
    ],
    [`<Sheet open>${held}</Sheet>`],
  );
  assert.deepEqual(
    kept.get('SheetContent'),
    ex(`<Sheet open>${held}</Sheet>`, ['Sheet', 'SheetContent']),
  );
});

test('of the holders that give the missed context the one that provides the fewest is taken, and then nothing plainer is left to ask (Label)', () => {
  const { rounds, kept } = tidied(
    [PICKER, unit('Field'), unit('Label')],
    [
      plain('Picker', [1, 2, 3]),
      plain('Field', [1]),
      missing('Label', '<Picker><Label /></Picker>', ['Picker']),
    ],
    ['<Field><Label /></Field>'],
  );
  assert.deepEqual(rounds, [new Map([['Label', ['<Field><Label /></Field>']]])]);
  assert.deepEqual(kept.get('Label'), ex('<Field><Label /></Field>', ['Field', 'Label']));
});

/** The holders of the order tests: a part that gives one context, a root that gives two, one that gives four. */
const HOLDERS = [PICKER, unit('Field'), unit('Menu'), unit('MenuSection')];
const HOLDERS_DREW = [
  plain('Picker', [1, 2, 3, 4]),
  plain('Field', [1, 2]),
  plain('Menu'),
  plain('MenuSection', [1]),
];

test('a root that gives the missed context goes before a part of another family that provides fewer (Label)', () => {
  const field = '<Field><Label /></Field>';
  const { rounds, kept } = tidied(
    [...HOLDERS, unit('Label')],
    [...HOLDERS_DREW, missing('Label', '<Picker><Label /></Picker>', ['Picker'])],
    [field, '<MenuSection><Label /></MenuSection>'],
  );
  assert.deepEqual(rounds, [new Map([['Label', [field]]])]);
  assert.deepEqual(kept.get('Label'), ex(field, ['Field', 'Label']));
});

test('a component of its own family that gives the missed context goes before the others that provide fewer (SwitchLabel)', () => {
  const group = '<SwitchGroup><SwitchLabel /></SwitchGroup>';
  const { kept } = tidied(
    [...HOLDERS, unit('Switch'), unit('SwitchGroup'), unit('SwitchLabel')],
    [
      ...HOLDERS_DREW,
      plain('Switch'),
      plain('SwitchGroup', [1, 2, 3]),
      missing('SwitchLabel', '<Picker><SwitchLabel /></Picker>', ['Picker']),
    ],
    [group, '<Field><SwitchLabel /></Field>', '<MenuSection><SwitchLabel /></MenuSection>'],
  );
  assert.deepEqual(kept.get('SwitchLabel'), ex(group, ['SwitchGroup', 'SwitchLabel']));
});

test('one kept in a root is not moved into a part of another family (Description)', () => {
  const { rounds } = tidied(
    [...HOLDERS, unit('Description')],
    [...HOLDERS_DREW, missing('Description', '<Field><Description /></Field>', ['Field'])],
    ['<MenuSection><Description /></MenuSection>'],
  );
  assert.deepEqual(rounds, []);
});

for (const parent of ['ToneSlider', 'ToneSliderRoot']) {
  test(`a part kept in its own family inside a stranger is tried only in its family (ToneSliderOutput, its name parent ${parent})`, () => {
    const code =
      '<PickerRoot><ToneSliderRoot channel="alpha"><ToneSliderOutput /></ToneSliderRoot></PickerRoot>';
    const chain = ['PickerRoot', 'ToneSliderRoot'];
    const names = [...new Set(['PickerRoot', 'SliderRoot', 'ToneSliderRoot', parent])];
    const { rounds, kept } = tidied(
      [...names, 'ToneSliderOutput'].map((name) => unit(name)),
      [...names.map((name) => plain(name, [1])), missing('ToneSliderOutput', code, chain)],
      ['<SliderRoot><ToneSliderOutput /></SliderRoot>'],
    );
    const own = [...new Set([parent, 'ToneSliderRoot'])];
    assert.deepEqual(rounds, [
      new Map([['ToneSliderOutput', own.map((name) => `<${name}><ToneSliderOutput /></${name}>`)]]),
    ]);
    assert.deepEqual(kept.get('ToneSliderOutput'), ex(code, [...chain, 'ToneSliderOutput']));
  });
}

test('a part is tried in its name parent before it is tried alone (DrawerBackdrop)', () => {
  const inDrawer = '<Drawer isOpen><DrawerBackdrop /></Drawer>';
  const alone = '<DrawerBackdrop isOpen />';
  const { rounds, kept } = tidied(
    [
      PICKER,
      unit('Drawer', { props: flags('isOpen') }),
      unit('DrawerBackdrop', { props: flags('isOpen') }),
    ],
    [
      plain('Picker', [1]),
      plain('Drawer'),
      missing('DrawerBackdrop', '<Picker><DrawerBackdrop /></Picker>', ['Picker']),
    ],
    [alone, inDrawer],
  );
  assert.deepEqual(rounds, [
    new Map([['DrawerBackdrop', ['<Drawer><DrawerBackdrop /></Drawer>', inDrawer, alone]]]),
  ]);
  assert.deepEqual(kept.get('DrawerBackdrop'), ex(inDrawer, ['Drawer', 'DrawerBackdrop']));
});

/** A finished drawer, and the root made for a drawer's parts, with three flags and a required one. */
const DRAWERS = [
  unit('Drawer', { props: flags('keepMounted') }),
  unit('DrawerRoot', {
    props: [
      ...flags('unstyled', 'keepMounted', 'lockScroll'),
      { name: 'opened', type: 'boolean', required: true },
    ],
    opening: '<DrawerRoot opened={false}>',
  }),
  unit('DrawerContent'),
];
const FINISHED = '<Drawer keepMounted><DrawerContent /></Drawer>';
const THREE_FLAGS = ' unstyled keepMounted lockScroll';
const inRoot = (attrs: string): string =>
  `<DrawerRoot${attrs} opened={false}><DrawerContent /></DrawerRoot>`;

/** The tidy rounds of a drawer's content kept in its root with `attrs`. */
const inRootTidied = (attrs: string, draws: string[]) =>
  tidied(
    DRAWERS,
    [
      plain('Drawer'),
      plain('DrawerRoot', [1]),
      missing('DrawerContent', inRoot(attrs), ['DrawerRoot']),
    ],
    draws,
  );

test('a part in its root written plainly is never asked, though the finished component beside that root exists (DrawerContent)', () => {
  assert.deepEqual(inRootTidied('', [FINISHED]).rounds, []);
});

test('a part in its root with several flags gets that root with the one flag that draws it (DrawerContent)', () => {
  const one = inRoot(' keepMounted');
  const { rounds, kept } = inRootTidied(THREE_FLAGS, [FINISHED, one]);
  assert.deepEqual(rounds, [
    new Map([['DrawerContent', [inRoot(' unstyled'), one, inRoot(' lockScroll')]]]),
  ]);
  assert.deepEqual(kept.get('DrawerContent'), ex(one, ['DrawerRoot', 'DrawerContent']));
});

test('a part in its root that no single flag draws keeps its example (DrawerContent)', () => {
  const { rounds, kept } = inRootTidied(THREE_FLAGS, [FINISHED]);
  assert.equal(rounds.length, 1);
  assert.deepEqual(
    kept.get('DrawerContent'),
    ex(inRoot(THREE_FLAGS), ['DrawerRoot', 'DrawerContent']),
  );
});

test('a holder is tried plain, then with one flag at a time (FieldError)', () => {
  const held = '<FieldError><button type="button">Field error</button></FieldError>';
  const { rounds, kept } = tidied(
    [
      unit('AutoField', { props: flags('required', 'invalid', 'open') }),
      unit('TextField', { props: flags('required', 'invalid') }),
      unit('FieldError'),
    ],
    [
      plain('AutoField', [1, 2]),
      plain('TextField', [1]),
      missing('FieldError', `<AutoField required invalid open>${held}</AutoField>`, ['AutoField']),
    ],
    [`<TextField invalid>${held}</TextField>`, `<AutoField invalid>${held}</AutoField>`],
  );
  assert.equal(rounds.length, 1);
  assert.deepEqual(rounds[0]?.get('FieldError')?.slice(0, 3), [
    `<TextField>${held}</TextField>`,
    `<TextField required>${held}</TextField>`,
    `<TextField invalid>${held}</TextField>`,
  ]);
  assert.deepEqual(
    kept.get('FieldError'),
    ex(`<TextField invalid>${held}</TextField>`, ['TextField', 'FieldError']),
  );
});

test('the holder that was kept is tried again only with fewer flags than it has (Label)', () => {
  const { rounds, kept } = tidied(
    [PICKER, unit('Label')],
    [
      plain('Picker', [1]),
      missing('Label', '<Picker multiple invalid><Label /></Picker>', ['Picker']),
    ],
    ['<Picker invalid><Label /></Picker>'],
  );
  assert.deepEqual(rounds[0]?.get('Label'), [
    '<Picker><Label /></Picker>',
    '<Picker multiple><Label /></Picker>',
    '<Picker invalid><Label /></Picker>',
    '<Picker demoMode><Label /></Picker>',
  ]);
  assert.equal(rounds.length, 1);
  assert.deepEqual(
    kept.get('Label'),
    ex('<Picker invalid><Label /></Picker>', ['Picker', 'Label']),
  );
});

const PAD = unit('Pad', { props: flags('show', 'shuffle', 'loading') });
const PAD_CODE = '<Pad show shuffle loading title="title" />';

test('a component drawn with several flags on keeps the one that draws it (Pad)', () => {
  const start: [string, Tried[]][] = [['Pad', [drew('Pad', PAD_CODE)]]];
  const { rounds, kept } = tidied([PAD], start, ['<Pad show title="title" />']);
  assert.deepEqual(
    rounds.map((round) => round.get('Pad')),
    [
      [
        '<Pad show title="title" />',
        '<Pad shuffle title="title" />',
        '<Pad loading title="title" />',
      ],
    ],
  );
  assert.equal(kept.get('Pad')?.code, '<Pad show title="title" />');
});

test('a component no single flag draws keeps its example, asked once (Pad)', () => {
  const { rounds, kept } = tidied([PAD], [['Pad', [drew('Pad', PAD_CODE)]]], []);
  assert.equal(rounds.length, 1);
  assert.equal(kept.get('Pad')?.code, PAD_CODE);
});

test('an example with no holder, or in its parent, its plural or a provider, is never asked', () => {
  const kit = ['Rack', 'RackItem', 'Slots', 'Slot', 'ThemeProvider', 'Box'].map((name) =>
    unit(name, { props: flags('open') }),
  );
  const { rounds } = tidied(
    kit,
    [
      plain('Rack', [1]),
      missing('RackItem', '<Rack open><RackItem /></Rack>', ['Rack']),
      plain('Slots', [1]),
      missing('Slot', '<Slots><Slot /></Slots>', ['Slots']),
      plain('ThemeProvider', [1]),
      missing('Box', '<ThemeProvider><Box /></ThemeProvider>', ['ThemeProvider']),
    ],
    [],
  );
  assert.deepEqual(rounds, []);
});

test('an example whose holder draws only there is left to it (Box in Shade)', () => {
  const { rounds } = tidied(
    [unit('Shade'), unit('Box', { props: flags('open') })],
    [['Shade', []], missing('Box', '<Shade><Box /></Shade>', ['Shade'])],
    ['<Box open />'],
  );
  assert.deepEqual(rounds, []);
});

test('one whose better places all fail keeps its example, and is asked each code once (Dialog)', () => {
  const code = `<Picker>${DIALOG_CODE}</Picker>`;
  const { rounds, kept } = tidied(
    [PICKER, DIALOG],
    [plain('Picker', [1]), missing('Dialog', code, ['Picker'])],
    [],
  );
  assert.deepEqual(rounds, [new Map([['Dialog', [OPEN_DIALOG]]])]);
  assert.deepEqual(kept.get('Dialog'), ex(code, ['Picker', 'Dialog']));
});

test('a part follows once its holder is tidy, in the second pass (DialogBodyTitle)', () => {
  const body = '<DialogBody>Dialog body</DialogBody>';
  const title = '<DialogBody><DialogBodyTitle /></DialogBody>';
  const inDialog = (code: string): string => `<Dialog open onClose={() => {}}>${code}</Dialog>`;
  const inPicker = (code: string): string =>
    `<Picker><Dialog onClose={() => {}}>${code}</Dialog></Picker>`;
  const { rounds, kept } = tidied(
    [PICKER, DIALOG, unit('DialogBody', { props: flags('wide') }), unit('DialogBodyTitle')],
    [
      plain('Picker', [1]),
      missing('Dialog', `<Picker>${DIALOG_CODE}</Picker>`, ['Picker']),
      missing('DialogBody', inPicker(body), ['Picker', 'Dialog']),
      missing('DialogBodyTitle', inPicker(title), ['Picker', 'Dialog', 'DialogBody']),
    ],
    [OPEN_DIALOG, inDialog(body), inDialog(title)],
  );
  assert.equal(rounds[0]?.get('DialogBodyTitle')?.includes(inDialog(title)), false);
  assert.equal(rounds.length, 2);
  assert.deepEqual([...(rounds[1]?.keys() ?? [])], ['DialogBodyTitle']);
  assert.equal(rounds[1]?.get('DialogBodyTitle')?.[0], inDialog(title));
  assert.deepEqual(
    kept.get('DialogBodyTitle'),
    ex(inDialog(title), ['Dialog', 'DialogBody', 'DialogBodyTitle']),
  );
});

test('at most 40 variants of one component are drawn, and never the ones after them (Dial)', () => {
  const values = Array.from({ length: 60 }, (_, i) => `v${i}`);
  const { rounds } = tidied(
    [PICKER, unit('Dial', { props: [{ name: 'tone', type: 'enum', values }] })],
    [plain('Picker', [1]), missing('Dial', '<Picker><Dial /></Picker>', ['Picker'])],
    [],
  );
  assert.deepEqual(
    rounds.map((round) => round.get('Dial')?.length),
    [40],
  );
});
