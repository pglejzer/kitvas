// The description of a package: each component as data, and its files as text for the kit.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../src/compile/index.ts';
import {
  BROKEN,
  BUTTON,
  CARD,
  CARD_TITLE,
  CHILDREN,
  component,
  componentOf,
  DIVIDER,
  EVERY,
  element,
  irOf,
  METER,
  NOTICE,
  noValues,
  slot,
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

/** The marker of a member not filled yet: one key, `$fill`, holding how the view reads it. */
function assertMarker(entry: unknown, how: string): void {
  const shown = JSON.stringify(entry);
  assert.ok(typeof entry === 'object' && entry !== null && !Array.isArray(entry), shown);
  assert.deepEqual(Object.keys(entry), ['$fill'], shown);
  const text: unknown = Reflect.get(entry, '$fill');
  assert.ok(typeof text === 'string' && text.includes(how), shown);
}

test('the values file holds a fill marker for each open look member of each example that reads one', () => {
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
  const parsed: unknown = JSON.parse(values.text);
  const file = parsed as Record<string, Record<string, unknown>>;
  const raised = titled(/\sraised(?=[\s/>])/);
  const alert = titled(/tone=\{"alert"\}/);
  assert.deepEqual(Object.keys(file).sort(), [raised, alert].sort());
  assert.deepEqual(Object.keys(file[raised] ?? {}), ['_lit']);
  assert.deepEqual(Object.keys(file[alert] ?? {}), ['_icon']);
  // Both are read by a class: the marker says so.
  assertMarker(file[raised]?._lit, 'class');
  assertMarker(file[alert]?._icon, 'class');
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

/** A group whose original draws an item's classes and an element of its own tag. */
const GROUP = component('Group', {
  host: { classes: ['wd-group'] },
  slots: CHILDREN,
  template: [
    element('span', 'wd-item--off', [element('span', 'wd-item-text', [slot()])]),
    element('wd-mark', ''),
  ],
  styles: ['.wd-group { display: block; }'],
});
/** A sheet with a rule that starts at the item's class. */
const LIST = component('List', {
  host: { classes: ['wd-list'] },
  styles: ['.wd-list { display: block; }\n.wd-item--off .wd-item-text { opacity: 0.38; }'],
});
/** A sheet that starts at the element of its own tag. */
const MARK = component('Mark', {
  host: { classes: ['wd-mark-box'] },
  styles: ['wd-mark { display: inline-block; width: 4px; }'],
});
/** A sheet that names what the group draws only inside its own element. */
const PANEL = component('Panel', {
  host: { classes: ['wd-panel'] },
  styles: [
    [
      '.wd-panel { display: grid; }',
      '.wd-panel .wd-item--off { color: gray; }',
      '.wd-panel > .wd-item-text, .wd-panel wd-mark { margin: 0; }',
    ].join('\n'),
  ],
});

test('a sheet with a selector that starts at a class or own tag an original draws styles it, in IR order', () => {
  const compiled = describeIr(irOf([GROUP, PANEL, MARK, LIST]), noValues);
  assert.deepEqual(componentOf(compiled, 'Group').styledBy, ['Mark', 'List']);
  assert.deepEqual(componentOf(compiled, 'Group').uses, [], 'it draws neither');
});

test('a sheet that names what an original draws only inside another element does not style it', () => {
  const compiled = describeIr(irOf([GROUP, PANEL]), noValues);
  assert.deepEqual(componentOf(compiled, 'Group').styledBy, []);
});

test('share is written over parts', () => {
  const compiled = describeIr(irOf([METER, DIVIDER]), noValues);
  assert.equal(componentOf(compiled, 'Meter').share, 0.75);
  assert.equal(componentOf(compiled, 'Divider').share, 1, 'no parts is all written');
});
