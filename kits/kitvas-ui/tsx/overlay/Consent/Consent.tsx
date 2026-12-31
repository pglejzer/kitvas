import {
  type ComponentPropsWithoutRef,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Button } from '../../action/Button/Button.tsx';
import { IconButton } from '../../action/IconButton/IconButton.tsx';
import { Disclosure } from '../../display/Disclosure/Disclosure.tsx';
import { Switch } from '../../input/Switch/Switch.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { Dialog } from '../Dialog/Dialog.tsx';

export type ConsentCookie = {
  name: string;
  /** How long it is kept, in the page's words, such as "Kept for a year". */
  time: string;
  /** What it is for. */
  about: string;
};

export type ConsentGroup = {
  id: string;
  /** Such as "Analytics". */
  name: string;
  /** What the cookies of this group are for. */
  text: string;
  /** `always` cannot be switched off, `choice` has a switch, `none` has no cookies to allow. */
  use: 'always' | 'choice' | 'none';
  /** Shown when the row is opened. */
  cookies?: ConsentCookie[];
};

export type ConsentProps = Omit<ComponentPropsWithoutRef<'div'>, 'title' | 'children'> & {
  open: boolean;
  /** The window's title. */
  title: string;
  /** The window's text. */
  children: ReactNode;
  groups: ConsentGroup[];
  /** The ids of the `choice` groups that are allowed now. */
  allowed: string[];
  /** Every answer: the ids of the `choice` groups the person allows. Set `open` to false here. */
  onAnswer: (allowed: string[]) => void;
  /** The title of the dialog with the groups, and the text over them. */
  settingsTitle?: string;
  settingsText?: ReactNode;
  acceptLabel?: string;
  rejectLabel?: string;
  customizeLabel?: string;
  saveLabel?: string;
  alwaysLabel?: string;
  noneLabel?: string;
  closeLabel?: string;
};

export function Consent({
  open,
  title,
  children,
  groups,
  allowed,
  onAnswer,
  settingsTitle = 'Cookie settings',
  settingsText,
  acceptLabel = 'Accept all',
  rejectLabel = 'Reject all',
  customizeLabel = 'Customize',
  saveLabel = 'Save my choices',
  alwaysLabel = 'Always on',
  noneLabel = 'No cookies',
  closeLabel = 'Close',
  className,
  ...rest
}: ConsentProps) {
  const [settings, setSettings] = useState(false);
  const [chosen, setChosen] = useState(allowed);
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(open);
  const before = useRef<Element | null>(null);

  // Only a later opening takes the focus. The Dialog's own effect runs before this one, so it is
  // closed, and the page no longer inert, when the focus goes back.
  useEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    if (open) {
      before.current = document.activeElement;
      box.current?.focus();
    } else if (before.current instanceof HTMLElement) {
      before.current.focus();
    }
  }, [open]);

  const choices = groups.filter((group) => group.use === 'choice').map((group) => group.id);
  const answer = (ids: string[]) => {
    setSettings(false);
    onAnswer(ids);
  };

  return (
    <>
      <div
        {...rest}
        ref={box}
        role="dialog"
        aria-labelledby={titleId}
        tabIndex={-1}
        hidden={!open || settings}
        className={cx('kit-consent', className)}
      >
        <div className="kit-consent__head">
          <p id={titleId} className="kit-consent__title">
            {title}
          </p>
          <IconButton icon="close" label={closeLabel} size="touch" onClick={() => answer([])} />
        </div>
        <div className="kit-consent__text">{children}</div>
        <div className="kit-consent__actions">
          <Button
            variant="outline"
            size="touch"
            onClick={() => {
              setChosen(allowed);
              setSettings(true);
            }}
          >
            {customizeLabel}
          </Button>
          <Button variant="outline" size="touch" onClick={() => answer([])}>
            {rejectLabel}
          </Button>
          <Button
            tone="accent"
            size="touch"
            className="kit-consent__accept"
            onClick={() => answer(choices)}
          >
            {acceptLabel}
          </Button>
        </div>
      </div>
      <Dialog
        open={open && settings}
        title={settingsTitle}
        closeLabel={closeLabel}
        className="kit-consent__settings"
        onClose={() => setSettings(false)}
        // Closed by the effect of Dialog, once the window is back to take the focus.
        onCancel={(event) => {
          event.preventDefault();
          setSettings(false);
        }}
      >
        {settingsText !== undefined ? (
          <div className="kit-consent__intro">{settingsText}</div>
        ) : null}
        {groups.map((group) => (
          <div key={group.id} className="kit-consent__group">
            <Disclosure summary={group.name} mark="chevron" className="kit-consent__row">
              <p className="kit-consent__about">{group.text}</p>
              {group.cookies ? (
                <dl className="kit-consent__cookies">
                  {group.cookies.map(({ name, time, about }) => (
                    <div key={name} className="kit-consent__cookie">
                      <dt className="kit-consent__name">{name}</dt>
                      <dd>{time}</dd>
                      <dd>{about}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </Disclosure>
            {group.use === 'choice' ? (
              <Switch
                label={group.name}
                hideLabel
                className="kit-consent__use"
                checked={chosen.includes(group.id)}
                onChange={(on) =>
                  setChosen((ids) =>
                    on ? [...ids, group.id] : ids.filter((id) => id !== group.id),
                  )
                }
              />
            ) : null}
            {group.use === 'choice' ? null : (
              <span className="kit-consent__use">
                {group.use === 'always' ? alwaysLabel : noneLabel}
              </span>
            )}
          </div>
        ))}
        <div className="kit-consent__actions kit-consent__actions--stuck">
          <Button variant="outline" size="touch" onClick={() => answer([])}>
            {rejectLabel}
          </Button>
          <Button
            variant="outline"
            size="touch"
            onClick={() => answer(choices.filter((id) => chosen.includes(id)))}
          >
            {saveLabel}
          </Button>
          <Button tone="accent" size="touch" onClick={() => answer(choices)}>
            {acceptLabel}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
