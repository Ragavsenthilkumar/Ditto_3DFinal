import { CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import type { JobStatus } from "../types/api";

interface StatusIndicatorProps {
  status: JobStatus;
  stage?: string;
}

export function StatusIndicator({ status, stage }: StatusIndicatorProps) {
  const config: Record<
    JobStatus,
    { label: string; classes: string; icon: typeof Clock; spin?: boolean }
  > = {
    queued: {
      label: "Queued",
      classes: "border-[#3B3630] bg-[#24211D] text-[#C8C0B4]",
      icon: Clock,
    },
    running: {
      label: "Processing",
      classes: "border-[#D9B68C]/35 bg-[#D9B68C]/12 text-[#E2C29B]",
      icon: Loader2,
      spin: true,
    },
    succeeded: {
      label: "Completed",
      classes: "border-[#6F966A]/35 bg-[#4D6B49]/22 text-[#B2D3AC]",
      icon: CheckCircle2,
    },
    failed: {
      label: "Failed",
      classes: "border-[#A85A52]/40 bg-[#8E443D]/20 text-[#E6A49E]",
      icon: XCircle,
    },
  };

  const { label, classes, icon: Icon, spin } = config[status];

  return (
    <div className="inline-flex items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${classes}`}
      >
        <Icon className={`h-3.5 w-3.5 ${spin ? "animate-spin" : ""}`} />
        {label}
      </span>
      {stage && <span className="text-xs text-[#A8A298]">{stage}</span>}
    </div>
  );
}
