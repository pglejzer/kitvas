// The custom properties `kit verify` reads on a catalog page (`BrowserSession.inspect`).

import type { InspectReport } from '../../ports/browser.ts';

/**
 * Runs in the page: each variable's computed value inside the kit's providers (the first element
 * in `#root`, else `:root`), that value as the browser paints it and as the width it lays out. A
 * canvas pixel is sRGB whatever the notation was, so oklch, hsl and named colours all come back as
 * hex; a hidden probe's width turns a `calc()` into px.
 */
export function readVars(
  names: string[],
): Pick<InspectReport, 'vars' | 'colors' | 'lengths' | 'shadows' | 'easings'> {
  const holder = document.querySelector('#root > *') ?? document.documentElement;
  const style = getComputedStyle(holder);
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const pair = (channel: number): string => channel.toString(16).padStart(2, '0');
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:absolute;visibility:hidden;box-sizing:content-box;padding:0;border:0';
  holder.appendChild(probe);
  const paint = (value: string): string | null => {
    // A value that is no colour would leave the fill style as it was and paint that instead.
    if (value === '' || !CSS.supports('color', value)) return null;
    // The browser's own computed colour keeps the alpha it was given: a canvas pixel premultiplies
    // it and moves the channels of a translucent colour. Only a colour space it does not write as
    // `rgb()` is painted.
    probe.style.color = '';
    probe.style.color = value;
    const computed = /^rgba?\(([^)]*)\)$/.exec(getComputedStyle(probe).color);
    const parts = computed?.[1]?.split(/[\s,/]+/).filter((part) => part !== '') ?? [];
    if (parts.length >= 3) {
      const [red = 0, green = 0, blue = 0, alpha = 1] = parts.map(Number);
      const opaque = `#${pair(red)}${pair(green)}${pair(blue)}`;
      const level = Math.round(alpha * 255);
      return level < 255 ? `${opaque}${pair(level)}` : opaque;
    }
    if (!context) return null;
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0, alpha = 255] = context.getImageData(0, 0, 1, 1).data;
    const opaque = `#${pair(red)}${pair(green)}${pair(blue)}`;
    return alpha < 255 ? `${opaque}${pair(alpha)}` : opaque;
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
    shadows[name] = normalise('boxShadow', value);
    easings[name] = normalise('transitionTimingFunction', value);
  }
  probe.remove();
  return { vars, colors, lengths, shadows, easings };
}
