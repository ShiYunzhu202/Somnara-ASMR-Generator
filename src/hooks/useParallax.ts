import { useEffect, useState } from "react";

interface UseParallaxOptions {
  speed?: number;
  direction?: "up" | "down";
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function useParallax<T extends HTMLElement = HTMLDivElement>(
  options: UseParallaxOptions = {}
) {
  const { speed = 0.15, direction = "up" } = options;
  const multiplier = direction === "up" ? -1 : 1;
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    let rafId: number;
    let lastScrollY = window.scrollY;

    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        const diff = window.scrollY - lastScrollY;
        lastScrollY = window.scrollY;
        setOffset((prev) => prev + diff * speed * multiplier);
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [speed, multiplier]);

  return { offset };
}
