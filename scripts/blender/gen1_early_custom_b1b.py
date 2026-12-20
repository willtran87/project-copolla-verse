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
    head_c = (0.0, -0.10, 0.625)
    head_r = (0.168, 0.158, 0.148)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "leg": "#e8b4a8",
            "claw": "#f6f0e4",
            "beak": "#f5dc9c",
            "beak_dk": "#cfa968",
            "wing": "#b84232",
            "wing_hi": "#d45a44",
            "hi_sh": "#d6ba8c",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=14,
        sculpt_rings=9,
    )
    hx, hy, hz = head_c

    def _blade3(b, mid, tip, w_base, w_mid, thick, p_top, p_bot, up_hint):
        b, m, t = Vector(b), Vector(mid), Vector(tip)
        ctrl = m * 2.0 - (b + t) * 0.5
        pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in (0.0, 0.34, 0.68, 0.92)]
        widths = [w_base, w_base * 0.35 + w_mid * 0.75, w_mid * 0.78, w_mid * 0.36]
        thicks = [thick, thick * 0.88, thick * 0.60, thick * 0.30]
        rings = []
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, 3)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, up_hint)
            hw, ht = widths[i] * 0.5, thicks[i] * 0.5
            rings.append([
                p + u * hw - v * (ht * 0.08),
                p + u * (hw * 0.44) + v * (ht * 0.48),
                p + v * (ht * 0.98),
                p - u * (hw * 0.44) + v * (ht * 0.48),
                p - u * hw - v * (ht * 0.08),
                p - v * (ht * 0.68),
            ])
        vr = body.loft(rings, lambda _k, idx: p_top if idx in (0, 1, 2, 3) else p_bot, closed=True, cap_start=p_bot)
        body.fan(vr[-1], t, p_top)

    def _feather(b, d, length, width, p_top, p_bot, bend=(0.0, 0.04, -0.04), thick=0.022, up=Vector((0.0, 0.0, 1.0))):
        b = Vector(b)
        d = Vector(d).normalized()
        tip = b + d * length
        mid = b + d * (length * 0.5) + Vector(bend) * length
        _blade3(b, mid, tip, width * 0.88, width * 1.12, thick, p_top, p_bot, up)

    def _beak_ridge(base, mid, tip, w_base, w_mid, h_base, p_up, p_lo):
        pts = core.catmull([Vector(base), Vector(mid), Vector(tip)], samples=3)
        m = len(pts)
        rings = []
        for i, p in enumerate(pts):
            t = i / max(1, m - 1)
            w = max(0.004, (w_base * (1.0 - t) + w_mid * math.sin(math.pi * min(1.0, t * 0.9))) * (1.0 - 0.86 * (t ** 2.2)))
            h = max(0.004, h_base * (1.0 - 0.78 * (t ** 1.4)))
            hw, hh = w * 0.5, h * 0.5
            rings.append([
                p + Vector((hw, 0.0, 0.0)),
                p + Vector((hw * 0.35, 0.0, hh * 0.80)),
                p + Vector((0.0, 0.0, hh)),
                p + Vector((-hw * 0.35, 0.0, hh * 0.80)),
                p + Vector((-hw, 0.0, 0.0)),
                p + Vector((0.0, 0.0, -hh * 0.65)),
            ])
        vr = body.loft(rings, lambda _k, idx: p_up if idx in (0, 1, 2, 3) else p_lo, closed=True, cap_start=p_lo)
        tan_end = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], Vector(tip) + tan_end * 0.010, p_up)

    # --- head: bold spiky feathered crown crest deeply seated in skull + cheek tufts + stout hooked pale beak
    body.tag = "head"
    with mat_slot(body, "matte"):
        for dx, dy_o, dz_o, d_vec, ln, w, p_top in (
            (0.0, -0.020, 0.010, (0.0, 0.52, 0.86), 0.235, 0.102, "main"),
            (0.0, 0.028, -0.005, (0.0, 0.84, 0.56), 0.220, 0.096, "wing"),
            (0.056, -0.005, 0.005, (0.34, 0.62, 0.72), 0.205, 0.088, "dark"),
            (-0.056, -0.005, 0.005, (-0.34, 0.62, 0.72), 0.205, 0.088, "dark"),
            (0.096, 0.015, -0.018, (0.52, 0.70, 0.48), 0.178, 0.078, "main"),
            (-0.096, 0.015, -0.018, (-0.52, 0.70, 0.48), 0.178, 0.078, "main"),
            (0.042, 0.050, -0.032, (0.24, 0.92, 0.28), 0.165, 0.076, "dark"),
            (-0.042, 0.050, -0.032, (-0.24, 0.92, 0.28), 0.165, 0.076, "dark"),
        ):
            b = Vector((dx * 0.68, hy + dy_o, hz + head_r[2] * 0.56 + dz_o))
            _feather(b, d_vec, ln, w, p_top, "dark", bend=(0.0, 0.04, 0.04), thick=0.030, up=Vector((0.0, -0.35, 1.0)))
        for side in (1, -1):
            b1 = Vector((side * head_r[0] * 0.70, hy + 0.018, hz - 0.012))
            _feather(b1, (side * 0.42, 0.88, 0.12), 0.145, 0.076, "main", "dark", bend=(side * 0.02, 0.03, 0.02), thick=0.026, up=Vector((side * 0.6, 0.0, 0.8)))
            b2 = Vector((side * head_r[0] * 0.66, hy + 0.010, hz - 0.046))
            _feather(b2, (side * 0.36, 0.88, -0.08), 0.125, 0.068, "wing", "dark", bend=(side * 0.02, 0.03, 0.01), thick=0.024, up=Vector((side * 0.6, 0.0, 0.8)))

    with mat_slot(body, "gloss"):
        # Short stout hooked pale bird beak cleanly tucked below Joe's chin (zero face clipping)
        b_root = Vector((0.0, hy - head_r[1] * 0.52, hz - head_r[2] * 0.64))
        b_mid = Vector((0.0, hy - head_r[1] - 0.062, hz - head_r[2] * 0.66))
        b_tip = Vector((0.0, hy - head_r[1] - 0.112, hz - head_r[2] * 0.94))
        _beak_ridge(b_root, b_mid, b_tip, 0.080, 0.062, 0.056, "beak", "beak_dk")
        lb_root = Vector((0.0, hy - head_r[1] * 0.52, hz - head_r[2] * 0.80))
        lb_mid = Vector((0.0, hy - head_r[1] - 0.044, hz - head_r[2] * 0.82))
        lb_tip = Vector((0.0, hy - head_r[1] - 0.076, hz - head_r[2] * 0.84))
        _beak_ridge(lb_root, lb_mid, lb_tip, 0.060, 0.044, 0.030, "beak_dk", "beak_dk")

    # --- body: chunky rust-brown sparrow torso with warm brown-and-tan ruffled breast plumage (strictly L/R symmetric)
    body.tag = "body"
    hip_z, top_z = 0.22, 0.55
    torso = core.Sec(
        [
            (0.13, 0.065, 0.125, 0.120, 0.135),
            (0.22, 0.040, 0.222, 0.204, 0.214),
            (0.34, 0.005, 0.252, 0.228, 0.232),
            (0.45, -0.040, 0.206, 0.188, 0.194),
            (top_z, -0.080, 0.132, 0.122, 0.130),
        ],
        pf=0.92,
        pb=1.0,
    )
    n_t = 18
    zs = [0.13 + (top_z - 0.13) * k / 9 for k in range(10)]
    front_3 = core.ring_front_set(n_t, 3)
    front_2 = core.ring_front_set(n_t, 2)
    back_2 = core.ring_back_set(n_t, 2)

    def _spearow_torso_pal(k: int, i: int) -> str:
        if (2 <= k <= 6 and i in front_3) or ((k == 1 or k >= 7) and i in front_2):
            return "hi_sh" if k <= 2 else "hi"
        if i in back_2 and k >= 2:
            return "dark"
        return "main"

    body.loft([torso.ring(z, n_t) for z in zs], _spearow_torso_pal, closed=True, cap_start="main", cap_end="main")

    # --- lush symmetric ruffled neck/shoulder & upper-breast plumage scallops
    with mat_slot(body, "matte"):
        body.rounded_belt_or_collar((0.0, -0.068, 0.525), 0.146, 0.138, 0.056, "main", "wing", segs=14)
        # Upper scalloped ruff (12 symmetric feathers around neck/chest)
        for i in range(12):
            ang = -math.pi * 0.5 + 2.0 * math.pi * i / 12.0
            ca, sa = math.cos(ang), math.sin(ang)
            is_front = sa < -0.25
            b = Vector((ca * 0.134, -0.062 + sa * 0.124, 0.535))
            d = Vector((ca * 0.52, sa * 0.48, -0.74)).normalized()
            p_top = "hi" if is_front else ("wing" if i % 2 == 0 else "main")
            p_bot = "hi_sh" if is_front else "dark"
            _feather(b, d, 0.148 if is_front else 0.162, 0.104, p_top, p_bot, bend=(ca * 0.04, sa * 0.04, -0.02), thick=0.025, up=Vector((ca, sa, 0.45)).normalized())
        # Lower front ruffled tan breast tufts (strictly symmetric across X=0, blending naturally into chest)
        for x_off, z_off, ln, w, p_t, p_b in (
            (0.0, 0.458, 0.115, 0.095, "hi", "hi_sh"),
            (0.068, 0.454, 0.112, 0.088, "hi", "hi_sh"),
            (-0.068, 0.454, 0.112, 0.088, "hi", "hi_sh"),
            (0.128, 0.448, 0.106, 0.082, "hi", "hi_sh"),
            (-0.128, 0.448, 0.106, 0.082, "hi", "hi_sh"),
        ):
            _feather(Vector((x_off, -0.192, z_off)), Vector((x_off * 1.4, -0.35, -0.92)), ln, w, p_t, p_b, bend=(0.0, -0.03, -0.02), thick=0.022, up=Vector((x_off * 2.0, -1.0, 0.25)).normalized())

    # --- rich layered scalloped crimson-brown/mahogany feathered wings with sculpted primary feathers
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.15 * side, -0.01, 0.45))
        body.sphere(sh, 0.068, 0.064, 0.064, "wing", segs=10, rings=5)
        body.tag = tag
        el = Vector((0.31 * side, 0.06, 0.56))
        wr = Vector((0.50 * side, 0.14, 0.67))
        tp = Vector((0.70 * side, 0.25, 0.74))
        pts = [sh, el, wr, tp]
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.058, 0.056, 0.054, "wing", segs=8, rings=5)
            catmull_tube(
                body,
                pts,
                [(0.050, 0.044), (0.042, 0.038), (0.034, 0.028), (0.015, 0.014)],
                segs=8,
                samples=3,
                pal_fn="wing",
                cap_start="wing",
                cap_end="main",
            )
            # Compact upper-covert bolster strictly tucked inside feather roots (no flat sheet peeking out)
            w_out = [
                [sh + Vector((0, 0, 0.010)), el + Vector((0, 0, 0.010)), wr + Vector((0, 0, 0.008)), tp],
                [Vector((0.17 * side, 0.08, 0.40)), Vector((0.32 * side, 0.14, 0.50)), Vector((0.49 * side, 0.21, 0.61)), tp + Vector((-0.02 * side, 0.04, -0.02))],
            ]
            w_in = [[p + Vector((0.0, 0.012, -0.014)) for p in row] for row in w_out]
            body.shell(w_out, w_in, "wing", "main", pal_rim="dark")

            spar = core.catmull(pts, samples=5)
            ns = len(spar)
            chv = _V((0.0, 0.72, -0.68), side).normalized()
            outward = Vector((side * 0.30, -0.15, 1.0))

            def _wblade(u, length, width, swing, pt, pb, off):
                idx = min(ns - 1, max(0, int(round(u * (ns - 1)))))
                tan = (spar[min(ns - 1, idx + 1)] - spar[max(0, idx - 1)]).normalized()
                d = (chv * (1.0 - swing) + tan * swing).normalized()
                nrm = tan.cross(d)
                nrm = nrm.normalized() if nrm.length > 1e-4 else Vector((0.0, 0.0, 1.0))
                if nrm.dot(outward) < 0:
                    nrm = -nrm
                _feather(spar[idx] + nrm * off, d, length, width, pt, pb, bend=(0.0, 0.04, -0.04), thick=0.024, up=nrm)

            # Tier 1: Broad overlapping mahogany/rust secondary flight feathers (6)
            for j in range(6):
                u = 0.08 + 0.44 * (j / 5.0)
                scallop = 0.92 + 0.14 * (j % 2)
                _wblade(u, 0.32 * scallop, 0.128, 0.10 + 0.18 * (j / 5.0), "main" if j % 2 == 0 else "dark", "dark", -0.012)
            # Tier 2: Sculpted sweeping primary feathers with pale-tan tips (6)
            for j in range(6):
                f = j / 5.0
                u = 0.52 + 0.48 * f
                _wblade(u, 0.44 * (1.0 - 0.24 * f * f), 0.122 * (1.0 - 0.16 * f), 0.28 + 0.56 * f, "hi" if j >= 3 else "main", "dark", -0.018 + 0.002 * j)
            # Tier 3: Lush scalloped crimson-brown upper coverts (6)
            for j in range(6):
                f = j / 5.0
                u = 0.08 + 0.72 * f
                _wblade(u, 0.20 * (1.0 - 0.20 * f), 0.126, 0.14 + 0.44 * f, "wing_hi" if j % 2 == 0 else "wing", "main", 0.016)

    # --- notched fanned brown & dark-tipped tail feathers
    body.tag = "tail"
    tb = Vector((0.0, 0.15, 0.25))
    with mat_slot(body, "matte"):
        for j in range(6):
            f = (j / 5.0) * 2.0 - 1.0
            ang = math.radians(26.0) * f
            notch = 0.78 + 0.24 * abs(f)
            d = Vector((math.sin(ang), math.cos(ang), 0.20 - 0.04 * abs(f))).normalized()
            _feather(tb, d, 0.36 * notch, 0.098, "main" if j in (0, 2, 3, 5) else "dark", "dark", bend=(0.0, 0.0, -0.03), thick=0.022, up=Vector((0.0, 0.0, 1.0)))
        for j in range(4):
            f = (j / 3.0) * 2.0 - 1.0
            ang = math.radians(20.0) * f
            d = Vector((math.sin(ang), math.cos(ang), 0.26 - 0.04 * abs(f))).normalized()
            _feather(tb + Vector((0.0, 0.0, 0.018)), d, 0.28 * (0.85 + 0.15 * abs(f)), 0.092, "wing" if j in (0, 3) else "main", "dark", bend=(0.0, 0.0, -0.02), thick=0.020, up=Vector((0.0, 0.0, 1.0)))

    # --- sturdy feathered pantaloons & pink 3-toed bird talons
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.096 * side, 0.01, 0.225), 0.088, 0.092, 0.088, "main", segs=10, rings=5)
        body.tag = tag
        biped_leg(body, side, tag, 0.096, 0.20, 0.044, 0.026, "leg", "leg", pal_claw="claw", claw_count=3, foot_size=(0.124, 0.158, 0.044))

    bones = [
        ("Root", None, (0.0, 0.05, 0.12), (0.0, 0.05, hip_z)),
        ("Body", "Root", (0.0, 0.05, hip_z), (0.0, -0.08, top_z)),
        ("Head", "Body", (0.0, -0.08, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.15, 0.25), (0.0, 0.48, 0.32)),
        ("Arm.L", "Body", (0.15, -0.01, 0.45), (0.70, 0.25, 0.74)),
        ("Arm.R", "Body", (-0.15, -0.01, 0.45), (-0.70, 0.25, 0.74)),
        ("Leg.L", "Root", (0.096, 0.0, hip_z), (0.096, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.096, 0.0, hip_z), (-0.096, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


# ======================================================================================
# FEAROW  (#022) - sinuous neck, jagged crimson cockscomb, draped beige collar, arched wings
# ======================================================================================
def build_fearowjoe(spec: dict):
    head_c = (0.0, -0.24, 1.07)
    head_r = (0.148, 0.144, 0.134)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "leg": "#d49b94",
            "claw": "#f4eee2",
            "beak": "#e8ba58",
            "beak_dk": "#c28e32",
            "crest": "#db323c",
            "crest_hi": "#f05458",
            "crest_dk": "#9c1b26",
            "hi_sh": "#d4bc8e",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=14,
        sculpt_rings=9,
    )
    hx, hy, hz = head_c

    def _blade3(b, mid, tip, w_base, w_mid, thick, p_top, p_bot, up_hint):
        b, m, t = Vector(b), Vector(mid), Vector(tip)
        ctrl = m * 2.0 - (b + t) * 0.5
        pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in (0.0, 0.34, 0.68, 0.92)]
        widths = [w_base, w_base * 0.35 + w_mid * 0.75, w_mid * 0.78, w_mid * 0.36]
        thicks = [thick, thick * 0.88, thick * 0.60, thick * 0.30]
        rings = []
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, 3)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, up_hint)
            hw, ht = widths[i] * 0.5, thicks[i] * 0.5
            rings.append([
                p + u * hw - v * (ht * 0.08),
                p + u * (hw * 0.44) + v * (ht * 0.48),
                p + v * (ht * 0.98),
                p - u * (hw * 0.44) + v * (ht * 0.48),
                p - u * hw - v * (ht * 0.08),
                p - v * (ht * 0.68),
            ])
        vr = body.loft(rings, lambda _k, idx: p_top if idx in (0, 1, 2, 3) else p_bot, closed=True, cap_start=p_bot)
        body.fan(vr[-1], t, p_top)

    def _feather(b, d, length, width, p_top, p_bot, bend=(0.0, 0.04, -0.04), thick=0.022, up=Vector((0.0, 0.0, 1.0))):
        b = Vector(b)
        d = Vector(d).normalized()
        tip = b + d * length
        mid = b + d * (length * 0.5) + Vector(bend) * length
        _blade3(b, mid, tip, width * 0.88, width * 1.12, thick, p_top, p_bot, up)

    def _beak_ridge(base, mid, tip, w_base, w_mid, h_base, p_up, p_lo):
        pts = core.catmull([Vector(base), Vector(mid), Vector(tip)], samples=3)
        m = len(pts)
        rings = []
        for i, p in enumerate(pts):
            t = i / max(1, m - 1)
            w = max(0.004, (w_base * (1.0 - t) + w_mid * math.sin(math.pi * min(1.0, t * 0.9))) * (1.0 - 0.88 * (t ** 2.0)))
            h = max(0.004, h_base * (1.0 - 0.82 * (t ** 1.35)))
            hw, hh = w * 0.5, h * 0.5
            rings.append([
                p + Vector((hw, 0.0, 0.0)),
                p + Vector((hw * 0.35, 0.0, hh * 0.80)),
                p + Vector((0.0, 0.0, hh)),
                p + Vector((-hw * 0.35, 0.0, hh * 0.80)),
                p + Vector((-hw, 0.0, 0.0)),
                p + Vector((0.0, 0.0, -hh * 0.65)),
            ])
        vr = body.loft(rings, lambda _k, idx: p_up if idx in (0, 1, 2, 3) else p_lo, closed=True, cap_start=p_lo)
        tan_end = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], Vector(tip) + tan_end * 0.012, p_up)

    # --- head: bold jagged crimson-red cockscomb crest deeply seated in skull + long sharp golden-tan spear-beak
    body.tag = "head"
    with mat_slot(body, "gloss"):
        # Sagittal cockscomb ridge seated deeply inside skull
        body.sphere((0.0, hy + 0.015, hz + head_r[2] * 0.60), 0.074, 0.100, 0.064, "crest_dk", segs=10, rings=5)
        for dx, dy_off, dz_off, ln, lean, w, p_top, up_v in (
            (0.0, -0.062, 0.022, 0.29, 0.06, 0.128, "crest_hi", (0.78, 0.0, 0.62)),
            (0.024, -0.022, 0.018, 0.37, 0.30, 0.144, "crest_hi", (0.74, 0.0, 0.67)),
            (-0.024, -0.022, 0.018, 0.37, 0.30, 0.144, "crest_hi", (-0.74, 0.0, 0.67)),
            (0.064, 0.005, 0.005, 0.29, 0.48, 0.112, "crest", (0.76, 0.0, 0.65)),
            (-0.064, 0.005, 0.005, 0.29, 0.48, 0.112, "crest", (-0.76, 0.0, 0.65)),
            (0.0, 0.032, 0.005, 0.35, 0.68, 0.130, "crest", (0.68, 0.0, 0.73)),
            (0.0, 0.068, -0.015, 0.28, 1.05, 0.112, "crest", (0.62, 0.0, 0.78)),
        ):
            b = Vector((dx * 0.55, hy + dy_off, hz + head_r[2] * 0.52 + dz_off))
            d = Vector((dx * 1.35, 0.30 + lean, 0.96))
            _feather(b, d, ln, w, p_top, "crest_dk", bend=(0.0, 0.06, 0.02), thick=0.044, up=Vector(up_v))

        # Long sharp golden-tan heron-like spear-beak cleanly seated below Joe's chin (zero face clipping)
        b_root = Vector((0.0, hy - head_r[1] * 0.48, hz - head_r[2] * 0.66))
        b_mid = Vector((0.0, hy - head_r[1] - 0.16, hz - head_r[2] * 0.72))
        b_tip = Vector((0.0, hy - head_r[1] - 0.36, hz - head_r[2] * 0.98))
        _beak_ridge(b_root, b_mid, b_tip, 0.088, 0.060, 0.062, "beak", "beak_dk")
        lb_root = Vector((0.0, hy - head_r[1] * 0.48, hz - head_r[2] * 0.82))
        lb_mid = Vector((0.0, hy - head_r[1] - 0.14, hz - head_r[2] * 0.86))
        lb_tip = Vector((0.0, hy - head_r[1] - 0.29, hz - head_r[2] * 0.96))
        _beak_ridge(lb_root, lb_mid, lb_tip, 0.064, 0.042, 0.032, "beak_dk", "beak_dk")

    # --- muscular forward-poised brown raptor torso (rich faceted volume, no awkward black band)
    body.tag = "body"
    hip_z, top_z = 0.42, 0.82
    torso = core.Sec(
        [
            (0.30, 0.085, 0.138, 0.125, 0.142),
            (0.42, 0.045, 0.222, 0.198, 0.214),
            (0.56, -0.005, 0.244, 0.216, 0.226),
            (0.69, -0.052, 0.196, 0.172, 0.184),
            (top_z, -0.090, 0.122, 0.112, 0.120),
        ],
        pf=0.90,
        pb=1.0,
    )
    n_t = 18
    zs = [0.30 + (top_z - 0.30) * k / 8 for k in range(9)]
    back_3 = core.ring_back_set(n_t, 3)
    body.loft(
        [torso.ring(z, n_t) for z in zs],
        lambda _k, i: "dark" if i in back_3 else "main",
        closed=True,
        cap_start="main",
        cap_end="main",
    )

    # --- muscular S-curved brown raptor neck seated deeply into torso & head
    catmull_tube(
        body,
        [(0.0, -0.075, 0.72), (0.0, -0.045, 0.83), (0.0, -0.095, 0.93), (0.0, -0.170, 1.00), (0.0, -0.235, 1.04)],
        [(0.114, 0.106), (0.092, 0.086), (0.076, 0.072), (0.068, 0.064), (0.068, 0.064)],
        segs=12,
        samples=3,
        pal_fn="main",
        cap_start="main",
        cap_end="main",
    )

    # --- lush shaggy cream-tan feathered neck ruff (3 staggered symmetric tiers)
    with mat_slot(body, "matte"):
        body.rounded_belt_or_collar((0.0, -0.072, 0.795), 0.132, 0.126, 0.062, "hi", "hi_sh", segs=14)
        for i in range(12):
            ang = -math.pi * 0.5 + 2.0 * math.pi * i / 12.0
            ca, sa = math.cos(ang), math.sin(ang)
            b = Vector((ca * 0.118, -0.072 + sa * 0.114, 0.818))
            d = Vector((ca * 0.58, sa * 0.58, -0.70)).normalized()
            _feather(b, d, 0.245, 0.136, "hi", "hi_sh", bend=(ca * 0.04, sa * 0.04, -0.03), thick=0.028, up=Vector((ca, sa, 0.45)).normalized())
        for i in range(10):
            ang = -math.pi * 0.5 + 2.0 * math.pi * (i + 0.5) / 10.0
            ca, sa = math.cos(ang), math.sin(ang)
            b = Vector((ca * 0.088, -0.068 + sa * 0.084, 0.880))
            d = Vector((ca * 0.52, sa * 0.52, -0.78)).normalized()
            _feather(b, d, 0.195, 0.114, "hi", "hi_sh", bend=(ca * 0.04, sa * 0.04, -0.02), thick=0.024, up=Vector((ca, sa, 0.45)).normalized())
        for i in range(8):
            ang = -math.pi * 0.5 + 2.0 * math.pi * i / 8.0
            ca, sa = math.cos(ang), math.sin(ang)
            b = Vector((ca * 0.072, -0.090 + sa * 0.068, 0.945))
            d = Vector((ca * 0.46, sa * 0.46, -0.84)).normalized()
            _feather(b, d, 0.145, 0.094, "hi", "hi_sh", bend=(ca * 0.03, sa * 0.03, -0.02), thick=0.022, up=Vector((ca, sa, 0.45)).normalized())

    # --- massive wide sweeping multi-layered brown & cream-tipped sculpted feathered wings
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.14 * side, 0.01, 0.75))
        body.sphere(sh, 0.072, 0.068, 0.068, "main", segs=10, rings=5)
        body.tag = tag
        el = Vector((0.42 * side, 0.03, 0.96))
        wr = Vector((0.76 * side, 0.08, 1.18))
        tp = Vector((1.10 * side, 0.18, 1.30))
        pts = [sh, el, wr, tp]
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.062, 0.058, 0.056, "main", segs=10, rings=5)
            catmull_tube(
                body,
                pts,
                [(0.056, 0.048), (0.048, 0.042), (0.038, 0.032), (0.016, 0.015)],
                segs=8,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="hi",
            )
            # Compact upper-covert bolster strictly tucked inside feather roots (zero flat sheet!)
            w_out = [
                [sh + Vector((0, 0, 0.012)), el + Vector((0, 0, 0.012)), wr + Vector((0, 0, 0.010)), tp],
                [Vector((0.18 * side, 0.12, 0.67)), Vector((0.44 * side, 0.15, 0.85)), Vector((0.74 * side, 0.19, 1.04)), tp + Vector((-0.03 * side, 0.05, -0.04))],
            ]
            w_in = [[p + Vector((0.0, 0.014, -0.016)) for p in row] for row in w_out]
            body.shell(w_out, w_in, "main", "dark", pal_rim="dark")

            spar = core.catmull(pts, samples=5)
            ns = len(spar)
            chv = _V((0.0, 0.82, -0.58), side).normalized()
            outward = Vector((side * 0.22, -0.10, 1.0))

            def _fblade(u, length, width, swing, pt, pb, off):
                idx = min(ns - 1, max(0, int(round(u * (ns - 1)))))
                tan = (spar[min(ns - 1, idx + 1)] - spar[max(0, idx - 1)]).normalized()
                d = (chv * (1.0 - swing) + tan * swing).normalized()
                nrm = tan.cross(d)
                nrm = nrm.normalized() if nrm.length > 1e-4 else Vector((0.0, 0.0, 1.0))
                if nrm.dot(outward) < 0:
                    nrm = -nrm
                _feather(spar[idx] + nrm * off, d, length, width, pt, pb, bend=(0.0, 0.05, -0.05), thick=0.026, up=nrm)

            # Tier 1: Broad overlapping brown secondary flight feathers (7)
            for j in range(7):
                u = 0.06 + 0.44 * (j / 6.0)
                _fblade(u, 0.46 * (0.94 + 0.06 * math.sin(j)), 0.174, 0.06 + 0.18 * (j / 6.0), "main", "dark", -0.014)
            # Tier 2: Dramatic sweeping brown & cream-tipped outer primary feathers (8)
            for j in range(8):
                f = j / 7.0
                u = 0.50 + 0.50 * f
                _fblade(u, 0.62 * (1.0 - 0.24 * f * f), 0.158 * (1.0 - 0.18 * f), 0.24 + 0.62 * f, "hi" if j >= 4 else "main", "dark", -0.020 + 0.002 * j)
            # Tier 3: Sculpted brown & dark-shaded upper covert feathers (7)
            for j in range(7):
                f = j / 6.0
                u = 0.06 + 0.78 * f
                _fblade(u, 0.28 * (1.0 - 0.24 * f), 0.158, 0.10 + 0.48 * f, "main" if j % 2 == 0 else "dark", "dark", 0.018)

    # --- long pointed forked raptor tail plumes (two-tier V-fork)
    body.tag = "tail"
    tb = Vector((0.0, 0.15, 0.45))
    with mat_slot(body, "matte"):
        for ang_deg, ln, pal_t in (
            (-21.0, 0.60, "main"),
            (-14.0, 0.54, "dark"),
            (-7.0, 0.46, "main"),
            (0.0, 0.40, "hi"),
            (7.0, 0.46, "main"),
            (14.0, 0.54, "dark"),
            (21.0, 0.60, "main"),
        ):
            ang = math.radians(ang_deg)
            d = Vector((math.sin(ang), math.cos(ang), -0.04)).normalized()
            _feather(tb, d, ln, 0.118, pal_t, "dark", bend=(0.0, 0.0, -0.03), thick=0.024, up=Vector((0.0, 0.0, 1.0)))
        for ang_deg, ln, pal_t in ((-15.0, 0.44, "hi"), (-5.0, 0.36, "main"), (5.0, 0.36, "main"), (15.0, 0.44, "hi")):
            ang = math.radians(ang_deg)
            d = Vector((math.sin(ang), math.cos(ang), 0.03)).normalized()
            _feather(tb + Vector((0.0, 0.0, 0.022)), d, ln, 0.104, pal_t, "dark", bend=(0.0, 0.0, -0.02), thick=0.020, up=Vector((0.0, 0.0, 1.0)))

    # --- sturdy muscular feathered thighs & raptor shins + fierce gripped 3-toed talons
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hip = Vector((0.112 * side, 0.02, 0.42))
        body.sphere(hip, 0.095, 0.095, 0.090, "main", segs=10, rings=5)
        body.tag = tag
        hock = Vector((0.118 * side, 0.04, 0.23))
        ank = Vector((0.114 * side, -0.02, 0.052))
        with mat_slot(body, "matte"):
            body.limb(
                [(hip, 0.102, 0.108), (hip.lerp(hock, 0.58), 0.078, 0.082), (hock, 0.048, 0.050)],
                "main",
                segs=10,
                cap_start="main",
                cap_end="main",
            )
            body.limb(
                [(hock, 0.038, 0.038), (ank, 0.030, 0.032)],
                "leg",
                segs=8,
                cap_start="leg",
                cap_end="leg",
            )
            arched_paw(body, 0.114 * side, -0.082, 0.0, 0.112, 0.195, 0.048, "leg", pal_claw="claw", claw_count=3, claw_len=0.062, claw_r=0.016)
            # Rear hallux talon gripping backward
            body.limb(
                [(Vector((0.114 * side, 0.00, 0.034)), 0.016, 0.016), (Vector((0.114 * side, 0.065, 0.020)), 0.012, 0.012)],
                "leg",
                segs=6,
                cap_end="leg",
            )
            with mat_slot(body, "gloss"):
                body.cone(Vector((0.114 * side, 0.062, 0.020)), Vector((0.114 * side, 0.102, 0.002)), 0.012, "claw", segs=6, r_tip=0.002)

    bones = [
        ("Root", None, (0.0, 0.05, 0.22), (0.0, 0.05, hip_z)),
        ("Body", "Root", (0.0, 0.05, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.15, 0.45), (0.0, 0.72, 0.42)),
        ("Arm.L", "Body", (0.14, 0.01, 0.75), (1.10, 0.18, 1.30)),
        ("Arm.R", "Body", (-0.14, 0.01, 0.75), (-1.10, 0.18, 1.30)),
        ("Leg.L", "Root", (0.112, 0.02, hip_z), (0.114, -0.02, 0.02)),
        ("Leg.R", "Root", (-0.112, 0.02, hip_z), (-0.114, -0.02, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_ekans_b1b(spec: dict):
    """Custom builder for Ekans (#023): continuous spiral-coiled lilac serpent with S-neck, golden collar, ventral belly scales & multi-bulb rattle."""
    head_c = (0.0, -0.09, 0.80)
    head_r = (0.146, 0.156, 0.124)
    col, mat_pal, body, pal = _setup(
        spec,
        {
            "band_dk": "#683c82",
            "belly_lt": "#f2da78",
            "rattle_lt": "#f4e6b8",
            "rattle_dk": "#cfa442",
            "tongue": "#e65475",
        },
        head_c,
        head_r,
        scale=(0.80, 0.76),
    )
    V = Vector

    def _serpent_loft(ctrl, radii, v_dir_fn, segs, samples, pal_fn, tag_fn=None, cap_start="main", cap_end="main", flatten_bottom=0.0):
        pts = core.catmull([V(p) for p in ctrl], samples=samples)
        rv = core.catmull(
            [V((r[0], r[1], 0.0)) if isinstance(r, (tuple, list)) else V((r, r, 0.0)) for r in radii],
            samples=samples,
        )
        m = len(pts)
        rings = []
        for i, (p, r) in enumerate(zip(pts, rv)):
            tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
            tan = V((0.0, 0.0, 1.0)) if tan.length < 1e-6 else tan.normalized()
            v_hint = v_dir_fn(p, i, m)
            d = v_hint - tan * v_hint.dot(tan)
            if d.length < 1e-4:
                d = V((0.0, -1.0, 0.0)) - tan * V((0.0, -1.0, 0.0)).dot(tan)
            d.normalize()
            lat = tan.cross(d).normalized()
            rx, ry = max(1e-3, r.x), max(1e-3, r.y)
            flat = flatten_bottom * (1.0 - core.smooth(0.14, 0.28, p.z))
            ring = []
            for k in range(segs):
                ang = 2.0 * math.pi * k / segs
                ca, sa = math.cos(ang), math.sin(ang)
                rad_d = ry * (1.0 - flat * max(0.0, ca))
                ring.append(p + d * (rad_d * ca) + lat * (rx * sa))
            rings.append(ring)

        prev_tag = body.tag
        vr = []
        for i, r in enumerate(rings):
            if tag_fn is not None:
                body.tag = tag_fn(pts[i], i, m)
            vr.append([body.vert(pt) for pt in r])
        body.tag = prev_tag

        for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
            p_mid = (pts[k] + pts[k + 1]) * 0.5
            for i in range(segs):
                j = (i + 1) % segs
                p_name = pal_fn(k, i, p_mid) if callable(pal_fn) else pal_fn
                body.face((a[i], a[j], b[j], b[i]), p_name)
        if cap_start:
            body.face(vr[0][::-1], cap_start)
        if cap_end:
            body.face(vr[-1], cap_end)
        return pts

    segs = 16
    ventral_set = core.ring_front_set(segs, 2)

    with mat_slot(body, "matte"):
        # Continuous graceful spiral coil rising seamlessly into proud S-curved neck & occiput
        body_ctrl = [
            V((0.36, 0.06, 0.120)),
            V((0.28, -0.21, 0.118)),
            V((0.00, -0.34, 0.118)),
            V((-0.28, -0.21, 0.122)),
            V((-0.32, 0.09, 0.140)),
            V((-0.02, 0.30, 0.185)),
            V((0.23, 0.15, 0.240)),
            V((0.15, -0.09, 0.290)),
            V((0.04, -0.10, 0.335)),
            V((-0.02, -0.02, 0.380)),
            V((-0.02, 0.07, 0.435)),
            V((0.00, 0.12, 0.510)),
            V((0.00, 0.09, 0.605)),
            V((0.00, -0.01, 0.705)),
            V((0.00, -0.075, 0.790)),
        ]
        body_rads = [
            (0.066, 0.062),
            (0.100, 0.094),
            (0.118, 0.110),
            (0.122, 0.114),
            (0.122, 0.114),
            (0.120, 0.112),
            (0.112, 0.104),
            (0.104, 0.096),
            (0.100, 0.094),
            (0.098, 0.092),
            (0.096, 0.090),
            (0.096, 0.090),
            (0.094, 0.088),
            (0.090, 0.084),
            (0.094, 0.088),
        ]

        def _ventral_dir(p, _i, _m):
            w = core.smooth(0.26, 0.42, p.z)
            return V((0.0, -0.30 * (1.0 - w) - 1.0 * w, -1.0 * (1.0 - w))).normalized()

        def _ekans_pal(k, i, p_mid):
            # Bold golden neck collar band (clean lilac transition above & below, matching Gen-1 Ekans)
            if 0.565 <= p_mid.z <= 0.628:
                return "hi"
            if i in ventral_set and p_mid.z < 0.735:
                return "belly_lt" if (k % 2 == 0) else "hi"
            return "main"

        _serpent_loft(
            body_ctrl,
            body_rads,
            _ventral_dir,
            segs=segs,
            samples=4,
            pal_fn=_ekans_pal,
            tag_fn=lambda _p, _i, _m: "body",
            cap_start="main",
            cap_end="main",
            flatten_bottom=0.14,
        )

        # Smooth tapered tail stem curving into sculpted 5-bead rattlesnake rattle (tightly rooted in coil)
        body.tag = "tail"
        rattle_ctrl = [
            V((0.28, 0.00, 0.120)),
            V((0.36, 0.06, 0.125)),
            V((0.42, 0.08, 0.200)),
            V((0.435, 0.08, 0.258)),
            V((0.43, 0.08, 0.296)),
            V((0.425, 0.075, 0.336)),
            V((0.415, 0.070, 0.372)),
            V((0.405, 0.065, 0.410)),
            V((0.392, 0.060, 0.442)),
            V((0.378, 0.055, 0.474)),
            V((0.362, 0.050, 0.502)),
            V((0.348, 0.045, 0.528)),
        ]
        rattle_rads = [
            (0.070, 0.066),
            (0.058, 0.054),
            (0.042, 0.042),
            (0.058, 0.058),
            (0.036, 0.036),
            (0.056, 0.056),
            (0.033, 0.033),
            (0.050, 0.050),
            (0.028, 0.028),
            (0.040, 0.040),
            (0.022, 0.022),
            (0.006, 0.006),
        ]

        def _rattle_pal(_k, _i, p_mid):
            if p_mid.z < 0.225:
                return "main"
            seg_idx = int((p_mid.z - 0.225) / 0.065)
            return "rattle_lt" if (seg_idx % 2 == 0) else "rattle_dk"

        _serpent_loft(
            rattle_ctrl,
            rattle_rads,
            lambda _p, _i, _m: V((0.0, -1.0, 0.0)),
            segs=12,
            samples=2,
            pal_fn=_rattle_pal,
            cap_start="main",
            cap_end="rattle_lt",
        )

    # Sleek viper jawline & forked pink tongue cleanly below chin
    body.tag = "head"
    with mat_slot(body, "matte"):
        # Sleek contoured lower jaw cleanly below Joe's chin
        body.cone((0.0, -0.04, 0.708), (0.0, -0.195, 0.690), (0.102, 0.040), "main", segs=10, r_tip=0.054)
        body.cone((0.0, -0.185, 0.688), (0.0, -0.270, 0.644), (0.016, 0.008), "tongue", segs=6, r_tip=0.007)
        for side in (1, -1):
            body.cone((0.007 * side, -0.254, 0.650), (0.025 * side, -0.302, 0.628), (0.008, 0.005), "tongue", segs=5, r_tip=0.002)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((0.040 * side, -0.188, 0.690), (0.038 * side, -0.198, 0.656), (0.010, 0.008), "horn", segs=5, r_tip=0.003)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.02, 0.34), (0.0, -0.03, 0.68)),
        ("Head", "Body", (0.0, -0.03, 0.68), (0.0, -0.09, 0.94)),
        ("Tail", "Root", (0.36, 0.06, 0.12), (0.37, 0.06, 0.50)),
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
            "body": lambda co: {"Root": 1.0 - core.smooth(0.28, 0.48, co.z), "Body": core.smooth(0.28, 0.48, co.z)},
            "tail": lambda co: {"Root": 1.0 - core.smooth(0.12, 0.22, co.z), "Tail": core.smooth(0.12, 0.22, co.z)},
        },
    )


def build_arbokjoe(spec: dict):
    head_c = (0.0, -0.125, 0.865)
    head_r = (0.160, 0.152, 0.142)
    col, mat_pal, body, pal = _setup(
        spec,
        {
            "hood_rim": "#542a76",
            "belly": "#cab2de",
            "eye_gold": "#f7d646",
            "eye_red": "#dc2632",
            "eye_blk": "#161220",
            "fang": "#f8f4e8",
            "tongue": "#e6526c",
        },
        head_c,
        head_r,
        scale=(0.76, 0.72),
    )
    V = Vector

    # --- 1. Thick, supple, tightly coiled royal-purple serpent body with dark bands & lavender-cream ventral scutes ---
    body.tag = "root"
    coil_pts = [
        V((0.33, 0.25, 0.10)),
        V((0.42, 0.00, 0.125)),
        V((0.30, -0.26, 0.132)),
        V((0.00, -0.34, 0.136)),
        V((-0.30, -0.26, 0.132)),
        V((-0.42, 0.00, 0.135)),
        V((-0.28, 0.26, 0.175)),
        V((0.00, 0.32, 0.225)),
        V((0.27, 0.22, 0.265)),
        V((0.24, -0.10, 0.272)),
        V((0.00, -0.19, 0.275)),
        V((-0.24, -0.10, 0.272)),
        V((-0.21, 0.15, 0.295)),
        V((0.00, 0.19, 0.325)),
    ]
    coil_rads = [
        (0.078, 0.072),
        (0.122, 0.112),
        (0.138, 0.126),
        (0.144, 0.132),
        (0.138, 0.126),
        (0.134, 0.122),
        (0.134, 0.122),
        (0.134, 0.122),
        (0.128, 0.118),
        (0.124, 0.114),
        (0.124, 0.114),
        (0.124, 0.114),
        (0.128, 0.118),
        (0.138, 0.128),
    ]

    def _coil_pal(k, i):
        # Ventral lavender-cream plates on lower/front face; crisp dark dorsal saddle bands along coils
        if i in (5, 6, 7, 8):
            return "belly"
        if (k % 6 == 0) and i not in (4, 9):
            return "dark"
        return "main"

    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            coil_pts,
            coil_rads,
            segs=14,
            samples=3,
            pal_fn=_coil_pal,
            cap_start="dark",
            cap_end="main",
            up_hint=V((0.0, 0.0, 1.0)),
        )
        # Solid anatomical transition anchoring rising torso into upper coil center
        body.sphere((0.0, 0.17, 0.325), 0.152, 0.146, 0.142, "main", segs=14, rings=6)

        # Graceful S-curved upturned tapering tail tip extending cleanly from outer coil end
        body.tag = "tail"
        catmull_tube(
            body,
            [
                V((0.33, 0.25, 0.10)),
                V((0.43, 0.33, 0.14)),
                V((0.49, 0.29, 0.27)),
                V((0.46, 0.23, 0.40)),
                V((0.40, 0.18, 0.49)),
            ],
            [(0.078, 0.072), (0.060, 0.056), (0.042, 0.038), (0.024, 0.022), (0.008, 0.008)],
            segs=10,
            samples=2,
            pal_fn=lambda k, _i: "dark" if k in (3, 4) else "main",
            cap_start="main",
            cap_end="main",
        )

        # --- 2. Muscular S-curved cobra spine/neck + sculpted cupped cobra hood ---
        body.tag = "body"
        neck_pts = [
            V((0.0, 0.17, 0.30)),
            V((0.0, 0.14, 0.45)),
            V((0.0, 0.07, 0.63)),
            V((0.0, -0.04, 0.78)),
            V((0.0, -0.105, 0.865)),
        ]
        catmull_tube(
            body,
            neck_pts,
            [(0.146, 0.136), (0.142, 0.132), (0.134, 0.124), (0.122, 0.112), (0.110, 0.102)],
            segs=14,
            samples=2,
            pal_fn=lambda k, i: "belly" if (i in (0, 1, 12, 13) and k < 7) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=V((0.0, -1.0, 0.0)),
        )

        # Sculpted, organically arched & spoon-cupped Gen-1 Arbok cobra hood (12 Z-rings x 18-pt cross-section)
        # Profile: (z_c, y_c, half_w, thick_front, thick_back, cup_fwd)
        hood_profile = [
            (0.35, 0.145, 0.165, 0.088, 0.095, 0.000),
            (0.42, 0.122, 0.285, 0.082, 0.092, 0.025),
            (0.50, 0.092, 0.425, 0.076, 0.088, 0.056),
            (0.58, 0.068, 0.535, 0.072, 0.084, 0.086),
            (0.67, 0.052, 0.595, 0.068, 0.080, 0.108),
            (0.76, 0.044, 0.585, 0.066, 0.078, 0.110),
            (0.85, 0.042, 0.515, 0.062, 0.074, 0.094),
            (0.93, 0.036, 0.405, 0.058, 0.068, 0.068),
            (1.01, 0.015, 0.265, 0.052, 0.062, 0.040),
            (1.07, -0.015, 0.155, 0.046, 0.054, 0.018),
            (1.11, -0.045, 0.075, 0.036, 0.042, 0.006),
        ]

        def _hood_ring(z_c: float, y_c: float, hw: float, tf: float, tb: float, cup: float):
            # 18-point symmetric ring starting at x=0 front-center, sweeping +X -> back -> -X
            # Raised lateral margins + smooth muscular spinal ridge in back
            pts_r = []
            n_seg = 18
            for i in range(n_seg):
                th = -math.pi / 2 + 2.0 * math.pi * i / n_seg
                cx = math.cos(th)
                sy = math.sin(th)
                x = hw * cx * (1.0 + 0.06 * abs(cx))
                edge_t = abs(cx) ** 1.6
                if sy < 0:
                    # Front concave dish curving forward toward lateral rims
                    y = y_c + tf * sy * (1.0 - 0.35 * edge_t) - cup * edge_t
                else:
                    # Muscular dorsal hood with central spine ridge
                    spine_bulge = 0.036 * ((1.0 - abs(cx)) ** 2.0)
                    y = y_c + (tb + spine_bulge) * sy - cup * 0.55 * edge_t
                z_arch = z_c + 0.022 * edge_t
                pts_r.append(V((x, y, z_arch)))
            return pts_r

        hood_rings = [_hood_ring(*row) for row in hood_profile]

        def _hood_pal(k, i):
            # Subtle lavender-cream chest stripe on central lower front hood (k in 0..3, i in 0, 17)
            if k in (0, 1, 2, 3) and i in (0, 17):
                return "belly"
            # Deep royal-purple rim along lateral hood crest
            if i in (3, 4, 5, 12, 13, 14):
                return "hood_rim"
            return "main"

        body.loft(hood_rings, _hood_pal, closed=True, cap_start="main", cap_end="main")

        # Helper evaluating the exact front (-Y) surface of the hood for flush symmetric markings
        def _hood_front_pt(x: float, z: float, proud: float = 0.0) -> Vector:
            zs = [row[0] for row in hood_profile]
            zc = max(zs[0], min(zs[-1], z))
            idx = 0
            for j in range(len(zs) - 1):
                if zs[j] <= zc <= zs[j + 1]:
                    idx = j
                    break
            t = (zc - zs[idx]) / max(1e-6, zs[idx + 1] - zs[idx])
            r0, r1 = hood_profile[idx], hood_profile[idx + 1]
            y_c = r0[1] + (r1[1] - r0[1]) * t
            hw = r0[2] + (r1[2] - r0[2]) * t
            tf = r0[3] + (r1[3] - r0[3]) * t
            cup = r0[5] + (r1[5] - r0[5]) * t
            cx = max(-0.98, min(0.98, x / max(1e-4, hw)))
            sy = -math.sqrt(max(0.0, 1.0 - cx * cx))
            edge_t = abs(cx) ** 1.6
            y = y_c + tf * sy * (1.0 - 0.35 * edge_t) - cup * edge_t - proud
            z_out = z + 0.022 * edge_t
            return V((x, y, z_out))

        # --- 3. Iconic Symmetric Cobra Hood-Face Pattern (curved flush onto the front hood dish) ---
        def _hood_eyespot(side: int):
            # Tilted almond eye-spot: black outline -> crimson iris -> golden pupil, curved onto hood dish
            cx_e, cz_e = 0.260 * side, 0.665
            tilt = math.radians(18.0 * side)
            ct, st = math.cos(tilt), math.sin(tilt)

            def _almond_layer(rx_e: float, rz_e: float, proud_rim: float, proud_ctr: float, pal_k: str, n_pts: int = 12):
                ring = []
                for i in range(n_pts):
                    a = 2.0 * math.pi * i / n_pts
                    lx = rx_e * math.cos(a)
                    lz = rz_e * math.sin(a) * (1.0 - 0.16 * abs(math.cos(a)))
                    wx = cx_e + lx * ct - lz * st
                    wz = cz_e + lx * st + lz * ct
                    ring.append(_hood_front_pt(wx, wz, proud=proud_rim))
                ctr_p = _hood_front_pt(cx_e, cz_e, proud=proud_ctr)
                # Build closed shallow lens (front fan + back embedded inside hood)
                back_ring = [_hood_front_pt(p.x, p.z, proud=-0.014) for p in ring]
                vr_f = [body.vert(p) for p in ring]
                vr_b = [body.vert(p) for p in back_ring]
                vc = body.vert(ctr_p)
                for i in range(n_pts):
                    j = (i + 1) % n_pts
                    body.face((vr_f[i], vr_f[j], vc), pal_k)
                    body.face((vr_b[j], vr_b[i], vr_f[i], vr_f[j]), pal_k)
                body.face(vr_b[::-1], pal_k)

            _almond_layer(0.145, 0.098, 0.004, 0.012, "eye_blk", n_pts=12)
            _almond_layer(0.114, 0.072, 0.009, 0.017, "eye_red", n_pts=12)
            # Fierce slanted golden pupil shifted slightly inward
            p_cx, p_cz = cx_e - 0.022 * side, cz_e + 0.006
            ring_g = []
            for i in range(10):
                a = 2.0 * math.pi * i / 10
                lx = 0.052 * math.cos(a)
                lz = 0.042 * math.sin(a)
                wx = p_cx + lx * ct - lz * st
                wz = p_cz + lx * st + lz * ct
                ring_g.append(_hood_front_pt(wx, wz, proud=0.014))
            vr_g = [body.vert(p) for p in ring_g]
            vr_gb = [body.vert(_hood_front_pt(p.x, p.z, proud=-0.006)) for p in ring_g]
            vc_g = body.vert(_hood_front_pt(p_cx, p_cz, proud=0.022))
            for i in range(10):
                j = (i + 1) % 10
                body.face((vr_g[i], vr_g[j], vc_g), "eye_gold")
                body.face((vr_gb[j], vr_gb[i], vr_g[i], vr_g[j]), "eye_gold")
            body.face(vr_gb[::-1], "eye_gold")

        for side in (1, -1):
            _hood_eyespot(side)
            # Fierce slanted jet-black cobra brow line sweeping smoothly over each eye-spot
            brow_ctrl = [
                _hood_front_pt(0.115 * side, 0.755, proud=0.005),
                _hood_front_pt(0.245 * side, 0.805, proud=0.008),
                _hood_front_pt(0.385 * side, 0.785, proud=0.008),
                _hood_front_pt(0.455 * side, 0.735, proud=0.005),
            ]
            catmull_tube(
                body,
                brow_ctrl,
                [(0.014, 0.010), (0.022, 0.014), (0.020, 0.014), (0.010, 0.008)],
                segs=6,
                samples=2,
                pal_fn="eye_blk",
                cap_start="eye_blk",
                cap_end="eye_blk",
                up_hint=V((0.0, -1.0, 0.0)),
            )
            # Outer crimson cheek accent tucked cleanly along upper cheek under eye-spot
            wing_ctrl = [
                _hood_front_pt(0.245 * side, 0.548, proud=0.004),
                _hood_front_pt(0.320 * side, 0.562, proud=0.007),
                _hood_front_pt(0.378 * side, 0.576, proud=0.004),
            ]
            catmull_tube(
                body,
                wing_ctrl,
                [(0.012, 0.008), (0.018, 0.012), (0.009, 0.007)],
                segs=6,
                samples=2,
                pal_fn="eye_red",
                cap_start="eye_blk",
                cap_end="eye_blk",
                up_hint=V((0.0, -1.0, 0.0)),
            )

        # Iconic jagged symmetric dark cobra smile-chevron across lower front hood
        grin_ctrl = [
            _hood_front_pt(-0.335, 0.568, proud=0.005),
            _hood_front_pt(-0.185, 0.506, proud=0.008),
            _hood_front_pt(-0.075, 0.526, proud=0.008),
            _hood_front_pt(0.000, 0.494, proud=0.009),
            _hood_front_pt(0.075, 0.526, proud=0.008),
            _hood_front_pt(0.185, 0.506, proud=0.008),
            _hood_front_pt(0.335, 0.568, proud=0.005),
        ]
        catmull_tube(
            body,
            grin_ctrl,
            [(0.011, 0.008), (0.019, 0.012), (0.018, 0.012), (0.021, 0.013), (0.018, 0.012), (0.019, 0.012), (0.011, 0.008)],
            segs=6,
            samples=2,
            pal_fn="eye_blk",
            cap_start="eye_blk",
            cap_end="eye_blk",
            up_hint=V((0.0, -1.0, 0.0)),
        )

    # --- 4. Sleek Royal-Purple Cobra Head Framing Joe's Face + Ivory Fangs & Forked Tongue ---
    body.tag = "head"
    with mat_slot(body, "matte"):
        # Sleek tapered cobra brow-crest & temple ridges cleanly integrated into cranium (zero lumpy tubes)
        for side in (1, -1):
            catmull_tube(
                body,
                [
                    V((0.030 * side, head_c[1] - 0.092, head_c[2] + 0.116)),
                    V((0.105 * side, head_c[1] - 0.062, head_c[2] + 0.106)),
                    V((0.146 * side, head_c[1] + 0.012, head_c[2] + 0.056)),
                ],
                [(0.016, 0.012), (0.026, 0.018), (0.020, 0.016)],
                segs=7,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
                up_hint=V((0.0, 0.0, 1.0)),
            )
        # Cleanly tucked royal-purple lower cobra jaw angling smoothly into throat
        body.sphere((0.0, head_c[1] - 0.028, head_c[2] - 0.122), 0.088, 0.072, 0.038, "main", segs=10, rings=5)

    with mat_slot(body, "gloss"):
        for side in (1, -1):
            # Curved ivory cobra fangs cleanly tucked below Joe's chin/jaw corners
            catmull_tube(
                body,
                [
                    V((0.056 * side, head_c[1] - 0.070, head_c[2] - 0.110)),
                    V((0.054 * side, head_c[1] - 0.086, head_c[2] - 0.144)),
                    V((0.048 * side, head_c[1] - 0.074, head_c[2] - 0.184)),
                ],
                [(0.017, 0.015), (0.012, 0.011), (0.002, 0.002)],
                segs=6,
                samples=1,
                pal_fn="fang",
                cap_start="fang",
                cap_end="fang",
                up_hint=V((0.0, -1.0, 0.0)),
            )
            # Forked crimson tongue tips
            body.cone((0.006 * side, head_c[1] - 0.092, head_c[2] - 0.138), (0.032 * side, head_c[1] - 0.175, head_c[2] - 0.172), 0.010, "tongue", segs=5)
        body.cone((0.0, head_c[1] - 0.062, head_c[2] - 0.128), (0.0, head_c[1] - 0.125, head_c[2] - 0.145), 0.014, "tongue", segs=5)

    bones = [
        ("Root", None, (0.0, 0.04, 0.08), (0.0, 0.12, 0.24)),
        ("Body", "Root", (0.0, 0.16, 0.34), (0.0, -0.02, 0.70)),
        ("Head", "Body", (0.0, -0.02, 0.70), (0.0, -0.12, 1.00)),
        ("Tail", "Root", (0.33, 0.25, 0.10), (0.44, 0.23, 0.44)),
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
    """Custom builder for Sandshrew (#027): plump crouched golden-sand armadillo with beveled brick-tile carapace across crown, shoulders, back & tail."""
    head_c = (0.0, -0.11, 0.545)
    head_r = (0.198, 0.188, 0.168)
    col, mat_pal, body, pal = _setup(
        spec,
        {"brick": "#e6c45c", "brick_alt": "#dab244", "seam": "#ab832a", "ear_in": "#f5ebd2"},
        head_c,
        head_r,
        scale=(0.82, 0.76),
    )
    V = Vector
    body.tag = "body"
    # Plump, crouched pangolin-armadillo torso with crisp cream belly and armored golden-sand shoulders/back
    zs = [0.10, 0.17, 0.26, 0.35, 0.44, 0.52]
    sec = core.Sec(
        [
            (0.10, 0.030, 0.210, 0.184, 0.205),
            (0.17, 0.015, 0.290, 0.254, 0.282),
            (0.26, 0.000, 0.304, 0.266, 0.296),
            (0.35, -0.020, 0.274, 0.240, 0.264),
            (0.44, -0.045, 0.222, 0.196, 0.218),
            (0.52, -0.068, 0.162, 0.150, 0.162),
        ],
        pf=0.94,
        pb=1.18,
    )
    n = 20
    with mat_slot(body, "matte"):
        _sec_torso(
            body,
            sec,
            n,
            zs,
            _belly_fn(zs, n, [(0.10, 0.72), (0.26, 0.76), (0.44, 0.54), (0.52, 0.0)], "hi", "main"),
            cap_start="hi",
            cap_end="main",
        )

        # Crisp L/R symmetric golden-sand beveled brick carapace (pal_back = b_pal faces outward!)
        def _sym_brick_row(z0, z1, phi_min_deg, phi_max_deg, n_half, stagger, row_idx):
            half_span = math.radians(180.0 - phi_min_deg)
            d_phi = half_span / n_half
            for side in (1, -1):
                for bi in range(n_half):
                    shift = 0.5 * d_phi if stagger else 0.0
                    a0 = math.pi + side * (bi * d_phi + shift)
                    a1 = math.pi + side * ((bi + 1) * d_phi + shift)
                    p0, p1 = min(a0, a1), max(a0, a1)
                    if p0 < math.radians(phi_min_deg) or p1 > math.radians(phi_max_deg):
                        continue
                    pm = 0.5 * (p0 + p1)
                    pts_outer = [
                        sec.pt(-math.pi / 2.0 + pp, zz, grow=-0.006)
                        for zz, pp in ((z0 + 0.003, p0), (z0 + 0.003, p1), (z1 - 0.003, p1), (z1 - 0.003, p0))
                    ]
                    n_mid = V((math.cos(-math.pi / 2.0 + pm), math.sin(-math.pi / 2.0 + pm), 0.14)).normalized()
                    b_pal = "brick" if (row_idx + bi) % 2 == 0 else "brick_alt"
                    body.bevel_plate(pts_outer, n_mid * 0.025, "seam", b_pal, "seam", bevel=0.20)

        for r_idx, (z0, z1, pmin, pmax, nh, stag) in enumerate((
            (0.15, 0.225, 56.0, 304.0, 5, False),
            (0.225, 0.30, 52.0, 308.0, 5, True),
            (0.30, 0.375, 48.0, 312.0, 5, False),
            (0.375, 0.445, 48.0, 312.0, 5, True),
            (0.445, 0.505, 48.0, 312.0, 4, False),
        )):
            _sym_brick_row(z0, z1, pmin, pmax, nh, stag, r_idx)

        # Rich golden-sand beveled brick dome over head crown, temples, & back (strictly above/behind Joe's face)
        body.tag = "head"

        def _head_brick(hz0, hz1, p0_deg, p1_deg, b_pal):
            pts_h = []
            for zz, p_deg in ((hz0, p0_deg), (hz0, p1_deg), (hz1, p1_deg), (hz1, p0_deg)):
                th = -math.pi / 2.0 + math.radians(p_deg)
                dz_n = max(-0.94, min(0.94, (zz - head_c[2]) / head_r[2]))
                r_xy = math.sqrt(max(0.10, 1.0 - dz_n * dz_n))
                p_surf = V((
                    head_c[0] + head_r[0] * r_xy * math.cos(th),
                    head_c[1] + head_r[1] * r_xy * math.sin(th),
                    zz,
                ))
                n_out = V((math.cos(th), math.sin(th), dz_n * 0.65)).normalized()
                pts_h.append(p_surf - n_out * 0.006)
            pm_th = -math.pi / 2.0 + math.radians(0.5 * (p0_deg + p1_deg))
            dz_m = max(-0.9, min(0.9, (0.5 * (hz0 + hz1) - head_c[2]) / head_r[2]))
            n_mid = V((math.cos(pm_th), math.sin(pm_th), dz_m * 0.7)).normalized()
            body.bevel_plate(pts_h, n_mid * 0.019, "seam", b_pal, "seam", bevel=0.20)

        for bi, (p0d, p1d) in enumerate((
            (76.0, 110.0), (110.0, 145.0), (145.0, 180.0),
            (180.0, 215.0), (215.0, 250.0), (250.0, 284.0),
        )):
            _head_brick(0.525, 0.595, p0d, p1d, "brick" if bi % 2 == 0 else "brick_alt")
        for bi, (p0d, p1d) in enumerate((
            (48.0, 92.0), (92.0, 136.0), (136.0, 180.0),
            (180.0, 224.0), (224.0, 268.0), (268.0, 312.0),
        )):
            _head_brick(0.595, 0.655, p0d, p1d, "brick_alt" if bi % 2 == 0 else "brick")
        for bi, (p0d, p1d) in enumerate((
            (-36.0, 0.0), (0.0, 36.0), (36.0, 84.0), (84.0, 132.0), (132.0, 180.0),
            (180.0, 228.0), (228.0, 276.0), (276.0, 324.0),
        )):
            _head_brick(0.652, 0.702, p0d, p1d, "brick" if bi % 2 == 0 else "brick_alt")

        # Cupped rounded-triangular Sandshrew ears seated deeply into skull with cream inner hollows
        for side in (1, -1):
            leaf_tube(
                body,
                [
                    V((0.115 * side, -0.065, 0.575)),
                    V((0.195 * side, -0.045, 0.660)),
                    V((0.258 * side, -0.025, 0.735)),
                ],
                [0.062, 0.068, 0.016],
                [0.026, 0.024, 0.010],
                "brick",
                "ear_in",
                trough=0.016,
                hint=(0.0, -0.88, 0.35),
                segs=8,
                samples=2,
            )

        # Sturdy digging arms with brick-banded forearm plates & 2 gleaming white claws
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = "body"
            body.sphere((0.205 * side, -0.025, 0.395), 0.098, 0.092, 0.090, "brick", segs=10, rings=6)
            body.tag = tag
            sh = V((0.180 * side, -0.020, 0.395))
            el = V((0.295 * side, -0.110, 0.345))
            wr = V((0.210 * side, -0.268, 0.295))
            body.sphere((0.205 * side, -0.025, 0.395), 0.084, 0.080, 0.080, "brick", segs=9, rings=5)
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.082, 0.076), (0.074, 0.068), (0.058, 0.056)],
                segs=10,
                samples=3,
                pal_fn=lambda k, _i: "brick" if (k % 2 == 0) else "brick_alt",
                cap_start="brick",
                cap_end="brick",
            )
            body.sphere(wr, 0.058, 0.060, 0.052, "brick", segs=9, rings=5)
            with mat_slot(body, "gloss"):
                for ci in (-0.020, 0.020):
                    c_base = wr + V((ci * side, -0.036, -0.008))
                    c_tip = wr + V(((ci - 0.012) * side, -0.108, -0.032))
                    body.cone(c_base, c_tip, (0.018, 0.016), "horn", segs=7, r_tip=0.004)

        # Plump rounded hip sockets + sturdy legs + grounded 2-clawed feet
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = "body"
            body.sphere((0.165 * side, 0.01, 0.205), 0.106, 0.104, 0.096, "brick_alt", segs=10, rings=6)
            body.tag = tag
            body.sphere((0.175 * side, -0.005, 0.190), 0.102, 0.098, 0.094, "brick", segs=10, rings=6)
            biped_leg(body, side, tag, 0.165, 0.190, 0.090, 0.062, "brick_alt", "brick", pal_claw="horn", claw_count=2, foot_size=(0.118, 0.178, 0.056))

        # Thick tapering brick-patterned tail rooted deeply inside rump (Tail parented to Body)
        body.tag = "tail"
        t_ctrl = [V((0.0, 0.18, 0.18)), V((0.0, 0.42, 0.16)), V((0.0, 0.60, 0.25)), V((0.0, 0.68, 0.37))]
        t_rads = [(0.128, 0.118), (0.098, 0.092), (0.064, 0.060), (0.024, 0.024)]
        t_pts, _ = catmull_tube(
            body,
            t_ctrl,
            t_rads,
            segs=10,
            samples=3,
            pal_fn=lambda k, _i: "brick" if (k % 2 == 0) else "brick_alt",
            cap_start="main",
            cap_end="brick_alt",
        )
        t_rv = core.catmull([V((r[0], r[1], 0.0)) for r in t_rads], samples=3)
        for ti in (1, 3, 5, 7):
            if ti + 1 >= len(t_pts):
                continue
            p0, p1 = t_pts[ti], t_pts[ti + 1]
            r0 = t_rv[ti].x
            tan = (p1 - p0).normalized()
            side_v = tan.cross(V((0.0, 0.0, 1.0)))
            if side_v.length < 1e-4:
                side_v = V((1.0, 0.0, 0.0))
            side_v.normalize()
            up_v = side_v.cross(tan).normalized()
            for side_b in (1, -1):
                a0 = math.radians(15.0) if side_b == 1 else math.radians(-85.0)
                a1 = math.radians(85.0) if side_b == 1 else math.radians(-15.0)
                am = 0.5 * (a0 + a1)
                q_pts = [
                    p0 + (side_v * math.sin(a0) + up_v * math.cos(a0)) * (r0 * 0.94),
                    p0 + (side_v * math.sin(a1) + up_v * math.cos(a1)) * (r0 * 0.94),
                    p1 + (side_v * math.sin(a1) + up_v * math.cos(a1)) * (r0 * 0.86),
                    p1 + (side_v * math.sin(a0) + up_v * math.cos(a0)) * (r0 * 0.86),
                ]
                n_b = (side_v * math.sin(am) + up_v * math.cos(am)).normalized()
                body.bevel_plate(q_pts, n_b * 0.022, "seam", "brick" if (ti % 2 == 1) else "brick_alt", "seam", bevel=0.20)

    bones = [
        ("Root", None, (0.0, 0.04, 0.12), (0.0, 0.02, 0.24)),
        ("Body", "Root", (0.0, 0.02, 0.24), (0.0, -0.05, 0.48)),
        ("Head", "Body", (0.0, -0.05, 0.48), (0.0, -0.11, 0.72)),
        ("Tail", "Body", (0.0, 0.18, 0.18), (0.0, 0.68, 0.37)),
        ("Arm.L", "Body", (0.205, -0.025, 0.395), (0.210, -0.268, 0.295)),
        ("Arm.R", "Body", (-0.205, -0.025, 0.395), (-0.210, -0.268, 0.295)),
        ("Leg.L", "Root", (0.165, 0.0, 0.190), (0.165, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.165, 0.0, 0.190), (-0.165, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_sandslashjoe(spec: dict):
    head_c = (0.0, -0.14, 0.72)
    head_r = (0.182, 0.170, 0.158)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"quill_hi": "#bc7638", "quill_mid": "#925420", "quill_dk": "#5e3210"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=20,
        sculpt_rings=10,
    )
    V = Vector

    def _armor_quill(base, mid, tip, w_base, w_mid, thick, pal_top, pal_mid, pal_bot):
        """Thick, broad, curved low-poly pangolin armor plate/quill with bold beveled dorsal keel."""
        b, m, t = V(base), V(mid), V(tip)
        ctrl = m * 2.0 - (b + t) * 0.5
        ts = (0.0, 0.24, 0.50, 0.76, 1.0)
        pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in ts]
        widths = [w_base, w_base * 0.45 + w_mid * 0.62, w_mid, w_mid * 0.58, 0.018]
        thicks = [thick, thick * 0.96, thick * 0.84, thick * 0.52, 0.014]
        rings = []
        up_hint = V((0.0, 0.20, 1.0)).normalized()
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, 4)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, up_hint)
            hw, ht = widths[i] * 0.5, thicks[i] * 0.5
            # 6-sided thick pangolin shield cross-section: wide armored cheeks + tall dorsal spine + solid base
            rings.append([
                p + u * hw - v * (ht * 0.16),
                p + u * (hw * 0.48) + v * (ht * 0.58),
                p + v * (ht * 1.15),
                p - u * (hw * 0.48) + v * (ht * 0.58),
                p - u * hw - v * (ht * 0.16),
                p - v * (ht * 0.76),
            ])

        def _qpal(k, idx):
            if idx in (1, 2):
                return pal_top if k >= 1 else pal_mid
            if idx in (0, 3):
                return pal_mid
            return pal_bot

        vr = body.loft(rings, _qpal, closed=True, cap_start=pal_bot)
        tan_end = (t - pts[-2]).normalized() if (t - pts[-2]).length > 1e-5 else (t - b).normalized()
        body.fan(vr[-1], t + tan_end * 0.014, pal_top)

    def _scythe_claw(wr, c_off: float):
        """HUGE gleaming white curved digging scythe-claw angled boldly forward-downward."""
        side_s = 1.0 if wr.x > 0 else -1.0
        b = wr + V((c_off, 0.020, 0.010))
        p1 = wr + V((c_off * 0.95 + 0.015 * side_s, -0.155, 0.028))
        p2 = wr + V((c_off * 0.85 + 0.020 * side_s, -0.305, -0.030))
        p3 = wr + V((c_off * 0.70 + 0.012 * side_s, -0.395, -0.125))
        tip = wr + V((c_off * 0.55, -0.435, -0.235))
        pts = [b, p1, p2, p3, tip]
        ws = [0.052, 0.062, 0.052, 0.032, 0.008]
        ths = [0.088, 0.102, 0.080, 0.044, 0.010]
        rings = []
        up_h = V((0.0, 0.0, 1.0))
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, 4)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, up_h)
            hw, ht = ws[i] * 0.5, ths[i] * 0.5
            rings.append([
                p + u * hw,
                p + u * (hw * 0.45) + v * (ht * 0.65),
                p + v * ht,
                p - u * (hw * 0.45) + v * (ht * 0.65),
                p - u * hw,
                p - v * (ht * 0.92),
            ])

        def _cpal(_k, idx):
            return "horn" if idx in (1, 2, 3) else "hi"

        vr = body.loft(rings, _cpal, closed=True, cap_start="hi")
        tan_end = (tip - p3).normalized()
        body.fan(vr[-1], tip + tan_end * 0.014, "horn")

    # Muscular hunched golden-sand pangolin torso with flush symmetric cream-white belly
    body.tag = "body"
    zs = [0.21, 0.28, 0.35, 0.42, 0.49, 0.56, 0.62, 0.68]
    sec = core.Sec(
        [
            (0.21, 0.05, 0.205, 0.175, 0.190),
            (0.32, 0.02, 0.265, 0.228, 0.246),
            (0.46, -0.02, 0.248, 0.210, 0.228),
            (0.58, -0.06, 0.202, 0.175, 0.188),
            (0.68, -0.10, 0.148, 0.136, 0.142),
        ],
        pf=0.92,
        pb=1.10,
    )
    n = 24
    with mat_slot(body, "matte"):
        _sec_torso(body, sec, n, zs, _belly_fn(zs, n, [(0.21, 0.72), (0.46, 0.78), (0.68, 0.58)], "hi", "main"), cap_start="hi", cap_end="main")

    # Pointed golden-sand ears on sides of skull + sculpted layered interlocking chestnut crown quills
    with mat_slot(body, "matte"):
        body.tag = "head"
        for side in (1, -1):
            leaf_tube(
                body,
                [
                    V((0.108 * side, -0.115, 0.765)),
                    V((0.185 * side, -0.095, 0.855)),
                    V((0.252 * side, -0.065, 0.935)),
                ],
                [0.058, 0.064, 0.014],
                [0.032, 0.028, 0.010],
                "main",
                "dark",
                trough=0.014,
                hint=(0.15 * side, -0.92, 0.25),
                segs=8,
                samples=2,
            )

        # Solid chestnut pangolin crown cap seated smoothly behind forehead
        body.sphere((0.0, -0.025, 0.745), 0.175, 0.168, 0.152, "quill_mid", segs=14, rings=7)
        # Crown tier: 5 thick, bold, upturned swept-back pangolin armor blades
        for b, m, t, wb, wm, th, pt, pm, pb in (
            ((0.0, -0.040, 0.790), (0.0, 0.120, 0.935), (0.0, 0.285, 0.985), 0.220, 0.250, 0.128, "quill_hi", "quill_mid", "quill_dk"),
            ((0.072, -0.030, 0.765), (0.165, 0.115, 0.895), (0.260, 0.265, 0.920), 0.195, 0.225, 0.116, "quill_hi", "quill_mid", "quill_dk"),
            ((-0.072, -0.030, 0.765), (-0.165, 0.115, 0.895), (-0.260, 0.265, 0.920), 0.195, 0.225, 0.116, "quill_hi", "quill_mid", "quill_dk"),
            ((0.120, -0.005, 0.710), (0.220, 0.115, 0.795), (0.305, 0.235, 0.805), 0.175, 0.200, 0.105, "quill_mid", "quill_dk", "quill_dk"),
            ((-0.120, -0.005, 0.710), (-0.220, 0.115, 0.795), (-0.305, 0.235, 0.805), 0.175, 0.200, 0.105, "quill_mid", "quill_dk", "quill_dk"),
        ):
            _armor_quill(b, m, t, wb, wm, th, pt, pm, pb)

        # Solid dorsal pangolin carapace + 3 overlapping shingled tiers of bold thick upward-swept armor plates
        body.tag = "body"
        body.limb(
            [
                ((0.0, 0.075, 0.24), 0.198, 0.165),
                ((0.0, 0.075, 0.44), 0.232, 0.188),
                ((0.0, 0.035, 0.64), 0.195, 0.162),
            ],
            "quill_dk",
            segs=12,
            cap_start="quill_dk",
            cap_end="quill_mid",
            smooth_path=False,
        )
        quill_tiers = (
            # Upper shoulder tier (5 bold overlapping sculpted pangolin armor plates)
            ((0.0, 0.045, 0.625), (0.0, 0.195, 0.745), (0.0, 0.345, 0.785), 0.240, 0.275, 0.132, "quill_hi", "quill_mid", "quill_dk"),
            ((0.085, 0.035, 0.595), (0.190, 0.180, 0.695), (0.295, 0.315, 0.715), 0.215, 0.245, 0.122, "quill_hi", "quill_mid", "quill_dk"),
            ((-0.085, 0.035, 0.595), (-0.190, 0.180, 0.695), (-0.295, 0.315, 0.715), 0.215, 0.245, 0.122, "quill_hi", "quill_mid", "quill_dk"),
            ((0.145, 0.025, 0.530), (0.245, 0.155, 0.605), (0.335, 0.275, 0.610), 0.188, 0.215, 0.108, "quill_mid", "quill_dk", "quill_dk"),
            ((-0.145, 0.025, 0.530), (-0.245, 0.155, 0.605), (-0.335, 0.275, 0.610), 0.188, 0.215, 0.108, "quill_mid", "quill_dk", "quill_dk"),
            # Mid-back tier (5 thick overlapping upturned pangolin plates)
            ((0.0, 0.060, 0.475), (0.0, 0.215, 0.565), (0.0, 0.375, 0.595), 0.250, 0.285, 0.136, "quill_mid", "quill_mid", "quill_dk"),
            ((0.095, 0.050, 0.450), (0.205, 0.190, 0.525), (0.315, 0.320, 0.535), 0.220, 0.250, 0.124, "quill_hi", "quill_mid", "quill_dk"),
            ((-0.095, 0.050, 0.450), (-0.205, 0.190, 0.525), (-0.315, 0.320, 0.535), 0.220, 0.250, 0.124, "quill_hi", "quill_mid", "quill_dk"),
            ((0.155, 0.035, 0.390), (0.255, 0.165, 0.455), (0.340, 0.280, 0.455), 0.185, 0.210, 0.108, "quill_mid", "quill_dk", "quill_dk"),
            ((-0.155, 0.035, 0.390), (-0.255, 0.165, 0.455), (-0.340, 0.280, 0.455), 0.185, 0.210, 0.108, "quill_mid", "quill_dk", "quill_dk"),
            # Lower lumbar/hip tier (3 broad thick armor plates)
            ((0.0, 0.075, 0.325), (0.0, 0.225, 0.395), (0.0, 0.365, 0.405), 0.230, 0.260, 0.124, "quill_hi", "quill_mid", "quill_dk"),
            ((0.095, 0.060, 0.305), (0.195, 0.185, 0.365), (0.295, 0.300, 0.365), 0.200, 0.225, 0.112, "quill_mid", "quill_dk", "quill_dk"),
            ((-0.095, 0.060, 0.305), (-0.195, 0.185, 0.365), (-0.295, 0.300, 0.365), 0.200, 0.225, 0.112, "quill_mid", "quill_dk", "quill_dk"),
        )
        for b, m, t, wb, wm, th, pt, pm, pb in quill_tiers:
            _armor_quill(b, m, t, wb, wm, th, pt, pm, pb)

    # Muscular golden arms + HUGE gleaming white dual curved digging scythe-claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.185 * side, -0.025, 0.54), 0.096, 0.092, 0.088, "main", segs=10, rings=6)
        body.tag = tag
        sh = V((0.155 * side, -0.020, 0.54))
        el = V((0.305 * side, -0.105, 0.465))
        wr = V((0.275 * side, -0.265, 0.435))
        with mat_slot(body, "matte"):
            body.sphere((0.185 * side, -0.025, 0.54), 0.082, 0.078, 0.076, "main", segs=10, rings=6)
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.078, 0.074), (0.084, 0.080), (0.072, 0.068)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(wr, 0.070, 0.068, 0.062, "main", segs=10, rings=6)
        with mat_slot(body, "gloss"):
            for c_off in (-0.036, 0.036):
                _scythe_claw(wr, c_off)

    # Sturdy bent muscular clawed hind legs + grounded 2-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.148 * side, 0.02, 0.27), 0.110, 0.112, 0.102, "main", segs=10, rings=6)
        body.tag = tag
        hp = V((0.160 * side, 0.015, 0.26))
        kn = V((0.180 * side, -0.068, 0.155))
        ak = V((0.168 * side, 0.005, 0.042))
        with mat_slot(body, "matte"):
            body.sphere(hp, 0.108, 0.112, 0.102, "main", segs=10, rings=6)
            catmull_tube(
                body,
                [hp, kn, ak],
                [(0.098, 0.104), (0.084, 0.088), (0.064, 0.068)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            arched_paw(body, 0.168 * side, -0.045, 0.0, 0.124, 0.190, 0.056, "main", pal_claw=None, claw_count=0)
        with mat_slot(body, "gloss"):
            for fc in (-0.036, 0.036):
                catmull_tube(
                    body,
                    [
                        V((0.168 * side + fc, -0.118, 0.034)),
                        V((0.168 * side + fc * 0.9, -0.215, 0.025)),
                        V((0.168 * side + fc * 0.75, -0.295, 0.008)),
                    ],
                    [(0.022, 0.026), (0.017, 0.020), (0.004, 0.005)],
                    segs=6,
                    samples=2,
                    pal_fn="horn",
                    cap_start="horn",
                    cap_end="horn",
                )

    # Stout armored tail with dorsal chestnut plates rooted deeply inside rump
    body.tag = "tail"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [V((0.0, 0.16, 0.25)), V((0.0, 0.34, 0.21)), V((0.0, 0.50, 0.22)), V((0.0, 0.62, 0.27))],
            [(0.112, 0.104), (0.088, 0.082), (0.056, 0.052), (0.018, 0.018)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="dark",
        )
        # 2 dorsal armor plates along tail spine
        _armor_quill((0.0, 0.19, 0.30), (0.0, 0.34, 0.30), (0.0, 0.48, 0.27), 0.135, 0.145, 0.058, "quill_hi", "quill_mid", "quill_dk")
        _armor_quill((0.0, 0.34, 0.26), (0.0, 0.48, 0.28), (0.0, 0.60, 0.30), 0.098, 0.105, 0.044, "quill_mid", "quill_dk", "quill_dk")

    bones = [
        ("Root", None, (0.0, 0.04, 0.18), (0.0, 0.02, 0.30)),
        ("Body", "Root", (0.0, 0.02, 0.30), (0.0, -0.05, 0.65)),
        ("Head", "Body", (0.0, -0.05, 0.65), (0.0, -0.12, 0.88)),
        ("Tail", "Body", (0.0, 0.15, 0.25), (0.0, 0.60, 0.27)),
        ("Arm.L", "Body", (0.185, -0.025, 0.54), (0.275, -0.265, 0.435)),
        ("Arm.R", "Body", (-0.185, -0.025, 0.54), (-0.275, -0.265, 0.435)),
        ("Leg.L", "Root", (0.160, 0.015, 0.26), (0.168, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.160, 0.015, 0.26), (-0.168, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def _build_nido_kaiju(spec: dict, is_king: bool):
    """Shared sculpted kaiju builder for Nidoqueen (#031) & Nidoking (#034) with flush contoured chest/belly armor, deep-seated ears/horns & dorsal spine tail."""
    head_c = (0.0, -0.09, 0.94 if not is_king else 0.96)
    head_r = (0.216, 0.204, 0.186) if not is_king else (0.228, 0.212, 0.194)
    col, mat_pal, body, pal = _setup(
        spec,
        {
            "belly": "#f5e8cc" if not is_king else "#f2e4c4",
            "belly_seam": "#d8c6a0" if not is_king else "#cbb896",
            "ear_in": "#3b6e7d" if not is_king else "#3b7c77",
        },
        head_c,
        head_r,
        scale=(0.82, 0.76),
    )
    V = Vector
    body.tag = "body"

    if is_king:
        zs = [0.24, 0.31, 0.38, 0.45, 0.53, 0.61, 0.69, 0.77, 0.84]
        sec = core.Sec(
            [
                (0.24, 0.04, 0.33, 0.25, 0.27),
                (0.38, 0.01, 0.39, 0.29, 0.30),
                (0.53, 0.00, 0.35, 0.27, 0.28),
                (0.69, -0.02, 0.40, 0.29, 0.28),
                (0.84, -0.05, 0.22, 0.18, 0.19),
            ],
            pf=0.88,
            pb=1.12,
        )
    else:
        zs = [0.23, 0.30, 0.37, 0.45, 0.53, 0.61, 0.69, 0.76, 0.83]
        sec = core.Sec(
            [
                (0.23, 0.04, 0.33, 0.25, 0.27),
                (0.37, 0.01, 0.39, 0.29, 0.30),
                (0.53, 0.00, 0.32, 0.25, 0.27),
                (0.69, -0.02, 0.36, 0.27, 0.26),
                (0.83, -0.05, 0.20, 0.17, 0.18),
            ],
            pf=0.88,
            pb=1.12,
        )
    n = 26

    def _curved_shield(row_specs, ncols=9, pal_out="belly", pal_rim="belly_seam", crown_fn=None):
        """Build a flush-contoured, smoothly curved beveled kaiju armor plate via Part.shell."""
        outer, inner = [], []
        n_rows = len(row_specs)
        for r_i, (z, p0_deg, p1_deg, g_max) in enumerate(row_specs):
            v_frac = r_i / max(1, n_rows - 1)
            v_env = math.sin(math.pi * v_frac) if 0 < r_i < n_rows - 1 else 0.0
            o_row, i_row = [], []
            for c_i in range(ncols):
                u_frac = c_i / max(1, ncols - 1)
                u_env = math.sin(math.pi * u_frac) if 0 < c_i < ncols - 1 else 0.0
                phi = math.radians(p0_deg + (p1_deg - p0_deg) * u_frac)
                th = -math.pi / 2.0 + phi
                g = 0.002 + g_max * (0.25 + 0.75 * u_env) * (0.25 + 0.75 * v_env)
                if crown_fn is not None:
                    g += crown_fn(u_frac, v_frac)
                o_row.append(sec.pt(th, z, grow=g))
                i_row.append(sec.pt(th, z, grow=-0.015))
            outer.append(o_row)
            inner.append(i_row)
        body.shell(outer, inner, pal_out, pal_rim, pal_rim=pal_rim)

    with mat_slot(body, "matte"):
        _sec_torso(body, sec, n, zs, "main", cap_start="main", cap_end="main")

        if is_king:
            # Nidoking: 5 smooth horizontal contoured cream armor bands forming a broad tapered kaiju plastron (zero grid cuts!)
            plastron_bands = (
                (0.675, 0.760, 48.0, 44.0, 0.011),
                (0.578, 0.672, 52.0, 50.0, 0.014),
                (0.478, 0.574, 50.0, 48.0, 0.014),
                (0.378, 0.474, 46.0, 44.0, 0.013),
                (0.280, 0.374, 40.0, 32.0, 0.011),
            )
            for z_bot, z_top, span_bot, span_top, g_m in plastron_bands:
                z_mid = 0.5 * (z_bot + z_top)
                span_mid = 0.5 * (span_bot + span_top)
                _curved_shield(
                    [
                        (z_bot, -span_bot, span_bot, 0.002),
                        (z_bot + (z_top - z_bot) * 0.25, -span_mid, span_mid, g_m),
                        (z_mid, -span_mid, span_mid, g_m * 1.12),
                        (z_top - (z_top - z_bot) * 0.25, -span_mid, span_mid, g_m),
                        (z_top, -span_top, span_top, 0.002),
                    ],
                    ncols=11,
                    pal_out="belly",
                    pal_rim="belly_seam",
                )
        else:
            # Nidoqueen: twin smooth sculpted pale-cream pectoral shields + cerulean waist + 3 horizontal cream belly armor bands
            for side in (1, -1):
                a_in = 9.0 * side
                a_out = 52.0 * side
                p_lo, p_hi = min(a_in, a_out), max(a_in, a_out)
                _curved_shield(
                    [
                        (0.585, p_lo + 4.0, p_hi - 4.0, 0.002),
                        (0.618, p_lo, p_hi, 0.013),
                        (0.662, p_lo, p_hi, 0.016),
                        (0.708, p_lo + 1.0, p_hi - 1.0, 0.013),
                        (0.742, p_lo + 5.0, p_hi - 5.0, 0.002),
                    ],
                    ncols=7,
                    pal_out="belly",
                    pal_rim="belly_seam",
                )
            for z_bot, z_top, span_bot, span_top, g_m in (
                (0.402, 0.480, 48.0, 44.0, 0.013),
                (0.322, 0.398, 46.0, 48.0, 0.014),
                (0.245, 0.318, 34.0, 44.0, 0.011),
            ):
                z_mid = 0.5 * (z_bot + z_top)
                span_mid = 0.5 * (span_bot + span_top)
                _curved_shield(
                    [
                        (z_bot, -span_bot, span_bot, 0.002),
                        (z_bot + (z_top - z_bot) * 0.28, -span_mid, span_mid, g_m),
                        (z_mid, -span_mid, span_mid, g_m * 1.10),
                        (z_top - (z_top - z_bot) * 0.28, -span_mid, span_mid, g_m),
                        (z_top, -span_top, span_top, 0.002),
                    ],
                    ncols=11,
                    pal_out="belly",
                    pal_rim="belly_seam",
                )

        # Sweeping dorsal spine ridge along back rooted deeply inside torso
        spine_pts = (
            ((0.82, 0.08, 0.24), (0.71, 0.12, 0.29), (0.60, 0.14, 0.30), (0.49, 0.16, 0.28), (0.38, 0.18, 0.25), (0.28, 0.20, 0.22))
            if is_king
            else ((0.80, 0.08, 0.22), (0.67, 0.12, 0.25), (0.54, 0.16, 0.25), (0.41, 0.18, 0.23), (0.29, 0.20, 0.20))
        )
        for pz, py, plen in spine_pts:
            body.cone((0.0, py, pz), (0.0, py + plen, pz + 0.08), (0.062 if is_king else 0.056, 0.084 if is_king else 0.078), "dark", segs=5, r_tip=0.010)

    # Fierce kaiju head: deeply seated winged/serrated ears, visible angular brow ridges, jaw collar & horn(s)
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            if is_king:
                leaf_tube(
                    body,
                    [
                        V((0.10 * side, -0.04, 1.00)),
                        V((0.32 * side, 0.04, 1.20)),
                        V((0.50 * side, 0.12, 1.40)),
                    ],
                    [0.118, 0.162, 0.032],
                    [0.046, 0.042, 0.016],
                    "main",
                    "ear_in",
                    trough=0.028,
                    hint=(0.0, -0.85, 0.35),
                    segs=10,
                    samples=3,
                )
                # Fierce serrated ear spikes along outer rim
                body.cone((0.31 * side, 0.06, 1.16), (0.44 * side, 0.11, 1.26), 0.034, "main", segs=5, r_tip=0.006)
                body.cone((0.37 * side, 0.08, 1.26), (0.50 * side, 0.13, 1.41), 0.030, "main", segs=5, r_tip=0.005)
                # Fierce angular purple brow ridge cleanly proud above Joe's eyes
                brow_pts = [
                    V((0.03 * side, -0.265, 1.062)),
                    V((0.13 * side, -0.235, 1.092)),
                    V((0.18 * side, -0.170, 1.055)),
                    V((0.13 * side, -0.205, 1.032)),
                    V((0.03 * side, -0.245, 1.032)),
                ]
                body.bevel_plate(brow_pts, V((0.0, 0.055, -0.015)), "main", "main", "dark", bevel=0.18)
            else:
                leaf_tube(
                    body,
                    [
                        V((0.10 * side, -0.04, 0.98)),
                        V((0.31 * side, 0.04, 1.18)),
                        V((0.46 * side, 0.13, 1.34)),
                    ],
                    [0.112, 0.154, 0.032],
                    [0.044, 0.040, 0.016],
                    "main",
                    "ear_in",
                    trough=0.026,
                    hint=(0.0, -0.85, 0.35),
                    segs=10,
                    samples=3,
                )
                # Regal cerulean brow ridge & crown horns
                brow_pts = [
                    V((0.03 * side, -0.255, 1.040)),
                    V((0.12 * side, -0.225, 1.066)),
                    V((0.17 * side, -0.165, 1.030)),
                    V((0.12 * side, -0.195, 1.010)),
                    V((0.03 * side, -0.235, 1.010)),
                ]
                body.bevel_plate(brow_pts, V((0.0, 0.052, -0.012)), "main", "main", "dark", bevel=0.18)
                body.cone((0.068 * side, -0.04, 1.06), (0.105 * side, 0.04, 1.20), 0.046, "main", segs=6, r_tip=0.011)

        if is_king:
            # Sculpted purple chin/jaw collar cleanly visible below Joe's chin
            body.cone((0.0, -0.03, 0.802), (0.0, -0.255, 0.788), (0.145, 0.044), "main", segs=10, r_tip=0.074)
            with mat_slot(body, "gloss"):
                # Massive gleaming ivory forehead horn rooted deeply in skull
                body.cone((0.0, -0.08, 1.08), (0.0, -0.45, 1.41), (0.086, 0.082), "horn", segs=8, r_tip=0.008)
                # Crisp ivory lower-jaw corner fangs cleanly below Joe's face
                for side in (1, -1):
                    body.cone((0.072 * side, -0.240, 0.798), (0.078 * side, -0.255, 0.834), 0.014, "horn", segs=5, r_tip=0.003)
        else:
            # Sculptural pale-cream lower jaw armor crescent hugging chin cleanly
            jaw_pts = [
                V((-0.105, -0.195, 0.795)),
                V((-0.055, -0.232, 0.778)),
                V((0.000, -0.245, 0.772)),
                V((0.055, -0.232, 0.778)),
                V((0.105, -0.195, 0.795)),
                V((0.085, -0.215, 0.818)),
                V((0.000, -0.252, 0.805)),
                V((-0.085, -0.215, 0.818)),
            ]
            body.bevel_plate(jaw_pts, V((0.0, 0.085, -0.010)), "belly", "belly", "belly_seam", bevel=0.22)
            body.cone((0.0, -0.02, 1.075), (0.0, 0.04, 1.165), 0.038, "dark", segs=5, r_tip=0.010)

    # Broad muscular kaiju arms (no duplicate body sphere at sh -> zero Body/Arm edge tear!)
    arm_x = 0.325 if is_king else 0.285
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V((arm_x * side, -0.02, 0.69))
        el = V(((arm_x + 0.16) * side, -0.08, 0.57))
        wr = V(((arm_x + 0.12) * side, -0.24, 0.49))
        body.sphere(sh, 0.126 if is_king else 0.118, 0.118, 0.118, "main", segs=10, rings=6)
        if is_king:
            with mat_slot(body, "matte"):
                body.cone(sh + V((0.04 * side, 0.0, 0.06)), sh + V((0.14 * side, 0.02, 0.16)), 0.044, "dark", segs=5, r_tip=0.008)
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.114 if is_king else 0.106, 0.106 if is_king else 0.098), (0.096, 0.090), (0.076, 0.072)],
            segs=9,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        arched_paw(
            body,
            wr.x,
            wr.y - 0.02,
            wr.z,
            0.098 if is_king else 0.092,
            0.116 if is_king else 0.108,
            0.058,
            "main",
            pal_claw="horn",
            claw_count=3,
            claw_len=0.058 if is_king else 0.050,
            claw_r=0.017,
        )

    # Heavy muscular kaiju hips/thighs & grounded 3-clawed feet
    leg_x = 0.265 if is_king else 0.255
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((leg_x * side, 0.015, 0.28), 0.140 if is_king else 0.134, 0.140, 0.134, "main", segs=10, rings=6)
        biped_leg(
            body,
            side,
            tag,
            leg_x,
            0.28,
            0.132 if is_king else 0.126,
            0.102 if is_king else 0.098,
            "main",
            "main",
            pal_claw="horn",
            claw_count=3,
            foot_size=(0.172 if is_king else 0.166, 0.250 if is_king else 0.242, 0.075),
        )

    # Thick sweeping muscular kaiju tail with dorsal spine ridges (Tail parented to Body)
    body.tag = "tail"
    catmull_tube(
        body,
        [V((0.0, 0.20, 0.30)), V((0.0, 0.50, 0.23)), V((0.0, 0.84, 0.32)), V((0.0, 1.12, 0.53))],
        [(0.232, 0.214), (0.180, 0.166), (0.120, 0.110), (0.040, 0.040)],
        segs=12,
        samples=3,
        pal_fn=lambda k, i: "belly" if i in (0, 11) else ("dark" if k % 2 == 1 else "main"),
        cap_start="main",
        cap_end="dark",
    )
    for ty, tz, tr in ((0.44, 0.38, 0.062), (0.64, 0.38, 0.054), (0.84, 0.44, 0.044), (1.01, 0.54, 0.032)):
        body.cone((0.0, ty, tz), (0.0, ty + 0.07, tz + 0.15), (0.040, tr), "dark", segs=5, r_tip=0.008)

    bones = [
        ("Root", None, (0.0, 0.04, 0.24), (0.0, 0.02, 0.36)),
        ("Body", "Root", (0.0, 0.02, 0.36), (0.0, -0.04, 0.80)),
        ("Head", "Body", (0.0, -0.04, 0.80), (0.0, -0.09, 1.10)),
        ("Tail", "Body", (0.0, 0.20, 0.30), (0.0, 1.08, 0.51)),
        ("Arm.L", "Body", (arm_x, -0.02, 0.69), (arm_x + 0.12, -0.24, 0.49)),
        ("Arm.R", "Body", (-arm_x, -0.02, 0.69), (-(arm_x + 0.12), -0.24, 0.49)),
        ("Leg.L", "Root", (leg_x, 0.015, 0.28), (leg_x, -0.06, 0.04)),
        ("Leg.R", "Root", (-leg_x, 0.015, 0.28), (-leg_x, -0.06, 0.04)),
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
