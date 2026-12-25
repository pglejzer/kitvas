// `kitvas-nuxt`: gives an application what Nuxt gives its own, made by Nuxt's own code: its app, a
// router, the public runtime configuration and what the project's plugins provide.

import type { App } from 'vue';
import { createNuxtApp, getNuxtAppCtx, type NuxtApp } from '#app/nuxt';
import { createMemoryHistory, createRouter } from '#build/pages';

type Given = {
  /** The public runtime configuration. */
  config: Record<string, unknown>;
  plugins: ((nuxtApp: NuxtApp) => unknown)[];
};

/** What `use` of an application takes; each application gets a Nuxt app of its own. */
export const nuxt =
  ({ config, plugins }: Given) =>
  (app: App): void => {
    // Where Nuxt looks for the configuration in a page.
    Object.assign(globalThis, { __NUXT__: { config: { public: config, app: { baseURL: '/' } } } });
    const nuxtApp = createNuxtApp({ vueApp: app });
    getNuxtAppCtx().set(nuxtApp, true);

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:all(.*)*', component: { render: () => null } }],
    });
    app.use(router);
    nuxtApp.provide('router', router);
    // Read at each question, so a component is drawn again when the route changes.
    const { currentRoute } = router;
    nuxtApp._route = Object.defineProperties(
      {},
      Object.fromEntries(
        Object.keys(currentRoute.value).map((key) => [
          key,
          { enumerable: true, get: () => currentRoute.value[key] },
        ]),
      ),
    );
    void router.replace('/');

    const provide = (made: unknown): void => {
      const given = (made as { provide?: Record<string, unknown> } | undefined)?.provide ?? {};
      for (const [name, value] of Object.entries(given)) nuxtApp.provide(name, value);
    };
    const tell = (error: unknown): void => console.error(error);
    for (const plugin of plugins) {
      try {
        const made = nuxtApp.runWithContext(() => plugin(nuxtApp));
        // Nuxt waits a turn for each plugin, and the first component is drawn by then.
        if (made instanceof Promise) made.then(provide).catch(tell);
        else provide(made);
      } catch (error) {
        tell(error);
      }
    }
  };
