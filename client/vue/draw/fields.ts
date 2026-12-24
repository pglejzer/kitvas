// The live properties of a host element, set on it as Vue sets them.
// The setting of a property is adapted from Vue's runtime-dom (MIT, (c) 2018-present Yuxi (Evan) You
// and Vue contributors).
import { normalizeStyle } from 'vue';
import type { Values } from '../instance/instance.ts';
import { hyphenate } from '../instance/props.ts';

/** Properties no attribute stands for: React is not given them. */
export const PROPERTY_ONLY = new Set(
  'indeterminate volume currentTime playbackRate scrollTop scrollLeft srcObject'.split(' '),
);

// What React's attributes do not keep in step. Other names are left to React: a second write of an
// address would load it again.
const LIVE = new Set(['autofocus', 'checked', 'selected', 'muted', 'multiple', ...PROPERTY_ONLY]);

/** An empty address, which React leaves out: a picture with one must tell that it failed. */
export const isNoAddress = (name: string, value: unknown): boolean =>
  value === '' && (name === 'src' || name === 'href');

/** A priority, which React's style does not take: `patchFields` writes such a declaration. */
export const IMPORTANT = /\s*!important$/;

/** A `style` as its declarations, a name as it is given and its value as text. */
export function declarationsOf(style: unknown): [string, string][] {
  return Object.entries((normalizeStyle([style]) ?? {}) as Values).flatMap(
    ([name, held]): [string, string][] => {
      // Of several values the browser keeps the last it can read.
      const last: unknown = Array.isArray(held) ? held.at(-1) : held;
      return last === null || last === undefined || last === '' ? [] : [[name, String(last)]];
    },
  );
}

const propertiesOf = (style: unknown): Map<string, string> =>
  new Map(
    declarationsOf(style).map(([name, text]) => [
      name.startsWith('--') ? name : hyphenate(name),
      text,
    ]),
  );

function patchPriority(el: Element, now: unknown, before: unknown): void {
  const { style } = el as HTMLElement;
  const next = propertiesOf(now);
  for (const [name, text] of propertiesOf(before)) {
    // One still there with no priority is React's to write, and it has.
    if (IMPORTANT.test(text) && !next.has(name)) style.removeProperty(name);
  }
  for (const [name, text] of next) {
    if (!IMPORTANT.test(text)) continue;
    style.setProperty(
      name,
      text.replace(IMPORTANT, () => ''),
      'important',
    );
  }
}

type Host = Element & Record<string, unknown>;

function setValue(el: Host, value: unknown): void {
  const old = el.tagName === 'OPTION' ? (el.getAttribute('value') ?? '') : el.value;
  const empty = el.type === 'checkbox' ? 'on' : '';
  const next = value === null || value === undefined ? empty : String(value);
  if (old !== next || !('_value' in el)) el.value = next;
  if (value === null || value === undefined) el.removeAttribute('value');
  el._value = value;
}

function setProperty(el: Host, name: string, value: unknown): void {
  let next = value;
  if (next === '' || next === null || next === undefined) {
    const kind = typeof el[name];
    if (kind === 'boolean') next = value === '';
    else if (kind === 'string') next = '';
    else if (kind === 'number') next = 0;
  }
  el[name] = next;
}

export function patchFields(el: Element, now: Values | null, before: Values | null): void {
  const host = el as Host;
  const all = { ...before, ...now };
  for (const key of Object.keys(all)) {
    const value = now?.[key];
    if (key === 'value' || value === before?.[key]) continue;
    if (key === 'true-value') host._trueValue = value;
    else if (key === 'false-value') host._falseValue = value;
    else if (key === 'style') patchPriority(el, value, before?.style);
    else if (key.startsWith('.')) setProperty(host, key.slice(1), value);
    else if (isNoAddress(key, value)) host.setAttribute(key, '');
    else if (LIVE.has(key) && key in host) {
      setProperty(host, key, value);
      // React is not given `selected`, so its attribute is written here.
      if (key === 'selected') host.toggleAttribute(key, Boolean(value) || value === '');
    }
  }
  // Last, and on every draw: it depends on the others, and the person may have typed.
  if (!('value' in all) || !('value' in host)) return;
  // A progress bar's value is a number, with no kept `_value`.
  if (host.tagName === 'PROGRESS') setProperty(host, 'value', now?.value);
  else setValue(host, now?.value);
}
