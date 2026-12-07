// Source text for the kit's providers in a generated entry: their imports and the tags that wrap
// the rendered tree, the first provider outermost. Every specifier and export name is quoted with
// JSON.stringify or checked against a name pattern; nothing from kit.json is pasted as code.

/** A provider prop whose value is an export of a module: `theme={theme}` from the project's theme. */
export type MountBinding = { prop: string; from: string; name: string };

/** What a provider takes while one theme shows, over its own props (ADR 0106). */
export type MountThemeProps = {
  theme: string;
  props: Record<string, string>;
  bindings: MountBinding[];
};

export type MountProvider = {
  /** Import path: `@kit`, a package, or an absolute path the caller made of a project path. */
  from: string;
  name: string | undefined;
  isDefault: boolean;
  /** String props passed to the provider. */
  props: Record<string, string>;
  /** Props bound to module exports; `from` follows the same rule as the provider's. */
  bindings?: MountBinding[] | undefined;
  /** Props per theme other than the default, in the kit's order. */
  themes?: MountThemeProps[] | undefined;
};

export type ProviderSource = {
  /** One import line per provider (`Provider0`, …) and per binding (`Binding0_0`, …). */
  imports: string[];
  /** Opening tags, outermost first. */
  open: string;
  /** Closing tags, innermost first. */
  close: string;
};

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
/** JSX attribute names: an identifier, dashes allowed (`aria-label`). */
const ATTRIBUTE = /^[A-Za-z_$][\w$-]*$/;

/** An export name as an import clause writes it; other text becomes a quoted name (ES2022). */
const exportName = (name: string): string => (IDENTIFIER.test(name) ? name : JSON.stringify(name));

/**
 * Prop name to its value as code: string props quoted, bindings imported under `local`. Imports go
 * to `imports`; a name that is no attribute is left out.
 */
function propValues(
  props: Record<string, string>,
  bindings: readonly MountBinding[],
  local: (place: number) => string,
  imports: string[],
): Map<string, string> {
  const values = new Map<string, string>();
  for (const [name, value] of Object.entries(props)) {
    if (ATTRIBUTE.test(name)) values.set(name, JSON.stringify(value));
  }
  for (const [place, binding] of bindings.entries()) {
    if (!ATTRIBUTE.test(binding.prop)) continue;
    const bound = local(place);
    imports.push(
      `import { ${exportName(binding.name)} as ${bound} } from ${JSON.stringify(binding.from)};`,
    );
    values.set(binding.prop, bound);
  }
  return values;
}

/**
 * The provider's tags and imports. `theme` is code that gives the id of the theme that shows; with
 * it, a prop a theme sets takes that theme's value while it shows (`theme === "dark" ? … : …`).
 * Without it every theme's module is still imported, so a build finds a wrong one.
 */
export function providerSource(providers: MountProvider[], theme?: string): ProviderSource {
  const imports: string[] = [];
  const open = providers
    .map((provider, index) => {
      const local = `Provider${index}`;
      const from = JSON.stringify(provider.from);
      imports.push(
        provider.isDefault || !provider.name
          ? `import ${local} from ${from};`
          : `import { ${exportName(provider.name)} as ${local} } from ${from};`,
      );
      const own = propValues(
        provider.props,
        provider.bindings ?? [],
        (place) => `Binding${index}_${place}`,
        imports,
      );
      const themed = (provider.themes ?? []).map((one, at) => ({
        id: JSON.stringify(one.theme),
        values: propValues(
          one.props,
          one.bindings,
          (place) => `Theme${index}_${at}_${place}`,
          imports,
        ),
      }));
      const names = new Set(own.keys());
      if (theme !== undefined)
        for (const one of themed) for (const name of one.values.keys()) names.add(name);
      const props = [...names].map((name) => {
        let value = own.get(name) ?? 'undefined';
        if (theme !== undefined) {
          for (const one of [...themed].reverse()) {
            const set = one.values.get(name);
            if (set !== undefined) value = `${theme} === ${one.id} ? ${set} : ${value}`;
          }
        }
        return ` ${name}={${value}}`;
      });
      return `<${local}${props.join('')}>`;
    })
    .join('');
  const close = providers
    .map((_, index) => `</Provider${index}>`)
    .reverse()
    .join('');
  return { imports, open, close };
}
