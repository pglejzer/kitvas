// Every route of the studio's tables, asked by someone who may not: with nothing, from another site,
// under another host name, as another page's form. A route added later is held to it too.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apiRoutes } from '../../../src/studio/api/routes.ts';
import { assetRoutes } from '../../../src/studio/pages/asset-routes.ts';
import { FONT_FILES } from '../../../src/studio/pages/fonts.ts';
import { pageRoutes } from '../../../src/studio/pages/routes.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';
import { apiDeps } from '../../helpers/studio/api.ts';
import { call, fakeAssets, pageCookie, shopStudio } from '../../helpers/studio/studio.ts';
import { t } from '../../helpers/translate.ts';

/** The checks stand before any look at a parameter, so one word does for each. */
const addressOf = (template: string): string => template.replaceAll(/\{\w+\}/g, 'shop');

/** What a browser says when a page of another site makes the request. */
const ELSEWHERE = { origin: 'http://evil.example', 'sec-fetch-site': 'cross-site' };

test('every API route refuses a stranger, another site, another host name and a form', async () => {
  const { studio, store } = await shopStudio();
  try {
    const cookie = await pageCookie(studio);
    const own = { cookie, origin: studio.url };
    const evilHost = `evil.example:${studio.port}`;
    const form = 'application/x-www-form-urlencoded';
    const everyRoute: [string, Record<string, string>, number[]][] = [
      ['nothing', { origin: studio.url }, [401]],
      ['a cookie of another studio', { ...own, cookie: `kitvas_${studio.port}=x` }, [401]],
      ['another site', { cookie, ...ELSEWHERE }, [403]],
      ['another host name', { cookie, host: evilHost, origin: `http://${evilHost}` }, [403]],
    ];
    // A parameter that names no such thing is a 404 before the body is looked at.
    const everyWrite: typeof everyRoute = [
      ['no origin', { cookie, 'content-type': 'application/json' }, [403]],
      ['an origin in a sandbox', { cookie, origin: 'null' }, [403]],
      ['a form', { ...own, 'content-type': form }, [404, 415]],
      ['a form of plain text', { ...own, 'content-type': 'text/plain' }, [404, 415]],
    ];
    const routes = apiRoutes(apiDeps({ drafts: store }));
    assert.ok(routes.length > 50, 'the whole table');
    for (const { id, method, path, policy } of routes) {
      // A browser sends no Origin with a GET, so a `person` GET is held like a read.
      const reads = policy === 'read' || method === 'GET';
      const tries = reads ? everyRoute : [...everyRoute, ...everyWrite];
      for (const [who, headers, refusals] of tries) {
        const body = reads ? {} : { body: '{}' };
        const input = { method, path: addressOf(path), headers, ...body };
        const answer = await call(studio.port, input);
        assert.ok(refusals.includes(answer.status), `${id}, ${who}: ${answer.status}`);
      }
    }
    // The person's own page does get in, so the refusals above say something.
    const read = await call(studio.port, { path: '/api/v1/drafts', headers: own });
    assert.equal(read.status, 200);
  } finally {
    await studio.close();
  }
});

test('every page, script and font of the studio is shut without its cookie', async () => {
  const { studio, store } = await shopStudio();
  try {
    const cookie = await pageCookie(studio);
    const routes = [
      ...pageRoutes({
        drafts: store,
        kits: builtinKits(),
        t,
        skin: '',
        frame: { port: studio.framePort, key: 'k3y' },
        version: '1.10.0',
        projectKit: () => 'kitvas-ui',
      }),
      ...assetRoutes(fakeAssets),
    ];
    // A script and a font go by a list of names, looked at before the cookie.
    const files: Record<string, string> = { asset: 'page.js', font: FONT_FILES[0] ?? '' };
    for (const { id, path } of routes) {
      const address = addressOf(path.replace('{name}', files[id] ?? '{name}'));
      const shut = await call(studio.port, { path: address });
      assert.equal(shut.status, 401, id);
      const elsewhere = await call(studio.port, {
        path: address,
        headers: { cookie, ...ELSEWHERE },
      });
      assert.equal(elsewhere.status, 403, `${id} from another site`);
      const renamed = { cookie, host: `evil.example:${studio.port}` };
      const other = await call(studio.port, { path: address, headers: renamed });
      assert.equal(other.status, 403, `${id} under another host name`);
    }
  } finally {
    await studio.close();
  }
});
