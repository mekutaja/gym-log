export type InstallHelp = 'ios' | 'android' | null;

/** Which "Add to Home Screen" steps to show. null: opened from the Home Screen already, or not a phone. */
export function installHelp(ua: string, touchPoints: number, standalone: boolean): InstallHelp {
  if (standalone) return null;
  if (/Android/i.test(ua)) return 'android';
  // An iPad says it is a Mac, but a Mac has no touch screen.
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1) ? 'ios' : null;
}
