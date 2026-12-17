import React, { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  XCircle,
} from 'lucide-react'
import type { MeshValidationReport } from '../types/api'
import {
  getFriendlyValidationSummary,
  translateValidationLimitations,
} from '../utils/friendlyText'

interface ValidationReportCardProps {
  report: MeshValidationReport
  title?: string
}

export const ValidationReportCard: React.FC<ValidationReportCardProps> = ({
  report,
  title = 'Model Quality Check',
}) => {
  const [showDetails, setShowDetails] = useState(false)
  const summary = getFriendlyValidationSummary(report.overall_status)
  const { passedChecks, attentionItems } = translateValidationLimitations(report)

  const badgeColors =
    summary.tone === 'green'
      ? 'border-emerald-400/30 bg-emerald-950/35 text-emerald-200'
      : summary.tone === 'amber'
        ? 'border-[#F4D9A0]/35 bg-[#584632]/35 text-[#F4D9A0]'
        : 'border-[#C8792C]/50 bg-[#3B1E12]/60 text-[#FFD9B8]'

  const StatusIcon =
    summary.tone === 'green'
      ? CheckCircle2
      : summary.tone === 'amber'
        ? AlertTriangle
        : XCircle

  const dims = report.shape_fidelity.dimensions
    .map((n) => n.toFixed(2))
    .join(' × ')

  return (
    <div className="glass-espresso rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold tracking-wider text-[#F4D9A0] uppercase">
            {title}
          </span>
          <h3 className="mt-1 font-display text-2xl font-semibold text-[#FFF8ED]">
            {summary.title}
          </h3>
          <p className="mt-1 text-sm text-[#F5EBDD]/75">{summary.subtitle}</p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${badgeColors}`}
        >
          <StatusIcon className="h-3.5 w-3.5" />
          <span>{summary.title}</span>
        </span>
      </div>

      {/* Passed & Attention sections */}
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#F4D9A0]/15 bg-[#120D09]/70 p-4">
          <p className="text-xs font-semibold tracking-wide text-[#F4D9A0] uppercase">
            Passed Quality Checks
          </p>
          {passedChecks.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {passedChecks.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-xs leading-relaxed text-[#F5EBDD]/85"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F4D9A0]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2.5 text-xs text-[#F5EBDD]/60">
              No automatic checks passed on this file.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[#F4D9A0]/15 bg-[#120D09]/70 p-4">
          <p className="text-xs font-semibold tracking-wide text-[#C8792C] uppercase">
            {report.overall_status === 'FAIL'
              ? 'Issues Found'
              : 'Needs Another Look'}
          </p>
          {attentionItems.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {attentionItems.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-xs leading-relaxed text-[#F5EBDD]/85"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C8792C]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2.5 text-xs text-[#F5EBDD]/65">
              No surface issues detected.
            </p>
          )}
        </div>
      </div>

      {/* Expandable simple measurements */}
      <div className="mt-4 border-t border-[#F4D9A0]/12 pt-4">
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F4D9A0] transition hover:text-[#FFF8ED]"
        >
          <span>{showDetails ? 'Hide Model Structure Details' : 'View Model Structure Details'}</span>
          {showDetails ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        {showDetails && (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#F4D9A0]/12 bg-[#120D09]/65 p-3">
              <p className="text-[11px] text-[#F5EBDD]/60">Surface Points</p>
              <p className="mt-1 text-sm font-semibold text-[#FFF8ED]">
                {report.topology.vertex_count.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border border-[#F4D9A0]/12 bg-[#120D09]/65 p-3">
              <p className="text-[11px] text-[#F5EBDD]/60">Surface Panels</p>
              <p className="mt-1 text-sm font-semibold text-[#FFF8ED]">
                {report.topology.face_count.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border border-[#F4D9A0]/12 bg-[#120D09]/65 p-3">
              <p className="text-[11px] text-[#F5EBDD]/60">Connected Pieces</p>
              <p className="mt-1 text-sm font-semibold text-[#FFF8ED]">
                {report.topology.connected_components}
              </p>
            </div>
            <div className="rounded-xl border border-[#F4D9A0]/12 bg-[#120D09]/65 p-3">
              <p className="text-[11px] text-[#F5EBDD]/60">Model Size (W × H × D)</p>
              <p className="mt-1 text-sm font-semibold text-[#FFF8ED]">{dims || '—'}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
