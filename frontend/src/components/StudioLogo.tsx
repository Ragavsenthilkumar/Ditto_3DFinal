interface StudioLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  subtitle?: string;
  showWordmark?: boolean;
}

export function StudioLogo({
  size = "md",
  subtitle,
  showWordmark = true,
}: StudioLogoProps) {
  const iconSize =
    size === "xl"
      ? "h-16 w-16"
      : size === "lg"
      ? "h-9 w-9"
      : size === "sm"
      ? "h-6 w-6"
      : "h-8 w-8";
  const textSize =
    size === "xl"
      ? "text-4xl"
      : size === "lg"
      ? "text-xl"
      : size === "sm"
      ? "text-base"
      : "text-lg";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className={`${iconSize} shrink-0 drop-shadow-[0_4px_14px_rgba(244,217,160,0.18)]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id="dittoDGold"
            x1="14"
            y1="12"
            x2="50"
            y2="52"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFF8ED" />
            <stop offset="38%" stopColor="#F4D9A0" />
            <stop offset="76%" stopColor="#B98245" />
            <stop offset="100%" stopColor="#C8792C" />
          </linearGradient>
          <linearGradient
            id="dittoSilkWave"
            x1="4"
            y1="38"
            x2="60"
            y2="28"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#B98245" />
            <stop offset="36%" stopColor="#F4D9A0" />
            <stop offset="56%" stopColor="#FFF8ED" />
            <stop offset="100%" stopColor="#C8792C" />
          </linearGradient>
        </defs>
        <path
          d="M15 13H31.5C44 13 51 20.8 51 32C51 43.2 44 51 31.5 51H15V48.2C17.8 48.2 19 46.8 19 43.8V20.2C19 17.2 17.8 15.8 15 15.8V13ZM25.2 17.6V46.4H31C39.6 46.4 44.2 40.8 44.2 32C44.2 23.2 39.6 17.6 31 17.6H25.2Z"
          fill="url(#dittoDGold)"
        />
        <path
          d="M4 39C13.5 37.8 19 31.2 26 28.2C32.2 25.6 35.4 36.8 43.4 37.8C50 38.6 55.6 34.6 61 28C55.2 32.8 49.6 35 43.8 34C36.6 32.6 33.4 21.4 25.2 24.2C17.6 26.8 13 35.8 4 39Z"
          fill="url(#dittoSilkWave)"
        />
      </svg>

      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-serif-display font-semibold tracking-tight text-[#FFF8ED] ${textSize}`}
          >
            Ditto<span className="text-[#F4D9A0]">3D</span>
          </span>
          {subtitle && (
            <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#B98245]">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
