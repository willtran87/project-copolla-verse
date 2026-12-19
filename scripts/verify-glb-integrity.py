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
import struct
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

# Documented species with intentional chiral, coiled, mottled, or spotted front-torso coloring.
# Strictly excludes any solid/tapered belly-panel species so off-by-one loft indexing fails CI.
ASYMMETRIC_TORSO_COLOR_EXEMPT: set[str] = {
    "arbokjoe.glb",        # coiled S-curve snake tail base at lower front
    "bouldajoe.glb",       # procedural rock mottling `(k + i) % 3` across boulder torso
    "bulbajoe.glb",        # asymmetric organic flank/forehead skin spots
    "electabuzzjoe.glb",   # iconic asymmetric Gen-1 lightning-bolt chest emblem
    "florajoe.glb",        # asymmetric organic flank skin warts/spots
    "kadabrajoe.glb",      # held single spoon crossing front torso
    "magikarpjoe.glb",     # tilted fins / asymmetric lateral scales
    "nidoranjoe.glb",      # asymmetric organic flank spots
    "onixjoe.glb",         # coiled serpentine boulder body
    "parasectjoe.glb",     # asymmetric yellow mushroom-cap spots overhanging front
    "poliwagjoe.glb",      # chiral belly swirl spiral
    "poliwhirljoe.glb",    # chiral belly swirl spiral
    "poliwrathjoe.glb",    # chiral belly swirl spiral
    "ponytajoe.glb",       # flowing flame mane curling across chest
    "sandshrewjoe.glb",    # staggered brick armor checkerboard `(k + i) % 2`
    "tangelajoe.glb",      # tangled asymmetric vine coils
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
SELF_CLIP_DEPTH_THRESH = 0.075
SELF_CLIP_MIN_VERTS = 8

# Legitimate multi-head / separate-canopy species with flush face on Body plus Head bone geometry.
BALLOON_HEAD_BONE_SPLIT_EXEMPT: set[str] = {
    "kangaskhanjoe.glb",
    "weezingjoe.glb",
    "oddishjoe.glb",
    "gloomjoe.glb",
    "vileplumejoe.glb",
}
_FX_BONE_PREFIXES = ("fx", "flame", "gas", "vine")
# Species whose shell/pod geometry intentionally encloses an inner head/twin pod at rest.
SELF_CLIP_EXEMPT: set[str] = {
    "shellderjoe.glb",
    "cloysterjoe.glb",
    "weezingjoe.glb",
}

# Species with intentionally floating FX (Gas/Orb) or tail-tip-anchored Flame plumes.
DISTAL_LIMB_CLIP_EXEMPT: set[str] = {
    "dugtriojoe.glb",  # Arm.L/R are side mole heads rising from the shared dirt mound
}

FX_ATTACHMENT_EXEMPT: set[str] = {
    "gastlyjoe.glb",
    "koffingjoe.glb",
    "weezingjoe.glb",
    "omnijoe.glb",
    "moltresjoe.glb",
}
_FX_SKIP_PREFIXES = ("gas", "orbcore", "orbring", "flame")
FX_TOUCH_DIST = 0.035
FX_MAX_ROT_DEG = 5.0
FX_MAX_PIVOT_DIST = 0.14


def _quat_mul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return (
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    )


def _quat_rot(q, v):
    qx, qy, qz, qw = q
    vx, vy, vz = v
    tx = 2.0 * (qy * vz - qz * vy)
    ty = 2.0 * (qz * vx - qx * vz)
    tz = 2.0 * (qx * vy - qy * vx)
    return (
        vx + qw * tx + qy * tz - qz * ty,
        vy + qw * ty + qz * tx - qx * tz,
        vz + qw * tz + qx * ty - qy * tx,
    )


def _node_world_positions(gltf: dict) -> dict[int, tuple[float, float, float]]:
    nodes = gltf.get("nodes", [])
    parents: dict[int, int] = {}
    for i, nd in enumerate(nodes):
        for ch in nd.get("children", []):
            parents[ch] = i
    cache: dict[int, tuple] = {}

    def _get_trs(i: int):
        if i in cache:
            return cache[i]
        nd = nodes[i]
        t = tuple(nd.get("translation", (0.0, 0.0, 0.0)))
        r = tuple(nd.get("rotation", (0.0, 0.0, 0.0, 1.0)))
        s = tuple(nd.get("scale", (1.0, 1.0, 1.0)))
        if i in parents:
            pt, pr, ps = _get_trs(parents[i])
            st = (t[0] * ps[0], t[1] * ps[1], t[2] * ps[2])
            rt = _quat_rot(pr, st)
            res = ((pt[0] + rt[0], pt[1] + rt[1], pt[2] + rt[2]), _quat_mul(pr, r), (ps[0] * s[0], ps[1] * s[1], ps[2] * s[2]))
        else:
            res = (t, r, s)
        cache[i] = res
        return res

    return {i: _get_trs(i)[0] for i in range(len(nodes))}


def check_animated_fx_attachment(gltf: dict, blob: bytes, fname: str = "") -> str | None:
    """Fail if an animated Fx* bone rotates > 5 deg around a pivot > 0.14m from attached body vertices."""
    if fname in FX_ATTACHMENT_EXEMPT:
        return None
    skins = gltf.get("skins", [])
    if not skins or not skins[0].get("joints"):
        return None
    joints = skins[0]["joints"]
    nodes = gltf.get("nodes", [])
    jnames = [nodes[ni].get("name", f"j{i}") for i, ni in enumerate(joints)]

    fx_joints: dict[int, int] = {}
    for ji, nm in enumerate(jnames):
        low = nm.lower()
        if low.startswith(_FX_SKIP_PREFIXES):
            continue
        if low.startswith("fx"):
            fx_joints[ji] = joints[ji]
    if not fx_joints:
        return None

    # Compute max rotation angle (deg) from rest pose for each Fx* joint across all clips.
    fx_max_deg: dict[int, float] = {ji: 0.0 for ji in fx_joints}
    ni_to_ji = {ni: ji for ji, ni in fx_joints.items()}
    for anim in gltf.get("animations", []):
        samps = anim.get("samplers", [])
        for ch in anim.get("channels", []):
            tgt = ch.get("target", {})
            ni = tgt.get("node")
            if ni not in ni_to_ji or tgt.get("path") != "rotation":
                continue
            ji = ni_to_ji[ni]
            q0 = tuple(nodes[ni].get("rotation", (0.0, 0.0, 0.0, 1.0)))
            out = read_accessor(gltf, blob, samps[ch["sampler"]]["output"])
            for q in out:
                dot = min(1.0, abs(q[0] * q0[0] + q[1] * q0[1] + q[2] * q0[2] + q[3] * q0[3]))
                deg = math.degrees(2.0 * math.acos(dot))
                if deg > fx_max_deg[ji]:
                    fx_max_deg[ji] = deg

    active_fx = {ji for ji, deg in fx_max_deg.items() if deg > FX_MAX_ROT_DEG}
    if not active_fx:
        return None

    # Spatial hash of non-FX body vertices for fast rest-pose proximity queries.
    cell = FX_TOUCH_DIST
    t2 = FX_TOUCH_DIST * FX_TOUCH_DIST
    non_fx_grid: dict[tuple[int, int, int], list[tuple[float, float, float]]] = defaultdict(list)
    fx_verts: dict[int, list[tuple[float, float, float]]] = {ji: [] for ji in active_fx}

    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs or "JOINTS_0" not in attrs or "WEIGHTS_0" not in attrs:
                continue
            pos = read_accessor(gltf, blob, attrs["POSITION"])
            jnts = read_accessor(gltf, blob, attrs["JOINTS_0"])
            wgts = read_accessor(gltf, blob, attrs["WEIGHTS_0"])
            for vi in range(len(pos)):
                w, j, p = wgts[vi], jnts[vi], pos[vi]
                assigned_fx = False
                for k in range(4):
                    if j[k] in active_fx and w[k] >= 0.25:
                        fx_verts[j[k]].append(p)
                        assigned_fx = True
                if not assigned_fx:
                    best_k = max(range(4), key=lambda k: w[k])
                    dj = j[best_k] if w[best_k] >= 0.25 else -1
                    if dj >= 0 and not jnames[dj].lower().startswith(("fx", "gas", "orb", "flame")):
                        key = (int(math.floor(p[0] / cell)), int(math.floor(p[1] / cell)), int(math.floor(p[2] / cell)))
                        non_fx_grid[key].append(p)

    wps = _node_world_positions(gltf)
    for ji in sorted(active_fx):
        head = wps[joints[ji]]
        max_pivot_dist = 0.0
        touch_count = 0
        for p in fx_verts[ji]:
            cx = int(math.floor(p[0] / cell))
            cy = int(math.floor(p[1] / cell))
            cz = int(math.floor(p[2] / cell))
            near = False
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    for dz in (-1, 0, 1):
                        for q in non_fx_grid.get((cx + dx, cy + dy, cz + dz), ()):
                            if (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 <= t2:
                                near = True
                                break
                        if near:
                            break
                    if near:
                        break
                if near:
                    break
            if near:
                touch_count += 1
                dh = math.sqrt((p[0] - head[0]) ** 2 + (p[1] - head[1]) ** 2 + (p[2] - head[2]) ** 2)
                if dh > max_pivot_dist:
                    max_pivot_dist = dh
        if touch_count > 0 and max_pivot_dist > FX_MAX_PIVOT_DIST:
            return (
                f"detached animated FX rig: {jnames[ji]} rotates {fx_max_deg[ji]:.1f} deg "
                f"around pivot {max_pivot_dist:.3f}m from {touch_count} attached vertices"
            )
    return None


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


def check_balloon_head_bone_split(gltf: dict, blob: bytes, fname: str = "") -> str | None:
    """Catch single-body flush-face-on-Body creatures with unexempted Head bone geometry."""
    if fname in BALLOON_HEAD_BONE_SPLIT_EXEMPT:
        return None
    skins = gltf.get("skins", [])
    if not skins or not skins[0].get("joints"):
        return None
    nodes = gltf.get("nodes", [])
    jnames = [nodes[j].get("name", f"j{i}") for i, j in enumerate(skins[0]["joints"])]
    face_mats = {
        mi
        for mi, mat in enumerate(gltf.get("materials", []))
        if "baseColorTexture" in mat.get("pbrMetallicRoughness", {})
    }

    face_on_body = False
    head_geom_verts = 0
    for node in nodes:
        if "mesh" not in node:
            continue
        for prim in gltf["meshes"][node["mesh"]].get("primitives", []):
            attrs = prim.get("attributes", {})
            if "JOINTS_0" not in attrs or "WEIGHTS_0" not in attrs:
                continue
            jnts = read_accessor(gltf, blob, attrs["JOINTS_0"])
            wgts = read_accessor(gltf, blob, attrs["WEIGHTS_0"])
            is_face = prim.get("material") in face_mats
            uv = read_accessor(gltf, blob, attrs["TEXCOORD_0"]) if (is_face and "TEXCOORD_0" in attrs) else None
            for vi, (js, ws) in enumerate(zip(jnts, wgts)):
                best_k = 0
                if ws[1] > ws[best_k]: best_k = 1
                if ws[2] > ws[best_k]: best_k = 2
                if ws[3] > ws[best_k]: best_k = 3
                bname = jnames[js[best_k]].lower()
                if is_face:
                    if uv is not None and uv[vi][0] < 0.08 and uv[vi][1] > 0.92:
                        continue
                    if bname == "body":
                        face_on_body = True
                elif bname == "head":
                    head_geom_verts += 1

    if face_on_body and head_geom_verts > 0:
        return f"balloon head-bone split: flush face on Body with {head_geom_verts} unexempted Head bone verts"
    return None


def check_severe_self_clipping(gltf: dict, blob: bytes) -> str | None:
    """Detect egregious interpenetration (> 0.075 m) between non-adjacent bone groups."""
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


def check_distal_limb_body_clipping(gltf: dict, blob: bytes, fname: str = "") -> str | None:
    """Catch distal limb segments (arm/leg/wing/tail) deeply clipping inside the torso/body mesh."""
    if fname in DISTAL_LIMB_CLIP_EXEMPT:
        return None
    skins = gltf.get("skins", [])
    if not skins or not skins[0].get("joints"):
        return None
    joints = skins[0]["joints"]
    nodes = gltf.get("nodes", [])
    jnames = [nodes[ni].get("name", f"j{i}") for i, ni in enumerate(joints)]

    limb_kws = ("arm", "leg", "wing", "tail")
    body_kws = ("root", "torso", "body", "spine", "chest", "head", "pelvis", "abdomen", "core")

    limb_bones: set[int] = set()
    body_bones: set[int] = set()
    for ji, nm in enumerate(jnames):
        low = nm.lower()
        if low.startswith(_FX_BONE_PREFIXES):
            continue
        if any(k in low for k in limb_kws):
            limb_bones.add(ji)
        elif any(k in low for k in body_kws):
            body_bones.add(ji)

    if not limb_bones or not body_bones:
        return None

    node_pos = _node_world_positions(gltf)
    body_tris: list = []
    limb_verts: dict[int, set[tuple[float, float, float]]] = defaultdict(set)

    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs or "JOINTS_0" not in attrs or "WEIGHTS_0" not in attrs:
                continue
            pos = read_accessor(gltf, blob, attrs["POSITION"])
            jnts = read_accessor(gltf, blob, attrs["JOINTS_0"])
            wgts = read_accessor(gltf, blob, attrs["WEIGHTS_0"])
            idx = read_accessor(gltf, blob, prim["indices"]) if "indices" in prim else list(range(len(pos)))

            is_body_vert = [False] * len(pos)
            for vi in range(len(pos)):
                js = jnts[vi]
                ws = wgts[vi]
                body_w = 0.0
                max_limb_w = 0.0
                for k in range(4):
                    ji = js[k]
                    w = ws[k]
                    if ji in body_bones:
                        body_w += w
                    if ji in limb_bones and w > max_limb_w:
                        max_limb_w = w
                    if ji in limb_bones and w > 0.50:
                        pt = pos[vi]
                        limb_verts[ji].add((round(pt[0], 4), round(pt[1], 4), round(pt[2], 4)))
                if body_w > 0.50 and max_limb_w <= 0.35:
                    is_body_vert[vi] = True

            for t in range(0, len(idx), 3):
                a_i, b_i, c_i = idx[t], idx[t + 1], idx[t + 2]
                if is_body_vert[a_i] and is_body_vert[b_i] and is_body_vert[c_i]:
                    pa, pb, pc = pos[a_i], pos[b_i], pos[c_i]
                    tmin = (min(pa[0], pb[0], pc[0]), min(pa[1], pb[1], pc[1]), min(pa[2], pb[2], pc[2]))
                    tmax = (max(pa[0], pb[0], pc[0]), max(pa[1], pb[1], pc[1]), max(pa[2], pb[2], pc[2]))
                    body_tris.append((pa, pb, pc, tmin, tmax))

    if not body_tris:
        return None

    b1 = (min(t[3][0] for t in body_tris), min(t[3][1] for t in body_tris), min(t[3][2] for t in body_tris))
    b2 = (max(t[4][0] for t in body_tris), max(t[4][1] for t in body_tris), max(t[4][2] for t in body_tris))

    for ji in sorted(limb_bones):
        vs = limb_verts.get(ji)
        if not vs or len(vs) < 4:
            continue
        origin = node_pos.get(joints[ji], (0.0, 0.0, 0.0))
        far_pt = None
        limb_reach = 0.0
        for p in vs:
            dx, dy, dz = p[0] - origin[0], p[1] - origin[1], p[2] - origin[2]
            d = math.sqrt(dx * dx + dy * dy + dz * dz)
            if d > limb_reach:
                limb_reach = d
                far_pt = p
        if limb_reach < 0.08 or far_pt is None:
            continue
        ux = (far_pt[0] - origin[0]) / limb_reach
        uy = (far_pt[1] - origin[1]) / limb_reach
        uz = (far_pt[2] - origin[2]) / limb_reach

        deep_verts = 0
        max_depth = 0.0
        for p in vs:
            proj = (p[0] - origin[0]) * ux + (p[1] - origin[1]) * uy + (p[2] - origin[2]) * uz
            if proj <= 0.45 * limb_reach:
                continue
            if p[0] <= b1[0] or p[0] >= b2[0] or p[1] <= b1[1] or p[1] >= b2[1] or p[2] <= b1[2] or p[2] >= b2[2]:
                continue
            if _is_inside_tri_mesh(p, body_tris):
                d = _min_dist_to_tri_records(p, body_tris)
                if d > 0.025:
                    deep_verts += 1
                    if d > max_depth:
                        max_depth = d
        if deep_verts >= 3:
            return f"distal limb-body clipping: {jnames[ji]} inside body ({deep_verts} verts > 0.025m, max={max_depth:.3f}m)"
    return None


def check_front_torso_color_symmetry(gltf: dict, blob: bytes) -> str | None:
    """Detect off-by-one belly/chest color shifts on untextured front-torso triangles.

    Compensates for core.py's directional baked vertex lighting (LIGHT_bl = (-0.42, -0.58, 0.70)
    -> LIGHT_gltf = (-0.42, 0.70, 0.58), shade_min = 0.72) and skips textured face primitives.
    """
    lx, ly, lz = -0.42, 0.70, 0.58
    ll = math.sqrt(lx * lx + ly * ly + lz * lz)
    lx, ly, lz = lx / ll, ly / ll, lz / ll

    def from_lin(c: float) -> float:
        c = max(0.0, min(1.0, c))
        return 12.92 * c if c <= 0.0031308 else 1.055 * (c ** (1.0 / 2.4)) - 0.055

    mats = gltf.get("materials", [])
    verts: list[tuple[float, float, float]] = []
    cols: list[tuple[float, float, float, float]] = []
    tris: list[tuple[int, int, int]] = []
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            mi = prim.get("material")
            if mi is not None and mi < len(mats):
                pbr = mats[mi].get("pbrMetallicRoughness", {})
                if "baseColorTexture" in pbr:
                    continue
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs or "COLOR_0" not in attrs:
                continue
            ps = read_accessor(gltf, blob, attrs["POSITION"])
            cs = read_accessor(gltf, blob, attrs["COLOR_0"])
            ix = read_accessor(gltf, blob, prim["indices"]) if "indices" in prim else list(range(len(ps)))
            base = len(verts)
            verts.extend(ps)
            cols.extend(cs)
            for t in range(0, len(ix), 3):
                tris.append((base + ix[t], base + ix[t + 1], base + ix[t + 2]))
    if not verts or not tris:
        return None

    ys = [v[1] for v in verts]
    ymin, ymax = min(ys), max(ys)
    h = max(ymax - ymin, 0.1)
    pos_tris = []
    neg_tris = []
    for a, b, c in tris:
        va, vb, vc = verts[a], verts[b], verts[c]
        cx = (va[0] + vb[0] + vc[0]) / 3.0
        cy = (va[1] + vb[1] + vc[1]) / 3.0
        cz = (va[2] + vb[2] + vc[2]) / 3.0
        ux, uy, uz = vb[0] - va[0], vb[1] - va[1], vb[2] - va[2]
        vx, vy, vz = vc[0] - va[0], vc[1] - va[1], vc[2] - va[2]
        nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
        nl = math.sqrt(nx * nx + ny * ny + nz * nz)
        if nl < 1e-8:
            continue
        nx, ny, nz = nx / nl, ny / nl, nz / nl
        yn = (cy - ymin) / h
        if nz < 0.35 or cz < 0.0 or not (0.14 <= yn <= 0.72) or abs(cx) < 0.015 or abs(cx) > 0.32 * h:
            continue
        ca, cb, cc = cols[a], cols[b], cols[c]
        k = 0.72 + 0.28 * max(0.0, nx * lx + ny * ly + nz * lz)
        ar = min(1.0, from_lin((ca[0] + cb[0] + cc[0]) / 3.0) / k)
        ag = min(1.0, from_lin((ca[1] + cb[1] + cc[1]) / 3.0) / k)
        ab = min(1.0, from_lin((ca[2] + cb[2] + cc[2]) / 3.0) / k)
        (pos_tris if cx > 0 else neg_tris).append((cx, cy, cz, nx, ny, nz, 0.5 * nl, ar, ag, ab))
    if not pos_tris or not neg_tris:
        return None

    asym_area = 0.0
    tot_area = 0.0
    max_dc = 0.0
    d2_limit = (0.04 * h) ** 2
    for cx, cy, cz, nx, ny, nz, area, ar, ag, ab in pos_tris:
        best = None
        best_d2 = d2_limit
        for tx, ty, tz, tnx, tny, tnz, _, tar, tag, tab in neg_tris:
            d2 = (tx + cx) ** 2 + (ty - cy) ** 2 + (tz - cz) ** 2
            if d2 < best_d2:
                best_d2 = d2
                best = (tnx, tny, tnz, tar, tag, tab)
        if best is None or (-nx * best[0] + ny * best[1] + nz * best[2]) < 0.80:
            continue
        tot_area += area
        dc = math.sqrt((ar - best[3]) ** 2 + (ag - best[4]) ** 2 + (ab - best[5]) ** 2)
        if dc > 0.16:
            asym_area += area
            if dc > max_dc:
                max_dc = dc
    if tot_area > 0.0:
        frac = asym_area / tot_area
        if frac > 0.05 and asym_area > 0.002:
            return f"front-torso color asymmetry: {frac * 100:.1f}% area ({asym_area:.4f} m2, max_dc={max_dc:.3f})"
    return None


def _read_mat4_accessor(gltf: dict, blob: bytes, acc_idx: int) -> list[tuple[float, ...]]:
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    base = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    stride = bv.get("byteStride", 64)
    count = acc["count"]
    out: list[tuple[float, ...]] = []
    for i in range(count):
        m = struct.unpack_from("<16f", blob, base + i * stride)
        # glTF MAT4 is column-major -> store row-major 4x4
        out.append((
            m[0], m[4], m[8], m[12],
            m[1], m[5], m[9], m[13],
            m[2], m[6], m[10], m[14],
            m[3], m[7], m[11], m[15],
        ))
    return out


def _mat4_mul(a: tuple[float, ...], b: tuple[float, ...]) -> tuple[float, ...]:
    return (
        a[0]*b[0]+a[1]*b[4]+a[2]*b[8]+a[3]*b[12],   a[0]*b[1]+a[1]*b[5]+a[2]*b[9]+a[3]*b[13],   a[0]*b[2]+a[1]*b[6]+a[2]*b[10]+a[3]*b[14],   a[0]*b[3]+a[1]*b[7]+a[2]*b[11]+a[3]*b[15],
        a[4]*b[0]+a[5]*b[4]+a[6]*b[8]+a[7]*b[12],   a[4]*b[1]+a[5]*b[5]+a[6]*b[9]+a[7]*b[13],   a[4]*b[2]+a[5]*b[6]+a[6]*b[10]+a[7]*b[14],   a[4]*b[3]+a[5]*b[7]+a[6]*b[11]+a[7]*b[15],
        a[8]*b[0]+a[9]*b[4]+a[10]*b[8]+a[11]*b[12], a[8]*b[1]+a[9]*b[5]+a[10]*b[9]+a[11]*b[13], a[8]*b[2]+a[9]*b[6]+a[10]*b[10]+a[11]*b[14], a[8]*b[3]+a[9]*b[7]+a[10]*b[11]+a[11]*b[15],
        a[12]*b[0]+a[13]*b[4]+a[14]*b[8]+a[15]*b[12],a[12]*b[1]+a[13]*b[5]+a[14]*b[9]+a[15]*b[13],a[12]*b[2]+a[13]*b[6]+a[14]*b[10]+a[15]*b[14],a[12]*b[3]+a[13]*b[7]+a[14]*b[11]+a[15]*b[15],
    )


def _trs_to_mat4(t, q, s) -> tuple[float, ...]:
    x, y, z, w = q
    sx, sy, sz = s
    xx, yy, zz = x * x, y * y, z * z
    xy, xz, yz = x * y, x * z, y * z
    wx, wy, wz = w * x, w * y, w * z
    return (
        (1.0 - 2.0 * (yy + zz)) * sx, 2.0 * (xy - wz) * sy,         2.0 * (xz + wy) * sz,         t[0],
        2.0 * (xy + wz) * sx,         (1.0 - 2.0 * (xx + zz)) * sy, 2.0 * (yz - wx) * sz,         t[1],
        2.0 * (xz - wy) * sx,         2.0 * (yz + wx) * sy,         (1.0 - 2.0 * (xx + yy)) * sz, t[2],
        0.0,                          0.0,                          0.0,                          1.0,
    )


def _eval_channel(times: list[float], vals: list[tuple[float, ...]], t: float, is_quat: bool) -> tuple[float, ...]:
    if not times or not vals:
        return (0.0, 0.0, 0.0, 1.0) if is_quat else (0.0, 0.0, 0.0)
    if t <= times[0] or len(times) == 1:
        return vals[0]
    if t >= times[-1]:
        return vals[-1]
    lo, hi = 0, len(times) - 1
    while lo + 1 < hi:
        mid = (lo + hi) >> 1
        if times[mid] <= t:
            lo = mid
        else:
            hi = mid
    dt = times[hi] - times[lo]
    u = 0.0 if dt < 1e-9 else (t - times[lo]) / dt
    a, b = vals[lo], vals[hi]
    if is_quat:
        dot = a[0]*b[0] + a[1]*b[1] + a[2]*b[2] + a[3]*b[3]
        sb = -1.0 if dot < 0.0 else 1.0
        rx = a[0] + u * (sb * b[0] - a[0])
        ry = a[1] + u * (sb * b[1] - a[1])
        rz = a[2] + u * (sb * b[2] - a[2])
        rw = a[3] + u * (sb * b[3] - a[3])
        ln = math.sqrt(rx*rx + ry*ry + rz*rz + rw*rw)
        return (rx / ln, ry / ln, rz / ln, rw / ln) if ln > 1e-9 else (0.0, 0.0, 0.0, 1.0)
    return (a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1]), a[2] + u * (b[2] - a[2]))


_CONN_FX_SKIP = ("fxa", "fxb", "wisps", "fx", "gas", "orb", "flame")


# Multi-entity cluster species where Body and Tail/Root are independent clustered eggs/moles.
SEAM_SHEAR_EXEMPT: set[str] = {
    "exeggcutejoe.glb",
    "dugtriojoe.glb",
}


def _is_fx_bone_name(name: str) -> bool:
    ln = name.lower()
    return ln in ("fxa", "fxb", "wisps") or ln.startswith(("fx", "gas", "orb", "flame"))


def check_animated_connectivity_and_tearing(gltf: dict, blob: bytes, fname: str) -> str | None:
    """Catch animated bone-seam disconnects, cross-bone edge tearing, and Body<->Tail/Root<->Body shear."""
    skins = gltf.get("skins", [])
    anims = gltf.get("animations", [])
    nodes = gltf.get("nodes", [])
    if not skins or not anims or not nodes:
        return None
    skin = skins[0]
    joints = skin.get("joints", [])
    if not joints or "inverseBindMatrices" not in skin:
        return None
    ibms = _read_mat4_accessor(gltf, blob, skin["inverseBindMatrices"])
    jnames = [nodes[ni].get("name", f"j{i}") for i, ni in enumerate(joints)]
    fx_j = {i for i, nm in enumerate(jnames) if _is_fx_bone_name(nm)}
    name_to_ji = {nm: i for i, nm in enumerate(jnames)}

    # Build node parent map & base TRS
    n_nodes = len(nodes)
    parent = [-1] * n_nodes
    for pi, nd in enumerate(nodes):
        for ch in nd.get("children", ()):
            if 0 <= ch < n_nodes:
                parent[ch] = pi
    base_t = [tuple(nd.get("translation", (0.0, 0.0, 0.0))) for nd in nodes]
    base_r = [tuple(nd.get("rotation", (0.0, 0.0, 0.0, 1.0))) for nd in nodes]
    base_s = [tuple(nd.get("scale", (1.0, 1.0, 1.0))) for nd in nodes]

    # Collect skinned primitives
    verts: list[tuple[float, float, float]] = []
    jnts: list[tuple[int, int, int, int]] = []
    wgts: list[tuple[float, float, float, float]] = []
    tris: list[tuple[int, int, int]] = []
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs or "JOINTS_0" not in attrs or "WEIGHTS_0" not in attrs:
                continue
            ps = read_accessor(gltf, blob, attrs["POSITION"])
            js = read_accessor(gltf, blob, attrs["JOINTS_0"])
            ws = read_accessor(gltf, blob, attrs["WEIGHTS_0"])
            ix = read_accessor(gltf, blob, prim["indices"]) if "indices" in prim else list(range(len(ps)))
            base = len(verts)
            verts.extend(ps)
            jnts.extend(js)
            wgts.extend(ws)
            for t in range(0, len(ix), 3):
                tris.append((base + ix[t], base + ix[t + 1], base + ix[t + 2]))
    if not verts or not tris:
        return None

    # Weld vertices by 1mm grid so split normals/UVs share topology
    qmap: dict[tuple[int, int, int], int] = {}
    vid: list[int] = []
    qverts: list[tuple[float, float, float]] = []
    qjnts: list[tuple[int, int, int, int]] = []
    qwgts: list[tuple[float, float, float, float]] = []
    for i, p in enumerate(verts):
        k = (round(p[0] * 1000), round(p[1] * 1000), round(p[2] * 1000))
        if k not in qmap:
            qmap[k] = len(qverts)
            qverts.append(p)
            qjnts.append(jnts[i])
            qwgts.append(wgts[i])
        vid.append(qmap[k])

    dom_j: list[int] = []
    for i in range(len(qverts)):
        w = qwgts[i]
        bk = max(range(4), key=lambda k: w[k])
        dom_j.append(qjnts[i][bk] if w[bk] >= 0.01 else -1)

    # 1) Cross-bone mesh edges (skipping FX bones)
    edge_set: set[tuple[int, int]] = set()
    adj: list[list[int]] = [[] for _ in range(len(qverts))]
    for a, b, c in tris:
        qa, qb, qc = vid[a], vid[b], vid[c]
        for u, v in ((qa, qb), (qb, qc), (qc, qa)):
            if u == v:
                continue
            adj[u].append(v)
            adj[v].append(u)
            du, dv = dom_j[u], dom_j[v]
            if du != dv and du >= 0 and dv >= 0 and du not in fx_j and dv not in fx_j:
                edge_set.add((u, v) if u < v else (v, u))
    cross_edges: list[tuple[int, int, float]] = []
    for u, v in edge_set:
        pu, pv = qverts[u], qverts[v]
        dr = math.sqrt((pu[0] - pv[0]) ** 2 + (pu[1] - pv[1]) ** 2 + (pu[2] - pv[2]) ** 2)
        if dr >= 0.008:
            cross_edges.append((u, v, dr))

    # 2) Welded connected components -> merge same-bone touching components into bone-subclusters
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

    qtris: list[tuple[int, int, int]] = []
    ctris: list[list[tuple[int, int, int]]] = [[] for _ in comps]
    for a, b, c in tris:
        qa, qb, qc = vid[a], vid[b], vid[c]
        if qa == qb or qb == qc or qc == qa:
            continue
        qtris.append((qa, qb, qc))
        ctris[seen[qa]].append((qa, qb, qc))

    comp_dom: list[int] = []
    for comp in comps:
        counts: dict[int, int] = defaultdict(int)
        for u in comp:
            if dom_j[u] >= 0:
                counts[dom_j[u]] += 1
        comp_dom.append(max(counts, key=counts.get) if counts else -1)

    def _aabb_of(vs: list[int], pos) -> tuple[tuple[float, float, float], tuple[float, float, float]]:
        xs = [pos[u][0] for u in vs]
        ys = [pos[u][1] for u in vs]
        zs = [pos[u][2] for u in vs]
        return (min(xs), min(ys), min(zs)), (max(xs), max(ys), max(zs))

    def _pair_touch(vs1, ts1, vs2, ts2, pos, thresh: float, witness=None):
        t2 = thresh * thresh
        if witness is not None:
            u, v = witness
            pu, pv = pos[u], pos[v]
            if (pu[0] - pv[0]) ** 2 + (pu[1] - pv[1]) ** 2 + (pu[2] - pv[2]) ** 2 <= t2:
                return True, witness
        a1, a2 = _aabb_of(vs1, pos)
        b1, b2 = _aabb_of(vs2, pos)
        if _aabb_gap(a1, a2, b1, b2) > thresh:
            return False, None
        sv, st, bv, bt_ = (vs1, ts1, vs2, ts2) if len(vs1) <= len(vs2) else (vs2, ts2, vs1, ts1)
        ox1, oy1, oz1 = max(a1[0], b1[0]) - thresh, max(a1[1], b1[1]) - thresh, max(a1[2], b1[2]) - thresh
        ox2, oy2, oz2 = min(a2[0], b2[0]) + thresh, min(a2[1], b2[1]) + thresh, min(a2[2], b2[2]) + thresh
        ft = []
        for a, b_, c in bt_:
            pa, pb, pc = pos[a], pos[b_], pos[c]
            if (
                max(pa[0], pb[0], pc[0]) < ox1 or min(pa[0], pb[0], pc[0]) > ox2
                or max(pa[1], pb[1], pc[1]) < oy1 or min(pa[1], pb[1], pc[1]) > oy2
                or max(pa[2], pb[2], pc[2]) < oz1 or min(pa[2], pb[2], pc[2]) > oz2
            ):
                continue
            ft.append((a, b_, c, pa, pb, pc))
        for u in sv:
            p = pos[u]
            if p[0] < ox1 or p[0] > ox2 or p[1] < oy1 or p[1] > oy2 or p[2] < oz1 or p[2] > oz2:
                continue
            for a, _b, _c, ta, tb, tc in ft:
                if _pt_tri_d2(p, ta, tb, tc) <= t2:
                    return True, (u, a)
        st_f = []
        for a, b_, c in st:
            pa, pb, pc = pos[a], pos[b_], pos[c]
            if (
                max(pa[0], pb[0], pc[0]) < ox1 or min(pa[0], pb[0], pc[0]) > ox2
                or max(pa[1], pb[1], pc[1]) < oy1 or min(pa[1], pb[1], pc[1]) > oy2
                or max(pa[2], pb[2], pc[2]) < oz1 or min(pa[2], pb[2], pc[2]) > oz2
            ):
                continue
            st_f.append((a, b_, c, pa, pb, pc))
        for u in bv:
            p = pos[u]
            if p[0] < ox1 or p[0] > ox2 or p[1] < oy1 or p[1] > oy2 or p[2] < oz1 or p[2] > oz2:
                continue
            for a, _b, _c, ta, tb, tc in st_f:
                if _pt_tri_d2(p, ta, tb, tc) <= t2:
                    return True, (a, u)
        if ft and st_f:
            for a, _b, _c, pa, pb, pc in st_f:
                for p0, p1 in ((pa, pb), (pb, pc), (pc, pa)):
                    for ta_i, _tb, _tc, ta, tb, tc in ft:
                        if _seg_tri_intersect(p0, p1, ta, tb, tc):
                            return True, (a, ta_i)
        return False, None

    by_bone: dict[int, list[int]] = defaultdict(list)
    for i in range(len(comps)):
        if comp_dom[i] >= 0 and comp_dom[i] not in fx_j:
            by_bone[comp_dom[i]].append(i)
    groups: list[tuple[int, list[int], list[tuple[int, int, int]]]] = []
    for bi, cids in by_bone.items():
        m = len(cids)
        ga: list[set[int]] = [set() for _ in range(m)]
        for x in range(m):
            for y in range(x + 1, m):
                ok, _ = _pair_touch(comps[cids[x]], ctris[cids[x]], comps[cids[y]], ctris[cids[y]], qverts, 0.022)
                if ok:
                    ga[x].add(y)
                    ga[y].add(x)
        vis = [False] * m
        for x in range(m):
            if vis[x]:
                continue
            q = deque([x])
            vis[x] = True
            vs: list[int] = []
            ts: list[tuple[int, int, int]] = []
            while q:
                u = q.popleft()
                vs.extend(comps[cids[u]])
                ts.extend(ctris[cids[u]])
                for w in ga[u]:
                    if not vis[w]:
                        vis[w] = True
                        q.append(w)
            groups.append((bi, vs, ts))

    ng = len(groups)
    rest_adj: list[set[int]] = [set() for _ in range(ng)]
    witness: dict[tuple[int, int], tuple[int, int]] = {}
    for i in range(ng):
        for j in range(i + 1, ng):
            if groups[i][0] == groups[j][0]:
                continue
            ok, wit = _pair_touch(groups[i][1], groups[i][2], groups[j][1], groups[j][2], qverts, 0.022)
            if ok and wit is not None:
                rest_adj[i].add(j)
                rest_adj[j].add(i)
                witness[(i, j)] = wit

    def _count_clusters(adj_g: list[set[int]]) -> list[list[int]]:
        vis = [False] * ng
        cls: list[list[int]] = []
        for i in range(ng):
            if vis[i]:
                continue
            cl: list[int] = []
            q = deque([i])
            vis[i] = True
            while q:
                u = q.popleft()
                cl.append(u)
                for w in adj_g[u]:
                    if not vis[w]:
                        vis[w] = True
                        q.append(w)
            cls.append(cl)
        return cls

    rest_cnt = len(_count_clusters(rest_adj)) if ng > 0 else 0
    cb_pairs = list(witness.keys())

    # 3) Seam-centroid divergence pairs (Body<->Tail and Root<->Body)
    seam_pairs: list[tuple[str, str, list[int], list[int], float]] = []
    for bn_a, bn_b in (("Body", "Tail"), ("Root", "Body")):
        ja = name_to_ji.get(bn_a)
        jb = name_to_ji.get(bn_b)
        if ja is None or jb is None:
            continue
        va = [u for u in range(len(qverts)) if dom_j[u] == ja]
        vb = [u for u in range(len(qverts)) if dom_j[u] == jb]
        if len(va) < 4 or len(vb) < 4:
            continue
        r2 = 0.045 * 0.045
        sa: set[int] = set()
        sb: set[int] = set()
        for u in va:
            pu = qverts[u]
            for v in vb:
                pv = qverts[v]
                if (pu[0] - pv[0]) ** 2 + (pu[1] - pv[1]) ** 2 + (pu[2] - pv[2]) ** 2 <= r2:
                    sa.add(u)
                    sb.add(v)
        if len(sa) >= 4 and len(sb) >= 4:
            sal, sbl = sorted(sa), sorted(sb)
            ca = tuple(sum(qverts[u][k] for u in sal) / len(sal) for k in range(3))
            cb = tuple(sum(qverts[u][k] for u in sbl) / len(sbl) for k in range(3))
            rest_cd = math.sqrt((ca[0] - cb[0]) ** 2 + (ca[1] - cb[1]) ** 2 + (ca[2] - cb[2]) ** 2)
            seam_pairs.append((bn_a, bn_b, sal, sbl, rest_cd))

    if not cross_edges and not cb_pairs and not seam_pairs:
        return None

    # Active vertex set we actually need to skin
    needed: set[int] = set()
    for u, v, _ in cross_edges:
        needed.add(u)
        needed.add(v)
    for i, j in cb_pairs:
        needed.update(groups[i][1])
        needed.update(groups[j][1])
    for _, _, sa, sb, _ in seam_pairs:
        needed.update(sa)
        needed.update(sb)
    needed_list = sorted(needed)
    apos = list(qverts)

    # Evaluate sampled peak keyframes across all 4 clips
    for anim in anims:
        aname = anim.get("name", "?")
        samps = anim.get("samplers", [])
        chan_data = []
        ts_all_set: set[float] = set()
        for ch in anim.get("channels", []):
            tgt = ch.get("target", {})
            ni = tgt.get("node")
            path = tgt.get("path")
            si = ch.get("sampler")
            if ni is None or si is None or path not in ("translation", "rotation", "scale"):
                continue
            sp = samps[si]
            ts = read_accessor(gltf, blob, sp["input"])
            vs = read_accessor(gltf, blob, sp["output"])
            if not ts or not vs:
                continue
            chan_data.append((ni, path, ts, vs))
            ts_all_set.update(ts)
        ts_all = sorted(ts_all_set)
        if not ts_all:
            continue
        n_t = len(ts_all)
        if aname == "Attack":
            idxs = [7, 14, n_t // 2]
        elif aname == "Hit":
            idxs = [5, 10]
        elif aname == "Walk":
            idxs = [n_t // 4, (3 * n_t) // 4]
        else:
            idxs = [n_t // 4]
        sample_times = sorted({ts_all[idx] for idx in idxs if 0 <= idx < n_t})

        for t_s in sample_times:
            lt = list(base_t)
            lr = list(base_r)
            ls = list(base_s)
            for ni, path, ts, vs in chan_data:
                if path == "translation":
                    lt[ni] = _eval_channel(ts, vs, t_s, False)
                elif path == "rotation":
                    lr[ni] = _eval_channel(ts, vs, t_s, True)
                else:
                    ls[ni] = _eval_channel(ts, vs, t_s, False)
            world_m: dict[int, tuple[float, ...]] = {}

            def _get_wm(ni: int) -> tuple[float, ...]:
                if ni in world_m:
                    return world_m[ni]
                m = _trs_to_mat4(lt[ni], lr[ni], ls[ni])
                pi = parent[ni]
                if pi >= 0:
                    m = _mat4_mul(_get_wm(pi), m)
                world_m[ni] = m
                return m

            skin_m = [_mat4_mul(_get_wm(ni), ibms[ji]) for ji, ni in enumerate(joints)]
            for u in needed_list:
                px, py, pz = qverts[u]
                js_u = qjnts[u]
                ws_u = qwgts[u]
                ax = ay = az = 0.0
                for k in range(4):
                    wk = ws_u[k]
                    if wk <= 1e-6:
                        continue
                    m = skin_m[js_u[k]]
                    ax += wk * (m[0] * px + m[1] * py + m[2] * pz + m[3])
                    ay += wk * (m[4] * px + m[5] * py + m[6] * pz + m[7])
                    az += wk * (m[8] * px + m[9] * py + m[10] * pz + m[11])
                apos[u] = (ax, ay, az)

            # Check (b) cross-bone edge tearing
            for u, v, dr in cross_edges:
                pu, pv = apos[u], apos[v]
                da = math.sqrt((pu[0] - pv[0]) ** 2 + (pu[1] - pv[1]) ** 2 + (pu[2] - pv[2]) ** 2)
                if da - dr > 0.060 and da / dr > 2.2:
                    return (
                        f"animated edge tear in {aname}@{t_s:.2f}s "
                        f"({jnames[dom_j[u]]}/{jnames[dom_j[v]]}): {dr:.3f}->{da:.3f}m ({da / dr:.1f}x)"
                    )

            # Check (a) surface-based cross-bone group detachment
            if cb_pairs:
                anim_adj: list[set[int]] = [set() for _ in range(ng)]
                for i, j in cb_pairs:
                    ok, _ = _pair_touch(groups[i][1], groups[i][2], groups[j][1], groups[j][2], apos, 0.032, witness[(i, j)])
                    if ok:
                        anim_adj[i].add(j)
                        anim_adj[j].add(i)
                anim_cls = _count_clusters(anim_adj)
                if len(anim_cls) > rest_cnt:
                    anim_cls.sort(key=lambda cl: sum(len(groups[c][1]) for c in cl), reverse=True)
                    det = [
                        f"{'/'.join(sorted({jnames[groups[c][0]] for c in cl}))}({sum(len(groups[c][1]) for c in cl)}v)"
                        for cl in anim_cls[rest_cnt:]
                    ]
                    return f"animated part detach in {aname}@{t_s:.2f}s: {det}"

            # Check (c) seam-centroid divergence
            if fname not in SEAM_SHEAR_EXEMPT:
                for bn_a, bn_b, sal, sbl, rest_cd in seam_pairs:
                    ca = tuple(sum(apos[u][k] for u in sal) / len(sal) for k in range(3))
                    cb = tuple(sum(apos[u][k] for u in sbl) / len(sbl) for k in range(3))
                    cd = math.sqrt((ca[0] - cb[0]) ** 2 + (ca[1] - cb[1]) ** 2 + (ca[2] - cb[2]) ** 2)
                    if cd - rest_cd > 0.045:
                        return (
                            f"animated seam shear in {aname}@{t_s:.2f}s "
                            f"({bn_a}<->{bn_b}): {rest_cd:.3f}->{cd:.3f}m (+{cd - rest_cd:.3f}m)"
                        )
    return None


# Species whose limbs are intentionally detached (floating hands) or separate clustered eggs.
LIMB_SEATING_EXEMPT: set[str] = {
    "haunterjoe.glb",
    "exeggcutejoe.glb",
}


# Species with intentional detached head props (e.g., held/hovering accessories) exempt from ear/horn seating checks.
APPENDAGE_SEATING_EXEMPT: set[str] = set()


def check_limb_socket_seating(gltf: dict, blob: bytes, fname: str) -> str | None:
    """Catch unseated/tacked-on arms, legs, or wings (pivot, proximal centroid, or overhanging base ring)."""
    if fname in LIMB_SEATING_EXEMPT:
        return None
    skins = gltf.get("skins", [])
    nodes = gltf.get("nodes", [])
    if not skins or not skins[0].get("joints"):
        return None
    joints = skins[0]["joints"]
    jnames = [nodes[ni].get("name", f"j{i}") for i, ni in enumerate(joints)]
    wps = _node_world_positions(gltf)

    trunk_ji = {i for i, nm in enumerate(jnames) if nm in ("Body", "Root", "Head", "Neck", "Tail")}
    limb_ji = {i for i, nm in enumerate(jnames) if nm.startswith(("Arm.", "Leg.", "Wing."))}
    if not trunk_ji or not limb_ji:
        return None

    verts: list[tuple[float, float, float]] = []
    jnts: list[tuple[int, int, int, int]] = []
    wgts: list[tuple[float, float, float, float]] = []
    tris: list[tuple[int, int, int]] = []
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs or "JOINTS_0" not in attrs or "WEIGHTS_0" not in attrs:
                continue
            ps = read_accessor(gltf, blob, attrs["POSITION"])
            js = read_accessor(gltf, blob, attrs["JOINTS_0"])
            ws = read_accessor(gltf, blob, attrs["WEIGHTS_0"])
            ix = read_accessor(gltf, blob, prim["indices"]) if "indices" in prim else list(range(len(ps)))
            base = len(verts)
            verts.extend(ps)
            jnts.extend(js)
            wgts.extend(ws)
            for t in range(0, len(ix), 3):
                tris.append((base + ix[t], base + ix[t + 1], base + ix[t + 2]))
    if not verts or not tris:
        return None

    qmap: dict[tuple[int, int, int], int] = {}
    vid: list[int] = []
    qv: list[tuple[float, float, float]] = []
    dom: list[int] = []
    for i, p in enumerate(verts):
        k = (round(p[0] * 1000), round(p[1] * 1000), round(p[2] * 1000))
        if k not in qmap:
            qmap[k] = len(qv)
            qv.append(p)
            w = wgts[i]
            dom.append(jnts[i][max(range(4), key=lambda m: w[m])])
        vid.append(qmap[k])

    trunk_adj: dict[int, set[int]] = defaultdict(set)
    trunk_tris_raw: list[tuple[int, int, int]] = []
    shared_limb: dict[int, int] = defaultdict(int)
    limb_qvs: dict[int, list[int]] = {i: [] for i in limb_ji}
    for u, d in enumerate(dom):
        if d in limb_qvs:
            limb_qvs[d].append(u)

    for a, b_, c in tris:
        qa, qb, qc = vid[a], vid[b_], vid[c]
        if qa == qb or qb == qc or qc == qa:
            continue
        da, db, dc = dom[qa], dom[qb], dom[qc]
        if da in trunk_ji and db in trunk_ji and dc in trunk_ji:
            trunk_tris_raw.append((qa, qb, qc))
            trunk_adj[qa].update((qb, qc))
            trunk_adj[qb].update((qa, qc))
            trunk_adj[qc].update((qa, qb))
        elif da in trunk_ji or db in trunk_ji or dc in trunk_ji:
            for d in (da, db, dc):
                if d in limb_ji:
                    shared_limb[d] += 1

    seen: dict[int, int] = {}
    t_comps: list[list] = []
    for u in trunk_adj:
        if u in seen:
            continue
        cid = len(t_comps)
        q = deque([u])
        seen[u] = cid
        while q:
            cur = q.popleft()
            for w in trunk_adj[cur]:
                if w not in seen:
                    seen[w] = cid
                    q.append(w)
        t_comps.append([])
    for qa, qb, qc in trunk_tris_raw:
        pa, pb, pc = qv[qa], qv[qb], qv[qc]
        mn = (min(pa[0], pb[0], pc[0]), min(pa[1], pb[1], pc[1]), min(pa[2], pb[2], pc[2]))
        mx = (max(pa[0], pb[0], pc[0]), max(pa[1], pb[1], pc[1]), max(pa[2], pb[2], pc[2]))
        t_comps[seen[qa]].append((pa, pb, pc, mn, mx))
    t_comp_data = [
        (
            (min(t[3][0] for t in ctr), min(t[3][1] for t in ctr), min(t[3][2] for t in ctr)),
            (max(t[4][0] for t in ctr), max(t[4][1] for t in ctr), max(t[4][2] for t in ctr)),
            ctr,
        )
        for ctr in t_comps
        if len(ctr) >= 4
    ]
    all_t_tris = [t for _, _, ctr in t_comp_data for t in ctr]
    if not all_t_tris:
        return None

    def _in_trunk_union(p: tuple[float, float, float]) -> bool:
        for b1, b2, ctr in t_comp_data:
            if b1[0] <= p[0] <= b2[0] and b1[1] <= p[1] <= b2[1] and b1[2] <= p[2] <= b2[2]:
                if _is_inside_tri_mesh(p, ctr):
                    return True
        return False

    for ji in sorted(limb_ji):
        if shared_limb[ji] >= 2:
            continue
        us = limb_qvs[ji]
        if len(us) < 8:
            continue
        origin = wps[joints[ji]]
        dists = sorted((math.dist(qv[u], origin), qv[u]) for u in us)
        if dists[-1][0] < 0.08:
            continue
        prox = [p for _d, p in dists[:max(6, len(dists) // 8)]]
        p_prox = tuple(sum(p[k] for p in prox) / len(prox) for k in range(3))
        if _in_trunk_union(origin) or _in_trunk_union(p_prox):
            continue
        orig_d = _min_dist_to_tri_records(origin, all_t_tris)
        prox_d = _min_dist_to_tri_records(p_prox, all_t_tris)
        if orig_d > 0.018 and prox_d > 0.018:
            return f"unseated limb socket: {jnames[ji]} (pivot_out={orig_d:.3f}m, prox_out={prox_d:.3f}m)"

    # Per-assembly penetration check for Arm.* and Leg.* bones (skip planar Wing.* and hinged bivalve shells)
    if fname in ("shellderjoe.glb", "cloysterjoe.glb"):
        return None
    arm_leg_ji = {i for i in limb_ji if jnames[i].startswith(("Arm.", "Leg."))}
    limb_adj: dict[int, set[int]] = defaultdict(set)
    for a, b_, c in tris:
        qa, qb, qc = vid[a], vid[b_], vid[c]
        if qa == qb or qb == qc or qc == qa:
            continue
        da, db, dc = dom[qa], dom[qb], dom[qc]
        if da in arm_leg_ji and da == db == dc:
            limb_adj[qa].update((qb, qc))
            limb_adj[qb].update((qa, qc))
            limb_adj[qc].update((qa, qb))
    lseen: set[int] = set()
    raw_comps: list[tuple[int, list[int], tuple[float, float, float], tuple[float, float, float]]] = []
    for start_u in limb_adj:
        if start_u in lseen:
            continue
        q = deque([start_u])
        lseen.add(start_u)
        vs: list[int] = []
        while q:
            cur = q.popleft()
            vs.append(cur)
            for w in limb_adj[cur]:
                if w not in lseen:
                    lseen.add(w)
                    q.append(w)
        if not vs:
            continue
        xs = [qv[u][0] for u in vs]
        ys = [qv[u][1] for u in vs]
        zs = [qv[u][2] for u in vs]
        raw_comps.append((dom[vs[0]], vs, (min(xs), min(ys), min(zs)), (max(xs), max(ys), max(zs))))

    # Union-find merge components of the SAME bone whose AABBs overlap with 0.012m margin
    n_rc = len(raw_comps)
    parent = list(range(n_rc))

    def _uf_find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    pad_m = 0.012
    for i in range(n_rc):
        bi, _vi, b1i, b2i = raw_comps[i]
        for j in range(i + 1, n_rc):
            bj, _vj, b1j, b2j = raw_comps[j]
            if bi != bj:
                continue
            if (
                b2i[0] + pad_m >= b1j[0] and b2j[0] + pad_m >= b1i[0]
                and b2i[1] + pad_m >= b1j[1] and b2j[1] + pad_m >= b1i[1]
                and b2i[2] + pad_m >= b1j[2] and b2j[2] + pad_m >= b1i[2]
            ):
                ri, rj = _uf_find(i), _uf_find(j)
                if ri != rj:
                    parent[rj] = ri

    assemblies: dict[int, tuple[int, list[int]]] = {}
    for i, (bi, vs, _b1, _b2) in enumerate(raw_comps):
        r = _uf_find(i)
        if r not in assemblies:
            assemblies[r] = (bi, [])
        assemblies[r][1].extend(vs)

    for bi, vs in assemblies.values():
        if len(vs) < 8:
            continue
        pts = [qv[u] for u in vs]
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        zs = [p[2] for p in pts]
        span = math.sqrt((max(xs) - min(xs)) ** 2 + (max(ys) - min(ys)) ** 2 + (max(zs) - min(zs)) ** 2)
        if span < 0.14:
            continue
        if any(_in_trunk_union(p) for p in pts):
            continue
        ds = [_min_dist_to_tri_records(p, all_t_tris) for p in pts]
        if min(ds) > 0.035:
            continue
        prox = [p for _d, p in sorted(zip(ds, pts))[:max(4, len(pts) // 8)]]
        p_prox = tuple(sum(p[k] for p in prox) / len(prox) for k in range(3))
        if not _in_trunk_union(p_prox):
            pd = _min_dist_to_tri_records(p_prox, all_t_tris)
            if pd > 0.025:
                return f"unseated limb assembly: {jnames[bi]} (prox_out={pd:.3f}m)"
    return None


def check_head_appendage_seating(gltf: dict, blob: bytes, fname: str) -> str | None:
    """Catch ears, horns, or head crests whose base perimeter overhangs outside the head/trunk solid."""
    if fname in APPENDAGE_SEATING_EXEMPT:
        return None
    skins = gltf.get("skins", [])
    nodes = gltf.get("nodes", [])
    if not skins or not skins[0].get("joints"):
        return None
    joints = skins[0]["joints"]
    jnames = [nodes[ni].get("name", f"j{i}") for i, ni in enumerate(joints)]
    head_ji = {i for i, nm in enumerate(jnames) if nm == "Head" or nm.startswith(("Ear.", "Horn."))}
    host_ji = {i for i, nm in enumerate(jnames) if nm in ("Body", "Root", "Head", "Neck")}
    if not head_ji or not host_ji:
        return None

    mats = gltf.get("materials", [])
    face_mats = {
        i for i, m in enumerate(mats)
        if "baseColorTexture" in (m.get("pbrMetallicRoughness") or {})
    }
    verts: list[tuple[float, float, float]] = []
    jnts: list[tuple[int, int, int, int]] = []
    wgts: list[tuple[float, float, float, float]] = []
    tris: list[tuple[int, int, int]] = []
    is_face: list[bool] = []
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs or "JOINTS_0" not in attrs or "WEIGHTS_0" not in attrs:
                continue
            ps = read_accessor(gltf, blob, attrs["POSITION"])
            js = read_accessor(gltf, blob, attrs["JOINTS_0"])
            ws = read_accessor(gltf, blob, attrs["WEIGHTS_0"])
            ix = read_accessor(gltf, blob, prim["indices"]) if "indices" in prim else list(range(len(ps)))
            fm = prim.get("material") in face_mats
            base = len(verts)
            verts.extend(ps)
            jnts.extend(js)
            wgts.extend(ws)
            for t in range(0, len(ix), 3):
                tris.append((base + ix[t], base + ix[t + 1], base + ix[t + 2]))
                is_face.append(fm)
    if not verts or not tris:
        return None

    qmap: dict[tuple[int, int, int], int] = {}
    vid: list[int] = []
    qv: list[tuple[float, float, float]] = []
    dom: list[int] = []
    for i, p in enumerate(verts):
        k = (round(p[0] * 1000), round(p[1] * 1000), round(p[2] * 1000))
        if k not in qmap:
            qmap[k] = len(qv)
            qv.append(p)
            w = wgts[i]
            dom.append(jnts[i][max(range(4), key=lambda m: w[m])])
        vid.append(qmap[k])

    # Build non-face connected components (and separately collect face triangles to close sculpted heads)
    adj: dict[int, set[int]] = defaultdict(set)
    qtris: list[tuple[int, int, int]] = []
    face_tris_rec: list[tuple] = []
    for (a, b_, c), fm in zip(tris, is_face):
        qa, qb, qc = vid[a], vid[b_], vid[c]
        if qa == qb or qb == qc or qc == qa:
            continue
        if fm:
            pa, pb, pc = qv[qa], qv[qb], qv[qc]
            mn = (min(pa[0], pb[0], pc[0]), min(pa[1], pb[1], pc[1]), min(pa[2], pb[2], pc[2]))
            mx = (max(pa[0], pb[0], pc[0]), max(pa[1], pb[1], pc[1]), max(pa[2], pb[2], pc[2]))
            face_tris_rec.append((pa, pb, pc, mn, mx))
            continue
        qtris.append((qa, qb, qc))
        adj[qa].update((qb, qc))
        adj[qb].update((qa, qc))
        adj[qc].update((qa, qb))

    seen: dict[int, int] = {}
    comps_vs: list[list[int]] = []
    for u in adj:
        if u in seen:
            continue
        cid = len(comps_vs)
        q = deque([u])
        seen[u] = cid
        vs: list[int] = []
        while q:
            cur = q.popleft()
            vs.append(cur)
            for w in adj[cur]:
                if w not in seen:
                    seen[w] = cid
                    q.append(w)
        comps_vs.append(vs)

    comp_tris: list[list] = [[] for _ in comps_vs]
    for qa, qb, qc in qtris:
        pa, pb, pc = qv[qa], qv[qb], qv[qc]
        mn = (min(pa[0], pb[0], pc[0]), min(pa[1], pb[1], pc[1]), min(pa[2], pb[2], pc[2]))
        mx = (max(pa[0], pb[0], pc[0]), max(pa[1], pb[1], pc[1]), max(pa[2], pb[2], pc[2]))
        comp_tris[seen[qa]].append((pa, pb, pc, mn, mx))

    cinfo = []
    for cid, vs in enumerate(comps_vs):
        ct = comp_tris[cid]
        if len(ct) < 4:
            continue
        bc: dict[int, int] = defaultdict(int)
        for u in vs:
            bc[dom[u]] += 1
        main_ji = max(bc, key=bc.get)
        xs = [qv[u][0] for u in vs]
        ys = [qv[u][1] for u in vs]
        zs = [qv[u][2] for u in vs]
        b1 = (min(xs), min(ys), min(zs))
        b2 = (max(xs), max(ys), max(zs))
        span = math.dist(b1, b2)
        vol = (b2[0] - b1[0]) * (b2[1] - b1[1]) * (b2[2] - b1[2])
        cinfo.append((cid, main_ji, len(vs), span, vol, b1, b2, vs, ct))

    hosts = [c for c in cinfo if c[1] in host_ji and c[4] > 0.001]
    if not hosts:
        return None
    # Also test containment against largest Head solid closed with nearby face triangles
    host_data = []
    for c in hosts:
        cid, main_ji, _nv, _sp, _vol, b1, b2, _vs, ct = c
        tris_u = ct
        if main_ji == next((i for i, nm in enumerate(jnames) if nm == "Head"), -1) and face_tris_rec:
            pad = 0.04
            near_ft = [
                ft for ft in face_tris_rec
                if ft[4][0] >= b1[0] - pad and ft[3][0] <= b2[0] + pad
                and ft[4][1] >= b1[1] - pad and ft[3][1] <= b2[1] + pad
                and ft[4][2] >= b1[2] - pad and ft[3][2] <= b2[2] + pad
            ]
            if near_ft:
                tris_u = ct + near_ft
                b1 = (min(b1[0], min(t[3][0] for t in near_ft)), min(b1[1], min(t[3][1] for t in near_ft)), min(b1[2], min(t[3][2] for t in near_ft)))
                b2 = (max(b2[0], max(t[4][0] for t in near_ft)), max(b2[1], max(t[4][1] for t in near_ft)), max(b2[2], max(t[4][2] for t in near_ft)))
        host_data.append((cid, b1, b2, tris_u))

    def _in_hosts(p: tuple[float, float, float], excl_cid: int) -> bool:
        for hcid, b1, b2, htris in host_data:
            if hcid == excl_cid:
                continue
            if b1[0] <= p[0] <= b2[0] and b1[1] <= p[1] <= b2[1] and b1[2] <= p[2] <= b2[2]:
                if _is_inside_tri_mesh(p, htris):
                    return True
        return False

    for cid, main_ji, nv, span, vol, _b1, _b2, vs, _ct in cinfo:
        if main_ji not in head_ji or nv < 6 or span < 0.08 or vol > 0.015:
            continue
        ht = [t for hcid, _b1, _b2, htris in host_data if hcid != cid for t in htris]
        if not ht:
            continue
        pts = [qv[u] for u in vs]
        inside = [_in_hosts(p, cid) for p in pts]
        ds = [0.0 if ins else _min_dist_to_tri_records(p, ht) for p, ins in zip(pts, inside)]
        if min(ds) > 0.025:
            continue
        i_near = min(range(len(pts)), key=lambda i: ds[i])
        i_far = max(range(len(pts)), key=lambda i: ds[i])
        p_near, p_far = pts[i_near], pts[i_far]
        ax = (p_far[0] - p_near[0], p_far[1] - p_near[1], p_far[2] - p_near[2])
        alen = math.sqrt(ax[0] ** 2 + ax[1] ** 2 + ax[2] ** 2)
        if alen < 0.05:
            continue
        ax = (ax[0] / alen, ax[1] / alen, ax[2] / alen)
        projs = [(p[0] - p_near[0]) * ax[0] + (p[1] - p_near[1]) * ax[1] + (p[2] - p_near[2]) * ax[2] for p in pts]
        pmin, pmax = min(projs), max(projs)
        base_idx = [i for i, pr in enumerate(projs) if pr <= pmin + 0.18 * (pmax - pmin)]
        if not base_idx:
            continue
        bpts = [pts[i] for i in base_idx]
        if any(inside[i] for i in base_idx):
            continue
        bc_pt = tuple(sum(p[k] for p in bpts) / len(bpts) for k in range(3))
        if not _in_hosts(bc_pt, cid):
            cd = _min_dist_to_tri_records(bc_pt, ht)
            if cd > 0.032:
                return (
                    f"overhanging head appendage: {jnames[main_ji]} "
                    f"(span={span:.2f}m, base_out={cd:.3f}m)"
                )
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
        fx_err = check_animated_fx_attachment(gltf, blob, fname)
        if fx_err:
            reasons.append(fx_err)
        split_err = check_balloon_head_bone_split(gltf, blob, fname)
        if split_err:
            reasons.append(split_err)
        distal_err = check_distal_limb_body_clipping(gltf, blob, fname)
        if distal_err:
            reasons.append(distal_err)
        if fname not in ASYMMETRIC_TORSO_COLOR_EXEMPT:
            torso_col_err = check_front_torso_color_symmetry(gltf, blob)
            if torso_col_err:
                reasons.append(torso_col_err)
        conn_err = check_animated_connectivity_and_tearing(gltf, blob, fname)
        if conn_err:
            reasons.append(conn_err)
        seat_err = check_limb_socket_seating(gltf, blob, fname)
        if seat_err:
            reasons.append(seat_err)
        app_err = check_head_appendage_seating(gltf, blob, fname)
        if app_err:
            reasons.append(app_err)
        if reasons:
            failures.append((fname, reasons))

    if failures:
        print(f"FAIL: {len(failures)}/{len(paths)} GLB files failed integrity checks:")
        for fname, reasons in failures:
            print(f"  {fname}: {'; '.join(reasons)}")
        return 1

    print(f"OK: {len(paths)}/{len(paths)} GLB files passed all integrity checks (floating, symmetry, torso-color-symmetry, grounding, animation, self-clipping, fx-attachment, animated-connectivity, limb-seating, appendage-seating).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
