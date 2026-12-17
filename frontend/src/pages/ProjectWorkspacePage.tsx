import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  ImagePlus,
  Loader2,
  Sparkles,
  UploadCloud,
  Wand2,
} from 'lucide-react'
import { ModelViewer3D } from '../components/ModelViewer3D'
import { ValidationReportCard } from '../components/ValidationReportCard'
import { dittoApi, hasLocalGlbPreview } from '../services/api'
import type {
  HealthResponse,
  MeshCandidate,
  MeshValidationReport,
  ModelRegistryResponse,
  ProjectRecord,
  ReconstructionBackendOption,
  ReconstructionStatusResponse,
} from '../types/api'
import {
  formatFriendlyDate,
  getFriendlyBackendMode,
  getFriendlyCandidateStatus,
  getFriendlyErrorMessage,
  getFriendlyStageName,
  getFriendlyStageStatus,
  PROJECT_CATEGORIES,
} from '../utils/friendlyText'

interface ProjectWorkspacePageProps {
  onJobUpdated?: (job: ReconstructionStatusResponse) => void
}

const BACKEND_OPTIONS: ReconstructionBackendOption[] = [
  'hybrid',
  'triposr',
  'hunyuan3d_v21',
  'geometry_repair_only',
]

export const ProjectWorkspacePage: React.FC<ProjectWorkspacePageProps> = ({
  onJobUpdated,
}) => {
  const { projectId } = useParams<{ projectId?: string }>()
  const navigate = useNavigate()

  // Project Creation State (when no projectId)
  const [newName, setNewName] = useState('')
  const [newCategory, setNewCategory] = useState<string>(PROJECT_CATEGORIES[0])
  const [newDescription, setNewDescription] = useState('')
  const [creatingProject, setCreatingProject] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  // Loaded Project State
  const [project, setProject] = useState<ProjectRecord | null>(null)
  const [candidates, setCandidates] = useState<MeshCandidate[]>([])
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null)
  const [validationReport, setValidationReport] = useState<MeshValidationReport | null>(null)
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [modelRegistry, setModelRegistry] = useState<ModelRegistryResponse | null>(null)
  const [loadingProject, setLoadingProject] = useState(false)
  const [pageError, setPageError] = useState<string | null>(null)

  // Photo Upload State
  const [dragOver, setDragOver] = useState(false)
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [uploadMessage, setUploadMessage] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Model Creation Settings & Live Progress (Primary: Local TripoSR Neural 3D)
  const [backendMode, setBackendMode] = useState<ReconstructionBackendOption>('triposr')
  const [removeBackground, setRemoveBackground] = useState(true)
  const [extraSmoothing, setExtraSmoothing] = useState(false)
  const [startingJob, setStartingJob] = useState(false)
  const [jobStatus, setJobStatus] = useState<ReconstructionStatusResponse | null>(null)
  const [jobError, setJobError] = useState<string | null>(null)
  const [promoting, setPromoting] = useState(false)
  const [promoteFeedback, setPromoteFeedback] = useState<string | null>(null)
  const pollTimerRef = useRef<number | null>(null)

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current)
      pollTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      stopPolling()
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl)
    }
  }, [stopPolling, localPreviewUrl])

  const loadProjectData = useCallback(async (pid: string) => {
    setLoadingProject(true)
    setPageError(null)
    try {
      const [proj, candList, srvHealth, registry] = await Promise.all([
        dittoApi.getProject(pid),
        dittoApi.listCandidates(pid),
        dittoApi.getHealth().catch(() => null),
        dittoApi.getReconstructionModels().catch(() => null),
      ])
      setProject(proj)
      setCandidates([...candList].reverse())
      if (srvHealth) setHealth(srvHealth)
      if (registry) setModelRegistry(registry)

      const defaultCandId =
        proj.active_candidate_id ||
        candList[candList.length - 1]?.candidate_id ||
        null
      setSelectedCandidateId(defaultCandId)
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : getFriendlyErrorMessage('not found')
      )
    } finally {
      setLoadingProject(false)
    }
  }, [])

  useEffect(() => {
    if (!projectId) return
    const timer = window.setTimeout(() => {
      void loadProjectData(projectId)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [projectId, loadProjectData])

  // Load validation report whenever selectedCandidateId changes
  useEffect(() => {
    let active = true
    if (!selectedCandidateId) {
      Promise.resolve().then(() => {
        if (active) setValidationReport(null)
      })
      return () => {
        active = false
      }
    }
    dittoApi
      .getMeshValidation(selectedCandidateId)
      .then((rep) => {
        if (active) setValidationReport(rep)
      })
      .catch(() => {
        if (active) setValidationReport(null)
      })
    return () => {
      active = false
    }
  }, [selectedCandidateId])

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) {
      setCreateError('Please enter a project name.')
      return
    }
    setCreatingProject(true)
    setCreateError(null)
    try {
      const created = await dittoApi.createProject({
        name: newName.trim(),
        object_category: newCategory,
        description: newDescription.trim() ? newDescription.trim() : null,
      })
      navigate(`/studio/projects/${created.project_id}`)
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : getFriendlyErrorMessage('')
      )
    } finally {
      setCreatingProject(false)
    }
  }

  const handleImageFile = async (file: File) => {
    if (!project) return
    if (!file.type.startsWith('image/')) {
      setUploadError('Please choose an image file such as PNG, JPG, or WebP.')
      return
    }

    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl)
    setLocalPreviewUrl(URL.createObjectURL(file))
    setUploadProgress(0)
    setUploadError(null)
    setUploadMessage(null)
    // Clear previous job / model state so stale results are never shown for a new upload
    setJobStatus(null)
    setJobError(null)
    setPromoteFeedback(null)

    try {
      const res = await dittoApi.uploadProjectImage(
        project.project_id,
        file,
        (pct) => setUploadProgress(pct)
      )
      setProject(res.project)
      setUploadProgress(100)
      setUploadMessage('Your photo is uploaded and ready for 3D creation.')
    } catch (err) {
      setUploadProgress(null)
      setUploadError(
        err instanceof Error ? err.message : getFriendlyErrorMessage('')
      )
    }
  }

  const handleStartCreation = async () => {
    if (!project) return
    if (!project.input_image_artifact_id) {
      setJobError('Please upload a reference photo before creating your 3D model.')
      return
    }
    setStartingJob(true)
    setJobError(null)
    setPromoteFeedback(null)
    stopPolling()

    try {
      const job = await dittoApi.startReconstruction({
        project_id: project.project_id,
        image_artifact_id: project.input_image_artifact_id,
        backend: backendMode,
        segmentation_method: removeBackground ? 'grabcut_v13' : 'none',
        enable_experimental_repair: extraSmoothing,
      })

      const initialStatus: ReconstructionStatusResponse = {
        job_id: job.job_id,
        project_id: job.project_id,
        selected_backend: job.selected_backend || backendMode,
        status: job.status,
        current_stage: job.current_stage,
        progress_percent: job.progress_percent,
        result_candidate_id: job.result_candidate_id,
        error: job.error,
        stages: job.stages,
      }
      setJobStatus(initialStatus)
      onJobUpdated?.(initialStatus)

      const fetchStatus = async () => {
        try {
          const st = await dittoApi.getReconstructionStatus(job.job_id)
          setJobStatus(st)
          onJobUpdated?.(st)

          if (st.status === 'completed' || st.status === 'failed') {
            stopPolling()
            if (st.status === 'failed') {
              setJobError(getFriendlyErrorMessage(st.error || 'failed'))
            } else {
              await loadProjectData(project.project_id)
              if (st.result_candidate_id) {
                setSelectedCandidateId(st.result_candidate_id)
              }
            }
          }
        } catch (err) {
          stopPolling()
          setJobError(
            err instanceof Error ? err.message : getFriendlyErrorMessage('')
          )
        }
      }

      // Immediately check once, then poll at short intervals until complete/failed
      await fetchStatus()
      pollTimerRef.current = window.setInterval(fetchStatus, 800)
    } catch (err) {
      setJobError(
        err instanceof Error ? err.message : getFriendlyErrorMessage('')
      )
    } finally {
      setStartingJob(false)
    }
  }

  const handleChooseModel = async (candidate: MeshCandidate) => {
    setPromoting(true)
    setPromoteFeedback(null)
    try {
      const target =
        candidate.validation_report?.overall_status === 'PASS'
          ? 'production_candidate'
          : 'validated_candidate'
      const updated = await dittoApi.promoteCandidate(candidate.candidate_id, target)
      setCandidates((prev) =>
        prev.map((c) => (c.candidate_id === updated.candidate_id ? updated : c))
      )
      setPromoteFeedback(
        target === 'production_candidate'
          ? 'Selected as your final 3D model.'
          : 'Marked as your preferred checked version.'
      )
    } catch (err) {
      setPromoteFeedback(
        err instanceof Error ? err.message : getFriendlyErrorMessage('')
      )
    } finally {
      setPromoting(false)
    }
  }

  // MODE A: Create New Project Form
  if (!projectId) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Link
          to="/studio"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5EBDD]/75 hover:text-[#F4D9A0]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Studio Overview</span>
        </Link>

        <div className="glass-espresso rounded-[30px] p-6 sm:p-9">
          <span className="text-[11px] font-semibold tracking-[0.22em] text-[#F4D9A0] uppercase">
            Step 1 of 3
          </span>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#FFF8ED]">
            Create a New 3D Project
          </h1>
          <p className="mt-2 text-sm text-[#F5EBDD]/75">
            Give your project a name and pick the closest category so everything stays organized.
          </p>

          <form onSubmit={handleCreateProject} className="mt-7 space-y-5">
            <div>
              <label
                htmlFor="proj-name"
                className="block text-xs font-medium text-[#F5EBDD]/85"
              >
                Project Name
              </label>
              <input
                id="proj-name"
                type="text"
                required
                maxLength={120}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Ceramic Vase or Lounge Chair"
                className="mt-1.5 w-full rounded-xl border border-[#F4D9A0]/20 bg-[#120D09] px-4 py-2.5 text-sm text-[#FFF8ED] placeholder-[#F5EBDD]/35 outline-none focus:border-[#F4D9A0]/60"
              />
            </div>

            <div>
              <label
                htmlFor="proj-category"
                className="block text-xs font-medium text-[#F5EBDD]/85"
              >
                Category
              </label>
              <select
                id="proj-category"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#F4D9A0]/20 bg-[#120D09] px-4 py-2.5 text-sm text-[#FFF8ED] outline-none focus:border-[#F4D9A0]/60"
              >
                {PROJECT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="proj-desc"
                className="block text-xs font-medium text-[#F5EBDD]/85"
              >
                Notes or Description (Optional)
              </label>
              <textarea
                id="proj-desc"
                rows={3}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Add any helpful notes about your object or how you plan to use it..."
                className="mt-1.5 w-full rounded-xl border border-[#F4D9A0]/20 bg-[#120D09] px-4 py-2.5 text-sm text-[#FFF8ED] placeholder-[#F5EBDD]/35 outline-none focus:border-[#F4D9A0]/60"
              />
            </div>

            {createError && (
              <div className="rounded-xl border border-[#C8792C]/45 bg-[#21170F] p-3 text-xs text-[#FFD9B8]">
                {createError}
              </div>
            )}

            <button
              type="submit"
              disabled={creatingProject}
              className="btn-champagne inline-flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold disabled:opacity-60"
            >
              {creatingProject ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating Project...</span>
                </>
              ) : (
                <>
                  <span>Continue to Photo Upload</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    )
  }

  // MODE B: Existing Project Workspace
  if (loadingProject && !project) {
    return (
      <div className="glass-espresso flex items-center gap-3 rounded-3xl p-8 text-sm text-[#F5EBDD]/80">
        <Loader2 className="h-5 w-5 animate-spin text-[#F4D9A0]" />
        <span>Opening your project...</span>
      </div>
    )
  }

  if (pageError || !project) {
    return (
      <div className="glass-espresso rounded-3xl p-8 text-center">
        <p className="text-sm text-[#FFD9B8]">
          {pageError || 'We could not open this project.'}
        </p>
        <Link
          to="/studio"
          className="btn-champagne mt-5 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
        >
          Return to Studio
        </Link>
      </div>
    )
  }

  const activeCandidate =
    candidates.find((c) => c.candidate_id === selectedCandidateId) ||
    candidates[0] ||
    null

  const uploadedPhotoSrc =
    localPreviewUrl ||
    (project.input_image_artifact_id
      ? dittoApi.getArtifactDownloadUrl(project.input_image_artifact_id)
      : null)

  const glbArtifactId = activeCandidate?.artifact_paths?.glb_artifact_id
  const plyArtifactId = activeCandidate?.artifact_paths?.ply_artifact_id

  const isSelectedAllowed =
    activeCandidate &&
    activeCandidate.status !== 'rejected_candidate' &&
    activeCandidate.validation_report?.overall_status !== 'FAIL'

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/studio"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5EBDD]/70 hover:text-[#F4D9A0]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Studio Overview</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-semibold text-[#FFF8ED]">
              {project.name}
            </h1>
            <span className="rounded-full border border-[#F4D9A0]/25 bg-[#21170F] px-3 py-1 text-xs font-medium text-[#F4D9A0]">
              {project.object_category}
            </span>
          </div>
          {project.description && (
            <p className="mt-1.5 text-sm text-[#F5EBDD]/75">{project.description}</p>
          )}
        </div>
      </div>

      {/* Top Row: Photo Upload + Creation Settings */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Upload Image */}
        <div className="glass-espresso rounded-3xl p-6 lg:col-span-5">
          <span className="text-[11px] font-semibold tracking-wider text-[#F4D9A0] uppercase">
            1. Your Photo
          </span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#FFF8ED]">
            Upload Reference Image
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#F5EBDD]/72">
            Drop a clear photo of your object here. A centered subject with simple lighting works
            best.
          </p>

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
              if (dropped) handleImageFile(dropped)
            }}
            className={`mt-4 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition ${
              dragOver
                ? 'border-[#F4D9A0] bg-[#584632]/30'
                : 'border-[#F4D9A0]/25 bg-[#120D09]/70 hover:border-[#F4D9A0]/45'
            }`}
          >
            {uploadedPhotoSrc ? (
              <img
                src={uploadedPhotoSrc}
                alt="Uploaded reference preview"
                className="max-h-48 w-auto rounded-xl border border-[#F4D9A0]/20 object-contain"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F4D9A0]/25 bg-[#21170F] text-[#F4D9A0]">
                <UploadCloud className="h-6 w-6" />
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const chosen = e.target.files?.[0]
                if (chosen) handleImageFile(chosen)
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-outline-gold mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold text-[#F4D9A0]"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>{uploadedPhotoSrc ? 'Choose Different Image' : 'Choose Image'}</span>
            </button>

            {uploadProgress !== null && uploadProgress < 100 && (
              <div className="mt-4 w-full">
                <div className="flex justify-between text-[11px] text-[#F5EBDD]/75">
                  <span>Uploading photo...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#21170F]">
                  <div
                    className="h-full rounded-full bg-[#F4D9A0] transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {uploadMessage && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#F4D9A0]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{uploadMessage}</span>
              </p>
            )}

            {uploadError && (
              <p className="mt-3 text-xs text-[#FFD9B8]">{uploadError}</p>
            )}
          </div>
        </div>

        {/* Create 3D Model Settings */}
        <div className="glass-espresso flex flex-col justify-between rounded-3xl p-6 lg:col-span-7">
          <div>
            <span className="text-[11px] font-semibold tracking-wider text-[#F4D9A0] uppercase">
              2. Create Your 3D Model
            </span>
            <h2 className="mt-1 font-display text-2xl font-semibold text-[#FFF8ED]">
              Choose Creation Style
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#F5EBDD]/72">
              Select exactly one primary reconstruction engine per job. Selected:{' '}
              <span className="font-semibold text-[#F4D9A0]">
                {getFriendlyBackendMode(backendMode).title}
              </span>
              {jobStatus?.selected_backend &&
                (jobStatus.status === 'queued' || jobStatus.status === 'running') && (
                  <span className="ml-2 text-[#F5EBDD]/60">
                    (Active job engine: {getFriendlyBackendMode(jobStatus.selected_backend as ReconstructionBackendOption).title})
                  </span>
                )}
            </p>

            <div
              role="radiogroup"
              aria-label="Primary reconstruction engine"
              className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              {BACKEND_OPTIONS.map((mode) => {
                const info = getFriendlyBackendMode(mode)
                const selected = backendMode === mode
                const regEntry = modelRegistry?.models.find((m) => m.model_id === mode)
                const requiresGpu = regEntry ? regEntry.requires_cuda : mode !== 'geometry_repair_only'
                const gpuAvailable = health?.hardware?.cuda_available ?? false
                const isCompatible = regEntry ? regEntry.compatible : !requiresGpu || gpuAvailable
                const primaryWarning =
                  regEntry?.warnings?.[0] ??
                  (requiresGpu && !gpuAvailable ? 'Needs CUDA graphics server' : null)

                return (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setBackendMode(mode)
                      setJobError(null)
                    }}
                    className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-[#F4D9A0] bg-[#584632]/35 shadow-[0_8px_24px_-10px_rgba(244,217,160,0.35)]'
                        : 'border-[#F4D9A0]/18 bg-[#120D09]/70 hover:border-[#F4D9A0]/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-[#FFF8ED]">
                          {regEntry?.display_name || info.title}
                        </span>
                        {selected && <Check className="h-3.5 w-3.5 text-[#F4D9A0]" />}
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#F5EBDD]/70">
                        {info.description}
                      </p>
                      {regEntry && regEntry.required_vram_gb > 0 && (
                        <p className="mt-1.5 text-[10px] text-[#F5EBDD]/60">
                          Req. VRAM: {regEntry.required_vram_gb.toFixed(1)} GB · Checkpoint:{' '}
                          {regEntry.checkpoint_status}
                        </p>
                      )}
                    </div>
                    {!isCompatible && primaryWarning && (
                      <span className="mt-2.5 inline-block text-[10px] font-medium text-[#C8792C]">
                        {primaryWarning}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#F4D9A0]/15 bg-[#120D09]/65 px-4 py-3">
                <div>
                  <p className="text-xs font-semibold text-[#FFF8ED]">Remove Background</p>
                  <p className="text-[11px] text-[#F5EBDD]/65">
                    Cleanly isolate your object from the photo
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={removeBackground}
                  onChange={(e) => setRemoveBackground(e.target.checked)}
                  className="h-4 w-4 accent-[#F4D9A0]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#F4D9A0]/15 bg-[#120D09]/65 px-4 py-3">
                <div>
                  <p className="text-xs font-semibold text-[#FFF8ED]">
                    Extra Surface Touch-Up
                  </p>
                  <p className="text-[11px] text-[#F5EBDD]/65">
                    Apply additional smoothing when helpful
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={extraSmoothing}
                  onChange={(e) => setExtraSmoothing(e.target.checked)}
                  className="h-4 w-4 accent-[#F4D9A0]"
                />
              </label>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#F4D9A0]/12 pt-5">
            <span className="text-xs text-[#F5EBDD]/65">
              {project.input_image_artifact_id
                ? 'Photo attached and ready.'
                : 'Upload a reference photo above before starting 3D creation.'}
            </span>
            <button
              type="button"
              onClick={handleStartCreation}
              disabled={
                !project.input_image_artifact_id ||
                startingJob ||
                jobStatus?.status === 'queued' ||
                jobStatus?.status === 'running'
              }
              className="btn-champagne inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold disabled:opacity-60"
            >
              {startingJob || jobStatus?.status === 'running' ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating 3D Model...</span>
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4" />
                  <span>Create Your 3D Model</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Live Creation Progress */}
      {jobStatus && (
        <section className="glass-espresso rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold tracking-wider text-[#F4D9A0] uppercase">
                Creation Progress
              </span>
              <h2 className="mt-1 font-display text-2xl font-semibold text-[#FFF8ED]">
                {jobStatus.status === 'completed'
                  ? 'Your 3D Model Is Ready'
                  : jobStatus.status === 'failed'
                    ? 'Creation Could Not Finish'
                    : getFriendlyStageName(jobStatus.current_stage)}
              </h2>
            </div>
            <span className="rounded-full border border-[#F4D9A0]/35 bg-[#21170F] px-4 py-1.5 text-sm font-semibold text-[#F4D9A0]">
              {Math.round(jobStatus.progress_percent)}%
            </span>
          </div>

          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#120D09]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#B98245] via-[#F4D9A0] to-[#FFF8ED] transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.max(0, jobStatus.progress_percent))}%`,
              }}
            />
          </div>

          {jobError && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#C8792C]/45 bg-[#21170F] p-4 text-xs text-[#FFD9B8]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C8792C]" />
              <span>{jobError}</span>
            </div>
          )}

          {/* Friendly Step Chips */}
          <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {jobStatus.stages.map((st) => (
              <div
                key={st.stage_number}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                  st.status === 'completed'
                    ? 'border-[#F4D9A0]/25 bg-[#21170F]/65 text-[#FFF8ED]'
                    : st.status === 'running'
                      ? 'border-[#F4D9A0]/60 bg-[#584632]/40 text-[#F4D9A0]'
                      : st.status === 'failed'
                        ? 'border-[#C8792C]/55 bg-[#3B1E12]/50 text-[#FFD9B8]'
                        : 'border-[#F4D9A0]/10 bg-[#120D09]/50 text-[#F5EBDD]/55'
                }`}
              >
                <span className="truncate pr-2">
                  {st.stage_number}. {getFriendlyStageName(st.name)}
                </span>
                <span className="shrink-0 text-[10px] font-medium opacity-85">
                  {getFriendlyStageStatus(st.status)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3D Model Results, Versions, Quality Check & Downloads */}
      {candidates.length > 0 && activeCandidate && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* 3D Preview */}
            <div className="glass-espresso rounded-3xl p-5 lg:col-span-8">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold tracking-wider text-[#F4D9A0] uppercase">
                    3. Explore Your Creation
                  </span>
                  <h2 className="font-display text-2xl font-semibold text-[#FFF8ED]">
                    Interactive 3D Preview
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-[#F4D9A0]/25 bg-[#21170F] px-3 py-1 text-xs font-medium text-[#F4D9A0]">
                    {activeCandidate.processing_config?.is_neural_reconstruction
                      ? 'Neural 3D Reconstruction'
                      : 'Limited CPU Fallback'}
                  </span>
                  <span className="rounded-full border border-[#F4D9A0]/25 bg-[#21170F] px-3 py-1 text-xs font-medium text-[#F4D9A0]">
                    {getFriendlyCandidateStatus(activeCandidate.status).label}
                  </span>
                </div>
              </div>

              {hasLocalGlbPreview(activeCandidate) ? (
                <ModelViewer3D
                  key={activeCandidate.candidate_id}
                  modelUrl={`${dittoApi.getMeshPreviewUrl(activeCandidate.candidate_id)}?v=${encodeURIComponent(activeCandidate.candidate_id)}`}
                  heightClass="h-[380px] sm:h-[440px]"
                  isIllustrativeSample={false}
                  badgeLabel="Your 3D Model"
                  showControls
                />
              ) : (
                <div className="flex h-72 items-center justify-center rounded-2xl border border-[#F4D9A0]/15 bg-[#120D09] text-sm text-[#F5EBDD]/70">
                  A 3D preview file is not available for this version.
                </div>
              )}
            </div>

            {/* Versions, Choose Model & Downloads */}
            <div className="flex flex-col gap-5 lg:col-span-4">
              {/* Model Versions */}
              <div className="glass-espresso rounded-3xl p-5">
                <h3 className="font-display text-xl font-semibold text-[#FFF8ED]">
                  Model Versions
                </h3>
                <p className="mt-1 text-xs text-[#F5EBDD]/70">
                  Select a version to inspect or choose as your final model.
                </p>

                <div className="mt-4 space-y-2.5">
                  {candidates.map((cand, idx) => {
                    const isCurrent = cand.candidate_id === activeCandidate.candidate_id
                    const st = getFriendlyCandidateStatus(cand.status)
                    return (
                      <button
                        key={cand.candidate_id}
                        type="button"
                        onClick={() => {
                          setSelectedCandidateId(cand.candidate_id)
                          setPromoteFeedback(null)
                        }}
                        className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${
                          isCurrent
                            ? 'border-[#F4D9A0] bg-[#584632]/35'
                            : 'border-[#F4D9A0]/15 bg-[#120D09]/70 hover:border-[#F4D9A0]/40'
                        }`}
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#FFF8ED]">
                            Version {candidates.length - idx}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#F5EBDD]/60">
                            {formatFriendlyDate(cand.created_at)}
                          </p>
                        </div>
                        <span className="rounded-full border border-[#F4D9A0]/25 bg-[#21170F] px-2.5 py-0.5 text-[10px] font-medium text-[#F4D9A0]">
                          {st.label}
                        </span>
                      </button>
                    )
                  })}
                </div>

                {/* Choose This Model */}
                <div className="mt-4 border-t border-[#F4D9A0]/12 pt-4">
                  <button
                    type="button"
                    disabled={!isSelectedAllowed || promoting}
                    onClick={() => handleChooseModel(activeCandidate)}
                    className="btn-champagne inline-flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {promoting ? 'Saving Selection...' : 'Choose This Model'}
                    </span>
                  </button>
                  {!isSelectedAllowed && (
                    <p className="mt-2 text-[11px] text-[#F5EBDD]/65">
                      This version did not pass quality checks, so it cannot be chosen as your
                      final model.
                    </p>
                  )}
                  {promoteFeedback && (
                    <p className="mt-2 text-xs text-[#F4D9A0]">{promoteFeedback}</p>
                  )}
                </div>
              </div>

              {/* Downloads */}
              <div className="glass-espresso rounded-3xl p-5">
                <h3 className="font-display text-xl font-semibold text-[#FFF8ED]">
                  Download Your 3D Model
                </h3>
                <p className="mt-1 text-xs text-[#F5EBDD]/70">
                  Choose the file format that fits where you want to use your model.
                </p>

                <div className="mt-4 space-y-2.5">
                  {glbArtifactId && (
                    <a
                      href={dittoApi.getArtifactDownloadUrl(glbArtifactId)}
                      download={`${project.name.replace(/\s+/g, '_')}.glb`}
                      className="btn-champagne flex items-center justify-between rounded-2xl px-4 py-3 text-xs font-semibold"
                    >
                      <div>
                        <p className="font-semibold">Download GLB</p>
                        <p className="text-[11px] font-normal opacity-80">
                          Best for websites, AR, and 3D viewers
                        </p>
                      </div>
                      <Download className="h-4 w-4 shrink-0" />
                    </a>
                  )}

                  {plyArtifactId && (
                    <a
                      href={dittoApi.getArtifactDownloadUrl(plyArtifactId)}
                      download={`${project.name.replace(/\s+/g, '_')}.ply`}
                      className="btn-outline-gold flex items-center justify-between rounded-2xl px-4 py-3 text-xs font-semibold text-[#FFF8ED]"
                    >
                      <div>
                        <p className="font-semibold text-[#F4D9A0]">Download PLY</p>
                        <p className="text-[11px] font-normal text-[#F5EBDD]/70">
                          Best for 3D printing and design software
                        </p>
                      </div>
                      <Download className="h-4 w-4 shrink-0 text-[#F4D9A0]" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Quality Check Report */}
          {validationReport && <ValidationReportCard report={validationReport} />}
        </section>
      )}
    </div>
  )
}
