// A component as a wrapper once one of its variants was chosen: it opens as that variant does, or
// that whole variant holds another component.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { FUNCTION_END, inChain, insideEach } from './chains.ts';
import { elementsOf, heldIn, tagOf } from './elements.ts';
import type { Holder, Variant } from './trial.ts';
import { braceValue, pushed, withFlags, withOwnFlags } from './variants.ts';

/** Stands for what a holder holds while its code is cut around it. */
const HELD = '{held}';

/**
 * `c` with the opening its chosen `example` has: with an item pushed, the rest of that code its
 * closing; by its `full`; or with its flags on. One kept in another form opens as it is described.
 */
export function asChosen(c: DescribedComponent, example: DescribedExample | undefined): Holder {
  const { alone, full } = c;
  if (alone === null || c.opening === null || example === undefined) return c;
  const kept = (one: DescribedExample): boolean => example.code.includes(one.code);
  const push = c.pushes?.find((one) => kept(pushed(c, alone.code, one)));
  if (push !== undefined) {
    const around = inChain([c], { ...alone, code: HELD });
    const { code, imports } = pushed(c, around.code, push);
    const at = code.indexOf(HELD);
    return {
      ...c,
      alone: { ...alone, imports },
      opening: code.slice(0, at),
      closing: code.slice(at + HELD.length),
    };
  }
  if (full !== null && kept(full)) {
    return { ...c, alone: { ...alone, imports: full.imports }, opening: c.fullOpening };
  }
  return kept(withFlags(c, alone)) ? withOwnFlags(c) : c;
}

/**
 * `code` with `held` as the last child of its first element named `name`, one written `<X />`
 * opened for it: elements it holds stay, words alone give way, and so does what a render function
 * returns when that is no fragment.
 */
function inElement(name: string, code: string, held: string): string[] {
  const tag = tagOf(name, code);
  const inner = heldIn(name, code);
  const closed = tag.endsWith('/>');
  const opening = closed ? tag.replace(/\s*\/>$/, () => '>') : tag;
  const stays =
    inner.startsWith('{') && !inner.endsWith(FUNCTION_END)
      ? `{() => <>${FUNCTION_END}`
      : inner.includes('<')
        ? inner
        : '';
  const open = code.replace(
    closed ? tag : `${tag}${inner}</${name}>`,
    () => `${opening}${stays}</${name}>`,
  );
  return insideEach(open, new Set([name]), held).slice(0, 1);
}

/** ` render={…}` with a function, whose result stands in the place of what the element holds. */
const RENDERS = / render=\{\([^()]*\) =>/;

/**
 * `held` in the element of `name` in the variant `name` drew as, whole, so what one holder needs of
 * another stays: without a `render` function, which hides what the element holds; and, when that
 * element holds one plain host element, in that one too, as a holder may give its only child what
 * `held` looks for.
 */
export function inDrawn(
  name: string,
  { example, chain }: Variant,
  held: DescribedExample,
): Variant[] {
  const written = tagOf(name, example.code);
  let tag = written;
  if (RENDERS.test(written)) {
    const { from, to } = braceValue(written, 'render');
    tag = `${written.slice(0, from - ' render='.length)}${written.slice(to)}`;
  }
  const code = example.code.replace(written, () => tag);
  const inner = heldIn(name, code);
  const host = elementsOf(inner)[0] === inner ? /^<([a-z]\w*)/.exec(inner)?.[1] : undefined;
  const inHost = host === undefined ? [] : inElement(host, inner, held.code);
  return [
    ...inElement(name, code, held.code),
    ...inHost.map((one) => code.replace(`${tag}${inner}`, () => `${tag}${one}`)),
  ].map((one) => ({
    example: {
      ...example,
      code: one,
      imports: [...new Set([...example.imports, ...held.imports])],
    },
    chain: [...chain, name],
  }));
}
