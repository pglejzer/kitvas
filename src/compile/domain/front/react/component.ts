// One component's description from its export's facts: props, inherited props, host, state pairs,
// polymorphism and styling. The example, its pieces and the parts are added by the caller.

import type { DescribedComponent, DescribedProp } from '../../described.ts';
import type { DocTag, ExportFacts, PropFacts, TypeFacts } from '../../type-facts.ts';
import { describeProp, isForm, isSlot, propType } from './props.ts';
import { inWords, summaryOf } from './words.ts';

export type Entry = {
  /** The kit name. */
  name: string;
  facts: ExportFacts;
  import: DescribedComponent['import'];
  parts: string[];
};

/**
 * TypeScript infers from the last signature, so does the description. JSX nests anything between
 * the tags, so a `children` whose type nothing declares (`any`, `unknown`) is a node.
 */
export const lastProps = (facts: ExportFacts): PropFacts[] =>
  (facts.signatures.at(-1) ?? []).map((p) =>
    p.name === 'children' && p.type.unknown
      ? {
          ...p,
          type: {
            ...p.type,
            unknown: false,
            node: true,
            element: false,
            elementType: false,
            kinds: [],
          },
        }
      : p,
  );

export const HOOK_NAME = /^use[A-Z]/;

/** A callable named as React names a hook. */
export const isHook = (facts: ExportFacts): boolean => facts.callable && HOOK_NAME.test(facts.name);

/** Its doc tags mark it deprecated. */
export const isDeprecated = (tags: DocTag[]): boolean =>
  tags.some((tag) => tag.name === 'deprecated');

const TAGS: [string, string][] = [
  ['ButtonHTMLAttributes', 'button'],
  ['AnchorHTMLAttributes', 'a'],
  ['ProgressHTMLAttributes', 'progress'],
];
const CONTROLS: [string, string][] = [
  ['InputHTMLAttributes', 'input'],
  ['SelectHTMLAttributes', 'select'],
  ['TextareaHTMLAttributes', 'textarea'],
];
const BUTTON_KEEP = ['onClick', 'disabled', 'type'];
const IMAGE_KEEP = ['src', 'alt'];
const FIELD_KEEP = ['name', 'autoComplete', 'inputMode', 'required', 'placeholder', 'disabled'];

export const cap = (text: string): string => text.slice(0, 1).toUpperCase() + text.slice(1);

/**
 * A prop `x` with its change handler (and `defaultX` when there is one) is a state pair. A Vue
 * component's handler is its event `update:x`, which stands before a plain `onChange`.
 */
function pairsOf(props: PropFacts[]): DescribedComponent['pairs'] {
  const names = new Set(props.map((p) => p.name));
  const pairs: DescribedComponent['pairs'] = [];
  for (const { name } of props) {
    const handlers = [
      `on${cap(name)}Change`,
      `onUpdate${cap(name)}`,
      ...(name === 'value' || name === 'checked' ? ['onChange'] : []),
    ];
    const onChange = handlers.find((handler) => names.has(handler));
    if (onChange === undefined) continue;
    const initial = `default${cap(name)}`;
    pairs.push(
      names.has(initial) ? { value: name, default: initial, onChange } : { value: name, onChange },
    );
  }
  return pairs;
}

const isPolymorphic = (p: PropFacts): boolean => p.type.elementType && p.type.generic;

/** Props a component always keeps: they are its content, its handle or its own styling. */
const NEVER_SHARED = ['children', 'ref', 'key', 'className', 'style'];

/**
 * The own props more than half of the components take, each with one declaration and one type
 * wherever it is taken, never the props of NEVER_SHARED or a polymorphic prop: their names, sorted.
 * A type's `named` and `family` key it within one reading only, so they are left out of the
 * comparison; its members count by their names and places, as the types of a style prop's members
 * are megabytes.
 */
export function sharedStyleProps(all: PropFacts[][]): string[] {
  if (all.length < 2) return [];
  const byPlace = (key: string, value: unknown): unknown =>
    key === 'members' ? (value as PropFacts[]).map((p) => [p.name, p.declaration]) : value;
  // One type's facts are one object wherever a prop of it is taken.
  const texts = new WeakMap<TypeFacts, string>();
  const textOf = (type: TypeFacts): string => {
    const text = texts.get(type) ?? JSON.stringify({ ...type, named: '', family: '' }, byPlace);
    texts.set(type, text);
    return text;
  };
  const seen = new Map<string, { same: string; count: number; equal: boolean }>();
  for (const props of all) {
    for (const p of props) {
      if (p.fromReact || NEVER_SHARED.includes(p.name) || isPolymorphic(p)) continue;
      const same = `${p.declaration} ${textOf(p.type)}`;
      const before = seen.get(p.name);
      seen.set(p.name, {
        same: before?.same ?? same,
        count: (before?.count ?? 0) + 1,
        equal: (before?.equal ?? true) && (before === undefined || before.same === same),
      });
    }
  }
  const names = [...seen].filter(([, s]) => s.equal && s.count * 2 > all.length).map(([n]) => n);
  return names.sort();
}

/** The first prop of any signature that takes an element type and is generic. */
function polymorphicProp(facts: ExportFacts): PropFacts | undefined {
  return facts.signatures.flat().find(isPolymorphic);
}

function polymorphicOf(facts: ExportFacts, props: PropFacts[]): DescribedComponent['polymorphic'] {
  const as = polymorphicProp(facts)?.name;
  const slot = props.find((p) => p.name === 'children')?.type;
  const flags = props
    .filter((p) => propType(p.type).type === 'boolean')
    .map((p) => p.name)
    .sort();
  const child = slot?.element && !slot.node ? flags[0] : undefined;
  if (as === undefined && child === undefined) return undefined;
  return { ...(as === undefined ? {} : { prop: as }), ...(child === undefined ? {} : { child }) };
}

export function describeComponent(entry: Entry, styleProps: string[]): DescribedComponent {
  const { facts } = entry;
  const props = lastProps(facts);
  const declared = new Set(props.filter((p) => p.fromReact).flatMap((p) => p.declaredBy));
  const pairs = pairsOf(props);
  const paired = new Set(
    pairs.flatMap((p) => [p.value, p.onChange, ...(p.default ? [p.default] : [])]),
  );
  const tags = TAGS.filter(([type]) => declared.has(type)).map(([, tag]) => tag);
  const controls = CONTROLS.filter(([type]) => declared.has(type)).map(([, tag]) => tag);
  const keeps = (name: string): boolean =>
    (declared.has('ButtonHTMLAttributes') && BUTTON_KEEP.includes(name)) ||
    (declared.has('ImgHTMLAttributes') && IMAGE_KEEP.includes(name)) ||
    (controls.length > 0 && FIELD_KEEP.includes(name));
  const isShared = (p: PropFacts): boolean => !p.fromReact && styleProps.includes(p.name);
  const takesShared = props.some(isShared);
  const shown = props.filter((p) => {
    // A prop a use must give is a kit prop whoever declares it, whatever its name.
    if (!p.optional) return true;
    if (p.name === 'className' || p.name === 'style' || isShared(p)) return false;
    return !p.fromReact || p.name === 'children' || paired.has(p.name) || keeps(p.name);
  });
  // What a prop of no declared type takes is never guessed: it is a union, and is named open.
  const typed = shown.filter((p) => !p.type.unknown || !p.optional);
  const joined = facts.signatures
    .slice(0, -1)
    .flat()
    .filter((p) => p === polymorphicProp(facts) && !props.some((q) => q.name === p.name))
    .map((p): DescribedProp => describeProp({ ...p, optional: true }));
  const slots = typed
    .filter(({ type }) => isSlot(type))
    .map((p) => p.name)
    .filter((name) => name !== 'children' && !isForm(name));
  const asButton = props.filter(
    (p) => p.fromReact && BUTTON_KEEP.includes(p.name) && !shown.includes(p),
  );
  const clicked = typed.find((p) => p.type.literals.includes('click'))?.name;
  const description = summaryOf(facts);
  const polymorphic = polymorphicOf(facts, props);
  const open: string[] = [];
  if (description === '') open.push('description');
  if (tags.length === 0 && controls.length === 0) open.push('category');
  open.push(...shown.filter((p) => p.type.unknown).map((p) => `props.${p.name}`));
  return {
    name: entry.name,
    import: entry.import,
    description: description === '' ? inWords(entry.name) : description,
    deprecated: isDeprecated(facts.tags),
    host: { tags, role: null },
    controls,
    props: [...shown.map(describeProp), ...joined],
    pairs,
    ...(polymorphic === undefined ? {} : { polymorphic }),
    parts: entry.parts,
    styling: [
      ...['className', 'style'].filter((name) => props.some((p) => p.name === name)),
      ...(takesShared ? ['styleProps'] : []),
    ],
    example: null,
    opening: null,
    alone: null,
    bare: null,
    full: null,
    fullOpening: null,
    last: [],
    ...(slots.length === 0 ? {} : { slots }),
    ...(asButton.length === 0 ? {} : { asButton: asButton.map(describeProp) }),
    ...(clicked === undefined ? {} : { clicked }),
    ...(facts.pushes.length === 0 ? {} : { pushes: facts.pushes }),
    ...(facts.base ? { base: true as const } : {}),
    open,
  };
}
