import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { images } from "@/lib/images";
import { MagneticButton } from "./MagneticButton";
import { ArrowRight } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

interface CtaSectionProps {
  onCtaClick: () => void;
}

export function CtaSection({ onCtaClick }: CtaSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (imageRef.current) {
        gsap.fromTo(
          imageRef.current,
          { scale: 1.05, yPercent: -6 },
          {
            scale: 1.15,
            yPercent: 6,
            ease: "none",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top bottom",
              end: "bottom top",
              scrub: 1,
            },
          }
        );
      }

      gsap.fromTo(
        ".cta-item",
        { y: 60, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.1,
          ease: "power3.out",
          stagger: 0.12,
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 72%",
            once: true,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="cta"
      ref={sectionRef}
      className="relative overflow-hidden py-32 md:py-40"
    >
      {/* Background oil painting */}
      <div className="absolute inset-0 bg-midnight">
        <img
          ref={imageRef}
          src={images.footerHero}
          alt="Delacroix, Christ Asleep during the Tempest"
          className="absolute inset-0 h-full w-full object-cover opacity-40 will-change-transform"
        />
        <div className="absolute inset-0 bg-midnight/60" />
        <div className="vignette pointer-events-none absolute inset-0" />
        <div className="halftone-light pointer-events-none absolute inset-0 opacity-20" />
      </div>

      <div className="container relative z-10 text-center">
        <p className="cta-item mb-5 font-mono text-xs uppercase tracking-[0.22em] text-cream/50">
          早期体验
        </p>
        <h2 className="cta-item mx-auto max-w-3xl font-serif text-4xl font-medium leading-[1.1] tracking-tight text-cream md:text-5xl lg:text-6xl">
          让夜晚，从今天开始接住你
        </h2>
        <p className="cta-item mx-auto mt-7 max-w-xl text-lg leading-relaxed text-cream/65">
          预约 SomnaLoop 早期体验，成为第一批用声音重新学会入睡的人。
        </p>
        <div className="cta-item mt-12 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <MagneticButton
            onClick={onCtaClick}
            className="group inline-flex items-center gap-2 rounded-full bg-cream px-8 py-4 text-sm font-semibold text-midnight transition-all hover:bg-cream-2 hover:scale-105 active:scale-95"
          >
            预约体验
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </MagneticButton>
          <a
            href="#library"
            className="rounded-full border border-cream/25 px-8 py-4 text-sm font-medium text-cream transition-all hover:bg-cream/10"
          >
            浏览声音库
          </a>
        </div>
      </div>
    </section>
  );
}
