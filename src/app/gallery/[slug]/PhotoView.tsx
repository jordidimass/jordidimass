"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import { imageSource } from "@/lib/galleryLoader";
import { FALLBACK_WIDTH, FALLBACK_HEIGHT, type GalleryImage } from "@/lib/gallery";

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
      sizes={`(max-width: 767px) min(calc(100vw - 40px), calc((100vh - 280px) * ${ratio})), min(1440px, 92vw, calc((100vh - 200px) * ${ratio}))`}
      priority
      fetchPriority="high"
      placeholder={image.blurDataURL ? "blur" : "empty"}
      blurDataURL={image.blurDataURL}
      style={{ "--ratio": ratio } as CSSProperties}
      // Sized from its proportions, so its place is kept before it arrives.
      className="h-auto w-[min(1440px,calc(100vw-2.5rem),calc((100dvh-17.5rem)*var(--ratio)))] rounded-[4px] sm:w-[min(1440px,calc(100vw-4rem),calc((100dvh-17.5rem)*var(--ratio)))] md:w-[min(1440px,calc(100vw-4rem),calc((100dvh-12.5rem)*var(--ratio)))]"
    />
  );
}
