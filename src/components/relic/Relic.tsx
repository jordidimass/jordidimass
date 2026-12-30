"use client";

import { useEffect, useRef, useState } from "react";
import { useMotionContext } from "@/components/MotionProvider";
import { useTheme } from "@/components/ThemeProvider";
import { useEdition } from "@/hooks/useEdition";
import type { RelicField } from "./relicField";
import styles from "./relic.module.css";

/** The object beside a call to action. Its link, the closest <a>, clears the frost. */
export default function Relic({ seed }: { seed: number }) {
  const spectral = useEdition() === "spectral";
  const { theme } = useTheme();
  const { motionEnabled } = useMotionContext();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const field = useRef<RelicField | null>(null);
  const latest = useRef({ dark: theme === "dark", moving: motionEnabled, clear: false });
  const [state, setState] = useState<"waiting" | "live" | "still">("waiting");

  useEffect(() => {
    latest.current = { ...latest.current, dark: theme === "dark", moving: motionEnabled };
    field.current?.set(latest.current);
  }, [theme, motionEnabled]);

  // Like the light, it arrives after the page is readable.
  useEffect(() => {
    const canvas = canvasRef.current;
    const link = canvas?.closest("a");
    if (!spectral || !canvas || !link) return;
    let cancelled = false;

    const start = async () => {
      const { createRelicField } = await import("./relicField");
      if (cancelled) return;
      const created = await createRelicField(canvas, latest.current, seed, () => setState("still"));
      if (cancelled) {
        created?.dispose();
        return;
      }
      created?.set(latest.current);
      field.current = created;
      setState(created ? "live" : "still");
    };
    const canIdle = "requestIdleCallback" in window;
    const id = canIdle ? requestIdleCallback(start, { timeout: 1600 }) : setTimeout(start, 300);

    const onMove = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const reach = window.innerWidth / 3;
      const clamp = (n: number) => Math.max(-1.2, Math.min(1.2, n));
      field.current?.light(
        clamp((event.clientX - box.left - box.width / 2) / reach),
        clamp((box.top + box.height / 2 - event.clientY) / reach),
      );
    };
    const melt = (clear: boolean) => () => {
      latest.current.clear = clear;
      field.current?.set({ clear });
    };
    const on = melt(true);
    const off = melt(false);
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      window.addEventListener("pointermove", onMove, { passive: true });
      link.addEventListener("pointerenter", on);
      link.addEventListener("pointerleave", off);
    }
    link.addEventListener("focus", on);
    link.addEventListener("blur", off);

    return () => {
      cancelled = true;
      if (canIdle) cancelIdleCallback(id as number);
      else clearTimeout(id);
      window.removeEventListener("pointermove", onMove);
      link.removeEventListener("pointerenter", on);
      link.removeEventListener("pointerleave", off);
      link.removeEventListener("focus", on);
      link.removeEventListener("blur", off);
      field.current?.dispose();
      field.current = null;
    };
  }, [spectral, seed]);

  return (
    <span className={styles.object} data-relic={state} aria-hidden="true">
      <canvas ref={canvasRef} />
      <i />
      <i />
      <i />
    </span>
  );
}
