// The framework's few objects a carried class reads, on the kit's class runtime
// (`back/carried/runtime.ts`): the text of `components/carried/framework.js`. A carried module takes
// each by its framework name from there; any other export of the framework is not carried.

/** Each export of the framework the runtime stands in for, by its name: the runtime's name. */
const STAND_INS: Record<string, string> = {
  inject: 'reach',
  signal: 'cell',
  isSignal: 'isSignal',
  computed: 'derived',
  input: 'given',
  model: 'twoWay',
  output: 'sender',
  effect: 'after',
  EventEmitter: 'Emitter',
  QueryList: 'Found',
  InjectionToken: 'Token',
  ElementRef: 'HOST',
  ChangeDetectorRef: 'REDRAW',
  DOCUMENT: 'PAGE',
  booleanAttribute: 'flag',
  numberAttribute: 'count',
};

/**
 * The hooks the framework calls, by when: once its inputs change, as it starts (before its first
 * drawing), once it and its content are drawn, and as it ends.
 */
export const HOOKS = {
  changes: 'ngOnChanges',
  start: ['ngOnInit', 'ngAfterContentInit'],
  shown: ['ngAfterContentChecked', 'ngAfterViewInit'],
  end: 'ngOnDestroy',
};

/**
 * The framework's values a class reads at their defaults, its zone, which runs what it is given at
 * once, inside it or outside, its renderer's listener, which is the element's own, what runs after
 * the next drawing (a function, or its phases in order, each given what the one before returned)
 * once the drawing is done, a throw ending only that work as the framework's does, two functions
 * that only pass on, and a forward reference, worked out where it is read.
 */
const OWN = [
  "export const APP_ID = new Token('APP_ID', { factory: () => 'ng' });",
  "export const LOCALE_ID = new Token('LOCALE_ID', { factory: () => 'en-US' });",
  "export const NgZone = new Token('NgZone', { factory: () => ({ run: (work) => work(), runOutsideAngular: (work) => work() }) });",
  "export const Renderer2 = new Token('Renderer2', { factory: () => ({ listen: (target, name, heard) => { target.addEventListener(name, heard); return () => target.removeEventListener(name, heard); } }) });",
  "export const afterNextRender = (work) => { const later = setTimeout(() => { try { if (typeof work === 'function') return work(); let value; for (const phase of ['earlyRead', 'write', 'mixedReadWrite', 'read']) if (work[phase]) value = work[phase](value); } catch {} }, 0); return { destroy: () => clearTimeout(later) }; };",
  'export const makeEnvironmentProviders = (providers) => providers;',
  'export const forwardRef = (refer) => refer();',
  'export const untracked = (read) => read();',
];

/** Every name of the framework `framework.js` offers. */
export const CARRIED_NAMES = new Set([
  ...Object.keys(STAND_INS),
  ...OWN.map((line) => /^export const (\w+)/.exec(line)?.[1] ?? ''),
]);

/** The text of `framework.js`, which imports the runtime from `runtime`. */
export function frameworkText(runtime: string): string {
  const used = [...new Set([...Object.values(STAND_INS), 'Token'])].sort();
  const offered = Object.entries(STAND_INS).map(([name, own]) => `${own} as ${name}`);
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
