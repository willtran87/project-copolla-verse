"""Dedicated v6 high-detail low-poly builders (early-dex slice b3a):
mankeyjoe, primeapejoe, poliwagjoe, poliwhirljoe, poliwrathjoe, machopjoe, machokejoe, machampjoe.

Exposes `CUSTOM_BUILDERS` for `gen1_early_dispatch`.  Re-uses the late-dex framework
(`setup_late_creature` / `finish_late_creature`: Joe face, 8-bone rig, Idle/Walk/Attack/Hit NLA, GLB + preview).
"""

from __future__ import annotations

import math
import os
import random
import sys

from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core  # noqa: E402
from blender.gen1_custom_late import (  # noqa: E402
    arched_paw,
    biped_leg,
    catmull_tube,
    curved_blade,
    finish_late_creature,
    mat_slot,
    neck_bridge,
    setup_late_creature,
)


# ======================================================================================
# Shared helpers
# ======================================================================================
def V(x, y, z):
    return Vector((x, y, z))


def mirror(p, side):
    return V(p[0] * side, p[1], p[2])


def pole_sphere(part, c, radii, tilt_deg, thetas, n_lon, pal_fn, tag=None):
    """Ellipsoid parametrised around a forward (-Y, tilted down by tilt_deg) axis so concentric latitude rings
    form a clean belly cap that can be face-coloured (spiral, plates...) while staying real body geometry.

    `thetas` = interior ring polar angles (radians, ascending, 0<th<pi); `pal_fn(theta_mid, phi_mid)` -> palette key.
    """
    if tag:
        part.tag = tag
    cx, cy, cz = c
    rx, ry, rz = radii
    t = math.radians(tilt_deg)
    a = Vector((0.0, -math.cos(t), -math.sin(t)))
    e1 = Vector((1.0, 0.0, 0.0))
    e2 = a.cross(e1)

    def pos(th, ph):
        d = a * math.cos(th) + (e1 * math.cos(ph) + e2 * math.sin(ph)) * math.sin(th)
        return Vector((cx + rx * d.x, cy + ry * d.y, cz + rz * d.z))

    ths = [0.0] + list(thetas) + [math.pi]
    front = part.vert(pos(0.0, 0.0))
    back = part.vert(pos(math.pi, 0.0))
    rings = []
    for th in ths[1:-1]:
        rings.append([part.vert(pos(th, 2.0 * math.pi * i / n_lon)) for i in range(n_lon)])
    dph = 2.0 * math.pi / n_lon
    for i in range(n_lon):
        j = (i + 1) % n_lon
        ph = (i + 0.5) * dph
        part.face((front, rings[0][i], rings[0][j]), pal_fn(ths[1] * 0.5, ph, ths[1], dph))
        part.face((rings[-1][j], rings[-1][i], back), pal_fn((ths[-2] + math.pi) * 0.5, ph, math.pi - ths[-2], dph))
    for k in range(len(rings) - 1):
        thm = (ths[k + 1] + ths[k + 2]) * 0.5
        for i in range(n_lon):
            j = (i + 1) % n_lon
            ph = (i + 0.5) * dph
            part.face((rings[k][i], rings[k + 1][i], rings[k + 1][j], rings[k][j]), pal_fn(thm, ph, ths[k + 2] - ths[k + 1], dph))
    return pos


def spiral_fn(th_b, turns, width, pal_base, pal_belly, pal_swirl, rim=None, phase=0.0):
    """Archimedean spiral painted onto belly-cap faces; each face is 3x3 supersampled so the arm stays crisp."""

    def sample(th, ph):
        rho = th / th_b
        u = (rho * turns - (ph + phase) / (2.0 * math.pi)) % 1.0
        return u < width

    def fn(th, ph, dth=0.0, dph=0.0):
        if th - dth * 0.5 > th_b:
            return pal_base
        if th > th_b:
            return pal_base
        hits = 0
        for a in (-0.33, 0.0, 0.33):
            for b in (-0.33, 0.0, 0.33):
                if sample(max(1e-4, th + a * dth), ph + b * dph):
                    hits += 1
        return pal_swirl if hits >= 5 else pal_belly

    return fn


def belly_thetas(th_b, n_belly, n_rest, th_end=math.pi * 0.96):
    ths = [th_b * (k + 1) / n_belly for k in range(n_belly)]
    # beyond the belly: coarser rings out to the back
    for k in range(1, n_rest + 1):
        ths.append(th_b + (th_end - th_b) * k / n_rest)
    return ths


def fur_blade(part, base, direction, length, width, pal, pal_tip=None, droop=0.0, thick=None, up_hint=None):
    """Crisp curved fur strand (flat blade) from base along direction."""
    b = Vector(base)
    d = Vector(direction).normalized()
    mid = b + d * (length * 0.5) + V(0, 0, droop * 0.4)
    tip = b + d * length + V(0, 0, droop)
    part_pal = pal
    curved_blade(
        part, b, mid, tip, width, width * 0.80, thick if thick is not None else width * 0.55,
        part_pal, pal_tip or part_pal, up_hint=up_hint if up_hint is not None else V(0, 0, 1),
    )


def knuckle_fist(part, c, f, s, r, pal, pal_wrap=None, ridges=4):
    """Rounded boxing fist: core sphere + knuckle ridge row along forward axis f, spread along s."""
    c = Vector(c)
    f = Vector(f).normalized()
    s = Vector(s).normalized()
    up = f.cross(s).normalized()
    part.sphere(c, r, r * 0.96, r * 0.92, pal, segs=9, rings=6)
    for i in range(ridges):
        fr = (i - (ridges - 1) * 0.5) / max(1.0, (ridges - 1) * 0.5)
        p = c + f * (r * 0.66) + s * (fr * r * 0.62) + up * (r * 0.10)
        part.sphere(p, r * 0.34, r * 0.34, r * 0.34, pal, segs=6, rings=4)
    p = c + s * (r * 0.78) - f * (r * 0.1) + up * (r * 0.28)
    part.sphere(p, r * 0.34, r * 0.38, r * 0.30, pal_wrap or pal, segs=6, rings=4)


def bone_set(hip_z, top_z, head_c, head_top, tail_a, tail_b, arm_l, arm_r, leg_l, leg_r, body_y=0.0):
    return [
        ("Root", None, (0.0, 0.0, max(0.02, hip_z * 0.4)), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, body_y, top_z)),
        ("Head", "Body", (0.0, body_y, top_z), (0.0, head_c[1], head_top)),
        ("Tail", "Body", tail_a, tail_b),
        ("Arm.L", "Body", arm_l[0], arm_l[1]),
        ("Arm.R", "Body", arm_r[0], arm_r[1]),
        ("Leg.L", "Root", leg_l[0], leg_l[1]),
        ("Leg.R", "Root", leg_r[0], leg_r[1]),
    ]


# ======================================================================================
# POLIWAG LINE  (Poliwag / Poliwhirl / Poliwrath)
# ======================================================================================
def _blue_cuff(part, c, rx, ry, h, pal, pal2):
    part.rounded_belt_or_collar(c, rx, ry, h, pal, pal2, segs=10)


def _frog_foot(part, cx: float, cy: float, side: float, w: float, l: float, h: float, pal_foot: str, pal_dark: str, yaw_deg: float = 12.0):
    """Smooth, grounded rounded frog paddle foot splayed outward at Z=0."""
    yaw = math.radians(yaw_deg) * side
    fwd = Vector((math.sin(yaw), -math.cos(yaw), 0.0)).normalized()
    lat = Vector((math.cos(yaw), math.sin(yaw), 0.0)).normalized()
    base = Vector((cx, cy, 0.0))
    rx, ry = w * 0.5, l * 0.5
    # 5-ring loft from flat grounded sole (Z=0.0) up to plump arched frog instep
    rings = [
        core.axis_ring(base + Vector((0.0, 0.0, 0.0)), lat, fwd, rx * 0.92, ry * 0.94, 14),
        core.axis_ring(base + fwd * (ry * 0.05) + Vector((0.0, 0.0, h * 0.34)), lat, fwd, rx * 1.04, ry * 1.04, 14),
        core.axis_ring(base + fwd * (ry * 0.02) + Vector((0.0, 0.0, h * 0.68)), lat, fwd, rx * 0.88, ry * 0.86, 14),
        core.axis_ring(base - fwd * (ry * 0.06) + Vector((0.0, 0.0, h * 0.92)), lat, fwd, rx * 0.58, ry * 0.58, 14),
        core.axis_ring(base - fwd * (ry * 0.10) + Vector((0.0, 0.0, h)), lat, fwd, rx * 0.30, ry * 0.30, 14),
    ]
    part.loft(rings, pal_foot, closed=True, cap_start=pal_foot, cap_end=pal_foot)
    # Subtle rounded front toe-paddle fullness (no sharp claws) cleanly grounded above Z=0
    for frac in (-0.55, 0.0, 0.55):
        toe_c = base + lat * (frac * rx * 0.52) + fwd * (ry * (0.72 - 0.12 * abs(frac))) + Vector((0.0, 0.0, h * 0.34))
        part.sphere(tuple(toe_c), rx * 0.32, ry * 0.30, h * 0.33, pal_foot, segs=8, rings=5)


def build_poliwag_line(spec: dict):
    cid = spec["id"]
    stage = {"poliwagjoe": 0, "poliwhirljoe": 1, "poliwrathjoe": 2}[cid]
    body_c, body_r, tilt, th_b = [
        ((0.0, 0.014, 0.398), (0.318, 0.294, 0.308), 34.0, math.radians(39)),
        ((0.0, 0.025, 0.422), (0.340, 0.310, 0.338), 19.0, math.radians(46)),
        ((0.0, 0.024, 0.456), (0.448, 0.330, 0.365), 20.0, math.radians(46)),
    ][stage]
    head_c, head_r = [
        ((0.0, -0.088, 0.532), (0.194, 0.214, 0.152)),
        ((0.0, -0.076, 0.686), (0.210, 0.186, 0.168)),
        ((0.0, -0.088, 0.718), (0.234, 0.196, 0.176)),
    ][stage]
    sculpt_sc = [(0.70, 0.66), (0.80, 0.72), (0.78, 0.70)][stage]
    extra = {
        "fin": "#c6e4fc",
        "fin2": "#93c5f2",
        "fin_edge": "#e9f4fe",
        "poly_blue": "#2753b8",
        "poly_dark": "#1b3a88",
        "poly_fin": "#bfe2ff",
        "poly_fin2": "#92c6f7",
        "poly_fin_edge": "#eaf5ff",
        "pink": "#f28ca6",
        "pink_dk": "#d46582",
        "cuff": "#dce5f4",
        "glove": "#ffffff",
        "swirl_wrath": "#111624",
    }
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra=extra,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=sculpt_sc,
        sculpt_tag="body",
        sculpt_segs=18,
        sculpt_rings=10,
    )
    blue = "main"
    white = "hi"
    glove_pal = "glove" if "glove" in pal else white
    swirl_pal = "swirl_wrath" if stage == 2 else "swirl"

    def _sculpt_belly_spiral(part, ctr, radii, tilt_deg, th_belly, turns, pal_swirl, hw_stripe, dir_sign=1.0, phase=0.35):
        """Sculpt a razor-sharp 3D concentric spiral band flush on the symmetric white belly panel."""
        cx, cy, cz = ctr
        rx, ry, rz = radii
        t_rad = math.radians(tilt_deg)
        axis_a = Vector((0.0, -math.cos(t_rad), -math.sin(t_rad)))
        e1 = Vector((1.0, 0.0, 0.0))
        e2 = axis_a.cross(e1)

        def surf(th, ph):
            d = axis_a * math.cos(th) + (e1 * math.cos(ph) + e2 * math.sin(ph)) * math.sin(th)
            return Vector((cx + rx * d.x, cy + ry * d.y, cz + rz * d.z))

        def surf_nrm(th, ph):
            d = axis_a * math.cos(th) + (e1 * math.cos(ph) + e2 * math.sin(ph)) * math.sin(th)
            return Vector((d.x / rx, d.y / ry, d.z / rz)).normalized()

        # Clean dark spiral origin dot seated flush at belly center
        p0_ctr = surf(0.0, 0.0)
        n0_ctr = surf_nrm(0.0, 0.0)
        u0, v0 = core.ortho_frame(n0_ctr, e2)
        dot_r = hw_stripe * 1.12
        part.loft(
            [
                core.axis_ring(p0_ctr - n0_ctr * 0.008, u0, v0, dot_r * 1.05, dot_r * 1.05, 10),
                core.axis_ring(p0_ctr + n0_ctr * 0.0055, u0, v0, dot_r * 0.92, dot_r * 0.92, 10),
            ],
            pal_swirl,
            closed=True,
            cap_start=pal_swirl,
            cap_end=pal_swirl,
        )

        # Smooth Archimedean spiral ribbon anchored deep inside white belly (-0.008m .. +0.0055m)
        th_start = 0.004
        th_end = th_belly * (0.78 if stage == 0 else (0.83 if stage == 2 else 0.82))
        n_steps = 88 if stage == 0 else (112 if stage == 2 else 128)
        pts, nrms, hws = [], [], []
        for idx in range(n_steps + 1):
            u = idx / n_steps
            th = th_start + (th_end - th_start) * u
            ph = phase + dir_sign * (2.0 * math.pi * turns * u)
            pts.append(surf(th, ph))
            nrms.append(surf_nrm(th, ph))
            taper_in = 0.68 + 0.32 * min(1.0, u / 0.14)
            if stage == 0:
                taper_out = 1.0 - 0.35 * max(0.0, (u - 0.92) / 0.08)
            else:
                taper_out = 1.0 - 0.55 * max(0.0, (u - 0.90) / 0.10)
            hws.append(hw_stripe * taper_in * taper_out)

        rings = []
        for idx in range(len(pts)):
            p = pts[idx]
            n = nrms[idx]
            tan_raw = pts[min(idx + 1, len(pts) - 1)] - pts[max(idx - 1, 0)]
            tan = (tan_raw - n * tan_raw.dot(n))
            if tan.length < 1e-6:
                tan = e1
            else:
                tan.normalize()
            b = tan.cross(n).normalized()
            hw = hws[idx]
            # Order (-B,+N), (+B,+N), (+B,-N), (-B,-N) ensures outward +N face winding
            rings.append([
                p - b * (hw * 0.86) + n * 0.0055,
                p + b * (hw * 0.86) + n * 0.0055,
                p + b * (hw * 1.02) - n * 0.0080,
                p - b * (hw * 1.02) - n * 0.0080,
            ])
        part.loft(rings, pal_swirl, closed=True, cap_start=pal_swirl, cap_end=pal_swirl)

    def _boxing_mitten(part, wr, fwd, side, g_r, pal_glove, pal_cuff, heavy=False):
        """Sculpted 2-part white boxing mitten with flared cuff, beveled palm, and tucked opposing thumb."""
        fwd_n = fwd.normalized()
        # Consistent inward-forward-upward axis so thumb silhouettes cleanly in front & 3/4 views
        in_raw = Vector((-side * 0.88, -0.22, 0.42)).normalized()
        in_dir = (in_raw - fwd_n * in_raw.dot(fwd_n))
        in_dir = in_dir.normalized() if in_dir.length > 1e-4 else Vector((-side, 0.0, 0.0))
        palm_n = (fwd_n.cross(in_dir) * (-side)).normalized()

        # Flared padded wrist cuff gripping forearm cleanly with visible collar step
        with mat_slot(part, "matte"):
            cuff_pts = [
                wr - fwd_n * (g_r * 0.36),
                wr - fwd_n * (g_r * 0.14),
                wr + fwd_n * (g_r * 0.08),
                wr + fwd_n * (g_r * 0.24),
            ]
            cuff_rads = [
                (g_r * 0.48, g_r * 0.46),
                (g_r * 0.80, g_r * 0.74),
                (g_r * 0.86, g_r * 0.78),
                (g_r * 0.62, g_r * 0.56),
            ]
            catmull_tube(part, cuff_pts, cuff_rads, segs=12, samples=1, pal_fn=pal_cuff, cap_start=pal_cuff, cap_end=pal_cuff, up_hint=palm_n)

        # Solid padded boxing-glove body (cupped palm curve, broad rounded knuckle dome)
        with mat_slot(part, "gloss" if heavy else "body"):
            if heavy:
                glove_prof = [
                    (0.14, 0.00, 0.60, 0.50),
                    (0.32, 0.02, 0.96, 0.78),
                    (0.58, 0.05, 1.12, 0.90),
                    (0.88, 0.06, 1.12, 0.92),
                    (1.16, 0.07, 1.00, 0.80),
                    (1.36, 0.08, 0.76, 0.60),
                    (1.50, 0.08, 0.48, 0.36),
                    (1.58, 0.08, 0.22, 0.16),
                ]
            else:
                glove_prof = [
                    (0.14, 0.00, 0.58, 0.48),
                    (0.32, 0.02, 0.92, 0.76),
                    (0.58, 0.04, 1.08, 0.88),
                    (0.88, 0.06, 1.10, 0.90),
                    (1.16, 0.07, 0.98, 0.80),
                    (1.36, 0.07, 0.76, 0.60),
                    (1.50, 0.08, 0.48, 0.38),
                    (1.58, 0.08, 0.22, 0.16),
                ]
            g_rings = [
                core.axis_ring(wr + fwd_n * (g_r * d_f) + palm_n * (g_r * p_off), in_dir, palm_n, g_r * rw, g_r * rh, 12 if heavy else 16)
                for d_f, p_off, rw, rh in glove_prof
            ]
            part.loft(g_rings, pal_glove, closed=True, cap_start=pal_glove, cap_end=pal_glove)

            if heavy:
                # Crisp heavyweight faceted knuckle-pad ridge + bold finger-mitten fold across striking crown
                kn_pts = [
                    wr + fwd_n * (g_r * 1.18) - in_dir * (g_r * 0.58) + palm_n * (g_r * 0.22),
                    wr + fwd_n * (g_r * 1.38) + palm_n * (g_r * 0.28),
                    wr + fwd_n * (g_r * 1.18) + in_dir * (g_r * 0.58) + palm_n * (g_r * 0.22),
                ]
                catmull_tube(
                    part,
                    kn_pts,
                    [(g_r * 0.30, g_r * 0.25), (g_r * 0.38, g_r * 0.32), (g_r * 0.30, g_r * 0.25)],
                    segs=10,
                    samples=1,
                    pal_fn=pal_glove,
                    cap_start=pal_glove,
                    cap_end=pal_glove,
                    up_hint=palm_n,
                )

            # Distinct opposing boxing-glove thumb projecting clearly inward-upward on inner edge
            th_mul = 1.12 if heavy else 1.28
            th_up = 0.0 if heavy else 0.16
            th_pts = [
                wr + fwd_n * (g_r * 0.20) + in_dir * (g_r * 0.62 * th_mul) + palm_n * (g_r * (0.06 + th_up)),
                wr + fwd_n * (g_r * 0.50) + in_dir * (g_r * 1.16 * th_mul) + palm_n * (g_r * (0.16 + th_up * 1.4)),
                wr + fwd_n * (g_r * 0.88) + in_dir * (g_r * 1.14 * th_mul) + palm_n * (g_r * (0.14 + th_up * 1.2)),
                wr + fwd_n * (g_r * 1.14) + in_dir * (g_r * 0.78 * th_mul) + palm_n * (g_r * (0.05 + th_up * 0.6)),
            ]
            th_rads = [(g_r * 0.36 * th_mul, g_r * 0.32 * th_mul), (g_r * 0.42 * th_mul, g_r * 0.36 * th_mul), (g_r * 0.36 * th_mul, g_r * 0.31 * th_mul), (g_r * 0.24 * th_mul, g_r * 0.20 * th_mul)]
            catmull_tube(part, th_pts, th_rads, segs=10, samples=2, pal_fn=pal_glove, cap_start=pal_glove, cap_end=pal_glove, up_hint=palm_n)

    # ------------------------------------------------------------------ crisp low-poly body + symmetric white belly + 3D spiral
    body.tag = "body"
    ths = belly_thetas(th_b, 18 if stage == 0 else (20 if stage == 1 else 16), 12 if stage in (0, 1) else 10)
    with mat_slot(body, "gloss" if stage == 1 else "matte"):
        def _body_pal(th, _ph, _dth=0, _dph=0):
            if th <= th_b:
                if stage == 1:
                    body.mat_kind = "body"
                return white
            if stage == 1:
                body.mat_kind = "gloss"
            return blue

        pole_sphere(body, body_c, body_r, tilt, ths, 44 if stage in (0, 2) else 56, _body_pal, tag="body")
        if stage == 1:
            body.mat_kind = "matte"
        turns = (2.25, 2.45, 2.18)[stage]
        hw_stripe = (0.0205, 0.0165, 0.0245)[stage]
        dir_sign = -1.0
        phase = (0.40, 1.25, 1.48)[stage]
        _sculpt_belly_spiral(body, body_c, body_r, tilt, th_b, turns, swirl_pal, hw_stripe, dir_sign=dir_sign, phase=phase)

        if stage >= 1:
            with mat_slot(body, "gloss" if stage == 1 else "matte"):
                nb_z = body_c[2] + body_r[2] * (0.28 if stage == 2 else 0.58)
                nb_rx = body_r[0] * (0.52 if stage == 2 else 0.68)
                nb_ry = body_r[1] * (0.50 if stage == 2 else 0.66)
                neck_bridge(
                    body,
                    (body_c[0], body_c[1] - 0.008, nb_z),
                    nb_rx,
                    nb_ry,
                    head_c,
                    None,
                    blue,
                    segs=16 if stage == 1 else 14,
                    head_r=head_r,
                )

        if stage == 2:
            # Heroic wide-shouldered heavyweight amphibian brawler: broad deltoid-trapezius slopes + thick upper chest + lat mass
            for side in (1, -1):
                trap_pts = [
                    Vector((0.125 * side, 0.010, 0.665)),
                    Vector((0.280 * side, 0.004, 0.625)),
                    Vector((0.445 * side, -0.012, 0.578)),
                ]
                catmull_tube(
                    body,
                    trap_pts,
                    [(0.132, 0.118), (0.165, 0.146), (0.168, 0.148)],
                    segs=12,
                    samples=2,
                    pal_fn=blue,
                    cap_start=blue,
                    cap_end=blue,
                    up_hint=Vector((0.0, 0.0, 1.0)),
                )
                # Broad upper pectoral / shoulder shelf cleanly above white belly rim
                body.sphere((0.255 * side, -0.068, 0.572), 0.168, 0.148, 0.122, blue, segs=12, rings=6)
                # Thick dorsal latissimus wedge for imposing V-taper silhouette
                body.sphere((0.255 * side, 0.110, 0.505), 0.175, 0.150, 0.160, blue, segs=12, rings=7)

    # ------------------------------------------------------------------ stage-specific head details (zero face clip!)
    hx, hy, hz = head_c
    hr = head_r
    if stage == 0:
        # Adorable plump oval pink tadpole lips cleanly below Joe's chin & above belly swirl
        with mat_slot(body, "gloss"):
            lip_y = -0.278
            lip_z = 0.422
            body.sphere((0.0, lip_y, lip_z), 0.044, 0.026, 0.024, "pink", segs=16, rings=8)
            body.sphere((0.0, lip_y - 0.021, lip_z - 0.001), 0.018, 0.008, 0.008, "pink_dk", segs=10, rings=5)
    elif stage == 1:
        with mat_slot(body, "gloss"):
            # Smooth rounded frog eye-domes blending organically into upper crown
            for side in (1, -1):
                dome_pts = [
                    Vector((hx + 0.040 * side, hy - 0.046, hz + hr[2] * 0.56)),
                    Vector((hx + 0.078 * side, hy - 0.014, hz + hr[2] * 0.65)),
                    Vector((hx + 0.104 * side, hy + 0.044, hz + hr[2] * 0.42)),
                ]
                catmull_tube(
                    body,
                    dome_pts,
                    [(0.044, 0.036), (0.064, 0.052), (0.046, 0.038)],
                    segs=14,
                    samples=4,
                    pal_fn=blue,
                    cap_start=blue,
                    cap_end=blue,
                    up_hint=Vector((0.0, -0.3, 1.0)),
                )
    else:
        with mat_slot(body, "matte"):
            # Fierce angled V-furrowed supraorbital blue brow ridge cleanly above Joe's face + muscular eye-bosses
            # Solid central glabella keystone bridging left/right brow cleanly with zero hairline notch
            body.sphere((hx, hy - hr[1] * 0.72, hz + hr[2] * 0.56), 0.048, 0.044, 0.036, blue, segs=10, rings=6)
            for side in (1, -1):
                brow_ridge_pts = [
                    Vector((hx + 0.000 * side, hy - hr[1] * 0.84, hz + hr[2] * 0.54)),
                    Vector((hx + 0.072 * side, hy - hr[1] * 0.74, hz + hr[2] * 0.64)),
                    Vector((hx + 0.142 * side, hy - hr[1] * 0.40, hz + hr[2] * 0.72)),
                    Vector((hx + 0.156 * side, hy + hr[1] * 0.05, hz + hr[2] * 0.56)),
                ]
                catmull_tube(
                    body,
                    brow_ridge_pts,
                    [(0.034, 0.024), (0.046, 0.032), (0.054, 0.038), (0.040, 0.028)],
                    segs=10,
                    samples=2,
                    pal_fn=blue,
                    cap_start=blue,
                    cap_end=blue,
                    up_hint=Vector((0.0, -0.35, 1.0)),
                )
                # Muscular amphibian eye-boss domes seated cleanly behind brow (zero top spike in side view!)
                body.sphere((hx + 0.108 * side, hy - 0.008, hz + hr[2] * 0.66), 0.058, 0.068, 0.048, blue, segs=10, rings=6)

    # ------------------------------------------------------------------ legs & rounded frog feet
    leg_specs = [
        # hip_x, hip_z, ank_y, r_hip, r_ank, foot (w, l, h)
        (0.136, 0.160, -0.072, 0.074, 0.056, (0.146, 0.184, 0.062)),
        (0.168, 0.210, -0.095, 0.106, 0.068, (0.205, 0.275, 0.078)),
        (0.262, 0.236, -0.102, 0.154, 0.106, (0.272, 0.324, 0.098)),
    ][stage]
    hip_x, hip_z, ank_y, r_hip, r_ank, foot = leg_specs
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        sx = hip_x * side
        with mat_slot(body, "gloss" if stage == 1 else "matte"):
            body.sphere((sx * 0.90, 0.0, hip_z + 0.01), r_hip * 1.15, r_hip * 1.16, r_hip * 1.02, blue, segs=10 if stage == 0 else 12, rings=6)
        body.tag = tag
        hip_p = Vector((sx * 0.90, 0.0, hip_z + 0.01))
        if stage == 0:
            knee_p = Vector((sx * 1.05, ank_y * 0.60, hip_z * 0.56))
            ank_p = Vector((sx * 1.08, ank_y, foot[2] * 0.70))
            leg_pts = [hip_p, knee_p, ank_p]
            leg_rads = [(r_hip * 1.05, r_hip * 1.08), ((r_hip + r_ank) * 0.52, (r_hip + r_ank) * 0.54), (r_ank, r_ank * 1.04)]
            leg_segs = 10
        else:
            splay = 1.24 if stage == 2 else 1.22
            thigh_p = Vector((sx * 1.10, ank_y * 0.35, hip_z * 0.74))
            knee_p = Vector((sx * splay, ank_y * 0.65, hip_z * 0.50))
            ank_p = Vector((sx * (splay - 0.03), ank_y, foot[2] * 0.68))
            leg_pts = [hip_p, thigh_p, knee_p, ank_p]
            leg_rads = [
                (r_hip * 1.06, r_hip * 1.08),
                (r_hip * 1.04, r_hip * 1.08),
                ((r_hip + r_ank) * 0.52, (r_hip + r_ank) * 0.54),
                (r_ank, r_ank * 1.02),
            ]
            leg_segs = 12
        with mat_slot(body, "gloss" if stage == 1 else "matte"):
            catmull_tube(
                body,
                leg_pts,
                leg_rads,
                segs=leg_segs,
                samples=2,
                pal_fn=blue,
                cap_start=blue,
                cap_end=blue,
                up_hint=Vector((0.0, -1.0, 0.0)),
            )
            if stage == 2:
                body.sphere(tuple(thigh_p + Vector((0.014 * side, -0.015, 0.010))), r_hip * 1.06, r_hip * 1.02, r_hip * 0.96, blue, segs=10, rings=6)
            if stage == 0:
                fx, fy = ank_p.x, ank_y - foot[1] * 0.14
                _frog_foot(body, fx, fy, side, foot[0], foot[1], foot[2], blue, "dark", yaw_deg=14.0)
            else:
                fx, fy = ank_p.x, ank_y - foot[1] * 0.18
                _frog_foot(body, fx, fy, side, foot[0], foot[1], foot[2], blue, "poly_dark", yaw_deg=18.0 if stage == 2 else 16.0)

    # ------------------------------------------------------------------ muscular bent arms + white boxing mittens/gloves
    arm_bones = (((0.3, 0.0, 0.4), (0.4, -0.2, 0.4)), ((-0.3, 0.0, 0.4), (-0.4, -0.2, 0.4)))
    if stage >= 1:
        if stage == 1:
            armL = [Vector((0.26, -0.01, 0.51)), Vector((0.39, -0.03, 0.52)), Vector((0.52, -0.10, 0.48)), Vector((0.45, -0.26, 0.61))]
            armR = [Vector((-0.26, -0.01, 0.50)), Vector((-0.39, -0.03, 0.50)), Vector((-0.52, -0.09, 0.43)), Vector((-0.45, -0.27, 0.49))]
            rad = [(0.084, 0.080), (0.082, 0.078), (0.070, 0.066), (0.056, 0.054)]
            g_r = 0.148
        else:
            armL = [Vector((0.36, 0.00, 0.585)), Vector((0.49, -0.015, 0.580)), Vector((0.70, -0.085, 0.455)), Vector((0.56, -0.340, 0.575))]
            armR = [Vector((-0.36, 0.00, 0.585)), Vector((-0.49, -0.015, 0.580)), Vector((-0.70, -0.075, 0.425)), Vector((-0.57, -0.350, 0.480))]
            rad = [(0.158, 0.150), (0.172, 0.162), (0.142, 0.134), (0.114, 0.108)]
            g_r = 0.194
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            sh_in, sh, el, wr = armL if side == 1 else armR
            body.tag = "body"
            with mat_slot(body, "gloss" if stage == 1 else "matte"):
                body.sphere(sh, rad[1][0] * 1.18, rad[1][1] * 1.14, rad[1][1] * 1.10, blue, segs=12, rings=7)
            body.tag = tag
            with mat_slot(body, "gloss" if stage == 1 else "matte"):
                catmull_tube(body, [sh_in, sh, el, wr], rad, segs=12, samples=3, pal_fn=blue, cap_start=blue, cap_end=blue)
                if stage == 2:
                    body.sphere(el * 0.48 + sh * 0.52 + Vector((0.0, -0.025, 0.045)), 0.134, 0.126, 0.126, blue, segs=10, rings=6)
            # Angle the boxing glove slightly inward toward guard centerline so cuff + fist + thumb silhouette clearly
            inward_tilt = Vector((-0.14 * side, -0.18, 0.02)) if stage == 1 else Vector((-0.24 * side, -0.10, 0.05))
            fwd = ((wr - el).normalized() + inward_tilt).normalized()
            _boxing_mitten(body, wr, fwd, side, g_r, glove_pal, "cuff", heavy=(stage == 2))
        arm_bones = (
            ((armL[1].x, armL[1].y, armL[1].z), (armL[3].x, armL[3].y, armL[3].z)),
            ((armR[1].x, armR[1].y, armR[1].z), (armR[3].x, armR[3].y, armR[3].z)),
        )

    # ------------------------------------------------------------------ Poliwag lush S-curved wavy translucent ribbon tail (stage 0)
    if stage == 0:
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.0, 0.265, 0.285), 0.072, 0.078, 0.068, blue, segs=12, rings=6)
        body.tag = "tail"
        ctrl = [
            Vector((0.0, 0.255, 0.285)),
            Vector((0.11, 0.410, 0.275)),
            Vector((0.25, 0.555, 0.285)),
            Vector((0.39, 0.680, 0.310)),
            Vector((0.46, 0.785, 0.345)),
            Vector((0.45, 0.870, 0.378)),
        ]
        # Lush flowing S-curved wavy translucent-blue ribbon fin with rounded paddle tip visible in front & 3/4
        fin_thick = [0.020, 0.014, 0.010, 0.008, 0.006, 0.003]
        fin_height = [0.044, 0.100, 0.145, 0.160, 0.115, 0.032]
        n_fin_samples = 5
        max_fin_k = (len(ctrl) - 1) * n_fin_samples - 1
        with mat_slot(body, "gloss"):
            catmull_tube(
                body,
                ctrl,
                [(t, h) for t, h in zip(fin_thick, fin_height)],
                segs=12,
                samples=n_fin_samples,
                pal_fn=lambda k, i: "poly_fin_edge" if (i in (2, 3, 8, 9) or k >= max_fin_k - 1) else ("poly_fin2" if i in (0, 5, 6, 11) else "poly_fin"),
                cap_start="poly_fin",
                cap_end="poly_fin_edge",
                up_hint=Vector((0.0, 0.0, 1.0)),
            )
        with mat_slot(body, "matte"):
            # Tapered royal/navy inner tail spine running smoothly inside the S-curve center
            catmull_tube(
                body,
                ctrl[:5],
                [(0.045, 0.043), (0.030, 0.028), (0.020, 0.019), (0.012, 0.011), (0.005, 0.005)],
                segs=10,
                samples=3,
                pal_fn=lambda k, _tot: "dark" if k >= 8 else blue,
                cap_start=blue,
                cap_end="dark",
                up_hint=Vector((0.0, 0.0, 1.0)),
            )
        tail_a, tail_b = (0.0, 0.255, 0.285), (0.45, 0.80, 0.35)
    else:
        body.tag = "tail"
        bc = body_c
        dz_n = -0.07 / body_r[2]
        y_surf = bc[1] + body_r[1] * math.sqrt(max(0.1, 1.0 - dz_n * dz_n))
        with mat_slot(body, "matte"):
            body.sphere((0.0, y_surf + 0.010, bc[2] - 0.07), 0.040, 0.038, 0.036, blue, segs=10, rings=6)
        tail_a, tail_b = (0.0, y_surf - 0.012, bc[2] - 0.07), (0.0, y_surf + 0.055, bc[2] - 0.07)

    top_z = body_c[2] + body_r[2] * 0.7
    if stage == 0:
        arm_bones = (((0.22, 0.0, 0.38), (0.26, -0.05, 0.30)), ((-0.22, 0.0, 0.38), (-0.26, -0.05, 0.30)))
    bones = bone_set(
        hip_z,
        top_z,
        head_c,
        head_c[2] + head_r[2],
        tail_a,
        tail_b,
        arm_bones[0],
        arm_bones[1],
        ((hip_x, 0.0, hip_z), (hip_x, ank_y, 0.03)),
        ((-hip_x, 0.0, hip_z), (-hip_x, ank_y, 0.03)),
        body_y=body_c[1] - 0.04,
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# ======================================================================================
# MANKEY / PRIMEAPE
# ======================================================================================
def _soft_fur_tuft(part, base, direction, length, radius, pal, segs=7):
    """Smooth, plush tapered fur tuft (rounded cone, never a stiff flat needle)."""
    b = Vector(base)
    d = Vector(direction).normalized()
    tip = b + d * length
    part.cone(tuple(b), tuple(tip), (radius, radius * 0.88), pal, segs=segs, r_tip=radius * 0.20)
    part.sphere(tuple(tip), radius * 0.22, radius * 0.22, radius * 0.22, pal, segs=6, rings=4)


def build_mankey_v34(spec: dict):
    # Feisty shaggy radial-tufted Gen-1 Mankey pig-monkey fighter:
    # plump faceted cream-beige furball with plush layered fur tufts hugging the body contour,
    # bold triangular brown-rimmed pink-lined ears deeply seated, upturned pink pig-snout cleanly seated below Joe's chin,
    # muscular cream-to-brown martial-arts arms with ruffled cream cuffs & chunky 3-toed dark-brown fists,
    # gripping primate feet with 3 toes + opposable inner hallux, and a long lively upward-curling brown-tipped tail.
    bc = (0.0, -0.008, 0.464)
    br = (0.264, 0.234, 0.242)
    head_c = (0.0, -0.048, 0.478)
    flush_r = (0.224, 0.210, 0.204)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "band": "#5c3b28",
            "fur_sh": "#d6be96",
            "snout": "#eba099",
            "snout_dk": "#b5645f",
            "claw": "#f3e9d6",
        },
        face_mode="flush",
        flush_c=head_c,
        flush_r=flush_r,
        flush_scale=(0.68, 0.64),
        flush_tag="body",
        flush_protrude=0.015,
    )

    def _mankey_lock(base, mid, tip, w_base, w_mid, thick, pal_b="main", pal_t="hi", up_h=V(0.0, 0.0, 1.0)):
        """Plush faceted layered shaggy fur lock hugging the furball silhouette."""
        b, m, t = Vector(base), Vector(mid), Vector(tip)
        ctrl = m * 2.0 - (b + t) * 0.5
        pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in (0.0, 0.26, 0.54, 0.80, 1.0)]
        widths = [w_base, w_base * 0.50 + w_mid * 0.54, w_mid, w_mid * 0.62, max(0.014, w_mid * 0.20)]
        thicks = [thick, thick * 0.92, thick * 0.80, thick * 0.54, max(0.010, thick * 0.20)]
        rings = []
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, 4)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, up_h)
            hw, ht = widths[i] * 0.5, thicks[i] * 0.5
            rings.append([
                p + u * hw - v * (ht * 0.08),
                p + u * (hw * 0.45) + v * (ht * 0.50),
                p + v * (ht * 0.96),
                p - u * (hw * 0.45) + v * (ht * 0.50),
                p - u * hw - v * (ht * 0.08),
                p - v * (ht * 0.64),
            ])
        body.loft(rings, lambda k, _i: pal_t if k >= 2 else pal_b, closed=True, cap_start=pal_b, cap_end=pal_t)

    def _mankey_fist(wrist, fwd, side, r, pal_f="dark"):
        """Chunky dark-brown 3-toed primate fist with curled fingers and tucked opposable thumb."""
        fwd_n = Vector(fwd).normalized()
        up_ref = Vector((0.0, -1.0, 0.0)) if abs(fwd_n.z) > 0.90 else Vector((0.0, 0.0, 1.0))
        lat = fwd_n.cross(up_ref).normalized()
        up_n = lat.cross(fwd_n).normalized()
        w = Vector(wrist)
        prof = [
            (0.04, 0.68, 0.62),
            (0.34, 1.06, 0.94),
            (0.72, 1.12, 0.96),
            (1.06, 0.92, 0.78),
            (1.26, 0.54, 0.42),
        ]
        f_rings = [core.axis_ring(w + fwd_n * (r * d_f), lat, up_n, r * rw, r * rh, 10) for d_f, rw, rh in prof]
        body.loft(f_rings, pal_f, closed=True, cap_start=pal_f, cap_end=pal_f)
        # 3 chunky sculpted curled primate fingers across the fist crown
        for i in range(3):
            fr = (i - 1.0)
            f0 = w + fwd_n * (r * 0.86) + lat * (fr * r * 0.60) + up_n * (r * 0.24)
            f1 = w + fwd_n * (r * 1.18) + lat * (fr * r * 0.54) - up_n * (r * 0.06)
            f2 = w + fwd_n * (r * 0.92) + lat * (fr * r * 0.46) - up_n * (r * 0.34)
            body.sphere(f0, r * 0.34, r * 0.34, r * 0.32, pal_f, segs=6, rings=4)
            catmull_tube(body, [f0, f1, f2], [(r * 0.30, r * 0.28), (r * 0.32, r * 0.28), (r * 0.22, r * 0.20)], segs=7, samples=1, pal_fn=pal_f, cap_start=pal_f, cap_end=pal_f, up_hint=up_n)
        in_dir = Vector((-side * 0.85, 0.0, 0.52)).normalized()
        in_dir = (in_dir - fwd_n * in_dir.dot(fwd_n))
        in_dir = in_dir.normalized() if in_dir.length > 1e-4 else -lat * side
        th_pts = [
            w + fwd_n * (r * 0.32) + in_dir * (r * 0.52),
            w + fwd_n * (r * 0.70) + in_dir * (r * 0.92) + up_n * (r * 0.12),
            w + fwd_n * (r * 0.98) + in_dir * (r * 0.68) + up_n * (r * 0.04),
        ]
        catmull_tube(body, th_pts, [(r * 0.32, r * 0.28), (r * 0.34, r * 0.30), (r * 0.24, r * 0.20)], segs=7, samples=1, pal_fn=pal_f, cap_start=pal_f, cap_end=pal_f, up_hint=up_n)

    body.tag = "body"
    with mat_slot(body, "matte"):
        # Plush faceted cream-beige furball body
        body.sphere(bc, br[0], br[1], br[2], "main", segs=22, rings=12)

        # Iconic upturned pink pig snout cleanly seated right against Joe's chin (chin bottom at z~0.382, y~-0.246 -> zero gap!)
        body.sphere((0.0, -0.208, 0.366), 0.068, 0.044, 0.038, "main", segs=12, rings=6)
        snout_c = V(0.0, -0.242, 0.362)
        body.sphere(snout_c, 0.048, 0.028, 0.027, "snout", segs=12, rings=6)
        body.sphere(snout_c + V(0.0, -0.016, 0.006), 0.038, 0.014, 0.022, "snout", segs=10, rings=5)
        for side in (1, -1):
            body.sphere((0.014 * side, snout_c.y - 0.026, snout_c.z + 0.008), 0.0072, 0.0070, 0.0095, "snout_dk", segs=6, rings=4)

        # Layered low-poly fur tufts hugging the plump round body contour (cheeks, flanks, crown, back)
        for side in (1, -1):
            for z_off, y_off, d_mid, d_tip, wb, wm, thk, pk_t in (
                (0.145, -0.036, V(0.056 * side, 0.022, 0.050), V(0.094 * side, 0.052, 0.086), 0.142, 0.122, 0.074, "hi"),
                (0.072, -0.048, V(0.074 * side, 0.020, 0.018), V(0.120 * side, 0.050, 0.028), 0.154, 0.130, 0.080, "hi"),
                (-0.014, -0.044, V(0.070 * side, 0.024, -0.016), V(0.114 * side, 0.056, -0.034), 0.146, 0.124, 0.074, "main"),
                (-0.096, -0.016, V(0.054 * side, 0.034, -0.042), V(0.090 * side, 0.068, -0.074), 0.132, 0.110, 0.066, "fur_sh"),
                (0.088, 0.072, V(0.048 * side, 0.054, 0.024), V(0.074 * side, 0.086, 0.032), 0.144, 0.124, 0.074, "main"),
                (-0.022, 0.082, V(0.046 * side, 0.060, -0.014), V(0.072 * side, 0.092, -0.032), 0.138, 0.118, 0.070, "fur_sh"),
            ):
                b_p = V(br[0] * 0.68 * side, bc[1] + y_off, bc[2] + z_off)
                _mankey_lock(b_p, b_p + d_mid, b_p + d_tip, wb, wm, thk, "main", pk_t)

        # Feisty tousled crown crest fur tufts hugging upper skull cleanly above Joe's forehead
        for sx, sy, dz_off, dx_tilt, len_z, w_c in (
            (-0.104, 0.016, -0.010, -0.062, 0.094, 0.114),
            (-0.048, 0.002, 0.008, -0.026, 0.122, 0.124),
            (0.002, -0.006, 0.016, 0.010, 0.136, 0.128),
            (0.052, 0.006, 0.004, 0.038, 0.116, 0.120),
            (0.106, 0.018, -0.012, 0.066, 0.092, 0.112),
            (-0.058, 0.072, 0.004, -0.034, 0.110, 0.120),
            (0.058, 0.072, 0.004, 0.034, 0.110, 0.120),
        ):
            b_p = V(sx, bc[1] + sy, bc[2] + br[2] * 0.66 + dz_off)
            m_p = b_p + V(dx_tilt * 0.5, 0.034, len_z * 0.58)
            t_p = b_p + V(dx_tilt, 0.074, len_z)
            _mankey_lock(b_p, m_p, t_p, w_c, w_c * 0.88, w_c * 0.68, "main", "hi", up_h=V(0.0, -1.0, 0.25))

        # Plush hugging back ruff tufts (smooth contour in side view, zero thin spiky projections)
        for ang_deg, z_off, length, w_b in (
            (-42, 0.078, 0.066, 0.138),
            (0, 0.096, 0.072, 0.146),
            (42, 0.078, 0.066, 0.138),
            (-24, -0.032, 0.064, 0.134),
            (24, -0.032, 0.064, 0.134),
            (0, -0.096, 0.062, 0.130),
        ):
            a = math.radians(ang_deg)
            b_p = V(math.sin(a) * br[0] * 0.72, bc[1] + math.cos(a) * br[1] * 0.72, bc[2] + z_off)
            d_out = V(math.sin(a) * 0.55, math.cos(a) * 0.62, -0.35).normalized()
            _mankey_lock(b_p, b_p + d_out * (length * 0.54), b_p + d_out * length, w_b, w_b * 0.86, w_b * 0.62, "main", "fur_sh")

        # Bold triangular brown-rimmed pink-lined ears deeply seated in the upper skull
        for side in (1, -1):
            b_ear = V(0.108 * side, bc[1] + 0.002, bc[2] + br[2] * 0.46)
            m_ear = V(0.242 * side, bc[1] + 0.010, bc[2] + br[2] * 0.46 + 0.105)
            t_ear = V(0.342 * side, bc[1] + 0.018, bc[2] + br[2] * 0.46 + 0.198)
            curved_blade(body, b_ear, m_ear, t_ear, 0.168, 0.116, 0.056, "dark", "dark", up_hint=V(0.0, -1.0, 0.18))
            curved_blade(
                body,
                b_ear + V(0.012 * side, -0.018, 0.006),
                m_ear + V(-0.004 * side, -0.019, -0.004),
                t_ear + V(-0.032 * side, -0.012, -0.042),
                0.104,
                0.066,
                0.022,
                "inner",
                "inner",
                up_hint=V(0.0, -1.0, 0.18),
            )

    # Muscular fighting-stance cream-to-brown martial-arts arms with ruffled cream cuffs & chunky 3-toed fists
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh_in = V(br[0] * 0.62 * side, -0.015, bc[2] + 0.034)
        sh = V(br[0] * 0.88 * side, -0.024, bc[2] + 0.034)
        body.sphere(sh, 0.072, 0.066, 0.066, "main", segs=10, rings=5)

        body.tag = tag
        if side == 1:
            el = V((br[0] + 0.178) * side, -0.075, bc[2] + 0.032)
            fa = V((br[0] + 0.215) * side, -0.175, bc[2] + 0.098)
            wr = V((br[0] + 0.165) * side, -0.252, bc[2] + 0.168)
        else:
            el = V((br[0] + 0.148) * side, -0.078, bc[2] - 0.064)
            fa = V((br[0] + 0.156) * side, -0.185, bc[2] + 0.010)
            wr = V((br[0] + 0.102) * side, -0.265, bc[2] + 0.078)

        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_in, sh, el, fa, wr],
                [(0.062, 0.060), (0.066, 0.062), (0.052, 0.050), (0.056, 0.054), (0.044, 0.044)],
                segs=10,
                samples=2,
                pal_fn=lambda k, _i: "dark" if k >= 5 else "main",
                cap_start="main",
                cap_end="dark",
            )
            fwd = (wr - fa).normalized()
            cuff_c = fa.lerp(wr, 0.36)
            # Ruffled cream fur cuff at cream-to-brown forearm transition
            up_c = Vector((0.0, -1.0, 0.0)) if abs(fwd.z) > 0.9 else Vector((0.0, 0.0, 1.0))
            u_c, v_c = core.ortho_frame(fwd, up_c)
            cuff_rings = [
                core.axis_ring(cuff_c - fwd * 0.020, u_c, v_c, 0.054, 0.054, 10),
                core.axis_ring(cuff_c, u_c, v_c, 0.066, 0.066, 10),
                core.axis_ring(cuff_c + fwd * 0.020, u_c, v_c, 0.050, 0.050, 10),
            ]
            body.loft(cuff_rings, "hi", closed=True, cap_start="hi", cap_end="dark")
            _mankey_fist(wr + fwd * 0.008, fwd, side, 0.066, pal_f="dark")

    # Muscular fighting-stance cream-to-brown legs with ruffled ankle cuffs & 3-toed primate feet
    leg_z, leg_x = 0.236, 0.162
    thigh_r, calf_r, ank_r = 0.082, 0.060, 0.044
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hip_p = V(leg_x * 0.84 * side, 0.005, leg_z + 0.038)
        body.sphere(hip_p, thigh_r * 1.14, thigh_r * 1.12, thigh_r * 1.06, "main", segs=10, rings=5)
        body.tag = tag
        thigh_p = V(leg_x * 1.00 * side, -0.026, leg_z * 0.72)
        knee_p = V(leg_x * 1.06 * side, -0.058, leg_z * 0.48)
        calf_p = V(leg_x * 1.02 * side, 0.008, leg_z * 0.28)
        ank_p = V(leg_x * 1.00 * side, -0.018, 0.046)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hip_p, thigh_p, knee_p, calf_p, ank_p],
                [
                    (thigh_r * 0.98, thigh_r * 0.94),
                    (thigh_r * 1.00, thigh_r * 0.96),
                    (calf_r * 0.96, calf_r * 0.92),
                    (calf_r * 1.06, calf_r * 1.02),
                    (ank_r, ank_r * 0.96),
                ],
                segs=10,
                samples=2,
                pal_fn=lambda k, _i: "dark" if k >= 5 else "main",
                cap_start="main",
                cap_end="dark",
            )
            body.rounded_belt_or_collar((leg_x * 1.00 * side, -0.016, 0.088), 0.062, 0.062, 0.034, "hi", "main", segs=10)
            # Chunky grounded primate foot + 2 main forward toes + 1 opposable inner hallux toe = 3-toed primate foot
            foot_c = V(leg_x * 1.00 * side, -0.052, 0.0)
            f_rings = [
                core.ellipse_ring(foot_c.x, foot_c.y, 0.002, 0.056, 0.080, 10),
                core.ellipse_ring(foot_c.x, foot_c.y - 0.005, 0.026, 0.062, 0.086, 10),
                core.ellipse_ring(foot_c.x, foot_c.y + 0.008, 0.050, 0.044, 0.058, 10),
            ]
            body.loft(f_rings, "dark", closed=True, cap_start="dark", cap_end="dark")
            for frac in (-0.32, 0.32):
                tb = V(foot_c.x + frac * 0.062, foot_c.y - 0.068, 0.022)
                tm = V(foot_c.x + frac * 0.072, foot_c.y - 0.106, 0.018)
                tt = V(foot_c.x + frac * 0.078, foot_c.y - 0.132, 0.014)
                catmull_tube(body, [tb, tm, tt], [(0.024, 0.021), (0.020, 0.018), (0.012, 0.011)], segs=7, samples=1, pal_fn="dark", cap_start="dark", cap_end="dark")
            # Opposable inner gripping monkey hallux toe
            toe_base = V(foot_c.x - 0.042 * side, -0.052, 0.022)
            toe_mid = V(foot_c.x - 0.074 * side, -0.082, 0.018)
            toe_tip = V(foot_c.x - 0.092 * side, -0.102, 0.014)
            catmull_tube(body, [toe_base, toe_mid, toe_tip], [(0.024, 0.021), (0.020, 0.018), (0.012, 0.011)], segs=7, samples=1, pal_fn="dark", cap_start="dark", cap_end="dark")

    # Long lively upward-curling brown-tipped monkey tail sweeping visibly in both front & 3/4 views
    body.tag = "tail"
    tail_pts = [
        V(0.0, 0.145, 0.355),
        V(-0.175, 0.330, 0.440),
        V(-0.355, 0.415, 0.625),
        V(-0.395, 0.365, 0.835),
        V(-0.295, 0.275, 0.905),
        V(-0.220, 0.285, 0.820),
    ]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            tail_pts,
            [(0.050, 0.050), (0.042, 0.042), (0.036, 0.036), (0.030, 0.030), (0.025, 0.025), (0.017, 0.017)],
            segs=11,
            samples=3,
            pal_fn=lambda k, _i: "dark" if k >= 9 else "main",
            cap_start="main",
            cap_end="dark",
        )

    bones = bone_set(
        leg_z,
        bc[2] + br[2],
        bc,
        bc[2] + br[2] + 0.12,
        (0.0, 0.145, 0.355),
        (-0.395, 0.365, 0.835),
        ((br[0] * 0.88, -0.024, bc[2] + 0.034), (br[0] + 0.165, -0.252, bc[2] + 0.168)),
        ((-br[0] * 0.88, -0.024, bc[2] + 0.034), (-br[0] - 0.102, -0.265, bc[2] + 0.078)),
        ((leg_x * 0.84, 0.005, leg_z + 0.038), (leg_x, -0.05, 0.02)),
        ((-leg_x * 0.84, 0.005, leg_z + 0.038), (-leg_x, -0.05, 0.02)),
        body_y=0.0,
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=bc)


def build_mankey_line(spec: dict):
    # Fierce, compact, muscular shaggy cream-white Gen-1 Primeape furball:
    # lush radial layered shaggy fur tufts bursting around torso & crown (deeply seated, zero floating),
    # pulsing crimson cross-vein anger mark cleanly on upper-left forehead ABOVE Joe's face,
    # upturned pink pig snout cleanly below Joe's chin, triangular pink-lined ears deeply seated,
    # dark gunmetal iron cuff rings solidly encircling wrists & ankles, flexing muscular arms
    # ending in chocolate-brown boxing gloves/mittens, and dynamic bent legs with gripping monkey feet.
    bc = (0.0, -0.015, 0.560)
    br = (0.278, 0.242, 0.244)
    head_c = (0.0, -0.048, 0.576)
    flush_r = (0.238, 0.224, 0.214)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "shackle": "#232732",
            "shackle_hi": "#535c70",
            "cuff": "#ede2c8",
            "band": "#724b33",
            "snout": "#eba49d",
            "snout_dk": "#b86b66",
            "claw": "#f3e9d6",
            "anger": "#d62839",
            "anger_hi": "#f25463",
        },
        face_mode="flush",
        flush_c=head_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_protrude=0.015,
    )

    def _oriented_shackle(part, ctr, axis_dir, r_outer, length, pal_main, pal_hi):
        """Chunky beveled gunmetal iron cuff ring with raised rim collars & stud nodules."""
        ax = Vector(axis_dir).normalized()
        up_h = Vector((0.0, -1.0, 0.0)) if abs(ax.z) > 0.90 else Vector((0.0, 0.0, 1.0))
        u, v = core.ortho_frame(ax, up_h)
        c = Vector(ctr)
        profile = [
            (-0.50, 0.86),
            (-0.38, 1.04),
            (-0.18, 0.98),
            (0.00, 1.02),
            (0.18, 0.98),
            (0.38, 1.04),
            (0.50, 0.86),
        ]
        rings = [core.axis_ring(c + ax * (dz * length), u, v, r_outer * sc, r_outer * sc, 12) for dz, sc in profile]
        part.loft(rings, lambda k, _i: pal_hi if k in (0, 2, 3, 5) else pal_main, closed=True, cap_start=pal_hi, cap_end=pal_hi)
        for idx_s in range(4):
            ang = idx_s * (math.pi * 0.5) + 0.35
            sp = c + (u * math.cos(ang) + v * math.sin(ang)) * (r_outer * 0.98)
            part.sphere(sp, r_outer * 0.16, r_outer * 0.16, r_outer * 0.16, pal_hi, segs=6, rings=4)

    def _primeape_glove(part, wrist, fwd, side, r, pal_main, pal_hi):
        """Chocolate-brown padded boxing glove/mitten with rounded knuckle crown & tucked thumb."""
        fwd_n = Vector(fwd).normalized()
        up_ref = Vector((0.0, 0.0, 1.0))
        if abs(fwd_n.dot(up_ref)) > 0.90:
            up_ref = Vector((0.0, -1.0, 0.0))
        lat = fwd_n.cross(up_ref).normalized()
        up_n = lat.cross(fwd_n).normalized()
        w = Vector(wrist)
        prof = [
            (0.04, 0.62, 0.58),
            (0.32, 0.98, 0.92),
            (0.68, 1.12, 1.02),
            (1.04, 1.04, 0.92),
            (1.28, 0.78, 0.66),
            (1.42, 0.42, 0.34),
        ]
        f_rings = [core.axis_ring(w + fwd_n * (r * d_f), lat, up_n, r * rw, r * rh, 12) for d_f, rw, rh in prof]
        part.loft(f_rings, lambda k, _i: pal_hi if k in (2, 3) else pal_main, closed=True, cap_start=pal_main, cap_end=pal_main)
        for i in range(4):
            fr = (i - 1.5) / 1.5
            kp = w + fwd_n * (r * 1.10) + lat * (fr * r * 0.56) + up_n * (r * 0.14)
            part.sphere(kp, r * 0.33, r * 0.33, r * 0.30, pal_hi, segs=6, rings=4)
        in_dir = Vector((-side * 0.85, 0.0, 0.52)).normalized()
        in_dir = in_dir - fwd_n * in_dir.dot(fwd_n)
        in_dir = in_dir.normalized() if in_dir.length > 1e-4 else -lat * side
        th_pts = [
            w + fwd_n * (r * 0.32) + in_dir * (r * 0.54),
            w + fwd_n * (r * 0.72) + in_dir * (r * 0.92) + up_n * (r * 0.12),
            w + fwd_n * (r * 1.04) + in_dir * (r * 0.68) + up_n * (r * 0.06),
        ]
        catmull_tube(part, th_pts, [(r * 0.34, r * 0.32), (r * 0.36, r * 0.34), (r * 0.25, r * 0.23)], segs=8, samples=1, pal_fn=pal_hi, cap_start=pal_main, cap_end=pal_hi, up_hint=up_n)

    def _shaggy_lock(part, base, mid, tip, w_base, w_mid, thick, pal_b="main", pal_t="hi", up_h=V(0.0, 0.0, 1.0)):
        """Lush faceted overlapping shaggy fur tuft tapering cleanly to a crisp point."""
        b, m, t = Vector(base), Vector(mid), Vector(tip)
        ctrl = m * 2.0 - (b + t) * 0.5
        pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in (0.0, 0.26, 0.54, 0.80, 1.0)]
        widths = [w_base, w_base * 0.48 + w_mid * 0.56, w_mid, w_mid * 0.66, max(0.010, w_mid * 0.18)]
        thicks = [thick, thick * 0.90, thick * 0.76, thick * 0.52, max(0.008, thick * 0.18)]
        rings = []
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, 4)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, up_h)
            hw, ht = widths[i] * 0.5, thicks[i] * 0.5
            rings.append([
                p + u * hw - v * (ht * 0.08),
                p + u * (hw * 0.46) + v * (ht * 0.52),
                p + v * (ht * 0.98),
                p - u * (hw * 0.46) + v * (ht * 0.52),
                p - u * hw - v * (ht * 0.08),
                p - v * (ht * 0.66),
            ])
        part.loft(rings, lambda k, _i: pal_t if k >= 2 else pal_b, closed=True, cap_start=pal_b, cap_end=pal_t)

    def _anger_cross_vein(part, center, fwd_n):
        """Iconic pulsing crimson 4-hook cross-vein anger mark seated cleanly on upper-left forehead."""
        nrm = Vector(fwd_n).normalized()
        right = nrm.cross(Vector((0.0, 0.0, 1.0)))
        right = right.normalized() if right.length > 1e-4 else Vector((1.0, 0.0, 0.0))
        up = right.cross(nrm).normalized()
        c = Vector(center)
        r_arm = 0.025
        r_in = 0.0075
        r_tube = 0.0052
        for sx, sz in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
            p0 = c + right * (sx * r_arm) + up * (sz * 0.004) - nrm * 0.004
            p1 = c + right * (sx * r_in) + up * (sz * r_in) + nrm * 0.0085
            p2 = c + right * (sx * 0.004) + up * (sz * r_arm) - nrm * 0.004
            catmull_tube(
                part,
                [p0, p1, p2],
                [(r_tube * 0.72, r_tube * 0.72), (r_tube * 1.12, r_tube * 1.12), (r_tube * 0.72, r_tube * 0.72)],
                segs=6,
                samples=2,
                pal_fn=lambda k, _i: "anger_hi" if k in (1, 2) else "anger",
                cap_start="anger",
                cap_end="anger",
                up_hint=nrm,
            )

    body.tag = "body"
    with mat_slot(body, "matte"):
        # Compact muscular faceted cream-white furball core
        body.sphere(bc, br[0], br[1], br[2], "main", segs=20, rings=12)

        # Iconic upturned pink pig snout cleanly tucked BELOW Joe's chin (zero face clipping!)
        body.sphere((0.0, -0.228, 0.422), 0.062, 0.036, 0.032, "main", segs=10, rings=6)
        snout_c = V(0.0, -0.256, 0.426)
        body.sphere(snout_c, 0.048, 0.026, 0.027, "snout", segs=10, rings=6)
        body.sphere(snout_c + V(0.0, -0.015, 0.006), 0.038, 0.014, 0.021, "snout", segs=10, rings=5)
        for side in (1, -1):
            body.sphere((0.014 * side, snout_c.y - 0.025, snout_c.z + 0.008), 0.007, 0.007, 0.009, "snout_dk", segs=6, rings=4)

        # Pulsing crimson cross-vein anger mark on upper-left forehead (+X) ABOVE Joe's face
        anger_nrm = Vector((0.36, -0.82, 0.44)).normalized()
        anger_c = Vector(bc) + Vector((anger_nrm.x * br[0], anger_nrm.y * br[1], anger_nrm.z * br[2])) * 0.965
        _anger_cross_vein(body, anger_c, anger_nrm)

        # Subtle lower-hip shaggy tufts swept outward-back cleanly into flank halo
        for side in (1, -1):
            b_p = V(0.142 * side, bc[1] - br[1] * 0.34, 0.382)
            _shaggy_lock(body, b_p, b_p + V(0.058 * side, 0.028, -0.022), b_p + V(0.106 * side, 0.064, -0.048), 0.096, 0.084, 0.050, "main", "hi", up_h=V(0.0, -1.0, 0.15))

        # Lush layered radial cheek, temple, shoulder, flank, and hip fur tufts (bold outward silhouette!)
        for side in (1, -1):
            for z_off, y_off, d_mid, d_tip, wb, wm, thk in (
                (0.152, -0.015, V(0.075 * side, 0.020, 0.082), V(0.132 * side, 0.052, 0.152), 0.124, 0.110, 0.064),
                (0.078, -0.022, V(0.102 * side, 0.015, 0.042), V(0.184 * side, 0.044, 0.076), 0.138, 0.122, 0.070),
                (0.008, -0.018, V(0.106 * side, 0.020, -0.002), V(0.192 * side, 0.054, -0.008), 0.140, 0.124, 0.072),
                (-0.072, -0.006, V(0.096 * side, 0.026, -0.030), V(0.170 * side, 0.062, -0.060), 0.132, 0.116, 0.066),
                (-0.140, 0.016, V(0.078 * side, 0.042, -0.050), V(0.135 * side, 0.082, -0.096), 0.118, 0.104, 0.060),
                (0.125, 0.070, V(0.082 * side, 0.068, 0.056), V(0.146 * side, 0.120, 0.096), 0.130, 0.116, 0.066),
                (0.032, 0.085, V(0.088 * side, 0.074, 0.010), V(0.156 * side, 0.132, 0.016), 0.132, 0.118, 0.068),
                (-0.068, 0.088, V(0.078 * side, 0.078, -0.026), V(0.136 * side, 0.136, -0.052), 0.124, 0.110, 0.062),
            ):
                b_p = V(br[0] * 0.62 * side, bc[1] + y_off, bc[2] + z_off)
                _shaggy_lock(body, b_p, b_p + d_mid, b_p + d_tip, wb, wm, thk, "main", "hi")

        # Bold spiky two-tier Primeape shaggy crown crest radiating above brow (zero face clipping)
        for sx, sy, dz_off, dx_tilt, len_z, w_c in (
            (-0.122, 0.016, -0.018, -0.082, 0.136, 0.102),
            (-0.066, 0.002, 0.006, -0.042, 0.172, 0.110),
            (-0.016, -0.006, 0.018, -0.010, 0.198, 0.118),
            (0.028, -0.004, 0.014, 0.024, 0.188, 0.114),
            (0.076, 0.006, 0.002, 0.054, 0.164, 0.108),
            (0.126, 0.018, -0.020, 0.088, 0.132, 0.100),
            (-0.076, 0.072, 0.008, -0.054, 0.168, 0.110),
            (0.000, 0.078, 0.022, 0.000, 0.194, 0.118),
            (0.076, 0.072, 0.008, 0.054, 0.168, 0.110),
        ):
            b_p = V(sx, bc[1] + sy, bc[2] + br[2] * 0.62 + dz_off)
            m_p = b_p + V(dx_tilt * 0.52, 0.032, len_z * 0.56)
            t_p = b_p + V(dx_tilt, 0.072, len_z)
            _shaggy_lock(body, b_p, m_p, t_p, w_c, w_c * 0.88, w_c * 0.62, "main", "hi", up_h=V(0.0, -1.0, 0.25))

        # Lush swept back & rump shaggy mantle locks (flowing smoothly back/down, never porcupine needles)
        for ang_deg, z_off, length, w_b, dz_drop in (
            (-48, 0.110, 0.145, 0.130, 0.010),
            (0, 0.130, 0.158, 0.138, 0.014),
            (48, 0.110, 0.145, 0.130, 0.010),
            (-32, 0.020, 0.142, 0.128, -0.028),
            (32, 0.020, 0.142, 0.128, -0.028),
            (0, -0.015, 0.148, 0.134, -0.034),
            (-28, -0.090, 0.132, 0.122, -0.048),
            (28, -0.090, 0.132, 0.122, -0.048),
            (0, -0.120, 0.130, 0.120, -0.054),
        ):
            a = math.radians(ang_deg)
            b_p = V(math.sin(a) * br[0] * 0.64, bc[1] + math.cos(a) * br[1] * 0.64, bc[2] + z_off)
            d_out = V(math.sin(a) * 0.64, math.cos(a) * 0.72, 0.08).normalized()
            _shaggy_lock(body, b_p, b_p + d_out * (length * 0.54) + V(0, 0, dz_drop * 0.4), b_p + d_out * length + V(0, 0, dz_drop), w_b, w_b * 0.90, w_b * 0.58, "main", "hi")

        # Expressive triangular pink-lined ears deeply seated inside skull
        for side in (1, -1):
            b_ear = V(0.118 * side, bc[1] - 0.008, bc[2] + br[2] * 0.42)
            m_ear = V(0.248 * side, bc[1] + 0.008, bc[2] + br[2] * 0.42 + 0.114)
            t_ear = V(0.356 * side, bc[1] + 0.024, bc[2] + br[2] * 0.42 + 0.214)
            curved_blade(body, b_ear, m_ear, t_ear, 0.126, 0.088, 0.052, "main", "main", up_hint=V(0.0, -1.0, 0.15))
            curved_blade(
                body,
                b_ear + V(0.006 * side, -0.019, 0.008),
                m_ear + V(-0.005 * side, -0.019, -0.004),
                t_ear + V(-0.024 * side, -0.013, -0.040),
                0.078,
                0.050,
                0.018,
                "inner",
                "inner",
                up_hint=V(0.0, -1.0, 0.15),
            )

    # Fierce flexing muscular cream arms + gunmetal iron wrist cuff rings + chocolate-brown boxing gloves
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh_in = V(br[0] * 0.60 * side, -0.018, bc[2] + 0.042)
        sh = V(br[0] * 0.88 * side, -0.028, bc[2] + 0.044)
        body.sphere(sh, 0.084, 0.078, 0.078, "main", segs=10, rings=6)

        body.tag = tag
        if side == 1:
            el = V((br[0] + 0.168) * side, -0.072, bc[2] + 0.082)
            fa = V((br[0] + 0.184) * side, -0.175, bc[2] + 0.176)
            wr = V((br[0] + 0.120) * side, -0.258, bc[2] + 0.255)
        else:
            el = V((br[0] + 0.162) * side, -0.075, bc[2] - 0.048)
            fa = V((br[0] + 0.174) * side, -0.182, bc[2] + 0.036)
            wr = V((br[0] + 0.114) * side, -0.264, bc[2] + 0.118)

        r_list = [(0.076, 0.072), (0.082, 0.078), (0.064, 0.060), (0.070, 0.066), (0.052, 0.050)]
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_in, sh, el, fa, wr],
                r_list,
                segs=12,
                samples=2,
                pal_fn=lambda k, _tot: "dark" if k >= 5 else "main",
                cap_start="main",
                cap_end="dark",
            )
            bicep_c = sh.lerp(el, 0.50) + V(0.0, -0.012, 0.016)
            body.sphere(bicep_c, 0.072, 0.068, 0.070, "main", segs=8, rings=5)
        fwd = (wr - fa).normalized()
        with mat_slot(body, "metal"):
            _oriented_shackle(body, wr - fwd * 0.018, fwd, 0.074, 0.064, "shackle", "shackle_hi")
        with mat_slot(body, "matte"):
            _primeape_glove(body, wr + fwd * 0.008, fwd, side, 0.088, "dark", "band")

    # Dynamic bent legs + gunmetal iron ankle cuff rings + gripping brown monkey feet
    leg_z, leg_x = 0.278, 0.172
    thigh_r, calf_r, ank_r = 0.088, 0.066, 0.050
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hip_p = V(leg_x * 0.80 * side, 0.005, leg_z + 0.042)
        body.sphere(hip_p, thigh_r * 1.18, thigh_r * 1.14, thigh_r * 1.08, "main", segs=10, rings=6)
        body.tag = tag
        thigh_p = V(leg_x * 1.02 * side, -0.032, leg_z * 0.72)
        knee_p = V(leg_x * 1.10 * side, -0.072, leg_z * 0.46)
        calf_p = V(leg_x * 1.04 * side, 0.014, leg_z * 0.26)
        ank_p = V(leg_x * 1.00 * side, -0.018, 0.048)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hip_p, thigh_p, knee_p, calf_p, ank_p],
                [
                    (thigh_r * 1.00, thigh_r * 0.96),
                    (thigh_r * 1.04, thigh_r * 1.00),
                    (calf_r * 0.98, calf_r * 0.94),
                    (calf_r * 1.08, calf_r * 1.04),
                    (ank_r, ank_r * 0.96),
                ],
                segs=12,
                samples=2,
                pal_fn=lambda k, _tot: "dark" if k >= 5 else "main",
                cap_start="main",
                cap_end="dark",
            )
            arched_paw(
                body,
                leg_x * 1.00 * side,
                -0.052,
                0.0,
                0.108,
                0.176,
                0.054,
                "dark",
                pal_claw="claw",
                claw_count=2,
                claw_len=0.046,
            )
            toe_base = V(leg_x * 1.00 * side - 0.042 * side, -0.050, 0.024)
            toe_tip = V(leg_x * 1.00 * side - 0.078 * side, -0.088, 0.018)
            catmull_tube(body, [toe_base, toe_tip], [(0.022, 0.020), (0.016, 0.015)], segs=6, samples=1, pal_fn="dark", cap_start="dark", cap_end="dark")
            with mat_slot(body, "gloss"):
                body.cone(toe_tip, toe_tip + V(-0.022 * side, -0.026, -0.008), 0.011, "claw", segs=5, r_tip=0.002)
        shin_axis = (calf_p - ank_p).normalized()
        with mat_slot(body, "metal"):
            _oriented_shackle(body, ank_p + shin_axis * 0.068, shin_axis, 0.068, 0.056, "shackle", "shackle_hi")

    body.tag = "tail"
    tail_a, tail_b = (0.0, 0.18, 0.42), (0.0, 0.26, 0.42)

    bones = bone_set(
        leg_z,
        bc[2] + br[2],
        bc,
        bc[2] + br[2] + 0.14,
        tail_a,
        tail_b,
        ((br[0] * 0.88, -0.028, bc[2] + 0.044), (br[0] + 0.120, -0.258, bc[2] + 0.255)),
        ((-br[0] * 0.88, -0.028, bc[2] + 0.044), (-br[0] - 0.114, -0.264, bc[2] + 0.118)),
        ((leg_x * 0.80, 0.005, leg_z + 0.042), (leg_x, -0.052, 0.02)),
        ((-leg_x * 0.80, 0.005, leg_z + 0.042), (-leg_x, -0.052, 0.02)),
        body_y=0.0,
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=bc)


# ======================================================================================
# MACHOP / MACHOKE / MACHAMP
# ======================================================================================
def build_machoke_v34(spec: dict):
    # Heroic, high-detail faceted purple-grey bodybuilder matching v46 machampjoe & v48 machopjoe craft:
    # massive V-tapered muscular torso (defined pecs with sternum cleft, deltoids, traps, flaring lats,
    # 6-pack abs), 3 proud chiseled pale-cream cranial ridge fins deeply seated on skull, crisp vertical
    # crimson muscle striations along biceps, forearms, and outer thighs (strictly L/R symmetric),
    # dynamic flexing 5-fingered clenched fists, sharp black & gold P-buckle championship belt & briefs,
    # and sturdy muscular athletic legs with 2-toed clawed fighter feet.
    head_c = (0.0, -0.055, 0.945)
    head_r = (0.170, 0.158, 0.154)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "belt": "#1e2028",
            "buckle": "#f0b918",
            "trunks": "#1a1d24",
            "crest": "#e2d7bc",
            "claw": "#ece4cc",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.74),
        sculpt_segs=16,
        sculpt_rings=9,
    )

    def _machoke_fist(c, fwd, side_v, rad, pal_f="main"):
        c = Vector(c)
        f = Vector(fwd).normalized()
        s = Vector(side_v).normalized()
        up = f.cross(s).normalized()
        # Slimmer palm core so all 4 curled fingers + tucked thumb project crisply
        body.sphere(c - f * (rad * 0.08), rad * 0.96, rad * 0.80, rad * 0.84, pal_f, segs=10, rings=6)
        # 4 distinct curled fingers projecting cleanly across the front knuckle face
        for idx_k in range(4):
            fr = (idx_k - 1.5) / 1.5
            k_base = c + f * (rad * 0.42) + s * (fr * rad * 0.66) + up * (rad * 0.36)
            k_mid = c + f * (rad * 1.02) + s * (fr * rad * 0.64) + up * (rad * 0.04)
            k_tip = c + f * (rad * 0.56) + s * (fr * rad * 0.58) - up * (rad * 0.42)
            catmull_tube(
                body,
                [k_base, k_mid, k_tip],
                [(rad * 0.25, rad * 0.23), (rad * 0.27, rad * 0.24), (rad * 0.22, rad * 0.19)],
                segs=7,
                samples=2,
                pal_fn=pal_f,
                cap_start=pal_f,
                cap_end=pal_f,
                up_hint=f,
            )
        # 5th digit: strong tucked thumb wrapping across inner front knuckles
        th_0 = c + s * (rad * 0.78) - f * (rad * 0.06) + up * (rad * 0.16)
        th_1 = c + s * (rad * 0.86) + f * (rad * 0.48) + up * (rad * 0.32)
        th_2 = c + s * (rad * 0.30) + f * (rad * 0.78) + up * (rad * 0.36)
        catmull_tube(
            body,
            [th_0, th_1, th_2],
            [(rad * 0.30, rad * 0.25), (rad * 0.27, rad * 0.23), (rad * 0.22, rad * 0.19)],
            segs=7,
            samples=2,
            pal_fn=pal_f,
            cap_start=pal_f,
            cap_end=pal_f,
            up_hint=up,
        )

    # 3 proud chiseled pale-cream cranial ridge fins deeply seated on skull (matching machopjoe & machampjoe)
    body.tag = "head"
    with mat_slot(body, "matte"):
        hx, hy, hz = head_c
        rx, ry, rz = head_r
        for cx_f, h_sc, tilt_x in ((-0.060, 0.88, -0.22), (0.0, 1.12, 0.0), (0.060, 0.88, 0.22)):
            crest_rings = []
            for frac, ang_deg, h_add, w_sc in (
                (0.00, 42.0, -0.006, 0.52),
                (0.20, 62.0, 0.044 * h_sc, 0.96),
                (0.48, 94.0, 0.064 * h_sc, 1.08),
                (0.76, 128.0, 0.046 * h_sc, 0.90),
                (1.00, 158.0, 0.005, 0.48),
            ):
                a_r = math.radians(ang_deg)
                cx_p = hx + cx_f + tilt_x * 0.036 * frac
                y_in = hy - math.cos(a_r) * (ry * 0.64)
                z_in = hz + math.sin(a_r) * (rz * 0.64)
                y_out = hy - math.cos(a_r) * (ry * 1.02 + h_add * 0.35)
                z_out = hz + math.sin(a_r) * (rz * 1.02 + h_add)
                hw = 0.023 * w_sc
                crest_rings.append([
                    V(cx_p, y_out, z_out),
                    V(cx_p + hw * 0.68, (y_out + y_in) * 0.52, (z_out + z_in) * 0.52),
                    V(cx_p + hw, y_in, z_in),
                    V(cx_p - hw, y_in, z_in),
                    V(cx_p - hw * 0.68, (y_out + y_in) * 0.52, (z_out + z_in) * 0.52),
                ])
            body.loft(crest_rings, "crest", closed=True, cap_start="crest", cap_end="crest")

    # Massive athletic V-tapered purple-grey bodybuilder torso (broad shoulders, narrow waist, chiseled pecs & abs)
    body.tag = "body"
    hip_z, top_z = 0.375, 0.815
    sh_w, wa_w = 0.338, 0.158
    mid_z, chest_z = 0.585, 0.700
    with mat_slot(body, "matte"):
        body.limb(
            [
                ((0.0, 0.012, hip_z), wa_w * 1.02, wa_w * 0.84),
                ((0.0, 0.004, hip_z + 0.090), wa_w * 0.96, wa_w * 0.80),
                ((0.0, -0.010, mid_z), (wa_w + sh_w) * 0.52, wa_w * 0.90),
                ((0.0, -0.020, chest_z - 0.008), sh_w * 1.00, sh_w * 0.60),
                ((0.0, -0.028, top_z), sh_w * 0.58, sh_w * 0.48),
            ],
            "main",
            segs=16,
            cap_start="trunks",
            cap_end="main",
            smooth_path=True,
        )
        # Broad chiseled pectoral plates with sternum cleft, flaring lats, traps & 6-pack abs
        for side in (1, -1):
            body.sphere((sh_w * 0.43 * side, -0.158, chest_z - 0.006), 0.140, 0.056, 0.086, "main", segs=12, rings=6)
            body.sphere((sh_w * 0.66 * side, -0.042, mid_z + 0.052), 0.098, 0.060, 0.082, "main", segs=9, rings=5)
            body.sphere((sh_w * 0.32 * side, -0.012, top_z - 0.012), 0.108, 0.086, 0.074, "main", segs=10, rings=5)
            for az in (hip_z + 0.135, hip_z + 0.190, hip_z + 0.245):
                body.sphere((0.046 * side, -wa_w * 0.86, az), 0.044, 0.036, 0.028, "main", segs=8, rings=4)
        neck_bridge(body, (0.0, -0.036, top_z - 0.018), sh_w * 0.44, sh_w * 0.38, head_c, (0.88, 0.88, 0.88), "main", segs=14, head_r=head_r)

        # Dark fighter briefs & crisp jet-black + gleaming gold beveled "P"-buckle championship belt
        body.sphere((0.0, 0.010, hip_z + 0.006), wa_w * 1.12, wa_w * 0.92, 0.092, "trunks", segs=16, rings=6)
        belt_z = hip_z + 0.076
        body.rounded_belt_or_collar((0.0, 0.0, belt_z), wa_w * 1.20, wa_w * 1.00, 0.106, "belt", "belt", segs=16)
        with mat_slot(body, "metal"):
            body.rounded_belt_or_collar((0.0, 0.0, belt_z + 0.040), wa_w * 1.21, wa_w * 1.01, 0.021, "buckle", "buckle", segs=16)
            body.rounded_belt_or_collar((0.0, 0.0, belt_z - 0.040), wa_w * 1.21, wa_w * 1.01, 0.021, "buckle", "buckle", segs=16)
            by = -wa_w * 1.00
            oct_pts = []
            for k_o in range(8):
                ang_o = math.pi / 8.0 + 2.0 * math.pi * k_o / 8.0
                oct_pts.append(V(0.076 * math.cos(ang_o), by + 0.005, belt_z + 0.068 * math.sin(ang_o)))
            body.bevel_plate(oct_pts, V(0.0, -0.027, 0.0), "buckle", "buckle", "buckle", bevel=0.28)
            for sx in (-0.120, 0.120):
                body.sphere((sx, -wa_w * 0.85, belt_z), 0.020, 0.017, 0.020, "buckle", segs=8, rings=4)
        # Crisp crimson-red championship "P" emblem seated proud on front of beveled gold buckle
        p_y = by - 0.025
        catmull_tube(
            body,
            [V(-0.016, p_y, belt_z - 0.033), V(-0.016, p_y, belt_z + 0.033)],
            [(0.0095, 0.0075), (0.0095, 0.0075)],
            segs=6,
            samples=1,
            pal_fn="stripe",
            cap_start="stripe",
            cap_end="stripe",
            up_hint=V(0, -1, 0),
        )
        catmull_tube(
            body,
            [
                V(-0.016, p_y, belt_z + 0.031),
                V(0.013, p_y, belt_z + 0.029),
                V(0.022, p_y, belt_z + 0.015),
                V(0.013, p_y, belt_z - 0.002),
                V(-0.016, p_y, belt_z - 0.002),
            ],
            [(0.0085, 0.0075)] * 5,
            segs=6,
            samples=1,
            pal_fn="stripe",
            cap_start="stripe",
            cap_end="stripe",
            up_hint=V(0, -1, 0),
        )

    # Bold sculpted deltoids, bulging flexed biceps & forearms with crisp flush crimson striations & 5-fingered fists
    arm_r = 0.094
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((sh_w * 0.84 * side, -0.020, chest_z + 0.014), 0.116, 0.106, 0.104, "main", segs=10, rings=5)
        body.tag = tag
        dz_pose = 0.026 if side == 1 else -0.022
        sh_in = V(sh_w * 0.62 * side, -0.020, chest_z + 0.012)
        sh = V((sh_w * 0.98) * side, -0.024, chest_z + 0.010)
        body.sphere(sh, arm_r * 1.24, arm_r * 1.16, arm_r * 1.14, "main", segs=10, rings=5)
        bi = V((sh_w + 0.102) * side, -0.048, chest_z - 0.044 + dz_pose * 0.4)
        el = V((sh_w + 0.168) * side, -0.086, chest_z - 0.108 + dz_pose * 0.7)
        fa = V((sh_w + 0.136) * side, -0.200, chest_z + 0.004 + dz_pose * 0.9)
        wr = V((sh_w + 0.082) * side, -0.294, chest_z + 0.112 + dz_pose)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_in, sh, bi, el, fa, wr],
                [
                    (arm_r * 1.18, arm_r * 1.10),
                    (arm_r * 1.26, arm_r * 1.16),
                    (arm_r * 1.12, arm_r * 1.04),
                    (arm_r * 0.84, arm_r * 0.80),
                    (arm_r * 1.02, arm_r * 0.96),
                    (arm_r * 0.72, arm_r * 0.68),
                ],
                segs=12,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(bi + V(0.0, -0.020, 0.016), arm_r * 0.86, arm_r * 0.78, arm_r * 0.78, "main", segs=8, rings=5)
            body.sphere(el, arm_r * 0.82, arm_r * 0.80, arm_r * 0.80, "main", segs=8, rings=4)
            fwd = (wr - fa).normalized()
            _machoke_fist(wr + fwd * 0.038, fwd, V(-side, 0, 0), arm_r * 0.96)

            # Crisp flush twin crimson vertical muscle striations seated cleanly along outer-upper bicep
            tan_bicep = (el - sh).normalized()
            raw_out_b = V(side * 0.52, -0.62, 0.58).normalized()
            out_bicep = (raw_out_b - tan_bicep * raw_out_b.dot(tan_bicep)).normalized()
            lat_bicep = tan_bicep.cross(out_bicep).normalized()
            for s_off in (-0.022, 0.022):
                b_pts = [
                    sh.lerp(bi, 0.25) + out_bicep * (arm_r * 1.22) + lat_bicep * s_off,
                    bi + out_bicep * (arm_r * 1.12) + lat_bicep * s_off,
                    bi.lerp(el, 0.70) + out_bicep * (arm_r * 0.94) + lat_bicep * (s_off * 0.9),
                ]
                catmull_tube(
                    body,
                    b_pts,
                    [(0.0090, 0.0090), (0.0130, 0.0110), (0.0085, 0.0085)],
                    segs=6,
                    samples=2,
                    pal_fn="stripe",
                    cap_start="stripe",
                    cap_end="stripe",
                    up_hint=out_bicep,
                )
            out_fore = V(side * 0.74, -0.45, -0.50).normalized()
            tan_fore = (wr - el).normalized()
            lat_fore = tan_fore.cross(out_fore).normalized()
            for s_off in (-0.020, 0.020):
                f_pts = [
                    el.lerp(fa, 0.25) + out_fore * (arm_r * 0.92) + lat_fore * s_off,
                    fa + out_fore * (arm_r * 0.98) + lat_fore * s_off,
                    fa.lerp(wr, 0.72) + out_fore * (arm_r * 0.82) + lat_fore * (s_off * 0.85),
                ]
                catmull_tube(
                    body,
                    f_pts,
                    [(0.0085, 0.0085), (0.0125, 0.0110), (0.0080, 0.0080)],
                    segs=6,
                    samples=2,
                    pal_fn="stripe",
                    cap_start="stripe",
                    cap_end="stripe",
                    up_hint=out_fore,
                )

    # Sturdy muscular athletic legs with flush crimson outer-thigh striations & grounded 2-toed fighter feet
    leg_x, thigh_r, calf_r, ank_r = 0.176, 0.122, 0.090, 0.062
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hip_p = V(leg_x * 0.86 * side, 0.010, hip_z + 0.020)
        body.sphere(hip_p, thigh_r * 1.02, thigh_r * 0.98, thigh_r * 0.94, "main", segs=10, rings=5)
        body.tag = tag
        thigh_p = V(leg_x * 1.02 * side, -0.020, hip_z * 0.72)
        knee_p = V(leg_x * 1.04 * side, -0.056, hip_z * 0.48)
        calf_p = V(leg_x * 1.03 * side, 0.008, hip_z * 0.30)
        ank_p = V(leg_x * 1.02 * side, -0.015, 0.046)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hip_p, thigh_p, knee_p, calf_p, ank_p],
                [
                    (thigh_r * 0.98, thigh_r * 0.94),
                    (thigh_r * 1.03, thigh_r * 0.98),
                    (calf_r * 0.96, calf_r * 0.92),
                    (calf_r * 1.08, calf_r * 1.04),
                    (ank_r, ank_r * 0.94),
                ],
                segs=12,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            # Signature flush twin crimson-red vertical striations along front-outer thighs
            out_leg = V(side * 0.72, -0.69, 0.0).normalized()
            tan_leg = (knee_p - hip_p).normalized()
            lat_leg = tan_leg.cross(out_leg).normalized()
            for l_off in (-0.024, 0.024):
                t_pts = [
                    hip_p.lerp(thigh_p, 0.32) + out_leg * (thigh_r * 0.97) + lat_leg * l_off,
                    thigh_p + out_leg * (thigh_r * 0.99) + lat_leg * l_off,
                    thigh_p.lerp(knee_p, 0.72) + out_leg * (calf_r * 1.06) + lat_leg * (l_off * 0.85),
                ]
                catmull_tube(
                    body,
                    t_pts,
                    [(0.0095, 0.0095), (0.0135, 0.0115), (0.0085, 0.0085)],
                    segs=6,
                    samples=2,
                    pal_fn="stripe",
                    cap_start="stripe",
                    cap_end="stripe",
                    up_hint=out_leg,
                )

            # Crisp 2-toed fighter foot matching machampjoe & machopjoe
            cx_f, cy_f = leg_x * 1.02 * side, -0.040
            rx_f, ry_f, h_f = 0.074, 0.112, 0.064
            r0 = core.ellipse_ring(cx_f, cy_f, 0.0, rx_f * 0.92, ry_f * 0.94, 12)
            r1 = core.ellipse_ring(cx_f, cy_f - ry_f * 0.04, h_f * 0.44, rx_f * 1.04, ry_f * 1.04, 12)
            r2 = core.ellipse_ring(cx_f, cy_f + ry_f * 0.04, h_f, rx_f * 0.68, ry_f * 0.66, 12)
            body.loft([r0, r1, r2], "main", closed=True, cap_start="main", cap_end="main")
            for frac in (-0.38, 0.38):
                dx = frac * (rx_f * 1.44)
                toe_y = cy_f - ry_f * 0.88
                body.sphere((cx_f + dx, toe_y, h_f * 0.36), rx_f * 0.40, ry_f * 0.34, h_f * 0.38, "main", segs=8, rings=4)
                with mat_slot(body, "gloss"):
                    body.cone(
                        V(cx_f + dx, toe_y - ry_f * 0.18, h_f * 0.32),
                        V(cx_f + dx + frac * 0.026, toe_y - ry_f * 0.58, 0.006),
                        0.019,
                        "horn",
                        segs=6,
                        r_tip=0.003,
                    )

    bones = bone_set(
        hip_z,
        top_z,
        head_c,
        head_c[2] + head_r[2] + 0.14,
        (0.0, 0.14, hip_z),
        (0.0, 0.20, hip_z),
        ((sh_w * 0.88, -0.02, chest_z + 0.014), (sh_w + 0.082, -0.294, chest_z + 0.138)),
        ((-sh_w * 0.88, -0.02, chest_z + 0.014), (-sh_w - 0.082, -0.294, chest_z + 0.090)),
        ((leg_x * 0.88, 0.0, hip_z + 0.015), (leg_x, -0.06, 0.02)),
        ((-leg_x * 0.88, 0.0, hip_z + 0.015), (-leg_x, -0.06, 0.02)),
        body_y=-0.02,
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_machop_line(spec: dict):
    cid = spec["id"]
    stage = {"machopjoe": 0, "machokejoe": 1, "machampjoe": 2}[cid]
    head_c = (0.0, -0.065, (0.76, 0.94, 1.055)[stage])
    head_r = [(0.155, 0.145, 0.145), (0.175, 0.160, 0.160), (0.184, 0.168, 0.166)][stage]
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "belt": "#1e2028",
            "buckle": "#f0b918",
            "stripe": "#cc3434",
            "trunks": "#1a1d24",
            "crest": "#d8ccb0" if stage < 2 else "#e6d9be",
            "crest_grey": "#cfd4dc",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.82, 0.76),
        sculpt_segs=16 if stage == 2 else 12,
        sculpt_rings=9 if stage == 2 else 8,
    )

    if stage == 2:
        # ------------------------------------------------------------------
        # MACHAMPJOE (#068) — Heroic V-Tapered 4-Armed Bodybuilder Champion (matching v41 machokejoe)
        # ------------------------------------------------------------------
        def _chiseled_fist(c, fwd, side_v, rad, pal_f="main"):
            c = Vector(c)
            f = Vector(fwd).normalized()
            s = Vector(side_v).normalized()
            up = f.cross(s).normalized()
            body.sphere(c, rad * 1.02, rad * 0.96, rad * 0.92, pal_f, segs=10, rings=6)
            # 4 distinct curled finger ridges across front knuckle face (matching machokejoe)
            for idx_k in range(4):
                fr = (idx_k - 1.5) / 1.5
                k_base = c + f * (rad * 0.54) + s * (fr * rad * 0.60) + up * (rad * 0.34)
                k_mid = c + f * (rad * 0.84) + s * (fr * rad * 0.60) + up * (rad * 0.04)
                k_tip = c + f * (rad * 0.52) + s * (fr * rad * 0.56) - up * (rad * 0.36)
                catmull_tube(
                    body,
                    [k_base, k_mid, k_tip],
                    [(rad * 0.24, rad * 0.22), (rad * 0.25, rad * 0.23), (rad * 0.20, rad * 0.18)],
                    segs=6,
                    samples=2,
                    pal_fn=pal_f,
                    cap_start=pal_f,
                    cap_end=pal_f,
                    up_hint=f,
                )
            # 5th digit: strong tucked thumb wrapping across inner knuckles
            th_0 = c + s * (rad * 0.74) - f * (rad * 0.06) + up * (rad * 0.18)
            th_1 = c + s * (rad * 0.80) + f * (rad * 0.38) + up * (rad * 0.28)
            th_2 = c + s * (rad * 0.32) + f * (rad * 0.62) + up * (rad * 0.34)
            catmull_tube(
                body,
                [th_0, th_1, th_2],
                [(rad * 0.28, rad * 0.24), (rad * 0.25, rad * 0.22), (rad * 0.20, rad * 0.18)],
                segs=6,
                samples=2,
                pal_fn=pal_f,
                cap_start=pal_f,
                cap_end=pal_f,
                up_hint=up,
            )

        def _machamp_foot(cx, cy, pal_f="main", pal_cl="horn"):
            rx, ry, h = 0.078, 0.116, 0.066
            r0 = core.ellipse_ring(cx, cy, 0.0, rx * 0.92, ry * 0.94, 12)
            r1 = core.ellipse_ring(cx, cy - ry * 0.04, h * 0.44, rx * 1.04, ry * 1.04, 12)
            r2 = core.ellipse_ring(cx, cy + ry * 0.04, h, rx * 0.68, ry * 0.66, 12)
            body.loft([r0, r1, r2], pal_f, closed=True, cap_start=pal_f, cap_end=pal_f)
            for frac in (-0.38, 0.38):
                dx = frac * (rx * 1.44)
                toe_y = cy - ry * 0.88
                body.sphere((cx + dx, toe_y, h * 0.36), rx * 0.40, ry * 0.34, h * 0.38, pal_f, segs=8, rings=4)
                with mat_slot(body, "gloss"):
                    base = V(cx + dx, toe_y - ry * 0.18, h * 0.32)
                    tip = V(cx + dx + frac * 0.026, toe_y - ry * 0.58, 0.006)
                    body.cone(base, tip, 0.019, pal_cl, segs=6, r_tip=0.003)

        body.tag = "body"
        hip_z, top_z = 0.385, 0.875
        sh_w, wa_w = 0.328, 0.168
        mid_z, chest_z = 0.618, 0.742
        with mat_slot(body, "matte"):
            # Heroic V-tapered heavyweight bodybuilder torso (16-seg crisp faceted rings, sloped shoulders)
            body.limb(
                [
                    ((0.0, 0.012, hip_z), wa_w * 1.04, wa_w * 0.90),
                    ((0.0, 0.004, hip_z + 0.095), wa_w * 0.98, wa_w * 0.86),
                    ((0.0, -0.014, mid_z), (wa_w + sh_w) * 0.54, wa_w * 1.02),
                    ((0.0, -0.028, chest_z - 0.010), sh_w * 1.02, sh_w * 0.70),
                    ((0.0, -0.032, top_z), sh_w * 0.60, sh_w * 0.50),
                ],
                "main",
                segs=16,
                cap_start="trunks",
                cap_end="main",
                smooth_path=True,
            )
            # Defined pectoral slabs with clear sternum cleft, flaring lats, heroic sloping traps & 6-pack abs
            for side in (1, -1):
                body.sphere((sh_w * 0.44 * side, -sh_w * 0.43, chest_z - 0.008), 0.122, 0.064, 0.084, "main", segs=12, rings=5)
                body.sphere((sh_w * 0.64 * side, -0.044, mid_z + 0.048), 0.092, 0.056, 0.076, "main", segs=9, rings=5)
                body.sphere((sh_w * 0.30 * side, -0.008, top_z + 0.006), 0.108, 0.092, 0.092, "main", segs=10, rings=5)
                for az in (hip_z + 0.138, hip_z + 0.196, hip_z + 0.254):
                    body.sphere((0.046 * side, -wa_w * 0.84, az), 0.041, 0.027, 0.027, "main", segs=8, rings=4)
            neck_bridge(body, (0.0, -0.038, top_z - 0.024), sh_w * 0.46, sh_w * 0.40, head_c, (0.88, 0.88, 0.88), "main", segs=14, head_r=head_r)

            # Dark fighter briefs + crisp jet-black & gleaming beveled gold P-buckle championship belt
            body.sphere((0.0, 0.01, hip_z + 0.006), wa_w * 1.13, wa_w * 0.95, 0.096, "trunks", segs=16, rings=6)
            belt_z = hip_z + 0.078
            body.rounded_belt_or_collar((0.0, 0.0, belt_z), wa_w * 1.19, wa_w * 1.01, 0.106, "belt", "belt", segs=16)
            with mat_slot(body, "metal"):
                # Gleaming gold upper/lower championship belt rim bands
                body.rounded_belt_or_collar((0.0, 0.0, belt_z + 0.040), wa_w * 1.20, wa_w * 1.02, 0.021, "buckle", "buckle", segs=16)
                body.rounded_belt_or_collar((0.0, 0.0, belt_z - 0.040), wa_w * 1.20, wa_w * 1.02, 0.021, "buckle", "buckle", segs=16)
                by = -wa_w * 1.01
                # Beveled octagonal gold championship buckle plate
                oct_pts = []
                for k_o in range(8):
                    ang_o = math.pi / 8.0 + 2.0 * math.pi * k_o / 8.0
                    oct_pts.append(V(0.078 * math.cos(ang_o), by + 0.005, belt_z + 0.068 * math.sin(ang_o)))
                body.bevel_plate(oct_pts, V(0.0, -0.027, 0.0), "buckle", "buckle", "buckle", bevel=0.28)
                # Side gold belt rivets
                for sx in (-0.125, 0.125):
                    body.sphere((sx, -wa_w * 0.85, belt_z), 0.020, 0.017, 0.020, "buckle", segs=8, rings=4)
            # Crisp crimson-red championship P emblem seated proud on front of beveled gold buckle
            p_y = by - 0.025
            catmull_tube(
                body,
                [V(-0.016, p_y, belt_z - 0.034), V(-0.016, p_y, belt_z + 0.034)],
                [(0.0095, 0.0075), (0.0095, 0.0075)],
                segs=6,
                samples=1,
                pal_fn="stripe",
                cap_start="stripe",
                cap_end="stripe",
                up_hint=V(0, -1, 0),
            )
            catmull_tube(
                body,
                [
                    V(-0.016, p_y, belt_z + 0.032),
                    V(0.013, p_y, belt_z + 0.030),
                    V(0.022, p_y, belt_z + 0.015),
                    V(0.013, p_y, belt_z - 0.002),
                    V(-0.016, p_y, belt_z - 0.002),
                ],
                [(0.0085, 0.0075)] * 5,
                segs=6,
                samples=1,
                pal_fn="stripe",
                cap_start="stripe",
                cap_end="stripe",
                up_hint=V(0, -1, 0),
            )

        # --- 3 Bold Sculpted Brow/Crown Head Ridges Deeply Seated Atop Skull ---
        body.tag = "head"
        with mat_slot(body, "matte"):
            hx, hy, hz = head_c
            rx, ry, rz = head_r
            for cx_f, h_sc, tilt_x in ((-0.062, 0.86, -0.22), (0.0, 1.08, 0.0), (0.062, 0.86, 0.22)):
                crest_rings = []
                for frac, ang_deg, h_add, w_sc in (
                    (0.00, 44.0, -0.006, 0.50),
                    (0.22, 62.0, 0.045 * h_sc, 0.95),
                    (0.50, 95.0, 0.064 * h_sc, 1.05),
                    (0.78, 130.0, 0.046 * h_sc, 0.88),
                    (1.00, 158.0, 0.006, 0.48),
                ):
                    a_r = math.radians(ang_deg)
                    cx_p = hx + cx_f + tilt_x * 0.036 * frac
                    y_in = hy - math.cos(a_r) * (ry * 0.70)
                    z_in = hz + math.sin(a_r) * (rz * 0.70)
                    y_out = hy - math.cos(a_r) * (ry * 1.02 + h_add * 0.35)
                    z_out = hz + math.sin(a_r) * (rz * 1.02 + h_add)
                    hw = 0.022 * w_sc
                    crest_rings.append([
                        V(cx_p, y_out, z_out),
                        V(cx_p + hw * 0.65, (y_out + y_in) * 0.52, (z_out + z_in) * 0.52),
                        V(cx_p + hw, y_in, z_in),
                        V(cx_p - hw, y_in, z_in),
                        V(cx_p - hw * 0.65, (y_out + y_in) * 0.52, (z_out + z_in) * 0.52),
                    ])
                body.loft(crest_rings, "crest", closed=True, cap_start="crest", cap_end="crest")

        # --- 4 Dynamic Muscular Flexing Bodybuilder Arms (Upper Flexing Proudly + Lower Battle-Ready Guard) ---
        arm_r = 0.096
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            # Lower pair: coiled battle-ready guard anchored in lower lateral chest/deltoid sockets
            dz_pose = 0.022 if side == 1 else -0.020
            body.tag = "body"
            body.sphere((sh_w * 0.80 * side, -0.022, chest_z - 0.048), 0.102, 0.096, 0.094, "main", segs=10, rings=5)
            body.tag = tag
            sh_in = V(sh_w * 0.60 * side, -0.020, chest_z - 0.045)
            sh = V(sh_w * 0.94 * side, -0.028, chest_z - 0.048)
            body.sphere(sh, arm_r * 1.16, arm_r * 1.10, arm_r * 1.08, "main", segs=10, rings=5)
            bi = V((sh_w + 0.088) * side, -0.052, chest_z - 0.115 + dz_pose * 0.3)
            el = V((sh_w + 0.142) * side, -0.084, chest_z - 0.175 + dz_pose * 0.6)
            fa = V((sh_w + 0.108) * side, -0.210, chest_z - 0.045 + dz_pose * 0.8)
            wr = V((sh_w + 0.056) * side, -0.308, chest_z + 0.068 + dz_pose)
            with mat_slot(body, "matte"):
                catmull_tube(
                    body,
                    [sh_in, sh, bi, el, fa, wr],
                    [
                        (arm_r * 1.10, arm_r * 1.04),
                        (arm_r * 1.20, arm_r * 1.12),
                        (arm_r * 1.08, arm_r * 1.00),
                        (arm_r * 0.82, arm_r * 0.78),
                        (arm_r * 1.00, arm_r * 0.94),
                        (arm_r * 0.72, arm_r * 0.68),
                    ],
                    segs=12,
                    samples=3,
                    pal_fn="main",
                    cap_start="main",
                    cap_end="main",
                )
                body.sphere(bi + V(0.0, -0.026, 0.020), arm_r * 0.88, arm_r * 0.82, arm_r * 0.80, "main", segs=8, rings=5)
                body.sphere(el, arm_r * 0.82, arm_r * 0.80, arm_r * 0.80, "main", segs=8, rings=4)
                fwd = (wr - fa).normalized()
                _chiseled_fist(wr + fwd * 0.038, fwd, V(-side, 0, 0), arm_r * 0.96)

            # Upper pair: heroic angled-upward double-bicep flex anchored in upper trapezius/deltoid sockets
            body.tag = "body"
            body.sphere((sh_w * 0.64 * side, 0.018, top_z - 0.008), 0.108, 0.100, 0.096, "main", segs=10, rings=5)
            body.tag = tag
            sh2_in = V(sh_w * 0.44 * side, 0.016, top_z - 0.016)
            sh2 = V(sh_w * 0.74 * side, 0.028, top_z + 0.012)
            body.sphere(sh2, arm_r * 1.22, arm_r * 1.14, arm_r * 1.10, "main", segs=10, rings=5)
            bi2 = V((sh_w + 0.072) * side, 0.024, top_z + 0.112)
            el2 = V((sh_w + 0.158) * side, 0.006, top_z + 0.198)
            fa2 = V((sh_w + 0.148) * side, -0.048, top_z + 0.318)
            wr2 = V((sh_w + 0.095) * side, -0.106, top_z + 0.412)
            with mat_slot(body, "matte"):
                catmull_tube(
                    body,
                    [sh2_in, sh2, bi2, el2, fa2, wr2],
                    [
                        (arm_r * 1.14, arm_r * 1.08),
                        (arm_r * 1.24, arm_r * 1.16),
                        (arm_r * 1.14, arm_r * 1.06),
                        (arm_r * 0.84, arm_r * 0.80),
                        (arm_r * 1.02, arm_r * 0.96),
                        (arm_r * 0.72, arm_r * 0.68),
                    ],
                    segs=12,
                    samples=3,
                    pal_fn="main",
                    cap_start="main",
                    cap_end="main",
                )
                body.sphere(bi2 + V(0.0, -0.018, 0.024), arm_r * 0.88, arm_r * 0.82, arm_r * 0.82, "main", segs=8, rings=5)
                body.sphere(el2, arm_r * 0.82, arm_r * 0.80, arm_r * 0.80, "main", segs=8, rings=4)
                fwd2 = (wr2 - fa2).normalized()
                _chiseled_fist(wr2 + fwd2 * 0.038, fwd2, V(-side, 0, 0), arm_r * 0.96)

        # --- Powerful Muscular 2-Toed Fighter Legs ---
        leg_x, thigh_r, calf_r, ank_r = 0.182, 0.128, 0.094, 0.064
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = "body"
            body.sphere((leg_x * 0.86 * side, 0.01, hip_z + 0.02), thigh_r * 1.04, thigh_r * 1.00, thigh_r * 0.96, "main", segs=10, rings=5)
            body.tag = tag
            hip_p = V(leg_x * 0.84 * side, 0.01, hip_z + 0.02)
            thigh_p = V(leg_x * 1.04 * side, -0.022, hip_z * 0.72)
            knee_p = V(leg_x * 1.06 * side, -0.058, hip_z * 0.48)
            calf_p = V(leg_x * 1.04 * side, 0.010, hip_z * 0.30)
            ank_p = V(leg_x * 1.02 * side, -0.015, 0.048)
            with mat_slot(body, "matte"):
                catmull_tube(
                    body,
                    [hip_p, thigh_p, knee_p, calf_p, ank_p],
                    [
                        (thigh_r * 0.98, thigh_r * 0.94),
                        (thigh_r * 1.04, thigh_r * 0.98),
                        (calf_r * 0.96, calf_r * 0.92),
                        (calf_r * 1.08, calf_r * 1.04),
                        (ank_r, ank_r * 0.94),
                    ],
                    segs=12,
                    samples=3,
                    pal_fn="main",
                    cap_start="main",
                    cap_end="main",
                )
            _machamp_foot(leg_x * 1.02 * side, -0.040)

        bones = bone_set(
            hip_z,
            top_z,
            head_c,
            head_c[2] + head_r[2] + 0.14,
            (0.0, 0.14, hip_z),
            (0.0, 0.20, hip_z),
            ((sh_w * 0.88, -0.02, chest_z + 0.02), (sh_w + 0.10, -0.26, chest_z + 0.10)),
            ((-sh_w * 0.88, -0.02, chest_z + 0.02), (-sh_w - 0.10, -0.26, chest_z + 0.02)),
            ((leg_x * 0.90, 0.0, hip_z + 0.015), (leg_x, -0.06, 0.02)),
            ((-leg_x * 0.90, 0.0, hip_z + 0.015), (-leg_x, -0.06, 0.02)),
            body_y=-0.02,
        )
        finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)
        return

    # Athletic V-tapered muscular torso with sculpted pecs & rounded shoulders/traps
    body.tag = "body"
    hip_z = (0.29, 0.36, 0.38)[stage]
    top_z = (0.62, 0.78, 0.85)[stage]
    sh_w = (0.220, 0.335, 0.365)[stage]
    wa_w = (0.118, 0.155, 0.185)[stage]
    mid_z = (hip_z + top_z) * 0.52
    chest_z = top_z - (0.08, 0.10, 0.11)[stage]
    with mat_slot(body, "matte"):
        if stage == 0:
            # Athletic lean martial-artist pelvis, crisp waist taper, smooth ribcage/chest
            body.limb(
                [
                    ((0.0, 0.01, hip_z + 0.02), wa_w * 1.05, wa_w * 0.88),
                    ((0.0, 0.005, hip_z + 0.085), wa_w * 0.96, wa_w * 0.82),
                    ((0.0, -0.012, mid_z + 0.01), (wa_w + sh_w) * 0.46, wa_w * 0.90),
                    ((0.0, -0.028, chest_z), sh_w * 0.96, sh_w * 0.66),
                    ((0.0, -0.032, top_z), sh_w * 0.64, sh_w * 0.48),
                ],
                "main",
                segs=12,
                cap_start="main",
                cap_end="main",
            )
            body.sphere((0.0, 0.012, hip_z + 0.045), wa_w * 0.98, wa_w * 0.84, 0.040, "main", segs=12, rings=6)
            for side in (1, -1):
                body.sphere((sh_w * 0.90 * side, -0.025, chest_z + 0.015), 0.068, 0.064, 0.064, "main", segs=8, rings=5)
                # Smooth symmetric sculpted rib contours on flanks
                for rz_off, rx_mul in ((0.055, 0.62), (0.020, 0.58), (-0.015, 0.54)):
                    body.sphere((sh_w * rx_mul * side, -0.035, mid_z + rz_off), 0.034, 0.026, 0.016, "main", segs=7, rings=4)
        elif stage == 1:
            # Heroic V-tapered Machoke torso: tight waist, flaring lats, deep broad ribcage
            body.limb(
                [
                    ((0.0, 0.01, hip_z), wa_w * 1.02, wa_w * 0.86),
                    ((0.0, 0.002, hip_z + 0.09), wa_w * 0.96, wa_w * 0.84),
                    ((0.0, -0.012, mid_z + 0.01), (wa_w + sh_w) * 0.52, wa_w * 0.98),
                    ((0.0, -0.028, chest_z - 0.01), sh_w * 1.00, sh_w * 0.68),
                    ((0.0, -0.030, top_z), sh_w * 0.66, sh_w * 0.49),
                ],
                "main",
                segs=14,
                cap_start="trunks",
                cap_end="main",
            )
            for side in (1, -1):
                body.sphere((sh_w * 0.84 * side, -0.022, chest_z + 0.015), 0.102, 0.096, 0.092, "main", segs=10, rings=6)
                body.sphere((sh_w * 0.56 * side, -0.070, mid_z + 0.035), 0.074, 0.042, 0.058, "main", segs=8, rings=5)
                for az in (hip_z + 0.135, hip_z + 0.195):
                    body.sphere((0.042 * side, -wa_w * 0.82, az), 0.038, 0.022, 0.026, "main", segs=7, rings=4)
        else:
            # Massive broad-shouldered Machamp titan torso: deep lats, thick waist, sculpted abs & pecs
            body.limb(
                [
                    ((0.0, 0.01, hip_z), wa_w * 1.04, wa_w * 0.88),
                    ((0.0, 0.00, hip_z + 0.095), wa_w * 1.00, wa_w * 0.86),
                    ((0.0, -0.012, mid_z + 0.015), (wa_w + sh_w) * 0.56, wa_w * 1.02),
                    ((0.0, -0.028, chest_z), sh_w * 1.08, sh_w * 0.74),
                    ((0.0, -0.032, top_z), sh_w * 0.78, sh_w * 0.56),
                ],
                "main",
                segs=14,
                cap_start="trunks",
                cap_end="main",
            )
            for side in (1, -1):
                body.sphere((sh_w * 0.62 * side, -0.068, mid_z + 0.045), 0.092, 0.048, 0.070, "main", segs=8, rings=5)
                body.sphere((sh_w * 0.44 * side, -0.155, chest_z - 0.022), 0.115, 0.058, 0.084, "main", segs=9, rings=5)
                for az in (hip_z + 0.135, hip_z + 0.195, hip_z + 0.255):
                    body.sphere((0.046 * side, -wa_w * 0.82, az), 0.042, 0.024, 0.028, "main", segs=7, rings=4)

        # Sculpted pectoral slabs on front chest
        for side in (1, -1):
            body.sphere(
                (sh_w * 0.36 * side, -sh_w * 0.44, chest_z - 0.012),
                sh_w * 0.36,
                sh_w * 0.16,
                sh_w * 0.25,
                "main",
                segs=9,
                rings=5,
            )
        # Rounded trapezius into neck
        neck_bridge(body, (0.0, -0.035, top_z - 0.02), sh_w * 0.56, sh_w * 0.42, head_c, (0.8, 0.8, 0.8), "main", segs=10, head_r=head_r)

        # Black trunks + championship power-save belt with gold buckle on Machoke & Machamp
        if stage >= 1:
            is_champ = stage == 2
            body.sphere((0.0, 0.01, hip_z + 0.006), wa_w * 1.12, wa_w * 0.94, 0.096, "trunks", segs=14, rings=6)
            belt_z = hip_z + (0.078 if is_champ else 0.072)
            body.rounded_belt_or_collar((0.0, 0.0, belt_z), wa_w * 1.18, wa_w * 1.00, 0.106, "belt", "belt", segs=14)
            with mat_slot(body, "metal"):
                # Crisp gold belt trim + large championship buckle plate
                body.rounded_belt_or_collar((0.0, 0.0, belt_z), wa_w * 1.19, wa_w * 1.01, 0.028, "buckle", "buckle", segs=14)
                by = -wa_w * 1.00
                body.sphere((0.0, by, belt_z), 0.072 if is_champ else 0.066, 0.028, 0.064 if is_champ else 0.058, "buckle", segs=12, rings=6)
                body.sphere((0.0, by - 0.014, belt_z), 0.050 if is_champ else 0.046, 0.018, 0.044 if is_champ else 0.040, "buckle", segs=10, rings=5)
                for sx in (-0.115, 0.115):
                    body.sphere((sx, -wa_w * 0.85, belt_z), 0.022, 0.018, 0.022, "buckle", segs=8, rings=4)
            # Crimson center emblem on buckle
            p_y = -wa_w * 1.00 - 0.028
            if stage == 1:
                catmull_tube(
                    body,
                    [V(-0.010, p_y, belt_z - 0.024), V(-0.010, p_y, belt_z + 0.022)],
                    [(0.006, 0.006), (0.006, 0.006)],
                    segs=5, samples=1, pal_fn="stripe", cap_start="stripe", cap_end="stripe",
                )
                catmull_tube(
                    body,
                    [V(-0.010, p_y, belt_z + 0.022), V(0.010, p_y, belt_z + 0.020), V(0.014, p_y, belt_z + 0.008), V(0.010, p_y, belt_z - 0.002), V(-0.010, p_y, belt_z - 0.002)],
                    [(0.0055, 0.0055)] * 5,
                    segs=5, samples=1, pal_fn="stripe", cap_start="stripe", cap_end="stripe",
                )
            else:
                body.sphere((0.0, p_y, belt_z), 0.024, 0.012, 0.024, "stripe", segs=8, rings=4)

    # Sculpted 3-ridge cranial crest fins solidly fused into head (zero floating!)
    body.tag = "head"
    with mat_slot(body, "matte"):
        crest_pal = "crest_grey" if stage == 1 else "crest"
        crest_w = (0.022, 0.024, 0.026)[stage]
        crest_h = (0.052, 0.056, 0.060)[stage]
        for cx, h_scale in ((-0.052, 0.84), (0.0, 1.04), (0.052, 0.84)):
            p0 = V(cx * 0.85, -head_r[1] * 0.42, head_c[2] + head_r[2] * 0.36)
            p1 = V(cx * 0.96, -head_r[1] * 0.14, head_c[2] + head_r[2] + 0.026 * h_scale)
            p2 = V(cx * 1.02, head_r[1] * 0.38, head_c[2] + head_r[2] + 0.022 * h_scale)
            p3 = V(cx * 0.98, head_r[1] * 0.78, head_c[2] + head_r[2] * 0.24)
            catmull_tube(
                body,
                [p0, p1, p2, p3],
                [
                    (crest_w * 0.85, crest_h * 0.75),
                    (crest_w * 1.05, crest_h * h_scale),
                    (crest_w * 0.95, crest_h * 0.92 * h_scale),
                    (crest_w * 0.75, crest_h * 0.65),
                ],
                segs=7,
                samples=2,
                pal_fn=crest_pal,
                cap_start=crest_pal,
                cap_end=crest_pal,
                up_hint=V(0, 0, 1),
            )

    # Smooth tapered muscular arms (deltoid -> bicep -> elbow -> forearm -> clenched fist)
    arm_r = (0.058, 0.088, 0.094)[stage]
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        if stage == 2:
            # Seamlessly blended lower deltoid and upper trapezius/deltoid sockets
            body.sphere((sh_w * 0.86 * side, -0.020, chest_z + 0.015), 0.118, 0.110, 0.106, "main", segs=10, rings=6)
            body.sphere((sh_w * 0.62 * side, 0.035, top_z - 0.030), 0.125, 0.116, 0.110, "main", segs=10, rings=6)
        else:
            body.sphere((sh_w * 0.90 * side, -0.02, chest_z + 0.02), arm_r * 1.28, arm_r * 1.22, arm_r * 1.18, "main", segs=9, rings=5)

        body.tag = tag
        sh_in = V((sh_w * (0.58 if stage == 2 else 0.70)) * side, -0.02, chest_z + 0.02)
        sh = V((sh_w + 0.012) * side, -0.025, chest_z + 0.015)
        if stage == 2:
            body.sphere(sh, arm_r * 1.28, arm_r * 1.22, arm_r * 1.18, "main", segs=10, rings=6)

        if stage == 0:
            # Dynamic martial-artist fighting guard: left fist raised, right fist cocked forward
            bi = V((sh_w + 0.07) * side, -0.055, chest_z - (0.02 if side == 1 else 0.06))
            el = V((sh_w + 0.11) * side, -0.100, chest_z - (0.08 if side == 1 else 0.13))
            fa = V((sh_w + 0.07) * side, -0.190, chest_z + (0.02 if side == 1 else -0.04))
            wr = V((sh_w + 0.02) * side, -0.260, chest_z + (0.12 if side == 1 else 0.04))
        else:
            # Heroic brawler fighting guard
            bi = V((sh_w + 0.10) * side, -0.050, chest_z - (0.03 if side == 1 else 0.06))
            el = V((sh_w + 0.16) * side, -0.085, chest_z - (0.09 if side == 1 else 0.14))
            fa = V((sh_w + 0.13) * side, -0.180, chest_z + (0.01 if side == 1 else -0.06))
            wr = V((sh_w + 0.08) * side, -0.265, chest_z + (0.10 if side == 1 else 0.02))

        catmull_tube(
            body,
            [sh_in, sh, bi, el, fa, wr],
            [
                (arm_r * 1.18, arm_r * 1.08),
                (arm_r * 1.26, arm_r * 1.14),
                (arm_r * 1.06, arm_r * 0.98),
                (arm_r * 0.80, arm_r * 0.76),
                (arm_r * 0.94, arm_r * 0.88),
                (arm_r * 0.68, arm_r * 0.64),
            ],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        fwd = (wr - fa).normalized()
        knuckle_fist(body, wr + fwd * 0.034, fwd, V(-side, 0, 0), arm_r * 0.98, "main", "main")

        # Iconic crimson/red vertical muscle stripes on Machoke's biceps & forearms
        if stage == 1:
            out_dir = V(side, -0.28, 0.0).normalized()
            for s_off in (-0.020, 0.020):
                up_off = V(0.0, -0.01, s_off)
                b_pts = [
                    sh.lerp(bi, 0.30) + out_dir * (arm_r * 0.96) + up_off,
                    bi + out_dir * (arm_r * 0.98) + up_off,
                    bi.lerp(el, 0.75) + out_dir * (arm_r * 0.84) + up_off,
                ]
                catmull_tube(
                    body,
                    b_pts,
                    [(0.012, 0.012), (0.016, 0.016), (0.011, 0.011)],
                    segs=6,
                    samples=2,
                    pal_fn="stripe",
                    cap_start="stripe",
                    cap_end="stripe",
                )
                f_pts = [
                    el.lerp(fa, 0.25) + out_dir * (arm_r * 0.82) + up_off * 0.85,
                    fa + out_dir * (arm_r * 0.88) + up_off * 0.85,
                    fa.lerp(wr, 0.70) + out_dir * (arm_r * 0.74) + up_off * 0.75,
                ]
                catmull_tube(
                    body,
                    f_pts,
                    [(0.011, 0.011), (0.016, 0.016), (0.010, 0.010)],
                    segs=6,
                    samples=2,
                    pal_fn="stripe",
                    cap_start="stripe",
                    cap_end="stripe",
                )

        # Second upper pair of huge sculpted muscular arms on Machamp (seamlessly socketed)
        if stage == 2:
            sh2_in = V((sh_w * 0.42) * side, 0.020, top_z - 0.045)
            sh2 = V((sh_w * 0.82) * side, 0.055, top_z + 0.015)
            body.sphere(sh2, arm_r * 1.34, arm_r * 1.26, arm_r * 1.22, "main", segs=10, rings=6)
            bi2 = V((sh_w + 0.14) * side, 0.080, top_z + 0.13)
            el2 = V((sh_w + 0.23) * side, 0.075, top_z + 0.22)
            fa2 = V((sh_w + 0.20) * side, 0.005, top_z + 0.34)
            wr2 = V((sh_w + 0.14) * side, -0.065, top_z + 0.44)
            catmull_tube(
                body,
                [sh2_in, sh2, bi2, el2, fa2, wr2],
                [
                    (arm_r * 1.22, arm_r * 1.12),
                    (arm_r * 1.28, arm_r * 1.18),
                    (arm_r * 1.12, arm_r * 1.04),
                    (arm_r * 0.84, arm_r * 0.78),
                    (arm_r * 0.96, arm_r * 0.90),
                    (arm_r * 0.70, arm_r * 0.66),
                ],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(bi2 + V(0.0, -0.032, 0.015), arm_r * 0.92, arm_r * 0.82, arm_r * 0.82, "main", segs=8, rings=5)
            fwd2 = (wr2 - fa2).normalized()
            knuckle_fist(body, wr2 + fwd2 * 0.036, fwd2, V(-side, 0, 0), arm_r * 0.98, "main", "main")

    # Smooth athletic legs (broad quad thigh -> knee -> muscular calf -> grounded foot)
    leg_x = (0.120, 0.160, 0.180)[stage]
    thigh_r = (0.078, 0.114, 0.124)[stage]
    calf_r = (0.056, 0.084, 0.090)[stage]
    ank_r = (0.042, 0.060, 0.064)[stage]
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((leg_x * 0.88 * side, 0.01, hip_z + 0.02), thigh_r * 1.02, thigh_r * 1.00, thigh_r * 0.96, "main", segs=8, rings=5)
        body.tag = tag
        hip_p = V(leg_x * 0.84 * side, 0.01, hip_z + 0.02)
        thigh_p = V(leg_x * 1.04 * side, -0.02, hip_z * 0.72)
        knee_p = V(leg_x * 1.06 * side, -0.055, hip_z * 0.48)
        calf_p = V(leg_x * 1.04 * side, 0.008, hip_z * 0.30)
        ank_p = V(leg_x * 1.02 * side, -0.015, 0.045)
        catmull_tube(
            body,
            [hip_p, thigh_p, knee_p, calf_p, ank_p],
            [
                (thigh_r * 0.96, thigh_r * 0.92),
                (thigh_r, thigh_r * 0.96),
                (calf_r * 0.96, calf_r * 0.92),
                (calf_r * 1.08, calf_r * 1.04),
                (ank_r, ank_r * 0.94),
            ],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        arched_paw(
            body,
            leg_x * 1.02 * side,
            -0.035,
            0.0,
            0.092 + 0.02 * stage,
            0.155 + 0.03 * stage,
            0.050 + 0.008 * stage,
            "main",
            pal_claw="horn",
            claw_count=2,
        )

    # Lizard-like tapering tail on Machop (curved slightly to the side so it reads in 3/4 view)
    body.tag = "tail"
    if stage == 0:
        catmull_tube(
            body,
            [V(0.0, 0.02, 0.31), V(0.02, 0.16, 0.27), V(0.06, 0.31, 0.28), V(0.09, 0.43, 0.36)],
            [(0.076, 0.072), (0.058, 0.056), (0.038, 0.036), (0.012, 0.012)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        tail_a, tail_b = (0.0, 0.08, 0.30), (0.09, 0.43, 0.36)
    else:
        tail_a, tail_b = (0.0, 0.14, hip_z), (0.0, 0.20, hip_z)

    bones = bone_set(
        hip_z,
        top_z,
        head_c,
        head_c[2] + head_r[2] + 0.12,
        tail_a,
        tail_b,
        ((sh_w * 0.90, -0.02, chest_z + 0.02), (sh_w + 0.08, -0.26, chest_z + 0.10)),
        ((-sh_w * 0.90, -0.02, chest_z + 0.02), (-sh_w - 0.08, -0.26, chest_z + 0.02)),
        ((leg_x * 0.90, 0.0, hip_z + 0.015), (leg_x, -0.06, 0.02)),
        ((-leg_x * 0.90, 0.0, hip_z + 0.015), (-leg_x, -0.06, 0.02)),
        body_y=-0.02,
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# ======================================================================================
# GROWLITHE LINE  (Growlithe / Arcanine)
# ======================================================================================
def _build_growlithe_v43(spec: dict):
    """High-detail v52 Growlithe (#058): super fluffy heroic fire-puppy with swept pompadour, spiky ruff, crisp tiger stripes & plume tail."""
    head_c = (0.0, -0.275, 0.585)
    head_r = (0.186, 0.174, 0.170)
    chest_p = V(0.0, -0.175, 0.378)
    mid_p = V(0.0, 0.035, 0.346)
    hip_p = V(0.0, 0.240, 0.354)
    chest_rx, chest_rz = 0.236, 0.212
    mid_rx, mid_rz = 0.188, 0.174
    hip_rx, hip_rz = 0.212, 0.192
    leg_x, front_y, back_y, leg_r = 0.162, -0.175, 0.232, 0.068

    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "stripe_blk": "#16171f",
            "ear_in": "#2b1a14",
            "cream_dk": "#e2d2ad",
            "orange_dk": "#c75e1e",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.79, 0.73),
        sculpt_segs=18,
        sculpt_rings=10,
    )

    def _flush_stripe(pts, norms, half_widths, out_d=0.008, in_d=0.015, pal_k="stripe_blk"):
        """Crisp surface-hugging tapered tiger-stripe band lofted flush along exact surface normals."""
        n = len(pts)
        rings = []
        for i, (p, nm, hw) in enumerate(zip(pts, norms, half_widths)):
            od = out_d[i] if isinstance(out_d, (list, tuple)) else out_d
            nm_n = nm.normalized()
            if i == 0:
                tan = (pts[1] - pts[0]).normalized()
            elif i == n - 1:
                tan = (pts[-1] - pts[-2]).normalized()
            else:
                tan = (pts[i + 1] - pts[i - 1]).normalized()
            side_ax = tan.cross(nm_n)
            if side_ax.length < 1e-5:
                side_ax = V(0.0, 1.0, 0.0)
            else:
                side_ax.normalize()
            rings.append([
                p + nm_n * od,
                p + side_ax * hw + nm_n * (od * 0.25),
                p - nm_n * in_d,
                p - side_ax * hw + nm_n * (od * 0.25),
            ])
        body.loft(rings, pal_k, closed=True, cap_start=pal_k, cap_end=pal_k)

    def _growlithe_paw(cx, cy, w, l, h):
        rx, ry = w * 0.5, l * 0.5
        p0 = core.ellipse_ring(cx, cy, 0.001, rx * 0.80, ry * 0.82, 10)
        p1 = core.ellipse_ring(cx, cy, 0.015, rx * 0.86, ry * 0.88, 10)
        body.loft([p0, p1], "stripe_blk", closed=True, cap_start="stripe_blk", cap_end="stripe_blk")
        r0 = core.ellipse_ring(cx, cy, 0.009, rx * 0.90, ry * 0.92, 12)
        r1 = core.ellipse_ring(cx, cy - ry * 0.04, h * 0.50, rx * 1.05, ry * 1.05, 12)
        r2 = core.ellipse_ring(cx, cy + ry * 0.04, h, rx * 0.70, ry * 0.68, 12)
        body.loft([r0, r1, r2], "main", closed=True, cap_start="stripe_blk", cap_end="main")
        for frac in (-0.44, 0.0, 0.44):
            dx = frac * (w * 0.50)
            toe_y = cy - ry * 0.82 + abs(frac) * ry * 0.14
            body.sphere((cx + dx, toe_y, 0.012), rx * 0.28, ry * 0.28, 0.012, "stripe_blk", segs=6, rings=4)
            body.sphere((cx + dx, toe_y, h * 0.42), rx * 0.31, ry * 0.30, h * 0.36, "main", segs=7, rings=4)
            with mat_slot(body, "gloss"):
                base = V(cx + dx, toe_y - ry * 0.18, h * 0.32)
                tip = V(cx + dx + frac * 0.014, toe_y - ry * 0.52, 0.005)
                body.cone(base, tip, 0.012, "horn", segs=6, r_tip=0.003)

    # 1) Sculpted athletic canine torso (20 segs) + exact spline sampling for flush stripes
    body.tag = "body"
    torso_ctrl = [
        chest_p + V(0.0, -0.055, 0.015),
        chest_p,
        chest_p.lerp(mid_p, 0.50),
        mid_p,
        mid_p.lerp(hip_p, 0.50),
        hip_p,
        hip_p + V(0.0, 0.065, -0.015),
    ]
    torso_rads = [
        (chest_rx * 0.72, chest_rz * 0.72),
        (chest_rx, chest_rz),
        ((chest_rx + mid_rx) * 0.51, (chest_rz + mid_rz) * 0.51),
        (mid_rx, mid_rz),
        ((mid_rx + hip_rx) * 0.50, (mid_rz + hip_rz) * 0.50),
        (hip_rx, hip_rz),
        (hip_rx * 0.62, hip_rz * 0.62),
    ]
    with mat_slot(body, "matte"):
        t_pts_s, _t_tans = catmull_tube(
            body,
            torso_ctrl,
            torso_rads,
            segs=20,
            samples=4,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        t_rads_s = core.catmull([V(r[0], r[1], 0.0) for r in torso_rads], samples=4)

        neck_base = chest_p + V(0.0, -0.02, chest_rz * 0.44)
        neck_mid = neck_base.lerp(V(*head_c), 0.52) + V(0.0, -0.015, 0.0)
        catmull_tube(
            body,
            [neck_base, neck_mid, V(*head_c) + V(0.0, 0.02, -head_r[2] * 0.36)],
            [
                (chest_rx * 0.64, chest_rx * 0.60),
                (head_r[0] * 0.74, head_r[1] * 0.70),
                (head_r[0] * 0.66, head_r[1] * 0.62),
            ],
            segs=14,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

        def _query_torso_at_y(y_q: float):
            for k in range(len(t_pts_s) - 1):
                p0, p1 = t_pts_s[k], t_pts_s[k + 1]
                if p0.y <= y_q <= p1.y:
                    u = (y_q - p0.y) / max(1e-5, p1.y - p0.y)
                    p = p0.lerp(p1, u)
                    r = t_rads_s[k].lerp(t_rads_s[k + 1], u)
                    return p.z, r.x, r.y
            return mid_p.z, mid_rx, mid_rz

        # 4 crisp symmetric jet-black tiger stripes curving smoothly along back & flanks (11 dense samples, zero stair-step!)
        stripe_specs = (
            (-0.045, 0.020, (1.50, 1.32, 1.14, 0.94, 0.74, 0.54, 0.34, 0.16, 0.00, -0.12, -0.22)),
            (0.045, 0.022, (1.50, 1.32, 1.14, 0.94, 0.74, 0.54, 0.34, 0.16, 0.00, -0.12, -0.22)),
            (0.135, 0.021, (1.50, 1.32, 1.14, 0.94, 0.74, 0.54, 0.34, 0.16, 0.00, -0.12, -0.20)),
            (0.220, 0.018, (1.48, 1.30, 1.12, 0.92, 0.72, 0.52, 0.34, 0.18, 0.04, -0.08, -0.16)),
        )
        for y_base, sw, phis in stripe_specs:
            hws = [sw * 0.24, sw * 0.62, sw * 0.90, sw * 1.08, sw * 1.14, sw * 1.10, sw * 1.00, sw * 0.84, sw * 0.64, sw * 0.42, sw * 0.18]
            ods = [0.007, 0.009, 0.010, 0.011, 0.011, 0.011, 0.010, 0.009, 0.008, 0.006, 0.004]
            for side in (1, -1):
                s_pts, s_nrm = [], []
                for ph in phis:
                    py = y_base + 0.022 * (1.0 - ph / 1.52)
                    cz_s, rx_s, rz_s = _query_torso_at_y(py)
                    px = rx_s * math.cos(ph) * side
                    pz = cz_s + rz_s * math.sin(ph)
                    s_pts.append(V(px, py, pz))
                    s_nrm.append(V(math.cos(ph) * side / max(1e-4, rx_s), 0.0, math.sin(ph) / max(1e-4, rz_s)))
                _flush_stripe(s_pts, s_nrm, hws, out_d=ods, in_d=0.016)

        # 2) Thick spiky fluffy cream chest ruff & shoulder mane (strictly L/R symmetric, zero flat accordion collar!)
        ruff_c = V(0.0, -0.215, 0.435)
        body.rounded_belt_or_collar(ruff_c + V(0.0, 0.018, 0.015), 0.136, 0.122, 0.105, "cream", "cream_dk", segs=16)
        # Upper neck-framing sculpted spiky plumes
        for row_cnt, row_rx, row_ry, p_len, p_w, z_off, droop, ang_span in (
            (9, 0.145, 0.132, 0.135, 0.126, -0.022, -0.092, 1.36),
            (7, 0.134, 0.122, 0.108, 0.114, 0.032, -0.052, 1.24),
        ):
            for i in range(row_cnt):
                frac = -1.0 + 2.0 * i / max(1, row_cnt - 1)
                ang = -math.pi * 0.5 + frac * ang_span
                dv = V(math.cos(ang), math.sin(ang), 0.0)
                front_w = max(0.0, -dv.y)
                ln = p_len * (1.0 + 0.24 * front_w)
                dr = droop * (1.0 + 0.36 * front_w)
                b_pt = ruff_c + V(dv.x * row_rx * 0.54, dv.y * row_ry * 0.54, z_off)
                m_pt = ruff_c + V(dv.x * (row_rx + ln * 0.52), dv.y * (row_ry + ln * 0.52) + 0.026 * abs(dv.x), z_off + dr * 0.36)
                t_pt = ruff_c + V(dv.x * (row_rx + ln), dv.y * (row_ry + ln) + 0.062 * abs(dv.x), z_off + dr)
                body.fur_plume(b_pt, m_pt, t_pt, p_w, p_w * 0.66, "cream", "hi", segs=7)

        # Deep lush front V-bib cascade plunging richly down chest between forelegs (strictly L/R symmetric!)
        bib_c = chest_p + V(0.0, -chest_rx * 0.36, 0.045)
        body.sphere(bib_c + V(0.0, -0.022, -0.015), 0.150, 0.122, 0.126, "cream", segs=14, rings=6)
        body.fur_plume(bib_c + V(0.0, -0.01, 0.06), bib_c + V(0.0, -0.11, -0.06), bib_c + V(0.0, -0.06, -0.22), 0.210, 0.136, "cream", "hi", segs=8)
        body.fur_plume(bib_c + V(0.0, -0.02, 0.01), bib_c + V(0.0, -0.11, -0.11), bib_c + V(0.0, -0.04, -0.28), 0.184, 0.118, "cream", "hi", segs=8)
        for side in (1, -1):
            body.fur_plume(
                bib_c + V(0.054 * side, -0.02, 0.05),
                bib_c + V(0.128 * side, -0.08, -0.06),
                bib_c + V(0.110 * side, 0.00, -0.20),
                0.168,
                0.108,
                "cream",
                "hi",
                segs=7,
            )
            body.fur_plume(
                bib_c + V(0.105 * side, 0.02, 0.05),
                bib_c + V(0.210 * side, 0.10, -0.02),
                bib_c + V(0.215 * side, 0.22, -0.10),
                0.142,
                0.090,
                "cream",
                "hi",
                segs=7,
            )
            body.fur_plume(
                neck_mid + V(0.090 * side, 0.02, 0.02),
                neck_mid + V(0.195 * side, 0.14, 0.02),
                neck_mid + V(0.215 * side, 0.29, -0.04),
                0.135,
                0.086,
                "cream",
                "hi",
                segs=7,
            )

    # 3) Head: big rounded dark-lined puppy ears + lush forehead-sweeping cream pompadour + cheek ruffs
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Big rounded dark-lined puppy ears deeply seated inside skull (base_out == 0)
            ear_b = V(hx + head_r[0] * 0.30 * side, hy + head_r[1] * 0.06, hz + head_r[2] * 0.24)
            ear_m = ear_b + V(0.128 * side, 0.008, 0.118)
            ear_t = ear_b + V(0.184 * side, 0.032, 0.182)
            curved_blade(body, ear_b, ear_m, ear_t, 0.126, 0.162, 0.052, "main", "main", up_hint=V(0, -1, 0))
            curved_blade(
                body,
                ear_b + V(0.010 * side, -0.018, 0.006),
                ear_m + V(0.005 * side, -0.020, 0.004),
                ear_t * 0.85 + ear_b * 0.15 + V(0.0, -0.016, 0.0),
                0.086,
                0.112,
                0.020,
                "ear_in",
                "ear_in",
                up_hint=V(0, -1, 0),
            )
            # Sweeping fluffy cream cheek & jaw tufts framing Joe's face cleanly into chest ruff
            for dz_r, dy_t, dx_t, dz_t, w_r in (
                (0.02, 0.12, 0.23, -0.02, 0.124),
                (-0.05, 0.10, 0.22, -0.06, 0.122),
                (-0.11, 0.08, 0.18, -0.10, 0.112),
            ):
                bp = V(hx + head_r[0] * 0.34 * side, hy + head_r[1] * 0.04, hz + dz_r)
                mp = bp + V(dx_t * 0.56 * side, dy_t * 0.45, dz_t * 0.35 + 0.02)
                tp = bp + V(dx_t * side, dy_t, dz_t)
                body.fur_plume(bp, mp, tp, w_r, w_r * 0.65, "cream", "hi", segs=7)

        # Lush sculpted cream pompadour hair crest sweeping gracefully from upper forehead over the crown!
        crown_front = V(hx, hy - head_r[1] * 0.26, hz + head_r[2] * 0.60)
        crown_anchor = V(hx, hy + head_r[1] * 0.04, hz + head_r[2] * 0.34)
        body.sphere(V(hx, hy + 0.01, hz + head_r[2] * 0.72), 0.140, 0.154, 0.100, "cream", segs=14, rings=6)
        # Cohesive overlapping pompadour wave billows (thick lush crest, no thin separated spike gaps in side view)
        body.fur_plume(crown_front, (hx, hy - 0.065, hz + 0.235), (hx, hy + 0.095, hz + 0.330), 0.198, 0.152, "cream", "hi", segs=8)
        body.fur_plume(crown_anchor, (hx, hy + 0.035, hz + 0.235), (hx, hy + 0.215, hz + 0.268), 0.186, 0.148, "cream", "hi", segs=8)
        body.fur_plume(crown_anchor + V(0.0, 0.03, 0.0), (hx, hy + 0.135, hz + 0.188), (hx, hy + 0.295, hz + 0.185), 0.168, 0.134, "cream", "hi", segs=7)
        for side in (1, -1):
            body.fur_plume(
                crown_front + V(0.026 * side, 0.01, -0.01),
                (hx + 0.086 * side, hy - 0.035, hz + 0.205),
                (hx + 0.130 * side, hy + 0.105, hz + 0.238),
                0.156,
                0.118,
                "cream",
                "hi",
                segs=8,
            )
            body.fur_plume(
                crown_anchor + V(0.038 * side, 0.01, -0.01),
                (hx + 0.116 * side, hy + 0.050, hz + 0.168),
                (hx + 0.160 * side, hy + 0.190, hz + 0.168),
                0.136,
                0.106,
                "cream",
                "hi",
                segs=7,
            )

    # 4) Solidly shoulder/hip-seated sturdy quadruped legs, crisp flush stripes & 3-toed dark-padded paws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((leg_x * 0.70 * side, front_y + 0.01, chest_p.z + 0.01), leg_r * 1.28, leg_r * 1.40, leg_r * 1.32, "main", segs=10, rings=5)
        body.tag = tag
        body.sphere((leg_x * 0.84 * side, front_y, chest_p.z + 0.012), leg_r * 1.16, leg_r * 1.24, leg_r * 1.18, "main", segs=10, rings=5)
        sh = V(leg_x * 0.86 * side, front_y, chest_p.z + 0.030)
        el = V(leg_x * 1.00 * side, front_y + 0.042, chest_p.z * 0.56)
        wr = V(leg_x * side, front_y - 0.014, 0.044)
        fl_ctrl = [sh, sh.lerp(el, 0.52), el, wr]
        fl_rads = [(leg_r * 1.18, leg_r * 1.12), (leg_r * 1.04, leg_r * 1.00), (leg_r * 0.92, leg_r * 0.88), (leg_r * 0.82, leg_r * 0.78)]
        with mat_slot(body, "matte"):
            fl_pts, _ = catmull_tube(body, fl_ctrl, fl_rads, segs=14, samples=3, pal_fn="main", cap_start="main", cap_end="main")
            fl_rs = core.catmull([V(r[0], r[1], 0.0) for r in fl_rads], samples=3)
            for frac in (0.48, 0.74):
                idx_fl = min(len(fl_pts) - 2, max(1, int(len(fl_pts) * frac)))
                p_fl = fl_pts[idx_fl]
                r_flx, r_fly = fl_rs[idx_fl].x, fl_rs[idx_fl].y
                _flush_stripe(
                    [
                        p_fl + V(-r_flx * 0.86 * side, -r_fly * 0.44, 0.020),
                        p_fl + V(-r_flx * 0.42 * side, -r_fly * 0.84, 0.002),
                        p_fl + V(0.0, -r_fly * 1.00, -0.012),
                        p_fl + V(r_flx * 0.42 * side, -r_fly * 0.84, 0.002),
                        p_fl + V(r_flx * 0.86 * side, -r_fly * 0.44, 0.020),
                    ],
                    [
                        V(-0.72 * side, -0.68, 0.0),
                        V(-0.38 * side, -0.92, 0.0),
                        V(0.0, -1.0, 0.0),
                        V(0.38 * side, -0.92, 0.0),
                        V(0.72 * side, -0.68, 0.0),
                    ],
                    [0.006, 0.013, 0.016, 0.013, 0.006],
                    out_d=0.010,
                    in_d=0.014,
                )
            _growlithe_paw(leg_x * side, front_y - 0.028, leg_r * 2.30, leg_r * 2.86, 0.046)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((leg_x * 0.70 * side, back_y - 0.01, hip_p.z + 0.01), leg_r * 1.20, leg_r * 1.34, leg_r * 1.26, "main", segs=10, rings=5)
        body.tag = tag
        body.sphere((leg_x * 0.82 * side, back_y, hip_p.z + 0.012), leg_r * 1.14, leg_r * 1.22, leg_r * 1.16, "main", segs=10, rings=5)
        hp = V(leg_x * 0.84 * side, back_y, hip_p.z + 0.030)
        kn = V(leg_x * 1.00 * side, back_y - 0.050, hip_p.z * 0.62)
        hk = V(leg_x * side, back_y + 0.054, hip_p.z * 0.30)
        an = V(leg_x * side, back_y + 0.010, 0.044)
        hl_ctrl = [hp, kn, hk, an]
        hl_rads = [(leg_r * 1.24, leg_r * 1.18), (leg_r * 0.96, leg_r * 0.92), (leg_r * 0.82, leg_r * 0.78), (leg_r * 0.76, leg_r * 0.72)]
        with mat_slot(body, "matte"):
            hl_pts, _ = catmull_tube(body, hl_ctrl, hl_rads, segs=14, samples=3, pal_fn="main", cap_start="main", cap_end="main")
            hl_rs = core.catmull([V(r[0], r[1], 0.0) for r in hl_rads], samples=3)
            for frac in (0.45, 0.68):
                idx_hl = min(len(hl_pts) - 2, max(1, int(len(hl_pts) * frac)))
                pc = hl_pts[idx_hl]
                rx_h = hl_rs[idx_hl].x
                ry_h = hl_rs[idx_hl].y
                _flush_stripe(
                    [
                        pc + V(rx_h * 0.44 * side, -ry_h * 0.90, 0.024),
                        pc + V(rx_h * 0.84 * side, -ry_h * 0.54, 0.012),
                        pc + V(rx_h * 1.02 * side, 0.0, 0.0),
                        pc + V(rx_h * 0.84 * side, ry_h * 0.54, -0.012),
                        pc + V(rx_h * 0.44 * side, ry_h * 0.90, -0.024),
                    ],
                    [
                        V(0.46 * side, -0.88, 0.10),
                        V(0.84 * side, -0.54, 0.05),
                        V(1.0 * side, 0.0, 0.0),
                        V(0.84 * side, 0.54, -0.05),
                        V(0.46 * side, 0.88, -0.10),
                    ],
                    [0.005, 0.012, 0.015, 0.012, 0.005],
                    out_d=0.010,
                    in_d=0.014,
                )
            _growlithe_paw(leg_x * side, back_y - 0.010, leg_r * 2.30, leg_r * 2.86, 0.046)

    # 5) Big lush upward-curling cream plume tail (billowing layered fur puffs along the curl!)
    body.tag = "body"
    tb = hip_p + V(0.0, 0.06, 0.03)
    with mat_slot(body, "matte"):
        body.sphere(tb, 0.080, 0.080, 0.074, "main", segs=10, rings=5)
        body.tag = "tail"
        t_pts = [
            tb,
            tb + V(0.0, 0.11, 0.05),
            tb + V(0.0, 0.22, 0.16),
            tb + V(0.0, 0.22, 0.29),
            tb + V(0.0, 0.09, 0.37),
        ]
        catmull_tube(
            body,
            t_pts,
            [(0.066, 0.066), (0.118, 0.112), (0.146, 0.136), (0.128, 0.118), (0.056, 0.052)],
            segs=14,
            samples=3,
            pal_fn="cream",
            cap_start="main",
            cap_end="cream",
        )
        t_low, t_mid, t_crest, t_tip = t_pts[1], t_pts[2], t_pts[3], t_pts[4]
        body.fur_plume(t_crest, t_tip + V(0.0, -0.01, 0.06), t_tip + V(0.0, -0.09, 0.11), 0.180, 0.136, "cream", "hi", segs=8)
        body.fur_plume(t_mid, t_crest + V(0.0, 0.08, 0.06), t_tip + V(0.0, 0.02, 0.12), 0.188, 0.142, "cream", "hi", segs=8)
        body.fur_plume(t_low, t_mid + V(0.0, 0.10, 0.02), t_crest + V(0.0, 0.12, 0.03), 0.172, 0.128, "cream", "hi", segs=8)
        body.fur_plume(tb + V(0.0, 0.02, 0.01), t_low + V(0.0, 0.08, -0.02), t_mid + V(0.0, 0.12, -0.02), 0.156, 0.118, "cream", "hi", segs=8)
        for side in (1, -1):
            body.fur_plume(
                t_mid + V(0.032 * side, 0.02, 0.02),
                t_crest + V(0.088 * side, 0.05, 0.05),
                t_tip + V(0.068 * side, -0.02, 0.09),
                0.146,
                0.106,
                "cream",
                "hi",
                segs=7,
            )
            body.fur_plume(
                t_low + V(0.028 * side, 0.03, 0.00),
                t_mid + V(0.086 * side, 0.06, 0.01),
                t_crest + V(0.092 * side, 0.11, 0.02),
                0.138,
                0.100,
                "cream",
                "hi",
                segs=7,
            )

    bones = [
        ("Root", None, (0.0, 0.02, hip_p.z * 0.85), (0.0, 0.02, hip_p.z)),
        ("Body", "Root", (0.0, 0.02, hip_p.z), (0.0, chest_p.y, chest_p.z)),
        ("Head", "Body", (0.0, chest_p.y, chest_p.z), (0.0, head_c[1], head_c[2] + head_r[2] + 0.10)),
        ("Tail", "Body", tuple(tb), tuple(tb + V(0.0, 0.20, 0.36))),
        ("Arm.L", "Root", (leg_x, front_y, chest_p.z), (leg_x, front_y, 0.02)),
        ("Arm.R", "Root", (-leg_x, front_y, chest_p.z), (-leg_x, front_y, 0.02)),
        ("Leg.L", "Root", (leg_x, back_y, hip_p.z), (leg_x, back_y, 0.02)),
        ("Leg.R", "Root", (-leg_x, back_y, hip_p.z), (-leg_x, back_y, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


def build_growlithe_line(spec: dict):
    is_arc = spec["id"] == "arcaninejoe"
    if not is_arc:
        _build_growlithe_v43(spec)
        return

    head_c = (0.0, -0.45, 0.96)
    head_r = (0.205, 0.190, 0.185)
    chest_p = V(0.0, -0.275, 0.620)
    mid_p = V(0.0, 0.055, 0.560)
    hip_p = V(0.0, 0.365, 0.555)
    chest_rx, chest_rz = 0.285, 0.262
    mid_rx, mid_rz = 0.208, 0.194
    hip_rx, hip_rz = 0.238, 0.214
    leg_x, front_y, back_y, leg_r = 0.210, -0.255, 0.355, 0.086

    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "stripe_blk": "#1b1c24",
            "ear_in": "#3b2318",
            "nose": "#1b1d24",
            "cream_dk": "#dfd0ac",
            "orange_dk": "#c75e1e",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.78, 0.72),
        sculpt_segs=18,
        sculpt_rings=10,
    )

    def _windswept_plume(base, mid, tip, width, thick=None, pal_m="cream", pal_t="hi", segs=7):
        """Crisp faceted windswept fur-mane plume with sculpted ridge & gentle taper (never a dough ball)."""
        th = thick if thick is not None else width * 0.62
        body.fur_plume(base, mid, tip, width, th, pal_m, pal_t, segs=segs)

    def _flush_stripe(pts, norms, half_widths, out_d=0.006, in_d=0.012, pal_k="stripe_blk"):
        """Crisp surface-hugging tapered tiger-stripe ribbon lofted flush along exact surface normals."""
        n = len(pts)
        rings = []
        for i, (p, nm, hw) in enumerate(zip(pts, norms, half_widths)):
            od = out_d[i] if isinstance(out_d, (list, tuple)) else out_d
            nm_n = nm.normalized()
            if i == 0:
                tan = (pts[1] - pts[0]).normalized()
            elif i == n - 1:
                tan = (pts[-1] - pts[-2]).normalized()
            else:
                tan = (pts[i + 1] - pts[i - 1]).normalized()
            side_ax = tan.cross(nm_n)
            if side_ax.length < 1e-5:
                side_ax = V(0.0, 1.0, 0.0)
            else:
                side_ax.normalize()
            rings.append([
                p + nm_n * od,
                p + side_ax * hw + nm_n * (od * 0.25),
                p - nm_n * in_d,
                p - side_ax * hw + nm_n * (od * 0.25),
            ])
        body.loft(rings, pal_k, closed=True, cap_start=pal_k, cap_end=pal_k)

    def _arcanine_paw(cx, cy, w, l, h):
        """Dark-pawed 3-clawed canine foot with dark charcoal sole/toe pads & 3 crisp claws."""
        rx, ry = w * 0.5, l * 0.5
        p0 = core.ellipse_ring(cx, cy, 0.001, rx * 0.84, ry * 0.86, 10)
        p1 = core.ellipse_ring(cx, cy, 0.018, rx * 0.90, ry * 0.92, 10)
        body.loft([p0, p1], "stripe_blk", closed=True, cap_start="stripe_blk", cap_end="stripe_blk")
        r0 = core.ellipse_ring(cx, cy, 0.010, rx * 0.88, ry * 0.90, 10)
        r1 = core.ellipse_ring(cx, cy - ry * 0.04, h * 0.50, rx * 1.04, ry * 1.04, 10)
        r2 = core.ellipse_ring(cx, cy + ry * 0.04, h, rx * 0.68, ry * 0.66, 10)
        body.loft([r0, r1, r2], "main", closed=True, cap_start="stripe_blk", cap_end="main")
        for frac in (-0.42, 0.0, 0.42):
            dx = frac * (w * 0.52)
            toe_y = cy - ry * 0.82 + abs(frac) * ry * 0.14
            body.sphere((cx + dx, toe_y, 0.014), rx * 0.32, ry * 0.32, 0.014, "stripe_blk", segs=6, rings=4)
            body.sphere((cx + dx, toe_y, h * 0.44), rx * 0.33, ry * 0.31, h * 0.36, "main", segs=6, rings=4)
            with mat_slot(body, "gloss"):
                base = V(cx + dx, toe_y - ry * 0.20, h * 0.34)
                tip = V(cx + dx + frac * 0.016, toe_y - ry * 0.60, 0.006)
                body.cone(base, tip, 0.016, "horn", segs=6, r_tip=0.003)

    # 1) Towering regal muscular canine torso (18 segs) + exact spline sampling for flush jagged stripes
    body.tag = "body"
    torso_ctrl = [
        chest_p + V(0.0, -0.085, 0.015),
        chest_p,
        chest_p.lerp(mid_p, 0.50),
        mid_p,
        mid_p.lerp(hip_p, 0.50),
        hip_p,
        hip_p + V(0.0, 0.085, -0.015),
    ]
    torso_rads = [
        (chest_rx * 0.72, chest_rz * 0.72),
        (chest_rx, chest_rz),
        ((chest_rx + mid_rx) * 0.51, (chest_rz + mid_rz) * 0.51),
        (mid_rx, mid_rz),
        ((mid_rx + hip_rx) * 0.50, (mid_rz + hip_rz) * 0.50),
        (hip_rx, hip_rz),
        (hip_rx * 0.62, hip_rz * 0.62),
    ]
    with mat_slot(body, "matte"):
        t_pts_s, _t_tans = catmull_tube(
            body,
            torso_ctrl,
            torso_rads,
            segs=18,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        t_rads_s = core.catmull([V(r[0], r[1], 0.0) for r in torso_rads], samples=3)

        neck_base = chest_p + V(0.0, -0.025, chest_rz * 0.46)
        neck_mid = neck_base.lerp(V(*head_c), 0.52) + V(0.0, -0.015, 0.0)
        catmull_tube(
            body,
            [neck_base, neck_mid, V(*head_c) + V(0.0, 0.02, -head_r[2] * 0.36)],
            [
                (chest_rx * 0.66, chest_rx * 0.62),
                (head_r[0] * 0.76, head_r[1] * 0.72),
                (head_r[0] * 0.68, head_r[1] * 0.64),
            ],
            segs=14,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

        def _query_torso_at_y(y_q: float):
            for k in range(len(t_pts_s) - 1):
                p0, p1 = t_pts_s[k], t_pts_s[k + 1]
                if p0.y <= y_q <= p1.y:
                    u = (y_q - p0.y) / max(1e-5, p1.y - p0.y)
                    p = p0.lerp(p1, u)
                    r = t_rads_s[k].lerp(t_rads_s[k + 1], u)
                    return p.z, r.x, r.y
            return mid_p.z, mid_rx, mid_rz

        stripe_specs = (
            (-0.070, 0.022, (1.50, 1.32, 1.12, 0.90, 0.66, 0.42, 0.18, -0.04, -0.22), (0.000, 0.012, 0.022, 0.006, 0.024, 0.036, 0.020, 0.028, 0.036)),
            (0.055, 0.024, (1.50, 1.32, 1.12, 0.90, 0.66, 0.42, 0.18, -0.04, -0.22), (0.000, 0.014, 0.026, 0.006, 0.026, 0.040, 0.022, 0.032, 0.040)),
            (0.185, 0.024, (1.50, 1.32, 1.12, 0.90, 0.66, 0.42, 0.18, -0.04, -0.22), (0.000, 0.012, 0.024, 0.004, 0.024, 0.038, 0.020, 0.030, 0.038)),
            (0.305, 0.022, (1.50, 1.32, 1.12, 0.90, 0.66, 0.42, 0.18, -0.02, -0.18), (0.000, 0.010, 0.022, 0.004, 0.022, 0.034, 0.018, 0.026, 0.032)),
        )
        for y_base, sw, phis, jags in stripe_specs:
            hws = [sw * 0.28, sw * 0.72, sw * 1.00, sw * 1.14, sw * 1.14, sw * 1.02, sw * 0.84, sw * 0.58, sw * 0.22]
            ods = [0.006, 0.008, 0.009, 0.009, 0.009, 0.008, 0.007, 0.005, 0.003]
            for side in (1, -1):
                s_pts, s_nrm = [], []
                for ph, jag_y in zip(phis, jags):
                    py = y_base + jag_y
                    cz_s, rx_s, rz_s = _query_torso_at_y(py)
                    px = rx_s * math.cos(ph) * side
                    pz = cz_s + rz_s * math.sin(ph)
                    s_pts.append(V(px, py, pz))
                    s_nrm.append(V(math.cos(ph) * side / max(1e-4, rx_s), 0.0, math.sin(ph) / max(1e-4, rz_s)))
                _flush_stripe(s_pts, s_nrm, hws, out_d=ods, in_d=0.014)

        # 2) MASSIVE windswept multi-tiered golden-cream chest mane & shoulder cape (meeting jaw seamlessly!)
        ruff_c = V(0.0, -0.325, 0.745)
        body.rounded_belt_or_collar(ruff_c + V(0.0, 0.020, 0.018), 0.175, 0.155, 0.130, "cream", "cream_dk", segs=16)
        # Upper throat-framing collar plumes & flared mane tiers (no bald orange gap under chin!)
        for row_cnt, row_rx, row_ry, p_len, p_w, z_off, droop, ang_span in (
            (11, 0.195, 0.172, 0.172, 0.160, -0.055, -0.118, 1.52),
            (9, 0.176, 0.156, 0.145, 0.145, 0.015, -0.062, 1.38),
            (7, 0.158, 0.142, 0.115, 0.132, 0.068, -0.024, 1.24),
        ):
            for i in range(row_cnt):
                frac = -1.0 + 2.0 * i / max(1, row_cnt - 1)
                ang = -math.pi * 0.5 + frac * ang_span
                dv = V(math.cos(ang), math.sin(ang), 0.0)
                front_w = max(0.0, -dv.y)
                ln = p_len * (1.0 + 0.22 * front_w)
                dr = droop * (1.0 + 0.42 * front_w)
                b_pt = ruff_c + V(dv.x * row_rx * 0.58, dv.y * row_ry * 0.58, z_off)
                m_pt = ruff_c + V(dv.x * (row_rx + ln * 0.54), dv.y * (row_ry + ln * 0.54) + 0.032 * abs(dv.x), z_off + dr * 0.35)
                t_pt = ruff_c + V(dv.x * (row_rx + ln), dv.y * (row_ry + ln) + 0.072 * abs(dv.x), z_off + dr)
                _windswept_plume(b_pt, m_pt, t_pt, p_w, p_w * 0.62, "cream", "hi", segs=7)

        # Dramatic central V-bib cascade plunging down front chest between forelegs (zero smooth dome!)
        bib_c = chest_p + V(0.0, -chest_rx * 0.44, 0.06)
        _windswept_plume(bib_c + V(0.0, -0.02, 0.10), bib_c + V(0.0, -0.15, -0.08), bib_c + V(0.0, -0.06, -0.28), 0.235, 0.145, "cream", "hi", segs=8)
        _windswept_plume(bib_c + V(0.0, -0.04, 0.04), bib_c + V(0.0, -0.16, -0.14), bib_c + V(0.0, -0.03, -0.35), 0.215, 0.132, "cream", "hi", segs=7)
        for side in (1, -1):
            _windswept_plume(
                bib_c + V(0.06 * side, -0.04, 0.08),
                bib_c + V(0.16 * side, -0.10, -0.08),
                bib_c + V(0.13 * side, 0.02, -0.26),
                0.185,
                0.114,
                "cream",
                "hi",
                segs=7,
            )
            _windswept_plume(
                bib_c + V(0.14 * side, 0.02, 0.08),
                bib_c + V(0.28 * side, 0.14, -0.02),
                bib_c + V(0.29 * side, 0.30, -0.12),
                0.174,
                0.108,
                "cream",
                "hi",
                segs=7,
            )
            _windswept_plume(
                neck_mid + V(0.12 * side, 0.02, 0.04),
                neck_mid + V(0.26 * side, 0.18, 0.04),
                neck_mid + V(0.29 * side, 0.39, -0.03),
                0.166,
                0.104,
                "cream",
                "hi",
                segs=7,
            )
            _windswept_plume(
                neck_mid + V(0.08 * side, 0.05, 0.08),
                neck_mid + V(0.19 * side, 0.25, 0.10),
                neck_mid + V(0.21 * side, 0.45, 0.04),
                0.152,
                0.096,
                "cream",
                "hi",
                segs=7,
            )
        _windswept_plume(
            neck_mid + V(0.0, 0.06, 0.08),
            neck_mid + V(0.0, 0.26, 0.07),
            neck_mid + V(0.0, 0.46, 0.00),
            0.182,
            0.112,
            "cream",
            "hi",
            segs=7,
        )

    # 3) Head: deeply seated expressive dark-interior ears + sweeping royal crown-plume & cheek ruffs (ZERO face clip!)
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        for side in (1, -1):
            ear_b = V(hx + head_r[0] * 0.32 * side, hy + head_r[1] * 0.04, hz + head_r[2] * 0.28)
            ear_m = ear_b + V(0.124 * side, 0.022, 0.132)
            ear_t = ear_b + V(0.198 * side, 0.055, 0.232)
            curved_blade(body, ear_b, ear_m, ear_t, 0.096, 0.112, 0.040, "main", "main", up_hint=V(0, -1, 0))
            curved_blade(
                body,
                ear_b + V(0.010 * side, -0.013, 0.006),
                ear_m + V(0.006 * side, -0.015, 0.004),
                ear_t * 0.88 + ear_b * 0.12 + V(0.0, -0.011, 0.0),
                0.064,
                0.074,
                0.016,
                "ear_in",
                "ear_in",
                up_hint=V(0, -1, 0),
            )

        crown_anchor = V(hx, hy + head_r[1] * 0.04, hz + head_r[2] * 0.30)
        body.sphere(V(hx, hy + 0.03, hz + head_r[2] * 0.72), 0.132, 0.132, 0.088, "cream", segs=14, rings=6)

        _windswept_plume(crown_anchor, (hx, hy - 0.02, hz + 0.275), (hx, hy + 0.16, hz + 0.385), 0.188, 0.124, "cream", "hi", segs=8)
        _windswept_plume(crown_anchor + V(0.0, 0.03, 0.01), (hx, hy + 0.11, hz + 0.255), (hx, hy + 0.31, hz + 0.285), 0.172, 0.112, "cream", "hi", segs=8)
        _windswept_plume(crown_anchor + V(0.0, 0.05, 0.00), (hx, hy + 0.19, hz + 0.175), (hx, hy + 0.38, hz + 0.155), 0.158, 0.104, "cream", "hi", segs=7)
        for side in (1, -1):
            _windswept_plume(
                crown_anchor + V(0.024 * side, 0.00, -0.01),
                (hx + 0.088 * side, hy + 0.04, hz + 0.235),
                (hx + 0.145 * side, hy + 0.21, hz + 0.265),
                0.146,
                0.094,
                "cream",
                "hi",
                segs=7,
            )
            _windswept_plume(
                crown_anchor + V(0.034 * side, 0.02, -0.01),
                (hx + 0.125 * side, hy + 0.10, hz + 0.175),
                (hx + 0.185 * side, hy + 0.27, hz + 0.155),
                0.132,
                0.086,
                "cream",
                "hi",
                segs=7,
            )
            # Sweeping cheek & jaw ruffs framing Joe's face & linking cleanly down to chest mane
            for dz_r, dy_t, dx_t, dz_t, w_r in (
                (0.04, 0.20, 0.31, -0.01, 0.144),
                (-0.04, 0.16, 0.30, -0.06, 0.144),
                (-0.11, 0.11, 0.24, -0.11, 0.134),
            ):
                bp = V(hx + head_r[0] * 0.28 * side, hy + head_r[1] * 0.04, hz + dz_r)
                mp = bp + V(dx_t * 0.56 * side, dy_t * 0.44, dz_t * 0.35 + 0.02)
                tp = bp + V(dx_t * side, dy_t, dz_t)
                _windswept_plume(bp, mp, tp, w_r, w_r * 0.62, "cream", "hi", segs=7)

    # 4) Athletic sturdy forelegs & hindlegs with flush stripes, windswept ankle tufts & dark-pawed 3-clawed feet
    leg_stripe_w = 0.020
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((leg_x * 0.72 * side, front_y + 0.01, chest_p.z + 0.01), leg_r * 1.28, leg_r * 1.42, leg_r * 1.34, "main", segs=10, rings=5)
        body.tag = tag
        body.sphere((leg_x * 0.86 * side, front_y, chest_p.z + 0.015), leg_r * 1.18, leg_r * 1.26, leg_r * 1.20, "main", segs=10, rings=5)
        sh = V(leg_x * 0.86 * side, front_y, chest_p.z + 0.032)
        el = V(leg_x * 1.00 * side, front_y + 0.052, chest_p.z * 0.54)
        wr = V(leg_x * side, front_y - 0.016, 0.046)
        fl_ctrl = [sh, sh.lerp(el, 0.52), el, wr]
        fl_rads = [(leg_r * 1.20, leg_r * 1.14), (leg_r * 1.06, leg_r * 1.02), (leg_r * 0.94, leg_r * 0.88), (leg_r * 0.82, leg_r * 0.78)]
        with mat_slot(body, "matte"):
            fl_pts, _ = catmull_tube(body, fl_ctrl, fl_rads, segs=12, samples=2, pal_fn="main", cap_start="main", cap_end="main")
            fl_rs = core.catmull([V(r[0], r[1], 0.0) for r in fl_rads], samples=2)
            for frac in (0.54, 0.76):
                idx_fl = min(len(fl_pts) - 2, max(1, int(len(fl_pts) * frac)))
                p_fl = fl_pts[idx_fl]
                r_flx, r_fly = fl_rs[idx_fl].x, fl_rs[idx_fl].y
                _flush_stripe(
                    [
                        p_fl + V(-r_flx * 0.86 * side, -r_fly * 0.44, 0.024),
                        p_fl + V(-r_flx * 0.44 * side, -r_fly * 0.84, 0.002),
                        p_fl + V(0.0, -r_fly * 1.02, -0.014),
                        p_fl + V(r_flx * 0.44 * side, -r_fly * 0.84, 0.002),
                        p_fl + V(r_flx * 0.86 * side, -r_fly * 0.44, 0.024),
                    ],
                    [
                        V(-0.72 * side, -0.68, 0.0),
                        V(-0.38 * side, -0.92, 0.0),
                        V(0.0, -1.0, 0.0),
                        V(0.38 * side, -0.92, 0.0),
                        V(0.72 * side, -0.68, 0.0),
                    ],
                    [0.007, 0.016, leg_stripe_w, 0.016, 0.007],
                    out_d=0.010,
                    in_d=0.012,
                )
            _arcanine_paw(leg_x * side, front_y - 0.032, leg_r * 2.34, leg_r * 2.94, 0.048)
            cuff_p = wr + V(0.0, 0.024, 0.056)
            body.sphere(cuff_p + V(0.0, 0.032, 0.0), 0.062, 0.072, 0.050, "cream", segs=10, rings=5)
            _windswept_plume(cuff_p + V(0.0, 0.00, -0.01), cuff_p + V(0.02 * side, 0.14, 0.06), cuff_p + V(0.03 * side, 0.28, 0.15), 0.128, 0.080, "cream", "hi", segs=7)
            _windswept_plume(cuff_p + V(0.022 * side, 0.01, 0.02), cuff_p + V(0.062 * side, 0.13, 0.10), cuff_p + V(0.084 * side, 0.23, 0.21), 0.108, 0.068, "cream", "hi", segs=6)
            _windswept_plume(cuff_p + V(-0.020 * side, 0.01, 0.02), cuff_p + V(-0.042 * side, 0.12, 0.10), cuff_p + V(-0.056 * side, 0.21, 0.20), 0.100, 0.064, "cream", "hi", segs=6)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((leg_x * 0.72 * side, back_y - 0.01, hip_p.z + 0.01), leg_r * 1.24, leg_r * 1.38, leg_r * 1.30, "main", segs=10, rings=5)
        body.tag = tag
        body.sphere((leg_x * 0.84 * side, back_y, hip_p.z + 0.015), leg_r * 1.18, leg_r * 1.26, leg_r * 1.20, "main", segs=10, rings=5)
        hp = V(leg_x * 0.84 * side, back_y, hip_p.z + 0.032)
        kn = V(leg_x * 1.02 * side, back_y - 0.054, hip_p.z * 0.62)
        hk = V(leg_x * side, back_y + 0.062, hip_p.z * 0.30)
        an = V(leg_x * side, back_y + 0.010, 0.046)
        hl_ctrl = [hp, kn, hk, an]
        hl_rads = [(leg_r * 1.28, leg_r * 1.22), (leg_r * 0.98, leg_r * 0.94), (leg_r * 0.84, leg_r * 0.80), (leg_r * 0.78, leg_r * 0.74)]
        with mat_slot(body, "matte"):
            hl_pts, _ = catmull_tube(body, hl_ctrl, hl_rads, segs=12, samples=2, pal_fn="main", cap_start="main", cap_end="main")
            hl_rs = core.catmull([V(r[0], r[1], 0.0) for r in hl_rads], samples=2)
            for frac in (0.34, 0.56):
                idx_hl = min(len(hl_pts) - 2, max(1, int(len(hl_pts) * frac)))
                pc = hl_pts[idx_hl]
                rx_h = hl_rs[idx_hl].x
                ry_h = hl_rs[idx_hl].y
                _flush_stripe(
                    [
                        pc + V(rx_h * 0.58 * side, -ry_h * 0.78, 0.022),
                        pc + V(rx_h * 0.92 * side, -ry_h * 0.38, 0.010),
                        pc + V(rx_h * 1.02 * side, 0.0, 0.0),
                        pc + V(rx_h * 0.92 * side, ry_h * 0.38, -0.010),
                        pc + V(rx_h * 0.58 * side, ry_h * 0.78, -0.022),
                    ],
                    [
                        V(0.62 * side, -0.76, 0.08),
                        V(0.92 * side, -0.36, 0.04),
                        V(1.0 * side, 0.0, 0.0),
                        V(0.92 * side, 0.36, -0.04),
                        V(0.62 * side, 0.76, -0.08),
                    ],
                    [0.007, 0.016, leg_stripe_w, 0.016, 0.007],
                    out_d=0.010,
                    in_d=0.012,
                )
            _arcanine_paw(leg_x * side, back_y - 0.010, leg_r * 2.34, leg_r * 2.94, 0.048)
            cuff_h = an + V(0.0, 0.032, 0.060)
            body.sphere(cuff_h + V(0.0, 0.034, 0.0), 0.062, 0.074, 0.050, "cream", segs=10, rings=5)
            _windswept_plume(cuff_h + V(0.0, 0.00, -0.01), cuff_h + V(0.02 * side, 0.15, 0.07), cuff_h + V(0.03 * side, 0.29, 0.17), 0.132, 0.082, "cream", "hi", segs=7)
            _windswept_plume(cuff_h + V(0.022 * side, 0.01, 0.02), cuff_h + V(0.062 * side, 0.14, 0.12), cuff_h + V(0.084 * side, 0.24, 0.22), 0.110, 0.070, "cream", "hi", segs=6)
            _windswept_plume(cuff_h + V(-0.020 * side, 0.01, 0.02), cuff_h + V(-0.042 * side, 0.13, 0.12), cuff_h + V(-0.056 * side, 0.22, 0.21), 0.102, 0.066, "cream", "hi", segs=6)

    # 5) Glorious billowing multi-layered cream flame-plume tail (wrapped along entire S-curve!)
    body.tag = "body"
    tb = hip_p + V(0.0, 0.07, 0.04)
    with mat_slot(body, "matte"):
        body.sphere(tb, 0.092, 0.092, 0.084, "main", segs=10, rings=5)
        body.tag = "tail"
        t_scale = 1.44
        t_pts = [
            tb,
            tb + V(0.0, 0.10 * t_scale, 0.05 * t_scale),
            tb + V(0.0, 0.22 * t_scale, 0.16 * t_scale),
            tb + V(0.0, 0.23 * t_scale, 0.30 * t_scale),
            tb + V(0.0, 0.12 * t_scale, 0.40 * t_scale),
        ]
        catmull_tube(
            body,
            t_pts,
            [
                (0.072 * t_scale, 0.072 * t_scale),
                (0.116 * t_scale, 0.110 * t_scale),
                (0.136 * t_scale, 0.128 * t_scale),
                (0.104 * t_scale, 0.098 * t_scale),
                (0.036 * t_scale, 0.034 * t_scale),
            ],
            segs=14,
            samples=2,
            pal_fn="cream",
            cap_start="main",
            cap_end="hi",
        )
        t_lo, t_mid, t_crest, t_tip = t_pts[1], t_pts[2], t_pts[3], t_pts[4]
        # Base & mid-tail sweeping flame plumes wrapping lower curve seamlessly
        _windswept_plume(t_lo, t_mid + V(0.0, 0.11 * t_scale, -0.01 * t_scale), t_mid + V(0.0, 0.22 * t_scale, 0.07 * t_scale), 0.20 * t_scale, 0.125 * t_scale, "cream", "hi", segs=7)
        for side in (1, -1):
            _windswept_plume(t_lo + V(0.04 * side * t_scale, 0.02 * t_scale, 0.0), t_mid + V(0.10 * side * t_scale, 0.08 * t_scale, 0.02 * t_scale), t_crest + V(0.11 * side * t_scale, 0.12 * t_scale, 0.08 * t_scale), 0.165 * t_scale, 0.105 * t_scale, "cream", "hi", segs=7)
        # Upper crest & billowing swept-back flame peaks
        _windswept_plume(t_mid, t_crest + V(0.0, 0.05 * t_scale, 0.06 * t_scale), t_tip + V(0.0, 0.02 * t_scale, 0.14 * t_scale), 0.24 * t_scale, 0.15 * t_scale, "cream", "hi", segs=8)
        _windswept_plume(t_crest, t_tip + V(0.0, -0.05 * t_scale, 0.06 * t_scale), t_tip + V(0.0, -0.14 * t_scale, 0.13 * t_scale), 0.21 * t_scale, 0.13 * t_scale, "cream", "hi", segs=8)
        _windswept_plume(t_lo.lerp(t_mid, 0.5), t_mid + V(0.0, 0.12 * t_scale, 0.03 * t_scale), t_crest + V(0.0, 0.16 * t_scale, 0.08 * t_scale), 0.22 * t_scale, 0.14 * t_scale, "cream", "hi", segs=7)
        for dx, dy, dz, flen, fw in (
            (0.46, 0.56, 0.68, 0.26 * t_scale, 0.155 * t_scale),
            (-0.46, 0.56, 0.68, 0.26 * t_scale, 0.155 * t_scale),
            (0.36, 0.84, 0.42, 0.24 * t_scale, 0.142 * t_scale),
            (-0.36, 0.84, 0.42, 0.24 * t_scale, 0.142 * t_scale),
            (0.0, 0.92, 0.26, 0.24 * t_scale, 0.152 * t_scale),
        ):
            d_t = V(dx, dy, dz).normalized()
            _windswept_plume(t_mid.lerp(t_crest, 0.55), t_crest + d_t * (flen * 0.50), t_crest + d_t * flen, fw, fw * 0.64, "cream", "hi", segs=7)

    bones = [
        ("Root", None, (0.0, 0.02, hip_p.z * 0.85), (0.0, 0.02, hip_p.z)),
        ("Body", "Root", (0.0, 0.02, hip_p.z), (0.0, chest_p.y, chest_p.z)),
        ("Head", "Body", (0.0, chest_p.y, chest_p.z), (0.0, head_c[1], head_c[2] + head_r[2] + 0.10)),
        ("Tail", "Body", tuple(tb), tuple(tb + V(0.0, 0.22 * t_scale, 0.38 * t_scale))),
        ("Arm.L", "Root", (leg_x, front_y, chest_p.z), (leg_x, front_y, 0.02)),
        ("Arm.R", "Root", (-leg_x, front_y, chest_p.z), (-leg_x, front_y, 0.02)),
        ("Leg.L", "Root", (leg_x, back_y, hip_p.z), (leg_x, back_y, 0.02)),
        ("Leg.R", "Root", (-leg_x, back_y, hip_p.z), (-leg_x, back_y, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# ======================================================================================
# KADABRA  (#064 Kadabrajoe)
# ======================================================================================
def build_kadabra(spec: dict):
    # Sleek high-detail Gen-1 Kadabra (#064) matching v45 psyjoe craft:
    # - Sculpted fox-mage cranium with tall swept-back 5-sided pointed ears & cheek tufts deeply seated
    # - Crisp crimson 5-pointed forehead star cleanly above Joe's brow (ZERO face clipping)
    # - Sleek tapered muzzle + dramatic twin drooping 5-sided golden mustaches cleanly below Joe's chin
    # - Contoured chocolate-brown collar, V-sternum chest armor & layered pauldrons
    # - 3 strictly L/R-symmetric crisp wavy crimson belly lines flush on golden abdomen
    # - Thicker bushy chocolate-brown-banded fox tail (Tail parented to Body)
    # - Gleaming bent silver psychic spoon with concave 3D bowl held dramatically aloft
    head_c = (0.0, -0.055, 0.822)
    head_r = (0.172, 0.162, 0.154)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "crimson": "#c83232",
            "crimson_hi": "#e24a4a",
            "gold_lt": "#ffe268",
            "gold_dk": "#c2961a",
            "brown_hi": "#965e34",
            "brown_dk": "#4b2b12",
            "silver": "#e0eaf6",
            "silver_hi": "#f6f9fd",
            "silver_sh": "#9db0c8",
            "claw": "#f6f1e0",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.70),
        sculpt_segs=20,
        sculpt_rings=10,
    )

    body.tag = "head"
    with mat_slot(body, "matte"):
        # Smooth tapered fox muzzle cleanly below Joe's chin (chin >= 0.742)
        snout_pts = [
            (V(0.0, -0.115, 0.722), 0.084, 0.038),
            (V(0.0, -0.176, 0.708), 0.060, 0.030),
            (V(0.0, -0.232, 0.696), 0.034, 0.020),
            (V(0.0, -0.272, 0.688), 0.012, 0.010),
        ]
        body.limb(
            snout_pts,
            lambda k, _i: "gold_lt" if k >= 2 else "main",
            segs=10,
            cap_start="gold_dk",
            cap_end="gold_lt",
            up_hint=V(0, 0, 1),
            smooth_path=True,
        )

        # Dramatic twin drooping 5-sided beveled golden mustaches cleanly below Joe's chin (exact L/R mirror)
        m_pts_pos = [
            V(0.016, -0.208, 0.692),
            V(0.072, -0.240, 0.678),
            V(0.152, -0.232, 0.638),
            V(0.208, -0.202, 0.574),
            V(0.234, -0.180, 0.506),
            V(0.246, -0.166, 0.448),
        ]
        m_dense_pos = core.catmull(m_pts_pos, samples=3)
        m_w = [0.016, 0.028, 0.038, 0.034, 0.024, 0.005]
        m_t = [0.012, 0.016, 0.019, 0.016, 0.011, 0.004]
        m_rings_pos = []
        m_cnt = len(m_dense_pos)
        for idx_m, pm in enumerate(m_dense_pos):
            u_m = idx_m / max(1, m_cnt - 1)
            f_idx = u_m * (len(m_w) - 1)
            i0 = min(len(m_w) - 2, int(f_idx))
            frac = f_idx - i0
            rw = m_w[i0] * (1.0 - frac) + m_w[i0 + 1] * frac
            rt = m_t[i0] * (1.0 - frac) + m_t[i0 + 1] * frac
            tan_m = m_dense_pos[min(idx_m + 1, m_cnt - 1)] - m_dense_pos[max(idx_m - 1, 0)]
            if tan_m.length < 1e-6:
                tan_m = V(0, 0, -1)
            tan_m.normalize()
            fwd = V(0.0, -1.0, 0.0)
            fwd = fwd - tan_m * fwd.dot(tan_m)
            if fwd.length < 1e-4:
                fwd = V(0.0, 0.0, 1.0) - tan_m * tan_m.z
            fwd.normalize()
            lat = tan_m.cross(fwd).normalized()
            m_rings_pos.append(
                [
                    pm + lat * rw,
                    pm + lat * (rw * 0.45) + fwd * rt,
                    pm - lat * (rw * 0.45) + fwd * rt,
                    pm - lat * rw,
                    pm - fwd * rt,
                ]
            )
        for side in (1, -1):
            if side == 1:
                m_rings = m_rings_pos
                m_pal = lambda k, i: "gold_lt" if (k >= m_cnt // 2 or i in (1, 2)) else "gold_dk"
            else:
                m_rings = [[V(-p.x, p.y, p.z) for p in r][::-1] for r in m_rings_pos]
                m_pal = lambda k, i: "gold_lt" if (k >= m_cnt // 2 or ((5 - 2 - i) % 5) in (1, 2)) else "gold_dk"
            m_vr = body.loft(m_rings, m_pal, closed=True, cap_start="main")
            body.fan(m_vr[-1], V(0.272 * side, -0.155, 0.422), "gold_lt")

            # Swept-back faceted fox cheek tufts deeply seated (matching psyjoe craft)
            for z_ck, y_ck, tip_off, w_ck in (
                (0.822, -0.044, V(0.122 * side, 0.058, 0.028), 0.058),
                (0.772, -0.054, V(0.140 * side, 0.048, -0.008), 0.064),
                (0.728, -0.046, V(0.110 * side, 0.044, -0.034), 0.052),
            ):
                b_ck = V(0.112 * side, y_ck, z_ck)
                curved_blade(
                    body,
                    b_ck,
                    b_ck + tip_off * 0.52,
                    b_ck + tip_off,
                    w_ck,
                    w_ck * 0.58,
                    0.022,
                    "gold_lt",
                    "gold_dk",
                    up_hint=V(0, -1, 0.15),
                )

        # Tall swept-back 5-sided 3D pointed golden fox ears with dark-brown inner plates (psyjoe style)
        ear_stations_pos = [
            (V(0.084, -0.024, 0.870), 0.068, 0.048),
            (V(0.140, 0.020, 0.974), 0.066, 0.042),
            (V(0.202, 0.070, 1.084), 0.048, 0.030),
            (V(0.256, 0.118, 1.182), 0.026, 0.016),
            (V(0.292, 0.152, 1.248), 0.008, 0.006),
        ]
        ear_rings_pos = []
        ne = len(ear_stations_pos)
        for ke, (epos, rw, rt) in enumerate(ear_stations_pos):
            etan = ear_stations_pos[min(ke + 1, ne - 1)][0] - ear_stations_pos[max(ke - 1, 0)][0]
            eu, ev = core.ortho_frame(etan, V(0.0, -1.0, 0.0))
            ear_rings_pos.append(
                [
                    epos + eu * rw,
                    epos + eu * (rw * 0.42) + ev * (rt * 0.95),
                    epos - eu * (rw * 0.42) + ev * (rt * 0.95),
                    epos - eu * rw,
                    epos - ev * (rt * 0.52),
                ]
            )
        for side in (1, -1):
            if side == 1:
                e_rings = ear_rings_pos
                e_pal = lambda k, i: "gold_lt" if (i == 4 or k >= 3) else ("gold_dk" if i in (1, 2) else "main")
            else:
                e_rings = [[V(-p.x, p.y, p.z) for p in r][::-1] for r in ear_rings_pos]
                e_pal = lambda k, i: "gold_lt" if (((5 - 2 - i) % 5) == 4 or k >= 3) else ("gold_dk" if ((5 - 2 - i) % 5) in (1, 2) else "main")
            evr = body.loft(e_rings, e_pal, closed=True, cap_start="gold_dk")
            body.fan(evr[-1], V(0.308 * side, 0.168, 1.280), "gold_lt")
            inner_ear_plate = [
                V(0.088 * side, -0.058, 0.896),
                V(0.148 * side, -0.050, 0.912),
                V(0.242 * side, 0.074, 1.154),
                V(0.164 * side, 0.018, 1.038),
            ]
            body.bevel_plate(inner_ear_plate, V(0.0, 0.032, -0.012), "armor", "brown_dk", "gold_lt", bevel=0.20)

        # Crisp beveled 5-pointed crimson forehead star deeply seated cleanly above Joe's brow
        el = math.radians(47.0)
        n_star = V(0.0, -math.cos(el), math.sin(el)).normalized()
        p_star = V(0.0, head_c[1] - head_r[1] * math.cos(el), head_c[2] + head_r[2] * math.sin(el))
        u_ax = V(1.0, 0.0, 0.0)
        v_ax = u_ax.cross(n_star).normalized()
        star_front = p_star + n_star * 0.016
        star_pts = []
        for idx_s in range(10):
            ang = math.radians(90.0 + idx_s * 36.0)
            rad = 0.054 if idx_s % 2 == 0 else 0.023
            star_pts.append(star_front + u_ax * (math.cos(ang) * rad) + v_ax * (math.sin(ang) * rad))
        body.bevel_plate(star_pts, -n_star * 0.034, "crimson_hi", pal_back="crimson", pal_rim="crimson", bevel=0.22)

    # Sleek golden psychic fox-mage torso + angular brown chest carapace & pauldrons (matching psyjoe!)
    body.tag = "body"
    hip_z, mid_z, chest_z, top_z = 0.345, 0.495, 0.605, 0.680
    sh_w, wa_w = 0.214, 0.120
    torso_sec = core.Sec(
        [
            (hip_z, 0.014, wa_w * 1.04, wa_w * 0.88, wa_w * 0.94),
            (0.420, 0.006, wa_w * 0.96, wa_w * 0.82, wa_w * 0.88),
            (mid_z, -0.004, wa_w * 1.06, wa_w * 0.90, wa_w * 0.96),
            (0.555, -0.014, sh_w * 0.84, sh_w * 0.62, sh_w * 0.66),
            (chest_z, -0.022, sh_w * 0.98, sh_w * 0.68, sh_w * 0.72),
            (0.648, -0.030, sh_w * 0.72, sh_w * 0.56, sh_w * 0.60),
            (top_z, -0.040, sh_w * 0.50, sh_w * 0.44, sh_w * 0.48),
        ],
        pf=0.92,
        pb=1.0,
    )
    with mat_slot(body, "matte"):
        body.loft(
            [torso_sec.ring(z, 18) for z in torso_sec.z],
            lambda k, _i: "armor" if k in (4, 5) else ("brown_dk" if k == 3 else "main"),
            closed=True,
            cap_start="gold_dk",
            cap_end="main",
        )
        neck_bridge(body, (0.0, -0.042, top_z - 0.010), sh_w * 0.46, sh_w * 0.40, head_c, (0.86, 0.86, 0.86), "main", segs=14, head_r=head_r)

        # Angular chocolate-brown collar, chest carapace & V-sternum shield (psyjoe style)
        body.rounded_belt_or_collar((0.0, -0.032, 0.646), 0.114, 0.098, 0.032, "brown_dk", "armor", segs=12)
        chest_plate = [
            V(-0.168, -0.112, 0.638),
            V(0.000, -0.160, 0.648),
            V(0.168, -0.112, 0.638),
            V(0.162, -0.130, 0.542),
            V(0.074, -0.142, 0.494),
            V(0.000, -0.164, 0.476),
            V(-0.074, -0.142, 0.494),
            V(-0.162, -0.130, 0.542),
        ]
        body.bevel_plate(chest_plate, V(0.0, 0.135, -0.006), "armor", "brown_dk", pal_rim="brown_dk", bevel=0.24)
        body.bevel_plate(
            [
                V(-0.098, -0.144, 0.620),
                V(0.000, -0.172, 0.628),
                V(0.098, -0.144, 0.620),
                V(0.078, -0.156, 0.548),
                V(0.000, -0.174, 0.514),
                V(-0.078, -0.156, 0.548),
            ],
            V(0.0, 0.056, 0.0),
            "brown_hi",
            "brown_dk",
            pal_rim="armor",
            bevel=0.22,
        )

        # Form-fitting sculpted chocolate-brown shoulder pauldrons built on +X and mirrored cleanly to -X
        pauldron_rings_pos = []
        for cx, cy, cz, rx, rz in (
            (0.138, -0.022, 0.628, 0.068, 0.044),
            (0.194, -0.020, 0.616, 0.086, 0.052),
            (0.254, -0.012, 0.630, 0.078, 0.046),
            (0.308, -0.004, 0.652, 0.050, 0.030),
            (0.344, 0.004, 0.672, 0.020, 0.012),
        ):
            pauldron_rings_pos.append(
                [
                    V(cx, cy - rx * 0.85, cz),
                    V(cx + 0.016, cy - rx * 0.35, cz + rz * 0.85),
                    V(cx, cy + rx * 0.45, cz + rz),
                    V(cx - 0.012, cy + rx * 0.92, cz + rz * 0.25),
                    V(cx, cy + rx * 0.72, cz - rz * 0.55),
                    V(cx, cy - rx * 0.45, cz - rz * 0.65),
                ]
            )
        for side in (1, -1):
            body.sphere((0.185 * side, -0.016, 0.598), 0.070, 0.068, 0.062, "brown_dk", segs=8, rings=5)
            if side == 1:
                p_rings = pauldron_rings_pos
                p_pal = lambda _k, i: "brown_hi" if i in (1, 2) else ("brown_dk" if i in (4, 5) else "armor")
            else:
                p_rings = [[V(-p.x, p.y, p.z) for p in r][::-1] for r in pauldron_rings_pos]
                p_pal = lambda _k, i: "brown_hi" if ((6 - 2 - i) % 6) in (1, 2) else ("brown_dk" if ((6 - 2 - i) % 6) in (4, 5) else "armor")
            body.loft(p_rings, p_pal, closed=True, cap_start="brown_dk", cap_end="brown_hi")

        # 3 strictly L/R-symmetric crisp wavy crimson belly lines seated flush onto golden front abdomen
        w_xs = (-0.092, -0.048, 0.0, 0.048, 0.092)
        w_dz = (0.012, -0.014, 0.014, -0.014, 0.012)
        for wz in (0.464, 0.418, 0.372):
            wave_ctrl = []
            for x_w, dz_w in zip(w_xs, w_dz):
                z_w = wz + dz_w
                fy = torso_sec.front_y(x_w, z_w, grow=0.0)
                wave_ctrl.append(V(x_w, fy + 0.002, z_w))
            w_pts = core.catmull(wave_ctrl, samples=3)
            nw = len(w_pts)
            w_rings = []
            for kw, pw in enumerate(w_pts):
                tan_w = w_pts[min(kw + 1, nw - 1)] - w_pts[max(kw - 1, 0)]
                u_w, v_w = core.ortho_frame(tan_w, V(0.0, -1.0, 0.0))
                w_rings.append(
                    [
                        pw - v_w * 0.007 - u_w * 0.005,
                        pw - v_w * 0.009 + u_w * 0.005,
                        pw + v_w * 0.007 + u_w * 0.005,
                        pw + v_w * 0.007 - u_w * 0.005,
                    ]
                )
            body.loft(
                w_rings,
                lambda _k, i: "crimson_hi" if i in (0, 1) else "crimson",
                closed=True,
                cap_start="crimson",
                cap_end="crimson",
            )

    def _big_kadabra_spoon(hand_pos: Vector, s: int):
        """Gleaming dramatically bent silver psychic spoon with concave 3D dish bowl held aloft."""
        hx, hy, hz = hand_pos
        bot_p = V(hx + 0.012 * s, hy + 0.028, hz - 0.125)
        grip_p = V(hx, hy, hz)
        bend_p = V(hx + 0.014 * s, hy - 0.032, hz + 0.108)
        neck_p = V(hx - 0.048 * s, hy - 0.105, hz + 0.185)
        bowl_base = V(hx - 0.088 * s, hy - 0.145, hz + 0.218)
        with mat_slot(body, "metal"):
            body.limb(
                [
                    (bot_p, 0.013, 0.011),
                    (grip_p, 0.014, 0.012),
                    (bend_p, 0.013, 0.011),
                    (neck_p, 0.011, 0.009),
                    (bowl_base, 0.018, 0.013),
                ],
                "silver",
                segs=8,
                cap_start="silver_sh",
                cap_end="silver",
                smooth_path=True,
            )
            bowl_center = V(hx - 0.145 * s, hy - 0.205, hz + 0.285)
            u = V(0.84, -0.44 * s, 0.32 * s).normalized()
            v = V(-0.42 * s, -0.52, 0.74).normalized()
            n_f = u.cross(v).normalized()
            if n_f.y > 0:
                n_f = -n_f
            n_b = -n_f
            rows_out = []
            rows_in = []
            specs = [(-0.096, 0.020, 0.005), (-0.048, 0.056, -0.016), (0.0, 0.068, -0.022), (0.050, 0.054, -0.014), (0.096, 0.020, 0.005)]
            for dv, hw, dish in specs:
                p_mid = bowl_center + v * dv
                l_pt = p_mid - u * hw + n_f * 0.005
                c_pt = p_mid + n_f * dish
                r_pt = p_mid + u * hw + n_f * 0.005
                rows_out.append([l_pt, c_pt, r_pt])
                rows_in.append([l_pt + n_b * 0.015, c_pt + n_b * 0.022, r_pt + n_b * 0.015])
            body.shell(rows_out, rows_in, "silver", "silver_sh", pal_rim="silver_hi")

    # Lean agile arms with sculpted chocolate-brown forearm bracers & elbow spurs:
    # RIGHT hand (side=-1, arm_r) holds gleaming bent silver psychic spoon aloft;
    # LEFT hand (side=+1, arm_l) poised forward in 3-clawed telekinetic gesture!
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh_in = V(0.168 * side, -0.016, chest_z - 0.002)
        sh = V(0.222 * side, -0.020, chest_z - 0.008)
        if side == -1:
            el = V(0.326 * side, -0.062, chest_z - 0.105)
            fa = V(0.332 * side, -0.172, chest_z - 0.018)
            wr = V(0.304 * side, -0.258, chest_z + 0.088)
        else:
            el = V(0.338 * side, -0.058, chest_z - 0.112)
            fa = V(0.340 * side, -0.168, chest_z - 0.048)
            wr = V(0.314 * side, -0.252, chest_z + 0.026)

        with mat_slot(body, "matte"):
            body.limb(
                [
                    (sh_in, 0.050, 0.048),
                    (sh, 0.044, 0.042),
                    (el, 0.038, 0.038),
                    (fa, 0.052, 0.052),
                    (wr, 0.040, 0.040),
                ],
                lambda k, _i: "main" if k < 2 else ("brown_hi" if k == 2 else "armor"),
                segs=10,
                cap_start="armor",
                cap_end="brown_dk",
                smooth_path=True,
            )
            body.sphere(el, 0.048, 0.048, 0.046, "brown_dk", segs=8, rings=5)
            body.cone(el + V(0.0, 0.014, 0.0), el + V(0.042 * side, 0.082, -0.044), 0.026, "brown_hi", segs=6, r_tip=0.004)
            body.rounded_belt_or_collar((wr.x, wr.y, wr.z - 0.008), 0.046, 0.046, 0.034, "brown_hi", "brown_dk", segs=8)

            hand_p = wr + V(0.0, -0.014, 0.012)
            body.sphere(hand_p, 0.040, 0.042, 0.038, "gold_lt", segs=8, rings=5)
            for dz in (-0.015, 0.0, 0.015):
                f_base = hand_p + V(0.010 * side, -0.022, dz)
                f_mid = hand_p + (V(-0.006 * side, -0.040, dz + 0.002) if side == -1 else V(0.006 * side, -0.046, dz + 0.004))
                f_tip = hand_p + (V(-0.018 * side, -0.028, dz) if side == -1 else V(0.012 * side, -0.062, dz + 0.008))
                body.limb([(f_base, 0.011, 0.011), (f_mid, 0.009, 0.009), (f_tip, 0.004, 0.004)], "main", segs=5, cap_start="main", cap_end="claw")
            body.cone(hand_p + V(-0.014 * side, -0.006, 0.020), hand_p + V(0.004 * side, -0.026, 0.032), 0.010, "gold_lt", segs=5, r_tip=0.004)

        if side == -1:
            _big_kadabra_spoon(hand_p, side)

    # Athletic digitigrade golden fox legs grounded solidly at Z=0 (strictly L/R symmetric)
    leg_x = 0.128
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hip_p = V(leg_x * 0.88 * side, 0.012, hip_z + 0.020)
        body.sphere(hip_p, 0.080, 0.082, 0.078, "main", segs=10, rings=5)
        body.tag = tag
        knee_p = V(leg_x * 1.18 * side, -0.075, hip_z * 0.62)
        ankle_p = V(leg_x * 1.04 * side, 0.020, hip_z * 0.28)
        foot_p = V(leg_x * 1.02 * side, -0.016, 0.042)
        with mat_slot(body, "matte"):
            body.limb(
                [
                    (hip_p, 0.078, 0.082),
                    (knee_p, 0.058, 0.062),
                    (ankle_p, 0.046, 0.050),
                    (foot_p, 0.040, 0.044),
                ],
                "main",
                segs=10,
                cap_start="main",
                cap_end="gold_dk",
                smooth_path=True,
            )
            body.sphere(knee_p, 0.058, 0.062, 0.058, "gold_lt", segs=8, rings=5)
            arched_paw(body, leg_x * 1.02 * side, -0.054, 0.0, 0.092, 0.160, 0.048, "main", pal_claw="claw", claw_count=3)

    # Thicker bushy chocolate-brown-banded tapered fox tail sweeping gracefully behind (Tail parented to Body)
    body.tag = "tail"
    with mat_slot(body, "matte"):
        t_pts = [
            V(0.0, 0.036, hip_z + 0.018),
            V(0.032, 0.215, hip_z + 0.008),
            V(0.085, 0.425, hip_z + 0.125),
            V(0.115, 0.565, hip_z + 0.315),
            V(0.105, 0.555, hip_z + 0.495),
            V(0.068, 0.445, hip_z + 0.610),
            V(0.032, 0.345, hip_z + 0.652),
        ]

        def _tail_pal(k, _i):
            if k in (5, 6, 7):
                return "brown_dk" if k in (5, 7) else "armor"
            if k >= 12:
                return "gold_lt"
            return "main"

        catmull_tube(
            body,
            t_pts,
            [(0.072, 0.072), (0.132, 0.128), (0.164, 0.156), (0.142, 0.134), (0.096, 0.092), (0.048, 0.046), (0.012, 0.012)],
            segs=16,
            samples=2,
            pal_fn=_tail_pal,
            cap_start="main",
            cap_end="gold_lt",
        )

    bones = bone_set(
        hip_z,
        top_z,
        head_c,
        head_c[2] + head_r[2] + 0.13,
        (0.0, 0.06, hip_z + 0.02),
        (0.105, 0.555, hip_z + 0.340),
        ((sh_w * 0.96, -0.02, chest_z), (0.314, -0.252, chest_z + 0.026)),
        ((-sh_w * 0.96, -0.02, chest_z), (-0.304, -0.258, chest_z + 0.088)),
        ((leg_x * 0.90, 0.012, hip_z + 0.02), (leg_x * 1.02, -0.04, 0.02)),
        ((-leg_x * 0.90, 0.012, hip_z + 0.02), (-leg_x * 1.02, -0.04, 0.02)),
        body_y=-0.02,
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_machop_v33(spec: dict):
    # Lean athletic slate-blue Gen-1 Machop harmonized with v50 Machoke:
    # sculpted pecs, deltoids, abs & flexed biceps, crisp 5-fingered clenched fists in a lively
    # fighting stance (zero torso clipping), 3 bold swept cream-tan head crest ridges deeply seated,
    # sleek flush dark side-rib grooves, sturdy martial-arts legs, and pointed reptilian tail (Tail -> Body).
    head_c = (0.0, -0.055, 0.805)
    head_r = (0.160, 0.150, 0.148)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "crest_grey": "#dfd4ba",
            "rib_dark": "#435d70",
            "claw": "#efe7d0",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.72),
        sculpt_segs=18,
        sculpt_rings=10,
    )

    def _machop_fist(c, fwd, side_v, rad, pal_f="main"):
        c = Vector(c)
        f = Vector(fwd).normalized()
        s = Vector(side_v).normalized()
        up = f.cross(s).normalized()
        # Slim palm core matching v50 Machoke so all 4 curled fingers + tucked thumb read crisply
        body.sphere(c - f * (rad * 0.08), rad * 0.94, rad * 0.78, rad * 0.82, pal_f, segs=10, rings=6)
        for idx_k in range(4):
            fr = (idx_k - 1.5) / 1.5
            k_base = c + f * (rad * 0.42) + s * (fr * rad * 0.66) + up * (rad * 0.36)
            k_mid = c + f * (rad * 1.00) + s * (fr * rad * 0.64) + up * (rad * 0.04)
            k_tip = c + f * (rad * 0.56) + s * (fr * rad * 0.58) - up * (rad * 0.42)
            catmull_tube(
                body,
                [k_base, k_mid, k_tip],
                [(rad * 0.24, rad * 0.22), (rad * 0.26, rad * 0.24), (rad * 0.21, rad * 0.19)],
                segs=7,
                samples=2,
                pal_fn=pal_f,
                cap_start=pal_f,
                cap_end=pal_f,
                up_hint=f,
            )
        th_0 = c + s * (rad * 0.76) - f * (rad * 0.06) + up * (rad * 0.16)
        th_1 = c + s * (rad * 0.84) + f * (rad * 0.46) + up * (rad * 0.32)
        th_2 = c + s * (rad * 0.30) + f * (rad * 0.76) + up * (rad * 0.36)
        catmull_tube(
            body,
            [th_0, th_1, th_2],
            [(rad * 0.29, rad * 0.25), (rad * 0.26, rad * 0.23), (rad * 0.21, rad * 0.19)],
            segs=7,
            samples=2,
            pal_fn=pal_f,
            cap_start=pal_f,
            cap_end=pal_f,
            up_hint=up,
        )

    # --- 3 Bold Swept Cream-Tan Head Crest Ridges Deeply Seated on Crown ---
    body.tag = "head"
    with mat_slot(body, "matte"):
        hx, hy, hz = head_c
        rx, ry, rz = head_r
        for cx_f, h_sc, tilt_x in ((-0.062, 0.88, -0.22), (0.0, 1.12, 0.0), (0.062, 0.88, 0.22)):
            crest_rings = []
            for frac, ang_deg, h_add, w_sc in (
                (0.00, 42.0, -0.006, 0.52),
                (0.20, 62.0, 0.040 * h_sc, 0.96),
                (0.48, 94.0, 0.060 * h_sc, 1.08),
                (0.76, 128.0, 0.044 * h_sc, 0.90),
                (1.00, 158.0, 0.005, 0.48),
            ):
                a_r = math.radians(ang_deg)
                cx_p = hx + cx_f + tilt_x * 0.034 * frac
                y_in = hy - math.cos(a_r) * (ry * 0.62)
                z_in = hz + math.sin(a_r) * (rz * 0.62)
                y_out = hy - math.cos(a_r) * (ry * 1.02 + h_add * 0.35)
                z_out = hz + math.sin(a_r) * (rz * 1.02 + h_add)
                hw = 0.023 * w_sc
                crest_rings.append([
                    V(cx_p, y_out, z_out),
                    V(cx_p + hw * 0.68, (y_out + y_in) * 0.52, (z_out + z_in) * 0.52),
                    V(cx_p + hw, y_in, z_in),
                    V(cx_p - hw, y_in, z_in),
                    V(cx_p - hw * 0.68, (y_out + y_in) * 0.52, (z_out + z_in) * 0.52),
                ])
            body.loft(crest_rings, "crest_grey", closed=True, cap_start="crest_grey", cap_end="crest_grey")

    # --- Lean Athletic Slate-Blue Martial-Arts Torso (harmonized with v50 Machoke) ---
    body.tag = "body"
    hip_z, top_z = 0.278, 0.675
    sh_w, wa_w = 0.228, 0.124
    mid_z, chest_z = 0.460, 0.575
    with mat_slot(body, "matte"):
        body.limb(
            [
                ((0.0, 0.010, hip_z), wa_w * 1.12, wa_w * 0.92),
                ((0.0, 0.002, hip_z + 0.082), wa_w * 0.94, wa_w * 0.82),
                ((0.0, -0.010, mid_z), (wa_w + sh_w) * 0.51, wa_w * 0.90),
                ((0.0, -0.022, chest_z - 0.006), sh_w * 0.98, sh_w * 0.62),
                ((0.0, -0.030, top_z), sh_w * 0.52, sh_w * 0.44),
            ],
            "main",
            segs=20,
            cap_start="main",
            cap_end="main",
            smooth_path=True,
        )
        for side in (1, -1):
            # Defined pecs with sternum cleft, flaring lats, traps, deltoid sockets & subtle athletic abs
            body.sphere((sh_w * 0.42 * side, -sh_w * 0.40, chest_z - 0.004), 0.092, 0.038, 0.056, "main", segs=12, rings=6)
            body.sphere((sh_w * 0.62 * side, -0.032, mid_z + 0.048), 0.068, 0.042, 0.056, "main", segs=9, rings=5)
            body.sphere((sh_w * 0.28 * side, -0.018, top_z - 0.022), 0.078, 0.062, 0.054, "main", segs=10, rings=5)
            body.sphere((sh_w * 0.82 * side, -0.022, chest_z + 0.010), 0.086, 0.078, 0.076, "main", segs=10, rings=5)
            for az in (hip_z + 0.130, hip_z + 0.180):
                body.sphere((0.032 * side, -wa_w * 0.68, az), 0.036, 0.022, 0.022, "main", segs=8, rings=4)

            # 3 sleek curved dark side-rib lines hugging each flank cleanly (strictly symmetric)
            for rz_off, t_rib in ((0.036, 1.00), (0.004, 0.92), (-0.028, 0.84)):
                rz_c = mid_z + rz_off
                if rz_c >= mid_z:
                    u_z = max(0.0, min(1.0, (rz_c - mid_z) / (chest_z - 0.006 - mid_z)))
                    rx_tor = ((wa_w + sh_w) * 0.51) * (1.0 - u_z) + (sh_w * 0.98) * u_z
                    ry_tor = (wa_w * 0.90) * (1.0 - u_z) + (sh_w * 0.62) * u_z
                    yc_tor = -0.010 * (1.0 - u_z) + (-0.022) * u_z
                else:
                    u_z = max(0.0, min(1.0, (rz_c - (hip_z + 0.082)) / (mid_z - (hip_z + 0.082))))
                    rx_tor = (wa_w * 0.94) * (1.0 - u_z) + ((wa_w + sh_w) * 0.51) * u_z
                    ry_tor = (wa_w * 0.82) * (1.0 - u_z) + (wa_w * 0.90) * u_z
                    yc_tor = 0.002 * (1.0 - u_z) + (-0.010) * u_z
                rib_pts = []
                for ang_deg, dz_slant in ((48.0, -0.010), (70.0, -0.003), (90.0, 0.004), (110.0, 0.010)):
                    ang_r = math.radians(ang_deg)
                    px = side * rx_tor * 0.998 * math.sin(ang_r)
                    py = yc_tor - ry_tor * 0.998 * math.cos(ang_r)
                    rib_pts.append(V(px, py, rz_c + dz_slant))
                r_mid = 0.0065 * t_rib
                catmull_tube(
                    body,
                    rib_pts,
                    [(0.0042, 0.0038), (r_mid, r_mid * 0.80), (r_mid, r_mid * 0.80), (0.0042, 0.0038)],
                    segs=8,
                    samples=2,
                    pal_fn="rib_dark",
                    cap_start="rib_dark",
                    cap_end="rib_dark",
                    up_hint=V(0, 0, 1),
                )

        neck_bridge(body, (0.0, -0.034, top_z - 0.018), sh_w * 0.44, sh_w * 0.38, head_c, (0.86, 0.86, 0.86), "main", segs=16, head_r=head_r)

    # --- Lively Martial-Arts Fighting Stance Arms with Flexed Biceps & Crisp 5-Fingered Fists ---
    arm_r = 0.068
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((sh_w * 0.82 * side, -0.020, chest_z + 0.010), arm_r * 1.15, arm_r * 1.08, arm_r * 1.06, "main", segs=10, rings=5)
        body.tag = tag
        dz_pose = 0.042 if side == 1 else -0.048
        dy_pose = -0.042 if side == 1 else 0.036
        sh_in = V(sh_w * 0.62 * side, -0.018, chest_z + 0.010)
        sh = V((sh_w + 0.010) * side, -0.022, chest_z + 0.008)
        body.sphere(sh, arm_r * 1.24, arm_r * 1.16, arm_r * 1.12, "main", segs=10, rings=5)
        bi = V((sh_w + 0.086) * side, -0.042 + dy_pose * 0.35, chest_z - 0.044 + dz_pose * 0.35)
        el = V((sh_w + 0.138) * side, -0.072 + dy_pose * 0.65, chest_z - 0.104 + dz_pose * 0.65)
        fa = V((sh_w + 0.114) * side, -0.184 + dy_pose * 0.85, chest_z + 0.002 + dz_pose * 0.85)
        wr = V((sh_w + 0.068) * side, -0.272 + dy_pose, chest_z + 0.094 + dz_pose)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_in, sh, bi, el, fa, wr],
                [
                    (arm_r * 1.16, arm_r * 1.08),
                    (arm_r * 1.26, arm_r * 1.16),
                    (arm_r * 1.12, arm_r * 1.04),
                    (arm_r * 0.84, arm_r * 0.80),
                    (arm_r * 1.02, arm_r * 0.96),
                    (arm_r * 0.72, arm_r * 0.68),
                ],
                segs=12,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(bi + V(0.0, -0.018, 0.016), arm_r * 0.88, arm_r * 0.80, arm_r * 0.80, "main", segs=8, rings=5)
            body.sphere(el, arm_r * 0.82, arm_r * 0.80, arm_r * 0.80, "main", segs=8, rings=4)
            fwd = (wr - fa).normalized()
            _machop_fist(wr + fwd * 0.036, fwd, V(-side, 0, 0), arm_r * 0.98)

    # --- Sturdy Martial-Arts Legs & Grounded 2-Toed Clawed Fighter Feet ---
    leg_x, thigh_r, calf_r, ank_r = 0.118, 0.084, 0.062, 0.045
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((leg_x * 0.80 * side, 0.008, hip_z + 0.022), thigh_r * 1.00, thigh_r * 0.98, thigh_r * 0.95, "main", segs=10, rings=5)
        body.tag = tag
        hip_p = V(leg_x * 0.80 * side, 0.008, hip_z + 0.022)
        thigh_p = V(leg_x * 0.98 * side, -0.022, hip_z * 0.72)
        knee_p = V(leg_x * 1.02 * side, -0.056, hip_z * 0.48)
        calf_p = V(leg_x * 1.00 * side, 0.012, hip_z * 0.30)
        ank_p = V(leg_x * 1.00 * side, -0.014, 0.046)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hip_p, thigh_p, knee_p, calf_p, ank_p],
                [
                    (thigh_r * 0.98, thigh_r * 0.94),
                    (thigh_r * 1.04, thigh_r * 0.98),
                    (calf_r * 0.96, calf_r * 0.92),
                    (calf_r * 1.10, calf_r * 1.04),
                    (ank_r, ank_r * 0.94),
                ],
                segs=12,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            rx_f, ry_f, h_f = 0.064, 0.098, 0.054
            cx_f, cy_f = leg_x * 1.00 * side, -0.036
            r0 = core.ellipse_ring(cx_f, cy_f, 0.0, rx_f * 0.92, ry_f * 0.94, 12)
            r1 = core.ellipse_ring(cx_f, cy_f - ry_f * 0.04, h_f * 0.44, rx_f * 1.05, ry_f * 1.05, 12)
            r2 = core.ellipse_ring(cx_f, cy_f + ry_f * 0.04, h_f, rx_f * 0.68, ry_f * 0.66, 12)
            body.loft([r0, r1, r2], "main", closed=True, cap_start="main", cap_end="main")
            for frac in (-0.38, 0.38):
                dx = frac * (rx_f * 1.44)
                toe_y = cy_f - ry_f * 0.88
                body.sphere((cx_f + dx, toe_y, h_f * 0.36), rx_f * 0.40, ry_f * 0.34, h_f * 0.38, "main", segs=8, rings=4)
                with mat_slot(body, "gloss"):
                    body.cone(
                        V(cx_f + dx, toe_y - ry_f * 0.18, h_f * 0.32),
                        V(cx_f + dx + frac * 0.024, toe_y - ry_f * 0.58, 0.005),
                        0.017,
                        "claw",
                        segs=6,
                        r_tip=0.0025,
                    )

    # --- Short Pointed Reptilian Tail (Tail parented to Body) ---
    body.tag = "tail"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [V(0.0, 0.022, 0.304), V(0.0, 0.178, 0.272), V(0.0, 0.336, 0.308), V(0.0, 0.456, 0.410)],
            [(0.078, 0.074), (0.056, 0.054), (0.034, 0.034), (0.010, 0.010)],
            segs=12,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    bones = bone_set(
        hip_z,
        top_z,
        head_c,
        head_c[2] + head_r[2] + 0.10,
        (0.0, 0.06, 0.304),
        (0.0, 0.456, 0.410),
        ((sh_w * 0.88, -0.02, chest_z + 0.01), (sh_w + 0.068, -0.314, chest_z + 0.136)),
        ((-sh_w * 0.88, -0.02, chest_z + 0.01), (-sh_w - 0.068, -0.236, chest_z + 0.046)),
        ((leg_x * 0.84, 0.0, hip_z + 0.02), (leg_x * 1.00, -0.05, 0.02)),
        ((-leg_x * 0.84, 0.0, hip_z + 0.02), (-leg_x * 1.00, -0.05, 0.02)),
        body_y=-0.02,
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


CUSTOM_BUILDERS = {
    "growlithejoe": build_growlithe_line,
    "arcaninejoe": build_growlithe_line,
    "poliwagjoe": build_poliwag_line,
    "poliwhirljoe": build_poliwag_line,
    "poliwrathjoe": build_poliwag_line,
    "mankeyjoe": build_mankey_v34,
    "primeapejoe": build_mankey_line,
    "machopjoe": build_machop_v33,
    "machokejoe": build_machoke_v34,
    "machampjoe": build_machop_line,
    "kadabrajoe": build_kadabra,
}
