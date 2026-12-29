/**
 * Android's Back button closes what is open, top one first, before it leaves the app.
 * What can be closed marks its own close button with data-back. Every open layer gets one step in the
 * browser history, numbered in its state, so Back takes one step and closes one layer.
 */

/** How many layers a step back should close: only a step within the same page counts, not going to another tab. */
export const layersToClose = (from: { depth: number; url: string }, to: { depth: number; url: string }): number =>
  from.url === to.url ? Math.max(0, from.depth - to.depth) : 0;

const layers = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-back]')].filter((x) => x.getClientRects().length > 0);
const here = () => ({ depth: Number((history.state as { layer?: number } | null)?.layer ?? 0), url: location.href });

export function setupBack(): void {
  history.scrollRestoration = 'manual';
  let at = here();
  /** We are stepping back ourselves, because a layer was closed with its own button. */
  let own = 0;
  let queued = false;

  const sync = () => {
    queued = false;
    if (own) return;
    at = here();
    const want = layers().length;
    if (want < at.depth) {
      history.go(want - at.depth);
      own = window.setTimeout(() => { own = 0; }, 1000);
    } else if (want > at.depth && navigator.userActivation?.hasBeenActive !== false) {
      // Chrome skips steps made before the first tap, so those wait for one.
      for (let d = at.depth + 1; d <= want; d++) history.pushState({ layer: d }, '');
      at = here();
    }
  };
  const later = () => {
    if (queued) return;
    queued = true;
    setTimeout(sync);
  };

  window.addEventListener('popstate', () => {
    const to = here();
    if (own) {
      clearTimeout(own);
      own = 0;
    } else {
      for (let n = layersToClose(at, to); n > 0; n--) layers().at(-1)?.click();
    }
    at = to;
    later();
  });
  // Today is both '' and '#/'. Tapping the tab you are on must not add a step.
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
    if (a && (a.getAttribute('href') === (location.hash || '#/'))) e.preventDefault();
    later();
  }, true);
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  later();
}
