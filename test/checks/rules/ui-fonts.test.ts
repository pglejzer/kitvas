import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UI_FONT_RULES } from '../../../src/checks/domain/rules/ui-fonts.ts';
import type { RawFinding } from '../../../src/checks/index.ts';
import { node, page, text, visit } from './facts.ts';

/** `ui/font-missing` on a page with one paragraph, whose facts name these families as missing. */
function run(missingFonts: string[]): RawFinding[] {
  const rule = UI_FONT_RULES.find((entry) => entry.id === 'ui/font-missing');
  assert.ok(rule, 'ui/font-missing');
  const nodes = [node({ tag: 'p', ks: 'sections/Hero:p', text: text('Welcome back') })];
  return rule.run(visit(page(nodes, { viewport: [1280, 800], missingFonts })));
}

test('each missing family is one review finding', () => {
  const found = run(['Invented Sans', 'Invented Mono']);
  // The font is the page's, not an element's: no element is named.
  assert.deepEqual(
    found.map((finding) => [finding.rule, finding.severity, finding.element, finding.message]),
    [
      [
        'ui/font-missing',
        'review',
        null,
        { key: 'checkRule.uiFontMissing', params: { family: 'Invented Sans' } },
      ],
      [
        'ui/font-missing',
        'review',
        null,
        { key: 'checkRule.uiFontMissing', params: { family: 'Invented Mono' } },
      ],
    ],
  );
  assert.deepEqual(
    found.map((finding) => finding.hint.key),
    ['checkHint.uiFontMissing', 'checkHint.uiFontMissing'],
  );
});

// Reported before: a stack that opens with a font of another system draws this system's own.
test('a font an operating system ships is none', () => {
  assert.deepEqual(run(['Helvetica Neue', 'sfmono-regular']), []);
});

test('a page whose fonts all draw has none', () => {
  assert.deepEqual(run([]), []);
});
