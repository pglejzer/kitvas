import type { HTMLAttributes } from 'react';
import { cx } from '../../shared/cx/cx.ts';

export type PriceProps = Omit<HTMLAttributes<HTMLParagraphElement>, 'children'> & {
  /** The figure with its currency, e.g. "10 USD". */
  amount: string;
  /** What the amount covers, e.g. "a month". */
  period?: string | undefined;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';
  /** Earlier prices under the amount, each struck through, with what is saved on it and what it was. */
  was?: { amount: string; saved?: string | undefined; note?: string | undefined }[] | undefined;
};

export function Price({ amount, period, size = 'md', was, className, ...rest }: PriceProps) {
  return (
    <p {...rest} className={cx('kit-price', `kit-price--${size}`, className)}>
      <span className="kit-price__amount">{amount}</span>
      {period ? <span className="kit-price__period">{period}</span> : null}
      {was?.map((earlier) => (
        <span key={`${earlier.amount} ${earlier.note}`} className="kit-price__was">
          <s>{earlier.amount}</s>
          {earlier.saved ? <span className="kit-price__saved"> {earlier.saved}</span> : null}
          {earlier.note ? ` ${earlier.note}` : null}
        </span>
      ))}
    </p>
  );
}
