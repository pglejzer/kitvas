// The custom properties `kit verify` and the trial of `kit compile` read on a catalog page
// (`BrowserSession.inspect`).

import type { InspectReport } from '../../ports/browser.ts';

/**
 * Runs in the page: the custom properties the page's root holds, whatever put them there (a static
 * sheet, a layer, a sheet written at run time). A property counts when a rule declares it whose
 * selector matches `html` or `body` and not the `head`, so a reset for every element does not. The
 * value is the body's computed one, with each `var()` in it resolved. One that some rule reads as a
 * colour's channels (`rgb(var(--x), 0.5)`) gives that colour. The kit's own `--kit-` names and
 * names with an escaped character are left out.
 */
export function readRootProperties(): InspectReport['root'] {
  const names = new Set<string>();
  /** Each property read as channels to the colour function that reads it. */
  const calls = new Map<string, string>();
  const onRoot = (selector: string): boolean => {
    try {
      return (
        (document.documentElement.matches(selector) || document.body.matches(selector)) &&
        !document.head.matches(selector)
      );
    } catch {
      // A selector the browser refuses matches nothing.
      return false;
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
        if (!onRoot(selectorText)) continue;
        for (const name of Array.from(style)) {
          if (/^--(?!kit-)[\w-]+$/.test(name)) names.add(name);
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
  const style = getComputedStyle(document.body);
  return [...names].flatMap((name): InspectReport['root'] => {
    const value = style.getPropertyValue(name).trim();
    if (value === '') return [];
    const color = `${calls.get(name)}(${value})`;
    return calls.has(name) && CSS.supports('color', color)
      ? [{ name, value: color, channels: true }]
      : [{ name, value }];
  });
}

/**
 * Runs in the page: each variable's computed value inside the kit's providers (the first element
 * in `#root`, else `:root`), that value as the browser paints it and as the width it lays out. A
 * colour comes back as sRGB hex whatever the notation was (the alpha kept, not premultiplied); a
 * hidden probe's width turns a `calc()` into px.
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
  holder.appendChild(probe);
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
    if (value === '' || !CSS.supports('width', value)) return null;
    probe.style.width = value;
    const px = Number.parseFloat(getComputedStyle(probe).width);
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
