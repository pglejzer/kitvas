// How `kitvas handoff env` finds a program on the PATH and asks it for its version (ADR 0097). The
// adapter is `src/handoff/adapters/node-probes.ts`.

export interface Probes {
  /** The file `command` runs on this PATH, or undefined when it is not there. */
  find(command: string): string | undefined;
  /**
   * Runs the file with `args` and no input. `output` is stdout and stderr together, at most 4 KB;
   * a program still running after 5 s is ended and gives `code: null`, as one that cannot start.
   */
  run(path: string, args: readonly string[]): Promise<{ code: number | null; output: string }>;
}
