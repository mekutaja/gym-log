import { stepValue } from '../domain/spin';
import { h } from './h';

/** Finger travel per step. */
const STEP_PX = 26;
const HINT_KEY = 'spinHintSeen';

/**
 * Wraps a number input so a vertical swipe changes it by `step`, like a wheel:
 * the value above (higher) comes in as you drag down. A tap still types.
 * Changes go through the input's own `input` event, so saving stays in one place.
 */
export function spinBox(input: HTMLInputElement, opts: { step: number; min: number; parse: (s: string) => number | null; from: () => number | null }): HTMLElement {
  const up = h('span.spin-n.spin-up');
  const down = h('span.spin-n.spin-down');
  const box = h('div.spin', null, up, input, down);
  const fmt = (n: number) => String(n);

  const show = () => {
    const v = opts.parse(input.value) ?? opts.from();
    up.textContent = v === null ? '' : fmt(stepValue(v, 1, opts.step, opts.min));
    const d = v === null ? null : stepValue(v, -1, opts.step, opts.min);
    down.textContent = d === null || d === v ? '' : fmt(d);
  };
  input.addEventListener('input', show);
  show();

  let y0 = 0;
  let start: number | null = null;
  let moved = false;
  let id: number | null = null;
  box.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    id = e.pointerId;
    y0 = e.clientY;
    // Nothing to start from: count up from the minimum.
    start = opts.parse(input.value) ?? opts.from() ?? opts.min;
    moved = false;
  });
  box.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id || start === null) return;
    const dy = e.clientY - y0;
    if (!moved && Math.abs(dy) < 8) return;
    if (!moved) {
      moved = true;
      box.setPointerCapture(e.pointerId);
      box.classList.add('spinning');
      localStorage.setItem(HINT_KEY, '1');
      document.querySelectorAll('.spin-hint').forEach((x) => x.remove());
    }
    const next = stepValue(start, Math.trunc(dy / STEP_PX), opts.step, opts.min);
    if (opts.parse(input.value) !== next) {
      input.value = fmt(next);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = null;
    box.classList.remove('spinning');
    // A swipe is not a tap: don't open the keyboard.
    if (moved) {
      e.preventDefault();
      input.blur();
    }
  };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointercancel', end);
  // Swallow the click that can follow a swipe, so it doesn't focus the box.
  box.addEventListener('click', (e) => {
    if (moved) {
      e.preventDefault();
      moved = false;
    }
  }, true);
  return box;
}

/** One-time hint under the first swipe box, until a swipe has been done. */
export function spinHint(): HTMLElement | null {
  return localStorage.getItem(HINT_KEY) ? null : h('p.spin-hint', null, 'Swipe up or down · tap to type');
}
