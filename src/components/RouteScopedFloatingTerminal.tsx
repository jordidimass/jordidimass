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
  const onMounted = useCallback(() => {
    setMounted(true);
    setOpenPlayer(false);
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
      {ready && <FloatingTerminal audioRef={audioRef} openPlayer={openPlayer} onMounted={onMounted} />}
    </>
  );
}
