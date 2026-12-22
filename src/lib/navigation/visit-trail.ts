/**
 * The store pages visited in this tab, most recent last. Used by the back button so it only
 * goes back to a page inside the store, and otherwise goes to the landing page.
 */
const TRAIL_KEY = "ogobest-visit-trail";
const MAX_TRAIL = 50;

function readTrail(): string[] {
  try {
    const raw = window.sessionStorage.getItem(TRAIL_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}

function writeTrail(trail: string[]) {
  try {
    window.sessionStorage.setItem(TRAIL_KEY, JSON.stringify(trail.slice(-MAX_TRAIL)));
  } catch {
    // Storage can be blocked. The back button then falls back to the landing page.
  }
}

/** Call on every page view. Going back to the previous page removes the current entry instead of adding one. */
export function recordPageView(pathname: string) {
  const trail = readTrail();
  if (trail[trail.length - 1] === pathname) return;
  if (trail.length > 1 && trail[trail.length - 2] === pathname) {
    writeTrail(trail.slice(0, -1));
    return;
  }
  writeTrail([...trail, pathname]);
}

/** True when this tab has an earlier store page to return to. */
export function canGoBackInStore(): boolean {
  return readTrail().length > 1;
}
