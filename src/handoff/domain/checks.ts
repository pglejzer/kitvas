// What a hand-off's answer says of a version's checks; `app/checks.ts` reads it.

export type HandoffChecks = {
  state: 'clean' | 'findings' | 'stale' | 'none';
  errors: number;
  warnings: number;
};
