import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { preconnect } from "react-dom";
import { getGalleryImages, slugFromKey } from "@/lib/gallery";
import { ogCardUrl, OG_WIDTH, OG_HEIGHT, GALLERY_WORKER_URL } from "@/lib/galleryLoader";

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const images = await getGalleryImages();
  return images.map((img) => ({ slug: slugFromKey(img.key) }));
}

const SITE_URL = "https://www.jordidimass.com";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const images = await getGalleryImages();
  const image = images.find((img) => slugFromKey(img.key) === slug);
  if (!image) return { title: `${slug} — gallery` };

  const title = label(image.key);
  const description = `${title} — photography by Jordi Dimas.`;
  const url = `${SITE_URL}/gallery/${slug}`;
  const card = ogCardUrl(image);

  return {
    title: `${title} — gallery`,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title,
      description,
      url,
      siteName: "Jordi Dimas",
      images: card
        ? [{ url: card, width: OG_WIDTH, height: OG_HEIGHT, alt: title, type: "image/jpeg" }]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: card ? [card] : undefined,
    },
  };
}

function label(key: string): string {
  return key.replace(/\.[^.]+$/, "");
}

export default async function ImagePage({ params }: Props) {
  const { slug } = await params;
  const images = await getGalleryImages();
  const index = images.findIndex((img) => slugFromKey(img.key) === slug);

  if (index === -1) notFound();

  if (GALLERY_WORKER_URL) preconnect(GALLERY_WORKER_URL);
  return null;
}
