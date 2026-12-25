// The late rounds by contexts: an open part that threw on one stands in what provides it, one context
// after another; one some try drew with its own element is not one without an element; and one that
// stays empty stands in the states of what provides a context it read with a default. Every name is
// invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { partRound } from '../../../../../../src/compile/domain/front/react/trial/late-rounds.ts';
import type {
  Drawing,
  Trial,
  Tried,
  Variant,
} from '../../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  chosenExamples,
  lateUnmarked,
  settled,
} from '../../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import { drawing, drawn, ex, NO_MARKS, unit } from '../../../../fixtures/react-trial.ts';

const NOTHING = new Set<string>();

const codesOf = (round: Map<string, Variant[]>, name: string): string[] =>
  (round.get(name) ?? []).map((one) => one.example.code);

/** The kit names `code` writes, each once. */
const namesIn = (code: string): string[] => [
  ...new Set([...code.matchAll(/<([A-Z]\w*)/g)].map(([, name = '']) => name)),
];

const tried = (code: string, chain: string[], drew: Drawing): Tried => ({
  example: ex(code, namesIn(code)),
  chain,
  drawing: drew,
});

/** `name` drawn in a box, giving the contexts `provides`. */
const gives = (name: string, provides: number[], tag = 'div'): Drawing =>
  drawing({
    shown: true,
    clean: true,
    tags: { [name]: tag },
    content: true,
    provides: { [name]: provides },
  });

/** The page stands, and `name` in it threw on the context `id`. */
const threwOn = (name: string, id: number): Drawing =>
  drawing({
    shown: true,
    errors: ['The context is not there.'],
    tags: NO_MARKS,
    missing: [id],
    misses: { [name]: [id] },
    rendered: { [name]: '' },
  });

// Failed while a part went into one provider only: it threw on the next context there.
test('a part that throws on one context after another stands in what provides each, a level written once (MenuItem)', () => {
  const kit = ['MenuRoot', 'MenuContent', 'MenuGroup', 'MenuItem', 'TrayRoot'].map((name) =>
    unit(name),
  );
  const [group, root, content] = [1, 2, 3];
  const draw = (_: string, { example }: Variant): Drawing => {
    if (!example.code.includes('<MenuGroup')) return threwOn('MenuItem', group);
    if (!/<(?:Menu|Tray)Root/.test(example.code)) return threwOn('MenuItem', root);
    return example.code.includes('<MenuContent')
      ? gives('MenuItem', [])
      : threwOn('MenuItem', content);
  };
  const item = '<MenuItem>Menu item</MenuItem>';
  const inGroup = `<MenuGroup>${item}</MenuGroup>`;
  let trial: Trial = new Map([
    ['MenuRoot', [tried('<MenuRoot open>Menu root</MenuRoot>', [], gives('MenuRoot', [root]))]],
    [
      'MenuContent',
      [
        tried(
          '<MenuRoot open><MenuContent>Menu content</MenuContent></MenuRoot>',
          ['MenuRoot'],
          gives('MenuContent', [content]),
        ),
      ],
    ],
    ['MenuGroup', [tried('<MenuGroup>Menu group</MenuGroup>', [], gives('MenuGroup', [group]))]],
    ['TrayRoot', [tried('<TrayRoot>Tray root</TrayRoot>', [], gives('TrayRoot', [root]))]],
    [
      'MenuItem',
      [
        tried(item, [], threwOn('MenuItem', group)),
        tried(inGroup, ['MenuGroup'], threwOn('MenuItem', root)),
      ],
    ],
  ]);
  const first = partRound(kit, trial, NOTHING);
  // Its own family's provider before another's.
  assert.deepEqual(codesOf(first, 'MenuItem'), [
    `<MenuRoot open><MenuContent>${item}</MenuContent></MenuRoot>`,
    `<MenuRoot open>${inGroup}</MenuRoot>`,
    `<TrayRoot>${inGroup}</TrayRoot>`,
  ]);
  trial = drawn(trial, first, draw);
  const second = partRound(kit, trial, NOTHING);
  const whole = `<MenuRoot open><MenuContent>${inGroup}</MenuContent></MenuRoot>`;
  assert.deepEqual(codesOf(second, 'MenuItem'), [whole]);
  assert.deepEqual(second.get('MenuItem')?.[0]?.chain, ['MenuRoot', 'MenuContent', 'MenuGroup']);
  trial = drawn(trial, second, draw);
  assert.equal(chosenExamples(kit, trial, NOTHING).get('MenuItem')?.code, whole);
  assert.equal(partRound(kit, trial, NOTHING).size, 0);
});

// Failed while the holder of a context was the component others draw: alone it gives nothing.
test('a part that needs what a component others draw provides stands in the one that draws it (MenuItem)', () => {
  const kit = ['MenuRoot', 'MenuContent', 'MenuItem', 'Veil'].map((name) => unit(name));
  const item = '<MenuItem>Menu item</MenuItem>';
  const content = '<MenuRoot open><MenuContent>Menu content</MenuContent></MenuRoot>';
  const drew = {
    ...gives('MenuContent', []),
    provides: { Veil: [3] },
    through: { MenuContent: [3] },
  };
  const trial: Trial = new Map([
    ['MenuRoot', [tried('<MenuRoot open>Menu root</MenuRoot>', [], gives('MenuRoot', [2]))]],
    ['MenuContent', [tried(content, ['MenuRoot'], drew)]],
    ['Veil', [tried('<Veil>Veil</Veil>', [], gives('Veil', []))]],
    ['MenuItem', [tried(item, [], threwOn('MenuItem', 3))]],
  ]);
  assert.deepEqual(codesOf(partRound(kit, trial, NOTHING), 'MenuItem'), [
    `<MenuRoot open><MenuContent>${item}</MenuContent></MenuRoot>`,
  ]);
});

test('a part stands in the example its provider was kept in, with what stands beside that one (NoteAction)', () => {
  const kit = ['NoteProvider', 'NoteView', 'NoteRoot', 'NoteAction'].map((name) => unit(name));
  const action = '<NoteAction>Note action</NoteAction>';
  const view = '<NoteView>Note view</NoteView>';
  const trial: Trial = new Map([
    [
      'NoteRoot',
      [
        tried(
          `<NoteProvider>${view}<NoteRoot>Note root</NoteRoot></NoteProvider>`,
          ['NoteProvider'],
          gives('NoteRoot', [4]),
        ),
      ],
    ],
    [
      'NoteAction',
      [
        tried(
          `<NoteProvider><NoteView>${action}</NoteView></NoteProvider>`,
          ['NoteProvider', 'NoteView'],
          threwOn('NoteAction', 4),
        ),
      ],
    ],
  ]);
  assert.deepEqual(codesOf(partRound(kit, trial, NOTHING), 'NoteAction'), [
    `<NoteProvider>${view}<NoteRoot>${action}</NoteRoot></NoteProvider>`,
  ]);
});

// Failed while a clean try that held a button in the place of its element settled a component.
test('a component some try drew with its own element is not settled by a clean one without it, and goes with its table into what provides the context (YearCell)', () => {
  const kit = ['YearRoot', 'YearGrid', 'YearRow', 'YearCell'].map((name) => unit(name));
  const cell = '<YearCell>Year cell</YearCell>';
  const grid = `<YearGrid><YearRow>${cell}</YearRow></YearGrid>`;
  const tries = [
    tried(
      cell,
      [],
      drawing({
        shown: true,
        errors: ['<th> cannot be a child of <div>'],
        tags: { YearCell: 'th' },
        rendered: { YearCell: 'th' },
      }),
    ),
    tried(
      '<YearCell asChild><button type="button">Year cell</button></YearCell>',
      [],
      drawing({ shown: true, clean: true, tags: NO_MARKS, rendered: { YearCell: 'button' } }),
    ),
    // The grid threw, so the cell was never mounted.
    tried(grid, ['YearGrid', 'YearRow'], {
      ...threwOn('YearGrid', 5),
      rendered: { YearGrid: '' },
    }),
  ];
  const trial: Trial = new Map([
    ['YearRoot', [tried('<YearRoot>Year root</YearRoot>', [], gives('YearRoot', [5]))]],
    ['YearGrid', [tried('<YearGrid>Year grid</YearGrid>', [], gives('YearGrid', [], 'table'))]],
    ['YearRow', [tried('<YearRow>Year row</YearRow>', [], gives('YearRow', [], 'tr'))]],
    ['YearCell', tries],
  ]);
  assert.equal(settled(tries, 'YearCell'), false);
  assert.equal(settled(tries.slice(1), 'YearCell'), true);
  assert.deepEqual(lateUnmarked(kit, trial, NOTHING), []);
  assert.ok(
    codesOf(partRound(kit, trial, NOTHING), 'YearCell').includes(`<YearRoot>${grid}</YearRoot>`),
  );
});

// Failed while only the wrappers of its name chain were put in their other states.
test('a part that stays empty stands in each state of the closest component that provides a context it missed (PickArrow)', () => {
  const kit = [
    unit('PickRoot'),
    unit('PickContent', {
      props: [{ name: 'position', type: 'enum', values: ['item', 'over'] }],
    }),
    unit('PickArrow'),
  ];
  const arrow = '<PickArrow>Pick arrow</PickArrow>';
  const trial: Trial = new Map([
    ['PickRoot', [tried('<PickRoot open>Pick root</PickRoot>', [], gives('PickRoot', []))]],
    [
      'PickContent',
      [
        tried(
          '<PickRoot open><PickContent>Pick content</PickContent></PickRoot>',
          ['PickRoot'],
          gives('PickContent', [6]),
        ),
      ],
    ],
    [
      'PickArrow',
      [
        tried(
          `<PickRoot open>${arrow}</PickRoot>`,
          ['PickRoot'],
          drawing({
            shown: true,
            clean: true,
            tags: NO_MARKS,
            missing: [6],
            misses: { PickArrow: [6] },
            rendered: { PickArrow: '' },
          }),
        ),
      ],
    ],
  ]);
  const round = partRound(kit, trial, NOTHING);
  assert.deepEqual(
    codesOf(round, 'PickArrow'),
    ['', ' position="item"', ' position="over"'].map(
      (state) => `<PickRoot open><PickContent${state}>${arrow}</PickContent></PickRoot>`,
    ),
  );
  assert.deepEqual(round.get('PickArrow')?.[2]?.chain, ['PickRoot', 'PickContent']);
});
