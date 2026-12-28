// When the copies that carry a class draw again, as the class runtime (`runtime.ts`) does it: once
// carried code changes something, after what runs now; and at once when the class asks for a check
// of its view, as the framework's check draws there and then. The later hooks of a class just made,
// and the checks of one after a later drawing, which a signal they write draws nothing for. And what
// runs after the next drawing. Part of the runtime's one script: `later`, `run`, `checked`,
// `refreshView`, `effective`, `askers`, `foundNone` and `flushSync` are the runtime's.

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

/** The copies whose class was made in the drawing under way, and those these stand in, until their hooks run (arrive). */
const arrived = new Set();

/**
 * The later hooks of each copy whose class was just made, and its host directives' hooks and first
 * effects, once every part drawn inside them has its own: a part's before those of the copy it stands
 * in; its own effects, which ran as it was made, run again where they need to (again). Their code may
 * write on the class of a copy drawn before, as a part that registers with its parent: the copies
 * draw again once, as the framework checks a view after its content has started. One that had started
 * before is checked again in its turn (checksAgain).
 */
function arrive() {
  const now = [...arrived].sort((a, b) => b.line.length - a.line.length);
  arrived.clear();
  for (const holder of now) {
    if (holder.shown) {
      refreshView(holder);
      rechecked(holder.instance, holder.carried.hooks);
      continue;
    }
    // One that makes components from code starts now: what they draw can be drawn at once.
    holder.begin?.();
    // Its view queries hold what its view marks by now, whatever drew it, before its hooks read them.
    refreshView(holder);
    // All its content has started by now: a query for one part that found none holds nothing.
    for (const one of askers(holder.instance)) foundNone(one);
    // One that waits may draw the copy with new props, whose changes hook then waits last (starts).
    holder.waiting.push(...holder.carried.hooks.shown.map((hook) => () => run(holder.instance, hook, [])));
    while (holder.waiting.length > 0) holder.waiting.shift()();
    // From now on each later drawing of its copy checks it again (rechecked).
    holder.shown = true;
    for (const effect of holder.effects) (effect.again ?? effect)();
  }
  changed();
}

/**
 * A class just made is drawn: its own effects first run now, before the parts its view draws start
 * (the framework runs a class's effects as it checks its view, before that view's parts start), and
 * its later hooks once those have (arrive).
 */
function arriving(holder) {
  effective(holder);
  if (arrived.add(holder).size === 1) later(arrive);
}

/** The checks of a class at a later drawing of its copy: once each part that drawing made inside it has started, as the framework checks a view after its parts. */
function checksAgain(holder) {
  if ([...arrived].some((one) => one.line.includes(holder.instance))) arrived.add(holder);
  else rechecked(holder.instance, holder.carried.hooks);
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
 * view query) is there. While React draws, it waits as any change does. What that drawing reads is its
 * own (checked): a lost member read there loses nothing of the step that asked for the check.
 */
function drawnNow() {
  if (drawing || busy) return changed();
  // What this drawing itself asks to run after the next one makes no other at once.
  atOnce = false;
  checked(
    () =>
      flushSync(() => {
        for (const holder of holders) holder.redraw();
      }),
    () => undefined,
  );
  busy = false;
  atOnce = true;
  later(() => {
    atOnce = false;
  });
}
/** Set from a view drawn at once (drawnNow) until the code that asked for it ends. */
let atOnce = false;

/**
 * Runs work once after the next drawing. Asked for by code that just drew a view at once, that
 * drawing is made as the code ends, before the page hears its next event, as the framework makes it:
 * a panel opened as the pointer goes down is in its place before the pointer goes up.
 */
export function afterDrawing(work) {
  let on = true;
  const once = () => {
    if (on) work();
  };
  if (atOnce)
    later(() => {
      drawnNow();
      // What that drawing started runs first.
      later(once);
    });
  else setTimeout(once, 0);
  return {
    destroy() {
      on = false;
    },
  };
}
const HANDLE = { markForCheck: changed, detectChanges: drawnNow, detach() {}, reattach() {}, checkNoChanges() {} };`;
