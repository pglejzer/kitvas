// Runs in the page: the modules a person would name there (a card, a list row, a buy panel), for
// `rework` (ADR 0045), told by structure, boxes and computed styles, never by a class name or an id.
//
// Repeated: three or more children of one parent with the same tree of tags and the same kinds of
// parts. Single: an element with an edge of its own. Both hold two kinds of parts and some text, are
// narrower than the page and no taller than the window, and hold no repeated cards themselves: what
// holds those is the place they stand in. The outermost one counts, and nothing inside it does.
//
// Everything here is serialized into the page: it uses no name from outside the function but the
// tools the facts walk left on `window.__KITVAS_TOOLS__` (`playwright-facts-walk.ts`).

import type { Box } from '../../domain/page/facts.ts';
import type { ModuleMeasures, PageModule } from '../../domain/rework/modules.ts';
import type { FactsWindow } from './playwright-facts-walk.ts';

/** A module and where it stands, in whole px of the page. */
export type FoundModule = { module: PageModule; box: Box };

export function readModules(options: { max: number; parts: number }): FoundModule[] {
  const tools = (window as unknown as FactsWindow).__KITVAS_TOOLS__;
  if (tools === undefined) return [];
  type Part = ModuleMeasures['parts'][number];

  /** The least room of a single module. */
  const MIN_WIDTH = 160;
  const MIN_HEIGHT = 80;
  /** A picture drawn smaller than this both ways is an icon. */
  const MIN_PICTURE = 48;
  /** Text this many times the body's size is a heading, whatever its tag. */
  const LARGE = 1.5;
  /** Children this deep are compared to tell whether two elements are built alike. */
  const DEPTH = 3;
  const HEADING = 'h1, h2, h3, h4, h5, h6, [role="heading"]';
  const PICTURE = 'img, svg, video, canvas, iframe, [role="img"]';
  const PRESSED = ['submit', 'button', 'reset', 'image'].map((type) => `input[type="${type}"]`);
  const ACTION = `a[href], button, summary, [role="button"], [role="link"], ${PRESSED.join(', ')}`;
  const FIELD = 'input, select, textarea';
  const OUT =
    'dialog, [role="dialog"], [role="alertdialog"], [role="banner"], [role="contentinfo"]';
  const SECTIONING = 'article, aside, main, nav, section';
  const SIDES = ['top', 'right', 'bottom', 'left'];

  const pageWidth = document.documentElement.scrollWidth;
  const pageHeight = document.documentElement.scrollHeight;
  const px = (value: string): number => Number.parseFloat(value) || 0;
  const whole = (value: string): number => Math.round(px(value));
  const clean = (text: string): string => text.replace(/\s+/g, ' ').trim().slice(0, 120);
  const textOf = (element: Element): string =>
    // biome-ignore lint/performance/useDomNodeTextContent: innerText leaves hidden text out, textContent would count it
    element instanceof HTMLElement ? clean(element.innerText) : '';
  /** Every read of an element is kept: the same one is asked at each level above it. */
  const once = <T>(read: (element: Element) => T): ((element: Element) => T) => {
    const known = new Map<Element, T>();
    return (element) => {
      const kept = known.get(element);
      if (kept !== undefined) return kept;
      const value = read(element);
      known.set(element, value);
      return value;
    };
  };
  const styleOf = once((element) => getComputedStyle(element));
  const boxOf = once((element): Box => {
    const [x, y, width, height] = tools.box(element);
    return [Math.round(x), Math.round(y), Math.round(width), Math.round(height)];
  });
  /** `#rrggbb`, with its alpha only when it is not opaque; null when nothing is painted. */
  const colourOf = (value: string): string | null => {
    const hex = tools.paint(value);
    const alpha = hex.slice(7);
    if (alpha === '' || alpha === '00') return null;
    return alpha === 'ff' ? hex.slice(0, 7) : hex;
  };

  /** The page's header or footer, a dialog, or a box that floats over the page. */
  const isOut = (element: Element): boolean =>
    element.matches(OUT) ||
    styleOf(element).position === 'fixed' ||
    (element.matches('header:not([role]), footer:not([role])') &&
      !element.parentElement?.closest(SECTIONING));
  /** The children drawn on the page; one with no box of its own gives its children. */
  const kidsOf: (element: Element) => Element[] = once((element) => {
    if (element.matches(PICTURE)) return [];
    // Never `element.children`: on a form, a field named `children` answers in its place.
    return Array.from(element.querySelectorAll(':scope > *')).flatMap((child) => {
      const style = styleOf(child);
      if (style.display === 'none' || isOut(child)) return [];
      const { width, height } = child.getBoundingClientRect();
      if (style.display === 'contents' || width === 0 || height === 0) return kidsOf(child);
      const seen = child.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      return seen && !tools.hidden(child) ? [child] : [];
    });
  });

  const hasOwnText = (element: Element): boolean =>
    Array.from(element.childNodes).some(
      (node) => node.nodeType === Node.TEXT_NODE && /[\p{L}\p{N}]/u.test(node.nodeValue ?? ''),
    );
  const isRoomy = (element: Element): boolean => {
    const [, , width, height] = boxOf(element);
    return width >= MIN_WIDTH && height >= MIN_HEIGHT;
  };
  const isPicture = (part: Part): boolean => part.kind === 'picture';

  /**
   * What an element is as one part; null when it only holds others. A link or a button that holds a
   * heading, a picture or, with a card's room, several texts is a card, not an action.
   */
  const kindOf: (element: Element) => Part['kind'] | 'icon' | null = once((element) => {
    if (element.matches(HEADING)) return 'heading';
    const [, , width, height] = boxOf(element);
    const drawn = width < MIN_PICTURE && height < MIN_PICTURE ? 'icon' : 'picture';
    if (element.matches(PICTURE)) return drawn;
    if (element.matches(ACTION)) {
      const inside = insideOf(element);
      const card =
        inside.some((part) => part.kind === 'heading' || isPicture(part)) ||
        (inside.length > 1 && isRoomy(element));
      return card ? null : 'action';
    }
    if (element.matches(FIELD)) return 'field';
    const style = styleOf(element);
    if (style.backgroundImage.includes('url(') && textOf(element) === '') return drawn;
    const large = px(style.fontSize) >= LARGE * px(styleOf(document.body).fontSize);
    return large && hasOwnText(element) ? 'heading' : null;
  });
  const partOf = (element: Element, kind: Part['kind']): Part => {
    const [, , width, height] = boxOf(element);
    const part: Part = { kind, size: [width, height] };
    if (kind === 'picture') return part;
    const style = styleOf(element);
    part.fontSize = whole(style.fontSize);
    part.weight = whole(style.fontWeight);
    const colour = colourOf(style.color);
    if (colour !== null) part.colour = colour;
    return part;
  };
  const partsOf: (element: Element) => Part[] = once((element) => {
    const kind = kindOf(element);
    if (kind === 'icon') return [];
    return kind === null ? insideOf(element) : [partOf(element, kind)];
  });
  /** The parts inside; words with inline words or links among them are one text. */
  const insideOf: (element: Element) => Part[] = once((element) => {
    const kids = kidsOf(element);
    if (!hasOwnText(element)) return kids.flatMap(partsOf);
    const apart = kids.filter(
      (kid) => styleOf(kid).display !== 'inline' || partsOf(kid).some(isPicture),
    );
    return [partOf(element, 'text'), ...apart.flatMap(partsOf)];
  });

  /** The visible line on each side, `1px solid #cccccc`; '' for none. */
  const linesOf = (element: Element): string[] =>
    SIDES.map((side) => {
      const read = (name: string): string =>
        styleOf(element).getPropertyValue(`border-${side}-${name}`);
      const colour = colourOf(read('color'));
      const none = ['none', 'hidden'].includes(read('style')) || px(read('width')) === 0;
      if (none || colour === null) return '';
      return `${Math.max(1, whole(read('width')))}px ${read('style')} ${colour}`;
    });
  const borderOf = (element: Element): string | null => {
    const lines = linesOf(element);
    const [first = ''] = lines;
    if (lines.every((line) => line === first)) return first === '' ? null : first;
    return lines.flatMap((line, at) => (line === '' ? [] : [`${SIDES[at]} ${line}`])).join(', ');
  };
  /** The layers of the shadow that show outside the box. */
  const shadowOf = (element: Element): string | null => {
    const layers = styleOf(element)
      .boxShadow.split(/,(?![^(]*\))/)
      .map((layer) => layer.trim())
      .filter((layer) => {
        const lengths = layer.match(/-?[\d.]+px/g) ?? [];
        if (layer.includes('inset') || lengths.every((length) => px(length) === 0)) return false;
        return colourOf(layer.replace(/(?:\s*-?[\d.]+px)+$/, '')) !== null;
      });
    return layers.length === 0 ? null : layers.join(', ');
  };
  const hasEdge = once((element): boolean => {
    if (linesOf(element).every((line) => line !== '') || shadowOf(element) !== null) return true;
    const under = element.parentElement;
    return under !== null && tools.ground(element) !== tools.ground(under);
  });

  /** The one child of an element with nothing else in it. */
  const onlyKid = (element: Element): Element | undefined => {
    const kids = kidsOf(element);
    return kids.length === 1 && !hasOwnText(element) ? kids[0] : undefined;
  };
  /** The child takes all the room inside its parent's border. */
  const fills = (kid: Element, element: Element): boolean => {
    const [x, y, width, height] = tools.box(element);
    const [kidX, kidY, kidWidth, kidHeight] = tools.box(kid);
    const [top = 0, right = 0, bottom = 0, left = 0] = SIDES.map((side) =>
      px(styleOf(element).getPropertyValue(`border-${side}-width`)),
    );
    return [
      kidX - x - left,
      kidY - y - top,
      kidWidth - width + left + right,
      kidHeight - height + top + bottom,
    ].every((gap) => Math.abs(gap) <= 1);
  };
  /** The element a wrapper stands for: its one child when that has the edge, or the same box. */
  const coreOf: (element: Element) => Element = once((element) => {
    const only = onlyKid(element);
    if (only === undefined || hasEdge(element)) return element;
    const core = coreOf(only);
    return hasEdge(core) || fills(only, element) ? core : element;
  });
  /** The element and each only child that fills the one above: their look is one look. */
  const runOf = (element: Element): Element[] => {
    const only = onlyKid(element);
    return only !== undefined && fills(only, element) ? [element, ...runOf(only)] : [element];
  };

  const kindsOf = (element: Element): string[] => {
    const parts = partsOf(element);
    const kinds = new Set<string>(parts.map((part) => part.kind));
    kinds.delete('field');
    if (parts.length > 1 && runOf(coreOf(element)).some((one) => one.matches(ACTION))) {
      kinds.add('action');
    }
    return [...kinds].sort();
  };
  /**
   * The tree of tags with the parts in it. Plain text is left out, and the same thing again is told
   * once, so one more line or one more tag on a card leaves it built alike.
   */
  const shapeOf = (element: Element, depth: number): string => {
    const kind = kindOf(element);
    if (kind !== null) return kind === 'icon' ? '' : `${element.localName}:${kind}`;
    if (depth === 0) return '';
    const inside = kidsOf(element)
      .map((kid) => shapeOf(kid, depth - 1))
      .filter((shape) => shape !== '')
      .filter((shape, at, all) => shape !== all[at - 1]);
    return inside.length === 0 ? '' : `${element.localName}(${inside.join(' ')})`;
  };
  const alikeOf = once((element) => {
    const kinds = kindsOf(element).filter((kind) => kind !== 'text');
    return `${element.localName} ${shapeOf(element, DEPTH)} ${kinds.join(' ')}`;
  });

  const isModule = (element: Element): boolean => {
    const [x, y, width, height] = boxOf(coreOf(element));
    return (
      width < pageWidth - 8 &&
      height <= window.innerHeight &&
      x >= 0 &&
      y >= 0 &&
      x + width <= pageWidth &&
      y + height <= pageHeight &&
      kindsOf(element).length > 1 &&
      textOf(element) !== '' &&
      !holdsCards(element)
    );
  };
  /** The repeated modules among the children: three or more built alike, of one width. */
  const groupsOf: (element: Element) => Element[][] = once((element) => {
    const groups: Element[][] = [];
    for (const kid of kidsOf(element)) {
      const group = groups.find(
        ([first]) =>
          first !== undefined &&
          alikeOf(first) === alikeOf(kid) &&
          Math.abs(boxOf(first)[2] - boxOf(kid)[2]) <= 2,
      );
      if (group === undefined) groups.push([kid]);
      else group.push(kid);
    }
    return groups.filter(([first, ...rest]) => {
      if (first === undefined || rest.length < 2) return false;
      const [, , width, height] = boxOf(coreOf(first));
      return width * height >= MIN_WIDTH * MIN_HEIGHT && isModule(first);
    });
  });
  const holdsCards: (element: Element) => boolean = once(
    (element) =>
      groupsOf(element).some(([first]) => first !== undefined && isRoomy(coreOf(first))) ||
      kidsOf(element).some(holdsCards),
  );

  const measure = (element: Element): ModuleMeasures => {
    const core = coreOf(element);
    const run = runOf(core);
    const inner = styleOf(run.at(-1) ?? core);
    const first = <T>(read: (one: Element) => T | null): T | null =>
      run.map(read).find((value) => value !== null) ?? null;
    const [, , width, height] = boxOf(core);
    const radius = (one: Element): number | null => {
      const corner = styleOf(one).borderTopLeftRadius;
      const size = corner.endsWith('%') ? (px(corner) * width) / 100 : px(corner);
      return Math.round(size) || null;
    };
    const layout = (): ModuleMeasures['layout'] => {
      if (inner.display.includes('grid')) return 'grid';
      if (!inner.display.includes('flex')) return 'block';
      return inner.flexDirection.startsWith('column') ? 'column' : 'row';
    };
    return {
      size: [width, height],
      padding: [
        whole(inner.paddingTop),
        whole(inner.paddingRight),
        whole(inner.paddingBottom),
        whole(inner.paddingLeft),
      ],
      gap: [whole(inner.rowGap), whole(inner.columnGap)],
      layout: layout(),
      ground: first((one) => colourOf(styleOf(one).backgroundColor)),
      border: first(borderOf),
      radius: first(radius) ?? 0,
      shadow: first(shadowOf),
      parts: partsOf(element).slice(0, options.parts),
    };
  };
  /** How many stand beside the first one, and the space to the next row and the next column. */
  const spread = (members: Element[]): Pick<ModuleMeasures, 'columns' | 'between'> => {
    const boxes = members.map((member) => boxOf(coreOf(member)));
    const [, top, , tall] = boxes[0] ?? [0, 0, 0, 0];
    const row = boxes
      .filter(([, y, , height]) => y < top + tall && y + height > top)
      .sort(([a], [b]) => a - b);
    const bottom = Math.max(...row.map(([, y, , height]) => y + height));
    const below = boxes.map(([, y]) => y).filter((y) => y >= bottom);
    const [left, right] = row;
    return {
      columns: row.length,
      between: [
        below.length === 0 ? 0 : Math.min(...below) - bottom,
        left && right ? Math.max(0, right[0] - left[0] - left[2]) : 0,
      ],
    };
  };

  const taken: Element[] = [];
  const headings = Array.from(document.querySelectorAll(HEADING));
  /** The last heading before the module that is in no module, else the module's own first words. */
  const nearOf = (element: Element): string => {
    const above = headings.filter(
      (heading) =>
        (heading.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 &&
        clean(heading.textContent ?? '') !== '' &&
        !taken.some((module) => module.contains(heading)),
    );
    return clean(above.at(-1)?.textContent ?? '') || textOf(element);
  };

  const found: (Omit<PageModule, 'id' | 'picture'> & { box: Box })[] = [];
  const add = (members: Element[], element: Element): void => {
    taken.push(...members);
    const repeated = members.length > 1;
    found.push({
      kind: repeated ? 'repeated' : 'single',
      count: members.length,
      near: nearOf(element),
      measures: { ...measure(element), ...(repeated ? spread(members) : {}) },
      box: boxOf(coreOf(element)),
    });
  };
  const walk = (element: Element): void => {
    const groups = groupsOf(element);
    for (const kid of kidsOf(element)) {
      const group = groups.find((members) => members.includes(kid));
      if (group !== undefined) {
        if (group[0] === kid) add(group, kid);
      } else if (kindOf(kid) === null) {
        const core = coreOf(kid);
        if (hasEdge(core) && isRoomy(core) && isModule(kid)) add([kid], kid);
        else walk(kid);
      }
    }
  };
  walk(document.body);

  return found
    .sort((a, b) => a.box[1] - b.box[1] || a.box[0] - b.box[0])
    .slice(0, options.max)
    .map(({ box, ...module }, at) => {
      const id = `module-${at + 1}`;
      return { module: { id, ...module, picture: `modules/${id}.png` }, box };
    });
}
