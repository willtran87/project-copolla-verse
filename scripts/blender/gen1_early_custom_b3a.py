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
    ths = belly_thetas(th_b, 22, 6)
    with mat_slot(body, "matte"):
        pole_sphere(body, body_c, body_r, tilt, ths, 44, sp, tag="body")

    # ------------------------------------------------------------------ eye-dome brow bumps (frog eyes) behind face
    hx, hy, hz = head_c
    hr = head_r
    if stage == 1:
        for side in (1, -1):
            body.sphere((hx + 0.150 * side, hy + 0.085, hz + hr[2] * 0.58), 0.068, 0.07, 0.062, blue, segs=8, rings=5)
    if stage == 2:
        # heavy angry brow ridge hugging the forehead just above the face plate (inner ends low, outer ends high)
        def hp(u_deg, v_deg, out):
            u, v = math.radians(u_deg), math.radians(v_deg)
            d = V(math.sin(u) * math.cos(v), -math.cos(u) * math.cos(v), math.sin(v))
            return V(hx + hr[0] * d.x, hy + hr[1] * d.y, hz + hr[2] * d.z) + V(d.x / hr[0], d.y / hr[1], d.z / hr[2]).normalized() * out
        for side in (1, -1):
            pts = [hp(4 * side, 35, 0.020), hp(17 * side, 39, 0.024), hp(33 * side, 45, 0.024), hp(50 * side, 51, 0.014)]
            catmull_tube(body, pts, [(0.028, 0.026), (0.030, 0.028), (0.028, 0.025), (0.014, 0.014)], segs=7, samples=2,
                         pal_fn=shade, cap_start=shade, cap_end=shade, up_hint=V(0, -0.3, 1))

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
            armL = [V(0.41, -0.02, 0.62), V(0.58, -0.07, 0.50), V(0.52, -0.25, 0.54)]
            armR = [mirror(p, -1) for p in armL]
            rad = [(0.130, 0.125), (0.105, 0.100), (0.085, 0.082)]
            g_r = 0.155
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            sh, el, wr = armL if side == 1 else armR
            body.sphere(sh, rad[0][0] * 1.12, rad[0][1] * 1.08, rad[0][1] * 1.04, blue, segs=9, rings=6)
            catmull_tube(body, [sh, el, wr], rad, segs=9, samples=2, pal_fn=blue, cap_start=blue, cap_end=blue)
            if stage == 2:
                body.sphere(el * 0.5 + sh * 0.5 + V(0.0, -0.01, 0.045), 0.090, 0.086, 0.088, blue, segs=8, rings=5)
                body.sphere(el * 0.45 + wr * 0.55 + V(0.0, -0.01, 0.01), 0.088, 0.086, 0.082, blue, segs=8, rings=5)
            fwd = (wr - el).normalized()
            gc = wr + fwd * (g_r * 0.70)
            with mat_slot(body, "matte"):
                body.sphere(gc, g_r * 1.04, g_r * 1.0, g_r * 0.98, white, segs=11, rings=7)
                body.sphere(gc + fwd * (g_r * 0.30) + V(0, 0, g_r * 0.35), g_r * 0.62, g_r * 0.62, g_r * 0.50, white, segs=8, rings=5)
                body.sphere(gc + V(-0.55 * g_r * side, -g_r * 0.1, -g_r * 0.28), g_r * 0.42, g_r * 0.46, g_r * 0.40, "cuff", segs=7, rings=4)
                body.cone(wr - fwd * (g_r * 0.12), wr + fwd * (g_r * 0.46), (g_r * 0.74, g_r * 0.74), "cuff", segs=10, r_tip=g_r * 0.84)
        arm_bones = (
            ((armL[0].x, armL[0].y, armL[0].z), (armL[2].x, armL[2].y, armL[2].z)),
            ((armR[0].x, armR[0].y, armR[0].z), (armR[2].x, armR[2].y, armR[2].z)),
        )

    # ------------------------------------------------------------------ Poliwag tadpole fin tail (stage 0)
    if stage == 0:
        body.tag = "tail"
        ctrl = [
            V(0.0, 0.22, 0.24),
            V(0.0, 0.40, 0.17),
            V(0.06, 0.58, 0.13),
            V(0.20, 0.72, 0.15),
            V(0.38, 0.76, 0.22),
            V(0.54, 0.68, 0.32),
            V(0.62, 0.56, 0.40),
        ]
        widths = [0.050, 0.095, 0.150, 0.185, 0.185, 0.130, 0.014]
        thick = [0.030, 0.020, 0.016, 0.014, 0.013, 0.012, 0.006]
        with mat_slot(body, "gloss"):
            catmull_tube(
                body,
                ctrl,
                [(w, t) for w, t in zip(widths, thick)],
                segs=6,
                samples=3,
                pal_fn=lambda k, i: "fin2" if i in (1, 4) else ("fin_edge" if i in (0, 3) else "fin"),
                cap_start="fin",
                cap_end="fin_edge",
                up_hint=V(0.62, 0.0, 0.78),
            )
            # translucent-looking fin ribs (slightly raised darker ridges)
            rib = core.catmull(ctrl, samples=3)
            catmull_tube(
                body,
                [p + V(0, 0, 0.012) for p in ctrl[1:6]],
                [(0.010, 0.010), (0.012, 0.010), (0.012, 0.010), (0.011, 0.009), (0.008, 0.008)],
                segs=4,
                samples=3,
                pal_fn="fin2",
                cap_start="fin2",
                cap_end="fin2",
            )
        tail_a, tail_b = (0.0, 0.22, 0.24), (0.3, 0.74, 0.20)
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
def build_mankey_line(spec: dict):
    cid = spec["id"]
    is_prime = cid == "primeapejoe"
    bc = (0.0, -0.02, 0.54 if is_prime else 0.43)
    head_c = (0.0, -0.05, 0.55 if is_prime else 0.45)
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
        flush_r=(0.245, 0.215, 0.210) if is_prime else (0.215, 0.190, 0.185),
        flush_scale=(0.76, 0.72),
        flush_tag="body",
        flush_protrude=0.008,
    )
    body.tag = "body"
    br = (0.275, 0.245, 0.245) if is_prime else (0.240, 0.215, 0.210)
    with mat_slot(body, "matte"):
        body.sphere(bc, br[0], br[1], br[2], "main", segs=14, rings=9)
        # Dense layered spiky cream fur silhouette around crown, cheeks, back, and lower ruff (clear of front face)
        for ring_z, ring_r, count, pitch in (
            (bc[2] + br[2] * 0.42, 0.90, 12, 0.18),
            (bc[2] + 0.02, 0.94, 14, 0.04),
            (bc[2] - br[2] * 0.38, 0.88, 12, -0.08),
        ):
            for k in range(count):
                a = 2.0 * math.pi * k / count
                # Keep front face (-Y) clear
                if math.cos(a) < -0.45 and abs(ring_z - head_c[2]) < 0.19:
                    continue
                tx = math.sin(a) * br[0] * ring_r
                ty = bc[1] + math.cos(a) * br[1] * ring_r
                p_base = V(tx, ty, ring_z)
                p_tip = p_base + V(math.sin(a), math.cos(a), pitch).normalized() * (0.145 if is_prime else 0.125)
                body.cone(p_base, p_tip, (0.068, 0.056), "main", segs=5, r_tip=0.010)

        # Crown fur spikes above head
        for sx, sz_off in ((-0.12, 0.0), (-0.04, 0.025), (0.04, 0.025), (0.12, 0.0)):
            p_base = V(sx, bc[1] + 0.02, bc[2] + br[2] * 0.72)
            p_tip = p_base + V(sx * 1.2, 0.16, 0.95).normalized() * (0.135 + sz_off)
            body.cone(p_base, p_tip, (0.066, 0.056), "main", segs=5, r_tip=0.010)

        # Triangular monkey ears (weighted to body so single-piece round body never shears)
        body.tag = "body"
        for side in (1, -1):
            body.cone((0.18 * side, -0.02, bc[2] + 0.14), (0.32 * side, 0.02, bc[2] + 0.29), (0.075, 0.036), "main", segs=5, r_tip=0.012)
            body.cone((0.18 * side, -0.034, bc[2] + 0.14), (0.29 * side, 0.004, bc[2] + 0.26), (0.044, 0.020), "dark", segs=4, r_tip=0.008)

    # Muscular fighting arms: cream upper arm -> dark-brown wrist band + dark-brown paw (Mankey) or tan-brown arm + iron shackle + cream fist (Primeape)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V(br[0] * 0.84 * side, -0.02, bc[2] + 0.06)
        el = V((br[0] + 0.16) * side, -0.08, bc[2] + (0.15 if side == 1 else -0.02))
        wr = V((br[0] + 0.18) * side, -0.22, bc[2] + (0.27 if side == 1 else 0.10))
        arm_pal = "dark" if is_prime else "main"
        body.sphere(sh, 0.064, 0.060, 0.060, arm_pal, segs=8, rings=5)
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.056, 0.054), (0.048, 0.046), (0.044, 0.042)],
            segs=8,
            samples=2,
            pal_fn=arm_pal,
            cap_start=arm_pal,
            cap_end=arm_pal,
        )
        fwd = (wr - el).normalized()
        if is_prime:
            with mat_slot(body, "metal"):
                body.rounded_belt_or_collar(wr - fwd * 0.01, 0.058, 0.058, 0.048, "shackle", "shackle_hi", segs=10)
            knuckle_fist(body, wr + fwd * 0.045, fwd, V(-side, 0, 0), 0.072, "cuff", "cuff")
        else:
            body.rounded_belt_or_collar(wr - fwd * 0.01, 0.052, 0.052, 0.036, "band", "dark", segs=10)
            knuckle_fist(body, wr + fwd * 0.040, fwd, V(-side, 0, 0), 0.062, "dark", "band")

    # Muscular legs: wider athletic stance + dark-brown ankle bands (Mankey) or iron shackle cuffs (Primeape)
    leg_z = 0.27 if is_prime else 0.21
    leg_x = 0.165 if is_prime else 0.150
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        leg_pal = "dark" if is_prime else "main"
        foot_pal = "cuff" if is_prime else "dark"
        biped_leg(body, side, tag, leg_x, leg_z, 0.070, 0.044, leg_pal, foot_pal, pal_claw="cuff", claw_count=2, foot_size=(0.105, 0.16, 0.048))
        if is_prime:
            with mat_slot(body, "metal"):
                body.rounded_belt_or_collar((leg_x * side, -0.02, 0.095), 0.060, 0.060, 0.045, "shackle", "shackle_hi", segs=10)
        else:
            body.rounded_belt_or_collar((leg_x * side, -0.02, 0.080), 0.052, 0.052, 0.034, "band", "dark", segs=10)

    # Curled monkey tail on Mankey
    body.tag = "tail"
    if not is_prime:
        catmull_tube(
            body,
            [V(0.0, 0.18, 0.34), V(0.0, 0.38, 0.44), V(0.04, 0.50, 0.64), V(0.08, 0.42, 0.78), V(0.04, 0.30, 0.74)],
            [(0.038, 0.038), (0.032, 0.032), (0.028, 0.028), (0.024, 0.024), (0.018, 0.018)],
            segs=7,
            samples=3,
            pal_fn=lambda k, i: "hi" if k >= 8 else "dark",
            cap_start="dark",
            cap_end="hi",
        )
        tail_a, tail_b = (0.0, 0.18, 0.34), (0.04, 0.42, 0.74)
    else:
        tail_a, tail_b = (0.0, 0.22, 0.40), (0.0, 0.30, 0.40)

    bones = bone_set(
        leg_z,
        bc[2] + br[2],
        bc,
        bc[2] + br[2] + 0.12,
        tail_a,
        tail_b,
        ((br[0] * 0.84, -0.02, bc[2] + 0.06), (br[0] + 0.18, -0.22, bc[2] + 0.27)),
        ((-br[0] * 0.84, -0.02, bc[2] + 0.06), (-br[0] - 0.18, -0.22, bc[2] + 0.10)),
        ((leg_x, 0.0, leg_z), (leg_x, -0.06, 0.02)),
        ((-leg_x, 0.0, leg_z), (-leg_x, -0.06, 0.02)),
        body_y=0.0,
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=bc)


# ======================================================================================
# MACHOP / MACHOKE / MACHAMP
# ======================================================================================
def build_machop_line(spec: dict):
    cid = spec["id"]
    stage = {"machopjoe": 0, "machokejoe": 1, "machampjoe": 2}[cid]
    head_c = (0.0, -0.06, (0.76, 0.94, 1.02)[stage])
    head_r = [(0.155, 0.145, 0.145), (0.175, 0.160, 0.160), (0.185, 0.165, 0.165)][stage]
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"belt": "#22242c", "buckle": "#eab308", "stripe": "#c83838", "trunks": "#1d2028", "crest": "#d8ccb0"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.82, 0.76),
    )

    # Athletic V-tapered muscular torso with sculpted pecs & rounded shoulders/traps
    body.tag = "body"
    hip_z = (0.29, 0.36, 0.38)[stage]
    top_z = (0.62, 0.78, 0.84)[stage]
    sh_w = (0.20, 0.30, 0.35)[stage]
    wa_w = (0.135, 0.175, 0.195)[stage]
    mid_z = (hip_z + top_z) * 0.52
    chest_z = top_z - (0.08, 0.10, 0.11)[stage]
    with mat_slot(body, "matte"):
        body.limb(
            [
                ((0.0, 0.01, hip_z), wa_w, wa_w * 0.84),
                ((0.0, -0.01, mid_z), (wa_w + sh_w) * 0.50, wa_w * 0.92),
                ((0.0, -0.025, chest_z), sh_w * 0.96, sh_w * 0.68),
                ((0.0, -0.03, top_z), sh_w * 0.68, sh_w * 0.50),
            ],
            "main",
            segs=12,
            cap_start="trunks" if stage >= 1 else "main",
            cap_end="main",
        )
        # Sculpted pectoral slabs on front chest
        for side in (1, -1):
            body.sphere(
                (sh_w * 0.36 * side, -sh_w * 0.46, chest_z - 0.015),
                sh_w * 0.36,
                sh_w * 0.15,
                sh_w * 0.24,
                "main",
                segs=8,
                rings=5,
            )
        # Rounded trapezius into neck
        neck_bridge(body, (0.0, -0.035, top_z - 0.02), sh_w * 0.56, sh_w * 0.42, head_c, (0.8, 0.8, 0.8), "main", segs=10, head_r=head_r)

        # Black trunks + championship belt with gold buckle on Machoke & Machamp
        if stage >= 1:
            body.sphere((0.0, 0.01, hip_z + 0.01), wa_w * 1.06, wa_w * 0.90, 0.085, "trunks", segs=12, rings=6)
            body.rounded_belt_or_collar((0.0, 0.0, hip_z + 0.07), wa_w * 1.12, wa_w * 0.94, 0.072, "belt", "belt", segs=12)
            with mat_slot(body, "metal"):
                body.sphere((0.0, -wa_w * 0.96, hip_z + 0.07), 0.058, 0.028, 0.048, "buckle", segs=8, rings=5)
                for sx in (-0.09, 0.09):
                    body.sphere((sx, -wa_w * 0.84, hip_z + 0.07), 0.018, 0.016, 0.018, "buckle", segs=6, rings=4)

    # Sculpted 3-ridge cream head crests arching front-to-back over crown
    body.tag = "head"
    with mat_slot(body, "matte"):
        for cx, h_scale in ((-0.052, 0.86), (0.0, 1.0), (0.052, 0.86)):
            p0 = V(cx, -head_r[1] * 0.32, head_c[2] + head_r[2] * 0.78)
            p1 = V(cx * 1.06, -head_r[1] * 0.05, head_c[2] + head_r[2] + 0.052 * h_scale)
            p2 = V(cx * 1.12, head_r[1] * 0.45, head_c[2] + head_r[2] + 0.032 * h_scale)
            p3 = V(cx * 1.08, head_r[1] * 0.82, head_c[2] + head_r[2] * 0.55)
            catmull_tube(
                body,
                [p0, p1, p2, p3],
                [(0.020, 0.026), (0.022, 0.036), (0.020, 0.034), (0.014, 0.020)],
                segs=6,
                samples=2,
                pal_fn="crest",
                cap_start="crest",
                cap_end="crest",
                up_hint=V(0, 0, 1),
            )

    # Smooth tapered muscular arms (deltoid -> bicep -> elbow -> forearm -> clenched fist)
    arm_r = (0.062, 0.086, 0.092)[stage]
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh_in = V((sh_w * 0.74) * side, -0.02, chest_z + 0.025)
        sh = V((sh_w + 0.015) * side, -0.025, chest_z + 0.02)
        bi = V((sh_w + 0.11) * side, -0.045, chest_z - 0.05)
        el = V((sh_w + 0.18) * side, -0.065, chest_z - 0.12)
        fa = V((sh_w + 0.17) * side, -0.155, chest_z - 0.05)
        wr = V((sh_w + 0.155) * side, -0.245, chest_z + 0.02)
        catmull_tube(
            body,
            [sh_in, sh, bi, el, fa, wr],
            [
                (arm_r * 1.18, arm_r * 1.08),
                (arm_r * 1.24, arm_r * 1.12),
                (arm_r * 1.04, arm_r * 0.96),
                (arm_r * 0.80, arm_r * 0.76),
                (arm_r * 0.92, arm_r * 0.86),
                (arm_r * 0.66, arm_r * 0.64),
            ],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        fwd = (wr - fa).normalized()
        knuckle_fist(body, wr + fwd * 0.032, fwd, V(-side, 0, 0), arm_r * 0.96, "main", "main")

        # Red arm stripes on Machoke (clearly visible along outer bicep/forearm)
        if stage == 1:
            for t_off, z_off in ((0.28, 0.024), (0.50, 0.0), (0.72, -0.024)):
                sp_a = sh.lerp(el, t_off) + V(0.052 * side, -0.052, z_off)
                sp_b = el.lerp(wr, t_off) + V(0.050 * side, -0.052, z_off)
                catmull_tube(
                    body,
                    [sp_a, sp_b],
                    [(0.015, 0.015), (0.013, 0.013)],
                    segs=5,
                    samples=1,
                    pal_fn="stripe",
                    cap_start="stripe",
                    cap_end="stripe",
                )

        # Second upper pair of clearly separated smooth muscular arms on Machamp
        if stage == 2:
            sh2_in = V((sh_w * 0.62) * side, 0.08, top_z + 0.01)
            sh2 = V((sh_w * 0.86) * side, 0.095, top_z + 0.045)
            bi2 = V((sh_w + 0.14) * side, 0.10, top_z + 0.13)
            el2 = V((sh_w + 0.24) * side, 0.10, top_z + 0.22)
            fa2 = V((sh_w + 0.21) * side, 0.04, top_z + 0.32)
            wr2 = V((sh_w + 0.16) * side, -0.02, top_z + 0.42)
            catmull_tube(
                body,
                [sh2_in, sh2, bi2, el2, fa2, wr2],
                [
                    (arm_r * 1.06, arm_r * 0.98),
                    (arm_r * 1.12, arm_r * 1.02),
                    (arm_r * 0.96, arm_r * 0.90),
                    (arm_r * 0.78, arm_r * 0.74),
                    (arm_r * 0.88, arm_r * 0.84),
                    (arm_r * 0.66, arm_r * 0.64),
                ],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            fwd2 = (wr2 - fa2).normalized()
            knuckle_fist(body, wr2 + fwd2 * 0.032, fwd2, V(-side, 0, 0), arm_r * 0.92, "main", "main")

    # Smooth athletic legs (broad quad thigh -> knee -> muscular calf -> grounded foot)
    leg_x = (0.125, 0.160, 0.180)[stage]
    thigh_r = (0.080, 0.114, 0.124)[stage]
    calf_r = (0.058, 0.082, 0.088)[stage]
    ank_r = (0.044, 0.060, 0.064)[stage]
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hip_p = V(leg_x * 0.84 * side, 0.01, hip_z + 0.02)
        thigh_p = V(leg_x * 1.04 * side, -0.02, hip_z * 0.72)
        knee_p = V(leg_x * 1.06 * side, -0.055, hip_z * 0.48)
        calf_p = V(leg_x * 1.04 * side, 0.005, hip_z * 0.30)
        ank_p = V(leg_x * 1.02 * side, -0.015, 0.045)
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
            0.095 + 0.02 * stage,
            0.16 + 0.03 * stage,
            0.052 + 0.008 * stage,
            "main",
            pal_claw="horn",
            claw_count=2,
        )

    # Tail on Machop
    body.tag = "tail"
    if stage == 0:
        catmull_tube(body, [V(0.0, 0.11, 0.28), V(0.0, 0.28, 0.24), V(0.0, 0.40, 0.30)], [(0.058, 0.055), (0.038, 0.036), (0.014, 0.014)], segs=6, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        tail_a, tail_b = (0.0, 0.11, 0.28), (0.0, 0.40, 0.30)
    else:
        tail_a, tail_b = (0.0, 0.14, hip_z), (0.0, 0.20, hip_z)

    bones = bone_set(
        hip_z,
        top_z,
        head_c,
        head_c[2] + head_r[2] + 0.12,
        tail_a,
        tail_b,
        ((sh_w, -0.02, chest_z + 0.02), (sh_w + 0.16, -0.24, chest_z + 0.02)),
        ((-sh_w, -0.02, chest_z + 0.02), (-sh_w - 0.16, -0.24, chest_z + 0.02)),
        ((leg_x, 0.0, hip_z), (leg_x, -0.06, 0.02)),
        ((-leg_x, 0.0, hip_z), (-leg_x, -0.06, 0.02)),
        body_y=-0.02,
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# ======================================================================================
# GROWLITHE LINE  (Growlithe / Arcanine)
# ======================================================================================
def build_growlithe_line(spec: dict):
    is_arc = spec["id"] == "arcaninejoe"
    if is_arc:
        head_c = (0.0, -0.35, 0.75)
        head_r = (0.195, 0.180, 0.180)
        chest_p = V(0.0, -0.22, 0.51)
        mid_p = V(0.0, 0.03, 0.48)
        hip_p = V(0.0, 0.29, 0.47)
        chest_rx, chest_rz = 0.265, 0.240
        mid_rx, mid_rz = 0.220, 0.205
        hip_rx, hip_rz = 0.235, 0.205
        leg_x = 0.185
        front_y = -0.22
        back_y = 0.28
        leg_r = 0.074
    else:
        head_c = (0.0, -0.26, 0.57)
        head_r = (0.175, 0.165, 0.165)
        chest_p = V(0.0, -0.16, 0.36)
        mid_p = V(0.0, 0.03, 0.34)
        hip_p = V(0.0, 0.22, 0.34)
        chest_rx, chest_rz = 0.220, 0.195
        mid_rx, mid_rz = 0.185, 0.175
        hip_rx, hip_rz = 0.200, 0.175
        leg_x = 0.145
        front_y = -0.16
        back_y = 0.21
        leg_r = 0.062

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
        stripe_r = 0.017 if is_arc else 0.014
        stripe_specs = [
            (mid_p.y - 0.07, mid_p.z + mid_rz * 0.94, mid_p.z - mid_rz * 0.20, mid_rx * 0.96),
            (mid_p.y + 0.05, mid_p.z + mid_rz * 0.94, mid_p.z - mid_rz * 0.28, mid_rx * 0.95),
            (hip_p.y - 0.03, hip_p.z + hip_rz * 0.92, hip_p.z - hip_rz * 0.35, hip_rx * 0.96),
        ]
        if is_arc:
            stripe_specs.append((hip_p.y + 0.04, hip_p.z + hip_rz * 0.76, hip_p.z - hip_rz * 0.36, hip_rx * 0.84))
        for y_pos, z_top, z_bot, rx_s in stripe_specs:
            for side in (1, -1):
                p_top = V(0.025 * side, y_pos, z_top)
                p_mid = V(rx_s * side, y_pos + 0.012, (z_top + z_bot) * 0.52)
                p_bot = V(rx_s * 0.88 * side, y_pos + 0.024, z_bot)
                catmull_tube(
                    body,
                    [p_top, p_mid, p_bot],
                    [(stripe_r * 0.8, stripe_r * 0.8), (stripe_r, stripe_r), (stripe_r * 0.65, stripe_r * 0.65)],
                    segs=6,
                    samples=2,
                    pal_fn="stripe",
                    cap_start="stripe",
                    cap_end="stripe",
                )

        # Lush, broad, layered cream-beige chest mane (well below Joe's chin)
        bib_c = chest_p + V(0.0, -chest_rx * 0.52, 0.03)
        if is_arc:
            # Broad plush cream chest cushion + layered cascading fur locks
            body.sphere(bib_c + V(0.0, -0.02, -0.02), 0.21, 0.145, 0.17, "cream", segs=12, rings=7)
            body.sphere(bib_c + V(0.0, -0.03, -0.14), 0.14, 0.105, 0.12, "cream", segs=10, rings=6)
            for side in (1, -1):
                body.sphere(bib_c + V(0.14 * side, 0.05, 0.04), 0.13, 0.12, 0.13, "cream", segs=10, rings=6)
                fur_lock(bib_c + V(0.05 * side, -0.05, -0.10), V(0.18 * side, -0.30, -0.94), 0.18, 0.068, "cream", droop=-0.02)
                fur_lock(bib_c + V(0.13 * side, 0.01, -0.04), V(0.45 * side, -0.18, -0.86), 0.17, 0.062, "cream", droop=-0.02)
                fur_lock(neck_mid + V(0.15 * side, 0.02, -0.02), V(0.68 * side, 0.25, -0.55), 0.17, 0.060, "cream", droop=-0.02)
            fur_lock(bib_c + V(0.0, -0.06, -0.14), V(0.0, -0.25, -0.96), 0.19, 0.075, "cream", droop=-0.02)
        else:
            # Growlithe broad fluffy cream chest bib (cleanly below chin)
            body.sphere(bib_c + V(0.0, -0.02, -0.01), 0.165, 0.115, 0.135, "cream", segs=12, rings=7)
            body.sphere(bib_c + V(0.0, -0.02, -0.10), 0.110, 0.085, 0.095, "cream", segs=10, rings=6)
            for side in (1, -1):
                body.sphere(bib_c + V(0.105 * side, 0.04, 0.02), 0.105, 0.095, 0.105, "cream", segs=10, rings=6)
                fur_lock(bib_c + V(0.06 * side, -0.03, -0.07), V(0.28 * side, -0.22, -0.92), 0.13, 0.050, "cream", droop=-0.02)
                fur_lock(bib_c + V(0.11 * side, 0.04, 0.01), V(0.62 * side, 0.15, -0.68), 0.12, 0.046, "cream", droop=-0.02)
            fur_lock(bib_c + V(0.0, -0.05, -0.10), V(0.0, -0.22, -0.97), 0.14, 0.056, "cream", droop=-0.02)

    # Head: cupped canine ears + lush layered cream head tuft / lion mane
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        # Broad cupped canine ears with warm inner ear
        for side in (1, -1):
            ear_b = V(hx + head_r[0] * 0.72 * side, hy + head_r[1] * 0.08, hz + head_r[2] * 0.56)
            ear_m = ear_b + V(0.075 * side, 0.03, 0.055) if is_arc else ear_b + V(0.060 * side, 0.02, 0.045)
            ear_t = ear_b + V(0.135 * side, 0.07, 0.085) if is_arc else ear_b + V(0.100 * side, 0.04, 0.062)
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

        # Head crest / Arcanine lion mane (volumetric layered fur puffs, zero face clipping)
        crest_b = V(hx, hy + head_r[1] * 0.05, hz + head_r[2] * 0.88)
        if is_arc:
            # Plush layered cream lion mane encircling crown, cheeks (behind face), and back of head
            body.sphere(crest_b + V(0.0, 0.04, 0.02), 0.145, 0.155, 0.115, "cream", segs=12, rings=7)
            for sx, sy, sz, rx_m, ry_m, rz_m in (
                (0.0, 0.10, 0.08, 0.125, 0.135, 0.105),
                (0.14, 0.05, -0.06, 0.115, 0.120, 0.115),
                (-0.14, 0.05, -0.06, 0.115, 0.120, 0.115),
                (0.17, 0.02, -0.18, 0.110, 0.115, 0.115),
                (-0.17, 0.02, -0.18, 0.110, 0.115, 0.115),
            ):
                body.sphere((hx + sx, hy + sy, hz + head_r[2] * 0.88 + sz), rx_m, ry_m, rz_m, "cream", segs=10, rings=6)
            for dx, dy, dz, flen, fw in (
                (0.0, 0.42, 0.90, 0.19, 0.070),
                (0.40, 0.45, 0.80, 0.17, 0.062),
                (-0.40, 0.45, 0.80, 0.17, 0.062),
                (0.76, 0.35, 0.52, 0.16, 0.058),
                (-0.76, 0.35, 0.52, 0.16, 0.058),
                (0.85, 0.30, -0.05, 0.16, 0.058),
                (-0.85, 0.30, -0.05, 0.16, 0.058),
            ):
                bp = V(hx + dx * head_r[0] * 0.72, hy + head_r[1] * 0.25, hz + dz * head_r[2] * 0.68)
                fur_lock(bp, V(dx, dy, dz), flen, fw, "cream", droop=-0.015)
        else:
            # Growlithe swept-back cream pompadour tuft + soft cheek fluff
            body.sphere(crest_b + V(0.0, 0.03, 0.01), 0.105, 0.125, 0.088, "cream", segs=10, rings=6)
            fur_lock(crest_b + V(0.0, -0.01, 0.02), V(0.0, 0.62, 0.78), 0.16, 0.062, "cream", droop=0.01)
            for side in (1, -1):
                fur_lock(crest_b + V(0.045 * side, 0.03, 0.0), V(0.32 * side, 0.68, 0.65), 0.13, 0.046, "cream", droop=0.0)
                body.sphere((hx + head_r[0] * 0.82 * side, hy + 0.03, hz - head_r[2] * 0.22), 0.068, 0.072, 0.068, "cream", segs=8, rings=5)

    # Strong grounded forelegs & hindlegs with paws, claws, stripes, and furry cream leg cuffs
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V(leg_x * side, front_y, chest_p.z - 0.02)
        el = V(leg_x * 1.02 * side, front_y + 0.02, chest_p.z * 0.54)
        wr = V(leg_x * side, front_y - 0.01, 0.04)
        catmull_tube(
            body,
            [sh, el, wr],
            [(leg_r * 1.15, leg_r * 1.10), (leg_r * 0.94, leg_r * 0.90), (leg_r * 0.80, leg_r * 0.78)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Black chevron stripe on foreleg
        catmull_tube(
            body,
            [el + V(-leg_r * 0.85 * side, -0.01, 0.02), el + V(0.0, -leg_r * 0.95, -0.02), el + V(leg_r * 0.85 * side, -0.01, 0.02)],
            [(0.013, 0.013), (0.015, 0.015), (0.013, 0.013)],
            segs=5,
            samples=1,
            pal_fn="stripe",
            cap_start="stripe",
            cap_end="stripe",
        )
        arched_paw(body, leg_x * side, front_y - 0.025, 0.0, leg_r * 1.14, leg_r * 1.48, 0.042, "main", pal_claw="horn", claw_count=3)
        # Lush furry cream leg cuffs / plumes
        if is_arc:
            body.sphere(el + V(0.0, 0.04, -0.03), 0.068, 0.075, 0.070, "cream", segs=8, rings=5)
            fur_lock(el + V(0.0, 0.05, -0.02), V(0.18 * side, 0.88, 0.42), 0.16, 0.048, "cream", droop=0.01)
            fur_lock(el + V(0.01 * side, 0.04, -0.06), V(0.22 * side, 0.92, 0.25), 0.13, 0.040, "cream", droop=0.01)
        else:
            body.sphere(wr + V(0.0, 0.03, 0.02), 0.046, 0.050, 0.044, "cream", segs=8, rings=5)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hp = V(leg_x * side, back_y, hip_p.z - 0.02)
        kn = V(leg_x * 1.04 * side, back_y - 0.03, hip_p.z * 0.60)
        hk = V(leg_x * side, back_y + 0.05, hip_p.z * 0.30)
        an = V(leg_x * side, back_y + 0.01, 0.04)
        catmull_tube(
            body,
            [hp, kn, hk, an],
            [(leg_r * 1.28, leg_r * 1.22), (leg_r * 0.98, leg_r * 0.94), (leg_r * 0.82, leg_r * 0.80), (leg_r * 0.76, leg_r * 0.74)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        arched_paw(body, leg_x * side, back_y - 0.005, 0.0, leg_r * 1.14, leg_r * 1.48, 0.042, "main", pal_claw="horn", claw_count=3)
        if is_arc:
            body.sphere(hk + V(0.0, 0.05, 0.01), 0.078, 0.088, 0.078, "cream", segs=9, rings=5)
            fur_lock(hk + V(0.0, 0.06, 0.01), V(0.18 * side, 0.85, 0.48), 0.20, 0.058, "cream", droop=0.015)
            fur_lock(hk + V(0.01 * side, 0.05, -0.04), V(0.22 * side, 0.90, 0.32), 0.16, 0.048, "cream", droop=0.01)
        else:
            body.sphere(an + V(0.0, 0.03, 0.02), 0.046, 0.050, 0.044, "cream", segs=8, rings=5)

    # Massive billowing fluffy cream tail
    body.tag = "tail"
    tb = hip_p + V(0.0, 0.06, 0.03)
    t_scale = 1.38 if is_arc else 1.05
    t_p1 = tb + V(0.0, 0.11 * t_scale, 0.08 * t_scale)
    t_p2 = tb + V(0.0, 0.20 * t_scale, 0.22 * t_scale)
    t_p3 = tb + V(0.0, 0.14 * t_scale, 0.34 * t_scale)
    catmull_tube(
        body,
        [tb, t_p1, t_p2, t_p3],
        [
            (0.075 * t_scale, 0.075 * t_scale),
            (0.135 * t_scale, 0.135 * t_scale),
            (0.145 * t_scale, 0.145 * t_scale),
            (0.080 * t_scale, 0.080 * t_scale),
        ],
        segs=10,
        samples=2,
        pal_fn="cream",
        cap_start="main",
        cap_end="cream",
    )
    body.sphere(t_p2, 0.145 * t_scale, 0.155 * t_scale, 0.145 * t_scale, "cream", segs=10, rings=6)
    body.sphere(t_p3 + V(0.0, 0.04 * t_scale, 0.02 * t_scale), 0.115 * t_scale, 0.125 * t_scale, 0.115 * t_scale, "cream", segs=10, rings=6)
    for dx, dy, dz, flen, fw in (
        (0.0, 0.35, 0.92, 0.18 * t_scale, 0.068 * t_scale),
        (0.35, 0.55, 0.76, 0.16 * t_scale, 0.058 * t_scale),
        (-0.35, 0.55, 0.76, 0.16 * t_scale, 0.058 * t_scale),
        (0.0, 0.85, 0.52, 0.17 * t_scale, 0.062 * t_scale),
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
}
