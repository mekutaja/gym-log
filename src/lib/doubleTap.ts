/**
 * After a tap that takes away or moves what was tapped: the second tap of a double tap, in the same place,
 * would hit what is there now. It is thrown away.
 */
export function ignoreSecondTap(e: MouseEvent): void {
  const { clientX: x, clientY: y } = e;
  // Enter on a keyboard has no place.
  if (!x && !y) return;
  const eat = (n: MouseEvent) => {
    if (Math.abs(n.clientX - x) > 24 || Math.abs(n.clientY - y) > 24) return;
    n.preventDefault();
    n.stopImmediatePropagation();
  };
  // From the next event on, so the tap itself still arrives.
  setTimeout(() => document.addEventListener('click', eat, true));
  setTimeout(() => document.removeEventListener('click', eat, true), 400);
}
