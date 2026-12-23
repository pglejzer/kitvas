// The one field for a name in the pages' scripts: the host's two in the panel and a guest's own.

import { cleanName } from '../../../src/shared/values/said.ts';
import { MAX_GUEST_NAME } from '../../../src/shared/values/share.ts';

/** A field that holds what is typed to the rule of a name. */
export function nameField(): HTMLInputElement {
  const field = document.createElement('input');
  field.className = 'k-field';
  field.maxLength = MAX_GUEST_NAME;
  field.autocomplete = 'off';
  field.addEventListener('input', (event) => {
    // A letter still being composed is left alone, or it could never be finished.
    if ((event as InputEvent).isComposing) return;
    const letters = cleanName(field.value);
    // Set only when it differs, so the caret stays.
    if (field.value !== letters) field.value = letters;
  });
  return field;
}
