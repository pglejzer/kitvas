// When the copies that carry a class draw again, as the class runtime (`runtime.ts`) does it: once
// carried code changes something, after what runs now; and at once when the class asks for a check
// of its view, as the framework's check draws there and then. And the checks of a class after a
// later drawing, which a signal they write draws nothing for. Part of the runtime's one script:
// `later`, `run` and `flushSync` are the runtime's.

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

/** Set while the checks of a class run (rechecked): a signal they write asks for no drawing. */
let checking = false;

/**
 * The framework's checks of a class at a later check of it, its content's then its view's. The
 * framework checks a view again for a signal only when its template reads it, so a signal they write
 * anew at each check would draw the copies without end; a mark they set (markForCheck) draws them.
 */
function rechecked(instance, hooks) {
  checking = true;
  for (const hook of hooks.checked) run(instance, hook, []);
  checking = false;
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
