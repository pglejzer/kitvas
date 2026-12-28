import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import {
  Router,
  usePagesRouter,
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
  useSelectedLayoutSegments,
  withRouter,
} from '../../../client/next/router.ts';

const drawn = (read: () => ReactNode): string => renderToString(createElement(read));

const address = (): string => drawn(() => `${usePathname()}?${useSearchParams()}`);

test('the address starts at / and moves with the router, back and forward too', () => {
  assert.equal(address(), '/?');
  Router.push('/docs/api?tab=code');
  assert.equal(address(), '/docs/api?tab=code');
  // From the address that shows, as a browser reads it.
  Router.replace('?tab=demo');
  assert.equal(address(), '/docs/api?tab=demo');
  Router.back();
  assert.equal(address(), '/?');
  Router.back();
  assert.equal(address(), '/?');
  Router.forward();
  assert.equal(address(), '/docs/api?tab=demo');
  Router.back();
});

test('an address of another site moves nothing', () => {
  Router.push('https://example.com/away');
  assert.equal(address(), '/?');
});

test('the router is one object, so an effect that names it runs once', () => {
  drawn(() => {
    assert.equal(useRouter(), Router);
    return null;
  });
});

test('a page has no parameters and no segments, and neither is null', () => {
  assert.equal(
    drawn(() => JSON.stringify([useParams(), useSelectedLayoutSegments()])),
    '[{},[]]',
  );
});

test('the router of next/router reads the address and takes one in parts', () => {
  Router.push({ pathname: '/list', query: { page: '2' } });
  const Named = withRouter<{ name: string }>(({ router, name }) =>
    createElement('b', null, `${name} ${router.asPath}`),
  );
  assert.equal(renderToString(createElement(Named, { name: 'at' })), '<b>at /list?page=2</b>');
  assert.equal(
    drawn(() => `${usePagesRouter().pathname} ${usePagesRouter().query.page}`),
    '/list 2',
  );
  Router.back();
});
