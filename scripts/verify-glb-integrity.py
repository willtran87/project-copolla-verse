#!/usr/bin/env python3
"""Verify that exported creature GLBs pass geometry, grounding, animation, and self-clipping checks.

Prevents five regression classes across all 151 creatures:
1. Floating / disconnected parts: a limb, foot, ear, face, or horn separated in 3D space
   from the main body without touching or intersecting it (other than documented intentional
   floating elements such as Haunter's hands, Koffing/Weezing smoke puffs, and Mewtwo's orb).
2. Bilateral wing/limb winding or color asymmetry: mirrored appendages (such as bat_wing on
   side == -1) whose front-facing area or RGB color diverges sharply between +X and -X.
3. Ground clipping: rest-pose min(y) < -0.025 m.
4. Animation & skeleton actuation: missing skin/joints, missing Idle/Walk/Attack/Hit clips,
   empty/single-keyframe samplers, or frozen clips with zero moving joint channels.
5. Severe limb/body self-clipping: non-adjacent bone groups deeply interpenetrating (> 0.12 m).
"""

from __future__ import annotations

from collections import defaultdict, deque
import glob
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb_loader import load_glb_data, preload_glbs, read_accessor  # noqa: E402


# Documented species with intentional detached geometry and exact allowed count.
INTENTIONAL_FLOATING_CLUSTERS: dict[str, int] = {
    "haunterjoe.glb": 2,   # 2 floating clawed ghost hands
    "koffingjoe.glb": 2,   # 2 drifting poison gas clouds
    "weezingjoe.glb": 2,   # 2 drifting poison gas clouds
    "omnijoe.glb": 1,      # 1 floating psychic energy orb
}

# Species with intentionally asymmetrical lateral props/poses in lateral |X| > 0.20, Z >= -0.05.
ASYMMETRIC_LATERAL_EXEMPT: set[str] = {
    "cubonejoe.glb",       # right-hand bone club
    "diglettjoe.glb",      # asymmetrical perimeter rock
    "dodriojoe.glb",       # 3 asymmetrical head/tail leans
    "dragonairjoe.glb",    # coiled S-curve tail/body
    "dratinijoe.glb",      # coiled S-curve tail/body
    "ekansjoe.glb",        # coiled snake rings
    "farfetchdjoe.glb",    # held green leek stalk on one wing
    "gastlyjoe.glb",       # asymmetrical miasma cloud puffs
    "gyaradosjoe.glb",     # sweeping S-coil body
    "hitmonleejoe.glb",    # kicking martial-arts stance
    "horsea.glb",
    "horseajoe.glb",       # asymmetric curled fin/tail pose
    "kadabrajoe.glb",      # held single spoon
    "kinglerjoe.glb",      # giant right pincer claw vs small left claw
    "koffingjoe.glb",      # asymmetric drifting smoke puffs
    "krabbyjoe.glb",       # asymmetrical crab pose/claws
    "marowakjoe.glb",      # held bone club
    "meowthjoe.glb",       # beckoning raised left paw
    "mr_mime.glb",
    "omnijoe.glb",         # held psychic energy orb on one side
    "onixjoe.glb",         # serpentine S-coil body
    "poliwagjoe.glb",      # curled translucent tail
    "psyduckjoe.glb",      # asymmetric head/arm lean
    "seadrajoe.glb",       # curled tail/dorsal fins
    "slowbrojoe.glb",      # Shellder clamped on tail
    "weezingjoe.glb",      # asymmetrical twin heads & gas puffs
}


def _read_glb_mesh(path: str):
    gltf, blob = load_glb_data(path)

    verts: list[tuple[float, float, float]] = []
    cols: list[tuple[float, float, float, float]] = []
    tris: list[tuple[int, int, int]] = []
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs:
                continue
            p = read_accessor(gltf, blob, attrs["POSITION"])
            if "COLOR_0" in attrs:
                raw_c = read_accessor(gltf, blob, attrs["COLOR_0"])
                c = [(rc[0], rc[1], rc[2], rc[3] if len(rc) > 3 else 1.0) for rc in raw_c]
            else:
                c = [(1.0, 1.0, 1.0, 1.0)] * len(p)
            idx = read_accessor(gltf, blob, prim["indices"]) if "indices" in prim else list(range(len(p)))
            base = len(verts)
            verts.extend(p)
            cols.extend(c)
            for t in range(0, len(idx), 3):
                tris.append((base + idx[t], base + idx[t + 1], base + idx[t + 2]))
    return gltf, blob, verts, cols, tris


def _pt_tri_d2(p, a, b, c) -> float:
    ab = (b[0] - a[0], b[1] - a[1], b[2] - a[2])
    ac = (c[0] - a[0], c[1] - a[1], c[2] - a[2])
    ap = (p[0] - a[0], p[1] - a[1], p[2] - a[2])
    d1 = ab[0] * ap[0] + ab[1] * ap[1] + ab[2] * ap[2]
    d2 = ac[0] * ap[0] + ac[1] * ap[1] + ac[2] * ap[2]
    if d1 <= 0.0 and d2 <= 0.0:
        return ap[0] * ap[0] + ap[1] * ap[1] + ap[2] * ap[2]
    bp = (p[0] - b[0], p[1] - b[1], p[2] - b[2])
    d3 = ab[0] * bp[0] + ab[1] * bp[1] + ab[2] * bp[2]
    d4 = ac[0] * bp[0] + ac[1] * bp[1] + ac[2] * bp[2]
    if d3 >= 0.0 and d4 <= d3:
        return bp[0] * bp[0] + bp[1] * bp[1] + bp[2] * bp[2]
    vc = d1 * d4 - d3 * d2
    if vc <= 0.0 and d1 >= 0.0 and d3 <= 0.0 and (d1 - d3) > 1e-12:
        v = d1 / (d1 - d3)
        dx, dy, dz = ap[0] - v * ab[0], ap[1] - v * ab[1], ap[2] - v * ab[2]
        return dx * dx + dy * dy + dz * dz
    cp = (p[0] - c[0], p[1] - c[1], p[2] - c[2])
    d5 = ab[0] * cp[0] + ab[1] * cp[1] + ab[2] * cp[2]
    d6 = ac[0] * cp[0] + ac[1] * cp[1] + ac[2] * cp[2]
    if d6 >= 0.0 and d5 <= d6:
        return cp[0] * cp[0] + cp[1] * cp[1] + cp[2] * cp[2]
    vb = d5 * d2 - d1 * d6
    if vb <= 0.0 and d2 >= 0.0 and d6 <= 0.0 and (d2 - d6) > 1e-12:
        w = d2 / (d2 - d6)
        dx, dy, dz = ap[0] - w * ac[0], ap[1] - w * ac[1], ap[2] - w * ac[2]
        return dx * dx + dy * dy + dz * dz
    va = d3 * d6 - d5 * d4
    if va <= 0.0 and (d4 - d3) >= 0.0 and (d5 - d6) >= 0.0 and ((d4 - d3) + (d5 - d6)) > 1e-12:
        w = (d4 - d3) / ((d4 - d3) + (d5 - d6))
        dx, dy, dz = bp[0] - w * (c[0] - b[0]), bp[1] - w * (c[1] - b[1]), bp[2] - w * (c[2] - b[2])
        return dx * dx + dy * dy + dz * dz
    s = va + vb + vc
    if abs(s) < 1e-12:
        return min(
            ap[0] * ap[0] + ap[1] * ap[1] + ap[2] * ap[2],
            bp[0] * bp[0] + bp[1] * bp[1] + bp[2] * bp[2],
            cp[0] * cp[0] + cp[1] * cp[1] + cp[2] * cp[2],
        )
    denom = 1.0 / s
    v, w = vb * denom, vc * denom
    dx, dy, dz = ap[0] - ab[0] * v - ac[0] * w, ap[1] - ab[1] * v - ac[1] * w, ap[2] - ab[2] * v - ac[2] * w
    return dx * dx + dy * dy + dz * dz


def _seg_tri_intersect(p0, p1, a, b, c) -> bool:
    """Moller-Trumbore segment [p0, p1] vs triangle (a, b, c)."""
    dx, dy, dz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
    e1x, e1y, e1z = b[0] - a[0], b[1] - a[1], b[2] - a[2]
    e2x, e2y, e2z = c[0] - a[0], c[1] - a[1], c[2] - a[2]
    px, py, pz = dy * e2z - dz * e2y, dz * e2x - dx * e2z, dx * e2y - dy * e2x
    det = e1x * px + e1y * py + e1z * pz
    if abs(det) < 1e-10:
        return False
    inv_det = 1.0 / det
    tx, ty, tz = p0[0] - a[0], p0[1] - a[1], p0[2] - a[2]
    u = (tx * px + ty * py + tz * pz) * inv_det
    if u < -1e-4 or u > 1.0 + 1e-4:
        return False
    qx, qy, qz = ty * e1z - tz * e1y, tz * e1x - tx * e1z, tx * e1y - ty * e1x
    v = (dx * qx + dy * qy + dz * qz) * inv_det
    if v < -1e-4 or u + v > 1.0 + 1e-4:
        return False
    t = (e2x * qx + e2y * qy + e2z * qz) * inv_det
    return -1e-4 <= t <= 1.0 + 1e-4


def _aabb_gap(a1, a2, b1, b2) -> float:
    dx = max(0.0, b1[0] - a2[0], a1[0] - b2[0])
    dy = max(0.0, b1[1] - a2[1], a1[1] - b2[1])
    dz = max(0.0, b1[2] - a2[2], a1[2] - b2[2])
    return math.sqrt(dx * dx + dy * dy + dz * dz)


def find_floating_clusters(verts, tris, thresh: float = 0.015):
    qmap: dict[tuple[int, int, int], int] = {}
    vid: list[int] = []
    qverts: list[tuple[float, float, float]] = []
    for x, y, z in verts:
        k = (round(x * 1000), round(y * 1000), round(z * 1000))
        if k not in qmap:
            qmap[k] = len(qverts)
            qverts.append((x, y, z))
        vid.append(qmap[k])

    adj: dict[int, set[int]] = defaultdict(set)
    for a, b, c in tris:
        qa, qb, qc = vid[a], vid[b], vid[c]
        adj[qa].add(qb)
        adj[qa].add(qc)
        adj[qb].add(qa)
        adj[qb].add(qc)
        adj[qc].add(qa)
        adj[qc].add(qb)

    seen = [-1] * len(qverts)
    comps: list[list[int]] = []
    for i in range(len(qverts)):
        if seen[i] != -1 or not adj[i]:
            continue
        cid = len(comps)
        comp = []
        q = deque([i])
        seen[i] = cid
        while q:
            u = q.popleft()
            comp.append(u)
            for w in adj[u]:
                if seen[w] == -1:
                    seen[w] = cid
                    q.append(w)
        comps.append(comp)

    if len(comps) <= 1:
        return []

    aabbs = []
    for comp in comps:
        xs = [qverts[u][0] for u in comp]
        ys = [qverts[u][1] for u in comp]
        zs = [qverts[u][2] for u in comp]
        aabbs.append(((min(xs), min(ys), min(zs)), (max(xs), max(ys), max(zs))))

    tris_by_c: list[list[tuple]] = [[] for _ in comps]
    for a, b, c in tris:
        qa, qb, qc = vid[a], vid[b], vid[c]
        cid = seen[qa]
        if cid >= 0:
            tris_by_c[cid].append((qverts[qa], qverts[qb], qverts[qc]))

    nc = len(comps)
    cadj: dict[int, set[int]] = defaultdict(set)
    t2 = thresh * thresh

    for i in range(nc):
        a1, a2 = aabbs[i]
        for j in range(i + 1, nc):
            b1, b2 = aabbs[j]
            if _aabb_gap(a1, a2, b1, b2) > thresh:
                continue
            touch = False
            small_v, big_t, sa1, sa2 = (
                (comps[i], tris_by_c[j], a1, a2)
                if len(comps[i]) <= len(comps[j])
                else (comps[j], tris_by_c[i], b1, b2)
            )
            small_t = tris_by_c[i] if len(comps[i]) <= len(comps[j]) else tris_by_c[j]
            filt_t = [
                t
                for t in big_t
                if not (
                    max(t[0][0], t[1][0], t[2][0]) < sa1[0] - thresh
                    or min(t[0][0], t[1][0], t[2][0]) > sa2[0] + thresh
                    or max(t[0][1], t[1][1], t[2][1]) < sa1[1] - thresh
                    or min(t[0][1], t[1][1], t[2][1]) > sa2[1] + thresh
                    or max(t[0][2], t[1][2], t[2][2]) < sa1[2] - thresh
                    or min(t[0][2], t[1][2], t[2][2]) > sa2[2] + thresh
                )
            ]
            # 1) Small vertices near large triangles
            for u in small_v:
                p = qverts[u]
                for ta, tb, tc in filt_t:
                    if _pt_tri_d2(p, ta, tb, tc) <= t2:
                        touch = True
                        break
                if touch:
                    break
            # 2) Large vertices inside small AABB near small triangles
            if not touch:
                big_v = comps[j] if len(comps[i]) <= len(comps[j]) else comps[i]
                for u in big_v:
                    p = qverts[u]
                    if (
                        p[0] < sa1[0] - thresh
                        or p[0] > sa2[0] + thresh
                        or p[1] < sa1[1] - thresh
                        or p[1] > sa2[1] + thresh
                        or p[2] < sa1[2] - thresh
                        or p[2] > sa2[2] + thresh
                    ):
                        continue
                    for ta, tb, tc in small_t:
                        if _pt_tri_d2(p, ta, tb, tc) <= t2:
                            touch = True
                            break
                    if touch:
                        break
            # 3) Edge-triangle piercing intersections (handles thin penetrating fins/plates/petals)
            if not touch and filt_t:
                for ea, eb, ec in small_t:
                    for p0, p1 in ((ea, eb), (eb, ec), (ec, ea)):
                        for ta, tb, tc in filt_t:
                            if _seg_tri_intersect(p0, p1, ta, tb, tc):
                                touch = True
                                break
                        if touch:
                            break
                    if touch:
                        break
            if touch:
                cadj[i].add(j)
                cadj[j].add(i)

    cseen = [False] * nc
    clusters = []
    for i in range(nc):
        if cseen[i]:
            continue
        cl = []
        q = deque([i])
        cseen[i] = True
        while q:
            u = q.popleft()
            cl.append(u)
            for w in cadj[u]:
                if not cseen[w]:
                    cseen[w] = True
                    q.append(w)
        pts = [qverts[u] for c in cl for u in comps[c]]
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        cz = sum(p[2] for p in pts) / len(pts)
        clusters.append((len(pts), (round(cx, 3), round(cy, 3), round(cz, 3))))
    clusters.sort(reverse=True)
    return clusters[1:]  # secondary floating clusters beyond the main body


def check_bilateral_front_parity(verts, cols, tris) -> str | None:
    """Catch mirror-winding flips or missing lateral wing/limb detail on symmetric species."""
    l_area = r_area = 0.0
    l_rgb = [0.0, 0.0, 0.0]
    r_rgb = [0.0, 0.0, 0.0]
    for a, b, c in tris:
        a0, a1, a2 = verts[a], verts[b], verts[c]
        cx = (a0[0] + a1[0] + a2[0]) / 3.0
        cz = (a0[2] + a1[2] + a2[2]) / 3.0
        if abs(cx) < 0.22 or cz < -0.05:
            continue
        ux, uy, uz = a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]
        vx, vy, vz = a2[0] - a0[0], a2[1] - a0[1], a2[2] - a0[2]
        nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
        area = 0.5 * math.sqrt(nx * nx + ny * ny + nz * nz)
        if area < 1e-8:
            continue
        nz_u = nz / (2.0 * area)
        if nz_u < 0.35:
            continue
        c0, c1, c2 = cols[a], cols[b], cols[c]
        mrgb = ((c0[0] + c1[0] + c2[0]) / 3.0, (c0[1] + c1[1] + c2[1]) / 3.0, (c0[2] + c1[2] + c2[2]) / 3.0)
        if cx > 0.22:
            l_area += area
            l_rgb[0] += mrgb[0] * area
            l_rgb[1] += mrgb[1] * area
            l_rgb[2] += mrgb[2] * area
        else:
            r_area += area
            r_rgb[0] += mrgb[0] * area
            r_rgb[1] += mrgb[1] * area
            r_rgb[2] += mrgb[2] * area

    max_a = max(l_area, r_area)
    min_a = min(l_area, r_area)
    if max_a < 0.08:
        return None
    if min_a / max_a < 0.68:
        return f"lateral front area asymmetry: L={l_area:.3f}, R={r_area:.3f}"
    lr = [v / l_area for v in l_rgb]
    rr = [v / r_area for v in r_rgb]
    color_diff = max(abs(lr[k] - rr[k]) for k in range(3))
    if color_diff > 0.24:
        return f"lateral front color asymmetry: L={[round(v,2) for v in lr]} vs R={[round(v,2) for v in rr]}"
    return None


REQUIRED_ANIMATIONS = ("Idle", "Walk", "Attack", "Hit")
GROUND_CLIP_MIN_Y = -0.025
SELF_CLIP_DEPTH_THRESH = 0.12
SELF_CLIP_MIN_VERTS = 8
_FX_BONE_PREFIXES = ("fx", "flame", "gas", "vine")
# Species whose shell/pod geometry intentionally encloses an inner head/twin pod at rest.
SELF_CLIP_EXEMPT: set[str] = {
    "shellderjoe.glb",
    "cloysterjoe.glb",
    "weezingjoe.glb",
}


def check_ground_clipping(verts) -> str | None:
    """Fail if rest-pose geometry dips below -0.025 m."""
    if not verts:
        return "empty mesh (0 vertices)"
    min_y = min(v[1] for v in verts)
    if min_y < GROUND_CLIP_MIN_Y:
        return f"ground clipping: min_y={min_y:.4f} < {GROUND_CLIP_MIN_Y}"
    return None


def check_animation_and_skeleton(gltf: dict, blob: bytes) -> str | None:
    """Verify at least 1 skin+joints and all 4 actuated animation clips."""
    skins = gltf.get("skins", [])
    if not skins or not skins[0].get("joints"):
        return "missing skin or skeleton joints"
    joints = set(skins[0]["joints"])

    anims = {a.get("name"): a for a in gltf.get("animations", [])}
    missing = [name for name in REQUIRED_ANIMATIONS if name not in anims]
    if missing:
        return f"missing animation clips: {missing}"

    for name in REQUIRED_ANIMATIONS:
        anim = anims[name]
        chans = anim.get("channels", [])
        samps = anim.get("samplers", [])
        if not chans or not samps:
            return f"animation '{name}' has empty channels or samplers"
        moving_joint_chans = 0
        for ch in chans:
            si = ch.get("sampler")
            if si is None or si >= len(samps):
                return f"animation '{name}' has invalid sampler index"
            samp = samps[si]
            inp = read_accessor(gltf, blob, samp["input"])
            out = read_accessor(gltf, blob, samp["output"])
            if len(inp) < 2 or len(out) < 2:
                return f"animation '{name}' has single-keyframe or empty sampler"
            if ch.get("target", {}).get("node") in joints:
                first = out[0]
                if isinstance(first, (list, tuple)):
                    moved = any(max(abs(v[k] - first[k]) for k in range(len(first))) > 1e-4 for v in out[1:])
                else:
                    moved = any(abs(v - first) > 1e-4 for v in out[1:])
                if moved:
                    moving_joint_chans += 1
        if moving_joint_chans == 0:
            return f"animation '{name}' has 0 moving joint channels"
    return None


def _is_inside_tri_mesh(p: tuple[float, float, float], tri_records: list) -> bool:
    """3-axis ray-cast parity test against a bone's triangle list."""
    px, py, pz = p
    hx = hy = hz = 0
    for a, b, c, tmin, tmax in tri_records:
        if tmax[0] > px and tmin[1] <= py <= tmax[1] and tmin[2] <= pz <= tmax[2]:
            e1x, e1y, e1z = b[0] - a[0], b[1] - a[1], b[2] - a[2]
            e2x, e2y, e2z = c[0] - a[0], c[1] - a[1], c[2] - a[2]
            det = e1y * (-e2z) + e1z * e2y
            if abs(det) >= 1e-10:
                inv_det = 1.0 / det
                tx, ty, tz = px - a[0], py - a[1], pz - a[2]
                u = (ty * (-e2z) + tz * e2y) * inv_det
                if 0.0 <= u <= 1.0:
                    qx = ty * e1z - tz * e1y
                    v = qx * inv_det
                    if 0.0 <= v and u + v <= 1.0:
                        qy, qz = tz * e1x - tx * e1z, tx * e1y - ty * e1x
                        if (e2x * qx + e2y * qy + e2z * qz) * inv_det > 1e-6:
                            hx ^= 1
        if tmax[1] > py and tmin[0] <= px <= tmax[0] and tmin[2] <= pz <= tmax[2]:
            e1x, e1y, e1z = b[0] - a[0], b[1] - a[1], b[2] - a[2]
            e2x, e2y, e2z = c[0] - a[0], c[1] - a[1], c[2] - a[2]
            det = e1x * e2z - e1z * e2x
            if abs(det) >= 1e-10:
                inv_det = 1.0 / det
                tx, ty, tz = px - a[0], py - a[1], pz - a[2]
                u = (tx * e2z - tz * e2x) * inv_det
                if 0.0 <= u <= 1.0:
                    qy = tz * e1x - tx * e1z
                    v = qy * inv_det
                    if 0.0 <= v and u + v <= 1.0:
                        qx, qz = ty * e1z - tz * e1y, tx * e1y - ty * e1x
                        if (e2x * qx + e2y * qy + e2z * qz) * inv_det > 1e-6:
                            hy ^= 1
        if tmax[2] > pz and tmin[0] <= px <= tmax[0] and tmin[1] <= py <= tmax[1]:
            e1x, e1y, e1z = b[0] - a[0], b[1] - a[1], b[2] - a[2]
            e2x, e2y, e2z = c[0] - a[0], c[1] - a[1], c[2] - a[2]
            det = e1x * (-e2y) + e1y * e2x
            if abs(det) >= 1e-10:
                inv_det = 1.0 / det
                tx, ty, tz = px - a[0], py - a[1], pz - a[2]
                u = (tx * (-e2y) + ty * e2x) * inv_det
                if 0.0 <= u <= 1.0:
                    qz = tx * e1y - ty * e1x
                    v = qz * inv_det
                    if 0.0 <= v and u + v <= 1.0:
                        qx, qy = ty * e1z - tz * e1y, tz * e1x - tx * e1z
                        if (e2x * qx + e2y * qy + e2z * qz) * inv_det > 1e-6:
                            hz ^= 1
    return (hx + hy + hz) >= 2


def _min_dist_to_tri_records(p: tuple[float, float, float], tri_records: list) -> float:
    px, py, pz = p
    best_d2 = float("inf")
    for a, b, c, tmin, tmax in tri_records:
        dx = 0.0 if tmin[0] <= px <= tmax[0] else (tmin[0] - px if px < tmin[0] else px - tmax[0])
        dy = 0.0 if tmin[1] <= py <= tmax[1] else (tmin[1] - py if py < tmin[1] else py - tmax[1])
        dz = 0.0 if tmin[2] <= pz <= tmax[2] else (tmin[2] - pz if pz < tmin[2] else pz - tmax[2])
        if dx * dx + dy * dy + dz * dz >= best_d2:
            continue
        d2 = _pt_tri_d2(p, a, b, c)
        if d2 < best_d2:
            best_d2 = d2
    return math.sqrt(best_d2)


def check_severe_self_clipping(gltf: dict, blob: bytes) -> str | None:
    """Detect egregious interpenetration (> 0.12 m) between non-adjacent bone groups."""
    skins = gltf.get("skins", [])
    if not skins or not skins[0].get("joints"):
        return None
    joints = skins[0]["joints"]
    j_idx = {ni: idx for idx, ni in enumerate(joints)}
    nodes = gltf.get("nodes", [])
    jnames = [nodes[ni].get("name", f"j{i}") for i, ni in enumerate(joints)]

    adj: dict[int, set[int]] = defaultdict(set)
    for idx, ni in enumerate(joints):
        for ch in nodes[ni].get("children", []):
            if ch in j_idx:
                cidx = j_idx[ch]
                adj[idx].add(cidx)
                adj[cidx].add(idx)

    # Treat Root's direct children as anatomically adjacent to Body so hip/shoulder/neck sockets aren't flagged.
    body_idx = next((i for i, nm in enumerate(jnames) if nm.lower() in ("body", "torso", "core")), None)
    root_idx = next((i for i, nm in enumerate(jnames) if nm.lower() == "root"), None)
    if body_idx is not None and root_idx is not None:
        for ch in list(adj[root_idx]):
            if ch != body_idx:
                adj[body_idx].add(ch)
                adj[ch].add(body_idx)

    n = len(joints)
    dist = [[99] * n for _ in range(n)]
    for s in range(n):
        dist[s][s] = 0
        q = deque([s])
        while q:
            u = q.popleft()
            for w in adj[u]:
                if dist[s][w] > dist[s][u] + 1:
                    dist[s][w] = dist[s][u] + 1
                    q.append(w)

    j_verts: list[set[tuple[float, float, float]]] = [set() for _ in range(n)]
    j_tris: list[list] = [[] for _ in range(n)]
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs or "JOINTS_0" not in attrs or "WEIGHTS_0" not in attrs:
                continue
            pos = read_accessor(gltf, blob, attrs["POSITION"])
            jnts = read_accessor(gltf, blob, attrs["JOINTS_0"])
            wgts = read_accessor(gltf, blob, attrs["WEIGHTS_0"])
            idx = read_accessor(gltf, blob, prim["indices"]) if "indices" in prim else list(range(len(pos)))

            dom = []
            for vi in range(len(pos)):
                w = wgts[vi]
                j = jnts[vi]
                best_k = 0
                if w[1] > w[best_k]: best_k = 1
                if w[2] > w[best_k]: best_k = 2
                if w[3] > w[best_k]: best_k = 3
                dj = j[best_k] if w[best_k] >= 0.5 else -1
                dom.append(dj)
                if dj >= 0:
                    pt = pos[vi]
                    j_verts[dj].add((round(pt[0], 4), round(pt[1], 4), round(pt[2], 4)))

            for t in range(0, len(idx), 3):
                a_i, b_i, c_i = idx[t], idx[t + 1], idx[t + 2]
                da, db, dc = dom[a_i], dom[b_i], dom[c_i]
                if da >= 0 and da == db == dc:
                    pa, pb, pc = pos[a_i], pos[b_i], pos[c_i]
                    tmin = (min(pa[0], pb[0], pc[0]), min(pa[1], pb[1], pc[1]), min(pa[2], pb[2], pc[2]))
                    tmax = (max(pa[0], pb[0], pc[0]), max(pa[1], pb[1], pc[1]), max(pa[2], pb[2], pc[2]))
                    j_tris[da].append((pa, pb, pc, tmin, tmax))

    aabbs = []
    for j in range(n):
        vs = j_verts[j]
        if not vs:
            aabbs.append(None)
        else:
            xs = [v[0] for v in vs]
            ys = [v[1] for v in vs]
            zs = [v[2] for v in vs]
            aabbs.append(((min(xs), min(ys), min(zs)), (max(xs), max(ys), max(zs))))

    is_fx = [jnames[j].lower().startswith(_FX_BONE_PREFIXES) for j in range(n)]
    for a in range(n):
        if is_fx[a] or not j_verts[a] or aabbs[a] is None:
            continue
        a1, a2 = aabbs[a]
        for b in range(n):
            if a == b or is_fx[b] or dist[a][b] < 2 or not j_tris[b] or aabbs[b] is None:
                continue
            b1, b2 = aabbs[b]
            if (
                a2[0] < b1[0] or a1[0] > b2[0]
                or a2[1] < b1[1] or a1[1] > b2[1]
                or a2[2] < b1[2] or a1[2] > b2[2]
            ):
                continue
            deep_verts = 0
            max_depth = 0.0
            for v in j_verts[a]:
                if (
                    v[0] <= b1[0] or v[0] >= b2[0]
                    or v[1] <= b1[1] or v[1] >= b2[1]
                    or v[2] <= b1[2] or v[2] >= b2[2]
                ):
                    continue
                if _is_inside_tri_mesh(v, j_tris[b]):
                    d = _min_dist_to_tri_records(v, j_tris[b])
                    if d > SELF_CLIP_DEPTH_THRESH:
                        deep_verts += 1
                        if d > max_depth:
                            max_depth = d
            if deep_verts >= SELF_CLIP_MIN_VERTS:
                return f"severe self-clipping: {jnames[a]} inside {jnames[b]} ({deep_verts} verts > {SELF_CLIP_DEPTH_THRESH}m, max={max_depth:.3f}m)"
    return None


def main() -> int:
    paths = sys.argv[1:] or sorted(glob.glob(os.path.join("public", "models", "creatures", "*.glb")))
    preload_glbs(paths)
    failures = []
    for path in paths:
        fname = os.path.basename(path)
        try:
            gltf, blob, verts, cols, tris = _read_glb_mesh(path)
        except Exception as exc:
            failures.append((fname, [f"read error: {exc}"]))
            continue
        reasons = []
        floating = find_floating_clusters(verts, tris, thresh=0.022)
        allowed = INTENTIONAL_FLOATING_CLUSTERS.get(fname, 0)
        if len(floating) > allowed:
            reasons.append(f"unexpected floating parts ({len(floating)} > {allowed}): {floating}")
        if fname not in ASYMMETRIC_LATERAL_EXEMPT:
            asym = check_bilateral_front_parity(verts, cols, tris)
            if asym:
                reasons.append(asym)
        ground_err = check_ground_clipping(verts)
        if ground_err:
            reasons.append(ground_err)
        anim_err = check_animation_and_skeleton(gltf, blob)
        if anim_err:
            reasons.append(anim_err)
        if fname not in SELF_CLIP_EXEMPT:
            clip_err = check_severe_self_clipping(gltf, blob)
            if clip_err:
                reasons.append(clip_err)
        if reasons:
            failures.append((fname, reasons))

    if failures:
        print(f"FAIL: {len(failures)}/{len(paths)} GLB files failed integrity checks:")
        for fname, reasons in failures:
            print(f"  {fname}: {'; '.join(reasons)}")
        return 1

    print(f"OK: {len(paths)}/{len(paths)} GLB files passed all integrity checks (floating, symmetry, grounding, animation, self-clipping).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
