import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comparedLevels } from '../../../src/checks/domain/kit/compared.ts';

const KIT = {
  components: [{ name: 'Button' }, { name: 'Card' }, { name: 'Field' }, { name: 'Tag' }],
};
const LOOK = { key: 'Button.1', score: 95, size: 100, colour: 95, structure: 95 };
const NUMBERS = { key: 'Card.2', width: 1280, frames: 1, differences: 0, score: 100 };

test('levels: a look entry gives app, an originals entry code, neither read', () => {
  assert.deepEqual(
    comparedLevels(
      KIT,
      [LOOK],
      [NUMBERS],
      [
        { component: 'Field', why: 'partial' },
        { component: 'Button', why: 'notDrawn' },
      ],
      new Set(),
    ),
    [
      { component: 'Button', level: 'app' },
      { component: 'Card', level: 'code' },
      { component: 'Field', level: 'read', why: 'partial' },
      { component: 'Tag', level: 'read', why: 'none' },
    ],
  );
});

const entry = (key: string) => ({ ...NUMBERS, key });

test("a component whose every compared example is the package's is at the level package", () => {
  // Card.3 is the package's but was not compared: it neither lowers nor raises the level.
  const packaged = new Set(['Card.1', 'Card.2', 'Card.3', 'Tag.1']);
  assert.deepEqual(
    comparedLevels(
      { components: [{ name: 'Card' }, { name: 'Tag' }, { name: 'Field' }] },
      [],
      [entry('Card.1'), entry('Card.2')],
      [],
      packaged,
    ),
    [
      { component: 'Card', level: 'package' },
      { component: 'Tag', level: 'read', why: 'none' },
      { component: 'Field', level: 'read', why: 'none' },
    ],
  );
});

test('one example drawn by the compiler puts the component at code', () => {
  assert.deepEqual(
    comparedLevels(
      { components: [{ name: 'Card' }] },
      [],
      [entry('Card.1'), entry('Card.2')],
      [],
      new Set(['Card.1']),
    ),
    [{ component: 'Card', level: 'code' }],
  );
});

test('a picture still puts it at app', () => {
  assert.deepEqual(
    comparedLevels(
      { components: [{ name: 'Button' }] },
      [LOOK],
      [entry('Button.1')],
      [],
      new Set(['Button.1']),
    ),
    [{ component: 'Button', level: 'app' }],
  );
});

test('a kit with no record has no component at package', () => {
  const levels = comparedLevels(KIT, [LOOK], [NUMBERS, entry('Field.1')], [], new Set());
  assert.equal(
    levels.some((level) => level.level === 'package'),
    false,
  );
  assert.deepEqual(
    levels.map((level) => level.level),
    ['app', 'code', 'code', 'read'],
  );
});

test('a component scored by both a picture and numbers is app', () => {
  const both = { ...NUMBERS, key: 'Button.1' };
  assert.deepEqual(
    comparedLevels({ components: [{ name: 'Button' }] }, [LOOK], [both], [], new Set()),
    [{ component: 'Button', level: 'app' }],
  );
});
