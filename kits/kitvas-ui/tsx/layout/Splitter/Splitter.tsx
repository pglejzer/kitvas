import {
  type ComponentPropsWithoutRef,
  type PointerEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { withVars } from '../../shared/style/style.ts';
import { type SplitDirection, shareAt, sizeByKey } from './split.ts';

export type SplitterProps = Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'onChange'> & {
  /** Names the line between the panes for assistive technology. */
  label: string;
  children: [ReactNode, ReactNode];
  /** `row` stands the panes side by side, and one under the other up to 768 px wide. */
  direction?: SplitDirection;
  /** The first pane, in per cent. */
  size?: number | undefined;
  defaultSize?: number;
  min?: number;
  max?: number;
  onChange?: ((size: number) => void) | undefined;
};

/**
 * Two panes with a line between them that is dragged, or moved with the arrow keys, Home and End.
 * A double press on the line goes back to `defaultSize`.
 */
export function Splitter({
  label,
  children,
  direction = 'row',
  size,
  defaultSize = 50,
  min = 10,
  max = 90,
  onChange,
  className,
  style,
  ...rest
}: SplitterProps) {
  const [inner, setInner] = useState(defaultSize);
  const root = useRef<HTMLDivElement>(null);
  const firstId = useId();
  const shown = size ?? inner;

  const change = (next: number) => {
    if (next === shown) return;
    setInner(next);
    onChange?.(next);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = root.current?.getBoundingClientRect();
    if (!box || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    change(
      direction === 'row'
        ? shareAt(event.clientX, box.left, box.width, { min, max })
        : shareAt(event.clientY, box.top, box.height, { min, max }),
    );
  };

  return (
    <div
      {...rest}
      ref={root}
      className={cx('kit-splitter', `kit-splitter--${direction}`, className)}
      style={withVars(style, { '--_size': `${shown}%` })}
    >
      <div id={firstId} className="kit-splitter__pane">
        {children[0]}
      </div>
      <div
        role="separator"
        tabIndex={0}
        aria-label={label}
        aria-controls={firstId}
        aria-orientation={direction === 'row' ? 'vertical' : 'horizontal'}
        aria-valuenow={Math.round(shown)}
        aria-valuemin={min}
        aria-valuemax={max}
        className="kit-splitter__handle"
        onPointerDown={(event) => {
          if (event.button === 0) event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={onPointerMove}
        onDoubleClick={() => change(defaultSize)}
        onKeyDown={(event) => {
          const next = sizeByKey(shown, event.key, event.shiftKey, direction, { min, max });
          if (next === undefined) return;
          event.preventDefault();
          change(next);
        }}
      />
      <div className="kit-splitter__pane">{children[1]}</div>
    </div>
  );
}
