// Runs in the page: the pictures it shows, for `rework` (ADR 0045): every drawn `<img>` (its
// `currentSrc`, so a `<picture>` answers with the source it chose) and every element with a
// `background-image: url(...)`, one entry per address.
//
// Everything here is serialized into the page: it uses no name from outside the function.

import type { PagePicture } from '../../domain/rework/inventory.ts';

export function readPictures(options: { width: number }): PagePicture[] {
  const MAX = 100;
  /** A picture drawn smaller than this both ways is an icon or a spacer, not a picture. */
  const MIN_SIDE = 48;
  const found = new Map<string, PagePicture>();

  const clean = (text: string): string => text.replace(/\s+/g, ' ').trim();

  /** The nearest heading, else the first text, of the closest block that has one. */
  const nearOf = (element: Element): string => {
    for (let block = element.parentElement; block && block !== document.body; ) {
      const heading = block.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6');
      // biome-ignore lint/performance/useDomNodeTextContent: innerText parts neighbouring blocks, textContent would run their words together
      const label = clean((heading ?? block).innerText);
      if (label !== '') return label.slice(0, 120);
      block = block.parentElement;
    }
    return '';
  };

  const add = (
    element: Element,
    address: string,
    natural: [number, number] | null,
    alt: string | undefined,
  ): void => {
    let src: string;
    try {
      src = new URL(address, document.baseURI).href;
    } catch {
      return;
    }
    if (!/^https?:/.test(src)) return;
    const box = element.getBoundingClientRect();
    const drawn: [number, number] = [Math.round(box.width), Math.round(box.height)];
    if (drawn[0] < MIN_SIDE && drawn[1] < MIN_SIDE) return;
    const known = found.get(src);
    if (known) {
      if (drawn[0] > known.drawn[0]) known.drawn = drawn;
      return;
    }
    if (found.size >= MAX) return;
    const near = nearOf(element);
    const picture: PagePicture = { src, natural, drawn, near, widths: [options.width] };
    if (alt !== undefined && alt !== '') picture.alt = alt;
    found.set(src, picture);
  };

  for (const image of document.querySelectorAll('img')) {
    const address = image.currentSrc || image.src;
    if (address === '') continue;
    const natural: [number, number] | null =
      image.naturalWidth > 0 ? [image.naturalWidth, image.naturalHeight] : null;
    add(image, address, natural, clean(image.getAttribute('alt') ?? ''));
  }
  for (const element of document.querySelectorAll('body *')) {
    const background = getComputedStyle(element).backgroundImage;
    if (background === 'none') continue;
    for (const match of background.matchAll(/url\((['"]?)(.*?)\1\)/g)) {
      const address = match[2];
      if (address !== undefined && address !== '') add(element, address, null, undefined);
    }
  }
  return [...found.values()];
}
