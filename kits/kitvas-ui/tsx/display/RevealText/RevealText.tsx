import { type HTMLAttributes, useRef } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { useRevealOnScroll } from '../../shared/reveal/reveal.ts';
import { withVars } from '../../shared/style/style.ts';

export type RevealTextProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
  /** The text; a screen reader reads it once. */
  text: string;
  /** The piece that rises in: a character or a word. */
  by?: 'char' | 'word';
  /** Milliseconds to wait before the first piece starts. */
  delay?: number;
  /** `scroll` plays when it scrolls into view; `load` plays once when it mounts. */
  on?: 'scroll' | 'load';
};

export function RevealText({
  text,
  by = 'word',
  delay = 0,
  on = 'scroll',
  className,
  style,
  ...rest
}: RevealTextProps) {
  const ref = useRef<HTMLSpanElement>(null);
  useRevealOnScroll(ref);
  // Each node is keyed by where it starts in the text, which stays put while the text does.
  let at = 0;
  let index = 0;
  const piece = (content: string, start: number) => (
    <span
      key={start}
      className="kit-reveal-text__piece"
      style={withVars(undefined, { '--_i': index++ })}
    >
      {content}
    </span>
  );
  const nodes = (text.match(by === 'char' ? /\S+|\s+/g : /\S+\s*/g) ?? []).map((token) => {
    const start = at;
    at += token.length;
    if (by === 'word') return piece(token, start);
    // Spaces stay breakable; the characters of one word sit in a wrapper that never breaks.
    if (/^\s/.test(token)) return token;
    let inner = start;
    return (
      <span key={start} className="kit-reveal-text__word">
        {Array.from(token).map((char) => {
          const node = piece(char, inner);
          inner += char.length;
          return node;
        })}
      </span>
    );
  });
  return (
    <span
      {...rest}
      ref={ref}
      className={cx(
        'kit-reveal-text',
        `kit-reveal-text--${by}`,
        on === 'load' && 'kit-reveal--in',
        className,
      )}
      style={withVars(style, { '--_delay': `${delay}ms` })}
    >
      <span className="kit-visually-hidden">{text}</span>
      <span aria-hidden="true">{nodes}</span>
    </span>
  );
}
