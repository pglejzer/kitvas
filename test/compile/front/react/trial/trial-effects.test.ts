// What a component that makes no element of its own is judged on, and the end round's variants for
// it: what it puts into the page, what its server markup does, what it listens to, the target it
// looks for, the text typed into its holder, what it changes in other examples, and a base class
// drawn through a subclass. Every name is invented; each rule is held by two shapes.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../../src/compile/domain/described.ts';
import { endRound } from '../../../../../src/compile/domain/front/react/trial/end-rounds.ts';
import { elementRound } from '../../../../../src/compile/domain/front/react/trial/late-rounds.ts';
import type {
  Drawing,
  Variant,
} from '../../../../../src/compile/domain/front/react/trial/trial.ts';
import { firstRound } from '../../../../../src/compile/domain/front/react/trial/trial.ts';
import {
  asBase,
  elementFor,
} from '../../../../../src/compile/domain/front/react/trial/variants.ts';
import {
  chosenExamples,
  lateUnmarked,
  openOf,
} from '../../../../../src/compile/domain/front/react/trial/verdicts.ts';
import {
  type Draw,
  drawing,
  drawn,
  ex,
  NO_MARKS,
  THREW,
  unit,
} from '../../../fixtures/react-trial.ts';

const NOTHING = new Set<string>();

/** A shown, clean page where no mark landed. */
const bare = (over: Partial<Drawing> = {}): Drawing =>
  drawing({ shown: true, clean: true, tags: NO_MARKS, ...over });

/** A page where React mounted `name` with the host elements `hosts`, none of them in layout, and it left `notes`. */
const mounted = (name: string, notes: string[], hosts: string[] = []): Drawing =>
  bare({
    hosts: { [name]: hosts },
    rendered: { [name]: '' },
    effects: notes.length === 0 ? {} : { [name]: notes },
  });

/** `start` drawn, then the end round on it, drawn too. */
function ended(kit: DescribedComponent[], start: Map<string, Variant[]>, draw: Draw) {
  const before = drawn(new Map(), start, draw);
  const round = endRound(kit, before, NOTHING);
  return { before, round, trial: drawn(before, round, draw) };
}

const aloneOf = (name: string) => unit(name).alone ?? ex('', []);

// Injects: it makes no element HTML renders, and makes a style or a script or changes the page
// outside its boxes.

test('a component that makes only a style or a script element, or makes none and changes the page, is drawn; one that also makes an element HTML renders, or makes and changes nothing, is open', () => {
  const kit = [
    unit('InkSheet'),
    unit('HeadInk'),
    unit('ModeFlag'),
    unit('PageClass'),
    unit('Keeper'),
    unit('IdleScript'),
    unit('Veil'),
    unit('Blank'),
  ];
  const trial = drawn(new Map(), firstRound(kit), (name) => {
    if (name === 'InkSheet') return mounted(name, ['rules:1'], ['style']);
    if (name === 'HeadInk') return mounted(name, ['head:style']);
    if (name === 'ModeFlag') return mounted(name, ['html@data-mode']);
    if (name === 'PageClass') return mounted(name, ['body@class'], ['template']);
    if (name === 'Keeper') return mounted(name, ['storage:mode']);
    // A hidden element of its own, kept mounted, beside the rule it inserts.
    if (name === 'Veil') return mounted(name, ['rules:2'], ['div', 'style']);
    // A script the browser never runs changes nothing: it is all the component draws.
    if (name === 'IdleScript') return mounted(name, [], ['script']);
    return mounted(name, ['rules:0']);
  });
  assert.deepEqual(openOf(kit, trial, NOTHING), ['Veil', 'Blank']);
  const chosen = chosenExamples(kit, trial, NOTHING);
  assert.equal(chosen.get('InkSheet')?.code, '<InkSheet>Ink sheet</InkSheet>');
  assert.equal(chosen.get('HeadInk')?.code, '<HeadInk>Head ink</HeadInk>');
});

test('a component that makes an element HTML renders in one mounted variant is not drawn by what it changes in another', () => {
  const kit = [unit('Flicker')];
  const first = drawn(new Map(), firstRound(kit), () => mounted('Flicker', ['rules:1'], ['style']));
  const trial = drawn(
    first,
    new Map([['Flicker', [{ example: ex('<Flicker />', ['Flicker']), chain: [] }]]]),
    () => mounted('Flicker', [], ['div']),
  );
  assert.deepEqual(openOf(kit, trial, NOTHING), ['Flicker']);
});

// Failed while it counted as one that only injects: the element it was given then left it open.
test('a component that shows the words it holds is written unmarked and given an element, whatever style its package puts in the page (Slip)', () => {
  const kit = [unit('Slip')];
  const slip = (made: string, hosts: string[] = []): Drawing =>
    bare({
      content: true,
      text: 'Slip',
      hosts: { Slip: hosts },
      rendered: { Slip: made },
      effects: { Slip: ['head:style'] },
    });
  const trial = drawn(new Map(), firstRound(kit), () => slip('#text'));
  assert.deepEqual(lateUnmarked(kit, trial, NOTHING), ['Slip']);
  const unmarked = new Set(['Slip']);
  const after = drawn(trial, elementRound(kit, trial, unmarked), (_name, { example }) =>
    example.code === '<Slip />' ? bare() : slip('button', ['button']),
  );
  assert.deepEqual(openOf(kit, after, unmarked), []);
  assert.equal(
    chosenExamples(kit, after, unmarked).get('Slip')?.code,
    '<Slip><button type="button">Slip</button></Slip>',
  );
});

// Server only: it renders its script in server markup alone, so the proof is that markup.

test('a component that makes and changes nothing is drawn once more by the server renderer, as its first clean variant; drawn when that markup changes the page', () => {
  const kit = [unit('ModeScript'), unit('SnapScript'), unit('IdleScript'), unit('Ghost')];
  const snapBare = ex('<SnapScript />', ['SnapScript']);
  const start = firstRound(kit);
  start.set('SnapScript', [
    { example: aloneOf('SnapScript'), chain: [] },
    { example: snapBare, chain: [] },
  ]);
  const draw: Draw = (name, variant) => {
    // React never mounts the ghost.
    if (name === 'Ghost') return bare();
    // Its script takes no children beside its text.
    if (name === 'SnapScript' && variant.example.code !== snapBare.code) return THREW;
    if (variant.server !== true || name === 'IdleScript') return mounted(name, []);
    return mounted(name, [name === 'ModeScript' ? 'html@data-mode' : 'window:snap']);
  };
  const { round, trial } = ended(kit, start, draw);
  // One React never mounted made no host element either: it is drawn so too.
  for (const name of ['ModeScript', 'IdleScript', 'Ghost']) {
    assert.deepEqual(round.get(name), [{ example: aloneOf(name), chain: [], server: true }]);
  }
  assert.deepEqual(round.get('SnapScript'), [{ example: snapBare, chain: [], server: true }]);
  assert.deepEqual(openOf(kit, trial, NOTHING), ['IdleScript', 'Ghost']);
  // The kept example says how it is drawn.
  const chosen = chosenExamples(kit, trial, NOTHING);
  assert.deepEqual(chosen.get('ModeScript'), { ...aloneOf('ModeScript'), server: true });
  assert.deepEqual(chosen.get('SnapScript'), { ...snapBare, server: true });
});

// Watches: it gave the page an observer or a listener, and the page fires it.

test('a component that only observes or listens is drawn again with its observers and listeners fired; drawn when one ran clean', () => {
  const kit = [unit('ChildWatch'), unit('KeyWatch'), unit('AttrWatch'), unit('Reader')];
  const notes: Record<string, string[]> = {
    ChildWatch: ['observes:mutation'],
    KeyWatch: ['listens:keydown'],
    // It watches attributes only: firing changes none, and it never runs.
    AttrWatch: ['observes:mutation'],
    Reader: [],
  };
  const fired: Record<string, string> = {
    ChildWatch: 'fired:mutation',
    KeyWatch: 'fired:keydown',
  };
  const draw: Draw = (name, variant) => {
    const ran = variant.act?.fire === true ? fired[name] : undefined;
    return mounted(name, [...(notes[name] ?? []), ...(ran === undefined ? [] : [ran])]);
  };
  const { round, trial } = ended(kit, firstRound(kit), draw);
  const fires = (name: string): Variant[] =>
    (round.get(name) ?? []).filter((one) => one.act !== undefined);
  for (const name of ['ChildWatch', 'KeyWatch', 'AttrWatch']) {
    assert.deepEqual(fires(name), [{ example: aloneOf(name), chain: [], act: { fire: true } }]);
  }
  assert.deepEqual(fires('Reader'), []);
  assert.deepEqual(openOf(kit, trial, NOTHING), ['AttrWatch', 'Reader']);
});

// Its target: a lookup in the document that matched nothing names the element it waits for.

test('a component that looked for an element the page lacks is drawn with that element before it: by an attribute, by an id; a selector with a combinator gives none', () => {
  const kit = [unit('TipFor'), unit('NoteFor'), unit('DeepFor')];
  const looked: Record<string, string> = {
    TipFor: '[data-tip="a"]',
    NoteFor: '#anchor',
    DeepFor: 'main > .slot',
  };
  const draw: Draw = (name, variant) => {
    if (!variant.example.code.includes('>Target<')) {
      return mounted(name, [`missed:${looked[name]}`]);
    }
    // The tip passes its mark on; the note draws an element with no mark.
    return name === 'TipFor'
      ? drawing({ shown: true, clean: true, tags: { TipFor: 'div' }, drawn: ['TipFor'] })
      : bare({ hosts: { NoteFor: ['div'] }, rendered: { NoteFor: 'div' } });
  };
  const { round, trial } = ended(kit, firstRound(kit), draw);
  for (const name of ['TipFor', 'NoteFor']) {
    const target = elementFor(looked[name] ?? '') ?? '';
    const code = (round.get(name) ?? [])
      .map((one) => one.example.code)
      .find((one) => one.includes(target));
    const own = aloneOf(name).code;
    assert.equal(code?.includes(own), true);
    assert.equal((code?.indexOf(target) ?? 0) < (code?.indexOf(own) ?? 0), true);
  }
  assert.equal(
    (round.get('DeepFor') ?? []).some((one) => one.example.code.includes('>Target<')),
    false,
  );
  const late = lateUnmarked(kit, trial, NOTHING);
  assert.deepEqual(late, ['NoteFor']);
  assert.deepEqual(openOf(kit, trial, new Set(late)), ['DeepFor']);
});

test('a component that draws only beside its target with its flag on is tried there without its flags, then with them', () => {
  const kit = [unit('KeyHint', { props: [{ name: 'visible', type: 'boolean' }] })];
  const target = '<span data-hint="a">Target</span>';
  const whole = `<>${target}<KeyHint visible>Key hint</KeyHint></>`;
  const draw: Draw = (name, variant) =>
    variant.example.code === whole
      ? drawing({ shown: true, clean: true, tags: { KeyHint: 'div' }, drawn: ['KeyHint'] })
      : mounted(name, ['missed:[data-hint="a"]']);
  const { round, trial } = ended(kit, firstRound(kit), draw);
  assert.deepEqual(
    (round.get('KeyHint') ?? [])
      .map((one) => one.example.code)
      .filter((code) => code.includes(target)),
    [`<>${target}<KeyHint>Key hint</KeyHint></>`, whole],
  );
  assert.equal(chosenExamples(kit, trial, NOTHING).get('KeyHint')?.code, whole);
});

// Its trigger typed: a part drawn only once the text of its holder's field holds a string.

const optionIn = (root: string, name: string, words: string): Variant => ({
  example: ex(`<${root}><${name}>${words}</${name}></${root}>`, [root, name]),
  chain: [root],
});

test('a part of a holder that shows a text field is drawn with the default of its string prop typed, or of its holder’s; drawn when the words between its tags show', () => {
  const kit = [
    unit('Mention'),
    unit('MentionOption', { props: [{ name: 'trigger', type: 'string', default: '#' }] }),
    unit('Tagger', { props: [{ name: 'prefix', type: 'union', default: '@' }] }),
    unit('TaggerOption'),
    unit('Plain'),
    unit('PlainOption', { props: [{ name: 'trigger', type: 'string', default: '#' }] }),
  ];
  const start = new Map<string, Variant[]>([
    ['MentionOption', [optionIn('Mention', 'MentionOption', 'Mention option')]],
    ['TaggerOption', [optionIn('Tagger', 'TaggerOption', 'Tagger option')]],
    ['PlainOption', [optionIn('Plain', 'PlainOption', 'Plain option')]],
  ]);
  /** The holder's page: its mark on `tag`, holding the elements `inner`, showing `text`. */
  const holder = (root: string, tag: string, inner: string[], text: string): Drawing =>
    drawing({
      shown: true,
      clean: true,
      tags: { [root]: tag },
      drawn: [root],
      rendered: { [root]: tag },
      hosts: { [root]: [tag, ...inner] },
      content: true,
      text,
    });
  const draw: Draw = (name, variant) => {
    // The mention is a `textarea` itself and never mounts its option.
    if (name === 'MentionOption') {
      return holder('Mention', 'textarea', [], variant.act?.type === '#' ? 'Mention option' : '');
    }
    // The tagger holds an `input`, and mounts its option with nothing in layout.
    if (name === 'TaggerOption') {
      const shown = holder('Tagger', 'div', ['input', 'span'], '');
      return variant.act?.type === '@'
        ? { ...shown, text: 'Tagger option' }
        : { ...shown, rendered: { Tagger: 'div', TaggerOption: '' } };
    }
    // No text field on the page.
    return holder('Plain', 'div', ['span'], '');
  };
  const { round, trial } = ended(kit, start, draw);
  const typed = (name: string): Variant[] =>
    (round.get(name) ?? []).filter((one) => one.act?.type !== undefined);
  assert.deepEqual(typed('MentionOption'), [
    {
      ...optionIn('Mention', 'MentionOption', 'Mention option'),
      act: { type: '#' },
      shows: 'Mention option',
    },
  ]);
  assert.deepEqual(typed('TaggerOption'), [
    {
      ...optionIn('Tagger', 'TaggerOption', 'Tagger option'),
      act: { type: '@' },
      shows: 'Tagger option',
    },
  ]);
  assert.deepEqual(typed('PlainOption'), []);
  const open = openOf(kit, trial, NOTHING);
  assert.equal(open.includes('MentionOption'), false);
  assert.equal(open.includes('TaggerOption'), false);
  assert.equal(open.includes('PlainOption'), true);
});

test('a mounted, empty part beside a text field, with no default to type, has its name typed there, in lower case: words the field echoes prove nothing', () => {
  const kit = [unit('Seek'), unit('SeekField'), unit('SeekList'), unit('SeekEcho')];
  const beside = (name: string, held: string): Variant => ({
    example: ex(`<Seek><SeekField />${held}</Seek>`, ['Seek', 'SeekField', name]),
    chain: ['Seek'],
  });
  const list = beside('SeekList', '<SeekList items={[1]} />');
  const echo = beside('SeekEcho', '<SeekEcho>Seek echo</SeekEcho>');
  const start = new Map<string, Variant[]>([
    // The first page holds no field.
    ['SeekList', [{ example: ex('<SeekList />', ['SeekList']), chain: [] }, list]],
    ['SeekEcho', [echo]],
  ]);
  const draw: Draw = (name, variant) => {
    const typed = variant.act?.type;
    if (name === 'SeekList' && typed === 'seek list') {
      return drawing({ shown: true, clean: true, tags: { SeekList: 'ul' } });
    }
    return bare({
      hosts: variant.chain.length === 0 ? {} : { Seek: ['div', 'input'], SeekField: ['input'] },
      rendered: { [name]: '' },
      text: typed ?? '',
    });
  };
  const { round, trial } = ended(kit, start, draw);
  const typed = (name: string): Variant[] =>
    (round.get(name) ?? []).filter((one) => one.act?.type !== undefined);
  assert.deepEqual(typed('SeekList'), [{ ...list, act: { type: 'seek list' }, shows: '' }]);
  assert.deepEqual(typed('SeekEcho'), [
    { ...echo, act: { type: 'seek echo' }, shows: 'Seek echo' },
  ]);
  const open = openOf(kit, trial, NOTHING);
  assert.equal(open.includes('SeekList'), false);
  assert.equal(open.includes('SeekEcho'), true);
  assert.deepEqual(lateUnmarked(kit, trial, NOTHING), []);
});

test('a variant that names the words it must show is drawn where they show as whole words, with no mark; not inside a longer word', () => {
  const kit = [unit('Toast'), unit('Alert')];
  const start = new Map<string, Variant[]>([
    ['Toast', [{ example: aloneOf('Toast'), chain: [], shows: 'Toast title' }]],
    ['Alert', [{ example: aloneOf('Alert'), chain: [], shows: 'Alert title' }]],
  ]);
  const trial = drawn(new Map(), start, (name) =>
    bare({ content: true, text: name === 'Toast' ? 'Now: Toast title.' : 'Alert titles' }),
  );
  assert.deepEqual(openOf(kit, trial, NOTHING), ['Alert']);
});

// Configures the others: it holds nothing and changes nothing itself, so it is judged on the
// examples that drew, written before each.

const config = (name: string, props: DescribedComponent['props']): DescribedComponent => {
  const alone = ex(`<${name} />`, [name]);
  return unit(name, { opening: null, example: alone, alone, bare: alone, props });
};

test('a component that holds nothing and changes nothing is written, with each enum value and with its flags, before the examples that drew; drawn when one of their pages differs from its own', () => {
  const kit = [
    config('ToneConfig', [{ name: 'mode', type: 'enum', values: ['light', 'dark'] }]),
    config('EdgeConfig', [{ name: 'sharp', type: 'boolean' }]),
    config('NullConfig', [{ name: 'dense', type: 'boolean' }]),
    unit('Badge'),
    unit('Chip'),
  ];
  const sample = (name: string): Drawing =>
    drawing({
      shown: true,
      clean: true,
      tags: { [name]: 'span' },
      drawn: [name],
      inner: { [name]: [] },
      content: true,
      text: name,
    });
  const draw: Draw = (name, variant) => {
    const { code } = variant.example;
    const drew = ['Badge', 'Chip'].find((one) => code.includes(`<${one}`));
    if (drew === undefined) return mounted(name, []);
    if (name === drew) return sample(drew);
    const under = { ...sample(drew), hosts: { [name]: [] }, rendered: { [name]: '' } };
    // A sibling prints the value the first sets; a sibling's element follows the second.
    if (code.includes('mode="dark"') && drew === 'Badge') return { ...under, text: 'Badge dark' };
    if (code.includes('<EdgeConfig sharp') && drew === 'Chip') {
      return { ...under, inner: { Chip: ['i'] } };
    }
    return under;
  };
  const { round, trial } = ended(kit, firstRound(kit), draw);
  const codes = (name: string, mark: string): string[] =>
    (round.get(name) ?? []).map((one) => one.example.code).filter((code) => code.includes(mark));
  assert.equal(codes('ToneConfig', 'mode=').length, 4);
  assert.equal(
    codes('ToneConfig', '<ToneConfig mode="dark" />').some((code) =>
      code.includes('<Badge>Badge</Badge>'),
    ),
    true,
  );
  assert.equal(codes('EdgeConfig', '<EdgeConfig sharp />').length, 2);
  // What drew costs no page.
  assert.equal(round.has('Badge'), false);
  assert.deepEqual(openOf(kit, trial, NOTHING), ['NullConfig']);
  const kept = chosenExamples(kit, trial, NOTHING).get('ToneConfig')?.code ?? '';
  assert.equal(kept.includes('mode="dark"') && kept.includes('<Badge>'), true);
});

test('a part of another component and a long list of values, such as colours, change no whole page: they are written before no other example', () => {
  const modes: DescribedComponent['props'] = [
    { name: 'mode', type: 'enum', values: ['light', 'dark'] },
  ];
  const colours = Array.from({ length: 11 }, (_, i) => `colour-${i}`);
  const kit = [
    unit('Board'),
    config('BoardTone', modes),
    config('PageTone', modes),
    config('PageInk', [{ name: 'mode', type: 'enum', values: colours }]),
  ];
  const draw: Draw = (name) =>
    name === 'Board' ? drawing({ shown: true, clean: true }) : mounted(name, []);
  const { round } = ended(kit, firstRound(kit), draw);
  const before = (name: string): string[] =>
    (round.get(name) ?? [])
      .map((one) => one.example.code)
      .filter((code) => code.startsWith(`<><${name} mode=`));
  assert.equal(before('PageTone').length, 2);
  assert.deepEqual(before('BoardTone'), []);
  assert.deepEqual(before('PageInk'), []);
});

// A base class: React draws only a subclass that has a `render`.

test('a class React cannot draw by itself is drawn through a subclass that renders its name in words; drawn when they show', () => {
  const base = unit('BaseShape', { base: true });
  const field = unit('BaseField', { base: true, example: null, alone: null, bare: null });
  const kit = [base, field, unit('Badge')];
  const draw: Draw = (name, variant) => {
    if (name === 'Badge') return drawing({ shown: true, clean: true });
    if (!variant.example.code.includes('class Drawn extends')) return THREW;
    // The second one's own code throws once it is made.
    return name === 'BaseShape' ? bare({ content: true, text: 'Base shape' }) : THREW;
  };
  const { round, trial } = ended(kit, firstRound(kit), draw);
  assert.deepEqual(round.get('BaseShape'), [
    { example: asBase(base), chain: [], shows: 'Base shape' },
  ]);
  assert.deepEqual(round.get('BaseField'), [
    { example: asBase(field), chain: [], shows: 'Base field' },
  ]);
  assert.equal(round.has('Badge'), false);
  assert.deepEqual(openOf(kit, trial, NOTHING), ['BaseField']);
  assert.equal(chosenExamples(kit, trial, NOTHING).get('BaseShape')?.code, asBase(base).code);
});
