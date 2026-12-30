"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useMotionValue, animate } from "motion/react";
import { X } from "lucide-react";
import type { UIMessage } from "ai";
import { EASE_OUT } from "@/lib/motion";
import { useVisualViewport } from "@/hooks/useVisualViewport";
import { useScrollLock } from "@/hooks/useScrollLock";
import { COMMANDS } from "@/lib/commands";
import AskSurface from "./AskSurface";
import SiteMark from "./SiteMark";
import { ThinkingOrb } from "thinking-orbs";
import { useEdition } from "@/hooks/useEdition";
import { C, MONO, PILL } from "./vesper";

const EDGE = 20;
const DISMISS_FRACTION = 0.4;
const RUBBER_CONSTANT = 0.55;
const ENTER = { duration: 0.18, ease: EASE_OUT };
const EXIT = { duration: 0.12, ease: EASE_OUT };

const SLASH_COMMANDS = COMMANDS.filter((c) => !c.hidden && c.group !== "ask").map((c) => ({
  cmd: c.name,
  label: c.name,
  summary: c.summary,
}));

function project(velocity: number, decelerationRate = 0.998) {
  return (velocity / 1000) * decelerationRate / (1 - decelerationRate);
}

function rubberband(overshoot: number, dimension: number) {
  return (
    (overshoot * dimension * RUBBER_CONSTANT) /
    (dimension + RUBBER_CONSTANT * Math.abs(overshoot))
  );
}

export type MobileAskDockProps = {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  messages: UIMessage[];
  status: string;
  motionEnabled: boolean;
  onSend: (text: string) => void;
  onCommand: (cmd: string) => void;
  onStop?: () => void;
  onRetry?: () => void;
  onApprove?: (id: string, approved: boolean) => void;
  lead?: React.ReactNode;
  hideTrigger?: boolean;
};

export default function MobileAskDock({
  open, onOpen, onClose,
  messages, status, motionEnabled, onSend, onCommand, onApprove, onStop, onRetry, lead, hideTrigger = false,
}: MobileAskDockProps) {
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const dragY = useMotionValue(0);
  const legacy = useEdition() === "legacy";
  const viewport = useVisualViewport(open);
  useScrollLock(open);

  const busy = status === "submitted" || status === "streaming";
  const slashOpen = open && input.startsWith("/");
  const slashQuery = slashOpen ? input.slice(1).trim().toLowerCase() : "";
  const slashMatches = slashOpen
    ? SLASH_COMMANDS.filter((c) => !slashQuery || c.cmd.includes(slashQuery) || c.summary.includes(slashQuery))
    : [];

  const viewportHeight = viewport.height || (typeof window !== "undefined" ? window.innerHeight : 0);
  const sheetHeight = viewport.keyboardOpen
    ? Math.max(240, viewportHeight - 8)
    : Math.max(320, Math.round(viewportHeight * 0.78));

  useEffect(() => {
    if (!open) {
      setInput("");
      return;
    }
    dragY.set(0);
    const t = setTimeout(() => inputRef.current?.focus(), 200);
    return () => clearTimeout(t);
  }, [open, dragY]);

  const close = useCallback(() => {
    inputRef.current?.blur();
    onClose();
  }, [onClose]);

  const drag = useRef<{ id: number; startY: number; history: { y: number; t: number }[] } | null>(null);

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, startY: e.clientY, history: [{ y: e.clientY, t: performance.now() }] };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const delta = e.clientY - d.startY;
    d.history.push({ y: e.clientY, t: performance.now() });
    if (d.history.length > 6) d.history.shift();
    dragY.set(delta >= 0 ? delta : -rubberband(-delta, sheetHeight));
  };

  const endDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;

    const now = performance.now();
    const recent = d.history.filter((p) => now - p.t < 120);
    const first = recent[0] ?? d.history[0];
    const elapsed = Math.max(1, now - first.t);
    const velocity = ((e.clientY - first.y) / elapsed) * 1000;

    const projected = dragY.get() + project(velocity);

    if (projected > sheetHeight * DISMISS_FRACTION) {
      close();
      animate(dragY, 0, { duration: 0.12, ease: EASE_OUT });
      return;
    }
    animate(dragY, 0, { type: "spring", bounce: 0.2, duration: 0.3, velocity });
  };

  const submit = () => {
    const value = input.trim();
    if (!value || busy) return;
    setInput("");
    if (value.startsWith("/")) {
      onCommand(value.slice(1));
      return;
    }
    onSend(value);
  };

  const enter = motionEnabled ? ENTER : { duration: 0 };
  const exit = motionEnabled ? EXIT : { duration: 0 };
  const rise = motionEnabled ? 6 : 0;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="scrim"
            className="fixed inset-0 z-[62]"
            style={{ background: legacy ? "rgba(0,0,0,0.55)" : "rgba(0,0,0,0.25)" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: exit }}
            transition={enter}
            onClick={close}
          />
        )}
      </AnimatePresence>

      <div className="fixed inset-0 z-[65] pointer-events-none">
        <AnimatePresence mode="wait" initial={false}>
          {open ? (
            <motion.div
              key="sheet"
              data-jd-terminal=""
              initial={{ opacity: 0, y: rise }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: rise, transition: exit }}
              transition={enter}
              className="absolute pointer-events-auto"
              style={{
                left: 0,
                right: 0,
                bottom: viewport.keyboardInset,
                height: sheetHeight,
              }}
            >
              <motion.div
                className="flex flex-col h-full overflow-hidden"
                style={{
                  y: dragY,
                  borderRadius: legacy ? "18px 18px 0 0" : "10px 10px 0 0",
                  background: "var(--term-glass)",
                  backdropFilter: legacy ? undefined : "blur(22px)",
                  border: `1px solid ${C.border}`,
                  borderBottomWidth: legacy ? 1 : 0,
                  boxShadow: legacy ? "0 -10px 48px rgba(0,0,0,0.7)" : "none",
                  fontFamily: MONO,
                }}
              >
                <div
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className="shrink-0 flex items-center justify-between pl-4 pr-1"
                  style={{ touchAction: "none", minHeight: 42 }}
                >
                  <span className="flex items-center gap-2">
                    {legacy && <SiteMark size={13} className="text-[#ff8800]" />}
                    <span style={legacy ? { fontSize: 11, color: C.muted, letterSpacing: "0.1em" } : { fontSize: 13, color: C.text }}>{legacy ? "ask mode" : "ask"}</span>
                  </span>
                  <button
                    onClick={close}
                    aria-label="Close"
                    className="flex items-center justify-center"
                    style={{ color: C.muted, width: 44, height: 42 }}
                  >
                    <X size={15} />
                  </button>
                </div>

                <div style={{ borderTop: `1px solid ${C.border}` }} />

                <AskSurface
                  messages={messages}
                  status={status}
                  motionEnabled={motionEnabled}
                  onSend={onSend}
                  lead={lead}
                  onRunCommand={onCommand}
                  onApprove={onApprove}
                  onStop={onStop}
                  onRetry={onRetry}
                />

                <AnimatePresence initial={false}>
                  {slashOpen && slashMatches.length > 0 && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0, transition: exit }}
                      transition={enter}
                      className="shrink-0 overflow-hidden"
                      style={{ borderTop: `1px solid ${C.border}` }}
                    >
                      <div className="px-4 pt-2" style={{ fontSize: 10, color: C.muted, letterSpacing: "0.08em" }}>
                        terminal commands
                      </div>
                      <div className={`flex flex-wrap px-4 pt-1.5 pb-2.5 ${legacy ? "gap-1.5" : "gap-x-5 gap-y-1.5"}`}>
                        {slashMatches.map((c) => (
                          <button
                            key={c.cmd}
                            onClick={() => { setInput(""); onCommand(c.cmd); }}
                            className="jd-pressable"
                            style={{
                              fontSize: 12,
                              color: C.muted,
                              ...PILL,
                              padding: "7px var(--term-pill-pad, 12px)",
                              minHeight: 34,
                            }}
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div
                  className="shrink-0"
                  style={{
                    borderTop: `1px solid ${C.border}`,
                    padding: legacy ? "8px 12px" : "4px 4px",
                    paddingBottom: viewport.keyboardOpen
                      ? 8
                      : "calc(10px + env(safe-area-inset-bottom))",
                  }}
                >
                  <div
                    className="flex items-center gap-2 pl-3 pr-1"
                    style={{
                      minHeight: 46,
                      borderRadius: 999,
                      background: legacy ? "#181818" : "none",
                      border: legacy ? `1px solid ${input.trim() ? C.dim : C.border}` : 0,
                      transition: "border-color 150ms var(--ease-out)",
                    }}
                  >
                    <span style={{ fontSize: 14, color: C.accent, lineHeight: 1, flexShrink: 0 }}>λ</span>
                    <input
                      ref={inputRef}
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) submit(); }}
                      placeholder="ask me anything…"
                      className="flex-1 min-w-0 bg-transparent border-none outline-none"
                      style={{ fontSize: 16, color: C.text, caretColor: C.accent }}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="sentences"
                      spellCheck={false}
                      enterKeyHint="send"
                      aria-label="Ask input"
                    />
                    <button
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={submit}
                      disabled={busy || !input.trim()}
                      aria-label="Send"
                      className="jd-pressable flex items-center justify-center"
                      style={{
                        color: !busy && input.trim() ? C.accent : C.muted,
                        opacity: busy || !input.trim() ? 0.5 : 1,
                        cursor: busy || !input.trim() ? "not-allowed" : "pointer",
                        width: 40,
                        height: 40,
                        flexShrink: 0,
                        transition: "color 150ms var(--ease-out)",
                      }}
                    >
                      <svg width="18" height="18" viewBox="0 0 14 14" fill="none">
                        <path d="M1 7h10M7 3l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          ) : hideTrigger ? null : (
            <motion.button
              key="bar"
              type="button"
              onClick={onOpen}
              aria-label="Ask anything"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: exit }}
              transition={enter}
              className="jd-pressable absolute pointer-events-auto flex items-center justify-center"
              style={{
                right: EDGE,
                bottom: `calc(${EDGE}px + env(safe-area-inset-bottom))`,
                width: 64,
                height: 64,
              }}
            >
              <ThinkingOrb state="composing" size={64} theme="dark" aria-hidden="true" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
