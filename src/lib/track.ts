export type EventProps = Record<string, string | number | boolean>;
export type SiteEvent = { name: string; path: string; props: EventProps; at: number };

export const MINE_KEY = "jd-mine";
const MOST_WAITING = 60;
const waiting: SiteEvent[] = [];
let listener: ((event: SiteEvent) => void) | null = null;

export function track(name: string, props: EventProps = {}) {
  if (typeof window === "undefined") return;
  const event = { name, path: window.location.pathname, props, at: Date.now() };
  if (listener) listener(event);
  else if (waiting.length < MOST_WAITING) waiting.push(event);
}

export function listen(next: (event: SiteEvent) => void) {
  listener = next;
  waiting.splice(0).forEach(next);
}

export function trackOut(href: string, from?: string) {
  const url = new URL(href);
  const to = `${url.host.replace(/^www\./, "")}${url.pathname.replace(/\/$/, "")}`.slice(0, 100);
  track("out", from ? { to, from } : { to });
}
