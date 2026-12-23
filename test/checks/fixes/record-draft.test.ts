import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { recordDraftFixes } from '../../../src/checks/app/record-fixes.ts';
import type { IdEntry } from '../../../src/checks/domain/code/ids.ts';
import type {
  ChecksFile,
  Finding,
  WaivedFinding,
} from '../../../src/checks/domain/findings/finding.ts';
import { FIX_BASE_FILE, type Fix, readFixBase } from '../../../src/checks/domain/fixes/fix.ts';
import { createNodeBuildFs } from '../../../src/render/adapters/node-build-fs.ts';
import { checksOf, finding } from '../../helpers/studio/findings.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { keptLog } from './support.ts';

const AT = '2026-12-01T12:00:00.000Z';
const PLACE = 'drafts/landing/v2';
const HERO = 'src/scss/sections/hero.scss';
const HERO_TSX = 'src/tsx/sections/Hero.tsx';
const BUTTON_ID = 'sections/Hero:Button';
/** Every check ran, as in the last answers these tests write. */
const RAN = checksOf([]).checks;

/** The hero's sheet with a colour written by hand, and after the round put a token in its place. */
const RED = '.hero {\n  color: #f00;\n  gap: 13px;\n}\n';
const TOKEN = '.hero {\n  color: var(--kit-color-danger);\n  gap: 13px;\n}\n';

/** The hero's button with no name, and after the round gave it one. */
const NAMELESS = 'export function Hero() {\n  return <Button icon="plus" />;\n}\n';
const NAMED = 'export function Hero() {\n  return <Button icon="plus" aria-label="Add" />;\n}\n';

const rawColor = (): Finding =>
  finding({
    check: 'ds',
    rule: 'ds/raw-color',
    file: HERO,
    line: 2,
    column: 10,
    element: null,
    message: '"#f00" is a colour written by hand.',
    hint: 'Use a colour token.',
  });

const rawSize = (): Finding =>
  finding({
    check: 'ds',
    rule: 'ds/raw-size',
    file: HERO,
    line: 3,
    column: 8,
    element: null,
    message: '"13px" is a value written by hand.',
    hint: 'Use a spacing token.',
  });

const label = (): Finding =>
  finding({
    check: 'a11y',
    rule: 'a11y/label',
    file: HERO_TSX,
    line: 2,
    column: 10,
    element: BUTTON_ID,
    message: 'The button has no name.',
    hint: 'Give the Button a label.',
  });

/** The bundler could not read the hero: a build that failed. */
const buildFailed = (): Finding =>
  finding({
    check: 'build',
    rule: 'build/bundle',
    file: HERO_TSX,
    line: 2,
    column: 1,
    element: null,
    message: 'Unexpected "}"',
    hint: 'Fix the code the message names.',
  });

/** A fix of this version, with what the test is about. */
const fixOf = (over: Partial<Fix>): Fix => ({
  at: AT,
  kind: 'check',
  place: PLACE,
  kit: 'tiny',
  source: 'builtin',
  rule: 'ds/raw-color',
  component: null,
  detail: null,
  file: HERO,
  lines: [],
  ...over,
});

type NewRun = { ids?: IdEntry[]; checks?: ChecksFile['checks']; deep?: boolean };

/** A draft version on disk, and what a test writes into it before the new check records. */
function version() {
  const versionDir = join(tempDir('kitvas-fixes-'), 'v2');
  const json = join(versionDir, 'build', 'json');
  const fs = createNodeBuildFs();
  const log = keptLog();
  const lastText = (text: string) => fs.writeText(join(json, 'checks.json'), text);
  return {
    log,
    /** A file of the version as the round left it. */
    put: (file: string, text: string) => fs.writeText(join(versionDir, ...file.split('/')), text),
    /** The last check's answer, as text. */
    lastText,
    /** The last check's answer. */
    last: (findings: Finding[], over: Partial<ChecksFile> = {}) =>
      lastText(JSON.stringify(checksOf(findings, over))),
    /** What the last check kept of the files its findings point to. */
    base: (files: Record<string, string>) =>
      fs.writeText(join(json, FIX_BASE_FILE), JSON.stringify({ files })),
    /** The new check, with what it found and what it ran (every check, not deep). */
    check: (findings: Finding[], run: NewRun = {}) =>
      recordDraftFixes({
        fs,
        log,
        json,
        versionDir,
        place: PLACE,
        kit: { id: 'tiny', source: 'builtin' },
        findings,
        ids: run.ids ?? [],
        checks: run.checks ?? RAN,
        deep: run.deep ?? false,
        at: AT,
      }),
    /** The base the new check left for the next one. */
    saved: () => readFixBase(fs.readText(join(json, FIX_BASE_FILE))),
  };
}

test('a finding gone after its file changed is one fix with the changed lines', () => {
  const v = version();
  v.last([rawColor(), rawSize()]);
  v.base({ [HERO]: RED });
  v.put(HERO, TOKEN);
  // The size is still there: only the colour was fixed.
  v.check([rawSize()]);
  assert.deepEqual(v.log.fixes, [
    fixOf({ lines: ['-  color: #f00;', '+  color: var(--kit-color-danger);'] }),
  ]);
});

test('a fix names the kit component its element stands for', () => {
  const v = version();
  v.last([label()]);
  v.base({ [HERO_TSX]: NAMELESS });
  v.put(HERO_TSX, NAMED);
  v.check([], { ids: [{ id: BUTTON_ID, file: HERO_TSX, line: 2, column: 10, tag: 'Button' }] });
  assert.deepEqual(v.log.fixes, [
    fixOf({
      rule: 'a11y/label',
      component: 'Button',
      file: HERO_TSX,
      lines: [
        '-  return <Button icon="plus" />;',
        '+  return <Button icon="plus" aria-label="Add" />;',
      ],
    }),
  ]);
});

test('a finding gone with no file changed is no fix', () => {
  const v = version();
  v.last([rawColor()]);
  v.base({ [HERO]: RED });
  v.put(HERO, RED);
  // A newer kitvas no longer reports it: the judge changed, not the work.
  v.check([]);
  assert.deepEqual(v.log.fixes, []);
});

test('a finding that names a file outside src/ puts nothing of it into the log or the base', () => {
  const v = version();
  const outside = 'src/../../secret.txt';
  const color = { ...rawColor(), file: outside };
  const size = { ...rawSize(), file: outside };
  v.put(outside, "the person's own line\n");
  v.last([color, size]);
  v.base({ [outside]: 'old\n' });
  v.check([size]);
  assert.deepEqual(v.log.fixes, []);
  assert.deepEqual(v.saved().files, {});
});

test('a finding whose file was deleted is no fix', () => {
  const v = version();
  v.last([rawColor()]);
  v.base({ [HERO]: RED });
  // The round took the section out, and its sheet with it.
  v.check([]);
  assert.deepEqual(v.log.fixes, []);
});

test('a file the base does not hold is no fix', () => {
  const v = version();
  // The last check kept no base (a kitvas from before the log): nothing tells what changed.
  v.last([rawColor()]);
  v.put(HERO, TOKEN);
  v.check([]);
  assert.deepEqual(v.log.fixes, []);
});

test('no fix is recorded when either answer has a build finding', () => {
  // The last build failed: its findings lost their elements and cannot be held against these.
  const after = version();
  after.last([buildFailed(), rawColor()]);
  after.base({ [HERO]: RED });
  after.put(HERO, TOKEN);
  after.check([rawSize()]);
  assert.deepEqual(after.log.fixes, []);
  // The base is still written, so the next check can compare.
  assert.deepEqual(after.saved(), { files: { [HERO]: TOKEN } });

  // This build failed: every finding of the last check looks gone.
  const broken = version();
  broken.last([rawColor()]);
  broken.base({ [HERO]: RED });
  broken.put(HERO, TOKEN);
  broken.put(HERO_TSX, NAMELESS);
  broken.check([buildFailed()]);
  assert.deepEqual(broken.log.fixes, []);
});

test('a finding the person waived is still there, never a fix', () => {
  const v = version();
  v.last([rawColor()]);
  v.base({ [HERO]: RED });
  v.put(HERO, TOKEN);
  // The check hands on the waived findings with the kept ones.
  const waived: WaivedFinding = { ...rawColor(), reason: 'The brand red, on purpose.' };
  v.check([waived]);
  assert.deepEqual(v.log.fixes, []);
  assert.deepEqual(v.saved(), { files: { [HERO]: TOKEN } });
});

test('nothing is recorded when the two checks did not run the same things', () => {
  // The last check had a browser and this one has none: every page finding looks gone.
  const blind = version();
  blind.last([label()]);
  blind.base({ [HERO_TSX]: NAMELESS });
  blind.put(HERO_TSX, NAMED);
  blind.check([], {
    checks: { ...RAN, a11y: 'skipped', ui: 'skipped', ux: 'skipped', runtime: 'skipped' },
  });
  assert.deepEqual(blind.log.fixes, []);

  // The last check was deep and this one is not: what only the deep widths saw looks gone.
  const shallow = version();
  shallow.last([label()], { deep: true });
  shallow.base({ [HERO_TSX]: NAMELESS });
  shallow.put(HERO_TSX, NAMED);
  shallow.check([]);
  assert.deepEqual(shallow.log.fixes, []);
  // The base is still written for the next check: this one found nothing to keep.
  assert.deepEqual(shallow.saved(), { files: {} });
});

test('the first check records nothing and writes the base', () => {
  const v = version();
  v.put(HERO, RED);
  v.put(HERO_TSX, NAMELESS);
  v.check([rawColor(), label()]);
  assert.deepEqual(v.log.fixes, []);
  assert.deepEqual(v.saved(), { files: { [HERO]: RED, [HERO_TSX]: NAMELESS } });
});

test('a last answer that is not JSON records nothing', () => {
  const v = version();
  v.lastText('{ "findings": [');
  v.base({ [HERO]: RED });
  v.put(HERO, TOKEN);
  v.check([rawSize()]);
  assert.deepEqual(v.log.fixes, []);
  assert.deepEqual(v.saved(), { files: { [HERO]: TOKEN } });
});

test('the base holds only the files the new findings point to', () => {
  const v = version();
  v.last([]);
  v.base({ [HERO]: TOKEN, 'src/scss/sections/old.scss': '.old {\n  gap: 2px;\n}\n' });
  v.put(HERO, RED);
  v.put(HERO_TSX, NAMELESS);
  v.put('src/scss/sections/footer.scss', '.footer {\n  gap: var(--kit-space-2);\n}\n');
  const pageError = finding({
    check: 'runtime',
    rule: 'runtime/console',
    file: null,
    line: 0,
    column: 0,
    element: null,
    message: 'The page wrote an error.',
    hint: 'Read the console.',
  });
  // Two findings in one sheet, one in the TSX and one with no file.
  v.check([rawColor(), rawSize(), label(), pageError]);
  assert.deepEqual(v.saved(), { files: { [HERO]: RED, [HERO_TSX]: NAMELESS } });
});
