// What a package's modules offer, read by running them in an offline page. A read that cannot
// happen is an answer, never an exception.

import type { VueFacts } from '../../compile/index.ts';

export interface PackageFacts {
  read(request: {
    project: string;
    package: string;
    /** The modules of the package to import. */
    modules: string[];
  }): Promise<{ state: 'read'; facts: VueFacts } | { state: 'not-read'; why: string }>;
}
