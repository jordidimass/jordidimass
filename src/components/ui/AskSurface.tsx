"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { isTextUIPart, isStaticToolUIPart, getToolName, type UIMessage, type ToolUIPart } from "ai";
import { EASE_OUT } from "@/lib/motion";
import { TerminalMarkdown } from "./TerminalMarkdown";
import { useEdition } from "@/hooks/useEdition";
import { C, CARD, GUTTER, PILL, TEXT } from "./vesper";
import { ArrowDown, Check, Copy, RotateCcw, Square } from "lucide-react";

const SPINNER = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
const SPINNER_STILL = "⠿";

const SUGGESTIONS = [
  "take me to your photos",
  "what are you building?",
  "put some music on",
];

const textOf = (m: UIMessage) =>
  m.parts.filter(isTextUIPart).map((p) => p.text).join("");

export function isWaiting(m: UIMessage | undefined): boolean {
  const end = m?.parts.filter((p) => isStaticToolUIPart(p) || (isTextUIPart(p) && p.text)).at(-1);
  if (!end) return true;
  if (!isStaticToolUIPart(end)) return false;
  return end.state === "output-available" || end.state === "output-error" || end.state === "output-denied";
}

const SILENT = "noteMissing";

export const toolsOf = (m: UIMessage) => m.parts.filter(isStaticToolUIPart).filter((p) => getToolName(p) !== SILENT);

/** One legible line per tool call, from the argument that matters. */
function describeTool(part: ToolUIPart): string {
  const name = getToolName(part);
  const input = (part.input ?? {}) as Record<string, unknown>;
  if (name === "navigate") return `navigate ${input.path ?? ""}`.trim();
  if (name === "readPost") return `read ${input.slug ?? "post"}`;
  if (name === "nowPlaying") return "checking last.fm";
  if (name === "topMusic") return `top ${input.kind ?? "artists"}`;
  if (name === "readPage") return "reading this page";
  if (name === "runCommand") return String(input.command ?? "command");
  if (name === "searchPosts") return `search "${input.query ?? ""}"`;
  if (name === "openExternal") return `open ${input.label ?? input.url ?? "link"}`;
  if (name === "music") {
    return `music ${[input.action, input.track].filter(Boolean).join(" ")}`.trim();
  }
  if (name === "setAnimations") return `animations ${input.enabled ? "on" : "off"}`;
  return name;
}

type Scrobble = {
  ok: true;
  nowPlaying: boolean;
  track: string;
  artist: string;
  album: string | null;
  url: string | null;
  image: string | null;
  playedAt: number | null;
};

type PostHit = {
  postSlug: string;
  postTitle: string;
  headingId: string;
  headingText: string;
  url: string;
  snippet: string;
  score: number;
};
type PostSearch = { ok: true; query: string; hits: PostHit[] };

function postSearchOf(part: ToolUIPart): PostSearch | null {
  if (getToolName(part) !== "searchPosts") return null;
  if (part.state !== "output-available") return null;
  const out = part.output as PostSearch | { ok: false } | undefined;
  return out && out.ok ? (out as PostSearch) : null;
}

function PostHitsCard({
  data, motionEnabled, onRun,
}: {
  data: PostSearch;
  motionEnabled: boolean;
  onRun?: (command: string) => void;
}) {
  return (
    <motion.div
      initial={motionEnabled ? { opacity: 0, y: 6, filter: "blur(2px)" } : { opacity: 0 }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      className="flex flex-col gap-2"
      style={{
        ...CARD,
        padding: "8px 10px 10px",
      }}
    >
      <span style={{ fontSize: 10, color: C.accent, letterSpacing: "0.08em" }}>
        from my writing
      </span>
      {data.hits.map((hit, i) => (
        <motion.div
          key={`${hit.postSlug}-${hit.headingId}-${i}`}
          initial={{ opacity: 0, y: motionEnabled ? 4 : 0 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: EASE_OUT, delay: Math.min(i, 4) * 0.04 }}
          className="flex flex-col gap-0.5"
        >
          <a
            href={hit.url}
            style={{ fontSize: TEXT, color: C.text, textDecoration: "none" }}
            className="hover:underline"
          >
            {hit.headingText}
          </a>
          <span style={{ fontSize: 10, color: C.muted }}>{hit.postTitle}</span>
          {onRun && (
            <button
              onClick={() => onRun(`open ${hit.postSlug}`)}
              className="jd-pressable self-start"
              style={{
                marginTop: 3,
                fontSize: 10,
                color: C.muted,
                ...PILL,
                padding: "3px var(--term-pill-pad, 9px)",
                minHeight: 26,
              }}
            >
              open post
            </button>
          )}
        </motion.div>
      ))}
    </motion.div>
  );
}

function ApprovalRow({
  part, motionEnabled, onRespond,
}: {
  part: ToolUIPart;
  motionEnabled: boolean;
  onRespond?: (id: string, approved: boolean) => void;
}) {
  const input = (part.input ?? {}) as { url?: string; label?: string };
  const approval = part.approval as { id: string; approved?: boolean } | undefined;
  const answered = part.state === "approval-responded";
  return (
    <motion.div
      initial={{ opacity: 0, y: motionEnabled ? 4 : 0 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      className="flex flex-col gap-2"
      style={{
        ...CARD,
        padding: "8px 10px",
      }}
    >
      <span style={{ fontSize: 11, color: C.text }}>
        open <span style={{ color: C.accent }}>{input.label ?? input.url}</span>?
      </span>
      <span className="truncate" style={{ fontSize: 10, color: C.muted }}>{input.url}</span>
      {answered ? (
        <span style={{ fontSize: 10, color: C.muted }}>
          {approval?.approved ? "opened" : "left it closed"}
        </span>
      ) : (
        <div className="flex gap-4">
          <button
            onClick={() => approval && onRespond?.(approval.id, true)}
            className="jd-pressable"
            style={{
              ...PILL, borderColor: C.accent, fontSize: 11, color: C.accent,
              padding: "0 var(--term-pill-pad, 14px)", minHeight: 34,
            }}
          >
            open
          </button>
          <button
            onClick={() => approval && onRespond?.(approval.id, false)}
            className="jd-pressable"
            style={{
              ...PILL, fontSize: 11, color: C.muted,
              padding: "0 var(--term-pill-pad, 14px)", minHeight: 34,
            }}
          >
            not now
          </button>
        </div>
      )}
    </motion.div>
  );
}

type TopEntry = { name: string; detail: string | null; plays: number; url: string | null };
type TopMusic = { ok: true; kind: "artists" | "albums" | "tracks"; period: string; entries: TopEntry[] };

const PERIOD_LABEL: Record<string, string> = {
  "7day": "last 7 days",
  "1month": "last month",
  "3month": "last 3 months",
  "6month": "last 6 months",
  "12month": "last year",
  overall: "all time",
};

function topMusicOf(part: ToolUIPart): TopMusic | null {
  if (getToolName(part) !== "topMusic") return null;
  if (part.state !== "output-available") return null;
  const out = part.output as TopMusic | { ok: false } | undefined;
  return out && out.ok ? (out as TopMusic) : null;
}

function TopMusicCard({ data, motionEnabled }: { data: TopMusic; motionEnabled: boolean }) {
  const max = Math.max(...data.entries.map((e) => e.plays), 1);
  return (
    <motion.div
      initial={motionEnabled ? { opacity: 0, y: 6, filter: "blur(2px)" } : { opacity: 0 }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      className="flex flex-col"
      style={{
        ...CARD,
        padding: "8px 10px 10px",
      }}
    >
      <span style={{ fontSize: 10, color: C.accent, letterSpacing: "0.08em", marginBottom: 6 }}>
        top {data.kind} · {PERIOD_LABEL[data.period] ?? data.period}
      </span>
      {data.entries.map((entry, i) => (
        <motion.div
          key={`${entry.name}-${i}`}
          initial={{ opacity: 0, y: motionEnabled ? 4 : 0 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: EASE_OUT, delay: Math.min(i, 4) * 0.04 }}
          className="flex items-baseline gap-2"
          style={{ paddingTop: i === 0 ? 0 : 4 }}
        >
          <span style={{ fontSize: 10, color: C.muted, width: 12, flexShrink: 0 }}>{i + 1}</span>
          <span className="truncate min-w-0" style={{ fontSize: TEXT, color: C.text, flex: 1 }}>
            {entry.url ? (
              <a
                href={entry.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: C.text, textDecoration: "none" }}
                className="hover:underline hover:opacity-75 transition-opacity duration-150"
              >
                {entry.name}
              </a>
            ) : (
              entry.name
            )}
            {entry.detail ? <span style={{ color: C.muted }}> · {entry.detail}</span> : null}
          </span>
          <span
            aria-hidden
            style={{
              width: `${Math.round((entry.plays / max) * 34) + 2}px`,
              height: 2,
              background: C.accent,
              opacity: 0.5,
              flexShrink: 0,
            }}
          />
          <span style={{ fontSize: 10, color: C.muted, width: 26, textAlign: "right", flexShrink: 0 }}>
            {entry.plays}
          </span>
        </motion.div>
      ))}
    </motion.div>
  );
}

function scrobbleOf(part: ToolUIPart): Scrobble | null {
  if (getToolName(part) !== "nowPlaying") return null;
  if (part.state !== "output-available") return null;
  const out = part.output as Scrobble | { ok: false } | undefined;
  return out && out.ok ? (out as Scrobble) : null;
}

function agoLabel(uts: number): string {
  const mins = Math.max(0, Math.round((Date.now() / 1000 - uts) / 60));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days}d ago`;
}

function ScrobbleCard({ data, motionEnabled }: { data: Scrobble; motionEnabled: boolean }) {
  const live = data.nowPlaying;
  return (
    <motion.div
      initial={motionEnabled ? { opacity: 0, y: 6, filter: "blur(2px)" } : { opacity: 0 }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      className="flex items-center gap-3"
      style={{
        ...CARD,
        padding: 8,
      }}
    >
      {data.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={data.image}
          alt=""
          width={44}
          height={44}
          style={{ width: 44, height: 44, borderRadius: 6, objectFit: "cover", flexShrink: 0 }}
        />
      ) : (
        <div
          className="flex items-center justify-center"
          style={{ width: 44, height: 44, borderRadius: 6, background: C.dim, color: C.muted, fontSize: 14, flexShrink: 0 }}
          aria-hidden
        >
          ♪
        </div>
      )}
      <div className="min-w-0 flex flex-col gap-0.5">
        <div className="flex items-center gap-1.5" style={{ fontSize: 10, color: live ? C.accent : C.muted }}>
          {live ? (
            <span className="flex items-end gap-0.5" style={{ height: 9 }} aria-hidden>
              <span className="jd-eq-bar" />
              <span className="jd-eq-bar" />
              <span className="jd-eq-bar" />
            </span>
          ) : null}
          <span style={{ letterSpacing: "0.08em" }}>
            {live ? "scrobbling now" : data.playedAt ? `last played · ${agoLabel(data.playedAt)}` : "last played"}
          </span>
        </div>
        <span className="truncate" style={{ fontSize: TEXT, color: C.text }}>
          {data.url ? (
            <a
              href={data.url}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: C.text, textDecoration: "none" }}
              className="hover:underline hover:opacity-75 transition-opacity duration-150"
            >
              {data.track}
            </a>
          ) : (
            data.track
          )}
        </span>
        <span className="truncate" style={{ fontSize: 11, color: C.muted }}>
          {[data.artist, data.album].filter(Boolean).join(" · ")}
        </span>
      </div>
    </motion.div>
  );
}

function ToolStep({
  part,
  motionEnabled,
}: {
  part: ToolUIPart;
  motionEnabled: boolean;
}) {
  const pending = part.state === "input-streaming" || part.state === "input-available";
  const failed = part.state === "output-error";
  const legacy = useEdition() === "legacy";
  const frame = useSpinner(pending && legacy, motionEnabled);
  if (pending && !legacy) return <Working label={describeTool(part)} motionEnabled={motionEnabled} />;
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.14, ease: EASE_OUT }}
      className="flex items-center gap-2 leading-5"
      style={{ fontSize: 11, paddingLeft: GUTTER, color: C.muted }}
    >
      <span style={{ color: failed ? C.muted : C.accent, width: 10, flexShrink: 0 }} aria-hidden>
        {pending ? frame : failed ? "×" : "✓"}
      </span>
      <span className={pending ? "jd-ask-shimmer" : undefined}>{describeTool(part)}</span>
    </motion.div>
  );
}

function Working({ label, motionEnabled }: { label: string; motionEnabled: boolean }) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setFrame((f) => (f + 1) % SPINNER.length), motionEnabled ? 90 : 260);
    return () => clearInterval(id);
  }, [motionEnabled]);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="flex gap-2 leading-5" style={{ fontSize: TEXT }}>
      <span aria-hidden style={{ color: C.accent, width: 10, flexShrink: 0 }}>{SPINNER[frame]}</span>
      <span className="jd-think" role="status" aria-label={label}>
        {[...label].map((letter, i) => (
          <span key={i} aria-hidden style={{ "--i": i } as React.CSSProperties}>{letter}</span>
        ))}
      </span>
      {seconds > 1 && <span aria-hidden style={{ color: C.muted, marginLeft: 4, fontVariantNumeric: "tabular-nums" }}>{seconds}s</span>}
    </div>
  );
}

/** Braille ticker. Interval rather than rAF — it advances 11×/s, not 60×/s. */
function useSpinner(active: boolean, motionEnabled: boolean) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!active || !motionEnabled) return;
    const id = setInterval(() => setFrame((f) => (f + 1) % SPINNER.length), 90);
    return () => clearInterval(id);
  }, [active, motionEnabled]);
  return motionEnabled ? SPINNER[frame] : SPINNER_STILL;
}

function Caret() {
  return (
    <span
      className="jd-ask-caret"
      style={{ color: C.accent, marginLeft: 1 }}
      aria-hidden
    >
      ▌
    </span>
  );
}

function EmptyState({
  motionEnabled,
  onSend,
}: {
  motionEnabled: boolean;
  onSend: (text: string) => void;
}) {
  const rise = motionEnabled ? 6 : 0;
  return (
    <div className="flex flex-col gap-3">
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.22, ease: EASE_OUT }}
        className="leading-5"
        style={{ fontSize: TEXT, color: C.muted }}
      >
        ask me anything, or tell me where to go — i can move you around the
        site, put music on and change how it behaves.
      </motion.p>
      <div className="flex flex-col items-start gap-1.5">
        {SUGGESTIONS.map((s, i) => (
          <motion.button
            key={s}
            initial={{ opacity: 0, y: rise }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE_OUT, delay: Math.min(i, 3) * 0.04 }}
            onClick={() => onSend(s)}
            className="jd-pressable text-left"
            style={{
              fontSize: 11,
              color: C.muted,
              ...PILL,
              padding: "3px var(--term-pill-pad, 10px)",
              transition: "color 150ms var(--ease-out), border-color 150ms var(--ease-out)",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = C.text;
              e.currentTarget.style.borderColor = C.dim;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = C.muted;
              e.currentTarget.style.borderColor = C.border;
            }}
          >
            {s}
          </motion.button>
        ))}
      </div>
    </div>
  );
}

function UserTurn({ text, motionEnabled }: { text: string; motionEnabled: boolean }) {
  const legacy = useEdition() === "legacy";
  if (!legacy) {
    return (
      <motion.div
        initial={{ opacity: 0, y: motionEnabled ? 6 : 0 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: EASE_OUT }}
        className="flex gap-2.5 leading-5"
        style={{ marginBottom: -12, fontSize: TEXT, fontWeight: 600, color: C.text }}
      >
        <span style={{ color: C.accent, flexShrink: 0 }} aria-hidden>λ</span>
        <span className="min-w-0 whitespace-pre-wrap" style={{ overflowWrap: "anywhere" }}>{text}</span>
      </motion.div>
    );
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: motionEnabled ? 6 : 0 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      className="flex flex-col items-end"
      style={{ paddingLeft: "15%" }}
    >
      <span style={{ fontSize: 10, color: C.muted, letterSpacing: "0.08em" }}>
        you ▸
      </span>
      <div
        className="leading-5 whitespace-pre-wrap break-words text-left"
        style={{ fontSize: TEXT, color: C.text, background: "#202020", border: `1px solid ${C.border}`, borderRadius: "12px 12px 2px 12px", padding: "8px 12px", maxWidth: "100%", overflowWrap: "anywhere" }}
      >
        {text}
      </div>
    </motion.div>
  );
}

function CopyAnswer({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <button
      type="button"
      className="jd-copy jd-pressable inline-flex items-center gap-1.5 self-start rounded px-2 py-1 hover:brightness-125 focus-visible:outline focus-visible:outline-offset-2"
      style={{ color: C.muted, fontSize: 10, minHeight: 32, marginLeft: "var(--term-copy, 4px)" }}
      onClick={async (event) => {
        event.stopPropagation();
        try {
          await navigator.clipboard.writeText(text);
          setState("copied");
        } catch {
          setState("failed");
        }
      }}
      aria-label="Copy answer"
    >
      {state === "copied" ? <Check size={12} /> : <Copy size={12} />}
      <span role="status">{state === "copied" ? "copied" : state === "failed" ? "could not copy" : "copy answer"}</span>
    </button>
  );
}

function AssistantLabel() {
  if (useEdition() !== "legacy") return null;
  return (
    <motion.span
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.14, ease: EASE_OUT }}
      style={{ fontSize: 10, color: C.accent, letterSpacing: "0.08em" }}
    >
      ▸ jordi
    </motion.span>
  );
}

/**
 * `withLabel` is set while no assistant message exists yet, so the label lands
 * here first and AssistantTurn takes it over once the message arrives — the
 * anchor never moves between the two.
 */
export function ThinkingRow({
  motionEnabled,
  withLabel,
}: {
  motionEnabled: boolean;
  withLabel: boolean;
}) {
  const legacy = useEdition() === "legacy";
  const frame = useSpinner(legacy, motionEnabled);
  if (!legacy) return <Working label="thinking" motionEnabled={motionEnabled} />;
  return (
    <motion.div
      key="thinking"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: motionEnabled ? -4 : 0 }}
      transition={{ duration: 0.12, ease: EASE_OUT }}
      className="flex flex-col gap-0.5"
      aria-live="polite"
      aria-label="generating response"
    >
      {withLabel ? <AssistantLabel /> : null}
      <div
        className="flex items-center gap-2 leading-5"
        style={{ fontSize: TEXT, paddingLeft: GUTTER }}
      >
        <span style={{ color: C.accent, width: 10 }} aria-hidden>{frame}</span>
        <span className="jd-ask-shimmer">thinking</span>
      </div>
    </motion.div>
  );
}

/**
 * The assistant label mounts the instant the request goes out and never moves
 * afterwards — it is the anchor the answer grows from. The body fades in
 * through a short blur so the swap from spinner to text reads as one object
 * changing rather than two objects crossing.
 */
export function AssistantTurn({
  text,
  tools,
  streaming,
  motionEnabled,
  onRunCommand,
  onApprove,
}: {
  text: string;
  tools: ToolUIPart[];
  streaming: boolean;
  motionEnabled: boolean;
  onRunCommand?: (command: string) => void;
  onApprove?: (id: string, approved: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <AssistantLabel />
      {tools.map((part) => {
        if (part.state === "approval-requested" || part.state === "approval-responded") {
          return (
            <ApprovalRow
              key={part.toolCallId}
              part={part}
              motionEnabled={motionEnabled}
              onRespond={onApprove}
            />
          );
        }
        const hits = postSearchOf(part);
        if (hits) {
          return (
            <PostHitsCard
              key={part.toolCallId}
              data={hits}
              motionEnabled={motionEnabled}
              onRun={onRunCommand}
            />
          );
        }
        const scrobble = scrobbleOf(part);
        if (scrobble) {
          return <ScrobbleCard key={part.toolCallId} data={scrobble} motionEnabled={motionEnabled} />;
        }
        const top = topMusicOf(part);
        if (top) {
          return <TopMusicCard key={part.toolCallId} data={top} motionEnabled={motionEnabled} />;
        }
        return <ToolStep key={part.toolCallId} part={part} motionEnabled={motionEnabled} />;
      })}
      {text ? (
        <motion.div
          initial={
            motionEnabled
              ? { opacity: 0, filter: "blur(2px)" }
              : { opacity: 0 }
          }
          animate={{ opacity: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.15, ease: EASE_OUT }}
          style={{ paddingLeft: GUTTER }}
        >
          <TerminalMarkdown text={text} trailing={streaming ? <Caret /> : null} />
          {!streaming && <CopyAnswer text={text} />}
        </motion.div>
      ) : null}
    </div>
  );
}

export default function AskSurface({
  messages,
  status,
  motionEnabled,
  onSend,
  lead,
  onRunCommand,
  onApprove,
  onStop,
  onRetry,
}: {
  onStop?: () => void;
  onRetry?: () => void;
  messages: UIMessage[];
  status: string;
  motionEnabled: boolean;
  onSend: (text: string) => void;
  lead?: React.ReactNode;
  onRunCommand?: (command: string) => void;
  onApprove?: (id: string, approved: boolean) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // Only follow the stream while the reader is already at the bottom. Yanking
  // someone back down mid-scroll is the fastest way to make a stream unreadable.
  const pinned = useRef(true);
  const [showLatest, setShowLatest] = useState(false);

  const last = messages[messages.length - 1];
  const lastIsAssistant = last?.role === "assistant";
  const lastText = lastIsAssistant ? textOf(last) : "";
  const lastTools = lastIsAssistant ? toolsOf(last) : [];
  const busy = status === "submitted" || status === "streaming";
  // Once a tool step is on screen it is the progress indicator; two spinners
  // running at once reads as two things happening.
  const awaitingApproval = lastTools.some((t) => t.state === "approval-requested");
  const legacy = useEdition() === "legacy";
  const showThinking = busy && !awaitingApproval && (!lastIsAssistant || (legacy
    ? lastText.length === 0 && lastTools.length === 0
    : isWaiting(last)));

  useEffect(() => {
    const el = scrollRef.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [messages, status]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
    setShowLatest(!pinned.current);
  };

  return (
    <div className="relative flex flex-1 min-h-0 flex-col">
    <div
      ref={scrollRef}
      onScroll={onScroll}
      className="flex-1 min-h-0 overflow-y-auto px-4 py-4 flex flex-col gap-5"
      role="region"
      aria-label="Conversation"
      // The panel sets user-select: none so dragging it never selects text.
      // An answer you cannot copy is useless, so opt back in here.
      style={{ scrollbarWidth: "none", userSelect: "text", overscrollBehavior: "contain" }}
    >
      {lead}

      {messages.length === 0 && !lead ? (
        <EmptyState motionEnabled={motionEnabled} onSend={onSend} />
      ) : null}

      {messages.map((m, i) => {
        const text = textOf(m);
        if (m.role === "user") {
          return <UserTurn key={m.id} text={text} motionEnabled={motionEnabled} />;
        }
        if (m.role !== "assistant") return null;
        const isLast = i === messages.length - 1;
        return (
          <AssistantTurn
            key={m.id}
            text={text}
            tools={toolsOf(m)}
            streaming={isLast && status === "streaming"}
            motionEnabled={motionEnabled}
            onRunCommand={onRunCommand}
            onApprove={onApprove}
          />
        );
      })}

      <AnimatePresence>
        {showThinking ? (
          <ThinkingRow motionEnabled={motionEnabled} withLabel={!lastIsAssistant} />
        ) : null}
      </AnimatePresence>

      {status === "error" ? (
        <div role="alert" className="rounded-lg border p-3 leading-5" style={{ fontSize: TEXT, color: C.muted, borderColor: C.border }}>
          couldn’t finish that response. you can try again.
          {onRetry && <button type="button" onClick={(event) => { event.stopPropagation(); onRetry(); }} className="jd-pressable flex items-center gap-2 mt-2" style={{ color: C.accent, minHeight: 32 }}><RotateCcw size={12} />try again</button>}
        </div>
      ) : null}
    </div>
    {(showLatest || (busy && onStop)) && (
      <div className="shrink-0 flex items-center justify-center gap-3 px-4 py-2" style={{ borderTop: `1px solid ${C.border}` }}>
        {showLatest && <button type="button" className="jd-pressable flex items-center gap-1.5" style={{ fontSize: 11, color: C.accent, minHeight: 32 }} onClick={(event) => {
          event.stopPropagation();
          pinned.current = true;
          setShowLatest(false);
          const el = scrollRef.current;
          if (el) el.scrollTo({ top: el.scrollHeight, behavior: motionEnabled ? "smooth" : "instant" });
        }}><ArrowDown size={12} />latest message</button>}
        {busy && onStop && <button type="button" className="jd-pressable flex items-center gap-1.5" style={{ fontSize: 11, color: C.muted, minHeight: 32 }} onClick={(event) => { event.stopPropagation(); onStop(); }}><Square size={10} />stop response</button>}
      </div>
    )}
    </div>
  );
}
