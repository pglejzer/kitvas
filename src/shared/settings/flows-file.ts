// The project's `.kitvas/flows.json`: the click-through flows, read and written whole.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ownPath, workspaceDir } from '../env/paths.ts';
import { FLOWS_FILE, type FlowsFile, FlowsFileSchema } from '../values/flows.ts';

const flowsPath = (cwd: string): string => join(workspaceDir(cwd), FLOWS_FILE);

/** The project's flows; none when the file is missing or broken. */
export function readFlows(cwd: string): FlowsFile {
  try {
    const parsed = FlowsFileSchema.safeParse(JSON.parse(readFileSync(flowsPath(cwd), 'utf8')));
    if (parsed.success) return parsed.data;
  } catch {
    // Missing or not JSON: flows only help the person, so it reads as none.
  }
  return { schemaVersion: 1, flows: [] };
}

export function writeFlows(cwd: string, file: FlowsFile): void {
  mkdirSync(workspaceDir(cwd), { recursive: true });
  writeFileSync(ownPath(flowsPath(cwd)), `${JSON.stringify(file, null, 2)}\n`);
}
