"""Download pretrained TripoSR weights into backend/weights/TripoSR without redundant redownloads."""

from __future__ import annotations

from pathlib import Path

from huggingface_hub import hf_hub_download

ROOT = Path(__file__).resolve().parents[1]
WEIGHTS_DIR = ROOT / "backend" / "weights" / "TripoSR"
REPO_ID = "stabilityai/TripoSR"
FILES = ["config.yaml", "model.ckpt"]


def main() -> None:
    WEIGHTS_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Checking TripoSR weights in: {WEIGHTS_DIR}")

    for filename in FILES:
        target = WEIGHTS_DIR / filename
        if target.is_file() and target.stat().st_size > 0:
            size_mb = target.stat().st_size / (1024 * 1024)
            print(f"[SKIP] {filename} already exists ({size_mb:.2f} MB)")
            continue

        print(f"[DOWNLOAD] Fetching {filename} from {REPO_ID}...")
        cached_path = Path(
            hf_hub_download(repo_id=REPO_ID, filename=filename)
        )
        # Copy into local weights directory for explicit offline/local reference
        import shutil

        shutil.copy2(cached_path, target)
        size_mb = target.stat().st_size / (1024 * 1024)
        print(f"[OK] Saved {filename} ({size_mb:.2f} MB)")

    print("\nDitto3D model weights are ready.")
    print("Optional: set DITTO3D_MODEL_DIR=./weights/TripoSR in backend/.env")


if __name__ == "__main__":
    main()
