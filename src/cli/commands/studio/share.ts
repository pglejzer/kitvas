// `kitvas share [stop]`: says whether a draft is shared with a link and who is in, or ends it. It
// starts no sharing and prints no link and no code: those go to the page whose click made them.

import { realpathSync } from 'node:fs';
import { KitvasError, loadSettings, type Translate } from '../../../shared/index.ts';
import { CODE_TRIES, type SharingView } from '../../../shared/values/share.ts';
import {
  type LifecycleDeps,
  type StudioCaller,
  sharingNow,
  stopSharing,
} from '../../../studio/index.ts';
import { type Command, defineCommand } from '../../registry.ts';

export type ShareCommandDeps = {
  /** The lifecycle of the studio of `project`, a real path. */
  lifecycle(project: string): LifecycleDeps;
  /** How the studio is called; the real one when absent. */
  call?: StudioCaller | undefined;
};

export type ShareCommandView = SharingView | { stopped: boolean };

function rendered(view: ShareCommandView, t: Translate): string {
  if ('stopped' in view) {
    return t(view.stopped ? 'studio.cli.share.stopped' : 'studio.cli.share.none');
  }
  if (!view.on) return t('studio.cli.share.off');
  const guests = view.guests.map(({ name, state }) =>
    t('studio.cli.share.guest', {
      name,
      state: t(`studio.share.guest.${state}`, { tries: CODE_TRIES }),
    }),
  );
  return [
    t('studio.cli.share.on', { title: view.title, since: view.since }),
    ...(view.ready ? [] : [t('studio.cli.share.waiting')]),
    ...(guests.length === 0 ? [t('studio.cli.share.alone')] : guests),
  ].join('\n');
}

export function createShareCommand(deps: ShareCommandDeps): Command {
  return defineCommand<ShareCommandView>({
    name: 'share',
    summary: 'command.share.summary',
    async run(ctx) {
      const [word, ...rest] = ctx.positionals;
      if (rest.length > 0 || (word !== undefined && word !== 'stop')) {
        throw new KitvasError('USAGE', { detail: ctx.t('studio.cli.share.usage') });
      }
      if (!loadSettings({ home: ctx.home, cwd: ctx.cwd }).workspace.exists) {
        throw new KitvasError('WORKSPACE_MISSING');
      }
      const lifecycle = deps.lifecycle(realpathSync.native(ctx.cwd));
      const client = { lifecycle, call: deps.call };
      return word === 'stop' ? stopSharing(client) : sharingNow(client);
    },
    render: rendered,
  });
}
