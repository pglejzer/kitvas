// `kitvas-vue` in the page where Vue itself draws the original: a component stays Vue's own, and
// what the kit gives the application is kept for the applications that page makes.

const uses: unknown[][] = [];

export const onReact = <C>(component: C): C => component;
/** A composable stays Vue's own too. */
export { onReact as onHook };

export const app: { use(...use: unknown[]): unknown } = {
  use(...use) {
    uses.push(use);
    return app;
  },
};

/** The arguments of each `app.use(...)`, in order. */
export const usesOf = (): unknown[][] => uses;
