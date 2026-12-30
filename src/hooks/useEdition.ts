"use client";

import { useSyncExternalStore } from "react";
import { currentEdition, subscribeEdition, type Edition } from "@/lib/edition";

export function useEdition(): Edition {
  return useSyncExternalStore(subscribeEdition, currentEdition, () => "spectral");
}
