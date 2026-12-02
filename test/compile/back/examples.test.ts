// The examples the compiler writes alone: the component at rest, then one for each host tag and
// each value its look reads, at most three, the rest named. A value is written as a JavaScript
// string, and an original writes only the attribute names a page holds as they are.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { CompiledComponent } from '../../../src/compile/domain/back/describe.ts';
import type { IrComponent, IrExpr } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  ACTION,
  BADGE,
  BUTTON,
  CHILDREN,
  classOn,
  component,
  componentOf,
  DIVIDER,
  input,
  irOf,
  literal,
  noValues,
  PILL,
  prop,
  slot,
} from '../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../helpers/parity.ts';

after(stopDrawing);

const described = (one: IrComponent): CompiledComponent =>
  componentOf(describeIr(irOf([one]), noValues), one.name);

/** A value with a quote, and one with a backslash, as the template compares them. */
const QUOTED = 'say "hi"';
const SLASHED = 'one\\two';
const markIs = (value: string): IrExpr => ({
  kind: 'binary',
  op: '===',
  left: prop('mark'),
  right: literal(value),
});

/** A prop compared with values JSX cannot hold between quotes. */
const SAYING = component('Saying', {
  host: {
    tags: ['span'],
    classes: ['wd-saying'],
    bound: [classOn('wd-quoted', markIs(QUOTED)), classOn('wd-slashed', markIs(SLASHED))],
  },
  props: [input('mark', 'string', "'plain'")],
  slots: CHILDREN,
  template: [slot()],
});

/** A host whose static attributes hold names a page cannot hold as they are, beside good ones. */
const MARKED = component('Marked', {
  host: {
    tags: ['span'],
    classes: ['wd-marked'],
    attributes: {
      'aria-label': 'Marked',
      'data-tone': 'calm',
      'xlink:href': '#mark',
      'bad"name': 'x',
      '#ref': '',
      '(press)': 'go()',
      'two words': 'y',
    },
  },
});

test('a boolean the template reads gets an example with it on', () => {
  const { examples } = described(BUTTON);
  const on = examples.filter((example) => /\sraised(?=[\s/>])/.test(example.code));
  assert.equal(on.length, 1, 'one example sets raised');
  assert.match(on[0]?.original ?? '', /\bwd-raised\b/);
  const atRest = examples.find((example) => /^<Button\s*\/?>/.test(example.code));
  assert.ok(atRest, 'an example at rest');
  assert.doesNotMatch(atRest.original ?? '', /\bwd-raised\b/);
});

test('a prop the template compares gets one example per value', () => {
  const { examples } = described(BADGE);
  const given = (value: string) =>
    examples.filter((example) => example.code.includes(`tone={${JSON.stringify(value)}}`));
  assert.equal(given('good').length, 1);
  assert.equal(given('bad').length, 1, 'a value compared from the left side counts too');
  assert.equal(given('neutral').length, 0, 'the value at rest is the example at rest');
  assert.match(given('good')[0]?.original ?? '', /\bwd-good\b/);
  assert.match(given('bad')[0]?.original ?? '', /\bwd-bad\b/);
});

test('each host tag gets an example', () => {
  const { examples } = described(ACTION);
  const roots = examples.map((example) => /^<([a-z][a-z0-9-]*)/.exec(example.original ?? '')?.[1]);
  assert.deepEqual([...new Set(roots)].sort(), ['a', 'button']);
  assert.ok(examples.some((example) => example.code.includes('tag="a"')));
});

test('a prop nothing reads gets none', () => {
  const { examples, leftOut } = described(DIVIDER);
  assert.equal(examples.length, 1, 'the example at rest only');
  assert.doesNotMatch(examples[0]?.code ?? '', /quiet|note/);
  assert.deepEqual(leftOut, []);
});

test('the cap is 3 and the rest are named in leftOut', () => {
  const pill = described(PILL);
  assert.equal(pill.examples.length, 3);
  assert.equal(pill.leftOut.length, 1);
  const titles = [...pill.examples.map((example) => example.title), ...pill.leftOut];
  assert.equal(new Set(titles).size, 4, 'at rest, small, large and dense, each once');
  assert.deepEqual(described(BADGE).leftOut, [], 'three or fewer leave none out');
});

test('a compared value is written in braces, so a quote or a backslash in it stays the value', async () => {
  const compiled = describeIr(irOf([SAYING]), noValues);
  const { examples } = componentOf(compiled, 'Saying');
  for (const [value, mark] of [
    [QUOTED, 'wd-quoted'],
    [SLASHED, 'wd-slashed'],
  ] as const) {
    const example = examples.find((one) => one.title === `mark: ${value}`);
    assert.ok(example, `an example sets mark to ${value}`);
    assert.ok(example.code.includes(` mark={${JSON.stringify(value)}}`), example.code);
    const copy = await drawCopy(compiled, 'Saying', example);
    assert.match(copy, new RegExp(`\\b${mark}\\b`), copy);
    const original = example.original ?? '';
    assert.ok(sameMarkup(copy, original), `copy:     ${copy}\noriginal: ${original}`);
  }
});

test('an original writes only the attribute names a page holds as they are', () => {
  const [atRest] = described(MARKED).examples;
  const original = atRest?.original ?? '';
  for (const kept of ['aria-label="Marked"', 'data-tone="calm"', 'xlink:href="#mark"'])
    assert.ok(original.includes(` ${kept}`), `${kept} in ${original}`);
  assert.doesNotMatch(original, /bad|#ref|\(press\)|go\(\)|two words/);
  const start = /^<span\s([^>]*)>/.exec(original)?.[1] ?? '';
  for (const [, name = ''] of start.matchAll(/([^\s=]+)="[^"]*"/g))
    assert.match(name, /^[\w:.-]+$/, `${name} in ${original}`);
});
