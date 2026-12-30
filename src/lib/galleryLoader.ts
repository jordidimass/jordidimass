import type { ImageLoaderProps } from "next/image";

export const GALLERY_WORKER_URL = (process.env.NEXT_PUBLIC_GALLERY_WORKER_URL ?? "").trim();

export const GALLERY_WIDTHS = [640, 828, 1280, 1920, 2560, 3200] as const;

function snapWidth(requested: number): number {
  for (const width of GALLERY_WIDTHS) {
    if (width >= requested) return width;
  }
  return GALLERY_WIDTHS[GALLERY_WIDTHS.length - 1];
}

/** Served by src/app/photo/[width]/[key]/route.ts. */
const OWN_ORIGIN = "/photo";

export function variantUrl(key: string, width: number, version?: string, base = `${GALLERY_WORKER_URL}/v`): string {
  const snapped = snapWidth(width);
  const suffix = version ? `?v=${version}` : "";
  return `${base}/${snapped}/${encodeURIComponent(key)}${suffix}`;
}

/**
 * `first` is for the photograph a page opens on: it comes through this site's
 * own origin, so it doesn't wait for a second connection to be set up.
 */
export function pictureSources(
  img: { key: string; url: string; widths?: number[]; version?: string },
  cap: number = Infinity,
  first = false,
) {
  if (!GALLERY_WORKER_URL || (img.widths?.length ?? 0) === 0) {
    return { src: img.url, srcSet: undefined as string | undefined };
  }
  const at = (width: number) => variantUrl(img.key, width, img.version, first ? OWN_ORIGIN : undefined);
  const srcSet = GALLERY_WIDTHS.filter((width) => width <= cap)
    .map((width) => `${at(width)} ${width}w`)
    .join(", ");
  const src = at(cap === Infinity ? 1280 : 640);
  return { src, srcSet };
}

/**
 * Resolves an R2 key to a derived-variant URL on the gallery worker.
 *
 * Returning a URL from a custom loader makes Next build the srcset itself and
 * skip /_next/image entirely — so the browser picks by viewport and DPR, and
 * no Vercel optimizer quota is consumed.
 */
export function galleryLoader({ src, width }: ImageLoaderProps): string {
  if (!GALLERY_WORKER_URL) return src;
  const [key, version, capRaw] = src.split("\u0000");
  const cap = capRaw ? Number(capRaw) : 0;
  const snapped = snapWidth(cap ? Math.min(width, cap) : width);
  const suffix = version ? `?v=${version}` : "";
  return `${GALLERY_WORKER_URL}/v/${snapped}/${encodeURIComponent(key)}${suffix}`;
}

/** The same, through this site's own origin: for the photograph a page opens on. */
export function firstPhotoLoader(props: ImageLoaderProps): string {
  return galleryLoader(props).replace(`${GALLERY_WORKER_URL}/v/`, `${OWN_ORIGIN}/`);
}

export function originalUrl(key: string): string {
  if (!GALLERY_WORKER_URL) return key;
  return `${GALLERY_WORKER_URL}/image/${encodeURIComponent(key)}`;
}

/**
 * Picks the source strategy from what the worker actually advertises, so the
 * rollout is safe in any order: before the worker exposes /v/ and derive.mjs
 * has published a manifest, `widths` is absent and we serve the original the
 * old way rather than requesting variants that would 404.
 */
export function imageSource(
  img: {
    key: string;
    url: string;
    widths?: number[];
    version?: string;
  },
  maxWidth?: number,
  first = false,
) {
  if ((img.widths?.length ?? 0) === 0) {
    return { src: img.url, unoptimized: true } as const;
  }
  const parts = [img.key, img.version ?? ""];
  if (maxWidth) parts.push(String(maxWidth));
  return {
    loader: first ? firstPhotoLoader : galleryLoader,
    src: parts.join("\u0000"),
  } as const;
}

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

export function ogCardUrl(img: { key: string; og?: boolean; version?: string }): string | null {
  if (!GALLERY_WORKER_URL || !img.og) return null;
  const v = img.version ? `?v=${img.version}` : "";
  return `${GALLERY_WORKER_URL}/v/og/${encodeURIComponent(img.key)}${v}`;
}
