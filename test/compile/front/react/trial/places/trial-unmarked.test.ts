import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Variant } from '../../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  firstRound,
  nextRound,
} from '../../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  chosenExamples,
  firstOf,
  lateUnmarked,
  openOf,
  tagsOf,
  unmarkedCandidates,
} from '../../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import {
  CLEAN,
  type Draw,
  drawing,
  drawn,
  ex,
  NO_MARKS,
  THREW,
  triedOf,
  unit,
} from '../../../../fixtures/react-trial.ts';

const SHOWN_DIRTY = drawing({ shown: true, clean: false });

const group = unit('Group');
const layer = unit('Layer');
const solid = unit('Solid');
const empty = unit('Empty', { example: null, alone: null, opening: null, bare: null });
const rescued = unit('Rescued');
const seen = unit('Seen');
const kit = [group, layer, solid, empty, rescued, seen];

/** Round 0 drawn: Group threw, Layer showed with a console error, the rest drew clean. */
const round0 = drawn(new Map(), firstRound(kit), (name) => {
  if (name === 'Group') return THREW;
  if (name === 'Layer') return SHOWN_DIRTY;
  return name === 'Rescued' || name === 'Seen' ? THREW : CLEAN;
});

test('unmarkedCandidates: a component whose alone drew and was not shown, or shown and not clean, is named', () => {
  assert.deepEqual(unmarkedCandidates([group, layer, solid], round0, new Set()), [
    'Group',
    'Layer',
  ]);
});

test('unmarkedCandidates: leaves out a clean alone, no alone, one already chosen and one already probed', () => {
  // Rescued threw alone, then a later variant drew clean: it is chosen already.
  const later = drawn(round0, nextRound(kit, round0, new Set()), (name, variant) =>
    name === 'Rescued' && variant.example.code !== rescued.alone?.code ? CLEAN : THREW,
  );
  const names = unmarkedCandidates(kit, later, new Set(['Seen']));
  assert.equal(names.includes('Solid'), false);
  assert.equal(names.includes('Empty'), false);
  assert.equal(names.includes('Rescued'), false);
  assert.equal(names.includes('Seen'), false);
  assert.equal(names.includes('Group'), true);
  assert.equal(names.includes('Layer'), true);
});

// The fiber read: what React made for a kit name, whatever became of its mark.

/** Shown and clean, no mark landed. */
const bare = (over: Parameters<typeof drawing>[0] = {}) =>
  drawing({ shown: true, clean: true, tags: NO_MARKS, ...over });

test('tagsOf: a tag no mark gave comes from the first host element React made; text only, or nothing in layout, gives none, and a mark wins', () => {
  const names = ['HeadBand', 'Row', 'Stamp', 'Shade', 'Cell'];
  const parts = names.map((name) => unit(name));
  const trial = drawn(new Map(), firstRound(parts), (name) => {
    if (name === 'HeadBand') return bare({ clean: false, rendered: { HeadBand: 'thead' } });
    if (name === 'Row') return bare({ rendered: { Row: 'li' } });
    if (name === 'Stamp') return bare({ rendered: { Stamp: '#text' } });
    if (name === 'Shade') return bare({ rendered: { Shade: '' } });
    return drawing({
      shown: true,
      clean: true,
      tags: { Cell: 'td' },
      drawn: ['Cell'],
      rendered: { Cell: 'div' },
    });
  });
  const tags = tagsOf(parts, trial);
  assert.equal(tags.get('HeadBand'), 'thead');
  assert.equal(tags.get('Row'), 'li');
  assert.equal(tags.get('Stamp'), undefined);
  assert.equal(tags.get('Shade'), undefined);
  assert.equal(tags.get('Cell'), 'td');
});

test('firstOf: a component takes its own variants first, then the others in kit order, and a name outside the kit is left out', () => {
  const parts = ['Alpha', 'Beta', 'Gamma'].map((name) => unit(name));
  const says: Record<string, Record<string, string>> = {
    Alpha: { Beta: 'alpha-on-beta', Ghost: 'alpha-on-ghost' },
    Beta: { Alpha: 'beta-on-alpha', Beta: 'beta-own', Gamma: 'beta-on-gamma' },
    Gamma: { Alpha: 'gamma-on-alpha', Gamma: 'gamma-own' },
  };
  const trial = drawn(new Map(), firstRound(parts), (name) =>
    drawing({ shown: true, clean: true, tags: says[name] ?? {} }),
  );
  const found = firstOf(parts, trial, (one) => one.tags);
  assert.deepEqual(
    [...found],
    [
      ['Alpha', 'beta-on-alpha'],
      ['Beta', 'beta-own'],
      ['Gamma', 'gamma-own'],
    ],
  );
});

test('a component that drops its mark and renders a table part is tried inside the component that draws its table', () => {
  const table = [unit('Sheet'), unit('HeadBand')];
  // The head band renders a `thead`, which React refuses outside a table, and passes no mark on.
  const draw: Draw = (name, variant) => {
    if (name === 'Sheet') {
      return drawing({ shown: true, clean: true, tags: { Sheet: 'table' }, drawn: ['Sheet'] });
    }
    return variant.chain.includes('Sheet')
      ? CLEAN
      : bare({ clean: false, rendered: { HeadBand: 'thead' } });
  };
  const tried = triedOf(table, draw, 'HeadBand');
  assert.equal(
    tried.some((one) => one.chain.join() === 'Sheet'),
    true,
  );
});

test('lateUnmarked: an open component a shown, clean variant rendered something of is written unmarked: an element, text only; nothing in layout and a silent live region are not', () => {
  const parts = [unit('Glyph'), unit('Stamp'), unit('Shade'), unit('Herald')];
  const trial = drawn(new Map(), firstRound(parts), (name) => {
    if (name === 'Glyph') return bare({ rendered: { Glyph: 'svg' } });
    if (name === 'Stamp') return bare({ rendered: { Stamp: '#text' } });
    if (name === 'Shade') return bare({ rendered: { Shade: '' } });
    return bare({ rendered: { Herald: 'div' }, silent: ['Herald'] });
  });
  const late = lateUnmarked(parts, trial, new Set());
  assert.deepEqual(late, ['Glyph', 'Stamp']);
  const unmarked = new Set(late);
  assert.deepEqual(openOf(parts, trial, unmarked), ['Shade', 'Herald']);
  const chosen = chosenExamples(parts, trial, unmarked);
  assert.equal(chosen.get('Glyph')?.code, '<Glyph>Glyph</Glyph>');
  assert.equal(chosen.get('Stamp')?.code, '<Stamp>Stamp</Stamp>');
});

test('lateUnmarked: a component React never mounted is written unmarked when the words between its tags show and are written nowhere else', () => {
  const parts = [
    unit('Roster'),
    unit('RosterEntry'),
    unit('Pick'),
    unit('PickOption'),
    unit('Deck'),
    unit('DeckCard'),
  ];
  // Each holder reads its children's props and draws them itself: React mounts none of them.
  const start = new Map<string, Variant[]>([
    [
      'RosterEntry',
      [
        {
          example: ex('<Roster><RosterEntry value="a">First entry</RosterEntry></Roster>', [
            'Roster',
            'RosterEntry',
          ]),
          chain: ['Roster'],
        },
      ],
    ],
    [
      'PickOption',
      [
        {
          example: ex('<Pick label="Pick option"><PickOption>Pick option</PickOption></Pick>', [
            'Pick',
            'PickOption',
          ]),
          chain: ['Pick'],
        },
      ],
    ],
    [
      'DeckCard',
      [
        {
          example: ex('<Deck><DeckCard>Deck card</DeckCard></Deck>', ['Deck', 'DeckCard']),
          chain: ['Deck'],
        },
      ],
    ],
  ]);
  const trial = drawn(new Map(), start, (name) => {
    // The roster shows its entry's words; the pick shows words its own label writes too; the deck
    // shows other words.
    if (name === 'RosterEntry') {
      return bare({ rendered: { Roster: 'ul' }, content: true, text: 'First entry' });
    }
    if (name === 'PickOption') {
      return bare({ rendered: { Pick: 'div' }, content: true, text: 'Pick option' });
    }
    return bare({ rendered: { Deck: 'div' }, content: true, text: 'Shuffle' });
  });
  const late = lateUnmarked(parts, trial, new Set());
  assert.deepEqual(late, ['RosterEntry']);
  const open = openOf(parts, trial, new Set(late));
  assert.equal(open.includes('RosterEntry'), false);
  assert.equal(open.includes('PickOption'), true);
  assert.equal(open.includes('DeckCard'), true);
});

test('lateUnmarked: the words between its tags are proof though React mounted it with nothing in layout, as in a hidden copy; one whose words do not show stays open', () => {
  const parts = [unit('Roster'), unit('RosterEntry'), unit('RosterNote')];
  const inRoster = (name: string, words: string): Variant => ({
    example: ex(`<Roster><${name}>${words}</${name}></Roster>`, ['Roster', name]),
    chain: ['Roster'],
  });
  const start = new Map<string, Variant[]>([
    ['RosterEntry', [inRoster('RosterEntry', 'First entry')]],
    ['RosterNote', [inRoster('RosterNote', 'Roster note')]],
  ]);
  const trial = drawn(new Map(), start, (name) =>
    bare({ rendered: { Roster: 'ul', [name]: '' }, content: true, text: 'First entry' }),
  );
  const late = lateUnmarked(parts, trial, new Set());
  assert.deepEqual(late, ['RosterEntry']);
  assert.equal(openOf(parts, trial, new Set(late)).includes('RosterNote'), true);
});

test('lateUnmarked: the words of a render function are the words its result writes; ones that do not show, or that another attribute writes too, prove nothing', () => {
  const parts = [unit('Frame'), unit('FrameScope'), unit('FrameNote'), unit('FrameLabel')];
  const inFrame = (name: string, held: string, attrs = ''): Variant => ({
    example: ex(`<Frame><${name}${attrs}>${held}</${name}></Frame>`, ['Frame', name]),
    chain: ['Frame'],
  });
  const start = new Map<string, Variant[]>([
    ['FrameScope', [inFrame('FrameScope', '{() => <span>First entry</span>}')]],
    ['FrameNote', [inFrame('FrameNote', '{(value) => <span>Frame note</span>}')]],
    [
      'FrameLabel',
      [
        inFrame(
          'FrameLabel',
          '{({ value }: Shape) => <span>First entry</span>}',
          ' title="First entry"',
        ),
      ],
    ],
  ]);
  const trial = drawn(new Map(), start, (name) =>
    bare({ rendered: { Frame: 'ul', [name]: '' }, content: true, text: 'First entry' }),
  );
  const late = lateUnmarked(parts, trial, new Set());
  assert.deepEqual(late, ['FrameScope']);
  const open = openOf(parts, trial, new Set(late));
  assert.equal(open.includes('FrameNote'), true);
  assert.equal(open.includes('FrameLabel'), true);
});

test('a part its holder reads as data, whole in the holder’s chosen example whose page shows its words, keeps that example unmarked; one whose words do not show stays open', () => {
  const slots = '<Slot>Slot</Slot><Slot>Slot</Slot>';
  const line = ex(`<Line>${slots}</Line>`, ['Line', 'Slot']);
  const board = ex(`<Board>${line.code}<Memo>Memo</Memo></Board>`, [
    'Board',
    'Line',
    'Slot',
    'Memo',
  ]);
  const parts = [
    unit('Board', { example: board, alone: board }),
    unit('Line', { example: line, alone: line }),
    unit('Slot'),
    unit('Memo'),
  ];
  // React makes only the board; a part alone shows nothing.
  const trial = drawn(new Map(), firstRound(parts), (name) =>
    name === 'Board'
      ? drawing({
          shown: true,
          clean: true,
          tags: { Board: 'div' },
          content: true,
          text: 'Slot \n Slot',
        })
      : bare(),
  );
  assert.deepEqual(openOf(parts, trial, new Set()), ['Memo']);
  const late = lateUnmarked(parts, trial, new Set());
  assert.deepEqual(late, ['Line', 'Slot']);
  const chosen = chosenExamples(parts, trial, new Set(late));
  assert.deepEqual(chosen.get('Line'), board);
  assert.deepEqual(chosen.get('Slot'), board);
  assert.deepEqual(openOf(parts, trial, new Set(late)), ['Memo']);
});

// A holder gives its example: a chosen example where the component landed or was rendered.

const NONE = { example: null, alone: null, opening: null, bare: null };
const TRAY_WHOLE = ex('<Tray><TrayNote>Tray note</TrayNote></Tray>', ['Tray', 'TrayNote']);

test('a component with no example of its own keeps a chosen example that rendered it; one that mounted it with nothing in layout gives none', () => {
  const parts = [unit('MonthGrid'), unit('DayCell', NONE), unit('Mast'), unit('MastFlag', NONE)];
  const trial = drawn(new Map(), firstRound(parts), (name) =>
    name === 'MonthGrid'
      ? drawing({
          shown: true,
          clean: true,
          tags: { MonthGrid: 'table' },
          drawn: ['MonthGrid'],
          rendered: { MonthGrid: 'table', DayCell: 'td' },
        })
      : drawing({
          shown: true,
          clean: true,
          tags: { Mast: 'div' },
          drawn: ['Mast'],
          rendered: { Mast: 'div', MastFlag: '' },
        }),
  );
  const chosen = chosenExamples(parts, trial, new Set());
  assert.equal(chosen.get('DayCell')?.code, '<MonthGrid>Month grid</MonthGrid>');
  assert.equal(chosen.get('MastFlag'), null);
  assert.deepEqual(openOf(parts, trial, new Set()), ['MastFlag']);
});

test('a component written in a chosen example, not in its chain, keeps that example where it landed', () => {
  const parts = [unit('Tray', { parts: ['TrayNote'], example: TRAY_WHOLE }), unit('TrayNote')];
  // The note throws alone; the tray's whole example lists it and draws it.
  const trial = drawn(new Map(), firstRound(parts), (name) =>
    name === 'Tray'
      ? drawing({
          shown: true,
          clean: true,
          tags: { Tray: 'div', TrayNote: 'p' },
          drawn: ['Tray', 'TrayNote'],
        })
      : THREW,
  );
  const chosen = chosenExamples(parts, trial, new Set());
  assert.equal(chosen.get('TrayNote')?.code, TRAY_WHOLE.code);
  assert.deepEqual(openOf(parts, trial, new Set()), []);
});
