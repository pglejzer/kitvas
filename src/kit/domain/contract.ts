// The kit contract: what kit.json may contain. One schema, the types derive from it.

import { KIT_ID, KitvasError, OPTION_VALUE, type Zod, z } from '../../shared/index.ts';

export const PROP_TYPES = [
  'enum',
  'boolean',
  'string',
  'number',
  'node',
  'element',
  'component',
  'callback',
  'object',
  'union',
  'array',
] as const;

export const CATEGORIES = [
  'action',
  'input',
  'layout',
  'typography',
  'display',
  'feedback',
  'overlay',
  'navigation',
  /** A single icon, such as one crafted into the project's additions (spec 3b, 6.4). */
  'icon',
] as const;

/** A JavaScript name: a helper's, a name an example imports, a provider's import or a binding. */
export const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

const kitId = z.string().regex(KIT_ID);
const componentName = z.string().regex(/^[A-Z][A-Za-z0-9]*$/);
const jsName = z.string().regex(IDENTIFIER);
/**
 * A relative path with forward slashes: no leading slash, no `..`, no drive letter. It names a
 * file of the kit folder, or of a package in the project's `node_modules` (`@` for a scope).
 */
const relPath = z.string().regex(/^(?!\/)(?!.*\.\.)[A-Za-z0-9_@./-]+$/);
const text = z.string().min(1);

/**
 * An npm package name with an optional subpath: `@acme/ui`, `@acme/ui/Button`, `tiny-lib`.
 * No subpath segment is `.` or `..`, so a specifier never leaves the package.
 */
export const PACKAGE_SPECIFIER =
  /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*(?:\/(?!\.\.?(?:\/|$))[A-Za-z0-9._~-]+)*$/;
/**
 * A path inside the person's project, from its root: `src/components/ui`, `src/theme.ts`. Forward
 * slashes, no leading slash or `./`, no `..`, no drive letter, no `node_modules`.
 */
export const PROJECT_PATH =
  /^(?!\/)(?!\.\/)(?!.*(?:^|\/)\.\.(?:\/|$))(?!.*:)(?!(?:.*\/)?node_modules(?:\/|$))[A-Za-z0-9_@.\-/[\]()]+$/;

/**
 * The root of a project that lies outside the folder kitvas runs in, from that folder: up and down
 * again (`../design-system`), or absolute on another Windows drive (`D:/work/ds`).
 */
export const OUTSIDE_ROOT =
  /^(?:[A-Za-z]:|\.\.(?:\/\.\.)*)(?:\/(?!\.{1,2}(?:\/|$))[^/\\:*?"<>|]+)*$/;

/**
 * What a written kit's `import.from` and `runtime.styles.imports` name: a file of its own
 * `components/` folder, `components/Button` or `components/base.css`.
 */
export const KIT_PATH = /^components\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*(?:\.(?:tsx|ts|css))?$/;
/** An image inside the kit's `source/` folder that an example should look like. */
export const REFERENCE_PATH =
  /^(?!.*\.\.)source\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:png|jpe?g|webp)$/;
/** A Figma design file: `https://www.figma.com/design/<key>/<name>?node-id=…`. */
export const FIGMA_URL =
  /^https:\/\/(?:www\.)?figma\.com\/(?:design|file)\/[0-9A-Za-z]{22,128}(?:[/?#][^\s]*)?$/;
/** A web page to scan: http or https, a host without user info. Addresses are checked when scanned. */
export const WEB_URL = /^https?:\/\/[^\s/?#@]+(?:[/?#][^\s]*)?$/;
/** A copy of an example's original markup inside a `code` kit: `originals/Button.1.html`. */
export const ORIGINAL_PATH = /^originals\/[A-Za-z0-9_-]+\.[1-9][0-9]*\.html$/;
/** The key of a component's example at `index` (from 0): `Button.1`, as its original is named. */
export const exampleKey = (component: string, index: number): string => `${component}.${index + 1}`;

/**
 * A name the project's bundler puts in place of a folder or a file: `@`, `~`, `@app`, `components`.
 * No `*`, no `.` or `/` in front, no `/` at the end.
 */
export const ALIAS_NAME = /^(?![./])[A-Za-z0-9_@~#$.\-/]+(?<!\/)$/;

const packageName = z.string().regex(PACKAGE_SPECIFIER);
const projectPath = z.string().regex(PROJECT_PATH);
const outsideRoot = z.string().regex(OUTSIDE_ROOT);

const importSchema = z.strictObject({
  from: text,
  name: text.optional(),
  default: z.boolean().optional(),
});

/**
 * A component's import: as any import, or a part the package exports only as a static member
 * (`List.Item`): `name` is the export, `member` the part. Helpers and providers keep `importSchema`.
 */
const ComponentImportSchema = z.union([
  importSchema,
  z.strictObject({ from: text, name: jsName, member: jsName }),
]);

// The parts below are exported by name: `scripts/kit-schema.ts` names them under `$defs` of
// `reference/kit.schema.json`, and `kit merge` checks a fragment's components and gaps with them.

export const PropSchema = z.strictObject({
  name: text,
  type: z.enum(PROP_TYPES),
  values: z.array(z.string()).optional(),
  default: z.union([z.string(), z.number(), z.boolean()]).optional(),
  required: z.boolean().optional(),
  responsive: z.boolean().optional(),
  deprecated: z.boolean().optional(),
  description: z.string().optional(),
  /** Its type as TypeScript writes it, where `type` and `values` do not say what it takes. */
  takes: z.string().optional(),
  /**
   * Only with `type: 'enum'`: `values` are the choices the system names, and any other value of
   * that kind is valid too (a theme key or any CSS value).
   */
  open: z.boolean().optional(),
});

/** A controlled pair of props: `value` holds the state, `onChange` sets it. */
export const StateEntrySchema = z.strictObject({
  value: text,
  default: text.optional(),
  onChange: text,
});

/** An attribute of an element of the app's shell: never an event handler. */
const shellAttributes = z.record(
  z.string().regex(/^(?!on)[a-z_:][a-z0-9_.:-]*$/i),
  z.string().max(2000),
);

/** Elements of the app around a component, from the outside in; kitvas gives them no box. */
const wrappersSchema = z
  .array(
    z.strictObject({
      /** A plain container, or a custom element (a name with a hyphen). */
      tag: z
        .string()
        .regex(
          /^(?:div|main|section|article|aside|header|footer|nav|form|span|[a-z][a-z0-9]*-[a-z0-9-]*)$/,
        )
        .default('div'),
      attributes: shellAttributes.default({}),
    }),
  )
  .max(6);

export const ExampleSchema = z.strictObject({
  title: text,
  code: text,
  /**
   * The names the code uses: the kit's components and helpers and, when the kit's icons come from a
   * package, that package's icons.
   */
  imports: z.array(jsName),
  /** Written kits: the image this example should look like (`kit verify`, step `look`). */
  reference: z.string().regex(REFERENCE_PATH).optional(),
  /** `code` kits: the original's own markup for this example. */
  original: z.string().regex(ORIGINAL_PATH).optional(),
  /**
   * `code` kits: the elements of the app's page this example's component stands in, inside the
   * shell, whose rules reach it (`.article-page .card`); the original is drawn inside them.
   */
  around: wrappersSchema.optional(),
  /**
   * The example opens itself at mount: the catalog presses the first closed expander button right
   * after the first render, so every reader sees it open at rest.
   */
  opens: z.literal(true).optional(),
  /** The example is drawn by the server renderer and put into the page as markup, scripts included. */
  server: z.literal(true).optional(),
});

/** Where a `code` kit's component comes from in the project: its files or a library, never both. */
const projectOriginSchema = z.strictObject({
  files: z.array(projectPath).min(1).max(12).optional(),
  package: text.optional(),
  /** The selector, tag or class the project writes. */
  name: text.optional(),
  /** The files that style it. */
  styles: z.array(projectPath).max(12).default([]),
  /** Those styles reach only the component's own markup. */
  scoped: z.boolean().default(false),
});

export const ComponentSchema = z.strictObject({
  name: componentName,
  category: z.enum(CATEGORIES),
  description: text,
  import: ComponentImportSchema,
  parts: z.array(componentName).default([]),
  /**
   * The prop that sets the element's type, the boolean prop that hands drawing to the only child,
   * or both.
   */
  polymorphic: z.strictObject({ prop: text.optional(), child: text.optional() }).optional(),
  styling: z.array(text).default([]),
  props: z.array(PropSchema),
  state: z.array(StateEntrySchema).default([]),
  examples: z.array(ExampleSchema).default([]),
  a11y: z.array(text).default([]),
  deprecated: z.boolean().default(false),
  /**
   * Draws no element of its own and fails when given a prop it passes on: the JSX runtime gives it
   * no element id, and the editor picks its children. Written by the trial of `kit compile`.
   */
  unmarked: z.boolean().optional(),
  /** `code` kits: where the project has this component. */
  project: projectOriginSchema.optional(),
});

/**
 * Why the kit does not hold something. `part`: a context, a provider, a styled root or a part only
 * its parent uses, never used alone.
 */
export const GAP_REASONS = ['missing', 'unsupported', 'unverified', 'part'] as const;

/** Something of the design system the kit does not hold: a component name or a prop path. */
export const GapSchema = z.strictObject({ path: text, reason: z.enum(GAP_REASONS) });

/**
 * What the system's components need in use and is not a component: a function, a hook, another
 * library's part with no kit entry, or a value. A draft imports it from `@kit` by `name`.
 */
export const HelperSchema = z.strictObject({
  name: jsName,
  /** Read by the rules of a component's import: a package, a project path or a kit path. */
  import: importSchema,
  kind: z.enum(['function', 'hook', 'component', 'value']),
  description: text,
});

/** Provider props bound to module exports: prop name to the export. */
const bindingsSchema = z.record(z.string(), z.strictObject({ from: text, name: text })).default({});

const runtimeSchema = z.strictObject({
  packages: z.array(z.strictObject({ name: text, version: text })).default([]),
  entry: relPath,
  styles: z.strictObject({
    files: z.array(relPath).default([]),
    generated: z.enum(['none', 'runtime-css']).default('none'),
    /** Style files the system needs globally: package specifiers or project paths. */
    imports: z.array(text).default([]),
    /**
     * The utility framework's entry: the project's stylesheet that imports the framework and holds
     * its theme.
     */
    tailwind: z.strictObject({ entry: projectPath }).optional(),
  }),
  providers: z
    .array(
      z.strictObject({
        import: importSchema,
        /** Props with fixed string values. */
        props: z.record(z.string(), z.string()).default({}),
        /** Props whose value is an export of a module: `{ "theme": { "from": "src/theme", "name": "theme" } }`. */
        bindings: bindingsSchema,
        /**
         * Props per theme other than the default, laid over the ones above while that theme shows
         * (ADR 0106): a system whose colour scheme is a prop of its provider.
         */
        themes: z
          .record(
            z.string().regex(OPTION_VALUE),
            z.strictObject({
              props: z.record(z.string(), z.string()).default({}),
              bindings: bindingsSchema,
            }),
          )
          .optional(),
      }),
    )
    .default([]),
  clientOnly: z.boolean().default(false),
});

/**
 * What a theme may put on the page's body for the design system's own switch (ADR 0083): `class`
 * or a `data-…` name.
 */
export const THEME_ATTRIBUTE = /^(?:class|data-[a-z][a-z0-9-]*)$/;

/** A theme id is a value of the option `theme`: `data-opt-theme="dark"`. */
const themeId = z.string().regex(OPTION_VALUE);

const themeSchema = z.strictObject({
  id: themeId,
  label: text,
  /** Only the tokens whose values differ from the base, at its paths. The default theme has none. */
  file: relPath.optional(),
  /** Set on `<html>` and `<body>` while the theme shows (ADR 0114). The default theme has none. */
  attributes: z.record(z.string().regex(THEME_ATTRIBUTE), z.string()).optional(),
});

const tokensSchema = z.strictObject({
  file: relPath,
  format: z.literal('dtcg-2025.10'),
  /** The kit's themes; the default one is the base token file (`file`). */
  themes: z.strictObject({ default: themeId, list: z.array(themeSchema).min(1) }).optional(),
  cssVars: z.strictObject({ prefix: text, map: relPath }).optional(),
});

const iconsSchema = z.discriminatedUnion('source', [
  z.strictObject({
    source: z.literal('component'),
    component: componentName,
    names: z.array(text),
  }),
  z.strictObject({
    source: z.literal('package'),
    package: text,
    pattern: z.enum(['named-import']),
    importPath: text,
    searchable: z.boolean(),
  }),
]);

/**
 * How the project's own code finds its files and types, where the project's build configuration
 * says so and its tsconfig.json does not (ADR 0092). Every path is a project path.
 */
const resolveSchema = z.strictObject({
  /** Folders an import without `./` starts from, in scripts and in Sass: `["src"]`. */
  roots: z.array(projectPath).default([]),
  /** Names the bundler puts in place of a folder or a file: `{ "@": "src" }`. */
  alias: z.record(z.string().regex(ALIAS_NAME), projectPath).default({}),
  /** Type files, or folders of them, that nothing imports and the tsconfig does not take in. */
  types: z.array(projectPath).default([]),
});

/**
 * What the app has around every component and its styles depend on: the attributes of its
 * `<html>` and `<body>` (a theme class, a `data-theme`) and the elements between the body and a
 * component, from the outside in. An original is drawn inside it. Only what a component inherits
 * counts: kitvas gives these elements no box of their own.
 */
const shellSchema = z.strictObject({
  html: shellAttributes.default({}),
  body: shellAttributes.default({}),
  wrappers: wrappersSchema.default([]),
});

export const KitSchema = z.strictObject({
  schemaVersion: z.literal(1),
  id: kitId,
  name: text,
  version: text,
  source: z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('builtin') }),
    /** A package in the project's `node_modules`, with the version installed when it was learned. */
    z.strictObject({ type: z.literal('npm'), package: packageName, version: text }),
    /**
     * A folder of a project's own components. `root` names that project when it is not the folder
     * kitvas runs in; every project path of the kit starts there.
     */
    z.strictObject({ type: z.literal('repo'), root: outsideRoot.optional(), path: projectPath }),
    /** Written by an agent from a Figma file the person opens through their own Figma MCP. */
    z.strictObject({ type: z.literal('figma'), url: z.string().regex(FIGMA_URL) }),
    /** Written by an agent from pages kitvas scanned. */
    z.strictObject({
      type: z.literal('web'),
      urls: z.array(z.string().regex(WEB_URL)).min(1).max(5),
    }),
    /** Written by an agent from images the person gave, copied into `source/images/`. */
    z.strictObject({ type: z.literal('images') }),
    /**
     * Written by an agent from the code of a project folder, in any technology (`path`), or
     * compiled from an installed package, with the version installed when it was compiled
     * (`package`, `version`): exactly one of the two (`kitIssue.codeSourceOneOf`). `root` as in a
     * `repo` source, only beside `path`. `runs`, only beside `path` too: the folder's own files of
     * that framework run in the kit, and no agent writes them.
     */
    z.strictObject({
      type: z.literal('code'),
      root: outsideRoot.optional(),
      path: projectPath.optional(),
      runs: z.literal('vue').optional(),
      package: packageName.optional(),
      version: text.optional(),
      /** Style files drawn with every original, in order: the project's or an installed package's. */
      styles: z.array(relPath).max(12).default([]),
      shell: shellSchema.optional(),
      /** Pages for `kit scan`. */
      urls: z.array(z.string().regex(WEB_URL)).max(5).default([]),
    }),
  ]),
  framework: z.literal('react'),
  runtime: runtimeSchema,
  resolve: resolveSchema.optional(),
  tokens: tokensSchema,
  /** None in a kit still being learned: read, so its tokens can be checked; an issue of the kit. */
  components: z.array(ComponentSchema),
  helpers: z.array(HelperSchema).default([]),
  /** Props every component whose `styling` holds `'styleProps'` takes, with any value. */
  styleProps: z.array(text).max(1000).default([]),
  icons: iconsSchema.optional(),
  /**
   * The widths (CSS px, ascending) from which the kit's layout changes, for per-width values
   * (spec 4c). Without them the editor uses 768 and 1280, the studio's preset widths.
   */
  breakpoints: z.array(z.number().int().min(200).max(4000)).min(1).max(6).optional(),
  gaps: z.array(GapSchema).default([]),
});

export type Kit = Zod.infer<typeof KitSchema>;
export type KitComponent = Kit['components'][number];

/**
 * The module a draft imports the kit's icons from by name (`@acme/icons`); null when the kit's
 * icons are its own component, which a draft imports from `@kit`, or when it has none.
 */
export const iconPackageOf = (kit: Kit): string | null =>
  kit.icons?.source === 'package' ? kit.icons.importPath : null;

/**
 * The names of `imports` (of examples) that come from the kit's icon package: every one that is no
 * component, part or helper of the kit, each once. [] for a kit whose icons come from no package.
 */
export function iconImports(kit: Kit, imports: readonly string[]): string[] {
  if (iconPackageOf(kit) === null) return [];
  const own = new Set([
    ...kit.components.flatMap((component) => [component.name, ...component.parts]),
    ...kit.helpers.map((helper) => helper.name),
  ]);
  return [...new Set(imports)].filter((name) => !own.has(name));
}
export type KitSource = Kit['source'];
/** A kit whose components an agent wrote into its `components/` folder. */
export type WrittenSource = Extract<KitSource, { type: 'figma' | 'web' | 'images' | 'code' }>;

/**
 * Only the `source` of a kit.json, for commands that run before the kit is complete: `kit scan`
 * reads the pages of a kit whose components the tailor agent has not written yet.
 */
export function parseKitSource(raw: unknown, id: string): KitSource {
  const parsed = z.object({ source: KitSchema.shape.source }).safeParse(raw);
  if (parsed.success) return parsed.data.source;
  const first = parsed.error.issues[0];
  const where = first?.path.join('.') || 'kit.json';
  throw new KitvasError('KIT_INVALID', { id, detail: `${where}: ${first?.message ?? ''}` });
}

/**
 * Only the `resolve` of a kit.json, for `kit exports`, which reads a kit before it is complete.
 * `undefined` for a kit without one, and for one the contract refuses (`kit verify` says why).
 */
export function parseKitResolve(raw: unknown): Kit['resolve'] {
  const parsed = z.object({ resolve: resolveSchema.optional() }).safeParse(raw);
  return parsed.success ? parsed.data.resolve : undefined;
}

/**
 * Only the `root` of a kit.json's source, for the store, which reads a kit before it is checked.
 * `undefined` for a kit without one, and for one the contract refuses.
 */
export function kitRoot(kitJson: unknown): string | undefined {
  const parsed = z.object({ source: z.object({ root: outsideRoot }) }).safeParse(kitJson);
  return parsed.success ? parsed.data.source.root : undefined;
}

/** How many of the contract's complaints a refused kit.json names, so one verify run shows most of them. */
const LISTED_ISSUES = 5;

/**
 * Checks raw JSON against the contract. `id` is only used to name the kit in the error, whose detail
 * names up to five places, the first one first: `gaps.0: Unrecognized key: "note"; components.2.props: …`.
 */
export function parseKit(raw: unknown, id: string): Kit {
  const parsed = KitSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  const detail = parsed.error.issues
    .slice(0, LISTED_ISSUES)
    .map((issue) => `${issue.path.map(String).join('.') || 'kit.json'}: ${issue.message}`)
    .join('; ');
  throw new KitvasError('KIT_INVALID', { id, detail });
}
