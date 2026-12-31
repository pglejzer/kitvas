// The rework rules: protected items kept in every version, the original's problems gone (C5).
// Pure: they read the facts of baseline visits and the findings of the original.

import type { Kept, RawFinding } from '../findings/finding.ts';
import { guidelineFor } from '../guidelines/index.ts';
import type { FactNode } from '../page/facts.ts';
import { ancestorsOf } from '../rules/geometry.ts';
import { ruleFinding, type VisitInput } from '../rules/types.ts';
import type { Problems, ProtectedItem } from './before.ts';
import { type InventoryItem, normalise, priceValue } from './inventory.ts';

export const PROTECTED_RULE = 'ux/protected';
export const BEFORE_PROBLEMS_RULE = 'ux/before-problems';
export const ACTION_NOW_LINK_RULE = 'ux/action-now-link';
export const NO_VIEWPORT_RULE = 'ui/no-viewport';

/** The ids of the rework rules, for the book guard. `ui/no-viewport` is reported only at capture. */
export const REWORK_RULE_IDS: readonly string[] = [
  PROTECTED_RULE,
  BEFORE_PROBLEMS_RULE,
  ACTION_NOW_LINK_RULE,
  NO_VIEWPORT_RULE,
];

const NUMBER_IN_TEXT = /\d[\d.,]*/g;

/** The numbers written in a text, as the values `priceValue` reads. */
function numbersIn(text: string): number[] {
  const values: number[] = [];
  for (const token of text.match(NUMBER_IN_TEXT) ?? []) {
    const value = priceValue(token);
    if (value !== null) values.push(value);
  }
  return values;
}

/**
 * `all`: every node, as `FactNode.parent` indexes them; `nodes`: those not hidden, and those inside
 * a details, which a person opens. `revealed`: the lines the page shows once an opener is used (a
 * link in a closed menu), as a person finds them there; only those that name a control are among
 * `actionNames`.
 */
type Haystack = {
  all: FactNode[];
  nodes: FactNode[];
  texts: string[];
  actionNames: string[];
  revealed: string[];
};

function haystack(visit: VisitInput): Haystack {
  const all = visit.facts.nodes;
  const folded = (index: number): boolean =>
    ancestorsOf(visit.facts, index).some((at) => all[at]?.tag === 'details');
  const nodes = all.filter((node, index) => !node.hidden || folded(index));
  const texts = nodes.flatMap((node) => (node.text ? [normalise(node.text.whole)] : []));
  const revealed = visit.facts.revealed.lines.map(normalise);
  const actionNames = [
    ...nodes.flatMap((node) => (node.action ? [normalise(node.action.name)] : [])),
    ...visit.facts.revealed.actions.map(normalise),
  ];
  return { all, nodes, texts, actionNames, revealed };
}

/** The names a drawn svg or img goes by: its own, and the name of the nearest action it stands in. */
function drawnNames(node: FactNode, all: FactNode[]): string[] {
  if (node.tag !== 'svg' && node.tag !== 'img') return [];
  const names = [node.image?.alt ?? '', node.svgName ?? ''];
  for (let at = node.parent; at >= 0; at = all[at]?.parent ?? -1) {
    const action = all[at]?.action;
    if (action) {
      names.push(action.name);
      break;
    }
  }
  return names.map(normalise);
}

const contains = (haystackText: string, needle: string): boolean =>
  needle !== '' && haystackText.includes(needle);

/** Every word of `needle` appears in `haystackText`, in order: "start free trial" is within "start your free trial". */
function wordsWithin(haystackText: string, needle: string): boolean {
  const words = needle.split(' ').filter((word) => word !== '');
  if (words.length === 0) return false;
  let at = 0;
  for (const word of haystackText.split(' ')) {
    if (word === words[at]) at += 1;
    if (at === words.length) return true;
  }
  return false;
}

function matches(item: Pick<ProtectedItem, 'kind' | 'find'>, hay: Haystack): boolean {
  const find = normalise(item.find);
  if (find === '') return true;
  const { nodes, actionNames } = hay;
  const texts = [...hay.texts, ...hay.revealed];
  switch (item.kind) {
    case 'text':
    case 'heading':
    case 'link':
      return (
        texts.some((text) => contains(text, find)) ||
        actionNames.some((name) => contains(name, find))
      );
    case 'action':
      // A one-word name stands for itself: it is not the protected sentence that holds the word.
      return actionNames.some(
        (name) =>
          name !== '' &&
          (name.includes(' ') ? wordsWithin(name, find) || wordsWithin(find, name) : name === find),
      );
    case 'field':
      return nodes.some(
        (node) =>
          node.field !== null &&
          (normalise(node.field.labelText) === find ||
            contains(normalise(node.field.labelText), find) ||
            normalise(node.field.name) === find),
      );
    case 'price': {
      const wanted = priceValue(item.find);
      if (wanted === null) return texts.some((text) => contains(text, find));
      return nodes.some((node) => (node.text ? numbersIn(node.text.whole) : []).includes(wanted));
    }
    case 'brand':
      return (
        texts.some((text) => contains(text, find)) ||
        nodes.some((node) => drawnNames(node, hay.all).some((name) => contains(name, find)))
      );
    case 'image':
      return nodes.some(
        (node) => node.image !== null && contains(normalise(node.image.alt ?? ''), find),
      );
  }
}

/** Whether an item is on the visit's page, as `ux/protected` judges it. */
export function onPage(visit: VisitInput): (item: Pick<ProtectedItem, 'kind' | 'find'>) => boolean {
  const hay = haystack(visit);
  return (item) => matches(item, hay);
}

/**
 * `ux/protected`: one page-level finding per protected item missing from a baseline visit, at the
 * widths the item names (every width when it names none).
 */
export function protectedFindings(items: ProtectedItem[], visits: VisitInput[]): RawFinding[] {
  const merged = new Map<string, RawFinding>();
  for (const visit of visits) {
    if (visit.stateKind !== 'baseline') continue;
    const present = onPage(visit);
    for (const item of items) {
      if (item.widths && !item.widths.includes(visit.seen.width)) continue;
      if (present(item)) continue;
      const finding = ruleFinding(visit, {
        rule: PROTECTED_RULE,
        severity: 'fix',
        node: null,
        message: { key: 'checkRule.uxProtected', params: { id: item.id, find: item.find } },
        hint: { key: 'checkHint.uxProtected', params: {} },
        kit: 'keep',
      });
      const seen = merged.get(item.id);
      if (!seen) {
        merged.set(item.id, finding);
        continue;
      }
      for (const state of finding.states) if (!seen.states.includes(state)) seen.states.push(state);
      for (const width of finding.widths) if (!seen.widths.includes(width)) seen.widths.push(width);
    }
  }
  return [...merged.values()];
}

/** An address that takes a person off the page. */
const LEADS_AWAY = /^(?!$|#|javascript:)/i;

/**
 * `ux/action-now-link`: a control that acts on the original and on a baseline visit is only a link
 * that leads away. A link of that name on the original, or a menu opener here, says nothing.
 */
export function actionNowLinkFindings(items: InventoryItem[], visits: VisitInput[]): RawFinding[] {
  const named = (kind: InventoryItem['kind']): string[] =>
    items.flatMap((item) => (item.kind === kind ? [normalise(item.text)] : []));
  const acted = new Set(named('action'));
  for (const name of ['', ...named('link')]) acted.delete(name);
  return visits.flatMap((visit) => {
    if (visit.stateKind !== 'baseline') return [];
    const shown = visit.facts.nodes.flatMap((node, index) =>
      node.action && !node.hidden ? [{ index, ...node.action }] : [],
    );
    const buttons = new Set(
      shown.flatMap((one) => (one.kind === 'button' ? [normalise(one.name)] : [])),
    );
    return shown.flatMap((one) => {
      const name = normalise(one.name);
      if (one.kind !== 'link' || one.menu || !acted.has(name) || buttons.has(name)) return [];
      if (one.href === null || !LEADS_AWAY.test(one.href)) return [];
      return [
        ruleFinding(visit, {
          rule: ACTION_NOW_LINK_RULE,
          severity: 'review',
          node: one.index,
          message: { key: 'checkRule.uxActionNowLink', params: { name: one.name } },
          hint: { key: 'checkHint.uxActionNowLink', params: {} },
          // The address is the draft's, whatever component draws the link.
          kit: 'keep',
        }),
      ];
    });
  });
}

/** How an item of the inventory is looked for on a page, by `onPage`. */
export function lookedFor({ kind, text }: InventoryItem): Pick<ProtectedItem, 'kind' | 'find'> {
  // A link is matched as an action, so a word in a sentence does not stand for it.
  return { kind: kind === 'link' ? 'action' : kind, find: text.trim() };
}

/**
 * How many of the original's headings and links the visits still show, each text once per kind;
 * null when a walk was cut short or there is nothing to count.
 */
export function reworkKept(items: InventoryItem[], visits: VisitInput[]): Kept | null {
  if (visits.some((visit) => visit.facts.truncated)) return null;
  const present = visits.map(onPage);
  const kept: Kept = { headings: { kept: 0, of: 0 }, links: { kept: 0, of: 0 }, missing: [] };
  const seen = new Set<string>();
  for (const item of items) {
    const { kind, text, held } = item;
    if (kind !== 'heading' && kind !== 'link') continue;
    const find = normalise(text);
    // Held at no width: the check cannot find it on the original either.
    if (find === '' || held?.length === 0 || seen.has(`${kind} ${find}`)) continue;
    seen.add(`${kind} ${find}`);
    const count = kind === 'heading' ? kept.headings : kept.links;
    count.of += 1;
    const wanted = lookedFor(item);
    if (present.some((shows) => shows(wanted))) count.kept += 1;
    else kept.missing.push({ kind, text: text.trim() });
  }
  return seen.size === 0 ? null : kept;
}

/** Whether a rule counts in the score: a rule about composition is taste, not broken output. */
const isCounted = (rule: string): boolean => guidelineFor(rule)?.composition !== true;

/** The original's rules that count, with how often each fired. */
function countedRules(before: Problems): [string, number][] {
  return Object.entries(before.counts).filter(([rule]) => isCounted(rule));
}

/** How many problems of the original the score counts; the number a person is shown. */
export function countedProblems(before: Problems): number {
  return countedRules(before).reduce((sum, [, was]) => sum + was, 0);
}

function countByRule(findings: RawFinding[]): Map<string, number> {
  const found = new Map<string, number>();
  for (const finding of findings) found.set(finding.rule, (found.get(finding.rule) ?? 0) + 1);
  return found;
}

/** `ux/before-problems`: one finding per rule that fires as often or more than on the original. */
export function beforeProblemFindings(before: Problems, after: RawFinding[]): RawFinding[] {
  const counts = countByRule(after);
  const found: RawFinding[] = [];
  for (const [rule, was] of countedRules(before).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const now = counts.get(rule) ?? 0;
    if (was === 0 || now < was) continue;
    found.push({
      check: 'ux',
      rule: BEFORE_PROBLEMS_RULE,
      severity: 'review',
      file: null,
      line: 0,
      column: 0,
      element: null,
      message: { key: 'checkRule.uxBeforeProblems', params: { rule } },
      hint: { key: 'checkHint.uxBeforeProblems', params: { before: was, after: now } },
      states: [],
      widths: [],
    });
  }
  return found;
}

/** How many of the original's problems are gone and how many are left. */
export function reworkScore(
  before: Problems,
  after: RawFinding[],
): { fixed: number; left: number } {
  const counts = countByRule(after);
  let fixed = 0;
  let left = 0;
  for (const [rule, was] of countedRules(before)) {
    const now = counts.get(rule) ?? 0;
    fixed += Math.max(0, was - now);
    left += Math.min(was, now);
  }
  return { fixed, left };
}
