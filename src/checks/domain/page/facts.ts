// What a browser visit measures on a draft page, as plain data for the pure rules (ADR 0044).

/** x, y, width, height in CSS px, page coordinates at scroll 0. */
export type Box = [number, number, number, number];
/** A painted colour, `#rrggbbaa` (alpha `ff` when opaque). */
export type Colour = string;
export type Landmark =
  | 'banner'
  | 'navigation'
  | 'main'
  | 'contentinfo'
  | 'complementary'
  | 'form'
  | 'search'
  | 'dialog'
  | 'region';

export type NodeStyle = {
  fontSize: number;
  fontWeight: number;
  /** px; `normal` counts as 1.2 × fontSize. */
  lineHeight: number;
  /** First family, lower case, unquoted. */
  fontFamily: string;
  textAlign: string;
  color: Colour;
  /** The node's own background colour. */
  background: Colour;
  /** What is painted behind the node: its own and its ancestors' backgrounds composited over white, opaque. */
  ground: Colour;
  backgroundImage: boolean;
  /** True when the node's `::before` or `::after` is drawn and paints a colour or an image. */
  layer: boolean;
  /** Top, right, bottom, left; 0 when the side's style is none or its colour is fully transparent. */
  border: [number, number, number, number];
  /** Colour of the widest visible side; '' when none. */
  borderColor: Colour;
  /** Top-left radius in px. */
  radius: number;
  /** '' when none, else the computed value. */
  shadow: string;
  position: string;
  display: string;
  overflowX: string;
  overflowY: string;
  textOverflow: string;
  /** -webkit-line-clamp; 0 when none. */
  lineClamp: number;
  objectFit: string;
  hyphens: string;
  /** SVG paint, `currentColor` resolved; '' when none or not an SVG element. */
  fill: Colour;
  stroke: Colour;
};

/**
 * Set on text blocks only: a non-inline element whose children are all inline. It counts the
 * block's whole inline content.
 */
export type TextFacts = {
  /** Whitespace collapsed. */
  chars: number;
  /** The lines a person reads: a line that holds only atomic inline children (chips) counts too. */
  lines: number;
  /**
   * Characters on the widest line. An atomic inline child on a line gives the line its characters
   * and its width: characters of the lines × widest line width ÷ sum of line widths (spike 2).
   */
  longest: number;
  /** The first 80 characters, whitespace collapsed. */
  sample: string;
  /** The whole text, whitespace collapsed. */
  whole: string;
  /** The box of the text itself: the union of its line boxes. */
  range: Box;
  /** The first word a line break cuts in two, with `|` at the break ("compo|se"); null when no line ends inside a word. */
  broken: string | null;
};

export type FieldFacts = {
  control: 'input' | 'select' | 'textarea';
  /** The input type, lower case; 'select' or 'textarea' for those. */
  type: string;
  name: string;
  /** '' for password fields. */
  value: string;
  placeholder: string;
  /** `required` or aria-required=true. */
  required: boolean;
  /** aria-invalid=true. */
  invalid: boolean;
  autocomplete: string;
  /** How the field is named. */
  label: 'visible' | 'hidden' | 'aria' | 'placeholder' | 'none';
  labelText: string;
  /** Null unless label is 'visible'. */
  labelBox: Box | null;
  /** The aria-describedby and aria-errormessage targets, in order. */
  described: { text: string; box: Box | null; errorMessage: boolean }[];
  /** Node index of the nearest fieldset, role=group or role=radiogroup; -1 when none. */
  group: number;
  /** The group's legend or accessible name; '' when none. */
  groupName: string;
  /** Node index of the form; -1 when none. */
  form: number;
  /** A mark in the label text: `*` or "required" gives 'required'; "optional" gives 'optional'. */
  mark: 'required' | 'optional' | null;
  /** aria-hidden="true" and out of the tab order: a system's hidden form value behind its visible control. */
  unreachable: boolean;
  /** Inside a table row (`tr`, role=row). */
  inRow: boolean;
  /** The box of the visible legend or label of `group`; null when the group has none on screen. */
  groupLabelBox: Box | null;
};

export type ActionFacts = {
  kind: 'button' | 'link';
  /** Accessible name (Playwright's or the same rules: aria-labelledby, aria-label, text, title, alt). */
  name: string;
  /** Visible text. */
  text: string;
  /** The raw href attribute; null for buttons. */
  href: string | null;
  submit: boolean;
  disabled: boolean;
  /** aria-haspopup or aria-expanded is present. */
  menu: boolean;
  /** Rendered lines of the visible label (line boxes grouped by top); 1 when it has none to measure. */
  lines: number;
};

export type ImageFacts = {
  natural: [number, number];
  /** Has width and height attributes, or a CSS aspect-ratio other than auto. */
  sized: boolean;
  alt: string | null;
  /** The current source is an SVG (`.svg` path or `data:image/svg+xml`). */
  vector: boolean;
};

export type FactNode = {
  /** Index of the parent in `nodes`; -1 when the parent is the walk's root (#root or body) or outside the cap. */
  parent: number;
  /** Element id: the node's own data-ks, else the nearest ancestor's; null outside any. */
  ks: string | null;
  ownKs: boolean;
  /** Lower case. */
  tag: string;
  /** The element's id attribute; null when absent. */
  domId: string | null;
  /** The explicit role attribute, if any. */
  role: string | null;
  /** 1–6 for h1–h6 or role=heading with aria-level; 0 when not a heading. */
  heading: number;
  /** The nearest landmark, the node itself included. */
  landmark: Landmark | null;
  box: Box;
  /** Visually hidden: a box of 1 px or less in a dimension, clipped to nothing, off the page, or cut away by an `overflow: hidden|clip` ancestor (ADR 0047). */
  hidden: boolean;
  style: NodeStyle;
  text: TextFacts | null;
  /** Only when overflow-x or overflow-y is hidden or clip: scrollWidth, clientWidth, scrollHeight, clientHeight. */
  scroll: [number, number, number, number] | null;
  /** Only when overflow-x is auto or scroll and the scrollbar is not hidden by CSS: scrollWidth less clientWidth. A headless browser draws no scrollbar, so no box or shot shows it. */
  scrollbarOver: number | null;
  field: FieldFacts | null;
  action: ActionFacts | null;
  image: ImageFacts | null;
  /** An inline svg's own accessible name (aria-label, aria-labelledby, title); '' when it has none, null for any other element. */
  svgName: string | null;
  /** aria-busy=true. */
  busy: boolean;
  /** role status, alert or progressbar, or an aria-live value; null when none. */
  live: string | null;
  /** The element's own aria-current; null when absent. */
  current: string | null;
};

export type FocusStop = {
  node: number;
  /** Some visible style differs from the unfocused element (computed style, or a pixel change when nothing computed changed). */
  changed: boolean;
  /** The indicator colour: outline, else box-shadow, else border when it changed; null when none. */
  ring: Colour | null;
  /** The ground just outside the node's box. */
  ringGround: Colour | null;
  /** The outline is the browser's own (`auto` style). */
  defaultRing: boolean;
  covered: 'none' | 'partly' | 'fully';
};

/** One text of a control, read while the control is under the pointer or has keyboard focus. */
export type StateText = {
  /** The element that holds the text; the control's own index when the holder is outside the walk. */
  node: number;
  /** The text as painted: its colour, with its alpha and the opacity of its ancestors, laid over `ground`. Opaque. */
  ink: Colour;
  /** What is painted behind the text: the backgrounds composited over white, opaque (as `NodeStyle.ground`). */
  ground: Colour;
  /** 24 px and up, or 18.66 px and up at weight 700 and up (WCAG large text). */
  large: boolean;
  /** A background image lies behind the text, so `ground` is a guess. */
  unsure: boolean;
};

/** A control whose text is painted differently in a state than at rest, or that gets a fill under the pointer (the `states` pass, ADR 0085). */
export type StateRead = {
  /** The control. */
  node: number;
  /** Under a real pointer, or with keyboard focus (`:focus-visible`). */
  state: 'hover' | 'focus';
  /** aria-pressed, aria-selected or aria-checked is "true", or aria-current is set and not "false". */
  on: boolean;
  /** The control's accessible name or text, at most 40 characters. */
  name: string;
  /** Only the texts whose ink or ground differs from rest; empty when only a fill appeared. */
  texts: StateText[];
  /**
   * The outermost box, from the control up through its ancestors, whose own background is another
   * colour under the pointer than at rest and is not fully transparent (`box` as under the pointer,
   * in page coordinates); null with keyboard focus and when no background changed.
   */
  fill: { node: number; box: Box } | null;
};

/** What using a control did to the page (the `press` pass, ADR 0085). */
export type PressRead = {
  node: number;
  /**
   * `button`: pressed. `choice`: one of a group of toggles, tabs or radios, pressed. `select`:
   * another value chosen. `search`: text typed.
   */
  kind: 'button' | 'choice' | 'select' | 'search';
  /** The control's accessible name or text, at most 40 characters. */
  name: string;
  /** `none`: nothing changed. `own`: only the control, or its group, changed. `page`: something else changed. */
  effect: 'none' | 'own' | 'page';
  /** A layer this use opened is painted under something else at the layer's middle. */
  covered: boolean;
  /** Pairs of text blocks (indexes in `nodes`) that overlap after this use and did not before it. */
  overlapping: [number, number][];
};

export type FixedBar = {
  node: number;
  edge: 'top' | 'bottom' | 'other';
  height: number;
  /** Its top edge in the viewport when measured. */
  top: number;
};

/** The constraint of a field the browser refuses (the `forms` pass). */
export type Refusal = 'pattern' | 'type' | 'min' | 'max' | 'step' | 'length' | 'required';

export type PageFacts = {
  viewport: [number, number];
  scrollWidth: number;
  bodyFontSize: number;
  /** Visible elements under #root (a draft) or body (a live page) in document order (w > 0, h > 0, visibility not hidden), at most FACTS_NODE_CAP. */
  nodes: FactNode[];
  truncated: boolean;
  /** Fixed and sticky elements, measured one viewport down the page. A box as tall as the window (a showpiece's stage) is pinned over the page, no bar, and is left out. */
  fixed: FixedBar[];
  /** Tab order; empty when the pass did not run or failed. */
  focus: FocusStop[];
  /** The 390 visit only: the same page resized to REFLOW_VIEWPORT. */
  reflow: { scrollWidth: number; over: number[] } | null;
  /**
   * Absolutely placed elements that reach past the page's right edge out of a scroll box that does
   * not hold their containing block: the element and that scroll box.
   */
  escapes: { node: number; scroller: number }[];
  /**
   * After SPACING_OVERRIDE. `clipped`: text blocks that are newly cut, never their container and
   * never visually hidden text. `overlapping`: pairs of text blocks that newly overlap. Null when
   * the pass did not run or failed.
   */
  spacing: { clipped: number[]; overlapping: [number, number][] } | null;
  /** Controls whose text changes under the pointer or with focus; empty when the pass did not run or failed. */
  states: StateRead[];
  /** What using each control did; empty when the pass did not run or failed. */
  press: PressRead[];
  /** The control whose use left the page and how many after it were not used; null when the pass ran to its end. */
  pressLeft: { node: number; name: string; unused: number } | null;
  /** Fields the browser refuses once their form is filled; empty when the pass did not run or failed. */
  refused: { node: number; name: string; constraint: Refusal }[];
  /** The first family of a text element's computed font that the page cannot draw, each once. */
  missingFonts: string[];
  /**
   * Targets of in-page links this page did not draw at load that it drew once the link was
   * followed (the address's hash set to it and the page settled), as the link writes them.
   */
  followed: string[];
  /**
   * Lines of text the page drew only once one of its openers was pressed (a menu button, a
   * disclosure), as a person finds them there, and `actions`, the ones among them that name a link,
   * a button or a menu's item; empty when the pass did not run or failed.
   */
  revealed: { lines: string[]; actions: string[] };
  /**
   * Graphics with no text of their own (an inline svg, `role="img"`, a vector image, a vector
   * background), each from three shots of its box: the pixels it draws and the share of them that
   * do not stand out from what is behind (`graphicShare`); empty when the pass did not run or failed.
   */
  graphics: { node: number; covered: number; share: number }[];
};

/**
 * The id an in-page link points at, as written and decoded; null for any other link, a bare hash and
 * a hash router's route (`#/settings`, `#!/settings`), which leads out of the screen to no id.
 */
export function anchorTarget(href: string): { target: string; decoded: string } | null {
  if (!href.startsWith('#') || href.length <= 1 || /^#!?\//.test(href)) return null;
  const target = href.slice(1);
  try {
    return { target, decoded: decodeURIComponent(target) };
  } catch {
    // A malformed escape: compare the raw text.
    return { target, decoded: target };
  }
}

export type DeepFacts = {
  /** Short leaf texts made 3× longer, compared with the baseline. */
  longText: { clipped: number[]; over: number[] };
  /** Number-only texts replaced by LONG_NUMBER, compared with the baseline. */
  longNumber: { clipped: number[]; over: number[] };
  /** The 390 visit only, with reduced motion emulated. */
  motion: { running: number[]; autoplay: number[]; pause: boolean } | null;
  /** The 390 visit only: characters of visible text at LANDSCAPE_VIEWPORT and at 390×844, and whether html or body is rotated. */
  orientation: { landscape: number; portrait: number; rotated: boolean } | null;
  /** Pixel-sampled contrast of the nodes in `contrastUnsure`. */
  contrast: { node: number; ratio: number; large: boolean }[];
};

export const FACTS_NODE_CAP = 3000;
export const FOCUS_STOP_CAP = 60;
/** The most controls the `states` pass puts under the pointer and focuses. */
export const STATE_CONTROL_CAP = 60;
/** The most controls the `press` pass uses. */
export const PRESS_CONTROL_CAP = 40;
/** The most openers (a menu button, a disclosure, a details) the `reveal` pass opens. */
export const REVEAL_CAP = 20;
/** The most forms, and the most fields in all, the `forms` pass fills. */
export const FORM_CAP = 5;
export const FORM_FIELD_CAP = 30;
/** The most links the `views` pass follows. */
export const VIEW_CAP = 12;
export const REFLOW_VIEWPORT = { width: 320, height: 568 } as const;
export const LANDSCAPE_VIEWPORT = { width: 844, height: 390 } as const;
/**
 * The widths between the phone and the laptop every screen check visits (ADR 0197): a picture is
 * written, and only the width rules run.
 */
export const BETWEEN_VIEWPORTS = [
  { width: 600, height: 960 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
] as const;
/** The wide screen every screen check visits: a picture is written, and only the width rules run. */
export const WIDE_VIEWPORT = { width: 1920, height: 1080 } as const;
/** The widths only `--deep` visits, measured only (ADR 0073). */
export const DEEP_VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 2560, height: 1440 },
] as const;
/** WCAG 1.4.12. */
export const SPACING_OVERRIDE =
  '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';
export const LONG_NUMBER = '-1,234,567,890.12';
