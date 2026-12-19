"""v6 dedicated high-detail low-poly builders for early-dex Gen-1 'joe' species (slice b1b).

Species: spearowjoe, fearowjoe, arbokjoe, sandshrewjoe, sandslashjoe, nidoqueenjoe, nidokingjoe.

Exposes `CUSTOM_BUILDERS = {id: fn(spec)}`; each builder resets the scene, builds the species with
`blender.core` Part primitives + the Joe sculpted head, rigs the standard 8-bone armature with the
4 NLA clips (Idle / Walk / Attack / Hit) and exports GLB + preview via `finish_late_creature`.
"""

from __future__ import annotations

import math
import os
import sys

from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
for _p in (SCRIPT_DIR, PARENT_DIR):
    if _p not in sys.path:
        sys.path.insert(0, _p)

from blender import core  # noqa: E402
from blender.gen1_early_custom_b2a import leaf_tube  # noqa: E402
from blender.gen1_custom_late import (  # noqa: E402
    arched_paw,
    biped_leg,
    catmull_tube,
    curved_blade,
    fluffy_collar,
    finish_late_creature,
    mat_slot,
    setup_late_creature,
)


# --------------------------------------------------------------------------------------
# Shared helpers
# --------------------------------------------------------------------------------------
def _setup(spec, pal_extra, head_c, head_r, scale=(0.80, 0.76)):
    return setup_late_creature(
        spec,
        pal_extra=pal_extra,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=scale,
    )


def _V(p, side=1):
    return Vector((p[0] * side, p[1], p[2]))


def _interp(keys, x):
    """Piece-wise linear interpolation over [(x, y), ...]."""
    if x <= keys[0][0]:
        return keys[0][1]
    for (x0, y0), (x1, y1) in zip(keys[:-1], keys[1:]):
        if x <= x1:
            t = (x - x0) / max(1e-9, x1 - x0)
            return y0 + (y1 - y0) * t
    return keys[-1][1]


def _sec_torso(part, sec, n, zs, pal_fn, cap_start="main", cap_end="main"):
    rings = [sec.ring(z, n) for z in zs]
    return part.loft(rings, pal_fn, cap_start=cap_start, cap_end=cap_end)


def _belly_fn(zs, n, bw_keys, pal_belly, pal_main, pal_belly_alt=None, tint_rows=False):
    """Colour fn(k, i) for a Sec loft: front-facing quads inside `bw` (|cos| threshold) become cream."""

    def fn(k, i):
        z_mid = 0.5 * (zs[k] + zs[k + 1])
        th = -math.pi / 2 + 2.0 * math.pi * (i + 0.5) / n
        if math.sin(th) < 0 and abs(math.cos(th)) < _interp(bw_keys, z_mid):
            if pal_belly_alt and tint_rows and (k % 2 == 1):
                return pal_belly_alt
            return pal_belly
        return pal_main

    return fn


def feather(part, b, d, length, width, pal_top, pal_bot, bend=(0.0, 0.0, 0.0), thick=0.020, up=None):
    """Single curved feather blade from base `b` along direction `d` (curving by `bend` at mid)."""
    b = Vector(b)
    d = Vector(d).normalized()
    tip = b + d * length
    mid = b + d * (length * 0.5) + Vector(bend) * length
    curved_blade(part, b, mid, tip, width * 0.85, width * 1.10, thick, pal_top, pal_bot, up_hint=Vector(up) if up is not None else Vector((0.0, 0.88, 0.42)))


def feathered_wing(
    part,
    side,
    tag,
    sh,
    el,
    wr,
    tp,
    chord,
    pal_cov,
    pal_sec,
    pal_pri,
    pal_under,
    pal_edge=None,
    n_cov=6,
    n_sec=5,
    n_pri=6,
    cov_len=0.15,
    sec_len=0.30,
    pri_len=0.42,
    fw=0.085,
    thick=0.020,
    tip_swing=0.85,
):
    """Three-layer feathered avian wing: spar tube + covert row + secondaries + fanned primaries."""
    part.tag = tag
    pts = [_V(p, side) for p in (sh, el, wr, tp)]
    part.sphere(pts[0], 0.052, 0.050, 0.048, pal_cov, segs=8, rings=5)
    catmull_tube(
        part,
        pts,
        [(0.046, 0.040), (0.038, 0.034), (0.030, 0.026), (0.012, 0.012)],
        segs=7,
        samples=2,
        pal_fn=pal_cov,
        cap_start=pal_cov,
        cap_end=pal_pri,
    )
    spar = core.catmull(pts, samples=5)
    n = len(spar)
    chv = _V(chord, side).normalized()
    outward = Vector((side * 0.5, 0.0, 1.0))

    def frame(u):
        idx = min(n - 1, max(0, int(round(u * (n - 1)))))
        T = (spar[min(n - 1, idx + 1)] - spar[max(0, idx - 1)]).normalized()
        return spar[idx], T

    def blade(u, length, width, swing, pt, pb, off):
        base, T = frame(u)
        d = (chv * (1.0 - swing) + T * swing).normalized()
        nrm = T.cross(d)
        if nrm.length < 1e-4:
            nrm = Vector((0.0, 0.0, 1.0))
        nrm.normalize()
        if nrm.dot(outward) < 0:
            nrm = -nrm
        b = base + nrm * off
        feather(part, b, d, length, width, pt, pb, bend=(0.0, 0.05, -0.05), thick=thick, up=nrm)

    # Rear layer: secondaries (inner half) + primaries (outer half)
    for j in range(n_sec):
        u = 0.10 + 0.42 * (j / max(1, n_sec - 1))
        blade(u, sec_len * (0.94 + 0.10 * math.sin(j)), fw * 1.10, 0.10 + 0.20 * (j / max(1, n_sec - 1)), pal_sec, pal_under, -0.012)
    for j in range(n_pri):
        f = j / max(1, n_pri - 1)
        u = 0.52 + 0.48 * f
        blade(u, pri_len * (1.0 - 0.30 * f * f) * (1.0 if j < n_pri - 1 else 0.86), fw * (1.0 - 0.18 * f), 0.30 + (tip_swing - 0.30) * f, pal_edge if (pal_edge and j >= n_pri - 2) else pal_pri, pal_under, -0.020 + 0.002 * j)
    # Front layer: covert row
    for j in range(n_cov):
        f = j / max(1, n_cov - 1)
        u = 0.08 + 0.80 * f
        blade(u, cov_len * (1.0 - 0.30 * f), fw * 1.05, 0.10 + 0.50 * f, pal_cov, pal_cov, 0.012)
    part.tag = "body"


def tail_fan(part, base, n, spread_deg, length, width, droop, pals, tag="tail", rise=0.0):
    part.tag = tag
    b = Vector(base)
    for j in range(n):
        f = 0.0 if n == 1 else (j / (n - 1)) * 2.0 - 1.0
        ang = math.radians(spread_deg) * f
        d = Vector((math.sin(ang), math.cos(ang), -droop + rise * (1.0 - abs(f)))).normalized()
        ln = length * (1.0 - 0.22 * abs(f) ** 1.4)
        pal = pals[j % len(pals)]
        feather(part, b + Vector((0.0, 0.0, 0.0)), d, ln, width * (1.0 - 0.1 * abs(f)), pal, pal, bend=(0.0, 0.0, -0.04), thick=0.022, up=Vector((0, 0, 1)))
    part.tag = "body"


def beak(part, head_c, head_r, length, width, drop, pal_up, pal_low, hook=0.0, gape=0.5):
    """Pointed beak placed strictly below the Joe chin line (upper + lower mandible)."""
    hx, hy, hz = head_c
    rx, ry, rz = head_r
    base = Vector((hx, hy - ry * 0.70, hz - rz * 0.62))
    mid = base + Vector((0.0, -length * 0.50, -drop * 0.35 - hook * 0.2))
    tip = base + Vector((0.0, -length, -drop - hook))
    curved_blade(part, base, mid, tip, width, width * 0.80, width * 0.62, pal_up, pal_low, up_hint=Vector((0.0, 0.0, 1.0)))
    lb = base + Vector((0.0, -0.01, -width * 0.42))
    lt = lb + Vector((0.0, -length * 0.78, -drop * 0.72 - gape * width * 0.25))
    lm = (lb + lt) * 0.5
    curved_blade(part, lb, lm, lt, width * 0.78, width * 0.62, width * 0.44, pal_low, pal_low, up_hint=Vector((0.0, 0.0, 1.0)))


def _loft_pos(part, rings, fn, cap_start=None, cap_end=None):
    """Loft whose per-quad palette is chosen from the quad centre: fn(center, k, i) -> palette name."""
    vr = [[part.vert(p) for p in r] for r in rings]
    n = len(rings[0])
    for k in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            c = (rings[k][i] + rings[k][j] + rings[k + 1][i] + rings[k + 1][j]) * 0.25
            part.face((vr[k][i], vr[k][j], vr[k + 1][j], vr[k + 1][i]), fn(c, k, i))
    if cap_start:
        part.face(vr[0][::-1], cap_start)
    if cap_end:
        part.face(vr[-1], cap_end)
    return vr


def tile_patch(part, surf, u0, u1, nu, v0, v1, nv, pal_fn, pal_side, raise_=0.018, inset=0.14, base=-0.008):
    """Raised closed 'brick' tiles over a parametric surface surf(u, v, grow) -> Vector (low-poly armour)."""
    bi = 0.03
    for a in range(nu):
        for b in range(nv):
            ua0 = u0 + (u1 - u0) * a / nu
            ua1 = u0 + (u1 - u0) * (a + 1) / nu
            vb0 = v0 + (v1 - v0) * b / nv
            vb1 = v0 + (v1 - v0) * (b + 1) / nv
            du, dv = (ua1 - ua0), (vb1 - vb0)
            bv = [
                part.vert(surf(ua0 + du * bi, vb0 + dv * bi, base)),
                part.vert(surf(ua1 - du * bi, vb0 + dv * bi, base)),
                part.vert(surf(ua1 - du * bi, vb1 - dv * bi, base)),
                part.vert(surf(ua0 + du * bi, vb1 - dv * bi, base)),
            ]
            tv = [
                part.vert(surf(ua0 + du * inset, vb0 + dv * inset, raise_)),
                part.vert(surf(ua1 - du * inset, vb0 + dv * inset, raise_)),
                part.vert(surf(ua1 - du * inset, vb1 - dv * inset, raise_)),
                part.vert(surf(ua0 + du * inset, vb1 - dv * inset, raise_)),
            ]
            part.face(tv, pal_fn(a, b))
            for i in range(4):
                j = (i + 1) % 4
                part.face((bv[i], bv[j], tv[j], tv[i]), pal_side)
            part.face(bv[::-1], pal_side)


def ell_surf(c, rx, ry, rz):
    c = Vector(c)

    def f(u, v, g):
        return c + Vector(((rx + g) * math.cos(v) * math.cos(u), (ry + g) * math.cos(v) * math.sin(u), (rz + g) * math.sin(v)))

    return f


def sec_surf(sec):
    def f(theta, z, g):
        return sec.pt(theta, z, g)

    return f


def dorsal_spikes(part, sec, zs, sizes, pal, theta=math.pi / 2, back=0.65, up=0.85, r_scale=0.42, segs=5):
    for z, s in zip(zs, sizes):
        p = sec.pt(theta, z, -0.012)
        part.cone(p, p + Vector((0.0, s * back, s * up)), s * r_scale, pal, segs=segs)


# ======================================================================================
# SPEAROW  (#021) - chunky feathered sparrow
# ======================================================================================
def build_spearowjoe(spec: dict):
    head_c = (0.0, -0.10, 0.64)
    head_r = (0.168, 0.158, 0.150)
    col, mat_pal, body, pal = _setup(spec, {"leg": "#e6baa8", "claw": "#f3ecdc", "beak": "#edd4a2", "cheek": "#a9693f"}, head_c, head_r, (0.80, 0.76))

    # --- head: spiky brown ruff, broad layered crest, stout hooked raptor beak below chin
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        for ang in (35, 62, 90, 118, 145, 172, 200, 228):
            a = math.radians(ang)
            b = Vector((math.cos(a) * head_r[0] * 0.72, hy + math.sin(a) * head_r[1] * 0.45 + 0.02, hz + 0.02))
            d = Vector((math.cos(a) * 0.65, 0.75 + 0.35 * math.sin(a), 0.25 + (0.15 if 70 < ang < 120 else 0.0)))
            body.cone(b, b + d.normalized() * (0.135 + 0.02 * math.sin(ang)), 0.052, "main" if ang % 2 == 0 else "dark", segs=5)
    with mat_slot(body, "gloss"):
        for k, (dx, ln, lean) in enumerate(((0.0, 0.24, 0.35), (0.050, 0.20, 0.46), (-0.050, 0.20, 0.46), (0.095, 0.16, 0.55), (-0.095, 0.16, 0.55))):
            b = Vector((dx * 0.72, hy + 0.01, hz + head_r[2] * 0.72))
            d = Vector((dx * 0.85, 0.65 + lean, 0.80))
            feather(body, b, d, ln, 0.088, "main", "dark", bend=(0.0, 0.06, 0.0), thick=0.028, up=Vector((1, 0, 0)))
        catmull_tube(
            body,
            [Vector((0.0, hy - 0.075, hz - head_r[2] * 0.72)), Vector((0.0, hy - 0.185, hz - head_r[2] * 0.82)), Vector((0.0, hy - 0.235, hz - head_r[2] * 1.18))],
            [(0.050, 0.044), (0.030, 0.028), (0.005, 0.006)],
            segs=6,
            samples=2,
            pal_fn="beak",
            cap_start="beak",
            cap_end="beak",
        )

    # --- body: plump warm-brown & cream ruffled songbird body with layered chest/collar feathers
    body.tag = "body"
    hip_z, top_z = 0.24, 0.56
    torso = core.Sec(
        [
            (0.13, 0.06, 0.11, 0.11, 0.12),
            (0.22, 0.05, 0.195, 0.175, 0.190),
            (0.34, 0.02, 0.230, 0.205, 0.220),
            (0.46, -0.03, 0.190, 0.170, 0.180),
            (top_z, -0.07, 0.120, 0.110, 0.120),
        ],
        pf=0.92,
        pb=1.0,
    )
    n = 14
    zs = [float(z) for z in [0.13 + (top_z - 0.13) * k / 9 for k in range(10)]]
    _sec_torso(body, torso, n, zs, _belly_fn(zs, n, [(0.13, 0.0), (0.20, 0.62), (0.34, 0.90), (0.48, 0.78), (0.56, 0.46)], "hi", "main"), "main", "main")
    # Layered chest/collar feathers seated around upper torso/neck
    fluffy_collar(body, (0.0, -0.045, 0.505), 0.148, 0.138, "hi", "main", plumes=8, plume_len=0.115, flare=1.18, droop=-0.105)
    fluffy_collar(body, (0.0, -0.065, 0.550), 0.118, 0.112, "main", "dark", plumes=5, plume_len=0.095, flare=1.15, droop=-0.085)

    # --- wider jagged red-brown layered primary/secondary wings seated cleanly into torso sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        feathered_wing(
            body, side, tag,
            sh=(0.135, 0.01, 0.44), el=(0.32, 0.06, 0.53), wr=(0.52, 0.13, 0.65), tp=(0.70, 0.22, 0.76),
            chord=(0.0, 1.0, -0.32),
            pal_cov="wing", pal_sec="wing", pal_pri="wing", pal_under="dark", pal_edge="hi",
            n_cov=5, n_sec=5, n_pri=6, cov_len=0.16, sec_len=0.33, pri_len=0.44, fw=0.102, thick=0.022,
        )

    # --- fanned brown tail
    tail_fan(body, (0.0, 0.14, 0.27), 6, 32, 0.37, 0.082, 0.19, ["main", "dark", "main", "dark", "main", "dark"])

    # --- sturdy perched bird legs with feathered pantaloons & talons
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            body.sphere((0.095 * side, 0.01, 0.235), 0.090, 0.094, 0.092, "main", segs=9, rings=5)
        biped_leg(body, side, tag, 0.095, 0.21, 0.044, 0.024, "leg", "leg", pal_claw="claw", claw_count=3, foot_size=(0.122, 0.160, 0.044))

    bones = [
        ("Root", None, (0.0, 0.05, 0.12), (0.0, 0.05, hip_z)),
        ("Body", "Root", (0.0, 0.05, hip_z), (0.0, -0.07, top_z)),
        ("Head", "Body", (0.0, -0.07, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.27), (0.0, 0.50, 0.20)),
        ("Arm.L", "Body", (0.135, 0.01, 0.44), (0.70, 0.22, 0.76)),
        ("Arm.R", "Body", (-0.135, 0.01, 0.44), (-0.70, 0.22, 0.76)),
        ("Leg.L", "Root", (0.095, 0.0, hip_z), (0.095, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.095, 0.0, hip_z), (-0.095, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


# ======================================================================================
# FEAROW  (#022) - forward-curving raptor neck, lush cream neck-mane, crimson crown comb, long beak
# ======================================================================================
def build_fearowjoe(spec: dict):
    head_c = (0.0, -0.28, 1.14)
    head_r = (0.140, 0.136, 0.126)
    col, mat_pal, body, pal = _setup(spec, {"leg": "#cb9ea7", "claw": "#f3ecdc", "beak": "#e6c4b4"}, head_c, head_r, (0.80, 0.76))
    hx, hy, hz = head_c

    # --- head: sharper crimson crown comb rooted deeply in head + longer curved raptor beak
    body.tag = "head"
    with mat_slot(body, "gloss"):
        for dx, ln, lean, w in (
            (0.0, 0.40, 0.20, 0.124),
            (0.044, 0.35, 0.42, 0.110),
            (-0.044, 0.35, 0.42, 0.110),
            (0.082, 0.28, 0.66, 0.096),
            (-0.082, 0.28, 0.66, 0.096),
            (0.0, 0.30, 0.88, 0.102),
            (0.0, 0.22, 1.12, 0.088),
        ):
            b = Vector((dx * 0.60, hy + 0.015 + 0.03 * abs(dx), hz + head_r[2] * 0.62))
            d = Vector((dx * 1.05, 0.35 + lean, 0.95))
            feather(body, b, d, ln, w, "crest", "dark", bend=(0.0, 0.09, 0.0), thick=0.026, up=Vector((1, 0, 0)))
        # Longer curved raptor beak rooted cleanly below chin, jutting forward and hooking down
        b_root = Vector((0.0, hy - 0.035, hz - head_r[2] * 0.72))
        b_mid = Vector((0.0, hy - 0.28, hz - head_r[2] * 0.88))
        b_tip = Vector((0.0, hy - 0.48, hz - head_r[2] * 1.56))
        catmull_tube(
            body,
            [b_root, b_mid, b_tip],
            [(0.056, 0.048), (0.032, 0.026), (0.004, 0.005)],
            segs=7,
            samples=2,
            pal_fn="beak",
            cap_start="beak",
            cap_end="beak",
        )

    # --- sleeker rich-brown raptor torso
    body.tag = "body"
    hip_z, top_z = 0.44, 0.84
    torso = core.Sec(
        [
            (0.33, 0.08, 0.125, 0.110, 0.130),
            (0.45, 0.05, 0.190, 0.165, 0.185),
            (0.60, 0.01, 0.205, 0.178, 0.195),
            (0.74, -0.05, 0.155, 0.135, 0.148),
            (top_z, -0.08, 0.096, 0.088, 0.098),
        ],
        pf=0.90,
        pb=1.0,
    )
    n = 14
    zs = [0.33 + (top_z - 0.33) * k / 9 for k in range(10)]
    _sec_torso(body, torso, n, zs, lambda k, i: "dark" if (k <= 2 and math.sin(-math.pi / 2 + 2.0 * math.pi * (i + 0.5) / n) < 0) else "main", "main", "main")

    # --- sleeker forward-curving raptor neck, seated deeply into torso & head
    catmull_tube(
        body,
        [(0.0, -0.06, 0.76), (0.0, -0.03, 0.88), (0.0, -0.09, 0.99), (0.0, -0.19, 1.06), (0.0, -0.27, 1.10)],
        [(0.088, 0.084), (0.070, 0.068), (0.058, 0.056), (0.052, 0.050), (0.054, 0.052)],
        segs=10,
        samples=3,
        pal_fn="main",
        cap_start="main",
        cap_end="main",
    )
    # Lush layered jagged cream neck-mane feathers seated around the collar
    fluffy_collar(body, (0.0, -0.068, 0.835), 0.135, 0.125, "hi", "wing", plumes=9, plume_len=0.205, flare=1.22, droop=-0.14)
    fluffy_collar(body, (0.0, -0.065, 0.935), 0.096, 0.090, "hi", "hi", plumes=7, plume_len=0.155, flare=1.22, droop=-0.09)

    # --- sweeping multi-tiered brown/tan wings seated cleanly in sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        feathered_wing(
            body, side, tag,
            sh=(0.125, 0.04, 0.77), el=(0.38, 0.09, 1.02), wr=(0.65, 0.16, 1.24), tp=(0.92, 0.27, 1.38),
            chord=(0.0, 1.0, -0.34),
            pal_cov="main", pal_sec="dark", pal_pri="main", pal_under="dark", pal_edge="hi",
            n_cov=6, n_sec=5, n_pri=6, cov_len=0.27, sec_len=0.50, pri_len=0.68, fw=0.146, thick=0.022,
        )

    # --- wider fanned tail feathers
    tail_fan(body, (0.0, 0.14, 0.48), 6, 28, 0.54, 0.118, 0.15, ["main", "wing", "dark", "main", "dark", "wing"])

    # --- sleeker feathered bird thighs tapering to slender raptor ankles & 3-toed talons
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hip = Vector((0.105 * side, 0.02, 0.44))
        hock = Vector((0.115 * side, 0.05, 0.24))
        ank = Vector((0.110 * side, -0.02, 0.05))
        with mat_slot(body, "matte"):
            body.limb(
                [(hip, 0.088, 0.094), (hip.lerp(hock, 0.6), 0.066, 0.070), (hock, 0.038, 0.040)],
                "main",
                segs=8,
                cap_start="main",
                cap_end="main",
            )
            body.limb(
                [(hock, 0.028, 0.028), (ank, 0.022, 0.024)],
                "leg",
                segs=7,
                cap_start="leg",
                cap_end="leg",
            )
            arched_paw(body, 0.110 * side, -0.075, 0.0, 0.095, 0.175, 0.042, "leg", pal_claw="claw", claw_count=3, claw_len=0.052, claw_r=0.014)

    bones = [
        ("Root", None, (0.0, 0.05, 0.22), (0.0, 0.05, hip_z)),
        ("Body", "Root", (0.0, 0.05, hip_z), (0.0, -0.08, top_z)),
        ("Head", "Body", (0.0, -0.08, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.48), (0.0, 0.66, 0.38)),
        ("Arm.L", "Body", (0.125, 0.04, 0.77), (0.92, 0.27, 1.38)),
        ("Arm.R", "Body", (-0.125, 0.04, 0.77), (-0.92, 0.27, 1.38)),
        ("Leg.L", "Root", (0.105, 0.02, hip_z), (0.110, -0.02, 0.02)),
        ("Leg.R", "Root", (-0.105, 0.02, hip_z), (-0.110, -0.02, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_ekans_b1b(spec: dict):
    """Custom builder for Ekans (#023): grounded coiled serpent with yellow ventral underside, neck-ring collar, rattle & tongue/fang hint."""
    head_c = (0.0, -0.08, 0.78)
    head_r = (0.152, 0.148, 0.132)
    col, mat_pal, body, pal = _setup(
        spec,
        {"band_dk": "#683d7f", "rattle_dk": "#c29b2c", "tongue": "#e05a78"},
        head_c,
        head_r,
        scale=(0.80, 0.76),
    )
    V = Vector

    def _oriented_tube(ctrl, radii, ventral_vec, segs, samples, pal_fn, cap_start="main", cap_end="main"):
        pts = core.catmull([V(p) for p in ctrl], samples=samples)
        rv = core.catmull(
            [V((r[0], r[1], 0.0)) if isinstance(r, (tuple, list)) else V((r, r, 0.0)) for r in radii],
            samples=samples,
        )
        m = len(pts)
        rings = []
        for i, (p, r) in enumerate(zip(pts, rv)):
            tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
            if tan.length < 1e-6:
                tan = V((0.0, 0.0, 1.0))
            else:
                tan.normalize()
            d = ventral_vec - tan * ventral_vec.dot(tan)
            if d.length < 1e-4:
                d = V((0.0, -1.0, 0.0)) - tan * V((0.0, -1.0, 0.0)).dot(tan)
            d.normalize()
            lat = tan.cross(d).normalized()
            rx, ry = max(1e-3, r.x), max(1e-3, r.y)
            ring = [p + d * (ry * math.cos(2 * math.pi * k / segs)) + lat * (rx * math.sin(2 * math.pi * k / segs)) for k in range(segs)]
            rings.append(ring)
        return body.loft(rings, pal_fn, cap_start=cap_start, cap_end=cap_end), pts

    segs = 14
    ventral_set = core.ring_front_set(segs, 3)

    with mat_slot(body, "matte"):
        # Plump double-stacked horizontal ground coils matching Gen-1 Ekans silhouette
        # Centered symmetrically across the front (-Y) before rising into the neck behind!
        body.tag = "root"
        coil_ctrl = [
            V((0.36, 0.06, 0.14)),
            V((0.29, -0.18, 0.105)),
            V((0.00, -0.31, 0.105)),
            V((-0.29, -0.18, 0.105)),
            V((-0.30, 0.12, 0.120)),
            V((0.00, 0.28, 0.155)),
            V((0.22, 0.10, 0.215)),
            V((0.16, -0.15, 0.245)),
            V((0.00, -0.22, 0.255)),
            V((-0.16, -0.14, 0.265)),
            V((-0.18, 0.06, 0.295)),
            V((0.00, 0.12, 0.340)),
        ]
        coil_rads = [
            (0.068, 0.064),
            (0.098, 0.092),
            (0.114, 0.106),
            (0.120, 0.112),
            (0.124, 0.116),
            (0.124, 0.116),
            (0.116, 0.108),
            (0.110, 0.102),
            (0.108, 0.100),
            (0.106, 0.098),
            (0.104, 0.096),
            (0.104, 0.096),
        ]
        _oriented_tube(
            coil_ctrl,
            coil_rads,
            V((0.0, 0.0, -1.0)),
            segs=segs,
            samples=3,
            pal_fn=lambda k, i: "hi" if i in ventral_set else "main",
            cap_start="main",
            cap_end="main",
        )
        # Rounded joint sphere bridging coil top into rising neck so rotation stays seamless
        body.sphere((0.0, 0.12, 0.340), 0.106, 0.100, 0.098, "main", segs=12, rings=7)

        # Prominent upward-curling golden segmented tail rattle on the +X flank (tightly locked beads)
        body.tag = "tail"
        rattle_pts = [
            V((0.36, 0.06, 0.14)),
            V((0.40, 0.08, 0.22)),
            V((0.42, 0.09, 0.30)),
            V((0.41, 0.09, 0.375)),
            V((0.385, 0.085, 0.440)),
            V((0.355, 0.080, 0.492)),
        ]
        rattle_r = [0.064, 0.066, 0.060, 0.052, 0.044, 0.032]
        body.cone((0.32, 0.05, 0.12), (0.39, 0.08, 0.20), (0.066, 0.062), "main", segs=10, r_tip=0.054)
        for idx, (rp, rr) in enumerate(zip(rattle_pts[1:], rattle_r[1:])):
            pal_r = "hi" if idx % 2 == 0 else "rattle_dk"
            body.sphere(rp, rr, rr, rr * 1.15, pal_r, segs=10, rings=6)

        # Graceful S-curved rising neck (centered at x=0 for strict L-R symmetry) + yellow neck collar & belly
        body.tag = "body"
        neck_ctrl = [
            V((0.0, 0.12, 0.335)),
            V((0.0, 0.14, 0.46)),
            V((0.0, 0.08, 0.58)),
            V((0.0, -0.01, 0.68)),
            V((0.0, -0.07, 0.76)),
        ]
        neck_rads = [(0.106, 0.098), (0.104, 0.096), (0.100, 0.092), (0.096, 0.090), (0.094, 0.088)]
        # Strictly symmetric front quads for segs=14 centered on k=0: {12, 13, 0, 1}
        neck_front_quads = {segs - 2, segs - 1, 0, 1}

        def _neck_pal(k, i):
            if k in (4, 5):
                return "hi"
            if i in neck_front_quads:
                return "hi"
            return "main"

        _oriented_tube(
            neck_ctrl,
            neck_rads,
            V((0.0, -1.0, 0.0)),
            segs=segs,
            samples=3,
            pal_fn=_neck_pal,
            cap_start="main",
            cap_end="main",
        )

    # Head details below Joe's face: sculpted purple viper jaw rim, fangs & forked tongue
    body.tag = "head"
    with mat_slot(body, "matte"):
        body.sphere((0.0, -0.145, 0.685), 0.122, 0.098, 0.052, "main", segs=12, rings=6)
        body.cone((0.0, -0.20, 0.665), (0.0, -0.285, 0.635), (0.018, 0.009), "tongue", segs=5, r_tip=0.007)
        for side in (1, -1):
            body.cone((0.008 * side, -0.268, 0.640), (0.024 * side, -0.308, 0.625), (0.009, 0.006), "tongue", segs=5, r_tip=0.002)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((0.038 * side, -0.208, 0.672), (0.036 * side, -0.218, 0.638), (0.011, 0.009), "horn", segs=5, r_tip=0.003)

    bones = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.12, 0.34), (0.0, -0.02, 0.68)),
        ("Head", "Body", (0.0, -0.02, 0.68), (0.0, -0.08, 0.92)),
        ("Tail", "Root", (0.36, 0.06, 0.14), (0.41, 0.09, 0.50)),
        ("Arm.L", "Body", (0.08, 0.0, 0.54), (0.18, 0.0, 0.58)),
        ("Arm.R", "Body", (-0.08, 0.0, 0.54), (-0.18, 0.0, 0.58)),
        ("Leg.L", "Root", (0.14, 0.0, 0.12), (0.24, -0.04, 0.08)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.12), (-0.24, -0.04, 0.08)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="serpent",
        face_target=head_c,
        weight_overrides={
            "body": lambda co: {"Root": 1.0 - core.smooth(0.33, 0.50, co.z), "Body": core.smooth(0.33, 0.50, co.z)},
        },
    )


def build_arbokjoe(spec: dict):
    head_c = (0.0, -0.11, 0.82)
    head_r = (0.160, 0.145, 0.140)
    col, mat_pal, body, pal = _setup(
        spec,
        {"hood_rim": "#482268", "eye_gold": "#f7d646", "eye_red": "#dc2632", "eye_blk": "#161220"},
        head_c,
        head_r,
        scale=(0.78, 0.74),
    )
    V = Vector
    # Thicker smoothly interlocking 2-tier coiled violet-purple serpent rings
    body.tag = "root"
    coil_pts = [
        V((0.06, 0.36, 0.11)),
        V((0.37, 0.22, 0.12)),
        V((0.36, -0.16, 0.13)),
        V((-0.14, -0.29, 0.14)),
        V((-0.34, 0.04, 0.17)),
        V((-0.14, 0.26, 0.25)),
        V((-0.06, 0.18, 0.31)),
    ]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            coil_pts,
            [
                (0.056, 0.052),
                (0.098, 0.090),
                (0.136, 0.124),
                (0.162, 0.148),
                (0.178, 0.162),
                (0.182, 0.166),
                (0.168, 0.154),
            ],
            segs=12,
            samples=3,
            pal_fn=lambda k, i: "dark" if (k % 3 == 0) else "main",
            cap_start="dark",
            cap_end="main",
        )
        # Rounded joint spheres bridging coil top into rising neck so animated-connectivity stays seamless
        body.sphere((-0.13, 0.24, 0.25), 0.174, 0.162, 0.156, "main", segs=10, rings=6)
        body.sphere((-0.06, 0.18, 0.31), 0.165, 0.152, 0.148, "main", segs=10, rings=6)
        # Curved tapered tail-tip extension starting deep inside outer coil end (zero bone-seam gap)
        body.tag = "tail"
        catmull_tube(
            body,
            [V((0.12, 0.33, 0.11)), V((0.02, 0.40, 0.11)), V((-0.16, 0.47, 0.14)), V((-0.26, 0.44, 0.23))],
            [(0.068, 0.062), (0.054, 0.050), (0.036, 0.034), (0.014, 0.014)],
            segs=8,
            samples=2,
            pal_fn=lambda k, i: "dark" if k == 2 else "main",
            cap_start="main",
            cap_end="main",
        )
        body.tag = "body"
        # Upright rising neck/torso overlapping deep into the coil top, with integrated belly scutes
        neck_pts = [
            V((-0.08, 0.20, 0.24)),
            V((-0.03, 0.14, 0.39)),
            V((0.0, 0.06, 0.56)),
            V((0.0, -0.04, 0.74)),
            V((0.0, -0.08, 0.82)),
        ]
        catmull_tube(
            body,
            neck_pts,
            [(0.166, 0.152), (0.152, 0.136), (0.136, 0.120), (0.118, 0.104), (0.106, 0.096)],
            segs=10,
            samples=2,
            pal_fn=lambda k, i: "hi" if i in (1, 2, 3) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=V((0.0, -1.0, 0.0)),
        )

        # HUGE, wide, fiercely flared royal-purple cobra hood framing Joe's face cleanly (zero face clip)
        def _hood_ring(z_c: float, y_c: float, half_w: float, thick: float, cup: float):
            return [
                V((0.0, y_c - thick * 0.52, z_c)),
                V((half_w * 0.46, y_c - thick * 0.46 - cup * 0.34, z_c + 0.01)),
                V((half_w * 0.84, y_c - thick * 0.18 - cup * 0.82, z_c + 0.02)),
                V((half_w, y_c - cup, z_c + 0.025)),
                V((half_w * 0.84, y_c + thick * 0.52 - cup * 0.50, z_c + 0.02)),
                V((0.0, y_c + thick * 0.72, z_c)),
                V((-half_w * 0.84, y_c + thick * 0.52 - cup * 0.50, z_c + 0.02)),
                V((-half_w, y_c - cup, z_c + 0.025)),
                V((-half_w * 0.84, y_c - thick * 0.18 - cup * 0.82, z_c + 0.02)),
                V((-half_w * 0.46, y_c - thick * 0.46 - cup * 0.34, z_c + 0.01)),
            ]

        hood_rings = [
            _hood_ring(0.36, 0.14, 0.165, 0.125, 0.00),
            _hood_ring(0.49, 0.09, 0.385, 0.115, 0.045),
            _hood_ring(0.63, 0.04, 0.595, 0.105, 0.085),
            _hood_ring(0.77, 0.03, 0.615, 0.098, 0.095),
            _hood_ring(0.91, 0.04, 0.445, 0.088, 0.065),
            _hood_ring(1.04, 0.06, 0.185, 0.072, 0.025),
        ]
        body.loft(hood_rings, lambda k, i: "hood_rim" if i in (2, 3, 6, 7) else "main", cap_start="main", cap_end="main")

        # Bold strictly symmetric crimson-and-gold fierce cobra eyespot pattern sculpted across front hood
        for side in (1, -1):
            eye_c = V((0.268 * side, -0.052, 0.625))
            body.sphere(eye_c, 0.146, 0.026, 0.104, "eye_blk", segs=12, rings=5)
            body.sphere(eye_c + V((0.0, -0.015, 0.0)), 0.116, 0.022, 0.078, "eye_red", segs=10, rings=4)
            # Fierce slanted golden inner pupil-crescent
            body.sphere(eye_c + V((-0.022 * side, -0.026, 0.012)), 0.056, 0.018, 0.048, "eye_gold", segs=8, rings=4)
            # Angry black brow-bar arching sharply above each eyespot
            brow_pts = [
                V((0.125 * side, -0.026, 0.728)),
                V((0.255 * side, -0.054, 0.758)),
                V((0.395 * side, -0.090, 0.725)),
                V((0.375 * side, -0.086, 0.702)),
                V((0.250 * side, -0.050, 0.732)),
                V((0.130 * side, -0.024, 0.706)),
            ]
            body.bevel_plate(brow_pts, V((0.0, -0.016, 0.0)), "eye_blk", "eye_blk", "eye_blk", bevel=0.18)

        # Bold symmetric forked trident hood crest between/above eye-spots
        for side in (1, -1):
            crest_pts = [
                V((0.0, -0.022, 0.660)),
                V((0.062 * side, -0.032, 0.705)),
                V((0.135 * side, -0.046, 0.745)),
                V((0.112 * side, -0.042, 0.762)),
                V((0.050 * side, -0.028, 0.722)),
                V((0.0, -0.022, 0.686)),
            ]
            body.bevel_plate(crest_pts, V((0.0, -0.014, 0.0)), "eye_blk", "eye_blk", "eye_blk", bevel=0.20)

        # Bold black cobra smile-chevron on lower hood below the eye-spots
        chev_pts = [
            V((-0.32, -0.072, 0.548)),
            V((-0.15, -0.036, 0.495)),
            V((0.00, -0.022, 0.466)),
            V((0.15, -0.036, 0.495)),
            V((0.32, -0.072, 0.548)),
            V((0.17, -0.032, 0.542)),
            V((0.00, -0.018, 0.522)),
            V((-0.17, -0.032, 0.542)),
        ]
        body.bevel_plate(chev_pts, V((0.0, -0.016, 0.0)), "eye_blk", "eye_blk", "eye_blk", bevel=0.22)

    bones = [
        ("Root", None, (0.0, 0.10, 0.08), (0.0, 0.14, 0.24)),
        ("Body", "Root", (-0.04, 0.16, 0.36), (0.0, -0.02, 0.68)),
        ("Head", "Body", (0.0, -0.02, 0.68), (0.0, -0.11, 0.98)),
        ("Tail", "Root", (0.02, 0.33, 0.11), (-0.26, 0.41, 0.22)),
        ("Arm.L", "Body", (0.20, 0.02, 0.72), (0.48, 0.0, 0.80)),
        ("Arm.R", "Body", (-0.20, 0.02, 0.72), (-0.48, 0.0, 0.80)),
        ("Leg.L", "Root", (0.14, 0.0, 0.12), (0.24, -0.04, 0.08)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.12), (-0.24, -0.04, 0.08)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="serpent",
        face_target=head_c,
        weight_overrides={
            "body": lambda co: {"Root": 1.0 - core.smooth(0.36, 0.48, co.z), "Body": core.smooth(0.36, 0.48, co.z)},
        },
    )


def build_sandshrewjoe(spec: dict):
    head_c = (0.0, -0.115, 0.56)
    head_r = (0.195, 0.185, 0.168)
    col, mat_pal, body, pal = _setup(
        spec,
        {"brick": "#e6c65a", "brick_dk": "#cca338", "seam": "#8a6b20", "ear_in": "#f2ead4"},
        head_c,
        head_r,
        scale=(0.82, 0.76),
    )
    V = Vector
    body.tag = "body"
    # Plump, cute, rounder pangolin-armadillo torso with smooth cream belly and arched back
    zs = [0.10, 0.17, 0.27, 0.37, 0.46, 0.53]
    sec = core.Sec(
        [
            (0.10, 0.03, 0.205, 0.180, 0.200),
            (0.17, 0.015, 0.285, 0.250, 0.275),
            (0.27, 0.00, 0.298, 0.262, 0.290),
            (0.37, -0.02, 0.265, 0.232, 0.255),
            (0.46, -0.045, 0.208, 0.184, 0.205),
            (0.53, -0.065, 0.155, 0.145, 0.155),
        ],
        pf=0.94,
        pb=1.22,
    )
    n = 18
    with mat_slot(body, "matte"):
        _sec_torso(
            body,
            sec,
            n,
            zs,
            _belly_fn(zs, n, [(0.10, 0.76), (0.27, 0.84), (0.53, 0.66)], "hi", "main"),
            cap_start="hi",
            cap_end="main",
        )

        # Solidly fused, subtly beveled brick-scale dorsal armor segments on back (zero floating)
        brick_rows = [
            (0.16, 0.24, 7, 0.0),
            (0.24, 0.33, 8, 0.5),
            (0.33, 0.41, 7, 0.0),
            (0.41, 0.48, 6, 0.5),
        ]
        for row_idx, (z0, z1, count, phase) in enumerate(brick_rows):
            phi_span = math.radians(196.0)
            d_phi = phi_span / count
            phi_start = math.pi - 0.5 * phi_span
            for bi in range(count):
                p0 = phi_start + (bi + phase * 0.4 - 0.06) * d_phi
                p1 = phi_start + (bi + 1.0 + phase * 0.4 + 0.06) * d_phi
                if p0 < math.radians(82.0) or p1 > math.radians(278.0):
                    continue
                pm = 0.5 * (p0 + p1)
                # Map phi (0 = front -Y, pi = back +Y) to Sec ring angle th = -pi/2 + phi
                pts_outer = []
                for zz, pp in ((z0 + 0.004, p0), (z0 + 0.004, p1), (z1 - 0.004, p1), (z1 - 0.004, p0)):
                    th = -math.pi / 2.0 + pp
                    pts_outer.append(sec.pt(th, zz, grow=-0.006))
                n_mid = V((math.cos(-math.pi / 2.0 + pm), math.sin(-math.pi / 2.0 + pm), 0.12)).normalized()
                b_pal = "brick" if (row_idx + bi) % 2 == 0 else "brick_dk"
                body.bevel_plate(pts_outer, n_mid * 0.022, b_pal, "seam", "seam", bevel=0.16)

        # Subtle brick-scale cap on back/crown of head (strictly behind Joe's face)
        body.tag = "head"
        for h_idx, (hz0, hz1, p0_deg, p1_deg) in enumerate((
            (0.56, 0.64, 118.0, 160.0),
            (0.56, 0.64, 160.0, 200.0),
            (0.56, 0.64, 200.0, 242.0),
            (0.64, 0.70, 135.0, 180.0),
            (0.64, 0.70, 180.0, 225.0),
        )):
            pts_h = []
            for zz, p_deg in ((hz0, p0_deg), (hz0, p1_deg), (hz1, p1_deg), (hz1, p0_deg)):
                th = -math.pi / 2.0 + math.radians(p_deg)
                dz_n = (zz - head_c[2]) / head_r[2]
                r_xy = math.sqrt(max(0.15, 1.0 - dz_n * dz_n))
                p_surf = V((
                    head_c[0] + head_r[0] * r_xy * math.cos(th),
                    head_c[1] + head_r[1] * r_xy * math.sin(th),
                    zz,
                ))
                n_out = V((math.cos(th), math.sin(th), dz_n * 0.6)).normalized()
                pts_h.append(p_surf - n_out * 0.008)
            pm_th = -math.pi / 2.0 + math.radians(0.5 * (p0_deg + p1_deg))
            n_mid = V((math.cos(pm_th), math.sin(pm_th), 0.35)).normalized()
            body.bevel_plate(pts_h, n_mid * 0.018, "brick" if h_idx % 2 == 0 else "brick_dk", "seam", "seam", bevel=0.16)

        # Cute pointed rooted pangolin ears hugging skull sides with pale cream inner hollows
        for side in (1, -1):
            catmull_tube(
                body,
                [V((0.115 * side, -0.075, 0.595)), V((0.195 * side, -0.055, 0.675)), V((0.255 * side, -0.035, 0.735))],
                [(0.068, 0.048), (0.048, 0.034), (0.010, 0.008)],
                segs=8,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            in_pts = [
                V((0.132 * side, -0.118, 0.612)),
                V((0.218 * side, -0.082, 0.702)),
                V((0.180 * side, -0.108, 0.605)),
            ]
            body.bevel_plate(in_pts, V((0.0, 0.020, 0.0)), "ear_in", "main", "main", bevel=0.14)

        # Seamless deltoid shoulder sockets + sturdy curved arms solidly attached with 2 white claws
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = "body"
            body.sphere((0.205 * side, -0.025, 0.405), 0.096, 0.090, 0.088, "brick", segs=10, rings=6)
            body.tag = tag
            sh = V((0.175 * side, -0.02, 0.405))
            el = V((0.295 * side, -0.115, 0.355))
            wr = V((0.215 * side, -0.275, 0.315))
            body.sphere((0.205 * side, -0.025, 0.405), 0.082, 0.078, 0.078, "brick", segs=9, rings=5)
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.082, 0.076), (0.074, 0.068), (0.060, 0.058)],
                segs=9,
                samples=2,
                pal_fn=lambda k, i: "brick" if (k // 2) % 2 == 0 else "brick_dk",
                cap_start="brick",
                cap_end="brick",
            )
            body.sphere(wr, 0.058, 0.060, 0.052, "brick", segs=9, rings=5)
            with mat_slot(body, "gloss"):
                for ci in (-0.020, 0.020):
                    c_base = wr + V((ci * side, -0.036, -0.008))
                    c_tip = wr + V(((ci - 0.012) * side, -0.105, -0.030))
                    body.cone(c_base, c_tip, (0.018, 0.016), "horn", segs=7, r_tip=0.004)

        # Plump rounded hip sockets + chunky thighs + grounded 2-clawed feet
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = "body"
            body.sphere((0.165 * side, 0.01, 0.21), 0.104, 0.102, 0.094, "brick_dk", segs=10, rings=6)
            body.tag = tag
            body.sphere((0.175 * side, -0.005, 0.195), 0.102, 0.098, 0.094, "brick", segs=10, rings=6)
            biped_leg(body, side, tag, 0.165, 0.195, 0.088, 0.060, "brick_dk", "brick", pal_claw="horn", claw_count=2, foot_size=(0.116, 0.175, 0.055))

        # Thick tapering banded tail rooted deeply inside rump
        body.tag = "tail"
        catmull_tube(
            body,
            [V((0.0, 0.18, 0.18)), V((0.0, 0.42, 0.16)), V((0.0, 0.60, 0.25)), V((0.0, 0.66, 0.37))],
            [(0.125, 0.115), (0.096, 0.090), (0.064, 0.060), (0.024, 0.024)],
            segs=10,
            samples=2,
            pal_fn=lambda k, i: "brick" if (k // 2) % 2 == 0 else "brick_dk",
            cap_start="main",
            cap_end="brick_dk",
        )

    bones = [
        ("Root", None, (0.0, 0.04, 0.12), (0.0, 0.02, 0.24)),
        ("Body", "Root", (0.0, 0.02, 0.24), (0.0, -0.05, 0.49)),
        ("Head", "Body", (0.0, -0.05, 0.49), (0.0, -0.115, 0.72)),
        ("Tail", "Body", (0.0, 0.18, 0.18), (0.0, 0.66, 0.37)),
        ("Arm.L", "Body", (0.205, -0.025, 0.405), (0.215, -0.275, 0.315)),
        ("Arm.R", "Body", (-0.205, -0.025, 0.405), (-0.215, -0.275, 0.315)),
        ("Leg.L", "Root", (0.165, 0.0, 0.195), (0.165, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.165, 0.0, 0.195), (-0.165, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_sandslashjoe(spec: dict):
    head_c = (0.0, -0.11, 0.72)
    head_r = (0.176, 0.166, 0.158)
    col, mat_pal, body, pal = _setup(
        spec,
        {"quill_hi": "#bc7d42", "quill_mid": "#9a602b", "quill_dk": "#72431a"},
        head_c,
        head_r,
        scale=(0.80, 0.75),
    )
    V = Vector

    def _quill_blade(base, mid, tip, w0, t0, pal_top, pal_bot):
        """Bold, thick, smoothly curved overlapping tan-brown dorsal pangolin quill."""
        b, m, t = V(base), V(mid), V(tip)
        pts = [
            b,
            b.lerp(m, 0.35),
            m,
            m.lerp(t, 0.55),
            t,
        ]
        rads = [
            (w0 * 0.95, t0 * 0.95),
            (w0 * 1.12, t0 * 1.05),
            (w0 * 0.92, t0 * 0.85),
            (w0 * 0.50, t0 * 0.45),
            (0.010, 0.008),
        ]
        catmull_tube(
            body,
            pts,
            rads,
            segs=8,
            samples=2,
            pal_fn=lambda k, i: pal_top if i in (0, 1, 2, 7) else pal_bot,
            cap_start=pal_bot,
            cap_end=pal_top,
            up_hint=V((0.0, 0.0, 1.0)),
        )

    body.tag = "body"
    # Sleek warm-yellow pangolin torso with strictly symmetric cream belly
    zs = [0.22, 0.32, 0.45, 0.56, 0.66]
    sec = core.Sec(
        [
            (0.22, 0.04, 0.175, 0.150, 0.170),
            (0.32, 0.02, 0.238, 0.202, 0.222),
            (0.45, 0.00, 0.228, 0.192, 0.212),
            (0.56, -0.03, 0.192, 0.166, 0.182),
            (0.66, -0.07, 0.142, 0.132, 0.138),
        ],
        pf=0.92,
        pb=1.10,
    )
    n = 16
    with mat_slot(body, "matte"):
        _sec_torso(body, sec, n, zs, _belly_fn(zs, n, [(0.22, 0.74), (0.45, 0.80), (0.66, 0.60)], "hi", "main"), cap_start="hi", cap_end="main")

    # Head leaf-ears, brow crest & bold overlapping tan-brown crown quills sweeping backward
    with mat_slot(body, "matte"):
        body.tag = "head"
        for side in (1, -1):
            catmull_tube(
                body,
                [V((0.115 * side, -0.09, 0.79)), V((0.195 * side, -0.07, 0.885)), V((0.265 * side, -0.02, 0.965))],
                [(0.048, 0.032), (0.052, 0.034), (0.010, 0.008)],
                segs=8,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
        catmull_tube(
            body,
            [V((0.0, -0.145, 0.815)), V((0.0, -0.165, 0.885)), V((0.0, -0.135, 0.965))],
            [(0.044, 0.032), (0.048, 0.036), (0.010, 0.008)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

        body.sphere((0.0, -0.015, 0.745), 0.166, 0.160, 0.146, "quill_hi", segs=12, rings=7)
        # 5 bold overlapping tan-brown crown quills sweeping gracefully backward
        for b, m, t, w0, t0, pt, pb in (
            ((0.0, -0.02, 0.78), (0.0, 0.16, 0.92), (0.0, 0.36, 0.98), 0.118, 0.054, "quill_hi", "quill_dk"),
            ((0.080, -0.02, 0.76), (0.19, 0.15, 0.88), (0.31, 0.33, 0.91), 0.105, 0.048, "quill_mid", "quill_dk"),
            ((-0.080, -0.02, 0.76), (-0.19, 0.15, 0.88), (-0.31, 0.33, 0.91), 0.105, 0.048, "quill_mid", "quill_dk"),
            ((0.120, 0.01, 0.71), (0.23, 0.16, 0.79), (0.35, 0.32, 0.80), 0.094, 0.042, "quill_hi", "quill_mid"),
            ((-0.120, 0.01, 0.71), (-0.23, 0.16, 0.79), (-0.35, 0.32, 0.80), 0.094, 0.042, "quill_hi", "quill_mid"),
        ):
            _quill_blade(b, m, t, w0, t0, pt, pb)

        # Solidly rooted dorsal carapace column + 15 bold smoothly curved overlapping tan-brown quills
        body.tag = "body"
        body.limb(
            [
                ((0.0, 0.06, 0.26), 0.178, 0.148),
                ((0.0, 0.06, 0.44), 0.204, 0.168),
                ((0.0, 0.03, 0.62), 0.178, 0.148),
            ],
            "quill_mid",
            segs=12,
            cap_start="quill_dk",
            cap_end="quill_hi",
            smooth_path=False,
        )
        quill_tiers = (
            # Upper shoulder tier (5 bold overlapping backward-sweeping quills)
            ((0.0, 0.03, 0.62), (0.0, 0.26, 0.70), (0.0, 0.49, 0.72), 0.128, 0.056, "quill_hi", "quill_dk"),
            ((0.088, 0.02, 0.60), (0.22, 0.24, 0.66), (0.36, 0.43, 0.65), 0.112, 0.050, "quill_mid", "quill_dk"),
            ((-0.088, 0.02, 0.60), (-0.22, 0.24, 0.66), (-0.36, 0.43, 0.65), 0.112, 0.050, "quill_mid", "quill_dk"),
            ((0.140, 0.01, 0.54), (0.26, 0.19, 0.57), (0.37, 0.36, 0.55), 0.098, 0.044, "quill_hi", "quill_mid"),
            ((-0.140, 0.01, 0.54), (-0.26, 0.19, 0.57), (-0.37, 0.36, 0.55), 0.098, 0.044, "quill_hi", "quill_mid"),
            # Mid-back tier (5 bold overlapping backward-sweeping quills)
            ((0.0, 0.04, 0.48), (0.0, 0.28, 0.51), (0.0, 0.51, 0.49), 0.132, 0.058, "quill_mid", "quill_dk"),
            ((0.092, 0.03, 0.46), (0.22, 0.25, 0.47), (0.36, 0.44, 0.44), 0.116, 0.052, "quill_hi", "quill_dk"),
            ((-0.092, 0.03, 0.46), (-0.22, 0.25, 0.47), (-0.36, 0.44, 0.44), 0.116, 0.052, "quill_hi", "quill_dk"),
            ((0.145, 0.02, 0.41), (0.26, 0.20, 0.41), (0.37, 0.36, 0.37), 0.100, 0.044, "quill_mid", "quill_dk"),
            ((-0.145, 0.02, 0.41), (-0.26, 0.20, 0.41), (-0.37, 0.36, 0.37), 0.100, 0.044, "quill_mid", "quill_dk"),
            # Lower-back & hip tier (5 bold overlapping backward-sweeping quills)
            ((0.0, 0.05, 0.35), (0.0, 0.27, 0.34), (0.0, 0.48, 0.30), 0.122, 0.052, "quill_hi", "quill_dk"),
            ((0.082, 0.05, 0.33), (0.20, 0.23, 0.32), (0.32, 0.40, 0.28), 0.108, 0.046, "quill_mid", "quill_dk"),
            ((-0.082, 0.05, 0.33), (-0.20, 0.23, 0.32), (-0.32, 0.40, 0.28), 0.108, 0.046, "quill_mid", "quill_dk"),
            ((0.125, 0.04, 0.29), (0.23, 0.20, 0.27), (0.33, 0.34, 0.23), 0.092, 0.040, "quill_hi", "quill_mid"),
            ((-0.125, 0.04, 0.29), (-0.23, 0.20, 0.27), (-0.33, 0.34, 0.23), 0.092, 0.040, "quill_hi", "quill_mid"),
        )
        for b, m, t, w0, t0, pt, pb in quill_tiers:
            _quill_blade(b, m, t, w0, t0, pt, pb)

    # Seamless deltoid shoulders, muscular forearms & HUGE thick curved twin white digging scythe-claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.175 * side, -0.02, 0.54), 0.090, 0.088, 0.086, "main", segs=9, rings=5)
        body.tag = tag
        sh = V((0.140 * side, -0.015, 0.54))
        el = V((0.285 * side, -0.11, 0.465))
        wr = V((0.255 * side, -0.27, 0.435))
        with mat_slot(body, "matte"):
            body.sphere((0.175 * side, -0.02, 0.54), 0.078, 0.074, 0.074, "main", segs=8, rings=5)
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.072, 0.068), (0.078, 0.074), (0.068, 0.066)],
                segs=8,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(wr, 0.066, 0.064, 0.060, "main", segs=8, rings=5)
        with mat_slot(body, "gloss"):
            for c_off in (-0.032, 0.032):
                catmull_tube(
                    body,
                    [
                        wr + V((c_off, 0.02, 0.0)),
                        wr + V((c_off * 0.9, -0.16, 0.015)),
                        wr + V((c_off * 0.75, -0.30, -0.055)),
                        wr + V((c_off * 0.55, -0.38, -0.165)),
                    ],
                    [(0.026, 0.052), (0.024, 0.048), (0.015, 0.028), (0.005, 0.006)],
                    segs=6,
                    samples=2,
                    pal_fn=lambda k, i: "hi" if i in (0, 5) else "horn",
                    cap_start="horn",
                    cap_end="hi",
                )

    # Muscular hip sockets + upper thighs + 2-clawed grounded feet with long gleaming white digging claws
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.140 * side, 0.01, 0.27), 0.098, 0.098, 0.092, "main", segs=9, rings=5)
        body.tag = tag
        body.sphere((0.160 * side, -0.01, 0.255), 0.098, 0.100, 0.094, "main", segs=9, rings=5)
        biped_leg(body, side, tag, 0.150, 0.255, 0.084, 0.056, "main", "main", pal_claw="horn", claw_count=2, foot_size=(0.118, 0.195, 0.058))
        with mat_slot(body, "gloss"):
            for fc in (-0.036, 0.036):
                catmull_tube(
                    body,
                    [
                        V((0.150 * side + fc, -0.125, 0.032)),
                        V((0.150 * side + fc * 0.9, -0.215, 0.024)),
                        V((0.150 * side + fc * 0.75, -0.285, 0.008)),
                    ],
                    [(0.020, 0.024), (0.016, 0.018), (0.004, 0.005)],
                    segs=6,
                    samples=2,
                    pal_fn="hi",
                    cap_start="horn",
                    cap_end="hi",
                )

    # Thick pointed sandy tail rooted deeply inside rump
    body.tag = "tail"
    catmull_tube(
        body,
        [V((0.0, 0.15, 0.25)), V((0.0, 0.37, 0.20)), V((0.0, 0.56, 0.24))],
        [(0.096, 0.090), (0.064, 0.060), (0.018, 0.018)],
        segs=7,
        samples=2,
        pal_fn="main",
        cap_start="main",
        cap_end="dark",
    )

    bones = [
        ("Root", None, (0.0, 0.04, 0.18), (0.0, 0.02, 0.30)),
        ("Body", "Root", (0.0, 0.02, 0.30), (0.0, -0.04, 0.64)),
        ("Head", "Body", (0.0, -0.04, 0.64), (0.0, -0.10, 0.88)),
        ("Tail", "Body", (0.0, 0.15, 0.25), (0.0, 0.56, 0.24)),
        ("Arm.L", "Body", (0.185, -0.02, 0.54), (0.265, -0.27, 0.435)),
        ("Arm.R", "Body", (-0.185, -0.02, 0.54), (-0.265, -0.27, 0.435)),
        ("Leg.L", "Root", (0.150, 0.0, 0.255), (0.150, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.150, 0.0, 0.255), (-0.150, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def _build_nido_kaiju(spec: dict, is_king: bool):
    head_c = (0.0, -0.10, 0.90 if not is_king else 0.92)
    head_r = (0.215, 0.195, 0.185) if not is_king else (0.225, 0.205, 0.192)
    col, mat_pal, body, pal = _setup(spec, {"belly": "#f3e5c5", "belly_seam": "#cbb896", "ear_in": "#3b6e6c" if is_king else "#6e5648"}, head_c, head_r, scale=(0.82, 0.76))
    V = Vector
    body.tag = "body"
    # Differentiated kaiju silhouettes:
    # - Nidoqueen: heavier pear-shaped armored blue silhouette with sculpted cream chest-plates & segmented lower-belly armor
    # - Nidoking: broader mighty muscular purple-violet silhouette with segmented cream chest/rib armor
    if is_king:
        zs = [0.22, 0.29, 0.36, 0.43, 0.50, 0.57, 0.64, 0.71, 0.80]
        sec = core.Sec(
            [
                (0.22, 0.04, 0.30, 0.24, 0.25),
                (0.36, 0.01, 0.37, 0.28, 0.29),
                (0.50, 0.00, 0.34, 0.25, 0.26),
                (0.65, -0.02, 0.35, 0.26, 0.25),
                (0.80, -0.05, 0.19, 0.16, 0.17),
            ],
            pf=0.90,
            pb=1.10,
        )
    else:
        zs = [0.22, 0.29, 0.36, 0.43, 0.50, 0.57, 0.65, 0.73, 0.80]
        sec = core.Sec(
            [
                (0.22, 0.04, 0.32, 0.25, 0.26),
                (0.36, 0.01, 0.41, 0.30, 0.31),
                (0.50, 0.00, 0.31, 0.23, 0.25),
                (0.65, -0.02, 0.28, 0.22, 0.23),
                (0.80, -0.05, 0.17, 0.15, 0.16),
            ],
            pf=0.88,
            pb=1.12,
        )
    n = 24

    def _nido_pal(k: int, i: int) -> str:
        th = -math.pi / 2 + 2.0 * math.pi * (i + 0.5) / n
        if math.sin(th) >= 0:
            return "main"
        ac = abs(math.cos(th))
        if is_king:
            # Nidoking: broad strictly symmetric segmented cream chest/rib armor
            bw = (0.62, 0.76, 0.78, 0.74, 0.78, 0.82, 0.78, 0.46)[k]
            if ac < bw:
                return "belly_seam" if k in (1, 3, 5) else "belly"
            return "main"
        # Nidoqueen: sculpted dual cream pectoral shields (k=5,6) + blue waist (k=3,4) + segmented cream lower-belly armor (k=0,1,2)
        if k in (5, 6):
            if 0.14 <= ac < 0.74:
                return "belly"
            return "main"
        if k in (0, 1, 2):
            bw = (0.64, 0.80, 0.76)[k]
            if ac < bw:
                return "belly_seam" if k == 1 else "belly"
        return "main"

    with mat_slot(body, "matte"):
        _sec_torso(
            body,
            sec,
            n,
            zs,
            _nido_pal,
            cap_start="main",
            cap_end="main",
        )

        # Smooth sculpted cream pectoral domes on Nidoqueen (seated cleanly on front chest, zero clipping)
        if not is_king:
            for side in (1, -1):
                body.sphere((0.128 * side, -0.195, 0.605), 0.105, 0.068, 0.092, "belly", segs=10, rings=6)

        # Spiked dorsal ridge along spine rooted firmly inside torso back
        spine_pts = (
            ((0.77, 0.09, 0.25), (0.66, 0.12, 0.28), (0.55, 0.14, 0.28), (0.44, 0.16, 0.26), (0.33, 0.18, 0.22))
            if is_king
            else ((0.76, 0.09, 0.22), (0.62, 0.13, 0.24), (0.48, 0.16, 0.24), (0.34, 0.19, 0.21))
        )
        for pz, py, plen in spine_pts:
            body.cone((0.0, py, pz), (0.0, py + plen, pz + 0.07), (0.056 if is_king else 0.052, 0.076 if is_king else 0.072), "dark", segs=5, r_tip=0.010)

    # Bolder horned kaiju head + unified manifold cupped winged ears rooted deeply in head
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            if is_king:
                leaf_tube(
                    body,
                    [
                        V((0.10 * side, -0.05, 0.96)),
                        V((0.31 * side, 0.03, 1.16)),
                        V((0.48 * side, 0.12, 1.34)),
                    ],
                    [0.110, 0.155, 0.030],
                    [0.044, 0.040, 0.016],
                    "main",
                    "ear_in",
                    trough=0.026,
                    hint=(0.0, -0.85, 0.35),
                    segs=10,
                    samples=3,
                )
                body.cone((0.34 * side, 0.07, 1.18), (0.45 * side, 0.12, 1.36), 0.030, "main", segs=4, r_tip=0.006)
            else:
                leaf_tube(
                    body,
                    [
                        V((0.10 * side, -0.05, 0.94)),
                        V((0.30 * side, 0.04, 1.14)),
                        V((0.45 * side, 0.13, 1.29)),
                    ],
                    [0.108, 0.148, 0.032],
                    [0.044, 0.040, 0.016],
                    "main",
                    "ear_in",
                    trough=0.024,
                    hint=(0.0, -0.85, 0.35),
                    segs=10,
                    samples=3,
                )
        if is_king:
            # Bold forward-swept forehead horn above Joe's face
            body.cone(
                (0.0, -0.14, 1.07),
                (0.0, -0.40, 1.34),
                (0.076, 0.072),
                "horn",
                segs=7,
                r_tip=0.010,
            )
        else:
            # Nidoqueen has two small stubby blue crown bumps (no forehead horn)
            for side in (1, -1):
                body.cone((0.068 * side, -0.05, 1.04), (0.095 * side, -0.03, 1.15), 0.042, "main", segs=5, r_tip=0.012)

    # Powerful muscular arms + wider muscular kaiju thighs/hips + thicker ridged dinosaur tail
    arm_x = 0.29 if is_king else 0.245
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V((arm_x * side, -0.02, 0.67))
        el = V(((arm_x + 0.15) * side, -0.08, 0.56))
        wr = V(((arm_x + 0.11) * side, -0.23, 0.48))
        body.sphere(sh, 0.120 if is_king else 0.114, 0.112, 0.112, "main", segs=9, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.104, 0.098), (0.088, 0.084), (0.070, 0.066)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        arched_paw(body, wr.x, wr.y - 0.02, wr.z, 0.090, 0.108, 0.054, "main", pal_claw="horn", claw_count=3, claw_len=0.048, claw_r=0.016)

    leg_x = 0.25 if is_king else 0.24
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((leg_x * side, 0.015, 0.26), 0.132 if is_king else 0.128, 0.132, 0.128, "main", segs=9, rings=6)
        biped_leg(body, side, tag, leg_x, 0.26, 0.118 if is_king else 0.114, 0.096 if is_king else 0.092, "main", "main", pal_claw="horn", claw_count=3, foot_size=(0.158, 0.235, 0.072))

    body.tag = "tail"
    catmull_tube(
        body,
        [V((0.0, 0.20, 0.28)), V((0.0, 0.48, 0.22)), V((0.0, 0.80, 0.30)), V((0.0, 1.06, 0.49))],
        [(0.218, 0.200), (0.170, 0.156), (0.114, 0.104), (0.038, 0.038)],
        segs=10,
        samples=3,
        pal_fn=lambda k, i: "belly" if i in (0, 9) else ("dark" if k % 2 == 1 else "main"),
        cap_start="main",
        cap_end="dark",
    )
    # Dorsal dinosaur tail ridge plates
    for ty, tz, tr in ((0.44, 0.36, 0.056), (0.66, 0.37, 0.048), (0.87, 0.45, 0.038)):
        body.cone((0.0, ty, tz), (0.0, ty + 0.06, tz + 0.13), (0.036, tr), "dark", segs=4, r_tip=0.008)

    bones = [
        ("Root", None, (0.0, 0.04, 0.22), (0.0, 0.02, 0.34)),
        ("Body", "Root", (0.0, 0.02, 0.34), (0.0, -0.04, 0.78)),
        ("Head", "Body", (0.0, -0.04, 0.78), (0.0, -0.10, 1.06)),
        ("Tail", "Body", (0.0, 0.20, 0.28), (0.0, 1.02, 0.47)),
        ("Arm.L", "Body", (arm_x, -0.02, 0.67), (arm_x + 0.11, -0.23, 0.48)),
        ("Arm.R", "Body", (-arm_x, -0.02, 0.67), (-(arm_x + 0.11), -0.23, 0.48)),
        ("Leg.L", "Root", (leg_x, 0.015, 0.26), (leg_x, -0.06, 0.04)),
        ("Leg.R", "Root", (-leg_x, 0.015, 0.26), (-leg_x, -0.06, 0.04)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_nidoqueenjoe(spec: dict):
    return _build_nido_kaiju(spec, is_king=False)


def build_nidokingjoe(spec: dict):
    return _build_nido_kaiju(spec, is_king=True)


CUSTOM_BUILDERS = {
    "spearowjoe": build_spearowjoe,
    "fearowjoe": build_fearowjoe,
    "ekansjoe": build_ekans_b1b,
    "arbokjoe": build_arbokjoe,
    "sandshrewjoe": build_sandshrewjoe,
    "sandslashjoe": build_sandslashjoe,
    "nidoqueenjoe": build_nidoqueenjoe,
    "nidokingjoe": build_nidokingjoe,
}
