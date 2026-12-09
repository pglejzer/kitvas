// The ds check of kit components as the page renders them: names, props and values of the catalog.

import { elementPlace, type IdEntry } from '../code/ids.ts';
import type { SourceFile } from '../code/source-rules.ts';
import type { Message, RawFinding } from '../findings/finding.ts';

/** One kit component the draft rendered. Props that are not plain values are `null`. */
export type UsageRecord = {
  id: string;
  /** The kit's export name. */
  component: string;
  props: Record<string, string | number | boolean | null>;
  /** The props the element that carries the id takes: rest props, passed on to it. */
  rest?: string[] | undefined;
};

/** The part of a catalog entry these rules read. */
export type CatalogComponent = {
  name: string;
  /** The kit's category: `action`, `input`, `feedback`… */
  category: string;
  props: {
    name: string;
    type: string;
    values?: string[] | undefined;
    required?: boolean | undefined;
    /** The value the component uses when the prop is not passed. */
    default?: string | number | boolean | undefined;
    /** An enum that takes any other value of its kind too. */
    open?: boolean | undefined;
    responsive?: boolean | undefined;
  }[];
  styling: string[];
  /** The prop that names the element the component renders (`as`, `component`) and the boolean prop that hands drawing to the only child; the kit need not list them in `props` too. */
  polymorphic?: { prop?: string | undefined; child?: string | undefined } | undefined;
};

export type UsageInput = {
  usage: UsageRecord[];
  catalog: CatalogComponent[];
  /** The props every component whose `styling` holds `'styleProps'` takes. */
  styleProps?: readonly string[] | undefined;
  ids: IdEntry[];
  /** The draft's TSX files: an element's opening tag says which props it writes by name. */
  sources: SourceFile[];
  state: string;
  width: number;
};

/** Props any element may take without the catalog listing them. */
const OPEN_PROP = /^(?:aria-|data-)|^(?:id|role)$/;

/** The offset of a 1-based line and column. */
function offsetOf(text: string, line: number, column: number): number {
  let offset = 0;
  for (let n = 1; n < line; n += 1) offset = text.indexOf('\n', offset) + 1;
  return offset + column - 1;
}

/** The index just after the `{…}` or quoted string that starts at `from`. */
function skipValue(text: string, from: number): number {
  const open = text.charAt(from);
  if (open !== '{') {
    const close = text.indexOf(open, from + 1);
    return close < 0 ? text.length : close + 1;
  }
  let depth = 0;
  for (let i = from; i < text.length; i += 1) {
    const char = text.charAt(i);
    if (char === '"' || char === "'" || char === '`') i = skipValue(text, i) - 1;
    else if (char === '{') depth += 1;
    else if (char === '}' && --depth === 0) return i + 1;
  }
  return text.length;
}

/**
 * The props the opening tag at `offset` writes by name, or `null` when it also spreads an object:
 * the spread's props are not the draft's, so only the named ones are held to the catalog.
 */
function namedProps(text: string, offset: number): Set<string> | null {
  const names = new Set<string>();
  let spread = false;
  let i = offset + 1;
  while (i < text.length && text.charAt(i) !== '>') {
    const char = text.charAt(i);
    if (char === '{') {
      spread ||= /^\{\s*\.\.\./.test(text.slice(i, i + 12));
      i = skipValue(text, i);
    } else if (char === '"' || char === "'") i = skipValue(text, i);
    else {
      const name = /^[A-Za-z_][\w:-]*/.exec(text.slice(i, i + 80))?.[0];
      if (name !== undefined && /\s/.test(text.charAt(i - 1))) names.add(name);
      i += name?.length ?? 1;
    }
  }
  return spread ? names : null;
}

export function usageFindings({
  usage,
  catalog,
  styleProps = [],
  ids,
  sources,
  state,
  width,
}: UsageInput): RawFinding[] {
  const findings: RawFinding[] = [];
  for (const record of usage) {
    const place = elementPlace(ids, record.id);
    const text = sources.find((source) => source.file === place.file)?.text;
    const written =
      text === undefined ? null : namedProps(text, offsetOf(text, place.line, place.column));
    const report = (rule: string, message: Message, hint: Message): void => {
      findings.push({
        check: 'ds',
        rule,
        severity: 'fix',
        ...elementPlace(ids, record.id),
        element: record.id,
        message,
        hint,
        states: [state],
        widths: [width],
      });
    };

    // A part (`Menu.Item`): the catalog lists a component's parts by name only, so nothing holds its props.
    if (record.component.includes('.')) continue;
    const entry = catalog.find((candidate) => candidate.name === record.component);
    if (!entry) {
      report(
        'ds/not-in-catalog',
        { key: 'checkRule.notInCatalog', params: { name: record.component } },
        { key: 'checkHint.notInCatalog', params: {} },
      );
      continue;
    }

    const component = entry.name;
    const known = new Map(entry.props.map((prop) => [prop.name, prop]));
    for (const [name, value] of Object.entries(record.props)) {
      const prop = known.get(name);
      if (!prop) {
        if (entry.styling.includes(name) || OPEN_PROP.test(name)) continue;
        if (record.rest?.includes(name)) continue;
        if (entry.polymorphic?.prop === name || entry.polymorphic?.child === name) continue;
        if (entry.styling.includes('styleProps') && styleProps.includes(name)) continue;
        if (written !== null && !written.has(name)) continue;
        report(
          'ds/unknown-prop',
          { key: 'checkRule.unknownProp', params: { component, prop: name } },
          { key: 'checkHint.unknownProp', params: { component } },
        );
        continue;
      }
      const comparable = value !== null && typeof value !== 'boolean';
      if (
        prop.type === 'enum' &&
        !prop.open &&
        prop.values &&
        comparable &&
        !prop.values.includes(String(value))
      ) {
        report(
          'ds/bad-value',
          {
            key: 'checkRule.badValue',
            params: { component, prop: name, value: String(value), values: prop.values.join(', ') },
          },
          { key: 'checkHint.badValue', params: {} },
        );
      }
    }
    for (const prop of entry.props) {
      if (!prop.required || prop.name in record.props) continue;
      report(
        'ds/missing-prop',
        { key: 'checkRule.missingProp', params: { component, prop: prop.name } },
        { key: 'checkHint.missingProp', params: { component } },
      );
    }
  }
  return findings;
}

/**
 * A prop the catalog lacks that the kit's types accept is outside the catalog, not wrong: a review.
 * The types refuse it when a type message of the same file names it.
 */
export function acceptedByTypes(findings: RawFinding[]): RawFinding[] {
  const refusals = findings
    .filter((finding) => finding.rule.startsWith('types/'))
    .map((finding) => ({ file: finding.file, text: String(finding.message.params.text ?? '') }));
  return findings.map((finding) => {
    if (finding.rule !== 'ds/unknown-prop' || finding.severity !== 'fix') return finding;
    const prop = `'${String(finding.message.params.prop ?? '')}'`;
    if (refusals.some((one) => one.file === finding.file && one.text.includes(prop)))
      return finding;
    return {
      ...finding,
      severity: 'review',
      hint: { key: 'checkHint.unknownPropTyped', params: finding.hint.params },
    };
  });
}
