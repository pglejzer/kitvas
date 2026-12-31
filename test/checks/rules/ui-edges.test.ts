import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UI_EDGES_RULES } from '../../../src/checks/domain/rules/ui-edges.ts';
import type {
  Box,
  FactNode,
  FixedBar,
  NodeStyle,
  RawFinding,
  StateRead,
} from '../../../src/checks/index.ts';
import { node, page, text, visit } from './facts.ts';

function run(id: string, nodes: FactNode[], fixed: FixedBar[] = [], width = 1280): RawFinding[] {
  const rule = UI_EDGES_RULES.find((entry) => entry.id === id);
  assert.ok(rule, id);
  return rule.run(visit(page(nodes, { viewport: [width, 800], fixed })));
}

/** A section of the page's root holding one paragraph whose text starts at `left`. */
function section(index: number, left: number, style: Partial<NodeStyle> = {}): FactNode[] {
  const own = index * 2;
  return [
    node({ tag: 'section', ks: `sections/S${index}:section`, box: [0, index * 300, 1280, 280] }),
    node({
      tag: 'p',
      parent: own,
      ks: `sections/S${index}:section/p`,
      box: [left, index * 300 + 20, 600, 60],
      style,
      text: {
        ...text('Some text of the section', 2, 20),
        range: [left, index * 300 + 20, 600, 60],
      },
    }),
  ];
}

test('section-edges: a section at 40 px among two at 32 px is reported with both edges', () => {
  const found = run('ui/section-edges', [...section(0, 40), ...section(1, 32), ...section(2, 32)]);
  assert.equal(found.length, 1);
  assert.equal(found[0]?.rule, 'ui/section-edges');
  assert.equal(found[0]?.severity, 'review');
  assert.equal(found[0]?.element, 'sections/S0:section');
  assert.deepEqual(found[0]?.hint.params, { edge: 40, usual: 32 });
});

/** A third section whose paragraph, at 56 px, sits on a filled box spanning `box`. */
function onPanel(box: [number, number, number, number]): FactNode[] {
  return [
    node({ tag: 'section', ks: 'sections/S2:section', box: [0, 600, 1280, 280] }),
    node({
      tag: 'div',
      parent: 4,
      ks: 'sections/S2:section/div',
      box,
      style: { background: '#f4f5f7ff', ground: '#f4f5f7ff' },
    }),
    node({
      tag: 'p',
      parent: 5,
      ks: 'sections/S2:section/div/p',
      box: [56, 640, 600, 60],
      text: { ...text('Some text of the section', 2, 20), range: [56, 640, 600, 60] },
    }),
  ];
}

test('section-edges: a section whose content sits on a filled panel starts at the panel', () => {
  const nodes = [...section(0, 32), ...section(1, 32), ...onPanel([32, 620, 1216, 240])];
  assert.deepEqual(run('ui/section-edges', nodes), []);
  // A band from edge to edge is the section's ground, not its edge: the text still counts.
  const band = [...section(0, 32), ...section(1, 32), ...onPanel([0, 620, 1280, 240])];
  assert.equal(run('ui/section-edges', band).length, 1);
});

test('section-edges: sections that all start at 32 px give nothing', () => {
  const nodes = [...section(0, 32), ...section(1, 32), ...section(2, 32)];
  assert.deepEqual(run('ui/section-edges', nodes), []);
});

test('section-edges: a centred hero among sections at 32 px gives nothing', () => {
  const hero = section(0, 300, { textAlign: 'center' });
  const nodes = [...hero, ...section(1, 32), ...section(2, 32)];
  assert.deepEqual(run('ui/section-edges', nodes), []);
});

test('section-edges: the offset is reported at a deep width as well', () => {
  const nodes = [...section(0, 120), ...section(1, 32), ...section(2, 32)];
  assert.equal(run('ui/section-edges', nodes, [], 1440).length, 1);
});

const bar = (node: number, top: number, height: number): FixedBar => ({
  node,
  edge: 'top',
  height,
  top,
});

test('sticky-gap: a bar at 76 under one 57 tall is reported with the 19 px', () => {
  const nodes = [
    node({ tag: 'header', ks: 'sections/Bars:header' }),
    node({ tag: 'div', ks: 'sections/Bars:div' }),
    node({ tag: 'p', box: [0, 200, 1280, 20], text: text('A row that scrolls under the bars') }),
  ];
  const found = run('ui/sticky-gap', nodes, [bar(0, 0, 57), bar(1, 76, 40)]);
  assert.equal(found.length, 1);
  assert.equal(found[0]?.rule, 'ui/sticky-gap');
  assert.equal(found[0]?.severity, 'review');
  assert.equal(found[0]?.element, 'sections/Bars:div');
  assert.deepEqual(found[0]?.hint.params, { gap: 19 });
});

test('sticky-gap: bars that meet, and one at the window top, give nothing', () => {
  const nodes = [node({ tag: 'header' }), node({ tag: 'div' })];
  assert.deepEqual(run('ui/sticky-gap', nodes, [bar(0, 0, 57), bar(1, 57, 40)]), []);
  assert.deepEqual(run('ui/sticky-gap', nodes, [bar(0, 0, 57)]), []);
});

test('sticky-gap: a floating button far under the top bar is no bar with a gap', () => {
  const nodes = [
    node({ tag: 'header', box: [0, 0, 1280, 57] }),
    node({ tag: 'button', box: [1200, 700, 56, 56] }),
  ];
  const fixed: FixedBar[] = [bar(0, 0, 57), { node: 1, edge: 'other', height: 56, top: 700 }];
  assert.deepEqual(run('ui/sticky-gap', nodes, fixed), []);
});

test('sticky-gap: a sticky side column that starts lower than the top bar is no bar with a gap', () => {
  const nodes = [
    node({ tag: 'header', box: [0, 0, 1280, 57] }),
    node({ tag: 'aside', box: [0, 89, 240, 600] }),
  ];
  const fixed: FixedBar[] = [bar(0, 0, 57), { node: 1, edge: 'other', height: 600, top: 89 }];
  assert.deepEqual(run('ui/sticky-gap', nodes, fixed), []);
});

test('sticky-gap: a wide toolbar 19 px under the top bar is reported when it is read as it is on a page', () => {
  const nodes = [
    node({ tag: 'header', box: [0, 0, 1280, 57] }),
    node({ tag: 'div', ks: 'sections/Bars:div', box: [240, 76, 800, 40] }),
    node({ tag: 'p', box: [240, 140, 800, 20], text: text('A row that scrolls under the bars') }),
  ];
  const fixed: FixedBar[] = [bar(0, 0, 57), { node: 1, edge: 'other', height: 40, top: 76 }];
  assert.deepEqual(
    run('ui/sticky-gap', nodes, fixed).map((finding) => finding.hint.params),
    [{ gap: 19 }],
  );
});

test('sticky-gap: a short sticky column beside the content is no bar: nothing scrolls through its gap', () => {
  // A docs page: the top bar, then a grid of the article and an "On this page" column.
  const nodes = [
    node({ tag: 'header', box: [0, 0, 1280, 57] }),
    node({ tag: 'div', box: [0, 57, 1280, 2000] }),
    node({ tag: 'p', parent: 1, box: [320, 120, 640, 400], text: text('The article') }),
    node({ tag: 'aside', parent: 1, ks: 'sections/Docs:aside', box: [992, 76, 200, 40] }),
    node({ tag: 'footer', box: [0, 2057, 1280, 200], text: text('The footer') }),
  ];
  const fixed: FixedBar[] = [bar(0, 0, 57), { node: 3, edge: 'other', height: 40, top: 76 }];
  assert.deepEqual(run('ui/sticky-gap', nodes, fixed), []);
});

/** A full-width block of the page at `top` whose one paragraph starts at `left`. */
function block(
  parent: number,
  own: number,
  top: number,
  left: number,
  tag = 'section',
): FactNode[] {
  return [
    node({ tag, parent, ks: `sections/B${own}:${tag}`, box: [0, top, 1280, 200] }),
    node({
      tag: 'p',
      parent: own,
      box: [left, top + 20, 600, 60],
      text: { ...text('Some text of the block', 2, 20), range: [left, top + 20, 600, 60] },
    }),
  ];
}

test('section-edges: a top bar and a footer that run to the window edge are not held to the column', () => {
  const nodes = [
    ...block(-1, 0, 0, 24, 'header'),
    ...block(-1, 2, 200, 120),
    ...block(-1, 4, 400, 120),
    ...block(-1, 6, 600, 120),
    ...block(-1, 8, 800, 24, 'footer'),
  ];
  assert.deepEqual(run('ui/section-edges', nodes, [], 1440), []);
});

test('section-edges: a side column and the content beside it are not sections to compare', () => {
  const column = (own: number, box: FactNode['box'], left: number): FactNode[] => [
    node({ tag: 'div', ks: `sections/C${own}:div`, box }),
    node({
      tag: 'p',
      parent: own,
      box: [left, box[1] + 20, 200, 60],
      text: { ...text('Some text of the column', 2, 20), range: [left, box[1] + 20, 200, 60] },
    }),
  ];
  const nodes = [
    ...column(0, [0, 0, 240, 800], 16),
    ...column(2, [240, 0, 520, 800], 272),
    ...column(4, [760, 0, 520, 800], 792),
    ...column(6, [0, 800, 240, 800], 16),
  ];
  assert.deepEqual(run('ui/section-edges', nodes), []);
});

test('section-edges: sections inside one wrapper of the page are compared like any others', () => {
  const nodes = [
    node({ tag: 'div', box: [0, 0, 1280, 600] }),
    ...block(0, 1, 0, 40),
    ...block(0, 3, 200, 32),
    ...block(0, 5, 400, 32),
  ];
  const found = run('ui/section-edges', nodes);
  assert.deepEqual(
    found.map((finding) => [finding.element, finding.hint.params]),
    [['sections/B1:section', { edge: 40, usual: 32 }]],
  );
});

// The light `line` and `canvas` of a kit: 225,228,232 on 228,230,234 (1.03 to 1).
const FAINT = { borderColor: '#e1e4e8ff', ground: '#e4e6eaff' };

test('faint-divider: a 1 px border that is nearly the colour of its ground is reported', () => {
  const rule = node({
    tag: 'div',
    ks: 'sections/Rail:div',
    box: [0, 0, 400, 20],
    style: { border: [0, 0, 1, 0], ...FAINT },
  });
  const found = run('ui/faint-divider', [rule]);
  assert.equal(found.length, 1);
  assert.equal(found[0]?.rule, 'ui/faint-divider');
  assert.equal(found[0]?.severity, 'review');
  assert.equal(found[0]?.element, 'sections/Rail:div');
});

test('faint-divider: a rule 1 px high painted in the faint colour is reported', () => {
  // A node's ground holds its own fill, so the rule is held to what is behind it: its parent.
  const canvas = node({ box: [0, 0, 400, 200], style: { ground: '#e4e6eaff' } });
  const hr = node({
    tag: 'hr',
    parent: 0,
    ks: 'sections/Rail:hr',
    box: [0, 0, 400, 1],
    style: { background: '#e1e4e8ff', ground: '#e1e4e8ff' },
  });
  const found = run('ui/faint-divider', [canvas, hr]);
  assert.deepEqual(
    found.map((finding) => finding.element),
    ['sections/Rail:hr'],
  );
});

test('faint-divider: a filled button whose border has the colour of its fill is no divider', () => {
  const button = node({
    tag: 'button',
    box: [0, 0, 120, 36],
    style: {
      border: [1, 1, 1, 1],
      borderColor: '#2563ebff',
      background: '#2563ebff',
      ground: '#2563ebff',
    },
  });
  assert.deepEqual(run('ui/faint-divider', [button]), []);
});

test('faint-divider: the faint outline of a box on all four sides is no divider', () => {
  const card = node({ box: [0, 0, 400, 100], style: { border: [1, 1, 1, 1], ...FAINT } });
  assert.deepEqual(run('ui/faint-divider', [card]), []);
});

test('faint-divider: a quiet line that still reads on white gives nothing', () => {
  // 229,231,235 on white is 1.24 to 1: the line most systems draw between rows.
  const row = node({
    box: [0, 0, 400, 40],
    style: { border: [0, 0, 1, 0], borderColor: '#e5e7ebff', ground: '#ffffffff' },
  });
  assert.deepEqual(run('ui/faint-divider', [row]), []);
});

test('faint-divider: sixty rows with one faint line are one finding', () => {
  const rows = Array.from({ length: 60 }, (_, index) =>
    node({
      ks: `sections/List:li/${index}`,
      box: [0, index * 40, 400, 40],
      style: { border: [0, 0, 1, 0], ...FAINT },
    }),
  );
  const found = run('ui/faint-divider', rows);
  assert.deepEqual(
    found.map((finding) => finding.element),
    ['sections/List:li/0'],
  );
});

test('faint-divider: a line that reads on its ground gives nothing', () => {
  const strong = node({
    tag: 'div',
    box: [0, 0, 400, 20],
    style: { border: [0, 0, 1, 0], borderColor: '#767c88ff', ground: '#e4e6eaff' },
  });
  assert.deepEqual(run('ui/faint-divider', [strong]), []);
  const hr = node({
    tag: 'hr',
    box: [0, 0, 400, 1],
    style: { background: '#5a5f6bff', ground: '#ffffffff' },
  });
  assert.deepEqual(run('ui/faint-divider', [hr]), []);
});

/** A band 400 px high across the page, and a bordered frame at `top` of the given height. */
function bandAndFrame(
  band: Partial<NodeStyle>,
  top: number,
  height = 300,
  inside = false,
): FactNode[] {
  return [
    node({ tag: 'section', ks: 'sections/Hero:section', box: [0, 0, 1280, 400], style: band }),
    node({
      tag: 'div',
      parent: inside ? 0 : -1,
      ks: 'sections/Hero:div',
      box: [100, top, 600, height],
      ownKs: true,
      style: { border: [1, 1, 1, 1], borderColor: '#202020ff' },
    }),
  ];
}

test('frame-on-edge: a frame that starts where a layered band ends is reported', () => {
  const found = run('ui/frame-on-edge', bandAndFrame({ layer: true }, 400));
  assert.equal(found.length, 1);
  assert.equal(found[0]?.severity, 'review');
  assert.equal(found[0]?.element, 'sections/Hero:div');
  assert.deepEqual(found[0]?.hint.params, { gap: 0 });
});

test('frame-on-edge: stays silent in a loading state', () => {
  const rule = UI_EDGES_RULES.find((entry) => entry.id === 'ui/frame-on-edge');
  assert.ok(rule);
  const nodes = bandAndFrame({ layer: true }, 400);
  const loading = rule.run(visit(page(nodes, { viewport: [1280, 800] }), { stateKind: 'loading' }));
  assert.deepEqual(loading, []);
});

test('frame-on-edge: a band with its own fill is a ground too', () => {
  const filled = { background: '#f4f5f7ff', ground: '#f4f5f7ff' };
  assert.equal(run('ui/frame-on-edge', bandAndFrame(filled, 400)).length, 1);
});

test('frame-on-edge: a frame that crosses the band edge clearly gives nothing', () => {
  assert.deepEqual(run('ui/frame-on-edge', bandAndFrame({ layer: true }, 280)), []);
});

test('frame-on-edge: a frame well below the band gives nothing', () => {
  assert.deepEqual(run('ui/frame-on-edge', bandAndFrame({ layer: true }, 448)), []);
});

test('frame-on-edge: a frame well inside its band gives nothing', () => {
  const found = run('ui/frame-on-edge', bandAndFrame({ layer: true }, 32, 336, true));
  assert.deepEqual(found, []);
});

test('frame-on-edge: a band with the ground of its parent and no image or layer gives nothing', () => {
  assert.deepEqual(run('ui/frame-on-edge', bandAndFrame({}, 400)), []);
});

test('frame-on-edge: a section with no fill of its own on a grey page is no ground', () => {
  const page = { ground: '#f6f7f9ff' };
  assert.deepEqual(run('ui/frame-on-edge', bandAndFrame(page, 100, 300, true)), []);
});

test('frame-on-edge: a ground no wider than the frame gives nothing', () => {
  const nodes = [
    node({
      tag: 'div',
      ks: 'sections/Hero:div/wrap',
      box: [100, 0, 600, 400],
      style: { layer: true },
    }),
    node({
      tag: 'div',
      ks: 'sections/Hero:div',
      box: [100, 400, 600, 300],
      ownKs: true,
      style: { border: [1, 1, 1, 1], borderColor: '#202020ff' },
    }),
  ];
  assert.deepEqual(run('ui/frame-on-edge', nodes), []);
});

/** A pill inside a filled band, and a next band right under it with the fill given. */
function bandsAndPill(next: string): FactNode[] {
  const fill = (ground: string) => ({ background: ground, ground });
  return [
    node({
      tag: 'header',
      ks: 'sections/Top:header',
      box: [0, 0, 1280, 104],
      style: fill('#1d1f23ff'),
    }),
    node({
      tag: 'div',
      parent: 0,
      ks: 'sections/Top:header/div',
      box: [48, 48, 1184, 56],
      ownKs: true,
      style: { border: [1, 1, 1, 1], borderColor: '#202020ff', ...fill('#eef0f3ff') },
    }),
    node({
      tag: 'section',
      ks: 'sections/Intro:section',
      box: [0, 104, 1280, 400],
      style: fill(next),
    }),
  ];
}

test('frame-on-edge: a band that goes on in a next band of the same fill has no edge there', () => {
  assert.deepEqual(run('ui/frame-on-edge', bandsAndPill('#1d1f23ff')), []);
});

test('frame-on-edge: a next band of another fill keeps the edge', () => {
  assert.equal(run('ui/frame-on-edge', bandsAndPill('#0f1013ff')).length, 1);
});

test('frame-on-edge: a framed part inside the same element (a thumb in its track) gives nothing', () => {
  const nodes = [
    node({
      tag: 'fieldset',
      ks: 'sections/Hero:div/Switch',
      box: [48, 824, 378, 34],
      style: { background: '#282b31ff', ground: '#282b31ff' },
    }),
    node({
      tag: 'span',
      parent: 0,
      ks: 'sections/Hero:div/Switch',
      box: [51, 827, 64, 28],
      style: { border: [1, 1, 1, 1], borderColor: '#202020ff' },
    }),
  ];
  assert.deepEqual(run('ui/frame-on-edge', nodes), []);
});

test('frame-on-edge: the track of a choice is no ground for the mark of its chosen part', () => {
  const track = (role: string | null) => [
    node({
      tag: 'div',
      role,
      ks: 'sections/Hero:div/SegmentRoot',
      box: [48, 824, 378, 40],
      ownKs: true,
      style: { background: '#f4f4f5ff', ground: '#f4f4f5ff' },
    }),
    node({
      tag: 'div',
      parent: 0,
      ks: 'sections/Hero:div/SegmentRoot/SegmentMark',
      box: [48, 824, 90, 40],
      ownKs: true,
      style: { border: [1, 1, 1, 1], borderColor: '#202020ff' },
    }),
  ];
  assert.deepEqual(run('ui/frame-on-edge', track('radiogroup')), []);
  assert.deepEqual(run('ui/frame-on-edge', track('tablist')), []);
  assert.equal(run('ui/frame-on-edge', track(null)).length, 1);
});

test('frame-on-edge: a part inside a kit component is not held to a ground outside it', () => {
  const nodes = [
    node({
      tag: 'span',
      ks: 'sections/Hero:div/span',
      box: [-38, 495, 467, 430],
      style: { backgroundImage: true },
    }),
    node({
      tag: 'fieldset',
      ownKs: true,
      ks: 'sections/Hero:div/Switch',
      box: [40, 485, 240, 42],
      style: { background: '#282b31ff', ground: '#282b31ff' },
    }),
    node({
      tag: 'span',
      parent: 1,
      ks: 'sections/Hero:div/Switch',
      box: [43, 488, 69, 36],
      style: { border: [1, 1, 1, 1], borderColor: '#202020ff' },
    }),
  ];
  assert.deepEqual(run('ui/frame-on-edge', nodes), []);
});

/** A row `height` px high whose own scrollbar shows `over` px of content, holding two links. */
function scroller(over: number | null, height = 40, inside: FactNode[] = []): FactNode[] {
  const link = node({
    tag: 'a',
    parent: 0,
    action: {
      kind: 'link',
      name: 'Home',
      text: 'Home',
      href: '/',
      submit: false,
      disabled: false,
      menu: false,
      lines: 1,
    },
  });
  return [
    node({ tag: 'nav', ks: 'sections/Top:nav', box: [0, 0, 878, height], scrollbarOver: over }),
    link,
    link,
    ...inside,
  ];
}

test('browser-scrollbar: a row of links that scrolls with the scrollbar shown is reported once', () => {
  const found = run('ui/browser-scrollbar', scroller(120));
  assert.equal(found.length, 1);
  assert.equal(found[0]?.rule, 'ui/browser-scrollbar');
  assert.equal(found[0]?.severity, 'review');
  assert.equal(found[0]?.element, 'sections/Top:nav');
});

test('browser-scrollbar: a hidden scrollbar, a row that fits and a tall panel give nothing', () => {
  assert.deepEqual(run('ui/browser-scrollbar', scroller(null)), []);
  assert.deepEqual(run('ui/browser-scrollbar', scroller(1)), []);
  assert.deepEqual(run('ui/browser-scrollbar', scroller(120, 400)), []);
});

test('browser-scrollbar: a box with a table, and one with a single link, give nothing', () => {
  const table = node({ tag: 'table', parent: 0 });
  assert.deepEqual(run('ui/browser-scrollbar', scroller(120, 40, [table])), []);
  assert.deepEqual(run('ui/browser-scrollbar', scroller(120).slice(0, 2)), []);
});

test('faint-divider: a thick border is no divider', () => {
  const card = node({
    tag: 'div',
    box: [0, 0, 400, 100],
    style: { border: [4, 4, 4, 4], ...FAINT },
  });
  assert.deepEqual(run('ui/faint-divider', [card]), []);
});

const ROW_LINE = {
  border: [0, 0, 1, 0] as [number, number, number, number],
  borderColor: '#ccccccff',
};

/** A list 300 px wide at 40 px; a row holds a control, whose own box is `control`. */
function list(
  rows: number,
  control: Box,
  ks = (at: number) => `sections/L:ul/li${at}/a`,
): FactNode[] {
  return [
    node({ tag: 'ul', box: [40, 0, 300, rows * 40] }),
    ...Array.from({ length: rows }, (_, at) => [
      node({ tag: 'li', parent: 0, box: [40, at * 40, 300, 40], style: ROW_LINE }),
      node({
        tag: 'a',
        parent: 1 + at * 2,
        ks: ks(at),
        box: [control[0], at * 40 + control[1], control[2], control[3]],
      }),
    ]).flat(),
  ];
}

/** The control of row `at` under the pointer, its own box filled. */
function hovered(at: number, box: Box): StateRead {
  return {
    node: 2 + at * 2,
    state: 'hover',
    on: false,
    name: `Row ${at}`,
    texts: [],
    fill: { node: 2 + at * 2, box },
  };
}

function runHover(nodes: FactNode[], reads: StateRead[]): RawFinding[] {
  const rule = UI_EDGES_RULES.find((entry) => entry.id === 'ui/hover-past-lines');
  assert.ok(rule);
  return rule.run(visit(page(nodes, { viewport: [1280, 800], states: reads })));
}

test('hover-past-lines: a fill 16 px past the lines on both sides is reported', () => {
  const found = runHover(list(1, [24, 0, 332, 39]), [hovered(0, [24, 0, 332, 39])]);
  assert.equal(found.length, 1);
  assert.equal(found[0]?.rule, 'ui/hover-past-lines');
  assert.equal(found[0]?.severity, 'review');
  assert.equal(found[0]?.element, 'sections/L:ul/li0/a');
  assert.deepEqual(found[0]?.message, {
    key: 'checkRule.uiHoverPastLines',
    params: { name: 'Row 0' },
  });
  assert.deepEqual(found[0]?.hint.params, { over: 16 });
});

test('hover-past-lines: a fill as wide as the lines gives nothing', () => {
  assert.deepEqual(runHover(list(1, [40, 0, 300, 39]), [hovered(0, [40, 0, 300, 39])]), []);
});

test('hover-past-lines: a fill narrower than its line (a tab on a line) gives nothing', () => {
  assert.deepEqual(runHover(list(1, [100, 0, 100, 39]), [hovered(0, [100, 0, 100, 39])]), []);
});

test('hover-past-lines: lines inset in a list whose edge the fill meets give nothing', () => {
  const nodes = [
    node({ tag: 'ul', box: [40, 0, 300, 40] }),
    node({ tag: 'li', parent: 0, box: [56, 0, 268, 40], style: ROW_LINE }),
    node({ tag: 'a', parent: 0, box: [40, 0, 300, 39] }),
  ];
  assert.deepEqual(runHover(nodes, [hovered(0, [40, 0, 300, 39])]), []);
});

test('hover-past-lines: a card with a border on four sides near by is no line', () => {
  const nodes = list(1, [24, 0, 332, 39]);
  nodes[1] = node({ tag: 'li', parent: 0, box: [40, 0, 300, 40], style: { border: [1, 1, 1, 1] } });
  assert.deepEqual(runHover(nodes, [hovered(0, [24, 0, 332, 39])]), []);
});

test('hover-past-lines: the line of the filled row itself is no line', () => {
  const nodes = list(1, [24, 0, 332, 39]);
  const read: StateRead = {
    ...hovered(0, [24, 0, 332, 40]),
    fill: { node: 1, box: [24, 0, 332, 40] },
  };
  assert.deepEqual(runHover(nodes, [read]), []);
});

test('hover-past-lines: four rows of one mapped list are one finding', () => {
  const box: Box = [24, 0, 332, 39];
  const reads = [0, 1, 2, 3].map((at) => hovered(at, [24, at * 40, 332, 39]));
  const found = runHover(
    list(4, box, () => 'sections/L:ul/li/a'),
    reads,
  );
  assert.equal(found.length, 1);
});
