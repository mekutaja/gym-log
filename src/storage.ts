/**
 * Ask the browser not to evict our data. On iOS this is a request, not a
 * guarantee, so regular JSON backups remain the real safety net.
 */
export async function requestPersistentStorage(): Promise<'persisted' | 'not-persisted' | 'unsupported'> {
  if (!navigator.storage?.persist) return 'unsupported';
  if (await navigator.storage.persisted()) return 'persisted';
  return (await navigator.storage.persist()) ? 'persisted' : 'not-persisted';
}
