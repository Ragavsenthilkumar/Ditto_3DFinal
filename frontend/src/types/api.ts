export type JobStatus = "queued" | "running" | "succeeded" | "failed";

export interface HealthResponse {
  status: string;
  app_name: string;
  python_version: string;
  torch_installed: boolean;
  torch_version: string | null;
  cuda_available: boolean;
  gpu_name: string | null;
  triposr_repo_available: boolean;
  model_checkpoint_status: string;
  torchmcubes_available: boolean;
  rembg_available: boolean;
}

export interface UploadResponse {
  upload_id: string;
  filename: string;
  size_bytes: number;
  width: number;
  height: number;
  format: string;
  preview_url: string;
}

export interface MeshInfo {
  vertices: number;
  faces: number;
  watertight: boolean;
  winding_consistent: boolean;
  euler_number: number | null;
  connected_components: number | null;
  bounds: number[][] | null;
  extents: number[] | null;
  surface_area: number | null;
  volume: number | null;
}

export interface GenerationJobResponse {
  job_id: string;
  upload_id: string;
  status: JobStatus;
  stage: string;
  model_name: string;
  created_at: string;
  updated_at: string;
  error: string | null;
  output_available: boolean;
  glb_size_mb: number | null;
  mesh_info: MeshInfo | null;
  download_url: string | null;
  preview_image_url: string | null;
}

export interface BatchItemStatus {
  upload_id: string;
  job_id: string;
  model_name: string;
  status: JobStatus;
  stage: string;
  error: string | null;
  glb_size_mb: number | null;
  mesh_info: MeshInfo | null;
  download_url: string | null;
}

export interface BatchGenerationResponse {
  batch_id: string;
  status: JobStatus;
  total: number;
  completed: number;
  succeeded: number;
  failed: number;
  created_at: string;
  updated_at: string;
  items: BatchItemStatus[];
  zip_available: boolean;
  zip_download_url: string | null;
  report_url: string | null;
}

export interface HistoryItem {
  job_id: string;
  model_name: string;
  status: JobStatus;
  created_at: string;
  glb_size_mb: number | null;
  mesh_info: MeshInfo | null;
  download_url: string | null;
  preview_image_url: string | null;
}

export interface HistoryListResponse {
  total: number;
  items: HistoryItem[];
  stats: {
    total_generations: number;
    succeeded: number;
    failed: number;
    active: number;
    total_glb_mb: number;
  };
}

export interface GenerationOptions {
  model_name?: string;
  chunk_size: number;
  mc_resolution: number;
  foreground_ratio: number;
  remove_background: boolean;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  is_email_verified: boolean;
  is_active: boolean;
  session_count: number;
  last_login_at: string | null;
  created_at: string;
  csrf_token?: string | null;
}

export interface AuthSessionResponse {
  message: string;
  user: AuthUser;
  csrf_token: string;
}
