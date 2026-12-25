// The starter's choice of how the framework runs: the run's page loads no zone library, and a
// package that reads the framework's router finds one with no routes. A class a module declares is
// imported through that module.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  givenTo,
  importable,
  named,
  noRoutes,
  noZone,
  packageProviders,
} from '../../../client/starters/angular-mount.ts';

// Failed before the starter asked for this: a framework that runs on a zone library by default
// refused to start in the run's page, and none of the package's examples was drawn.
test('a framework that can run with no zone library is told to, by the call it has for it', () => {
  const stable = { provideZonelessChangeDetection: () => 'stable' };
  const early = { provideExperimentalZonelessChangeDetection: () => 'early' };
  assert.deepEqual(noZone(stable), ['stable']);
  assert.deepEqual(noZone(early), ['early']);
  // One that has neither runs as it does.
  assert.deepEqual(noZone({}), []);
});

test('the router the project has is given with no routes', () => {
  const asked: unknown[][] = [];
  const router = {
    provideRouter: (routes: unknown[]) => {
      asked.push(routes);
      return 'router';
    },
  };
  // Failed while the run gave none: a class that reads the router threw that it has no provider.
  assert.deepEqual(noRoutes({ '@angular/router': router }), ['router']);
  assert.deepEqual(asked, [[]]);
  // A project without the router gets none.
  assert.deepEqual(noRoutes({}), []);
});

test("a provider function that only sets a token of the framework is the application's choice", () => {
  const MOTION = { name: 'motion' };
  const START = { name: 'start' };
  const framework = { '@angular/core': { MOTION, START } };
  const icons = [{ provide: { name: 'icons' }, useValue: 'round' }];
  const started = [{ provide: START, useValue: () => {}, multi: true }];
  const still = [{ provide: MOTION, useValue: 'none' }];
  const tiny = {
    provideTinyIcons: () => icons,
    provideTinyStart: () => started,
    // As the framework wraps a list for the root alone.
    provideTinyStill: () => ({ ɵproviders: [still] }),
  };
  // Failed while each was called: the package's originals were drawn with their motion turned off.
  assert.deepEqual(packageProviders(framework, { '@tiny/kit': tiny }, {}), [icons, started]);
  // The project's own call of it is made.
  const calls = { provideTinyStill: () => still };
  assert.deepEqual(packageProviders(framework, { '@tiny/kit': tiny }, calls), [
    still,
    icons,
    started,
  ]);
});

test('a class a package offers under the mark of a private name is found by its own name', () => {
  class Mark {}
  class Badge {}
  class Old {}
  const modules = named({ '@tiny/marks': { ɵMark: Mark, Badge, ɵBadge: Old } });
  // Failed while the run asked for the class by its own name alone: the framework was given none.
  assert.equal(modules['@tiny/marks']?.Mark, Mark);
  // What the package offers to all under a name keeps it.
  assert.equal(modules['@tiny/marks']?.Badge, Badge);
});

test('a method of a service is given an empty list, or the shown one beside what picks the component', () => {
  class Shown {}
  const service = { name: 'Windows', from: '@tiny/windows', method: 'open' };
  // Failed while a method that takes a list was given the example's markup.
  assert.deepEqual(givenTo({ ...service, gives: 'list' }, '<i></i>'), []);
  // Failed while the object held the component alone: the service drew another one of its own.
  assert.deepEqual(
    givenTo({ ...service, gives: 'content', member: 'body', set: { kind: 'ask' } }, Shown),
    { kind: 'ask', body: Shown },
  );
  // A method that takes the text or the component itself gets it as it is.
  assert.equal(givenTo({ ...service, gives: 'text' }, 'Saved'), 'Saved');
});

test('a class a module declares is imported through the module that exports it', () => {
  class Mark {}
  class Badge {}
  // A module as the framework defines it: its definition lists what it exports.
  const Shared = Object.assign(class {}, { ɵmod: { exports: () => [Mark] } });
  const core = { isStandalone: (type: unknown) => type === Badge };
  const modules = { '@tiny/marks': { Shared, Mark }, '@tiny/badge': { Badge } };
  // Failed while the run imported the class itself: the framework refused one not standalone.
  assert.equal(importable(core, modules, Mark), Shared);
  // A standalone one is imported as it is; so is one no module exports.
  assert.equal(importable(core, modules, Badge), Badge);
  class Lost {}
  assert.equal(importable(core, modules, Lost), Lost);
});
