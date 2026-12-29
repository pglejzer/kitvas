// What `/kit` shows for its address: the kits of the view (`?show=`) and the source (`?from=`), in
// the order of their cards, the kits these leave out, which only the search shows, and the filter
// links with their counts.

import type { KitSource } from '../../kit/index.ts';

const ORIGINS = ['package', 'code', 'design', 'builtin'] as const;
export type KitOrigin = (typeof ORIGINS)[number];
export type KitView = 'all' | 'drafts' | 'problems';

export type LibraryKit = {
  id: string;
  name: string;
  /** Where it was learned from; null for a kit that cannot be read. */
  origin: KitOrigin | null;
  /** How many drafts name it. */
  drafts: number;
  /** It has problems, or cannot be read. */
  problem: boolean;
};

export type FilterLink<Key> = { key: Key; href: string; count: number; current: boolean };

export function originOf(source: KitSource): KitOrigin {
  switch (source.type) {
    case 'builtin':
      return 'builtin';
    case 'npm':
      return 'package';
    case 'repo':
      return 'code';
    case 'code':
      return source.package === undefined ? 'code' : 'package';
    case 'figma':
    case 'web':
    case 'images':
      return 'design';
  }
}

function hrefOf(show: KitView, from: KitOrigin | null): string {
  const query = new URLSearchParams();
  if (show !== 'all') query.set('show', show);
  if (from !== null) query.set('from', from);
  const text = query.toString();
  return text === '' ? '/kit' : `/kit?${text}`;
}

const IN_VIEW: Record<KitView, (kit: LibraryKit) => boolean> = {
  all: () => true,
  drafts: (kit) => kit.drafts > 0,
  problems: (kit) => kit.problem,
};

export function kitLibrary<Kit extends LibraryKit>(
  kits: readonly Kit[],
  query: URLSearchParams,
  projectKit: string,
) {
  const asked = query.get('show');
  const problems = kits.some(IN_VIEW.problems);
  // "To check" with nothing to check shows every kit, as an unknown value does.
  const show: KitView =
    asked === 'drafts' ? 'drafts' : asked === 'problems' && problems ? 'problems' : 'all';
  const from = ORIGINS.find((origin) => origin === query.get('from')) ?? null;
  const inView = kits.filter(IN_VIEW[show]);

  const keys: KitView[] = problems ? ['all', 'drafts', 'problems'] : ['all', 'drafts'];
  const views: FilterLink<KitView>[] = keys.map((key) => ({
    key,
    href: hrefOf(key, null),
    count: kits.filter(IN_VIEW[key]).length,
    current: key === show && (key !== 'all' || from === null),
  }));
  const origins: FilterLink<KitOrigin>[] = ORIGINS.map((key) => ({
    key,
    href: hrefOf(show, key === from ? null : key),
    count: inView.filter((kit) => kit.origin === key).length,
    current: key === from,
  })).filter((link) => link.count > 0 || link.current);

  const sorted = [...kits].sort((a, b) => b.drafts - a.drafts || a.name.localeCompare(b.name));
  const isShown = (kit: Kit): boolean =>
    IN_VIEW[show](kit) && (from === null || kit.origin === from);
  const shown = sorted.filter(isShown);
  const rest = shown.filter((kit) => kit.id !== projectKit);
  return {
    views,
    origins,
    chosen: shown.filter((kit) => kit.id === projectKit),
    used: rest.filter((kit) => kit.drafts > 0),
    unused: rest.filter((kit) => kit.drafts === 0),
    others: sorted.filter((kit) => !isShown(kit)),
  };
}
