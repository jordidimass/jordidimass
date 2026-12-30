"use client";

import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { currentEdition } from "@/lib/edition";
import styles from "./craft.module.css";

const REST_MS = 90;

export default function CraftIndex({ children }: { children: ReactNode }) {
  const timer = useRef(0);
  const last = useRef<{ x: number; row: HTMLDetailsElement | null }>({ x: 0, row: null });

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
        if (event.detail > 0 && rowAt(event.target)?.open) event.preventDefault();
      }}
    >
      {children}
    </div>
  );
}
