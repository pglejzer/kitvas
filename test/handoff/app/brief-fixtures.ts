// The invented draft, project and kit the brief's tests share.

import { createDraft, type DraftStore } from '../../../src/drafts/index.ts';
import type { BriefDeps } from '../../../src/handoff/app/code/brief.ts';
import type { ProjectListing } from '../../../src/handoff/domain/code/listing.ts';
import type { TargetFacts } from '../../../src/handoff/domain/code/target.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import type { KitStore, ProjectSetup } from '../../../src/kit/index.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import {
  GOOD_LAYOUT,
  NO_FILES,
  NOW,
  TINY,
  tempDrafts,
  writeVersionFiles,
} from '../../helpers/draft/drafts.ts';
import { FIXTURE_KITS, tinyKitJson } from '../../helpers/kit/kits.ts';

export const D = '.kitvas/drafts/shop/v1';
export const RULES = '/plugin/reference/handoff-code.md';

export const TARGET: TargetFacts = {
  schemaVersion: 1,
  base: '',
  root: ['src/'],
  packages: [],
  extensions: [],
  folders: [],
  tokens: [],
  conventions: [],
  git: true,
  capped: false,
};

export const HERO = [
  "import { Button } from '@kit';",
  "import { Badge } from '../parts/Badge.tsx';",
  '',
  'export function Hero() {',
  '  return (',
  '    <section className="hero" style={{ gap: \'var(--kit-space-sm)\' }}>',
  '      <Button>Buy</Button>',
  '      <Button>Later</Button>',
  '      <Badge />',
  '    </section>',
  '  );',
  '}',
].join('\n');
export const ORDER = [
  "import { Button, Icon } from '@kit';",
  '',
  'export function OrderSummary() {',
  '  return (',
  '    <aside className="order-summary">',
  '      <Icon name="check" />',
  '      <Button>Pay</Button>',
  '    </aside>',
  '  );',
  '}',
].join('\n');
export const BADGE =
  "export function Badge() { return <b style={{ color: 'var(--kit-color-ink)' }}>New</b>; }";
export const HERO_SCSS =
  '.hero { color: var(--kit-color-ink); padding-inline: var(--kit-space-sm); margin: var(--kit-nothing); }';
export const ORDER_SCSS = '.order-summary { padding-inline: var(--kit-space-sm); }';

export type Entry = [id: string, file: string, tag: string];
export const HERO_FILE = 'src/tsx/sections/Hero.tsx';
export const ORDER_FILE = 'src/tsx/sections/OrderSummary.tsx';
export const IDS: Entry[] = [
  ['sections/Hero:section', HERO_FILE, 'section'],
  ['sections/Hero:section/Button', HERO_FILE, 'Button'],
  ['sections/Hero:section/Button.2', HERO_FILE, 'Button'],
  ['sections/Hero:section/Badge', HERO_FILE, 'Badge'],
  ['sections/OrderSummary:aside', ORDER_FILE, 'aside'],
  ['sections/OrderSummary:aside/Icon', ORDER_FILE, 'Icon'],
  ['sections/OrderSummary:aside/Button', ORDER_FILE, 'Button'],
  ['index:Hero', 'src/tsx/index.tsx', 'Hero'],
];

export const idsFile = (entries: Entry[]): string =>
  JSON.stringify({
    schemaVersion: 1,
    ids: Object.fromEntries(
      entries.map(([id, file, tag]) => [id, { file, line: 1, column: 1, tag }]),
    ),
  });

/** A project as the files port sees it: the paths it holds, nothing on disk. */
export function fakeProject(paths: string[]): ProjectSetup {
  const set = new Set(paths);
  const under = (rel: string): string[] =>
    paths
      .filter((path) => path.startsWith(`${rel}/`))
      .map((path) => path.slice(rel.length + 1))
      .sort();
  return {
    exists: (rel) => set.has(rel) || paths.some((path) => path.startsWith(`${rel}/`)),
    realInside: () => true,
    packageVersion: () => undefined,
    packageDependencies: () => [],
    listFiles: under,
    walk: (rel) => (rel === '' ? [...paths].sort() : under(rel)),
    size: () => undefined,
    readBytes: () => undefined,
    packageStyles: () => [],
  };
}

export const PROJECT = [
  `${D}/build/shots/default-1280.png`,
  `${D}/build/shots/default-390.png`,
  `${D}/build/shots/notes.txt`,
  `${D}/src/json/states.json`,
  `${D}/src/img/logo.svg`,
  `${D}/src/tsx/index.tsx`,
  `${D}/${HERO_FILE}`,
  `${D}/${ORDER_FILE}`,
  `${D}/src/tsx/parts/Badge.tsx`,
  `${D}/src/scss/index.scss`,
  `${D}/src/scss/sections/hero.scss`,
  `${D}/src/scss/sections/order-summary.scss`,
  'src/components/Button.tsx',
  'src/app/page.tsx',
  '.env',
];

export const DECISIONS = [
  '---',
  'kit: tiny',
  '---',
  '# Project decisions',
  '',
  '## Kits',
  '- Use tiny (2026-11-01)',
  '',
  '## Handoff',
  '- Write new screens under src/app (2026-11-25)',
  '- Scripts: npm run lint',
  '',
  '## Other',
  '- Later (2026-11-26)',
].join('\n');

export type Counter = { listings: number };

export function depsFor(
  store: DraftStore,
  kits: KitStore,
  counter: Counter = { listings: 0 },
  paths: string[] = PROJECT,
): BriefDeps {
  return {
    drafts: store,
    kits,
    files: fakeProject(paths),
    projectFiles: NO_FILES,
    decisions: () => DECISIONS,
    flows: () => ({ schemaVersion: 1, flows: [] }),
    rules: RULES,
    target: () => TARGET,
    listing: (): ProjectListing => {
      counter.listings += 1;
      return { schemaVersion: 1, watched: true, files: { [`f${counter.listings}`]: '1:a' } };
    },
  };
}

export const tiny = (): KitStore => createFolderKitStore(FIXTURE_KITS);

type KitJson = Record<string, unknown>;

/**
 * The tiny kit with its kit.json changed and extra JSON files and additions on top; `folders` makes
 * it a project's kit.
 */
export function withKit(
  edit: (json: KitJson) => void,
  extra: {
    json?: Record<string, unknown>;
    additions?: unknown;
    /** The token and colour files of the additions folder, by name. */
    theme?: { tokens: Record<string, unknown>; colors: Record<string, unknown> };
    folders?: { project: string; workspace: string };
  } = {},
): KitStore {
  const base = tiny();
  const json = tinyKitJson();
  edit(json);
  return {
    ...base,
    read(id) {
      const files = base.read(id);
      return files === undefined ? undefined : { ...files, ...extra.folders, kitJson: json };
    },
    readJson: (id, rel) => extra.json?.[rel] ?? base.readJson(id, rel),
    ...(extra.additions === undefined && extra.theme === undefined
      ? {}
      : {
          readAdditions: () => ({
            json: extra.additions,
            dir: '/additions/tiny',
            ...extra.theme,
          }),
        }),
  };
}

export function screen(options: {
  kind?: 'screen' | 'rework';
  hero?: string;
  ids?: Entry[];
  built?: boolean;
}) {
  const { store } = tempDrafts();
  createDraft(store, {
    slug: 'shop',
    title: 'Shop',
    kit: TINY,
    now: NOW,
    ...(options.kind === 'rework' ? ({ kind: 'rework', rework: { source: 'url' } } as const) : {}),
  });
  writeVersionFiles(store, 'shop', 1, {
    'md/layout.md': GOOD_LAYOUT,
    [HERO_FILE]: options.hero ?? HERO,
    [ORDER_FILE]: ORDER,
    'src/tsx/parts/Badge.tsx': BADGE,
    'src/scss/sections/hero.scss': HERO_SCSS,
    'src/scss/sections/order-summary.scss': ORDER_SCSS,
    'why/Hero.json': '{}',
    ...(options.built === false ? {} : { 'build/json/ids.json': idsFile(options.ids ?? IDS) }),
  });
  return store;
}

export const WRITE = {
  to: './src/app/',
  scope: 'named',
  files: ['src\\components\\Button.tsx'],
} as const;

export function failsWith(code: string): (error: unknown) => boolean {
  return (error) => error instanceof KitvasError && error.code === code;
}
