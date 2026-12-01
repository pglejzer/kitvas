// What the start page decides: how long ago a draft changed, which commands the start switch
// offers, the order of the cards, the kits of the menu and the address of a kit's view. Pure; `pages/start/` renders it.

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

export type StartChoice = {
  id: 'compose' | 'rework' | 'craft' | 'learn' | 'edit';
  command: string;
};

/** The commands of the start switch; `edit` names `lastSlug` and is left out when it is `null`. */
export function startChoices(lastSlug: string | null): StartChoice[] {
  const choices: StartChoice[] = [
    { id: 'compose', command: '/kitvas:compose a pricing page with three plans' },
    { id: 'rework', command: '/kitvas:rework https://your-app.example/billing' },
    { id: 'craft', command: '/kitvas:craft a date range picker' },
    { id: 'learn', command: '/kitvas:learn' },
  ];
  return lastSlug === null
    ? choices
    : [...choices, { id: 'edit', command: `/kitvas:edit ${lastSlug}` }];
}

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

/** The kit the address asked for when a draft names it; `null` shows every kit. */
export function chosenKit(asked: string | null, choices: readonly KitChoice[]): string | null {
  return asked !== null && choices.some((choice) => choice.id === asked) ? asked : null;
}

/** The address of a view of the start page narrowed to a kit (`null`: every kit). */
export function kitHref(show: 'all' | 'attention', kit: string | null): string {
  const params: string[] = [];
  if (show === 'attention') params.push('show=attention');
  if (kit !== null) params.push(`kit=${encodeURIComponent(kit)}`);
  return params.length === 0 ? '/' : `/?${params.join('&')}`;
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
