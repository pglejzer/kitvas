// The colours a page paints: all of them (`InspectReport.paints`), or, for `Inspect.painted`, what it
// still paints of the colours a theme replaces, the images it draws and the text whose contrast is
// too low (by axe, which is on the page before this runs).

import type { InspectReport, PaintedColor } from '../../ports/inspect.ts';

/** Runs in the page: the distinct text, ground and border colours of the elements with a box. */
export function readPaints(): string[] {
  const paints = new Set<string>();
  for (const element of document.querySelectorAll('body, body *')) {
    if (element.getClientRects().length === 0) continue;
    const style = getComputedStyle(element);
    paints.add(style.color);
    paints.add(style.backgroundColor);
    for (const edge of ['top', 'right', 'bottom', 'left']) {
      paints.add(style.getPropertyValue(`border-${edge}-color`));
    }
  }
  return [...paints];
}

/** Runs in the page. */
export async function readPainted(
  asked: readonly PaintedColor[],
): Promise<Pick<InspectReport, 'stays' | 'images' | 'lowContrast'>> {
  type AxeNode = { element?: Element; any: { data?: { contrastRatio?: number } | null }[] };
  type Axe = {
    run(context: Document, options: object): Promise<{ violations: { nodes: AxeNode[] }[] }>;
  };

  // A 1 x 1 canvas turns a colour in any space (oklch, lab, display-p3) into sRGB bytes.
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const known = new Map<string, string>();
  const bytesOf = (colour: string): string => {
    let bytes = known.get(colour);
    if (bytes === undefined) {
      bytes = '';
      if (context !== null && CSS.supports('color', colour)) {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = colour;
        context.fillRect(0, 0, 1, 1);
        bytes = context.getImageData(0, 0, 1, 1).data.join();
      }
      known.set(colour, bytes);
    }
    return bytes;
  };
  const nameOf = (element: Element): string => [element.localName, ...element.classList].join('.');

  /** The computed values that hold the colours an element or its pseudo-element paints in a role. */
  const valuesOf = (
    style: CSSStyleDeclaration,
    role: string,
    writes: boolean,
    shape: boolean,
  ): string[] => {
    if (role === 'ground') return [style.backgroundColor, style.backgroundImage];
    if (role === 'shadow') return [style.boxShadow, style.textShadow, style.filter];
    if (role === 'text') {
      return [...(writes ? [style.color] : []), ...(shape ? [style.fill, style.stroke] : [])];
    }
    return ['border-top', 'border-right', 'border-bottom', 'border-left', 'outline'].flatMap(
      (edge) =>
        style.getPropertyValue(`${edge}-style`) !== 'none' &&
        Number.parseFloat(style.getPropertyValue(`${edge}-width`)) > 0
          ? [style.getPropertyValue(`${edge}-color`)]
          : [],
    );
  };
  const paints = (values: string[], bytes: string): boolean =>
    values.some((value) =>
      (value.match(/(?:rgba?|lab|lch|oklab|oklch|color)\([^()]*\)/g) ?? []).some(
        (colour) => bytesOf(colour) === bytes,
      ),
    );

  const stays = new Map<string, InspectReport['stays'][number]>();
  const stay = ({ color, role }: PaintedColor, element: string): void => {
    stays.set(`${color} ${role} ${element}`, { color, role, element });
  };
  let images = 0;
  for (const element of document.querySelectorAll('*')) {
    const style = getComputedStyle(element);
    const name = nameOf(element);
    const parent = element.parentElement;
    const open = asked.filter(
      ({ except }) => except === undefined || element.closest(except) === null,
    );
    for (const one of open) {
      if (!one.role.startsWith('--')) continue;
      const value = style.getPropertyValue(one.role).trim();
      const above = parent && getComputedStyle(parent).getPropertyValue(one.role).trim();
      if (value !== above && bytesOf(value) === bytesOf(one.color)) stay(one, name);
    }
    if (element.getClientRects().length === 0 || style.visibility !== 'visible') continue;
    if (element.matches('img, video, canvas, image') || style.backgroundImage.includes('url(')) {
      images += 1;
    }
    const writes =
      element.matches('textarea, select, input:not([type="checkbox"], [type="radio"])') ||
      [...element.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== '',
      );
    const shape = element instanceof SVGGeometryElement;
    const looks = [{ name, style, writes, shape }];
    for (const pseudo of ['::before', '::after']) {
      const drawn = getComputedStyle(element, pseudo);
      if (drawn.display === 'none' || ['none', 'normal'].includes(drawn.content)) continue;
      const wrote = drawn.content !== '""';
      looks.push({ name: `${name}${pseudo}`, style: drawn, writes: wrote, shape: false });
    }
    for (const look of looks) {
      for (const one of open) {
        if (one.role.startsWith('--')) continue;
        const values = valuesOf(look.style, one.role, look.writes, look.shape);
        if (paints(values, bytesOf(one.color))) stay(one, look.name);
      }
    }
  }

  const { axe } = window as unknown as { axe: Axe };
  const { violations } = await axe.run(document, {
    runOnly: { type: 'rule', values: ['color-contrast'] },
    elementRef: true,
    preload: false,
    resultTypes: ['violations'],
  });
  const lowContrast = violations.flatMap(({ nodes }) =>
    nodes.flatMap((node) => {
      const { element } = node;
      const ratio = node.any[0]?.data?.contrastRatio;
      if (element === undefined || ratio === undefined) return [];
      const text = (element.textContent ?? '').replace(/\s+/g, () => ' ').trim();
      return [{ element: nameOf(element), ratio, text: text.slice(0, 80) }];
    }),
  );
  return { stays: [...stays.values()], images, lowContrast };
}
