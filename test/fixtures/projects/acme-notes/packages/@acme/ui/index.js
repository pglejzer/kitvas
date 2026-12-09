// A tiny design system as plain ESM: no build step, no JSX, React from the project.
// Four components whose behaviour the types do not say.

import { Children, createElement as h, isValidElement } from 'react';

// Passes every prop on to its button, so it takes the button's events.
export function PressButton({ tone = 'plain', ...rest }) {
  return h('button', { type: 'button', className: `acme-press acme-press--${tone}`, ...rest });
}

// `aria-label` names the menu; `triggerLabel` names the button that opens it.
export function ActionMenu({ 'aria-label': label, triggerLabel, children }) {
  return h(
    'div',
    { role: 'menu', 'aria-label': label, className: 'acme-menu' },
    h('button', { type: 'button', 'aria-label': triggerLabel }, '...'),
    children,
  );
}

// Throws when a child is a button or a link: the notice with actions is ActionNotice.
export function Notice({ children }) {
  Children.forEach(children, (child) => {
    if (isValidElement(child) && (child.type === 'button' || child.type === 'a')) {
      throw new Error('Notice takes no interactive children');
    }
  });
  return h('div', { role: 'status', className: 'acme-notice' }, children);
}

export function ActionNotice({ children, actions }) {
  return h('div', { role: 'status', className: 'acme-notice' }, children, h('div', null, actions));
}

// The default pattern clashes with a given format: with format="Y-m-d" the pattern must be given too.
export function DateField({ format = 'd/m/Y', pattern = '\\d{1,2}/\\d{1,2}/\\d{4}' }) {
  return h('input', { type: 'text', placeholder: format, pattern });
}
