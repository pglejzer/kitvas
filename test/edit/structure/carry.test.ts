import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  carryAcross,
  carryCopy,
  checkPaste,
  copyNeeds,
  moveNeeds,
} from '../../../src/edit/app/structure/carry.ts';
import type { Needs } from '../../../src/edit/domain/carry/reads.ts';
import type { Span } from '../../../src/edit/index.ts';

const KIT: ReadonlySet<string> = new Set(['Badge', 'Button', 'Card', 'Icon', 'Stack', 'Text']);

/** A section file whose function returns a `Stack` holding `lines`. */
function section(name: string, lines: readonly string[]): string {
  return [
    "import { Badge, Stack, Text } from '@kit';",
    '',
    `export function ${name}({ plan }: { plan: { name: string } }) {`,
    '  return (',
    '    <Stack>',
    ...lines.map((line) => `      ${line}`),
    '    </Stack>',
    '  );',
    '}',
    '',
  ].join('\n');
}

/** The span of the element written exactly as `element` in `text`. */
function spanOf(text: string, element: string): Span {
  const start = text.indexOf(element);
  assert.ok(start >= 0, `no ${element} in the text`);
  return { start, end: start + element.length };
}

const rule = (name: string, body: string): string => `.${name} {\n  ${body}\n}`;
const scss = (...rules: string[]): string => `${rules.join('\n\n')}\n`;

const PRICING_RULE = rule('pricing', 'display: grid;');
const TAG_RULE = rule('tag', 'color: var(--kit-color-accent);');
const FAQ_RULE = rule('faq', 'display: grid;');
const BADGE = '<Badge className="tag">New</Badge>';
const TARGET = section('Faq', ['<Text>Questions</Text>']);
const TARGET_AT = TARGET.indexOf('<Stack>');

/** `element` of `source` moved into another section. */
function move(
  source: string,
  element: string,
  sourceScss: string | null,
  targetScss: string | null,
) {
  return carryAcross({
    sourceText: source,
    sourceScss,
    targetScss,
    subtree: spanOf(source, element),
  });
}

// ---- Class rules ---------------------------------------------------------------------------------

test('a class rule the subtree writes moves to the end of the target SCSS', () => {
  const source = section('Pricing', [BADGE, '<Text>Plans</Text>']);
  assert.deepEqual(move(source, BADGE, scss(PRICING_RULE, TAG_RULE), scss(FAQ_RULE)), {
    targetScss: scss(FAQ_RULE, TAG_RULE),
    sourceScss: scss(PRICING_RULE),
  });
});

test('a rule the target already has, written alike, is not written twice', () => {
  const source = section('Pricing', [BADGE]);
  const same = '.tag {\n    color: var(--kit-color-accent);\n}';
  assert.deepEqual(move(source, BADGE, scss(PRICING_RULE, TAG_RULE), scss(FAQ_RULE, same)), {
    targetScss: scss(FAQ_RULE, same),
    sourceScss: scss(PRICING_RULE),
  });
});

test('another rule of the same name in the target is a class clash', () => {
  const source = section('Pricing', [BADGE]);
  const other = scss(FAQ_RULE, rule('tag', 'color: red;'));
  assert.deepEqual(move(source, BADGE, scss(PRICING_RULE, TAG_RULE), other), {
    refused: 'class-clash',
  });
});

test('the rule stays in the source while another element there still writes the class', () => {
  const source = section('Pricing', [BADGE, '<Text className="tag">Plans</Text>']);
  assert.deepEqual(move(source, BADGE, scss(PRICING_RULE, TAG_RULE), scss(FAQ_RULE)), {
    targetScss: scss(FAQ_RULE, TAG_RULE),
    sourceScss: scss(PRICING_RULE, TAG_RULE),
  });
});

test('the rule stays in the source while another selector there names the class', () => {
  const source = section('Pricing', [BADGE]);
  const extending = scss(rule('pricing', '@extend .tag;'), TAG_RULE);
  assert.deepEqual(move(source, BADGE, extending, scss(FAQ_RULE)), {
    targetScss: scss(FAQ_RULE, TAG_RULE),
    sourceScss: extending,
  });
});

test('a class without a rule in the source carries nothing', () => {
  const loose = '<Badge className="loose">New</Badge>';
  const source = section('Pricing', [loose]);
  assert.deepEqual(move(source, loose, scss(PRICING_RULE), scss(FAQ_RULE)), {
    targetScss: scss(FAQ_RULE),
    sourceScss: scss(PRICING_RULE),
  });
});

test('the copied rule takes the line endings and the indent of the target', () => {
  const source = section('Pricing', [BADGE]);
  const target = '.faq {\r\n\tdisplay: grid;\r\n}\r\n';
  const result = move(source, BADGE, scss(PRICING_RULE, TAG_RULE), target);
  assert.deepEqual(result, {
    targetScss: `${target}\r\n.tag {\r\n\tcolor: var(--kit-color-accent);\r\n}\r\n`,
    sourceScss: scss(PRICING_RULE),
  });
});

test('a target without SCSS leaves the rule where it is: the stylesheet is one', () => {
  const source = section('Pricing', [BADGE]);
  assert.deepEqual(move(source, BADGE, scss(PRICING_RULE, TAG_RULE), null), {
    targetScss: null,
    sourceScss: scss(PRICING_RULE, TAG_RULE),
  });
});

test('a copy takes the rules of its classes and leaves the SCSS it came from alone', () => {
  const copied = carryCopy({
    source: BADGE,
    fromScss: scss(PRICING_RULE, TAG_RULE),
    targetScss: scss(FAQ_RULE),
  });
  assert.deepEqual(copied, { targetScss: scss(FAQ_RULE, TAG_RULE) });
});

// ---- What a subtree needs -----------------------------------------------------------------------

/** What `element` of `text` needs moved to `here` (`null`: into another file); not refused. */
function needsOf(
  text: string,
  element: string,
  here: number | null,
  path?: number[],
): Needs | null {
  const needs = moveNeeds({ text, subtree: spanOf(text, element), here, path, kitNames: KIT });
  if (needs !== null && 'refused' in needs) assert.fail(`refused: ${needs.refused}`);
  return needs;
}

test('in its own function body a subtree needs nothing; elsewhere its kit names follow it', () => {
  const reads = '<Text>{plan.name}</Text>';
  const source = section('Pricing', [BADGE, reads]);
  assert.equal(needsOf(source, reads, source.indexOf(BADGE)), null);
  const needs = needsOf(source, BADGE, null);
  assert.deepEqual(needs?.kit, ['Badge']);
  assert.deepEqual([needs?.imports, needs?.module, needs?.body, needs?.props], [[], [], [], null]);
});

test('into another function of its file a subtree takes the prop it reads, with its type', () => {
  const reads = '<Text>{plan.name}</Text>';
  const text = [
    "import { Stack, Text } from '@kit';",
    '',
    'export function Pricing({ plan }: { plan: { name: string } }) {',
    '  return (',
    '    <Stack>',
    `      ${reads}`,
    '    </Stack>',
    '  );',
    '}',
    '',
    'function Aside() {',
    '  return <Stack className="aside" />;',
    '}',
    '',
  ].join('\n');
  const needs = needsOf(text, reads, text.indexOf('<Stack className="aside" />'));
  assert.deepEqual(needs?.props, {
    kind: 'fields',
    entries: [{ name: 'plan', text: 'plan' }],
    type: '{ plan: { name: string } }',
  });
});

test("the item of a list's copy comes only into another file, with the copy's path", () => {
  const row = '<Text key={plan.name}>{plan.name}</Text>';
  const text = [
    "import { Stack, Text } from '@kit';",
    '',
    "const PLANS = [{ name: 'Starter' }, { name: 'Pro' }];",
    '',
    'export function Plans() {',
    '  return (',
    '    <Stack>',
    '      {PLANS.map((plan) => (',
    `        ${row}`,
    '      ))}',
    '      <Text>Pick one</Text>',
    '    </Stack>',
    '  );',
    '}',
    '',
  ].join('\n');
  const here = text.indexOf('<Text>Pick one</Text>');
  const subtree = spanOf(text, row);
  assert.deepEqual(moveNeeds({ text, subtree, here, path: [1], kitNames: KIT }), {
    refused: 'scope',
  });
  const needs = needsOf(text, row, null, [1]);
  assert.equal(needs?.mode, 'row');
  assert.deepEqual(
    needs?.body.map((piece) => piece.text),
    ["const plan = { name: 'Pro' };"],
  );
});

test('a pasted copy brings what it reads where its file writes it; a cut one what the module has', () => {
  const tone = '<Badge tone={TONE}>New</Badge>';
  const from = section('Pricing', [tone]).replace(
    'export function',
    "const TONE = 'good';\n\nexport function",
  );
  const module = (fromText: string, source: string): string[] | string => {
    const needs = copyNeeds({ fromText, source, path: undefined, kitNames: KIT });
    return 'refused' in needs ? needs.refused : needs.module.map((piece) => piece.text);
  };
  assert.deepEqual(module(from, tone), ["const TONE = 'good';"]);
  const cut = from.replace(`      ${tone}\n`, '');
  assert.deepEqual(module(cut, tone), ["const TONE = 'good';"]);
  // Read after the module, a cut copy finds no prop of the function it was cut from.
  assert.equal(module(cut, '<Text>{plan.name}</Text>'), 'scope');
});

// ---- Paste ---------------------------------------------------------------------------------------

test('a pasted element or fragment of kit components and literals passes', () => {
  const row = '<Stack direction="row"><Badge tone="good">Paid</Badge></Stack>';
  assert.equal(checkPaste(row, KIT), null);
  assert.equal(checkPaste('  <><Text>One</Text><Text>Two</Text></>\n', KIT), null);
});

test('pasted text that is not one element or one fragment is invalid', () => {
  assert.equal(checkPaste('<Text>One</Text><Text>Two</Text>', KIT), 'invalid');
  assert.equal(checkPaste('Plain words', KIT), 'invalid');
  assert.equal(checkPaste('<Text>open', KIT), 'invalid');
  assert.equal(checkPaste('', KIT), 'invalid');
});

test('a pasted subtree that reads a variable is refused, a dotted tag on one too', () => {
  assert.equal(checkPaste('<Text>{plan.name}</Text>', KIT), 'scope');
  assert.equal(checkPaste('<motion.div>Hi</motion.div>', KIT), 'scope');
});

test('a pasted component the kit does not have is unknown', () => {
  assert.equal(checkPaste('<Chart data={[1, 2]} />', KIT), 'unknown-component');
});

test('a copy pasted into the function body it came from may read that body', () => {
  const reads = '<Text>{plan.name}</Text>';
  const source = section('Pricing', [reads]);
  const here = { text: source, at: source.indexOf('<Stack>') };
  assert.equal(checkPaste(reads, KIT, here), null);
  assert.equal(checkPaste(reads, KIT, { text: TARGET, at: TARGET_AT }), 'scope');
});
