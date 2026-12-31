import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Draft, States } from '../../../../src/drafts/index.ts';
import type { DraftOption } from '../../../../src/shared/index.ts';
import { choiceLink } from '../../../../src/studio/pages/draft/draft-links.ts';
import { pills } from '../../../../src/studio/pages/draft/draft-stage.ts';
import { escapeHtml } from '../../../../src/studio/pages/html.ts';
import type { DraftChoice } from '../../../../src/studio/views/draft-query.ts';
import { t } from '../../../helpers/translate.ts';

const DRAFT: Draft = {
  schemaVersion: 1,
  slug: 'shop',
  title: 'Shop',
  kind: 'screen',
  kit: { id: 'kitvas-ui', version: '1.10.0', hash: 'a'.repeat(64) },
  createdAt: '2026-11-22T10:00:00.000Z',
  versions: [{ number: 1, createdAt: '2026-11-22T10:00:00.000Z' }],
};

const STATES: States = {
  schemaVersion: 1,
  default: 'filled',
  states: [
    { id: 'filled', label: 'With data' },
    { id: 'empty', label: 'Empty' },
  ],
};

const OPTIONS: DraftOption[] = [
  {
    id: 'columns',
    label: 'Columns',
    default: '3',
    values: [
      { id: '3', label: '3' },
      { id: '2', label: '2' },
    ],
  },
  {
    id: 'cards',
    label: 'Cards',
    default: 'outlined',
    values: [
      { id: 'outlined', label: 'Outlined' },
      { id: 'filled', label: 'Filled' },
    ],
  },
];

const CHOICE: DraftChoice = { version: 1, state: 'filled', width: 1280 };

const docked = (
  choice: DraftChoice = CHOICE,
  options: readonly DraftOption[] = OPTIONS,
  extra: Partial<DraftChoice> = {},
): string => {
  const shown = { ...choice, ...extra };
  return pills({
    t,
    choice: shown,
    states: STATES,
    link: choiceLink(DRAFT, shown),
    breakpoints: [768, 1280],
    options,
  }).text;
};

const count = (text: string, part: string): number => text.split(part).length - 1;

/** The Options menu's markup. */
const menuOf = (text: string): string =>
  /<details class="pill-menu pill-options".*?<\/details>/.exec(text)?.[0] ?? '';

/** The value's link, whole. */
const linkOf = (menu: string, value: string): string =>
  new RegExp(`<a [^>]*data-value="${value}"[^>]*>.*?</a>`).exec(menu)?.[0] ?? '';

test('a version with two options has a pill menu between the state and the width', () => {
  const text = docked();
  const states = text.indexOf('data-dock="states"');
  const pill = text.indexOf('<details class="pill-menu pill-options" data-pill-menu>');
  const width = text.indexOf('data-dock="width"');
  assert.ok(states > 0 && pill > states && width > pill);
  const menu = menuOf(text);
  assert.ok(menu.includes('<summary class="k-btn"'));
  assert.ok(menu.includes('<div class="k-pop k-menu pill-sizes"'));
  // The count, the word and the dot; the dot is hidden at the defaults.
  assert.ok(menu.includes('<span class="pill-count k-meta">2</span>'));
  assert.ok(
    menu.includes(`<span class="pill-word">${escapeHtml(t('studio.edit.options.pill'))}</span>`),
  );
  assert.ok(/data-options-off [^>]*hidden>/.test(menu));
  // One block for each option, under its label; nothing follows the pill row.
  assert.equal(count(menu, 'data-option="'), 2);
  assert.ok(menu.includes('role="group" aria-label="Columns"'));
  assert.ok(menu.includes('<p class="k-meta pill-head" aria-hidden="true">Columns</p>'));
  assert.ok(text.endsWith('</div>'));
  assert.ok(!text.includes('opt-row'));
});

test('every value is a link that keeps the state and the other values; the one in use is marked', () => {
  const text = docked(CHOICE, OPTIONS, { options: { cards: 'filled' } });
  const menu = menuOf(text);
  const two = linkOf(menu, '2');
  assert.ok(
    two.includes(
      'href="/drafts/shop?version=1&amp;state=filled&amp;width=1280&amp;opt-columns=2&amp;opt-cards=filled"',
    ),
    two,
  );
  assert.ok(!two.includes('aria-current'));
  assert.ok(two.includes('href="#i-check"'));
  // A value that is the default writes no pair of its own.
  const three = linkOf(menu, '3');
  assert.ok(three.includes('aria-current="true"'));
  assert.ok(!three.includes('opt-columns'), three);
  assert.ok(linkOf(menu, 'filled').includes('aria-current="true"'));
  // The state links of the pills keep the values too.
  assert.ok(/data-state="empty" href="[^"]*opt-cards=filled/.test(text));
});

test('Reset and Make default stay hidden for the script; off the defaults the dot shows', () => {
  for (const text of [docked(), docked(CHOICE, OPTIONS, { options: { columns: '2' } })]) {
    const menu = menuOf(text);
    assert.ok(menu.includes('<div class="pill-block" data-options-end hidden>'));
    assert.ok(menu.includes('data-options-reset'));
    assert.ok(/data-options-default [^>]*hidden>/.test(menu));
  }
  const off = docked(CHOICE, OPTIONS, { options: { columns: '2' } });
  assert.ok(!/data-options-off [^>]*hidden>/.test(off));
});

test('a version without options writes no Options pill', () => {
  const text = docked(CHOICE, []);
  assert.ok(!text.includes('pill-options'));
  assert.ok(text.startsWith('<div class="pill-row"'));
  const bare = pills({
    t,
    choice: CHOICE,
    states: STATES,
    link: choiceLink(DRAFT, CHOICE),
    breakpoints: [],
  }).text;
  assert.ok(!bare.includes('pill-options'));
});

test('comparing two versions shows no options', () => {
  const text = docked(CHOICE, OPTIONS, { compare: 2 });
  assert.ok(!text.includes('pill-options'));
});

test('the width field carries the values that differ, so a typed width keeps them', () => {
  const text = docked(CHOICE, OPTIONS, { options: { columns: '2' } });
  assert.ok(text.includes('<input type="hidden" name="opt-columns" value="2" data-dock-option>'));
});

test('labels of options and values are escaped', () => {
  const nasty: DraftOption[] = [
    {
      id: 'tone',
      label: '<b>Tone</b>',
      default: 'a',
      values: [
        { id: 'a', label: '"Quiet" & <i>soft</i>' },
        { id: 'b', label: 'Loud' },
      ],
    },
  ];
  const text = docked(CHOICE, nasty);
  assert.ok(!text.includes('<b>Tone</b>'));
  assert.ok(text.includes(escapeHtml('<b>Tone</b>')));
  assert.ok(!text.includes('<i>soft</i>'));
  assert.ok(text.includes(escapeHtml('"Quiet" & <i>soft</i>')));
});

test('a theme value from the additions carries the mark; a base theme and another option do not', () => {
  const themed: DraftOption[] = [
    {
      id: 'theme',
      label: 'Theme',
      default: 'light',
      values: [
        { id: 'light', label: 'Light' },
        { id: 'sepia', label: 'Sepia' },
      ],
    },
    {
      id: 'columns',
      label: 'Columns',
      default: 'sepia',
      values: [{ id: 'sepia', label: 'Sepia' }],
    },
  ];
  const note = t('studio.edit.props.added', { source: '@mui/material' });
  const text = pills({
    t,
    choice: CHOICE,
    states: STATES,
    link: choiceLink(DRAFT, CHOICE),
    breakpoints: [768, 1280],
    options: themed,
    added: { themes: ['sepia'], note, proposed: [], proposalNote: '' },
  }).text;
  const menu = menuOf(text);
  assert.equal(count(menu, 'class="k-added"'), 1);
  assert.ok(menu.includes(`aria-label="${escapeHtml(note)}"`));
  assert.ok(/data-value="sepia"[^>]*><span>Sepia<span class="k-added"/.test(menu));
  assert.ok(!/data-value="light"[^>]*><span>Light<span/.test(menu));
});

test('a theme with colour swaps carries the proposal note, a theme of tokens only the added one', () => {
  const themed: DraftOption[] = [
    {
      id: 'theme',
      label: 'Theme',
      default: 'light',
      values: [
        { id: 'light', label: 'Light' },
        { id: 'sepia', label: 'Sepia' },
        { id: 'dusk', label: 'Dusk' },
      ],
    },
  ];
  const note = t('studio.edit.props.added', { source: 'the kit' });
  const proposalNote = t('studio.edit.props.proposal', { source: 'the kit' });
  const text = pills({
    t,
    choice: CHOICE,
    states: STATES,
    link: choiceLink(DRAFT, CHOICE),
    breakpoints: [768, 1280],
    options: themed,
    added: { themes: ['sepia', 'dusk'], note, proposed: ['dusk'], proposalNote },
  }).text;
  const menu = menuOf(text);
  assert.equal(count(menu, 'class="k-added"'), 2);
  assert.ok(
    new RegExp(
      `data-value="dusk"[^>]*><span>Dusk<span[^>]*aria-label="${escapeHtml(proposalNote)}"`,
    ).test(menu),
  );
  assert.ok(
    new RegExp(
      `data-value="sepia"[^>]*><span>Sepia<span[^>]*aria-label="${escapeHtml(note)}"`,
    ).test(menu),
  );
  assert.ok(proposalNote.includes('the design system needs these changes'));
});

test('an option with one value is no choice: it is not counted, and alone it draws no pill', () => {
  const theme: DraftOption = {
    id: 'theme',
    label: 'Theme',
    default: 'own',
    values: [{ id: 'own', label: 'Own' }],
  };
  assert.equal(docked(CHOICE, [...OPTIONS, theme]), docked());
  assert.equal(docked(CHOICE, [theme]), docked(CHOICE, []));
});
