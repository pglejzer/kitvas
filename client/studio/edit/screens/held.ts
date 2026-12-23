// The project's flows as last read, held once for the page: the Screens pane shows them, and the
// `href` field of Properties offers their addresses (a `datalist` the field names by its id). Read
// at the first watch and again on every `flows` event.

import { onStudioEvent } from '../../live/live.ts';
import { flowsChanged } from '../../play/answer.ts';
import { el } from '../props/controls/controls.ts';
import { getFlows } from './api.ts';
import { addressesOf, type Flow } from './model.ts';

export const ADDRESS_LIST = 'flow-addresses';

export type Held = Flow[] | 'loading' | 'failed';

let held: Held = 'loading';
let reading: Promise<void> | null = null;
let again = false;
const listeners: (() => void)[] = [];

export const heldFlows = (): Held => held;

/** Reads the flows and tells every watcher; a call during a read asks for one more. */
export function readFlows(): Promise<void> {
  if (reading !== null) {
    again = true;
    return reading;
  }
  reading = (async () => {
    do {
      again = false;
      const answer = await getFlows();
      held = answer.ok ? answer.body.flows : 'failed';
    } while (again);
    reading = null;
    for (const listener of listeners) listener();
  })();
  return reading;
}

function offerAddresses(slug: string): void {
  let list = document.getElementById(ADDRESS_LIST);
  if (list === null) {
    list = el('datalist');
    list.id = ADDRESS_LIST;
    document.body.append(list);
  }
  const addresses = Array.isArray(held) ? addressesOf(held, slug) : [];
  list.replaceChildren(
    ...addresses.map((address) => {
      const option = el('option');
      option.value = address;
      return option;
    }),
  );
}

/** Keeps the flows read for the editor's draft; `listener` hears every read. */
export function watchFlows(slug: string, listener: () => void): void {
  listeners.push(() => offerAddresses(slug), listener);
  onStudioEvent((event) => {
    if (flowsChanged(event, slug)) void readFlows();
  });
  void readFlows();
}
