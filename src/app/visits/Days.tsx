"use client";

import { useState } from "react";
import type { Day } from "@/lib/visitSummary";
import styles from "./visits.module.css";

const named = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).toLowerCase();
const said = ({ day, count }: Day) => `${named(day)}, ${count} ${count === 1 ? "visit" : "visits"}`;

export default function Days({ days }: { days: Day[] }) {
  const [at, setAt] = useState<number | null>(null);
  const most = Math.max(1, ...days.map((d) => d.count));
  const busiest = days.findIndex((d) => d.count === most);
  const shown = at ?? busiest;

  return (
    <figure className={styles.chart}>
      <figcaption>
        <span>visits per day</span>
        <span aria-live="polite">{shown >= 0 ? `${at === null ? "most on " : ""}${said(days[shown])}` : ""}</span>
      </figcaption>
      <div className={styles.columns} onPointerLeave={() => setAt(null)}>
        {days.map((d, i) => (
          <button
            key={d.day}
            type="button"
            aria-label={said(d)}
            data-on={i === at || undefined}
            onPointerEnter={() => setAt(i)}
            onFocus={() => setAt(i)}
            onBlur={() => setAt(null)}
          >
            <i style={{ height: `${(d.count / most) * 100}%` }} />
          </button>
        ))}
      </div>
      <div className={styles.ends}>
        <span>{named(days[0].day)}</span>
        <span>{named(days[days.length - 1].day)}</span>
      </div>
    </figure>
  );
}
