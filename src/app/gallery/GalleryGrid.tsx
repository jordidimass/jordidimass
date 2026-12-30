import { preload } from "react-dom";
import type { CSSProperties } from "react";
import { columnStarts, FALLBACK_WIDTH, FALLBACK_HEIGHT, type GalleryImage } from "@/lib/gallery";
import { pictureSources } from "@/lib/galleryLoader";

function label(key: string): string {
  return key.replace(/\.[^.]+$/, "");
}

const GRID_MAX_WIDTH = 1280;
const GRID_SIZES = "(max-width: 640px) calc(100vw - 3rem), (max-width: 1024px) 50vw, 33vw";

export default function GalleryGrid({ images, look }: { images: GalleryImage[]; look?: string }) {
  const first = images[0];
  if (first) {
    const source = pictureSources(first, GRID_MAX_WIDTH, true);
    preload(source.src, {
      as: "image",
      imageSrcSet: source.srcSet,
      imageSizes: source.srcSet ? GRID_SIZES : undefined,
      fetchPriority: "high",
    });
  }

  const s2 = columnStarts(images, 2);
  const s3 = columnStarts(images, 3);
  const rowIn = (starts: number[], i: number) => {
    let start = 0;
    for (const s of starts) if (i >= s) start = s;
    return i - start;
  };
  const two = new Set(s2.slice(1));
  const three = new Set(s3.slice(1));

  return (
    <div
      data-gallery-grid
      className="columns-1 gap-4 space-y-4 sm:columns-2 lg:columns-3"
    >
      {images.map((img, index) => {
        const lcp = index === 0;
        const source = pictureSources(img, GRID_MAX_WIDTH, lcp);
        const preview = lcp ? look : undefined;
        const blur = preview ? undefined : img.blurDataURL;
        return (
          <div
            key={img.key}
            data-gallery-tile={index}
            data-lcp={lcp ? "" : undefined}
            className={`jd-tile group relative break-inside-avoid ${[
              two.has(index) ? "sm:max-lg:break-before-column" : "",
              three.has(index) ? "lg:break-before-column" : "",
            ].filter(Boolean).join(" ")}`}
            style={{
              "--jd-row": index,
              "--jd-row-2": rowIn(s2, index),
              "--jd-row-3": rowIn(s3, index),
              ...(lcp ? {} : { contentVisibility: "auto", containIntrinsicSize: "auto 320px" }),
            } as CSSProperties}
          >
            <div aria-hidden="true" className="jd-skeleton" />
            <div className="jd-tile-content">
              <button
                type="button"
                data-gallery-index={index}
                className="relative block w-full cursor-pointer overflow-hidden rounded-sm text-left"
              >
                {preview && (
                  <img
                    alt=""
                    aria-hidden="true"
                    src={preview}
                    width={img.width ?? FALLBACK_WIDTH}
                    height={img.height ?? FALLBACK_HEIGHT}
                    decoding="sync"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )}
                <img
                  alt={label(img.key)}
                  src={source.src}
                  srcSet={source.srcSet}
                  sizes={GRID_SIZES}
                  width={img.width ?? FALLBACK_WIDTH}
                  height={img.height ?? FALLBACK_HEIGHT}
                  loading={lcp ? "eager" : "lazy"}
                  fetchPriority={lcp ? "high" : "low"}
                  decoding={lcp ? "sync" : "async"}
                  className="relative h-auto w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  style={{
                    aspectRatio: `${img.width ?? FALLBACK_WIDTH} / ${img.height ?? FALLBACK_HEIGHT}`,
                    ...(blur ? {
                      backgroundImage: `url("${blur}")`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    } : {}),
                  }}
                />
                <div className="absolute inset-0 flex items-end bg-black/0 transition-colors duration-200 group-hover:bg-black/40">
                  <p className="jd-tile-name w-full truncate px-3 py-2 text-xs font-light tracking-widest text-[#E8E0D8] lowercase opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    {label(img.key)}
                  </p>
                </div>
              </button>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-sm opacity-0 shadow-[0_10px_28px_rgba(0,0,0,0.35),0_0_0_1px_rgba(245,245,245,0.08)] transition-opacity duration-200 group-hover:opacity-100"
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
