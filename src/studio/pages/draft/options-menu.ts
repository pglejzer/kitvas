// The options of a version on the canvas (plan 25): the Options pill in the pill row and the menu
// it opens, one block per option. It is written only for a version that has options; every value is
// a link, so the menu works without the script. The page script (`client/studio/options/`) switches
// in place and draws the caption. The markup (`data-options-*`, `data-option`, `data-value`,
// `data-default`) is the contract with it: change both together.

import {
  type DraftOption,
  type OptionChoice,
  THEME_OPTION,
  type Translate,
} from '../../../shared/index.ts';
import { addedMark } from '../added-mark.ts';
import { type Html, html } from '../html.ts';
import { icon } from '../icons/icon.ts';

export type OptionsInput = {
  t: Translate;
  /** The version's options, from `readOptions`; none: nothing is written. */
  options: readonly DraftOption[];
  /** The values that differ from the defaults (`DraftChoice.options`). */
  differ: OptionChoice;
  /** The link to this view with these values that differ (`draft-stage.ts` adds the width). */
  hrefFor: (differ: OptionChoice) => string;
  /** The kit's themes that come from the project's additions, and the mark's text (`added-mark.ts`). */
  added?: {
    themes: readonly string[];
    note: string;
    /** The added themes that carry colour swaps, and their note (a proposal for the design system). */
    proposed: readonly string[];
    proposalNote: string;
  };
};

/** A section's label in a pill's menu, above its rows; the group's name says it to a screen reader. */
export const pillHead = (label: string): Html =>
  html`<p class="k-meta pill-head" aria-hidden="true">${label}</p>`;

/** The value an option shows now. */
const shownOf = (option: DraftOption, differ: OptionChoice): string =>
  differ[option.id] ?? option.default;

/** The values that differ from the defaults, with `option` set to `value`. */
function withValue(
  options: readonly DraftOption[],
  differ: OptionChoice,
  option: DraftOption,
  value: string,
): OptionChoice {
  const next: OptionChoice = {};
  for (const one of options) {
    const chosen = one.id === option.id ? value : shownOf(one, differ);
    if (chosen !== one.default) next[one.id] = chosen;
  }
  return next;
}

/** One option: its name, then a row for each of its values, the one in use with a check. */
function block(input: OptionsInput, option: DraftOption): Html {
  const { options, differ, hrefFor } = input;
  const shown = shownOf(option, differ);
  const values = option.values.map((value) => {
    const href = hrefFor(withValue(options, differ, option, value.id));
    const current = value.id === shown ? html` aria-current="true"` : '';
    const marked =
      option.id === THEME_OPTION && input.added?.themes.includes(value.id) === true
        ? addedMark(
            input.added.proposed.includes(value.id) ? input.added.proposalNote : input.added.note,
          )
        : '';
    return html`<a class="k-menu-item" href="${href}" data-value="${value.id}"${current}><span>${value.label}${marked}</span>${icon('check')}</a>`;
  });
  return html`<div class="pill-block" data-option="${option.id}" data-default="${option.default}" role="group" aria-label="${option.label}">${pillHead(option.label)}${values}</div>`;
}

/**
 * The pill: an icon, "Options", how many the version has, a dot while the values are not the
 * defaults, and a chevron. The word goes first when the canvas is narrow (the fit,
 * `client/studio/canvas/fit/`), so the button names itself. At the menu's end Reset and (in Edit,
 * on the latest version) Make default, which need the script: it shows them off the defaults.
 */
export function optionsPill(input: OptionsInput): Html {
  const { t, differ } = input;
  // One value is no choice: the theme a page wears alone.
  const options = input.options.filter((option) => option.values.length > 1);
  if (options.length === 0) return html``;
  const word = t('studio.edit.options.pill');
  const label = t('studio.edit.options.pillLabel', { count: options.length });
  const off = Object.keys(differ).length > 0 ? '' : html` hidden`;
  const blocks = options.map((option) => block(input, option));
  const reset = t('studio.edit.options.reset');
  const make = t('studio.edit.options.makeDefault');
  const end = html`<div class="pill-block" data-options-end hidden><button type="button" class="k-menu-item" data-options-reset title="${t('studio.edit.options.resetTitle')}">${reset}</button><button type="button" class="k-menu-item" data-options-default title="${t('studio.edit.options.makeDefaultTitle')}" hidden>${make}</button></div>`;
  return html`<div class="k-pop k-pill"><details class="pill-menu pill-options" data-pill-menu><summary class="k-btn" aria-label="${label}" title="${t('studio.edit.options.pillTitle')}">${icon('sliders')}<span class="pill-word">${word}</span><span class="pill-count k-meta">${options.length}</span><span class="pill-off" data-options-off title="${t('studio.edit.options.off')}"${off}></span>${icon('chevron-down')}</summary><div class="k-pop k-menu pill-sizes" role="group" aria-label="${t('studio.edit.options.menu')}">${blocks}${end}</div></details></div>`;
}
