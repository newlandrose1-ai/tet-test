// SUPPORT THE CREATOR — single source of truth for the main-menu donate plate.
// Link only: no rewards, unlocks, accounts or tracking. To move the plate in a
// future menu redesign, move SUPPORT_MENU_PLATE in BOTH btnDefs lists
// (GameEngine.menuDeckLayout + Renderer.drawMenu) — they must stay identical.
/** Off in the static/Android build (Google Play restricts off-platform donation/payment links).
 *  Build with NEXT_PUBLIC_STATIC_EXPORT=1 to hide the plate; the web build keeps it. */
export const SUPPORT_PLATE_ENABLED = process.env.NEXT_PUBLIC_STATIC_EXPORT !== '1';
export const SUPPORT_CREATOR_URL = 'https://ko-fi.com/baselinevelocity';

/** Menu plate definition shared by engine (hit-test) and renderer (draw).
 *  index 90 is reserved for this plate on the Command Deck (no sidebar action). */
export const SUPPORT_MENU_PLATE = {
  index: 90,
  label: 'SUPPORT — GET A FREE RIG',
  sub: 'Support on Ko-fi, unlock the MASTODON rig free.',
  icon: '♥',
  weight: 0.95,
} as const;

/** Bite-red accent already used by the health crest's lost segments. */
export const SUPPORT_ACCENT = '#FF3B3B';

/** Opens the Ko-fi page in a new tab; the game keeps running. */
export function openSupportLink(): void {
  try {
    window.open(SUPPORT_CREATOR_URL, '_blank', 'noopener,noreferrer');
  } catch {
    /* popup blocked or no window — ignore, the game continues */
  }
}
