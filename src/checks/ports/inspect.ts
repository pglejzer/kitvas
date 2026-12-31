// A look at one example page of a kit's catalog (`BrowserSession.inspect`) and what it reports.

import type { Act } from '../../compile/index.ts';
import type { Lacking, SwapRole, ThemeProperty } from '../../kit/index.ts';
import type { StyleCounts } from '../domain/scan/style-counts.ts';

/** A colour the page should paint no more in its role; what stands in `except` (a selector) may. */
export type PaintedColor = { color: string; role: SwapRole; except?: string };

/** A look at one example page of a kit's catalog, for `kit verify`. */
export type Inspect = {
  /** Absolute path of the catalog's build/html/index.html. */
  page: string;
  /** The query, `?example=Button.1`. */
  search: string;
  /** A theme of the kit to open the page in: the address gets `opt-theme=<id>` (ADR 0114). */
  theme?: string;
  width: number;
  height: number;
  /** Custom properties to read, computed on the first element inside `#root` (or `:root`). */
  vars: string[];
  /** Font families to ask the page about, once its fonts are ready. */
  fonts: string[];
  /**
   * The element ids of kit components to look for as classes. Given, the page opens with the class
   * probe on (`CLASS_PROBE` in its address), which gives each kit component its id as a class.
   */
  classes?: string[];
  /**
   * The name of the build the page shows. Given, the example of `search` is drawn in a page of this
   * build kept loaded, through the page's `__KITVAS_DRAW__`, not by opening the address afresh; a
   * kept page that last loaded a build of another name loads again. The report is read the same way,
   * and `base` is not read and keeps its default. Only `kit compile`'s trial asks for it, and takes
   * only a `failed` answer as final: a page warned once may stay quiet on the next example.
   */
  warm?: string;
  /**
   * What is done on the page once it settled, before it is read: `type` is typed into the first text
   * field of `#root`; `fire` makes the page fire each listener and observer a kit component gave it.
   */
  act?: Act;
  /** Count the spacing, radii, shadows and sizes of type of what `#root` draws (`InspectReport.counts`). */
  counts?: true;
  /** Selectors to look for under the body (`InspectReport.matched`). */
  matches?: readonly string[];
  /** Given, an empty list too: `InspectReport.stays` for these colours, `images` and `lowContrast`. */
  painted?: readonly PaintedColor[];
  /**
   * Read what tells the page's theme, `InspectReport.root` and `InspectReport.paints`, and what the
   * page lacks, `InspectReport.lacking`.
   */
  root?: true;
};

export type InspectReport = {
  /** `document.documentElement.dataset.example` after rendering: `shown`, `failed` or absent. */
  example: 'shown' | 'failed' | null;
  /** Page errors and console errors, as text. */
  errors: string[];
  /** Requests that failed: `<url> (<reason>)`. */
  failed: string[];
  /** The element ids (`data-ks`) on the page after rendering, each once. */
  marks: string[];
  /** Of `marks`, those some element of the page draws: one with a box, not `display: none`, not `hidden`. */
  drawn: string[];
  /** Each element id on the page to the lower-case tag of its first element. */
  tags: Record<string, string>;
  /** Each element id on the page to the distinct lower-case tags inside its elements, sorted. */
  inner: Record<string, string[]>;
  /**
   * React's contexts on a catalog page (`client/frame/page/react/contexts.ts`), each by its id: its
   * creation order in the page, or, for a key of Vue's `provide` and `inject`, a number made from its
   * text; the same on every page of one catalog. `missing`: the contexts read
   * with no provider above, in read order. `misses`: each kit name to those of them read in that kit
   * component or in anything it draws or holds. `provides`: each kit name to the contexts whose
   * provider stands nearest under that kit component in the drawn tree. `through`: each kit name an
   * example writes to those a kit component it draws itself provides. `rendered`: each kit name
   * React mounted to the lower-case tag of its first host element in layout, `#text` when a text
   * of it stands before that, `''` when nothing of it is in layout. Empty on any other page.
   */
  contexts: {
    missing: number[];
    misses: Record<string, number[]>;
    provides: Record<string, number[]>;
    through: Record<string, number[]>;
    rendered: Record<string, string>;
  };
  /**
   * Each kit name React mounted to the distinct lower-case tags of every host element React made
   * under it, in layout or not, sorted.
   */
  hosts: Record<string, string[]>;
  /**
   * Of `blank`, the kit names whose first element in layout is a live region (`aria-live`, or role
   * `status`, `alert` or `log`).
   */
  silent: string[];
  /** The kit names with something in layout, none of which shows a text, a graphic or a control. */
  blank: string[];
  /** Each kit name whose first element in layout has a `role` attribute to that role. */
  roles: Record<string, string>;
  /**
   * Each kit name to what it did outside its own boxes, put down to the component React was
   * rendering or running an effect for when the call was made (`client/frame/page/react/effects.ts`):
   * `head:<tag>` a node put under `head`; `rules:<n>` the rules of the `style` elements it rendered
   * plus those it inserted; `html@<attr>` and `body@<attr>` an attribute set, or a class added;
   * `storage:<key>`; `listens:<type>` and `observes:<kind>` (`mutation`, `resize`, `intersection`) a
   * listener or an observer it gave the page; `fired:<type or kind>` one the page fired (`act.fire`)
   * that returned without throwing; `missed:<selector>` a lookup in the document that matched
   * nothing, at most 8; `window:<name>` a key of `window`, or a symbol by its description, that
   * appeared while the markup of a `server` example went in. A name that did none of these is absent.
   */
  effects: Record<string, string[]>;
  /** `#root` holds a `button` with `aria-expanded="false"`: something on the page opens. */
  expands: boolean;
  /**
   * The distinct custom properties read with `var()` and no fallback by the style rules that match
   * the first element with an element id (a pseudo-element's rule counts) and that compute to
   * nothing on it: names nothing above it sets.
   */
  unresolved: number;
  /**
   * The relative luminance (0 to 1) of the first opaque background met from the first element with
   * an element id up through its ancestors; 1 when none is opaque.
   */
  lightness: number;
  /** Of `Inspect.classes`, those some element of the page has as a class. */
  classes: string[];
  /** The values of the elements under `#root`, by use, when `Inspect.counts` is on; else empty lists. */
  counts: StyleCounts;
  /** Of `Inspect.matches`, those some element under the body matches. */
  matched: string[];
  /**
   * The elements that still paint a colour of `Inspect.painted` in its role, each once; for the role
   * of a custom property, the outermost elements where it has the colour. `element` is the tag with
   * its classes, `::before` or `::after` behind it.
   */
  stays: { color: string; role: SwapRole; element: string }[];
  /** How many elements draw an image, when `Inspect.painted` is given. */
  images: number;
  /** The texts whose contrast with their ground is too low, when `Inspect.painted` is given. */
  lowContrast: { element: string; ratio: number; text: string }[];
  /** An element or a text under the body has a box: the page shows something. */
  content: boolean;
  /**
   * The page's visible text: each text node under the body whose range has a box, its own data
   * (not as styled), in document order, joined by a space, whitespace collapsed, at most 2000
   * characters; `''` on a page that was not read.
   */
  text: string;
  /** Computed value of each asked variable, trimmed; `''` when it has none. */
  vars: Record<string, string>;
  /**
   * Each asked variable painted by the browser as a colour, `#rrggbb` (or `#rrggbbaa` when not
   * opaque); `null` when its value is not a colour. Lets oklch, hsl and named colours be compared
   * with the kit's hex values.
   */
  colors: Record<string, string | null>;
  /**
   * Each asked variable laid out as a width, in px; `null` when its value is no length. Lets a
   * `calc()` (`calc(var(--radius) - 2px)`) be compared with the kit's px.
   */
  lengths: Record<string, number | null>;
  /**
   * Each asked variable as the browser writes a `box-shadow` (colours as `rgb()`, lengths in px);
   * `null` when its value is no shadow.
   */
  shadows: Record<string, string | null>;
  /** Each asked variable as the browser writes a `transition-timing-function`; `null` when it is none. */
  easings: Record<string, string | null>;
  /**
   * What the page keeps of a base. `margin`: some sheet of the page other than the catalog's own
   * `body` rule sets the body's margin. `font`: text in the example's root has another font than
   * a blank frame's body has.
   */
  base: { margin: boolean; font: boolean };
  /**
   * Each asked family: whether the page draws it (a face it loaded or one installed on the
   * machine). One that could not be read counts as drawn.
   */
  fonts: Record<string, boolean>;
  /**
   * With `Inspect.root`, the custom properties a rule for the page's root alone declares, then those
   * of a theme on a class of the page, each with its computed value there, once each in the order of
   * the sheets; else empty.
   */
  root: ThemeProperty[];
  /**
   * With `Inspect.root`, the distinct computed text, ground and border colours of the elements under
   * and with the body that have a box, as the browser writes them; else empty.
   */
  paints: string[];
  /** With `Inspect.root`, what the page has no style and no font for; else empty lists. */
  lacking: Lacking;
  /** With `Inspect.root`, what switches each other colour scheme its sheets hold; else empty. */
  schemes: string[];
};
