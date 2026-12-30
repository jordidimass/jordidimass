"use client";

import { useEffect, useRef } from "react";
import Light from "@/components/light/Light";
import type { LightField, Shape } from "@/components/light/lightField";
import styles from "./craft.module.css";

/**
 * One light for the whole page. It loses focus as a project leaves, takes the
 * next one's form while it is still a blur, and resolves as that one settles.
 */
export default function CraftLight() {
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<LightField | null>(null);

  useEffect(() => {
    const plates = [...(root.current?.parentElement?.querySelectorAll<HTMLElement>("[data-shape]") ?? [])];
    let queued = 0;

    const read = () => {
      queued = 0;
      const middle = window.innerHeight / 2;
      let nearest = plates[0];
      let offset = Infinity;
      for (const plate of plates) {
        const box = plate.getBoundingClientRect();
        const away = Math.abs(box.top + box.height / 2 - middle) / box.height;
        if (away < offset) {
          offset = away;
          nearest = plate;
        }
      }
      if (!nearest) return;
      field.current?.set({
        shape: nearest.dataset.shape as Shape,
        focus: 1 - Math.min(Math.max((offset - 0.1) / 0.34, 0), 1),
      });
    };
    const onScroll = () => {
      queued ||= requestAnimationFrame(read);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(queued);
    };
  }, []);

  return (
    <div ref={root} className={styles.stage}>
      <Light shape="star" clears="column" fieldRef={field} />
    </div>
  );
}
