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
    head_c = (0.0, -0.075, 0.675)
    head_r = (0.215, 0.215, 0.220)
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
    # Tilted plump yellow pitcher-bulb crown extending back-upward behind face + pink trumpet mouth cleanly below Joe's chin
    body.tag = "head"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.02, 0.75), 0.195, 0.195, 0.195, "hi", segs=12, rings=8)
    mc = V((0.0, -0.20, 0.435))
    axis = V((0.0, -1.0, -0.35))
    prof = [
        (-0.045, 0.050, 0.050),
        (0.0, 0.065, 0.065),
        (0.032, 0.082, 0.082),
        (0.052, 0.084, 0.084),
        (0.058, 0.065, 0.065),
        (0.032, 0.046, 0.046),
        (0.0, 0.038, 0.038),
    ]
    band_pal = ["hi", "lip", "lip", "lip", "maw", "maw"]
    lathe(body, mc, axis, prof, lambda k, _i: band_pal[k], segs=12, cap_start="hi", cap_end="maw")

    # Slender S-curved brown vine stem (less lollipop-straight)
    body.tag = "body"
    stem_pts = [
        V((0.0, 0.03, 0.05)),
        V((-0.055, 0.085, 0.19)),
        V((0.055, 0.075, 0.34)),
        V((0.015, 0.055, 0.48)),
        V((0.0, 0.035, 0.58)),
    ]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            stem_pts,
            [(0.032, 0.032), (0.025, 0.025), (0.023, 0.023), (0.025, 0.025), (0.030, 0.030)],
            segs=7,
            samples=3,
            pal_fn="stem",
            cap_start="stem",
            cap_end="stem",
        )

    # Two large curved veined green leaf arms (embedded into S-curved stem)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        ctrl = [
            (0.025, 0.075, 0.31),
            (0.18 * side, 0.02, 0.36),
            (0.37 * side, -0.02, 0.41),
            (0.52 * side, -0.03, 0.44),
        ]
        with mat_slot(body, "matte"):
            veined_leaf(body, ctrl, 0.30, "leaf", "vein", "under", up_hint=(0.1 * side, -0.4, 1.0), thick=0.016, droop=0.45, n_veins=3, w_peak=0.44)

    # Grounded forked brown root-feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [V((0.015 * side, 0.03, 0.06)), V((0.11 * side, -0.02, 0.045)), V((0.23 * side, -0.09, 0.018))],
                [(0.026, 0.024), (0.020, 0.018), (0.010, 0.010)],
                segs=6,
                samples=2,
                pal_fn="stem",
                cap_start="stem",
                cap_end="stem",
            )
            catmull_tube(
                body,
                [V((0.11 * side, -0.02, 0.045)), V((0.20 * side, 0.07, 0.016))],
                [(0.018, 0.016), (0.009, 0.009)],
                segs=5,
                samples=2,
                pal_fn="stem",
                cap_start="stem",
                cap_end="stem",
            )

    bones = [
        ("Root", None, (0.0, 0.03, 0.04), (0.0, 0.05, 0.16)),
        ("Body", "Root", (0.0, 0.05, 0.16), (0.0, 0.03, 0.50)),
        ("Head", "Body", (0.0, 0.03, 0.50), (0.0, -0.04, 0.90)),
        ("Tail", "Root", (0.0, 0.05, 0.08), (0.0, 0.15, 0.04)),
        ("Arm.L", "Body", (0.03, 0.06, 0.31), (0.52, -0.03, 0.44)),
        ("Arm.R", "Body", (-0.03, 0.06, 0.31), (-0.52, -0.03, 0.44)),
        ("Leg.L", "Root", (0.015, 0.03, 0.06), (0.23, -0.09, 0.02)),
        ("Leg.R", "Root", (-0.015, 0.03, 0.06), (-0.23, -0.09, 0.02)),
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
    flush_c = (0.0, -0.08, 0.56)
    flush_r = (0.20, 0.185, 0.185)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"ruby": "#d82844", "ruby_hi": "#ff5c78", "tent_dk": "#6e7a8c", "skirt_dk": "#18202c"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Larger bulbous sky-blue jellyfish dome
        body.sphere((0.0, 0.0, 0.70), 0.275, 0.245, 0.285, "main", segs=14, rings=9)
        # Flared organic bell-skirt collar mantle (replacing flat ring)
        lathe(
            body,
            V((0.0, 0.02, 0.45)),
            V((0.0, 0.0, -1.0)),
            [
                (-0.04, 0.215, 0.195),
                (0.0, 0.265, 0.240),
                (0.04, 0.315, 0.280),
                (0.05, 0.290, 0.255),
                (0.02, 0.180, 0.165),
            ],
            lambda k, _i: "main" if k < 3 else "skirt_dk",
            segs=14,
            up_hint=(0, -1, 0),
            cap_start="main",
            cap_end="skirt_dk",
        )
        # Lower dark mantle core
        body.sphere((0.0, 0.0, 0.43), 0.165, 0.155, 0.105, "skirt_dk", segs=10, rings=5)
    # 3 big faceted crimson ruby gems (2 massive side domes + 1 prominent front gem)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.sphere((0.225 * side, -0.01, 0.77), 0.132, 0.120, 0.138, "ruby", segs=8, rings=5)
        body.sphere((0.0, -0.225, 0.80), 0.070, 0.052, 0.074, "ruby_hi", segs=7, rings=4)

    # Gracefully curving organic tentacles (sweeping paddle-tipped side arms + inner curving tendrils)
    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            catmull_tube(
                body,
                [
                    V((0.12 * side, -0.02, 0.41)),
                    V((0.24 * side, -0.05, 0.22)),
                    V((0.36 * side, 0.02, 0.09)),
                    V((0.46 * side, 0.08, 0.16)),
                    V((0.50 * side, 0.11, 0.27)),
                ],
                [(0.036, 0.032), (0.028, 0.025), (0.026, 0.022), (0.034, 0.024), (0.018, 0.014)],
                segs=7,
                samples=3,
                pal_fn="tent_dk",
                cap_start="tent_dk",
                cap_end="tent_dk",
            )
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            catmull_tube(
                body,
                [V((0.07 * side, 0.05, 0.40)), V((0.11 * side, 0.09, 0.23)), V((0.08 * side, 0.12, 0.08)), V((0.11 * side, 0.15, 0.03))],
                [(0.032, 0.030), (0.024, 0.022), (0.018, 0.016), (0.012, 0.012)],
                segs=6,
                samples=2,
                pal_fn="tent_dk",
                cap_start="tent_dk",
                cap_end="tent_dk",
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.46)),
        ("Body", "Root", (0.0, 0.0, 0.46), (0.0, 0.0, 0.74)),
        ("Head", "Body", (0.0, 0.0, 0.74), (0.0, 0.0, 0.94)),
        ("Tail", "Root", (0.0, 0.08, 0.40), (0.0, 0.16, 0.12)),
        ("Arm.L", "Body", (0.12, -0.02, 0.41), (0.50, 0.11, 0.27)),
        ("Arm.R", "Body", (-0.12, -0.02, 0.41), (-0.50, 0.11, 0.27)),
        ("Leg.L", "Root", (0.07, 0.05, 0.40), (0.11, 0.15, 0.03)),
        ("Leg.R", "Root", (-0.07, 0.05, 0.40), (-0.11, 0.15, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=flush_c, hover_z=0.14)


def build_tentacruel_v6(spec: dict):
    flush_c = (0.0, -0.11, 0.54)
    flush_r = (0.185, 0.170, 0.160)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"ruby": "#d82844", "ruby_hi": "#ff5c78", "collar": "#1a2230", "tent_dk": "#6e7a8c"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Larger bulbous sky-blue jellyfish dome
        body.sphere((0.0, 0.02, 0.74), 0.375, 0.295, 0.245, "main", segs=16, rings=9)
        # Wide flared umbrella mantle skirt (replacing flat Saturn ring)
        lathe(
            body,
            V((0.0, 0.02, 0.65)),
            V((0.0, 0.0, -1.0)),
            [
                (-0.04, 0.310, 0.250),
                (0.0, 0.380, 0.300),
                (0.045, 0.445, 0.335),
                (0.065, 0.415, 0.310),
                (0.035, 0.230, 0.195),
            ],
            lambda k, _i: "main" if k < 3 else "collar",
            segs=16,
            up_hint=(0, -1, 0),
            cap_start="main",
            cap_end="collar",
        )
        body.rounded_belt_or_collar((0.0, 0.0, 0.51), 0.220, 0.190, 0.070, "collar", "collar", segs=12)
        body.sphere((0.0, 0.0, 0.43), 0.195, 0.170, 0.115, "main", segs=10, rings=6)
        # Iconic blue beak/mandible pincers flanking lower face
        for side in (1, -1):
            catmull_tube(
                body,
                [V((0.09 * side, -0.17, 0.48)), V((0.125 * side, -0.23, 0.35)), V((0.06 * side, -0.21, 0.22))],
                [(0.038, 0.028), (0.030, 0.022), (0.012, 0.012)],
                segs=6,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
    # 3 big faceted crimson ruby gems
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.sphere((0.265 * side, -0.02, 0.77), 0.148, 0.130, 0.140, "ruby", segs=8, rings=5)
        body.sphere((0.0, -0.255, 0.78), 0.080, 0.058, 0.080, "ruby_hi", segs=7, rings=4)

    # Gracefully curving organic tentacles (2 long sweeping S-curve arms + undulating curtain of 6 inner tendrils)
    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            catmull_tube(
                body,
                [
                    V((0.18 * side, -0.02, 0.42)),
                    V((0.34 * side, -0.08, 0.28)),
                    V((0.48 * side, 0.02, 0.16)),
                    V((0.58 * side, 0.12, 0.22)),
                    V((0.62 * side, 0.18, 0.32)),
                ],
                [(0.044, 0.038), (0.036, 0.032), (0.030, 0.026), (0.034, 0.026), (0.016, 0.014)],
                segs=7,
                samples=3,
                pal_fn="tent_dk",
                cap_start="tent_dk",
                cap_end="tent_dk",
            )
        for idx, (ax, ay, mx, my, tx, ty) in enumerate((
            (0.12, -0.08, 0.19, -0.14, 0.16, -0.20),
            (-0.12, -0.08, -0.19, -0.14, -0.16, -0.20),
            (0.15, 0.05, 0.24, 0.10, 0.20, 0.18),
            (-0.15, 0.05, -0.24, 0.10, -0.20, 0.18),
            (0.06, 0.13, 0.11, 0.20, 0.08, 0.27),
            (-0.06, 0.13, -0.11, 0.20, -0.08, 0.27),
        )):
            body.tag = "leg_l" if idx % 2 == 0 else "leg_r"
            catmull_tube(
                body,
                [V((ax, ay, 0.39)), V((mx, my, 0.22)), V((mx * 1.05, my * 1.15, 0.10)), V((tx, ty, 0.03))],
                [(0.034, 0.032), (0.026, 0.024), (0.020, 0.018), (0.012, 0.012)],
                segs=6,
                samples=2,
                pal_fn="tent_dk",
                cap_start="tent_dk",
                cap_end="tent_dk",
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.48)),
        ("Body", "Root", (0.0, 0.0, 0.48), (0.0, 0.0, 0.74)),
        ("Head", "Body", (0.0, 0.0, 0.74), (0.0, 0.0, 0.94)),
        ("Tail", "Root", (0.0, 0.12, 0.38), (0.0, 0.22, 0.06)),
        ("Arm.L", "Body", (0.18, -0.02, 0.42), (0.62, 0.18, 0.32)),
        ("Arm.R", "Body", (-0.18, -0.02, 0.42), (-0.62, 0.18, 0.32)),
        ("Leg.L", "Root", (0.12, 0.0, 0.39), (0.20, 0.04, 0.03)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.39), (-0.20, 0.04, 0.03)),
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
        # Plumper lounging pink hippo torso (rounder, lower-slung)
        catmull_tube(
            body,
            [V((0.0, -0.18, 0.32)), V((0.0, 0.02, 0.27)), V((0.0, 0.24, 0.26)), V((0.0, 0.41, 0.24))],
            [(0.220, 0.185), (0.290, 0.235), (0.275, 0.225), (0.175, 0.155)],
            segs=14,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Wide cream hippo muzzle tucked cleanly below Joe's chin
        body.tag = "head"
        body.sphere((0.0, -0.42, 0.245), 0.160, 0.108, 0.054, "muzzle", segs=12, rings=6)
        # Rounded pink ears
        for side in (1, -1):
            body.sphere((0.175 * side, -0.24, 0.54), 0.068, 0.044, 0.068, "main", segs=8, rings=5)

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
        arched_paw(body, sx_bot, ly - 0.036, 0.0, 0.108, 0.132, 0.042, "main", pal_claw="tip", claw_count=1)

    # Long curving pink tail with cream tip
    body.tag = "tail"
    catmull_tube(
        body,
        [V((0.0, 0.42, 0.24)), V((0.05, 0.62, 0.22)), V((0.14, 0.80, 0.30)), V((0.18, 0.90, 0.44))],
        [(0.078, 0.075), (0.062, 0.060), (0.046, 0.044), (0.022, 0.022)],
        segs=8,
        samples=3,
        pal_fn=lambda k, i: "tip" if k >= 8 else "main",
        cap_start="main",
        cap_end="tip",
    )

    bones = [
        ("Root", None, (0.0, 0.06, 0.18), (0.0, 0.04, 0.28)),
        ("Body", "Root", (0.0, 0.04, 0.28), (0.0, -0.18, 0.34)),
        ("Head", "Body", (0.0, -0.18, 0.34), (0.0, -0.28, 0.54)),
        ("Tail", "Root", (0.0, 0.42, 0.24), (0.18, 0.90, 0.44)),
        ("Arm.L", "Body", (0.25, -0.14, 0.22), (0.31, -0.16, 0.02)),
        ("Arm.R", "Body", (-0.25, -0.14, 0.22), (-0.31, -0.16, 0.02)),
        ("Leg.L", "Root", (0.26, 0.28, 0.22), (0.32, 0.26, 0.02)),
        ("Leg.R", "Root", (-0.26, 0.28, 0.22), (-0.32, 0.26, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quadruped", face_target=head_c, hover_z=0.02)


def build_slowbro_v6(spec: dict):
    head_c = (0.0, -0.09, 0.815)
    head_r = (0.215, 0.190, 0.180)
    sh_head_c = (0.405, 0.40, 0.445)
    sh_head_r = (0.122, 0.110, 0.100)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "muzzle": "#f3e2c4",
            "belly": "#f5e7cb",
            "belly_band": "#dcc9a6",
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
    # Fuller round pink Slowbro body with horizontally banded cream belly
    sec = core.Sec(
        [
            (0.18, 0.03, 0.29, 0.25, 0.26),
            (0.27, 0.02, 0.35, 0.29, 0.30),
            (0.36, 0.01, 0.38, 0.32, 0.33),
            (0.45, 0.005, 0.36, 0.30, 0.31),
            (0.54, 0.00, 0.33, 0.27, 0.28),
            (0.62, -0.02, 0.26, 0.21, 0.22),
            (0.69, -0.04, 0.20, 0.17, 0.18),
        ],
        pf=0.92,
        pb=1.08,
    )
    zs = [0.18, 0.27, 0.36, 0.45, 0.54, 0.62, 0.69]
    n = 16
    with mat_slot(body, "matte"):
        body.loft(
            [sec.ring(z, n) for z in zs],
            lambda k, i: (
                ("belly_band" if k % 2 == 1 else "belly")
                if (k <= 4 and math.sin(-math.pi / 2 + 2.0 * math.pi * (i + 0.5) / n) < 0 and abs(math.cos(-math.pi / 2 + 2.0 * math.pi * (i + 0.5) / n)) < 0.76)
                else "main"
            ),
            cap_start="belly",
            cap_end="main",
        )
        # Wide cream hippo muzzle tucked cleanly under Joe's face (vm <= 0.80 clear)
        body.tag = "head"
        body.sphere((0.0, -0.20, 0.635), 0.150, 0.100, 0.052, "muzzle", segs=12, rings=6)
        for side in (1, -1):
            body.sphere((0.18 * side, -0.06, 0.955), 0.070, 0.045, 0.070, "main", segs=8, rings=5)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb([((0.28 * side, -0.02, 0.58), 0.082, 0.078), ((0.33 * side, -0.18, 0.45), 0.060, 0.056)], "main", segs=8, cap_start="main", cap_end="main")
        arched_paw(body, 0.33 * side, -0.20, 0.44, 0.066, 0.086, 0.042, "main", pal_claw="muzzle", claw_count=2, claw_len=0.034, claw_r=0.012)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        biped_leg(body, side, tag, 0.205, 0.25, 0.120, 0.082, "main", "main", pal_claw="muzzle", claw_count=2, foot_size=(0.140, 0.205, 0.058))

    # Tail + iconic plump conical spiral Shellder clamped onto curving pink tail with biting maw, teeth & cheeky mini Joe face
    body.tag = "tail"
    with mat_slot(body, "matte"):
        # Thick curving pink tail sweeping from rump squarely into Shellder's biting jaws
        catmull_tube(
            body,
            [V((0.03, 0.24, 0.28)), V((0.14, 0.35, 0.255)), V((0.26, 0.42, 0.265)), V((0.39, 0.445, 0.285))],
            [(0.098, 0.092), (0.090, 0.086), (0.082, 0.078), (0.072, 0.068)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Dark interior mouth cavity tucked cleanly inside the sculpted shell jaw (no bottom/rear poke-through)
        body.sphere((0.405, 0.455, 0.305), 0.125, 0.105, 0.100, "shell_maw", segs=12, rings=6)

    with mat_slot(body, "gloss"):
        # Full curved lower shell jaw bowl cradling the pink tail & dark maw, sealing smoothly into the shell base
        catmull_tube(
            body,
            [
                V((0.265, 0.425, 0.345)),
                V((0.295, 0.395, 0.225)),
                V((0.405, 0.375, 0.185)),
                V((0.520, 0.405, 0.235)),
                V((0.540, 0.445, 0.375)),
            ],
            [(0.056, 0.050), (0.068, 0.060), (0.076, 0.066), (0.072, 0.062), (0.060, 0.054)],
            segs=10,
            samples=2,
            pal_fn=lambda k, i: "shell_mid" if i in (0, 1, 8, 9) else "shell_lt",
            cap_start="shell_mid",
            cap_end="shell_lt",
        )
        # Rounded rear/bottom shell bowl backing the dark maw so the side view reads solid slate-blue
        body.sphere((0.410, 0.515, 0.315), 0.175, 0.145, 0.155, "shell_mid", segs=12, rings=6)

        # Chunky conical upper biting teeth (strictly below z=0.350 so zero ray overlap with Shellder's face)
        for tx, ty in ((0.330, 0.365), (0.405, 0.350), (0.478, 0.365)):
            body.cone((tx, ty, 0.350), (tx, ty + 0.015, 0.285), 0.025, "tooth", segs=6, r_tip=0.005)
        # Subtle lower biting teeth rising from lower jaw rim onto underside of pink tail
        for tx, ty in ((0.368, 0.368), (0.444, 0.368)):
            body.cone((tx, ty, 0.205), (tx, ty + 0.015, 0.252), 0.021, "tooth", segs=6, r_tip=0.004)

        # Continuous plump sculpted spiral conch shell (alternating rounded whorl bulges & pinched dark seams — zero gaps!)
        shell_ctrl = [
            V((0.405, 0.455, 0.430)),  # 0: wide hood base behind Shellder's face
            V((0.412, 0.530, 0.480)),  # 1: Whorl 1 plump belly
            V((0.415, 0.580, 0.525)),  # 2: Seam 1 groove
            V((0.412, 0.630, 0.585)),  # 3: Whorl 2 plump belly
            V((0.402, 0.675, 0.640)),  # 4: Seam 2 groove
            V((0.392, 0.715, 0.700)),  # 5: Whorl 3 plump belly
            V((0.380, 0.745, 0.755)),  # 6: Seam 3 groove
            V((0.370, 0.768, 0.805)),  # 7: Whorl 4 taper
            V((0.360, 0.785, 0.860)),  # 8: Blunt apex base
        ]
        shell_rads = [
            (0.215, 0.195),  # 0
            (0.238, 0.215),  # 1: Whorl 1 bulge
            (0.186, 0.172),  # 2: Seam 1 pinch
            (0.205, 0.188),  # 3: Whorl 2 bulge
            (0.148, 0.138),  # 4: Seam 2 pinch
            (0.158, 0.148),  # 5: Whorl 3 bulge
            (0.108, 0.102),  # 6: Seam 3 pinch
            (0.102, 0.096),  # 7: Whorl 4 bulge
            (0.056, 0.052),  # 8: Apex
        ]
        dk_spots = {
            (1, 1), (1, 11), (2, 5), (2, 13),
            (6, 2), (6, 9), (7, 0), (7, 12),
            (10, 4), (10, 10),
        }

        def _shell_pal(k, i):
            # Pinched dark spiral grooves between the plump rounded whorls (samples=2 -> ctrl idx * 2)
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

        # Short twin-pronged / notched spiral crown lobes matching top silhouette of 080_slowbrojoe.webp
        body.cone((0.352, 0.775, 0.835), (0.312, 0.785, 0.925), 0.044, "shell_lt", segs=6, r_tip=0.014)
        body.cone((0.376, 0.790, 0.835), (0.415, 0.810, 0.908), 0.038, "shell_lt", segs=6, r_tip=0.012)

        # Short, chunky, broad-based blunt conical horns/studs firmly embedded in the plump whorls
        for base, tip, r_base, r_tip in (
            # Whorl 1: centered dorsal brow stud (strictly above z=0.58) + 2 outward lateral studs
            ((0.408, 0.485, 0.590), (0.408, 0.455, 0.685), 0.056, 0.016),
            ((0.575, 0.515, 0.470), (0.675, 0.535, 0.495), 0.054, 0.015),
            ((0.245, 0.535, 0.485), (0.175, 0.580, 0.530), 0.048, 0.014),
            # Whorl 2: prominent upward-curving dorsal horn + outer +X lateral horn + rear-inner horn
            ((0.412, 0.605, 0.685), (0.405, 0.580, 0.795), 0.058, 0.016),
            ((0.555, 0.625, 0.580), (0.648, 0.655, 0.602), 0.050, 0.014),
            ((0.275, 0.640, 0.600), (0.210, 0.685, 0.665), 0.048, 0.014),
            # Whorl 3: 2 stubby apex-flanking studs
            ((0.465, 0.710, 0.720), (0.530, 0.735, 0.748), 0.042, 0.012),
            ((0.315, 0.710, 0.735), (0.262, 0.742, 0.778), 0.042, 0.012),
        ):
            body.cone(base, tip, r_base, "shell_lt", segs=6, r_tip=r_tip)

    bones = [
        ("Root", None, (0.0, 0.04, 0.18), (0.0, 0.02, 0.30)),
        ("Body", "Root", (0.0, 0.02, 0.30), (0.0, -0.04, 0.68)),
        ("Head", "Body", (0.0, -0.04, 0.68), (0.0, -0.09, 0.96)),
        ("Tail", "Root", (0.03, 0.24, 0.28), (0.40, 0.61, 0.56)),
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

    def _flame_plume(pts, base_r, segs=7):
        n = len(pts)
        radii = []
        for i in range(n):
            t = i / max(1, n - 1)
            r = base_r * (1.0 - 0.78 * (t ** 1.3))
            radii.append((r, r * 1.15))

        def _pal(k, total):
            u = k / max(1, total - 1)
            if u < 0.35:
                return "flame_in"
            if u < 0.72:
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
            body.cone((0.105 * side, -0.37, 1.15), (0.175 * side, -0.28, 1.34), (0.040, 0.032), "main", segs=5, r_tip=0.008)
            body.cone((0.105 * side, -0.39, 1.16), (0.160 * side, -0.31, 1.30), (0.022, 0.016), "ear_pink", segs=4, r_tip=0.006)

    # Crisp spiraled unicorn horn on forehead
    with mat_slot(body, "gloss"):
        horn_pts = [V((0.0, -0.52, 1.14)), V((0.0, -0.56, 1.27)), V((0.0, -0.60, 1.40)), V((0.0, -0.64, 1.52))]
        catmull_tube(
            body,
            horn_pts,
            [(0.036, 0.036), (0.026, 0.026), (0.016, 0.016), (0.004, 0.004)],
            segs=7,
            samples=3,
            pal_fn=lambda k, _i: "horn" if k % 2 == 0 else "cream_sh",
            cap_start="horn",
            cap_end="horn",
        )

    # Broader proud equine chest, arched neck & muscular haunches
    body.tag = "body"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [V((0.0, -0.22, 0.56)), V((0.0, -0.30, 0.75)), V((0.0, -0.38, 0.92)), V((0.0, -0.43, 1.03))],
            [(0.208, 0.188), (0.152, 0.150), (0.122, 0.124), (0.110, 0.112)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sphere((0.0, -0.24, 0.54), 0.275, 0.205, 0.180, "main", segs=12, rings=7)
        catmull_tube(
            body,
            [V((0.0, -0.24, 0.54)), V((0.0, -0.04, 0.54)), V((0.0, 0.16, 0.55)), V((0.0, 0.34, 0.57)), V((0.0, 0.44, 0.56))],
            [(0.268, 0.178), (0.245, 0.172), (0.236, 0.168), (0.250, 0.174), (0.152, 0.115)],
            segs=12,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="cream_sh",
            up_hint=V((0, 0, 1)),
        )
        for sx, sy, sz in ((0.188, -0.22, 0.52), (-0.188, -0.22, 0.52), (0.186, 0.30, 0.54), (-0.186, 0.30, 0.54)):
            body.sphere((sx, sy, sz), 0.124, 0.118, 0.110, "main", segs=9, rings=6)

    # Vibrant multi-toned orange/gold flame mane down neck & forehead
    body.tag = "head"
    with mat_slot(body, "matte"):
        _flame_plume([(0.0, -0.40, 1.15), (0.0, -0.26, 1.35), (0.0, -0.04, 1.46), (0.0, 0.18, 1.50)], 0.088)
        _flame_plume([(0.05, -0.36, 1.11), (0.08, -0.18, 1.29), (0.04, 0.06, 1.37)], 0.072)
        _flame_plume([(-0.05, -0.36, 1.11), (-0.08, -0.18, 1.29), (-0.04, 0.06, 1.37)], 0.072)

    body.tag = "body"
    with mat_slot(body, "matte"):
        for idx, (b_pt, m_pt, t_pt, r) in enumerate((
            ((0.0, -0.33, 1.04), (0.0, -0.16, 1.20), (0.0, 0.08, 1.27), 0.078),
            ((0.0, -0.27, 0.92), (0.04, -0.08, 1.08), (0.0, 0.18, 1.12), 0.074),
            ((0.0, -0.20, 0.80), (-0.04, 0.0, 0.96), (0.0, 0.25, 0.99), 0.070),
            ((0.0, -0.10, 0.70), (0.03, 0.10, 0.86), (0.0, 0.34, 0.89), 0.064),
            ((0.0, 0.04, 0.66), (0.0, 0.24, 0.80), (0.0, 0.45, 0.82), 0.058),
        )):
            _flame_plume([b_pt, m_pt, t_pt], r)

    # Sweeping multi-toned flame tail
    body.tag = "tail"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.46, 0.60), 0.105, 0.115, 0.105, "flame_in", segs=8, rings=5)
        _flame_plume([(0.0, 0.44, 0.58), (0.0, 0.68, 0.84), (0.0, 0.96, 1.06), (0.0, 1.14, 1.26)], 0.118)
        _flame_plume([(0.05, 0.45, 0.60), (0.12, 0.68, 0.78), (0.09, 0.94, 0.94)], 0.090)
        _flame_plume([(-0.05, 0.45, 0.60), (-0.12, 0.68, 0.78), (-0.09, 0.94, 0.94)], 0.090)
        _flame_plume([(0.0, 0.44, 0.55), (0.0, 0.72, 0.66), (0.0, 1.02, 0.76)], 0.085)

    # 4 athletic equine legs with crisp dark-blue hooves grounded at Z=0 + multi-toned fetlock flames
    for tag, lx, ly in (("arm_l", 0.184, -0.22), ("arm_r", -0.184, -0.22), ("leg_l", 0.184, 0.30), ("leg_r", -0.184, 0.30)):
        body.tag = tag
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [V((lx, ly, 0.50)), V((lx, ly - 0.01, 0.30)), V((lx, ly, 0.14)), V((lx, ly - 0.01, 0.06))],
                [(0.074, 0.084), (0.050, 0.054), (0.036, 0.038), (0.040, 0.042)],
                segs=8,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="cream_sh",
            )
            # Crisp dark-blue hoof resting flat at Z=0
            body.cone((lx, ly - 0.01, 0.06), (lx, ly - 0.015, 0.004), (0.048, 0.054), "hoof", segs=8, r_tip=0.054)
            _flame_plume(
                [
                    (lx, ly + 0.02, 0.10),
                    (lx * 1.08, ly + 0.11, 0.22),
                    (lx * 1.12, ly + 0.18, 0.36),
                ],
                0.046,
                segs=6,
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
