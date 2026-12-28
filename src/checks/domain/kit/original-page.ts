// The page kitvas draws an original on (ADR 0093): the markup an agent wrote for one example of a
// `code` kit, with the project's own compiled styles, standing as a catalog page stands. Pure: the
// step `original` of `kit verify` reads the files, compiles the styles and gives the frame's rule.

/** The attribute on the root of every kit component in an original; its value is the name. */
export const SCOPE_MARK = 'data-kv-scope';
/**
 * The attribute on the element a run of the package presses to open the example's component: the
 * directive that opens it, in a compiled kit's mount.
 */
export const PRESS_MARK = 'data-kv-press';
/**
 * The attribute on the component a run of the package opens by calling its own method, in a
 * compiled kit's mount; its value is the method.
 */
export const OPEN_MARK = 'data-kv-open';
/**
 * Beside `OPEN_MARK`, on a component whose method takes the event a person opens it with: the run
 * gives that method an event made on the component's own element.
 */
export const EVENT_MARK = 'data-kv-event';
/**
 * The attribute on a component a run of the package opens by calling a method of a service whose
 * stream feeds it, in a compiled kit's mount; its value is JSON: the service (`name`, `from`), the
 * method, what it is given (`given`: the text, or an object whose members hold the text or the
 * component's own element) and the example's text.
 */
export const FEED_MARK = 'data-kv-feed';
/**
 * The attribute on what a component passes into a nested one (a Vue slot's content, what Angular
 * projects); its value is the name of the component that passes it.
 */
export const SLOT_MARK = 'data-kv-slot';
/**
 * The attribute on the element that has focus, in the markup of a state a run of the package kept
 * (ADR 0129): the page that draws the state puts focus there. `ring` where it shows a ring a press
 * alone does not give.
 */
export const FOCUS_MARK = 'data-kv-focus';
/**
 * The attribute on the element under the pointer, in the markup of such a state; its value is how
 * far the pointer is from the left and the top of its box, `<x> <y>`. The state may have moved the
 * control from where it stands at rest: the page that draws the state puts the pointer there.
 */
export const POINT_MARK = 'data-kv-point';
/**
 * On a canvas a package drew on, the picture it held as a data URL: no markup holds it, and the
 * page of the original draws it.
 */
export const CANVAS_MARK = 'data-kv-canvas';
/**
 * On the host of each example of a run of the package, its key: how the walk finds the example's
 * elements in the page, and stands it alone there (ADR 0129).
 */
export const EXAMPLE_MARK = 'data-kv-example';
/**
 * On each element opening an example drew in a run of the package, the example's key: how the walk
 * finds what it opened, and hides what the other examples opened (ADR 0129). Only in the run's
 * page: no original and no state holds it.
 */
export const OPENED_MARK = 'data-kv-opened';
/** How the id of each style sheet the walk itself puts in the run's page begins. */
export const WALK_SHEET = 'kitvas-walk-';
/** On each element of the body that holds what an action opened outside the example (ADR 0187). */
export const OUTSIDE_MARK = 'data-kv-outside';
/** In such an element, on each part the action did not open: only while it is read. */
export const APART_MARK = 'data-kv-apart';

/**
 * The frame an original and its copy stand in, whatever a project's styles or a package's code put
 * on the page itself (a lock on the body that takes its padding or its overflow): every element
 * `around` the examples is a plain block with no box and no ground of its own, and the `body` keeps
 * the frame's 16 px. What a component inherits (font, colour, custom properties) is untouched.
 */
export const pinnedFrame = (around: string, body: string): string => `
${around} {
  display: block !important; position: static !important; float: none !important;
  width: auto !important; min-width: 0 !important; max-width: none !important;
  height: auto !important; min-height: 0 !important; max-height: none !important;
  margin: 0 !important; padding: 0 !important; border: 0 !important;
  overflow: visible !important; scrollbar-gutter: auto !important;
  transform: none !important; columns: auto !important; contain: none !important;
  background: none !important;
}
${body} { padding: 16px !important; }
`;

export type OriginalStyle = {
  css: string;
  /** The component these styles reach alone; undefined for styles of the whole page. */
  scope: string | undefined;
};

/** The app's shell of a `code` kit (`source.shell`), as the kit's contract holds it. */
export type OriginalShell = {
  html: Record<string, string>;
  body: Record<string, string>;
  /** From the outside in. */
  wrappers: { tag: string; attributes: Record<string, string> }[];
};

export type OriginalPageInput = {
  markup: string;
  /** In the order they apply. */
  styles: OriginalStyle[];
  /** The page address of the project folder, ending in `/`: relative addresses start there. */
  base: string;
  /** The rule of kitvas's own frame, the one a catalog page has (`CATALOG_BODY_RULE`). */
  frame: string;
  shell: OriginalShell | undefined;
  /** The page's elements around this example's component (its `around`), inside the shell. */
  around?: OriginalShell['wrappers'] | undefined;
};

/** The names on the marks of an original, each once, in the order they first appear. */
export function originalMarks(markup: string): string[] {
  const names = new Set<string>();
  for (const match of markup.matchAll(new RegExp(`${SCOPE_MARK}\\s*=\\s*["']([^"']*)["']`, 'g'))) {
    if (match[1]) names.add(match[1]);
  }
  return [...names];
}

/** The index of the bracket that closes the one at `open`; -1 when none does. */
function closing(text: string, open: number): number {
  let depth = 0;
  for (let at = open; at < text.length; at += 1) {
    if (text[at] === '(') depth += 1;
    else if (text[at] === ')') {
      depth -= 1;
      if (depth === 0) return at;
    }
  }
  return -1;
}

/**
 * `:host` is the web's own name for a component's root: here it is the marked element. A selector
 * that depends on what is around the component (`:host-context`) cannot be drawn: it is left as a
 * name no browser reads, so `needsBuild` reports it.
 */
function rootSelectors(css: string, mark: string): string {
  let out = '';
  let at = 0;
  for (;;) {
    const next = css.indexOf(':host', at);
    if (next === -1) return out + css.slice(at);
    out += css.slice(at, next);
    const after = next + ':host'.length;
    const follow = css[after] ?? '';
    const end = follow === '(' ? closing(css, after) : -1;
    if (end !== -1) {
      out += `${mark}:is(${css.slice(after + 1, end)})`;
      at = end + 1;
    } else {
      out += follow === '(' || /[\w-]/.test(follow) ? ':kv-unread' : mark;
      at = after;
    }
  }
}

/**
 * Styles that reach one component alone (spike 13). The scope starts at the parent of the marked
 * root, because a plain selector inside `@scope` never matches the scope's own root; it ends at the
 * root's siblings and at everything inside a nested component's root but what this component passes
 * into it (`SLOT_MARK`) and the element that holds that: the app's scoped styles reach it too.
 */
export function scopedCss(css: string, name: string): string {
  const mark = `[${SCOPE_MARK}="${name}"]`;
  const slot = `[${SLOT_MARK}="${name}"]`;
  const ends = `:scope > :not(${mark}), ${mark} [${SCOPE_MARK}] > :not(${slot}, :has(${slot}))`;
  return `@scope (:has(> ${mark})) to (${ends}) {\n${rootSelectors(css, mark)}\n}\n`;
}

/** A style as the page holds it: the text `scanStyles` reads for the probe. */
export const sheetCss = ({ css, scope }: OriginalStyle): string =>
  scope === undefined ? css : scopedCss(css, scope);

/**
 * The loader of the page. Once it is parsed, each `<template data-kv-in-place>` (an element
 * HTML moves out of the table part its source draws it in) has what it holds put before it, as the
 * copy's runtime makes that element beside its own template, and each canvas is drawn with the
 * picture it held (`CANVAS_MARK`): the page has loaded only once those pictures have, so none is
 * shot before it is drawn. Once it has loaded, `data-kv-prop-<name>="<JSON
 * primitive>"` (a property the app sets from script, such as `indeterminate`) sets
 * `element[<camelCase name>]` and the attribute goes. A value that is no JSON string, number or
 * boolean is skipped. `data-kv-focus-class="<class> …"` (a class the app's script adds while focus
 * is inside the element) is added on `focusin` and taken off after `focusout`, and the attribute
 * goes. Only the page kitvas writes holds it, never a fragment (`originalIssue`
 * refuses a script).
 */
const PROPERTY_LOADER = `<script>
(function () {
  var prefix = 'data-kv-prop-';
  document.addEventListener('DOMContentLoaded', function () {
    var places = document.querySelectorAll('template[data-kv-in-place]');
    for (var k = 0; k < places.length; k += 1) places[k].before(places[k].content.cloneNode(true));
    document.querySelectorAll('canvas[${CANVAS_MARK}]').forEach(paint);
  });
  function apply() {
    var all = document.querySelectorAll('*');
    for (var i = 0; i < all.length; i += 1) {
      var element = all[i];
      var names = element.getAttributeNames();
      for (var j = 0; j < names.length; j += 1) {
        var name = names[j];
        if (name.indexOf(prefix) !== 0) continue;
        var raw = element.getAttribute(name);
        element.removeAttribute(name);
        var value;
        try { value = JSON.parse(raw); } catch (error) { continue; }
        var kind = typeof value;
        if (kind !== 'string' && kind !== 'number' && kind !== 'boolean') continue;
        element[name.slice(prefix.length).replace(/-([a-z0-9])/g, function (all, letter) {
          return letter.toUpperCase();
        })] = value;
      }
      var focusClasses = element.getAttribute('data-kv-focus-class');
      if (focusClasses === null) continue;
      element.removeAttribute('data-kv-focus-class');
      watchFocus(element, focusClasses.split(/\\s+/).filter(Boolean));
    }
  }
  function paint(canvas) {
    var image = new Image();
    image.onload = function () { canvas.getContext('2d').drawImage(image, 0, 0); };
    image.src = canvas.getAttribute('${CANVAS_MARK}');
    canvas.removeAttribute('${CANVAS_MARK}');
  }
  function watchFocus(element, classes) {
    function sync() {
      for (var c = 0; c < classes.length; c += 1) {
        element.classList.toggle(classes[c], element.matches(':focus-within'));
      }
    }
    element.addEventListener('focusin', sync);
    element.addEventListener('focusout', function () { window.requestAnimationFrame(sync); });
  }
  if (document.readyState === 'complete') apply();
  else window.addEventListener('load', apply);
})();
</script>`;

const escapeAttribute = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** ' name="value"' for each attribute. */
const attributesOf = (attributes: Record<string, string>): string =>
  Object.entries(attributes)
    .map(([name, value]) => ` ${name}="${escapeAttribute(value)}"`)
    .join('');

/**
 * The whole document: the styles in order, the frame's own rule last, the markup in `#root`, and
 * the app's shell and the example's page around it. The page's own mount has the id `root`, so a
 * wrapper never takes it: a rule the project wrote for `#root` already applies.
 */
export function originalPage({
  markup,
  styles,
  base,
  frame,
  shell,
  around = [],
}: OriginalPageInput): string {
  const html = { lang: 'en', ...shell?.html };
  const wrappers = [...(shell?.wrappers ?? []), ...around].map(({ tag, attributes }) => {
    const kept = Object.fromEntries(
      Object.entries(attributes).filter(([name, value]) => name !== 'id' || value !== 'root'),
    );
    return { open: `<${tag}${attributesOf(kept)}>`, close: `</${tag}>` };
  });
  const sheet = (css: string): string =>
    `<style>\n${css.replace(/<\/(style)/gi, '<\\/$1')}\n</style>`;
  return [
    '<!doctype html>',
    `<html${attributesOf(html)}>`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<base href="${escapeAttribute(base)}">`,
    ...styles.map((style) => sheet(sheetCss(style))),
    sheet(frame),
    PROPERTY_LOADER,
    '</head>',
    `<body${attributesOf(shell?.body ?? {})}>`,
    ...wrappers.map((wrapper) => wrapper.open),
    `<div id="root">${markup}</div>`,
    ...wrappers.map((wrapper) => wrapper.close).reverse(),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

/** What a page must be able to read for the styles to show as written. */
export type StyleScan = {
  /** Every selector of every style rule, each once. */
  selectors: string[];
  /** Every declaration of a style rule, each once; custom properties are left out. */
  declarations: [property: string, value: string][];
  /** The names of the at-rules, each once, without the `@`. */
  atRules: string[];
};

/** The at-rules of CSS itself; any other needs a build of the project. */
const STANDARD_AT_RULES = new Set([
  'charset',
  'container',
  'counter-style',
  'font-face',
  'font-feature-values',
  'font-palette-values',
  'import',
  'keyframes',
  '-webkit-keyframes',
  'layer',
  'media',
  'namespace',
  'page',
  'position-try',
  'property',
  'scope',
  'starting-style',
  'supports',
  'view-transition',
]);
const KEYFRAMES = new Set(['keyframes', '-webkit-keyframes']);
/** At-rules whose block holds declarations, not rules. */
const DECLARATION_BLOCKS = new Set([
  'counter-style',
  'font-face',
  'font-feature-values',
  'font-palette-values',
  'page',
  'position-try',
  'property',
  'view-transition',
]);

type Block = 'style' | 'group' | 'keyframes' | 'plain';

/** `@import` of an address on the network: `https://…`, `http://…` or `//…`, bare or in `url()`. */
const REMOTE_IMPORT = /^@import\s+(?:url\(\s*)?["']?(?:https?:)?\/\//i;

/** `text` cut at the commas that stand outside brackets and strings. */
function splitList(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let from = 0;
  for (let at = 0; at < text.length; at += 1) {
    const char = text[at] ?? '';
    if (quote !== '') {
      if (char === '\\') at += 1;
      else if (char === quote) quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '(' || char === '[') depth += 1;
    else if (char === ')' || char === ']') depth = Math.max(0, depth - 1);
    else if (char === ',' && depth === 0) {
      parts.push(text.slice(from, at));
      from = at + 1;
    }
  }
  parts.push(text.slice(from));
  return parts.map((part) => part.trim().replace(/\s+/g, ' ')).filter((part) => part !== '');
}

/** Reads CSS text block by block; comments and strings never open or close a block. */
export function scanStyles(css: string): StyleScan {
  const selectors = new Set<string>();
  const declarations = new Map<string, [string, string]>();
  const atRules = new Set<string>();
  const stack: Block[] = [];
  let buffer = '';
  let depth = 0;

  const atName = (text: string): string => /^@([\w-]+)/.exec(text)?.[1]?.toLowerCase() ?? '';
  const statement = (): void => {
    const text = buffer.trim();
    buffer = '';
    if (text === '') return;
    if (text.startsWith('@')) {
      // A sheet from the network is no build step: both pages are drawn offline, so neither has it.
      if (!REMOTE_IMPORT.test(text)) atRules.add(atName(text));
      return;
    }
    const colon = text.indexOf(':');
    if (stack.at(-1) !== 'style' || colon <= 0) return;
    const property = text.slice(0, colon).trim();
    const value = text
      .slice(colon + 1)
      .replace(/!\s*important\s*$/i, '')
      .trim()
      .replace(/\s+/g, ' ');
    if (!property.startsWith('--')) declarations.set(`${property}: ${value}`, [property, value]);
  };
  const open = (): void => {
    const prelude = buffer.trim();
    buffer = '';
    const parent = stack.at(-1);
    if (prelude.startsWith('@')) {
      const name = atName(prelude);
      atRules.add(name);
      stack.push(
        KEYFRAMES.has(name) ? 'keyframes' : DECLARATION_BLOCKS.has(name) ? 'plain' : 'group',
      );
    } else if (parent === 'keyframes' || parent === 'plain' || prelude.startsWith('--')) {
      // A keyframe, or a custom property whose value is a block: nothing to read as a rule.
      stack.push('plain');
    } else {
      // A rule nested in a rule may start with a combinator: it then continues its parent.
      for (const part of splitList(prelude)) {
        // An empty list matches nothing, though a browser asked for it alone says it cannot read it.
        if (/:(?:is|where)\(\s*\)/.test(part)) continue;
        selectors.add(parent === 'style' && /^[>+~]/.test(part) ? `& ${part}` : part);
      }
      stack.push('style');
    }
  };

  for (let at = 0; at < css.length; at += 1) {
    const char = css[at] ?? '';
    if (char === '/' && css[at + 1] === '*') {
      const end = css.indexOf('*/', at + 2);
      at = end === -1 ? css.length : end + 1;
    } else if (char === '"' || char === "'") {
      let end = at + 1;
      while (end < css.length && css[end] !== char) end += css[end] === '\\' ? 2 : 1;
      buffer += css.slice(at, end + 1);
      at = end;
    } else if (char === '{' && depth === 0) open();
    else if (char === ';' && depth === 0) statement();
    else if (char === '}' && depth === 0) {
      statement();
      stack.pop();
    } else {
      if (char === '(' || char === '[') depth += 1;
      else if (char === ')' || char === ']') depth = Math.max(0, depth - 1);
      buffer += char;
    }
  }
  statement();
  return {
    selectors: [...selectors],
    declarations: [...declarations.values()],
    atRules: [...atRules].filter((name) => name !== ''),
  };
}

/**
 * A name of one browser engine, the filters of the old Internet Explorer and the first name Safari
 * gave `env()` too: no build step writes it, and the browser reads or drops it as the app's does. Chromium even reads `::-webkit-*` in a
 * sheet while `CSS.supports(selector())` says no.
 */
const ENGINE_NAME =
  /(?:^|[\s:(,@])-(?:webkit|moz|ms|o|khtml)-|:\s*(?:alpha\(opacity|progid:)|\bconstant\(safe-area-/i;

/** A mark of a build step in a value: a function, a Sass or Less variable, an interpolation. */
const BUILD_MARK = /[($@~]|#\{/;

/** A colour or a move written out in numbers: plain CSS, though a function. */
const IN_NUMBERS =
  /\b(?:(?:rgb|hsl)a?|(?:translate|scale|rotate)(?:[XYZ]|3d)?|skew[XY]?)\((?:[\d\s.,%/-]|deg|turn|px|r?em)*\)/gi;

/**
 * A selector browsers drop: a pseudo-class after a pseudo-element (`::after:not(:empty)`), a name
 * written onto a closed bracket (`:where(.x)-left`).
 */
const NO_SELECTOR = /::[\w-]+(?:\([^)]*\))?:(?!:)|\)[\w-]/;

/**
 * What of the styles only the project's own build would make readable: at-rules that are not CSS,
 * an `@import` left in the text, and each selector or declaration (`property: value`) the page did
 * not read (`unread`), unless it is the name of one engine or is one every browser drops, the
 * app's too: a declaration with no build mark in its value that is not `composes` (`cursor: hand`),
 * or a selector that is none (`NO_SELECTOR`). [] when the page shows the styles as
 * the app does.
 */
export function needsBuild(scan: StyleScan, unread: string[]): string[] {
  const found = scan.atRules
    .filter((name) => !STANDARD_AT_RULES.has(name) || name === 'import')
    .map((name) => `@${name}`);
  const declared = new Map(scan.declarations.map((pair) => [`${pair[0]}: ${pair[1]}`, pair]));
  const droppedEverywhere = (item: string): boolean => {
    const pair = declared.get(item);
    if (pair === undefined) return NO_SELECTOR.test(item);
    return pair[0] !== 'composes' && !BUILD_MARK.test(pair[1].replace(IN_NUMBERS, ''));
  };
  return [...found, ...unread].filter(
    (item) => !ENGINE_NAME.test(item) && !droppedEverywhere(item),
  );
}

/** True when the styles change with the width of the page or of a container. */
export function hasBreakpoint(css: string): boolean {
  return /@(?:media|container)\b[^{]*\b(?:width|inline-size)\b/i.test(css);
}
