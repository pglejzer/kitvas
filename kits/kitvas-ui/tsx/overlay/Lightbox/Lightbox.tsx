import { useState } from 'react';
import { IconButton } from '../../action/IconButton/IconButton.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { Dialog, type DialogProps } from '../Dialog/Dialog.tsx';

export type LightboxProps = Omit<DialogProps, 'open' | 'size' | 'children'> & {
  photos: { src: string; label: string }[];
  /** The photo that is shown; `undefined` is closed. */
  index: number | undefined;
  /** Called with the index to show next. Set `index` to it. */
  onMove: (index: number) => void;
  previousLabel?: string;
  nextLabel?: string;
  countLabel?: (number: number, count: number) => string;
};

/** One photo of a set, large, over the page. */
export function Lightbox({
  photos,
  index,
  onMove,
  previousLabel = 'Previous photo',
  nextLabel = 'Next photo',
  countLabel = (number, count) => `${number} of ${count}`,
  className,
  onKeyDown,
  ...rest
}: LightboxProps) {
  // What was shown last stays while the dialog leaves.
  const [last, setLast] = useState(0);
  if (index !== undefined && index !== last) setLast(index);
  const shown = index ?? last;
  const photo = photos[shown];
  const many = photos.length > 1;
  // The set goes round at its ends.
  const move = (way: 1 | -1) => onMove((shown + way + photos.length) % photos.length);

  return (
    <Dialog
      {...rest}
      size="wide"
      open={index !== undefined}
      className={cx('kit-lightbox', className)}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        // With Alt or Command the arrows are the browser's back and forward.
        if (!many || event.altKey || event.metaKey) return;
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        move(event.key === 'ArrowLeft' ? -1 : 1);
      }}
    >
      <div className="kit-lightbox__stage">
        {photo ? (
          // Lazy: a closed Lightbox fetches nothing.
          <img className="kit-lightbox__photo" src={photo.src} alt={photo.label} loading="lazy" />
        ) : null}
      </div>
      {many ? (
        <div className="kit-lightbox__move">
          <IconButton
            icon="chevron-left"
            label={previousLabel}
            size="touch"
            variant="outline"
            onClick={() => move(-1)}
          />
          <p className="kit-lightbox__count" aria-live="polite">
            {countLabel(shown + 1, photos.length)}
          </p>
          <IconButton
            icon="chevron-right"
            label={nextLabel}
            size="touch"
            variant="outline"
            onClick={() => move(1)}
          />
        </div>
      ) : null}
    </Dialog>
  );
}
