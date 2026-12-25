// A host element's Vue props as React takes them, so the element gets the attributes Vue gives it.
import { camelize, normalizeClass } from 'vue';
import type { Values } from '../instance/instance.ts';
import { isHandler, isListener } from './events.ts';
import { declarationsOf, IMPORTANT, isNoAddress, isOwnAria, PROPERTY_ONLY } from './fields.ts';

// The names React drops or warns about when written as HTML and SVG write them.
const CAMEL = (
  'acceptCharset accessKey allowFullScreen autoCapitalize autoComplete autoCorrect ' +
  'autoPlay autoSave cellPadding cellSpacing charSet classID colSpan contentEditable contextMenu ' +
  'controlsList crossOrigin dateTime disablePictureInPicture disableRemotePlayback encType ' +
  'enterKeyHint fetchPriority formAction formEncType formMethod formNoValidate formTarget ' +
  'frameBorder hrefLang httpEquiv imageSizes imageSrcSet inputMode itemID itemProp itemRef ' +
  'itemScope itemType keyParams keyType marginHeight marginWidth maxLength mediaGroup minLength ' +
  'noModule noValidate playsInline popoverTarget popoverTargetAction radioGroup readOnly ' +
  'referrerPolicy rowSpan spellCheck srcDoc srcLang srcSet tabIndex useMap'
).split(' ');
const JOINED = (
  'accept-charset accent-height alignment-baseline arabic-form baseline-shift cap-height ' +
  'clip-path clip-rule color-interpolation color-interpolation-filters color-profile ' +
  'color-rendering dominant-baseline enable-background fill-opacity fill-rule flood-color ' +
  'flood-opacity font-family font-size font-size-adjust font-stretch font-style font-variant ' +
  'font-weight glyph-name glyph-orientation-horizontal glyph-orientation-vertical horiz-adv-x ' +
  'horiz-origin-x http-equiv image-rendering letter-spacing lighting-color marker-end ' +
  'marker-mid marker-start overline-position overline-thickness paint-order panose-1 ' +
  'pointer-events rendering-intent shape-rendering stop-color stop-opacity ' +
  'strikethrough-position strikethrough-thickness stroke-dasharray stroke-dashoffset ' +
  'stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-width text-anchor ' +
  'text-decoration text-rendering transform-origin underline-position underline-thickness ' +
  'unicode-bidi unicode-range units-per-em v-alphabetic v-hanging v-ideographic v-mathematical ' +
  'vector-effect vert-adv-y vert-origin-x vert-origin-y word-spacing writing-mode x-height ' +
  'xlink:actuate xlink:arcrole xlink:href xlink:role xlink:show xlink:title xlink:type ' +
  'xml:base xml:lang xml:space xmlns:xlink'
).split(' ');
const NAMES = new Map<string, string>([
  ...CAMEL.map((name): [string, string] => [name.toLowerCase(), name]),
  ...JOINED.map((name): [string, string] => [
    name,
    name.replace(/[-:](\w)/g, (_, letter: string) => letter.toUpperCase()),
  ]),
  ['for', 'htmlFor'],
]);

// Under React's spelling: it takes these as true or not at all.
const BOOLEANS = new Set(
  (
    'allowFullScreen async autoPlay checked controls default defer disabled ' +
    'disablePictureInPicture disableRemotePlayback formNoValidate hidden inert itemScope loop ' +
    'multiple muted noModule noValidate open playsInline readOnly required reversed'
  ).split(' '),
);
// The names SVG itself writes with capitals.
const OF_SVG = (
  'attributeName attributeType baseFrequency baseProfile calcMode clipPathUnits diffuseConstant ' +
  'edgeMode externalResourcesRequired filterRes filterUnits glyphRef gradientTransform ' +
  'gradientUnits kernelMatrix kernelUnitLength keyPoints keySplines keyTimes lengthAdjust ' +
  'limitingConeAngle markerHeight markerUnits markerWidth maskContentUnits maskUnits numOctaves ' +
  'pathLength patternContentUnits patternTransform patternUnits pointsAtX pointsAtY pointsAtZ ' +
  'preserveAlpha preserveAspectRatio primitiveUnits refX refY repeatCount repeatDur ' +
  'requiredExtensions requiredFeatures specularConstant specularExponent spreadMethod ' +
  'startOffset stdDeviation stitchTiles surfaceScale systemLanguage tableValues targetX targetY ' +
  'textLength viewBox viewTarget xChannelSelector yChannelSelector zoomAndPan'
).split(' ');
// The names with capitals React takes; any other it wants in lower case, as the browser writes it.
const KNOWN = new Set([
  ...NAMES.values(),
  ...BOOLEANS,
  ...OF_SVG,
  'className',
  'defaultChecked',
  'defaultValue',
]);
// SVG keeps the case of a tag. `a`, `style`, `script` and `title` are read as HTML's.
const DRAWING = new Set(
  (
    'svg animate animateMotion animateTransform circle clipPath defs desc ellipse filter ' +
    'foreignObject g image line linearGradient marker mask path pattern polygon polyline ' +
    'radialGradient rect stop switch symbol text textPath tspan use view'
  ).split(' '),
);
/** An element of SVG, its filter parts too: its tag keeps its case. */
export const isDrawing = (tag: string): boolean => DRAWING.has(tag) || /^fe[A-Z]/.test(tag);
const FIELDS = new Set(['input', 'textarea', 'select']);
// `selected` and `autofocus` are written by `patchFields`: React would give focus while it draws,
// before the element's listeners are there to hear it.
const SKIPPED = new Set(['key', 'ref', 'ref_for', 'ref_key', 'selected', 'autofocus']);

const isOnValue = (value: unknown): boolean => Boolean(value) || value === '';

/** As React takes it, without what has a priority. */
function styleOf(value: unknown): Record<string, string> {
  const style: Record<string, string> = {};
  // As text: React would add `px` to a number.
  for (const [key, text] of declarationsOf(value)) {
    if (IMPORTANT.test(text)) continue;
    const name = key.startsWith('--') ? key : camelize(key).replace(/^Ms(?=[A-Z])/, () => 'ms');
    style[name] = text;
  }
  return style;
}

export function attributesOf(tag: string, props: Values | null): Values {
  const out: Values = {};
  // A custom element takes a name as a property.
  const asWritten = tag.includes('-');
  for (const [given, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined) continue;
    if (SKIPPED.has(given) || PROPERTY_ONLY.has(given)) continue;
    if (isNoAddress(given, value) || isOwnAria(given)) continue;
    // A leading dot forces a property, which `patchFields` sets, as it does an element's handler.
    if (isListener(given) || isHandler(given) || given.startsWith('.')) continue;
    const key = given.startsWith('^') ? given.slice(1) : given;
    if (key === 'class') out.className = normalizeClass(value);
    else if (key === 'style') out.style = styleOf(value);
    else if (key === 'innerHTML') out.dangerouslySetInnerHTML = { __html: String(value) };
    else if (key === 'textContent') out.children = value;
    else if (key === 'value' && FIELDS.has(tag))
      out.defaultValue = Array.isArray(value) ? value.map(String) : String(value);
    else if (key === 'checked' && tag === 'input') out.defaultChecked = isOnValue(value);
    else {
      // `ariaLabel`: an element's own name for `aria-label`, which Vue sets as a property.
      const plain = key.replace(/^aria[A-Z]/, (start) => `aria-${start.slice(4)}`);
      const name =
        NAMES.get(key) ??
        (plain === key && (asWritten || KNOWN.has(key)) ? key : plain.toLowerCase());
      if (!BOOLEANS.has(name)) out[name] = typeof value === 'boolean' ? String(value) : value;
      else if (isOnValue(value)) out[name] = true;
    }
  }
  return out;
}
