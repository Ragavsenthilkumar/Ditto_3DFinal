"""Mesh geometry validation, coordinate normalization, and normal repair tests."""

import importlib.util
import pytest


@pytest.mark.skipif(
    importlib.util.find_spec("trimesh") is None,
    reason="trimesh is not installed in this Python environment",
)
def test_mesh_service_validates_glb(tmp_path):
    import trimesh
    from app.services.mesh_service import MeshService

    glb_path = tmp_path / "box.glb"
    box = trimesh.creation.box()
    glb_path.write_bytes(box.export(file_type="glb"))

    info = MeshService.validate_glb(glb_path)
    assert info.vertices > 0
    assert info.faces > 0
    assert info.winding_consistent is True


@pytest.mark.skipif(
    importlib.util.find_spec("trimesh") is None,
    reason="trimesh is not installed in this Python environment",
)
def test_postprocess_converts_z_up_fixes_inverted_normals_and_preserves_objects(tmp_path):
    import numpy as np
    import trimesh
    from app.services.mesh_service import MeshService

    # Test representative shapes across upright tall, wide horizontal, and balanced objects:
    # (name, TripoSR extents [X=depth, Y=width, Z=height], expected glTF extents [X=width, Y=height, Z=depth])
    cases = [
        ("bottle", (0.28, 0.28, 0.95), (0.28, 0.95, 0.28)),
        ("chair", (0.55, 0.58, 0.92), (0.58, 0.92, 0.55)),
        ("camera", (0.25, 0.62, 0.42), (0.62, 0.42, 0.25)),
        ("shoe", (0.24, 0.85, 0.34), (0.85, 0.34, 0.24)),
        ("handbag", (0.26, 0.68, 0.64), (0.68, 0.64, 0.26)),
        ("table_lamp", (0.42, 0.42, 0.88), (0.42, 0.88, 0.42)),
        ("laptop", (0.52, 0.78, 0.46), (0.78, 0.46, 0.52)),
    ]

    for name, tsr_extents, expected_gltf_extents in cases:
        glb_path = tmp_path / f"{name}.glb"
        mesh = trimesh.creation.box(extents=tsr_extents)
        # Offset intentionally off-center and invert normals to simulate raw inverted TripoSR Z-up mesh
        mesh.apply_translation([0.12, -0.09, -0.25])
        mesh.invert()
        assert mesh.volume < 0

        glb_path.write_bytes(mesh.export(file_type="glb"))

        MeshService.postprocess_triposr_glb(glb_path)
        info = MeshService.validate_glb(glb_path)

        # Rigid orientation match without stretching/distortion
        assert np.allclose(info.extents, expected_gltf_extents, atol=1e-4), name
        # Outward normals and positive volume restored
        assert info.winding_consistent is True
        assert info.volume > 0
        # Centered around X=0, Z=0 with base grounded at Y=0
        bounds = np.array(info.bounds)
        assert abs((bounds[0, 0] + bounds[1, 0]) * 0.5) < 1e-4
        assert abs(bounds[0, 1]) < 1e-4
        assert abs((bounds[0, 2] + bounds[1, 2]) * 0.5) < 1e-4

        # Idempotent if invoked a second time
        MeshService.postprocess_triposr_glb(glb_path)
        info_again = MeshService.validate_glb(glb_path)
        assert np.allclose(info_again.extents, expected_gltf_extents, atol=1e-4)
