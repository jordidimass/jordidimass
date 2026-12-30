import type { NextRequest } from "next/server";
import { GALLERY_WIDTHS, variantUrl } from "@/lib/galleryLoader";

const YEAR = 31536000;

/** A gallery variant on this site's own origin, for the photograph a page opens on. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ width: string; key: string }> },
) {
  const { width, key } = await params;
  const known = GALLERY_WIDTHS.find((candidate) => String(candidate) === width);
  if (!known) return new Response(null, { status: 404 });

  const version = request.nextUrl.searchParams.get("v") ?? undefined;
  const upstream = await fetch(
    variantUrl(decodeURIComponent(key), known, version && encodeURIComponent(version)),
    { cache: "force-cache", headers: { accept: "image/webp,image/*" } },
  );
  if (!upstream.ok) return new Response(null, { status: upstream.status });

  return new Response(upstream.body, {
    headers: {
      "content-type": upstream.headers.get("content-type") ?? "image/jpeg",
      // The version in the URL changes whenever the photograph does.
      "cache-control": version
        ? `public, max-age=${YEAR}, s-maxage=${YEAR}, immutable`
        : "public, max-age=300, s-maxage=300",
    },
  });
}
