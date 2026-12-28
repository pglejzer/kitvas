// The package's own render in a compiled kit: what a run is asked, the originals it gives with the
// states its walk kept, and the record of which original of each example the package drew and which
// the compiler did.

import type { CompiledExample, Drawn } from '../../compile/index.ts';
import { isRecord } from '../../shared/index.ts';
import type { AngularRequest, ProviderCall, ReferenceRun, ReferenceState } from '../index.ts';
import type { KitCompiled } from './compiled-entry.ts';
import { exampleKey } from './contract.ts';
import { originalIssue } from './original-issue.ts';

/** The record, beside `origins.json`. */
export const REFERENCE_FILE = 'reference.json';
/**
 * The style text the package brought to its page: the css its modules import, then what was put in
 * as it ran. Where each example had a page of its own, `RUN_LINE` stands before each sheet put in,
 * and an example's record names its own by number (`wornSheet`); else it stands once, after the
 * imported css, when there is any.
 */
export const PACKAGE_SHEET = 'originals/package.css';
export const RUN_LINE = '/* put in the page as the package ran */';

/**
 * What of the package's sheet an original wears: the css the modules import and the sheets its
 * record names, in that order; the whole text for a record that names none.
 */
export function wornSheet(sheet: string, sheets: number[] | undefined): string {
  if (sheets === undefined) return sheet;
  const [imported, ...ran] = sheet.split(RUN_LINE);
  return [imported, ...sheets.map((at) => ran[at])].join(RUN_LINE);
}

/**
 * The package's sheet and record after a run of some components (`now`): the sheets put in that
 * `before` holds, which the others' records number, then the run's new ones, and the run's record
 * with the numbers they have there. The css the modules import is taken from `now` alone: the kit's
 * entry imports every component's module, whichever are drawn.
 */
export function joinedSheet(
  before: string,
  now: { sheet: string | undefined; record: ReferenceRecord | undefined },
): { sheet: string; record: ReferenceRecord | undefined } {
  const { sheet = before, record } = now;
  const [imported, ...own] = sheet.split(RUN_LINE);
  const all = [...new Set([...before.split(RUN_LINE).slice(1), ...own])];
  const numbers = own.map((text) => all.indexOf(text));
  const numbered = (entry: Entry): Entry =>
    entry.by === 'package' && entry.sheets
      ? { ...entry, sheets: entry.sheets.map((at) => numbers[at] ?? at) }
      : entry;
  return {
    sheet: [imported, ...all].join(RUN_LINE),
    record: record && {
      ...record,
      examples: Object.fromEntries(
        Object.entries(record.examples).map(([key, entry]) => [key, numbered(entry)]),
      ),
    },
  };
}

/**
 * The sheets the package's own code wrote into the page, joined in page order: a sheet of the kit,
 * listed in its styles, so its copies draw with the look the package gives only as it runs.
 */
export const PACKAGE_STYLES = 'styles/package.css';

/**
 * For each example, by its key (`<Name>.<n>`), in the kit's order: who drew its original; `whole`
 * when the package's is the whole stand the run held the part in, which its copy stands in too;
 * `held` when the run stood it as its mount's `held` gives it, which its copy stands as too;
 * `sheets`, for one drawn on a page of its own, the sheets put in there as it ran: their numbers in
 * `PACKAGE_SHEET`, from 0, in the page's order; `errors`, what the package's own page reported as it
 * drew it (a file of the package the project does not serve): said of its copy too, it is no fault
 * of the copy.
 */
export type ReferenceRecord = {
  source: { package: string; version: string };
  examples: Record<
    string,
    | {
        by: 'package';
        markup: string;
        values: Record<string, unknown>;
        whole?: true;
        held?: true;
        sheets?: number[];
        errors?: string[];
      }
    | { by: 'compiler'; why: string }
  >;
};

type Entry = ReferenceRecord['examples'][string];

const isText = (value: unknown): value is string => typeof value === 'string';
const areNumbers = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every((one) => typeof one === 'number');
const areTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(isText);

function entryOf(value: unknown): Entry | undefined {
  if (!isRecord(value)) return undefined;
  if (value.by === 'package' && isText(value.markup) && isRecord(value.values)) {
    const whole = value.whole === true ? { whole: true as const } : {};
    const held = value.held === true ? { held: true as const } : {};
    const sheets = areNumbers(value.sheets) ? { sheets: value.sheets } : {};
    const errors = areTexts(value.errors) ? { errors: value.errors } : {};
    const { markup, values } = value;
    return { by: 'package', markup, values, ...whole, ...held, ...sheets, ...errors };
  }
  if (value.by === 'compiler' && isText(value.why)) return { by: 'compiler', why: value.why };
  return undefined;
}

/** The record in a kit's text; undefined for none, and for text that is no record. */
export function parseReference(text: string | undefined): ReferenceRecord | undefined {
  if (text === undefined) return undefined;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return undefined; // written by hand or cut short: no record
  }
  if (!isRecord(raw) || !isRecord(raw.source) || !isRecord(raw.examples)) return undefined;
  const { package: name, version } = raw.source;
  if (!isText(name) || !isText(version)) return undefined;
  const examples: ReferenceRecord['examples'] = {};
  for (const [key, value] of Object.entries(raw.examples)) {
    const entry = entryOf(value);
    if (entry === undefined) return undefined;
    examples[key] = entry;
  }
  return { source: { package: name, version }, examples };
}

/**
 * Beside an example's original, for one the run walked (ADR 0129): each state its package's own
 * code sets, as markup that stands where the original stands. In `originals/`, so the kit's hash
 * holds it as it holds the original.
 */
export const statesPath = (key: string): string => `originals/${key}.states.json`;

const STATES: ReferenceState['state'][] = ['rest', 'hover', 'active', 'focus', 'click'];

const isState = (value: unknown): value is ReferenceState =>
  isRecord(value) &&
  STATES.some((state) => state === value.state) &&
  typeof value.control === 'number' &&
  (value.on === undefined || isText(value.on)) &&
  isText(value.html) &&
  typeof value.width === 'number';

/** The states in a states file's text; undefined for no file, and for text that holds no states. */
export function parseStates(text: string | undefined): ReferenceState[] | undefined {
  if (text === undefined) return undefined;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return undefined; // written by hand or cut short: no states
  }
  return Array.isArray(raw) && raw.every(isState) ? raw : undefined;
}

/** Each example of the kit with its key, in the kit's order. */
const keyed = (compiled: KitCompiled): { key: string; example: CompiledExample }[] =>
  compiled.components.flatMap((one) =>
    one.examples.map((example, index) => ({ key: exampleKey(one.name, index), example })),
  );

/**
 * An example as a run's answer is held to it: its key, the text that stands it, and the markup
 * around what the package draws of it; `held`: around the stand its mount's `held` gives.
 */
type Asked = {
  key: string;
  markup: string;
  frame: [string, string];
  held?: [string, string] | undefined;
};

/** The kit's record and what its files hold, for a run that did not happen. */
type Kept = { record: ReferenceRecord | undefined; read(path: string): string | undefined };

export const originalPath = (key: string): string => `originals/${key}.html`;

/**
 * What a run of the package is asked: every example of the kit, in the kit's order, and the
 * project's own calls of the package's provider functions.
 */
export function requestOf(
  compiled: KitCompiled,
  project: string,
  styles: string[],
  providers: ProviderCall[],
): AngularRequest {
  return {
    project,
    package: compiled.source.package,
    technology: compiled.reference.technology,
    entries: compiled.reference.entries,
    styles,
    // A call of the project's own code stands for the one with nothing.
    providers: [
      ...compiled.reference.free
        .filter(({ name }) => !providers.some((one) => one.name === name))
        .map(({ name, from }) => ({
          name,
          imports: [`import { ${name} } from '${from}';`],
          consts: [],
          call: `${name}()`,
        })),
      ...providers,
    ],
    examples: keyed(compiled).map(({ key, example: { mount } }) => ({
      key,
      markup: mount.markup,
      imports: mount.imports,
      reads: mount.reads,
      ...(mount.service === undefined ? {} : { service: mount.service }),
      ...(mount.held === undefined ? {} : { held: mount.held }),
      ...(mount.provides === undefined ? {} : { provides: mount.provides }),
    })),
  };
}

/**
 * One example's record entry, its original when the package drew it, and the text of its states
 * file when the run walked it.
 */
type Decided = { key: string; entry: Entry; original?: string; states?: string };

/** Each answer of a run, the drawn ones only when their markup may stand as an original. */
function fromRun(asked: Asked[], run: Extract<ReferenceRun, { state: 'ran' }>): Decided[] {
  const answers = new Map(run.examples.map((each) => [each.key, each]));
  return asked.flatMap(({ key, markup, frame, held: heldFrame }): Decided[] => {
    const answer = answers.get(key);
    if (answer === undefined) return [];
    if (answer.state === 'refused') return [{ key, entry: { by: 'compiler', why: answer.why } }];
    // The whole stand stands in the page as the run mounted it: no frame around it, but what the
    // other component's example its mount holds needs (a cell in a table).
    const own = answer.held ? heldFrame : undefined;
    const [before, after] = answer.whole ? (own ?? ['', '']) : frame;
    const framed = (html: string): string => `${before}${html}${after}`;
    const original = framed(answer.html);
    const issue = originalIssue(original);
    if (issue !== undefined) return [{ key, entry: { by: 'compiler', why: issue } }];
    const whole = answer.whole ? { whole: answer.whole } : {};
    const held = answer.held ? { held: answer.held } : {};
    // A state stands where the original stands: one that may not leaves the example unwalked. One
    // that took the example off the page draws nothing, so nothing stands around it either. What an
    // action opened outside the example stands outside its frame too.
    const kept = answer.states?.map(({ outside = '', ...each }) => ({
      ...each,
      html: `${each.html === '' ? '' : framed(each.html)}${outside}`,
    }));
    const states = kept?.every((each) => each.html === '' || originalIssue(each.html) === undefined)
      ? { states: `${JSON.stringify(kept, null, 2)}\n` }
      : {};
    const sheets = answer.sheets ? { sheets: answer.sheets } : {};
    const errors = answer.errors ? { errors: answer.errors } : {};
    const { values } = answer;
    const entry: Entry = { by: 'package', markup, values, ...whole, ...held, ...sheets, ...errors };
    return [{ key, original, entry, ...states }];
  });
}

/**
 * For a run that did not happen: an example the kit's record names as the package's, for the same
 * package version and the same markup, whose original file is still there.
 */
function fromKept(
  source: ReferenceRecord['source'],
  asked: Asked[],
  why: string,
  kept: Kept,
): Decided[] {
  const { record } = kept;
  const same =
    record !== undefined &&
    record.source.package === source.package &&
    record.source.version === source.version;
  return asked.map(({ key, markup }): Decided => {
    const entry = same ? record?.examples[key] : undefined;
    if (entry?.by === 'package' && entry.markup === markup) {
      const text = kept.read(originalPath(key));
      const walked = kept.read(statesPath(key));
      const states = walked === undefined ? {} : { states: walked };
      if (text !== undefined) return { key, entry, original: text.replace(/\n$/, ''), ...states };
    }
    return { key, entry: { by: 'compiler', why } };
  });
}

/** A values file without the examples titled `titles`; undefined when none is left. */
function valuesWithout(text: string, titles: string[]): string | undefined {
  // The compiler's own skeleton: always JSON.
  const parsed: unknown = JSON.parse(text);
  if (!isRecord(parsed)) return text;
  const rest = Object.entries(parsed).filter(([title]) => !titles.includes(title));
  return rest.length === 0 ? undefined : `${JSON.stringify(Object.fromEntries(rest), null, 2)}\n`;
}

/**
 * The compiled kit with `drawn` (by key) as originals, each one's states file when the run walked
 * it (`states`, by key), and no value asked of them.
 */
function withOriginals(
  compiled: KitCompiled,
  drawn: ReadonlyMap<string, string>,
  states: ReadonlyMap<string, string>,
): KitCompiled {
  const files = new Map(compiled.files.map((file) => [file.path, file.text]));
  for (const [key, original] of drawn) files.set(originalPath(key), `${original}\n`);
  for (const [key, text] of states) files.set(statesPath(key), text);
  const components = compiled.components.map((one) => {
    const titles = one.examples.flatMap((each, index) =>
      drawn.has(exampleKey(one.name, index)) ? [each.title] : [],
    );
    const values = `components/${one.name}.values.json`;
    const text = files.get(values);
    if (text !== undefined && titles.length > 0) {
      const rest = valuesWithout(text, titles);
      if (rest === undefined) files.delete(values);
      else files.set(values, rest);
    }
    return {
      ...one,
      examples: one.examples.map((each, index) => {
        const original = drawn.get(exampleKey(one.name, index));
        return original === undefined ? each : { ...each, original, notCompared: null };
      }),
    };
  });
  return {
    ...compiled,
    components,
    files: [...files]
      .sort(([a], [b]) => (a < b ? -1 : Number(a > b)))
      .map(([path, text]) => ({ path, text })),
  };
}

/**
 * What a run gives the examples `asked` of a package: the originals it drew and their states files,
 * each by key, the record and the package's sheet; no record when the run did not happen and
 * nothing of an earlier one is kept.
 */
export function originalsOf(
  { package: name, version }: ReferenceRecord['source'],
  asked: Asked[],
  run: ReferenceRun,
  kept: Kept,
): {
  drawn: ReadonlyMap<string, string>;
  walked: ReadonlyMap<string, string>;
  record: ReferenceRecord | undefined;
  sheet: string | undefined;
} {
  const source = { package: name, version };
  const decided =
    run.state === 'ran' ? fromRun(asked, run) : fromKept(source, asked, run.why, kept);
  const drawn = new Map(
    decided.flatMap(({ key, original }): [string, string][] =>
      original === undefined ? [] : [[key, original]],
    ),
  );
  const walked = new Map(
    decided.flatMap(({ key, states }): [string, string][] =>
      states === undefined ? [] : [[key, states]],
    ),
  );
  if (run.state === 'not-run' && drawn.size === 0) {
    return { drawn, walked, record: undefined, sheet: undefined };
  }
  return {
    drawn,
    walked,
    record: {
      source,
      examples: Object.fromEntries(decided.map(({ key, entry }) => [key, entry])),
    },
    sheet: run.state === 'ran' ? run.css : kept.read(PACKAGE_SHEET),
  };
}

/**
 * The compiled kit with each example the package drew as its original, the record, the package's
 * sheet, and the sheets its own code wrote as one (`written`; undefined when it wrote none).
 */
export function withReference(
  compiled: KitCompiled,
  run: ReferenceRun,
  kept: Kept,
): {
  compiled: KitCompiled;
  record: ReferenceRecord | undefined;
  sheet: string | undefined;
  written: string | undefined;
} {
  const asked = keyed(compiled).map(({ key, example: { mount } }) => ({
    key,
    markup: mount.markup,
    frame: mount.frame,
    held: mount.held?.frame,
  }));
  const { drawn, walked, record, sheet } = originalsOf(compiled.source, asked, run, kept);
  if (record === undefined) return { compiled, record, sheet, written: undefined };
  // A style element the package added with nothing in it is no sheet.
  const wrote = run.state === 'not-run' ? [] : run.written.filter((one) => one.trim() !== '');
  const written =
    run.state === 'not-run'
      ? kept.read(PACKAGE_STYLES)
      : wrote.length === 0
        ? undefined
        : `${wrote.join('\n')}\n`;
  return { compiled: withOriginals(compiled, drawn, walked), record, sheet, written };
}

/**
 * What the package drew of each example, by component and index from 0, as `withReference` left
 * the kit: the original, what the instance held, and whether the run held it whole. Undefined when
 * it drew no component whole: every example of it, and at least one.
 */
export function drawnOf(
  compiled: KitCompiled,
  record: ReferenceRecord | undefined,
): ((component: string, index: number) => Drawn | undefined) | undefined {
  const drawn = new Map<string, Drawn>();
  for (const { key, example } of keyed(compiled)) {
    const entry = record?.examples[key];
    if (entry?.by === 'package' && example.original !== null) {
      const whole = entry.whole ? { whole: entry.whole } : {};
      const held = entry.held ? { held: entry.held } : {};
      drawn.set(key, { html: example.original, values: entry.values, ...whole, ...held });
    }
  }
  const whole = compiled.components.some(
    (one) =>
      one.examples.length > 0 &&
      one.examples.every((_example, index) => drawn.has(exampleKey(one.name, index))),
  );
  return whole ? (component, index) => drawn.get(exampleKey(component, index)) : undefined;
}
