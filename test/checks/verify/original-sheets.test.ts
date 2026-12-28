import assert from 'node:assert/strict';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { parseExamples } from '../../../src/checks/app/verify/example-parse.ts';
import { originalStep } from '../../../src/checks/app/verify/original.ts';
import type { ProjectStyleResult } from '../../../src/render/index.ts';
import {
  ACME_CATALOG,
  catalog,
  codeLoaded,
  fakeBundler,
  fakeMeasure,
  fakeStyles,
  memoryFs,
  ORIGINAL_MARKUP,
} from './support.ts';

const SHELL = 'src/styles/shell.css';
const PACKAGE = 'node_modules/some-icons/font/filled.css';
const PAGE = join(ACME_CATALOG, 'originals', 'Button.1.html');

const SOURCE = { type: 'code', path: 'src/components', styles: [SHELL, PACKAGE], urls: [] };

async function run(answers: Record<string, ProjectStyleResult>, source: object = SOURCE) {
  const loaded = codeLoaded((json) => {
    json.source = source;
    const runtime = json.runtime as { styles: { files: string[] } };
    runtime.styles.files = ['styles/page.css'];
    const [button] = json.components as { examples: { original?: string }[] }[];
    button?.examples.push({ ...button.examples[0], original: 'originals/Button.2.html' });
  });
  const fs = memoryFs();
  fs.writeText(join(loaded.dir, 'originals', 'Button.1.html'), ORIGINAL_MARKUP);
  fs.writeText(join(loaded.dir, 'originals', 'Button.2.html'), ORIGINAL_MARKUP);
  const examples = await parseExamples(fakeBundler(), loaded.kit);
  const styles = fakeStyles(answers);
  const result = await originalStep({
    loaded,
    build: catalog({ shown: ['Button.1', 'Button.2'] }),
    dir: ACME_CATALOG,
    examples,
    measure: fakeMeasure().measure,
    projectStyles: styles.styles,
    fs,
    limit: 1,
  });
  return { result, fs, styles, loaded };
}

test("the page loads the shell's sheet and a package's sheet", async () => {
  const { result, fs, styles } = await run({
    [SHELL]: { ok: true, css: '.marker-shell { color: red; }' },
    [PACKAGE]: { ok: true, css: '.marker-package { color: blue; }' },
  });
  assert.equal(result.state, 'passed');
  assert.deepEqual(
    styles.asked.slice(0, 2).map((input) => input.file),
    [SHELL, PACKAGE],
  );
  const page = fs.files.get(PAGE);
  assert.ok(page !== undefined);
  const shell = page.indexOf('.marker-shell');
  const pack = page.indexOf('.marker-package');
  assert.ok(shell >= 0, 'the shell sheet is in the page');
  assert.ok(pack > shell, 'the package sheet follows the shell sheet');
  assert.equal(page.includes('@scope'), false);
});

test("a kit that runs a folder outside the project's workspace gives its originals its own sheets", async () => {
  const outside = { type: 'code', path: 'src/components', root: '../shop', runs: 'vue' };
  const { styles, loaded } = await run({}, { ...outside, styles: [SHELL], urls: [] });
  const own = loaded.kit.runtime.styles.files.map((file) =>
    relative(loaded.project ?? '', join(loaded.dir, file)).replaceAll('\\', '/'),
  );
  assert.deepEqual([...new Set(styles.asked.map((input) => input.file))].slice(0, 1 + own.length), [
    SHELL,
    ...own,
  ]);
  assert.ok(own.length > 0);
});

const shellCompiles = async (shell: ProjectStyleResult): Promise<number> => {
  const { styles } = await run({ [SHELL]: shell });
  return styles.asked.filter((input) => input.file === SHELL).length;
};

test('a sheet that reads no class is compiled once for the kit', async () => {
  assert.equal(await shellCompiles({ ok: true, css: '.shell { color: red; }' }), 1);
});

test('a sheet built for the classes of its sources is compiled again for other sources', async () => {
  assert.equal(
    await shellCompiles({ ok: true, css: '.p-4 { padding: 1rem; }', ofSources: true }),
    2,
  );
});

test('a package sheet that is missing is named', async () => {
  const detail = `${PACKAGE} is not there.`;
  const { result } = await run({
    [SHELL]: { ok: true, css: '.marker-shell { color: red; }' },
    [PACKAGE]: { ok: false, reason: 'missing', detail },
  });
  assert.equal(result.state, 'passed');
  assert.deepEqual(result.issues, [
    {
      step: 'original',
      path: 'components.0.examples.0',
      key: 'kitIssue.originalNotDrawn',
      params: { component: 'Button', detail },
    },
  ]);
  assert.deepEqual(result.drawn, [{ component: 'Button', why: 'notDrawn' }]);
});
