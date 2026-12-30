"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { slugFromKey, type GalleryImage } from "@/lib/gallery";
import DownloadButton from "./DownloadButton";
import PhotoView from "./PhotoView";

type Dir = "next" | "prev";

function label(key: string) {
  return key.replace(/\.[^.]+$/, "");
}

function indexFromPath(images: GalleryImage[], pathname: string) {
  const slug = decodeURIComponent(pathname.split("/").filter(Boolean).pop() ?? "");
  return images.findIndex((img) => slugFromKey(img.key) === slug);
}

export default function PhotoStage({ images }: { images: GalleryImage[] }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const photoRef = useRef<HTMLDivElement>(null);
  const latest = useRef<string | null>(null);
  const fromBrowser = useRef(false);
  const indexRef = useRef(0);
  const [frameWidth, setFrameWidth] = useState<number | null>(null);
  const [swap, setSwap] = useState<Dir | null>(null);
  const [pressed, setPressed] = useState<Dir | null>(null);
  const pressedTimer = useRef<number | null>(null);
  const [index, setIndex] = useState(() => Math.max(0, indexFromPath(images, pathname)));
  indexRef.current = index;

  const image = images[index];
  const [opened] = useState(image?.key);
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

  useLayoutEffect(() => {
    const photo = photoRef.current;
    const img = photo?.querySelector("img");
    if (!photo) return;
    const measure = () => {
      const node = photo.querySelector("img");
      const width = node?.getBoundingClientRect().width ?? 0;
      if (width > 0) setFrameWidth(width);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(photo);
    if (img) {
      ro.observe(img);
      img.addEventListener("load", measure);
    }
    return () => {
      ro.disconnect();
      img?.removeEventListener("load", measure);
    };
  }, [image?.key]);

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
    const reduce = document.documentElement.getAttribute("data-motion") === "off"
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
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

  const frameStyle = frameWidth ? { width: frameWidth } : undefined;
  const alt = label(image.key);

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col overflow-hidden">
      <div className="shrink-0 px-8">
      <nav
        className="mx-auto grid w-full max-w-4xl grid-cols-[1fr_auto_1fr] items-center pb-3 pt-6"
        aria-label="Photograph"
      >
          <Link
            href="/gallery"
            data-dir="back"
            className="photo-nudge justify-self-start text-xs tracking-widest text-brand-muted lowercase focus-visible:text-brand-accent focus-visible:outline-none"
          >
            ← gallery
          </Link>
          <span className="px-4 text-xs tabular-nums text-brand-muted">
            {index + 1} / {images.length}
          </span>
          <div className="flex items-center justify-end gap-5">
            {prevIndex !== null ? (
              <Link
                href={`/gallery/${slugFromKey(images[prevIndex].key)}`}
                scroll={false}
                data-dir="prev"
                data-pressed={pressed === "prev" ? "true" : undefined}
                style={pressed === "prev" ? { transform: "scale(0.97)" } : undefined}
                aria-label="prev photograph"
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  press("prev");
                }}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  go(prevIndex, "prev");
                }}
                className="photo-nudge text-xs tracking-widest text-brand-muted lowercase focus-visible:text-brand-accent focus-visible:outline-none"
              >
                ← prev
              </Link>
            ) : (
              <span className="text-xs tracking-widest text-brand-muted/30 lowercase" aria-hidden>
                ← prev
              </span>
            )}
            {nextIndex !== null ? (
              <Link
                href={`/gallery/${slugFromKey(images[nextIndex].key)}`}
                scroll={false}
                data-dir="next"
                data-pressed={pressed === "next" ? "true" : undefined}
                style={pressed === "next" ? { transform: "scale(0.97)" } : undefined}
                aria-label="next photograph"
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  press("next");
                }}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  go(nextIndex, "next");
                }}
                className="photo-nudge text-xs tracking-widest text-brand-muted lowercase focus-visible:text-brand-accent focus-visible:outline-none"
              >
                next →
              </Link>
            ) : (
              <span className="text-xs tracking-widest text-brand-muted/30 lowercase" aria-hidden>
                next →
              </span>
            )}
          </div>
      </nav>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center px-5 pb-24 sm:px-8 md:pb-4">
        <div className="flex max-h-full w-full max-w-[1440px] flex-col items-center">
          <div ref={photoRef} className="flex min-h-0 w-full items-center justify-center">
            <div key={image.key} className={`flex w-fit max-w-full ${swap ? `photo-swap-${swap}` : ""}`}>
              <PhotoView image={image} alt={alt} first={image.key === opened} />
            </div>
          </div>

          <footer
            className="mt-3 flex max-w-full shrink-0 items-center justify-center gap-3"
            style={frameStyle}
          >
            <p className="text-balance text-center text-sm font-light tracking-widest text-brand-text lowercase">
              {alt}
            </p>
            <DownloadButton url={image.url} filename={image.key} />
          </footer>
        </div>
      </div>
    </div>
  );
}
