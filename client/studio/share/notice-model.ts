// What the notice before a sharing allows, apart from the page: when Start may be pressed, and the
// command that installs the tunnel's program.

import type { ToolView } from '../../../src/shared/values/share.ts';

/**
 * What Start still needs: a found program, which alone can open a tunnel, then the person's tick.
 * A name under `studio.share.`, none when nothing is missing.
 */
export function startNeeds(
  tool: ToolView | undefined,
  confirmed: boolean,
): 'tool.needed' | 'confirm.needed' | undefined {
  if (!tool?.found) return 'tool.needed';
  return confirmed ? undefined : 'confirm.needed';
}

/** The command that installs the program on `system`; none for a system without one. */
export const commandFor = (tool: ToolView, system: ToolView['system']): string | undefined =>
  tool.commands.find((one) => one.system === system)?.command;
