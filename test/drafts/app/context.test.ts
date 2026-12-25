import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  pickTailwindFacts,
  saveSectionContext,
  sectionContext,
  tailwindFacts,
} from '../../../src/drafts/index.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import { loadKit } from '../../../src/kit/index.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import { GOOD_LAYOUT, NO_FILES, shopDraft } from '../../helpers/draft/drafts.ts';
import { copyKit, FIXTURE_KITS, tinyKitJson } from '../../helpers/kit/kits.ts';

const kits = createFolderKitStore(FIXTURE_KITS);

test('gives one section everything it needs and nothing else', () => {
  const { store, root } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  const context = sectionContext(store, kits, 'shop', 'order-summary', NO_FILES);
  assert.deepEqual(context.draft, { slug: 'shop', title: 'Shop', version: 1 });
  assert.deepEqual(context.section, {
    id: 'order-summary',
    component: 'OrderSummary',
    purpose: 'List what the user pays for.',
    components: ['Button', 'Icon'],
    details: '',
  });
  assert.deepEqual(context.outline, [
    { id: 'hero', purpose: 'Say what the shop sells.' },
    { id: 'order-summary', purpose: 'List what the user pays for.' },
  ]);
  assert.match(context.brief, /^# Brief: Shop\n/);
  assert.equal(context.states.default, 'filled');
  assert.deepEqual(context.options, []);
  assert.equal(context.kit.id, 'tiny');
  assert.deepEqual(
    context.kit.components.map((component) => component.name),
    ['Button', 'Icon'],
  );
  assert.deepEqual(context.kit.references, []);
  assert.equal(context.shared, '');
  assert.deepEqual(context.kit.icons, ['check', 'close']);
  assert.equal(context.kit.iconPackage, null);
  assert.equal(context.styling, 'sheets');
  assert.equal('classes' in context, false);
  const src = join(root, 'shop', 'v1', 'src');
  assert.deepEqual(context.files, {
    tsx: join(src, 'tsx', 'sections', 'OrderSummary.tsx'),
    scss: join(src, 'scss', 'sections', 'order-summary.scss'),
  });
});

test('the text under a purpose is in its section context and not in the outline', () => {
  const { store } = shopDraft();
  store.writeText(
    'shop',
    'v1/md/layout.md',
    [
      '# Layout: Shop',
      '## hero',
      'Purpose: Say what the shop sells.',
      '- the headline is the largest text',
      'Components: Button',
      '## order-summary',
      'Purpose: List what the user pays for.',
      'Components: Button',
    ].join('\n'),
  );
  const hero = sectionContext(store, kits, 'shop', 'hero', NO_FILES);
  assert.equal(hero.section.details, '- the headline is the largest text');
  assert.equal(JSON.stringify(hero.outline).includes('largest'), false);
  assert.equal(sectionContext(store, kits, 'shop', 'order-summary', NO_FILES).section.details, '');
});

test('the options of the version are in the context', () => {
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  const options = [
    {
      id: 'columns',
      label: 'Columns',
      default: '3',
      values: [
        { id: '3', label: 'Three' },
        { id: '2', label: 'Two' },
      ],
    },
  ];
  store.writeText(
    'shop',
    'v1/src/json/options.json',
    JSON.stringify({ schemaVersion: 1, options }),
  );
  assert.deepEqual(sectionContext(store, kits, 'shop', 'hero', NO_FILES).options, options);
});

test('the shared values of the version are in the context, and none read as an empty list', () => {
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  assert.deepEqual(sectionContext(store, kits, 'shop', 'hero', NO_FILES).sharedValues, []);
  store.writeText(
    'shop',
    'v1/src/json/shared.json',
    JSON.stringify({ schemaVersion: 1, values: [{ id: 'query', label: 'Search' }] }),
  );
  assert.deepEqual(sectionContext(store, kits, 'shop', 'hero', NO_FILES).sharedValues, [
    { id: 'query', label: 'Search', default: '', values: null },
  ]);
});

test('the scenes are in the context of the section the file names, and of no other', () => {
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  assert.deepEqual(sectionContext(store, kits, 'shop', 'hero', NO_FILES).scenes, []);
  const scenes = [{ id: 'oven', label: 'The oven', at: 0, wait: 3 }];
  store.writeText(
    'shop',
    'v1/src/json/scenes.json',
    JSON.stringify({ schemaVersion: 1, section: 'hero', scenes }),
  );
  assert.deepEqual(sectionContext(store, kits, 'shop', 'hero', NO_FILES).scenes, scenes);
  assert.deepEqual(sectionContext(store, kits, 'shop', 'order-summary', NO_FILES).scenes, []);
});

// Each was an object of four fields before: a kit may have hundreds, and every maker reads them all.
test('tokens come by the group of their path, a name with the value CSS reads', () => {
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  const { tokens } = sectionContext(store, kits, 'shop', 'hero', NO_FILES).kit;
  assert.deepEqual(Object.keys(tokens), ['color', 'space', 'font', 'motion']);
  assert.equal(tokens.color?.['--kit-color-ink'], '#1d2025');
  assert.equal(tokens.color?.['--kit-color-accent'], '#1d2025');
  assert.equal(tokens.color?.['--kit-color-veil'], 'rgb(0 0 0 / 0.5)');
  assert.equal(tokens.space?.['--kit-space-sm'], '8px');
  // A zero keeps its unit: `calc()` refuses a bare 0 beside a length.
  assert.equal(tokens.space?.['--kit-space-none'], '0px');
  assert.equal(tokens.font?.['--kit-font-body'], 'Inter, "Segoe UI", sans-serif');
  assert.equal(tokens.font?.['--kit-font-weight-bold'], '700');
  assert.equal(tokens.motion?.['--kit-motion-fast'], '120ms');
});

test('a kit whose icons come from a package names that package to the maker', () => {
  const root = copyKit('tiny');
  const kit = tinyKitJson();
  kit.icons = {
    source: 'package',
    package: 'lucide-react',
    pattern: 'named-import',
    importPath: 'lucide-react',
    searchable: true,
  };
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(kit, null, 2));
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  const context = sectionContext(store, createFolderKitStore(root), 'shop', 'hero', NO_FILES);
  assert.deepEqual(context.kit.icons, []);
  assert.equal(context.kit.iconPackage, 'lucide-react');
});

test('the context lists helpers and style props once, never per component', () => {
  const root = copyKit('tiny');
  const kit = tinyKitJson() as Record<string, unknown> & {
    components: Record<string, unknown>[];
  };
  kit.helpers = [
    {
      name: 'notify',
      import: { from: 'tiny-helpers', name: 'notify' },
      kind: 'function',
      description: 'Shows a short message.',
    },
  ];
  kit.styleProps = ['mt', 'px'];
  for (const component of kit.components) component.styling = ['className', 'styleProps'];
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(kit, null, 2));
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  const context = sectionContext(store, createFolderKitStore(root), 'shop', 'hero', NO_FILES);
  assert.deepEqual(context.kit.helpers, [
    { name: 'notify', kind: 'function', description: 'Shows a short message.' },
  ]);
  assert.deepEqual(context.kit.styleProps, ['mt', 'px']);
  for (const component of context.kit.components) {
    assert.equal(JSON.stringify(component).includes('"mt"'), false);
  }
});

// Listed before: a maker read it and could write it.
test('a deprecated prop is not offered', () => {
  const root = copyKit('tiny');
  const kit = tinyKitJson() as { components: { name: string; props: unknown[] }[] };
  for (const component of kit.components) {
    component.props = [
      { name: 'label', type: 'string' },
      { name: 'oldOpen', type: 'boolean', deprecated: true },
    ];
  }
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(kit, null, 2));
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  const context = sectionContext(store, createFolderKitStore(root), 'shop', 'hero', NO_FILES);
  assert.doesNotMatch(JSON.stringify(context.kit.components), /oldOpen/);
  assert.match(JSON.stringify(context.kit.components), /label/);
});

test('a prop several components have word for word is listed once', () => {
  const root = copyKit('tiny');
  const kit = tinyKitJson() as { components: { name: string; props: unknown[] }[] };
  const tone = { name: 'tone', type: 'string', description: 'The colour of the whole.' };
  const [first = '', second = ''] = kit.components.map(({ name }) => name);
  kit.components.forEach((component, at) => {
    const own = { name: 'label', type: 'string', description: `Said by ${component.name}.` };
    component.props = [own, tone, ...(at === 0 ? [] : [{ ...tone, name: 'size' }])];
  });
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(kit, null, 2));
  const { store } = shopDraft();
  const layout = GOOD_LAYOUT.replace(/^(Components|components):.*$/m, `$1: ${first}, ${second}`);
  store.writeText('shop', 'v1/md/layout.md', layout);
  const context = sectionContext(store, createFolderKitStore(root), 'shop', 'hero', NO_FILES);
  const listed = context.kit.components.map(({ name, props, sameProps }) => [
    name,
    props.map((prop) => prop.name),
    sameProps,
  ]);
  assert.deepEqual(listed, [
    [first, ['label', 'tone'], undefined],
    [second, ['label', 'size'], { [first]: ['tone'] }],
  ]);
});

test('a kit with no helpers and no style props gives empty lists', () => {
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  const context = sectionContext(store, kits, 'shop', 'hero', NO_FILES);
  assert.deepEqual(context.kit.helpers, []);
  assert.deepEqual(context.kit.styleProps, []);
});

test('references list only the images of the section components that exist', () => {
  const root = copyKit('tiny');
  const kit = tinyKitJson() as { components: { examples?: Record<string, unknown>[] }[] };
  const [button, icon] = kit.components;
  assert.ok(button?.examples?.[0] && icon);
  button.examples[0].reference = 'source/refs/Button.1.png';
  button.examples.push({
    title: 'Plain',
    code: '<Button variant="plain">Skip</Button>',
    imports: ['Button'],
    reference: 'source/refs/Button.2.png',
  });
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(kit, null, 2));
  mkdirSync(join(root, 'tiny', 'source', 'refs'), { recursive: true });
  writeFileSync(join(root, 'tiny', 'source', 'refs', 'Button.1.png'), 'png');
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  const previews = new Map([
    ['Button', '/p/previews/Button.png'],
    ['Icon', '/p/previews/Icon.png'],
  ]);
  const own = createFolderKitStore(root);
  const context = sectionContext(store, own, 'shop', 'order-summary', NO_FILES, { previews });
  assert.deepEqual(context.kit.references, [
    {
      component: 'Button',
      example: 'Solid',
      path: join(root, 'tiny', 'source', 'refs', 'Button.1.png'),
    },
  ]);
  // A preview stands in only for a component that has no reference image.
  assert.deepEqual(
    context.kit.components.map(({ name, preview }) => [name, preview]),
    [
      ['Button', undefined],
      ['Icon', '/p/previews/Icon.png'],
    ],
  );
});

test('the original is in the context only when one is given, and saving keeps it', () => {
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  assert.equal('original' in sectionContext(store, kits, 'shop', 'hero', NO_FILES), false);
  const original = {
    shots: ['/p/before/shots/1280.png'],
    parts: ['/p/before/shots/parts/1280.part01.png'],
    pictures: [
      {
        file: 'a.png',
        near: 'Our mugs',
        natural: [800, 400] as [number, number],
        drawn: [400, 200] as [number, number],
      },
    ],
  };
  const context = sectionContext(store, kits, 'shop', 'hero', NO_FILES, { original });
  assert.deepEqual(context.original, original);
  saveSectionContext(store, kits, 'shop', 'hero', NO_FILES, { original });
  assert.deepEqual(store.readJson('shop', 'v1/build/context/hero.json'), context);
});

test('the patterns of the project are in every context, and a project with none has no list', () => {
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  const patterns = [
    {
      name: 'card',
      kind: 'repeated' as const,
      picture: '/p/patterns/card.png',
      measures: { size: [300, 246] },
    },
  ];
  for (const section of ['hero', 'order-summary']) {
    const context = sectionContext(store, kits, 'shop', section, NO_FILES, { patterns });
    assert.deepEqual(context.patterns, patterns);
  }
  const none = sectionContext(store, kits, 'shop', 'hero', NO_FILES, { patterns: [] });
  assert.equal('patterns' in none, false);
});

test('the shared block of the layout is passed on as written', () => {
  const { store } = shopDraft();
  store.writeText(
    'shop',
    'v1/md/layout.md',
    `${GOOD_LAYOUT}\n## shared\n<!-- note -->\nPage width: 1200px.\n\n  Hero owns the cart state.\n`,
  );
  const context = sectionContext(store, kits, 'shop', 'hero', NO_FILES);
  assert.equal(context.shared, 'Page width: 1200px.\n\n  Hero owns the cart state.');
  assert.deepEqual(
    context.outline.map((entry) => entry.id),
    ['hero', 'order-summary'],
  );
});

test('saving writes the context file of the version and answers its path', () => {
  const { store, root } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  const saved = saveSectionContext(store, kits, 'shop', 'hero', NO_FILES);
  const path = join(root, 'shop', 'v1', 'build', 'context', 'hero.json');
  assert.deepEqual(saved, { section: 'hero', path });
  const written: unknown = JSON.parse(readFileSync(path, 'utf8'));
  assert.deepEqual(written, sectionContext(store, kits, 'shop', 'hero', NO_FILES));
  assert.throws(
    () => saveSectionContext(store, kits, 'shop', 'footer', NO_FILES),
    (error: unknown) => error instanceof KitvasError && error.code === 'SECTION_NOT_FOUND',
  );
});

test('a section lists only its own kit components', () => {
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  const context = sectionContext(store, kits, 'shop', 'hero', NO_FILES);
  assert.deepEqual(
    context.kit.components.map((component) => component.name),
    ['Button'],
  );
});

test('a kit component the shared part names in backticks joins the entries, not the section line', () => {
  const { store } = shopDraft();
  store.writeText(
    'shop',
    'v1/md/layout.md',
    `${GOOD_LAYOUT}\n## shared\nShow each section on an \`Icon\`-led row.\n`,
  );
  const context = sectionContext(store, kits, 'shop', 'hero', NO_FILES);
  assert.deepEqual(
    context.kit.components.map((component) => component.name),
    ['Button', 'Icon'],
  );
  assert.deepEqual(context.section.components, ['Button']);
});

test('a Tailwind kit says so and names the theme variables its tokens map onto', () => {
  const root = copyKit('tiny');
  const kit = tinyKitJson() as {
    runtime: { styles: Record<string, unknown> };
    tokens: Record<string, unknown>;
  };
  kit.runtime.styles.tailwind = { entry: 'src/app/globals.css' };
  kit.tokens.cssVars = { prefix: 'kit', map: 'json/css-var-map.json' };
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(kit, null, 2));
  // Two tokens on one variable give it once.
  writeFileSync(
    join(root, 'tiny', 'json', 'css-var-map.json'),
    JSON.stringify({
      'color.ink': '--color-ink',
      'space.sm': '--spacing',
      'color.accent': '--color-ink',
    }),
  );
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  const context = sectionContext(store, createFolderKitStore(root), 'shop', 'hero', NO_FILES);
  assert.equal(context.styling, 'tailwind');
  assert.deepEqual(context.classes, ['--color-ink', '--spacing']);
  // Nothing built and no package: version 4, no prefix.
  assert.deepEqual(context.tailwind, { version: 4, prefix: '' });
  assert.deepEqual(Object.keys(context).slice(-4), ['styling', 'tailwind', 'classes', 'files']);

  // A built version says its own version and prefix; a theme path is listed as its dot path.
  writeFileSync(
    join(root, 'tiny', 'json', 'css-var-map.json'),
    JSON.stringify({ 'color.ink': 'theme(colors.primary)', 'space.sm': '--spacing' }),
  );
  store.writeText(
    'shop',
    'v1/build/json/tailwind.json',
    JSON.stringify({
      schemaVersion: 2,
      unknown: [],
      theme: { version: 3, prefix: 'tw-', screens: {}, aliases: {} },
    }),
  );
  const built = sectionContext(store, createFolderKitStore(root), 'shop', 'hero', NO_FILES);
  assert.deepEqual(built.tailwind, { version: 3, prefix: 'tw-' });
  assert.deepEqual(built.classes, ['colors.primary', '--spacing']);
});

test('the catalog build is read from the workspace, the installed version from the project of the kit', () => {
  const { store } = shopDraft();
  const project = join('/', 'ds');
  const workspace = join('/', 'work');
  const loaded = { ...loadKit(kits, 'tiny'), project, workspace };
  const asked: string[] = [];
  const files = (folder: string) => ({
    readBytes: (file: string) => {
      asked.push(file);
      if (folder !== workspace) return undefined;
      return new TextEncoder().encode(
        JSON.stringify({
          schemaVersion: 2,
          unknown: [],
          theme: { version: 4, prefix: 'tw:', screens: {}, aliases: {} },
        }),
      );
    },
    packageVersion: () => '3.4.1',
  });
  assert.deepEqual(tailwindFacts(files, store, 'shop', 'v1', loaded), {
    version: 4,
    prefix: 'tw:',
  });
  assert.deepEqual(asked, ['.kitvas/cache/catalog/tiny/build/json/tailwind.json']);
  // The catalog says nothing: the installed package does.
  const bare = (folder: string) => ({
    readBytes: () => undefined,
    packageVersion: () => (folder === project ? '3.4.1' : '4.3.5'),
  });
  assert.deepEqual(tailwindFacts(bare, store, 'shop', 'v1', loaded), { version: 3, prefix: '' });
});

test('the Tailwind facts come from the version, else the catalog, else the installed major', () => {
  const file = (version: 3 | 4, prefix: string) => ({
    schemaVersion: 2 as const,
    unknown: [],
    theme: { version, prefix, screens: {}, aliases: {} },
  });
  assert.deepEqual(
    pickTailwindFacts({ version: file(3, 'tw-'), catalog: file(4, 'tw:'), installed: '4.1.0' }),
    { version: 3, prefix: 'tw-' },
  );
  assert.deepEqual(
    pickTailwindFacts({ version: undefined, catalog: file(4, 'tw:'), installed: '3.4.1' }),
    { version: 4, prefix: 'tw:' },
  );
  assert.deepEqual(
    pickTailwindFacts({ version: undefined, catalog: undefined, installed: '3.4.17' }),
    { version: 3, prefix: '' },
  );
  assert.deepEqual(
    pickTailwindFacts({ version: undefined, catalog: undefined, installed: undefined }),
    { version: 4, prefix: '' },
  );
});

test('an unknown section or a layout with problems is an error', () => {
  const { store } = shopDraft();
  assert.throws(
    () => sectionContext(store, kits, 'shop', 'hero', NO_FILES),
    (error: unknown) =>
      error instanceof KitvasError &&
      error.code === 'DRAFT_INVALID' &&
      error.params.detail === 'layout',
  );
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  assert.throws(
    () => sectionContext(store, kits, 'shop', 'footer', NO_FILES),
    (error: unknown) =>
      error instanceof KitvasError &&
      error.code === 'SECTION_NOT_FOUND' &&
      error.params.section === 'footer',
  );
});
