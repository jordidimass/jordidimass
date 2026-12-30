"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import MusicLine from "@/components/ui/MusicLine";
import { TRACKS, TRACK_ORDER } from "@/config/music";

const FloatingTerminal = dynamic(() => import("@/components/ui/FloatingTerminal"), {
  ssr: false,
});

export default function RouteScopedFloatingTerminal() {
  const pathname = usePathname();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [ready, setReady] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [openPlayer, setOpenPlayer] = useState(false);
  const [openTerminal, setOpenTerminal] = useState(false);
  const onMounted = useCallback(() => {
    setMounted(true);
    setOpenPlayer(false);
    setOpenTerminal(false);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 2500);
    return () => window.clearTimeout(id);
  }, []);

  if (pathname === "/matrix") return null;

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setReady(true);
    if (!audio.paused) {
      audio.pause();
      setPlaying(false);
      return;
    }
    if (!audio.src) audio.src = TRACKS[TRACK_ORDER[0]].src;
    setPlaying(true);
    audio.play().catch(() => setPlaying(false));
  };

  return (
    <>
      <audio ref={audioRef} preload="none" />
      {!mounted && (
        <button
          type="button"
          onPointerEnter={() => setReady(true)}
          onFocus={() => setReady(true)}
          onClick={() => {
            setOpenTerminal(true);
            setReady(true);
          }}
          className="jd-pressable jd-corner right-3.5 z-50 jd-wide-only"
          style={{ color: "var(--color-ember)", lineHeight: 0 }}
          aria-label="Toggle terminal"
        >
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="4 17 10 11 4 5" />
            <line x1="12" x2="20" y1="19" y2="19" />
          </svg>
        </button>
      )}
      {!mounted && (
        <MusicLine
          trackKey={TRACK_ORDER[0]}
          playing={playing}
          progress={0}
          onToggle={toggle}
          onOpen={() => {
            setOpenPlayer(true);
            setReady(true);
          }}
        />
      )}
      {ready && <FloatingTerminal audioRef={audioRef} openPlayer={openPlayer} openTerminal={openTerminal} onMounted={onMounted} />}
    </>
  );
}
