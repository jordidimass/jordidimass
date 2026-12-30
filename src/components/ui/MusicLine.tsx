"use client";

import { useEffect, useState } from "react";
import { Play, Pause } from "lucide-react";
import { credits, type TrackKey } from "@/config/music";
import styles from "./music.module.css";

function usePageScrolls() {
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const measure = () => setScrolls(document.documentElement.scrollHeight > window.innerHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  return scrolls;
}

export default function MusicLine({ trackKey, playing, progress, onToggle, onOpen }: {
  trackKey: TrackKey;
  playing: boolean;
  progress: number;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const { artist, song } = credits(trackKey);
  const scrolls = usePageScrolls();
  return (
    <div data-spectral="">
      {scrolls && <div className={styles.falloff} aria-hidden="true" />}
      <div className={styles.player}>
        <div className={styles.line} data-player-line="">
          <button type="button" className={`jd-pressable ${styles.toggle}`} onClick={onToggle} aria-label={playing ? "Pause" : "Play"}>
            {playing
              ? <Pause size={14} strokeWidth={0} fill="currentColor" />
              : <Play size={14} strokeWidth={0} fill="currentColor" />}
          </button>
          <button type="button" className={styles.name} onClick={onOpen} aria-label={`Open player: ${song} by ${artist}`}>
            <span style={{ "--played": Number.isFinite(progress) ? progress / 100 : 0 } as React.CSSProperties}>
              {song} <i>{artist}</i>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
