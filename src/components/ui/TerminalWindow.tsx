"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion, type Variants } from "motion/react";
import { EASE_OUT } from "@/lib/motion";
import styles from "./terminal.module.css";

export type TerminalBox = { x: number; y: number; w: number; h: number };
export const TERMINAL_BOX: TerminalBox = { x: 0, y: 0, w: 640, h: 430 };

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
  hint: string;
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

function Prompt({ asking, value, onChange, onKey, ghost, inputRef }: Pick<Props, "asking" | "value" | "onChange" | "onKey" | "ghost" | "inputRef">) {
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
          aria-label={asking ? "Ask input" : "Terminal input"}
        />
      </span>
    </label>
  );
}

export default function TerminalWindow({
  blocks, path, asking, onAsking, value, onChange, onKey, ghost, hint, inputRef,
  busy, onStop, onHide, box, onBox, still, motionEnabled,
}: Props) {
  const calm = useReducedMotion();
  const place = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const grab = useRef<{ x: number; y: number; from: TerminalBox; rect: DOMRect; resize: boolean } | null>(null);
  const newest = blocks[blocks.length - 1]?.id;

  useLayoutEffect(() => { pinned.current = true; }, [newest]);
  useLayoutEffect(() => {
    const el = log.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [blocks, box.h]);

  useEffect(() => {
    const home = () => onBox({ ...box, x: 0, y: 0 });
    window.addEventListener("resize", home);
    return () => window.removeEventListener("resize", home);
  }, [box, onBox]);

  const hold = (resize: boolean) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      const rect = place.current?.getBoundingClientRect();
      if (!rect || e.button !== 0 || (e.target as Element).closest("button")) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      grab.current = { x: e.clientX, y: e.clientY, from: { ...box, w: rect.width, h: rect.height }, rect, resize };
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const g = grab.current;
      if (!g) return;
      const dx = Math.min(Math.max(e.clientX, 0), window.innerWidth) - g.x;
      const dy = Math.min(Math.max(e.clientY, 0), window.innerHeight) - g.y;
      if (g.resize) {
        onBox({ ...g.from, w: Math.max(340, g.from.w - dx), h: Math.max(220, g.from.h - dy) });
        return;
      }
      const left = Math.min(Math.max(g.rect.left + dx, 120 - g.rect.width), window.innerWidth - 120);
      const top = Math.min(Math.max(g.rect.top + dy, 0), window.innerHeight - 44);
      onBox({ ...g.from, x: g.from.x + left - g.rect.left, y: g.from.y + top - g.rect.top });
    },
    onPointerUp: () => { grab.current = null; },
    onPointerCancel: () => { grab.current = null; },
  });

  const focus = () => {
    if (!window.getSelection()?.toString()) inputRef.current?.focus({ preventScroll: true });
  };

  return (
    <div ref={place} className={styles.place} style={{ translate: `${box.x}px ${box.y}px`, width: box.w, height: box.h }}>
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
        <header className={styles.bar} {...hold(false)}>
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
        <Prompt asking={asking} value={value} onChange={onChange} onKey={onKey} ghost={ghost} inputRef={inputRef} />
        <footer className={styles.foot}>
          <p>{hint}</p>
          {busy && <button type="button" className={styles.word} onClick={onStop}>stop</button>}
        </footer>
        <span className={styles.resize} {...hold(true)} aria-hidden="true" />
      </motion.section>
    </div>
  );
}
