import { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Download,
  FileArchive,
  FileBox,
  FileJson,
  HardDrive,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { GenerationJobResponse } from "../types/api";
import { downloadFileFromApi } from "../utils/download";

interface DownloadPanelProps {
  job: GenerationJobResponse;
}

export function DownloadPanel({ job }: DownloadPanelProps) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const handleDownload = async () => {
    if (!job.download_url || downloading) return;
    setDownloadError(null);
    setDownloading(true);
    try {
      await downloadFileFromApi(job.download_url, `${job.model_name}.glb`);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : "Failed to download GLB model."
      );
    } finally {
      setDownloading(false);
    }
  };

  const formattedDate = new Date(job.created_at).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="space-y-4">
      {/* Olive-Green Success Banner */}
      <div className="rounded-2xl border border-[#6F966A]/35 bg-[#4D6B49]/20 p-4 flex items-start gap-3">
        <CheckCircle2 className="h-5 w-5 text-[#9CC796] shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-[#E8EFE6]">
            3D Model Generated
          </p>
          <p className="text-xs text-[#B2D3AC] mt-0.5">
            Your model is ready to view and download.
          </p>
        </div>
      </div>

      {/* Model Details Card */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#1C1A18] p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#F4F0EA]">Model Information</h3>

        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-[#8E877D]">
              <FileBox className="h-3.5 w-3.5" />
              Filename
            </span>
            <span className="truncate font-medium text-[#F4F0EA] max-w-[180px]">
              {job.model_name}.glb
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-[#8E877D]">
              <FileBox className="h-3.5 w-3.5" />
              Format
            </span>
            <span className="font-medium text-[#F4F0EA]">
              GLB (Standard 3D File)
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-[#8E877D]">
              <HardDrive className="h-3.5 w-3.5" />
              Size
            </span>
            <span className="font-medium text-[#F4F0EA]">
              {job.glb_size_mb != null ? `${job.glb_size_mb.toFixed(2)} MB` : "—"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-[#8E877D]">
              <Calendar className="h-3.5 w-3.5" />
              Created
            </span>
            <span className="font-medium text-[#F4F0EA] text-right">{formattedDate}</span>
          </div>

          {job.mesh_info && (
            <div className="pt-2.5 border-t border-[#F4D9A0]/12 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-lg bg-[#0B0907]/70 px-2.5 py-2">
                <span className="text-[#F5EBDD]/55 block">Quality Check</span>
                <span className="font-medium text-[#B8D7B2]">Passed</span>
              </div>
              <div className="rounded-lg bg-[#0B0907]/70 px-2.5 py-2">
                <span className="text-[#F5EBDD]/55 block">Model Details</span>
                <span className="font-medium text-[#FFF8ED]">
                  Ready to use
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {downloadError && (
        <div className="rounded-xl border border-[#A85A52]/40 bg-[#8E443D]/15 px-3.5 py-2.5 text-xs text-[#E6A49E]">
          {downloadError}
        </div>
      )}

      {/* Actions */}
      <div className="space-y-2.5">
        {job.download_url && (
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownload}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F4D9A0] via-[#E5BE7E] to-[#B98245] px-5 py-3.5 text-sm font-semibold text-[#0B0907] hover:brightness-105 disabled:opacity-60 transition-all cursor-pointer"
          >
            {downloading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Downloading...
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Download Your 3D Model (GLB)
              </>
            )}
          </button>
        )}

        <p className="text-[11px] text-[#F5EBDD]/58 leading-relaxed">
          Saved as a standard 3D file (GLB) that opens easily on websites, AR
          previews, and creative tools.
        </p>

        <Link
          to="/generate"
          className="flex w-full items-center justify-center gap-2 rounded-full border border-[#F4D9A0]/20 bg-[#21170F] px-5 py-3 text-sm font-medium text-[#FFF8ED] hover:border-[#F4D9A0]/45 transition-colors"
        >
          <RotateCcw className="h-4 w-4 text-[#F4D9A0]" />
          Create Another Model
        </Link>
      </div>
    </div>
  );
}

interface BatchDownloadPanelProps {
  zipUrl: string | null;
  reportUrl: string | null;
}

export function BatchDownloadPanel({ zipUrl, reportUrl }: BatchDownloadPanelProps) {
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3">
        {zipUrl && (
          <button
            type="button"
            onClick={() =>
              void downloadFileFromApi(zipUrl, "Ditto3D_Models.zip").catch((e) =>
                setError(e instanceof Error ? e.message : "Failed to download ZIP")
              )
            }
            className="inline-flex items-center gap-2 rounded-full bg-[#D9B68C] px-5 py-2.5 text-xs font-semibold text-[#181614] hover:bg-[#E2C29B] transition-colors cursor-pointer"
          >
            <FileArchive className="h-4 w-4" />
            Download All Models (ZIP)
          </button>
        )}
        {reportUrl && (
          <button
            type="button"
            onClick={() =>
              void downloadFileFromApi(reportUrl, "Ditto3D_report.json").catch((e) =>
                setError(e instanceof Error ? e.message : "Failed to download report")
              )
            }
            className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-[#24211E] px-5 py-2.5 text-xs font-medium text-[#F4F0EA] hover:bg-[#2E2A26] transition-colors cursor-pointer"
          >
            <FileJson className="h-4 w-4" />
            Download Summary
          </button>
        )}
      </div>
      {error && <p className="text-xs text-[#E6A49E]">{error}</p>}
    </div>
  );
}
