// The colours a style sheet writes: what is read as one colour, in which role, in whose rule, and
// what the scanner leaves alone.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cssColors } from '../../../src/kit/domain/colors/css-colors.ts';

/** Each colour as its value and its role. */
const read = (css: string) => cssColors(css).map((one) => [one.color, one.role]);
const selectors = (css: string) => cssColors(css).map((one) => one.selector);

test('one colour written four ways is one colour, with the role of its property', () => {
  assert.deepEqual(read('.a{color:#FFF;background:white;border:1px solid rgb(255, 255, 255)}'), [
    ['#ffffff', 'text'],
    ['#ffffff', 'ground'],
    ['#ffffff', 'line'],
  ]);
  assert.deepEqual(read('.a{box-shadow:0 1px 2px rgba(0,0,0,.2)}'), [['#00000033', 'shadow']]);
  assert.deepEqual(read('.a{background:hsl(0 0% 100%)}.b{background:oklch(1 0 0)}'), [
    ['#ffffff', 'ground'],
    ['#ffffff', 'ground'],
  ]);
});

test('a literal it cannot read has no colour; transparent and currentcolor are no colours', () => {
  const [unread, ...rest] = cssColors('.a{color:rgb(255 255 255 / var(--o))}');
  assert.deepEqual(rest, []);
  assert.equal(unread?.color, undefined);
  assert.equal(unread?.literal, 'rgb(255 255 255 / var(--o))');
  assert.deepEqual(read('.a{background:transparent;color:currentcolor}'), []);
});

test('a role is read without the vendor prefix', () => {
  assert.deepEqual(
    read(
      '.a{-webkit-box-shadow:0 0 1px #000;-webkit-text-fill-color:#000;filter:drop-shadow(0 0 1px #000);outline-color:#000;fill:#000;text-decoration:underline #000;column-rule:1px solid #000;border-top-color:#000}',
    ).map(([, role]) => role),
    ['shadow', 'text', 'shadow', 'line', 'text', 'text', 'line', 'line'],
  );
});

test('strings, comments and url() contents are no colours', () => {
  assert.deepEqual(
    read(
      '/* #fff */ .a{content:"#fff";background:url("data:image/svg+xml,%23fff #fff")}.b{background:url(data:x;red,#fff)}',
    ),
    [],
  );
});

test('a name the author chose is no colour, nor is a word inside a longer one', () => {
  assert.deepEqual(
    read(
      '.a{animation:red 1s;font-family:Silver;grid-area:blue;color:var(--red);background:var(--x-white, none)}',
    ),
    [],
  );
});

test('a rule inside a grouping at-rule keeps its own selector', () => {
  assert.deepEqual(
    selectors(
      '@media (min-width:1px){.a,\n.b{color:#fff}}@layer base{@supports (x:y){.c{color:#fff}}}',
    ),
    ['.a, .b', '.c'],
  );
});

test('a nested rule has the whole selector, and a keyframe its animation', () => {
  assert.deepEqual(
    selectors(
      '.a{color:#fff;&:hover{@media (hover:hover){color:#fff}}.b,.c{color:#fff}color:#fff}.d,.e{& i{color:#fff}}@keyframes in{from{color:#fff}}',
    ),
    ['.a', '.a:hover', '.a .b, .a .c', '.a', ':is(.d,.e) i', '@keyframes in'],
  );
});

test('the bodies that take no var() give nothing', () => {
  assert.deepEqual(
    read(
      '@font-face{src:local(red);color:#fff}@property --x{syntax:"<color>";initial-value:#fff}@page{color:#fff;@top-left{color:#fff}}',
    ),
    [],
  );
});

test('the value of a custom property has the property as its role', () => {
  assert.deepEqual(read(':root{--acme-surface:#fff}'), [['#ffffff', '--acme-surface']]);
  assert.deepEqual(read('.a{color:var(--acme-ink, #111)}'), [['#111111', 'text']]);
});

test('start and end cut out the literal', () => {
  const css =
    '/* a */.a\\:b #id{background:linear-gradient(RED, rgb(calc(1 * (2 + 3)) 0 0), #12345678)}';
  const found = cssColors(css);
  assert.deepEqual(
    found.map((one) => one.literal),
    ['RED', 'rgb(calc(1 * (2 + 3)) 0 0)', '#12345678'],
  );
  for (const one of found) assert.equal(css.slice(one.start, one.end), one.literal);
});

test('escaped characters open and close nothing', () => {
  assert.deepEqual(selectors(".x-\\[\\'\\{\\;\\#fff\\]{color:#fff}.b{color:#fff}"), [
    ".x-\\[\\'\\{\\;\\#fff\\]",
    '.b',
  ]);
});

test('broken CSS never throws', () => {
  for (const css of [
    '}}.a{color:#fff',
    '.a{color:rgb(1,2',
    '.a{color:rgb(1,2;}',
    '.a{content:"#fff\n;color:#fff}',
    '.a{background:url(#fff',
    '/* #fff',
    '{#fff;:;}',
    '.a{color:#fff\\',
    '',
  ]) {
    assert.doesNotThrow(() => cssColors(css), css);
  }
  assert.deepEqual(read('}}.a{color:#fff'), [['#ffffff', 'text']]);
  assert.deepEqual(read('.a{content:"#fff\n;color:#fff}'), [['#ffffff', 'text']]);
});
