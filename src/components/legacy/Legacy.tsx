"use client";

import dynamic from "next/dynamic";
import { useEdition } from "@/hooks/useEdition";

const PAGES = {
  home: dynamic(() => import("./LegacyHome"), { ssr: false }),
  about: dynamic(() => import("./LegacyAbout"), { ssr: false }),
};

export default function Legacy({ page }: { page: keyof typeof PAGES }) {
  const Page = PAGES[page];
  return useEdition() === "legacy" ? <Page /> : null;
}
