import type { HTMLAttributes, ReactNode } from 'react';
import { Link } from '../../action/Link/Link.tsx';
import { Rating } from '../../input/Rating/Rating.tsx';
import { Card } from '../../layout/Card/Card.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { Badge, type BadgeProps } from '../Badge/Badge.tsx';
import { DescriptionList } from '../DescriptionList/DescriptionList.tsx';
import { Icon } from '../Icon/Icon.tsx';
import { Picture } from '../Picture/Picture.tsx';
import { Price, type PriceProps } from '../Price/Price.tsx';

export type ProductRowProps = Omit<HTMLAttributes<HTMLElement>, 'title'> & {
  title: string;
  /** The product's page: the whole row opens it. */
  href: string;
  src?: string | undefined;
  /** What the picture adds to the title; without it the picture is left to the eye. */
  alt?: string | undefined;
  badges?: { label: string; tone?: BadgeProps['tone'] | undefined }[] | undefined;
  /** Stars out of 5, halves and tenths included. */
  rating?: number | undefined;
  ratingLabel?: string;
  /** How many rated it, shown in brackets. */
  ratingCount?: number | undefined;
  /** The figure with its currency. */
  price: string;
  /** Earlier prices, each struck through, with what it was. */
  was?: PriceProps['was'];
  /** A delivery promise, e.g. "Free delivery". */
  delivery?: string | undefined;
  /** `neutral` for a later day or goods that are sold out: ink, not green. */
  deliveryTone?: 'good' | 'neutral';
  /** Three to six facts people choose by. */
  facts?: { term: string; value: string }[] | undefined;
  /** Draws the picture at half strength. */
  soldOut?: boolean;
  /** The buttons at the foot of the last column. */
  action?: ReactNode;
  /** What stands under the facts, such as a ScaleRange. */
  children?: ReactNode;
};

/** One product in a row of its own, for goods people choose by facts. */
export function ProductRow({
  title,
  href,
  src,
  alt,
  badges,
  rating,
  ratingLabel = 'Rating',
  ratingCount,
  price,
  was,
  delivery,
  deliveryTone = 'good',
  facts,
  soldOut = false,
  action,
  children,
  className,
  ...rest
}: ProductRowProps) {
  return (
    <Card {...rest} as="article" className={cx('kit-product-row', className)}>
      <div className="kit-product-row__body">
        <Picture
          className={cx(
            'kit-product-row__picture',
            soldOut && 'kit-product-row__picture--sold-out',
          )}
          label={alt ?? ''}
          aria-hidden={alt ? undefined : true}
          src={src}
          ratio="1/1"
          fit="contain"
          ground="white"
        />
        <div className="kit-product-row__head">
          {badges?.length ? (
            <div className="kit-product-row__badges">
              {badges.map((badge) => (
                <Badge key={badge.label} tone={badge.tone ?? 'neutral'} solid>
                  {badge.label}
                </Badge>
              ))}
            </div>
          ) : null}
          <h3 className="kit-product-row__title">
            <Link href={href} cover className="kit-product-row__link">
              {title}
            </Link>
          </h3>
          {rating === undefined ? null : (
            <Rating
              label={ratingLabel}
              hideLabel
              readOnly
              size="sm"
              value={rating}
              count={ratingCount}
            />
          )}
        </div>
        <div className="kit-product-row__more">
          {facts ? (
            <DescriptionList className="kit-product-row__facts" layout="above" items={facts} />
          ) : null}
          {children}
        </div>
        <div className="kit-product-row__end">
          <Price amount={price} size="md" was={was} />
          {delivery ? (
            <p
              className={cx(
                'kit-product-row__delivery',
                deliveryTone === 'neutral' && 'kit-product-row__delivery--neutral',
              )}
            >
              <Icon name="truck" size={16} />
              {delivery}
            </p>
          ) : null}
          {action ? <div className="kit-product-row__action">{action}</div> : null}
        </div>
      </div>
    </Card>
  );
}
