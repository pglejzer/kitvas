// A component as a wrapper once one of its variants was chosen: it opens as that variant does, or
// that whole variant holds another component.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { FUNCTION_END, inChain, insideEach } from './chains.ts';
import { elementsOf, heldIn, tagOf } from './elements.ts';
import { modelForms } from './models.ts';
import type { Holder, Round, Variant } from './trial.ts';
import { pushed, withFlags, withOwnFlags, withoutAttr } from './variants.ts';

/** Stands for what a holder holds while its code is cut around it. */
const HELD = '{held}';

/** `held` in the place of the first `code` in each chosen example of a component but `except` that writes it and does not import `c` already. */
export function replacing(
  round: Round,
  c: DescribedComponent,
  except: string,
  code: string,
  held: DescribedExample,
): Variant[] {
  const { kit, chosen } = round;
  return kit.flatMap((h) => {
    const drew = chosen.get(h.name);
    if (h.name === except || drew === undefined || !drew.example.code.includes(code)) return [];
    if (drew.example.imports.includes(c.name)) return [];
    const example = {
      ...drew.example,
      code: drew.example.code.replace(code, () => held.code),
      imports: [...new Set([...drew.example.imports, ...held.imports])],
    };
    return [{ example, chain: [...drew.chain, h.name] }];
  });
}

/** `variant` written as `example`, in the same chain: one that asks for the render still does. */
export const rewritten = ({ chain, renders }: Variant, example: DescribedExample): Variant => ({
  example,
  chain,
  ...(renders === true ? { renders } : {}),
});

/** `variant` with `child`, what its component holds, written as `next`, and `imports` added. */
export function withChild(
  variant: Variant,
  child: string,
  next: string,
  imports: string[],
): Variant {
  const { example } = variant;
  return rewritten(variant, {
    ...example,
    code: example.code.replace(child, () => next),
    imports: [...new Set([...example.imports, ...imports])],
  });
}

/**
 * `c` with the opening its chosen `example` has: with an item pushed, the rest of that code its
 * closing; by its models (`modelForms`); by its `full`; or with its flags on. One kept in another form opens as it is described.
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
  const model = modelForms(c, alone.code).findIndex((code) => example.code.includes(code));
  const opening = modelForms(c, c.opening)[model];
  if (opening !== undefined) return { ...c, opening };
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
 * `held` looks for. A holder with no `opening` holds nothing: none.
 */
export function inDrawn(
  { name, opening }: Pick<DescribedComponent, 'name' | 'opening'>,
  { example, chain }: Variant,
  held: DescribedExample,
): Variant[] {
  if (opening === null) return [];
  const written = tagOf(name, example.code);
  const tag = RENDERS.test(written) ? withoutAttr(name, written, 'render') : written;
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
