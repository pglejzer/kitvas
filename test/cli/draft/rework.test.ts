import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import {
  type InventoryItem,
  type PageModule,
  type PictureFetch,
  type ProtectedItem,
  type Survey,
  type SurveyReport,
  savePattern,
  savePictures,
  startRework,
  type WidthsReport,
  type WidthWalk,
} from '../../../src/checks/index.ts';
import type { Browser } from '../../../src/checks/ports/browser.ts';
import { createDraftCommand, createReworkCommand, runCli } from '../../../src/cli/index.ts';
import { createFsDraftStore } from '../../../src/drafts/adapters/fs-draft-store.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import { initWorkspace, PLUGIN_ROOT, workspaceDir } from '../../../src/shared/index.ts';
import { node, page, text } from '../../checks/rules/facts.ts';
import { fakeBrowser, t } from '../../helpers/draft/checks.ts';
import { NOW } from '../../helpers/draft/drafts.ts';
import { CARD_MODULE } from '../../helpers/draft/module.ts';
import { BAR_WIDTH } from '../../helpers/draft/widths.ts';
import { FIXTURE_KITS } from '../../helpers/kit/kits.ts';
import { tempDir } from '../../helpers/tmp.ts';

const PAGE = 'https://example.com/pricing';
const PICTURE = 'https://example.com/media/Hero-Plans.png';
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

const inventoryAt = (width: number): InventoryItem[] =>
  (
    [
      { kind: 'brand', text: 'Acme' },
      { kind: 'link', text: 'Docs', href: '/docs' },
      { kind: 'heading', text: 'Pricing', level: 1 },
      { kind: 'action', text: width === 1280 ? 'Start free trial' : 'Try it' },
      { kind: 'price', text: '$49' },
      { kind: 'field', text: 'Work email' },
    ] as const
  ).map((item) => ({ ...item, width, read: 'measured' as const }));

const actionNode = (name: string, kind: 'button' | 'link') =>
  node({
    tag: kind === 'link' ? 'a' : 'button',
    action: {
      kind,
      name,
      text: name,
      href: kind === 'link' ? '/docs' : null,
      submit: false,
      disabled: false,
      menu: false,
      lines: 1,
    },
  });

const fieldNode = (label: string) =>
  node({
    tag: 'input',
    field: {
      control: 'input',
      type: 'text',
      name: 'email',
      value: '',
      placeholder: '',
      required: false,
      invalid: false,
      autocomplete: '',
      label: 'visible',
      labelText: label,
      labelBox: null,
      described: [],
      group: -1,
      groupName: '',
      form: -1,
      mark: null,
      unreachable: false,
      inRow: false,
      groupLabelBox: null,
    },
  });

/** What `inventoryAt` lists, on the page: its brand, link, action, price and field. */
const shownAt = (width: number) => [
  node({ tag: 'img', image: { natural: [40, 40], sized: true, alt: 'Acme', vector: false } }),
  actionNode('Docs', 'link'),
  actionNode(width === 1280 ? 'Start free trial' : 'Try it', 'button'),
  node({ tag: 'p', text: text('Only $49') }),
  fieldNode('Work email'),
];

/** One module with its picture in the folder asked for; none when the survey asks for none. */
function modulesOf(folder: string | undefined): PageModule[] {
  if (folder === undefined) return [];
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, `${CARD_MODULE.id}.png`), PNG);
  return [CARD_MODULE];
}

/** A live page with one paragraph of template copy, its shot written as the adapter does. */
const surveyedWith =
  (shown: (width: number) => ReturnType<typeof node>[]) =>
  (input: Survey): SurveyReport => {
    mkdirSync(dirname(input.shot), { recursive: true });
    writeFileSync(input.shot, PNG);
    return {
      state: 'surveyed',
      facts: page([node({ tag: 'p', text: text('Lorem ipsum dolor') }), ...shown(input.width)], {
        viewport: [input.width, input.height],
        scrollWidth: input.width,
      }),
      inventory: inventoryAt(input.width),
      pictures: [
        {
          src: PICTURE,
          natural: [800, 600],
          drawn: [input.width === 1280 ? 600 : 300, 200],
          alt: 'Plans',
          near: 'Pricing',
          widths: [input.width],
        },
      ],
      counts: { spacing: [], radii: [], shadows: [], sizes: [] },
      modules: modulesOf(input.modules),
      look: { colours: [], families: [], roles: [], motion: [] },
      viewportMeta: true,
    };
  };

const surveyed = surveyedWith(shownAt);

type NewData = {
  view: string;
  draft: { slug: string; kind: string; rework: { source: string } };
  path: string;
  before: {
    measured: boolean;
    problems: number;
    inventory: number;
    pictures: number;
    modules: number;
    widths?: number[];
  };
};

/** Without `widths` the session cannot walk a page through the widths. */
function harness(
  survey: (input: Survey) => SurveyReport = surveyed,
  widths?: (input: WidthWalk) => WidthsReport,
) {
  const out: string[] = [];
  const err: string[] = [];
  const io = {
    out: (line: string) => out.push(line),
    err: (line: string) => err.push(line),
    cwd: tempDir(),
    home: tempDir(),
    localesDir: join(PLUGIN_ROOT, 'locales'),
  };
  initWorkspace(io.cwd);
  writeFileSync(join(io.cwd, '.kitvas', 'decisions.md'), '---\nkit: tiny\n---\n');
  const deps = {
    draftsAt: (cwd: string) => createFsDraftStore(join(workspaceDir(cwd), 'drafts')),
    kits: createFolderKitStore(FIXTURE_KITS),
  };
  const fake = fakeBrowser(undefined, survey);
  /** The fake browser's session, which also answers each wanted picture with a PNG. */
  const fetches: PictureFetch[] = [];
  const browser: Browser = {
    open: async () => ({
      ...(await fake.browser.open()),
      ...(widths === undefined ? {} : { widths: async (input: WidthWalk) => widths(input) }),
      fetchPictures: async (input) => {
        fetches.push(input);
        return {
          state: 'fetched',
          pictures: input.wanted.map((src) => ({ src, bytes: PNG })),
        };
      },
    }),
  };
  const writeFile = (path: string, bytes: Uint8Array) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
  };
  const readFile = (path: string): Uint8Array | undefined => {
    try {
      return readFileSync(path);
    } catch {
      return undefined;
    }
  };
  const commands = [
    createDraftCommand(deps),
    createReworkCommand({
      ...deps,
      start: (project, input, translate) =>
        startRework(
          {
            drafts: deps.draftsAt(project),
            kits: deps.kits,
            browser,
            lookup: () => Promise.resolve(['93.184.216.34']),
            readFile,
            writeFile,
            remove: (path) => rmSync(path, { recursive: true, force: true }),
            now: () => NOW,
            t: translate,
          },
          input,
        ),
      images: (project, input, translate) =>
        savePictures(
          {
            drafts: deps.draftsAt(project),
            browser,
            lookup: () => Promise.resolve(['93.184.216.34']),
            writeFile,
            t: translate,
          },
          input,
        ),
      pattern: (input, translate) =>
        savePattern(
          { drafts: deps.draftsAt(input.project), readFile, writeFile, t: translate },
          input,
        ),
    }),
  ];
  const run = (...argv: string[]) => runCli(argv, commands, io);
  const data = <T>(): T => (JSON.parse(out.at(-1) ?? '') as { data: T }).data;
  const error = (): { code: string; message: string } =>
    (JSON.parse(err.at(-1) ?? '') as { error: { code: string; message: string } }).error;
  const draftDir = (slug: string) => join(io.cwd, '.kitvas', 'drafts', slug);
  /** A file in the project folder, named as the person would pass it. */
  const file = (name: string, bytes: Uint8Array | string): string => {
    writeFileSync(join(io.cwd, name), bytes);
    return name;
  };
  return { out, err, io, run, data, error, draftDir, file, fake, fetches };
}

test('rework new --url captures the page and propose lists what it must keep', async () => {
  const h = harness();
  assert.equal(
    await h.run('rework', 'new', 'pricing', '--url', PAGE, '--json'),
    0,
    h.err.join('\n'),
  );
  const created = h.data<NewData>();
  assert.equal(created.view, 'new');
  assert.equal(created.draft.kind, 'rework');
  assert.deepEqual(created.draft.rework, { source: 'url' });
  assert.equal(created.path, h.draftDir('pricing'));
  assert.equal(created.before.measured, true);
  assert.equal(created.before.inventory, 12);
  assert.ok(created.before.problems >= 2);
  const before = join(h.draftDir('pricing'), 'before');
  for (const name of ['source.json', 'inventory.json', 'problems.json', 'shots/390.png']) {
    assert.ok(existsSync(join(before, name)), name);
  }
  const problems = JSON.parse(readFileSync(join(before, 'problems.json'), 'utf8')) as {
    counts: Record<string, number>;
  };
  assert.equal(problems.counts['ux/placeholder-text'], 2);

  assert.equal(await h.run('rework', 'propose', 'pricing', '--json'), 0);
  // "Start free trial" is on the page at 1280 only, and "Try it" at 390 does not stand for it.
  assert.deepEqual(h.data<{ view: string; slug: string; items: ProtectedItem[] }>(), {
    view: 'propose',
    slug: 'pricing',
    items: [
      { id: 'brand', kind: 'brand', find: 'Acme' },
      { id: 'cta', kind: 'action', find: 'Start free trial', widths: [1280] },
      { id: 'price-1', kind: 'price', find: '$49' },
      { id: 'field-1', kind: 'field', find: 'Work email' },
      { id: 'nav-1', kind: 'link', find: 'Docs' },
    ],
    unfound: [],
    acts: ['Try it', 'Start free trial'],
  });
  await h.run('rework', 'propose', 'pricing');
  const lines = h.out.at(-1)?.split('\n') ?? [];
  assert.equal(lines[0], t('rework.propose.head', { slug: 'pricing', count: 5 }));
  assert.ok(lines[2]?.endsWith(t('rework.propose.widths', { widths: '1280' })));
  assert.deepEqual(lines.slice(6), [
    t('rework.propose.acts', { count: 2 }),
    '  Try it',
    '  Start free trial',
  ]);
});

test('rework new tells how many pictures and modules the original shows', async () => {
  const h = harness();
  await h.run('rework', 'new', 'pricing', '--url', PAGE, '--json');
  assert.equal(h.data<NewData>().before.pictures, 1);
  assert.equal(h.data<NewData>().before.modules, 1);
  const plain = harness();
  await plain.run('rework', 'new', 'pricing', '--url', PAGE);
  assert.match(plain.out.at(-1) ?? '', /Pictures shown: 1\. Modules found: 1\./);
});

test('rework new keeps the widths at which the original changes its layout, and works without them', async () => {
  const walks: WidthWalk[] = [];
  const h = harness(surveyed, (input) => {
    walks.push(input);
    return { state: 'walked', widths: [BAR_WIDTH] };
  });
  assert.equal(await h.run('rework', 'new', 'pricing', '--url', PAGE, '--json'), 0);
  assert.deepEqual(h.data<NewData>().before.widths, [970]);
  const before = join(h.draftDir('pricing'), 'before');
  assert.deepEqual(JSON.parse(readFileSync(join(before, 'widths.json'), 'utf8')), {
    widths: [BAR_WIDTH],
  });
  assert.deepEqual(
    walks.map(({ url, shots }) => [url, shots]),
    [[PAGE, join(before, 'shots')]],
  );
  await h.run('rework', 'new', 'again', '--url', PAGE);
  assert.ok(h.out.at(-1)?.endsWith(t('rework.new.widths', { widths: '970' })));

  // A page that fails in this visit, and a session that cannot make it.
  for (const without of [
    harness(surveyed, () => ({ state: 'failed', error: 'late' })),
    harness(),
  ]) {
    assert.equal(await without.run('rework', 'new', 'pricing', '--url', PAGE, '--json'), 0);
    assert.equal(without.data<NewData>().before.widths, undefined);
    assert.equal(existsSync(join(without.draftDir('pricing'), 'before', 'widths.json')), false);
  }
});

test('rework pattern keeps a module under a name and answers where', async () => {
  const h = harness();
  await h.run('rework', 'new', 'pricing', '--url', PAGE, '--json');
  const folder = join(h.io.cwd, '.kitvas', 'additions', 'tiny', 'patterns');
  const pattern = (...argv: string[]) => h.run('rework', 'pattern', 'pricing', ...argv);
  assert.equal(await pattern('module-1', '--name', 'plan-card', '--json'), 0, h.err.join('\n'));
  const path = join(folder, 'plan-card.json');
  assert.deepEqual(h.data(), { view: 'pattern', slug: 'pricing', name: 'plan-card', path });
  assert.ok(existsSync(path) && existsSync(join(folder, 'plan-card.png')));

  await pattern('module-1', '--name', 'plan-row');
  assert.equal(
    h.out.at(-1),
    t('rework.pattern.saved', { name: 'plan-row', path: join(folder, 'plan-row.json') }),
  );

  assert.equal(await pattern('module-7', '--name', 'other', '--json'), 2);
  assert.match(h.error().message, /module-1/);
  for (const argv of [['module-1'], ['--name', 'other']]) {
    assert.equal(await pattern(...argv, '--json'), 2);
    const usage = t('error.USAGE', { detail: t('rework.usage.pattern') });
    assert.equal(h.error().message, usage);
  }
});

test('rework images saves what the page shows once, under a safe name, and says what it left', async () => {
  const h = harness();
  await h.run('rework', 'new', 'pricing', '--url', PAGE, '--json');
  assert.equal(await h.run('rework', 'images', 'pricing', '--json'), 0, h.err.join('\n'));
  assert.deepEqual(h.data(), {
    view: 'images',
    slug: 'pricing',
    version: 1,
    saved: [{ file: 'hero-plans.png', src: PICTURE }],
    left: [],
  });
  const saved = join(h.draftDir('pricing'), 'v1', 'src', 'img', 'hero-plans.png');
  assert.deepEqual([...readFileSync(saved)], [...PNG]);
  const inventory = JSON.parse(
    readFileSync(join(h.draftDir('pricing'), 'before', 'inventory.json'), 'utf8'),
  ) as { pictures: { file?: string }[] };
  assert.equal(inventory.pictures[0]?.file, 'hero-plans.png');

  // A second run has nothing new to save and opens no page.
  const asked = h.fetches.length;
  assert.equal(await h.run('rework', 'images', 'pricing', '--json'), 0);
  assert.deepEqual(h.data<{ saved: unknown[]; left: unknown[] }>().saved, []);
  assert.equal(h.fetches.length, asked);
});

test('rework images needs a rework made from a page address that listed pictures', async () => {
  const h = harness();
  await h.run('rework', 'new', 'shots', '--image', h.file('home.png', PNG), '--json');
  assert.equal(await h.run('rework', 'images', 'shots', '--json'), 2);
  assert.equal(h.error().code, 'USAGE');
  assert.equal(h.fetches.length, 0);
});

test('what the check finds nowhere on the original is listed apart, and not proposed', async () => {
  const h = harness(surveyedWith(() => []));
  assert.equal(await h.run('rework', 'new', 'bare', '--url', PAGE, '--json'), 0, h.err.join('\n'));
  assert.equal(await h.run('rework', 'propose', 'bare', '--json'), 0);
  const { items, unfound } = h.data<{ items: ProtectedItem[]; unfound: ProtectedItem[] }>();
  assert.deepEqual(items, []);
  assert.deepEqual(
    unfound.map((entry) => entry.id),
    ['brand', 'cta', 'price-1', 'field-1', 'nav-1'],
  );
  await h.run('rework', 'propose', 'bare');
  const lines = h.out.at(-1)?.split('\n') ?? [];
  assert.equal(lines[0], t('rework.propose.unfound', { count: 5 }));
  assert.equal(lines[6], t('rework.propose.acts', { count: 2 }));
  assert.equal(lines.length, 9);
});

test('rework new --image copies the images and is not measured; its proposal is empty', async () => {
  const h = harness();
  const code = await h.run(
    'rework',
    'new',
    'checkout',
    '--image',
    h.file('a.png', PNG),
    '--image',
    h.file('b.png', PNG),
    '--title',
    'Checkout',
  );
  assert.equal(code, 0, h.err.join('\n'));
  assert.equal(
    h.out.at(-1),
    [
      t('rework.new.created', { slug: 'checkout', path: h.draftDir('checkout') }),
      t('rework.new.read', { slug: 'checkout' }),
    ].join('\n'),
  );
  const before = join(h.draftDir('checkout'), 'before');
  assert.ok(existsSync(join(before, 'images', '1.png')));
  assert.ok(existsSync(join(before, 'images', '2.png')));
  const source = JSON.parse(readFileSync(join(before, 'source.json'), 'utf8')) as {
    measured: boolean;
  };
  assert.equal(source.measured, false);
  assert.equal(existsSync(join(before, 'problems.json')), false);
  assert.deepEqual(h.fake.surveys, []);

  assert.equal(await h.run('rework', 'propose', 'checkout', '--json'), 0);
  assert.deepEqual(h.data<{ items: ProtectedItem[] }>().items, []);
  await h.run('rework', 'propose', 'checkout');
  assert.equal(h.out.at(-1), t('rework.propose.empty', { slug: 'checkout' }));
  await h.run('draft', 'show', 'checkout', '--json');
  assert.equal(h.data<{ draft: { title: string } }>().draft.title, 'Checkout');
});

test('rework new --figma-image with --note keeps the note; --kit picks the kit', async () => {
  const h = harness();
  const code = await h.run(
    'rework',
    'new',
    'frame',
    '--figma-image',
    h.file('frame.png', PNG),
    '--note',
    h.file('frame.md', '# Frame\n'),
    '--kit',
    'tiny',
    '--json',
  );
  assert.equal(code, 0, h.err.join('\n'));
  assert.deepEqual(h.data<NewData>().draft.rework, { source: 'figma' });
  assert.equal(readFileSync(join(h.draftDir('frame'), 'before', 'note.md'), 'utf8'), '# Frame\n');
  assert.equal(await h.run('rework', 'new', 'other', '--url', PAGE, '--kit', 'nope', '--json'), 6);
  assert.equal(h.error().code, 'KIT_NOT_FOUND');
});

test('a blocked page and a page that does not load are refused and leave no draft', async () => {
  const blocked = harness(() => ({ state: 'blocked', url: 'http://127.0.0.1/' }));
  assert.equal(
    await blocked.run('rework', 'new', 'local', '--url', 'http://127.0.0.1/', '--json'),
    37,
  );
  assert.equal(blocked.error().code, 'SCAN_BLOCKED');
  assert.equal(existsSync(blocked.draftDir('local')), false);

  const failed = harness(() => ({ state: 'failed', error: 'Timeout 45000ms exceeded' }));
  assert.equal(await failed.run('rework', 'new', 'slow', '--url', PAGE, '--json'), 38);
  assert.equal(failed.error().code, 'SCAN_FAILED');
  assert.equal(existsSync(failed.draftDir('slow')), false);
});

test('one source exactly, a known sub-command and a rework draft for propose', async () => {
  const h = harness();
  const usage = t('error.USAGE', { detail: t('rework.usage.source') });
  for (const argv of [
    ['rework', 'new', 'page'],
    ['rework', 'new', 'page', '--url', PAGE, '--image', h.file('a.png', PNG)],
    ['rework', 'new', 'page', '--url', PAGE, '--url', 'https://example.com/b'],
    ['rework', 'new', 'page', '--figma-image', h.file('f.png', PNG)],
    ['rework', 'new', 'page', '--note', h.file('n.md', '# n\n')],
  ]) {
    assert.equal(await h.run(...argv, '--json'), 2, argv.join(' '));
    assert.deepEqual(h.error(), { code: 'USAGE', message: usage });
  }
  assert.equal(existsSync(h.draftDir('page')), false);
  assert.equal(await h.run('rework', 'nope', '--json'), 2);
  assert.equal(await h.run('rework', '--json'), 2);
  assert.equal(await h.run('rework', 'propose', '--json'), 2);
  assert.equal(await h.run('rework', 'propose', 'missing', '--json'), 9);

  await h.run('draft', 'new', 'plain');
  assert.equal(await h.run('rework', 'propose', 'plain', '--json'), 43);
  assert.equal(h.error().code, 'DRAFT_KIND');
  assert.match(h.error().message, /needs a rework draft/);
});

test('without a workspace rework is refused', async () => {
  const h = harness();
  rmSync(join(h.io.cwd, '.kitvas'), { recursive: true, force: true });
  assert.equal(await h.run('rework', 'new', 'page', '--url', PAGE, '--json'), 13);
  assert.equal(h.error().code, 'WORKSPACE_MISSING');
});
