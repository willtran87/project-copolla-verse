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
# SPEAROW  (#021) - stout Gen-1 brown sparrow/raptor with layered ruff & swept wings
# ======================================================================================
def build_spearowjoe(spec: dict):
    head_c = (0.0, -0.10, 0.62)
    head_r = (0.164, 0.154, 0.146)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"leg": "#e6baa8", "claw": "#f3ecdc", "beak": "#edd4a2", "cheek": "#a9693f"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=10,
        sculpt_rings=6,
    )
    hx, hy, hz = head_c

    def _blade3(b, mid, tip, w_base, w_mid, thick, p_top, p_bot, up_hint):
        b, m, t = Vector(b), Vector(mid), Vector(tip)
        ctrl = m * 2.0 - (b + t) * 0.5
        pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in (0.0, 0.45, 0.86)]
        widths = [w_base, w_mid, w_mid * 0.42]
        thicks = [thick, thick * 0.78, thick * 0.36]
        rings = []
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, 2)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, up_hint)
            hw, ht = widths[i] * 0.5, thicks[i] * 0.5
            rings.append([
                p + u * hw - v * (ht * 0.08),
                p + u * (hw * 0.42) + v * (ht * 0.48),
                p + v * (ht * 0.96),
                p - u * (hw * 0.42) + v * (ht * 0.48),
                p - u * hw - v * (ht * 0.08),
                p - v * (ht * 0.66),
            ])
        vr = body.loft(rings, lambda _k, idx: p_top if idx in (0, 1, 2, 3) else p_bot, cap_start=p_bot)
        body.fan(vr[-1], t, p_top)

    def _feather(b, d, length, width, p_top, p_bot, bend=(0.0, 0.04, -0.04), thick=0.020, up=Vector((0.0, 0.0, 1.0))):
        b = Vector(b)
        d = Vector(d).normalized()
        tip = b + d * length
        mid = b + d * (length * 0.5) + Vector(bend) * length
        _blade3(b, mid, tip, width * 0.85, width * 1.08, thick, p_top, p_bot, up)

    # --- head: shaggy swept-back brown crown crest + swept cheek tufts + stout hooked beak
    body.tag = "head"
    with mat_slot(body, "matte"):
        for dx, dz, ln, w, p_top in (
            (0.0, 0.02, 0.21, 0.092, "main"),
            (0.062, 0.0, 0.18, 0.080, "dark"),
            (-0.062, 0.0, 0.18, 0.080, "dark"),
            (0.105, -0.03, 0.15, 0.070, "main"),
            (-0.105, -0.03, 0.15, 0.070, "main"),
        ):
            b = Vector((dx * 0.72, hy + 0.015, hz + head_r[2] * 0.64 + dz))
            d = Vector((dx * 0.95, 0.88, 0.56))
            _feather(b, d, ln, w, p_top, "dark", bend=(0.0, 0.05, 0.04), thick=0.028, up=Vector((0.0, -0.3, 1.0)))
        for side in (1, -1):
            b = Vector((side * head_r[0] * 0.72, hy + 0.02, hz - 0.01))
            d = Vector((side * 0.24, 0.94, 0.06))
            _feather(b, d, 0.120, 0.064, "main", "dark", bend=(0.0, 0.03, 0.02), thick=0.024, up=Vector((side * 0.6, 0.0, 0.8)))

    with mat_slot(body, "gloss"):
        # Stout hooked raptor beak jutting forward from below chin (clear of Joe face)
        b_root = Vector((0.0, hy - head_r[1] * 0.66, hz - head_r[2] * 0.76))
        b_mid = Vector((0.0, hy - head_r[1] - 0.085, hz - head_r[2] * 0.78))
        b_tip = Vector((0.0, hy - head_r[1] - 0.132, hz - head_r[2] * 1.18))
        catmull_tube(
            body,
            [b_root, b_mid, b_tip],
            [(0.052, 0.045), (0.030, 0.026), (0.004, 0.005)],
            segs=6,
            samples=2,
            pal_fn="beak",
            cap_start="beak",
            cap_end="beak",
        )

    # --- body: stout brown songbird torso with broad crisp cream belly
    body.tag = "body"
    hip_z, top_z = 0.22, 0.54
    torso = core.Sec(
        [
            (0.13, 0.06, 0.115, 0.110, 0.125),
            (0.22, 0.04, 0.200, 0.180, 0.195),
            (0.34, 0.01, 0.228, 0.205, 0.215),
            (0.45, -0.04, 0.185, 0.168, 0.178),
            (top_z, -0.08, 0.122, 0.112, 0.122),
        ],
        pf=0.92,
        pb=1.0,
    )
    n = 12
    zs = [0.13 + (top_z - 0.13) * k / 7 for k in range(8)]
    _sec_torso(body, torso, n, zs, _belly_fn(zs, n, [(0.13, 0.0), (0.20, 0.60), (0.34, 0.88), (0.47, 0.78), (0.54, 0.50)], "hi", "main"), "main", "main")

    # --- draped layered neck/shoulder ruff hugging torso (warm brown & salmon-red shoulders + cream front scallops)
    with mat_slot(body, "matte"):
        body.rounded_belt_or_collar((0.0, -0.065, 0.510), 0.140, 0.132, 0.052, "main", "wing", segs=12)
        for i in range(8):
            ang = -math.pi * 0.5 + 2.0 * math.pi * i / 8.0
            ca, sa = math.cos(ang), math.sin(ang)
            is_front = sa < -0.15
            b = Vector((ca * 0.130, -0.055 + sa * 0.118, 0.525))
            d = Vector((ca * 0.48, sa * 0.44, -0.78)).normalized()
            p_top = "hi" if is_front else ("wing" if i % 2 == 0 else "main")
            p_bot = "main" if is_front else "dark"
            _feather(b, d, 0.140 if is_front else 0.155, 0.098, p_top, p_bot, bend=(ca * 0.04, sa * 0.04, -0.02), thick=0.024, up=Vector((ca, sa, 0.45)).normalized())

    # --- dynamic swept-back layered salmon-red & brown wings seated cleanly into shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        pts = [_V(p, side) for p in ((0.14, -0.01, 0.44), (0.29, 0.08, 0.56), (0.48, 0.17, 0.68), (0.66, 0.29, 0.76))]
        with mat_slot(body, "matte"):
            body.sphere(pts[0], 0.054, 0.052, 0.050, "wing", segs=8, rings=4)
            catmull_tube(
                body,
                pts,
                [(0.044, 0.038), (0.036, 0.032), (0.028, 0.024), (0.011, 0.011)],
                segs=6,
                samples=2,
                pal_fn="wing",
                cap_start="wing",
                cap_end="main",
            )
            spar = core.catmull(pts, samples=4)
            ns = len(spar)
            chv = _V((0.0, 1.0, -0.44), side).normalized()
            outward = Vector((side * 0.35, -0.15, 1.0))

            def _wblade(u, length, width, swing, pt, pb, off):
                idx = min(ns - 1, max(0, int(round(u * (ns - 1)))))
                tan = (spar[min(ns - 1, idx + 1)] - spar[max(0, idx - 1)]).normalized()
                d = (chv * (1.0 - swing) + tan * swing).normalized()
                nrm = tan.cross(d)
                nrm = nrm.normalized() if nrm.length > 1e-4 else Vector((0.0, 0.0, 1.0))
                if nrm.dot(outward) < 0:
                    nrm = -nrm
                _feather(spar[idx] + nrm * off, d, length, width, pt, pb, bend=(0.0, 0.04, -0.04), thick=0.022, up=nrm)

            for j in range(4):
                u = 0.12 + 0.38 * (j / 3.0)
                _wblade(u, 0.30 * (0.94 + 0.08 * j), 0.112, 0.12 + 0.16 * (j / 3.0), "main", "dark", -0.012)
            for j in range(4):
                f = j / 3.0
                u = 0.54 + 0.46 * f
                _wblade(u, 0.42 * (1.0 - 0.24 * f * f), 0.106 * (1.0 - 0.14 * f), 0.30 + 0.54 * f, "hi" if j >= 2 else "main", "dark", -0.018 + 0.002 * j)
            for j in range(3):
                f = j / 2.0
                u = 0.12 + 0.66 * f
                _wblade(u, 0.18 * (1.0 - 0.20 * f), 0.118, 0.16 + 0.42 * f, "wing", "main", 0.014)

    # --- fanned brown tail angled slightly up/back
    body.tag = "tail"
    tb = Vector((0.0, 0.14, 0.25))
    with mat_slot(body, "matte"):
        for j in range(5):
            f = (j / 4.0) * 2.0 - 1.0
            ang = math.radians(24.0) * f
            d = Vector((math.sin(ang), math.cos(ang), 0.18 - 0.05 * abs(f))).normalized()
            _feather(tb, d, 0.34 * (1.0 - 0.18 * abs(f)), 0.082, "main" if j % 2 == 0 else "dark", "dark", bend=(0.0, 0.0, -0.03), thick=0.020, up=Vector((0.0, 0.0, 1.0)))

    # --- sturdy perched bird legs with feathered pantaloons & 3-toed talons
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            body.sphere((0.092 * side, 0.01, 0.225), 0.084, 0.088, 0.086, "main", segs=8, rings=4)
        biped_leg(body, side, tag, 0.092, 0.20, 0.042, 0.024, "leg", "leg", pal_claw="claw", claw_count=3, foot_size=(0.118, 0.152, 0.042))

    bones = [
        ("Root", None, (0.0, 0.05, 0.12), (0.0, 0.05, hip_z)),
        ("Body", "Root", (0.0, 0.05, hip_z), (0.0, -0.08, top_z)),
        ("Head", "Body", (0.0, -0.08, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.25), (0.0, 0.46, 0.30)),
        ("Arm.L", "Body", (0.14, -0.01, 0.44), (0.66, 0.29, 0.76)),
        ("Arm.R", "Body", (-0.14, -0.01, 0.44), (-0.66, 0.29, 0.76)),
        ("Leg.L", "Root", (0.092, 0.0, hip_z), (0.092, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.092, 0.0, hip_z), (-0.092, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


# ======================================================================================
# FEAROW  (#022) - sinuous neck, jagged crimson cockscomb, draped beige collar, arched wings
# ======================================================================================
def build_fearowjoe(spec: dict):
    head_c = (0.0, -0.25, 1.07)
    head_r = (0.144, 0.140, 0.130)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"leg": "#cb9ea7", "claw": "#f3ecdc", "beak": "#e6c4b4"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=10,
        sculpt_rings=6,
    )
    hx, hy, hz = head_c

    def _blade3(b, mid, tip, w_base, w_mid, thick, p_top, p_bot, up_hint):
        b, m, t = Vector(b), Vector(mid), Vector(tip)
        ctrl = m * 2.0 - (b + t) * 0.5
        pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in (0.0, 0.45, 0.86)]
        widths = [w_base, w_mid, w_mid * 0.42]
        thicks = [thick, thick * 0.78, thick * 0.36]
        rings = []
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, 2)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, up_hint)
            hw, ht = widths[i] * 0.5, thicks[i] * 0.5
            rings.append([
                p + u * hw - v * (ht * 0.08),
                p + u * (hw * 0.42) + v * (ht * 0.48),
                p + v * (ht * 0.96),
                p - u * (hw * 0.42) + v * (ht * 0.48),
                p - u * hw - v * (ht * 0.08),
                p - v * (ht * 0.66),
            ])
        vr = body.loft(rings, lambda _k, idx: p_top if idx in (0, 1, 2, 3) else p_bot, cap_start=p_bot)
        body.fan(vr[-1], t, p_top)

    def _feather(b, d, length, width, p_top, p_bot, bend=(0.0, 0.04, -0.04), thick=0.022, up=Vector((0.0, 0.0, 1.0))):
        b = Vector(b)
        d = Vector(d).normalized()
        tip = b + d * length
        mid = b + d * (length * 0.5) + Vector(bend) * length
        _blade3(b, mid, tip, width * 0.85, width * 1.10, thick, p_top, p_bot, up)

    # --- head: bold jagged crimson cockscomb crest clearly visible in front & 3/4 + long hooked beak
    body.tag = "head"
    with mat_slot(body, "gloss"):
        for dx, dy_off, ln, lean, w, up_v in (
            (0.0, -0.02, 0.34, 0.28, 0.132, (0.65, 0.0, 0.76)),
            (0.070, 0.01, 0.27, 0.48, 0.108, (0.72, 0.0, 0.69)),
            (-0.070, 0.01, 0.27, 0.48, 0.108, (-0.72, 0.0, 0.69)),
            (0.0, 0.04, 0.30, 0.74, 0.118, (0.55, 0.0, 0.83)),
            (0.0, 0.07, 0.24, 1.05, 0.102, (0.50, 0.0, 0.86)),
        ):
            b = Vector((dx * 0.55, hy + dy_off, hz + head_r[2] * 0.58))
            d = Vector((dx * 1.45, 0.40 + lean, 0.92))
            _feather(b, d, ln, w, "crest", "dark", bend=(0.0, 0.08, 0.02), thick=0.040, up=Vector(up_v))
        # Long curved pointed raptor beak rooted below chin
        b_root = Vector((0.0, hy - 0.04, hz - head_r[2] * 0.74))
        b_mid = Vector((0.0, hy - 0.27, hz - head_r[2] * 0.90))
        b_tip = Vector((0.0, hy - 0.45, hz - head_r[2] * 1.50))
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

    # --- sturdy forward-leaning brown raptor torso
    body.tag = "body"
    hip_z, top_z = 0.42, 0.80
    torso = core.Sec(
        [
            (0.32, 0.08, 0.130, 0.115, 0.135),
            (0.44, 0.05, 0.200, 0.175, 0.195),
            (0.58, 0.00, 0.215, 0.188, 0.205),
            (0.71, -0.05, 0.165, 0.145, 0.158),
            (top_z, -0.09, 0.102, 0.095, 0.105),
        ],
        pf=0.90,
        pb=1.0,
    )
    n = 12
    zs = [0.32 + (top_z - 0.32) * k / 7 for k in range(8)]
    _sec_torso(body, torso, n, zs, lambda k, i: "dark" if (k <= 1 and math.sin(-math.pi / 2 + 2.0 * math.pi * (i + 0.5) / n) < 0) else "main", "main", "main")

    # --- graceful sinuous forward-curving raptor neck seated deeply into torso & head
    catmull_tube(
        body,
        [(0.0, -0.07, 0.72), (0.0, -0.04, 0.83), (0.0, -0.09, 0.93), (0.0, -0.17, 1.00), (0.0, -0.24, 1.04)],
        [(0.094, 0.088), (0.074, 0.070), (0.062, 0.058), (0.055, 0.052), (0.056, 0.054)],
        segs=10,
        samples=2,
        pal_fn="main",
        cap_start="main",
        cap_end="main",
    )

    # --- draped pale-beige shoulder/neck plumage collar smoothly hugging torso
    with mat_slot(body, "matte"):
        body.rounded_belt_or_collar((0.0, -0.065, 0.785), 0.108, 0.104, 0.055, "hi", "wing", segs=12)
        for i in range(8):
            ang = -math.pi * 0.5 + 2.0 * math.pi * i / 8.0
            ca, sa = math.cos(ang), math.sin(ang)
            b = Vector((ca * 0.106, -0.068 + sa * 0.100, 0.822))
            d = Vector((ca * 0.54, sa * 0.56, -0.76)).normalized()
            _feather(b, d, 0.225, 0.132, "hi", "wing", bend=(ca * 0.04, sa * 0.04, -0.03), thick=0.026, up=Vector((ca, sa, 0.45)).normalized())
        for i in range(6):
            ang = -math.pi * 0.5 + 2.0 * math.pi * (i + 0.5) / 6.0
            ca, sa = math.cos(ang), math.sin(ang)
            b = Vector((ca * 0.074, -0.058 + sa * 0.070, 0.885))
            d = Vector((ca * 0.50, sa * 0.50, -0.82)).normalized()
            _feather(b, d, 0.175, 0.104, "hi", "hi", bend=(ca * 0.04, sa * 0.04, -0.02), thick=0.022, up=Vector((ca, sa, 0.45)).normalized())

    # --- wide majestic arched gull-wing sweeping brown & cream-tipped layered wings
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        pts = [_V(p, side) for p in ((0.13, 0.03, 0.75), (0.37, 0.07, 0.96), (0.67, 0.12, 1.03), (0.96, 0.24, 0.95))]
        with mat_slot(body, "matte"):
            body.sphere(pts[0], 0.058, 0.054, 0.052, "main", segs=8, rings=4)
            catmull_tube(
                body,
                pts,
                [(0.048, 0.042), (0.040, 0.034), (0.032, 0.026), (0.013, 0.013)],
                segs=6,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="hi",
            )
            spar = core.catmull(pts, samples=4)
            ns = len(spar)
            chv = _V((0.0, 1.0, -0.36), side).normalized()
            outward = Vector((side * 0.25, -0.10, 1.0))

            def _fblade(u, length, width, swing, pt, pb, off):
                idx = min(ns - 1, max(0, int(round(u * (ns - 1)))))
                tan = (spar[min(ns - 1, idx + 1)] - spar[max(0, idx - 1)]).normalized()
                d = (chv * (1.0 - swing) + tan * swing).normalized()
                nrm = tan.cross(d)
                nrm = nrm.normalized() if nrm.length > 1e-4 else Vector((0.0, 0.0, 1.0))
                if nrm.dot(outward) < 0:
                    nrm = -nrm
                _feather(spar[idx] + nrm * off, d, length, width, pt, pb, bend=(0.0, 0.05, -0.05), thick=0.022, up=nrm)

            for j in range(4):
                u = 0.08 + 0.42 * (j / 3.0)
                _fblade(u, 0.42 * (0.94 + 0.06 * math.sin(j)), 0.155, 0.10 + 0.18 * (j / 3.0), "main", "dark", -0.014)
            for j in range(5):
                f = j / 4.0
                u = 0.52 + 0.48 * f
                _fblade(u, 0.56 * (1.0 - 0.26 * f * f), 0.145 * (1.0 - 0.16 * f), 0.28 + 0.58 * f, "hi" if j >= 3 else "main", "dark", -0.020 + 0.002 * j)
            for j in range(4):
                f = j / 3.0
                u = 0.08 + 0.74 * f
                _fblade(u, 0.24 * (1.0 - 0.24 * f), 0.148, 0.12 + 0.48 * f, "main", "dark", 0.015)

    # --- long pointed forked brown tail feathers
    body.tag = "tail"
    tb = Vector((0.0, 0.14, 0.46))
    with mat_slot(body, "matte"):
        for ang_deg, ln, pal_t in (
            (-16.0, 0.52, "main"),
            (-8.0, 0.44, "dark"),
            (0.0, 0.38, "hi"),
            (8.0, 0.44, "dark"),
            (16.0, 0.52, "main"),
        ):
            ang = math.radians(ang_deg)
            d = Vector((math.sin(ang), math.cos(ang), -0.08)).normalized()
            _feather(tb, d, ln, 0.104, pal_t, "dark", bend=(0.0, 0.0, -0.03), thick=0.022, up=Vector((0.0, 0.0, 1.0)))

    # --- sturdy muscular feathered thighs & raptor shins + 3-toed talons
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hip = Vector((0.105 * side, 0.02, 0.42))
        hock = Vector((0.112 * side, 0.04, 0.23))
        ank = Vector((0.108 * side, -0.02, 0.05))
        with mat_slot(body, "matte"):
            body.limb(
                [(hip, 0.092, 0.098), (hip.lerp(hock, 0.6), 0.070, 0.074), (hock, 0.042, 0.044)],
                "main",
                segs=8,
                cap_start="main",
                cap_end="main",
            )
            body.limb(
                [(hock, 0.032, 0.032), (ank, 0.025, 0.026)],
                "leg",
                segs=7,
                cap_start="leg",
                cap_end="leg",
            )
            arched_paw(body, 0.108 * side, -0.075, 0.0, 0.098, 0.175, 0.044, "leg", pal_claw="claw", claw_count=3, claw_len=0.052, claw_r=0.014)

    bones = [
        ("Root", None, (0.0, 0.05, 0.22), (0.0, 0.05, hip_z)),
        ("Body", "Root", (0.0, 0.05, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.46), (0.0, 0.68, 0.36)),
        ("Arm.L", "Body", (0.13, 0.03, 0.75), (0.96, 0.24, 0.95)),
        ("Arm.R", "Body", (-0.13, 0.03, 0.75), (-0.96, 0.24, 0.95)),
        ("Leg.L", "Root", (0.105, 0.02, hip_z), (0.108, -0.02, 0.02)),
        ("Leg.R", "Root", (-0.105, 0.02, hip_z), (-0.108, -0.02, 0.02)),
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
    head_c = (0.0, -0.12, 0.86)
    head_r = (0.162, 0.148, 0.140)
    col, mat_pal, body, pal = _setup(
        spec,
        {
            "hood_rim": "#482268",
            "eye_gold": "#f7d646",
            "eye_red": "#dc2632",
            "eye_blk": "#161220",
            "fang": "#f8f4e8",
            "tongue": "#e6526c",
        },
        head_c,
        head_r,
        scale=(0.80, 0.75),
    )
    V = Vector
    # Plump, tightly stacked double-tier symmetric royal-purple cobra ground coil (matching upgraded Ekansjoe!)
    body.tag = "root"
    coil_pts = [
        V((0.30, 0.28, 0.11)),
        V((0.40, 0.02, 0.12)),
        V((0.28, -0.24, 0.12)),
        V((0.00, -0.32, 0.12)),
        V((-0.28, -0.24, 0.12)),
        V((-0.40, 0.02, 0.13)),
        V((-0.26, 0.26, 0.18)),
        V((0.00, 0.30, 0.24)),
        V((0.26, 0.20, 0.27)),
        V((0.22, -0.10, 0.27)),
        V((0.00, -0.18, 0.27)),
        V((-0.22, -0.10, 0.27)),
        V((-0.20, 0.14, 0.29)),
        V((0.00, 0.18, 0.32)),
    ]
    coil_rads = [
        (0.068, 0.062),
        (0.115, 0.105),
        (0.135, 0.120),
        (0.142, 0.124),
        (0.135, 0.120),
        (0.130, 0.118),
        (0.130, 0.118),
        (0.130, 0.118),
        (0.124, 0.112),
        (0.122, 0.110),
        (0.122, 0.110),
        (0.122, 0.110),
        (0.126, 0.114),
        (0.136, 0.124),
    ]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            coil_pts,
            coil_rads,
            segs=12,
            samples=2,
            pal_fn=lambda k, i: "hi" if i in (5, 6, 7) else ("dark" if (k % 5 == 0) else "main"),
            cap_start="dark",
            cap_end="main",
            up_hint=V((0.0, 0.0, 1.0)),
        )
        # Solid joint sphere anchoring rising torso smoothly into upper coil center
        body.sphere((0.0, 0.16, 0.32), 0.148, 0.142, 0.138, "main", segs=12, rings=6)

        # Curved tapered tail tip extending cleanly from outer coil end
        body.tag = "tail"
        catmull_tube(
            body,
            [V((0.30, 0.28, 0.11)), V((0.40, 0.36, 0.14)), V((0.46, 0.32, 0.26)), V((0.42, 0.26, 0.39))],
            [(0.068, 0.062), (0.052, 0.048), (0.034, 0.032), (0.012, 0.012)],
            segs=8,
            samples=2,
            pal_fn=lambda k, _i: "dark" if k == 2 else "main",
            cap_start="main",
            cap_end="main",
        )

        # Graceful S-curved upright cobra neck overlapping deeply into coil center
        body.tag = "body"
        neck_pts = [
            V((0.0, 0.16, 0.29)),
            V((0.0, 0.14, 0.44)),
            V((0.0, 0.07, 0.62)),
            V((0.0, -0.04, 0.78)),
            V((0.0, -0.10, 0.86)),
        ]
        catmull_tube(
            body,
            neck_pts,
            [(0.142, 0.132), (0.136, 0.126), (0.128, 0.118), (0.116, 0.106), (0.106, 0.098)],
            segs=12,
            samples=2,
            pal_fn=lambda k, i: "hi" if i in (0, 1, 2, 11) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=V((0.0, -1.0, 0.0)),
        )

        # Grand, sweeping, organic teardrop-arched cobra hood (8 rings x 12-pt smooth profile!)
        def _hood_ring(z_c: float, y_c: float, half_w: float, thick: float, cup: float):
            return [
                V((0.0, y_c - thick * 0.56, z_c)),
                V((half_w * 0.34, y_c - thick * 0.50 - cup * 0.22, z_c + 0.008)),
                V((half_w * 0.68, y_c - thick * 0.32 - cup * 0.58, z_c + 0.016)),
                V((half_w * 0.92, y_c - thick * 0.08 - cup * 0.90, z_c + 0.022)),
                V((half_w, y_c - cup * 0.85, z_c + 0.020)),
                V((half_w * 0.78, y_c + thick * 0.48 - cup * 0.35, z_c + 0.012)),
                V((0.0, y_c + thick * 0.72, z_c)),
                V((-half_w * 0.78, y_c + thick * 0.48 - cup * 0.35, z_c + 0.012)),
                V((-half_w, y_c - cup * 0.85, z_c + 0.020)),
                V((-half_w * 0.92, y_c - thick * 0.08 - cup * 0.90, z_c + 0.022)),
                V((-half_w * 0.68, y_c - thick * 0.32 - cup * 0.58, z_c + 0.016)),
                V((-half_w * 0.34, y_c - thick * 0.50 - cup * 0.22, z_c + 0.008)),
            ]

        hood_rings = [
            _hood_ring(0.36, 0.14, 0.155, 0.122, 0.00),
            _hood_ring(0.46, 0.10, 0.345, 0.116, 0.036),
            _hood_ring(0.57, 0.06, 0.535, 0.108, 0.072),
            _hood_ring(0.68, 0.04, 0.630, 0.102, 0.095),
            _hood_ring(0.79, 0.03, 0.605, 0.096, 0.092),
            _hood_ring(0.90, 0.04, 0.485, 0.088, 0.070),
            _hood_ring(1.00, 0.05, 0.305, 0.076, 0.042),
            _hood_ring(1.08, 0.06, 0.125, 0.062, 0.014),
        ]
        body.loft(hood_rings, lambda _k, i: "hood_rim" if i in (3, 4, 8, 9) else "main", cap_start="main", cap_end="main")

        # Iconic strictly symmetric Arbok cobra hood pattern seated flush on front hood curvature!
        for side in (1, -1):
            eye_c = V((0.275 * side, -0.048, 0.660))
            body.sphere(eye_c, 0.148, 0.028, 0.104, "eye_blk", segs=12, rings=5)
            body.sphere(eye_c + V((0.0, -0.016, 0.0)), 0.118, 0.024, 0.078, "eye_red", segs=10, rings=4)
            body.sphere(eye_c + V((-0.024 * side, -0.028, 0.010)), 0.056, 0.018, 0.046, "eye_gold", segs=8, rings=4)
            # Fierce slanted brow-line hugging hood curvature
            brow_pts = [
                V((0.125 * side, -0.024, 0.765)),
                V((0.265 * side, -0.056, 0.796)),
                V((0.405 * side, -0.096, 0.762)),
                V((0.388 * side, -0.090, 0.736)),
                V((0.258 * side, -0.052, 0.768)),
                V((0.130 * side, -0.022, 0.740)),
            ]
            body.bevel_plate(brow_pts, V((0.0, -0.014, 0.0)), "eye_blk", "eye_blk", "eye_blk", bevel=0.18)
            # Outer wing chevron streak under each eye-spot
            streak_pts = [
                V((0.26 * side, -0.058, 0.545)),
                V((0.42 * side, -0.094, 0.585)),
                V((0.40 * side, -0.088, 0.552)),
                V((0.25 * side, -0.054, 0.515)),
            ]
            body.bevel_plate(streak_pts, V((0.0, -0.014, 0.0)), "eye_red", "eye_blk", "eye_blk", bevel=0.20)

        # Bold symmetric dark cobra grin-chevron across lower hood
        chev_pts = [
            V((-0.34, -0.074, 0.578)),
            V((-0.16, -0.036, 0.516)),
            V((0.00, -0.020, 0.486)),
            V((0.16, -0.036, 0.516)),
            V((0.34, -0.074, 0.578)),
            V((0.18, -0.032, 0.562)),
            V((0.00, -0.016, 0.540)),
            V((-0.18, -0.032, 0.562)),
        ]
        body.bevel_plate(chev_pts, V((0.0, -0.014, 0.0)), "eye_blk", "eye_blk", "eye_blk", bevel=0.20)

    # Lower jaw rim + twin glossy ivory fangs + forked crimson tongue cleanly below Joe's chin
    body.tag = "head"
    with mat_slot(body, "matte"):
        body.sphere((0.0, -0.175, 0.745), 0.118, 0.088, 0.044, "main", segs=10, rings=5)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((0.048 * side, -0.232, 0.745), (0.046 * side, -0.246, 0.692), 0.015, "fang", segs=5)
            body.cone((0.008 * side, -0.245, 0.732), (0.034 * side, -0.325, 0.694), 0.011, "tongue", segs=5)
        body.cone((0.0, -0.215, 0.738), (0.0, -0.275, 0.722), 0.015, "tongue", segs=5)

    bones = [
        ("Root", None, (0.0, 0.04, 0.08), (0.0, 0.12, 0.24)),
        ("Body", "Root", (0.0, 0.16, 0.34), (0.0, -0.02, 0.70)),
        ("Head", "Body", (0.0, -0.02, 0.70), (0.0, -0.12, 1.00)),
        ("Tail", "Root", (0.30, 0.28, 0.11), (0.44, 0.28, 0.38)),
        ("Arm.L", "Body", (0.20, 0.02, 0.72), (0.50, 0.0, 0.80)),
        ("Arm.R", "Body", (-0.20, 0.02, 0.72), (-0.50, 0.0, 0.80)),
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
            "body": lambda co: {"Root": 1.0 - core.smooth(0.32, 0.50, co.z), "Body": core.smooth(0.32, 0.50, co.z)},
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
    head_c = (0.0, -0.12, 0.70)
    head_r = (0.174, 0.164, 0.154)
    col, mat_pal, body, pal = _setup(
        spec,
        {"quill_hi": "#be7c3e", "quill_mid": "#965b26", "quill_dk": "#683c16"},
        head_c,
        head_r,
        scale=(0.80, 0.75),
    )
    V = Vector

    def _quill_blade(base, mid, tip, w0, t0, pal_top, pal_bot):
        """Crisp low-poly faceted pangolin armor quill (6-sided beveled blade, ~44 tris each)."""
        b, m, t = V(base), V(mid), V(tip)
        pts = [b, b.lerp(m, 0.55), m.lerp(t, 0.48), t]
        rads = [
            (w0 * 1.00, t0 * 0.96),
            (w0 * 1.18, t0 * 0.92),
            (w0 * 0.64, t0 * 0.52),
            (0.012, 0.010),
        ]
        catmull_tube(
            body,
            pts,
            rads,
            segs=6,
            samples=1,
            pal_fn=lambda _k, i: pal_top if i in (0, 1, 5) else pal_bot,
            cap_start=pal_bot,
            cap_end=pal_top,
            up_hint=V((0.0, 0.0, 1.0)),
        )

    body.tag = "body"
    # Muscular hunched golden-yellow pangolin torso with strictly symmetric cream belly
    zs = [0.22, 0.33, 0.46, 0.57, 0.66]
    sec = core.Sec(
        [
            (0.22, 0.05, 0.185, 0.155, 0.175),
            (0.33, 0.02, 0.248, 0.212, 0.232),
            (0.46, -0.01, 0.236, 0.198, 0.218),
            (0.57, -0.04, 0.196, 0.168, 0.184),
            (0.66, -0.08, 0.144, 0.132, 0.138),
        ],
        pf=0.92,
        pb=1.10,
    )
    n = 14
    with mat_slot(body, "matte"):
        _sec_torso(body, sec, n, zs, _belly_fn(zs, n, [(0.22, 0.72), (0.46, 0.78), (0.66, 0.58)], "hi", "main"), cap_start="hi", cap_end="main")

    # Pointed ears, brow crest & overlapping swept-back chocolate-brown pangolin crown armor quills
    with mat_slot(body, "matte"):
        body.tag = "head"
        for side in (1, -1):
            catmull_tube(
                body,
                [V((0.112 * side, -0.10, 0.77)), V((0.185 * side, -0.08, 0.86)), V((0.245 * side, -0.04, 0.94))],
                [(0.046, 0.030), (0.048, 0.032), (0.010, 0.008)],
                segs=6,
                samples=1,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
        catmull_tube(
            body,
            [V((0.0, -0.15, 0.795)), V((0.0, -0.17, 0.865)), V((0.0, -0.13, 0.94))],
            [(0.042, 0.030), (0.044, 0.032), (0.010, 0.008)],
            segs=6,
            samples=1,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

        body.sphere((0.0, -0.025, 0.730), 0.168, 0.160, 0.148, "quill_mid", segs=10, rings=6)
        # 5 broad shingled crown armor quills sweeping sleekly backward (NOT thin porcupine spikes!)
        for b, m, t, w0, t0, pt, pb in (
            ((0.0, -0.02, 0.77), (0.0, 0.16, 0.89), (0.0, 0.36, 0.92), 0.125, 0.056, "quill_hi", "quill_dk"),
            ((0.082, -0.02, 0.75), (0.18, 0.15, 0.85), (0.28, 0.32, 0.86), 0.112, 0.050, "quill_mid", "quill_dk"),
            ((-0.082, -0.02, 0.75), (-0.18, 0.15, 0.85), (-0.28, 0.32, 0.86), 0.112, 0.050, "quill_mid", "quill_dk"),
            ((0.122, 0.01, 0.69), (0.22, 0.16, 0.76), (0.31, 0.31, 0.75), 0.100, 0.044, "quill_hi", "quill_mid"),
            ((-0.122, 0.01, 0.69), (-0.22, 0.16, 0.76), (-0.31, 0.31, 0.75), 0.100, 0.044, "quill_hi", "quill_mid"),
        ):
            _quill_blade(b, m, t, w0, t0, pt, pb)

        # Solid dorsal pangolin shell backing + 11 broad shingled overlapping swept-back quills
        body.tag = "body"
        body.limb(
            [
                ((0.0, 0.07, 0.25), 0.184, 0.152),
                ((0.0, 0.07, 0.44), 0.214, 0.174),
                ((0.0, 0.04, 0.62), 0.184, 0.152),
            ],
            "quill_mid",
            segs=10,
            cap_start="quill_dk",
            cap_end="quill_hi",
            smooth_path=False,
        )
        quill_tiers = (
            # Upper shoulder row (5 broad shingled pangolin quills)
            ((0.0, 0.04, 0.61), (0.0, 0.25, 0.68), (0.0, 0.47, 0.67), 0.136, 0.058, "quill_hi", "quill_dk"),
            ((0.090, 0.03, 0.59), (0.20, 0.23, 0.64), (0.32, 0.41, 0.61), 0.118, 0.052, "quill_mid", "quill_dk"),
            ((-0.090, 0.03, 0.59), (-0.20, 0.23, 0.64), (-0.32, 0.41, 0.61), 0.118, 0.052, "quill_mid", "quill_dk"),
            ((0.145, 0.02, 0.52), (0.25, 0.19, 0.55), (0.34, 0.34, 0.52), 0.104, 0.046, "quill_hi", "quill_mid"),
            ((-0.145, 0.02, 0.52), (-0.25, 0.19, 0.55), (-0.34, 0.34, 0.52), 0.104, 0.046, "quill_hi", "quill_mid"),
            # Mid-back row (3 extra-wide armored quills)
            ((0.0, 0.05, 0.47), (0.0, 0.27, 0.49), (0.0, 0.49, 0.46), 0.144, 0.062, "quill_mid", "quill_dk"),
            ((0.105, 0.04, 0.44), (0.22, 0.23, 0.45), (0.34, 0.40, 0.41), 0.124, 0.054, "quill_hi", "quill_dk"),
            ((-0.105, 0.04, 0.44), (-0.22, 0.23, 0.45), (-0.34, 0.40, 0.41), 0.124, 0.054, "quill_hi", "quill_dk"),
            # Lower hip row (3 wide tapering quills)
            ((0.0, 0.06, 0.34), (0.0, 0.26, 0.33), (0.0, 0.46, 0.28), 0.132, 0.056, "quill_hi", "quill_dk"),
            ((0.095, 0.05, 0.32), (0.20, 0.22, 0.30), (0.30, 0.37, 0.25), 0.112, 0.048, "quill_mid", "quill_dk"),
            ((-0.095, 0.05, 0.32), (-0.20, 0.22, 0.30), (-0.30, 0.37, 0.25), 0.112, 0.048, "quill_mid", "quill_dk"),
        )
        for b, m, t, w0, t0, pt, pb in quill_tiers:
            _quill_blade(b, m, t, w0, t0, pt, pb)

    # Seamless deltoid shoulders, muscular forearms & HUGE curved twin white digging scythe-claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.180 * side, -0.02, 0.53), 0.092, 0.088, 0.086, "main", segs=8, rings=5)
        body.tag = tag
        sh = V((0.145 * side, -0.015, 0.53))
        el = V((0.295 * side, -0.11, 0.455))
        wr = V((0.265 * side, -0.27, 0.425))
        with mat_slot(body, "matte"):
            body.sphere((0.180 * side, -0.02, 0.53), 0.078, 0.074, 0.074, "main", segs=8, rings=5)
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.074, 0.070), (0.080, 0.076), (0.068, 0.066)],
                segs=8,
                samples=1,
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
                        wr + V((c_off * 0.9, -0.17, 0.020)),
                        wr + V((c_off * 0.75, -0.32, -0.055)),
                        wr + V((c_off * 0.55, -0.40, -0.170)),
                    ],
                    [(0.026, 0.054), (0.024, 0.050), (0.015, 0.028), (0.005, 0.006)],
                    segs=6,
                    samples=1,
                    pal_fn=lambda _k, i: "hi" if i in (0, 5) else "horn",
                    cap_start="horn",
                    cap_end="hi",
                )

    # Muscular hip sockets + grounded 2-clawed feet with gleaming white digging claws
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.142 * side, 0.02, 0.27), 0.098, 0.098, 0.092, "main", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.160 * side, 0.00, 0.255), 0.098, 0.100, 0.094, "main", segs=8, rings=5)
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
                    segs=5,
                    samples=1,
                    pal_fn="hi",
                    cap_start="horn",
                    cap_end="hi",
                )

    # Thick pointed sandy tail rooted deeply inside rump
    body.tag = "tail"
    catmull_tube(
        body,
        [V((0.0, 0.16, 0.25)), V((0.0, 0.39, 0.20)), V((0.0, 0.58, 0.24))],
        [(0.098, 0.092), (0.066, 0.062), (0.018, 0.018)],
        segs=7,
        samples=1,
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
