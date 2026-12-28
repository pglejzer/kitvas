// The names the back end gives: a prop's and an event's React name, an attribute's React spelling,
// and the open members and the look's props a component reads. One place, so the view, the
// examples and the originals agree.

import type { IrComponent, IrExpr, IrMotion, IrNode, Rest } from '../ir.ts';
import { fit } from '../selector.ts';

/**
 * The IR component of a name a template draws (a component's name in the kit is its IR name), and
 * the other components whose sheets style a component's host where it stands (`owners.ts`).
 */
export type Catalog = {
  component(name: string): IrComponent | undefined;
  owners(component: IrComponent): IrComponent[];
};

/** The helpers of the kit's `compiled` module a view may import, by the names it calls them. */
export const HELPERS =
  'el beside part frag cx when attrs props styles text get call send list written partsIn add loose math held moving thenGiven keyed'.split(
    ' ',
  );

/**
 * Words a prop cannot be as a local name: the language's, its modifiers, the view's own, and the
 * helpers it imports, which a prop of that name would hide.
 */
const RESERVED = new Set(
  [
    'class for default new switch case if else return function var let const this true false null',
    'void typeof delete in of with yield import export enum interface type as async await static',
    'readonly public private protected package tag children className rest self given',
  ]
    .join(' ')
    .split(' ')
    .concat(HELPERS),
);

/** The React prop of each input, by its class member: the member's name without its underscores. */
export function propNames(component: IrComponent): Map<string, string> {
  const names = new Map<string, string>();
  const taken = new Set<string>();
  for (const prop of component.props) {
    const bare = prop.name.replace(/^_+/, '');
    const name = bare === '' || RESERVED.has(bare) || taken.has(bare) ? `${prop.name}Value` : bare;
    taken.add(name);
    names.set(prop.name, name);
  }
  return names;
}

/** `item-change` is `itemChange`; `separators` are the characters a word starts after. */
const camel = (text: string, separators: RegExp): string =>
  text.replace(separators, (_all, letter: string) => letter.toUpperCase());

/** `selectionChange` is `onSelectionChange`. */
export const eventName = (source: string): string =>
  `on${source.charAt(0).toUpperCase()}${camel(source.slice(1), /[-.:](\w)/g)}`;

/** The identifier a named slot is as a prop. */
export const slotProp = (name: string): string => (RESERVED.has(name) ? `${name}Slot` : name);

/**
 * What a plain attribute of a template gives the input of a nested component it names: its text,
 * and to a boolean input true, unless the text is `false`, as the source reads the attribute.
 */
export const attributeValue = (
  input: IrComponent['props'][number],
  text: string,
): string | boolean => (input.kind === 'boolean' ? text !== 'false' : text);

/** A component's name as the text an example puts in it: `CardHeader` reads as `Card header`. */
export const label = (name: string): string =>
  name.replace(/([a-z0-9])([A-Z])/g, (_all, a: string, b: string) => `${a} ${b.toLowerCase()}`);

/** The text each example gives each input made for one (`stand.texts`): the input's name. */
export const wordsOf = ({ stand }: IrComponent): Record<string, string> =>
  Object.fromEntries((stand.texts ?? []).map((name) => [name, label(name)]));

/**
 * Each SVG attribute React spells otherwise than lower case, by its lower-case name: React takes a
 * capital as SVG has it, and one after each dash or colon.
 */
const SVG = new Map(
  `
  allowReorder attributeName attributeType autoReverse baseFrequency baseProfile calcMode
  clipPathUnits contentScriptType contentStyleType diffuseConstant edgeMode
  externalResourcesRequired filterRes filterUnits glyphRef gradientTransform gradientUnits
  kernelMatrix kernelUnitLength keyPoints keySplines keyTimes lengthAdjust limitingConeAngle
  markerHeight markerUnits markerWidth maskContentUnits maskUnits numOctaves pathLength
  patternContentUnits patternTransform patternUnits pointsAtX pointsAtY pointsAtZ preserveAlpha
  preserveAspectRatio primitiveUnits refX refY repeatCount repeatDur requiredExtensions
  requiredFeatures requiredFonts requiredFormats specularConstant specularExponent spreadMethod
  startOffset stdDeviation stitchTiles surfaceScale systemLanguage tableValues targetX targetY
  textLength viewBox viewTarget xChannelSelector yChannelSelector zoomAndPan
  accent-height alignment-baseline arabic-form baseline-shift cap-height clip-path clip-rule
  color-interpolation color-interpolation-filters color-profile color-rendering dominant-baseline
  enable-background fill-opacity fill-rule flood-color flood-opacity font-family font-size
  font-size-adjust font-stretch font-style font-variant font-weight glyph-name
  glyph-orientation-horizontal glyph-orientation-vertical horiz-adv-x horiz-origin-x
  image-rendering letter-spacing lighting-color marker-end marker-mid marker-start
  overline-position overline-thickness paint-order panose-1 pointer-events rendering-intent
  shape-rendering stop-color stop-opacity strikethrough-position strikethrough-thickness
  stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit
  stroke-opacity stroke-width text-anchor text-decoration text-rendering transform-origin
  underline-position underline-thickness unicode-bidi unicode-range units-per-em v-alphabetic
  v-hanging v-ideographic v-mathematical vector-effect vert-adv-y vert-origin-x vert-origin-y
  word-spacing writing-mode x-height xlink:actuate xlink:arcrole xlink:href xlink:role xlink:show
  xlink:title xlink:type xml:base xml:lang xml:space xmlns:xlink
  `
    .trim()
    .split(/\s+/)
    .map((name) => [name.toLowerCase(), camel(name, /[-:](\w)/g)]),
);

/** The names of `SVG` that have a dash or a colon, written without it, in lower case. */
const UNDASHED = new Set(
  [...SVG.values()].map((name) => name.toLowerCase()).filter((name) => !SVG.has(name)),
);

/**
 * True for an attribute a template writes in React's spelling (`strokeWidth`) where SVG has a dash
 * (`stroke-width`): the source sets it as written, so the page ignores it, and React takes no
 * spelling of it but the one that would work.
 */
export const ignored = (name: string): boolean => UNDASHED.has(name.toLowerCase());

/** Each HTML attribute React spells otherwise than lower case, by its lower-case name. */
const HTML: Record<string, string> = {
  'accept-charset': 'acceptCharset',
  accesskey: 'accessKey',
  allowfullscreen: 'allowFullScreen',
  autocapitalize: 'autoCapitalize',
  autocomplete: 'autoComplete',
  autocorrect: 'autoCorrect',
  autofocus: 'autoFocus',
  autoplay: 'autoPlay',
  autosave: 'autoSave',
  cellpadding: 'cellPadding',
  cellspacing: 'cellSpacing',
  charset: 'charSet',
  class: 'className',
  classid: 'classID',
  colspan: 'colSpan',
  contenteditable: 'contentEditable',
  contextmenu: 'contextMenu',
  controlslist: 'controlsList',
  crossorigin: 'crossOrigin',
  datetime: 'dateTime',
  disablepictureinpicture: 'disablePictureInPicture',
  disableremoteplayback: 'disableRemotePlayback',
  enctype: 'encType',
  enterkeyhint: 'enterKeyHint',
  fetchpriority: 'fetchPriority',
  for: 'htmlFor',
  formaction: 'formAction',
  formenctype: 'formEncType',
  formmethod: 'formMethod',
  formnovalidate: 'formNoValidate',
  formtarget: 'formTarget',
  frameborder: 'frameBorder',
  hreflang: 'hrefLang',
  'http-equiv': 'httpEquiv',
  imagesizes: 'imageSizes',
  imagesrcset: 'imageSrcSet',
  inputmode: 'inputMode',
  itemid: 'itemID',
  itemprop: 'itemProp',
  itemref: 'itemRef',
  itemscope: 'itemScope',
  itemtype: 'itemType',
  marginheight: 'marginHeight',
  marginwidth: 'marginWidth',
  maxlength: 'maxLength',
  mediagroup: 'mediaGroup',
  minlength: 'minLength',
  nomodule: 'noModule',
  novalidate: 'noValidate',
  playsinline: 'playsInline',
  popovertarget: 'popoverTarget',
  popovertargetaction: 'popoverTargetAction',
  radiogroup: 'radioGroup',
  readonly: 'readOnly',
  referrerpolicy: 'referrerPolicy',
  rowspan: 'rowSpan',
  spellcheck: 'spellCheck',
  srcdoc: 'srcDoc',
  srclang: 'srcLang',
  srcset: 'srcSet',
  tabindex: 'tabIndex',
  usemap: 'useMap',
};

/**
 * An attribute's name as React takes it. One React has no name for, such as the mark of a directive,
 * is in lower case: React refuses a capital in it, on an element of SVG too.
 */
export function reactAttribute(name: string): string {
  const lower = name.toLowerCase();
  return HTML[lower] ?? SVG.get(lower) ?? lower;
}

/** An attribute of an opening, ` name` or ` name="value"`: its name, and its value when it has one. */
export const ATTRIBUTE = / ([\w-]+)(?:="([^"]*)")?/g;

/**
 * Each other form of a component (`stand.forms`), as its copy is given it: the tag of that form,
 * and each attribute its opening asks, by the name React takes, with its value. The copy's props
 * name those attributes and its root takes them with the rest of what it is given, so its element
 * is of that form, as `tag` makes it of another tag.
 */
export const otherForms = (
  component: IrComponent,
): { tag: string; attributes: [string, string][] }[] =>
  (component.stand.forms ?? []).map((opening) => {
    const tag = /^<([\w-]+)/.exec(opening)?.[1] ?? 'div';
    const attributes = [...opening.matchAll(ATTRIBUTE)].map(
      ([, name = '', value = '']): [string, string] => [reactAttribute(name), value],
    );
    return { tag, attributes };
  });

/** The attributes that choose another form of a component (`otherForms`), by name, once each. */
export const formAttributes = (component: IrComponent): string[] => [
  ...new Set(otherForms(component).flatMap(({ attributes }) => attributes.map(([name]) => name))),
];

/**
 * The cells a part that stands for a column gives the rows (`stand.asColumn`), each by the name of
 * its definition: what its view holds on the template of that definition, the part named by the
 * attribute the definition's selector asks. The package draws no element of such a part, only
 * these, each in the rows of its kind; its copy draws the one it is asked for (`CELL`).
 */
export function cellParts(
  component: IrComponent,
  catalog: Pick<Catalog, 'component'>,
): [string, IrNode[]][] {
  return (component.stand.asColumn?.cells ?? []).flatMap((cell): [string, IrNode[]][] => {
    const selector = catalog.component(cell)?.selector ?? '';
    const held = component.template.find(
      (node) => node.kind === 'fragment' && fit(selector, 'ng-template', [node.name], []) > 0,
    );
    return held?.kind === 'fragment' ? [[cell, held.children]] : [];
  });
}

/** The prop a part that stands for a column is asked for one of its cells by (`cellParts`). */
export const CELL = 'cell';

/** React's handler of each event of an element, by the event's name: `mouseover` is `onMouseOver`. */
const EVENTS: Record<string, string> = {
  ...Object.fromEntries(
    [
      'Click AuxClick ContextMenu Wheel Scroll ScrollEnd KeyDown KeyUp KeyPress Focus Blur Input',
      'BeforeInput Change Submit Reset Invalid Select Copy Cut Paste Load Error Toggle',
      'CompositionStart CompositionUpdate CompositionEnd MouseDown MouseUp MouseEnter MouseLeave',
      'MouseMove MouseOver MouseOut PointerDown PointerUp PointerMove PointerEnter PointerLeave',
      'PointerOver PointerOut PointerCancel TouchStart TouchMove TouchEnd TouchCancel Drag DragStart',
      'DragEnter DragOver DragLeave DragEnd Drop AnimationStart AnimationIteration AnimationEnd',
      'TransitionRun TransitionStart TransitionEnd TransitionCancel',
    ]
      .join(' ')
      .split(' ')
      .map((name) => [name.toLowerCase(), `on${name}`]),
  ),
  dblclick: 'onDoubleClick',
  focusin: 'onFocus',
  focusout: 'onBlur',
};

/** The events that stay on their element on a page, and climb to its parents in React. */
export const STAYS = new Set(['focus', 'blur', 'load', 'error']);

/**
 * The event a listener hears, and the keys it runs for when its name filters them (`keyed`):
 * `keydown.shift.tab` is `keydown` for `shift.tab`.
 */
export function heardAs(name: string): { event: string; keys?: string } {
  const [, event = name, keys] = /^((?:\w+:)?key(?:down|up))\.(.+)$/.exec(name) ?? [];
  return keys === undefined ? { event } : { event, keys };
}

/** The React handler of a DOM event; null for one React has no prop for (one of the window). */
export const reactEvent = (event: string): string | null => EVENTS[event] ?? null;

/** A loop of a template: each item of its list drawn by its children. */
export type Loop = Extract<IrNode, { kind: 'for' }>;

/**
 * An expression of a component, how it is read, and the loops it stands in, the outermost first.
 * `given`: only for one a directive on an element is given.
 */
export type Expression = { expr: IrExpr; look: boolean; loops: readonly Loop[]; given?: true };

/**
 * Every expression of a component with how it is read: `look` is false inside a listener, for what a
 * directive is given, and in a template shown elsewhere.
 */
export function expressions(component: IrComponent): Expression[] {
  const found: Expression[] = [];
  const bound = (
    item: {
      bound: { value: IrExpr }[];
      listeners: { handler: IrExpr }[];
      directives?: Record<string, Record<string, IrExpr>>;
      motion?: IrMotion;
    },
    loops: readonly Loop[],
  ): void => {
    for (const binding of item.bound) found.push({ expr: binding.value, look: true, loops });
    for (const listener of item.listeners)
      found.push({ expr: listener.handler, look: false, loops });
    // A motion's classes are looks; its handlers run as listeners do.
    const { enter, leave, onEnter, onLeave } = item.motion ?? {};
    for (const expr of [enter, leave]) if (expr) found.push({ expr, look: true, loops });
    for (const expr of [onEnter, onLeave]) if (expr) found.push({ expr, look: false, loops });
    for (const inputs of Object.values(item.directives ?? {}))
      for (const expr of Object.values(inputs))
        found.push({ expr, look: false, loops, given: true });
  };
  const walk = (nodes: IrNode[], loops: readonly Loop[]): void => {
    const read = (expr: IrExpr): void => {
      found.push({ expr, look: true, loops });
    };
    for (const node of nodes) {
      if (node.kind === 'element' || node.kind === 'component') {
        bound(node, loops);
        walk(node.children, loops);
      } else if (node.kind === 'value') read(node.expr);
      else if (node.kind === 'outlet') {
        read(node.expr);
        if (node.context !== undefined) read(node.context);
      } else if (node.kind === 'draw') {
        if (node.context !== undefined) read(node.context);
      } else if (node.kind === 'if')
        for (const branch of node.branches) {
          if (branch.test !== null) read(branch.test);
          walk(branch.children, loops);
        }
      else if (node.kind === 'switch') {
        read(node.on);
        for (const one of node.cases) {
          if (one.test !== null) read(one.test);
          walk(one.children, loops);
        }
      } else if (node.kind === 'for') {
        read(node.of);
        walk(node.children, [...loops, node]);
        walk(node.empty, loops);
      } else if (node.kind === 'slot') walk(node.fallback, loops);
      else if (node.kind === 'fragment') walk(node.children, loops);
      else if (node.kind === 'views') {
        const before = found.length;
        const { beside = {}, listeners = [] } = node.elsewhere ?? {};
        for (const inputs of [node.inputs, ...Object.values(beside)])
          for (const expr of Object.values(inputs)) read(expr);
        for (const { handler } of listeners) read(handler);
        walk(node.children, loops);
        // Nothing of a template shown elsewhere shows at rest.
        if (node.elsewhere !== undefined) for (const one of found.slice(before)) one.look = false;
      }
    }
  };
  bound(component.host, []);
  walk(component.template, []);
  return found;
}

/** Calls `visit` on an expression and on every expression inside it. */
export function each(expr: IrExpr, visit: (expr: IrExpr) => void): void {
  visit(expr);
  if (expr.kind === 'member') each(expr.object, visit);
  else if (expr.kind === 'index') {
    each(expr.object, visit);
    each(expr.key, visit);
  } else if (expr.kind === 'math') for (const arg of expr.args) each(arg, visit);
  else if (expr.kind === 'sequence') for (const step of expr.steps) each(step, visit);
  else if (expr.kind === 'call') {
    each(expr.callee, visit);
    for (const arg of expr.args) each(arg, visit);
  } else if (expr.kind === 'unary') each(expr.arg, visit);
  else if (expr.kind === 'binary') {
    each(expr.left, visit);
    each(expr.right, visit);
  } else if (expr.kind === 'conditional') {
    each(expr.test, visit);
    each(expr.yes, visit);
    each(expr.no, visit);
  } else if (expr.kind === 'object')
    for (const value of [...(expr.spreads ?? []), ...Object.values(expr.entries ?? {})])
      each(value, visit);
  else if (expr.kind === 'array') for (const { value } of expr.items) each(value, visit);
}

export type OpenMember = { called: boolean; rest?: Rest };

/** A name that can stand as a member of an object. */
export const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/**
 * The open members a view reads from its behaviour, with whether one is called and, for a state,
 * its value at rest. A name that is no identifier is no member, and the member the component's
 * code fills with the parts it is given (`stand.queried`) is read from its children.
 */
export function openMembers(component: IrComponent): Map<string, OpenMember> {
  const members = new Map<string, OpenMember>();
  const kept = component.stand.queried?.member;
  for (const { expr } of expressions(component))
    each(expr, (inner) => {
      const read = inner.kind === 'call' ? inner.callee : inner;
      if (read.kind !== 'read' || read.from !== 'open' || !IDENTIFIER.test(read.name)) return;
      if (read.name === kept) return;
      const known = members.get(read.name);
      const called = (known?.called ?? false) || inner.kind === 'call';
      members.set(read.name, read.rest === undefined ? { called } : { called, rest: read.rest });
    });
  return members;
}

/**
 * The name the value of a call is asked and filled under when its member is called with several sets
 * of arguments: `_forwards("touched")`, each argument as JSON.
 */
export const callKey = (member: string, args: readonly unknown[]): string =>
  `${member}(${args.map((arg) => JSON.stringify(arg)).join(', ')})`;

/**
 * The name the calls kept of a member are given under, when it is called with an argument that is
 * no literal: `_join(...)`, which no call's name can be. Its value holds each call the package's
 * own render made, what it returned under its arguments as JSON (`JSON.stringify(args)`).
 */
export const CALLS = '(...)';
export const callsKey = (member: string): string => `${member}${CALLS}`;

/** The open member a name of the values file stands for: a call's name starts with it. */
export const memberOfKey = (key: string): string => key.split('(')[0] ?? key;

/**
 * The name the value of an input a template gives a component it draws is read under
 * (`CompiledRead.on`): `CardTitle.align`, which no member's name can be.
 */
export const inputKey = (component: string, input: string): string => `${component}.${input}`;

/**
 * For each open member the look calls: each set of arguments it is called with, once, in the order
 * read; null for one called with an argument that is no literal, which no set can ask: the run
 * keeps the calls made of it (`callsKey`).
 */
export function callSets(component: IrComponent): Map<string, Rest[][] | null> {
  const sets = new Map<string, Rest[][] | null>();
  for (const { expr, look } of expressions(component)) {
    if (!look) continue;
    each(expr, (inner) => {
      if (inner.kind !== 'call' || inner.callee.kind !== 'read' || inner.callee.from !== 'open')
        return;
      const name = inner.callee.name;
      const known = sets.get(name);
      if (known === null) return;
      const args = inner.args.flatMap((arg) => (arg.kind === 'literal' ? [arg.value] : []));
      if (args.length < inner.args.length) {
        sets.set(name, null);
        return;
      }
      const found = known ?? [];
      if (!found.some((one) => JSON.stringify(one) === JSON.stringify(args))) found.push(args);
      sets.set(name, found);
    });
  }
  return sets;
}

/** For each prop a look expression reads: the string values it is compared with. */
export function lookProps(component: IrComponent): Map<string, Set<string>> {
  const read = new Map<string, Set<string>>();
  for (const { expr, look } of expressions(component)) {
    if (!look) continue;
    each(expr, (inner) => {
      if (inner.kind === 'read' && inner.from === 'prop' && !read.has(inner.name))
        read.set(inner.name, new Set());
      if (inner.kind !== 'binary' || !['===', '==', '!==', '!='].includes(inner.op)) return;
      for (const [one, other] of [
        [inner.left, inner.right],
        [inner.right, inner.left],
      ] as const)
        if (
          one.kind === 'read' &&
          one.from === 'prop' &&
          other.kind === 'literal' &&
          typeof other.value === 'string'
        ) {
          const values = read.get(one.name) ?? new Set<string>();
          values.add(other.value);
          read.set(one.name, values);
        }
    });
  }
  return read;
}
