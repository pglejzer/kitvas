// The rendered examples of a kit's page: a frame per built example, notes for the rest. The
// markup is the contract with `client/studio/kit.ts`, which sizes the frames and builds the
// catalog when it is missing.

import { extname } from 'node:path';
import { exampleKey } from '../../../kit/index.ts';
import type { CatalogStamp } from '../../../render/index.ts';
import type { Translate } from '../../../shared/index.ts';
import { newChannel } from '../../security/token.ts';
import type { LookView, OriginalEntry } from '../../views/kit-status.ts';
import { withChannel } from '../draft/frame-channel.ts';
import { type Html, html, trusted } from '../html.ts';

export type CatalogInput = {
  t: Translate;
  kit: string;
  /** The stamp of the last good build; `undefined` when the examples are not built. */
  stamp: CatalogStamp | undefined;
  /** The frame address of one example (`<Component>.<n>`), without the channel. */
  src(example: string): string;
  /** The studio page's Host, which names the port the frame's channel talks to. */
  host: string;
  /** Written kits: the copied reference images and the look scores; absent when there are none. */
  refs?: {
    /** Whether the build copied this file (`<exampleKey><ext>`). */
    has(file: string): boolean;
    /** The address of a copied file on the prototype origin. */
    src(file: string): string;
    look: LookView;
  };
  /** A `code` kit verified as it is now: the numbers against the originals, by example key. */
  originals?: Record<string, OriginalEntry[]> | undefined;
};

const HIDDEN = trusted(' hidden');

/** The two notes under the components heading; the script shows one of them when it must. */
export function catalogNotes(catalog: CatalogInput): Html {
  const { t, kit, stamp } = catalog;
  const building = stamp === undefined ? '' : HIDDEN;
  return html`<p class="k-quiet" data-catalog-note="building"${building}>${t('studio.kit.catalog.building')}</p><p class="k-fix" data-catalog-note="failed"${HIDDEN}>${t('studio.kit.catalog.failed', { id: kit })}</p>`;
}

/** One example: its title, its rendered frame when built, and its code. */
export function exampleFigure(
  catalog: CatalogInput,
  component: string,
  index: number,
  example: { title: string; code: string; reference?: string },
): Html {
  const { t, stamp } = catalog;
  const key = exampleKey(component, index);
  const shown = stamp?.shown.includes(key) === true;
  const skipped = stamp?.skipped.includes(key) === true;
  // A fresh channel for every frame: it only tells the frames of one page apart.
  const channel = newChannel();
  const frame = shown
    ? html`<iframe class="kit-frame" data-example="${key}" data-channel="${channel}" name="${channel}" src="${withChannel(catalog.src(key), channel, catalog.host)}" sandbox="allow-scripts" title="${t('studio.kit.exampleFrame', { component, title: example.title })}" loading="lazy"></iframe>`
    : '';
  const note = html`<p class="k-quiet" data-preview-note="${key}"${skipped ? '' : HIDDEN}>${t('studio.kit.noPreview')}</p>`;
  const reference = referenceImage(catalog, key, component, example);
  const shownPair =
    reference === '' ? frame : html`<div class="kit-pair">${frame}${reference}</div>`;
  const look = lookNote(catalog, key, example.reference);
  const original = originalNotes(catalog, key);
  // The source line of the example. A scrolling box takes focus, so a keyboard can read all of it.
  return html`<figure class="kit-example"><figcaption>${example.title}</figcaption>${shownPair}${look}${original}${note}<pre class="kit-source" tabindex="0"><code>${example.code}</code></pre></figure>`;
}

/** The copied reference beside its frame; nothing when the build did not copy it. */
function referenceImage(
  catalog: CatalogInput,
  key: string,
  component: string,
  example: { title: string; reference?: string },
): Html | '' {
  const { refs, t } = catalog;
  if (refs === undefined || example.reference === undefined) return '';
  const file = `${key}${extname(example.reference)}`;
  if (!refs.has(file)) return '';
  const alt = t('studio.kit.reference', { component, title: example.title });
  return html`<img class="kit-ref" data-reference="${key}" src="${refs.src(file)}" alt="${alt}" loading="lazy">`;
}

/** The differences and the score of an example against its original, a line a width. */
function originalNotes(catalog: CatalogInput, key: string): Html | '' {
  const entries = catalog.originals?.[key] ?? [];
  if (entries.length === 0) return '';
  const lines = entries.map((entry) => {
    const text = catalog.t('studio.kit.original', {
      width: entry.width,
      differences: entry.differences,
      score: Math.round(entry.score * 10) / 10,
    });
    return html`<p class="k-quiet" data-original="${key}">${text}</p>`;
  });
  return html`${lines}`;
}

/** The score of an example with a reference, or the note that the kit changed since. */
function lookNote(catalog: CatalogInput, key: string, reference: string | undefined): Html | '' {
  const { refs, t, kit } = catalog;
  if (refs === undefined || reference === undefined) return '';
  const { look } = refs;
  if (look.state === 'none') return '';
  if (look.state === 'stale') {
    return html`<p class="k-quiet" data-look="stale">${t('studio.kit.lookStale', { id: kit })}</p>`;
  }
  const entry = look.entries[key];
  if (entry === undefined) return '';
  const score = t('studio.kit.look', { score: Math.round(entry.score) });
  const parts = t('studio.kit.lookParts', {
    size: Math.round(entry.size),
    colour: Math.round(entry.colour),
    structure: Math.round(entry.structure),
  });
  return html`<p class="k-quiet" data-look="${key}">${score} <span>(${parts})</span></p>`;
}
