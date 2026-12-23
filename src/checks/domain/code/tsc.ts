// The types check: what tsc prints, and the findings it makes. The tsconfig it reads is
// `typesConfig` of the shared module.

import { type RawFinding, toolText } from '../findings/finding.ts';
import type { IdEntry } from './ids.ts';

export type ToolMessage = {
  /** As tsc prints it, relative to where it ran, with forward slashes. */
  file: string | null;
  line: number;
  column: number;
  /** `TS2322`. */
  code: string;
  text: string;
};

const AT_FILE = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/;
const GLOBAL = /^error (TS\d+): (.*)$/;

/** The errors of `tsc --pretty false`. Indented lines continue the message above them. */
export function parseTscOutput(output: string): ToolMessage[] {
  const messages: ToolMessage[] = [];
  for (const line of output.split(/\r?\n/)) {
    const located = AT_FILE.exec(line);
    if (located) {
      messages.push({
        file: (located[1] ?? '').split('\\').join('/'),
        line: Number(located[2]),
        column: Number(located[3]),
        code: located[4] ?? '',
        text: located[5] ?? '',
      });
      continue;
    }
    const global = GLOBAL.exec(line);
    if (global) {
      messages.push({
        file: null,
        line: 0,
        column: 0,
        code: global[1] ?? '',
        text: global[2] ?? '',
      });
      continue;
    }
    const last = messages.at(-1);
    if (last && /^\s+\S/.test(line)) last.text += `\n${line.trim()}`;
  }
  return messages;
}

/** The element that starts nearest before a place in a file: the one a message there is about. */
export function elementAt(
  ids: IdEntry[],
  file: string,
  line: number,
  column: number,
): string | null {
  let best: IdEntry | undefined;
  for (const entry of ids) {
    if (entry.file !== file) continue;
    const before = entry.line < line || (entry.line === line && entry.column <= column);
    if (!before) continue;
    const later =
      !best || entry.line > best.line || (entry.line === best.line && entry.column > best.column);
    if (later) best = entry;
  }
  return best?.id ?? null;
}

const inDraft = (message: ToolMessage): boolean => message.file?.startsWith('src/') === true;

/**
 * `onlyDraft` is for project kits: messages inside the kit's or the project's files are left to
 * `kit verify`, so only the draft's own messages and those without a file are kept.
 */
export function typeFindings(
  messages: ToolMessage[],
  ids: IdEntry[],
  options: { onlyDraft?: boolean } = {},
): RawFinding[] {
  const kept = options.onlyDraft
    ? messages.filter((message) => message.file === null || inDraft(message))
    : messages;
  return kept.map((message) => {
    const own = inDraft(message);
    return {
      check: 'types',
      rule: `types/${message.code}`,
      severity: own ? 'fix' : 'review',
      file: message.file,
      line: message.line,
      column: message.column,
      element:
        own && message.file ? elementAt(ids, message.file, message.line, message.column) : null,
      message: toolText(message.text),
      hint: { key: 'checkHint.types', params: {} },
      states: [],
      widths: [],
    };
  });
}
