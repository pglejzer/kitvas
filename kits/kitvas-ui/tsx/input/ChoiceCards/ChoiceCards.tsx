import { type ComponentPropsWithRef, type ReactNode, useId, useState } from 'react';
import { cx } from '../../shared/cx/cx.ts';

export type ChoiceCardOption = {
  value: string;
  label: string;
  /** A line under the label. */
  description?: string | undefined;
  /** What stands beside the label: a price, a count. */
  note?: ReactNode;
  /** A picture over the label. */
  picture?: ReactNode;
  disabled?: boolean | undefined;
};

type CommonProps = Omit<
  ComponentPropsWithRef<'fieldset'>,
  'onChange' | 'defaultValue' | 'value' | 'children' | 'name'
> & {
  legend: string;
  hideLegend?: boolean;
  hint?: string | undefined;
  /** Replaces the hint and marks the group invalid. */
  error?: string | undefined;
  options: ChoiceCardOption[];
  /** The name of the form field; made up when left out. */
  name?: string;
  /** Tiles per row from 769 px wide; up to 768 px there is one column. */
  columns?: 1 | 2 | 3;
};

type SingleProps = CommonProps & {
  multiple?: false;
  value?: string | undefined;
  defaultValue?: string | undefined;
  onChange?: ((value: string) => void) | undefined;
};

type MultipleProps = CommonProps & {
  multiple: true;
  value?: string[] | undefined;
  defaultValue?: string[] | undefined;
  onChange?: ((value: string[]) => void) | undefined;
};

export type ChoiceCardsProps = SingleProps | MultipleProps;

const listOf = (value: string | string[] | undefined): string[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];

/** A few choices that need more than a word, as tiles with a radio or a checkbox in each. */
export function ChoiceCards(props: ChoiceCardsProps) {
  const {
    legend,
    hideLegend = false,
    hint,
    error,
    options,
    name,
    columns = 1,
    className,
    multiple: _multiple,
    value,
    defaultValue,
    onChange: _onChange,
    ...rest
  } = props;
  const generatedId = useId();
  const groupName = name ?? generatedId;
  const noteId = `${generatedId}-note`;
  const note = error ?? hint;
  const [inner, setInner] = useState(listOf(defaultValue));
  const chosen = value === undefined ? inner : listOf(value);
  const pick = (optionValue: string, on: boolean) => {
    if (props.multiple) {
      const next = on ? [...chosen, optionValue] : chosen.filter((item) => item !== optionValue);
      setInner(next);
      props.onChange?.(next);
    } else {
      setInner([optionValue]);
      props.onChange?.(optionValue);
    }
  };
  return (
    <fieldset
      {...rest}
      className={cx(
        'kit-choice-cards',
        columns > 1 && `kit-choice-cards--${columns}`,
        error && 'kit-choice-cards--error',
        className,
      )}
      aria-describedby={note ? noteId : undefined}
    >
      <legend className={cx('kit-choice-cards__legend', hideLegend && 'kit-visually-hidden')}>
        {legend}
      </legend>
      <div className="kit-choice-cards__grid">
        {options.map((option) => (
          <label key={option.value} className="kit-choice-cards__tile">
            {option.picture ? (
              <span className="kit-choice-cards__picture">{option.picture}</span>
            ) : null}
            <span className="kit-choice-cards__body">
              <input
                type={props.multiple ? 'checkbox' : 'radio'}
                name={groupName}
                value={option.value}
                className={props.multiple ? 'kit-checkbox__box' : 'kit-radio__input'}
                checked={chosen.includes(option.value)}
                disabled={option.disabled}
                aria-invalid={error ? true : undefined}
                onChange={(event) => pick(option.value, event.currentTarget.checked)}
              />
              <span className="kit-choice-cards__text">
                <span className="kit-choice-cards__label">{option.label}</span>
                {option.description ? (
                  <span className="kit-choice-cards__description">{option.description}</span>
                ) : null}
              </span>
              {option.note !== undefined ? (
                <span className="kit-choice-cards__note">{option.note}</span>
              ) : null}
            </span>
          </label>
        ))}
      </div>
      {note ? (
        <p id={noteId} className="kit-choice-cards__message">
          {note}
        </p>
      ) : null}
    </fieldset>
  );
}
