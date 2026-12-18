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
export const Strip = part('div');
export const Tabset = part('div');
export const Passcode = part('input');
export const Lock = part('div');
export const Roster = part('div');
export const RosterHandle = part('button');
export const Stack = part('div');
export const Finder = part('div');
export const Splitter = part('div');
