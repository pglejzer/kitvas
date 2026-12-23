import type { HTMLAttributes, ReactNode } from 'react';
import { Link } from '../../action/Link/Link.tsx';
import { Card } from '../../layout/Card/Card.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { Picture } from '../Picture/Picture.tsx';

export type PromoTileProps = Omit<HTMLAttributes<HTMLElement>, 'children' | 'title'> & {
  title: string;
  /** The offer's page: the whole tile opens it. */
  href: string;
  /** The loud number, e.g. "-40%". */
  figure?: string | undefined;
  /** A small line over the title. */
  kicker?: string | undefined;
  /** A small line under the title, e.g. the dates. */
  note?: string | undefined;
  /** The product's photo, made on white. */
  src?: string | undefined;
  /** What the picture adds to the title; without it the picture is left to the eye. */
  alt?: string | undefined;
  tone?: 'accent' | 'dark' | 'soft';
  /** The photo stands beside the words instead of under them. */
  side?: boolean;
  /** The photo is a cut-out with no ground of its own: large at the tile's end, past its edges. */
  cutout?: boolean;
  /** The level of the title's heading. */
  level?: 1 | 2 | 3;
  /** A control at the tile's foot, pressed by itself. */
  action?: ReactNode;
};

/** One offer as a filled tile whose loudest thing is its figure. */
export function PromoTile({
  title,
  href,
  figure,
  kicker,
  note,
  src,
  alt,
  tone = 'soft',
  side = false,
  cutout = false,
  level = 3,
  action,
  className,
  ...rest
}: PromoTileProps) {
  const Title = `h${level}` as const;
  return (
    <Card
      {...rest}
      as="article"
      padding="none"
      className={cx(
        'kit-promo-tile',
        `kit-promo-tile--${tone}`,
        tone === 'dark' && 'kit-inverse',
        side && 'kit-promo-tile--side',
        cutout && 'kit-promo-tile--cutout',
        className,
      )}
    >
      <div className="kit-promo-tile__body">
        <div className="kit-promo-tile__words">
          {kicker ? <p className="kit-promo-tile__line">{kicker}</p> : null}
          {figure ? <p className="kit-promo-tile__figure">{figure}</p> : null}
          <Title className="kit-promo-tile__title">
            <Link href={href} cover className="kit-promo-tile__link">
              {title}
            </Link>
          </Title>
          {note ? <p className="kit-promo-tile__line">{note}</p> : null}
        </div>
        {src && cutout ? (
          <img className="kit-promo-tile__cutout" src={src} alt={alt ?? ''} />
        ) : null}
        {src && !cutout ? (
          <Picture
            className="kit-promo-tile__picture"
            label={alt ?? ''}
            aria-hidden={alt ? undefined : true}
            src={src}
            ratio="4/3"
            fit="contain"
            ground="white"
          />
        ) : null}
      </div>
      {action ? <div className="kit-promo-tile__action">{action}</div> : null}
    </Card>
  );
}
