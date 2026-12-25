// The value of a form's control. The framework gives it to a class that takes one by a directive of
// its own on the class's element (`[ngModel]`), so it is no input of the class. The copy of such a
// class has it as a prop and an event beside the class's own, and hands both to the class as that
// directive does, or makes that directive for a class that asks for it on a plain field
// (`back/carried/models.ts`).

import type { IrComponent } from './ir.ts';

export const MODEL = 'ngModel';
export const MODEL_CHANGE = 'ngModelChange';

/** `component` with the value's prop and event; as it is when an input of its own has that name. */
export const withModel = (component: IrComponent): IrComponent =>
  component.props.some(({ name }) => name === MODEL)
    ? component
    : {
        ...component,
        props: [...component.props, { name: MODEL, source: MODEL, kind: 'unknown', initial: null }],
        events: [...component.events, { name: MODEL_CHANGE, source: MODEL_CHANGE }],
        state: [...component.state, { prop: MODEL, event: MODEL_CHANGE }],
      };

/** Whether `component` has them (`withModel`): the prop is no input, so no stand gives it. */
export const takesModel = ({ props, stand }: IrComponent): boolean =>
  props.some(({ name }) => name === MODEL) && !Object.hasOwn(stand.gives, MODEL);
