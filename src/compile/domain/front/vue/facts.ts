// What a run of a Vue package's modules tells of it: its components, what an
// application gives it and what a person calls.

export type VueFacts = {
  /** Each component an entry exports, once, under the first module that exports it, in export order. */
  components: {
    name: string;
    from: string;
    /** The name `from` exports it under: `name` for most, `default` or another spelling for some. */
    exported: string;
    /** Every prop it declares at run time, its `extends` and `mixins` counted, as declared, with the names of the constructors it takes; '' where it names none. */
    props: { name: string; types: string[]; required: boolean }[];
    /** The names of those its `extends` and `mixins` declare. */
    inherited: string[];
    /** The defaults that are plain values. */
    defaults: Record<string, string | number | boolean>;
    /** The slots its code draws by a name written out, its `extends` and `mixins` counted; `*` when it may draw any. */
    slots: string[];
    /** Every event it declares (`emits`), its `extends` and `mixins` counted, as declared. */
    events: string[];
  }[];
  /** What an application must install: an export with `install`, or a function that makes such (`make`), whose install does more than register components and directives. */
  plugins: { from: string; exported: string; make: boolean }[];
  /** The attributes these put on the page's root and body: the package's styles may read them. */
  shell?: { html: Record<string, string>; body: Record<string, string> } | undefined;
  /** What a person calls, each once: a composable (`hook`), or a function a plugin of the package puts on the application's global properties. */
  calls: { from: string; exported: string; kind: 'hook' | 'function' }[];
  /** Exports that look like a component and are left out, with why. */
  skipped: { name: string; why: string }[];
};
