import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Box,
  Download,
  FileCheck2,
  FolderPlus,
  Layers,
  Loader2,
  Sparkles,
} from 'lucide-react'
import { FloatingCard3D } from '../components/FloatingCard3D'
import { ModelViewer3D } from '../components/ModelViewer3D'
import { dittoApi, hasLocalGlbPreview } from '../services/api'
import type {
  ArtifactRecord,
  MeshCandidate,
  ProjectRecord,
  ReconstructionStatusResponse,
} from '../types/api'
import {
  formatFileSize,
  formatFriendlyDate,
  getFriendlyCandidateStatus,
  getFriendlyStageName,
} from '../utils/friendlyText'

interface StudioDashboardPageProps {
  recentJobs: ReconstructionStatusResponse[]
}

function getFriendlyArtifactKind(kind: string): string {
  switch (kind) {
    case 'input_image':
      return 'Uploaded Photo'
    case 'mesh_glb':
      return '3D Model (GLB)'
    case 'mesh_ply':
      return '3D Print File (PLY)'
    case 'scene_glb':
      return 'Combined 3D Scene'
    default:
      return 'Saved File'
  }
}

export const StudioDashboardPage: React.FC<StudioDashboardPageProps> = ({
  recentJobs,
}) => {
  const [projects, setProjects] = useState<ProjectRecord[]>([])
  const [candidates, setCandidates] = useState<MeshCandidate[]>([])
  const [artifacts, setArtifacts] = useState<ArtifactRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const [projList, candList, artList] = await Promise.all([
          dittoApi.listProjects(),
          dittoApi.listCandidates(),
          dittoApi.listArtifacts(),
        ])
        if (!active) return
        setProjects([...projList].reverse())
        setCandidates([...candList].reverse())
        setArtifacts([...artList].reverse())
      } catch (err) {
        if (!active) return
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load your workspace items right now.'
        )
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [])

  const playableModels = candidates.filter((c) => hasLocalGlbPreview(c))
  const downloadableArtifacts = artifacts.filter(
    (a) => a.kind === 'mesh_glb' || a.kind === 'mesh_ply' || a.kind === 'scene_glb'
  )

  return (
    <div className="space-y-10">
      {/* Welcome Banner */}
      <section className="glass-espresso rounded-[30px] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <span className="text-[11px] font-semibold tracking-[0.22em] text-[#F4D9A0] uppercase">
              Ditto3D Studio
            </span>
            <h1 className="mt-2 font-display text-3xl font-semibold text-[#FFF8ED] sm:text-4xl">
              Your 3D Creation Workspace
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#F5EBDD]/78">
              Start a new project from a photo, review your created 3D models, check quality
              reports, or combine multiple creations into one scene.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/studio/create"
              className="btn-champagne inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
            >
              <FolderPlus className="h-4 w-4" />
              <span>Create New Project</span>
            </Link>
            <Link
              to="/studio/combine"
              className="btn-outline-gold inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium"
            >
              <Layers className="h-4 w-4 text-[#F4D9A0]" />
              <span>Combine 3D Models</span>
            </Link>
            <Link
              to="/studio/check"
              className="btn-outline-gold inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium"
            >
              <FileCheck2 className="h-4 w-4 text-[#F4D9A0]" />
              <span>Check a Model</span>
            </Link>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-[#C8792C]/45 bg-[#21170F]/90 p-4 text-sm text-[#FFD9B8]">
          {error}
        </div>
      )}

      {/* Creation Progress (if jobs were run in this session) */}
      {recentJobs.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#FFF8ED]">
            Creation Progress
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {recentJobs.map((job) => (
              <Link
                key={job.job_id}
                to={`/studio/projects/${job.project_id}`}
                className="glass-espresso block rounded-2xl p-5 transition hover:border-[#F4D9A0]/45"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#FFF8ED]">
                    {getFriendlyStageName(job.current_stage)}
                  </span>
                  <span className="rounded-full border border-[#F4D9A0]/30 bg-[#F4D9A0]/12 px-2.5 py-0.5 text-xs font-semibold text-[#F4D9A0]">
                    {Math.round(job.progress_percent)}%
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#120D09]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#B98245] to-[#F4D9A0] transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(0, job.progress_percent))}%` }}
                  />
                </div>
                <p className="mt-2.5 text-xs text-[#F5EBDD]/70">
                  {job.status === 'completed'
                    ? 'Ready to explore — open project'
                    : job.status === 'failed'
                      ? 'Stopped — open project to retry'
                      : 'Creating your 3D model...'}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Recent Projects */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#FFF8ED]">
            Recent Projects
          </h2>
          <Link
            to="/studio/create"
            className="text-xs font-semibold text-[#F4D9A0] hover:text-[#FFF8ED]"
          >
            + New Project
          </Link>
        </div>

        {loading ? (
          <div className="glass-espresso flex items-center gap-3 rounded-3xl p-8 text-sm text-[#F5EBDD]/75">
            <Loader2 className="h-4 w-4 animate-spin text-[#F4D9A0]" />
            <span>Loading your projects...</span>
          </div>
        ) : projects.length === 0 ? (
          <div className="glass-espresso rounded-3xl p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F4D9A0]/25 bg-[#21170F] text-[#F4D9A0]">
              <Box className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-xl font-semibold text-[#FFF8ED]">
              No projects yet
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#F5EBDD]/72">
              Create your first project to upload a photo and build an interactive 3D model.
            </p>
            <Link
              to="/studio/create"
              className="btn-champagne mt-5 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
            >
              <span>Create New Project</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((proj) => (
              <FloatingCard3D
                key={proj.project_id}
                maxTilt={5}
                elevationZ={10}
                innerClassName="glass-espresso flex h-full flex-col justify-between rounded-3xl p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-[#F4D9A0]/25 bg-[#21170F] px-3 py-0.5 text-[11px] font-medium text-[#F4D9A0]">
                      {proj.object_category}
                    </span>
                    <span className="text-[11px] text-[#F5EBDD]/55">
                      {formatFriendlyDate(proj.created_at)}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-xl font-semibold text-[#FFF8ED]">
                    {proj.name}
                  </h3>
                  {proj.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#F5EBDD]/72">
                      {proj.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#F4D9A0]/12 pt-3.5 text-xs">
                  <span className="text-[#F5EBDD]/65">
                    {proj.candidate_ids.length === 0
                      ? 'Waiting for 3D model'
                      : `${proj.candidate_ids.length} model ${
                          proj.candidate_ids.length === 1 ? 'version' : 'versions'
                        }`}
                  </span>
                  <Link
                    to={`/studio/projects/${proj.project_id}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#F4D9A0] hover:text-[#FFF8ED]"
                  >
                    <span>Open</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </FloatingCard3D>
            ))}
          </div>
        )}
      </section>

      {/* Recent 3D Models Gallery */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#FFF8ED]">
            Recent 3D Models
          </h2>
          <Link
            to="/studio/combine"
            className="text-xs font-semibold text-[#F4D9A0] hover:text-[#FFF8ED]"
          >
            Combine Models →
          </Link>
        </div>

        {playableModels.length === 0 ? (
          <div className="glass-espresso rounded-3xl p-6 text-sm text-[#F5EBDD]/72">
            No generated 3D models are stored on this server yet. Create a project and run a 3D
            model creation to see interactive models here.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {playableModels.slice(0, 6).map((cand) => {
              const badge = getFriendlyCandidateStatus(cand.status)
              const projName =
                projects.find((p) => p.project_id === cand.project_id)?.name ||
                '3D Creation'
              return (
                <FloatingCard3D
                  key={cand.candidate_id}
                  maxTilt={5}
                  elevationZ={10}
                  innerClassName="glass-espresso flex h-full flex-col rounded-3xl p-4"
                >
                  <div className="overflow-hidden rounded-2xl border border-[#F4D9A0]/15">
                    <ModelViewer3D
                      modelUrl={dittoApi.getMeshPreviewUrl(cand.candidate_id)}
                      heightClass="h-52"
                      isIllustrativeSample={false}
                      badgeLabel={badge.label}
                      showControls={false}
                    />
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2 px-1">
                    <div>
                      <p className="font-display text-lg font-semibold text-[#FFF8ED]">
                        {projName}
                      </p>
                      <p className="text-[11px] text-[#F5EBDD]/60">
                        {formatFriendlyDate(cand.created_at)}
                      </p>
                    </div>
                    {cand.project_id ? (
                      <Link
                        to={`/studio/projects/${cand.project_id}`}
                        className="btn-outline-gold rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#F4D9A0]"
                      >
                        Inspect
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-[#F4D9A0]">
                        <Sparkles className="h-3.5 w-3.5" />
                        Ready
                      </span>
                    )}
                  </div>
                </FloatingCard3D>
              )
            })}
          </div>
        )}
      </section>

      {/* Recent Saved Files / Downloads */}
      {downloadableArtifacts.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#FFF8ED]">
            Ready-to-Download Files
          </h2>
          <div className="glass-espresso divide-y divide-[#F4D9A0]/12 rounded-3xl px-5 py-2">
            {downloadableArtifacts.slice(0, 8).map((art) => (
              <div
                key={art.artifact_id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div>
                  <p className="text-sm font-medium text-[#FFF8ED]">
                    {getFriendlyArtifactKind(art.kind)}
                  </p>
                  <p className="text-xs text-[#F5EBDD]/65">
                    {art.name} • {formatFileSize(art.size_bytes)}
                  </p>
                </div>
                <a
                  href={dittoApi.getArtifactDownloadUrl(art.artifact_id)}
                  download={art.name}
                  className="btn-outline-gold inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-[#F4D9A0]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </a>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
