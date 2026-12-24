/**
 * Remembers on this device that a camper has seen that their Wrap is out, so
 * Home announces it once. One key per camper: phones may be shared.
 */
const seenKey = (camperId: string) => `lg26:wrap-seen:${camperId}`;

export function hasSeenWrap(camperId: string): boolean {
  try {
    return localStorage.getItem(seenKey(camperId)) !== null;
  } catch {
    // Storage is blocked: skip the announcement instead of repeating it.
    return true;
  }
}

export function markWrapSeen(camperId: string) {
  try {
    localStorage.setItem(seenKey(camperId), "1");
  } catch {
    // Storage is blocked or full: nothing to remember.
  }
}
