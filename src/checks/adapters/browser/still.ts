// A shot that reaches past the window (a full-page shot, or a clip beyond it) gives the page a size
// of 1 x 1 px for a moment and puts it back. The page's width media queries flip and flip back,
// which starts its own transitions (a sidebar sliding in), and `animations: 'disabled'` cannot help:
// nothing runs before the shot. A shot inside the window changes nothing the page can see.

/** The style given to every shot that reaches past the window, so no transition runs while it is taken. */
export const STILL = '*, *::before, *::after { transition: none !important; }';
