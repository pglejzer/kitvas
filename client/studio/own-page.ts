// A page of this studio, fetched again as inert markup: the one place where the studio's scripts
// turn text into markup. The pages' policy has the browser refuse that everywhere else
// (`studioHeaders`), so what a guest, a file or a page wrote never becomes markup by a slip.

import { MARKUP_POLICY } from '../../src/shared/values/names.ts';

/** The members of Trusted Types used here; the DOM library does not have them yet. */
type Policy = { createHTML(text: string): string };
type TrustedTypes = { createPolicy(name: string, rules: Policy): Policy };

const plain: Policy = { createHTML: (text) => text };
const { trustedTypes } = globalThis as { trustedTypes?: TrustedTypes };
const policy = trustedTypes?.createPolicy(MARKUP_POLICY, plain) ?? plain;

/** The page at `href` as the studio serves it now; throws when it answers with an error. */
export async function ownPage(href: string): Promise<DocumentFragment> {
  const response = await fetch(href, {
    credentials: 'same-origin',
    headers: { accept: 'text/html' },
  });
  if (!response.ok) throw new Error(`The page answered ${response.status}.`);
  // A template's content runs and applies nothing. A parsed document would take this page's
  // policy, and the fresh page's `<style>` (another nonce) would log a violation.
  const template = document.createElement('template');
  template.innerHTML = policy.createHTML(await response.text());
  return template.content;
}
