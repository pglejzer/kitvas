import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  cssVarName,
  formatTokenValue,
  readCssVarMap,
  tokenSheet,
  unknownTokenVars,
} from '../../../src/kit/domain/css-vars.ts';
import { type FlatToken, flattenTokens } from '../../../src/kit/domain/tokens.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';

const file = join(PLUGIN_ROOT, 'test', 'fixtures', 'kits', 'tiny', 'json', 'tokens.json');
const { tokens } = flattenTokens(JSON.parse(readFileSync(file, 'utf8')));

const sheet = (
  base: FlatToken[],
  cssVarMap: Record<string, string> = {},
  themeTokens: Record<string, FlatToken[]> = {},
): string => tokenSheet({ tokens: base, cssVarMap, themeTokens });

test('names are --kit- plus the path in kebab case', () => {
  assert.equal(cssVarName(['color', 'inkSoft']), '--kit-color-ink-soft');
  assert.equal(cssVarName(['space', '2xl']), '--kit-space-2xl');
  assert.equal(cssVarName(['font', 'Body Text']), '--kit-font-body-text');
});

test('values are written as CSS', () => {
  assert.deepEqual(tokens.map(formatTokenValue), [
    '#1d2025',
    '#1d2025',
    'rgb(0 0 0 / 0.5)',
    '#ffffff',
    '8px',
    '0px',
    'Inter, "Segoe UI", sans-serif',
    '700',
    '120ms',
  ]);
});

test('a zero dimension keeps its unit', () => {
  for (const unit of ['px', 'rem']) {
    const zero = flattenTokens({ t: { $type: 'dimension', $value: { value: 0, unit } } });
    const [token] = zero.tokens;
    assert.ok(token);
    assert.equal(formatTokenValue(token), `0${unit}`);
  }
});

test('a zero duration keeps its unit', () => {
  const zero = flattenTokens({ t: { $type: 'duration', $value: { value: 0, unit: 'ms' } } });
  const [token] = zero.tokens;
  assert.ok(token);
  assert.equal(formatTokenValue(token), '0ms');
});

test('a kit without a map or themes has every token under :root', () => {
  assert.equal(
    sheet(tokens),
    [
      ':root {',
      '  --kit-color-ink: #1d2025;',
      '  --kit-color-accent: #1d2025;',
      '  --kit-color-veil: rgb(0 0 0 / 0.5);',
      '  --kit-color-paper: #ffffff;',
      '  --kit-space-sm: 8px;',
      '  --kit-space-none: 0px;',
      '  --kit-font-body: Inter, "Segoe UI", sans-serif;',
      '  --kit-font-weight-bold: 700;',
      '  --kit-motion-fast: 120ms;',
      '}',
      '',
    ].join('\n'),
  );
  assert.equal(sheet([]), '');
});

test('a mapped token follows the system variable on :root and body, else its own value; a bad name keeps the value', () => {
  const map = {
    'color.ink': '--brand-ink',
    'space.sm': 'red; } body {',
    'font.body': '--brand-font',
  };
  assert.equal(
    sheet(tokens.slice(0, 5), map),
    [
      ':root {',
      '  --kit-color-accent: #1d2025;',
      '  --kit-color-veil: rgb(0 0 0 / 0.5);',
      '  --kit-color-paper: #ffffff;',
      '  --kit-space-sm: 8px;',
      '}',
      // A var() is worked out where it is declared: a theme's attributes are on the body. A
      // system that declares its variables only inside its own components (Ant Design) has none
      // there, and the token's own value stands.
      ':root, body {',
      '  --kit-color-ink: var(--brand-ink, #1d2025);',
      '}',
      '',
    ].join('\n'),
  );
});

test("each theme's tokens come after the base, under its value of the option theme", () => {
  const dark = flattenTokens({
    color: {
      $type: 'color',
      ink: { $value: { colorSpace: 'srgb', components: [0.8, 0.8, 0.8] } },
      veil: { $value: { colorSpace: 'srgb', components: [1, 1, 1], alpha: 0.5 } },
    },
  }).tokens;
  assert.equal(
    sheet(tokens.slice(0, 3), { 'color.ink': '--brand-ink' }, { light: [], dark }),
    [
      ':root {',
      '  --kit-color-accent: #1d2025;',
      '  --kit-color-veil: rgb(0 0 0 / 0.5);',
      '}',
      ':root, body {',
      '  --kit-color-ink: var(--brand-ink, #1d2025);',
      '}',
      '[data-opt-theme="dark"] {',
      '  --kit-color-veil: rgb(255 255 255 / 0.5);',
      '}',
      // The theme's own value of a mapped token: on the body too, or the base's var() would win there.
      '[data-opt-theme="dark"], [data-opt-theme="dark"] body {',
      '  --kit-color-ink: #cccccc;',
      '}',
      '',
    ].join('\n'),
  );
});

test("a theme the project adds sets the system's own variable of a mapped token too", () => {
  const night = flattenTokens({
    color: { ink: { $type: 'color', $value: { colorSpace: 'srgb', components: [1, 1, 1] } } },
  }).tokens;
  const kit = {
    tokens: tokens.slice(0, 1),
    cssVarMap: { 'color.ink': '--brand-ink' },
    themeTokens: { night },
  };
  const rule = '[data-opt-theme="night"], [data-opt-theme="night"] body {\n';
  const own = '  --kit-color-ink: #ffffff;\n';
  assert.ok(tokenSheet(kit).endsWith(`${rule}${own}}\n`));
  assert.ok(
    tokenSheet({ ...kit, projectThemes: ['night'] }).endsWith(
      `${rule}${own}  --brand-ink: #ffffff;\n}\n`,
    ),
  );
});

test("the pair of a project's look shows while the system's own switch is on, too", () => {
  const night = flattenTokens({
    color: { ink: { $type: 'color', $value: { colorSpace: 'srgb', components: [1, 1, 1] } } },
  }).tokens;
  const kit = (attributes: Record<string, string>) => ({
    tokens: tokens.slice(0, 1),
    cssVarMap: { 'color.ink': '--brand-ink' },
    themeTokens: { 'paper-dark': night },
    projectThemes: ['paper', 'paper-dark'],
    themes: { list: [{ id: 'paper-dark', attributes, look: 'paper' }] },
  });
  const rule = (on: string): string =>
    [
      '[data-opt-theme="paper-dark"], [data-opt-theme="paper-dark"] body,',
      `[data-opt-theme="paper"]${on}, [data-opt-theme="paper"]${on} body {\n`,
    ].join(' ');
  const own = '  --kit-color-ink: #ffffff;\n  --brand-ink: #ffffff;\n}\n';
  assert.ok(
    tokenSheet(kit({ 'data-brand': 'dark' })).endsWith(`${rule('[data-brand="dark"]')}${own}`),
  );
  assert.ok(tokenSheet(kit({ class: 'dark dim' })).endsWith(`${rule('.dark.dim')}${own}`));
});

test("a look's pair with no switch of the app stands under its own id alone, and the look keeps its values", () => {
  const ink = (value: number) =>
    flattenTokens({
      color: {
        ink: {
          $type: 'color',
          $value: { colorSpace: 'srgb', components: [value, value, value] },
        },
      },
    }).tokens;
  const sheet = tokenSheet({
    tokens: tokens.slice(0, 1),
    cssVarMap: {},
    themeTokens: { paper: ink(0), 'paper-dark': ink(1) },
    themes: { list: [{ id: 'paper-dark', attributes: {}, look: 'paper' }] },
  });
  assert.equal(
    sheet,
    [
      ':root {',
      '  --kit-color-ink: #1d2025;',
      '}',
      '[data-opt-theme="paper"] {',
      '  --kit-color-ink: #000000;',
      '}',
      '[data-opt-theme="paper-dark"] {',
      '  --kit-color-ink: #ffffff;',
      '}',
      '',
    ].join('\n'),
  );
});

test("a theme's colour swaps stand in its rule, after its tokens; without swaps the sheet is the same", () => {
  const dark = flattenTokens({
    color: { ink: { $type: 'color', $value: { colorSpace: 'srgb', components: [1, 1, 1] } } },
  }).tokens;
  const themeTokens = { light: [], dark, dim: [] };
  const kit = { tokens: tokens.slice(0, 1), cssVarMap: {}, themeTokens };
  const plain = [
    ':root {',
    '  --kit-color-ink: #1d2025;',
    '}',
    '[data-opt-theme="dark"] {',
    '  --kit-color-ink: #ffffff;',
  ];
  assert.equal(tokenSheet({ ...kit, swaps: {} }), [...plain, '}', ''].join('\n'));
  assert.equal(tokenSheet({ ...kit, swaps: {} }), tokenSheet(kit));
  assert.equal(
    tokenSheet({
      ...kit,
      swaps: {
        dark: [{ color: '#ffffff', role: 'ground', value: '#161616' }],
        dim: [{ color: '#ffffff', role: 'ground', value: '#333333' }],
      },
    }),
    [
      ...plain,
      '  --kit-swap-ground-ffffff: #161616;',
      '}',
      '[data-opt-theme="dim"] {',
      '  --kit-swap-ground-ffffff: #333333;',
      '}',
      '',
    ].join('\n'),
  );
});

test('the cssVars map keeps entries that name a token and a custom property', () => {
  const raw = JSON.parse(
    '{"color.ink":"--brand-ink","color.nope":"--brand-nope","space.sm":42,"__proto__":"--x"}',
  ) as unknown;
  const { map, issues } = readCssVarMap(raw, tokens);
  assert.deepEqual(map, { 'color.ink': '--brand-ink' });
  assert.equal(Object.getPrototypeOf(map), Object.prototype);
  assert.deepEqual(issues, [
    {
      path: 'tokens.cssVars.map',
      key: 'kitIssue.tokenAliasMissing',
      params: { path: '--brand-nope', target: 'color.nope' },
    },
    {
      path: 'tokens.cssVars.map',
      key: 'kitIssue.tokenShape',
      params: { path: 'space.sm', type: 'cssVars.map' },
    },
    {
      path: 'tokens.cssVars.map',
      key: 'kitIssue.tokenAliasMissing',
      params: { path: '--x', target: '__proto__' },
    },
  ]);
});

test('a theme path maps a token onto the variable the probe defines', () => {
  assert.equal(
    sheet(tokens.slice(0, 1), { 'color.ink': 'theme(colors.primary)' }),
    [
      ':root, body {',
      '  --kit-color-ink: var(--kitvas-theme-colors-primary, #1d2025);',
      '}',
      '',
    ].join('\n'),
  );
  const { map, issues } = readCssVarMap({ 'color.ink': 'theme(colors.primary)' }, tokens);
  assert.deepEqual(map, { 'color.ink': 'theme(colors.primary)' });
  assert.deepEqual(issues, []);
});

test('a map value that is neither a property nor a theme path is an issue', () => {
  const raw = { 'color.ink': 'theme(colors.primary', 'space.sm': 'theme()' };
  const { map, issues } = readCssVarMap(raw, tokens);
  assert.deepEqual(map, {});
  assert.deepEqual(
    issues.map((issue) => [issue.key, issue.params]),
    [
      ['kitIssue.tokenShape', { path: 'color.ink', type: 'cssVars.map' }],
      ['kitIssue.tokenShape', { path: 'space.sm', type: 'cssVars.map' }],
    ],
  );
});

test('a cssVars map that is not an object is one issue', () => {
  for (const raw of [[], 'x', null]) {
    assert.deepEqual(readCssVarMap(raw, tokens), {
      map: {},
      issues: [
        {
          path: 'tokens.cssVars.map',
          key: 'kitIssue.tokenShape',
          params: { path: 'tokens.cssVars.map', type: 'cssVars.map' },
        },
      ],
    });
  }
});

test('a variable no token gives is found once a file, with the name it was meant to be', () => {
  const kit: FlatToken[] = [
    { path: ['fontSize', 'sm'], type: 'dimension', value: { value: 14, unit: 'px' } },
    { path: ['color', 'brand'], type: 'number', value: 1 },
  ];
  const files = {
    'components/Button.module.css': [
      '.b { font-size: var(--kit-fontSize-sm); color: var(--kit-color-brand); }',
      '.c { font-size: var( --kit-fontSize-sm ); }',
    ].join('\n'),
    'components/Button.tsx':
      "export const B = () => <b style={{ color: 'var(--kit-color-ink)' }} />;",
  };
  assert.deepEqual(unknownTokenVars(files, kit), [
    {
      file: 'components/Button.module.css',
      name: '--kit-fontSize-sm',
      nearest: '--kit-font-size-sm',
    },
    { file: 'components/Button.tsx', name: '--kit-color-ink', nearest: undefined },
  ]);
  const known = { 'components/A.module.css': '.a { color: var(--kit-color-brand); }' };
  assert.deepEqual(unknownTokenVars(known, kit), []);
});

test('a token name that ends at an interpolation is skipped', () => {
  const kit: FlatToken[] = [{ path: ['color', 'brand'], type: 'number', value: 1 }];
  const DOLLAR = '$';
  const files = {
    'components/Tone.tsx': [
      `export const a = \`var(--kit-color-${DOLLAR}{tone})\`;`,
      "export const b = 'var(--kit-color-nope)';",
    ].join('\n'),
  };
  assert.deepEqual(unknownTokenVars(files, kit), [
    { file: 'components/Tone.tsx', name: '--kit-color-nope', nearest: undefined },
  ]);
});
