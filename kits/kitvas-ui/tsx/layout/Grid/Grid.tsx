import type { HTMLAttributes } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { type Space, spaceVar, withVars } from '../../shared/style/style.ts';
import { gridColumns } from './grid.ts';

export type GridProps = HTMLAttributes<HTMLDivElement> & {
  /** 1 to 12 equal columns, or an array of parts such as `[8, 4]` for columns of those proportions (one column up to 1024px). */
  columns?: number | readonly number[];
  gap?: Space | 'none';
  /** Two columns up to 1024px when there are three or more; one column up to 768px. */
  collapse?: boolean;
  /** How many columns stay up to 768px when `collapse` is on. */
  phoneColumns?: 1 | 2 | 3;
  /** How many columns stand from 769 to 1024px. No effect with an array of parts. */
  tabletColumns?: 1 | 2 | 3 | 4;
  /** Columns and rows split by 1px lines instead of a gap; `gap` is the room inside each cell. */
  lines?: boolean;
};

export function Grid({
  columns = 2,
  gap = '12',
  collapse = true,
  phoneColumns = 1,
  tabletColumns,
  lines = false,
  className,
  style,
  ...rest
}: GridProps) {
  const parts = typeof columns === 'number' ? undefined : columns;
  const count = typeof columns === 'number' ? Math.min(12, Math.max(1, Math.round(columns))) : 1;
  return (
    <div
      {...rest}
      className={cx(
        'kit-grid',
        collapse && 'kit-grid--collapse',
        collapse && count >= 3 && 'kit-grid--wide',
        parts && 'kit-grid--parts',
        tabletColumns && 'kit-grid--tablet',
        lines && 'kit-grid--lines',
        className,
      )}
      style={withVars(style, {
        '--_gap': spaceVar(gap),
        '--_columns': count,
        // Always set, so a grid inside a grid does not inherit its parent's.
        '--_phone': phoneColumns,
        ...(tabletColumns ? { '--_tablet': tabletColumns } : {}),
        ...(parts ? { '--_template': gridColumns(parts) } : {}),
      })}
    />
  );
}
