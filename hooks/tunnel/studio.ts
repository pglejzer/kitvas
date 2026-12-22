// The studios that run on this computer: where each listens, read from the state files they keep in
// the data folder (`src/studio/run/state-file.ts`, `src/shared/env/paths.ts`), and the calls to their
// API. A token goes into the calls only: never into a prompt, a log or an answer.

import type { Engine } from './engine.ts';

export type Studio = { port: number; token: string };

/** What the studio answered, or in words why it did not do what was asked. */
export type Answer = { ok: true; data: unknown } | { ok: false; reason: string };

/** The studio's problem details (`src/studio/http/problem.ts`). */
type Problem = { detail: string; errors?: { pointer: string; detail: string }[] };

/** Longer than the 50 s a wait for a message takes, and than a change that builds and measures. */
const CALL_MS = 60_000;

/** A running studio under its key, the name of its state file. */
export type Found = Studio & { key: string };

/** A state file: the other files of the folder have longer names. */
const STATE_FILE = /^([0-9a-f]{16})\.json$/;

/**
 * Looks for the running studios. A look lists one folder and reads their state files; the pointer
 * to the data folder may come after the session's start, from the hook that installs kitvas.
 */
export function studiosFinder($: Engine): () => Promise<Found[]> {
  const read = (path: string): Promise<string | undefined> =>
    $.fs.read(path).catch(() => undefined);
  let home: string | undefined;
  let folder: string | undefined;
  return async () => {
    home ??= `${(await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))}/.kitvas`;
    folder ??=
      (await $.env.get('KITVAS_DATA_DIR')) || (await read(`${home}/data-dir`))?.trim() || undefined;
    const studios = `${folder ?? `${home}/data`}/studio`;
    const found: Found[] = [];
    for (const { name } of await $.fs.list(studios).catch(() => [])) {
      const key = STATE_FILE.exec(name)?.[1];
      if (key === undefined) continue;
      const state = await read(`${studios}/${name}`);
      if (state === undefined) continue;
      try {
        const { port, token } = JSON.parse(state) as Studio;
        found.push({ key, port, token });
      } catch {
        // A file that is not whole yet: a later look reads it again.
      }
    }
    return found;
  };
}

/** One call of the studio's API; with a body it is a POST. It never throws. */
export async function call(
  $: Engine,
  studio: Studio,
  path: string,
  body?: object,
): Promise<Answer> {
  const origin = `http://127.0.0.1:${studio.port}`;
  const authorization = `Bearer ${studio.token}`;
  try {
    const got = await $.http.fetch(`${origin}/api/v1${path}`, {
      ...(body === undefined
        ? { method: 'GET', headers: { authorization } }
        : {
            method: 'POST',
            headers: { authorization, origin, 'content-type': 'application/json' },
            body: JSON.stringify(body),
          }),
      timeoutMs: CALL_MS,
    });
    const data = JSON.parse(got.text);
    if (got.ok) return { ok: true, data };
    const { detail, errors = [] } = data as Problem;
    return {
      ok: false,
      reason: [detail, ...errors.map((each) => `${each.pointer}: ${each.detail}`)].join('\n'),
    };
  } catch {
    return { ok: false, reason: 'The studio does not answer.' };
  }
}
