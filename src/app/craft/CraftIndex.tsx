"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useMotionContext } from "@/components/MotionProvider";
import styles from "./craft.module.css";

/** How far the picture trails the pointer, in ms. Long on purpose. */
const TRAIL_MS = 260;
const GAP = 40;
const MARGIN = 24;

/**
 * Around the list: pointing at a closed row brings its landing page into
 * focus beside the pointer. Open rows carry their own picture, so nothing here
 * is needed on touch or from the keyboard.
 */
export default function CraftIndex({ children }: { children: ReactNode }) {
  const { motionEnabled } = useMotionContext();
  const frame = useRef<HTMLDivElement>(null);
  const place = useRef({ x: 0, y: 0, toX: 0, toY: 0, raf: 0, last: 0 });
  const [seen, setSeen] = useState<string[]>([]);
  const [ready, setReady] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);

  // A link to /craft#project arrives with that project open.
  useEffect(() => {
    const open = () => {
      const row = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (row instanceof HTMLDetailsElement) row.open = true;
    };
    open();
    window.addEventListener("hashchange", open);
    const at = place.current;
    return () => {
      window.removeEventListener("hashchange", open);
      cancelAnimationFrame(at.raf);
    };
  }, []);

  const step = (now: number) => {
    const at = place.current;
    const pull = 1 - Math.exp(-Math.min(now - at.last, 50) / TRAIL_MS);
    at.last = now;
    at.x += (at.toX - at.x) * pull;
    at.y += (at.toY - at.y) * pull;
    const settled = Math.abs(at.toX - at.x) + Math.abs(at.toY - at.y) < 0.3;
    if (frame.current) frame.current.style.transform = `translate3d(${at.x}px, ${at.y}px, 0)`;
    at.raf = settled ? 0 : requestAnimationFrame(step);
  };

  const follow = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || !frame.current) return;
    const row = (event.target as HTMLElement).closest<HTMLDetailsElement>("details[data-landing]");
    const src = row && !row.open ? (row.dataset.landing ?? null) : null;

    const { offsetWidth: width, offsetHeight: height } = frame.current;
    const at = place.current;
    // Never over the name being pointed at.
    const name = row?.querySelector("h2")?.getBoundingClientRect().right ?? 0;
    const beside = Math.max(event.clientX, name) + GAP;
    at.toX = Math.max(MARGIN, Math.min(beside, window.innerWidth - width - MARGIN));
    at.toY = Math.max(MARGIN, Math.min(event.clientY - height / 2, window.innerHeight - height - MARGIN));
    if ((src && !active) || !motionEnabled) {
      at.x = at.toX;
      at.y = at.toY;
      frame.current.style.transform = `translate3d(${at.x}px, ${at.y}px, 0)`;
    } else if (!at.raf) {
      at.last = performance.now();
      at.raf = requestAnimationFrame(step);
    }

    if (src !== active) setActive(src);
    if (src && !seen.includes(src)) setSeen((all) => [...all, src]);
  };

  return (
    <>
      <div onPointerMove={follow} onPointerLeave={() => setActive(null)} onClick={() => setActive(null)}>
        {children}
      </div>
      <div ref={frame} className={styles.preview} aria-hidden="true">
        {seen.map((src) => (
          // eslint-disable-next-line @next/next/no-img-element -- already sized
          <img
            key={src}
            src={src}
            alt=""
            width={960}
            height={540}
            data-on={src === active && ready.includes(src) ? "" : undefined}
            onLoad={() => setReady((all) => (all.includes(src) ? all : [...all, src]))}
          />
        ))}
      </div>
    </>
  );
}
