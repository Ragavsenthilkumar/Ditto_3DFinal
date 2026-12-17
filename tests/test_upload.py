"""Image upload and validation tests."""

import io
from PIL import Image


def _make_png_bytes(width: int = 128, height: int = 128) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (width, height), color=(120, 160, 220)).save(buf, format="PNG")
    return buf.getvalue()


def test_upload_valid_png(client):
    img_bytes = _make_png_bytes(128, 128)
    response = client.post(
        "/api/upload",
        files={"file": ("product.png", img_bytes, "image/png")},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["filename"] == "product.png"
    assert data["width"] == 128
    assert data["height"] == 128
    assert data["upload_id"]

    # Verify preview endpoint serves the uploaded image
    preview = client.get(data["preview_url"])
    assert preview.status_code == 200


def test_upload_rejects_invalid_extension(client):
    response = client.post(
        "/api/upload",
        files={"file": ("notes.txt", b"not an image", "text/plain")},
    )
    assert response.status_code == 400


def test_upload_rejects_too_small_image(client):
    tiny_png = _make_png_bytes(32, 32)
    response = client.post(
        "/api/upload",
        files={"file": ("tiny.png", tiny_png, "image/png")},
    )
    assert response.status_code == 400
