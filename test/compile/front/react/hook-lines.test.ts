// An example's hook calls as leading `const` lines of its function. Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { liftHooks } from '../../../../src/compile/index.ts';

test('a hook call becomes a leading line, and its name stands where the call stood', () => {
  assert.equal(
    liftHooks('<ThingProvider value={useThing()}>Thing</ThingProvider>', [
      'ThingProvider',
      'useThing',
    ]),
    'const thing = useThing();\n<ThingProvider value={thing}>Thing</ThingProvider>',
  );
});

test('a hook call inside the function a wrapper is given leaves that function', () => {
  assert.equal(
    liftHooks('<Wrap>{() => <><GizmoProvider value={useGizmo()}>Gizmo</GizmoProvider></>}</Wrap>', [
      'Wrap',
      'GizmoProvider',
      'useGizmo',
    ]),
    'const gizmo = useGizmo();\n<Wrap>{() => <><GizmoProvider value={gizmo}>Gizmo</GizmoProvider></>}</Wrap>',
  );
});

test('a hook call takes its arguments with it, calls among them', () => {
  assert.equal(
    liftHooks('<Box store={useStore({ defaultOpened: true })} />', ['Box', 'useStore']),
    'const store = useStore({ defaultOpened: true });\n<Box store={store} />',
  );
  assert.equal(
    liftHooks('<Plan range={useRange({ from: new Date(), rows: makeRows([]) })} size={0} />', [
      'Plan',
      'useRange',
      'makeRows',
    ]),
    'const range = useRange({ from: new Date(), rows: makeRows([]) });\n<Plan range={range} size={0} />',
  );
});

test('two calls are two lines in the order they stand, two of one hook numbered', () => {
  assert.equal(
    liftHooks('<Pair left={usePicker()} right={usePicker()} />', ['Pair', 'usePicker']),
    'const picker = usePicker();\nconst picker2 = usePicker();\n<Pair left={picker} right={picker2} />',
  );
  assert.equal(
    liftHooks('<Outer value={useOuter()}><Inner value={useInner()} /></Outer>', [
      'Outer',
      'useOuter',
      'Inner',
      'useInner',
    ]),
    'const outer = useOuter();\nconst inner = useInner();\n<Outer value={outer}><Inner value={inner} /></Outer>',
  );
});

test('a name an import holds, or one JavaScript reserves, takes the next number', () => {
  assert.equal(
    liftHooks('<Shelf store={useStore()} skin={store} />', ['Shelf', 'useStore', 'store']),
    'const store2 = useStore();\n<Shelf store={store2} skin={store} />',
  );
  assert.equal(
    liftHooks('<ToggleProvider value={useSwitch()} />', ['ToggleProvider', 'useSwitch']),
    'const switch2 = useSwitch();\n<ToggleProvider value={switch2} />',
  );
});

test('an example that calls no hook keeps its bytes, a function whose name only holds "use" included', () => {
  for (const code of [
    '<Card>Card</Card>',
    '<Box bag={reuseBag()} />',
    '<Box bag={useful({ items: [] })}>useThing</Box>',
  ]) {
    assert.equal(liftHooks(code, ['Box', 'Card', 'reuseBag', 'useful']), code);
  }
});
