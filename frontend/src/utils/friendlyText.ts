import type {
  CandidateStatus,
  MeshValidationReport,
  OverallValidationStatus,
  ReconstructionBackendOption,
  StageStatus,
} from '../types/api'

export const PROJECT_CATEGORIES = [
  'Furniture',
  'Electronics',
  'Fashion',
  'Vehicles',
  'Toys',
  'Home Decor',
  'Art and Sculptures',
  'Everyday Objects',
] as const

const STAGE_LABELS: Record<string, string> = {
  input_image_ingestion: 'Reading your photo',
  image_validation_and_preprocessing: 'Checking photo clarity and size',
  segmentation: 'Removing the background',
  segmentation_quality_assessment: 'Checking clean object edges',
  '3d_reconstruction_inference': 'Shaping your 3D model',
  initial_mesh_loading: 'Preparing the 3D shape',
  mesh_component_analysis: 'Checking object parts',
  geometry_cleaning: 'Smoothing rough spots',
  topology_analysis: 'Checking model structure',
  boundary_and_seam_analysis: 'Checking seams and edges',
  localized_repair_planning: 'Planning surface touch-ups',
  candidate_generation: 'Creating your model version',
  geometric_quality_assessment: 'Running model quality check',
  texture_and_uv_validation: 'Checking surface finish',
  glb_ply_export: 'Preparing downloadable 3D files',
  export_reload_verification: 'Verifying saved 3D file',
  artifact_registration: 'Saving files to your project',
  completed: 'Your 3D model is ready',
}

export function getFriendlyStageName(stageName: string | null | undefined): string {
  if (!stageName) return 'Starting creation...'
  return STAGE_LABELS[stageName] ?? 'Refining your 3D model'
}

export function getFriendlyStageStatus(status: StageStatus): string {
  switch (status) {
    case 'completed':
      return 'Done'
    case 'running':
      return 'In progress'
    case 'skipped':
      return 'Not needed'
    case 'failed':
      return 'Stopped'
    default:
      return 'Waiting'
  }
}

export function getFriendlyCandidateStatus(status: CandidateStatus): {
  label: string
  tone: 'gold' | 'green' | 'amber' | 'red' | 'muted'
} {
  switch (status) {
    case 'production_candidate':
      return { label: 'Selected Final Model', tone: 'gold' }
    case 'validated_candidate':
      return { label: 'Quality Checked', tone: 'green' }
    case 'approved_fallback':
      return { label: 'Approved Backup Version', tone: 'amber' }
    case 'experimental_candidate':
      return { label: 'Ready to Review', tone: 'gold' }
    case 'rejected_candidate':
      return { label: 'Not Recommended', tone: 'red' }
    case 'original_source':
    default:
      return { label: 'Original Shape', tone: 'muted' }
  }
}

export function getFriendlyValidationSummary(status: OverallValidationStatus): {
  title: string
  subtitle: string
  tone: 'green' | 'amber' | 'red'
} {
  switch (status) {
    case 'PASS':
      return {
        title: 'Passed Quality Checks',
        subtitle: 'This 3D model has a clean, solid structure and is ready to use.',
        tone: 'green',
      }
    case 'NEEDS_REVIEW':
      return {
        title: 'Needs Another Look',
        subtitle: 'The 3D file opens cleanly, though a few fine details could be reviewed.',
        tone: 'amber',
      }
    case 'FAIL':
    default:
      return {
        title: 'Issues Found',
        subtitle: 'Some surface gaps or uneven areas were detected in this version.',
        tone: 'red',
      }
  }
}

export function translateValidationLimitations(report: MeshValidationReport): {
  passedChecks: string[]
  attentionItems: string[]
} {
  const passedChecks: string[] = []
  const attentionItems: string[] = []

  if (report.topology.is_watertight) {
    passedChecks.push('Closed, solid 3D shape with no open holes')
  } else {
    attentionItems.push(
      `Found ${report.topology.boundary_edges} open edge gaps on the surface`
    )
  }

  if (report.topology.is_winding_consistent && report.topology.directed_winding_conflicts === 0) {
    passedChecks.push('Smooth, consistent outer surface direction')
  } else {
    attentionItems.push('Some surface panels face inward instead of outward')
  }

  if (report.topology.nonmanifold_edges === 0) {
    passedChecks.push('Clean edges with no pinched or overlapping joints')
  } else {
    attentionItems.push(
      `Found ${report.topology.nonmanifold_edges} pinched or overlapping edges`
    )
  }

  if (report.export_validation.glb_reload_valid) {
    passedChecks.push('3D file opens reliably in web and desktop viewers')
  }

  if (report.texture.has_material || report.texture.has_uv) {
    passedChecks.push('Surface finish data is included')
  }

  if (report.geometry.edges_above_150_deg > 0) {
    attentionItems.push(
      `Detected ${report.geometry.edges_above_150_deg} sharp folds that may look creased up close`
    )
  }

  if (!report.shape_fidelity.has_ground_truth_reference) {
    attentionItems.push(
      'No reference scan was provided for exact measurement comparison, so inspect the preview visually'
    )
  } else if (report.shape_fidelity.accuracy_verified) {
    passedChecks.push('Dimensions compared against your reference shape')
  }

  return { passedChecks, attentionItems }
}

export function getFriendlyBackendMode(mode: ReconstructionBackendOption): {
  title: string
  description: string
} {
  switch (mode) {
    case 'geometry_repair_only':
      return {
        title: 'Quick Preview Mode',
        description:
          'Works on every computer right away. Cleans your photo, builds a clean starter 3D shape, and runs the full quality check.',
      }
    case 'triposr':
      return {
        title: 'Fast Photo-to-3D',
        description:
          'Generates a custom 3D model directly from your photo in seconds. Requires a graphics-accelerated server.',
      }
    case 'hunyuan3d_v21':
      return {
        title: 'High-Detail Photo-to-3D',
        description:
          'Creates rich, high-resolution 3D models from your photo. Requires a graphics-accelerated server.',
      }
  }
}

export function getFriendlyErrorMessage(rawMessage: unknown): string {
  if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
    return 'Something went wrong. Please try again.'
  }

  const lower = rawMessage.toLowerCase()
  if (
    lower.includes('not installed') ||
    lower.includes('checkpoint') ||
    lower.includes('gpu') ||
    lower.includes('dependency') ||
    lower.includes('503')
  ) {
    return 'This computer does not have the 3D graphics engine enabled for photo-to-3D AI yet. Please choose Quick Preview Mode or connect a graphics-enabled server.'
  }
  if (lower.includes('rejected') || lower.includes('cannot be promoted')) {
    return 'This model version did not pass our quality standards, so it cannot be chosen as your final model.'
  }
  if (lower.includes('validation report')) {
    return 'Please wait for the model quality check to finish before choosing this version.'
  }
  if (lower.includes('not found')) {
    return 'We could not find that item. It may have been removed or is not available on this server.'
  }
  if (lower.includes('network') || lower.includes('failed to fetch') || lower.includes('load failed')) {
    return 'We could not reach the Ditto3D server right now. Please make sure the server is running and try again.'
  }
  if (lower.includes('separation')) {
    return 'Some models in your combined scene are placed very close together.'
  }
  return 'Something went wrong while processing your request. Please try again.'
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function formatFriendlyDate(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

export function translateSceneWarning(warning: string): string {
  if (warning.toLowerCase().includes('separation')) {
    return 'Two objects in your scene are placed very close together. You may want to increase their spacing.'
  }
  return 'One of the placements may need a quick visual check in the preview.'
}
