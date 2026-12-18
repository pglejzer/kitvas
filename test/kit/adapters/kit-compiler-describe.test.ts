import assert from 'node:assert/strict';
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createKitCompiler } from '../../../src/kit/adapters/kit-compiler.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

const FIXTURES = join(PLUGIN_ROOT, 'test', 'fixtures', 'compile', 'react');

/** A project with `fixture-ui` installed. */
const project = tempDir('kitvas-describe-');
cpSync(join(FIXTURES, 'fixture-ui'), join(project, 'node_modules', 'fixture-ui'), {
  recursive: true,
});

test('an installed package is described from its types, end to end', async () => {
  const described = await createKitCompiler().describe(
    project,
    { type: 'npm', package: 'fixture-ui' },
    undefined,
  );
  assert.ok(described);
  assert.equal(described.source.type, 'npm');
  assert.deepEqual(described.missing, []);
  assert.deepEqual(described.components.map((one) => one.name).sort(), [
    'Badge',
    'Box',
    'Button',
    'Card',
    'CardFooter',
    'CardSection',
    'Slot',
  ]);
  const footer = described.components.find((one) => one.name === 'CardFooter');
  assert.deepEqual(footer?.import, { from: 'fixture-ui', name: 'Card', member: 'Footer' });
  assert.deepEqual(
    described.helpers.map((one) => one.name),
    ['useTheme'],
  );
  const skipped = described.skipped.map((one) => one.name);
  assert.ok(skipped.includes('ThemeContext'));
  assert.ok(skipped.includes('formatPrice'));
  assert.deepEqual(described.styles, ['fixture-ui/styles.css']);
});
