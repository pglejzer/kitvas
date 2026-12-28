// Where the trial puts a component that no variant drew: wrappers with their flags on, a plural
// twin, a root's level, a table level no component draws, and the full example. Names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  chosenExamples,
  openOf,
} from '../../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import {
  CLEAN,
  type Draw,
  drawing,
  EMPTY,
  ex,
  THREW,
  triedOf,
  unit,
  untilDone,
} from '../../../../fixtures/react-trial.ts';

const codesOf = (kit: ReturnType<typeof unit>[], draw: Draw, name: string): string[] =>
  triedOf(kit, draw, name).map((v) => v.example.code);

// R-A: the family's optional booleans are on in phase two's wrapper.

test('phase two wraps in the family with its optional booleans on (Hatch)', () => {
  const kit = [unit('Hatch', { props: [{ name: 'open', type: 'boolean' }] }), unit('HatchLid')];
  const draw: Draw = (name) => (name === 'Hatch' ? CLEAN : THREW);
  const found = triedOf(kit, draw, 'HatchLid').find(
    (v) => v.example.code === '<Hatch open><HatchLid>Hatch lid</HatchLid></Hatch>',
  );
  assert.deepEqual(found?.chain, ['Hatch']);
});

test('phase two writes a required boolean of the family once, only the optional ones are added (Gate)', () => {
  const kit = [
    unit('Gate', {
      props: [
        { name: 'shut', type: 'boolean' },
        { name: 'latch', type: 'boolean', required: true },
      ],
      opening: '<Gate latch={false}>',
    }),
    unit('GateBolt'),
  ];
  const draw: Draw = (name) => (name === 'Gate' ? CLEAN : THREW);
  const codes = codesOf(kit, draw, 'GateBolt');
  assert.ok(codes.includes('<Gate shut latch={false}><GateBolt>Gate bolt</GateBolt></Gate>'));
  assert.ok(codes.every((code) => code.split('latch').length <= 2));
});

// R-B: a part stands in the plural of its name, and a plural holds the part that drew.

test('a failing part is tried inside its plural twin (Rail in Rails)', () => {
  const kit = [unit('Rail'), unit('Rails')];
  const draw: Draw = (name) => (name === 'Rails' ? CLEAN : THREW);
  const found = triedOf(kit, draw, 'Rail').find(
    (v) => v.example.code === '<Rails><Rail>Rail</Rail></Rails>',
  );
  assert.deepEqual(found?.chain, ['Rails']);
});

test('a failing plural is tried around the singular that drew, and keeps it when it draws (Slots)', () => {
  const kit = [unit('Slot'), unit('Slots')];
  const code = '<Slots><Slot>Slot</Slot></Slots>';
  const draw: Draw = (name, variant) =>
    name === 'Slot' || variant.example.code === code ? CLEAN : THREW;
  assert.ok(codesOf(kit, draw, 'Slots').includes(code));
  assert.equal(chosenExamples(kit, untilDone(kit, draw), new Set()).get('Slots')?.code, code);
});

// R-C1: a <P>Root stands at its P's level.

test('a <P>Root stands in the chain of P, not inside P (RoadItemRoot)', () => {
  const kit = [unit('Road'), unit('RoadItem'), unit('RoadItemRoot')];
  const draw: Draw = (name) => (name === 'RoadItemRoot' ? THREW : CLEAN);
  const tried = triedOf(kit, draw, 'RoadItemRoot');
  const found = tried.find(
    (v) => v.example.code === '<Road><RoadItemRoot>Road item root</RoadItemRoot></Road>',
  );
  assert.deepEqual(found?.chain, ['Road']);
  assert.equal(
    tried.some((v) => v.chain.includes('RoadItem')),
    false,
  );
});

test('a <P>Root with no P keeps its own chain (FoldRoot, FoldItem)', () => {
  const kit = [unit('FoldRoot'), unit('FoldItem')];
  const draw: Draw = (name) => (name === 'FoldRoot' ? CLEAN : THREW);
  const found = triedOf(kit, draw, 'FoldItem').find(
    (v) => v.example.code === '<FoldRoot><FoldItem>Fold item</FoldItem></FoldRoot>',
  );
  assert.deepEqual(found?.chain, ['FoldRoot']);
});

// C5: a table level no component draws is the bare element.

// A chain with a bare level is a phase-two variant: it comes after phase one's last one (the
// optional strings), which today the HTML chain precedes.

test('a cell no row component holds stands in a bare table, tbody and tr, in phase two (Cell)', () => {
  const kit = [unit('Cell', { props: [{ name: 'label', type: 'string' }] })];
  const draw: Draw = () => drawing({ tags: { Cell: 'th' } });
  const tried = triedOf(kit, draw, 'Cell');
  const codes = tried.map((v) => v.example.code);
  const at = codes.indexOf('<table><tbody><tr><Cell>Cell</Cell></tr></tbody></table>');
  assert.ok(at >= 0);
  assert.deepEqual(tried[at]?.chain, []);
  assert.ok(at > codes.indexOf('<Cell label="label">Cell</Cell>'));
});

test('a bare level goes only where no component draws it: a row component stays, in phase two (Row)', () => {
  const kit = [unit('Cell', { props: [{ name: 'label', type: 'string' }] }), unit('Row')];
  const draw: Draw = (name) =>
    name === 'Row'
      ? drawing({ shown: true, clean: true, tags: { Row: 'tr' } })
      : drawing({ tags: { Cell: 'td' } });
  const tried = triedOf(kit, draw, 'Cell');
  const codes = tried.map((v) => v.example.code);
  const at = codes.indexOf('<table><tbody><Row><Cell>Cell</Cell></Row></tbody></table>');
  assert.ok(at >= 0);
  assert.deepEqual(tried[at]?.chain, ['Row']);
  assert.ok(at > codes.indexOf('<Cell label="label">Cell</Cell>'));
});

test('a part a chosen chain holds keeps that chain and gets no bare-level variant (GridCol)', () => {
  // GridColGroup's parent by name is GridCol, so its chosen chain holds GridCol; no component
  // draws a colgroup, so the old phase one gave GridCol a bare one and it drew first.
  const kit = [unit('Grid'), unit('GridCol'), unit('GridColGroup')];
  const draw: Draw = (name, variant) => {
    if (name === 'Grid') return drawing({ shown: true, clean: true, tags: { Grid: 'table' } });
    if (name === 'GridCol') {
      return variant.example.code.includes('<colgroup>')
        ? drawing({ shown: true, clean: true, tags: { GridCol: 'col' } })
        : drawing({ tags: { GridCol: 'col' } });
    }
    return variant.chain.includes('GridCol') ? CLEAN : THREW;
  };
  assert.ok(codesOf(kit, draw, 'GridCol').every((code) => !code.includes('<colgroup>')));
  const chosen = chosenExamples(kit, untilDone(kit, draw), new Set()).get('GridCol')?.code ?? '';
  assert.ok(chosen.includes('<GridColGroup>'));
  assert.ok(!chosen.includes('colgroup>'));
});

test('a part no chosen chain holds is given the bare level when nothing else draws (GridCol)', () => {
  const kit = [unit('Grid'), unit('GridCol')];
  const draw: Draw = (name, variant) => {
    if (name === 'Grid') return drawing({ shown: true, clean: true, tags: { Grid: 'table' } });
    return variant.example.code.includes('<colgroup>')
      ? drawing({ shown: true, clean: true, tags: { GridCol: 'col' } })
      : drawing({ tags: { GridCol: 'col' } });
  };
  const chosen = chosenExamples(kit, untilDone(kit, draw), new Set()).get('GridCol');
  assert.equal(chosen?.code, '<Grid><colgroup><GridCol>Grid col</GridCol></colgroup></Grid>');
});

// A context a variant missed: its provider stands at each depth of the chain, outermost first.

/** The page of a component that shows nothing of itself; `over` changes any field. */
const empty = (over: Parameters<typeof drawing>[0]) => drawing({ ...EMPTY, ...over });

/** `kit` played: `name` gets `code` in `chain`, and keeps it when only that code draws it. */
function keeps(kit: ReturnType<typeof unit>[], draw: Draw, name: string, code: string) {
  const codes = codesOf(kit, draw, name);
  assert.ok(codes.includes(code), codes.join('\n'));
  assert.equal(chosenExamples(kit, untilDone(kit, draw), new Set()).get(name)?.code, code);
  return triedOf(kit, draw, name).find((v) => v.example.code === code);
}

test('a part that threw for a context is tried in its provider around the chain, at each level and innermost, in that order (DeckCardNote)', () => {
  const kit = [unit('Deck'), unit('DeckCard'), unit('DeckCardNote'), unit('Tray')];
  const note = '<DeckCardNote>Deck card note</DeckCardNote>';
  const outer = `<Tray><Deck><DeckCard>${note}</DeckCard></Deck></Tray>`;
  const draw: Draw = (name, variant) => {
    if (name === 'Tray') return drawing({ shown: true, clean: true, provides: { Tray: [3] } });
    if (name !== 'DeckCardNote' || variant.example.code === outer) return CLEAN;
    return drawing({ missing: [3] });
  };
  assert.deepEqual(keeps(kit, draw, 'DeckCardNote', outer)?.chain, ['Tray', 'Deck', 'DeckCard']);
  // The order, seen where no level draws.
  const nowhere: Draw = (name, variant) =>
    name === 'DeckCardNote' ? drawing({ missing: [3] }) : draw(name, variant);
  const codes = codesOf(kit, nowhere, 'DeckCardNote');
  const at = [
    outer,
    `<Deck><Tray><DeckCard>${note}</DeckCard></Tray></Deck>`,
    `<Deck><DeckCard><Tray>${note}</Tray></DeckCard></Deck>`,
  ].map((code) => codes.indexOf(code));
  assert.ok(!at.includes(-1));
  assert.deepEqual(
    at,
    [...at].sort((a, b) => a - b),
  );
});

test('a part that showed nothing and read a context with its default is tried in its provider at each level (FoldText)', () => {
  const kit = [unit('Fold'), unit('FoldText'), unit('Rail')];
  const inner = '<Fold><Rail><FoldText>Fold text</FoldText></Rail></Fold>';
  const draw: Draw = (name, variant) => {
    if (name === 'Rail') return drawing({ shown: true, clean: true, provides: { Rail: [5] } });
    // The last context read is one nothing provides.
    return name === 'Fold' || variant.example.code === inner ? CLEAN : empty({ missing: [5, 6] });
  };
  assert.deepEqual(keeps(kit, draw, 'FoldText', inner)?.chain, ['Fold', 'Rail']);
  assert.ok(
    codesOf(kit, draw, 'FoldText').includes(
      '<Rail><Fold><FoldText>Fold text</FoldText></Fold></Rail>',
    ),
  );
});

test('a part that showed is put in one provider at a time, never one inside another (Mark)', () => {
  const kit = [unit('Mark'), unit('Ring'), unit('Lane')];
  const draw: Draw = (name) =>
    name === 'Mark'
      ? empty({ missing: [1, 2] })
      : drawing({ shown: true, clean: true, provides: { [name]: [name === 'Ring' ? 1 : 2] } });
  const tried = triedOf(kit, draw, 'Mark');
  assert.ok(tried.some((v) => v.example.code === '<Ring><Mark>Mark</Mark></Ring>'));
  assert.ok(tried.some((v) => v.example.code === '<Lane><Mark>Mark</Mark></Lane>'));
  assert.ok(tried.every((v) => v.chain.length <= 1));
});

test('a part that showed is put only in the provider of a context it missed itself, never of one its wrapper missed (DeckNote)', () => {
  const kit = [unit('Deck'), unit('DeckNote'), unit('Ring'), unit('Lane')];
  const draw: Draw = (name, variant) => {
    if (name === 'Deck') return CLEAN;
    if (name === 'DeckNote') {
      return variant.chain.includes('Deck')
        ? empty({ missing: [1, 2], misses: { Deck: [1, 2], DeckNote: [2] } })
        : empty({ missing: [2] });
    }
    return drawing({ shown: true, clean: true, provides: { [name]: [name === 'Ring' ? 1 : 2] } });
  };
  const chains = triedOf(kit, draw, 'DeckNote').map((v) => v.chain.join());
  assert.ok(chains.includes('Lane,Deck'), chains.join('\n'));
  assert.ok(chains.includes('Deck,Lane'), chains.join('\n'));
  assert.ok(chains.every((chain) => !chain.includes('Ring')));
});

test('a part its wrapper never mounted is put in the provider of the context the wrapper missed (FoldPane)', () => {
  const kit = [unit('Fold'), unit('FoldPane'), unit('Rail')];
  const whole = '<Rail><Fold><FoldPane>Fold pane</FoldPane></Fold></Rail>';
  const draw: Draw = (name, variant) => {
    if (name === 'Rail') return drawing({ shown: true, clean: true, provides: { Rail: [1] } });
    if (name === 'Fold' || variant.example.code === whole) return CLEAN;
    // The fold shows, and leaves the pane out where it reads no rail.
    return variant.chain.includes('Fold') ? empty({ missing: [1], misses: { Fold: [1] } }) : THREW;
  };
  assert.deepEqual(keeps(kit, draw, 'FoldPane', whole)?.chain, ['Rail', 'Fold']);
});

test('one that threw is put in the provider of the read that threw, whoever read it (DeckNote)', () => {
  const kit = [unit('Deck'), unit('DeckNote'), unit('Ring'), unit('Lane')];
  const draw: Draw = (name, variant) => {
    if (name === 'Deck') return CLEAN;
    if (name === 'DeckNote') {
      return variant.chain.includes('Deck')
        ? drawing({ missing: [1, 2], misses: { Deck: [1, 2] } })
        : THREW;
    }
    return drawing({ shown: true, clean: true, provides: { [name]: [name === 'Ring' ? 1 : 2] } });
  };
  const chains = triedOf(kit, draw, 'DeckNote').map((v) => v.chain.join());
  assert.ok(chains.includes('Lane,Deck'), chains.join('\n'));
  assert.ok(chains.every((chain) => !chain.includes('Ring')));
});

test('a provider is tried once more with its optional booleans on: one that shows nothing inside it, or throws there (Hint, Latch)', () => {
  const invalid = '<Field invalid><Hint>Hint</Hint></Field>';
  const field = [unit('Field', { props: [{ name: 'invalid', type: 'boolean' }] }), unit('Hint')];
  const inField: Draw = (name, variant) => {
    if (name === 'Field') return drawing({ shown: true, clean: true, provides: { Field: [2] } });
    return variant.example.code === invalid ? CLEAN : empty({ missing: [2] });
  };
  assert.deepEqual(keeps(field, inField, 'Hint', invalid)?.chain, ['Field']);

  const open = '<Gate open to="to"><Latch>Latch</Latch></Gate>';
  const props = [
    { name: 'to', type: 'string' as const, required: true as const },
    { name: 'open', type: 'boolean' as const },
  ];
  const gate = [unit('Gate', { props, opening: '<Gate to="to">' }), unit('Latch')];
  const inGate: Draw = (name, variant) => {
    if (name === 'Gate') return drawing({ shown: true, clean: true, provides: { Gate: [4] } });
    if (variant.example.code === open) return CLEAN;
    return variant.chain.includes('Gate') ? THREW : drawing({ missing: [4] });
  };
  assert.deepEqual(keeps(gate, inGate, 'Latch', open)?.chain, ['Gate']);
});

test('a component is tried inside the kit component its error names, by its name, by the same words in another order or by its tag (Label, Handle, Lens)', () => {
  const binder = [unit('Binder'), unit('Label'), unit('Row')];
  const inBinder = '<Binder><Label>Label</Label></Binder>';
  const label: Draw = (name, variant) =>
    name !== 'Label' || variant.example.code === inBinder
      ? CLEAN
      : drawing({ errors: ['Label must be used within a Binder, one in each row.'] });
  assert.deepEqual(keeps(binder, label, 'Label', inBinder)?.chain, ['Binder']);
  // A word of the sentence is no name.
  assert.ok(codesOf(binder, label, 'Label').every((code) => !code.includes('<Row')));

  const frame = [unit('ScrollingFrame'), unit('Handle')];
  const inFrame = '<ScrollingFrame><Handle>Handle</Handle></ScrollingFrame>';
  const handle: Draw = (name, variant) =>
    name !== 'Handle' || variant.example.code === inFrame
      ? CLEAN
      : drawing({ shown: true, errors: ['Missing a parent <FrameScrolling />'] });
  assert.deepEqual(keeps(frame, handle, 'Handle', inFrame)?.chain, ['ScrollingFrame']);

  const camera = [unit('AppCamera'), unit('Lens')];
  const inCamera = '<AppCamera><Lens>Lens</Lens></AppCamera>';
  const lens: Draw = (name, variant) =>
    name !== 'Lens' || variant.example.code === inCamera
      ? CLEAN
      : drawing({ shown: true, errors: ['<app-lens> must be used inside app-camera.'] });
  assert.deepEqual(keeps(camera, lens, 'Lens', inCamera)?.chain, ['AppCamera']);
});

// HTML lets a button or a link hold no other one.

test('a button is not put inside a wrapper that is a button: that level is left out (BarToggleItem)', () => {
  const kit = [unit('Bar'), unit('BarToggle'), unit('BarToggleItem')];
  const inBar = '<Bar><BarToggleItem>Bar toggle item</BarToggleItem></Bar>';
  const draw: Draw = (name, variant) => {
    if (name === 'Bar') return CLEAN;
    const clean = name === 'BarToggle' || variant.example.code === inBar;
    return drawing({ shown: true, clean, tags: { [name]: 'button' }, drawn: [name] });
  };
  assert.deepEqual(keeps(kit, draw, 'BarToggleItem', inBar)?.chain, ['Bar']);
  assert.ok(codesOf(kit, draw, 'BarToggleItem').every((code) => !code.includes('<BarToggle>')));
});

// A wrapper whose children are a render function holds the component in what the function returns.

test('a wrapper that takes a render function holds its part inside the function (ListRow, Cell)', () => {
  const list = [unit('List', { props: [{ name: 'children', type: 'callback' }] }), unit('ListRow')];
  const inList = '<List>{() => <><ListRow>List row</ListRow></>}</List>';
  const row: Draw = (name, variant) =>
    name === 'List' || variant.example.code === inList ? CLEAN : THREW;
  assert.deepEqual(keeps(list, row, 'ListRow', inList)?.chain, ['List']);

  // As the provider of a context, with an attribute of its own.
  const board = [
    unit('Board', {
      props: [{ name: 'children', type: 'callback', required: true }],
      opening: '<Board columns={[]}>',
    }),
    unit('Cell'),
  ];
  const inBoard = '<Board columns={[]}>{() => <><Cell>Cell</Cell></>}</Board>';
  const cell: Draw = (name, variant) => {
    if (name === 'Board') return drawing({ shown: true, clean: true, provides: { Board: [8] } });
    return variant.example.code === inBoard ? CLEAN : drawing({ missing: [8] });
  };
  assert.deepEqual(keeps(board, cell, 'Cell', inBoard)?.chain, ['Board']);
});

// The family by name: the list named after its item, a sibling in the name chain, beside a sibling.

test('an item is tried in the chain of each part named after it (Tab, ChipRoot)', () => {
  const tabs = [unit('Tabs'), unit('Tab'), unit('TabList')];
  const inTabs = '<Tabs><TabList><Tab>Tab</Tab></TabList></Tabs>';
  const tab: Draw = (name, variant) =>
    name !== 'Tab' || variant.example.code === inTabs ? CLEAN : THREW;
  assert.deepEqual(keeps(tabs, tab, 'Tab', inTabs)?.chain, ['Tabs', 'TabList']);

  const chips = [unit('Chip'), unit('ChipRoot'), unit('ChipRack'), unit('ChipRackRow')];
  const inRack = '<ChipRack><ChipRackRow><ChipRoot>Chip root</ChipRoot></ChipRackRow></ChipRack>';
  const chip: Draw = (name, variant) =>
    name !== 'ChipRoot' || variant.example.code === inRack ? CLEAN : THREW;
  assert.deepEqual(keeps(chips, chip, 'ChipRoot', inRack)?.chain, ['ChipRack', 'ChipRackRow']);
});

test('a part is tried inside each sibling in the name chain, a chain the sibling drew in written once (ShelfCard, CrateBox)', () => {
  const shelf = [unit('Shelf'), unit('ShelfList'), unit('ShelfCard')];
  const inList = '<Shelf><ShelfList><ShelfCard>Shelf card</ShelfCard></ShelfList></Shelf>';
  const card: Draw = (name, variant) =>
    name !== 'ShelfCard' || variant.example.code === inList ? CLEAN : THREW;
  assert.deepEqual(keeps(shelf, card, 'ShelfCard', inList)?.chain, ['Shelf', 'ShelfList']);

  const crate = [unit('Crate'), unit('CrateRack'), unit('CrateBox')];
  const inRack = '<Crate><CrateRack><CrateBox>Crate box</CrateBox></CrateRack></Crate>';
  const box: Draw = (name, variant) => {
    if (name === 'CrateRack') return variant.chain.includes('Crate') ? CLEAN : THREW;
    return name === 'Crate' || variant.example.code === inRack ? CLEAN : THREW;
  };
  assert.deepEqual(keeps(crate, box, 'CrateBox', inRack)?.chain, ['Crate', 'CrateRack']);
});

test('a part is tried beside what drew in its name chain, both with one id when they take one (TrayPane, TourNote)', () => {
  const id = { name: 'id', type: 'union' as const };
  const tray = [unit('Tray'), unit('TrayTag', { props: [id] }), unit('TrayPane', { props: [id] })];
  const beside =
    '<Tray><TrayTag id="id">Tray tag</TrayTag><TrayPane id="id">Tray pane</TrayPane></Tray>';
  const pane: Draw = (name, variant) => {
    if (name === 'TrayTag') return variant.chain.includes('Tray') ? CLEAN : THREW;
    return name === 'Tray' || variant.example.code === beside ? CLEAN : THREW;
  };
  assert.deepEqual(keeps(tray, pane, 'TrayPane', beside), {
    example: ex(beside, ['Tray', 'TrayTag', 'TrayPane']),
    chain: ['Tray'],
  });

  // What drew stands one level deeper; none takes an id.
  const tour = [unit('Tour'), unit('TourRail'), unit('TourStop'), unit('TourNote')];
  const inRail = '<Tour><TourRail><TourStop>Tour stop</TourStop></TourRail>';
  const noted = `${inRail}<TourNote>Tour note</TourNote></Tour>`;
  const note: Draw = (name, variant) => {
    if (name === 'TourStop') return variant.example.code === `${inRail}</Tour>` ? CLEAN : THREW;
    return name !== 'TourNote' || variant.example.code === noted ? CLEAN : THREW;
  };
  assert.deepEqual(keeps(tour, note, 'TourNote', noted)?.chain, ['Tour']);
});

test('a group is tried in the place of its item, in what drew holding that item (Section, Band)', () => {
  const entry = '<Entry>Entry</Entry>';
  const section = ex(`<Section>${entry}</Section>`, ['Section', 'Entry']);
  const listing = ex(`<Listing>${entry}</Listing>`, ['Listing', 'Entry']);
  const kit = [
    unit('Entry'),
    unit('Listing', { example: listing, alone: listing, bare: null }),
    unit('Section', { example: section, alone: section, bare: null }),
  ];
  const grouped = `<Listing>${section.code}</Listing>`;
  const draw: Draw = (name, variant) =>
    name !== 'Section' || variant.example.code === grouped ? CLEAN : THREW;
  assert.deepEqual(keeps(kit, draw, 'Section', grouped), {
    example: ex(grouped, ['Listing', 'Entry', 'Section']),
    chain: ['Listing'],
  });

  // Two items that hold nothing: the group takes the place of the first.
  const choice = ex('<Choice value="value" />', ['Choice']);
  const band = ex(`<Band>${choice.code}</Band>`, ['Band', 'Choice']);
  const picker = ex(`<Picker>${choice.code}${choice.code}</Picker>`, ['Picker', 'Choice']);
  const pickers = [
    unit('Picker', { example: picker, alone: picker, bare: null }),
    unit('Band', { example: band, alone: band, bare: null }),
    unit('Choice', { example: choice, alone: choice, opening: null, bare: null }),
  ];
  const banded = `<Picker>${band.code}${choice.code}</Picker>`;
  const pick: Draw = (name, variant) =>
    name !== 'Band' || variant.example.code === banded ? CLEAN : THREW;
  assert.deepEqual(keeps(pickers, pick, 'Band', banded)?.chain, ['Picker']);
});

// Strange A and B: the full example is the first last resort of phase two.

test('phase two tries the full example before the flags, alone (Glass)', () => {
  const full = ex('<Glass render={() => null}>Glass</Glass>', ['Glass']);
  const kit = [unit('Glass', { props: [{ name: 'open', type: 'boolean' }], full })];
  const codes = codesOf(kit, () => THREW, 'Glass');
  assert.ok(codes.includes(full.code));
  assert.ok(codes.indexOf(full.code) < codes.indexOf('<Glass open>Glass</Glass>'));
});

test('phase two tries the full example inside the name chain (PaneItem)', () => {
  const full = ex('<PaneItem render={() => null}>Pane item</PaneItem>', ['PaneItem']);
  const kit = [unit('Pane'), unit('PaneItem', { full })];
  const draw: Draw = (name) => (name === 'Pane' ? CLEAN : THREW);
  const found = triedOf(kit, draw, 'PaneItem').find(
    (v) => v.example.code === `<Pane>${full.code}</Pane>`,
  );
  assert.deepEqual(found?.chain, ['Pane']);
});

// A full example, as every variant, counts as drawn only when its component landed: its render
// props may draw nothing of it.

test('a full example whose component left no mark is not drawn: the next variants are tried (Glass)', () => {
  const full = ex('<Glass renderRoot={() => null}>Glass</Glass>', ['Glass']);
  const kit = [unit('Glass', { props: [{ name: 'open', type: 'boolean' }], full })];
  const draw: Draw = (_name, variant) => (variant.example.code === full.code ? EMPTY : THREW);
  const trial = untilDone(kit, draw);
  assert.ok(codesOf(kit, draw, 'Glass').includes('<Glass open>Glass</Glass>'));
  // Nothing else drew: the clean full example stays its example, and it is open.
  assert.equal(chosenExamples(kit, trial, new Set()).get('Glass')?.code, full.code);
  assert.deepEqual(openOf(kit, trial, new Set()), ['Glass']);
});

test('a full example inside the name chain with no mark of its component is not drawn (PaneItem)', () => {
  const full = ex('<PaneItem renderRoot={() => null}>Pane item</PaneItem>', ['PaneItem']);
  const kit = [unit('Pane'), unit('PaneItem', { full })];
  const draw: Draw = (name, variant) =>
    name === 'PaneItem' && variant.example.code === `<Pane>${full.code}</Pane>`
      ? drawing({ shown: true, clean: true, tags: { Pane: 'div' } })
      : name === 'Pane'
        ? CLEAN
        : THREW;
  const trial = untilDone(kit, draw);
  assert.equal(
    chosenExamples(kit, trial, new Set()).get('PaneItem')?.code,
    `<Pane>${full.code}</Pane>`,
  );
  assert.deepEqual(openOf(kit, trial, new Set()), ['PaneItem']);
});

test('a full example whose own mark landed is kept (Glass)', () => {
  const full = ex('<Glass renderRoot={() => null}>Glass</Glass>', ['Glass']);
  const kit = [unit('Glass', { props: [{ name: 'open', type: 'boolean' }], full })];
  const draw: Draw = (_name, variant) =>
    variant.example.code === full.code
      ? drawing({ shown: true, clean: true, tags: { Glass: 'div' } })
      : THREW;
  assert.equal(chosenExamples(kit, untilDone(kit, draw), new Set()).get('Glass')?.code, full.code);
});

test('a component that drew is given no full example (Glass)', () => {
  const full = ex('<Glass render={() => null}>Glass</Glass>', ['Glass']);
  const kit = [unit('Glass', { full })];
  assert.deepEqual(
    triedOf(kit, () => CLEAN, 'Glass'),
    [],
  );
});
