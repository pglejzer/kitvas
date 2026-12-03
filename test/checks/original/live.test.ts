// The step `original` with the real tools and a real browser, over the three fixture projects whose
// components are not React, and the measure itself on pages a test writes. Needs Chrome, Edge or
// Chromium; the tests skip when none starts.

import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { createTscChecker } from '../../../src/checks/adapters/tsc-checker.ts';
import { originalPage } from '../../../src/checks/domain/kit/original-page.ts';
import {
  type BrowserSession,
  lookScore,
  type MeasureReport,
  type MeasureState,
  ORIGINAL_NOISE,
  quiet,
  type VerifyDeps,
  type VerifyFile,
  verifyKit,
} from '../../../src/checks/index.ts';
import { describeIr } from '../../../src/compile/index.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import { createFolderKitWriter } from '../../../src/kit/adapters/folder-writer.ts';
import { createLayeredKitStore } from '../../../src/kit/adapters/layered-store.ts';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import { KitvasError, PLUGIN_ROOT, projectKitsDir } from '../../../src/shared/index.ts';
import { componentOf, irOf, noValues } from '../../compile/fixtures/ir.ts';
import { TINY_BODY } from '../../compile/fixtures/ir-in-place.ts';
import { closeRenderTools, projectStylesOf, renderTools } from '../../helpers/draft/render.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';
import { type FixtureName, fixtureProject, removeFixture } from '../../helpers/kit/projects.ts';
import { tempDir } from '../../helpers/tmp.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

async function verify(project: string, kitId: string): Promise<VerifyFile> {
  const tools = renderTools();
  const deps: VerifyDeps = {
    kits: createLayeredKitStore(builtinKits(), {
      dir: project,
      store: createFolderKitStore(projectKitsDir(project)),
    }),
    kitWriter: createFolderKitWriter(projectKitsDir(project)),
    projectFiles: (dir) => createProjectFiles(dir),
    projectStyles: projectStylesOf(tools),
    render: tools,
    types: createTscChecker({ roots: [PLUGIN_ROOT] }),
    browser,
    // Two pages at once: the real browser holds its contexts apart.
    pages: 2,
    now: () => new Date('2026-11-27T10:00:00.000Z'),
  };
  try {
    return await verifyKit(deps, kitId, project);
  } finally {
    await closeRenderTools(tools);
  }
}

/** Changes one file of a fixture project (a project path, or a kit path under `.kitvas/kits/`). */
function change(file: string, from: string, to: string): void {
  const text = readFileSync(file, 'utf8');
  assert.ok(text.includes(from), `${file} holds ${from}`);
  writeFileSync(file, text.replace(from, to));
}

/** Runs `body` on a fresh copy of a fixture; skips when the machine has no browser. */
async function onFixture(
  t: TestContext,
  name: FixtureName,
  prepare: (dir: string, kitDir: string) => void,
  body: (file: VerifyFile) => void,
): Promise<void> {
  const { dir, kitId } = fixtureProject(name);
  try {
    prepare(dir, join(projectKitsDir(dir), kitId));
    const file = await verify(dir, kitId);
    if (file.notes.includes('kits.verify.noBrowser')) {
      t.skip('no browser on this machine');
      return;
    }
    body(file);
  } finally {
    removeFixture(dir);
  }
}

const ofOriginal = (file: VerifyFile) => file.issues.filter((issue) => issue.step === 'original');

for (const name of ['acme-templates', 'acme-sfc', 'acme-partials'] as const) {
  test(`${name}: every copy matches the original drawn from the project's own styles`, async (t) => {
    await onFixture(
      t,
      name,
      () => {},
      (file) => {
        assert.deepEqual(ofOriginal(file), []);
        assert.equal(file.steps.original, 'passed');
        // No picture of the app was given: nothing was looked at, and the answer says what to give.
        assert.equal(file.steps.look, 'skipped');
        assert.ok(file.notes.includes('kits.verify.noPictures'));
        const originals = file.originals ?? [];
        // Three components, six examples, each at 1280 px at least.
        assert.ok(originals.length >= 6, `${originals.length} measures`);
        for (const entry of originals) {
          assert.equal(entry.differences, 0, `${entry.key} at ${entry.width}`);
          assert.equal(entry.score, 100, `${entry.key} at ${entry.width}`);
          assert.ok(entry.frames >= 1, entry.key);
        }
        assert.deepEqual(
          (file.compared ?? []).map((entry) => entry.level),
          ['code', 'code', 'code'],
        );
      },
    );
  });
}

test("acme-twcode: every copy matches the original drawn with the project's own Tailwind 3", async (t) => {
  await onFixture(
    t,
    'acme-twcode',
    () => {},
    (file) => {
      assert.deepEqual(ofOriginal(file), []);
      assert.equal(file.steps.original, 'passed');
      const originals = file.originals ?? [];
      // Two examples of one button, each at 1280 px at least.
      assert.ok(originals.length >= 2, `${originals.length} measures`);
      for (const entry of originals) {
        assert.equal(entry.differences, 0, `${entry.key} at ${entry.width}`);
        assert.equal(entry.score, 100, `${entry.key} at ${entry.width}`);
        assert.ok(entry.frames >= 1, entry.key);
      }
      assert.deepEqual(
        (file.compared ?? []).map((entry) => entry.level),
        ['code'],
      );
    },
  );
});

test('a control is read at rest, under the pointer, pressed and with focus', async (t) => {
  await onFixture(
    t,
    'acme-sfc',
    () => {},
    (file) => {
      const frames = new Map((file.originals ?? []).map((entry) => [entry.key, entry.frames]));
      assert.equal(frames.get('Button.1'), 4);
      // A disabled button takes no pointer and no focus.
      assert.equal(frames.get('Button.3'), 1);
    },
  );
});

test('one changed value in a copy is named with both values, and nothing else is', async (t) => {
  await onFixture(
    t,
    'acme-sfc',
    (_dir, kitDir) =>
      change(
        join(kitDir, 'components', 'Button.module.css'),
        'border-radius: var(--kit-radius-sm);',
        'border-radius: var(--kit-radius-md);',
      ),
    (file) => {
      assert.equal(file.steps.original, 'failed');
      const differs = ofOriginal(file).filter((issue) => issue.key === 'kitIssue.originalDiffers');
      assert.ok(differs.length > 0);
      for (const issue of differs) {
        assert.equal(issue.params?.property, 'border-radius', JSON.stringify(issue.params));
        assert.equal(issue.params?.copy, '8px 8px 8px 8px');
        assert.equal(issue.params?.original, '6px 6px 6px 6px');
      }
      // Every other finding is the picture of the same example, never another kind.
      const kinds = new Set(ofOriginal(file).map((issue) => issue.key));
      kinds.delete('kitIssue.originalDiffers');
      kinds.delete('kitIssue.originalFar');
      assert.deepEqual([...kinds], []);
      // The step is advice: it fails, and a draft may still use the kit.
      const button = (file.originals ?? []).find((entry) => entry.key === 'Button.1');
      assert.ok(button && button.differences > 0);
      const field = (file.originals ?? []).find((entry) => entry.key === 'Field.1');
      assert.equal(field?.differences, 0);
    },
  );
});

test('a root whose content floats out of it is shot with that content and compared', async (t) => {
  await onFixture(
    t,
    'acme-templates',
    (dir, kitDir) => {
      // The root keeps no height of its own: its button floats.
      change(
        join(dir, 'src', 'app', 'button', 'button.component.css'),
        ':host {\n  display: inline-flex;\n}',
        ':host {\n  display: block;\n}\n\n.btn {\n  float: right;\n}',
      );
      change(
        join(kitDir, 'components', 'Button.module.css'),
        '.host {\n  display: inline-flex;\n}',
        '.host {\n  display: block;\n}\n\n.button {\n  float: right;\n}',
      );
    },
    (file) => {
      assert.deepEqual(ofOriginal(file), []);
      const buttons = (file.originals ?? []).filter((entry) => entry.key.startsWith('Button.'));
      assert.ok(buttons.length >= 3, `${buttons.length} measures`);
      for (const entry of buttons) assert.equal(entry.score, 100, entry.key);
    },
  );
});

test("a copy's root drawn as a block where the app's tag stays in line is a display finding (W37)", async (t) => {
  await onFixture(
    t,
    'acme-templates',
    (_dir, kitDir) =>
      change(
        join(kitDir, 'components', 'Button.module.css'),
        '.host {\n  display: inline-flex;\n}',
        '.host {\n  display: block;\n}',
      ),
    (file) => {
      const display = ofOriginal(file).filter(
        (issue) => issue.params?.key === 'Button.1' && issue.params?.property === 'display',
      );
      assert.deepEqual(
        display.map((issue) => [issue.params?.copy, issue.params?.original]),
        [['block', 'inline-flex']],
      );
    },
  );
});

test("a rule of the app's page reaches the original only inside the example's around", async (t) => {
  await onFixture(
    t,
    'acme-templates',
    (dir, kitDir) => {
      // The app rounds its buttons more on one page; the copy holds that page's rule (W42).
      writeFileSync(
        join(dir, 'src', 'page.css'),
        '.settings-page .btn {\n  border-radius: 8px;\n}\n',
      );
      change(
        join(kitDir, 'components', 'Button.module.css'),
        '.host {\n  display: inline-flex;\n}',
        '.host {\n  display: inline-flex;\n}\n\n.host .button {\n  border-radius: var(--kit-radius-md);\n}',
      );
      const file = join(kitDir, 'kit.json');
      const kit = JSON.parse(readFileSync(file, 'utf8')) as {
        source: { styles: string[] };
        components: { examples: { around?: unknown }[] }[];
      };
      kit.source.styles = ['src/page.css'];
      const example = kit.components[0]?.examples[0];
      assert.ok(example);
      example.around = [{ tag: 'div', attributes: { class: 'settings-page' } }];
      writeFileSync(file, JSON.stringify(kit, null, 2));
    },
    (file) => {
      const of = (key: string) =>
        ofOriginal(file).filter(
          (issue) => issue.params?.key === key && issue.key === 'kitIssue.originalDiffers',
        );
      assert.deepEqual(of('Button.1'), []);
      const outside = of('Button.2');
      assert.ok(outside.length > 0);
      assert.ok(outside.every((issue) => issue.params?.property === 'border-radius'));
    },
  );
});

test("what a component passes into a nested one takes the passer's scoped styles", async (t) => {
  await onFixture(
    t,
    'acme-sfc',
    (dir, kitDir) => {
      // The card passes its own element into the button's slot, inside the button's own label.
      const vue = join(dir, 'src', 'components', 'Card.vue');
      change(
        vue,
        '<AcmeButton class="action">{{ actionLabel }}</AcmeButton>',
        '<AcmeButton class="action"><span class="price">{{ actionLabel }}</span></AcmeButton>',
      );
      change(
        vue,
        '.action {\n  align-self: flex-start;\n}',
        '.action {\n  align-self: flex-start;\n}\n\n.price {\n  font-weight: 700;\n}',
      );
      change(
        join(kitDir, 'originals', 'Card.1.html'),
        '<span class="label">Choose plan</span>',
        '<span class="label"><span class="price" data-kv-slot="Card">Choose plan</span></span>',
      );
      change(
        join(kitDir, 'components', 'Card.tsx'),
        '<Button className={styles.action}>{actionLabel}</Button>',
        '<Button className={styles.action}>\n        <span className={styles.price}>{actionLabel}</span>\n      </Button>',
      );
      change(
        join(kitDir, 'components', 'Card.module.css'),
        '.action {\n  align-self: flex-start;\n}',
        '.action {\n  align-self: flex-start;\n}\n\n.price {\n  font-weight: 700;\n}',
      );
    },
    (file) => {
      const card = ofOriginal(file).filter((issue) =>
        String(issue.params?.key).startsWith('Card.'),
      );
      assert.deepEqual(card, []);
      assert.ok((file.originals ?? []).some((entry) => entry.key === 'Card.1'));
    },
  );
});

test("a style only the project's build could read leaves its component read, never compared", async (t) => {
  await onFixture(
    t,
    'acme-sfc',
    (dir) =>
      change(
        join(dir, 'src', 'components', 'Card.vue'),
        '</style>',
        '.card :deep(.badge) {\n  color: #b00020;\n}\n</style>',
      ),
    (file) => {
      const partial = ofOriginal(file).filter((issue) => issue.key === 'kitIssue.originalPartial');
      assert.equal(partial.length, 1);
      assert.equal(partial[0]?.params?.component, 'Card');
      assert.match(String(partial[0]?.params?.detail), /:deep\(\.badge\)/);
      // Advice only: the step passes, and no number is given for Card.
      assert.equal(file.steps.original, 'passed');
      assert.deepEqual(
        (file.originals ?? []).filter((entry) => entry.key.startsWith('Card.')),
        [],
      );
      const levels = new Map((file.compared ?? []).map((entry) => [entry.component, entry]));
      assert.deepEqual(levels.get('Card'), { component: 'Card', level: 'read', why: 'partial' });
      assert.equal(levels.get('Button')?.level, 'code');
    },
  );
});

type Measured = Extract<MeasureReport, { state: 'measured' }>;

/** Runs `body` with a session of the real browser; skips when the machine has none. */
async function inSession(
  t: TestContext,
  body: (session: BrowserSession) => Promise<void>,
): Promise<void> {
  let session: BrowserSession;
  try {
    session = await browser.open();
  } catch (error) {
    if (error instanceof KitvasError && error.code === 'BROWSER_MISSING') {
      t.skip('no browser on this machine');
      return;
    }
    throw error;
  }
  try {
    await body(session);
  } finally {
    await session.close();
  }
}

/** A page as an original is drawn, with no build: a sheet, and a body that holds `#root`. */
function writePage(file: string, css: string, body: string): string {
  const html = [
    '<!doctype html>',
    '<html><head><meta charset="utf-8"><style>',
    css,
    '</style></head><body>',
    body,
    '</body></html>',
  ];
  writeFileSync(file, html.join('\n'));
  return file;
}

/** One page measured as the step measures an original: no query, at 1280 px, four controls. */
async function measureOf(session: BrowserSession, page: string): Promise<Measured> {
  assert.ok(session.measure, 'this session measures');
  const report = await session.measure({
    page,
    search: '',
    width: 1280,
    height: 900,
    shot: page.replace(/\.html$/, '.png'),
    controls: 4,
  });
  if (report.state === 'empty') assert.fail('the page draws nothing');
  if (report.state === 'failed') assert.fail(report.error);
  return report;
}

test('a class added on focus marks the state as set by script', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.knob { font: 14px/20px Arial, sans-serif; padding: 8px 16px; }',
      '.knob-lit { outline: 2px solid #b03030; }',
    ].join('\n');
    const root = '<div id="root"><button type="button" class="knob">Mark</button></div>';
    const script = [
      '<script>',
      "const knob = document.querySelector('.knob');",
      "knob.addEventListener('focus', () => knob.classList.add('knob-lit'));",
      "knob.addEventListener('blur', () => knob.classList.remove('knob-lit'));",
      '</script>',
    ].join('\n');
    const lit = await measureOf(
      session,
      writePage(join(dir, 'lit.html'), css, `${root}\n${script}`),
    );
    const plain = await measureOf(session, writePage(join(dir, 'plain.html'), css, root));
    const scripted = (report: Measured, state: MeasureState) =>
      report.frames.find((frame) => frame.state === state)?.scripted;
    assert.deepEqual(
      [scripted(lit, 'rest'), scripted(lit, 'hover'), scripted(lit, 'focus')],
      [false, false, true],
    );
    // Without the script nothing changes the markup: no state is set by script.
    assert.deepEqual(
      plain.frames.map((frame) => [frame.state, frame.scripted]),
      [
        ['rest', false],
        ['hover', false],
        ['active', false],
        ['focus', false],
      ],
    );
  });
});

test('a field on the page marks no state as set by script', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = '.field { font: 14px/20px Arial, sans-serif; padding: 8px; }';
    // The shot hides the caret through each field's inline style and leaves the attribute behind.
    const root = '<div id="root"><input class="field" type="text" aria-label="Name"></div>';
    const report = await measureOf(session, writePage(join(dir, 'field.html'), css, root));
    assert.deepEqual(
      report.frames.map((frame) => [frame.state, frame.scripted]),
      [
        ['rest', false],
        ['hover', false],
        ['active', false],
        ['focus', false],
      ],
    );
  });
});

test('a fixed root stands in the page', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.top-bar { height: 64px; padding: 20px 24px; box-sizing: border-box; }',
      '.top-bar { background: #20304a; color: #ffffff; font: 16px/24px Arial, sans-serif; }',
    ].join('\n');
    const bar = '<header class="top-bar">Inbox</header>';
    const fixed = [
      css,
      '.top-bar { position: fixed; top: 0; left: 0; right: 0; }',
      '.bar-host { display: contents; }',
    ].join('\n');
    const copy = writePage(
      join(dir, 'copy.html'),
      `${css}\n.top-bar { position: relative; }`,
      `<div id="root">${bar}</div>`,
    );
    const originals = [
      writePage(join(dir, 'original.html'), fixed, `<div id="root">${bar}</div>`),
      // A component's host with no box of its own: the bar under it is the example's root.
      writePage(
        join(dir, 'hosted.html'),
        fixed,
        `<div id="root"><div class="bar-host">${bar}</div></div>`,
      ),
    ];
    const header = async (page: string) =>
      (await measureOf(session, page)).frames[0]?.facts.nodes.find((node) => node.tag === 'header');
    const mine = await header(copy);
    assert.deepEqual([mine?.box, mine?.placed], [[16, 16, 1248, 64], 'flow']);
    for (const page of originals) {
      const theirs = await header(page);
      // In the page as the copy stands, not across the window at its top.
      assert.deepEqual([theirs?.box, theirs?.placed], [mine?.box, 'flow'], page);
    }
  });
});

test('text on a layer draws like text in the page', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.note { display: inline-block; padding: 4px; color: #1d2433; }',
      '.note { font: 15px/22px Arial, sans-serif; }',
    ].join('\n');
    const root =
      '<div id="root"><div class="note">Seven pages were measured and shot again.</div></div>';
    const plain = await measureOf(session, writePage(join(dir, 'plain.html'), css, root));
    const layered = await measureOf(
      session,
      writePage(join(dir, 'layer.html'), `${css}\n.note { will-change: transform; }`, root),
    );
    const score = lookScore(plain.pixels, quiet(plain.pixels, layered.pixels, ORIGINAL_NOISE));
    assert.equal(score.score, 100, JSON.stringify(score));
  });
});

test('an element clipped to nothing is no part of the picture', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.card { display: block; width: 240px; background: #e8e6ee; border-radius: 16px; }',
      '.inside { padding: 16px; font: 14px/20px Arial, sans-serif; color: #1d2433; }',
      // A focus trap's anchor at the card's edge: one pixel, one pixel above it, clipped away.
      '.hidden { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; }',
      '.by-clip { clip: rect(0 0 0 0); }',
      '.by-path { clip-path: inset(50%); }',
    ].join('\n');
    const card = (anchor: string) =>
      `<div id="root"><div class="card">${anchor}<div class="inside">Pick a date</div></div></div>`;
    const plain = await measureOf(session, writePage(join(dir, 'plain.html'), css, card('')));
    for (const kind of ['by-clip', 'by-path']) {
      const anchored = await measureOf(
        session,
        writePage(join(dir, `${kind}.html`), css, card(`<div class="hidden ${kind}"></div>`)),
      );
      const score = lookScore(plain.pixels, quiet(plain.pixels, anchored.pixels, ORIGINAL_NOISE));
      assert.equal(score.score, 100, `${kind}: ${JSON.stringify(score)}`);
    }
  });
});

test('a page whose example draws nothing where it stands is told apart from a page that could not be read', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const root = '<div id="root"><wd-blank class="wd-blank"><span>Blank</span></wd-blank></div>';
    const empty = '<div id="root"><wd-blank class="wd-blank"></wd-blank></div>';
    const ask = (page: string): Promise<MeasureReport> => {
      assert.ok(session.measure, 'this session measures');
      const shot = page.replace(/\.html$/, '.png');
      return session.measure({ page, search: '', width: 1280, height: 900, shot, controls: 4 });
    };
    // An element of its own tag with nothing in it, and one its sheet hides where it stands.
    const pages = [
      writePage(join(dir, 'empty.html'), '', empty),
      writePage(join(dir, 'shut.html'), 'wd-blank { display: none; }', root),
    ];
    for (const page of pages) {
      const report = await ask(page);
      assert.equal(report.state, 'empty', `${page}: ${JSON.stringify(report)}`);
    }
    // The same element with a box is measured.
    const boxed = writePage(join(dir, 'boxed.html'), 'wd-blank { display: block; }', root);
    assert.equal((await measureOf(session, boxed)).frames[0]?.state, 'rest');
  });
});

test('an element its source draws in a table part stands there on the original page', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const { examples } = componentOf(describeIr(irOf([TINY_BODY]), noValues), 'TinyBody');
    const markup = examples.find((one) => one.title === 'tag: tbody')?.original;
    assert.ok(markup, 'the example in a table body has its original');
    const css = [...TINY_BODY.styles, 'td { height: 20px; background: rgb(200, 220, 240); }'];
    const page = join(dir, 'body.html');
    writeFileSync(
      page,
      originalPage({
        markup,
        styles: [{ css: css.join('\n'), scope: undefined }],
        base: `${pathToFileURL(dir).href}/`,
        frame: '',
        shell: undefined,
      }),
    );
    const nodes = (await measureOf(session, page)).frames[0]?.facts.nodes ?? [];
    const cell = nodes.find((node) => node.tag === 'td');
    const label = nodes.find((node) => node.tag === 'span');
    assert.ok(cell && label, `the cell and the label are drawn: ${nodes.map((node) => node.tag)}`);
    // After the parent's row inside the body, never moved out before the table.
    const [, top = 0] = label.box;
    const [, cellTop = 0, , cellHeight = 0] = cell.box;
    assert.ok(top >= cellTop + cellHeight, `label at ${label.box}, cell at ${cell.box}`);
  });
});
