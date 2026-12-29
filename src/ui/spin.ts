import { h } from './h';

/** Finger travel per step. */
const STEP_PX = 26;
export const HINT_KEY = 'spinHintSeen';

/**
 * Wraps a number input so a vertical swipe moves it by `move`, like a wheel:
 * the value above (higher) comes in as you drag down. A tap still types.
 * Changes go through the input's own `input` event, so saving stays in one place.
 */
export function spinBox(input: HTMLInputElement, opts: { move: (v: number, steps: number) => number; min: number; parse: (s: string) => number | null; from: () => number | null; start?: number }): HTMLElement {
  const up = h('span.spin-n.spin-up');
  const down = h('span.spin-n.spin-down');
  const box = h('div.spin', null, up, input, down);
  const fmt = (n: number) => String(n);

  const show = () => {
    // Long numbers get a smaller size in the big boxes (style.css).
    input.dataset.len = String(input.value.length);
    const v = opts.parse(input.value) ?? opts.from();
    up.textContent = v === null ? '' : fmt(opts.move(v, 1));
    const d = v === null ? null : opts.move(v, -1);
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
    // Nothing to start from: `start`, else count up from the minimum.
    start = opts.parse(input.value) ?? opts.from() ?? opts.start ?? opts.min;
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
    const next = opts.move(start, Math.trunc(dy / STEP_PX));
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
