// The framework's own stand-ins of `framework.js` (`carry/framework.ts`), run as the kit runs them,
// on a runtime that holds only the token a stand-in is made of.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CARRIED_NAMES,
  frameworkText,
} from '../../../../../src/compile/domain/front/angular/carry/framework.ts';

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

interface Differs {
  factory: () => {
    find: (list: unknown[]) => {
      create: (track?: unknown) => { diff: (list: unknown[]) => unknown };
    };
  };
}

// Failed while the framework's differs were not carried: a class that asked for them lost that
// field and the differ it makes of them, and its later read of the differ, outside any step, threw
// on the page.
test("the framework's differs are carried: a differ made of them reports no change in any list", async () => {
  assert.ok(CARRIED_NAMES.has('IterableDiffers'));
  const loaded = (await import(asModule(frameworkOnBareRuntime()))) as { IterableDiffers: Differs };
  const differ = loaded.IterableDiffers.factory()
    .find([])
    .create((_at: number, item: unknown) => item);
  assert.equal(differ.diff([]), null);
  assert.equal(differ.diff(['one', 'two', 'three']), null);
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
