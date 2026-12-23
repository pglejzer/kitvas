import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { IconButton } from '../../action/IconButton/IconButton.tsx';
import { Icon } from '../../display/Icon/Icon.tsx';
import type { IconName } from '../../display/Icon/icon-paths.ts';
import { cx } from '../../shared/cx/cx.ts';

export type ToastProps = Omit<ComponentPropsWithoutRef<'div'>, 'title'> & {
  tone?: 'neutral' | 'good' | 'review' | 'fix' | undefined;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /** Shows a close button; called when it is pressed. */
  onClose?: () => void;
  closeLabel?: string;
};

const TONE_ICON: Record<NonNullable<ToastProps['tone']>, IconName> = {
  neutral: 'info',
  good: 'check-circle',
  review: 'warning',
  fix: 'warning',
};

export function Toast({
  tone = 'neutral',
  title,
  children,
  action,
  onClose,
  closeLabel = 'Dismiss',
  className,
  ...rest
}: ToastProps) {
  return (
    <div role="status" {...rest} className={cx('kit-toast', `kit-toast--${tone}`, className)}>
      <Icon name={TONE_ICON[tone]} className="kit-toast__icon" />
      <div className="kit-toast__text">
        <strong className="kit-toast__title">{title}</strong>
        {children ? <div className="kit-toast__body">{children}</div> : null}
      </div>
      {action ? <div className="kit-toast__action">{action}</div> : null}
      {onClose ? <IconButton icon="close" label={closeLabel} onClick={onClose} /> : null}
    </div>
  );
}
