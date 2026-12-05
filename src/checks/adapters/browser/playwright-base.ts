// What a catalog page keeps of a base: the body's margin and the font of the example's text.

import type { Page } from 'playwright-core';
import { CATALOG_BODY_RULE } from '../../../render/index.ts';
import type { InspectReport } from '../../ports/browser.ts';

type Declarations = Record<string, string>;

/** The declarations of the first `body { … }` rule of a sheet's text. */
function bodyDeclarations(sheet: string): Declarations {
  const block = /(?:^|\n)body\s*\{([^}]*)\}/.exec(sheet)?.[1] ?? '';
  const found: Declarations = {};
  for (const part of block.split(';')) {
    const at = part.indexOf(':');
    if (at !== -1) found[part.slice(0, at).trim()] = part.slice(at + 1).trim();
  }
  return found;
}

const catalogBody = bodyDeclarations(CATALOG_BODY_RULE);

const sameDeclarations = (a: Declarations, b: Declarations): boolean => {
  const names = Object.keys(a);
  return names.length === Object.keys(b).length && names.every((name) => a[name] === b[name]);
};

/**
 * Whether a rule of the page other than the catalog's own `body` rule sets the body's margin. The
 * rules come from the browser's own list of what matches the body, so a sheet loaded from a file is
 * read as well as one in the page.
 */
async function readMargin(page: Page): Promise<boolean> {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await cdp.send('DOM.querySelector', {
      nodeId: root.nodeId,
      selector: 'body',
    });
    const { matchedCSSRules = [] } = await cdp.send('CSS.getMatchedStylesForNode', { nodeId });
    return matchedCSSRules.some(({ rule }) => {
      if (rule.origin !== 'regular') return false;
      const written: Declarations = {};
      for (const property of rule.style.cssProperties) {
        if (property.text !== undefined && property.implicit !== true)
          written[property.name] = property.value.trim();
      }
      if (!Object.keys(written).some((name) => name.startsWith('margin'))) return false;
      return !(rule.selectorList.text === 'body' && sameDeclarations(written, catalogBody));
    });
  } finally {
    await cdp.detach();
  }
}

/**
 * Runs in the page: whether the first text in `#root` has another font than the body of a blank
 * frame, which is the font a page has when no sheet and no wrapper sets one.
 */
function readFont(): boolean {
  const root = document.getElementById('root') ?? document.body;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let holder: Element | null = null;
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    // A form control draws its text in the browser's own control font, not the page's.
    const inControl = node.parentElement?.closest('button, input, select, textarea') != null;
    if (!inControl && (node.textContent ?? '').trim() !== '') {
      holder = node.parentElement;
      break;
    }
  }
  if (holder === null) return true;
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:absolute;visibility:hidden;width:0;height:0;border:0';
  document.body.appendChild(frame);
  const blank = frame.contentDocument?.body;
  const plain = blank ? frame.contentWindow?.getComputedStyle(blank).fontFamily : undefined;
  frame.remove();
  return plain === undefined ? true : getComputedStyle(holder).fontFamily !== plain;
}

/** A base nobody could read counts as there, so a failed read never blames the kit. */
export async function readBase(page: Page): Promise<InspectReport['base']> {
  const margin = await readMargin(page).catch(() => true);
  const font = await page.evaluate(readFont).catch(() => true);
  return { margin, font };
}
