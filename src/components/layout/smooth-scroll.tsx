"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/** Smooth wheel scrolling. Touch stays native, and reduced motion turns it off. */
export function SmoothScroll() {
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | null = null;

    const apply = () => {
      lenis?.destroy();
      lenis = query.matches ? null : new Lenis({ autoRaf: true, anchors: true });
    };

    apply();
    query.addEventListener("change", apply);
    return () => {
      query.removeEventListener("change", apply);
      lenis?.destroy();
    };
  }, []);

  return null;
}
