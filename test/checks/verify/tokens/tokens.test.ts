// The step `tokens` in the kit's other themes: each theme with a token file of the kit is opened
// once more in that theme (`Inspect.theme`), and the mapped variables are held to its values.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tokensStep } from '../../../../src/checks/app/verify/tokens.ts';
import type { Inspect, InspectReport } from '../../../../src/checks/index.ts';
import type { FlatToken, LoadedKit } from '../../../../src/kit/index.ts';
import { acmeLoaded, catalog, report } from '../support.ts';

const PAGE = catalog().path;
const BUILD = catalog({ shown: ['Button.1', 'Button.2'] });

const ink = (red: number, green: number, blue: number): FlatToken => ({
  path: ['color', 'ink'],
  type: 'color',
  value: { colorSpace: 'srgb', components: [red, green, blue] },
});

/** The base: a dark ink (`#1a1a1a`), a blue accent (`#0055ff`) and a spacing of 8 px. */
const TOKENS: FlatToken[] = [
  ink(0.102, 0.102, 0.102),
  {
    path: ['color', 'accent'],
    type: 'color',
    value: { colorSpace: 'srgb', components: [0, 0.3333, 1] },
  },
  { path: ['space', 'sm'], type: 'dimension', value: { value: 8, unit: 'px' } },
];

const MAP = {
  'color.ink': '--acme-color-ink',
  'color.accent': '--acme-color-accent',
  'space.sm': '--acme-space-2',
};
const VARS = ['--acme-color-ink', '--acme-color-accent', '--acme-space-2'];

/** What the dark theme's file changes: a light ink, `#e6e6e6`. */
const DARK_VALUES = [ink(0.902, 0.902, 0.902)];

type ThemeEntry = {
  id: string;
  label: string;
  file?: string;
  attributes?: Record<string, string>;
};

const LIGHT: ThemeEntry = { id: 'light', label: 'Light' };
const DARK: ThemeEntry = {
  id: 'dark',
  label: 'Dark',
  file: 'json/tokens.dark.json',
  attributes: { 'data-acme-scheme': 'dark' },
};
/** A theme the provider switches by its props alone: no token file of its own (ADR 0106). */
const DIM: ThemeEntry = { id: 'dim', label: 'Dim' };

/**
 * The acme kit with `list` as its themes, `light` the default, as `loadKit` gives it: `changed`
 * holds the tokens whose values each theme changes. `provider` is its provider's props per theme.
 */
function themedAcme(
  list: ThemeEntry[],
  changed: Record<string, FlatToken[]> = {},
  provider: Record<string, { props: Record<string, string> }> = {},
): LoadedKit {
  const loaded = acmeLoaded(
    (json) => {
      (json.tokens as Record<string, unknown>).themes = { default: 'light', list };
      const [first] = (json.runtime as { providers: Record<string, unknown>[] }).providers;
      if (first && Object.keys(provider).length > 0) first.themes = provider;
    },
    { tokens: TOKENS, cssVarMap: MAP },
  );
  return {
    ...loaded,
    themes: {
      default: 'light',
      list: list.map((theme) => ({
        id: theme.id,
        label: theme.label,
        added: false,
        attributes: theme.attributes ?? {},
      })),
    },
    themeTokens: Object.fromEntries(list.map((theme) => [theme.id, changed[theme.id] ?? []])),
  };
}

/** A page whose variables hold these colours for the ink and the accent, and 8 px. */
function painted(inkHex: string, accentHex: string): Partial<InspectReport> {
  const colours = { '--acme-color-ink': inkHex, '--acme-color-accent': accentHex };
  return {
    vars: { ...colours, '--acme-space-2': '8px' },
    colors: { ...colours, '--acme-space-2': null },
    lengths: { '--acme-color-ink': null, '--acme-color-accent': null, '--acme-space-2': 8 },
  };
}

const LIGHT_PAGE = painted('#1a1a1a', '#0055ff');
const DARK_PAGE = painted('#e6e6e6', '#0055ff');

/** Answers by the theme the page is opened in, `''` for none, and records every look. */
function themedInspector(answers: Record<string, Partial<InspectReport>>) {
  const asked: Inspect[] = [];
  return {
    asked,
    inspect: async (input: Inspect): Promise<InspectReport> => {
      asked.push(input);
      return report(answers[input.theme ?? '']);
    },
  };
}

/** The look of the default theme: the first example, every mapped variable, no font. */
const FIRST: Inspect = {
  page: PAGE,
  search: '?example=Button.1',
  width: 1280,
  height: 800,
  vars: VARS,
  fonts: [],
};

test("a theme's token file is compared in that theme", async () => {
  const loaded = themedAcme([LIGHT, DARK], { dark: DARK_VALUES });
  const inspector = themedInspector({ '': LIGHT_PAGE, dark: DARK_PAGE });
  // The dark page's light ink is right in the dark theme, where the base's dark ink would not be.
  assert.deepEqual(await tokensStep({ loaded, build: BUILD, inspect: inspector.inspect }), {
    state: 'passed',
    issues: [],
  });
  assert.deepEqual(inspector.asked, [FIRST, { ...FIRST, theme: 'dark' }]);
});

test('a wrong value in a theme file is reported with the theme', async () => {
  const loaded = themedAcme([LIGHT, DARK], { dark: DARK_VALUES });
  const wrong: Partial<InspectReport> = {
    vars: { '--acme-color-ink': '#333333', '--acme-color-accent': '', '--acme-space-2': '8px' },
    colors: { '--acme-color-ink': '#333333', '--acme-color-accent': null, '--acme-space-2': null },
    lengths: { '--acme-color-ink': null, '--acme-color-accent': null, '--acme-space-2': 8 },
  };
  const inspector = themedInspector({ '': LIGHT_PAGE, dark: wrong });
  assert.deepEqual(await tokensStep({ loaded, build: BUILD, inspect: inspector.inspect }), {
    state: 'failed',
    issues: [
      {
        step: 'tokens',
        path: 'tokens.color.ink',
        key: 'kitIssue.tokenMismatchTheme',
        params: {
          token: 'color.ink',
          expected: '#e6e6e6',
          actual: '#333333',
          variable: '--acme-color-ink',
          theme: 'dark',
        },
      },
      {
        step: 'tokens',
        path: 'tokens.color.accent',
        key: 'kitIssue.tokenUnreadTheme',
        params: { variable: '--acme-color-accent', token: 'color.accent', theme: 'dark' },
      },
    ],
  });
});

test('a kit with only the default theme is inspected once', async () => {
  const kits = [
    themedAcme([LIGHT]),
    // No themes at all.
    acmeLoaded(undefined, { tokens: TOKENS, cssVarMap: MAP }),
  ];
  for (const loaded of kits) {
    const inspector = themedInspector({ '': LIGHT_PAGE });
    assert.deepEqual(await tokensStep({ loaded, build: BUILD, inspect: inspector.inspect }), {
      state: 'passed',
      issues: [],
    });
    // As before themes were compared: one look, with no theme in its address.
    assert.deepEqual(inspector.asked, [FIRST]);
  }
});

test('a theme with no token file is not compared', async () => {
  const loaded = themedAcme(
    [LIGHT, DARK, DIM],
    { dark: DARK_VALUES },
    {
      dark: { props: { theme: 'dark' } },
      dim: { props: { theme: 'dim' } },
    },
  );
  // Were `dim` opened, none of its variables could be read.
  const inspector = themedInspector({
    '': LIGHT_PAGE,
    dark: DARK_PAGE,
    dim: { vars: { '--acme-color-ink': '', '--acme-color-accent': '', '--acme-space-2': '' } },
  });
  assert.deepEqual(await tokensStep({ loaded, build: BUILD, inspect: inspector.inspect }), {
    state: 'passed',
    issues: [],
  });
  assert.deepEqual(inspector.asked, [FIRST, { ...FIRST, theme: 'dark' }]);
});
