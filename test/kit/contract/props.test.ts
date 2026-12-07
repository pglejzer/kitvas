// Shapes of the contract a system's props need: enums that take other values too, lists, a second
// polymorphic prop, style props of the whole kit, six breakpoints and gaps that are parts.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitIssues, parseKit } from '../../../src/kit/index.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import { tinyKitJson } from '../../helpers/kit/kits.ts';

type Json = Record<string, unknown>;

/** The tiny kit's Button as raw JSON, to change in place. */
function buttonOf(raw: Json): Json & { props: Json[] } {
  const [button] = raw.components as (Json & { props: Json[] })[];
  assert.ok(button);
  return button;
}

/** The kit's issues, as place, key and params. */
const issuesOf = (raw: Json) =>
  kitIssues(parseKit(raw, 'tiny')).map((issue) => [issue.path, issue.key, issue.params]);

/** The detail of the KIT_INVALID a changed fixture gets. */
function invalid(change: (raw: Json) => void): string {
  const raw = tinyKitJson();
  change(raw);
  try {
    parseKit(raw, 'tiny');
  } catch (error) {
    assert.ok(error instanceof KitvasError);
    assert.equal(error.code, 'KIT_INVALID');
    return String(error.params.detail);
  }
  return assert.fail('expected KIT_INVALID');
}

test('open on an enum is valid and on a string is an issue', () => {
  const raw = tinyKitJson();
  buttonOf(raw).props.push({ name: 'size', type: 'enum', values: ['sm', 'md', 'lg'], open: true });
  assert.deepEqual(issuesOf(raw), []);
  const size = parseKit(raw, 'tiny').components[0]?.props.find((prop) => prop.name === 'size');
  assert.deepEqual(size, { name: 'size', type: 'enum', values: ['sm', 'md', 'lg'], open: true });

  const text = tinyKitJson();
  buttonOf(text).props.push({ name: 'label', type: 'string', open: true });
  assert.deepEqual(issuesOf(text), [
    [
      'components.Button.props.label',
      'kitIssue.openNotEnum',
      { component: 'Button', prop: 'label' },
    ],
  ]);
});

test('an array prop is valid', () => {
  const raw = tinyKitJson();
  buttonOf(raw).props.push({ name: 'range', type: 'array' });
  assert.deepEqual(issuesOf(raw), []);
  assert.deepEqual(parseKit(raw, 'tiny').components[0]?.props.at(-1), {
    name: 'range',
    type: 'array',
  });
});

test('a polymorphic child alone is valid and an empty polymorphic is an issue', () => {
  const child = tinyKitJson();
  buttonOf(child).polymorphic = { child: 'asChild' };
  assert.deepEqual(issuesOf(child), []);
  assert.deepEqual(parseKit(child, 'tiny').components[0]?.polymorphic, { child: 'asChild' });

  const both = tinyKitJson();
  buttonOf(both).polymorphic = { prop: 'as', child: 'asChild' };
  assert.deepEqual(issuesOf(both), []);

  const empty = tinyKitJson();
  buttonOf(empty).polymorphic = {};
  assert.deepEqual(issuesOf(empty), [
    ['components.Button.polymorphic', 'kitIssue.polymorphicEmpty', { component: 'Button' }],
  ]);
});

test('six breakpoints are valid and seven are not', () => {
  const raw = tinyKitJson();
  raw.breakpoints = [480, 640, 768, 1024, 1280, 1536];
  assert.deepEqual(parseKit(raw, 'tiny').breakpoints, [480, 640, 768, 1024, 1280, 1536]);
  assert.match(
    invalid((json) => {
      json.breakpoints = [480, 640, 768, 1024, 1280, 1536, 1920];
    }),
    /^breakpoints:/,
  );
});

test('a gap with reason part is valid', () => {
  const raw = tinyKitJson();
  raw.gaps = [
    { path: 'components.Icon.examples', reason: 'missing' },
    { path: 'components.MenuContext', reason: 'part' },
  ];
  assert.deepEqual(parseKit(raw, 'tiny').gaps, raw.gaps);
  assert.deepEqual(issuesOf(raw), []);
});

test('style props are one list of the kit, of at most 1000 names', () => {
  const plain = parseKit(tinyKitJson(), 'tiny');
  assert.deepEqual([plain.styleProps, plain.helpers], [[], []]);
  const raw = tinyKitJson();
  raw.styleProps = ['m', 'mt', 'px', 'bg'];
  assert.deepEqual(parseKit(raw, 'tiny').styleProps, ['m', 'mt', 'px', 'bg']);
  assert.match(
    invalid((json) => {
      json.styleProps = Array.from({ length: 1001 }, (_, index) => `p${index}`);
    }),
    /^styleProps:/,
  );
});
