import type { DetailsHTMLAttributes, ReactNode } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { Icon } from '../Icon/Icon.tsx';

export type DisclosureProps = DetailsHTMLAttributes<HTMLDetailsElement> & {
  /** The question: always shown. */
  summary: ReactNode;
  /** The answer, shown when the row is open. */
  children?: ReactNode;
  /** `plus` stands at the row's end, `chevron` before the question: for a row whose end holds a control of its own. */
  mark?: 'plus' | 'chevron';
};

export function Disclosure({
  summary,
  className,
  children,
  mark = 'plus',
  ...rest
}: DisclosureProps) {
  return (
    <details
      {...rest}
      className={cx('kit-disclosure', mark === 'chevron' && 'kit-disclosure--chevron', className)}
    >
      <summary className="kit-disclosure__summary">
        {mark === 'chevron' ? (
          <Icon name="chevron-right" size={16} className="kit-disclosure__icon" />
        ) : null}
        <span className="kit-disclosure__question">{summary}</span>
        {mark === 'plus' ? <Icon name="plus" size={16} className="kit-disclosure__icon" /> : null}
      </summary>
      <div className="kit-disclosure__answer">{children}</div>
    </details>
  );
}
