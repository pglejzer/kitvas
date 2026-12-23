import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import type { IconName } from '../../display/Icon/icon-paths.ts';
import { cx } from '../../shared/cx/cx.ts';

export type AlertProps = Omit<ComponentPropsWithoutRef<'div'>, 'title'> & {
  tone?: 'neutral' | 'good' | 'review' | 'fix';
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /** A live region, announced when it appears (the default). `false` is a static callout, read once like any text. */
  live?: boolean;
};

const TONE_ICON: Record<NonNullable<AlertProps['tone']>, IconName> = {
  neutral: 'info',
  good: 'check-circle',
  review: 'warning',
  fix: 'warning',
};

export function Alert({
  tone = 'neutral',
  title,
  children,
  action,
  live = true,
  className,
  ...rest
}: AlertProps) {
  const role = tone === 'review' || tone === 'fix' ? 'alert' : 'status';
  return (
    <div
      {...rest}
      role={live ? role : undefined}
      className={cx('kit-alert', `kit-alert--${tone}`, className)}
    >
      <Icon name={TONE_ICON[tone]} className="kit-alert__icon" />
      <div className="kit-alert__text">
        <strong className="kit-alert__title">{title}</strong>
        {children ? <div className="kit-alert__body">{children}</div> : null}
      </div>
      {action ? <div className="kit-alert__action">{action}</div> : null}
    </div>
  );
}
