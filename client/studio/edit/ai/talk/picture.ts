// A picture of a message as a small thumbnail: in the talk, and in the composer before it is sent.

import { el } from '../../props/controls/controls.ts';

export type Picture = {
  /** The file in the draft's `src/img`. */
  file: string;
  /** Where the thumbnail loads from; `null`: nowhere yet. */
  url: string | null;
};

/** One item of a `.claude-pictures` list: the picture, or its name while it cannot be shown. */
export function pictureItem({ file, url }: Picture): HTMLLIElement {
  const item = el('li', 'claude-picture');
  item.title = file;
  const name = el('span', 'k-clip claude-picture-name', file);
  if (url === null) {
    item.append(name);
    return item;
  }
  const image = el('img');
  image.alt = file;
  // A stored file reaches the prototype's address with the next build.
  image.addEventListener('error', () => image.replaceWith(name));
  image.src = url;
  item.append(image);
  return item;
}
