import React, { useEffect, useRef, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { DittoLogo } from './DittoLogo'

export type PublicSectionId = 'home' | 'features' | 'showcase' | 'about'

const NAV_ITEMS: { id: PublicSectionId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'features', label: 'Features' },
  { id: 'showcase', label: 'Showcase' },
  { id: 'about', label: 'About' },
]

interface PublicNavbarProps {
  onProtectedAction: (targetPath: string) => void
  hasWorkspaceAccess: boolean
}

export const PublicNavbar: React.FC<PublicNavbarProps> = ({
  onProtectedAction,
  hasWorkspaceAccess,
}) => {
  const [activeSection, setActiveSection] = useState<PublicSectionId>('home')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const manualScrollLockUntilRef = useRef<number>(0)

  // Scroll to section accounting for floating navbar height
  const scrollToSection = (id: PublicSectionId, updateHash = true) => {
    const el = document.getElementById(id)
    if (!el) return

    setActiveSection(id)
    manualScrollLockUntilRef.current = Date.now() + 750
    setMobileOpen(false)

    if (updateHash) {
      window.history.replaceState(null, '', `#${id}`)
    }

    const navOffset = 98
    const top = el.getBoundingClientRect().top + window.scrollY - navOffset
    window.scrollTo({
      top: Math.max(0, top),
      behavior: 'smooth',
    })
  }

  // Handle initial hash navigation on mount/refresh
  useEffect(() => {
    const rawHash = window.location.hash.replace('#', '') as PublicSectionId
    if (NAV_ITEMS.some((item) => item.id === rawHash)) {
      setTimeout(() => {
        scrollToSection(rawHash, false)
      }, 60)
    }
  }, [])

  // Track subtle scrolled backdrop density
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 18)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Dynamic active navigation via IntersectionObserver
  useEffect(() => {
    const ratios = new Map<PublicSectionId, number>()
    NAV_ITEMS.forEach((item) => ratios.set(item.id, 0))

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const id = entry.target.id as PublicSectionId
          if (ratios.has(id)) {
            ratios.set(id, entry.isIntersecting ? entry.intersectionRatio : 0)
          }
        })

        // Do not flicker while a click-triggered smooth scroll is settling
        if (Date.now() < manualScrollLockUntilRef.current) return

        // Near top of page always keeps Home active
        if (window.scrollY < 80) {
          setActiveSection('home')
          return
        }

        // Near bottom of page activates About cleanly
        if (
          window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 40
        ) {
          setActiveSection('about')
          return
        }

        // Pick single section with largest visible ratio, breaking ties by viewport reading line
        let bestId: PublicSectionId | null = null
        let bestRatio = 0
        NAV_ITEMS.forEach(({ id }) => {
          const r = ratios.get(id) ?? 0
          if (r > bestRatio) {
            bestRatio = r
            bestId = id
          }
        })

        if (bestId && bestRatio > 0.04) {
          setActiveSection(bestId)
        } else {
          // Fallback: nearest section whose top is at or above reading line (nav + 28%)
          const readingLine = window.scrollY + 130
          let candidate: PublicSectionId = 'home'
          for (const { id } of NAV_ITEMS) {
            const el = document.getElementById(id)
            if (el && el.offsetTop <= readingLine) {
              candidate = id
            }
          }
          setActiveSection(candidate)
        }
      },
      {
        root: null,
        rootMargin: '-100px 0px -38% 0px',
        threshold: [0, 0.1, 0.25, 0.45, 0.65, 0.85],
      }
    )

    NAV_ITEMS.forEach(({ id }) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })

    return () => observer.disconnect()
  }, [])

  return (
    <header className="fixed top-4 right-0 left-0 z-50 px-4 sm:px-6 lg:px-8">
      <nav
        aria-label="Primary navigation"
        className={`mx-auto flex max-w-6xl items-center justify-between rounded-full px-4 py-2.5 sm:px-6 transition-all duration-300 ${
          scrolled
            ? 'glass-mocha-pill shadow-[0_22px_50px_-14px_rgba(0,0,0,0.9)]'
            : 'glass-mocha-pill'
        }`}
      >
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault()
            scrollToSection('home')
          }}
          className="focus:outline-none"
        >
          <DittoLogo size="sm" />
        </a>

        {/* Desktop center nav pills */}
        <div className="hidden md:flex items-center gap-1 rounded-full border border-[#F4D9A0]/12 bg-[#0B0907]/45 p-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault()
                  scrollToSection(item.id)
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-300 ${
                  isActive
                    ? 'bg-gradient-to-r from-[#F4D9A0]/28 via-[#F4D9A0]/22 to-[#B98245]/25 text-[#FFF8ED] shadow-[inset_0_0_0_1px_rgba(244,217,160,0.42),0_6px_18px_-6px_rgba(244,217,160,0.35)]'
                    : 'text-[#F5EBDD]/72 hover:text-[#FFF8ED] hover:bg-[#584632]/25'
                }`}
              >
                {item.label}
              </a>
            )
          })}
        </div>

        {/* Desktop right actions */}
        <div className="hidden md:flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onProtectedAction('/studio')}
            className="rounded-full px-4 py-2 text-sm font-medium text-[#F5EBDD] transition hover:text-[#F4D9A0]"
          >
            {hasWorkspaceAccess ? 'Open Studio' : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => onProtectedAction('/studio/create')}
            className="btn-champagne rounded-full px-5 py-2 text-sm font-semibold"
          >
            Get Started
          </button>
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#F4D9A0]/25 bg-[#21170F]/80 text-[#FFF8ED]"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </nav>

      {/* Mobile dropdown drawer */}
      {mobileOpen && (
        <div className="md:hidden mx-auto mt-2.5 max-w-6xl rounded-3xl glass-espresso p-4 shadow-2xl">
          <div className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault()
                    scrollToSection(item.id)
                  }}
                  className={`rounded-2xl px-4 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#F4D9A0]/20 text-[#FFF8ED] border border-[#F4D9A0]/35'
                      : 'text-[#F5EBDD]/80 hover:bg-[#584632]/30'
                  }`}
                >
                  {item.label}
                </a>
              )
            })}
          </div>
          <div className="mt-3 flex flex-col gap-2 border-t border-[#F4D9A0]/15 pt-3">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false)
                onProtectedAction('/studio')
              }}
              className="btn-outline-gold w-full rounded-full px-4 py-2.5 text-sm font-medium"
            >
              {hasWorkspaceAccess ? 'Open Studio' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false)
                onProtectedAction('/studio/create')
              }}
              className="btn-champagne w-full rounded-full px-4 py-2.5 text-sm font-semibold"
            >
              Get Started
            </button>
          </div>
        </div>
      )}
    </header>
  )
}
