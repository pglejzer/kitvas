// `kitvas link …`: list a draft's links, link an element to another draft, or take a link away.
// The skills write links only through this command (flows design, "The CLI").

import {
  builtIds,
  type LinkProblem,
  latestVersion,
  linkProblem,
  linksNow,
  loadDraft,
  setLink,
} from '../../../drafts/index.ts';
import { KitvasError, type LinkTarget, type Translate } from '../../../shared/index.ts';
import { defineCommand } from '../../registry.ts';
import { type DraftDeps, openDrafts, slugAt } from './draft.ts';

export type LinkRow = { element: string; to: LinkTarget; problem: LinkProblem | null };
export type LinkView =
  | { slug: string; links: LinkRow[] }
  | { slug: string; element: string; to: LinkTarget | null; before: LinkTarget | null };

/** `draft` or `draft#state`. */
export const targetText = (to: LinkTarget): string =>
  to.state === undefined ? to.draft : `${to.draft}#${to.state}`;

function renderView(data: LinkView, t: Translate): string {
  if ('links' in data) {
    if (data.links.length === 0) return t('link.list.none', { slug: data.slug });
    return data.links
      .map((link) =>
        link.problem === null
          ? t('link.list.row', { element: link.element, to: targetText(link.to) })
          : t('link.list.rowBroken', {
              element: link.element,
              to: targetText(link.to),
              problem: t(`link.problem.${link.problem}`),
            }),
      )
      .join('\n');
  }
  return data.to === null
    ? t('link.remove.ok', { slug: data.slug, element: data.element })
    : t('link.set.ok', { slug: data.slug, element: data.element, to: targetText(data.to) });
}

export function createLinkCommand(deps: DraftDeps) {
  return defineCommand<LinkView>({
    name: 'link',
    summary: 'command.link.summary',
    run(ctx) {
      const drafts = openDrafts(deps, ctx);
      const slug = slugAt(ctx, 0);
      const latest = latestVersion(loadDraft(drafts, slug));
      if (ctx.flags.list) {
        const built = builtIds(drafts, slug, latest);
        const links = linksNow(drafts, slug, latest).map((link) => ({
          element: link.current ?? link.element,
          to: link.to,
          problem: linkProblem(drafts, link, built),
        }));
        return { slug, links };
      }
      const [, element, target] = ctx.positionals;
      const { remove, state } = ctx.flags;
      if (element === undefined || (!remove && target === undefined)) {
        throw new KitvasError('USAGE', { detail: ctx.t('link.usage') });
      }
      const to: LinkTarget | null =
        remove || target === undefined
          ? null
          : { draft: target, ...(state === undefined ? {} : { state }) };
      const before = setLink(drafts, slug, element, to, new Date());
      return { slug, element, to, before };
    },
    render: renderView,
  });
}
