"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const START_MS = 1200;

export default function Tracker() {
  const pathname = usePathname() ?? "/";
  const path = useRef(pathname);
  const tracker = useRef<typeof import("@/lib/tracker") | null>(null);

  useEffect(() => {
    path.current = pathname;
    tracker.current?.enter(pathname);
  }, [pathname]);

  useEffect(() => {
    let timer = 0;
    const load = () => {
      timer = window.setTimeout(() => {
        void import("@/lib/tracker").then((module) => {
          tracker.current = module;
          module.start(path.current);
        });
      }, START_MS);
    };
    if (document.readyState === "complete") load();
    else window.addEventListener("load", load, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("load", load);
    };
  }, []);

  return null;
}
