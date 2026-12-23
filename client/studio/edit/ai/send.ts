// Sending a message to the AI tool (redesign spec, goal 10; plan 19, task 4), behind the tab's
// control: the ask bar under the canvas and the tab's composer both send through it. A `say`
// request with the person's words or an `improve` one, about the selection, with the edit context
// (with "Several agents" on, the words may be about the whole page); never while an older version
// is shown. Words said while a change of the tool on the selected
// element waits for a decision go on from its message, on its elements as the page has them now.
// Each says whether it was sent; once one is, the tab reads the requests again. The words are data:
// `sayRequest` cuts them, nothing else reads them.

import type { NewRequest } from '../../../../src/studio/api/requests/request-schemas.ts';
import { stillIn } from '../select/selection.ts';
import type { EditorState } from '../store.ts';
import { presenceOf } from './names.ts';
import { improveRequest, sayRequest } from './requests.ts';
import { followingOf } from './talk/talk.ts';

/** What a request is about: selection, tree, talks, edit context, version shown, several agents. */
type About = Pick<EditorState, 'selection' | 'tree' | 'context' | 'viewing' | 'requests' | 'team'>;

export type SenderDeps = {
  state(): About;
  /** `postRequest` of `api.ts` for the draft: whether the studio took the request. */
  post(body: NewRequest): Promise<boolean>;
  /** A request went out: the tab reads the requests again. */
  sent(): void;
};

export type Sender = {
  /** A `say` request with `words`; false when nothing was sent (no words or subject, refused). */
  send(words: string, images?: readonly string[]): Promise<boolean>;
  /** An `improve` request; false when nothing was sent. */
  improve(): Promise<boolean>;
  /** A body made elsewhere ("Ask again"); false when it was not sent. */
  post(body: NewRequest): Promise<boolean>;
};

export function createSender(deps: SenderDeps): Sender {
  async function post(body: NewRequest | null): Promise<boolean> {
    if (body === null) return false;
    const sent = await deps.post(body);
    if (sent) deps.sent();
    return sent;
  }

  /** Nothing is asked about an older version: the tool answers on the latest one. */
  const now = (): About | null => {
    const state = deps.state();
    return state.viewing === null ? state : null;
  };

  return {
    send(words, images = []) {
      const state = now();
      if (state === null) return post(null);
      const from = followingOf(state.requests, state.selection, state.tree);
      const about =
        from === null ? state.selection : stillIn([...from.elements], presenceOf(state.tree), true);
      const said = sayRequest(words, about, state.context, state.team);
      return post(
        said && {
          ...said,
          ...(from === null ? {} : { follows: from.id }),
          ...(images.length === 0 ? {} : { images: [...images] }),
        },
      );
    },
    improve() {
      const state = now();
      return post(state && improveRequest(state.selection, state.context));
    },
    post: (body) => post(body),
  };
}
