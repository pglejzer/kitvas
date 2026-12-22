// What the person decides about a message of the talk: Keep, Undo and Stop. The studio does the
// work; a refusal says why in a toast and changes nothing here. A message being decided or stopped
// takes no second call until the first failed, from the pill and the chat alike.

import type { AiControl } from '../control.ts';
import type { Decided } from './change-api.ts';

export type TalkDeps = {
  decide(id: string, keep: boolean): Promise<Decided>;
  /** Takes a waiting message back, or ends the work on a taken one. */
  drop(id: string): Promise<boolean>;
  /** The requests changed: they are read again. */
  read(): void;
  /** Shows the text of a key. */
  say(key: string): void;
};

export function createTalkActions(deps: TalkDeps): Pick<AiControl, 'stop' | 'keep' | 'undo'> {
  async function settle(id: string, keep: boolean): Promise<boolean> {
    const came = await deps.decide(id, keep);
    if (came === 'done') deps.read();
    else deps.say(came === 'stale' ? 'ai.talk.undoStale' : 'ai.talk.decideFailed');
    return came === 'done';
  }
  async function halt(id: string): Promise<boolean> {
    const stopped = await deps.drop(id);
    if (stopped) deps.read();
    else deps.say('ai.talk.stopFailed');
    return stopped;
  }
  // A stop is not a decision: a stopped message that changed the page is still to decide.
  const sent = new Set<string>();
  async function once(key: string, call: () => Promise<boolean>): Promise<boolean> {
    if (sent.has(key)) return false;
    sent.add(key);
    const done = await call();
    if (!done) sent.delete(key);
    return done;
  }
  return {
    keep: (id) => once(id, () => settle(id, true)),
    undo: (id) => once(id, () => settle(id, false)),
    stop: (id) => once(`stop ${id}`, () => halt(id)),
  };
}
