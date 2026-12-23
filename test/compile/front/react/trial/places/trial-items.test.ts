// A component whose `alone` holds empty elements for children stands in the place of an item, a
// part of its own family or one a chosen example writes twice, and holds that item. Every name is
// invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { endRound } from '../../../../../../src/compile/domain/front/react/trial/end-rounds.ts';
import type { Drawing } from '../../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  chosenExamples,
  lateUnmarked,
  openOf,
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
  untilDone,
} from '../../../../fixtures/react-trial.ts';

const NOTHING = new Set<string>();

/** The one component `only` draws in `code` alone; a leaf draws only inside a menu. */
const drawsOnly =
  (only: string, code: string): Draw =>
  (name, variant) => {
    if (name === only) return variant.example.code === code ? CLEAN : THREW;
    if (name === 'MenuLeaf') return variant.chain.includes('Menu') ? CLEAN : THREW;
    return CLEAN;
  };

test('a component with empty places stands in the place of its sibling item and holds it, the first place with its words (MenuBranch)', () => {
  const branch = ex('<MenuBranch><span /><span /></MenuBranch>', ['MenuBranch']);
  const kit = [
    unit('Menu'),
    unit('MenuLeaf'),
    unit('MenuBranch', { example: branch, alone: branch, bare: null }),
  ];
  const whole = '<Menu><MenuBranch><MenuLeaf>Menu branch</MenuLeaf><span /></MenuBranch></Menu>';
  const found = triedOf(kit, drawsOnly('MenuBranch', whole), 'MenuBranch').find(
    (v) => v.example.code === whole,
  );
  assert.deepEqual(found?.chain, ['Menu', 'MenuLeaf']);
  assert.equal(found?.renders, true);
});

test('an item whose chosen example writes it bare is found there too, and is held with the words (MenuBranch)', () => {
  const branch = ex('<MenuBranch><span /><span /></MenuBranch>', ['MenuBranch']);
  const kit = [
    unit('Menu'),
    unit('MenuLeaf'),
    unit('MenuBranch', { example: branch, alone: branch, bare: null }),
  ];
  const whole = '<Menu><MenuBranch><MenuLeaf>Menu branch</MenuLeaf><span /></MenuBranch></Menu>';
  // The leaf throws outside a menu, and in one it draws only with nothing in it.
  const draw: Draw = (name, variant) => {
    const { code } = variant.example;
    if (name === 'Menu') return drawing({ shown: true, clean: true, provides: { Menu: [1] } });
    if (name === 'MenuBranch') return code === whole ? CLEAN : THREW;
    if (variant.chain.length === 0) return drawing({ missing: [1] });
    return code === '<Menu><MenuLeaf /></Menu>' ? CLEAN : THREW;
  };
  const chosen = chosenExamples(kit, untilDone(kit, draw), NOTHING);
  assert.equal(chosen.get('MenuLeaf')?.code, '<Menu><MenuLeaf /></Menu>');
  assert.equal(chosen.get('MenuBranch')?.code, whole);
});

test('an item whose own example holds no words is held opened with the words, one with no opening as it stands (MenuBranch)', () => {
  const branch = ex('<MenuBranch><span /><span /></MenuBranch>', ['MenuBranch']);
  const leaf = ex('<MenuLeaf />', ['MenuLeaf']);
  const codesWith = (opening: string | null): string[] => {
    const kit = [
      unit('Menu'),
      unit('MenuLeaf', { opening, example: leaf, alone: leaf }),
      unit('MenuBranch', { example: branch, alone: branch, bare: null }),
    ];
    return triedOf(kit, drawsOnly('MenuBranch', ''), 'MenuBranch').map((v) => v.example.code);
  };
  const worded = '<Menu><MenuBranch><MenuLeaf>Menu branch</MenuLeaf><span /></MenuBranch></Menu>';
  const empty = '<Menu><MenuBranch><MenuLeaf /><span /></MenuBranch></Menu>';
  const opened = codesWith('<MenuLeaf>');
  assert.ok(opened.includes(worded), opened.join('\n'));
  const closed = codesWith(null);
  assert.ok(closed.includes(empty), closed.join('\n'));
  assert.ok(!closed.includes(worded), closed.join('\n'));
});

test('an item a chosen example writes twice, bare, is found there too (Pair)', () => {
  const tray = ex('<Tray><Chip /><Chip /></Tray>', ['Tray', 'Chip']);
  const pair = ex('<Pair><span /><span /></Pair>', ['Pair']);
  const kit = [
    unit('Tray', { example: tray, alone: tray, bare: null }),
    unit('Chip'),
    unit('Pair', { example: pair, alone: pair, bare: null }),
  ];
  const whole = '<Tray><Pair><Chip>Pair</Chip><span /></Pair><Chip /></Tray>';
  const codes = triedOf(kit, drawsOnly('Pair', whole), 'Pair').map((v) => v.example.code);
  assert.ok(codes.includes(whole), codes.join('\n'));
});

// What holds the items may read them as data and show the words itself: the component never ran.

/** A menu, its leaf and a branch with a flag; where the branch holds the leaf its page is `inPlace`. */
function branchIn(inPlace: (code: string) => Partial<Drawing>) {
  const branch = ex('<MenuBranch><span /><span /></MenuBranch>', ['MenuBranch']);
  const kit = [
    unit('Menu', { props: [{ name: 'defaultOpen', type: 'boolean' }] }),
    unit('MenuLeaf'),
    unit('MenuBranch', {
      props: [{ name: 'wide', type: 'boolean' }],
      example: branch,
      alone: branch,
      bare: null,
    }),
  ];
  const draw: Draw = (name, variant) => {
    const { code } = variant.example;
    if (name === 'MenuLeaf') return variant.chain.includes('Menu') ? CLEAN : THREW;
    if (name !== 'MenuBranch') return CLEAN;
    return /<MenuLeaf[^>]*>Menu branch</.test(code)
      ? drawing({ shown: true, clean: true, tags: NO_MARKS, ...inPlace(code) })
      : THREW;
  };
  return { kit, draw, trial: untilDone(kit, draw) };
}

test('in the place of an item, words the page shows prove nothing while React rendered nothing of the component: it stays open, in every later form of that example too (MenuBranch)', () => {
  const { kit, draw, trial } = branchIn(() => ({ content: true, text: 'Menu branch' }));
  const codes = (trial.get('MenuBranch') ?? []).map((t) => t.example.code);
  assert.ok(
    codes.some((code) => /<MenuBranch wide><MenuLeaf>Menu branch</.test(code)),
    codes.join('\n'),
  );
  const ended = drawn(trial, endRound(kit, trial, NOTHING), draw);
  assert.deepEqual(lateUnmarked(kit, ended, NOTHING), []);
  assert.deepEqual(openOf(kit, ended, NOTHING), ['MenuBranch']);
});

test('in the place of an item, a component React rendered something of is chosen at once, with no mark landed (MenuBranch)', () => {
  const { kit, trial } = branchIn(() => ({ rendered: { MenuBranch: 'button' } }));
  assert.equal(
    chosenExamples(kit, trial, NOTHING).get('MenuBranch')?.code,
    '<Menu><MenuBranch><MenuLeaf>Menu branch</MenuLeaf><span /></MenuBranch></Menu>',
  );
  assert.deepEqual(openOf(kit, trial, NOTHING), []);
});

test('in the place of an item, a component React mounted with nothing of its own in layout is chosen once the page shows its words: the holder may draw the item from a hidden copy (MenuBranch)', () => {
  const { kit, trial } = branchIn(() => ({
    rendered: { MenuBranch: '' },
    text: 'Menu branch',
  }));
  assert.equal(
    chosenExamples(kit, trial, NOTHING).get('MenuBranch')?.code,
    '<Menu><MenuBranch><MenuLeaf>Menu branch</MenuLeaf><span /></MenuBranch></Menu>',
  );
  assert.deepEqual(openOf(kit, trial, NOTHING), []);
});

test('in the place of an item, a component React mounted whose words the page does not show stays open (MenuBranch)', () => {
  const { kit, trial } = branchIn(() => ({ rendered: { MenuBranch: '' }, text: 'Other' }));
  assert.deepEqual(openOf(kit, trial, NOTHING), ['MenuBranch']);
});

test('in the place of an item, a mark landed with nothing rendered of the component does not choose it: the next item, where React renders it, does (MenuBranch)', () => {
  const branch = ex('<MenuBranch><span /><span /></MenuBranch>', ['MenuBranch']);
  const kit = [
    unit('Menu'),
    unit('MenuLeaf'),
    unit('MenuLink'),
    unit('MenuBranch', { example: branch, alone: branch, bare: null }),
  ];
  // The holder reads the first item as data and spreads its props on an element of its own.
  const draw: Draw = (name, variant) => {
    const { code } = variant.example;
    if (name === 'MenuLeaf' || name === 'MenuLink') {
      return variant.chain.includes('Menu') ? CLEAN : THREW;
    }
    if (name !== 'MenuBranch') return CLEAN;
    if (code.includes('<MenuLeaf>Menu branch<')) {
      return drawing({ shown: true, clean: true, tags: { MenuBranch: 'div' } });
    }
    return code.includes('<MenuLink>Menu branch<')
      ? drawing({ shown: true, clean: true, tags: NO_MARKS, rendered: { MenuBranch: 'button' } })
      : THREW;
  };
  const trial = untilDone(kit, draw);
  assert.equal(
    chosenExamples(kit, trial, NOTHING).get('MenuBranch')?.code,
    '<Menu><MenuBranch><MenuLink>Menu branch</MenuLink><span /></MenuBranch></Menu>',
  );
});

test('the same example opened is chosen at once too, when React renders the component only in the open menu (MenuBranch)', () => {
  const { kit, trial } = branchIn((code) => ({
    rendered: { MenuBranch: code.startsWith('<Menu defaultOpen>') ? 'button' : '' },
  }));
  assert.equal(
    chosenExamples(kit, trial, NOTHING).get('MenuBranch')?.code,
    '<Menu defaultOpen><MenuBranch><MenuLeaf>Menu branch</MenuLeaf><span /></MenuBranch></Menu>',
  );
  assert.deepEqual(openOf(kit, trial, NOTHING), []);
});

test('a component with empty places stands in the place of an item a chosen example writes twice (Pair)', () => {
  const chip = '<Chip>Chip</Chip>';
  const tray = ex(`<Tray>${chip}${chip}</Tray>`, ['Tray', 'Chip']);
  const pair = ex('<Pair><span /><span /></Pair>', ['Pair']);
  const kit = [
    unit('Tray', { example: tray, alone: tray, bare: null }),
    unit('Chip'),
    unit('Pair', { example: pair, alone: pair, bare: null }),
  ];
  const whole = `<Tray><Pair><Chip>Pair</Chip><span /></Pair>${chip}</Tray>`;
  const codes = triedOf(kit, drawsOnly('Pair', whole), 'Pair').map((v) => v.example.code);
  assert.ok(codes.includes(whole), codes.join('\n'));
});

test('a component with no empty place is not put where an item stands (MenuNote)', () => {
  const kit = [unit('Menu'), unit('MenuLeaf'), unit('MenuNote')];
  const codes = triedOf(kit, drawsOnly('MenuNote', ''), 'MenuNote').map((v) => v.example.code);
  assert.ok(!codes.some((code) => code.includes('<MenuNote><MenuLeaf>')), codes.join('\n'));
});
