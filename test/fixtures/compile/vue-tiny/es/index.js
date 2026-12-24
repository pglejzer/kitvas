export * from './components/index.js';

/** What an application installs: the theme every badge reads. */
export function createWidgets(options = {}) {
  return {
    install(app) {
      app.provide('tiny-theme', options.theme ?? 'light');
    },
  };
}
