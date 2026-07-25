interface SleepCornerProps {
  position: "tl" | "tr" | "bl" | "br";
}

export function SleepCorner({ position }: SleepCornerProps) {
  const rotation = {
    tl: 0,
    tr: 90,
    bl: -90,
    br: 180,
  }[position];

  const placement = {
    tl: "top-0 left-0",
    tr: "top-0 right-0",
    bl: "bottom-0 left-0",
    br: "bottom-0 right-0",
  }[position];

  return (
    <div
      className={`absolute ${placement} pointer-events-none text-midnight/80`}
      style={{ transform: `rotate(${rotation}deg)` }}
      aria-hidden="true"
    >
      <svg width="120" height="120" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        {position === "tl" && (
          <>
            {/* Crescent moon */}
            <path
              d="M78 22C62 22 50 36 50 54C50 72 64 86 82 86C86 86 90 85 93 84C84 92 72 96 60 96C36 96 18 78 18 54C18 32 36 14 60 14C68 14 75 16 82 20C80 21 79 22 78 22Z"
              fill="currentColor"
            />
          </>
        )}
        {position === "tr" && (
          <>
            {/* Three stars */}
            <path d="M36 24L38 32L46 34L38 36L36 44L34 36L26 34L34 32Z" fill="currentColor" />
            <path d="M70 38L73 50L85 53L73 56L70 68L67 56L55 53L67 50Z" fill="currentColor" />
            <path d="M46 62L48 70L56 72L48 74L46 82L44 74L36 72L44 70Z" fill="currentColor" />
          </>
        )}
        {position === "bl" && (
          <>
            {/* Eyelashes along a curve */}
            <path
              d="M24 78C40 58 72 54 96 72"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />
            <line x1="30" y1="73" x2="26" y2="62" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <line x1="44" y1="65" x2="42" y2="54" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <line x1="60" y1="63" x2="60" y2="52" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <line x1="76" y1="65" x2="80" y2="54" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <line x1="90" y1="72" x2="96" y2="62" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
        {position === "br" && (
          <>
            {/* Dream cloud */}
            <path
              d="M28 78C28 66 38 58 48 60C52 50 66 48 74 56C86 54 96 64 94 76C98 86 88 96 76 94H40C30 94 24 86 28 78Z"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </>
        )}
      </svg>
    </div>
  );
}
