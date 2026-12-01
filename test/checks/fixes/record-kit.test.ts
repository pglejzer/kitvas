import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { recordKitFixes } from '../../../src/checks/app/record-fixes.ts';
import { FIX_BASE_FILE, readFixBase } from '../../../src/checks/domain/fixes/fix.ts';
import {
  type StepState,
  VERIFY_FILE,
  type VerifyFile,
  type VerifyIssue,
} from '../../../src/checks/domain/kit/kit-verify.ts';
import type { LoadedKit } from '../../../src/kit/index.ts';
import { createNodeBuildFs } from '../../../src/render/adapters/node-build-fs.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { codeLoaded, componentsOf } from '../verify/support.ts';
import { keptLog } from './support.ts';

const AT = '2026-12-01T12:00:00.000Z';
const PLACE = 'kits/tiny';
const TSX = 'components/Card.tsx';
const CSS = 'components/Card.module.css';
const CARD =
  'export function Card({ children, ...rest }) {\n  return <div className={styles.card} {...rest}>{children}</div>;\n}\n';

/** The Card's sheet before and after the round matched its padding to the original's. */
const LOOSE = '.card {\n  padding: 12px;\n}\n';
const TIGHT = '.card {\n  padding: 16px;\n}\n';

const plain = () => ({
  title: 'Plain',
  code: '<Card>Hi</Card>',
  imports: ['Card'],
  original: 'originals/Card.1.html',
});

/** The components of `cardKit`, in kit.json's order. */
const NAMES = ['Button', 'Icon', 'Card'];

/** The Card's entry of kit.json; `change` changes it. */
function card(change: (entry: Record<string, unknown>) => void = () => {}) {
  const entry = {
    name: 'Card',
    category: 'layout',
    description: 'Holds related content.',
    import: { from: TSX, name: 'Card' },
    props: [{ name: 'children', type: 'node' }],
    examples: [plain()],
  };
  change(entry);
  return entry;
}

/**
 * The tiny kit as a `code` kit with a `Card` after its Button and Icon, so the Card is
 * `components.2`; `change` changes the Card's entry.
 */
function cardKit(change?: (entry: Record<string, unknown>) => void): LoadedKit {
  return codeLoaded((json) => {
    componentsOf(json).push(card(change));
  });
}

/** The Card kit with a `Badge` put in before the Card, which is `components.3` then. */
function badgeKit(): LoadedKit {
  return codeLoaded((json) => {
    const badge = {
      name: 'Badge',
      category: 'display',
      description: 'Marks a status.',
      import: { from: 'components/Badge.tsx', name: 'Badge' },
      props: [],
      examples: [],
    };
    componentsOf(json).push(badge, card());
  });
}

/** The Card's example stands in the app's article page: the round wrote where it stands. */
const inArticle = (card: Record<string, unknown>) => {
  card.examples = [{ ...plain(), around: [{ tag: 'div', attributes: { class: 'article-page' } }] }];
};

/** A component's entry of kit.json as the base keeps it. */
const entryOf = (loaded: LoadedKit, name: string): string =>
  JSON.stringify(
    loaded.kit.components.find((component) => component.name === name),
    null,
    2,
  );

/** The Card's copy has another padding than its original; `copy` is what was measured. */
const differs = (copy: string): VerifyIssue => ({
  step: 'original',
  path: 'components.2.examples.0',
  key: 'kitIssue.originalDiffers',
  params: {
    key: 'Card.1',
    element: 'div',
    property: 'padding',
    copy,
    original: '16px',
    where: 'rest at 1280',
  },
});

/** The steps of a run with a browser; after a failed schema no other step ran. */
function stepsOf(schema: StepState = 'passed'): VerifyFile['steps'] {
  const rest: StepState = schema === 'passed' ? 'passed' : 'skipped';
  return { schema, imports: rest, types: rest, render: rest, tokens: rest, original: rest };
}

/** The last whole run's answer. */
function answer(issues: VerifyIssue[], steps = stepsOf()): VerifyFile {
  return {
    schemaVersion: 3,
    kit: 'tiny',
    hash: 'd'.repeat(64),
    at: '2026-12-01T11:00:00.000Z',
    valid: false,
    steps,
    issues,
    notes: [],
  };
}

type Run = {
  loaded: LoadedKit;
  issues: VerifyIssue[];
  files: Record<string, string>;
  steps?: VerifyFile['steps'];
};

/** A kit's catalog folder on disk, and what a test writes into it before the new run records. */
function catalog() {
  const dir = tempDir('kitvas-fixes-kit-');
  const fs = createNodeBuildFs();
  const log = keptLog();
  return {
    log,
    /** The last whole run's answer. */
    last: (file: VerifyFile) => fs.writeText(join(dir, VERIFY_FILE), JSON.stringify(file)),
    /** What the last run kept of the entries and files its issues point to, and its names. */
    base: (files: Record<string, string>, names = NAMES) =>
      fs.writeText(join(dir, FIX_BASE_FILE), JSON.stringify({ files, names })),
    /** The new run: its kit, its issues, the kit's `components` files and its steps. */
    verify: ({ steps = stepsOf(), ...run }: Run) =>
      recordKitFixes({ fs, log, dir, place: PLACE, steps, at: AT, ...run }),
    /** The base the new run left for the next one. */
    saved: () => readFixBase(fs.readText(join(dir, FIX_BASE_FILE))),
  };
}

test("an issue gone after its component's file changed is one fix", () => {
  const loaded = cardKit();
  const c = catalog();
  c.last(answer([differs('12px')]));
  c.base({ 'kit.json#Card': entryOf(loaded, 'Card'), [TSX]: CARD, [CSS]: LOOSE });
  c.verify({ loaded, issues: [], files: { [TSX]: CARD, [CSS]: TIGHT } });
  assert.deepEqual(c.log.fixes, [
    {
      at: AT,
      kind: 'verify',
      place: PLACE,
      kit: 'tiny',
      source: 'code',
      rule: 'kitIssue.originalDiffers',
      component: 'Card',
      detail: 'padding',
      file: CSS,
      lines: ['-  padding: 12px;', '+  padding: 16px;'],
    },
  ]);
});

test("a change of the component's entry in kit.json counts as its file", () => {
  const c = catalog();
  c.last(answer([differs('12px')]));
  c.base({ 'kit.json#Card': entryOf(cardKit(), 'Card'), [TSX]: CARD, [CSS]: TIGHT });
  c.verify({ loaded: cardKit(inArticle), issues: [], files: { [TSX]: CARD, [CSS]: TIGHT } });
  assert.deepEqual(
    c.log.fixes.map((fix) => [fix.component, fix.file]),
    [['Card', 'kit.json#Card']],
  );
  assert.ok(
    c.log.fixes[0]?.lines.some((line) => line.startsWith('+') && line.includes('article-page')),
    'the entry lines the round added',
  );
});

test('an issue gone with no file of its component changed is no fix', () => {
  const loaded = cardKit();
  const c = catalog();
  c.last(answer([differs('12px')]));
  c.base({ 'kit.json#Card': entryOf(loaded, 'Card'), [TSX]: CARD, [CSS]: TIGHT });
  // A newer kitvas no longer reports it: the judge changed, not the kit.
  c.verify({ loaded, issues: [], files: { [TSX]: CARD, [CSS]: TIGHT } });
  assert.deepEqual(c.log.fixes, []);
});

test('an issue of a component the kit no longer has is no fix', () => {
  const c = catalog();
  c.last(answer([differs('12px')]));
  c.base({ 'kit.json#Card': entryOf(cardKit(), 'Card'), [TSX]: CARD, [CSS]: LOOSE });
  // The round took the Card out of kit.json; its files are still there, and one changed.
  c.verify({ loaded: codeLoaded(), issues: [], files: { [TSX]: CARD, [CSS]: TIGHT } });
  assert.deepEqual(c.log.fixes, []);
});

test('nothing is recorded when either run failed its schema', () => {
  // The last run failed its schema: no other step ran, so its issues say nothing of the rest.
  const after = catalog();
  after.last(
    answer(
      [
        {
          step: 'schema',
          path: 'components.2.examples.0.original',
          key: 'error.KIT_INVALID',
          params: { id: 'tiny', detail: 'components.2.examples.0.original: Invalid string' },
        },
      ],
      stepsOf('failed'),
    ),
  );
  after.base({ 'kit.json#Card': entryOf(cardKit(), 'Card'), [TSX]: CARD, [CSS]: TIGHT });
  after.verify({ loaded: cardKit(inArticle), issues: [], files: { [TSX]: CARD, [CSS]: TIGHT } });
  assert.deepEqual(after.log.fixes, []);

  // This run failed its schema: every issue of the later steps looks gone.
  const loaded = cardKit();
  const broken = catalog();
  broken.last(answer([differs('12px')]));
  broken.base({ 'kit.json#Card': entryOf(loaded, 'Card'), [TSX]: CARD, [CSS]: LOOSE });
  broken.verify({
    loaded,
    steps: stepsOf('failed'),
    issues: [
      {
        step: 'schema',
        path: 'components.Card.props.tone',
        key: 'kitIssue.enumWithoutValues',
        params: { component: 'Card', prop: 'tone' },
      },
    ],
    files: { [TSX]: CARD, [CSS]: TIGHT },
  });
  assert.deepEqual(broken.log.fixes, []);
});

test('nothing is recorded when a step ran in one run and was skipped in the other', () => {
  const loaded = cardKit();
  const c = catalog();
  c.last(answer([differs('12px')]));
  c.base({ 'kit.json#Card': entryOf(loaded, 'Card'), [TSX]: CARD, [CSS]: LOOSE });
  // No browser this run: `render`, `tokens` and `original` did not run; their issues look gone.
  c.verify({
    loaded,
    issues: [],
    files: { [TSX]: CARD, [CSS]: TIGHT },
    steps: { ...stepsOf(), render: 'skipped', tokens: 'skipped', original: 'skipped' },
  });
  assert.deepEqual(c.log.fixes, []);
});

test('a component put in before the one with the issue: still the same issue', () => {
  const still = catalog();
  still.last(answer([differs('12px')]));
  still.base({ 'kit.json#Card': entryOf(cardKit(), 'Card'), [TSX]: CARD, [CSS]: LOOSE });
  // The round put a Badge in before the Card, so the Card is `components.3` now.
  const moved = badgeKit();
  still.verify({
    loaded: moved,
    issues: [{ ...differs('14px'), path: 'components.3.examples.0' }],
    files: { [TSX]: CARD, [CSS]: '.card {\n  padding: 14px;\n}\n' },
  });
  assert.deepEqual(still.log.fixes, []);

  // Twin: gone after the change, it is still the Card's fix.
  const gone = catalog();
  gone.last(answer([differs('12px')]));
  gone.base({ 'kit.json#Card': entryOf(cardKit(), 'Card'), [TSX]: CARD, [CSS]: LOOSE });
  gone.verify({ loaded: moved, issues: [], files: { [TSX]: CARD, [CSS]: TIGHT } });
  assert.deepEqual(
    gone.log.fixes.map((fix) => [fix.component, fix.file]),
    [['Card', CSS]],
  );
});

test('the same issue with new numbers is no fix', () => {
  const loaded = cardKit();
  const c = catalog();
  c.last(answer([differs('12px')]));
  c.base({ 'kit.json#Card': entryOf(loaded, 'Card'), [TSX]: CARD, [CSS]: LOOSE });
  // The round changed the padding, but not to the original's.
  c.verify({
    loaded,
    issues: [differs('14px')],
    files: { [TSX]: CARD, [CSS]: '.card {\n  padding: 14px;\n}\n' },
  });
  assert.deepEqual(c.log.fixes, []);
});

test('the first run records nothing and keeps the entry and files of each component an issue names', () => {
  const loaded = cardKit();
  const c = catalog();
  c.verify({
    loaded,
    issues: [
      differs('12px'),
      {
        step: 'imports',
        path: 'runtime.entry',
        key: 'checkRule.tool',
        params: { text: 'Unexpected "}"' },
      },
    ],
    files: {
      [TSX]: CARD,
      [CSS]: LOOSE,
      // Another component's files, one whose name starts with the Card's.
      'components/Button.tsx': 'export function Button() {\n  return <button />;\n}\n',
      'components/CardList.tsx': 'export function CardList() {\n  return <ul />;\n}\n',
    },
  });
  assert.deepEqual(c.log.fixes, []);
  assert.deepEqual(c.saved(), {
    files: { 'kit.json#Card': entryOf(loaded, 'Card'), [TSX]: CARD, [CSS]: LOOSE },
    names: NAMES,
  });
});
