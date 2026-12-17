interface SilkBackdropProps {
  showHorizon?: boolean;
  intense?: boolean;
}

const PARTICLES = [
  { left: "12%", top: "18%", size: 2.5, dur: "6.5s", delay: "0s" },
  { left: "24%", top: "68%", size: 2, dur: "8s", delay: "1.1s" },
  { left: "38%", top: "32%", size: 3, dur: "7.2s", delay: "0.4s" },
  { left: "54%", top: "82%", size: 2, dur: "9s", delay: "1.8s" },
  { left: "68%", top: "24%", size: 2.5, dur: "6.8s", delay: "0.7s" },
  { left: "79%", top: "58%", size: 3, dur: "8.4s", delay: "2.2s" },
  { left: "89%", top: "36%", size: 2, dur: "7.5s", delay: "1.4s" },
  { left: "18%", top: "86%", size: 2.5, dur: "9.2s", delay: "0.9s" },
  { left: "62%", top: "44%", size: 2, dur: "6.2s", delay: "1.6s" },
  { left: "46%", top: "14%", size: 2.5, dur: "7.8s", delay: "0.3s" },
];

export function SilkBackdrop({
  showHorizon = true,
  intense = false,
}: SilkBackdropProps) {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Deep Black + Warm Espresso Ambient Wash */}
      <div
        className="absolute inset-0"
        style={{
          background: intense
            ? "radial-gradient(68% 58% at 50% 35%, rgba(88, 70, 50, 0.34) 0%, rgba(33, 23, 15, 0.45) 45%, #0B0907 100%)"
            : "radial-gradient(70% 55% at 62% 24%, rgba(88, 70, 50, 0.22) 0%, rgba(33, 23, 15, 0.3) 42%, #0B0907 100%)",
        }}
      />

      {/* Flowing Champagne-Gold Silk Waves */}
      <svg
        viewBox="0 0 1440 820"
        fill="none"
        preserveAspectRatio="none"
        className="animate-silk-drift absolute -inset-x-[6%] top-0 h-[105%] w-[112%] opacity-65"
      >
        <defs>
          <linearGradient id="bgSilkA" x1="0" y1="300" x2="1440" y2="500" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B98245" stopOpacity="0" />
            <stop offset="30%" stopColor="#F4D9A0" stopOpacity="0.28" />
            <stop offset="65%" stopColor="#C8792C" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#584632" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="bgSilkB" x1="1440" y1="180" x2="0" y2="680" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF8ED" stopOpacity="0" />
            <stop offset="45%" stopColor="#F4D9A0" stopOpacity="0.16" />
            <stop offset="80%" stopColor="#B98245" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#21170F" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path
          d="M-80 510 C 260 360, 520 620, 860 440 C 1140 290, 1300 410, 1520 270"
          stroke="url(#bgSilkA)"
          strokeWidth="2.2"
        />
        <path
          d="M-60 548 C 280 398, 540 650, 880 470 C 1160 320, 1320 435, 1520 300"
          stroke="url(#bgSilkB)"
          strokeWidth="1.2"
        />
        <path
          d="M-100 260 C 280 180, 620 380, 960 220 C 1220 98, 1360 195, 1520 130"
          stroke="url(#bgSilkB)"
          strokeWidth="1.4"
        />
      </svg>

      {/* Warm Planetary Horizon Arc (inspired by floating card reference) */}
      {showHorizon && (
        <div
          className="absolute left-1/2 -bottom-[420px] h-[560px] w-[1240px] -translate-x-1/2 rounded-full"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(185, 130, 69, 0.16) 0%, rgba(33, 23, 15, 0.28) 45%, transparent 72%)",
            boxShadow: "0 -1px 45px rgba(244, 217, 160, 0.12)",
            borderTop: "1px solid rgba(244, 217, 160, 0.14)",
          }}
        />
      )}

      {/* Subtle Golden Particles */}
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className="animate-particle absolute rounded-full bg-[#F4D9A0]"
          style={{
            left: p.left,
            top: p.top,
            width: `${p.size}px`,
            height: `${p.size}px`,
            ["--p-dur" as string]: p.dur,
            ["--p-delay" as string]: p.delay,
          }}
        />
      ))}
    </div>
  );
}
