import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledComponent } from '../../../src/compile/index.ts';
import {
  categoryOf,
  compiledEntry,
  dropFailed,
  filledFrom,
  styleLists,
  valueCounts,
} from '../../../src/kit/domain/compiled-entry.ts';
import { ComponentSchema } from '../../../src/kit/domain/contract.ts';
import {
  compiledOf,
  component,
  example,
  fillMarker,
  handCompiled,
  handComponent,
  KIT_FOLDER,
  valuesSkeleton,
} from './fixtures.ts';

type Extra = Partial<CompiledComponent>;

const host = (tags: string[], ariaRole: string | null = null): Extra => ({
  host: { tags, role: ariaRole },
});
const role = (name: string): Extra => host(['div'], name);
const draws = (...controls: string[]): Extra => ({ controls });

/** Each case, laid over a plain component, is of `category`. */
function allOf(category: string, cases: Extra[]): void {
  for (const extra of cases) {
    assert.equal(categoryOf(component('One', extra)), category, JSON.stringify(extra));
  }
}

test('a host button or link, or the role button or link, is an action', () => {
  allOf('action', [
    host(['button']),
    host(['a']),
    host(['button', 'a']),
    role('button'),
    role('link'),
  ]);
});

test("a component that draws a field, or has a field's role, is an input", () => {
  const roles = ['checkbox', 'radio', 'switch', 'slider', 'combobox', 'listbox', 'textbox'];
  allOf('input', [
    draws('input'),
    draws('select'),
    draws('textarea'),
    ...[...roles, 'spinbutton'].map((name) => role(name)),
  ]);
});

test('a dialog, alert dialog, menu or tooltip role is an overlay', () => {
  allOf(
    'overlay',
    ['dialog', 'alertdialog', 'menu', 'tooltip'].map((name) => role(name)),
  );
});

test('a navigation, tab list, tab, menu bar or tree role is navigation', () => {
  allOf(
    'navigation',
    ['navigation', 'tablist', 'tab', 'menubar', 'tree'].map((name) => role(name)),
  );
});

test('an alert, a status, a progress bar or a progress host is feedback', () => {
  allOf('feedback', [role('alert'), role('status'), role('progressbar'), host(['progress'])]);
});

test('anything else is display, a drawn button included', () => {
  allOf('display', [
    host(['div']),
    host(['span'], 'img'),
    host(['acme-card'], 'group'),
    draws('button'),
  ]);
});

test('the first category that matches wins', () => {
  assert.equal(categoryOf(component('One', { ...host(['button']), ...draws('input') })), 'action');
  assert.equal(categoryOf(component('One', { ...role('dialog'), ...draws('input') })), 'input');
  assert.equal(categoryOf(component('One', host(['progress'], 'tab'))), 'navigation');
});

test('an entry lists className styling', () => {
  const entry = compiledEntry(handCompiled(), handComponent('Button'), KIT_FOLDER);
  assert.deepEqual(entry, {
    name: 'Button',
    category: 'action',
    description: 'Compiled from `button[acme-button], a[acme-button]` of @acme/ng 3.1.0.',
    import: { from: 'components/Button', name: 'Button' },
    parts: [],
    styling: ['className'],
    props: [
      { name: 'color', type: 'enum', values: ['primary', 'accent'], default: 'primary' },
      { name: 'disabled', type: 'boolean', default: false },
      { name: 'children', type: 'node' },
    ],
    state: [],
    examples: [
      {
        title: 'Primary',
        code: '<Button color="primary">Save</Button>',
        imports: ['Button'],
        original: 'originals/Button.1.html',
      },
      {
        title: 'Accent',
        code: '<Button color="accent">Save</Button>',
        imports: ['Button'],
        original: 'originals/Button.2.html',
      },
    ],
    a11y: [],
    deprecated: false,
    project: {
      package: '@acme/ng',
      name: 'button[acme-button], a[acme-button]',
      styles: ['.kitvas/kits/ng/components/Button.css', '.kitvas/kits/ng/components/Ripple.css'],
      scoped: true,
    },
  });
  assert.doesNotThrow(() => ComponentSchema.parse(entry));
});

test("an entry's state comes from the two-way pairs, and an original is named by its example's place", () => {
  const compiled = handCompiled();
  const checkbox = compiledEntry(compiled, handComponent('Checkbox'), KIT_FOLDER);
  assert.equal(checkbox?.category, 'input');
  assert.deepEqual(checkbox?.state, [{ value: 'checked', onChange: 'onCheckedChange' }]);
  assert.deepEqual(
    checkbox?.examples.map((each) => each.original),
    ['originals/Checkbox.1.html'],
  );
  // An example still waiting for its values has no original, and the next one keeps its number.
  const chip = component('Chip', {
    examples: [
      example('Chip', 'Default', '<Chip>Tag</Chip>', null),
      example(
        'Chip',
        'Small',
        '<Chip size="small">Tag</Chip>',
        '<span class="acme-chip">Tag</span>',
      ),
    ],
  });
  assert.deepEqual(compiledEntry(compiledOf([chip]), chip, KIT_FOLDER)?.examples, [
    { title: 'Default', code: '<Chip>Tag</Chip>', imports: ['Chip'] },
    {
      title: 'Small',
      code: '<Chip size="small">Tag</Chip>',
      imports: ['Chip'],
      original: 'originals/Chip.2.html',
    },
  ]);
});

test('a not-exported component gets no entry', () => {
  assert.equal(compiledEntry(handCompiled(), handComponent('Ripple'), KIT_FOLDER), undefined);
  // An exported class whose name is no kit component name gets none either.
  const internal = component('ɵAcmeInternal');
  assert.equal(compiledEntry(compiledOf([internal]), internal, KIT_FOLDER), undefined);
});

test('a not-compiled component gets no entry', () => {
  assert.equal(compiledEntry(handCompiled(), handComponent('Table'), KIT_FOLDER), undefined);
});

test('project styles are the own sheet and the used ones, once each', () => {
  const select = component('Select', { uses: ['Option', 'Pseudo', 'Ripple', 'Option'] });
  const compiled = compiledOf([
    select,
    component('Option'),
    component('Pseudo', { sheet: null }),
    component('Ripple', { exported: false }),
  ]);
  assert.deepEqual(compiledEntry(compiled, select, KIT_FOLDER)?.project?.styles, [
    '.kitvas/kits/ng/components/Select.css',
    '.kitvas/kits/ng/components/Option.css',
    '.kitvas/kits/ng/components/Ripple.css',
  ]);
  // A component with no sheet of its own is styled by the ones it uses.
  const bare = component('Bare', { sheet: null, uses: ['Option'] });
  assert.deepEqual(
    compiledEntry(compiledOf([bare, component('Option')]), bare, KIT_FOLDER)?.project?.styles,
    ['.kitvas/kits/ng/components/Option.css'],
  );
});

test('project styles add the sheets that style what its originals draw, after the used ones, once each', () => {
  const group = component('Group', { uses: ['Option'], styledBy: ['List', 'Option', 'Mark'] });
  const compiled = compiledOf([
    group,
    component('Option'),
    component('List'),
    component('Mark'),
    component('Panel'),
  ]);
  assert.deepEqual(compiledEntry(compiled, group, KIT_FOLDER)?.project?.styles, [
    '.kitvas/kits/ng/components/Group.css',
    '.kitvas/kits/ng/components/Option.css',
    '.kitvas/kits/ng/components/List.css',
    '.kitvas/kits/ng/components/Mark.css',
  ]);
});

/** The component a kit file belongs to: `Button` for `components/Button.tsx` and `originals/Button.1.html`. */
const ownerOf = (path: string): string | undefined =>
  /^(?:components|originals)\/([^./]+)\./.exec(path)?.[1];

test('a view that does not parse, or that draws one that does not, is left out with the first line of its error', () => {
  const hand = handCompiled();
  // Label draws Ripple, Field draws Label: the chain is followed to its end.
  const compiled = compiledOf(
    [
      ...hand.components,
      component('Label', { exported: false, uses: ['Ripple'] }),
      component('Field', { uses: ['Label'] }),
    ],
    { sheets: hand.sheets, skipped: hand.skipped },
  );
  const error = 'Expected ";" but found "{"\n    at components/Ripple.tsx:3:14\n    at parse';
  const kept = dropFailed(compiled, new Map([['Ripple', error]]));

  const gone = new Set(['Button', 'Ripple', 'Checkbox', 'Label', 'Field']);
  assert.deepEqual(
    kept.components.map((one) => one.name),
    ['Chip', 'Table'],
  );
  assert.deepEqual(kept.failed.map((one) => one.name).sort(), [...gone].sort());
  for (const one of kept.failed) {
    assert.ok(one.why.includes('Expected ";" but found "{"'), one.why);
    assert.ok(!one.why.includes('\n'), one.why);
  }
  // No file of a component left out stays; every other file, the sheets included, is as it was.
  assert.deepEqual(
    kept.files,
    compiled.files.filter((file) => !gone.has(ownerOf(file.path) ?? '')),
  );
  assert.deepEqual(kept.sheets, compiled.sheets);
  assert.deepEqual(kept.skipped, compiled.skipped);
  assert.deepEqual(kept.source, compiled.source);
  for (const one of kept.components) {
    assert.ok(
      one.uses.every((used) => !gone.has(used)),
      `${one.name} draws one left out`,
    );
  }

  // With no view broken, the description stays whole.
  assert.deepEqual(dropFailed(compiled, new Map()), { ...compiled, failed: [] });
});

test("the base tailor's own style entries keep their order, and the compiled sheets follow them", () => {
  assert.deepEqual(
    styleLists(
      {
        files: ['styles/page.css', 'styles/compiled/Old.css', 'styles/fonts.css'],
        styles: [
          'node_modules/@acme/ng/prebuilt-themes/azure.css',
          '.kitvas/kits/ng/styles/compiled/Old.css',
          'src/styles.css',
        ],
      },
      ['styles/compiled/Typography.css', 'styles/compiled/Elevation.css'],
      KIT_FOLDER,
    ),
    {
      files: [
        'styles/page.css',
        'styles/fonts.css',
        'styles/compiled/Typography.css',
        'styles/compiled/Elevation.css',
      ],
      styles: [
        'node_modules/@acme/ng/prebuilt-themes/azure.css',
        'src/styles.css',
        '.kitvas/kits/ng/styles/compiled/Typography.css',
        '.kitvas/kits/ng/styles/compiled/Elevation.css',
      ],
    },
  );
});

const valuesText = (members: Record<string, unknown>): string =>
  JSON.stringify({ Default: members }, null, 2);

test('a values file counts only its fill markers as open', () => {
  assert.deepEqual(valueCounts(valuesText({ _a: fillMarker('_a'), _b: fillMarker('_b') })), {
    members: 2,
    open: 2,
  });
  assert.deepEqual(valueCounts(valuesText({ _a: fillMarker('_a'), _b: false })), {
    members: 2,
    open: 1,
  });
});

test('a member given null, an object or a list is filled, an object with the fill key and another key too', () => {
  assert.deepEqual(valueCounts(valuesText({ _a: null })), { members: 1, open: 0 });
  assert.deepEqual(
    valueCounts(
      valuesText({
        _tracker: { errorState: false },
        _sizes: [10, 50],
        _both: { $fill: 'a value', level: 2 },
      }),
    ),
    { members: 3, open: 0 },
  );
});

test('a member the fresh skeleton names and the file lacks is added as its fill marker', () => {
  const fresh = valuesSkeleton({ Default: ['_a', '_b'], Small: ['_c'] });
  const disk = valuesText({ _a: true });
  const parsed: unknown = JSON.parse(filledFrom(fresh, disk));
  assert.deepEqual(parsed, {
    Default: { _a: true, _b: fillMarker('_b') },
    Small: { _c: fillMarker('_c') },
  });
});

test('a member the file gives null stays null when the fresh skeleton names it', () => {
  const fresh = valuesSkeleton({ Default: ['_a', '_b'] });
  const disk = valuesText({ _a: null, _b: [] });
  const parsed: unknown = JSON.parse(filledFrom(fresh, disk));
  assert.deepEqual(parsed, { Default: { _a: null, _b: [] } });
});

test('a member and an example the fresh skeleton does not name are left out', () => {
  const fresh = valuesSkeleton({ Default: ['_a'] });
  const disk = JSON.stringify({
    Default: { _a: true, _gone: fillMarker('_gone') },
    Old: { _b: 1 },
  });
  const parsed: unknown = JSON.parse(filledFrom(fresh, disk));
  assert.deepEqual(parsed, { Default: { _a: true } });
});
