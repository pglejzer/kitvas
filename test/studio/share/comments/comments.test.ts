import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addVersion, appendRenames, type DraftStore } from '../../../../src/drafts/index.ts';
import { type CommentAct, MAX_COMMENTS } from '../../../../src/shared/values/share.ts';
import { createComments } from '../../../../src/studio/share/comments/comments.ts';
import { writeComments } from '../../../../src/studio/share/comments/file.ts';
import { NOW, writeVersionFiles } from '../../../helpers/draft/drafts.ts';
import { sharedShop } from '../../../helpers/studio/sharing.ts';
import { tempDir } from '../../../helpers/tmp.ts';

const HOST = { id: 'host', name: 'Nina', tone: 0, host: true };
const ANNA = { id: 'person-anna', name: 'Anna', tone: 1, host: false };
const PIOTR = { id: 'person-piotr', name: 'Piotr', tone: 2, host: false };

const BEFORE = 'sections/Hero:section/Old';
const BUTTON = 'sections/Hero:section/Button';
const LINK = 'sections/Hero:section/Link';
const CTA = 'sections/Hero:section/Cta';

const idsOf = (...ids: string[]): string =>
  JSON.stringify({ schemaVersion: 1, ids: Object.fromEntries(ids.map((id) => [id, {}])) });

function setup() {
  const { store } = sharedShop();
  const dir = tempDir();
  const clock = { time: NOW.getTime() };
  const changed: string[] = [];
  const comments = createComments({
    dir,
    drafts: store,
    now: () => new Date(clock.time),
    changed: (slug) => changed.push(slug),
  });
  const kept = comments.of('shop', NOW.toISOString());
  const add = (who = ANNA, text = 'Too tight', element: string | null = null): string => {
    const ref = element === null ? null : { id: element };
    assert.ok(kept.act(who, { act: 'add', text, element: ref }, 1));
    clock.time += 1_000;
    return kept.view(1)(who.id)[0]?.id ?? '';
  };
  return { store, dir, clock, changed, kept, add };
}

const renamed = (store: DraftStore, version: number, at: number, from: string, to: string) =>
  appendRenames(store, 'shop', version, {
    at: new Date(at).toISOString(),
    renames: { [from]: to },
    created: [],
  });

test('a comment follows its element through the renames after it, and is gone without it', () => {
  const { store, clock, kept, add } = setup();
  // In the version it is written on, but before it: that one does not count.
  renamed(store, 1, clock.time - 1_000, BUTTON, BEFORE);
  add(ANNA, 'About the button', BUTTON);
  add(ANNA, 'About the draft', null);
  renamed(store, 1, clock.time + 1_000, BUTTON, LINK);
  addVersion(store, 'shop', new Date(clock.time));
  renamed(store, 2, clock.time + 2_000, LINK, CTA);
  const at = (version: number) => kept.view(version)(ANNA.id);
  const about = (version: number) => {
    const [, one] = at(version);
    return [one?.element, one?.gone];
  };

  writeVersionFiles(store, 'shop', 1, { 'build/json/ids.json': idsOf(LINK) });
  assert.deepEqual(about(1), [{ id: LINK }, false]);
  writeVersionFiles(store, 'shop', 2, { 'build/json/ids.json': idsOf(LINK) });
  assert.deepEqual(about(2), [null, true]);
  writeVersionFiles(store, 'shop', 2, { 'build/json/ids.json': idsOf(CTA) });
  assert.deepEqual(about(2), [{ id: CTA }, false]);
  assert.deepEqual([at(2)[0]?.element, at(2)[0]?.gone], [null, false], 'the whole draft');
});

test('a comment on a copy comes back with its item, also after a rename of its element', () => {
  const { store, clock, kept } = setup();
  const element = { id: BUTTON, item: 2 };
  assert.ok(kept.act(ANNA, { act: 'add', text: 'the third', element }, 1));
  writeVersionFiles(store, 'shop', 1, { 'build/json/ids.json': idsOf(BUTTON) });
  assert.deepEqual(kept.view(1)(ANNA.id)[0]?.element, element);
  renamed(store, 1, clock.time + 1_000, BUTTON, LINK);
  writeVersionFiles(store, 'shop', 1, { 'build/json/ids.json': idsOf(LINK) });
  assert.deepEqual(kept.view(1)(ANNA.id)[0]?.element, { id: LINK, item: 2 });
});

test('comments and replies together are 500 at most', () => {
  const { dir, kept } = setup();
  const at = NOW.toISOString();
  const said = { who: ANNA.id, by: 'Anna', tone: 1, at, text: 'x', edited: false };
  const replies = Array.from({ length: MAX_COMMENTS - 2 }, (_, at) => ({ id: `r${at}`, ...said }));
  writeComments(dir, 'shop', NOW.toISOString(), [
    { id: 'c1', ...said, version: 1, element: null, done: false, thumbs: [], replies },
  ]);
  const reply: CommentAct = { act: 'reply', id: 'c1', text: 'last' };
  assert.equal(kept.act(ANNA, reply, 1), true, 'the 500th');
  assert.equal(kept.act(ANNA, reply, 1), false);
  assert.equal(kept.act(ANNA, { act: 'add', text: 'more', element: null }, 1), false);
  assert.equal(kept.view(1)(ANNA.id).length, 1);
  assert.equal(kept.view(1)(ANNA.id)[0]?.replies.length, MAX_COMMENTS - 1);
});

test("one's own comment and reply can be removed, another's cannot, and the host removes any", () => {
  const { kept, add } = setup();
  const id = add(ANNA);
  assert.ok(kept.act(ANNA, { act: 'reply', id, text: 'mine' }, 1));
  assert.ok(kept.act(PIOTR, { act: 'reply', id, text: 'his' }, 1));
  const replies = () => kept.view(1)(ANNA.id)[0]?.replies ?? [];
  const [own, other] = replies();
  assert.ok(own && other);

  assert.equal(kept.act(PIOTR, { act: 'remove', id }, 1), false);
  assert.equal(kept.act(ANNA, { act: 'remove', id, reply: other.id }, 1), false);
  assert.equal(replies().length, 2);
  assert.equal(kept.act(ANNA, { act: 'remove', id, reply: own.id }, 1), true);
  assert.deepEqual(
    replies().map((one) => one.text),
    ['his'],
  );
  assert.equal(kept.act(HOST, { act: 'remove', id, reply: other.id }, 1), true);
  assert.equal(replies().length, 0);

  const second = add(PIOTR);
  assert.ok(kept.act(ANNA, { act: 'reply', id: second, text: 'taken along' }, 1));
  assert.equal(kept.act(PIOTR, { act: 'remove', id: second }, 1), true);
  assert.equal(kept.act(ANNA, { act: 'reply', id: second, text: 'late' }, 1), false);
  assert.equal(kept.act(HOST, { act: 'remove', id }, 1), true);
  assert.deepEqual(kept.view(1)(ANNA.id), []);
});

test('only its author changes a comment or a reply, which then says it was edited', () => {
  const { kept, add } = setup();
  const id = add(ANNA, 'first');
  assert.ok(kept.act(ANNA, { act: 'reply', id, text: 'reply' }, 1));
  const comment = () => kept.view(1)(ANNA.id)[0];
  const reply = comment()?.replies[0]?.id ?? '';
  const at = comment()?.at;
  const texts = () => {
    const one = comment();
    return [one?.text, one?.edited, one?.replies[0]?.text, one?.replies[0]?.edited];
  };

  for (const other of [PIOTR, HOST]) {
    assert.equal(kept.act(other, { act: 'edit', id, text: 'theirs' }, 1), false);
    assert.equal(kept.act(other, { act: 'edit', id, reply, text: 'theirs' }, 1), false);
  }
  assert.deepEqual(texts(), ['first', false, 'reply', false]);

  assert.equal(kept.act(ANNA, { act: 'edit', id, text: 'second' }, 1), true);
  assert.equal(kept.act(ANNA, { act: 'edit', id, reply, text: 'better' }, 1), true);
  assert.deepEqual(texts(), ['second', true, 'better', true]);
  assert.equal(comment()?.at, at);

  let heard = 0;
  kept.onChange(() => {
    heard += 1;
  });
  assert.equal(kept.act(ANNA, { act: 'edit', id, text: 'second' }, 1), true);
  assert.equal(heard, 0);
  assert.ok(kept.act(ANNA, { act: 'remove', id, reply }, 1));
  assert.equal(kept.act(ANNA, { act: 'edit', id, reply, text: 'late' }, 1), false);
  assert.ok(kept.act(ANNA, { act: 'remove', id }, 1));
  assert.equal(kept.act(ANNA, { act: 'edit', id, text: 'late' }, 1), false);
});

test("done is the host's alone, also when act is called straight", () => {
  const { kept, add } = setup();
  const id = add(ANNA);
  assert.equal(kept.act(ANNA, { act: 'done', id, done: true }, 1), false);
  assert.equal(kept.view(1)(ANNA.id)[0]?.done, false);
  assert.equal(kept.act(HOST, { act: 'done', id, done: true }, 1), true);
  assert.equal(kept.view(1)(ANNA.id)[0]?.done, true);
});

test('each person sees what is theirs, and no view holds an id of a person', () => {
  const { kept, add } = setup();
  const id = add(ANNA, 'first');
  add(PIOTR, 'second');
  assert.ok(kept.act(PIOTR, { act: 'reply', id, text: 'one' }, 1));
  assert.ok(kept.act(ANNA, { act: 'reply', id, text: 'two' }, 1));
  assert.ok(kept.act(ANNA, { act: 'thumb', id, on: true }, 1));
  const seen = (who: string) =>
    kept
      .view(1)(who)
      .map((one) => ({
        text: one.text,
        mine: one.mine,
        thumbs: one.thumbs,
        replies: one.replies.map((reply) => [reply.text, reply.mine]),
      }));
  assert.deepEqual(seen(ANNA.id), [
    { text: 'second', mine: false, thumbs: { count: 0, mine: false }, replies: [] },
    {
      text: 'first',
      mine: true,
      thumbs: { count: 1, mine: true },
      replies: [
        ['one', false],
        ['two', true],
      ],
    },
  ]);
  assert.deepEqual(seen(PIOTR.id)[1]?.thumbs, { count: 1, mine: false });
  assert.equal(seen(PIOTR.id)[0]?.mine, true);
  assert.doesNotMatch(JSON.stringify(kept.view(1)(ANNA.id)), /person-/);
});

test('each act tells the id of its comment, and a view gives that one alone', () => {
  const { kept, add } = setup();
  const heard: (string | undefined)[] = [];
  kept.onChange((id) => heard.push(id));
  const id = add(ANNA, 'first');
  const other = add(ANNA, 'second');
  assert.ok(kept.act(PIOTR, { act: 'reply', id, text: 'one' }, 1));
  const reply = kept.view(1)(ANNA.id, id)[0]?.replies[0]?.id ?? '';
  assert.ok(kept.act(PIOTR, { act: 'thumb', id, on: true }, 1));
  assert.ok(kept.act(HOST, { act: 'done', id, done: true }, 1));
  assert.ok(kept.act(PIOTR, { act: 'remove', id, reply }, 1));
  assert.deepEqual(
    kept
      .view(1)(ANNA.id, id)
      .map((one) => one.text),
    ['first'],
  );
  assert.ok(kept.act(ANNA, { act: 'remove', id }, 1));
  assert.deepEqual(kept.view(1)(ANNA.id, id), []);
  assert.deepEqual(heard, [id, other, id, id, id, id, id]);
});

test("a new name goes on that person's comments and replies alone, and is told once", () => {
  const { kept, add, changed } = setup();
  const id = add(ANNA, 'first');
  const other = add(PIOTR, 'second');
  assert.ok(kept.act(PIOTR, { act: 'reply', id, text: 'his' }, 1));
  assert.ok(kept.act(ANNA, { act: 'reply', id: other, text: 'hers' }, 1));
  const heard: (string | undefined)[] = [];
  kept.onChange((one) => heard.push(one));
  const told = changed.length;

  kept.call(ANNA.id, 'Basia');
  const names = kept
    .view(1)(ANNA.id)
    .map((one) => [one.by, one.replies.map((reply) => reply.by)]);
  assert.deepEqual(names, [
    ['Piotr', ['Basia']],
    ['Basia', ['Piotr']],
  ]);
  assert.deepEqual(heard, [undefined]);
  assert.equal(changed.length, told + 1);

  // The same name again, and somebody who wrote nothing.
  kept.call(ANNA.id, 'Basia');
  kept.call('person-ola', 'Ola');
  assert.deepEqual(heard, [undefined]);
  assert.equal(changed.length, told + 1);
});

test('an act that changes nothing is done, and tells nobody', () => {
  const { kept, add, changed } = setup();
  const id = add();
  let heard = 0;
  const stop = kept.onChange(() => {
    heard += 1;
  });
  const thumb: CommentAct = { act: 'thumb', id, on: true };
  assert.equal(kept.act(PIOTR, thumb, 1), true);
  assert.equal(kept.act(PIOTR, thumb, 1), true);
  assert.equal(heard, 1);
  assert.equal(kept.view(1)(PIOTR.id)[0]?.thumbs.count, 1);
  assert.deepEqual(changed, ['shop', 'shop']);
  stop();
  assert.equal(kept.act(PIOTR, { ...thumb, on: false }, 1), true);
  assert.equal(heard, 1);
});
