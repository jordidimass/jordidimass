"use client";

import { useEffect } from "react";
import { MINE_KEY } from "@/lib/track";

export default function Mine() {
  useEffect(() => {
    try {
      localStorage.setItem(MINE_KEY, "1");
    } catch {
    }
  }, []);
  return null;
}
