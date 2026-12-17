export type CandidateStatus =
  | 'original_source'
  | 'experimental_candidate'
  | 'validated_candidate'
  | 'rejected_candidate'
  | 'approved_fallback'
  | 'production_candidate'

export type OverallValidationStatus = 'PASS' | 'FAIL' | 'NEEDS_REVIEW'

export type StageStatus = 'pending' | 'running' | 'completed' | 'skipped' | 'failed'

export type JobStatus = 'queued' | 'running' | 'completed' | 'failed'

export interface HardwareStatus {
  requested: string
  active_device: string
  cuda_available: boolean
  gpu_count: number
  device_name: string
}

export interface HealthResponse {
  status: string
  app: string
  env: string
  hardware: HardwareStatus
}

export interface TopologyReport {
  vertex_count: number
  face_count: number
  connected_components: number
  is_watertight: boolean
  is_winding_consistent: boolean
  boundary_edges: number
  nonmanifold_edges: number
  directed_winding_conflicts: number
  euler_number: number
  degenerate_faces: number
  duplicate_faces: number
  unreferenced_vertices: number
  signed_volume: number | null
  surface_area: number | null
}

export interface GeometryReport {
  triangle_quality_min: number
  triangle_quality_p05: number
  triangle_quality_median: number
  triangle_quality_mean: number
  faces_below_005: number
  faces_below_010: number
  dihedral_p50_deg: number
  dihedral_p95_deg: number
  dihedral_max_deg: number
  edges_above_30_deg: number
  edges_above_90_deg: number
  edges_above_150_deg: number
  normal_deviation_mean_deg: number | null
  normal_deviation_median_deg: number | null
  normal_deviation_p95_deg: number | null
  normal_deviation_max_deg: number | null
  faces_inverted_above_90_deg: number | null
  faces_near_reversal_above_150_deg: number | null
  symmetric_chamfer_distance: number | null
  hausdorff_distance: number | null
  point_to_surface_mean: number | null
  point_to_surface_p95: number | null
}

export interface ShapeFidelityReport {
  bounds_min: number[]
  bounds_max: number[]
  dimensions: number[]
  bounding_box_deviation: number | null
  dimensional_deviation: number[] | null
  has_ground_truth_reference: boolean
  accuracy_verified: boolean
  accuracy_note: string
}

export interface TextureReport {
  has_uv: boolean
  has_material: boolean
  texture_count: number
}

export interface ExportValidationReport {
  glb_exported: boolean
  ply_exported: boolean
  glb_reload_valid: boolean
  reloaded_vertex_count: number | null
  reloaded_face_count: number | null
  reloaded_watertight: boolean | null
  reloaded_winding_consistent: boolean | null
}

export interface MeshValidationReport {
  candidate_id: string
  source_version: string
  topology: TopologyReport
  geometry: GeometryReport
  shape_fidelity: ShapeFidelityReport
  texture: TextureReport
  export_validation: ExportValidationReport
  overall_status: OverallValidationStatus
  limitations: string[]
}

export interface MeshCandidate {
  candidate_id: string
  project_id: string | null
  source_id: string | null
  algorithm_version: string
  status: CandidateStatus
  created_at: string
  processing_config: Record<string, unknown>
  artifact_paths: Record<string, string>
  validation_report: MeshValidationReport | null
  notes: string | null
}

export interface ProjectCreateRequest {
  name: string
  object_category: string
  description?: string | null
}

export interface ProjectRecord {
  project_id: string
  name: string
  object_category: string
  description: string | null
  created_at: string
  input_image_artifact_id: string | null
  candidate_ids: string[]
  active_candidate_id: string | null
}

export interface PipelineStageRecord {
  stage_number: number
  name: string
  status: StageStatus
  duration_ms: number | null
  message: string | null
  outputs: Record<string, unknown>
}

export type ReconstructionBackendOption =
  | 'geometry_repair_only'
  | 'triposr'
  | 'hybrid'
  | 'hunyuan3d_v21'

export interface ReconstructionRequest {
  project_id: string
  image_artifact_id?: string | null
  backend: ReconstructionBackendOption
  segmentation_method?: string
  enable_experimental_repair?: boolean
  reference_mesh_id?: string | null
}

export interface ReconstructionJob {
  job_id: string
  project_id: string
  selected_backend?: ReconstructionBackendOption | string
  status: JobStatus
  created_at: string
  updated_at: string
  current_stage: string | null
  progress_percent: number
  stages: PipelineStageRecord[]
  result_candidate_id: string | null
  error: string | null
}

export interface ReconstructionStatusResponse {
  job_id: string
  project_id: string
  selected_backend?: ReconstructionBackendOption | string
  status: JobStatus
  current_stage: string | null
  progress_percent: number
  result_candidate_id: string | null
  error: string | null
  stages: PipelineStageRecord[]
}

export interface ModelRegistryEntry {
  model_id: ReconstructionBackendOption
  display_name: string
  supported_inference_modes: string[]
  required_vram_gb: number
  requires_cuda: boolean
  checkpoint_available: boolean
  checkpoint_status: string
  checkpoint_detail: string
  packages_available: boolean
  missing_dependencies: string[]
  device_compatible: boolean
  supported_input_formats: string[]
  initialization_status: string
  compatible: boolean
  warnings: string[]
}

export interface ModelRegistryResponse {
  active_model_id: string | null
  exclusive_mode: boolean
  hardware: Record<string, unknown>
  models: ModelRegistryEntry[]
}

export interface ArtifactRecord {
  artifact_id: string
  name: string
  kind: string
  path: string
  size_bytes: number
  created_at: string
  immutable: boolean
  metadata: Record<string, unknown>
}

export interface UploadImageResponse {
  project: ProjectRecord
  artifact: ArtifactRecord
}

export interface SceneObjectPlacement {
  mesh_id: string
  label?: string | null
  position: [number, number, number]
  rotation_deg: [number, number, number]
  normalize_scale: boolean
  target_extent: number
}

export interface SceneComposeRequest {
  scene_name: string
  objects: SceneObjectPlacement[]
  min_separation: number
  destructive_merge: boolean
}

export interface SceneObjectIdentity {
  node_name: string
  mesh_id: string
  vertices: number
  faces: number
  position: number[]
  rotation_deg: number[]
  bounds_min: number[]
  bounds_max: number[]
}

export interface SceneComposeResponse {
  scene_id: string
  scene_name: string
  object_count: number
  object_identities: SceneObjectIdentity[]
  bounds_min: number[]
  bounds_max: number[]
  scene_dimensions: number[]
  glb_artifact_id: string
  reload_valid: boolean
  warnings: string[]
}
