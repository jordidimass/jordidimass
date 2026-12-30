"use client";

import dynamic from "next/dynamic";
import { useEdition } from "@/hooks/useEdition";

/** Three.js, the particles and the old pages are only fetched once someone asks for them. */
const PAGES = {
  home: dynamic(() => import("./LegacyHome"), { ssr: false }),
  about: dynamic(() => import("./LegacyAbout"), { ssr: false }),
};

/** The page as it was, shown in place of its [data-spectral] sibling. */
export default function Legacy({ page }: { page: keyof typeof PAGES }) {
  const Page = PAGES[page];
  return useEdition() === "legacy" ? <Page /> : null;
}
