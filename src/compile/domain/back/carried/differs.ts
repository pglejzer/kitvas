// The framework's differs of a list, as the class runtime (`runtime.ts`) gives them to a carried
// class. A directive that stands on a template makes a view of it for each item itself, from the
// changes its differ tells, so its differ tells them. Any other class is told of none: its copy draws
// its parts from what it is given. Part of the runtime's one script: `Token` and `reach` are the
// runtime's.

/** The differs' part of the class runtime's script. */
export const DIFFERS = `/** The framework's maker of what tells how a list has changed (reach). */
export const DIFFERS = new Token('differs');

/** That maker, for the class of holder: once it has asked for the template it stands on, its lists are compared. */
const differsOf = (holder) => ({
  find: () => ({ create: (track) => (holder?.template === undefined ? { diff: () => null } : differOf(track)) }),
});

/**
 * What tells how each list it is given differs from the one before, its items known by track, or null
 * when nothing changed: what to do in turn to make the first the second (what leaves from the end on,
 * then each that comes or moves, from the start on, each with the place it stands at by then and the
 * place it goes to), and the items another value now stands for.
 */
function differOf(track = (_at, item) => item) {
  let held = [];
  return {
    diff(list) {
      const before = held;
      const left = new Map();
      for (const [at, { id }] of before.entries()) left.set(id, [...(left.get(id) ?? []), at]);
      held = [...(list ?? [])].map((item, at) => {
        const id = track(at, item);
        return { id, item, previousIndex: left.get(id)?.shift() ?? null, currentIndex: at };
      });
      const now = held;
      const gone = [...left.values()].flat().sort((a, b) => b - a);
      const other = now.filter(({ item, previousIndex }) => previousIndex !== null && !Object.is(before[previousIndex].item, item));
      if (gone.length + other.length === 0 && now.every((one) => one.previousIndex === one.currentIndex)) return null;
      return {
        forEachOperation(work) {
          const order = [...before.keys()];
          for (const at of gone) {
            order.splice(at, 1);
            work({ ...before[at], previousIndex: at, currentIndex: null }, at, null);
          }
          for (const one of now) {
            const from = one.previousIndex === null ? null : order.indexOf(one.previousIndex);
            if (from === one.currentIndex) continue;
            if (from !== null) order.splice(from, 1);
            order.splice(one.currentIndex, 0, one.previousIndex);
            work(one, from, one.currentIndex);
          }
        },
        forEachIdentityChange(work) {
          for (const one of other) work(one);
        },
      };
    },
  };
}`;
