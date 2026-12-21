import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type BrowserRules,
  runRules,
  VISIT_RULES,
  type VisitInput,
} from '../../../src/checks/index.ts';
import { node, page, visit } from './facts.ts';

const stateContrast = VISIT_RULES.filter((entry) => entry.id === 'a11y/state-contrast');
const RULES: BrowserRules = { visit: stateContrast, states: [], deep: [], deepWidth: [] };

/** A hover whose white text falls on a white ground: always under its minimum. */
const failing = (at: number) => ({
  node: at,
  state: 'hover' as const,
  on: false,
  name: `Action ${at}`,
  texts: [{ node: at, ink: '#ffffffff', ground: '#ffffffff', large: false, unsure: false }],
  fill: null,
});

/** One visit with a node for each id; `components` says which ids are a kit component's. */
function visitOf(
  ids: (string | null)[],
  components: [string, string][],
  props: Record<string, string | null> = {},
): VisitInput {
  const facts = page(
    ids.map((ks) => node({ ks, ownKs: ks !== null })),
    { states: ids.map((_, at) => failing(at)) },
  );
  return visit(facts, {
    seen: { components: new Map(components) },
    report: {
      usage: components.map(([id, component]) => ({ id, component, props })),
    },
  });
}

test('eleven failing hovers of one kit component are one review with the kit hint', () => {
  const ids = Array.from({ length: 11 }, (_, at) => `sections/Plans:Button${at}`);
  const found = runRules(
    [
      visitOf(
        ids,
        ids.map((id) => [id, 'Button']),
      ),
    ],
    RULES,
  );
  assert.equal(found.length, 1);
  assert.equal(found[0]?.severity, 'review');
  assert.deepEqual(found[0]?.hint, {
    key: 'checkHint.kitInternal',
    params: { component: 'Button' },
  });
});

test('the collapse is one finding for each kit component, in the order they came', () => {
  const buttons = ['sections/Plans:Button0', 'sections/Plans:Button1'];
  const tabs = ['sections/Plans:Tab0', 'sections/Plans:Tab1'];
  const found = runRules(
    [
      visitOf(
        [...buttons, ...tabs],
        [
          ...buttons.map((id): [string, string] => [id, 'Button']),
          ...tabs.map((id): [string, string] => [id, 'Tabs']),
        ],
      ),
    ],
    RULES,
  );
  assert.deepEqual(
    found.map((f) => [f.element, f.severity]),
    [
      ['sections/Plans:Button0', 'review'],
      ['sections/Plans:Tab0', 'review'],
    ],
  );
});

test('twin: controls of the draft keep a fix each, and so do kit controls the draft styles', () => {
  const own = runRules([visitOf([null, null, null], [])], RULES);
  assert.deepEqual(
    own.map((f) => f.severity),
    ['fix', 'fix', 'fix'],
  );
  const ids = ['sections/Plans:Button0', 'sections/Plans:Button1'];
  const styled = runRules(
    [
      visitOf(
        ids,
        ids.map((id): [string, string] => [id, 'Button']),
        { className: 'plans__on' },
      ),
    ],
    RULES,
  );
  assert.deepEqual(
    styled.map((f) => f.severity),
    ['fix', 'fix'],
  );
});

test('failing hovers of kit controls inside a kit component the draft styles are still one review', () => {
  const shell = 'sections/Plans:Layout';
  const buttons = ['sections/Plans:Layout/Button0', 'sections/Plans:Layout/Button1'];
  const facts = page(
    [
      node({ ks: shell, ownKs: true }),
      ...buttons.map((ks) => node({ ks, ownKs: true, parent: 0 })),
    ],
    { states: [failing(1), failing(2)] },
  );
  const input = visit(facts, {
    seen: {
      components: new Map([
        [shell, 'Layout'],
        ...buttons.map((id): [string, string] => [id, 'Button']),
      ]),
    },
    report: {
      usage: [
        { id: shell, component: 'Layout', props: { className: 'plans__shell' } },
        ...buttons.map((id) => ({ id, component: 'Button', props: {} })),
      ],
    },
  });
  const found = runRules([input], RULES);
  assert.deepEqual(
    found.map((f) => [f.element, f.severity]),
    [[buttons[0], 'review']],
  );
});

test('the collapse is within one visit: the same component in two visits is one finding in each', () => {
  const ids = ['sections/Plans:Button0', 'sections/Plans:Button1'];
  const components = ids.map((id): [string, string] => [id, 'Button']);
  const found = runRules([visitOf(ids, components), visitOf(ids, components)], RULES);
  assert.equal(found.length, 2);
});
