// Writes the lessons report: each repeated group with its places, its rules file and a few fixes.
import type { Group } from './groups.ts';

const FIXES_SHOWN = 3;

function section(group: Group): string {
  const shown = group.fixes.slice(0, FIXES_SHOWN).map((fix) => {
    const where = fix.file === null ? fix.place : `${fix.place} ${fix.file}`;
    return [`### ${where}`, '```diff', ...fix.lines, '```'].join('\n');
  });
  return [
    `## ${group.key}`,
    '',
    `Places (${group.places.length}): ${group.places.join(', ')}`,
    `Rules file: ${group.target}`,
    '',
    ...shown,
  ].join('\n');
}

export function lessonsReport(groups: readonly Group[], date: string): string {
  const head = `# Lessons report ${date}`;
  if (groups.length === 0) return `${head}\n\nNo group repeats yet.\n`;
  return `${head}\n\n${groups.map(section).join('\n\n')}\n`;
}
