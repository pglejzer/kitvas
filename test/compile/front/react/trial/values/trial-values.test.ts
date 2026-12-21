// Phase two's last forms of what a component writes and holds: React's key, each other value of a
// required enum, the value an error names, and what stands in the place of its elements. Every name
// is invented; each rule is held by two shapes.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../../../src/compile/domain/described.ts';
import { chosenExamples } from '../../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import {
  CLEAN,
  type Draw,
  drawing,
  EMPTY,
  ex,
  played,
  THREW,
  triedOf,
  unit,
  untilDone,
} from '../../../../fixtures/react-trial.ts';

const keptBy = (kit: DescribedComponent[], draw: Draw, name: string): string | undefined =>
  chosenExamples(kit, untilDone(kit, draw), new Set()).get(name)?.code;

/** A component whose required children are elements: `count` empty ones stand in it. */
const holding = (name: string, count: number, over: Partial<DescribedComponent> = {}) => {
  const alone = ex(`<${name}>${'<span />'.repeat(count)}</${name}>`, [name]);
  return unit(name, {
    props: [{ name: 'children', type: count === 1 ? 'element' : 'array', required: true }],
    example: alone,
    alone,
    bare: null,
    ...over,
  });
};

/** Shown with an error: it landed, and the page is not clean. */
const warned: Draw = (name) => drawing({ shown: true, tags: { [name]: 'div' }, drawn: [name] });

// A package may read an item's id from React's key, and React asks one of each element of a list.

test('values: a component that showed in a chain is tried there with a key', () => {
  const kit = [unit('Tree'), unit('Knot')];
  const draw: Draw = (name, variant) => {
    if (name === 'Tree') return drawing({ shown: true, clean: true, provides: { Tree: [1] } });
    if (variant.chain.length === 0) return drawing({ missing: [1] });
    return variant.example.code.includes('<Knot key=') ? CLEAN : warned(name, variant);
  };
  assert.equal(keptBy(kit, draw, 'Knot'), '<Tree><Knot key="Knot">Knot</Knot></Tree>');
});

test('values: a component that showed holding elements is tried with a key on it and on each of them', () => {
  const kit = [holding('Pile', 2)];
  const draw: Draw = (name, variant) =>
    variant.example.code.includes('<span key=') ? CLEAN : warned(name, variant);
  assert.equal(
    keptBy(kit, draw, 'Pile'),
    '<Pile key="Pile"><span key="0" /><span key="1" /></Pile>',
  );
});

// A required enum is written by its default or first value: each other value may be the one that draws.

test('values: a component is tried with each other value of its own required enum', () => {
  const alone = ex('<Wheel format="hex" />', ['Wheel']);
  const wheel = unit('Wheel', {
    props: [{ name: 'format', type: 'enum', values: ['hex', 'rgba', 'hsla'], required: true }],
    opening: null,
    example: alone,
    alone,
    bare: null,
  });
  // It shows with the first value and draws nothing.
  const draw: Draw = (_name, variant) =>
    variant.example.code === '<Wheel format="hsla" />' ? CLEAN : EMPTY;
  assert.deepEqual(
    played([wheel], draw).rounds.map((round) => round.get('Wheel')),
    [
      [
        { example: ex('<Wheel format="rgba" />', ['Wheel']), chain: [] },
        { example: ex('<Wheel format="hsla" />', ['Wheel']), chain: [] },
      ],
    ],
  );
  assert.equal(keptBy([wheel], draw, 'Wheel'), '<Wheel format="hsla" />');
});

test('values: a component is tried with each other value of its wrapper’s required enum, once in the chain', () => {
  const alone = ex('<Era view="day">Era</Era>', ['Era']);
  const kit = [
    unit('Era', {
      props: [{ name: 'view', type: 'enum', values: ['day', 'month', 'year'], required: true }],
      opening: '<Era view="day">',
      example: alone,
      alone,
      bare: null,
    }),
    unit('Sheet'),
  ];
  const inEra = (view: string): string => `<Era view="${view}"><Sheet>Sheet</Sheet></Era>`;
  const drawnAt =
    (view: string): Draw =>
    (name, variant) => {
      if (name === 'Era') return drawing({ shown: true, clean: true, provides: { Era: [5] } });
      if (variant.chain.length === 0) return drawing({ missing: [5] });
      return variant.example.code === inEra(view) ? CLEAN : EMPTY;
    };
  const others = triedOf(kit, drawnAt('none'), 'Sheet').filter(
    (variant) => variant.chain.length > 0 && !variant.example.code.includes('view="day"'),
  );
  assert.deepEqual(others, [
    { example: ex(inEra('month'), ['Era', 'Sheet']), chain: ['Era'] },
    { example: ex(inEra('year'), ['Era', 'Sheet']), chain: ['Era'] },
  ]);
  assert.equal(keptBy(kit, drawnAt('year'), 'Sheet'), inEra('year'));
});

// An error that names a value of an optional enum, as a whole word, asks for it.

test('values: the value of an optional enum an error names is written, on a wrapper or on the component', () => {
  const flow = unit('Flow', {
    props: [{ name: 'axis', type: 'enum', values: ['horizontal', 'vertical'] }],
  });
  const needs =
    (code: string, error: string): Draw =>
    (name, variant) =>
      name === 'Flow' || variant.example.code === code
        ? CLEAN
        : { ...warned(name, variant), errors: [error] };
  const inFlow = '<Flow axis="vertical"><FlowBody>Flow body</FlowBody></Flow>';
  const kit = [flow, unit('FlowBody')];
  assert.equal(
    keptBy(kit, needs(inFlow, 'A body stands in a vertical flow only.'), 'FlowBody'),
    inFlow,
  );
  // A longer word that holds the value names nothing.
  for (const { example } of triedOf(kit, needs('', 'It is drawn vertically.'), 'FlowBody')) {
    assert.ok(!example.code.includes(' axis='), example.code);
  }

  const mark = unit('Mark', { props: [{ name: 'kind', type: 'enum', values: ['dot', 'count'] }] });
  const counted = '<Mark kind="count">Mark</Mark>';
  assert.equal(keptBy([mark], needs(counted, 'Set kind to "count".'), 'Mark'), counted);
});

// The empty elements of its required children give way to what the kit draws.

test('values: a group that holds elements is tried holding the chosen example of its name parent', () => {
  const kit = [unit('Bar'), holding('BarGroup', 1)];
  const whole = '<BarGroup><Bar>Bar</Bar></BarGroup>';
  const draw: Draw = (name, variant) =>
    name === 'Bar' || variant.example.code === whole ? CLEAN : THREW;
  assert.deepEqual(
    triedOf(kit, draw, 'BarGroup').find((variant) => variant.example.code === whole),
    { example: ex(whole, ['BarGroup', 'Bar']), chain: [] },
  );
  assert.equal(keptBy(kit, draw, 'BarGroup'), whole);
});

test('values: inside a wrapper it holds what the wrapper’s chosen example holds, one child for each place', () => {
  const choices = ex('<Choices><Pick>Pick</Pick><Pick wide>Pick</Pick></Choices>', [
    'Choices',
    'Pick',
  ]);
  for (const count of [1, 2]) {
    const kit = [unit('Choices', { example: choices, alone: choices }), holding('Branch', count)];
    const held = ['<Pick>Pick</Pick>', '<Pick wide>Pick</Pick>'].slice(0, count).join('');
    const whole = `<Choices><Branch>${held}</Branch></Choices>`;
    const draw: Draw = (name, variant) => {
      if (name === 'Choices') {
        return drawing({ shown: true, clean: true, provides: { Choices: [6] } });
      }
      if (variant.chain.length === 0) return drawing({ missing: [6] });
      return variant.example.code === whole ? CLEAN : EMPTY;
    };
    assert.equal(keptBy(kit, draw, 'Branch'), whole);
  }
});

test('values: in its name chain it holds the first component that draws a button', () => {
  const kit = [unit('Chip'), unit('Press'), unit('Pane'), holding('PaneClose', 1)];
  const whole = '<Pane><PaneClose><Press>Press</Press></PaneClose></Pane>';
  const draw: Draw = (name, variant) => {
    if (name !== 'PaneClose') {
      const tag = name === 'Press' ? 'button' : 'div';
      return drawing({ shown: true, clean: true, tags: { [name]: tag }, drawn: [name] });
    }
    return variant.example.code === whole ? CLEAN : THREW;
  };
  assert.equal(keptBy(kit, draw, 'PaneClose'), whole);
});
