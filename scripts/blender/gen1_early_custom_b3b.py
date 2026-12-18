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
    head_c = (0.0, -0.04, 0.66)
    head_r = (0.225, 0.215, 0.225)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"maw": "#24141c", "vein": "#9bd277", "under": "#357d3a", "stem": "#8f6b3e", "lip": "#eba2b2", "leaf": "#4cb050"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="hi",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=14,
        sculpt_rings=9,
    )
    # Pink trumpet mouth below Joe's chin
    body.tag = "head"
    mc = V((0.0, -0.19, 0.50))
    axis = V((0.0, -1.0, -0.18))
    prof = [
        (-0.04, 0.055, 0.055),
        (0.0, 0.068, 0.068),
        (0.035, 0.088, 0.088),
        (0.055, 0.092, 0.092),
        (0.062, 0.072, 0.072),
        (0.035, 0.052, 0.052),
        (0.0, 0.042, 0.042),
    ]
    band_pal = ["hi", "lip", "lip", "lip", "maw", "maw"]
    lathe(body, mc, axis, prof, lambda k, _i: band_pal[k], segs=12, cap_start="hi", cap_end="maw")

    # Slender curving brown vine stem
    body.tag = "body"
    stem_pts = [V((0.0, 0.02, 0.06)), V((-0.03, 0.03, 0.20)), V((0.04, 0.02, 0.34)), V((0.0, -0.02, 0.48))]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            stem_pts,
            [(0.045, 0.045), (0.038, 0.038), (0.034, 0.034), (0.038, 0.038)],
            segs=7,
            samples=3,
            pal_fn="stem",
            cap_start="stem",
            cap_end="stem",
        )

    # Two fuller broad veined green leaf arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        ctrl = [
            (0.03 * side, 0.02, 0.30),
            (0.18 * side, -0.01, 0.34),
            (0.36 * side, -0.02, 0.38),
            (0.50 * side, -0.01, 0.42),
        ]
        with mat_slot(body, "matte"):
            veined_leaf(body, ctrl, 0.28, "leaf", "vein", "under", up_hint=(0.1 * side, -0.4, 1.0), thick=0.016, droop=0.45, n_veins=3, w_peak=0.44)

    # Grounded splaying brown root-feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [V((0.02 * side, 0.02, 0.08)), V((0.12 * side, -0.03, 0.035)), V((0.22 * side, -0.08, 0.020))],
                [(0.034, 0.032), (0.024, 0.022), (0.012, 0.012)],
                segs=6,
                samples=2,
                pal_fn="stem",
                cap_start="stem",
                cap_end="stem",
            )
            catmull_tube(
                body,
                [V((0.12 * side, -0.03, 0.035)), V((0.19 * side, 0.06, 0.018))],
                [(0.020, 0.018), (0.010, 0.010)],
                segs=5,
                samples=2,
                pal_fn="stem",
                cap_start="stem",
                cap_end="stem",
            )

    bones = [
        ("Root", None, (0.0, 0.02, 0.04), (0.0, 0.02, 0.16)),
        ("Body", "Root", (0.0, 0.02, 0.16), (0.0, -0.02, 0.48)),
        ("Head", "Body", (0.0, -0.02, 0.48), (0.0, -0.04, 0.88)),
        ("Tail", "Root", (0.0, 0.04, 0.08), (0.0, 0.14, 0.04)),
        ("Arm.L", "Body", (0.03, 0.02, 0.30), (0.50, -0.01, 0.42)),
        ("Arm.R", "Body", (-0.03, 0.02, 0.30), (-0.50, -0.01, 0.42)),
        ("Leg.L", "Root", (0.02, 0.02, 0.08), (0.22, -0.08, 0.02)),
        ("Leg.R", "Root", (-0.02, 0.02, 0.08), (-0.22, -0.08, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=head_c)


def build_pitcher_v6(spec: dict):
    is_v = spec["id"] == "victreebeljoe"
    if is_v:
        head_c = (0.0, -0.08, 0.46)
        head_r = (0.245, 0.225, 0.235)
    else:
        head_c = (0.0, -0.03, 0.57)
        head_r = (0.205, 0.19, 0.215)
    hx, hy, hz = head_c
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"maw": "#2e1022", "vein": "#9bd277", "fang": "#f4f1e4", "under": "#3b8a40", "stem": "#8f6b3e", "spot": "#9cb238", "lip": "#eba2b2", "horn": "#9c7a38", "leaf": "#52b850", "wing": "#52b850"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    # ---- Bell body: iconic bulbous hanging yellow pitcher-plant on Victreebel
    segs = 16
    if is_v:
        keys = [
            (0.06, 0.06, 0.16, 0.15, 0.16),
            (0.14, 0.05, 0.30, 0.27, 0.29),
            (0.28, 0.02, 0.36, 0.31, 0.33),
            (0.42, -0.03, 0.30, 0.26, 0.28),
            (0.56, -0.05, 0.24, 0.21, 0.22),
            (0.70, -0.03, 0.21, 0.19, 0.19),
            (0.84, -0.01, 0.22, 0.20, 0.20),
        ]
    else:
        keys = [
            (0.03, 0.05, 0.09, 0.09, 0.10),
            (0.09, 0.04, 0.20, 0.16, 0.22),
            (0.20, 0.02, 0.27, 0.20, 0.27),
            (0.33, 0.00, 0.27, 0.18, 0.26),
            (0.45, -0.02, 0.23, 0.16, 0.22),
            (0.56, -0.03, 0.20, 0.15, 0.185),
        ]
    sec = core.Sec(keys, pf=1.0, pb=1.0)
    zs = [k[0] for k in keys]
    tag_split = 0.30 if is_v else 0.36

    def bell_tag(k, n):
        return "body" if zs[min(k, len(zs) - 1)] < tag_split else "head"

    with mat_slot(body, "matte"):
        loft_tagged(body, [sec.ring(z, segs) for z in zs], "main", bell_tag, cap_start="main", cap_end="main")

    # ---- Flared pink-lipped pitcher mouth
    body.tag = "head"
    if is_v:
        mc = V((0.0, -0.03, 0.83))
        axis = V((0.0, -0.72, 0.69))
        lip_r = (0.265, 0.215)
    else:
        mc = V((0.0, -0.20, 0.250))
        axis = V((0.0, -1.0, -0.22))
        lip_r = (0.185, 0.150)
    a_n = axis.normalized()
    lrx, lry = lip_r
    prof = [
        (-0.06, lrx * 0.74, lry * 0.76),
        (0.0, lrx * 0.80, lry * 0.82),
        (0.045, lrx * 0.90, lry * 0.92),
        (0.085, lrx * 1.02, lry * 1.03),
        (0.105, lrx * 1.04, lry * 1.05),
        (0.112, lrx * 0.94, lry * 0.94),
        (0.095, lrx * 0.80, lry * 0.80),
        (0.055, lrx * 0.68, lry * 0.68),
        (0.015, lrx * 0.58, lry * 0.58),
    ]
    band_pal = ["main", "lip", "lip", "lip", "lip", "maw", "maw", "maw"]
    lathe(body, mc, axis, prof, lambda k, _i: band_pal[k], segs=16, cap_start="main", cap_end="maw")
    u_ax, v_ax = core.ortho_frame(a_n, V((0, 0, 1)))
    with mat_slot(body, "matte"):
        body.sphere(mc + a_n * 0.03 + V((0, 0, -0.01)), lrx * 0.46, lry * 0.30, lry * 0.30, "lip", segs=8, rings=4)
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
            bp = mc + a_n * 0.07 + u_ax * (lrx * 0.72 * math.cos(ang)) + v_ax * (lry * 0.72 * math.sin(ang))
            tp = bp + a_n * (-0.018) - (u_ax * math.cos(ang) * lrx + v_ax * math.sin(ang) * lry).normalized() * 0.032
            with mat_slot(body, "gloss"):
                body.cone(bp, tp, 0.011, "fang", segs=5)

    # ---- Olive spots on the bell (flush patches, clear of face plate)
    spot_specs = [(-1.05, 0.28), (1.05, 0.32), (-1.9, 0.20), (1.8, 0.18), (2.4, 0.34), (-2.5, 0.38), (3.1, 0.26), (-0.65, 0.15), (0.65, 0.14)]
    if is_v:
        spot_specs += [(-1.35, 0.54), (1.35, 0.56), (2.7, 0.60), (-2.8, 0.66), (3.14, 0.74), (1.9, 0.70)]
    for ang, zz in spot_specs:
        cy, rx, ryf, ryb = sec.at(zz)
        px = rx * math.sin(ang)
        py = cy + (ryf if math.cos(ang) < 0 else ryb) * math.cos(ang)
        nrm = V((px, py - cy, 0.0))
        nrm = nrm.normalized() if nrm.length > 1e-5 else V((0, -1, 0))
        pos = V((px, py, zz)) - nrm * 0.004
        body.tag = "body" if zz < tag_split else "head"
        with mat_slot(body, "matte"):
            body.sphere(pos, 0.042, 0.038, 0.032, "spot", segs=7, rings=4)

    # ---- Top: curled brown stem (+ Victreebel broad 3-lobed green leaf lid)
    if not is_v:
        body.tag = "tail"
        stem = [(0.0, 0.0, 0.74), (0.0, 0.02, 0.84), (0.0, 0.07, 0.92), (0.0, 0.14, 0.94), (0.0, 0.20, 0.89), (0.0, 0.21, 0.83)]
        rad = [(0.030, 0.030), (0.026, 0.026), (0.022, 0.022), (0.018, 0.018), (0.013, 0.013), (0.006, 0.006)]
        with mat_slot(body, "matte"):
            catmull_tube(body, stem, rad, segs=6, samples=3, pal_fn="stem", cap_start="stem", cap_end="stem")
            lathe(body, (0.0, -0.005, 0.715), (0, 0, 1), [(-0.03, 0.10, 0.09), (0.0, 0.12, 0.11), (0.03, 0.08, 0.075), (0.07, 0.038, 0.038)], "dark", segs=8, cap_start="dark", cap_end="dark")
    else:
        body.tag = "head"
        with mat_slot(body, "matte"):
            veined_leaf(
                body,
                [(0.0, 0.14, 0.96), (0.0, 0.06, 1.08), (0.0, -0.10, 1.14), (0.0, -0.28, 1.08), (0.0, -0.38, 0.98)],
                0.48, "leaf", "vein", "under", up_hint=(0, -0.5, 1), thick=0.018, droop=0.55, n_veins=4, w_peak=0.40,
            )
            veined_leaf(
                body,
                [(0.12, 0.14, 0.95), (0.20, 0.08, 1.06), (0.24, -0.04, 1.12), (0.24, -0.16, 1.06), (0.22, -0.24, 0.98)],
                0.30, "wing", "vein", "under", up_hint=(0.4, -0.2, 1), thick=0.016, droop=0.5, n_veins=3, w_peak=0.42,
            )
            veined_leaf(
                body,
                [(-0.12, 0.14, 0.95), (-0.20, 0.08, 1.06), (-0.24, -0.04, 1.12), (-0.24, -0.16, 1.06), (-0.22, -0.24, 0.98)],
                0.30, "wing", "vein", "under", up_hint=(-0.4, -0.2, 1), thick=0.016, droop=0.5, n_veins=3, w_peak=0.42,
            )
            stem = [(0.0, 0.16, 0.72), (0.0, 0.22, 0.92), (0.0, 0.18, 1.12), (0.0, 0.06, 1.22), (0.0, -0.06, 1.16)]
            rad = [(0.032, 0.032), (0.028, 0.028), (0.024, 0.024), (0.020, 0.020), (0.014, 0.014)]
            catmull_tube(body, stem, rad, segs=6, samples=3, pal_fn="stem", cap_start="stem", cap_end="stem")

    # ---- Broad veined side leaves
    if is_v:
        leaf_specs = [
            ([(0.26, 0.02, 0.30), (0.44, 0.00, 0.42), (0.60, 0.00, 0.56), (0.72, 0.02, 0.64)], 0.46, (0.20, -1.0, 0.35)),
        ]
    else:
        leaf_specs = [
            ([(0.17, 0.03, 0.40), (0.33, 0.04, 0.52), (0.50, 0.05, 0.62), (0.62, 0.05, 0.71)], 0.44, (0.20, -1.0, 0.30)),
        ]
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        for ctrl, wd, upv in leaf_specs:
            c2 = [(p[0] * side, p[1], p[2]) for p in ctrl]
            with mat_slot(body, "matte"):
                veined_leaf(body, c2, wd, "leaf", "vein", "under", up_hint=(upv[0] * side, upv[1], upv[2]), thick=0.016, droop=0.5, n_veins=4, w_peak=0.46)

    # ---- Root-feet (Weepinbell only) + Victreebel curled vine tail
    if not is_v:
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            fx = 0.12 * side
            with mat_slot(body, "matte"):
                body.sphere((fx, 0.00, 0.045), 0.085, 0.10, 0.045, "dark", segs=8, rings=4)
                body.sphere((fx * 1.15, -0.07, 0.020), 0.06, 0.07, 0.022, "leaf", segs=6, rings=3)
    else:
        body.tag = "tail"
        vine = [(0.0, 0.28, 0.18), (0.14, 0.42, 0.14), (0.32, 0.46, 0.20), (0.42, 0.34, 0.30), (0.36, 0.20, 0.38)]
        rad = [(0.036, 0.036), (0.030, 0.030), (0.025, 0.025), (0.020, 0.020), (0.014, 0.014)]
        with mat_slot(body, "matte"):
            catmull_tube(body, vine, rad, segs=6, samples=3, pal_fn="stem", cap_start="stem", cap_end="stem")
            tip = V(vine[-1])
            veined_leaf(body, [tip, tip + V((0.02, -0.04, 0.08)), tip + V((0.04, -0.06, 0.18))], 0.14, "spot", "vein", "under", up_hint=(1, 0, 0.3), thick=0.012, droop=0.3, n_veins=2)

    top_z = 0.90 if is_v else 0.84
    bones = [
        ("Root", None, (0.0, 0.0, 0.06), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.0, 0.28), (0.0, 0.0, hz)),
        ("Head", "Body", (0.0, hy, hz), (0.0, hy, top_z)),
        ("Tail", "Body", (0.0, 0.24, 0.18) if is_v else (0.0, 0.0, 0.78), (0.36, 0.20, 0.38) if is_v else (0.0, 0.2, 0.86)),
        ("Arm.L", "Body", (0.22, 0.02, 0.34), (0.68, 0.02, 0.62)),
        ("Arm.R", "Body", (-0.22, 0.02, 0.34), (-0.68, 0.02, 0.62)),
        ("Leg.L", "Root", (0.12, 0.0, 0.14), (0.12, -0.04, 0.05 if is_v else 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.14), (-0.12, -0.04, 0.05 if is_v else 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=head_c, hover_z=0.06 if is_v else 0.0)


# --------------------------------------------------------------------------------------
# Tentacool & Tentacruel
# --------------------------------------------------------------------------------------
def build_tentacool_v6(spec: dict):
    flush_c = (0.0, -0.06, 0.56)
    flush_r = (0.195, 0.180, 0.180)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"ruby": "#e03048", "ruby_hi": "#ff6e84", "tent_dk": "#4a6294", "skirt_dk": "#202e48"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Larger bulbous blue jellyfish dome
        body.sphere((0.0, 0.0, 0.68), 0.245, 0.225, 0.265, "main", segs=14, rings=9)
        # Wide flared umbrella mantle rim around lower dome (below Joe's chin)
        body.rounded_belt_or_collar((0.0, 0.02, 0.45), 0.285, 0.255, 0.065, "main", "skirt_dk", segs=14)
        body.sphere((0.0, 0.0, 0.44), 0.165, 0.155, 0.105, "tent_dk", segs=10, rings=5)
    # 3 HUGE glossy ruby gems (2 massive side domes + 1 prominent front gem)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.sphere((0.205 * side, 0.0, 0.75), 0.118, 0.108, 0.125, "ruby", segs=10, rings=7)
        body.sphere((0.0, -0.195, 0.78), 0.064, 0.048, 0.068, "ruby_hi", segs=8, rings=5)

    # Fuller curving non-clipping tentacles (2 long sweeping arms + 2 inner curving tentacles)
    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            catmull_tube(
                body,
                [V((0.14 * side, -0.02, 0.42)), V((0.30 * side, -0.06, 0.28)), V((0.38 * side, 0.06, 0.14)), V((0.30 * side, 0.16, 0.03))],
                [(0.044, 0.038), (0.038, 0.032), (0.028, 0.024), (0.014, 0.014)],
                segs=7,
                samples=3,
                pal_fn="tent_dk",
                cap_start="tent_dk",
                cap_end="main",
            )
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            catmull_tube(
                body,
                [V((0.075 * side, 0.06, 0.40)), V((0.12 * side, 0.12, 0.22)), V((0.10 * side, 0.14, 0.05))],
                [(0.036, 0.034), (0.028, 0.026), (0.014, 0.014)],
                segs=6,
                samples=2,
                pal_fn="tent_dk",
                cap_start="tent_dk",
                cap_end="tent_dk",
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.46)),
        ("Body", "Root", (0.0, 0.0, 0.46), (0.0, 0.0, 0.74)),
        ("Head", "Body", (0.0, 0.0, 0.74), (0.0, 0.0, 0.92)),
        ("Tail", "Root", (0.0, 0.08, 0.40), (0.0, 0.16, 0.12)),
        ("Arm.L", "Body", (0.14, -0.02, 0.42), (0.30, 0.16, 0.03)),
        ("Arm.R", "Body", (-0.14, -0.02, 0.42), (-0.30, 0.16, 0.03)),
        ("Leg.L", "Root", (0.075, 0.06, 0.40), (0.10, 0.14, 0.05)),
        ("Leg.R", "Root", (-0.075, 0.06, 0.40), (-0.10, 0.14, 0.05)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=flush_c, hover_z=0.14)


def build_tentacruel_v6(spec: dict):
    flush_c = (0.0, -0.10, 0.54)
    flush_r = (0.185, 0.170, 0.160)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"ruby": "#e03048", "ruby_hi": "#ff6e84", "collar": "#1e2a42", "tent_dk": "#4a6494"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Wide bulbous jellyfish dome + wide flared umbrella mantle rim (above Joe's face) + dark collar
        body.sphere((0.0, 0.02, 0.72), 0.345, 0.275, 0.225, "main", segs=16, rings=9)
        body.rounded_belt_or_collar((0.0, 0.02, 0.63), 0.410, 0.320, 0.060, "main", "collar", segs=16)
        body.rounded_belt_or_collar((0.0, 0.0, 0.51), 0.225, 0.195, 0.065, "collar", "collar", segs=12)
        body.sphere((0.0, 0.0, 0.43), 0.195, 0.170, 0.115, "main", segs=10, rings=6)
        # Iconic blue beak/mandible pincers flanking lower face
        for side in (1, -1):
            catmull_tube(
                body,
                [V((0.09 * side, -0.17, 0.48)), V((0.12 * side, -0.22, 0.36)), V((0.07 * side, -0.20, 0.24))],
                [(0.036, 0.026), (0.028, 0.020), (0.012, 0.012)],
                segs=6,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
    # 3 HUGE glossy ruby gems
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.sphere((0.255 * side, -0.02, 0.74), 0.135, 0.120, 0.130, "ruby", segs=10, rings=7)
        body.sphere((0.0, -0.235, 0.76), 0.076, 0.055, 0.076, "ruby_hi", segs=8, rings=5)

    # Lush curtain of 8 fuller curving non-clipping tentacles
    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            catmull_tube(
                body,
                [V((0.19 * side, -0.02, 0.42)), V((0.40 * side, -0.10, 0.30)), V((0.52 * side, 0.04, 0.16)), V((0.44 * side, 0.20, 0.03))],
                [(0.054, 0.046), (0.044, 0.038), (0.032, 0.028), (0.015, 0.015)],
                segs=7,
                samples=3,
                pal_fn="tent_dk",
                cap_start="tent_dk",
                cap_end="ruby",
            )
        for idx, (ax, ay, mx, my, tx, ty) in enumerate((
            (0.13, -0.10, 0.20, -0.18, 0.24, -0.22),
            (-0.13, -0.10, -0.20, -0.18, -0.24, -0.22),
            (0.16, 0.06, 0.24, 0.14, 0.28, 0.18),
            (-0.16, 0.06, -0.24, 0.14, -0.28, 0.18),
            (0.06, 0.14, 0.10, 0.22, 0.12, 0.28),
            (-0.06, 0.14, -0.10, 0.22, -0.12, 0.28),
        )):
            body.tag = "leg_l" if idx % 2 == 0 else "leg_r"
            catmull_tube(
                body,
                [V((ax, ay, 0.38)), V((mx, my, 0.20)), V((tx, ty, 0.03))],
                [(0.040, 0.038), (0.030, 0.028), (0.015, 0.015)],
                segs=6,
                samples=2,
                pal_fn="tent_dk",
                cap_start="tent_dk",
                cap_end="main",
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.48)),
        ("Body", "Root", (0.0, 0.0, 0.48), (0.0, 0.0, 0.74)),
        ("Head", "Body", (0.0, 0.0, 0.74), (0.0, 0.0, 0.92)),
        ("Tail", "Root", (0.0, 0.12, 0.38), (0.0, 0.22, 0.06)),
        ("Arm.L", "Body", (0.19, -0.02, 0.42), (0.44, 0.20, 0.03)),
        ("Arm.R", "Body", (-0.19, -0.02, 0.42), (-0.44, 0.20, 0.03)),
        ("Leg.L", "Root", (0.13, 0.0, 0.38), (0.24, 0.04, 0.03)),
        ("Leg.R", "Root", (-0.13, 0.0, 0.38), (-0.24, 0.04, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=flush_c, hover_z=0.10)


# --------------------------------------------------------------------------------------
# Graveler -- 4 rocky arms, craggy layered rock-plate torso, heavy stone brow, stubby legs
# --------------------------------------------------------------------------------------
def build_graveler_v6(spec: dict):
    flush_c = (0.0, 0.02, 0.46)
    flush_r = (0.275, 0.275, 0.255)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"rock_lt": "#b4a386", "rock_dk": "#6e604a"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.64, 0.56),
        flush_tag="body",
        flush_protrude=0.008,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Craggy layered boulder torso (faceted low-poly rock segments)
        body.sphere((0.0, 0.02, 0.46), 0.305, 0.275, 0.285, "main", segs=10, rings=6)
        # Angular layered rock armor plates on back/shoulders/hips
        for px, py, pz, rx, ry, rz, pk in (
            (0.0, 0.16, 0.64, 0.20, 0.14, 0.12, "rock_lt"),
            (0.18, 0.12, 0.50, 0.14, 0.14, 0.15, "rock_dk"),
            (-0.18, 0.12, 0.50, 0.14, 0.14, 0.15, "rock_dk"),
            (0.0, 0.18, 0.34, 0.22, 0.14, 0.12, "main"),
        ):
            body.sphere((px, py, pz), rx, ry, rz, pk, segs=6, rings=4)
        # Heavy stone brow ridge well above Joe's eyes
        for side in (1, -1):
            body.cone((0.02 * side, -0.22, 0.61), (0.16 * side, -0.17, 0.66), (0.048, 0.040), "rock_dk", segs=5, r_tip=0.032)

    # 4 rocky arms: 2 huge front boulder arms + 2 smaller tucked lower arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        # Huge upper boulder arm
        sh = V((0.28 * side, 0.0, 0.54))
        el = V((0.46 * side, -0.06, 0.44))
        wr = V((0.44 * side, -0.24, 0.36))
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.115, 0.110, 0.105, "rock_lt", segs=7, rings=5)
            catmull_tube(body, [sh, el, wr], [(0.088, 0.085), (0.080, 0.078), (0.072, 0.070)], segs=6, samples=2, pal_fn="main", cap_start="main", cap_end="rock_dk")
            body.sphere(wr + V((0.0, -0.04, 0.0)), 0.115, 0.115, 0.105, "rock_lt", segs=7, rings=5)
            # Smaller tucked lower rocky arm
            sh2 = V((0.23 * side, -0.06, 0.34))
            wr2 = V((0.20 * side, -0.22, 0.27))
            catmull_tube(body, [sh2, wr2], [(0.052, 0.050), (0.046, 0.044)], segs=6, samples=2, pal_fn="rock_dk", cap_start="rock_dk", cap_end="rock_lt")
            body.sphere(wr2, 0.064, 0.064, 0.058, "rock_lt", segs=6, rings=4)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        biped_leg(body, side, tag, 0.165, 0.22, 0.088, 0.062, "rock_dk", "main", pal_claw="rock_lt", claw_count=3, foot_size=(0.115, 0.16, 0.052))

    bones = [
        ("Root", None, (0.0, 0.02, 0.18), (0.0, 0.0, 0.30)),
        ("Body", "Root", (0.0, 0.0, 0.30), (0.0, -0.02, 0.68)),
        ("Head", "Body", (0.0, -0.02, 0.68), (0.0, -0.04, 0.76)),
        ("Tail", "Root", (0.0, 0.20, 0.28), (0.0, 0.28, 0.26)),
        ("Arm.L", "Body", (0.28, 0.0, 0.54), (0.44, -0.24, 0.36)),
        ("Arm.R", "Body", (-0.28, 0.0, 0.54), (-0.44, -0.24, 0.36)),
        ("Leg.L", "Root", (0.165, 0.0, 0.22), (0.165, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.165, 0.0, 0.22), (-0.165, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


# --------------------------------------------------------------------------------------
# Slowpoke & Slowbro
# --------------------------------------------------------------------------------------
def build_slowpoke_v6(spec: dict):
    head_c = (0.0, -0.28, 0.42)
    head_r = (0.195, 0.175, 0.165)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"muzzle": "#f3e2c4", "tip": "#f5f0e0"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.82, 0.76),
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Plump droopy quadruped hippo/salamander torso
        catmull_tube(
            body,
            [V((0.0, -0.18, 0.34)), V((0.0, 0.02, 0.30)), V((0.0, 0.24, 0.28)), V((0.0, 0.40, 0.26))],
            [(0.185, 0.165), (0.245, 0.215), (0.235, 0.210), (0.155, 0.145)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Wide cream muzzle BELOW Joe's chin (z = 0.26..0.33, face bottom ~0.31)
        body.tag = "head"
        body.sphere((0.0, -0.40, 0.29), 0.135, 0.095, 0.068, "muzzle", segs=9, rings=6)
        # Rounded pink ears
        for side in (1, -1):
            body.sphere((0.16 * side, -0.24, 0.56), 0.065, 0.042, 0.065, "main", segs=7, rings=5)

    for is_f, side, tag, lx, ly, lz in (
        (True, 1, "arm_l", 0.175, -0.14, 0.25),
        (True, -1, "arm_r", 0.175, -0.14, 0.25),
        (False, 1, "leg_l", 0.185, 0.28, 0.25),
        (False, -1, "leg_r", 0.185, 0.28, 0.25),
    ):
        quad_leg(body, is_f, side, tag, lx, ly, lz, 0.088, 0.068, "main", "main", pal_claw="tip", claw_count=1)

    # Long curving pink tail with cream tip
    body.tag = "tail"
    catmull_tube(
        body,
        [V((0.0, 0.42, 0.25)), V((0.05, 0.62, 0.22)), V((0.14, 0.80, 0.30)), V((0.18, 0.90, 0.44))],
        [(0.075, 0.072), (0.060, 0.058), (0.045, 0.044), (0.022, 0.022)],
        segs=7,
        samples=3,
        pal_fn=lambda k, i: "tip" if k >= 8 else "main",
        cap_start="main",
        cap_end="tip",
    )

    bones = [
        ("Root", None, (0.0, 0.06, 0.20), (0.0, 0.04, 0.30)),
        ("Body", "Root", (0.0, 0.04, 0.30), (0.0, -0.18, 0.36)),
        ("Head", "Body", (0.0, -0.18, 0.36), (0.0, -0.28, 0.56)),
        ("Tail", "Root", (0.0, 0.42, 0.25), (0.18, 0.90, 0.44)),
        ("Arm.L", "Body", (0.175, -0.14, 0.24), (0.175, -0.16, 0.02)),
        ("Arm.R", "Body", (-0.175, -0.14, 0.24), (-0.175, -0.16, 0.02)),
        ("Leg.L", "Root", (0.185, 0.28, 0.24), (0.185, 0.26, 0.02)),
        ("Leg.R", "Root", (-0.185, 0.28, 0.24), (-0.185, 0.26, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quadruped", face_target=head_c, hover_z=0.02)


def build_slowbro_v6(spec: dict):
    head_c = (0.0, -0.09, 0.80)
    head_r = (0.205, 0.185, 0.175)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"muzzle": "#f3e2c4", "belly": "#f2e3c6", "shell": "#c6d0dc", "shell_dk": "#8b98aa"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.82, 0.76),
    )
    body.tag = "body"
    # Chunkier hippo-pink Slowbro body with seamlessly integrated cream belly
    sec = core.Sec(
        [
            (0.18, 0.03, 0.26, 0.23, 0.24),
            (0.36, 0.01, 0.35, 0.29, 0.30),
            (0.54, 0.00, 0.31, 0.25, 0.26),
            (0.68, -0.04, 0.19, 0.16, 0.17),
        ],
        pf=0.92,
        pb=1.08,
    )
    zs = [0.18, 0.36, 0.54, 0.68]
    n = 16
    with mat_slot(body, "matte"):
        body.loft(
            [sec.ring(z, n) for z in zs],
            lambda k, i: "belly" if (math.sin(-math.pi / 2 + 2.0 * math.pi * (i + 0.5) / n) < 0 and abs(math.cos(-math.pi / 2 + 2.0 * math.pi * (i + 0.5) / n)) < 0.76) else "main",
            cap_start="belly",
            cap_end="main",
        )
        # Wide cream muzzle BELOW Joe's chin
        body.tag = "head"
        body.sphere((0.0, -0.22, 0.66), 0.140, 0.098, 0.068, "muzzle", segs=9, rings=6)
        for side in (1, -1):
            body.sphere((0.17 * side, -0.06, 0.94), 0.068, 0.044, 0.068, "main", segs=7, rings=5)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb([((0.26 * side, -0.02, 0.58), 0.078, 0.074), ((0.32 * side, -0.18, 0.45), 0.058, 0.055)], "main", segs=8, cap_start="main", cap_end="main")
        arched_paw(body, 0.32 * side, -0.20, 0.44, 0.065, 0.085, 0.042, "main", pal_claw="muzzle", claw_count=2, claw_len=0.034, claw_r=0.012)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        biped_leg(body, side, tag, 0.195, 0.25, 0.115, 0.078, "main", "main", pal_claw="muzzle", claw_count=2, foot_size=(0.135, 0.20, 0.058))

    # Tail + large distinctive light-grey spiraled spiky Shellder clamped on its tail (raised cleanly above ground)
    body.tag = "tail"
    with mat_slot(body, "matte"):
        catmull_tube(body, [V((0.0, 0.24, 0.32)), V((0.0, 0.44, 0.34))], [(0.095, 0.090), (0.075, 0.072)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        spiral_ammonite_shell(body, (0.0, 0.62, 0.38), 0.225, "shell", "shell_dk", spikes=6, pal_spike="shell_dk")
        # Extra prominent spiky horns embedded cleanly into Shellder's spiral ridge
        for sx, sy, sz, tx, ty, tz in (
            (0.0, 0.60, 0.52, 0.0, 0.65, 0.72),
            (0.11, 0.66, 0.48, 0.26, 0.78, 0.60),
            (-0.11, 0.66, 0.48, -0.26, 0.78, 0.60),
            (0.10, 0.66, 0.36, 0.28, 0.88, 0.34),
            (-0.10, 0.66, 0.36, -0.28, 0.88, 0.34),
        ):
            body.cone((sx, sy, sz), (tx, ty, tz), (0.044, 0.044), "shell", segs=5, r_tip=0.008)

    bones = [
        ("Root", None, (0.0, 0.04, 0.18), (0.0, 0.02, 0.30)),
        ("Body", "Root", (0.0, 0.02, 0.30), (0.0, -0.04, 0.68)),
        ("Head", "Body", (0.0, -0.04, 0.68), (0.0, -0.09, 0.96)),
        ("Tail", "Root", (0.0, 0.24, 0.32), (0.0, 0.74, 0.40)),
        ("Arm.L", "Body", (0.26, -0.02, 0.58), (0.32, -0.20, 0.44)),
        ("Arm.R", "Body", (-0.26, -0.02, 0.58), (-0.32, -0.20, 0.44)),
        ("Leg.L", "Root", (0.195, 0.0, 0.25), (0.195, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.195, 0.0, 0.25), (-0.195, -0.06, 0.02)),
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

    # Compact equine muzzle strictly below Joe's chin + proportional pointed ears
    body.tag = "head"
    with mat_slot(body, "matte"):
        body.sphere((0.0, -0.46, 0.945), 0.115, 0.110, 0.045, "main", segs=10, rings=5)
        catmull_tube(
            body,
            [V((0.0, -0.47, 0.942)), V((0.0, -0.56, 0.935)), V((0.0, -0.63, 0.925))],
            [(0.098, 0.044), (0.074, 0.036), (0.048, 0.026)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="cream_sh",
        )
        for side in (1, -1):
            body.cone((0.105 * side, -0.37, 1.15), (0.175 * side, -0.28, 1.33), (0.040, 0.032), "main", segs=5, r_tip=0.008)
            body.cone((0.105 * side, -0.39, 1.16), (0.160 * side, -0.31, 1.29), (0.022, 0.016), "ear_pink", segs=4, r_tip=0.006)

    # Spiraled unicorn horn on forehead
    with mat_slot(body, "gloss"):
        horn_pts = [V((0.0, -0.53, 1.14)), V((0.0, -0.56, 1.25)), V((0.0, -0.59, 1.36)), V((0.0, -0.62, 1.46))]
        catmull_tube(
            body,
            horn_pts,
            [(0.034, 0.034), (0.025, 0.025), (0.016, 0.016), (0.005, 0.005)],
            segs=7,
            samples=3,
            pal_fn=lambda k, _i: "horn" if k % 2 == 0 else "cream_sh",
            cap_start="horn",
            cap_end="horn",
        )

    # Broad athletic cream horse chest, arched neck & muscular flanks
    body.tag = "body"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [V((0.0, -0.22, 0.56)), V((0.0, -0.30, 0.75)), V((0.0, -0.38, 0.92)), V((0.0, -0.43, 1.03))],
            [(0.185, 0.175), (0.135, 0.140), (0.112, 0.118), (0.104, 0.108)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sphere((0.0, -0.24, 0.54), 0.250, 0.195, 0.175, "main", segs=12, rings=7)
        catmull_tube(
            body,
            [V((0.0, -0.24, 0.54)), V((0.0, -0.04, 0.54)), V((0.0, 0.16, 0.55)), V((0.0, 0.34, 0.57)), V((0.0, 0.44, 0.56))],
            [(0.245, 0.172), (0.235, 0.168), (0.228, 0.164), (0.235, 0.168), (0.145, 0.112)],
            segs=12,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="cream_sh",
            up_hint=V((0, 0, 1)),
        )
        for sx, sy, sz in ((0.172, -0.22, 0.52), (-0.172, -0.22, 0.52), (0.174, 0.30, 0.54), (-0.174, 0.30, 0.54)):
            body.sphere((sx, sy, sz), 0.118, 0.115, 0.108, "main", segs=9, rings=6)

    # Flowing layered flame mane down neck & forehead
    body.tag = "head"
    with mat_slot(body, "gloss"):
        for b_pt, m_pt, t_pt, w in (
            ((0.0, -0.40, 1.16), (0.0, -0.28, 1.34), (0.0, -0.05, 1.44), 0.110),
            ((0.04, -0.36, 1.12), (0.06, -0.20, 1.28), (0.04, 0.04, 1.36), 0.095),
            ((-0.04, -0.36, 1.12), (-0.06, -0.20, 1.28), (-0.04, 0.04, 1.36), 0.095),
        ):
            curved_blade(body, V(b_pt), V(m_pt), V(t_pt), w, w * 0.9, 0.026, "flame_in", "flame", up_hint=V((1, 0, 0)))

    body.tag = "body"
    with mat_slot(body, "gloss"):
        for idx, (b_pt, m_pt, t_pt, w) in enumerate((
            ((0.0, -0.33, 1.04), (0.0, -0.18, 1.20), (0.0, 0.05, 1.26), 0.095),
            ((0.0, -0.27, 0.92), (0.03, -0.10, 1.08), (0.0, 0.14, 1.12), 0.092),
            ((0.0, -0.20, 0.80), (-0.03, -0.02, 0.96), (0.0, 0.22, 0.98), 0.088),
            ((0.0, -0.10, 0.70), (0.02, 0.08, 0.86), (0.0, 0.30, 0.88), 0.082),
            ((0.0, 0.04, 0.66), (0.0, 0.22, 0.80), (0.0, 0.42, 0.80), 0.075),
        )):
            curved_blade(body, V(b_pt), V(m_pt), V(t_pt), w, w * 0.9, 0.024, "flame_in" if idx % 2 == 0 else "flame_mid", "flame", up_hint=V((1, 0, 0)))

    # Sweeping layered flame tail
    body.tag = "tail"
    with mat_slot(body, "gloss"):
        body.sphere((0.0, 0.46, 0.60), 0.105, 0.115, 0.105, "flame_in", segs=8, rings=5)
        for sx, oz, len_y, len_z, w, pal_tip in (
            (0.0, 0.0, 0.62, 0.66, 0.155, "flame"),
            (0.08, 0.04, 0.56, 0.52, 0.125, "flame_mid"),
            (-0.08, 0.04, 0.56, 0.52, 0.125, "flame_mid"),
            (0.0, -0.04, 0.68, 0.34, 0.120, "flame"),
        ):
            curved_blade(
                body,
                V((sx, 0.44, 0.58 + oz)),
                V((sx * 1.4, 0.44 + len_y * 0.5, 0.58 + oz + len_z * 0.55)),
                V((sx * 1.2, 0.44 + len_y, 0.58 + oz + len_z)),
                w,
                w * 0.95,
                0.028,
                "flame_in",
                pal_tip,
                up_hint=V((1, 0, 0)),
            )

    # 4 athletic equine legs with crisp dark-blue hooves grounded at Z=0 + fetlock flames
    for tag, lx, ly in (("arm_l", 0.172, -0.22), ("arm_r", -0.172, -0.22), ("leg_l", 0.174, 0.30), ("leg_r", -0.174, 0.30)):
        body.tag = tag
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [V((lx, ly, 0.50)), V((lx, ly - 0.01, 0.30)), V((lx, ly, 0.14)), V((lx, ly - 0.01, 0.06))],
                [(0.072, 0.082), (0.048, 0.052), (0.036, 0.038), (0.040, 0.042)],
                segs=8,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="cream_sh",
            )
            # Crisp dark-blue hoof resting flat at Z=0
            body.cone((lx, ly - 0.01, 0.06), (lx, ly - 0.015, 0.004), (0.048, 0.054), "hoof", segs=8, r_tip=0.054)
        with mat_slot(body, "gloss"):
            curved_blade(
                body,
                V((lx, ly + 0.02, 0.10)),
                V((lx * 1.08, ly + 0.10, 0.22)),
                V((lx * 1.12, ly + 0.16, 0.34)),
                0.055,
                0.065,
                0.016,
                "flame_in",
                "flame",
                up_hint=V((1, 0, 0)),
            )

    bones = [
        ("Root", None, (0.0, 0.02, 0.44), (0.0, 0.02, 0.56)),
        ("Body", "Root", (0.0, 0.02, 0.54), (0.0, -0.24, 0.58)),
        ("Head", "Body", (0.0, -0.30, 0.75), (0.0, -0.45, 1.06)),
        ("Tail", "Body", (0.0, 0.42, 0.58), (0.0, 0.90, 0.95)),
        ("Arm.L", "Root", (0.172, -0.22, 0.50), (0.172, -0.23, 0.02)),
        ("Arm.R", "Root", (-0.172, -0.22, 0.50), (-0.172, -0.23, 0.02)),
        ("Leg.L", "Root", (0.174, 0.30, 0.50), (0.174, 0.29, 0.02)),
        ("Leg.R", "Root", (-0.174, 0.30, 0.50), (-0.174, 0.29, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quadruped", face_target=head_c, hover_z=0.02)


CUSTOM_BUILDERS = {
    "bellsproutjoe": build_bellsprout_v6,
    "weepinbelljoe": build_pitcher_v6,
    "victreebeljoe": build_pitcher_v6,
    "tentacooljoe": build_tentacool_v6,
    "tentacrueljoe": build_tentacruel_v6,
    "gravelerjoe": build_graveler_v6,
    "rapidashjoe": build_rapidash_v6,
    "slowpokejoe": build_slowpoke_v6,
    "slowbrojoe": build_slowbro_v6,
}
