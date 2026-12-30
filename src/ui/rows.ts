import { tick } from '../lib/haptic';
import { h } from './h';
import { icon } from './icons';

/** Hold this long to lift a row (owner: less is too quick). */
const HOLD_MS = 1000;
/** Resting this long means holding, not scrolling: from then on the finger may slip a little. */
const REST_MS = 400;
const HELD_SLOP = 24;
/** Let go after this long: not a tap, so it opens nothing. */
const TAP_MS = 500;
/** Moving further than this before that is a scroll or a swipe, not a hold. */
const SLOP = 10;
/** The handle is only for moving, so it goes at once. */
const GRIP_SLOP = 4;
/** How far a swiped row stays open: room for the bin. */
const OPEN = 72;
/** This close to the top or bottom of the screen, dragging scrolls the page. */
const EDGE = 110;

interface Rows {
  /** Rows from here on can be moved, and nothing goes above it (the main lift is first). */
  firstMovable: number;
  name: (i: number) => string;
  /** An opened row stays put. */
  isOpen: (i: number) => boolean;
  /** Missing: rows can only be removed. */
  move?: (from: number, to: number) => void;
  remove: (i: number) => void;
  /** What scrolls, if not the page. */
  scroller?: () => HTMLElement;
}

/** The line around a held row starts this late, so a tap or a scroll doesn't flash. */
const LINE_MS = 150;

/** An orange line that draws itself around a row in the time the hold has left: from the top middle, both ways. As wide as a lifted row. */
function lineAround(li: HTMLElement): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const out = 6;
  const r = 18;
  const w = li.offsetWidth + 2 * out - 2;
  const height = li.offsetHeight - 2;
  const half = (dir: 1 | -1) => `M${w / 2} 0h${dir * (w / 2 - r)}a${r} ${r} 0 0 ${dir > 0 ? 1 : 0} ${dir * r} ${r}v${height - 2 * r}a${r} ${r} 0 0 ${dir > 0 ? 1 : 0} ${-dir * r} ${r}H${w / 2}`;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'hold-line');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.left = `${1 - out}px`;
  // Over the thin line between rows.
  svg.style.top = `${1 - li.clientTop}px`;
  svg.style.animationDuration = `${HOLD_MS - LINE_MS}ms`;
  for (const dir of [1, -1] as const) {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', half(dir));
    path.setAttribute('pathLength', '100');
    svg.append(path);
  }
  return svg;
}

/** Hold a row, or pull its handle, to move it; swipe it left for a bin. Each li has its row in .slot-row. */
export function movableRows(list: HTMLElement, o: Rows): void {
  list.classList.add('rows');
  const scrolled = () => (o.scroller ? o.scroller().scrollTop : window.scrollY);
  const items = () => [...list.children] as HTMLElement[];
  const rowOf = (li: HTMLElement) => li.querySelector<HTMLElement>('.slot-row')!;
  let press: { id: number; x: number; y: number; i: number; li: HTMLElement; at: number; lastY: number; grip: boolean; hold: number; from: number } | null = null;
  let mode: 'swipe' | 'drag' | null = null;
  let opened: HTMLElement | null = null;
  /** The tap that ends a swipe or a drag must not open the exercise. */
  let eatClick = false;
  let drag: { to: number; y: number; startY: number; tops: number[]; heights: number[]; raf: number } | null = null;

  const slide = (li: HTMLElement, x: number, smooth: boolean) => {
    rowOf(li).style.transition = smooth ? 'transform .18s ease-out' : 'none';
    rowOf(li).style.transform = x ? `translateX(${x}px)` : '';
  };
  const away = (e: Event) => { if (opened && !opened.contains(e.target as Node)) shut(); };
  const shut = () => {
    const li = opened;
    if (!li) return;
    opened = null;
    document.removeEventListener('pointerdown', away, true);
    slide(li, 0, true);
    const bin = li.querySelector('.bin');
    setTimeout(() => { if (opened !== li) bin?.remove(); }, 180);
  };
  const showBin = (li: HTMLElement, i: number) => {
    if (li.querySelector('.bin')) return;
    li.prepend(h('button.bin', { type: 'button', 'aria-label': `Remove ${o.name(i)}`, onclick: () => { document.removeEventListener('pointerdown', away, true); opened = null; o.remove(i); } }, icon('trash', 22)));
  };

  const canMove = (i: number) => !!o.move && i >= o.firstMovable && items().length - o.firstMovable > 1;
  let lineAt = 0;
  const startLine = () => {
    if (!press || mode) return;
    list.classList.add('holding');
    press.li.classList.add('held');
    press.li.append(lineAround(press.li));
  };
  const stopLine = (fade: boolean) => {
    clearTimeout(lineAt);
    const line = list.querySelector('.hold-line:not(.fading)');
    if (!line) return;
    const li = line.parentElement!;
    const done = () => {
      line.remove();
      if (!li.querySelector('.hold-line')) li.classList.remove('held');
      if (!list.querySelector('.hold-line')) list.classList.remove('holding');
    };
    if (!fade) return done();
    line.classList.add('fading');
    setTimeout(done, 180);
  };

  const place = () => {
    if (!press || !drag) return;
    const by = drag.y + scrolled() - drag.startY;
    const { tops, heights } = drag;
    const from = press.i;
    const mid = tops[from] + heights[from] / 2 + by;
    // Past the middle of a neighbour: that is the new place.
    let to = from;
    while (to > o.firstMovable && mid < tops[to - 1] + heights[to - 1] / 2) to--;
    while (to < tops.length - 1 && mid > tops[to + 1] + heights[to + 1] / 2) to++;
    drag.to = to;
    items().forEach((li, i) => {
      if (i === from) li.style.transform = `translateY(${by}px)`;
      else li.style.transform = i > from && i <= to ? `translateY(${-heights[from]}px)` : i < from && i >= to ? `translateY(${heights[from]}px)` : '';
    });
  };
  const scrollAtEdge = () => {
    if (!drag) return;
    const over = drag.y < EDGE ? drag.y - EDGE : drag.y > innerHeight - EDGE ? drag.y - innerHeight + EDGE : 0;
    if (over) { (o.scroller?.() ?? window).scrollBy(0, over / 8); place(); }
    drag.raf = requestAnimationFrame(scrollAtEdge);
  };
  const lift = () => {
    if (!press || mode) return;
    // A long hold is never a tap, also on a row that can't move.
    eatClick = true;
    stopLine(false);
    if (!canMove(press.i)) return;
    shut();
    mode = 'drag';
    const rects = items().map((li) => li.getBoundingClientRect());
    // From where the finger is now, so the row doesn't jump if it slipped.
    drag = { to: press.i, y: press.lastY, startY: press.lastY + scrolled(), tops: rects.map((r) => r.top + scrolled()), heights: rects.map((r) => r.height), raf: 0 };
    list.classList.add('dragging');
    press.li.classList.add('lifted');
    tick();
    drag.raf = requestAnimationFrame(scrollAtEdge);
  };

  const end = (cancelled: boolean) => {
    if (!press) return;
    clearTimeout(press.hold);
    stopLine(true);
    const { li, i } = press;
    if (mode === 'drag' && drag) {
      cancelAnimationFrame(drag.raf);
      const { to } = drag;
      list.classList.remove('dragging');
      li.classList.remove('lifted');
      items().forEach((x) => { x.style.transform = ''; });
      if (!cancelled && to !== i) o.move?.(i, to);
    } else if (mode === 'swipe') {
      const x = new DOMMatrix(getComputedStyle(rowOf(li)).transform).m41;
      opened = li;
      if (cancelled || x > -OPEN / 2) shut();
      else {
        slide(li, -OPEN, true);
        document.addEventListener('pointerdown', away, true);
      }
    }
    press = null;
    mode = null;
    drag = null;
  };

  list.addEventListener('pointerdown', (e) => {
    // The click of a hold or swipe can come late (iPhone), so it is ignored until the next touch.
    eatClick = false;
    const at = e.target as Element;
    const li = items().find((x) => x.contains(at));
    if (press || !li || e.button || !rowOf(li).contains(at)) return;
    const i = items().indexOf(li);
    if (opened === li) {
      // Tapping the row that is swiped open only closes it.
      eatClick = true;
      return shut();
    }
    if (o.isOpen(i)) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, i, li, at: e.timeStamp, lastY: e.clientY, grip: !!at.closest('.grip'), from: 0, hold: window.setTimeout(lift, HOLD_MS) };
    if (canMove(i)) lineAt = window.setTimeout(startLine, LINE_MS);
  });
  list.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    if (!mode) {
      press.lastY = e.clientY;
      const far = press.grip ? GRIP_SLOP : e.timeStamp - press.at > REST_MS ? HELD_SLOP : SLOP;
      if (Math.hypot(dx, dy) < far) return;
      clearTimeout(press.hold);
      stopLine(true);
      if (press.grip && Math.abs(dy) >= Math.abs(dx)) lift();
      else if (dx < 0 && Math.abs(dx) > Math.abs(dy)) {
        mode = 'swipe';
        eatClick = true;
        press.from = dx;
        showBin(press.li, press.i);
      }
      if (!mode) { press = null; return; }
      if (e.pointerType === 'mouse') list.setPointerCapture(e.pointerId);
    }
    if (mode === 'swipe') {
      const x = Math.min(0, dx - press.from);
      // Further than the bin needs: it gives, but less and less.
      slide(press.li, x < -OPEN ? -OPEN + (x + OPEN) / 4 : x, false);
    } else if (drag) {
      drag.y = e.clientY;
      place();
    }
  });
  list.addEventListener('pointerup', (e) => {
    if (e.pointerId !== press?.id) return;
    if (e.timeStamp - press.at > TAP_MS) eatClick = true;
    end(false);
  });
  list.addEventListener('pointercancel', (e) => { if (e.pointerId === press?.id) end(true); });
  // Once a row is lifted the page must not scroll with the finger.
  list.addEventListener('touchmove', (e) => {
    const held = o.move && press && e.timeStamp - press.at > REST_MS;
    if ((mode || held) && e.cancelable) e.preventDefault();
  }, { passive: false });
  list.addEventListener('contextmenu', (e) => { if (press || mode) e.preventDefault(); });
  list.addEventListener('click', (e) => {
    if (!eatClick || (e.target as Element).closest('.bin')) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
}
