// What a Vue package's modules offer: its components with their props and plain defaults, the
// plugins an application must install, and what a person calls. It runs in the check's offline page;
// nothing of `vue` is imported here, the real one comes in as the last module of the list.

import type { AppContext, createApp, FunctionalComponent, SetupContext } from 'vue';
import type { VueFacts } from '../../src/compile/index.ts';
import { isRecord } from '../../src/shared/values/guards.ts';

type Module = { from: string; exports: Record<string, unknown> };
type Fields = Record<string, unknown>;
type Plugin = VueFacts['plugins'][number];
type Vue = typeof import('vue');

/** An object or a function, to read its fields; else nothing. */
const fieldsOf = (value: unknown): Fields | undefined =>
  isRecord(value) || typeof value === 'function' ? (value as unknown as Fields) : undefined;

const isCapital = (name: unknown): name is string =>
  typeof name === 'string' && /^[A-Z]/.test(name);

/** `my-card` and `myCard` as `MyCard`. */
const pascal = (name: string): string =>
  name
    .split(/[^A-Za-z0-9]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');

const mixinsOf = (component: Fields): unknown[] =>
  Array.isArray(component.mixins) ? component.mixins : [];

/** What a component takes on, and what that takes on. */
function basesOf(component: unknown): Fields[] {
  const fields = fieldsOf(component);
  if (fields === undefined) return [];
  return [fields.extends, ...mixinsOf(fields)]
    .filter(isRecord)
    .flatMap((base) => [base, ...basesOf(base)]);
}

/** Whether Vue has a function or a template to draw it from. */
const draws = (component: Fields): boolean =>
  typeof component === 'function' ||
  [component, ...basesOf(component)].some((one) =>
    ['setup', 'render', 'template'].some((key) => one[key] !== undefined),
  );

/** A constructor, as a prop's type is one. */
const isType = (value: unknown): boolean => typeof value === 'function' && isCapital(value.name);

/** What Vue takes as the declaration of one prop. */
function isPropRule(value: unknown): boolean {
  if (value === null || isType(value)) return true;
  if (Array.isArray(value)) return value.every(isType);
  if (!isRecord(value)) return false;
  const keys = Object.keys(value);
  return (
    keys.length === 0 ||
    keys.some((key) => ['type', 'default', 'required', 'validator'].includes(key))
  );
}

export function isComponent(exportName: string, value: unknown): value is object {
  if (typeof value === 'function') {
    const fields = value as unknown as Fields;
    const marked = fields.props !== undefined || typeof fields.displayName === 'string';
    return marked && (isCapital(exportName) || isCapital(fields.displayName ?? value.name));
  }
  if (!isRecord(value) || value.__v_isVNode === true) return false;
  // Prop declarations kept for components to share may be named as a component's own fields are.
  if (Object.values(value).every(isPropRule)) return false;
  return (
    ['setup', 'render', 'template', '__name'].some((key) => value[key] !== undefined) ||
    (value.props !== undefined && value.name !== undefined) ||
    [value.extends, ...mixinsOf(value)].some((base) => isComponent('', base))
  );
}

/** The export's name when it begins with a capital, else the component's own in capital form. */
function nameOf(exportName: string, value: object): string {
  if (isCapital(exportName)) return exportName;
  const fields = value as Fields;
  const own =
    typeof value === 'function'
      ? (fields.displayName ?? value.name)
      : (fields.name ?? fields.__name);
  return typeof own === 'string' ? pascal(own) : '';
}

/** Every declared prop or event with its declaration; a later one replaces an earlier one, as in Vue. */
function declaredOf(value: unknown, field: 'props' | 'emits'): Map<string, unknown> {
  const component = fieldsOf(value);
  const declared = new Map<string, unknown>();
  if (component === undefined) return declared;
  for (const base of [component.extends, ...mixinsOf(component)]) {
    for (const [name, rule] of declaredOf(base, field)) declared.set(name, rule);
  }
  const own = component[field];
  if (Array.isArray(own)) {
    for (const name of own) if (typeof name === 'string') declared.set(name, null);
  } else if (isRecord(own)) {
    for (const [name, rule] of Object.entries(own)) declared.set(name, rule);
  }
  return declared;
}

/** `renderSlot(<slots>, "name"`, under the name a bundler gives the function. */
const RENDERED_SLOT = /renderSlot[\w$]*\)?\([^,]*,\s*(["'`])(?<name>[A-Za-z][\w-]*)\1\s*[,)]/g;
/** `slots.name` and `$slots.name`. */
const READ_SLOT = /(?<!\w)slots\??\.(?<name>[A-Za-z]\w*)/g;
/** `slots["name"]`. */
const KEYED_SLOT = /(?<!\w)slots(?:\?\.)?\[\s*(["'`])(?<name>[A-Za-z][\w-]*)\1\s*\]/g;

/** `{ slots }` in what a function is called with or in `const { slots } = …`, and `slots = …`. */
const DECLARED_SLOTS =
  /\{[^{}()]*(?<!\w)slots\s*(?:,[^{}()]*)?\}\s*(?:=(?!=)|\)\s*(?:=>|\{))|(?<![\w.$])slots\s*=(?!=)/g;
/** A render that draws nothing, whatever it holds. */
const DRAWS_NOTHING = /^[^{]*\{\s*return null;?\s*\}$/;

/** A function `(props, context)` that hands its context, the slots in it, on whole. */
const HANDS_CONTEXT =
  /^[^(]*\([^,(){}]+,\s*(?<context>[\w$]+)\s*\)[\s\S]*(?<![\w.$]|\}\s*=\s*)\k<context>(?![\w$]|\s*[.:=[])/;
/** A render that hands its whole instance, the slots in it, to a function. */
const HANDS_INSTANCE = /(?<!\.(?:call|apply|bind))\(\s*this\s*[,)]/;

/** The text of each function that draws a component, its bases' first. */
function codeOf(value: unknown): string[] {
  const component = fieldsOf(value);
  if (component === undefined) return [];
  return [
    ...[component.extends, ...mixinsOf(component)].flatMap(codeOf),
    ...[value, component.setup, component.render]
      .filter((one) => typeof one === 'function')
      .map(String),
  ];
}

/** The text of the computed values and methods of a component and its bases. */
const calledOf = (value: object): string =>
  [value as Fields, ...basesOf(value)]
    .flatMap(({ computed, methods }) => [computed, methods])
    .filter(isRecord)
    .flatMap((group) => Object.values(group))
    .map((one) => (isRecord(one) ? one.get : one))
    .filter((one) => typeof one === 'function')
    .map(String)
    .join('\n');

/**
 * The slots a component's code draws by a name written out, each once, and `*` where it hands its
 * slots on or reads one by a name it works out: any may be drawn. What a component holds that draws
 * nothing itself is for the parent that reads it. Its computed values and methods give names only:
 * a method may hand the slots on to look at them.
 */
function slotsOf(value: object): string[] {
  const functions = codeOf(value);
  let code = functions.join('\n');
  const names = new Set<string>();
  for (const form of [RENDERED_SLOT, READ_SLOT, KEYED_SLOT]) {
    for (const match of code.matchAll(form)) names.add(match.groups?.name ?? '');
    code = code.replaceAll(form, '');
  }
  const called = calledOf(value);
  for (const form of [READ_SLOT, KEYED_SLOT]) {
    for (const match of called.matchAll(form)) names.add(match.groups?.name ?? '');
  }
  const handsOn = /(?<!\w)slots\b/.test(code.replaceAll(DECLARED_SLOTS, ''));
  const handsWhole = (one: string): boolean => HANDS_CONTEXT.test(one) || HANDS_INSTANCE.test(one);
  if (handsOn || functions.some(handsWhole)) names.add('*');
  if (functions.every((one) => DRAWS_NOTHING.test(one))) names.add('default');
  return [...names];
}

/** A page of nothing: what is drawn into it stands nowhere. */
const NOWHERE = {
  patchProp() {},
  insert() {},
  remove() {},
  setText() {},
  setElementText() {},
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  insertStaticContent: (): [object, object] => [{}, {}],
  parentNode: () => null,
  nextSibling: () => null,
};

/**
 * The slots a component asks for while Vue draws it once, with nothing given. A helper of its
 * package may read them off the instance, where its own code names none.
 */
function askedOf(component: object, vue: Vue, context: AppContext): string[] {
  const asked = new Set<string>();
  const watched = (own: SetupContext): SetupContext => {
    const slots = new Proxy(own.slots, {
      get(target, name, receiver) {
        if (typeof name === 'string' && /^[A-Za-z]/.test(name)) asked.add(name);
        return Reflect.get(target, name, receiver);
      },
    });
    const instance = vue.getCurrentInstance();
    if (instance !== null) instance.slots = slots;
    return { ...own, slots };
  };
  const { setup } = component as { setup?: (props: object, context: SetupContext) => unknown };
  const drawn =
    typeof component === 'function'
      ? Object.assign(
          (props: object, own: SetupContext) =>
            (component as FunctionalComponent)(props, watched(own)),
          component,
        )
      : {
          ...component,
          setup(props: object, own: SetupContext) {
            const given = watched(own);
            return setup?.(props, given);
          },
        };
  const node = vue.h(drawn as FunctionalComponent);
  node.appContext = context;
  try {
    vue.createRenderer<object, object>(NOWHERE).render(node, {});
  } catch {
    // It draws only where it belongs; what it asked for till then stays known.
  }
  // One slot asked for under both of its forms is one.
  return [...asked].filter((name) => {
    const other = vue.camelize(name);
    return other === name || !asked.has(other);
  });
}

const isBoolean = (type: unknown): boolean =>
  type === Boolean || (Array.isArray(type) && type.includes(Boolean));

function componentOf(
  name: string,
  from: string,
  exported: string,
  value: object,
): VueFacts['components'][number] {
  const declared = declaredOf(value, 'props');
  const { extends: base, mixins } = value as Fields;
  const defaults: VueFacts['components'][number]['defaults'] = {};
  for (const [prop, rule] of declared) {
    if (isRecord(rule) && 'default' in rule) {
      const given = rule.default;
      if (typeof given === 'string' || typeof given === 'boolean' || Number.isFinite(given)) {
        defaults[prop] = given as string | number | boolean;
      }
    } else if (isBoolean(isRecord(rule) ? rule.type : rule)) {
      defaults[prop] = false;
    }
  }
  return {
    name,
    from,
    exported,
    props: Array.from(declared, ([prop, rule]) => {
      const type = isRecord(rule) ? rule.type : rule;
      return {
        name: prop,
        types: [type].flat().map((one) => (typeof one === 'function' ? one.name : '')),
        required: isRecord(rule) && rule.required === true,
      };
    }),
    inherited: [...declaredOf({ extends: base, mixins }, 'props').keys()],
    defaults,
    slots: slotsOf(value),
    events: [...declaredOf(value, 'emits').keys()],
  };
}

/** The attributes of the page's root and body, as they stand. */
const pageMarks = (): NonNullable<VueFacts['shell']> => {
  const of = (element: Element): Record<string, string> =>
    Object.fromEntries([...element.attributes].map(({ name, value }) => [name, value]));
  return { html: of(document.documentElement), body: of(document.body) };
};

/**
 * One install into a new application of the page's Vue: whether it gave the application more than
 * components and directives or marked the page, the other plugins it installed, and what it set as
 * global properties.
 */
function installOf(
  plugin: unknown,
  create: typeof createApp,
): { needed: boolean; used: Set<unknown>; globals: unknown[] } {
  const app = create({});
  const use = app.use.bind(app);
  const used = new Set<unknown>();
  app.use = (other: Parameters<typeof use>[0], ...options: unknown[]) => {
    used.add(other);
    return use(other, ...options);
  };
  const before = JSON.stringify(pageMarks());
  use(plugin as Parameters<typeof use>[0]);
  const { provides, mixins, config } = app._context as unknown as {
    provides: object;
    mixins: unknown[];
    config: { globalProperties: object };
  };
  const needed =
    Reflect.ownKeys(provides).length > 0 ||
    mixins.length > 0 ||
    Reflect.ownKeys(config.globalProperties).length > 0 ||
    JSON.stringify(pageMarks()) !== before;
  return { needed, used, globals: Object.values(config.globalProperties) };
}

/** The plugin an export is, or makes when called with nothing; undefined when it is neither. */
function pluginOf(name: string, value: unknown): { plugin: unknown; make: boolean } | undefined {
  if (typeof fieldsOf(value)?.install === 'function') return { plugin: value, make: false };
  if (typeof value !== 'function' || !/^(create|make)/.test(name)) return undefined;
  const made: unknown = value();
  return typeof fieldsOf(made)?.install === 'function' ? { plugin: made, make: true } : undefined;
}

/** The functions a person calls, each once, under the first name it is exported by. */
function callsOf(
  functions: { from: string; exported: string; value: unknown }[],
  globals: ReadonlySet<unknown>,
): VueFacts['calls'] {
  const met = new Set<unknown>();
  return functions.flatMap(({ from, exported, value }) => {
    const isHook = /^use[A-Z]/.test(exported);
    if (met.has(value) || met.has(exported) || !(isHook || globals.has(value))) return [];
    met.add(value).add(exported);
    return [{ from, exported, kind: isHook ? ('hook' as const) : ('function' as const) }];
  });
}

/** `names`: what the component a module exports by default is called, by module. */
export function factsOf(modules: Module[], names: Record<string, string> = {}): VueFacts {
  const vue = modules.find((one) => one.from === 'vue')?.exports ?? {};
  const ofVue = new Set(Object.values(vue));
  const components: VueFacts['components'] = [];
  const values: object[] = [];
  const skipped: VueFacts['skipped'] = [];
  const plugins: (Plugin & { plugin: unknown; used: Set<unknown> })[] = [];
  const taken = new Set<string>();
  const counted = new Set<unknown>();
  const tried = new Set<unknown>();
  const functions: { from: string; exported: string; value: unknown }[] = [];
  const globals = new Set<unknown>();
  const unmarked = pageMarks();
  const bases = new Set<unknown>(
    modules.flatMap(({ exports }) => Object.values(exports)).flatMap(basesOf),
  );

  for (const { from, exports } of modules) {
    if (from === 'vue') continue;
    // A default export comes last: a named export of the same thing names it.
    const entries = Object.entries(exports).sort(
      ([a], [b]) => Number(a === 'default') - Number(b === 'default'),
    );
    for (const [exportName, value] of entries) {
      if (exportName.startsWith('_') || ofVue.has(value)) continue;
      const isOne = isComponent(exportName, value);
      // A default export has no name to be called by.
      if (typeof value === 'function' && !isOne && exportName !== 'default') {
        functions.push({ from, exported: exportName, value });
      }
      if (isOne && !counted.has(value)) {
        const given = exportName === 'default' ? names[from] : undefined;
        const name = given ?? nameOf(exportName, value);
        if (name === '') {
          skipped.push({ name: exportName, why: 'it has no name' });
        } else if (!name.startsWith('_')) {
          counted.add(value);
          if (taken.has(name)) {
            skipped.push({ name, why: `another component of this name comes before ${from}` });
          } else if (bases.has(value) && !draws(value as Fields)) {
            skipped.push({ name, why: 'it draws nothing itself: other components extend it' });
          } else {
            taken.add(name);
            components.push(componentOf(name, from, exportName, value));
            values.push(value);
          }
        }
      }
      if (tried.has(value)) continue;
      tried.add(value);
      const own = exportName === 'default' ? (fieldsOf(value)?.name ?? '') : exportName;
      try {
        const found = pluginOf(String(own), value);
        if (found === undefined) continue;
        const install = installOf(found.plugin, vue.createApp as typeof createApp);
        for (const one of install.globals) globals.add(one);
        if (!install.needed) continue;
        if (exportName !== 'default' && plugins.some((one) => one.exported === exportName)) {
          const why = `another plugin of this name comes before ${from}`;
          skipped.push({ name: exportName, why });
          continue;
        }
        plugins.push({ from, exported: exportName, ...found, used: install.used });
      } catch (error) {
        const text = error instanceof Error ? error.message : String(error);
        skipped.push({ name: exportName, why: text.split('\n')[0]?.trim() ?? '' });
      }
    }
  }

  const app = (vue.createApp as typeof createApp)({});
  app.config.errorHandler = () => {};
  app.config.warnHandler = () => {};
  for (const { plugin } of plugins) app.use(plugin as Parameters<typeof app.use>[0]);
  components.forEach((one, index) => {
    if (one.slots.includes('default') || one.slots.includes('*')) return;
    const asked = askedOf(values[index] as object, vue as Vue, app._context);
    one.slots = [...new Set([...one.slots, ...asked])];
  });

  const marked = pageMarks();
  const newOf = (of: 'html' | 'body'): Record<string, string> =>
    Object.fromEntries(
      Object.entries(marked[of]).filter(([name, value]) => unmarked[of][name] !== value),
    );
  const shell = { html: newOf('html'), body: newOf('body') };

  return {
    ...(Object.keys({ ...shell.html, ...shell.body }).length > 0 && { shell }),
    components,
    plugins: plugins
      .filter((one) => !plugins.some((outer) => outer !== one && outer.used.has(one.plugin)))
      .map(({ from, exported, make }) => ({ from, exported, make })),
    calls: callsOf(functions, globals),
    skipped,
  };
}
