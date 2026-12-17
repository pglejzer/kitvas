// A console message of a page as a person reads it; a visit and an inspect both report them.

import { consoleText, formatConsole } from '../../domain/page/page.ts';

type ConsoleMessage = import('playwright-core').ConsoleMessage;

/** Runs in the page: one console argument as text. */
function argumentText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Error) return String(value);
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

/**
 * A console message as a person reads it. One written as a format string (`%s`, `%d`, `%i`, `%f`,
 * `%o`, `%O`, `%c`) is filled in from its arguments, because the browser's text keeps the format
 * string whole.
 */
export async function consoleLine(message: ConsoleMessage): Promise<string> {
  const text = message.text();
  if (!/%[sdifoOc]/.test(text)) return consoleText(text);
  try {
    const values = await Promise.all(message.args().map((arg) => arg.evaluate(argumentText)));
    const [first, ...rest] = values;
    return first === undefined ? consoleText(text) : consoleText(formatConsole(first, rest));
  } catch {
    return consoleText(text);
  }
}
