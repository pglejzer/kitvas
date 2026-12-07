// The item a part is drawn for, as the class runtime (`runtime.ts`) gives it. A class that draws a
// part for each item of a list makes the part's view, then writes the item on the part it just
// made, which the part's class keeps for it in a static member. A copy draws such parts from what
// it is given, and its class's code makes no view of them: so each part's class, as it is made
// inside a copy that is given a list of items (the input its carried file names, `items`), is given
// the next item of that list in the member that code writes (`$item` of its class, which the carry
// reads from the package's code), before its inputs and its start hooks, as the framework's parent
// writes it before the part starts. A part past the end of the list, one whose class takes no
// item, and one inside no copy given a list are given nothing. Part of the runtime's one script:
// `context`, `guarded` and `kept` are the runtime's.

/** The items' part of the class runtime's script. */
export const ITEMS = `/** How many parts each instance's list has given an item to. */
const itemsGiven = new WeakMap();

/**
 * The instance just made, given the item it is drawn for: the next item of the list the nearest
 * copy it stands in was given, in the member its class takes one in.
 */
function itemed(instance) {
  guarded(() => {
    const member = instance.constructor.$item;
    if (typeof member !== 'string') return;
    for (const parent of context.parents ?? []) {
      const holder = kept.get(parent);
      const list = holder?.last[holder.carried.items];
      if (!Array.isArray(list)) continue;
      const at = itemsGiven.get(parent) ?? 0;
      itemsGiven.set(parent, at + 1);
      if (at < list.length) instance[member] = list[at];
      return;
    }
  });
  return instance;
}`;
