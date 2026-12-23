// Use case: the problems a round fixed (ADR 0110). Right before `checks.json` or `verify.json` is
// written over, the last answer is held against the new one: a problem that left while a file it
// points to changed is a fix, appended to the log with the lines that changed.

import { join } from 'node:path';
import { serializeJson } from '../../drafts/index.ts';
import type { LoadedKit } from '../../kit/index.ts';
import type { BuildFs } from '../../render/index.ts';
import { pathInside } from '../../shared/index.ts';
import type { IdEntry } from '../domain/code/ids.ts';
import { ChecksFileSchema } from '../domain/findings/checks-file.ts';
import { CHECKS, type ChecksFile, type Finding } from '../domain/findings/finding.ts';
import {
  FIX_BASE_FILE,
  FIX_LINES_MAX,
  type Fix,
  type FixBase,
  readFixBase,
} from '../domain/fixes/fix.ts';
import { changedLines } from '../domain/fixes/lines.ts';
import { findingSeen, gone, issueSeen, type Seen } from '../domain/fixes/same.ts';
import {
  readVerifyFile,
  VERIFY_FILE,
  VERIFY_STEPS,
  type VerifyFile,
  type VerifyIssue,
  type VerifyStep,
} from '../domain/kit/kit-verify.ts';
import type { FixLog } from '../ports/fix-log.ts';

export type DraftFixInput = {
  fs: BuildFs;
  log: FixLog | undefined;
  /** The version's `build/json/`, where `checks.json` and the base are. */
  json: string;
  versionDir: string;
  /** `drafts/<slug>/v<N>`. */
  place: string;
  kit: { id: string; source: string };
  /** The new check's findings, the waived ones among them. */
  findings: readonly Finding[];
  ids: readonly IdEntry[];
  /** What the new check ran. */
  checks: ChecksFile['checks'];
  deep: boolean;
  at: string;
};

export type KitFixInput = {
  fs: BuildFs;
  log: FixLog | undefined;
  /** The kit's catalog folder, where `verify.json` and the base are. */
  dir: string;
  /** `kits/<kit id>`. */
  place: string;
  loaded: LoadedKit;
  /** What the new run ran. */
  steps: VerifyFile['steps'];
  issues: readonly VerifyIssue[];
  /** The kit's `components/` files: path from the kit folder to text. */
  files: Record<string, string>;
  at: string;
};

/** What a problem points to, as it is now: a path of the base and its text. */
type Entry = readonly [string, string];

/** The fields of a fix the draft or the kit gives. */
type Where = Pick<Fix, 'at' | 'kind' | 'place' | 'kit' | 'source'>;

/**
 * One fix for each problem gone whose entries changed against the base: the first entry that
 * changed is its file, and the lines of all that changed are its lines.
 */
function fixesOf(
  base: FixBase,
  where: Where,
  left: readonly Seen[],
  entries: (seen: Seen) => Entry[],
): Fix[] {
  const done = new Set<string>();
  return left.flatMap((seen): Fix[] => {
    if (done.has(seen.id)) return [];
    done.add(seen.id);
    const changed = entries(seen).flatMap(([path, now]) => {
      const was = base.files[path];
      return was === undefined || was === now
        ? []
        : [{ path, lines: changedLines(was, now, FIX_LINES_MAX) }];
    });
    const first = changed[0];
    if (first === undefined) return [];
    return [
      {
        ...where,
        rule: seen.rule,
        component: seen.component,
        detail: seen.detail,
        file: first.path,
        lines: changed.flatMap((one) => one.lines).slice(0, FIX_LINES_MAX),
      },
    ];
  });
}

/** The last check's answer; `undefined` when there is none or it does not read. */
function lastChecks(text: string | undefined): ChecksFile | undefined {
  if (text === undefined) return undefined;
  try {
    const parsed = ChecksFileSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

const isBuild = (finding: Finding): boolean => finding.rule.startsWith('build/');

/**
 * Two checks are held together only when both built and they ran the same checks at the same
 * depth: a failed build strips every finding of its element, and a check that did not run
 * reports nothing, so all of the other answer's findings would look gone.
 */
function sameDraftRun(last: ChecksFile, input: DraftFixInput): boolean {
  return (
    ![...last.findings, ...(last.waived ?? []), ...input.findings].some(isBuild) &&
    CHECKS.every((name) => last.checks[name] === input.checks[name]) &&
    (last.deep === true) === input.deep
  );
}

/**
 * Records what this check fixed against the last one and keeps, beside its answer, the text of
 * each draft file its findings point to, for the next check.
 */
export function recordDraftFixes(input: DraftFixInput): void {
  const { fs, json, versionDir, findings } = input;
  const baseFile = join(json, FIX_BASE_FILE);
  const last = lastChecks(fs.readText(join(json, 'checks.json')));
  const base = readFixBase(fs.readText(baseFile));
  const texts = new Map<string, string | undefined>();
  // The draft's own sources only; a file that is gone has nothing to compare.
  const entries = (file: string | null): Entry[] => {
    if (file === null || pathInside(join(versionDir, 'src'), join(versionDir, file)) === undefined)
      return [];
    if (!texts.has(file)) texts.set(file, fs.readText(join(versionDir, ...file.split('/'))));
    const text = texts.get(file);
    return text === undefined ? [] : [[file, text]];
  };
  if (last !== undefined && sameDraftRun(last, input)) {
    const tags = new Map(input.ids.map((entry): [string, string] => [entry.id, entry.tag]));
    const seen = (list: readonly Finding[]) => list.map((finding) => findingSeen(finding, tags));
    const where: Where = {
      at: input.at,
      kind: 'check',
      place: input.place,
      kit: input.kit.id,
      source: input.kit.source,
    };
    const left = gone(seen([...last.findings, ...(last.waived ?? [])]), seen(findings));
    const fixes = fixesOf(base, where, left, (one) => entries(one.file));
    if (fixes.length > 0) input.log?.append(fixes);
  }
  const files = Object.fromEntries(findings.flatMap((finding) => entries(finding.file)));
  fs.writeText(baseFile, serializeJson({ files }));
}

/**
 * An issue known by its component's name, not by its place in the list: `components.<index>`
 * becomes `components.<Name>` with the names of the run that found it, so a component put in
 * before another changes none of its issues. A path by name names its component as it is.
 */
function issueByName(issue: VerifyIssue, names: readonly string[] | undefined): Seen {
  const path = issue.path.replace(
    /(^|\.)components\.(\d+)/,
    (whole: string, lead: string, index: string) => {
      const name = names?.[Number(index)];
      return name === undefined ? whole : `${lead}components.${name}`;
    },
  );
  const component = /(?:^|\.)components\.([A-Z][A-Za-z0-9]*)/.exec(path)?.[1] ?? null;
  return { ...issueSeen({ ...issue, path }, []), component };
}

const ran = (steps: VerifyFile['steps'], step: VerifyStep): boolean =>
  (steps[step] ?? 'skipped') !== 'skipped';

/**
 * Two runs are held together only when both passed `schema` and the same steps ran in both: a
 * step that did not run reports nothing, so the other run's issues of it would look gone.
 */
const sameKitRun = (last: VerifyFile['steps'], next: VerifyFile['steps']): boolean =>
  last.schema === 'passed' &&
  next.schema === 'passed' &&
  VERIFY_STEPS.every((step) => ran(last, step) === ran(next, step));

/**
 * Records what this run fixed against the last whole run and keeps, beside its answer, the
 * kit.json entry (`kit.json#<Name>`) and the `components/` files (`<Name>.*`) of each component its
 * issues name, and the components' names in kit.json's order, for the next run.
 */
export function recordKitFixes(input: KitFixInput): void {
  const { fs, dir, loaded, files } = input;
  const baseFile = join(dir, FIX_BASE_FILE);
  const last = readVerifyFile(fs.readText(join(dir, VERIFY_FILE)));
  const base = readFixBase(fs.readText(baseFile));
  const { components } = loaded.kit;
  const names = components.map((component) => component.name);
  const inKit = (name: string | null): name is string => name !== null && names.includes(name);
  const entries = (name: string): Entry[] => [
    [
      `kit.json#${name}`,
      JSON.stringify(
        components.find((component) => component.name === name),
        null,
        2,
      ),
    ],
    ...Object.entries(files).filter(([path]) =>
      path.slice(path.lastIndexOf('/') + 1).startsWith(`${name}.`),
    ),
  ];
  const next = input.issues.map((issue) => issueByName(issue, names));
  if (last !== undefined && sameKitRun(last.steps, input.steps)) {
    const where: Where = {
      at: input.at,
      kind: 'verify',
      place: input.place,
      kit: loaded.kit.id,
      source: loaded.kit.source.type,
    };
    const left = gone(
      last.issues.map((issue) => issueByName(issue, base.names)),
      next,
    );
    // A component the kit no longer has left with its issues: no fix.
    const fixes = fixesOf(base, where, left, (seen) =>
      inKit(seen.component) ? entries(seen.component) : [],
    );
    if (fixes.length > 0) input.log?.append(fixes);
  }
  const named = new Set(next.flatMap((seen) => (inKit(seen.component) ? [seen.component] : [])));
  const kept = Object.fromEntries([...named].flatMap(entries));
  fs.writeText(baseFile, serializeJson({ files: kept, names }));
}
