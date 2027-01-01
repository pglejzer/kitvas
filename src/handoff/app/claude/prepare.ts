// Use case: the package of a draft for claude.ai: the published page of its latest version as files
// under the version, written again on every call. It opens no network connection; the skill puts
// the files up.

import { join } from 'node:path';
import type { DraftStore } from '../../../drafts/index.ts';
import { type PublishedDraft, pageHtml } from '../../../render/index.ts';
import { KitvasError, type Translate } from '../../../shared/index.ts';
import type { HandoffChecks } from '../../domain/checks.ts';
import { CLAUDE_LIMITS, pageText, unreviewedOf } from '../../domain/claude/page.ts';
import type { HandoffFiles, PackageFile } from '../../ports/handoff-files.ts';
import { checksOf } from '../checks.ts';
import { readRecord } from '../record.ts';

/** Where the package is, inside a version's folder. */
export const claudePackageDir = (base: string): string => `${base}/handoff/claude`;

export type PrepareClaudeDeps = {
  drafts: DraftStore;
  files: HandoffFiles;
  /** The render module's `publishDraft`, over the render tools. */
  publish(slug: string): Promise<PublishedDraft | undefined>;
  t: Translate;
};

export type PreparedClaude = {
  slug: string;
  version: number;
  title: string;
  /** Absolute. */
  dir: string;
  files: { path: string; size: number }[];
  /** Bytes of all files. */
  size: number;
  checks: HandoffChecks;
  /** The newest send of this draft to claude.ai, whose page the next one goes to. */
  earlier: {
    at: string;
    version: number;
    id: string;
    url: string;
    pageVersion: string | null;
  } | null;
  unreviewed: string[];
};

function earlierSend(drafts: DraftStore, slug: string): PreparedClaude['earlier'] {
  for (const send of readRecord(drafts, slug).sends) {
    if (send.target !== 'claude') continue;
    const { at, version, page } = send;
    return { at, version, id: page.id, url: page.url, pageVersion: page.version };
  }
  return null;
}

/** HANDOFF_TOO_LARGE for a package over one of claude.ai's limits. */
function refuseTooLarge(
  t: Translate,
  slug: string,
  files: readonly { path: string; size: number }[],
  total: number,
): void {
  const large = files.find((file) => file.size > CLAUDE_LIMITS.file);
  const megabytes = (bytes: number): number => Math.ceil(bytes / 1024 / 1024);
  const detail =
    files.length > CLAUDE_LIMITS.files
      ? t('handoff.claude.tooLarge.count', { count: files.length, limit: CLAUDE_LIMITS.files })
      : large !== undefined
        ? t('handoff.claude.tooLarge.file', {
            path: large.path,
            size: megabytes(large.size),
            limit: megabytes(CLAUDE_LIMITS.file),
          })
        : total > CLAUDE_LIMITS.all
          ? t('handoff.claude.tooLarge.all', {
              size: megabytes(total),
              limit: megabytes(CLAUDE_LIMITS.all),
            })
          : undefined;
  if (detail !== undefined) throw new KitvasError('HANDOFF_TOO_LARGE', { slug, detail });
}

/** HANDOFF_BUILD_FAILED when the draft does not build, HANDOFF_TOO_LARGE over claude.ai's limits. */
export async function prepareClaude(
  deps: PrepareClaudeDeps,
  input: { slug: string; about: string | undefined },
): Promise<PreparedClaude> {
  const { slug, about } = input;
  const page = await deps.publish(slug);
  if (page === undefined) throw new KitvasError('HANDOFF_BUILD_FAILED', { slug });

  const draftDir = deps.drafts.dir(slug);
  const texts = [
    {
      path: 'index.html',
      content: pageHtml({
        title: page.title,
        meta: about === undefined ? undefined : { name: 'claude:search', content: about },
        style: 'index.css',
        scripts: ['index.js'],
      }),
    },
    { path: 'index.css', content: pageText(page.css) },
    { path: 'index.js', content: pageText(page.js) },
  ];
  const pictures = page.images.map((name) => ({
    path: `img/${name}`,
    from: join(draftDir, page.base, 'src', 'img', ...name.split('/')),
  }));
  // Sizes first: a package over a limit reads no picture.
  const files = [
    ...texts.map(({ path, content }) => ({ path, size: Buffer.byteLength(content) })),
    ...pictures.map(({ path, from }) => ({ path, size: deps.files.size(from) ?? 0 })),
  ];
  const size = files.reduce((sum, file) => sum + file.size, 0);
  refuseTooLarge(deps.t, slug, files, size);

  const dir = join(draftDir, claudePackageDir(page.base));
  const written: PackageFile[] = [
    ...texts,
    ...pictures.map(({ path, from }) => ({
      path,
      content: deps.files.readBytes(from) ?? new Uint8Array(),
    })),
  ];
  deps.files.replaceFolder(dir, written);

  return {
    slug,
    version: page.version,
    title: page.title,
    dir,
    files,
    size,
    checks: checksOf(deps.drafts, slug, page.version),
    earlier: earlierSend(deps.drafts, slug),
    unreviewed: unreviewedOf([
      ...texts.map(({ path, content }) => ({ path, text: content })),
      ...pictures.map(({ path }) => ({ path })),
    ]),
  };
}
