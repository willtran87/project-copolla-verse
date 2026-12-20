"""Dedicated v6 high-detail low-poly builders for early-dex Batch 3b species.

weepinbelljoe, victreebeljoe, tentacooljoe, tentacrueljoe, gravelerjoe, slowpokejoe, slowbrojoe.
Exposes the module-level CUSTOM_BUILDERS dict consumed by `gen1_early_dispatch`.
Framework (scene setup, Joe face, rig, 4 NLA clips, GLB + preview export) is reused read-only
from `gen1_custom_late`.
"""

from __future__ import annotations

import math
import os
import random
import sys

import numpy as np
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
for _p in (PARENT_DIR, SCRIPT_DIR):
    if _p not in sys.path:
        sys.path.insert(0, _p)

from blender import core  # noqa: E402
from blender.gen1_custom_late import (  # noqa: E402
    arched_paw,
    biped_leg,
    catmull_tube,
    curved_blade,
    finish_late_creature,
    mat_slot,
    quad_leg,
    setup_late_creature,
    spiral_ammonite_shell,
)

V = Vector


# --------------------------------------------------------------------------------------
# Shared sculpting helpers
# --------------------------------------------------------------------------------------
def lathe(part, center, axis, profile, pal, segs=14, up_hint=(0, 0, 1), cap_start=None, cap_end=None):
    """Loft rings (axial_offset, rx, ry) about an arbitrary axis; profile may fold back (lips, cups)."""
    c = V(center)
    a = V(axis).normalized()
    u, v = core.ortho_frame(a, V(up_hint))
    rings = [core.axis_ring(c + a * ax, u, v, rx, ry, segs) for ax, rx, ry in profile]
    return part.loft(rings, pal, cap_start=cap_start, cap_end=cap_end)


def loft_tagged(part, rings, pal, tag_fn, cap_start=None, cap_end=None):
    """Loft rings where the bone tag is chosen per ring (tag_fn(k, n) -> tag)."""
    prev = part.tag
    vr = []
    for k, r in enumerate(rings):
        part.tag = tag_fn(k, len(rings))
        vr.append([part.vert(p) for p in r])
    part.tag = prev
    part.skin(vr, pal, closed=True)
    if cap_start:
        part.face(vr[0][::-1], cap_start)
    if cap_end:
        part.face(vr[-1], cap_end)
    return vr


def rock_blob(part, center, radii, pal, rng, segs=7, rings=4, jit=0.16, pal_top=None, yaw=0.0, squash=1.0):
    """Irregular faceted boulder (jittered ellipsoid)."""
    c = V(center)
    rx, ry, rz = radii
    bot = part.vert(c + V((0, 0, -rz * (1.0 + rng.uniform(-jit, jit) * 0.5))))
    top = part.vert(c + V((0, 0, rz * (1.0 + rng.uniform(-jit, jit) * 0.5))))
    rows = []
    for r in range(1, rings):
        phi = -math.pi / 2 + math.pi * r / rings
        cp, sp = math.cos(phi), math.sin(phi)
        row = []
        for s in range(segs):
            th = yaw + 2.0 * math.pi * (s + rng.uniform(-0.18, 0.18)) / segs
            k = 1.0 + rng.uniform(-jit, jit)
            row.append(part.vert(c + V((rx * cp * math.cos(th) * k, ry * cp * math.sin(th) * k, rz * sp * (1.0 + rng.uniform(-jit, jit) * 0.6) * squash))))
        rows.append(row)

    def pal_of(r_idx):
        if pal_top and r_idx >= len(rows) // 2:
            return pal_top
        return pal

    for s in range(segs):
        sn = (s + 1) % segs
        part.face((bot, rows[0][sn], rows[0][s]), pal)
        part.face((rows[-1][s], rows[-1][sn], top), pal_of(len(rows) - 1))
    for r in range(len(rows) - 1):
        a, b = rows[r], rows[r + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            part.face((a[s], a[sn], b[sn], b[s]), pal_of(r))


def veined_leaf(part, ctrl, width, pal_leaf, pal_vein, pal_under=None, up_hint=(0, 0, 1), thick=0.016, droop=0.34, n_veins=3, w_peak=0.42, samples=3, vein_r=0.0065):
    """Broad pointed leaf with arched blade, raised mid-rib and radiating side veins."""
    pal_under = pal_under or pal_leaf
    pts = core.catmull([V(p) for p in ctrl], samples=samples)
    m = len(pts)
    expo = math.log(0.5) / math.log(max(0.05, min(0.95, w_peak)))

    def w_of(t):
        if t > 0.985:
            return 0.008
        base = math.sin(math.pi * (t ** expo)) ** 0.78
        return max(0.012, width * (0.10 + 0.90 * base))

    frames = []
    rings = []
    for i, p in enumerate(pts):
        t = i / (m - 1)
        tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
        u, v = core.ortho_frame(tan, V(up_hint))
        hw = w_of(t) * 0.5
        frames.append((p, u, v, hw))
        d = droop * hw

        def at(s, h):
            return p + u * (s * hw) + v * h

        rings.append([
            at(-1.0, -d),
            at(-0.5, -d * 0.35 + thick * 0.5),
            at(-0.12, thick * 0.90),
            at(0.0, thick * 1.15),
            at(0.12, thick * 0.90),
            at(0.5, -d * 0.35 + thick * 0.5),
            at(1.0, -d),
            at(0.5, -d * 0.40 - thick * 0.45),
            at(0.0, -thick * 0.9),
            at(-0.5, -d * 0.40 - thick * 0.45),
        ])

    def pal_fn(_k, i):
        if i in (2, 3):
            return pal_vein
        if i in (6, 7, 8, 9):
            return pal_under
        return pal_leaf

    part.loft(rings, pal_fn, cap_start=pal_leaf, cap_end=pal_leaf)

    def surf(t, s):
        idx = max(0, min(m - 1, int(round(t * (m - 1)))))
        p, u, v, hw = frames[idx]
        d = droop * hw
        h = float(np.interp(abs(s), [0.0, 0.12, 0.5, 1.0], [thick * 1.15, thick * 0.90, -d * 0.35 + thick * 0.5, -d]))
        return p + u * (s * hw) + v * (h + vein_r * 0.6)

    for j in range(n_veins):
        t0 = 0.16 + 0.60 * j / max(1, n_veins)
        for side in (-1.0, 1.0):
            t1 = min(0.93, t0 + 0.20)
            pa = surf(t0, 0.0)
            pb = surf((t0 + t1) * 0.5, side * 0.45)
            pc = surf(t1, side * 0.84)
            catmull_tube(part, [pa, pb, pc], [(vein_r, vein_r), (vein_r * 0.85, vein_r * 0.85), (vein_r * 0.4, vein_r * 0.4)], segs=4, samples=2, pal_fn=pal_vein, cap_start=pal_vein, cap_end=pal_vein)


def ribbon(part, ctrl, w0, w1, thick, pal, tag=None, up_hint=(0, -1, 0), cap_pal=None, pal_fn=None, samples=3):
    """Flat ribbon tentacle: wide (u) x thin (v) tube tapering from w0 to w1 along ctrl path."""
    n = len(ctrl)
    rad = []
    for i in range(n):
        t = i / max(1, n - 1)
        w = w0 + (w1 - w0) * t
        rad.append((max(0.004, w * 0.5), max(0.003, thick * 0.5 * (1.0 - 0.45 * t))))
    if tag:
        part.tag = tag
    return catmull_tube(part, ctrl, rad, segs=6, samples=samples, pal_fn=pal_fn or pal, cap_start=cap_pal or pal, cap_end=cap_pal or pal, up_hint=V(up_hint))


def faceted_gem(part, center, rx, ry, rz, pal, pal_base=None, segs=8, rings=5):
    """Faceted ruby dome/orb with an optional dark setting collar."""
    c = V(center)
    with mat_slot(part, "gloss"):
        part.sphere(c, rx, ry, rz, pal, segs=segs, rings=rings)
    if pal_base:
        with mat_slot(part, "matte"):
            part.sphere(c + V((0, 0, -rz * 0.55)), rx * 1.05, ry * 1.05, rz * 0.50, pal_base, segs=segs, rings=3)


def wave_path(p0, drop, out_dir, side_dir, amp, phase, curl, n=7, floor=0.012):
    pts = []
    p0 = V(p0)
    for i in range(n):
        t = i / (n - 1)
        p = p0 + V((0, 0, -drop * t)) + V(out_dir) * (curl * t * t) + V(side_dir) * (amp * math.sin(phase + 4.6 * t) * min(1.0, t * 2.5))
        p.z = max(floor, p.z)
        pts.append(p)
    return pts


# --------------------------------------------------------------------------------------
# Bellsprout, Weepinbell, Victreebel
# --------------------------------------------------------------------------------------
def build_bellsprout_v6(spec: dict):
    head_c = (0.0, -0.065, 0.745)
    head_r = (0.215, 0.205, 0.208)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "maw": "#24121b",
            "vein": "#9bd878",
            "under": "#347c38",
            "stem_grn": "#72943a",
            "stem_root": "#866838",
            "lip": "#eba2b2",
            "coral_hi": "#f4bcc8",
            "coral_dk": "#cc7187",
            "leaf": "#4db64e",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="hi",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
    )
    # Plump tilted Gen-1 golden-yellow bell-bulb head flowing smoothly into flared coral-pink trumpet mouth
    body.tag = "head"
    with mat_slot(body, "matte"):
        # Unified sloped upper-back bulb crown seated deeply into the skull (seamless 3/4 bell silhouette)
        crown_pts = [
            V((0.0, -0.055, 0.720)),
            V((0.0, -0.010, 0.785)),
            V((0.0, 0.045, 0.848)),
            V((0.0, 0.088, 0.902)),
            V((0.0, 0.112, 0.938)),
        ]
        catmull_tube(
            body,
            crown_pts,
            [(0.206, 0.200), (0.198, 0.194), (0.172, 0.168), (0.120, 0.118), (0.052, 0.052)],
            segs=16,
            samples=2,
            pal_fn="hi",
            cap_start="hi",
            cap_end="hi",
            up_hint=V((1.0, 0.0, 0.0)),
        )
        # Tapered lower cheek-to-trumpet throat cleanly blending from skull to mouth
        throat_pts = [
            V((0.0, -0.068, 0.720)),
            V((0.0, -0.108, 0.635)),
            V((0.0, -0.155, 0.570)),
            V((0.0, -0.196, 0.530)),
        ]
        catmull_tube(
            body,
            throat_pts,
            [(0.198, 0.190), (0.162, 0.156), (0.122, 0.118), (0.086, 0.084)],
            segs=16,
            samples=3,
            pal_fn="hi",
            cap_start="hi",
            cap_end="hi",
            up_hint=V((1.0, 0.0, 0.0)),
        )

    # Thick sculpted 3-tone coral-pink flared trumpet mouth lip tucked cleanly below Joe's chin
    mc = V((0.0, -0.218, 0.514))
    axis = V((0.0, -1.0, -0.34))
    prof = [
        (-0.075, 0.082, 0.080),
        (-0.025, 0.076, 0.074),
        (0.014, 0.098, 0.096),
        (0.044, 0.120, 0.118),
        (0.068, 0.124, 0.122),
        (0.076, 0.106, 0.104),
        (0.064, 0.082, 0.080),
        (0.036, 0.060, 0.058),
        (0.002, 0.044, 0.042),
    ]
    band_pal = ["hi", "coral_dk", "lip", "coral_hi", "lip", "coral_dk", "maw", "maw"]
    with mat_slot(body, "matte"):
        lathe(body, mc, axis, prof, lambda k, _i: band_pal[k], segs=18, cap_start="hi", cap_end="maw")

    # Graceful S-curved sculpted olive-green vine stem rising from sturdy root junction into bell calyx
    body.tag = "body"
    stem_pts = [
        V((0.0, 0.040, 0.078)),
        V((0.0, 0.125, 0.185)),
        V((0.0, 0.110, 0.345)),
        V((0.0, -0.015, 0.500)),
        V((0.0, -0.045, 0.635)),
    ]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            stem_pts,
            [(0.044, 0.042), (0.035, 0.034), (0.036, 0.035), (0.032, 0.031), (0.040, 0.038)],
            segs=10,
            samples=4,
            pal_fn="stem_grn",
            cap_start="stem_grn",
            cap_end="stem_grn",
        )
        # Sculpted calyx collar where stem enters the yellow bell-bulb + leaf-arm stem node collar
        body.sphere((0.0, -0.040, 0.612), 0.058, 0.056, 0.048, "stem_grn", segs=10, rings=5)
        body.sphere((0.0, 0.110, 0.345), 0.050, 0.048, 0.050, "stem_grn", segs=10, rings=5)
        body.sphere((0.0, 0.040, 0.080), 0.048, 0.046, 0.044, "stem_grn", segs=9, rings=5)

    # Two expressive lush angled veined green leaf-arms cleanly seated into mid-stem
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        ctrl = [
            (0.016 * side, 0.110, 0.345),
            (0.165 * side, 0.060, 0.420),
            (0.355 * side, -0.020, 0.450),
            (0.515 * side, -0.085, 0.365),
        ]
        with mat_slot(body, "matte"):
            veined_leaf(
                body,
                ctrl,
                0.40,
                "leaf",
                "vein",
                "under",
                up_hint=(0.16 * side, -0.46, 0.88),
                thick=0.018,
                droop=0.38,
                n_veins=4,
                w_peak=0.46,
            )
            catmull_tube(
                body,
                ctrl[:3],
                [(0.022, 0.018), (0.016, 0.014), (0.010, 0.009)],
                segs=6,
                samples=2,
                pal_fn="stem_grn",
                cap_start="stem_grn",
                cap_end="vein",
            )

    # Sturdy split brown-green twin root-legs planted firmly on the ground (clean green-to-brown transition)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            main_root = [
                V((0.012 * side, 0.040, 0.082)),
                V((0.085 * side, 0.015, 0.072)),
                V((0.155 * side, -0.035, 0.032)),
                V((0.225 * side, -0.075, 0.012)),
            ]
            catmull_tube(
                body,
                main_root,
                [(0.035, 0.033), (0.028, 0.026), (0.021, 0.019), (0.014, 0.013)],
                segs=8,
                samples=3,
                pal_fn=lambda k, _i: "stem_grn" if k <= 3 else "stem_root",
                cap_start="stem_grn",
                cap_end="stem_root",
            )
            body.sphere(main_root[-1] + V((0.0, 0.0, -0.002)), 0.013, 0.013, 0.010, "stem_root", segs=6, rings=3)
            # Split twin root toes branching cleanly at the ankle
            for toe_end in (
                V((0.215 * side, 0.030, 0.010)),
                V((0.265 * side, -0.095, 0.010)),
            ):
                toe_path = [V((0.145 * side, -0.028, 0.034)), (V((0.145 * side, -0.028, 0.034)) + toe_end) * 0.5 + V((0, 0, 0.005)), toe_end]
                catmull_tube(
                    body,
                    toe_path,
                    [(0.017, 0.016), (0.013, 0.012), (0.009, 0.008)],
                    segs=7,
                    samples=2,
                    pal_fn="stem_root",
                    cap_start="stem_root",
                    cap_end="stem_root",
                )
                body.sphere(toe_end + V((0.0, 0.0, -0.002)), 0.009, 0.009, 0.008, "stem_root", segs=6, rings=3)

    # Small rear stabilizer root spur weighted to Tail bone
    body.tag = "tail"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [V((0.0, 0.048, 0.080)), V((0.0, 0.125, 0.036)), V((0.0, 0.185, 0.012))],
            [(0.024, 0.022), (0.016, 0.015), (0.010, 0.009)],
            segs=7,
            samples=2,
            pal_fn="stem_root",
            cap_start="stem_root",
            cap_end="stem_root",
        )

    bones = [
        ("Root", None, (0.0, 0.04, 0.05), (0.0, 0.06, 0.16)),
        ("Body", "Root", (0.0, 0.06, 0.16), (0.0, 0.02, 0.54)),
        ("Head", "Body", (0.0, 0.02, 0.54), (0.0, -0.05, 0.94)),
        ("Tail", "Root", (0.0, 0.05, 0.08), (0.0, 0.18, 0.02)),
        ("Arm.L", "Body", (0.016, 0.110, 0.345), (0.51, -0.08, 0.36)),
        ("Arm.R", "Body", (-0.016, 0.110, 0.345), (-0.51, -0.08, 0.36)),
        ("Leg.L", "Root", (0.015, 0.04, 0.08), (0.22, -0.07, 0.01)),
        ("Leg.R", "Root", (-0.015, 0.04, 0.08), (-0.22, -0.07, 0.01)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=head_c)


def build_pitcher_v6(spec: dict):
    is_v = spec["id"] == "victreebeljoe"
    if is_v:
        head_c = (0.0, -0.115, 0.425)
        head_r = (0.225, 0.225, 0.205)
    else:
        head_c = (0.0, -0.062, 0.585)
        head_r = (0.208, 0.194, 0.198)
    hx, hy, hz = head_c
    pal_extra = {
        "maw": "#2e1022",
        "vein": "#9bd277",
        "fang": "#f4f1e4",
        "under": "#3b8a40",
        "stem": "#8f6b3e",
        "stem_grn": "#658f38",
        "spot": "#8da62c",
        "lip": "#eba2b2",
        "coral_hi": "#f4bcc8",
        "coral_dk": "#cc7187",
        "horn": "#9c7a38",
        "leaf": "#52b850",
        "wing": "#52b850",
    }
    if is_v:
        pal_extra.update({"burgundy": "#ad3c62", "burgundy_hi": "#d96588"})
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra=pal_extra,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    # ---- Lush smooth pear-shaped pitcher body (Victreebel) / plump hanging bell-pitcher (Weepinbell)
    segs = 22 if is_v else 20
    if is_v:
        keys = [
            (0.05, 0.05, 0.17, 0.16, 0.17),
            (0.13, 0.04, 0.34, 0.30, 0.32),
            (0.25, 0.01, 0.40, 0.34, 0.36),
            (0.37, -0.02, 0.36, 0.30, 0.32),
            (0.49, -0.03, 0.29, 0.24, 0.26),
            (0.60, -0.02, 0.24, 0.21, 0.22),
            (0.71, -0.01, 0.23, 0.21, 0.21),
            (0.82, 0.00, 0.26, 0.24, 0.23),
        ]
    else:
        keys = [
            (0.045, 0.04, 0.11, 0.10, 0.11),
            (0.090, 0.03, 0.21, 0.18, 0.20),
            (0.165, 0.01, 0.29, 0.23, 0.27),
            (0.265, -0.01, 0.33, 0.248, 0.30),
            (0.385, -0.02, 0.32, 0.235, 0.28),
            (0.505, -0.02, 0.28, 0.21, 0.25),
            (0.615, -0.02, 0.23, 0.18, 0.21),
            (0.705, -0.01, 0.17, 0.14, 0.17),
            (0.765, 0.00, 0.10, 0.09, 0.10),
        ]
    sec = core.Sec(keys, pf=1.0, pb=1.0)
    zs = [k[0] for k in keys]
    tag_split = 0.30 if is_v else 0.38

    def bell_tag(k, n):
        return "body" if zs[min(k, len(zs) - 1)] < tag_split else "head"

    with mat_slot(body, "matte"):
        loft_tagged(body, [sec.ring(z, segs) for z in zs], "main", bell_tag, cap_start="main", cap_end="main")

    # ---- Wide smoothly flared pink-rimmed mouth (Victreebel) / wide rounded coral-pink lower pitcher rim (Weepinbell)
    body.tag = "head"
    if is_v:
        mc = V((0.0, -0.02, 0.815))
        axis = V((0.0, -0.82, 0.58))
        lip_r = (0.335, 0.265)
    else:
        mc = V((0.0, -0.254, 0.262))
        axis = V((0.0, -0.94, -0.34))
        lip_r = (0.198, 0.142)
    a_n = axis.normalized()
    lrx, lry = lip_r
    if is_v:
        prof = [
            (-0.070, lrx * 0.72, lry * 0.74),
            (-0.010, lrx * 0.82, lry * 0.84),
            (0.042, lrx * 0.96, lry * 0.98),
            (0.088, lrx * 1.08, lry * 1.08),
            (0.115, lrx * 1.10, lry * 1.10),
            (0.122, lrx * 0.96, lry * 0.96),
            (0.100, lrx * 0.80, lry * 0.80),
            (0.055, lrx * 0.66, lry * 0.66),
            (0.010, lrx * 0.56, lry * 0.56),
        ]
    else:
        prof = [
            (-0.055, lrx * 0.76, lry * 0.76),
            (0.000, lrx * 0.86, lry * 0.86),
            (0.032, lrx * 0.98, lry * 0.98),
            (0.062, lrx * 1.08, lry * 1.08),
            (0.080, lrx * 1.06, lry * 1.06),
            (0.082, lrx * 0.92, lry * 0.92),
            (0.064, lrx * 0.78, lry * 0.78),
            (0.040, lrx * 0.64, lry * 0.64),
            (0.024, lrx * 0.46, lry * 0.46),
        ]
    if is_v:
        band_pal = ["main", "burgundy", "burgundy", "burgundy_hi", "burgundy", "maw", "maw", "maw"]
    else:
        band_pal = ["main", "coral_dk", "lip", "coral_hi", "lip", "coral_dk", "maw", "maw"]
    lathe(body, mc, axis, prof, lambda k, _i: band_pal[k], segs=22 if is_v else 20, cap_start="main", cap_end="maw")
    u_ax, v_ax = core.ortho_frame(a_n, V((0, 0, 1)))
    with mat_slot(body, "matte"):
        if is_v:
            body.sphere(mc + a_n * 0.025 + V((0, 0, -0.01)), lrx * 0.44, lry * 0.28, lry * 0.28, "burgundy_hi", segs=8, rings=4)
        else:
            # Subtle recessed pink tongue tucked cleanly into lower maw
            body.sphere(mc + a_n * 0.036 + V((0, 0, -0.045)), lrx * 0.34, lry * 0.22, lry * 0.16, "lip", segs=8, rings=4)
    if is_v:
        for i in (-1, 1):
            ang = math.pi * (0.5 + 0.24 * i)
            bp = mc + a_n * 0.085 + u_ax * (lrx * 0.78 * math.cos(ang)) + v_ax * (lry * 0.78 * math.sin(ang))
            tp = bp + a_n * (0.01) - (u_ax * math.cos(ang) * lrx + v_ax * math.sin(ang) * lry).normalized() * 0.065
            with mat_slot(body, "gloss"):
                body.cone(bp, tp, 0.022, "fang", segs=5)

    # ---- Darker-olive freckles/spots on the bell (clean flush elliptical patches matching Victreebel craft)
    if is_v:
        spot_specs = [
            (-0.98, 0.26, 0.042), (0.98, 0.26, 0.042),
            (-1.85, 0.20, 0.042), (1.85, 0.20, 0.042),
            (-2.45, 0.35, 0.042), (2.45, 0.35, 0.042),
            (-0.68, 0.14, 0.042), (0.68, 0.14, 0.042),
            (-1.35, 0.54, 0.042), (1.35, 0.54, 0.042),
            (-2.75, 0.64, 0.042), (2.75, 0.64, 0.042),
            (-1.90, 0.70, 0.042), (1.90, 0.70, 0.042),
            (3.14, 0.26, 0.042), (3.14, 0.74, 0.042),
        ]
        for ang, zz, rad in spot_specs:
            cy, rx, ryf, ryb = sec.at(zz)
            px = rx * math.sin(ang)
            py = cy + (ryf if math.cos(ang) < 0 else ryb) * math.cos(ang)
            nrm = V((px, py - cy, 0.0))
            nrm = nrm.normalized() if nrm.length > 1e-5 else V((0, -1, 0))
            pos = V((px, py, zz)) - nrm * 0.024
            body.tag = "body" if zz < tag_split else "head"
            with mat_slot(body, "matte"):
                body.sphere(pos, rad, 0.018, 0.036, "spot", segs=8, rings=4)
    else:
        # Clean flush lofted spots along sides & back (ang=0 is +Y back; clear of front face & mouth)
        patch_specs = [
            (-0.85, 0.22, 0.062), (0.85, 0.22, 0.062),
            (-1.45, 0.30, 0.058), (1.45, 0.30, 0.058),
            (-1.95, 0.16, 0.054), (1.95, 0.16, 0.054),
            (-1.35, 0.52, 0.050), (1.35, 0.52, 0.050),
            (0.0, 0.26, 0.068), (0.0, 0.54, 0.058),
        ]
        for ang, zz, rad in patch_specs:
            cy, rx, ryf, ryb = sec.at(zz)
            px = rx * math.sin(ang)
            py = cy + (ryf if math.cos(ang) < 0 else ryb) * math.cos(ang)
            nrm = V((px, py - cy, 0.0))
            nrm = nrm.normalized() if nrm.length > 1e-5 else V((0, 1, 0))
            pos = V((px, py, zz)) - nrm * 0.020
            body.tag = "body" if zz < tag_split else "head"
            u_p = V((-nrm.y, nrm.x, 0.0)).normalized()
            v_p = V((0.0, 0.0, 1.0))
            ring_a = [pos - nrm * 0.014 + u_p * (rad * math.cos(a)) + v_p * (rad * 0.85 * math.sin(a)) for a in [2.0 * math.pi * k / 8.0 for k in range(8)]]
            ring_b = [pos + nrm * 0.008 + u_p * (rad * 0.78 * math.cos(a)) + v_p * (rad * 0.68 * math.sin(a)) for a in [2.0 * math.pi * k / 8.0 for k in range(8)]]
            with mat_slot(body, "matte"):
                body.loft([ring_a, ring_b], "spot", closed=True, cap_start="spot", cap_end="spot")

    # ---- Top: smooth arched brown-green vine hook (Weepinbell) / arching spotted canopy leaf-lid (Victreebel)
    if not is_v:
        body.tag = "tail"
        stem = [
            (0.0, 0.00, 0.745),
            (0.01, 0.03, 0.885),
            (0.04, 0.11, 0.990),
            (0.09, 0.19, 0.985),
            (0.11, 0.21, 0.905),
            (0.07, 0.15, 0.850),
        ]
        rad = [(0.044, 0.044), (0.034, 0.034), (0.027, 0.027), (0.021, 0.021), (0.015, 0.015), (0.009, 0.009)]
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                stem,
                rad,
                segs=9,
                samples=4,
                pal_fn=lambda k, _i: "stem_grn" if k <= 4 else "stem",
                cap_start="stem_grn",
                cap_end="stem",
            )
            # Clean green calyx collar seated smoothly into crown
            lathe(
                body,
                (0.0, 0.0, 0.750),
                (0, 0, 1),
                [(-0.022, 0.105, 0.098), (0.0, 0.115, 0.106), (0.024, 0.072, 0.068), (0.048, 0.044, 0.044)],
                "under",
                segs=12,
                cap_start="under",
                cap_end="stem_grn",
            )
    else:
        body.tag = "head"
        with mat_slot(body, "matte"):
            # Big arching spotted green canopy leaf-lid gracefully overhanging the crown
            veined_leaf(
                body,
                [(0.0, 0.12, 1.02), (0.0, -0.02, 1.13), (0.0, -0.22, 1.12), (0.0, -0.40, 0.98), (0.0, -0.50, 0.84)],
                0.74, "leaf", "vein", "under", up_hint=(0, -0.40, 1), thick=0.024, droop=0.52, n_veins=5, w_peak=0.40,
            )
            for side in (1, -1):
                veined_leaf(
                    body,
                    [(0.11 * side, 0.10, 1.02), (0.25 * side, -0.01, 1.10), (0.33 * side, -0.16, 1.08), (0.30 * side, -0.32, 0.95)],
                    0.34, "leaf", "vein", "under", up_hint=(0.35 * side, -0.25, 1), thick=0.018, droop=0.46, n_veins=3, w_peak=0.44,
                )
            # Olive spots on the canopy leaf-lid
            for sx, sy, sz in ((-0.12, -0.12, 1.12), (0.12, -0.12, 1.12), (-0.18, -0.28, 1.04), (0.18, -0.28, 1.04), (0.0, -0.24, 1.11)):
                body.sphere((sx, sy, sz), 0.036, 0.036, 0.016, "spot", segs=8, rings=4)
            # Deeply seated collar + arching stem connecting pitcher back to leaf-lid petiole
            body.sphere((0.0, 0.18, 0.72), 0.058, 0.058, 0.054, "under", segs=8, rings=4)
            stem = [(0.0, 0.18, 0.72), (0.0, 0.25, 0.92), (0.0, 0.16, 1.10), (0.0, 0.02, 1.14), (0.0, -0.08, 1.08)]
            rad = [(0.042, 0.042), (0.034, 0.034), (0.028, 0.028), (0.024, 0.024), (0.016, 0.016)]
            catmull_tube(body, stem, rad, segs=8, samples=4, pal_fn="stem", cap_start="stem", cap_end="stem")

    # ---- Two big lush organically curving side leaf-wings solidly rooted into the sides
    if is_v:
        leaf_specs = [
            ([(0.24, 0.01, 0.30), (0.48, -0.02, 0.42), (0.72, -0.02, 0.60), (0.90, 0.02, 0.72)], 0.60, (0.22, -1.0, 0.38)),
        ]
    else:
        leaf_specs = [
            ([(0.23, 0.01, 0.45), (0.45, 0.03, 0.49), (0.68, 0.06, 0.45), (0.85, 0.08, 0.35)], 0.40, (0.14, -0.78, 0.62)),
        ]
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body" if is_v else "head"
        with mat_slot(body, "matte"):
            collar_p = (0.27 * side, 0.01, 0.30) if is_v else (0.24 * side, 0.01, 0.45)
            body.sphere(collar_p, 0.068 if is_v else 0.056, 0.064 if is_v else 0.054, 0.064 if is_v else 0.054, "under", segs=8, rings=5)
        body.tag = tag
        for ctrl, wd, upv in leaf_specs:
            c2 = [(p[0] * side, p[1], p[2]) for p in ctrl]
            with mat_slot(body, "matte"):
                veined_leaf(body, c2, wd, "leaf", "vein", "under", up_hint=(upv[0] * side, upv[1], upv[2]), thick=0.019, droop=0.40, n_veins=5 if is_v else 4, w_peak=0.42)
                catmull_tube(body, c2, [(0.024, 0.020), (0.018, 0.015), (0.012, 0.010), (0.006, 0.006)], segs=6, samples=2, pal_fn="vein", cap_start="vein", cap_end="vein")

    # ---- Victreebel long elegant curling vine-tendril tail with a little leaf tip (strictly L/R symmetric in X)
    if is_v:
        body.tag = "tail"
        body.sphere((0.0, 0.25, 0.18), 0.058, 0.058, 0.054, "under", segs=8, rings=4)
        vine = [(0.0, 0.25, 0.18), (0.0, 0.48, 0.14), (0.0, 0.64, 0.25), (0.0, 0.60, 0.43), (0.0, 0.46, 0.52), (0.0, 0.52, 0.63)]
        rad = [(0.038, 0.038), (0.032, 0.032), (0.026, 0.026), (0.021, 0.021), (0.017, 0.017), (0.012, 0.012)]
        with mat_slot(body, "matte"):
            catmull_tube(body, vine, rad, segs=8, samples=4, pal_fn="stem", cap_start="stem", cap_end="stem")
            tip = V(vine[-1])
            veined_leaf(body, [tip, tip + V((0.0, -0.02, 0.10)), tip + V((0.0, -0.05, 0.22))], 0.19, "leaf", "vein", "under", up_hint=(0, -1, 0.3), thick=0.014, droop=0.28, n_veins=3)

    top_z = 0.90 if is_v else 0.84
    bones = [
        ("Root", None, (0.0, 0.0, 0.06), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.0, 0.28), (0.0, 0.0, hz)),
        ("Head", "Body", (0.0, hy, hz), (0.0, hy, top_z)),
        ("Tail", "Body", (0.0, 0.25, 0.18) if is_v else (0.0, 0.0, 0.76), (0.0, 0.42, 0.36) if is_v else (0.0, 0.22, 0.94)),
        ("Arm.L", "Body", (0.24, 0.01, 0.45), (0.76, 0.07, 0.28)),
        ("Arm.R", "Body", (-0.24, 0.01, 0.45), (-0.76, 0.07, 0.28)),
        ("Leg.L", "Root", (0.12, 0.0, 0.14), (0.12, -0.04, 0.05)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.14), (-0.12, -0.04, 0.05)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=head_c, hover_z=0.06)


def build_victreebel(spec: dict):
    """Dedicated Gen-1 Victreebel (#071): sinuous chartreuse-yellow pitcher, glossy crimson-pink flared lip, veined emerald lid-leaf, curved side leaves & notched vine-tail."""
    flush_c = (0.0, -0.038, 0.465)
    flush_r = (0.310, 0.290, 0.210)
    hx, hy, hz = flush_c
    pal_extra = {
        "maw": "#2b0c20",
        "throat": "#581838",
        "vein": "#9ee070",
        "fang": "#f8f5ea",
        "under": "#2e7e36",
        "stem": "#62ad3c",
        "vine_dk": "#4b8c32",
        "spot": "#a2bc2c",
        "spot_dk": "#839a20",
        "lip": "#cc3b64",
        "coral_hi": "#e56588",
        "coral_dk": "#992145",
        "leaf": "#3fb449",
        "leaf_hi": "#58cc5e",
        "wing": "#3fb449",
    }
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra=pal_extra,
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.76, 0.72),
        flush_tag="head",
        flush_protrude=0.018,
    )

    def _emerald_leaf(ctrl, width, pal_top, pal_vein, pal_under, up_hint=(0, 0, 1), thick=0.020, droop=0.16, w_peak=0.42, n_veins=3, samples=3, notch=0.0):
        pts = core.catmull([V(p) for p in ctrl], samples=samples)
        m = len(pts)
        expo = math.log(0.5) / math.log(max(0.05, min(0.95, w_peak)))

        def w_of(t):
            if t > 0.985:
                return 0.010 if notch <= 0.0 else width * 0.20
            base = math.sin(math.pi * (t ** expo)) ** 0.78
            return max(0.012, width * (0.10 + 0.90 * base))

        frames = []
        rings = []
        for i, p in enumerate(pts):
            t = i / max(1, m - 1)
            tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, V(up_hint))
            hw = w_of(t) * 0.5
            frames.append((p, u, v, hw))
            d = droop * hw
            tip_dip = tan.normalized() * (-notch * hw * max(0.0, (t - 0.72) / 0.28)) if notch > 0.0 else V((0.0, 0.0, 0.0))
            rings.append([
                p + u * (-hw) + v * (-d),
                p + u * (-0.48 * hw) + v * (-d * 0.25 + thick * 0.55),
                p + u * (-0.10 * hw) + v * (thick * 1.05) + tip_dip,
                p + u * (0.10 * hw) + v * (thick * 1.05) + tip_dip,
                p + u * (0.48 * hw) + v * (-d * 0.25 + thick * 0.55),
                p + u * hw + v * (-d),
                p + u * (0.45 * hw) + v * (-d * 0.32 - thick * 0.50),
                p + v * (-thick * 0.85) + tip_dip,
                p + u * (-0.45 * hw) + v * (-d * 0.32 - thick * 0.50),
            ])

        def _pfn(_k, idx):
            if idx in (2, 3):
                return pal_vein
            if idx in (6, 7, 8):
                return pal_under
            return pal_top

        body.loft(rings, _pfn, cap_start=pal_top, cap_end=pal_top)
        if n_veins > 0:
            def _surf(t, s):
                idx = max(0, min(m - 1, int(round(t * (m - 1)))))
                p, u, v, hw = frames[idx]
                d = droop * hw
                h = float(np.interp(abs(s), [0.0, 0.10, 0.48, 1.0], [thick * 1.05, thick * 1.05, -d * 0.25 + thick * 0.55, -d]))
                return p + u * (s * hw) + v * (h + 0.004)

            for j in range(n_veins):
                t0 = 0.20 + 0.50 * j / max(1, n_veins)
                t1 = min(0.90, t0 + 0.22)
                for s_side in (-1.0, 1.0):
                    pa = _surf(t0, 0.0)
                    pb = _surf((t0 + t1) * 0.5, s_side * 0.45)
                    pc = _surf(t1, s_side * 0.82)
                    catmull_tube(body, [pa, pb, pc], [(0.006, 0.006), (0.005, 0.005), (0.003, 0.003)], segs=4, samples=1, pal_fn=pal_vein, cap_start=pal_vein, cap_end=pal_vein)

    # ---- Sinuous curved chartreuse-yellow carnivorous pitcher-plant body (cleanly tucked into tilted lip collar!)
    segs = 20
    keys = [
        (0.05, 0.06, 0.18, 0.17, 0.18),
        (0.13, 0.04, 0.36, 0.295, 0.34),
        (0.24, 0.01, 0.41, 0.315, 0.37),
        (0.35, -0.015, 0.36, 0.285, 0.32),
        (0.465, -0.038, 0.31, 0.290, 0.28),
        (0.57, 0.00, 0.26, 0.23, 0.24),
        (0.65, 0.03, 0.24, 0.19, 0.23),
        (0.70, 0.03, 0.22, 0.16, 0.21),
    ]
    sec = core.Sec(keys, pf=1.0, pb=1.0)
    zs = [k[0] for k in keys]
    tag_split = 0.29

    def bell_tag(k, _n):
        return "body" if zs[min(k, len(zs) - 1)] < tag_split else "head"

    with mat_slot(body, "matte"):
        loft_tagged(body, [sec.ring(z, segs) for z in zs], "main", bell_tag, cap_start="main", cap_end="maw")

    # ---- Wide flared sculpted glossy crimson-pink fleshy pitcher lip + dark throat & white fangs
    body.tag = "head"
    mc = V((0.0, 0.005, 0.765))
    axis = V((0.0, -0.60, 0.800))
    a_n = axis.normalized()
    lrx, lry = 0.375, 0.295
    u_ax, v_ax = core.ortho_frame(a_n, V((0, 0, 1)))
    lip_prof = [
        (-0.145, 0.70, "main"),
        (-0.055, 0.79, "main"),
        (-0.012, 0.86, "coral_dk"),
        (0.034, 1.00, "lip"),
        (0.075, 1.13, "coral_hi"),
        (0.106, 1.15, "lip"),
        (0.114, 1.02, "lip"),
        (0.095, 0.84, "coral_dk"),
        (0.052, 0.70, "throat"),
        (-0.010, 0.54, "maw"),
        (-0.075, 0.38, "maw"),
    ]
    lip_segs = 22
    lip_rings = []
    for ax_off, rad_sc, _pk in lip_prof:
        ring_l = []
        for i in range(lip_segs):
            a = 2.0 * math.pi * i / lip_segs
            wave = 1.0 + (0.045 * math.cos(2.0 * a) - 0.025 * math.sin(a)) * max(0.0, min(1.0, (rad_sc - 0.75) / 0.38))
            ring_l.append(mc + a_n * ax_off + u_ax * (lrx * rad_sc * wave * math.cos(a)) + v_ax * (lry * rad_sc * wave * math.sin(a)))
        lip_rings.append(ring_l)
    with mat_slot(body, "gloss"):
        body.loft(lip_rings, lambda k, _i: lip_prof[min(k, len(lip_prof) - 1)][2], closed=True, cap_start="main", cap_end="maw")
    # Crisp glossy white carnivorous fangs hanging cleanly inside upper-side rim (clear of Joe's face!)
    for i in (-1, 1):
        ang = math.pi * (0.5 + 0.24 * i)
        bp = mc + a_n * 0.088 + u_ax * (lrx * 0.79 * math.cos(ang)) + v_ax * (lry * 0.79 * math.sin(ang))
        tp = bp - a_n * 0.018 - (u_ax * math.cos(ang) * lrx + v_ax * math.sin(ang) * lry).normalized() * 0.082
        with mat_slot(body, "gloss"):
            body.cone(bp, tp, 0.024, "fang", segs=6)

    # ---- Subtle darker botanical spots flush against pitcher curve (zero protruding corners!)
    patch_specs = [
        (-0.88, 0.20, 0.068), (0.88, 0.20, 0.068),
        (-1.48, 0.28, 0.064), (1.48, 0.28, 0.064),
        (-2.15, 0.20, 0.058), (2.15, 0.20, 0.058),
        (-1.35, 0.56, 0.056), (1.35, 0.56, 0.056),
        (0.0, 0.24, 0.072), (0.0, 0.58, 0.062),
    ]
    for ang, zz, rad in patch_specs:
        cy, rx, ryf, ryb = sec.at(zz)
        px = rx * math.sin(ang)
        py = cy + (ryf if math.cos(ang) < 0 else ryb) * math.cos(ang)
        nrm = V((px, py - cy, 0.0))
        nrm = nrm.normalized() if nrm.length > 1e-5 else V((0, 1, 0))
        pos = V((px, py, zz)) - nrm * 0.024
        body.tag = "body" if zz < tag_split else "head"
        u_p = V((-nrm.y, nrm.x, 0.0)).normalized()
        v_p = V((0.0, 0.0, 1.0))
        ring_a = [pos - nrm * 0.014 + u_p * (rad * math.cos(a)) + v_p * (rad * 0.80 * math.sin(a)) for a in [2.0 * math.pi * k / 8.0 for k in range(8)]]
        ring_b = [pos + nrm * 0.022 + u_p * (rad * 0.62 * math.cos(a)) + v_p * (rad * 0.52 * math.sin(a)) for a in [2.0 * math.pi * k / 8.0 for k in range(8)]]
        with mat_slot(body, "matte"):
            body.loft([ring_a, ring_b], "spot", closed=True, cap_start="spot", cap_end="spot")

    # ---- Overarching broad veined emerald-green pitcher lid-leaf hinged cleanly at back
    body.tag = "head"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.21, 0.81), 0.064, 0.064, 0.056, "under", segs=9, rings=5)
        lid_stem = [(0.0, 0.21, 0.81), (0.0, 0.26, 0.96), (0.0, 0.14, 1.09), (0.0, -0.02, 1.12)]
        catmull_tube(body, lid_stem, [(0.044, 0.044), (0.034, 0.034), (0.028, 0.028), (0.018, 0.018)], segs=8, samples=3, pal_fn="stem", cap_start="stem", cap_end="stem")
        _emerald_leaf(
            [(0.0, 0.06, 1.09), (0.0, -0.09, 1.16), (0.0, -0.27, 1.13), (0.0, -0.45, 1.02)],
            0.70, "leaf", "vein", "under", up_hint=(0, -0.25, 1), thick=0.022, droop=0.08, w_peak=0.42, n_veins=5, samples=3,
        )
        for sx, sy, sz in ((-0.14, -0.14, 1.15), (0.14, -0.14, 1.15), (0.0, -0.26, 1.13)):
            body.sphere((sx, sy, sz), 0.038, 0.038, 0.008, "spot_dk", segs=8, rings=3)

    # ---- Two curving emerald side leaf-arms seated cleanly into pitcher flanks
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.33 * side, -0.01, 0.34), 0.068, 0.064, 0.064, "under", segs=8, rings=5)
        body.tag = tag
        ctrl = [(0.31 * side, -0.01, 0.34), (0.52 * side, -0.03, 0.31), (0.72 * side, -0.02, 0.39), (0.87 * side, 0.03, 0.56)]
        with mat_slot(body, "matte"):
            _emerald_leaf(ctrl, 0.44, "leaf", "vein", "under", up_hint=(0.24 * side, -0.92, 0.38), thick=0.019, droop=0.16, w_peak=0.42, n_veins=4, samples=3)
            catmull_tube(body, ctrl, [(0.024, 0.020), (0.018, 0.015), (0.012, 0.010), (0.005, 0.005)], segs=6, samples=2, pal_fn="vein", cap_start="vein", cap_end="vein")

    # ---- Graceful long curling vine-tail ending in a sculpted notched emerald leaf
    body.tag = "tail"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.27, 0.20), 0.058, 0.058, 0.054, "under", segs=8, rings=4)
        vine = [(0.0, 0.27, 0.20), (0.0, 0.51, 0.16), (0.0, 0.68, 0.29), (0.0, 0.62, 0.50), (0.0, 0.45, 0.60), (0.0, 0.54, 0.74)]
        rad = [(0.044, 0.044), (0.036, 0.036), (0.028, 0.028), (0.023, 0.023), (0.018, 0.018), (0.014, 0.014)]
        catmull_tube(body, vine, rad, segs=8, samples=4, pal_fn=lambda k, tot: "vine_dk" if k < tot // 2 else "stem", cap_start="vine_dk", cap_end="stem")
        tip = V(vine[-1])
        _emerald_leaf(
            [tip, tip + V((0.0, -0.02, 0.10)), tip + V((0.0, -0.05, 0.22))],
            0.28, "leaf", "vein", "under", up_hint=(0.45, -0.88, 0.2), thick=0.015, droop=0.12, w_peak=0.52, n_veins=2, samples=3, notch=0.80,
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.06), (0.0, 0.0, 0.26)),
        ("Body", "Root", (0.0, 0.0, 0.26), (0.0, 0.0, hz)),
        ("Head", "Body", (0.0, hy, hz), (0.0, hy, 0.90)),
        ("Tail", "Body", (0.0, 0.27, 0.20), (0.0, 0.44, 0.44)),
        ("Arm.L", "Body", (0.31, -0.01, 0.34), (0.80, 0.02, 0.48)),
        ("Arm.R", "Body", (-0.31, -0.01, 0.34), (-0.80, 0.02, 0.48)),
        ("Leg.L", "Root", (0.12, 0.0, 0.14), (0.12, -0.04, 0.05)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.14), (-0.12, -0.04, 0.05)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=flush_c, hover_z=0.06)


# --------------------------------------------------------------------------------------
# Tentacool & Tentacruel
# --------------------------------------------------------------------------------------
def build_tentacool_v6(spec: dict):
    flush_c = (0.0, -0.106, 0.545)
    flush_r = (0.190, 0.184, 0.172)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "bell_hi": "#6cc4f4",
            "bell_mid": "#3c98dc",
            "bell_dk": "#215c96",
            "ruby": "#e01e3c",
            "ruby_hi": "#ff6480",
            "ruby_dk": "#8c0f24",
            "tent_mid": "#8ea2ba",
            "tent_lt": "#b4c4d8",
            "skirt_dk": "#1b2636",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.72, 0.68),
        flush_tag="body",
        flush_protrude=0.020,
    )

    def _ruby_crystal(center, axis, rx, ry, depth, bezel_r_scale=1.10, segs=10):
        """Cut multifaceted glowing ruby crystal orb seated in a recessed dark-blue bezel."""
        c = V(center)
        ax = V(axis).normalized()
        with mat_slot(body, "matte"):
            # Recessed socket bezel collar hugging the bell surface
            bezel_prof = [
                (-depth * 0.60, rx * bezel_r_scale * 0.90, ry * bezel_r_scale * 0.90),
                (-depth * 0.12, rx * bezel_r_scale * 1.04, ry * bezel_r_scale * 1.04),
                (depth * 0.14, rx * bezel_r_scale * 0.96, ry * bezel_r_scale * 0.96),
                (depth * 0.20, rx * 0.78, ry * 0.78),
            ]
            lathe(body, c, ax, bezel_prof, "bell_dk", segs=segs, cap_start="bell_dk", cap_end="bell_dk")
        with mat_slot(body, "gloss"):
            # Single manifold faceted crystal dome (zero z-fighting!)
            gem_prof = [
                (-depth * 0.25, rx * 0.84, ry * 0.84),
                (depth * 0.08, rx * 1.00, ry * 1.00),
                (depth * 0.48, rx * 0.92, ry * 0.92),
                (depth * 0.82, rx * 0.66, ry * 0.66),
                (depth * 1.00, rx * 0.34, ry * 0.34),
            ]
            gem_pals = ["ruby_dk", "ruby", "ruby", "ruby_hi"]
            lathe(body, c, ax, gem_prof, lambda k, _i: gem_pals[k], segs=segs, cap_start="ruby_dk", cap_end="ruby_hi")

    body.tag = "body"
    with mat_slot(body, "matte"):
        # Sleek sculpted faceted turquoise-blue jellyfish bell/hood (dome crown curving cleanly to collar rim)
        bell_keys = [
            (0.435, 0.000, 0.228, 0.212, 0.212),
            (0.485, -0.005, 0.278, 0.260, 0.258),
            (0.555, -0.010, 0.292, 0.270, 0.268),
            (0.640, -0.010, 0.308, 0.280, 0.280),
            (0.730, -0.005, 0.306, 0.278, 0.278),
            (0.820, 0.000, 0.278, 0.252, 0.252),
            (0.900, 0.004, 0.218, 0.200, 0.200),
            (0.960, 0.006, 0.125, 0.118, 0.118),
            (0.988, 0.006, 0.045, 0.044, 0.044),
        ]
        bell_sec = core.Sec(bell_keys, pf=1.0, pb=1.0)
        bell_zs = [k[0] for k in bell_keys]
        bell_rings = [bell_sec.ring(z, 18) for z in bell_zs]
        body.loft(
            bell_rings,
            lambda k, _i: "bell_dk" if k == 0 else ("bell_hi" if k >= 5 else "bell_mid"),
            closed=True,
            cap_start="skirt_dk",
            cap_end="bell_hi",
        )
        # Sleek dark slate collar rim tucked cleanly beneath the bell around Joe's chin
        lathe(
            body,
            V((0.0, 0.004, 0.435)),
            V((0.0, 0.0, -1.0)),
            [
                (-0.025, 0.200, 0.185),
                (0.005, 0.232, 0.215),
                (0.036, 0.220, 0.204),
                (0.062, 0.175, 0.162),
                (0.072, 0.115, 0.108),
            ],
            lambda k, _i: "bell_dk" if k == 0 else "skirt_dk",
            segs=16,
            up_hint=(0, -1, 0),
            cap_start="bell_dk",
            cap_end="skirt_dk",
        )

    # Three dramatic multifaceted glowing crimson-ruby crystal orbs (two large side orbs + one brow crystal)
    for side in (1, -1):
        _ruby_crystal(
            center=(0.242 * side, -0.015, 0.775),
            axis=(0.94 * side, -0.26, 0.18),
            rx=0.138,
            ry=0.162,
            depth=0.135,
            bezel_r_scale=1.10,
            segs=10,
        )
    _ruby_crystal(
        center=(0.0, -0.248, 0.818),
        axis=(0.0, -0.95, 0.30),
        rx=0.090,
        ry=0.106,
        depth=0.092,
        bezel_r_scale=1.12,
        segs=8,
    )

    # Two graceful flowing sculpted grey-blue tentacles with crisp crimson-pink bands curling dynamically beneath
    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            catmull_tube(
                body,
                [
                    V((0.115 * side, 0.005, 0.405)),
                    V((0.200 * side, -0.045, 0.265)),
                    V((0.355 * side, 0.015, 0.130)),
                    V((0.505 * side, 0.075, 0.095)),
                    V((0.585 * side, 0.035, 0.210)),
                ],
                [(0.052, 0.046), (0.044, 0.040), (0.038, 0.034), (0.028, 0.024), (0.014, 0.013)],
                segs=10,
                samples=4,
                pal_fn=lambda k, _i: "ruby" if k in (4, 5, 9, 10, 14) else ("tent_lt" if k >= 12 else "tent_mid"),
                cap_start="skirt_dk",
                cap_end="tent_lt",
            )

        # Tucked short inner dark-slate mantle ruffles beneath bell (no stubby dangling legs, zero seam shear)
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            catmull_tube(
                body,
                [V((0.068 * side, 0.040, 0.405)), V((0.088 * side, 0.060, 0.355)), V((0.062 * side, 0.078, 0.310))],
                [(0.038, 0.034), (0.028, 0.026), (0.016, 0.015)],
                segs=7,
                samples=2,
                pal_fn="skirt_dk",
                cap_start="skirt_dk",
                cap_end="skirt_dk",
            )
        body.tag = "tail"
        catmull_tube(
            body,
            [V((0.0, 0.080, 0.405)), V((0.0, 0.120, 0.355)), V((0.0, 0.115, 0.310))],
            [(0.040, 0.036), (0.030, 0.028), (0.018, 0.016)],
            segs=7,
            samples=2,
            pal_fn="skirt_dk",
            cap_start="skirt_dk",
            cap_end="skirt_dk",
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.46)),
        ("Body", "Root", (0.0, 0.0, 0.46), (0.0, 0.0, 0.74)),
        ("Head", "Body", (0.0, 0.0, 0.74), (0.0, 0.0, 0.98)),
        ("Tail", "Body", (0.0, 0.080, 0.405), (0.0, 0.115, 0.310)),
        ("Arm.L", "Body", (0.115, 0.005, 0.405), (0.550, 0.045, 0.195)),
        ("Arm.R", "Body", (-0.115, 0.005, 0.405), (-0.550, 0.045, 0.195)),
        ("Leg.L", "Root", (0.068, 0.040, 0.405), (0.062, 0.078, 0.310)),
        ("Leg.R", "Root", (-0.068, 0.040, 0.405), (-0.062, 0.078, 0.310)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=flush_c, hover_z=0.14)


def build_tentacruel_v6(spec: dict):
    flush_c = (0.0, -0.115, 0.565)
    flush_r = (0.182, 0.176, 0.162)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "bell_hi": "#6cc4f4",
            "bell_mid": "#3c98dc",
            "bell_dk": "#1f5a94",
            "skirt_dk": "#182434",
            "ruby": "#e01c3c",
            "ruby_hi": "#ff6482",
            "ruby_dk": "#8a0e24",
            "tent_mid": "#8ea2ba",
            "tent_lt": "#b6c8dc",
            "tent_dk": "#647a94",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.72, 0.68),
        flush_tag="body",
        flush_protrude=0.020,
    )

    def _ruby_crystal(center, axis, rx, ry, depth, bezel_r_scale=1.10, segs=12):
        """Cut multifaceted glowing ruby crystal orb seated in a recessed dark-blue bezel."""
        c = V(center)
        ax = V(axis).normalized()
        with mat_slot(body, "matte"):
            bezel_prof = [
                (-depth * 0.62, rx * bezel_r_scale * 0.88, ry * bezel_r_scale * 0.88),
                (-depth * 0.10, rx * bezel_r_scale * 1.04, ry * bezel_r_scale * 1.04),
                (depth * 0.14, rx * bezel_r_scale * 0.96, ry * bezel_r_scale * 0.96),
                (depth * 0.22, rx * 0.78, ry * 0.78),
            ]
            lathe(body, c, ax, bezel_prof, "bell_dk", segs=segs, cap_start="bell_dk", cap_end="bell_dk")
        with mat_slot(body, "gloss"):
            gem_prof = [
                (-depth * 0.26, rx * 0.84, ry * 0.84),
                (depth * 0.08, rx * 1.00, ry * 1.00),
                (depth * 0.46, rx * 0.92, ry * 0.92),
                (depth * 0.78, rx * 0.68, ry * 0.68),
                (1.00 * depth, rx * 0.34, ry * 0.34),
            ]
            gem_pals = ["ruby_dk", "ruby", "ruby", "ruby_hi"]
            lathe(body, c, ax, gem_prof, lambda k, _i: gem_pals[k], segs=segs, cap_start="ruby_dk", cap_end="ruby_hi")

    body.tag = "body"
    with mat_slot(body, "matte"):
        # Tall sculpted faceted cerulean-blue jellyfish mantle hood with subtle waist and bulbous crown
        bell_keys = [
            (0.440, 0.000, 0.242, 0.214, 0.214),
            (0.500, -0.008, 0.304, 0.266, 0.256),
            (0.570, -0.010, 0.314, 0.275, 0.265),
            (0.640, -0.006, 0.296, 0.256, 0.250),
            (0.735, -0.002, 0.348, 0.295, 0.290),
            (0.840, 0.002, 0.384, 0.322, 0.318),
            (0.945, 0.006, 0.350, 0.292, 0.290),
            (1.035, 0.010, 0.258, 0.220, 0.220),
            (1.098, 0.012, 0.138, 0.120, 0.120),
            (1.128, 0.012, 0.048, 0.044, 0.044),
        ]
        bell_sec = core.Sec(bell_keys, pf=1.0, pb=1.0)
        bell_zs = [k[0] for k in bell_keys]
        bell_rings = [bell_sec.ring(z, 20) for z in bell_zs]
        body.loft(
            bell_rings,
            lambda k, _i: "bell_dk" if k == 0 else ("bell_hi" if k >= 6 else "bell_mid"),
            closed=True,
            cap_start="skirt_dk",
            cap_end="bell_hi",
        )
        # Sculpted central dorsal crest ridge along crown
        body.sphere((0.0, 0.032, 0.990), 0.074, 0.225, 0.155, "bell_hi", segs=10, rings=6)

        # Flared cerulean armored lower mantle skirt & dark-slate under-collar rim
        lathe(
            body,
            V((0.0, 0.004, 0.455)),
            V((0.0, 0.0, -1.0)),
            [
                (-0.020, 0.220, 0.195),
                (0.015, 0.290, 0.250),
                (0.045, 0.268, 0.232),
                (0.078, 0.195, 0.174),
                (0.095, 0.128, 0.116),
            ],
            lambda k, _i: "bell_mid" if k == 0 else ("bell_dk" if k == 1 else "skirt_dk"),
            segs=18,
            up_hint=(0, -1, 0),
            cap_start="bell_mid",
            cap_end="skirt_dk",
        )

        # Armored cerulean/dark-blue lower mantle collar-beak plates cleanly below Joe's chin
        for side in (1, -1):
            catmull_tube(
                body,
                [
                    V((0.068 * side, -0.175, 0.438)),
                    V((0.095 * side, -0.220, 0.372)),
                    V((0.036 * side, -0.205, 0.305)),
                ],
                [(0.062, 0.042), (0.052, 0.034), (0.022, 0.016)],
                segs=7,
                samples=3,
                pal_fn=lambda k, _i: "bell_mid" if k <= 2 else "bell_dk",
                cap_start="bell_mid",
                cap_end="bell_dk",
            )
            curved_blade(
                body,
                V((0.140 * side, -0.135, 0.455)),
                V((0.245 * side, -0.155, 0.400)),
                V((0.285 * side, -0.110, 0.320)),
                0.096,
                0.118,
                0.034,
                "bell_mid",
                "bell_dk",
                up_hint=V((0.2 * side, -0.8, 0.6)),
            )

    # Three dramatic multifaceted glowing crimson-ruby crystal orbs (two huge side orbs + prominent brow crystal)
    for side in (1, -1):
        _ruby_crystal(
            center=(0.285 * side, -0.025, 0.875),
            axis=(0.93 * side, -0.25, 0.24),
            rx=0.168,
            ry=0.198,
            depth=0.165,
            bezel_r_scale=1.10,
            segs=12,
        )
    _ruby_crystal(
        center=(0.0, -0.255, 0.858),
        axis=(0.0, -0.94, 0.32),
        rx=0.104,
        ry=0.136,
        depth=0.112,
        bezel_r_scale=1.12,
        segs=8,
    )

    # Dramatic undulating crown of 12 sculpted curving grey-blue tentacles with crimson ring-accents
    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            catmull_tube(
                body,
                [
                    V((0.135 * side, -0.015, 0.420)),
                    V((0.315 * side, -0.090, 0.270)),
                    V((0.505 * side, -0.015, 0.135)),
                    V((0.655 * side, 0.085, 0.165)),
                    V((0.700 * side, 0.100, 0.345)),
                ],
                [(0.062, 0.056), (0.052, 0.048), (0.044, 0.040), (0.036, 0.032), (0.016, 0.015)],
                segs=10,
                samples=4,
                pal_fn=lambda k, _i: "ruby" if k in (4, 5, 9, 10, 14) else ("tent_lt" if k >= 12 else ("tent_dk" if k <= 2 else "tent_mid")),
                cap_start="skirt_dk",
                cap_end="tent_lt",
            )

        crown_specs = (
            # (ax, ay, mx1, my1, mx2, my2, tx, ty, z_tip, tag_base)
            (0.125, -0.095, 0.245, -0.200, 0.325, -0.265, 0.270, -0.220, 0.025, "leg"),
            (0.054, -0.105, 0.105, -0.185, 0.088, -0.235, 0.125, -0.195, 0.035, "leg"),
            (0.155, 0.035, 0.305, 0.105, 0.385, 0.155, 0.335, 0.135, 0.028, "leg"),
            (0.120, 0.115, 0.230, 0.235, 0.285, 0.330, 0.220, 0.285, 0.042, "leg"),
            (0.048, 0.135, 0.095, 0.255, 0.115, 0.340, 0.085, 0.295, 0.048, "tail"),
        )
        for ax, ay, mx1, my1, mx2, my2, tx, ty, z_tip, tbase in crown_specs:
            for side in (1, -1):
                body.tag = "tail" if tbase == "tail" else ("leg_l" if side == 1 else "leg_r")
                catmull_tube(
                    body,
                    [
                        V((ax * side, ay, 0.405)),
                        V((mx1 * side, my1, 0.245)),
                        V((mx2 * side, my2, 0.105)),
                        V((tx * side, ty, z_tip)),
                    ],
                    [(0.046, 0.042), (0.037, 0.034), (0.028, 0.026), (0.014, 0.013)],
                    segs=8,
                    samples=3,
                    pal_fn=lambda k, _i: "ruby" if k in (3, 4, 7) else ("tent_lt" if k >= 8 else ("tent_dk" if k <= 1 else "tent_mid")),
                    cap_start="skirt_dk",
                    cap_end="tent_lt",
                )

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.48)),
        ("Body", "Root", (0.0, 0.0, 0.48), (0.0, 0.0, 0.78)),
        ("Head", "Body", (0.0, 0.0, 0.78), (0.0, 0.0, 1.06)),
        ("Tail", "Body", (0.0, 0.135, 0.405), (0.0, 0.295, 0.048)),
        ("Arm.L", "Body", (0.135, -0.015, 0.420), (0.700, 0.100, 0.345)),
        ("Arm.R", "Body", (-0.135, -0.015, 0.420), (-0.700, 0.100, 0.345)),
        ("Leg.L", "Root", (0.125, 0.0, 0.405), (0.270, 0.02, 0.025)),
        ("Leg.R", "Root", (-0.125, 0.0, 0.405), (-0.270, 0.02, 0.025)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=flush_c, hover_z=0.06)


# --------------------------------------------------------------------------------------
# Graveler -- 4 rocky arms, craggy layered rock-plate torso, heavy stone brow, stubby legs
# --------------------------------------------------------------------------------------
def build_graveler_v6(spec: dict):
    flush_c = (0.0, -0.02, 0.50)
    flush_r = (0.335, 0.305, 0.295)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "rock_mid": "#958d82",
            "rock_lt": "#aba397",
            "rock_hi": "#beb6a9",
            "rock_dk": "#777066",
            "rock_deep": "#565048",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.66, 0.58),
        flush_tag="body",
        flush_protrude=0.015,
    )

    body.tag = "body"
    with mat_slot(body, "matte"):
        # 1) Chiseled 12-seg polygonal granite boulder torso (matching bouldajoe craft, strictly L/R symmetric!)
        boulder_sec = core.Sec(
            [
                (0.22, -0.02, 0.175, 0.165, 0.165),
                (0.30, -0.02, 0.275, 0.235, 0.240),
                (0.39, -0.02, 0.332, 0.276, 0.285),
                (0.50, -0.02, 0.348, 0.302, 0.306),
                (0.63, -0.02, 0.308, 0.270, 0.278),
                (0.73, -0.01, 0.232, 0.198, 0.215),
                (0.81, -0.01, 0.132, 0.115, 0.125),
            ],
            pf=1.0,
            pb=0.90,
        )
        b_segs = 12
        rings = []
        for k, z in enumerate(boulder_sec.z):
            ring = boulder_sec.ring(z, b_segs)
            lumpy = []
            for p in ring:
                # Keep Joe face front window smooth and clean (zero clipping!)
                if p.y < -0.08 and abs(p.x) < 0.24 and 0.33 < z < 0.64:
                    lumpy.append(p)
                    continue
                ang = math.atan2(p.y + 0.02, p.x)
                sym = abs(math.cos(ang))
                bump = (
                    1.0
                    + 0.092 * math.cos(sym * 5.0 + k * 1.4)
                    + 0.048 * math.sin(sym * 8.0 - k * 1.1)
                    + (0.040 if (k % 2 == 0 and sym > 0.35) else -0.020)
                )
                dz = 0.016 * math.cos(sym * 4.5 + k * 1.2)
                lumpy.append(V((p.x * bump, -0.02 + (p.y + 0.02) * bump, p.z + dz)))
            rings.append(lumpy)

        def _boulder_pal(k: int, i: int) -> str:
            if k <= 1:
                return "rock_dk"
            if k >= 5:
                return "rock_lt"
            return "rock_mid"

        body.loft(rings, _boulder_pal, closed=True, cap_start="rock_deep", cap_end="rock_hi")

        # 2) Heavy overhanging craggy granite V-brow ridge & cleaved cheek plates cleanly framing Joe's face!
        glab_pts = [
            V((-0.028, -0.322, 0.618)),
            V((0.0, -0.336, 0.606)),
            V((0.028, -0.322, 0.618)),
            V((0.024, -0.278, 0.678)),
            V((-0.024, -0.278, 0.678)),
        ]
        body.bevel_plate(glab_pts, V((0.0, 0.072, 0.018)), "rock_hi", "rock_dk", "rock_lt", bevel=0.26)
        for side in (1, -1):
            brow_pts = [
                V((0.000 * side, -0.330, 0.606)),
                V((0.125 * side, -0.290, 0.660)),
                V((0.228 * side, -0.205, 0.668)),
                V((0.212 * side, -0.145, 0.728)),
                V((0.114 * side, -0.224, 0.728)),
                V((0.000 * side, -0.278, 0.668)),
            ]
            body.bevel_plate(brow_pts, V((0.014 * side, 0.068, 0.020)), "rock_hi", "rock_dk", "rock_lt", bevel=0.26)
            # Cleaved granite cheek/jaw plates framing lower sides of Joe's face
            cheek_pts = [
                V((0.198 * side, -0.258, 0.525)),
                V((0.292 * side, -0.184, 0.522)),
                V((0.296 * side, -0.165, 0.408)),
                V((0.208 * side, -0.244, 0.398)),
            ]
            body.bevel_plate(cheek_pts, V((-0.028 * side, 0.062, 0.0)), "rock_lt", "rock_dk", "rock_mid", bevel=0.28)

        # 3) Craggy polygonal granite dome plates, dorsal strata & mineral fissures (matching bouldajoe craft)
        for pos, rx, ry, rz, pk in (
            ((0.0, 0.00, 0.775), 0.215, 0.185, 0.095, "rock_lt"),
            ((0.135, -0.02, 0.735), 0.165, 0.148, 0.088, "rock_hi"),
            ((-0.135, -0.02, 0.735), 0.165, 0.148, 0.088, "rock_hi"),
            ((0.0, 0.15, 0.735), 0.195, 0.145, 0.115, "rock_mid"),
            ((0.0, 0.25, 0.54), 0.225, 0.150, 0.195, "rock_dk"),
            ((0.0, 0.24, 0.35), 0.240, 0.150, 0.155, "rock_mid"),
            ((0.205, 0.18, 0.62), 0.142, 0.140, 0.138, "rock_lt"),
            ((-0.205, 0.18, 0.62), 0.142, 0.140, 0.138, "rock_lt"),
            ((0.215, 0.16, 0.40), 0.140, 0.138, 0.140, "rock_dk"),
            ((-0.215, 0.16, 0.40), 0.140, 0.138, 0.140, "rock_dk"),
        ):
            body.octa(pos, rx, ry, rz, pk)
        for side in (1, -1):
            sh_plate = [
                V((0.232 * side, -0.075, 0.600)),
                V((0.305 * side, -0.050, 0.635)),
                V((0.318 * side, 0.072, 0.620)),
                V((0.248 * side, 0.095, 0.555)),
            ]
            body.bevel_plate(sh_plate, V((-0.036 * side, 0.0, -0.020)), "rock_lt", "rock_dk", "rock_mid", bevel=0.28)
        for f_pts in (
            [V((-0.18, 0.25, 0.60)), V((0.0, 0.33, 0.53)), V((0.18, 0.25, 0.60))],
            [V((-0.21, 0.18, 0.40)), V((0.0, 0.30, 0.34)), V((0.21, 0.18, 0.40))],
        ):
            body.limb([(p, 0.014, 0.012) for p in f_pts], "rock_deep", segs=5, cap_start="rock_deep", cap_end="rock_deep", smooth_path=False)

    # 4) 4 distinct muscular rocky arms (cohesive faceted granite, all even-seg symmetric, zero self-clipping!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        # Upper massive flexing boulder-crusher arms
        body.tag = "body"
        sh_soc = V((0.28 * side, -0.01, 0.54))
        with mat_slot(body, "matte"):
            body.sphere(sh_soc, 0.148, 0.138, 0.134, "rock_mid", segs=8, rings=5)

        body.tag = tag
        sh = V((0.31 * side, -0.01, 0.54))
        bic = V((0.46 * side, -0.05, 0.47))
        el = V((0.58 * side, -0.10, 0.38))
        f_mid = V((0.57 * side, -0.22, 0.41))
        wr = V((0.49 * side, -0.35, 0.42))
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.134, 0.126, 0.124, "rock_lt", segs=8, rings=5)
            catmull_tube(
                body,
                [sh, bic, el, f_mid, wr],
                [(0.124, 0.118), (0.145, 0.134), (0.118, 0.114), (0.150, 0.138), (0.116, 0.108)],
                segs=8,
                samples=2,
                pal_fn="rock_mid",
                cap_start="rock_mid",
                cap_end="rock_lt",
            )
            # Craggy bicep peak & elbow boulder spur
            body.octa((0.47 * side, -0.06, 0.53), 0.112, 0.098, 0.094, "rock_hi")
            body.octa((0.61 * side, -0.07, 0.34), 0.118, 0.112, 0.110, "rock_dk")
            body.octa((0.59 * side, -0.22, 0.43), 0.098, 0.108, 0.098, "rock_lt")

            # Massive boulder-crusher palm + 3 sharp clawed stone fingers + opposing thumb
            palm_c = wr + V((-0.025 * side, -0.048, 0.0))
            body.sphere(palm_c, 0.134, 0.130, 0.120, "rock_lt", segs=8, rings=5)
            body.octa(palm_c + V((-0.055 * side, -0.058, 0.015)), 0.094, 0.080, 0.098, "rock_hi")
            for fz, flen in ((-0.054, 0.94), (0.0, 1.06), (0.054, 0.94)):
                k0 = palm_c + V((-0.068 * side, -0.062, fz))
                k1 = palm_c + V((-0.118 * side, -0.102, fz * 1.05))
                k2 = palm_c + V((-0.152 * side, -0.076, fz * 0.92))
                body.sphere(k0, 0.042, 0.040, 0.038, "rock_dk", segs=6, rings=4)
                catmull_tube(
                    body,
                    [k0, k1, k2],
                    [(0.036, 0.034), (0.034 * flen, 0.032), (0.022, 0.020)],
                    segs=6,
                    samples=1,
                    pal_fn="rock_mid",
                    cap_start="rock_dk",
                    cap_end="rock_hi",
                )
                body.cone(k2, k2 + V((-0.024 * side, 0.026, -0.008)), 0.022, "rock_hi", segs=6, r_tip=0.005)
            # Opposing stone thumb
            th0 = palm_c + V((-0.045 * side, -0.015, 0.088))
            th1 = palm_c + V((-0.095 * side, -0.052, 0.092))
            th2 = palm_c + V((-0.125 * side, -0.072, 0.055))
            catmull_tube(
                body,
                [th0, th1, th2],
                [(0.038, 0.036), (0.034, 0.032), (0.020, 0.018)],
                segs=6,
                samples=1,
                pal_fn="rock_lt",
                cap_start="rock_mid",
                cap_end="rock_hi",
            )

        # Lower smaller bent chest-hugging arms (solidly rooted in lower rock sockets, zero self-clipping!)
        body.tag = "body"
        sh2 = V((0.28 * side, -0.05, 0.34))
        el2 = V((0.37 * side, -0.22, 0.25))
        wr2 = V((0.175 * side, -0.335, 0.265))
        with mat_slot(body, "matte"):
            body.sphere(sh2, 0.098, 0.092, 0.088, "rock_mid", segs=8, rings=4)
            catmull_tube(
                body,
                [sh2, el2, wr2],
                [(0.082, 0.078), (0.088, 0.082), (0.076, 0.070)],
                segs=8,
                samples=2,
                pal_fn="rock_mid",
                cap_start="rock_dk",
                cap_end="rock_lt",
            )
            body.octa(el2 + V((0.025 * side, -0.015, -0.015)), 0.068, 0.064, 0.062, "rock_dk")
            body.sphere(wr2, 0.084, 0.078, 0.072, "rock_lt", segs=8, rings=4)
            for fz in (-0.032, 0.0, 0.032):
                f_b = wr2 + V((-0.054 * side, -0.022, fz))
                f_t = wr2 + V((-0.092 * side, -0.010, fz * 0.88))
                catmull_tube(
                    body,
                    [f_b, f_t],
                    [(0.026, 0.024), (0.010, 0.010)],
                    segs=6,
                    samples=1,
                    pal_fn="rock_hi",
                    cap_start="rock_mid",
                    cap_end="rock_hi",
                )

    # 5) Chunky grounded rocky pillar legs & boulder feet at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.185 * side, -0.01, 0.24), 0.125, 0.122, 0.108, "rock_dk", segs=8, rings=5)
        body.tag = tag
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [V((0.185 * side, -0.01, 0.24)), V((0.185 * side, -0.02, 0.14)), V((0.185 * side, -0.02, 0.05))],
                [(0.112, 0.108), (0.100, 0.098), (0.092, 0.094)],
                segs=8,
                samples=1,
                pal_fn="rock_dk",
                cap_start="rock_dk",
                cap_end="rock_mid",
            )
            body.octa((0.190 * side, -0.095, 0.155), 0.068, 0.052, 0.062, "rock_mid")
            # Broad grounded granite foot + 3 chiseled stone toes
            foot_c = V((0.185 * side, -0.055, 0.035))
            r0 = core.ellipse_ring(foot_c.x, foot_c.y, 0.002, 0.118, 0.148, 8)
            r1 = core.ellipse_ring(foot_c.x, foot_c.y - 0.008, 0.038, 0.126, 0.155, 8)
            r2 = core.ellipse_ring(foot_c.x, foot_c.y + 0.010, 0.072, 0.092, 0.105, 8)
            body.loft([r0, r1, r2], "rock_mid", closed=True, cap_start="rock_deep", cap_end="rock_lt")
            for frac in (-0.42, 0.0, 0.42):
                tx = foot_c.x + frac * 0.112
                ty = foot_c.y - 0.132 + abs(frac) * 0.022
                body.sphere((tx, ty, 0.026), 0.038, 0.036, 0.030, "rock_dk", segs=6, rings=3)
                body.cone((tx, ty - 0.018, 0.024), (tx + frac * 0.015, ty - 0.066, 0.008), 0.024, "rock_hi", segs=5, r_tip=0.005)

    bones = [
        ("Root", None, (0.0, -0.01, 0.20), (0.0, -0.01, 0.34)),
        ("Body", "Root", (0.0, -0.01, 0.34), (0.0, -0.02, 0.72)),
        ("Head", "Body", (0.0, -0.02, 0.72), (0.0, -0.04, 0.82)),
        ("Tail", "Root", (0.0, 0.24, 0.30), (0.0, 0.32, 0.28)),
        ("Arm.L", "Body", (0.31, -0.01, 0.56), (0.49, -0.35, 0.44)),
        ("Arm.R", "Body", (-0.31, -0.01, 0.56), (-0.49, -0.35, 0.44)),
        ("Leg.L", "Root", (0.185, -0.01, 0.24), (0.185, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.185, -0.01, 0.24), (-0.185, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


# --------------------------------------------------------------------------------------
# Slowpoke & Slowbro
# --------------------------------------------------------------------------------------
def build_slowpoke_v6(spec: dict):
    head_c = (0.0, -0.305, 0.450)
    head_r = (0.232, 0.208, 0.184)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "belly": "#f6e8cb",
            "belly_sh": "#e2cfa8",
            "muzzle": "#f6e8cb",
            "ear_in": "#c96a84",
            "claw": "#f7f3e8",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.76, 0.70),
        sculpt_segs=16,
        sculpt_rings=10,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Wide plump pear-shaped lounging pastel-pink hippo-salamander torso with flush symmetric cream lower belly
        def _slowpoke_belly(_k, _i, center: Vector, pos: Vector) -> str:
            nrm = (pos - center).normalized()
            if -0.10 < center.y < 0.37:
                if nrm.z < -0.26:
                    return "belly"
                if nrm.z < -0.14:
                    return "belly_sh"
            return "main"

        catmull_tube(
            body,
            [
                V((0.0, -0.235, 0.345)),
                V((0.0, -0.080, 0.310)),
                V((0.0, 0.125, 0.305)),
                V((0.0, 0.320, 0.290)),
                V((0.0, 0.445, 0.260)),
            ],
            [(0.240, 0.182), (0.335, 0.225), (0.365, 0.232), (0.330, 0.218), (0.220, 0.170)],
            segs=16,
            samples=4,
            pal_pos_fn=_slowpoke_belly,
            cap_start="main",
            cap_end="main",
            up_hint=V((0, 0, 1)),
        )
        # Smooth neck bridge seating torso cleanly into wide pink head
        body.sphere((0.0, -0.240, 0.385), 0.215, 0.186, 0.150, "main", segs=14, rings=6)

        # Wide rounded hippo head: cheek jowls, tucked cream muzzle smoothly contoured into jaw, curled recessed ears
        body.tag = "head"
        body.sphere((0.0, -0.310, 0.355), 0.192, 0.160, 0.088, "main", segs=14, rings=6)
        body.sphere((0.0, -0.334, 0.348), 0.156, 0.148, 0.068, "muzzle", segs=14, rings=6)
        for side in (1, -1):
            body.sphere((0.154 * side, -0.310, 0.392), 0.098, 0.086, 0.080, "main", segs=10, rings=5)
            ear_c = V((0.182 * side, -0.268, 0.575))
            ear_ax = V((0.48 * side, -0.18, 0.86)).normalized()
            lathe(
                body,
                ear_c,
                ear_ax,
                [
                    (-0.048, 0.064, 0.050),
                    (0.000, 0.076, 0.060),
                    (0.032, 0.070, 0.056),
                    (0.044, 0.046, 0.038),
                    (0.022, 0.028, 0.024),
                ],
                lambda k, _i: "ear_in" if k >= 3 else "main",
                segs=10,
                cap_start="main",
                cap_end="ear_in",
            )

    # Sturdy chunky clawed pink hippo legs firmly planted under body corners
    for is_f, side, tag, lx_sock, lx_out, ly, lz in (
        (True, 1, "arm_l", 0.235, 0.298, -0.155, 0.255),
        (True, -1, "arm_r", 0.235, 0.298, -0.155, 0.255),
        (False, 1, "leg_l", 0.240, 0.315, 0.285, 0.255),
        (False, -1, "leg_r", 0.240, 0.315, 0.285, 0.255),
    ):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((lx_sock * side, ly, lz), 0.118, 0.118, 0.106, "main", segs=10, rings=6)
        body.tag = tag
        sx_start = (lx_sock + (lx_out - lx_sock) * 0.40) * side
        sx_mid = lx_out * side
        sx_bot = (lx_out - 0.006) * side
        with mat_slot(body, "matte"):
            if is_f:
                catmull_tube(
                    body,
                    [
                        V((sx_start, ly, lz)),
                        V((sx_mid, ly + 0.015, lz * 0.56)),
                        V((sx_bot, ly - 0.012, 0.058)),
                    ],
                    [(0.100, 0.104), (0.090, 0.094), (0.082, 0.084)],
                    segs=10,
                    samples=2,
                    pal_fn="main",
                    cap_start="main",
                    cap_end="main",
                )
            else:
                catmull_tube(
                    body,
                    [
                        V((sx_start, ly, lz)),
                        V((sx_mid, ly - 0.024, lz * 0.60)),
                        V((sx_mid * 0.99, ly + 0.018, lz * 0.28)),
                        V((sx_bot, ly - 0.012, 0.058)),
                    ],
                    [(0.106, 0.110), (0.094, 0.098), (0.086, 0.088), (0.082, 0.084)],
                    segs=10,
                    samples=2,
                    pal_fn="main",
                    cap_start="main",
                    cap_end="main",
                )
            arched_paw(body, sx_bot, ly - 0.040, 0.024, 0.138, 0.162, 0.050, "main", pal_claw="claw", claw_count=3, claw_len=0.040, claw_r=0.013)

    # Thick sweeping curving pink tail ending in signature pale-cream dipped tip
    body.tag = "tail"
    p_tail_seam = V((0.0, 0.435, 0.260))
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [
                V((0.0, 0.420, 0.260)),
                V((0.125, 0.585, 0.260)),
                V((0.240, 0.690, 0.350)),
                V((0.255, 0.635, 0.530)),
                V((0.195, 0.515, 0.675)),
            ],
            [(0.134, 0.126), (0.116, 0.110), (0.098, 0.092), (0.078, 0.074), (0.036, 0.036)],
            segs=12,
            samples=3,
            pal_fn=lambda k, _i: "claw" if k >= 8 else "main",
            cap_start="main",
            cap_end="claw",
        )
    from blender.gen1_custom_late import _radial_seam_weight_fns

    w_body_sp, w_tail_sp = _radial_seam_weight_fns(p_tail_seam, half_w=0.22, b_a="Body", b_b="Tail")

    bones = [
        ("Root", None, (0.0, 0.06, 0.19), (0.0, 0.04, 0.30)),
        ("Body", "Root", (0.0, 0.04, 0.30), (0.0, -0.20, 0.37)),
        ("Head", "Body", (0.0, -0.20, 0.37), (0.0, -0.305, 0.57)),
        ("Tail", "Body", (0.0, 0.42, 0.26), (0.195, 0.515, 0.675)),
        ("Arm.L", "Body", (0.24, -0.155, 0.24), (0.295, -0.165, 0.02)),
        ("Arm.R", "Body", (-0.24, -0.155, 0.24), (-0.295, -0.165, 0.02)),
        ("Leg.L", "Root", (0.26, 0.285, 0.24), (0.315, 0.275, 0.02)),
        ("Leg.R", "Root", (-0.26, 0.285, 0.24), (-0.315, 0.275, 0.02)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="quadruped",
        face_target=head_c,
        hover_z=0.02,
        weight_overrides={"body": w_body_sp, "tail": w_tail_sp},
    )


def build_slowbro_v6(spec: dict):
    head_c = (0.0, -0.080, 0.870)
    head_r = (0.224, 0.200, 0.184)
    sh_head_c = (0.425, 0.468, 0.418)
    sh_head_r = (0.126, 0.114, 0.102)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "muzzle": "#f4e5c8",
            "belly": "#f6e8cb",
            "belly_band": "#dcc9a4",
            "shell_lt": "#b8c8d6",
            "shell_mid": "#90a5b8",
            "shell_dk": "#62768c",
            "shell_maw": "#261a24",
            "tooth": "#f5f1e6",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.76, 0.70),
        sculpt_segs=16,
        sculpt_rings=10,
        extra_sculpted_heads=[("tail", sh_head_c, sh_head_r, "shell_lt", "shell_dk", (0.76, 0.72))],
    )
    body.tag = "body"
    # Sturdy, plump pear-shaped upright pastel-pink hippo-salamander torso with flush symmetric cream belly
    sec = core.Sec(
        [
            (0.165, 0.035, 0.295, 0.265, 0.275),
            (0.225, 0.025, 0.365, 0.325, 0.335),
            (0.295, 0.015, 0.405, 0.355, 0.365),
            (0.365, 0.008, 0.412, 0.358, 0.368),
            (0.435, 0.004, 0.396, 0.342, 0.352),
            (0.505, 0.000, 0.368, 0.312, 0.324),
            (0.575, -0.008, 0.328, 0.274, 0.286),
            (0.640, -0.020, 0.274, 0.226, 0.238),
            (0.700, -0.038, 0.226, 0.188, 0.198),
            (0.755, -0.056, 0.194, 0.164, 0.174),
        ],
        pf=0.92,
        pb=1.06,
    )
    zs = [0.165, 0.225, 0.295, 0.365, 0.435, 0.505, 0.575, 0.640, 0.700, 0.755]
    n = 20
    bell_wide = core.ring_front_set(n, 5)
    bell_mid = core.ring_front_set(n, 4)
    bell_tip = core.ring_front_set(n, 3)

    def slowbro_belly_pal(k: int, i: int) -> str:
        in_belly = (
            (k in (2, 3, 4) and i in bell_wide)
            or (k in (1, 5, 6) and i in bell_mid)
            or (k in (0, 7) and i in bell_tip)
        )
        if not in_belly:
            return "main"
        return "belly_band" if k in (2, 4, 6) else "belly"

    with mat_slot(body, "matte"):
        body.loft(
            [sec.ring(z, n) for z in zs],
            slowbro_belly_pal,
            closed=True,
            cap_start="main",
            cap_end="main",
        )
        # Smooth neck bridge seating torso cleanly into rounded head
        body.sphere((0.0, -0.068, 0.768), 0.196, 0.178, 0.088, "main", segs=14, rings=6)

        # Wide rounded hippo head: soft pastel-pink jowls, smooth rounded pale-cream lower muzzle framing Joe's chin, curled ears
        body.tag = "head"
        body.sphere((0.0, -0.092, 0.748), 0.188, 0.162, 0.078, "main", segs=14, rings=6)
        body.sphere((0.0, -0.108, 0.762), 0.162, 0.152, 0.076, "muzzle", segs=14, rings=6)
        for side in (1, -1):
            # Rounded cheek jowl blending jaw smoothly into wide head
            body.sphere((0.152 * side, -0.105, 0.790), 0.088, 0.076, 0.072, "main", segs=10, rings=5)
            # Curled rounded pink ear with recessed inner hollow seated solidly inside skull
            ear_c = V((0.172 * side, -0.048, 0.992))
            ear_ax = V((0.46 * side, -0.22, 0.86)).normalized()
            lathe(
                body,
                ear_c,
                ear_ax,
                [
                    (-0.042, 0.062, 0.048),
                    (0.000, 0.074, 0.058),
                    (0.032, 0.068, 0.054),
                    (0.044, 0.046, 0.038),
                    (0.022, 0.028, 0.024),
                ],
                lambda k, _i: "inner" if k >= 3 else "main",
                segs=10,
                cap_start="main",
                cap_end="inner",
            )

    # Chunky muscular pastel-pink arms with 3 white claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.268 * side, -0.010, 0.610), 0.118, 0.108, 0.106, "main", segs=10, rings=6)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.sphere((0.305 * side, -0.020, 0.602), 0.104, 0.098, 0.094, "main", segs=10, rings=6)
            catmull_tube(
                body,
                [
                    V((0.285 * side, -0.018, 0.602)),
                    V((0.365 * side, -0.100, 0.530)),
                    V((0.382 * side, -0.205, 0.440)),
                ],
                [(0.098, 0.092), (0.084, 0.078), (0.070, 0.066)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            arched_paw(body, 0.382 * side, -0.225, 0.430, 0.084, 0.106, 0.052, "main", pal_claw="tooth", claw_count=3, claw_len=0.040, claw_r=0.013)

    # Sturdy chunky clawed hippo legs planted solidly on ground
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            biped_leg(body, side, tag, 0.228, 0.245, 0.136, 0.094, "main", "main", pal_claw="tooth", claw_count=3, foot_size=(0.162, 0.228, 0.066))

    # Thick tapered pink tail sweeping visibly out-and-back, gripped firmly by sculpted spiral grey Shellder-shell
    body.tag = "tail"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [
                V((0.00, 0.240, 0.270)),
                V((0.16, 0.360, 0.250)),
                V((0.31, 0.450, 0.265)),
                V((0.43, 0.515, 0.300)),
            ],
            [(0.114, 0.106), (0.100, 0.094), (0.088, 0.082), (0.076, 0.070)],
            segs=12,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Deep dark Shellder mouth cavity gripping around the pink tail tip
        body.sphere((0.435, 0.520, 0.308), 0.134, 0.118, 0.104, "shell_maw", segs=12, rings=6)

        # Solid sculpted lower shell jaw bowl cradling the tail & maw seamlessly (zero floating gap)
        lathe(
            body,
            V((0.432, 0.525, 0.272)),
            V((0.0, -0.35, -0.94)),
            [
                (-0.075, 0.155, 0.145),
                (-0.015, 0.175, 0.162),
                (0.038, 0.168, 0.154),
                (0.082, 0.136, 0.124),
                (0.112, 0.084, 0.076),
            ],
            lambda k, _i: "shell_lt" if k <= 1 else "shell_mid",
            segs=14,
            up_hint=(0, -1, 0),
            cap_start="shell_maw",
            cap_end="shell_mid",
        )
        # Solid rear shell hinge backing the maw
        body.sphere((0.445, 0.575, 0.330), 0.188, 0.158, 0.162, "shell_mid", segs=12, rings=6)

    # Chunky white biting fangs clamping firmly onto the pink tail (strictly below Shellder's face z)
    with mat_slot(body, "gloss"):
        for tx, ty in ((0.355, 0.412), (0.430, 0.392), (0.505, 0.412)):
            body.cone((tx, ty, 0.334), (tx, ty + 0.020, 0.272), 0.026, "tooth", segs=6, r_tip=0.005)
        for tx, ty in ((0.390, 0.416), (0.470, 0.416)):
            body.cone((tx, ty, 0.216), (tx, ty + 0.020, 0.264), 0.024, "tooth", segs=6, r_tip=0.004)

    with mat_slot(body, "matte"):
        # Iconic sculpted spiral grey-blue Shellder conch whorls angled cleanly outward & backward
        shell_ctrl = [
            V((0.435, 0.515, 0.435)),
            V((0.455, 0.590, 0.494)),
            V((0.468, 0.640, 0.544)),
            V((0.476, 0.692, 0.610)),
            V((0.482, 0.736, 0.670)),
            V((0.488, 0.776, 0.736)),
            V((0.492, 0.808, 0.794)),
            V((0.495, 0.832, 0.850)),
            V((0.498, 0.850, 0.912)),
        ]
        shell_rads = [
            (0.232, 0.212),
            (0.258, 0.234),
            (0.198, 0.184),
            (0.220, 0.202),
            (0.158, 0.148),
            (0.170, 0.160),
            (0.116, 0.110),
            (0.108, 0.102),
            (0.056, 0.052),
        ]
        dk_spots = {
            (1, 1), (1, 11), (2, 5), (2, 13),
            (6, 2), (6, 9), (7, 0), (7, 12),
            (10, 4), (10, 10),
        }

        def _shell_pal(k, i):
            if k in (3, 4, 7, 8, 11, 12):
                return "shell_dk"
            if (k, i) in dk_spots:
                return "shell_dk"
            if i in (6, 7, 8):
                return "shell_mid"
            return "shell_lt"

        catmull_tube(
            body,
            shell_ctrl,
            shell_rads,
            segs=14,
            samples=2,
            pal_fn=_shell_pal,
            cap_start="shell_mid",
            cap_end="shell_lt",
            up_hint=V((0, 0, 1)),
        )

        # Twin-spired conch apex + bold conical shell spikes firmly seated into the whorls
        body.cone((0.490, 0.838, 0.888), (0.446, 0.850, 0.988), 0.048, "shell_lt", segs=6, r_tip=0.014)
        body.cone((0.516, 0.854, 0.888), (0.562, 0.876, 0.968), 0.042, "shell_lt", segs=6, r_tip=0.012)
        for base, tip, r_base, r_tip in (
            ((0.448, 0.545, 0.600), (0.452, 0.510, 0.708), 0.060, 0.016),
            ((0.625, 0.575, 0.480), (0.732, 0.598, 0.510), 0.058, 0.015),
            ((0.275, 0.595, 0.492), (0.200, 0.642, 0.544), 0.052, 0.014),
            ((0.476, 0.664, 0.708), (0.478, 0.636, 0.828), 0.062, 0.016),
            ((0.628, 0.684, 0.598), (0.728, 0.716, 0.626), 0.054, 0.014),
            ((0.332, 0.700, 0.616), (0.264, 0.748, 0.686), 0.050, 0.014),
            ((0.558, 0.772, 0.750), (0.628, 0.800, 0.782), 0.046, 0.012),
            ((0.400, 0.772, 0.762), (0.344, 0.806, 0.812), 0.046, 0.012),
        ):
            body.cone(base, tip, r_base, "shell_lt", segs=6, r_tip=r_tip)

    bones = [
        ("Root", None, (0.0, 0.04, 0.17), (0.0, 0.02, 0.30)),
        ("Body", "Root", (0.0, 0.02, 0.30), (0.0, -0.04, 0.73)),
        ("Head", "Body", (0.0, -0.04, 0.73), (0.0, -0.08, 1.02)),
        ("Tail", "Body", (0.0, 0.24, 0.27), (0.46, 0.65, 0.58)),
        ("Arm.L", "Body", (0.285, -0.018, 0.602), (0.382, -0.225, 0.430)),
        ("Arm.R", "Body", (-0.285, -0.018, 0.602), (-0.382, -0.225, 0.430)),
        ("Leg.L", "Root", (0.220, 0.0, 0.245), (0.220, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.220, 0.0, 0.245), (-0.220, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# Rapidash -- athletic cream unicorn with spiraled horn, broad chest, crisp hooves, flame mane/tail/fetlocks
# --------------------------------------------------------------------------------------
def build_rapidash_v6(spec: dict):
    head_c = (0.0, -0.45, 1.07)
    head_r = (0.168, 0.198, 0.152)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "cream_sh": "#dfd2b4",
            "hoof": "#354466",
            "ear_pink": "#e89ca4",
            "flame": "#df3e20",
            "flame_mid": "#f48324",
            "flame_in": "#fde14a",
            "flame_dk": "#b82816",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.82, 0.78),
        sculpt_segs=14,
        sculpt_rings=8,
    )

    def _flame_billow(pts, r_profile, flat=1.35, wave_x=0.0, wave_z=0.0, phase=0.0, samples=2):
        """Plump, billowing, overlapping sculptural fire lobe with golden->orange->scarlet gradient (no thin quills!)."""
        sm = core.catmull([V(p) for p in pts], samples=samples)
        rp = core.catmull([V((r[0], r[1], 0.0)) if isinstance(r, (tuple, list)) else V((r, r * flat, 0.0)) for r in r_profile], samples=samples)
        m = len(sm)
        rings = []
        for i, (p, rr) in enumerate(zip(sm, rp)):
            t = i / max(1, m - 1)
            sw = (t ** 1.1) * math.sin(t * math.pi * 2.0 + phase)
            p_w = p + V((wave_x * sw, 0.0, wave_z * sw))
            tan = sm[min(i + 1, m - 1)] - sm[max(i - 1, 0)]
            if tan.length < 1e-6:
                tan = V((0.0, 1.0, 0.0))
            else:
                tan.normalize()
            u, v = core.ortho_frame(tan, V((0.0, 0.0, 1.0)))
            rx, rz = max(0.006, rr.x), max(0.006, rr.y)
            rings.append([
                p_w + u * rx,
                p_w + u * (rx * 0.55) + v * (rz * 0.78),
                p_w + v * (rz * 1.12),
                p_w - u * (rx * 0.55) + v * (rz * 0.78),
                p_w - u * rx,
                p_w - u * (rx * 0.65) - v * (rz * 0.72),
                p_w - v * (rz * 0.92),
                p_w + u * (rx * 0.65) - v * (rz * 0.72),
            ])

        def _pal(k, _i):
            u_t = k / max(1, m - 2)
            if u_t < 0.28:
                return "flame_in"
            if u_t < 0.62:
                return "flame_mid"
            if u_t < 0.88:
                return "flame"
            return "flame_dk"

        vr = body.loft(rings, _pal, closed=True, cap_start="flame_in")
        tip_tan = (sm[-1] - sm[-2]).normalized() if m >= 2 and (sm[-1] - sm[-2]).length > 1e-5 else V((0, 1, 0))
        body.fan(vr[-1], sm[-1] + tip_tan * 0.015, "flame_dk")

    def _flame_curtain(spine_pts, heights, widths, wave_x=0.025, samples=2):
        """Continuous solid undulating fire-curtain wall rising from neck/spine so mane has zero air gaps."""
        sp = core.catmull([V(p) for p in spine_pts], samples=samples)
        hs = core.catmull([V((h, w, 0.0)) for h, w in zip(heights, widths)], samples=samples)
        m = len(sp)
        rings = []
        for i, (p, hw) in enumerate(zip(sp, hs)):
            t = i / max(1, m - 1)
            h, w = hw.x, hw.y
            wx = wave_x * math.sin(t * math.pi * 3.0)
            # 6-point teardrop cross-section anchored inside neck/back at base, rising high to crest
            rings.append([
                p + V((0.0, 0.0, -0.02)),
                p + V((w * 0.55, 0.0, h * 0.22)),
                p + V((w * 0.36 + wx * 0.5, 0.0, h * 0.62)),
                p + V((wx, 0.0, h)),
                p + V((-w * 0.36 + wx * 0.5, 0.0, h * 0.62)),
                p + V((-w * 0.55, 0.0, h * 0.22)),
            ])

        def _c_pal(_k, i):
            if i in (0, 1, 5):
                return "flame_in"
            if i in (2, 4):
                return "flame_mid"
            return "flame"

        body.loft(rings, _c_pal, closed=True, cap_start="flame_in", cap_end="flame_mid")

    def _spiral_horn(base_p, tip_p, r_base=0.046, turns=3.4):
        """Crisp carved helical unicorn horn lofted with 3 deep spiral flutes deeply rooted in skull."""
        b, tp = V(base_p), V(tip_p)
        axis = (tp - b)
        hlen = axis.length
        ax_n = axis / max(1e-6, hlen)
        u, v = core.ortho_frame(ax_n, V((0.0, 1.0, 0.0)))
        n_rings, segs = 16, 12
        rings = []
        for k in range(n_rings):
            t = k / (n_rings - 1)
            c_p = b.lerp(tp, t)
            r_m = r_base * (1.0 - 0.86 * (t ** 0.92))
            ring = []
            for s in range(segs):
                th = 2.0 * math.pi * s / segs
                flute = 1.0 + 0.22 * math.cos(3.0 * th - t * turns * 2.0 * math.pi)
                rr = r_m * flute
                ring.append(c_p + u * (rr * math.cos(th)) + v * (rr * math.sin(th)))
            rings.append(ring)

        def _h_pal(k, s):
            return "horn" if ((k + s) % 4 < 2) else "cream_sh"

        vr = body.loft(rings, _h_pal, closed=True, cap_start="horn")
        body.fan(vr[-1], tp + ax_n * 0.015, "horn")

    # 1) Sculpted equine muzzle, alert ears, and deeply-seated spiraled unicorn horn
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere((0.086 * side, -0.455, 1.005), 0.072, 0.084, 0.064, "main", segs=8, rings=5)
        catmull_tube(
            body,
            [V((0.0, -0.44, 0.992)), V((0.0, -0.525, 0.976)), V((0.0, -0.578, 0.962))],
            [(0.106, 0.048), (0.078, 0.036), (0.052, 0.026)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="cream_sh",
        )
        for side in (1, -1):
            eb = V((0.054 * side, -0.415, 1.105))
            em = V((0.120 * side, -0.355, 1.240))
            et = V((0.168 * side, -0.285, 1.355))
            curved_blade(body, eb, em, et, 0.066, 0.072, 0.028, "main", "main", up_hint=V((0, -1, 0)))
            curved_blade(
                body,
                eb + V((0.008 * side, -0.012, 0.006)),
                em + V((0.004 * side, -0.014, 0.004)),
                et * 0.90 + eb * 0.10 + V((0.0, -0.010, 0.0)),
                0.040,
                0.044,
                0.012,
                "ear_pink",
                "ear_pink",
                up_hint=V((0, -1, 0)),
            )
        _spiral_horn((0.0, -0.455, 1.115), (0.0, -0.615, 1.565), r_base=0.046, turns=3.4)

    # 2) Graceful arched equine neck, broad chest & athletic horse torso
    body.tag = "body"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [V((0.0, -0.21, 0.57)), V((0.0, -0.30, 0.76)), V((0.0, -0.38, 0.93)), V((0.0, -0.44, 1.04))],
            [(0.178, 0.178), (0.142, 0.156), (0.118, 0.132), (0.112, 0.120)],
            segs=12,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sphere((0.0, -0.21, 0.55), 0.188, 0.188, 0.180, "main", segs=14, rings=8)
        catmull_tube(
            body,
            [V((0.0, -0.22, 0.55)), V((0.0, -0.02, 0.54)), V((0.0, 0.15, 0.55)), V((0.0, 0.32, 0.57)), V((0.0, 0.43, 0.55))],
            [(0.188, 0.180), (0.168, 0.165), (0.164, 0.160), (0.182, 0.174), (0.126, 0.116)],
            segs=14,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="cream_sh",
            up_hint=V((0, 0, 1)),
        )
        for side in (1, -1):
            body.sphere((0.148 * side, -0.21, 0.52), 0.086, 0.112, 0.112, "main", segs=10, rings=6)
            body.sphere((0.148 * side, 0.29, 0.54), 0.092, 0.118, 0.118, "main", segs=10, rings=6)

    # 3) Lush, continuous, billowing golden-orange-scarlet fire mane (zero porcupine gaps!)
    body.tag = "head"
    with mat_slot(body, "matte"):
        # Deep skull anchor (<= 0.38 * head_r!) + broad billowing crown plume
        body.sphere((0.0, -0.43, 1.115), 0.084, 0.092, 0.082, "flame_in", segs=9, rings=5)
        _flame_billow(
            [(0.0, -0.43, 1.115), (0.0, -0.34, 1.24), (0.0, -0.15, 1.34), (0.0, 0.09, 1.38)],
            [0.080, 0.118, 0.095, 0.022], flat=1.35, wave_x=0.025, wave_z=0.028, phase=0.2,
        )
        for side in (1, -1):
            _flame_billow(
                [(0.028 * side, -0.42, 1.105), (0.068 * side, -0.30, 1.20), (0.075 * side, -0.10, 1.28), (0.050 * side, 0.12, 1.31)],
                [0.064, 0.092, 0.074, 0.018], flat=1.28, wave_x=0.020 * side, wave_z=0.022, phase=1.0,
            )

    body.tag = "body"
    with mat_slot(body, "matte"):
        # Solid continuous fire curtain anchored cleanly along neck & withers (zero gaps!)
        _flame_curtain(
            [V((0.0, -0.37, 1.04)), V((0.0, -0.29, 0.90)), V((0.0, -0.19, 0.76)), V((0.0, -0.04, 0.66)), V((0.0, 0.16, 0.64))],
            [0.24, 0.30, 0.32, 0.28, 0.18],
            [0.14, 0.17, 0.18, 0.15, 0.10],
            wave_x=0.022,
        )
        # Broad overlapping sculpted fire billows swirling out of the curtain
        _flame_billow(
            [(0.0, -0.34, 1.04), (0.0, -0.14, 1.17), (0.0, 0.12, 1.25), (0.0, 0.36, 1.27)],
            [0.088, 0.124, 0.098, 0.022], flat=1.35, wave_x=-0.030, wave_z=0.032, phase=0.8,
        )
        _flame_billow(
            [(0.0, -0.26, 0.92), (0.0, -0.04, 1.04), (0.0, 0.22, 1.12), (0.0, 0.45, 1.13)],
            [0.086, 0.120, 0.096, 0.020], flat=1.32, wave_x=0.030, wave_z=0.028, phase=1.9,
        )
        _flame_billow(
            [(0.0, -0.15, 0.76), (0.0, 0.08, 0.87), (0.0, 0.32, 0.94), (0.0, 0.52, 0.96)],
            [0.076, 0.108, 0.085, 0.018], flat=1.30, wave_x=-0.024, wave_z=0.024, phase=2.9,
        )
        for side in (1, -1):
            _flame_billow(
                [(0.042 * side, -0.24, 0.86), (0.082 * side, -0.02, 0.97), (0.088 * side, 0.24, 1.03), (0.062 * side, 0.44, 1.04)],
                [0.072, 0.098, 0.076, 0.018], flat=1.25, wave_x=0.025 * side, wave_z=0.024, phase=1.4,
            )

    # 4) Grand billowing S-curved blazing fire-cloud tail rooted deeply in croup (cleanly framed!)
    body.tag = "tail"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.42, 0.57), 0.140, 0.148, 0.134, "flame_in", segs=10, rings=6)
        # Main broad billowing central flame-cloud plume
        _flame_billow(
            [(0.0, 0.41, 0.57), (0.0, 0.62, 0.77), (0.0, 0.86, 0.99), (0.0, 1.05, 1.18), (0.0, 1.16, 1.29)],
            [0.125, 0.178, 0.165, 0.112, 0.026], flat=1.28, wave_x=0.045, wave_z=0.034, phase=0.4,
        )
        _flame_billow(
            [(0.0, 0.41, 0.55), (0.0, 0.68, 0.66), (0.0, 0.94, 0.80), (0.0, 1.14, 0.92)],
            [0.108, 0.145, 0.118, 0.024], flat=1.25, wave_x=-0.040, wave_z=0.028, phase=1.8,
        )
        for side in (1, -1):
            _flame_billow(
                [(0.055 * side, 0.42, 0.58), (0.125 * side, 0.65, 0.76), (0.115 * side, 0.88, 0.98), (0.135 * side, 1.04, 1.14)],
                [0.095, 0.138, 0.112, 0.024], flat=1.24, wave_x=0.035 * side, wave_z=0.028, phase=1.1,
            )
            _flame_billow(
                [(0.048 * side, 0.42, 0.54), (0.112 * side, 0.66, 0.62), (0.122 * side, 0.90, 0.73), (0.105 * side, 1.08, 0.84)],
                [0.082, 0.118, 0.092, 0.020], flat=1.20, wave_x=0.030 * side, wave_z=0.022, phase=2.4,
            )

    # 5) 4 athletic equine legs with sculpted joints, dark cloven hooves at Z=0 + lush curling fetlock flames
    leg_specs = (
        ("arm_l", 0.164, -0.21, True, 1),
        ("arm_r", -0.164, -0.21, True, -1),
        ("leg_l", 0.166, 0.30, False, 1),
        ("leg_r", -0.166, 0.30, False, -1),
    )
    for tag, lx, ly, is_front, side in leg_specs:
        body.tag = tag
        with mat_slot(body, "matte"):
            if is_front:
                pts_l = [V((lx, ly, 0.53)), V((lx, ly + 0.015, 0.35)), V((lx, ly - 0.012, 0.28)), V((lx, ly - 0.005, 0.13)), V((lx, ly - 0.032, 0.055))]
                rads_l = [(0.082, 0.092), (0.054, 0.058), (0.048, 0.050), (0.036, 0.038), (0.042, 0.044)]
                hoof_c = V((lx, ly - 0.034, 0.055))
                hoof_b = V((lx, ly - 0.044, 0.003))
                fet_p = V((lx, ly - 0.008, 0.095))
            else:
                pts_l = [V((lx, ly, 0.54)), V((lx, ly - 0.045, 0.38)), V((lx, ly + 0.042, 0.27)), V((lx, ly + 0.012, 0.13)), V((lx, ly - 0.022, 0.055))]
                rads_l = [(0.088, 0.100), (0.062, 0.068), (0.050, 0.056), (0.036, 0.040), (0.042, 0.044)]
                hoof_c = V((lx, ly - 0.024, 0.055))
                hoof_b = V((lx, ly - 0.034, 0.003))
                fet_p = V((lx, ly + 0.004, 0.095))

            catmull_tube(body, pts_l, rads_l, segs=10, samples=2, pal_fn="main", cap_start="main", cap_end="cream_sh")

            with mat_slot(body, "gloss"):
                body.cone(hoof_c, hoof_b, (0.048, 0.052), "hoof", segs=8, r_tip=0.052)
                for c_side in (-1, 1):
                    body.cone(
                        hoof_c + V((0.020 * c_side, -0.012, -0.008)),
                        hoof_b + V((0.024 * c_side, -0.022, 0.002)),
                        (0.024, 0.030),
                        "hoof",
                        segs=6,
                        r_tip=0.026,
                    )

            body.sphere(fet_p, 0.054, 0.060, 0.044, "flame_in", segs=8, rings=4)
            _flame_billow(
                [fet_p + V((0.0, 0.015, 0.0)), fet_p + V((0.008 * side, 0.095, 0.125)), fet_p + V((0.012 * side, 0.155, 0.275))],
                [0.044, 0.060, 0.014], flat=1.22, wave_x=0.014 * side, wave_z=0.014, phase=0.5, samples=2,
            )
            _flame_billow(
                [fet_p + V((0.016 * side, 0.012, -0.005)), fet_p + V((0.032 * side, 0.080, 0.085)), fet_p + V((0.036 * side, 0.130, 0.185))],
                [0.036, 0.048, 0.012], flat=1.18, wave_x=0.012 * side, wave_z=0.010, phase=1.7, samples=2,
            )
            _flame_billow(
                [fet_p + V((-0.016 * side, 0.012, -0.005)), fet_p + V((-0.026 * side, 0.075, 0.075)), fet_p + V((-0.028 * side, 0.118, 0.165))],
                [0.034, 0.044, 0.012], flat=1.18, wave_x=-0.010 * side, wave_z=0.010, phase=2.4, samples=2,
            )

    bones = [
        ("Root", None, (0.0, 0.02, 0.44), (0.0, 0.02, 0.56)),
        ("Body", "Root", (0.0, 0.02, 0.54), (0.0, -0.24, 0.58)),
        ("Head", "Body", (0.0, -0.30, 0.75), (0.0, -0.45, 1.07)),
        ("Tail", "Body", tuple(V((0.0, 0.42, 0.57))), (0.0, 0.90, 0.96)),
        ("Arm.L", "Body", (0.164, -0.21, 0.52), (0.164, -0.24, 0.02)),
        ("Arm.R", "Body", (-0.164, -0.21, 0.52), (-0.164, -0.24, 0.02)),
        ("Leg.L", "Body", (0.166, 0.30, 0.52), (0.166, 0.28, 0.02)),
        ("Leg.R", "Body", (-0.166, 0.30, 0.52), (-0.166, 0.28, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


CUSTOM_BUILDERS = {
    "bellsproutjoe": build_bellsprout_v6,
    "weepinbelljoe": build_pitcher_v6,
    "victreebeljoe": build_victreebel,
    "tentacooljoe": build_tentacool_v6,
    "tentacrueljoe": build_tentacruel_v6,
    "gravelerjoe": build_graveler_v6,
    "rapidashjoe": build_rapidash_v6,
    "slowpokejoe": build_slowpoke_v6,
    "slowbrojoe": build_slowbro_v6,
}
