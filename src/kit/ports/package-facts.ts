// What a package's modules offer, read by running them in an offline page. A read that cannot
// happen is an answer, never an exception.

import type { VueFacts } from '../../compile/index.ts';

export interface PackageFacts {
  read(request: {
    project: string;
    package: string;
    /** The modules to import: a package's specifiers, or absolute files with forward slashes. */
    modules: string[];
    /** The name of the component a module exports by default, by module. */
    names?: Record<string, string>;
  }): Promise<{ state: 'read'; facts: VueFacts } | { state: 'not-read'; why: string }>;
}
