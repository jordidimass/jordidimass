import { TRACKS } from "@/config/music";
import { listen, MINE_KEY, track, trackOut, type SiteEvent } from "@/lib/track";

const VISIT_KEY = "jd-visit";
const VISIT_ENDS_MS = 30 * 60_000;
const SEND_EVERY_MS = 8_000;
const MOST_PER_SEND = 40;
const LOOKED_AT_MS = 800;
const PROJECT_READ_MS = 1_500;
const SKIP_MARGIN_S = 3;
const PHONE_WIDTH = 768;

type Visit = { id: string; seq: number; last: number };
type View = { path: string; since: number | null; seconds: number; depth: number; said: number };

const isPhoto = (path: string) => /^\/gallery\/[^/]+$/.test(path);
const isPrivate = (path: string) => path.startsWith("/visits");
const lastPart = (path: string) => decodeURIComponent(path.split("/").pop() ?? "");

function wantsPrivacy() {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.globalPrivacyControl === true || nav.doNotTrack === "1";
}

function ignored() {
  try {
    return navigator.webdriver || wantsPrivacy() || localStorage.getItem(MINE_KEY) !== null;
  } catch {
    return true;
  }
}

let visit: Visit;
let view: View | null = null;
let queue: (Omit<SiteEvent, "at"> & { seq: number; at: number })[] = [];
let photoTimer = 0;
let started = false;
let off = false;

function openVisit(): boolean {
  try {
    const saved = JSON.parse(sessionStorage.getItem(VISIT_KEY) ?? "null") as Visit | null;
    if (saved && Date.now() - saved.last < VISIT_ENDS_MS) {
      visit = saved;
      return false;
    }
  } catch {
  }
  visit = { id: crypto.randomUUID(), seq: 0, last: Date.now() };
  return true;
}

function record(event: SiteEvent) {
  if (off || isPrivate(event.path)) return;
  queue.push({ ...event, seq: visit.seq++ });
  visit.last = Date.now();
  try {
    sessionStorage.setItem(VISIT_KEY, JSON.stringify(visit));
  } catch {
  }
  if (queue.length >= MOST_PER_SEND) send();
}

function send() {
  if (!queue.length) return;
  const now = Date.now();
  const events = queue.splice(0, MOST_PER_SEND).map(({ at, ...event }) => ({ ...event, ago: Math.max(0, now - at) }));
  const body = new Blob([JSON.stringify({ visit: visit.id, events })], { type: "application/json" });
  if (!navigator.sendBeacon?.("/api/events", body)) {
    void fetch("/api/events", { method: "POST", body, keepalive: true }).catch(() => {});
  }
}

function measureDepth() {
  if (!view) return;
  const page = document.documentElement;
  const seen = Math.min(100, Math.round(((window.scrollY + window.innerHeight) / page.scrollHeight) * 100));
  view.depth = Math.max(view.depth, seen);
}

function pauseView() {
  if (!view || view.since === null) return;
  view.seconds += (Date.now() - view.since) / 1000;
  view.since = null;
  const seconds = Math.round(view.seconds);
  if (seconds === view.said) return;
  view.said = seconds;
  record({ name: "leave", path: view.path, props: { seconds, depth: view.depth }, at: Date.now() });
}

export function enter(path: string) {
  if (off) return;
  window.clearTimeout(photoTimer);
  if (isPhoto(path)) {
    photoTimer = window.setTimeout(() => track("photo", { photo: lastPart(path) }), LOOKED_AT_MS);
  }
  const inGallery = view && (view.path === "/gallery" || isPhoto(view.path));
  if (view && (view.path === path || (inGallery && isPhoto(path)))) return;
  pauseView();
  if (isPrivate(path)) {
    view = null;
    return;
  }
  view = { path, since: document.hidden ? null : Date.now(), seconds: 0, depth: 0, said: 0 };
  record({ name: "page", path, props: {}, at: Date.now() });
  window.requestAnimationFrame(measureDepth);
}

function arrival() {
  const { theme, edition, motion } = document.documentElement.dataset;
  const from = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : "";
  const here = window.location.hostname.replace(/^www\./, "");
  const campaign = new URLSearchParams(window.location.search).get("utm_source") ?? "";
  return {
    from: campaign.slice(0, 40) || (from && from !== here ? from : "direct"),
    device: window.innerWidth <= PHONE_WIDTH ? "phone" : "desktop",
    theme: theme ?? "dark",
    edition: edition ?? "spectral",
    animations: motion !== "off",
  };
}

function followClicks() {
  document.addEventListener("click", (event) => {
    const target = event.target as Element | null;
    if (target?.closest?.('[aria-label^="download"]') && isPhoto(window.location.pathname)) {
      track("save", { photo: lastPart(window.location.pathname) });
      return;
    }
    const link = target?.closest?.<HTMLAnchorElement>("a[href]");
    if (!link) return;
    if (link.protocol === "mailto:") track("out", { to: "email" });
    else if (/^https?:$/.test(link.protocol) && link.host !== window.location.host) trackOut(link.href, link.closest("details[id]")?.id);
  }, { capture: true });
}

function followProjects() {
  document.addEventListener("toggle", (event) => {
    const row = event.target;
    if (!(row instanceof HTMLDetailsElement) || row.name !== "craft" || !row.open) return;
    window.setTimeout(() => {
      if (row.open && row.isConnected) track("project", { project: row.id });
    }, PROJECT_READ_MS);
  }, { capture: true });
}

function followMusic() {
  let song = "";
  let heard = 0;
  let length = 0;
  const titleOf = (audio: HTMLAudioElement) =>
    Object.values(TRACKS).find((t) => t.src === audio.getAttribute("src"))?.title ?? "";
  const finish = (how: "finished" | "skipped") => {
    if (song) track("song", { song, did: how, seconds: Math.round(heard) });
    song = "";
    heard = 0;
  };
  const begin = (audio: HTMLAudioElement) => {
    const title = titleOf(audio);
    if (!title || title === song) return;
    song = title;
    track("song", { song, did: "played" });
  };
  const on = (name: string, run: (audio: HTMLAudioElement) => void) =>
    document.addEventListener(name, (e) => { if (e.target instanceof HTMLAudioElement) run(e.target); }, { capture: true });
  on("play", begin);
  on("timeupdate", (audio) => {
    if (titleOf(audio) !== song || !audio.currentTime) return;
    heard = audio.currentTime;
    length = audio.duration || 0;
  });
  on("ended", () => finish("finished"));
  on("emptied", () => finish(length && heard > length - SKIP_MARGIN_S ? "finished" : "skipped"));
  const already = document.querySelector("audio");
  if (already && !already.paused) begin(already);
}

function followSettings() {
  const root = document.documentElement;
  const read = () => ({
    theme: root.dataset.theme ?? "dark",
    animations: root.dataset.motion === "off" ? "off" : "on",
    edition: root.dataset.edition ?? "spectral",
  });
  let before = read();
  new MutationObserver(() => {
    const after = read();
    for (const key of ["theme", "animations", "edition"] as const) {
      if (after[key] !== before[key]) track("setting", { setting: key, to: after[key] });
    }
    before = after;
  }).observe(root, { attributes: true, attributeFilter: ["data-theme", "data-motion", "data-edition"] });
}

export function start(path: string) {
  if (started) return;
  started = true;
  off = ignored();
  if (off) {
    listen(() => {});
    return;
  }
  if (openVisit() && !isPrivate(path)) record({ name: "visit", path, props: arrival(), at: Date.now() });
  enter(path);
  listen(record);
  followClicks();
  followProjects();
  followMusic();
  followSettings();
  window.addEventListener("scroll", measureDepth, { passive: true });
  const leave = () => {
    measureDepth();
    pauseView();
    send();
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) leave();
    else if (view) view.since = Date.now();
  });
  window.addEventListener("pagehide", leave);
  window.setInterval(send, SEND_EVERY_MS);
}
