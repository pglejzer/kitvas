// Phase two's last samples: a wrapper kept by its full example, every number 0, wrappers sampled with
// their flags off, the colour sample, and the component's own flags where it showed. Every name is
// invented; each rule is held by two shapes.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../../../src/compile/domain/described.ts';
import { COLOR_SAMPLE } from '../../../../../../src/compile/domain/front/react/example.ts';
import { chosenExamples } from '../../../../../../src/compile/domain/front/react/trial/verdicts.ts';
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
} from '../../../../fixtures/react-trial.ts';

/** `name` draws only as `code`; the others draw at once. `code` is what it keeps. */
function keeps(kit: DescribedComponent[], name: string, code: string): void {
  const draw: Draw = (one, variant) =>
    one !== name || variant.example.code === code ? CLEAN : THREW;
  const chosen = chosenExamples(kit, untilDone(kit, draw), new Set());
  assert.equal(chosen.get(name)?.code, code);
}

// A wrapper that drew only by its full example wraps with what that example writes, imports too.

test('samples: a holder that drew only by its full example holds its part with the same attributes and their imports', () => {
  const shapes = [
    { attr: 'store={useStore({ defaultOpened: true })}', imports: ['Nest', 'useStore'] },
    { attr: 'rows={[{ id: "id" }]}', imports: ['Nest'] },
  ];
  for (const { attr, imports } of shapes) {
    const fullOpening = `<Nest ${attr}>`;
    const kit = [
      unit('Nest', { full: ex(`${fullOpening}Nest</Nest>`, imports), fullOpening }),
      unit('Leaf'),
    ];
    const draw: Draw = (name, variant) => {
      const full = variant.example.code.startsWith(fullOpening);
      if (name === 'Nest') {
        return full ? drawing({ shown: true, clean: true, provides: { Nest: [1] } }) : THREW;
      }
      return full ? CLEAN : drawing({ missing: [1] });
    };
    assert.deepEqual(
      chosenExamples(kit, untilDone(kit, draw), new Set()).get('Leaf'),
      ex(`${fullOpening}<Leaf>Leaf</Leaf></Nest>`, [...imports, 'Leaf']),
    );
  }
});

// Every number 0: a threshold at its floor.

test('samples: a component is tried with every number 0, the optional ones too', () => {
  const climb = ex('<Climb />', ['Climb']);
  keeps(
    [
      unit('Climb', {
        props: [{ name: 'height', type: 'number' }],
        opening: null,
        example: climb,
        alone: climb,
        bare: null,
      }),
    ],
    'Climb',
    '<Climb height={0} />',
  );
  const dial = ex('<Dial max={0}>Dial</Dial>', ['Dial']);
  keeps(
    [
      unit('Dial', {
        props: [
          { name: 'max', type: 'number', required: true },
          { name: 'step', type: 'number' },
        ],
        opening: '<Dial max={0}>',
        example: dial,
        alone: dial,
        bare: null,
      }),
    ],
    'Dial',
    '<Dial step={0} max={0}>Dial</Dial>',
  );
});

// The name chain with its wrappers' samples and their flags off: a flag may hide what they hold.

test('samples: the samples stand in a name chain whose wrappers have their samples and no flag', () => {
  const field = ex('<Pin length={0}>Pin</Pin>', ['Pin']);
  const slot = ex('<PinSlot index={0}>Pin slot</PinSlot>', ['PinSlot']);
  keeps(
    [
      unit('Pin', {
        props: [
          { name: 'length', type: 'number', required: true },
          { name: 'compact', type: 'boolean' },
        ],
        opening: '<Pin length={0}>',
        example: field,
        alone: field,
        bare: null,
      }),
      unit('PinSlot', {
        props: [{ name: 'index', type: 'number', required: true }],
        opening: '<PinSlot index={0}>',
        example: slot,
        alone: slot,
        bare: null,
      }),
    ],
    'PinSlot',
    '<Pin length={1}><PinSlot index={1}>Pin slot</PinSlot></Pin>',
  );
  keeps(
    [
      unit('Pager', {
        props: [
          { name: 'total', type: 'number' },
          { name: 'hideSingle', type: 'boolean' },
        ],
      }),
      unit('PagerItems'),
    ],
    'PagerItems',
    '<Pager total={1}><PagerItems>Pager items</PagerItems></Pager>',
  );
});

// Its optional numbers may belong to another shape of its props, and reach an element it draws.

test('samples: the numbers it requires are 1 with no optional number written, alone and in the name chain', () => {
  const pager = ex('<Pager page={0}>Pager</Pager>', ['Pager']);
  const pagerUnit = unit('Pager', {
    props: [
      { name: 'page', type: 'number', required: true },
      { name: 'step', type: 'number' },
    ],
    opening: '<Pager page={0}>',
    example: pager,
    alone: pager,
    bare: null,
  });
  keeps([pagerUnit], 'Pager', '<Pager page={1}>Pager</Pager>');
  const mark = ex('<DeckMark at={0} />', ['DeckMark']);
  keeps(
    [
      unit('Deck'),
      unit('DeckMark', {
        props: [
          { name: 'gap', type: 'number' },
          { name: 'at', type: 'number', required: true },
        ],
        opening: null,
        example: mark,
        alone: mark,
        bare: null,
      }),
    ],
    'DeckMark',
    '<Deck><DeckMark at={1} /></Deck>',
  );
});

// Words are no colour: the samples once more with the colour sample, the wrappers' too.

test('samples: a required string, and a state default that holds a string, get the colour sample, on a wrapper too', () => {
  const swatch = ex('<Swatch tone="tone" size={0}>Swatch</Swatch>', ['Swatch']);
  keeps(
    [
      unit('Swatch', {
        props: [
          { name: 'tone', type: 'string', required: true },
          { name: 'size', type: 'number', required: true },
        ],
        opening: '<Swatch tone="tone" size={0}>',
        example: swatch,
        alone: swatch,
        bare: null,
      }),
    ],
    'Swatch',
    `<Swatch tone="${COLOR_SAMPLE}" size={1}>Swatch</Swatch>`,
  );
  keeps(
    [
      unit('Hue', {
        props: [{ name: 'defaultValue', type: 'union' }],
        pairs: [{ value: 'value', default: 'defaultValue', onChange: 'onChange' }],
      }),
      unit('HueTrack'),
    ],
    'HueTrack',
    `<Hue defaultValue="${COLOR_SAMPLE}"><HueTrack>Hue track</HueTrack></Hue>`,
  );
});

// Its own flags in each chain it showed in: the name chain's flagged variant reaches no other chain.

test('samples: a component that showed nothing inside a sibling gets its own flags there, once in each chain', () => {
  const shapes = [
    { flags: ['loading'], held: '<DeckMore loading>Deck more</DeckMore>' },
    { flags: ['wide', 'shown'], held: '<DeckMore wide shown>Deck more</DeckMore>' },
  ];
  for (const { flags, held } of shapes) {
    const kit = [
      unit('Deck'),
      unit('DeckTop'),
      unit('DeckList'),
      unit('DeckMore', { props: flags.map((name) => ({ name, type: 'boolean' })) }),
    ];
    const inList = `<DeckList>${held}</DeckList>`;
    // It throws alone, and shows nothing in any chain without its flags.
    const drawnBy =
      (kept: string | null): Draw =>
      (name, variant) => {
        if (name !== 'DeckMore') return CLEAN;
        if (variant.chain.length === 0) return THREW;
        return kept !== null && variant.example.code.includes(kept) ? CLEAN : EMPTY;
      };
    const chains = triedOf(kit, drawnBy(null), 'DeckMore')
      .filter((variant) => variant.chain.length > 0 && variant.example.code.includes(held))
      .map((variant) => variant.chain.join());
    assert.equal(new Set(chains).size, chains.length, chains.join('\n'));
    assert.ok(
      chains.some((chain) => chain.endsWith('DeckTop')),
      chains.join('\n'),
    );
    const trial = untilDone(kit, drawnBy(inList));
    assert.ok(chosenExamples(kit, trial, new Set()).get('DeckMore')?.code.includes(inList));
  }
});
