import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { images } from "@/lib/images";
import { MagneticButton } from "./MagneticButton";
import { ArrowDown } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

interface HeroProps {
  onCtaClick: () => void;
}

export function Hero({ onCtaClick }: HeroProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Hero image Ken Burns + parallax on scroll
      if (imageRef.current) {
        gsap.fromTo(
          imageRef.current,
          { scale: 1.12, yPercent: -8 },
          {
            yPercent: 8,
            scale: 1.22,
            ease: "none",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top top",
              end: "bottom top",
              scrub: 1.2,
            },
          }
        );
      }

      // Content entrance timeline
      const tl = gsap.timeline({
        defaults: { ease: "power3.out" },
        delay: 0.2,
      });

      tl.fromTo(
        ".hero-eyebrow",
        { y: 40, opacity: 0 },
        { y: 0, opacity: 1, duration: 1 }
      )
        .fromTo(
          ".hero-title-line",
          { y: 100, opacity: 0, rotateX: 18, transformOrigin: "center bottom" },
          { y: 0, opacity: 1, rotateX: 0, duration: 1.3, stagger: 0.14 },
          "-=0.7"
        )
        .fromTo(
          ".hero-subtitle",
          { y: 50, opacity: 0 },
          { y: 0, opacity: 1, duration: 1.1 },
          "-=0.8"
        )
        .fromTo(
          ".hero-cta",
          { y: 36, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.95, stagger: 0.1 },
          "-=0.7"
        )
        .fromTo(
          ".hero-scroll",
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.9 },
          "-=0.5"
        );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="hero"
      className="relative flex min-h-screen items-center justify-center overflow-hidden"
    >
      {/* Classical oil painting background */}
      <div className="absolute inset-0 overflow-hidden bg-midnight">
        <img
          ref={imageRef}
          src={images.hero}
          alt="Puvis de Chavannes, Sleep"
          className="absolute inset-0 h-full w-full object-cover will-change-transform"
          style={{ transform: "scale(1.12)" }}
        />
        <div
          ref={overlayRef}
          className="absolute inset-0 bg-gradient-to-b from-midnight/40 via-midnight/20 to-midnight/70"
        />
        <div className="vignette pointer-events-none absolute inset-0" />
        <div className="halftone-light pointer-events-none absolute inset-0 opacity-25" />
        <div className="oil-texture pointer-events-none absolute inset-0 opacity-50" />
      </div>

      {/* Content */}
      <div
        className="container relative z-10 pt-24 text-center"
        style={{ perspective: "1400px" }}
      >
        <p className="hero-eyebrow mb-6 font-mono text-xs uppercase tracking-[0.22em] text-cream/60">
          SOMNALOOP / 生理状态驱动助眠声音
        </p>
        <h1 className="mx-auto max-w-4xl font-serif text-5xl font-medium leading-[1.08] tracking-tight text-cream md:text-6xl lg:text-7xl">
          <span className="hero-title-line block">让每一次入睡，</span>
          <span className="hero-title-line block italic text-cream/90">
            都像被夜晚轻轻接住。
          </span>
        </h1>
        <p className="hero-subtitle mx-auto mt-8 max-w-2xl text-lg leading-relaxed text-cream/75 md:text-xl">
          读取模拟生理信号，从 28 种本地素材中动态编排三维助眠声景。
          <br className="hidden md:block" />
          不是简单的白噪音，而是一套会听身体说话的睡眠声音系统。
        </p>
        <div className="mt-12 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <MagneticButton
            onClick={onCtaClick}
            className="hero-cta rounded-full bg-cream px-8 py-3.5 text-sm font-semibold text-midnight transition-all hover:bg-cream-2 hover:shadow-[0_0_50px_rgba(251,250,246,0.22)] active:scale-95"
          >
            预约早期体验
          </MagneticButton>
          <a
            href="#manifesto"
            className="hero-cta rounded-full border border-cream/30 px-8 py-3.5 text-sm font-medium text-cream backdrop-blur-sm transition-all hover:bg-cream/10 hover:border-cream/50"
          >
            了解原理
          </a>
        </div>
      </div>

      <a
        href="#manifesto"
        className="hero-scroll absolute bottom-8 left-1/2 z-10 -translate-x-1/2 text-cream/50 transition-colors hover:text-cream"
        aria-label="向下滚动"
      >
        <ArrowDown className="h-5 w-5 animate-bounce" />
      </a>
    </section>
  );
}
