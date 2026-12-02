// The examples the compiler writes alone: the component at rest, then one for each host tag and
// each value its look reads, at most three, the rest named.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledComponent } from '../../../src/compile/domain/back/describe.ts';
import type { IrComponent } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  ACTION,
  BADGE,
  BUTTON,
  componentOf,
  DIVIDER,
  irOf,
  noValues,
  PILL,
} from '../fixtures/ir.ts';

const described = (component: IrComponent): CompiledComponent =>
  componentOf(describeIr(irOf([component]), noValues), component.name);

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
    examples.filter((example) => example.code.includes(`tone="${value}"`));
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
