# Fixture site

A static page for `kit scan` tests, served by the tests on 127.0.0.1 (so they pass `--allow-private`, or a policy that allows it). The `acme-written` fixture kit copies its button and card, and its examples point at this page's crops.

- `index.html`: a heading, a text field, a card with a shadow, a button inside `main`, an image at `/private.png` (a subresource a policy may refuse), and a cookie banner fixed at the bottom with its own button (found last).
- `empty.html`: an empty `main`, no candidates.
- `private.html`: what `/redirect-to-private` leads to in the redirect test.
- `overlay.html`: a fixed dialog over half the window with its own button (an overlay, found last), a page button, and a button added only after the page is scrolled.
- `noviewport.html`: a heading and a paragraph with no viewport meta (the survey test reads `viewportMeta: false`).
- `responsive.html`: a page that differs by width, for the rework invariant test: an unnamed inline svg logo in a link named by `aria-label`, header links in a `display: contents` row with `overflow-x: auto`, a price, and from 768 px another search form and another main action than below it.
- `tall.html`: ten blocks of plain colour, 900 px each, so the page is 9000 px tall (the survey test reads a whole-page shot with its parts).
- `pictures.html`: for the pictures of a rework: two `<img>` of one address, an icon of 24 px, a `<picture>`, an address that redirects (`/moved.png` to `/photo.png`), an SVG, a lazy image far down, a background image and an inline `data:` image.
- `modules.html`: for the modules of a rework at 1280 px: a grid of four product cards in wrappers (one with a line more) on a section with its own ground that spans the page, three bordered cards that each hold a bordered box, three figures split by lines, a buy panel in a wrapper of its size, three alike groups of three tiles; and what is no module: a list of plain links, a box with no text, a hidden panel, a dialog, and the boxes of the page's header and footer.
- `motion.html`: a button with a transition, two closed panels (`display: none`) that slide, lists of transitions of different lengths, a link whose `::after` widens and a spinning element.
- `widths.html`: a page whose layout changes at 700 px (a list from one to three columns), at 970 px (a fixed bar goes away) and at 1100 px (a script draws an aside), with a heading sized in `vw` that changes at none.
- Every page except `noviewport.html` has a viewport meta, as real sites do: at phone width the scan runs as a phone, and a page without one would be laid out at about 980 px.
- Expected first candidates at 1280 px: `button-0` is "Save changes", `card-0` is the card, the banner's "Accept cookies" button comes after every button in `main`.
