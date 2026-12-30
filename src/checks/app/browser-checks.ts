// The checks that need a browser: every state at every viewport, with a screenshot each, and the
// ui, ux and a11y rules over what each visit measured (ADR 0044).

import { basename, join } from 'node:path';
import { type DraftOption, pool, type Translate } from '../../shared/index.ts';
import type { IdEntry } from '../domain/code/ids.ts';
import type { SourceFile } from '../domain/code/source-rules.ts';
import type { RawFinding, Shot } from '../domain/findings/finding.ts';
import { MAX_FINDINGS_PER_RULE } from '../domain/guidelines/index.ts';
import { BETWEEN_VIEWPORTS, DEEP_VIEWPORTS, WIDE_VIEWPORT } from '../domain/page/facts.ts';
import {
  a11yFindings,
  CARD_PICTURE,
  componentsOf,
  type PageReport,
  runtimeFindings,
  SECTION_PICTURE,
  type Seen,
  VIEWPORTS,
} from '../domain/page/page.ts';
import { type CatalogComponent, usageFindings } from '../domain/page/usage.ts';
import {
  CRAFT_RULES,
  type CraftRule,
  DEEP_RULES,
  DEEP_WIDTH_RULE_IDS,
  type DeepRule,
  STATE_RULES,
  type StatesRule,
  stateKind,
  VISIT_RULES,
  type VisitInput,
  type VisitRule,
} from '../domain/rules/index.ts';
import type { Browser, Pass, Visit } from '../ports/browser.ts';

export type BrowserInput = {
  /** Absolute folder of the draft version. */
  versionDir: string;
  states: string[];
  ids: IdEntry[];
  /** The draft's code files: the usage rule reads an element's opening tag in them. */
  sources: SourceFile[];
  catalog: CatalogComponent[];
  /** The kit's style props, which a component with `styleProps` in its `styling` takes. */
  styleProps?: readonly string[];
  /** `kitvas check --deep`: the stress passes and the deep widths. */
  deep: boolean;
  /** The layout's `Screen:` kind; null when it has none. */
  screen: string | null;
  /** The state the others are compared with: `filled` when the draft has it, else its default. */
  baseline: string;
  /** The version's default state: its visit at 1280 px writes the pictures of the card and the sections. */
  defaultState: string;
  /** The draft's kind; `'screen'` when not given. A craft board is visited with the `craft` pass. */
  kind?: 'screen' | 'rework' | 'craft';
  /** The version's options (plan 25); each value other than its default is visited once more. */
  options?: readonly DraftOption[];
  /** The most visits open at once; the answer is the same at any number. */
  pages: number;
  /** Words a view's finding inside the message that says which view it was seen in. */
  t: Translate;
};

export type BrowserResult = {
  findings: RawFinding[];
  shots: Shot[];
  /** The shots of the other option values, each with the default combination's shot beside it. */
  optionShots: OptionShot[];
  browser: string;
  /** Some visit measured only the first FACTS_NODE_CAP elements. */
  truncated: boolean;
  /** The most forms and links the caps of the `forms` and `views` passes left out of one visit. */
  leftOut: PageReport['leftOut'];
  /** The visits that have no facts, named as their shots are: the page's rules saw nothing there. */
  unmeasured: string[];
  /** Every visit that measured facts; the rework rules of `runChecks` read them. */
  visits: VisitInput[];
};

/** The rules the browser checks run; tests pass their own. */
export type BrowserRules = {
  visit: readonly VisitRule[];
  states: readonly StatesRule[];
  deep: readonly DeepRule[];
  /** Ids of the visit rules that also run at the deep widths. */
  deepWidth: readonly string[];
  /** The rules of a craft board, on the visits whose report has craft facts; none when left out. */
  craft?: readonly CraftRule[];
};

export const BROWSER_RULES: BrowserRules = {
  visit: VISIT_RULES,
  states: STATE_RULES,
  deep: DEEP_RULES,
  deepWidth: DEEP_WIDTH_RULE_IDS,
  craft: CRAFT_RULES,
};

/** One visit of a state: its size, its passes, and whether it gets a screenshot. */
export type VisitPlan = { width: number; height: number; passes: Pass[]; shot: boolean };

/** The passes that use the page: they change it for good, so each runs once a state. */
const USES: readonly Pass[] = ['press', 'forms', 'views'];

/**
 * A phone and a laptop with their passes (both `states`, `reveal` and `graphics`, only the laptop
 * the uses: `press` and `forms`, and `views` with `deep`), the widths in between (ADR 0197) and a
 * wide screen with a shot and no passes, and with `deep` the deep widths, measured only. A craft
 * board gets the phone and the laptop with the `craft` pass alone, `deep` or not: it is a board of
 * sketches, not a screen to stress.
 */
export function visitPlan(deep: boolean, kind: BrowserInput['kind'] = 'screen'): VisitPlan[] {
  const extra: Pass[] = deep ? ['deep'] : [];
  const views: Pass[] = deep ? ['views'] : [];
  const [phone, laptop] = VIEWPORTS;
  if (kind === 'craft') {
    return [
      { ...phone, passes: ['craft'], shot: true },
      { ...laptop, passes: ['craft'], shot: true },
    ];
  }
  const plan: VisitPlan[] = [
    {
      ...phone,
      passes: ['reflow', 'focus', 'states', 'spacing', 'reveal', 'graphics', ...extra],
      shot: true,
    },
    {
      ...laptop,
      passes: [
        'focus',
        'states',
        'spacing',
        'reveal',
        'graphics',
        'press',
        'forms',
        ...extra,
        ...views,
      ],
      shot: true,
    },
    ...[...BETWEEN_VIEWPORTS, WIDE_VIEWPORT].map((size) => ({ ...size, passes: [], shot: true })),
  ];
  if (!deep) return plan;
  return [...plan, ...DEEP_VIEWPORTS.map((size) => ({ ...size, passes: [], shot: false }))];
}

const isMainWidth = (width: number): boolean =>
  VIEWPORTS.some((viewport) => viewport.width === width);

/** At most MAX_FINDINGS_PER_RULE findings of one rule from one run of it. */
const capped = (found: RawFinding[]): RawFinding[] => found.slice(0, MAX_FINDINGS_PER_RULE);

/** One finding of a kit component's own markup is all a person can do something about. */
function onePerComponent(found: RawFinding[]): RawFinding[] {
  const seen = new Set<unknown>();
  return found.filter((finding) => {
    if (finding.hint.key !== 'checkHint.kitInternal') return true;
    const component = finding.hint.params.component;
    if (seen.has(component)) return false;
    seen.add(component);
    return true;
  });
}

/**
 * The rules over the visits that have facts. At the phone and laptop widths every visit rule
 * runs, the deep rules where the visit has deep facts and the craft rules where it has craft
 * facts; at the deep widths only the rules named in `deepWidth`. The state rules run once per main
 * width: the baseline state's visit against the other states' visits, and not at all when the
 * baseline has no facts there.
 */
export function runRules(visits: readonly VisitInput[], rules: BrowserRules): RawFinding[] {
  const findings: RawFinding[] = [];
  const atDeepWidth = rules.visit.filter((rule) => rules.deepWidth.includes(rule.id));
  for (const visit of visits) {
    const main = isMainWidth(visit.seen.width);
    for (const rule of main ? rules.visit : atDeepWidth) {
      findings.push(...capped(onePerComponent(rule.run(visit))));
    }
    if (!main) continue;
    const { deep, craft } = visit.report;
    if (deep !== null) {
      for (const rule of rules.deep) findings.push(...capped(rule.run({ visit, deep })));
    }
    if (craft !== null) {
      for (const rule of rules.craft ?? []) findings.push(...capped(rule.run({ visit, craft })));
    }
  }
  for (const { width } of VIEWPORTS) {
    const here = visits.filter((visit) => visit.seen.width === width);
    const baseline = here.find((visit) => visit.stateKind === 'baseline');
    if (baseline === undefined) continue;
    const others = here.filter((visit) => visit !== baseline);
    for (const rule of rules.states) {
      findings.push(...capped(rule.run({ width, baseline, visits: others })));
    }
  }
  return findings;
}

/**
 * The visit rules over each view a link opened from this visit, in words that say which view. A
 * finding the visit has itself is no view's: it is left out. axe read the page, never a view, and
 * its nodes are the visit's walk.
 */
function viewFindings(visit: VisitInput, rules: readonly VisitRule[], t: Translate): RawFinding[] {
  if (visit.report.views.length === 0) return [];
  const keyOf = (finding: RawFinding): string =>
    JSON.stringify([finding.rule, finding.element, finding.message]);
  const own = new Set(rules.flatMap((rule) => rule.run(visit)).map(keyOf));
  return visit.report.views.flatMap(({ name, facts }) => {
    const report = { ...visit.report, facts, contrastUnsure: [] };
    const view: VisitInput = { ...visit, facts, report };
    return rules
      .flatMap((rule) => capped(onePerComponent(rule.run(view))))
      .filter((finding) => !own.has(keyOf(finding)))
      .map((finding) => ({
        ...finding,
        message: {
          key: 'checkRule.inView',
          params: { view: name, message: t(finding.message.key, finding.message.params) },
        },
      }));
  });
}

/** One visit to make: what to ask the browser, and what reading its report needs. */
type PlannedVisit = {
  visit: Visit;
  /** The shot's file, relative to the version. */
  file: string;
  /** For a visit of option values: those values and the default combination's shot beside it. */
  option: { others: OtherValue[]; base: string } | null;
};

/**
 * Every visit of the run in the order its report is read: each state at each size, then each
 * option's other values one at a time, then each pair of other values of two different options
 * (ADR 0154), in the baseline state at the two main widths: never three at once. A craft board
 * has no options.
 */
function plannedVisits(input: BrowserInput): PlannedVisit[] {
  const page = join(input.versionDir, 'build', 'html', 'index.html');
  const plan = visitPlan(input.deep, input.kind);
  const planned: PlannedVisit[] = [];
  for (const state of input.states) {
    for (const { width, height, passes, shot } of plan) {
      const file = `build/shots/${state}-${width}.png`;
      const picture = state === input.defaultState && width === CARD_PICTURE.width && shot;
      // A rework's makers compare each section with the original, in the state the page opens in.
      const crops =
        input.kind === 'rework' && state === input.defaultState && shot && isMainWidth(width);
      planned.push({
        file,
        option: null,
        visit: {
          page,
          state,
          width,
          height,
          screenshot: shot ? join(input.versionDir, ...file.split('/')) : null,
          card: picture ? join(input.versionDir, 'build', 'shots', CARD_PICTURE.file) : null,
          // A craft board has no sections.
          ...(picture && input.kind !== 'craft'
            ? { cards: join(input.versionDir, 'build', 'shots', SECTION_PICTURE.folder) }
            : {}),
          ...(crops ? { sections: join(input.versionDir, 'build', 'shots', 'sections') } : {}),
          passes,
          options: {},
        },
      });
    }
  }
  const options = input.kind === 'craft' ? [] : (input.options ?? []);
  const combos = [...otherValues(options).map((other) => [other]), ...otherPairs(options)];
  for (const others of combos) {
    for (const { width, height, passes, shot } of plan) {
      if (!shot || !isMainWidth(width)) continue;
      const stem = `build/shots/${input.baseline}-${width}`;
      const file = `${stem}${others.map((other) => `.${other.id}-${other.value}`).join('')}.png`;
      planned.push({
        file,
        option: { others, base: `${stem}.png` },
        visit: {
          page,
          state: input.baseline,
          width,
          height,
          screenshot: join(input.versionDir, ...file.split('/')),
          card: null,
          // The page is used once per state; another value of an option keeps `states` only.
          passes: passes.filter((pass) => !USES.includes(pass)),
          options: Object.fromEntries(others.map((other) => [other.id, other.value])),
        },
      });
    }
  }
  return planned;
}

/** One browser for the whole run, closed at the end whatever happens. */
export async function browserChecks(
  browser: Browser,
  input: BrowserInput,
  rules: BrowserRules = BROWSER_RULES,
): Promise<BrowserResult> {
  const session = await browser.open();
  const findings: RawFinding[] = [];
  const shots: Shot[] = [];
  const visits: VisitInput[] = [];
  let truncated = false;
  const leftOut = { forms: 0, views: 0 };
  const unmeasured: string[] = [];
  const optionShots: OptionShot[] = [];
  /** The visits of each other value, kept apart: their rules run with the value as their option. */
  const byValue = new Map<string, { value: OtherValue[]; visits: VisitInput[] }>();
  let done: (PlannedVisit & { report: PageReport })[];
  try {
    done = await pool(plannedVisits(input), input.pages, async (planned) => ({
      ...planned,
      report: await session.visit(planned.visit),
    }));
  } finally {
    await session.close();
  }
  // The reports are read in the visits' order, so the answer is the same at any `pages`.
  for (const { visit, file, option, report } of done) {
    const { state, width, screenshot } = visit;
    const seen = { state, width, ids: input.ids, components: componentsOf(report.usage) };
    if (report.facts === null) unmeasured.push(basename(file, '.png'));
    if (option === null) {
      // The deep widths add the layout rules only; errors, axe and usage are the same page's.
      if (isMainWidth(width)) findings.push(...pageFindings(report, seen, input));
      if (screenshot !== null && report.shot) shots.push({ state, width, file });
      // Every state shows the same forms and links: the note gives the most one visit left out.
      leftOut.forms = Math.max(leftOut.forms, report.leftOut.forms);
      leftOut.views = Math.max(leftOut.views, report.leftOut.views);
      if (report.facts === null) continue;
      if (report.facts.truncated) truncated = true;
      visits.push({
        facts: report.facts,
        report,
        seen,
        catalog: input.catalog,
        screen: input.screen,
        stateKind: stateKind(state, input.baseline),
      });
      continue;
    }
    const { others, base } = option;
    findings.push(...tagged(pageFindings(report, seen, input), others));
    // A pair has no default shot to be held against: only a single value is an option shot.
    const [single] = others;
    if (report.shot && single && others.length === 1) {
      optionShots.push({ ...single, width, file, base });
    }
    if (report.facts === null) continue;
    if (report.facts.truncated) truncated = true;
    const key = others.map((other) => `${other.id}=${other.value}`).join('&');
    const group = byValue.get(key) ?? { value: others, visits: [] };
    group.visits.push({
      facts: report.facts,
      report,
      seen,
      catalog: input.catalog,
      screen: input.screen,
      stateKind: 'baseline',
    });
    byValue.set(key, group);
  }
  // A craft board is laid out by kitvas: only the craft rules judge it, never the screen rules.
  const used = input.kind === 'craft' ? { ...rules, visit: [], states: [], deep: [] } : rules;
  findings.push(...runRules(visits, used));
  for (const visit of visits) findings.push(...viewFindings(visit, used.visit, input.t));
  // A value's visits are no states: the rules that compare states never see them.
  for (const group of byValue.values()) {
    findings.push(...tagged(runRules(group.visits, { ...used, states: [] }), group.value));
  }
  return {
    findings,
    shots,
    optionShots,
    browser: session.name,
    truncated,
    leftOut,
    unmeasured,
    visits,
  };
}

/** One value of an option other than its default. */
export type OtherValue = { id: string; value: string };

/** The shot of an option's value, with the default combination's shot it is held against. */
export type OptionShot = OtherValue & {
  width: number;
  /** Relative to the draft version, like the shots of `checks.json`. */
  file: string;
  base: string;
};

/** Every value that is not its option's default, in the options' order. */
export function otherValues(options: readonly DraftOption[]): OtherValue[] {
  return options.flatMap((option) =>
    option.values
      .filter((value) => value.id !== option.default)
      .map((value) => ({ id: option.id, value: value.id })),
  );
}

/** Each pair of other values from two different options, in the options' order. */
export function otherPairs(options: readonly DraftOption[]): OtherValue[][] {
  return options.flatMap((first, i) =>
    otherValues([first]).flatMap((a) =>
      options.slice(i + 1).flatMap((second) => otherValues([second]).map((b) => [a, b])),
    ),
  );
}

export const tagged = (found: RawFinding[], others: OtherValue[]): RawFinding[] =>
  found.map((finding) => ({
    ...finding,
    options: others.map((other) => ({ id: other.id, value: other.value })),
  }));

/** What one visit's report says on its own: errors, axe and the kit's components in use. */
function pageFindings(report: PageReport, seen: Seen, input: BrowserInput): RawFinding[] {
  return [
    ...runtimeFindings(report, seen),
    ...a11yFindings(report.violations, seen),
    ...usageFindings({
      usage: report.usage,
      catalog: input.catalog,
      styleProps: input.styleProps,
      ids: input.ids,
      sources: input.sources,
      state: seen.state,
      width: seen.width,
    }),
  ];
}
