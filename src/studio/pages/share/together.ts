// The picture of a sharing: the threads of as many guests as one holds, meeting at kitvas's mark,
// and people's pointers drawn as the real ones, for the notice before a sharing and the join page
// (plan 69).

import { PEOPLE_TONES } from '../../../shared/values/share.ts';
import { POINTER_D } from '../brand/person.ts';
import { type Html, html, trusted } from '../html.ts';

/** `--who` of each `data-tone`, the colours of the people. */
export const TONE_RULES: string = PEOPLE_TONES.map(
  (tone, index) => `[data-tone="${index}"] { --who: ${tone}; }`,
).join('\n');

/** `[tone, path]` of each guest's thread, left to right, in a box of 400 by 440. */
const THREADS: readonly (readonly [number, string])[] = [
  [3, 'M71 0V140C71 186 189.2 174 189.2 226C189.2 234 119 234 -12 234H-400'],
  [6, 'M90 0V140C90 186 191.6 174 191.6 226C191.6 257 121 257 -12 257H-400'],
  [9, 'M109 0V140C109 186 194 174 194 226C194 281 122 281 -12 281H-400'],
  [1, 'M128 0V140C128 186 196.4 174 196.4 226C196.4 300 92 288 92 330'],
  [8, 'M147 0V140C147 186 198.8 174 198.8 226C198.8 300 209 300 209 372V640'],
  [4, 'M166 0V140C166 186 201.2 174 201.2 226C201.2 300 225 300 225 372V640'],
  [7, 'M185 0V140C185 186 203.6 174 203.6 226C203.6 300 241 300 241 372V640'],
  [2, 'M204 0V140C204 186 206 174 206 226C206 292 294 278 294 316V640'],
  [5, 'M223 0V140C223 186 208.4 174 208.4 226C208.4 267 279 267 412 267H800'],
  [10, 'M242 0V140C242 186 210.8 174 210.8 226C210.8 240 281 240 412 240H800'],
];

const SVG = trusted(
  `<svg class="share-threads" viewBox="0 0 400 440" aria-hidden="true">${THREADS.map(
    ([tone, d]) =>
      `<g data-tone="${tone}"><path class="share-thread" pathLength="1" d="${d}"/><path class="share-light" pathLength="1" d="${d}"/></g>`,
  ).join('')}</svg>`,
);

const ORDER = THREADS.map(
  (_, index) => `.share-threads > :nth-child(${index + 1}) { --order: ${index + 1}; }`,
).join('\n');

/**
 * The picture's rules, beside `POINTER_RULES` and `TONE_RULES`; each place puts its pointers and
 * says when a light runs along a thread.
 */
export const TOGETHER_RULES = `
.share-scene { position: relative; width: 400px; height: 440px; pointer-events: none; }
.share-threads { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; fill: none; stroke-width: 1.75; stroke-linecap: round; }
.share-thread { stroke: var(--who); }
/* A short light on each thread, before its start until a rule runs it. */
.share-light { stroke: var(--st-color-ink); stroke-width: 2.4; stroke-dasharray: 0.05 1.2; stroke-dashoffset: 0.06; }
/* The threads meet behind the mark, on a piece of the ground. */
.share-gate { position: absolute; left: 200px; top: 226px; padding: 5px; border-radius: var(--st-radius-md); background: var(--st-color-canvas); translate: -50% -50%; }
.share-gate > .k-logo { height: 42px; }
.share-scene .who-name { font-family: inherit; }
@media (prefers-reduced-motion: no-preference) {
  .share-thread { stroke-dasharray: 1 1; animation: share-draw calc(var(--st-motion-flash) * 1.6) var(--st-ease-out) both; animation-delay: calc(var(--st-motion-fast) * var(--order) / 5); }
  .share-scene > .who { animation: share-come var(--st-motion-flash) var(--st-ease-out) both; animation-delay: calc(var(--st-motion-slow) * 4); }
}
${ORDER}
@keyframes share-draw { from { stroke-dashoffset: 1; } }
@keyframes share-run { to { stroke-dashoffset: -1.1; } }
@keyframes share-come { from { opacity: 0; transform: translate(-16px, 12px); } }
`;

const ARROW = trusted(`<svg class="who-arrow" viewBox="0 0 18 20"><path d="${POINTER_D}"/></svg>`);

/** A person's pointer in their tone (0 is the host), as decoration. */
export function pointer(tone: number, name: string): Html {
  return html`<span class="who" data-tone="${tone}" aria-hidden="true">${ARROW}<span class="who-name">${name}</span></span>`;
}

/** The threads with `gate` where they meet, and `things` over them. */
export function together(gate: Html, things: Html): Html {
  return html`<div class="share-scene">${SVG}<span class="share-gate">${gate}</span>${things}</div>`;
}
