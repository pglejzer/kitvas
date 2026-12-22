import type { HTMLAttributes } from 'react';
import { Tooltip } from '../../overlay/Tooltip/Tooltip.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { splitPeople } from '../../shared/show/show.ts';
import { Avatar, type AvatarProps } from '../Avatar/Avatar.tsx';

export type AvatarGroupProps = Omit<HTMLAttributes<HTMLUListElement>, 'children'> & {
  /** Whose people they are, for assistive technology. */
  label: string;
  people: { name: string; src?: string }[];
  /** How many stand in the row before the rest becomes "+n". */
  max?: number;
  size?: AvatarProps['size'];
  /** The words of the "+n", for assistive technology and the tooltip. */
  moreLabel?: (count: number) => string;
};

export function AvatarGroup({
  label,
  people,
  max = 4,
  size = 'sm',
  moreLabel = (count) => `${count} more`,
  className,
  ...rest
}: AvatarGroupProps) {
  const { shown, rest: others } = splitPeople(people, max);
  return (
    <ul {...rest} aria-label={label} className={cx('kit-avatar-group', className)}>
      {shown.map((person) => (
        <li key={person.name} className="kit-avatar-group__item">
          <Avatar name={person.name} src={person.src} size={size} />
        </li>
      ))}
      {others.length > 0 ? (
        <li className="kit-avatar-group__item">
          <Tooltip text={others.map((person) => person.name).join(', ')} tabStop>
            <span
              className={cx('kit-avatar', size !== 'sm' && `kit-avatar--${size}`)}
              role="img"
              aria-label={moreLabel(others.length)}
            >
              <span aria-hidden="true">+{others.length}</span>
            </span>
          </Tooltip>
        </li>
      ) : null}
    </ul>
  );
}
