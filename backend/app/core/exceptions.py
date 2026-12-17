"""Domain-specific exceptions for ISAII backend."""


class ISAIIError(Exception):
    """Base exception for ISAII operations."""


class ResourceNotFoundError(ISAIIError):
    """Raised when a project, job, mesh, or artifact is not found."""


class ImmutableAssetError(ISAIIError):
    """Raised when attempting to overwrite or delete a protected/immutable asset."""


class CandidatePolicyError(ISAIIError):
    """Raised when an operation violates candidate promotion/rejection rules (e.g. V16.64)."""


class MeshValidationError(ISAIIError):
    """Raised when mesh geometry or export validation fails."""


class DependencyUnavailableError(ISAIIError):
    """Raised when an optional ML/GPU dependency or checkpoint is unavailable."""
