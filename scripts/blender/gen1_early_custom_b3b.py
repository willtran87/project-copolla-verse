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
    head_c = (0.0, -0.075, 0.720)
    head_r = (0.228, 0.225, 0.230)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"maw": "#24141c", "vein": "#9bd277", "under": "#357d3a", "stem": "#8f6b3e", "lip": "#eba2b2", "leaf": "#4cb050"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="hi",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
    )
    # Larger vibrant rounded golden-yellow bulb head + cute pouty pink-rimmed lower mouth-lip cleanly below Joe's chin
    body.tag = "head"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.035, 0.795), 0.205, 0.210, 0.210, "hi", segs=14, rings=9)
        body.sphere((0.0, -0.095, 0.595), 0.155, 0.160, 0.130, "hi", segs=14, rings=7)
    mc = V((0.0, -0.212, 0.502))
    axis = V((0.0, -1.0, -0.40))
    prof = [
        (-0.075, 0.064, 0.064),
        (-0.020, 0.066, 0.066),
        (0.015, 0.082, 0.082),
        (0.048, 0.090, 0.090),
        (0.062, 0.078, 0.078),
        (0.050, 0.058, 0.058),
        (0.022, 0.044, 0.044),
        (-0.010, 0.036, 0.036),
    ]
    band_pal = ["hi", "lip", "lip", "lip", "lip", "maw", "maw"]
    lathe(body, mc, axis, prof, lambda k, _i: band_pal[k], segs=16, cap_start="hi", cap_end="maw")

    # Graceful S-curved slender brown vine stem (pronounced organic S-bend, strictly L/R symmetric)
    body.tag = "body"
    stem_pts = [
        V((0.0, 0.020, 0.050)),
        V((0.0, 0.155, 0.180)),
        V((0.0, 0.145, 0.330)),
        V((0.0, -0.015, 0.480)),
        V((0.0, -0.050, 0.620)),
    ]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            stem_pts,
            [(0.030, 0.030), (0.022, 0.022), (0.021, 0.021), (0.023, 0.023), (0.028, 0.028)],
            segs=10,
            samples=5,
            pal_fn="stem",
            cap_start="stem",
            cap_end="stem",
        )
        # Stem-node collar at leaf-hand attachment
        body.sphere((0.0, 0.145, 0.330), 0.042, 0.040, 0.042, "stem", segs=9, rings=5)

    # Two lush organically curved sweeping emerald side leaf-arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        ctrl = [
            (0.012 * side, 0.145, 0.330),
            (0.185 * side, 0.065, 0.410),
            (0.385 * side, -0.025, 0.470),
            (0.545 * side, -0.075, 0.415),
        ]
        with mat_slot(body, "matte"):
            veined_leaf(body, ctrl, 0.40, "leaf", "vein", "under", up_hint=(0.14 * side, -0.45, 1.0), thick=0.016, droop=0.34, n_veins=4, w_peak=0.48)

    # Splayed curly vine root-feet grounded solidly at z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            root_paths = [
                [V((0.01 * side, 0.02, 0.06)), V((0.09 * side, -0.02, 0.068)), V((0.18 * side, -0.08, 0.036)), V((0.25 * side, -0.12, 0.010)), V((0.28 * side, -0.09, 0.010))],
                [V((0.01 * side, 0.02, 0.06)), V((0.11 * side, 0.03, 0.058)), V((0.21 * side, 0.02, 0.028)), V((0.28 * side, 0.04, 0.010))],
                [V((0.01 * side, 0.02, 0.06)), V((0.08 * side, 0.07, 0.055)), V((0.15 * side, 0.12, 0.026)), V((0.21 * side, 0.15, 0.010))],
            ]
            for rp in root_paths:
                rad = [(0.024, 0.022), (0.019, 0.018), (0.014, 0.013), (0.010, 0.010)]
                if len(rp) == 5:
                    rad.append((0.008, 0.008))
                catmull_tube(body, rp, rad, segs=7, samples=3, pal_fn="stem", cap_start="stem", cap_end="stem")
                body.sphere(rp[-1] + V((0.0, 0.0, -0.002)), 0.010, 0.010, 0.008, "stem", segs=6, rings=3)

    bones = [
        ("Root", None, (0.0, 0.03, 0.04), (0.0, 0.06, 0.16)),
        ("Body", "Root", (0.0, 0.06, 0.16), (0.0, 0.03, 0.52)),
        ("Head", "Body", (0.0, 0.03, 0.52), (0.0, -0.04, 0.94)),
        ("Tail", "Root", (0.0, 0.05, 0.08), (0.0, 0.15, 0.04)),
        ("Arm.L", "Body", (0.012, 0.145, 0.330), (0.54, -0.07, 0.42)),
        ("Arm.R", "Body", (-0.012, 0.145, 0.330), (-0.54, -0.07, 0.42)),
        ("Leg.L", "Root", (0.015, 0.03, 0.06), (0.25, -0.10, 0.02)),
        ("Leg.R", "Root", (-0.015, 0.03, 0.06), (-0.25, -0.10, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=head_c)


def build_pitcher_v6(spec: dict):
    is_v = spec["id"] == "victreebeljoe"
    if is_v:
        head_c = (0.0, -0.115, 0.425)
        head_r = (0.225, 0.225, 0.205)
    else:
        head_c = (0.0, -0.060, 0.575)
        head_r = (0.205, 0.195, 0.210)
    hx, hy, hz = head_c
    pal_extra = {"maw": "#2e1022", "vein": "#9bd277", "fang": "#f4f1e4", "under": "#3b8a40", "stem": "#8f6b3e", "spot": "#8da62c", "lip": "#eba2b2", "horn": "#9c7a38", "leaf": "#52b850", "wing": "#52b850"}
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

    # ---- Lush smooth pear-shaped pitcher body (Victreebel) / plump hanging bell (Weepinbell)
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
            (0.07, 0.05, 0.15, 0.14, 0.15),
            (0.15, 0.03, 0.27, 0.22, 0.26),
            (0.26, 0.01, 0.31, 0.24, 0.29),
            (0.38, -0.01, 0.30, 0.21, 0.26),
            (0.50, -0.02, 0.26, 0.18, 0.23),
            (0.61, -0.02, 0.21, 0.16, 0.19),
            (0.70, -0.01, 0.15, 0.13, 0.15),
            (0.76, -0.01, 0.09, 0.09, 0.09),
        ]
    sec = core.Sec(keys, pf=1.0, pb=1.0)
    zs = [k[0] for k in keys]
    tag_split = 0.30 if is_v else 0.38

    def bell_tag(k, n):
        return "body" if zs[min(k, len(zs) - 1)] < tag_split else "head"

    with mat_slot(body, "matte"):
        loft_tagged(body, [sec.ring(z, segs) for z in zs], "main", bell_tag, cap_start="main", cap_end="main")

    # ---- Wide smoothly flared pink-rimmed mouth (Victreebel) / clean curved pink-rimmed mouth (Weepinbell)
    body.tag = "head"
    if is_v:
        mc = V((0.0, -0.02, 0.815))
        axis = V((0.0, -0.82, 0.58))
        lip_r = (0.335, 0.265)
    else:
        mc = V((0.0, -0.242, 0.268))
        axis = V((0.0, -0.95, -0.30))
        lip_r = (0.190, 0.118)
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
            (-0.055, lrx * 0.82, lry * 0.82),
            (-0.010, lrx * 0.88, lry * 0.88),
            (0.018, lrx * 0.96, lry * 0.96),
            (0.044, lrx * 1.04, lry * 1.04),
            (0.058, lrx * 1.04, lry * 1.04),
            (0.056, lrx * 0.90, lry * 0.90),
            (0.040, lrx * 0.78, lry * 0.78),
            (0.022, lrx * 0.66, lry * 0.66),
            (0.008, lrx * 0.56, lry * 0.56),
        ]
    if is_v:
        band_pal = ["main", "burgundy", "burgundy", "burgundy_hi", "burgundy", "maw", "maw", "maw"]
    else:
        band_pal = ["main", "lip", "lip", "lip", "lip", "maw", "maw", "maw"]
    lathe(body, mc, axis, prof, lambda k, _i: band_pal[k], segs=22 if is_v else 18, cap_start="main", cap_end="maw")
    u_ax, v_ax = core.ortho_frame(a_n, V((0, 0, 1)))
    with mat_slot(body, "matte"):
        if is_v:
            body.sphere(mc + a_n * 0.025 + V((0, 0, -0.01)), lrx * 0.44, lry * 0.28, lry * 0.28, "burgundy_hi", segs=8, rings=4)
        else:
            body.sphere(mc + a_n * 0.024 + V((0, 0, -0.024)), lrx * 0.42, lry * 0.22, lry * 0.24, "lip", segs=8, rings=4)
    if is_v:
        for i in (-1, 1):
            ang = math.pi * (0.5 + 0.24 * i)
            bp = mc + a_n * 0.085 + u_ax * (lrx * 0.78 * math.cos(ang)) + v_ax * (lry * 0.78 * math.sin(ang))
            tp = bp + a_n * (0.01) - (u_ax * math.cos(ang) * lrx + v_ax * math.sin(ang) * lry).normalized() * 0.065
            with mat_slot(body, "gloss"):
                body.cone(bp, tp, 0.022, "fang", segs=5)
    else:
        for i in (1, 3):
            ang = math.pi * (1.12 + 0.76 * i / 4.0)
            bp = mc + a_n * 0.048 + u_ax * (lrx * 0.72 * math.cos(ang)) + v_ax * (lry * 0.72 * math.sin(ang))
            tp = bp + a_n * (-0.018) - (u_ax * math.cos(ang) * lrx + v_ax * math.sin(ang) * lry).normalized() * 0.032
            with mat_slot(body, "gloss"):
                body.cone(bp, tp, 0.011, "fang", segs=5)

    # ---- Darker-olive freckles/spots on the bell (flush symmetric patches, clear of face & mouth)
    if is_v:
        spot_specs = [
            (-0.98, 0.26), (0.98, 0.26),
            (-1.85, 0.20), (1.85, 0.20),
            (-2.45, 0.35), (2.45, 0.35),
            (-0.68, 0.14), (0.68, 0.14),
            (-1.35, 0.54), (1.35, 0.54),
            (-2.75, 0.64), (2.75, 0.64),
            (-1.90, 0.70), (1.90, 0.70),
            (3.14, 0.26), (3.14, 0.74),
        ]
    else:
        spot_specs = [
            (-1.35, 0.28), (1.35, 0.32),
            (-2.00, 0.20), (2.00, 0.18),
            (-2.50, 0.38), (2.50, 0.36),
            (-1.10, 0.14), (1.10, 0.14),
            (-1.60, 0.50), (1.60, 0.50),
            (3.14, 0.26), (3.14, 0.48),
        ]
    for ang, zz in spot_specs:
        cy, rx, ryf, ryb = sec.at(zz)
        px = rx * math.sin(ang)
        py = cy + (ryf if math.cos(ang) < 0 else ryb) * math.cos(ang)
        nrm = V((px, py - cy, 0.0))
        nrm = nrm.normalized() if nrm.length > 1e-5 else V((0, -1, 0))
        pos = V((px, py, zz)) - nrm * (0.024 if is_v else 0.020)
        body.tag = "body" if zz < tag_split else "head"
        with mat_slot(body, "matte"):
            body.sphere(pos, 0.042, 0.018, 0.036 if is_v else 0.034, "spot", segs=8, rings=4)

    # ---- Top: smooth curled brown rear vine-hook (Weepinbell) / arching spotted canopy leaf-lid (Victreebel)
    if not is_v:
        body.tag = "tail"
        stem = [(0.0, 0.0, 0.74), (0.02, 0.04, 0.88), (0.08, 0.10, 0.99), (0.16, 0.14, 1.00), (0.20, 0.13, 0.92), (0.15, 0.10, 0.86)]
        rad = [(0.036, 0.036), (0.030, 0.030), (0.026, 0.026), (0.021, 0.021), (0.016, 0.016), (0.008, 0.008)]
        with mat_slot(body, "matte"):
            catmull_tube(body, stem, rad, segs=8, samples=4, pal_fn="stem", cap_start="stem", cap_end="stem")
            lathe(body, (0.0, -0.005, 0.745), (0, 0, 1), [(-0.025, 0.10, 0.09), (0.0, 0.12, 0.11), (0.025, 0.08, 0.075), (0.055, 0.040, 0.040)], "dark", segs=10, cap_start="dark", cap_end="dark")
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

    # ---- Two big lush organically curving side leaves solidly rooted into the sides
    if is_v:
        leaf_specs = [
            ([(0.24, 0.01, 0.30), (0.48, -0.02, 0.42), (0.72, -0.02, 0.60), (0.90, 0.02, 0.72)], 0.60, (0.22, -1.0, 0.38)),
        ]
    else:
        leaf_specs = [
            ([(0.21, 0.01, 0.42), (0.42, 0.02, 0.58), (0.64, 0.03, 0.70), (0.80, 0.01, 0.66)], 0.52, (0.20, -1.0, 0.32)),
        ]
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            collar_p = (0.27 * side, 0.01, 0.30) if is_v else (0.22 * side, 0.01, 0.42)
            body.sphere(collar_p, 0.068 if is_v else 0.056, 0.064 if is_v else 0.054, 0.064 if is_v else 0.054, "under", segs=8, rings=5)
        body.tag = tag
        for ctrl, wd, upv in leaf_specs:
            c2 = [(p[0] * side, p[1], p[2]) for p in ctrl]
            with mat_slot(body, "matte"):
                veined_leaf(body, c2, wd, "leaf", "vein", "under", up_hint=(upv[0] * side, upv[1], upv[2]), thick=0.018, droop=0.46, n_veins=5 if is_v else 4, w_peak=0.44)
                catmull_tube(body, c2, [(0.024, 0.020), (0.018, 0.015), (0.013, 0.011), (0.006, 0.006)], segs=6, samples=2, pal_fn="vein", cap_start="vein", cap_end="vein")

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
        ("Tail", "Body", (0.0, 0.25, 0.18) if is_v else (0.0, 0.0, 0.78), (0.0, 0.42, 0.36) if is_v else (0.16, 0.12, 0.90)),
        ("Arm.L", "Body", (0.22, 0.02, 0.34), (0.72, 0.02, 0.62)),
        ("Arm.R", "Body", (-0.22, 0.02, 0.34), (-0.72, 0.02, 0.62)),
        ("Leg.L", "Root", (0.12, 0.0, 0.14), (0.12, -0.04, 0.05)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.14), (-0.12, -0.04, 0.05)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=head_c, hover_z=0.06)


def build_victreebel(spec: dict):
    """Dedicated Gen-1 Victreebel (#071): chunky faceted yellow-green pitcher, coral rim, arched lid & side leaf-wings."""
    head_c = (0.0, -0.136, 0.422)
    head_r = (0.198, 0.208, 0.190)
    hx, hy, hz = head_c
    pal_extra = {
        "maw": "#321126",
        "vein": "#9bd277",
        "fang": "#f4f1e4",
        "under": "#3b8a40",
        "stem": "#4c9e44",
        "spot": "#8ea82b",
        "lip": "#eba2b2",
        "coral_hi": "#f4bcc8",
        "coral_dk": "#cc7187",
        "leaf": "#52b850",
        "wing": "#52b850",
    }
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra=pal_extra,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=14,
        sculpt_rings=8,
    )

    def _lean_leaf(ctrl, width, pal_top, pal_vein, pal_under, up_hint=(0, 0, 1), thick=0.020, droop=0.36, w_peak=0.42, n_veins=2, samples=3):
        pts = core.catmull([V(p) for p in ctrl], samples=samples)
        m = len(pts)
        expo = math.log(0.5) / math.log(max(0.05, min(0.95, w_peak)))

        def w_of(t):
            if t > 0.985:
                return 0.008
            base = math.sin(math.pi * (t ** expo)) ** 0.78
            return max(0.010, width * (0.10 + 0.90 * base))

        frames = []
        rings = []
        for i, p in enumerate(pts):
            t = i / max(1, m - 1)
            tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, V(up_hint))
            hw = w_of(t) * 0.5
            frames.append((p, u, v, hw))
            d = droop * hw
            rings.append([
                p + u * (-hw) + v * (-d),
                p + u * (-0.48 * hw) + v * (-d * 0.30 + thick * 0.55),
                p + u * (-0.10 * hw) + v * (thick * 1.05),
                p + u * (0.10 * hw) + v * (thick * 1.05),
                p + u * (0.48 * hw) + v * (-d * 0.30 + thick * 0.55),
                p + u * hw + v * (-d),
                p + u * (0.45 * hw) + v * (-d * 0.38 - thick * 0.50),
                p + v * (-thick * 0.85),
                p + u * (-0.45 * hw) + v * (-d * 0.38 - thick * 0.50),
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
                h = float(np.interp(abs(s), [0.0, 0.10, 0.48, 1.0], [thick * 1.05, thick * 1.05, -d * 0.30 + thick * 0.55, -d]))
                return p + u * (s * hw) + v * (h + 0.004)

            for j in range(n_veins):
                t0 = 0.22 + 0.48 * j / max(1, n_veins)
                t1 = min(0.90, t0 + 0.22)
                for s_side in (-1.0, 1.0):
                    pa = _surf(t0, 0.0)
                    pb = _surf((t0 + t1) * 0.5, s_side * 0.45)
                    pc = _surf(t1, s_side * 0.82)
                    catmull_tube(body, [pa, pb, pc], [(0.006, 0.006), (0.005, 0.005), (0.003, 0.003)], segs=4, samples=1, pal_fn=pal_vein, cap_start=pal_vein, cap_end=pal_vein)

    # ---- Chunky plump yellow-green pitcher body (16 segs x 9 rings for crisp low-poly facets)
    segs = 16
    keys = [
        (0.05, 0.04, 0.17, 0.16, 0.17),
        (0.13, 0.03, 0.34, 0.30, 0.32),
        (0.23, 0.01, 0.40, 0.34, 0.36),
        (0.34, -0.02, 0.36, 0.30, 0.32),
        (0.44, -0.03, 0.30, 0.25, 0.27),
        (0.54, -0.03, 0.26, 0.22, 0.23),
        (0.64, -0.02, 0.24, 0.21, 0.22),
        (0.73, -0.01, 0.25, 0.23, 0.23),
        (0.78, -0.01, 0.23, 0.21, 0.21),
    ]
    sec = core.Sec(keys, pf=1.0, pb=1.0)
    zs = [k[0] for k in keys]
    tag_split = 0.29

    def bell_tag(k, _n):
        return "body" if zs[min(k, len(zs) - 1)] < tag_split else "head"

    with mat_slot(body, "matte"):
        loft_tagged(body, [sec.ring(z, segs) for z in zs], "main", bell_tag, cap_start="main", cap_end="maw")

    # ---- Thick sculpted rounded pink-coral pitcher rim collar curving cleanly around top opening
    body.tag = "head"
    mc = V((0.0, -0.015, 0.770))
    axis = V((0.0, -0.50, 0.866))
    a_n = axis.normalized()
    lrx, lry = 0.310, 0.270
    prof = [
        (-0.065, lrx * 0.74, lry * 0.74),
        (-0.012, lrx * 0.84, lry * 0.84),
        (0.034, lrx * 0.98, lry * 0.98),
        (0.075, lrx * 1.09, lry * 1.09),
        (0.108, lrx * 1.06, lry * 1.06),
        (0.114, lrx * 0.92, lry * 0.92),
        (0.092, lrx * 0.78, lry * 0.78),
        (0.042, lrx * 0.66, lry * 0.66),
        (-0.025, lrx * 0.56, lry * 0.56),
    ]
    band_pal = ["main", "coral_dk", "lip", "coral_hi", "lip", "coral_dk", "maw", "maw"]
    lathe(body, mc, axis, prof, lambda k, _i: band_pal[k], segs=16, cap_start="main", cap_end="maw")
    u_ax, v_ax = core.ortho_frame(a_n, V((0, 0, 1)))
    with mat_slot(body, "matte"):
        body.sphere(mc + a_n * 0.020 + V((0, 0, -0.01)), lrx * 0.40, lry * 0.24, lry * 0.24, "lip", segs=8, rings=4)
    for i in (-1, 1):
        ang = math.pi * (0.5 + 0.24 * i)
        bp = mc + a_n * 0.078 + u_ax * (lrx * 0.76 * math.cos(ang)) + v_ax * (lry * 0.76 * math.sin(ang))
        tp = bp + a_n * 0.01 - (u_ax * math.cos(ang) * lrx + v_ax * math.sin(ang) * lry).normalized() * 0.062
        with mat_slot(body, "gloss"):
            body.cone(bp, tp, 0.021, "fang", segs=5)

    # ---- Clean flush darker olive-green patches on pitcher sides & back (ang=0 is +Y back; clear of front face)
    patch_specs = [
        (-0.85, 0.20, 0.072), (0.85, 0.20, 0.072),
        (-1.45, 0.26, 0.068), (1.45, 0.26, 0.068),
        (-2.10, 0.19, 0.064), (2.10, 0.19, 0.064),
        (-1.30, 0.52, 0.062), (1.30, 0.52, 0.062),
        (0.0, 0.24, 0.076), (0.0, 0.56, 0.068),
    ]
    for ang, zz, rad in patch_specs:
        cy, rx, ryf, ryb = sec.at(zz)
        px = rx * math.sin(ang)
        py = cy + (ryf if math.cos(ang) < 0 else ryb) * math.cos(ang)
        nrm = V((px, py - cy, 0.0))
        nrm = nrm.normalized() if nrm.length > 1e-5 else V((0, 1, 0))
        pos = V((px, py, zz)) - nrm * 0.018
        body.tag = "body" if zz < tag_split else "head"
        u_p = V((-nrm.y, nrm.x, 0.0)).normalized()
        v_p = V((0.0, 0.0, 1.0))
        ring_a = [pos - nrm * 0.012 + u_p * (rad * math.cos(a)) + v_p * (rad * 0.85 * math.sin(a)) for a in [2.0 * math.pi * k / 8.0 for k in range(8)]]
        ring_b = [pos + nrm * 0.012 + u_p * (rad * 0.78 * math.cos(a)) + v_p * (rad * 0.68 * math.sin(a)) for a in [2.0 * math.pi * k / 8.0 for k in range(8)]]
        with mat_slot(body, "matte"):
            body.loft([ring_a, ring_b], "spot", closed=True, cap_start="spot", cap_end="spot")

    # ---- Sculpted overhanging green leaf-lid arching over mouth
    body.tag = "head"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.19, 0.72), 0.058, 0.058, 0.054, "under", segs=8, rings=4)
        lid_stem = [(0.0, 0.19, 0.72), (0.0, 0.24, 0.90), (0.0, 0.14, 1.04), (0.0, -0.02, 1.06)]
        catmull_tube(body, lid_stem, [(0.042, 0.042), (0.034, 0.034), (0.028, 0.028), (0.018, 0.018)], segs=7, samples=3, pal_fn="stem", cap_start="stem", cap_end="stem")
        _lean_leaf(
            [(0.0, 0.04, 1.03), (0.0, -0.10, 1.11), (0.0, -0.28, 1.06), (0.0, -0.43, 0.94)],
            0.58, "leaf", "vein", "under", up_hint=(0, -0.35, 1), thick=0.024, droop=0.40, w_peak=0.42, n_veins=3, samples=3,
        )
        for sx, sy, sz in ((-0.11, -0.16, 1.09), (0.11, -0.16, 1.09), (0.0, -0.28, 1.06)):
            body.sphere((sx, sy, sz), 0.034, 0.034, 0.014, "spot", segs=7, rings=3)

    # ---- Gracefully angled pointed green leaf-wings cleanly seated into pitcher sides
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.31 * side, 0.0, 0.29), 0.064, 0.060, 0.060, "under", segs=8, rings=4)
        body.tag = tag
        ctrl = [(0.29 * side, 0.0, 0.29), (0.50 * side, -0.02, 0.36), (0.69 * side, -0.02, 0.48), (0.83 * side, 0.02, 0.60)]
        with mat_slot(body, "matte"):
            _lean_leaf(ctrl, 0.35, "leaf", "vein", "under", up_hint=(0.28 * side, -0.92, 0.36), thick=0.019, droop=0.34, w_peak=0.40, n_veins=3, samples=3)
            catmull_tube(body, ctrl, [(0.022, 0.018), (0.016, 0.014), (0.011, 0.010), (0.005, 0.005)], segs=6, samples=2, pal_fn="vein", cap_start="vein", cap_end="vein")

    # ---- Graceful curling green vine-tail anchored smoothly to back of pitcher
    body.tag = "tail"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.25, 0.20), 0.056, 0.056, 0.052, "under", segs=8, rings=4)
        vine = [(0.0, 0.25, 0.20), (0.0, 0.46, 0.18), (0.0, 0.60, 0.30), (0.0, 0.56, 0.48), (0.0, 0.44, 0.58), (0.0, 0.50, 0.70)]
        rad = [(0.036, 0.036), (0.030, 0.030), (0.024, 0.024), (0.019, 0.019), (0.015, 0.015), (0.011, 0.011)]
        catmull_tube(body, vine, rad, segs=8, samples=4, pal_fn="stem", cap_start="stem", cap_end="stem")
        tip = V(vine[-1])
        _lean_leaf([tip, tip + V((0.0, -0.02, 0.09)), tip + V((0.0, -0.05, 0.20))], 0.19, "leaf", "vein", "under", up_hint=(0, -1, 0.3), thick=0.014, droop=0.25, n_veins=2, samples=2)

    bones = [
        ("Root", None, (0.0, 0.0, 0.06), (0.0, 0.0, 0.26)),
        ("Body", "Root", (0.0, 0.0, 0.26), (0.0, 0.0, hz)),
        ("Head", "Body", (0.0, hy, hz), (0.0, hy, 0.88)),
        ("Tail", "Body", (0.0, 0.25, 0.20), (0.0, 0.44, 0.42)),
        ("Arm.L", "Body", (0.28, 0.0, 0.29), (0.76, 0.0, 0.54)),
        ("Arm.R", "Body", (-0.28, 0.0, 0.29), (-0.76, 0.0, 0.54)),
        ("Leg.L", "Root", (0.12, 0.0, 0.14), (0.12, -0.04, 0.05)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.14), (-0.12, -0.04, 0.05)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=head_c, hover_z=0.06)


# --------------------------------------------------------------------------------------
# Tentacool & Tentacruel
# --------------------------------------------------------------------------------------
def build_tentacool_v6(spec: dict):
    flush_c = (0.0, -0.078, 0.56)
    flush_r = (0.196, 0.182, 0.178)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "bell_hi": "#68b8f0",
            "bell_mid": "#3f94dc",
            "bell_dk": "#2668a8",
            "ruby": "#de2240",
            "ruby_hi": "#ff627e",
            "ruby_dk": "#961228",
            "tent_mid": "#8a98ae",
            "skirt_dk": "#182230",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.72, 0.68),
        flush_tag="body",
        flush_protrude=0.016,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Tall bulbous faceted azure jellyfish bell dome (16-seg x 10-ring jewel-faceted silhouette)
        body.sphere((0.0, 0.0, 0.74), 0.270, 0.255, 0.340, "bell_mid", segs=16, rings=10)
        # Subtle stepped upper crown highlight dome & fluted side bell ribs
        body.sphere((0.0, 0.01, 0.89), 0.185, 0.175, 0.175, "bell_hi", segs=14, rings=7)
        # Sculpted scalloped bell-skirt mantle collar cleanly framing below Joe's chin
        lathe(
            body,
            V((0.0, 0.01, 0.435)),
            V((0.0, 0.0, -1.0)),
            [
                (-0.04, 0.215, 0.200),
                (0.0, 0.265, 0.245),
                (0.045, 0.305, 0.278),
                (0.085, 0.275, 0.248),
                (0.06, 0.180, 0.165),
            ],
            lambda k, _i: "bell_hi" if k == 2 else ("bell_mid" if k < 3 else "skirt_dk"),
            segs=16,
            up_hint=(0, -1, 0),
            cap_start="bell_mid",
            cap_end="skirt_dk",
        )
        # Lower dark mantle core & sculpted ruffled underside frills
        body.sphere((0.0, 0.0, 0.405), 0.170, 0.158, 0.105, "skirt_dk", segs=12, rings=6)

    # 3 bold multi-faceted gleaming ruby crystal orbs with dark bezel sockets (twin big side gems + forehead gem!)
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere((0.205 * side, -0.01, 0.80), 0.142, 0.136, 0.162, "bell_dk", segs=12, rings=6)
        body.sphere((0.0, -0.215, 0.85), 0.094, 0.072, 0.106, "bell_dk", segs=10, rings=5)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.sphere((0.228 * side, -0.025, 0.80), 0.138, 0.130, 0.158, "ruby", segs=12, rings=7)
            body.sphere((0.258 * side, -0.075, 0.845), 0.072, 0.062, 0.082, "ruby_hi", segs=8, rings=4)
        body.sphere((0.0, -0.238, 0.855), 0.086, 0.068, 0.098, "ruby", segs=10, rings=6)
        body.sphere((0.0, -0.268, 0.885), 0.044, 0.036, 0.050, "ruby_hi", segs=8, rings=4)

    # Two bold sinuous S-curved blue-grey jellyfish tentacles with crimson accent suction bands
    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            catmull_tube(
                body,
                [
                    V((0.120 * side, -0.01, 0.39)),
                    V((0.245 * side, -0.06, 0.23)),
                    V((0.400 * side, 0.01, 0.11)),
                    V((0.545 * side, 0.08, 0.18)),
                    V((0.600 * side, 0.11, 0.32)),
                ],
                [(0.056, 0.048), (0.048, 0.042), (0.046, 0.038), (0.064, 0.032), (0.030, 0.016)],
                segs=10,
                samples=3,
                pal_fn=lambda k, _i: "ruby" if k in (4, 8, 10) else ("bell_hi" if k >= 11 else "tent_mid"),
                cap_start="tent_mid",
                cap_end="ruby",
            )
            # Crisp crimson suction-bar ridge nodes on lower whip curve
            body.sphere((0.495 * side, 0.045, 0.145), 0.044, 0.032, 0.036, "ruby", segs=8, rings=5)

        # Tucked dark inner mantle lobes for Leg.L / Leg.R rig weighting
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            catmull_tube(
                body,
                [V((0.068 * side, 0.05, 0.40)), V((0.092 * side, 0.07, 0.31)), V((0.072 * side, 0.08, 0.23))],
                [(0.034, 0.030), (0.024, 0.022), (0.014, 0.014)],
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
        ("Tail", "Root", (0.0, 0.08, 0.39), (0.0, 0.14, 0.24)),
        ("Arm.L", "Body", (0.120, -0.01, 0.39), (0.560, 0.10, 0.30)),
        ("Arm.R", "Body", (-0.120, -0.01, 0.39), (-0.560, 0.10, 0.30)),
        ("Leg.L", "Root", (0.068, 0.05, 0.40), (0.072, 0.08, 0.23)),
        ("Leg.R", "Root", (-0.068, 0.05, 0.40), (-0.072, 0.08, 0.23)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=flush_c, hover_z=0.14)


def build_tentacruel_v6(spec: dict):
    flush_c = (0.0, -0.11, 0.54)
    flush_r = (0.185, 0.170, 0.160)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"ruby": "#d82844", "ruby_hi": "#ff5c78", "collar": "#1a2230", "tent_dk": "#2e6b9e", "cerulean": "#3a96d4"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Massive, imposing deep-aqua jellyfish bell with prominent central crest ridge
        body.sphere((0.0, 0.02, 0.80), 0.415, 0.325, 0.305, "main", segs=16, rings=9)
        body.sphere((0.0, 0.01, 0.89), 0.092, 0.285, 0.230, "main", segs=10, rings=6)
        # Wide flared umbrella mantle skirt (clean cerulean ruffle over dark under-mantle)
        lathe(
            body,
            V((0.0, 0.02, 0.66)),
            V((0.0, 0.0, -1.0)),
            [
                (-0.04, 0.340, 0.270),
                (0.0, 0.425, 0.325),
                (0.045, 0.505, 0.360),
                (0.068, 0.465, 0.335),
                (0.040, 0.245, 0.205),
            ],
            lambda k, _i: "main" if k < 4 else "collar",
            segs=16,
            up_hint=(0, -1, 0),
            cap_start="main",
            cap_end="collar",
        )
        body.sphere((0.0, 0.0, 0.44), 0.215, 0.185, 0.140, "main", segs=10, rings=6)
        # Prominent cerulean beak/mandible pincers flanking lower face
        for side in (1, -1):
            catmull_tube(
                body,
                [V((0.095 * side, -0.175, 0.46)), V((0.155 * side, -0.255, 0.31)), V((0.055 * side, -0.235, 0.15))],
                [(0.052, 0.038), (0.042, 0.030), (0.012, 0.012)],
                segs=6,
                samples=2,
                pal_fn="cerulean",
                cap_start="cerulean",
                cap_end="cerulean",
            )
    # 2 HUGE flat-shaded ruby-red side domes + prominent central ruby jewel
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere((0.265 * side, -0.02, 0.84), 0.218, 0.195, 0.212, "ruby", segs=12, rings=7)
        body.sphere((0.0, -0.295, 0.785), 0.108, 0.078, 0.108, "ruby_hi", segs=10, rings=6)

    # Lush curving thick multi-segmented cerulean tentacles billowing dynamically below
    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            catmull_tube(
                body,
                [
                    V((0.16 * side, -0.02, 0.42)),
                    V((0.35 * side, -0.09, 0.28)),
                    V((0.54 * side, 0.02, 0.14)),
                    V((0.68 * side, 0.15, 0.22)),
                    V((0.74 * side, 0.22, 0.38)),
                ],
                [(0.058, 0.052), (0.048, 0.044), (0.042, 0.038), (0.040, 0.034), (0.020, 0.018)],
                segs=7,
                samples=3,
                pal_fn=lambda k, _i: "ruby" if k in (4, 8) else ("cerulean" if k % 3 == 0 else "tent_dk"),
                cap_start="tent_dk",
                cap_end="cerulean",
            )
        for idx, (ax, ay, mx, my, tx, ty, z_tip) in enumerate((
            (0.11, -0.08, 0.22, -0.17, 0.19, -0.25, 0.02),
            (-0.11, -0.08, -0.22, -0.17, -0.19, -0.25, 0.02),
            (0.15, 0.03, 0.28, 0.10, 0.25, 0.21, 0.02),
            (-0.15, 0.03, -0.28, 0.10, -0.25, 0.21, 0.02),
            (0.06, 0.12, 0.14, 0.24, 0.11, 0.33, 0.03),
            (-0.06, 0.12, -0.14, 0.24, -0.11, 0.33, 0.03),
            (0.04, -0.09, 0.09, -0.15, 0.07, -0.21, 0.04),
            (-0.04, -0.09, -0.09, -0.15, -0.07, -0.21, 0.04),
            (0.12, 0.10, 0.23, 0.20, 0.20, 0.29, 0.05),
            (-0.12, 0.10, -0.23, 0.20, -0.20, 0.29, 0.05),
        )):
            body.tag = "leg_l" if idx % 2 == 0 else "leg_r"
            catmull_tube(
                body,
                [V((ax, ay, 0.39)), V((mx, my, 0.23)), V((mx * 1.08, my * 1.15, 0.10)), V((tx, ty, z_tip))],
                [(0.042, 0.040), (0.034, 0.032), (0.026, 0.024), (0.014, 0.014)],
                segs=7,
                samples=3,
                pal_fn=lambda k, _i: "ruby" if k in (3, 6) else ("cerulean" if k % 2 == 0 else "tent_dk"),
                cap_start="tent_dk",
                cap_end="cerulean",
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.48)),
        ("Body", "Root", (0.0, 0.0, 0.48), (0.0, 0.0, 0.74)),
        ("Head", "Body", (0.0, 0.0, 0.74), (0.0, 0.0, 0.94)),
        ("Tail", "Root", (0.0, 0.12, 0.38), (0.0, 0.22, 0.06)),
        ("Arm.L", "Body", (0.16, -0.02, 0.42), (0.72, 0.20, 0.34)),
        ("Arm.R", "Body", (-0.16, -0.02, 0.42), (-0.72, 0.20, 0.34)),
        ("Leg.L", "Root", (0.12, 0.0, 0.39), (0.20, 0.04, 0.01)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.39), (-0.20, 0.04, 0.01)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=flush_c, hover_z=0.10)


# --------------------------------------------------------------------------------------
# Graveler -- 4 rocky arms, craggy layered rock-plate torso, heavy stone brow, stubby legs
# --------------------------------------------------------------------------------------
def build_graveler_v6(spec: dict):
    flush_c = (0.0, 0.01, 0.47)
    flush_r = (0.310, 0.295, 0.285)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"rock_mid": "#949087", "rock_lt": "#bcb7ac", "rock_dk": "#5c5953"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.66, 0.58),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Chiseled 14-seg x 8-ring craggy cool-granite boulder torso matching bouldajoe & onixjoe craft!
        body.sphere((0.0, 0.01, 0.47), 0.325, 0.295, 0.305, "rock_mid", segs=14, rings=8)
        # Layered symmetric beveled granite rock slabs across crown, shoulders, flanks, and back
        for px, py, pz, rx, ry, rz, pk in (
            (0.0, 0.06, 0.74, 0.22, 0.18, 0.115, "rock_lt"),
            (0.0, 0.19, 0.64, 0.24, 0.16, 0.135, "rock_lt"),
            (0.21, 0.11, 0.55, 0.16, 0.15, 0.155, "rock_dk"),
            (-0.21, 0.11, 0.55, 0.16, 0.15, 0.155, "rock_dk"),
            (0.18, 0.19, 0.37, 0.17, 0.15, 0.135, "rock_dk"),
            (-0.18, 0.19, 0.37, 0.17, 0.15, 0.135, "rock_dk"),
            (0.0, 0.22, 0.33, 0.25, 0.16, 0.130, "rock_mid"),
            (0.26, -0.02, 0.45, 0.11, 0.14, 0.150, "rock_lt"),
            (-0.26, -0.02, 0.45, 0.11, 0.14, 0.150, "rock_lt"),
        ):
            body.sphere((px, py, pz), rx, ry, rz, pk, segs=8, rings=4)

        # Heavy overhanging craggy granite brow ridge cleanly above Joe's eyes (zero face clip!)
        body.sphere((0.0, -0.210, 0.665), 0.115, 0.072, 0.050, "rock_mid", segs=8, rings=4)
        for side in (1, -1):
            body.sphere((0.105 * side, -0.200, 0.655), 0.095, 0.070, 0.048, "rock_lt", segs=8, rings=4)
            body.sphere((0.195 * side, -0.145, 0.668), 0.082, 0.062, 0.048, "rock_mid", segs=8, rings=4)
            body.sphere((0.085 * side, -0.130, 0.720), 0.080, 0.062, 0.054, "rock_lt", segs=8, rings=4)

    # 4 muscular granite arms: 2 big outer brawling boulder arms + 2 tucked lower chest rock arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = V((0.26 * side, 0.0, 0.55))
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.132, 0.124, 0.118, "rock_dk", segs=8, rings=5)

        body.tag = tag
        el = V((0.52 * side, -0.06, 0.46))
        wr = V((0.49 * side, -0.27, 0.38))
        with mat_slot(body, "matte"):
            body.sphere(sh + V((0.02 * side, 0.0, 0.0)), 0.118, 0.112, 0.108, "rock_lt", segs=8, rings=5)
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.104, 0.098), (0.094, 0.088), (0.084, 0.078)],
                segs=8,
                samples=2,
                pal_fn="rock_mid",
                cap_start="rock_mid",
                cap_end="rock_dk",
            )
            fist_c = wr + V((0.0, -0.050, 0.0))
            body.sphere(fist_c, 0.134, 0.132, 0.120, "rock_lt", segs=8, rings=5)
            # Crisp sculpted faceted granite knuckles + opposing thumb
            for kz, kr in ((-0.048, 0.048), (0.0, 0.052), (0.048, 0.046)):
                body.sphere(fist_c + V((-0.076 * side, -0.072, kz)), kr, kr * 0.92, kr * 0.88, "rock_dk", segs=6, rings=4)
            body.sphere(fist_c + V((-0.055 * side, -0.025, 0.082)), 0.046, 0.044, 0.040, "rock_mid", segs=6, rings=4)

        # Lower folded rock arms tucked cleanly across front chest (strictly symmetric & seated!)
        body.tag = "body"
        sh2 = V((0.25 * side, -0.05, 0.34))
        el2 = V((0.34 * side, -0.20, 0.25))
        wr2 = V((0.145 * side, -0.310, 0.26))
        with mat_slot(body, "matte"):
            body.sphere(sh2, 0.090, 0.084, 0.080, "rock_dk", segs=8, rings=4)
            catmull_tube(
                body,
                [sh2, el2, wr2],
                [(0.076, 0.072), (0.082, 0.076), (0.074, 0.068)],
                segs=8,
                samples=2,
                pal_fn="rock_mid",
                cap_start="rock_dk",
                cap_end="rock_lt",
            )
            body.sphere(wr2, 0.086, 0.078, 0.072, "rock_lt", segs=8, rings=4)
            for fz in (-0.028, 0.0, 0.028):
                body.sphere(wr2 + V((-0.048 * side, -0.026, fz)), 0.036, 0.034, 0.028, "rock_dk", segs=6, rings=3)

    # Sturdy seated craggy granite legs & rock-claw feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.175 * side, 0.0, 0.23), 0.112, 0.112, 0.096, "rock_dk", segs=8, rings=5)
        body.tag = tag
        biped_leg(body, side, tag, 0.175, 0.22, 0.098, 0.072, "rock_dk", "rock_mid", pal_claw="rock_lt", claw_count=3, foot_size=(0.128, 0.176, 0.058))

    bones = [
        ("Root", None, (0.0, 0.01, 0.18), (0.0, 0.0, 0.30)),
        ("Body", "Root", (0.0, 0.0, 0.30), (0.0, -0.02, 0.70)),
        ("Head", "Body", (0.0, -0.02, 0.70), (0.0, -0.04, 0.78)),
        ("Tail", "Root", (0.0, 0.22, 0.28), (0.0, 0.30, 0.26)),
        ("Arm.L", "Body", (0.26, 0.0, 0.55), (0.48, -0.27, 0.38)),
        ("Arm.R", "Body", (-0.26, 0.0, 0.55), (-0.48, -0.27, 0.38)),
        ("Leg.L", "Root", (0.175, 0.0, 0.22), (0.175, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.175, 0.0, 0.22), (-0.175, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


# --------------------------------------------------------------------------------------
# Slowpoke & Slowbro
# --------------------------------------------------------------------------------------
def build_slowpoke_v6(spec: dict):
    head_c = (0.0, -0.28, 0.40)
    head_r = (0.215, 0.195, 0.175)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"muzzle": "#f3e2c4", "tip": "#f5f0e0"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.74),
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Plumper rounded pink hippo-salamander torso (less boxy)
        catmull_tube(
            body,
            [V((0.0, -0.20, 0.31)), V((0.0, -0.04, 0.28)), V((0.0, 0.14, 0.27)), V((0.0, 0.32, 0.25)), V((0.0, 0.44, 0.22))],
            [(0.225, 0.185), (0.295, 0.240), (0.310, 0.250), (0.270, 0.220), (0.175, 0.150)],
            segs=14,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Integrated rounded cream hippo muzzle tucked cleanly under Joe's face
        body.tag = "head"
        body.sphere((0.0, -0.355, 0.265), 0.175, 0.105, 0.068, "muzzle", segs=12, rings=6)
        body.sphere((0.0, -0.340, 0.232), 0.145, 0.088, 0.052, "muzzle", segs=10, rings=5)
        # Curled rounded pink ears
        for side in (1, -1):
            body.sphere((0.180 * side, -0.24, 0.54), 0.072, 0.042, 0.072, "main", segs=8, rings=5)
            body.sphere((0.175 * side, -0.268, 0.535), 0.036, 0.024, 0.036, "main", segs=6, rings=4)
            body.sphere((0.155 * side, -0.265, 0.520), 0.024, 0.020, 0.024, "main", segs=6, rings=4)

    # Plumper lounging hippo limbs: socket spheres on body, outward-flared limb columns outside torso hull
    for is_f, side, tag, lx_sock, lx_out, ly, lz in (
        (True, 1, "arm_l", 0.21, 0.31, -0.14, 0.24),
        (True, -1, "arm_r", 0.21, 0.31, -0.14, 0.24),
        (False, 1, "leg_l", 0.22, 0.32, 0.28, 0.24),
        (False, -1, "leg_r", 0.22, 0.32, 0.28, 0.24),
    ):
        body.tag = "body"
        body.sphere((lx_sock * side, ly, lz), 0.095, 0.100, 0.092, "main", segs=8, rings=5)
        body.tag = tag
        sx_start = (lx_sock + (lx_out - lx_sock) * 0.45) * side
        sx_mid = lx_out * side
        sx_bot = (lx_out - 0.008) * side
        if is_f:
            pts = [
                ((sx_start, ly, lz), 0.086, 0.092),
                ((sx_mid, ly + 0.025, lz * 0.56), 0.078, 0.084),
                ((sx_bot, ly - 0.010, 0.036), 0.072, 0.076),
            ]
        else:
            pts = [
                ((sx_start, ly, lz), 0.090, 0.098),
                ((sx_mid, ly - 0.032, lz * 0.60), 0.080, 0.086),
                ((sx_mid * 0.99, ly + 0.022, lz * 0.28), 0.074, 0.078),
                ((sx_bot, ly - 0.010, 0.036), 0.072, 0.076),
            ]
        body.limb(pts, "main", segs=8, cap_start="main", cap_end="main")
        arched_paw(body, sx_bot, ly - 0.036, 0.0, 0.118, 0.145, 0.046, "main", pal_claw="tip", claw_count=3)

    # Thicker long white-tipped pink tail curving prominently around the flank into 3/4 view
    body.tag = "tail"
    catmull_tube(
        body,
        [V((0.0, 0.41, 0.22)), V((0.12, 0.58, 0.22)), V((0.26, 0.68, 0.30)), V((0.30, 0.62, 0.46)), V((0.22, 0.50, 0.58))],
        [(0.098, 0.094), (0.082, 0.078), (0.068, 0.065), (0.048, 0.046), (0.024, 0.024)],
        segs=8,
        samples=3,
        pal_fn=lambda k, i: "tip" if k >= 9 else "main",
        cap_start="main",
        cap_end="tip",
    )

    bones = [
        ("Root", None, (0.0, 0.06, 0.18), (0.0, 0.04, 0.28)),
        ("Body", "Root", (0.0, 0.04, 0.28), (0.0, -0.18, 0.34)),
        ("Head", "Body", (0.0, -0.18, 0.34), (0.0, -0.28, 0.54)),
        ("Tail", "Root", (0.0, 0.41, 0.22), (0.22, 0.50, 0.58)),
        ("Arm.L", "Body", (0.25, -0.14, 0.22), (0.31, -0.16, 0.02)),
        ("Arm.R", "Body", (-0.25, -0.14, 0.22), (-0.31, -0.16, 0.02)),
        ("Leg.L", "Root", (0.26, 0.28, 0.22), (0.32, 0.26, 0.02)),
        ("Leg.R", "Root", (-0.26, 0.28, 0.22), (-0.32, 0.26, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quadruped", face_target=head_c, hover_z=0.02)


def build_slowbro_v6(spec: dict):
    head_c = (0.0, -0.09, 0.835)
    head_r = (0.218, 0.192, 0.182)
    sh_head_c = (0.410, 0.405, 0.425)
    sh_head_r = (0.128, 0.114, 0.104)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "muzzle": "#f3e2c4",
            "belly": "#f5e7cb",
            "belly_band": "#d8c39d",
            "shell_lt": "#b4c5d2",
            "shell_mid": "#92a7b8",
            "shell_dk": "#64788c",
            "shell_maw": "#281c26",
            "tooth": "#f5f1e6",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.74),
        extra_sculpted_heads=[("tail", sh_head_c, sh_head_r, "shell_lt", "shell_dk", (0.76, 0.72))],
    )
    body.tag = "body"
    # Taller, plumper rosy-pink upright hippo-salamander body with crisp horizontal cream belly folds
    sec = core.Sec(
        [
            (0.18, 0.03, 0.30, 0.26, 0.27),
            (0.25, 0.022, 0.355, 0.295, 0.305),
            (0.32, 0.015, 0.388, 0.328, 0.338),
            (0.39, 0.010, 0.392, 0.330, 0.340),
            (0.46, 0.005, 0.372, 0.312, 0.322),
            (0.53, 0.000, 0.340, 0.282, 0.292),
            (0.60, -0.015, 0.282, 0.232, 0.242),
            (0.67, -0.032, 0.225, 0.188, 0.198),
            (0.72, -0.045, 0.198, 0.168, 0.178),
        ],
        pf=0.92,
        pb=1.08,
    )
    zs = [0.18, 0.25, 0.32, 0.39, 0.46, 0.53, 0.60, 0.67, 0.72]
    n = 16
    with mat_slot(body, "matte"):
        body.loft(
            [sec.ring(z, n) for z in zs],
            lambda k, i: (
                ("belly_band" if k % 2 == 1 else "belly")
                if (k <= 5 and math.sin(-math.pi / 2 + 2.0 * math.pi * (i + 0.5) / n) < 0 and abs(math.cos(-math.pi / 2 + 2.0 * math.pi * (i + 0.5) / n)) < 0.76)
                else "main"
            ),
            cap_start="belly",
            cap_end="main",
        )
        # Integrated rounded cream hippo snout tucked cleanly under Joe's face + cute curled ears
        body.tag = "head"
        body.sphere((0.0, -0.185, 0.672), 0.152, 0.100, 0.066, "muzzle", segs=12, rings=6)
        for side in (1, -1):
            body.sphere((0.055 * side, -0.278, 0.675), 0.022, 0.018, 0.018, "belly_band", segs=6, rings=4)
            body.sphere((0.182 * side, -0.06, 0.975), 0.072, 0.048, 0.074, "main", segs=8, rings=5)
            body.sphere((0.188 * side, -0.088, 0.978), 0.042, 0.028, 0.044, "belly_band", segs=7, rings=4)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.250 * side, -0.01, 0.590), 0.110, 0.102, 0.100, "main", segs=10, rings=6)
        body.tag = tag
        body.sphere((0.278 * side, -0.02, 0.585), 0.094, 0.090, 0.088, "main", segs=10, rings=6)
        body.limb(
            [
                ((0.245 * side, -0.015, 0.590), 0.088, 0.084),
                ((0.315 * side, -0.09, 0.535), 0.074, 0.070),
                ((0.340 * side, -0.185, 0.455), 0.062, 0.058),
            ],
            "main",
            segs=8,
            cap_start="main",
            cap_end="main",
        )
        arched_paw(body, 0.340 * side, -0.205, 0.45, 0.068, 0.088, 0.042, "main", pal_claw="muzzle", claw_count=2, claw_len=0.036, claw_r=0.012)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        biped_leg(body, side, tag, 0.210, 0.25, 0.124, 0.084, "main", "main", pal_claw="muzzle", claw_count=2, foot_size=(0.144, 0.210, 0.058))

    # Tail + HUGE iconic spiraled slate-grey toothed Shellder conch clamped onto curving pink tail
    body.tag = "tail"
    with mat_slot(body, "matte"):
        # Thick curving pink tail sweeping from rump squarely into Shellder's biting jaws
        catmull_tube(
            body,
            [V((0.03, 0.24, 0.28)), V((0.14, 0.35, 0.255)), V((0.26, 0.42, 0.265)), V((0.39, 0.445, 0.290))],
            [(0.102, 0.096), (0.092, 0.088), (0.084, 0.080), (0.074, 0.070)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Dark interior mouth cavity tucked cleanly inside the sculpted shell jaw
        body.sphere((0.410, 0.482, 0.295), 0.126, 0.108, 0.098, "shell_maw", segs=12, rings=6)

    with mat_slot(body, "matte"):
        # Full curved lower shell jaw bowl cradling the pink tail & dark maw, sealing smoothly into the shell base
        catmull_tube(
            body,
            [
                V((0.265, 0.422, 0.355)),
                V((0.295, 0.388, 0.228)),
                V((0.410, 0.365, 0.185)),
                V((0.525, 0.398, 0.235)),
                V((0.548, 0.445, 0.375)),
            ],
            [(0.066, 0.058), (0.078, 0.068), (0.086, 0.074), (0.080, 0.070), (0.068, 0.060)],
            segs=10,
            samples=2,
            pal_fn=lambda k, i: "shell_mid" if i in (0, 1, 8, 9) else "shell_lt",
            cap_start="shell_mid",
            cap_end="shell_lt",
        )
        # Rounded rear/bottom shell bowl backing the dark maw so the side view reads solid slate-blue
        body.sphere((0.415, 0.525, 0.322), 0.186, 0.154, 0.165, "shell_mid", segs=12, rings=6)

        # Chunky conical upper & lower biting teeth (strictly below z=0.335 so zero ray overlap with Shellder's face)
        for tx, ty in ((0.330, 0.368), (0.410, 0.352), (0.488, 0.368)):
            body.cone((tx, ty, 0.335), (tx, ty + 0.016, 0.275), 0.025, "tooth", segs=6, r_tip=0.005)
        for tx, ty in ((0.368, 0.368), (0.450, 0.368)):
            body.cone((tx, ty, 0.205), (tx, ty + 0.016, 0.252), 0.023, "tooth", segs=6, r_tip=0.004)

        # HUGE continuous plump sculpted spiral conch shell (alternating rounded whorl bulges & pinched dark seams)
        shell_ctrl = [
            V((0.410, 0.460, 0.440)),  # 0: wide hood base behind Shellder's face
            V((0.418, 0.540, 0.495)),  # 1: Whorl 1 plump belly
            V((0.420, 0.592, 0.542)),  # 2: Seam 1 groove
            V((0.416, 0.646, 0.606)),  # 3: Whorl 2 plump belly
            V((0.406, 0.692, 0.664)),  # 4: Seam 2 groove
            V((0.394, 0.734, 0.728)),  # 5: Whorl 3 plump belly
            V((0.382, 0.766, 0.786)),  # 6: Seam 3 groove
            V((0.370, 0.790, 0.840)),  # 7: Whorl 4 taper
            V((0.358, 0.808, 0.900)),  # 8: Blunt apex base
        ]
        shell_rads = [
            (0.228, 0.208),  # 0
            (0.254, 0.230),  # 1: Whorl 1 bulge
            (0.196, 0.182),  # 2: Seam 1 pinch
            (0.218, 0.200),  # 3: Whorl 2 bulge
            (0.156, 0.146),  # 4: Seam 2 pinch
            (0.168, 0.158),  # 5: Whorl 3 bulge
            (0.114, 0.108),  # 6: Seam 3 pinch
            (0.108, 0.102),  # 7: Whorl 4 bulge
            (0.058, 0.054),  # 8: Apex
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

        # Distinct twin-pronged spiral crown spikes matching top silhouette of Shellder conch
        body.cone((0.350, 0.795, 0.875), (0.305, 0.808, 0.975), 0.048, "shell_lt", segs=6, r_tip=0.014)
        body.cone((0.376, 0.812, 0.875), (0.422, 0.835, 0.956), 0.042, "shell_lt", segs=6, r_tip=0.012)

        # Distinct conical crown spikes/studs firmly embedded in the plump whorls
        for base, tip, r_base, r_tip in (
            ((0.412, 0.495, 0.605), (0.412, 0.460, 0.710), 0.060, 0.016),
            ((0.588, 0.525, 0.482), (0.695, 0.548, 0.510), 0.058, 0.015),
            ((0.242, 0.545, 0.495), (0.168, 0.592, 0.545), 0.052, 0.014),
            ((0.416, 0.618, 0.708), (0.408, 0.590, 0.828), 0.062, 0.016),
            ((0.568, 0.640, 0.598), (0.668, 0.672, 0.625), 0.054, 0.014),
            ((0.272, 0.655, 0.618), (0.204, 0.702, 0.688), 0.050, 0.014),
            ((0.472, 0.728, 0.748), (0.542, 0.755, 0.780), 0.046, 0.012),
            ((0.312, 0.728, 0.762), (0.256, 0.762, 0.810), 0.046, 0.012),
        ):
            body.cone(base, tip, r_base, "shell_lt", segs=6, r_tip=r_tip)

    bones = [
        ("Root", None, (0.0, 0.04, 0.18), (0.0, 0.02, 0.30)),
        ("Body", "Root", (0.0, 0.02, 0.30), (0.0, -0.04, 0.70)),
        ("Head", "Body", (0.0, -0.04, 0.70), (0.0, -0.09, 0.98)),
        ("Tail", "Body", (0.03, 0.24, 0.28), (0.41, 0.62, 0.58)),
        ("Arm.L", "Body", (0.255, -0.015, 0.590), (0.340, -0.205, 0.45)),
        ("Arm.R", "Body", (-0.255, -0.015, 0.590), (-0.340, -0.205, 0.45)),
        ("Leg.L", "Root", (0.200, 0.0, 0.25), (0.200, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.200, 0.0, 0.25), (-0.200, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# Rapidash -- athletic cream unicorn with spiraled horn, broad chest, crisp hooves, flame mane/tail/fetlocks
# --------------------------------------------------------------------------------------
def build_rapidash_v6(spec: dict):
    head_c = (0.0, -0.45, 1.06)
    head_r = (0.165, 0.195, 0.150)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"cream_sh": "#dfd2b4", "hoof": "#3a4b6e", "ear_pink": "#e89ca4", "flame": "#e44c26", "flame_mid": "#f08528", "flame_in": "#f8dc48"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.82, 0.78),
    )

    def _flame_plume(pts, base_r, segs=7, flat=1.18):
        n = len(pts)
        radii = []
        for i in range(n):
            t = i / max(1, n - 1)
            swell = 1.0 + 0.18 * math.sin(t * math.pi * 0.85)
            r = base_r * swell * (1.0 - 0.82 * (t ** 1.35))
            radii.append((r * 0.86, r * flat))

        def _pal(k, total):
            u = k / max(1, total - 1)
            if u < 0.32:
                return "flame_in"
            if u < 0.68:
                return "flame_mid"
            return "flame"

        catmull_tube(body, [V(p) for p in pts], radii, segs=segs, samples=3, pal_fn=_pal, cap_start="flame_in", cap_end="flame")

    # Compact equine muzzle tucked smoothly under face + pointed ears
    body.tag = "head"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [V((0.0, -0.46, 0.985)), V((0.0, -0.54, 0.975)), V((0.0, -0.60, 0.965))],
            [(0.095, 0.040), (0.072, 0.032), (0.046, 0.024)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="cream_sh",
        )
        for side in (1, -1):
            body.cone((0.076 * side, -0.395, 1.095), (0.175 * side, -0.28, 1.34), (0.044, 0.034), "main", segs=5, r_tip=0.008)
            body.cone((0.080 * side, -0.410, 1.105), (0.160 * side, -0.31, 1.30), (0.024, 0.018), "ear_pink", segs=4, r_tip=0.006)

    # Prominent spiraled ivory unicorn horn rooted cleanly on forehead crown
    with mat_slot(body, "matte"):
        horn_pts = [
            V((0.0, -0.47, 1.13)),
            V((0.0, -0.51, 1.23)),
            V((0.0, -0.55, 1.34)),
            V((0.0, -0.59, 1.46)),
            V((0.0, -0.63, 1.58)),
        ]
        catmull_tube(
            body,
            horn_pts,
            [(0.044, 0.044), (0.036, 0.036), (0.026, 0.026), (0.015, 0.015), (0.004, 0.004)],
            segs=8,
            samples=3,
            pal_fn=lambda k, _i: "horn" if k % 2 == 0 else "cream_sh",
            cap_start="horn",
            cap_end="horn",
        )
        # Subtle spiraled ivory ridge rings along the horn
        for i in range(6):
            u = 0.14 + i * 0.13
            p_h = horn_pts[0].lerp(horn_pts[-1], u)
            r_h = 0.042 * (1.0 - 0.78 * u)
            ang = i * 1.1
            body.sphere(
                p_h + V((math.cos(ang) * r_h * 0.25, math.sin(ang) * r_h * 0.18, 0.0)),
                r_h * 1.06,
                r_h * 0.96,
                0.011,
                "cream_sh" if i % 2 else "horn",
                segs=7,
                rings=4,
            )

    # Athletic equine chest, arched neck & muscular haunches matching slender legs
    body.tag = "body"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [V((0.0, -0.21, 0.56)), V((0.0, -0.29, 0.75)), V((0.0, -0.37, 0.92)), V((0.0, -0.43, 1.03))],
            [(0.168, 0.168), (0.132, 0.142), (0.112, 0.120), (0.105, 0.110)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sphere((0.0, -0.21, 0.54), 0.178, 0.178, 0.168, "main", segs=12, rings=7)
        catmull_tube(
            body,
            [V((0.0, -0.21, 0.54)), V((0.0, -0.02, 0.54)), V((0.0, 0.16, 0.55)), V((0.0, 0.34, 0.57)), V((0.0, 0.43, 0.56))],
            [(0.178, 0.168), (0.168, 0.162), (0.166, 0.160), (0.176, 0.166), (0.122, 0.108)],
            segs=12,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="cream_sh",
            up_hint=V((0, 0, 1)),
        )
        for sx, sy, sz in ((0.142, -0.20, 0.51), (-0.142, -0.20, 0.51), (0.144, 0.30, 0.53), (-0.144, 0.30, 0.53)):
            body.sphere((sx, sy, sz), 0.068, 0.095, 0.095, "main", segs=9, rings=6)

    # Sweeping layered multi-tongue golden-and-crimson blazing flame mane (flowing backward)
    body.tag = "head"
    with mat_slot(body, "matte"):
        body.sphere((0.0, -0.37, 1.12), 0.068, 0.084, 0.068, "flame_in", segs=8, rings=5)
        _flame_plume([(0.0, -0.38, 1.13), (0.02, -0.18, 1.30), (-0.02, 0.08, 1.38), (0.01, 0.34, 1.40)], 0.095, segs=5, flat=1.18)
        _flame_plume([(0.055, -0.35, 1.09), (0.105, -0.12, 1.23), (0.085, 0.14, 1.28), (0.045, 0.35, 1.28)], 0.080, segs=5, flat=1.12)
        _flame_plume([(-0.055, -0.35, 1.09), (-0.105, -0.12, 1.23), (-0.085, 0.14, 1.28), (-0.045, 0.35, 1.28)], 0.080, segs=5, flat=1.12)

    body.tag = "body"
    with mat_slot(body, "matte"):
        # Continuous golden-orange flame crest seated cleanly along the arched neck & withers
        catmull_tube(
            body,
            [V((0.0, -0.36, 1.05)), V((0.0, -0.28, 0.92)), V((0.0, -0.18, 0.78)), V((0.0, -0.04, 0.68)), V((0.0, 0.13, 0.66))],
            [(0.066, 0.078), (0.072, 0.084), (0.074, 0.086), (0.066, 0.076), (0.048, 0.058)],
            segs=7,
            samples=2,
            pal_fn="flame_in",
            cap_start="flame_in",
            cap_end="flame_mid",
        )
        # Sweeping symmetric multi-tongue golden-and-crimson flame billows streaming backward
        _flame_plume([(0.0, -0.33, 1.02), (0.0, -0.08, 1.16), (0.0, 0.18, 1.22), (0.0, 0.44, 1.22)], 0.104, segs=5, flat=1.22)
        _flame_plume([(0.0, -0.27, 0.92), (0.0, 0.00, 1.04), (0.0, 0.28, 1.10), (0.0, 0.52, 1.08)], 0.098, segs=5, flat=1.20)
        for side in (1, -1):
            _flame_plume([(0.048 * side, -0.23, 0.84), (0.078 * side, 0.04, 0.95), (0.085 * side, 0.32, 0.98)], 0.084, segs=5, flat=1.18)
            _flame_plume([(0.040 * side, -0.16, 0.76), (0.068 * side, 0.11, 0.86), (0.065 * side, 0.38, 0.90)], 0.076, segs=5, flat=1.14)
        _flame_plume([(0.0, -0.06, 0.69), (0.0, 0.21, 0.78), (0.0, 0.46, 0.82)], 0.076, segs=5, flat=1.16)
        _flame_plume([(0.0, 0.06, 0.66), (0.0, 0.32, 0.73), (0.0, 0.54, 0.76)], 0.066, segs=5, flat=1.14)

    # Long billowing S-curved blazing flame tail rooted deeply in croup
    body.tag = "tail"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.42, 0.58), 0.122, 0.132, 0.120, "flame_in", segs=9, rings=5)
        _flame_plume([(0.0, 0.41, 0.57), (0.03, 0.67, 0.88), (-0.03, 0.95, 1.16), (0.02, 1.20, 1.38)], 0.142, flat=1.32)
        _flame_plume([(0.065, 0.42, 0.59), (0.145, 0.69, 0.81), (0.105, 0.96, 1.00), (0.145, 1.14, 1.14)], 0.110, flat=1.26)
        _flame_plume([(-0.065, 0.42, 0.59), (-0.145, 0.69, 0.81), (-0.105, 0.96, 1.00), (-0.145, 1.14, 1.14)], 0.110, flat=1.26)
        _flame_plume([(0.0, 0.41, 0.54), (-0.04, 0.72, 0.67), (0.03, 0.99, 0.80), (0.0, 1.18, 0.90)], 0.100, flat=1.24)

    # 4 athletic equine legs with crisp dark-blue hooves grounded at Z=0 + blazing flame fetlocks
    for tag, lx, ly in (("arm_l", 0.162, -0.21), ("arm_r", -0.162, -0.21), ("leg_l", 0.164, 0.30), ("leg_r", -0.164, 0.30)):
        body.tag = tag
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [V((lx, ly, 0.53)), V((lx, ly - 0.01, 0.30)), V((lx, ly, 0.14)), V((lx, ly - 0.01, 0.06))],
                [(0.074, 0.084), (0.050, 0.054), (0.036, 0.038), (0.040, 0.042)],
                segs=8,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="cream_sh",
            )
            # Crisp dark-blue hoof resting flat at Z=0
            body.cone((lx, ly - 0.01, 0.06), (lx, ly - 0.015, 0.004), (0.048, 0.054), "hoof", segs=8, r_tip=0.054)
            # Blazing flame fetlock collar cleanly seated above the hoof + sweeping rear flame plumes
            body.sphere((lx, ly + 0.005, 0.095), 0.046, 0.052, 0.036, "flame_in", segs=7, rings=4)
            _flame_plume(
                [
                    (lx, ly + 0.015, 0.095),
                    (lx * 1.07, ly + 0.105, 0.225),
                    (lx * 1.12, ly + 0.185, 0.385),
                ],
                0.050,
                segs=6,
            )
            _flame_plume(
                [
                    (lx, ly + 0.010, 0.085),
                    (lx * 1.03, ly + 0.085, 0.165),
                    (lx * 1.05, ly + 0.145, 0.255),
                ],
                0.036,
                segs=5,
            )

    bones = [
        ("Root", None, (0.0, 0.02, 0.44), (0.0, 0.02, 0.56)),
        ("Body", "Root", (0.0, 0.02, 0.54), (0.0, -0.24, 0.58)),
        ("Head", "Body", (0.0, -0.30, 0.75), (0.0, -0.45, 1.06)),
        ("Tail", "Body", (0.0, 0.42, 0.58), (0.0, 0.90, 0.95)),
        ("Arm.L", "Body", (0.162, -0.21, 0.52), (0.162, -0.22, 0.02)),
        ("Arm.R", "Body", (-0.162, -0.21, 0.52), (-0.162, -0.22, 0.02)),
        ("Leg.L", "Body", (0.164, 0.30, 0.52), (0.164, 0.29, 0.02)),
        ("Leg.R", "Body", (-0.164, 0.30, 0.52), (-0.164, 0.29, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quadruped", face_target=head_c, hover_z=0.02)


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
