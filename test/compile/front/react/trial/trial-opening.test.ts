// The trial's opening variants: a component none of whose variants drew is drawn once more, at the
// end of phase two, opened as React lets a person open it. Every name is invented; each rule is
// held by two shapes.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../../src/compile/domain/described.ts';
import {
  firstRound,
  nextRound,
  type Variant,
} from '../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  chosenExamples,
  openOf,
} from '../../../../../src/compile/domain/front/react/trial/verdicts.ts';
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
  withButton,
} from '../../../fixtures/react-trial.ts';

const codesOf = (variants: Variant[]): string[] => variants.map((v) => v.example.code);

/** Whether one round after round 0 gives `name` every code of `codes`. */
const inOneRound = (rounds: Map<string, Variant[]>[], name: string, codes: string[]): boolean =>
  rounds.some((round) => {
    const given = codesOf(round.get(name) ?? []);
    return codes.every((code) => given.includes(code));
  });

// (a) An uncontrolled initial state (`default` and a capital) opens what shows closed. Every other
// boolean stays off: one may keep it closed.

test('opening: a part that showed closed in a chain is drawn again with each wrapper’s default booleans on, in its name chain or inside its provider', () => {
  const menu = [
    unit('Menu', {
      props: [
        { name: 'defaultOpen', type: 'boolean' },
        { name: 'disabled', type: 'boolean' },
      ],
    }),
    unit('MenuList'),
    unit('MenuListItem'),
  ];
  const opened =
    '<Menu defaultOpen><MenuList><MenuListItem>Menu list item</MenuListItem></MenuList></Menu>';
  // A closed menu shows its item clean with nothing of it on the page; disabled keeps it closed.
  const inMenu: Draw = (name, variant) =>
    name !== 'MenuListItem' || variant.example.code.includes('<Menu defaultOpen>') ? CLEAN : EMPTY;
  assert.deepEqual(
    triedOf(menu, inMenu, 'MenuListItem').find((variant) => variant.example.code === opened),
    { example: ex(opened, ['Menu', 'MenuList', 'MenuListItem']), chain: ['Menu', 'MenuList'] },
  );
  const menuTrial = untilDone(menu, inMenu);
  assert.equal(chosenExamples(menu, menuTrial, new Set()).get('MenuListItem')?.code, opened);
  assert.ok(!openOf(menu, menuTrial, new Set()).includes('MenuListItem'));

  const overlay = [
    unit('Overlay', {
      props: [
        { name: 'defaultVisible', type: 'boolean' },
        { name: 'modal', type: 'boolean' },
      ],
    }),
    unit('Panel'),
  ];
  // Panel throws with no Overlay above it, and shows closed inside one.
  const inOverlay: Draw = (name, variant) => {
    if (name === 'Overlay')
      return drawing({ shown: true, clean: true, provides: { Overlay: [3] } });
    if (!variant.chain.includes('Overlay')) return drawing({ missing: [3] });
    return variant.example.code.includes('<Overlay defaultVisible>') ? CLEAN : EMPTY;
  };
  const visible = '<Overlay defaultVisible><Panel>Panel</Panel></Overlay>';
  assert.deepEqual(
    triedOf(overlay, inOverlay, 'Panel').find((variant) => variant.example.code === visible),
    { example: ex(visible, ['Overlay', 'Panel']), chain: ['Overlay'] },
  );
  assert.equal(
    chosenExamples(overlay, untilDone(overlay, inOverlay), new Set()).get('Panel')?.code,
    visible,
  );
});

test('opening: a component with a default boolean of its own gets it on in each variant that showed clean, all in one round', () => {
  // `defaults` is no initial state: no capital follows `default`.
  const kit = [
    unit('Switch', {
      props: [
        { name: 'defaultChecked', type: 'boolean' },
        { name: 'defaults', type: 'boolean' },
        { name: 'readOnly', type: 'boolean' },
      ],
    }),
  ];
  const draw: Draw = (_name, variant) =>
    variant.example.code.startsWith('<Switch defaultChecked>') ||
    variant.example.code.startsWith('<Switch defaultChecked />')
      ? CLEAN
      : EMPTY;
  const checked = [
    '<Switch defaultChecked>Switch</Switch>',
    '<Switch defaultChecked />',
    withButton('Switch', '<Switch defaultChecked>'),
  ];
  const { rounds, trial } = played(kit, draw);
  assert.ok(
    inOneRound(rounds, 'Switch', checked),
    rounds.map((round) => codesOf(round.get('Switch') ?? []).join('\n')).join('\n--\n'),
  );
  assert.equal(chosenExamples(kit, trial, new Set()).get('Switch')?.code, checked[0]);
});

// A part beside its siblings is opened with them: a sibling may name the item that is open. A
// sibling the code does not write is not covered.

/** What `name` is offered once `beside` was drawn after round 0, the trial drawn until done. */
function offeredAfter(
  kit: DescribedComponent[],
  name: string,
  beside: Variant,
  draw: Draw,
): Variant[] {
  let trial = drawn(new Map(), firstRound(kit), draw);
  const offered: Variant[] = [];
  let next = new Map([[name, [beside]]]);
  while (next.size > 0) {
    trial = drawn(trial, next, draw);
    next = nextRound(kit, trial, new Set());
    offered.push(...(next.get(name) ?? []));
  }
  return offered;
}

/** `name` lands only as `opened`; beside `sibling` it shows closed, elsewhere it throws. */
const besideOnly =
  (name: string, sibling: string, opened: string): Draw =>
  (one, variant) => {
    const { code } = variant.example;
    if (one !== name || code === opened) return CLEAN;
    return code.includes(`<${sibling}`) ? EMPTY : THREW;
  };

test('opening: a panel beside its target is opened by the root’s first index', () => {
  const kit = [
    unit('Bar', { props: [{ name: 'defaultAt', type: 'number' }] }),
    unit('BarMenu'),
    unit('BarTarget'),
    unit('BarPanel'),
  ];
  const inside =
    '<BarMenu><BarTarget>Bar target</BarTarget><BarPanel>Bar panel</BarPanel></BarMenu></Bar>';
  const imports = ['Bar', 'BarMenu', 'BarTarget', 'BarPanel'];
  const beside: Variant = { example: ex(`<Bar>${inside}`, imports), chain: ['Bar', 'BarMenu'] };
  const opened = `<Bar defaultAt={0}>${inside}`;
  const draw = besideOnly('BarPanel', 'BarTarget', opened);
  assert.deepEqual(
    offeredAfter(kit, 'BarPanel', beside, draw).find((variant) => variant.example.code === opened),
    { example: ex(opened, imports), chain: ['Bar', 'BarMenu'] },
  );
});

test('opening: a mark beside a list is opened by the value the root and the list’s item both get', () => {
  const kit = [
    unit('Rail', {
      props: [{ name: 'defaultValue', type: 'string' }],
      pairs: [{ value: 'value', default: 'defaultValue', onChange: 'onValueChange' }],
    }),
    unit('RailList'),
    unit('RailItem', { props: [{ name: 'value', type: 'string' }] }),
    unit('RailMark'),
  ];
  const imports = ['Rail', 'RailList', 'RailItem', 'RailMark'];
  const coded = (root: string, item: string): string =>
    `<Rail${root}><RailList><RailItem${item}>Rail item</RailItem></RailList><RailMark /></Rail>`;
  const beside: Variant = { example: ex(coded('', ''), imports), chain: ['Rail'] };
  const opened = coded(' defaultValue="value"', ' value="value"');
  const draw = besideOnly('RailMark', 'RailItem', opened);
  assert.deepEqual(
    offeredAfter(kit, 'RailMark', beside, draw).find((variant) => variant.example.code === opened),
    { example: ex(opened, imports), chain: ['Rail'] },
  );
});

// (b) A component that opens by a prop may also take exactly one element: its button with its
// flags on, alone and in its flagged name chain.

test('opening: a component that takes one element is tried holding its button with its flags on', () => {
  const kit = [unit('Tip', { props: [{ name: 'open', type: 'boolean' }] })];
  const on = withButton('Tip', '<Tip open>');
  // Words throw; a closed button shows clean with nothing of the tip on the page.
  const draw: Draw = (_name, variant) => {
    const { code } = variant.example;
    if (!code.includes('<button')) return THREW;
    return code === on ? CLEAN : EMPTY;
  };
  assert.deepEqual(
    triedOf(kit, draw, 'Tip').find((variant) => variant.example.code === on),
    { example: ex(on, ['Tip']), chain: [] },
  );
  assert.equal(chosenExamples(kit, untilDone(kit, draw), new Set()).get('Tip')?.code, on);
});

test('opening: a part that takes one element is tried holding its button with its flags on inside its flagged name chain, both in one round', () => {
  const kit = [
    unit('Fade', { props: [{ name: 'show', type: 'boolean' }] }),
    unit('FadeChild', { props: [{ name: 'appear', type: 'boolean' }] }),
  ];
  const alone = withButton('FadeChild', '<FadeChild appear>');
  const inFade = `<Fade show>${alone}</Fade>`;
  const draw: Draw = (name, variant) => {
    const { code } = variant.example;
    if (name === 'Fade' || code === inFade) return CLEAN;
    return code.includes('<button') ? EMPTY : THREW;
  };
  const { rounds, trial } = played(kit, draw);
  assert.ok(
    inOneRound(rounds, 'FadeChild', [alone, inFade]),
    rounds.map((round) => codesOf(round.get('FadeChild') ?? []).join('\n')).join('\n--\n'),
  );
  assert.deepEqual(
    rounds.flatMap((round) => round.get('FadeChild') ?? []).find((v) => v.example.code === inFade),
    { example: ex(inFade, ['Fade', 'FadeChild']), chain: ['Fade'] },
  );
  assert.equal(chosenExamples(kit, trial, new Set()).get('FadeChild')?.code, inFade);
});
