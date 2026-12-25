// A holder that draws nothing until an item is pushed: it is drawn with one pushed after the mount,
// kept when the pushed words show, and wraps its parts with the rest of that code. A push needs a
// callable that takes one string, node or object. Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inChain } from '../../../../../../src/compile/domain/front/react/trial/chains.ts';
import { endRound } from '../../../../../../src/compile/domain/front/react/trial/end-rounds.ts';
import { pushed } from '../../../../../../src/compile/domain/front/react/trial/variants.ts';
import { chosenExamples } from '../../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import type { Push } from '../../../../../../src/compile/domain/type-facts.ts';
import {
  CLEAN,
  type Draw,
  drawing,
  drawn,
  EMPTY,
  ex,
  played,
  THREW,
  triedOf,
  unit,
  untilDone,
} from '../../../../fixtures/react-trial.ts';

/** A holder of an exported push: it takes nothing and holds nothing. */
const NOTICES = ex('<NoticeBox />', ['NoticeBox']);
const DISMISS: Push = { of: '', path: ['notify', 'dismiss'], argument: 'words' };
const SUCCESS: Push = { of: '', path: ['notify', 'success'], argument: ['title', 'note'] };
const noticeBox = unit('NoticeBox', {
  opening: null,
  example: NOTICES,
  alone: NOTICES,
  bare: null,
  pushes: [DISMISS, SUCCESS],
});

test('push: an empty live region is not drawn, and the first push whose words show is kept', () => {
  // Its region stands on the page with no box; only a success shows an item in it.
  const draw: Draw = (_name, variant) =>
    drawing({
      shown: true,
      clean: true,
      tags: { NoticeBox: 'section' },
      drawn: [],
      rendered: { NoticeBox: 'section' },
      silent: ['NoticeBox'],
      ...(variant.example.code.includes('notify.success(') ? { text: 'Notice box' } : {}),
    });
  const { rounds, trial } = played([noticeBox], draw);
  // One variant per push, in their order; the name chain is empty, so it adds none.
  assert.deepEqual(
    rounds.flatMap((round) => round.get('NoticeBox') ?? []),
    [
      { example: pushed(noticeBox, NOTICES.code, DISMISS), chain: [], shows: 'Notice box' },
      { example: pushed(noticeBox, NOTICES.code, SUCCESS), chain: [], shows: 'Notice box' },
    ],
  );
  assert.deepEqual(
    chosenExamples([noticeBox], trial, new Set()).get('NoticeBox'),
    pushed(noticeBox, NOTICES.code, SUCCESS),
  );
});

test('push: a holder that stands only in its name chain is pushed an item there, by the prop its maker fills', () => {
  const alone = ex('<ShellFeed store={makeStore()} />', ['ShellFeed', 'makeStore']);
  const add: Push = { of: 'store', path: ['add'], argument: 'words' };
  const shell = unit('Shell');
  const feed = unit('ShellFeed', {
    opening: null,
    example: alone,
    alone,
    bare: null,
    pushes: [add],
  });
  const kit = [shell, feed];
  const inShell = inChain([shell], pushed(feed, alone.code, add));
  const draw: Draw = (name, variant) => {
    if (name === 'Shell') return CLEAN;
    if (!variant.chain.includes('Shell')) return THREW;
    return variant.example.code === inShell.code ? { ...EMPTY, text: 'Shell feed' } : EMPTY;
  };
  assert.deepEqual(
    triedOf(kit, draw, 'ShellFeed').find((variant) => variant.example.code === inShell.code),
    { example: inShell, chain: ['Shell'], shows: 'Shell feed' },
  );
  assert.deepEqual(chosenExamples(kit, untilDone(kit, draw), new Set()).get('ShellFeed'), inShell);
});

test('push: a part that reads what an item gives lands inside the kept holder, whose children are a render function', () => {
  const add: Push = { of: 'store', path: ['add'], argument: ['title'] };
  const alone = ex('<Tray store={makeTray()}>{() => <span>Tray</span>}</Tray>', [
    'Tray',
    'makeTray',
  ]);
  const tray = unit('Tray', {
    props: [{ name: 'children', type: 'callback', required: true }],
    opening: '<Tray store={makeTray()}>',
    example: alone,
    alone,
    bare: null,
    pushes: [add],
  });
  const kit = [tray, unit('Slip')];
  const draw: Draw = (name, variant) => {
    const given = variant.example.code.includes('s.add(');
    if (name === 'Tray') return given ? { ...EMPTY, text: 'Tray', provides: { Tray: [4] } } : EMPTY;
    return given ? CLEAN : drawing({ missing: [4] });
  };
  const chosen = chosenExamples(kit, untilDone(kit, draw), new Set());
  assert.deepEqual(chosen.get('Tray'), pushed(tray, alone.code, add));
  assert.deepEqual(chosen.get('Slip'), {
    ...pushed(tray, '<Tray store={makeTray()}>{() => <><Slip>Slip</Slip></>}</Tray>', add),
    imports: ['Tray', 'makeTray', 'Slip'],
  });
});

test('push: in the end round, a part whose missed context nobody provides is tried inside a holder kept with nothing pushed, once for each push; one whose context has a provider is not', () => {
  const add: Push = { of: 'store', path: ['add'], argument: 'words' };
  const fail: Push = { of: 'store', path: ['fail'], argument: ['title'] };
  const opening = '<Bubbler store={makeBubbles()}>';
  const alone = ex(`${opening}{() => <span>Bubbler</span>}</Bubbler>`, ['Bubbler', 'makeBubbles']);
  const bubbler = unit('Bubbler', {
    props: [{ name: 'children', type: 'callback', required: true }],
    opening,
    example: alone,
    alone,
    bare: null,
    pushes: [add, fail],
  });
  const kit = [bubbler, unit('Bubble'), unit('BubbleText'), unit('Shelf'), unit('ShelfTag')];
  const draw: Draw = (name, variant) => {
    // The holder's empty region has a box: it draws with nothing pushed, and gives no context.
    if (name === 'Bubbler') return CLEAN;
    if (name === 'Shelf') return { ...CLEAN, provides: { Shelf: [6] } };
    if (name === 'ShelfTag') return drawing({ missing: [6] });
    return variant.example.code.includes('s.fail(') ? CLEAN : drawing({ missing: [5] });
  };
  const before = untilDone(kit, draw);
  const round = endRound(kit, before, new Set());
  const inPush = (held: string, push: Push): string =>
    pushed(bubbler, `${opening}{() => <>${held}</>}</Bubbler>`, push).code;
  const text = '<Bubble><BubbleText>Bubble text</BubbleText></Bubble>';
  const codes = (name: string): string[] =>
    (round.get(name) ?? []).map((one) => one.example.code).filter((code) => code.includes('s.'));
  assert.deepEqual(codes('Bubble'), [
    inPush('<Bubble>Bubble</Bubble>', add),
    inPush('<Bubble>Bubble</Bubble>', fail),
  ]);
  assert.deepEqual(codes('BubbleText'), [inPush(text, add), inPush(text, fail)]);
  assert.deepEqual(codes('ShelfTag'), []);
  const chosen = chosenExamples(kit, drawn(before, round, draw), new Set());
  assert.deepEqual(
    chosen.get('BubbleText'),
    ex(inPush(text, fail), ['Bubbler', 'makeBubbles', 'Bubble', 'BubbleText']),
  );
  assert.deepEqual(chosen.get('Bubbler'), alone);
});

test('push: a component only its own method shows is kept with that method called, and a part lands inside it so opened', () => {
  const show: Push = { of: 'ref', path: ['show'], argument: 'event' };
  const flyout = unit('Flyout', { pushes: [show] });
  const kit = [flyout, unit('FlyoutRow')];
  const draw: Draw = (name, variant) => {
    const shown = variant.example.code.includes('c.show(e)');
    if (name === 'Flyout') {
      return shown ? { ...EMPTY, text: 'Open Flyout', provides: { Flyout: [3] } } : EMPTY;
    }
    return shown ? CLEAN : drawing({ missing: [3] });
  };
  const chosen = chosenExamples(kit, untilDone(kit, draw), new Set());
  assert.deepEqual(chosen.get('Flyout'), pushed(flyout, '<Flyout>Flyout</Flyout>', show));
  assert.deepEqual(chosen.get('FlyoutRow'), {
    ...pushed(flyout, '<Flyout><FlyoutRow>Flyout row</FlyoutRow></Flyout>', show),
    imports: ['Flyout', 'FlyoutRow'],
  });
});

test('push: a name child lands inside a holder of an exported push, whose import comes with it', () => {
  const say: Push = { of: '', path: ['announce'], argument: 'words' };
  const board = unit('Board', { pushes: [say] });
  const kit = [board, unit('BoardCard')];
  const draw: Draw = (name, variant) => {
    const given = variant.example.code.includes('announce(');
    if (name === 'Board') {
      return given ? { ...EMPTY, text: 'Board', provides: { Board: [2] } } : THREW;
    }
    return given ? CLEAN : drawing({ missing: [2] });
  };
  assert.deepEqual(chosenExamples(kit, untilDone(kit, draw), new Set()).get('BoardCard'), {
    ...pushed(board, '<Board><BoardCard>Board card</BoardCard></Board>', say),
    imports: ['Board', 'announce', 'BoardCard'],
  });
});
