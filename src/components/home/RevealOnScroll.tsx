"use client";

import { useEffect } from "react";

/**
 * Fade/slide-in for every element marked `data-reveal` (Home page).
 * Same timings and easing as the design prototype: elements already on
 * screen animate in right away with a staggered delay, the rest animate
 * when they scroll into view. Skipped with prefers-reduced-motion.
 */
export function RevealOnScroll() {
  useEffect(() => {
    let io: IntersectionObserver | undefined;
    const timer = setTimeout(() => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
      const els = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
      io = new IntersectionObserver(
        (entries) =>
          entries.forEach((en) => {
            if (en.isIntersecting) {
              const el = en.target as HTMLElement;
              el.style.opacity = "1";
              el.style.transform = "none";
              io!.unobserve(el);
            }
          }),
        { threshold: 0.12 },
      );
      els.forEach((el, i) => {
        const r = el.getBoundingClientRect();
        if (r.top < innerHeight) {
          el.style.transition = "opacity 1s ease, transform 1s cubic-bezier(.2,.7,.2,1)";
          el.style.transitionDelay = (i % 4) * 90 + "ms";
          el.style.opacity = "0";
          el.style.transform = "translateY(28px)";
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              el.style.opacity = "1";
              el.style.transform = "none";
            }),
          );
          return;
        }
        el.style.opacity = "0";
        el.style.transform = "translateY(36px)";
        el.style.transition = "opacity 1s ease, transform 1.1s cubic-bezier(.2,.7,.2,1)";
        io!.observe(el);
      });
    }, 60);
    return () => {
      clearTimeout(timer);
      io?.disconnect();
    };
  }, []);

  return null;
}
