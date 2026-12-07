// When the copies that carry a class draw again, as the class runtime (`runtime.ts`) does it: once
// carried code changes something, after what runs now; and at once when the class asks for a check
// of its view, as the framework's check draws there and then. Part of the runtime's one script:
// `later` and `flushSync` are the runtime's.

/** The redraws' part of the class runtime's script. */
export const REDRAWS = `/** Each copy that carries a class: drawn again once carried code changes something. */
const holders = new Set();
/** Set while the copies draw, and while what React does in that run has not ended (busy). */
let drawing = false;
let busy = false;
let queued = false;
function changed() {
  if (drawing || queued) return;
  queued = true;
  later(() => {
    queued = false;
    for (const holder of holders) holder.redraw();
  });
}

/** Notes that the copies draw: React cannot draw again at once until what it does in that run has ended. */
function began() {
  drawing = true;
  if (busy) return;
  busy = true;
  later(() => {
    busy = false;
  });
}

/**
 * The framework's check of a view, which draws it at once: what the class reads next of its view (a
 * view query) is there. While React draws, it waits as any change does.
 */
function drawnNow() {
  if (drawing || busy) return changed();
  flushSync(() => {
    for (const holder of holders) holder.redraw();
  });
  busy = false;
}
const HANDLE = { markForCheck: changed, detectChanges: drawnNow, detach() {}, reattach() {}, checkNoChanges() {} };`;
