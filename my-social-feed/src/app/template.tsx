"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";

// App Router remounts templates on navigation. Keep this flag across
// mounts, and only update it after the first client commit.
let hasRenderedPage = false;

// Amble draws on a Phaser canvas; games run as widgets in frames.
const CANVAS_PATH = /^\/(?:amble|widgets)(?:\/|$)/;

export default function Template({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const [firstPath] = useState(() =>
    hasRenderedPage ? null : pathname,
  );

  useEffect(() => {
    hasRenderedPage = true;
  }, []);

  // Leave canvas surfaces and reduced-motion pages untouched.
  if (reducedMotion || !pathname || CANVAS_PATH.test(pathname)) {
    return <>{children}</>;
  }

  const firstRender = firstPath === pathname;

  return (
    <motion.div
      key={pathname}
      initial={firstRender ? false : { opacity: 0 }}
      animate={firstRender ? undefined : { opacity: 1 }}
      transition={{ duration: 0.14, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
