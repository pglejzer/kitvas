// A bundle's first render, in the studio (`runtime.ts`) and in a published page (`alone.ts`).
//
// The values of the options the address asks for (else the defaults) are on the root before the
// first render, which gets them as its prop; the theme's own attributes are on the root and the
// body.

import { choiceFromQuery } from '../../../src/shared/values/options.ts';
import { type Choices, createChoices } from './options.ts';
import type { Bundle, Mounted } from './swap.ts';
import { createThemeSwitch, type ThemeSwitch } from './theme-attributes.ts';

export function firstRender(input: Bundle): {
  themeSwitch: ThemeSwitch;
  choices: Choices;
  mounted: Mounted;
} {
  const themeSwitch = createThemeSwitch(
    [document.documentElement, document.body],
    input.themes ?? {},
  );
  const choices = createChoices(
    document.documentElement,
    input.options,
    choiceFromQuery(input.options, new URLSearchParams(location.search)),
    themeSwitch,
  );
  const mounted = input.mount();
  mounted.render(input.initial, choices.get());
  return { themeSwitch, choices, mounted };
}
