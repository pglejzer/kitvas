// The form's value a copy is given, by a page or by the template that draws it (`form-model.ts`), as
// the class runtime (`runtime.ts`) hands it on. In the framework a form's directive on the copy's
// element finds the class drawn there, a value accessor, and speaks to it by the methods every
// accessor has: `registerOnChange` with what hears its value, `registerOnTouched`, and `writeValue`
// with each value it is given, after which the view is checked. The copy does the same, whatever the
// accessor is. It never tells one that it is disabled: it stands as its own inputs say. A class on a
// plain field of the page that is no accessor asks for the form's directive there instead: the copy
// makes that one with it (`formed`). A form's directive made on a plain field is given an accessor
// of that field (`fielded`), and one made on a copy the class of that copy: the framework's own ask
// for theirs as they start, which the runtime gives none. Part of the runtime's one script:
// `changed`, `constructed`, `ended`, `givenAgain`, `guarded`, `instances`, `later`, `placed`,
// `placedOn` and `run` are the runtime's.

/** The models' part of the class runtime's script. */
export const MODELS = `/** By each accessor: the value its copy was given last (given), what the accessor holds (held), and what hears it (heard). */
const models = new WeakMap();

/**
 * The class of a copy made on node (constructed). Where the copy is given a form's value (model) and
 * its class asks for the form's directive on its element (carried.form), that one is made there
 * before it, given the value and what hears it, and ends with it; not where the view that draws the
 * copy made its own there.
 */
function formed(carried, model, node, redraw, parents) {
  const type = carried.directives[carried.form];
  const own = placed.get(node) ?? new Map();
  if (model === undefined || type === undefined || own.has(type)) return constructed(carried, node, redraw, parents);
  const form = placedOn(carried, null, carried.form, node, { model: model.ngModel }, { update: model.onNgModelChange }, []);
  placed.set(node, own.set(type, form));
  const made = constructed(carried, node, redraw, parents);
  made.form = form;
  made.ends.add(() => ended(form));
  return made;
}

/**
 * The form's value of a copy at a drawing of it: its class (the accessor) is told value once its first
 * hooks ran, then each other value the copy is given that it does not hold, and heard is told each
 * value it reports. One whose class asks for the form's directive hands both to the one made with it
 * (formed), which writes the value a moment later: the copies draw again after that.
 */
function modeled(holder, { ngModel: value, onNgModelChange: heard }) {
  if (holder.carried.form !== undefined) {
    if (holder.form?.instance && givenAgain(holder.form, { model: value }, { update: heard })) later(changed);
    return;
  }
  const accessor = holder.instance;
  const model = models.get(accessor) ?? {};
  model.heard = heard;
  if (!models.has(accessor)) {
    models.set(accessor, model);
    const report = (next) => {
      model.held = next;
      model.heard?.(next);
    };
    run(accessor, 'registerOnChange', [report]);
    run(accessor, 'registerOnTouched', [() => undefined]);
  }
  if ('given' in model && Object.is(model.given, value)) return;
  model.given = value;
  if ('held' in model && Object.is(model.held, value)) return;
  model.held = value;
  later(() => {
    run(accessor, 'writeValue', [value]);
    changed();
  });
}

/** What a form's directive says to an accessor, besides what hears that a person left it. */
const SAID = ['writeValue', 'setDisabledState', 'registerOnChange'];

/**
 * The directive of holder, just made on node, given an accessor of node where it holds none (null).
 * That of a field a person types in or ticks writes the field, and reports what a person
 * gives it and that they left it, after each of which the copies draw again, as the framework's
 * hears both on the field. Any other element's is the class of the copy drawn there, made a moment
 * after the directive (asParent): it is told then what the directive says, and the copies draw again
 * after it reports that a person left it. Where the view gives the copy its value itself (modeled),
 * that report is all it is told of.
 */
function fielded(holder, node) {
  if (holder.instance.valueAccessor !== null) return;
  if (!node.matches?.('input:not([type="radio"]), textarea')) {
    const told = (name) => (value) =>
      later(() => {
        const own = instances.get(node);
        if (own === undefined || (models.has(own) && name !== 'registerOnTouched')) return;
        run(own, name, [value]);
        changed();
      });
    holder.instance.valueAccessor = {
      ...Object.fromEntries(SAID.map((name) => [name, told(name)])),
      registerOnTouched(report) {
        told('registerOnTouched')(() => {
          report();
          changed();
        });
      },
    };
    return;
  }
  const [member, event] = node.type === 'checkbox' ? ['checked', 'change'] : ['value', 'input'];
  const hears = (name, work) => {
    const heard = () => {
      guarded(work);
      changed();
    };
    node.addEventListener(name, heard);
    holder.ends.add(() => node.removeEventListener(name, heard));
  };
  holder.instance.valueAccessor = {
    writeValue(value) {
      node[member] = value ?? '';
    },
    registerOnChange(report) {
      hears(event, () => report(node[member]));
    },
    registerOnTouched(report) {
      hears('blur', report);
    },
  };
}`;
