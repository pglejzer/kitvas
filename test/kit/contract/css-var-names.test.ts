// What a kit's CSS variable map may name: a system's custom property, its escaped characters too.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CSS_VAR_NAME,
  cssVarProperty,
  flattenTokens,
  readCssVarMap,
  tokenSheet,
} from '../../../src/kit/index.ts';

/** A spacing step with a dot, as a system writes it in its sheet: `--x-spacing-0\.5`. */
const ESCAPED = '--x-spacing-0\\.5';

test('a map value with an escaped dot is a variable name', () => {
  for (const name of [ESCAPED, '--x-spacing-1', '--x_y']) {
    assert.equal(CSS_VAR_NAME.test(name), true, name);
  }
  for (const name of ['--x y', '--x\\', '--x;}', 'x-spacing']) {
    assert.equal(CSS_VAR_NAME.test(name), false, name);
  }

  const { tokens } = flattenTokens({
    space: { half: { $type: 'dimension', $value: { value: 2, unit: 'px' } } },
  });
  const { map, issues } = readCssVarMap({ 'space.half': ESCAPED }, tokens);
  assert.deepEqual(issues, []);
  assert.deepEqual(map, { 'space.half': ESCAPED });
  assert.equal(
    tokenSheet({ tokens, cssVarMap: map, themeTokens: {} }),
    [':root, body {', '  --kit-space-half: var(--x-spacing-0\\.5, 2px);', '}', ''].join('\n'),
  );
});

test('the browser reads an escaped name by its property, without the backslash', () => {
  assert.equal(cssVarProperty(ESCAPED), '--x-spacing-0.5');
  assert.equal(cssVarProperty('--x-a\\:b\\.c'), '--x-a:b.c');
  assert.equal(cssVarProperty('--x-spacing-1'), '--x-spacing-1');
});
