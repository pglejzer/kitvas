// Whether a part the package drew shows anything on the page, as the starter of a package reads it.

/** Whether an element's box shows no area. */
const noArea = (one: Element): boolean => {
  const { width, height } = one.getBoundingClientRect();
  return width === 0 || height === 0;
};

/** A part's element and each element inside it. */
const boxesOf = (part: Element): Element[] => [part, ...part.querySelectorAll('*')];

/** Whether a part draws nothing where it stands: no element, or no box of it shows an area. */
export const drawsNothing = (part: Element | undefined): boolean =>
  part === undefined ||
  boxesOf(part).every((one) => noArea(one) || getComputedStyle(one).visibility !== 'visible');

/** Whether a part has no box with an area, seen or hidden: its own code may hide one it draws. */
export const boxless = (part: Element | undefined): boolean =>
  part === undefined || boxesOf(part).every(noArea);
