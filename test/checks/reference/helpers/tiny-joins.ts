// An invented published package whose view calls a method with what no read can know, for the
// reference run: a tag whose class is what a method it inherits joins from what another method
// answers and from an input, and that hands the same method a value that is no data; and an
// attribute a function its base holds as a field, no method of any prototype, glues. Built as
// `tiny-package.ts` builds its package: the framework's own declarations and the framework linked
// from kitvas's node_modules.

import { tempProject } from '../../../render/helpers/temp-project.ts';
import { BESIDE, factory, frameworkVersion, STARTED } from './tiny-package.ts';

export const JOINS = '@tiny/joins';

/** The package's entry points, as the compiler lists them. */
export const JOINS_ENTRIES = [`${JOINS}/tag`];

/** The one module: the class that holds the two methods, then the tag. */
const tag = (version: string): string => String.raw`import * as i0 from '@angular/core';
import { input } from '@angular/core';

function glue(...names) {
  return names.join('-');
}

class TinyNamed {
  names = { root: 'wd-tag' };
  glue = glue;
  part(name) {
    return this.names[name];
  }
  join(...names) {
    return names.filter((name) => typeof name === 'string').join(' ');
  }
}

class TinyTag extends TinyNamed {
  tone = input('plain');
  owner = this;
  ${factory('TinyTag', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '17.1.0',
    version: '${version}',
    type: TinyTag,
    isStandalone: true,
    selector: 'wd-tag',
    inputs: {
      tone: {
        classPropertyName: 'tone',
        publicName: 'tone',
        isSignal: true,
        isRequired: false,
        transformFunction: null,
      },
    },
    ngImport: i0,
    template:
      "<span [class]=\"join(part('root'), tone())\" [attr.data-owner]=\"join('owned', owner)\" [attr.data-glued]=\"glue('wd', tone())\"></span>",
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

export { TinyTag };
`;

/** The package's files by their path in the project, forward slashes. */
function packageFiles(): Record<string, string> {
  const at = `node_modules/${JOINS}`;
  const version = frameworkVersion();
  const manifest = {
    name: JOINS,
    version: '1.0.0',
    type: 'module',
    sideEffects: false,
    exports: {
      './package.json': { default: './package.json' },
      './tag': { default: './fesm2022/tag.mjs' },
    },
    peerDependencies: { '@angular/core': version },
  };
  return {
    [`${at}/package.json`]: `${JSON.stringify(manifest, null, 2)}\n`,
    [`${at}/fesm2022/tag.mjs`]: tag(version),
  };
}

/**
 * A new project with the invented package installed and the framework's packages linked beside
 * it. Removed by `removeProject` of `tiny-package.ts`, which unlinks the same packages first.
 */
export const joinsProject = (): string => tempProject([...STARTED, ...BESIDE], packageFiles());
