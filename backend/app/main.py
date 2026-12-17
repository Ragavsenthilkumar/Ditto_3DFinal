"""FastAPI application entrypoint for ISAII backend."""

from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import (
    artifacts,
    health,
    mesh,
    projects,
    reconstruction,
    scenes,
    validation,
)
from app.config import get_settings
from app.core.exceptions import (
    CandidatePolicyError,
    DependencyUnavailableError,
    ImmutableAssetError,
    InsufficientVRAMError,
    MeshValidationError,
    ModelExecutionError,
    ModelSelectionConflictError,
    ResourceNotFoundError,
)


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description="Modular 3D reconstruction, geometry validation, and scene composition backend for ISAII.",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(ResourceNotFoundError)
    async def not_found_handler(_: Request, exc: ResourceNotFoundError):
        return JSONResponse(status_code=404, content={"detail": str(exc)})

    @app.exception_handler(ImmutableAssetError)
    async def immutable_handler(_: Request, exc: ImmutableAssetError):
        return JSONResponse(status_code=409, content={"detail": str(exc)})

    @app.exception_handler(CandidatePolicyError)
    async def policy_handler(_: Request, exc: CandidatePolicyError):
        return JSONResponse(status_code=403, content={"detail": str(exc)})

    @app.exception_handler(MeshValidationError)
    async def mesh_val_handler(_: Request, exc: MeshValidationError):
        return JSONResponse(status_code=422, content={"detail": str(exc)})

    @app.exception_handler(DependencyUnavailableError)
    async def dep_handler(_: Request, exc: DependencyUnavailableError):
        return JSONResponse(status_code=503, content={"detail": str(exc)})

    @app.exception_handler(ModelSelectionConflictError)
    async def conflict_handler(_: Request, exc: ModelSelectionConflictError):
        return JSONResponse(status_code=409, content={"detail": str(exc)})

    @app.exception_handler(InsufficientVRAMError)
    async def vram_handler(_: Request, exc: InsufficientVRAMError):
        return JSONResponse(status_code=422, content={"detail": str(exc)})

    @app.exception_handler(ModelExecutionError)
    async def exec_handler(_: Request, exc: ModelExecutionError):
        return JSONResponse(status_code=500, content={"detail": str(exc)})

    app.include_router(health.router)
    app.include_router(projects.router)
    app.include_router(reconstruction.router)
    app.include_router(mesh.router)
    app.include_router(validation.router)
    app.include_router(artifacts.router)
    app.include_router(scenes.router)

    return app


app = create_app()
