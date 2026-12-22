// The part of kitvas that runs inside Claude Code: what it hears of the session. A message written in
// the studio's editor is answered by an agent of the session the person has open (`tunnel/`).

import type { On } from './tunnel/engine.ts';
import { tapped } from './tunnel/feed.ts';
import { TOOLS } from './tunnel/tools.ts';
import { createTunnel, hear, report, run, use, workerOf } from './tunnel/tunnel.ts';

export function register(on: On): void {
  const tunnel = createTunnel();

  on('session.start', async ($, e, next) => {
    const answer = await next(e);
    // Beside the session, never awaited: it ends when the session's clock does.
    if (e.isInteractive) void run($, tunnel).catch(() => undefined);
    return answer;
  });

  for (const tool of TOOLS) {
    on('tool.call', { tool: `mcp__kitvas__${tool.spec.name}` }, async ($, e, next) => {
      const result = await use($, tunnel, tool, e);
      return result === undefined ? next(e) : { result };
    });
  }

  // The person's main talk never picks this agent by itself.
  on('agent.offer', { agent: 'kitvas:editor' }, () => ({ isOffered: false }));

  // Every model response of the session comes through here, the main talk's too.
  on('turn.step', async function* ($, e, next) {
    const worker = workerOf(tunnel, e.agentId);
    if (!worker) return yield* next(e);
    return yield* tapped(next(e), (chunk) => hear($, tunnel, worker, e, chunk));
  });

  on('agent.report', async ($, e, next) =>
    (await report($, tunnel, e)) ? { consumed: 'answered in the studio' } : next(e),
  );
}
