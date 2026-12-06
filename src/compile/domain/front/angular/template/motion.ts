// An element's motion as a template writes it (`IrMotion`): the classes it takes as it enters and as
// it leaves, bound or written plain, and the handlers called then. `template.ts` reads the bindings
// and the listeners; this file names them and gathers what they give.

import type { IrBinding, IrExpr, IrListener, IrMotion } from '../../../ir.ts';

/** A binding or a listener of entering or leaving: a part of its element's motion. */
export type Motion = { motion: keyof IrMotion; value: IrExpr };

/** The side each name of entering or leaving stands for. */
export const MOTION_SIDES = new Map<string, 'enter' | 'leave'>([
  ['animate.enter', 'enter'],
  ['animate.leave', 'leave'],
]);

/**
 * An element's plain attributes, by name, without those of entering or leaving: their classes,
 * written plain, are its motion (`stated`).
 */
export function statedMotion(attributes: readonly { name: string; value: string }[]): {
  attributes: Record<string, string>;
  stated: Motion[];
} {
  const kept: Record<string, string> = {};
  const stated: Motion[] = [];
  for (const { name, value } of attributes) {
    const side = MOTION_SIDES.get(name);
    if (side === undefined) kept[name] = value;
    else stated.push({ motion: side, value: { kind: 'literal', value } });
  }
  return { attributes: kept, stated };
}

/** The motion bindings and listeners give: undefined when none is one of entering or leaving. */
export function motionOf(
  read: readonly (IrBinding | IrListener | Motion | { directive: string })[],
): IrMotion | undefined {
  const motion: IrMotion = {};
  for (const one of read) if ('motion' in one) motion[one.motion] = one.value;
  return Object.keys(motion).length === 0 ? undefined : motion;
}
