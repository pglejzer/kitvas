// What `client/vue/nuxt.ts` takes of the project's own Nuxt and of the router that comes with it, which
// kitvas does not have. `src/render/adapters/nuxt-names.ts` says where the two names lead.

declare module '#app/nuxt' {
  import type { App } from 'vue';
  export type NuxtApp = {
    /** What `useRoute` answers. */
    _route: object;
    /** Gives `value` as `$<name>` to templates and to who asks for the app. */
    provide(name: string, value: unknown): void;
    runWithContext(run: () => unknown): unknown;
  };
  export function createNuxtApp(options: { vueApp: App }): NuxtApp;
  /** What answers `useNuxtApp` outside a component; it takes a second app only to `replace` the first. */
  export function getNuxtAppCtx(): { set(nuxtApp: NuxtApp, replace: boolean): void };
}

declare module '#build/pages' {
  import type { App } from 'vue';

  type Router = {
    install(app: App): void;
    currentRoute: { value: Record<string, unknown> };
    replace(path: string): Promise<unknown>;
  };
  export function createMemoryHistory(): object;
  export function createRouter(options: {
    history: object;
    routes: { path: string; component: { render(): null } }[];
  }): Router;
}
