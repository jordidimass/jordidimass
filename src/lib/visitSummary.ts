import { PROJECTS } from "@/config/craft";
import type { StoredEvent } from "@/lib/visitStore";

export type Count = { name: string; count: number; note?: string };
export type Journey = { id: string; at: string; device: string; from: string; seconds: number; steps: string[] };
export type Day = { day: string; count: number };

type View = { path: string; seconds: number; depth: number };
type Visit = { id: string; events: StoredEvent[]; views: View[]; arrival?: StoredEvent };

const text = (value: unknown) => (value === undefined ? "" : String(value));
const words = (slug: string) => slug.replace(/-/g, " ");
const commandName = ({ props }: StoredEvent) =>
  [text(props.command), props.with === "other" ? "" : text(props.with)].filter(Boolean).join(" ");
const projectName = (slug: string) => PROJECTS.find((p) => p.slug === slug)?.name ?? words(slug);

export function pageName(path: string): string {
  if (path === "/") return "home";
  const [, section, slug] = path.split("/");
  if (slug) return words(slug);
  return section;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function duration(seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  return s < 3600 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

function toVisits(rows: StoredEvent[]): Visit[] {
  const visits = new Map<string, Visit>();
  for (const event of rows) {
    const visit = visits.get(event.visit) ?? { id: event.visit, events: [], views: [] };
    visit.events.push(event);
    visits.set(event.visit, visit);
  }
  for (const visit of visits.values()) {
    visit.events.sort((a, b) => a.seq - b.seq);
    for (const event of visit.events) {
      if (event.name === "visit") visit.arrival = event;
      if (event.name === "page") visit.views.push({ path: event.path, seconds: 0, depth: 0 });
      const view = visit.views.at(-1);
      if (event.name === "leave" && view?.path === event.path) {
        view.seconds = Math.max(view.seconds, Number(event.props.seconds) || 0);
        view.depth = Math.max(view.depth, Number(event.props.depth) || 0);
      }
    }
  }
  return [...visits.values()].filter((visit) => visit.views.length);
}

function stepOf(event: StoredEvent): string | null {
  const { props } = event;
  switch (event.name) {
    case "page": return pageName(event.path);
    case "photo": return `photo ${words(text(props.photo))}`;
    case "save": return `saved ${words(text(props.photo))}`;
    case "project": return projectName(text(props.project));
    case "out": return `left to ${text(props.to)}`;
    case "song": return props.did === "played" ? `played ${text(props.song)}` : null;
    case "command": return `ran ${commandName(event)}`;
    case "ask": return "asked something";
    case "missing": return `wanted ${text(props.topic)}`;
    case "setting": return props.setting === "edition"
      ? (props.to === "legacy" ? "found the old version" : "came back from the old version")
      : `${text(props.setting)} ${text(props.to)}`;
    default: return null;
  }
}

function tally<T>(items: T[], name: (item: T) => string | undefined): Count[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = name(item);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].map(([key, count]) => ({ name: key, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

export function summarise(rows: StoredEvent[], days: number, timeZone: string) {
  const visits = toVisits(rows);
  const events = visits.flatMap((visit) => visit.events);
  const named = (name: string) => events.filter((event) => event.name === name);
  const views = visits.flatMap((visit) => visit.views);
  const secondsOf = (visit: Visit) => visit.views.reduce((sum, view) => sum + view.seconds, 0);
  const using = (name: string) => visits.filter((visit) => visit.events.some((event) => event.name === name)).length;

  const dayOf = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const perDay = new Map(tally(visits, (visit) => dayOf.format(new Date(visit.events[0].at))).map((c) => [c.name, c.count]));
  const daily: Day[] = Array.from({ length: days }, (_, i) => {
    const day = dayOf.format(new Date(Date.now() - (days - 1 - i) * 86_400_000));
    return { day, count: perDay.get(day) ?? 0 };
  });

  const pages = tally(views, (view) => pageName(view.path)).map((page) => ({
    ...page,
    note: duration(median(views.filter((view) => pageName(view.path) === page.name && view.seconds).map((view) => view.seconds))),
  }));
  const posts = tally(views.filter((view) => view.path.startsWith("/posts/")), (view) => pageName(view.path)).map((post) => ({
    ...post,
    note: `read to ${Math.round(median(views.filter((view) => pageName(view.path) === post.name).map((view) => view.depth)))}%`,
  }));
  const paths = tally(
    visits.map((visit) => visit.views.map((view) => pageName(view.path)).filter((name, i, all) => name !== all[i - 1])).filter((path) => path.length > 1),
    (path) => path.slice(0, 4).join(" → "),
  );
  const songs = tally(named("song").filter((e) => e.props.did === "played"), (e) => text(e.props.song)).map((song) => {
    const of = (did: string) => named("song").filter((e) => e.props.song === song.name && e.props.did === did).length;
    return { ...song, note: [of("finished") && `${of("finished")} finished`, of("skipped") && `${of("skipped")} skipped`].filter(Boolean).join(", ") };
  });
  const photos = tally(named("photo"), (e) => words(text(e.props.photo))).map((photo) => {
    const saves = named("save").filter((e) => words(text(e.props.photo)) === photo.name).length;
    return { ...photo, note: saves ? `${saves} saved` : "" };
  });

  const lists: { title: string; rows: Count[] }[] = [
    { title: "pages", rows: pages },
    { title: "paths", rows: paths },
    { title: "last page before leaving", rows: tally(visits, (visit) => pageName(visit.views.at(-1)!.path)) },
    { title: "came from", rows: tally(visits, (visit) => text(visit.arrival?.props.from) || undefined) },
    { title: "projects opened", rows: tally(named("project"), (e) => projectName(text(e.props.project))) },
    { title: "links followed", rows: tally(named("out"), (e) => text(e.props.to)) },
    { title: "photos", rows: photos },
    { title: "posts", rows: posts },
    { title: "music", rows: songs },
    { title: "commands", rows: tally(named("command"), commandName) },
    { title: "suggestions taken", rows: tally(named("suggestion"), (e) => text(e.props.picked)) },
    { title: "asked for, not possible yet", rows: tally(named("missing"), (e) => text(e.props.topic)) },
    { title: "settings", rows: tally(named("setting"), (e) => `${text(e.props.setting)} ${text(e.props.to)}`) },
  ];

  const journeys: Journey[] = [...visits]
    .sort((a, b) => b.events[0].at.localeCompare(a.events[0].at))
    .slice(0, 20)
    .map((visit) => ({
      id: visit.id,
      at: visit.events[0].at,
      device: text(visit.arrival?.props.device),
      from: text(visit.arrival?.props.from),
      seconds: secondsOf(visit),
      steps: visit.events.map(stepOf).filter((step, i, all): step is string => !!step && step !== all[i - 1]),
    }));

  return {
    figures: [
      { label: "visits", value: String(visits.length) },
      { label: "typical stay", value: duration(median(visits.map(secondsOf))) },
      { label: "pages per visit", value: visits.length ? (views.length / visits.length).toFixed(1) : "0" },
      { label: "on a phone", value: `${share(visits.filter((v) => v.arrival?.props.device === "phone").length, visits.length)}%` },
      { label: "played music", value: `${share(using("song"), visits.length)}%` },
      { label: "opened the terminal", value: `${share(using("terminal"), visits.length)}%` },
      { label: "asked something", value: `${share(using("ask"), visits.length)}%` },
    ],
    daily,
    lists: lists.filter((list) => list.rows.length),
    journeys,
  };
}
