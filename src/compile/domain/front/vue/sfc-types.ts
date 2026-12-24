// The types file of a `.vue` file: what the component declares, as a module TypeScript reads. It
// holds the declarations its props, events and slots reach, and none of the code it runs.

import { type Constants, copied } from './copied.ts';
import {
  type Block,
  constantsOf,
  defaultExport,
  docOf,
  keyOf,
  keyText,
  type Macro,
  macrosOf,
  memberOf,
  modelOf,
  type Node,
  type ObjectNode,
  objectOf,
  type Sfc,
  type Statement,
} from './sfc.ts';

/** The options of a component that say what it takes. */
const DECLARES = ['name', 'extends', 'mixins', 'props', 'emits', 'slots'];

/** A prop with a default is one a use may leave out; a union keeps every branch. */
const DEFAULTED =
  'type KitvasDefaulted<P, K> = P extends unknown\n  ? Omit<P, K & keyof P> & Partial<Pick<P, K & keyof P>>\n  : never;';
/** Events are declared as calls or as a record of what each hands over. */
const EMIT = 'type KitvasEmit<E> = E extends (...args: never) => unknown ? E : EmitFn<E>;';

/** The names a statement of a script declares. */
function declaredBy(statement: Statement): string[] {
  const node = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
  if (node?.type === 'VariableDeclaration') {
    return node.declarations.flatMap(({ id }) => [...copied(id, '', String).names]);
  }
  return node && 'id' in node && node.id?.type === 'Identifier' ? [node.id.name] : [];
}

/** Every name the scripts of a file give its template: imports and declarations. */
export const givenBy = (sfc: Sfc): string[] =>
  sfc.blocks.flatMap(({ body }) =>
    body.flatMap((statement) =>
      statement.type === 'ImportDeclaration'
        ? statement.specifiers.map(({ local }) => local.name)
        : declaredBy(statement),
    ),
  );

/** What a file offers others as a type: `export type`, `export interface` and `export enum`. */
const isOffered = (statement: Statement): boolean =>
  statement.type === 'ExportNamedDeclaration' &&
  (statement.exportKind === 'type' || statement.declaration?.type === 'TSEnumDeclaration');

/** What the constant `name` of the module an import names is given. */
type ConstantOf = (specifier: string, name: string) => Node | undefined;

/** The constants of the file and those it imports by name; a module is read when one is asked for. */
function constantsIn(sfc: Sfc, constantOf: ConstantOf): Constants {
  const own = constantsOf(sfc.blocks);
  const imported = (name: string): Node | undefined => {
    for (const statement of sfc.blocks.flatMap(({ body }) => body)) {
      if (statement.type !== 'ImportDeclaration') continue;
      for (const one of statement.specifiers) {
        if (one.type !== 'ImportSpecifier' || one.local.name !== name) continue;
        const { imported: given } = one;
        return constantOf(
          statement.source.value,
          given.type === 'Identifier' ? given.name : given.value,
        );
      }
    }
    return undefined;
  };
  return { get: (name) => own.get(name) ?? imported(name) };
}

/**
 * The text of the types file of `path`, a file from the project's root. `rebased` gives a module's
 * name in an import of it as the types file writes it, and `shapes` the type of what a prop holds, by
 * the node of its runtime `type`.
 */
export function sfcTypes(
  path: string,
  sfc: Sfc,
  rebased: (specifier: string) => string,
  constantOf: ConstantOf,
  shapes: Map<Node, string>,
): string {
  const names = new Set<string>();
  const values = new Set<string>();
  const constants = constantsIn(sfc, constantOf);
  const copy = (node: Node, { text }: Block): string => {
    const piece = copied(node, text, rebased, constants, shapes);
    for (const name of piece.names) names.add(name);
    for (const name of piece.values) values.add(name);
    return piece.text;
  };
  const fields = (object: ObjectNode | undefined, block: Block, wanted: string[]): string[] =>
    (object?.properties ?? [])
      .filter((member) => wanted.includes(keyOf(member) ?? ''))
      .map((member) => copy(member, block));

  const component = componentOf(sfc, copy, fields);
  if (component.includes('defineComponent(')) {
    names.add('defineComponent');
    values.add('defineComponent');
  }
  if (component.includes(EMIT)) names.add('EmitFn');

  const declarations: Declaration[] = [
    ...typeParameters(sfc, copy),
    ...sfc.blocks.flatMap((block) =>
      block.body
        .filter((statement) => statement.type !== 'ImportDeclaration')
        .map((statement) => ({
          declares: declaredBy(statement),
          isOffered: isOffered(statement),
          write: () => {
            const doc = docOf(statement);
            return (doc === undefined ? '' : `/*${doc}*/\n`) + copy(statement, block);
          },
        })),
    ),
  ];
  const reached = new Map<Declaration, string>();
  const next = (): Declaration | undefined =>
    declarations.find(
      (one) => !reached.has(one) && (one.isOffered || one.declares.some((name) => names.has(name))),
    );
  for (let found = next(); found !== undefined; found = next()) reached.set(found, found.write());

  const parts = [
    importsOf(sfc, names, values, rebased).join('\n'),
    ...declarations.flatMap((one) => reached.get(one) ?? []),
    component,
  ];
  return `// The types of ${path}.\n${parts.filter((part) => part !== '').join('\n\n')}\n`;
}

type Copy = (node: Node, block: Block) => string;
type Fields = (object: ObjectNode | undefined, block: Block, wanted: string[]) => string[];
type Declaration = { declares: string[]; isOffered: boolean; write: () => string };

/**
 * Each type parameter of the component as a type of its own, what it extends: a type of the script
 * may name it, and what reads a component takes a parameter for its constraint.
 */
function typeParameters(sfc: Sfc, copy: Copy): Declaration[] {
  const { generic } = sfc;
  const [given] = generic?.body ?? [];
  if (generic === undefined || given?.type !== 'FunctionDeclaration') return [];
  if (given.typeParameters?.type !== 'TSTypeParameterDeclaration') return [];
  return given.typeParameters.params.map(({ name, constraint }) => ({
    declares: [name],
    isOffered: false,
    write: () => `type ${name} = ${constraint ? copy(constraint, generic) : 'unknown'};`,
  }));
}

/** The imports whose names are used, each a type's when nothing uses it as a value. */
function importsOf(
  sfc: Sfc,
  names: Set<string>,
  values: Set<string>,
  rebased: (specifier: string) => string,
): string[] {
  const taken = new Set<string>();
  const lines: string[] = [];
  for (const statement of sfc.blocks.flatMap(({ body }) => body)) {
    if (statement.type !== 'ImportDeclaration') continue;
    const used = statement.specifiers.filter(({ local }) => {
      const isUsed = names.has(local.name) && !taken.has(local.name);
      if (isUsed) taken.add(local.name);
      return isUsed;
    });
    if (used.length === 0) continue;
    const from = `from '${rebased(statement.source.value)}';`;
    const isType = (one: (typeof used)[number]): boolean =>
      statement.importKind === 'type' ||
      (one.type === 'ImportSpecifier' && one.importKind === 'type') ||
      !values.has(one.local.name);
    for (const one of used) {
      if (one.type === 'ImportSpecifier') continue;
      const local =
        one.type === 'ImportDefaultSpecifier' ? one.local.name : `* as ${one.local.name}`;
      lines.push(`import ${isType(one) ? 'type ' : ''}${local} ${from}`);
    }
    const named = used.filter((one) => one.type === 'ImportSpecifier');
    if (named.length === 0) continue;
    const allTypes = named.every(isType);
    const list = named.map((one) => {
      const { imported, local } = one;
      const name = imported.type === 'Identifier' ? imported.name : `'${imported.value}'`;
      const kind = !allTypes && isType(one) ? 'type ' : '';
      return kind + (name === local.name ? name : `${name} as ${local.name}`);
    });
    lines.push(`import ${allTypes ? 'type ' : ''}{ ${list.join(', ')} } ${from}`);
  }
  // What the types file itself writes, where no import of the scripts gives it.
  const lacks = (name: string): boolean => names.has(name) && !taken.has(name);
  if (lacks('EmitFn')) lines.unshift("import type { EmitFn } from 'vue';");
  if (lacks('PropType')) lines.unshift("import type { PropType } from 'vue';");
  if (lacks('defineComponent')) lines.unshift("import { defineComponent } from 'vue';");
  return lines;
}

const made = (fields: string[]): string =>
  fields.length === 0 ? 'defineComponent({})' : `defineComponent({\n  ${fields.join(',\n  ')},\n})`;

/** The declarations the component itself takes, its default export last. */
function componentOf(sfc: Sfc, copy: Copy, fields: Fields): string {
  const { script, setup } = sfc;
  const plain = (wanted: string[]): string[] =>
    script === undefined ? [] : fields(objectOf(defaultExport(sfc)?.declaration), script, wanted);
  if (setup === undefined) return `export default ${made(plain(DECLARES))};`;

  const macros = macrosOf(setup);
  const macro = (name: string): Macro | undefined => macros.find((one) => one.name === name);
  const typeOf = (name: string): string | undefined => {
    const type = macro(name)?.type;
    return type && copy(type, setup);
  };
  const props = typeOf('defineProps');
  const emits = typeOf('defineEmits');
  const slots = typeOf('defineSlots');
  const models = macros.filter((one) => one.name === 'defineModel');
  const isTyped = [props, emits, slots, models[0]].some((one) => one !== undefined);

  const wanted = isTyped ? DECLARES.filter((name) => name !== 'name') : DECLARES;
  const given = (name: string, field: string): string[] => {
    const argument = macro(name)?.args[0];
    return argument === undefined ? [] : [`${field}: ${copy(argument, setup)}`];
  };
  const runtime = [
    ...fields(objectOf(macro('defineOptions')?.args[0]), setup, wanted),
    ...plain(wanted),
    ...given('defineProps', 'props'),
    ...given('defineEmits', 'emits'),
  ];
  if (!isTyped) return `export default ${made(runtime)};`;

  const parts: string[] = [];
  const takes: string[] = [];
  /** Declares a component of the runtime declarations and answers its instance. */
  const instanceOf = (name: string, declared: string[]): string => {
    parts.push(`const ${name} = ${made(declared)};`);
    return `InstanceType<typeof ${name}>`;
  };

  const defaults = objectOf(macro('withDefaults')?.args[1])?.properties.flatMap(
    (member) => keyOf(member) ?? [],
  );
  if (props !== undefined && defaults !== undefined && defaults.length > 0) {
    parts.push(DEFAULTED);
    takes.push(`KitvasDefaulted<${props}, ${defaults.map((name) => `'${name}'`).join(' | ')}>`);
  } else if (props !== undefined) takes.push(props);
  const own = runtime.length === 0 ? undefined : instanceOf('kitvasDeclared', runtime);
  if (own !== undefined) takes.push(`${own}['$props']`);

  const typed = models.flatMap((model) => {
    if (model.type === undefined) return [];
    const { name, options } = modelOf(model);
    const type = copy(model.type, setup);
    const required = memberOf(options, 'required');
    const mark = required?.type === 'BooleanLiteral' && required.value ? '' : '?';
    return [`${keyText(name)}${mark}: ${type};`, `'onUpdate:${name}'?: (value: ${type}) => void;`];
  });
  if (typed.length > 0) takes.push(`{\n      ${typed.join('\n      ')}\n    }`);
  const untyped = models.flatMap((model) => {
    if (model.type !== undefined) return [];
    const { name, options } = modelOf(model);
    // The rest of a model's options is code: what reads and writes its value.
    const said = fields(options, setup, ['type', 'required', 'default']);
    return [`${keyText(name)}: ${said.length === 0 ? 'null' : `{ ${said.join(', ')} }`}`];
  });
  if (untyped.length > 0) {
    takes.push(`${instanceOf('kitvasModels', [`props: { ${untyped.join(', ')} }`])}['$props']`);
  }

  if (emits !== undefined) parts.push(EMIT);
  const members = [
    ...(takes.length > 1 ? [`$props: ${takes.map((one) => `(${one})`).join(' & ')};`] : []),
    ...(takes.length === 1 ? [`$props: ${takes[0]};`] : []),
    ...(slots === undefined ? [] : [`$slots: ${slots};`]),
    ...(emits !== undefined ? [`$emit: KitvasEmit<${emits}>;`] : []),
    ...(emits === undefined && own !== undefined ? [`$emit: ${own}['$emit'];`] : []),
  ];
  parts.push(
    [
      'declare const kitvasComponent: {',
      '  new (): {',
      ...members.map((member) => `    ${member}`),
      '  };',
      '};',
      'export default kitvasComponent;',
    ].join('\n'),
  );
  return parts.join('\n\n');
}
