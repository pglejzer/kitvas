import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { confirmDialog } from '../../../../client/studio/trash/confirm.ts';
import { type FakeNode, fakeDialogPage } from '../../../helpers/studio/fake-dialog.ts';

let page: ReturnType<typeof fakeDialogPage>;
beforeEach(() => {
  page = fakeDialogPage();
});
afterEach(() => page.restore());

const TEXTS = { title: 'Title', body: 'Body', confirm: 'Yes', cancel: 'No' };

function buttons(): FakeNode[] {
  return (
    page
      .dialog()
      ?.all()
      .filter((node) => node.tag === 'button') ?? []
  );
}

test('a delete has the danger button, and Cancel answers no', async () => {
  const answer = confirmDialog(TEXTS);
  const [cancel, confirm] = buttons();
  assert.equal(confirm?.className, 'k-btn k-btn-line trash-danger');
  assert.equal(page.dialog()?.children.length, 3);
  cancel?.fire('click');
  assert.equal(await answer, false);
});

test('an extra element stands before the buttons, and a primary button is not the danger one', async () => {
  const extra = document.createElement('label');
  const answer = confirmDialog({ ...TEXTS, extra, primary: true });
  const [, confirm] = buttons();
  assert.equal(confirm?.className, 'k-btn k-btn-primary');
  assert.equal(page.dialog()?.children[2], extra as unknown);
  confirm?.fire('click');
  assert.equal(await answer, true);
});
