// The trial's later variants: what a component that has not drawn is tried as once its first own
// variants failed. Every name is invented; each rule is held by two shapes.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../../../src/compile/domain/described.ts';
import { describeReact } from '../../../../../../src/compile/domain/front/react/describe.ts';
import {
  withButton as buttonOf,
  withAttrs,
  withFlags,
  withSamples,
  withStrings,
} from '../../../../../../src/compile/domain/front/react/trial/variants.ts';
import { chosenExamples } from '../../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import {
  COLOR_SAMPLE,
  SRC_SAMPLE,
} from '../../../../../../src/compile/domain/front/react/values.ts';
import { inWords } from '../../../../../../src/compile/domain/front/react/words.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../../../fixtures/react-facts.ts';
import {
  CLEAN,
  type Draw,
  drawing,
  ex,
  THREW,
  triedOf,
  unit,
  untilDone,
  withButton,
} from '../../../../fixtures/react-trial.ts';

const codesOf = (variants: { example: { code: string } }[]): string[] =>
  variants.map((variant) => variant.example.code);

// Children that take an element beside a render function: the component holds an element.

const EITHER = typeFacts({
  takesElement: true,
  kinds: ['boolean', 'number', 'string', 'object', 'callable'],
});

/** Components described from exports whose `children` take an element or a render function. */
const either = (names: string[]) =>
  describeReact(
    readOf(
      names.map((name) =>
        exported(name, {
          doc: `The ${name}.`,
          signatures: [[prop('children', { type: EITHER })]],
        }),
      ),
    ),
    NPM_SOURCE,
  ).components;

test('nextRound: a part whose name parent takes an element or a render function is tried inside it', () => {
  const kit = either(['Frame', 'FrameLeg']);
  // Frame draws providing 5; the leg throws missing 5 unless Frame holds it. The outer mark covers
  // the leg's, so its drawing gives no tag for the leg: the class probe shows its id as a class.
  const draw: Draw = (name, variant) =>
    name === 'Frame'
      ? drawing({ shown: true, clean: true, provides: { Frame: [5] } })
      : variant.chain.includes('Frame')
        ? drawing({ shown: true, clean: true, tags: { Frame: 'div' }, classed: ['FrameLeg'] })
        : drawing({ missing: [5] });
  assert.deepEqual(
    triedOf(kit, draw, 'FrameLeg').find((variant) => variant.chain.includes('Frame')),
    {
      example: ex('<Frame><FrameLeg>Frame leg</FrameLeg></Frame>', ['Frame', 'FrameLeg']),
      chain: ['Frame'],
    },
  );
  assert.equal(
    chosenExamples(kit, untilDone(kit, draw), new Set()).get('FrameLeg')?.code,
    '<Frame><FrameLeg>Frame leg</FrameLeg></Frame>',
  );
});

test('nextRound: a component that missed a context is tried inside its provider, which takes an element or a render function, names shared or not', () => {
  const kit = either(['Field', 'Label']);
  const draw: Draw = (name, variant) =>
    name === 'Field'
      ? drawing({ shown: true, clean: true, provides: { Field: [2] } })
      : variant.chain.includes('Field')
        ? CLEAN
        : drawing({ missing: [2] });
  const held = '<Field><Label>Label</Label></Field>';
  assert.ok(codesOf(triedOf(kit, draw, 'Label')).includes(held));
  assert.equal(chosenExamples(kit, untilDone(kit, draw), new Set()).get('Label')?.code, held);
});

test('nextRound: a component taking an element or a render function that threw is tried holding a button', () => {
  const label = prop('label', { optional: false, type: typeFacts({ kinds: ['string'] }) });
  const toggle = exported('Toggle', {
    doc: 'The Toggle.',
    signatures: [[label, prop('children', { type: EITHER })]],
  });
  const kit = [...either(['Menu']), ...describeReact(readOf([toggle]), NPM_SOURCE).components];
  const firstTwo = (name: string) => triedOf(kit, () => THREW, name).slice(0, 2);
  assert.deepEqual(firstTwo('Menu'), [
    { example: ex('<Menu />', ['Menu']), chain: [] },
    { example: ex(withButton('Menu'), ['Menu']), chain: [] },
  ]);
  assert.deepEqual(firstTwo('Toggle'), [
    { example: ex('<Toggle label="label" />', ['Toggle']), chain: [] },
    { example: ex(withButton('Toggle', '<Toggle label="label">'), ['Toggle']), chain: [] },
  ]);
});

// An element that fetches a file draws clean only with a file named.

test('nextRound: a component whose drawn tag fetches a file is tried, once phase one is done, with the sample source', () => {
  const photo = ex('<Photo />', ['Photo']);
  const thumb = ex('<Thumb fit="cover" />', ['Thumb']);
  const kit = [
    unit('Photo', { opening: null, example: photo, alone: photo, bare: null }),
    unit('Thumb', { opening: null, example: thumb, alone: thumb, bare: null }),
    unit('Box'),
  ];
  // Each shows with an error; the mark lands on an img, or on a div for Box.
  const draw: Draw = (name, variant) =>
    variant.example.code.includes(' src=')
      ? CLEAN
      : drawing({ shown: true, tags: { [name]: name === 'Box' ? 'div' : 'img' } });
  assert.deepEqual(triedOf(kit, draw, 'Photo'), [
    { example: ex(`<Photo src="${SRC_SAMPLE}" />`, ['Photo']), chain: [] },
  ]);
  assert.deepEqual(triedOf(kit, draw, 'Thumb'), [
    { example: ex(`<Thumb src="${SRC_SAMPLE}" fit="cover" />`, ['Thumb']), chain: [] },
  ]);
  for (const code of codesOf(triedOf(kit, draw, 'Box'))) assert.ok(!code.includes(' src='), code);
  assert.equal(
    chosenExamples(kit, untilDone(kit, draw), new Set()).get('Photo')?.code,
    `<Photo src="${SRC_SAMPLE}" />`,
  );
});

// A holder that failed, whose shown drawing provides a context: tried holding each reader of it.

test('nextRound: a holder whose shown drawing provides a context is tried holding the component that read it with no provider', () => {
  const kit = [unit('Rows'), unit('Row')];
  const whole = '<Rows><Row>Row</Row></Rows>';
  const draw: Draw = (name, variant) => {
    if (name === 'Row') return drawing({ shown: true, clean: true, missing: [7] });
    if (variant.example.code === whole) return CLEAN;
    return variant.example.code === '<Rows />'
      ? drawing({ shown: true, provides: { Rows: [7] } })
      : THREW;
  };
  assert.deepEqual(
    triedOf(kit, draw, 'Rows').find((variant) => variant.example.code.includes('<Row>')),
    { example: ex(whole, ['Rows', 'Row']), chain: [] },
  );
  assert.equal(chosenExamples(kit, untilDone(kit, draw), new Set()).get('Rows')?.code, whole);
});

test('nextRound: a holder is tried holding only the readers of the context it provides, and none when it never showed', () => {
  const kit = [unit('Deck'), unit('Card'), unit('Other')];
  const reader: Draw = (name) =>
    drawing({ shown: true, clean: true, missing: name === 'Card' ? [3] : [9] });
  const showed: Draw = (name, variant) =>
    name !== 'Deck'
      ? reader(name, variant)
      : variant.example.code === '<Deck />'
        ? drawing({ shown: true, provides: { Deck: [3] } })
        : THREW;
  const codes = codesOf(triedOf(kit, showed, 'Deck'));
  assert.ok(codes.includes('<Deck><Card>Card</Card></Deck>'), codes.join('\n'));
  for (const code of codes) assert.ok(!code.includes('<Other'), code);

  const never: Draw = (name, variant) => (name === 'Deck' ? THREW : reader(name, variant));
  for (const code of codesOf(triedOf(kit, never, 'Deck'))) {
    assert.ok(!code.includes('<Card'), code);
  }
});

test('nextRound: a holder is not tried holding a component whose wrapper alone read the context', () => {
  const kit = [unit('Deck'), unit('Card')];
  const draw: Draw = (name, variant) =>
    name === 'Card'
      ? drawing({ shown: true, clean: true, missing: [3], misses: { Frame: [3] } })
      : variant.example.code === '<Deck />'
        ? drawing({ shown: true, provides: { Deck: [3] } })
        : THREW;
  for (const code of codesOf(triedOf(kit, draw, 'Deck'))) assert.ok(!code.includes('<Card'), code);
});

// The last resort: optional flags on, required numbers 1, required strings the sample.

test('nextRound: after the strings, every optional flag on, then required numbers 1, then required strings the sample too, each alone and in the name chain', () => {
  const alone = ex('<MenuItem tone="tone" size={0}>Menu item</MenuItem>', ['MenuItem']);
  const item = unit('MenuItem', {
    props: [
      { name: 'tone', type: 'string', required: true },
      { name: 'size', type: 'number', required: true },
      { name: 'open', type: 'boolean' },
    ],
    opening: '<MenuItem tone="tone" size={0}>',
    example: alone,
    alone,
    bare: ex('<MenuItem tone="tone" size={0} />', ['MenuItem']),
  });
  const kit = [unit('Menu'), item];
  const inMenu = (code: string) => ({
    example: ex(`<Menu>${code}</Menu>`, ['Menu', 'MenuItem']),
    chain: ['Menu'],
  });
  const button = withButton('MenuItem', '<MenuItem tone="tone" size={0}>');
  const flags = '<MenuItem open tone="tone" size={0}>Menu item</MenuItem>';
  const worded = '<MenuItem tone="tone" size={1}>Menu item</MenuItem>';
  const samples = `<MenuItem tone="${SRC_SAMPLE}" size={1}>Menu item</MenuItem>`;
  const colours = `<MenuItem tone="${COLOR_SAMPLE}" size={1}>Menu item</MenuItem>`;
  const required = `<MenuItem tone="${COLOR_SAMPLE}" size={0}>Menu item</MenuItem>`;
  const flaggedButton = withButton('MenuItem', '<MenuItem open tone="tone" size={0}>');
  assert.deepEqual(
    triedOf(kit, () => THREW, 'MenuItem'),
    [
      { example: ex('<MenuItem tone="tone" size={0} />', ['MenuItem']), chain: [] },
      { example: ex(button, ['MenuItem']), chain: [] },
      inMenu(alone.code),
      inMenu(button),
      { example: ex(flags, ['MenuItem']), chain: [] },
      inMenu(flags),
      { example: ex(worded, ['MenuItem']), chain: [] },
      inMenu(worded),
      { example: ex(samples, ['MenuItem']), chain: [] },
      inMenu(samples),
      // Then, together: the samples with the required string a colour, that colour alone in the name
      // chain, and its button with its flags on, alone and in the name chain.
      { example: ex(colours, ['MenuItem']), chain: [] },
      inMenu(colours),
      inMenu(required),
      { example: ex(flaggedButton, ['MenuItem']), chain: [] },
      inMenu(flaggedButton),
    ],
  );
});

test('nextRound: a sample the package refuses is changed last: a required number and string, or a number alone', () => {
  const pager = ex('<Pager page={0} label="label">Pager</Pager>', ['Pager']);
  const meter = ex('<Meter max={0} />', ['Meter']);
  const kit = [
    unit('Pager', {
      props: [
        { name: 'page', type: 'number', required: true },
        { name: 'label', type: 'string', required: true },
        { name: 'step', type: 'number' },
      ],
      opening: '<Pager page={0} label="label">',
      example: pager,
      alone: pager,
      bare: ex('<Pager page={0} label="label" />', ['Pager']),
    }),
    unit('Meter', {
      props: [{ name: 'max', type: 'number', required: true }],
      opening: null,
      example: meter,
      alone: meter,
      bare: null,
    }),
  ];
  // The optional number is 1 too, written first.
  const sampled = `<Pager step={1} page={1} label="${SRC_SAMPLE}">Pager</Pager>`;
  const draw: Draw = (_name, variant) =>
    variant.example.code === sampled || variant.example.code === '<Meter max={1} />'
      ? CLEAN
      : THREW;
  assert.deepEqual(triedOf(kit, draw, 'Pager').at(-1), {
    example: ex(sampled, ['Pager']),
    chain: [],
  });
  assert.deepEqual(triedOf(kit, draw, 'Meter'), [
    { example: ex('<Meter max={1} />', ['Meter']), chain: [] },
  ]);
  const chosen = chosenExamples(kit, untilDone(kit, draw), new Set());
  assert.equal(chosen.get('Pager')?.code, sampled);
  assert.equal(chosen.get('Meter')?.code, '<Meter max={1} />');
});

test('nextRound: a wrapper that drew only with its flags on holds a component that missed its context with the same flags', () => {
  const opening = '<Dialog onClose={() => {}}>';
  const alone = ex(`${opening}Dialog</Dialog>`, ['Dialog']);
  const kit = [
    unit('Dialog', {
      props: [{ name: 'open', type: 'boolean' }],
      opening,
      example: alone,
      alone,
      bare: ex('<Dialog onClose={() => {}} />', ['Dialog']),
    }),
    unit('Body'),
  ];
  const on = '<Dialog open onClose={() => {}}>';
  const draw: Draw = (name, variant) => {
    const opened = variant.example.code.startsWith(on);
    if (name === 'Dialog') {
      return opened ? drawing({ shown: true, clean: true, provides: { Dialog: [1] } }) : THREW;
    }
    return opened ? CLEAN : drawing({ missing: [1] });
  };
  assert.deepEqual(triedOf(kit, draw, 'Dialog'), [
    { example: ex('<Dialog onClose={() => {}} />', ['Dialog']), chain: [] },
    { example: ex(withButton('Dialog', opening), ['Dialog']), chain: [] },
    { example: ex(`${on}Dialog</Dialog>`, ['Dialog']), chain: [] },
  ]);
  assert.equal(
    chosenExamples(kit, untilDone(kit, draw), new Set()).get('Body')?.code,
    `${on}<Body>Body</Body></Dialog>`,
  );
});

test('nextRound: a name parent that drew only with its flags on holds its part with them, a required flag kept as it is', () => {
  const alone = ex('<Fade lazy={false}>Fade</Fade>', ['Fade']);
  const kit = [
    unit('Fade', {
      props: [
        { name: 'show', type: 'boolean' },
        { name: 'appear', type: 'boolean' },
        { name: 'lazy', type: 'boolean', required: true },
        { name: 'label', type: 'string' },
      ],
      opening: '<Fade lazy={false}>',
      example: alone,
      alone,
      bare: ex('<Fade lazy={false} />', ['Fade']),
    }),
    unit('FadeChild'),
  ];
  const on = '<Fade show appear lazy={false}>';
  const draw: Draw = (name, variant) => {
    const opened = variant.example.code.startsWith(on);
    if (name === 'Fade') {
      return opened ? drawing({ shown: true, clean: true, provides: { Fade: [2] } }) : THREW;
    }
    return opened ? CLEAN : drawing({ missing: [2] });
  };
  assert.deepEqual(triedOf(kit, draw, 'Fade').at(-1), {
    example: ex(`${on}Fade</Fade>`, ['Fade']),
    chain: [],
  });
  assert.equal(
    chosenExamples(kit, untilDone(kit, draw), new Set()).get('FadeChild')?.code,
    `${on}<FadeChild>Fade child</FadeChild></Fade>`,
  );
});

// A family's last wrapper that is a table section holds the rows HTML puts between.

/** Every component shows with an error, its mark on its own tag. */
const warnedBy =
  (tags: Record<string, string>): Draw =>
  (name) =>
    drawing({ shown: true, tags: { [name]: tags[name] ?? '' } });

test('nextRound: a cell whose name parent is a table section stands in a row inside it, the other section notwithstanding', () => {
  const grid = [
    unit('Grid'),
    unit('GridHead'),
    unit('GridBody'),
    unit('GridRow'),
    unit('GridHeadCell'),
  ];
  const gridTags = {
    Grid: 'table',
    GridHead: 'thead',
    GridBody: 'tbody',
    GridRow: 'tr',
    GridHeadCell: 'th',
  };
  assert.ok(
    triedOf(grid, warnedBy(gridTags), 'GridHeadCell').some(
      (variant) =>
        variant.chain.join() === 'Grid,GridHead,GridRow' &&
        variant.example.code ===
          '<Grid><GridHead><GridRow><GridHeadCell>Grid head cell</GridHeadCell></GridRow></GridHead></Grid>',
    ),
  );

  const deck = [
    unit('Deck'),
    unit('DeckBody'),
    unit('DeckFoot'),
    unit('DeckLine'),
    unit('DeckFootCell'),
  ];
  const deckTags = {
    Deck: 'table',
    DeckBody: 'tbody',
    DeckFoot: 'tfoot',
    DeckLine: 'tr',
    DeckFootCell: 'td',
  };
  assert.ok(
    triedOf(deck, warnedBy(deckTags), 'DeckFootCell').some(
      (variant) => variant.chain.join() === 'Deck,DeckFoot,DeckLine',
    ),
  );
});

test('nextRound: a name parent whose tag holds no table part keeps the name chain as it is', () => {
  const kit = [unit('Note'), unit('NoteCell')];
  const tried = triedOf(kit, warnedBy({ Note: 'div', NoteCell: 'td' }), 'NoteCell');
  assert.ok(
    tried.some(
      (variant) =>
        variant.chain.join() === 'Note' &&
        variant.example.code === '<Note><NoteCell>Note cell</NoteCell></Note>',
    ),
  );
});

// A component that failed alone is tried around the chosen example of each name child.

test("nextRound: a parent that failed is tried around its name child's chosen example", () => {
  const kit = [unit('Stack'), unit('StackItem')];
  const whole = '<Stack><StackItem>Stack item</StackItem></Stack>';
  const draw: Draw = (name, variant) =>
    name === 'StackItem' || variant.example.code === whole ? CLEAN : THREW;
  assert.deepEqual(triedOf(kit, draw, 'Stack').at(-1), {
    example: ex(whole, ['Stack', 'StackItem']),
    chain: [],
  });
  assert.equal(chosenExamples(kit, untilDone(kit, draw), new Set()).get('Stack')?.code, whole);
});

test("nextRound: a name child's chosen chain is kept inside the parent, and a chain that already holds the parent gives none", () => {
  const kit = [unit('Outer'), unit('OuterLeaf'), unit('Mid')];
  const whole = '<Outer><Mid><OuterLeaf>Outer leaf</OuterLeaf></Mid></Outer>';
  const draw: Draw = (name, variant) => {
    const { code } = variant.example;
    if (name === 'Mid') return drawing({ shown: true, clean: true, provides: { Mid: [4] } });
    if (name === 'OuterLeaf') return code.startsWith('<Mid>') ? CLEAN : drawing({ missing: [4] });
    return code === whole ? CLEAN : THREW;
  };
  assert.deepEqual(
    triedOf(kit, draw, 'Outer').find((variant) => variant.example.code === whole),
    { example: ex(whole, ['Outer', 'Mid', 'OuterLeaf']), chain: [] },
  );

  const pane = [unit('Pane'), unit('PaneSide')];
  const inPane: Draw = (name, variant) =>
    name === 'PaneSide' && variant.chain.includes('Pane') ? CLEAN : THREW;
  for (const code of codesOf(triedOf(pane, inPane, 'Pane'))) {
    assert.ok(!code.includes('<PaneSide'), code);
  }
});

// Two phases: the later variants come only once the earlier route offers nothing, and only to a
// component it left open, so an example the earlier route finds in a later round stays.

test("phases: a parent that a part's chosen chain holds keeps that example, though a name child's variant would draw earlier", () => {
  const kit = [unit('Stepper'), unit('StepperStep'), unit('StepperCompleted')];
  const draw: Draw = (name, variant) => {
    const { code } = variant.example;
    if (name === 'StepperCompleted') return CLEAN;
    if (name === 'StepperStep') return variant.chain.includes('Stepper') ? CLEAN : THREW;
    return code.includes('<StepperCompleted') || code.includes('<StepperStep') ? CLEAN : THREW;
  };
  for (const code of codesOf(triedOf(kit, draw, 'Stepper'))) {
    assert.ok(!code.includes('<StepperCompleted'), code);
  }
  assert.equal(
    chosenExamples(kit, untilDone(kit, draw), new Set()).get('Stepper')?.code,
    '<Stepper><StepperStep>Stepper step</StepperStep></Stepper>',
  );
});

test('phases: a component that draws inside its provider in phase one is never offered its flags, though they would draw earlier', () => {
  const kit = [unit('Shelf'), unit('Tab', { props: [{ name: 'open', type: 'boolean' }] })];
  const draw: Draw = (name, variant) => {
    const { code } = variant.example;
    if (name === 'Shelf') return drawing({ shown: true, clean: true, provides: { Shelf: [6] } });
    return variant.chain.includes('Shelf') || code.includes(' open')
      ? CLEAN
      : drawing({ missing: [6] });
  };
  for (const code of codesOf(triedOf(kit, draw, 'Tab'))) assert.ok(!code.includes(' open'), code);
  assert.equal(
    chosenExamples(kit, untilDone(kit, draw), new Set()).get('Tab')?.code,
    '<Shelf><Tab>Tab</Tab></Shelf>',
  );
});

// React gives a component the nearest provider of a context: a chain that holds one is not wrapped
// in another provider of the same context, so the chains stay as long as the contexts missed.

test('nextRound: a variant whose chain holds a provider of the context it still misses is not wrapped in another provider of it', () => {
  const kit = [unit('Gauge'), unit('Panel'), unit('Strip'), unit('Tile')];
  const providers = ['Panel', 'Strip', 'Tile'];
  // Gauge misses 7 wherever it stands; each provider draws clean, providing 7.
  const draw: Draw = (name) =>
    name === 'Gauge'
      ? drawing({ missing: [7] })
      : drawing({ shown: true, clean: true, provides: { [name]: [7] } });
  const tried = triedOf(kit, draw, 'Gauge');
  const codes = codesOf(tried);
  for (const provider of providers) {
    assert.ok(codes.includes(`<${provider}><Gauge>Gauge</Gauge></${provider}>`), codes.join('\n'));
  }
  for (const variant of tried) {
    const held = variant.chain.filter((name) => providers.includes(name));
    assert.ok(held.length <= 1, variant.example.code);
  }
});

test('nextRound: a variant that now misses a different context is still wrapped in that context’s providers', () => {
  const kit = [unit('Gauge'), unit('Panel'), unit('Frame')];
  const draw: Draw = (name, variant) => {
    if (name === 'Panel') return drawing({ shown: true, clean: true, provides: { Panel: [7] } });
    if (name === 'Frame') return drawing({ shown: true, clean: true, provides: { Frame: [9] } });
    if (variant.chain.includes('Frame')) return CLEAN;
    return drawing({ missing: variant.chain.includes('Panel') ? [9] : [7] });
  };
  const codes = codesOf(triedOf(kit, draw, 'Gauge'));
  assert.ok(codes.includes('<Panel><Gauge>Gauge</Gauge></Panel>'), codes.join('\n'));
  assert.ok(codes.includes('<Panel><Frame><Gauge>Gauge</Gauge></Frame></Panel>'), codes.join('\n'));
});

// One element child is never a list: a component whose children are an array holds no button.

test('withButton: none for children of type array, required or optional; a node still holds its button', () => {
  const anchor = unit('MenuAnchor', {
    props: [{ name: 'children', type: 'array', required: true }],
    alone: ex('<MenuAnchor><span /><span /></MenuAnchor>', ['MenuAnchor']),
  });
  assert.equal(buttonOf(anchor), null);
  const pair = unit('DialogPair', { props: [{ name: 'children', type: 'array' }] });
  assert.equal(buttonOf(pair), null);
  // A render function is no element: its button would be called, not drawn.
  const list = unit('Listing', { props: [{ name: 'children', type: 'callback', required: true }] });
  assert.equal(buttonOf(list), null);
  const feed = unit('Feed', { props: [{ name: 'children', type: 'callback' }] });
  assert.equal(buttonOf(feed), null);
  const panel = unit('Panel', { props: [{ name: 'children', type: 'node' }] });
  assert.equal(buttonOf(panel)?.code, withButton('Panel'));
});

// HTML hides whatever carries `hidden` and blocks whatever carries `inert`: never a flag.

test('withFlags: every optional boolean but hidden and inert, in the order declared, none written twice', () => {
  const tab = unit('Tab', {
    props: [
      { name: 'hidden', type: 'boolean' },
      { name: 'selected', type: 'boolean' },
    ],
  });
  assert.equal(withFlags(tab, ex('<Tab />', ['Tab'])).code, '<Tab selected />');
  const pane = unit('Pane', {
    props: [
      { name: 'inert', type: 'boolean' },
      { name: 'expanded', type: 'boolean' },
      { name: 'hidden', type: 'boolean' },
      { name: 'wide', type: 'boolean' },
    ],
  });
  assert.equal(withFlags(pane, ex('<Pane />', ['Pane'])).code, '<Pane expanded wide />');
  // A flag its wrapper writes is not its own.
  assert.equal(
    withFlags(pane, ex('<Tab wide><Pane expanded /></Tab>', ['Tab', 'Pane'])).code,
    '<Tab wide><Pane wide expanded /></Tab>',
  );
  // Written on the element of that whole name, never on a longer one that starts with it.
  assert.equal(
    withAttrs('Tab', '<Tabs><Tab>Tab</Tab></Tabs>', ' selected'),
    '<Tabs><Tab selected>Tab</Tab></Tabs>',
  );
});

test('nextRound: the last resort turns on neither hidden nor inert, on the component or on its name chain', () => {
  const kit = [
    unit('Tabs', {
      props: [
        { name: 'hidden', type: 'boolean' },
        { name: 'inert', type: 'boolean' },
        { name: 'vertical', type: 'boolean' },
      ],
    }),
    unit('TabsTab'),
  ];
  const tab = triedOf(kit, () => THREW, 'TabsTab');
  assert.ok(
    tab.some(
      (variant) =>
        variant.chain.join() === 'Tabs' &&
        variant.example.code === '<Tabs vertical><TabsTab>Tabs tab</TabsTab></Tabs>',
    ),
    codesOf(tab).join('\n'),
  );
  const tabs = triedOf(kit, () => THREW, 'Tabs');
  assert.ok(codesOf(tabs).includes('<Tabs vertical>Tabs</Tabs>'), codesOf(tabs).join('\n'));
  for (const code of codesOf([...tab, ...tabs])) {
    assert.ok(!code.includes(' hidden') && !code.includes(' inert'), code);
  }
});

// An optional source written in words is a failed request: it gets the sample source.

test('withStrings: an optional string named src is the sample source, the other strings their names in words', () => {
  const image = unit('AvatarImage', { props: [{ name: 'src', type: 'string' }] });
  assert.equal(
    withStrings(image, ex('<AvatarImage />', ['AvatarImage'])).code,
    `<AvatarImage src="${SRC_SAMPLE}" />`,
  );
  const picture = unit('Picture', {
    props: [
      { name: 'alt', type: 'string' },
      { name: 'src', type: 'string' },
    ],
  });
  assert.equal(
    withStrings(picture, ex('<Picture>Picture</Picture>', ['Picture'])).code,
    `<Picture alt="alt" src="${SRC_SAMPLE}">Picture</Picture>`,
  );
});

// A required flag written false is the closed state: the samples write it true.

test('withSamples: a required boolean written false is written true, beside a required number 1', () => {
  const overlay = unit('Overlay', {
    props: [
      { name: 'open', type: 'boolean', required: true },
      { name: 'modal', type: 'boolean' },
    ],
  });
  assert.equal(
    withSamples(overlay, ex('<Overlay open={false}>Overlay</Overlay>', ['Overlay'])).code,
    '<Overlay open={true}>Overlay</Overlay>',
  );
  const meter = unit('Meter', {
    props: [
      { name: 'max', type: 'number', required: true },
      { name: 'shown', type: 'boolean', required: true },
    ],
  });
  assert.equal(
    withSamples(meter, ex('<Meter max={0} shown={false} />', ['Meter'])).code,
    '<Meter max={1} shown={true} />',
  );
});

/** A wrapper whose opening writes its required props as the description does. */
const sampledWrapper = (
  name: string,
  props: DescribedComponent['props'],
  attrs: string,
): DescribedComponent =>
  unit(name, {
    props,
    opening: `<${name}${attrs}>`,
    example: ex(`<${name}${attrs}>${inWords(name)}</${name}>`, [name]),
    alone: ex(`<${name}${attrs}>${inWords(name)}</${name}>`, [name]),
    bare: ex(`<${name}${attrs} />`, [name]),
  });

test('nextRound: the samples variant stands in a name chain whose wrappers have their samples too, one level or two', () => {
  const sheet = [
    sampledWrapper('Sheet', [{ name: 'open', type: 'boolean', required: true }], ' open={false}'),
    unit('SheetBody'),
  ];
  const inSheet = (code: string, open: string) => ({
    example: ex(`<Sheet open={${open}}>${code}</Sheet>`, ['Sheet', 'SheetBody']),
    chain: ['Sheet'],
  });
  const body = withButton('SheetBody');
  assert.deepEqual(
    triedOf(sheet, () => THREW, 'SheetBody'),
    [
      { example: ex('<SheetBody />', ['SheetBody']), chain: [] },
      { example: ex(body, ['SheetBody']), chain: [] },
      inSheet('<SheetBody>Sheet body</SheetBody>', 'false'),
      inSheet(body, 'false'),
      inSheet('<SheetBody>Sheet body</SheetBody>', 'true'),
    ],
  );

  const tour = [
    sampledWrapper('Tour', [{ name: 'steps', type: 'number', required: true }], ' steps={0}'),
    sampledWrapper(
      'TourStep',
      [
        { name: 'active', type: 'boolean', required: true },
        { name: 'paused', type: 'boolean' },
      ],
      ' active={false}',
    ),
    unit('TourStepDot'),
  ];
  assert.deepEqual(
    triedOf(tour, () => THREW, 'TourStepDot').find((variant) =>
      variant.example.code.startsWith('<Tour steps={1}>'),
    ),
    {
      example: ex(
        '<Tour steps={1}><TourStep paused active={true}><TourStepDot>Tour step dot</TourStepDot></TourStep></Tour>',
        ['Tour', 'TourStep', 'TourStepDot'],
      ),
      chain: ['Tour', 'TourStep'],
    },
  );
});
