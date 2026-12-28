import assert from 'node:assert/strict';
import { test } from 'node:test';
import { proposeScale } from '../../../../src/checks/domain/scan/scale.ts';
import {
  type StyleCounts,
  StyleCountsSchema,
  sumCounts,
} from '../../../../src/checks/domain/scan/style-counts.ts';
import { cssVarName, flattenTokens } from '../../../../src/kit/index.ts';

const tally = (...pairs: [string, number][]) => pairs.map(([value, count]) => ({ value, count }));
const counts = (over: Partial<StyleCounts> = {}): StyleCounts => ({
  spacing: [],
  radii: [],
  shadows: [],
  sizes: [],
  ...over,
});
const token = (path: string, type = 'dimension') => ({
  name: cssVarName(path.split('.')),
  type,
});
const shadow = (blur: number) => `rgba(0, 0, 0, 0.1) 0px 4px ${blur}px 0px`;

/** The values of the dimension tokens of one proposed group, in px, by name. */
function pxOf(group: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [name, entry] of Object.entries(group as Record<string, unknown>)) {
    if (name.startsWith('$')) continue;
    out[name] = (entry as { $value: { value: number } }).$value.value;
  }
  return out;
}

test('sumCounts adds the same value over lists, most used first', () => {
  const sum = sumCounts([
    counts({ spacing: tally(['8px', 3], ['4px', 2]) }),
    counts({ spacing: tally(['4px', 2], ['16px', 1]), radii: tally(['4px', 1]) }),
  ]);
  assert.deepEqual(sum.spacing, tally(['4px', 4], ['8px', 3], ['16px', 1]));
  assert.deepEqual(sum.radii, tally(['4px', 1]));
});

test('sumCounts cuts each list to the size of the schema', () => {
  const many = Array.from({ length: 30 }, (_, at): [string, number] => [`${at + 1}px`, 1]);
  const sum = sumCounts([counts({ spacing: tally(...many), shadows: tally(...many) })]);
  assert.equal(sum.spacing.length, 16);
  assert.equal(sum.shadows.length, 8);
  assert.equal(StyleCountsSchema.safeParse(sum).success, true);
});

test('a kit with four space tokens gets no space proposal, with three it does', () => {
  const used = counts({ spacing: tally(['8px', 10]) });
  const four = ['space.a', 'space.b', 'space.c', 'space.d'].map((path) => token(path));
  assert.equal('space' in proposeScale(used, four).tokens, false);
  assert.equal(proposeScale(used, four).groups[0]?.has, 4);
  assert.deepEqual(pxOf(proposeScale(used, four.slice(0, 3)).tokens.space), { x1: 8 });
});

test('8px used 40 times takes 7px and 9px away and leaves 12px', () => {
  const { tokens } = proposeScale(
    counts({ spacing: tally(['8px', 40], ['7px', 5], ['9px', 4], ['12px', 3]) }),
    [],
  );
  assert.deepEqual(pxOf(tokens.space), { x1: 8, x2: 12 });
});

test('a value used twice is left out, and a value of 1px is not space', () => {
  const { tokens } = proposeScale(
    counts({ spacing: tally(['16px', 2], ['1px', 50], ['24px', 3]) }),
    [],
  );
  assert.deepEqual(pxOf(tokens.space), { x1: 24 });
});

test('space is named x1 to x8 and no more than eight are taken', () => {
  const sizes = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024].map((px): [string, number] => [
    `${px}px`,
    5,
  ]);
  const { tokens } = proposeScale(counts({ spacing: tally(...sizes) }), []);
  assert.deepEqual(Object.keys(pxOf(tokens.space)), [
    'x1',
    'x2',
    'x3',
    'x4',
    'x5',
    'x6',
    'x7',
    'x8',
  ]);
});

test('a 50% and a 999px radius are left out', () => {
  const { tokens } = proposeScale(
    counts({ radii: tally(['50%', 9], ['999px', 9], ['6px', 3]) }),
    [],
  );
  assert.deepEqual(pxOf(tokens.radius), { md: 6 });
});

test('two radii are sm and lg', () => {
  const { tokens } = proposeScale(counts({ radii: tally(['4px', 9], ['16px', 5]) }), []);
  assert.deepEqual(pxOf(tokens.radius), { sm: 4, lg: 16 });
});

test('a kit with a radius token gets no radius proposal', () => {
  const { tokens, groups } = proposeScale(counts({ radii: tally(['4px', 9]) }), [
    token('radius.card'),
  ]);
  assert.equal('radius' in tokens, false);
  assert.equal(groups[2]?.has, 1);
});

test('a colour is no size, whatever its name: `background` holds `round`', () => {
  const { tokens, groups } = proposeScale(counts({ radii: tally(['4px', 9]) }), [
    token('color.background', 'color'),
  ]);
  assert.deepEqual(pxOf(tokens.radius), { md: 4 });
  assert.equal(groups[2]?.has, 0);
});

test('three shadows are ordered by blur and named by size', () => {
  const { tokens } = proposeScale(
    counts({ shadows: tally([shadow(24), 9], [shadow(4), 7], [shadow(12), 5]) }),
    [],
  );
  const group = tokens.shadow as Record<string, { $value: { blur: { value: number } }[] }>;
  assert.equal(group.$type, 'shadow');
  assert.deepEqual(
    ['sm', 'md', 'lg'].map((name) => group[name]?.$value[0]?.blur.value),
    [4, 12, 24],
  );
});

test('a kit with a shadow token gets no shadow proposal', () => {
  const { tokens } = proposeScale(counts({ shadows: tally([shadow(8), 9]) }), [
    token('shadow.card', 'shadow'),
  ]);
  assert.equal('shadow' in tokens, false);
});

test('nothing is lacking: the tokens are empty', () => {
  assert.deepEqual(proposeScale(counts(), []).tokens, {});
});

test('a kit with no size of type gets the sizes in use, close steps kept, in order', () => {
  const used = counts({
    sizes: tally(['14px', 9], ['24px', 3], ['12px', 5], ['16px', 4], ['18px', 2], ['9px', 20]),
  });
  const { tokens, groups } = proposeScale(used, []);
  assert.deepEqual(pxOf(tokens.fontSize), { x1: 12, x2: 14, x3: 16, x4: 24 });
  assert.deepEqual(
    groups.map((one) => one.group),
    ['space', 'fontSize', 'radius', 'shadow'],
  );
  assert.deepEqual(groups[1]?.used, used.sizes);
});

test('the eight most used sizes of type are taken', () => {
  const sizes = [10, 11, 12, 13, 14, 15, 16, 17, 18].map((px): [string, number] => [
    `${px}px`,
    px === 10 ? 3 : 5,
  ]);
  const { tokens } = proposeScale(counts({ sizes: tally(...sizes) }), []);
  assert.deepEqual(Object.values(pxOf(tokens.fontSize)), [11, 12, 13, 14, 15, 16, 17, 18]);
});

test('a kit with three sizes of type gets none, with two it does', () => {
  const used = counts({ sizes: tally(['14px', 9]) });
  const three = ['fontSize.a', 'fontSize.b', 'fontSize.c'].map((path) => token(path));
  assert.equal('fontSize' in proposeScale(used, three).tokens, false);
  assert.equal(proposeScale(used, three).groups[1]?.has, 3);
  assert.deepEqual(pxOf(proposeScale(used, three.slice(0, 2)).tokens.fontSize), { x1: 14 });
});

test('sumCounts adds the sizes of type', () => {
  const sum = sumCounts([
    counts({ sizes: tally(['14px', 2]) }),
    counts({ sizes: tally(['14px', 1], ['16px', 1]) }),
  ]);
  assert.deepEqual(sum.sizes, tally(['14px', 3], ['16px', 1]));
});

test('a counts file with no sizes reads as none', () => {
  const read = StyleCountsSchema.parse({ spacing: [], radii: [], shadows: [] });
  assert.deepEqual(read.sizes, []);
});

test('the proposed tokens pass the kit token schema', () => {
  const { tokens } = proposeScale(
    counts({
      spacing: tally(['8px', 9], ['16px', 5]),
      radii: tally(['4px', 9], ['12px', 4]),
      shadows: tally([shadow(8), 9], ['rgba(10, 20, 30, 0.5) 0px 1px 2px 0px inset', 4]),
    }),
    [],
  );
  const flat = flattenTokens(tokens);
  assert.deepEqual(flat.issues, []);
  assert.deepEqual(flat.tokens.map((one) => one.path.join('.')).sort(), [
    'radius.lg',
    'radius.sm',
    'shadow.lg',
    'shadow.sm',
    'space.x1',
    'space.x2',
  ]);
});
