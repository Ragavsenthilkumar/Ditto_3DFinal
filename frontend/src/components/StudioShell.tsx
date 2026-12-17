import React, { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  FileCheck2,
  FolderPlus,
  Home,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from 'lucide-react'
import { dittoApi } from '../services/api'
import type { HealthResponse } from '../types/api'
import { DittoLogo } from './DittoLogo'
import { WaveBackground } from './WaveBackground'

interface StudioShellProps {
  children: React.ReactNode
  onExitStudio: () => void
}

const STUDIO_NAV = [
  { to: '/studio', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/studio/create', label: 'New Project', icon: FolderPlus, end: false },
  { to: '/studio/combine', label: 'Combine Models', icon: Layers, end: false },
  { to: '/studio/check', label: 'Check a Model', icon: FileCheck2, end: false },
]

export const StudioShell: React.FC<StudioShellProps> = ({
  children,
  onExitStudio,
}) => {
  const navigate = useNavigate()
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [offline, setOffline] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    let active = true
    dittoApi
      .getHealth()
      .then((res) => {
        if (active) {
          setHealth(res)
          setOffline(false)
        }
      })
      .catch(() => {
        if (active) setOffline(true)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="relative min-h-screen bg-[#0B0907] text-[#F5EBDD]">
      <WaveBackground />

      <header className="sticky top-4 z-40 px-4 pt-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between rounded-full glass-mocha-pill px-4 py-2.5 sm:px-6">
          <Link to="/" className="focus:outline-none">
            <DittoLogo size="sm" />
          </Link>

          <nav aria-label="Studio navigation" className="hidden lg:flex items-center gap-1 rounded-full border border-[#F4D9A0]/12 bg-[#0B0907]/45 p-1">
            {STUDIO_NAV.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-[#F4D9A0]/28 to-[#B98245]/25 text-[#FFF8ED] shadow-[inset_0_0_0_1px_rgba(244,217,160,0.42)]'
                        : 'text-[#F5EBDD]/75 hover:bg-[#584632]/25 hover:text-[#FFF8ED]'
                    }`
                  }
                >
                  <Icon className="h-3.5 w-3.5 text-[#F4D9A0]" />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </nav>

          <div className="hidden lg:flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium ${
                offline
                  ? 'border-[#C8792C]/40 bg-[#21170F] text-[#F4D9A0]'
                  : 'border-[#F4D9A0]/25 bg-[#140E0A]/80 text-[#F5EBDD]/85'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  offline ? 'bg-[#C8792C]' : 'bg-[#F4D9A0]'
                }`}
              />
              {offline
                ? 'Server Offline'
                : health?.hardware?.cuda_available
                  ? 'Studio Ready (Graphics Accelerated)'
                  : 'Studio Ready (Local Mode)'}
            </span>

            <Link
              to="/"
              className="inline-flex items-center gap-1 rounded-full border border-[#F4D9A0]/20 px-3 py-1.5 text-xs font-medium text-[#F5EBDD]/80 transition hover:border-[#F4D9A0]/45 hover:text-[#FFF8ED]"
            >
              <Home className="h-3.5 w-3.5" />
              <span>Public Site</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                onExitStudio()
                navigate('/')
              }}
              title="Leave Local Studio"
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium text-[#F5EBDD]/70 transition hover:text-[#F4D9A0]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Exit</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle studio menu"
            className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#F4D9A0]/25 bg-[#21170F]/80 text-[#FFF8ED]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="lg:hidden mx-auto mt-2.5 max-w-6xl rounded-3xl glass-espresso p-4">
            <div className="flex flex-col gap-1.5">
              {STUDIO_NAV.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-medium ${
                        isActive
                          ? 'bg-[#F4D9A0]/20 text-[#FFF8ED] border border-[#F4D9A0]/35'
                          : 'text-[#F5EBDD]/80 hover:bg-[#584632]/30'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 text-[#F4D9A0]" />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-medium text-[#F5EBDD]/80 hover:bg-[#584632]/30"
              >
                <Home className="h-4 w-4 text-[#F4D9A0]" />
                <span>Public Site</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {children}
      </main>
    </div>
  )
}
