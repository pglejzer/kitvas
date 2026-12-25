// A part that stands alone and that another component's own template draws: its first example is
// mounted alone, with the first example of the first such component beside, no root marked there,
// for a run in which it draws nothing alone, with the services an application gives that component.
// Held whole there by the run, its copy is that
// component's example, as that component's copy draws it; drawn alone, its copy stays alone. A part
// that stands in another, may be held by one, or that another's code draws keeps its own stand.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent, IrNode } from '../../../../src/compile/domain/ir.ts';
import { type Drawn, describeIr } from '../../../../src/compile/index.ts';
import {
  CHILDREN,
  classOn,
  component,
  componentOf,
  ENTRY,
  input,
  irOf,
  noValues,
  prop,
  slot,
} from '../../fixtures/ir.ts';

/** The slats: nothing of their own at rest, only what a blind gives them. */
const SLATS = component('Slats', {
  host: { classes: ['wd-slats'], bound: [classOn('wd-slats--dense', prop('dense'))] },
  props: [input('dense', 'boolean', 'false')],
});

/** The node that draws the slats in a view. */
const SLATS_DRAWN: IrNode = {
  kind: 'component',
  name: 'Slats',
  tag: 'div',
  attributes: { wdSlats: '' },
  bound: [],
  listeners: [],
  children: [],
};

/** A blind that takes a caption and draws the slats itself; a shutter that draws them too. */
const BLIND = component('Blind', {
  selector: 'wd-blind',
  host: { tags: ['wd-blind'], classes: ['wd-blind'] },
  slots: CHILDREN,
  template: [slot(), SLATS_DRAWN],
});
const SHUTTER = component('Shutter', {
  selector: 'wd-shutter',
  host: { tags: ['wd-shutter'], classes: ['wd-shutter'] },
  template: [SLATS_DRAWN],
});

const PACKAGE = [SLATS, BLIND, SHUTTER];

/** The blind as the run drew it with the slats it draws, held whole. */
const IN_BLIND =
  '<wd-blind class="wd-blind">Blind<div wdslats="" class="wd-slats"><span>One</span></div></wd-blind>';

/** What the package drew of the slats at rest: the blind with them, or their own element only. */
const drawnBy =
  (whole: boolean) =>
  (name: string, index: number): Drawn | undefined => {
    if (name !== 'Slats' || index !== 0) return undefined;
    return whole
      ? { html: IN_BLIND, values: {}, whole: true }
      : { html: '<div wdslats="" class="wd-slats" data-kv-scope="Slats"></div>', values: {} };
  };

const examplesOf = (
  name: string,
  drawn?: (name: string, index: number) => Drawn | undefined,
  components: IrComponent[] = PACKAGE,
) => componentOf(describeIr(irOf(components), noValues, drawn), name).examples;

// Failed while a part only a view draws had no other stand: alone it drew nothing the judge could
// compare, and the run had nowhere else to stand it.
test('a part another component draws is mounted alone, with the first such component as it stands beside', () => {
  const [atRest] = examplesOf('Slats');
  assert.match(atRest?.mount.markup ?? '', /^<div wdSlats data-kv-scope="Slats">/);
  // The blind's own first example, its caption with it, and no root marked: the run finds the
  // slats in what the blind drew.
  assert.deepEqual(atRest?.mount.held, {
    markup: '<wd-blind>Blind</wd-blind>',
    imports: [
      { name: 'Slats', from: ENTRY },
      { name: 'Blind', from: ENTRY },
    ],
  });
});

test('drawn by a component a service draws, it is held with that service', () => {
  const service = { name: 'Shades', from: ENTRY, method: 'show', gives: 'text' as const };
  const served = {
    ...BLIND,
    props: [input('open', 'boolean', 'false')],
    stand: { ...BLIND.stand, service },
  };
  const [atRest] = examplesOf('Slats', undefined, [SLATS, served, SHUTTER]);
  // Failed while the stand kept only the text the service is given: the run mounted that text, and
  // the blind that draws the slats stood nowhere.
  assert.deepEqual(atRest?.mount.held?.service, service);
});

test('only its first example has that stand, and the component that draws it has none', () => {
  const [, dense] = examplesOf('Slats');
  assert.equal(dense?.title, 'dense');
  assert.equal(dense?.mount.held, undefined);
  assert.equal(examplesOf('Blind')[0]?.mount.held, undefined);
});

// Failed while the copy of a part held whole in a view stood alone: its original was the view with
// it, and the copy drew the part with nothing a view gives it.
test('held whole there by the run, its copy is the example of the component that draws it', () => {
  const [atRest] = examplesOf('Slats', drawnBy(true));
  assert.equal(atRest?.code, '<Blind>Blind</Blind>');
  assert.deepEqual(atRest?.imports, ['Blind']);
});

test('drawn alone by the run, its copy stays alone', () => {
  const [atRest] = examplesOf('Slats', drawnBy(false));
  assert.equal(atRest?.code, '<Slats />');
  assert.deepEqual(atRest?.imports, ['Slats']);
});

test('a part that stands in another, may be held by one, or that code draws keeps its own stand', () => {
  const standing = (stand: Partial<IrComponent['stand']>): IrComponent => ({
    ...SLATS,
    stand: { ...SLATS.stand, ...stand },
  });
  const inside = examplesOf('Slats', undefined, [standing({ inside: 'Shutter' }), BLIND, SHUTTER]);
  assert.equal(inside[0]?.mount.held, undefined);
  const held = examplesOf('Slats', undefined, [standing({ holder: 'Shutter' }), BLIND, SHUTTER]);
  // The part that may hold it, with its own root marked there.
  assert.match(held[0]?.mount.held?.markup ?? '', /^<wd-shutter\b[^>]*><div wdSlats data-kv-scope/);
  const within = examplesOf('Slats', undefined, [standing({ within: 'Shutter' }), BLIND, SHUTTER]);
  assert.equal(within[0]?.mount.held, undefined);
});

test('the part it is held in, or drawn in, gives it the services an application gives that part', () => {
  const weather = [{ name: 'TinyWeather', from: ENTRY }];
  const giving = (one: IrComponent): IrComponent => ({
    ...one,
    stand: { ...one.stand, provides: weather },
  });
  const slats = { ...SLATS, stand: { ...SLATS.stand, holder: 'Shutter' } };
  // Failed while the stand there kept only its markup and classes: the run stood the part there
  // without the service, and the framework refused to make the part that needs it.
  assert.deepEqual(
    examplesOf('Slats', undefined, [SLATS, giving(BLIND), SHUTTER])[0]?.mount.held?.provides,
    weather,
  );
  assert.deepEqual(
    examplesOf('Slats', undefined, [slats, BLIND, giving(SHUTTER)])[0]?.mount.held?.provides,
    weather,
  );
});
