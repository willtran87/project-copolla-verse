#!/usr/bin/env python3
"""Verify that exported creature GLBs have zero Joe face clipping or bone-mismatch rig defects.

Prevents two failure modes across all 151 creatures:
1. Bone-mismatch animation clipping: a flush Joe face weighted to one bone (e.g. Head)
   while the body carapace/orb directly behind it (< 0.055m) is weighted to another bone
   (e.g. Body), causing the face to swing inside the mesh during Idle/Walk/Attack/Hit.
2. Static interior face clipping: non-face geometry (carapace, lower snout/jaw, hands, or
   sludge) poking through the readable front face region (eyes, cheeks, nose, and smile line).
"""

from __future__ import annotations

from collections import Counter, defaultdict
import glob
import json
import math
import os
import struct
import sys


_FMT = {
    5120: ("b", 1, 127.0),
    5121: ("B", 1, 255.0),
    5122: ("h", 2, 32767.0),
    5123: ("H", 2, 65535.0),
    5125: ("I", 4, 1.0),
    5126: ("f", 4, 1.0),
}
_CNT = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}

# Mankey / Primeape have an intentional small centered pig-snout button between nose and upper lip.
_ALLOWED_CENTER_SNOUT = {"mankeyjoe.glb", "primeapejoe.glb"}


def _read_accessor(gltf: dict, blob: bytes, acc_idx: int) -> list:
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    fc, sz, denom = _FMT[acc["componentType"]]
    norm = acc.get("normalized", False)
    nc = _CNT[acc["type"]]
    n = acc["count"]
    stride = bv.get("byteStride") or (nc * sz)
    if stride == nc * sz:
        vals = struct.unpack_from(f"<{n * nc}{fc}", blob, off)
        if norm:
            vals = tuple(v / denom for v in vals)
        return [vals[i * nc : (i + 1) * nc] for i in range(n)] if nc > 1 else list(vals)
    out = []
    for k in range(n):
        vals = struct.unpack_from(f"<{nc}{fc}", blob, off + k * stride)
        if norm:
            vals = tuple(v / denom for v in vals)
        out.append(vals if nc > 1 else vals[0])
    return out


def _sub(a: tuple[float, float, float], b: tuple[float, float, float]):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def _cross(a: tuple[float, float, float], b: tuple[float, float, float]):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def _dot(a: tuple[float, float, float], b: tuple[float, float, float]) -> float:
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def _dist2(a: tuple[float, float, float], b: tuple[float, float, float]) -> float:
    return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2


def _ray_tri_z(
    orig: tuple[float, float, float],
    v0: tuple[float, float, float],
    v1: tuple[float, float, float],
    v2: tuple[float, float, float],
    tmin: float = 0.0005,
    tmax: float = 0.048,
) -> float | None:
    """Moller-Trumbore +Z ray intersection returning depth `t` if within `[tmin, tmax]`."""
    e1 = _sub(v1, v0)
    e2 = _sub(v2, v0)
    hx, hy = -e2[1], e2[0]
    a = e1[0] * hx + e1[1] * hy
    if -1e-8 < a < 1e-8:
        return None
    f = 1.0 / a
    s = _sub(orig, v0)
    u = f * (s[0] * hx + s[1] * hy)
    if u < 0.0 or u > 1.0:
        return None
    q = _cross(s, e1)
    v = f * q[2]
    if v < 0.0 or u + v > 1.0:
        return None
    t = f * _dot(e2, q)
    if tmin < t < tmax:
        return t
    return None


def audit_glb_faces(path: str) -> dict | None:
    """Return a dict describing any face-clipping or bone-mismatch failure, or None if clean."""
    with open(path, "rb") as fh:
        data = fh.read()
    if data[:4] != b"glTF":
        return {"error": "invalid glTF header"}

    jlen = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20 : 20 + jlen])
    blob = data[20 + jlen + 8 :]

    nodes = gltf.get("nodes", [])
    skins = gltf.get("skins", [])
    joint_names = [nodes[j].get("name", f"j{j}") for j in skins[0]["joints"]] if skins else []
    face_mats = {
        mi
        for mi, mat in enumerate(gltf.get("materials", []))
        if "baseColorTexture" in mat.get("pbrMetallicRoughness", {})
    }

    fname = os.path.basename(path)
    cell = 0.06
    body_grid: dict[tuple[int, int, int], list] = defaultdict(list)
    body_tris = []
    face_bone_verts = []
    face_samples = []
    head_centers: list[tuple[float, float, float]] = []
    face_head_bones: set[str] = set()

    for node in nodes:
        if "mesh" not in node:
            continue
        mesh = gltf["meshes"][node["mesh"]]
        for prim in mesh.get("primitives", []):
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs:
                continue
            pos = _read_accessor(gltf, blob, attrs["POSITION"])
            idx = _read_accessor(gltf, blob, prim["indices"]) if "indices" in prim else list(range(len(pos)))
            is_face = prim.get("material") in face_mats
            uv = _read_accessor(gltf, blob, attrs["TEXCOORD_0"]) if (is_face and "TEXCOORD_0" in attrs) else None
            has_skin = joint_names and "JOINTS_0" in attrs and "WEIGHTS_0" in attrs
            jnt = _read_accessor(gltf, blob, attrs["JOINTS_0"]) if has_skin else None
            wgt = _read_accessor(gltf, blob, attrs["WEIGHTS_0"]) if has_skin else None

            head_id = len(head_centers)
            if is_face and pos:
                n_p = len(pos)
                head_centers.append(
                    (sum(p[0] for p in pos) / n_p, sum(p[1] for p in pos) / n_p, sum(p[2] for p in pos) / n_p)
                )

            vert_bones: list[str] | None = None
            if has_skin:
                vert_bones = [joint_names[js[max(range(4), key=lambda k: ws[k])]] for js, ws in zip(jnt, wgt)]
                for vi, (pt, bname) in enumerate(zip(pos, vert_bones)):
                    if is_face:
                        if uv is not None and uv[vi][0] < 0.08 and uv[vi][1] > 0.92:
                            continue
                        face_bone_verts.append((pt, bname))
                        face_head_bones.add(bname)
                    else:
                        gk = (int(pt[0] // cell), int(pt[1] // cell), int(pt[2] // cell))
                        body_grid[gk].append((pt, bname))

            for k in range(0, len(idx), 3):
                i0, i1, i2 = idx[k], idx[k + 1], idx[k + 2]
                v0, v1, v2 = pos[i0], pos[i1], pos[i2]
                tri_bone = vert_bones[i0] if vert_bones else None
                if is_face and uv is not None:
                    n = _cross(_sub(v1, v0), _sub(v2, v0))
                    nl = math.sqrt(_dot(n, n)) + 1e-12
                    if n[2] / nl > 0.25:
                        u0, u1, u2 = uv[i0], uv[i1], uv[i2]
                        if u0[0] < 0.08 and u0[1] > 0.92:
                            continue
                        for w0, w1, w2 in ((1 / 3, 1 / 3, 1 / 3), (0.75, 0.125, 0.125), (0.125, 0.75, 0.125), (0.125, 0.125, 0.75)):
                            um = w0 * u0[0] + w1 * u1[0] + w2 * u2[0]
                            vm = w0 * u0[1] + w1 * u1[1] + w2 * u2[1]
                            # Readable expression band: eyes (0.50), cheeks/nose (0.63), mouth (0.73).
                            if not (0.24 <= um <= 0.76 and 0.46 <= vm <= 0.77):
                                continue
                            if fname in _ALLOWED_CENTER_SNOUT and 0.40 <= um <= 0.60 and 0.61 <= vm <= 0.72:
                                continue
                            pt = (
                                w0 * v0[0] + w1 * v1[0] + w2 * v2[0],
                                w0 * v0[1] + w1 * v1[1] + w2 * v2[1],
                                w0 * v0[2] + w1 * v1[2] + w2 * v2[2],
                            )
                            face_samples.append((pt, um, vm, head_id, tri_bone))
                elif not is_face:
                    tc = (
                        (v0[0] + v1[0] + v2[0]) / 3.0,
                        (v0[1] + v1[1] + v2[1]) / 3.0,
                        (v0[2] + v1[2] + v2[2]) / 3.0,
                    )
                    body_tris.append(
                        (
                            v0,
                            v1,
                            v2,
                            min(v0[0], v1[0], v2[0]),
                            max(v0[0], v1[0], v2[0]),
                            min(v0[1], v1[1], v2[1]),
                            max(v0[1], v1[1], v2[1]),
                            max(v0[2], v1[2], v2[2]),
                            tc,
                            tri_bone,
                        )
                    )

    issue: dict = {}

    # Check 1: Backing body / hand bone mismatch on face vertices
    if face_bone_verts and body_grid:
        seen = set()
        near_cnt = 0
        diff_cnt = 0
        pairs: Counter = Counter()
        thresh2 = 0.055 * 0.055
        for pt, fb in face_bone_verts:
            rk = (round(pt[0], 3), round(pt[1], 3), round(pt[2], 3))
            if rk in seen:
                continue
            seen.add(rk)
            fx, fy, fz = pt
            gx, gy, gz = int(fx // cell), int(fy // cell), int(fz // cell)
            best_d2 = thresh2
            best_bb = None
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    for dz in (-1, 0, 1):
                        for bpt, bb in body_grid.get((gx + dx, gy + dy, gz + dz), ()):
                            d2 = (bpt[0] - fx) ** 2 + (bpt[1] - fy) ** 2 + (bpt[2] - fz) ** 2
                            if d2 < best_d2:
                                best_d2 = d2
                                best_bb = bb
            if best_bb is not None:
                near_cnt += 1
                if best_bb != fb:
                    diff_cnt += 1
                    pairs[(fb, best_bb)] += 1
        if near_cnt >= 12 and (diff_cnt / near_cnt) >= 0.25:
            issue["bone_mismatch"] = f"{diff_cnt}/{near_cnt} ({100.0 * diff_cnt / near_cnt:.1f}%) {dict(pairs)}"

    # Check 2: Static bind-pose clipping over eyes/cheeks/nose/mouth
    if face_samples and body_tris:
        multi_head = len(head_centers) > 1
        use_bone_match = multi_head and len(face_head_bones) > 1
        fx0 = min(s[0][0] for s in face_samples) - 0.01
        fx1 = max(s[0][0] for s in face_samples) + 0.01
        fy0 = min(s[0][1] for s in face_samples) - 0.01
        fy1 = max(s[0][1] for s in face_samples) + 0.01
        fz0 = min(s[0][2] for s in face_samples)
        cand = []
        for tri in body_tris:
            if tri[4] >= fx0 and tri[3] <= fx1 and tri[6] >= fy0 and tri[5] <= fy1 and tri[7] > fz0 + 0.0005:
                owner = min(range(len(head_centers)), key=lambda hi: _dist2(tri[8], head_centers[hi])) if multi_head else 0
                cand.append((tri, owner))
        clipped = 0
        min_v = 1.0
        max_v = 0.0
        for pt, _um, vm, hid, fbone in face_samples:
            x, y, z = pt
            for (v0, v1, v2, x0, x1, y0, y1, z1, _tc, tbone), owner in cand:
                if use_bone_match:
                    if tbone is not None and fbone is not None and tbone != fbone:
                        continue
                elif multi_head and owner != hid:
                    continue
                if z1 > z + 0.0005 and x0 <= x <= x1 and y0 <= y <= y1:
                    if _ray_tri_z(pt, v0, v1, v2) is not None:
                        clipped += 1
                        min_v = min(min_v, vm)
                        max_v = max(max_v, vm)
                        break
        if clipped > 0:
            issue["clipped_samples"] = f"{clipped}/{len(face_samples)} v=[{min_v:.2f}..{max_v:.2f}]"

    return issue or None


def main() -> int:
    paths = sys.argv[1:] if len(sys.argv) > 1 else sorted(glob.glob("public/models/creatures/*.glb"))
    if not paths:
        print("ERROR: No GLB files found to audit.", file=sys.stderr)
        return 1

    failures = 0
    for p in paths:
        issue = audit_glb_faces(p)
        if issue:
            failures += 1
            print(f"FAIL {os.path.basename(p)}: {issue}", file=sys.stderr)

    if failures:
        print(f"FAILED: {failures}/{len(paths)} GLB files have face clipping or bone-mismatch defects.", file=sys.stderr)
        return 1

    print(f"OK: {len(paths)}/{len(paths)} GLB files have 0 face clipping or bone-mismatch defects.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
