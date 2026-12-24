import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attributesOf } from '../../../../client/vue/draw/attributes.ts';
import { loadDep } from '../../../../src/shared/deps/deps.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/env/paths.ts';

const React = await loadDep<typeof import('react')>('react', [PLUGIN_ROOT]);
const { renderToStaticMarkup } = await loadDep<typeof import('react-dom/server')>(
  'react-dom/server',
  [PLUGIN_ROOT],
);

type Case = [string, string, Record<string, unknown>, Record<string, unknown>];

const cases: Case[] = [
  ['a class in any form', 'div', { class: ['a', { b: true, c: false }] }, { className: 'a b' }],
  ['an empty class stays', 'div', { class: '' }, { className: '' }],
  [
    'a style as text',
    'div',
    { style: 'margin-top: 4px; --gap-size: 2' },
    { style: { marginTop: '4px', '--gap-size': '2' } },
  ],
  [
    'a style as a list: numbers as text, none with a priority, vendor names, the last of several',
    'div',
    {
      style: [
        { width: 10, color: 'red !important' },
        { '-webkit-box-orient': 'vertical', '-ms-transform': 'none', display: ['box', 'flex'] },
        null,
        { height: null, top: '' },
      ],
    },
    {
      style: {
        width: '10',
        WebkitBoxOrient: 'vertical',
        msTransform: 'none',
        display: 'flex',
      },
    },
  ],
  [
    'names React spells otherwise',
    'label',
    { for: 'x', tabindex: 0, maxlength: '3', contenteditable: '' },
    { htmlFor: 'x', tabIndex: 0, maxLength: '3', contentEditable: '' },
  ],
  [
    "an element's own names for what assistive technology reads",
    'div',
    { ariaLabel: 'Loading', ariaLive: 'polite', 'aria-busy': true },
    { 'aria-label': 'Loading', 'aria-live': 'polite', 'aria-busy': 'true' },
  ],
  [
    'drawing names with a dash or a colon',
    'path',
    { 'stroke-width': 2, 'xlink:href': '#a', 'xml:space': 'preserve', 'my-name': 'x' },
    { strokeWidth: 2, xlinkHref: '#a', xmlSpace: 'preserve', 'my-name': 'x' },
  ],
  [
    'a name with capitals that React does not know, in lower case as the browser writes it',
    'div',
    { maxDays: 7, ownIcon: 'a', tabindex: 0, readOnly: true, className: 'b' },
    { maxdays: 7, ownicon: 'a', tabIndex: 0, readOnly: true, className: 'b' },
  ],
  [
    'a drawing element keeps the names SVG writes with capitals, and no other',
    'path',
    { pathLength: 2, ownName: 'a' },
    { pathLength: 2, ownname: 'a' },
  ],
  [
    'Boolean attributes, without the focus the runtime gives itself',
    'button',
    { disabled: '', hidden: true, autofocus: '', readonly: 0 },
    { disabled: true, hidden: true },
  ],
  [
    'true and false as text',
    'div',
    { 'aria-hidden': true, 'data-open': false, draggable: false, spellcheck: true, extra: true },
    {
      'aria-hidden': 'true',
      'data-open': 'false',
      draggable: 'false',
      spellCheck: 'true',
      extra: 'true',
    },
  ],
  ['nothing for null and undefined', 'div', { id: null, title: undefined, style: null }, {}],
  ['markup', 'div', { innerHTML: '<b>a</b>' }, { dangerouslySetInnerHTML: { __html: '<b>a</b>' } }],
  ['text', 'div', { textContent: 'a' }, { children: 'a' }],
  ['a forced property and a forced attribute', 'div', { '.title': 'a', '^id': 'b' }, { id: 'b' }],
  [
    'no key, ref or listener',
    'div',
    {
      key: 1,
      ref: 'r',
      ref_for: true,
      ref_key: 'r',
      onClick: () => {},
      'onUpdate:modelValue': () => {},
      onVnodeMounted: () => {},
    },
    {},
  ],
  [
    'the first value of a field',
    'input',
    { type: 'text', value: 3, checked: '' },
    { type: 'text', defaultValue: '3', defaultChecked: true },
  ],
  ['a field left unchecked', 'input', { checked: false }, { defaultChecked: false }],
  [
    'the first values of a choice of several',
    'select',
    { multiple: true, value: [1, 2] },
    { multiple: true, defaultValue: ['1', '2'] },
  ],
  ['the value of another element', 'option', { value: 'a', selected: true }, { value: 'a' }],
  ['what only a property holds', 'input', { indeterminate: true, volume: 1 }, {}],
];

for (const [title, tag, props, expected] of cases) {
  test(`attributesOf: ${title}`, () => {
    assert.deepEqual(attributesOf(tag, props), expected);
  });
}

test('React draws what attributesOf gives without a warning', (t) => {
  const warned = t.mock.method(console, 'error', () => {});
  const draw = (tag: string, props: Record<string, unknown>): string =>
    renderToStaticMarkup(React.createElement(tag, attributesOf(tag, props)));
  const html = [
    draw('input', { type: 'checkbox', checked: true, value: 'a', readonly: '', tabindex: '1' }),
    draw('div', { class: 'a', style: 'color: red', contenteditable: true, extra: true }),
    draw('textarea', { value: 'text', maxlength: 4, ownName: 'a' }),
    draw('svg', { viewBox: '0 0 1 1', ownName: 0 }),
  ];
  assert.equal(warned.mock.callCount(), 0);
  assert.match(html[0] ?? '', /checked=""/);
  assert.match(html[1] ?? '', /extra="true"/);
  assert.match(html[2] ?? '', />text<\/textarea>/);
});
