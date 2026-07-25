import { useRef } from "react";
import { useInView } from "@/hooks/useInView";
import { useParallax } from "@/hooks/useParallax";

interface ParallaxImageProps {
  src: string;
  alt: string;
  speed?: number;
  direction?: "up" | "down";
  scale?: number;
  className?: string;
  imgClassName?: string;
}

export function ParallaxImage({
  src,
  alt,
  speed = 0.12,
  direction = "up",
  scale = 1.12,
  className = "",
  imgClassName = "",
}: ParallaxImageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { isInView } = useInView<HTMLDivElement>({ threshold: 0.1 });
  const { offset } = useParallax<HTMLDivElement>({ speed, direction });

  return (
    <div
      ref={ref}
      className={`overflow-hidden ${className}`}
    >
      <img
        src={src}
        alt={alt}
        className={`h-full w-full object-cover will-change-transform ${imgClassName}`}
        style={{
          transform: `translateY(${offset}px) scale(${scale})`,
          transition: isInView ? "transform 0.1s linear" : undefined,
        }}
        loading="lazy"
        decoding="async"
      />
    </div>
  );
}
