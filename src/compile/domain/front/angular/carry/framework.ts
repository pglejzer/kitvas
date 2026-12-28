// The framework's few objects a carried class reads, on the kit's class runtime
// (`back/carried/runtime.ts`): the text of `components/carried/framework.js`. A carried module takes
// each by its framework name from there; any other export of the framework is not carried.

/** Each export of the framework the runtime stands in for, by its name: the runtime's name. */
const STAND_INS: Record<string, string> = {
  inject: 'reach',
  signal: 'cell',
  isSignal: 'isSignal',
  SIGNAL: 'SIGNAL',
  computed: 'derived',
  linkedSignal: 'linked',
  contentChild: 'unfound',
  viewChild: 'unfound',
  input: 'given',
  model: 'twoWay',
  output: 'sender',
  effect: 'after',
  untracked: 'unwatched',
  createComponent: 'create',
  EventEmitter: 'Emitter',
  QueryList: 'Found',
  InjectionToken: 'Token',
  Injector: 'INJECTOR',
  EnvironmentInjector: 'INJECTOR',
  ElementRef: 'HOST',
  ChangeDetectorRef: 'REDRAW',
  DestroyRef: 'ENDS',
  HOST_TAG_NAME: 'TAG',
  DOCUMENT: 'PAGE',
  TemplateRef: 'TEMPLATE',
  ViewContainerRef: 'PLACE',
  IterableDiffers: 'DIFFERS',
  booleanAttribute: 'flag',
  numberAttribute: 'count',
};

/**
 * The hooks the framework calls, by when: once its inputs change, as it starts (before its first
 * drawing; the last of them once its content has started), at each check of it (once it has started, then before each later drawing), once it and
 * its content are drawn (its view's check after its view starts), after each later drawing (its
 * content's check, then its view's), and as it ends.
 */
export const HOOKS = {
  changes: 'ngOnChanges',
  start: ['ngOnInit', 'ngAfterContentInit'],
  check: 'ngDoCheck',
  shown: ['ngAfterContentChecked', 'ngAfterViewInit', 'ngAfterViewChecked'],
  checked: ['ngAfterContentChecked', 'ngAfterViewChecked'],
  end: 'ngOnDestroy',
};

/** What of a class runs with no press: its constructor, its effects with it, and these hooks. */
export const STARTS = new Set([
  'constructor',
  HOOKS.changes,
  HOOKS.check,
  ...HOOKS.start,
  ...HOOKS.shown,
]);

/** The names of the days and the months in the default locale, narrow, short, wide (and shortest). */
const DAYS = [
  ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
];
const MONTHS = [
  ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'],
  ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
];
/** The data of the default locale by the framework's names, in the order the framework indexes it. */
const ENGLISH = {
  LocaleId: 'en',
  DayPeriodsFormat: [
    ['a', 'p'],
    ['AM', 'PM'],
  ],
  DayPeriodsStandalone: [['AM', 'PM']],
  DaysFormat: DAYS,
  DaysStandalone: DAYS,
  MonthsFormat: MONTHS,
  MonthsStandalone: MONTHS,
  Eras: [
    ['B', 'A'],
    ['BC', 'AD'],
    ['Before Christ', 'Anno Domini'],
  ],
  FirstDayOfWeek: 0,
  WeekendRange: [6, 0],
  DateFormat: ['M/d/yy', 'MMM d, y', 'MMMM d, y', 'EEEE, MMMM d, y'],
  TimeFormat: ['h:mm a', 'h:mm:ss a', 'h:mm:ss a z', 'h:mm:ss a zzzz'],
  DateTimeFormat: ['{1}, {0}'],
  NumberSymbols: ['.', ',', ';', '%', '+', '-', 'E', '×', '‰', '∞', 'NaN', ':'],
  NumberFormats: ['#,##0.###', '#,##0%', '¤#,##0.00', '#E0'],
  CurrencyCode: 'USD',
  CurrencySymbol: '$',
  CurrencyName: 'US Dollar',
  Currencies: {},
  Directionality: 'ltr',
};

/**
 * The framework's values a class reads at their defaults (its platform a browser), its zone, which runs what it is given at
 * once, inside it or outside, its pending tasks, which only a server waits for: work is run and
 * nothing is kept of it, its renderer, asked for or made by its factory, whose listener is the
 * element's own (the window's, the page's or its body's by those names) with the options it is
 * given and which makes, writes on and puts elements in the page as the page's own methods do (a
 * class for an element its caller does not have yet is written nowhere: the framework only reports
 * that, and a copy has no one to report it to),
 * what runs after
 * the next drawing (a function, or its phases in order, each given what the one before returned)
 * once the drawing is done, a throw ending only that work as the framework's does, an effect after
 * drawing run so once the class's effects have run, what runs after every drawing run so after each
 * of its copy, a function that only passes on, and a forward reference, worked out where it is read. Its contexts of security, by their numbers: a table a module
 * builds from them at its top is a table, not a lost value whose every read throws. Its sanitizer,
 * whose trust methods give back the value they are given: what a page shows for trusted markup. Its
 * platform checks, which compare the platform id they are given with theirs: a page is the browser.
 * Its check for a development build, which a copy never is: a warning a class asks it for is left out.
 * Its application, which never ends and takes the view of a component made in no place (`create` of
 * the runtime draws it; one made for its styles alone has no copy, and its styles in the kit's
 * sheets).
 * And what its own pipes read of it: whether a value is a promise or a stream, and the locale's data.
 */
const OWN = [
  "export const APP_ID = new Token('APP_ID', { factory: () => 'ng' });",
  "export const LOCALE_ID = new Token('LOCALE_ID', { factory: () => 'en-US' });",
  "export const PLATFORM_ID = new Token('PLATFORM_ID', { factory: () => 'browser' });",
  "export const NgZone = new Token('NgZone', { factory: () => ({ run: (work) => work(), runOutsideAngular: (work) => work() }) });",
  "export const PendingTasks = new Token('PendingTasks', { factory: () => ({ add: () => () => {}, run: (work) => { work(); } }) });",
  "export const Renderer2 = new Token('Renderer2', { factory: () => ({ listen: (target, name, heard, options) => { const at = { window, document, body: document.body }[target] ?? target; at.addEventListener(name, heard, options); return () => at.removeEventListener(name, heard, options); }, createElement: (name, space) => (space ? document.createElementNS(space === 'svg' ? 'http://www.w3.org/2000/svg' : space, name) : document.createElement(name)), createText: (value) => document.createTextNode(value), createComment: (value) => document.createComment(value), appendChild: (parent, child) => parent.appendChild(child), insertBefore: (parent, child, before) => parent.insertBefore(child, before), removeChild: (parent, child) => child.remove(), parentNode: (node) => node.parentNode, nextSibling: (node) => node.nextSibling, setAttribute: (element, name, value) => element.setAttribute(name, value), removeAttribute: (element, name) => element.removeAttribute(name), addClass: (element, name) => element?.classList.add(name), removeClass: (element, name) => element?.classList.remove(name), setStyle: (element, name, value, flags) => { if (flags) element.style.setProperty(name, value, flags & 1 ? 'important' : ''); else element.style[name] = value; }, removeStyle: (element, name) => element.style.removeProperty(name), setProperty: (element, name, value) => { element[name] = value; }, setValue: (node, value) => { node.nodeValue = value; } }) });",
  "export const RendererFactory2 = new Token('RendererFactory2', { factory: () => ({ createRenderer: () => Renderer2.factory() }) });",
  "const phased = (work, clean) => { if (typeof work === 'function') return work(clean); let value; for (const phase of ['earlyRead', 'write', 'mixedReadWrite', 'read']) if (work[phase]) value = work[phase](value); };",
  'export const afterNextRender = (work) => afterDrawing(() => { try { phased(work); } catch {} });',
  'export const afterRenderEffect = (work) => after((clean) => phased(work, clean), { at: afterDrawing });',
  'export const afterEveryRender = (work) => everyDrawing(() => afterNextRender(work));',
  'export const makeEnvironmentProviders = (providers) => providers;',
  'export const forwardRef = (refer) => refer();',
  'export const SecurityContext = { NONE: 0, HTML: 1, STYLE: 2, SCRIPT: 3, URL: 4, RESOURCE_URL: 5 };',
  "export const DomSanitizer = new Token('DomSanitizer', { factory: () => Object.fromEntries(['Html', 'Style', 'Script', 'Url', 'ResourceUrl'].map((kind) => ['bypassSecurityTrust' + kind, (value) => value])) });",
  "export const ApplicationRef = new Token('ApplicationRef', { factory: () => ({ onDestroy: () => () => {}, attachView: () => {} }) });",
  "export const isPlatformBrowser = (id) => id === 'browser';",
  "export const isPlatformServer = (id) => id === 'server';",
  'export const isDevMode = () => false;',
  "export const ɵisPromise = (value) => typeof value?.then === 'function';",
  "export const ɵisSubscribable = (value) => typeof value?.subscribe === 'function';",
  `export const ɵLocaleDataIndex = ${JSON.stringify(Object.fromEntries(Object.keys(ENGLISH).map((name, at) => [name, at])))};`,
  `const ENGLISH = ${JSON.stringify(Object.values(ENGLISH))};`,
  'export const ɵfindLocaleData = () => ENGLISH;',
];

/** Every name of the framework `framework.js` offers. */
export const CARRIED_NAMES = new Set([
  ...Object.keys(STAND_INS),
  ...OWN.flatMap((line) => /^export const (\S+)/.exec(line)?.[1] ?? []),
]);

/** The text of `framework.js`, which imports the runtime from `runtime`. */
export function frameworkText(runtime: string): string {
  const own = ['Token', 'everyDrawing', 'afterDrawing'];
  const used = [...new Set([...Object.values(STAND_INS), ...own])].sort();
  const offered = Object.entries(STAND_INS).map(([name, given]) => `${given} as ${name}`);
  return [
    "// Written by kitvas: the framework's objects a carried class reads, on the kit's runtime.",
    `import { ${used.join(', ')} } from '${runtime}';`,
    '',
    `export { ${offered.join(', ')} };`,
    ...OWN,
    `export const hooks = ${JSON.stringify(HOOKS)};`,
    '',
  ].join('\n');
}
