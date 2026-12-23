import { useState } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { fixRange } from '../../shared/range/range.ts';
import { DateField } from '../DateField/DateField.tsx';
import { FieldGroup } from '../FieldGroup/FieldGroup.tsx';

export type DateRangeProps = {
  /** The group's name, drawn above the two fields. */
  label: string;
  /** `true` keeps the label for assistive technology only. */
  hideLabel?: boolean;
  start?: string | undefined;
  end?: string | undefined;
  defaultStart?: string | undefined;
  defaultEnd?: string | undefined;
  onChange?: ((range: { start: string; end: string }) => void) | undefined;
  startLabel?: string;
  endLabel?: string;
  /** The earliest day, as `YYYY-MM-DD`. */
  min?: string | undefined;
  /** The latest day, as `YYYY-MM-DD`. */
  max?: string | undefined;
  size?: 'sm' | 'md' | 'lg' | 'touch';
  error?: string | undefined;
  className?: string | undefined;
};

/** Two date fields as one answer; the end never comes before the start. */
export function DateRange({
  label,
  hideLabel = false,
  start,
  end,
  defaultStart = '',
  defaultEnd = '',
  onChange,
  startLabel = 'From',
  endLabel = 'To',
  min,
  max,
  size = 'sm',
  error,
  className,
}: DateRangeProps) {
  const [inner, setInner] = useState({ start: defaultStart, end: defaultEnd });
  const current = { start: start ?? inner.start, end: end ?? inner.end };
  const change = (next: { start: string; end: string }) => {
    const fixed = fixRange(next.start, next.end);
    setInner(fixed);
    onChange?.(fixed);
  };
  return (
    <FieldGroup
      legend={label}
      hideLegend={hideLabel}
      direction="row"
      error={error}
      className={cx('kit-range-dates', className)}
    >
      <DateField
        label={startLabel}
        size={size}
        min={min}
        max={max}
        value={current.start}
        onChange={(event) => change({ ...current, start: event.currentTarget.value })}
      />
      <DateField
        label={endLabel}
        size={size}
        min={current.start || min}
        max={max}
        value={current.end}
        onChange={(event) => change({ ...current, end: event.currentTarget.value })}
      />
    </FieldGroup>
  );
}
