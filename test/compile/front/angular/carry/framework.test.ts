// The framework's own stand-ins of `framework.js` (`carry/framework.ts`), run as the kit runs them,
// on a runtime that holds only the token a stand-in is made of.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CARRIED_NAMES,
  frameworkText,
} from '../../../../../src/compile/domain/front/angular/carry/framework.ts';
import { keyOf, ofFramework } from '../../../../../src/compile/domain/front/angular/carry/packs.ts';

const asModule = (text: string): string =>
  `data:text/javascript;base64,${Buffer.from(text).toString('base64')}`;

/** The text of `framework.js` on a runtime whose token keeps its factory and whose other names are empty. */
function frameworkOnBareRuntime(): string {
  const names =
    /^import \{ ([^}]*) \} from/m.exec(frameworkText('runtime'))?.[1]?.split(', ') ?? [];
  const runtime = names.map((name) =>
    name === 'Token'
      ? 'export class Token { constructor(description, options) { this.factory = options?.factory; } }'
      : `export const ${name} = undefined;`,
  );
  return frameworkText(asModule(runtime.join('\n')));
}

// Failed while a module of the framework's own package took a stand-in's name from a module beside
// it as the framework's real code, which asks for what no copy gives: it threw as a class started.
test("a module beside one of the framework's own is the framework; one beside a package's own is not", () => {
  const core = new Set(['@tiny/core']);
  const pack = (name: string) => ({
    name,
    files: new Map<string, string>(),
    entries: new Map([[name, 'fesm2022/main.mjs']]),
    needs: [],
  });
  const packs = [pack('wd-kit'), pack('@tiny/core')];
  assert.equal(ofFramework(core, './_part.mjs', packs, keyOf(1, 'fesm2022/_part.mjs')), true);
  assert.equal(ofFramework(core, './_part.mjs', packs, keyOf(0, 'fesm2022/_part.mjs')), false);
  assert.equal(ofFramework(core, '@tiny/common', packs, undefined), true);
  // Failed while a stand-in's name taken from a package of the framework that is read beside it was
  // that package's own: a class that cleans an address asked an empty class for it.
  const read = [...packs, pack('@tiny/common')];
  assert.equal(ofFramework(core, '@tiny/common', read, keyOf(2, 'fesm2022/main.mjs')), true);
  assert.equal(ofFramework(core, 'wd-kit', read, keyOf(0, 'fesm2022/main.mjs')), false);
});

// Failed while the framework's platform id was not carried: a class that asked for it lost that
// field, its check of the browser platform failed, and the work it does only in a browser (a
// listener on the window's width that sets a class at a narrow width) never ran in the copy.
test("the framework's platform id is carried as the browser's", async () => {
  assert.ok(CARRIED_NAMES.has('PLATFORM_ID'));
  const loaded = (await import(asModule(frameworkOnBareRuntime()))) as {
    PLATFORM_ID: { factory: () => unknown };
  };
  assert.equal(loaded.PLATFORM_ID.factory(), 'browser');
});

// Failed while the renderer asked the missing element for its classes: the framework only reports
// that throw, and in a copy it ended on the page, from a stream the class listens to.
test("the framework's renderer writes a class on the element it is given, and on none while its caller has none yet", async () => {
  const loaded = (await import(asModule(frameworkOnBareRuntime()))) as {
    Renderer2: { factory: () => Record<'addClass' | 'removeClass', (...given: unknown[]) => void> };
  };
  const renderer = loaded.Renderer2.factory();
  const names = new Set(['wd-old']);
  const classList = {
    add: (name: string) => names.add(name),
    remove: (name: string) => names.delete(name),
  };
  renderer.addClass({ classList }, 'wd-new');
  renderer.removeClass({ classList }, 'wd-old');
  assert.deepEqual([...names], ['wd-new']);
  assert.doesNotThrow(() => renderer.addClass(undefined, 'wd-new'));
  assert.doesNotThrow(() => renderer.removeClass(undefined, 'wd-new'));
});

// Failed while the framework's pending tasks were not carried: a directive whose effect adds one
// before it loads a picture lost that effect, and the copy never drew the picture.
test("the framework's pending tasks are carried: a task ends when its class says so, and work given is run", async () => {
  assert.ok(CARRIED_NAMES.has('PendingTasks'));
  const loaded = (await import(asModule(frameworkOnBareRuntime()))) as {
    PendingTasks: { factory: () => { add: () => () => void; run: (work: () => void) => void } };
  };
  const tasks = loaded.PendingTasks.factory();
  assert.equal(tasks.add()(), undefined);
  const ran: string[] = [];
  tasks.run(() => ran.push('work'));
  assert.deepEqual(ran, ['work']);
});

// Failed while what the framework's own pipes read of it was not carried: a pipe of a stream or of a
// number threw as the copy drew, and the copy drew nothing.
test("what the framework's own pipes ask of it is carried: whether a value is a promise or a stream, and the data of the default locale", async () => {
  for (const name of ['isPromise', 'isSubscribable', 'findLocaleData', 'LocaleDataIndex'])
    assert.ok(CARRIED_NAMES.has(`ɵ${name}`), name);
  const loaded = (await import(asModule(frameworkOnBareRuntime()))) as {
    ɵisPromise: (value: unknown) => boolean;
    ɵisSubscribable: (value: unknown) => boolean;
    ɵfindLocaleData: () => unknown[];
    ɵLocaleDataIndex: Record<string, number>;
  };
  assert.equal(loaded.ɵisPromise(Promise.resolve()), true);
  assert.equal(loaded.ɵisPromise(null), false);
  assert.equal(loaded.ɵisSubscribable({ subscribe: () => undefined }), true);
  assert.equal(loaded.ɵisSubscribable('text'), false);
  const at = loaded.ɵLocaleDataIndex;
  assert.equal(at.NumberFormats, 14);
  assert.deepEqual(loaded.ɵfindLocaleData()[at.NumberFormats ?? -1], [
    '#,##0.###',
    '#,##0%',
    '¤#,##0.00',
    '#E0',
  ]);
});

// Failed while the framework's check for a development build was not carried: a class that asked it
// before it warned of a picture it could not load threw in that handler, and the throw ended the copy.
test("the framework's check for a development build is carried, and says a copy is none", async () => {
  assert.ok(CARRIED_NAMES.has('isDevMode'));
  const loaded = (await import(asModule(frameworkOnBareRuntime()))) as { isDevMode: () => boolean };
  assert.equal(loaded.isDevMode(), false);
});

// Failed while the framework's contexts of security were not carried: a table a module built from
// them was a lost value, and a binding directive's effect threw at its first look-up in it.
test("the framework's contexts of security are carried by their numbers", async () => {
  assert.ok(CARRIED_NAMES.has('SecurityContext'));
  const loaded = (await import(asModule(frameworkOnBareRuntime()))) as {
    SecurityContext: Record<string, number>;
  };
  assert.equal(loaded.SecurityContext.HTML, 1);
  assert.equal(loaded.SecurityContext.URL, 4);
});
