// One `.vue` file read by Vue's own compiler: the syntax trees of its scripts, what its template
// draws, and the parts of the trees that say what the component takes.

import type * as VueSfc from 'vue/compiler-sfc';
import { summaryOf } from '../react/words.ts';

/** `vue/compiler-sfc`, handed in as every parser is. */
export type SfcCompiler = typeof VueSfc;

export type Statement = ReturnType<SfcCompiler['babelParse']>['program']['body'][number];
export type Node = Parameters<VueSfc.ScriptCompileContext['getString']>[0];
export type ObjectNode = Extract<Node, { type: 'ObjectExpression' }>;

/** A script with its statements, whose places are places of `text`. */
export type Block = { text: string; body: Statement[] };

export type Sfc = {
  /** Both scripts in the order of the file. */
  blocks: Block[];
  script: Block | undefined;
  setup: Block | undefined;
  /** The attribute `generic` of `<script setup>`, as the type parameters of a function. */
  generic: Block | undefined;
  /** Each name the template looks up when it runs, were nothing of the scripts in its reach. */
  asked: string[];
  /** The template as the module Vue makes of it: a name of the scripts is a member of `_ctx`. */
  drawn: Statement[];
};

type Plugins = NonNullable<VueSfc.SFCScriptCompileOptions['babelParserPlugins']>;
const PLUGINS: Record<string, Plugins> = {
  jsx: ['jsx'],
  ts: ['typescript', 'decorators-legacy'],
  tsx: ['typescript', 'jsx', 'decorators-legacy'],
};

function blockOf(compiler: SfcCompiler, text: string, lang: string | undefined): Block {
  const plugins = PLUGINS[lang ?? 'js'] ?? [];
  return { text, body: compiler.babelParse(text, { sourceType: 'module', plugins }).program.body };
}

const LOOKED_UP = /_resolveComponent\("([^"]+)"/g;

function templateOf(
  compiler: SfcCompiler,
  path: string,
  source: string,
): Pick<Sfc, 'asked' | 'drawn'> {
  const { code, errors } = compiler.compileTemplate({
    source,
    filename: path,
    id: path,
    compilerOptions: { expressionPlugins: ['typescript'] },
  });
  const [error] = errors;
  if (error !== undefined) throw typeof error === 'string' ? new Error(error) : error;
  return {
    asked: [...code.matchAll(LOOKED_UP)].map(([, name = '']) => name),
    drawn: blockOf(compiler, code, 'ts').body,
  };
}

/** Reads the text of the file `path`; throws the compiler's error when it does not parse. */
export function parseSfc(compiler: SfcCompiler, path: string, text: string): Sfc {
  const { descriptor, errors } = compiler.parse(text, { filename: path, sourceMap: false });
  const [error] = errors;
  if (error !== undefined) throw error;
  const { script, scriptSetup, template } = descriptor;
  const read = (block: typeof script): Block | undefined =>
    block === null ? undefined : blockOf(compiler, block.content, block.lang);
  const found = { script: read(script), setup: read(scriptSetup) };
  const setupFirst =
    script !== null &&
    scriptSetup !== null &&
    scriptSetup.loc.start.offset < script.loc.start.offset;
  const inOrder = setupFirst ? [found.setup, found.script] : [found.script, found.setup];
  const generic = scriptSetup?.attrs.generic;
  return {
    ...found,
    blocks: inOrder.filter((block) => block !== undefined),
    generic:
      typeof generic === 'string'
        ? blockOf(compiler, `function given<${generic}>() {}`, 'ts')
        : undefined,
    // A template in another language than HTML is not read.
    ...(template === null || template.lang !== undefined
      ? { asked: [], drawn: [] }
      : templateOf(compiler, path, template.content)),
  };
}

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
/** A name as a member of an object is written. */
export const keyText = (name: string): string => (IDENTIFIER.test(name) ? name : `'${name}'`);

/** The name of a member written out in an object. */
export function keyOf(member: Node): string | undefined {
  if (member.type !== 'ObjectProperty' && member.type !== 'ObjectMethod') return undefined;
  if (member.computed) return undefined;
  if (member.key.type === 'Identifier') return member.key.name;
  return member.key.type === 'StringLiteral' ? member.key.value : undefined;
}

/** The value of the member `name` of an object. */
export function memberOf(object: ObjectNode | undefined, name: string): Node | undefined {
  const member = object?.properties.find((one) => keyOf(one) === name);
  return member?.type === 'ObjectProperty' ? member.value : undefined;
}

/** The object written in `node`, itself or handed to a call: `defineComponent({ … })`. */
export function objectOf(node: Node | null | undefined): ObjectNode | undefined {
  if (node?.type === 'TSAsExpression' || node?.type === 'TSSatisfiesExpression') {
    return objectOf(node.expression);
  }
  if (node?.type === 'CallExpression') return objectOf(node.arguments[0]);
  return node?.type === 'ObjectExpression' ? node : undefined;
}

/** What each `const` of the scripts is given, by its name. */
export const constantsOf = (blocks: Block[]): Map<string, Node> =>
  new Map(
    blocks.flatMap(({ body }) =>
      body.flatMap((statement) => {
        const node =
          statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
        if (node?.type !== 'VariableDeclaration' || node.kind !== 'const') return [];
        return node.declarations.flatMap(({ id, init }): [string, Node][] =>
          id.type === 'Identifier' && init ? [[id.name, init]] : [],
        );
      }),
    ),
  );

/** What the `const` `name` of the script file `path` is given; none when the file does not parse. */
export function constantIn(
  compiler: SfcCompiler,
  path: string,
  text: string,
  name: string,
): Node | undefined {
  try {
    const script = blockOf(compiler, text, path.endsWith('.ts') ? 'ts' : 'js');
    return constantsOf([script]).get(name);
  } catch {
    return undefined;
  }
}

/** `export default …` of the plain script. */
export const defaultExport = (sfc: Sfc) =>
  sfc.script?.body.find((statement) => statement.type === 'ExportDefaultDeclaration');

/** A call such as `defineProps<Props>()` with the statement it stands in. */
export type Macro = { name: string; statement: Statement; type: Node | undefined; args: Node[] };

/** The calls that open or fill a statement of `<script setup>`. */
export function macrosOf(setup: Block): Macro[] {
  const macros: Macro[] = [];
  const take = (statement: Statement, node: Node | null | undefined): void => {
    if (node?.type !== 'CallExpression' || node.callee.type !== 'Identifier') return;
    const { name } = node.callee;
    macros.push({ name, statement, type: node.typeParameters?.params[0], args: node.arguments });
    if (name === 'withDefaults') take(statement, node.arguments[0]);
  };
  for (const statement of setup.body) {
    if (statement.type === 'ExpressionStatement') take(statement, statement.expression);
    if (statement.type === 'VariableDeclaration') {
      for (const { init } of statement.declarations) take(statement, init);
    }
  }
  return macros;
}

/** The name and the options of a call of `defineModel`. */
export function modelOf({ args }: Macro): { name: string; options: ObjectNode | undefined } {
  const [first] = args;
  return first?.type === 'StringLiteral'
    ? { name: first.value, options: objectOf(args[1]) }
    : { name: 'modelValue', options: objectOf(first) };
}

/** The text between the marks of the doc comment right above a node. */
export const docOf = (node: Node): string | undefined =>
  node.leadingComments
    ?.filter((comment) => comment.type === 'CommentBlock' && comment.value.startsWith('*'))
    .at(-1)?.value;

/** The first sentence of the doc comment above a node; empty when it has none. */
export function saidOf(node: Node): string {
  const lines = (docOf(node) ?? '').replace(/^[ \t]*\*+/gm, () => '');
  const [doc = '', ...tags] = lines.split(/^\s*@/m);
  return summaryOf({
    doc: doc.trim(),
    tags: tags.map((tag) => {
      const name = /^\w*/.exec(tag)?.[0] ?? '';
      return { name, text: tag.slice(name.length).trim() };
    }),
  });
}
