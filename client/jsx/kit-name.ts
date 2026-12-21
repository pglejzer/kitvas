// The export name of a kit component, from the kit the bundle's entry puts on `globalThis`
// (`__KITVAS_KIT__`). The JSX runtime names the kit components a page draws with it, and the
// catalog's context reader the kit component above a provider.

const scope = globalThis as { __KITVAS_KIT__?: Record<string, unknown> };
let kitNames: Map<unknown, string> | undefined;

/** The export name of a kit component, once the entry has put the kit on `globalThis`. */
export function kitName(type: unknown): string | undefined {
  if (!kitNames) {
    const kit = scope.__KITVAS_KIT__;
    if (!kit) return undefined;
    const exports = Object.entries(kit);
    kitNames = new Map();
    // A part of an export (`Menu.Item`) is named after it; a value that is an export keeps its name.
    for (const [name, value] of exports) {
      if (typeof value !== 'function' && (typeof value !== 'object' || value === null)) continue;
      // Data properties only: a design system may define an accessor (a warning) on a component.
      for (const [part, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(value))) {
        if (!descriptor.enumerable || !('value' in descriptor)) continue;
        const inner: unknown = descriptor.value;
        const isComponent =
          typeof inner === 'function' || (typeof inner === 'object' && inner !== null);
        if (/^[A-Z]/.test(part) && isComponent) kitNames.set(inner, `${name}.${part}`);
      }
    }
    for (const [name, value] of exports) kitNames.set(value, name);
  }
  return kitNames.get(type);
}

/** The other export names of the value exported under `name`; none for a part (`Menu.Item`). */
export function kitAliases(name: string): string[] {
  const kit = scope.__KITVAS_KIT__;
  const value = kit?.[name];
  if (kit === undefined || value === undefined) return [];
  return Object.keys(kit).filter((other) => other !== name && kit[other] === value);
}
