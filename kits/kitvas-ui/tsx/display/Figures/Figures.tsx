import type { HTMLAttributes } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { withVars } from '../../shared/style/style.ts';
import { Stat, type StatProps } from '../Stat/Stat.tsx';

export type FiguresProps = Omit<HTMLAttributes<HTMLUListElement>, 'children'> & {
  /** The accessible name of the list, such as "Last month in numbers". */
  label: string;
  /** Two to four figures. */
  items: Pick<StatProps, 'label' | 'value' | 'unit' | 'change' | 'trend' | 'tone' | 'note'>[];
  /** Draws a skeleton in place of each value while the numbers load. */
  loading?: boolean;
};

export function Figures({ label, items, loading, className, style, ...rest }: FiguresProps) {
  return (
    <ul
      {...rest}
      aria-label={label}
      aria-busy={loading || undefined}
      className={cx('kit-figures', className)}
      style={withVars(style, { '--_columns': items.length })}
    >
      {items.map((item) => (
        <li key={item.label}>
          <Stat {...item} loading={loading} />
        </li>
      ))}
    </ul>
  );
}
