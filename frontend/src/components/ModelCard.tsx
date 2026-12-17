import { useState } from "react";
import { Link } from "react-router-dom";
import { Box, Download, Eye, Loader2, Trash2 } from "lucide-react";
import { api } from "../services/api";
import type { HistoryItem } from "../types/api";
import { downloadFileFromApi } from "../utils/download";
import { StatusIndicator } from "./StatusIndicator";
import { TiltCard } from "./TiltCard";

interface ModelCardProps {
  item: HistoryItem;
  onDelete?: (jobId: string) => void;
  onDownloadError?: (message: string) => void;
}

export function ModelCard({ item, onDelete, onDownloadError }: ModelCardProps) {
  const previewUrl = api.resolveUrl(item.preview_image_url);
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (!item.download_url || downloading) return;
    setDownloading(true);
    try {
      await downloadFileFromApi(item.download_url, `${item.model_name}.glb`);
    } catch (err) {
      onDownloadError?.(
        err instanceof Error ? err.message : "Failed to download GLB model."
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <TiltCard
      maxTilt={7}
      depthZ={14}
      className="group flex flex-col overflow-hidden rounded-2xl mocha-glass border border-[#F4D9A0]/16 hover:border-[#F4D9A0]/42 transition-colors"
    >
      <div className="relative aspect-video bg-[#0B0907] flex items-center justify-center overflow-hidden border-b border-[#F4D9A0]/12">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={item.model_name}
            className="h-full w-full object-contain p-3 group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <Box className="h-10 w-10 text-[#F4D9A0]/35" />
        )}
        <div className="absolute top-3 right-3">
          <StatusIndicator status={item.status} />
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
        <div>
          <h3 className="truncate font-serif-display text-base font-semibold text-[#FFF8ED]">
            {item.model_name}
          </h3>
          <p className="mt-1 text-xs text-[#F5EBDD]/62">
            {new Date(item.created_at).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
            {item.glb_size_mb != null ? ` • ${item.glb_size_mb.toFixed(2)} MB` : ""}
          </p>
          {item.mesh_info && (
            <p className="mt-1 text-[11px] text-[#F4D9A0]/70">
              Quality Check Passed &bull; Ready to Preview
            </p>
          )}
        </div>

        <div className="flex min-h-[45px] items-center gap-2 pt-3 border-t border-[#F4D9A0]/12">
          {item.status === "succeeded" && (
            <>
              <Link
                to={`/results/${item.job_id}`}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#F4D9A0] to-[#B98245] px-3 py-2 text-xs font-semibold text-[#0B0907] hover:brightness-105 transition-all"
              >
                <Eye className="h-3.5 w-3.5" />
                View 3D
              </Link>
              {item.download_url && (
                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleDownload}
                  title="Download GLB"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#F4D9A0]/22 bg-[#21170F] px-3.5 py-2 text-xs font-medium text-[#FFF8ED] hover:border-[#F4D9A0]/50 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {downloading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F4D9A0]" />
                  ) : (
                    <Download className="h-3.5 w-3.5 text-[#F4D9A0]" />
                  )}
                  GLB
                </button>
              )}
            </>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(item.job_id)}
              title="Delete model"
              className="inline-flex items-center justify-center rounded-full border border-[#F4D9A0]/16 bg-[#21170F] p-2 text-[#F5EBDD]/60 hover:text-[#F2B5AF] hover:border-[#D97C73]/40 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </TiltCard>
  );
}
