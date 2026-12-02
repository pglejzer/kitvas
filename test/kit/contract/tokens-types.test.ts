// The token types of a system's elevation and motion (DTCG 2025.10): `shadow` and `cubicBezier`.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flattenTokens, formatTokenValue, tokenSheet } from '../../../src/kit/index.ts';

const INK = { colorSpace: 'srgb', components: [0.114, 0.125, 0.145] };
const shade = (alpha: number) => ({ colorSpace: 'srgb', components: [0, 0, 0], alpha });
const px = (value: number) => ({ value, unit: 'px' });

/** One layer with no x offset and no spread. */
const layer = (y: number, blur: number, alpha: number) => ({
  color: shade(alpha),
  offsetX: px(0),
  offsetY: px(y),
  blur: px(blur),
  spread: px(0),
});

const RAISED = [layer(1, 3, 0.2), layer(1, 1, 0.14)];
const RAISED_TEXT = '0px 1px 3px 0px rgb(0 0 0 / 0.2), 0px 1px 1px 0px rgb(0 0 0 / 0.14)';

test('a shadow of two layers is read and written as box-shadow text', () => {
  const { tokens, issues } = flattenTokens({
    shadow: {
      $type: 'shadow',
      raised: { $value: RAISED },
      // A layer needs its blur and its spread.
      flat: { $value: { color: INK, offsetX: px(0), offsetY: px(1) } },
    },
  });
  assert.deepEqual(
    issues.map((issue) => [issue.path, issue.key]),
    [['tokens.shadow.flat', 'kitIssue.tokenShape']],
  );
  assert.equal(tokens.length, 1);
  const [raised] = tokens;
  assert.ok(raised);
  assert.equal(raised.type, 'shadow');
  assert.deepEqual(raised.value, RAISED);
  assert.equal(formatTokenValue(raised), RAISED_TEXT);
});

test('an inset layer writes inset', () => {
  const inner = {
    color: INK,
    offsetX: px(0),
    offsetY: px(2),
    blur: px(4),
    spread: px(-1),
    inset: true,
  };
  const outer = { ...layer(1, 2, 1), color: INK, inset: false };
  const { tokens, issues } = flattenTokens({
    shadow: { $type: 'shadow', inner: { $value: inner }, pressed: { $value: [inner, outer] } },
  });
  assert.deepEqual(issues, []);
  const [one, two] = tokens;
  assert.ok(one && two);
  // One layer is read as a list of one.
  assert.deepEqual(one.value, [inner]);
  assert.equal(formatTokenValue(one), 'inset 0px 2px 4px -1px #1d2025');
  assert.equal(formatTokenValue(two), 'inset 0px 2px 4px -1px #1d2025, 0px 1px 2px 0px #1d2025');
});

test('a cubicBezier with x outside 0 to 1 is an issue', () => {
  const { tokens, issues } = flattenTokens({
    easing: {
      $type: 'cubicBezier',
      standard: { $value: [0.2, 0, 0, 1] },
      // y may leave 0 to 1: the curve overshoots.
      bounce: { $value: [0.34, -0.6, 0.64, 1.6] },
      wide: { $value: [1.2, 0, 0, 1] },
      back: { $value: [0.4, 0, -0.1, 1] },
      short: { $value: [0.4, 0, 1] },
    },
  });
  assert.deepEqual(
    tokens.map((token) => [token.path.join('.'), token.type, formatTokenValue(token)]),
    [
      ['easing.standard', 'cubicBezier', 'cubic-bezier(0.2, 0, 0, 1)'],
      ['easing.bounce', 'cubicBezier', 'cubic-bezier(0.34, -0.6, 0.64, 1.6)'],
    ],
  );
  assert.deepEqual(
    issues.map((issue) => [issue.path, issue.key]),
    [
      ['tokens.easing.wide', 'kitIssue.tokenShape'],
      ['tokens.easing.back', 'kitIssue.tokenShape'],
      ['tokens.easing.short', 'kitIssue.tokenShape'],
    ],
  );
});

test('a shadow token gets its variable in the sheet', () => {
  const { tokens, issues } = flattenTokens({
    shadow: { $type: 'shadow', raised: { $value: RAISED } },
    easing: { standard: { $type: 'cubicBezier', $value: [0.2, 0, 0, 1] } },
  });
  assert.deepEqual(issues, []);
  assert.equal(
    tokenSheet({ tokens, cssVarMap: {}, themeTokens: {} }),
    [
      ':root {',
      `  --kit-shadow-raised: ${RAISED_TEXT};`,
      '  --kit-easing-standard: cubic-bezier(0.2, 0, 0, 1);',
      '}',
      '',
    ].join('\n'),
  );
  // Mapped onto the system's own variable, as any token: its value is the fallback.
  assert.equal(
    tokenSheet({
      tokens: tokens.slice(0, 1),
      cssVarMap: { 'shadow.raised': '--x-shadow-1' },
      themeTokens: {},
    }),
    [':root, body {', `  --kit-shadow-raised: var(--x-shadow-1, ${RAISED_TEXT});`, '}', ''].join(
      '\n',
    ),
  );
});
