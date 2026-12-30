"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, LayoutGrid } from "lucide-react";
import { slugFromKey, type GalleryImage } from "@/lib/gallery";
import DownloadButton from "./DownloadButton";
import PhotoView, { previewed } from "./PhotoView";

type Dir = "next" | "prev";

function isStill() {
  return document.documentElement.getAttribute("data-motion") === "off"
    || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function label(key: string) {
  return key.replace(/\.[^.]+$/, "").normalize("NFC");
}

function indexFromPath(images: GalleryImage[], pathname: string) {
  const slug = decodeURIComponent(pathname.split("/").filter(Boolean).pop() ?? "");
  return images.findIndex((img) => slugFromKey(img.key) === slug);
}

export default function PhotoStage({ images }: { images: GalleryImage[] }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const latest = useRef<string | null>(null);
  const fromBrowser = useRef(false);
  const indexRef = useRef(0);
  const [swap, setSwap] = useState<Dir | null>(null);
  const [pressed, setPressed] = useState<Dir | null>(null);
  const pressedTimer = useRef<number | null>(null);
  const [index, setIndex] = useState(() => Math.max(0, indexFromPath(images, pathname)));
  indexRef.current = index;

  const image = images[index];
  const [seen] = useState(() => previewed.has(image?.key));
  // One that was previewed is already here from its own address.
  const [opened] = useState(seen ? null : image?.key);
  const prevIndex = index > 0 ? index - 1 : null;
  const nextIndex = index < images.length - 1 ? index + 1 : null;

  useEffect(() => {
    const onPop = () => {
      fromBrowser.current = true;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (fromBrowser.current) {
      fromBrowser.current = false;
      latest.current = pathname;
    } else if (latest.current) {
      return;
    }
    const i = indexFromPath(images, pathname);
    if (i < 0 || i === indexRef.current) return;
    setSwap(i > indexRef.current ? "next" : "prev");
    setIndex(i);
  }, [pathname, images]);

  function go(next: number, dir: Dir) {
    const href = `/gallery/${slugFromKey(images[next].key)}`;
    fromBrowser.current = false;
    latest.current = href;
    setSwap(dir);
    setIndex(next);
    router.prefetch(href);
    router.push(href, { scroll: false });
  }

  useEffect(() => {
    if (prevIndex !== null) router.prefetch(`/gallery/${slugFromKey(images[prevIndex].key)}`);
    if (nextIndex !== null) router.prefetch(`/gallery/${slugFromKey(images[nextIndex].key)}`);
  }, [prevIndex, nextIndex, images, router]);

  useEffect(() => {
    if (!image) return;
    document.title = `${label(image.key)} — gallery | Jordi Dimas`;
  }, [image]);

  function press(dir: Dir) {
    if (isStill()) return;
    setPressed(dir);
    if (pressedTimer.current) window.clearTimeout(pressedTimer.current);
    pressedTimer.current = window.setTimeout(() => setPressed(null), 160);
  }

  useEffect(() => {
    return () => {
      if (pressedTimer.current) window.clearTimeout(pressedTimer.current);
    };
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (e.key === "ArrowRight" && nextIndex !== null) {
        e.preventDefault();
        press("next");
        go(nextIndex, "next");
      } else if (e.key === "ArrowLeft" && prevIndex !== null) {
        e.preventDefault();
        press("prev");
        go(prevIndex, "prev");
      } else if (e.key === "Escape") {
        router.push("/gallery", { scroll: false });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!image) return null;

  const alt = label(image.key);

  function step(dir: Dir, to: number | null) {
    const Arrow = dir === "prev" ? ArrowLeft : ArrowRight;
    const face = (
      <>
        <Arrow className="jd-photo-icon" strokeWidth={1.75} aria-hidden />
        <span className="jd-photo-word" aria-hidden>
          {dir === "prev" ? "← prev" : "next →"}
        </span>
      </>
    );
    if (to === null) {
      return <span className="jd-photo-step opacity-30" aria-hidden>{face}</span>;
    }
    return (
      <Link
        href={`/gallery/${slugFromKey(images[to].key)}`}
        scroll={false}
        data-dir={dir}
        data-pressed={pressed === dir ? "true" : undefined}
        style={pressed === dir ? { transform: "scale(0.97)" } : undefined}
        aria-label={`${dir} photograph`}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          press(dir);
        }}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          go(to, dir);
        }}
        className="photo-nudge jd-photo-step"
      >
        {face}
      </Link>
    );
  }

  return (
    <div className="jd-photo" style={{ "--letters": alt.length } as CSSProperties}>
      <h1 key={alt} className={`jd-display jd-photo-title ${seen && !swap ? "" : "jd-focus"}`} data-swap={swap ?? undefined}>
        {alt}
      </h1>

      <div key={image.key} className={`jd-photo-frame ${swap ? `photo-swap-${swap}` : ""}`}>
        <PhotoView image={image} alt={alt} first={image.key === opened} />
      </div>

      <nav className="jd-photo-bar" aria-label="Photograph">
        <Link href="/gallery" data-dir="back" aria-label="all photographs" className="photo-nudge jd-corner jd-photo-back">
          <LayoutGrid className="jd-photo-icon" strokeWidth={1.75} aria-hidden />
          <span className="jd-photo-word" aria-hidden>← gallery</span>
        </Link>
        <div className="jd-photo-steps">
          {step("prev", prevIndex)}
          {step("next", nextIndex)}
        </div>
        <span className="jd-photo-count">
          {index + 1} / {images.length}
        </span>
        <DownloadButton url={image.url} filename={image.key} />
      </nav>
    </div>
  );
}
