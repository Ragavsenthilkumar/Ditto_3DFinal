import { useEffect, useState } from "react";
import { StudioLogo } from "./StudioLogo";

interface CinematicIntroProps {
  onComplete: () => void;
}

export function CinematicIntro({ onComplete }: CinematicIntroProps) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 1750);
    const doneTimer = setTimeout(() => onComplete(), 2350);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const handleSkip = () => {
    setFading(true);
    setTimeout(() => onComplete(), 260);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B0907] px-6 transition-opacity duration-500 ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      role="dialog"
      aria-label="Ditto3D brand introduction"
    >
      {/* Espresso & Champagne-Gold Silk Glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(56% 48% at 50% 48%, rgba(88, 70, 50, 0.38) 0%, rgba(33, 23, 15, 0.45) 44%, #0B0907 100%)",
        }}
      />

      <svg
        viewBox="0 0 1440 600"
        fill="none"
        preserveAspectRatio="none"
        className="animate-silk-drift pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-[65%] w-full opacity-80"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="introWave1" x1="0" y1="300" x2="1440" y2="300" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B98245" stopOpacity="0" />
            <stop offset="35%" stopColor="#F4D9A0" stopOpacity="0.45" />
            <stop offset="52%" stopColor="#FFF8ED" stopOpacity="0.55" />
            <stop offset="72%" stopColor="#C8792C" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#584632" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M-60 360 C 280 220, 520 470, 820 290 C 1080 135, 1280 310, 1500 200"
          stroke="url(#introWave1)"
          strokeWidth="2.4"
        />
        <path
          d="M-60 390 C 300 250, 540 500, 840 320 C 1100 165, 1300 340, 1500 230"
          stroke="url(#introWave1)"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
      </svg>

      {/* Center Emblem Reveal */}
      <div className="animate-intro-reveal relative z-10 flex flex-col items-center text-center space-y-5">
        <StudioLogo size="xl" showWordmark={false} />
        <div className="space-y-2">
          <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#FFF8ED]">
            Ditto<span className="gold-gradient-text">3D</span>
          </h1>
          <p className="text-xs sm:text-sm font-medium uppercase tracking-[0.34em] text-[#F4D9A0]">
            Dream &bull; Design &bull; Create
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleSkip}
        className="relative z-10 mt-12 rounded-full border border-[#F4D9A0]/25 bg-[#21170F]/70 px-5 py-2 text-xs font-medium text-[#F5EBDD] hover:border-[#F4D9A0]/60 hover:text-[#FFF8ED] transition-colors cursor-pointer"
      >
        Skip Intro
      </button>
    </div>
  );
}
