// The variants of one component's example that write its state: initial state by type, flags,
// samples, zeros, colours and node props. Every name is invented; each rule is held by two shapes.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fullerForms } from '../../../../../src/compile/domain/front/react/trial/second-phase.ts';
import {
  withColors,
  withDefaults,
  withFlags,
  withOwnRequiredColors,
  withRequiredColors,
  withSamples,
  withStrings,
  withZeros,
} from '../../../../../src/compile/domain/front/react/trial/variants.ts';
import { COLOR_SAMPLE, SRC_SAMPLE } from '../../../../../src/compile/domain/front/react/values.ts';
import { ex, unit } from '../../../fixtures/react-trial.ts';

// R2a: the opened variant writes each optional `default<X>` by its kind, every `value` the same
// text, and a controlled boolean state that has no default on. An enum or object default is not covered.

test('withDefaults: each optional default<X> by its kind, a value the text of a required value', () => {
  const disclosure = unit('Disclosure', {
    props: [
      { name: 'defaultOpen', type: 'boolean' },
      { name: 'defaultCount', type: 'number' },
      { name: 'defaultMode', type: 'string' },
      { name: 'defaultTone', type: 'enum', values: ['a', 'b'] },
      { name: 'defaults', type: 'boolean' },
    ],
  });
  assert.equal(
    withDefaults(disclosure, '<Disclosure>Disclosure</Disclosure>'),
    '<Disclosure defaultOpen defaultCount={0} defaultMode="value">Disclosure</Disclosure>',
  );
  const picker = unit('Picker', {
    props: [
      { name: 'value', type: 'string' },
      { name: 'defaultPage', type: 'number' },
    ],
  });
  assert.equal(withDefaults(picker, '<Picker />'), '<Picker value="value" defaultPage={0} />');
});

// A `value` that is a state of the component is left to its default, as React warns about a
// controlled value with no handler and about both together.

test('withDefaults: a value that is a state of the component is not written, its default is', () => {
  const root = unit('Group', {
    props: [
      { name: 'value', type: 'string' },
      { name: 'defaultValue', type: 'string' },
    ],
    pairs: [{ value: 'value', default: 'defaultValue', onChange: 'onValueChange' }],
  });
  assert.equal(withDefaults(root, '<Group />'), '<Group defaultValue="value" />');
  const bare = unit('Field', {
    props: [{ name: 'value', type: 'string' }],
    pairs: [{ value: 'value', onChange: 'onValueChange' }],
  });
  assert.equal(withDefaults(bare, '<Field />'), '<Field />');
});

// An array of strings, as the full example writes it, so a parent and its part match. An array of
// anything else, or one the full example does not write, is left out.

test('withDefaults: an array default is written as the full example writes an array of one string', () => {
  const full = (code: string) => ex(code, ['Chooser']);
  const strings = unit('Chooser', {
    props: [{ name: 'defaultPicked', type: 'array' }],
    full: full('<Chooser defaultPicked={["picked"]}>Chooser</Chooser>'),
  });
  assert.equal(
    withDefaults(strings, '<Chooser>Chooser</Chooser>'),
    '<Chooser defaultPicked={["picked"]}>Chooser</Chooser>',
  );
  const objects = unit('Chooser', {
    props: [
      { name: 'defaultRows', type: 'array' },
      { name: 'defaultTags', type: 'array' },
    ],
    full: full('<Chooser defaultRows={[{ id: 1 }]}>Chooser</Chooser>'),
  });
  assert.equal(withDefaults(objects, '<Chooser />'), '<Chooser />');
});

test('withDefaults: what the code writes already stays as it is', () => {
  const disclosure = unit('Disclosure', {
    props: [
      { name: 'defaultOpen', type: 'boolean' },
      { name: 'defaultMode', type: 'string' },
    ],
  });
  assert.equal(
    withDefaults(disclosure, '<Disclosure defaultMode="x" defaultOpen>Disclosure</Disclosure>'),
    '<Disclosure defaultMode="x" defaultOpen>Disclosure</Disclosure>',
  );
});

// What another element of the code writes is its own: a tab and its panel match by the same value.

test('withDefaults: a prop another element writes is still written on the component', () => {
  const pane = unit('Pane', { props: [{ name: 'value', type: 'string' }] });
  assert.equal(
    withDefaults(pane, '<Group><Tab value="value">Tab</Tab><Pane>Pane</Pane></Group>'),
    '<Group><Tab value="value">Tab</Tab><Pane value="value">Pane</Pane></Group>',
  );
  const item = unit('MenuItem', { props: [{ name: 'defaultOpen', type: 'boolean' }] });
  assert.equal(
    withDefaults(item, '<Menu defaultOpen onPick={() => {}}><MenuItem>Menu item</MenuItem></Menu>'),
    '<Menu defaultOpen onPick={() => {}}><MenuItem defaultOpen>Menu item</MenuItem></Menu>',
  );
});

test('withDefaults: a controlled boolean state with no default is on, one with a default is left to it', () => {
  const sheet = unit('Sheet', {
    props: [
      { name: 'open', type: 'boolean' },
      { name: 'modal', type: 'boolean' },
    ],
    pairs: [{ value: 'open', onChange: 'onOpenChange' }],
  });
  assert.equal(withDefaults(sheet, '<Sheet>Sheet</Sheet>'), '<Sheet open>Sheet</Sheet>');
  const check = unit('Check', {
    props: [
      { name: 'checked', type: 'boolean' },
      { name: 'defaultChecked', type: 'boolean' },
    ],
    pairs: [{ value: 'checked', default: 'defaultChecked', onChange: 'onCheckedChange' }],
  });
  assert.equal(withDefaults(check, '<Check />'), '<Check defaultChecked />');
  // A state whose value is no boolean is not covered.
  const pager = unit('Pager', {
    props: [{ name: 'page', type: 'number' }],
    pairs: [{ value: 'page', onChange: 'onPageChange' }],
  });
  assert.equal(withDefaults(pager, '<Pager />'), '<Pager />');
});

// R2b: `disabled` blocks like `hidden` and `inert`.

test('withFlags: disabled is no flag, beside hidden and inert', () => {
  const field = unit('Field', {
    props: [
      { name: 'disabled', type: 'boolean' },
      { name: 'required', type: 'boolean' },
    ],
  });
  assert.equal(withFlags(field, ex('<Field />', ['Field'])).code, '<Field required />');
  const button = unit('Action', {
    props: [
      { name: 'hidden', type: 'boolean' },
      { name: 'loading', type: 'boolean' },
      { name: 'disabled', type: 'boolean' },
    ],
  });
  assert.equal(withFlags(button, ex('<Action />', ['Action'])).code, '<Action loading />');
});

// R2c: optional numbers 1 too, and one more variant with every number 0.

test('withSamples: an optional number is written 1, beside the required ones, none twice', () => {
  const slider = unit('Slider', {
    props: [
      { name: 'min', type: 'number' },
      { name: 'max', type: 'number' },
    ],
  });
  assert.equal(
    withSamples(slider, ex('<Slider>Slider</Slider>', ['Slider'])).code,
    '<Slider min={1} max={1}>Slider</Slider>',
  );
  const meter = unit('Meter', {
    props: [
      { name: 'size', type: 'number' },
      { name: 'max', type: 'number', required: true },
      { name: 'label', type: 'string', required: true },
    ],
  });
  assert.equal(
    withSamples(meter, ex('<Meter size={3} max={0} label="label" />', ['Meter'])).code,
    `<Meter size={3} max={1} label="${SRC_SAMPLE}" />`,
  );
});

test('fullerForms: a required flag is on and a number 1 with its words kept, before a string is a source', () => {
  const codes = (c: ReturnType<typeof unit>, code: string): string[] =>
    fullerForms(c, ex(code, [c.name]), []).map((one) => one.example.code);
  const dialog = unit('Dialog', {
    props: [
      { name: 'open', type: 'boolean', required: true },
      { name: 'title', type: 'string', required: true },
    ],
  });
  const forms = codes(dialog, '<Dialog open={false} title="title" />');
  const kept = forms.indexOf('<Dialog open={true} title="title" />');
  assert.ok(kept >= 0, forms.join('\n'));
  assert.ok(kept < forms.indexOf(`<Dialog open={true} title="${SRC_SAMPLE}" />`));
  const gauge = unit('Gauge', {
    props: [
      { name: 'of', type: 'number', required: true },
      { name: 'unit', type: 'string', required: true },
    ],
  });
  assert.ok(codes(gauge, '<Gauge of={0} unit="unit" />').includes('<Gauge of={1} unit="unit" />'));
});

test('withZeros: every number is 0, the required ones, the optional ones and one written 1', () => {
  const meter = unit('Meter', {
    props: [
      { name: 'max', type: 'number', required: true },
      { name: 'step', type: 'number' },
      { name: 'label', type: 'string' },
    ],
  });
  assert.equal(
    withZeros(meter, ex('<Meter max={0}>Meter</Meter>', ['Meter'])).code,
    '<Meter step={0} max={0}>Meter</Meter>',
  );
  const rating = unit('Rating', {
    props: [
      { name: 'value', type: 'number' },
      { name: 'size', type: 'number', required: true },
    ],
  });
  assert.equal(
    withZeros(rating, ex('<Rating size={1} />', ['Rating'])).code,
    '<Rating value={0} size={0} />',
  );
});

// R2d: an optional node prop but `children` is written by its name in words, as a string is.

test('withStrings: an optional node prop is written by its name in words, children and required ones not', () => {
  const badge = unit('Badge', {
    props: [
      { name: 'icon', type: 'node' },
      { name: 'children', type: 'node' },
      { name: 'label', type: 'string' },
    ],
  });
  assert.equal(
    withStrings(badge, ex('<Badge />', ['Badge'])).code,
    '<Badge icon="icon" label="label" />',
  );
  const card = unit('Card', {
    props: [
      { name: 'title', type: 'node' },
      { name: 'footerNote', type: 'node' },
      { name: 'subtitle', type: 'node', required: true },
    ],
  });
  assert.equal(
    withStrings(card, ex('<Card subtitle="subtitle">Card</Card>', ['Card'])).code,
    '<Card title="title" footerNote="footer note" subtitle="subtitle">Card</Card>',
  );
});

// R2e: a required string and a state default that holds a string get the colour sample. A state
// whose value is no string is not covered.

test('withColors: a required string is the colour sample, the other props stay', () => {
  const swatch = unit('Swatch', {
    props: [
      { name: 'tone', type: 'string', required: true },
      { name: 'size', type: 'number', required: true },
      { name: 'label', type: 'string' },
    ],
  });
  assert.equal(
    withColors(swatch, ex('<Swatch tone="tone" size={0}>Swatch</Swatch>', ['Swatch'])).code,
    `<Swatch tone="${COLOR_SAMPLE}" size={0}>Swatch</Swatch>`,
  );
  const stop = unit('Stop', { props: [{ name: 'fill', type: 'string', required: true }] });
  assert.equal(
    withColors(stop, ex('<Stop fill="fill" />', ['Stop'])).code,
    `<Stop fill="${COLOR_SAMPLE}" />`,
  );
});

// A required prop of a string or an object is a colour too; the required-only form writes no state default.

test('withRequiredColors: a required union is the colour sample, no state default is written, an optional one stays', () => {
  const tile = unit('Tile', {
    props: [
      { name: 'value', type: 'union', required: true },
      { name: 'defaultColor', type: 'string' },
      { name: 'tint', type: 'union' },
    ],
    pairs: [{ value: 'color', default: 'defaultColor', onChange: 'onColorChange' }],
  });
  const code = '<Tile value="value" tint="tint">Tile</Tile>';
  assert.equal(
    withRequiredColors(tile, ex(code, ['Tile'])).code,
    `<Tile value="${COLOR_SAMPLE}" tint="tint">Tile</Tile>`,
  );
  assert.equal(
    withColors(tile, ex(code, ['Tile'])).code,
    `<Tile defaultColor="${COLOR_SAMPLE}" value="${COLOR_SAMPLE}" tint="tint">Tile</Tile>`,
  );
  const dot = unit('Dot', { props: [{ name: 'fill', type: 'string', required: true }] });
  assert.equal(
    withRequiredColors(dot, ex('<Dot fill="fill" />', ['Dot'])).code,
    `<Dot fill="${COLOR_SAMPLE}" />`,
  );
  assert.equal(
    withOwnRequiredColors({ ...tile, opening: '<Tile value="value">' }).opening,
    `<Tile value="${COLOR_SAMPLE}">`,
  );
});

test('withColors: a state default of a string, or a string or an object, is the colour sample; any other is not', () => {
  const picker = unit('Picker', {
    props: [{ name: 'defaultValue', type: 'union' }],
    pairs: [{ value: 'value', default: 'defaultValue', onChange: 'onChange' }],
  });
  assert.equal(
    withColors(picker, ex('<Picker />', ['Picker'])).code,
    `<Picker defaultValue="${COLOR_SAMPLE}" />`,
  );
  // A wrapper of the chain: its default is a plain string.
  const area = unit('PickerArea', {
    props: [{ name: 'defaultColor', type: 'string' }],
    pairs: [{ value: 'color', default: 'defaultColor', onChange: 'onColorChange' }],
  });
  assert.equal(
    withColors(area, ex('<PickerArea>Picker area</PickerArea>', ['PickerArea'])).code,
    `<PickerArea defaultColor="${COLOR_SAMPLE}">Picker area</PickerArea>`,
  );
  const untouched = [
    // A boolean pair, a number pair and a default the code writes already.
    unit('Fold', {
      props: [{ name: 'defaultOpen', type: 'boolean' }],
      pairs: [{ value: 'open', default: 'defaultOpen', onChange: 'onOpenChange' }],
    }),
    unit('Stepper', {
      props: [{ name: 'defaultStep', type: 'number' }],
      pairs: [{ value: 'step', default: 'defaultStep', onChange: 'onStepChange' }],
    }),
  ];
  for (const c of untouched) {
    const code = `<${c.name} />`;
    assert.equal(withColors(c, ex(code, [c.name])).code, code);
  }
  const written = ex('<Picker defaultValue="mine" />', ['Picker']);
  assert.equal(withColors(picker, written).code, written.code);
});
