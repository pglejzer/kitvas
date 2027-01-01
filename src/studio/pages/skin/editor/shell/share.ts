// Sharing in the studio (studio tokens only; shared classes are `../`): the people's colours and
// discs, their pointers over the empty board, the Share button and how the bar makes room for it,
// the mark of every bar, the notice before a sharing and the host's panel. The guest page uses the
// discs, the pointers and the panel's look too.

import { POINTER_RULES } from '../../../brand/person.ts';
import { TOGETHER_RULES, TONE_RULES } from '../../../share/together.ts';
import { AWAY } from './bar.ts';

/** Share where its word has no room: the dot alone, the rest still there for assistive technology. */
const SHARE_DOT = `.bar-share { min-width: var(--st-size-target); justify-content: center; padding: 0 var(--st-space-6); }
  .bar-share .share-word, .bar-share .share-bar-discs, .bar-share > .k-count {
    ${AWAY}
  }`;

export const SKIN_EDITOR_SHARE = `
${TONE_RULES}
.share-disc {
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: var(--st-radius-full);
  background: var(--who);
  color: var(--st-color-on-select);
  font-size: var(--st-font-size-xs);
  font-weight: var(--st-font-weight-bold);
  line-height: 1;
}
.share-disc-off, .share-person[data-state="away"] > .share-disc {
  background: var(--st-color-raised-strong);
  color: var(--st-color-ink-mid);
}
.share-people { display: inline-flex; align-items: center; gap: var(--st-space-6); min-width: 0; }
.share-person {
  display: inline-flex;
  align-items: center;
  gap: var(--st-space-6);
  min-width: 0;
  padding: 0 var(--st-space-4);
  font-weight: var(--st-font-weight-medium);
}
.share-name { max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* Pointers over the empty board: above the pan's shield, and no width of their own to scroll. */
.share-pointers { position: absolute; inset: 0; z-index: 3; overflow: clip; pointer-events: none; }
${POINTER_RULES}
${TOGETHER_RULES}

/* The bar: the button, its discs (names for assistive technology alone). */
.bar-share { flex: none; margin-left: var(--st-space-4); }
.share-bar-discs { display: inline-flex; gap: 3px; }
.share-bar-discs:empty { display: none; }
.share-bar-discs .share-person { padding: 0; }
.share-bar-discs .share-name {
  ${AWAY}
}
.share-mark { flex: none; }

/* A bar with Share gives way sooner, in the bar's own order: Claude's words, Compare's, then the
   words of View and More, then the findings'. */
@container editor-bar (max-width: 1559px) {
  .bar-editor:has(.bar-share) .k-bar-status-words {
    ${AWAY}
  }
}
@container editor-bar (max-width: 1479px) {
  .bar-editor:has(.bar-share) [data-shell="compare"] .k-bar-word {
    ${AWAY}
  }
}
@container editor-bar (max-width: 1279px) {
  .bar-editor:has(.bar-share) .k-bar-word {
    ${AWAY}
  }
  .bar-editor:has(.bar-share) .k-btn:has(> .k-bar-word) { padding: 0 var(--st-space-6); }
}
@container editor-bar (max-width: 1079px) {
  .bar-editor:has(.bar-share) [data-bar-findings] > .k-dot + span {
    ${AWAY}
  }
}
@container editor-bar (max-width: 959px) {
  .bar-editor:has(.bar-share) .bar-sep { display: none; }
  ${SHARE_DOT}
}

/* The notice opens on the two ways, side by side, and goes to the view of the one picked: its
   picture at the left, what it means at the right; the right side scrolls and its foot stays. */
.share-notice[open] {
  display: grid;
  width: min(940px, calc(100vw - var(--st-space-32)));
  min-height: min(600px, calc(100vh - var(--st-space-32)));
  padding: 0;
  overflow: hidden;
  border-radius: var(--st-radius-lg);
}
.share-view { display: grid; grid-template-columns: 400px minmax(0, 1fr); min-height: 0; }
.share-notice > [hidden] { display: none; }
.share-close { position: absolute; top: var(--st-space-6); right: var(--st-space-6); }
.share-ways {
  display: grid;
  grid-template: auto minmax(0, 1fr) / repeat(2, minmax(0, 1fr));
  min-height: 0;
  overflow: auto;
}
.share-ways > h2 { grid-column: 1 / -1; padding: var(--st-space-32) var(--st-space-32) var(--st-space-24); }
.share-ways > h2, .share-words h2 { font-size: 28px; font-weight: var(--st-font-weight-medium); line-height: 1.15; text-wrap: balance; }
.share-words h2 { outline: none; }
/* A way: its picture, its name, which is the button of the whole card, and what it takes. */
.share-way {
  position: relative;
  display: grid;
  grid-template-rows: minmax(150px, 1fr) repeat(3, auto);
  padding-bottom: var(--st-space-32);
  font-size: var(--st-font-size-lg);
  line-height: 1.45;
}
.share-way + .share-way { border-left: 1px solid var(--st-color-line); }
.share-way > :not(:first-child) { margin-inline: var(--st-space-32); }
.share-way-scene { position: relative; overflow: hidden; background: var(--st-color-canvas); color: var(--st-color-ink); }
.share-way-scene > .share-scene { position: absolute; top: var(--st-space-24); left: calc(50% - 200px); scale: 0.68; transform-origin: top; }
.share-way h3 { margin-top: var(--st-space-24); font-size: 20px; font-weight: var(--st-font-weight-medium); line-height: 1.3; }
.share-way h3 > button { display: inline-flex; align-items: center; gap: var(--st-space-6); padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
.share-way h3 > button::after { content: ""; position: absolute; inset: 0; }
.share-way h3 > button:focus-visible { outline: none; }
.share-way h3 > button:focus-visible::after { outline: 2px solid var(--st-color-accent); outline-offset: -2px; }
.share-way:hover { background: var(--st-color-raised); }
.share-way > p, .share-way dt { color: var(--st-color-ink-mid); }
.share-way > p { margin-top: var(--st-space-6); }
.share-way > dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--st-space-4) var(--st-space-16); margin-block: var(--st-space-16) 0; }
.share-way dd { margin: 0; }
.share-stage { position: relative; overflow: hidden; background: var(--st-color-canvas); color: var(--st-color-ink); }
.share-words { display: grid; gap: var(--st-space-8); padding: var(--st-space-32) var(--st-space-32) 26px; }
.share-words p { max-width: 34ch; color: var(--st-color-ink-mid); font-size: var(--st-font-size-lg); line-height: 1.45; }
/* The draft on the host's screen, on a wide one and on a phone: its title, under its picture. */
.share-screen { position: absolute; left: 32px; top: 0; width: 248px; height: 156px; overflow: hidden; padding: var(--st-space-12); color: var(--st-color-ink-mid); overflow-wrap: anywhere; border-radius: var(--st-radius-md); background: var(--st-color-panel); box-shadow: 0 0 0 1px var(--st-color-line), var(--st-shadow-island); }
.share-screen > img { position: absolute; inset: 0; object-position: top left; }
.share-screen-wide { left: 24px; top: 312px; width: 172px; height: 108px; }
.share-screen-phone { left: 254px; top: 300px; width: 80px; height: 340px; }
.share-screen-phone > img { width: 330px; height: auto; }
.share-scene > .who[data-tone="0"] { translate: 196px 92px; }
.share-scene > .who[data-tone="1"] { translate: 64px 360px; }
.share-scene > .who[data-tone="2"] { translate: 293px 372px; }
.share-said { position: absolute; left: 77px; top: 400px; margin: 0; padding: var(--st-space-4) var(--st-space-10); border-radius: 3px 10px 10px 10px; background: var(--who); color: var(--st-color-on-select); font-size: var(--st-font-size-sm); font-weight: var(--st-font-weight-medium); }
/* The page on claude.ai: the draft in a browser's window, and what two people wrote on it, each
   note on a thread from the place it is about. */
.share-web { position: absolute; inset: 0 32px auto; overflow: hidden; border-radius: var(--st-radius-md); background: var(--st-color-panel); box-shadow: 0 0 0 1px var(--st-color-line), var(--st-shadow-island); color: var(--st-color-ink-mid); }
.share-web > p { padding: var(--st-space-6) var(--st-space-12); font-size: var(--st-font-size-sm); }
.share-web > div { position: relative; height: 210px; padding: var(--st-space-12); overflow-wrap: anywhere; }
.share-web img { position: absolute; inset: 0; object-position: top left; }
.share-note { position: absolute; top: 262px; left: 12px; display: grid; gap: var(--st-space-4); width: 226px; padding: var(--st-space-10) var(--st-space-12); border-radius: 10px; background: var(--st-color-pop); box-shadow: 0 0 0 1px var(--st-color-line-strong), var(--st-shadow-island); font-size: var(--st-font-size-md); line-height: 1.4; }
.share-note[data-tone="2"] { top: 346px; left: 206px; width: 182px; }
.share-note::before { content: ""; position: absolute; bottom: 100%; left: 61px; width: 1.75px; height: 152px; background: var(--who); }
.share-note[data-tone="2"]::before { left: 96px; height: 176px; }
.share-note::after { content: ""; position: absolute; bottom: calc(100% + 146px); left: 56px; width: 12px; height: 12px; border: 1.4px solid var(--st-color-on-select); border-radius: 50%; background: var(--who); }
.share-note[data-tone="2"]::after { bottom: calc(100% + 170px); left: 91px; }
.share-note > p { color: var(--st-color-ink); }
.share-note > p:first-child { display: flex; align-items: center; gap: var(--st-space-6); color: var(--st-color-ink-mid); }
.share-note b { color: var(--st-color-ink); font-weight: var(--st-font-weight-medium); }
.share-note > .share-answer { padding-top: var(--st-space-6); border-top: 1px solid var(--st-color-line); color: var(--st-color-ink-mid); }
@media (prefers-reduced-motion: no-preference) {
  .share-screen, .share-said, .share-web, .share-note { animation: k-rise-in var(--st-motion-slow) var(--st-ease-out) both; }
  .share-screen-wide, .share-screen-phone { animation-delay: calc(var(--st-motion-slow) * 3); }
  .share-note { animation-delay: calc(var(--st-motion-slow) * 2); }
  .share-note[data-tone="2"] { animation-delay: calc(var(--st-motion-slow) * 4); }
  .share-said { animation-delay: calc(var(--st-motion-slow) * 6); }
  /* At rest one light goes by itself along one thread after another; a yes sends one more along
     every thread and leaves that one going; while the tunnel opens they all keep running. */
  .share-notice .share-light { animation: share-pulse calc(var(--st-motion-flash) * 24) linear calc(var(--st-motion-flash) * 2.4 * var(--order)) infinite; }
  .share-notice:has([data-share-confirm]:checked) .share-light { animation: share-pulse calc(var(--st-motion-flash) * 24) linear calc(var(--st-motion-flash) * 2.4 * var(--order)) infinite, share-run calc(var(--st-motion-flash) * 2) ease-in-out calc(var(--st-motion-fast) * var(--order) / 6) backwards; }
  .share-notice:has([data-share-confirm]:disabled) .share-light { animation: share-run calc(var(--st-motion-flash) * 3) linear infinite; animation-delay: calc(var(--st-motion-fast) * var(--order)); }
  .share-notice:has([data-share-confirm]:disabled) .k-logo-joint { animation: k-logo-fit calc(var(--st-motion-flash) * 2) ease-in-out infinite; }
}
@keyframes share-pulse { 8%, to { stroke-dashoffset: -1.1; } }
.share-side { display: grid; grid-template-rows: minmax(0, 1fr) auto; min-width: 0; max-height: calc(100vh - var(--st-space-32)); }
.share-in { display: grid; align-content: space-between; gap: var(--st-space-24); padding: var(--st-space-32) var(--st-space-32) var(--st-space-8); overflow: auto; line-height: 1.45; }
.share-guests-can { color: var(--st-color-ink-mid); font-size: var(--st-font-size-xl); line-height: 1.4; }
.share-guests-can > strong { color: var(--st-color-ink); font-weight: var(--st-font-weight-medium); }
/* The three steps as parts of a kit, joined as the logo's two are: a tail in the next one's socket. */
.share-parts {
  --edge: var(--st-color-line-strong);
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: 0;
  padding: 0;
  list-style: none;
  filter: drop-shadow(0 1px 0 var(--edge)) drop-shadow(0 -1px 0 var(--edge)) drop-shadow(1px 0 0 var(--edge)) drop-shadow(-1px 0 0 var(--edge));
}
.share-parts > li {
  --socket: 14px;
  --tail: 14px;
  margin-right: calc(-1 * var(--tail));
  padding: var(--st-space-14) var(--st-space-24) var(--st-space-16) 28px;
  background: var(--st-color-pop);
  clip-path: polygon(0 0, calc(100% - var(--tail)) 0, calc(100% - var(--tail)) calc(50% - 11px), 100% calc(50% - 18px), 100% calc(50% + 18px), calc(100% - var(--tail)) calc(50% + 11px), calc(100% - var(--tail)) 100%, 0 100%, 0 calc(50% + 18px), var(--socket) calc(50% + 25px), var(--socket) calc(50% - 25px), 0 calc(50% - 18px));
}
.share-parts > li + li { margin-left: 5px; }
.share-parts > li:first-child { --socket: 0px; padding-left: var(--st-space-16); border-radius: var(--st-radius-md) 0 0 var(--st-radius-md); }
.share-parts > li:last-child { --tail: 0px; padding-right: var(--st-space-12); border-radius: 0 var(--st-radius-md) var(--st-radius-md) 0; }
.share-parts strong { display: block; margin-bottom: var(--st-space-4); font-size: var(--st-font-size-lg); font-weight: var(--st-font-weight-medium); }
.share-parts p { color: var(--st-color-ink-mid); }
.share-found { display: flex; flex-wrap: wrap; align-items: center; gap: var(--st-space-4) var(--st-space-8); min-height: 20px; font-weight: var(--st-font-weight-medium); }
.share-about { color: var(--st-color-ink-mid); font-weight: var(--st-font-weight-regular); }
.share-missing { display: grid; gap: var(--st-space-8); }
.share-found > .k-seg { margin-left: auto; }
/* The dialog's ground is too close to the raised fill. */
.share-in .k-cmd, .share-tool .k-seg { background: var(--st-color-raised-strong); }
/* The one thing to do on the way to claude.ai. */
.share-in > .k-cmd { padding: var(--st-space-10) var(--st-space-10) var(--st-space-10) var(--st-space-16); font-size: var(--st-font-size-lg); }
.share-links { display: flex; flex-wrap: wrap; align-items: center; gap: var(--st-space-8); }
.share-link { margin-left: auto; color: var(--st-color-ink); font-size: var(--st-font-size-sm); line-height: var(--st-size-target); text-underline-offset: 3px; }
/* What to look at first and the yes to it: one card, with the accent's edge once it is given. */
.share-consent { display: grid; gap: var(--st-space-12); padding: var(--st-space-16); border-radius: var(--st-radius-md); box-shadow: inset 0 0 0 1px var(--st-color-line-strong); }
.share-consent:has(:checked) { box-shadow: inset 0 0 0 2px var(--st-color-accent); }
.share-consent > p, .share-check, .share-confirm span > span { color: var(--st-color-ink-mid); }
.share-consent > p > strong, .share-check > strong { color: var(--st-color-ink); font-weight: var(--st-font-weight-medium); }
.share-confirm { display: flex; align-items: flex-start; gap: var(--st-space-10); font-size: var(--st-font-size-md); line-height: 1.4; cursor: pointer; }
.share-confirm strong, .share-confirm span > span { display: block; }
.share-confirm strong { font-size: 14px; font-weight: var(--st-font-weight-medium); }
.share-foot { flex-wrap: wrap; row-gap: var(--st-space-12); padding: var(--st-space-16) var(--st-space-32) var(--st-space-24); border: 0; background: none; }
.share-foot > .share-error { flex: 0 0 100%; order: -1; }
.share-back { margin-right: auto; margin-left: calc(-1 * var(--st-space-10)); }
.share-confirm > input {
  display: grid;
  place-items: center;
  flex: none;
  width: 18px;
  height: 18px;
  margin: 0;
  appearance: none;
  border: 1px solid var(--st-color-ink-mid);
  border-radius: var(--st-radius-sm);
  background: none;
  cursor: inherit;
}
.share-confirm:hover > input { border-color: var(--st-color-ink); }
.share-confirm > input:checked { border-color: var(--st-color-accent); background: var(--st-color-accent); }
.share-confirm > input:checked::before {
  content: "";
  width: 12px;
  height: 12px;
  background: var(--st-color-on-accent);
  clip-path: polygon(14% 44%, 0 59%, 39% 96%, 100% 22%, 85% 9%, 37% 67%);
}
.share-confirm > input:disabled { opacity: 0.45; cursor: default; }
.share-error { color: var(--st-color-fix); }
.share-error:empty { display: none; }
/* Narrow: the picture is a band over the text, on the part with the mark. */
@media (max-width: 991.98px) {
  .share-notice[open] { min-height: min(720px, calc(100vh - var(--st-space-32))); }
  .share-view { grid-template: auto minmax(0, 1fr) / minmax(0, 1fr); }
  .share-stage { height: 232px; }
  .share-words { max-width: 340px; }
  .share-stage .share-scene { position: absolute; top: -64px; right: -72px; }
  [data-share-view="claude"] .share-stage .share-scene { top: var(--st-space-24); right: var(--st-space-16); scale: 0.68; transform-origin: top right; }
  .share-side { max-height: none; }
}

/* The panel, a popover under the button. */
.share-panel {
  position: fixed;
  inset: auto;
  top: calc(var(--st-size-bar) + var(--st-space-4));
  right: var(--share-right, var(--st-space-10));
  width: min(420px, calc(100vw - var(--st-space-16)));
  max-height: calc(100vh - var(--st-size-bar) - var(--st-space-16));
  margin: 0;
  padding: var(--st-space-6) 0 var(--st-space-12);
  border: 0;
  overflow: auto;
}
.share-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--st-space-12);
  padding: var(--st-space-10) var(--st-space-16) var(--st-space-12);
}
.share-panel-head strong { margin-right: var(--st-space-8); }
.share-stop { color: var(--st-color-fix); }
.share-waiting {
  display: flex;
  align-items: flex-start;
  gap: var(--st-space-8);
  margin: 0 var(--st-space-16);
  padding: var(--st-space-12);
  border-radius: var(--st-radius-md);
  background: var(--st-color-raised);
  line-height: 1.45;
}
/* Beside the middle of the first line. */
.share-waiting > .k-dot { margin-top: calc(0.725em - 3px); }
.share-guests { margin: 0; padding: 0 var(--st-space-16); list-style: none; }
.share-guest {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--st-space-8);
  padding: var(--st-space-10) 0;
  border-top: 1px solid var(--st-color-line);
}
.share-who { display: flex; align-items: center; gap: var(--st-space-10); min-width: 0; }
.share-who > .share-disc { width: 26px; height: 26px; font-size: var(--st-font-size-sm); }
.share-guest-name { display: grid; min-width: 0; line-height: 1.35; }
.share-guest-word { font-weight: var(--st-font-weight-bold); overflow-wrap: anywhere; }
.share-do { display: flex; gap: var(--st-space-2); }
/* The panel has the colour of a button's own fill: a hover and a press need clearer ones. */
.share-do > button:hover { background: var(--st-color-raised-strong); }
.share-do > button[aria-pressed="true"] {
  background: var(--st-color-accent-soft);
  color: var(--st-color-ink);
  box-shadow: inset 0 0 0 1px var(--st-color-accent);
}
.share-pass {
  display: grid;
  grid-column: 1 / -1;
  margin-left: 36px;
  padding: var(--st-space-4) var(--st-space-12);
  border-radius: var(--st-radius-md);
  background: var(--st-color-raised);
}
.share-pass-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--st-space-12);
  padding: var(--st-space-8) 0;
}
.share-pass-row + .share-pass-row { border-top: 1px solid var(--st-color-line); }
.share-pass-words { display: grid; min-width: 0; line-height: 1.4; }
.share-pass-words b { color: var(--st-color-ink); letter-spacing: 0.04em; }
.share-add { display: flex; gap: var(--st-space-8); margin: 0; padding: var(--st-space-12) var(--st-space-16) 0; border-top: 1px solid var(--st-color-line); }
.share-add > .k-field { flex: 1; }
.share-panel > .share-error { padding: var(--st-space-8) var(--st-space-16) 0; }
.share-host { display: flex; align-items: center; gap: var(--st-space-8); padding: var(--st-space-8) var(--st-space-16) 0; }
.share-host > .k-field { flex: 1; }
.share-count { padding: var(--st-space-8) var(--st-space-16) 0; }
@media (max-width: 767.98px) {
  /* Nothing starts on a phone, and the bar has no container to step by there, so its parts give
     way here: Share's and the separator while shared (no \`k-btn-line\`), the findings' words
     wherever Comments takes their room, shared or not. */
  .bar-share.k-btn-line { display: none; }
  ${SHARE_DOT}
  .bar-editor:has(.bar-share:not(.k-btn-line)) .bar-sep { display: none; }
  .bar-editor:has([data-bar-comments]:not([hidden])) [data-bar-findings] > .k-dot + span {
    ${AWAY}
  }
  .share-panel {
    top: auto;
    right: var(--st-space-8);
    bottom: calc(var(--st-size-bar) + var(--st-space-6));
    left: var(--st-space-8);
    width: auto;
  }
}
`;
