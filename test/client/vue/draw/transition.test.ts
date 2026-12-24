import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import {
  type ComponentInternalInstance,
  createCommentVNode,
  h,
  resolveTransitionHooks,
  setTransitionHooks,
  Transition,
  TransitionGroup,
  type TransitionHooks,
  type TransitionProps,
  type TransitionState,
  type VNode,
} from 'vue';
import { draw } from '../../../../client/vue/draw/draw.ts';
import { type Entry, place } from '../../../../client/vue/draw/transition.ts';
import {
  keepClasses,
  playMoves,
  resolveTransitionProps,
} from '../../../../client/vue/draw/transition-hooks.ts';
import { loadDep } from '../../../../src/shared/deps/deps.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/env/paths.ts';

const { renderToStaticMarkup } = await loadDep<typeof import('react-dom/server')>(
  'react-dom/server',
  [PLUGIN_ROOT],
);
const html = (node: VNode): string => renderToStaticMarkup(draw(node, null));

// ---- the first draw

test('a transition draws its child, and nothing for an empty slot', () => {
  assert.equal(html(h(Transition, null, { default: () => h('p', 'here') })), '<p>here</p>');
  assert.equal(html(h(Transition, null, { default: () => createCommentVNode('v-if') })), '');
  assert.equal(html(h(Transition, null, {})), '');
});

test('a transition that enters at once draws its child too', () => {
  const node = h(Transition, { appear: true, name: 'fade' }, { default: () => h('p', 'here') });
  assert.equal(html(node), '<p>here</p>');
});

test('a slot that throws draws nothing, and what stands around the transition stays', (t) => {
  const said = t.mock.method(console, 'error', () => {});
  const fails = (): never => {
    throw new Error('no message');
  };
  const Part = { render: () => h('p', [h(Transition, null, { default: fails })]) };
  assert.equal(html(h(Part)), '<p></p>');
  assert.equal(said.mock.callCount(), 1);
});

test('what a transition does not declare falls on its child', () => {
  const props = { name: 'fade', 'enter-active-class': 'soft', class: 'given', id: 'one' };
  const node = h(Transition, props, { default: () => h('p', { class: 'own' }, 'here') });
  assert.equal(html(node), '<p class="own given" id="one">here</p>');
});

test('a group draws its children in its tag, or with nothing around them', () => {
  const items = () => ['a', 'b'].map((key) => h('li', { key }, key));
  assert.equal(
    html(h(TransitionGroup, { tag: 'ul', class: 'list' }, { default: items })),
    '<ul class="list"><li>a</li><li>b</li></ul>',
  );
  assert.equal(html(h(TransitionGroup, null, { default: items })), '<li>a</li><li>b</li>');
});

// ---- who stays drawn

const stateOf = (isMounted: boolean): TransitionState => ({
  isMounted,
  isLeaving: false,
  isUnmounting: false,
  leavingVNodes: new Map(),
});

function hooksOf(vnode: VNode, props: TransitionProps, isMounted = true): TransitionHooks {
  const nobody = null as unknown as ComponentInternalInstance;
  return resolveTransitionHooks(vnode, resolveTransitionProps(props), stateOf(isMounted), nobody);
}

const itemsOf = (keys: string, props: TransitionProps = {}): VNode[] =>
  [...keys].map((key) => {
    const vnode = h('li', { key }, key);
    setTransitionHooks(vnode, hooksOf(vnode, props));
    return vnode;
  });
const drawnOf = (keys: string, props?: TransitionProps): Entry[] =>
  place([], itemsOf(keys, props), null, undefined).entries;
const told = (entries: Entry[]): string =>
  entries.map(({ vnode, leaving }) => `${String(vnode.key)}${leaving ? '-' : ''}`).join(' ');

test('children that leave stay at their place until they are gone', () => {
  const first = drawnOf('abcd');
  const { entries, going } = place(first, itemsOf('axd'), null, undefined);
  assert.equal(told(entries), 'a b- c- x d');
  assert.equal(told(going), 'b- c-');
  // What is drawn in a child hears of it through the object it was given at the start.
  assert.deepEqual(
    first.map(({ stay }) => stay.isLeaving),
    [false, true, true, false],
  );
  // The same number in React's tree, so the element stays; the same drawing, so React skips it.
  assert.equal(entries[1]?.id, first[1]?.id);
  assert.equal(entries[1]?.element, first[1]?.element);

  const later = place(entries, itemsOf('axd'), null, undefined);
  assert.equal(told(later.entries), 'a b- c- x d');
  assert.equal(told(later.going), '');

  for (const entry of going) entry.gone = true;
  assert.equal(told(place(entries, itemsOf('axd'), null, undefined).entries), 'a x d');
});

test('a child that comes back while it leaves is a new one', () => {
  const { entries } = place(drawnOf('a'), [], null, undefined);
  const back = place(entries, itemsOf('a'), null, undefined).entries;
  assert.equal(told(back), 'a- a');
  assert.notEqual(back[0]?.id, back[1]?.id);
});

test('a child that is only shown and hidden goes at once', () => {
  assert.equal(told(place(drawnOf('a', { persisted: true }), [], null, undefined).entries), '');
});

// ---- the order of classes and hooks, on an invented element

const page = { frames: [] as (() => void)[], styles: {} as Record<string, string> };
const globals = globalThis as Record<string, unknown>;

/** Runs the frame that waits, and what it asked for in the next one. */
function twoFrames(): void {
  for (let turn = 0; turn < 2; turn += 1) for (const run of page.frames.splice(0)) run();
}

globals.requestAnimationFrame = (run: () => void) => page.frames.push(run);
globals.getComputedStyle = () => page.styles;
after(() => {
  delete globals.requestAnimationFrame;
  delete globals.getComputedStyle;
});

beforeEach(() => {
  page.frames = [];
  page.styles = {
    transitionDelay: '0s',
    transitionDuration: '0s',
    transitionProperty: 'all',
    animationDelay: '0s',
    animationDuration: '0s',
  };
});

function elementAt(left = 0, top = 0) {
  const classes = new Set<string>();
  const heard = new Map<string, (event: unknown) => void>();
  const at = { left, top, width: 10, height: 10 };
  const made = {
    isConnected: true,
    offsetWidth: 10,
    offsetHeight: 10,
    ownerDocument: { body: { offsetHeight: 0 } },
    parentNode: { appendChild() {} },
    style: {} as Record<string, string>,
    classList: {
      add(...names: string[]) {
        for (const name of names) classes.add(name);
      },
      remove(...names: string[]) {
        for (const name of names) classes.delete(name);
      },
    },
    addEventListener: (name: string, run: (event: unknown) => void) => heard.set(name, run),
    removeEventListener: (name: string) => heard.delete(name),
    getBoundingClientRect: () => ({ ...at }),
    cloneNode: (): unknown => ({ ...elementAt().el, remove() {} }),
  };
  const el = made as unknown as HTMLElement;
  return {
    el,
    at,
    style: made.style,
    classes: () => [...classes].join(' '),
    fire: (name: string, more: object = {}) => heard.get(name)?.({ target: el, ...more }),
  };
}

test('entering goes through its classes and hooks in order, and ends in the frame with no time', () => {
  const { el, classes } = elementAt();
  const log: string[] = [];
  const hooks = hooksOf(h('p'), {
    name: 'fade',
    onBeforeEnter: () => log.push(`before: ${classes()}`),
    onEnter: () => log.push(`enter: ${classes()}`),
    onAfterEnter: () => log.push(`after: ${classes()}`),
  });
  hooks.beforeEnter(el);
  assert.equal(classes(), 'fade-enter-from fade-enter-active');
  hooks.enter(el);
  twoFrames();
  assert.deepEqual(log, ['before: ', 'enter: fade-enter-from fade-enter-active', 'after: ']);
});

test('leaving with a time waits for the end of its own transition', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  page.styles.transitionDuration = '0.2s';
  const { el, classes, fire } = elementAt();
  let gone = 0;
  hooksOf(h('p'), {}).leave(el, () => {
    gone += 1;
  });
  assert.equal(classes(), 'v-leave-from v-leave-active');
  twoFrames();
  assert.equal(classes(), 'v-leave-active v-leave-to');
  fire('transitionend', { target: {} });
  assert.equal(gone, 0);
  fire('transitionend');
  assert.equal(gone, 1);
  assert.equal(classes(), '');
  t.mock.timers.tick(1000);
  assert.equal(gone, 1);
});

test('leaving ends by the clock when no end is fired', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  page.styles.animationDuration = '0.2s';
  let gone = 0;
  hooksOf(h('p'), {}).leave(elementAt().el, () => {
    gone += 1;
  });
  twoFrames();
  t.mock.timers.tick(200);
  assert.equal(gone, 0);
  t.mock.timers.tick(1);
  assert.equal(gone, 1);
});

test('a hook that takes `done` says itself when it ends, with classes and without', () => {
  for (const css of [true, false]) {
    let finish = () => {};
    let gone = false;
    const hooks = hooksOf(h('p'), {
      css,
      onLeave: (_el, done) => {
        finish = done;
      },
    });
    const { el, classes } = elementAt();
    hooks.leave(el, () => {
      gone = true;
    });
    twoFrames();
    assert.equal(gone, false);
    assert.equal(classes(), css ? 'v-leave-active v-leave-to' : '');
    finish();
    assert.equal(gone, true);
    assert.equal(classes(), '');
  }
});

test('leaving cancels an entering that still runs', () => {
  const log: string[] = [];
  const hooks = hooksOf(h('p'), {
    onEnterCancelled: () => log.push('cancelled'),
    onAfterEnter: () => log.push('entered'),
  });
  const { el, classes } = elementAt();
  hooks.beforeEnter(el);
  hooks.enter(el);
  hooks.leave(el, () => log.push('gone'));
  assert.doesNotMatch(classes(), /enter-active/);
  twoFrames();
  assert.deepEqual(log, ['cancelled', 'gone']);
  assert.equal(classes(), '');
});

test('the first draw enters only with `appear`, with its own classes', () => {
  const quiet = elementAt();
  hooksOf(h('p'), {}, false).beforeEnter(quiet.el);
  assert.equal(quiet.classes(), '');
  const { el, classes } = elementAt();
  hooksOf(h('p'), { appear: true, appearFromClass: 'first' }, false).beforeEnter(el);
  assert.equal(classes(), 'first v-enter-active');
});

test('a new `class` written by React does not end the classes of a transition', () => {
  const { el, classes } = elementAt();
  hooksOf(h('p'), {}).beforeEnter(el);
  el.classList.remove('v-enter-from', 'v-enter-active');
  keepClasses(el);
  assert.equal(classes(), 'v-enter-from v-enter-active');
});

test('a child that moved starts from its old place and goes with the move class', () => {
  page.styles.transitionDuration = '0.2s';
  const moved = elementAt(0, 40);
  const still = elementAt(0, 0);
  const put: string[] = [];
  Object.defineProperty(moved.style, 'transform', { set: (value: string) => put.push(value) });
  const before = new Map([
    [moved.el, { left: 0, top: 0 } as DOMRect],
    [still.el, { left: 0, top: 0 } as DOMRect],
  ]);
  playMoves(before, 'v-move');
  assert.deepEqual(put, ['translate(0px,-40px)', '']);
  assert.equal(moved.classes(), 'v-move');
  assert.equal(still.classes(), '');
  moved.fire('transitionend', { propertyName: 'opacity' });
  assert.equal(moved.classes(), 'v-move');
  moved.fire('transitionend', { propertyName: 'transform' });
  assert.equal(moved.classes(), '');
});

test('nothing moves when the move class gives no transition of the transform', () => {
  const { el, classes, style } = elementAt(0, 40);
  playMoves(new Map([[el, { left: 0, top: 0 } as DOMRect]]), 'v-move');
  assert.equal(classes(), '');
  assert.deepEqual(style, {});
});
