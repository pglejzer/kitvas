// A theme's attributes on the page's root and body (ADR 0083, ADR 0114): what a design system's
// own switch needs, such as `data-acme-scheme="dark"`, while that theme shows, and none of another
// theme's. A system that resolves its variables on the root reads them there; a provider that
// writes its own scheme attribute on the root at mount still leaves the body's. `data-state` and
// `data-opt-*` on the root are never touched. `class` names classes, added and taken off one by
// one, so the classes others put on either element stay.

/** Theme id to the attributes it sets; only the themes that have some. */
export type ThemeAttributes = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** The part of an element a theme is written to: `document.documentElement`, `document.body`. */
export type ThemeTarget = {
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  readonly classList: { add(...tokens: string[]): void; remove(...tokens: string[]): void };
};

export type ThemeSwitch = {
  /** Every target carries the attributes of theme `id` and of no other; none for `undefined`. */
  show(id: string | undefined): void;
  /** A new build's themes take the place of the old ones; the next `show` writes them. */
  use(next: ThemeAttributes): void;
};

const NONE: Readonly<Record<string, string>> = Object.freeze({});

const classes = (value: string): string[] => value.split(/\s+/).filter((name) => name !== '');

export function createThemeSwitch(
  targets: readonly ThemeTarget[],
  first: ThemeAttributes,
): ThemeSwitch {
  let themes = first;
  let shown = NONE;
  return {
    show(id) {
      const next = (id !== undefined && Object.hasOwn(themes, id) ? themes[id] : NONE) ?? NONE;
      if (next === shown) return;
      for (const target of targets) {
        // All of the old ones off first, so a class both themes name is on at the end.
        for (const [name, value] of Object.entries(shown)) {
          if (name === 'class') target.classList.remove(...classes(value));
          else if (next[name] === undefined) target.removeAttribute(name);
        }
        for (const [name, value] of Object.entries(next)) {
          if (name === 'class') target.classList.add(...classes(value));
          else target.setAttribute(name, value);
        }
      }
      shown = next;
    },
    use(next) {
      themes = next;
    },
  };
}
