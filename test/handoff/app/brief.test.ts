import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { createDraft, pickSketch, setLink } from '../../../src/drafts/index.ts';
import { handoffDecisions, writeBrief } from '../../../src/handoff/app/code/brief.ts';
import { splitAddedTokens } from '../../../src/handoff/domain/code/brief.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import { NO_FILES, NOW, TINY, tempDrafts, writeVersionFiles } from '../../helpers/draft/drafts.ts';
import { FIXTURE_KITS } from '../../helpers/kit/kits.ts';
import {
  type Counter,
  D,
  DECISIONS,
  depsFor,
  type Entry,
  failsWith,
  fakeProject,
  HERO,
  HERO_FILE,
  IDS,
  idsFile,
  ORDER,
  ORDER_FILE,
  PROJECT,
  RULES,
  screen,
  TARGET,
  tiny,
  WRITE,
  withKit,
} from './brief-fixtures.ts';

test('a screen draft: sections, components, tokens, shots and the write set', () => {
  const store = screen({});
  const { brief, dir, listed } = writeBrief(depsFor(store, tiny()), {
    slug: 'shop',
    write: { ...WRITE, files: [...WRITE.files] },
    base: '',
  });
  assert.equal(dir, `${D}/handoff/code`);
  assert.equal(listed, true);
  assert.deepEqual(
    [brief.slug, brief.version, brief.kind, brief.kit],
    ['shop', 1, 'screen', 'tiny'],
  );
  assert.equal(brief.draft.layout, `${D}/md/layout.md`);
  assert.deepEqual(brief.draft.sections, [
    {
      id: 'hero',
      tsx: `${D}/${HERO_FILE}`,
      scss: `${D}/src/scss/sections/hero.scss`,
      why: `${D}/why/Hero.json`,
    },
    {
      id: 'order-summary',
      tsx: `${D}/${ORDER_FILE}`,
      scss: `${D}/src/scss/sections/order-summary.scss`,
      why: null,
    },
  ]);
  assert.deepEqual(brief.draft.data, [`${D}/src/json/states.json`]);
  assert.deepEqual(brief.draft.images, [`${D}/src/img/logo.svg`]);
  assert.deepEqual(brief.draft.shots, [
    { state: 'default', width: 1280, path: `${D}/build/shots/default-1280.png` },
    { state: 'default', width: 390, path: `${D}/build/shots/default-390.png` },
  ]);
  assert.deepEqual(brief.write, {
    to: 'src/app',
    scope: 'named',
    files: ['src/components/Button.tsx'],
  });
  assert.equal(brief.target, `${D}/handoff/code/target.json`);
  assert.equal(brief.report, `${D}/handoff/code/fit.json`);
  assert.equal(brief.rules, RULES);
  assert.deepEqual(brief.decisions, ['Write new screens under src/app', 'Scripts: npm run lint']);
});

test('each component and token is listed once, with its uses and where it comes from', () => {
  const { brief } = writeBrief(depsFor(screen({}), tiny()), {
    slug: 'shop',
    write: { to: 'src/app', scope: 'new', files: [] },
    base: '',
  });
  // The entry's own `Hero` is not a component of the draft.
  assert.deepEqual(brief.components, [
    { name: 'Badge', from: '../parts/Badge.tsx', origin: 'draft', project: null, uses: 1 },
    { name: 'Button', from: '@kit', origin: 'kit', project: null, uses: 3 },
    { name: 'Icon', from: '@kit', origin: 'kit', project: null, uses: 1 },
  ]);
  // Ink: the section's SCSS and the part's TSX. Space: the SCSS of both sections and one TSX.
  // `--kit-nothing` is no token of the kit.
  assert.deepEqual(brief.tokens, [
    { var: '--kit-color-ink', path: 'color.ink', css: '#1d2025', project: null, uses: 2 },
    { var: '--kit-space-sm', path: 'space.sm', css: '8px', project: null, uses: 3 },
  ]);
});

test('a token the project added is listed apart, to create, and a draft with none has no such field', () => {
  const used = [
    { var: '--kit-color-ink', path: 'color.ink', css: '#1d2025', project: null, uses: 2 },
    { var: '--kit-space-wide', path: 'space.wide', css: '48px', project: '--wide', uses: 1 },
  ];
  const split = splitAddedTokens(used, ['space.wide']);
  assert.deepEqual(split.tokens, [used[0]]);
  assert.deepEqual(split.added, [
    { var: '--kit-space-wide', path: 'space.wide', css: '48px', uses: 1 },
  ]);
  assert.deepEqual(splitAddedTokens(used, []).added, []);
  // The tiny kit has no additions: no field.
  const { brief } = writeBrief(depsFor(screen({}), tiny()), {
    slug: 'shop',
    write: { to: 'src/app', scope: 'new', files: [] },
    base: '',
  });
  assert.equal('added' in brief, false);
});

test('the brief points at the person own component', () => {
  const workspace = resolve('/work');
  /** `project` is what the kit is made from, `to` the project of `--root`. */
  const projectOf = (
    source: Record<string, unknown>,
    origin: unknown,
    { project = workspace, to, has }: { project?: string; to?: string; has?: string } = {},
  ): unknown => {
    const kits = withKit(
      (json) => {
        json.source = source;
        json.runtime = { entry: 'generated/kit.ts', styles: { files: [] } };
        // The tiny kit's icon component is not among the components below.
        json.icons = undefined;
        json.components = [
          {
            name: 'Button',
            category: 'action',
            description: 'Starts an action.',
            import: {
              from: source.type === 'repo' ? 'src/ui/Button' : 'components/Button',
              name: 'Button',
            },
            props: [{ name: 'children', type: 'node', required: true }],
            ...(origin === undefined ? {} : { project: origin }),
          },
        ];
      },
      { folders: { project, workspace } },
    );
    const deps = depsFor(screen({}), kits);
    const packages = [
      { path: 'package.json', dependencies: has ? { [has]: '1.0.0' } : {}, scripts: {} },
    ];
    const { brief } = writeBrief(
      { ...deps, target: () => ({ ...TARGET, packages }) },
      {
        slug: 'shop',
        write: { to: 'src/app', scope: 'new', files: [] },
        base: '',
        ...(to === undefined ? {} : { root: { path: to, here: workspace } }),
      },
    );
    return brief.components.find((item) => item.name === 'Button')?.project;
  };
  const code = { type: 'code', path: 'src/app', styles: [], urls: [] };
  assert.equal(
    projectOf(code, { files: ['src/app/button/button.component.ts'], name: 'app-button' }),
    'src/app/button/button.component.ts#app-button',
  );
  assert.equal(projectOf(code, { files: ['src/app/button.vue'] }), 'src/app/button.vue');
  assert.equal(projectOf(code, { package: '@acme/ui', name: 'Button' }), '@acme/ui#Button');
  assert.equal(projectOf(code, undefined), null);
  assert.equal(projectOf({ type: 'images' }, undefined), null);

  // The kit's own module is one only in the project the kit is made from.
  const project = resolve('/ds');
  const vue = { files: ['src/app/button.vue'] };
  const outside = { ...code, root: '../ds' };
  assert.equal(projectOf(outside, vue, { project }), null);
  assert.equal(projectOf(outside, vue, { project, to: resolve('/shop') }), null);
  assert.equal(projectOf(outside, vue, { project, to: project }), 'src/app/button.vue');
  // A library's module is one in every project that lists the library.
  const library = { package: '@acme/ui', name: 'Button' };
  const shop = { to: resolve('/shop') };
  assert.equal(projectOf(code, library, shop), null);
  assert.equal(projectOf(code, library, { ...shop, has: '@acme/ui' }), '@acme/ui#Button');
  const repo = { type: 'repo', path: 'src/ui' };
  assert.equal(projectOf(repo, undefined), 'src/ui/Button#Button');
  assert.equal(projectOf(repo, undefined, { to: resolve('/shop') }), null);
});

test('a component that is a project addition says so', () => {
  const kits = withKit(() => {}, {
    additions: {
      schemaVersion: 1,
      components: [
        {
          name: 'StarIcon',
          category: 'display',
          description: 'A star.',
          import: { from: 'components/StarIcon', name: 'StarIcon' },
          props: [{ name: 'label', type: 'string' }],
        },
      ],
    },
  });
  const hero = HERO.replace('import { Button }', 'import { Button, StarIcon }');
  const ids: Entry[] = [...IDS, ['sections/Hero:section/StarIcon', HERO_FILE, 'StarIcon']];
  const { brief } = writeBrief(depsFor(screen({ hero, ids }), kits), {
    slug: 'shop',
    write: { to: 'src/app', scope: 'new', files: [] },
    base: '',
  });
  const star = brief.components.find((component) => component.name === 'StarIcon');
  assert.deepEqual(star, {
    name: 'StarIcon',
    from: '@kit',
    origin: 'addition',
    project: null,
    uses: 1,
  });
});

test('a kit from a package names the project module and the project variable behind each', () => {
  const kits = withKit(
    (json) => {
      json.source = { type: 'npm', package: '@acme/ui', version: '1.0.0' };
      json.runtime = { entry: 'generated/kit.ts', styles: { files: [] } };
      json.tokens = {
        file: 'json/tokens.json',
        format: 'dtcg-2025.10',
        cssVars: { prefix: 'acme', map: 'json/css-vars.json' },
      };
      json.components = [
        {
          name: 'Button',
          category: 'action',
          description: 'Starts an action.',
          import: { from: '@acme/ui', name: 'Button' },
          props: [{ name: 'children', type: 'node', required: true }],
        },
        {
          name: 'Icon',
          category: 'display',
          description: 'Shows an icon.',
          import: { from: '@acme/ui/Icon' },
          props: [{ name: 'name', type: 'string', required: true }],
        },
        {
          name: 'ListItem',
          category: 'display',
          description: 'One row of a list.',
          import: { from: '@acme/ui', name: 'List', member: 'Item' },
          props: [{ name: 'children', type: 'node' }],
        },
      ];
    },
    { json: { 'json/css-vars.json': { 'color.ink': '--acme-ink' } } },
  );
  const hero = HERO.replace('import { Button }', 'import { Button, ListItem }');
  const ids: Entry[] = [...IDS, ['sections/Hero:section/ListItem', HERO_FILE, 'ListItem']];
  const { brief } = writeBrief(depsFor(screen({ hero, ids }), kits), {
    slug: 'shop',
    write: { to: 'src/app', scope: 'new', files: [] },
    base: '',
  });
  const byName = Object.fromEntries(brief.components.map((item) => [item.name, item.project]));
  assert.deepEqual(byName, {
    Badge: null,
    Button: '@acme/ui#Button',
    Icon: '@acme/ui/Icon',
    ListItem: '@acme/ui#List.Item',
  });
  const byVar = Object.fromEntries(brief.tokens.map((item) => [item.var, item.project]));
  assert.deepEqual(byVar, { '--kit-color-ink': '--acme-ink', '--kit-space-sm': null });
  // Every kit component is the project's own: the kit's code is not handed on.
  assert.equal(brief.kitCode, undefined);
});

test('a kit component the project has no module of brings the kit code: entry, styles, every token', () => {
  const { brief } = writeBrief(depsFor(screen({}), tiny()), {
    slug: 'shop',
    write: { to: 'src/app', scope: 'new', files: [] },
    base: '',
  });
  const dir = join(FIXTURE_KITS, 'tiny').replace(/\\/g, '/');
  assert.equal(brief.kitCode?.entry, `${dir}/tsx/index.ts`);
  assert.deepEqual(brief.kitCode?.styles, [`${dir}/scss/index.scss`]);
  // The tokens the draft never names come too: the kit's components use them.
  const css = Object.fromEntries((brief.kitCode?.tokens ?? []).map((one) => [one.var, one.css]));
  assert.equal(css['--kit-color-ink'], '#1d2025');
  assert.equal(css['--kit-font-weight-bold'], '700');
});

test('a version with options hands off the default of each; one without has no options field', () => {
  const input = {
    slug: 'shop',
    write: { to: 'src/app', scope: 'new' as const, files: [] },
    base: '',
  };
  assert.equal('options' in writeBrief(depsFor(screen({}), tiny()), input).brief, false);

  const store = screen({});
  writeVersionFiles(store, 'shop', 1, {
    'src/json/options.json': JSON.stringify({
      schemaVersion: 1,
      options: [
        {
          id: 'columns',
          label: 'Columns',
          default: '3',
          values: [
            { id: '3', label: 'Three' },
            { id: '2', label: 'Two' },
          ],
        },
      ],
    }),
  });
  const { brief } = writeBrief(depsFor(store, tiny()), input);
  assert.deepEqual(brief.options, [{ id: 'columns', default: '3' }]);
});

test('a version whose option theme offers a theme with swaps carries the proposal; one without has none', () => {
  const input = {
    slug: 'shop',
    write: { to: 'src/app', scope: 'new' as const, files: [] },
    base: '',
  };
  const work = resolve('/work');
  const swaps = [
    { color: '#fff', role: 'ground', value: '#101820' },
    { color: '#112233', role: 'text', value: '#eeeeee' },
  ];
  const kits = withKit(() => {}, {
    folders: { project: work, workspace: work },
    theme: {
      tokens: { 'tokens.dusk.json': {} },
      colors: { 'colors.dusk.json': { schemaVersion: 1, swaps } },
    },
  });
  const css =
    '.a{background:#fff}.b{background:#fff}.c{background:#fff}.d{background:#fff}.btn{color:#112233}';
  const deps = {
    ...depsFor(screen({}), kits),
    projectFiles: () => ({
      ...NO_FILES(work),
      readBytes: (file: string) =>
        file.endsWith('/build/css/kit.css') ? new TextEncoder().encode(css) : undefined,
    }),
  };
  const withTheme = (store: ReturnType<typeof screen>) =>
    writeVersionFiles(store, 'shop', 1, {
      'src/json/options.json': JSON.stringify({
        schemaVersion: 1,
        options: [
          {
            id: 'theme',
            label: 'Theme',
            default: 'default',
            values: [
              { id: 'default', label: 'Default' },
              { id: 'dusk', label: 'Dusk' },
            ],
          },
        ],
      }),
    });
  const store = screen({});
  withTheme(store);
  const { brief } = writeBrief({ ...deps, drafts: store }, input);
  assert.deepEqual(brief.proposal, {
    themes: ['dusk'],
    swaps: [
      {
        var: '--kit-swap-ground-ffffff',
        color: '#ffffff',
        role: 'ground',
        values: { dusk: '#101820' },
        selectors: ['.a', '.b', '.c'],
      },
      {
        var: '--kit-swap-text-112233',
        color: '#112233',
        role: 'text',
        values: { dusk: '#eeeeee' },
        selectors: ['.btn'],
      },
    ],
  });
  // The same kit, a draft with no option theme: no proposal.
  assert.equal('proposal' in writeBrief({ ...deps, drafts: screen({}) }, input).brief, false);
});

test('a version with shared values lists each with the files that set and read it', () => {
  const input = {
    slug: 'shop',
    write: { to: 'src/app', scope: 'new' as const, files: [] },
    base: '',
  };
  assert.equal('shared' in writeBrief(depsFor(screen({}), tiny()), input).brief, false);

  const hero = HERO.replace(
    '<Button>Buy</Button>',
    "<Button onClick={() => setShared({ range: '30d' })}>Buy</Button>",
  );
  const store = screen({ hero });
  writeVersionFiles(store, 'shop', 1, {
    [ORDER_FILE]: ORDER.replace('<Icon name="check" />', '<Icon name="check" />{shared.range}'),
    'src/json/shared.json': JSON.stringify({
      schemaVersion: 1,
      values: [
        {
          id: 'range',
          label: 'Range',
          default: '7d',
          values: [
            { id: '7d', label: 'Last 7 days' },
            { id: '30d', label: 'Last 30 days' },
          ],
        },
        { id: 'query', label: 'Search', default: '' },
      ],
    }),
  });
  const { brief } = writeBrief(depsFor(store, tiny()), input);
  assert.deepEqual(brief.shared, [
    {
      id: 'range',
      label: 'Range',
      default: '7d',
      values: [
        { id: '7d', label: 'Last 7 days' },
        { id: '30d', label: 'Last 30 days' },
      ],
      setIn: [`${D}/${HERO_FILE}`],
      readIn: [`${D}/${ORDER_FILE}`],
    },
    { id: 'query', label: 'Search', default: '', values: null, setIn: [], readIn: [] },
  ]);
});

test('a rework draft is a screen with its own kind', () => {
  const { brief } = writeBrief(depsFor(screen({ kind: 'rework' }), tiny()), {
    slug: 'shop',
    write: { to: 'src/app', scope: 'new', files: [] },
    base: '',
  });
  assert.equal(brief.kind, 'rework');
  assert.equal(brief.draft.sections.length, 2);
});

test('a craft draft before a sketch is picked is SKETCH_NOT_PICKED, and nothing is written', () => {
  const { store } = tempDrafts();
  createDraft(store, {
    slug: 'chip',
    title: 'Chip',
    kit: TINY,
    now: NOW,
    kind: 'craft',
    craft: { subject: 'component', name: 'Chip', description: 'A small chip.' },
  });
  assert.throws(
    () =>
      writeBrief(depsFor(store, tiny()), {
        slug: 'chip',
        write: { to: 'src/ui', scope: 'new', files: [] },
        base: '',
      }),
    failsWith('SKETCH_NOT_PICKED'),
  );
  assert.equal(store.exists('chip', 'v1/handoff/code/brief.json'), false);
});

test('a craft draft gives its picked final as the one section', () => {
  const { store } = tempDrafts();
  createDraft(store, {
    slug: 'chip',
    title: 'Chip',
    kit: TINY,
    now: NOW,
    kind: 'craft',
    craft: { subject: 'component', name: 'Chip', description: 'A small chip.' },
  });
  const { version } = pickSketch(store, 'chip', 'A', NOW);
  assert.equal(version, 2);
  writeVersionFiles(store, 'chip', 2, {
    'src/tsx/sketches/A.tsx':
      "import { Button } from '@kit';\nexport const ChipA = () => <Button style={{ color: 'var(--kit-color-ink)' }}>Chip</Button>;",
    'src/tsx/sketches/B.tsx':
      "export const ChipB = () => <i style={{ color: 'var(--kit-color-ink)' }} />;",
    'build/json/ids.json': idsFile([
      ['sketches/A:Button', 'src/tsx/sketches/A.tsx', 'Button'],
      ['index:ChipAExample', 'src/tsx/index.tsx', 'ChipAExample'],
    ]),
  });
  const base = '.kitvas/drafts/chip/v2';
  const paths = [
    `${base}/src/tsx/index.tsx`,
    `${base}/src/tsx/sketches/A.tsx`,
    `${base}/src/tsx/sketches/B.tsx`,
  ];
  const { brief } = writeBrief(depsFor(store, tiny(), { listings: 0 }, paths), {
    slug: 'chip',
    write: { to: 'src/ui', scope: 'new', files: [] },
    base: '',
  });
  assert.equal(brief.kind, 'craft');
  assert.equal(brief.version, 2);
  assert.equal(brief.draft.layout, null);
  assert.deepEqual(brief.draft.sections, [
    { id: 'Chip', tsx: `${base}/src/tsx/sketches/A.tsx`, scss: null, why: null },
  ]);
  assert.deepEqual(brief.components, [
    { name: 'Button', from: '@kit', origin: 'kit', project: null, uses: 1 },
  ]);
  // The unpicked sketch's variable is not counted.
  assert.deepEqual(brief.tokens, [
    { var: '--kit-color-ink', path: 'color.ink', css: '#1d2025', project: null, uses: 1 },
  ]);
});

test('written twice, the listing is taken once unless again is asked for', () => {
  const store = screen({});
  const counter: Counter = { listings: 0 };
  const deps = depsFor(store, tiny(), counter);
  const input = {
    slug: 'shop',
    write: { to: 'src/app', scope: 'new' as const, files: [] },
    base: '',
  };
  const before = (): unknown => store.readJson('shop', 'v1/handoff/code/before.json');

  assert.equal(writeBrief(deps, input).listed, true);
  assert.deepEqual(before(), { schemaVersion: 1, watched: true, files: { f1: '1:a' } });

  assert.equal(writeBrief(deps, input).listed, false);
  assert.equal(counter.listings, 1);
  assert.deepEqual(before(), { schemaVersion: 1, watched: true, files: { f1: '1:a' } });

  assert.equal(writeBrief(deps, { ...input, again: true }).listed, true);
  assert.deepEqual(before(), { schemaVersion: 1, watched: true, files: { f2: '1:a' } });
});

test('the brief, the facts and the listing are written in the version folder', () => {
  const store = screen({});
  const { brief } = writeBrief(depsFor(store, tiny()), {
    slug: 'shop',
    write: { to: 'src/app', scope: 'open', files: [] },
    base: '',
  });
  assert.deepEqual(
    store.readJson('shop', 'v1/handoff/code/brief.json'),
    JSON.parse(JSON.stringify(brief)),
  );
  assert.deepEqual(store.readJson('shop', 'v1/handoff/code/target.json'), TARGET);
  assert.equal(store.exists('shop', 'v1/handoff/code/before.json'), true);
});

test('a path that leaves the project, or is never written, is HANDOFF_OUTSIDE', () => {
  const store = screen({});
  const brief = (write: { to: string; files: string[] }) => () =>
    writeBrief(depsFor(store, tiny()), {
      slug: 'shop',
      write: { ...write, scope: 'named' },
      base: '',
    });
  assert.throws(brief({ to: '../other', files: [] }), failsWith('HANDOFF_OUTSIDE'));
  assert.throws(brief({ to: 'C:/Windows', files: [] }), failsWith('HANDOFF_OUTSIDE'));
  assert.throws(brief({ to: '.git/hooks', files: [] }), failsWith('HANDOFF_OUTSIDE'));
  assert.throws(brief({ to: 'src', files: ['../x.ts'] }), failsWith('HANDOFF_OUTSIDE'));
  assert.throws(brief({ to: 'src', files: ['.env'] }), failsWith('HANDOFF_OUTSIDE'));
  assert.equal(store.exists('shop', 'v1/handoff/code/brief.json'), false);
});

test('a named file that does not exist is HANDOFF_INVALID', () => {
  const store = screen({});
  assert.throws(
    () =>
      writeBrief(depsFor(store, tiny()), {
        slug: 'shop',
        write: { to: 'src', scope: 'named', files: ['src/components/Missing.tsx'] },
        base: '',
      }),
    (error) =>
      error instanceof KitvasError &&
      error.code === 'HANDOFF_INVALID' &&
      error.params.at === 'files',
  );
});

test('a draft that was never built is HANDOFF_BUILD_FAILED; one with no sections is HANDOFF_INVALID', () => {
  const input = { slug: 'shop', write: { to: 'src', scope: 'new' as const, files: [] }, base: '' };
  assert.throws(
    () => writeBrief(depsFor(screen({ built: false }), tiny()), input),
    failsWith('HANDOFF_BUILD_FAILED'),
  );
  const { store } = tempDrafts();
  createDraft(store, { slug: 'shop', title: 'Shop', kit: TINY, now: NOW });
  assert.throws(() => writeBrief(depsFor(store, tiny()), input), failsWith('HANDOFF_INVALID'));
});

test('a Tailwind kit names the version and the prefix of the built version; a kit without Tailwind has none', () => {
  const input = {
    slug: 'shop',
    write: { to: 'src/app', scope: 'new' as const, files: [] },
    base: '',
  };
  assert.equal('tailwind' in writeBrief(depsFor(screen({}), tiny()), input).brief, false);

  const tailwind = withKit((json) => {
    (json.runtime as { styles: Record<string, unknown> }).styles.tailwind = {
      entry: 'src/app/globals.css',
    };
  });
  // Nothing built says nothing of the prefix: with no package installed the major is 4.
  const plain = writeBrief(depsFor(screen({}), tailwind), input).brief;
  assert.deepEqual(plain.tailwind, { version: 4, prefix: '' });

  const store = screen({});
  writeVersionFiles(store, 'shop', 1, {
    'build/json/tailwind.json': JSON.stringify({
      schemaVersion: 2,
      unknown: [],
      theme: { version: 3, prefix: 'tw-', screens: { md: 768 } },
    }),
  });
  const { brief } = writeBrief(depsFor(store, tailwind), input);
  assert.deepEqual(brief.tailwind, { version: 3, prefix: 'tw-' });
});

test('brief --root writes root and absolute draft paths, and target.json keeps the root', () => {
  const store = screen({});
  const here = 'C:/work/home';
  const deps = {
    ...depsFor(store, tiny()),
    files: fakeProject(['src/app/page.tsx']),
    here: fakeProject(PROJECT),
  };
  const write = { to: 'src/app', scope: 'open', files: [] } as const;
  const { brief } = writeBrief(deps, {
    slug: 'shop',
    write: { ...write, files: [] },
    base: '',
    root: { path: 'C:/work/new site', here },
    fresh: 'Astro landing',
  });
  assert.equal(brief.root, 'C:/work/new site');
  assert.deepEqual(brief.project, { fresh: true, stack: 'Astro landing' });
  assert.equal(brief.draft.layout, `${here}/${D}/md/layout.md`);
  assert.equal(brief.draft.sections[0]?.tsx, `${here}/${D}/${HERO_FILE}`);
  assert.equal(brief.draft.sections[1]?.why, null);
  assert.equal(brief.draft.images[0], `${here}/${D}/src/img/logo.svg`);
  assert.equal(brief.target, `${here}/${D}/handoff/code/target.json`);
  assert.equal(brief.report, `${here}/${D}/handoff/code/fit.json`);
  const written = JSON.parse(store.readText('shop', 'v1/handoff/code/target.json') ?? '{}');
  assert.equal((written as { projectRoot?: string }).projectRoot, 'C:/work/new site');
  assert.ok(Array.isArray((written as { root?: unknown }).root), 'the names at the top stay');
});

test('without root a brief has no root and no project key, and a decisions line is carried', () => {
  const store = screen({});
  const deps = {
    ...depsFor(store, tiny()),
    decisions: () =>
      DECISIONS.replace(
        '- Scripts: npm run lint',
        '- Scripts: npm run lint\n- Code hand-offs of shop go to ../site, a new Astro project.',
      ),
  };
  const { brief } = writeBrief(deps, {
    slug: 'shop',
    write: { to: 'src/app', scope: 'new', files: [] },
    base: '',
  });
  assert.equal('root' in brief, false);
  assert.equal('project' in brief, false);
  assert.equal(brief.draft.layout, `${D}/md/layout.md`);
  assert.ok(brief.decisions.includes('Code hand-offs of shop go to ../site, a new Astro project.'));
  const target = JSON.parse(store.readText('shop', 'v1/handoff/code/target.json') ?? '{}');
  assert.equal((target as { projectRoot?: string }).projectRoot, undefined);
});

test('the board beside the page stays out of the brief: it hands off the page only', () => {
  const store = screen({});
  writeVersionFiles(store, 'shop', 1, {
    'board/things.json':
      '{"schemaVersion":1,"things":[{"name":"Quote","x":0,"y":0,"box":320,"card":1280}]}\n',
    'src/tsx/board/Quote.tsx':
      'export function Quote() {\n  return <div className="quote" />;\n}\n',
    'src/scss/board/quote.scss': '.quote {\n  display: block;\n}\n',
  });
  const { brief } = writeBrief(depsFor(store, tiny()), {
    slug: 'shop',
    write: { to: 'src/app', scope: 'new', files: [] },
    base: '',
  });
  assert.equal(JSON.stringify(brief).includes('board'), false);
});

test('a flow gives the brief the addresses of its screens and what the draft leads to', () => {
  const links = "const links = [{ href: '/orders/12' }, { href: '/nowhere' }];";
  const store = screen({ hero: `${HERO}\n${links}` });
  createDraft(store, { slug: 'cart', title: 'Cart', kit: TINY, now: NOW });
  setLink(store, 'shop', 'sections/Hero:section/Button', { draft: 'cart' }, NOW);
  const flow = {
    id: 'buy',
    name: 'Buy',
    start: { draft: 'shop' },
    routes: [
      { path: '/', to: { draft: 'shop' } },
      { path: '/orders/:id', to: { draft: 'cart' } },
    ],
  };
  const deps = depsFor(store, tiny());
  const { brief } = writeBrief(
    { ...deps, flows: () => ({ schemaVersion: 1, flows: [flow] }) },
    { slug: 'shop', write: { to: 'src/app', scope: 'new', files: [] }, base: '' },
  );
  assert.deepEqual(brief.flows, [
    {
      id: 'buy',
      name: 'Buy',
      screens: [
        { draft: 'shop', title: 'Shop', paths: ['/'], start: true, current: true },
        { draft: 'cart', title: 'Cart', paths: ['/orders/:id'], start: false, current: false },
      ],
      leads: [
        { by: 'link', at: 'sections/Hero:section/Button', to: 'cart', path: '/orders/:id' },
        { by: 'address', at: '/orders/12', to: 'cart', path: '/orders/:id' },
      ],
      missing: ['/nowhere'],
    },
  ]);
});

test('a draft that no flow holds has no flows in its brief', () => {
  const store = screen({});
  createDraft(store, { slug: 'cart', title: 'Cart', kit: TINY, now: NOW });
  const other = { id: 'buy', name: 'Buy', start: { draft: 'cart' }, routes: [] };
  const { brief } = writeBrief(
    { ...depsFor(store, tiny()), flows: () => ({ schemaVersion: 1, flows: [other] }) },
    { slug: 'shop', write: { to: 'src/app', scope: 'new', files: [] }, base: '' },
  );
  assert.equal('flows' in brief, false);
});

test('the decisions are the bullets under Handoff, without their dates', () => {
  assert.deepEqual(handoffDecisions(DECISIONS), [
    'Write new screens under src/app',
    'Scripts: npm run lint',
  ]);
  assert.deepEqual(handoffDecisions(undefined), []);
  assert.deepEqual(handoffDecisions('# Project decisions\n\n## Kits\n- One (2026-11-01)\n'), []);
  assert.deepEqual(
    handoffDecisions('## Handoff\r\n- Keep it small (2026-11-25)\r\n\r\n# Other\r\n- no\r\n'),
    ['Keep it small'],
  );
});
