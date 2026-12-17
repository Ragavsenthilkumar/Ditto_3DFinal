import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Layers,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react'
import { ModelViewer3D } from '../components/ModelViewer3D'
import { dittoApi, hasLocalGlbPreview } from '../services/api'
import type {
  MeshCandidate,
  ProjectRecord,
  SceneComposeResponse,
  SceneObjectPlacement,
} from '../types/api'
import {
  getFriendlyErrorMessage,
  translateSceneWarning,
} from '../utils/friendlyText'

export const CombineModelsPage: React.FC = () => {
  const [candidates, setCandidates] = useState<MeshCandidate[]>([])
  const [projects, setProjects] = useState<ProjectRecord[]>([])
  const [loading, setLoading] = useState(true)

  const [sceneName, setSceneName] = useState('My Combined Scene')
  const [minSeparation, setMinSeparation] = useState(0.15)
  const [placements, setPlacements] = useState<SceneObjectPlacement[]>([])

  const [composing, setComposing] = useState(false)
  const [composeError, setComposeError] = useState<string | null>(null)
  const [result, setResult] = useState<SceneComposeResponse | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([dittoApi.listCandidates(), dittoApi.listProjects()])
      .then(([cands, projs]) => {
        if (!active) return
        const usable = cands.filter((c) => hasLocalGlbPreview(c))
        setCandidates(usable)
        setProjects(projs)

        if (usable.length > 0) {
          setPlacements([
            {
              mesh_id: usable[0].candidate_id,
              label: 'Object 1',
              position: [-0.9, 0, 0],
              rotation_deg: [0, 0, 0],
              normalize_scale: true,
              target_extent: 1.0,
            },
            {
              mesh_id: (usable[1] || usable[0]).candidate_id,
              label: 'Object 2',
              position: [0.9, 0, 0],
              rotation_deg: [0, 0, 0],
              normalize_scale: true,
              target_extent: 1.0,
            },
          ])
        }
      })
      .catch(() => {
        // Handled cleanly in empty state
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const getCandidateLabel = (cand: MeshCandidate, index: number) => {
    const proj = projects.find((p) => p.project_id === cand.project_id)
    return proj ? `${proj.name} (Model ${index + 1})` : `Studio Model ${index + 1}`
  }

  const addObject = () => {
    if (candidates.length === 0 || placements.length >= 16) return
    const nextIdx = placements.length
    setPlacements((prev) => [
      ...prev,
      {
        mesh_id: candidates[nextIdx % candidates.length].candidate_id,
        label: `Object ${nextIdx + 1}`,
        position: [Number(((nextIdx % 4) - 1.5).toFixed(1)), 0, 0],
        rotation_deg: [0, 0, 0],
        normalize_scale: true,
        target_extent: 1.0,
      },
    ])
  }

  const removeObject = (index: number) => {
    if (placements.length <= 1) return
    setPlacements((prev) => prev.filter((_, i) => i !== index))
  }

  const updatePlacement = (
    index: number,
    updater: (prev: SceneObjectPlacement) => SceneObjectPlacement
  ) => {
    setPlacements((prev) => prev.map((item, i) => (i === index ? updater(item) : item)))
  }

  const handleCompose = async (e: React.FormEvent) => {
    e.preventDefault()
    if (placements.length === 0) return
    setComposing(true)
    setComposeError(null)
    try {
      const resp = await dittoApi.composeScene({
        scene_name: sceneName.trim() || 'My Combined Scene',
        objects: placements,
        min_separation: Math.max(0, minSeparation),
        destructive_merge: false,
      })
      setResult(resp)
    } catch (err) {
      setComposeError(
        err instanceof Error ? err.message : getFriendlyErrorMessage('')
      )
    } finally {
      setComposing(false)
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
          Combine 3D Models
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#F5EBDD]/75">
          Arrange up to 16 3D models together in a single scene, adjust their positions and angles,
          and download the combined creation.
        </p>
      </div>

      {loading ? (
        <div className="glass-espresso flex items-center gap-3 rounded-3xl p-8 text-sm text-[#F5EBDD]/75">
          <Loader2 className="h-4 w-4 animate-spin text-[#F4D9A0]" />
          <span>Loading your 3D models...</span>
        </div>
      ) : candidates.length === 0 ? (
        <div className="glass-espresso rounded-3xl p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F4D9A0]/25 bg-[#21170F] text-[#F4D9A0]">
            <Layers className="h-5 w-5" />
          </div>
          <h2 className="mt-4 font-display text-2xl font-semibold text-[#FFF8ED]">
            Create a 3D Model First
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#F5EBDD]/75">
            Once you create at least one 3D model in a project, you can combine multiple objects
            here into one scene.
          </p>
          <Link
            to="/studio/create"
            className="btn-champagne mt-5 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
          >
            <span>Create New Project</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Scene Builder Form */}
          <form
            onSubmit={handleCompose}
            className="glass-espresso space-y-5 rounded-3xl p-6 lg:col-span-6"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="scene-name"
                  className="block text-xs font-medium text-[#F5EBDD]/85"
                >
                  Combined Scene Name
                </label>
                <input
                  id="scene-name"
                  type="text"
                  maxLength={120}
                  value={sceneName}
                  onChange={(e) => setSceneName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#F4D9A0]/20 bg-[#120D09] px-3.5 py-2 text-sm text-[#FFF8ED] outline-none focus:border-[#F4D9A0]/60"
                />
              </div>

              <div>
                <label
                  htmlFor="min-sep"
                  className="block text-xs font-medium text-[#F5EBDD]/85"
                >
                  Minimum Object Spacing
                </label>
                <input
                  id="min-sep"
                  type="number"
                  min={0}
                  step={0.05}
                  value={minSeparation}
                  onChange={(e) => setMinSeparation(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1.5 w-full rounded-xl border border-[#F4D9A0]/20 bg-[#120D09] px-3.5 py-2 text-sm text-[#FFF8ED] outline-none focus:border-[#F4D9A0]/60"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-semibold tracking-wider text-[#F4D9A0] uppercase">
                Objects in Scene ({placements.length}/16)
              </span>
              <button
                type="button"
                onClick={addObject}
                disabled={placements.length >= 16}
                className="btn-outline-gold inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#F4D9A0] disabled:opacity-45"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Object</span>
              </button>
            </div>

            <div className="space-y-4">
              {placements.map((obj, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-[#F4D9A0]/18 bg-[#120D09]/75 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={obj.label || ''}
                      onChange={(e) =>
                        updatePlacement(idx, (prev) => ({
                          ...prev,
                          label: e.target.value,
                        }))
                      }
                      placeholder={`Object ${idx + 1}`}
                      className="w-44 rounded-lg border border-[#F4D9A0]/18 bg-[#1A120C] px-2.5 py-1 text-xs font-semibold text-[#FFF8ED] outline-none focus:border-[#F4D9A0]/50"
                    />
                    {placements.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeObject(idx)}
                        aria-label="Remove object"
                        className="rounded-full p-1.5 text-[#F5EBDD]/60 transition hover:bg-[#3B1E12] hover:text-[#FFD9B8]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#F5EBDD]/65">
                      Choose 3D Model
                    </label>
                    <select
                      value={obj.mesh_id}
                      onChange={(e) =>
                        updatePlacement(idx, (prev) => ({
                          ...prev,
                          mesh_id: e.target.value,
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[#F4D9A0]/18 bg-[#1A120C] px-3 py-2 text-xs text-[#FFF8ED] outline-none"
                    >
                      {candidates.map((cand, cIdx) => (
                        <option key={cand.candidate_id} value={cand.candidate_id}>
                          {getCandidateLabel(cand, cIdx)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Position */}
                  <div>
                    <span className="block text-[11px] text-[#F5EBDD]/65">
                      Position (Left/Right, Up/Down, Front/Back)
                    </span>
                    <div className="mt-1 grid grid-cols-3 gap-2">
                      {(['X', 'Y', 'Z'] as const).map((axis, axisIdx) => (
                        <div key={axis} className="flex items-center gap-1 rounded-lg border border-[#F4D9A0]/12 bg-[#1A120C] px-2 py-1">
                          <span className="text-[10px] text-[#F4D9A0]">{axis}</span>
                          <input
                            type="number"
                            step={0.1}
                            value={obj.position[axisIdx]}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 0
                              updatePlacement(idx, (prev) => {
                                const nextPos: [number, number, number] = [...prev.position]
                                nextPos[axisIdx] = val
                                return { ...prev, position: nextPos }
                              })
                            }}
                            className="w-full bg-transparent text-xs text-[#FFF8ED] outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Rotation */}
                  <div>
                    <span className="block text-[11px] text-[#F5EBDD]/65">
                      Rotation Angle (Degrees)
                    </span>
                    <div className="mt-1 grid grid-cols-3 gap-2">
                      {(['X', 'Y', 'Z'] as const).map((axis, axisIdx) => (
                        <div key={axis} className="flex items-center gap-1 rounded-lg border border-[#F4D9A0]/12 bg-[#1A120C] px-2 py-1">
                          <span className="text-[10px] text-[#F4D9A0]">{axis}°</span>
                          <input
                            type="number"
                            step={15}
                            value={obj.rotation_deg[axisIdx]}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 0
                              updatePlacement(idx, (prev) => {
                                const nextRot: [number, number, number] = [...prev.rotation_deg]
                                nextRot[axisIdx] = val
                                return { ...prev, rotation_deg: nextRot }
                              })
                            }}
                            className="w-full bg-transparent text-xs text-[#FFF8ED] outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-[#F5EBDD]/80">
                      <input
                        type="checkbox"
                        checked={obj.normalize_scale}
                        onChange={(e) =>
                          updatePlacement(idx, (prev) => ({
                            ...prev,
                            normalize_scale: e.target.checked,
                          }))
                        }
                        className="accent-[#F4D9A0]"
                      />
                      <span>Match Standard Size</span>
                    </label>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[#F5EBDD]/65">Size</span>
                      <input
                        type="number"
                        min={0.1}
                        step={0.1}
                        value={obj.target_extent}
                        onChange={(e) =>
                          updatePlacement(idx, (prev) => ({
                            ...prev,
                            target_extent: Math.max(0.1, Number(e.target.value) || 1.0),
                          }))
                        }
                        className="w-16 rounded-lg border border-[#F4D9A0]/15 bg-[#1A120C] px-2 py-1 text-xs text-[#FFF8ED] outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {composeError && (
              <div className="rounded-xl border border-[#C8792C]/45 bg-[#21170F] p-3 text-xs text-[#FFD9B8]">
                {composeError}
              </div>
            )}

            <button
              type="submit"
              disabled={composing}
              className="btn-champagne inline-flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold disabled:opacity-60"
            >
              {composing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Combining Models...</span>
                </>
              ) : (
                <>
                  <Layers className="h-4 w-4" />
                  <span>Create Combined Scene</span>
                </>
              )}
            </button>
          </form>

          {/* Preview & Download */}
          <div className="glass-espresso flex flex-col justify-between rounded-3xl p-6 lg:col-span-6">
            <div>
              <span className="text-[11px] font-semibold tracking-wider text-[#F4D9A0] uppercase">
                Combined Preview
              </span>
              <h2 className="mt-1 font-display text-2xl font-semibold text-[#FFF8ED]">
                {result ? result.scene_name : 'Your Combined Scene'}
              </h2>
              <p className="mt-1 text-xs text-[#F5EBDD]/72">
                {result
                  ? `Showing ${result.object_count} combined objects ready for preview and download.`
                  : 'Arrange your objects on the left and click Create Combined Scene to preview them together.'}
              </p>

              <div className="mt-4">
                <ModelViewer3D
                  modelUrl={
                    result
                      ? dittoApi.getArtifactDownloadUrl(result.glb_artifact_id)
                      : null
                  }
                  sampleKind="totem"
                  heightClass="h-[360px] sm:h-[420px]"
                  isIllustrativeSample={!result}
                  badgeLabel={result ? 'Combined 3D Scene' : 'Preview Ready'}
                  showControls
                />
              </div>

              {result && result.warnings.length > 0 && (
                <div className="mt-4 space-y-2 rounded-2xl border border-[#C8792C]/40 bg-[#21170F]/85 p-4">
                  {result.warnings.map((w, i) => (
                    <p key={i} className="flex items-start gap-2 text-xs text-[#FFD9B8]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C8792C]" />
                      <span>{translateSceneWarning(w)}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>

            {result && (
              <div className="mt-5 border-t border-[#F4D9A0]/12 pt-5">
                <a
                  href={dittoApi.getArtifactDownloadUrl(result.glb_artifact_id)}
                  download={`${result.scene_name.replace(/\s+/g, '_')}.glb`}
                  className="btn-champagne inline-flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold"
                >
                  <Download className="h-4 w-4" />
                  <span>Download Combined 3D Scene (GLB)</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
