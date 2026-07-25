export function ClassicalNightScene() {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0a0a12]">
      {/* Deep night sky gradient */}
      <div
        className="absolute inset-0"
        style={{
          background: `
            radial-gradient(ellipse 80% 60% at 50% 120%, #1a1a3e 0%, transparent 60%),
            radial-gradient(ellipse 60% 50% at 30% 80%, #2d1f3d 0%, transparent 50%),
            radial-gradient(ellipse 50% 40% at 70% 70%, #162040 0%, transparent 45%),
            linear-gradient(180deg, #0a0a12 0%, #121224 45%, #1a1830 100%)
          `,
        }}
      />

      {/* Stars */}
      <svg className="absolute inset-0 h-full w-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="starGlow">
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {[...Array(60)].map((_, i) => {
          const x = Math.random() * 100;
          const y = Math.random() * 70;
          const r = 0.3 + Math.random() * 1.2;
          const opacity = 0.2 + Math.random() * 0.8;
          return (
            <circle
              key={i}
              cx={`${x}%`}
              cy={`${y}%`}
              r={r}
              fill="#f6f2e8"
              opacity={opacity}
              filter={i % 5 === 0 ? "url(#starGlow)" : undefined}
            />
          );
        })}
      </svg>

      {/* Crescent moon */}
      <div className="absolute right-[12%] top-[15%] h-32 w-32 md:h-48 md:w-48 lg:h-56 lg:w-56">
        <svg viewBox="0 0 100 100" className="h-full w-full animate-float" style={{ animationDuration: "12s" }}>
          <defs>
            <filter id="moonGlow">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <path
            d="M70 15 A 42 42 0 1 0 70 85 A 32 32 0 1 1 70 15 Z"
            fill="#f6f2e8"
            opacity="0.95"
            filter="url(#moonGlow)"
          />
        </svg>
      </div>

      {/* Soft clouds / mist */}
      <div
        className="absolute bottom-0 left-0 right-0 h-1/2 opacity-40"
        style={{
          background: `
            radial-gradient(ellipse 80% 30% at 20% 100%, rgba(246, 242, 232, 0.15) 0%, transparent 60%),
            radial-gradient(ellipse 70% 25% at 60% 100%, rgba(246, 242, 232, 0.12) 0%, transparent 55%),
            radial-gradient(ellipse 90% 35% at 85% 100%, rgba(246, 242, 232, 0.1) 0%, transparent 50%)
          `,
        }}
      />

      {/* Sleeping figure silhouette */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 opacity-[0.15]">
        <svg viewBox="0 0 400 120" className="h-auto w-[600px] md:w-[900px] lg:w-[1100px]">
          <defs>
            <linearGradient id="figureGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f6f2e8" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#0a0a12" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M50 120 Q80 70 140 75 Q180 78 200 60 Q230 35 280 45 Q330 55 360 30 Q380 15 400 25 L400 120 Z"
            fill="url(#figureGrad)"
          />
        </svg>
      </div>

      {/* Vignette overlay */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse at center, transparent 30%, rgba(10, 10, 18, 0.7) 100%)`,
        }}
      />

      {/* Canvas texture */}
      <div className="oil-texture absolute inset-0 opacity-60" />
    </div>
  );
}
