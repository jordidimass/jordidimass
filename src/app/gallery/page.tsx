import type { Metadata } from "next";
import { preconnect } from "react-dom";
import GalleryClient from "./GalleryClient";
import GalleryGrid from "./GalleryGrid";
import { getGalleryImages, type GalleryImage } from "@/lib/gallery";
import { firstLook } from "@/lib/firstLook";
import { ogCardUrl, OG_WIDTH, OG_HEIGHT, GALLERY_WORKER_URL } from "@/lib/galleryLoader";

export const revalidate = 300;

const SITE_URL = "https://www.jordidimass.com";
const DESCRIPTION = "A collection of photography and visual work.";

export async function generateMetadata(): Promise<Metadata> {
  const images = await getGalleryImages();
  const card = images.length ? ogCardUrl(images[0]) : null;
  return {
    title: "Gallery",
    description: DESCRIPTION,
    alternates: { canonical: `${SITE_URL}/gallery` },
    openGraph: {
      type: "website",
      title: "Gallery | Jordi Dimas",
      description: DESCRIPTION,
      url: `${SITE_URL}/gallery`,
      siteName: "Jordi Dimas",
      images: card
        ? [{ url: card, width: OG_WIDTH, height: OG_HEIGHT, alt: "Gallery", type: "image/jpeg" }]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: "Gallery | Jordi Dimas",
      description: DESCRIPTION,
      images: card ? [card] : undefined,
    },
  };
}

const forPreview = ({ key, url, width, height, blurDataURL, widths, version }: GalleryImage): GalleryImage =>
  ({ key, url, width, height, blurDataURL, widths, version });

export default async function GalleryPage() {
  const images = await getGalleryImages();
  const look = await firstLook(images[0]);
  if (GALLERY_WORKER_URL) preconnect(GALLERY_WORKER_URL);

  return (
    <div className="jd-page jd-page-photos min-h-dvh">
      <h1 className="jd-display jd-page-title jd-focus">gallery</h1>
      <div>
        {images.length > 0 ? (
          <GalleryClient images={images.map(forPreview)}>
            <GalleryGrid images={images} look={look} />
          </GalleryClient>
        ) : (
          <p className="text-brand-muted">no images yet</p>
        )}
      </div>
    </div>
  );
}
