import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import type { CompiledExample, CompiledOpen } from '../../../src/compile/index.ts';
import type { KitCompiled } from '../../../src/kit/domain/compiled-entry.ts';
import {
  drawnOf,
  exampleKey,
  PACKAGE_SHEET,
  parseReference,
  parseStates,
  type ReferenceRecord,
  type ReferenceRun,
  type ReferenceState,
  requestOf,
  statesPath,
  withReference,
} from '../../../src/kit/index.ts';
import {
  compiledOf,
  component,
  drawAll,
  drawnHtml,
  example,
  PACKAGE,
  PACKAGE_CSS,
  VERSION,
  valuesSkeleton,
} from './fixtures.ts';

const PROJECT = resolve('acme-app');
const THEME = 'node_modules/@acme/ng/prebuilt-themes/azure.css';
const KEYS = ['Button.1', 'Button.2', 'Chip.1', 'Chip.2', 'Row.1'];

const focus: CompiledOpen = {
  name: '_hasFocus',
  readBy: 'class',
  where: 'span.acme-chip-focused',
  look: true,
  called: true,
  rest: false,
  source: '_hasFocus()',
};

/** A Chip example still waiting for its value, whose mount reads that value. */
const chipExample = (title: string): CompiledExample => {
  const each = example('Chip', title, '<Chip>Tag</Chip>', null);
  return {
    ...each,
    mount: {
      ...each.mount,
      reads: [{ member: '_hasFocus', fields: [], args: [], as: '_hasFocus' }],
    },
  };
};

const ROW_FRAME: [string, string] = ['<table><tbody>', '</tbody></table>'];

/**
 * Button drawn twice by the compiler, Chip waiting twice for its look value (a values file for
 * both), and Row, a table part that stands inside its frame.
 */
function kit(): KitCompiled {
  const row = example(
    'Row',
    'Default',
    '<Row>Cell</Row>',
    '<table><tbody><tr class="acme-row">Cell</tr></tbody></table>',
  );
  const compiled = compiledOf([
    component('Button', {
      examples: [
        example(
          'Button',
          'Primary',
          '<Button color="primary">Save</Button>',
          '<button class="acme-button acme-primary">Save</button>',
        ),
        example(
          'Button',
          'Accent',
          '<Button color="accent">Save</Button>',
          '<button class="acme-button acme-accent">Save</button>',
        ),
      ],
    }),
    component('Chip', {
      state: 'look',
      examples: [chipExample('Default'), chipExample('Focused')],
      open: [focus],
    }),
    component('Row', {
      examples: [
        {
          ...row,
          mount: {
            ...row.mount,
            markup: '<tr acme-row data-kv-scope="Row">Cell</tr>',
            frame: ROW_FRAME,
          },
        },
      ],
    }),
  ]);
  return { ...compiled, failed: [], dir: join(PROJECT, 'node_modules', '@acme', 'ng') };
}

/** The example of `name` at `index` (from 0) in the compiled kit. */
function exampleIn(compiled: KitCompiled, name: string, index: number): CompiledExample {
  const found = compiled.components.find((one) => one.name === name)?.examples[index];
  if (found === undefined) throw new Error(`no example ${name}.${index + 1}`);
  return found;
}

const fileIn = (compiled: KitCompiled, path: string): string | undefined =>
  compiled.files.find((file) => file.path === path)?.text;

const NOTHING_KEPT = { record: undefined, read: () => undefined };

test("the request holds every example in the kit's order, under its key", () => {
  const compiled = kit();
  const request = requestOf(compiled, PROJECT, [THEME], []);
  assert.deepEqual(
    request.examples.map((each) => each.key),
    KEYS,
  );
  assert.deepEqual(request, {
    project: PROJECT,
    package: PACKAGE,
    technology: 'angular',
    entries: [PACKAGE],
    styles: [THEME],
    providers: [],
    examples: compiled.components.flatMap((one) =>
      one.examples.map((each, index) => ({
        key: exampleKey(one.name, index),
        markup: each.mount.markup,
        imports: each.mount.imports,
        reads: each.mount.reads,
      })),
    ),
  });
});

test("a run calls a provider function that asks for nothing, or as the project's own code calls it", () => {
  const compiled = kit();
  const from = `${PACKAGE}/dates`;
  const free = ['provideDates', 'provideInk'].map((name) => ({ name, from }));
  const asked = { ...compiled, reference: { ...compiled.reference, free } };
  const own = { name: 'provideInk', imports: [], consts: [], call: "provideInk('red')" };
  assert.deepEqual(requestOf(asked, PROJECT, [], [own]).providers, [
    {
      name: 'provideDates',
      imports: [`import { provideDates } from '${from}';`],
      consts: [],
      call: 'provideDates()',
    },
    own,
  ]);
});

test('a drawn example becomes its original, inside its frame', () => {
  const { compiled } = withReference(kit(), drawAll(kit()), NOTHING_KEPT);
  const button = exampleIn(compiled, 'Button', 0);
  assert.equal(button.original, drawnHtml('Button', 'Primary'));
  assert.equal(button.notCompared, null);
  assert.equal(fileIn(compiled, 'originals/Button.1.html'), `${drawnHtml('Button', 'Primary')}\n`);
  const framed = `${ROW_FRAME[0]}${drawnHtml('Row', 'Default')}${ROW_FRAME[1]}`;
  assert.equal(exampleIn(compiled, 'Row', 0).original, framed);
  assert.equal(fileIn(compiled, 'originals/Row.1.html'), `${framed}\n`);
});

/** Row as the run held it whole: the part it stood in, with the row inside. */
const ROW_STAND = '<acme-grid><tr data-kv-scope="Row" class="pkg-row">Cell</tr></acme-grid>';

/** The answer of `drawAll` with Row held whole. */
function rowHeldWhole(): ReferenceRun {
  const run = drawAll(kit());
  if (run.state !== 'ran') throw new Error('drawAll always runs');
  const examples = run.examples.map((each) =>
    each.key === 'Row.1'
      ? {
          key: each.key,
          state: 'drawn' as const,
          html: ROW_STAND,
          values: {},
          whole: true as const,
        }
      : each,
  );
  return { ...run, examples };
}

test('an example held whole is its original as the run stood it, with no frame, and the record keeps that for the copy', () => {
  const { compiled, record } = withReference(kit(), rowHeldWhole(), NOTHING_KEPT);
  assert.equal(exampleIn(compiled, 'Row', 0).original, ROW_STAND);
  assert.equal(fileIn(compiled, 'originals/Row.1.html'), `${ROW_STAND}\n`);
  const markup = exampleIn(kit(), 'Row', 0).mount.markup;
  assert.deepEqual(record?.examples['Row.1'], { by: 'package', markup, values: {}, whole: true });
  // Read back, the record still says so, and the compiler is told so beside what it drew.
  assert.deepEqual(parseReference(`${JSON.stringify(record, null, 2)}\n`), record);
  const drawn = drawnOf(compiled, record);
  assert.deepEqual(drawn?.('Row', 0), { html: ROW_STAND, values: {}, whole: true });
  assert.deepEqual(drawn?.('Button', 0), { html: drawnHtml('Button', 'Primary'), values: {} });
});

test('the record keeps what the page of an example reported, and is read back with it', () => {
  const errors = ['cannot load the editor', 'assets/editor.js (Not Found)'];
  const run = rowHeldWhole();
  if (run.state !== 'ran') throw new Error('drawAll always runs');
  const examples = run.examples.map((each) =>
    each.key === 'Button.1' && each.state === 'drawn' ? { ...each, errors } : each,
  );
  const { record } = withReference(kit(), { ...run, examples }, NOTHING_KEPT);
  const [button, other] = [record?.examples['Button.1'], record?.examples['Button.2']];
  assert.deepEqual(button?.by === 'package' && button.errors, errors);
  assert.ok(other !== undefined && !('errors' in other));
  assert.deepEqual(parseReference(`${JSON.stringify(record, null, 2)}\n`), record);
});

// Failed while the record kept only `whole`: the compiler never heard the run stood the example
// as its mount's `held` gives it, and its copy stood otherwise than the original.
test('an example the run stood again as its mount holds it says so in the record, read back, and to the compiler', () => {
  const run = rowHeldWhole();
  if (run.state !== 'ran') throw new Error('drawAll always runs');
  const examples = run.examples.map((each) =>
    each.key === 'Row.1' && each.state === 'drawn' ? { ...each, held: true as const } : each,
  );
  const { compiled, record } = withReference(kit(), { ...run, examples }, NOTHING_KEPT);
  const markup = exampleIn(kit(), 'Row', 0).mount.markup;
  assert.deepEqual(record?.examples['Row.1'], {
    by: 'package',
    markup,
    values: {},
    whole: true,
    held: true,
  });
  assert.deepEqual(parseReference(`${JSON.stringify(record, null, 2)}\n`), record);
  assert.deepEqual(drawnOf(compiled, record)?.('Row', 0), {
    html: ROW_STAND,
    values: {},
    whole: true,
    held: true,
  });
});

test('an example the run stood again in a component a page keeps only in a table stands in that table', () => {
  const run = drawAll(kit());
  if (run.state !== 'ran') throw new Error('drawAll always runs');
  const html = '<th class="pkg-head">Name</th>';
  const examples = run.examples.map((each) =>
    each.key === 'Chip.1'
      ? {
          key: each.key,
          state: 'drawn' as const,
          html,
          values: {},
          whole: true as const,
          held: true as const,
        }
      : each,
  );
  const frame: [string, string] = ['<table><tbody><tr>', '</tr></tbody></table>'];
  const before = kit();
  const components = before.components.map((one) => ({
    ...one,
    examples: one.examples.map((each, at) =>
      one.name === 'Chip' && at === 0
        ? {
            ...each,
            mount: { ...each.mount, held: { markup: '<th acmeHead>', imports: [], frame } },
          }
        : each,
    ),
  }));
  const { compiled } = withReference({ ...before, components }, { ...run, examples }, NOTHING_KEPT);
  // Failed while a stand held whole had no frame at all: the page of the original dropped the cell.
  assert.equal(exampleIn(compiled, 'Chip', 0).original, `${frame[0]}${html}${frame[1]}`);
});

test("an example the compiler could not draw gets the package's render and is compared", () => {
  assert.equal(exampleIn(kit(), 'Chip', 0).original, null);
  const { compiled } = withReference(kit(), drawAll(kit()), NOTHING_KEPT);
  const chip = exampleIn(compiled, 'Chip', 0);
  assert.equal(chip.original, drawnHtml('Chip', 'Default'));
  assert.equal(chip.notCompared, null);
  assert.equal(fileIn(compiled, 'originals/Chip.1.html'), `${drawnHtml('Chip', 'Default')}\n`);
});

test("a refused example keeps the compiler's drawing, and the record holds the package's words", () => {
  const before = kit();
  const run = drawAll(before, {
    'Button.2': 'Button needs a parent to stand in.',
    'Chip.2': 'Chip needs a value it was not given.',
  });
  const { compiled, record } = withReference(before, run, NOTHING_KEPT);
  assert.deepEqual(exampleIn(compiled, 'Button', 1), exampleIn(before, 'Button', 1));
  assert.equal(
    fileIn(compiled, 'originals/Button.2.html'),
    fileIn(before, 'originals/Button.2.html'),
  );
  assert.deepEqual(exampleIn(compiled, 'Chip', 1), exampleIn(before, 'Chip', 1));
  assert.equal(fileIn(compiled, 'originals/Chip.2.html'), undefined);
  assert.deepEqual(record?.examples['Button.2'], {
    by: 'compiler',
    why: 'Button needs a parent to stand in.',
  });
  assert.deepEqual(record?.examples['Chip.2'], {
    by: 'compiler',
    why: 'Chip needs a value it was not given.',
  });
});

/** The answer of `drawAll` with Button's first example drawn as `html`. */
function drawnAs(html: string): ReferenceRun {
  const run = drawAll(kit());
  if (run.state !== 'ran') throw new Error('drawAll always runs');
  const examples = run.examples.map((each) =>
    each.key === 'Button.1' ? { key: each.key, state: 'drawn' as const, html, values: {} } : each,
  );
  return { ...run, examples };
}

test('markup an original may not hold is refused with that reason', () => {
  const cases: [string, RegExp][] = [
    ['<div data-kv-scope="Button"><script>go()</script>Save</div>', /it holds a <script> tag/],
    ['<div data-kv-scope="Button" onclick="go()">Save</div>', /it holds the attribute "onclick"/],
    [
      '<div data-kv-scope="Button"><img src="https://cdn.acme.invalid/a.png">Save</div>',
      /it holds an outside address/,
    ],
  ];
  for (const [html, reason] of cases) {
    const before = kit();
    const { compiled, record } = withReference(before, drawnAs(html), NOTHING_KEPT);
    assert.deepEqual(exampleIn(compiled, 'Button', 0), exampleIn(before, 'Button', 0), html);
    assert.equal(
      fileIn(compiled, 'originals/Button.1.html'),
      fileIn(before, 'originals/Button.1.html'),
      html,
    );
    const entry = record?.examples['Button.1'];
    assert.equal(entry?.by, 'compiler', html);
    assert.match(entry?.by === 'compiler' ? entry.why : '', reason);
  }
});

test('a component the package drew whole has no values file', () => {
  assert.notEqual(fileIn(kit(), 'components/Chip.values.json'), undefined);
  const { compiled } = withReference(kit(), drawAll(kit()), NOTHING_KEPT);
  assert.equal(fileIn(compiled, 'components/Chip.values.json'), undefined);
  // The behaviour is still the agent's to write.
  assert.notEqual(fileIn(compiled, 'components/Chip.behaviour.ts'), undefined);
});

test('a component the package drew in part keeps a values file for the rest only', () => {
  const run = drawAll(kit(), { 'Chip.2': 'Chip needs a value it was not given.' });
  const { compiled } = withReference(kit(), run, NOTHING_KEPT);
  assert.equal(
    fileIn(compiled, 'components/Chip.values.json'),
    valuesSkeleton({ Focused: ['_hasFocus'] }),
  );
});

/** A run that refused Chip's second example and read Chip's first one's value, answered backwards. */
function backwards(): ReferenceRun {
  const run = drawAll(kit(), { 'Chip.2': 'Chip needs a value it was not given.' });
  if (run.state !== 'ran') throw new Error('drawAll always runs');
  const examples = run.examples
    .map((each) =>
      each.key === 'Chip.1' && each.state === 'drawn'
        ? { ...each, values: { _hasFocus: false } }
        : each,
    )
    .reverse();
  return { ...run, examples };
}

test("the record lists the examples in the kit's order and holds no time and no path", () => {
  const compiled = kit();
  const { record } = withReference(compiled, backwards(), NOTHING_KEPT);
  const markup = (name: string, index: number): string =>
    exampleIn(compiled, name, index).mount.markup;
  const expected: ReferenceRecord = {
    source: { package: PACKAGE, version: VERSION },
    examples: {
      'Button.1': { by: 'package', markup: markup('Button', 0), values: {} },
      'Button.2': { by: 'package', markup: markup('Button', 1), values: {} },
      'Chip.1': { by: 'package', markup: markup('Chip', 0), values: { _hasFocus: false } },
      'Chip.2': { by: 'compiler', why: 'Chip needs a value it was not given.' },
      'Row.1': { by: 'package', markup: markup('Row', 0), values: {} },
    },
  };
  assert.deepEqual(record, expected);
  assert.deepEqual(Object.keys(record ?? {}), ['source', 'examples']);
  assert.deepEqual(Object.keys(record?.examples ?? {}), KEYS);
});

test('the same run gives the same record text', () => {
  const first = withReference(kit(), backwards(), NOTHING_KEPT);
  const second = withReference(kit(), backwards(), NOTHING_KEPT);
  assert.equal(JSON.stringify(second.record, null, 2), JSON.stringify(first.record, null, 2));
  assert.deepEqual(second.compiled.files, first.compiled.files);
  assert.equal(second.sheet, PACKAGE_CSS);
  assert.equal(first.sheet, PACKAGE_CSS);
});

const NOT_RUN: ReferenceRun = { state: 'not-run', why: 'no browser' };

/**
 * What the kit holds after a run that drew every example: its record, read back from its text and
 * changed by `change`, and its files, without those `gone`.
 */
function keptAfterRun(
  change: (record: ReferenceRecord) => ReferenceRecord = (record) => record,
  gone: (path: string) => boolean = () => false,
): { record: ReferenceRecord | undefined; read(path: string): string | undefined } {
  const first = withReference(kit(), drawAll(kit()), NOTHING_KEPT);
  if (first.record === undefined) throw new Error('a run that drew gives a record');
  const disk = new Map(first.compiled.files.map((file) => [file.path, file.text]));
  disk.set(PACKAGE_SHEET, first.sheet ?? '');
  return {
    record: parseReference(`${JSON.stringify(change(first.record), null, 2)}\n`),
    read: (path) => (gone(path) ? undefined : disk.get(path)),
  };
}

test('a run that did not happen keeps an example of the same version and the same markup', () => {
  const kept = keptAfterRun();
  const { compiled, record, sheet } = withReference(kit(), NOT_RUN, kept);
  const button = exampleIn(compiled, 'Button', 0);
  assert.equal(button.original, drawnHtml('Button', 'Primary'));
  assert.equal(button.notCompared, null);
  assert.equal(fileIn(compiled, 'originals/Button.1.html'), kept.read('originals/Button.1.html'));
  assert.equal(exampleIn(compiled, 'Chip', 0).original, drawnHtml('Chip', 'Default'));
  assert.deepEqual(record?.examples['Button.1'], kept.record?.examples['Button.1']);
  assert.equal(sheet, PACKAGE_CSS);
});

/** That nothing was kept: the compiler's drawings, no record and no package sheet. */
function assertNoneKept(kept: ReturnType<typeof keptAfterRun>): void {
  const before = kit();
  const { compiled, record, sheet } = withReference(before, NOT_RUN, kept);
  assert.deepEqual(compiled.files, before.files);
  assert.equal(exampleIn(compiled, 'Button', 0).original, exampleIn(before, 'Button', 0).original);
  assert.equal(exampleIn(compiled, 'Chip', 0).original, null);
  assert.equal(record, undefined);
  assert.equal(sheet, undefined);
}

test('it keeps none when the version differs', () => {
  assertNoneKept(
    keptAfterRun((record) => ({ ...record, source: { ...record.source, version: '3.0.0' } })),
  );
});

test('it keeps none when the markup differs', () => {
  assertNoneKept(
    keptAfterRun((record) => ({
      ...record,
      examples: Object.fromEntries(
        Object.entries(record.examples).map(([key, entry]) => [
          key,
          entry.by === 'package' ? { ...entry, markup: `${entry.markup} ` } : entry,
        ]),
      ),
    })),
  );
});

test('it keeps none when the original file is gone', () => {
  assertNoneKept(
    keptAfterRun(undefined, (path) => path.startsWith('originals/') && path !== PACKAGE_SHEET),
  );
});

/** Row with focus, as its own code marks it there: a state the run's walk kept. */
const ROW_LIT: ReferenceState = {
  state: 'focus',
  control: 0,
  html: '<tr data-kv-scope="Row" class="pkg-row pkg-row--lit" data-kv-focus="">Cell</tr>',
  width: 1280,
};

/** The answer of `drawAll` with the example `key` walked, and `states` kept of it. */
function walked(key: string, states: ReferenceState[]): ReferenceRun {
  const run = drawAll(kit());
  if (run.state !== 'ran') throw new Error('drawAll always runs');
  const examples = run.examples.map((each) =>
    each.key === key && each.state === 'drawn' ? { ...each, states } : each,
  );
  return { ...run, examples };
}

test("the states the run kept of an example are a file beside its original, each inside the example's frame", () => {
  const { compiled } = withReference(kit(), walked('Row.1', [ROW_LIT]), NOTHING_KEPT);
  assert.equal(statesPath('Row.1'), 'originals/Row.1.states.json');
  assert.deepEqual(parseStates(fileIn(compiled, statesPath('Row.1'))), [
    { ...ROW_LIT, html: `${ROW_FRAME[0]}${ROW_LIT.html}${ROW_FRAME[1]}` },
  ]);
  // An example the run did not walk has no such file.
  assert.equal(fileIn(compiled, statesPath('Button.1')), undefined);
  // One it walked whose code sets no state has an empty one: walked, and nothing kept.
  const none = withReference(kit(), walked('Button.1', []), NOTHING_KEPT);
  assert.deepEqual(parseStates(fileIn(none.compiled, statesPath('Button.1'))), []);
});

// Failed while a click was no state: the whole file was read as none.
test("what a click opened outside the example stands after the example's frame", () => {
  const outside = '<div data-kv-outside="">Saved</div>';
  const click: ReferenceState = { ...ROW_LIT, state: 'click' };
  const run = walked('Row.1', [{ ...click, outside }]);
  const { compiled } = withReference(kit(), run, NOTHING_KEPT);
  assert.deepEqual(parseStates(fileIn(compiled, statesPath('Row.1'))), [
    { ...click, html: `${ROW_FRAME[0]}${click.html}${ROW_FRAME[1]}${outside}` },
  ]);
});

test('a state that draws nothing is kept, with no frame around it', () => {
  const closed: ReferenceState = { ...ROW_LIT, html: '' };
  const { compiled } = withReference(kit(), walked('Row.1', [closed]), NOTHING_KEPT);
  assert.deepEqual(parseStates(fileIn(compiled, statesPath('Row.1'))), [closed]);
});

test('a state whose markup an original may not hold leaves the example unwalked', () => {
  const handled = { ...ROW_LIT, html: '<tr data-kv-scope="Row" onclick="go()">Cell</tr>' };
  const run = walked('Row.1', [ROW_LIT, handled]);
  const { compiled } = withReference(kit(), run, NOTHING_KEPT);
  assert.equal(fileIn(compiled, statesPath('Row.1')), undefined);
  // Its original at rest stands as the package drew it.
  const framed = `${ROW_FRAME[0]}${drawnHtml('Row', 'Default')}${ROW_FRAME[1]}`;
  assert.equal(fileIn(compiled, 'originals/Row.1.html'), `${framed}\n`);
});

test('a run that did not happen keeps the states of an example it keeps', () => {
  const first = withReference(kit(), walked('Row.1', [ROW_LIT]), NOTHING_KEPT);
  const disk = new Map(first.compiled.files.map((file) => [file.path, file.text]));
  const kept = { record: first.record, read: (path: string) => disk.get(path) };
  const { compiled } = withReference(kit(), NOT_RUN, kept);
  assert.notEqual(disk.get(statesPath('Row.1')), undefined);
  assert.equal(fileIn(compiled, statesPath('Row.1')), disk.get(statesPath('Row.1')));
});

test('a states file that does not parse holds no states', () => {
  const broken = [
    undefined,
    '',
    '[',
    '{}',
    JSON.stringify([{ ...ROW_LIT, state: 'held' }]),
    JSON.stringify([{ ...ROW_LIT, control: '0' }]),
    JSON.stringify([{ state: 'focus', control: 0 }]),
    JSON.stringify([{ ...ROW_LIT, width: undefined }]),
  ];
  for (const text of broken) assert.equal(parseStates(text), undefined, String(text));
  assert.deepEqual(parseStates(JSON.stringify([ROW_LIT])), [ROW_LIT]);
});

test('a record that does not parse is no record', () => {
  const good: ReferenceRecord = {
    source: { package: PACKAGE, version: VERSION },
    examples: {
      'Button.1': {
        by: 'package',
        markup: '<button data-kv-scope="Button"></button>',
        values: {},
        sheets: [1, 0],
      },
      'Chip.1': { by: 'compiler', why: 'no browser' },
    },
  };
  assert.deepEqual(parseReference(`${JSON.stringify(good, null, 2)}\n`), good);
  const broken = [
    undefined,
    '',
    '{"source":',
    '[]',
    JSON.stringify({ source: { package: PACKAGE }, examples: {} }),
    JSON.stringify({ source: good.source }),
    JSON.stringify({
      source: good.source,
      examples: { 'Button.1': { by: 'package', values: {} } },
    }),
    JSON.stringify({ source: good.source, examples: { 'Button.1': { by: 'hand', why: 'x' } } }),
    JSON.stringify({ source: good.source, examples: { 'Button.1': { by: 'compiler' } } }),
  ];
  for (const text of broken) assert.equal(parseReference(text), undefined, String(text));
});
