// What counts as drawn in the trial: a variant is chosen only where its component itself shows, by
// its mark or its element id as a class, or, written unmarked, where the page shows something. Every
// name is invented; each rule is held by two shapes.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Drawing } from '../../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  firstRound,
  nextRound,
} from '../../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  chosenExamples,
  openOf,
} from '../../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import {
  CLEAN,
  type Draw,
  drawing,
  drawn,
  EMPTY,
  ex,
  NO_MARKS,
  THREW,
  triedOf,
  unit,
  untilDone,
} from '../../../../fixtures/react-trial.ts';

// A drawing clean of errors where the component itself did not land.

const PANEL_WHOLE = ex('<Panel><PanelTip>Panel tip</PanelTip></Panel>', ['Panel', 'PanelTip']);
const unlanded = [
  unit('Drawer'),
  unit('Panel', { parts: ['PanelTip'], example: PANEL_WHOLE }),
  unit('PanelTip', { example: PANEL_WHOLE }),
];
/** The closed overlay shows nothing alone; the closed panel lands its own mark and nothing of its tip; the rest draws. */
const closed: Draw = (_name, variant) =>
  variant.example.code === '<Drawer>Drawer</Drawer>'
    ? EMPTY
    : variant.example.code === PANEL_WHOLE.code
      ? drawing({ shown: true, clean: true, tags: { Panel: 'div' } })
      : CLEAN;

test('a clean drawing where the component did not land is not chosen: its next variants are tried (a closed overlay, a part in its closed parent)', () => {
  assert.deepEqual(triedOf(unlanded, closed, 'Drawer')[0], {
    example: ex('<Drawer />', ['Drawer']),
    chain: [],
  });
  assert.deepEqual(triedOf(unlanded, closed, 'PanelTip')[0], {
    example: ex('<PanelTip>Panel tip</PanelTip>', ['PanelTip']),
    chain: [],
  });
  // The panel landed in its whole: it keeps it.
  assert.deepEqual(triedOf(unlanded, closed, 'Panel'), []);
  const chosen = chosenExamples(unlanded, untilDone(unlanded, closed), new Set());
  assert.equal(chosen.get('Drawer')?.code, '<Drawer />');
  assert.equal(chosen.get('PanelTip')?.code, '<PanelTip>Panel tip</PanelTip>');
  assert.equal(chosen.get('Panel')?.code, PANEL_WHOLE.code);
});

// The class probe: a component that drops its mark and passes its class on still shows.

test('a component landed only by its class is chosen; a class of another name lands nothing (Badge alone, ChipLabel in Chip)', () => {
  const kit = [unit('Badge'), unit('Chip'), unit('ChipLabel')];
  const draw: Draw = (name, variant) => {
    if (name === 'Badge') return drawing({ shown: true, clean: true, classed: ['Badge'] });
    if (name === 'Chip') return drawing({ shown: true, clean: true, tags: { Chip: 'span' } });
    return variant.chain.includes('Chip')
      ? drawing({ shown: true, clean: true, tags: { Chip: 'span' }, classed: ['ChipLabel'] })
      : drawing({ shown: true, clean: true, classed: ['Badge'] });
  };
  assert.deepEqual(triedOf(kit, draw, 'Badge'), []);
  const chosen = chosenExamples(kit, untilDone(kit, draw), new Set());
  assert.equal(chosen.get('Badge')?.code, '<Badge>Badge</Badge>');
  assert.equal(chosen.get('ChipLabel')?.code, '<Chip><ChipLabel>Chip label</ChipLabel></Chip>');
});

// A component written unmarked has no mark to land: its page must show something.

test('an unmarked component is chosen from a clean drawing with content, not from one without; a marked one needs its mark however much the page shows', () => {
  const kit = [unit('Veil'), unit('Hush'), unit('Mist')];
  const unmarked = new Set(['Veil', 'Hush']);
  const shows = drawing({ shown: true, clean: true, tags: NO_MARKS, content: true });
  // Veil shows its words; Hush, a closed overlay, shows nothing; Mist shows words but no mark.
  const draw: Draw = (name) => (name === 'Hush' ? EMPTY : shows);
  const trial = drawn(new Map(), firstRound(kit), draw);
  const chosen = chosenExamples(kit, trial, unmarked);
  assert.equal(chosen.get('Veil')?.code, '<Veil>Veil</Veil>');
  // Not chosen: each keeps its clean variant as its example, and is open.
  assert.equal(chosen.get('Hush')?.code, '<Hush>Hush</Hush>');
  assert.equal(chosen.get('Mist')?.code, '<Mist>Mist</Mist>');
  assert.deepEqual(openOf(kit, trial, unmarked), ['Hush', 'Mist']);
  const next = nextRound(kit, trial, unmarked);
  assert.equal(next.has('Veil'), false);
  assert.equal(next.has('Hush'), true);
  assert.equal(next.has('Mist'), true);
});

// The holder fallback: a component with no chosen variant takes a chosen example that holds it only
// where it landed in that example's drawing.

/** The wrapper throws wherever it stands alone; its part draws clean only inside it, as `over` says. */
const heldIn =
  (wrapper: string, part: string, over: Partial<Drawing>): Draw =>
  (name, variant) =>
    name === part && variant.chain.includes(wrapper)
      ? drawing({ shown: true, clean: true, ...over })
      : THREW;

test('the holder fallback is taken only when the component landed in the holder: by mark or class, never by the chain alone (List, Tabs)', () => {
  const list = [unit('List'), unit('ListItem')];
  const items = heldIn('List', 'ListItem', { tags: { ListItem: 'li' } });
  const listTrial = untilDone(list, items);
  const fromList = chosenExamples(list, listTrial, new Set());
  assert.equal(fromList.get('ListItem')?.code, '<List><ListItem>List item</ListItem></List>');
  assert.equal(fromList.get('List'), null);
  assert.deepEqual(openOf(list, listTrial, new Set()), ['List']);

  const tabs = [unit('Tabs'), unit('TabsPanel')];
  const panels = heldIn('Tabs', 'TabsPanel', { tags: { TabsPanel: 'div' }, classed: ['Tabs'] });
  const tabsTrial = untilDone(tabs, panels);
  const fromTabs = chosenExamples(tabs, tabsTrial, new Set());
  const whole = '<Tabs><TabsPanel>Tabs panel</TabsPanel></Tabs>';
  assert.equal(fromTabs.get('TabsPanel')?.code, whole);
  assert.equal(fromTabs.get('Tabs')?.code, whole);
  assert.deepEqual(openOf(tabs, tabsTrial, new Set()), []);
});

// A component with no landed variant stays open, but keeps the first variant that showed clean as
// its example: the compiled one may throw where that one drew without an error.

test('a component none of whose variants landed keeps its first clean variant and is open; with none clean, the compiled example stays, open (Tip, Fade)', () => {
  const kit = [unit('Tip'), unit('Fade'), unit('Badge')];
  // Tip throws alone, then shows clean and lands nothing (a trigger with no element of its own);
  // Fade throws everywhere; Badge draws.
  const draw: Draw = (name, variant) => {
    if (name === 'Badge') return CLEAN;
    if (name === 'Tip' && variant.example.code !== '<Tip>Tip</Tip>') return EMPTY;
    return THREW;
  };
  const trial = untilDone(kit, draw);
  const chosen = chosenExamples(kit, trial, new Set());
  assert.equal(chosen.get('Tip')?.code, '<Tip />');
  assert.equal(chosen.get('Fade'), null);
  assert.equal(chosen.get('Badge')?.code, '<Badge>Badge</Badge>');
  assert.deepEqual(openOf(kit, trial, new Set()), ['Tip', 'Fade']);
});
