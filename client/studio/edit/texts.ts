// The editor's texts, handed over by the page in `#edit-texts` (src/studio/pages/editor/edit-panel.ts).
// A key the page did not send shows as the key itself, so a missing text is easy to see.
//
// The AI tool that answers has its own name, which the page learns only while it runs: `{ai}` in a
// text is filled with it here, so no panel has to know it.

import { type Text, textsOf } from '../shell/texts-of.ts';

const read = textsOf('edit-texts');

let tool: string | null = null;

/** The name of the tool that listens, with every listening state read; `null`: none was seen. */
export function setAiName(name: string | null): void {
  tool = name;
}

/** The tool's name as the texts say it. */
export const aiName = (): string => tool ?? read('ai.nobody');

/** `text('session.open', { version: 4 })`: the short key under `studio.edit.`, with `{name}` filled. */
export const text: Text = (key, params) => read(key, { ai: aiName(), ...params });
