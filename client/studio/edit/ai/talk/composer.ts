// The composer at the end of the talk: what the message is about beside the "Several agents"
// switch, its pictures, the field, and one row with "Add a picture", the model picker and Send.
// Enter sends, Shift+Enter makes a line. The words and the pictures stay until the studio took the
// message. A picture is stored in the draft (`src/img`) as it is added; the message names the file.

import {
  MAX_PARTS,
  MAX_REQUEST_IMAGES,
  MAX_REQUEST_TEXT,
} from '../../../../../src/studio/api/requests/request-limits.ts';
import { iconButton } from '../../../ui/icon.ts';
import { askModel, askShut, isSendKey, wordsToSend } from '../../ask/model.ts';
import type { EditorContext } from '../../context.ts';
import { carriesFiles } from '../../insert/images/image-drop.ts';
import {
  IMAGE_TYPES,
  imageTypeOf,
  toBase64,
  uploadImage,
} from '../../insert/images/image-upload.ts';
import { el } from '../../props/controls/controls.ts';
import { text } from '../../texts.ts';
import { toast } from '../../toast.ts';
import { createModelPicker } from './model-picker.ts';
import { type Picture, pictureItem } from './picture.ts';

export type ComposerDeps = {
  send(words: string, images: readonly string[]): Promise<boolean>;
  /** The words of the message the next one goes on from; `null`: it is a new one. */
  from(): string | null;
};

export type Composer = {
  element: HTMLElement;
  render(): void;
  focus(): void;
};

/** The picture's own bytes: the page may show no `blob:` address, and the draft is not built yet. */
async function dataUrl(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return `data:${imageTypeOf(file)};base64,${toBase64(bytes)}`;
}

export function createComposer(ctx: EditorContext, deps: ComposerDeps): Composer {
  const { store, main } = ctx;
  const form = el('form', 'claude-composer');
  const about = el('p', 'k-clip claude-about');
  const team = el('input', 'k-switch');
  team.type = 'checkbox';
  const teamLabel = el('label', 'claude-team');
  teamLabel.title = text('ai.team.hint', { n: MAX_PARTS });
  teamLabel.append(team, el('span', undefined, text('ai.team.switch')));
  const head = el('div', 'claude-compose-head');
  head.append(about, teamLabel);
  const strip = el('ul', 'claude-pictures');
  const field = el('textarea', 'k-field claude-field');
  field.rows = 2;
  field.maxLength = MAX_REQUEST_TEXT;
  const input = el('input');
  input.type = 'file';
  input.accept = IMAGE_TYPES.join(',');
  input.multiple = true;
  input.hidden = true;
  const add = iconButton('image', text('ai.compose.add'));
  const send = el('button', 'k-btn k-btn-primary', text('ask.send'));
  send.type = 'submit';
  const row = el('div', 'claude-compose-row');
  row.append(add, input, createModelPicker(store), send);
  form.append(head, strip, field, row);

  let pictures: Picture[] = [];
  let uploading = 0;
  let sending = false;
  const ready = (): boolean => askModel(store.get()).mode === 'ready';

  function drawPictures(): void {
    strip.hidden = pictures.length === 0;
    strip.replaceChildren(
      ...pictures.map((picture) => {
        const item = pictureItem(picture);
        const remove = iconButton('close', text('ai.compose.remove', { file: picture.file }));
        remove.addEventListener('click', () => {
          pictures = pictures.filter((one) => one !== picture);
          drawPictures();
          field.focus();
        });
        item.append(remove);
        return item;
      }),
    );
  }

  function render(): void {
    const model = askModel(store.get());
    const on = model.mode === 'ready';
    const from = on ? deps.from() : null;
    about.hidden = model.chip === null;
    about.textContent = from === null ? model.chip : text('ai.compose.follows', { words: from });
    about.title = about.textContent ?? '';
    // At work the field keeps its focus and its words, as the ask bar's does.
    field.disabled = !on && model.mode !== 'working';
    field.readOnly = model.mode === 'working';
    field.setAttribute('aria-label', text('ask.field'));
    const state = store.get();
    const whole = state.team && state.selection.length === 0;
    if (!on || whole) field.placeholder = model.placeholder;
    else field.placeholder = text(from === null ? 'ai.compose.ready' : 'ask.placeholder.fix');
    // A tool that works with its own model has one agent.
    teamLabel.hidden = state.listening.tool?.picksModel === false;
    team.checked = state.team;
    // With nothing selected the field waits for a selection, or for this switch.
    team.disabled = !on && model.mode !== 'select';
    const why = askShut(store.get());
    field.title = why === null ? '' : text(why);
    send.title = field.title;
    add.title = field.title || text('ai.compose.add');
    add.disabled = !on;
    send.disabled = !on || sending || uploading > 0;
  }

  async function addFiles(files: readonly File[]): Promise<void> {
    const taken = files.slice(0, MAX_REQUEST_IMAGES - pictures.length - uploading);
    if (taken.length < files.length) {
      toast(main, text('ai.compose.tooMany', { n: MAX_REQUEST_IMAGES }));
    }
    uploading += taken.length;
    render();
    for (const file of taken) {
      const stored = await uploadImage(ctx, file);
      uploading -= 1;
      // The same picture twice is one file in the draft.
      if (stored !== null && !pictures.some((one) => one.file === stored.file)) {
        const url = await dataUrl(file);
        pictures = [...pictures, { file: stored.file, url }];
        drawPictures();
      }
      render();
    }
  }

  async function submit(): Promise<void> {
    const raw = field.value;
    const prepared = wordsToSend(raw);
    if (prepared === null || !ready() || sending || uploading > 0) return;
    const shown = pictures;
    sending = true;
    render();
    const sent = await deps.send(
      prepared.words,
      shown.map((one) => one.file),
    );
    sending = false;
    if (sent) {
      // What was typed or added meanwhile is the next message's.
      if (field.value === raw) field.value = '';
      pictures = pictures.filter((one) => !shown.includes(one));
      drawPictures();
    } else {
      toast(main, text('ask.notSent'));
    }
    render();
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void submit();
  });
  field.addEventListener('keydown', (event) => {
    if (!isSendKey(event)) return;
    event.preventDefault();
    void submit();
  });
  team.addEventListener('change', () => store.set({ team: team.checked }));
  add.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const files = [...(input.files ?? [])];
    input.value = '';
    void addFiles(files);
  });
  field.addEventListener('paste', (event) => {
    const data = event.clipboardData;
    // Words copied from an office program bring a picture of themselves: they are pasted as words.
    if (!data || data.files.length === 0 || data.types.includes('text/plain')) return;
    event.preventDefault();
    void addFiles([...data.files]);
  });
  form.addEventListener('dragover', (event) => {
    if (ready() && carriesFiles([...(event.dataTransfer?.types ?? [])])) form.dataset.over = '';
  });
  form.addEventListener('dragleave', (event) => {
    if (!(event.relatedTarget instanceof Node) || !form.contains(event.relatedTarget)) {
      delete form.dataset.over;
    }
  });
  // The page itself keeps the browser from opening a dropped file (`insert/file-drop.ts`).
  form.addEventListener('drop', (event) => {
    delete form.dataset.over;
    const files = [...(event.dataTransfer?.files ?? [])];
    if (ready() && files.length > 0) void addFiles(files);
  });

  drawPictures();
  render();
  return { element: form, render, focus: () => field.focus() };
}
