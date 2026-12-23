// A detached copy of a part of a list row: each place that reads a name the board cannot bind
// gets the value the pressed copy had, as a literal (`literalize`), and Put back gives each
// literal still equal to that value its expression back (`restoreReads`).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { literalize, literalText, restoreReads } from '../../../src/edit/domain/carry/literals.ts';
import { readNeeds } from '../../../src/edit/domain/carry/reads.ts';
import { isReadValue, type ReadValue, type Recorded } from '../../../src/shared/index.ts';
import { inTime } from '../../helpers/in-time.ts';
import { KIT, ROW, ROW_BADGE, SEATS, spanOf } from './sections.ts';

type Read = { at: number; slot: string | number; value: ReadValue };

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

// Failed while a read was only a string, a number, a boolean or null: an element threw.
test('literalText writes an element, a plain object and an array as code', () => {
  const icon: ReadValue = { element: 'SparkIcon', props: { size: 16, tone: 'calm' }, children: [] };
  assert.equal(literalText('icon', icon), '{<SparkIcon size={16} tone="calm" />}');
  const label: ReadValue = { element: 'b', props: {}, children: ['Inbox'] };
  assert.equal(literalText(0, label), '{<b>{"Inbox"}</b>}');
  const both: ReadValue = { element: 'span', props: { title: 'a "b"' }, children: [icon, null] };
  assert.equal(
    literalText(0, both),
    '{<span title={"a \\"b\\""}>{<SparkIcon size={16} tone="calm" />}{null}</span>}',
  );
  const look: ReadValue = { fields: { gap: 4, 'row-tags': ['a', null], inner: { fields: {} } } };
  assert.equal(literalText('look', look), '{{"gap": 4, "row-tags": ["a", null], "inner": {}}}');
  assert.equal(literalText('items', [1, 'two', label]), '{[1, "two", <b>{"Inbox"}</b>]}');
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
});

// Failed while a child whose neighbouring text was not the copy's refused the carry as scope.
test('a child `{…}` beside a text the copy does not hold is written as null, never a guess', () => {
  const reads: Read[] = [
    { at: SEATS_AT, slot: 0, value: 'Seats ' },
    { at: SEATS_AT, slot: 1, value: 4 },
    { at: SEATS_AT, slot: 3, value: 12 },
  ];
  const made = literal(ROW, SEATS, reads);
  assert.equal(made.source, '<Text>Seat {null} of {null}</Text>');
  assert.equal(restoreReads(made.source, made.replaced), SEATS);
});

// Failed while 40 comments in one `{…}` kept the pattern of an empty child busy without end.
test('a `{…}` of comments alone is no child, and many comments are read in time', () => {
  /** The written `<Text>` with `held` before the name it reads, given `reads` by child index. */
  const made = (held: string, slot: number): string => {
    const element = `<Text>${held}{member.name}</Text>`;
    const text = [
      "import { personOf } from '../people.ts';",
      'export function Row(p: { c: string }) {',
      '  const member = personOf(p.c);',
      `  return ${element};`,
      '}',
      '',
    ].join('\n');
    const reads: Read[] = [{ at: text.indexOf('<Text>'), slot, value: 'Ann' }];
    return literal(text, element, reads).source;
  };
  const empty = '{/* a * b **/ // c\n}';
  assert.equal(made(empty, 0), `<Text>${empty}{"Ann"}</Text>`);
  assert.equal(made('{/* a */ "x"}', 1), '<Text>{/* a */ "x"}{"Ann"}</Text>');
  const hostile = `{${'/* a */ '.repeat(40)}"x"}`;
  assert.equal(
    inTime(() => made(hostile, 1)),
    `<Text>${hostile}{"Ann"}</Text>`,
  );
});

// Failed while a needed place with no read refused the carry as scope.
test('a needed place with no read is written as null and recorded, and comes back', () => {
  const one = literal(ROW, ROW_BADGE, BADGE_READS.slice(0, 1));
  assert.equal(one.source, '<Badge label="Nadia Petrova" size={null} tone={TONE} />');
  const recorded: Recorded[] = [
    { element: 0, slot: 'label', expression: '{member.name}', value: 'Nadia Petrova' },
    { element: 0, slot: 'size', expression: '{p.dense ? 24 : 32}', value: null },
  ];
  assert.deepEqual(one.replaced, recorded);
  assert.equal(restoreReads(one.source, one.replaced), ROW_BADGE);
  const none = literal(ROW, ROW_BADGE, []);
  assert.equal(none.source, '<Badge label={null} size={null} tone={TONE} />');
  assert.equal(restoreReads(none.source, none.replaced), ROW_BADGE);
});

const LEAF =
  '<Card icon={icon} aside={on ? <Badge>{to}</Badge> : null} look={look} onPick={() => p.pick(to)}><Text>{on ? <b>{name}</b> : name}</Text></Card>';
/** A section whose rows a local function makes: each place reads what that function is given. */
const TREE = [
  "import { Badge, Card, Text } from '@kit';",
  "import { SparkIcon } from '../icons.tsx';",
  '',
  'function Dot() {',
  '  return <i className="tree__dot" />;',
  '}',
  '',
  'export function Tree(p: { pick: (to: string) => void }) {',
  '  const row = (name: string, icon: unknown, to: string, on: boolean, look: unknown) => (',
  `    ${LEAF}`,
  '  );',
  '  return (',
  '    <nav className="tree">',
  "      {row('Inbox', <SparkIcon size={16} />, 'inbox', true, null)}",
  "      {row('Sent', <Dot />, 'sent', false, null)}",
  '    </nav>',
  '  );',
  '}',
  '',
].join('\n');
const CARD_AT = TREE.indexOf('<Card');
const TEXT_AT = TREE.indexOf('<Text>');
const SPARK: ReadValue = { element: 'SparkIcon', props: { size: 16 }, children: [] };
const LOOK: ReadValue = { fields: { gap: 4, tags: ['a', null] } };

// Failed while a place that read an element or an object had no read, and refused as scope.
test('an element, an object and a function place: code for the first two, null for the third, each recorded', () => {
  const reads: Read[] = [
    { at: CARD_AT, slot: 'icon', value: SPARK },
    {
      at: CARD_AT,
      slot: 'aside',
      value: { element: 'Badge', props: { tone: 'calm' }, children: ['inbox'] },
    },
    { at: CARD_AT, slot: 'look', value: LOOK },
    { at: TEXT_AT, slot: 0, value: { element: 'b', props: {}, children: ['Inbox'] } },
  ];
  const made = literal(TREE, LEAF, reads);
  assert.equal(
    made.source,
    '<Card icon={<SparkIcon size={16} />} aside={<Badge tone="calm">{"inbox"}</Badge>} look={{"gap": 4, "tags": ["a", null]}} onPick={null}><Text>{<b>{"Inbox"}</b>}</Text></Card>',
  );
  const recorded: Recorded[] = [
    { element: 0, slot: 'icon', expression: '{icon}', value: SPARK },
    {
      element: 0,
      slot: 'aside',
      expression: '{on ? <Badge>{to}</Badge> : null}',
      value: { element: 'Badge', props: { tone: 'calm' }, children: ['inbox'] },
    },
    { element: 0, slot: 'look', expression: '{look}', value: LOOK },
    { element: 0, slot: 'onPick', expression: '{() => p.pick(to)}', value: null },
    // The icon and the badge are tags of the new source: the text is its fourth.
    {
      element: 3,
      slot: 0,
      expression: '{on ? <b>{name}</b> : name}',
      value: { element: 'b', props: {}, children: ['Inbox'] },
    },
  ];
  assert.deepEqual(made.replaced, recorded);
  // What the element names comes along as the copy's import.
  const needs = readNeeds({
    text: made.text,
    span: made.span,
    path: undefined,
    kitNames: KIT,
    drawnWith: [],
  });
  assert.ok(!('refused' in needs), JSON.stringify(needs));
  assert.deepEqual(
    needs.imports.map((one) => one.local),
    ['SparkIcon'],
  );
  assert.deepEqual([...needs.kit].sort(), ['Badge', 'Card', 'Text']);
  assert.equal(restoreReads(made.source, made.replaced), LEAF);
});

// Failed while no read could hold an element at all.
test('an element is written only when its name resolves: an import, the kit, a declaration, a tag', () => {
  const source = (icon: ReadValue): string =>
    literal(TREE, LEAF, [{ at: CARD_AT, slot: 'icon', value: icon }]).source;
  const drawn = (name: string): ReadValue => ({ element: name, props: {}, children: [] });
  const written = (icon: string): string =>
    `<Card icon=${icon} aside={null} look={null} onPick={null}><Text>{null}</Text></Card>`;
  assert.equal(source(drawn('Dot')), written('{<Dot />}'));
  assert.equal(source(drawn('Avatar')), written('{<Avatar />}'));
  assert.equal(source(drawn('svg')), written('{<svg />}'));
  // Nothing of the file or the kit has the name, a global is no component, and the copy's own
  // component cannot come into it.
  assert.equal(source(drawn('Ghost')), written('{null}'));
  assert.equal(source(drawn('Map')), written('{null}'));
  assert.equal(source(drawn('Tree')), written('{null}'));
  // Only the part that does not resolve is left out.
  const mixed: ReadValue = { element: 'b', props: {}, children: [drawn('Ghost'), 'kept'] };
  const made = literal(TREE, LEAF, [{ at: CARD_AT, slot: 'icon', value: mixed }]);
  assert.equal(made.source, written('{<b>{null}{"kept"}</b>}'));
  assert.equal(restoreReads(made.source, made.replaced), LEAF);
});

/** What the page drew for an icon: a drawing with one shape. */
const GLYPH: ReadValue = {
  element: 'svg',
  props: { viewBox: '0 0 8 8' },
  children: [{ element: 'path', props: { d: 'M1 1h6' }, children: [] }],
};
const GLYPH_CODE = '<svg viewBox="0 0 8 8">{<path d="M1 1h6" />}</svg>';

// Failed while an element whose name the place cannot bind was always written as `null`, though
// the page drew it.
test('an element whose name cannot come is written as what the page drew for it, and recorded without it', () => {
  const icon = (name: string): ReadValue => ({
    element: name,
    props: {},
    children: [],
    drawn: GLYPH,
  });
  const made = (value: ReadValue) => literal(TREE, LEAF, [{ at: CARD_AT, slot: 'icon', value }]);
  const written = (code: string): string =>
    `<Card icon=${code} aside={null} look={null} onPick={null}><Text>{null}</Text></Card>`;
  const ghost = made(icon('Ghost'));
  assert.equal(ghost.source, written(`{${GLYPH_CODE}}`));
  // The record holds what was written, never `drawn`, so Put back finds it as written.
  assert.deepEqual(ghost.replaced.find((one) => one.slot === 'icon')?.value, GLYPH);
  assert.equal(restoreReads(ghost.source, ghost.replaced), LEAF);
  // A name the file binds is written by its name, and what was drawn is dropped.
  const dot = made(icon('Dot'));
  assert.equal(dot.source, written('{<Dot />}'));
  assert.deepEqual(dot.replaced.find((one) => one.slot === 'icon')?.value, {
    element: 'Dot',
    props: {},
    children: [],
  });
  // Inside an element that comes, as anywhere.
  const nested = made({ element: 'b', props: {}, children: [icon('Ghost'), 'kept'] });
  assert.equal(nested.source, written(`{<b>{${GLYPH_CODE}}{"kept"}</b>}`));
  assert.equal(restoreReads(nested.source, nested.replaced), LEAF);
});

test('what was drawn is a value of its own, with no `drawn` in it', () => {
  const named = { element: 'Ghost', props: {}, children: [] };
  assert.equal(isReadValue({ ...named, drawn: GLYPH }), true);
  assert.equal(isReadValue({ ...named, drawn: { ...named, drawn: GLYPH } }), false);
  assert.equal(isReadValue({ ...named, drawn: () => null }), false);
  assert.equal(isReadValue({ ...named, drawn: undefined }), false);
  assert.equal(isReadValue({ ...named, extra: GLYPH }), false);
  // Its parts are its own: an element at the bound of parts still reads with what it drew.
  const full = {
    element: 'Row',
    props: {},
    children: Array.from({ length: 59 }, () => 'x'),
    drawn: GLYPH,
  };
  assert.equal(isReadValue(full), true);
});

/** `element` put in the row in place of its badge, with the reads at its `<`. */
function inRow(element: string, values: { slot: string | number; value: ReadValue }[]) {
  const text = ROW.replace(ROW_BADGE, () => element);
  const at = text.indexOf(element);
  return { text, reads: values.map((one) => ({ at, ...one })) };
}

/** `readNeeds` of what `literalize` made: it must not refuse. */
function needsOf(made: { text: string; span: { start: number; end: number } }) {
  const needs = readNeeds({
    text: made.text,
    span: made.span,
    path: undefined,
    kitNames: KIT,
    drawnWith: [],
  });
  assert.ok(!('refused' in needs), JSON.stringify(needs));
  return needs;
}

/** A ternary whose one branch is a long string: the expression is far past 2000 characters. */
const WIDE = `<Badge label={p.dense ? '${'a quiet note '.repeat(240)}' : member.name} />`;

// Failed while an expression longer than 2000 characters refused the carry as scope.
test('an expression of 3000 characters is written as its value and given back by Put back', () => {
  const expression = WIDE.slice(WIDE.indexOf('{'), WIDE.lastIndexOf('}') + 1);
  assert.ok(expression.length > 3000);
  const { text, reads } = inRow(WIDE, [{ slot: 'label', value: 'Nadia Petrova' }]);
  const made = literal(text, WIDE, reads);
  assert.equal(made.source, '<Badge label="Nadia Petrova" />');
  assert.deepEqual(made.replaced, [
    { element: 0, slot: 'label', expression, value: 'Nadia Petrova' },
  ]);
  needsOf(made);
  assert.equal(restoreReads(made.source, made.replaced), WIDE);
});

const SPREAD = '<Badge {...p} label={member.name} />';

// Failed while a spread was no place: it stayed as written, and the copy was refused as scope.
test('a spread that reads a prop is written as the props the page drew, and Put back gives it back', () => {
  const { text, reads } = inRow(SPREAD, [
    { slot: 'label', value: 'Nadia Petrova' },
    { slot: 'size', value: 24 },
  ]);
  const made = literal(text, SPREAD, reads);
  // The label is written after the spread, so it wins there and is not the spread's.
  assert.equal(made.source, '<Badge {...{"size": 24}} label="Nadia Petrova" />');
  const spread: Recorded = {
    element: 0,
    slot: '...0',
    expression: '{...p}',
    value: { fields: { size: 24 } },
  };
  assert.deepEqual(
    made.replaced.find((one) => one.slot === '...0'),
    spread,
  );
  assert.equal(made.replaced.length, 2);
  needsOf(made);
  assert.equal(restoreReads(made.source, made.replaced), SPREAD);
});

test('two spreads on one tag: the last takes what the page drew, the first is empty, both come back', () => {
  const two = '<Badge {...p} tone="calm" {...member} />';
  const { text, reads } = inRow(two, [
    { slot: 'label', value: 'Nadia Petrova' },
    { slot: 'size', value: 24 },
    { slot: 'tone', value: 'calm' },
  ]);
  const made = literal(text, two, reads);
  // The tone is written before the last spread, so what the page drew of it came from there.
  assert.equal(
    made.source,
    '<Badge {...{}} tone="calm" {...{"label": "Nadia Petrova", "size": 24, "tone": "calm"}} />',
  );
  const recorded: Recorded[] = [
    { element: 0, slot: '...0', expression: '{...p}', value: { fields: {} } },
    {
      element: 0,
      slot: '...1',
      expression: '{...member}',
      value: { fields: { label: 'Nadia Petrova', size: 24, tone: 'calm' } },
    },
  ];
  assert.deepEqual(made.replaced, recorded);
  needsOf(made);
  assert.equal(restoreReads(made.source, made.replaced), two);
});

test('a spread whose names come along stays as written and is not recorded', () => {
  const own = '<Badge {...LOOK} label={member.name} />';
  const text = ROW.replace(ROW_BADGE, () => own).replace(
    "const TONE = 'calm';",
    () => "const TONE = 'calm';\nconst LOOK = { size: 24 };",
  );
  const at = text.indexOf(own);
  const made = literal(text, own, [
    { at, slot: 'label', value: 'Nadia Petrova' },
    { at, slot: 'size', value: 24 },
  ]);
  assert.equal(made.source, '<Badge {...LOOK} label="Nadia Petrova" />');
  assert.deepEqual(made.replaced, [
    { element: 0, slot: 'label', expression: '{member.name}', value: 'Nadia Petrova' },
  ]);
  assert.deepEqual(
    needsOf(made).module.map((piece) => piece.text),
    ['const LOOK = { size: 24 };'],
  );
});

test('a spread that reads a prop, with no reads, is an empty object and never refused', () => {
  const { text } = inRow(SPREAD, []);
  const made = literal(text, SPREAD, []);
  assert.equal(made.source, '<Badge {...{}} label={null} />');
  needsOf(made);
  assert.equal(restoreReads(made.source, made.replaced), SPREAD);
});

test('a spread of more props than one value may hold records what fits, so the board still reads it', () => {
  const props = Array.from({ length: 70 }, (_, index) => ({ slot: `f${index}`, value: 'x' }));
  const { text, reads } = inRow(SPREAD, props);
  const made = literal(text, SPREAD, reads);
  const spread = made.replaced.find((one) => one.slot === '...0');
  assert.ok(spread !== undefined && isReadValue(spread.value), JSON.stringify(spread?.value));
  assert.equal(restoreReads(made.source, made.replaced), SPREAD);
});

// Pins the producer to what the board and Put back now hold: more places than the frame's reads.
test('more than 400 places in one element are all recorded and all given back', () => {
  const many = `<ul>${'<li>{p.total}</li>'.repeat(401)}</ul>`;
  const { text } = inRow(many, []);
  const made = literal(text, many, []);
  assert.equal(made.source, `<ul>${'<li>{null}</li>'.repeat(401)}</ul>`);
  assert.equal(made.replaced.length, 401);
  assert.equal(restoreReads(made.source, made.replaced), many);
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

const CREW_LIST = [
  '<ul>',
  '              {group.members.map((member) => (',
  '                <li key={member}>{member}</li>',
  '              ))}',
  '            </ul>',
].join('\n');
const CREW_ROOT = [
  '<section className="crew">',
  '        {GROUPS.map((group) => (',
  '          <div key={group.name}>',
  '            <Text>{group.name}</Text>',
  `            ${CREW_LIST}`,
  '          </div>',
  '        ))}',
  '      </section>',
].join('\n');
/** A section whose root draws a list inside a list of a module const. */
const CREW = [
  "import { Text } from '@kit';",
  '',
  "const GROUPS = [{ name: 'North', members: ['Ida', 'Ole'] }, { name: 'South', members: ['Una'] }];",
  '',
  'export function Crew() {',
  '  return (',
  `    ${CREW_ROOT}`,
  '  );',
  '}',
  '',
].join('\n');

// Failed while a name a callback inside the copy binds was taken for a place: `{null}` or the
// first row's value in every row.
test('a list inside the copied element stays a list: what its callbacks bind is no place, with reads or none', () => {
  const reads: Read[] = [
    { at: CREW.indexOf('<div'), slot: 'key', value: 'North' },
    { at: CREW.indexOf('<ul>'), slot: 0, value: null },
  ];
  for (const given of [[], reads]) {
    const made = literal(CREW, CREW_ROOT, given);
    assert.equal(made.source, CREW_ROOT);
    assert.deepEqual(made.replaced, []);
  }
  // The other half of the rule: a list whose item comes from a list around the copy is a place.
  const inner = literal(CREW, CREW_LIST, []);
  assert.equal(inner.source, '<ul>\n              {null}\n            </ul>');
  assert.equal(inner.replaced.length, 1);
  assert.equal(restoreReads(inner.source, inner.replaced), CREW_LIST);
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
