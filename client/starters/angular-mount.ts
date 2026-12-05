// How the Angular starter (`angular.ts`) starts the framework and mounts one example: the package's
// own provider functions, no zone library, and each example as the template of a component made for
// it, which can be mounted anew as it stood at rest.

import type * as Core from '@angular/core';
import { EXAMPLE_MARK } from '../../src/checks/domain/kit/original-page.ts';
import type { ReferenceExample } from '../../src/kit/ports/package-reference.ts';

/** Bundled modules by the name they are imported under. */
export type Modules = Record<string, Record<string, unknown>>;
/**
 * Where an example stands, the class its values are read from and what the run mounted there, or
 * the package's own words when it did not mount.
 */
export type Stood = Standing | { why: string };
export type Standing = {
  host: Element;
  type: Core.Type<object> | undefined;
  mounted: Core.ComponentRef<object>;
  /** Mounts it anew on its host, as it stood at rest: what was done to it since is gone. */
  again(): void;
};

const WHY_MAX = 200;
export const firstLine = (cause: unknown): string => {
  const text = cause instanceof Error ? cause.message : String(cause);
  return (text.split('\n')[0] ?? '').slice(0, WHY_MAX);
};

/** What each provider function of the package that takes no argument gives, each called once. */
export function packageProviders(modules: Modules): Core.EnvironmentProviders[] {
  const functions = new Set<() => unknown>();
  for (const exported of Object.values(modules)) {
    for (const [name, value] of Object.entries(exported)) {
      if (typeof value === 'function' && value.length === 0 && /^provide[A-Z]/.test(name)) {
        functions.add(value as () => unknown);
      }
    }
  }
  return Array.from(functions, (give) => give() as Core.EnvironmentProviders);
}

/** The run's page loads no zone library: a framework that runs on one by default is told not to. */
export function noZone(core: object): Core.EnvironmentProviders[] {
  const names = ['provideZonelessChangeDetection', 'provideExperimentalZonelessChangeDetection'];
  for (const name of names) {
    const make: unknown = Reflect.get(core, name);
    if (typeof make === 'function') return [(make as () => Core.EnvironmentProviders)()];
  }
  return [];
}

/** One example in a host of its own, as the template of a component made for it. */
export function mount(
  core: typeof Core,
  app: Core.ApplicationRef,
  modules: Modules,
  example: ReferenceExample,
): Stood {
  const host = document.body.appendChild(document.createElement('div'));
  host.setAttribute(EXAMPLE_MARK, example.key);
  try {
    // The component first, then each part it stands in.
    const imports = example.imports.map(
      ({ name, from }) => modules[from]?.[name] as Core.Type<object>,
    );
    const made = core.Component({ standalone: true, template: example.markup, imports })(class {});
    const drawn = (): Core.ComponentRef<object> => {
      const mounted = core.createComponent(made, {
        environmentInjector: app.injector,
        hostElement: host,
      });
      mounted.changeDetectorRef.detectChanges();
      // Attached, so what the package changes while the page settles is drawn too.
      app.attachView(mounted.hostView);
      return mounted;
    };
    const stood: Standing = {
      host,
      type: imports[0],
      mounted: drawn(),
      again: () => {
        const next = host.nextSibling;
        stood.mounted.destroy();
        // The framework takes the host off the page with its view: it goes back where it stood.
        document.body.insertBefore(host, next);
        stood.mounted = drawn();
      },
    };
    return stood;
  } catch (cause) {
    host.remove();
    return { why: firstLine(cause) };
  }
}
