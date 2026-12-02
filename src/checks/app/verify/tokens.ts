// Step `tokens`: every token mapped onto a variable of the design system has the value the
// browser reads from that variable, inside the kit's providers. Each theme with a token file of the
// kit is opened in that theme and held to its own values (ADR 0114). For a written kit: every
// `var(--kit-…)` of its components names a token of the kit.

import {
  cssVarProperty,
  type FlatToken,
  formatTokenValue,
  type LoadedKit,
  unknownTokenVars,
} from '../../../kit/index.ts';
import type { CatalogReport } from '../../../render/index.ts';
import { nativeVariable } from '../../../shared/index.ts';
import type { VerifyIssue } from '../../domain/kit/kit-verify.ts';
import { compareMotion } from '../../domain/kit/motion-compare.ts';
import {
  colorHex,
  compareToken,
  type TokenExpected,
  tokenRgba,
} from '../../domain/kit/token-compare.ts';
import type { Inspect, InspectReport } from '../../ports/browser.ts';
import { EXAMPLE_VIEWPORT, exampleSearch } from './render.ts';
import { type Inspector, ran, SKIPPED, type StepResult } from './step.ts';

/** The page variables the kit's tokens are mapped onto, each once, in the map's order. */
export const mappedVariables = (loaded: LoadedKit): string[] => [
  ...new Set(Object.values(loaded.cssVarMap).map(nativeVariable)),
];

function expectedOf(token: FlatToken): TokenExpected {
  if (token.type !== 'color') return { type: token.type, css: formatTokenValue(token) };
  const rgba = tokenRgba(token.value.components, token.value.alpha ?? 1);
  return { type: 'color', css: colorHex(rgba), rgba };
}

export type TokensInput = {
  loaded: LoadedKit;
  /** The catalog build made for this run, with the mapped variables as its probe. */
  build: CatalogReport;
  inspect: Inspector;
};

const dotPath = (token: FlatToken): string => token.path.join('.');

export async function tokensStep({ loaded, build, inspect }: TokensInput): Promise<StepResult> {
  const mapped = Object.entries(loaded.cssVarMap);
  // Nothing mapped: nothing to compare. No page: nothing to read from.
  if (loaded.kit.tokens.cssVars === undefined || mapped.length === 0 || !build.built) {
    return SKIPPED;
  }

  // The first example puts the kit's providers on the page; a variable set on `:root` can be read
  // without any example. The browser reads each by its property, without a sheet's escaping.
  const first = build.shown[0];
  const look: Inspect = {
    page: build.path,
    search: first === undefined ? '' : exampleSearch(first),
    ...EXAMPLE_VIEWPORT,
    vars: mappedVariables(loaded).map(cssVarProperty),
    fonts: [],
  };
  const issues = compared(mapped, loaded.tokens, await inspect(look));
  // A theme with a file of the kit: the base with the file laid on it. A theme with none (its
  // provider props alone, or the project's additions) has no values of the system to hold.
  for (const theme of loaded.kit.tokens.themes?.list ?? []) {
    if (theme.file === undefined) continue;
    const changed = loaded.themeTokens[theme.id] ?? [];
    const own = new Map(changed.map((token) => [dotPath(token), token]));
    const values = loaded.tokens.map((token) => own.get(dotPath(token)) ?? token);
    const report = await inspect({ ...look, theme: theme.id });
    issues.push(...compared(mapped, values, report, theme.id));
  }
  return ran(issues);
}

/**
 * Each mapped token held to what the browser read from its variable. In a theme (`theme`) the
 * issues name it.
 */
function compared(
  mapped: readonly [string, string][],
  values: readonly FlatToken[],
  report: InspectReport,
  theme?: string,
): VerifyIssue[] {
  const tokens = new Map(values.map((token) => [dotPath(token), token]));
  const issues: VerifyIssue[] = [];
  for (const [name, value] of mapped) {
    const variable = cssVarProperty(nativeVariable(value));
    const token = tokens.get(name);
    // A map entry without a token is a `schema` issue.
    if (!token) continue;
    // A shadow or an easing is held to the browser's own writing of it, not to the variable's text.
    const motion =
      token.type === 'shadow'
        ? report.shadows[variable]
        : token.type === 'cubicBezier'
          ? report.easings[variable]
          : undefined;
    const verdict =
      token.type === 'shadow' || token.type === 'cubicBezier'
        ? compareMotion(expectedOf(token), motion ?? report.vars[variable] ?? '')
        : compareToken(expectedOf(token), {
            value: report.vars[variable] ?? '',
            color: report.colors[variable] ?? null,
            length: report.lengths[variable] ?? null,
          });
    if (verdict.result === 'same') continue;
    const path = `tokens.${name}`;
    const inTheme = theme === undefined ? {} : { theme };
    if (verdict.result === 'unread') {
      issues.push({
        step: 'tokens',
        path,
        key: theme === undefined ? 'kitIssue.tokenUnread' : 'kitIssue.tokenUnreadTheme',
        params: { variable, token: name, ...inTheme },
      });
      continue;
    }
    issues.push({
      step: 'tokens',
      path,
      key: theme === undefined ? 'kitIssue.tokenMismatch' : 'kitIssue.tokenMismatchTheme',
      params: {
        token: name,
        expected: verdict.expected,
        actual: verdict.actual,
        variable,
        ...inTheme,
      },
    });
  }
  return issues;
}

/**
 * `tokens` of a written kit, with no browser: a `var(--kit-…)` of its component files (path from
 * the kit folder -> text) that names no token leaves that value unset in every draft.
 */
export function writtenTokensStep(loaded: LoadedKit, files: Record<string, string>): StepResult {
  const placeOf = (file: string): string => {
    const from = file.replace(/(?:\.module\.css|\.css|\.tsx)$/, '');
    const index = loaded.kit.components.findIndex((component) => component.import.from === from);
    return index === -1 ? 'components' : `components.${index}`;
  };
  return ran(
    unknownTokenVars(files, loaded.tokens).map(
      ({ file, name, nearest }): VerifyIssue => ({
        step: 'tokens',
        path: placeOf(file),
        key: nearest === undefined ? 'kitIssue.tokenVarUnknown' : 'kitIssue.tokenVarMeant',
        params: nearest === undefined ? { file, name } : { file, name, nearest },
      }),
    ),
  );
}
