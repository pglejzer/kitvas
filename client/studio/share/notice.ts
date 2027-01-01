// The notice before a sharing: opens the page's `<dialog>` (`src/studio/pages/share/notice.ts`) on
// its two ways, goes to the one picked and back, checks for the tunnel's program and starts. Only its
// Start starts a sharing.

import type { SharingView, Show, ToolView } from '../../../src/shared/values/share.ts';
import { call } from '../api/request.ts';
import { iconButton } from '../ui/icon.ts';
import { make } from '../ui/make.ts';
import { commandFor, startNeeds } from './notice-model.ts';
import { refusal, text } from './texts.ts';
import { playThreads } from './threads.ts';

function button(className: string, content: string): HTMLButtonElement {
  const node = make('button', className, content);
  node.type = 'button';
  return node;
}

/** A command with its copy button, worked by the page's one listener (`ui/copy.ts`). */
function commandBox(command: string): HTMLElement {
  const box = make('div', 'k-cmd');
  const copy = iconButton('copy', text('copy'));
  copy.dataset.copy = '';
  copy.dataset.textCopied = text('copied');
  const said = make('span', 'k-sr');
  said.setAttribute('role', 'status');
  said.dataset.copyStatus = '';
  box.append(make('code', '', command), copy, said);
  return box;
}

/**
 * "Installed", or what to do instead: the system's command and where to download. `still`: a later
 * look found it missing too.
 */
function toolRow(
  tool: ToolView,
  system: ToolView['system'],
  still: boolean,
  pick: (system: ToolView['system']) => void,
  check: (pressed: HTMLButtonElement) => void,
): Node {
  const line = make('div', 'share-found');
  const dot = make('span', 'k-dot');
  dot.dataset.state = tool.found ? 'good' : 'review';
  dot.setAttribute('aria-hidden', 'true');
  if (tool.found) {
    line.title = tool.found.path;
    line.append(
      dot,
      make('span', '', text('tool.found', { version: tool.found.version })),
      make('span', 'share-about', text('tool.about')),
    );
    return line;
  }
  const command = commandFor(tool, system);
  const systems = make('div', 'k-seg');
  systems.setAttribute('role', 'group');
  systems.setAttribute('aria-label', text('tool.system'));
  for (const one of tool.commands) {
    const choice = button('', text(`tool.${one.system}`));
    choice.setAttribute('aria-pressed', String(one.system === system));
    choice.addEventListener('click', () => pick(one.system));
    systems.append(choice);
  }
  line.append(dot, make('strong', '', text(still ? 'tool.stillMissing' : 'tool.missing')), systems);
  const why = make('p', '', text(command ? 'tool.missingText' : 'tool.missingOther'));
  const row = make('div', 'share-links');
  const again = button('k-btn k-btn-sm k-btn-soft', text('tool.check'));
  again.dataset.shareCheck = '';
  again.addEventListener('click', () => check(again));
  const link = make('a', 'share-link', text('tool.downloads'));
  link.href = tool.downloads;
  link.target = '_blank';
  link.rel = 'noreferrer';
  row.append(again, link);
  const missing = make('div', 'share-missing');
  missing.append(line, why, ...(command ? [commandBox(command)] : []), row);
  return missing;
}

export type NoticeDeps = {
  slug: string;
  /** The host's screen at the press. */
  show(): Show | null;
  started(view: SharingView): void;
};

/** Wires the page's `<dialog>` once; what it returns opens it. */
function wire(): ((deps: NoticeDeps) => void) | undefined {
  const box = document.querySelector<HTMLDialogElement>('[data-share-notice]');
  const toolSlot = box?.querySelector<HTMLElement>('[data-share-tool]');
  const error = box?.querySelector<HTMLElement>('[data-share-error]');
  const cancel = box?.querySelector<HTMLButtonElement>('[data-share-cancel]');
  const start = box?.querySelector<HTMLButtonElement>('[data-share-start]');
  const confirm = box?.querySelector<HTMLInputElement>('[data-share-confirm]');
  const live = box?.querySelector<HTMLElement>('[data-share-view="live"]');
  const stage = live?.querySelector<HTMLElement>('.share-stage');
  const back = live?.querySelector<HTMLButtonElement>('[data-share-back]');
  if (!box || !toolSlot || !error || !cancel || !start || !confirm || !stage || !back) {
    return undefined;
  }
  playThreads(stage);

  let deps: NoticeDeps;
  let opener: HTMLElement | null = null;
  let tool: ToolView | undefined;
  let system: ToolView['system'] | undefined;
  let still = false;
  let opening = false;

  /** Shows one view and puts the focus on `first` in it. */
  const go = (id: string, first: string): void => {
    for (const view of box.querySelectorAll<HTMLElement>('[data-share-view]')) {
      view.hidden = view.dataset.shareView !== id;
    }
    box.querySelector<HTMLElement>(`[data-share-view="${id}"] ${first}`)?.focus();
  };

  const focusOn = (selector: string): void =>
    toolSlot.querySelector<HTMLElement>(selector)?.focus();

  /** Keeps the button, and the focus on it, until the answer. */
  const checkAgain = async (pressed: HTMLButtonElement): Promise<void> => {
    if (pressed.hasAttribute('aria-disabled')) return;
    pressed.setAttribute('aria-disabled', 'true');
    await look();
    const needs = startNeeds(tool, confirm.checked);
    if (needs === 'tool.needed') focusOn('[data-share-check]');
    else (needs ? confirm : start).focus();
  };

  const drawStart = (): void => {
    const needs = startNeeds(tool, confirm.checked);
    start.disabled = opening || needs !== undefined;
    start.title = needs ? text(needs) : '';
    confirm.disabled = opening;
  };

  const drawTool = (): void => {
    drawStart();
    if (!tool) {
      toolSlot.replaceChildren(make('div', 'share-found k-quiet', text('tool.looking')));
      return;
    }
    toolSlot.replaceChildren(
      toolRow(
        tool,
        system ?? tool.system,
        still,
        (next) => {
          system = next;
          drawTool();
          focusOn('[aria-pressed="true"]');
        },
        (pressed) => void checkAgain(pressed),
      ),
    );
  };

  /** Asks for the program; what already stands stays until the answer. */
  const look = async (): Promise<void> => {
    error.textContent = '';
    const answer = await call<ToolView>('GET', '/api/v1/share/tool');
    if (answer.ok) {
      still = tool !== undefined;
      tool = answer.body;
    } else {
      error.textContent = refusal(answer);
    }
    if (tool) drawTool();
    else toolSlot.replaceChildren();
  };

  start.addEventListener('click', async () => {
    const show = deps.show();
    if (!show) return;
    opening = true;
    error.textContent = '';
    drawStart();
    cancel.disabled = true;
    back.disabled = true;
    start.textContent = text('opening');
    const answer = await call<SharingView>('POST', '/api/v1/share', { slug: deps.slug, show });
    opening = false;
    drawStart();
    cancel.disabled = false;
    back.disabled = false;
    start.textContent = text('start');
    if (answer.ok) {
      box.close();
      deps.started(answer.body);
    } else {
      error.textContent = refusal(answer);
    }
  });
  confirm.addEventListener('change', drawStart);
  cancel.addEventListener('click', () => box.close());
  box.addEventListener('click', ({ target }) => {
    if (!(target instanceof Element)) return;
    const pick = target.closest<HTMLElement>('[data-share-pick]')?.dataset.sharePick;
    const from = target.closest<HTMLElement>('[data-share-back]')?.dataset.shareBack;
    if (pick) go(pick, 'h2');
    else if (from) go('ways', `[data-share-pick="${from}"]`);
  });
  // While the tunnel opens the notice stays: closing it would not stop the sharing.
  box.addEventListener('cancel', (event) => {
    if (opening) event.preventDefault();
  });
  box.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') event.stopPropagation();
  });
  box.addEventListener('close', () => {
    if (opener?.isConnected) opener.focus();
  });

  return (next) => {
    deps = next;
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    system = undefined;
    tool = undefined;
    still = false;
    confirm.checked = false;
    drawTool();
    box.showModal();
    go('ways', '[data-share-pick]');
    void look();
  };
}

let open: ReturnType<typeof wire>;

export function openNotice(deps: NoticeDeps): void {
  open ??= wire();
  open?.(deps);
}
