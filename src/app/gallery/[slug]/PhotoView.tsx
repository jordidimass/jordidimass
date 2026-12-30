"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import { imageSource } from "@/lib/galleryLoader";
import { FALLBACK_WIDTH, FALLBACK_HEIGHT, type GalleryImage } from "@/lib/gallery";

/** Photographs already seen in the gallery's preview: their page has nothing to bring in. */
export const previewed = new Set<string>();

/** `first` is the photograph the page opened on. */
export default function PhotoView({ image, alt, first }: { image: GalleryImage; alt: string; first: boolean }) {
  const width = image.width ?? FALLBACK_WIDTH;
  const height = image.height ?? FALLBACK_HEIGHT;
  const ratio = (width / height).toFixed(4);

  return (
    <Image
      {...imageSource(image, undefined, first)}
      alt={alt}
      width={width}
      height={height}
      quality={92}
      sizes={`(max-width: 767px) calc(100vw - 48px), (max-width: 1023px) min(calc(100vw - 48px), calc((100vh - 240px) * ${ratio})), min(calc(100vw - 144px), calc((100vh - 146px) * ${ratio}))`}
      priority
      fetchPriority="high"
      placeholder={image.blurDataURL ? "blur" : "empty"}
      blurDataURL={image.blurDataURL}
      style={{ "--ratio": ratio } as CSSProperties}
      // Sized in globals.css from its proportions, so its place is kept before it arrives.
      className="jd-photo-image"
    />
  );
}
