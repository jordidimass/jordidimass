"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Play, Pause, SkipBack, SkipForward } from "lucide-react";
import { TRACKS, TRACK_ORDER, type TrackKey } from "@/config/music";
import { EASE_OUT } from "@/lib/motion";
import { useScrollLock } from "@/hooks/useScrollLock";
import styles from "./music.module.css";

export type MusicPlayerProps = {
  playing: boolean;
  trackKey: TrackKey;
  /** Percent, 0–100. */
  progress: number;
  remaining: number;
  duration: number;
  shuffle: boolean;
  loop: boolean;
  togglePlay: () => void;
  switchTrack: (dir: 1 | -1) => void;
  onSelectTrack: (key: TrackKey) => void;
  onToggleShuffle: () => void;
  onToggleLoop: () => void;
  onClose: () => void;
  seek: (fraction: number) => void;
  isMobile: boolean;
  expanded: boolean;
  onExpandedChange: (next: boolean) => void;
  motionEnabled: boolean;
};

const SEEK_STEP_S = 5;
/** How long a new song introduces itself before folding back into the ring. */
const INTRODUCE_MS = 4500;
/** Longer names than this need the smaller size to stay on two lines. */
const LONG_NAME = 30;

function fmtTime(s: number) {
  if (!Number.isFinite(s)) return "0:00";
  return `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, "0")}`;
}

function credits(key: TrackKey) {
  const [artist, ...song] = TRACKS[key].title.split(" - ");
  return { artist, song: song.join(" - ") };
}

function SeekLine({ progress, remaining, duration, seek }: Pick<MusicPlayerProps, "progress" | "remaining" | "duration" | "seek">) {
  const lineRef = useRef<HTMLDivElement>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const scrubbing = useRef(false);

  // Hold the released position until the audio catches up with it.
  useEffect(() => {
    if (scrub === null || scrubbing.current) return;
    if (Math.abs(progress / 100 - scrub) < 0.015) {
      setScrub(null);
      return;
    }
    const t = setTimeout(() => setScrub(null), 700);
    return () => clearTimeout(t);
  }, [progress, scrub]);

  const fractionAt = (clientX: number) => {
    const rect = lineRef.current?.getBoundingClientRect();
    return rect ? Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) : 0;
  };

  const played = scrub ?? (Number.isFinite(progress) ? progress / 100 : 0);
  const elapsed = scrub !== null ? scrub * duration : Math.max(0, duration - remaining);

  return (
    <div>
      <div
        ref={lineRef}
        className={styles.seek}
        data-scrubbing={scrub !== null || undefined}
        style={{ "--played": played } as React.CSSProperties}
        role="slider"
        tabIndex={0}
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(played * 100)}
        aria-valuetext={`${fmtTime(elapsed)} of ${fmtTime(duration)}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          scrubbing.current = true;
          setScrub(fractionAt(e.clientX));
        }}
        onPointerMove={(e) => {
          if (scrubbing.current) setScrub(fractionAt(e.clientX));
        }}
        onPointerUp={(e) => {
          if (!scrubbing.current) return;
          scrubbing.current = false;
          const fraction = fractionAt(e.clientX);
          setScrub(fraction);
          seek(fraction);
        }}
        onPointerCancel={() => {
          scrubbing.current = false;
          setScrub(null);
        }}
        onKeyDown={(e) => {
          const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (!dir || !duration) return;
          e.preventDefault();
          seek(Math.min(1, Math.max(0, played + (dir * SEEK_STEP_S) / duration)));
        }}
      />
      <div className={styles.times}>
        <span>{fmtTime(elapsed)}</span>
        <span>{fmtTime(duration)}</span>
      </div>
    </div>
  );
}

/**
 * Closed, it is a glass ring in the page margin above the terminal icon.
 * Open, it is a panel on the page's right edge, beside them both.
 */
export default function MusicPlayer({
  playing, trackKey, progress, remaining, duration, shuffle, loop,
  togglePlay, switchTrack, onSelectTrack, onToggleShuffle, onToggleLoop, onClose, seek,
  isMobile, expanded, onExpandedChange, motionEnabled,
}: MusicPlayerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const { artist, song } = credits(trackKey);
  useScrollLock(isMobile && expanded);

  const [introducing, setIntroducing] = useState(true);
  useEffect(() => {
    setIntroducing(true);
    const t = setTimeout(() => setIntroducing(false), INTRODUCE_MS);
    return () => clearTimeout(t);
  }, [trackKey]);

  useEffect(() => {
    if (!expanded) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) onExpandedChange(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onExpandedChange(false);
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [expanded, onExpandedChange]);

  const enter = { duration: motionEnabled ? 0.28 : 0, ease: EASE_OUT };
  const exit = { duration: motionEnabled ? 0.14 : 0, ease: EASE_OUT };
  const away = motionEnabled
    ? { opacity: 0, y: isMobile ? 24 : 6, filter: "blur(10px)" }
    : { opacity: 0, y: 0, filter: "blur(0px)" };

  return (
    <>
      <AnimatePresence>
        {isMobile && expanded && (
          <motion.div
            key="scrim"
            className={styles.scrim}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: exit }}
            transition={enter}
          />
        )}
      </AnimatePresence>

      <div ref={rootRef} data-mobile={isMobile || undefined} className={styles.player}>
        <AnimatePresence>
          {expanded && (
            <motion.section
              key="panel"
              aria-label="Music player"
              className={styles.panel}
              initial={away}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ ...away, transition: exit }}
              transition={enter}
            >
              <header className={styles.top}>
                <span className={styles.artist}>{artist}</span>
                <button type="button" className={styles.word} onClick={() => onExpandedChange(false)} aria-label="Hide player">
                  hide
                </button>
                <button type="button" className={styles.word} onClick={onClose} aria-label="Stop music and close player">
                  stop
                </button>
              </header>

              <p className={`jd-display ${styles.song}`} data-long={song.length > LONG_NAME || undefined}>
                <span key={trackKey}>{song}</span>
              </p>

              <SeekLine progress={progress} remaining={remaining} duration={duration} seek={seek} />

              <div className={styles.controls}>
                <button type="button" className={`jd-pressable ${styles.icon}`} onClick={() => switchTrack(-1)} aria-label="Previous track">
                  <SkipBack size={17} strokeWidth={1.5} />
                </button>
                <button type="button" className={`jd-pressable ${styles.icon}`} onClick={togglePlay} aria-label={playing ? "Pause" : "Play"}>
                  {playing
                    ? <Pause size={22} strokeWidth={0} fill="currentColor" />
                    : <Play size={22} strokeWidth={0} fill="currentColor" />}
                </button>
                <button type="button" className={`jd-pressable ${styles.icon}`} onClick={() => switchTrack(1)} aria-label="Next track">
                  <SkipForward size={17} strokeWidth={1.5} />
                </button>
                <button type="button" className={`${styles.word} ${styles.first}`} onClick={onToggleShuffle} aria-pressed={shuffle}>
                  shuffle
                </button>
                <button type="button" className={styles.word} onClick={onToggleLoop} aria-pressed={loop}>
                  repeat
                </button>
              </div>

              <ul className={`jd-dim-list ${styles.list}`}>
                {TRACK_ORDER.map((key) => {
                  const track = credits(key);
                  return (
                    <li key={key}>
                      <button type="button" onClick={() => onSelectTrack(key)} aria-current={key === trackKey || undefined}>
                        <span>{track.song}</span>
                        <span>{track.artist}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </motion.section>
          )}
        </AnimatePresence>

        {!(isMobile && expanded) && (
          <div className={styles.dock} data-introducing={(introducing && !expanded) || undefined}>
            {!expanded && (
              <button type="button" className={styles.label} onClick={() => onExpandedChange(true)} aria-label={`Open player: ${song} by ${artist}`}>
                <span className="jd-display">{song}</span>
                <span>{artist}</span>
              </button>
            )}
            <button
              type="button"
              className={`jd-pressable ${styles.ring}`}
              onClick={isMobile ? () => onExpandedChange(true) : togglePlay}
              aria-label={isMobile ? "Open player" : playing ? "Pause" : "Play"}
            >
              <svg viewBox="0 0 36 36" aria-hidden="true">
                <circle cx="18" cy="18" r="16.5" pathLength={100} strokeDasharray={`${Number.isFinite(progress) ? progress : 0} 100`} />
              </svg>
              {playing
                ? <Pause size={12} strokeWidth={0} fill="currentColor" />
                : <Play size={12} strokeWidth={0} fill="currentColor" />}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
