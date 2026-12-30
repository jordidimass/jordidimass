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
  }
  listeners.forEach((notify) => notify());
}

export function subscribeEdition(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}
