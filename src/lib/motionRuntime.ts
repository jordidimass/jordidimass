"use client";

import { MotionGlobalConfig } from "motion/react";

export function setMotionSkipped(skipped: boolean) {
  MotionGlobalConfig.skipAnimations = skipped;
}

if (typeof document !== "undefined") {
  setMotionSkipped(document.documentElement.dataset.motion === "off");
}
