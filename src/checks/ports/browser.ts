// A browser that opens a built page and reports what it saw.

import type { OptionChoice } from '../../shared/index.ts';
import type { Pixels } from '../domain/kit/look-score.ts';
import type { PageFacts } from '../domain/page/facts.ts';
import type { LayerFacts, PlacedRead } from '../domain/page/layers.ts';
import type { PageReport } from '../domain/page/page.ts';
import type { InventoryItem, PagePicture } from '../domain/rework/inventory.ts';
import type { PageModule } from '../domain/rework/modules.ts';
import type { LayoutWidth } from '../domain/scan/layout-widths.ts';
import type { PageLook, ScanFacts } from '../domain/scan/scan-facts.ts';
import type { StyleCounts } from '../domain/scan/style-counts.ts';
import type { Inspect, InspectReport } from './inspect.ts';

export type { Inspect, InspectReport } from './inspect.ts';

export type Visit = {
  /** Absolute path of build/html/index.html. */
  page: string;
  state: string;
  width: number;
  height: number;
  /** Absolute path the full-page screenshot is written to; null: no screenshot. */
  screenshot: string | null;
  /**
   * Absolute path the start page's picture is written to (the top of the page at half size, WebP);
   * null: none. A picture that cannot be taken is left out and fails nothing.
   */
  card: string | null;
  /**
   * Absolute folder a small picture of each section is written to beside the card,
   * `<Component>.webp` (`SECTION_PICTURE`); absent: none.
   */
  cards?: string;
  /**
   * Absolute folder each section is cut out to, `<Component>-<width>.png`, a section taller than a
   * part leaving the rest of its parts in `parts/` beside it; absent: none.
   */
  sections?: string;
  /** The extra passes after axe, in the order of ADR 0044. */
  passes: Pass[];
  /** The option values that differ from the defaults (plan 25); `{}` is the default combination. */
  options: OptionChoice;
};

/**
 * `reflow` runs only at 390: the page resized to 320×568. `deep` only with `kitvas check --deep`.
 * `states` puts each control under the pointer and gives it focus; `reveal` opens each opener and
 * closes it again; `graphics` shoots each graphic hidden and inverted to see whether it stands out
 * from what is behind it; `press` uses each control and runs only at 1280, last, because it changes
 * the page for good (ADR 0085).
 */
export type Pass =
  | 'focus'
  | 'reflow'
  | 'spacing'
  | 'deep'
  | 'craft'
  | 'states'
  | 'reveal'
  | 'graphics'
  | 'press'
  | 'forms'
  | 'views';

/**
 * Whether a request of a scan may go out: called for every request of the page, its frames and its
 * redirects. False drops the request; for the page's own document the scan ends `blocked`.
 */
export type ScanPolicy = (url: URL) => Promise<boolean>;

/** One web page at one width, for `kit scan`. */
export type Scan = {
  url: string;
  /** One of SCAN_WIDTHS; the height is SCAN_HEIGHT. */
  width: number;
  /** Absolute folder the adapter writes `page.png` and `crops/<id>.png` into. */
  out: string;
  policy: ScanPolicy;
};

/** One live page at one width, for `rework new --url` and `craft new --url` (ADR 0045). */
export type Survey = {
  url: string;
  width: number;
  height: number;
  /** Absolute path of the screenshot to write. */
  shot: string;
  /** Absolute folder the picture of each module goes to, `<id>.png`; absent: no modules are read. */
  modules?: string;
  policy: ScanPolicy;
};

export type SurveyReport =
  | {
      state: 'surveyed';
      facts: PageFacts;
      inventory: InventoryItem[];
      pictures: PagePicture[];
      /** The spacing, radii, shadows and sizes of type the page uses, counted by value. */
      counts: StyleCounts;
      /** The cards, list rows and panels of the page; [] when not asked. */
      modules: PageModule[];
      /** The page's own colours and typeface. */
      look: PageLook;
      viewportMeta: boolean;
    }
  /** The page, or a redirect of it, was refused by the policy. */
  | { state: 'blocked'; url: string }
  | { state: 'failed'; error: string };

/** One live page walked through the widths, for `rework new --url` and `kit scan` (ADR 0198). */
export type WidthWalk = {
  url: string;
  /**
   * Absolute folder of the pictures just under and at each width found, `<width - 1>.png` and
   * `<width>.png`; one that is there already stays.
   */
  shots: string;
  policy: ScanPolicy;
};

export type WidthsReport =
  /** Ascending; [] for a page whose layout changes at no width. */
  | { state: 'walked'; widths: LayoutWidth[] }
  | { state: 'blocked'; url: string }
  | { state: 'failed'; error: string };

/** One live page opened to keep the bytes of the pictures it is asked for, for `rework images`. */
export type PictureFetch = {
  url: string;
  width: number;
  height: number;
  /** The addresses of the pictures to keep, as the page asks for them. */
  wanted: string[];
  policy: ScanPolicy;
};

export type PictureFetchReport =
  /** The bytes of each wanted address the page answered; an address the page never asked for is missing. */
  | { state: 'fetched'; pictures: { src: string; bytes: Uint8Array }[] }
  | { state: 'blocked'; url: string }
  | { state: 'failed'; error: string };

/**
 * A page at the person's address shot at one width and set beside a reference, for
 * `kitvas handoff compare` (plan 22, task 3).
 */
export type Match = {
  url: string;
  width: number;
  height: number;
  /** The region to shoot; null: the full page. */
  selector: string | null;
  /** Absolute paths: the shot to write, the reference to read. */
  shot: string;
  reference: string;
  /** Both images are scaled by one factor until neither has more pixels than this. */
  maxPixels: number;
  policy: ScanPolicy;
};

export type MatchReport =
  | { state: 'matched'; rendered: Pixels; reference: Pixels; scale: number }
  /** The page, or a redirect of it, was refused by the policy. */
  | { state: 'blocked'; url: string }
  /** No element matches the selector. */
  | { state: 'missing'; selector: string }
  | { state: 'failed'; error: string };

export type ScanReport =
  | { state: 'scanned'; facts: ScanFacts }
  /** The page, or a redirect of it, was refused by the policy. */
  | { state: 'blocked'; url: string }
  /** It did not load within SCAN_TIMEOUT_MS, or the browser failed. */
  | { state: 'failed'; error: string };

/** One box cut out of an image, for `kit crop`. */
export type Crop = {
  /** Absolute path of a PNG, JPEG or WebP file. */
  image: string;
  /** x, y, width, height in the image's pixels; clamped to the image. */
  box: [number, number, number, number];
  /** Image pixels per CSS pixel; the crop is scaled by 1 / scale. */
  scale: number;
  /** Absolute path of the PNG to write. */
  out: string;
};

export type CropReport =
  | { state: 'written'; width: number; height: number }
  | { state: 'failed'; error: string };

/** One rendered catalog example and its reference, decoded for `lookScore`. */
export type Capture = {
  /** Absolute path of the catalog's build/html/index.html. */
  page: string;
  /** The query, `?example=Button.1`. */
  search: string;
  width: number;
  height: number;
  /** Absolute path the example's screenshot (its root element's box) is written to. */
  shot: string;
  /** Absolute path of the reference image. */
  reference: string;
};

export type CaptureReport = {
  /** Page errors, an example that failed, a missing element, an image too large to decode. */
  errors: string[];
  /** The example's root element on white; undefined when it could not be captured. */
  rendered: Pixels | undefined;
  /** The reference on white; undefined when it could not be read or is over PIXELS_MAX. */
  reference: Pixels | undefined;
};

/** A built draft page walked for its layers at one width, for the hand-off to Figma (plan 21). */
export type LayerVisit = {
  page: string;
  state: string;
  width: number;
  height: number;
  /** The longest inline SVG markup handed back whole; a longer one is `null`. */
  svgMax: number;
};

export type LayerReport =
  | { state: 'walked'; facts: LayerFacts }
  | { state: 'failed'; error: string };

/**
 * One page measured for the step `original` of `kit verify` (ADR 0093): a catalog example, or the
 * original kitvas drew from the project's code. Opened from disk with the network off.
 */
export type Measure = {
  /** Absolute path of the HTML file. */
  page: string;
  /** The query, `?example=Button.1`; `''` for an original. */
  search: string;
  width: number;
  height: number;
  /** Absolute path the PNG of the root's first element that paints, at rest, is written to. */
  shot: string;
  /** The most controls put under the pointer, given focus and pressed. */
  controls: number;
  /** Selectors and declarations (`[property, value]`) the page is asked whether it reads. */
  probe?: { selectors: string[]; declarations: [string, string][] };
  /**
   * For an original the package drew and its run walked (ADR 0129): the states its own code sets.
   * While such a state is read at its width, its markup stands under #root in place of the page's
   * own, with focus on the element it marks (`FOCUS_MARK`), or nowhere when it marks none, and the
   * pointer where it marks it (`POINT_MARK`).
   */
  states?: ScriptedState[];
  /**
   * For a copy held to an original whose package's run walked it: the controls it is clicked on, each
   * on the page loaded anew, where the run kept a `click`. What an action opens in such a page
   * outside #root is read under it, last, as the states of its original hold it.
   */
  clicks?: number[];
  /** What the run's walk visited besides the page's controls, found by its place under #root. */
  heard?: Heard[];
};

/**
 * An element of an example that is no control by its markup, though the package's code hears a press
 * or the pointer on it: the number it is visited by (after every control's), and its tag with its
 * place among the example's elements of that tag, from 0 (`li 3`).
 */
export type Heard = { control: number; on: string };

export type MeasureState = 'rest' | 'hover' | 'focus' | 'active' | 'click';

/**
 * A state a page's script set, as markup: what stands in the example then, `FOCUS_MARK` on the
 * element that has focus and `POINT_MARK` on the one under the pointer; empty when the input took
 * the example off the page. `control` is the control's number in document order, from 0; `width`
 * the window's width it was set in. Rest (`control` -1) is kept only in a window where the code
 * draws the example otherwise than in the first. `outside`: what the action opened outside the
 * example, as a run answers it; in a kept file it stands at the end of `html`. `on`: where the
 * element stands, for one that is no control by its markup (`Heard`).
 */
export type ScriptedState = {
  state: MeasureState;
  control: number;
  on?: string | undefined;
  html: string;
  outside?: string | undefined;
  width: number;
};

export type MeasuredFrame = {
  state: MeasureState;
  /** The control's number in document order; -1 at rest. */
  control: number;
  facts: LayerFacts;
  outlines: PlacedRead[];
  /** A display: of each component root in an original (`app-card`), of every element in a copy (W37). */
  hosts: PlacedRead[];
  /** The element under #root that has focus, by place; null when none has. */
  focus: Pick<PlacedRead, 'place' | 'element'> | null;
  /**
   * The page's script set this state: the markup under #root differs from the markup at rest, or
   * focus given to the control is on another element. For an original, so is a state read on the
   * markup a run kept (`Measure.states`). Always false at rest.
   */
  scripted: boolean;
};

export type MeasureReport =
  | {
      state: 'measured';
      /** `rest` first, then for each control `hover`, `active`, `focus`, each when it took, then each `click`. */
      frames: MeasuredFrame[];
      /** The shot at rest. */
      pixels: Pixels;
      /** What of `probe` the page does not read. */
      unread: string[];
    }
  /** The example draws nothing where it stands: its element has no box to shoot. */
  | { state: 'empty' }
  | { state: 'failed'; error: string };

/**
 * Catalog examples shot as PNG files one after another in one context, for the editor's Insert
 * pane (ADR 0075). Unlike `capture` nothing is compared: the page's own background is in the shot.
 */
export type ShotBatch = {
  /** Absolute path of the catalog's build/html/index.html. */
  page: string;
  width: number;
  height: number;
  /** Device pixels per CSS pixel. */
  scale: number;
  shots: PreviewShot[];
};

export type PreviewShot = {
  /** The query, `?example=Button.1`. */
  search: string;
  /** The element shot: the first that matches this selector. */
  target: string;
  /** True: its box widened by the reach of its shadow, as `capture` takes it. False: the box exactly. */
  reach: boolean;
  /** Absolute path of the PNG to write. */
  out: string;
};

export type ShotReport =
  /** `width` and `height` in CSS pixels; `backdrop` is the page's background as `#rrggbb`. */
  | { state: 'written'; width: number; height: number; backdrop: string | null }
  | { state: 'failed'; error: string };

/**
 * One script run in a blank page with the network off, for the reference run of a compiled kit:
 * the one place a package's own code runs. Nothing of Node is handed to the page.
 */
export type PageRun = {
  /**
   * The folder the page stands at: at its page address the page loads the files its styles name
   * (their fonts), as the judge's pages do, while nothing reaches the network.
   */
  dir: string;
  /** Style texts added to the page, in order. */
  css: string[];
  /** One script, added after the styles. */
  script: string;
  /** The name of the global function the script leaves; it is called with `input`. */
  call: string;
  input: unknown;
  timeoutMs: number;
  /**
   * The reference run's walk (ADR 0129). With it the function answers a `PageStarted`, kept in the
   * page; each of its examples, then each one its `open` opens, is walked as `measure` walks a page
   * (at most `controls` controls, each under a real pointer, pressed, given focus and clicked) for at most
   * `ms` more, and its `end`, given the states the page's script set, answers the run. It walks in
   * each of `windows` in turn, as the judge's pages are sized.
   */
  walk?: { controls: number; ms: number; windows: { width: number; height: number }[] };
};

/** What the function of a walked run answers, inside the page. */
export type PageStarted = {
  /** The examples to walk, each with the selector of the elements its markup is read from. */
  walk: { key: string; within: string }[];
  /**
   * Opens the next example that is opened and answers it as one to walk, with no `within` when
   * nothing of it stands to walk; null once none is left.
   */
  open(): Promise<{ key: string; within?: string | undefined } | null>;
  /** Mounts an example that stands at rest anew, as it stood at rest; one opened stays as it is. */
  again(key: string): void | Promise<void>;
  /** An example's markup as it is now. */
  read(key: string): string;
  /** The markup of an element outside every example, as an example's is read. */
  markup(one: Element): string;
  /** An example's markup as its original holds it: as it was read before its walk. */
  original(key: string): string;
  /** The run's answer, given the states kept of each example the walk finished, by its key. */
  end(states: Record<string, ScriptedState[]>): Promise<unknown>;
};

export type PageRunReport =
  /**
   * What the function answered: data from the page, checked by the caller before use. `errors`: what
   * the page threw by itself, then each file it asked for that is not there, from its folder on,
   * each once.
   */
  | { state: 'returned'; value: unknown; errors: string[] }
  /** The page's own words. */
  | { state: 'failed'; error: string }
  /** No answer within `timeoutMs`. */
  | { state: 'late' };

/** The scenes of a showpiece at one width, played in one state and option combination. */
export type ScenePlay = {
  page: string;
  state: string;
  width: number;
  height: number;
  options: OptionChoice;
  /** The class of the section's root, which is its id. */
  section: string;
  /** Absolute paths. */
  scenes: { at: number; wait: number; start: string; end: string; calm: string }[];
};

export type ScenePlayed = {
  /** In the order asked. `moved`: `start` and `end` differ. `calmMoved`: with reduced motion on, two pictures a second apart differ. */
  scenes: { moved: boolean; calmMoved: boolean; fps: number }[];
  pageErrors: string[];
};

export interface BrowserSession {
  /** `chrome`, `msedge` or `chromium`. */
  readonly name: string;
  /** One visit in a fresh context, closed before it returns. */
  visit(visit: Visit): Promise<PageReport>;
  /** One look at a catalog example in a fresh context. Optional so test fakes need not have it. */
  inspect?(input: Inspect): Promise<InspectReport>;
  /** One web page in a fresh context with no stored state. */
  scan?(input: Scan): Promise<ScanReport>;
  /** Cuts boxes out of images, in order; one report per input. */
  crop?(inputs: Crop[]): Promise<CropReport[]>;
  /** Screenshots a catalog example and decodes it with its reference. */
  capture?(input: Capture): Promise<CaptureReport>;
  /** Walks a built draft page for the layers the hand-off sends to Figma. */
  layers?(visit: LayerVisit): Promise<LayerReport>;
  /** One example or drawn original: its layers at rest and in each control state, and a shot. */
  measure?(input: Measure): Promise<MeasureReport>;
  /** Writes each shot of a batch as a PNG; one report per shot, in order. */
  shoot?(input: ShotBatch): Promise<ShotReport[]>;
  /** A live page for rework and craft: shot, page facts and inventory. */
  survey?(input: Survey): Promise<SurveyReport>;
  /** The widths at which a live page changes its layout, and what changes there. */
  widths?(input: WidthWalk): Promise<WidthsReport>;
  /** The bytes of a live page's pictures, read from the page's own answers. */
  fetchPictures?(input: PictureFetch): Promise<PictureFetchReport>;
  /** The person's page shot and scaled beside a reference, for the hand-off's comparison. */
  match?(input: Match): Promise<MatchReport>;
  /** One script in a blank page of a fresh context, network off, closed before it returns. */
  run?(input: PageRun): Promise<PageRunReport>;
  /** Plays the scenes of a showpiece in two fresh contexts, usual and reduced motion. */
  play?(input: ScenePlay): Promise<ScenePlayed>;
  close(): Promise<void>;
}

export interface Browser {
  /**
   * Starts a browser. Throws BROWSER_MISSING when none can be started. A session reaches nothing but
   * the pages it is given, since a draft is not trusted; `'web'` is for a page whose address the
   * person gave.
   */
  open(reach?: 'web'): Promise<BrowserSession>;
}

/** A browser the studio keeps running for its check jobs, reached through `endpoint`. */
export interface SharedBrowser {
  /** `chrome`, `msedge` or `chromium`. */
  readonly name: string;
  /** Playwright's WebSocket address. A secret: whoever has it can drive the browser. */
  readonly endpoint: string;
  /** The browser's process id, when known. */
  readonly pid: number | undefined;
  /** Settles when the browser has gone, whoever ended it. */
  readonly closed: Promise<void>;
  close(): Promise<void>;
}

export interface BrowserHost {
  /** Starts a browser others connect to. Throws BROWSER_MISSING when none can be started. */
  serve(): Promise<SharedBrowser>;
}

export interface BrowserInstaller {
  /** Downloads Chromium and returns the folder. Throws BROWSER_INSTALL_FAILED. */
  install(): Promise<string>;
}
