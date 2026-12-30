/** Written as the API stores it on the user. */
export type Theme = 'LIGHT' | 'DARK';

const STORAGE_KEY = 'nextway.theme';

export function isTheme(value: unknown): value is Theme {
  return value === 'LIGHT' || value === 'DARK';
}

/** Restyles the page. style.css holds the colors of each theme. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage may be blocked. The API still remembers the choice.
  }
}

/** The theme last used in this browser, so the page does not flash light before the user loads. */
export function readSavedTheme(): Theme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return isTheme(saved) ? saved : 'LIGHT';
  } catch {
    return 'LIGHT';
  }
}
