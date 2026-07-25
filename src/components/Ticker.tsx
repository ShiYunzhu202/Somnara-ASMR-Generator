import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Headphones, Watch, Home, Sparkles, Brain, Moon } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

const items = [
  { label: "VR / AR 眼动交互", icon: Sparkles },
  { label: "可穿戴设备", icon: Watch },
  { label: "智能音箱", icon: Home },
  { label: "睡眠舱", icon: Moon },
  { label: "冥想 App", icon: Brain },
  { label: "ASMR 内容平台", icon: Headphones },
];

export function Ticker() {
  const trackRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        sectionRef.current,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.9,
          ease: "power2.out",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 90%",
            once: true,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const all = [...items, ...items];

  return (
    <div ref={sectionRef} className="overflow-hidden border-y border-ink/5 bg-cream-2 py-5">
      <div ref={trackRef} className="ticker-track">
        {all.map((item, i) => (
          <div
            key={i}
            className="mx-4 flex shrink-0 items-center gap-2 rounded-full border border-ink/10 bg-cream px-5 py-2.5 transition-colors hover:border-ink/25"
          >
            <item.icon className="h-4 w-4 text-moon-gray" />
            <span className="whitespace-nowrap text-sm font-medium text-ink/80">
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
