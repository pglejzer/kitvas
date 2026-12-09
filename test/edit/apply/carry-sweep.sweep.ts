// The carry sweep (plan 31), kept out of the gate: `npm run sweep` runs it after a change to the
// editor's carry or when a gap is found. Every element of a whole draft written as the makers write
// (`test/fixtures/drafts/sweep/`) goes out of its page into a thing as the editor carries it, is
// undone, goes out again and is put back, each time in a draft of its own, and every file must
// come back byte for byte. One such sweep found seven kinds of bugs that hand-picked tests had
// missed; with it kept, a new edge case of the carry shows at once. What cannot go out is named in
// the tables below, with why. `npm run sweep` runs the same steps (`scripts/sweep/carry.ts`) and
// draws each thing in a browser.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import {
  FIXTURE,
  type Outcome,
  pageElements,
  type SweepDraft,
  structureOf,
  sweepElement,
} from '../../../scripts/sweep/carry.ts';
import { createDraft } from '../../../src/drafts/index.ts';
import { createEsbuildCompiler } from '../../../src/edit/adapters/esbuild-compiler.ts';
import type { Refusal } from '../../../src/edit/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { listFiles } from '../../helpers/architecture.ts';
import { NOW, tempDrafts, writeVersionFiles } from '../../helpers/draft/drafts.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';

const compiler = createEsbuildCompiler([PLUGIN_ROOT]);
after(() => compiler.dispose());

/** Every file of the fixture's version, by its path inside the version. */
const START: Record<string, string> = Object.fromEntries(
  listFiles(FIXTURE.version, '').map((file): [string, string] => [
    file,
    readFileSync(join(FIXTURE.version, file), 'utf8'),
  ]),
);
const KITS = builtinKits();

/** A draft of its own for each element: v1 holds the fixture's files. */
function freshDraft(): SweepDraft {
  const { slug, title, kit } = FIXTURE;
  const { store } = tempDrafts();
  createDraft(store, { slug, title, kit, now: NOW });
  writeVersionFiles(store, slug, 1, START);
  return { drafts: store, kits: KITS, compiler, slug, start: START };
}

/** What the server refuses to carry out, and why. Every other element must go out. */
const REFUSED: Record<string, Refusal> = {
  // The badge and the sparkline's shapes of the helpers `Trend` and `Spark` read the helper's own
  // props, which come from where the helper is used: they cannot come along.
  'sections/Stats:div/Badge': 'scope',
  'sections/Stats:svg/polygon': 'scope',
  'sections/Stats:svg/polyline': 'scope',
  // `Array.from`'s callback is no `.map`: the step and its number it binds cannot come along.
  'sections/Team:section/Island/ol/li/Text': 'scope',
};

/** Moved elements that keep no home (`homeOf`): no plain sibling to stand by, and no edge. */
const NO_HOME = new Set([
  // Between the condition's branch and the ternary's, neither of which is a place to stand by.
  'sections/Filters:section/Stack/Button',
]);

const named = (set: ReadonlySet<string>, id: string): string => (set.has(id) ? 'names' : 'lacks');

/** What is wrong with one element's outcome: its failed steps, and each table it disagrees with. */
function judged(outcome: Outcome): string[] {
  const { id, refused, how, thing } = outcome;
  const lines = outcome.failures.map((failure) => `${id} [${failure.step}] ${failure.detail}`);
  const want = REFUSED[id] ?? null;
  if (refused !== want) {
    lines.push(`${id} [out] refused ${refused ?? 'nothing'}, REFUSED says ${want ?? 'nothing'}`);
  }
  const homeless = refused === null && how === 'move' && thing?.home === undefined;
  if (homeless !== NO_HOME.has(id)) {
    lines.push(`${id} [home] ${homeless ? 'none' : 'kept'}, and NO_HOME ${named(NO_HOME, id)} it`);
  }
  return lines;
}

test('the fixture has 70 to 100 elements, and the tables name only elements of it', async () => {
  const ids = new Set((await structureOf(freshDraft())).elements.map((entry) => entry.id));
  assert.ok(ids.size >= 70 && ids.size <= 100, `${ids.size} elements`);
  const stale = [...Object.keys(REFUSED), ...NO_HOME].filter((id) => !ids.has(id));
  assert.deepEqual(stale, []);
});

test('every element goes out, and undo and Put back give every file back', async () => {
  const structure = await structureOf(freshDraft());
  const report: string[] = [];
  for (const entry of pageElements(structure)) {
    report.push(...judged(await sweepElement(freshDraft(), entry, structure)));
  }
  assert.deepEqual(report, [], `\n${report.join('\n')}`);
});
