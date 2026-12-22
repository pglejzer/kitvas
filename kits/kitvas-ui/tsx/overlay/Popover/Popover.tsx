import { type ComponentPropsWithoutRef, type ReactNode, useId, useRef, useState } from 'react';
import { Button } from '../../action/Button/Button.tsx';
import { Count } from '../../display/Count/Count.tsx';
import { Icon } from '../../display/Icon/Icon.tsx';
import type { IconName } from '../../display/Icon/icon-paths.ts';
import { cx } from '../../shared/cx/cx.ts';
import { useDismiss, useFloating } from '../../shared/dismiss/dismiss.ts';

export type PopoverProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'> & {
  /** The trigger's text; with `trigger` it is only the accessible name, and with `fill` it only names the dialog. */
  label: string;
  icon?: IconName;
  /** An Icon or an Avatar drawn in the button instead of the icon and the label. */
  trigger?: ReactNode;
  /** A count at the trigger's top right corner, hidden from assistive technology; nothing at 0. */
  count?: number;
  variant?: 'outline' | 'soft' | 'plain';
  /** The button height: 28, 36 or 44 px; `touch` is 36 and 44 up to 768 px wide. */
  size?: 'sm' | 'md' | 'lg' | 'touch';
  /** Draws this text above the button as a field's label; the button then looks like a field. */
  fieldLabel?: string;
  placement?: 'bottom-start' | 'bottom-end';
  /** The trigger fills the box the popover sits in and starts its content at the top start, lines wrapping: an item of a TimeGrid or a row that opens its details. */
  fill?: boolean;
  /** Holds the open state in the parent, so a choice inside can close the panel. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
};

export function Popover({
  label,
  icon,
  trigger,
  count,
  variant = 'outline',
  size = 'sm',
  fieldLabel,
  placement = 'bottom-start',
  fill,
  open,
  onOpenChange,
  className,
  children,
  ...rest
}: PopoverProps) {
  const [inner, setInner] = useState(false);
  const shown = open ?? inner;
  const setOpen = (next: boolean) => {
    setInner(next);
    onOpenChange?.(next);
  };
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const buttonId = useId();
  const fieldLabelId = useId();
  useFloating(shown, button, panel, placement === 'bottom-end' ? 'end' : 'start');

  useDismiss(shown, root, (reason) => {
    setOpen(false);
    if (reason === 'escape') button.current?.focus();
  });

  return (
    <div
      {...rest}
      ref={root}
      className={cx(
        'kit-popover',
        fieldLabel !== undefined && 'kit-popover--field',
        fill && 'kit-popover--fill',
        className,
      )}
    >
      {fieldLabel !== undefined ? (
        <span id={fieldLabelId} className="kit-field__label kit-popover__field-label">
          {fieldLabel}
        </span>
      ) : null}
      <Button
        ref={button}
        className="kit-popover__trigger"
        id={buttonId}
        variant={variant}
        size={size}
        aria-haspopup="dialog"
        aria-expanded={shown}
        aria-controls={shown ? panelId : undefined}
        aria-label={trigger !== undefined && !fill ? label : undefined}
        aria-labelledby={fieldLabel !== undefined ? `${fieldLabelId} ${buttonId}` : undefined}
        onClick={() => setOpen(!shown)}
      >
        {trigger !== undefined ? (
          trigger
        ) : (
          <>
            {icon ? <Icon name={icon} /> : null}
            {label}
          </>
        )}
        {fieldLabel !== undefined ? <Icon name="chevron-down" /> : null}
        {count ? <Count value={count} className="kit-popover__count" aria-hidden /> : null}
      </Button>
      {shown ? (
        <div
          ref={panel}
          id={panelId}
          popover="manual"
          role="dialog"
          aria-label={label}
          className="kit-popover__panel"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
