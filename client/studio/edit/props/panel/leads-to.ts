// The properties panel's "Leads to" row (flows design, "Linking in the editor"): where a press on
// the one selected element leads in the player. Empty, or the target draft and its state; picking
// a draft sets the link to its default state, picking a state names that one, "Remove" clears it.
// A change is one step of the editor's history, pushed as "Make default" pushes its own
// (`client/studio/options/default.ts`): it is in no version and opens no edit session, and its
// undo and redo go to the links route (`history.ts`). The links are read once and again on every
// `flows` event of the draft, so a change by an undo, another tab or the CLI shows here.

import type { DraftLinks } from '../../../../../src/studio/api/flows/flow-schemas.ts';
import { call, draftPath } from '../../../api/request.ts';
import { onStudioEvent } from '../../../live/live.ts';
import { flowsChanged } from '../../../play/answer.ts';
import { type SelectItem, studioSelect } from '../../../ui/select/select.ts';
import { postLink } from '../../api.ts';
import type { EditorContext } from '../../context.ts';
import type { Gesture } from '../../store.ts';
import { text } from '../../texts.ts';
import { toast } from '../../toast.ts';
import { el } from '../controls/controls.ts';
import type { Env } from '../groups/rows.ts';

type Link = DraftLinks['links'][number];
type Target = DraftLinks['targets'][number];

/** Why a link cannot be followed; each has its text (`leadsTo.problem.*`). */
export const PROBLEMS = ['element', 'draft', 'state'] as const;

/** What the row shows for a linked element: the target draft, its title and the state by its id. */
export type ShownLink = { draft: string; title: string; state: string; problem: Link['problem'] };

/** The link of `element`; a target that is gone is named by its slug. `null`: it leads nowhere. */
export function shownLink(data: DraftLinks, element: string): ShownLink | null {
  const link = data.links.find((one) => one.element === element);
  if (!link) return null;
  const target = data.targets.find((one) => one.slug === link.to.draft);
  return {
    draft: link.to.draft,
    title: target?.title ?? link.to.draft,
    state: link.to.state ?? target?.default ?? '',
    problem: link.problem,
  };
}

/** The page of the draft a link leads to, in its state; `null` when that draft is gone. */
export function openHref({ draft, state, problem }: ShownLink): string | null {
  if (problem === 'draft') return null;
  return `/drafts/${draft}?${new URLSearchParams({ state }).toString()}`;
}

/** The states of a target for the picker, its default first. */
export function stateChoices(target: Target): { value: string; label: string }[] {
  const first = target.states.filter((state) => state.id === target.default);
  const rest = target.states.filter((state) => state.id !== target.default);
  return [...first, ...rest].map((state) => ({ value: state.id, label: state.label }));
}

/** The footer item of the target list; no slug has this shape. */
const REMOVE = '__remove';

/** The draft's links as last read (`null` until then), and the panel's latest way to draw again. */
type Held = { data: DraftLinks | null; redraw: () => void };
let held: Held | null = null;

/** The links of the editor's draft; the first ask reads them, and the panel draws again then. */
function linksOf(env: Env, ctx: EditorContext): DraftLinks | null {
  if (held === null) {
    const mine: Held = { data: null, redraw: env.redraw };
    held = mine;
    const read = async (): Promise<void> => {
      const answer = await call<DraftLinks>('GET', `${draftPath(ctx.slug)}/links`);
      // A draft that takes no links (a craft one) answers a refusal: it gets no row.
      if (!answer.ok) return;
      mine.data = answer.body;
      mine.redraw();
    };
    void read();
    onStudioEvent((event) => {
      if (flowsChanged(event, ctx.slug)) void read();
    });
  }
  held.redraw = env.redraw;
  return held.data;
}

const item = (value: string, name: string): SelectItem => ({
  value,
  name,
  group: null,
  detail: null,
  swatch: null,
  warn: null,
});

/** Sets or clears the link of `element`, and pushes the step that takes it back. */
async function setLink(ctx: EditorContext, element: string, to: Link['to'] | null): Promise<void> {
  const { store, slug, main } = ctx;
  // A request is on its way: no step is made.
  if (store.get().busy) return;
  store.set({ busy: true });
  const answer = await postLink(slug, { element, to });
  if (!answer.ok) {
    store.set({ busy: false });
    toast(main, text('leadsTo.failed'));
    return;
  }
  const { before, links } = answer.body;
  if (held?.data) held.data = { ...held.data, links };
  const now = store.get();
  // The step has no ops: Undo and Redo send its `link` to the links route.
  const step: Gesture = { ops: [], label: text('leadsTo.set'), link: { element, to, before } };
  store.set({ busy: false, undo: [...now.undo, step], redo: [] });
  held?.redraw();
}

/** The row of the one selected element; none for several, or before the links are read. */
export function leadsToView(env: Env, ctx: EditorContext): HTMLElement | null {
  if (env.views.length !== 1) return null;
  const data = linksOf(env, ctx);
  if (data === null) return null;
  const element = env.inspected.id;
  const shown = shownLink(data, element);
  const target = data.targets.find((one) => one.slug === shown?.draft);
  const search = { label: text('props.select.search'), none: text('props.select.none') };

  const items = data.targets.map((one) => item(one.slug, one.title ?? one.slug));
  // A target that is gone is still what the element leads to.
  if (shown !== null && target === undefined) items.unshift(item(shown.draft, shown.title));
  const drafts = studioSelect({
    label: text('leadsTo.label'),
    items,
    value: shown?.draft ?? null,
    placeholder: text('leadsTo.none'),
    control: 'leads-to',
    footer: shown === null ? null : { value: REMOVE, name: text('leadsTo.remove') },
    search,
    onPick(value) {
      if (value === shown?.draft) return;
      void setLink(ctx, element, value === REMOVE ? null : { draft: value });
    },
  });
  drafts.root.classList.add('props-select');

  // A row as every property's: the label, then the target and its state side by side.
  const row = el('div', 'k-row props-leads');
  const picks = el('div', 'props-leads-picks');
  picks.append(drafts.root);
  // A target with one state has nothing to choose.
  if (shown !== null && target !== undefined && target.states.length > 1) {
    const states = studioSelect({
      label: text('leadsTo.state'),
      items: stateChoices(target).map((state) => item(state.value, state.label)),
      value: shown.state,
      placeholder: text('props.choose'),
      control: 'leads-to-state',
      search,
      onPick(state) {
        if (state !== shown.state) void setLink(ctx, element, { draft: shown.draft, state });
      },
    });
    states.root.classList.add('props-select');
    picks.append(states.root);
  }
  const href = shown === null ? null : openHref(shown);
  if (href !== null) {
    const open = el('a', 'k-btn', text('leadsTo.open'));
    open.href = href;
    picks.append(open);
  }
  row.append(el('span', 'k-label', text('leadsTo.label')), picks);
  if (shown !== null && shown.problem !== null) {
    const broken = el('p', 'props-error', text(`leadsTo.problem.${shown.problem}`));
    broken.setAttribute('role', 'status');
    row.append(broken);
  }
  return row;
}
