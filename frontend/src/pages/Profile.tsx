import { Cpu, Info, LogOut, Mail, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { TiltCard } from "../components/TiltCard";
import type { StudioUser } from "../hooks/useStudioSession";
import type { HealthResponse } from "../types/api";

interface ProfileProps {
  user: StudioUser | null;
  health: HealthResponse | null;
  onLogout: () => Promise<void> | void;
}

export function Profile({ user, health, onLogout }: ProfileProps) {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await onLogout();
    navigate("/", { replace: true });
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-serif-display text-3xl font-semibold text-[#FFF8ED]">
          Studio Profile
        </h1>
        <p className="mt-1 text-sm text-[#F5EBDD]/68">
          Manage your private account credentials and Ditto3D studio status.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <TiltCard
          maxTilt={6}
          depthZ={12}
          className="rounded-3xl mocha-glass border border-[#F4D9A0]/18 p-6 space-y-5"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#F4D9A0] to-[#B98245] text-xl font-semibold text-[#0B0907] shadow-[0_8px_22px_rgba(244,217,160,0.22)]">
              {(user?.username || "D").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="font-serif-display text-xl font-semibold text-[#FFF8ED] truncate">
                {user?.username || "Studio Creator"}
              </h2>
              <p className="text-xs text-[#F5EBDD]/68 flex items-center gap-1.5 mt-0.5 truncate">
                <Mail className="h-3.5 w-3.5 text-[#F4D9A0]" />
                {user?.email || "—"}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#4D6B49]/30 px-2.5 py-0.5 text-[11px] font-medium text-[#B8D7B2]">
                  <ShieldCheck className="h-3 w-3" />
                  Active Account
                </span>
                <span className="inline-flex items-center rounded-full border border-[#F4D9A0]/20 bg-[#21170F] px-2.5 py-0.5 text-[11px] text-[#F4D9A0]">
                  Email &amp; Password
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-full border border-[#F4D9A0]/22 bg-[#21170F] px-5 py-2.5 text-sm font-medium text-[#FFF8ED] hover:border-[#F4D9A0]/50 transition-all cursor-pointer"
          >
            <LogOut className="h-4 w-4 text-[#F4D9A0]" />
            <span>Sign Out</span>
          </button>
        </TiltCard>

        <TiltCard
          maxTilt={6}
          depthZ={12}
          className="rounded-3xl mocha-glass border border-[#F4D9A0]/18 p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#F4D9A0]" />
            <h2 className="font-serif-display text-lg font-semibold text-[#FFF8ED]">
              Workspace Status
            </h2>
          </div>

          {health ? (
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-[#F4D9A0]/12">
                <span className="text-[#F5EBDD]/65">Studio Speed</span>
                <span className="font-medium text-[#FFF8ED]">
                  {health.cuda_available ? "Fast Mode" : "Standard Mode"}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#F4D9A0]/12">
                <span className="text-[#F5EBDD]/65">3D Creation</span>
                <span className="font-medium text-[#B8D7B2]">
                  {health.model_checkpoint_status === "ready"
                    ? "Ready"
                    : health.model_checkpoint_status}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[#F5EBDD]/65">Background Cleanup</span>
                <span className="font-medium text-[#FFF8ED]">
                  {health.rembg_available ? "Automatic" : "Unavailable"}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#F4D9A0]/15 bg-[#0B0907]/60 p-4 text-xs text-[#F5EBDD]/68 flex items-center gap-2.5">
              <Info className="h-4 w-4 text-[#F4D9A0] shrink-0" />
              <span>Studio service status is currently unavailable.</span>
            </div>
          )}
        </TiltCard>
      </div>
    </div>
  );
}
