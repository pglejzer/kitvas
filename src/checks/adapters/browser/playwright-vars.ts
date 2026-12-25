// The custom properties `kit verify` and the trial of `kit compile` read on a catalog page
// (`BrowserSession.inspect`).

import type { InspectReport } from '../../ports/browser.ts';

/**
 * Runs in the page: the custom properties of its theme, whatever put them there (a static sheet, a
 * layer, a sheet written at run time). A property counts when a rule declares it whose selector
 * matches `html` or `body` and not the `head`, so a reset for every element does not; after those,
 * the ones of each rule that sets nothing else and whose selector an element of the page matches (a
 * theme on a class). The value is the one computed there, with each `var()` in it resolved and a
 * `calc()` of px and rem or a `color-mix()` calculated. One that some rule reads as a colour's channels
 * (`rgb(var(--x), 0.5)`) gives that colour. The kit's own
 * `--kit-` names and names with an escaped character are left out.
 */
export function readRootProperties(): InspectReport['root'] {
  const onRoot = new Set<string>();
  /** Each property of a theme on a class to an element that holds it. */
  const onClass = new Map<string, Element>();
  /** Each property read as channels to the colour function that reads it. */
  const calls = new Map<string, string>();
  /** The element whose theme a rule of `selector` sets: the body for one of the root, else the first it matches. */
  const holderOf = (selector: string): Element | null => {
    try {
      if (document.head.matches(selector)) return null;
      const root = document.documentElement.matches(selector) || document.body.matches(selector);
      return root ? document.body : document.body.querySelector(selector);
    } catch {
      // A selector the browser refuses matches nothing.
      return null;
    }
  };
  const read = (rules: CSSRuleList): void => {
    for (const rule of Array.from(rules)) {
      if ('selectorText' in rule && 'style' in rule) {
        // The text holds the rules nested in this one too; those are never for the root alone.
        const { selectorText, style, cssText } = rule as CSSStyleRule;
        for (const [, call = '', name = ''] of cssText.matchAll(
          /\b(rgb|hsl)a?\(\s*var\(\s*(--[\w-]+)\s*\)/g,
        )) {
          calls.set(name, call);
        }
        const holder = holderOf(selectorText);
        const set = Array.from(style);
        const theme = holder === document.body || set.every((name) => name.startsWith('--'));
        if (holder === null || !theme) continue;
        for (const name of set) {
          if (!/^--(?!kit-)[\w-]+$/.test(name)) continue;
          if (holder === document.body) onRoot.add(name);
          else if (!onClass.has(name)) onClass.set(name, holder);
        }
      } else if ('cssRules' in rule) {
        read(rule.cssRules as CSSRuleList);
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      read(sheet.cssRules);
    } catch {
      // A sheet of another origin cannot be read.
    }
  }
  const probe = document.body.appendChild(document.createElement('div'));
  /** `value` as the browser calculates it: a length no place on the page changes, a shadow or a colour. */
  const calculated = (value: string): string => {
    if (!/calc\(|color-mix\(/.test(value)) return value;
    const property = ['margin-left', 'box-shadow', 'color'].find((one) => CSS.supports(one, value));
    if (property === undefined) return value;
    if (property === 'margin-left' && /\d(?!px|rem)[a-z%]/i.test(value)) return value;
    probe.style.setProperty(property, value);
    return getComputedStyle(probe).getPropertyValue(property);
  };
  const propertyOf = (name: string, holder: Element): InspectReport['root'] => {
    const value = calculated(getComputedStyle(holder).getPropertyValue(name).trim());
    if (value === '') return [];
    const color = `${calls.get(name)}(${value})`;
    if (calls.has(name) && CSS.supports('color', color)) {
      return [{ name, value: color, valueOnly: true }];
    }
    return [holder === document.body ? { name, value } : { name, value, valueOnly: true }];
  };
  const properties = [
    ...[...onRoot].flatMap((name) => propertyOf(name, document.body)),
    ...[...onClass].flatMap(([name, holder]) => (onRoot.has(name) ? [] : propertyOf(name, holder))),
  ];
  probe.remove();
  return properties;
}

/**
 * Runs in the page: each variable's computed value inside the kit's providers (the first element
 * in `#root`, else `:root`), that value as the browser paints it and as the margin it lays out,
 * which may be below zero. A
 * colour comes back as sRGB hex whatever the notation was (the alpha kept, not premultiplied); a
 * hidden probe's margin turns a `calc()` into px.
 */
export function readVars(
  names: string[],
): Pick<InspectReport, 'vars' | 'colors' | 'lengths' | 'shadows' | 'easings'> {
  const holder = document.querySelector('#root > *') ?? document.documentElement;
  const style = getComputedStyle(holder);
  const pair = (channel: number): string => channel.toString(16).padStart(2, '0');
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:absolute;visibility:hidden;box-sizing:content-box;padding:0;border:0';
  // What stands under an element with its own tree is drawn only where that tree gives it a slot.
  (holder.shadowRoot ?? holder).appendChild(probe);
  const paint = (value: string): string | null => {
    // A value that is no colour would leave the fill style as it was and paint that instead.
    if (value === '' || !CSS.supports('color', value)) return null;
    // The browser's own computed colour keeps the alpha it was given. One it does not write as
    // `rgb()` (oklch, lab) is mixed in sRGB with nothing, which computes to `color(srgb r g b / a)`
    // with float channels and the alpha kept.
    const computedOf = (css: string): string => {
      probe.style.color = '';
      probe.style.color = css;
      return getComputedStyle(probe).color;
    };
    let computed = computedOf(value);
    let scale = 1;
    if (!/^rgba?\(/.test(computed)) {
      computed = computedOf(`color-mix(in srgb, ${value} 100%, transparent 0%)`);
      scale = 255;
    }
    const parts = /^(?:rgba?|color\(srgb)[\s(]*([^)]*)\)$/.exec(computed)?.[1]?.split(/[\s,/]+/);
    const numbers = (parts ?? []).filter((part) => part !== '').map(Number);
    if (numbers.length < 3 || numbers.some(Number.isNaN)) return null;
    const [red = 0, green = 0, blue = 0, alpha = 1] = numbers;
    const hold = (channel: number): number =>
      Math.min(255, Math.max(0, Math.round(channel * scale)));
    const opaque = `#${pair(hold(red))}${pair(hold(green))}${pair(hold(blue))}`;
    const level = Math.round(alpha * 255);
    return level < 255 ? `${opaque}${pair(level)}` : opaque;
  };
  /** The value as the browser computes `property`; null when the property does not take it. */
  const normalise = (property: 'boxShadow' | 'transitionTimingFunction', value: string) => {
    const name = property === 'boxShadow' ? 'box-shadow' : 'transition-timing-function';
    if (value === '' || !CSS.supports(name, value)) return null;
    probe.style[property] = '';
    probe.style[property] = value;
    return getComputedStyle(probe)[property];
  };
  const measure = (value: string): number | null => {
    if (value === '' || !CSS.supports('margin-left', value)) return null;
    probe.style.marginLeft = value;
    const px = Number.parseFloat(getComputedStyle(probe).marginLeft);
    return Number.isFinite(px) ? px : null;
  };
  const vars: Record<string, string> = {};
  const colors: Record<string, string | null> = {};
  const lengths: Record<string, number | null> = {};
  const shadows: Record<string, string | null> = {};
  const easings: Record<string, string | null> = {};
  for (const name of names) {
    const value = style.getPropertyValue(name).trim();
    vars[name] = value;
    colors[name] = paint(value);
    lengths[name] = measure(value);
    // A colour the browser does not compute as `rgb()` (a mix, another space) goes in hex.
    shadows[name] =
      normalise('boxShadow', value)?.replace(
        /\b(?!rgba?\()[a-z]+\([^()]*\)/g,
        (color) => paint(color) ?? color,
      ) ?? null;
    easings[name] = normalise('transitionTimingFunction', value);
  }
  probe.remove();
  return { vars, colors, lengths, shadows, easings };
}
