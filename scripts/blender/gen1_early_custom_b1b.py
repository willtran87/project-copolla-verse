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


def _feather_blade(part, b, mid, tip, w_base, w_mid, thick, p_top, p_bot, up_hint, p_tip_top=None, p_tip_bot=None):
    """Smooth 4-station closed faceted feather blade with optional two-tone tip palette."""
    b, m, t = Vector(b), Vector(mid), Vector(tip)
    ctrl = m * 2.0 - (b + t) * 0.5
    pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in (0.0, 0.34, 0.68, 0.92)]
    widths = [w_base, w_base * 0.35 + w_mid * 0.75, w_mid * 0.80, w_mid * 0.38]
    thicks = [thick, thick * 0.88, thick * 0.60, thick * 0.32]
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

    def _fpal(k: int, idx: int) -> str:
        use_tip = (p_tip_top is not None) and k >= 2
        if idx in (0, 1, 2, 3):
            return p_tip_top if use_tip else p_top
        return (p_tip_bot or p_tip_top) if use_tip else p_bot

    vr = part.loft(rings, _fpal, closed=True, cap_start=p_bot)
    part.fan(vr[-1], t, p_tip_top or p_top)


def _feather_dir(part, b, d, length, width, p_top, p_bot, bend=(0.0, 0.04, -0.04), thick=0.022, up=Vector((0.0, 0.0, 1.0)), p_tip_top=None, p_tip_bot=None):
    b = Vector(b)
    d = Vector(d).normalized()
    tip = b + d * length
    mid = b + d * (length * 0.5) + Vector(bend) * length
    _feather_blade(part, b, mid, tip, width * 0.88, width * 1.12, thick, p_top, p_bot, up, p_tip_top=p_tip_top, p_tip_bot=p_tip_bot)


def _volumetric_plume(part, pts_raw, w_vals, h_vals, p_top, p_bot, p_hi=None):
    """Cohesive 7-vert closed volumetric crest/plume loft with rounded ridge & sharp tapered tip."""
    pts = core.catmull([Vector(p) for p in pts_raw], samples=3)
    ws = core.catmull([Vector((w, 0.0, 0.0)) for w in w_vals], samples=3)
    hs = core.catmull([Vector((h, 0.0, 0.0)) for h in h_vals], samples=3)
    m = len(pts)
    rings = []
    for i, p in enumerate(pts):
        tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
        u, v = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
        if u.x < 0:
            u = -u
        hw = max(0.005, ws[i].x * 0.5)
        ht = max(0.004, hs[i].x * 0.5)
        rings.append([
            p + u * hw - v * (ht * 0.12),
            p + u * (hw * 0.52) + v * (ht * 0.72),
            p + v * ht,
            p - u * (hw * 0.52) + v * (ht * 0.72),
            p - u * hw - v * (ht * 0.12),
            p - u * (hw * 0.45) - v * (ht * 0.76),
            p + u * (hw * 0.45) - v * (ht * 0.76),
        ])

    def _ppal(_k, idx):
        if idx in (1, 2, 3):
            return p_hi or p_top
        if idx in (0, 4):
            return p_top
        return p_bot

    vr = part.loft(rings, _ppal, closed=True, cap_start=p_bot)
    tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else Vector((0.0, 1.0, -0.2))
    part.fan(vr[-1], pts[-1] + tan_end * 0.016, p_hi or p_top)


def _raptor_beak(part, b_pts, u_w, u_h, lb_pts, l_w, l_h, p_hi, p_up, p_lo):
    """Chiseled closed upper hooked mandible + tucked lower mandible."""
    pts = core.catmull([Vector(p) for p in b_pts], samples=2)
    ws = core.catmull([Vector((w, 0.0, 0.0)) for w in u_w], samples=2)
    hs = core.catmull([Vector((h, 0.0, 0.0)) for h in u_h], samples=2)
    m = len(pts)
    rings = []
    for i, p in enumerate(pts):
        tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
        u, v = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
        if u.x < 0:
            u = -u
        hw, hh = max(0.003, ws[i].x), max(0.003, hs[i].x)
        rings.append([
            p + v * hh,
            p + u * (hw * 0.55) + v * (hh * 0.48),
            p + u * hw - v * (hh * 0.18),
            p - v * (hh * 0.42),
            p - u * hw - v * (hh * 0.18),
            p - u * (hw * 0.55) + v * (hh * 0.48),
        ])
    vr = part.loft(rings, lambda _k, idx: p_hi if idx in (0, 5) else (p_up if idx in (1, 2, 4) else p_lo), closed=True, cap_start=p_lo)
    tan_end = (pts[-1] - pts[-2]).normalized()
    part.fan(vr[-1], pts[-1] + tan_end * 0.012 + Vector((0.0, 0.0, -0.010)), p_lo)

    lpts = [Vector(p) for p in lb_pts]
    ml = len(lpts)
    lrings = []
    for i, (p, hw, hh) in enumerate(zip(lpts, l_w, l_h)):
        tan = lpts[min(i + 1, ml - 1)] - lpts[max(i - 1, 0)]
        u, v = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
        if u.x < 0:
            u = -u
        lrings.append([p + v * (hh * 0.25), p + u * hw, p - v * hh, p - u * hw])
    part.loft(lrings, p_lo, closed=True, cap_start=p_lo, cap_end=p_lo)


def _raptor_talons(part, side: int, tag: str, hip, hock, ank, r_hip, r_hock, r_shin, pal_thigh, pal_thigh_hi, pal_leg, pal_claw, toe_len=0.118, claw_len=0.052):
    """Feathered raptor thigh, scalloped hock cuff, sleek tarsus, and splayed 3-front + 1-rear talons."""
    hip_v, hock_v, ank_v = Vector(hip), Vector(hock), Vector(ank)
    part.tag = "body"
    part.sphere(hip_v, r_hip * 1.08, r_hip * 1.12, r_hip * 1.04, pal_thigh, segs=10, rings=5)
    part.tag = tag
    with mat_slot(part, "matte"):
        part.limb(
            [
                (hip_v, r_hip * 1.02, r_hip * 1.06),
                (hip_v.lerp(hock_v, 0.56), (r_hip + r_hock) * 0.56, (r_hip + r_hock) * 0.58),
                (hock_v, r_hock, r_hock),
            ],
            pal_thigh,
            segs=10,
            cap_start=pal_thigh,
            cap_end=pal_thigh_hi,
        )
        # Neat feathered hock cuff collar
        part.rounded_belt_or_collar(hock_v + Vector((0.0, 0.0, 0.016)), r_hock * 1.16, r_hock * 1.18, 0.036, pal_thigh_hi, pal_thigh, segs=8)
        part.limb(
            [
                (hock_v + Vector((0.0, 0.0, 0.015)), r_shin * 1.12, r_shin * 1.14),
                (ank_v, r_shin * 0.94, r_shin * 1.00),
            ],
            pal_leg,
            segs=8,
            cap_start=pal_leg,
            cap_end=pal_leg,
        )
        # Ankle joint pad seated on ground
        part.sphere(ank_v, r_shin * 1.25, r_shin * 1.30, 0.026, pal_leg, segs=8, rings=5)
        # 3 splayed forward toes + sharp curved ivory claws
        for ang_deg, ln_scale in ((-28.0, 0.88), (0.0, 1.08), (28.0, 0.88)):
            ang = math.radians(ang_deg)
            fwd = Vector((math.sin(ang), -math.cos(ang), 0.0))
            t0 = ank_v + Vector((0.0, 0.0, -0.004))
            t1 = ank_v + fwd * (toe_len * 0.52 * ln_scale) + Vector((0.0, 0.0, -0.010))
            t2 = ank_v + fwd * (toe_len * ln_scale) + Vector((0.0, 0.0, -0.016))
            t2.z = max(0.014, t2.z)
            part.limb([(t0, r_shin * 0.72, r_shin * 0.68), (t1, r_shin * 0.58, r_shin * 0.55), (t2, r_shin * 0.44, r_shin * 0.42)], pal_leg, segs=6, cap_start=pal_leg, cap_end=pal_leg)
            with mat_slot(part, "gloss"):
                cm = t2 + fwd * (claw_len * 0.45) + Vector((0.0, 0.0, -0.003))
                ct = Vector((t2.x + fwd.x * claw_len, t2.y + fwd.y * claw_len, 0.003))
                part.limb([(t2, r_shin * 0.46, r_shin * 0.46), (cm, r_shin * 0.30, r_shin * 0.30), (ct, 0.002, 0.002)], pal_claw, segs=5, cap_start=pal_claw, cap_end=pal_claw)
        # Rear hallux gripping backward
        hb = ank_v + Vector((0.0, 0.0, -0.004))
        ht = ank_v + Vector((0.0, toe_len * 0.58, -0.012))
        ht.z = max(0.014, ht.z)
        part.limb([(hb, r_shin * 0.68, r_shin * 0.65), (ht, r_shin * 0.44, r_shin * 0.42)], pal_leg, segs=6, cap_start=pal_leg, cap_end=pal_leg)
        with mat_slot(part, "gloss"):
            part.cone(ht, Vector((ht.x, ht.y + claw_len * 0.80, 0.003)), r_shin * 0.42, pal_claw, segs=5, r_tip=0.002)


# ======================================================================================
def _raptor_wing(
    part,
    side: int,
    tag: str,
    pts_raw: list[tuple[float, float, float]],
    spar_radii: list[tuple[float, float]],
    chord_vec: tuple[float, float, float],
    outward_vec: tuple[float, float, float],
    pal_spar: str,
    pal_cov: str,
    pal_cov_hi: str,
    pal_sec: str,
    pal_sec_dk: str,
    pal_pri: str,
    pal_tip_t: str,
    pal_tip_b: str,
    n_sec: int,
    n_pri: int,
    n_cov: int,
    sec_len: float,
    pri_len: float,
    cov_len: float,
    fw: float,
    thick: float,
    sh_r: float = 0.068,
):
    """Articulated avian raptor wing with proud 8-sided leading spar and zero-clipping layered feathers."""
    pts = [_V(p, side) for p in pts_raw]
    part.tag = "body"
    part.sphere(pts[0], sh_r, sh_r * 0.94, sh_r * 0.94, pal_cov, segs=10, rings=5)
    part.tag = tag
    with mat_slot(part, "matte"):
        part.sphere(pts[0], sh_r * 0.78, sh_r * 0.75, sh_r * 0.72, pal_spar, segs=8, rings=5)
        catmull_tube(
            part,
            pts,
            spar_radii,
            segs=8,
            samples=3,
            pal_fn=pal_spar,
            cap_start=pal_spar,
            cap_end=pal_tip_t,
        )
        spar = core.catmull(pts, samples=5)
        ns = len(spar)
        chv = _V(chord_vec, side).normalized()
        outward = Vector((side * outward_vec[0], outward_vec[1], outward_vec[2]))

        def _blade(u, length, width, swing, pt, pb, off_n, off_c, p_tt=None, p_tb=None):
            idx = min(ns - 1, max(0, int(round(u * (ns - 1)))))
            tan = (spar[min(ns - 1, idx + 1)] - spar[max(0, idx - 1)]).normalized()
            d = (chv * (1.0 - swing) + tan * swing).normalized()
            nrm = tan.cross(d)
            nrm = nrm.normalized() if nrm.length > 1e-4 else Vector((0.0, 0.0, 1.0))
            if nrm.dot(outward) < 0:
                nrm = -nrm
            # Seat feather roots slightly aft of the leading spar so the 8-sided spar stays crisp & proud
            base = spar[idx] + nrm * off_n + d * off_c
            _feather_dir(part, base, d, length, width, pt, pb, bend=(0.0, 0.04, -0.04), thick=thick, up=nrm, p_tip_top=p_tt, p_tip_bot=p_tb)

        # Tier 1: Broad secondary flight feathers
        for j in range(n_sec):
            f = j / max(1, n_sec - 1)
            u = 0.08 + 0.42 * f
            scallop = 0.94 + 0.10 * (j % 2)
            has_tip = (n_sec >= 7 and j >= n_sec - 3)
            _blade(
                u,
                sec_len * scallop,
                fw * 1.12,
                0.08 + 0.18 * f,
                pal_sec if j % 2 == 0 else pal_sec_dk,
                pal_sec_dk,
                -0.014,
                0.018,
                p_tt=pal_tip_t if has_tip else None,
                p_tb=pal_tip_b if has_tip else None,
            )
        # Tier 2: Sweeping primary flight feathers with crisp pale outer tips
        for j in range(n_pri):
            f = j / max(1, n_pri - 1)
            u = 0.50 + 0.50 * f
            _blade(
                u,
                pri_len * (1.0 - 0.22 * f * f),
                fw * (1.0 - 0.16 * f),
                0.26 + 0.62 * f,
                pal_pri,
                pal_sec_dk,
                -0.018 + 0.002 * j,
                0.014,
                p_tt=pal_tip_t,
                p_tb=pal_tip_b,
            )
        # Tier 3: Upper wing coverts seated aft of the proud 8-sided leading spar (zero spar poke-through)
        for j in range(n_cov):
            f = j / max(1, n_cov - 1)
            u = 0.08 + 0.74 * f
            _blade(
                u,
                cov_len * (1.0 - 0.22 * f),
                fw * 1.04,
                0.12 + 0.44 * f,
                pal_cov_hi if j % 2 == 0 else pal_cov,
                pal_sec_dk,
                -0.004,
                0.042,
            )


# ======================================================================================
# SPEAROW  (#021) - fierce compact forward-leaning raptor with spiky crown, hooked beak & crimson-and-cream wings
# ======================================================================================
def build_spearowjoe(spec: dict):
    head_c = (0.0, -0.145, 0.595)
    head_r = (0.166, 0.158, 0.144)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "main_hi": "#bc7a4c",
            "leg": "#e6ae9e",
            "claw": "#f6f0e4",
            "beak": "#f0cf7a",
            "beak_hi": "#fff4c8",
            "beak_dk": "#b88a36",
            "wing": "#c23b2e",
            "wing_hi": "#de5646",
            "wing_dk": "#842018",
            "hi_sh": "#d2b888",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.82, 0.78),
        sculpt_segs=18,
        sculpt_rings=10,
    )
    hx, hy, hz = head_c

    # --- head: dense spiky ruffled chestnut crown plumage + cheek tufts + stout hooked ivory raptor beak
    body.tag = "head"
    with mat_slot(body, "matte"):
        _volumetric_plume(
            body,
            [(0.0, hy - 0.025, hz + 0.068), (0.0, hy + 0.055, hz + 0.148), (0.0, hy + 0.155, hz + 0.148), (0.0, hy + 0.255, hz + 0.085)],
            [0.162, 0.180, 0.132, 0.018],
            [0.098, 0.118, 0.086, 0.014],
            "main",
            "dark",
            p_hi="main_hi",
        )
        for dx, dy_o, dz_o, d_vec, ln, w, p_top, p_tip in (
            (0.0, -0.022, -0.008, (0.0, 0.72, 0.70), 0.228, 0.128, "main_hi", "main_hi"),
            (0.0, 0.025, -0.012, (0.0, 0.90, 0.44), 0.245, 0.120, "main_hi", "main"),
            (0.058, -0.008, -0.012, (0.42, 0.70, 0.58), 0.210, 0.110, "main", "main_hi"),
            (-0.058, -0.008, -0.012, (-0.42, 0.70, 0.58), 0.210, 0.110, "main", "main_hi"),
            (0.096, 0.018, -0.026, (0.62, 0.70, 0.35), 0.192, 0.098, "main_hi", "main"),
            (-0.096, 0.018, -0.026, (-0.62, 0.70, 0.35), 0.192, 0.098, "main_hi", "main"),
            (0.052, 0.048, -0.036, (0.32, 0.93, 0.18), 0.190, 0.092, "main", "dark"),
            (-0.052, 0.048, -0.036, (-0.32, 0.93, 0.18), 0.190, 0.092, "main", "dark"),
        ):
            b = Vector((dx * 0.65, hy + dy_o, hz + head_r[2] * 0.48 + dz_o))
            _feather_dir(body, b, d_vec, ln, w, p_top, "dark", bend=(0.0, 0.01, -0.02), thick=0.042, up=Vector((0.0, -0.35, 1.0)), p_tip_top=p_tip)
        for side in (1, -1):
            b1 = Vector((side * head_r[0] * 0.64, hy + 0.015, hz - 0.012))
            _feather_dir(body, b1, (side * 0.52, 0.85, 0.10), 0.160, 0.088, "main_hi", "dark", bend=(side * 0.02, 0.03, 0.02), thick=0.028, up=Vector((side * 0.6, 0.0, 0.8)))
            b2 = Vector((side * head_r[0] * 0.60, hy + 0.008, hz - 0.044))
            _feather_dir(body, b2, (side * 0.44, 0.88, -0.08), 0.140, 0.078, "main", "dark", bend=(side * 0.02, 0.03, 0.01), thick=0.026, up=Vector((side * 0.6, 0.0, 0.8)))

    with mat_slot(body, "gloss"):
        # Stout hooked ivory-gold raptor beak projecting proudly forward beneath Joe's chin
        _raptor_beak(
            body,
            [
                (0.0, hy - 0.045, hz - 0.092),
                (0.0, hy - 0.140, hz - 0.102),
                (0.0, hy - 0.228, hz - 0.112),
                (0.0, hy - 0.278, hz - 0.145),
            ],
            [0.048, 0.036, 0.020, 0.004],
            [0.024, 0.020, 0.013, 0.004],
            [
                (0.0, hy - 0.045, hz - 0.112),
                (0.0, hy - 0.140, hz - 0.118),
                (0.0, hy - 0.215, hz - 0.128),
            ],
            [0.038, 0.025, 0.008],
            [0.013, 0.009, 0.004],
            "beak_hi",
            "beak",
            "beak_dk",
        )

    # --- body: forward-leaning compact raptor torso with lush cream breast & shaggy chestnut neck ruff
    body.tag = "body"
    hip_z, top_z = 0.22, 0.54
    torso = core.Sec(
        [
            (0.14, 0.115, 0.120, 0.115, 0.125),
            (0.23, 0.075, 0.212, 0.196, 0.205),
            (0.35, 0.005, 0.238, 0.222, 0.218),
            (0.45, -0.065, 0.198, 0.184, 0.182),
            (top_z, -0.118, 0.132, 0.124, 0.128),
        ],
        pf=0.92,
        pb=1.0,
    )
    n_t = 24
    zs = [0.14 + (top_z - 0.14) * k / 11 for k in range(12)]
    front_5 = core.ring_front_set(n_t, 5)
    front_4 = core.ring_front_set(n_t, 4)
    front_3 = core.ring_front_set(n_t, 3)
    back_3 = core.ring_back_set(n_t, 3)

    def _spearow_torso_pal(k: int, i: int) -> str:
        if (2 <= k <= 7 and i in front_5) or (k == 1 and i in front_4) or (k == 8 and i in front_3):
            return "hi_sh" if (k <= 2 or i not in front_4) else "hi"
        if k >= 9:
            return "dark" if i in back_3 else "main"
        if i in back_3 and k >= 2:
            return "dark"
        return "main"

    with mat_slot(body, "matte"):
        body.loft([torso.ring(z, n_t) for z in zs], _spearow_torso_pal, closed=True, cap_start="hi_sh", cap_end="main")

        # Flush serrated chestnut neck-mantle collar overlapping upper cream breast (strict L/R symmetric)
        n_ang, n_rad = 24, 4
        cape_out, cape_in = [], []
        for r_i in range(n_rad):
            v = r_i / (n_rad - 1)
            row_o, row_i = [], []
            for c_i in range(n_ang + 1):
                u = c_i / n_ang
                th = -math.pi / 2.0 + 2.0 * math.pi * u
                phi = th + math.pi / 2.0
                if phi > math.pi:
                    phi -= 2.0 * math.pi
                scallop = 0.036 * abs(math.cos(4.0 * phi))
                z_bot = 0.440 - 0.022 * math.cos(phi) - scallop
                z_top = 0.545
                z = z_top + (z_bot - z_top) * v
                g = 0.014 * math.sin(math.pi * (0.20 + 0.78 * v)) if r_i < n_rad - 1 else 0.002
                row_o.append(torso.pt(th, z, grow=g))
                row_i.append(torso.pt(th, z, grow=-0.014))
            cape_out.append(row_o)
            cape_in.append(row_i)
        body.shell(cape_out, cape_in, "main", "dark", pal_rim="dark")

        # Shaggy symmetric chestnut ruff spikes framing the neck-to-breast border
        for i in range(10):
            ang = -math.pi * 0.5 + 2.0 * math.pi * (i + 0.5) / 10.0
            ca, sa = math.cos(ang), math.sin(ang)
            b = torso.pt(ang, 0.515, grow=-0.008)
            d = Vector((ca * 0.48, sa * 0.48, -0.78)).normalized()
            _feather_dir(body, b, d, 0.135, 0.095, "main_hi" if sa < 0.2 else "main", "dark", bend=(ca * 0.02, sa * 0.02, -0.02), thick=0.024, up=Vector((ca, sa, 0.45)).normalized())

        # Sculpted cream-tan breast plumage bib (strict L/R symmetric)
        bib_out, bib_in = [], []
        for r_i in range(5):
            vf = r_i / 4.0
            ve = math.sin(math.pi * vf) if 0 < r_i < 4 else 0.0
            z = 0.345 + 0.115 * vf
            ro, ri = [], []
            for c_i in range(9):
                uf = c_i / 8.0
                ue = math.sin(math.pi * uf) if 0 < c_i < 8 else 0.0
                phi = math.radians(-58.0 + 116.0 * uf)
                th = -math.pi / 2.0 + phi
                g = 0.001 + 0.012 * ue * ve
                ro.append(torso.pt(th, z, grow=g))
                ri.append(torso.pt(th, z, grow=-0.014))
            bib_out.append(ro)
            bib_in.append(ri)
        body.shell(bib_out, bib_in, "hi", "hi_sh", pal_rim="hi_sh")

    # --- bold crimson-red arched raptor wings with proud 8-sided spars & cream primary tips
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        _raptor_wing(
            body,
            side,
            tag,
            [(0.145, -0.035, 0.445), (0.285, 0.045, 0.515), (0.435, -0.015, 0.595), (0.655, 0.145, 0.655)],
            [(0.042, 0.038), (0.034, 0.030), (0.025, 0.022), (0.014, 0.013)],
            (0.0, 0.72, -0.68),
            (0.28, -0.15, 1.0),
            "wing_hi",
            "wing",
            "wing_hi",
            "wing",
            "wing_dk",
            "wing",
            "hi",
            "hi_sh",
            n_sec=6,
            n_pri=7,
            n_cov=6,
            sec_len=0.31,
            pri_len=0.43,
            cov_len=0.20,
            fw=0.120,
            thick=0.022,
            sh_r=0.064,
        )

    # --- fanned dark-brown raptor tail plumes
    body.tag = "tail"
    tb = Vector((0.0, 0.180, 0.255))
    with mat_slot(body, "matte"):
        for j in range(6):
            f = (j / 5.0) * 2.0 - 1.0
            ang = math.radians(26.0) * f
            notch = 0.78 + 0.26 * abs(f)
            d = Vector((math.sin(ang), math.cos(ang), 0.26 - 0.04 * abs(f))).normalized()
            _feather_dir(body, tb, d, 0.39 * notch, 0.102, "main" if j in (0, 2, 3, 5) else "dark", "dark", bend=(0.0, 0.0, -0.03), thick=0.022, up=Vector((0.0, 0.0, 1.0)))
        for j in range(4):
            f = (j / 3.0) * 2.0 - 1.0
            ang = math.radians(18.0) * f
            d = Vector((math.sin(ang), math.cos(ang), 0.32 - 0.04 * abs(f))).normalized()
            _feather_dir(body, tb + Vector((0.0, 0.0, 0.018)), d, 0.30 * (0.86 + 0.14 * abs(f)), 0.092, "main" if j in (0, 3) else "dark", "dark", bend=(0.0, 0.0, -0.02), thick=0.020, up=Vector((0.0, 0.0, 1.0)))

    # --- feathered cream thighs & sharp 3+1 pink talons
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _raptor_talons(
            body,
            side,
            tag,
            (0.095 * side, 0.045, 0.235),
            (0.102 * side, 0.055, 0.130),
            (0.098 * side, -0.015, 0.024),
            0.078,
            0.042,
            0.024,
            "hi_sh",
            "hi",
            "leg",
            "claw",
            toe_len=0.120,
            claw_len=0.050,
        )

    bones = [
        ("Root", None, (0.0, 0.05, 0.12), (0.0, 0.05, hip_z)),
        ("Body", "Root", (0.0, 0.05, hip_z), (0.0, -0.118, top_z)),
        ("Head", "Body", (0.0, -0.118, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.180, 0.255), (0.0, 0.50, 0.34)),
        ("Arm.L", "Body", (0.145, -0.035, 0.445), (0.655, 0.145, 0.655)),
        ("Arm.R", "Body", (-0.145, -0.035, 0.445), (-0.655, 0.145, 0.655)),
        ("Leg.L", "Root", (0.095, 0.045, hip_z), (0.098, -0.015, 0.024)),
        ("Leg.R", "Root", (-0.095, 0.045, hip_z), (-0.098, -0.015, 0.024)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


# ======================================================================================
# FEAROW  (#022) - majestic crane-vulture raptor with sweeping crimson cockscomb, S-neck, shaggy cape & hawk wings
# ======================================================================================
def build_fearowjoe(spec: dict):
    head_c = (0.0, -0.215, 1.145)
    head_r = (0.146, 0.148, 0.134)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "main_hi": "#b8764c",
            "leg": "#d89d92",
            "claw": "#f6f0e4",
            "beak": "#eed07c",
            "beak_hi": "#fff4d0",
            "beak_dk": "#b88a34",
            "crest": "#db323c",
            "crest_hi": "#f45c64",
            "crest_dk": "#941822",
            "hi_sh": "#ccb280",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.82, 0.78),
        sculpt_segs=18,
        sculpt_rings=10,
    )
    hx, hy, hz = head_c

    # --- head: sweeping serrated crimson-red cockscomb crest trailing backward + long sharp hooked ivory spear-beak
    body.tag = "head"
    with mat_slot(body, "gloss"):
        # Cohesive sagittal crest fin core deeply seated inside skull
        _volumetric_plume(
            body,
            [(0.0, hy - 0.055, hz + 0.055), (0.0, hy + 0.020, hz + 0.125), (0.0, hy + 0.130, hz + 0.142), (0.0, hy + 0.240, hz + 0.095)],
            [0.072, 0.088, 0.068, 0.018],
            [0.068, 0.088, 0.070, 0.016],
            "crest",
            "crest_dk",
            p_hi="crest_hi",
        )
        # Sweeping serrated crimson cockscomb blades trailing dramatically backward from brow
        for p0, p1, p2, p3, ws, hs, p_t, p_h in (
            ((0.0, hy - 0.052, hz + 0.058), (0.0, hy - 0.005, hz + 0.165), (0.0, hy + 0.075, hz + 0.242), (0.0, hy + 0.165, hz + 0.288), [0.062, 0.076, 0.056, 0.012], [0.062, 0.078, 0.054, 0.010], "crest", "crest_hi"),
            ((0.0, hy - 0.012, hz + 0.058), (0.0, hy + 0.065, hz + 0.188), (0.0, hy + 0.180, hz + 0.278), (0.0, hy + 0.305, hz + 0.325), [0.066, 0.082, 0.060, 0.012], [0.066, 0.082, 0.056, 0.010], "crest", "crest_hi"),
            ((0.0, hy + 0.030, hz + 0.050), (0.0, hy + 0.132, hz + 0.158), (0.0, hy + 0.255, hz + 0.224), (0.0, hy + 0.375, hz + 0.252), [0.060, 0.074, 0.054, 0.012], [0.060, 0.074, 0.050, 0.010], "crest", "crest_hi"),
            ((0.0, hy + 0.060, hz + 0.032), (0.0, hy + 0.168, hz + 0.102), (0.0, hy + 0.280, hz + 0.140), (0.0, hy + 0.382, hz + 0.148), [0.050, 0.060, 0.044, 0.010], [0.048, 0.056, 0.038, 0.008], "crest_dk", "crest"),
        ):
            _volumetric_plume(body, [p0, p1, p2, p3], ws, hs, p_t, "crest_dk", p_hi=p_h)

        # Long sharp hooked ivory spear-beak seated solidly below Joe's chin (chin z~1.069 -> top<=1.068 at y=-0.337)
        _raptor_beak(
            body,
            [
                (0.0, hy - 0.055, hz - 0.086),
                (0.0, hy - 0.140, hz - 0.096),
                (0.0, hy - 0.295, hz - 0.114),
                (0.0, hy - 0.445, hz - 0.146),
                (0.0, hy - 0.505, hz - 0.188),
            ],
            [0.048, 0.038, 0.025, 0.014, 0.004],
            [0.024, 0.022, 0.017, 0.011, 0.004],
            [
                (0.0, hy - 0.055, hz - 0.108),
                (0.0, hy - 0.140, hz - 0.116),
                (0.0, hy - 0.275, hz - 0.132),
                (0.0, hy - 0.385, hz - 0.150),
            ],
            [0.038, 0.028, 0.017, 0.007],
            [0.013, 0.010, 0.007, 0.004],
            "beak_hi",
            "beak",
            "beak_dk",
        )

    # --- sleek athletic chestnut torso, long S-curved neck, and lush layered shaggy cream-buff cape
    body.tag = "body"
    hip_z, top_z = 0.42, 0.78
    torso = core.Sec(
        [
            (0.30, 0.095, 0.135, 0.124, 0.135),
            (0.42, 0.055, 0.215, 0.194, 0.205),
            (0.56, 0.000, 0.232, 0.206, 0.212),
            (0.68, -0.045, 0.192, 0.172, 0.180),
            (top_z, -0.075, 0.126, 0.116, 0.124),
        ],
        pf=0.92,
        pb=1.0,
    )
    n_t = 22
    zs = [0.30 + (top_z - 0.30) * k / 10 for k in range(11)]
    front_3 = core.ring_front_set(n_t, 3)
    back_3 = core.ring_back_set(n_t, 3)

    def _fearow_torso_pal(k: int, i: int) -> str:
        if i in back_3:
            return "dark"
        if i in front_3 and 2 <= k <= 6:
            return "main_hi"
        return "main"

    with mat_slot(body, "matte"):
        body.loft([torso.ring(z, n_t) for z in zs], _fearow_torso_pal, closed=True, cap_start="main", cap_end="main")

        # Sleek long S-curved chestnut crane-vulture neck
        catmull_tube(
            body,
            [(0.0, -0.065, 0.72), (0.0, 0.035, 0.85), (0.0, 0.015, 0.98), (0.0, -0.095, 1.08), (0.0, -0.205, 1.135)],
            [(0.112, 0.104), (0.078, 0.074), (0.064, 0.062), (0.064, 0.062), (0.068, 0.064)],
            segs=14,
            samples=4,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

        # Flush scalloped cream-buff neck-to-chest cape hugging neck base & upper torso seamlessly
        n_ang, n_rad = 24, 5
        ruff_out, ruff_in = [], []
        for r_i in range(n_rad):
            v = r_i / (n_rad - 1)
            ro, ri = [], []
            for c_i in range(n_ang + 1):
                u = c_i / n_ang
                th = -math.pi / 2.0 + 2.0 * math.pi * u
                phi = th + math.pi / 2.0
                if phi > math.pi:
                    phi -= 2.0 * math.pi
                scallop = 0.048 * abs(math.cos(4.0 * phi))
                z_bot = 0.585 - 0.032 * math.cos(phi) - scallop
                z_top = 0.825
                z = z_top + (z_bot - z_top) * v
                if r_i == 0:
                    ca, sa = math.cos(th), math.sin(th)
                    ro.append(Vector((ca * 0.110, -0.055 + sa * 0.105, z_top)))
                    ri.append(Vector((ca * 0.072, -0.055 + sa * 0.070, z_top)))
                else:
                    g = 0.026 * math.sin(math.pi * (0.25 + 0.72 * v)) if r_i < n_rad - 1 else 0.003
                    ro.append(torso.pt(th, z, grow=g))
                    ri.append(torso.pt(th, z, grow=-0.012))
            ruff_out.append(ro)
            ruff_in.append(ri)
        body.shell(ruff_out, ruff_in, "hi", "hi_sh", pal_rim="hi_sh")

        # Two staggered tiers of lush shaggy cream-buff cape plumes (strict L/R symmetric)
        for i in range(10):
            ang = -math.pi * 0.5 + 2.0 * math.pi * (i + 0.5) / 10.0
            ca, sa = math.cos(ang), math.sin(ang)
            b = Vector((ca * 0.098, -0.055 + sa * 0.094, 0.818))
            d = Vector((ca * 0.62, sa * 0.62, -0.62)).normalized()
            _feather_dir(body, b, d, 0.215, 0.122, "hi", "hi_sh", bend=(ca * 0.03, sa * 0.03, -0.02), thick=0.026, up=Vector((ca, sa, 0.55)).normalized())
        for i in range(12):
            ang = -math.pi * 0.5 + 2.0 * math.pi * (i + 0.5) / 12.0
            ca, sa = math.cos(ang), math.sin(ang)
            b = torso.pt(ang, 0.72, grow=0.010)
            d = Vector((ca * 0.56, sa * 0.56, -0.74)).normalized()
            _feather_dir(body, b, d, 0.245, 0.124, "hi", "hi_sh", bend=(ca * 0.02, sa * 0.02, -0.02), thick=0.024, up=Vector((ca, sa, 0.45)).normalized())

    # --- massive sweeping broad chestnut-and-cream layered hawk wings with proud 8-sided spars
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        _raptor_wing(
            body,
            side,
            tag,
            [(0.140, 0.010, 0.72), (0.37, 0.085, 0.88), (0.68, -0.055, 1.08), (1.18, 0.165, 1.24)],
            [(0.044, 0.040), (0.036, 0.032), (0.028, 0.024), (0.014, 0.013)],
            (0.0, 0.82, -0.58),
            (0.22, -0.10, 1.0),
            "main_hi",
            "main",
            "main_hi",
            "main",
            "dark",
            "main",
            "hi",
            "hi_sh",
            n_sec=7,
            n_pri=8,
            n_cov=7,
            sec_len=0.48,
            pri_len=0.66,
            cov_len=0.29,
            fw=0.158,
            thick=0.024,
            sh_r=0.072,
        )

    # --- splayed long dark forked raptor tail plumes
    body.tag = "tail"
    tb = Vector((0.0, 0.16, 0.44))
    with mat_slot(body, "matte"):
        for ang_deg, ln, pal_t in (
            (-23.0, 0.64, "main"),
            (-15.0, 0.56, "dark"),
            (-7.5, 0.47, "main"),
            (0.0, 0.40, "main_hi"),
            (7.5, 0.47, "main"),
            (15.0, 0.56, "dark"),
            (23.0, 0.64, "main"),
        ):
            ang = math.radians(ang_deg)
            d = Vector((math.sin(ang), math.cos(ang), -0.03)).normalized()
            _feather_dir(body, tb, d, ln, 0.122, pal_t, "dark", bend=(0.0, 0.0, -0.03), thick=0.024, up=Vector((0.0, 0.0, 1.0)))
        for ang_deg, ln, pal_t in ((-15.5, 0.46, "main_hi"), (-5.5, 0.37, "main"), (5.5, 0.37, "main"), (15.5, 0.46, "main_hi")):
            ang = math.radians(ang_deg)
            d = Vector((math.sin(ang), math.cos(ang), 0.04)).normalized()
            _feather_dir(body, tb + Vector((0.0, 0.0, 0.022)), d, ln, 0.106, pal_t, "dark", bend=(0.0, 0.0, -0.02), thick=0.020, up=Vector((0.0, 0.0, 1.0)))

    # --- sturdy feathered thighs, angled raptor tarsi & sharp 3+1 talons
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _raptor_talons(
            body,
            side,
            tag,
            (0.114 * side, 0.025, 0.42),
            (0.118 * side, 0.052, 0.22),
            (0.114 * side, -0.014, 0.028),
            0.098,
            0.052,
            0.028,
            "main",
            "main_hi",
            "leg",
            "claw",
            toe_len=0.148,
            claw_len=0.064,
        )

    bones = [
        ("Root", None, (0.0, 0.05, 0.22), (0.0, 0.05, hip_z)),
        ("Body", "Root", (0.0, 0.05, hip_z), (0.0, -0.075, top_z)),
        ("Head", "Body", (0.0, -0.075, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.44), (0.0, 0.74, 0.41)),
        ("Arm.L", "Body", (0.140, 0.010, 0.72), (1.18, 0.165, 1.24)),
        ("Arm.R", "Body", (-0.140, 0.010, 0.72), (-1.18, 0.165, 1.24)),
        ("Leg.L", "Root", (0.114, 0.025, hip_z), (0.114, -0.014, 0.028)),
        ("Leg.R", "Root", (-0.114, 0.025, hip_z), (-0.114, -0.014, 0.028)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_ekans_b1b(spec: dict):
    """Custom builder for Ekans (#023): graceful 2-tier coiled royal-violet serpent, bold golden neck collar, clean symmetric belly scutes, angular viper brow & tiered golden-cream tail rattle."""
    head_c = (0.0, -0.095, 0.890)
    head_r = (0.172, 0.178, 0.128)
    col, mat_pal, body, pal = _setup(
        spec,
        {
            "main_hi": "#ad74c6",
            "band_dk": "#5a2d72",
            "collar": "#f5d64a",
            "belly_lt": "#f8e47a",
            "belly_seam": "#d4ab2c",
            "rattle_lt": "#f6e5a2",
            "rattle_mid": "#e2c060",
            "rattle_dk": "#b88a2e",
            "tongue": "#e65475",
        },
        head_c,
        head_r,
        scale=(0.80, 0.76),
    )
    pal["main"] = "#9258aa"
    pal["dark"] = "#5a2d72"
    core.set_palette(pal)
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
            v_hint = v_dir_fn(p, tan, i, m)
            d = v_hint - tan * v_hint.dot(tan)
            if d.length < 1e-4:
                d = V((0.0, -1.0, 0.0)) - tan * V((0.0, -1.0, 0.0)).dot(tan)
            d.normalize()
            lat = tan.cross(d).normalized()
            rx, ry = max(1e-3, r.x), max(1e-3, r.y)
            flat = flatten_bottom * (1.0 - core.smooth(0.11, 0.24, p.z))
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

        n_seg = len(vr) - 1
        for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
            p_mid = (pts[k] + pts[k + 1]) * 0.5
            u = (k + 0.5) / max(1, n_seg)
            for i in range(segs):
                j = (i + 1) % segs
                p_name = pal_fn(k, i, u, p_mid) if callable(pal_fn) else pal_fn
                body.face((a[i], a[j], b[j], b[i]), p_name)
        if cap_start:
            body.face(vr[0][::-1], cap_start)
        if cap_end:
            body.face(vr[-1], cap_end)
        return pts

    segs = 24
    ventral_set = core.ring_front_set(segs, 3)

    with mat_slot(body, "matte"):
        # Graceful 2-tier coiled royal-violet serpent posture rising smoothly into sleek S-curve neck
        body_ctrl = [
            V((0.22, 0.05, 0.114)),
            V((0.20, -0.15, 0.112)),
            V((0.00, -0.24, 0.112)),
            V((-0.21, -0.15, 0.114)),
            V((-0.23, 0.07, 0.132)),
            V((0.00, 0.22, 0.175)),
            V((0.18, 0.11, 0.232)),
            V((0.11, -0.07, 0.278)),
            V((0.00, -0.12, 0.322)),
            V((0.00, -0.07, 0.376)),
            V((0.00, 0.01, 0.445)),
            V((0.00, 0.08, 0.530)),
            V((0.00, 0.09, 0.625)),
            V((0.00, 0.05, 0.720)),
            V((0.00, -0.02, 0.805)),
            V((0.00, -0.090, 0.878)),
        ]
        body_rads = [
            (0.084, 0.078),
            (0.112, 0.104),
            (0.122, 0.112),
            (0.124, 0.114),
            (0.122, 0.112),
            (0.118, 0.108),
            (0.112, 0.104),
            (0.106, 0.098),
            (0.104, 0.096),
            (0.102, 0.094),
            (0.100, 0.092),
            (0.098, 0.090),
            (0.096, 0.090),
            (0.094, 0.088),
            (0.092, 0.086),
            (0.096, 0.092),
        ]

        def _ventral_dir(p, tan, _i, _m):
            w = core.smooth(0.25, 0.37, p.z)
            d_coil = V((0.0, -0.15, -1.0)).normalized()
            d_chest = V((0.0, -max(0.25, tan.z), tan.y)).normalized()
            return (d_coil * (1.0 - w) + d_chest * w).normalized()

        def _ekans_pal(k, i, u, p_mid):
            # Bold perpendicular golden-yellow neck collar band
            if 0.736 <= u <= 0.836:
                return "collar"
            # Clean L/R symmetric segmented yellow belly scutes on upright chest & bottom coil underside
            if i in ventral_set and (p_mid.z < 0.21 or (0.370 <= p_mid.z and u < 0.736)):
                return "belly_seam" if (k % 3 == 2) else "belly_lt"
            return "main"

        _serpent_loft(
            body_ctrl,
            body_rads,
            _ventral_dir,
            segs=segs,
            samples=5,
            pal_fn=_ekans_pal,
            tag_fn=lambda _p, _i, _m: "body",
            cap_start="main",
            cap_end="main",
            flatten_bottom=0.10,
        )

        # Graceful S-curved tail rising clearly beside coil into 5 plump beveled golden-cream rattle beads
        body.tag = "tail"
        rattle_ctrl = [
            V((0.18, 0.04, 0.114)),
            V((0.26, 0.05, 0.122)),
            V((0.32, 0.06, 0.190)),
            V((0.34, 0.05, 0.268)),
            V((0.335, 0.045, 0.302)),
            V((0.330, 0.040, 0.336)),
            V((0.322, 0.036, 0.364)),
            V((0.314, 0.032, 0.396)),
            V((0.304, 0.028, 0.422)),
            V((0.294, 0.024, 0.452)),
            V((0.282, 0.020, 0.478)),
            V((0.268, 0.016, 0.506)),
            V((0.254, 0.014, 0.532)),
            V((0.238, 0.012, 0.562)),
        ]
        rattle_rads = [
            (0.080, 0.076),
            (0.068, 0.064),
            (0.048, 0.048),
            (0.038, 0.038),
            (0.062, 0.062),
            (0.034, 0.034),
            (0.058, 0.058),
            (0.031, 0.031),
            (0.050, 0.050),
            (0.026, 0.026),
            (0.042, 0.042),
            (0.020, 0.020),
            (0.030, 0.030),
            (0.008, 0.008),
        ]

        def _rattle_pal(_k, _i, _u, p_mid):
            if p_mid.z < 0.256:
                return "main"
            seg_f = (p_mid.z - 0.256) / 0.058
            frac = seg_f - int(seg_f)
            if frac < 0.16:
                return "rattle_dk"
            return "rattle_lt" if (int(seg_f) % 2 == 0) else "rattle_mid"

        _serpent_loft(
            rattle_ctrl,
            rattle_rads,
            lambda _p, _tan, _i, _m: V((0.0, -1.0, 0.0)),
            segs=16,
            samples=3,
            pal_fn=_rattle_pal,
            cap_start="main",
            cap_end="rattle_lt",
        )

    # Sleek triangular viper head: sculpted temporal brow crests, sleek jaw, fangs & forked tongue
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Sleek tapered temporal viper cheek ridge (subtle angular contour, not round earmuffs)
            body.sphere((0.088 * side, -0.055, 0.885), 0.086, 0.096, 0.078, "main", segs=10, rings=6)
            # Bold sculpted angular viper brow crest sloping fiercely inward above Joe's eyes (clean main rim)
            brow_pts = [
                V((0.016 * side, -0.240, 0.954)),
                V((0.104 * side, -0.214, 0.986)),
                V((0.162 * side, -0.132, 0.948)),
                V((0.120 * side, -0.164, 0.930)),
                V((0.016 * side, -0.220, 0.934)),
            ]
            body.bevel_plate(brow_pts, V((0.0, 0.064, -0.016)), "main_hi", "main", "main", bevel=0.22)

        # Smooth contoured lower jaw & seamless throat bridge cleanly below Joe's chin (chin ~0.818 -> jaw <= 0.802)
        jaw_pts = [
            V((-0.096, -0.140, 0.800)),
            V((-0.048, -0.190, 0.782)),
            V((0.000, -0.205, 0.776)),
            V((0.048, -0.190, 0.782)),
            V((0.096, -0.140, 0.800)),
            V((0.080, -0.168, 0.814)),
            V((0.000, -0.208, 0.800)),
            V((-0.080, -0.168, 0.814)),
        ]
        body.bevel_plate(jaw_pts, V((0.0, 0.145, -0.006)), "main", "main", "main", bevel=0.24)
        body.cone((0.0, -0.010, 0.802), (0.0, -0.188, 0.782), (0.106, 0.040), "main", segs=12, r_tip=0.056)
        body.cone((0.0, -0.185, 0.778), (0.0, -0.272, 0.735), (0.015, 0.008), "tongue", segs=6, r_tip=0.006)
        for side in (1, -1):
            body.cone((0.007 * side, -0.256, 0.742), (0.024 * side, -0.302, 0.720), (0.007, 0.004), "tongue", segs=5, r_tip=0.002)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((0.040 * side, -0.186, 0.782), (0.038 * side, -0.196, 0.750), (0.010, 0.008), "horn", segs=6, r_tip=0.003)

    bones = [
        ("Root", None, (0.0, 0.0, 0.11), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.0, 0.34), (0.0, -0.02, 0.76)),
        ("Head", "Body", (0.0, -0.02, 0.76), (0.0, -0.095, 1.03)),
        ("Tail", "Root", (0.21, 0.05, 0.114), (0.26, 0.02, 0.54)),
        ("Arm.L", "Body", (0.08, 0.0, 0.58), (0.18, 0.0, 0.62)),
        ("Arm.R", "Body", (-0.08, 0.0, 0.58), (-0.18, 0.0, 0.62)),
        ("Leg.L", "Root", (0.12, 0.0, 0.11), (0.20, -0.04, 0.08)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.11), (-0.20, -0.04, 0.08)),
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
            "body": lambda co: {"Root": 1.0 - core.smooth(0.32, 0.52, co.z), "Body": core.smooth(0.32, 0.52, co.z)},
            "tail": lambda co: {"Root": 1.0 - core.smooth(0.13, 0.24, co.z), "Tail": core.smooth(0.13, 0.24, co.z)},
        },
    )


def build_arbokjoe(spec: dict):
    head_c = (0.0, -0.125, 0.875)
    head_r = (0.160, 0.152, 0.142)
    col, mat_pal, body, pal = _setup(
        spec,
        {
            "main_hi": "#9b6bc0",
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
            v_hint = v_dir_fn(p, tan, i, m)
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
                p_name = pal_fn(k, i, m - 1, p_mid) if callable(pal_fn) else pal_fn
                body.face((a[i], a[j], b[j], b[i]), p_name)
        if cap_start:
            body.face(vr[0][::-1], cap_start)
        if cap_end:
            body.face(vr[-1], cap_end)
        return pts

    # --- 1. Thick, solidly-overlapping rising purple serpentine coils + banded rings & ventral scutes ---
    segs = 20
    ventral_set = core.ring_front_set(segs, 3)

    with mat_slot(body, "matte"):
        body_ctrl = [
            V((0.32, 0.04, 0.140)),
            V((0.28, -0.20, 0.136)),
            V((0.00, -0.32, 0.136)),
            V((-0.29, -0.20, 0.138)),
            V((-0.33, 0.06, 0.156)),
            V((-0.14, 0.28, 0.208)),
            V((0.18, 0.24, 0.254)),
            V((0.20, -0.02, 0.284)),
            V((0.00, -0.08, 0.320)),
            V((0.00, 0.04, 0.365)),
            V((0.00, 0.10, 0.430)),
            V((0.00, 0.11, 0.510)),
            V((0.00, 0.09, 0.600)),
            V((0.00, 0.05, 0.695)),
            V((0.00, -0.02, 0.790)),
            V((0.00, -0.095, 0.865)),
        ]
        body_rads = [
            (0.096, 0.090),
            (0.136, 0.126),
            (0.148, 0.136),
            (0.150, 0.138),
            (0.148, 0.136),
            (0.144, 0.132),
            (0.138, 0.128),
            (0.132, 0.122),
            (0.128, 0.118),
            (0.126, 0.116),
            (0.126, 0.116),
            (0.126, 0.116),
            (0.124, 0.114),
            (0.120, 0.110),
            (0.116, 0.106),
            (0.112, 0.104),
        ]

        def _ventral_dir(p, tan, _i, _m):
            w = core.smooth(0.28, 0.40, p.z)
            d_coil = V((0.0, -0.15, -1.0)).normalized()
            d_chest = V((0.0, -max(0.25, tan.z), tan.y)).normalized()
            return (d_coil * (1.0 - w) + d_chest * w).normalized()

        def _arbok_coil_pal(k, i, total_k, p_mid):
            # Lavender-cream ventral belly plates along underside of coils and upper central chest
            if i in ventral_set and (p_mid.z < 0.25 or (0.50 <= p_mid.z < 0.76)):
                return "belly"
            # Crisp dark royal-purple/black banded rings along coils (2 rings wide every 8 segments)
            if p_mid.z < 0.34 and (k % 8 in (3, 4)):
                return "dark"
            return "main"

        _serpent_loft(
            body_ctrl,
            body_rads,
            _ventral_dir,
            segs=segs,
            samples=5,
            pal_fn=_arbok_coil_pal,
            tag_fn=lambda _p, _i, _m: "body",
            cap_start="main",
            cap_end="main",
            flatten_bottom=0.12,
        )

        # Smooth tapering S-curved cobra tail sweeping cleanly to a crisp pointed tip with banded rings
        body.tag = "tail"
        tail_ctrl = [
            V((0.28, 0.02, 0.140)),
            V((0.38, 0.09, 0.145)),
            V((0.46, 0.17, 0.205)),
            V((0.47, 0.20, 0.310)),
            V((0.43, 0.18, 0.420)),
            V((0.38, 0.15, 0.515)),
        ]
        tail_rads = [
            (0.092, 0.086),
            (0.078, 0.074),
            (0.060, 0.056),
            (0.042, 0.040),
            (0.022, 0.020),
            (0.005, 0.005),
        ]

        def _tail_pal(k, i, _total_k, p_mid):
            if p_mid.z > 0.18 and (k % 5 in (2, 3)):
                return "dark"
            return "main"

        _serpent_loft(
            tail_ctrl,
            tail_rads,
            lambda _p, _tan, _i, _m: V((0.0, -1.0, 0.0)),
            segs=14,
            samples=4,
            pal_fn=_tail_pal,
            cap_start="main",
            cap_end="dark",
        )

        # --- 2. Wider, fiercer gracefully flared & spoon-cupped royal-violet cobra hood ---
        body.tag = "body"
        # Profile: (z_c, y_c, half_w, thick_front, thick_back, cup_fwd)
        hood_profile = [
            (0.31, 0.055, 0.142, 0.098, 0.104, 0.000),
            (0.37, 0.072, 0.245, 0.092, 0.100, 0.018),
            (0.44, 0.078, 0.385, 0.084, 0.094, 0.046),
            (0.52, 0.070, 0.520, 0.076, 0.088, 0.078),
            (0.61, 0.060, 0.618, 0.070, 0.082, 0.108),
            (0.70, 0.050, 0.654, 0.066, 0.078, 0.124),
            (0.79, 0.042, 0.625, 0.062, 0.074, 0.118),
            (0.88, 0.034, 0.535, 0.058, 0.070, 0.096),
            (0.96, 0.020, 0.415, 0.054, 0.064, 0.068),
            (1.03, 0.000, 0.285, 0.048, 0.058, 0.042),
            (1.09, -0.024, 0.165, 0.042, 0.050, 0.020),
            (1.135, -0.046, 0.076, 0.032, 0.038, 0.006),
            (1.158, -0.056, 0.028, 0.022, 0.026, 0.002),
        ]

        n_hood = 24

        def _hood_ring(z_c: float, y_c: float, hw: float, tf: float, tb: float, cup: float):
            pts_r = []
            for i in range(n_hood):
                th = -math.pi / 2 + 2.0 * math.pi * i / n_hood
                cx = math.cos(th)
                sy = math.sin(th)
                x = hw * cx * (1.0 + 0.05 * abs(cx))
                edge_t = abs(cx) ** 1.6
                if sy < 0:
                    y = y_c + tf * sy * (1.0 - 0.32 * edge_t) - cup * edge_t
                else:
                    spine_bulge = 0.038 * ((1.0 - abs(cx)) ** 2.0)
                    y = y_c + (tb + spine_bulge) * sy - cup * 0.52 * edge_t
                z_arch = z_c + 0.016 * edge_t
                pts_r.append(V((x, y, z_arch)))
            return pts_r

        hood_rings = [_hood_ring(*row) for row in hood_profile]

        def _hood_pal(k, i):
            # Subtle lavender-cream chest accent on central lower hood front
            if k in (0, 1) and i in (0, 1, n_hood - 1):
                return "belly"
            # Deep royal-purple rim along lateral hood margin
            if i in (4, 5, 6, 7, 16, 17, 18, 19):
                return "hood_rim"
            # Subtle lighter violet inner dish highlight
            if i in (2, 3, 20, 21) and 3 <= k <= 8:
                return "main_hi"
            return "main"

        vr_hood = body.loft(hood_rings, _hood_pal, closed=True, cap_start="main")
        body.fan(vr_hood[-1], V((0.0, -0.060, 1.170)), "hood_rim")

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
            cx = max(-0.96, min(0.96, x / max(1e-4, hw)))
            sy = -math.sqrt(max(0.0, 1.0 - cx * cx))
            edge_t = abs(cx) ** 1.6
            y = y_c + tf * sy * (1.0 - 0.32 * edge_t) - cup * edge_t - proud
            z_out = z + 0.016 * edge_t
            return V((x, y, z_out))

        def _hood_flush_lens(front_pts: list[Vector], ctr_pt: Vector, pal_front: str, pal_side: str, depth: float = 0.014):
            """Closed contoured lens embedded cleanly onto the front (-Y) hood surface with positive volume."""
            n = len(front_pts)
            out_n = V((0.0, -1.0, 0.0))
            avg_cross = V((0.0, 0.0, 0.0))
            for i in range(n):
                avg_cross += (front_pts[i] - ctr_pt).cross(front_pts[(i + 1) % n] - ctr_pt)
            pts_f = front_pts[::-1] if avg_cross.dot(out_n) < 0 else list(front_pts)
            pts_b = [_hood_front_pt(p.x, p.z, proud=-depth) for p in pts_f]
            ctr_b = _hood_front_pt(ctr_pt.x, ctr_pt.z, proud=-depth * 1.15)
            vr_f = [body.vert(p) for p in pts_f]
            vr_b = [body.vert(p) for p in pts_b]
            vc_f = body.vert(ctr_pt)
            vc_b = body.vert(ctr_b)
            for i in range(n):
                j = (i + 1) % n
                body.face((vr_f[i], vr_f[j], vc_f), pal_front)
                body.face((vr_b[j], vr_b[i], vr_f[i], vr_f[j]), pal_side)
                body.face((vr_b[j], vr_b[i], vc_b), pal_side)

        def _hood_flush_ribbon(ctrl_xz: list[tuple[float, float]], widths: list[float], pal_k: str, proud: float = 0.0035, depth: float = 0.014):
            """Closed flush contoured ribbon hugging the front hood surface (zero sausage protrusion)."""
            pts_2d = core.catmull([V((x, z, 0.0)) for x, z in ctrl_xz], samples=3)
            ws = core.catmull([V((w, 0.0, 0.0)) for w in widths], samples=3)
            m = len(pts_2d)
            rings = []
            for i, (p2, wv) in enumerate(zip(pts_2d, ws)):
                tan2 = pts_2d[min(i + 1, m - 1)] - pts_2d[max(i - 1, 0)]
                if tan2.length < 1e-6:
                    tan2 = V((1.0, 0.0, 0.0))
                tan2.normalize()
                n2 = V((-tan2.y, tan2.x, 0.0))
                hw = max(0.003, wv.x * 0.5)
                p_top_f = _hood_front_pt(p2.x + n2.x * hw, p2.y + n2.y * hw, proud=proud)
                p_bot_f = _hood_front_pt(p2.x - n2.x * hw, p2.y - n2.y * hw, proud=proud)
                p_bot_b = _hood_front_pt(p2.x - n2.x * hw, p2.y - n2.y * hw, proud=-depth)
                p_top_b = _hood_front_pt(p2.x + n2.x * hw, p2.y + n2.y * hw, proud=-depth)
                rings.append([p_top_f, p_bot_f, p_bot_b, p_top_b])
            body.loft(rings, pal_k, closed=True, cap_start=pal_k, cap_end=pal_k)

        # --- 3. STRICTLY L/R-Symmetric Iconic Cobra Hood Eye-Pattern Markings (100% flush on front hood) ---
        for side in (1, -1):
            cx_e, cz_e = 0.275 * side, 0.672
            tilt = math.radians(20.0 * side)
            ct, st = math.cos(tilt), math.sin(tilt)

            def _almond_pts(cx: float, cz: float, rx_e: float, rz_e: float, proud_r: float, n_pts: int = 16, pupil_slit: bool = False):
                ring = []
                for i in range(n_pts):
                    a = 2.0 * math.pi * i / n_pts
                    ca, sa = math.cos(a), math.sin(a)
                    lx = rx_e * ca
                    if pupil_slit:
                        # Fierce tapered cobra crescent/slit pupil
                        lz = rz_e * sa * (1.0 - 0.55 * abs(ca)) + 0.012 * (ca * ca)
                    else:
                        lz = rz_e * sa * (1.0 - 0.18 * abs(ca))
                    wx = cx + lx * ct - lz * st
                    wz = cz + lx * st + lz * ct
                    ring.append(_hood_front_pt(wx, wz, proud=proud_r))
                return ring

            # Black outer eye outline -> Crimson iris -> Fierce golden slanted cobra pupil
            _hood_flush_lens(_almond_pts(cx_e, cz_e, 0.152, 0.104, 0.0025, 16), _hood_front_pt(cx_e, cz_e, 0.0040), "eye_blk", "eye_blk", depth=0.015)
            _hood_flush_lens(_almond_pts(cx_e, cz_e, 0.120, 0.078, 0.0045, 16), _hood_front_pt(cx_e, cz_e, 0.0060), "eye_red", "eye_blk", depth=0.012)
            px_g, pz_g = cx_e - 0.018 * side, cz_e + 0.008
            _hood_flush_lens(_almond_pts(px_g, pz_g, 0.072, 0.036, 0.0065, 12, pupil_slit=True), _hood_front_pt(px_g, pz_g, 0.0080), "eye_gold", "eye_red", depth=0.010)

            # Fierce slanted jet-black cobra brow arch flush above eye-spot
            _hood_flush_ribbon(
                [(0.105 * side, 0.752), (0.245 * side, 0.818), (0.395 * side, 0.796), (0.495 * side, 0.736)],
                [0.018, 0.030, 0.028, 0.014],
                "eye_blk",
                proud=0.0038,
                depth=0.014,
            )
            # Crisp symmetric crimson cheek accent below outer eye-spot
            _hood_flush_ribbon(
                [(0.238 * side, 0.540), (0.335 * side, 0.558), (0.418 * side, 0.580)],
                [0.014, 0.022, 0.012],
                "eye_red",
                proud=0.0038,
                depth=0.014,
            )

        # Iconic jagged symmetric black cobra smile-chevron across lower front hood
        _hood_flush_ribbon(
            [
                (-0.365, 0.576),
                (-0.205, 0.504),
                (-0.085, 0.526),
                (0.000, 0.490),
                (0.085, 0.526),
                (0.205, 0.504),
                (0.365, 0.576),
            ],
            [0.014, 0.026, 0.024, 0.028, 0.024, 0.026, 0.014],
            "eye_blk",
            proud=0.0038,
            depth=0.014,
        )
        # Crisp lower chest dark collar stripe below the grin chevron (matching Gen-1 Arbok)
        _hood_flush_ribbon(
            [(-0.210, 0.402), (-0.095, 0.376), (0.000, 0.370), (0.095, 0.376), (0.210, 0.402)],
            [0.012, 0.020, 0.022, 0.020, 0.012],
            "eye_blk",
            proud=0.0035,
            depth=0.014,
        )

    # --- 4. Fierce Sleek Cobra Head Framing Joe's Face + Twin Ivory Fangs & Forked Tongue ---
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Sleek, fierce cobra brow ridge hugging Joe's upper cranium (matching ekansjoe craft)
            brow_pts = [
                V((0.028 * side, head_c[1] - 0.126, head_c[2] + 0.078)),
                V((0.094 * side, head_c[1] - 0.100, head_c[2] + 0.094)),
                V((0.140 * side, head_c[1] - 0.030, head_c[2] + 0.074)),
                V((0.116 * side, head_c[1] + 0.012, head_c[2] + 0.094)),
                V((0.062 * side, head_c[1] - 0.040, head_c[2] + 0.110)),
                V((0.022 * side, head_c[1] - 0.092, head_c[2] + 0.098)),
            ]
            body.bevel_plate(brow_pts, V((-0.010 * side, 0.046, -0.022)), "main_hi", "main", "hood_rim", bevel=0.18)
        # Sleek contoured royal-purple lower cobra jaw & throat cleanly below Joe's chin (chin ~0.768 -> jaw <= 0.745)
        jaw_pts = [
            V((-0.102, head_c[1] - 0.032, head_c[2] - 0.128)),
            V((-0.052, head_c[1] - 0.086, head_c[2] - 0.146)),
            V((0.000, head_c[1] - 0.102, head_c[2] - 0.152)),
            V((0.052, head_c[1] - 0.086, head_c[2] - 0.146)),
            V((0.102, head_c[1] - 0.032, head_c[2] - 0.128)),
            V((0.082, head_c[1] - 0.064, head_c[2] - 0.114)),
            V((0.000, head_c[1] - 0.108, head_c[2] - 0.126)),
            V((-0.082, head_c[1] - 0.064, head_c[2] - 0.114)),
        ]
        body.bevel_plate(jaw_pts, V((0.0, 0.130, -0.008)), "main", "hood_rim", "hood_rim", bevel=0.22)
        body.cone((0.0, -0.015, head_c[2] - 0.130), (0.0, head_c[1] - 0.088, head_c[2] - 0.146), (0.108, 0.040), "hood_rim", segs=12, r_tip=0.056)

    with mat_slot(body, "gloss"):
        for side in (1, -1):
            # Twin crisp curved ivory cobra fangs cleanly below Joe's chin
            catmull_tube(
                body,
                [
                    V((0.054 * side, head_c[1] - 0.072, head_c[2] - 0.122)),
                    V((0.052 * side, head_c[1] - 0.088, head_c[2] - 0.154)),
                    V((0.046 * side, head_c[1] - 0.078, head_c[2] - 0.192)),
                ],
                [(0.016, 0.014), (0.011, 0.010), (0.002, 0.002)],
                segs=6,
                samples=1,
                pal_fn="fang",
                cap_start="fang",
                cap_end="fang",
                up_hint=V((0.0, -1.0, 0.0)),
            )
            # Forked crimson tongue tips cleanly below jaw
            body.cone((0.007 * side, head_c[1] - 0.148, head_c[2] - 0.174), (0.030 * side, head_c[1] - 0.206, head_c[2] - 0.198), (0.009, 0.005), "tongue", segs=5, r_tip=0.002)
        body.cone((0.0, head_c[1] - 0.082, head_c[2] - 0.144), (0.0, head_c[1] - 0.162, head_c[2] - 0.178), (0.016, 0.008), "tongue", segs=6, r_tip=0.008)

    bones = [
        ("Root", None, (0.0, 0.04, 0.08), (0.0, 0.12, 0.24)),
        ("Body", "Root", (0.0, 0.11, 0.36), (0.0, -0.02, 0.72)),
        ("Head", "Body", (0.0, -0.02, 0.72), (0.0, -0.12, 1.00)),
        ("Tail", "Root", (0.28, 0.02, 0.140), (0.39, 0.16, 0.48)),
        ("Arm.L", "Body", (0.20, 0.02, 0.72), (0.54, 0.0, 0.80)),
        ("Arm.R", "Body", (-0.20, 0.02, 0.72), (-0.54, 0.0, 0.80)),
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
            "tail": lambda co: {"Root": 1.0 - core.smooth(0.14, 0.25, co.z), "Tail": core.smooth(0.14, 0.25, co.z)},
        },
    )


def build_sandshrewjoe(spec: dict):
    """Custom builder for Sandshrew (#027): plump desert armadillo with crisp beveled brick-segmented golden-ochre carapace plates, L/R-symmetric cream belly, deep-seated cupped triangular ears, and sharp white digging claws."""
    head_c = (0.0, -0.105, 0.550)
    head_r = (0.194, 0.184, 0.168)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "brick": "#e8c356",
            "brick_alt": "#d8ad3e",
            "seam": "#8b6218",
            "ear_in": "#3b2310",
            "snow": "#fbf4e2",
            "horn_dk": "#d8cfba",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=18,
        sculpt_rings=10,
    )
    pal["main"] = "#e4be54"
    pal["hi"] = "#fbf4e2"
    pal["horn"] = "#f8f4e8"
    core.set_palette(pal)
    V = Vector
    body.tag = "body"

    # Plump crouched armadillo torso with 12-ring jewel-faceted strictly L/R-symmetric cream belly
    zs = [0.092, 0.128, 0.172, 0.222, 0.278, 0.334, 0.390, 0.444, 0.492, 0.532]
    sec = core.Sec(
        [
            (0.092, 0.026, 0.220, 0.194, 0.212),
            (0.155, 0.012, 0.298, 0.264, 0.288),
            (0.235, -0.002, 0.318, 0.284, 0.308),
            (0.320, -0.020, 0.296, 0.266, 0.286),
            (0.405, -0.042, 0.248, 0.224, 0.240),
            (0.480, -0.062, 0.196, 0.180, 0.192),
            (0.532, -0.078, 0.162, 0.150, 0.160),
        ],
        pf=1.01,
        pb=1.12,
    )

    belly_hw_keys = [(0.098, 0.94), (0.235, 1.08), (0.365, 0.94), (0.480, 0.66), (0.532, 0.40)]
    n_tor = 36
    n_front = 16
    n_back = n_tor - n_front
    belly_rings = []
    for z in zs:
        hw = _interp(belly_hw_keys, z)
        ring = []
        for i in range(n_tor):
            if i <= n_front:
                phi = -hw + (2.0 * hw) * (i / n_front)
            else:
                t_b = (i - n_front) / n_back
                phi = hw + (2.0 * math.pi - 2.0 * hw) * t_b
            ring.append(sec.pt(-math.pi / 2.0 + phi, z))
        belly_rings.append(ring)

    with mat_slot(body, "matte"):
        vr_tor = body.loft(
            belly_rings,
            lambda _k, i: "snow" if i < n_front else "brick_alt",
            closed=True,
        )
        body.fan(vr_tor[0], V((0.0, 0.024, 0.076)), "snow", closed=True, flip=True)
        body.fan(vr_tor[-1], V((0.0, -0.082, 0.560)), "brick", closed=True, flip=False)

        # Crisp deeply beveled curved brick tile conforming smoothly to any parametric surface
        def _curved_brick(surf_fn, u0, u1, v0, v1, b_pal, sink=0.015, lift=0.010, margin=0.022):
            du = (u1 - u0) * margin
            dv = (v1 - v0) * margin
            ua, ub = u0 + du, u1 - du
            va, vb = v0 + dv, v1 - dv
            um = 0.5 * (ua + ub)
            vm = 0.5 * (va + vb)
            b_uv = [(ua, va), (um, va), (ub, va), (ub, vm), (ub, vb), (um, vb), (ua, vb), (ua, vm)]
            base_v = []
            rim_v = []
            for u, v in b_uv:
                p, n_out = surf_fn(u, v)
                base_v.append(body.vert(p - n_out * sink))
                ui = u + (um - u) * 0.16
                vi = v + (vm - v) * 0.16
                pi, ni = surf_fn(ui, vi)
                rim_v.append(body.vert(pi + ni * lift))
            pc, nc = surf_fn(um, vm)
            ctr_v = body.vert(pc + nc * (lift + 0.0022))
            p0, _ = surf_fn(ua, va)
            p1, _ = surf_fn(ub, va)
            p2, _ = surf_fn(ub, vb)
            flip_w = (p1 - p0).cross(p2 - p0).dot(nc) < 0.0
            for i in range(8):
                j = (i + 1) % 8
                if flip_w:
                    body.face((rim_v[j], rim_v[i], ctr_v), b_pal)
                    body.face((base_v[j], base_v[i], rim_v[i], rim_v[j]), "seam")
                else:
                    body.face((rim_v[i], rim_v[j], ctr_v), b_pal)
                    body.face((base_v[i], base_v[j], rim_v[j], rim_v[i]), "seam")
            if flip_w:
                body.face(base_v, "seam")
            else:
                body.face(base_v[::-1], "seam")

        def _tor_surf(phi_b: float, z: float) -> tuple[Vector, Vector]:
            th = math.pi / 2.0 + phi_b
            p = sec.pt(th, z)
            cy = _interp([(0.098, 0.028), (0.235, -0.002), (0.405, -0.042), (0.532, -0.078)], z)
            n = V((p.x, p.y - cy, 0.0))
            if n.length < 1e-5:
                n = V((0.0, 1.0, 0.0))
            n.normalize()
            nz = 0.28 if z > 0.36 else (-0.18 if z < 0.18 else 0.06)
            return p, V((n.x, n.y, nz)).normalized()

        # Crisp L/R symmetric staggered brick masonry across torso back, flanks & shoulders
        torso_rows = (
            (0.118, 0.186, 114.0, 5, False),
            (0.186, 0.256, 112.0, 5, True),
            (0.256, 0.326, 114.0, 5, False),
            (0.326, 0.396, 118.0, 5, True),
            (0.396, 0.464, 122.0, 4, False),
            (0.464, 0.518, 124.0, 4, True),
        )
        for r_idx, (z0, z1, max_deg, n_half, stag) in enumerate(torso_rows):
            d_deg = max_deg / n_half
            for side in (1, -1):
                for bi in range(n_half):
                    if stag:
                        a0 = 0.0 if bi == 0 else (bi - 0.5) * d_deg
                        a1 = (bi + 0.5) * d_deg
                    else:
                        a0 = bi * d_deg
                        a1 = (bi + 1) * d_deg
                    if a1 > max_deg + 1.0:
                        continue
                    b_pal = "brick" if (r_idx + bi) % 2 == 0 else "brick_alt"
                    p0, p1 = math.radians(side * a0), math.radians(side * a1)
                    _curved_brick(_tor_surf, min(p0, p1), max(p0, p1), z0, z1, b_pal, sink=0.015, lift=0.011, margin=0.024)

        # Head: smooth flush cream lower muzzle/chin bridging belly -> chin seamlessly
        body.tag = "head"
        body.sphere((0.0, -0.156, 0.454), 0.112, 0.074, 0.046, "snow", segs=14, rings=7)

        def _head_surf(phi_b: float, elev: float) -> tuple[Vector, Vector]:
            th = math.pi / 2.0 + phi_b
            ce, se = math.cos(elev), math.sin(elev)
            p = V((
                head_c[0] + head_r[0] * ce * math.cos(th),
                head_c[1] + head_r[1] * ce * math.sin(th),
                head_c[2] + head_r[2] * se,
            ))
            n = V((
                ce * math.cos(th) / head_r[0],
                ce * math.sin(th) / head_r[1],
                se / head_r[2],
            )).normalized()
            return p, n

        # Clean staggered brick courses hugging skull curvature smoothly without boxy cheek ledges
        head_rows = (
            (-10.0, 12.0, 122.0, 5, False),   # occiput & cheeks tapering cleanly toward face rim
            (12.0, 34.0, 134.0, 6, True),     # temples & back skull wrapping cleanly around face bezel
            (34.0, 56.0, 180.0, 7, False),    # upper brow & crown ring cleanly above Joe's eyes
            (56.0, 76.0, 180.0, 4, True),     # upper crown dome ring
        )
        for r_idx, (el0_d, el1_d, max_deg, n_half, stag) in enumerate(head_rows):
            d_deg = max_deg / n_half
            el0, el1 = math.radians(el0_d), math.radians(el1_d)
            # Taper lift gently on lowest cheek bricks near face bezel so no boxy earmuff shelf appears
            row_lift = 0.0055 if el0_d < 0.0 else 0.0075
            for side in (1, -1):
                for bi in range(n_half):
                    if stag:
                        a0 = 0.0 if bi == 0 else (bi - 0.5) * d_deg
                        a1 = (bi + 0.5) * d_deg
                    else:
                        a0 = bi * d_deg
                        a1 = (bi + 1) * d_deg
                    if a1 > max_deg + 1.0:
                        continue
                    b_pal = "brick_alt" if (r_idx + bi) % 2 == 0 else "brick"
                    p0, p1 = math.radians(side * a0), math.radians(side * a1)
                    _curved_brick(_head_surf, min(p0, p1), max(p0, p1), el0, el1, b_pal, sink=0.015, lift=row_lift, margin=0.018)

        # Clean faceted crown keystone dome closing top pole seamlessly
        body.sphere((head_c[0], head_c[1], head_c[2] + head_r[2] * 0.945), 0.062, 0.058, 0.020, "brick", segs=12, rings=5)

        # Plump cupped dark-lined triangular Sandshrew ears deeply seated inside skull temples
        for side in (1, -1):
            body.sphere((0.120 * side, -0.062, 0.578), 0.052, 0.048, 0.046, "brick", segs=10, rings=5)
            leaf_tube(
                body,
                [
                    V((0.118 * side, -0.062, 0.574)),
                    V((0.180 * side, -0.052, 0.632)),
                    V((0.230 * side, -0.042, 0.680)),
                ],
                [0.082, 0.072, 0.020],
                [0.050, 0.040, 0.018],
                "brick",
                "ear_in",
                trough=0.015,
                hint=(0.14 * side, -0.92, 0.30),
                segs=12,
                samples=3,
            )

        # Solidly shoulder-seated muscular digging arms + 3 sharp gleaming white digging claws
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = "body"
            body.sphere((0.194 * side, -0.028, 0.388), 0.098, 0.094, 0.090, "brick", segs=12, rings=6)
            body.tag = tag
            sh = V((0.184 * side, -0.026, 0.388))
            el = V((0.288 * side, -0.105, 0.340))
            wr = V((0.214 * side, -0.252, 0.292))
            body.sphere((0.194 * side, -0.028, 0.386), 0.088, 0.086, 0.082, "brick", segs=12, rings=6)
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.086, 0.080), (0.078, 0.072), (0.062, 0.058)],
                segs=12,
                samples=3,
                pal_fn=lambda k, _i: "brick" if (k % 2 == 0) else "brick_alt",
                cap_start="brick",
                cap_end="brick",
            )
            arched_paw(
                body,
                wr.x,
                wr.y - 0.024,
                wr.z - 0.024,
                0.104,
                0.116,
                0.052,
                "brick",
                pal_claw="horn",
                claw_count=3,
                claw_len=0.074,
                claw_r=0.018,
                toe_pal="brick_alt",
            )

        # Plump rounded hip sockets + sturdy legs + grounded 3-clawed digging feet
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = "body"
            body.sphere((0.168 * side, 0.012, 0.205), 0.108, 0.106, 0.098, "brick_alt", segs=12, rings=6)
            body.tag = tag
            body.sphere((0.175 * side, -0.004, 0.190), 0.104, 0.100, 0.094, "brick", segs=12, rings=6)
            biped_leg(body, side, tag, 0.168, 0.190, 0.094, 0.066, "brick_alt", "brick", pal_claw="horn", claw_count=3, foot_size=(0.128, 0.184, 0.058))

        # Thick sturdy tapered sandy tail with flush wrap-around brick armor scales
        body.tag = "tail"
        t_ctrl = [V((0.0, 0.135, 0.180)), V((0.0, 0.405, 0.162)), V((0.0, 0.595, 0.256)), V((0.0, 0.690, 0.390))]
        t_rads = [(0.140, 0.128), (0.108, 0.100), (0.072, 0.068), (0.024, 0.024)]
        t_pts, _ = catmull_tube(
            body,
            t_ctrl,
            t_rads,
            segs=14,
            samples=3,
            pal_fn=lambda k, _i: "brick" if (k % 2 == 0) else "brick_alt",
            cap_start="brick_alt",
            cap_end="brick_alt",
        )
        t_rv = core.catmull([V((r[0], r[1], 0.0)) for r in t_rads], samples=3)

        def _tail_surf(u_ang: float, s_pos: float) -> tuple[Vector, Vector]:
            idx = max(0, min(len(t_pts) - 2, int(s_pos)))
            frac = s_pos - idx
            p = t_pts[idx].lerp(t_pts[idx + 1], frac)
            rx = t_rv[idx].x * (1.0 - frac) + t_rv[idx + 1].x * frac
            ry = t_rv[idx].y * (1.0 - frac) + t_rv[idx + 1].y * frac
            tan = (t_pts[min(idx + 1, len(t_pts) - 1)] - t_pts[max(idx - 1, 0)]).normalized()
            side_v = tan.cross(V((0.0, 0.0, 1.0)))
            if side_v.length < 1e-4:
                side_v = V((1.0, 0.0, 0.0))
            side_v.normalize()
            up_v = side_v.cross(tan).normalized()
            dir_v = (side_v * math.sin(u_ang) + up_v * math.cos(u_ang)).normalized()
            return p + side_v * (rx * math.sin(u_ang)) + up_v * (ry * math.cos(u_ang)), dir_v

        for ti, s0 in enumerate((0.9, 2.3, 3.7, 5.1, 6.5, 7.8)):
            s1 = s0 + 1.35
            if s1 >= len(t_pts) - 0.5:
                continue
            for side_b in (1, -1):
                if ti % 2 == 0:
                    a0, a1 = math.radians(side_b * 3.0), math.radians(side_b * 96.0)
                else:
                    a0, a1 = math.radians(side_b * 24.0), math.radians(side_b * 108.0)
                _curved_brick(
                    _tail_surf,
                    min(a0, a1),
                    max(a0, a1),
                    s0,
                    s1,
                    "brick" if (ti % 2 == 0) else "brick_alt",
                    sink=0.014,
                    lift=0.011,
                    margin=0.036,
                )

    bones = [
        ("Root", None, (0.0, 0.04, 0.12), (0.0, 0.02, 0.24)),
        ("Body", "Root", (0.0, 0.02, 0.24), (0.0, -0.05, 0.48)),
        ("Head", "Body", (0.0, -0.05, 0.48), (0.0, -0.105, 0.72)),
        ("Tail", "Body", (0.0, 0.135, 0.180), (0.0, 0.690, 0.390)),
        ("Arm.L", "Body", (0.194, -0.028, 0.388), (0.214, -0.252, 0.292)),
        ("Arm.R", "Body", (-0.194, -0.028, 0.388), (-0.214, -0.252, 0.292)),
        ("Leg.L", "Root", (0.168, 0.0, 0.190), (0.168, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.168, 0.0, 0.190), (-0.168, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_sandslashjoe(spec: dict):
    """Custom builder for Sandslash (#028): fierce hunched pangolin brawler with lush overlapping curved russet dorsal quills, athletic cream-yellow torso & giant curved ivory digging claws."""
    head_c = (0.0, -0.180, 0.695)
    head_r = (0.172, 0.168, 0.152)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "main_dk": "#c49626",
            "quill_hi": "#b56428",
            "quill_mid": "#8c461a",
            "quill_dk": "#58280b",
            "horn_dk": "#d8ceb0",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=18,
        sculpt_rings=10,
    )
    pal["main"] = "#ebd04e"
    pal["hi"] = "#f6edd0"
    core.set_palette(pal)
    V = Vector

    def _armor_quill(base, mid, tip, w_base, w_mid, thick, pal_top, pal_mid, pal_bot):
        """Lush curved overlapping pangolin quill-plate with smooth quadratic arch & crisp faceted bevels."""
        b, m, t = V(base), V(mid), V(tip)
        ctrl = m * 2.0 - (b + t) * 0.5
        ts = (0.0, 0.18, 0.38, 0.60, 0.82, 1.0)
        pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in ts]
        widths = [w_base, w_base * 0.52 + w_mid * 0.54, w_mid, w_mid * 0.80, w_mid * 0.44, 0.014]
        thicks = [thick, thick * 0.96, thick * 0.86, thick * 0.66, thick * 0.38, 0.012]
        rings = []
        up_hint = V((0.0, -0.25, 1.0)).normalized()
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, 5)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, up_hint)
            hw, ht = widths[i] * 0.5, thicks[i] * 0.5
            rings.append([
                p + u * hw - v * (ht * 0.12),
                p + u * (hw * 0.52) + v * (ht * 0.56),
                p + v * (ht * 1.12),
                p - u * (hw * 0.52) + v * (ht * 0.56),
                p - u * hw - v * (ht * 0.12),
                p - u * (hw * 0.48) - v * (ht * 0.72),
                p - v * (ht * 0.92),
                p + u * (hw * 0.48) - v * (ht * 0.72),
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

    def _scythe_claw(wr: Vector, side: int, c_off: float, tilt_z: float, spread_x: float):
        """Massive elongated curved gleaming ivory digging blade cleanly seated on wrist."""
        b = wr + V((c_off, 0.022, 0.010))
        p1 = wr + V((c_off * 0.98 + spread_x * side * 0.015, -0.115, 0.022 + tilt_z * 0.2))
        p2 = wr + V((c_off * 0.88 - 0.018 * side + spread_x * side * 0.01, -0.235, -0.004 + tilt_z * 0.5))
        p3 = wr + V((c_off * 0.74 - 0.056 * side, -0.340, -0.052 + tilt_z * 0.8))
        tip = wr + V((c_off * 0.58 - 0.095 * side, -0.415, -0.115 + tilt_z))
        pts = [b, p1, p2, p3, tip]
        ws = [0.062, 0.074, 0.060, 0.034, 0.008]
        ths = [0.096, 0.110, 0.084, 0.046, 0.010]
        rings = []
        up_h = V((0.0, 0.0, 1.0))
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, 4)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, up_h)
            hw, ht = ws[i] * 0.5, ths[i] * 0.5
            rings.append([
                p + u * hw,
                p + u * (hw * 0.45) + v * (ht * 0.68),
                p + v * ht,
                p - u * (hw * 0.45) + v * (ht * 0.68),
                p - u * hw,
                p - v * (ht * 0.88),
            ])

        vr = body.loft(rings, lambda k, idx: "horn" if idx in (1, 2, 3) else ("horn_dk" if k == 0 else "hi"), closed=True, cap_start="horn_dk")
        tan_end = (tip - p3).normalized()
        body.fan(vr[-1], tip + tan_end * 0.014, "horn")

    # Hunched athletic golden-yellow pangolin torso with sleek L/R symmetric cream belly
    body.tag = "body"
    zs = [0.20, 0.27, 0.35, 0.43, 0.51, 0.59, 0.67]
    sec = core.Sec(
        [
            (0.20, 0.055, 0.188, 0.164, 0.182),
            (0.32, 0.020, 0.226, 0.194, 0.218),
            (0.46, -0.038, 0.214, 0.182, 0.206),
            (0.58, -0.092, 0.182, 0.156, 0.174),
            (0.67, -0.140, 0.142, 0.128, 0.138),
        ],
        pf=0.90,
        pb=1.08,
    )
    n = 28
    with mat_slot(body, "matte"):
        _sec_torso(body, sec, n, zs, _belly_fn(zs, n, [(0.20, 0.52), (0.40, 0.60), (0.58, 0.50), (0.67, 0.34)], "hi", "main"), cap_start="hi", cap_end="main")

    # Head: smooth chin bridge, fierce sculpted pangolin brow plates, flared pointed ears & cascading russet crown quills
    with mat_slot(body, "matte"):
        body.tag = "head"
        body.sphere((0.0, -0.175, 0.578), 0.112, 0.098, 0.066, "main", segs=12, rings=6)

        for side in (1, -1):
            # Sculpted pangolin brow ridges seated proudly on front skull surface above Joe's eyes
            brow_pts = [
                V((0.012 * side, -0.330, 0.770)),
                V((0.092 * side, -0.305, 0.794)),
                V((0.145 * side, -0.235, 0.768)),
                V((0.105 * side, -0.266, 0.748)),
                V((0.012 * side, -0.312, 0.752)),
            ]
            body.bevel_plate(brow_pts, V((0.0, 0.068, -0.016)), "main", "main", "main_dk", bevel=0.22)

            # Flared pointed golden-yellow pangolin ears angled ~45° outward & upward, deeply seated in temples
            body.sphere((0.116 * side, -0.150, 0.742), 0.048, 0.046, 0.044, "main", segs=8, rings=5)
            leaf_tube(
                body,
                [
                    V((0.112 * side, -0.145, 0.738)),
                    V((0.192 * side, -0.118, 0.820)),
                    V((0.264 * side, -0.088, 0.892)),
                ],
                [0.056, 0.058, 0.012],
                [0.032, 0.028, 0.010],
                "main",
                "quill_dk",
                trough=0.016,
                hint=(0.24 * side, -0.90, 0.30),
                segs=8,
                samples=2,
            )

        # Deeply seated russet crown helmet cap & 5 lush swept-back curving pangolin crown plates
        body.sphere((0.0, -0.095, 0.735), 0.168, 0.162, 0.146, "quill_mid", segs=14, rings=7)
        for b, m, t, wb, wm, th, pt, pm, pb in (
            ((0.0, -0.155, 0.785), (0.0, 0.020, 0.945), (0.0, 0.255, 0.975), 0.220, 0.250, 0.124, "quill_hi", "quill_mid", "quill_dk"),
            ((0.072, -0.132, 0.758), (0.162, 0.038, 0.902), (0.278, 0.238, 0.905), 0.196, 0.222, 0.114, "quill_hi", "quill_mid", "quill_dk"),
            ((-0.072, -0.132, 0.758), (-0.162, 0.038, 0.902), (-0.278, 0.238, 0.905), 0.196, 0.222, 0.114, "quill_hi", "quill_mid", "quill_dk"),
            ((0.118, -0.095, 0.710), (0.222, 0.052, 0.808), (0.322, 0.218, 0.790), 0.176, 0.198, 0.104, "quill_mid", "quill_dk", "quill_dk"),
            ((-0.118, -0.095, 0.710), (-0.222, 0.052, 0.808), (-0.322, 0.218, 0.790), 0.176, 0.198, 0.104, "quill_mid", "quill_dk", "quill_dk"),
        ):
            _armor_quill(b, m, t, wb, wm, th, pt, pm, pb)

        # Solid dorsal russet pangolin mantle + 4 lush shingled overlapping tiers cascading gracefully down hunched back
        body.tag = "body"
        body.limb(
            [
                ((0.0, 0.072, 0.22), 0.188, 0.158),
                ((0.0, 0.045, 0.38), 0.216, 0.178),
                ((0.0, -0.010, 0.54), 0.204, 0.168),
                ((0.0, -0.068, 0.68), 0.168, 0.142),
            ],
            "quill_dk",
            segs=14,
            cap_start="quill_dk",
            cap_end="quill_mid",
            smooth_path=True,
        )
        quill_tiers = (
            # Nape tier bridging crown seamlessly to upper back
            ((0.0, -0.032, 0.645), (0.0, 0.145, 0.790), (0.0, 0.340, 0.800), 0.238, 0.270, 0.128, "quill_hi", "quill_mid", "quill_dk"),
            ((0.082, -0.036, 0.622), (0.192, 0.130, 0.745), (0.310, 0.305, 0.735), 0.212, 0.240, 0.118, "quill_hi", "quill_mid", "quill_dk"),
            ((-0.082, -0.036, 0.622), (-0.192, 0.130, 0.745), (-0.310, 0.305, 0.735), 0.212, 0.240, 0.118, "quill_hi", "quill_mid", "quill_dk"),
            # Upper shoulder tier
            ((0.0, -0.002, 0.542), (0.0, 0.185, 0.665), (0.0, 0.380, 0.660), 0.252, 0.285, 0.132, "quill_hi", "quill_mid", "quill_dk"),
            ((0.088, -0.012, 0.522), (0.208, 0.165, 0.625), (0.335, 0.335, 0.605), 0.224, 0.254, 0.122, "quill_hi", "quill_mid", "quill_dk"),
            ((-0.088, -0.012, 0.522), (-0.208, 0.165, 0.625), (-0.335, 0.335, 0.605), 0.224, 0.254, 0.122, "quill_hi", "quill_mid", "quill_dk"),
            ((0.142, -0.020, 0.475), (0.262, 0.138, 0.548), (0.368, 0.285, 0.515), 0.194, 0.220, 0.108, "quill_mid", "quill_dk", "quill_dk"),
            ((-0.142, -0.020, 0.475), (-0.262, 0.138, 0.548), (-0.368, 0.285, 0.515), 0.194, 0.220, 0.108, "quill_mid", "quill_dk", "quill_dk"),
            # Mid-back tier
            ((0.0, 0.032, 0.422), (0.0, 0.215, 0.520), (0.0, 0.400, 0.505), 0.254, 0.288, 0.132, "quill_mid", "quill_mid", "quill_dk"),
            ((0.092, 0.020, 0.402), (0.218, 0.185, 0.482), (0.342, 0.335, 0.455), 0.224, 0.254, 0.122, "quill_hi", "quill_mid", "quill_dk"),
            ((-0.092, 0.020, 0.402), (-0.218, 0.185, 0.482), (-0.342, 0.335, 0.455), 0.224, 0.254, 0.122, "quill_hi", "quill_mid", "quill_dk"),
            ((0.148, 0.012, 0.355), (0.265, 0.155, 0.415), (0.360, 0.285, 0.382), 0.190, 0.216, 0.108, "quill_mid", "quill_dk", "quill_dk"),
            ((-0.148, 0.012, 0.355), (-0.265, 0.155, 0.415), (-0.360, 0.285, 0.382), 0.190, 0.216, 0.108, "quill_mid", "quill_dk", "quill_dk"),
            # Lower lumbar/hip tier
            ((0.0, 0.058, 0.292), (0.0, 0.230, 0.370), (0.0, 0.390, 0.355), 0.234, 0.264, 0.124, "quill_hi", "quill_mid", "quill_dk"),
            ((0.094, 0.045, 0.278), (0.205, 0.185, 0.340), (0.310, 0.310, 0.320), 0.204, 0.230, 0.112, "quill_mid", "quill_dk", "quill_dk"),
            ((-0.094, 0.045, 0.278), (-0.205, 0.185, 0.340), (-0.310, 0.310, 0.320), 0.204, 0.230, 0.112, "quill_mid", "quill_dk", "quill_dk"),
        )
        for b, m, t, wb, wm, th, pt, pm, pb in quill_tiers:
            _armor_quill(b, m, t, wb, wm, th, pt, pm, pb)

    # Muscular brawler arms + 2 MASSIVE elongated curved ivory digging claws per hand
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.165 * side, -0.068, 0.525), 0.092, 0.088, 0.084, "main", segs=10, rings=6)
        body.tag = tag
        sh = V((0.152 * side, -0.068, 0.525))
        el = V((0.285 * side, -0.140, 0.482))
        wr = V((0.272 * side, -0.308, 0.462))
        with mat_slot(body, "matte"):
            body.sphere((0.172 * side, -0.068, 0.522), 0.082, 0.078, 0.076, "main", segs=10, rings=6)
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.080, 0.076), (0.092, 0.086), (0.078, 0.074)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(wr, 0.076, 0.074, 0.068, "main", segs=10, rings=6)
        with mat_slot(body, "gloss"):
            _scythe_claw(wr, side, 0.036 * side, 0.014, 1.0)
            _scythe_claw(wr, side, -0.034 * side, -0.032, -0.8)

    # Sturdy crouched muscular hind legs + grounded 2-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.140 * side, 0.015, 0.255), 0.110, 0.112, 0.104, "main", segs=10, rings=6)
        body.tag = tag
        hp = V((0.148 * side, 0.012, 0.250))
        kn = V((0.184 * side, -0.082, 0.150))
        ak = V((0.166 * side, -0.008, 0.044))
        with mat_slot(body, "matte"):
            body.sphere(hp, 0.108, 0.112, 0.104, "main", segs=10, rings=6)
            catmull_tube(
                body,
                [hp, kn, ak],
                [(0.102, 0.108), (0.086, 0.092), (0.066, 0.070)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            arched_paw(body, 0.166 * side, -0.055, 0.0, 0.130, 0.194, 0.058, "main", pal_claw=None, claw_count=0)
        with mat_slot(body, "gloss"):
            for fc in (-0.035, 0.035):
                catmull_tube(
                    body,
                    [
                        V((0.166 * side + fc, -0.125, 0.036)),
                        V((0.166 * side + fc * 0.9, -0.228, 0.026)),
                        V((0.166 * side + fc * 0.72, -0.312, 0.008)),
                    ],
                    [(0.026, 0.030), (0.020, 0.024), (0.005, 0.006)],
                    segs=7,
                    samples=2,
                    pal_fn="horn",
                    cap_start="horn",
                    cap_end="horn",
                )

    # Thick muscular tapered armored tail rooted deeply inside rump (Tail parented to Body)
    body.tag = "tail"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [V((0.0, 0.14, 0.24)), V((0.0, 0.34, 0.20)), V((0.0, 0.54, 0.23)), V((0.0, 0.70, 0.31))],
            [(0.122, 0.112), (0.094, 0.088), (0.060, 0.056), (0.018, 0.018)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main_dk",
        )
        _armor_quill((0.0, 0.17, 0.29), (0.0, 0.32, 0.31), (0.0, 0.46, 0.29), 0.148, 0.158, 0.066, "quill_hi", "quill_mid", "quill_dk")
        _armor_quill((0.0, 0.31, 0.25), (0.0, 0.46, 0.29), (0.0, 0.60, 0.30), 0.114, 0.122, 0.052, "quill_hi", "quill_mid", "quill_dk")
        _armor_quill((0.0, 0.46, 0.26), (0.0, 0.60, 0.30), (0.0, 0.71, 0.35), 0.080, 0.086, 0.038, "quill_mid", "quill_dk", "quill_dk")

    bones = [
        ("Root", None, (0.0, 0.03, 0.18), (0.0, 0.00, 0.30)),
        ("Body", "Root", (0.0, 0.00, 0.30), (0.0, -0.09, 0.62)),
        ("Head", "Body", (0.0, -0.09, 0.62), (0.0, -0.180, 0.87)),
        ("Tail", "Body", (0.0, 0.14, 0.24), (0.0, 0.69, 0.31)),
        ("Arm.L", "Body", (0.172, -0.068, 0.525), (0.272, -0.308, 0.462)),
        ("Arm.R", "Body", (-0.172, -0.068, 0.525), (-0.272, -0.308, 0.462)),
        ("Leg.L", "Root", (0.148, 0.012, 0.250), (0.166, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.148, 0.012, 0.250), (-0.166, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def _build_nido_kaiju(spec: dict, is_king: bool):
    """Shared sculpted kaiju builder for Nidoqueen (#031) & Nidoking (#034) with flush contoured chest/belly armor, deep-seated cupped teal ears, ivory horn & dorsal spine tail."""
    head_c = (0.0, -0.09, 0.95 if not is_king else 0.96)
    head_r = (0.224, 0.212, 0.192) if not is_king else (0.232, 0.216, 0.196)
    col, mat_pal, body, pal = _setup(
        spec,
        {
            "main_hi": "#5aa8d4" if not is_king else "#9f5ec0",
            "belly": "#f5e8cc" if not is_king else "#f3e6c8",
            "belly_seam": "#d4c29e" if not is_king else "#cbb998",
            "ear_in": "#25646e" if not is_king else "#27857c",
            "horn_hi": "#fffdf0",
            "horn_dk": "#d4c8a6",
        },
        head_c,
        head_r,
        scale=(0.82, 0.78),
    )
    if is_king:
        # Match v40 nidojoe vibrant royal-violet palette cleanly
        pal["main"] = "#8646a6"
        pal["dark"] = "#582773"
        core.set_palette(pal)

    V = Vector
    body.tag = "body"

    if is_king:
        zs = [0.24, 0.30, 0.36, 0.42, 0.48, 0.54, 0.60, 0.66, 0.72, 0.78, 0.84]
        sec = core.Sec(
            [
                (0.24, 0.04, 0.34, 0.26, 0.28),
                (0.37, 0.01, 0.41, 0.31, 0.31),
                (0.53, 0.00, 0.36, 0.28, 0.28),
                (0.69, -0.02, 0.43, 0.30, 0.29),
                (0.84, -0.05, 0.23, 0.18, 0.19),
            ],
            pf=0.94,
            pb=1.08,
        )
    else:
        # Nidoqueen: heroic muscular pear-shaped kaiju (wide heavy hips & rounded belly tapering up to sculpted shoulders)
        zs = [0.21, 0.27, 0.33, 0.39, 0.45, 0.51, 0.57, 0.63, 0.69, 0.75, 0.82]
        sec = core.Sec(
            [
                (0.21, 0.04, 0.33, 0.25, 0.27),
                (0.35, 0.01, 0.43, 0.33, 0.33),
                (0.51, 0.00, 0.35, 0.27, 0.28),
                (0.67, -0.02, 0.34, 0.26, 0.26),
                (0.82, -0.05, 0.20, 0.17, 0.18),
            ],
            pf=0.96,
            pb=1.08,
        )
    n = 32

    def _curved_shield(row_specs, ncols=11, pal_out="belly", pal_rim="belly_seam"):
        """Build a flush-integrated smoothly contoured kaiju armor plate (zero boxy protruding strip)."""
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
                g = 0.001 + g_max * (0.18 + 0.82 * (u_env ** 0.75)) * (0.18 + 0.82 * (v_env ** 0.75))
                o_row.append(sec.pt(th, z, grow=g))
                i_row.append(sec.pt(th, z, grow=-0.018))
            outer.append(o_row)
            inner.append(i_row)
        body.shell(outer, inner, pal_out, pal_rim, pal_rim=pal_rim)

    with mat_slot(body, "matte"):
        _sec_torso(body, sec, n, zs, "main", cap_start="main", cap_end="main")

        if is_king:
            # Nidoking: broad muscular pectoral shields + smooth waist rib + cohesive rounded pear belly shield (zero slat look!)
            for side in (1, -1):
                a_in = 1.5 * side
                a_out = 58.0 * side
                p_lo, p_hi = min(a_in, a_out), max(a_in, a_out)
                _curved_shield(
                    [
                        (0.558, p_lo + 4.0, p_hi - 8.0, 0.001),
                        (0.605, p_lo, p_hi - 2.0, 0.009),
                        (0.660, p_lo, p_hi, 0.011),
                        (0.715, p_lo + 2.0, p_hi - 2.0, 0.009),
                        (0.762, p_lo + 6.0, p_hi - 10.0, 0.001),
                    ],
                    ncols=9,
                )
            _curved_shield(
                [
                    (0.452, -48.0, 48.0, 0.001),
                    (0.478, -50.0, 50.0, 0.009),
                    (0.504, -50.0, 50.0, 0.010),
                    (0.530, -50.0, 50.0, 0.009),
                    (0.554, -48.0, 48.0, 0.001),
                ],
                ncols=13,
            )
            _curved_shield(
                [
                    (0.242, -22.0, 22.0, 0.001),
                    (0.275, -38.0, 38.0, 0.008),
                    (0.312, -46.0, 46.0, 0.010),
                    (0.348, -48.0, 48.0, 0.010),
                    (0.384, -48.0, 48.0, 0.011),
                    (0.418, -47.0, 47.0, 0.009),
                    (0.448, -44.0, 44.0, 0.001),
                ],
                ncols=13,
            )
        else:
            # Nidoqueen: broad sweeping teardrop pectoral shields + cerulean waist + cohesive flush rounded pear belly shield
            for side in (1, -1):
                a_in = 4.0 * side
                a_out = 58.0 * side
                p_lo, p_hi = min(a_in, a_out), max(a_in, a_out)
                _curved_shield(
                    [
                        (0.542, p_lo + 10.0, p_hi - 8.0, 0.001),
                        (0.592, p_lo + 2.0, p_hi - 1.0, 0.009),
                        (0.648, p_lo, p_hi, 0.011),
                        (0.704, p_lo + 2.0, p_hi - 3.0, 0.009),
                        (0.748, p_lo + 8.0, p_hi - 12.0, 0.001),
                    ],
                    ncols=9,
                )
            for z_bot, z_top, span_bot, span_top, g_m in (
                (0.412, 0.488, 50.0, 38.0, 0.009),
                (0.320, 0.408, 50.0, 50.0, 0.010),
                (0.224, 0.316, 26.0, 48.0, 0.008),
            ):
                z_mid = 0.5 * (z_bot + z_top)
                span_mid = 0.5 * (span_bot + span_top)
                _curved_shield(
                    [
                        (z_bot, -span_bot, span_bot, 0.001),
                        (z_bot + (z_top - z_bot) * 0.25, -0.5 * (span_bot + span_mid), 0.5 * (span_bot + span_mid), g_m),
                        (z_mid, -span_mid, span_mid, g_m * 1.08),
                        (z_top - (z_top - z_bot) * 0.25, -0.5 * (span_top + span_mid), 0.5 * (span_top + span_mid), g_m),
                        (z_top, -span_top, span_top, 0.001),
                    ],
                    ncols=13,
                )

        # Bold sweeping dorsal spine ridge rooted deeply inside torso
        spine_pts = (
            ((0.83, 0.06, 0.26), (0.72, 0.10, 0.32), (0.60, 0.13, 0.34), (0.48, 0.15, 0.32), (0.37, 0.17, 0.28), (0.27, 0.19, 0.24))
            if is_king
            else ((0.81, 0.07, 0.24), (0.68, 0.11, 0.28), (0.54, 0.15, 0.29), (0.40, 0.17, 0.26), (0.27, 0.19, 0.22))
        )
        for pz, py, plen in spine_pts:
            body.cone((0.0, py, pz), (0.0, py + plen, pz + 0.09), (0.068 if is_king else 0.060, 0.092 if is_king else 0.082), "dark", segs=5, r_tip=0.010)

    # Fierce kaiju head: deeply seated 8-vert cupped teal-lined ears, angular brow ridges, jaw armor & ivory horn(s)
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Deeply seated ear stem socket bridging skull to cupped ear lobe
            body.limb(
                [
                    (V((0.095 * side, -0.02, 0.99)), 0.068, 0.058),
                    (V((0.185 * side, 0.02, 1.07)), 0.062, 0.050),
                ],
                "main",
                segs=8,
                cap_start="dark",
                cap_end="main",
            )
            # 8-vertex closed cupped ear loft matching nidojoe craft (broad outer frame + deep teal concave inner trough)
            if is_king:
                axis_pts = [
                    V((0.115 * side, -0.015, 1.005)),
                    V((0.220 * side, 0.030, 1.115)),
                    V((0.335 * side, 0.075, 1.245)),
                    V((0.430 * side, 0.120, 1.375)),
                    V((0.500 * side, 0.160, 1.485)),
                ]
                widths = [0.080, 0.148, 0.172, 0.132, 0.030]
                thicks = [0.040, 0.044, 0.040, 0.030, 0.018]
            else:
                axis_pts = [
                    V((0.115 * side, -0.015, 0.990)),
                    V((0.220 * side, 0.035, 1.095)),
                    V((0.330 * side, 0.080, 1.215)),
                    V((0.420 * side, 0.125, 1.325)),
                    V((0.480 * side, 0.160, 1.410)),
                ]
                widths = [0.080, 0.156, 0.178, 0.134, 0.032]
                thicks = [0.040, 0.044, 0.040, 0.030, 0.018]
            fwd_dir = V((-0.14 * side, -0.96, 0.24)).normalized()
            ear_rings = []
            outer_rim = []
            for k, (cp, hw, thk) in enumerate(zip(axis_pts, widths, thicks)):
                tan = axis_pts[min(k + 1, 4)] - axis_pts[max(k - 1, 0)]
                u_lat = tan.cross(fwd_dir).normalized()
                if u_lat.x * side < 0:
                    u_lat = -u_lat
                hw_in = hw * 0.58
                trough = thk * 0.72
                outer_pt = cp + u_lat * hw + fwd_dir * (thk * 0.15)
                outer_rim.append((outer_pt, u_lat, tan))
                ear_rings.append([
                    cp - u_lat * hw + fwd_dir * (thk * 0.15),
                    cp - u_lat * hw_in + fwd_dir * (thk * 0.44),
                    cp - fwd_dir * trough,
                    cp + u_lat * hw_in + fwd_dir * (thk * 0.44),
                    outer_pt,
                    cp + u_lat * (hw * 0.56) - fwd_dir * (thk * 0.90),
                    cp - fwd_dir * (thk * 1.18),
                    cp - u_lat * (hw * 0.56) - fwd_dir * (thk * 0.90),
                ])

            body.loft(
                ear_rings,
                lambda _k, idx: "ear_in" if idx in (1, 2) else ("main_hi" if idx in (0, 3) else "main"),
                closed=True,
                cap_start="dark",
                cap_end="main",
            )

            if is_king:
                # Fierce serrated royal-violet ear spikes rooted strictly on the OUTER rim (zero teal bleed!)
                for r_idx, sp_len, sp_rad, sp_up in ((1, 0.145, 0.036, 0.065), (2, 0.155, 0.034, 0.095), (3, 0.125, 0.028, 0.105)):
                    p_rim, u_l, t_dir = outer_rim[r_idx]
                    base_sp = p_rim - u_l * 0.018
                    tip_sp = p_rim + u_l * sp_len + V((0.0, 0.02, sp_up))
                    body.cone(base_sp, tip_sp, (sp_rad, sp_rad * 0.75), "main", segs=5, r_tip=0.006)
                body.cone((0.140 * side, -0.02, 1.04), (0.215 * side, 0.00, 1.14), 0.034, "main_hi", segs=5, r_tip=0.008)
                # Cheek-jaw crest spikes matching nidojoe
                body.cone((0.155 * side, -0.08, 0.90), (0.265 * side, -0.01, 0.92), (0.044, 0.054), "main_hi", segs=5, r_tip=0.010)
                # Fierce angular purple brow ridge cleanly proud above Joe's eyes
                brow_pts = [
                    V((0.03 * side, -0.268, 1.064)),
                    V((0.13 * side, -0.238, 1.094)),
                    V((0.185 * side, -0.172, 1.056)),
                    V((0.13 * side, -0.208, 1.032)),
                    V((0.03 * side, -0.248, 1.034)),
                ]
                body.bevel_plate(brow_pts, V((0.0, 0.058, -0.015)), "main_hi", "main", "dark", bevel=0.18)
            else:
                # Nidoqueen signature pointed outer ear notch spike rooted strictly on OUTER rim (zero teal bleed!)
                p_rim, u_l, _ = outer_rim[3]
                body.cone(p_rim - u_l * 0.018, p_rim + u_l * 0.135 + V((0.0, 0.02, 0.085)), (0.034, 0.024), "main_hi", segs=5, r_tip=0.006)
                brow_pts = [
                    V((0.03 * side, -0.262, 1.052)),
                    V((0.125 * side, -0.232, 1.078)),
                    V((0.178 * side, -0.168, 1.042)),
                    V((0.125 * side, -0.202, 1.020)),
                    V((0.03 * side, -0.242, 1.022)),
                ]
                body.bevel_plate(brow_pts, V((0.0, 0.055, -0.014)), "main_hi", "main", "dark", bevel=0.18)
                body.cone((0.072 * side, -0.03, 1.07), (0.112 * side, 0.05, 1.22), 0.048, "main", segs=6, r_tip=0.010)

        if is_king:
            # Sculpted purple chin/jaw collar hugging Joe's chin & cheeks cleanly (chin ~0.842 -> jaw <= 0.836)
            jaw_pts = [
                V((-0.145, -0.165, 0.834)),
                V((-0.078, -0.238, 0.808)),
                V((0.000, -0.258, 0.798)),
                V((0.078, -0.238, 0.808)),
                V((0.145, -0.165, 0.834)),
                V((0.125, -0.195, 0.858)),
                V((0.000, -0.262, 0.836)),
                V((-0.125, -0.195, 0.858)),
            ]
            body.bevel_plate(jaw_pts, V((0.0, 0.145, -0.008)), "main", "dark", "dark", bevel=0.22)
            body.cone((0.0, -0.02, 0.822), (0.0, -0.240, 0.808), (0.152, 0.048), "dark", segs=10, r_tip=0.078)
            with mat_slot(body, "gloss"):
                # Massive curved conical ivory forehead horn rooted deeply inside skull (matching nidojoe)
                body.limb(
                    [
                        ((0.0, -0.035, 1.055), 0.088, 0.086),
                        ((0.0, -0.160, 1.135), 0.072, 0.070),
                        ((0.0, -0.300, 1.245), 0.048, 0.048),
                        ((0.0, -0.435, 1.360), 0.025, 0.025),
                        ((0.0, -0.560, 1.470), 0.005, 0.005),
                    ],
                    lambda k, _i: "horn_dk" if k == 0 else ("horn_hi" if k >= 8 else "horn"),
                    segs=8,
                    cap_start="horn_dk",
                    cap_end="horn_hi",
                    up_hint=Vector((0.0, 0.0, 1.0)),
                    smooth_path=True,
                )
                # Crisp ivory lower-jaw corner fangs cleanly seated ON the jaw corners below Joe's chin
                for side in (1, -1):
                    body.cone((0.086 * side, -0.232, 0.832), (0.092 * side, -0.252, 0.870), 0.015, "horn", segs=6, r_tip=0.003)
        else:
            # Flush smoothly integrated cream lower-jaw armor band hugging head's chin & cheeks cleanly (chin ~0.835 -> jaw <= 0.830)
            jaw_pts = [
                V((-0.158, -0.145, 0.836)),
                V((-0.092, -0.228, 0.802)),
                V((0.000, -0.252, 0.790)),
                V((0.092, -0.228, 0.802)),
                V((0.158, -0.145, 0.836)),
                V((0.132, -0.175, 0.858)),
                V((0.000, -0.256, 0.826)),
                V((-0.132, -0.175, 0.858)),
            ]
            body.bevel_plate(jaw_pts, V((0.0, 0.135, -0.006)), "belly", "belly", "belly_seam", bevel=0.22)
            # Nidoqueen sharp central forehead horn deeply seated in skull
            body.cone((0.0, -0.04, 1.065), (0.0, -0.20, 1.215), 0.052, "main", segs=6, r_tip=0.009)

    # Broad muscular kaiju arms with shoulder pauldrons & spikes (no duplicate body sphere at sh!)
    arm_x = 0.345 if is_king else 0.295
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V((arm_x * side, -0.02, 0.68))
        el = V(((arm_x + 0.16) * side, -0.08, 0.56))
        wr = V(((arm_x + 0.12) * side, -0.25, 0.48))
        body.sphere(sh, 0.132 if is_king else 0.118, 0.124, 0.122, "main", segs=10, rings=6)
        if is_king:
            with mat_slot(body, "matte"):
                # Prominent fierce shoulder spike + elbow armor spike (034_nidokingjoe.webp)
                body.cone(sh + V((0.03 * side, -0.01, 0.05)), sh + V((0.17 * side, 0.02, 0.20)), 0.052, "dark", segs=6, r_tip=0.008)
                body.cone(el + V((0.02 * side, 0.03, 0.02)), el + V((0.09 * side, 0.10, 0.09)), 0.036, "main_hi", segs=5, r_tip=0.007)
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.118 if is_king else 0.106, 0.110 if is_king else 0.098), (0.100, 0.094), (0.080, 0.076)],
            segs=10,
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
            0.104 if is_king else 0.094,
            0.122 if is_king else 0.110,
            0.060,
            "main",
            pal_claw="horn",
            claw_count=3,
            claw_len=0.062 if is_king else 0.052,
            claw_r=0.018,
        )

    # Heavy muscular kaiju hips/thighs & grounded 3-clawed feet
    leg_x = 0.275 if is_king else 0.268
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((leg_x * side, 0.015, 0.28), 0.148 if is_king else 0.144, 0.148, 0.138, "main", segs=10, rings=6)
        biped_leg(
            body,
            side,
            tag,
            leg_x,
            0.27,
            0.138 if is_king else 0.134,
            0.106 if is_king else 0.102,
            "main",
            "main",
            pal_claw="horn",
            claw_count=3,
            foot_size=(0.178 if is_king else 0.172, 0.258 if is_king else 0.248, 0.076),
        )
        if is_king:
            # Sculpted knee armor plate matching 034_nidokingjoe.webp
            with mat_slot(body, "matte"):
                body.sphere((leg_x * 1.02 * side, -0.115, 0.155), 0.078, 0.054, 0.084, "main_hi", segs=8, rings=5)

    # Heavy sweeping muscular kaiju tail with bold dorsal spine ridge (Tail parented to Body)
    body.tag = "tail"
    catmull_tube(
        body,
        [V((0.0, 0.20, 0.30)), V((0.0, 0.52, 0.22)), V((0.0, 0.88, 0.32)), V((0.0, 1.18, 0.55))],
        [(0.242, 0.222), (0.188, 0.172), (0.126, 0.116), (0.042, 0.042)],
        segs=14,
        samples=4,
        pal_fn=lambda k, i: "belly" if (not is_king and i in (0, 13)) else ("dark" if k % 3 == 2 else "main"),
        cap_start="main",
        cap_end="dark",
    )
    for ty, tz, tr in ((0.44, 0.38, 0.068), (0.64, 0.38, 0.058), (0.85, 0.44, 0.048), (1.04, 0.55, 0.036)):
        body.cone((0.0, ty, tz), (0.0, ty + 0.07, tz + 0.17), (0.044, tr), "dark", segs=5, r_tip=0.008)

    bones = [
        ("Root", None, (0.0, 0.04, 0.24), (0.0, 0.02, 0.36)),
        ("Body", "Root", (0.0, 0.02, 0.36), (0.0, -0.04, 0.80)),
        ("Head", "Body", (0.0, -0.04, 0.80), (0.0, -0.09, 1.10)),
        ("Tail", "Body", (0.0, 0.20, 0.30), (0.0, 1.14, 0.53)),
        ("Arm.L", "Body", (arm_x, -0.02, 0.68), (arm_x + 0.12, -0.25, 0.48)),
        ("Arm.R", "Body", (-arm_x, -0.02, 0.68), (-(arm_x + 0.12), -0.25, 0.48)),
        ("Leg.L", "Root", (leg_x, 0.015, 0.28), (leg_x, -0.06, 0.04)),
        ("Leg.R", "Root", (-leg_x, 0.015, 0.28), (-leg_x, -0.06, 0.04)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def _build_nidoqueen_v51(spec: dict):
    """Dedicated high-detail kaiju builder for Nidoqueen (#031): slate-teal armor, sculpted cream breastplates & belly segments, flared dark-teal-lined ears, rhino-brow, dorsal spines & massive tapering tail."""
    head_c = (0.0, -0.09, 0.96)
    head_r = (0.218, 0.206, 0.188)
    col, mat_pal, body, pal = _setup(
        spec,
        {
            "main_hi": "#5aa4c8",
            "belly": "#f3e5c6",
            "belly_seam": "#c9b890",
            "ear_in": "#1b4b55",
            "horn_hi": "#fffdf2",
            "horn_dk": "#cabf9c",
        },
        head_c,
        head_r,
        scale=(0.80, 0.76),
    )
    pal["main"] = "#3882a6"
    pal["dark"] = "#21536b"
    core.set_palette(pal)

    V = Vector
    body.tag = "body"
    zs = [0.22, 0.28, 0.34, 0.40, 0.46, 0.52, 0.58, 0.64, 0.70, 0.76, 0.83]
    sec = core.Sec(
        [
            (0.22, 0.04, 0.31, 0.24, 0.26),
            (0.36, 0.01, 0.41, 0.32, 0.32),
            (0.52, 0.00, 0.34, 0.26, 0.27),
            (0.68, -0.02, 0.35, 0.26, 0.26),
            (0.83, -0.05, 0.21, 0.17, 0.18),
        ],
        pf=0.96,
        pb=1.08,
    )
    n = 32

    def _curved_shield(row_specs, ncols=13, pal_out="belly", pal_rim="belly_seam"):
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
                g = 0.001 + g_max * (0.18 + 0.82 * (u_env ** 0.75)) * (0.18 + 0.82 * (v_env ** 0.75))
                o_row.append(sec.pt(th, z, grow=g))
                i_row.append(sec.pt(th, z, grow=-0.018))
            outer.append(o_row)
            inner.append(i_row)
        body.shell(outer, inner, pal_out, pal_rim, pal_rim=pal_rim)

    with mat_slot(body, "matte"):
        _sec_torso(body, sec, n, zs, "main", cap_start="main", cap_end="main")

        # Bold sculpted L/R symmetric cream-tan armored breastplates separated cleanly across sternum
        for side in (1, -1):
            a_in = 3.5 * side
            a_out = 58.0 * side
            p_lo, p_hi = min(a_in, a_out), max(a_in, a_out)
            _curved_shield(
                [
                    (0.546, p_lo + 4.0, p_hi - 5.0, 0.001),
                    (0.596, p_lo, p_hi, 0.015),
                    (0.652, p_lo, p_hi - 2.0, 0.018),
                    (0.706, p_lo + 2.0, p_hi - 6.0, 0.014),
                    (0.748, p_lo + 6.0, p_hi - 14.0, 0.001),
                ],
                ncols=11,
            )

        # Strictly symmetric horizontal cream-tan belly armor segments with crisp seam grooves
        for z_bot, z_top, span_bot, span_top, g_m in (
            (0.416, 0.494, 48.0, 38.0, 0.013),
            (0.324, 0.408, 52.0, 50.0, 0.014),
            (0.236, 0.316, 26.0, 48.0, 0.011),
        ):
            z_mid = 0.5 * (z_bot + z_top)
            span_mid = 0.5 * (span_bot + span_top)
            _curved_shield(
                [
                    (z_bot, -span_bot, span_bot, 0.001),
                    (z_bot + (z_top - z_bot) * 0.25, -0.5 * (span_bot + span_mid), 0.5 * (span_bot + span_mid), g_m),
                    (z_mid, -span_mid, span_mid, g_m * 1.10),
                    (z_top - (z_top - z_bot) * 0.25, -0.5 * (span_top + span_mid), 0.5 * (span_top + span_mid), g_m),
                    (z_top, -span_top, span_top, 0.001),
                ],
                ncols=13,
            )

        # Sweeping row of curved dorsal armor spines down the back (deeply seated)
        for pz, py, plen, rad in (
            (0.81, 0.07, 0.24, 0.064),
            (0.68, 0.11, 0.28, 0.074),
            (0.54, 0.14, 0.29, 0.078),
            (0.41, 0.16, 0.27, 0.072),
            (0.29, 0.18, 0.23, 0.062),
        ):
            body.cone((0.0, py, pz), (0.0, py + plen, pz + 0.10), (rad * 0.78, rad), "dark", segs=6, r_tip=0.010)

    # --- head: large flared dark-teal-lined pointed ears, armored rhino-brow, central horn & blunt snout/jaw armor
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Deeply seated ear socket bridge
            body.limb(
                [(V((0.095 * side, -0.02, 0.995)), 0.068, 0.058), (V((0.185 * side, 0.02, 1.075)), 0.062, 0.050)],
                "main",
                segs=8,
                cap_start="dark",
                cap_end="main",
            )
            axis_pts = [
                V((0.115 * side, -0.015, 0.995)),
                V((0.230 * side, 0.035, 1.105)),
                V((0.345 * side, 0.080, 1.225)),
                V((0.440 * side, 0.120, 1.340)),
                V((0.520 * side, 0.155, 1.440)),
            ]
            widths = [0.082, 0.152, 0.162, 0.105, 0.020]
            thicks = [0.042, 0.044, 0.040, 0.028, 0.016]
            fwd_dir = V((-0.14 * side, -0.96, 0.24)).normalized()
            ear_rings, outer_rim = [], []
            for k, (cp, hw, thk) in enumerate(zip(axis_pts, widths, thicks)):
                tan = axis_pts[min(k + 1, 4)] - axis_pts[max(k - 1, 0)]
                u_lat = tan.cross(fwd_dir).normalized()
                if u_lat.x * side < 0:
                    u_lat = -u_lat
                hw_in = hw * 0.56
                trough = thk * 0.74
                outer_pt = cp + u_lat * hw + fwd_dir * (thk * 0.15)
                outer_rim.append((outer_pt, u_lat, tan))
                ear_rings.append([
                    cp - u_lat * hw + fwd_dir * (thk * 0.15),
                    cp - u_lat * hw_in + fwd_dir * (thk * 0.44),
                    cp - fwd_dir * trough,
                    cp + u_lat * hw_in + fwd_dir * (thk * 0.44),
                    outer_pt,
                    cp + u_lat * (hw * 0.56) - fwd_dir * (thk * 0.90),
                    cp - fwd_dir * (thk * 1.18),
                    cp - u_lat * (hw * 0.56) - fwd_dir * (thk * 0.90),
                ])
            body.loft(
                ear_rings,
                lambda _k, idx: "ear_in" if idx in (1, 2) else ("main_hi" if idx in (0, 3) else "main"),
                closed=True,
                cap_start="dark",
                cap_end="main",
            )
            # Signature twin outer rim notches/spikes on outer edge only
            for r_idx, sp_len, sp_rad, sp_up in ((2, 0.125, 0.036, 0.065), (3, 0.115, 0.030, 0.085)):
                p_rim, u_l, _ = outer_rim[r_idx]
                body.cone(p_rim - u_l * 0.018, p_rim + u_l * sp_len + V((0.0, 0.02, sp_up)), (sp_rad, sp_rad * 0.72), "main_hi", segs=5, r_tip=0.006)

            # Heavy armored rhino-brow ridges cleanly above Joe's eyes
            brow_pts = [
                V((0.012 * side, -0.274, 1.076)),
                V((0.128 * side, -0.238, 1.100)),
                V((0.192 * side, -0.172, 1.054)),
                V((0.128 * side, -0.204, 1.032)),
                V((0.012 * side, -0.246, 1.040)),
            ]
            body.bevel_plate(brow_pts, V((0.0, 0.068, -0.016)), "main_hi", "main", "dark", bevel=0.22)
            # Crown side crest spikes + armored cheek-jaw guards flanking Joe's face
            body.cone((0.074 * side, 0.005, 1.078), (0.122 * side, 0.075, 1.235), 0.048, "main", segs=6, r_tip=0.010)
            body.cone((0.155 * side, -0.11, 0.90), (0.235 * side, -0.04, 0.93), (0.044, 0.052), "main_hi", segs=5, r_tip=0.012)

        # Clean slate-teal armored lower jaw/snout collar seated cleanly BELOW Joe's chin (chin z~0.854 -> jaw <= 0.848)
        jaw_pts = [
            V((-0.162, -0.145, 0.842)),
            V((-0.095, -0.234, 0.806)),
            V((0.000, -0.268, 0.794)),
            V((0.095, -0.234, 0.806)),
            V((0.162, -0.145, 0.842)),
            V((0.135, -0.175, 0.864)),
            V((0.000, -0.268, 0.834)),
            V((-0.135, -0.175, 0.864)),
        ]
        body.bevel_plate(jaw_pts, V((0.0, 0.148, -0.008)), "main_hi", "main", "dark", bevel=0.24)
        # Bold forward-angled central armored rhino horn deeply rooted in forehead
        body.cone((0.0, -0.025, 1.072), (0.0, -0.245, 1.255), 0.064, "main_hi", segs=7, r_tip=0.010)

    # --- heavy armored shoulders & muscular forearms held clearly wide of belly (ZERO clipping)
    arm_x = 0.335
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V((arm_x * side, -0.02, 0.68))
        el = V(((arm_x + 0.17) * side, -0.06, 0.56))
        wr = V(((arm_x + 0.12) * side, -0.24, 0.47))
        body.sphere(sh, 0.128, 0.120, 0.120, "main", segs=10, rings=6)
        with mat_slot(body, "matte"):
            body.sphere(sh + V((0.03 * side, 0.0, 0.045)), 0.092, 0.088, 0.072, "main_hi", segs=8, rings=5)
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.114, 0.106), (0.098, 0.092), (0.082, 0.078)],
            segs=10,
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
            0.098,
            0.116,
            0.064,
            "main",
            pal_claw="horn",
            claw_count=3,
            claw_len=0.062,
            claw_r=0.020,
        )

    # --- columnar muscular thighs & clawed kaiju feet
    leg_x = 0.278
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((leg_x * side, 0.015, 0.29), 0.150, 0.152, 0.142, "main", segs=10, rings=6)
        biped_leg(
            body,
            side,
            tag,
            leg_x,
            0.28,
            0.142,
            0.110,
            "main",
            "main",
            pal_claw="horn",
            claw_count=3,
            foot_size=(0.176, 0.252, 0.078),
        )
        with mat_slot(body, "matte"):
            body.sphere((leg_x * 1.02 * side, -0.112, 0.160), 0.076, 0.052, 0.080, "main_hi", segs=8, rings=5)

    # --- massive muscular tapering tail with dorsal armor spines (Tail parented to Body)
    body.tag = "tail"
    tail_ctrl = [V((0.0, 0.18, 0.31)), V((0.0, 0.54, 0.22)), V((0.0, 0.92, 0.34)), V((0.0, 1.26, 0.58))]
    catmull_tube(
        body,
        tail_ctrl,
        [(0.248, 0.226), (0.192, 0.176), (0.128, 0.118), (0.038, 0.038)],
        segs=14,
        samples=4,
        pal_fn=lambda k, i: "belly" if i in (0, 13) else ("dark" if k % 3 == 2 else "main"),
        cap_start="main",
        cap_end="dark",
    )
    tail_spline = core.catmull(tail_ctrl, samples=5)
    for frac, rad, slen in ((0.28, 0.072, 0.26), (0.45, 0.062, 0.24), (0.62, 0.052, 0.21), (0.78, 0.042, 0.18), (0.91, 0.030, 0.14)):
        sp_base = tail_spline[min(len(tail_spline) - 1, int(round(frac * (len(tail_spline) - 1))))] + V((0.0, 0.0, rad * 0.55))
        body.cone(sp_base, sp_base + V((0.0, 0.07, slen)), (0.044, rad), "dark", segs=6, r_tip=0.008)

    bones = [
        ("Root", None, (0.0, 0.04, 0.24), (0.0, 0.02, 0.36)),
        ("Body", "Root", (0.0, 0.02, 0.36), (0.0, -0.04, 0.81)),
        ("Head", "Body", (0.0, -0.04, 0.81), (0.0, -0.09, 1.11)),
        ("Tail", "Body", (0.0, 0.18, 0.31), (0.0, 1.22, 0.56)),
        ("Arm.L", "Body", (arm_x, -0.02, 0.68), (arm_x + 0.12, -0.24, 0.47)),
        ("Arm.R", "Body", (-arm_x, -0.02, 0.68), (-(arm_x + 0.12), -0.24, 0.47)),
        ("Leg.L", "Root", (leg_x, 0.015, 0.29), (leg_x, -0.06, 0.04)),
        ("Leg.R", "Root", (-leg_x, 0.015, 0.29), (-leg_x, -0.06, 0.04)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_nidoqueenjoe(spec: dict):
    return _build_nidoqueen_v51(spec)


def _build_nidoking_v52(spec: dict):
    """Dedicated high-detail kaiju builder for Nidoking (#034): deep-purple armored titan, pale-lilac pectoral & 4-rib belly plates, colossal jagged teal-lined ears, upturned ivory drill-horn, sweeping dorsal spines & heavy tail."""
    head_c = (0.0, -0.09, 0.98)
    head_r = (0.228, 0.214, 0.194)
    col, mat_pal, body, pal = _setup(
        spec,
        {
            "main_hi": "#ab68cc",
            "belly": "#efe2ee",
            "belly_seam": "#c2adc4",
            "ear_in": "#1b5e5a",
            "horn_hi": "#fffdf5",
            "horn_dk": "#cfc4a4",
        },
        head_c,
        head_r,
        scale=(0.80, 0.76),
    )
    pal["main"] = "#8945a8"
    pal["dark"] = "#52216b"
    pal["horn"] = "#f7f3e4"
    core.set_palette(pal)

    V = Vector
    body.tag = "body"
    zs = [0.22, 0.28, 0.34, 0.40, 0.46, 0.52, 0.58, 0.64, 0.70, 0.77, 0.85]
    sec = core.Sec(
        [
            (0.22, 0.04, 0.33, 0.25, 0.27),
            (0.36, 0.01, 0.40, 0.30, 0.30),
            (0.52, 0.00, 0.35, 0.27, 0.27),
            (0.69, -0.02, 0.43, 0.30, 0.29),
            (0.85, -0.05, 0.23, 0.18, 0.19),
        ],
        pf=0.94,
        pb=1.08,
    )
    n = 32

    def _curved_shield(row_specs, ncols=13, pal_out="belly", pal_rim="belly_seam"):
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
                g = 0.001 + g_max * (0.18 + 0.82 * (u_env ** 0.75)) * (0.18 + 0.82 * (v_env ** 0.75))
                o_row.append(sec.pt(th, z, grow=g))
                i_row.append(sec.pt(th, z, grow=-0.018))
            outer.append(o_row)
            inner.append(i_row)
        body.shell(outer, inner, pal_out, pal_rim, pal_rim=pal_rim)

    with mat_slot(body, "matte"):
        _sec_torso(body, sec, n, zs, "main", cap_start="main", cap_end="main")

        # Bold L/R symmetric pale-lilac armored pectoral shields cleanly separated across sternum
        for side in (1, -1):
            a_in = 3.2 * side
            a_out = 58.0 * side
            p_lo, p_hi = min(a_in, a_out), max(a_in, a_out)
            _curved_shield(
                [
                    (0.556, p_lo + 4.0, p_hi - 6.0, 0.001),
                    (0.606, p_lo, p_hi - 1.0, 0.015),
                    (0.662, p_lo, p_hi - 2.0, 0.018),
                    (0.718, p_lo + 2.0, p_hi - 5.0, 0.015),
                    (0.764, p_lo + 6.0, p_hi - 12.0, 0.001),
                ],
                ncols=11,
            )

        # 4 strictly symmetric horizontal ribbed pale-lilac belly armor plates with crisp seam grooves
        for z_bot, z_top, span_bot, span_top, g_m in (
            (0.464, 0.532, 46.0, 44.0, 0.013),
            (0.392, 0.458, 50.0, 48.0, 0.014),
            (0.320, 0.386, 48.0, 50.0, 0.014),
            (0.244, 0.314, 24.0, 44.0, 0.011),
        ):
            z_mid = 0.5 * (z_bot + z_top)
            span_mid = 0.5 * (span_bot + span_top)
            _curved_shield(
                [
                    (z_bot, -span_bot, span_bot, 0.001),
                    (z_bot + (z_top - z_bot) * 0.25, -0.5 * (span_bot + span_mid), 0.5 * (span_bot + span_mid), g_m),
                    (z_mid, -span_mid, span_mid, g_m * 1.10),
                    (z_top - (z_top - z_bot) * 0.25, -0.5 * (span_top + span_mid), 0.5 * (span_top + span_mid), g_m),
                    (z_top, -span_top, span_top, 0.001),
                ],
                ncols=13,
            )

        # Bold sweeping jagged dorsal armor spine crest down nape & back (deeply seated)
        for pz, py, plen, rad in (
            (0.84, 0.06, 0.27, 0.072),
            (0.73, 0.10, 0.33, 0.084),
            (0.61, 0.13, 0.35, 0.088),
            (0.49, 0.15, 0.34, 0.084),
            (0.38, 0.17, 0.30, 0.076),
            (0.28, 0.19, 0.25, 0.064),
        ):
            body.cone((0.0, py, pz), (0.0, py + plen, pz + 0.11), (rad * 0.72, rad), "dark", segs=6, r_tip=0.010)

    # Fierce kaiju head: colossal flaring dark-teal-lined jagged ears, heavy angular brow, upturned ivory drill-horn & jaw fangs
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Deeply seated ear bridge rooted inside skull
            body.limb(
                [(V((0.095 * side, -0.02, 1.010)), 0.072, 0.062), (V((0.195 * side, 0.02, 1.095)), 0.068, 0.056)],
                "main",
                segs=8,
                cap_start="dark",
                cap_end="main",
            )
            axis_pts = [
                V((0.115 * side, -0.015, 1.005)),
                V((0.230 * side, 0.030, 1.115)),
                V((0.340 * side, 0.075, 1.235)),
                V((0.435 * side, 0.115, 1.350)),
                V((0.510 * side, 0.150, 1.445)),
            ]
            widths = [0.086, 0.162, 0.180, 0.128, 0.024]
            thicks = [0.044, 0.048, 0.044, 0.032, 0.018]
            fwd_dir = V((-0.14 * side, -0.96, 0.24)).normalized()
            ear_rings, outer_rim = [], []
            for k, (cp, hw, thk) in enumerate(zip(axis_pts, widths, thicks)):
                tan = axis_pts[min(k + 1, 4)] - axis_pts[max(k - 1, 0)]
                u_lat = tan.cross(fwd_dir).normalized()
                if u_lat.x * side < 0:
                    u_lat = -u_lat
                hw_in = hw * 0.56
                trough = thk * 0.76
                outer_pt = cp + u_lat * hw + fwd_dir * (thk * 0.15)
                outer_rim.append((outer_pt, u_lat, tan))
                ear_rings.append([
                    cp - u_lat * hw + fwd_dir * (thk * 0.15),
                    cp - u_lat * hw_in + fwd_dir * (thk * 0.44),
                    cp - fwd_dir * trough,
                    cp + u_lat * hw_in + fwd_dir * (thk * 0.44),
                    outer_pt,
                    cp + u_lat * (hw * 0.56) - fwd_dir * (thk * 0.90),
                    cp - fwd_dir * (thk * 1.18),
                    cp - u_lat * (hw * 0.56) - fwd_dir * (thk * 0.90),
                ])

            body.loft(
                ear_rings,
                lambda _k, idx: "ear_in" if idx in (1, 2) else ("main_hi" if idx in (0, 3) else "main"),
                closed=True,
                cap_start="dark",
                cap_end="main",
            )
            # Broad, thick jagged triangular outer ear lobes integrated cleanly into outer purple rim
            for r_idx, sp_len, sp_rad, sp_up in ((1, 0.115, 0.056, 0.065), (2, 0.125, 0.052, 0.095), (3, 0.105, 0.042, 0.100)):
                p_rim, u_l, _ = outer_rim[r_idx]
                body.cone(p_rim - u_l * 0.028, p_rim + u_l * sp_len + V((0.0, 0.015, sp_up)), (sp_rad, sp_rad * 0.62), "main", segs=5, r_tip=0.008)

            # Heavy sculpted angular purple kaiju brow plates cleanly above Joe's eyes (clean main rim)
            brow_pts = [
                V((0.012 * side, -0.284, 1.094)),
                V((0.132 * side, -0.248, 1.122)),
                V((0.198 * side, -0.178, 1.076)),
                V((0.132 * side, -0.212, 1.052)),
                V((0.012 * side, -0.254, 1.058)),
            ]
            body.bevel_plate(brow_pts, V((0.0, 0.072, -0.018)), "main_hi", "main", "main", bevel=0.22)
            # Crown ridge spikes + armored cheek-jaw guards flanking Joe's face
            body.cone((0.080 * side, -0.005, 1.092), (0.128 * side, 0.070, 1.245), 0.050, "main", segs=6, r_tip=0.010)
            body.cone((0.158 * side, -0.105, 0.915), (0.268 * side, -0.020, 0.945), (0.050, 0.058), "main_hi", segs=5, r_tip=0.010)

        # Clean sculpted purple lower-jaw/chin collar seated strictly BELOW Joe's chin (chin ~0.858 -> jaw <= 0.848)
        jaw_pts = [
            V((-0.156, -0.155, 0.848)),
            V((-0.090, -0.236, 0.818)),
            V((0.000, -0.264, 0.806)),
            V((0.090, -0.236, 0.818)),
            V((0.156, -0.155, 0.848)),
            V((0.132, -0.185, 0.866)),
            V((0.000, -0.264, 0.838)),
            V((-0.132, -0.185, 0.866)),
        ]
        body.bevel_plate(jaw_pts, V((0.0, 0.148, -0.008)), "main_hi", "main", "main", bevel=0.24)
        body.cone((0.0, -0.02, 0.838), (0.0, -0.238, 0.822), (0.150, 0.048), "main", segs=10, r_tip=0.076)

        with mat_slot(body, "gloss"):
            # Fierce thick upturned conical ivory forehead drill-horn deeply rooted inside skull (fits cleanly inside frame)
            body.limb(
                [
                    ((0.0, -0.045, 1.068), 0.104, 0.102),
                    ((0.0, -0.175, 1.140), 0.082, 0.080),
                    ((0.0, -0.320, 1.242), 0.054, 0.054),
                    ((0.0, -0.440, 1.348), 0.028, 0.028),
                    ((0.0, -0.525, 1.435), 0.006, 0.006),
                ],
                lambda k, _i: "horn_dk" if k == 0 else ("horn_hi" if k >= 8 else "horn"),
                segs=8,
                cap_start="horn_dk",
                cap_end="horn_hi",
                up_hint=Vector((0.0, 0.0, 1.0)),
                smooth_path=True,
            )
            # Crisp ivory lower-jaw corner fangs cleanly seated ON the jaw corners below Joe's chin
            for side in (1, -1):
                body.cone((0.092 * side, -0.236, 0.842), (0.102 * side, -0.256, 0.884), 0.017, "horn", segs=6, r_tip=0.003)

    # Heavy muscular armored kaiju arms held cleanly wide of torso (ZERO clipping)
    arm_x = 0.365
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V((arm_x * side, -0.02, 0.69))
        el = V(((arm_x + 0.175) * side, -0.06, 0.56))
        wr = V(((arm_x + 0.130) * side, -0.25, 0.46))
        body.sphere(sh, 0.138, 0.130, 0.128, "main", segs=10, rings=6)
        with mat_slot(body, "matte"):
            body.sphere(sh + V((0.03 * side, 0.0, 0.048)), 0.098, 0.092, 0.078, "main_hi", segs=8, rings=5)
            # Fierce angled dark-purple shoulder horn + elbow spike
            body.cone(sh + V((0.03 * side, -0.01, 0.055)), sh + V((0.185 * side, 0.02, 0.225)), 0.056, "dark", segs=6, r_tip=0.008)
            body.cone(el + V((0.02 * side, 0.03, 0.02)), el + V((0.095 * side, 0.10, 0.095)), 0.038, "main_hi", segs=5, r_tip=0.007)
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.124, 0.116), (0.104, 0.098), (0.084, 0.080)],
            segs=10,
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
            0.108,
            0.126,
            0.064,
            "main",
            pal_claw="horn",
            claw_count=3,
            claw_len=0.070,
            claw_r=0.020,
        )

    # Wide-set heavy armored kaiju legs & grounded 3-clawed feet
    leg_x = 0.285
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((leg_x * side, 0.015, 0.29), 0.154, 0.156, 0.144, "main", segs=10, rings=6)
        biped_leg(
            body,
            side,
            tag,
            leg_x,
            0.28,
            0.146,
            0.114,
            "main",
            "main",
            pal_claw="horn",
            claw_count=3,
            foot_size=(0.184, 0.266, 0.080),
        )
        with mat_slot(body, "matte"):
            body.sphere((leg_x * 1.02 * side, -0.118, 0.160), 0.080, 0.056, 0.086, "main_hi", segs=8, rings=5)

    # Colossal thick muscular purple tail with pale-lilac underside & sweeping jagged dorsal spines (Tail parented to Body)
    body.tag = "tail"
    tail_ctrl = [V((0.0, 0.19, 0.31)), V((0.0, 0.54, 0.22)), V((0.0, 0.90, 0.36)), V((0.0, 1.20, 0.64))]
    catmull_tube(
        body,
        tail_ctrl,
        [(0.256, 0.234), (0.198, 0.180), (0.132, 0.122), (0.040, 0.040)],
        segs=14,
        samples=4,
        pal_pos_fn=lambda k, _i, c_mid, p_mid: "belly" if p_mid.z < c_mid.z - 0.05 else ("dark" if k % 3 == 2 else "main"),
        cap_start="main",
        cap_end="dark",
    )
    tail_spline = core.catmull(tail_ctrl, samples=5)
    for frac, rad, slen in ((0.26, 0.076, 0.28), (0.43, 0.066, 0.26), (0.60, 0.056, 0.23), (0.76, 0.044, 0.19), (0.90, 0.032, 0.15)):
        sp_base = tail_spline[min(len(tail_spline) - 1, int(round(frac * (len(tail_spline) - 1))))] + V((0.0, 0.0, rad * 0.55))
        body.cone(sp_base, sp_base + V((0.0, 0.08, slen)), (0.046, rad), "dark", segs=6, r_tip=0.008)

    bones = [
        ("Root", None, (0.0, 0.04, 0.24), (0.0, 0.02, 0.36)),
        ("Body", "Root", (0.0, 0.02, 0.36), (0.0, -0.04, 0.82)),
        ("Head", "Body", (0.0, -0.04, 0.82), (0.0, -0.09, 1.13)),
        ("Tail", "Body", (0.0, 0.19, 0.31), (0.0, 1.16, 0.62)),
        ("Arm.L", "Body", (arm_x, -0.02, 0.69), (arm_x + 0.130, -0.25, 0.46)),
        ("Arm.R", "Body", (-arm_x, -0.02, 0.69), (-(arm_x + 0.130), -0.25, 0.46)),
        ("Leg.L", "Root", (leg_x, 0.015, 0.29), (leg_x, -0.06, 0.04)),
        ("Leg.R", "Root", (-leg_x, 0.015, 0.29), (-leg_x, -0.06, 0.04)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_nidokingjoe(spec: dict):
    return _build_nidoking_v52(spec)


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
