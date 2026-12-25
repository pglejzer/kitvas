// The plain objects a package exports, read by running it in one offline page of the check's browser.

import type { ExportedObject } from '../../../kit/index.ts';
import { z } from '../../../shared/index.ts';
import type { Browser } from '../../ports/browser.ts';
import { bundlePage, type PackagePageDeps, runPage } from './package-page.ts';

const ObjectsSchema = z.array(
  z.array(z.strictObject({ path: z.array(z.string()), value: z.string() })),
);

/** The objects package `name` of `project` exports; none, never an error, when it cannot be read. */
export async function packageExports(
  deps: PackagePageDeps & { browser: Browser },
  project: string,
  name: string,
): Promise<ExportedObject[]> {
  try {
    const reads = { starter: 'package-objects', reader: 'objectsOf' };
    const { js, errors } = await bundlePage(deps, project, reads, [name]);
    if (errors.length > 0) return [];
    const answer = await runPage(deps.browser, project, js);
    // The value comes from the package's code.
    return answer.state === 'read' ? ObjectsSchema.parse(answer.value) : [];
  } catch {
    return [];
  }
}
