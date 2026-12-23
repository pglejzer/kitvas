import { type ComponentPropsWithRef, type KeyboardEvent, useId, useRef, useState } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { nextRating, ratingText, starFill } from '../../shared/pick/pick.ts';
import { withVars } from '../../shared/style/style.ts';

export type RatingProps = Omit<
  ComponentPropsWithRef<'div'>,
  'onChange' | 'defaultValue' | 'children'
> & {
  /** What is rated: the name of the group, and the text beside the stars unless `hideLabel`. */
  label: string;
  hideLabel?: boolean;
  /** Stars given, 0 for none. With `readOnly` it may be fractional, such as 4.3. */
  value?: number | undefined;
  defaultValue?: number | undefined;
  /** Called with the stars given; 0 when the person takes the rating back. */
  onChange?: ((value: number) => void) | undefined;
  /** The most stars. */
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  /** Shows the value, halves and tenths included, and cannot be given. */
  readOnly?: boolean;
  /** The words for a value: the name of a star and the text a screen reader reads. */
  valueLabel?: (value: number, max: number) => string;
  /** How many people gave a rating, shown beside the stars. */
  count?: number | undefined;
};

const STAR = 'M8 2l1.8 3.9 4.2.5-3.1 2.9.8 4.2L8 11.4l-3.7 2.1.8-4.2L2 6.4l4.2-.5z';

/** One star: the outline, and over it the part of the fill from the left (`fill` 0 to 1). */
function Star({ fill }: { fill: number }) {
  return (
    <span className="kit-rating__star" style={withVars(undefined, { '--_fill': `${fill * 100}%` })}>
      <svg viewBox="0 0 16 16" aria-hidden="true" className="kit-rating__outline">
        <path d={STAR} />
      </svg>
      <svg viewBox="0 0 16 16" aria-hidden="true" className="kit-rating__solid">
        <path d={STAR} />
      </svg>
    </span>
  );
}

/** One to five stars given or shown. */
export function Rating({
  label,
  hideLabel = false,
  value,
  defaultValue,
  onChange,
  max = 5,
  size = 'md',
  readOnly = false,
  valueLabel = ratingText,
  count,
  className,
  ...rest
}: RatingProps) {
  const labelId = useId();
  const [inner, setInner] = useState(defaultValue ?? 0);
  const [hover, setHover] = useState<number | null>(null);
  const group = useRef<HTMLDivElement>(null);
  const current = value ?? inner;
  const stars = Array.from({ length: max }, (_, index) => index);
  const give = (next: number) => {
    setInner(next);
    onChange?.(next);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextRating(current, event.key, max);
    if (next === null) return;
    event.preventDefault();
    give(next);
    group.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next - 1]?.focus();
  };
  const shown = hover === null ? current : hover === current ? 0 : hover;
  const labelText = (
    <span id={labelId} className={hideLabel ? 'kit-visually-hidden' : 'kit-rating__label'}>
      {label}
    </span>
  );
  const countText =
    count === undefined ? null : <span className="kit-rating__count">({count})</span>;

  return (
    <div {...rest} className={cx('kit-rating', `kit-rating--${size}`, className)}>
      {labelText}
      {readOnly ? (
        <span
          role="img"
          aria-label={valueLabel(current, max)}
          aria-describedby={labelId}
          className="kit-rating__stars"
        >
          {stars.map((index) => (
            <Star key={index} fill={starFill(current, index)} />
          ))}
        </span>
      ) : (
        <div
          ref={group}
          role="radiogroup"
          aria-labelledby={labelId}
          className="kit-rating__stars kit-rating__stars--give"
          onKeyDown={onKeyDown}
          onPointerLeave={() => setHover(null)}
        >
          {stars.map((index) => (
            <button
              key={index}
              type="button"
              role="radio"
              aria-checked={current === index + 1}
              aria-label={valueLabel(index + 1, max)}
              tabIndex={current === index + 1 || (current === 0 && index === 0) ? 0 : -1}
              className="kit-rating__button"
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') setHover(index + 1);
              }}
              onClick={() => give(current === index + 1 ? 0 : index + 1)}
            >
              <Star fill={starFill(shown, index)} />
            </button>
          ))}
        </div>
      )}
      {countText}
    </div>
  );
}
