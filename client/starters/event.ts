// The event a starter gives a method of the package that takes the event a person opens a
// component with: made on the component's own element, as a press there makes it. A method that
// takes a number instead (a scroll's depth) and opens once it passes an input is given the same.

/**
 * The event a person makes on `target`, as a method that takes one reads it: the element it
 * happened on, where in the page (its top left corner), and what stops it going further. Compared
 * with a number, it stands above any.
 */
export function eventOn(target: Element): object {
  const { left, top } = target.getBoundingClientRect();
  const nothing = (): void => undefined;
  return {
    type: 'click',
    target,
    currentTarget: target,
    pageX: left + window.scrollX,
    pageY: top + window.scrollY,
    clientX: left,
    clientY: top,
    stopPropagation: nothing,
    preventDefault: nothing,
    valueOf: () => Number.MAX_SAFE_INTEGER,
  };
}
