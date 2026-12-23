import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Toast, type ToastProps } from '../Toast/Toast.tsx';

export type ToasterMessage = {
  id: string;
  title: string;
  text?: ReactNode;
  tone?: ToastProps['tone'];
  action?: ReactNode;
};

export type ToasterProps = {
  toasts: ToasterMessage[];
  /** Called with the id of a message that is closed, by the person or by its time running out. */
  onClose: (id: string) => void;
  /** How long a message stays, in ms; 0 keeps them until they are closed. */
  duration?: number;
  /** The accessible name of the region. */
  label?: string;
};

function TimedToast({
  toast,
  duration,
  onClose,
}: {
  toast: ToasterMessage;
  duration: number;
  onClose: (id: string) => void;
}) {
  const [held, setHeld] = useState(false);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!duration || held) return;
    const timer = setTimeout(() => close.current(toast.id), duration);
    return () => clearTimeout(timer);
  }, [duration, held, toast.id]);

  return (
    <Toast
      role="none"
      tone={toast.tone}
      title={toast.title}
      action={toast.action}
      onClose={() => onClose(toast.id)}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      {toast.text}
    </Toast>
  );
}

export function Toaster({ toasts, onClose, duration = 6000, label = 'Messages' }: ToasterProps) {
  return (
    <section className="kit-toaster" aria-live="polite" aria-label={label}>
      {toasts.map((toast) => (
        <TimedToast key={toast.id} toast={toast} duration={duration} onClose={onClose} />
      ))}
    </section>
  );
}
