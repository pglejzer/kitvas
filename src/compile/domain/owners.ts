// The sheets that style a host where it stands: those with a rule whose selector starts with the
// host, by one of its classes or by its own tag, in the selector's first compound. Such a sheet
// styles the host alone on a page, so the look reads it (rule 11) and the view loads it. A
// selector that names the host only inside another element (`.menu .item`) does not.

/** What a host is known by: its classes, and its tags (a tag with a hyphen is its own). */
export type Host = { tags: readonly string[]; classes: readonly string[] };

/** The first compound of one selector of a sheet: its tag, and its classes outside parentheses. */
export type Head = { tag: string | null; classes: string[] };

const CLASS = /\.((?:\\.|[\w-])+)/g;

/** The selector list of each rule of `css`, its strings emptied; at-rule preludes are left out. */
export function selectorsOf(css: string): string[] {
  const bare = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
  return [...bare.matchAll(/([^{};]*)\{/g)].flatMap(([, prelude = '']) => {
    const selectors = prelude.trim();
    return selectors === '' || selectors.startsWith('@') ? [] : [selectors];
  });
}

/** The first compound of each selector of each rule of `css`; at-rule preludes are left out. */
export function headsOf(css: string): Head[] {
  const heads: Head[] = [];
  for (const selectors of selectorsOf(css)) {
    let flat = selectors.replace(/\[[^\]]*\]/g, '');
    if (flat === '') continue;
    while (/\([^()]*\)/.test(flat)) flat = flat.replace(/\([^()]*\)/g, '');
    for (const selector of flat.split(',')) {
      const first = selector.trim().split(/[\s>+~]+/)[0] ?? '';
      heads.push({
        tag: /^[A-Za-z][\w-]*/.exec(first)?.[0].toLowerCase() ?? null,
        classes: [...first.matchAll(CLASS)].map(([, name = '']) => name.replace(/\\/g, '')),
      });
    }
  }
  return heads;
}

/** Whether a sheet, read as `heads`, has a rule that styles the host where it stands. */
export function stylesHost(heads: readonly Head[], host: Host): boolean {
  const own = host.tags.filter((tag) => tag.includes('-'));
  return heads.some(
    (head) =>
      head.classes.some((name) => host.classes.includes(name)) ||
      (head.tag !== null && own.includes(head.tag)),
  );
}
