// The flows of a studio started without a project's flows file.

import type { FlowsFile } from '../../shared/index.ts';

/** The flows of a studio started without any. */
export const noFlows = (): FlowsFile => ({ schemaVersion: 1, flows: [] });

/** Such a studio keeps no flows. */
export const noSaveFlows = (): void => undefined;
