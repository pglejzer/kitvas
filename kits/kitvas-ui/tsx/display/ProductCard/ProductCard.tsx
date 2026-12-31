import type { HTMLAttributes, ReactNode } from 'react';
import { Link } from '../../action/Link/Link.tsx';
import { Rating } from '../../input/Rating/Rating.tsx';
import { Card } from '../../layout/Card/Card.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { Badge, type BadgeProps } from '../Badge/Badge.tsx';
import { Icon } from '../Icon/Icon.tsx';
import { Picture } from '../Picture/Picture.tsx';
import { Price, type PriceProps } from '../Price/Price.tsx';

export type ProductCardProps = Omit<HTMLAttributes<HTMLElement>, 'children' | 'title'> & {
  title: string;
  /** The product's page: the whole card opens it. */
  href: string;
  src?: string | undefined;
  /** What the picture adds to the title; without it the picture is left to the eye. */
  alt?: string | undefined;
  /** Who made it. */
  by?: string | undefined;
  /** Above the picture, each label once; an empty list keeps the line, so a row of cards lines up. */
  badges?: { label: string; tone?: BadgeProps['tone'] | undefined }[] | undefined;
  /** Stars out of 5, halves and tenths included. */
  rating?: number | undefined;
  ratingLabel?: string;
  /** The figure beside the stars, e.g. "4.7/5". */
  ratingText?: string | undefined;
  /** A short promise, e.g. a lowest-price guarantee. */
  note?: string | undefined;
  /** The figure with its currency. */
  price: string;
  /** Earlier prices, each struck through, with what it was. */
  was?: PriceProps['was'];
  /** A delivery promise, e.g. "Free delivery". */
  delivery?: string | undefined;
  /** `neutral` for a later day or goods that are sold out: ink, not green. */
  deliveryTone?: 'good' | 'neutral';
  /** What can be done with the product from the list, such as a button that puts it in the cart. */
  action?: ReactNode;
};

/** One product in a shop's list. */
export function ProductCard({
  title,
  href,
  src,
  alt,
  by,
  badges,
  rating,
  ratingLabel = 'Rating',
  ratingText,
  note,
  price,
  was,
  delivery,
  deliveryTone = 'good',
  action,
  className,
  ...rest
}: ProductCardProps) {
  return (
    <Card {...rest} as="article" className={cx('kit-product-card', className)}>
      {badges ? (
        <div className="kit-product-card__badges">
          {badges.map((badge) => (
            <Badge key={badge.label} tone={badge.tone ?? 'neutral'} solid>
              {badge.label}
            </Badge>
          ))}
        </div>
      ) : null}
      <Picture
        label={alt ?? ''}
        aria-hidden={alt ? undefined : true}
        src={src}
        ratio="1/1"
        fit="contain"
        ground="white"
      />
      <h3 className="kit-product-card__title" title={title}>
        <Link href={href} cover className="kit-product-card__link">
          {title}
        </Link>
      </h3>
      {by ? <p className="kit-product-card__by">{by}</p> : null}
      {rating === undefined ? null : (
        <div className="kit-product-card__rating">
          <Rating label={ratingLabel} hideLabel readOnly size="sm" value={rating} />
          {ratingText ? <span>{ratingText}</span> : null}
        </div>
      )}
      <Price className="kit-product-card__price" amount={price} size="sm" was={was} />
      {delivery ? (
        <p
          className={cx(
            'kit-product-card__line',
            deliveryTone === 'neutral' && 'kit-product-card__line--neutral',
          )}
        >
          <Icon name="truck" size={16} />
          {delivery}
        </p>
      ) : null}
      {note ? (
        <p className="kit-product-card__line">
          <Icon name="tag" size={16} />
          {note}
        </p>
      ) : null}
      {action ? <div className="kit-product-card__action">{action}</div> : null}
    </Card>
  );
}
