import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { images } from "@/lib/images";
import { OilPaintingCard } from "./OilPaintingCard";
import { Activity, AudioLines, Globe, Library } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

const cards = [
  {
    tag: "状态感知",
    title: "读懂身体的入睡语言",
    description:
      "心率、呼吸、身体活动、眼动与 EEG-inspired 频段共同描绘入睡倾向，让声音策略有据可依。",
    image: images.featureState,
    imageAlt: "Bargue, A Footman Sleeping",
    icon: Activity,
  },
  {
    tag: "自适应声景",
    title: "每 20 秒，重新为你配声",
    description:
      "根据当前状态从素材库中检索并组合声层，交叉淡入淡出，避免大脑对单一声音产生厌倦。",
    image: images.featureComposer,
    imageAlt: "Manet, The Spanish Singer",
    icon: AudioLines,
  },
  {
    tag: "空间音频",
    title: "声音会移动，也会呼吸",
    description:
      "HRTF 三维声像、inverse-distance 距离衰减，配合漂移、环绕、远近呼吸五种移动方式。",
    image: images.featureSpatial,
    imageAlt: "Hodler, The Dream of the Shepherd",
    icon: Globe,
  },
  {
    tag: "本地素材库",
    title: "28 种素材，无需联网",
    description:
      "自然、连续噪声、机械环境、物体 ASMR 与身体节律五大类，全部离线可用，避免链接失效。",
    image: images.featureLibrary,
    imageAlt: "Courbet, Woman with a Parrot",
    icon: Library,
  },
];

export function Ecosystem() {
  const sectionRef = useRef<HTMLElement>(null);
  const triggersRef = useRef<ScrollTrigger[]>([]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Header reveal
      gsap.fromTo(
        ".eco-header",
        { y: 60, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.2,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ".eco-header",
            start: "top 82%",
            once: true,
          },
        }
      );

      // Cards staggered reveal
      const st = ScrollTrigger.create({
        trigger: ".eco-grid",
        start: "top 78%",
        once: true,
        onEnter: () => {
          gsap.fromTo(
            ".eco-card",
            { y: 90, opacity: 0, scale: 0.96 },
            {
              y: 0,
              opacity: 1,
              scale: 1,
              duration: 1.1,
              ease: "power3.out",
              stagger: 0.18,
            }
          );
        },
      });
      triggersRef.current.push(st);
    }, sectionRef);

    return () => {
      triggersRef.current.forEach((t) => t.kill());
      triggersRef.current = [];
      ctx.revert();
    };
  }, []);

  return (
    <section id="ecosystem" ref={sectionRef} className="relative bg-cream py-28 md:py-36">
      <div className="container">
        <div className="eco-header mb-20 max-w-2xl">
          <p className="mb-5 font-mono text-xs uppercase tracking-[0.2em] text-moon-gray">
            产品生态
          </p>
          <h2 className="font-serif text-4xl font-medium leading-[1.1] tracking-tight text-ink md:text-5xl lg:text-6xl">
            一套会听身体说话的睡眠系统
          </h2>
        </div>

        <div className="eco-grid grid gap-8 md:grid-cols-2">
          {cards.map((card) => (
            <article
              key={card.tag}
              className="eco-card group relative overflow-hidden rounded-2xl border border-ink/5 bg-cream-2 transition-shadow duration-700 hover:shadow-2xl"
            >
              <div className="aspect-[16/10] overflow-hidden">
                <OilPaintingCard
                  src={card.image}
                  alt={card.imageAlt}
                  aspect="wide"
                  parallaxSpeed={0.1}
                  hoverScale={1.05}
                  className="h-full w-full rounded-none border-none"
                  showHalftone={false}
                />
              </div>
              <div className="relative p-8 md:p-10">
                <div className="mb-4 flex items-center gap-2 text-moon-gray transition-colors duration-500 group-hover:text-ink">
                  <card.icon className="h-4 w-4 transition-transform duration-500 group-hover:scale-110" />
                  <span className="font-mono text-xs uppercase tracking-wider">
                    {card.tag}
                  </span>
                </div>
                <h3 className="font-serif text-2xl font-medium text-ink md:text-3xl">
                  {card.title}
                </h3>
                <p className="mt-3 leading-relaxed text-ink/65">
                  {card.description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
