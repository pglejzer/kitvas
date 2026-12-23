// The last variants of phase two: the component written from its types alone (alone and in its
// family's wrappers, the second with its flags on), and one with a polymorphic prop as a `div`.
// Every name is invented; each rule is held by two shapes.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Draw, ex, THREW, triedOf, unit } from '../../../fixtures/react-trial.ts';

/** Nothing ever draws: every variant of the trial is asked, in order. */
const never: Draw = () => THREW;

const codesOf = (kit: Parameters<typeof triedOf>[0], name: string): string[] =>
  triedOf(kit, never, name).map((one) => one.example.code);

test('a component written from its types alone is tried, the second form with its flags on, after the others', () => {
  const gauge = unit('Gauge', {
    props: [{ name: 'compact', type: 'boolean' }],
    last: [
      ex('<Gauge data={[1]} />', ['Gauge']),
      ex('<Gauge data={[1]} note="note" />', ['Gauge']),
    ],
  });
  const codes = codesOf([gauge], 'Gauge');
  const required = codes.indexOf('<Gauge data={[1]} />');
  const optional = codes.indexOf('<Gauge compact data={[1]} note="note" />');
  assert.notEqual(required, -1);
  assert.equal(optional > required, true);
  assert.equal(codes.indexOf('<Gauge>Gauge</Gauge>') < required, true);
  // In the family's wrappers too.
  const board = unit('Board');
  const part = unit('BoardGauge', { last: [ex('<BoardGauge data={[1]} />', ['BoardGauge'])] });
  assert.equal(
    codesOf([board, part], 'BoardGauge').some(
      (code) => code.startsWith('<Board>') && code.includes('<BoardGauge data={[1]} />'),
    ),
    true,
  );
});

test('a component with no types-alone form and no polymorphic prop is offered neither', () => {
  const plain = unit('Plain', { last: [] });
  const codes = codesOf([plain], 'Plain');
  assert.equal(
    codes.some((code) => code.includes('"div"')),
    false,
  );
  assert.deepEqual(
    codes.filter((code) => code.includes('data=')),
    [],
  );
});

test('a component with a polymorphic prop is tried with that prop a div, alone and in its family', () => {
  const title = unit('Title', { polymorphic: { prop: 'as' } });
  assert.equal(codesOf([title], 'Title').includes('<Title as="div">Title</Title>'), true);
  const shell = unit('Shell');
  const slot = unit('ShellSlot', { polymorphic: { prop: 'component' } });
  const codes = codesOf([shell, slot], 'ShellSlot');
  assert.equal(codes.includes('<ShellSlot component="div">Shell slot</ShellSlot>'), true);
  assert.equal(
    codes.some((code) => code.startsWith('<Shell>') && code.includes('component="div"')),
    true,
  );
});
