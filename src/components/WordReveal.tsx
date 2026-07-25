import { useInView } from "@/hooks/useInView";

interface WordRevealProps {
  children: string;
  className?: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  delay?: number;
  stagger?: number;
}

export function WordReveal({
  children,
  className = "",
  as: Component = "h2",
  delay = 0,
  stagger = 0.04,
}: WordRevealProps) {
  const { ref, isInView } = useInView<HTMLElement>({ threshold: 0.2 });
  const words = children.split(" ");

  return (
    <Component
      ref={ref as React.RefObject<HTMLHeadingElement & HTMLParagraphElement & HTMLSpanElement>}
      className={`${className}`}
    >
      {words.map((word, index) => (
        <span
          key={index}
          className="inline-block overflow-hidden"
        >
          <span
            className="inline-block transition-all will-change-transform"
            style={{
              opacity: isInView ? 1 : 0,
              transform: isInView ? "translateY(0)" : "translateY(100%)",
              transitionDuration: "0.8s",
              transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
              transitionDelay: `${delay + index * stagger}s`,
            }}
          >
            {word}
          </span>
          {index < words.length - 1 && (
            <span className="inline-block">&nbsp;</span>
          )}
        </span>
      ))}
    </Component>
  );
}
