// Every component of index.d.ts but GhostRoot, which the types declare and the run never exports.
import { createElement } from 'react';

const part = (tag) => (props) => createElement(tag, props);

export const Tray = part('aside');
export const Frame = part('div');
export const Pill = part('span');
export const Switch = part('button');
export const Menu = part('nav');
export const Shelf = part('section');
export const Scope = part('div');
export const Desk = part('main');
