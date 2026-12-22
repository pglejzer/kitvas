// How the view of the agents' work is brought up to date: the view is drawn again every second, so
// only what changed is written and a node stays the same node. An animation does not start again and
// a selected text stays selected.

export function setText(node: HTMLElement, value: string): void {
  if (node.textContent !== value) node.textContent = value;
}

/** A custom property of the node's own: its colour, or the place of a stretch on its track. */
export function setVar(node: HTMLElement, name: string, value: string): void {
  if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);
}

export type Drawn<T> = { element: HTMLElement; write(item: T): void };

/** Keeps as many nodes in `box` as there are items, each the same node from one write to the next. */
export function keptList<T>(
  box: HTMLElement,
  make: (first: T) => Drawn<T>,
): (items: readonly T[]) => void {
  const kept: Drawn<T>[] = [];
  return (items) => {
    for (const gone of kept.splice(items.length)) gone.element.remove();
    items.forEach((item, index) => {
      let drawn = kept[index];
      if (drawn === undefined) {
        drawn = make(item);
        kept.push(drawn);
        box.append(drawn.element);
      }
      drawn.write(item);
    });
  };
}
