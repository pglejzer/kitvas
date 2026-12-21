// `trialKit`, the look a provider gives: round 0 draws every example and counts the custom
// properties its page reads that resolve to nothing (`DrawnExample.unresolved`). A provider
// candidate is judged when an example failed or some example counts one, and is kept only when
// the sample's total falls to at most half and no sampled example stops drawing or loses its own mark. One not named for a
// provider is judged only when its own example counts at most half of what most examples do. The
// package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  describedOf,
  drawing,
  kitOf,
  npmProject,
  type Page,
  piece,
  providerOf,
  THREW,
  trial,
} from './trial-fixtures.ts';

const SHELL = piece('Shell', 'Shell words');
const CARD = piece('Card', 'Card words');
const BADGE = piece('Badge', 'New');

const UNSET = 3;

test('a component not named for a provider whose own example reads fewer unset names is kept when it lowers the rest', async () => {
  const project = npmProject([SHELL, CARD, BADGE]);
  // Only an element of Shell sets the kit's variables: Shell's own example reads them all.
  const { calls, draw } = drawing(({ code, providers }: Page) => ({
    unresolved: code.includes('<Shell') || providers.includes('Shell') ? 0 : UNSET,
  }));
  const report = await trial(
    project,
    describedOf([SHELL, CARD, BADGE], [providerOf('Shell')]),
    draw,
  );
  assert.deepEqual(
    kitOf(project).runtime.providers.map((one) => one.import.name),
    ['Shell'],
  );
  assert.deepEqual(report.providers, ['Shell']);
  // Judged on the examples that count unset names, outside Shell's own family.
  assert.deepEqual(
    calls
      .filter((call) => call.providers.length > 0 && call.keys !== undefined)
      .map((call) => call.keys),
    [['Card.1', 'Badge.1']],
  );
  assert.deepEqual(report.open, []);
});

test('twin: a component not named for a provider whose own example reads as many unset names as the rest is never judged', async () => {
  const project = npmProject([SHELL, CARD, BADGE]);
  // Shell would lower the count, but its own example shows it sets nothing for itself.
  const { calls, draw } = drawing(({ providers }: Page) => ({
    unresolved: providers.includes('Shell') ? 0 : UNSET,
  }));
  const report = await trial(
    project,
    describedOf([SHELL, CARD, BADGE], [providerOf('Shell')]),
    draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, []);
  assert.deepEqual(report.providers, []);
  assert.ok(calls.every((call) => call.providers.length === 0));
});

test('a named provider whose drawing lowers no count is judged and not kept', async () => {
  const project = npmProject([CARD, BADGE]);
  const { calls, draw } = drawing(() => ({ unresolved: UNSET }));
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('ThemeProvider')]),
    draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, []);
  assert.deepEqual(report.providers, []);
  // It was tried (the gate opened for the count alone), on the examples that count unset names.
  assert.deepEqual(
    calls.filter((call) => call.providers.includes('ThemeProvider')).map((call) => call.keys),
    [['Card.1', 'Badge.1']],
  );
});

test('a named provider that lowers the count of every sampled example is kept with nothing failing', async () => {
  const project = npmProject([CARD, BADGE]);
  const { draw } = drawing(({ providers }: Page) => ({
    unresolved: providers.includes('ThemeProvider') ? 0 : UNSET,
  }));
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('ThemeProvider')]),
    draw,
  );
  assert.deepEqual(
    kitOf(project).runtime.providers.map((one) => one.import.name),
    ['ThemeProvider'],
  );
  assert.deepEqual(report.providers, ['ThemeProvider']);
});

test('a candidate that lowers the count but makes one sampled example fail is not kept', async () => {
  const project = npmProject([CARD, BADGE]);
  const { draw } = drawing(({ code, providers }: Page) =>
    providers.includes('PaintProvider')
      ? code.includes('<Badge')
        ? THREW
        : { unresolved: 0 }
      : { unresolved: UNSET },
  );
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('PaintProvider')]),
    draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, []);
  assert.deepEqual(report.providers, []);
});

test('a candidate under which every sampled example draws but its own mark is gone is not kept', async () => {
  const project = npmProject([SHELL, CARD, BADGE]);
  // Shell hides its children: the examples show and read no unset name, and nothing of theirs lands.
  const { draw } = drawing(({ code, providers }: Page) =>
    providers.includes('Shell')
      ? { unresolved: 0, tags: {} }
      : { unresolved: code.includes('<Shell') ? 0 : UNSET },
  );
  const report = await trial(
    project,
    describedOf([SHELL, CARD, BADGE], [providerOf('Shell')]),
    draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, []);
  assert.deepEqual(report.providers, []);
});

test('a component not named for a provider whose own example lands no mark is never judged: its count says nothing', async () => {
  const project = npmProject([SHELL, CARD, BADGE]);
  // Shell's own example shows and is clean but nothing of it lands, so it reads no name at all.
  const { calls, draw } = drawing(({ code }: Page) =>
    code.includes('<Shell') ? { unresolved: 0, tags: {} } : { unresolved: UNSET },
  );
  const report = await trial(
    project,
    describedOf([SHELL, CARD, BADGE], [providerOf('Shell')]),
    draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, []);
  assert.deepEqual(report.providers, []);
  assert.ok(calls.every((call) => call.providers.length === 0));
});

test('a component whose own example sets one name of ten is never judged: no provider is drawn', async () => {
  const project = npmProject([SHELL, CARD, BADGE]);
  // Shell's own element sets one of the ten names the page reads; the page under it would set all.
  const { calls, draw } = drawing(({ code, providers }: Page) => ({
    unresolved: code.includes('<Shell') ? 9 : providers.includes('Shell') ? 0 : 10,
  }));
  const report = await trial(
    project,
    describedOf([SHELL, CARD, BADGE], [providerOf('Shell')]),
    draw,
  );
  assert.deepEqual(kitOf(project).runtime.providers, []);
  assert.deepEqual(report.providers, []);
  assert.ok(calls.every((call) => call.providers.length === 0));
});

test('a named candidate that lowers the sampled total from 20 to 15 is not kept; to 10 it is', async () => {
  const lowering = (card: number, badge: number) => async () => {
    const project = npmProject([CARD, BADGE]);
    const { draw } = drawing(({ code, providers }: Page) => ({
      unresolved: providers.includes('ThemeProvider')
        ? code.includes('<Card')
          ? card
          : badge
        : 10,
    }));
    return trial(project, describedOf([CARD, BADGE], [providerOf('ThemeProvider')]), draw);
  };
  assert.deepEqual((await lowering(8, 7)()).providers, []);
  assert.deepEqual((await lowering(5, 5)()).providers, ['ThemeProvider']);
});

test('of two candidates that lower the count, the lower total wins, whatever their order', async () => {
  const project = npmProject([CARD, BADGE]);
  // Each sampled example reads ten names; one candidate leaves four, the other none.
  const { draw } = drawing(({ providers }: Page) => ({
    unresolved: providers.includes('SlightProvider')
      ? 4
      : providers.includes('FullProvider')
        ? 0
        : 10,
  }));
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('SlightProvider'), providerOf('FullProvider')]),
    draw,
  );
  assert.deepEqual(report.providers, ['FullProvider']);
});

test('of two candidates with the same total, the one whose marks landed on more examples wins', async () => {
  const project = npmProject([CARD, BADGE]);
  const { draw } = drawing(({ code, providers }: Page) => ({
    unresolved: providers.length > 0 ? 1 : UNSET,
    // Under the first, Badge draws and its mark is gone.
    ...(providers.includes('LeakyProvider') && code.includes('<Badge') ? { tags: {} } : {}),
  }));
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('LeakyProvider'), providerOf('SteadyProvider')]),
    draw,
  );
  assert.deepEqual(report.providers, ['SteadyProvider']);
});

test('of two candidates with the same total and marks, the one under which the page is lighter wins, whatever their order', async () => {
  const lighter = async (names: string[]) => {
    const project = npmProject([CARD, BADGE]);
    const { draw } = drawing(({ providers }: Page) => ({
      unresolved: providers.length > 0 ? 0 : UNSET,
      lightness: providers.includes('DarkProvider') ? 0.05 : 1,
    }));
    return trial(project, describedOf([CARD, BADGE], names.map(providerOf)), draw);
  };
  assert.deepEqual((await lighter(['DarkProvider', 'LightProvider'])).providers, ['LightProvider']);
  assert.deepEqual((await lighter(['LightProvider', 'DarkProvider'])).providers, ['LightProvider']);
});

test('control: a lighter candidate with a higher total loses to a darker one with a lower total', async () => {
  const project = npmProject([CARD, BADGE]);
  const { draw } = drawing(({ providers }: Page) => ({
    unresolved: providers.includes('DarkProvider')
      ? 0
      : providers.includes('LightProvider')
        ? 2
        : 10,
    lightness: providers.includes('DarkProvider') ? 0.05 : 1,
  }));
  const report = await trial(
    project,
    describedOf([CARD, BADGE], [providerOf('LightProvider'), providerOf('DarkProvider')]),
    draw,
  );
  assert.deepEqual(report.providers, ['DarkProvider']);
});

test('a component not named for a provider is never drawn once a named candidate is kept, whatever it would give', async () => {
  const project = npmProject([SHELL, CARD, BADGE]);
  // The named provider lowers the total to 6 of 20; Shell would lower it to 0.
  const { calls, draw } = drawing(({ code, providers }: Page) => ({
    unresolved: providers.includes('ThemeProvider')
      ? 3
      : providers.includes('Shell') || code.includes('<Shell')
        ? 0
        : 10,
  }));
  const report = await trial(
    project,
    describedOf([SHELL, CARD, BADGE], [providerOf('ThemeProvider'), providerOf('Shell')]),
    draw,
  );
  assert.deepEqual(report.providers, ['ThemeProvider']);
  assert.ok(calls.every((call) => !call.providers.includes('Shell')));
});

test('twin: with no named candidate kept, a component not named for a provider is still judged and kept', async () => {
  const project = npmProject([SHELL, CARD, BADGE]);
  const { calls, draw } = drawing(({ code, providers }: Page) => ({
    unresolved: providers.includes('Shell') || code.includes('<Shell') ? 0 : 10,
  }));
  const report = await trial(
    project,
    describedOf(
      [SHELL, CARD, BADGE],
      [providerOf('AlphaProvider'), providerOf('BetaProvider'), providerOf('Shell')],
    ),
    draw,
  );
  assert.deepEqual(report.providers, ['Shell']);
  assert.ok(calls.some((call) => call.providers.includes('AlphaProvider')));
  assert.ok(calls.some((call) => call.providers.includes('BetaProvider')));
});

test('a kit whose examples read no unset name and all draw runs no provider round', async () => {
  const project = npmProject([CARD, BADGE]);
  const { calls, draw } = drawing();
  await trial(project, describedOf([CARD, BADGE], [providerOf('ThemeProvider')]), draw);
  assert.ok(calls.every((call) => call.providers.length === 0));
});

test("the kit's own providers are never judged for the look", async () => {
  const own = { import: { from: 'fixture-ui', name: 'ToneProvider' }, props: {}, bindings: {} };
  const project = npmProject([CARD, BADGE], [own]);
  const { calls, draw } = drawing(() => ({ unresolved: UNSET }));
  await trial(project, describedOf([CARD, BADGE], [providerOf('ThemeProvider')]), draw);
  assert.ok(calls.every((call) => call.providers.join() === 'ToneProvider'));
});
