"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { useMotionContext } from "@/components/MotionProvider";
import { useTheme } from "@/components/ThemeProvider";
import { useEdition } from "@/hooks/useEdition";
import type { LightField, Scene, Shape } from "./lightField";
import styles from "./light.module.css";

/** From this width the light sits beside the words; below it, above them. */
const BESIDE = 1024;
const NAV = 72;

type Props = {
  shape: Shape;
  /**
   * What the light makes room for. "copy" measures the [data-copy] block next to
   * it; "column" keeps the whole left column clear, for pages that scroll past.
   */
  clears: "copy" | "column";
  /** Lets a parent steer the light as the page scrolls. */
  fieldRef?: RefObject<LightField | null>;
};

/** Fills its positioned parent. Renders nothing in the legacy edition. */
export default function Light(props: Props) {
  return useEdition() === "spectral" ? <Lit {...props} /> : null;
}

function compose(root: HTMLElement, clears: Props["clears"]): Omit<Scene, "shape" | "focus" | "dark" | "moving"> {
  const width = root.offsetWidth;
  const height = root.offsetHeight;
  const copy = clears === "copy" ? root.parentElement?.querySelector<HTMLElement>("[data-copy]") : null;

  if (width >= BESIDE) {
    return {
      x: width * 0.715,
      y: height * 0.47,
      unit: Math.min(width * 0.62, height, 980),
      bodies: 1,
      clearing: copy
        ? { left: 0, top: copy.offsetTop, right: copy.offsetLeft + copy.offsetWidth, bottom: height }
        : { left: 0, top: 0, right: width * 0.46, bottom: height },
    };
  }
  const sky = copy ? copy.offsetTop : height * 0.5;
  return {
    x: width * 0.6,
    y: Math.max((NAV + sky) / 2, 130),
    unit: Math.min(Math.max(sky * 1.05, 260), 620),
    bodies: copy ? 0.9 : 0,
    clearing: { left: 0, top: sky, right: width, bottom: height },
  };
}

function Lit({ shape, clears, fieldRef }: Props) {
  const { theme } = useTheme();
  const { motionEnabled } = useMotionContext();
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stillRef = useRef<HTMLDivElement>(null);
  const field = useRef<LightField | null>(null);
  const latest = useRef({ dark: theme === "dark", moving: motionEnabled });
  const [state, setState] = useState<"waiting" | "live" | "still">("waiting");

  useEffect(() => {
    latest.current = { dark: theme === "dark", moving: motionEnabled };
    field.current?.set(latest.current);
  }, [theme, motionEnabled]);

  // The shader arrives after the page is readable, never before it.
  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    let cancelled = false;

    const place = () => {
      const pose = compose(root, clears);
      field.current?.set(pose);
      if (stillRef.current) stillRef.current.style.transform = `translate(${pose.x}px, ${pose.y}px)`;
    };
    const observer = new ResizeObserver(place);
    observer.observe(root);
    const copy = root.parentElement?.querySelector("[data-copy]");
    if (copy) observer.observe(copy);

    const start = async () => {
      const { createLightField } = await import("./lightField");
      if (cancelled) return;
      const created = await createLightField(
        canvas,
        { ...compose(root, clears), ...latest.current, shape, focus: 1 },
        () => setState("still"),
      );
      if (cancelled) {
        created?.dispose();
        return;
      }
      // Theme, motion or size may have changed while the shader compiled.
      created?.set({ ...compose(root, clears), ...latest.current });
      field.current = created;
      if (fieldRef) {
        fieldRef.current = created;
        window.dispatchEvent(new Event("scroll"));
      }
      setState(created ? "live" : "still");
    };
    // Not in every Safari we support.
    const canIdle = "requestIdleCallback" in window;
    const id = canIdle ? requestIdleCallback(start, { timeout: 1200 }) : setTimeout(start, 200);

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const onMove = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      field.current?.look({ x: event.clientX - box.left, y: event.clientY - box.top });
    };
    const onLeave = () => field.current?.look(null);
    if (fine) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }

    return () => {
      cancelled = true;
      if (canIdle) cancelIdleCallback(id as number);
      else clearTimeout(id);
      observer.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      field.current?.dispose();
      field.current = null;
      if (fieldRef) fieldRef.current = null;
    };
  }, [clears, shape, fieldRef]);

  return (
    <div ref={rootRef} className={styles.light} data-light={state} aria-hidden="true">
      <div ref={stillRef} className={styles.still} />
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}
