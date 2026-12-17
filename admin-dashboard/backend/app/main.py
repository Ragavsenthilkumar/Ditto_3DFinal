"""FastAPI entrypoint for the independent Ditto3D Admin Logs Backend."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_admin_settings
from app.routes import router as admin_router


def create_admin_app() -> FastAPI:
    settings = get_admin_settings()
    app = FastAPI(
        title=f"{settings.ADMIN_APP_NAME} API",
        version="1.0.0",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(admin_router)

    @app.get("/api/admin/health")
    def health() -> dict:
        return {"status": "ok", "service": settings.ADMIN_APP_NAME}

    return app


app = create_admin_app()
