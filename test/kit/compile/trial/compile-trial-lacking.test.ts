// `trialKit`, what the first draw of every example lacks (`DrawnExample.lacking`): the sheets of the
// project's packages that draw its icons and fonts are written into kit.json before the next round.
// The packages are invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { createProjectFiles } from '../../../../src/kit/adapters/project-files.ts';
import { trialKit } from '../../../../src/kit/app/compile-trial.ts';
import type { DrawExamples, Lacking } from '../../../../src/kit/index.ts';
import { writeText } from '../../helpers/project-kit.ts';
import { compileDeps, fakeCompiler, KIT_ID, kitText } from '../fixtures.ts';
import {
  describedOf,
  drawing,
  npmProject,
  PACKAGE_NAME,
  type Page,
  piece,
  THREW,
  trial,
} from './trial-fixtures.ts';

const CARD = piece('Card', 'Card words');
const BADGE = piece('Badge', 'New');

const ICONS = '@acme/glyphs';
const FONTS = '@acme/font-plain';

const face = (weight: number): string =>
  `@font-face { font-family: 'Plain'; font-weight: ${weight}; src: url(${weight}.woff2); }\n`;

/** The kit's project with an icon font and a font among its dependencies. */
function projectOf(): string {
  const project = npmProject([CARD, BADGE]);
  const files = {
    'package.json': JSON.stringify({ dependencies: { [ICONS]: '2.0.0', [FONTS]: '1.1.0' } }),
    [`node_modules/${ICONS}/package.json`]: JSON.stringify({ name: ICONS, version: '2.0.0' }),
    [`node_modules/${ICONS}/css/glyphs.css`]:
      '.glyph-check::before { content: "\\F012"; }\n.glyph-plus::before { content: "\\F013"; }\n',
    [`node_modules/${FONTS}/package.json`]: JSON.stringify({ name: FONTS, version: '1.1.0' }),
    [`node_modules/${FONTS}/400.css`]: face(400),
    [`node_modules/${FONTS}/500.css`]: face(500),
    [`node_modules/${FONTS}/700.css`]: face(700),
    [`node_modules/${FONTS}/900.css`]: face(900),
  };
  for (const [path, text] of Object.entries(files)) {
    writeText(join(project, ...path.split('/')), text);
  }
  return project;
}

type Runtime = {
  packages: { name: string; version: string }[];
  styles: { imports: string[] };
};
const runtimeOf = (project: string): Runtime =>
  (JSON.parse(kitText(project, 'kit.json')) as { runtime: Runtime }).runtime;

/** Bold too, which no page has: a browser draws a heading in it. */
const SHEETS = [`${ICONS}/css/glyphs.css`, ...[400, 500, 700].map((one) => `${FONTS}/${one}.css`)];
const OWN_PACKAGES = [
  { name: PACKAGE_NAME, version: '1.0.0' },
  { name: 'react', version: '19.3.1' },
];

/** Card lacks one icon and the regular weight, Badge the other icon and the medium weight. */
const lackingIn = ({ code }: Page): { lacking: Lacking } =>
  code.includes('<Card')
    ? { lacking: { classes: ['glyph-check'], fonts: [{ family: 'Plain', weights: [400] }] } }
    : { lacking: { classes: ['glyph-plus'], fonts: [{ family: 'Plain', weights: [500, 400] }] } };

test('the sheets the pages lack and their packages are written before the next round, once', async () => {
  const project = projectOf();
  /** The imports kit.json holds as each draw begins. */
  const imports: string[][] = [];
  // A Badge that threw is tried again, so a round follows the first draw.
  const { draw } = drawing((page) => ({
    ...(page.code.includes('<Badge') ? THREW : {}),
    ...lackingIn(page),
  }));
  const watched: DrawExamples = async (...asked) => {
    const session = await draw(...asked);
    return (
      session && {
        ...session,
        draw(...keys) {
          imports.push(runtimeOf(project).styles.imports);
          return session.draw(...keys);
        },
      }
    );
  };
  await trial(project, describedOf([CARD, BADGE]), watched);
  assert.deepEqual(imports.slice(0, 2), [[], SHEETS]);
  const written = runtimeOf(project);
  assert.deepEqual(written.styles.imports, SHEETS);
  assert.deepEqual(written.packages, [
    ...OWN_PACKAGES,
    { name: ICONS, version: '2.0.0' },
    { name: FONTS, version: '1.1.0' },
  ]);

  await trial(project, describedOf([CARD, BADGE]), watched);
  assert.deepEqual(runtimeOf(project), written, 'a second compile adds none twice');
});

test('pages that lack nothing, what no package gives and a compile with names add no sheet', async () => {
  const whole = projectOf();
  await trial(whole, describedOf([CARD, BADGE]), drawing().draw);
  assert.deepEqual(runtimeOf(whole).styles.imports, []);

  const lacking = { classes: ['other-mark'], fonts: [{ family: 'Fancy', weights: [400] }] };
  await trial(whole, describedOf([CARD, BADGE]), drawing(() => ({ lacking })).draw);
  assert.deepEqual(runtimeOf(whole).styles.imports, []);
  assert.deepEqual(runtimeOf(whole).packages, OWN_PACKAGES);

  const { kits, kitWriter } = compileDeps(whole, fakeCompiler());
  const { draw } = drawing(lackingIn);
  const deps = { kits, kitWriter, draw, projectFiles: createProjectFiles };
  const named = { taking: new Set(['Card']), held: new Map<string, unknown>() };
  await trialKit(deps, whole, KIT_ID, describedOf([CARD, BADGE]), named);
  assert.deepEqual(runtimeOf(whole).styles.imports, []);
});
