import assert from 'node:assert/strict';
import { test } from 'node:test';
import { typedValue } from '../../../src/kit/domain/base/value-types.ts';
import { hslToSrgb, oklchToSrgb } from '../../../src/kit/domain/color-space.ts';

const color = (components: [number, number, number], alpha?: number) => ({
  type: 'color',
  value: { colorSpace: 'srgb', components, ...(alpha === undefined ? {} : { alpha }) },
});

test('a colour is read from hex, rgb, hsl and oklch as sRGB', () => {
  assert.deepEqual(typedValue('--a-c', '#ff0000'), color([1, 0, 0]));
  assert.deepEqual(typedValue('--a-c', '#0f0'), color([0, 1, 0]));
  assert.deepEqual(typedValue('--a-c', '#0000ff80'), color([0, 0, 1], 0.501961));
  assert.deepEqual(typedValue('--a-c', 'rgb(255, 0, 0)'), color([1, 0, 0]));
  assert.deepEqual(typedValue('--a-c', 'rgba(0, 0, 255, 0.5)'), color([0, 0, 1], 0.5));
  assert.deepEqual(typedValue('--a-c', 'rgb(0 100% 0 / 25%)'), color([0, 1, 0], 0.25));
  assert.deepEqual(typedValue('--a-c', 'hsl(0 100% 50%)'), color([1, 0, 0]));
  const warm = hslToSrgb(30, 60, 40, 0.5);
  assert.deepEqual(typedValue('--a-c', 'hsla(30deg, 60%, 40%, 0.5)'), color(warm.components, 0.5));
  const blue = oklchToSrgb(0.5, 0.1, 250);
  assert.deepEqual(typedValue('--a-c', 'oklch(0.5 0.1 250)'), color(blue.components));
  const grey = oklchToSrgb(0.5, 0, 0);
  assert.deepEqual(typedValue('--a-c', 'oklch(50% 0 none)'), color(grey.components));
});

test('a colour that is not one value of sRGB, HSL or OKLCH is left out', () => {
  for (const text of [
    'red',
    '#12',
    '#12345',
    'rgb(1, 2)',
    'rgb(var(--a-x) 0 0)',
    'color-mix(in srgb, #fff 50%, #000)',
    'hsl(0 100 50)',
    'oklch(0.5 0.1)',
    'var(--a-c)',
  ]) {
    assert.equal(typedValue('--a-c', text), undefined, text);
  }
});

test('a single px or rem length is a dimension; a bare number, a calc and a pair are not', () => {
  assert.deepEqual(typedValue('--a-gap', '8px'), {
    type: 'dimension',
    value: { value: 8, unit: 'px' },
  });
  assert.deepEqual(typedValue('--a-gap', '-0.25rem'), {
    type: 'dimension',
    value: { value: -0.25, unit: 'rem' },
  });
  assert.deepEqual(typedValue('--a-gap', '.5rem'), {
    type: 'dimension',
    value: { value: 0.5, unit: 'rem' },
  });
  for (const text of ['0', '1.5', '50%', '2em', 'calc(1px + 2px)', '8px 4px', 'var(--a-x)']) {
    assert.equal(typedValue('--a-gap', text), undefined, text);
  }
});

test('a duration is a number of ms or s', () => {
  assert.deepEqual(typedValue('--a-speed', '200ms'), {
    type: 'duration',
    value: { value: 200, unit: 'ms' },
  });
  assert.deepEqual(typedValue('--a-speed', '.3s'), {
    type: 'duration',
    value: { value: 0.3, unit: 's' },
  });
  assert.equal(typedValue('--a-speed', '3m'), undefined);
});

test('a cubic-bezier is four numbers with x from 0 to 1', () => {
  assert.deepEqual(typedValue('--a-ease', 'cubic-bezier(0.2, 0, 0, 1)'), {
    type: 'cubicBezier',
    value: [0.2, 0, 0, 1],
  });
  assert.equal(typedValue('--a-ease', 'cubic-bezier(1.2, 0, 0, 1)'), undefined);
  assert.equal(typedValue('--a-ease', 'cubic-bezier(0.2, 0, 0)'), undefined);
  assert.equal(typedValue('--a-ease', 'ease-in'), undefined);
});

test('a shadow is a list of layers, each with its colour, an optional inset and 2 to 4 lengths', () => {
  const black = { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.2 };
  const zero = { value: 0, unit: 'px' };
  assert.deepEqual(typedValue('--a-lift', '0 1px 3px rgba(0, 0, 0, 0.2), inset 0 0 2px 1px #000'), {
    type: 'shadow',
    value: [
      {
        color: black,
        offsetX: zero,
        offsetY: { value: 1, unit: 'px' },
        blur: { value: 3, unit: 'px' },
        spread: zero,
      },
      {
        color: { colorSpace: 'srgb', components: [0, 0, 0] },
        offsetX: zero,
        offsetY: zero,
        blur: { value: 2, unit: 'px' },
        spread: { value: 1, unit: 'px' },
        inset: true,
      },
    ],
  });
  assert.deepEqual(typedValue('--a-lift', '#000 1px 2px'), {
    type: 'shadow',
    value: [
      {
        color: { colorSpace: 'srgb', components: [0, 0, 0] },
        offsetX: { value: 1, unit: 'px' },
        offsetY: { value: 2, unit: 'px' },
        blur: zero,
        spread: zero,
      },
    ],
  });
  // A single length is a dimension, never a shadow.
  for (const text of ['none', '0 1px 3px', '0 1px 3px black', '0 1px 3px var(--a-c)']) {
    assert.equal(typedValue('--a-lift', text), undefined, text);
  }
});

test('a colour as the browser writes one it mixed: color() in srgb, alone and in a shadow', () => {
  const mixed = { colorSpace: 'srgb', components: [0.1, 0.2, 0.3], alpha: 0.5 };
  const text = 'color(srgb 0.1 0.2 0.3 / 0.5)';
  assert.deepEqual(typedValue('--a-ink', text), { type: 'color', value: mixed });
  const px = (value: number): unknown => ({ value, unit: 'px' });
  assert.deepEqual(typedValue('--a-lift', `${text} 0px 1px 2px 0px`), {
    type: 'shadow',
    value: [{ color: mixed, offsetX: px(0), offsetY: px(1), blur: px(2), spread: px(0) }],
  });
  assert.equal(typedValue('--a-ink', 'color(display-p3 0.1 0.2 0.3)'), undefined);
});

test('a weight is an integer from 1 to 1000 in a name that holds weight or weights', () => {
  assert.deepEqual(typedValue('--a-body-weight', '500'), { type: 'fontWeight', value: 500 });
  assert.equal(typedValue('--a-opacity', '500'), undefined);
  assert.equal(typedValue('--a-weights-bold', '700')?.type, 'fontWeight');
  assert.equal(typedValue('--a-body-weight', '1500'), undefined);
  assert.equal(typedValue('--a-body-weight', '0.5'), undefined);
  assert.equal(typedValue('--a-body-weight', 'bold'), undefined);
});

// Left out before: most themes write a line height as a plain number.
test('a line height is a number up to 4 in a name that holds line-height or line-heights', () => {
  assert.deepEqual(typedValue('--a-line-height-lg', '1.5'), { type: 'number', value: 1.5 });
  assert.equal(typedValue('--a-line-heights-short', '1.375')?.type, 'number');
  assert.equal(typedValue('--a-line-height', '24'), undefined);
  assert.equal(typedValue('--a-opacity', '0.5'), undefined);
});

test('a font family is a list of names in a name that ends in font or holds family or fonts', () => {
  assert.deepEqual(typedValue('--a-body-font', 'Inter, "Helvetica Neue", sans-serif'), {
    type: 'fontFamily',
    value: ['Inter', 'Helvetica Neue', 'sans-serif'],
  });
  assert.deepEqual(typedValue('--a-brand-family', 'Roboto'), {
    type: 'fontFamily',
    value: ['Roboto'],
  });
  assert.deepEqual(typedValue('--a-font-family-headings', '-apple-system, Segoe UI,\n    serif'), {
    type: 'fontFamily',
    value: ['-apple-system', 'Segoe UI', 'serif'],
  });
  assert.equal(typedValue('--a-fonts-body', 'Inter, serif')?.type, 'fontFamily');
  assert.equal(typedValue('--a-body-style', 'Inter, sans-serif'), undefined);
  for (const text of ['500 1rem/1.5 Inter', 'var(--a-x), serif', 'Inter, calc(1)']) {
    assert.equal(typedValue('--a-body-font', text), undefined, text);
  }
});
