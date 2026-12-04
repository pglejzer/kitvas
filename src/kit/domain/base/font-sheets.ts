// The sheets that load a theme's fonts: for each family a font stack of the theme starts with and
// each weight it names, the sheet of font faces alone whose every face is that family, upright, in
// that weight, and which has the most faces (every subset its package ships); the first by path of
// equals. Pure.

export type StyleFile = { path: string; text: string };

type Face = { family: string; style: string; weight: string };

const COMMENT = /\/\*[\s\S]*?\*\//g;
const FACE = /@font-face\s*\{([^}]*)\}/g;
const QUOTES = /^["']|["']$/g;

/** The value a face's body sets for `property`, '' when it sets none. */
const setIn = (body: string, property: string): string =>
  new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]*)`).exec(body)?.[1]?.trim() ?? '';

/** The faces of a sheet that holds font faces alone; undefined for any other sheet. */
function facesOf(text: string): Face[] | undefined {
  const bare = text.replace(COMMENT, '');
  if (bare.replace(FACE, '').trim() !== '') return undefined;
  return [...bare.matchAll(FACE)].map(([, body = '']) => ({
    family: setIn(body, 'font-family').replace(QUOTES, '').toLowerCase(),
    style: setIn(body, 'font-style') || 'normal',
    weight: setIn(body, 'font-weight') || '400',
  }));
}

/** Whether a face's weight, one number or a range of two, takes `weight`. */
function takes(range: string, weight: number): boolean {
  const [low = Number.NaN, high = low] = range.split(/\s+/).map(Number);
  return weight >= low && weight <= high;
}

/**
 * The paths of the sheets among `sheets` that load `families` in `weights` (the regular weight
 * when there are none), each path once.
 */
export function fontSheets(families: string[], weights: number[], sheets: StyleFile[]): string[] {
  const read = sheets.flatMap(({ path, text }) => {
    const faces = facesOf(text) ?? [];
    return faces.length === 0 ? [] : [{ path, faces }];
  });
  const chosen = families.flatMap((family) =>
    (weights.length === 0 ? [400] : weights).flatMap((weight) => {
      const loads = read.filter(({ faces }) =>
        faces.every(
          (face) =>
            face.family === family.toLowerCase() &&
            face.style === 'normal' &&
            takes(face.weight, weight),
        ),
      );
      const [most] = loads.sort((a, b) => b.faces.length - a.faces.length);
      return most === undefined ? [] : [most.path];
    }),
  );
  return [...new Set(chosen)];
}
