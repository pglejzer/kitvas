// When two problems are the same one: a finding or a verify issue seen in two runs.

import type { Finding } from '../findings/finding.ts';
import type { VerifyIssue } from '../kit/kit-verify.ts';

export type Seen = {
  id: string;
  rule: string;
  component: string | null;
  detail: string | null;
  file: string | null;
};

/** A finding by its rule and element, or by its rule and file; the line never counts. */
export function findingSeen(finding: Finding, tags: ReadonlyMap<string, string>): Seen {
  const tag = finding.element === null ? undefined : tags.get(finding.element);
  return {
    id:
      finding.element === null
        ? `${finding.rule}|${finding.file ?? ''}`
        : `${finding.rule}|${finding.element}`,
    rule: finding.rule,
    component: tag !== undefined && /^[A-Z]/.test(tag) ? tag : null,
    detail: null,
    file: finding.file,
  };
}

/** An issue by its step, path, key and the params that name the thing; numbers never count. */
export function issueSeen(issue: VerifyIssue, names: readonly string[]): Seen {
  const param = (name: string): string => {
    const value = issue.params[name];
    return value === undefined ? '' : String(value);
  };
  const id = [
    issue.step,
    issue.path,
    issue.key,
    param('key'),
    param('element'),
    param('property'),
    param('name'),
    param('theme'),
  ].join('|');
  const index = /(?:^|\.)components\.(\d+)/.exec(issue.path)?.[1];
  const property = param('property');
  return {
    id,
    rule: issue.key,
    component: index === undefined ? null : (names[Number(index)] ?? null),
    detail: property === '' ? issue.step : property,
    file: null,
  };
}

/** What the last run had and the next run no longer has. */
export function gone(last: readonly Seen[], next: readonly Seen[]): Seen[] {
  const ids = new Set(next.map((seen) => seen.id));
  return last.filter((seen) => !ids.has(seen.id));
}
