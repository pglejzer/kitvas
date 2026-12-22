import type { DetailsHTMLAttributes, ReactNode } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { Icon } from '../Icon/Icon.tsx';

export type DisclosureProps = DetailsHTMLAttributes<HTMLDetailsElement> & {
  /** The question: always shown, with a plus icon at the end. */
  summary: ReactNode;
  /** The answer, shown when the row is open. */
  children?: ReactNode;
};

export function Disclosure({ summary, className, children, ...rest }: DisclosureProps) {
  return (
    <details {...rest} className={cx('kit-disclosure', className)}>
      <summary className="kit-disclosure__summary">
        <span className="kit-disclosure__question">{summary}</span>
        <Icon name="plus" size={16} className="kit-disclosure__icon" />
      </summary>
      <div className="kit-disclosure__answer">{children}</div>
    </details>
  );
}
