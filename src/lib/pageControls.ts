const visible = (el: HTMLElement) => el.getClientRects().length > 0;

export function pressOnPage(label: string): boolean {
  const control = [...document.querySelectorAll<HTMLElement>(`[aria-label="${label}"]`)].find(visible);
  control?.click();
  return !!control;
}

export function readPage(limit = 6000): string {
  const main = document.querySelector("main");
  const text = (main?.innerText ?? "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return `page ${window.location.pathname}, titled "${document.title}"\n\n${text.slice(0, limit)}`;
}
