// Where the trial puts a component that no variant drew: wrappers with their flags on, a plural
// twin, a root's level, a table level no component draws, and the full example. Names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chosenExamples, openOf } from '../../../../src/compile/domain/front/react/trial.ts';
import {
  CLEAN,
  type Draw,
  drawing,
  EMPTY,
  ex,
  THREW,
  triedOf,
  unit,
  untilDone,
} from '../../fixtures/react-trial.ts';

const codesOf = (kit: ReturnType<typeof unit>[], draw: Draw, name: string): string[] =>
  triedOf(kit, draw, name).map((v) => v.example.code);

// R-A: the family's optional booleans are on in phase two's wrapper.

test('phase two wraps in the family with its optional booleans on (Hatch)', () => {
  const kit = [unit('Hatch', { props: [{ name: 'open', type: 'boolean' }] }), unit('HatchLid')];
  const draw: Draw = (name) => (name === 'Hatch' ? CLEAN : THREW);
  const found = triedOf(kit, draw, 'HatchLid').find(
    (v) => v.example.code === '<Hatch open><HatchLid>Hatch lid</HatchLid></Hatch>',
  );
  assert.deepEqual(found?.chain, ['Hatch']);
});

test('phase two writes a required boolean of the family once, only the optional ones are added (Gate)', () => {
  const kit = [
    unit('Gate', {
      props: [
        { name: 'shut', type: 'boolean' },
        { name: 'latch', type: 'boolean', required: true },
      ],
      opening: '<Gate latch={false}>',
    }),
    unit('GateBolt'),
  ];
  const draw: Draw = (name) => (name === 'Gate' ? CLEAN : THREW);
  const codes = codesOf(kit, draw, 'GateBolt');
  assert.ok(codes.includes('<Gate shut latch={false}><GateBolt>Gate bolt</GateBolt></Gate>'));
  assert.ok(codes.every((code) => code.split('latch').length <= 2));
});

// R-B: a part stands in the plural of its name, and a plural holds the part that drew.

test('a failing part is tried inside its plural twin (Rail in Rails)', () => {
  const kit = [unit('Rail'), unit('Rails')];
  const draw: Draw = (name) => (name === 'Rails' ? CLEAN : THREW);
  const found = triedOf(kit, draw, 'Rail').find(
    (v) => v.example.code === '<Rails><Rail>Rail</Rail></Rails>',
  );
  assert.deepEqual(found?.chain, ['Rails']);
});

test('a failing plural is tried around the singular that drew, and keeps it when it draws (Slots)', () => {
  const kit = [unit('Slot'), unit('Slots')];
  const code = '<Slots><Slot>Slot</Slot></Slots>';
  const draw: Draw = (name, variant) =>
    name === 'Slot' || variant.example.code === code ? CLEAN : THREW;
  assert.ok(codesOf(kit, draw, 'Slots').includes(code));
  assert.equal(chosenExamples(kit, untilDone(kit, draw), new Set()).get('Slots')?.code, code);
});

// R-C1: a <P>Root stands at its P's level.

test('a <P>Root stands in the chain of P, not inside P (RoadItemRoot)', () => {
  const kit = [unit('Road'), unit('RoadItem'), unit('RoadItemRoot')];
  const draw: Draw = (name) => (name === 'RoadItemRoot' ? THREW : CLEAN);
  const tried = triedOf(kit, draw, 'RoadItemRoot');
  const found = tried.find(
    (v) => v.example.code === '<Road><RoadItemRoot>Road item root</RoadItemRoot></Road>',
  );
  assert.deepEqual(found?.chain, ['Road']);
  assert.equal(
    tried.some((v) => v.chain.includes('RoadItem')),
    false,
  );
});

test('a <P>Root with no P keeps its own chain (FoldRoot, FoldItem)', () => {
  const kit = [unit('FoldRoot'), unit('FoldItem')];
  const draw: Draw = (name) => (name === 'FoldRoot' ? CLEAN : THREW);
  const found = triedOf(kit, draw, 'FoldItem').find(
    (v) => v.example.code === '<FoldRoot><FoldItem>Fold item</FoldItem></FoldRoot>',
  );
  assert.deepEqual(found?.chain, ['FoldRoot']);
});

// C5: a table level no component draws is the bare element.

// A chain with a bare level is a phase-two variant: it comes after phase one's last one (the
// optional strings), which today the HTML chain precedes.

test('a cell no row component holds stands in a bare table, tbody and tr, in phase two (Cell)', () => {
  const kit = [unit('Cell', { props: [{ name: 'label', type: 'string' }] })];
  const draw: Draw = () => drawing({ tags: { Cell: 'th' } });
  const tried = triedOf(kit, draw, 'Cell');
  const codes = tried.map((v) => v.example.code);
  const at = codes.indexOf('<table><tbody><tr><Cell>Cell</Cell></tr></tbody></table>');
  assert.ok(at >= 0);
  assert.deepEqual(tried[at]?.chain, []);
  assert.ok(at > codes.indexOf('<Cell label="label">Cell</Cell>'));
});

test('a bare level goes only where no component draws it: a row component stays, in phase two (Row)', () => {
  const kit = [unit('Cell', { props: [{ name: 'label', type: 'string' }] }), unit('Row')];
  const draw: Draw = (name) =>
    name === 'Row'
      ? drawing({ shown: true, clean: true, tags: { Row: 'tr' } })
      : drawing({ tags: { Cell: 'td' } });
  const tried = triedOf(kit, draw, 'Cell');
  const codes = tried.map((v) => v.example.code);
  const at = codes.indexOf('<table><tbody><Row><Cell>Cell</Cell></Row></tbody></table>');
  assert.ok(at >= 0);
  assert.deepEqual(tried[at]?.chain, ['Row']);
  assert.ok(at > codes.indexOf('<Cell label="label">Cell</Cell>'));
});

test('a part a chosen chain holds keeps that chain and gets no bare-level variant (GridCol)', () => {
  // GridColGroup's parent by name is GridCol, so its chosen chain holds GridCol; no component
  // draws a colgroup, so the old phase one gave GridCol a bare one and it drew first.
  const kit = [unit('Grid'), unit('GridCol'), unit('GridColGroup')];
  const draw: Draw = (name, variant) => {
    if (name === 'Grid') return drawing({ shown: true, clean: true, tags: { Grid: 'table' } });
    if (name === 'GridCol') {
      return variant.example.code.includes('<colgroup>')
        ? drawing({ shown: true, clean: true, tags: { GridCol: 'col' } })
        : drawing({ tags: { GridCol: 'col' } });
    }
    return variant.chain.includes('GridCol') ? CLEAN : THREW;
  };
  assert.ok(codesOf(kit, draw, 'GridCol').every((code) => !code.includes('<colgroup>')));
  const chosen = chosenExamples(kit, untilDone(kit, draw), new Set()).get('GridCol')?.code ?? '';
  assert.ok(chosen.includes('<GridColGroup>'));
  assert.ok(!chosen.includes('colgroup>'));
});

test('a part no chosen chain holds is given the bare level when nothing else draws (GridCol)', () => {
  const kit = [unit('Grid'), unit('GridCol')];
  const draw: Draw = (name, variant) => {
    if (name === 'Grid') return drawing({ shown: true, clean: true, tags: { Grid: 'table' } });
    return variant.example.code.includes('<colgroup>')
      ? drawing({ shown: true, clean: true, tags: { GridCol: 'col' } })
      : drawing({ tags: { GridCol: 'col' } });
  };
  const chosen = chosenExamples(kit, untilDone(kit, draw), new Set()).get('GridCol');
  assert.equal(chosen?.code, '<Grid><colgroup><GridCol>Grid col</GridCol></colgroup></Grid>');
});

// Strange A and B: the full example is the first last resort of phase two.

test('phase two tries the full example before the flags, alone (Glass)', () => {
  const full = ex('<Glass render={() => null}>Glass</Glass>', ['Glass']);
  const kit = [unit('Glass', { props: [{ name: 'open', type: 'boolean' }], full })];
  const codes = codesOf(kit, () => THREW, 'Glass');
  assert.ok(codes.includes(full.code));
  assert.ok(codes.indexOf(full.code) < codes.indexOf('<Glass open>Glass</Glass>'));
});

test('phase two tries the full example inside the name chain (PaneItem)', () => {
  const full = ex('<PaneItem render={() => null}>Pane item</PaneItem>', ['PaneItem']);
  const kit = [unit('Pane'), unit('PaneItem', { full })];
  const draw: Draw = (name) => (name === 'Pane' ? CLEAN : THREW);
  const found = triedOf(kit, draw, 'PaneItem').find(
    (v) => v.example.code === `<Pane>${full.code}</Pane>`,
  );
  assert.deepEqual(found?.chain, ['Pane']);
});

// A full example, as every variant, counts as drawn only when its component landed: its render
// props may draw nothing of it.

test('a full example whose component left no mark is not drawn: the next variants are tried (Glass)', () => {
  const full = ex('<Glass renderRoot={() => null}>Glass</Glass>', ['Glass']);
  const kit = [unit('Glass', { props: [{ name: 'open', type: 'boolean' }], full })];
  const draw: Draw = (_name, variant) => (variant.example.code === full.code ? EMPTY : THREW);
  const trial = untilDone(kit, draw);
  assert.ok(codesOf(kit, draw, 'Glass').includes('<Glass open>Glass</Glass>'));
  // Nothing else drew: the clean full example stays its example, and it is open.
  assert.equal(chosenExamples(kit, trial, new Set()).get('Glass')?.code, full.code);
  assert.deepEqual(openOf(kit, trial, new Set()), ['Glass']);
});

test('a full example inside the name chain with no mark of its component is not drawn (PaneItem)', () => {
  const full = ex('<PaneItem renderRoot={() => null}>Pane item</PaneItem>', ['PaneItem']);
  const kit = [unit('Pane'), unit('PaneItem', { full })];
  const draw: Draw = (name, variant) =>
    name === 'PaneItem' && variant.example.code === `<Pane>${full.code}</Pane>`
      ? drawing({ shown: true, clean: true, tags: { Pane: 'div' } })
      : name === 'Pane'
        ? CLEAN
        : THREW;
  const trial = untilDone(kit, draw);
  assert.equal(
    chosenExamples(kit, trial, new Set()).get('PaneItem')?.code,
    `<Pane>${full.code}</Pane>`,
  );
  assert.deepEqual(openOf(kit, trial, new Set()), ['PaneItem']);
});

test('a full example whose own mark landed is kept (Glass)', () => {
  const full = ex('<Glass renderRoot={() => null}>Glass</Glass>', ['Glass']);
  const kit = [unit('Glass', { props: [{ name: 'open', type: 'boolean' }], full })];
  const draw: Draw = (_name, variant) =>
    variant.example.code === full.code
      ? drawing({ shown: true, clean: true, tags: { Glass: 'div' } })
      : THREW;
  assert.equal(chosenExamples(kit, untilDone(kit, draw), new Set()).get('Glass')?.code, full.code);
});

test('a component that drew is given no full example (Glass)', () => {
  const full = ex('<Glass render={() => null}>Glass</Glass>', ['Glass']);
  const kit = [unit('Glass', { full })];
  assert.deepEqual(
    triedOf(kit, () => CLEAN, 'Glass'),
    [],
  );
});
