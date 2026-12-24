import { h, inject, ref, render } from 'vue';

const NOTICES = Symbol('tiny-notices');

/** What the plugin keeps for every caller. */
export function provideNotices(app) {
  const count = ref(0);
  const add = () => {
    count.value += 1;
  };
  app.provide(NOTICES, { count, add });
}

export function useTinyNotices() {
  const notices = inject(NOTICES);
  if (!notices) throw new Error('The plugin is not installed.');
  return notices;
}

/** Draws a line of its own at the end of the page; what it answers takes the line away. */
export function tinyNotify(text) {
  const host = document.createElement('div');
  document.body.append(host);
  render(h('p', { class: 'tw-notify', role: 'status' }, text), host);
  return () => {
    render(null, host);
    host.remove();
  };
}
