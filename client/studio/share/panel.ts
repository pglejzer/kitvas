// The host's panel under "Sharing": who is in, a new guest's link and code, adding and ending
// access, and stopping. It lives in a popover; a guest's link and code stay in this module's memory
// alone, never in an attribute, the address, a storage or a log, and go with the page.
// `data-unsaved` marks what a reload of the page would take for good; `../live/live.ts` reads it
// and holds its reload while a marked part is in an open popover.

import {
  CODE_TRIES,
  type GuestPass,
  type GuestView,
  MAX_GUESTS,
  type SharingView,
} from '../../../src/shared/values/share.ts';
import { call, type Method } from '../api/request.ts';
import { make } from '../ui/make.ts';
import { putRows, whoOf } from './discs.ts';
import { nameField } from './name-field.ts';
import { actionsOf, dropSpent, magicLink, type RowAction, spacedCode } from './panel-model.ts';
import { calledOf, setSharing } from './state.ts';
import { refusal, text } from './texts.ts';

/** How long a copy button says that it copied. */
const COPIED_MS = 1400;

const passes = new Map<string, GuestPass>();

function button(className: string, content: string): HTMLButtonElement {
  const node = make('button', className, content);
  node.type = 'button';
  return node;
}

function copyButton(label: string, value: string, copied?: () => void): HTMLButtonElement {
  const node = button('k-btn k-btn-sm k-btn-soft', label);
  node.addEventListener('click', () => {
    void navigator.clipboard.writeText(value).then(
      () => {
        copied?.();
        // The width is held, so nothing jumps while the button says it copied.
        node.style.minWidth = `${node.offsetWidth}px`;
        node.textContent = text('copied');
        setTimeout(() => {
          node.textContent = label;
        }, COPIED_MS);
      },
      () => {
        // Refused (no permission): the person can press again.
      },
    );
  });
  return node;
}

function passRow(title: string, meta: Node[], copy: HTMLButtonElement): HTMLElement {
  const words = make('span', 'share-pass-words');
  const sub = make('span', 'k-meta');
  sub.append(...meta);
  words.append(make('strong', '', title), sub);
  const row = make('div', 'share-pass-row');
  row.append(words, copy);
  return row;
}

function passBox(name: string, pass: GuestPass): HTMLElement {
  const box = make('div', 'share-pass');
  // The links are nowhere else; the magic link holds the code too, so its copy saves all.
  box.setAttribute('data-unsaved', '');
  box.append(
    passRow(
      text('pass.magic'),
      [document.createTextNode(text('pass.magic.text', { name }))],
      copyButton(text('pass.copyMagic'), magicLink(pass), () =>
        box.removeAttribute('data-unsaved'),
      ),
    ),
    passRow(
      text('pass.code'),
      [
        document.createTextNode(`${text('pass.code.text')} `),
        make('b', 'k-mono', spacedCode(pass.code)),
      ],
      copyButton(text('pass.copyLink'), pass.link),
    ),
  );
  return box;
}

export type Panel = { element: HTMLElement; show(view: SharingView): void };

/** `where` goes to where a guest is; a page that shows nobody has none. */
export function createPanel(where?: (who: string) => Promise<boolean>): Panel {
  const element = make('div', 'k-pop share-panel');
  element.popover = 'auto';
  element.setAttribute('aria-label', text('panel.title'));
  const since = make('span', 'k-meta');
  const heading = make('span', '');
  heading.append(make('strong', '', text('panel.title')), since);
  const stop = button('k-btn k-btn-sm k-btn-line share-stop', text('panel.stop'));
  const head = make('header', 'share-panel-head');
  head.append(heading, stop);
  const dot = make('span', 'k-dot');
  dot.dataset.state = 'working';
  dot.setAttribute('aria-hidden', 'true');
  const waiting = make('p', 'share-waiting');
  waiting.setAttribute('role', 'status');
  waiting.append(dot, make('span', '', text('panel.waiting')));
  const list = make('ul', 'share-guests');
  const name = nameField();
  name.required = true;
  name.placeholder = text('panel.name');
  name.setAttribute('aria-label', text('panel.name'));
  const add = make('button', 'k-btn k-btn-primary', text('panel.add'));
  const form = make('form', 'share-add');
  form.append(name, add);
  name.addEventListener('input', () => form.toggleAttribute('data-unsaved', name.value !== ''));
  const error = make('p', 'share-error');
  error.setAttribute('role', 'alert');
  const hostName = nameField();
  hostName.placeholder = text('panel.hostName');
  const host = make('label', 'share-host');
  host.append(make('span', 'k-meta', text('panel.host')), hostName);
  const count = make('p', 'k-meta share-count');
  element.append(head, waiting, list, form, error, host, count);

  let view: SharingView = { on: false };
  /** The rows drawn, so a row that did not change keeps its focus and its "Copied". */
  const rows = new Map<string, { sign: string; node: HTMLElement }>();

  /** Sends one request of the panel; the refusal is said here. */
  async function send<T>(method: Method, path: string, body: unknown = {}): Promise<T | undefined> {
    error.textContent = '';
    const answer = await call<T>(method, path, body);
    if (answer.ok) return answer.body;
    error.textContent = refusal(answer);
    return undefined;
  }

  async function act(action: Exclude<RowAction, 'show'>, id: string): Promise<void> {
    const path = `/api/v1/share/guests/${encodeURIComponent(id)}`;
    if (action === 'renew') {
      const pass = await send<GuestPass>('POST', `${path}/link`);
      if (!pass) return;
      passes.set(pass.id, pass);
      draw();
      return;
    }
    const next = await send<SharingView>('DELETE', path);
    if (!next) return;
    passes.delete(id);
    setSharing(next);
  }

  async function show(id: string, name: string): Promise<void> {
    error.textContent = '';
    // The panel would cover the place it moved to.
    if (await where?.(id)) element.hidePopover();
    else error.textContent = text('guest.nowhere', { name });
  }

  const labels: Record<RowAction, string> = {
    show: text('guest.show'),
    end: text('guest.end'),
    remove: text('guest.remove'),
    renew: text('guest.renew'),
  };

  function row(guest: GuestView, pass: GuestPass | undefined): HTMLElement {
    const shown = guest.name;
    const here = guest.state === 'here' || guest.state === 'away';
    const state = text(`guest.${guest.state}`, { tries: CODE_TRIES });
    const own = calledOf(guest.id);
    const who = whoOf(
      shown,
      here ? guest.tone : undefined,
      own === undefined || own === shown ? state : text('guest.as', { state, name: own }),
      guest.state === 'blocked' ? 'k-meta k-fix' : 'k-meta',
    );
    const doing = make('span', 'share-do');
    for (const action of actionsOf(guest.state, pass !== undefined)) {
      if (action === 'show' && !where) continue;
      const soft = action === 'renew' ? ' k-btn-soft' : '';
      const node = button(`k-btn k-btn-sm${soft}`, labels[action]);
      const asks = text('guest.where', { name: shown });
      node.setAttribute('aria-label', action === 'show' ? asks : `${labels[action]}: ${shown}`);
      node.addEventListener('click', () => {
        void (action === 'show' ? show(guest.id, shown) : act(action, guest.id));
      });
      doing.append(node);
    }
    const item = make('li', 'share-guest');
    item.append(who, doing);
    if (pass) item.append(passBox(shown, pass));
    return item;
  }

  function draw(): void {
    if (!view.on) return;
    // A link sent before the address works opens nothing, and the guest's network remembers that.
    waiting.hidden = view.ready;
    form.hidden = !view.ready;
    count.hidden = !view.ready;
    since.textContent = text('panel.since', {
      time: new Date(view.since).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    const items = view.guests.map((guest) => {
      const pass = passes.get(guest.id);
      const sign = JSON.stringify([guest, calledOf(guest.id), pass?.link, pass?.code]);
      let drawn = rows.get(guest.id);
      if (drawn?.sign !== sign) {
        drawn = { sign, node: row(guest, pass) };
        rows.set(guest.id, drawn);
      }
      return drawn.node;
    });
    putRows(list, items);
    if (document.activeElement !== hostName) hostName.value = view.host;
    count.textContent = text('panel.count', { count: view.guests.length, max: MAX_GUESTS });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    add.disabled = true;
    const pass = await send<GuestPass>('POST', '/api/v1/share/guests', { name: name.value });
    add.disabled = false;
    if (!pass) return;
    passes.set(pass.id, pass);
    name.value = '';
    form.removeAttribute('data-unsaved');
    draw();
  });
  hostName.addEventListener('change', async () => {
    const next = await send<SharingView>('PUT', '/api/v1/share/host', { name: hostName.value });
    if (next) setSharing(next);
  });
  stop.addEventListener('click', async () => {
    stop.disabled = true;
    const done = await send<{ stopped: boolean }>('DELETE', '/api/v1/share');
    stop.disabled = false;
    if (!done) return;
    element.hidePopover();
    setSharing({ on: false });
  });

  return {
    element,
    show(next) {
      view = next;
      dropSpent(passes, next);
      draw();
    },
  };
}
