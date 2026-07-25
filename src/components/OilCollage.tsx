import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { images } from "@/lib/images";
import { OilPaintingCard } from "./OilPaintingCard";

gsap.registerPlugin(ScrollTrigger);

const fragments = [
  { src: images.networkA, alt: "Traversi, Teasing a Sleeping Girl", aspect: "square" as const },
  { src: images.networkB, alt: "Boucher, The Interrupted Sleep", aspect: "square" as const },
  { src: images.networkC, alt: "Abbati, A Man Seated and Asleep", aspect: "square" as const },
];

export function OilCollage() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".collage-header",
        { y: 50, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 80%",
            once: true,
          },
        }
      );

      gsap.fromTo(
        ".collage-item",
        { y: 70, opacity: 0, scale: 0.96 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 1.1,
          ease: "power3.out",
          stagger: 0.15,
          scrollTrigger: {
            trigger: ".collage-grid",
            start: "top 80%",
            once: true,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="relative bg-cream py-24 md:py-32">
      <div className="container">
        <div className="collage-header mb-14 max-w-2xl">
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-moon-gray">
            睡眠的众神
          </p>
          <h2 className="font-serif text-3xl font-medium leading-[1.12] tracking-tight text-ink md:text-4xl lg:text-5xl">
            从古典油画中借来的宁静瞬间
          </h2>
        </div>

        <div className="collage-grid grid gap-6 md:grid-cols-3">
          {fragments.map((fragment, index) => (
            <div
              key={fragment.alt}
              className={`collage-item ${index === 1 ? "md:mt-12" : ""}`}
            >
              <OilPaintingCard
                src={fragment.src}
                alt={fragment.alt}
                aspect="square"
                parallaxSpeed={0.06}
                hoverScale={1.04}
                vignetteIntensity="soft"
                className="w-full"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
