import type {
  ArtifactRecord,
  CandidateStatus,
  HealthResponse,
  MeshCandidate,
  MeshValidationReport,
  ModelRegistryResponse,
  ProjectCreateRequest,
  ProjectRecord,
  ReconstructionJob,
  ReconstructionRequest,
  ReconstructionStatusResponse,
  SceneComposeRequest,
  SceneComposeResponse,
  UploadImageResponse,
} from '../types/api'
import { getFriendlyErrorMessage } from '../utils/friendlyText'

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'
).replace(/\/+$/, '')

export class FriendlyApiError extends Error {
  status: number
  rawDetail?: string

  constructor(message: string, status = 0, rawDetail?: string) {
    super(message)
    this.name = 'FriendlyApiError'
    this.status = status
    this.rawDetail = rawDetail
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        ...(init?.body && !(init.body instanceof FormData)
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...(init?.headers || {}),
      },
    })
  } catch (err) {
    throw new FriendlyApiError(
      getFriendlyErrorMessage(err instanceof Error ? err.message : 'network'),
      0
    )
  }

  if (!res.ok) {
    let rawDetail = ''
    try {
      const data = await res.json()
      rawDetail = typeof data?.detail === 'string' ? data.detail : JSON.stringify(data)
    } catch {
      rawDetail = res.statusText
    }
    throw new FriendlyApiError(getFriendlyErrorMessage(rawDetail || String(res.status)), res.status, rawDetail)
  }

  return (await res.json()) as T
}

export const dittoApi = {
  getHealth: (): Promise<HealthResponse> => requestJson('/api/health'),

  getReconstructionModels: (): Promise<ModelRegistryResponse> =>
    requestJson('/api/reconstruction/models'),

  listProjects: (): Promise<ProjectRecord[]> => requestJson('/api/projects'),

  getProject: (projectId: string): Promise<ProjectRecord> =>
    requestJson(`/api/projects/${encodeURIComponent(projectId)}`),

  createProject: (payload: ProjectCreateRequest): Promise<ProjectRecord> =>
    requestJson('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  uploadProjectImage: (
    projectId: string,
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<UploadImageResponse> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', `${API_BASE_URL}/api/projects/${encodeURIComponent(projectId)}/upload-image`)

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100))
        }
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText) as UploadImageResponse)
          } catch {
            reject(new FriendlyApiError('Could not read the upload response. Please try again.', xhr.status))
          }
        } else {
          let detail = ''
          try {
            const parsed = JSON.parse(xhr.responseText)
            detail = parsed?.detail || ''
          } catch {
            detail = xhr.statusText
          }
          reject(new FriendlyApiError(getFriendlyErrorMessage(detail), xhr.status, detail))
        }
      }

      xhr.onerror = () => {
        reject(new FriendlyApiError(getFriendlyErrorMessage('network'), 0))
      }

      const formData = new FormData()
      formData.append('file', file)
      xhr.send(formData)
    })
  },

  startReconstruction: (payload: ReconstructionRequest): Promise<ReconstructionJob> =>
    requestJson('/api/reconstruction', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getReconstructionJob: (jobId: string): Promise<ReconstructionJob> =>
    requestJson(`/api/reconstruction/${encodeURIComponent(jobId)}`),

  getReconstructionStatus: (jobId: string): Promise<ReconstructionStatusResponse> =>
    requestJson(`/api/reconstruction/${encodeURIComponent(jobId)}/status`),

  listCandidates: (projectId?: string): Promise<MeshCandidate[]> => {
    const q = projectId ? `?project_id=${encodeURIComponent(projectId)}` : ''
    return requestJson(`/api/mesh/candidates${q}`)
  },

  getMeshMetadata: (meshId: string): Promise<MeshCandidate> =>
    requestJson(`/api/mesh/${encodeURIComponent(meshId)}/metadata`),

  getMeshValidation: (meshId: string): Promise<MeshValidationReport> =>
    requestJson(`/api/mesh/${encodeURIComponent(meshId)}/validation`),

  getMeshPreviewUrl: (meshId: string): string =>
    `${API_BASE_URL}/api/mesh/${encodeURIComponent(meshId)}/preview`,

  promoteCandidate: (meshId: string, targetStatus: CandidateStatus): Promise<MeshCandidate> =>
    requestJson(
      `/api/mesh/${encodeURIComponent(meshId)}/promote?target_status=${encodeURIComponent(targetStatus)}`,
      { method: 'POST' }
    ),

  inspectMeshFile: (file: File): Promise<MeshValidationReport> => {
    const formData = new FormData()
    formData.append('file', file)
    return requestJson('/api/validation/inspect', {
      method: 'POST',
      body: formData,
    })
  },

  listArtifacts: (kind?: string): Promise<ArtifactRecord[]> => {
    const q = kind ? `?kind=${encodeURIComponent(kind)}` : ''
    return requestJson(`/api/artifacts${q}`)
  },

  getArtifact: (artifactId: string): Promise<ArtifactRecord> =>
    requestJson(`/api/artifacts/${encodeURIComponent(artifactId)}`),

  getArtifactDownloadUrl: (artifactId: string): string =>
    `${API_BASE_URL}/api/artifacts/${encodeURIComponent(artifactId)}/download`,

  composeScene: (payload: SceneComposeRequest): Promise<SceneComposeResponse> =>
    requestJson('/api/scenes/compose', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
}

export function hasLocalGlbPreview(candidate: MeshCandidate): boolean {
  return Boolean(candidate.artifact_paths?.glb)
}
