import {
  type ComponentPropsWithRef,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { useDismiss, useFloating } from '../../shared/dismiss/dismiss.ts';
import { type Hsv, hexToHsv, hsvToHex, parseColor } from '../../shared/pick/pick.ts';
import { withVars } from '../../shared/style/style.ts';
import { Input } from '../Input/Input.tsx';

export type ColorSwatch = { value: string; label: string };

export type ColorFieldProps = Omit<
  ComponentPropsWithRef<'button'>,
  'size' | 'value' | 'defaultValue' | 'onChange' | 'children'
> & {
  label: string;
  hint?: string | undefined;
  /** Replaces the hint and marks the field invalid. */
  error?: string | undefined;
  hideLabel?: boolean;
  /** The control height: 28, 36 or 44 px; `touch` is 36 px, and 44 px on a phone. */
  size?: 'sm' | 'md' | 'lg' | 'touch';
  /** The colour as `#rrggbb`. */
  value?: string | undefined;
  defaultValue?: string | undefined;
  onChange?: ((value: string) => void) | undefined;
  /** Colours to pick in one press, each with the name a screen reader reads. */
  swatches?: ColorSwatch[] | undefined;
  planeLabel?: string;
  /** The text of the plane's value for a screen reader. */
  planeText?: (saturation: number, brightness: number) => string;
  hueLabel?: string;
  hexLabel?: string;
  swatchesLabel?: string;
  /** The name of the button that picks a colour from the screen, where the browser has one. */
  pickLabel?: string;
};

type Dropper = { open: () => Promise<{ sRGBHex: string }> };

const dropperOf = (): (new () => Dropper) | undefined =>
  'EyeDropper' in window
    ? (window as unknown as { EyeDropper: new () => Dropper }).EyeDropper
    : undefined;

const clamp = (n: number, low: number, high: number): number => Math.min(high, Math.max(low, n));

/** A field that shows a colour and opens a panel to choose another: a plane, a hue, a hex text and swatches. */
export function ColorField({
  label,
  hint,
  error,
  hideLabel = false,
  size = 'sm',
  value,
  defaultValue,
  onChange,
  swatches,
  planeLabel = 'Saturation and brightness',
  planeText = (saturation, brightness) => `Saturation ${saturation}%, brightness ${brightness}%`,
  hueLabel = 'Hue',
  hexLabel = 'Hex colour',
  swatchesLabel = 'Swatches',
  pickLabel = 'Pick from the screen',
  id,
  className,
  style,
  disabled,
  ...rest
}: ColorFieldProps) {
  const generatedId = useId();
  const buttonId = id ?? generatedId;
  const noteId = `${buttonId}-note`;
  const panelId = `${buttonId}-panel`;
  const note = error ?? hint;
  const [inner, setInner] = useState(defaultValue ?? '#000000');
  const current = value ?? inner;
  const [kept, setKept] = useState<Hsv>(() => hexToHsv(current));
  const [hex, setHex] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [canPick, setCanPick] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const plane = useRef<HTMLDivElement>(null);
  useFloating(open, button, panel, 'start');
  useDismiss(open, root, (reason) => {
    setOpen(false);
    if (reason === 'escape') button.current?.focus();
  });
  useEffect(() => setCanPick(dropperOf() !== undefined), []);
  useEffect(() => {
    if (open) plane.current?.focus();
  }, [open]);

  // The hue and the saturation of a grey or a black are lost in the hex, so the last ones are kept.
  const hsv = hsvToHex(kept) === current ? kept : hexToHsv(current);
  const [hue, saturation, brightness] = hsv;
  const set = (next: Hsv) => {
    const rounded: Hsv = [Math.round(next[0]), Math.round(next[1]), Math.round(next[2])];
    setKept(rounded);
    setHexValue(hsvToHex(rounded));
  };
  function setHexValue(next: string) {
    setInner(next);
    onChange?.(next);
  }

  const movePlane = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    set([
      hue,
      clamp((event.clientX - box.left) / box.width, 0, 1) * 100,
      (1 - clamp((event.clientY - box.top) / box.height, 0, 1)) * 100,
    ]);
  };
  const planeKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = event.shiftKey ? 10 : 1;
    const move: Record<string, Hsv> = {
      ArrowRight: [hue, clamp(saturation + by, 0, 100), brightness],
      ArrowLeft: [hue, clamp(saturation - by, 0, 100), brightness],
      ArrowUp: [hue, saturation, clamp(brightness + by, 0, 100)],
      ArrowDown: [hue, saturation, clamp(brightness - by, 0, 100)],
    };
    const next = move[event.key];
    if (!next) return;
    event.preventDefault();
    set(next);
  };
  const settleHex = () => {
    const parsed = hex === null ? null : parseColor(hex);
    if (parsed !== null) setHexValue(parsed);
    setHex(null);
  };
  const dropper = async () => {
    const Ctor = dropperOf();
    const picked = Ctor ? await new Ctor().open().catch(() => null) : null;
    const parsed = picked ? parseColor(picked.sRGBHex) : null;
    if (parsed) setHexValue(parsed);
  };

  return (
    <div
      ref={root}
      className={cx('kit-field', 'kit-color', error && 'kit-field--error', className)}
    >
      <label
        className={cx('kit-field__label', hideLabel && 'kit-visually-hidden')}
        htmlFor={buttonId}
      >
        {label}
      </label>
      <button
        {...rest}
        ref={button}
        id={buttonId}
        type="button"
        className={cx(
          'kit-field__control',
          'kit-color__button',
          size !== 'sm' && `kit-field__control--${size}`,
        )}
        style={withVars(style, { '--_swatch': current })}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? noteId : undefined}
        onClick={() => setOpen(!open)}
      >
        <span className="kit-color__swatch" aria-hidden="true" />
        {current}
      </button>
      {open ? (
        <div
          ref={panel}
          id={panelId}
          popover="manual"
          role="dialog"
          aria-label={label}
          className="kit-color__panel"
        >
          <div
            ref={plane}
            role="slider"
            tabIndex={0}
            aria-label={planeLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={saturation}
            aria-valuetext={planeText(saturation, brightness)}
            className="kit-color__plane"
            style={withVars(undefined, {
              '--_hue': hue,
              '--_x': `${saturation}%`,
              '--_y': `${100 - brightness}%`,
            })}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              movePlane(event);
            }}
            onPointerMove={(event) => {
              if (event.buttons === 1) movePlane(event);
            }}
            onKeyDown={planeKey}
          >
            <span className="kit-color__thumb" />
          </div>
          <input
            type="range"
            min={0}
            max={360}
            value={hue}
            aria-label={hueLabel}
            className="kit-color__hue"
            onChange={(event) => set([Number(event.currentTarget.value), saturation, brightness])}
          />
          <div className="kit-color__row">
            <Input
              label={hexLabel}
              hideLabel
              value={hex ?? current}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setHex(event.currentTarget.value)}
              onBlur={settleHex}
              onKeyDown={(event) => {
                if (event.key === 'Enter') settleHex();
              }}
            />
            {canPick ? (
              <button
                type="button"
                className="kit-color__pick"
                aria-label={pickLabel}
                onClick={() => void dropper()}
              >
                <Icon name="pipette" />
              </button>
            ) : null}
          </div>
          {swatches?.length ? (
            <div role="group" aria-label={swatchesLabel} className="kit-color__swatches">
              {swatches.map((swatch) => {
                const chosen = parseColor(swatch.value) === current;
                return (
                  <button
                    key={swatch.value}
                    type="button"
                    aria-label={swatch.label}
                    aria-pressed={chosen}
                    className="kit-color__chip"
                    style={withVars(undefined, { '--_swatch': swatch.value })}
                    onClick={() => setHexValue(parseColor(swatch.value) ?? current)}
                  >
                    {chosen ? (
                      <span className="kit-color__check">
                        <Icon name="check" size={12} />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
      {note ? (
        <p id={noteId} className="kit-field__note">
          {note}
        </p>
      ) : null}
    </div>
  );
}
