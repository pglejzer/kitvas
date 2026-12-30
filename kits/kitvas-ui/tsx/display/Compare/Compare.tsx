import { type ComponentPropsWithRef, useState } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { clampPercent } from '../../shared/show/show.ts';
import { withVars } from '../../shared/style/style.ts';
import { Icon } from '../Icon/Icon.tsx';
import { Picture, type PictureProps } from '../Picture/Picture.tsx';

type Side = { src: string; label: string };

export type CompareProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'onChange'> & {
  /** What the two pictures show; names the slider. */
  label: string;
  before: Side;
  after: Side;
  // Both sides share one box, so it has fixed proportions.
  ratio?: Exclude<PictureProps['ratio'], 'own' | 'fill'>;
  /** Where the line stands, 0 to 100, from the left; with it the line is controlled. */
  at?: number;
  defaultAt?: number;
  onChange?: (at: number) => void;
  /** The words in the lower corners. */
  beforeText?: string;
  afterText?: string;
};

export function Compare({
  label,
  before,
  after,
  ratio = '3/2',
  at,
  defaultAt = 50,
  onChange,
  beforeText = 'Before',
  afterText = 'After',
  className,
  style,
  ...rest
}: CompareProps) {
  const [own, setOwn] = useState(clampPercent(defaultAt));
  const current = at === undefined ? own : clampPercent(at);
  return (
    <div
      {...rest}
      className={cx('kit-compare', className)}
      style={withVars(style, { '--_at': current })}
    >
      <Picture src={after.src} label={after.label} ratio={ratio} radius="none" />
      <div className="kit-compare__before">
        <Picture src={before.src} label={before.label} ratio={ratio} radius="none" />
      </div>
      <div className="kit-compare__sides" aria-hidden="true">
        <div className="kit-compare__side">
          <span className="kit-compare__tag">{beforeText}</span>
        </div>
        <div className="kit-compare__side kit-compare__side--after">
          <span className="kit-compare__tag">{afterText}</span>
        </div>
      </div>
      <input
        className="kit-compare__range"
        type="range"
        min={0}
        max={100}
        step={1}
        value={current}
        aria-label={label}
        onChange={(event) => {
          const next = clampPercent(Number(event.currentTarget.value));
          setOwn(next);
          onChange?.(next);
        }}
      />
      <span className="kit-compare__handle" aria-hidden="true">
        <span className="kit-compare__grip">
          <Icon name="chevron-left" size={16} />
          <Icon name="chevron-right" size={16} />
        </span>
      </span>
    </div>
  );
}
