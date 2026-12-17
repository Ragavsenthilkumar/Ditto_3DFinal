"""Root launcher for Ditto3D (FastAPI backend + Vite React frontend)."""

from __future__ import annotations

import os
import signal
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND_DIR = ROOT / "backend"
FRONTEND_DIR = ROOT / "frontend"


def main() -> None:
    print("=" * 60)
    print("Starting Ditto3D — AI Image to 3D Platform")
    print("=" * 60)

    backend_cmd = [
        sys.executable,
        "-m",
        "uvicorn",
        "app.main:app",
        "--host",
        os.getenv("DITTO3D_HOST", "127.0.0.1"),
        "--port",
        os.getenv("DITTO3D_PORT", "8000"),
    ]
    npm_exe = "npm.cmd" if os.name == "nt" else "npm"
    frontend_cmd = [npm_exe, "run", "dev"]

    print(f"[Backend]  http://127.0.0.1:{os.getenv('DITTO3D_PORT', '8000')}")
    print("[Frontend] http://localhost:5173")
    print("Press Ctrl+C to stop both servers.\n")

    backend_proc = subprocess.Popen(backend_cmd, cwd=str(BACKEND_DIR))
    time.sleep(1.5)
    frontend_proc = subprocess.Popen(frontend_cmd, cwd=str(FRONTEND_DIR))

    try:
        while True:
            if backend_proc.poll() is not None:
                print(f"\nBackend exited with code {backend_proc.returncode}.")
                break
            if frontend_proc.poll() is not None:
                print(f"\nFrontend exited with code {frontend_proc.returncode}.")
                break
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nShutting down Ditto3D...")
    finally:
        for proc in (frontend_proc, backend_proc):
            if proc.poll() is None:
                proc.send_signal(signal.SIGTERM)
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    proc.kill()


if __name__ == "__main__":
    main()
