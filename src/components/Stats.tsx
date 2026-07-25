import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const stats = [
  { value: 28, suffix: "", label: "种本地声音素材" },
  { value: 5, suffix: "", label: "类空间行为" },
  { value: 6, suffix: "", label: "种睡眠状态" },
  { value: 0, suffix: "", label: "外部网络依赖" },
];

function AnimatedNumber({ value, isInView }: { value: number; isInView: boolean }) {
  const [display, setDisplay] = useState(0);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isInView) return;
    const duration = 1400;
    const start = performance.now();

    const animate = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 4);
      setDisplay(Math.floor(eased * value));
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      }
    };

    frameRef.current = requestAnimationFrame(animate);
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, [isInView, value]);

  return <span>{display}</span>;
}

export function Stats() {
  const sectionRef = useRef<HTMLElement>(null);
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: "top 75%",
        once: true,
        onEnter: () => setIsInView(true),
      });

      gsap.fromTo(
        ".stat-item",
        { y: 50, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1,
          ease: "power3.out",
          stagger: 0.12,
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 75%",
            once: true,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="bg-cream py-24 md:py-32">
      <div className="container">
        <div className="grid divide-y divide-ink/10 border-y border-ink/10 md:grid-cols-4 md:divide-x md:divide-y-0">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="stat-item flex flex-col items-start px-6 py-12 md:items-center md:py-16"
            >
              <span className="font-display text-6xl font-semibold text-ink md:text-7xl">
                <AnimatedNumber value={stat.value} isInView={isInView} />
                {stat.suffix}
              </span>
              <span className="mt-2 text-sm text-moon-gray">{stat.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
