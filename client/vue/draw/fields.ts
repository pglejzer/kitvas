// The live properties of a host element, set on it as Vue sets them.
// The setting of a property is adapted from Vue's runtime-dom (MIT, (c) 2018-present Yuxi (Evan) You
// and Vue contributors).
import { normalizeStyle } from 'vue';
import type { Values } from '../instance/instance.ts';
import { hyphenate } from '../instance/props.ts';
import { isHandler } from './events.ts';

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

const ARIA = new Set(
  'activedescendant atomic autocomplete braillelabel brailleroledescription busy checked colcount colindex colindextext colspan controls current describedby description details disabled dropeffect errormessage expanded flowto grabbed haspopup hidden invalid keyshortcuts label labelledby level live modal multiline multiselectable orientation owns placeholder posinset pressed readonly relevant required roledescription rowcount rowindex rowindextext rowspan selected setsize sort valuemax valuemin valuenow valuetext'.split(
    ' ',
  ),
);

/** A name after `aria-` that ARIA does not have, which React says is not valid. */
export const isOwnAria = (name: string): boolean =>
  name.startsWith('aria-') && !ARIA.has(name.slice(5));

/** A priority, which React's style does not take: `patchStyle` writes such a declaration. */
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

/** As a sheet names them: `WebkitBoxOrient` is `-webkit-box-orient`. */
const propertiesOf = (style: unknown): Map<string, string> =>
  new Map(
    declarationsOf(style).map(([name, text]) => [
      name.startsWith('--') ? name : hyphenate(name).replace(/^(?=(?:webkit|moz|ms|o)-)/, '-'),
      text,
    ]),
  );

/**
 * React writes the first style, without what has a priority. Each later one is written whole, as Vue
 * does: a part (`background-clip`) stands after its whole (`background`), which took it back.
 */
function patchStyle(el: Element, now: unknown, before: unknown, isFirst: boolean): void {
  const { style } = el as HTMLElement;
  const next = propertiesOf(now);
  const last = propertiesOf(before);
  for (const name of last.keys()) if (!next.has(name)) style.removeProperty(name);
  for (const [name, text] of next) {
    const isImportant = IMPORTANT.test(text);
    // `v-show` may hold `display`.
    if (isFirst ? !isImportant : name === 'display' && last.get(name) === text) continue;
    style.setProperty(
      name,
      text.replace(IMPORTANT, () => ''),
      isImportant ? 'important' : '',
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
  // A bar at 0 is not one without a value, which shows that it runs.
  if (next === 0 && value !== 0) el.removeAttribute(name);
}

export function patchFields(el: Element, now: Values | null, before: Values | null): void {
  const host = el as Host;
  const all = { ...before, ...now };
  for (const key of Object.keys(all)) {
    const value = now?.[key];
    if (key === 'value' || value === before?.[key]) continue;
    if (key === 'true-value') host._trueValue = value;
    else if (key === 'false-value') host._falseValue = value;
    else if (key === 'style') patchStyle(el, value, before?.style, before === null);
    else if (key.startsWith('.')) setProperty(host, key.slice(1), value);
    else if (isNoAddress(key, value)) host.setAttribute(key, '');
    else if (isOwnAria(key)) {
      if (value === null || value === undefined) host.removeAttribute(key);
      else host.setAttribute(key, String(value));
    } else if (isHandler(key)) {
      if (typeof value === 'string') host.setAttribute(key, value);
      else host[key] = value;
    } else if (LIVE.has(key) && key in host) {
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
