import type { HTMLAttributes } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { type Space, spaceVar, withVars } from '../../shared/style/style.ts';

export type BandProps = HTMLAttributes<HTMLElement> & {
  as?: 'section' | 'div' | 'header' | 'footer';
  /** `panel` or `canvas` stand on that ground; `dark` stays dark in both themes. */
  ground?: 'panel' | 'canvas' | 'dark';
  /** The room above and below the content. */
  padding?: Space | 'none';
  /**
   * `wide` (the window less 32 px a side, at most 1920 px) for a screen a person works in: a
   * dashboard, a list, charts. `page` (1440 px) for a page that is read or filled in. Every Band and
   * Container of one page has the same width.
   */
  width?: 'page' | 'wide';
};

export function Band({
  as: Tag = 'section',
  ground = 'panel',
  padding = '48',
  width = 'page',
  className,
  style,
  children,
  ...rest
}: BandProps) {
  return (
    <Tag
      {...rest}
      className={cx(
        'kit-band',
        `kit-band--${ground}`,
        width === 'wide' && 'kit-band--wide',
        ground === 'dark' && 'kit-inverse kit-inverse--dark',
        className,
      )}
      style={withVars(style, { '--_band-pad': spaceVar(padding) })}
    >
      <div className="kit-band__column">{children}</div>
    </Tag>
  );
}
