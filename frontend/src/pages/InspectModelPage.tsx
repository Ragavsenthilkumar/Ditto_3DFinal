import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, FileCheck2, Loader2, UploadCloud } from 'lucide-react'
import { ModelViewer3D } from '../components/ModelViewer3D'
import { ValidationReportCard } from '../components/ValidationReportCard'
import { dittoApi } from '../services/api'
import type { MeshValidationReport } from '../types/api'
import { getFriendlyErrorMessage } from '../utils/friendlyText'

export const InspectModelPage: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [localUrl, setLocalUrl] = useState<string | null>(null)
  const [fileExt, setFileExt] = useState<'glb' | 'gltf' | 'ply'>('glb')
  const [fileName, setFileName] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<MeshValidationReport | null>(null)

  useEffect(() => {
    return () => {
      if (localUrl) URL.revokeObjectURL(localUrl)
    }
  }, [localUrl])

  const handleFile = async (file: File) => {
    const lower = file.name.toLowerCase()
    if (!lower.endsWith('.glb') && !lower.endsWith('.ply')) {
      setError('Please upload a GLB or PLY 3D model file.')
      return
    }

    if (localUrl) URL.revokeObjectURL(localUrl)
    setLocalUrl(URL.createObjectURL(file))
    setFileExt(lower.endsWith('.ply') ? 'ply' : 'glb')
    setFileName(file.name)
    setChecking(true)
    setError(null)
    setReport(null)

    try {
      const rep = await dittoApi.inspectMeshFile(file)
      setReport(rep)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : getFriendlyErrorMessage('')
      )
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <Link
          to="/studio"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5EBDD]/70 hover:text-[#F4D9A0]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Studio Overview</span>
        </Link>
        <h1 className="mt-2 font-display text-3xl font-semibold text-[#FFF8ED]">
          Check an Existing 3D Model
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#F5EBDD]/75">
          Upload any GLB or PLY file from your computer to preview it in 3D and receive an instant,
          easy-to-read quality check report.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Upload Box */}
        <div className="glass-espresso rounded-3xl p-6 lg:col-span-5">
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragOver(false)
              const dropped = e.dataTransfer.files?.[0]
              if (dropped) handleFile(dropped)
            }}
            className={`flex min-h-[280px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
              dragOver
                ? 'border-[#F4D9A0] bg-[#584632]/30'
                : 'border-[#F4D9A0]/25 bg-[#120D09]/70 hover:border-[#F4D9A0]/45'
            }`}
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F4D9A0]/25 bg-[#21170F] text-[#F4D9A0]">
              {checking ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : (
                <UploadCloud className="h-6 w-6" />
              )}
            </div>

            <h2 className="mt-4 font-display text-xl font-semibold text-[#FFF8ED]">
              {fileName || 'Drop Your 3D File Here'}
            </h2>
            <p className="mt-1.5 text-xs text-[#F5EBDD]/70">
              Supports GLB and PLY 3D files
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".glb,.ply"
              className="hidden"
              onChange={(e) => {
                const chosen = e.target.files?.[0]
                if (chosen) handleFile(chosen)
              }}
            />

            <button
              type="button"
              disabled={checking}
              onClick={() => fileInputRef.current?.click()}
              className="btn-champagne mt-5 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold disabled:opacity-60"
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              <span>{checking ? 'Checking File...' : 'Choose 3D File'}</span>
            </button>

            {error && <p className="mt-4 text-xs text-[#FFD9B8]">{error}</p>}
          </div>
        </div>

        {/* Interactive Preview */}
        <div className="glass-espresso rounded-3xl p-5 lg:col-span-7">
          <ModelViewer3D
            modelUrl={localUrl}
            fileExtension={fileExt}
            sampleKind="sculpture"
            heightClass="h-[340px]"
            isIllustrativeSample={!localUrl}
            badgeLabel={localUrl ? 'Your Uploaded 3D File' : 'Preview Area'}
            showControls
          />
        </div>
      </div>

      {report && (
        <ValidationReportCard
          report={report}
          title={fileName ? `Quality Check • ${fileName}` : 'Model Quality Check'}
        />
      )}
    </div>
  )
}
