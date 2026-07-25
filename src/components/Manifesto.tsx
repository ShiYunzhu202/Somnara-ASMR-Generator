import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { images } from "@/lib/images";
import { OilPaintingCard } from "./OilPaintingCard";
import { WordReveal } from "./WordReveal";

gsap.registerPlugin(ScrollTrigger);

export function Manifesto() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".manifesto-text",
        { y: 70, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.2,
          ease: "power3.out",
          stagger: 0.12,
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 75%",
            once: true,
          },
        }
      );

      gsap.fromTo(
        ".manifesto-image",
        { y: 80, opacity: 0, scale: 0.96 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 1.4,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ".manifesto-image",
            start: "top 80%",
            once: true,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="manifesto"
      ref={sectionRef}
      className="relative overflow-hidden bg-cream py-28 md:py-36"
    >
      <div className="container grid gap-16 lg:grid-cols-2 lg:items-center">
        <div>
          <p className="manifesto-text mb-5 font-mono text-xs uppercase tracking-[0.2em] text-moon-gray">
            我们的信念
          </p>
          <WordReveal
            as="h2"
            className="manifesto-text font-serif text-4xl font-medium leading-[1.1] tracking-tight text-ink md:text-5xl lg:text-6xl"
          >
            睡眠是人类最古老的仪式
          </WordReveal>
          <p className="manifesto-text mt-6 max-w-lg text-lg leading-relaxed text-ink/70">
            我们用声音与感知科学，把它重新带回现代生活。SomnaLoop 不试图“治愈”失眠，而是为身体创造一个值得放松的环境。
          </p>
          <a
            href="#ecosystem"
            className="manifesto-text mt-8 inline-flex rounded-full border border-ink/15 bg-transparent px-7 py-3 text-sm font-medium text-ink transition-all hover:bg-ink hover:text-cream"
          >
            探索 SomnaLoop 的能力
          </a>
        </div>

        <div className="manifesto-image relative">
          <OilPaintingCard
            src={images.manifesto}
            alt="Vermeer, A Maid Asleep"
            aspect="portrait"
            parallaxSpeed={0.08}
            hoverScale={1.04}
            vignetteIntensity="soft"
            className="mx-auto max-w-md lg:max-w-none"
          />
          <div className="absolute -bottom-8 -left-8 hidden h-40 w-40 rounded-full border border-ink/10 bg-cream md:block" />
          <div className="absolute -right-6 -top-6 hidden h-24 w-24 rounded-full bg-midnight/5 md:block" />
        </div>
      </div>
    </section>
  );
}
