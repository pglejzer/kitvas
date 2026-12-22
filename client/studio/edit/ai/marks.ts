// The AI's mark on the canvas, the page's side (spec 18e, D): which elements the frame marks, with
// which words, and when a request has just been answered. Pure over plain data, no DOM; `ai.ts`
// feeds it and sends the result as a `claude-marks` message through the bridge.
//
// Each open talk has one frame, on its element or on the nearest element that holds all of its
// elements, moving while the tool works. Only a frame the tool works on has words, and not when
// the pill at the selection says them. While a team's agents work, each part that has not ended has
// its own frame in its colour (`tone`), with its words; before the split a message with no element
// is on every section of the page.

import type { RequestStatus } from '../../../../src/studio/api/requests/request-schemas.ts';
import {
  type ClaudeMark,
  MAX_CLAUDE_MARKS,
  MAX_NAME,
  type TreeNode,
} from '../../../channel/edit-protocol.ts';
import type { Say } from '../ask/model.ts';
import { thingOfId } from '../board/board-ops.ts';
import type { Bridge } from '../bridge.ts';
import { standInOf } from '../select/selection.ts';
import type { Store } from '../store.ts';
import { text } from '../texts.ts';
import { aiControl } from './control.ts';
import { presenceOf } from './names.ts';
import { partEnded, type Talk } from './talk/talk.ts';

/** The id and the ids of the elements around it, nearest first. */
function lineOf(tree: readonly TreeNode[]): (id: string) => string[] {
  const parents = new Map(tree.map((node) => [node.id, node.parent]));
  return (id) => {
    const line: string[] = [];
    // A component that nests in itself gives a node its own id as a parent.
    for (let at: string | null = id; at !== null && !line.includes(at); ) {
      line.push(at);
      at = parents.get(at) ?? null;
    }
    return line;
  };
}

/** Talks at work first: where two stand on one element, the one that moves is shown. */
const workingFirst = <T extends Pick<Talk, 'state'>>(talks: readonly T[]): T[] =>
  [...talks].sort((a, b) => Number(b.state === 'working') - Number(a.state === 'working'));

/**
 * The talk the first selected element is in, itself or inside one of its elements: the pill's. An
 * element that left the page is stood for by the one around it (`standInOf`).
 */
export function talkAt<T extends Pick<Talk, 'state' | 'elements'>>(
  talks: readonly T[],
  selection: readonly string[],
  tree: readonly TreeNode[],
): T | null {
  const [first] = selection;
  if (first === undefined) return null;
  const line = lineOf(tree)(first);
  const present = presenceOf(tree);
  const holds = (id: string): boolean => line.includes(standInOf(id, present) ?? id);
  return workingFirst(talks).find((talk) => talk.elements.some(holds)) ?? null;
}

/** What a talk is at, in words: on its frame and in its pill. */
export function talkWords(talk: Pick<Talk, 'state' | 'step' | 'team' | 'parts'>, say: Say): string {
  if (talk.state === 'waiting') return say('ai.markWaiting');
  if (talk.state === 'choice') return say('ai.markChoice');
  if (talk.team) {
    const { parts } = talk;
    if (parts.length === 0) return say('ai.team.sharing');
    if (parts.every(partEnded)) return say('ai.team.closing');
    const done = parts.filter((part) => part.state === 'done').length;
    return say('ai.team.parts', { done, n: parts.length });
  }
  return talk.step === '' ? say('ai.markWorking') : say('ai.markStep', { step: talk.step });
}

/** The elements of the page's top level: its sections. The board's things are no part of it. */
function sectionsOf(tree: readonly TreeNode[]): string[] {
  const page = tree.filter((node) => thingOfId(node.id) === null);
  const ids = new Set(page.map((node) => node.id));
  const top = page.filter((node) => node.parent === null || !ids.has(node.parent));
  return top.map((node) => node.id);
}

/** One frame a talk asks for, before it is put on the page's elements. */
type Frame = { elements: readonly string[]; tone: number; words: string };

export type MarksInput = {
  /** Edit mode is on: the pill shows the talk of the selection. */
  editing: boolean;
  selection: readonly string[];
  /** The open talks, newest first. */
  talks: readonly Pick<Talk, 'state' | 'elements' | 'step' | 'team' | 'parts'>[];
  /** The layers tree of the current version: an id outside it is marked on the one around it. */
  tree: readonly TreeNode[];
};

/** The marks to draw: each id once, as the first talk on it has it. */
export function claudeMarks(input: MarksInput, say: Say = text): ClaudeMark[] {
  const { editing, selection, talks, tree } = input;
  const known = new Set(tree.map((node) => node.id));
  const line = lineOf(tree);
  const piled = editing ? talkAt(talks, selection, tree) : null;
  const found = new Map<string, ClaudeMark>();

  function framesOf(talk: MarksInput['talks'][number]): Frame[] {
    const team = talk.state === 'working' && talk.team;
    // Not so before the split: `every` of no parts is true.
    if (team && !talk.parts.every(partEnded)) {
      // Each part says its own words, whatever the pill says.
      return talk.parts.flatMap((part, index) => {
        if (partEnded(part)) return [];
        const step = say(part.step === null ? 'ai.work.starts' : `ai.step.${part.step}`);
        const words = say('ai.team.mark', { title: part.title, step });
        return [{ elements: part.elements, tone: index + 1, words }];
      });
    }
    const whole = team && talk.parts.length === 0 && talk.elements.length === 0;
    const words = talk.state === 'working' && talk !== piled ? talkWords(talk, say) : '';
    return [{ elements: whole ? sectionsOf(tree) : talk.elements, tone: 0, words }];
  }

  for (const talk of workingFirst(talks)) {
    const motion = talk.state === 'working';
    // A talk of several frames of its own says its words on the first one only.
    let said = false;
    for (const { elements, tone, words } of framesOf(talk)) {
      const here = elements.flatMap((id) => standInOf(id, (at) => known.has(at)) ?? []);
      const [first, ...rest] = here.map(line);
      // Parts at the top of the page have nothing around them all: each then has its own frame.
      const holder = first?.find((id) => rest.every((other) => other.includes(id)));
      for (const id of holder === undefined ? here : [holder]) {
        if (found.has(id)) continue;
        const shown = tone === 0 && said ? '' : words;
        const label = shown.length > MAX_NAME ? `${shown.slice(0, MAX_NAME - 1)}…` : shown;
        said = true;
        found.set(id, { id, motion, label, tone });
      }
    }
  }
  return [...found.values()].slice(0, MAX_CLAUDE_MARKS);
}

type Listed = {
  id: string;
  status: RequestStatus;
  elements: readonly string[];
  changed: boolean;
};

/**
 * The elements of the requests that went from `waiting` or `taken` to `answered` between two
 * readings: the ones the canvas flashes once. A request that failed or was dropped flashes nothing,
 * nor does one that changed the page (the change is ringed where it is taken), and a request first
 * seen already answered was not answered now.
 */
export function answeredIds(before: readonly Listed[], after: readonly Listed[]): string[] {
  const was = new Map(before.map((request) => [request.id, request.status]));
  const ids = new Set<string>();
  for (const request of after) {
    const status = was.get(request.id);
    if (request.status !== 'answered' || request.changed) continue;
    if (status !== 'waiting' && status !== 'taken') continue;
    for (const id of request.elements) ids.add(id);
  }
  return [...ids];
}

/**
 * Sends the AI's marks to the frames whenever what they show changes (the talks, the selection,
 * Edit, the tree, the tool's name), and flashes the elements of a request that has just been
 * answered. Only a changed message is sent.
 */
export function mountMarks(store: Store, bridge: Bridge): void {
  let last = '';
  function send(): void {
    const state = store.get();
    const marks = claudeMarks({
      editing: state.on,
      selection: state.selection,
      talks: aiControl()?.talks() ?? [],
      tree: state.tree,
    });
    const body = { type: 'claude-marks' as const, marks };
    const key = JSON.stringify(body);
    if (key === last) return;
    last = key;
    bridge.send(body);
  }
  store.subscribe((state, previous) => {
    if (state.requests !== previous.requests) {
      const ids = answeredIds(previous.requests, state.requests);
      if (ids.length > 0) bridge.flash?.(ids);
    }
    send();
  });
  send();
}
