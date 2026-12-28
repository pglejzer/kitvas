// What a subtree takes with it when it leaves its place (spec 4b, decisions 6 and 9; plan 14,
// task B4; plan 31): the SCSS rules of the classes it writes, and what the names it reads need
// where it lands (`../../domain/carry/`: their imports and declarations come along). Nothing here
// reads a file: the request pipeline hands in the texts and writes what comes back with the rest
// of the request, all or nothing.
//
// The sections' SCSS files end up in one stylesheet, so a top-level rule (and one joined as
// `&__part`) styles its class wherever the class is written. Carrying it keeps a section's styles
// in its own file (a section copied into another draft takes them along); it never changes the
// page's look by itself. That is also why such a rule that cannot be carried (a target without
// SCSS) simply stays where it is. A rule nested in another class's rule
// (`.stats { .stats__card { … } }`) styles its class only inside that class, which a thing on the
// board is not in: into a thing (plan 31) those rules come too, nested in the rule of a class
// written around the place it lands in, for the classes the subtree writes and the ones of the
// declarations the carry brings along.
// They are copied, never cut, and so are the top-level rules into a thing: one taken out of its
// place in the section's file could not come back to it, and Put back must give the section's
// SCSS back byte for byte.

import { type Needs, readNeeds } from '../../domain/carry/reads.ts';
import {
  elementSpan,
  freeIdentifiers,
  functionBodyOf,
  parentOf,
  wholeElement,
} from '../../domain/structure/subtree.ts';
import { listRules, readRule } from '../../domain/style/apply-scss.ts';
import {
  eolAt,
  eolBefore,
  type Statement,
  statements,
  withoutComments,
} from '../../domain/style/scss-reader.ts';
import { readRules } from '../../domain/style/scss-rules.ts';
import { slotBefore } from '../../domain/style/scss-write.ts';
import { newlineOf, withNewline } from '../../domain/tsx/format.ts';
import { usedKitComponents } from '../../domain/tsx/kit-imports.ts';
import { openingTags, readTag } from '../../domain/tsx/tsx-reader.ts';
import type { Refusal, RuleView, Span, TagView } from '../../domain/types.ts';

export type CarryInput = {
  /** The TSX the subtree leaves, as it is before the move. */
  sourceText: string;
  /** The source section's SCSS; `null` when it has none (a sketch). */
  sourceScss: string | null;
  targetScss: string | null;
  /** The moved element in `sourceText`: its `<` to the end of its closing tag. */
  subtree: Span;
  thing?: IntoThing | undefined;
};

/**
 * Into a thing (plan 31): the declarations the carry `brings` along, as written, and the classes
 * written `around` the place it lands in, the outermost first. The rules of the declarations'
 * classes come too, and so do the rules nested in the source's rules.
 */
export type IntoThing = { brings: readonly string[]; around: readonly string[] };

/** The new SCSS texts; each is the input itself when nothing changed there (`null` stays `null`). */
export type Carried = { targetScss: string | null; sourceScss: string | null };

// ---- The classes a TSX text writes ---------------------------------------------------------------

const splitClasses = (value: string): string[] => value.split(/\s+/).filter((name) => name !== '');

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The opening tags whose `<` lies inside `span`, in source order (JSX in props and `{…}` too). */
function tagsIn(text: string, span: Span): TagView[] {
  const tags: TagView[] = [];
  for (const at of openingTags(text)) {
    if (at < span.start || at >= span.end) continue;
    const tag = readTag(text, at);
    if (typeof tag !== 'string') tags.push(tag);
  }
  return tags;
}

/** The classes the tags in `span` write in a string `className`, in source order, each once. */
function writtenClasses(text: string, span: Span): string[] {
  const found = new Set<string>();
  for (const tag of tagsIn(text, span)) {
    if (tag.className?.kind !== 'string') continue;
    for (const name of splitClasses(tag.className.value)) found.add(name);
  }
  return [...found];
}

/** The classes a carry takes the rules of: the subtree's, then those of what it brings along. */
function classesOf(text: string, span: Span, brought: readonly string[] = []): string[] {
  const more = brought.flatMap((piece) => writtenClasses(piece, { start: 0, end: piece.length }));
  return [...new Set([...writtenClasses(text, span), ...more])];
}

/** The classes the elements around the one at `at` write in a string `className`, the outermost first. */
export function classesAround(text: string, at: number): string[] {
  const found: string[] = [];
  for (let up = parentOf(text, at); up !== null; up = parentOf(text, up)) {
    const tag = readTag(text, up);
    if (typeof tag === 'string' || tag.className?.kind !== 'string') continue;
    found.unshift(...splitClasses(tag.className.value));
  }
  return found;
}

const QUOTED = /"([^"\n]*)"|'([^'\n]*)'|`([^`]*)`/g;

/**
 * Whether the TSX still writes `name` as a class: in a string `className`, or in a string inside a
 * `className={…}`. A `className` built from a variable may hold any class, so in a file that has
 * one, any mention of the name as a word keeps the rule: a rule left behind costs nothing, a rule
 * taken away unstyles an element.
 */
function stillWrites(text: string, name: string): boolean {
  let computed = false;
  for (const tag of tagsIn(text, { start: 0, end: text.length })) {
    const written = tag.className;
    if (written === null) continue;
    if (written.kind === 'string') {
      if (splitClasses(written.value).includes(name)) return true;
      continue;
    }
    const strings = [...written.source.matchAll(QUOTED)];
    const chunks = strings.map((match) => match[1] ?? match[2] ?? match[3] ?? '');
    if (chunks.some((chunk) => splitClasses(chunk).includes(name))) return true;
    const code = written.source.replace(QUOTED, '');
    if (written.source.includes('${') || /[A-Za-z_$]/.test(code)) computed = true;
  }
  return computed && new RegExp(`(?<![\\w-])${escapeRegExp(name)}(?![\\w-])`).test(text);
}

// ---- Rules ---------------------------------------------------------------------------------------

/** A rule as it reads, whatever its line endings and spacing: two rules alike style alike. */
const canonical = (rule: string): string =>
  rule
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();

/** The first indent a line of the SCSS has, as the unit a copied rule is written in. */
const indentOf = (scss: string): string | null => /^([ \t]+)\S/m.exec(scss)?.[1] ?? null;

/** Each line's leading `from` units written as `to` units; the rest of the indent stays. */
function retab(rule: string, from: string, to: string): string {
  if (from === to) return rule;
  return rule.replace(/^[ \t]+/gm, (lead) => {
    let depth = 0;
    while (lead.startsWith(from, depth * from.length)) depth += 1;
    return to.repeat(depth) + lead.slice(depth * from.length);
  });
}

/**
 * The rule at the end of the file after one blank line. The file keeps its ending, as a rule the
 * 4a editor creates does: a final line ending when it had one, none when it had none.
 */
function appendRule(scss: string, rule: string, eol: string): string {
  if (scss === '') return `${rule}${eol}`;
  const last = eolBefore(scss, scss.length);
  if (last === 0) return `${scss}${eol}${eol}${rule}`;
  const blankLine = eolBefore(scss, scss.length - last) > 0;
  return `${scss}${blankLine ? '' : eol}${rule}${eol}`;
}

/**
 * The text without the rule: its lines and one blank line beside it (the one before it, or the
 * one after it when the rule opens the file). A rule that ends the file without a line ending
 * takes the line ending, and the blank line, in front of it.
 */
function cutRule(scss: string, span: Span): string {
  let { start, end } = span;
  const after = eolAt(scss, end);
  const before = eolBefore(scss, start);
  if (after > 0) {
    end += after;
    if (before > 0 && eolBefore(scss, start - before) > 0) start -= before;
    else if (start === 0) end += eolAt(scss, end);
  } else if (end === scss.length && before > 0) {
    start -= before;
    start -= eolBefore(scss, start);
  }
  return scss.slice(0, start) + scss.slice(end);
}

/** The SCSS names `.name` outside its own rule: an `@extend`, a compound or a nested selector. */
function mentionedElsewhere(scss: string, rule: RuleView): boolean {
  const rest = scss.slice(0, rule.span.start) + scss.slice(rule.span.end);
  return new RegExp(`\\.${escapeRegExp(rule.className)}(?![\\w-])`).test(rest);
}

const CLASS_SELECTOR = /^\.(-?[A-Za-z_][A-Za-z0-9_-]*)$/;

/** Every thing's own page, by the mark `src/render/domain/mount.ts` writes on it; never the draft's. */
const ON_THING = '[data-thing]';

/** A rule of the source a carry takes: its class, its text, and whether it is a nested one. */
type Taken = { className: string; span: Span; nested: boolean };

/**
 * The rules of the classes `wanted` written right inside a top-level rule of one class, or of
 * `ON_THING`, whose selector is one of `inside`, each with one class as its selector
 * (`.stats { .stats__card { … } }`), in file order. A rule inside the rule of a wanted class comes
 * along in that rule's own text.
 */
function nestedRules(
  scss: string,
  wanted: ReadonlySet<string>,
  inside: (outer: string) => boolean,
): Taken[] {
  const found: Taken[] = [];
  const selector = ({ start, stop }: Statement): string =>
    withoutComments(scss, start, stop).trim();
  for (const outer of statements(scss, 0, scss.length)) {
    const name = selector(outer);
    if (outer.block === null || !(name === ON_THING || CLASS_SELECTOR.test(name))) continue;
    if (!inside(name)) continue;
    for (const inner of statements(scss, outer.block.open, outer.block.close)) {
      const className =
        inner.block === null ? undefined : CLASS_SELECTOR.exec(selector(inner))?.[1];
      if (className === undefined || !wanted.has(className)) continue;
      found.push({ className, span: { start: inner.start, end: inner.end }, nested: true });
    }
  }
  return found;
}

/** The target's rules of the class of `rule` already there: of its kind, a nested one `around`. */
function spansThere(
  scss: string,
  { className, nested }: Taken,
  around: readonly string[] = [],
): Span[] | 'ambiguous' {
  if (nested) {
    const inside = (outer: string): boolean =>
      outer === ON_THING || around.includes(outer.slice(1));
    return nestedRules(scss, new Set([className]), inside).map((rule) => rule.span);
  }
  const rule = readRule(scss, className);
  return rule === null ? [] : rule === 'ambiguous' ? rule : [rule.span];
}

/**
 * `rules` (each from its selector to its `}`) at the end of the body of the rule of the outermost
 * class of `around` that has one there (a thing's root rule, `thingScss`), each on lines of its
 * own after a blank line. When none can take them (no rule, a last declaration without its `;`, a
 * closing brace without a line of its own), in a new rule at the file's end: of the outermost
 * class or, where no class is written around, of `ON_THING`, as a class rule alone would count in
 * the draft too.
 */
function nestAround(
  scss: string,
  rules: readonly string[],
  around: readonly string[] = [],
  eol: string,
  unit: string,
): string {
  const lines = (lead: boolean): string =>
    rules.map((rule, at) => `${lead || at > 0 ? eol : ''}${unit}${rule}${eol}`).join('');
  const tops = readRules(scss).filter((rule) => rule.parent === null);
  for (const name of around) {
    const holder = tops.find((rule) => rule.view.className === name);
    if (holder === undefined || !holder.closed || holder.dangling) continue;
    const slot = slotBefore(scss, holder, holder.close);
    if (slot.lines) return scss.slice(0, slot.at) + lines(slot.lead) + scss.slice(slot.at);
  }
  const selector = around[0] === undefined ? ON_THING : `.${around[0]}`;
  return appendRule(scss, `${selector} {${eol}${lines(false)}}`, eol);
}

type Copied = { scss: string | null; carried: string[] } | { refused: Refusal };

/**
 * The source's rules of `classes`, added to the target in the order the source writes them: a
 * top-level one at its end and, into a thing (`around`: the classes around the place), one nested
 * in another class's rule (`nestedRules`) where it counts at that place (`nestAround`).
 * `carried`: the classes whose top-level rule the target has now, copied or already there alike.
 * A class with two rules on either side is `ambiguous`; another rule of the same name in the
 * target is a `class-clash`.
 */
function copyRules(
  classes: readonly string[],
  sourceScss: string | null,
  targetScss: string | null,
  around: readonly string[] | undefined,
): Copied {
  if (sourceScss === null || targetScss === null || classes.length === 0) {
    return { scss: targetScss, carried: [] };
  }
  const wanted = new Set(classes);
  const top = listRules(sourceScss)
    .filter((rule) => wanted.has(rule.className))
    .map((rule): Taken => ({ className: rule.className, span: rule.span, nested: false }));
  const own = (outer: string): boolean => wanted.has(outer.slice(1));
  const rules =
    around === undefined
      ? top
      : [...top, ...nestedRules(sourceScss, wanted, (outer) => !own(outer))];
  const eol = targetScss.includes('\n') ? newlineOf(targetScss) : newlineOf(sourceScss);
  const unit = indentOf(sourceScss) ?? '  ';
  const targetUnit = indentOf(targetScss) ?? unit;
  let scss = targetScss;
  const carried: string[] = [];
  const nested: string[] = [];
  const seen = new Set<string>();
  for (const rule of rules) {
    if (seen.has(rule.className)) return { refused: 'ambiguous' };
    seen.add(rule.className);
    const there = spansThere(scss, rule, around);
    if (there === 'ambiguous') return { refused: 'ambiguous' };
    const text = canonical(sourceScss.slice(rule.span.start, rule.span.end));
    if (there.some((span) => canonical(scss.slice(span.start, span.end)) !== text)) {
      return { refused: 'class-clash' };
    }
    const source = sourceScss.slice(rule.span.start, rule.span.end);
    const written = retab(withNewline(source, eol), unit, targetUnit);
    if (there.length === 0 && rule.nested) nested.push(written);
    else if (there.length === 0) scss = appendRule(scss, written, eol);
    if (!rule.nested) carried.push(rule.className);
  }
  if (nested.length > 0) scss = nestAround(scss, nested, around, eol, targetUnit);
  return { scss, carried };
}

/**
 * A move of `subtree` out of its section (decision 9): every class it writes in a string
 * `className` (into a thing, and every class of what the carry brings along) whose rule the
 * source SCSS has is copied to the target SCSS, unless the target has that rule already. Between
 * sections a top-level rule leaves the source when nothing left there writes the class and no
 * other selector of the source names it; into a thing every rule stays, so Put back writes none.
 */
export function carryAcross(input: CarryInput): Carried | { refused: Refusal } {
  const { sourceText, sourceScss, targetScss, subtree, thing } = input;
  const classes = classesOf(sourceText, subtree, thing?.brings);
  const copied = copyRules(classes, sourceScss, targetScss, thing?.around);
  if ('refused' in copied) return copied;
  if (thing !== undefined) return { targetScss: copied.scss, sourceScss };
  const left = sourceText.slice(0, subtree.start) + sourceText.slice(subtree.end);
  let source = sourceScss;
  for (const name of copied.carried) {
    if (source === null || stillWrites(left, name)) continue;
    const rule = readRule(source, name);
    if (rule === null || rule === 'ambiguous' || mentionedElsewhere(source, rule)) continue;
    source = cutRule(source, rule.span);
  }
  return { targetScss: copied.scss, sourceScss: source };
}

/**
 * A copy of `source` (a copied or cut subtree pasted, a duplicate) into another section or a
 * thing: the rules of its classes (and into a thing, of what it brings along: `CarryInput`'s
 * `thing`) come along from the SCSS of the file it was copied from (`insertElement`'s `from`),
 * and that SCSS stays as it is.
 */
export function carryCopy(input: {
  source: string;
  fromScss: string | null;
  targetScss: string | null;
  thing?: IntoThing | undefined;
}): { targetScss: string | null } | { refused: Refusal } {
  const { source, fromScss, targetScss, thing } = input;
  const classes = classesOf(source, { start: 0, end: source.length }, thing?.brings);
  const copied = copyRules(classes, fromScss, targetScss, thing?.around);
  return 'refused' in copied ? copied : { targetScss: copied.scss };
}

// ---- Scope ---------------------------------------------------------------------------------------

const sameSpan = (a: Span | null, b: Span | null): boolean =>
  a === null || b === null ? a === b : a.start === b.start && a.end === b.end;

/** The capitalised tag roots of the tags in `span`: `Card` for `<Card>` and `<Card.Header>`. */
function componentRoots(text: string, span: Span): Set<string> {
  const roots = new Set<string>();
  for (const tag of tagsIn(text, span)) {
    const root = tag.name.split(/[.:-]/)[0] ?? '';
    if (/^[A-Z]/.test(root)) roots.add(root);
  }
  return roots;
}

/**
 * Whether the subtree in `span` names only what exists anywhere (decision 6): kit components (the
 * kit import follows use, decision 8), HTML tags and literals. `kitInSource`: the kit components
 * the subtree's own file takes from the kit, so a local `Card` is not taken for the kit's.
 * `target`: the text it lands in, whose own binding of a kit name would take the tag over.
 */
function portable(
  text: string,
  span: Span,
  kitNames: ReadonlySet<string>,
  kitInSource: ReadonlySet<string>,
  target: string | null,
): Refusal | null {
  const roots = componentRoots(text, span);
  // A name read in an expression (`{plan.name}`, the `motion` of `<motion.div>`) is a variable of
  // the place it was written in.
  if (freeIdentifiers(text, span).some((name) => !roots.has(name))) return 'scope';
  for (const root of roots) {
    if (!kitNames.has(root) || !kitInSource.has(root)) return 'unknown-component';
  }
  if (target === null || roots.size === 0) return null;
  // The kit import's reader knows what the target binds itself: ask it about one use of each.
  const probe = `${target}\n;${[...roots].map((root) => `<${root} />;`).join('')}`;
  const free = usedKitComponents(probe, kitNames);
  return [...roots].every((root) => free.has(root)) ? null : 'scope';
}

/**
 * What the subtree `subtree` of `text` needs where it lands (decision 6, plan 31). `here`: the
 * anchor's `<` when it stays in its file, `null` for another file. In its own function body
 * (`functionBodyOf`) it needs nothing: `null`, as every name it reads is there. Anywhere else
 * what it reads comes along (`readNeeds`); only a move into another file passes the copy's `path`
 * of a `.map` around it.
 */
export function moveNeeds(input: {
  text: string;
  subtree: Span;
  here: number | null;
  path: readonly number[] | undefined;
  kitNames: ReadonlySet<string>;
  drawnWith: readonly string[];
}): Needs | { refused: Refusal } | null {
  const { text, subtree, here, kitNames, drawnWith } = input;
  const body = functionBodyOf(text, subtree.start);
  if (here !== null && sameSpan(body, functionBodyOf(text, here))) return null;
  const path = here === null ? input.path : undefined;
  return readNeeds({ text, span: subtree, path, kitNames, drawnWith });
}

/** Each place `element` is written whole in `text` as an element. */
function writtenAt(text: string, element: string): Span[] {
  const spans: Span[] = [];
  for (let at = text.indexOf(element); at >= 0; at = text.indexOf(element, at + 1)) {
    const span = elementSpan(text, at);
    if (span?.end === at + element.length) spans.push(span);
  }
  return spans;
}

/**
 * What a pasted copy (`insertElement`'s `source`) needs where it lands (plan 31), read where the
 * file it came from (`fromText`) writes it when it writes it once, with the copy's `path` there;
 * else (it was cut, or is written several times) as if it stood after that file's last statement,
 * outside every function, so only what the module holds can come along.
 */
export function copyNeeds(input: {
  fromText: string;
  source: string;
  path: readonly number[] | undefined;
  kitNames: ReadonlySet<string>;
  drawnWith: readonly string[];
}): Needs | { refused: Refusal } {
  const { fromText, source, path, kitNames, drawnWith } = input;
  const whole = wholeElement(source);
  if (whole === null) return { refused: 'invalid' };
  const element = source.slice(whole.start, whole.end);
  const [only, ...more] = writtenAt(fromText, element);
  if (only !== undefined && more.length === 0) {
    return readNeeds({ text: fromText, span: only, path, kitNames, drawnWith });
  }
  const text = `${fromText}\n;${element}`;
  const span = { start: text.length - element.length, end: text.length };
  return readNeeds({ text, span, path: undefined, kitNames, drawnWith });
}

/** The target holds the pasted element itself in the function body of `at`: a copy from there. */
function copiedHere(element: string, target: { text: string; at: number }): boolean {
  const body = functionBodyOf(target.text, target.at);
  return writtenAt(target.text, element).some((span) =>
    sameSpan(functionBodyOf(target.text, span.start), body),
  );
}

/**
 * Whether pasted JSX (`insertElement`'s `source`) may go in as it is (decision 6): it must read as
 * one element or one fragment (else `invalid`), and it names only kit components, HTML tags and
 * literals. With `target` (its text and the anchor's `<`), a copy of an element the same function
 * body still holds may read that body's names, and a kit name the target binds itself is refused.
 * A copy that names more brings it from its file (`copyNeeds`). Compiling the result is the
 * pipeline's own check.
 */
export function checkPaste(
  source: string,
  kitNames: ReadonlySet<string>,
  target?: { text: string; at: number },
): Refusal | null {
  const span = wholeElement(source);
  if (span === null) return 'invalid';
  if (target !== undefined && copiedHere(source.slice(span.start, span.end), target)) return null;
  return portable(source, span, kitNames, kitNames, target?.text ?? null);
}
