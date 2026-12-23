import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TOOLS, type Tool } from '../../../hooks/tunnel/tools.ts';

function toolNamed(name: string): Tool {
  const tool = TOOLS.find(({ spec }) => spec.name === name);
  assert.ok(tool);
  return tool;
}

test('the kit tool reads one component or the names of everything', () => {
  const kit = toolNamed('kit');
  assert.deepEqual(kit.route({ tool: 'kit', name: 'Card.Head' }, 0), {
    path: '/kit?name=Card.Head',
  });
  assert.deepEqual(kit.route({ tool: 'kit' }, 0), { path: '/kit' });
  assert.equal(
    kit.say({
      components: [{ name: 'Button', category: 'input', description: 'Starts an action.' }],
      icons: ['plus', 'search'],
      tokens: [{ name: '--kit-space-16', value: '16px' }],
    }),
    'Components:\n- Button (input): Starts an action.\nIcons: plus, search\nTokens:\n- --kit-space-16: 16px',
  );
  assert.equal(kit.say({ component: { name: 'Button' } }), '{"component":{"name":"Button"}}');
});

test('a change says whether it is on the page and what is wrong there', () => {
  const { say } = toolNamed('change');
  assert.equal(
    say({ applied: false, reason: 'The text stands twice in the file.', findings: [] }),
    'Not applied, nothing of it is on the page: The text stands twice in the file.',
  );
  assert.equal(
    say({ applied: true, reason: null, findings: [] }),
    'On the page, with no findings.',
  );
  assert.equal(
    say({
      applied: true,
      reason: null,
      findings: [
        { rule: 'ui/overflow', message: 'It is wider than the page', element: 'a:div', width: 390 },
        { rule: 'ds/raw-value', message: 'A raw size', element: null, width: null },
      ],
    }),
    'On the page, with findings to fix:\n- ui/overflow: It is wider than the page, element a:div, at 390 px\n- ds/raw-value: A raw size',
  );
});

test('a change carries the order of the sections', () => {
  const order = [{ section: 'price-table', after: null }];
  assert.deepEqual(toolNamed('change').route({ tool: 'change', order }, 0), {
    path: '/change',
    body: { files: undefined, links: undefined, routes: undefined, order },
  });
});

test('the variants and the reason close the message by the routes the studio has for them', () => {
  assert.deepEqual(toolNamed('variants').route({ tool: 'variants', variants: [] }, 0), {
    path: '/answer',
    body: { variants: [] },
  });
  assert.deepEqual(toolNamed('cannot').route({ tool: 'cannot', reason: 'No.' }, 0), {
    path: '/fail',
    body: { reason: 'No.' },
  });
  assert.deepEqual(
    TOOLS.filter(({ closes }) => closes).map(({ spec }) => spec.name),
    ['variants', 'cannot'],
  );
});
