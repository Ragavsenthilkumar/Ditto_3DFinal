import { RefreshCw, Trash2 } from "lucide-react";

interface ImagePreviewProps {
  src: string;
  filename: string;
  dimensions?: string;
  sizeLabel?: string;
  disabled?: boolean;
  onRemove?: () => void;
  onReplace?: () => void;
}

export function ImagePreview({
  src,
  filename,
  dimensions,
  sizeLabel,
  disabled = false,
  onRemove,
  onReplace,
}: ImagePreviewProps) {
  return (
    <div className="overflow-hidden rounded-3xl mocha-glass border border-[#F4D9A0]/18">
      <div className="flex items-center justify-between border-b border-[#F4D9A0]/12 px-4 py-3">
        <span className="text-xs font-semibold text-[#FFF8ED]">Image Preview</span>
        <div className="flex items-center gap-1.5">
          {onReplace && (
            <button
              type="button"
              disabled={disabled}
              onClick={onReplace}
              title="Replace image"
              className="inline-flex items-center gap-1 rounded-full border border-[#F4D9A0]/20 bg-[#21170F] px-3 py-1 text-[11px] font-medium text-[#F5EBDD] hover:border-[#F4D9A0]/45 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3 text-[#F4D9A0]" />
              Replace
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              disabled={disabled}
              onClick={onRemove}
              title="Remove image"
              className="inline-flex items-center justify-center rounded-full border border-[#F4D9A0]/16 bg-[#21170F] p-1.5 text-[#F5EBDD]/65 hover:text-[#F2B5AF] disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="relative aspect-[4/3] w-full bg-[#0B0907] flex items-center justify-center p-4">
        <img
          src={src}
          alt={filename}
          className="max-h-full max-w-full rounded-xl object-contain"
        />
      </div>

      <div className="border-t border-[#F4D9A0]/12 px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
        <span className="truncate font-medium text-[#FFF8ED]">{filename}</span>
        <span className="shrink-0 text-[#F5EBDD]/55">
          {[dimensions, sizeLabel].filter(Boolean).join(" • ")}
        </span>
      </div>
    </div>
  );
}
