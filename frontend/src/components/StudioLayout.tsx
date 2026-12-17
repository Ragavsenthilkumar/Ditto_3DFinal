import { useState, type ReactNode } from "react";
import { Bell, Menu } from "lucide-react";
import { Link } from "react-router-dom";
import type { HealthResponse } from "../types/api";
import type { StudioUser } from "../hooks/useStudioSession";
import { Sidebar } from "./Sidebar";
import { SilkBackdrop } from "./SilkBackdrop";

interface StudioLayoutProps {
  children: ReactNode;
  headerLeft?: ReactNode;
  user: StudioUser | null;
  health: HealthResponse | null;
  healthError?: string | null;
  onLogout: () => Promise<void> | void;
}

export function StudioLayout({
  children,
  headerLeft,
  user,
  health,
  healthError,
  onLogout,
}: StudioLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showStatusPopover, setShowStatusPopover] = useState(false);

  const initial = (user?.username || user?.email || "D").charAt(0).toUpperCase();
  const isOnline = Boolean(health && !healthError);

  return (
    <div className="relative min-h-screen bg-[#0B0907] text-[#F5EBDD] flex overflow-x-clip">
      <SilkBackdrop />

      <div className="relative z-10 flex w-full min-h-screen">
        <Sidebar
          onLogout={onLogout}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <header className="sticky top-3 z-30 mx-4 sm:mx-8 mt-3">
            <div className="mocha-glass rounded-2xl border border-[#F4D9A0]/16 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 shadow-[0_14px_40px_rgba(0,0,0,0.55)]">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#F4D9A0]/20 bg-[#21170F] text-[#FFF8ED]"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div className="min-w-0">{headerLeft}</div>
              </div>

              <div className="flex items-center gap-3 shrink-0 relative">
                <button
                  type="button"
                  onClick={() => setShowStatusPopover((v) => !v)}
                  title="Studio Service Status"
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#F4D9A0]/20 bg-[#21170F]/80 text-[#F4D9A0] hover:border-[#F4D9A0]/45 transition-colors cursor-pointer"
                >
                  <Bell className="h-4 w-4" strokeWidth={1.8} />
                  <span
                    className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full ${
                      isOnline ? "bg-[#7FA876]" : "bg-[#D97C73]"
                    }`}
                  />
                </button>

                {showStatusPopover && (
                  <div className="absolute right-0 top-12 w-72 rounded-2xl mocha-glass border border-[#F4D9A0]/25 p-4 shadow-2xl z-50 text-xs space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#FFF8ED]">
                        Studio Status
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          isOnline
                            ? "bg-[#4D6B49]/30 text-[#B8D7B2]"
                            : "bg-[#8E443D]/30 text-[#F2B5AF]"
                        }`}
                      >
                        {isOnline ? "Online" : "Offline"}
                      </span>
                    </div>
                    {health ? (
                      <div className="space-y-1 text-[#F5EBDD]/70">
                        <p>
                          Speed:{" "}
                          <span className="text-[#FFF8ED]">
                            {health.cuda_available
                              ? "Fast Mode"
                              : "Standard Mode"}
                          </span>
                        </p>
                        <p>
                          3D Creation:{" "}
                          <span className="text-[#FFF8ED]">
                            {health.model_checkpoint_status === "ready"
                              ? "Ready"
                              : health.model_checkpoint_status}
                          </span>
                        </p>
                      </div>
                    ) : (
                      <p className="text-[#F5EBDD]/65">
                        {healthError || "Studio backend is currently unreachable."}
                      </p>
                    )}
                  </div>
                )}

                <Link
                  to="/profile"
                  title={user?.username || "Studio Profile"}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#F4D9A0] to-[#B98245] text-sm font-semibold text-[#0B0907] shadow-[0_6px_18px_rgba(244,217,160,0.22)] hover:brightness-105 transition-all"
                >
                  {initial}
                </Link>
              </div>
            </div>
          </header>

          <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
