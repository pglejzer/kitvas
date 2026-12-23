// The talk as it is drawn: each message with what the person said and, under it, the tool's side:
// it waits, it works (with the steps so far), its closing words, why it failed, or its variants. A
// change nobody decided on has Keep, Undo and "What to fix". A message at work or answered ends
// with the view of how the work went. Built with `createElement` and `textContent` only: the words
// are the person's and the tool's, never markup.

import type {
  NewRequest,
  RequestView,
} from '../../../../../src/studio/api/requests/request-schemas.ts';
import { icon } from '../../../ui/icon.ts';
import { gateAsk, gateChoice } from '../../ask/model.ts';
import { agoWords } from '../../history/entry-view.ts';
import { thumbnailUrl } from '../../insert/images/image-list.ts';
import { el } from '../../props/controls/controls.ts';
import { text } from '../../texts.ts';
import { createFoot, type Foot } from '../foot.ts';
import { talkWords } from '../marks.ts';
import { type CardDrawn, type CardHandlers, variantCard } from '../tab.ts';
import type { WorkView } from '../work/work.ts';
import type { Work } from './at-work.ts';
import type { RequestModel } from './models.ts';
import { pictureItem } from './picture.ts';
import { stepOf, type Talk, toolOf } from './talk.ts';

export type MessageHandlers = CardHandlers & {
  again(request: NewRequest): void;
  stop(id: string): void;
  keep(id: string): void;
  undo(id: string): void;
  fix(id: string): void;
  apply(key: string): void;
  discard(): void;
};

export type TalkView = {
  models: readonly RequestModel[];
  /** Whether a message can be sent now, and whether one is at work. */
  work: Work;
  /** The address of the lead frame, which the pictures load beside. */
  address: string;
  /** How the work on a message goes or went. */
  steps: WorkView;
};

/** Hears the parts of the list that change without drawing it again. */
export type TalkDrawn = {
  card: CardDrawn;
  foot(request: string, foot: Foot): void;
};

/** What a talk is at, in the words the canvas uses, by the name of its own tool. */
export const wordsOf = (talk: Pick<Talk, 'state' | 'step' | 'by' | 'team' | 'parts'>): string =>
  talkWords(talk, (key, params) => text(key, { ...params, ai: talk.by }));

function button(words: string, focus: string, run: () => void): HTMLButtonElement {
  const node = el('button', 'k-btn k-btn-sm k-btn-line', words);
  node.type = 'button';
  node.dataset.aiFocus = focus;
  node.addEventListener('click', run);
  return node;
}

function actionRow(...buttons: HTMLElement[]): HTMLElement {
  const row = el('div', 'claude-actions');
  row.append(...buttons);
  return row;
}

/** What the person said: about what, when, the words and the pictures. */
function saidPart({ request, names }: RequestModel, address: string): HTMLElement {
  const said = el('div', 'k-card claude-said');
  const first = el('div', 'k-card-meta claude-said-first');
  const kind = text(`ai.kind.${request.kind}`);
  const about = el('span', 'claude-said-about');
  about.title = names;
  // A team's message may name no element: it is about the whole page.
  const none = request.team ? text('ai.team.whole') : kind;
  about.append(icon('component'), el('span', 'k-clip', names === '' ? none : names));
  const at = new Date(request.at);
  const when = el('time', 'claude-said-time', agoWords(at.getTime(), Date.now()));
  when.dateTime = request.at;
  first.append(about, when);
  const words = request.text.trim();
  said.append(first, el('p', 'claude-words', words === '' ? kind : words));
  if (request.images.length > 0) {
    const pictures = el('ul', 'claude-pictures');
    for (const file of request.images) {
      pictures.append(pictureItem({ file, url: thumbnailUrl(address, file) }));
    }
    said.append(pictures);
  }
  return said;
}

/** The tool at work: what it does now, what it did before, and Stop. */
function workPart(request: RequestView, handlers: MessageHandlers): HTMLElement[] {
  const line = el('p', 'claude-now');
  const dot = el('span', 'k-dot');
  dot.dataset.state = 'working';
  dot.setAttribute('aria-hidden', 'true');
  const { team, parts: agents } = request;
  const by = toolOf(request);
  const now = wordsOf({ state: 'working', step: stepOf(request), by, team, parts: agents });
  line.append(dot, el('span', undefined, now));
  const parts: HTMLElement[] = [line];
  const current = request.steps.at(-1);
  const before = [...new Set(request.steps)].filter((step) => step !== current);
  // A team's steps are the lead's alone: the view of the work says what each agent did.
  if (before.length > 0 && !team) {
    const steps = before.map((step) => text(`ai.step.${step}`)).join(', ');
    parts.push(el('p', 'claude-quiet', text('ai.talk.before', { steps })));
  }
  if (request.ai !== null) {
    const stop = button(text('seltools.stop'), `act:${request.id}`, () =>
      handlers.stop(request.id),
    );
    parts.push(actionRow(stop));
  }
  return parts;
}

/** The tool's closing words or its reason; none for variants, which are cards. */
function answerPart(request: RequestView): HTMLElement[] {
  const { answer } = request;
  if (answer?.kind === 'done') {
    const words = answer.message.trim();
    return [el('p', 'claude-answer', words === '' ? text('ai.doneEmpty') : words)];
  }
  if (answer?.kind === 'failed') {
    const words = text('ai.failed', { ai: toolOf(request), reason: answer.reason });
    return [el('p', 'claude-answer k-review', words)];
  }
  return [];
}

/** Whether the change stays: the choice while it is open, else one quiet word. */
function decisionPart(
  { request, talk }: RequestModel,
  work: Work,
  handlers: MessageHandlers,
): HTMLElement[] {
  const { id } = request;
  const keep = button(text('seltools.keep'), `keep:${id}`, () => handlers.keep(id));
  gateChoice(keep, work);
  if (request.decision !== null) {
    return [el('p', 'claude-quiet', text(`ai.talk.${request.decision}`))];
  }
  if (request.status === 'dropped') {
    return [el('p', 'claude-quiet', text('ai.talk.stayed')), actionRow(keep)];
  }
  if (talk?.state !== 'choice') return [];
  const undo = button(text('seltools.undo'), `undo:${id}`, () => handlers.undo(id));
  gateChoice(undo, work);
  const fix = button(text('seltools.fix'), `fix:${id}`, () => handlers.fix(id));
  gateAsk(fix, work);
  return [actionRow(keep, undo, fix)];
}

function againPart(
  { request, again }: RequestModel,
  work: Work,
  handlers: MessageHandlers,
): HTMLElement[] {
  if (again === undefined) return [];
  const note = el('p', 'claude-quiet', text(again === null ? 'ai.again.gone' : 'ai.stale.note'));
  if (again === null) return [note];
  const back = button(text('ai.again'), `again:${request.id}`, () => handlers.again(again));
  gateAsk(back, work);
  return [note, actionRow(back)];
}

function replyPart(model: RequestModel, work: Work, handlers: MessageHandlers): HTMLElement[] {
  const { request, talk } = model;
  if (request.status === 'taken' || talk?.state === 'working') return workPart(request, handlers);
  if (request.status === 'waiting') {
    const { team, parts } = request;
    const words = wordsOf({ state: 'waiting', step: '', by: toolOf(request), team, parts });
    const back = button(text('seltools.takeBack'), `act:${request.id}`, () =>
      handlers.stop(request.id),
    );
    return [el('p', 'claude-quiet', words), actionRow(back)];
  }
  return [
    ...answerPart(request),
    ...decisionPart(model, work, handlers),
    ...againPart(model, work, handlers),
  ];
}

function messageItem(
  model: RequestModel,
  view: TalkView,
  handlers: MessageHandlers,
  drawn: TalkDrawn,
): HTMLElement {
  const { request, cards } = model;
  const item = el('li', 'claude-request');
  item.dataset.message = request.id;
  item.dataset.status = request.status;
  // Takes the focus when the button that had it is gone.
  item.tabIndex = -1;
  item.append(saidPart(model, view.address));
  const reply = replyPart(model, view.work, handlers);
  if (request.ai !== null && (request.status === 'taken' || request.answer !== null)) {
    reply.push(view.steps.part(request));
  }
  if (reply.length > 0) {
    const side = el('div', 'claude-reply');
    side.append(...reply);
    item.append(side);
  }
  if (cards.length > 0) {
    const list = el('ul', 'k-stack claude-variants');
    for (const card of cards) list.append(variantCard(card, handlers, drawn.card));
    item.append(list);
  }
  if (cards.some((card) => !card.applied && !card.outdated)) {
    const foot = createFoot(request.id, handlers);
    drawn.foot(request.id, foot);
    item.append(foot.element);
  }
  return item;
}

/** The whole talk, the oldest message first. */
export function renderTalk(
  view: TalkView,
  handlers: MessageHandlers,
  drawn: TalkDrawn,
): HTMLElement[] {
  // The pane's heading is for assistive technology: the tab names it for the eye.
  const title = el('h3', 'k-sr', text('ai.requests'));
  if (view.models.length === 0) return [title, el('p', 'claude-empty', text('ai.talk.empty'))];
  const list = el('ol', 'claude-requests');
  list.append(...view.models.map((model) => messageItem(model, view, handlers, drawn)));
  return [title, list];
}
