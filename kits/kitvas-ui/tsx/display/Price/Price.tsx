import type { HTMLAttributes } from 'react';
import { cx } from '../../shared/cx/cx.ts';

export type PriceProps = Omit<HTMLAttributes<HTMLParagraphElement>, 'children'> & {
  /** The figure with its currency, e.g. "10 USD". */
  amount: string;
  /** What the amount covers, e.g. "a month". */
  period?: string | undefined;
  size?: 'md' | 'lg' | 'xl';
};

export function Price({ amount, period, size = 'md', className, ...rest }: PriceProps) {
  return (
    <p {...rest} className={cx('kit-price', `kit-price--${size}`, className)}>
      <span className="kit-price__amount">{amount}</span>
      {period ? <span className="kit-price__period">{period}</span> : null}
    </p>
  );
}
