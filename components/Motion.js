"use client";

import { MotionConfig } from "framer-motion";

/** Respect the visitor's "reduce motion" setting for every framer-motion animation. */
export default function Motion({ children }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
