// The lessons script: reads a project's log of fixes, groups the ones that repeat and writes a report.
//   node scripts/lessons.ts <project folder>
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FIX_LOG_FILE, type Fix, FixSchema } from '../src/checks/index.ts';
import { LessonsSchema, repeatedGroups } from './lessons/groups.ts';
import { lessonsReport } from './lessons/report.ts';

const project = process.argv[2];
if (project === undefined) throw new Error('Give the project folder whose log to read.');

const root = join(import.meta.dirname, '..');
const logPath = join(project, '.kitvas', FIX_LOG_FILE);
if (!existsSync(logPath)) {
  console.log('no fixes yet');
  process.exit(0);
}

const fixes: Fix[] = [];
let skipped = 0;
for (const line of readFileSync(logPath, 'utf8').split('\n')) {
  if (line.trim() === '') continue;
  try {
    const parsed = FixSchema.safeParse(JSON.parse(line));
    if (parsed.success) fixes.push(parsed.data);
    else skipped += 1;
  } catch {
    skipped += 1;
  }
}

const lessonsPath = join(root, 'docs', 'lessons', 'lessons.json');
const { lessons } = LessonsSchema.parse(JSON.parse(readFileSync(lessonsPath, 'utf8')));
const groups = repeatedGroups(fixes, lessons);
const date = new Date().toISOString().slice(0, 10);
const dir = join(root, 'docs', 'design', 'lessons');
mkdirSync(dir, { recursive: true });
const report = join(dir, `report-${date}.md`);
writeFileSync(report, lessonsReport(groups, date));
console.log(`fixes ${fixes.length}, skipped ${skipped}, groups ${groups.length}, report ${report}`);
