// Claude's mark on the canvas (spec 18e, D): around each element of an open talk, a ring 2 px
// outside the element, and under its bottom right corner a small tag with the logo's loose part (a
// small rounded square, turned) and the words the studio sends for that mark (`label`: no text for
// people lives in the frame; empty, no tag). A still mark is a dashed ring in the selection tone.
// A mark that `motion` marks is one Claude works on: colours run round its line, a soft light in
// the same colours flows around it and into it, and a sheen passes over the element, with the part
// in the tag swaying from its turn to +10 degrees and back. This one place has colours of its own
// (the owner's word, 2026-12-22): work in progress is meant to be seen from across the room. The
// mark of one agent of a team (`tone` 1 to 4) has that agent's colour of `brand/team.ts` in place
// of the mix, with a white stretch that runs round its line. Under reduced motion the line and the
// light stand still and there is no sheen.
//
// Everything sits in one overlay at the end of `body`, inside a closed shadow root, as the marks
// of `page/marks.ts` do: the prototype's styles do not reach it, it never takes the pointer and
// it is hidden from assistive technology. It is placed again once per animation frame on scroll,
// resize, size change and any change of the page (a build swapped in). The selection tone is the
// one the studio says (`toned`), the system's until then.
//
// The sway's period and the part are the studio's own: `LOGO_SWAY_MS` of `skin/logo.ts`, and `PART_D` with
// its turn `PART_TURN` of `brand/part.ts` (ADR 0080).

import { PART_D, PART_TURN } from '../../../src/studio/pages/brand/part.ts';
import { TEAM_TONES } from '../../../src/studio/pages/brand/team.ts';
import { LOGO_SWAY_MS } from '../../../src/studio/pages/skin/logo.ts';
import type { ClaudeMark } from '../../channel/edit-protocol.ts';
import { overlayHostStyle } from '../page/overlay-host.ts';
import { type Point, placeRing, type Rect } from '../page/place.ts';
import { pageRect } from '../page/rect.ts';
import { toned } from '../tones/tones.ts';

/** Between the element's box and the ring's outer edge, in CSS pixels. */
const REACH = 2;
/** A ring's line. */
const LINE = 2;
/** The side of the square whose colours turn behind the line; it is stretched over the ring. */
const TURN_SIZE = 200;
/** Between the tag and the element's box. */
const TAG_GAP = 4;
/** The part's drawing in the tag: its 7 unit square on a 10 unit view, so about 8 px wide. */
const PART_SIZE = 12;
/** Where the part sways to, in degrees; it starts and ends at `PART_TURN`. */
const SWAY_TO = 10;

const SHEET = `
.ring {
  position: absolute; left: 0; top: 0; box-sizing: border-box; pointer-events: none;
  border: ${LINE}px dashed var(--kv-select, Highlight); border-radius: 8px;
}
.ring > * { display: none; position: absolute; inset: 0; border-radius: inherit; }
.ring[data-motion] { border: 0; }
.ring[data-motion] > * { display: block; }
.light {
  box-shadow: -6px 0 22px -2px var(--kv-team, #ff7a3d), 6px 0 22px -2px var(--kv-team, #8b5cf6),
    0 0 14px var(--kv-team, #ec4899), inset 14px 0 26px -16px var(--kv-team, #ff7a3d),
    inset -14px 0 26px -16px var(--kv-team, #8b5cf6);
}
.light + .light {
  opacity: 0;
  box-shadow: -6px 0 22px -2px var(--kv-team, #22b8cf), 6px 0 22px -2px var(--kv-team, #ec4899),
    0 0 14px var(--kv-team, #8b5cf6), inset 14px 0 26px -16px var(--kv-team, #22b8cf),
    inset -14px 0 26px -16px var(--kv-team, #ec4899);
}
.line {
  overflow: hidden; padding: ${LINE}px;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
.turn {
  position: absolute; left: 50%; top: 50%; width: ${TURN_SIZE}px; height: ${TURN_SIZE}px;
  margin: -${TURN_SIZE / 2}px;
}
.turn::before {
  content: ""; position: absolute; inset: 0; will-change: transform;
  background: var(
    --kv-team-turn,
    conic-gradient(#ff7a3d, #ec4899, #8b5cf6, #22b8cf, #8b5cf6, #ec4899, #ff7a3d)
  );
}
.sheen { overflow: hidden; }
.sheen::before {
  content: ""; position: absolute; inset: 0; transform: translateX(-100%);
  background: linear-gradient(
    105deg, transparent 20%, color-mix(in srgb, var(--kv-team, #ff7a3d) 12%, transparent) 35%,
    color-mix(in srgb, var(--kv-team, #ec4899) 20%, transparent) 50%,
    color-mix(in srgb, var(--kv-team, #8b5cf6) 14%, transparent) 65%, transparent 80%
  );
}
.tag {
  position: absolute; left: 0; top: 0; box-sizing: border-box; pointer-events: none; max-width: 100vw;
  display: flex; align-items: center; gap: 4px; padding: 2px 6px 2px 5px; border-radius: 4px;
  font: 600 11px/14px system-ui, -apple-system, "Segoe UI", sans-serif; white-space: nowrap;
  letter-spacing: 0; background: var(--kv-select, Highlight); color: var(--kv-on-select, HighlightText);
}
.tag[data-motion] {
  background: var(--kv-team-ground, linear-gradient(90deg, #c2410c, #be185d 45%, #6d28d9));
  color: #fff;
}
.tag span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.tag svg { display: block; flex: none; width: ${PART_SIZE}px; height: ${PART_SIZE}px; fill: currentColor; }
.tag path {
  transform: rotate(${PART_TURN}deg); transform-box: fill-box; transform-origin: center;
}
.off { display: none; }
@media (prefers-reduced-motion: no-preference) {
  .light { animation: flow ${LOGO_SWAY_MS}ms ease-in-out infinite; }
  .light + .light { animation-delay: ${-LOGO_SWAY_MS / 2}ms; }
  .turn::before { animation: turn 3s linear infinite; }
  .sheen::before { animation: pass 2.4s ease-in-out infinite; }
  .tag[data-motion] path { animation: sway ${LOGO_SWAY_MS}ms ease-in-out infinite; }
}
@keyframes flow { 0%, 100% { opacity: 1; } 50% { opacity: 0.15; } }
@keyframes turn { to { transform: rotate(1turn); } }
@keyframes pass { 70%, 100% { transform: translateX(100%); } }
@keyframes sway { 50% { transform: rotate(${SWAY_TO}deg); } }
@media (forced-colors: active) {
  .ring, .ring[data-motion] { border: ${LINE}px solid Highlight; }
  .tag, .tag[data-motion] { background: Highlight; color: HighlightText; }
}
`;

const HOST_STYLE = overlayHostStyle(2147483645);

/** More marks than this are not drawn: a mapped list of thousands stays cheap to follow. */
const MAX_DRAWN = 200;

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Where a tag goes, in page coordinates: right-aligned with the box, 4 px under it, or inside the
 * box's bottom edge when the page ends there; kept inside the page's width.
 */
export function placeTag(
  box: Rect,
  tag: { width: number; height: number },
  view: { width: number; height: number },
): Point {
  const right = Math.min(box.left + box.width, view.width);
  const left = Math.max(0, Math.min(right - tag.width, view.width - tag.width));
  const bottom = box.top + box.height;
  const under = bottom + TAG_GAP;
  const top = under + tag.height <= view.height ? under : bottom - tag.height - TAG_GAP;
  return { left, top };
}

export type ClaudeMarks = {
  /** Draws `marks`, replacing the ones drawn before; none removes the overlay. */
  set(marks: readonly ClaudeMark[]): void;
};

type Drawn = {
  ring: HTMLElement;
  /** The colours that turn behind a working ring's line. */
  turn: HTMLElement;
  /** `undefined`: the mark has no words. */
  tag: HTMLElement | undefined;
  label: string;
  tone: number;
  /** The tag's size, read once when it is built. */
  size: { width: number; height: number };
};
type Layer = { host: HTMLElement; root: HTMLElement };
type Target = { element: Element; motion: boolean; label: string; tone: number };

/** The elements the marks go on, in the marks' order: every copy of an id, or the one copy. */
function resolve(marks: readonly ClaudeMark[]): Target[] {
  const wanted = new Set(marks.map((mark) => mark.id));
  const byId = new Map<string, Element[]>();
  for (const element of document.querySelectorAll('[data-ks]')) {
    const id = element.getAttribute('data-ks') ?? '';
    if (!wanted.has(id)) continue;
    const list = byId.get(id);
    if (list) list.push(element);
    else byId.set(id, [element]);
  }
  const found: Target[] = [];
  for (const mark of marks) {
    for (const element of byId.get(mark.id) ?? []) {
      found.push({ element, motion: mark.motion, label: mark.label, tone: mark.tone });
    }
  }
  return found.slice(0, MAX_DRAWN);
}

function part(): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '-5 -5 10 10');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', PART_D);
  svg.append(path);
  return svg;
}

const node = (className: string): HTMLElement => {
  const element = document.createElement('div');
  element.className = className;
  return element;
};

/** The custom properties that put an agent's colour in place of the mix; none for tone 0. */
function teamStyle(tone: number): string {
  const colors = TEAM_TONES[tone - 1];
  if (!colors) return '';
  const { tone: line, ground } = colors;
  const turn = `conic-gradient(${line}, ${line} 60%, #fff 80%, ${line})`;
  return `--kv-team: ${line}; --kv-team-ground: ${ground}; --kv-team-turn: ${turn};`;
}

function draw({ label, tone }: Target): Drawn {
  const ring = node('ring');
  const line = node('line');
  const turn = node('turn');
  line.append(turn);
  ring.append(node('light'), node('light'), line, node('sheen'));
  const tag = label === '' ? undefined : tagOf(label);
  // Set before the places are: a written `cssText` replaces what stands in the node's style.
  for (const one of [ring, tag]) if (one) one.style.cssText = teamStyle(tone);
  return { ring, turn, tag, label, tone, size: { width: 0, height: 0 } };
}

function tagOf(label: string): HTMLElement {
  const tag = node('tag');
  const word = document.createElement('span');
  // Text only: a label is never read as markup.
  word.textContent = label;
  tag.append(part(), word);
  return tag;
}

export function createClaudeMarks(): ClaudeMarks {
  let layer: Layer | undefined;
  let wanted: readonly ClaudeMark[] = [];
  let drawn: Drawn[] = [];
  let frame = 0;
  let observed = new WeakSet<Element>();
  const resizes =
    typeof ResizeObserver === 'function' ? new ResizeObserver(() => schedule()) : undefined;
  // A build swapped in replaces elements without resizing anything observed.
  const changes =
    typeof MutationObserver === 'function' ? new MutationObserver(() => schedule()) : undefined;

  function build(targets: readonly Target[]): void {
    if (!layer) return;
    drawn = targets.map(draw);
    layer.root.replaceChildren(
      ...drawn.flatMap((one) => (one.tag ? [one.ring, one.tag] : [one.ring])),
    );
    // All read after all are written: the page is laid out once.
    for (const { tag, size } of drawn) {
      if (!tag) continue;
      size.width = tag.offsetWidth;
      size.height = tag.offsetHeight;
    }
  }

  /** Puts every ring and tag where its element is now. */
  function update(): void {
    if (!layer) return;
    const at = pageRect(layer.host);
    const width = document.documentElement.clientWidth;
    const height = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    // Every box is read here, before the first write below (a build is one): a read after a
    // write makes the browser lay the page out again.
    const targets = resolve(wanted).map((target) => ({
      ...target,
      box: placeRing(pageRect(target.element), { left: 0, top: 0 }, width),
    }));
    const stale =
      targets.length !== drawn.length ||
      targets.some(
        (target, index) =>
          target.label !== drawn[index]?.label || target.tone !== drawn[index]?.tone,
      );
    if (stale) build(targets);
    for (const [index, target] of targets.entries()) {
      const one = drawn[index];
      if (!one) continue;
      if (resizes && !observed.has(target.element)) {
        observed.add(target.element);
        resizes.observe(target.element);
      }
      const { box } = target;
      for (const part of [one.ring, one.tag]) part?.classList.toggle('off', box === undefined);
      one.ring.toggleAttribute('data-motion', target.motion);
      one.tag?.toggleAttribute('data-motion', target.motion);
      if (!box) continue;
      const out = REACH + LINE;
      const [wide, high] = [box.width + 2 * out, box.height + 2 * out];
      one.ring.style.left = `${box.left - out - at.left}px`;
      one.ring.style.top = `${box.top - out - at.top}px`;
      one.ring.style.width = `${wide}px`;
      one.ring.style.height = `${high}px`;
      // A square that turns covers a box when the box is stretched by the square's diagonal.
      const reach = Math.SQRT2 / TURN_SIZE;
      one.turn.style.scale = `${wide * reach} ${high * reach}`;
      if (!one.tag) continue;
      const place = placeTag(box, one.size, { width, height });
      one.tag.style.left = `${place.left - at.left}px`;
      one.tag.style.top = `${place.top - at.top}px`;
    }
  }

  function schedule(): void {
    if (frame !== 0) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  }

  function listen(): void {
    document.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
    resizes?.observe(document.documentElement);
    resizes?.observe(document.body);
    changes?.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden'],
    });
  }

  function unlisten(): void {
    document.removeEventListener('scroll', schedule, { capture: true });
    window.removeEventListener('resize', schedule);
    window.removeEventListener('load', schedule);
    resizes?.disconnect();
    changes?.disconnect();
    observed = new WeakSet();
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function createLayer(): Layer {
    const host = document.createElement('kitvas-claude');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = HOST_STYLE;
    toned(host);
    const shadow = host.attachShadow({ mode: 'closed' });
    const sheet = document.createElement('style');
    sheet.textContent = SHEET;
    const root = document.createElement('div');
    shadow.append(sheet, root);
    document.body.append(host);
    return { host, root };
  }

  return {
    set(marks) {
      wanted = marks;
      if (marks.length === 0) {
        if (layer) {
          layer.host.remove();
          unlisten();
        }
        layer = undefined;
        drawn = [];
        return;
      }
      if (!layer) {
        layer = createLayer();
        listen();
        document.fonts?.ready.then(schedule, () => undefined);
      }
      update();
    },
  };
}
