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

    # --- head: spiky brown ruff, crimson crest, hooked beak below chin
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        for ang in (35, 62, 90, 118, 145, 172, 200, 228):
            a = math.radians(ang)
            b = Vector((math.cos(a) * head_r[0] * 0.80, hy + math.sin(a) * head_r[1] * 0.45 + 0.02, hz + 0.02))
            d = Vector((math.cos(a) * 0.9, 0.45 + 0.50 * math.sin(a), 0.18 + (0.12 if 70 < ang < 120 else 0.0)))
            body.cone(b, b + d.normalized() * (0.17 + 0.03 * math.sin(ang)), 0.040, "main" if ang % 2 == 0 else "dark", segs=5)
    with mat_slot(body, "gloss"):
        for k, (dx, ln, lean) in enumerate(((0.0, 0.25, 0.30), (0.055, 0.21, 0.42), (-0.055, 0.21, 0.42), (0.105, 0.16, 0.50), (-0.105, 0.16, 0.50))):
            b = Vector((dx * 0.8, hy + 0.01, hz + head_r[2] * 0.82))
            d = Vector((dx * 1.1, 0.55 + lean, 0.85))
            feather(body, b, d, ln, 0.048, "wing", "dark", bend=(0.0, 0.05, 0.0), thick=0.022, up=Vector((1, 0, 0)))
        beak(body, head_c, head_r, 0.115, 0.064, 0.050, "beak", "horn", hook=0.030)

    # --- body: round, plump torso with cream belly integrated in the loft
    body.tag = "body"
    hip_z, top_z = 0.24, 0.56
    torso = core.Sec(
        [
            (0.13, 0.06, 0.10, 0.10, 0.11),
            (0.22, 0.05, 0.18, 0.16, 0.18),
            (0.34, 0.02, 0.215, 0.19, 0.21),
            (0.46, -0.03, 0.18, 0.16, 0.17),
            (top_z, -0.07, 0.115, 0.105, 0.115),
        ],
        pf=0.90,
        pb=1.0,
    )
    n = 14
    zs = [float(z) for z in [0.13 + (top_z - 0.13) * k / 8 for k in range(9)]]
    _sec_torso(body, torso, n, zs, _belly_fn(zs, n, [(0.13, 0.0), (0.20, 0.58), (0.34, 0.88), (0.48, 0.76), (0.56, 0.44)], "hi", "main"), "main", "main")

    # --- layered crimson wings, swept up & back
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        feathered_wing(
            body, side, tag,
            sh=(0.17, 0.02, 0.44), el=(0.33, 0.07, 0.55), wr=(0.50, 0.14, 0.68), tp=(0.64, 0.22, 0.80),
            chord=(0.0, 1.0, -0.30),
            pal_cov="wing", pal_sec="wing", pal_pri="wing", pal_under="dark", pal_edge="hi",
            n_cov=6, n_sec=5, n_pri=6, cov_len=0.14, sec_len=0.29, pri_len=0.38, fw=0.082,
        )

    # --- fanned brown tail
    tail_fan(body, (0.0, 0.17, 0.27), 5, 26, 0.34, 0.075, 0.20, ["main", "dark", "main", "dark", "main"])

    # --- sturdy pink legs with feathered pantaloons
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            body.sphere((0.095 * side, 0.01, 0.235), 0.085, 0.09, 0.09, "main", segs=8, rings=5)
        biped_leg(body, side, tag, 0.095, 0.21, 0.040, 0.022, "leg", "leg", pal_claw="claw", claw_count=3, foot_size=(0.115, 0.15, 0.040))

    bones = [
        ("Root", None, (0.0, 0.05, 0.12), (0.0, 0.05, hip_z)),
        ("Body", "Root", (0.0, 0.05, hip_z), (0.0, -0.07, top_z)),
        ("Head", "Body", (0.0, -0.07, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.17, 0.27), (0.0, 0.50, 0.20)),
        ("Arm.L", "Body", (0.17, 0.02, 0.44), (0.64, 0.22, 0.80)),
        ("Arm.R", "Body", (-0.17, 0.02, 0.44), (-0.64, 0.22, 0.80)),
        ("Leg.L", "Root", (0.095, 0.0, hip_z), (0.095, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.095, 0.0, hip_z), (-0.095, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


# ======================================================================================
# FEAROW  (#022) - long sinuous crane neck, ruffled cream plumage, crimson crest, long beak
# ======================================================================================
def build_fearowjoe(spec: dict):
    head_c = (0.0, -0.28, 1.14)
    head_r = (0.140, 0.136, 0.126)
    col, mat_pal, body, pal = _setup(spec, {"leg": "#cb9ea7", "claw": "#f3ecdc", "beak": "#e6c4b4"}, head_c, head_r, (0.80, 0.76))
    hx, hy, hz = head_c

    # --- head: bold jagged red head comb + sleeker curved raptor beak below chin
    body.tag = "head"
    with mat_slot(body, "gloss"):
        for dx, ln, lean, w in (
            (0.0, 0.36, 0.22, 0.095),
            (0.048, 0.32, 0.44, 0.082),
            (-0.048, 0.32, 0.44, 0.082),
            (0.088, 0.26, 0.68, 0.072),
            (-0.088, 0.26, 0.68, 0.072),
            (0.0, 0.26, 0.92, 0.075),
        ):
            b = Vector((dx * 0.65, hy + 0.02 + 0.03 * abs(dx), hz + head_r[2] * 0.75))
            d = Vector((dx * 1.1, 0.35 + lean, 0.95))
            feather(body, b, d, ln, w, "crest", "dark", bend=(0.0, 0.08, 0.0), thick=0.028, up=Vector((1, 0, 0)))
        # Sleeker elongated raptor beak rooted cleanly below chin, jutting forward and hooking down
        b_root = Vector((0.0, hy - 0.045, hz - head_r[2] * 0.78))
        b_mid = Vector((0.0, hy - 0.25, hz - head_r[2] * 0.92))
        b_tip = Vector((0.0, hy - 0.42, hz - head_r[2] * 1.46))
        catmull_tube(
            body,
            [b_root, b_mid, b_tip],
            [(0.052, 0.044), (0.030, 0.026), (0.005, 0.006)],
            segs=6,
            samples=2,
            pal_fn="beak",
            cap_start="beak",
            cap_end="beak",
        )

    # --- sleeker rich-brown raptor torso (cream ruff sits at the neck/chest)
    body.tag = "body"
    hip_z, top_z = 0.44, 0.84
    torso = core.Sec(
        [
            (0.33, 0.08, 0.12, 0.105, 0.125),
            (0.45, 0.05, 0.185, 0.160, 0.180),
            (0.60, 0.01, 0.198, 0.172, 0.190),
            (0.74, -0.05, 0.150, 0.130, 0.142),
            (top_z, -0.08, 0.092, 0.085, 0.095),
        ],
        pf=0.90,
        pb=1.0,
    )
    n = 14
    zs = [0.33 + (top_z - 0.33) * k / 9 for k in range(10)]
    _sec_torso(body, torso, n, zs, lambda k, i: "dark" if (k <= 2 and math.sin(-math.pi / 2 + 2.0 * math.pi * (i + 0.5) / n) < 0) else "main", "main", "main")

    # --- sleeker S-curved crane neck, tucked into the base of the head
    catmull_tube(
        body,
        [(0.0, -0.07, 0.78), (0.0, 0.00, 0.90), (0.0, -0.04, 1.00), (0.0, -0.15, 1.06), (0.0, -0.255, 1.08)],
        [(0.086, 0.082), (0.068, 0.066), (0.056, 0.054), (0.052, 0.050), (0.054, 0.052)],
        segs=9,
        samples=3,
        pal_fn="main",
        cap_start="main",
        cap_end="main",
    )
    # Sculpted jagged cream neck ruff plumage
    fluffy_collar(body, (0.0, -0.075, 0.855), 0.125, 0.115, "hi", "wing", plumes=14, plume_len=0.185, flare=1.20, droop=-0.13)
    fluffy_collar(body, (0.0, -0.035, 0.945), 0.088, 0.084, "hi", "hi", plumes=12, plume_len=0.145, flare=1.22, droop=-0.08)

    # --- broader rich-brown wings with layered cream trailing feathers
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        feathered_wing(
            body, side, tag,
            sh=(0.15, 0.05, 0.78), el=(0.38, 0.09, 1.00), wr=(0.62, 0.16, 1.22), tp=(0.86, 0.26, 1.36),
            chord=(0.0, 1.0, -0.34),
            pal_cov="main", pal_sec="dark", pal_pri="main", pal_under="dark", pal_edge="hi",
            n_cov=9, n_sec=8, n_pri=9, cov_len=0.25, sec_len=0.46, pri_len=0.64, fw=0.124, thick=0.022,
        )

    # --- fanned tail feathers
    tail_fan(body, (0.0, 0.16, 0.48), 7, 38, 0.50, 0.095, 0.16, ["main", "wing", "main", "dark", "main", "wing", "main"])

    # --- sleeker feathered bird thighs tapering to slender raptor ankles & 3-toed talons
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hip = Vector((0.105 * side, 0.02, 0.44))
        hock = Vector((0.115 * side, 0.05, 0.24))
        ank = Vector((0.110 * side, -0.02, 0.05))
        with mat_slot(body, "matte"):
            body.limb(
                [(hip, 0.086, 0.092), (hip.lerp(hock, 0.6), 0.064, 0.068), (hock, 0.038, 0.040)],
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
        ("Tail", "Body", (0.0, 0.16, 0.48), (0.0, 0.64, 0.38)),
        ("Arm.L", "Body", (0.15, 0.05, 0.78), (0.86, 0.26, 1.36)),
        ("Arm.R", "Body", (-0.15, 0.05, 0.78), (-0.86, 0.26, 1.36)),
        ("Leg.L", "Root", (0.105, 0.02, hip_z), (0.110, -0.02, 0.02)),
        ("Leg.R", "Root", (-0.105, 0.02, hip_z), (-0.110, -0.02, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_arbokjoe(spec: dict):
    head_c = (0.0, -0.10, 0.80)
    head_r = (0.160, 0.145, 0.140)
    col, mat_pal, body, pal = _setup(
        spec,
        {"hood_rim": "#4c2868", "eye_gold": "#f4d248", "eye_red": "#d83030", "eye_blk": "#181422"},
        head_c,
        head_r,
        scale=(0.78, 0.74),
    )
    V = Vector
    # Thick coiled serpent base rising into an upright neck
    body.tag = "tail"
    coil_pts = [
        V((0.0, 0.34, 0.10)),
        V((0.30, 0.20, 0.10)),
        V((0.28, -0.12, 0.10)),
        V((-0.12, -0.22, 0.11)),
        V((-0.26, 0.04, 0.14)),
        V((-0.12, 0.24, 0.22)),
    ]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            coil_pts,
            [(0.025, 0.025), (0.055, 0.050), (0.085, 0.078), (0.110, 0.100), (0.128, 0.115), (0.138, 0.125)],
            segs=9,
            samples=3,
            pal_fn="main",
            cap_start="dark",
            cap_end="main",
        )
        body.tag = "body"
        # Upright rising neck/torso with integrated gold belly scutes
        neck_pts = [V((-0.10, 0.22, 0.24)), V((-0.02, 0.14, 0.42)), V((0.0, 0.04, 0.60)), V((0.0, -0.06, 0.76))]
        catmull_tube(
            body,
            neck_pts,
            [(0.135, 0.125), (0.130, 0.115), (0.115, 0.100), (0.095, 0.088)],
            segs=10,
            samples=2,
            pal_fn=lambda k, i: "hi" if i in (2, 3, 7) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=V((0.0, -1.0, 0.0)),
        )

        # Tall broad VERTICAL flared cobra hood rising behind the head
        hood_rings = [
            [V((0.0, 0.04, 0.44)), V((0.12, 0.02, 0.46)), V((0.10, 0.10, 0.46)), V((0.0, 0.12, 0.44)), V((-0.10, 0.10, 0.46)), V((-0.12, 0.02, 0.46))],
            [V((0.0, 0.00, 0.60)), V((0.36, -0.02, 0.62)), V((0.32, 0.10, 0.62)), V((0.0, 0.12, 0.60)), V((-0.32, 0.10, 0.62)), V((-0.36, -0.02, 0.62))],
            [V((0.0, -0.02, 0.78)), V((0.46, -0.03, 0.80)), V((0.42, 0.10, 0.80)), V((0.0, 0.12, 0.78)), V((-0.42, 0.10, 0.80)), V((-0.46, -0.03, 0.80))],
            [V((0.0, -0.01, 0.96)), V((0.38, 0.00, 0.98)), V((0.34, 0.10, 0.98)), V((0.0, 0.11, 0.96)), V((-0.34, 0.10, 0.98)), V((-0.38, 0.00, 0.98))],
            [V((0.0, 0.02, 1.08)), V((0.18, 0.03, 1.09)), V((0.14, 0.10, 1.09)), V((0.0, 0.11, 1.08)), V((-0.14, 0.10, 1.09)), V((-0.18, 0.03, 1.09))],
        ]
        body.loft(hood_rings, lambda k, i: "hood_rim" if i in (1, 2, 4, 5) else "main", cap_start="main", cap_end="main")

        # Bold cobra eyespot markings on the front of the vertical hood (left/right of head)
        for side in (1, -1):
            body.sphere((0.28 * side, -0.032, 0.82), 0.105, 0.024, 0.115, "eye_blk", segs=8, rings=5)
            body.sphere((0.28 * side, -0.042, 0.82), 0.078, 0.020, 0.085, "eye_red", segs=7, rings=4)
            body.sphere((0.27 * side, -0.050, 0.84), 0.038, 0.016, 0.045, "eye_gold", segs=6, rings=4)
        # Yellow chevron band across mid hood below face
        body.limb([((-0.26, -0.028, 0.62), 0.024, 0.018), ((0.0, -0.045, 0.56), 0.028, 0.018), ((0.26, -0.028, 0.62), 0.024, 0.018)], "eye_gold", segs=5)

    bones = [
        ("Root", None, (0.0, 0.10, 0.08), (0.0, 0.14, 0.24)),
        ("Body", "Root", (0.0, 0.14, 0.24), (0.0, -0.02, 0.68)),
        ("Head", "Body", (0.0, -0.02, 0.68), (0.0, -0.10, 0.96)),
        ("Tail", "Root", (-0.12, 0.24, 0.22), (0.28, -0.10, 0.10)),
        ("Arm.L", "Body", (0.20, 0.02, 0.72), (0.42, 0.0, 0.80)),
        ("Arm.R", "Body", (-0.20, 0.02, 0.72), (-0.42, 0.0, 0.80)),
        ("Leg.L", "Root", (0.14, 0.0, 0.12), (0.24, -0.04, 0.08)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.12), (-0.24, -0.04, 0.08)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="serpent", face_target=head_c)


def build_sandshrewjoe(spec: dict):
    head_c = (0.0, -0.10, 0.54)
    head_r = (0.185, 0.175, 0.160)
    col, mat_pal, body, pal = _setup(spec, {"brick": "#e4c254", "brick_dk": "#c29c34", "seam": "#7d611c"}, head_c, head_r, scale=(0.82, 0.76))
    V = Vector
    body.tag = "body"
    # Stockier curled pangolin stance with crisp cream belly and flush brick-grid yellow carapace facets
    zs = [0.12, 0.19, 0.27, 0.35, 0.43, 0.50]
    sec = core.Sec(
        [
            (0.12, 0.04, 0.17, 0.15, 0.17),
            (0.19, 0.02, 0.24, 0.21, 0.23),
            (0.27, 0.00, 0.25, 0.22, 0.24),
            (0.35, -0.02, 0.22, 0.19, 0.21),
            (0.43, -0.04, 0.17, 0.15, 0.17),
            (0.50, -0.05, 0.13, 0.12, 0.13),
        ],
        pf=0.92,
        pb=1.18,
    )
    n = 14
    with mat_slot(body, "matte"):
        def _shrew_pal(k, i):
            z_mid = 0.5 * (zs[k] + zs[k + 1])
            th = -math.pi / 2 + 2.0 * math.pi * (i + 0.5) / n
            if math.sin(th) < 0 and abs(math.cos(th)) < _interp([(0.12, 0.78), (0.30, 0.84), (0.50, 0.68)], z_mid):
                return "hi"
            # Alternating brick-grid yellow/gold facets flush on the domed back & sides
            return "brick" if ((k + i) % 2 == 0) else "brick_dk"

        _sec_torso(body, sec, n, zs, _shrew_pal, cap_start="hi", cap_end="main")
        # Short triangular pangolin ears rooted cleanly inside skull
        for side in (1, -1):
            body.tag = "head"
            body.cone((0.105 * side, -0.08, 0.61), (0.24 * side, -0.04, 0.72), (0.068, 0.042), "main", segs=4, r_tip=0.012)
        # Clawed arms & stocky legs
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            body.limb([((0.19 * side, -0.05, 0.39), 0.058, 0.055), ((0.22 * side, -0.19, 0.31), 0.044, 0.044)], "brick", segs=7, cap_start="main", cap_end="hi")
            arched_paw(body, 0.22 * side, -0.21, 0.30, 0.062, 0.085, 0.042, "hi", pal_claw="horn", claw_count=3, claw_len=0.042, claw_r=0.012)
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            biped_leg(body, side, tag, 0.140, 0.20, 0.085, 0.058, "brick_dk", "hi", pal_claw="horn", claw_count=2, foot_size=(0.105, 0.16, 0.050))
        # Thick curled brick-grid armored tail
        body.tag = "tail"
        catmull_tube(
            body,
            [V((0.0, 0.19, 0.19)), V((0.0, 0.38, 0.17)), V((0.0, 0.54, 0.25)), V((0.0, 0.58, 0.38))],
            [(0.105, 0.098), (0.085, 0.082), (0.058, 0.055), (0.022, 0.022)],
            segs=6,
            samples=2,
            pal_fn=lambda k, i: "brick" if (k + i) % 2 == 0 else "brick_dk",
            cap_start="main",
            cap_end="brick_dk",
        )

    bones = [
        ("Root", None, (0.0, 0.04, 0.12), (0.0, 0.02, 0.24)),
        ("Body", "Root", (0.0, 0.02, 0.24), (0.0, -0.05, 0.48)),
        ("Head", "Body", (0.0, -0.05, 0.48), (0.0, -0.10, 0.70)),
        ("Tail", "Root", (0.0, 0.19, 0.19), (0.0, 0.58, 0.38)),
        ("Arm.L", "Body", (0.19, -0.05, 0.39), (0.22, -0.21, 0.30)),
        ("Arm.R", "Body", (-0.19, -0.05, 0.39), (-0.22, -0.21, 0.30)),
        ("Leg.L", "Root", (0.140, 0.0, 0.20), (0.140, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.140, 0.0, 0.20), (-0.140, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_sandslashjoe(spec: dict):
    head_c = (0.0, -0.10, 0.72)
    head_r = (0.170, 0.160, 0.155)
    col, mat_pal, body, pal = _setup(spec, {"quill_hi": "#a65a2e", "quill_dk": "#6e3418"}, head_c, head_r, scale=(0.80, 0.75))
    V = Vector
    body.tag = "body"
    zs = [0.22, 0.32, 0.46, 0.58, 0.66]
    sec = core.Sec(
        [
            (0.22, 0.04, 0.17, 0.14, 0.16),
            (0.32, 0.02, 0.23, 0.19, 0.21),
            (0.46, 0.00, 0.21, 0.18, 0.20),
            (0.58, -0.03, 0.15, 0.14, 0.15),
            (0.66, -0.06, 0.10, 0.10, 0.10),
        ],
        pf=0.92,
        pb=1.08,
    )
    n = 12
    with mat_slot(body, "matte"):
        _sec_torso(body, sec, n, zs, _belly_fn(zs, n, [(0.22, 0.72), (0.46, 0.78), (0.66, 0.60)], "hi", "main"), cap_start="hi", cap_end="main")

    # Integrated brown dorsal pangolin carapace mantle + firmly rooted sweeping brown quills (0 sky gaps)
    with mat_slot(body, "matte"):
        body.tag = "head"
        body.sphere((0.0, -0.035, 0.745), 0.148, 0.145, 0.135, "quill_hi", segs=10, rings=6)
        head_quills = [
            ((0.0, -0.05, 0.76), (0.0, 0.28, 1.04), 0.108, 0.084, 0.015),
            ((0.07, -0.05, 0.74), (0.26, 0.25, 0.96), 0.095, 0.074, 0.014),
            ((-0.07, -0.05, 0.74), (-0.26, 0.25, 0.96), 0.095, 0.074, 0.014),
        ]
        for idx, (b, t, rx_q, ry_q, r1) in enumerate(head_quills):
            body.cone(b, t, (rx_q, ry_q), "quill_hi" if idx % 2 == 0 else "dark", segs=6, r_tip=r1)

        body.tag = "body"
        body.limb(
            [
                ((0.0, 0.08, 0.30), 0.145, 0.125),
                ((0.0, 0.07, 0.46), 0.165, 0.135),
                ((0.0, 0.04, 0.62), 0.125, 0.110),
            ],
            "quill_hi",
            segs=10,
            cap_start="dark",
            cap_end="quill_hi",
            smooth_path=False,
        )
        back_quills = [
            ((0.0, 0.01, 0.60), (0.0, 0.42, 0.80), 0.115, 0.092, 0.016),
            ((0.085, 0.01, 0.58), (0.34, 0.37, 0.72), 0.100, 0.080, 0.014),
            ((-0.085, 0.01, 0.58), (-0.34, 0.37, 0.72), 0.100, 0.080, 0.014),
            ((0.0, 0.03, 0.45), (0.0, 0.46, 0.54), 0.115, 0.092, 0.016),
            ((0.09, 0.03, 0.43), (0.33, 0.39, 0.50), 0.098, 0.078, 0.014),
            ((-0.09, 0.03, 0.43), (-0.33, 0.39, 0.50), 0.098, 0.078, 0.014),
            ((0.0, 0.04, 0.33), (0.0, 0.41, 0.31), 0.098, 0.080, 0.014),
        ]
        for idx, (b, t, rx_q, ry_q, r1) in enumerate(back_quills):
            body.cone(b, t, (rx_q, ry_q), "quill_hi" if idx % 2 == 0 else "dark", segs=6, r_tip=r1)

    # Long pale scythe claws cleanly rooted into yellow wrist paws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V((0.18 * side, -0.02, 0.56))
        el = V((0.28 * side, -0.10, 0.48))
        wr = V((0.26 * side, -0.24, 0.46))
        catmull_tube(body, [sh, el, wr], [(0.062, 0.058), (0.050, 0.048), (0.044, 0.042)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sphere(wr, 0.048, 0.046, 0.044, "main", segs=8, rings=5)
        for c_off in (-0.026, 0.026):
            curved_blade(
                body,
                wr + V((c_off, 0.012, 0.0)),
                wr + V((c_off * 1.1, -0.13, 0.015)),
                wr + V((c_off * 0.9, -0.25, -0.08)),
                0.032,
                0.034,
                0.018,
                "horn",
                "hi",
            )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        biped_leg(body, side, tag, 0.135, 0.26, 0.085, 0.054, "main", "main", pal_claw="horn", claw_count=2, foot_size=(0.105, 0.17, 0.050))

    body.tag = "tail"
    catmull_tube(body, [V((0.0, 0.16, 0.26)), V((0.0, 0.36, 0.20)), V((0.0, 0.52, 0.24))], [(0.085, 0.080), (0.055, 0.052), (0.016, 0.016)], segs=6, samples=2, pal_fn="main", cap_start="main", cap_end="dark")

    bones = [
        ("Root", None, (0.0, 0.04, 0.18), (0.0, 0.02, 0.30)),
        ("Body", "Root", (0.0, 0.02, 0.30), (0.0, -0.04, 0.64)),
        ("Head", "Body", (0.0, -0.04, 0.64), (0.0, -0.10, 0.88)),
        ("Tail", "Root", (0.0, 0.16, 0.26), (0.0, 0.52, 0.24)),
        ("Arm.L", "Body", (0.18, -0.02, 0.56), (0.26, -0.24, 0.46)),
        ("Arm.R", "Body", (-0.18, -0.02, 0.56), (-0.26, -0.24, 0.46)),
        ("Leg.L", "Root", (0.135, 0.0, 0.26), (0.135, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.135, 0.0, 0.26), (-0.135, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def _build_nido_kaiju(spec: dict, is_king: bool):
    head_c = (0.0, -0.10, 0.90)
    head_r = (0.215, 0.195, 0.185)
    col, mat_pal, body, pal = _setup(spec, {"belly": "#f3e5c5", "belly_seam": "#cbb896", "ear_in": "#3b6e6c" if is_king else "#3c5e7c"}, head_c, head_r, scale=(0.82, 0.76))
    V = Vector
    body.tag = "body"
    # Curvy heavy kaiju torso: plump rounded lower belly/hips, narrower waist, broad shoulders
    # 8 vertical stations, n = 20 with cleanly integrated vertex-colored cream armor panels
    zs = [0.22, 0.29, 0.36, 0.43, 0.50, 0.58, 0.68, 0.80]
    sec = core.Sec(
        [
            (0.22, 0.04, 0.29, 0.23, 0.24),
            (0.36, 0.01, 0.38, 0.28, 0.29),
            (0.50, 0.00, 0.31, 0.23, 0.25),
            (0.65, -0.02, 0.28, 0.22, 0.22),
            (0.80, -0.05, 0.17, 0.15, 0.16),
        ],
        pf=0.88,
        pb=1.10,
    )
    n = 20

    def _nido_pal(k: int, i: int) -> str:
        th = -math.pi / 2 + 2.0 * math.pi * (i + 0.5) / n
        if math.sin(th) >= 0:
            return "main"
        ac = abs(math.cos(th))
        if is_king:
            # Nidoking: broad cream armored chest/belly front with subtle integrated horizontal tonal bands
            bw = (0.62, 0.78, 0.78, 0.74, 0.80, 0.78, 0.45)[k]
            if ac < bw:
                return "belly_seam" if k in (1, 3) else "belly"
            return "main"
        # Nidoqueen: sculpted dual cream pectoral shields (k=4,5) + blue waist (k=3) + rounded cream belly (k=0,1,2)
        if k in (4, 5):
            if 0.18 <= ac < 0.76:
                return "belly"
            return "main"
        if k in (0, 1, 2):
            bw = (0.62, 0.78, 0.74)[k]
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

        # Spiked dorsal ridge along spine rooted firmly inside torso back
        for pz, py, plen in ((0.76, 0.09, 0.22), (0.62, 0.13, 0.24), (0.48, 0.16, 0.24), (0.34, 0.18, 0.20)):
            body.cone((0.0, py, pz), (0.0, py + plen, pz + 0.06), (0.052, 0.072), "dark" if is_king else "hi", segs=5, r_tip=0.010)

    # Bolder horned kaiju head + unified manifold cupped winged ears (zero inner/outer clipping)
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            leaf_tube(
                body,
                [
                    V((0.12 * side, -0.04, 0.96)),
                    V((0.29 * side, 0.03, 1.13)),
                    V((0.43 * side, 0.10, 1.27)),
                ],
                [0.105, 0.145, 0.032],
                [0.042, 0.038, 0.016],
                "main",
                "ear_in",
                trough=0.024,
                hint=(0.0, -0.85, 0.35),
                segs=10,
                samples=3,
            )
            if is_king:
                body.cone((0.32 * side, 0.07, 1.16), (0.42 * side, 0.11, 1.32), 0.028, "main", segs=4, r_tip=0.006)
        # Bold forward-swept forehead horn above Joe's face
        body.cone(
            (0.0, -0.15, 1.06),
            (0.0, -0.35, 1.28 if is_king else 1.19),
            (0.068, 0.064),
            "horn",
            segs=6,
            r_tip=0.010,
        )

    # Powerful muscular arms + wider muscular kaiju thighs/hips + thicker ridged dinosaur tail
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V((0.27 * side, -0.02, 0.68))
        el = V((0.42 * side, -0.08, 0.56))
        wr = V((0.37 * side, -0.22, 0.48))
        body.sphere(sh, 0.112, 0.106, 0.106, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.098, 0.092), (0.084, 0.080), (0.068, 0.064)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        arched_paw(body, wr.x, wr.y - 0.02, wr.z, 0.086, 0.104, 0.052, "main", pal_claw="horn", claw_count=3, claw_len=0.046, claw_r=0.015)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.24 * side, 0.015, 0.26), 0.125, 0.125, 0.125, "main", segs=9, rings=6)
        biped_leg(body, side, tag, 0.24, 0.26, 0.112, 0.092, "main", "main", pal_claw="horn", claw_count=3, foot_size=(0.154, 0.23, 0.070))

    body.tag = "tail"
    catmull_tube(
        body,
        [V((0.0, 0.20, 0.28)), V((0.0, 0.48, 0.22)), V((0.0, 0.78, 0.30)), V((0.0, 1.02, 0.48))],
        [(0.205, 0.190), (0.160, 0.148), (0.106, 0.098), (0.036, 0.036)],
        segs=8,
        samples=3,
        pal_fn=lambda k, i: "belly" if i in (0, 7) else ("dark" if k % 2 == 1 else "main"),
        cap_start="main",
        cap_end="dark",
    )
    # Dorsal dinosaur tail ridge plates
    for ty, tz, tr in ((0.44, 0.35, 0.052), (0.66, 0.36, 0.046), (0.85, 0.44, 0.036)):
        body.cone((0.0, ty, tz), (0.0, ty + 0.06, tz + 0.12), (0.034, tr), "dark" if is_king else "hi", segs=4, r_tip=0.008)

    bones = [
        ("Root", None, (0.0, 0.04, 0.22), (0.0, 0.02, 0.34)),
        ("Body", "Root", (0.0, 0.02, 0.34), (0.0, -0.04, 0.78)),
        ("Head", "Body", (0.0, -0.04, 0.78), (0.0, -0.10, 1.06)),
        ("Tail", "Root", (0.0, 0.20, 0.28), (0.0, 0.98, 0.46)),
        ("Arm.L", "Body", (0.27, -0.02, 0.68), (0.36, -0.22, 0.48)),
        ("Arm.R", "Body", (-0.27, -0.02, 0.68), (-0.36, -0.22, 0.48)),
        ("Leg.L", "Root", (0.24, 0.015, 0.26), (0.24, -0.06, 0.04)),
        ("Leg.R", "Root", (-0.24, 0.015, 0.26), (-0.24, -0.06, 0.04)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_nidoqueenjoe(spec: dict):
    return _build_nido_kaiju(spec, is_king=False)


def build_nidokingjoe(spec: dict):
    return _build_nido_kaiju(spec, is_king=True)


CUSTOM_BUILDERS = {
    "spearowjoe": build_spearowjoe,
    "fearowjoe": build_fearowjoe,
    "arbokjoe": build_arbokjoe,
    "sandshrewjoe": build_sandshrewjoe,
    "sandslashjoe": build_sandslashjoe,
    "nidoqueenjoe": build_nidoqueenjoe,
    "nidokingjoe": build_nidokingjoe,
}
