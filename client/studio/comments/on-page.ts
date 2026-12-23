// The comments on the page itself, the same on the host's draft page and a guest's: every card's
// frame hears the numbers to draw (`client/frame/people/`), and what it says back opens the cloud
// or the menu of a right click. On a phone both give way to the list.

import type { CommentAct, CommentView, ElementRef } from '../../../src/shared/values/share.ts';
import type { CommentMark } from '../../channel/people-protocol.ts';
import type { Canvas } from '../canvas/canvas.ts';
import type { CardList } from '../canvas/card-list.ts';
import { contentCorner } from '../canvas/frame-link.ts';
import { toPageBox, toPagePoint } from '../canvas/page-place.ts';
import { text } from '../edit/texts.ts';
import { type Frame, frameMessage, peopleMessage, sendPeople } from '../frames.ts';
import { PHONE_QUERY } from '../shell/layout.ts';
import { createCloud, openOn, openOnes } from './cloud.ts';
import type { May } from './comments.ts';
import { type Choice, createMenu } from './menu.ts';
import { sameElement } from './model.ts';
import { commentsShown, onCommentsShown, showComments } from './shown.ts';

export type CommentsOnPage = {
  show(comments: readonly CommentView[]): void;
  may(what: May): void;
  /** Opens the cloud of an element at a place of the page, its field ready. */
  add(element: ElementRef, at: { x: number; y: number }): void;
};

/** One mark for each element with open comments, always in the same order. */
function marksOf(comments: readonly CommentView[]): CommentMark[] {
  const marks: CommentMark[] = [];
  for (const { n, comment } of openOnes(comments)) {
    const { element, tone } = comment;
    if (element === null) continue;
    let mark = marks.find((one) => sameElement(one.element, element));
    if (!mark) {
      mark = { element, numbers: [] };
      marks.push(mark);
    }
    mark.numbers.push({ n, tone });
  }
  return marks.sort(
    ({ element: a }, { element: b }) => a.id.localeCompare(b.id) || (a.item ?? 0) - (b.item ?? 0),
  );
}

export function mountCommentsOnPage(io: {
  host: boolean;
  act(act: CommentAct): Promise<boolean>;
  list: Pick<CardList, 'frames' | 'onChange'>;
  canvas: Pick<Canvas, 'zoom' | 'onZoom'>;
  /** Below 768 px, instead of the cloud: opens the list at the comments on this element. */
  open(element: ElementRef): void;
}): CommentsOnPage {
  const { list, canvas } = io;
  let comments: readonly CommentView[] = [];
  let may: May = 'write';
  /** What each frame was told last; a frame told nothing has no marks. */
  const sent = new WeakMap<Frame, string>();

  const menu = createMenu();
  const cloud = createCloud({ host: io.host, act: (act) => io.act(act), menu });
  document.body.append(cloud.root, menu.root);

  function tell(frame: Frame): void {
    const marks = may === 'read' || !commentsShown() ? [] : marksOf(comments);
    const sign = JSON.stringify(marks);
    if ((sent.get(frame) ?? '[]') === sign) return;
    sent.set(frame, sign);
    sendPeople(frame, { type: 'comments', marks });
  }

  function tellReady(): void {
    for (const frame of list.frames()) if (frame.ready) tell(frame);
  }

  function add(element: ElementRef, at: { x: number; y: number }, frame?: Frame): void {
    if (may !== 'write') return;
    showComments(true);
    cloud.write(element, at, frame);
  }

  /** The menu of a right click: a new comment, and what you can do with your own ones there. */
  function offer(element: ElementRef, at: { x: number; y: number }, frame: Frame): void {
    if (may === 'read') return;
    const news: Choice[] =
      may === 'write'
        ? [{ label: text('comments.add'), icon: 'comments', run: () => add(element, at, frame) }]
        : [];
    const own = openOn(comments, element)
      .filter(({ comment }) => comment.mine)
      .flatMap(({ n, comment: { id } }): Choice[] => [
        {
          label: text('comments.editOne', { n }),
          run() {
            showComments(true);
            cloud.edit(element, at, id, frame);
          },
        },
        {
          label: text('comments.deleteOne', { n }),
          icon: 'trash',
          run: () => void io.act({ act: 'remove', id }),
        },
      ]);
    if (news.length + own.length > 0) menu.open(at, news, own);
  }

  window.addEventListener('message', (event) => {
    const spoken = frameMessage(list.frames(), event);
    if (spoken) {
      const { frame, message } = spoken;
      // `elements` of a frame not yet ready: it loaded before this page's script ran.
      if (message.type === 'ready' || (message.type === 'elements' && !frame.ready)) {
        // A frame that loaded knows nothing.
        sent.delete(frame);
        tell(frame);
      } else if (message.type === 'scrolled') {
        cloud.dismiss();
      }
      return;
    }
    const heard = peopleMessage(list.frames(), event);
    if (!heard) return;
    const { frame, message } = heard;
    if (message.type === 'unmarked') return cloud.off();
    if (message.type !== 'marked' && message.type !== 'asked') return;
    const { element } = message;
    if (window.matchMedia(PHONE_QUERY).matches) {
      if (message.type === 'asked' || message.press) io.open(element);
      return;
    }
    const zoom = canvas.zoom();
    const corner = contentCorner(frame, zoom);
    if (message.type === 'asked') {
      offer(element, toPagePoint(corner, zoom, message.at), frame);
    } else {
      cloud.over(element, toPageBox(corner, zoom, message.box), message.press, frame);
    }
  });

  list.onChange(() => {
    const frame = cloud.frame();
    if (frame && !list.frames().includes(frame)) cloud.close();
    tellReady();
  });
  canvas.onZoom(() => cloud.dismiss());
  // What holds the cards moved under the cloud; the comments list may scroll by itself.
  document.addEventListener(
    'scroll',
    ({ target }) => {
      if (list.frames().some(({ element }) => (target as Node).contains(element))) cloud.dismiss();
    },
    true,
  );
  onCommentsShown((on) => {
    if (!on) cloud.close();
    tellReady();
  });

  return {
    show(next) {
      comments = next;
      tellReady();
      cloud.show(next);
    },
    may(what) {
      may = what;
      if (what === 'read') menu.close();
      tellReady();
      cloud.may(what);
    },
    add: (element, at) => add(element, at),
  };
}
