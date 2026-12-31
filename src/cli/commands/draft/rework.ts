// `kitvas rework …`: start a better version of a page from its address, screenshots or a Figma
// frame (the original is captured into the draft's `before/`), propose what it must keep, save its
// pictures and keep a module of it as a pattern of the project.

import { resolve } from 'node:path';
import {
  type ProtectedItem,
  proposeProtected,
  type ReworkSourceInput,
  reworkBefore,
  type SavePatternInput,
  type SavePicturesInput,
  type SavePicturesResult,
  type StartReworkInput,
  type StartReworkResult,
} from '../../../checks/index.ts';
import { type DraftStore, markWriting } from '../../../drafts/index.ts';
import type { KitStore } from '../../../kit/index.ts';
import { KitvasError, type Translate } from '../../../shared/index.ts';
import { columns } from '../../output/columns.ts';
import { type Command, type CommandContext, defineCommand } from '../../registry.ts';
import { projectKitId } from '../kit/project-kit.ts';
import { openDrafts, slugAt } from './draft.ts';

export type ReworkCommandDeps = {
  draftsAt(cwd: string): DraftStore;
  kits: KitStore;
  /** `rework new`: the checks module's startRework, with its browser, files and address lookup. */
  start(project: string, input: StartReworkInput, t: Translate): Promise<StartReworkResult>;
  /** `rework images`: the checks module's savePictures, with its browser and files. */
  images(project: string, input: SavePicturesInput, t: Translate): Promise<SavePicturesResult>;
  /** `rework pattern`: the checks module's savePattern, with its files. */
  pattern(input: SavePatternInput, t: Translate): { name: string; path: string };
};

export type ReworkView =
  | ({ view: 'new' } & StartReworkResult)
  | ({ view: 'images' } & SavePicturesResult)
  | { view: 'pattern'; slug: string; name: string; path: string }
  | {
      view: 'propose';
      slug: string;
      items: ProtectedItem[];
      unfound: ProtectedItem[];
      acts: string[];
    };

const usage = (ctx: CommandContext, key: string, params: Record<string, string> = {}) =>
  new KitvasError('USAGE', { detail: ctx.t(key, params) });

/** Exactly one source: one `--url`, one or more `--image`, or `--figma-image` with `--note`. */
function sourceOf(ctx: CommandContext): ReworkSourceInput {
  const { url, image, figmaImage, note, allowPrivate } = ctx.flags;
  const given = [url.length > 0, image.length > 0, figmaImage !== undefined].filter(Boolean);
  const [page] = url;
  if (given.length !== 1 || url.length > 1 || (figmaImage === undefined) !== (note === undefined)) {
    throw usage(ctx, 'rework.usage.source');
  }
  const at = (file: string): string => resolve(ctx.cwd, file);
  if (page !== undefined) return { type: 'url', url: page, allowPrivate };
  if (figmaImage !== undefined && note !== undefined) {
    return { type: 'figma', image: at(figmaImage), note: at(note) };
  }
  return { type: 'image', images: image.map(at) };
}

function renderView(data: ReworkView, t: Translate): string {
  switch (data.view) {
    case 'new': {
      const { before } = data;
      return [
        t('rework.new.created', { slug: data.draft.slug, path: data.path }),
        before.measured
          ? t('rework.new.measured', {
              inventory: before.inventory,
              problems: before.problems,
              pictures: before.pictures,
              modules: before.modules,
            })
          : t('rework.new.read', { slug: data.draft.slug }),
        ...(before.widths?.length
          ? [t('rework.new.widths', { widths: before.widths.join(', ') })]
          : []),
      ].join('\n');
    }
    case 'images':
      return [
        t('rework.images.done', {
          saved: data.saved.length,
          slug: data.slug,
          version: data.version,
          left: data.left.length,
        }),
        ...data.saved.map((one) => t('rework.images.saved', one)),
        ...data.left.map((one) => t('rework.images.left', one)),
      ].join('\n');
    case 'pattern':
      return t('rework.pattern.saved', { name: data.name, path: data.path });
    case 'propose': {
      const { items, unfound, acts } = data;
      if (items.length === 0 && unfound.length === 0 && acts.length === 0) {
        return t('rework.propose.empty', { slug: data.slug });
      }
      const rows = (list: ProtectedItem[]): string[] =>
        columns(
          list.map((item) => [
            `  ${item.id}`,
            item.kind,
            item.find,
            ...(item.widths
              ? [t('rework.propose.widths', { widths: item.widths.join(', ') })]
              : []),
          ]),
        );
      return [
        ...(items.length > 0
          ? [t('rework.propose.head', { slug: data.slug, count: items.length }), ...rows(items)]
          : []),
        ...(unfound.length > 0
          ? [t('rework.propose.unfound', { count: unfound.length }), ...rows(unfound)]
          : []),
        ...(acts.length > 0
          ? [t('rework.propose.acts', { count: acts.length }), ...acts.map((name) => `  ${name}`)]
          : []),
      ].join('\n');
    }
  }
}

export function createReworkCommand(deps: ReworkCommandDeps): Command {
  return defineCommand<ReworkView>({
    name: 'rework',
    summary: 'command.rework.summary',
    async run(ctx) {
      const sub = ctx.positionals[0];
      const drafts = openDrafts({ draftsAt: deps.draftsAt, kits: deps.kits }, ctx);
      switch (sub) {
        case 'new': {
          const slug = slugAt(ctx, 1);
          const source = sourceOf(ctx);
          const kit = ctx.flags.kit ?? projectKitId(deps.kits, ctx);
          const input = { slug, title: ctx.flags.title ?? slug, kit, source };
          const started = await deps.start(ctx.cwd, input, ctx.t);
          markWriting(drafts, slug, 1);
          return { view: 'new', ...started };
        }
        case 'images': {
          const slug = slugAt(ctx, 1);
          const saved = await deps.images(
            ctx.cwd,
            { slug, allowPrivate: ctx.flags.allowPrivate },
            ctx.t,
          );
          return { view: 'images', ...saved };
        }
        case 'pattern': {
          const slug = slugAt(ctx, 1);
          const module = ctx.positionals[2];
          const { name } = ctx.flags;
          if (module === undefined || name === undefined) throw usage(ctx, 'rework.usage.pattern');
          const saved = deps.pattern({ project: ctx.cwd, slug, module, name }, ctx.t);
          return { view: 'pattern', slug, ...saved };
        }
        case 'propose': {
          const slug = slugAt(ctx, 1);
          const { inventory } = reworkBefore(drafts, slug);
          return { view: 'propose', slug, ...proposeProtected(inventory) };
        }
        default:
          throw usage(ctx, 'rework.usage.unknown', { name: sub ?? '' });
      }
    },
    render: renderView,
  });
}
