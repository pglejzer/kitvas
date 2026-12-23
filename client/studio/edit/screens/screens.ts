// The Screens pane: the project's flows, the screens of the one shown with their addresses, the
// addresses with no screen, and a new flow. The flows are read once and on every `flows` event
// (`held.ts`), the shown flow's map after each of those and after a build. A redraw keeps the
// scroll, the open form, the focus and what is typed. The data is pure (`model.ts`).

import type { FlowDetail } from '../../../../src/studio/api/flows/flow-schemas.ts';
import type { EditorContext } from '../context.ts';
import { el } from '../props/controls/controls.ts';
import { text } from '../texts.ts';
import { toast } from '../toast.ts';
import { createFlow, getFlow, getLinks } from './api.ts';
import { addScreen, missingList } from './extras.ts';
import { headView, NEW_FLOW, newFlowForm } from './head.ts';
import { heldFlows, readFlows, watchFlows } from './held.ts';
import { type Flow, forget, shownFlow, type Target } from './model.ts';
import { button, type Pane } from './parts.ts';
import { screenList } from './rows.ts';

export function mountScreens(ctx: EditorContext): void {
  const section = ctx.panel.querySelector('section[data-edit="screens"]');
  if (!(section instanceof HTMLElement)) return;
  const { slug, store } = ctx;
  let picked: string | null = null;
  /** Whether the name field of a new flow shows. */
  let naming = false;
  let detail: FlowDetail | 'failed' | null = null;
  let targets: Target[] = [];
  let loading: Promise<void> | null = null;
  let again = false;
  const sending = new Set<string>();
  /** The controls a save takes away, each with the one that gets its focus. */
  const moved = new Map<string, string>();

  const head = el('div', 'k-pad screens-head');
  const scroll = el('div', 'k-scroll screens-scroll');
  section.append(head, scroll);

  const pane: Pane = {
    slug,
    typed: new Map(),
    errors: new Map(),
    selects: [],
    drawing: false,
    open: null,
    adding: null,
    addPick: null,
    redraw: draw,
    save,
  };

  const shown = (): Flow | undefined => {
    const flows = heldFlows();
    return Array.isArray(flows) ? shownFlow(flows, slug, picked) : undefined;
  };

  /** Reads the shown flow; a call during a read asks for one more. */
  function load(): Promise<void> {
    if (loading !== null) {
      again = true;
      return loading;
    }
    loading = (async () => {
      do {
        again = false;
        const flow = shown();
        if (flow === undefined) continue;
        const [map, links] = await Promise.all([getFlow(flow.id), getLinks(slug)]);
        detail = map.ok ? map.body : 'failed';
        targets = links.ok ? links.body.targets : [];
      } while (again);
    })().then(() => {
      // After the assignment below, also when there was nothing to await.
      loading = null;
      draw();
    });
    return loading;
  }

  async function save(
    key: string | null,
    send: Parameters<Pane['save']>[1],
    moves: Record<string, string> = {},
  ): Promise<boolean> {
    // Enter and then leaving the field are one save.
    const lock = key ?? '';
    if (sending.has(lock)) return false;
    sending.add(lock);
    // Before sending: a draw while the save runs already takes the old controls away.
    for (const [from, to] of Object.entries(moves)) moved.set(from, to);
    const sent = key === null ? undefined : pane.typed.get(key);
    const answer = await send();
    if (answer.ok) {
      await readFlows();
      await load();
      if (key !== null) {
        pane.errors.delete(key);
        // What was typed while the save ran stays.
        if (pane.typed.get(key) === sent) pane.typed.delete(key);
      }
    } else {
      const reason = answer.detail ?? text('screens.notSaved');
      if (key === null) toast(ctx.main, reason);
      else pane.errors.set(key, reason);
    }
    sending.delete(lock);
    draw();
    return answer.ok;
  }

  function pick(id: string): void {
    if (id === NEW_FLOW) {
      naming = true;
      draw('new-flow');
      return;
    }
    picked = id;
    naming = false;
    detail = null;
    pane.open = null;
    pane.adding = null;
    pane.addPick = null;
    pane.typed.clear();
    pane.errors.clear();
    draw();
    void load();
  }

  function create(): void {
    const name = pane.typed.get('new-flow') ?? '';
    const send = async () => {
      const made = await createFlow(name, { draft: slug });
      if (!made.ok) return made;
      picked = made.body.flow.id;
      naming = false;
      return made;
    };
    void save('new-flow', send, { 'new-flow': 'flow', create: 'flow' });
  }

  const newFlow = (): HTMLElement =>
    newFlowForm(pane, create, () => {
      naming = false;
      forget(pane, 'new-flow');
      draw();
    });

  /** The shown flow's map, once read. */
  const mapOf = (flow: Flow): FlowDetail | null =>
    detail !== null && detail !== 'failed' && detail.flow.id === flow.id ? detail : null;

  function note(words: string): HTMLElement {
    const line = el('p', 'k-empty', words);
    line.setAttribute('role', 'status');
    return line;
  }

  function bodyView(flow: Flow | undefined): HTMLElement[] {
    if (flow === undefined) {
      const empty = el('div', 'k-empty');
      empty.append(el('p', undefined, text('screens.what')));
      const open = button('new', 'k-btn k-btn-line', text('screens.newFlow'), () => pick(NEW_FLOW));
      empty.append(naming ? newFlow() : open);
      return [empty];
    }
    const form = naming ? [newFlow()] : [];
    if (detail === 'failed') return [...form, note(text('screens.failed'))];
    const map = mapOf(flow);
    if (map === null) return [...form, note(text('screens.loading'))];
    return [
      ...form,
      screenList(pane, map, targets),
      ...missingList(pane, map, targets),
      ...addScreen(pane, map, targets),
    ];
  }

  function draw(focus?: string): void {
    const active = document.activeElement;
    const had = active instanceof HTMLElement && section?.contains(active) ? active : null;
    const key = focus ?? had?.dataset.key;
    const caret =
      had instanceof HTMLInputElement ? [had.selectionStart, had.selectionEnd] : undefined;
    const top = scroll.scrollTop;
    pane.drawing = true;
    for (const select of pane.selects.splice(0)) select.close();
    const flows = heldFlows();
    if (Array.isArray(flows)) {
      const flow = shown();
      const count = flow === undefined ? undefined : mapOf(flow)?.map.screens.length;
      head.replaceChildren(...headView(pane, flows, flow, count ?? null, pick));
      scroll.replaceChildren(...bodyView(flow));
    } else {
      head.replaceChildren(...headView(pane, [], undefined, null, pick));
      scroll.replaceChildren(note(text(`screens.${flows}`)));
    }
    scroll.scrollTop = top;
    if (key !== undefined) {
      const controls = [...(section?.querySelectorAll<HTMLElement>('[data-key]') ?? [])];
      const drawn = (wanted: string | undefined) =>
        controls.find((one) => one.dataset.key === wanted);
      const found = drawn(key) ?? drawn(moved.get(key));
      found?.focus({ preventScroll: focus === undefined });
      if (found instanceof HTMLInputElement && focus === undefined && caret) {
        found.setSelectionRange(caret[0] ?? null, caret[1] ?? null);
      }
    }
    pane.drawing = false;
  }

  store.subscribe((state, previous) => {
    // A new build may have other links and another picture.
    if (state.builds !== previous.builds) void load();
  });
  draw();
  watchFlows(slug, () => void load());
}
