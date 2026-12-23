// The node of one person's pointer (plan 69), drawn by the frame's overlay and by the studio's
// board over the empty canvas. Its look is `POINTER_RULES`. The name is a guest's: text only.

import { PEOPLE_TONES } from '../../../src/shared/values/share.ts';
import { POINTER_D } from '../../../src/studio/pages/brand/person.ts';

const SVG = 'http://www.w3.org/2000/svg';

function arrow(): SVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'who-arrow');
  svg.setAttribute('viewBox', '0 0 18 20');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', POINTER_D);
  svg.append(path);
  return svg;
}

function dot(): HTMLElement {
  const node = document.createElement('div');
  node.className = 'who-dot';
  return node;
}

/** A person's pointer: the arrow (a dot for a tap) and the name; `--who` is set on it. */
export function pointerNode(person: { tone: number; name: string; tap: boolean }): HTMLElement {
  const node = document.createElement('div');
  node.className = 'who';
  node.style.setProperty('--who', PEOPLE_TONES[person.tone] ?? PEOPLE_TONES[0]);
  const name = document.createElement('div');
  name.className = 'who-name';
  name.textContent = person.name;
  node.append(person.tap ? dot() : arrow(), name);
  return node;
}
