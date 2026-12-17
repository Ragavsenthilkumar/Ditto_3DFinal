import React from 'react'

/**
 * Ambient warm espresso lighting and flowing champagne-gold background waves.
 */
export const WaveBackground: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Subtle golden & warm mocha ambient glows */}
      <div
        className="absolute -top-40 left-[-10%] h-[580px] w-[580px] rounded-full opacity-45 blur-[130px]"
        style={{
          background:
            'radial-gradient(circle, rgba(200, 121, 44, 0.22) 0%, rgba(88, 70, 50, 0.12) 48%, transparent 72%)',
        }}
      />
      <div
        className="absolute top-[12%] right-[-8%] h-[680px] w-[680px] rounded-full opacity-55 blur-[140px]"
        style={{
          background:
            'radial-gradient(circle, rgba(244, 217, 160, 0.16) 0%, rgba(185, 130, 69, 0.1) 45%, transparent 72%)',
        }}
      />
      <div
        className="absolute bottom-[-18%] left-[28%] h-[540px] w-[640px] rounded-full opacity-35 blur-[140px]"
        style={{
          background:
            'radial-gradient(circle, rgba(185, 130, 69, 0.16) 0%, rgba(33, 23, 15, 0.22) 55%, transparent 78%)',
        }}
      />

      {/* Flowing golden contour waves */}
      <svg
        className="absolute inset-0 h-full w-full opacity-45"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        fill="none"
      >
        <defs>
          <linearGradient id="dittoWaveGold" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#B98245" stopOpacity="0" />
            <stop offset="35%" stopColor="#F4D9A0" stopOpacity="0.24" />
            <stop offset="68%" stopColor="#C8792C" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#B98245" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="dittoWaveSoft" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#584632" stopOpacity="0" />
            <stop offset="50%" stopColor="#F4D9A0" stopOpacity="0.13" />
            <stop offset="100%" stopColor="#584632" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path
          d="M-80 260 C 240 160, 480 390, 820 270 C 1100 170, 1280 290, 1520 210"
          stroke="url(#dittoWaveGold)"
          strokeWidth="1.2"
        />
        <path
          d="M-100 310 C 260 205, 510 435, 850 310 C 1130 205, 1300 330, 1540 250"
          stroke="url(#dittoWaveSoft)"
          strokeWidth="1"
        />
        <path
          d="M-60 560 C 290 460, 580 680, 920 540 C 1180 435, 1330 570, 1520 500"
          stroke="url(#dittoWaveGold)"
          strokeWidth="1.1"
        />
        <path
          d="M-80 620 C 310 515, 620 730, 950 590 C 1210 480, 1350 615, 1540 555"
          stroke="url(#dittoWaveSoft)"
          strokeWidth="0.9"
        />
        <path
          d="M-40 780 C 340 700, 660 850, 1020 740 C 1260 668, 1390 760, 1520 720"
          stroke="url(#dittoWaveSoft)"
          strokeWidth="0.8"
        />
      </svg>
    </div>
  )
}
