// The talk opens at its newest message and stays there while new ones come, as long as the person is
// at the end; once they scrolled up, nothing moves under them.

/** How far from the end still counts as at the end, in px. */
const NEAR_PX = 8;

/** `scroll` is the box that scrolls, `content` what grows in it. */
export function stickToEnd(scroll: HTMLElement, content: HTMLElement): void {
  let atEnd = true;
  scroll.addEventListener('scroll', () => {
    // A hidden pane has no height and says nothing about where the person was.
    if (scroll.clientHeight === 0) return;
    atEnd = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight <= NEAR_PX;
  });
  // Heard before the paint: a new message, the pane shown, the composer or the panel resized.
  const watch = new ResizeObserver(() => {
    if (atEnd) scroll.scrollTop = scroll.scrollHeight;
  });
  watch.observe(scroll);
  watch.observe(content);
}
