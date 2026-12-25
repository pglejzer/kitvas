// The starter's choice of how the framework runs: the run's page loads no zone library, and a
// package that reads the framework's router finds one with no routes. A class a module declares is
// imported through that module.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { importable, named, noRoutes, noZone } from '../../../client/starters/angular-mount.ts';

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
