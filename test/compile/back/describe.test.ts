// The description of a package: each component as data, and its files as text for the kit.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../src/compile/index.ts';
import {
  BROKEN,
  BUTTON,
  CARD,
  CARD_TITLE,
  componentOf,
  DIVIDER,
  EVERY,
  irOf,
  METER,
  NOTICE,
  noValues,
  TYPOGRAPHY,
  UNREADABLE,
} from '../fixtures/ir.ts';

test('a component whose whole template is one unreadable part is not compiled, and says why', () => {
  const compiled = describeIr(irOf([UNREADABLE, BROKEN]), noValues);
  const unreadable = componentOf(compiled, 'Unreadable');
  assert.equal(unreadable.state, 'not-compiled');
  assert.equal(unreadable.why, 'its whole template is one part the compiler cannot read');
  assert.equal(componentOf(compiled, 'Broken').why, BROKEN.why);
});

test('a not-compiled component gives its sheet and no view', () => {
  const compiled = describeIr(irOf([BROKEN]), noValues);
  const broken = componentOf(compiled, 'Broken');
  assert.equal(broken.state, 'not-compiled');
  assert.equal(broken.why, BROKEN.why);
  assert.equal(broken.sheet, 'components/Broken.css');
  assert.deepEqual(broken.examples, []);
  const own = compiled.files.filter((file) => file.path.includes('Broken'));
  assert.deepEqual(
    own.map((file) => file.path),
    ['components/Broken.css'],
    'no view, behaviour, values or original',
  );
  assert.match(own[0]?.text ?? '', /\.wd-broken\s*\{/);
});

test('a sheet-only declaration is written under styles/compiled', () => {
  const compiled = describeIr(irOf([BUTTON], [TYPOGRAPHY]), noValues);
  const sheet = compiled.files.find((file) => file.path === 'styles/compiled/Typography.css');
  assert.ok(sheet, 'the sheet is written');
  assert.ok(sheet.text.includes(TYPOGRAPHY.css));
  assert.deepEqual(compiled.sheets, ['styles/compiled/Typography.css']);
  assert.equal(
    compiled.components.some((one) => one.name === 'Typography'),
    false,
    'a sheet is no component',
  );
});

test('a private component another draws gets its files', () => {
  const compiled = describeIr(irOf([CARD, CARD_TITLE]), noValues);
  const paths = compiled.files.map((file) => file.path);
  assert.ok(paths.includes('components/CardTitle.tsx'));
  assert.ok(paths.includes('components/CardTitle.css'));
  assert.equal(componentOf(compiled, 'CardTitle').exported, false);
  assert.ok(componentOf(compiled, 'Card').uses.includes('CardTitle'));
});

test('the values file holds a null for each open look member of each example that reads one', () => {
  const compiled = describeIr(irOf([NOTICE]), noValues);
  const { examples } = componentOf(compiled, 'Notice');
  const titled = (pattern: RegExp): string => {
    const found = examples.find((example) => pattern.test(example.code));
    assert.ok(found, `an example matches ${pattern}`);
    return found.title;
  };
  const values = compiled.files.find((file) => file.path === 'components/Notice.values.json');
  assert.ok(values, 'the values file is written');
  // At rest nothing open is read; the listener's member is no look.
  assert.deepEqual(JSON.parse(values.text), {
    [titled(/\sraised(?=[\s/>])/)]: { _lit: null },
    [titled(/tone="alert"/)]: { _icon: null },
  });
  const atRest = examples.find((example) => /^<Notice\s*\/?>/.test(example.code));
  assert.ok(atRest?.original, 'an example that reads nothing open has its original');
});

test('two runs give equal descriptions and files sorted by path', () => {
  const ir = irOf(EVERY, [TYPOGRAPHY]);
  const first = describeIr(ir, noValues);
  assert.deepEqual(describeIr(ir, noValues), first);
  const paths = first.files.map((file) => file.path);
  assert.deepEqual(paths, [...paths].sort());
  assert.equal(new Set(paths).size, paths.length, 'each file once');
  assert.equal(paths.filter((path) => path === 'components/compiled.ts').length, 1);
});

test('share is written over parts', () => {
  const compiled = describeIr(irOf([METER, DIVIDER]), noValues);
  assert.equal(componentOf(compiled, 'Meter').share, 0.75);
  assert.equal(componentOf(compiled, 'Divider').share, 1, 'no parts is all written');
});
