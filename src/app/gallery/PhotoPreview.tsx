"use client";

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { photoName, type GalleryImage } from "@/lib/gallery";
import DownloadButton from "./[slug]/DownloadButton";
import PhotoView from "./[slug]/PhotoView";

const PREVIEW_CLOSE_MS = 420;
const OPEN_MS = 700;
const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

type Props = {
  images: GalleryImage[];
  index: number;
  swap: "next" | "prev" | null;
  closing: boolean;
  onNavigate: (delta: 1 | -1) => void;
  onClose: () => void;
};

function isStill() {
  return document.documentElement.dataset.motion === "off"
    || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function tileOf(index: number) {
  return document.querySelector<HTMLElement>(`[data-gallery-index="${index}"]`);
}

function overTile(photo: HTMLElement, index: number) {
  const tile = tileOf(index)?.getBoundingClientRect();
  if (!tile || !tile.width || tile.bottom < 0 || tile.top > window.innerHeight) return null;
  const at = photo.getBoundingClientRect();
  return `translate(${tile.left - at.left}px, ${tile.top - at.top}px) scale(${tile.width / at.width})`;
}

export default function PhotoPreview({ images, index, swap, closing, onNavigate, onClose }: Props) {
  const image = images[index];
  const name = photoName(image.key);
  const rootRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const indexRef = useRef(index);
  indexRef.current = index;
  const swipe = useRef<{ x: number; y: number } | null>(null);

  useLayoutEffect(() => {
    rootRef.current?.focus({ preventScroll: true });
    const photo = photoRef.current;
    const from = photo && !isStill() ? overTile(photo, indexRef.current) : null;
    const growing = photo && from ? photo.animate([{ transform: from }, { transform: "none" }], { duration: OPEN_MS, easing: EASE }) : null;
    return () => {
      growing?.cancel();
      tileOf(indexRef.current)?.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const photo = photoRef.current;
    if (!closing || !photo || isStill()) return;
    const to = overTile(photo, indexRef.current);
    const end = to ? { transform: to } : { opacity: 0, filter: "blur(16px)" };
    photo.animate([{}, end], { duration: PREVIEW_CLOSE_MS, easing: EASE, fill: "forwards" });
  }, [closing]);

  useEffect(() => {
    const gallery = document.title;
    return () => {
      document.title = gallery;
    };
  }, []);

  useEffect(() => {
    document.title = `${name} — gallery | Jordi Dimas`;
  }, [name]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (!(e.target instanceof Element) || !e.target.closest('.jd-nav a[href="/gallery"]')) return;
      e.preventDefault();
      onClose();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [onClose]);

  return (
    <div
      ref={rootRef}
      data-photo-preview
      data-closing={closing ? "true" : undefined}
      role="dialog"
      aria-label={name}
      tabIndex={-1}
      className="jd-photo jd-peek"
      style={{ "--letters": name.length } as CSSProperties}
      onClick={(e) => {
        if (!(e.target as Element).closest("button")) onClose();
      }}
      onPointerDown={(e) => {
        if (e.pointerType !== "mouse") swipe.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const start = swipe.current;
        swipe.current = null;
        if (!start) return;
        const dx = e.clientX - start.x;
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(e.clientY - start.y)) return;
        onNavigate(dx < 0 ? 1 : -1);
      }}
    >
      <div aria-hidden className="jd-peek-veil" />

      <h2 key={name} className="jd-display jd-photo-title jd-focus" data-swap={swap ?? "open"}>
        {name}
      </h2>

      <div className="jd-photo-frame">
        <div
          key={image.key}
          ref={photoRef}
          className={`jd-peek-photo ${swap ? `photo-swap-${swap}` : ""}`}
        >
          <PhotoView image={image} alt={name} first={false} />
        </div>
      </div>

      <div className="jd-photo-bar">
        <button type="button" onClick={onClose} aria-label="close" className="jd-pressable jd-corner jd-photo-back">
          <X className="jd-photo-icon" strokeWidth={1.75} aria-hidden />
        </button>
        <div className="jd-photo-steps">
          <button type="button" data-dir="prev" onClick={() => onNavigate(-1)} aria-label="previous photograph" className="photo-nudge jd-photo-step">
            <ArrowLeft className="jd-photo-icon" strokeWidth={1.75} aria-hidden />
          </button>
          <button type="button" data-dir="next" onClick={() => onNavigate(1)} aria-label="next photograph" className="photo-nudge jd-photo-step">
            <ArrowRight className="jd-photo-icon" strokeWidth={1.75} aria-hidden />
          </button>
        </div>
        <span className="jd-photo-count">
          {index + 1} / {images.length}
        </span>
        <DownloadButton url={image.url} filename={image.key} />
      </div>
    </div>
  );
}
