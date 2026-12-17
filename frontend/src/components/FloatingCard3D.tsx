import React, { useRef, useState } from 'react'

interface FloatingCard3DProps {
  children: React.ReactNode
  className?: string
  innerClassName?: string
  floatMode?: 'none' | 'slow' | 'subtle'
  maxTilt?: number
  elevationZ?: number
  interactive?: boolean
  onClick?: () => void
}

/**
 * Floating 3D perspective card with mouse-based tilt, translateZ depth,
 * and a subtle champagne-gold cursor spotlight.
 * Keeps float animation on an outer wrapper so it never conflicts with tilt.
 */
export const FloatingCard3D: React.FC<FloatingCard3DProps> = ({
  children,
  className = '',
  innerClassName = '',
  floatMode = 'none',
  maxTilt = 7,
  elevationZ = 14,
  interactive = true,
  onClick,
}) => {
  const cardRef = useRef<HTMLDivElement>(null)
  const [allowMotion] = useState(() => {
    if (typeof window === 'undefined' || !interactive) return false
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const coarse = window.matchMedia('(pointer: coarse)').matches
    return !reduced && !coarse
  })
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, tz: 0, scale: 1 })
  const [glow, setGlow] = useState({ x: 50, y: 50, opacity: 0 })

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!allowMotion || !cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height

    const ry = (px - 0.5) * 2 * maxTilt
    const rx = -(py - 0.5) * 2 * maxTilt

    setTilt({
      rx,
      ry,
      tz: elevationZ,
      scale: 1.012,
    })
    setGlow({
      x: px * 100,
      y: py * 100,
      opacity: 1,
    })
  }

  const handleMouseLeave = () => {
    if (!allowMotion) return
    setTilt({ rx: 0, ry: 0, tz: 0, scale: 1 })
    setGlow((prev) => ({ ...prev, opacity: 0 }))
  }

  const floatClass =
    floatMode === 'slow'
      ? 'animate-float-slow'
      : floatMode === 'subtle'
        ? 'animate-float-subtle'
        : ''

  return (
    <div className={`${floatClass} ${className}`} style={{ perspective: '1100px' }}>
      <div
        ref={cardRef}
        onClick={onClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className={`relative transition-[transform,box-shadow,border-color] duration-300 ease-out will-change-transform ${innerClassName}`}
        style={{
          transformStyle: 'preserve-3d',
          transform: allowMotion
            ? `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translateZ(${tilt.tz}px) scale3d(${tilt.scale}, ${tilt.scale}, 1)`
            : undefined,
        }}
      >
        {/* Champagne-gold cursor-following radial light */}
        {allowMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
            style={{
              opacity: glow.opacity,
              background: `radial-gradient(420px circle at ${glow.x}% ${glow.y}%, rgba(244, 217, 160, 0.14), rgba(200, 121, 44, 0.04) 45%, transparent 72%)`,
            }}
          />
        )}
        <div className="relative z-10 h-full">{children}</div>
      </div>
    </div>
  )
}
