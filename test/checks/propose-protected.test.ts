import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type InventoryItem, proposeProtected } from '../../src/checks/index.ts';

type Part = Omit<InventoryItem, 'width' | 'read'>;

/** The items of one width, in page order, as the survey measured them. */
const at = (width: number, parts: Part[]): InventoryItem[] =>
  parts.map((part) => ({ ...part, width, read: 'measured' as const }));

const PHONE = at(390, [
  { kind: 'brand', text: 'Acme' },
  { kind: 'link', text: 'Pricing', href: '/pricing' },
  { kind: 'heading', text: 'Plans', level: 1 },
  { kind: 'action', text: 'Start free trial' },
  { kind: 'price', text: '$1,299.00' },
  { kind: 'field', text: 'Email' },
  { kind: 'link', text: 'Terms', href: '/terms' },
]);

const LAPTOP = at(1280, [
  { kind: 'brand', text: 'ACME' },
  { kind: 'link', text: 'Pricing', href: '/pricing' },
  { kind: 'link', text: 'Docs', href: '/docs' },
  { kind: 'heading', text: 'Plans', level: 1 },
  { kind: 'action', text: 'Talk to sales' },
  { kind: 'action', text: 'Start free trial' },
  { kind: 'price', text: '$1299' },
  { kind: 'price', text: '€49' },
  { kind: 'field', text: ' email ' },
  { kind: 'field', text: 'Company' },
  { kind: 'link', text: 'Terms', href: '/terms' },
]);

test('the proposal: brand, the first action at 1280, prices, fields and header links, once each', () => {
  assert.deepEqual(proposeProtected({ items: [...PHONE, ...LAPTOP] }).items, [
    { id: 'brand', kind: 'brand', find: 'Acme' },
    { id: 'cta', kind: 'action', find: 'Talk to sales' },
    { id: 'price-1', kind: 'price', find: '$1,299.00' },
    { id: 'price-2', kind: 'price', find: '€49' },
    { id: 'field-1', kind: 'field', find: 'Email' },
    { id: 'field-2', kind: 'field', find: 'Company' },
    { id: 'nav-1', kind: 'link', find: 'Pricing' },
    { id: 'nav-2', kind: 'link', find: 'Docs' },
  ]);
});

test('the main action is the first control with a fill and words, a theme switch before it passes', () => {
  const items = at(1280, [
    { kind: 'action', text: 'Switch to light theme' },
    { kind: 'heading', text: 'Plans', level: 1 },
    { kind: 'link', text: 'Read the docs', href: '/docs' },
    { kind: 'link', text: 'Start free trial', href: '/start', filled: true },
    { kind: 'action', text: 'Talk to sales', filled: true },
  ]);
  const { items: proposed } = proposeProtected({ items });
  assert.deepEqual(proposed, [{ id: 'cta', kind: 'link', find: 'Start free trial' }]);
});

test('a filled control at another width counts when the laptop width has none', () => {
  const items = [
    ...at(1280, [{ kind: 'action', text: 'Switch to light theme' }]),
    ...at(390, [{ kind: 'action', text: 'Book a demo', filled: true }]),
  ];
  assert.deepEqual(proposeProtected({ items }).items, [
    { id: 'cta', kind: 'action', find: 'Book a demo' },
  ]);
});

test('with no filled control the first action with text at 1280 is the main one', () => {
  const items = at(1280, [
    { kind: 'link', text: 'Read the docs', href: '/docs' },
    { kind: 'action', text: 'Switch to light theme' },
    { kind: 'action', text: 'Talk to sales' },
  ]);
  assert.deepEqual(proposeProtected({ items }).items, [
    { id: 'cta', kind: 'action', find: 'Switch to light theme' },
  ]);
});

test('a filled link of the header is listed once, as cta', () => {
  const items = at(1280, [
    { kind: 'link', text: 'Pricing', href: '/pricing' },
    { kind: 'link', text: 'Install', href: '/install', filled: true },
    { kind: 'link', text: 'Docs', href: '/docs' },
    { kind: 'heading', text: 'Plans', level: 1 },
  ]);
  assert.deepEqual(proposeProtected({ items }).items, [
    { id: 'cta', kind: 'link', find: 'Install' },
    { id: 'nav-1', kind: 'link', find: 'Pricing' },
    { id: 'nav-2', kind: 'link', find: 'Docs' },
  ]);
});

test('an empty inventory proposes nothing', () => {
  assert.deepEqual(proposeProtected({ items: [] }), { items: [], unfound: [], acts: [] });
});

test('acts names each action and each link with no address of its own, once, in page order', () => {
  const phone = at(390, [
    { kind: 'action', text: ' Size guide ' },
    { kind: 'link', text: 'Delivery' },
    { kind: 'link', text: 'Returns', href: '' },
    { kind: 'link', text: 'Reviews', href: '#' },
    { kind: 'link', text: 'Share', href: 'javascript:void(0)' },
    { kind: 'link', text: 'Details', href: '#details' },
    { kind: 'link', text: 'Docs', href: '/docs' },
    { kind: 'action', text: '  ' },
  ]);
  const laptop = at(1280, [
    { kind: 'link', text: 'size guide', href: '#' },
    { kind: 'action', text: 'Compare' },
  ]);
  assert.deepEqual(proposeProtected({ items: [...phone, ...laptop] }).acts, [
    'Size guide',
    'Delivery',
    'Returns',
    'Reviews',
    'Share',
    'Compare',
  ]);
});

const held = (items: InventoryItem[], widths: number[]): InventoryItem[] =>
  items.map((item) => ({ ...item, held: widths }));

test('an item the check finds at one width is asked for there; one found at both has no widths', () => {
  const phone = [
    ...held(at(390, [{ kind: 'field', text: 'Search products' }]), [390]),
    ...held(at(390, [{ kind: 'price', text: '$49' }]), [390, 1280]),
  ];
  const laptop = [
    ...held(at(1280, [{ kind: 'field', text: 'Search among millions of products' }]), [1280]),
    ...held(at(1280, [{ kind: 'price', text: '$49' }]), [390, 1280]),
  ];
  assert.deepEqual(proposeProtected({ items: [...phone, ...laptop] }), {
    items: [
      { id: 'price-1', kind: 'price', find: '$49' },
      { id: 'field-1', kind: 'field', find: 'Search products', widths: [390] },
      { id: 'field-2', kind: 'field', find: 'Search among millions of products', widths: [1280] },
    ],
    unfound: [],
    acts: [],
  });
});

test('a link is asked for at every width whatever the capture saw; an item found nowhere is unfound', () => {
  const page = at(390, [
    { kind: 'link', text: 'Pricing', href: '/pricing' },
    { kind: 'heading', text: 'Plans', level: 1 },
    { kind: 'field', text: 'Gone field' },
  ]);
  const items = held(page, []);
  const kept = proposeProtected({
    items: page.map((item) => ({ ...item, held: item.kind === 'link' ? [1280] : [] })),
  });
  assert.deepEqual(kept.items, [{ id: 'nav-1', kind: 'link', find: 'Pricing' }]);
  assert.deepEqual(kept.unfound, [{ id: 'field-1', kind: 'field', find: 'Gone field' }]);
  const nowhere = proposeProtected({ items });
  assert.deepEqual(nowhere.items, []);
  assert.deepEqual(
    nowhere.unfound.map((entry) => entry.id),
    ['field-1', 'nav-1'],
  );
});

test('without a heading no link is taken for the header; without an h1 the first heading cuts', () => {
  const noHeading = at(1280, [
    { kind: 'link', text: 'Home' },
    { kind: 'link', text: 'Terms' },
  ]);
  assert.deepEqual(proposeProtected({ items: noHeading }).items, []);
  const noH1 = at(1280, [
    { kind: 'link', text: 'Home' },
    { kind: 'heading', text: 'Welcome', level: 2 },
    { kind: 'link', text: 'Terms' },
  ]);
  assert.deepEqual(proposeProtected({ items: noH1 }).items, [
    { id: 'nav-1', kind: 'link', find: 'Home' },
  ]);
});

test('read from an image: no action at 1280 falls back to the first one; blank texts are left out', () => {
  const read: InventoryItem[] = [
    { kind: 'brand', text: '  ', width: 390, read: 'read' },
    { kind: 'action', text: '', width: 390, read: 'read' },
    { kind: 'action', text: ' Book a demo ', width: 390, read: 'read' },
    { kind: 'price', text: 'Call us', width: 390, read: 'read' },
  ];
  assert.deepEqual(proposeProtected({ items: read }).items, [
    { id: 'cta', kind: 'action', find: 'Book a demo' },
    { id: 'price-1', kind: 'price', find: 'Call us' },
  ]);
});
