// A person's pointer in a shared draft (plan 69): the arrow and the look of its node. A file of
// its own that imports nothing, as `part.ts`, so a frame's overlay and the studio's board draw the
// same pointer. White on every colour of `PEOPLE_TONES` is 4.5 to 1 or more, so it is written here.

/** The arrow of a person's pointer, 18 by 20, its tip at 1.5 1.2. */
export const POINTER_D = 'M1.5 1.2l5.3 16.3 3-6.6 6.7-2.9z';

/** The look of a person's pointer, for a frame's overlay and the studio's board; `--who` is their colour. */
export const POINTER_RULES: string = `
.who { position: absolute; left: 0; top: 0; width: max-content; transform-origin: 0 0; pointer-events: none; }
.who-arrow {
  display: block; width: 18px; height: 20px; margin: -1.2px 0 0 -1.5px; overflow: visible;
  fill: var(--who); stroke: white; stroke-width: 1.4;
  filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.3));
}
.who-dot {
  display: block; box-sizing: border-box; width: 20px; height: 20px; margin: -10px 0 0 -10px;
  border: 1.4px solid white; border-radius: 50%; background: var(--who);
  box-shadow: 0 1px 4px rgb(0 0 0 / 0.3);
}
.who-name {
  display: block; box-sizing: border-box; width: max-content; max-width: 160px;
  margin: -3px 0 0 13px; padding: 2px 8px; border-radius: 3px 10px 10px 10px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  background: var(--who); color: white;
  font: 600 12px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; letter-spacing: 0;
}
@media (prefers-reduced-motion: no-preference) {
  .who { transition: translate 80ms linear; }
}
`;
