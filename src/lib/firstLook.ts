import { GALLERY_WORKER_URL, variantUrl } from "@/lib/galleryLoader";
import type { GalleryImage } from "@/lib/gallery";

const WIDTH = 440;
const QUALITY = 40;

export async function firstLook(image: GalleryImage | undefined): Promise<string | undefined> {
  if (!image || !GALLERY_WORKER_URL || !image.widths?.length) return undefined;
  try {
    const res = await fetch(variantUrl(image.key, 640, image.version), { cache: "force-cache" });
    if (!res.ok) return undefined;
    const { default: sharp } = await import("sharp");
    const photo = sharp(Buffer.from(await res.arrayBuffer()));
    const { width, height } = await photo.metadata();
    const small = await photo
      .resize(WIDTH, Math.ceil((WIDTH * height) / width), { fit: "fill" })
      .webp({ quality: QUALITY, effort: 6 })
      .toBuffer();
    return `data:image/webp;base64,${small.toString("base64")}`;
  } catch {
    return undefined;
  }
}
