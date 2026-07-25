import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Wind, Zap, Cpu, Box, Heart, Loader2, Play, Pause, AlertCircle } from "lucide-react";
import { fetchSounds, type SoundAsset } from "@/api/sounds";
import { useOggPlayer } from "@/hooks/useOggPlayer";

gsap.registerPlugin(ScrollTrigger);

const categoryLabels: Record<string, string> = {
  nature: "自然",
  noise: "噪声",
  machine: "机械",
  object: "物体 ASMR",
  body: "身体节律",
};

const categoryIcons: Record<string, React.ElementType> = {
  nature: Wind,
  noise: Zap,
  machine: Cpu,
  object: Box,
  body: Heart,
};

const filters = ["all", "nature", "noise", "machine", "object", "body"];

export function SoundLibrary() {
  const [activeFilter, setActiveFilter] = useState("all");
  const [assets, setAssets] = useState<SoundAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);
  const { playingId, loadingId, errorId, togglePlay } = useOggPlayer();

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError(null);

    fetchSounds(activeFilter)
      .then((res) => {
        if (!cancelled) {
          setAssets(res.assets);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "加载声音素材失败");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeFilter, retryToken]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".library-header",
        { y: 60, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ".library-header",
            start: "top 80%",
            once: true,
          },
        }
      );

      gsap.fromTo(
        ".library-filters",
        { y: 30, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ".library-filters",
            start: "top 85%",
            once: true,
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (loading || assets.length === 0) return;

    gsap.fromTo(
      ".library-card",
      { y: 24, opacity: 0, scale: 0.98 },
      {
        y: 0,
        opacity: 1,
        scale: 1,
        duration: 0.5,
        ease: "power3.out",
        stagger: 0.04,
      }
    );
  }, [activeFilter, assets, loading]);

  return (
    <section
      id="library"
      ref={sectionRef}
      className="relative bg-cream-2 py-24 md:py-32"
    >
      <div className="container">
        <div className="library-header mb-10 flex flex-col justify-between gap-6 md:mb-14 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-moon-gray">
              声音素材数据库
            </p>
            <h2 className="font-serif text-4xl font-medium leading-[1.12] tracking-tight text-ink md:text-5xl">
              28 种离线素材，五类声源
            </h2>
          </div>
          <p className="max-w-md text-ink/60">
            从雨声、海浪到键盘、心跳，每条素材都带有状态推荐与声学标签，全部存储在本地。
          </p>
        </div>

        <div className="library-filters mb-10 flex flex-wrap gap-2">
          {filters.map((key) => (
            <button
              key={key}
              onClick={() => setActiveFilter(key)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-all duration-300 ${
                activeFilter === key
                  ? "bg-ink text-cream"
                  : "border border-ink/10 bg-cream text-ink/70 hover:border-ink/30 hover:text-ink"
              }`}
            >
              {key === "all" ? "全部" : categoryLabels[key]}
            </button>
          ))}
        </div>

        {loading && (
          <div className="flex items-center justify-center py-20 text-ink/50">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            <span className="text-sm">加载声音素材中…</span>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-700">
            <p className="text-sm">{error}</p>
            <button
              onClick={() => setRetryToken((value) => value + 1)}
              className="mt-3 text-sm font-medium underline underline-offset-2 hover:no-underline"
            >
              重试
            </button>
          </div>
        )}

        {!loading && !error && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {assets.map((asset) => {
            const Icon = categoryIcons[asset.category] || Wind;
            return (
              <article
                key={asset.id}
                className={`library-card group rounded-xl border bg-cream p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${
                  playingId === asset.id
                    ? "border-ink/30 shadow-md"
                    : "border-ink/5"
                }`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-moon-gray transition-colors group-hover:text-ink" />
                    <span className="text-xs font-medium text-moon-gray transition-colors group-hover:text-ink">
                      {categoryLabels[asset.category]}
                    </span>
                  </div>
                  <span className="rounded-full bg-moon-pale px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-ink/60">
                    {asset.type === "loop" ? "循环" : "触发"}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-serif text-lg font-medium text-ink">
                    {asset.name}
                  </h3>
                  <button
                    onClick={() => togglePlay(asset)}
                    disabled={loadingId === asset.id}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all focus:outline-none focus:ring-2 focus:ring-ink/20 ${
                      errorId === asset.id
                        ? "border-red-300 bg-red-50 text-red-600"
                        : "border-ink/10 bg-cream-2 text-ink hover:border-ink/30 hover:bg-ink hover:text-cream"
                    } ${loadingId === asset.id ? "opacity-70" : ""}`}
                    aria-label={
                      playingId === asset.id
                        ? "暂停"
                        : loadingId === asset.id
                        ? "加载中"
                        : "播放"
                    }
                  >
                    {loadingId === asset.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : playingId === asset.id ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : errorId === asset.id ? (
                      <AlertCircle className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {playingId === asset.id && (
                    <span className="mr-1 inline-flex items-center gap-1 rounded-md bg-ink px-2 py-1 text-[10px] text-cream">
                      <span className="flex h-2.5 items-end gap-0.5">
                        <span className="animate-music-bar h-1.5 w-0.5 bg-current" />
                        <span className="animate-music-bar h-2.5 w-0.5 bg-current [animation-delay:0.15s]" />
                        <span className="animate-music-bar h-1 w-0.5 bg-current [animation-delay:0.3s]" />
                      </span>
                      播放中
                    </span>
                  )}
                  {asset.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-moon-pale px-2 py-1 text-[10px] text-ink/70"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
        )}
      </div>
    </section>
  );
}
