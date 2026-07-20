// The theme protocol in one place: pho-ui's tokens are `light-dark()` pairs
// that resolve against color-scheme, and `data-mode="dark"` on <html> opts the
// tree into dark. Everything that touches the protocol — the pre-paint init
// script and the toggle — imports these, so the key/values can't drift apart.

export const THEME_STORAGE_KEY = "pho-theme";

export type ThemeMode = "light" | "dark";

/** Read the stored choice and stamp <html> before first paint, so a dark-mode
    reload never flashes light. Must be inlined into <head> as a synchronous
    script — anything external runs after the first frame. */
export const THEME_INIT_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)})==="dark")document.documentElement.dataset.mode="dark"}catch(e){}`;

/** Flip the theme and persist the choice. Reads the DOM, not React state, so
    callers stay stateless. */
export function toggleTheme(): ThemeMode {
  const next: ThemeMode = document.documentElement.dataset.mode === "dark" ? "light" : "dark";
  document.documentElement.dataset.mode = next;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    /* best-effort — the flip still applies for this page's lifetime */
  }
  return next;
}
