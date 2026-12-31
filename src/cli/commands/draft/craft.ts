// `kitvas craft …`: start a craft draft (a component, icon or logo in three sketches), draw its rough
// shapes on one sheet, set a logo's name in a typeface, pick a sketch, add the final to a kit, or
// export its files.

import { resolve } from 'node:path';
import type { RoughSheet, StartCraftInput, StartCraftResult } from '../../../checks/index.ts';
import {
  CRAFT_SUBJECTS,
  type CraftSubject,
  type DraftStore,
  type LettersInput,
  type LettersWritten,
  markWriting,
  pickedFinal,
  pickSketch,
} from '../../../drafts/index.ts';
import {
  addCraft,
  type CraftAdded,
  exportCraft,
  type KitStore,
  type KitWriter,
} from '../../../kit/index.ts';
import { KitvasError, type Translate } from '../../../shared/index.ts';
import { type Command, type CommandContext, defineCommand } from '../../registry.ts';
import { projectKitId } from '../kit/project-kit.ts';
import { openDrafts, slugAt } from './draft.ts';

export type CraftCommandDeps = {
  draftsAt(cwd: string): DraftStore;
  kits: KitStore;
  kitWriter: KitWriter;
  /** `craft new`: the checks module's startCraft, with its browser and address lookup. */
  start(project: string, input: StartCraftInput, t: Translate): Promise<StartCraftResult>;
  /** `craft rough`: the checks module's roughSheet, with its browser. */
  rough(project: string, slug: string, t: Translate): Promise<RoughSheet>;
  /** `craft letters`: the drafts module's writeLetters, with its font reader. */
  letters(project: string, input: LettersInput, t: Translate): Promise<LettersWritten>;
  /** `craft export`: the checks module's craftSvgs, over the render tools and the browser. */
  svgs(
    project: string,
    final: { slug: string; subject: CraftSubject; name: string },
  ): Promise<{ path: string; text: string }[]>;
};

export type CraftView =
  | ({ view: 'new' } & StartCraftResult)
  | ({ view: 'rough' } & RoughSheet)
  /** `warning` when kitvas cannot tell the font's licence. */
  | ({ view: 'letters'; warning: string | null } & LettersWritten)
  | { view: 'pick'; slug: string; picked: string | null; version: number }
  | ({ view: 'add' } & CraftAdded)
  | {
      view: 'export';
      to: string;
      files: string[];
      /** `none` for a component; `no-browser` when kitvas found no browser to draw the files. */
      svg: 'written' | 'no-browser' | 'none';
    };

const isSubject = (text: string): text is CraftSubject =>
  (CRAFT_SUBJECTS as readonly string[]).includes(text);

function renderView(data: CraftView, t: Translate): string {
  switch (data.view) {
    case 'new':
      return t('craft.new.created', { slug: data.draft.slug, path: data.path });
    case 'rough':
      return t('craft.rough.ok', { shapes: data.shapes, slug: data.slug, sheet: data.sheet });
    case 'letters': {
      const { font, weight, json, svg, licence, warning } = data;
      const done = t('craft.letters.ok', { font, weight, json, svg });
      return `${done} ${warning ?? t('craft.letters.licence', { licence: licence ?? '' })}`;
    }
    case 'pick':
      return data.picked === null
        ? t('craft.pick.round', { slug: data.slug, version: data.version })
        : t('craft.pick.ok', { slug: data.slug, sketch: data.picked, version: data.version });
    case 'add':
      return t('craft.add.ok', { name: data.name, kit: data.kit, files: data.files.join(', ') });
    case 'export': {
      const done = t('craft.export.ok', { files: data.files.join(', '), to: data.to });
      return data.svg === 'no-browser' ? `${done} ${t('craft.export.noBrowser')}` : done;
    }
  }
}

export function createCraftCommand(deps: CraftCommandDeps): Command {
  const usage = (ctx: CommandContext, key: string): KitvasError =>
    new KitvasError('USAGE', { detail: ctx.t(key) });
  const picked = (drafts: DraftStore) => (slug: string) => pickedFinal(drafts, slug);

  return defineCommand<CraftView>({
    name: 'craft',
    summary: 'command.craft.summary',
    async run(ctx) {
      const sub = ctx.positionals[0];
      const drafts = openDrafts({ draftsAt: deps.draftsAt, kits: deps.kits }, ctx);
      switch (sub) {
        case 'new': {
          const slug = slugAt(ctx, 1);
          const { subject, name, description } = ctx.flags;
          if (subject === undefined || !isSubject(subject)) throw usage(ctx, 'craft.usage.subject');
          if (name === undefined) throw usage(ctx, 'craft.usage.name');
          if (description === undefined) throw usage(ctx, 'craft.usage.description');
          const result = await deps.start(
            ctx.cwd,
            {
              slug,
              title: ctx.flags.title ?? name,
              kit: ctx.flags.kit ?? projectKitId(deps.kits, ctx),
              subject,
              name,
              description,
              images: ctx.flags.image.map((file) => resolve(ctx.cwd, file)),
              url: ctx.flags.url[0],
              allowPrivate: ctx.flags.allowPrivate,
            },
            ctx.t,
          );
          markWriting(drafts, slug, 1);
          return { view: 'new', ...result };
        }
        case 'rough': {
          const slug = slugAt(ctx, 1);
          return { view: 'rough', ...(await deps.rough(ctx.cwd, slug, ctx.t)) };
        }
        case 'letters': {
          const slug = slugAt(ctx, 1);
          const text = ctx.flags.text?.trim();
          const { font } = ctx.flags;
          const weight = Number(ctx.flags.weight ?? 700);
          if (!text) throw usage(ctx, 'craft.usage.text');
          if (font === undefined) throw usage(ctx, 'craft.usage.font');
          if (!Number.isInteger(weight) || weight < 1 || weight > 1000) {
            throw usage(ctx, 'craft.usage.weight');
          }
          const written = await deps.letters(ctx.cwd, { slug, text, font, weight }, ctx.t);
          const warning =
            written.licence === null
              ? ctx.t('craft.letters.noLicence', { font: written.font })
              : null;
          return { view: 'letters', ...written, warning };
        }
        case 'pick': {
          const slug = slugAt(ctx, 1);
          const sketch = ctx.positionals[2];
          if (!sketch) throw usage(ctx, 'craft.usage.sketch');
          const result = pickSketch(drafts, slug, sketch);
          // A new round is a version a skill writes, as after `draft version`.
          if (result.picked === null) markWriting(drafts, slug, result.version);
          return { view: 'pick', ...result };
        }
        case 'add': {
          const slug = slugAt(ctx, 1);
          const added = addCraft(
            { writer: deps.kitWriter, picked: picked(drafts), t: ctx.t },
            slug,
            { replace: ctx.flags.replace, category: ctx.flags.category, kit: ctx.flags.kit },
          );
          return { view: 'add', ...added };
        }
        case 'export': {
          const slug = slugAt(ctx, 1);
          if (ctx.flags.to === undefined) throw usage(ctx, 'craft.usage.to');
          const to = resolve(ctx.cwd, ctx.flags.to);
          const { subject, name } = pickedFinal(drafts, slug);
          let svgs: { path: string; text: string }[] = [];
          let svg: 'written' | 'no-browser' | 'none' = subject === 'component' ? 'none' : 'written';
          try {
            svgs = await deps.svgs(ctx.cwd, { slug, subject, name });
          } catch (error) {
            if (!(error instanceof KitvasError && error.code === 'BROWSER_MISSING')) throw error;
            svg = 'no-browser';
          }
          const result = exportCraft(
            { writer: deps.kitWriter, picked: picked(drafts), t: ctx.t },
            slug,
            to,
            svgs,
          );
          return { view: 'export', to, svg, ...result };
        }
        default:
          throw new KitvasError('USAGE', {
            detail: ctx.t('craft.usage.unknown', { name: sub ?? '' }),
          });
      }
    },
    render: renderView,
  });
}
