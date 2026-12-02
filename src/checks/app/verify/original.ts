// Step `original`: each example of a `code` kit that names an original is drawn from the project's
// own markup and compiled styles, and the copy's page and the original's page are measured and
// compared in numbers (ADR 0093). Never throws: what cannot be drawn is advice, what cannot be
// measured is an issue. A failed step makes `valid` false but never blocks a draft. A few
// components are compared at once (`Pages`), the examples of one after another; the answer is put
// together in the kit's order.

import { join, posix, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  exampleKey,
  type KitComponent,
  type LoadedKit,
  originalIssue,
  PACKAGE_SHEET,
  parseReference,
  REFERENCE_FILE,
} from '../../../kit/index.ts';
import {
  type BuildFs,
  CATALOG_BODY_RULE,
  type CatalogReport,
  type ProjectStyles,
} from '../../../render/index.ts';
import type { Drawn } from '../../domain/kit/compared.ts';
import { isAdvice, type OriginalEntry, type VerifyIssue } from '../../domain/kit/kit-verify.ts';
import { lookScore, ORIGINAL_LINE, ORIGINAL_NOISE, quiet } from '../../domain/kit/look-score.ts';
import { aroundPage, type Owner, usedElsewhere } from '../../domain/kit/original-around.ts';
import {
  compareHosts,
  compareLayers,
  compareOutlines,
  DIFFS_MAX,
  type OriginalDiff,
} from '../../domain/kit/original-compare.ts';
import {
  hasBreakpoint,
  needsBuild,
  type OriginalStyle,
  originalMarks,
  originalPage,
  scanStyles,
  sheetCss,
} from '../../domain/kit/original-page.ts';
import type { Measure, MeasuredFrame, MeasureReport } from '../../ports/browser.ts';
import type { ParsedExample } from './example-parse.ts';
import { exampleSearch } from './render.ts';
import { eachPage, type Pages, SKIPPED, type StepResult } from './step.ts';

/** The most controls whose three states are read. */
export const CONTROLS_MAX = 4;
const DESKTOP = 1280;
const PHONE = 390;
const HEIGHT = 900;

/** The part of a browser session this step uses. */
export type Measurer = (input: Measure) => Promise<MeasureReport>;

export type OriginalInput = Pages & {
  loaded: LoadedKit;
  /** The catalog build made for this run. */
  build: CatalogReport;
  /** The kit's catalog folder; pages and shots go to `<dir>/originals/`. */
  dir: string;
  examples: ParsedExample[];
  measure: Measurer;
  projectStyles: ProjectStyles;
  fs: Pick<BuildFs, 'listFiles' | 'readText' | 'writeText'>;
};

export type OriginalResult = StepResult & { originals: OriginalEntry[]; drawn: Drawn[] };

/** What one component adds to the answer. */
type Part = Omit<OriginalResult, 'state'>;

const label = (frame: MeasuredFrame): string =>
  frame.state === 'rest' ? 'rest' : `${frame.state} ${frame.control + 1}`;
const labels = (frames: MeasuredFrame[]): string => frames.map(label).join(', ');

/** A path from the project folder, forward slashes, for a person to open. */
const fromProject = (project: string, file: string): string =>
  relative(project, file).replaceAll('\\', '/');

const failure = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export async function originalStep(input: OriginalInput): Promise<OriginalResult> {
  const { loaded, build, dir, examples } = input;
  const { kit, project } = loaded;
  const empty: OriginalResult = { ...SKIPPED, originals: [], drawn: [] };
  if (kit.source.type !== 'code' || !build.built || project === undefined) return empty;
  const source = kit.source;

  const record = parseReference(input.fs.readText(join(loaded.dir, REFERENCE_FILE)));
  /** The style text the package put in its page, for the originals it drew. */
  const packageSheet = input.fs.readText(join(loaded.dir, ...PACKAGE_SHEET.split('/')));
  const byKey = new Map(examples.map((example) => [example.key, example]));
  const shown = new Set(build.shown);
  const base = `${pathToFileURL(project).href.replace(/\/$/, '')}/`;
  const compiled = new Map<string, Awaited<ReturnType<ProjectStyles>>>();
  // `sources` are the files whose class names a Tailwind sheet is built for; the same sheet for
  // other files is another result.
  const compile = async (file: string, sources: string[]) => {
    const key = `${file}\n${sources.join('\n')}`;
    let result = compiled.get(key);
    if (!result) {
      try {
        result = await input.projectStyles({ project, file, resolve: kit.resolve, sources });
      } catch (error) {
        result = { ok: false, reason: 'failed', detail: `${file}: ${failure(error)}` };
      }
      compiled.set(key, result);
    }
    return result;
  };

  // The project's files under the kit's source, read once, for the pages a component is used on
  // (W42). A compiled package has no folder of the project: no page of it is read.
  let texts: { file: string; text: string }[] | undefined;
  const projectTexts = () => {
    const folder = source.path;
    if (folder === undefined) return [];
    texts ??= input.fs.listFiles(join(project, ...folder.split('/'))).map((rel) => {
      const file = posix.join(folder, rel);
      return { file, text: input.fs.readText(join(project, ...file.split('/'))) ?? '' };
    });
    return texts;
  };
  const owners: Owner[] = kit.components.flatMap(({ project: from }) =>
    from?.name === undefined ? [] : [{ name: from.name, files: from.files ?? [] }],
  );

  /** One component's examples, one after another: a style it cannot draw ends its run. */
  const oneComponent = async (component: KitComponent, index: number): Promise<Part> => {
    const found: VerifyIssue[] = [];
    const entries: OriginalEntry[] = [];
    let why: Drawn['why'] | undefined;
    const pages = new Set<string>();

    for (const [number, example] of component.examples.entries()) {
      if (example.original === undefined) continue;
      const key = exampleKey(component.name, number);
      const parsed = byKey.get(key);
      // An example that did not build or show is the `render` step's finding.
      if (!parsed || !shown.has(key)) continue;
      const at = `components.${index}.examples.${number}`;
      const refuse = (detail: string): void => {
        found.push({
          step: 'original',
          path: at,
          key: 'kitIssue.originalRefused',
          params: { key, detail },
        });
      };

      const markup = input.fs.readText(join(loaded.dir, ...example.original.split('/')));
      if (markup === undefined) {
        refuse('the file is missing');
        continue;
      }
      const refused = originalIssue(markup);
      if (refused !== undefined) {
        refuse(refused);
        continue;
      }

      // A page's rule is the copy's only when every page that uses the component is that page (W42).
      const standsIn = aroundPage(example.around);
      const name = component.project?.name;
      if (standsIn !== undefined && name !== undefined && !pages.has(standsIn)) {
        pages.add(standsIn);
        for (const file of usedElsewhere(projectTexts(), name, standsIn, owners)) {
          found.push({
            step: 'original',
            path: at,
            key: 'kitIssue.originalAroundElsewhere',
            params: { key, component: component.name, page: standsIn, file },
          });
        }
      }

      // The page's styles: the app's own, then each component the fragment marks, in kit order.
      const marks = new Set(originalMarks(markup));
      // The classes the original uses: its own markup and the files of the components it marks.
      const sources = [
        join(loaded.dir, ...example.original.split('/')),
        ...kit.components
          .filter((other) => marks.has(other.name))
          .flatMap((other) =>
            (other.project?.files ?? []).map((file) => join(project, ...file.split('/'))),
          ),
      ];
      // What the package drew is styled by the kit's sheets and the package's own sheet; the
      // sheets of the components its markup marks belong to the compiler's drawing.
      const byPackage = record?.examples[key]?.by === 'package';
      const wanted: { file: string; scope: string | undefined }[] = [
        ...source.styles.map((file) => ({ file, scope: undefined })),
        ...kit.components
          .filter((other) => !byPackage && marks.has(other.name))
          .flatMap((other) =>
            (other.project?.styles ?? []).map((file) => ({
              file,
              scope: other.project?.scoped ? other.name : undefined,
            })),
          ),
      ];
      const styles: OriginalStyle[] = [];
      let missing: string | undefined;
      for (const { file, scope } of wanted) {
        const result = await compile(file, sources);
        if (!result.ok) {
          missing = result.detail;
          break;
        }
        styles.push({ css: result.css, scope });
      }
      if (missing !== undefined) {
        found.push({
          step: 'original',
          path: at,
          key: 'kitIssue.originalNotDrawn',
          params: { component: component.name, detail: missing },
        });
        why = 'notDrawn';
        break;
      }

      if (byPackage && packageSheet !== undefined) {
        styles.push({ css: packageSheet, scope: undefined });
      }
      const sheets = styles.map(sheetCss).join('\n');
      const scan = scanStyles(sheets);
      const page = join(dir, 'originals', `${key}.html`);
      input.fs.writeText(
        page,
        originalPage({
          markup,
          styles,
          base,
          frame: CATALOG_BODY_RULE,
          shell: source.shell,
          around: example.around,
        }),
      );

      const widths = hasBreakpoint(sheets) ? [DESKTOP, PHONE] : [DESKTOP];
      const here: VerifyIssue[] = [];
      const there: OriginalEntry[] = [];
      // One finding for a difference, with the states and widths it is in: a copy that is off by
      // a pixel is off in every state of every width, and is one fix.
      const differs = new Map<string, { diff: OriginalDiff; where: Map<number, string[]> }>();
      // States only the copy's script sets, at any width: a static original never shows them (C6).
      const scripted = new Set<string>();
      let partial: string[] = [];
      // An original that draws nothing where it stands has nothing to compare: advice, not a fault.
      let empty = false;
      try {
        for (const width of widths) {
          const shot = (side: 'copy' | 'original') =>
            join(dir, 'originals', `${key}.${width}.${side}.png`);
          const theirs = await input.measure({
            page,
            search: '',
            width,
            height: HEIGHT,
            shot: shot('original'),
            controls: CONTROLS_MAX,
            probe: { selectors: scan.selectors, declarations: scan.declarations },
          });
          if (theirs.state === 'empty') {
            empty = true;
            break;
          }
          if (theirs.state === 'failed') throw new Error(theirs.error);
          partial = needsBuild(scan, theirs.unread);
          if (partial.length > 0) break;
          const mine = await input.measure({
            page: build.path,
            search: exampleSearch(key),
            width,
            height: HEIGHT,
            shot: shot('copy'),
            controls: CONTROLS_MAX,
          });
          // A copy that draws nothing beside an original that draws is a fault.
          if (mine.state === 'empty') throw new Error('its copy draws nothing where it stands');
          if (mine.state === 'failed') throw new Error(mine.error);

          let more = 0;
          const reported: { state: string; diff: OriginalDiff }[] = [];
          if (labels(mine.frames) !== labels(theirs.frames)) {
            const diff = {
              element: 'root',
              property: 'states',
              copy: labels(mine.frames),
              original: labels(theirs.frames),
            };
            reported.push({ state: 'rest', diff });
          }
          for (const [place, copyFrame] of mine.frames.entries()) {
            const originalFrame = theirs.frames[place];
            if (!originalFrame || label(originalFrame) !== label(copyFrame)) continue;
            if (copyFrame.scripted && !originalFrame.scripted) {
              scripted.add(label(copyFrame));
              continue;
            }
            const layers = compareLayers(copyFrame.facts, originalFrame.facts);
            const outlines = compareOutlines(copyFrame.outlines, originalFrame.outlines);
            const hosts = compareHosts(copyFrame.hosts, originalFrame.hosts);
            const all = [...layers.diffs, ...outlines, ...hosts];
            const kept = all.slice(0, DIFFS_MAX);
            more += layers.more + (all.length - kept.length);
            for (const diff of kept) reported.push({ state: label(copyFrame), diff });
          }
          for (const { state, diff } of reported) {
            const id = [diff.element, diff.property, diff.copy, diff.original].join('\n');
            const group = differs.get(id) ?? { diff, where: new Map<number, string[]>() };
            group.where.set(width, [...(group.where.get(width) ?? []), state]);
            differs.set(id, group);
          }
          if (more > 0) {
            here.push({
              step: 'original',
              path: at,
              key: 'kitIssue.originalMore',
              params: { key, count: more },
            });
          }
          const score = lookScore(theirs.pixels, quiet(theirs.pixels, mine.pixels, ORIGINAL_NOISE));
          if (score.score < ORIGINAL_LINE) {
            here.push({
              step: 'original',
              path: at,
              key: 'kitIssue.originalFar',
              params: {
                key,
                width,
                score: score.score,
                size: score.size,
                colour: score.colour,
                structure: score.structure,
                copy: fromProject(project, shot('copy')),
                original: fromProject(project, shot('original')),
              },
            });
          }
          there.push({
            key,
            width,
            frames: mine.frames.length,
            differences: reported.length + more,
            score: score.score,
          });
        }
      } catch (error) {
        found.push({
          step: 'original',
          path: at,
          key: 'kitIssue.originalUnreadable',
          params: { key, detail: failure(error) },
        });
        continue;
      }
      if (empty) {
        found.push({
          step: 'original',
          path: at,
          key: 'kitIssue.originalNotCompared',
          params: { key },
        });
        continue;
      }
      if (partial.length > 0) {
        found.push({
          step: 'original',
          path: at,
          key: 'kitIssue.originalPartial',
          params: {
            component: component.name,
            count: partial.length,
            detail: partial.slice(0, 3).join(', '),
          },
        });
        why = 'partial';
        break;
      }
      for (const { diff, where } of differs.values()) {
        const states = [...where].map(([width, list]) => `${width} px: ${list.join(', ')}`);
        found.push({
          step: 'original',
          path: at,
          key: 'kitIssue.originalDiffers',
          params: { key, ...diff, where: states.join('; ') },
        });
      }
      if (scripted.size > 0) {
        found.push({
          step: 'original',
          path: at,
          key: 'kitIssue.originalScripted',
          params: { key, count: scripted.size, states: [...scripted].join(', ') },
        });
      }
      found.push(...here);
      entries.push(...there);
    }

    if (why === undefined) return { issues: found, originals: entries, drawn: [] };
    // No numbers for a component that was not drawn as the app draws it: only the advice.
    return {
      issues: found.filter((issue) => isAdvice(issue.key)),
      originals: [],
      drawn: [{ component: component.name, why }],
    };
  };

  const parts = await eachPage(kit.components, input, oneComponent);
  const issues = parts.flatMap((part) => part.issues);
  const failed = issues.some((issue) => !isAdvice(issue.key));
  return {
    state: failed ? 'failed' : 'passed',
    issues,
    originals: parts.flatMap((part) => part.originals),
    drawn: parts.flatMap((part) => part.drawn),
  };
}
