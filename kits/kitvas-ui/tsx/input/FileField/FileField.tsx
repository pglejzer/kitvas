import {
  type ChangeEvent,
  type ComponentPropsWithRef,
  type DragEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { formatSize, middleCut, type Refused, sortFiles } from '../../shared/entry/entry.ts';

export type FileFieldProps = Omit<
  ComponentPropsWithRef<'input'>,
  'type' | 'value' | 'defaultValue' | 'onChange' | 'size'
> & {
  label: string;
  hideLabel?: boolean;
  hint?: string | undefined;
  /** Replaces the hint and marks the field invalid. */
  error?: string | undefined;
  /** The kinds taken, as the `accept` of a file input: `.pdf`, `image/*`. Also checked on a drop. */
  accept?: string;
  multiple?: boolean;
  /** The most bytes a file may have; a bigger one is refused with `tooLargeLabel`. */
  maxBytes?: number;
  files?: File[];
  defaultFiles?: File[];
  onChange?: (files: File[]) => void;
  /** `drop` is a dashed box that takes dropped files; `button` is one button, for a tight place. */
  variant?: 'drop' | 'button';
  chooseLabel?: string;
  dropLabel?: string;
  removeLabel?: string;
  tooLargeLabel?: (name: string) => string;
  wrongTypeLabel?: (name: string) => string;
};

const NO_FILES: File[] = [];
const BUTTON = 'kit-button kit-button--outline kit-button--neutral';

/** A small picture of a chosen image; its address is made for the file and freed after it. */
function Preview({ file }: { file: File }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!file.type.startsWith('image/')) return;
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [file]);
  if (!file.type.startsWith('image/')) return <Icon name="note" size={20} />;
  return url ? (
    <img className="kit-files__preview" src={url} alt="" width={36} height={36} />
  ) : null;
}

export function FileField({
  label,
  hideLabel = false,
  hint,
  error,
  accept,
  multiple = false,
  maxBytes,
  files,
  defaultFiles = NO_FILES,
  onChange,
  variant = 'drop',
  chooseLabel = multiple ? 'Choose files' : 'Choose a file',
  dropLabel = multiple ? 'or drop them here' : 'or drop it here',
  removeLabel = 'Remove',
  tooLargeLabel = (name) => `${name} is too large`,
  wrongTypeLabel = (name) => `${name} is not a kind this field takes`,
  disabled,
  id,
  className,
  ...rest
}: FileFieldProps) {
  const [inner, setInner] = useState(defaultFiles);
  const chosen = files ?? inner;
  const [refused, setRefused] = useState<Refused[]>([]);
  const [over, setOver] = useState(false);
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const noteId = `${inputId}-note`;
  const note = error ?? hint;
  const input = useRef<HTMLInputElement>(null);

  const take = (incoming: File[]) => {
    const { kept, refused: no } = sortFiles(incoming, accept, maxBytes);
    setRefused(no);
    if (kept.length === 0) return;
    const next = multiple ? [...chosen, ...kept] : kept.slice(0, 1);
    setInner(next);
    onChange?.(next);
  };

  const remove = (index: number) => {
    const next = chosen.filter((_, at) => at !== index);
    setRefused([]);
    setInner(next);
    onChange?.(next);
    input.current?.focus();
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    take(Array.from(event.target.files ?? []));
    // The same file can be chosen again after it was removed.
    event.target.value = '';
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    if (!disabled) take(Array.from(event.dataTransfer.files));
  };

  const reason = (item: Refused) =>
    item.reason === 'size' ? tooLargeLabel(item.name) : wrongTypeLabel(item.name);

  // The same file can be in the list twice: its key counts the ones before it.
  const seen = new Map<string, number>();
  const listed = chosen.map((file) => {
    const name = `${file.name}-${file.size}-${file.lastModified}`;
    const nth = seen.get(name) ?? 0;
    seen.set(name, nth + 1);
    return { file, key: `${name}-${nth}` };
  });

  return (
    <div
      className={cx(
        'kit-field',
        'kit-files',
        error && 'kit-field--error',
        disabled && 'kit-files--disabled',
        className,
      )}
    >
      <label
        className={cx('kit-field__label', hideLabel && 'kit-visually-hidden')}
        htmlFor={inputId}
      >
        {label}
      </label>
      <div
        className="kit-files__area"
        onDragEnter={(event) => {
          event.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={onDrop}
      >
        <input
          {...rest}
          ref={input}
          id={inputId}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          className="kit-files__input"
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? noteId : undefined}
          onChange={onPick}
        />
        {variant === 'button' ? (
          <label
            htmlFor={inputId}
            className={cx(BUTTON, 'kit-files__box', 'kit-files__box--button')}
          >
            <Icon name="upload" />
            {chooseLabel}
          </label>
        ) : (
          <label
            htmlFor={inputId}
            className={cx('kit-files__box', 'kit-files__box--drop', over && 'kit-files__box--over')}
          >
            <Icon name="upload" size={20} />
            <span className={BUTTON}>{chooseLabel}</span>
            <span className="kit-files__words">{dropLabel}</span>
          </label>
        )}
      </div>
      {chosen.length > 0 ? (
        <ul className="kit-files__list">
          {listed.map(({ file, key }, index) => (
            <li key={key} className="kit-files__item">
              <Preview file={file} />
              <span className="kit-files__name" title={file.name}>
                <span aria-hidden="true">{middleCut(file.name)}</span>
                <span className="kit-visually-hidden">{file.name}</span>
              </span>
              <span className="kit-files__size">{formatSize(file.size)}</span>
              <button
                type="button"
                className="kit-files__remove"
                aria-label={`${removeLabel} ${file.name}`}
                disabled={disabled}
                onClick={() => remove(index)}
              >
                <Icon name="close" size={12} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div role="status" className="kit-files__refused">
        {refused.map((item) => (
          <p key={item.name} className="kit-field__note kit-files__refusal">
            {reason(item)}
          </p>
        ))}
      </div>
      {note ? (
        <p id={noteId} className="kit-field__note">
          {note}
        </p>
      ) : null}
    </div>
  );
}
