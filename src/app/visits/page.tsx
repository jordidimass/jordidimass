import type { Metadata } from "next";
import Link from "next/link";
import { cookies, headers } from "next/headers";
import { eventsEnv, readEvents } from "@/lib/visitStore";
import { duration, summarise } from "@/lib/visitSummary";
import { isPass, KEY_COOKIE } from "@/lib/visitKey";
import { enterKey } from "./actions";
import Days from "./Days";
import Mine from "./Mine";
import styles from "./visits.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Visits", robots: { index: false, follow: false } };

const PERIODS = [7, 30, 90];
const ROWS = 8;

type Search = { days?: string; wrong?: string };

export default async function VisitsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { days: asked, wrong } = await searchParams;
  const allowed = isPass((await cookies()).get(KEY_COOKIE)?.value);

  if (!allowed) {
    return (
      <div className="jd-page min-h-dvh">
        <h1 className="jd-display jd-page-title jd-focus">visits</h1>
        <form action={enterKey} className={styles.key}>
          <label htmlFor="key">key</label>
          <input id="key" name="key" type="password" autoComplete="current-password" required />
          <button type="submit">open</button>
          {wrong && <p role="alert">that is not the key</p>}
        </form>
      </div>
    );
  }

  const days = PERIODS.find((period) => String(period) === asked) ?? 30;
  const timeZone = (await headers()).get("x-vercel-ip-timezone") ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const read = await readEvents(days, eventsEnv());
  const summary = read && summarise(read.rows, days, timeZone);
  const when = new Intl.DateTimeFormat("en-US", { timeZone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

  return (
    <div className={`jd-page min-h-dvh ${styles.page}`}>
      <Mine />
      <h1 className="jd-display jd-page-title jd-focus">visits</h1>
      <nav className={styles.periods} aria-label="Period">
        {PERIODS.map((period) => (
          <Link key={period} href={`/visits?days=${period}`} prefetch={false} aria-current={period === days ? "page" : undefined}>
            {period} days
          </Link>
        ))}
      </nav>

      {!summary && <p className={styles.quiet}>the log could not be read. the events table may not exist yet.</p>}
      {summary && !summary.journeys.length && <p className={styles.quiet}>nobody yet. visits show up here a few seconds after they happen.</p>}
      {summary && summary.journeys.length > 0 && (
        <>
          <dl className={styles.figures}>
            {summary.figures.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          <Days days={summary.daily} />

          <div className={styles.lists}>
            {summary.lists.map(({ title, rows }) => (
              <section key={title}>
                <h2>{title}</h2>
                <ul>
                  {rows.slice(0, ROWS).map((row) => (
                    <li key={row.name} style={{ "--part": row.count / rows[0].count } as React.CSSProperties}>
                      <span>{row.name}</span>
                      {row.note && <i>{row.note}</i>}
                      <b>{row.count}</b>
                    </li>
                  ))}
                </ul>
                {rows.length > ROWS && <p className={styles.quiet}>and {rows.length - ROWS} more</p>}
              </section>
            ))}
          </div>

          <section className={styles.journeys}>
            <h2>latest visits, step by step</h2>
            <ol>
              {summary.journeys.map((journey) => (
                <li key={journey.id}>
                  <p>
                    <time dateTime={journey.at}>{when.format(new Date(journey.at)).toLowerCase()}</time>
                    <span>{[journey.device, journey.from, duration(journey.seconds)].filter(Boolean).join(", ")}</span>
                  </p>
                  <p>{journey.steps.join(" → ")}</p>
                </li>
              ))}
            </ol>
          </section>
          {read?.more && <p className={styles.quiet}>only the latest 20,000 events are counted here.</p>}
        </>
      )}
    </div>
  );
}
