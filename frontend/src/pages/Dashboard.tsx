import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Box,
  Download,
  Eye,
  HardDrive,
  Layers,
  Loader2,
  PlusSquare,
  Sparkles,
} from "lucide-react";
import { StatusIndicator } from "../components/StatusIndicator";
import { TiltCard } from "../components/TiltCard";
import { api } from "../services/api";
import type { HealthResponse, HistoryListResponse } from "../types/api";
import { downloadFileFromApi } from "../utils/download";

interface DashboardProps {
  health: HealthResponse | null;
}

const HERO_PARTICLES = [
  { left: "58%", top: "24%", size: 2, dur: "6.5s", delay: "0s" },
  { left: "66%", top: "62%", size: 2.5, dur: "7.8s", delay: "0.9s" },
  { left: "73%", top: "36%", size: 2, dur: "5.9s", delay: "1.6s" },
  { left: "79%", top: "74%", size: 3, dur: "8.4s", delay: "0.4s" },
  { left: "84%", top: "22%", size: 2, dur: "7.2s", delay: "1.2s" },
  { left: "88%", top: "52%", size: 2.5, dur: "6.8s", delay: "2.1s" },
  { left: "92%", top: "31%", size: 2, dur: "7.5s", delay: "0.7s" },
  { left: "94%", top: "78%", size: 2, dur: "6.2s", delay: "1.9s" },
  { left: "62%", top: "82%", size: 2, dur: "8.1s", delay: "1.4s" },
  { left: "71%", top: "16%", size: 2.5, dur: "6.9s", delay: "2.4s" },
];

export function Dashboard({ health }: DashboardProps) {
  const [history, setHistory] = useState<HistoryListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const data = await api.getHistory();
      setHistory(data);
    } catch {
      // Backend unavailable or empty
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleDownload = async (
    jobId: string,
    url: string,
    modelName: string
  ) => {
    setDownloadError(null);
    setDownloadingId(jobId);
    try {
      await downloadFileFromApi(url, `${modelName}.glb`);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : "Failed to download GLB model."
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const recentItems = history?.items.slice(0, 6) ?? [];
  const stats = history?.stats;

  return (
    <div className="w-full space-y-8">
      {/* Full-Width Continuous Studio Hero Section */}
      <TiltCard
        maxTilt={3}
        depthZ={10}
        className="w-full overflow-hidden rounded-3xl mocha-glass border border-[#F4D9A0]/22 shadow-[0_24px_65px_rgba(0,0,0,0.7)]"
        innerClassName="relative w-full min-h-[260px] sm:min-h-[285px] flex items-center"
      >
        <img
          src="/studio-showcase.jpg"
          alt="Ditto3D Studio Preview"
          className="absolute inset-0 h-full w-full object-cover object-[72%_52%] sm:object-[center_52%] opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0907]/95 via-[#0B0907]/62 to-[#21170F]/18" />

        {/* Subtle Champagne-Gold Shimmer & Ambient Reflections Across Full Hero */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div
            className="absolute -right-16 -top-20 h-80 w-96 rounded-full blur-3xl opacity-45"
            style={{
              background:
                "radial-gradient(circle, rgba(244, 217, 160, 0.16) 0%, rgba(185, 130, 69, 0.08) 46%, transparent 74%)",
            }}
          />
          <div
            className="absolute right-[10%] -bottom-24 h-72 w-96 rounded-full blur-3xl opacity-50"
            style={{
              background:
                "radial-gradient(circle, rgba(200, 121, 44, 0.16) 0%, rgba(88, 70, 50, 0.08) 50%, transparent 76%)",
            }}
          />

          <svg
            viewBox="0 0 1200 360"
            preserveAspectRatio="none"
            className="animate-silk-drift absolute inset-0 h-full w-full opacity-55"
          >
            <defs>
              <linearGradient id="dash-silk-main" x1="15%" y1="50%" x2="100%" y2="20%">
                <stop offset="0%" stopColor="#F4D9A0" stopOpacity="0" />
                <stop offset="38%" stopColor="#B98245" stopOpacity="0.12" />
                <stop offset="72%" stopColor="#F4D9A0" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#FFF8ED" stopOpacity="0.16" />
              </linearGradient>
              <linearGradient id="dash-silk-soft" x1="20%" y1="80%" x2="100%" y2="40%">
                <stop offset="0%" stopColor="#C8792C" stopOpacity="0" />
                <stop offset="48%" stopColor="#C8792C" stopOpacity="0.14" />
                <stop offset="85%" stopColor="#F4D9A0" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#B98245" stopOpacity="0.06" />
              </linearGradient>
            </defs>

            <path
              d="M280,295 C490,260 640,120 860,145 C1015,163 1110,95 1200,32"
              fill="none"
              stroke="url(#dash-silk-main)"
              strokeWidth="2"
            />
            <path
              d="M320,330 C520,285 690,175 895,195 C1040,210 1125,155 1200,98"
              fill="none"
              stroke="url(#dash-silk-soft)"
              strokeWidth="1.5"
            />
          </svg>

          {HERO_PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="animate-particle absolute rounded-full bg-[#F4D9A0]"
              style={
                {
                  left: p.left,
                  top: p.top,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  boxShadow: "0 0 10px rgba(244, 217, 160, 0.45)",
                  "--p-dur": p.dur,
                  "--p-delay": p.delay,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        <div className="relative z-10 w-full p-7 sm:p-10 space-y-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4D9A0]">
            Private Creation Studio
          </p>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#FFF8ED] leading-tight">
            Turn Ideas Into 3D Reality
          </h1>
          <p className="text-sm text-[#F5EBDD]/75 max-w-2xl leading-relaxed">
            Upload a clear product or object photo, create a detailed 3D
            model, check it from every angle, and download when ready.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-4">
            <Link
              to="/generate"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F4D9A0] via-[#E5BE7E] to-[#B98245] px-6 py-3 text-sm font-semibold text-[#0B0907] shadow-[0_10px_28px_rgba(244,217,160,0.24)] hover:brightness-105 transition-all"
            >
              <Sparkles className="h-4 w-4" />
              Create 3D Model
              <ArrowRight className="h-4 w-4" />
            </Link>
            {health && (
              <span className="rounded-full border border-[#F4D9A0]/20 bg-[#21170F]/80 px-3.5 py-1.5 text-xs text-[#F5EBDD]/80">
                Studio Speed:{" "}
                <span className="text-[#F4D9A0] font-medium">
                  {health.cuda_available ? "Fast Mode" : "Standard Mode"}
                </span>
              </span>
            )}
          </div>
        </div>
      </TiltCard>

      {/* Real Workspace Statistics from Backend History */}
      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <TiltCard
            maxTilt={7}
            depthZ={14}
            className="rounded-2xl mocha-glass border border-[#F4D9A0]/16 p-5 flex items-center justify-between"
          >
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#F5EBDD]/55">
                Total Creations
              </p>
              <p className="mt-1 font-serif-display text-2xl font-semibold text-[#FFF8ED]">
                {stats.total_generations}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F4D9A0]/22 bg-[#0B0907]/75 text-[#F4D9A0]">
              <Layers className="h-4.5 w-4.5" />
            </div>
          </TiltCard>

          <TiltCard
            maxTilt={7}
            depthZ={14}
            className="rounded-2xl mocha-glass border border-[#F4D9A0]/16 p-5 flex items-center justify-between"
          >
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#F5EBDD]/55">
                Ready to View
              </p>
              <p className="mt-1 font-serif-display text-2xl font-semibold text-[#FFF8ED]">
                {stats.succeeded}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F4D9A0]/22 bg-[#0B0907]/75 text-[#F4D9A0]">
              <Box className="h-4.5 w-4.5" />
            </div>
          </TiltCard>

          <TiltCard
            maxTilt={7}
            depthZ={14}
            className="rounded-2xl mocha-glass border border-[#F4D9A0]/16 p-5 flex items-center justify-between"
          >
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#F5EBDD]/55">
                In Progress
              </p>
              <p className="mt-1 font-serif-display text-2xl font-semibold text-[#FFF8ED]">
                {stats.active}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F4D9A0]/22 bg-[#0B0907]/75 text-[#F4D9A0]">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
          </TiltCard>

          <TiltCard
            maxTilt={7}
            depthZ={14}
            className="rounded-2xl mocha-glass border border-[#F4D9A0]/16 p-5 flex items-center justify-between"
          >
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#F5EBDD]/55">
                Library Size
              </p>
              <p className="mt-1 font-serif-display text-2xl font-semibold text-[#FFF8ED]">
                {stats.total_glb_mb.toFixed(1)} MB
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F4D9A0]/22 bg-[#0B0907]/75 text-[#F4D9A0]">
              <HardDrive className="h-4.5 w-4.5" />
            </div>
          </TiltCard>
        </div>
      )}

      {downloadError && (
        <div className="rounded-2xl border border-[#D97C73]/35 bg-[#D97C73]/10 px-4 py-3 text-xs text-[#F8D0CB]">
          {downloadError}
        </div>
      )}

      {/* Recent Creations */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif-display text-xl font-semibold text-[#FFF8ED]">
            Recent 3D Creations
          </h2>
          <Link
            to="/history"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4D9A0] hover:text-[#FFF8ED] transition-colors"
          >
            View All Library
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="rounded-2xl mocha-glass border border-[#F4D9A0]/14 p-10 text-center text-sm text-[#F5EBDD]/65">
            Loading recent creations...
          </div>
        ) : recentItems.length > 0 ? (
          <div className="space-y-3">
            {recentItems.map((item) => {
              const thumb = api.resolveUrl(item.preview_image_url);
              const dateStr = new Date(item.created_at).toLocaleDateString(
                undefined,
                { month: "short", day: "numeric", year: "numeric" }
              );

              return (
                <div
                  key={item.job_id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl mocha-glass border border-[#F4D9A0]/14 px-4 py-3.5 hover:border-[#F4D9A0]/35 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="h-14 w-16 shrink-0 overflow-hidden rounded-xl border border-[#F4D9A0]/12 bg-[#0B0907] flex items-center justify-center">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={item.model_name}
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        <Box className="h-5 w-5 text-[#F4D9A0]/45" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#FFF8ED]">
                        {item.model_name}.glb
                      </p>
                      <p className="mt-0.5 text-xs text-[#F5EBDD]/60">
                        {dateStr}
                        {item.glb_size_mb != null
                          ? ` • ${item.glb_size_mb.toFixed(2)} MB`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 ml-auto">
                    <StatusIndicator status={item.status} />

                    {item.status === "succeeded" && (
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/results/${item.job_id}`}
                          title="Inspect in 3D Studio"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#F4D9A0]/20 bg-[#21170F] text-[#F4D9A0] hover:border-[#F4D9A0]/55 transition-colors"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        {item.download_url && (
                          <button
                            type="button"
                            disabled={downloadingId === item.job_id}
                            onClick={() =>
                              handleDownload(
                                item.job_id,
                                item.download_url!,
                                item.model_name
                              )
                            }
                            title="Download GLB Model"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#F4D9A0]/20 bg-[#21170F] text-[#FFF8ED] hover:border-[#F4D9A0]/55 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            {downloadingId === item.job_id ? (
                              <Loader2 className="h-4 w-4 animate-spin text-[#F4D9A0]" />
                            ) : (
                              <Download className="h-4 w-4" />
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <TiltCard
            maxTilt={4}
            depthZ={10}
            className="rounded-3xl mocha-glass border border-dashed border-[#F4D9A0]/25 p-12 text-center space-y-3"
          >
            <PlusSquare
              className="mx-auto h-9 w-9 text-[#F4D9A0]"
              strokeWidth={1.6}
            />
            <p className="font-serif-display text-lg font-semibold text-[#FFF8ED]">
              Your studio shelf awaits its first creation
            </p>
            <p className="text-xs text-[#F5EBDD]/68 max-w-sm mx-auto">
              Upload a clean JPG or PNG product photo to generate and inspect
              your first 3D asset.
            </p>
            <div className="pt-1">
              <Link
                to="/generate"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F4D9A0] to-[#B98245] px-6 py-2.5 text-xs font-semibold text-[#0B0907] hover:brightness-105 transition-all"
              >
                Create First Model
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </TiltCard>
        )}
      </section>
    </div>
  );
}
