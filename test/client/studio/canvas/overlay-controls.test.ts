import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FIRST_AMOUNT,
  mountOverlayControls,
  type OverlayMode,
} from '../../../../client/studio/canvas/overlay-controls.ts';

/** A button, the slider or the host: what the controls touch of them. */
class Part extends EventTarget {
  dataset: Record<string, string> = {};
  attrs = new Map<string, string>();
  hidden = false;
  value = '';
  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }
}

function host() {
  const buttons = (['side', 'overlay', 'swipe'] as const).map((mode) => {
    const button = new Part();
    button.dataset.overlayMode = mode;
    return button;
  });
  const slider = new Part();
  slider.hidden = true;
  const part = Object.assign(new Part(), {
    querySelector: () => slider,
    querySelectorAll: () => buttons,
  });
  return { part, buttons, slider };
}

const click = (button: Part): void => {
  button.dispatchEvent(new Event('click'));
};

test('the controls start at side by side, shown, with the slider at half', () => {
  const { part, buttons, slider } = host();
  part.hidden = true;
  mountOverlayControls(part as unknown as HTMLElement, () => undefined);
  assert.equal(part.hidden, false);
  assert.deepEqual(
    buttons.map((button) => button.attrs.get('aria-pressed')),
    ['true', 'false', 'false'],
  );
  assert.equal(slider.value, String(FIRST_AMOUNT * 100));
  assert.equal(slider.hidden, true);
});

test('a pick tells its mode, the opacity of the slider or half for the swipe line', () => {
  const { part, buttons, slider } = host();
  const heard: [OverlayMode, number][] = [];
  mountOverlayControls(part as unknown as HTMLElement, (mode, amount) => {
    heard.push([mode, amount]);
  });
  click(buttons[1] as Part);
  assert.equal(slider.hidden, false);
  slider.value = '30';
  slider.dispatchEvent(new Event('input'));
  click(buttons[2] as Part);
  click(buttons[0] as Part);
  assert.deepEqual(heard, [
    ['overlay', 0.5],
    ['overlay', 0.3],
    ['swipe', 0.5],
    ['side', 0.5],
  ]);
  assert.deepEqual(
    buttons.map((button) => button.attrs.get('aria-pressed')),
    ['true', 'false', 'false'],
  );
  assert.equal(slider.hidden, true);
});

test('set marks a mode without telling, and remove stops listening and hides the host', () => {
  const { part, buttons } = host();
  let told = 0;
  const controls = mountOverlayControls(part as unknown as HTMLElement, () => {
    told += 1;
  });
  controls.set('swipe');
  assert.equal(buttons[2]?.attrs.get('aria-pressed'), 'true');
  assert.equal(told, 0);
  controls.remove();
  assert.equal(part.hidden, true);
  click(buttons[1] as Part);
  assert.equal(told, 0);
});
