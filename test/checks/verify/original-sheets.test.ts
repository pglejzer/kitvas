import assert from 'node:assert/strict';
import { join } from 'node:path';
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

async function run(answers: Record<string, ProjectStyleResult>) {
  const loaded = codeLoaded((json) => {
    json.source = { type: 'code', path: 'src/components', styles: [SHELL, PACKAGE], urls: [] };
  });
  const fs = memoryFs();
  fs.writeText(join(loaded.dir, 'originals', 'Button.1.html'), ORIGINAL_MARKUP);
  const examples = await parseExamples(fakeBundler(), loaded.kit);
  const styles = fakeStyles(answers);
  const result = await originalStep({
    loaded,
    build: catalog({ shown: ['Button.1'] }),
    dir: ACME_CATALOG,
    examples,
    measure: fakeMeasure().measure,
    projectStyles: styles.styles,
    fs,
    limit: 1,
  });
  return { result, fs, styles };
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
