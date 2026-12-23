// An element made by a page's script, its words written as text and never as markup.

/** A `tag` element with its class (`''`: none) and, when given, its text. */
export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  content?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className !== '') node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}
