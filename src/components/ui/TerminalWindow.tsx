"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion, type Variants } from "motion/react";
import { EASE_OUT } from "@/lib/motion";
import styles from "./terminal.module.css";

export type TerminalBox = { x: number; y: number; w: number; h: number; free?: boolean };
export const TERMINAL_BOX: TerminalBox = { x: 0, y: 0, w: 640, h: 430 };

const MIN_W = 340;
const MIN_H = 220;
const GAP = 8;
const EDGES = ["n", "e", "s", "w", "ne", "se", "sw", "nw"] as const;
type Edge = (typeof EDGES)[number];

export type TerminalBlock = {
  id: number;
  input: string;
  question: boolean;
  output: React.ReactNode;
};

type Props = {
  blocks: TerminalBlock[];
  path: string;
  asking: boolean;
  onAsking: (next: boolean) => void;
  value: string;
  onChange: (value: string) => void;
  onKey: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  ghost: string;
  hint: React.ReactNode;
  picked: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  busy: boolean;
  onStop: () => void;
  onHide: () => void;
  box: TerminalBox;
  onBox: (box: TerminalBox) => void;
  still: boolean;
  motionEnabled: boolean;
};

const variants: Variants = {
  away: { opacity: 0, transform: "translateY(10px)", filter: "blur(12px)" },
  shown: (still: boolean) => ({ opacity: 1, transform: "translateY(0px)", filter: "blur(0px)", transition: { duration: still ? 0 : 0.32, ease: EASE_OUT } }),
  gone: (still: boolean) => ({ opacity: 0, transform: "translateY(6px)", filter: "blur(8px)", transition: { duration: still ? 0 : 0.18, ease: EASE_OUT } }),
};
const faded: Variants = {
  away: { opacity: 0 },
  shown: (still: boolean) => ({ opacity: 1, transition: { duration: still ? 0 : 0.2 } }),
  gone: (still: boolean) => ({ opacity: 0, transition: { duration: still ? 0 : 0.12 } }),
};

function Prompt({ asking, value, onChange, onKey, ghost, inputRef, picked }: Pick<Props, "asking" | "value" | "onChange" | "onKey" | "ghost" | "inputRef" | "picked">) {
  const [caret, setCaret] = useState(value.length);
  const [scroll, setScroll] = useState(0);
  const read = () => {
    const el = inputRef.current;
    if (!el) return;
    setCaret(el.selectionStart ?? el.value.length);
    setScroll(el.scrollLeft);
  };
  useLayoutEffect(read, [value, inputRef]);
  useEffect(() => inputRef.current?.focus({ preventScroll: true }), [asking, inputRef]);
  return (
    <label className={styles.prompt}>
      <span className={styles.mark} aria-hidden="true">{asking ? "λ" : "❯"}</span>
      <span className={styles.field}>
        <span className={styles.under} aria-hidden="true" style={{ transform: `translateX(${-scroll}px)` }}>
          <span className={styles.typed}>{value.slice(0, caret)}</span>
          <span key={`${value}${caret}`} className={styles.caret} />
          {caret >= value.length ? ghost : ""}
        </span>
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKey}
          onSelect={read}
          onScroll={read}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-activedescendant={picked ? "jd-pick" : undefined}
          aria-label={asking ? "Ask input" : "Terminal input"}
        />
      </span>
    </label>
  );
}

const frame = (box: TerminalBox) => ({
  translate: `${box.x}px ${box.y}px`,
  width: `${box.w}px`,
  height: `${box.h}px`,
  maxWidth: box.free ? "none" : "",
  maxHeight: box.free ? "none" : "",
});

export default function TerminalWindow({
  blocks, path, asking, onAsking, value, onChange, onKey, ghost, hint, inputRef,
  busy, onStop, onHide, box, onBox, still, motionEnabled, picked,
}: Props) {
  const calm = useReducedMotion();
  const place = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const grab = useRef<{ x: number; y: number; from: TerminalBox; to: TerminalBox; rect: DOMRect; edge: Edge | null } | null>(null);
  const newest = blocks[blocks.length - 1]?.id;

  useLayoutEffect(() => { pinned.current = true; }, [newest]);
  useLayoutEffect(() => {
    const el = log.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [blocks]);
  useEffect(() => {
    const el = log.current;
    if (!el) return;
    const keep = new ResizeObserver(() => { if (pinned.current) el.scrollTop = el.scrollHeight; });
    keep.observe(el);
    return () => keep.disconnect();
  }, []);

  const tips = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (picked) document.getElementById("jd-pick")?.scrollIntoView({ block: "nearest" });
  }, [picked, busy]);
  useEffect(() => {
    const line = tips.current;
    const on = line?.querySelector<HTMLElement>("[data-on]");
    if (line) line.scrollLeft = on ? on.offsetLeft - line.offsetLeft - line.clientWidth / 2 + on.offsetWidth / 2 : 0;
  }, [hint]);

  useEffect(() => {
    const home = () => onBox({ ...box, x: 0, y: 0, free: false });
    window.addEventListener("resize", home);
    return () => window.removeEventListener("resize", home);
  }, [box, onBox]);

  const hold = (edge: Edge | null) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      const rect = place.current?.getBoundingClientRect();
      if (!rect || e.button !== 0 || (e.target as Element).closest("button")) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      const from = { ...box, w: rect.width, h: rect.height };
      grab.current = { x: e.clientX, y: e.clientY, from, to: from, rect, edge };
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const g = grab.current;
      const el = place.current;
      if (!g || !el) return;
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      const { rect } = g;
      let { left, right, top, bottom } = rect;
      if (g.edge) {
        const within = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
        if (g.edge.includes("w")) left = within(left + dx, Math.min(GAP, left), right - MIN_W);
        if (g.edge.includes("e")) right = within(right + dx, left + MIN_W, Math.max(window.innerWidth - GAP, right));
        if (g.edge.includes("n")) top = within(top + dy, Math.min(GAP, top), bottom - MIN_H);
        if (g.edge.includes("s")) bottom = within(bottom + dy, top + MIN_H, Math.max(window.innerHeight - GAP, bottom));
      } else {
        left = Math.min(Math.max(left + dx, 120 - rect.width), window.innerWidth - 120);
        top = Math.min(Math.max(top + dy, 0), window.innerHeight - 44);
        right = left + rect.width;
        bottom = top + rect.height;
      }
      g.to = {
        x: g.from.x + right - rect.right,
        y: g.from.y + bottom - rect.bottom,
        w: right - left,
        h: bottom - top,
        free: true,
      };
      Object.assign(el.style, frame(g.to));
    },
    onPointerUp: () => {
      if (grab.current) onBox(grab.current.to);
      grab.current = null;
    },
    onPointerCancel: () => {
      if (place.current) Object.assign(place.current.style, frame(box));
      grab.current = null;
    },
  });

  const focus = () => {
    if (!window.getSelection()?.toString()) inputRef.current?.focus({ preventScroll: true });
  };

  return (
    <div ref={place} className={styles.place} style={frame(box)}>
      <motion.section
        className={styles.window}
        data-jd-terminal=""
        aria-label="Terminal"
        custom={still}
        variants={!motionEnabled || calm ? faded : variants}
        initial="away"
        animate="shown"
        exit="gone"
      >
        <header className={styles.bar} {...hold(null)}>
          <button type="button" className={styles.word} aria-pressed={!asking} onClick={() => onAsking(false)}>terminal</button>
          <button type="button" className={styles.word} aria-pressed={asking} onClick={() => onAsking(true)}>ask</button>
          <button type="button" className={`${styles.word} ${styles.end}`} onClick={onHide}>hide</button>
        </header>
        <div
          ref={log}
          className={styles.log}
          role="log"
          aria-label="Output"
          onClick={focus}
          onScroll={() => {
            const el = log.current;
            if (el) pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
          }}
        >
          <div className={styles.stack}>
            {blocks.map((block) => (
              <article key={block.id} className={styles.block}>
                <button
                  type="button"
                  className={styles.command}
                  aria-label={`Bring back ${block.input}`}
                  onClick={() => { if (!window.getSelection()?.toString()) onChange(block.input); }}
                >
                  <span className={styles.mark} aria-hidden="true">{block.question ? "λ" : "❯"}</span>
                  <span>{block.input}</span>
                </button>
                <div className={styles.output}>{block.output}</div>
              </article>
            ))}
          </div>
        </div>
        <div className={styles.rule}><span>{path}</span></div>
        <Prompt asking={asking} value={value} onChange={onChange} onKey={onKey} ghost={ghost} inputRef={inputRef} picked={picked} />
        <footer className={styles.foot}>
          <p ref={tips} data-tips={typeof hint === "string" ? undefined : ""} aria-live="polite">{hint}</p>
          {busy && <button type="button" className={styles.word} onClick={onStop}>stop</button>}
        </footer>
      </motion.section>
      {EDGES.map((edge) => (
        <span key={edge} className={styles.grip} data-edge={edge} {...hold(edge)} aria-hidden="true" />
      ))}
    </div>
  );
}
