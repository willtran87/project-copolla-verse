#!/usr/bin/env python3
"""Verify that exported creature GLBs contain zero inverted (inside-out) 3D shells.

Single-sided WebGL materials cull backfaces, so any closed or 3D-curved island
with negative signed volume renders transparent on its front side.
"""

from __future__ import annotations

import glob
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb_loader import load_glb_data, preload_glbs, read_accessor  # noqa: E402


def audit_glb_normals(path: str) -> list[dict]:
    """Return a list of inverted connected 3D shells inside a GLB file."""
    gltf, blob = load_glb_data(path)

    inverted = []
    for mesh in gltf.get("meshes", []):
        m_name = mesh.get("name", "?")
        pos = []
        tris = []
        for prim in mesh.get("primitives", []):
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs:
                continue
            p_pos = read_accessor(gltf, blob, attrs["POSITION"])
            p_idx = read_accessor(gltf, blob, prim["indices"]) if "indices" in prim else list(range(len(p_pos)))
            base = len(pos)
            pos.extend(p_pos)
            tris.extend((base + p_idx[k], base + p_idx[k + 1], base + p_idx[k + 2]) for k in range(0, len(p_idx), 3))

        if not tris:
            continue

        vmap: dict[tuple[int, int, int], int] = {}
        vid: list[int] = []
        for x, y, z in pos:
            key = (round(x * 5000), round(y * 5000), round(z * 5000))
            if key not in vmap:
                vmap[key] = len(vmap)
            vid.append(vmap[key])

        parent = list(range(len(vmap)))

        def find(x: int) -> int:
            while parent[x] != x:
                parent[x] = parent[parent[x]]
                x = parent[x]
            return x

        for a, b, c in tris:
            ra, rb, rc = find(vid[a]), find(vid[b]), find(vid[c])
            if ra != rb:
                parent[rb] = ra
            if ra != rc:
                parent[rc] = ra

        comps: dict[int, list[tuple[int, int, int]]] = {}
        for tri in tris:
            comps.setdefault(find(vid[tri[0]]), []).append(tri)

        for ctris in comps.values():
            if len(ctris) < 6:
                continue
            n3 = len(ctris) * 3
            cx = sum(pos[v][0] for t in ctris for v in t) / n3
            cy = sum(pos[v][1] for t in ctris for v in t) / n3
            cz = sum(pos[v][2] for t in ctris for v in t) / n3
            vol6 = 0.0
            edges: dict[tuple[int, int], int] = {}
            for a, b, c in ctris:
                ax, ay, az = pos[a]
                bx, by, bz = pos[b]
                dx, dy, dz = pos[c]
                v0x, v0y, v0z = ax - cx, ay - cy, az - cz
                v1x, v1y, v1z = bx - cx, by - cy, bz - cz
                v2x, v2y, v2z = dx - cx, dy - cy, dz - cz
                vol6 += (
                    v0x * (v1y * v2z - v1z * v2y)
                    + v0y * (v1z * v2x - v1x * v2z)
                    + v0z * (v1x * v2y - v1y * v2x)
                )
                va, vb, vc = vid[a], vid[b], vid[c]
                for u, v in ((va, vb), (vb, vc), (vc, va)):
                    e = (u, v) if u < v else (v, u)
                    edges[e] = edges.get(e, 0) + 1
            bnd = sum(1 for count in edges.values() if count == 1)
            if vol6 < -1e-6:
                inverted.append(
                    {
                        "mesh": m_name,
                        "tris": len(ctris),
                        "bnd": bnd,
                        "center": (round(cx, 3), round(cy, 3), round(cz, 3)),
                        "vol6": round(vol6, 6),
                    }
                )
    return inverted


def main() -> int:
    paths = sys.argv[1:] if len(sys.argv) > 1 else sorted(glob.glob("public/models/creatures/*.glb"))
    if not paths:
        print("ERROR: No GLB files found to audit.", file=sys.stderr)
        return 1

    preload_glbs(paths)
    failures = 0
    for p in paths:
        inv = audit_glb_normals(p)
        if inv:
            failures += 1
            print(f"FAIL {os.path.basename(p)}: {len(inv)} inverted shell(s) -> {inv[:4]}", file=sys.stderr)

    if failures:
        print(f"FAILED: {failures}/{len(paths)} GLB files contain inverted shells.", file=sys.stderr)
        return 1

    print(f"OK: {len(paths)}/{len(paths)} GLB files have 0 inverted shells.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
