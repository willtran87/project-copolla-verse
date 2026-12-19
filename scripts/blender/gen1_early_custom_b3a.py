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
        ((0.0, 0.045, 0.365), (0.30, 0.285, 0.295), 31.0, math.radians(43)),
        ((0.0, 0.045, 0.415), (0.33, 0.30, 0.325), 27.0, math.radians(44)),
        ((0.0, 0.04, 0.46), (0.40, 0.32, 0.36), 21.0, math.radians(46)),
    ][stage]
    head_c, head_r = [
        ((0.0, -0.095, 0.555), (0.19, 0.160, 0.150)),
        ((0.0, -0.090, 0.640), (0.20, 0.170, 0.160)),
        ((0.0, -0.105, 0.675), (0.225, 0.195, 0.175)),
    ][stage]
    extra = {"fin": "#b9dcf7", "fin2": "#8fc0ee", "fin_edge": "#d7ecfb", "pink": "#f08aa4", "cuff": "#e6ecf6"}
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra=extra,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.72),
        sculpt_tag="body",
        sculpt_segs=14,
        sculpt_rings=9,
    )
    blue = "main"
    white = "hi"
    swirl = "swirl"
    # Poliwag: dark = deeper blue, Poliwhirl/wrath: dark = white
    limb_pal = blue
    shade = "dark" if stage == 0 else "horn"

    # ------------------------------------------------------------------ body blob with integrated spiral belly
    body.tag = "body"
    turns = (2.1, 2.3, 2.3)[stage]
    sp = spiral_fn(th_b, turns, 0.36, blue, white, swirl, rim=None, phase=0.4)
    ths = belly_thetas(th_b, 30, 6)
    with mat_slot(body, "matte"):
        pole_sphere(body, body_c, body_r, tilt, ths, 56, sp, tag="body")
        if stage == 2:
            # Broad-shouldered, heavily muscled heavyweight fighting-frog traps, chest & lats
            # (strictly symmetric and kept clear of the crisp front spiral belly disc)
            for side in (1, -1):
                body.sphere((0.255 * side, 0.055, 0.635), 0.165, 0.155, 0.145, blue, segs=7, rings=4)
                body.sphere((0.335 * side, 0.035, 0.605), 0.145, 0.145, 0.135, blue, segs=7, rings=4)
                body.sphere((0.265 * side, 0.135, 0.505), 0.175, 0.165, 0.160, blue, segs=7, rings=4)
                body.sphere((0.155 * side, 0.105, 0.685), 0.135, 0.130, 0.105, blue, segs=7, rings=4)

    # ------------------------------------------------------------------ eye-dome brow bumps (frog eyes) behind face
    hx, hy, hz = head_c
    hr = head_r
    if stage == 0:
        # Small pink tadpole mouth just below Joe's chin
        with mat_slot(body, "matte"):
            body.sphere((0.0, hy - hr[1] * 0.86, hz - hr[2] * 0.72), 0.036, 0.022, 0.020, "pink", segs=8, rings=5)
    if stage == 1:
        for side in (1, -1):
            body.sphere((hx + 0.145 * side, hy + 0.025, hz + hr[2] * 0.44), 0.062, 0.066, 0.044, blue, segs=8, rings=5)
    if stage == 2:
        # Fierce frog-eye brow domes + integrated angry brow ridge above Joe's face plate
        for side in (1, -1):
            body.sphere((hx + 0.160 * side, hy + 0.035, hz + hr[2] * 0.46), 0.074, 0.076, 0.056, blue, segs=8, rings=5)
        def hp(u_deg, v_deg, out):
            u, v = math.radians(u_deg), math.radians(v_deg)
            d = V(math.sin(u) * math.cos(v), -math.cos(u) * math.cos(v), math.sin(v))
            return V(hx + hr[0] * d.x, hy + hr[1] * d.y, hz + hr[2] * d.z) + V(d.x / hr[0], d.y / hr[1], d.z / hr[2]).normalized() * out
        for side in (1, -1):
            pts = [hp(6 * side, 34, 0.012), hp(18 * side, 38, 0.018), hp(34 * side, 44, 0.018), hp(50 * side, 50, 0.010)]
            catmull_tube(body, pts, [(0.028, 0.024), (0.032, 0.026), (0.028, 0.024), (0.016, 0.014)], segs=7, samples=2,
                         pal_fn=blue, cap_start=blue, cap_end=blue, up_hint=V(0, -0.3, 1))

    # ------------------------------------------------------------------ legs / feet
    leg_specs = [
        # hip_x, hip_z, ankle_y, r_hip, r_ank, foot (w, l, h)
        (0.125, 0.150, -0.075, 0.062, 0.058, (0.11, 0.17, 0.060)),
        (0.150, 0.190, -0.080, 0.088, 0.078, (0.17, 0.25, 0.078)),
        (0.205, 0.215, -0.085, 0.120, 0.100, (0.23, 0.30, 0.095)),
    ][stage]
    hip_x, hip_z, ank_y, r_hip, r_ank, foot = leg_specs
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        sx = hip_x * side
        body.sphere((sx * 0.92, 0.0, hip_z), r_hip * 1.14, r_hip * 1.16, r_hip * 1.0, blue, segs=9, rings=6)
        if stage == 2:
            # Thick powerful planted fighting-frog quad haunch & calf muscle
            body.sphere((sx * 1.12, -0.025, hip_z * 0.95), r_hip * 1.10, r_hip * 1.12, r_hip * 1.02, blue, segs=7, rings=4)
            body.sphere((sx * 1.08, ank_y * 0.65, hip_z * 0.50), r_ank * 1.10, r_ank * 1.12, r_ank * 0.95, blue, segs=7, rings=4)
        body.limb(
            [
                ((sx * 0.92, 0.0, hip_z), r_hip * 1.05, r_hip * 1.10),
                ((sx * 1.05, ank_y * 0.6, hip_z * 0.55), (r_hip + r_ank) * 0.52, (r_hip + r_ank) * 0.55),
                ((sx * 1.08, ank_y, foot[2] * 0.75), r_ank, r_ank * 1.06),
            ],
            blue,
            segs=9,
            cap_start=blue,
            cap_end=blue,
        )
        # flat paddle foot with three rounded toe lobes
        fx, fy = sx * 1.08, ank_y - foot[1] * 0.14
        body.sphere((fx, fy, foot[2] * 0.5), foot[0] * 0.5, foot[1] * 0.5, foot[2] * 0.5, blue, segs=10, rings=5)
        if stage >= 1:
            for k in (-1, 0, 1):
                body.sphere(
                    (fx + k * foot[0] * 0.26, fy - foot[1] * 0.40 + abs(k) * 0.012, foot[2] * 0.42),
                    foot[0] * 0.20, foot[1] * 0.16, foot[2] * 0.42, blue, segs=7, rings=4,
                )

    # ------------------------------------------------------------------ arms + white gloves (Poliwhirl / Poliwrath)
    arm_bones = (((0.3, 0.0, 0.4), (0.4, -0.2, 0.4)), ((-0.3, 0.0, 0.4), (-0.4, -0.2, 0.4)))
    if stage >= 1:
        if stage == 1:
            armL = [V(0.30, -0.04, 0.52), V(0.43, -0.10, 0.56), V(0.40, -0.22, 0.72)]
            armR = [V(-0.30, -0.04, 0.50), V(-0.47, -0.08, 0.40), V(-0.48, -0.20, 0.42)]
            rad = [(0.074, 0.070), (0.062, 0.060), (0.056, 0.054)]
            g_r = 0.108
        else:
            # Dynamic boxer's guard: left jab/guard forward-high, right power-hook cocked lower-forward
            armL = [V(0.38, -0.01, 0.62), V(0.60, -0.09, 0.55), V(0.49, -0.32, 0.64)]
            armR = [V(-0.38, -0.01, 0.62), V(-0.61, -0.02, 0.48), V(-0.50, -0.26, 0.46)]
            rad = [(0.142, 0.136), (0.114, 0.108), (0.092, 0.088)]
            g_r = 0.168
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            sh, el, wr = armL if side == 1 else armR
            body.tag = "body"
            body.sphere(sh, rad[0][0] * 1.20, rad[0][1] * 1.16, rad[0][1] * 1.12, blue, segs=9, rings=6)
            body.tag = tag
            body.sphere(sh, rad[0][0] * 1.14, rad[0][1] * 1.10, rad[0][1] * 1.06, blue, segs=9, rings=6)
            catmull_tube(body, [sh, el, wr], rad, segs=9, samples=2, pal_fn=blue, cap_start=blue, cap_end=blue)
            if stage == 2:
                # Sculpted deltoid cap, bulging bicep, and thick forearm
                body.sphere(sh + V(0.05 * side, -0.01, 0.045), 0.132, 0.125, 0.125, blue, segs=7, rings=4)
                body.sphere(el * 0.52 + sh * 0.48 + V(0.0, -0.02, 0.055), 0.106, 0.102, 0.104, blue, segs=7, rings=4)
                body.sphere(el * 0.45 + wr * 0.55 + V(0.0, -0.01, 0.015), 0.102, 0.098, 0.096, blue, segs=7, rings=4)
            fwd = (wr - el).normalized()
            gc = wr + fwd * (g_r * 0.68)
            with mat_slot(body, "matte"):
                # Sculpted boxing glove: main padded fist, distinct white thumb lobe, and flared wrist cuff
                body.sphere(gc, g_r * 0.96, g_r * 1.06, g_r * 0.94, white, segs=11, rings=7)
                body.sphere(gc + fwd * (g_r * 0.36) + V(0, 0, g_r * 0.24), g_r * 0.68, g_r * 0.64, g_r * 0.56, white, segs=9, rings=5)
                body.sphere(gc + V(-0.68 * g_r * side, -g_r * 0.08, g_r * 0.22), g_r * 0.44, g_r * 0.48, g_r * 0.42, white, segs=8, rings=5)
                body.cone(wr - fwd * (g_r * 0.14), wr + fwd * (g_r * 0.34), (g_r * 0.72, g_r * 0.72), "cuff", segs=10, r_tip=g_r * 0.86)
        arm_bones = (
            ((armL[0].x, armL[0].y, armL[0].z), (armL[2].x, armL[2].y, armL[2].z)),
            ((armR[0].x, armR[0].y, armR[0].z), (armR[2].x, armR[2].y, armR[2].z)),
        )

    # ------------------------------------------------------------------ Poliwag tadpole fin tail (stage 0)
    if stage == 0:
        body.tag = "tail"
        ctrl = [
            V(0.0, 0.22, 0.24),
            V(0.02, 0.40, 0.18),
            V(0.08, 0.58, 0.16),
            V(0.18, 0.74, 0.18),
            V(0.28, 0.84, 0.22),
            V(0.36, 0.88, 0.26),
        ]
        widths = [0.048, 0.095, 0.155, 0.185, 0.140, 0.014]
        thick = [0.028, 0.018, 0.014, 0.013, 0.011, 0.006]
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                ctrl,
                [(w, t) for w, t in zip(widths, thick)],
                segs=6,
                samples=3,
                pal_fn=lambda k, i: "fin2" if i in (1, 4) else ("fin_edge" if i in (0, 3) else "fin"),
                cap_start="fin",
                cap_end="fin_edge",
                up_hint=V(0.45, 0.0, 0.89),
            )
            catmull_tube(
                body,
                [p + V(0, 0, 0.010) for p in ctrl[1:5]],
                [(0.010, 0.010), (0.012, 0.010), (0.012, 0.010), (0.008, 0.008)],
                segs=4,
                samples=3,
                pal_fn="fin2",
                cap_start="fin2",
                cap_end="fin2",
            )
        tail_a, tail_b = (0.0, 0.22, 0.24), (0.28, 0.82, 0.22)
    else:
        body.tag = "tail"
        bc = body_c
        body.sphere((0.0, bc[1] + body_r[1] * 0.92, bc[2] - 0.08), 0.05, 0.05, 0.05, blue, segs=6, rings=4)
        tail_a, tail_b = (0.0, bc[1] + body_r[1] * 0.8, bc[2] - 0.08), (0.0, bc[1] + body_r[1] * 1.1, bc[2] - 0.08)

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


def build_mankey_line(spec: dict):
    cid = spec["id"]
    is_prime = cid == "primeapejoe"
    bc = (0.0, -0.02, 0.56 if is_prime else 0.44)
    head_c = (0.0, -0.05, 0.57 if is_prime else 0.46)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "shackle": "#22252e",
            "shackle_hi": "#4b5263",
            "cuff": "#ede2c8",
            "band": "#5c3b28",
        },
        face_mode="flush",
        flush_c=head_c,
        flush_r=(0.255, 0.240, 0.220) if is_prime else (0.215, 0.195, 0.188),
        flush_scale=(0.76, 0.72),
        flush_tag="body",
        flush_protrude=0.010,
    )
    body.tag = "body"
    br = (0.295, 0.255, 0.255) if is_prime else (0.240, 0.215, 0.212)
    with mat_slot(body, "matte"):
        # Plush round furball torso
        body.sphere(bc, br[0], br[1], br[2], "main", segs=14, rings=10)

        # Sculpted brow ridge cleanly above Joe's face (zero face clip)
        for side in (1, -1):
            body.sphere(
                (0.068 * side, head_c[1] - (0.150 if is_prime else 0.155), head_c[2] + (0.140 if is_prime else 0.105)),
                0.062 if is_prime else 0.050,
                0.036,
                0.032 if is_prime else 0.028,
                "main",
                segs=8,
                rings=5,
            )

        # Soft layered fur tufts (plush rounded tufts swept back/out, NO stiff needles)
        if is_prime:
            # Fuller spiky-soft fur crest/mane around crown, cheeks, and back
            for ring_z, ring_r, count, pitch, t_len, t_rad in (
                (bc[2] + br[2] * 0.50, 0.84, 10, 0.42, 0.115, 0.054),
                (bc[2] + 0.04, 0.88, 12, 0.14, 0.110, 0.056),
                (bc[2] - br[2] * 0.34, 0.84, 10, -0.14, 0.100, 0.052),
            ):
                for k in range(count):
                    a = 2.0 * math.pi * k / count
                    if math.cos(a) < -0.35 and abs(ring_z - head_c[2]) < 0.20:
                        continue
                    tx = math.sin(a) * br[0] * ring_r
                    ty = bc[1] + math.cos(a) * br[1] * ring_r
                    sweep = V(math.sin(a) * 0.72, math.cos(a) * 0.52 + 0.36, pitch).normalized()
                    _soft_fur_tuft(body, V(tx, ty, ring_z), sweep, t_len, t_rad, "main")
            # Iconic Primeape crown crest tufts
            for sx, sz_off, sy_off in ((-0.11, 0.0, 0.02), (-0.04, 0.025, 0.0), (0.04, 0.025, 0.0), (0.11, 0.0, 0.02)):
                p_base = V(sx, bc[1] + sy_off, bc[2] + br[2] * 0.74)
                _soft_fur_tuft(body, p_base, V(sx * 0.85, 0.35, 0.90), 0.125 + sz_off, 0.052, "main")
        else:
            # Mankey: soft fluffy cheek tufts, back ruff, and cute crown tuft
            for ring_z, ring_r, count, pitch, t_len, t_rad in (
                (bc[2] + br[2] * 0.36, 0.84, 8, 0.28, 0.078, 0.044),
                (bc[2] - 0.02, 0.88, 10, 0.08, 0.076, 0.046),
                (bc[2] - br[2] * 0.36, 0.84, 8, -0.14, 0.070, 0.042),
            ):
                for k in range(count):
                    a = 2.0 * math.pi * k / count
                    if math.cos(a) < -0.35 and abs(ring_z - head_c[2]) < 0.18:
                        continue
                    tx = math.sin(a) * br[0] * ring_r
                    ty = bc[1] + math.cos(a) * br[1] * ring_r
                    sweep = V(math.sin(a) * 0.68, math.cos(a) * 0.50 + 0.34, pitch).normalized()
                    _soft_fur_tuft(body, V(tx, ty, ring_z), sweep, t_len, t_rad, "main")
            for sx, sz_off in ((-0.045, 0.0), (0.0, 0.018), (0.045, 0.0)):
                p_base = V(sx, bc[1] + 0.01, bc[2] + br[2] * 0.76)
                _soft_fur_tuft(body, p_base, V(sx * 0.8, 0.32, 0.92), 0.085 + sz_off, 0.040, "main")

        # Bold triangular dark-lined pig-monkey ears deeply rooted in skull
        body.tag = "body"
        ear_h = 0.175 if is_prime else 0.165
        for side in (1, -1):
            ear_base = (0.165 * side, -0.015, bc[2] + br[2] * 0.54)
            ear_tip = (0.315 * side, 0.025, bc[2] + br[2] * 0.54 + ear_h)
            body.cone(ear_base, ear_tip, (0.084, 0.042), "main", segs=6, r_tip=0.014)
            body.cone(
                (0.172 * side, -0.032, bc[2] + br[2] * 0.54),
                (0.295 * side, 0.008, bc[2] + br[2] * 0.54 + ear_h * 0.84),
                (0.052, 0.024),
                "dark",
                segs=5,
                r_tip=0.008,
            )

    # Muscular fighting arms
    # Mankey: cream upper arm -> dark-brown wrist cuff + dark-brown curled fist
    # Primeape: brown muscular arm -> black iron wrist shackle + cream clenched boxing fist
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh_in = V(br[0] * 0.68 * side, -0.02, bc[2] + 0.04)
        sh = V(br[0] * 0.88 * side, -0.03, bc[2] + 0.04)
        arm_pal = "dark" if is_prime else "main"
        body.sphere(sh, 0.072 if is_prime else 0.060, 0.068 if is_prime else 0.056, 0.068 if is_prime else 0.056, arm_pal, segs=9, rings=5)

        body.tag = tag
        if is_prime:
            el = V((br[0] + 0.14) * side, -0.07, bc[2] + (0.08 if side == 1 else -0.04))
            fa = V((br[0] + 0.16) * side, -0.17, bc[2] + (0.16 if side == 1 else 0.03))
            wr = V((br[0] + 0.11) * side, -0.25, bc[2] + (0.24 if side == 1 else 0.10))
            r_list = [(0.064, 0.060), (0.068, 0.064), (0.054, 0.052), (0.058, 0.056), (0.048, 0.046)]
        else:
            el = V((br[0] + 0.13) * side, -0.07, bc[2] + (0.07 if side == 1 else -0.04))
            fa = V((br[0] + 0.14) * side, -0.16, bc[2] + (0.14 if side == 1 else 0.03))
            wr = V((br[0] + 0.10) * side, -0.23, bc[2] + (0.20 if side == 1 else 0.09))
            r_list = [(0.052, 0.050), (0.054, 0.052), (0.044, 0.042), (0.046, 0.044), (0.038, 0.038)]

        catmull_tube(
            body,
            [sh_in, sh, el, fa, wr],
            r_list,
            segs=9,
            samples=2,
            pal_fn=arm_pal,
            cap_start=arm_pal,
            cap_end=arm_pal,
        )
        fwd = (wr - fa).normalized()
        if is_prime:
            with mat_slot(body, "metal"):
                body.rounded_belt_or_collar(wr - fwd * 0.012, 0.064, 0.064, 0.054, "shackle", "shackle_hi", segs=12)
            with mat_slot(body, "matte"):
                knuckle_fist(body, wr + fwd * 0.048, fwd, V(-side, 0, 0), 0.078, "main", "hi")
        else:
            with mat_slot(body, "matte"):
                body.rounded_belt_or_collar(wr - fwd * 0.010, 0.048, 0.048, 0.038, "dark", "band", segs=10)
                knuckle_fist(body, wr + fwd * 0.040, fwd, V(-side, 0, 0), 0.062, "dark", "band")

    # Muscular legs with bent knees, strong calves, grounded feet + shackles/bands
    leg_z = 0.28 if is_prime else 0.22
    leg_x = 0.165 if is_prime else 0.145
    leg_pal = "dark" if is_prime else "main"
    foot_pal = "main" if is_prime else "dark"
    thigh_r = 0.082 if is_prime else 0.066
    calf_r = 0.062 if is_prime else 0.050
    ank_r = 0.048 if is_prime else 0.038
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((leg_x * 0.86 * side, 0.0, leg_z + 0.03), thigh_r * 1.15, thigh_r * 1.12, thigh_r * 1.05, "main", segs=8, rings=5)
        body.tag = tag
        hip_p = V(leg_x * 0.86 * side, 0.0, leg_z + 0.03)
        thigh_p = V(leg_x * 0.98 * side, -0.025, leg_z * 0.72)
        knee_p = V(leg_x * 1.02 * side, -0.050, leg_z * 0.48)
        calf_p = V(leg_x * 1.00 * side, 0.005, leg_z * 0.28)
        ank_p = V(leg_x * 1.00 * side, -0.015, 0.045)
        catmull_tube(
            body,
            [hip_p, thigh_p, knee_p, calf_p, ank_p],
            [
                (thigh_r * 0.98, thigh_r * 0.95),
                (thigh_r, thigh_r * 0.96),
                (calf_r * 0.95, calf_r * 0.92),
                (calf_r * 1.08, calf_r * 1.04),
                (ank_r, ank_r * 0.95),
            ],
            segs=9,
            samples=2,
            pal_fn=leg_pal,
            cap_start=leg_pal,
            cap_end=leg_pal,
        )
        arched_paw(
            body,
            leg_x * 1.00 * side,
            -0.045,
            0.0,
            0.102 if is_prime else 0.088,
            0.165 if is_prime else 0.145,
            0.052 if is_prime else 0.044,
            foot_pal,
            pal_claw="cuff",
            claw_count=2,
        )
        if is_prime:
            with mat_slot(body, "metal"):
                body.rounded_belt_or_collar((leg_x * 1.00 * side, -0.015, 0.092), 0.062, 0.062, 0.050, "shackle", "shackle_hi", segs=12)
        else:
            with mat_slot(body, "matte"):
                body.rounded_belt_or_collar((leg_x * 1.00 * side, -0.015, 0.078), 0.048, 0.048, 0.036, "dark", "band", segs=10)

    # Long curving brown-tipped monkey tail on Mankey
    body.tag = "tail"
    if not is_prime:
        catmull_tube(
            body,
            [V(0.0, 0.14, 0.34), V(0.02, 0.34, 0.44), V(0.06, 0.48, 0.65), V(0.08, 0.40, 0.80), V(0.04, 0.28, 0.76)],
            [(0.040, 0.040), (0.034, 0.034), (0.028, 0.028), (0.024, 0.024), (0.016, 0.016)],
            segs=8,
            samples=3,
            pal_fn=lambda k, i: "dark" if k >= 8 else "main",
            cap_start="main",
            cap_end="dark",
        )
        tail_a, tail_b = (0.0, 0.14, 0.34), (0.06, 0.40, 0.76)
    else:
        tail_a, tail_b = (0.0, 0.22, 0.40), (0.0, 0.30, 0.40)

    bones = bone_set(
        leg_z,
        bc[2] + br[2],
        bc,
        bc[2] + br[2] + 0.12,
        tail_a,
        tail_b,
        ((br[0] * 0.88, -0.03, bc[2] + 0.04), (br[0] + 0.11, -0.25, bc[2] + (0.24 if is_prime else 0.20))),
        ((-br[0] * 0.88, -0.03, bc[2] + 0.04), (-br[0] - 0.11, -0.25, bc[2] + (0.10 if is_prime else 0.09))),
        ((leg_x * 0.86, 0.0, leg_z + 0.03), (leg_x, -0.05, 0.02)),
        ((-leg_x * 0.86, 0.0, leg_z + 0.03), (-leg_x, -0.05, 0.02)),
        body_y=0.0,
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=bc)


# ======================================================================================
# MACHOP / MACHOKE / MACHAMP
# ======================================================================================
def build_machop_line(spec: dict):
    cid = spec["id"]
    stage = {"machopjoe": 0, "machokejoe": 1, "machampjoe": 2}[cid]
    head_c = (0.0, -0.06, (0.76, 0.94, 1.03)[stage])
    head_r = [(0.155, 0.145, 0.145), (0.175, 0.160, 0.160), (0.185, 0.165, 0.165)][stage]
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"belt": "#22242c", "buckle": "#eab308", "stripe": "#c83838", "trunks": "#1d2028", "crest": "#d8ccb0", "crest_grey": "#cfd4dc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.82, 0.76),
    )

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
        head_c = (0.0, -0.38, 0.80)
        head_r = (0.205, 0.190, 0.190)
        chest_p = V(0.0, -0.24, 0.54)
        mid_p = V(0.0, 0.04, 0.51)
        hip_p = V(0.0, 0.32, 0.50)
        chest_rx, chest_rz = 0.275, 0.245
        mid_rx, mid_rz = 0.210, 0.195
        hip_rx, hip_rz = 0.235, 0.205
        leg_x = 0.205
        front_y = -0.24
        back_y = 0.31
        leg_r = 0.082
    else:
        head_c = (0.0, -0.27, 0.55)
        head_r = (0.180, 0.170, 0.170)
        chest_p = V(0.0, -0.17, 0.35)
        mid_p = V(0.0, 0.03, 0.33)
        hip_p = V(0.0, 0.23, 0.33)
        chest_rx, chest_rz = 0.258, 0.215
        mid_rx, mid_rz = 0.205, 0.185
        hip_rx, hip_rz = 0.222, 0.190
        leg_x = 0.172
        front_y = -0.17
        back_y = 0.22
        leg_r = 0.070

    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"cream": "#f6ecd4", "stripe": "#1e1e26", "nose": "#1b1d24"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.74),
    )

    def fur_lock(base, d_vec, length, width, pal_k="cream", droop=-0.02):
        """3D volumetric sculpted fur lock (tapered catmull_tube) — lush from every angle."""
        b = Vector(base)
        d = Vector(d_vec).normalized()
        p1 = b + d * (length * 0.32) + V(0.0, 0.0, droop * 0.25)
        p2 = b + d * (length * 0.68) + V(0.0, 0.0, droop * 0.65)
        p3 = b + d * length + V(0.0, 0.0, droop)
        catmull_tube(
            body,
            [b, p1, p2, p3],
            [
                (width * 0.68, width * 0.62),
                (width * 0.95, width * 0.88),
                (width * 0.62, width * 0.56),
                (width * 0.16, width * 0.14),
            ],
            segs=7,
            samples=1,
            pal_fn=pal_k,
            cap_start=pal_k,
            cap_end=pal_k,
        )

    # Broad majestic canine torso + arched neck
    body.tag = "body"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [
                chest_p + V(0.0, -0.05, 0.02),
                chest_p,
                mid_p,
                hip_p,
                hip_p + V(0.0, 0.06, -0.02),
            ],
            [
                (chest_rx * 0.74, chest_rz * 0.74),
                (chest_rx, chest_rz),
                (mid_rx, mid_rz),
                (hip_rx, hip_rz),
                (hip_rx * 0.64, hip_rz * 0.64),
            ],
            segs=14,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Smooth muscular neck bridge from broad chest to head
        neck_base = chest_p + V(0.0, -0.03, chest_rz * 0.50)
        neck_mid = neck_base.lerp(Vector(head_c), 0.52) + V(0.0, -0.01, 0.0)
        catmull_tube(
            body,
            [neck_base, neck_mid, Vector(head_c) + V(0.0, 0.02, -head_r[2] * 0.35)],
            [
                (chest_rx * 0.68, chest_rx * 0.64),
                (head_r[0] * 0.76, head_r[1] * 0.72),
                (head_r[0] * 0.70, head_r[1] * 0.66),
            ],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

        # Bold black tiger stripes hugging the flanks, back, and haunches
        stripe_r = 0.024 if is_arc else 0.019
        stripe_specs = [
            (mid_p.y - 0.08, mid_p.z + mid_rz * 0.94, mid_p.z - mid_rz * 0.24, mid_rx * 0.97),
            (mid_p.y + 0.04, mid_p.z + mid_rz * 0.94, mid_p.z - mid_rz * 0.30, mid_rx * 0.96),
            (hip_p.y - 0.04, hip_p.z + hip_rz * 0.92, hip_p.z - hip_rz * 0.36, hip_rx * 0.97),
        ]
        if is_arc:
            stripe_specs.append((hip_p.y + 0.06, hip_p.z + hip_rz * 0.78, hip_p.z - hip_rz * 0.38, hip_rx * 0.88))
        for y_pos, z_top, z_bot, rx_s in stripe_specs:
            for side in (1, -1):
                p_top = V(0.022 * side, y_pos, z_top)
                p_mid = V(rx_s * side, y_pos + 0.016, (z_top + z_bot) * 0.52)
                p_bot = V(rx_s * 0.88 * side, y_pos + 0.032, z_bot)
                catmull_tube(
                    body,
                    [p_top, p_mid, p_bot],
                    [(stripe_r * 0.82, stripe_r * 0.82), (stripe_r * 1.15, stripe_r * 0.95), (stripe_r * 0.65, stripe_r * 0.65)],
                    segs=6,
                    samples=2,
                    pal_fn="stripe",
                    cap_start="stripe",
                    cap_end="stripe",
                )

        # Lush, broad, layered cream-beige chest mane (well below Joe's chin)
        bib_c = chest_p + V(0.0, -chest_rx * 0.50, 0.02)
        if is_arc:
            # Heroic wide plush cream chest cushion + dramatic sweeping wind-blown collar mane
            body.sphere(bib_c + V(0.0, -0.02, -0.01), 0.235, 0.155, 0.175, "cream", segs=12, rings=7)
            body.sphere(bib_c + V(0.0, -0.03, -0.14), 0.165, 0.120, 0.130, "cream", segs=10, rings=6)
            for side in (1, -1):
                body.sphere(bib_c + V(0.165 * side, 0.06, 0.03), 0.145, 0.135, 0.140, "cream", segs=10, rings=6)
                body.sphere(neck_mid + V(0.155 * side, 0.03, -0.01), 0.135, 0.130, 0.125, "cream", segs=10, rings=6)
                fur_lock(bib_c + V(0.07 * side, -0.06, -0.09), V(0.28 * side, -0.26, -0.92), 0.22, 0.076, "cream", droop=-0.02)
                fur_lock(bib_c + V(0.15 * side, 0.00, -0.02), V(0.56 * side, -0.10, -0.82), 0.22, 0.072, "cream", droop=-0.02)
                fur_lock(neck_mid + V(0.16 * side, 0.03, 0.02), V(0.74 * side, 0.36, -0.46), 0.23, 0.068, "cream", droop=-0.015)
                fur_lock(neck_mid + V(0.13 * side, 0.06, 0.07), V(0.56 * side, 0.72, -0.20), 0.21, 0.058, "cream", droop=0.0)
            fur_lock(bib_c + V(0.0, -0.07, -0.13), V(0.0, -0.24, -0.96), 0.23, 0.084, "cream", droop=-0.02)
        else:
            # Growlithe wide fluffy cream chest-mane ruff (cleanly below chin)
            body.sphere(bib_c + V(0.0, -0.02, -0.01), 0.215, 0.135, 0.150, "cream", segs=12, rings=7)
            body.sphere(bib_c + V(0.0, -0.02, -0.10), 0.145, 0.100, 0.108, "cream", segs=10, rings=6)
            for side in (1, -1):
                body.sphere(bib_c + V(0.145 * side, 0.05, 0.02), 0.125, 0.115, 0.118, "cream", segs=10, rings=6)
                fur_lock(bib_c + V(0.08 * side, -0.04, -0.06), V(0.38 * side, -0.22, -0.88), 0.14, 0.058, "cream", droop=-0.015)
                fur_lock(bib_c + V(0.15 * side, 0.04, 0.01), V(0.72 * side, 0.14, -0.62), 0.13, 0.054, "cream", droop=-0.015)
            fur_lock(bib_c + V(0.0, -0.05, -0.10), V(0.0, -0.24, -0.96), 0.15, 0.066, "cream", droop=-0.015)

    # Head: cupped canine ears + lush layered cream head tuft / lion mane
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        # Broad cupped canine ears with warm inner ear
        for side in (1, -1):
            ear_b = V(hx + head_r[0] * 0.62 * side, hy + head_r[1] * 0.06, hz + head_r[2] * 0.48) if is_arc else V(hx + head_r[0] * 0.72 * side, hy + head_r[1] * 0.08, hz + head_r[2] * 0.56)
            ear_m = ear_b + V(0.070 * side, 0.03, 0.070) if is_arc else ear_b + V(0.060 * side, 0.02, 0.045)
            ear_t = ear_b + V(0.125 * side, 0.07, 0.120) if is_arc else ear_b + V(0.100 * side, 0.04, 0.062)
            curved_blade(
                body,
                ear_b,
                ear_m,
                ear_t,
                0.068 if is_arc else 0.058,
                0.052 if is_arc else 0.044,
                0.028,
                "main",
                "main",
                up_hint=V(0, -1, 0),
            )
            curved_blade(
                body,
                ear_b + V(0.010 * side, -0.014, 0.0),
                ear_m + V(0.008 * side, -0.014, 0.0),
                ear_t * 0.94 + ear_b * 0.06 + V(0.0, -0.012, 0.0),
                0.042 if is_arc else 0.035,
                0.030 if is_arc else 0.025,
                0.012,
                "inner",
                "inner",
                up_hint=V(0, -1, 0),
            )

        # Head crest / Arcanine lion mane (swept layered fur locks, clear of ears & face)
        crest_b = V(hx, hy + head_r[1] * 0.08, hz + head_r[2] * 0.88)
        if is_arc:
            # Sleek crown cushion + sweeping backward/outward fur locks so ears poke cleanly out
            body.sphere(crest_b + V(0.0, 0.08, -0.02), 0.145, 0.140, 0.085, "cream", segs=10, rings=6)
            for dx, dy, dz, flen, fw in (
                (0.0, 0.55, 0.84, 0.24, 0.074),
                (0.42, 0.52, 0.72, 0.22, 0.068),
                (-0.42, 0.52, 0.72, 0.22, 0.068),
                (0.75, 0.45, 0.45, 0.20, 0.062),
                (-0.75, 0.45, 0.45, 0.20, 0.062),
                (0.88, 0.35, -0.10, 0.20, 0.064),
                (-0.88, 0.35, -0.10, 0.20, 0.064),
                (0.78, 0.30, -0.45, 0.18, 0.060),
                (-0.78, 0.30, -0.45, 0.18, 0.060),
            ):
                bp = V(hx + dx * head_r[0] * 0.70, hy + head_r[1] * 0.32, hz + dz * head_r[2] * 0.58)
                fur_lock(bp, V(dx, dy, dz), flen, fw, "cream", droop=-0.02)
        else:
            # Growlithe wide swept-back cream pompadour tuft + soft cheek fluff
            body.sphere(crest_b + V(0.0, 0.05, -0.01), 0.118, 0.125, 0.074, "cream", segs=10, rings=6)
            fur_lock(crest_b + V(0.0, -0.01, 0.01), V(0.0, 0.65, 0.75), 0.18, 0.068, "cream", droop=0.01)
            for side in (1, -1):
                fur_lock(crest_b + V(0.060 * side, 0.03, -0.01), V(0.42 * side, 0.64, 0.62), 0.15, 0.054, "cream", droop=0.0)
                body.sphere((hx + head_r[0] * 0.86 * side, hy + 0.04, hz - head_r[2] * 0.20), 0.072, 0.070, 0.066, "cream", segs=8, rings=5)

    # Strong grounded forelegs & hindlegs with muscular shoulder/haunch sockets, paws, claws, stripes, and furry cream leg cuffs
    leg_stripe_r = 0.019 if is_arc else 0.016
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((leg_x * 0.78 * side, front_y + 0.01, chest_p.z + 0.005), leg_r * 1.50, leg_r * 1.75, leg_r * 1.65, "main", segs=10, rings=6)
        body.tag = tag
        body.sphere((leg_x * 0.88 * side, front_y, chest_p.z + 0.015), leg_r * 1.24, leg_r * 1.32, leg_r * 1.28, "main", segs=10, rings=6)
        sh = V(leg_x * 0.86 * side, front_y, chest_p.z + 0.035)
        el = V(leg_x * 1.02 * side, front_y + 0.02, chest_p.z * 0.54)
        wr = V(leg_x * side, front_y - 0.01, 0.045)
        catmull_tube(
            body,
            [sh, el, wr],
            [(leg_r * 1.16, leg_r * 1.10), (leg_r * 0.94, leg_r * 0.90), (leg_r * 0.82, leg_r * 0.80)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Bold black chevron stripe on foreleg
        catmull_tube(
            body,
            [el + V(-leg_r * 0.88 * side, -0.012, 0.024), el + V(0.0, -leg_r * 0.96, -0.022), el + V(leg_r * 0.88 * side, -0.012, 0.024)],
            [(leg_stripe_r * 0.85, leg_stripe_r * 0.85), (leg_stripe_r * 1.1, leg_stripe_r * 1.1), (leg_stripe_r * 0.85, leg_stripe_r * 0.85)],
            segs=5,
            samples=1,
            pal_fn="stripe",
            cap_start="stripe",
            cap_end="stripe",
        )
        arched_paw(body, leg_x * side, front_y - 0.028, 0.0, leg_r * 1.24, leg_r * 1.56, 0.046 if is_arc else 0.042, "main", pal_claw="horn", claw_count=3)
        # Flared furry cream ankle/leg cuffs
        if is_arc:
            cuff_p = wr + V(0.0, 0.03, 0.050)
            body.sphere(cuff_p, 0.084, 0.090, 0.074, "cream", segs=8, rings=5)
            fur_lock(cuff_p + V(0.02 * side, 0.03, 0.01), V(0.28 * side, 0.85, 0.45), 0.19, 0.056, "cream", droop=0.01)
            fur_lock(cuff_p + V(0.0, 0.04, -0.02), V(0.14 * side, 0.92, 0.28), 0.16, 0.048, "cream", droop=0.01)
            fur_lock(cuff_p + V(-0.02 * side, 0.04, 0.02), V(-0.18 * side, 0.82, 0.54), 0.15, 0.044, "cream", droop=0.01)
        else:
            body.sphere(wr + V(0.0, 0.03, 0.02), 0.048, 0.052, 0.046, "cream", segs=8, rings=5)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((leg_x * 0.76 * side, back_y - 0.01, hip_p.z + 0.005), leg_r * 1.58, leg_r * 1.85, leg_r * 1.72, "main", segs=10, rings=6)
        body.tag = tag
        body.sphere((leg_x * 0.86 * side, back_y, hip_p.z + 0.015), leg_r * 1.32, leg_r * 1.44, leg_r * 1.36, "main", segs=10, rings=6)
        hp = V(leg_x * 0.84 * side, back_y, hip_p.z + 0.035)
        kn = V(leg_x * 1.04 * side, back_y - 0.03, hip_p.z * 0.60)
        hk = V(leg_x * side, back_y + 0.05, hip_p.z * 0.30)
        an = V(leg_x * side, back_y + 0.01, 0.045)
        catmull_tube(
            body,
            [hp, kn, hk, an],
            [(leg_r * 1.28, leg_r * 1.22), (leg_r * 0.98, leg_r * 0.94), (leg_r * 0.84, leg_r * 0.82), (leg_r * 0.78, leg_r * 0.76)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Bold black tiger stripe on hindleg haunch
        haunch_c = hp.lerp(kn, 0.45)
        catmull_tube(
            body,
            [haunch_c + V(leg_r * 0.90 * side, -0.04, 0.025), haunch_c + V(leg_r * 0.96 * side, 0.0, 0.0), haunch_c + V(leg_r * 0.80 * side, 0.045, -0.025)],
            [(leg_stripe_r * 0.8, leg_stripe_r * 0.8), (leg_stripe_r * 1.05, leg_stripe_r * 1.05), (leg_stripe_r * 0.75, leg_stripe_r * 0.75)],
            segs=5,
            samples=1,
            pal_fn="stripe",
            cap_start="stripe",
            cap_end="stripe",
        )
        arched_paw(body, leg_x * side, back_y - 0.008, 0.0, leg_r * 1.24, leg_r * 1.56, 0.046 if is_arc else 0.042, "main", pal_claw="horn", claw_count=3)
        if is_arc:
            cuff_h = an + V(0.0, 0.04, 0.060)
            body.sphere(cuff_h, 0.090, 0.098, 0.080, "cream", segs=9, rings=5)
            fur_lock(cuff_h + V(0.02 * side, 0.04, 0.01), V(0.26 * side, 0.84, 0.48), 0.23, 0.064, "cream", droop=0.015)
            fur_lock(cuff_h + V(0.0, 0.05, -0.02), V(0.14 * side, 0.92, 0.30), 0.18, 0.052, "cream", droop=0.01)
            fur_lock(cuff_h + V(-0.02 * side, 0.04, 0.02), V(-0.16 * side, 0.82, 0.56), 0.17, 0.048, "cream", droop=0.01)
        else:
            body.sphere(an + V(0.0, 0.03, 0.02), 0.048, 0.052, 0.046, "cream", segs=8, rings=5)

    # Sweeping fluffy cream tail plume (tapered flame-like fur silhouette, not stacked balls)
    body.tag = "tail"
    tb = hip_p + V(0.0, 0.06, 0.03)
    t_scale = 1.50 if is_arc else 1.12
    t_p1 = tb + V(0.0, 0.14 * t_scale, 0.08 * t_scale)
    t_p2 = tb + V(0.0, 0.24 * t_scale, 0.21 * t_scale)
    t_p3 = tb + V(0.0, 0.18 * t_scale, 0.34 * t_scale)
    catmull_tube(
        body,
        [tb, t_p1, t_p2, t_p3],
        [
            (0.075 * t_scale, 0.075 * t_scale),
            (0.135 * t_scale, 0.130 * t_scale),
            (0.140 * t_scale, 0.135 * t_scale),
            (0.045 * t_scale, 0.045 * t_scale),
        ],
        segs=10,
        samples=2,
        pal_fn="cream",
        cap_start="main",
        cap_end="cream",
    )
    for dx, dy, dz, flen, fw in (
        (0.0, 0.45, 0.88, 0.22 * t_scale, 0.072 * t_scale),
        (0.45, 0.55, 0.70, 0.20 * t_scale, 0.062 * t_scale),
        (-0.45, 0.55, 0.70, 0.20 * t_scale, 0.062 * t_scale),
        (0.0, 0.88, 0.45, 0.20 * t_scale, 0.066 * t_scale),
    ):
        fur_lock(t_p2, V(dx, dy, dz), flen, fw, "cream", droop=-0.015)

    bones = [
        ("Root", None, (0.0, 0.02, hip_p.z * 0.85), (0.0, 0.02, hip_p.z)),
        ("Body", "Root", (0.0, 0.02, hip_p.z), (0.0, chest_p.y, chest_p.z)),
        ("Head", "Body", (0.0, chest_p.y, chest_p.z), (0.0, head_c[1], head_c[2] + head_r[2] + 0.10)),
        ("Tail", "Body", tuple(tb), tuple(tb + V(0.0, 0.24 * t_scale, 0.36 * t_scale))),
        ("Arm.L", "Root", (leg_x, front_y, chest_p.z), (leg_x, front_y, 0.02)),
        ("Arm.R", "Root", (-leg_x, front_y, chest_p.z), (-leg_x, front_y, 0.02)),
        ("Leg.L", "Root", (leg_x, back_y, hip_p.z), (leg_x, back_y, 0.02)),
        ("Leg.R", "Root", (-leg_x, back_y, hip_p.z), (-leg_x, back_y, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quadruped", face_target=head_c)


# ======================================================================================
# KADABRA  (#064 Kadabrajoe)
# ======================================================================================
def build_kadabra(spec: dict):
    head_c = (0.0, -0.05, 0.80)
    head_r = (0.165, 0.155, 0.155)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "crimson": "#c83232",
            "gold_lt": "#f5d75c",
            "brown_dk": "#633d1e",
            "silver": "#dce5ef",
            "silver_hi": "#f4f8fc",
            "claw": "#f0e8d4",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.82, 0.78),
    )

    # Fox-faced head features: tapered lower fox snout, sweeping golden mustaches below Joe's chin,
    # crimson forehead star, and deeply rooted tall pointed fox ears
    body.tag = "head"
    with mat_slot(body, "matte"):
        # Sleek fox muzzle protruding cleanly below Joe's face (zero face clip)
        catmull_tube(
            body,
            [V(0.0, -0.125, 0.708), V(0.0, -0.185, 0.690), V(0.0, -0.238, 0.675)],
            [(0.068, 0.036), (0.044, 0.026), (0.022, 0.016)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="gold_lt",
        )
        body.sphere((0.0, -0.248, 0.680), 0.015, 0.014, 0.012, "brown_dk", segs=6, rings=4)

        # Long drooping golden-yellow mustaches curving downward & outward below Joe's chin
        for side in (1, -1):
            m_pts = [
                V(0.030 * side, -0.175, 0.672),
                V(0.110 * side, -0.195, 0.635),
                V(0.185 * side, -0.175, 0.565),
                V(0.220 * side, -0.135, 0.485),
            ]
            catmull_tube(
                body,
                m_pts,
                [(0.020, 0.016), (0.025, 0.020), (0.018, 0.014), (0.004, 0.004)],
                segs=7,
                samples=2,
                pal_fn=lambda k, total: "main" if k < total // 2 else "gold_lt",
                cap_start="main",
                cap_end="gold_lt",
            )
            # Side cheek fluff tufts clear of Joe's face
            body.cone((0.125 * side, -0.055, 0.765), (0.215 * side, -0.020, 0.750), 0.032, "main", segs=5, r_tip=0.006)

        # Crimson forehead star above Joe's brow
        star_c = V(0.0, -0.168, 0.922)
        body.sphere(star_c, 0.022, 0.012, 0.022, "crimson", segs=8, rings=4)
        for ang_deg in (90, 162, 234, 306, 18):
            rad = math.radians(ang_deg)
            tip = star_c + V(math.cos(rad) * 0.042, -0.002, math.sin(rad) * 0.042)
            body.cone(star_c, tip, 0.014, "crimson", segs=4, r_tip=0.002)

        # Sleek angled pointed fox ears
        for side in (1, -1):
            eb = V(0.095 * side, -0.015, 0.880)
            et = V(0.245 * side, 0.085, 1.080)
            body.cone(eb, et, (0.062, 0.046), "main", segs=6, r_tip=0.008)
            body.cone(eb + V(0.008 * side, -0.016, 0.012), et + V(-0.014 * side, -0.010, -0.035), (0.034, 0.022), "brown_dk", segs=4, r_tip=0.005)

    # Sleek golden torso with sculpted brown armored chest/shoulder plates & strictly symmetric crimson belly zig-zags
    body.tag = "body"
    hip_z = 0.34
    top_z = 0.65
    sh_w = 0.205
    wa_w = 0.122
    mid_z = 0.49
    chest_z = 0.58
    with mat_slot(body, "matte"):
        body.limb(
            [
                ((0.0, 0.01, hip_z), wa_w * 1.02, wa_w * 0.88),
                ((0.0, -0.005, mid_z), wa_w * 1.06, wa_w * 0.92),
                ((0.0, -0.018, chest_z), sh_w * 0.92, sh_w * 0.62),
                ((0.0, -0.025, top_z), sh_w * 0.64, sh_w * 0.46),
            ],
            "main",
            segs=12,
            cap_start="main",
            cap_end="main",
        )
        neck_bridge(body, (0.0, -0.030, top_z - 0.02), sh_w * 0.46, sh_w * 0.38, head_c, (0.8, 0.8, 0.8), "main", segs=10, head_r=head_r)

        # Sculpted brown armored chest plate & broad shoulder pauldrons
        body.sphere((0.0, -0.028, chest_z + 0.015), sh_w * 0.78, sh_w * 0.56, 0.072, "armor", segs=12, rings=6)
        body.sphere((0.0, -0.075, chest_z - 0.010), sh_w * 0.58, 0.068, 0.056, "brown_dk", segs=10, rings=5)
        for side in (1, -1):
            body.sphere((sh_w * 0.90 * side, -0.015, chest_z + 0.030), 0.082, 0.076, 0.064, "armor", segs=9, rings=5)
            body.cone((sh_w * 0.76 * side, -0.015, chest_z + 0.045), (sh_w * 1.24 * side, -0.010, chest_z + 0.075), 0.058, "brown_dk", segs=6, r_tip=0.016)

        # Strictly symmetric crimson belly zig-zag waves seated half-embedded into front belly
        for wz in (0.475, 0.405):
            zig_pts = [
                V(-0.095, -0.085, wz + 0.012),
                V(-0.052, -0.108, wz - 0.016),
                V(0.0, -0.116, wz + 0.016),
                V(0.052, -0.108, wz - 0.016),
                V(0.095, -0.085, wz + 0.012),
            ]
            catmull_tube(
                body,
                zig_pts,
                [(0.011, 0.011)] * 5,
                segs=5,
                samples=1,
                pal_fn="crimson",
                cap_start="crimson",
                cap_end="crimson",
            )

    # Slender golden arms with brown forearm bracers, 3-clawed hands & bigger gleaming silver psychic spoon
    arm_r = 0.048
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh_in = V(sh_w * 0.72 * side, -0.015, chest_z + 0.015)
        sh = V(sh_w * 0.96 * side, -0.020, chest_z + 0.010)
        el = V((sh_w + 0.065) * side, -0.050, chest_z - 0.110)
        fa = V((sh_w + 0.060) * side, -0.145, chest_z - 0.045)
        wr = V((sh_w + 0.050) * side, -0.220, chest_z + 0.035)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_in, sh, el, fa, wr],
                [(arm_r * 1.04, arm_r), (arm_r * 0.96, arm_r * 0.92), (arm_r * 0.78, arm_r * 0.76), (arm_r * 0.96, arm_r * 0.92), (arm_r * 0.68, arm_r * 0.66)],
                segs=8,
                samples=2,
                pal_fn=lambda k, total: "main" if k < total // 2 else "armor",
                cap_start="main",
                cap_end="armor",
            )
            body.sphere(wr, 0.042, 0.044, 0.040, "main", segs=8, rings=5)
            for ci, (dx, dz) in enumerate(((-0.018, 0.022), (0.0, 0.028), (0.018, 0.018))):
                f_base = wr + V(dx * side, -0.022, dz - 0.01)
                body.cone(f_base, f_base + V(0.005 * side, -0.028, 0.010), 0.012, "claw", segs=4, r_tip=0.003)

        # Gleaming silver psychic spoon held angled forward/inward in left hand
        if side == 1:
            with mat_slot(body, "matte"):
                sp_bot = wr + V(0.035, 0.025, -0.11)
                sp_mid = wr + V(0.005, -0.025, 0.01)
                sp_neck = wr + V(-0.045, -0.085, 0.16)
                catmull_tube(
                    body,
                    [sp_bot, sp_mid, sp_neck],
                    [(0.011, 0.011), (0.012, 0.012), (0.015, 0.010)],
                    segs=8,
                    samples=2,
                    pal_fn="silver",
                    cap_start="silver",
                    cap_end="silver_hi",
                )
                bowl_c = sp_neck + V(-0.020, -0.024, 0.075)
                body.sphere(bowl_c, 0.062, 0.024, 0.092, "silver", segs=12, rings=7)
                body.sphere(bowl_c + V(0.0, -0.010, 0.0), 0.046, 0.014, 0.070, "silver_hi", segs=10, rings=5)

    # Slender athletic legs grounded solidly at Z=0
    leg_x = 0.118
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((leg_x * 0.86 * side, 0.005, hip_z + 0.02), 0.076, 0.074, 0.072, "main", segs=8, rings=5)
        body.tag = tag
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [
                    V(leg_x * 0.82 * side, 0.005, hip_z + 0.02),
                    V(leg_x * 1.02 * side, -0.015, hip_z * 0.68),
                    V(leg_x * 1.04 * side, -0.040, hip_z * 0.44),
                    V(leg_x * 1.00 * side, 0.005, hip_z * 0.24),
                    V(leg_x * 0.98 * side, -0.015, 0.042),
                ],
                [(0.074, 0.072), (0.068, 0.066), (0.048, 0.046), (0.054, 0.052), (0.038, 0.036)],
                segs=8,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            arched_paw(body, leg_x * 0.98 * side, -0.032, 0.0, 0.078, 0.145, 0.042, "main", pal_claw="claw", claw_count=2)

    # Huge thick fluffy banded golden-and-brown fox tail rooted deeply in pelvis
    body.tag = "tail"
    with mat_slot(body, "matte"):
        t_pts = [
            V(0.0, 0.04, hip_z + 0.02),
            V(0.0, 0.18, hip_z + 0.04),
            V(0.0, 0.34, hip_z + 0.15),
            V(0.0, 0.48, hip_z + 0.30),
            V(0.0, 0.56, hip_z + 0.46),
        ]

        def _tail_pal(k, total):
            u = k / max(1, total - 1)
            if 0.20 <= u <= 0.46:
                return "armor"
            if u > 0.78:
                return "gold_lt"
            return "main"

        catmull_tube(
            body,
            t_pts,
            [(0.064, 0.064), (0.118, 0.116), (0.148, 0.144), (0.122, 0.118), (0.036, 0.036)],
            segs=10,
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
        (0.0, 0.56, hip_z + 0.46),
        ((sh_w * 0.92, -0.02, chest_z + 0.01), (sh_w + 0.05, -0.22, chest_z + 0.04)),
        ((-sh_w * 0.92, -0.02, chest_z + 0.01), (-sh_w - 0.05, -0.22, chest_z + 0.04)),
        ((leg_x * 0.90, 0.0, hip_z + 0.02), (leg_x * 0.98, -0.04, 0.02)),
        ((-leg_x * 0.90, 0.0, hip_z + 0.02), (-leg_x * 0.98, -0.04, 0.02)),
        body_y=-0.02,
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


CUSTOM_BUILDERS = {
    "growlithejoe": build_growlithe_line,
    "arcaninejoe": build_growlithe_line,
    "poliwagjoe": build_poliwag_line,
    "poliwhirljoe": build_poliwag_line,
    "poliwrathjoe": build_poliwag_line,
    "mankeyjoe": build_mankey_line,
    "primeapejoe": build_mankey_line,
    "machopjoe": build_machop_line,
    "machokejoe": build_machop_line,
    "machampjoe": build_machop_line,
    "kadabrajoe": build_kadabra,
}
