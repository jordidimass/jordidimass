import type { NextRequest } from "next/server";
import { checkRateLimit } from "@/lib/rateLimit";
import { saveEvents, type StoredEvent } from "@/lib/visitStore";
import type { EventProps } from "@/lib/track";

const NAMES = new Set([
  "visit", "page", "leave", "photo", "save", "project", "out", "song", "setting",
  "terminal", "player", "command", "ask", "missing", "suggestion",
]);
const MOST_EVENTS = 40;
const MOST_BYTES = 24_000;
const MOST_PROPS = 8;
const MOST_TEXT = 100;
const OLDEST_MS = 60 * 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ROBOT = /bot|crawl|spider|slurp|lighthouse|headless|preview|monitor|curl|wget|python/i;

const done = () => new Response(null, { status: 204 });
const refused = (status: number) => new Response(null, { status });

function cleanProps(value: unknown): EventProps {
  if (!value || typeof value !== "object") return {};
  const kept: EventProps = {};
  for (const [key, v] of Object.entries(value).slice(0, MOST_PROPS)) {
    if (!/^[a-z]{1,16}$/.test(key)) continue;
    if (typeof v === "string") kept[key] = v.slice(0, MOST_TEXT);
    else if (typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v))) kept[key] = v;
  }
  return kept;
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host")) return refused(403);
  if (ROBOT.test(request.headers.get("user-agent") ?? "bot")) return done();

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!checkRateLimit(`events:${ip}`)) return refused(429);

  const text = await request.text();
  if (text.length > MOST_BYTES) return refused(413);

  let body: { visit?: unknown; events?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return refused(400);
  }
  const visit = body?.visit;
  if (typeof visit !== "string" || !UUID.test(visit) || !Array.isArray(body.events)) return refused(400);

  const now = Date.now();
  const rows: StoredEvent[] = [];
  for (const event of body.events.slice(0, MOST_EVENTS)) {
    const { name, path, seq, ago, props } = (event ?? {}) as Record<string, unknown>;
    if (typeof name !== "string" || !NAMES.has(name)) continue;
    if (typeof path !== "string" || !/^\/[^\s?#]{0,159}$/.test(path)) continue;
    if (!Number.isInteger(seq) || (seq as number) < 0 || (seq as number) > 100_000) continue;
    const late = typeof ago === "number" && Number.isFinite(ago) ? Math.min(Math.max(ago, 0), OLDEST_MS) : 0;
    rows.push({ at: new Date(now - late).toISOString(), visit, seq: seq as number, name, path, props: cleanProps(props) });
  }
  if (rows.length && !(await saveEvents(rows).catch(() => false))) console.error("site events were not saved");
  return done();
}
