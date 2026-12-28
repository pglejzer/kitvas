// Why a package's code did not run in the offline page: data, kept in the kit's record and shown as
// it is. Both runs of a package say it the same way.

import { KitvasError } from '../../../shared/index.ts';

/** The page run without a walk: from the blank page to what the code leaves there. */
export const RUN_MS = 60_000;

export const WHY = {
  noBrowser: 'no browser',
  notInstalled: (name: string) => `${name} is not installed in the project (npm install ${name})`,
  sheet: (detail: string) => `a sheet of the kit did not compile: ${detail}`,
  bundle: (line: string) => `the package did not bundle: ${line}`,
  start: (line: string) => `the package did not start: ${line}`,
  late: `the package did not settle in ${RUN_MS / 1000} s`,
  noAnswer: 'the page gave no answer kitvas can read',
};

/** The first line of an error's words: a stack or a call log follows it. */
export const firstLine = (error: unknown): string => {
  const text = error instanceof Error ? error.message : String(error);
  return text.split('\n')[0]?.trim() ?? '';
};

/** The reason of a run that threw: no browser could start, or the package did not. */
export const whyThrown = (error: unknown): string =>
  error instanceof KitvasError && error.code === 'BROWSER_MISSING'
    ? WHY.noBrowser
    : WHY.start(firstLine(error));
