import assert from 'node:assert/strict';
import { test } from 'node:test';
import { returnedAt } from '../../../src/edit/domain/structure/returned.ts';

const lines = (...rows: string[]): string => `${rows.join('\n')}\n`;
/** The offset of the `count`th `mark` in `text`. */
function at(text: string, mark: string, count = 1): number {
  let found = -1;
  for (let seen = 0; seen < count; seen += 1) found = text.indexOf(mark, found + 1);
  assert.notEqual(found, -1, `${mark} is in the text`);
  return found;
}

const GRID = lines(
  'export function Grid() {',
  '  const cells = ITEMS.map((item) => <div key={item}>{item}</div>);',
  '  const icon = <svg />;',
  '  return (',
  '    <section>',
  '      <ul>{cells}</ul>',
  '    </section>',
  '  );',
  '}',
);

test('what the component returns, not what a statement above it holds', () => {
  assert.equal(returnedAt(GRID, at(GRID, '<section'), 'Grid'), true);
  assert.equal(returnedAt(GRID, at(GRID, '<div'), 'Grid'), false);
  assert.equal(returnedAt(GRID, at(GRID, '<svg'), 'Grid'), false);
  assert.equal(returnedAt(GRID, at(GRID, '<ul'), 'Grid'), false);
});

test('a return for each state: every one of them', () => {
  const text = lines(
    'export function Insights({ state }: Props) {',
    '  if (state === \'loading\') return <section className="a" />;',
    "  if (state === 'empty') {",
    '    return (',
    '      <section className="b">',
    '        <p>None</p>',
    '      </section>',
    '    );',
    '  }',
    '  return <section className="c" />;',
    '}',
  );
  for (const count of [1, 2, 3]) {
    assert.equal(
      returnedAt(text, at(text, '<section', count), 'Insights'),
      true,
      `return ${count}`,
    );
  }
  assert.equal(returnedAt(text, at(text, '<p'), 'Insights'), false);
});

test('both branches of a returned condition, whatever it compares', () => {
  const text = lines(
    'export function Link({ count, kind }: Props) {',
    '  return count >= 2 && kind === \'a\' ? <a href="#" /> : <strong />;',
    '}',
  );
  assert.equal(returnedAt(text, at(text, '<a '), 'Link'), true);
  assert.equal(returnedAt(text, at(text, '<strong'), 'Link'), true);
});

test('the children of a returned fragment, but not what an expression in it gives', () => {
  const text = lines(
    'export function Pair({ on, rows }: Props) {',
    '  return (',
    '    <>',
    '      <header />',
    '      <main>{rows.map((row) => <i key={row} />)}</main>',
    '      {on ? <aside /> : null}',
    '    </>',
    '  );',
    '}',
  );
  assert.equal(returnedAt(text, at(text, '<header'), 'Pair'), true);
  assert.equal(returnedAt(text, at(text, '<main'), 'Pair'), true);
  assert.equal(returnedAt(text, at(text, '<i '), 'Pair'), false);
  assert.equal(returnedAt(text, at(text, '<aside'), 'Pair'), false);
});

test('an arrow without braces returns its value', () => {
  const bare = lines('export const Grid = () => <section />;');
  assert.equal(returnedAt(bare, at(bare, '<section'), 'Grid'), true);
  const wrapped = lines(
    'export const Grid = ({ on }: Props) => (',
    '  on ? <section /> : <aside />',
    ');',
  );
  assert.equal(returnedAt(wrapped, at(wrapped, '<section'), 'Grid'), true);
  assert.equal(returnedAt(wrapped, at(wrapped, '<aside'), 'Grid'), true);
});

test('a return of a function inside the component is not the component’s', () => {
  const text = lines(
    'export function Grid() {',
    '  const cells = ITEMS.map((item) => {',
    '    return <div key={item} />;',
    '  });',
    '  const pick = () => {',
    '    if (busy) return',
    '    show(<p>hi</p>)',
    '  }',
    '  return <section onClick={pick}>{cells}</section>;',
    '}',
  );
  assert.equal(returnedAt(text, at(text, '<div'), 'Grid'), false);
  assert.equal(returnedAt(text, at(text, '<p'), 'Grid'), false);
  assert.equal(returnedAt(text, at(text, '<section'), 'Grid'), true);
});

test('another component of the file returns its own', () => {
  const text = lines(
    'function Row() {',
    '  return <li />;',
    '}',
    '',
    'export function Grid() {',
    '  return (',
    '    <ul>',
    '      <Row />',
    '    </ul>',
    '  );',
    '}',
  );
  assert.equal(returnedAt(text, at(text, '<li'), 'Grid'), false);
  assert.equal(returnedAt(text, at(text, '<li'), 'Row'), true);
  assert.equal(returnedAt(text, at(text, '<ul'), 'Grid'), true);
});

test('code without semicolons reads the same', () => {
  const text = GRID.replaceAll(';', '');
  assert.equal(returnedAt(text, at(text, '<section'), 'Grid'), true);
  assert.equal(returnedAt(text, at(text, '<div'), 'Grid'), false);
  assert.equal(returnedAt(text, at(text, '<svg'), 'Grid'), false);
});

test('an element given to a name is not returned', () => {
  const text = lines(
    'export function Grid() {',
    '  let node;',
    '  node = <svg />;',
    '  const parts = { head: <header />, list: [<aside key="a" />] };',
    '  return <section>{node}{parts.head}</section>;',
    '}',
  );
  assert.equal(returnedAt(text, at(text, '<svg'), 'Grid'), false);
  assert.equal(returnedAt(text, at(text, '<header'), 'Grid'), false);
  assert.equal(returnedAt(text, at(text, '<aside'), 'Grid'), false);
  assert.equal(returnedAt(text, at(text, '<section'), 'Grid'), true);
});

test('a component the reader cannot find returns nothing', () => {
  const wrapped = lines('export const Grid = memo(() => <section />);');
  assert.equal(returnedAt(wrapped, at(wrapped, '<section'), 'Grid'), false);
  assert.equal(returnedAt(GRID, at(GRID, '<section'), 'Other'), false);
  assert.equal(returnedAt(GRID, 3, 'Grid'), false);
});
