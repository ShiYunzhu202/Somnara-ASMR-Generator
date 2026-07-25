interface FeatureMuralProps {
  theme: "state" | "composer" | "spatial" | "library";
  className?: string;
}

const gradients: Record<FeatureMuralProps["theme"], string> = {
  state: `
    radial-gradient(ellipse 70% 60% at 30% 70%, rgba(201, 169, 98, 0.18) 0%, transparent 60%),
    radial-gradient(ellipse 50% 50% at 70% 30%, rgba(107, 76, 58, 0.15) 0%, transparent 50%),
    linear-gradient(160deg, #1a1830 0%, #121224 50%, #0f0f1a 100%)
  `,
  composer: `
    radial-gradient(ellipse 60% 50% at 50% 80%, rgba(201, 169, 98, 0.14) 0%, transparent 55%),
    radial-gradient(ellipse 40% 40% at 20% 30%, rgba(107, 76, 58, 0.2) 0%, transparent 50%),
    linear-gradient(170deg, #1f1d28 0%, #16142a 60%, #0f0f1a 100%)
  `,
  spatial: `
    radial-gradient(ellipse 80% 70% at 50% 50%, rgba(42, 48, 96, 0.25) 0%, transparent 60%),
    radial-gradient(ellipse 40% 40% at 70% 20%, rgba(201, 169, 98, 0.12) 0%, transparent 50%),
    linear-gradient(180deg, #0f1020 0%, #121536 50%, #0f0f1a 100%)
  `,
  library: `
    radial-gradient(ellipse 60% 60% at 40% 60%, rgba(107, 76, 58, 0.22) 0%, transparent 55%),
    radial-gradient(ellipse 50% 40% at 80% 30%, rgba(201, 169, 98, 0.1) 0%, transparent 50%),
    linear-gradient(165deg, #1f1a16 0%, #16121a 50%, #0f0f1a 100%)
  `,
};

const icons: Record<FeatureMuralProps["theme"], JSX.Element> = {
  state: (
    <svg viewBox="0 0 200 200" className="h-full w-full opacity-70">
      <defs>
        <linearGradient id="stateGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c9a962" />
          <stop offset="100%" stopColor="#6b4c3a" />
        </linearGradient>
      </defs>
      {/* Sleeping figure curve */}
      <path
        d="M40 140 Q60 110 100 115 Q140 120 170 95"
        fill="none"
        stroke="url(#stateGrad)"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.6"
      />
      {/* Heart rate / breath waves */}
      <path
        d="M30 100 L50 100 L60 70 L75 130 L90 90 L105 110 L120 100 L170 100"
        fill="none"
        stroke="#c9a962"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.8"
      />
      <path
        d="M30 140 Q80 135 130 140 T190 135"
        fill="none"
        stroke="#f6f2e8"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.4"
      />
      {/* Ornate frame corners */}
      <path d="M20 20 H50 M20 20 V50" stroke="#c9a962" strokeWidth="1.5" opacity="0.5" />
      <path d="M180 20 H150 M180 20 V50" stroke="#c9a962" strokeWidth="1.5" opacity="0.5" />
      <path d="M20 180 H50 M20 180 V150" stroke="#c9a962" strokeWidth="1.5" opacity="0.5" />
      <path d="M180 180 H150 M180 180 V150" stroke="#c9a962" strokeWidth="1.5" opacity="0.5" />
    </svg>
  ),
  composer: (
    <svg viewBox="0 0 200 200" className="h-full w-full opacity-70">
      <defs>
        <linearGradient id="composerGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c9a962" />
          <stop offset="100%" stopColor="#8a93a3" />
        </linearGradient>
      </defs>
      {/* Lute / instrument body */}
      <ellipse cx="100" cy="120" rx="45" ry="30" fill="none" stroke="url(#composerGrad)" strokeWidth="2" />
      <circle cx="100" cy="120" r="8" fill="none" stroke="#c9a962" strokeWidth="1.5" />
      <line x1="100" y1="120" x2="100" y2="60" stroke="#c9a962" strokeWidth="2" />
      {/* Strings */}
      <line x1="90" y1="65" x2="90" y2="140" stroke="#f6f2e8" strokeWidth="0.8" opacity="0.5" />
      <line x1="100" y1="60" x2="100" y2="145" stroke="#f6f2e8" strokeWidth="0.8" opacity="0.5" />
      <line x1="110" y1="65" x2="110" y2="140" stroke="#f6f2e8" strokeWidth="0.8" opacity="0.5" />
      {/* Floating notes / droplets */}
      <circle cx="150" cy="70" r="4" fill="#c9a962" opacity="0.6" />
      <circle cx="165" cy="95" r="3" fill="#f6f2e8" opacity="0.4" />
      <circle cx="45" cy="85" r="3" fill="#c9a962" opacity="0.5" />
      {/* Scroll / sheet */}
      <path d="M55 155 Q70 145 85 155 T115 155" fill="none" stroke="#f6f2e8" strokeWidth="1.5" opacity="0.4" />
    </svg>
  ),
  spatial: (
    <svg viewBox="0 0 200 200" className="h-full w-full opacity-70">
      <defs>
        <radialGradient id="spatialGrad">
          <stop offset="0%" stopColor="#c9a962" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#c9a962" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Armillary rings */}
      <circle cx="100" cy="100" r="60" fill="none" stroke="#c9a962" strokeWidth="1.5" opacity="0.6" />
      <ellipse cx="100" cy="100" rx="60" ry="25" fill="none" stroke="#c9a962" strokeWidth="1" opacity="0.5" transform="rotate(30 100 100)" />
      <ellipse cx="100" cy="100" rx="60" ry="25" fill="none" stroke="#c9a962" strokeWidth="1" opacity="0.5" transform="rotate(-30 100 100)" />
      <circle cx="100" cy="100" r="25" fill="url(#spatialGrad)" stroke="#f6f2e8" strokeWidth="1.5" />
      {/* Orbital dots */}
      <circle cx="100" cy="40" r="3" fill="#f6f2e8" opacity="0.8" />
      <circle cx="160" cy="100" r="2.5" fill="#f6f2e8" opacity="0.7" />
      <circle cx="100" cy="160" r="3" fill="#f6f2e8" opacity="0.8" />
      <circle cx="40" cy="100" r="2.5" fill="#f6f2e8" opacity="0.7" />
      {/* Stars */}
      {[...Array(8)].map((_, i) => (
        <circle
          key={i}
          cx={30 + Math.random() * 140}
          cy={30 + Math.random() * 140}
          r={0.8 + Math.random()}
          fill="#f6f2e8"
          opacity={0.3 + Math.random() * 0.4}
        />
      ))}
    </svg>
  ),
  library: (
    <svg viewBox="0 0 200 200" className="h-full w-full opacity-70">
      <defs>
        <linearGradient id="libraryGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c9a962" />
          <stop offset="100%" stopColor="#6b4c3a" />
        </linearGradient>
      </defs>
      {/* Bookshelf / cabinet */}
      <rect x="40" y="50" width="120" height="120" rx="2" fill="none" stroke="url(#libraryGrad)" strokeWidth="2" />
      <line x1="40" y1="90" x2="160" y2="90" stroke="#c9a962" strokeWidth="1.5" opacity="0.6" />
      <line x1="40" y1="130" x2="160" y2="130" stroke="#c9a962" strokeWidth="1.5" opacity="0.6" />
      {/* Books */}
      <rect x="55" y="60" width="12" height="28" fill="#6b4c3a" opacity="0.7" />
      <rect x="70" y="58" width="10" height="30" fill="#c9a962" opacity="0.6" />
      <rect x="83" y="62" width="14" height="26" fill="#8a93a3" opacity="0.5" />
      <rect x="55" y="100" width="10" height="28" fill="#c9a962" opacity="0.6" />
      <rect x="68" y="98" width="12" height="30" fill="#6b4c3a" opacity="0.7" />
      <rect x="83" y="102" width="10" height="26" fill="#f6f2e8" opacity="0.4" />
      {/* Shell / curiosity */}
      <circle cx="135" cy="110" r="12" fill="none" stroke="#f6f2e8" strokeWidth="1.2" opacity="0.5" />
      <path d="M135 98 Q145 110 135 122 Q125 110 135 98" fill="none" stroke="#f6f2e8" strokeWidth="0.8" opacity="0.4" />
      {/* Candle */}
      <rect x="130" y="145" width="6" height="20" fill="#f6f2e8" opacity="0.4" />
      <circle cx="133" cy="142" r="4" fill="#c9a962" opacity="0.6" />
    </svg>
  ),
};

export function FeatureMural({ theme, className = "" }: FeatureMuralProps) {
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{ background: gradients[theme] }}
    >
      <div className="absolute inset-0 flex items-center justify-center p-8">
        {icons[theme]}
      </div>
      <div className="oil-texture absolute inset-0 opacity-50" />
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse at center, transparent 50%, rgba(10, 10, 18, 0.4) 100%)`,
        }}
      />
    </div>
  );
}
