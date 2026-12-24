import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Described, DescribedComponent } from '../../../src/compile/index.ts';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import { compileDescribedKit } from '../../../src/kit/app/compile-described.ts';
import { describedEntry } from '../../../src/kit/domain/described/entry.ts';
import type { KitCompiler } from '../../../src/kit/ports/kit-compiler.ts';
import {
  asJson,
  compileDeps,
  fakeCompiler,
  KIT_ID,
  kitText,
  packageKitJson,
  packageProject,
  readKit,
} from '../compile/fixtures.ts';

const PACKAGE_NAME = 'fixture-ui';

const component = (name: string, extra: Partial<DescribedComponent> = {}): DescribedComponent => ({
  name,
  import: { from: PACKAGE_NAME, name },
  description: `${name} in words`,
  deprecated: false,
  host: { tags: [], role: null },
  controls: [],
  props: [{ name: 'tone', type: 'enum', values: ['solid', 'plain'], default: 'solid' }],
  pairs: [],
  parts: [],
  styling: [],
  example: null,
  opening: null,
  alone: null,
  bare: null,
  full: null,
  fullOpening: null,
  last: [],
  open: [],
  ...extra,
});

const describedOf = (...components: DescribedComponent[]): Described => ({
  source: { type: 'npm', package: PACKAGE_NAME, version: '2.0.0' },
  components,
  helpers: [],
  styleProps: [],
  styles: [],
  unset: 0,
  skipped: [],
  missing: [],
  providers: [],
});

const compiler = (answer: Described): KitCompiler => ({
  ...fakeCompiler(),
  describe: () => Promise.resolve(answer),
});

/** A project whose kit.json holds `entries` as the components of an earlier compile. */
const projectWith = (entries: unknown[], gaps: unknown[] = []): string =>
  packageProject(
    packageKitJson({
      source: { type: 'npm', package: PACKAGE_NAME, version: '1.0.0' },
      components: entries.map(asJson),
      gaps,
      runtime: {
        packages: [
          { name: PACKAGE_NAME, version: '1.0.0' },
          { name: 'react', version: '19.3.1' },
        ],
        entry: 'generated/kit.ts',
        styles: { files: [], generated: 'none', imports: [] },
        providers: [],
        clientOnly: false,
      },
    }),
  );

const compile = (project: string, answer: Described) =>
  compileDescribedKit(
    {
      ...compileDeps(project, compiler(answer)),
      projectFiles: createProjectFiles,
      bundler: { exportNames: () => Promise.resolve({ names: ['Chip', 'Tag'], errors: [] }) },
      root: () => Promise.resolve(undefined),
    },
    KIT_ID,
    undefined,
  );

const byName = (project: string, name: string): Record<string, unknown> => {
  const found = readKit(project).components.find((one) => one.name === name);
  assert.ok(found);
  return found;
};

test('the a11y notes of a component kit.json holds are kept', async () => {
  const chip = component('Chip');
  const project = projectWith([{ ...describedEntry(chip), a11y: ['Name it with a label.'] }]);
  await compile(project, describedOf(chip));
  assert.deepEqual(byName(project, 'Chip').a11y, ['Name it with a label.']);
});

test('a description written at an open place wins over the placeholder', async () => {
  const chip = component('Chip', { open: ['description'] });
  const project = projectWith([{ ...describedEntry(chip), description: 'A small label.' }]);
  const result = await compile(project, describedOf(chip));
  assert.equal(byName(project, 'Chip').description, 'A small label.');
  assert.deepEqual(result?.report.open, []);
});

test('a description the source gives is the compiler own, and a placeholder stays open', async () => {
  const chip = component('Chip', { description: 'From the source.' });
  const tag = component('Tag', { open: ['description'] });
  const project = projectWith([
    { ...describedEntry(chip), description: 'Written by hand.' },
    describedEntry(tag),
  ]);
  const result = await compile(project, describedOf(chip, tag));
  assert.equal(byName(project, 'Chip').description, 'From the source.');
  assert.equal(byName(project, 'Tag').description, 'Tag in words');
  assert.deepEqual(result?.report.open, [{ name: 'Tag', open: ['description'] }]);
});

test('a category written at an open place is kept and leaves the report', async () => {
  const chip = component('Chip', { open: ['category'] });
  const project = projectWith([{ ...describedEntry(chip), category: 'feedback' }]);
  const result = await compile(project, describedOf(chip));
  assert.equal(byName(project, 'Chip').category, 'feedback');
  assert.deepEqual(result?.report.open, []);
});

test('a category that is still display stays listed', async () => {
  const chip = component('Chip', { open: ['category'] });
  const project = projectWith([describedEntry(chip)]);
  const result = await compile(project, describedOf(chip));
  assert.equal(byName(project, 'Chip').category, 'display');
  assert.deepEqual(result?.report.open, [{ name: 'Chip', open: ['category'] }]);
});

test('an open optional prop is added back from kit.json and leaves the report', async () => {
  const chip = component('Chip', { open: ['props.size'] });
  const project = projectWith([
    {
      ...describedEntry(chip),
      props: [...describedEntry(chip).props, { name: 'size', type: 'enum', values: ['s', 'm'] }],
    },
  ]);
  const result = await compile(project, describedOf(chip));
  assert.deepEqual(byName(project, 'Chip').props, [
    { name: 'tone', type: 'enum', values: ['solid', 'plain'], default: 'solid' },
    { name: 'size', type: 'enum', values: ['s', 'm'] },
  ]);
  assert.deepEqual(result?.report.open, []);
});

test('an open required prop is replaced by the one kit.json holds', async () => {
  const chip = component('Chip', {
    open: ['props.mode'],
    props: [{ name: 'mode', type: 'union', required: true }],
  });
  const project = projectWith([
    { ...describedEntry(chip), props: [{ name: 'mode', type: 'string', required: true }] },
  ]);
  await compile(project, describedOf(chip));
  assert.deepEqual(byName(project, 'Chip').props, [
    { name: 'mode', type: 'string', required: true },
  ]);
});

test('an open required prop nobody filled stays in the report after a second compile', async () => {
  const chip = component('Chip', {
    open: ['props.mode'],
    props: [{ name: 'mode', type: 'union', required: true }],
  });
  const project = projectWith([]);
  await compile(project, describedOf(chip));
  const second = await compile(project, describedOf(chip));
  assert.deepEqual(second?.report.open, [{ name: 'Chip', open: ['props.mode'] }]);
});

test('a prop of kit.json at a place that is not open is the compiler own', async () => {
  const chip = component('Chip');
  const project = projectWith([
    {
      ...describedEntry(chip),
      props: [{ name: 'tone', type: 'string' }],
      deprecated: true,
    },
  ]);
  await compile(project, describedOf(chip));
  const entry = byName(project, 'Chip');
  assert.deepEqual(entry.props, describedEntry(chip).props);
  assert.equal(entry.deprecated, false);
});

test('a component the source no longer has goes with what was filled in it', async () => {
  const chip = component('Chip');
  const project = projectWith([
    describedEntry(chip),
    { ...describedEntry(component('Tag')), a11y: ['Lost with it.'] },
  ]);
  await compile(project, describedOf(chip));
  assert.equal(
    readKit(project).components.some((one) => one.name === 'Tag'),
    false,
  );
});

test('a gap the compile filled leaves, one still missing and one under a component stay', async () => {
  const chip = component('Chip');
  const open = [
    { path: 'Tag', reason: 'missing' },
    { path: 'Chip.size', reason: 'unsupported' },
  ];
  const project = projectWith([], [{ path: 'Chip', reason: 'missing' }, ...open]);
  await compile(project, describedOf(chip));
  const { gaps } = JSON.parse(kitText(project, 'kit.json')) as { gaps: unknown };
  assert.deepEqual(gaps, open);
});

test('compiling twice gives the same bytes with filled places', async () => {
  const chip = component('Chip', { open: ['description', 'props.size'] });
  const project = projectWith([
    {
      ...describedEntry(chip),
      description: 'A small label.',
      props: [...describedEntry(chip).props, { name: 'size', type: 'string' }],
      a11y: ['Name it with a label.'],
    },
  ]);
  await compile(project, describedOf(chip));
  const first = kitText(project, 'kit.json');
  await compile(project, describedOf(chip));
  assert.equal(kitText(project, 'kit.json'), first);
});
