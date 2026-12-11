"use client";

import { useEffect, useLayoutEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { slugFromKey, FALLBACK_WIDTH, FALLBACK_HEIGHT, type GalleryImage } from "@/lib/gallery";
import { pictureSources } from "@/lib/galleryLoader";

const PREVIEW_WASH = 0.5;
const PREVIEW_OUT_MS = 150;

const pictureColors = new Map<string, string>();

function usePictureColor(src: string | undefined): string | null {
  const [color, setColor] = useState<string | null>(src ? pictureColors.get(src) ?? null : null);

  useEffect(() => {
    if (!src) return;
    const cached = pictureColors.get(src);
    if (cached) {
      setColor(cached);
      return;
    }
    let cancelled = false;
    const img = document.createElement("img");
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const size = 12;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx || cancelled) return;
      ctx.drawImage(img, 0, 0, size, size);
      const { data } = ctx.getImageData(0, 0, size, size);
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 16) continue;
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        n++;
      }
      if (!n || cancelled) return;
      const next = `rgb(${Math.round(r / n)} ${Math.round(g / n)} ${Math.round(b / n)})`;
      pictureColors.set(src, next);
      setColor(next);
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  return src ? color : null;
}

function label(key: string): string {
  return key.replace(/\.[^.]+$/, "");
}

async function downloadImage(url: string, filename: string) {
  const response = await fetch(url);
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

const DownloadIcon = (
  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3v13M7 11l5 5 5-5M5 21h14" />
  </svg>
);

const OpenPageIcon = (
  <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3" />
  </svg>
);

function motionOff() {
  return document.documentElement.dataset.motion === "off";
}

/**
 * Fades below-fold tiles in as they scroll into view.
 *
 * The first screenful is never held back: each tile paints straight from the
 * prerendered HTML with its blur placeholder, and the image swaps in the
 * moment it arrives. Gating the screen on every image decoding meant the
 * slowest request decided when anything showed up at all.
 */
function useGalleryReveal(gridRef: React.RefObject<HTMLDivElement | null>, count: number) {
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (document.documentElement.getAttribute("data-motion") === "off") return;

    const tiles = [...grid.querySelectorAll<HTMLElement>("[data-gallery-tile]")];
    const viewport = window.innerHeight;
    const deferred = tiles.filter((el) => el.getBoundingClientRect().top >= viewport * 1.2);
    for (const el of deferred) el.setAttribute("data-pending", "");

    let io: IntersectionObserver | undefined;
    if (deferred.length) {
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            (e.target as HTMLElement).removeAttribute("data-pending");
            io?.unobserve(e.target);
          }
        },
        { rootMargin: "200px" }
      );
      deferred.forEach((el) => io!.observe(el));
    }

    return () => io?.disconnect();
  }, [gridRef, count]);
}

function PreviewImage({
  image,
  sizes,
  className,
  style,
  onLoad,
}: {
  image: GalleryImage;
  sizes: string;
  className: string;
  style?: React.CSSProperties;
  onLoad?: () => void;
}) {
  const source = pictureSources(image);
  return (
    <img
      alt={label(image.key)}
      src={source.src}
      srcSet={source.srcSet}
      sizes={sizes}
      width={image.width ?? FALLBACK_WIDTH}
      height={image.height ?? FALLBACK_HEIGHT}
      fetchPriority="high"
      decoding="async"
      onLoad={onLoad}
      className={className}
      style={{
        ...style,
        backgroundImage: image.blurDataURL ? `url("${image.blurDataURL}")` : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    />
  );
}

export default function GalleryClient({
  images,
  children,
}: {
  images: GalleryImage[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<number | null>(null);
  const [closing, setClosing] = useState(false);
  const [loadedUrls, setLoadedUrls] = useState<Set<string>>(new Set());
  const [downloading, setDownloading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);
  useGalleryReveal(gridRef, images.length);

  const selectedImage = selected === null ? null : images[selected];
  const pictureColor = usePictureColor(selectedImage?.blurDataURL);
  const imageLoaded = selectedImage ? loadedUrls.has(selectedImage.url) : false;
  const [swap, setSwap] = useState<"next" | "prev" | null>(null);

  useEffect(() => setMounted(true), []);
  useEffect(() => () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
  }, []);

  const markLoaded = useCallback((url: string) => {
    setLoadedUrls((prev) => new Set(prev).add(url));
  }, []);

  const navigate = useCallback((delta: 1 | -1) => {
    setSwap(delta > 0 ? "next" : "prev");
    setSelected((c) => (c === null ? null : (c + delta + images.length) % images.length));
  }, [images.length]);

  const requestClose = useCallback(() => {
    if (motionOff()) {
      setSelected(null);
      setClosing(false);
      return;
    }
    setClosing(true);
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      setSelected(null);
      setClosing(false);
    }, PREVIEW_OUT_MS);
  }, []);

  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onSwipeStart = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") return;
    swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onSwipeEnd = (e: React.PointerEvent) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
    navigate(dx < 0 ? 1 : -1);
  };

  // Prefetch the image page as soon as a modal opens so the Link is instant
  useEffect(() => {
    if (selectedImage) {
      router.prefetch(`/gallery/${slugFromKey(selectedImage.key)}`);
    }
  }, [selectedImage, router]);

  // Keyboard navigation
  useEffect(() => {
    if (selected === null) return;
    const key = images[selected].key;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") requestClose();
      if (e.key === "ArrowLeft") navigate(-1);
      if (e.key === "ArrowRight") navigate(1);
      if (e.key === "Enter" && !e.repeat) {
        const target = e.target;
        if (target instanceof Element && target.closest("[data-photo-preview] button, [data-photo-preview] a, input, textarea")) return;
        e.preventDefault();
        document.body.style.overflow = "";
        router.push(`/gallery/${slugFromKey(key)}`);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected, navigate, images, router, requestClose]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (selected !== null) {
      document.body.style.overflow = "hidden";
      return () => { document.body.style.overflow = ""; };
    }
    return undefined;
  }, [selected]);

  async function handleDownload() {
    if (!selectedImage || downloading) return;
    setDownloading(true);
    try {
      // Always the untouched original, never a derived variant.
      await downloadImage(selectedImage.url, selectedImage.key);
    } finally {
      setDownloading(false);
    }
  }

  const actionButtons = selectedImage && (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={handleDownload}
        disabled={downloading}
        className="jd-pressable flex h-8 w-8 items-center justify-center text-brand-muted transition-colors duration-150 ease-out hover:text-brand-accent group-hover:text-brand-accent disabled:opacity-40"
        aria-label="download"
      >
        {DownloadIcon}
      </button>
      <Link
        href={`/gallery/${slugFromKey(selectedImage.key)}`}
        onClick={() => { document.body.style.overflow = ""; }}
        className="jd-pressable flex h-8 w-8 items-center justify-center text-brand-muted transition-colors duration-150 ease-out hover:text-brand-accent group-hover:text-brand-accent"
        aria-label="open image page"
      >
        {OpenPageIcon}
      </Link>
    </div>
  );

  return (
    <>
      <div
        ref={gridRef}
        onClick={(event) => {
          const tile = (event.target as HTMLElement).closest<HTMLElement>("[data-gallery-index]");
          if (!tile) return;
          const index = Number(tile.dataset.galleryIndex);
          if (Number.isNaN(index)) return;
          setSwap(null);
          setClosing(false);
          setSelected(index);
        }}
      >
        {children}
      </div>

      {mounted && selectedImage && createPortal(
        <div
          data-photo-preview
          data-closing={closing ? "true" : undefined}
          className="jd-preview fixed inset-0 z-[90] flex flex-col backdrop-blur-2xl transition-[background-color] duration-200 ease-out"
          style={{
            backgroundColor: pictureColor
              ? `rgb(from ${pictureColor} r g b / ${PREVIEW_WASH})`
              : "rgb(0 0 0 / 0.4)",
          }}
          onClick={requestClose}
        >
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-black/40" />
          <button
            type="button"
            onClick={requestClose}
            className="jd-pressable absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center text-lg leading-none text-brand-text transition-colors duration-150 ease-out hover:text-brand-accent"
            aria-label="close"
          >
            ✕
          </button>

          <div
            className="jd-preview-pop relative z-[1] flex flex-1 flex-col md:hidden"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={onSwipeStart}
            onPointerUp={onSwipeEnd}
          >
            <div className="flex flex-1 items-center justify-center overflow-hidden px-4 pb-4 pt-14">
              <div key={selectedImage.url} className={swap ? `photo-swap-${swap}` : undefined}>
                <PreviewImage
                  image={selectedImage}
                  sizes="100vw"
                  className="max-h-full w-full rounded-[4px] object-contain"
                  style={{ maxHeight: "calc(100dvh - 160px)" }}
                />
              </div>
            </div>
            <div className="flex items-center justify-between px-8 pb-10">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="jd-pressable flex h-10 w-10 items-center justify-center text-2xl text-brand-text"
                aria-label="previous"
              >
                <span data-dir="prev" className="photo-nudge leading-none">←</span>
              </button>
              <div className="group flex flex-col items-center gap-2 text-center">
                <p className="text-sm font-light tracking-widest text-brand-text lowercase transition-colors duration-150 ease-out group-hover:text-brand-accent">
                  {label(selectedImage.key)}
                </p>
                <p className="text-xs tabular-nums text-brand-muted transition-colors duration-150 ease-out group-hover:text-brand-accent">
                  {selected! + 1} / {images.length}
                </p>
                <div className="mt-1">{actionButtons}</div>
              </div>
              <button
                type="button"
                onClick={() => navigate(1)}
                className="jd-pressable flex h-10 w-10 items-center justify-center text-2xl text-brand-text"
                aria-label="next"
              >
                <span data-dir="next" className="photo-nudge leading-none">→</span>
              </button>
            </div>
          </div>

          <div className="relative z-[1] hidden flex-1 items-center justify-center md:flex">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); navigate(-1); }}
              className="jd-pressable absolute bottom-0 left-3 top-0 z-10 my-auto flex h-10 w-10 items-center justify-center text-2xl text-brand-text"
              aria-label="previous"
            >
              <span data-dir="prev" className="photo-nudge leading-none">←</span>
            </button>

            <div
              className="jd-preview-pop relative flex flex-col items-center"
              style={{ width: "calc(100vw - 120px)", maxHeight: "100vh", padding: "20px 0" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div key={selectedImage.url} className={swap ? `photo-swap-${swap}` : undefined}>
                <PreviewImage
                  image={selectedImage}
                  sizes="80vw"
                  onLoad={() => markLoaded(selectedImage.url)}
                  className="max-w-full rounded-[4px] object-contain"
                  style={{ maxHeight: "calc(100vh - 72px)" }}
                />
              </div>
              {!imageLoaded && !selectedImage.blurDataURL && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-muted/30 border-t-brand-muted" />
                </div>
              )}
              <div className="group mt-3 flex items-center gap-4">
                <p className="text-center text-sm font-light tracking-widest text-brand-text lowercase transition-colors duration-150 ease-out group-hover:text-brand-accent">
                  {label(selectedImage.key)}
                  <span className="ml-4 tabular-nums text-brand-muted transition-colors duration-150 ease-out group-hover:text-brand-accent">
                    {selected! + 1} / {images.length}
                  </span>
                </p>
                {actionButtons}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); navigate(1); }}
              className="jd-pressable absolute bottom-0 right-3 top-0 z-10 my-auto flex h-10 w-10 items-center justify-center text-2xl text-brand-text"
              aria-label="next"
            >
              <span data-dir="next" className="photo-nudge leading-none">→</span>
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
