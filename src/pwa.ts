import { registerSW } from 'virtual:pwa-register';

/**
 * Registers the service worker. A new version is only applied when the user
 * taps the banner, so an update can never reload the page mid-set.
 */
export function setupPwa(onOfflineReady: () => void): void {
  const update = registerSW({
    onNeedRefresh() {
      const bar = document.createElement('button');
      bar.className = 'update-banner';
      bar.textContent = 'New version ready · tap to update';
      bar.addEventListener('click', () => void update(true));
      document.body.append(bar);
    },
    onOfflineReady,
  });
}
