"use client";

import { usePathname } from "next/navigation";
import type { GalleryImage } from "@/lib/gallery";
import PhotoStage from "./[slug]/PhotoStage";

function isPhotoPath(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  return parts[0] === "gallery" && parts.length === 2;
}

export default function GalleryFrame({
  images,
  children,
}: {
  images: GalleryImage[];
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? "";
  return (
    <>
      {isPhotoPath(pathname) && <PhotoStage images={images} />}
      {children}
    </>
  );
}
