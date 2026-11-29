import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { refreshFooter } from '../../../src/render/domain/refresh.ts';

const FILE = 'src/tsx/sections/Hero.tsx';

/** A module of a draft as esbuild prints it, its JSX as `jsx` calls. */
const MODULE = [
  'import { useState } from "react";',
  'import { jsx } from "react/jsx-runtime";',
  'function useToggle(start) {',
  '  const [on, setOn] = useState(start);',
  '  return [on, () => setOn(!on)];',
  '}',
  'export function Hero({ state }) {',
  '  const [open] = useState(false);',
  '  const [shown] = useToggle(true);',
  '  return /* @__PURE__ */ jsx("section", { className: "hero", children: [state, open, shown] });',
  '}',
  'export const Card = ({ title }) => /* @__PURE__ */ jsx("h2", { children: title });',
  'const Local = () => {',
  '  const [count] = React.useState(0);',
  '  return /* @__PURE__ */ jsx("p", { children: count });',
  '};',
  'function helper(value) {',
  '  return value * 2;',
  '}',
  'export default function Page() {',
  '  const theme = use(Theme);',
  '  const user = reuse(theme);',
  '  return /* @__PURE__ */ jsx(Local, { value: helper(1), user });',
  '}',
  '',
].join('\n');

type Named = { name: string };
type Calls = { registered: string[]; signed: string[] };

/** Runs `code` and its lines as one script, with a React Refresh that notes what it is told. */
function runLines(code: string, lines: string): Calls {
  const calls: Calls = { registered: [], signed: [] };
  const refresh = {
    register(type: Named, id: string) {
      calls.registered.push(`${type.name} as ${id}`);
    },
    setSignature(type: Named, key: string, _reset?: boolean, hooks?: () => Named[]) {
      const nested = (hooks?.() ?? []).map((hook) => hook.name).join(', ');
      calls.signed.push(`${type.name}: ${key} [${nested}]`);
    },
  };
  // A classic script: the module's imports and its exports' keywords left out.
  const script = code.replace(/^import .*$/gm, '').replace(/^export (default )?/gm, '');
  runInNewContext(`${script}\n${lines}`, {
    useState() {},
    use() {},
    React: { useState() {} },
    jsx() {},
    __KITVAS_VENDOR__: { refresh },
  });
  return calls;
}

test('each component is registered under its file and name, its hook calls its signature', () => {
  const { registered, signed } = runLines(MODULE, refreshFooter(MODULE, FILE));
  // A function, an exported one, an arrow, a local one and the default one; never `helper`.
  assert.deepEqual(registered, [
    `Hero as ${FILE} Hero`,
    `Card as ${FILE} Card`,
    `Local as ${FILE} Local`,
    `Page as ${FILE} Page`,
  ]);
  // A custom hook of the module is signed with its whole body and never registered; a component
  // that calls it names it, so a change of that body starts the component again. React's `use`
  // is a hook too; a name that only ends in `use` is not.
  assert.deepEqual(signed, [
    'useToggle: {\n  const [on, setOn] = useState(start);\n  return [on, () => setOn(!on)];\n} [useState]',
    'Hero: useState(false)\nuseToggle(true) [useState, useToggle]',
    'Local: React.useState(0) [useState]',
    'Page: use(Theme) [use]',
  ]);
});

test('a module with no component and no custom hook gets no lines', () => {
  const code = [
    'export function helper(value) {',
    '  return value * 2;',
    '}',
    'export const ITEMS = [1, 2, 3];',
    'export const Card = memo(() => null);',
    'const handler = () => 1;',
    '',
  ].join('\n');
  assert.equal(refreshFooter(code, FILE), '');
});

test('strings, templates, comments and patterns neither hide a component nor make one up', () => {
  const code = [
    'const text = "function Fake() {";',
    "const quote = 'const Other = () => {';",
    'const pattern = /[(]{"/g;',
    // Nested templates: const label = `a ${`b ${1 + 2} }`} } function Template() {`;
    `const label = \`a \${\`b \${1 + 2} }\`} } function Template() {\`;`,
    '// function Commented() {',
    '/* const Hidden = () => { */',
    'export function Real() {',
    '  const ratio = 4 / 2 / 1;',
    '  return /* @__PURE__ */ jsx("p", { children: label.replace(pattern, text + quote + ratio) });',
    '}',
    '',
  ].join('\n');
  const footer = refreshFooter(code, FILE);
  assert.ok(footer.includes(`register(Real, "${FILE} Real")`));
  for (const name of ['Fake', 'Other', 'Template', 'Commented', 'Hidden']) {
    assert.ok(!footer.includes(name), name);
  }
});

test('a module that cannot be read marks its script, which a frame then takes whole', () => {
  const unread = [
    undefined,
    'const a = "open;\nexport function Hero() {}\n',
    'export function Hero() {\n',
    'const b = `open;\n',
  ];
  for (const code of unread) {
    const page = { __KITVAS_SCRIPT__: { name: 'a' } };
    runInNewContext(refreshFooter(code, FILE), page);
    assert.deepEqual(page.__KITVAS_SCRIPT__, { name: 'a', whole: true }, String(code));
  }
});

test('lines that fail as they run mark their script and leave the page running', () => {
  const lines = refreshFooter('export function Hero() {\n  return null;\n}\n', FILE);
  // No React Refresh in this page: the lines fail inside, and say so.
  const page = { __KITVAS_SCRIPT__: { name: 'a' } };
  runInNewContext(`function Hero() {}\n${lines}`, page);
  assert.deepEqual(page.__KITVAS_SCRIPT__, { name: 'a', whole: true });
});
