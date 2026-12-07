// Put back (plan 31, FX4): an element carried out of one copy of a list holds that copy's item;
// moved into the list that renders it, its entry goes back into the array, byte for byte.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bringInto } from '../../../src/edit/domain/carry/bring.ts';
import { dropUnread, putBack } from '../../../src/edit/domain/carry/put-back.ts';
import { type Needs, readNeeds } from '../../../src/edit/domain/carry/reads.ts';
import { removeItemText } from '../../../src/edit/domain/list/items.ts';
import {
  exportedIn,
  FEATURE,
  KIT,
  NAV,
  NAV_FILE,
  NAV_LINK,
  PRICING,
  spanOf,
  thingWith,
} from './sections.ts';

const ROW = '<li key={item.href}>';

/** What `element` of `text` needs, read with the copy's `path`; it fails on a refusal. */
function needsOf(text: string, element: string, path?: number[]): Needs {
  const drawnWith = exportedIn(text);
  const needs = readNeeds({ text, span: spanOf(text, element), path, kitNames: KIT, drawnWith });
  if ('refused' in needs) assert.fail(`refused: ${needs.refused}`);
  return needs;
}

/**
 * `element` of the copy at `path` carried out of `section` into the thing `name`, as a move does
 * it: the section without the copy's entry, the thing with the element and its item.
 */
function carriedOut(section: string, element: string, path: number[], name: string) {
  const needs = needsOf(section, element, path);
  if (needs.row === null) assert.fail('not a row');
  const left = removeItemText(section, needs.row.array, needs.row.item).text;
  const target = thingWith(name, element);
  const at = spanOf(target, element).start;
  const thing = bringInto({ text: target, at, needs, from: NAV_FILE, to: 'src/tsx/board/T.tsx' });
  if ('refused' in thing) assert.fail(`refused: ${thing.refused}`);
  return { left, thing: thing.text };
}

/** The put back of the thing's `element` to the element of `section` that starts with `anchor`. */
function back(section: string, anchor: string, thing: string, element: string, path?: number[]) {
  const from = { text: thing, span: spanOf(thing, element) };
  return putBack({ text: section, at: section.indexOf(anchor), from, path });
}

test("the owner's nav: Reports put back into its list is the list as it was, byte for byte", () => {
  const { left, thing } = carriedOut(NAV, NAV_LINK, [2], 'Link1');
  assert.equal(left, NAV.replace("\n  { label: 'Reports', href: '/reports' },", ''));
  assert.ok(thing.includes("  const item = { label: 'Reports', href: '/reports' };\n  return"));
  const put = back(left, ROW, thing, NAV_LINK, [2]);
  assert.ok(put !== null && !('refused' in put), JSON.stringify(put));
  assert.equal(put.text, NAV);
  assert.deepEqual(
    put.dropped.map((piece) => piece.text),
    ["const item = { label: 'Reports', href: '/reports' };"],
  );
});

test('a row that does not read its item takes it all the same, and Put back brings it home', () => {
  const badge = '<Badge>New</Badge>';
  const nav = NAV.replace(NAV_LINK, badge);
  const { left, thing } = carriedOut(nav, badge, [2], 'Badge1');
  assert.ok(thing.includes("  const item = { label: 'Reports', href: '/reports' };\n  return"));
  const put = back(left, ROW, thing, badge, [2]);
  assert.ok(put !== null && !('refused' in put), JSON.stringify(put));
  assert.equal(put.text, nav);
});

test('a feature put back beside its row goes back into the plan it left, byte for byte', () => {
  const { left, thing } = carriedOut(PRICING, FEATURE, [1, 1], 'Feature1');
  assert.ok(left.includes("{ name: 'Pro', features: ['Everything in Starter', 'Guests'] },"));
  const put = back(left, FEATURE, thing, FEATURE, [1, 1]);
  assert.ok(put !== null && !('refused' in put), JSON.stringify(put));
  assert.equal(put.text, PRICING);
});

test('a put back needs the template and the copy; outside every list it is a move as any other', () => {
  const { left, thing } = carriedOut(NAV, NAV_LINK, [2], 'Link1');
  // Nothing binds `item` around the list itself.
  assert.equal(back(left, '<ul>', thing, NAV_LINK, [2]), null);
  assert.deepEqual(back(left, ROW, thing, NAV_LINK), { refused: 'scope' });
  assert.deepEqual(back(left, ROW, thing, NAV_LINK, [0, 1]), { refused: 'not-found' });
  // An element the template does not write is no copy of it.
  const edited = thing.replace('{item.label}</Link>', 'Go</Link>');
  const link = '<Link href={item.href}>Go</Link>';
  assert.deepEqual(back(left, ROW, edited, link, [2]), { refused: 'scope' });
});

test('the statements of the item go with it, unless something left in the thing reads them', () => {
  const text = [
    'export function Link1() {',
    "  const item = { label: 'Reports' };",
    '  return <div className="link1"></div>;',
    '}',
    '',
  ].join('\n');
  const statement = "const item = { label: 'Reports' };";
  const own = {
    text: statement,
    at: text.indexOf(statement),
    indent: '  ',
    declares: ['item'],
    bound: null,
  };
  assert.equal(dropUnread(text, [own]).text, text.replace(`  ${statement}\n`, ''));
  const read = text.replace('></div>', '>{item.label}</div>');
  assert.equal(dropUnread(read, [{ ...own, at: read.indexOf(statement) }]).text, read);
});
