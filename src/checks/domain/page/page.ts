// The browser checks: what one visit of the page reports, turned into findings.

import { PAGE_ORIGIN } from '../../../shared/index.ts';
import { elementPlace, type IdEntry } from '../code/ids.ts';
import { type Message, type RawFinding, toolText } from '../findings/finding.ts';
import type { CraftFacts } from './craft-facts.ts';
import type { DeepFacts, PageFacts } from './facts.ts';
import type { UsageRecord } from './usage.ts';

/** Every state is checked at these sizes: a phone and a laptop. */
export const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 1280, height: 900 },
] as const;

/**
 * The start page's picture of a version (`build/shots/<file>`): the top `width` × `height` of its
 * default state at the 1280 visit, drawn at `scale`, so 640 × 525 px, the card's 264 : 217.
 */
export const CARD_PICTURE = { file: 'card.webp', width: 1280, height: 1050, scale: 0.5 } as const;

/**
 * The Insert pane's picture of each section (`build/shots/<folder>/<Component>.webp`), from the same
 * visit: the section's top, at most `maxHeight` page px of it (2 to 1 at the full 1280), drawn at
 * most `width` px wide. A section lower than `minHeight` gets none.
 */
export const SECTION_PICTURE = {
  folder: 'cards',
  width: 448,
  maxHeight: 640,
  minHeight: 24,
} as const;

/** The rules axe runs: WCAG 2.0, 2.1 and 2.2, levels A and AA. */
export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

export type AxeViolation = {
  id: string;
  impact: string | null;
  help: string;
  /**
   * `element` is the nearest element id around the node axe reports. `guard`: a focus guard by
   * structure (no content, aria-hidden="true", a tabindex, no box).
   */
  nodes: { element: string | null; summary: string; guard: boolean }[];
};

export type PageReport = {
  /** The root element got content. */
  rendered: boolean;
  /** Collected until axe was injected. */
  console: { type: 'error' | 'warning'; text: string }[];
  pageErrors: string[];
  failedRequests: { url: string; reason: string }[];
  violations: AxeViolation[];
  usage: UsageRecord[];
  /** The screenshot was written. */
  shot: boolean;
  /** What the page measured; null when it did not load. */
  facts: PageFacts | null;
  /** The deep passes; null without `--deep` or at the deep widths. */
  deep: DeepFacts | null;
  /**
   * axe's `color-contrast` results it could not decide: text over images, gradients, overlays.
   * `reason` is axe's own (its `messageKey`); '' when it gives none.
   */
  contrastUnsure: { node: number; element: string | null; reason: string }[];
  /** A craft board's sketches and kit icons, measured by the `craft` pass; null otherwise. */
  craft: CraftFacts | null;
  /** The views the `views` pass opened by a link the page handles, each with the facts read after it. */
  views: { name: string; facts: PageFacts }[];
  /** What the caps of the `forms` and `views` passes left out of this visit. */
  leftOut: { forms: number; views: number };
};

/** Which visit a finding comes from. */
export type Seen = {
  state: string;
  width: number;
  ids: IdEntry[];
  /** Element id to kit component name, from the usage records of the version. */
  components: ReadonlyMap<string, string>;
};

/** Usage records as a map from element id to component name. */
export function componentsOf(usage: UsageRecord[]): Map<string, string> {
  return new Map(usage.map((record) => [record.id, record.component]));
}

const SERIOUS = new Set(['critical', 'serious']);
/** Chrome's line for a request that failed; the request is reported on its own. */
const LOAD_FAILED = /^Failed to load resource\b/;

const hint = (key: string): Message => ({ key, params: {} });

/** The page address of `…/v1/build/img/a.png` becomes `build/img/a.png`; others stay as they are. */
export function buildPath(url: string): string {
  const at = url.lastIndexOf('/build/');
  if (!url.startsWith(`${PAGE_ORIGIN}/`) || at === -1) return url;
  const path = url.slice(at + 1);
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/**
 * A console message as a person reads it: without the format string React logs first
 * (`%o\n\n%s\n\n%s`), whose values the browser only appends, and without the lines of a stack.
 */
export function consoleText(text: string): string {
  return text
    .replace(/^(?:\s*%[sdifoOc])+\s*/, '')
    .split('\n')
    .filter((line) => !/^\s+at /.test(line))
    .join('\n')
    .trim();
}

/** A console line that says something is deprecated or legacy: a notice, never a failure of the page. */
export function isDeprecation(text: string): boolean {
  return /\bis (?:deprecated|legacy)\b/i.test(text);
}

/**
 * A console line that is no error of the example: a deprecation, the browser's line about a request
 * that failed (the request is reported on its own), its line about the page's permissions policy,
 * and React's line that a script it renders in the browser never runs.
 */
export function isNotice(text: string): boolean {
  return (
    isDeprecation(text) ||
    LOAD_FAILED.test(text) ||
    /\bpermissions policy violation\b/i.test(text) ||
    text.includes('Encountered a script tag while rendering React component')
  );
}

/**
 * A console message the way the browser writes it from its first argument and the rest: `%s`, `%d`,
 * `%i`, `%f`, `%o` and `%O` take the next argument, `%c` takes one and writes nothing, and what no
 * placeholder took follows after a space. A placeholder with no argument left stays as written.
 */
export function formatConsole(first: string, rest: unknown[]): string {
  const args = [...rest];
  const filled = first.replace(/%([sdifoOc])/g, (whole, kind: string) => {
    if (args.length === 0) return whole;
    const value = args.shift();
    switch (kind) {
      case 'c':
        return '';
      case 'd':
      case 'i':
        return String(Math.trunc(Number(value)));
      case 'f':
        return String(Number(value));
      default:
        return String(value);
    }
  });
  return [filled, ...args.map(String)].join(' ');
}

export function a11yFindings(violations: AxeViolation[], seen: Seen): RawFinding[] {
  return violations.flatMap((violation) =>
    violation.nodes
      .filter((node) => !node.guard)
      .map((node): RawFinding => {
        // Restyling a kit component does not fix it, so a person decides.
        const component = node.element ? seen.components.get(node.element) : undefined;
        return {
          check: 'a11y',
          rule: `a11y/${violation.id}`,
          severity: component || !SERIOUS.has(violation.impact ?? '') ? 'review' : 'fix',
          ...elementPlace(seen.ids, node.element),
          element: node.element,
          message: toolText(violation.help),
          hint: component
            ? { key: 'checkHint.kitInternal', params: { component } }
            : toolText(node.summary.trim()),
          states: [seen.state],
          widths: [seen.width],
        };
      }),
  );
}

const runtimeFinding = (
  rule: string,
  severity: RawFinding['severity'],
  message: Message,
  help: Message,
  seen: Pick<Seen, 'state' | 'width'>,
): RawFinding => ({
  check: 'runtime',
  rule,
  severity,
  file: null,
  line: 0,
  column: 0,
  element: null,
  message,
  hint: help,
  states: [seen.state],
  widths: [seen.width],
});

/** The finding of an error the page threw, from a visit or from a play of a showpiece's scenes. */
export const pageErrorFinding = (text: string, seen: Pick<Seen, 'state' | 'width'>): RawFinding =>
  runtimeFinding('runtime/page-error', 'fix', toolText(text), hint('checkHint.console'), seen);

export function runtimeFindings(report: PageReport, seen: Seen): RawFinding[] {
  const findings: RawFinding[] = [];
  const add = (rule: string, severity: RawFinding['severity'], message: Message, help: Message) =>
    findings.push(runtimeFinding(rule, severity, message, help, seen));

  if (!report.rendered) {
    add(
      'runtime/blank',
      'fix',
      { key: 'checkRule.blank', params: { state: seen.state } },
      hint('checkHint.blank'),
    );
  }
  for (const text of report.pageErrors) findings.push(pageErrorFinding(text, seen));
  for (const message of report.console) {
    if (LOAD_FAILED.test(message.text)) continue;
    const error = message.type === 'error';
    add(
      error ? 'runtime/console-error' : 'runtime/console-warning',
      error ? 'fix' : 'review',
      toolText(message.text),
      hint('checkHint.console'),
    );
  }
  for (const request of report.failedRequests) {
    add(
      'runtime/request-failed',
      'fix',
      {
        key: 'checkRule.requestFailed',
        params: { url: buildPath(request.url), reason: request.reason },
      },
      hint('checkHint.requestFailed'),
    );
  }
  return findings;
}
