"use client";

import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { currentEdition } from "@/lib/edition";
import styles from "./craft.module.css";

/** A row opens once the pointer has settled on it this long. */
const REST_MS = 90;

/**
 * Around the list. On a wide screen an open row fills the first column, so
 * pointing at a row is enough to open it; the last one stays until another is
 * pointed at. Everywhere else the rows open in place, on a tap.
 */
export default function CraftIndex({ children }: { children: ReactNode }) {
  const timer = useRef(0);
  const last = useRef<{ x: number; row: HTMLDetailsElement | null }>({ x: 0, row: null });

  // A link to /craft#project arrives with that project open.
  useEffect(() => {
    const open = () => {
      const row = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (row instanceof HTMLDetailsElement) row.open = true;
    };
    open();
    window.addEventListener("hashchange", open);
    return () => {
      window.removeEventListener("hashchange", open);
      window.clearTimeout(timer.current);
    };
  }, []);

  // The page holds still on a wide screen, so the wheel moves the names from anywhere on it.
  const index = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      const list = index.current?.firstElementChild;
      if (!list || event.ctrlKey || list.contains(event.target as Node)) return;
      const page = document.documentElement;
      if (page.scrollHeight > window.innerHeight + 1) return;
      if (!(event.target as Element).closest?.("main")) return;
      list.scrollTop += event.deltaY;
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => window.removeEventListener("wheel", onWheel);
  }, []);

  const rowAt = (target: EventTarget) => {
    const row = (target as Element).closest("summary")?.parentElement;
    const twoColumns = window.matchMedia("(min-width: 1024px)").matches && currentEdition() !== "legacy";
    return twoColumns && row instanceof HTMLDetailsElement ? row : null;
  };

  const point = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    const row = rowAt(event.target);
    // Heading left is heading for the open row's links, across whatever is between.
    const leaving = event.clientX < last.current.x;
    const same = row === last.current.row;
    last.current = { x: event.clientX, row };
    if (same && !leaving) return;
    window.clearTimeout(timer.current);
    if (!row || row.open) return;
    const picture = row.querySelector("img");
    if (picture) picture.loading = "eager";
    timer.current = window.setTimeout(() => { row.open = true; }, REST_MS);
  };

  return (
    <div
      ref={index}
      className={styles.index}
      onPointerMove={point}
      onPointerLeave={() => {
        window.clearTimeout(timer.current);
        last.current.row = null;
      }}
      onClick={(event) => {
        // Pointing already opened it; a click with the mouse must not close it.
        if (event.detail > 0 && rowAt(event.target)?.open) event.preventDefault();
      }}
    >
      {children}
    </div>
  );
}
