// What a catalog page reads of Vue's `provide` and `inject` (`client/frame/page/react/contexts.ts`)
// and notes of what a `mounted` hook gives the page (`client/frame/page/react/effects.ts`), on a real catalog of invented Vue parts that run on React. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { InspectReport } from '../../../../../src/checks/ports/browser.ts';
import { NO_BROWSER } from '../../../../checks/adapters/site.ts';
import { tempProject } from '../../../../render/helpers/temp-project.ts';
import { part, partsPage } from './parts-page.ts';

const TEST_MS = 120_000;

/**
 * `Bay` provides the lane, a symbol, `Quay` draws one, and `Crate` throws without the lane. `Press` provides the ink, a
 * string, through its option; `Label` reads it with a default, after a symbol that says nothing of
 * itself; `Stamp` reads the ink, then the lane, through its option; `Hoist` looks for the lane itself
 * among what its instance is provided. `Sign` reads what the application
 * provides. `Dye` is a React part that reads a context of React's. `Buoy` listens on its parent and
 * observes its own size once mounted.
 */
const PARTS = [
  '',
  "import { createContext, useContext } from 'react';",
  "import { getCurrentInstance, h, inject, onMounted, provide, shallowRef } from 'vue';",
  "import { app, onReact } from 'kitvas-vue';",
  '',
  "const LANE = Symbol('lane');",
  "app.provide('site', 'home');",
  '',
  'const OwnBay = {',
  "  name: 'Bay',",
  '  setup(_: unknown, { slots }) {',
  "    provide(LANE, 'north');",
  "    return () => h('ul', slots.default?.());",
  '  },',
  '};',
  'export const Bay = onReact(OwnBay);',
  '',
  'export const Quay = onReact({',
  "  name: 'Quay',",
  '  setup: (_: unknown, { slots }) => () => h(OwnBay, null, slots),',
  '});',
  '',
  'export const Crate = onReact({',
  "  name: 'Crate',",
  '  setup(_: unknown, { slots }) {',
  "    if (inject(LANE) === undefined) throw new Error('Could not find the lane.');",
  "    return () => h('li', slots.default?.());",
  '  },',
  '});',
  '',
  'export const Press = onReact({',
  "  name: 'Press',",
  "  provide: { ink: 'red' },",
  "  setup: (_: unknown, { slots }) => () => h('div', slots.default?.()),",
  '});',
  '',
  'export const Label = onReact({',
  "  name: 'Label',",
  '  setup() {',
  '    inject(Symbol(), null);',
  "    const ink = inject('ink', 'plain');",
  "    return () => h('span', ink);",
  '  },',
  '});',
  '',
  'export const Stamp = onReact({',
  "  name: 'Stamp',",
  "  inject: { ink: { default: 'plain' }, lane: { from: LANE, default: null } },",
  "  setup: () => () => h('b', 'Stamp'),",
  '});',
  '',
  'export const Hoist = onReact({',
  "  name: 'Hoist',",
  '  setup() {',
  '    const { provides } = getCurrentInstance() as unknown as { provides: object };',
  "    const found = LANE in provides ? 'yes' : 'no';",
  "    return () => h('b', found);",
  '  },',
  '});',
  '',
  'export const Sign = onReact({',
  "  name: 'Sign',",
  '  setup() {',
  "    const site = inject('site');",
  "    return () => h('em', site);",
  '  },',
  '});',
  '',
  'export const Buoy = onReact({',
  "  name: 'Buoy',",
  '  setup() {',
  '    const box = shallowRef<HTMLElement | null>(null);',
  '    onMounted(() => {',
  "      box.value?.parentElement?.addEventListener('click', () => {});",
  '      if (box.value) new ResizeObserver(() => {}).observe(box.value);',
  '    });',
  "    return () => h('div', { ref: box }, 'Buoy');",
  '  },',
  '});',
  '',
  "const DyeContext = createContext('grey');",
  'export function Dye(rest: Record<string, unknown>) {',
  "  return createElement('i', rest, useContext(DyeContext));",
  '}',
  '',
].join('\n');

const look = partsPage(
  PARTS,
  [
    part(
      'Bay',
      { code: '<Bay><Crate>Apples</Crate></Bay>', imports: ['Bay', 'Crate'] },
      { code: '<Bay><Press><Label /></Press></Bay>', imports: ['Bay', 'Press', 'Label'] },
      { code: '<Bay><Dye /></Bay>', imports: ['Bay', 'Dye'] },
    ),
    part(
      'Quay',
      { code: '<Quay><Crate>Plums</Crate></Quay>', imports: ['Quay', 'Crate'] },
      {
        code: '<Press><Quay><Crate>Figs</Crate></Quay></Press>',
        imports: ['Press', 'Quay', 'Crate'],
      },
    ),
    part('Crate', { code: '<Crate>Pears</Crate>', imports: ['Crate'] }),
    part(
      'Press',
      { code: '<Press><Label /></Press>', imports: ['Press', 'Label'] },
      { code: '<Press><Stamp /></Press>', imports: ['Press', 'Stamp'] },
    ),
    part('Label', { code: '<Label />', imports: ['Label'] }),
    part('Stamp', { code: '<Stamp />', imports: ['Stamp'] }),
    part(
      'Hoist',
      { code: '<Hoist />', imports: ['Hoist'] },
      { code: '<Bay><Hoist /></Bay>', imports: ['Bay', 'Hoist'] },
    ),
    part('Sign', { code: '<Sign />', imports: ['Sign'] }),
    part('Dye', { code: '<Dye />', imports: ['Dye'] }),
    part('Buoy', { code: '<Buoy />', imports: ['Buoy'] }),
  ],
  tempProject(['vue']),
);

const readsOf = (report: InspectReport | undefined) => ({
  missing: report?.contexts.missing,
  misses: report?.contexts.misses,
  provides: report?.contexts.provides,
});

/** The ids of the lane and the ink, each from the page of the part that provides it. */
async function keys(): Promise<{ lane: number; ink: number } | undefined> {
  const bay = await look('Bay.1');
  if (bay === undefined) return undefined;
  const press = await look('Press.1');
  const [lane, ink] = [bay.contexts.provides.Bay?.[0], press?.contexts.provides.Press?.[0]];
  assert.ok(lane !== undefined && ink !== undefined && lane !== ink);
  return { lane, ink };
}

// Failed while the bay alone was listed: nothing said that a quay gives what its bay does.
test('a key a part provides that another one draws is listed under the one the example writes too', {
  timeout: TEST_MS,
}, async (t) => {
  const ids = await keys();
  if (ids === undefined) return t.skip(NO_BROWSER);
  const quay = await look('Quay.1');
  assert.deepEqual(quay?.contexts.provides, { Bay: [ids.lane] });
  assert.deepEqual(quay?.contexts.through, { Quay: [ids.lane] });
  assert.deepEqual((await look('Bay.1'))?.contexts.through, {});
  // Written inside another part, which draws it from a node of Vue's: never under that outer one.
  assert.deepEqual((await look('Quay.2'))?.contexts.through, { Quay: [ids.lane] });
});

test('an inject with nothing above is missed under the id its provider has on another page', {
  timeout: TEST_MS,
}, async (t) => {
  const ids = await keys();
  if (ids === undefined) return t.skip(NO_BROWSER);
  const { lane, ink } = ids;
  const crate = await look('Crate.1');
  // Its setup throws, so it draws nothing and the page hears why, as with Vue itself.
  assert.match(crate?.errors.join('\n') ?? '', /Could not find the lane/);
  assert.deepEqual(readsOf(crate), { missing: [lane], misses: { Crate: [lane] }, provides: {} });
  // One that draws its default misses it too; a symbol with no description is left out.
  const label = await look('Label.1');
  assert.equal(label?.example, 'shown');
  assert.deepEqual(readsOf(label), { missing: [ink], misses: { Label: [ink] }, provides: {} });
  assert.deepEqual((await look('Stamp.1'))?.contexts.missing, [ink, lane]);
  assert.deepEqual(readsOf(await look('Hoist.1')), {
    missing: [lane],
    misses: { Hoist: [lane] },
    provides: {},
  });
  assert.deepEqual((await look('Hoist.2'))?.contexts.missing, []);
  // The application provides it.
  assert.deepEqual(readsOf(await look('Sign.1')), { missing: [], misses: {}, provides: {} });
});

test('a key is provided by the nearest part, and missed by every part around its reader', {
  timeout: TEST_MS,
}, async (t) => {
  const ids = await keys();
  if (ids === undefined) return t.skip(NO_BROWSER);
  const { lane, ink } = ids;
  assert.deepEqual(readsOf(await look('Bay.2')), {
    missing: [],
    misses: {},
    provides: { Bay: [lane], Press: [ink] },
  });
  assert.deepEqual(readsOf(await look('Press.2')), {
    missing: [lane],
    misses: { Press: [lane], Stamp: [lane] },
    provides: { Press: [ink] },
  });
  // A part inside another is read under its own name.
  assert.deepEqual((await look('Bay.1'))?.contexts.rendered, { Bay: 'ul', Crate: 'li' });
});

test("a context of React's is still read beside them, under an id of its own", {
  timeout: TEST_MS,
}, async (t) => {
  const ids = await keys();
  if (ids === undefined) return t.skip(NO_BROWSER);
  const alone = await look('Dye.1');
  const [dye] = alone?.contexts.missing ?? [];
  assert.ok(dye !== undefined && dye !== ids.lane && dye !== ids.ink);
  assert.deepEqual(readsOf(await look('Bay.3')), {
    missing: [dye],
    misses: { Bay: [dye], Dye: [dye] },
    provides: { Bay: [ids.lane] },
  });
});

// Failed while the hooks ran after the effect with no component at work: nothing was noted.
test('a listener and an observer a `mounted` hook gives the page are noted under the component, and fired', {
  timeout: TEST_MS,
}, async (t) => {
  const buoy = await look('Buoy.1');
  if (buoy === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(buoy.effects.Buoy?.toSorted(), ['listens:click', 'observes:resize']);
  const fired = await look('Buoy.1', { act: { fire: true } });
  assert.deepEqual(fired?.effects.Buoy?.toSorted(), [
    'fired:click',
    'fired:resize',
    'listens:click',
    'observes:resize',
  ]);
});

test('a page kept loaded forgets what the example before provided and missed', {
  timeout: TEST_MS,
}, async (t) => {
  const ids = await keys();
  if (ids === undefined) return t.skip(NO_BROWSER);
  const { ink } = ids;
  await look('Bay.1', { warm: '1' });
  const label = await look('Label.1', { warm: '1' });
  assert.deepEqual(readsOf(label), { missing: [ink], misses: { Label: [ink] }, provides: {} });
  const press = await look('Press.1', { warm: '1' });
  assert.deepEqual(readsOf(press), { missing: [], misses: {}, provides: { Press: [ink] } });
});
