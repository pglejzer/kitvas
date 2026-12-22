// What an AI tool reads for a person's message besides its elements: the code it may change, the
// page in one line per element, the kit entries that code uses, the project's decisions, the last
// messages of the chat, and where the draft leads. All of it is data; nothing here follows it.

import {
  contextTokens,
  type DraftStore,
  flowsWith,
  latestVersion,
  listDrafts,
  loadDraft,
  versionFolder,
} from '../../../drafts/index.ts';
import {
  drawnFiles,
  editKit,
  fileOfId,
  offsetOf,
  readStructure,
  type StructureEntryView,
  sectionScss,
  sourceFiles,
  styleFormat,
} from '../../../edit/index.ts';
import { findComponent, type KitStore, loadKit } from '../../../kit/index.ts';
import { type FlowsFile, readProjectDecisions } from '../../../shared/index.ts';
import type { EditRouteDeps } from '../../api/edit/edit-routes.ts';
import { editorOf } from '../../api/edit/edit-write.ts';
import type { RequestKit } from '../../api/requests/change-schemas.ts';
import type { RequestAnswer, RequestContext } from '../../api/requests/request-schemas.ts';
import { etagOf } from '../../http/etag.ts';
import { elementsNow } from '../../live/locks.ts';
import { readRequests, type StoredRequest } from '../request-file.ts';
import { carrierFor, currentElements } from '../request-view.ts';

const MAX_OUTLINE_LINES = 300;
const MAX_TALK = 10;

export type FactsDeps = EditRouteDeps & {
  flows(): FlowsFile;
  /** The project folder, for its decisions. */
  project?: string | undefined;
};

/** What `RequestContext` holds beside the request and its elements. */
export type MessageFacts = Pick<
  RequestContext,
  'sources' | 'outline' | 'catalog' | 'decisions' | 'images' | 'talk' | 'flows' | 'screens'
>;

export type Source = { file: string; text: string };

/**
 * The files a message's change may touch, as they are now. For each of its elements: the TSX it
 * stands in, then each part file it draws, all the way down; in a draft styled with SCSS, each TSX
 * with the sheet its styles are written to.
 */
export async function sourcesOf(
  deps: EditRouteDeps,
  slug: string,
  request: StoredRequest,
): Promise<Source[]> {
  const { drafts } = deps;
  const { compiler } = editorOf(deps);
  const draft = loadDraft(drafts, slug);
  const version = latestVersion(draft);
  const tailwind = styleFormat(editKit(deps.kits, draft.kit.id)) === 'tailwind';
  const reached = new Set(sourceFiles(drafts, slug, version));
  const read = (file: string): string | undefined =>
    reached.has(file) ? drafts.readText(slug, `${versionFolder(version)}/${file}`) : undefined;
  const ids = currentElements(request, carrierFor(drafts, slug, version));
  const { elements } = await elementsNow({ drafts, compiler }, slug, version, ids.map(fileOfId));
  const files = new Set<string>();
  const add = (tsx: string): void => {
    files.add(tsx);
    const scss = tailwind ? null : sectionScss(drafts, slug, version, tsx);
    if (scss !== null) files.add(scss);
  };
  for (const id of ids) {
    const tsx = fileOfId(id);
    add(tsx);
    const element = elements.find((one) => one.id === id);
    const text = read(tsx);
    if (element === undefined || text === undefined) continue;
    const start = offsetOf(text, element.line, element.column);
    // The element alone says what it draws; a part it draws is taken whole.
    const span = { start, end: start + element.source.length };
    const parts = new Set(drawnFiles(text, span, tsx, reached));
    // The set grows while it is walked and takes a file once, so parts that draw each other end.
    for (const part of parts) {
      add(part);
      for (const next of drawnFiles(read(part) ?? '', null, part, reached)) parts.add(next);
    }
  }
  return [...files].flatMap((file) => {
    const text = read(file);
    return text === undefined ? [] : [{ file, text }];
  });
}

function answerWords(answer: RequestAnswer | null): string | null {
  if (answer === null) return null;
  if (answer.kind === 'done') return answer.message;
  if (answer.kind === 'failed') return answer.reason;
  return answer.variants.map((variant) => variant.label).join(', ');
}

/** The last messages of the chat that have an answer, oldest first; reasons are no messages. */
function talkOf(drafts: DraftStore, slug: string): MessageFacts['talk'] {
  const carry = carrierFor(drafts, slug, latestVersion(loadDraft(drafts, slug)));
  return readRequests(drafts, slug)
    .filter((one) => one.kind !== 'why' && one.answer !== null)
    .slice(-MAX_TALK)
    .map((one) => ({
      elements: currentElements(one, carry),
      text: one.text,
      answer: answerWords(one.answer),
      decision: one.decision,
    }));
}

function outlineOf(elements: readonly StructureEntryView[]): string {
  return elements
    .slice(0, MAX_OUTLINE_LINES)
    .map(({ id, tag, text }) => {
      const depth = id.slice(id.indexOf(':')).split('/').length - 1;
      const words = (text ?? '').replace(/\s+/g, ' ').trim();
      return `${'  '.repeat(depth)}${id} ${tag}${words === '' ? '' : ` "${words}"`}`;
    })
    .join('\n');
}

export async function messageFacts(
  deps: FactsDeps,
  slug: string,
  request: StoredRequest,
): Promise<MessageFacts> {
  const { drafts, kits } = deps;
  const { compiler } = editorOf(deps);
  const { elements } = await readStructure({ drafts, kits, compiler, etag: etagOf }, slug);
  const sources = await sourcesOf(deps, slug, request);
  const files = new Set(sources.map((source) => source.file));
  const used = new Set(
    elements.filter((element) => files.has(element.file)).map((element) => element.component),
  );
  const kit = editKit(kits, loadDraft(drafts, slug).kit.id);
  return {
    sources,
    outline: outlineOf(elements),
    catalog: kit?.kit.components.filter((component) => used.has(component.name)) ?? [],
    decisions: deps.project === undefined ? '' : readProjectDecisions(deps.project).text,
    images: request.images,
    talk: talkOf(drafts, slug),
    flows: flowsWith(drafts, deps.flows(), slug).map(({ id, name, routes }) => ({
      id,
      name,
      routes,
    })),
    screens: listDrafts(drafts)
      .filter((draft) => draft.kind === 'screen' || draft.kind === 'rework')
      .map((draft) => ({ slug: draft.slug, title: draft.title ?? draft.slug })),
  };
}

/** The draft's kit in short, or whole for the component `name`. */
export function requestKit(
  deps: { drafts: DraftStore; kits: KitStore },
  slug: string,
  name: string | null,
): RequestKit {
  const kit = loadKit(deps.kits, loadDraft(deps.drafts, slug).kit.id);
  if (name !== null) return { component: findComponent(kit, name) };
  const { components, icons } = kit.kit;
  return {
    components: components.map((one) => ({
      name: one.name,
      category: one.category,
      description: one.description,
    })),
    icons: icons?.source === 'component' ? icons.names : [],
    tokens: contextTokens(kit).map((token) => ({ name: token.name, value: token.value })),
  };
}
