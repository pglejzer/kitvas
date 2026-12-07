import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createChoices } from '../../../../client/frame/page/options.ts';
import {
  createThemeSwitch,
  type ThemeAttributes,
} from '../../../../client/frame/page/theme-attributes.ts';
import type { DraftOption } from '../../../../src/shared/values/options.ts';

const THEME: DraftOption = {
  id: 'theme',
  label: 'Theme',
  default: 'light',
  values: [
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
    { id: 'night', label: 'Night' },
  ],
};

const THEMES: ThemeAttributes = {
  dark: { 'data-acme-scheme': 'dark', class: 'is-dark dim' },
  night: { 'data-acme-scheme': 'night', class: 'dim' },
};

/** An element that keeps its attributes and its classes. */
function fakeElement() {
  const attributes = new Map<string, string>();
  const classes = new Set<string>();
  return {
    attributes,
    classes,
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
    removeAttribute: (name: string) => void attributes.delete(name),
    classList: {
      add: (...names: string[]) => {
        for (const name of names) classes.add(name);
      },
      remove: (...names: string[]) => {
        for (const name of names) classes.delete(name);
      },
    },
  };
}

/**
 * A page as the runtime sets it up: the root holds the choice and is the first target of the
 * theme, the body the second. The body holds a class of its own.
 */
function page(options: DraftOption[], first: Record<string, string>) {
  const root = fakeElement();
  const body = fakeElement();
  body.classes.add('page');
  const themes = createThemeSwitch([root, body], THEMES);
  const choices = createChoices(root, options, first, themes);
  return { root, body, themes, choices };
}

/** A target's own attributes, without the root's `data-opt-*`, which the choice writes. */
const themeAttributes = (target: ReturnType<typeof fakeElement>): [string, string][] =>
  [...target.attributes].filter(([name]) => !name.startsWith('data-opt-'));

test("a theme's attributes are on both targets, and another theme's are taken off both", () => {
  const view = page([THEME], { theme: 'dark' });
  assert.deepEqual(themeAttributes(view.root), [['data-acme-scheme', 'dark']]);
  assert.deepEqual(themeAttributes(view.body), [['data-acme-scheme', 'dark']]);
  assert.deepEqual([...view.root.classes].sort(), ['dim', 'is-dark']);
  assert.deepEqual([...view.body.classes].sort(), ['dim', 'is-dark', 'page']);
  // The choice stays on the root alone.
  assert.equal(view.root.attributes.get('data-opt-theme'), 'dark');
  assert.equal(view.body.attributes.has('data-opt-theme'), false);

  view.choices.set({ theme: 'night' });
  assert.deepEqual(themeAttributes(view.root), [['data-acme-scheme', 'night']]);
  assert.deepEqual(themeAttributes(view.body), [['data-acme-scheme', 'night']]);
  // A class both themes name stays on both; the one only the first named goes from both.
  assert.deepEqual([...view.root.classes].sort(), ['dim']);
  assert.deepEqual([...view.body.classes].sort(), ['dim', 'page']);

  // The default theme has none.
  view.choices.set({ theme: 'light' });
  assert.deepEqual(themeAttributes(view.root), []);
  assert.deepEqual(themeAttributes(view.body), []);
  assert.deepEqual([...view.root.classes], []);
  assert.deepEqual([...view.body.classes], ['page']);
  assert.equal(view.root.attributes.get('data-opt-theme'), 'light');
});

test('a class another script put on the root stays', () => {
  const root = fakeElement();
  const body = fakeElement();
  root.classes.add('app-ready');
  body.classes.add('page');
  const themes = createThemeSwitch([root, body], THEMES);
  const choices = createChoices(root, [THEME], { theme: 'dark' }, themes);
  assert.deepEqual([...root.classes].sort(), ['app-ready', 'dim', 'is-dark']);
  // A script adds a class while the theme shows: a switch of theme leaves it too.
  root.classes.add('late');
  choices.set({ theme: 'night' });
  assert.deepEqual([...root.classes].sort(), ['app-ready', 'dim', 'late']);
  choices.set({ theme: 'light' });
  assert.deepEqual([...root.classes].sort(), ['app-ready', 'late']);
  assert.deepEqual([...body.classes], ['page']);
});

test('a build without the option theme takes the attributes off both, a new build brings its own', () => {
  const view = page([THEME], { theme: 'dark' });
  view.choices.swap([]);
  for (const target of [view.root, view.body]) assert.deepEqual(themeAttributes(target), []);
  assert.deepEqual([...view.root.classes], []);
  assert.deepEqual([...view.body.classes], ['page']);

  const next = page([THEME], { theme: 'dark' });
  next.themes.use({ dark: { 'data-scheme': 'dark' } });
  next.choices.swap([THEME]);
  for (const target of [next.root, next.body]) {
    assert.deepEqual(themeAttributes(target), [['data-scheme', 'dark']]);
  }
  assert.deepEqual([...next.root.classes], []);
  assert.deepEqual([...next.body.classes], ['page']);
});

test('options without a theme leave both targets alone', () => {
  const columns: DraftOption = {
    id: 'columns',
    label: 'Columns',
    default: '3',
    values: [
      { id: '3', label: 'Three' },
      { id: '2', label: 'Two' },
    ],
  };
  const view = page([columns], { columns: '2' });
  assert.deepEqual([...view.root.attributes], [['data-opt-columns', '2']]);
  assert.deepEqual([...view.root.classes], []);
  assert.deepEqual([...view.body.attributes], []);
  assert.deepEqual([...view.body.classes], ['page']);
});
