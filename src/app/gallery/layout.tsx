import { getGalleryImages } from "@/lib/gallery";
import GalleryFrame from "./GalleryFrame";

export default async function GalleryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const images = await getGalleryImages();
  return <GalleryFrame images={images}>{children}</GalleryFrame>;
}
