// A temp project with the invented Vue package and the icon sheet it leaves to the application
// installed, and `vue`, `react` and `react-dom` linked from kitvas's own node_modules.

import { cpSync, mkdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { PLUGIN_ROOT } from '../../../src/shared/env/paths.ts';
import { tempDir } from '../../helpers/tmp.ts';

export const VUE_PACKAGE = '@tiny/vue-widgets';
const ICON_PACKAGE = '@tiny/glyphs';

const LINKED = ['vue', 'react', 'react-dom', '@types/react'];

const inModules = (project: string, name: string): string =>
  join(project, 'node_modules', ...name.split('/'));

export function vueProject(): string {
  const project = tempDir('kitvas-vue-');
  const dependencies = { [VUE_PACKAGE]: '1.0.0', [ICON_PACKAGE]: '2.0.0' };
  writeFileSync(
    join(project, 'package.json'),
    `${JSON.stringify({ name: 'vue-app', private: true, dependencies })}\n`,
  );
  const fixtures = join(PLUGIN_ROOT, 'test', 'fixtures', 'compile');
  cpSync(join(fixtures, 'vue-tiny'), inModules(project, VUE_PACKAGE), { recursive: true });
  cpSync(join(fixtures, 'tiny-glyphs'), inModules(project, ICON_PACKAGE), { recursive: true });
  const type = process.platform === 'win32' ? 'junction' : 'dir';
  for (const name of LINKED) {
    mkdirSync(dirname(inModules(project, name)), { recursive: true });
    symlinkSync(
      join(PLUGIN_ROOT, 'node_modules', ...name.split('/')),
      inModules(project, name),
      type,
    );
  }
  return project;
}

/** The links go first, one by one: a recursive delete must never reach kitvas's own node_modules. */
export function removeVueProject(project: string): void {
  for (const name of LINKED) unlinkSync(inModules(project, name));
  try {
    rmSync(project, { recursive: true, force: true, maxRetries: 3 });
  } catch {
    // A file still in use; the system's temp folder is cleaned anyway.
  }
}
