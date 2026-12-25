// The component IR: a front end writes it from one technology, the back end reads it and writes
// React. No word of the source is in a field or a value, other than in `source` and `definitions`
// texts, in the package's own code its copies carry (`carried`), and in what a run of the real
// package needs: `technology`, `entries` and `stand`.

import type { IrTakes } from './ir-takes.ts';
import type { IrViews } from './ir-views.ts';

/** The kit's class runtime the carried code stands on, by its path from the kit's folder. */
export const CARRIED_RUNTIME = 'components/carried/runtime.js';

/** The name an expression reads the host element's tag by (lower case): `$tag === 'a'`. */
export const HOST_TAG = '$tag';

/**
 * The prop a component a trigger opens gains (`stand.trigger`): true draws the parts its template
 * holds. A component a service draws gains it too (`stand.service`): true is the state the service
 * draws it in. It is no input of the package, so no stand gives it.
 */
export const OPEN_PROP = 'open';

/** The name a kept part's computed member reads that part's own members by (`stand.queried`). */
export const KEPT_ITEM = '$item';

/** The local a template that draws itself reads its context by, each variable under its key (`draw.context`). */
export const CONTEXT = '$context';

export type Ir = {
  source: { package: string; version: string };
  /** The front end that read the package. */
  technology: 'angular';
  /** Every module of the package its users may import (`@tiny/widgets/button`), sorted. */
  entries: string[];
  /** The specifiers of the sheets the package names for the whole of itself: an application imports them. */
  styles: string[];
  /** The provider functions of the package a run of it calls with nothing, each with its module. */
  free: { name: string; from: string }[];
  components: IrComponent[];
  /** The styles of a declaration with nothing to draw (a style loader): every page loads them. */
  sheets: { name: string; css: string }[];
  skipped: { name: string; why: string }[];
  /**
   * Only when a component carries its class (`IrComponent.carried`): the package's own code its
   * copies run, by path from the kit's folder, under `components/carried/`; the runtime is the
   * back end's.
   */
  carried?: { path: string; text: string }[];
};

export type IrComponent = {
  name: string;
  selector: string;
  origin: { file: string; kind: 'component' | 'directive' };
  /** The source offers it to its users (in Angular: an entry point's export list). */
  exported: boolean;
  /** Why it is not compiled (a parse error's first line, or both versions); null when it is. */
  why: string | null;
  host: {
    tags: string[];
    classes: string[];
    attributes: Record<string, string>;
    bound: IrBinding[];
    listeners: IrListener[];
    /**
     * Only when there is some: the directives the framework makes on the host with the class (its
     * host directives, and those its one tag matches), as an element's. The copy makes them too. */
    directives?: Record<string, Record<string, IrExpr>>;
    /** Only when there is some: by tag, of several, the directives that tag alone matches. */
    onTag?: Record<string, string[]>;
    /** Only when there is some: how the host enters and leaves, as an element's `motion`. */
    motion?: IrMotion;
  };
  props: {
    name: string;
    source: string;
    kind: 'boolean' | 'number' | 'string' | 'unknown';
    initial: string | null;
    transformed?: true; // The class holds what a transform of its own makes of the value given.
    /**
     * Only in a copy whose package started the prop at another value under each host tag: the text
     * of that value by each host tag after the first; `initial` holds the first tag's. */
    byTag?: Record<string, string>;
  }[];
  events: { name: string; source: string }[];
  /** For the description only: what the package declares its props and events take. */
  takes?: IrTakes;
  /** Two-way pairs (W38): one value bound both ways. */
  state: { prop: string; event: string }[];
  /**
   * The default slot (`name` null) and the named ones. `outlet`: the default slot is an outlet
   * (rule 10), which draws what the parent builds there; what stands inside the element is never
   * drawn there. `template`: only for a slot of a template the component's user marks by a
   * reference name, which a content query of that name finds: that name. Nothing that stands
   * inside the element is drawn there (`select` is null): its user gives the copy that slot's prop,
   * a node, or a function of the context an outlet gives. */
  slots: { name: string | null; select: string | null; outlet?: true; template?: string }[];
  template: IrNode[];
  styles: string[];
  scoping: 'none' | 'emulated' | 'shadow';
  open: IrOpen[];
  /** Each open member's definition in its class or a base, at most 40 lines, in open order. */
  definitions: { name: string; text: string }[];
  /**
   * Only for a component whose package's own class code answers some of its open members, or writes
   * an input its view reads: those members, the text of `components/<Name>.carried.js` (its copy's
   * class), and the components of the package that code names (`parts`), whose classes it hands too.
   * `made`: only for one whose copy makes its class though it may answer no member: one whose hooks
   * write on the page or make a component, a part such a one may hold, one that may hold a part
   * whose copy makes its class, or one that code makes or a query of a class the copy makes asks
   * for. `makes`: the components its code can make, when it can.
   */
  carried?: { members: string[]; text: string; parts: string[]; made?: true; makes?: string[] };
  /**
   * Only for a component a first view query of whose class keeps the template of its own view (one
   * that asks for the framework's template, or for the reference name of the `<ng-template>` that
   * holds its view): that query's member. The class runtime gives it that template. */
  viewTemplate?: string;
  /** Only when there is some: the classes of the package's pipes its template and host use. */
  pipes?: string[];
  /** For the compiled share: template nodes and bindings in all, and those written with nothing open. */
  counts: { parts: number; written: number };
  /** How the source's own markup stands the component, for a run of the real package. */
  stand: {
    /** The module of `entries` that offers it. */
    from: string;
    /** For each host tag in order (a `div` when none): its selector's opening, without `>`. */
    opens: string[];
    /** For each prop, by its name: the markup before and after the script literal it is given. */
    gives: Record<string, [string, string]>;
    /**
     * The declaration of the package it must stand in, by name: one that gives what it takes (a
     * component that takes no content draws it only once opened, or through a part of the package
     * that takes content and takes that too, which it stands in then), or, for one that takes its
     * template (`template`), the one whose content query asks for it; null when it stands alone.
     */
    inside: string | null;
    /**
     * Only for one that takes what more declarations of the package give than the one it stands in
     * (`inside`) and those that one stands in: the others, by name. It stands in each, too.
     */
    around?: string[];
    /** Only for a directive the template of a component of the package writes: the first, by name. */
    view?: string;
    /**
     * Only for a component that draws nothing its element holds but the templates it asks for by a
     * reference name: the name of the first its view draws. What stands in it stands on that one.
     */
    named?: string;
    /**
     * Only for one whose class cannot stand without a service of the package that no declaration
     * of the package gives: each, by name, with the module that offers it. An application gives
     * such a one, so the run gives it to the example.
     */
    provides?: { name: string; from: string }[];
    /**
     * Only for one whose class cannot stand without the framework's form control on its element
     * (it takes one not as optional): true. The run stands it with a form model.
     */
    controlled?: true;
    /**
     * Only for one that stands alone and takes as optional a token a declaration of the package
     * gives whose content query asks for it, or, when its own view draws nothing, that a component
     * taking content gives: that declaration, by name. The run stands it there when alone it draws
     * nothing. What its class holds of it is a state, null at rest, and a copy that makes its class
     * reads its inputs from the class too.
     */
    holder?: string;
    /**
     * Only for a directive that takes the template it stands on: true. It stands on a template, and
     * what it holds in an element of its own, which is its original.
     */
    template?: true;
    /**
     * Only for one on a template whose parent (`inside`) draws that template only while a boolean
     * input of its own is true: that input, by name. The run stands it in the parent given true.
     */
    shownWhen?: string;
    /** Only for one on a template whose parent, with no such input, a method opens: its name. */
    openedBy?: string;
    /**
     * Only for a component that draws nothing until an input of its own is true (an effect of its
     * code sets a state then, or its class calls the method that opens it, `call`), or whose
     * template is one such component given that input from a prop of its own: that input, or that
     * prop, by name; for one a person's event opens, its open state. Each example sets it true.
     */
    shows?: string;
    /**
     * Only for a component whose class throws when it starts without the first match of a content
     * query: the directive of the package that gives what the query asks for, by name. It holds one,
     * given nothing, in place of its text.
     */
    requires?: string;
    /**
     * Only for a component whose class needs an input that takes a component of the package (one
     * its declaration requires, or one its start throws without): each such prop, by name, with that
     * component's name. The run gives it one that stands beside it.
     */
    refers?: Record<string, string>;
    /**
     * Only for a part the one it stands in asks for in a list that one's start throws without,
     * whose selector has more forms than one: the opening of each other form, without its `>`. It
     * stands beside one of each there, which then holds no part it requires.
     */
    forms?: string[];
    /**
     * Only for a part that holds in its view the column of the container it stands in, which draws
     * rows from definitions: the prop it is named by, the one the column is named by, and the
     * definitions of cells its view holds, by name. It stands in place of that column, named as it.
     */
    asColumn?: { input: string; cells: string[] };
    /**
     * Only for a component whose template is parts it draws somewhere else: the directive of the
     * package a person opens it with, by name, and the prop of that directive that takes it; null
     * when none does, so its parts are drawn where it stands.
     */
    trigger?: { name: string; input: string } | null;
    /**
     * Only for a component whose parts no trigger opens (`trigger` null) that stands in (`inside`)
     * a component that draws nothing of what its element holds: true. The package never puts its
     * element in the page, only its parts, where that component's code draws them. Its copy draws
     * those parts with no element of its own, and it has one tag: its first, for the run's markup.
     */
    alone?: true;
    /**
     * Only for one the run opens by a method of its class, pressing nothing: one with a trigger, or
     * shown by an input (`shows`), whose class declares a method named like the open state that asks
     * for no argument; or one shown by its open state, which a method sets given a person's event,
     * or a number above an input: that method, called with an event made on its own element.
     */
    call?: string;
    /** Only when there is some: its inputs, by name, each example gives a text of their own. */
    texts?: string[];
    /**
     * Only for a component no template draws and the code of another component's class does: the
     * first such component that has an open state, or whose code draws it by default (the fallback
     * of what it hands a call), by name; and for one that draws the template it would stand on in
     * its part (`drawsItsTemplate`): that part; and for one that shows nothing alone, the directive
     * whose class makes it. The run opens that one when it opens, gives it true in each boolean
     * input its view tests before it draws this one (`shownBy`), and finds this one in what it drew. */
    within?: string;
    /**
     * Only for one a service of the package draws: the service, the module that offers it, and its
     * method, given the example's text, its content as a component of the run, in the `member` of an
     * object where it takes one, or an empty list; `settings`: how many objects it requires after,
     * given empty; `set`: what the object holds beside, by member, for the service to pick this one;
     * `texts`: that object's members that take a text or a template, when some do.
     */
    service?: {
      name: string;
      from: string;
      method: string;
      gives: 'text' | 'content' | 'list';
      member?: string;
      set?: Record<string, string>;
      texts?: string[];
      settings?: number;
    };
    /**
     * Only for a component whose class keeps what a stream of a service of the package it injects
     * hands it: the service, by name, the module that offers it, its method whose body feeds that
     * stream, and what the method is given: the example's text, or an object whose members each
     * hold that text or the example's own element. The run calls it in each example.
     */
    fed?: {
      name: string;
      from: string;
      method: string;
      given: 'text' | Record<string, 'text' | 'element'>;
    };
    /**
     * Only for a component that draws a part for each item of a list, from a definition its content
     * holds: that directive, the part it holds, and the prop the list is given by, each by name.
     * One that draws rows of cells from the definitions its content holds has the row drawn for
     * each item as the definition and the cell it draws as the part, and has `rows` and `column`.
     */
    defines?: {
      definition: string;
      part: string;
      data: string;
      /**
       * Each kind of row, in the order of the outlets: its definition, the part it holds (null
       * when none: a plain element), the prop it takes the names of the columns by, the definition
       * of the cells it draws in the column with the part that holds (each null when none), the
       * slot of the outlet it is drawn in, and whether it is drawn for each item of the list, once,
       * or only when the list is empty.
       */
      rows?: {
        definition: string;
        part: string | null;
        columns: string | null;
        cells: { definition: string; part: string } | null;
        slot: string | null;
        drawn: 'each' | 'once' | 'empty';
      }[];
      /** The directive a column is, which holds the definition of each kind of cell. */
      column?: string;
    };
    /**
     * Only for a component whose declaration requires a prop, or whose class throws when it starts
     * without one: each such prop, by name, with the script literal it is given. */
    starts?: Record<string, string>;
    /**
     * Only for a component that draws a part of the package for each item of a list its code fills,
     * and takes a list of objects: that prop, by name, with the script literal of a list of one
     * such object. A part only its view draws is shown in it given that. */
    items?: Record<string, string>;
    /**
     * Only for a component whose content query asks for a component of the package, and whose class
     * sets a member its drawing reads from what that query holds: that component's name. */
    asks?: string;
    /**
     * Only for a component whose content queries keep every match of a component of the package:
     * each such component, by name, in the queries' order. It holds three of the first that stands
     * in it (`keptIn` of `parts-given.ts`). */
    finds?: string[];
    /**
     * Only for a component whose content query asks for a component of the package and whose code
     * or view reads the template that part's view keeps of its content: that part, by name. It
     * draws each part's content where it stands, so it holds three of the part, each with its text.
     */
    drawsTemplatesOf?: string;
    /**
     * Only for a component whose drawing reads a member its code fills, each time what it holds
     * changes, with the parts a content query of it finds of a component of the package: that
     * member, and that component, by name. It holds three of the part, and its copy reads the
     * member from the children of the part's type that it is given. `content`: the part's member
     * that holds its own template of what it is given, so its children; `index`: the part's member
     * the component's code sets to its place among the parts. Each null when there is none.
     */
    queried?: {
      member: string;
      part: string;
      content: string | null;
      index: string | null;
      /**
       * Only when there is some: each member the part's class computes in one expression from the
       * inputs of this component, which it injects, and from its own inputs and `index`. This
       * component's inputs are read as its props, the part's own members as members of `KEPT_ITEM`.
       */
      computed?: Record<string, IrExpr>;
      /**
       * Only in a copy, when there is some: each member the drawing calls on a part that every part
       * of every example held alike in the package's own render, as the view's text of that value.
       */
      held?: Record<string, string>;
    };
  };
};

export type IrBinding = {
  target: 'class' | 'attribute' | 'style' | 'property';
  name: string;
  value: IrExpr;
};

export type IrListener = {
  event: string;
  handler: IrExpr;
  /**
   * Only for a listener on an output of a directive the element makes (`directives`): that
   * directive's class, by name, and the member of its output. The directive's class hears it.
   */
  output?: { directive: string; member: string };
};

/**
 * How an element enters the page and leaves it, each part only when bound: the classes it takes as
 * it enters (`enter`) and as it leaves (`leave`), a text of names or a list, which it holds until
 * its animation ends; and the handlers called then (`onEnter`, `onLeave`), whose `$event` holds the
 * element and a function that ends the motion. A leaving element stays in the page until it ends.
 */
export type IrMotion = { enter?: IrExpr; leave?: IrExpr; onEnter?: IrExpr; onLeave?: IrExpr };

type IrElement = {
  tag: string;
  attributes: Record<string, string>;
  bound: IrBinding[];
  listeners: IrListener[];
  children: IrNode[];
  /**
   * Only for an element the template names: the name of the element itself (`#name`), and each name
   * of a directive on it (`#name="exportName"`) with that directive's class. View queries find and
   * the template's expressions read what each name stands for. */
  ref?: string;
  reads?: Record<string, string>;
  /**
   * Only when there is some: each directive, of the package or of a base, whose selector the
   * element's attributes match, by its class's name, with what the template binds to the inputs
   * of one the package declares that its host does not read, by the input's member. The copy
   * makes the directive's carried class on the element. */
  directives?: Record<string, Record<string, IrExpr>>;
  /** Only when there is some: how the element enters and leaves. */
  motion?: IrMotion;
};

export type IrNode =
  | ({ kind: 'element' } & IrElement)
  | ({ kind: 'component'; name: string } & IrElement)
  | { kind: 'text'; value: string }
  | { kind: 'value'; expr: IrExpr }
  | { kind: 'if'; branches: { test: IrExpr | null; children: IrNode[] }[] }
  /** A loop; `named` gives the loop's own values the names its template reads them by. */
  | {
      kind: 'for';
      item: string;
      of: IrExpr;
      named: Record<string, string>;
      children: IrNode[];
      empty: IrNode[];
    }
  | { kind: 'switch'; on: IrExpr; cases: { test: IrExpr | null; children: IrNode[] }[] }
  | { kind: 'slot'; name: string | null; fallback: IrNode[]; each?: string }
  | { kind: 'fragment'; name: string; children: IrNode[] }
  /**
   * Where a named fragment is drawn. `context`: only for a fragment that draws itself, drawn as a
   * function of its context: the object its outlet gives, which it reads as `CONTEXT`. */
  | { kind: 'draw'; fragment: string; context?: IrExpr }
  /**
   * Where the node a value holds is drawn: a member the class builds, so it is open and look, or a
   * member of one of the template's own values (an item of a loop); or a template the component's
   * user gives (a `slot` read). `context`: only for that last, when its outlet gives a context
   * written as an object: that object, which a template given as a function is called with.
   */
  | { kind: 'outlet'; expr: IrExpr; context?: IrExpr }
  | IrViews
  | { kind: 'unknown'; source: string };

/** The value at rest of an open member that is state; `[]` is a list with nothing in it. */
export type Rest = string | number | boolean | null | readonly [];

export type IrExpr =
  /**
   * `member`: only for what a member holds where the component stands alone, as an ask for a part
   * around it finds none: that member. A copy that makes its class reads it from its instance. */
  | { kind: 'literal'; value: string | number | boolean | null; member?: string }
  /**
   * `tag` is the tag the component's own element is drawn with. `rest` is the value at rest of an
   * open member that is state: known, while how it changes is not. A `slot` read is what the named
   * slot of a template is given (`slots[].template`), a `template` read the fragment of that name as
   * a value. A `this` read is the component's instance; a `pipe` read the instance of the pipe of
   * the package `name` names, made once for the view. */
  | {
      kind: 'read';
      from: 'prop' | 'event' | 'local' | 'open' | 'tag' | 'slot' | 'template' | 'this' | 'pipe';
      name: string;
      rest?: Rest;
    }
  | { kind: 'member'; object: IrExpr; name: string }
  /** A read by a key that is an expression: `items[key]`. */
  | { kind: 'index'; object: IrExpr; key: IrExpr }
  /** A call of a member of the global `Math` that returns the same for the same arguments. */
  | { kind: 'math'; member: string; args: IrExpr[] }
  /** The statements of a handler, run in order: `toggle($event); $event.preventDefault()`. */
  | { kind: 'sequence'; steps: IrExpr[] }
  | { kind: 'call'; callee: IrExpr; args: IrExpr[] }
  | { kind: 'unary'; op: string; arg: IrExpr }
  /** `member`: only for a write (`=`) to a member of the class: its name there; `left` is its read. */
  | { kind: 'binary'; op: string; left: IrExpr; right: IrExpr; member?: string }
  | { kind: 'conditional'; test: IrExpr; yes: IrExpr; no: IrExpr }
  /**
   * An object literal; `{}` is missing each member it is asked for. `entries`: its values, by key.
   * `spreads`: the objects it spreads before its own keys (`{ ...a, ...b, key }`), in order; keys
   * written before a spread stand there as an object of their own.
   */
  | { kind: 'object'; entries?: Record<string, IrExpr>; spreads?: IrExpr[] }
  /** An array literal, its items in order; a `spread` item adds the elements of the list it holds. */
  | { kind: 'array'; items: { value: IrExpr; spread: boolean }[] }
  | { kind: 'unknown'; source: string };

/** A name the template or the host reads that is no prop, event or local of the component. */
export type IrOpen = {
  name: string;
  source: string;
  where: string;
  /** The class or the attribute the binding sets (rule 11); null for any other read. */
  sets: string | null;
  readBy:
    | 'class'
    | 'attribute'
    | 'style'
    | 'property'
    | 'condition'
    | 'list'
    | 'text'
    | 'listener'
    | 'directive';
  /**
   * False for `readBy: 'listener'` and `'directive'` (an input of a directive on the element that
   * its host does not read): both change behaviour, never the look at rest. Also false (rule 11)
   * for a binding of a class or an attribute that no sheet of the component names.
   */
  look: boolean;
};

/**
 * done: nothing open. behaviour: every open entry has `look` false. look: one has `look` true.
 * not-compiled: it has a `why`, or its template is one part the front end could not read.
 */
export type IrState = 'done' | 'behaviour' | 'look' | 'not-compiled';
