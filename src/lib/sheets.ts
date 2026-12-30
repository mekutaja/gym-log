/**
 * Keeps an open sheet over the page, also with the keyboard up. iOS slides the whole page up for the keyboard, and fixed
 * things with it, so the page showed under the sheet and could be scrolled.
 */

/** Can this element, or one around it inside the sheet, scroll the way the finger goes? dy > 0: finger moves down. */
export function canScroll(el: Element | null, stop: Element, dy: number): boolean {
  for (let e = el; e && e !== stop; e = e.parentElement) {
    if (e.scrollHeight <= e.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(e).overflowY)) continue;
    if (dy > 0 ? e.scrollTop > 0 : e.scrollTop + e.clientHeight < e.scrollHeight - 1) return true;
  }
  return false;
}

export function setupSheets(): void {
  const vv = window.visualViewport;
  const root = document.documentElement.style;
  const typing = () => {
    const box = document.activeElement;
    return box instanceof HTMLTextAreaElement || (box instanceof HTMLInputElement && !/^(checkbox|radio|range|button|submit|file)$/.test(box.type));
  };
  /** The height without a keyboard. Only a text box brings one up; any other change of height is the window (split screen, turning). */
  let full = 0;
  const fit = () => {
    // Zoomed in by hand is not a keyboard.
    if (!vv || vv.scale > 1.01) return;
    root.setProperty('--seen-top', `${Math.max(0, vv.offsetTop)}px`);
    root.setProperty('--seen-height', `${vv.height}px`);
    full = typing() ? Math.max(full, vv.height) : vv.height;
    document.documentElement.classList.toggle('keyboard', full - vv.height > 150);
  };
  vv?.addEventListener('resize', () => {
    fit();
    const box = document.activeElement;
    if (box instanceof HTMLInputElement) box.closest('.sheet') && box.scrollIntoView({ block: 'nearest' });
  });
  vv?.addEventListener('scroll', fit);
  // Once the keyboard has had time to go, or the next box to get it.
  document.addEventListener('focusout', () => setTimeout(fit, 400));
  fit();

  let x = 0;
  let y = 0;
  document.addEventListener('touchstart', (e) => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    const at = e.target as Element;
    const back = at.closest?.('.sheet-back');
    if (!back || e.touches.length > 1 || !e.cancelable) return;
    const dx = e.touches[0].clientX - x;
    const dy = e.touches[0].clientY - y;
    // Sideways is for the group buttons.
    if (Math.abs(dx) > Math.abs(dy) || at.closest('input[type=range]')) return;
    if (!canScroll(at, back, dy)) e.preventDefault();
  }, { passive: false });
}
