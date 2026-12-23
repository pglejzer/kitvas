import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadDep } from '../../src/shared/deps/deps.ts';
import { PLUGIN_ROOT } from '../../src/shared/env/paths.ts';

(globalThis as Record<string, unknown>).__KITVAS_IDS__ = {
  'src/tsx/a.tsx:1:1': 'a:main',
  'src/tsx/a.tsx:2:3': 'a:main/Button',
  'src/tsx/a.tsx:3:3': 'a:main/li',
  'src/tsx/a.tsx:4:3': 'a:main/Fragment',
};

const { Fragment, jsxDEV } = await import('../../client/jsx/jsx-dev-runtime.ts');
const React = await loadDep<typeof import('react')>('react', [PLUGIN_ROOT]);
const { renderToStaticMarkup } = await loadDep<typeof import('react-dom/server')>(
  'react-dom/server',
  [PLUGIN_ROOT],
);

const at = (line: number, column: number, fileName = 'src/tsx/a.tsx') => ({
  fileName,
  lineNumber: line,
  columnNumber: column,
});
const el = (type: unknown, props: Record<string, unknown>, source?: object, key?: string) =>
  jsxDEV(type, props, key, false, source, undefined) as import('react').ReactElement;
const html = (element: unknown): string =>
  renderToStaticMarkup(element as import('react').ReactElement);

function Button({ children, ...rest }: { children?: import('react').ReactNode }) {
  return React.createElement('button', rest, children);
}

test('a host element of the draft gets its id; others get none', () => {
  assert.equal(html(el('main', { children: 'x' }, at(1, 1))), '<main data-ks="a:main">x</main>');
  assert.equal(html(el('main', { children: 'x' }, at(9, 9))), '<main>x</main>');
  assert.equal(html(el('main', { children: 'x' })), '<main>x</main>');
  assert.equal(
    html(el('main', { children: 'x' }, at(1, 1, 'src\\tsx\\a.tsx'))),
    '<main data-ks="a:main">x</main>',
  );
});

test('a fragment never gets an id', () => {
  assert.equal(html(el(Fragment, { children: 'x' }, at(4, 3))), 'x');
});

test('a component passes its id to the root it forwards props to', () => {
  assert.equal(
    html(el(Button, { children: 'Go' }, at(2, 3))),
    '<button data-ks="a:main/Button">Go</button>',
  );
  assert.equal(
    html(el(React.memo(Button), { children: 'Go' }, at(2, 3))),
    '<button data-ks="a:main/Button">Go</button>',
  );
});

test('an id that came in through props is kept', () => {
  assert.equal(
    html(el('button', { 'data-ks': 'a:main/Button', children: 'Go' }, at(1, 1))),
    '<button data-ks="a:main/Button">Go</button>',
  );
});

test('elements rendered in a loop share the id of their source element', () => {
  const items = ['a', 'b'].map((item) => el('li', { children: item }, at(3, 3), item));
  assert.equal(
    html(el('ul', { children: items })),
    '<ul><li data-ks="a:main/li">a</li><li data-ks="a:main/li">b</li></ul>',
  );
});

test('the ids are read at each call: the map a later draft script sets counts at once', () => {
  const scope = globalThis as Record<string, unknown>;
  const before = scope.__KITVAS_IDS__;
  const main = (): string => html(el('main', { children: 'x' }, at(1, 1)));
  try {
    scope.__KITVAS_IDS__ = { 'src/tsx/a.tsx:1:1': 'b:main' };
    assert.equal(main(), '<main data-ks="b:main">x</main>');
    scope.__KITVAS_IDS__ = undefined;
    assert.equal(main(), '<main>x</main>');
  } finally {
    scope.__KITVAS_IDS__ = before;
  }
});

test('a previewed prop overrides the draft value and never the id', () => {
  // Failed while the runtime read no overrides: the draft's own title was passed on.
  const scope = globalThis as Record<string, unknown>;
  const main = (): string => html(el('main', { title: 'plain', children: 'x' }, at(1, 1)));
  try {
    scope.__KITVAS_PROPS__ = new Map([['a:main', { title: 'bright', 'data-ks': 'other' }]]);
    assert.equal(main(), '<main title="bright" data-ks="a:main">x</main>');
    // An element of another id keeps its own.
    assert.equal(
      html(el('button', { title: 'plain' }, at(2, 3))),
      '<button title="plain" data-ks="a:main/Button"></button>',
    );
  } finally {
    scope.__KITVAS_PROPS__ = undefined;
  }
  assert.equal(main(), '<main title="plain" data-ks="a:main">x</main>');
});

test('with the class probe on, a component with an id also gets its id as a class', () => {
  const scope = globalThis as Record<string, unknown>;
  try {
    scope.__KITVAS_CLASS_PROBE__ = true;
    assert.equal(
      html(el(Button, { children: 'Go' }, at(2, 3))),
      '<button data-ks="a:main/Button" class="a:main/Button">Go</button>',
    );
    // The class the code gave is kept, the id beside it.
    assert.equal(
      html(el(Button, { className: 'wide', children: 'Go' }, at(2, 3))),
      '<button class="wide a:main/Button" data-ks="a:main/Button">Go</button>',
    );
    // A host element and a component without an id get no class.
    assert.equal(html(el('main', { children: 'x' }, at(1, 1))), '<main data-ks="a:main">x</main>');
    assert.equal(html(el(Button, { children: 'Go' }, at(9, 9))), '<button>Go</button>');
  } finally {
    scope.__KITVAS_CLASS_PROBE__ = undefined;
  }
  // Twin: with the probe off, nothing but the id is added.
  assert.equal(
    html(el(Button, { className: 'wide', children: 'Go' }, at(2, 3))),
    '<button class="wide" data-ks="a:main/Button">Go</button>',
  );
});

/** Passes its rest props to a fragment; throws when it has any and does not hold exactly one element. */
function Group({ children, ...rest }: { children?: import('react').ReactNode }) {
  const only = React.Children.count(children) === 1 && React.isValidElement(children);
  if (Object.keys(rest).length > 0 && !only) throw new Error('a group takes no props here');
  return React.createElement(React.Fragment, rest, children);
}

const twoItems = () => [
  el('li', { children: 'a' }, at(3, 3), 'a'),
  el('main', { children: 'b' }, at(1, 1), 'b'),
];
const ITEMS_HTML = '<li data-ks="a:main/li">a</li><main data-ks="a:main">b</main>';

test('a kit component listed unmarked gets no id, no class and no previewed prop, and is still recorded', () => {
  const scope = globalThis as Record<string, unknown>;
  const kitBefore = scope.__KITVAS_KIT__;
  try {
    scope.__KITVAS_KIT__ = { Group, Button };
    scope.__KITVAS_UNMARKED__ = ['Group'];
    scope.__KITVAS_USAGE__ = undefined;
    assert.equal(html(el(Group, { children: twoItems() }, at(4, 3))), ITEMS_HTML);
    // The class probe and a previewed prop reach it no more than the id.
    scope.__KITVAS_CLASS_PROBE__ = true;
    scope.__KITVAS_PROPS__ = new Map([['a:main/Fragment', { title: 'bright' }]]);
    assert.equal(html(el(Group, { children: twoItems() }, at(4, 3))), ITEMS_HTML);
    // Its usage is recorded, as for any kit component with an id.
    const used = [...(scope.__KITVAS_USAGE__ as Map<string, { component: string }>).values()];
    assert.ok(used.some((one) => one.component === 'Group'));
    // A component not listed is marked as before.
    assert.equal(
      html(el(Button, { children: 'Go' }, at(2, 3))),
      '<button data-ks="a:main/Button" class="a:main/Button">Go</button>',
    );
  } finally {
    scope.__KITVAS_KIT__ = kitBefore;
    scope.__KITVAS_UNMARKED__ = undefined;
    scope.__KITVAS_CLASS_PROBE__ = undefined;
    scope.__KITVAS_PROPS__ = undefined;
    scope.__KITVAS_USAGE__ = undefined;
  }
});

test('the same component not listed is marked, and throws', () => {
  const scope = globalThis as Record<string, unknown>;
  const kitBefore = scope.__KITVAS_KIT__;
  try {
    scope.__KITVAS_KIT__ = { Group };
    scope.__KITVAS_UNMARKED__ = ['Other'];
    assert.throws(() => html(el(Group, { children: twoItems() }, at(4, 3))));
  } finally {
    scope.__KITVAS_KIT__ = kitBefore;
    scope.__KITVAS_UNMARKED__ = undefined;
    scope.__KITVAS_USAGE__ = undefined;
  }
});

test('kit components the draft renders are recorded with their plain props', () => {
  const scope = globalThis as Record<string, unknown>;
  scope.__KITVAS_KIT__ = { Button, ICONS: {} };
  const onClick = () => undefined;
  html(el(Button, { children: 'Go', variant: 'plain', onClick, disabled: undefined }, at(2, 3)));
  html(el(Button, { children: 'Go', variant: 'plain', onClick }, at(2, 3)));
  html(el('main', { children: 'x' }, at(1, 1)));
  html(el(Button, { children: 'Go' }, at(9, 9)));
  assert.deepEqual(
    [...(scope.__KITVAS_USAGE__ as Map<string, unknown>).values()],
    [
      {
        id: 'a:main/Button',
        component: 'Button',
        props: { children: 'Go', variant: 'plain', onClick: null },
      },
    ],
  );
});
