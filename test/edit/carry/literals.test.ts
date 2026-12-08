// A detached copy of a part of a list row: each place that reads a name the board cannot bind
// gets the value the pressed copy had, as a literal (`literalize`), and Put back gives each
// literal still equal to that value its expression back (`restoreReads`).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { literalize, literalText, restoreReads } from '../../../src/edit/domain/carry/literals.ts';
import { readNeeds } from '../../../src/edit/domain/carry/reads.ts';
import type { Recorded } from '../../../src/shared/index.ts';
import { KIT, ROW, ROW_BADGE, SEATS, spanOf } from './sections.ts';

type Read = { at: number; slot: string | number; value: string | number | boolean | null };

/** `literalize` of `element` of `text` as a part (no props of the draft), refusing to fail. */
function literal(
  text: string,
  element: string,
  reads: Read[],
  path?: number[],
  drawnWith: string[] = [],
) {
  const span = spanOf(text, element);
  const made = literalize({ text, span, reads, path, kitNames: KIT, drawnWith });
  if ('refused' in made) assert.fail(`refused: ${made.refused}`);
  return made;
}

const refusal = (text: string, element: string, reads: Read[]): string => {
  const made = literalize({
    text,
    span: spanOf(text, element),
    reads,
    path: undefined,
    kitNames: KIT,
    drawnWith: [],
  });
  return 'refused' in made ? made.refused : 'none';
};

const BADGE_AT = ROW.indexOf('<Badge');
const SEATS_AT = ROW.indexOf('<Text>');
const BADGE_READS: Read[] = [
  { at: BADGE_AT, slot: 'label', value: 'Nadia Petrova' },
  { at: BADGE_AT, slot: 'size', value: 24 },
];

test('a `{…}` place is read on its own: a module const resolves, a prop of the row is scope', () => {
  const tone = { start: ROW.indexOf('{TONE}'), end: ROW.indexOf('{TONE}') + '{TONE}'.length };
  const size = spanOf(ROW, '{p.dense ? 24 : 32}');
  const seat = spanOf(ROW, '{member.seat}');
  const read = (span: { start: number; end: number }) =>
    readNeeds({ text: ROW, span, path: undefined, kitNames: KIT, drawnWith: [] });
  const resolved = read(tone);
  assert.ok(!('refused' in resolved), JSON.stringify(resolved));
  assert.deepEqual(
    resolved.module.map((piece) => piece.text),
    ["const TONE = 'calm';"],
  );
  assert.deepEqual(read(size), { refused: 'scope' });
  // A statement of the body that reads a prop is scope too: nothing can bring it.
  assert.deepEqual(read(seat), { refused: 'scope' });
});

test('literalText writes a plain attribute string in quotes and anything else as a JSON literal', () => {
  assert.equal(literalText('label', 'Nadia Petrova'), '"Nadia Petrova"');
  assert.equal(literalText('label', 'Ann "Ace" <Lee>'), '{"Ann \\"Ace\\" <Lee>"}');
  assert.equal(literalText('label', 'a{b}'), '{"a{b}"}');
  assert.equal(literalText('label', 'Tom & Ann'), '{"Tom & Ann"}');
  assert.equal(literalText('label', 'two\nlines'), '{"two\\nlines"}');
  assert.equal(literalText('size', 32), '{32}');
  assert.equal(literalText('open', true), '{true}');
  assert.equal(literalText('tone', null), '{null}');
  // A child is always the `{…}` form, so the rules of JSX text never matter.
  assert.equal(literalText(0, 'Nadia Petrova'), '{"Nadia Petrova"}');
  assert.equal(literalText(1, 4), '{4}');
});

test('a whole ternary and a body statement that reads a prop become literals; the statement is not brought', () => {
  const made = literal(ROW, ROW_BADGE, BADGE_READS);
  const source = '<Badge label="Nadia Petrova" size={24} tone={TONE} />';
  assert.equal(made.source, source);
  assert.equal(
    made.text,
    ROW.replace(ROW_BADGE, () => source),
  );
  assert.deepEqual(made.span, { start: BADGE_AT, end: BADGE_AT + source.length });
  const recorded: Recorded[] = [
    { element: 0, slot: 'label', expression: '{member.name}', value: 'Nadia Petrova' },
    { element: 0, slot: 'size', expression: '{p.dense ? 24 : 32}', value: 24 },
  ];
  assert.deepEqual(made.replaced, recorded);
  const needs = readNeeds({
    text: made.text,
    span: made.span,
    path: undefined,
    kitNames: KIT,
    drawnWith: [],
  });
  assert.ok(!('refused' in needs), JSON.stringify(needs));
  assert.deepEqual(needs.body, []);
  assert.equal(needs.props, null);
  assert.deepEqual(
    needs.module.map((piece) => piece.text),
    ["const TONE = 'calm';"],
  );
});

test('strings that need it are JSON literals; booleans and null are written as they are', () => {
  const reads: Read[] = [
    { at: BADGE_AT, slot: 'label', value: 'Ann "Ace" <Lee>' },
    { at: BADGE_AT, slot: 'size', value: null },
  ];
  assert.equal(
    literal(ROW, ROW_BADGE, reads).source,
    '<Badge label={"Ann \\"Ace\\" <Lee>"} size={null} tone={TONE} />',
  );
  const flags: Read[] = [
    { at: BADGE_AT, slot: 'label', value: false },
    { at: BADGE_AT, slot: 'size', value: true },
  ];
  assert.equal(
    literal(ROW, ROW_BADGE, flags).source,
    '<Badge label={false} size={true} tone={TONE} />',
  );
});

test('a child `{…}` takes the value at its index of the children array, checked against the text beside it', () => {
  const reads: Read[] = [
    { at: SEATS_AT, slot: 0, value: 'Seat ' },
    { at: SEATS_AT, slot: 1, value: 4 },
    { at: SEATS_AT, slot: 2, value: ' of ' },
    { at: SEATS_AT, slot: 3, value: 12 },
  ];
  const made = literal(ROW, SEATS, reads);
  assert.equal(made.source, '<Text>Seat {4} of {12}</Text>');
  assert.deepEqual(made.replaced, [
    { element: 0, slot: 1, expression: '{member.seat}', value: 4 },
    { element: 0, slot: 3, expression: '{p.total}', value: 12 },
  ]);
  // A text the copy does not hold at its index: the indexes do not match, never a guess.
  const shifted = reads.map((read) => (read.slot === 0 ? { ...read, value: 'Seats ' } : read));
  assert.equal(refusal(ROW, SEATS, shifted), 'scope');
});

test('a needed place with no read is scope', () => {
  assert.equal(refusal(ROW, ROW_BADGE, BADGE_READS.slice(0, 1)), 'scope');
  assert.equal(refusal(ROW, ROW_BADGE, []), 'scope');
});

const SPREAD = '<Badge {...p} label={member.name} />';
const SPREAD_ROW = ROW.replace(ROW_BADGE, () => SPREAD);

test('a spread is no place: it is left as written, and what the copy reads is refused as scope', () => {
  const at = SPREAD_ROW.indexOf('<Badge');
  const made = literal(SPREAD_ROW, SPREAD, [{ at, slot: 'label', value: 'Nadia Petrova' }]);
  assert.equal(made.source, '<Badge {...p} label="Nadia Petrova" />');
  const needs = readNeeds({
    text: made.text,
    span: made.span,
    path: undefined,
    kitNames: KIT,
    drawnWith: [],
  });
  assert.deepEqual(needs, { refused: 'scope' });
});

const TEAM_BADGE = '<Badge label={m.name} max={LIMIT} title={caption} />';
/** A section whose badge reads only what comes along: a `.map` item, a module const, an import. */
const TEAM = [
  "import { Badge } from '@kit';",
  "import { caption } from './caption.ts';",
  '',
  'const MEMBERS = [',
  "  { id: 'a', name: 'Nadia Petrova' },",
  "  { id: 'b', name: 'Omar Haddad' },",
  '];',
  'const LIMIT = 3;',
  '',
  'export function Team() {',
  '  return (',
  '    <ul className="team">',
  '      {MEMBERS.map((m) => (',
  '        <li key={m.id}>',
  `          ${TEAM_BADGE}`,
  '        </li>',
  '      ))}',
  '    </ul>',
  '  );',
  '}',
  '',
].join('\n');

test('names that come along are left as written: a `.map` item with its path, a module const, an import', () => {
  const made = literal(TEAM, TEAM_BADGE, [], [1], ['Team']);
  assert.equal(made.source, TEAM_BADGE);
  assert.equal(made.text, TEAM);
  assert.deepEqual(made.replaced, []);
});

const FLAG = '<Text>{p.dense && <b>{member.name}</b>}</Text>';
const FLAG_LI = [
  '<li className="roster__row">',
  `      ${FLAG}`,
  '      <Badge label={member.name} />',
  '    </li>',
].join('\n');
const FLAG_ROW = [
  "import { Badge, Text } from '@kit';",
  "import { personOf } from '../people.ts';",
  '',
  'export function Row(p: { c: string; dense: boolean }) {',
  '  const member = personOf(p.c);',
  '  return (',
  `    ${FLAG_LI}`,
  '  );',
  '}',
  '',
].join('\n');
const FLAG_READS: Read[] = [
  { at: FLAG_ROW.indexOf('<Text>'), slot: 0, value: false },
  { at: FLAG_ROW.indexOf('<Badge'), slot: 'label', value: 'Nadia Petrova' },
];
const FLAG_SOURCE = FLAG_LI.replace('{p.dense && <b>{member.name}</b>}', () => '{false}').replace(
  '{member.name}',
  () => '"Nadia Petrova"',
);
const FLAG_RECORDED: Recorded[] = [
  { element: 1, slot: 0, expression: '{p.dense && <b>{member.name}</b>}', value: false },
  // The `b` went with its container: the badge is the third opening tag of the new source.
  { element: 2, slot: 'label', expression: '{member.name}', value: 'Nadia Petrova' },
];

test('only the outermost container is replaced, and the ordinal counts the tags that stay', () => {
  const made = literal(FLAG_ROW, FLAG_LI, FLAG_READS);
  assert.equal(made.source, FLAG_SOURCE);
  assert.deepEqual(made.replaced, FLAG_RECORDED);
});

test('restoreReads gives back each expression whose literal is unchanged', () => {
  const made = literal(ROW, ROW_BADGE, BADGE_READS);
  assert.equal(restoreReads(made.source, made.replaced), ROW_BADGE);
});

test('restoreReads leaves a literal the person changed, and restores the rest', () => {
  const made = literal(ROW, ROW_BADGE, BADGE_READS);
  const changed = made.source.replace('"Nadia Petrova"', () => '"Mira Chen"');
  assert.equal(
    restoreReads(changed, made.replaced),
    '<Badge label="Mira Chen" size={p.dense ? 24 : 32} tone={TONE} />',
  );
});

test('restoreReads leaves a place it cannot find: another ordinal, another slot', () => {
  const source = '<Badge label="Nadia Petrova" size={24} tone={TONE} />';
  const gone: Recorded[] = [
    { element: 1, slot: 'label', expression: '{member.name}', value: 'Nadia Petrova' },
    { element: 0, slot: 'width', expression: '{p.dense ? 24 : 32}', value: 24 },
    { element: 0, slot: 0, expression: '{member.seat}', value: 4 },
  ];
  assert.equal(restoreReads(source, gone), source);
});

test('restoreReads goes from the last element back, so an expression that holds tags shifts none', () => {
  // In the order they were written: the first brings a `b` back before the badge.
  assert.equal(restoreReads(FLAG_SOURCE, FLAG_RECORDED), FLAG_LI);
});
