import assert from 'node:assert/strict';
import { test } from 'node:test';
import { themeProperties } from '../../../src/kit/domain/base/theme-sheet.ts';
import { themeBase } from '../../../src/kit/domain/base/theme-tokens.ts';
import { flattenTokens } from '../../../src/kit/domain/tokens.ts';

const SHEET = `
  html {
    --acme-primary: #0b57d0;
    --acme-on-primary: rgb(255 255 255);
    --acme-corner-small: 4px;
    --acme-radius-large: 16px;
    --acme-body-size: 1rem;
    --acme-font-size-small: 0.75rem;
    --acme-body-line-height: 1.5rem;
    --acme-gap: 8px;
    --acme-height-small: 28px;
    --acme-bar-width: 5px;
    --acme-body-tracking: 0.5px;
    --acme-label-letter-spacing: 0.1px;
    --acme-speed: 200ms;
    --acme-ease: cubic-bezier(0.2, 0, 0, 1);
    --acme-lift: 0 1px 3px rgba(0, 0, 0, 0.2);
    --acme-body-font: Inter, sans-serif;
    --acme-mono-font: Mono, monospace;
    --acme-heading-font: Inter, sans-serif;
    --acme-bold-weight: 700;
    --acme-label: 500 0.875rem Inter;
    --acme-ref: var(--acme-primary);
    --acme-span: calc(1px + 2px);
    --acme-opacity: 0.5;
  }
`;

const properties = (css: string) => themeProperties(css) ?? [];

test('each custom property that is one token value becomes a token of its group, keyed without the shared prefix', () => {
  const base = themeBase(properties(SHEET));
  assert.equal(base.prefix, '--acme-');
  assert.deepEqual(Object.keys(base.tokens), [
    'color',
    'radius',
    'fontSize',
    'lineHeight',
    'space',
    'size',
    'letterSpacing',
    'duration',
    'easing',
    'shadow',
    'font',
    'fontWeight',
  ]);
  const named = (group: string): string[] =>
    Object.keys(base.tokens[group] ?? {}).filter((key) => !key.startsWith('$'));
  assert.deepEqual(named('color'), ['primary', 'on-primary']);
  assert.deepEqual(named('radius'), ['corner-small', 'large']);
  assert.deepEqual(named('fontSize'), ['body-size', 'small']);
  assert.deepEqual(named('lineHeight'), ['body-line-height']);
  assert.deepEqual(named('space'), ['gap']);
  assert.deepEqual(named('size'), ['height-small', 'bar-width']);
  assert.deepEqual(named('letterSpacing'), ['body-tracking', 'label-letter-spacing']);
  assert.deepEqual(named('font'), ['body-font', 'mono-font', 'heading-font']);
  assert.deepEqual(named('fontWeight'), ['bold-weight']);
  assert.deepEqual(base.tokens.color, {
    $type: 'color',
    primary: { $value: { colorSpace: 'srgb', components: [0.043137, 0.341176, 0.815686] } },
    'on-primary': { $value: { colorSpace: 'srgb', components: [1, 1, 1] } },
  });
  assert.deepEqual(base.tokens.space, {
    $type: 'dimension',
    gap: { $value: { value: 8, unit: 'px' } },
  });
  assert.deepEqual(base.tokens.easing, { $type: 'cubicBezier', ease: { $value: [0.2, 0, 0, 1] } });
  assert.equal((base.tokens.font as { $type: string }).$type, 'fontFamily');
});

test('a value that is a shorthand, a var(), a calc() or a plain number is left out', () => {
  const base = themeBase(properties(SHEET));
  const mapped = Object.values(base.map);
  for (const left of ['--acme-label', '--acme-ref', '--acme-span', '--acme-opacity']) {
    assert.ok(!mapped.includes(left), left);
  }
  assert.equal(base.count, 19);
  assert.equal(Object.keys(base.map).length, 19);
});

test('every token maps to its custom property by its path with dots', () => {
  const base = themeBase(properties(SHEET));
  assert.equal(base.map['color.primary'], '--acme-primary');
  assert.equal(base.map['radius.corner-small'], '--acme-corner-small');
  assert.equal(base.map['fontSize.body-size'], '--acme-body-size');
  assert.equal(base.map['lineHeight.body-line-height'], '--acme-body-line-height');
  assert.equal(base.map['space.gap'], '--acme-gap');
  assert.equal(base.map['duration.speed'], '--acme-speed');
  assert.equal(base.map['easing.ease'], '--acme-ease');
  assert.equal(base.map['shadow.lift'], '--acme-lift');
  assert.equal(base.map['font.body-font'], '--acme-body-font');
  assert.equal(base.map['fontWeight.bold-weight'], '--acme-bold-weight');
});

test('the token file is one the kit reads whole, every token at its path', () => {
  const base = themeBase(properties(SHEET));
  const read = flattenTokens(base.tokens);
  assert.deepEqual(read.issues, []);
  assert.deepEqual(
    read.tokens.map((token) => token.path.join('.')).sort(),
    Object.keys(base.map).sort(),
  );
});

// `--kit-color-color-ink` before: the group stands in the path already.
test("a name leaves out its group's own words at its start, but where another token has that name", () => {
  const base = themeBase(
    properties(
      'html { --a-color-ink: #000; --a-color-border: #111; --a-border: #222; --a-font-size-sm: 12px; --a-font-size: 14px; --a-sizes-4: 16px; --a-size-4: 1rem; }',
    ),
  );
  assert.deepEqual(base.map, {
    'color.ink': '--a-color-ink',
    'color.color-border': '--a-color-border',
    'color.border': '--a-border',
    'fontSize.sm': '--a-font-size-sm',
    'fontSize.font-size': '--a-font-size',
    'size.4': '--a-sizes-4',
    'size.size-4': '--a-size-4',
  });
});

test('a number among the lengths of its group keeps its own type', () => {
  const base = themeBase(
    properties('html { --a-line-height-body: 24px; --a-line-height-title: 1.2; }'),
  );
  assert.deepEqual(base.tokens.lineHeight, {
    $type: 'dimension',
    body: { $value: { value: 24, unit: 'px' } },
    title: { $type: 'number', $value: 1.2 },
  });
  assert.deepEqual(flattenTokens(base.tokens).issues, []);
});

test('the prefix stops at a dash, even when one name is the start of another', () => {
  const base = themeBase(properties('html { --acme-primary: #fff; --acme-primary-dim: #eee; }'));
  assert.equal(base.prefix, '--acme-');
  assert.deepEqual(Object.keys(base.map), ['color.primary', 'color.primary-dim']);
  const alone = themeBase(properties('html { --acme-sys-primary: #fff; }'));
  assert.equal(alone.prefix, '--acme-sys-');
  assert.deepEqual(Object.keys(alone.map), ['color.primary']);
});

test('the page sheet takes the font family most of the sheet shares', () => {
  const base = themeBase(properties(SHEET));
  assert.equal(
    base.page,
    ':where(body) {\n  margin: 0;\n  font-family: var(--acme-body-font);\n}\n',
  );
});

test('the fonts it names: the first family of each stack and each weight, once each', () => {
  assert.deepEqual(themeBase(properties(SHEET)).fonts, {
    families: ['Inter', 'Mono'],
    weights: [700],
  });
});

/** The page sheet of a theme that names no family of its own: the system's fonts. */
const SYSTEM_PAGE =
  ':where(body) {\n  margin: 0;\n  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;\n}\n';

// Failed while a theme with no family of its own left the page's font to the browser: every
// example and every draft of the kit was drawn in the browser's default serif.
test('a sheet with no font family gives the page the system fonts', () => {
  const base = themeBase(properties('html { --acme-primary: #fff; }'));
  assert.equal(base.page, SYSTEM_PAGE);
});

// Failed while a family left to the page (a CSS-wide keyword) was read as the name of a font: it
// became a font token, the page's font pointed at it, and no font drew it.
test('a family left to the page, a CSS-wide keyword, is no family: no token, and the page gets the system fonts', () => {
  for (const keyword of ['inherit', 'unset']) {
    const base = themeBase(
      properties(`html { --acme-body-font: ${keyword}; --acme-primary: #fff; }`),
    );
    assert.equal(base.tokens.font, undefined, `${keyword} is no font token`);
    assert.equal(base.page, SYSTEM_PAGE, `${keyword} leaves the page the system fonts`);
  }
});

test('a family beside one left to the page is the page font', () => {
  const base = themeBase(
    properties('html { --acme-body-font: inherit; --acme-text-font: Inter, sans-serif; }'),
  );
  assert.equal(
    base.page,
    ':where(body) {\n  margin: 0;\n  font-family: var(--acme-text-font);\n}\n',
  );
});

test('a sheet with no token value has no tokens', () => {
  const base = themeBase(
    properties('html { --acme-ref: var(--acme-x); --acme-label: 500 1rem Inter; }'),
  );
  assert.deepEqual(base.tokens, {});
  assert.deepEqual(base.map, {});
  assert.equal(base.count, 0);
});

test('one name in ten with another start leaves the prefix as it is, and keeps its own name', () => {
  const sizes = Array.from({ length: 9 }, (_, i) => ({ name: `--acme-gap-${i}`, value: '8px' }));
  const other = { name: '--field-ground', value: '#ffffff' };
  const base = themeBase([other, { name: '--acme-ink', value: '#111111' }, ...sizes]);
  assert.equal(base.prefix, '--acme-');
  assert.deepEqual(Object.keys(base.tokens.color ?? {}), ['$type', 'field-ground', 'ink']);
  assert.equal(base.map['color.field-ground'], '--field-ground');
  // Twin: two in ten.
  assert.equal(themeBase([other, { ...other, name: '--field-ink' }, ...sizes]).prefix, '--');
});

test('the scales of a theme by the words they go by: plural corners, text sizes, blurs, breakpoints', () => {
  const groups = {
    radius: ['radii-sm', 'radii-full'],
    fontSize: ['text-xs', 'text-2xl', 'text-base'],
    size: ['blur-xs', 'breakpoint-md', 'container-sm'],
    space: ['spacing-4', 'text-gap'],
  };
  const { tokens } = themeBase(
    Object.values(groups)
      .flat()
      .map((name) => ({ name: `--acme-${name}`, value: '4px' })),
  );
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(tokens).map(([group, all]) => [group, Object.keys(all).slice(1)]),
    ),
    groups,
  );
});
