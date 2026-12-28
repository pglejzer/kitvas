// The classes a catalog page has no style for (`InspectReport.lacking`): an icon drawn by the sheet
// of an icon font the page does not have is an empty element whose class no rule names.

/** Runs in the page: the classes its style rules name, each once. */
export function readNamedClasses(): string[] {
  const named = new Set<string>();
  const read = (rules: CSSRuleList): void => {
    for (const rule of Array.from(rules)) {
      if ('selectorText' in rule) {
        const { selectorText } = rule as CSSStyleRule;
        for (const [, name = ''] of selectorText.matchAll(/\.((?:\\.|[^\s.:#>+~*,()[\]&\\])+)/g)) {
          named.add(name.replace(/\\(.)/g, (_, char: string) => char));
        }
      }
      if ('cssRules' in rule) read(rule.cssRules as CSSRuleList);
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      read(sheet.cssRules);
    } catch {
      // A sheet of another origin cannot be read.
    }
  }
  return [...named];
}

/**
 * Runs in the page: the classes no style rule names (`readNamedClasses`), each once, of the elements
 * that draw nothing: no child, no text, no picture behind it, nothing before or after it. An element
 * that draws by itself (a field, a picture, a shape) takes no `::before`, so its classes are no
 * icon's.
 */
export function readLackingClasses(names: string[]): string[] {
  const named = new Set(names);
  const lacking = new Set<string>();
  const drawnBy = 'svg, svg *, img, input, textarea, select, canvas, video, iframe';
  for (const element of document.querySelectorAll(`body *:not(${drawnBy})`)) {
    const classes = [...element.classList].filter((name) => !named.has(name));
    if (classes.length === 0 || element.childElementCount > 0) continue;
    if ((element.textContent ?? '').trim() !== '') continue;
    const { backgroundImage, maskImage } = getComputedStyle(element);
    if (backgroundImage !== 'none' || maskImage !== 'none') continue;
    const beside = ['::before', '::after'].some(
      (pseudo) => !['none', 'normal'].includes(getComputedStyle(element, pseudo).content),
    );
    if (beside) continue;
    for (const name of classes) lacking.add(name);
  }
  return [...lacking];
}
