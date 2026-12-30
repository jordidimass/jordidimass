"use client";

import dynamic from "next/dynamic";
import { useSelectedLayoutSegment } from "next/navigation";
import type { GalleryImage } from "@/lib/gallery";

const PhotoStage = dynamic(() => import("./[slug]/PhotoStage"));

export default function GalleryFrame({
  images,
  children,
}: {
  images: GalleryImage[];
  children: React.ReactNode;
}) {
  const slug = useSelectedLayoutSegment();
  return (
    <>
      {slug ? <PhotoStage images={images} /> : null}
      {children}
    </>
  );
}
