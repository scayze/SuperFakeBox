/** Small persistent settings. Storage can be blocked, in which case they last until the page closes. */
export function load(key: string): string | null {
  try {
    return localStorage.getItem(`superfakebox.${key}`);
  } catch {
    return null;
  }
}

export function save(key: string, value: string): void {
  try {
    localStorage.setItem(`superfakebox.${key}`, value);
  } catch {
    // Nothing to do, the game works without it.
  }
}
