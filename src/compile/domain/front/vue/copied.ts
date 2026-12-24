// A piece of a `.vue` file's script as a types file takes it: its text without the code that runs,
// and the names it uses.

import { isRecord } from '../angular/literal.ts';
import { keyOf, type Node, type ObjectNode } from './sfc.ts';

/** `names`: every name the piece uses; `values`: those of them it uses as a value. */
export type Copied = { text: string; names: Set<string>; values: Set<string> };
type Edit = { start: number; end: number; text: string };

const startOf = (node: Node): number => node.leadingComments?.[0]?.start ?? node.start ?? 0;
const endOf = (node: Node): number => node.end ?? 0;

/** The nodes of TypeScript that hold code: under any other one stands a type. */
const HOLDS_CODE =
  /^TS(?:As|Satisfies|NonNull|Instantiation)Expression$|^TS(?:TypeAssertion$|ParameterProperty$|DeclareFunction$|Enum|Module)/;

const isNode = (value: unknown): value is Node => isRecord(value) && typeof value.type === 'string';

/** Whether a child of `node` only names a part of something: `size` in `box.size` and `{ size: 1 }`. */
function isLabel(node: Node, key: string): boolean {
  if (key === 'key' || key === 'property') return !('computed' in node && node.computed === true);
  if (key === 'right') return node.type === 'TSQualifiedName';
  if (key === 'id') return node.type === 'TSEnumMember';
  return key === 'label' || key === 'exported' || key.endsWith('Comments');
}

function childrenOf(node: Node): Node[] {
  const entries: [string, unknown][] = Object.entries(node);
  return entries.flatMap(([key, value]) => {
    if (isLabel(node, key)) return [];
    const children = [value].flat().filter(isNode);
    if (key !== 'params' && key !== 'parameters') return children;
    // The name of a parameter is the function's own.
    return children.flatMap((child) =>
      child.type === 'Identifier' ? (child.typeAnnotation ?? []) : child,
    );
  });
}

/** `validator` and a `default` a function makes: code of the component that says nothing of a type. */
function runs(member: Node): boolean {
  const name = keyOf(member);
  if (name !== 'validator' && name !== 'default') return false;
  return (
    member.type === 'ObjectMethod' ||
    (member.type === 'ObjectProperty' && /Function/.test(member.value.type))
  );
}

/** What takes the members that run out of an object, with their commas and comments. */
function cutsOf(object: ObjectNode): Edit[] {
  const { properties } = object;
  const last = properties.findLast((member) => !runs(member));
  const tail = last === undefined ? 0 : properties.indexOf(last) + 1;
  const cuts = properties.slice(0, tail).flatMap((member, at) => {
    const next = properties[at + 1];
    return next !== undefined && runs(member)
      ? [{ start: startOf(member), end: startOf(next), text: '' }]
      : [];
  });
  const end = properties.at(-1);
  if (tail === properties.length || end === undefined) return cuts;
  return last === undefined
    ? [{ start: (object.start ?? 0) + 1, end: endOf(object) - 1, text: '' }]
    : [...cuts, { start: endOf(last), end: endOf(end), text: '' }];
}

/** The text of `root`, a node of `text`; `rebased` gives a module's name as the new file writes it. */
export function copied(root: Node, text: string, rebased: (specifier: string) => string): Copied {
  const names = new Set<string>();
  const values = new Set<string>();
  const edits: Edit[] = [];
  const visit = (node: Node, inType: boolean): void => {
    const isType = inType || (node.type.startsWith('TS') && !HOLDS_CODE.test(node.type));
    if (node.type === 'Identifier') {
      names.add(node.name);
      if (!isType) values.add(node.name);
    }
    const module =
      node.type === 'TSImportType'
        ? node.argument
        : node.type === 'ExportNamedDeclaration'
          ? node.source
          : undefined;
    if (module) {
      const specifier = `'${rebased(module.value)}'`;
      edits.push({ start: module.start ?? 0, end: endOf(module), text: specifier });
    }
    if (node.type === 'ObjectExpression') {
      edits.push(...cutsOf(node));
      for (const member of node.properties) if (!runs(member)) visit(member, isType);
      return;
    }
    for (const child of childrenOf(node)) visit(child, isType);
  };
  visit(root, false);

  let out = '';
  let at = root.start ?? 0;
  for (const edit of edits.sort((a, b) => a.start - b.start)) {
    out += text.slice(at, edit.start) + edit.text;
    at = edit.end;
  }
  return { text: out + text.slice(at, endOf(root)), names, values };
}
