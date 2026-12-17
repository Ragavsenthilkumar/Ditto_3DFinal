import { useRef, useState } from "react";
import { ImagePlus, UploadCloud } from "lucide-react";

interface ImageUploaderProps {
  multiple?: boolean;
  disabled?: boolean;
  onFilesSelected: (files: File[]) => void;
  onValidationError?: (message: string) => void;
}

const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png"]);
const ALLOWED_EXTS = /\.(jpe?g|png)$/i;
const MAX_FILE_MB = 25;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;

export function ImageUploader({
  multiple = false,
  disabled = false,
  onFilesSelected,
  onValidationError,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const validateAndEmit = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const valid: File[] = [];
    const formatErrors: string[] = [];
    const sizeErrors: string[] = [];

    for (const file of Array.from(fileList)) {
      const validType = ALLOWED_TYPES.has(file.type) || ALLOWED_EXTS.test(file.name);
      if (!validType) {
        formatErrors.push(file.name);
        continue;
      }
      if (file.size === 0 || file.size > MAX_FILE_BYTES) {
        sizeErrors.push(file.name);
        continue;
      }
      valid.push(file);
    }

    if (onValidationError) {
      if (formatErrors.length > 0) {
        onValidationError(
          `Unsupported format for: ${formatErrors.join(", ")}. Please upload JPG, JPEG, or PNG images.`
        );
      } else if (sizeErrors.length > 0) {
        onValidationError(
          `File size invalid for: ${sizeErrors.join(", ")}. Images must be under ${MAX_FILE_MB} MB.`
        );
      }
    }

    if (valid.length > 0) {
      onFilesSelected(multiple ? valid : [valid[0]]);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (!disabled) validateAndEmit(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      className={`relative flex flex-col items-center justify-center rounded-3xl border-2 border-dashed p-10 sm:p-12 text-center transition-all min-h-[300px] mocha-glass ${
        dragging
          ? "border-[#F4D9A0] bg-[#584632]/25"
          : "border-[#F4D9A0]/25 hover:border-[#F4D9A0]/55"
      } ${disabled ? "opacity-50 pointer-events-none" : "cursor-pointer"}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        multiple={multiple}
        disabled={disabled}
        className="hidden"
        onChange={(e) => {
          validateAndEmit(e.target.files);
          e.target.value = "";
        }}
      />

      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F4D9A0]/25 bg-[#0B0907]/85 text-[#F4D9A0]">
        {multiple ? (
          <ImagePlus className="h-6 w-6" strokeWidth={1.7} />
        ) : (
          <UploadCloud className="h-6 w-6" strokeWidth={1.7} />
        )}
      </div>

      <h3 className="font-serif-display text-lg font-semibold text-[#FFF8ED]">
        {multiple
          ? "Drag & drop your images here"
          : "Drag & drop your image here"}
      </h3>
      <p className="mt-1 text-xs text-[#F5EBDD]/65">or click to browse</p>

      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          inputRef.current?.click();
        }}
        className="mt-5 rounded-full bg-gradient-to-r from-[#F4D9A0] to-[#B98245] px-6 py-2.5 text-xs font-semibold text-[#0B0907] shadow-[0_8px_22px_rgba(244,217,160,0.2)] hover:brightness-105 transition-all cursor-pointer"
      >
        Choose Image
      </button>

      <p className="mt-5 text-[11px] text-[#F5EBDD]/50">
        Supported formats: JPG, JPEG, PNG &nbsp;|&nbsp; Max size: {MAX_FILE_MB} MB
      </p>
    </div>
  );
}
