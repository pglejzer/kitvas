import { type HTMLAttributes, useEffect, useState } from 'react';
import { IconButton } from '../../action/IconButton/IconButton.tsx';
import { cx } from '../../shared/cx/cx.ts';

export type CodeBlockProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  /** The code to show. */
  code: string;
  /** Adds a button with this accessible name that copies the code. Without it there is no button. */
  copyLabel?: string;
  /** What a screen reader hears after the press. */
  copiedLabel?: string;
};

const SHOWN_MS = 2000;

export function CodeBlock({
  code,
  copyLabel,
  copiedLabel = 'Copied',
  className,
  ...rest
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = () => {
    void navigator.clipboard.writeText(code).then(() => setCopied(true));
  };
  return (
    <div {...rest} className={cx('kit-code-block', className)}>
      <pre className="kit-code-block__pre">
        <code>{code}</code>
      </pre>
      {copyLabel ? (
        <>
          <IconButton
            icon={copied ? 'check' : 'copy'}
            label={copyLabel}
            className="kit-code-block__copy"
            onClick={copy}
          />
          <span role="status" className="kit-visually-hidden">
            {copied ? copiedLabel : ''}
          </span>
        </>
      ) : null}
    </div>
  );
}
