// The controls of compare's overlay and swipe (plan 31, CC5): Side by side, Overlay, Swipe and the
// opacity slider. The markup is the server's (`overlayControls` in `src/studio/pages/draft/
// draft-stage.ts`, its words are `studio.compare.*`); this only works it. Compare and "Compare with
// the element" share it.

export type OverlayMode = 'side' | 'overlay' | 'swipe';

/** The opacity the overlay starts at, and where the swipe line stands first (its share of the width). */
export const FIRST_AMOUNT = 0.5;

const isMode = (value: string | undefined): value is OverlayMode =>
  value === 'side' || value === 'overlay' || value === 'swipe';

/**
 * `change` hears every pick and every move of the slider with the mode and its `amount`: the
 * opacity from 0 to 1 for the overlay, the line's share of the width for the swipe. `set` marks the
 * mode shown (the controls start at side by side); `setAmount` moves the slider when the swipe
 * line is dragged; `remove` stops listening and hides the host.
 */
export function mountOverlayControls(
  host: HTMLElement,
  change: (mode: OverlayMode, amount: number) => void,
): { set(mode: OverlayMode): void; setAmount(share: number): void; remove(): void } {
  const stop = new AbortController();
  const { signal } = stop;
  const slider = host.querySelector<HTMLInputElement>('[data-overlay-amount]');
  const buttons = [...host.querySelectorAll<HTMLElement>('[data-overlay-mode]')];
  const amount = (): number => (slider ? Number(slider.value) / 100 : FIRST_AMOUNT);
  let shown: OverlayMode = 'side';

  function set(mode: OverlayMode): void {
    shown = mode;
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.overlayMode === mode));
    }
    if (!slider) return;
    slider.hidden = mode === 'side';
    // One slider, two jobs: the overlay's opacity, the swipe line's place (the arrows move it).
    const label = mode === 'swipe' ? slider.dataset.labelSwipe : slider.dataset.labelOverlay;
    if (label) {
      slider.setAttribute('aria-label', label);
      slider.setAttribute('title', label);
    }
  }

  for (const button of buttons) {
    button.addEventListener(
      'click',
      () => {
        const mode = button.dataset.overlayMode;
        if (!isMode(mode)) return;
        set(mode);
        if (slider) slider.value = String(FIRST_AMOUNT * 100);
        change(mode, FIRST_AMOUNT);
      },
      { signal },
    );
  }
  slider?.addEventListener('input', () => change(shown, amount()), { signal });
  if (slider) slider.value = String(FIRST_AMOUNT * 100);
  set('side');
  host.hidden = false;

  return {
    set,
    setAmount(share) {
      if (slider) slider.value = String(Math.round(share * 100));
    },
    remove() {
      stop.abort();
      host.hidden = true;
    },
  };
}
