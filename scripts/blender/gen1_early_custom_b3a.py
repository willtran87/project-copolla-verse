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


def build_poliwag_line(spec: dict):
    cid = spec["id"]
    stage = {"poliwagjoe": 0, "poliwhirljoe": 1, "poliwrathjoe": 2}[cid]
    body_c, body_r, tilt, th_b = [
        ((0.0, 0.045, 0.370), (0.305, 0.290, 0.295), 28.0, math.radians(46)),
        ((0.0, 0.045, 0.425), (0.340, 0.305, 0.335), 23.0, math.radians(46)),
        ((0.0, 0.040, 0.475), (0.410, 0.325, 0.375), 18.0, math.radians(46)),
    ][stage]
    head_c, head_r = [
        ((0.0, -0.095, 0.562), (0.192, 0.162, 0.150)),
        ((0.0, -0.088, 0.650), (0.205, 0.175, 0.162)),
        ((0.0, -0.105, 0.688), (0.230, 0.195, 0.176)),
    ][stage]
    sculpt_sc = [(0.80, 0.72), (0.80, 0.72), (0.78, 0.70)][stage]
    extra = {
        "fin": "#c6e4fc",
        "fin2": "#93c5f2",
        "fin_edge": "#e9f4fe",
        "pink": "#f28ca6",
        "pink_dk": "#d46582",
        "cuff": "#e8eef8",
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
        sculpt_segs=14,
        sculpt_rings=9,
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
        th_end = th_belly * 0.77
        n_steps = 72
        pts, nrms, hws = [], [], []
        for idx in range(n_steps + 1):
            u = idx / n_steps
            th = th_start + (th_end - th_start) * u
            ph = phase + dir_sign * (2.0 * math.pi * turns * u)
            pts.append(surf(th, ph))
            nrms.append(surf_nrm(th, ph))
            taper_in = 0.68 + 0.32 * min(1.0, u / 0.14)
            taper_out = 1.0 - 0.35 * max(0.0, (u - 0.92) / 0.08)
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
        """Sculpted pure-white boxing mitten with flared cuff, beveled palm, and distinct opposing thumb."""
        fwd_n = fwd.normalized()
        up_ref = Vector((0.0, 0.0, 1.0))
        if abs(fwd_n.dot(up_ref)) > 0.92:
            up_ref = Vector((0.0, -1.0, 0.0))
        # Orient mitten plane so thumb projects clearly inward-and-upward in front/3/4 views
        in_raw = Vector((-side * 0.82, 0.0, 0.58)).normalized()
        in_dir = (in_raw - fwd_n * in_raw.dot(fwd_n))
        in_dir = in_dir.normalized() if in_dir.length > 1e-4 else Vector((-side, 0.0, 0.0))
        palm_n = fwd_n.cross(in_dir).normalized()

        # Flared wrist cuff gripping forearm cleanly
        cuff_pts = [wr - fwd_n * (g_r * 0.22), wr + fwd_n * (g_r * 0.04), wr + fwd_n * (g_r * 0.26)]
        cuff_rads = [(g_r * 0.56, g_r * 0.54), (g_r * 0.78, g_r * 0.74), (g_r * 0.72, g_r * 0.68)]
        catmull_tube(part, cuff_pts, cuff_rads, segs=10, samples=1, pal_fn=pal_cuff, cap_start=pal_cuff, cap_end=pal_cuff, up_hint=palm_n)

        # Solid padded boxing-glove body (wider across palm, flattened front-to-back like a real boxing mitten)
        glove_prof = [
            (0.14, 0.58, 0.50),
            (0.42, 0.92, 0.76),
            (0.76, 1.02, 0.82),
            (1.12, 0.94, 0.74),
            (1.38, 0.68, 0.52),
            (1.52, 0.34, 0.26),
        ]
        g_rings = [
            core.axis_ring(wr + fwd_n * (g_r * d_f), in_dir, palm_n, g_r * rw, g_r * rh, 10)
            for d_f, rw, rh in glove_prof
        ]
        part.loft(g_rings, pal_glove, closed=True, cap_start=pal_glove, cap_end=pal_glove)

        if heavy:
            # Crisp heavyweight faceted knuckle-pad ridge across striking crown
            kn_pts = [
                wr + fwd_n * (g_r * 1.18) - in_dir * (g_r * 0.48) + palm_n * (g_r * 0.14),
                wr + fwd_n * (g_r * 1.32) + palm_n * (g_r * 0.18),
                wr + fwd_n * (g_r * 1.18) + in_dir * (g_r * 0.48) + palm_n * (g_r * 0.14),
            ]
            catmull_tube(
                part,
                kn_pts,
                [(g_r * 0.28, g_r * 0.24), (g_r * 0.36, g_r * 0.30), (g_r * 0.28, g_r * 0.24)],
                segs=8,
                samples=1,
                pal_fn=pal_glove,
                cap_start=pal_glove,
                cap_end=pal_glove,
                up_hint=palm_n,
            )

        # Distinct opposing thumb projecting clearly inward-upward so the mitten silhouette pops
        th_pts = [
            wr + fwd_n * (g_r * 0.30) + in_dir * (g_r * 0.46),
            wr + fwd_n * (g_r * 0.62) + in_dir * (g_r * 0.96) + palm_n * (g_r * 0.10),
            wr + fwd_n * (g_r * 0.96) + in_dir * (g_r * 0.94) + palm_n * (g_r * 0.06),
            wr + fwd_n * (g_r * 1.18) + in_dir * (g_r * 0.68),
        ]
        th_rads = [(g_r * 0.32, g_r * 0.30), (g_r * 0.36, g_r * 0.32), (g_r * 0.30, g_r * 0.27), (g_r * 0.20, g_r * 0.18)]
        catmull_tube(part, th_pts, th_rads, segs=8, samples=1, pal_fn=pal_glove, cap_start=pal_glove, cap_end=pal_glove, up_hint=palm_n)

    # ------------------------------------------------------------------ crisp low-poly body + symmetric white belly + 3D spiral
    body.tag = "body"
    ths = belly_thetas(th_b, 12, 8)
    with mat_slot(body, "matte"):
        pole_sphere(body, body_c, body_r, tilt, ths, 32, lambda th, _ph, _dth=0, _dph=0: white if th <= th_b else blue, tag="body")
        turns = (2.15, 2.25, 2.25)[stage]
        hw_stripe = (0.0155, 0.0175, 0.0205)[stage]
        dir_sign = -1.0 if stage == 0 else 1.0
        _sculpt_belly_spiral(body, body_c, body_r, tilt, th_b, turns, swirl_pal, hw_stripe, dir_sign=dir_sign, phase=0.35)

        if stage == 2:
            # Heroic sculpted sumo-frog trapezius & deltoid shoulder cowls + upper lat fullness
            for side in (1, -1):
                trap_pts = [
                    Vector((0.095 * side, 0.040, 0.695)),
                    Vector((0.235 * side, 0.030, 0.665)),
                    Vector((0.370 * side, -0.008, 0.610)),
                ]
                catmull_tube(
                    body,
                    trap_pts,
                    [(0.138, 0.118), (0.158, 0.138), (0.148, 0.132)],
                    segs=10,
                    samples=2,
                    pal_fn=blue,
                    cap_start=blue,
                    cap_end=blue,
                    up_hint=Vector((0.0, 0.0, 1.0)),
                )
                body.sphere((0.255 * side, 0.100, 0.525), 0.190, 0.165, 0.165, blue, segs=10, rings=6)

    # ------------------------------------------------------------------ stage-specific head details (zero face clip!)
    hx, hy, hz = head_c
    hr = head_r
    if stage == 0:
        # Adorable single plump glossy pink oval tadpole lip cushion tucked cleanly below Joe's chin
        with mat_slot(body, "gloss"):
            lip_y = hy - hr[1] * 0.88
            lip_z = hz - hr[2] * 0.74
            body.sphere((0.0, lip_y + 0.004, lip_z), 0.052, 0.026, 0.019, "pink", segs=12, rings=6)
            body.sphere((0.0, lip_y - 0.019, lip_z + 0.001), 0.032, 0.007, 0.004, "pink_dk", segs=8, rings=4)
    elif stage == 1:
        with mat_slot(body, "matte"):
            for side in (1, -1):
                body.sphere((hx + 0.132 * side, hy + 0.012, hz + hr[2] * 0.50), 0.082, 0.082, 0.064, blue, segs=10, rings=6)
    else:
        with mat_slot(body, "matte"):
            for side in (1, -1):
                body.sphere((hx + 0.148 * side, hy + 0.022, hz + hr[2] * 0.50), 0.084, 0.084, 0.064, blue, segs=10, rings=6)

            def _hp(u_deg, v_deg, out):
                u, v = math.radians(u_deg), math.radians(v_deg)
                d = Vector((math.sin(u) * math.cos(v), -math.cos(u) * math.cos(v), math.sin(v)))
                return Vector((hx + hr[0] * d.x, hy + hr[1] * d.y, hz + hr[2] * d.z)) + Vector((d.x / hr[0], d.y / hr[1], d.z / hr[2])).normalized() * out

            # Fierce angular furrowed brow ridges rooted smoothly into upper skull well above Joe's face
            for side in (1, -1):
                brow_pts = [_hp(6 * side, 35, -0.002), _hp(18 * side, 42, 0.012), _hp(34 * side, 49, 0.011), _hp(52 * side, 56, -0.005)]
                catmull_tube(
                    body,
                    brow_pts,
                    [(0.016, 0.014), (0.032, 0.024), (0.028, 0.022), (0.014, 0.012)],
                    segs=8,
                    samples=2,
                    pal_fn=blue,
                    cap_start=blue,
                    cap_end=blue,
                    up_hint=Vector((0.0, -0.3, 1.0)),
                )

    # ------------------------------------------------------------------ legs & rounded frog feet
    leg_specs = [
        # hip_x, hip_z, ank_y, r_hip, r_ank, foot (w, l, h)
        (0.125, 0.155, -0.075, 0.068, 0.056, (0.116, 0.175, 0.058)),
        (0.155, 0.195, -0.080, 0.100, 0.078, (0.176, 0.255, 0.078)),
        (0.215, 0.220, -0.088, 0.132, 0.100, (0.236, 0.305, 0.095)),
    ][stage]
    hip_x, hip_z, ank_y, r_hip, r_ank, foot = leg_specs
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        sx = hip_x * side
        body.sphere((sx * 0.90, 0.0, hip_z + 0.01), r_hip * 1.15, r_hip * 1.16, r_hip * 1.02, blue, segs=10, rings=6)
        body.tag = tag
        hip_p = Vector((sx * 0.90, 0.0, hip_z + 0.01))
        knee_p = Vector((sx * 1.05, ank_y * 0.60, hip_z * 0.56))
        ank_p = Vector((sx * 1.08, ank_y, foot[2] * 0.70))
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hip_p, knee_p, ank_p],
                [(r_hip * 1.05, r_hip * 1.08), ((r_hip + r_ank) * 0.52, (r_hip + r_ank) * 0.54), (r_ank, r_ank * 1.04)],
                segs=10,
                samples=2,
                pal_fn=blue,
                cap_start=blue,
                cap_end=blue,
                up_hint=Vector((0.0, -1.0, 0.0)),
            )
            fx, fy = sx * 1.08, ank_y - foot[1] * 0.14
            arched_paw(
                body,
                fx,
                fy,
                0.0,
                foot[0],
                foot[1],
                foot[2],
                blue,
                pal_claw=None,
                claw_count=3 if stage >= 1 else 0,
            )

    # ------------------------------------------------------------------ muscular bent arms + white boxing mittens/gloves
    arm_bones = (((0.3, 0.0, 0.4), (0.4, -0.2, 0.4)), ((-0.3, 0.0, 0.4), (-0.4, -0.2, 0.4)))
    if stage >= 1:
        if stage == 1:
            armL = [Vector((0.25, -0.02, 0.52)), Vector((0.32, -0.04, 0.53)), Vector((0.45, -0.10, 0.56)), Vector((0.39, -0.24, 0.70))]
            armR = [Vector((-0.25, -0.02, 0.50)), Vector((-0.32, -0.04, 0.50)), Vector((-0.47, -0.09, 0.42)), Vector((-0.46, -0.23, 0.45))]
            rad = [(0.078, 0.074), (0.082, 0.078), (0.068, 0.066), (0.060, 0.058)]
            g_r = 0.114
        else:
            armL = [Vector((0.30, 0.00, 0.61)), Vector((0.39, -0.01, 0.61)), Vector((0.60, -0.09, 0.54)), Vector((0.48, -0.32, 0.64))]
            armR = [Vector((-0.30, 0.00, 0.61)), Vector((-0.39, -0.01, 0.61)), Vector((-0.60, -0.03, 0.48)), Vector((-0.49, -0.27, 0.48))]
            rad = [(0.138, 0.132), (0.144, 0.138), (0.118, 0.112), (0.096, 0.092)]
            g_r = 0.162
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            sh_in, sh, el, wr = armL if side == 1 else armR
            body.tag = "body"
            body.sphere(sh, rad[1][0] * 1.18, rad[1][1] * 1.14, rad[1][1] * 1.10, blue, segs=10, rings=6)
            body.tag = tag
            with mat_slot(body, "matte"):
                catmull_tube(body, [sh_in, sh, el, wr], rad, segs=10, samples=2, pal_fn=blue, cap_start=blue, cap_end=blue)
                if stage == 2:
                    body.sphere(el * 0.48 + sh * 0.52 + Vector((0.0, -0.02, 0.048)), 0.108, 0.102, 0.102, blue, segs=8, rings=5)
                fwd = (wr - el).normalized()
                _boxing_mitten(body, wr, fwd, side, g_r, glove_pal, "cuff", heavy=(stage == 2))
        arm_bones = (
            ((armL[1].x, armL[1].y, armL[1].z), (armL[3].x, armL[3].y, armL[3].z)),
            ((armR[1].x, armR[1].y, armR[1].z), (armR[3].x, armR[3].y, armR[3].z)),
        )

    # ------------------------------------------------------------------ Poliwag sweeping vertical finned tadpole tail (stage 0)
    if stage == 0:
        # Seat a royal-blue tail-base socket on Body right at the exit so Tail pivots with zero seam shear
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.0, 0.275, 0.265), 0.064, 0.072, 0.060, blue, segs=10, rings=6)
        body.tag = "tail"
        ctrl = [
            Vector((0.0, 0.255, 0.265)),
            Vector((0.03, 0.39, 0.235)),
            Vector((0.14, 0.55, 0.225)),
            Vector((0.28, 0.68, 0.265)),
            Vector((0.39, 0.74, 0.345)),
            Vector((0.44, 0.70, 0.430)),
        ]
        # Vertical tadpole fin: thin side-to-side (u), broad top-to-bottom (v)
        fin_thick = [0.022, 0.014, 0.012, 0.011, 0.009, 0.005]
        fin_height = [0.044, 0.105, 0.155, 0.165, 0.115, 0.016]
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                ctrl,
                [(t, h) for t, h in zip(fin_thick, fin_height)],
                segs=8,
                samples=3,
                pal_fn=lambda k, i: "fin_edge" if (i in (1, 2, 5, 6) or k >= 12) else ("fin2" if i in (0, 4) else "fin"),
                cap_start="fin",
                cap_end="fin_edge",
                up_hint=Vector((0.0, 0.0, 1.0)),
            )
            # Central royal-blue spine running along the fin center
            catmull_tube(
                body,
                ctrl[:5],
                [(0.042, 0.040), (0.030, 0.028), (0.022, 0.020), (0.016, 0.015), (0.009, 0.009)],
                segs=8,
                samples=2,
                pal_fn=lambda k, _tot: "dark" if k >= 6 else blue,
                cap_start=blue,
                cap_end="dark",
                up_hint=Vector((0.0, 0.0, 1.0)),
            )
        tail_a, tail_b = (0.0, 0.285, 0.260), (0.36, 0.72, 0.34)
    else:
        body.tag = "tail"
        bc = body_c
        tail_y = bc[1] + body_r[1] * (0.99 if stage == 2 else 0.95)
        body.sphere((0.0, tail_y, bc[2] - 0.07), 0.044, 0.042, 0.040, blue, segs=8, rings=5)
        tail_a, tail_b = (0.0, bc[1] + body_r[1] * 0.88, bc[2] - 0.07), (0.0, tail_y + 0.05, bc[2] - 0.07)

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
    # Energetic, plump high-detail Gen-1 Mankey: round warm-cream furball in crisp facets
    # with layered sculpted cheek/crown/back fur tufts, pointed cream/pink-lined ears seated
    # deeply into skull, cute subtle pink pig-snout tucked cleanly below Joe's chin,
    # dynamic fighting-stance cream-to-brown limbs with expressive dark-brown hands & feet,
    # and a long sweeping dark-brown-tipped monkey tail.
    bc = (0.0, -0.010, 0.450)
    br = (0.244, 0.216, 0.220)
    head_c = (0.0, -0.046, 0.468)
    flush_r = (0.218, 0.204, 0.198)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "band": "#5c3b28",
            "snout": "#e8a59e",
            "snout_dk": "#b86b66",
            "claw": "#f3e9d6",
        },
        face_mode="flush",
        flush_c=head_c,
        flush_r=flush_r,
        flush_scale=(0.72, 0.68),
        flush_tag="body",
        flush_protrude=0.015,
    )

    body.tag = "body"
    with mat_slot(body, "matte"):
        # Plush round furball body in crisp low-poly facets
        body.sphere(bc, br[0], br[1], br[2], "main", segs=16, rings=10)

        # Cute subtle pink pig-snout button tucked cleanly BELOW Joe's chin (zero face clipping!)
        snout_c = V(0.0, head_c[1] - flush_r[1] * 0.85, head_c[2] - flush_r[2] * 0.57)
        body.sphere(snout_c, 0.036, 0.022, 0.022, "snout", segs=10, rings=6)
        for side in (1, -1):
            body.sphere((0.012 * side, snout_c.y - 0.017, snout_c.z + 0.002), 0.006, 0.007, 0.008, "snout_dk", segs=6, rings=4)

        # Layered sculptural shaggy fur tufts (broad fluffy tufts around outer cheeks, crown, and back)
        for side in (1, -1):
            for z_off, y_off, dir_v, length, width, thick in (
                (0.085, 0.015, V(0.86 * side, 0.28, 0.42), 0.115, 0.086, 0.052),
                (0.010, 0.010, V(0.94 * side, 0.22, 0.12), 0.120, 0.092, 0.056),
                (-0.068, 0.015, V(0.90 * side, 0.26, -0.18), 0.110, 0.084, 0.050),
                (0.055, 0.085, V(0.74 * side, 0.62, 0.26), 0.110, 0.086, 0.052),
                (-0.045, 0.090, V(0.70 * side, 0.66, -0.14), 0.105, 0.082, 0.048),
            ):
                base_p = V(br[0] * 0.72 * side, bc[1] + y_off, bc[2] + z_off)
                fur_blade(body, base_p, dir_v, length, width, "main", "hi", droop=-0.010, thick=thick)

        # Shaggy crown crest tufts above forehead
        for sx, sy, len_c, w_c in (
            (-0.068, 0.020, 0.102, 0.066),
            (-0.022, 0.015, 0.118, 0.072),
            (0.022, 0.015, 0.118, 0.072),
            (0.068, 0.020, 0.102, 0.066),
            (0.0, 0.075, 0.110, 0.074),
        ):
            p_base = V(sx, bc[1] + sy, bc[2] + br[2] * 0.70)
            fur_blade(body, p_base, V(sx * 1.4, 0.36, 0.92), len_c, w_c, "main", "hi", droop=-0.008, thick=w_c * 0.64)

        # Back ruff tufts so side & 3/4 views look lush and shaggy (a=0 is +Y back!)
        for ang_deg, z_off, length in ((-38, 0.06, 0.105), (0, 0.08, 0.115), (38, 0.06, 0.105), (-24, -0.05, 0.098), (24, -0.05, 0.098)):
            a = math.radians(ang_deg)
            p_base = V(math.sin(a) * br[0] * 0.72, bc[1] + math.cos(a) * br[1] * 0.72, bc[2] + z_off)
            d_out = V(math.sin(a) * 0.65, math.cos(a) * 0.72, 0.24).normalized()
            fur_blade(body, p_base, d_out, length, 0.084, "main", "main", droop=-0.010, thick=0.052)

        # Pointed triangular cream ears with pinkish-coral inner ear blades seated deeply into skull
        for side in (1, -1):
            b_ear = V(0.145 * side, bc[1] - 0.005, bc[2] + br[2] * 0.46)
            m_ear = V(0.235 * side, bc[1] + 0.010, bc[2] + br[2] * 0.46 + 0.095)
            t_ear = V(0.315 * side, bc[1] + 0.025, bc[2] + br[2] * 0.46 + 0.175)
            curved_blade(body, b_ear, m_ear, t_ear, 0.104, 0.072, 0.044, "main", "main", up_hint=V(0.0, -1.0, 0.15))
            curved_blade(
                body,
                b_ear + V(0.004 * side, -0.016, 0.008),
                m_ear + V(-0.004 * side, -0.016, -0.004),
                t_ear + V(-0.020 * side, -0.010, -0.036),
                0.064,
                0.040,
                0.016,
                "inner",
                "inner",
                up_hint=V(0.0, -1.0, 0.15),
            )

    # Dynamic fighting-stance slender cream-to-brown arms with expressive dark-brown 3-fingered hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh_in = V(br[0] * 0.66 * side, -0.015, bc[2] + 0.035)
        sh = V(br[0] * 0.88 * side, -0.025, bc[2] + 0.035)
        body.sphere(sh, 0.056, 0.054, 0.054, "main", segs=9, rings=5)

        body.tag = tag
        if side == 1:
            el = V((br[0] + 0.135) * side, -0.070, bc[2] + 0.065)
            fa = V((br[0] + 0.150) * side, -0.165, bc[2] + 0.140)
            wr = V((br[0] + 0.105) * side, -0.235, bc[2] + 0.210)
        else:
            el = V((br[0] + 0.130) * side, -0.075, bc[2] - 0.045)
            fa = V((br[0] + 0.140) * side, -0.165, bc[2] + 0.025)
            wr = V((br[0] + 0.095) * side, -0.235, bc[2] + 0.090)

        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_in, sh, el, fa, wr],
                [(0.048, 0.046), (0.050, 0.048), (0.040, 0.038), (0.044, 0.042), (0.036, 0.036)],
                segs=9,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="dark",
            )
            fwd = (wr - fa).normalized()
            body.rounded_belt_or_collar(wr - fwd * 0.008, 0.046, 0.046, 0.034, "dark", "band", segs=10)
            body.sculpted_claw_hand(wr + fwd * 0.010, fwd, V(0, 0, 1), V(-side, 0, 0), 0.048, "dark", pal_claw="dark", fingers=3)

    # Dynamic fighting-stance slender cream-to-brown legs with expressive dark-brown feet
    leg_z, leg_x = 0.225, 0.145
    thigh_r, calf_r, ank_r = 0.068, 0.048, 0.036
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hip_p = V(leg_x * 0.84 * side, 0.005, leg_z + 0.035)
        body.sphere(hip_p, thigh_r * 1.12, thigh_r * 1.10, thigh_r * 1.04, "main", segs=9, rings=5)
        body.tag = tag
        thigh_p = V(leg_x * 1.00 * side, -0.025, leg_z * 0.72)
        knee_p = V(leg_x * 1.05 * side, -0.055, leg_z * 0.48)
        calf_p = V(leg_x * 1.02 * side, 0.008, leg_z * 0.28)
        ank_p = V(leg_x * 1.00 * side, -0.018, 0.042)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hip_p, thigh_p, knee_p, calf_p, ank_p],
                [
                    (thigh_r * 0.96, thigh_r * 0.94),
                    (thigh_r * 0.98, thigh_r * 0.94),
                    (calf_r * 0.94, calf_r * 0.90),
                    (calf_r * 1.04, calf_r * 1.00),
                    (ank_r, ank_r * 0.95),
                ],
                segs=9,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="dark",
            )
            body.rounded_belt_or_collar((leg_x * 1.00 * side, -0.018, 0.074), 0.046, 0.046, 0.034, "dark", "band", segs=10)
            arched_paw(
                body,
                leg_x * 1.00 * side,
                -0.046,
                0.0,
                0.088,
                0.148,
                0.044,
                "dark",
                pal_claw="claw",
                claw_count=2,
            )

    # Long sweeping dark-brown-tipped monkey tail curving prominently behind
    body.tag = "tail"
    tail_pts = [
        V(0.0, 0.145, 0.340),
        V(0.035, 0.360, 0.435),
        V(0.095, 0.505, 0.655),
        V(0.085, 0.425, 0.840),
        V(-0.010, 0.295, 0.805),
    ]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            tail_pts,
            [(0.042, 0.042), (0.035, 0.035), (0.029, 0.029), (0.025, 0.025), (0.017, 0.017)],
            segs=9,
            samples=3,
            pal_fn=lambda k, total: "dark" if k >= int(0.68 * total) else "main",
            cap_start="main",
            cap_end="dark",
        )

    bones = bone_set(
        leg_z,
        bc[2] + br[2],
        bc,
        bc[2] + br[2] + 0.12,
        (0.0, 0.145, 0.340),
        (0.085, 0.425, 0.840),
        ((br[0] * 0.88, -0.025, bc[2] + 0.035), (br[0] + 0.105, -0.235, bc[2] + 0.210)),
        ((-br[0] * 0.88, -0.025, bc[2] + 0.035), (-br[0] - 0.095, -0.235, bc[2] + 0.090)),
        ((leg_x * 0.84, 0.005, leg_z + 0.035), (leg_x, -0.05, 0.02)),
        ((-leg_x * 0.84, 0.005, leg_z + 0.035), (-leg_x, -0.05, 0.02)),
        body_y=0.0,
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=bc)


def build_mankey_line(spec: dict):
    # Fierce, dynamic shaggy tufted cream-white Gen-1 Primeape fur-ball:
    # sculpted layered radial shaggy fur blades hugging the spherical torso, pointed dark-lined
    # ears deeply seated in crown, expressive pink pig-snout tucked cleanly below Joe's chin,
    # muscular bent cream-to-chocolate-brown arms & legs with chunky beveled charcoal-black iron
    # shackles at wrists & ankles, clenched dark-brown boxing fists, and sturdy clawed brown feet.
    bc = (0.0, -0.015, 0.565)
    br = (0.298, 0.258, 0.262)
    head_c = (0.0, -0.048, 0.578)
    flush_r = (0.256, 0.240, 0.224)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "shackle": "#22252e",
            "shackle_hi": "#4b5263",
            "cuff": "#ede2c8",
            "band": "#5c3b28",
            "snout": "#e8a59e",
            "snout_dk": "#b86b66",
            "claw": "#f3e9d6",
        },
        face_mode="flush",
        flush_c=head_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_protrude=0.014,
    )

    def _oriented_shackle(part, ctr, axis_dir, r_outer, length, pal_main, pal_hi):
        """Chunky beveled iron battle shackle aligned perpendicular to the limb axis."""
        ax = Vector(axis_dir).normalized()
        up_h = Vector((0.0, -1.0, 0.0)) if abs(ax.z) > 0.90 else Vector((0.0, 0.0, 1.0))
        u, v = core.ortho_frame(ax, up_h)
        c = Vector(ctr)
        profile = [
            (-0.48, 0.84),
            (-0.32, 1.00),
            (0.00, 1.06),
            (0.32, 1.00),
            (0.48, 0.84),
        ]
        rings = [core.axis_ring(c + ax * (dz * length), u, v, r_outer * sc, r_outer * sc, 12) for dz, sc in profile]
        part.loft(rings, lambda k, _i: pal_hi if k in (0, 3) else pal_main, closed=True, cap_start=pal_hi, cap_end=pal_hi)

    def _primeape_fist(part, wrist, fwd, side, r, pal_main, pal_hi):
        """Clenched dark-brown boxing fist with solid palm, chiseled knuckle crown, and tucked thumb."""
        fwd_n = Vector(fwd).normalized()
        up_ref = Vector((0.0, 0.0, 1.0))
        if abs(fwd_n.dot(up_ref)) > 0.90:
            up_ref = Vector((0.0, -1.0, 0.0))
        lat = fwd_n.cross(up_ref).normalized()
        up_n = lat.cross(fwd_n).normalized()
        w = Vector(wrist)
        prof = [
            (0.06, 0.64, 0.56),
            (0.38, 1.00, 0.86),
            (0.74, 1.06, 0.88),
            (1.06, 0.90, 0.76),
            (1.24, 0.56, 0.42),
        ]
        f_rings = [core.axis_ring(w + fwd_n * (r * d_f), lat, up_n, r * rw, r * rh, 10) for d_f, rw, rh in prof]
        part.loft(f_rings, pal_main, closed=True, cap_start=pal_main, cap_end=pal_main)
        # 4 crisp clenched finger-knuckle ridges across front face
        for i in range(4):
            fr = (i - 1.5) / 1.5
            kp = w + fwd_n * (r * 0.96) + lat * (fr * r * 0.60) + up_n * (r * 0.16)
            part.sphere(kp, r * 0.30, r * 0.30, r * 0.28, pal_hi, segs=6, rings=4)
        # Tucked opposing thumb seated cleanly into inner palm
        in_dir = Vector((-side * 0.85, 0.0, 0.52)).normalized()
        in_dir = (in_dir - fwd_n * in_dir.dot(fwd_n))
        in_dir = in_dir.normalized() if in_dir.length > 1e-4 else -lat * side
        th_pts = [
            w + fwd_n * (r * 0.34) + in_dir * (r * 0.50),
            w + fwd_n * (r * 0.68) + in_dir * (r * 0.86) + up_n * (r * 0.10),
            w + fwd_n * (r * 0.96) + in_dir * (r * 0.64) + up_n * (r * 0.04),
        ]
        catmull_tube(part, th_pts, [(r * 0.32, r * 0.30), (r * 0.34, r * 0.32), (r * 0.22, r * 0.20)], segs=7, samples=1, pal_fn=pal_hi, cap_start=pal_main, cap_end=pal_hi, up_hint=up_n)

    def _shaggy_lock(part, base, mid, tip, w_base, w_mid, thick, pal_b, pal_t, up_h=V(0.0, 0.0, 1.0)):
        """Broad, plush overlapping shaggy fur lock (wedge-tipped, never a needle spike)."""
        b, m, t = Vector(base), Vector(mid), Vector(tip)
        ctrl = m * 2.0 - (b + t) * 0.5
        pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in (0.0, 0.25, 0.52, 0.78, 1.0)]
        widths = [w_base, w_base * 0.45 + w_mid * 0.60, w_mid, w_mid * 0.72, max(0.012, w_mid * 0.24)]
        thicks = [thick, thick * 0.92, thick * 0.80, thick * 0.56, max(0.008, thick * 0.22)]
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
                p - v * (ht * 0.66),
            ])
        part.loft(rings, lambda k, _i: pal_t if k >= 2 else pal_b, closed=True, cap_start=pal_b, cap_end=pal_t)

    body.tag = "body"
    with mat_slot(body, "matte"):
        # Plush faceted cream-white furball torso
        body.sphere(bc, br[0], br[1], br[2], "main", segs=16, rings=10)

        # Expressive sculpted pink pig-snout cleanly tucked BELOW Joe's chin (zero face clip!)
        snout_c = V(0.0, -0.252, 0.428)
        body.sphere((0.0, -0.232, 0.430), 0.060, 0.032, 0.034, "main", segs=10, rings=6)
        body.sphere(snout_c, 0.048, 0.028, 0.026, "snout", segs=10, rings=6)
        body.sphere(snout_c + V(0.0, -0.014, 0.002), 0.038, 0.016, 0.021, "snout", segs=10, rings=5)
        for side in (1, -1):
            body.sphere((0.015 * side, snout_c.y - 0.026, snout_c.z + 0.004), 0.007, 0.007, 0.009, "snout_dk", segs=6, rings=4)

        # Plush layered brow/forehead fur locks hugging skull seamlessly into crown mane
        for side in (1, -1):
            _shaggy_lock(
                body,
                V(0.036 * side, -0.150, 0.728),
                V(0.086 * side, -0.095, 0.785),
                V(0.130 * side, -0.030, 0.835),
                0.096,
                0.088,
                0.044,
                "main",
                "hi",
                up_h=V(0.0, -1.0, 0.25),
            )

        # Shaggy swept overlapping fur locks hugging outer cheeks, shoulders, flanks, and back
        for side in (1, -1):
            for z_off, y_off, d_mid, d_tip, wb, wm, thk in (
                (0.130, 0.005, V(0.085 * side, 0.035, 0.065), V(0.140 * side, 0.075, 0.115), 0.125, 0.112, 0.066),
                (0.055, -0.005, V(0.095 * side, 0.030, 0.035), V(0.155 * side, 0.075, 0.048), 0.136, 0.122, 0.072),
                (-0.025, 0.000, V(0.095 * side, 0.035, 0.000), V(0.152 * side, 0.082, -0.022), 0.134, 0.118, 0.070),
                (-0.105, 0.015, V(0.085 * side, 0.045, -0.025), V(0.135 * side, 0.090, -0.062), 0.120, 0.106, 0.062),
                (0.090, 0.095, V(0.070 * side, 0.075, 0.040), V(0.115 * side, 0.125, 0.060), 0.126, 0.112, 0.066),
                (-0.025, 0.105, V(0.070 * side, 0.080, -0.010), V(0.112 * side, 0.132, -0.032), 0.124, 0.110, 0.064),
            ):
                b_p = V(br[0] * 0.72 * side, bc[1] + y_off, bc[2] + z_off)
                _shaggy_lock(body, b_p, b_p + d_mid, b_p + d_tip, wb, wm, thk, "main", "hi")

        # Iconic Primeape shaggy crown mane tufts sweeping upward & slightly back
        for sx, sy, dz_off, len_z, w_c in (
            (-0.115, 0.020, 0.00, 0.125, 0.098),
            (-0.055, 0.008, 0.02, 0.145, 0.106),
            (0.0, 0.000, 0.03, 0.158, 0.112),
            (0.055, 0.008, 0.02, 0.145, 0.106),
            (0.115, 0.020, 0.00, 0.125, 0.098),
            (-0.060, 0.080, 0.01, 0.138, 0.104),
            (0.060, 0.080, 0.01, 0.138, 0.104),
        ):
            b_p = V(sx, bc[1] + sy, bc[2] + br[2] * 0.70 + dz_off)
            m_p = b_p + V(sx * 0.42, 0.030, len_z * 0.56)
            t_p = b_p + V(sx * 0.65, 0.068, len_z)
            _shaggy_lock(body, b_p, m_p, t_p, w_c, w_c * 0.90, w_c * 0.62, "main", "hi", up_h=V(0.0, -1.0, 0.25))

        # Lush layered back & rear-shoulder ruff locks (a=0 is +Y back)
        for ang_deg, z_off, length, w_b in (
            (-42, 0.095, 0.130, 0.116),
            (0, 0.115, 0.142, 0.124),
            (42, 0.095, 0.130, 0.116),
            (-26, -0.020, 0.126, 0.114),
            (26, -0.020, 0.126, 0.114),
            (0, -0.105, 0.118, 0.108),
        ):
            a = math.radians(ang_deg)
            b_p = V(math.sin(a) * br[0] * 0.72, bc[1] + math.cos(a) * br[1] * 0.72, bc[2] + z_off)
            d_out = V(math.sin(a) * 0.68, math.cos(a) * 0.72, 0.22).normalized()
            _shaggy_lock(body, b_p, b_p + d_out * (length * 0.54), b_p + d_out * length + V(0, 0, -0.015), w_b, w_b * 0.90, w_b * 0.60, "main", "main")

        # Pointed dark-lined triangular ears deeply seated inside crown
        for side in (1, -1):
            b_ear = V(0.155 * side, bc[1] - 0.005, bc[2] + br[2] * 0.50)
            m_ear = V(0.265 * side, bc[1] + 0.012, bc[2] + br[2] * 0.50 + 0.105)
            t_ear = V(0.355 * side, bc[1] + 0.028, bc[2] + br[2] * 0.50 + 0.195)
            curved_blade(body, b_ear, m_ear, t_ear, 0.120, 0.084, 0.048, "main", "main", up_hint=V(0.0, -1.0, 0.15))
            curved_blade(
                body,
                b_ear + V(0.004 * side, -0.018, 0.008),
                m_ear + V(-0.006 * side, -0.018, -0.004),
                t_ear + V(-0.022 * side, -0.012, -0.036),
                0.074,
                0.048,
                0.018,
                "dark",
                "dark",
                up_hint=V(0.0, -1.0, 0.15),
            )
            curved_blade(
                body,
                b_ear + V(0.006 * side, -0.022, 0.010),
                m_ear + V(-0.008 * side, -0.022, -0.008),
                t_ear + V(-0.034 * side, -0.014, -0.056),
                0.044,
                0.026,
                0.010,
                "inner",
                "inner",
                up_hint=V(0.0, -1.0, 0.15),
            )

    # Muscular bent cream-to-chocolate-brown arms + iron wrist shackles + clenched dark-brown fists
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh_in = V(br[0] * 0.66 * side, -0.020, bc[2] + 0.045)
        sh = V(br[0] * 0.88 * side, -0.030, bc[2] + 0.045)
        body.sphere(sh, 0.076, 0.070, 0.070, "main", segs=10, rings=6)

        body.tag = tag
        if side == 1:
            el = V((br[0] + 0.145) * side, -0.075, bc[2] + 0.085)
            fa = V((br[0] + 0.165) * side, -0.175, bc[2] + 0.170)
            wr = V((br[0] + 0.115) * side, -0.255, bc[2] + 0.245)
        else:
            el = V((br[0] + 0.140) * side, -0.075, bc[2] - 0.045)
            fa = V((br[0] + 0.155) * side, -0.175, bc[2] + 0.035)
            wr = V((br[0] + 0.105) * side, -0.255, bc[2] + 0.110)

        r_list = [(0.068, 0.064), (0.072, 0.068), (0.056, 0.054), (0.060, 0.058), (0.048, 0.046)]
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_in, sh, el, fa, wr],
                r_list,
                segs=10,
                samples=2,
                pal_fn=lambda k, _tot: "dark" if k >= 4 else "main",
                cap_start="main",
                cap_end="dark",
            )
        fwd = (wr - fa).normalized()
        with mat_slot(body, "metal"):
            _oriented_shackle(body, wr - fwd * 0.012, fwd, 0.068, 0.056, "shackle", "shackle_hi")
        with mat_slot(body, "matte"):
            _primeape_fist(body, wr + fwd * 0.010, fwd, side, 0.080, "dark", "band")

    # Muscular bent cream-to-chocolate-brown legs + iron ankle shackles + sturdy clawed dark-brown feet
    leg_z, leg_x = 0.275, 0.165
    thigh_r, calf_r, ank_r = 0.084, 0.064, 0.048
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hip_p = V(leg_x * 0.85 * side, 0.005, leg_z + 0.035)
        body.sphere(hip_p, thigh_r * 1.16, thigh_r * 1.12, thigh_r * 1.06, "main", segs=10, rings=6)
        body.tag = tag
        thigh_p = V(leg_x * 0.98 * side, -0.025, leg_z * 0.72)
        knee_p = V(leg_x * 1.04 * side, -0.052, leg_z * 0.48)
        calf_p = V(leg_x * 1.01 * side, 0.006, leg_z * 0.28)
        ank_p = V(leg_x * 1.00 * side, -0.016, 0.045)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hip_p, thigh_p, knee_p, calf_p, ank_p],
                [
                    (thigh_r * 0.98, thigh_r * 0.95),
                    (thigh_r * 1.02, thigh_r * 0.98),
                    (calf_r * 0.96, calf_r * 0.92),
                    (calf_r * 1.08, calf_r * 1.04),
                    (ank_r, ank_r * 0.96),
                ],
                segs=10,
                samples=2,
                pal_fn=lambda k, _tot: "dark" if k >= 4 else "main",
                cap_start="main",
                cap_end="dark",
            )
            arched_paw(
                body,
                leg_x * 1.00 * side,
                -0.048,
                0.0,
                0.106,
                0.172,
                0.054,
                "dark",
                pal_claw="claw",
                claw_count=2,
                claw_len=0.046,
            )
        shin_axis = (calf_p - ank_p).normalized()
        with mat_slot(body, "metal"):
            _oriented_shackle(body, ank_p + shin_axis * 0.042, shin_axis, 0.066, 0.052, "shackle", "shackle_hi")

    body.tag = "tail"
    tail_a, tail_b = (0.0, 0.20, 0.42), (0.0, 0.28, 0.42)

    bones = bone_set(
        leg_z,
        bc[2] + br[2],
        bc,
        bc[2] + br[2] + 0.12,
        tail_a,
        tail_b,
        ((br[0] * 0.88, -0.03, bc[2] + 0.045), (br[0] + 0.115, -0.255, bc[2] + 0.245)),
        ((-br[0] * 0.88, -0.03, bc[2] + 0.045), (-br[0] - 0.105, -0.255, bc[2] + 0.110)),
        ((leg_x * 0.85, 0.005, leg_z + 0.035), (leg_x, -0.05, 0.02)),
        ((-leg_x * 0.85, 0.005, leg_z + 0.035), (-leg_x, -0.05, 0.02)),
        body_y=0.0,
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=bc)


# ======================================================================================
# MACHOP / MACHOKE / MACHAMP
# ======================================================================================
def build_machoke_v34(spec: dict):
    # Heroic, high-detail faceted blue-lilac bodybuilder matching v31 machampjoe & v33 machopjoe craft:
    # broad V-tapered muscular torso (pecs, deltoids, traps, lats, 6-pack abs), 3 crisp curved
    # pale-cream forehead crest ridges, crimson-red power stripes contoured along upper arms, forearms,
    # and outer thighs, bold black-and-gold championship power-save belt, flexing arms & 2-toed feet.
    head_c = (0.0, -0.048, 0.928)
    head_r = (0.170, 0.158, 0.156)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "belt": "#20232b",
            "buckle": "#eab832",
            "trunks": "#1b1e26",
            "crest": "#dfd4b8",
            "claw": "#ece4cc",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.75),
        sculpt_segs=14,
        sculpt_rings=8,
    )

    # 3 distinct crisp curved pale-cream forehead crest ridges deeply seated inside skull
    body.tag = "head"
    with mat_slot(body, "matte"):
        hx, hy, hz = head_c
        rx, ry, rz = head_r
        for cx_f, h_sc, tilt_x in ((-0.060, 0.84, -0.18), (0.0, 1.08, 0.0), (0.060, 0.84, 0.18)):
            pts_c, rads_c = [], []
            for frac, ang_deg, h_add, w_sc in (
                (0.0, 36.0, 0.002, 0.54),
                (0.25, 64.0, 0.025 * h_sc, 0.94),
                (0.55, 98.0, 0.027 * h_sc, 1.00),
                (0.82, 132.0, 0.017 * h_sc, 0.84),
                (1.0, 156.0, 0.001, 0.44),
            ):
                a_r = math.radians(ang_deg)
                pts_c.append(V(
                    hx + cx_f + tilt_x * 0.030 * frac,
                    hy - math.cos(a_r) * (ry * 0.86 + h_add * 0.28),
                    hz + math.sin(a_r) * (rz * 0.86 + h_add),
                ))
                rads_c.append((0.016 * w_sc, 0.030 * h_sc * (0.55 + 0.45 * w_sc)))
            catmull_tube(body, pts_c, rads_c, segs=7, samples=2, pal_fn="crest", cap_start="crest", cap_end="crest", up_hint=V(0, 0, 1))

    # Heroic V-tapered faceted bodybuilder torso (natural trapezius slope, chiseled pecs & abs)
    body.tag = "body"
    hip_z, top_z = 0.365, 0.825
    sh_w, wa_w = 0.296, 0.165
    mid_z, chest_z = 0.570, 0.685
    with mat_slot(body, "matte"):
        body.limb(
            [
                ((0.0, 0.010, hip_z), wa_w * 1.06, wa_w * 0.88),
                ((0.0, 0.002, hip_z + 0.088), wa_w * 0.98, wa_w * 0.85),
                ((0.0, -0.012, mid_z), (wa_w + sh_w) * 0.51, wa_w * 0.98),
                ((0.0, -0.025, chest_z), sh_w * 0.96, sh_w * 0.68),
                ((0.0, -0.028, chest_z + 0.068), sh_w * 0.74, sh_w * 0.58),
                ((0.0, -0.032, top_z), sh_w * 0.48, sh_w * 0.44),
            ],
            "main",
            segs=14,
            cap_start="trunks",
            cap_end="main",
        )
        # Chiseled pectorals with clear center sternum cleft, flaring lats, traps, and 6-pack abs
        for side in (1, -1):
            body.sphere((sh_w * 0.40 * side, -sh_w * 0.44, chest_z - 0.010), 0.106, 0.058, 0.072, "main", segs=8, rings=4)
            body.sphere((sh_w * 0.60 * side, -0.045, mid_z + 0.038), 0.084, 0.048, 0.068, "main", segs=8, rings=4)
            body.sphere((sh_w * 0.38 * side, -0.008, top_z - 0.030), 0.092, 0.082, 0.068, "main", segs=8, rings=4)
            for az in (hip_z + 0.125, hip_z + 0.178, hip_z + 0.232):
                body.sphere((0.044 * side, -wa_w * 0.84, az), 0.038, 0.024, 0.025, "main", segs=6, rings=3)
        neck_bridge(body, (0.0, -0.032, top_z - 0.025), sh_w * 0.46, sh_w * 0.40, head_c, (0.9, 0.9, 0.9), "main", segs=12, head_r=head_r)

        # Black athletic trunks & closed black-and-gold power-save championship belt
        body.sphere((0.0, 0.010, hip_z + 0.006), wa_w * 1.12, wa_w * 0.94, 0.092, "trunks", segs=14, rings=5)
        belt_z = hip_z + 0.074
        body.rounded_belt_or_collar((0.0, 0.0, belt_z), wa_w * 1.18, wa_w * 1.00, 0.102, "belt", "belt", segs=14)
        with mat_slot(body, "metal"):
            body.rounded_belt_or_collar((0.0, 0.0, belt_z), wa_w * 1.19, wa_w * 1.01, 0.026, "buckle", "buckle", segs=14)
            by = -wa_w * 1.00
            body.sphere((0.0, by, belt_z), 0.068, 0.026, 0.060, "buckle", segs=10, rings=5)
            body.sphere((0.0, by - 0.013, belt_z), 0.046, 0.017, 0.040, "buckle", segs=9, rings=4)
            for sx in (-0.105, 0.105):
                body.sphere((sx, -wa_w * 0.86, belt_z), 0.019, 0.015, 0.019, "buckle", segs=7, rings=3)
        body.sphere((0.0, -wa_w * 1.00 - 0.025, belt_z), 0.022, 0.011, 0.022, "stripe", segs=8, rings=4)

    # Powerful flexing muscular arms with crimson-red bicep & forearm power stripes + clenched fists
    arm_r = 0.084
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((sh_w * 0.84 * side, -0.020, chest_z + 0.012), 0.104, 0.096, 0.094, "main", segs=9, rings=5)
        body.tag = tag
        sh_in = V(sh_w * 0.64 * side, -0.020, chest_z + 0.012)
        sh = V((sh_w * 0.96) * side, -0.025, chest_z + 0.010)
        body.sphere(sh, arm_r * 1.20, arm_r * 1.14, arm_r * 1.12, "main", segs=9, rings=5)
        bi = V((sh_w + 0.095) * side, -0.050, chest_z - (0.030 if side == 1 else 0.055))
        el = V((sh_w + 0.155) * side, -0.090, chest_z - (0.085 if side == 1 else 0.130))
        fa = V((sh_w + 0.125) * side, -0.185, chest_z + (0.015 if side == 1 else -0.045))
        wr = V((sh_w + 0.075) * side, -0.265, chest_z + (0.105 if side == 1 else 0.030))
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_in, sh, bi, el, fa, wr],
                [
                    (arm_r * 1.16, arm_r * 1.08),
                    (arm_r * 1.22, arm_r * 1.12),
                    (arm_r * 1.04, arm_r * 0.96),
                    (arm_r * 0.78, arm_r * 0.74),
                    (arm_r * 0.92, arm_r * 0.86),
                    (arm_r * 0.66, arm_r * 0.62),
                ],
                segs=9,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(bi + V(0.0, -0.022, 0.012), arm_r * 0.82, arm_r * 0.76, arm_r * 0.74, "main", segs=7, rings=4)
            fwd = (wr - fa).normalized()
            knuckle_fist(body, wr + fwd * 0.032, fwd, V(-side, 0, 0), arm_r * 0.96, "main", "main")

            # Cleanly contoured crimson-red power stripes flush along outer bicep & outer forearm
            out_arm = V(side, -0.25, 0.0).normalized()
            for s_off in (-0.018, 0.018):
                perp = V(0.0, -0.008, s_off)
                b_pts = [
                    sh.lerp(bi, 0.35) + out_arm * (arm_r * 0.92) + perp,
                    bi + out_arm * (arm_r * 0.94) + perp,
                    bi.lerp(el, 0.72) + out_arm * (arm_r * 0.80) + perp,
                ]
                catmull_tube(
                    body,
                    b_pts,
                    [(0.010, 0.010), (0.014, 0.013), (0.009, 0.009)],
                    segs=5,
                    samples=2,
                    pal_fn="stripe",
                    cap_start="stripe",
                    cap_end="stripe",
                )
                f_pts = [
                    el.lerp(fa, 0.25) + out_arm * (arm_r * 0.78) + perp * 0.85,
                    fa + out_arm * (arm_r * 0.84) + perp * 0.85,
                    fa.lerp(wr, 0.72) + out_arm * (arm_r * 0.70) + perp * 0.75,
                ]
                catmull_tube(
                    body,
                    f_pts,
                    [(0.010, 0.010), (0.014, 0.013), (0.009, 0.009)],
                    segs=5,
                    samples=2,
                    pal_fn="stripe",
                    cap_start="stripe",
                    cap_end="stripe",
                )

    # Thick muscular legs with crimson-red outer-thigh power stripes & grounded 2-toed fighter feet
    leg_x, thigh_r, calf_r, ank_r = 0.162, 0.112, 0.082, 0.058
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hip_p = V(leg_x * 0.84 * side, 0.010, hip_z + 0.020)
        body.sphere(hip_p, thigh_r * 1.02, thigh_r * 0.98, thigh_r * 0.94, "main", segs=9, rings=5)
        body.tag = tag
        thigh_p = V(leg_x * 1.02 * side, -0.020, hip_z * 0.72)
        knee_p = V(leg_x * 1.05 * side, -0.055, hip_z * 0.48)
        calf_p = V(leg_x * 1.03 * side, 0.008, hip_z * 0.30)
        ank_p = V(leg_x * 1.01 * side, -0.015, 0.044)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hip_p, thigh_p, knee_p, calf_p, ank_p],
                [
                    (thigh_r * 0.96, thigh_r * 0.92),
                    (thigh_r, thigh_r * 0.96),
                    (calf_r * 0.96, calf_r * 0.92),
                    (calf_r * 1.06, calf_r * 1.02),
                    (ank_r, ank_r * 0.94),
                ],
                segs=9,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            # Signature crimson-red vertical power stripes along outer thighs
            out_leg = V(side, -0.15, 0.0).normalized()
            for y_off in (-0.020, 0.020):
                t_pts = [
                    hip_p.lerp(thigh_p, 0.32) + out_leg * (thigh_r * 0.88) + V(0.0, y_off, 0.0),
                    thigh_p + out_leg * (thigh_r * 0.90) + V(0.0, y_off, 0.0),
                    thigh_p.lerp(knee_p, 0.72) + out_leg * (calf_r * 0.96) + V(0.0, y_off * 0.85, 0.0),
                ]
                catmull_tube(
                    body,
                    t_pts,
                    [(0.011, 0.011), (0.015, 0.014), (0.010, 0.010)],
                    segs=5,
                    samples=2,
                    pal_fn="stripe",
                    cap_start="stripe",
                    cap_end="stripe",
                )

            # Crisp 2-toed fighter foot matching machampjoe & machopjoe
            cx_f, cy_f = leg_x * 1.01 * side, -0.036
            rx_f, ry_f, h_f = 0.064, 0.098, 0.058
            r0 = core.ellipse_ring(cx_f, cy_f, 0.0, rx_f * 0.90, ry_f * 0.92, 8)
            r1 = core.ellipse_ring(cx_f, cy_f - ry_f * 0.04, h_f * 0.42, rx_f * 1.02, ry_f * 1.02, 8)
            r2 = core.ellipse_ring(cx_f, cy_f + ry_f * 0.04, h_f, rx_f * 0.64, ry_f * 0.62, 8)
            body.loft([r0, r1, r2], "main", cap_start="main", cap_end="main")
            for frac in (-0.36, 0.36):
                dx = frac * (rx_f * 1.42)
                toe_y = cy_f - ry_f * 0.86
                body.sphere((cx_f + dx, toe_y, h_f * 0.34), rx_f * 0.38, ry_f * 0.32, h_f * 0.36, "main", segs=6, rings=4)
                with mat_slot(body, "gloss"):
                    body.cone(
                        V(cx_f + dx, toe_y - ry_f * 0.18, h_f * 0.30),
                        V(cx_f + dx + frac * 0.022, toe_y - ry_f * 0.56, 0.006),
                        0.015,
                        "horn",
                        segs=5,
                        r_tip=0.003,
                    )

    bones = bone_set(
        hip_z,
        top_z,
        head_c,
        head_c[2] + head_r[2] + 0.12,
        (0.0, 0.14, hip_z),
        (0.0, 0.20, hip_z),
        ((sh_w * 0.88, -0.02, chest_z + 0.01), (sh_w + 0.075, -0.265, chest_z + 0.105)),
        ((-sh_w * 0.88, -0.02, chest_z + 0.01), (-sh_w - 0.075, -0.265, chest_z + 0.030)),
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
        sculpt_segs=14 if stage == 2 else 12,
        sculpt_rings=8,
    )

    if stage == 2:
        # ------------------------------------------------------------------
        # MACHAMPJOE (#068) — Colossal Chiseled Heavyweight 4-Armed Champion
        # ------------------------------------------------------------------
        def _chiseled_fist(c, fwd, side_v, rad, pal_f="main"):
            c = Vector(c)
            f = Vector(fwd).normalized()
            s = Vector(side_v).normalized()
            up = f.cross(s).normalized()
            body.sphere(c, rad * 1.02, rad * 0.96, rad * 0.92, pal_f, segs=10, rings=5)
            # 4 chiseled knuckle ridges across front face + thumb tucked cleanly across top/side
            for idx_k in range(4):
                fr = (idx_k - 1.5) / 1.5
                kp = c + f * (rad * 0.66) + s * (fr * rad * 0.58) + up * (rad * 0.12)
                body.sphere(kp, rad * 0.34, rad * 0.34, rad * 0.32, pal_f, segs=6, rings=4)
            tp = c + s * (rad * 0.80) - f * (rad * 0.06) + up * (rad * 0.30)
            body.sphere(tp, rad * 0.36, rad * 0.40, rad * 0.32, pal_f, segs=6, rings=4)

        def _machamp_foot(cx, cy, pal_f="main", pal_cl="horn"):
            rx, ry, h = 0.078, 0.116, 0.066
            r0 = core.ellipse_ring(cx, cy, 0.0, rx * 0.92, ry * 0.94, 10)
            r1 = core.ellipse_ring(cx, cy - ry * 0.04, h * 0.44, rx * 1.04, ry * 1.04, 10)
            r2 = core.ellipse_ring(cx, cy + ry * 0.04, h, rx * 0.68, ry * 0.66, 10)
            body.loft([r0, r1, r2], pal_f, closed=True, cap_start=pal_f, cap_end=pal_f)
            for frac in (-0.38, 0.38):
                dx = frac * (rx * 1.44)
                toe_y = cy - ry * 0.88
                body.sphere((cx + dx, toe_y, h * 0.36), rx * 0.40, ry * 0.34, h * 0.38, pal_f, segs=7, rings=4)
                with mat_slot(body, "gloss"):
                    base = V(cx + dx, toe_y - ry * 0.18, h * 0.32)
                    tip = V(cx + dx + frac * 0.026, toe_y - ry * 0.58, 0.006)
                    body.cone(base, tip, 0.019, pal_cl, segs=6, r_tip=0.003)

        body.tag = "body"
        hip_z, top_z = 0.39, 0.87
        sh_w, wa_w = 0.395, 0.195
        mid_z, chest_z = 0.63, 0.75
        with mat_slot(body, "matte"):
            # Colossal V-tapered heavyweight bodybuilder torso (14-seg crisp faceted rings)
            body.limb(
                [
                    ((0.0, 0.012, hip_z), wa_w * 1.06, wa_w * 0.92),
                    ((0.0, 0.004, hip_z + 0.095), wa_w * 1.00, wa_w * 0.88),
                    ((0.0, -0.014, mid_z), (wa_w + sh_w) * 0.56, wa_w * 1.04),
                    ((0.0, -0.028, chest_z - 0.01), sh_w * 1.06, sh_w * 0.74),
                    ((0.0, -0.032, top_z), sh_w * 0.82, sh_w * 0.58),
                ],
                "main",
                segs=14,
                cap_start="trunks",
                cap_end="main",
                smooth_path=True,
            )
            # Massive chiseled pectoral slabs, flaring lats, heroic trapezius mountains & 6-pack abs
            for side in (1, -1):
                body.sphere((sh_w * 0.38 * side, -sh_w * 0.44, chest_z - 0.008), 0.148, 0.078, 0.096, "main", segs=10, rings=5)
                body.sphere((sh_w * 0.64 * side, -0.048, mid_z + 0.048), 0.105, 0.062, 0.082, "main", segs=8, rings=4)
                # Broad sloping trapezius rising solidly into skull/neck
                body.sphere((sh_w * 0.36 * side, -0.005, top_z - 0.005), 0.132, 0.108, 0.094, "main", segs=9, rings=5)
                for az in (hip_z + 0.140, hip_z + 0.200, hip_z + 0.260):
                    body.sphere((0.050 * side, -wa_w * 0.84, az), 0.046, 0.028, 0.028, "main", segs=7, rings=4)
            neck_bridge(body, (0.0, -0.040, top_z - 0.032), sh_w * 0.56, sh_w * 0.44, head_c, (0.86, 0.86, 0.86), "main", segs=12, head_r=head_r)

            # Dark fighter briefs + crisp jet-black & gleaming beveled gold P-buckle championship belt
            body.sphere((0.0, 0.01, hip_z + 0.006), wa_w * 1.14, wa_w * 0.96, 0.100, "trunks", segs=14, rings=6)
            belt_z = hip_z + 0.082
            body.rounded_belt_or_collar((0.0, 0.0, belt_z), wa_w * 1.20, wa_w * 1.02, 0.112, "belt", "belt", segs=14)
            with mat_slot(body, "metal"):
                # Gleaming gold upper/lower championship belt rim bands
                body.rounded_belt_or_collar((0.0, 0.0, belt_z + 0.042), wa_w * 1.21, wa_w * 1.03, 0.022, "buckle", "buckle", segs=14)
                body.rounded_belt_or_collar((0.0, 0.0, belt_z - 0.042), wa_w * 1.21, wa_w * 1.03, 0.022, "buckle", "buckle", segs=14)
                by = -wa_w * 1.02
                # Beveled octagonal gold championship buckle plate
                oct_pts = []
                for k_o in range(8):
                    ang_o = math.pi / 8.0 + 2.0 * math.pi * k_o / 8.0
                    oct_pts.append(V(0.082 * math.cos(ang_o), by + 0.006, belt_z + 0.072 * math.sin(ang_o)))
                body.bevel_plate(oct_pts, V(0.0, -0.028, 0.0), "buckle", "buckle", "buckle", bevel=0.28)
                # Side gold belt rivets
                for sx in (-0.135, 0.135):
                    body.sphere((sx, -wa_w * 0.86, belt_z), 0.022, 0.018, 0.022, "buckle", segs=7, rings=4)
            # Crisp crimson-red championship P emblem seated proud on front of beveled gold buckle
            p_y = by - 0.026
            catmull_tube(
                body,
                [V(-0.018, p_y, belt_z - 0.036), V(-0.018, p_y, belt_z + 0.036)],
                [(0.010, 0.008), (0.010, 0.008)],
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
                    V(-0.018, p_y, belt_z + 0.034),
                    V(0.014, p_y, belt_z + 0.032),
                    V(0.024, p_y, belt_z + 0.016),
                    V(0.014, p_y, belt_z - 0.002),
                    V(-0.018, p_y, belt_z - 0.002),
                ],
                [(0.009, 0.008)] * 5,
                segs=6,
                samples=1,
                pal_fn="stripe",
                cap_start="stripe",
                cap_end="stripe",
                up_hint=V(0, -1, 0),
            )

        # --- 3 Bold Swept Cream-Tan Cranial Crest Ridges Deeply Seated Atop Skull ---
        body.tag = "head"
        with mat_slot(body, "matte"):
            hx, hy, hz = head_c
            rx, ry, rz = head_r
            for cx_f, h_sc, tilt_x in ((-0.062, 0.85, -0.22), (0.0, 1.06, 0.0), (0.062, 0.85, 0.22)):
                crest_rings = []
                for frac, ang_deg, h_add, w_sc in (
                    (0.00, 46.0, -0.006, 0.50),
                    (0.22, 64.0, 0.044 * h_sc, 0.95),
                    (0.50, 96.0, 0.062 * h_sc, 1.05),
                    (0.78, 130.0, 0.046 * h_sc, 0.88),
                    (1.00, 158.0, 0.006, 0.48),
                ):
                    a_r = math.radians(ang_deg)
                    # Deeply rooted inner base vs chiseled outer fin ridge
                    cx_p = hx + cx_f + tilt_x * 0.036 * frac
                    y_in = hy - math.cos(a_r) * (ry * 0.72)
                    z_in = hz + math.sin(a_r) * (rz * 0.72)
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

        # --- 4 Heavily Muscled Flexing Heavyweight Fighter Arms (Solidly Anchored, Zero Noodles) ---
        arm_r = 0.112
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            # Lower pair: coiled heavyweight battle guard anchored into lower lateral chest/rib sockets
            body.tag = "body"
            body.sphere((sh_w * 0.84 * side, -0.025, chest_z - 0.055), 0.120, 0.112, 0.108, "main", segs=10, rings=5)
            body.tag = tag
            sh_in = V(sh_w * 0.62 * side, -0.020, chest_z - 0.050)
            sh = V(sh_w * 1.00 * side, -0.032, chest_z - 0.060)
            body.sphere(sh, arm_r * 1.18, arm_r * 1.12, arm_r * 1.10, "main", segs=10, rings=5)
            bi = V((sh_w + 0.095) * side, -0.055, chest_z - 0.135)
            el = V((sh_w + 0.155) * side, -0.085, chest_z - 0.215)
            fa = V((sh_w + 0.135) * side, -0.215, chest_z - 0.125)
            wr = V((sh_w + 0.075) * side, -0.325, chest_z - 0.030)
            with mat_slot(body, "matte"):
                catmull_tube(
                    body,
                    [sh_in, sh, bi, el, fa, wr],
                    [
                        (arm_r * 1.14, arm_r * 1.08),
                        (arm_r * 1.22, arm_r * 1.14),
                        (arm_r * 1.10, arm_r * 1.04),
                        (arm_r * 0.88, arm_r * 0.84),
                        (arm_r * 1.04, arm_r * 0.98),
                        (arm_r * 0.78, arm_r * 0.74),
                    ],
                    segs=10,
                    samples=2,
                    pal_fn="main",
                    cap_start="main",
                    cap_end="main",
                )
                body.sphere(bi + V(0.0, -0.030, 0.022), arm_r * 0.90, arm_r * 0.84, arm_r * 0.82, "main", segs=8, rings=4)
                fwd = (wr - fa).normalized()
                _chiseled_fist(wr + fwd * 0.038, fwd, V(-side, 0, 0), arm_r * 0.96)

            # Upper pair: colossal double-bicep victory flex anchored in high trapezius/deltoid sockets
            body.tag = "body"
            body.sphere((sh_w * 0.78 * side, 0.025, top_z - 0.005), 0.132, 0.122, 0.116, "main", segs=10, rings=5)
            body.tag = tag
            sh2_in = V(sh_w * 0.48 * side, 0.015, top_z - 0.015)
            sh2 = V(sh_w * 0.90 * side, 0.032, top_z + 0.018)
            body.sphere(sh2, arm_r * 1.28, arm_r * 1.20, arm_r * 1.16, "main", segs=10, rings=5)
            bi2 = V((sh_w + 0.115) * side, 0.028, top_z + 0.065)
            el2 = V((sh_w + 0.215) * side, 0.012, top_z + 0.105)
            fa2 = V((sh_w + 0.220) * side, -0.048, top_z + 0.235)
            wr2 = V((sh_w + 0.165) * side, -0.108, top_z + 0.355)
            with mat_slot(body, "matte"):
                catmull_tube(
                    body,
                    [sh2_in, sh2, bi2, el2, fa2, wr2],
                    [
                        (arm_r * 1.18, arm_r * 1.12),
                        (arm_r * 1.28, arm_r * 1.18),
                        (arm_r * 1.16, arm_r * 1.08),
                        (arm_r * 0.90, arm_r * 0.86),
                        (arm_r * 1.06, arm_r * 1.00),
                        (arm_r * 0.78, arm_r * 0.74),
                    ],
                    segs=10,
                    samples=2,
                    pal_fn="main",
                    cap_start="main",
                    cap_end="main",
                )
                # Bold flexed bicep integrated seamlessly into upper arm
                body.sphere(bi2 + V(0.0, -0.016, 0.026), arm_r * 0.90, arm_r * 0.84, arm_r * 0.84, "main", segs=8, rings=4)
                fwd2 = (wr2 - fa2).normalized()
                _chiseled_fist(wr2 + fwd2 * 0.038, fwd2, V(-side, 0, 0), arm_r * 0.96)

        # --- Powerful Muscular 2-Toed Fighter Legs ---
        leg_x, thigh_r, calf_r, ank_r = 0.192, 0.132, 0.098, 0.068
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = "body"
            body.sphere((leg_x * 0.86 * side, 0.01, hip_z + 0.02), thigh_r * 1.04, thigh_r * 1.00, thigh_r * 0.96, "main", segs=9, rings=5)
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
                    segs=10,
                    samples=2,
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
            ((sh_w * 0.90, -0.02, chest_z + 0.02), (sh_w + 0.10, -0.26, chest_z + 0.10)),
            ((-sh_w * 0.90, -0.02, chest_z + 0.02), (-sh_w - 0.10, -0.26, chest_z + 0.02)),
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
def build_growlithe_line(spec: dict):
    is_arc = spec["id"] == "arcaninejoe"
    if is_arc:
        head_c = (0.0, -0.44, 0.93)
        head_r = (0.205, 0.190, 0.185)
        chest_p = V(0.0, -0.26, 0.61)
        mid_p = V(0.0, 0.05, 0.56)
        hip_p = V(0.0, 0.35, 0.54)
        chest_rx, chest_rz = 0.295, 0.265
        mid_rx, mid_rz = 0.215, 0.198
        hip_rx, hip_rz = 0.245, 0.218
        leg_x, front_y, back_y, leg_r = 0.212, -0.25, 0.34, 0.086
    else:
        head_c = (0.0, -0.27, 0.57)
        head_r = (0.188, 0.175, 0.172)
        chest_p = V(0.0, -0.17, 0.37)
        mid_p = V(0.0, 0.03, 0.34)
        hip_p = V(0.0, 0.23, 0.35)
        chest_rx, chest_rz = 0.250, 0.220
        mid_rx, mid_rz = 0.205, 0.186
        hip_rx, hip_rz = 0.226, 0.198
        leg_x, front_y, back_y, leg_r = 0.170, -0.17, 0.22, 0.070

    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"stripe_blk": "#1b1c24", "ear_in": "#3b2318", "nose": "#1b1d24"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.74) if not is_arc else (0.78, 0.72),
        sculpt_segs=14,
        sculpt_rings=8,
    )

    def _fur_lobe(base, mid, tip, w_base, w_mid, thick=None, pal_k="cream", segs=8):
        """Plump sculpted cloud-fur billow with soft swelling belly and rounded tip (never a stiff spike)."""
        b, m, t = V(*base), V(*mid), V(*tip)
        th = thick if thick is not None else w_mid * 0.70
        pts = [b, b.lerp(m, 0.55), m, m.lerp(t, 0.55), t]
        radii = [
            (w_base * 0.42, th * 0.42),
            (w_mid * 0.52, th * 0.52),
            (w_mid * 0.58, th * 0.56),
            (w_mid * 0.38, th * 0.38),
            (w_mid * 0.10, th * 0.10),
        ]
        catmull_tube(
            body,
            pts,
            radii,
            segs=segs,
            samples=1,
            pal_fn=pal_k,
            cap_start=pal_k,
            cap_end=pal_k,
        )

    def _flush_stripe(pts, norms, half_widths, out_d=0.008, in_d=0.010, pal_k="stripe_blk"):
        """Crisp surface-hugging tapered tiger-stripe ribbon lofted along exact surface normals."""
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
                p + side_ax * hw + nm_n * (od * 0.35),
                p - nm_n * in_d,
                p - side_ax * hw + nm_n * (od * 0.35),
            ])
        body.loft(rings, pal_k, closed=True, cap_start=pal_k, cap_end=pal_k)

    def _canine_paw(cx, cy, w, l, h, n_claws=2, pal_p="main", pal_cl="horn"):
        rx, ry = w * 0.5, l * 0.5
        r0 = core.ellipse_ring(cx, cy, 0.002, rx * 0.88, ry * 0.90, 8)
        r1 = core.ellipse_ring(cx, cy - ry * 0.04, h * 0.44, rx * 1.04, ry * 1.04, 8)
        r2 = core.ellipse_ring(cx, cy + ry * 0.04, h, rx * 0.66, ry * 0.64, 8)
        body.loft([r0, r1, r2], pal_p, closed=True, cap_start=pal_p, cap_end=pal_p)
        fracs = (-0.34, 0.34) if n_claws == 2 else (-0.42, 0.0, 0.42)
        for frac in fracs:
            dx = frac * (w * 0.52)
            toe_y = cy - ry * 0.82 + abs(frac) * ry * 0.14
            body.sphere((cx + dx, toe_y, h * 0.38), rx * 0.34, ry * 0.32, h * 0.40, pal_p, segs=6, rings=4)
            with mat_slot(body, "gloss"):
                base = V(cx + dx, toe_y - ry * 0.18, h * 0.32)
                tip = V(cx + dx + frac * 0.015, toe_y - ry * 0.56, 0.006)
                body.cone(base, tip, 0.015 if is_arc else 0.014, pal_cl, segs=5, r_tip=0.003)

    # 1) Sculpted athletic canine/leonine torso (16 segs) + arched muscular neck
    body.tag = "body"
    torso_ctrl = [
        (chest_p + V(0.0, -0.085 if is_arc else -0.055, 0.015), chest_rx * 0.72, chest_rz * 0.72),
        (chest_p, chest_rx, chest_rz),
        (chest_p.lerp(mid_p, 0.50), (chest_rx + mid_rx) * 0.51, (chest_rz + mid_rz) * 0.51),
        (mid_p, mid_rx, mid_rz),
        (mid_p.lerp(hip_p, 0.50), (mid_rx + hip_rx) * 0.50, (mid_rz + hip_rz) * 0.50),
        (hip_p, hip_rx, hip_rz),
        (hip_p + V(0.0, 0.085 if is_arc else 0.065, -0.015), hip_rx * 0.62, hip_rz * 0.62),
    ]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [p for p, _, _ in torso_ctrl],
            [(rx, rz) for _, rx, rz in torso_ctrl],
            segs=16,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Sculpted chest keel & rump fullness so silhouette feels plush and organic
        body.sphere(chest_p + V(0.0, -0.03, -0.01), chest_rx * 0.90, chest_rx * 0.72, chest_rz * 0.90, "main", segs=12, rings=6)
        body.sphere(hip_p + V(0.0, 0.02, 0.01), hip_rx * 0.92, hip_rx * 0.78, hip_rz * 0.92, "main", segs=12, rings=6)

        neck_base = chest_p + V(0.0, -0.03, chest_rz * 0.48)
        neck_mid = neck_base.lerp(V(*head_c), 0.52) + V(0.0, -0.015, 0.0)
        catmull_tube(
            body,
            [neck_base, neck_mid, V(*head_c) + V(0.0, 0.02, -head_r[2] * 0.36)],
            [
                (chest_rx * 0.66, chest_rx * 0.62),
                (head_r[0] * 0.76, head_r[1] * 0.72),
                (head_r[0] * 0.68, head_r[1] * 0.64),
            ],
            segs=12,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

        # Crisp symmetric jet-black tiger stripes wrapping smoothly across back & flanks
        def _torso_slice(y_q):
            for k in range(len(torso_ctrl) - 1):
                p0, rx0, rz0 = torso_ctrl[k]
                p1, rx1, rz1 = torso_ctrl[k + 1]
                if p0.y <= y_q <= p1.y:
                    t = (y_q - p0.y) / max(1e-5, p1.y - p0.y)
                    return p0.z + (p1.z - p0.z) * t, rx0 + (rx1 - rx0) * t, rz0 + (rz1 - rz0) * t
            return mid_p.z, mid_rx, mid_rz

        stripe_ys = (
            [mid_p.y - 0.14, mid_p.y - 0.01, hip_p.y - 0.11, hip_p.y + 0.02]
            if is_arc
            else [mid_p.y - 0.07, mid_p.y + 0.04, hip_p.y - 0.04]
        )
        stripe_w = 0.026 if is_arc else 0.020
        for idx_s, y_pos in enumerate(stripe_ys):
            cz_s, rx_s, rz_s = _torso_slice(y_pos)
            # Clear hip sphere bulge cleanly on rear stripes
            rad_mul = 1.015 if idx_s < len(stripe_ys) - 1 else 1.035
            phis = [1.52, 1.22, 0.86, 0.46, 0.06, -0.22 if idx_s < 2 else -0.30]
            hws = [stripe_w * 0.35, stripe_w * 0.95, stripe_w * 1.15, stripe_w * 1.05, stripe_w * 0.80, stripe_w * 0.25]
            for side in (1, -1):
                s_pts = []
                s_nrm = []
                for ph in phis:
                    px = rx_s * rad_mul * math.cos(ph) * side
                    py = y_pos + 0.028 * (1.0 - ph / 1.54)
                    pz = cz_s + rz_s * rad_mul * math.sin(ph)
                    s_pts.append(V(px, py, pz))
                    s_nrm.append(V(math.cos(ph) * side / rx_s, 0.0, math.sin(ph) / rz_s))
                _flush_stripe(s_pts, s_nrm, hws, out_d=[0.006, 0.012, 0.013, 0.012, 0.009, 0.003], in_d=0.012)

        # 2) Lush cream chest ruff / Arcanine monumental multi-tiered lion's mane
        bib_c = chest_p + V(0.0, -chest_rx * 0.48, 0.02)
        if is_arc:
            # Tier 1 (broad chest & collar cushion)
            body.sphere(bib_c + V(0.0, -0.025, 0.02), 0.240, 0.168, 0.192, "cream", segs=14, rings=6)
            body.sphere(bib_c + V(0.0, -0.020, -0.095), 0.172, 0.135, 0.140, "cream", segs=12, rings=5)
            body.sphere(neck_mid + V(0.0, 0.03, 0.02), 0.215, 0.185, 0.162, "cream", segs=12, rings=6)
            # Tier 2 & 3: smooth sweeping lion-mane plumes cascading cleanly into central V-point
            _fur_lobe(bib_c + V(0.0, -0.06, -0.02), bib_c + V(0.0, -0.10, -0.16), bib_c + V(0.0, -0.01, -0.27), 0.185, 0.205)
            for side in (1, -1):
                body.sphere(bib_c + V(0.162 * side, 0.06, 0.05), 0.155, 0.145, 0.145, "cream", segs=10, rings=5)
                body.sphere(neck_mid + V(0.162 * side, 0.05, 0.02), 0.145, 0.140, 0.132, "cream", segs=10, rings=5)
                # Side chest cascade billows hugging smoothly inward
                _fur_lobe(bib_c + V(0.10 * side, -0.05, 0.03), bib_c + V(0.15 * side, -0.02, -0.11), bib_c + V(0.10 * side, 0.10, -0.22), 0.155, 0.172)
                _fur_lobe(bib_c + V(0.16 * side, 0.04, 0.05), bib_c + V(0.27 * side, 0.15, -0.03), bib_c + V(0.25 * side, 0.30, -0.12), 0.165, 0.185)
                # Shoulder & withers cape billows streaming back over orange fur
                _fur_lobe(neck_mid + V(0.15 * side, 0.03, 0.04), neck_mid + V(0.27 * side, 0.18, 0.02), neck_mid + V(0.28 * side, 0.38, -0.05), 0.16, 0.18)
                _fur_lobe(neck_mid + V(0.10 * side, 0.06, 0.09), neck_mid + V(0.19 * side, 0.24, 0.09), neck_mid + V(0.20 * side, 0.44, 0.02), 0.14, 0.16)
            # Central dorsal cape billow streaming down upper back
            _fur_lobe(neck_mid + V(0.0, 0.08, 0.08), neck_mid + V(0.0, 0.26, 0.06), neck_mid + V(0.0, 0.44, -0.02), 0.17, 0.19)
        else:
            # Growlithe lush ruffled cream puppy chest mane (soft overlapping cloud puffs, zero spikes!)
            body.sphere(bib_c + V(0.0, -0.025, 0.02), 0.195, 0.138, 0.148, "cream", segs=14, rings=6)
            body.sphere(bib_c + V(0.0, -0.015, -0.068), 0.142, 0.114, 0.114, "cream", segs=12, rings=5)
            _fur_lobe(bib_c + V(0.0, -0.05, -0.02), bib_c + V(0.0, -0.065, -0.105), bib_c + V(0.0, 0.02, -0.155), 0.165, 0.175)
            for side in (1, -1):
                body.sphere(bib_c + V(0.130 * side, 0.045, 0.03), 0.116, 0.112, 0.110, "cream", segs=10, rings=5)
                body.sphere(neck_mid + V(0.102 * side, 0.035, 0.00), 0.094, 0.092, 0.090, "cream", segs=9, rings=4)
                _fur_lobe(bib_c + V(0.08 * side, -0.04, 0.00), bib_c + V(0.14 * side, 0.00, -0.08), bib_c + V(0.12 * side, 0.09, -0.13), 0.132, 0.144)
                _fur_lobe(bib_c + V(0.12 * side, 0.03, 0.04), bib_c + V(0.20 * side, 0.12, -0.01), bib_c + V(0.19 * side, 0.21, -0.08), 0.112, 0.122)

    # 3) Head: deeply-seated alert black-lined ears + voluminous sculpted cream head tuft / lion mane
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Seat ear base deeply inside skull (<= 0.35 * head_r) so base_out == 0
            ear_b = V(hx + head_r[0] * 0.32 * side, hy + head_r[1] * 0.04, hz + head_r[2] * 0.28)
            ear_m = ear_b + (V(0.115 * side, 0.025, 0.125) if is_arc else V(0.096 * side, 0.020, 0.102))
            ear_t = ear_b + (V(0.190 * side, 0.060, 0.220) if is_arc else V(0.152 * side, 0.040, 0.158))
            curved_blade(
                body,
                ear_b,
                ear_m,
                ear_t,
                0.086 if is_arc else 0.082,
                0.096 if is_arc else 0.090,
                0.036,
                "main",
                "main",
                up_hint=V(0, -1, 0),
            )
            curved_blade(
                body,
                ear_b + V(0.010 * side, -0.012, 0.006),
                ear_m + V(0.006 * side, -0.014, 0.004),
                ear_t * 0.88 + ear_b * 0.12 + V(0.0, -0.010, 0.0),
                0.056 if is_arc else 0.052,
                0.062 if is_arc else 0.058,
                0.016,
                "ear_in",
                "ear_in",
                up_hint=V(0, -1, 0),
            )

        # Deeply-seated head core anchor for crown tuft & lion mane (all bases <= 0.35 * head_r!)
        crown_anchor = V(hx, hy + head_r[1] * 0.06, hz + head_r[2] * 0.32)
        if is_arc:
            # Grand radial lion's mane framing head, cheeks, and crown cleanly behind face & ears
            body.sphere(V(hx, hy + 0.05, hz + head_r[2] * 0.65), 0.175, 0.155, 0.120, "cream", segs=10, rings=5)
            # Sweeping upper crown pompadour & flanking temple billows
            _fur_lobe(crown_anchor, V(hx, hy + 0.02, hz + 0.25), V(hx, hy + 0.19, hz + 0.34), 0.165, 0.185)
            _fur_lobe(crown_anchor + V(0.0, 0.04, 0.02), V(hx, hy + 0.14, hz + 0.22), V(hx, hy + 0.32, hz + 0.21), 0.155, 0.175)
            for dx, dy, dz, flen, fw in (
                (0.38, 0.56, 0.72, 0.34, 0.145),
                (-0.38, 0.56, 0.72, 0.34, 0.145),
                (0.72, 0.52, 0.42, 0.32, 0.135),
                (-0.72, 0.52, 0.42, 0.32, 0.135),
                (0.86, 0.48, 0.06, 0.30, 0.132),
                (-0.86, 0.48, 0.06, 0.30, 0.132),
                (0.78, 0.42, -0.32, 0.28, 0.128),
                (-0.78, 0.42, -0.32, 0.28, 0.128),
            ):
                d_v = V(dx, dy, dz).normalized()
                bp = V(hx + dx * head_r[0] * 0.30, hy + head_r[1] * 0.10, hz + dz * head_r[2] * 0.28)
                mp = bp + d_v * (flen * 0.52) + V(0.0, 0.02, 0.03)
                tp = bp + d_v * flen + V(0.0, 0.06, -0.02)
                _fur_lobe(bp, mp, tp, fw, fw * 1.12)
        else:
            # Growlithe iconic fluffy cream cloud-pompadour + plush cheek ruffs (deeply seated!)
            body.sphere(V(hx, hy + 0.03, hz + head_r[2] * 0.72), 0.128, 0.128, 0.088, "cream", segs=10, rings=5)
            _fur_lobe(
                crown_anchor,
                V(hx, hy + 0.02, hz + 0.22),
                V(hx, hy + 0.16, hz + 0.28),
                0.150, 0.168,
            )
            _fur_lobe(
                crown_anchor + V(0.0, 0.03, 0.0),
                V(hx, hy + 0.11, hz + 0.20),
                V(hx, hy + 0.24, hz + 0.19),
                0.135, 0.148,
            )
            for side in (1, -1):
                _fur_lobe(
                    crown_anchor + V(0.032 * side, 0.01, -0.01),
                    V(hx + 0.105 * side, hy + 0.06, hz + 0.19),
                    V(hx + 0.145 * side, hy + 0.17, hz + 0.19),
                    0.112, 0.124,
                )
                # Plush cheek tufts seated deep inside lower cheeks
                _fur_lobe(
                    V(hx + head_r[0] * 0.30 * side, hy + 0.02, hz - head_r[2] * 0.18),
                    V(hx + head_r[0] * 0.82 * side, hy + 0.05, hz - head_r[2] * 0.20),
                    V(hx + head_r[0] * 0.96 * side, hy + 0.11, hz - head_r[2] * 0.10),
                    0.075, 0.086,
                )

    # 4) Athletic bent forelegs & hindlegs with sculpted muscle, flush stripes & clawed paws
    leg_stripe_w = 0.018 if is_arc else 0.015
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((leg_x * 0.78 * side, front_y + 0.01, chest_p.z + 0.01), leg_r * 1.48, leg_r * 1.66, leg_r * 1.56, "main", segs=9, rings=5)
        body.tag = tag
        body.sphere((leg_x * 0.88 * side, front_y, chest_p.z + 0.015), leg_r * 1.24, leg_r * 1.32, leg_r * 1.26, "main", segs=9, rings=5)
        sh = V(leg_x * 0.86 * side, front_y, chest_p.z + 0.035)
        el = V(leg_x * 1.02 * side, front_y + 0.042, chest_p.z * 0.56)
        wr = V(leg_x * side, front_y - 0.012, 0.044)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh, sh.lerp(el, 0.52), el, wr],
                [(leg_r * 1.18, leg_r * 1.12), (leg_r * 1.04, leg_r * 1.00), (leg_r * 0.94, leg_r * 0.88), (leg_r * 0.82, leg_r * 0.78)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            # Crisp flush stripes wrapping foreleg bend (tapered ends tuck smoothly inside sides)
            for u_l, z_drop in ((0.44, 0.016), (0.72, 0.012)):
                p_l = sh.lerp(el, u_l)
                r_l = leg_r * (1.16 - 0.12 * u_l)
                _flush_stripe(
                    [p_l + V(-r_l * 0.72 * side, -r_l * 0.56, z_drop), p_l + V(0.0, -r_l * 1.04, -z_drop * 0.4), p_l + V(r_l * 0.72 * side, -r_l * 0.56, z_drop)],
                    [V(-0.65 * side, -0.75, 0.0), V(0.0, -1.0, 0.0), V(0.65 * side, -0.75, 0.0)],
                    [leg_stripe_w * 0.45, leg_stripe_w * 1.05, leg_stripe_w * 0.45],
                    out_d=[0.004, 0.016, 0.004],
                    in_d=0.012,
                )
            _canine_paw(leg_x * side, front_y - 0.028, leg_r * 2.30, leg_r * 2.90, 0.048 if is_arc else 0.044, n_claws=3 if is_arc else 2)
            if is_arc:
                cuff_p = wr + V(0.0, 0.018, 0.052)
                body.sphere(cuff_p, 0.090, 0.094, 0.072, "cream", segs=10, rings=5)
                _fur_lobe(cuff_p + V(0.0, 0.02, 0.0), cuff_p + V(0.02 * side, 0.13, 0.08), cuff_p + V(0.03 * side, 0.24, 0.15), 0.105, 0.118)
                _fur_lobe(cuff_p + V(0.020 * side, 0.02, 0.02), cuff_p + V(0.050 * side, 0.12, 0.10), cuff_p + V(0.060 * side, 0.19, 0.17), 0.084, 0.094)
                _fur_lobe(cuff_p + V(-0.018 * side, 0.02, 0.02), cuff_p + V(-0.032 * side, 0.11, 0.10), cuff_p + V(-0.038 * side, 0.17, 0.17), 0.080, 0.090)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((leg_x * 0.76 * side, back_y - 0.01, hip_p.z + 0.01), leg_r * 1.56, leg_r * 1.80, leg_r * 1.66, "main", segs=9, rings=5)
        body.tag = tag
        body.sphere((leg_x * 0.86 * side, back_y, hip_p.z + 0.015), leg_r * 1.32, leg_r * 1.42, leg_r * 1.34, "main", segs=9, rings=5)
        hp = V(leg_x * 0.84 * side, back_y, hip_p.z + 0.035)
        kn = V(leg_x * 1.04 * side, back_y - 0.052, hip_p.z * 0.62)
        hk = V(leg_x * side, back_y + 0.058, hip_p.z * 0.31)
        an = V(leg_x * side, back_y + 0.010, 0.044)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hp, kn, hk, an],
                [(leg_r * 1.28, leg_r * 1.20), (leg_r * 0.98, leg_r * 0.94), (leg_r * 0.84, leg_r * 0.80), (leg_r * 0.78, leg_r * 0.74)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            # Crisp flush stripes wrapping muscular hind thigh (clearing sphere bulge cleanly)
            for u_h in (0.48, 0.78):
                hc_c = hp.lerp(kn, u_h)
                r_h = leg_r * (1.36 - 0.22 * u_h)
                _flush_stripe(
                    [hc_c + V(r_h * 0.84 * side, -0.050, 0.024), hc_c + V(r_h * 1.08 * side, 0.0, 0.0), hc_c + V(r_h * 0.80 * side, 0.050, -0.022)],
                    [V(0.86 * side, -0.45, 0.15), V(1.0 * side, 0.0, 0.0), V(0.84 * side, 0.48, -0.15)],
                    [leg_stripe_w * 0.45, leg_stripe_w * 1.05, leg_stripe_w * 0.45],
                    out_d=0.020,
                    in_d=0.012,
                )
            _canine_paw(leg_x * side, back_y - 0.010, leg_r * 2.30, leg_r * 2.90, 0.048 if is_arc else 0.044, n_claws=3 if is_arc else 2)
            if is_arc:
                cuff_h = an + V(0.0, 0.028, 0.058)
                body.sphere(cuff_h, 0.092, 0.098, 0.074, "cream", segs=10, rings=5)
                _fur_lobe(cuff_h + V(0.0, 0.03, 0.0), cuff_h + V(0.02 * side, 0.14, 0.09), cuff_h + V(0.03 * side, 0.25, 0.17), 0.112, 0.126)
                _fur_lobe(cuff_h + V(0.020 * side, 0.03, 0.02), cuff_h + V(0.050 * side, 0.13, 0.11), cuff_h + V(0.060 * side, 0.21, 0.19), 0.090, 0.100)
                _fur_lobe(cuff_h + V(-0.018 * side, 0.03, 0.02), cuff_h + V(-0.032 * side, 0.12, 0.11), cuff_h + V(-0.038 * side, 0.19, 0.19), 0.084, 0.094)

    # 5) Lush bushy arched cream tail / colossal flowing Arcanine cloud-plume tail
    body.tag = "body"
    tb = hip_p + V(0.0, 0.06, 0.03)
    with mat_slot(body, "matte"):
        body.sphere(tb, 0.098 if is_arc else 0.080, 0.098 if is_arc else 0.080, 0.090 if is_arc else 0.074, "main", segs=9, rings=5)
        body.tag = "tail"
        t_scale = 1.44 if is_arc else 1.12
        t_pts = [
            tb,
            tb + V(0.0, 0.10 * t_scale, 0.04 * t_scale),
            tb + V(0.0, 0.21 * t_scale, 0.14 * t_scale),
            tb + V(0.0, 0.23 * t_scale, 0.26 * t_scale),
            tb + V(0.0, 0.13 * t_scale, 0.35 * t_scale),
        ]
        catmull_tube(
            body,
            t_pts,
            [
                (0.075 * t_scale, 0.075 * t_scale),
                (0.130 * t_scale, 0.124 * t_scale),
                (0.158 * t_scale, 0.148 * t_scale),
                (0.132 * t_scale, 0.124 * t_scale),
                (0.046 * t_scale, 0.044 * t_scale),
            ],
            segs=10,
            samples=2,
            pal_fn="cream",
            cap_start="main",
            cap_end="cream",
        )
        # Layered cloud-fur billows along the sweeping tail crest & flanks (curling gracefully within frame)
        t_mid = t_pts[2]
        t_crest = t_pts[3]
        t_tip = t_pts[4]
        _fur_lobe(t_mid, t_crest + V(0.0, 0.07 * t_scale, 0.03 * t_scale), t_tip + V(0.0, 0.03 * t_scale, 0.09 * t_scale), 0.18 * t_scale, 0.20 * t_scale)
        _fur_lobe(t_crest, t_tip + V(0.0, -0.04 * t_scale, 0.05 * t_scale), t_tip + V(0.0, -0.12 * t_scale, 0.10 * t_scale), 0.16 * t_scale, 0.18 * t_scale)
        for dx, dy, dz, flen, fw in (
            (0.48, 0.62, 0.60, 0.22 * t_scale, 0.135 * t_scale),
            (-0.48, 0.62, 0.60, 0.22 * t_scale, 0.135 * t_scale),
            (0.32, 0.86, 0.36, 0.21 * t_scale, 0.125 * t_scale),
            (-0.32, 0.86, 0.36, 0.21 * t_scale, 0.125 * t_scale),
            (0.0, 0.94, 0.24, 0.22 * t_scale, 0.140 * t_scale),
        ):
            d_t = V(dx, dy, dz).normalized()
            _fur_lobe(t_mid.lerp(t_crest, 0.65), t_crest + d_t * (flen * 0.52), t_crest + d_t * flen, fw, fw * 1.15)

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
    # High-detail Gen-1 Kadabra: athletic golden-yellow psychic fox humanoid with tall sharp fox ears,
    # crisp 5-pointed crimson psychic forehead star, sleek fox snout & sweeping golden moustache curls,
    # sculpted chocolate-brown segmented chest & shoulder armor plates, flush symmetric crimson belly waves,
    # poised articulated hand firmly gripping a gleaming curved silver spoon (clear of Joe's face!),
    # and a huge thick bushy dark-ringed golden fox tail.
    head_c = (0.0, -0.050, 0.805)
    head_r = (0.166, 0.156, 0.154)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "crimson": "#c83232",
            "gold_lt": "#f6da64",
            "brown_dk": "#5a361a",
            "silver": "#dce5ef",
            "silver_hi": "#f4f8fc",
            "claw": "#f0e8d4",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=16,
        sculpt_rings=9,
    )

    body.tag = "head"
    with mat_slot(body, "matte"):
        # Tapered lower fox muzzle tucked cleanly below Joe's chin (zero face clip)
        catmull_tube(
            body,
            [V(0.0, -0.140, 0.706), V(0.0, -0.205, 0.692), V(0.0, -0.258, 0.680)],
            [(0.062, 0.034), (0.038, 0.022), (0.017, 0.013)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="gold_lt",
        )
        body.sphere((0.0, -0.265, 0.685), 0.012, 0.011, 0.010, "brown_dk", segs=6, rings=4)

        # Sweeping sculpted golden moustache curls flaring outward from the fox muzzle
        for side in (1, -1):
            m_pts = [
                V(0.016 * side, -0.205, 0.678),
                V(0.095 * side, -0.215, 0.652),
                V(0.185 * side, -0.185, 0.605),
                V(0.245 * side, -0.135, 0.545),
                V(0.265 * side, -0.095, 0.505),
            ]
            catmull_tube(
                body,
                m_pts,
                [(0.018, 0.012), (0.022, 0.015), (0.018, 0.012), (0.012, 0.008), (0.004, 0.004)],
                segs=7,
                samples=2,
                pal_fn=lambda k, total: "main" if k < total // 2 else "gold_lt",
                cap_start="main",
                cap_end="gold_lt",
                up_hint=V(0, -1, 0),
            )
            # Crisp cheek fluff blades clear of Joe's face
            fur_blade(body, V(0.118 * side, -0.050, 0.768), V(0.88 * side, 0.24, -0.08), 0.115, 0.052, "main", "gold_lt", thick=0.028)

        # Crisp 5-pointed beveled crimson psychic forehead star deeply seated above Joe's brow
        el = math.radians(52.0)
        n_star = V(0.0, -math.cos(el), math.sin(el)).normalized()
        p_star = V(0.0, head_c[1] - head_r[1] * math.cos(el), head_c[2] + head_r[2] * math.sin(el))
        u_ax = V(1.0, 0.0, 0.0)
        v_ax = u_ax.cross(n_star).normalized()
        star_front = p_star + n_star * 0.016
        star_pts = []
        for idx_s in range(10):
            ang = math.radians(90.0 + idx_s * 36.0)
            rad = 0.044 if idx_s % 2 == 0 else 0.018
            star_pts.append(star_front + u_ax * (math.cos(ang) * rad) + v_ax * (math.sin(ang) * rad))
        body.bevel_plate(star_pts, -n_star * 0.028, "crimson", pal_back="crimson", pal_rim="crimson", bevel=0.18)

        # Tall sharp swept-back golden fox ears with dark-brown inner recesses deeply seated in skull
        for side in (1, -1):
            b_ear = V(0.084 * side, -0.012, 0.878)
            m_ear = V(0.168 * side, 0.032, 0.995)
            t_ear = V(0.248 * side, 0.088, 1.120)
            curved_blade(body, b_ear, m_ear, t_ear, 0.094, 0.062, 0.046, "main", "main", up_hint=V(0.0, -1.0, 0.15))
            curved_blade(
                body,
                b_ear + V(0.005 * side, -0.015, 0.008),
                m_ear + V(-0.005 * side, -0.015, -0.004),
                t_ear + V(-0.020 * side, -0.010, -0.038),
                0.056,
                0.034,
                0.016,
                "brown_dk",
                "brown_dk",
                up_hint=V(0.0, -1.0, 0.15),
            )

    # Athletic golden torso with segmented chocolate-brown armor & flush symmetric crimson belly waves
    body.tag = "body"
    hip_z, top_z = 0.34, 0.66
    sh_w, wa_w = 0.210, 0.125
    mid_z, chest_z = 0.495, 0.585
    with mat_slot(body, "matte"):
        body.limb(
            [
                ((0.0, 0.010, hip_z), wa_w * 1.02, wa_w * 0.88),
                ((0.0, -0.004, mid_z), wa_w * 1.08, wa_w * 0.94),
                ((0.0, -0.016, chest_z), sh_w * 0.92, sh_w * 0.64),
                ((0.0, -0.024, top_z), sh_w * 0.62, sh_w * 0.46),
            ],
            "main",
            segs=16,
            cap_start="main",
            cap_end="main",
        )
        neck_bridge(body, (0.0, -0.028, top_z - 0.015), sh_w * 0.46, sh_w * 0.38, head_c, (0.8, 0.8, 0.8), "main", segs=12, head_r=head_r)

        # Sculpted chocolate-brown segmented chest breastplate & flared shoulder pauldrons (strictly L/R symmetric!)
        body.bevel_plate(
            [
                V(-sh_w * 0.78, -0.140, chest_z + 0.060),
                V(sh_w * 0.78, -0.140, chest_z + 0.060),
                V(sh_w * 0.64, -0.162, chest_z - 0.012),
                V(0.0, -0.175, chest_z - 0.050),
                V(-sh_w * 0.64, -0.162, chest_z - 0.012),
            ],
            V(0.0, 0.165, -0.005),
            "armor",
            pal_back="armor",
            pal_rim="brown_dk",
            bevel=0.22,
        )
        body.bevel_plate(
            [
                V(-sh_w * 0.50, -0.158, chest_z + 0.024),
                V(sh_w * 0.50, -0.158, chest_z + 0.024),
                V(sh_w * 0.40, -0.172, chest_z - 0.022),
                V(0.0, -0.184, chest_z - 0.046),
                V(-sh_w * 0.40, -0.172, chest_z - 0.022),
            ],
            V(0.0, 0.060, 0.0),
            "brown_dk",
            pal_back="brown_dk",
            pal_rim="armor",
            bevel=0.20,
        )
        # Back carapace plate
        body.sphere((0.0, 0.018, chest_z + 0.012), sh_w * 0.78, sh_w * 0.52, 0.068, "armor", segs=12, rings=5)

        for side in (1, -1):
            body.sphere((sh_w * 0.88 * side, -0.015, chest_z + 0.026), 0.078, 0.074, 0.062, "armor", segs=9, rings=5)
            curved_blade(
                body,
                V(sh_w * 0.70 * side, -0.018, chest_z + 0.036),
                V(sh_w * 1.06 * side, -0.016, chest_z + 0.064),
                V(sh_w * 1.36 * side, -0.010, chest_z + 0.092),
                0.095,
                0.064,
                0.036,
                "brown_dk",
                "armor",
                up_hint=V(0.0, -1.0, 0.2),
            )

        # Flush strictly symmetric crimson W-wave belly bands seated onto the golden front abdomen
        def _belly_front_y(x_pos: float, z_pos: float) -> float:
            t = max(0.0, min(1.0, (z_pos - hip_z) / (mid_z - hip_z)))
            cy = 0.010 * (1.0 - t) + (-0.004) * t
            rx = (wa_w * 1.02) * (1.0 - t) + (wa_w * 1.08) * t
            ry = (wa_w * 0.88) * (1.0 - t) + (wa_w * 0.94) * t
            ux = min(0.95, abs(x_pos) / max(1e-4, rx))
            return cy - ry * math.sqrt(max(0.0, 1.0 - ux * ux))

        for wz in (0.470, 0.405):
            zig_pts = []
            for x_w, dz_w in ((-0.092, 0.013), (-0.048, -0.016), (0.0, 0.016), (0.048, -0.016), (0.092, 0.013)):
                z_w = wz + dz_w
                zig_pts.append(V(x_w, _belly_front_y(x_w, z_w) + 0.001, z_w))
            catmull_tube(
                body,
                zig_pts,
                [(0.010, 0.008)] * 5,
                segs=4,
                samples=1,
                pal_fn="crimson",
                cap_start="crimson",
                cap_end="crimson",
                up_hint=V(0, -1, 0),
            )

    # Articulated golden-to-brown arms with forearm elbow fins, 3-clawed hands & gleaming silver spoon
    arm_r = 0.050
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh_in = V(sh_w * 0.72 * side, -0.015, chest_z + 0.015)
        sh = V(sh_w * 0.96 * side, -0.020, chest_z + 0.012)
        if side == 1:
            # Left hand poised outward/forward holding the spoon clear of Joe's face!
            el = V((sh_w + 0.075) * side, -0.055, chest_z - 0.105)
            fa = V((sh_w + 0.080) * side, -0.150, chest_z - 0.035)
            wr = V((sh_w + 0.068) * side, -0.225, chest_z + 0.045)
        else:
            el = V((sh_w + 0.075) * side, -0.055, chest_z - 0.115)
            fa = V((sh_w + 0.065) * side, -0.150, chest_z - 0.045)
            wr = V((sh_w + 0.050) * side, -0.230, chest_z + 0.030)

        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_in, sh, el, fa, wr],
                [
                    (arm_r * 1.06, arm_r),
                    (arm_r * 0.96, arm_r * 0.92),
                    (arm_r * 0.76, arm_r * 0.74),
                    (arm_r * 0.96, arm_r * 0.92),
                    (arm_r * 0.68, arm_r * 0.66),
                ],
                segs=8,
                samples=2,
                pal_fn=lambda k, total: "main" if k < total // 2 else "armor",
                cap_start="main",
                cap_end="armor",
            )
            # Crisp forearm elbow fin
            body.cone(el + V(0.0, 0.02, 0.0), el + V(0.025 * side, 0.065, -0.035), 0.024, "brown_dk", segs=5, r_tip=0.004)
            # Articulated golden hand + 3 claws
            body.sphere(wr, 0.042, 0.044, 0.040, "main", segs=8, rings=5)
            for dx, dz in ((-0.017, 0.018), (0.0, 0.024), (0.017, 0.014)):
                f_base = wr + V(dx * side, -0.022, dz - 0.012)
                f_tip = f_base + (V(-0.020, -0.016, 0.006) if side == 1 else V(0.004 * side, -0.028, 0.010))
                body.cone(f_base, f_tip, 0.012, "claw", segs=4, r_tip=0.003)

        # Gleaming curved silver psychic spoon firmly gripped in left hand, angled clear of Joe's head
        if side == 1:
            with mat_slot(body, "metal"):
                sp_bot = wr + V(-0.018, 0.028, -0.100)
                sp_mid = wr + V(0.0, -0.008, 0.005)
                sp_neck = wr + V(0.050, -0.050, 0.140)
                catmull_tube(
                    body,
                    [sp_bot, sp_mid, sp_neck],
                    [(0.011, 0.011), (0.012, 0.012), (0.014, 0.009)],
                    segs=8,
                    samples=2,
                    pal_fn="silver",
                    cap_start="silver",
                    cap_end="silver_hi",
                )
                bowl_c = sp_neck + V(0.026, -0.020, 0.064)
                body.sphere(bowl_c, 0.048, 0.016, 0.078, "silver", segs=12, rings=7)
                body.sphere(bowl_c + V(-0.004, -0.008, 0.0), 0.036, 0.010, 0.058, "silver_hi", segs=10, rings=5)

    # Athletic golden legs grounded solidly at Z=0
    leg_x = 0.120
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((leg_x * 0.86 * side, 0.005, hip_z + 0.020), 0.078, 0.076, 0.074, "main", segs=9, rings=5)
        body.tag = tag
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [
                    V(leg_x * 0.82 * side, 0.005, hip_z + 0.020),
                    V(leg_x * 1.02 * side, -0.015, hip_z * 0.68),
                    V(leg_x * 1.04 * side, -0.042, hip_z * 0.44),
                    V(leg_x * 1.00 * side, 0.006, hip_z * 0.24),
                    V(leg_x * 0.98 * side, -0.016, 0.042),
                ],
                [(0.076, 0.074), (0.070, 0.068), (0.050, 0.048), (0.056, 0.054), (0.039, 0.037)],
                segs=9,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            arched_paw(body, leg_x * 0.98 * side, -0.032, 0.0, 0.080, 0.148, 0.044, "main", pal_claw="claw", claw_count=2)

    # Huge thick bushy dark-ringed golden fox tail (Tail parented to Body)
    body.tag = "tail"
    with mat_slot(body, "matte"):
        t_pts = [
            V(0.0, 0.04, hip_z + 0.02),
            V(0.0, 0.20, hip_z + 0.05),
            V(0.0, 0.39, hip_z + 0.18),
            V(0.0, 0.54, hip_z + 0.38),
            V(0.0, 0.60, hip_z + 0.58),
        ]

        def _tail_pal(k, total):
            u = k / max(1, total - 1)
            if 0.20 <= u <= 0.45:
                return "armor"
            if u > 0.78:
                return "gold_lt"
            return "main"

        catmull_tube(
            body,
            t_pts,
            [(0.070, 0.070), (0.132, 0.128), (0.168, 0.162), (0.134, 0.128), (0.034, 0.034)],
            segs=12,
            samples=3,
            pal_fn=_tail_pal,
            cap_start="main",
            cap_end="gold_lt",
        )

    bones = bone_set(
        hip_z,
        top_z,
        head_c,
        head_c[2] + head_r[2] + 0.12,
        (0.0, 0.08, hip_z + 0.02),
        (0.0, 0.60, hip_z + 0.58),
        ((sh_w * 0.92, -0.02, chest_z + 0.01), (sh_w + 0.068, -0.225, chest_z + 0.045)),
        ((-sh_w * 0.92, -0.02, chest_z + 0.01), (-sh_w - 0.050, -0.230, chest_z + 0.030)),
        ((leg_x * 0.90, 0.0, hip_z + 0.02), (leg_x * 0.98, -0.04, 0.02)),
        ((-leg_x * 0.90, 0.0, hip_z + 0.02), (-leg_x * 0.98, -0.04, 0.02)),
        body_y=-0.02,
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_machop_v33(spec: dict):
    # Crisp, confident, muscular blue-grey Gen-1 Machop fighter (matching v39 Machamp sculpted craft):
    # V-tapered athletic chest & symmetric rib-muscle lines, 3 bold swept cream-tan cranial crests,
    # heroic bent flexing fighter arms with clenched 5-fingered fists, sturdy legs, and tapered tail.
    head_c = (0.0, -0.05, 0.805)
    head_r = (0.156, 0.148, 0.144)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"crest_tan": "#e6d9be", "claw": "#efe7d0"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=16,
        sculpt_rings=9,
    )

    def _machop_fist(c, fwd, side_v, rad, pal_f="main"):
        c = Vector(c)
        f = Vector(fwd).normalized()
        s = Vector(side_v).normalized()
        up = f.cross(s).normalized()
        body.sphere(c, rad * 1.04, rad * 0.96, rad * 0.94, pal_f, segs=10, rings=6)
        # 4 distinct curled fingers across the front knuckle face
        for idx_k in range(4):
            fr = (idx_k - 1.5) / 1.5
            k_base = c + f * (rad * 0.56) + s * (fr * rad * 0.62) + up * (rad * 0.34)
            k_mid = c + f * (rad * 0.86) + s * (fr * rad * 0.62) + up * (rad * 0.04)
            k_tip = c + f * (rad * 0.54) + s * (fr * rad * 0.58) - up * (rad * 0.38)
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
        th_0 = c + s * (rad * 0.76) - f * (rad * 0.06) + up * (rad * 0.18)
        th_1 = c + s * (rad * 0.82) + f * (rad * 0.40) + up * (rad * 0.28)
        th_2 = c + s * (rad * 0.34) + f * (rad * 0.64) + up * (rad * 0.36)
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

    # --- 3 Bold Swept Cream-Tan Cranial Crest Ridges Deeply Seated Atop Skull ---
    body.tag = "head"
    with mat_slot(body, "matte"):
        hx, hy, hz = head_c
        rx, ry, rz = head_r
        for cx_f, h_sc, tilt_x in ((-0.056, 0.85, -0.20), (0.0, 1.06, 0.0), (0.056, 0.85, 0.20)):
            crest_rings = []
            for frac, ang_deg, h_add, w_sc in (
                (0.00, 46.0, -0.006, 0.48),
                (0.22, 65.0, 0.040 * h_sc, 0.94),
                (0.50, 96.0, 0.054 * h_sc, 1.04),
                (0.78, 130.0, 0.040 * h_sc, 0.88),
                (1.00, 156.0, 0.005, 0.46),
            ):
                a_r = math.radians(ang_deg)
                cx_p = hx + cx_f + tilt_x * 0.030 * frac
                y_in = hy - math.cos(a_r) * (ry * 0.68)
                z_in = hz + math.sin(a_r) * (rz * 0.68)
                y_out = hy - math.cos(a_r) * (ry * 1.02 + h_add * 0.34)
                z_out = hz + math.sin(a_r) * (rz * 1.02 + h_add)
                hw = 0.018 * w_sc
                crest_rings.append([
                    V(cx_p, y_out, z_out),
                    V(cx_p + hw * 0.65, (y_out + y_in) * 0.52, (z_out + z_in) * 0.52),
                    V(cx_p + hw, y_in, z_in),
                    V(cx_p - hw, y_in, z_in),
                    V(cx_p - hw * 0.65, (y_out + y_in) * 0.52, (z_out + z_in) * 0.52),
                ])
            body.loft(crest_rings, "crest_tan", closed=True, cap_start="crest_tan", cap_end="crest_tan")

    # --- Sculpted V-Tapered Athletic Chest & Rib-Muscle Lines (Strictly Symmetric!) ---
    body.tag = "body"
    hip_z, top_z = 0.29, 0.67
    sh_w, wa_w = 0.232, 0.124
    mid_z, chest_z = 0.47, 0.575
    with mat_slot(body, "matte"):
        body.limb(
            [
                ((0.0, 0.010, hip_z), wa_w * 1.12, wa_w * 0.90),
                ((0.0, 0.002, hip_z + 0.075), wa_w * 0.98, wa_w * 0.84),
                ((0.0, -0.010, mid_z), (wa_w + sh_w) * 0.52, wa_w * 0.98),
                ((0.0, -0.022, chest_z), sh_w * 0.98, sh_w * 0.68),
                ((0.0, -0.026, chest_z + 0.055), sh_w * 0.80, sh_w * 0.58),
                ((0.0, -0.028, top_z), sh_w * 0.56, sh_w * 0.46),
            ],
            "main",
            segs=16,
            cap_start="main",
            cap_end="main",
            smooth_path=True,
        )
        for side in (1, -1):
            # Chiseled pectoral slabs, flaring lats, sloping trapezius & broad deltoid sockets
            body.sphere((sh_w * 0.36 * side, -sh_w * 0.40, chest_z - 0.008), 0.098, 0.056, 0.070, "main", segs=10, rings=6)
            body.sphere((sh_w * 0.58 * side, -0.036, mid_z + 0.042), 0.072, 0.048, 0.062, "main", segs=8, rings=5)
            body.sphere((sh_w * 0.34 * side, -0.006, top_z - 0.010), 0.088, 0.072, 0.066, "main", segs=9, rings=5)
            body.sphere((sh_w * 0.86 * side, -0.018, chest_z + 0.014), 0.084, 0.078, 0.076, "main", segs=10, rings=6)
            # Crisp symmetric 3-rib muscle ridges along the lateral-front ribcage (Gen-1 Machop signature)
            for rz_off, rx_sc, ry_sc in ((0.044, 0.72, 0.56), (0.012, 0.67, 0.52), (-0.020, 0.61, 0.48)):
                rz_c = mid_z + rz_off
                rib_pts = [
                    V(sh_w * (rx_sc * 0.66) * side, -sh_w * (ry_sc * 0.88), rz_c - 0.012),
                    V(sh_w * (rx_sc * 0.98) * side, -sh_w * (ry_sc * 0.56), rz_c + 0.002),
                    V(sh_w * (rx_sc * 0.94) * side, 0.016, rz_c + 0.016),
                ]
                catmull_tube(
                    body,
                    rib_pts,
                    [(0.014, 0.012), (0.022, 0.016), (0.015, 0.012)],
                    segs=8,
                    samples=2,
                    pal_fn="main",
                    cap_start="main",
                    cap_end="main",
                    up_hint=V(0, 0, 1),
                )
        neck_bridge(body, (0.0, -0.028, top_z - 0.015), sh_w * 0.48, sh_w * 0.40, head_c, (0.82, 0.82, 0.82), "main", segs=12, head_r=head_r)

    # --- Heroic Bent Flexing Fighter Arms with Clenched 5-Fingered Fists ---
    arm_r = 0.068
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        dz_pose = 0.024 if side == 1 else -0.018
        sh_in = V(sh_w * 0.64 * side, -0.018, chest_z + 0.014)
        sh = V((sh_w + 0.010) * side, -0.022, chest_z + 0.010)
        bi = V((sh_w + 0.078) * side, -0.044, chest_z - 0.035 + dz_pose * 0.4)
        el = V((sh_w + 0.130) * side, -0.078, chest_z - 0.098 + dz_pose * 0.7)
        fa = V((sh_w + 0.105) * side, -0.185, chest_z - 0.005 + dz_pose * 0.9)
        wr = V((sh_w + 0.055) * side, -0.275, chest_z + 0.088 + dz_pose)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_in, sh, bi, el, fa, wr],
                [
                    (arm_r * 1.16, arm_r * 1.08),
                    (arm_r * 1.24, arm_r * 1.16),
                    (arm_r * 1.08, arm_r * 1.02),
                    (arm_r * 0.84, arm_r * 0.80),
                    (arm_r * 1.02, arm_r * 0.96),
                    (arm_r * 0.74, arm_r * 0.70),
                ],
                segs=12,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(bi + V(0.0, -0.018, 0.014), arm_r * 0.86, arm_r * 0.78, arm_r * 0.78, "main", segs=8, rings=5)
            body.sphere(el, arm_r * 0.82, arm_r * 0.80, arm_r * 0.80, "main", segs=8, rings=4)
            fwd = (wr - fa).normalized()
            _machop_fist(wr + fwd * 0.032, fwd, V(-side, 0, 0), arm_r * 0.96)

    # --- Sturdy Athletic Legs & Grounded 2-Toed Fighter Feet ---
    leg_x, thigh_r, calf_r, ank_r = 0.118, 0.080, 0.060, 0.044
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((leg_x * 0.76 * side, 0.008, hip_z + 0.025), thigh_r * 0.98, thigh_r * 0.96, thigh_r * 0.94, "main", segs=10, rings=5)
        body.tag = tag
        hip_p = V(leg_x * 0.76 * side, 0.008, hip_z + 0.025)
        thigh_p = V(leg_x * 0.96 * side, -0.020, hip_z * 0.70)
        knee_p = V(leg_x * 1.00 * side, -0.052, hip_z * 0.46)
        calf_p = V(leg_x * 0.98 * side, 0.010, hip_z * 0.28)
        ank_p = V(leg_x * 0.98 * side, -0.014, 0.044)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hip_p, thigh_p, knee_p, calf_p, ank_p],
                [
                    (thigh_r * 0.96, thigh_r * 0.92),
                    (thigh_r * 1.02, thigh_r * 0.98),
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
            rx_f, ry_f, h_f = 0.056, 0.090, 0.048
            cx_f, cy_f = leg_x * 0.98 * side, -0.036
            r0 = core.ellipse_ring(cx_f, cy_f, 0.0, rx_f * 0.92, ry_f * 0.94, 10)
            r1 = core.ellipse_ring(cx_f, cy_f - ry_f * 0.04, h_f * 0.44, rx_f * 1.04, ry_f * 1.04, 10)
            r2 = core.ellipse_ring(cx_f, cy_f + ry_f * 0.04, h_f, rx_f * 0.68, ry_f * 0.66, 10)
            body.loft([r0, r1, r2], "main", closed=True, cap_start="main", cap_end="main")
            for frac in (-0.38, 0.38):
                dx = frac * (rx_f * 1.44)
                toe_y = cy_f - ry_f * 0.88
                body.sphere((cx_f + dx, toe_y, h_f * 0.36), rx_f * 0.40, ry_f * 0.34, h_f * 0.38, "main", segs=7, rings=4)
                with mat_slot(body, "gloss"):
                    body.cone(
                        V(cx_f + dx, toe_y - ry_f * 0.18, h_f * 0.32),
                        V(cx_f + dx + frac * 0.022, toe_y - ry_f * 0.56, 0.005),
                        0.015,
                        "horn",
                        segs=6,
                        r_tip=0.002,
                    )

    # --- Sleek Tapered Blue-Grey Lizard Tail (Tail parented to Body) ---
    body.tag = "tail"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [V(0.0, 0.04, 0.31), V(0.0, 0.19, 0.27), V(0.0, 0.35, 0.30), V(0.0, 0.47, 0.40)],
            [(0.074, 0.070), (0.056, 0.054), (0.036, 0.036), (0.011, 0.011)],
            segs=10,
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
        (0.0, 0.07, 0.30),
        (0.0, 0.47, 0.40),
        ((sh_w * 0.88, -0.02, chest_z + 0.01), (sh_w + 0.06, -0.27, chest_z + 0.11)),
        ((-sh_w * 0.88, -0.02, chest_z + 0.01), (-sh_w - 0.06, -0.27, chest_z + 0.07)),
        ((leg_x * 0.84, 0.0, hip_z + 0.02), (leg_x * 0.98, -0.05, 0.02)),
        ((-leg_x * 0.84, 0.0, hip_z + 0.02), (-leg_x * 0.98, -0.05, 0.02)),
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
