// Which components of the package a class's code can make itself (`createComponent`, there or in the
// code it reaches: a service that opens a dialog, a base's outlet that makes what it is handed). The
// code reached is read by name: a function or a value once code names it, a class's constructor once
// code names the class, and a member of a class named so once code reads a member of that name. What
// it reaches makes a component when some of it calls the framework's maker; the components it makes
// are those it names as values, never one it only injects, queries for or tests an instance of.

import type { Found } from './found.ts';
import { STARTS } from './framework.ts';
import type { Declaration } from './module.ts';
import type { Member, Shaped } from './rewrite.ts';
import { ID, namesIn } from './script.ts';

const MAKES = /(?<![\p{ID_Continue}$])createComponent\s*\(/u;
const MEMBER = new RegExp(String.raw`\.\s*(#?${ID})`, 'gu');
/** A class the code asks for: what is injected, a query's, an instance's test. */
const ASKED = new RegExp(
  String.raw`\b(?:(?:inject|(?:content|view)Child(?:ren)?(?:\s*\.\s*required)?)\s*\(|instanceof\b)\s*${ID}`,
  'gu',
);

type Chain = { key: string; shaped: Shaped }[];
type Place = { key: string; name: string };

/** What a piece of code says: whether it makes a component, the members it reads, and what it names. */
type Piece = { makes: boolean; members: string[]; named: (Place & { asValue: boolean })[] };

/** What the reading asks of the carried modules (`carry.ts`), a module by its key. */
type Tools = {
  resolve: (key: string, name: string) => Found;
  declarationOf: (key: string, name: string) => Declaration | undefined;
  chainOf: (key: string, own: Declaration) => { chain: Chain };
  /** Whether a class is a component of the package a copy draws (true), a directive (false), or neither. */
  drawn: (key: string, name: string) => boolean | undefined;
};

/**
 * A reader of the components, each by its class's module and name, that the code of the class `name`
 * of the module `key` can make: of all its members, or only what its hooks reach (`byHooks`).
 */
export function makesIn({ resolve, declarationOf, chainOf, drawn }: Tools) {
  // Many classes reach the same code: each piece is read once.
  const pieces = new Map<Member | Declaration, Piece>();
  const pieceOf = (of: Member | Declaration, key: string, code: () => string): Piece => {
    const known = pieces.get(of);
    if (known !== undefined) return known;
    const text = code();
    const values = namesIn(text.replace(ASKED, () => ' '));
    const piece = {
      makes: MAKES.test(text),
      members: [...text.matchAll(MEMBER)].map(([, name = '']) => name),
      named: [...namesIn(text)].flatMap((name) => {
        const what = resolve(key, name);
        return what.kind === 'declared'
          ? [{ key: what.key, name: what.name, asValue: values.has(name) }]
          : [];
      }),
    };
    pieces.set(of, piece);
    return piece;
  };
  return (key: string, name: string, byHooks: boolean): Place[] => {
    const own = declarationOf(key, name);
    if (own?.kind !== 'class') return [];
    const found = new Map<string, Place>();
    const members = new Set<string>();
    const seen = new Set([`${key} ${name}`]);
    const classes: Chain = [];
    let makes = false;
    const visit = (piece: Piece): void => {
      makes ||= piece.makes;
      for (const one of piece.members) members.add(one);
      for (const { asValue, ...what } of piece.named) {
        const id = `${what.key} ${what.name}`;
        const part = drawn(what.key, what.name);
        if (part === true && asValue) found.set(id, what);
        if (part !== undefined || seen.has(id)) continue;
        seen.add(id);
        const declared = declarationOf(what.key, what.name);
        if (declared?.kind === 'class') enter(chainOf(what.key, declared).chain);
        else if (declared !== undefined) visit(pieceOf(declared, what.key, () => declared.code));
      }
    };
    const taken = new Set<Member>();
    /** Visits, once each, the members of `chain` `asked` takes, but the framework's declarations. */
    const read = (chain: Chain, asked: (name: string) => boolean): void => {
      for (const { key: at, shaped } of chain)
        for (const one of shaped.members) {
          if (taken.has(one) || (one.isStatic && one.name.startsWith('ɵ')) || !asked(one.name))
            continue;
          taken.add(one);
          visit(pieceOf(one, at, () => shaped.code.slice(one.span.start, one.span.end)));
        }
    };
    const enter = (chain: Chain): void => {
      classes.push(...chain);
      read(chain, (one) => one === 'constructor');
    };
    const { chain } = chainOf(key, own);
    classes.push(...chain);
    read(chain, (one) => !byHooks || STARTS.has(one));
    // Until no member read by now is left: reading one may read others.
    for (let before = -1; before !== taken.size; ) {
      before = taken.size;
      read([...classes], (one) => members.has(one));
    }
    found.delete(`${key} ${name}`);
    return makes ? [...found.values()] : [];
  };
}
