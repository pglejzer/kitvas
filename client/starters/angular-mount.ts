// How the Angular starter (`angular.ts`) starts the framework and mounts one example: the package's
// own provider functions, no zone library, and each example as the template of a component made for
// it, which can be mounted anew as it stood at rest, or again in what may hold it.

import type * as Core from '@angular/core';
import { EXAMPLE_MARK, SCOPE_MARK } from '../../src/checks/domain/kit/original-page.ts';
import { PROVIDER_NAME } from '../../src/kit/domain/calls/provider-calls.ts';
import type { ReferenceExample } from '../../src/kit/ports/package-reference.ts';
import { boxless } from './boxes.ts';
import { watch } from './data.ts';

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
  /** Takes it and its host off the page. */
  leave(): void;
};

const WHY_MAX = 200;
export const firstLine = (cause: unknown): string => {
  const text = cause instanceof Error ? cause.message : String(cause);
  return (text.split('\n')[0] ?? '').slice(0, WHY_MAX);
};

/**
 * What the package's provider functions give, each called once: each call the project's own code
 * makes of one (`calls`, by the name the package exports it under), made as the project makes it,
 * and each other one that takes no argument, called with none.
 */
export function packageProviders(
  modules: Modules,
  calls: Record<string, () => unknown>,
): Core.EnvironmentProviders[] {
  const functions = new Set(Object.values(calls));
  for (const exported of Object.values(modules)) {
    for (const [name, value] of Object.entries(exported)) {
      const given = typeof value === 'function' && value.length === 0 && PROVIDER_NAME.test(name);
      if (given && !Object.hasOwn(calls, name)) functions.add(value as () => unknown);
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

/**
 * A package whose classes read the framework's router finds one with no routes, when the project
 * has the router (the run bundles it beside the framework then).
 */
export function noRoutes(framework: Modules): Core.EnvironmentProviders[] {
  const make: unknown = framework['@angular/router']?.provideRouter;
  if (typeof make !== 'function') return [];
  return [(make as (routes: unknown[]) => Core.EnvironmentProviders)([])];
}

/**
 * What an example imports a class of the package by: the class, or for one a module of the package
 * declares (one not standalone) the module that exports it, as an application imports it.
 */
export function importable(
  core: Pick<typeof Core, 'isStandalone'>,
  modules: Modules,
  type: Core.Type<object>,
): Core.Type<object> {
  if (core.isStandalone(type)) return type;
  for (const exported of Object.values(modules))
    for (const value of Object.values(exported)) {
      const made: unknown = typeof value === 'function' ? Reflect.get(value, 'ɵmod') : undefined;
      const exports: unknown =
        typeof made === 'object' && made !== null ? Reflect.get(made, 'exports') : undefined;
      const list: unknown = typeof exports === 'function' ? exports() : exports;
      if (Array.isArray(list) && list.includes(type)) return value as Core.Type<object>;
    }
  return type;
}

/**
 * The modules, what one offers under the framework's mark of a private name (`ɵName`) also under its
 * own name, which an example asks for it by.
 */
export const named = (modules: Modules): Modules =>
  Object.fromEntries(
    Object.entries(modules).map(([from, exported]) => {
      const kept = Object.entries(exported).filter(([name]) => name.startsWith('ɵ'));
      return [
        from,
        { ...Object.fromEntries(kept.map(([name, one]) => [name.slice(1), one])), ...exported },
      ];
    }),
  );

/**
 * Takes an example's view away. What the package's own clean-up throws there (it reads an element
 * that never came) is no reason to end the run of the others.
 */
function end(mounted: Core.ComponentRef<object>): void {
  try {
    mounted.destroy();
  } catch {
    // The view is gone from the application before the package's code runs.
  }
}

/** The tag of the component the run makes for an example. */
const EXAMPLE_TAG = 'kv-example';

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
    // What an application gives the package's classes, the example's own component gives them.
    const providers = (example.provides ?? []).map(
      ({ name, from }) => modules[from]?.[name] as Core.Type<object>,
    );
    const made = core.Component({
      // A selector of its own: with the framework's default, a package's component with none
      // would match its element together with it.
      selector: EXAMPLE_TAG,
      standalone: true,
      template: example.markup,
      imports: imports.map((type) => importable(core, modules, type)),
      providers,
    })(class {});
    const drawn = (): Core.ComponentRef<object> => {
      const mounted = core.createComponent(made, {
        environmentInjector: app.injector,
        hostElement: host,
      });
      // Made and not drawn yet: a function each instance holds as a field is watched on it.
      const [own] = imports;
      for (const one of host.querySelectorAll('*')) {
        try {
          const node = core.getDebugNode(one);
          if (own !== undefined && node)
            watch(node.injector.get(own, null, { optional: true }), example.reads);
        } catch {
          // An element the framework cannot answer for holds none.
        }
      }
      mounted.changeDetectorRef.detectChanges();
      // Attached, so what the package changes while the page settles is drawn too.
      app.attachView(mounted.hostView);
      return mounted;
    };
    // Before the first drawing, which makes the calls the example's reads ask for.
    watch(imports[0]?.prototype, example.reads);
    const stood: Standing = {
      host,
      type: imports[0],
      mounted: drawn(),
      again: () => {
        const next = host.nextSibling;
        end(stood.mounted);
        // The framework takes the host off the page with its view: it goes back where it stood.
        document.body.insertBefore(host, next);
        stood.mounted = drawn();
      },
      leave: () => {
        end(stood.mounted);
        host.remove();
      },
    };
    return stood;
  } catch (cause) {
    host.remove();
    return { why: firstLine(cause) };
  }
}

/** The first instance of `type` an element of `elements` holds or stands inside, if any. */
export function instanceIn(
  { core }: { core: typeof Core },
  type: Standing['type'],
  elements: Iterable<Element>,
): object | undefined {
  if (type === undefined) return undefined;
  for (const one of elements) {
    try {
      const node = core.getDebugNode(one);
      const found: unknown = node?.injector.get(type, null, { optional: true });
      if (typeof found === 'object' && found !== null) return found;
    } catch {
      // An element the framework cannot answer for holds none.
    }
  }
  return undefined;
}

/**
 * Each example that may be held (`held`) whose stand (its root, or the parts it stands in with it)
 * has no box with an area (`boxless`), mounted again as `held` gives it, in place of that stand, and
 * marked so (`one.held`). One its own code only hides draws there, and keeps its stand. One that
 * threw where it stood is held too, when what holds it draws it: else it keeps the words it threw.
 * One a service's component holds stands nowhere: the service draws it once the examples are opened.
 */
export function heldAgain(
  core: typeof Core,
  app: Core.ApplicationRef,
  modules: Modules,
  mounted: { example: ReferenceExample; stood: Stood | null; held: boolean }[],
): void {
  for (const one of mounted) {
    const { example, stood } = one;
    if (example.held === undefined || stood === null) continue;
    const threw = 'why' in stood;
    if (!threw) {
      const root = stood.host.querySelector(`[${SCOPE_MARK}]`);
      const stand = [...stood.host.children].find((child) => root !== null && child.contains(root));
      if (!boxless(stand)) continue;
      stood.leave();
    }
    const again = { ...example, ...example.held };
    if (again.service !== undefined) {
      one.example = again;
      one.stood = null;
      continue;
    }
    const holding = mount(core, app, modules, again);
    if (threw) {
      if ('why' in holding) continue;
      if (!instanceIn({ core }, holding.type, holding.host.querySelectorAll('*'))) {
        holding.leave();
        continue;
      }
    }
    one.stood = holding;
    one.held = true;
  }
}
