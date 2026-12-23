import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { Heading } from '../../typography/Heading/Heading.tsx';
import { Text } from '../../typography/Text/Text.tsx';

export type PageHeaderProps = Omit<HTMLAttributes<HTMLElement>, 'title'> & {
  /** The `h1` of the screen. */
  title: string;
  description?: ReactNode;
  /** A way back or Breadcrumbs, above the title. */
  before?: ReactNode;
  /** At the end of the line, level with the title; under the text when there is no room. */
  actions?: ReactNode;
};

export function PageHeader({
  title,
  description,
  before,
  actions,
  className,
  ...rest
}: PageHeaderProps) {
  return (
    <header {...rest} className={cx('kit-page-header', className)}>
      {before}
      <div className="kit-page-header__line">
        <div className="kit-page-header__text">
          <Heading level={1} size="3xl" phoneSize="2xl">
            {title}
          </Heading>
          {description ? (
            <Text as="div" tone="muted">
              {description}
            </Text>
          ) : null}
        </div>
        {actions ? <div className="kit-page-header__actions">{actions}</div> : null}
      </div>
    </header>
  );
}
