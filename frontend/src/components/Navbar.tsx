import { Link, useLocation } from "react-router-dom";
import { Box, Cpu, History, Info, LayoutDashboard, Sparkles } from "lucide-react";
import type { HealthResponse } from "../types/api";

interface NavbarProps {
  health: HealthResponse | null;
  healthError: string | null;
}

const navLinks = [
  { to: "/", label: "Home", icon: Box },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/generate", label: "Generate", icon: Sparkles },
  { to: "/history", label: "History", icon: History },
  { to: "/about", label: "About", icon: Info },
];

export function Navbar({ health, healthError }: NavbarProps) {
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-3 group">
          <img src="/logo.svg" alt="Ditto3D logo" className="h-9 w-9 rounded-lg shadow-sm" />
          <div>
            <span className="text-lg font-semibold tracking-tight text-white">
              Ditto3D
            </span>
            <span className="hidden sm:block text-[11px] text-slate-400 leading-none">
              AI Image to 3D
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map(({ to, label, icon: Icon }) => {
            const active = pathname === to || (to !== "/" && pathname.startsWith(to));
            return (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-indigo-500/15 text-indigo-300"
                    : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
              healthError
                ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                : health?.cuda_available
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-amber-500/30 bg-amber-500/10 text-amber-300"
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {healthError
                ? "API Offline"
                : health?.cuda_available
                ? health.gpu_name || "CUDA Ready"
                : health
                ? "CPU Mode"
                : "Connecting..."}
            </span>
          </div>
          <Link
            to="/generate"
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-500 transition-colors"
          >
            New 3D Model
          </Link>
        </div>
      </div>
    </header>
  );
}
