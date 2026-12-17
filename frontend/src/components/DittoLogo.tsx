import React from 'react'

interface DittoLogoProps {
  size?: 'sm' | 'md' | 'lg'
  showText?: boolean
}

export const DittoLogo: React.FC<DittoLogoProps> = ({
  size = 'md',
  showText = true,
}) => {
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 40 : 32
  const textClass =
    size === 'sm'
      ? 'text-lg'
      : size === 'lg'
        ? 'text-2xl'
        : 'text-xl'

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-[0_4px_12px_rgba(244,217,160,0.28)]"
      >
        <defs>
          <linearGradient id="dittoCubeTop" x1="8" y1="4" x2="32" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF8ED" />
            <stop offset="55%" stopColor="#F4D9A0" />
            <stop offset="100%" stopColor="#B98245" />
          </linearGradient>
          <linearGradient id="dittoCubeLeft" x1="6" y1="14" x2="20" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C8792C" />
            <stop offset="100%" stopColor="#584632" />
          </linearGradient>
          <linearGradient id="dittoCubeRight" x1="20" y1="16" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B98245" />
            <stop offset="100%" stopColor="#21170F" />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="11"
          fill="#1A120C"
          stroke="rgba(244, 217, 160, 0.35)"
          strokeWidth="1.2"
        />
        {/* Isometric 3D prism */}
        <path d="M20 7.5L31 13.8L20 20.1L9 13.8L20 7.5Z" fill="url(#dittoCubeTop)" />
        <path d="M9 13.8L20 20.1V32.5L9 26.2V13.8Z" fill="url(#dittoCubeLeft)" />
        <path d="M31 13.8L20 20.1V32.5L31 26.2V13.8Z" fill="url(#dittoCubeRight)" />
        <path
          d="M20 7.5L31 13.8V26.2L20 32.5L9 26.2V13.8L20 7.5Z"
          stroke="#F4D9A0"
          strokeOpacity="0.65"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
      </svg>

      {showText && (
        <span className={`font-display font-semibold tracking-tight text-[#FFF8ED] ${textClass}`}>
          Ditto<span className="text-[#F4D9A0]">3D</span>
        </span>
      )}
    </span>
  )
}
