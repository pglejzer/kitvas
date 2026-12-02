import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { parseExamples } from '../../../src/checks/app/verify/example-parse.ts';
import { originalStep } from '../../../src/checks/app/verify/original.ts';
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

const KIT_SHEET = 'src/app.css';
const COMPONENT_SHEET = 'src/button.css';
const PAGE = join(ACME_CATALOG, 'originals', 'Button.1.html');

/** The record of a package's render, as a run of `kit compile` leaves it beside `origins.json`. */
const record = (by: 'package' | 'compiler') =>
  JSON.stringify({
    source: { package: '@tiny/widgets', version: '1.0.0' },
    examples: {
      'Button.1':
        by === 'package'
          ? { by, markup: ORIGINAL_MARKUP, values: {} }
          : { by, why: 'the example did not settle' },
    },
  });

async function run(by: 'package' | 'compiler') {
  const loaded = codeLoaded();
  const fs = memoryFs();
  fs.writeText(join(loaded.dir, 'originals', 'Button.1.html'), ORIGINAL_MARKUP);
  fs.writeText(join(loaded.dir, 'originals', 'package.css'), '.marker-package { color: blue; }');
  fs.writeText(join(loaded.dir, 'reference.json'), record(by));
  const examples = await parseExamples(fakeBundler(), loaded.kit);
  const styles = fakeStyles({
    [KIT_SHEET]: { ok: true, css: '.marker-kit { color: red; }' },
    [COMPONENT_SHEET]: { ok: true, css: '.marker-component { color: green; }' },
  });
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
  return { result, styles, page: fs.files.get(PAGE) };
}

test("an original the package drew is styled by the kit's sheets and the package's sheet, and by no compiled sheet", async () => {
  const { result, styles, page } = await run('package');
  assert.equal(result.state, 'passed');
  assert.deepEqual(
    styles.asked.map((input) => input.file),
    [KIT_SHEET],
  );
  assert.ok(page !== undefined);
  const kit = page.indexOf('.marker-kit');
  const pack = page.indexOf('.marker-package');
  assert.ok(kit >= 0, 'the kit sheet is in the page');
  assert.ok(pack > kit, "the package's sheet follows the kit's");
  assert.equal(page.includes('.marker-component'), false);
});

test('an original the compiler drew is styled as today', async () => {
  const { styles, page } = await run('compiler');
  assert.deepEqual(
    styles.asked.map((input) => input.file),
    [KIT_SHEET, COMPONENT_SHEET],
  );
  assert.ok(page !== undefined);
  assert.ok(page.includes('.marker-component'));
  assert.equal(page.includes('.marker-package'), false);
});
