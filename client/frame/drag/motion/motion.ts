// A state switch with motion. Elements that kept their id glide from where they were seen to
// where they are laid out now (FLIP); new ones, and ones with other words or pictures, fade in.
// With less motion asked for, too many changes, most of what is in sight new, or more marked
// elements than a switch measures (`MAX_MEASURED`), the prototype's root only fades. The
// arithmetic is in `flip.ts`.

import { boxOf, touches } from '../../page/rect.ts';
import {
  type Box,
  EASING,
  type Entry,
  FADE_MS,
  MOTION_MS,
  motionKind,
  planMotion,
  prefersLessMotion,
  stepTransform,
} from './flip.ts';

/** Elements that make a box even when their `display` is inline. */
const REPLACED = new Set([
  'img',
  'video',
  'canvas',
  'iframe',
  'embed',
  'object',
  'svg',
  'input',
  'select',
  'textarea',
  'button',
]);

export type Motion = {
  /** Calls `render`, which must update the DOM before it returns, and animates the change. */
  change(render: () => void): Promise<void>;
};

/**
 * More marked elements than this are not measured, and the root fades: measuring is what a switch
 * may spend 100 ms on before its first frame. It took up to 60 ms at 3,248 marked elements
 * (plan 32, headless Edge), which is about 92 ms at 5,000.
 */
export const MAX_MEASURED = 5000;

type Keyed = { element: Element; key: string };

/**
 * The `[data-ks]` elements with a key that tells elements of one id apart: `<id>#<n>`.
 * `undefined` for more of them than `MAX_MEASURED`: they are counted before one is measured.
 */
function keyed(): Keyed[] | undefined {
  const marked = document.querySelectorAll('[data-ks]');
  if (marked.length > MAX_MEASURED) return undefined;
  const seen = new Map<string, number>();
  const list: Keyed[] = [];
  for (const element of marked) {
    const id = element.getAttribute('data-ks') ?? '';
    const count = seen.get(id) ?? 0;
    seen.set(id, count + 1);
    list.push({ element, key: `${id}#${count}` });
  }
  return list;
}

/** `Node.ELEMENT_NODE` and `Node.TEXT_NODE`: the tests of this file have no `Node`. */
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

/**
 * The words and pictures an element shows as its own: down to the next marked element, since a
 * component marks only its root.
 */
function contentOf(element: Element): string {
  let content = element.getAttribute('src') ?? '';
  for (const node of element.childNodes) {
    if (node.nodeType === TEXT_NODE) content += node.nodeValue;
    else if (node.nodeType === ELEMENT_NODE) {
      const inner = node as Element;
      if (inner.getAttribute('data-ks') === null) content += contentOf(inner);
    }
  }
  return content;
}

const around = (element: Element): Element | null =>
  element.parentElement?.closest('[data-ks]') ?? null;

/**
 * Elements a transform must not touch: a transformed element becomes the containing block of the
 * fixed and absolutely placed elements inside it, which would jump for the length of the motion.
 */
function pinnedBy(elements: Element[], styles: CSSStyleDeclaration[]): Set<Element> {
  const pinned = new Set<Element>();
  for (const [index, element] of elements.entries()) {
    const position = styles[index]?.position;
    let holder: Element | null = null;
    if (position === 'absolute') {
      if (!(element instanceof HTMLElement) || !element.offsetParent) continue;
      holder = element.offsetParent;
    } else if (position !== 'fixed') {
      continue;
    }
    for (let up = around(element); up && up !== holder; up = around(up)) {
      if (holder && !holder.contains(up)) break;
      pinned.add(up);
    }
  }
  return pinned;
}

/** A browser without one of these properties gives '' for it. */
const TRANSFORMS = ['transform', 'translate', 'rotate', 'scale'];

function isTransformed(style: CSSStyleDeclaration): boolean {
  return TRANSFORMS.some((name) => {
    const value = style.getPropertyValue(name);
    return value !== '' && value !== 'none';
  });
}

const lessMotion = (): boolean =>
  prefersLessMotion(typeof matchMedia === 'function' ? (query) => matchMedia(query) : undefined);

const transformable = (element: Element): boolean =>
  element instanceof HTMLElement || (element instanceof SVGSVGElement && !element.ownerSVGElement);

type Seen = { box: Box; content: string };

/** The entries `planMotion` needs, read from the page (`list`) after the new state rendered. */
function entriesAfter(list: Keyed[], before: Map<string, Seen>) {
  const elements = list.map((item) => item.element);
  const styles = elements.map((element) => getComputedStyle(element));
  const pinned = pinnedBy(elements, styles);
  const index = new Map(elements.map((element, at) => [element, at]));
  const contents = elements.map(contentOf);
  const entries: Entry[] = list.map(({ element, key }, at) => {
    const style = styles[at];
    const parent = around(element);
    const kind = motionKind({
      display: style?.display ?? 'none',
      replaced: REPLACED.has(element.localName),
      transformable: transformable(element),
      transformed: style ? isTransformed(style) : true,
      pinned: pinned.has(element),
    });
    const seen = before.get(key);
    return {
      parent: parent ? (index.get(parent) ?? -1) : -1,
      // Other content is a new element: stretched from the old box, its words would be squeezed.
      first: seen && seen.content === contents[at] ? seen.box : undefined,
      last: boxOf(element),
      kind,
    };
  });
  return { elements, styles, entries, contents };
}

/**
 * Whether most elements in the window that have content are new. Faded one by one while the boxes
 * around them still glide, their lines would lie on each other, so the page fades as one. Only
 * what is in sight counts: closed menus and a footer below would outweigh it.
 */
function mostlyNew(entries: Entry[], contents: string[]): boolean {
  const view = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const inSight = entries.filter((entry, at) => contents[at] && touches(view, entry.last));
  return inSight.filter((entry) => !entry.first).length * 2 > inSight.length;
}

export function createMotion(): Motion {
  const running = new Set<Animation>();

  const play = (animation: Animation): Promise<void> => {
    running.add(animation);
    const done = (): void => {
      running.delete(animation);
    };
    // A cancelled animation rejects `finished`; for the motion it has simply ended.
    return animation.finished.then(done, done);
  };

  const stop = (): void => {
    for (const animation of running) animation.cancel();
    running.clear();
  };

  const fadeRoot = (): Promise<void> => {
    const root = document.getElementById('root') ?? document.body;
    const opacity = getComputedStyle(root).opacity;
    const timing = { duration: FADE_MS, easing: EASING };
    return play(root.animate([{ opacity: 0 }, { opacity }], timing));
  };

  return {
    change(render) {
      const seen = lessMotion() ? undefined : keyed();
      if (!seen) {
        stop();
        render();
        return fadeRoot();
      }
      // Seen boxes, taken while an earlier motion still runs, so a new one starts from there.
      const before = new Map(
        seen.map(({ element, key }) => [key, { box: boxOf(element), content: contentOf(element) }]),
      );
      stop();
      render();
      // The new state may hold more elements than a switch measures.
      const shown = keyed();
      if (!shown) return fadeRoot();
      const { elements, styles, entries, contents } = entriesAfter(shown, before);
      const plan = planMotion(entries);
      if (plan.crowded || mostlyNew(entries, contents)) return fadeRoot();
      const timing = { duration: MOTION_MS, easing: EASING };
      const played: Promise<void>[] = [];
      for (const { index, step } of plan.moves) {
        const keyframes = [
          { transform: stepTransform(step), transformOrigin: '0 0' },
          { transform: 'none', transformOrigin: '0 0' },
        ];
        const element = elements[index];
        if (element) played.push(play(element.animate(keyframes, timing)));
      }
      for (const index of plan.fades) {
        const element = elements[index];
        const opacity = styles[index]?.opacity ?? '1';
        if (element) played.push(play(element.animate([{ opacity: 0 }, { opacity }], timing)));
      }
      return Promise.all(played).then(() => undefined);
    },
  };
}
