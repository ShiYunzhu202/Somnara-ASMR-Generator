import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { cn } from "@/lib/utils";

gsap.registerPlugin(ScrollTrigger);

interface OilPaintingCardProps {
  src: string;
  alt: string;
  aspect?: "video" | "square" | "portrait" | "wide" | string;
  className?: string;
  overlayClassName?: string;
  showHalftone?: boolean;
  showTexture?: boolean;
  showVignette?: boolean;
  vignetteIntensity?: "soft" | "normal";
  parallaxSpeed?: number;
  hoverScale?: number;
  priority?: boolean;
}

const aspectMap: Record<string, string> = {
  video: "aspect-video",
  square: "aspect-square",
  portrait: "aspect-[3/4]",
  wide: "aspect-[16/9]",
  cinema: "aspect-[21/9]",
};

export function OilPaintingCard({
  src,
  alt,
  aspect = "wide",
  className = "",
  overlayClassName = "",
  showHalftone = true,
  showTexture = true,
  showVignette = true,
  vignetteIntensity = "normal",
  parallaxSpeed = 0.12,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  hoverScale = 1.06,
  priority = false,
}: OilPaintingCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  useGSAP(
    () => {
      if (!containerRef.current || !imageRef.current) return;

      const image = imageRef.current;
      const movement = 60 * parallaxSpeed;

      gsap.fromTo(
        image,
        { yPercent: -movement },
        {
          yPercent: movement,
          ease: "none",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.8,
          },
        }
      );
    },
    { scope: containerRef }
  );

  const aspectClass = aspectMap[aspect] || aspect;

  return (
    <div
      ref={containerRef}
      className={cn(
        "group relative isolate overflow-hidden rounded-2xl border border-ink/5 bg-cream-2",
        aspectClass,
        className
      )}
    >
      <img
        ref={imageRef}
        src={src}
        alt={alt}
        className={cn(
          "absolute inset-0 h-[120%] w-full object-cover will-change-transform",
          "scale-105 transition-transform duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)]",
          "group-hover:scale-110"
        )}
        style={{ top: "-10%" }}
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
      />

      {showVignette && (
        <div
          className={cn(
            "pointer-events-none absolute inset-0 z-[3]",
            vignetteIntensity === "soft" ? "vignette-soft" : "vignette"
          )}
        />
      )}

      {showTexture && (
        <div className="oil-texture pointer-events-none absolute inset-0 z-[4] opacity-60" />
      )}

      {showHalftone && (
        <div className="halftone pointer-events-none absolute inset-0 z-[5] opacity-30 transition-opacity duration-700 group-hover:opacity-20" />
      )}

      {overlayClassName && (
        <div className={cn("pointer-events-none absolute inset-0 z-[6]", overlayClassName)} />
      )}
    </div>
  );
}
