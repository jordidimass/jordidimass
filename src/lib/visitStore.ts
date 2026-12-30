import type { EventProps } from "@/lib/track";

export type StoredEvent = {
  at: string;
  visit: string;
  seq: number;
  name: string;
  path: string;
  props: EventProps;
};

const PAGE = 1000;
const MOST_PAGES = 20;

export const eventsEnv = () => (process.env.VERCEL_ENV === "production" ? "live" : "local");

function table(query = "") {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return {
    url: `${url}/rest/v1/site_events${query}`,
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  };
}

export async function saveEvents(rows: StoredEvent[]): Promise<boolean> {
  const to = table("?on_conflict=visit,seq");
  if (!to) return false;
  const env = eventsEnv();
  const res = await fetch(to.url, {
    method: "POST",
    headers: { ...to.headers, Prefer: "return=minimal,resolution=ignore-duplicates" },
    body: JSON.stringify(rows.map((row) => ({ ...row, env }))),
    cache: "no-store",
  });
  return res.ok;
}

export async function readEvents(days: number, env: "live" | "local"): Promise<{ rows: StoredEvent[]; more: boolean } | null> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const rows: StoredEvent[] = [];
  for (let page = 0; page < MOST_PAGES; page++) {
    const from = table(`?select=at,visit,seq,name,path,props&env=eq.${env}&at=gte.${since}&order=at.desc,id.desc&limit=${PAGE}&offset=${page * PAGE}`);
    if (!from) return null;
    const res = await fetch(from.url, { headers: from.headers, cache: "no-store" });
    if (!res.ok) return null;
    const batch = (await res.json()) as StoredEvent[];
    rows.push(...batch);
    if (batch.length < PAGE) return { rows: rows.reverse(), more: false };
  }
  return { rows: rows.reverse(), more: true };
}
