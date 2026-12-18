import type { ReactNode } from 'react';

export type ButtonProps = {
  /** What it says. */
  label: string;
  tone?: 'solid' | 'plain';
  children?: ReactNode;
};

export function Button({ label, tone = 'solid', children }: ButtonProps) {
  return (
    <button type="button" data-tone={tone}>
      {label}
      {children}
    </button>
  );
}
