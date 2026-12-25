// Hand-written IR components for the back end's tests, one per shape the copy and the original
// must draw alike, and a few more for the examples, the originals and the files. The package, the
// components and the classes are invented.

import assert from 'node:assert/strict';
import type { Compiled, CompiledComponent } from '../../../src/compile/domain/back/describe.ts';
import type {
  Ir,
  IrBinding,
  IrComponent,
  IrExpr,
  IrListener,
  IrNode,
  IrOpen,
} from '../../../src/compile/domain/ir.ts';
import { HOST_TAG } from '../../../src/compile/domain/ir.ts';

type Value = string | number | boolean | null;
type Prop = IrComponent['props'][number];

const literal = (value: Value): IrExpr => ({ kind: 'literal', value });
const prop = (name: string): IrExpr => ({ kind: 'read', from: 'prop', name });
const local = (name: string): IrExpr => ({ kind: 'read', from: 'local', name });
const hostTag: IrExpr = { kind: 'read', from: 'tag', name: HOST_TAG };
/** A member the front end left open; `rest` is its value at rest when it is a state. */
const open = (name: string, rest?: Value): IrExpr =>
  rest === undefined
    ? { kind: 'read', from: 'open', name }
    : { kind: 'read', from: 'open', name, rest };
const is = (left: IrExpr, right: IrExpr): IrExpr => ({ kind: 'binary', op: '===', left, right });
const call = (callee: IrExpr, ...args: IrExpr[]): IrExpr => ({ kind: 'call', callee, args });
const method = (object: IrExpr, name: string, ...args: IrExpr[]): IrExpr =>
  call({ kind: 'member', object, name }, ...args);

const classOn = (name: string, value: IrExpr): IrBinding => ({ target: 'class', name, value });
const attribute = (name: string, value: IrExpr): IrBinding => ({
  target: 'attribute',
  name,
  value,
});
const property = (name: string, value: IrExpr): IrBinding => ({ target: 'property', name, value });

const text = (value: string): IrNode => ({ kind: 'text', value });
type More = { attributes?: Record<string, string>; bound?: IrBinding[]; listeners?: IrListener[] };
const element = (
  tag: string,
  className: string,
  children: IrNode[] = [],
  more: More = {},
): IrNode => ({
  kind: 'element',
  tag,
  attributes: { class: className, ...more.attributes },
  bound: more.bound ?? [],
  listeners: more.listeners ?? [],
  children,
});
const slot = (name: string | null = null, fallback: IrNode[] = []): IrNode => ({
  kind: 'slot',
  name,
  fallback,
});
/** A condition; `otherwise` is its last branch, with no test. */
const when = (test: IrExpr, children: IrNode[], otherwise?: IrNode[]): IrNode => ({
  kind: 'if',
  branches: [
    { test, children },
    ...(otherwise === undefined ? [] : [{ test: null, children: otherwise }]),
  ],
});

const input = (name: string, kind: Prop['kind'], initial: string | null = null): Prop => ({
  name,
  source: name,
  kind,
  initial,
});
type Seen = { sets?: string; where?: string; source?: string };
const member = (
  name: string,
  readBy: IrOpen['readBy'],
  look: boolean,
  seen: Seen = {},
): IrOpen => ({
  name,
  source: seen.source ?? name,
  where: seen.where ?? 'template',
  sets: seen.sets ?? null,
  readBy,
  look,
});

/** The default slot only. */
const CHILDREN: IrComponent['slots'] = [{ name: null, select: null }];

type Shape = Partial<Omit<IrComponent, 'name' | 'host'>> & {
  host?: Partial<IrComponent['host']>;
};

/** The entry point of the package the builders' components are offered by. */
const ENTRY = 'tiny-widgets';

/**
 * How the source's markup stands a component, as its selector says: each host tag (a `div` when it
 * has none) with the attributes the alternative of that tag asks, and each prop bound by its name.
 */
function standOf(selector: string, tags: string[], props: Prop[]): IrComponent['stand'] {
  const alternatives = selector.split(',').map((one) => one.trim());
  const opens = (tags.length === 0 ? ['div'] : tags).map((tag) => {
    const asked =
      alternatives.find((one) => new RegExp(`^${tag}(?![\\w-])`).test(one)) ??
      alternatives.find((one) => one.startsWith('[')) ??
      '';
    const attributes = [...asked.matchAll(/\[([\w-]+)\]/g)].map(([, one = '']) => ` ${one}`);
    return `<${tag}${attributes.join('')}`;
  });
  const gives = Object.fromEntries(
    props.map((one): [string, [string, string]] => [one.name, [` [${one.source}]="`, '"']]),
  );
  return { from: ENTRY, opens, gives, inside: null };
}

function component(name: string, shape: Shape): IrComponent {
  const { host, stand, ...others } = shape;
  const made: Omit<IrComponent, 'stand'> = {
    name,
    selector: `[wd${name}]`,
    origin: { file: 'dist/widgets.mjs', kind: 'component' },
    host: { tags: ['div'], classes: [], attributes: {}, bound: [], listeners: [], ...host },
    props: [],
    events: [],
    state: [],
    slots: [],
    template: [],
    styles: [],
    scoping: 'none',
    open: [],
    counts: { parts: 1, written: 1 },
    exported: true,
    why: null,
    definitions: [],
    ...others,
  };
  return { ...made, stand: stand ?? standOf(made.selector, made.host.tags, made.props) };
}

/** A host with two tags and a boolean class. */
export const BUTTON = component('Button', {
  selector: 'button[wdButton], a[wdButton]',
  host: {
    tags: ['button', 'a'],
    classes: ['wd-button'],
    bound: [classOn('wd-raised', prop('raised'))],
  },
  props: [input('raised', 'boolean', 'false')],
  slots: CHILDREN,
  template: [slot()],
  styles: ['.wd-button { padding: 4px 8px; }\n.wd-raised { box-shadow: 0 1px 2px #0003; }'],
  counts: { parts: 3, written: 3 },
});

/** Named slots with a condition, a list and a switch. */
export const PANEL = component('Panel', {
  host: {
    tags: ['section'],
    classes: ['wd-panel'],
    bound: [classOn('wd-small', is(prop('size'), literal('small')))],
  },
  props: [
    input('open', 'boolean', 'false'),
    input('size', 'string', "'medium'"),
    input('items', 'unknown'),
  ],
  slots: [...CHILDREN, { name: 'heading', select: '[wdPanelHeading]' }],
  template: [
    element('header', 'wd-panel-header', [
      slot('heading', [element('span', 'wd-panel-title', [text('Untitled')])]),
    ]),
    when(prop('open'), [element('div', 'wd-panel-body', [slot()])]),
    element('ul', 'wd-panel-list', [
      {
        kind: 'for',
        item: 'item',
        of: prop('items'),
        named: {},
        children: [element('li', 'wd-panel-item', [{ kind: 'value', expr: local('item') }])],
        empty: [element('li', 'wd-panel-empty', [text('Nothing yet')])],
      },
    ]),
    {
      kind: 'switch',
      on: prop('size'),
      cases: [
        { test: literal('small'), children: [element('span', 'wd-dot-small')] },
        { test: null, children: [element('span', 'wd-dot')] },
      ],
    },
  ],
  styles: ['.wd-panel { display: grid; }\n.wd-small { gap: 2px; }'],
  counts: { parts: 16, written: 16 },
});

/** A private component that Card draws, with a value Card binds on it. */
export const CARD_TITLE = component('CardTitle', {
  selector: 'h2[wdCardTitle]',
  host: {
    tags: ['h2'],
    classes: ['wd-card-title'],
    bound: [classOn('wd-centered', is(prop('align'), literal('center')))],
  },
  props: [input('align', 'string', "'start'")],
  slots: CHILDREN,
  template: [slot()],
  styles: ['.wd-card-title { margin: 0; }\n.wd-centered { text-align: center; }'],
  exported: false,
});

/** A component that draws another. */
export const CARD = component('Card', {
  selector: 'article[wdCard]',
  host: { tags: ['article'], classes: ['wd-card'] },
  slots: CHILDREN,
  template: [
    {
      kind: 'component',
      name: 'CardTitle',
      tag: 'h2',
      attributes: { wdCardTitle: '', align: 'center' },
      bound: [],
      listeners: [],
      children: [text('Card title')],
    },
    element('div', 'wd-card-body', [slot()]),
  ],
  styles: ['.wd-card { border: 1px solid; }'],
  counts: { parts: 5, written: 5 },
});

/** A component that draws Button with its second tag. */
export const TOOLBAR = component('Toolbar', {
  host: { tags: ['nav'], classes: ['wd-toolbar'] },
  template: [
    {
      kind: 'component',
      name: 'Button',
      tag: 'a',
      attributes: { wdButton: '', href: '/home' },
      bound: [],
      listeners: [],
      children: [text('Home')],
    },
  ],
  counts: { parts: 3, written: 3 },
});

/** A state at rest `false`, a state at rest `null` and a method a listener calls. */
export const TOGGLE = component('Toggle', {
  selector: 'button[wdToggle]',
  host: {
    tags: ['button'],
    classes: ['wd-toggle'],
    attributes: { type: 'button' },
    bound: [
      classOn('wd-toggle-on', open('_on', false)),
      attribute('aria-pressed', open('_on', false)),
    ],
    listeners: [{ event: 'click', handler: call(open('_flip')) }],
  },
  template: [
    when(
      { kind: 'binary', op: '!==', left: open('_picked', null), right: literal(null) },
      [element('span', 'wd-picked', [{ kind: 'value', expr: open('_picked', null) }])],
      [element('span', 'wd-placeholder', [text('Pick')])],
    ),
  ],
  open: [
    member('_on', 'class', true, { sets: 'wd-toggle-on', where: 'host', source: '_on = false' }),
    member('_on', 'attribute', true, {
      sets: 'aria-pressed',
      where: 'host',
      source: '_on = false',
    }),
    member('_picked', 'condition', true, { source: '_picked = signal(null)' }),
    member('_picked', 'text', true, { source: '_picked = signal(null)' }),
    member('_flip', 'listener', false, {
      where: 'host',
      source: '_flip() { this._on = !this._on; }',
    }),
  ],
  styles: ['.wd-toggle { border-radius: 4px; }\n.wd-toggle-on { background: #222; }'],
  counts: { parts: 9, written: 4 },
});

/** A read of the host's tag: one attribute and one branch depend on it. */
export const ACTION = component('Action', {
  selector: 'button[wdAction], a[wdAction]',
  host: {
    tags: ['button', 'a'],
    classes: ['wd-action'],
    bound: [
      attribute('type', {
        kind: 'conditional',
        test: is(hostTag, literal('a')),
        yes: literal(null),
        no: literal('button'),
      }),
    ],
  },
  slots: CHILDREN,
  template: [when(is(hostTag, literal('a')), [element('span', 'wd-action-arrow')]), slot()],
  counts: { parts: 4, written: 4 },
});

/**
 * An outlet: what the parent builds is drawn where it stands, as the default slot; what stands
 * inside the element is never drawn there.
 */
export const ROW = component('Row', {
  host: { classes: ['wd-row'], attributes: { role: 'row' } },
  slots: [{ name: null, select: null, outlet: true }],
  template: [slot()],
});

/** Rule 11: a class and an id whose members are open, and which no sheet names (`look: false`). */
export const CHIP = component('Chip', {
  host: {
    tags: ['span'],
    classes: ['wd-chip'],
    bound: [classOn('wd-chip-animating', open('_animating')), attribute('id', open('_uid'))],
  },
  slots: CHILDREN,
  template: [slot()],
  open: [
    member('_animating', 'class', false, {
      sets: 'wd-chip-animating',
      where: 'host',
      source: '_animating = false',
    }),
    member('_uid', 'attribute', false, { sets: 'id', where: 'host', source: '_uid = nextId()' }),
  ],
  styles: [
    '.wd-chip { display: inline-flex; }',
    '.wd-chip-animating { transition: opacity 150ms; }',
  ],
  counts: { parts: 4, written: 2 },
});

/** A prop compared with values, on either side of the comparison, the value at rest too. */
export const BADGE = component('Badge', {
  host: {
    tags: ['span'],
    classes: ['wd-badge'],
    bound: [
      classOn('wd-good', is(prop('tone'), literal('good'))),
      classOn('wd-bad', is(literal('bad'), prop('tone'))),
      classOn('wd-plain', is(prop('tone'), literal('neutral'))),
    ],
  },
  props: [input('tone', 'string', "'neutral'")],
  slots: CHILDREN,
  template: [slot()],
});

/** Props that nothing reads. */
export const DIVIDER = component('Divider', {
  host: { tags: ['hr'], classes: ['wd-divider'] },
  props: [input('quiet', 'boolean', 'false'), input('note', 'string', "'plain'")],
  counts: { parts: 0, written: 0 },
});

/** Four examples: at rest, two compared values and a boolean. */
export const PILL = component('Pill', {
  host: {
    classes: ['wd-pill'],
    bound: [
      classOn('wd-pill-small', is(prop('size'), literal('small'))),
      classOn('wd-pill-large', is(prop('size'), literal('large'))),
      classOn('wd-dense', prop('dense')),
    ],
  },
  props: [input('size', 'string', "'medium'"), input('dense', 'boolean', 'false')],
  slots: CHILDREN,
  template: [slot()],
});

/** A member left open that changes the look: the original needs its value. */
export const METER = component('Meter', {
  host: { classes: ['wd-meter'], bound: [classOn('wd-meter-lit', open('_lit'))] },
  template: [element('span', 'wd-meter-bar')],
  open: [
    member('_lit', 'class', true, {
      sets: 'wd-meter-lit',
      where: 'host',
      source: '_lit = this.value > this.high',
    }),
  ],
  definitions: [{ name: '_lit', text: 'get _lit() {\n  return this.value > this.high;\n}' }],
  counts: { parts: 8, written: 6 },
});

/** Rule 5: pure methods of a text, one true and one false at rest. */
export const HINT = component('Hint', {
  host: {
    classes: ['wd-hint'],
    bound: [
      classOn('wd-hint-top', method(prop('position'), 'startsWith', literal('ab'))),
      classOn('wd-hint-start', method(prop('position'), 'includes', literal('start'))),
    ],
  },
  props: [input('position', 'string', "'above'")],
});

/** Rule 6: a property that shows as an attribute and one that does not, whose value is not read. */
export const FIELD = component('Field', {
  host: { classes: ['wd-field'] },
  props: [input('label', 'string', "'Name'")],
  template: [
    element('input', 'wd-field-input', [], {
      bound: [
        property('config', { kind: 'unknown', source: 'buildConfig(this.options)' }),
        property('title', prop('label')),
      ],
    }),
  ],
});

/** Look-open members that only some examples read, and a listener's member that is no look. */
export const NOTICE = component('Notice', {
  host: {
    classes: ['wd-notice'],
    bound: [classOn('wd-alert', is(prop('tone'), literal('alert')))],
    listeners: [{ event: 'click', handler: call(open('_press')) }],
  },
  props: [input('raised', 'boolean', 'false'), input('tone', 'string', "'info'")],
  template: [
    when(prop('raised'), [
      element('span', 'wd-notice-mark', [], { bound: [classOn('wd-mark-lit', open('_lit'))] }),
    ]),
    when(is(prop('tone'), literal('alert')), [
      element('span', 'wd-notice-icon', [], { bound: [classOn('wd-icon-on', open('_icon'))] }),
    ]),
  ],
  open: [
    member('_lit', 'class', true, { sets: 'wd-mark-lit', source: '_lit = this.focused' }),
    member('_icon', 'class', true, { sets: 'wd-icon-on', source: '_icon = this.loud' }),
    member('_press', 'listener', false, {
      where: 'host',
      source: '_press() { this.pressed.emit(); }',
    }),
  ],
  counts: { parts: 7, written: 4 },
});

/** A unary plus: the text '5' reads as the number 5. */
export const LEVEL = component('Level', {
  host: {
    classes: ['wd-level'],
    bound: [attribute('aria-valuenow', { kind: 'unary', op: '+', arg: prop('value') })],
  },
  props: [input('value', 'string', "'5'")],
});

/** A fragment that draws itself while `_open` holds. */
export const LOOP = component('Loop', {
  host: { classes: ['wd-loop'] },
  template: [
    {
      kind: 'fragment',
      name: 'node',
      children: [when(open('_open'), [{ kind: 'draw', fragment: 'node' }])],
    },
    { kind: 'draw', fragment: 'node' },
  ],
  open: [member('_open', 'condition', true, { source: '_open = false' })],
});

/** A template the front end could not read. */
export const BROKEN = component('Broken', {
  host: { classes: ['wd-broken'] },
  why: 'the template does not parse: Unexpected character "@"',
  template: [{ kind: 'unknown', source: '@later (on idle) { <wd-late /> }' }],
  styles: ['.wd-broken { color: #b00020; }'],
  counts: { parts: 1, written: 0 },
});

/** A template that is one part the front end cannot read, with no reason set. */
export const UNREADABLE = component('Unreadable', {
  host: { classes: ['wd-unreadable'] },
  template: [{ kind: 'unknown', source: '<ng-container wdColumnDef></ng-container>' }],
  counts: { parts: 1, written: 0 },
});

/** A declaration with styles and nothing to draw. */
export const TYPOGRAPHY: Ir['sheets'][number] = {
  name: 'Typography',
  css: '.wd-text { font-size: 14px; line-height: 20px; }',
};

/** Every component above, in one package. */
export const EVERY = [
  BUTTON,
  PANEL,
  CARD,
  CARD_TITLE,
  TOOLBAR,
  TOGGLE,
  ACTION,
  ROW,
  CHIP,
  BADGE,
  DIVIDER,
  PILL,
  METER,
  HINT,
  FIELD,
  NOTICE,
  BROKEN,
];

export const irOf = (components: IrComponent[], sheets: Ir['sheets'] = []): Ir => ({
  source: { package: ENTRY, version: '1.0.0' },
  technology: 'angular',
  entries: [ENTRY],
  styles: [],
  free: [],
  components,
  sheets,
  skipped: [],
});

/** A kit with no values file. */
export const noValues = (): undefined => undefined;

/** The description of one component, which must be there. */
export function componentOf(compiled: Compiled, name: string): CompiledComponent {
  const found = compiled.components.find((one) => one.name === name);
  assert.ok(found, `${name} is described`);
  return found;
}

/** The builders above, for the fixtures of other shapes (`ir-in-place.ts`, `ir-values.ts`). */
export {
  attribute,
  CHILDREN,
  call,
  classOn,
  component,
  ENTRY,
  element,
  input,
  literal,
  local,
  member,
  method,
  open,
  prop,
  property,
  slot,
  text,
  when,
};
