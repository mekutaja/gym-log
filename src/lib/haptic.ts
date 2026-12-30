let label: HTMLLabelElement | null = null;

/** A short tick in the finger. Android has a call for it. iPhone has none for web apps, but flipping a switch ticks (iOS 18 on). */
export function tick(): void {
  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate(30);
    return;
  }
  if (!label) {
    label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.setAttribute('switch', '');
    box.tabIndex = -1;
    label.append(box);
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;left:-100px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
    document.body.append(label);
  }
  label.click();
}
