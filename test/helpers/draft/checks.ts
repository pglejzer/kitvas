import { join } from 'node:path';
import { createTscChecker } from '../../../src/checks/adapters/tsc-checker.ts';
import {
  type Browser,
  type ChecksReport,
  type PageReport,
  runChecks,
  type ScenePlay,
  type ScenePlayed,
  type Survey,
  type SurveyReport,
  type TypeChecker,
  type Visit,
} from '../../../src/checks/index.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import { createTranslator, loadMessages, PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { FIXTURE_KITS } from '../kit/kits.ts';
import { shopDraft } from './drafts.ts';
import { renderTools, writeShopSections } from './render.ts';

export const t = createTranslator(loadMessages(join(PLUGIN_ROOT, 'locales'), 'en'));

/** A `shop` draft with its sections written, checked with the real tools. */
export function checkShop(options: { browser?: Browser; types?: TypeChecker } = {}) {
  const { store, root } = shopDraft();
  const dir = join(root, 'shop');
  writeShopSections(dir);
  const tools = renderTools();
  const types = createTscChecker({ roots: [PLUGIN_ROOT] });
  const kits = createFolderKitStore(FIXTURE_KITS);
  const check = (): Promise<ChecksReport> =>
    runChecks(
      { render: { drafts: store, kits, ...tools }, types, pages: 1, t, ...options },
      'shop',
    );
  const close = async (): Promise<void> => {
    await tools.bundler.dispose();
    await tools.styles.dispose();
  };
  const write = (relPath: string, text: string): void =>
    store.writeText('shop', `v1/${relPath}`, text);
  return { dir, check, close, write };
}

/**
 * A browser that answers every visit with a clean report changed by `answer`, and with `survey`
 * also every survey and with `play` every play of scenes (without them the session has neither). It
 * keeps the visits, surveys and plays and counts the sessions closed.
 */
export function fakeBrowser(
  answer: (visit: Visit) => Partial<PageReport> = () => ({}),
  survey?: (input: Survey) => SurveyReport,
  play?: (input: ScenePlay) => ScenePlayed,
) {
  const visits: Visit[] = [];
  const surveys: Survey[] = [];
  const plays: ScenePlay[] = [];
  let closed = 0;
  const playing = (reply: (input: ScenePlay) => ScenePlayed) => ({
    async play(input: ScenePlay): Promise<ScenePlayed> {
      plays.push(input);
      return reply(input);
    },
  });
  const surveying = (reply: (input: Survey) => SurveyReport) => ({
    async survey(input: Survey): Promise<SurveyReport> {
      surveys.push(input);
      return reply(input);
    },
  });
  const browser: Browser = {
    async open() {
      return {
        name: 'fake',
        async visit(visit) {
          visits.push(visit);
          return {
            rendered: true,
            console: [],
            pageErrors: [],
            failedRequests: [],
            violations: [],
            usage: [],
            shot: visit.screenshot !== null,
            facts: null,
            deep: null,
            contrastUnsure: [],
            craft: null,
            views: [],
            leftOut: { forms: 0, views: 0 },
            ...answer(visit),
          };
        },
        ...(survey === undefined ? {} : surveying(survey)),
        ...(play === undefined ? {} : playing(play)),
        async close() {
          closed += 1;
        },
      };
    },
  };
  return { browser, visits, surveys, plays, closed: () => closed };
}
