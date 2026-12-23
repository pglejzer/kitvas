// The sharing as the page knows it: read once, then kept current by the `sharing` event. One state
// per page, heard by the bar's mark, the host's button and the host's room.

import { isRecord } from '../../../src/shared/values/guards.ts';
import type { Person, SharingView } from '../../../src/shared/values/share.ts';
import { call } from '../api/request.ts';
import { onStudioEvent, onStudioHealth, openStudioStream } from '../live/live.ts';
import type { StreamEvent } from '../live/sse.ts';

const listeners = new Set<(view: SharingView) => void>();
let current: SharingView | undefined;
/** What each person in the room goes by; a page that hears no room knows none. */
let called = new Map<string, string>();
/** Counts reads and events: only the newest answer is kept. */
let turn = 0;
let started = false;

/** A view the page was told: by an event, or by the answer to its own click. */
export function setSharing(view: SharingView): void {
  turn += 1;
  current = view;
  for (const listener of [...listeners]) listener(view);
}

export const calledOf = (id: string): string | undefined => called.get(id);

/** Who the room says is in. The studio's own view holds no name a guest picked. */
export function setPeople(people: readonly Person[]): void {
  called = new Map(people.map((person) => [person.id, person.name]));
  // Not `setSharing`: nothing of the sharing is new, and a read on its way still counts.
  if (current) for (const listener of [...listeners]) listener(current);
}

async function read(): Promise<void> {
  turn += 1;
  const mine = turn;
  const answer = await call<SharingView>('GET', '/api/v1/share');
  if (mine === turn && answer.ok) setSharing(answer.body);
}

function sharingOf(event: StreamEvent): SharingView | undefined {
  if (event.event !== 'sharing') return undefined;
  try {
    const data: unknown = JSON.parse(event.data);
    return isRecord(data) && typeof data.on === 'boolean' ? (data as SharingView) : undefined;
  } catch {
    return undefined;
  }
}

/** Hears the sharing from now on, and what is known of it at once. */
export function onSharing(listener: (view: SharingView) => void): void {
  listeners.add(listener);
  if (current) listener(current);
  if (started) return;
  started = true;
  onStudioEvent((event) => {
    if (event.event === 'reset') void read();
    const view = sharingOf(event);
    if (view) setSharing(view);
  });
  // What changed while no stream was open is told by no event: read it.
  onStudioHealth({ opened: () => void read(), lost: () => {} });
  openStudioStream();
  void read();
}
