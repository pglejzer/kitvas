// What the agents of one message say while they work: gathered from the streams of their responses,
// for the studio to show live (`HeardAllSchema` of `src/studio/api/requests/team-schemas.ts`).

import type { Chunk, TurnStep } from './engine.ts';

/** The most characters of one part's words in a post (`MAX_SAID` of the studio). */
const MAX_SAID = 8_000;

/** `said` and `tokens` hold what no post carried yet. */
type Heard = {
  said: string;
  tokens: number | null;
  /** All output tokens so far. */
  output: number;
  /** The response the last words are of. */
  last: TurnStep | null;
};

/** By part. */
export type Feed = Map<number, Heard>;

type Item = { part: number; said?: string; tokens?: number };

export function gather(feed: Feed, part: number, response: TurnStep, chunk: Chunk): void {
  const heard = feed.get(part) ?? { said: '', tokens: null, output: 0, last: null };
  feed.set(part, heard);
  if (chunk.kind === 'text' || chunk.kind === 'thinking') {
    if (chunk.text === '') return;
    const isNew = heard.last !== null && heard.last !== response;
    heard.said += `${isNew ? '\n\n' : ''}${chunk.text}`;
    heard.last = response;
  } else if (chunk.kind === 'stop' && chunk.usage !== null) {
    const { usage } = chunk;
    heard.output += usage.output_tokens;
    heard.tokens =
      usage.input_tokens +
      usage.cache_read_input_tokens +
      usage.cache_creation_input_tokens +
      heard.output;
  }
}

const isNews = ({ said, tokens }: Heard): boolean => said !== '' || tokens !== null;

export const hasNews = (feed: Feed): boolean => [...feed.values()].some(isNews);

/** Takes out what one post carries; what is over its limit stays for the next. */
export function takeNews(feed: Feed): Item[] {
  return [...feed].flatMap(([part, heard]) => {
    if (!isNews(heard)) return [];
    const { said, tokens } = heard;
    heard.said = said.slice(MAX_SAID);
    heard.tokens = null;
    return [
      {
        part,
        ...(said === '' ? {} : { said: said.slice(0, MAX_SAID) }),
        ...(tokens === null ? {} : { tokens }),
      },
    ];
  });
}

/** The same stream, with each chunk heard on its way. */
export async function* tapped(
  steps: AsyncGenerator<Chunk, unknown, void>,
  onChunk: (chunk: Chunk) => void,
): AsyncGenerator<Chunk, unknown, void> {
  try {
    for (;;) {
      const got = await steps.next();
      if (got.done) return got.value;
      onChunk(got.value);
      yield got.value;
    }
  } finally {
    // Left early, the stream beneath ends too.
    await steps.return(undefined);
  }
}
