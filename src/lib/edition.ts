/**
 * Which edition of the site is on display. "spectral" is the site; "legacy" is
 * the one it replaced, galaxy and all, reachable from the terminal.
 *
 * The truth lives in <html data-edition>, set before first paint by the inline
 * script in layout.tsx, so CSS and React never disagree about it.
 */
export type Edition = "spectral" | "legacy";

export const EDITION_KEY = "jd-edition";

const listeners = new Set<() => void>();

export function currentEdition(): Edition {
  if (typeof document === "undefined") return "spectral";
  return document.documentElement.dataset.edition === "legacy" ? "legacy" : "spectral";
}

export function setEdition(edition: Edition) {
  if (edition === "legacy") document.documentElement.dataset.edition = "legacy";
  else delete document.documentElement.dataset.edition;
  try {
    if (edition === "legacy") localStorage.setItem(EDITION_KEY, edition);
    else localStorage.removeItem(EDITION_KEY);
  } catch {
    // Private mode: the edition still changes, it just isn't remembered.
  }
  listeners.forEach((notify) => notify());
}

export function subscribeEdition(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}
