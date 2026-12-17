import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  maxTilt?: number;
  depthZ?: number;
  float?: boolean;
  floatDuration?: string | number;
  floatDelay?: string | number;
  floatAmplitude?: string | number;
  baseRotateX?: number;
  baseRotateY?: number;
}

/**
 * Interactive 3D tilt container with cursor-following champagne-gold spotlight.
 * Floating motion runs on the outer wrapper so it never conflicts with pointer tilt.
 */
export function TiltCard({
  children,
  className = "",
  innerClassName = "",
  maxTilt = 7,
  depthZ = 14,
  float = false,
  floatDuration = "8s",
  floatDelay = "0s",
  floatAmplitude = "-8px",
  baseRotateX = 0,
  baseRotateY = 0,
}: TiltCardProps) {
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const [interactive, setInteractive] = useState(false);
  const [tilt, setTilt] = useState({
    rx: baseRotateX,
    ry: baseRotateY,
    tz: 0,
    gx: 50,
    gy: 50,
    hovered: false,
  });

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    setInteractive(!reduced && finePointer);
  }, []);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!interactive || !surfaceRef.current) return;
    const rect = surfaceRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = baseRotateY + (px - 0.5) * 2 * maxTilt;
    const rx = baseRotateX - (py - 0.5) * 2 * maxTilt;
    setTilt({
      rx,
      ry,
      tz: depthZ,
      gx: px * 100,
      gy: py * 100,
      hovered: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({
      rx: baseRotateX,
      ry: baseRotateY,
      tz: 0,
      gx: 50,
      gy: 50,
      hovered: false,
    });
  };

  const formatDuration = (v: string | number) => (typeof v === "number" ? `${v}s` : v);
  const formatAmplitude = (v: string | number) =>
    typeof v === "number" ? `-${Math.abs(v)}px` : v;

  const outerStyle: CSSProperties | undefined = float
    ? ({
        "--float-dur": formatDuration(floatDuration),
        "--float-delay": formatDuration(floatDelay),
        "--float-y": formatAmplitude(floatAmplitude),
      } as CSSProperties)
    : undefined;

  return (
    <div
      className={`${float ? "animate-float-panel" : ""} ${className}`}
      style={{
        perspective: "1100px",
        ...outerStyle,
      }}
    >
      <div
        ref={surfaceRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className={`relative w-full h-full transition-transform duration-300 ease-out will-change-transform ${innerClassName}`}
        style={{
          transformStyle: "preserve-3d",
          transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(
            2
          )}deg) translateZ(${tilt.tz}px)`,
          boxShadow: tilt.hovered
            ? "0 30px 70px -20px rgba(0, 0, 0, 0.92), 0 0 40px -15px rgba(244, 217, 160, 0.16)"
            : undefined,
        }}
      >
        {/* Cursor-following champagne-gold radial sheen */}
        <div
          className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
          style={{
            opacity: tilt.hovered ? 1 : 0,
            background: `radial-gradient(320px circle at ${tilt.gx}% ${tilt.gy}%, rgba(244, 217, 160, 0.14), rgba(185, 130, 69, 0.05) 45%, transparent 72%)`,
          }}
          aria-hidden="true"
        />
        {children}
      </div>
    </div>
  );
}
