// What the start page decides: how long ago a draft changed, which commands the start switch
// offers, the order and time groups of the cards, the kits of the side, and the view an address
// asks for. Pure; `pages/gallery.ts` and `pages/start/` render it.

import { DRAFT_KINDS, type DraftKind } from '../../drafts/index.ts';
import { type DraftStatus, needsAttention } from './status.ts';

/** A message key and its values; the page puts it into words. */
export type Ago = { key: string; params?: Record<string, number | string> };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The calendar day of a time, as a number that counts days in the person's own zone. */
const dayNumber = (time: Date): number =>
  Math.floor(Date.UTC(time.getFullYear(), time.getMonth(), time.getDate()) / DAY);

/** `2026-11-25`, in the person's zone. */
function dateText(time: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}`;
}

/** Words for how long ago `then` was; a time in the future reads as just now. */
export function agoOf(then: Date, now: Date): Ago {
  const passed = Math.max(0, now.getTime() - then.getTime());
  if (passed < MINUTE) return { key: 'studio.start.ago.now' };
  if (passed < HOUR) {
    const count = Math.floor(passed / MINUTE);
    return {
      key: count === 1 ? 'studio.start.ago.minute' : 'studio.start.ago.minutes',
      params: { count },
    };
  }
  if (passed < DAY) {
    const count = Math.floor(passed / HOUR);
    return {
      key: count === 1 ? 'studio.start.ago.hour' : 'studio.start.ago.hours',
      params: { count },
    };
  }
  const days = dayNumber(now) - dayNumber(then);
  if (passed < 7 * DAY) {
    if (days <= 1) return { key: 'studio.start.ago.yesterday' };
    return { key: 'studio.start.ago.days', params: { count: Math.min(days, 6) } };
  }
  if (passed < 14 * DAY) return { key: 'studio.start.ago.lastWeek' };
  if (passed < 60 * DAY) {
    return { key: 'studio.start.ago.weeks', params: { count: Math.floor(passed / (7 * DAY)) } };
  }
  return { key: 'studio.start.ago.date', params: { date: dateText(then) } };
}

/** The commands of the start switch. */
export const START_CHOICES = [
  { id: 'compose', command: '/kitvas:compose a pricing page with three plans' },
  { id: 'rework', command: '/kitvas:rework https://your-app.example/billing' },
  { id: 'craft', command: '/kitvas:craft a date range picker' },
  { id: 'learn', command: '/kitvas:learn' },
] as const;

/** The drafts that share one kit; `id` is `null` for drafts that cannot be read, so have no kit. */
export type KitGroup<T> = { id: string | null; items: T[]; changed: Date | null };

/**
 * The cards in one group a kit, `items` already in the order they are to stand in. The project's
 * kit comes first, then the groups by their most recently changed draft (a group with no readable
 * time after those, by id); the drafts that cannot be read, which name no kit, are the last group.
 * Inside a group the order of `items` is kept.
 */
export function groupByKit<T extends { kitId: string | null; changed: Date | null }>(
  items: readonly T[],
  projectKit: string,
): KitGroup<T>[] {
  const groups = new Map<string | null, KitGroup<T>>();
  for (const item of items) {
    let group = groups.get(item.kitId);
    if (!group) {
      group = { id: item.kitId, items: [], changed: null };
      groups.set(item.kitId, group);
    }
    group.items.push(item);
    if (item.changed !== null && (group.changed === null || item.changed > group.changed)) {
      group.changed = item.changed;
    }
  }
  const rank = (group: KitGroup<T>): number =>
    group.id === null ? 2 : group.id === projectKit ? 0 : 1;
  return [...groups.values()].sort((a, b) => {
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    if (a.changed !== null && b.changed !== null) {
      const later = b.changed.getTime() - a.changed.getTime();
      if (later !== 0) return later;
    } else if (a.changed !== null) {
      return -1;
    } else if (b.changed !== null) {
      return 1;
    }
    const left = a.id ?? '';
    const right = b.id ?? '';
    if (left === right) return 0;
    return left < right ? -1 : 1;
  });
}

/** One entry of the kit menu: a kit some draft names, and how many drafts name it. */
export type KitChoice = { id: string; count: number };

/** The kits of the menu in `groupByKit`'s order; the drafts that cannot be read name none. */
export function kitChoices<T extends { kitId: string | null; changed: Date | null }>(
  items: readonly T[],
  projectKit: string,
): KitChoice[] {
  const choices: KitChoice[] = [];
  for (const group of groupByKit(items, projectKit)) {
    if (group.id !== null) choices.push({ id: group.id, count: group.items.length });
  }
  return choices;
}

/** What the address of the start page asks for. `flows` and `deleted` carry no kind and no kit. */
export type DraftsView = {
  show: 'all' | 'attention' | 'flows' | 'deleted';
  kind: DraftKind | null;
  kit: string | null;
  sort: 'changed' | 'name';
};

/** The view an address asks for. What the project does not have reads as not given. */
export function readView(
  query: URLSearchParams,
  has: {
    drafts: readonly { kind: DraftKind | null; kitId: string | null }[];
    flows: boolean;
    deleted: boolean;
  },
): DraftsView {
  const asked = query.get('show');
  const sort = query.get('sort') === 'name' ? 'name' : 'changed';
  if ((asked === 'flows' && has.flows) || (asked === 'deleted' && has.deleted)) {
    return { show: asked, kind: null, kit: null, sort };
  }
  const kind = DRAFT_KINDS.find((item) => item === query.get('kind')) ?? null;
  const kit = query.get('kit');
  return {
    show: asked === 'attention' ? 'attention' : 'all',
    kind: has.drafts.some((draft) => draft.kind === kind) ? kind : null,
    kit: has.drafts.some((draft) => draft.kitId === kit) ? kit : null,
    sort,
  };
}

/** The address of a view of the start page. */
export function viewHref({ show, kind, kit, sort }: DraftsView): string {
  const params = new URLSearchParams();
  if (show !== 'all') params.set('show', show);
  if (kind !== null) params.set('kind', kind);
  if (kit !== null) params.set('kit', kit);
  if (sort === 'name') params.set('sort', sort);
  const query = params.toString();
  return query === '' ? '/' : `/?${query}`;
}

/** The drafts the filters of a view leave. */
export function inView<
  T extends { kind: DraftKind | null; kitId: string | null; status: DraftStatus },
>(items: readonly T[], view: Pick<DraftsView, 'show' | 'kind' | 'kit'>): T[] {
  return items.filter(
    (item) =>
      (view.show !== 'attention' || needsAttention(item.status)) &&
      (view.kind === null || item.kind === view.kind) &&
      (view.kit === null || item.kitId === view.kit),
  );
}

export const TIME_GROUPS = ['today', 'yesterday', 'week', 'month', 'earlier'] as const;
export type TimeGroup = (typeof TIME_GROUPS)[number];

/** By calendar days in the person's zone; a time in the future is today. */
function timeGroup(changed: Date | null, now: Date): TimeGroup {
  if (changed === null) return 'earlier';
  const days = dayNumber(now) - dayNumber(changed);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days <= 7) return 'week';
  return days <= 30 ? 'month' : 'earlier';
}

/** Every time group, newest first, each with its items in the order given. */
export function groupByTime<T extends { changed: Date | null }>(
  items: readonly T[],
  now: Date,
): { id: TimeGroup; items: T[] }[] {
  return TIME_GROUPS.map((id) => ({
    id,
    items: items.filter((item) => timeGroup(item.changed, now) === id),
  }));
}

/** By title, case aside; equal titles by slug. */
export function byName<T extends { slug: string; title: string }>(items: readonly T[]): T[] {
  return [...items].sort(
    (a, b) =>
      a.title.localeCompare(b.title, 'en', { sensitivity: 'base' }) || a.slug.localeCompare(b.slug),
  );
}

/** Newest change first; an entry with no time (an unreadable draft) last, by slug. */
export function byChange<T extends { slug: string; changed: Date | null }>(
  items: readonly T[],
): T[] {
  return [...items].sort((a, b) => {
    if (a.changed !== null && b.changed !== null) {
      const later = b.changed.getTime() - a.changed.getTime();
      if (later !== 0) return later;
    } else if (a.changed !== null) {
      return -1;
    } else if (b.changed !== null) {
      return 1;
    }
    if (a.slug === b.slug) return 0;
    return a.slug < b.slug ? -1 : 1;
  });
}
