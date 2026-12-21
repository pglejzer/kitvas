// Open siblings that stand in each other: each is tried inside every ordered choice of one or two of
// the others, in their name chain with its initial state on. More than three others give each one
// alone, last, and no pairs; a part inside three of them is not covered. Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../../../src/compile/domain/described.ts';
import { chosenExamples } from '../../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import {
  CLEAN,
  type Draw,
  drawing,
  ex,
  played,
  THREW,
  triedOf,
  unit,
  untilDone,
} from '../../../../fixtures/react-trial.ts';

/** The root draws; a part draws only in the one nest that starts with `nest`, and lands all in it. */
const onlyIn =
  (root: string, nest: string): Draw =>
  (name, variant) =>
    name === root || variant.example.code.startsWith(nest) ? CLEAN : THREW;

/** Every part of `kit` keeps the one example. */
function allKeep(kit: DescribedComponent[], draw: Draw, parts: string[], code: string): void {
  const chosen = chosenExamples(kit, untilDone(kit, draw), new Set());
  for (const part of parts) assert.equal(chosen.get(part)?.code, code, part);
}

test('nesting: three parts, each inside the one before, land under a root that opens, the innermost tried in every order in one round', () => {
  const kit = [
    unit('Sash', { props: [{ name: 'defaultOpen', type: 'boolean' }] }),
    unit('SashBack'),
    unit('SashFrame'),
    unit('SashPane'),
  ];
  const draw = onlyIn('Sash', '<Sash defaultOpen><SashBack><SashFrame><SashPane>');
  const whole =
    '<Sash defaultOpen><SashBack><SashFrame><SashPane>Sash pane</SashPane></SashFrame></SashBack></Sash>';
  const nests = played(kit, draw)
    .rounds.map((round) => (round.get('SashPane') ?? []).filter((v) => v.chain.length > 1))
    .filter((variants) => variants.length > 0);
  assert.deepEqual(
    nests.map((variants) => variants.map((variant) => variant.chain.join())),
    [['Sash,SashBack', 'Sash,SashFrame', 'Sash,SashBack,SashFrame', 'Sash,SashFrame,SashBack']],
  );
  assert.deepEqual(
    nests.flat().find((variant) => variant.example.code === whole),
    {
      example: ex(whole, ['Sash', 'SashBack', 'SashFrame', 'SashPane']),
      chain: ['Sash', 'SashBack', 'SashFrame'],
    },
  );
  allKeep(kit, draw, ['SashBack', 'SashFrame', 'SashPane'], whole);
});

test('nesting: the order is found by drawing: names and kit order that say another order change nothing', () => {
  const opening = '<VaultBody pad={0}>';
  const body = ex(`${opening}Vault body</VaultBody>`, ['VaultBody']);
  const kit = [
    unit('Vault', { props: [{ name: 'defaultStep', type: 'number' }] }),
    unit('VaultArt'),
    unit('VaultBody', { opening, example: body, alone: body }),
    unit('VaultShell'),
  ];
  // The shell holds the body, which holds the art.
  const whole = `<Vault defaultStep={0}><VaultShell>${opening}<VaultArt>Vault art</VaultArt></VaultBody></VaultShell></Vault>`;
  allKeep(
    kit,
    onlyIn('Vault', `<Vault defaultStep={0}><VaultShell>${opening}<VaultArt>`),
    ['VaultArt', 'VaultBody', 'VaultShell'],
    whole,
  );
});

test('nesting: one that threw for a context in an open sibling goes into its provider among three open siblings, not among four', () => {
  /** The chains the last of `parts` is tried in that hold the provider of what it misses. */
  const inMast = (parts: string[]): string[] => {
    const kit = [unit('Tower'), ...parts.map((part) => unit(part)), unit('Mast')];
    const draw: Draw = (name) => {
      if (name === 'Tower') return CLEAN;
      return name === 'Mast'
        ? drawing({ shown: true, clean: true, provides: { Mast: [1] } })
        : drawing({ missing: [1] });
    };
    return triedOf(kit, draw, parts.at(-1) ?? '')
      .filter((variant) => variant.chain.includes('Mast'))
      .map((variant) => variant.chain.join());
  };
  const four = ['TowerDeep', 'TowerFar', 'TowerLow', 'TowerNear'];
  assert.ok(inMast(four).includes('Tower,TowerDeep,Mast'));
  const five = inMast([...four, 'TowerTop']);
  assert.ok(five.includes('Tower,Mast'), five.join('\n'));
  assert.ok(!five.some((chain) => /Tower[A-Z]/.test(chain)), five.join('\n'));
});

test('nesting: each of five open siblings is tried inside each one other alone, no pairs, after every other variant', () => {
  const parts = ['Deep', 'Far', 'Low', 'Near', 'Top'].map((part) => `Tower${part}`);
  const kit = [unit('Tower'), ...parts.map((part) => unit(part))];
  const draw: Draw = (name) => (name === 'Tower' ? CLEAN : THREW);
  for (const part of parts) {
    const tried = triedOf(kit, draw, part);
    const nests = (variant: { chain: string[] }): string[] =>
      variant.chain.filter((name) => parts.includes(name));
    assert.deepEqual(
      tried.filter((variant) => nests(variant).length > 0).map((variant) => nests(variant).join()),
      parts.filter((other) => other !== part),
      part,
    );
    const first = tried.findIndex((variant) => nests(variant).length > 0);
    assert.ok(first > tried.findLastIndex((variant) => nests(variant).length === 0), part);
  }
});
