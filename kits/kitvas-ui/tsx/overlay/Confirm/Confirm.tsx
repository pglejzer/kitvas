import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Button } from '../../action/Button/Button.tsx';
import { Icon } from '../../display/Icon/Icon.tsx';
import { Input } from '../../input/Input/Input.tsx';
import { Dialog, type DialogProps } from '../Dialog/Dialog.tsx';

export type ConfirmProps = Omit<
  DialogProps,
  'title' | 'onClose' | 'children' | 'size' | 'role' | 'onCancel'
> & {
  title: string;
  /** What happens, in plain words. */
  children: ReactNode;
  /** A verb with its object, such as "Delete project". */
  confirmLabel: string;
  cancelLabel?: string;
  /** `danger` colours the confirm button as a risk. */
  tone?: 'neutral' | 'danger';
  /** May return a promise: the confirm button shows it is busy and both buttons wait until it settles. */
  onConfirm: () => void | Promise<void>;
  /** Called on Cancel, Esc or the close button. Set `open` to false here. */
  onClose: () => void;
  /** The text the person must type before the confirm button wakes. */
  typeToConfirm?: string;
  /** The label of the field that asks for `typeToConfirm`. */
  typeLabel?: (text: string) => string;
};

export function Confirm({
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onClose,
  typeToConfirm,
  typeLabel = (text) => `Type ${text} to confirm`,
  open,
  ...rest
}: ConfirmProps) {
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState('');
  const cancel = useRef<HTMLButtonElement>(null);

  // The dialog opens first (its own effect runs before this one), then the focus goes to Cancel.
  useEffect(() => {
    if (open) cancel.current?.focus();
    else setTyped('');
  }, [open]);

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
      cancel.current?.focus();
    }
  };

  return (
    <Dialog
      {...rest}
      open={open}
      title={title}
      role="alertdialog"
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="kit-confirm">
        <div className="kit-confirm__text">{children}</div>
        {typeToConfirm !== undefined ? (
          <Input
            label={typeLabel(typeToConfirm)}
            value={typed}
            autoComplete="off"
            disabled={busy}
            onChange={(event) => setTyped(event.target.value)}
          />
        ) : null}
        <div className="kit-confirm__actions">
          <Button ref={cancel} variant="outline" size="touch" disabled={busy} onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            tone={tone}
            size="touch"
            disabled={busy || (typeToConfirm !== undefined && typed !== typeToConfirm)}
            aria-busy={busy}
            onClick={confirm}
          >
            {busy ? <Icon name="refresh" className="kit-confirm__busy" /> : null}
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
