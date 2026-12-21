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
    head_c = (0.0, -0.058, 0.730)
    head_r = (0.218, 0.208, 0.198)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "maw": "#1a0a12",
            "maw_black": "#060408",
            "vein": "#9be074",
            "under": "#2e7a34",
            "stem_grn": "#5a9a3e",
            "stem_root": "#8c6b3a",
            "root_dk": "#684e27",
            "lip": "#eba2b2",
            "coral_hi": "#f7c6d2",
            "coral_dk": "#c86d83",
            "leaf": "#4ab84c",
            "bell_gold": "#f5d74c",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="hi",
        sculpt_rim=None,
        sculpt_scale=(0.73, 0.69),
        sculpt_segs=18,
        sculpt_rings=10,
    )
    # Fuller rounded golden-yellow pitcher-bell head flowing cleanly into a flared pink-rimmed open mouth tube
    body.tag = "head"
    with mat_slot(body, "matte"):
        # Fuller rounded pitcher crown curving gently back (smooth rounded dome!)
        crown_pts = [
            V((0.0, -0.048, 0.720)),
            V((0.0, 0.015, 0.766)),
            V((0.0, 0.080, 0.798)),
            V((0.0, 0.135, 0.818)),
            V((0.0, 0.176, 0.824)),
            V((0.0, 0.194, 0.822)),
        ]
        catmull_tube(
            body,
            crown_pts,
            [(0.214, 0.204), (0.196, 0.188), (0.158, 0.152), (0.108, 0.104), (0.058, 0.056), (0.020, 0.020)],
            segs=18,
            samples=2,
            pal_fn=lambda k, _i: "bell_gold" if k >= 5 else "hi",
            cap_start="hi",
            cap_end="bell_gold",
            up_hint=V((1.0, 0.0, 0.0)),
        )
        # Tapered pitcher throat terminating cleanly behind the deep black mouth recess (zero yellow bleed-through!)
        throat_pts = [
            V((0.0, -0.060, 0.708)),
            V((0.0, -0.105, 0.630)),
            V((0.0, -0.148, 0.568)),
            V((0.0, -0.175, 0.540)),
        ]
        catmull_tube(
            body,
            throat_pts,
            [(0.200, 0.192), (0.168, 0.160), (0.132, 0.126), (0.110, 0.106)],
            segs=18,
            samples=3,
            pal_fn="hi",
            cap_start="hi",
            cap_end="hi",
            up_hint=V((1.0, 0.0, 0.0)),
        )

    # Crisp flared coral-pink trumpet mouth tube with pitch-black inner throat recess seated cleanly below Joe's chin
    mc = V((0.0, -0.232, 0.510))
    axis = V((0.0, -1.0, -0.28)).normalized()
    prof = [
        (-0.085, 0.110, 0.108),
        (-0.032, 0.094, 0.092),
        (0.008, 0.106, 0.104),
        (0.040, 0.128, 0.126),
        (0.068, 0.132, 0.130),
        (0.078, 0.114, 0.112),
        (0.064, 0.088, 0.086),
        (0.032, 0.064, 0.062),
        (-0.014, 0.046, 0.044),
    ]
    band_pal = ["hi", "coral_dk", "lip", "coral_hi", "lip", "coral_dk", "maw_black", "maw_black"]
    with mat_slot(body, "matte"):
        lathe(body, mc, axis, prof, lambda k, _i: band_pal[k], segs=22, cap_start="hi", cap_end="maw_black")

    # Lively S-curved brown root-vine stem rising from forked root crown to sculpted green calyx cup
    body.tag = "body"
    root_c = V((0.012, 0.042, 0.084))
    leaf_node = V((0.056, 0.115, 0.352))
    stem_pts = [
        root_c,
        V((-0.068, 0.125, 0.208)),
        leaf_node,
        V((0.018, 0.036, 0.496)),
        V((0.0, -0.030, 0.618)),
    ]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            stem_pts,
            [(0.036, 0.034), (0.027, 0.026), (0.029, 0.028), (0.025, 0.024), (0.034, 0.032)],
            segs=14,
            samples=6,
            pal_fn=lambda k, _i: "stem_grn" if k >= 21 else "stem_root",
            cap_start="stem_root",
            cap_end="stem_grn",
        )
        # Emerald calyx collar seating stem cleanly into bell head + brown leaf node + root crown
        body.sphere((0.0, -0.028, 0.608), 0.058, 0.056, 0.046, "stem_grn", segs=12, rings=5)
        body.sphere(tuple(leaf_node), 0.040, 0.038, 0.040, "stem_root", segs=10, rings=5)
        body.sphere(tuple(root_c), 0.046, 0.044, 0.040, "stem_root", segs=10, rings=5)

    # Two broad curving veined emerald-green leaves angled naturally like expressive arms (balanced front parity + symmetric inner torso zone!)
    leaf_configs = (
        (
            "arm_l",
            [
                tuple(leaf_node + V((-0.012, -0.005, 0.0))),
                (0.180, 0.105, 0.432),
                (0.320, 0.025, 0.496),
                (0.450, -0.055, 0.480),
                (0.535, -0.095, 0.420),
            ],
            (0.10, -0.68, 0.72),
        ),
        (
            "arm_r",
            [
                tuple(leaf_node + V((-0.018, -0.005, 0.0))),
                (-0.125, 0.110, 0.358),
                (-0.295, 0.030, 0.352),
                (-0.435, -0.050, 0.296),
                (-0.520, -0.088, 0.228),
            ],
            (-0.10, -0.72, 0.68),
        ),
    )
    for tag, ctrl, up_h in leaf_configs:
        body.tag = tag
        with mat_slot(body, "matte"):
            veined_leaf(
                body,
                ctrl,
                0.39,
                "leaf",
                "vein",
                "under",
                up_hint=up_h,
                thick=0.014,
                droop=0.28,
                n_veins=4,
                w_peak=0.44,
                samples=3,
                vein_r=0.0052,
            )
            catmull_tube(
                body,
                ctrl[:3],
                [(0.020, 0.017), (0.014, 0.012), (0.009, 0.008)],
                segs=7,
                samples=3,
                pal_fn="stem_grn",
                cap_start="stem_grn",
                cap_end="vein",
            )

    # Forked curving splayed brown root-feet planted firmly on ground (Z=0)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            ankle = V((0.155 * side, -0.032, 0.036))
            main_root = [
                root_c + V((-0.006 * side, 0.0, 0.0)),
                V((0.088 * side, 0.014, 0.078)),
                ankle,
                V((0.236 * side, -0.082, 0.012)),
            ]
            catmull_tube(
                body,
                main_root,
                [(0.034, 0.032), (0.028, 0.026), (0.022, 0.020), (0.013, 0.011)],
                segs=9,
                samples=3,
                pal_fn=lambda k, _i: "stem_root" if k <= 6 else "root_dk",
                cap_start="stem_root",
                cap_end="root_dk",
            )
            body.sphere(main_root[-1] + V((0.0, 0.0, -0.002)), 0.013, 0.013, 0.010, "root_dk", segs=6, rings=3)
            body.sphere(tuple(ankle), 0.024, 0.022, 0.020, "stem_root", segs=8, rings=4)
            for toe_mid, toe_end in (
                (V((0.195 * side, 0.010, 0.024)), V((0.240 * side, 0.052, 0.010))),
                (V((0.215 * side, -0.074, 0.022)), V((0.286 * side, -0.112, 0.010))),
            ):
                toe_path = [ankle, toe_mid, toe_end]
                catmull_tube(
                    body,
                    toe_path,
                    [(0.019, 0.018), (0.014, 0.013), (0.009, 0.008)],
                    segs=8,
                    samples=3,
                    pal_fn=lambda k, _i: "stem_root" if k <= 3 else "root_dk",
                    cap_start="stem_root",
                    cap_end="root_dk",
                )
                body.sphere(toe_end + V((0.0, 0.0, -0.002)), 0.010, 0.010, 0.008, "root_dk", segs=6, rings=3)

    # Curving rear stabilizer root spur weighted to Tail bone
    body.tag = "tail"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [root_c + V((0.0, 0.008, 0.0)), V((0.022, 0.122, 0.044)), V((0.008, 0.202, 0.011))],
            [(0.026, 0.024), (0.018, 0.016), (0.010, 0.009)],
            segs=8,
            samples=3,
            pal_fn=lambda k, _i: "stem_root" if k <= 3 else "root_dk",
            cap_start="stem_root",
            cap_end="root_dk",
        )
        body.sphere((0.008, 0.202, 0.009), 0.010, 0.010, 0.008, "root_dk", segs=6, rings=3)

    bones = [
        ("Root", None, tuple(root_c + V((0.0, 0.0, -0.032))), (0.010, 0.060, 0.160)),
        ("Body", "Root", (0.010, 0.060, 0.160), (0.020, 0.020, 0.540)),
        ("Head", "Body", (0.020, 0.020, 0.540), (0.0, -0.055, 0.880)),
        ("Tail", "Root", tuple(root_c + V((0.0, 0.008, 0.0))), (0.008, 0.195, 0.015)),
        ("Arm.L", "Body", tuple(leaf_node), (0.530, -0.102, 0.430)),
        ("Arm.R", "Body", tuple(leaf_node), (-0.515, -0.092, 0.242)),
        ("Leg.L", "Root", tuple(root_c), (0.240, -0.080, 0.012)),
        ("Leg.R", "Root", tuple(root_c), (-0.240, -0.080, 0.012)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=head_c)


def _flush_pitcher_spot(part, sec, theta: float, zz: float, rx_s: float, rz_s: float, pal_key: str = "spot", segs: int = 10):
    """Build a closed curved botanical spot conforming smoothly to a Sec pitcher surface."""
    p_surf = sec.pt(theta, zz)
    n_out = sec.normal(theta, zz)
    u_p, v_p = core.ortho_frame(n_out, V((0.0, 0.0, 1.0)))
    ring_in = [
        p_surf - n_out * 0.016 + u_p * (rx_s * math.cos(2.0 * math.pi * k / segs)) + v_p * (rz_s * math.sin(2.0 * math.pi * k / segs))
        for k in range(segs)
    ]
    ring_mid = [
        p_surf + n_out * 0.004 + u_p * (rx_s * 0.86 * math.cos(2.0 * math.pi * k / segs)) + v_p * (rz_s * 0.86 * math.sin(2.0 * math.pi * k / segs))
        for k in range(segs)
    ]
    with mat_slot(part, "matte"):
        vr = part.loft([ring_in, ring_mid], pal_key, closed=True, cap_start=pal_key)
        part.fan(vr[-1], p_surf + n_out * 0.007, pal_key)


def _serrated_veined_leaf(
    part,
    ctrl,
    width: float,
    pal_leaf: str,
    pal_vein: str,
    pal_under: str | None = None,
    up_hint=(0, 0, 1),
    thick: float = 0.018,
    droop: float = 0.28,
    n_veins: int = 4,
    w_peak: float = 0.42,
    samples: int = 4,
    vein_r: float = 0.006,
    serrate: float = 0.13,
    serrate_fwd: float = 0.22,
    tip_sharp: float = 0.035,
):
    """Broad veined leaf with serrated/scalloped outer margin, raised midrib, radiating side veins, and crisp pointed tip."""
    pal_under = pal_under or pal_leaf
    pts = core.catmull([V(p) for p in ctrl], samples=samples)
    m = len(pts)
    expo = math.log(0.5) / math.log(max(0.05, min(0.95, w_peak)))

    def w_of(t):
        if t > 0.985:
            return 0.007
        base = math.sin(math.pi * (t ** expo)) ** 0.78
        return max(0.010, width * (0.09 + 0.91 * base))

    frames = []
    rings = []
    for i, p in enumerate(pts):
        t = i / max(1, m - 1)
        tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
        tan_n = tan.normalized() if tan.length > 1e-6 else V((0, 0, 1))
        u, v = core.ortho_frame(tan_n, V(up_hint))
        base_hw = w_of(t) * 0.5
        env = math.sin(math.pi * (t - 0.12) / 0.78) if 0.12 < t < 0.90 else 0.0
        tooth = 1.0 if (i % 2 == 1) else -1.0
        edge_hw = max(0.004, base_hw * (1.0 + serrate * tooth * env))
        edge_shift = tan_n * (serrate_fwd * base_hw * tooth * env)
        frames.append((p, u, v, base_hw))
        d = droop * base_hw

        def at_s(x_off, h, fwd=V((0.0, 0.0, 0.0))):
            return p + u * x_off + v * h + fwd

        rings.append([
            at_s(-edge_hw, -d, edge_shift),
            at_s(-0.48 * base_hw, -d * 0.30 + thick * 0.55),
            at_s(-0.11 * base_hw, thick * 0.96),
            at_s(0.0, thick * 1.18),
            at_s(0.11 * base_hw, thick * 0.96),
            at_s(0.48 * base_hw, -d * 0.30 + thick * 0.55),
            at_s(edge_hw, -d, edge_shift),
            at_s(0.46 * base_hw, -d * 0.36 - thick * 0.45),
            at_s(0.0, -thick * 0.90),
            at_s(-0.46 * base_hw, -d * 0.36 - thick * 0.45),
        ])

    def pal_fn(_k, idx):
        if idx in (2, 3):
            return pal_vein
        if idx in (6, 7, 8, 9):
            return pal_under
        return pal_leaf

    vr = part.loft(rings, pal_fn, closed=True, cap_start=pal_leaf)
    end_tan = (pts[-1] - pts[-2]).normalized() if m >= 2 and (pts[-1] - pts[-2]).length > 1e-6 else V((0, 0, 1))
    part.fan(vr[-1], pts[-1] + end_tan * tip_sharp, pal_leaf)

    if n_veins > 0:
        def surf(t, s):
            idx = max(0, min(m - 1, int(round(t * (m - 1)))))
            p, u, v, hw = frames[idx]
            d = droop * hw
            h = float(np.interp(abs(s), [0.0, 0.11, 0.48, 1.0], [thick * 1.18, thick * 0.96, -d * 0.30 + thick * 0.55, -d]))
            return p + u * (s * hw) + v * (h + vein_r * 0.55)

        for j in range(n_veins):
            t0 = 0.16 + 0.58 * j / max(1, n_veins)
            t1 = min(0.91, t0 + 0.21)
            for side in (-1.0, 1.0):
                pa = surf(t0, 0.0)
                pb = surf((t0 + t1) * 0.5, side * 0.45)
                pc = surf(t1, side * 0.82)
                catmull_tube(
                    part,
                    [pa, pb, pc],
                    [(vein_r, vein_r), (vein_r * 0.82, vein_r * 0.82), (vein_r * 0.38, vein_r * 0.38)],
                    segs=4,
                    samples=2,
                    pal_fn=pal_vein,
                    cap_start=pal_vein,
                    cap_end=pal_vein,
                )


def build_pitcher_v6(spec: dict):
    is_v = spec["id"] == "victreebeljoe"
    if is_v:
        return build_victreebel(spec)
    head_c = (0.0, -0.056, 0.598)
    head_r = (0.205, 0.194, 0.196)
    hx, hy, hz = head_c
    pal_extra = {
        "maw": "#07060a",
        "throat": "#140b14",
        "vein": "#9ce076",
        "under": "#347f3b",
        "stem": "#7b532d",
        "stem_grn": "#5a8c34",
        "spot": "#7f922a",
        "lip": "#ee9cb0",
        "coral_hi": "#f8c4d0",
        "coral_dk": "#c96a82",
        "leaf": "#4ab64c",
        "wing": "#4ab64c",
    }
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra=pal_extra,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    # ---- Plump organic hanging golden-yellow bell-pitcher (22 segs, 11 smooth contour rings)
    segs = 22
    keys = [
        (0.045, 0.035, 0.115, 0.105, 0.112),
        (0.088, 0.024, 0.215, 0.188, 0.205),
        (0.155, 0.008, 0.295, 0.236, 0.275),
        (0.240, -0.010, 0.335, 0.254, 0.305),
        (0.335, -0.018, 0.330, 0.246, 0.295),
        (0.435, -0.022, 0.304, 0.228, 0.272),
        (0.530, -0.022, 0.270, 0.208, 0.244),
        (0.618, -0.018, 0.228, 0.184, 0.210),
        (0.690, -0.010, 0.175, 0.148, 0.168),
        (0.742, -0.002, 0.118, 0.102, 0.114),
        (0.775, 0.004, 0.058, 0.052, 0.056),
    ]
    sec = core.Sec(keys, pf=1.0, pb=1.0)
    zs = [k[0] for k in keys]
    tag_split = 0.38

    def bell_tag(k, _n):
        return "body" if zs[min(k, len(zs) - 1)] < tag_split else "head"

    with mat_slot(body, "matte"):
        loft_tagged(body, [sec.ring(z, segs) for z in zs], "main", bell_tag, cap_start="main", cap_end="main")

    # ---- Sculpted protruding rosy-pink lipped open mouth with deep pitch-black cavity (never pierced by bell body)
    body.tag = "body"
    mc = V((0.0, -0.230, 0.248))
    axis = V((0.0, -0.945, -0.325))
    a_n = axis.normalized()
    u_up = V((0.0, a_n.z, -a_n.y)).normalized()
    lrx, lry = 0.158, 0.128
    prof = [
        (-0.080, lrx * 0.78, lry * 0.80),
        (-0.025, lrx * 0.88, lry * 0.90),
        (0.012, lrx * 0.96, lry * 0.96),
        (0.042, lrx * 1.06, lry * 1.06),
        (0.072, lrx * 1.14, lry * 1.14),
        (0.094, lrx * 1.08, lry * 1.08),
        (0.098, lrx * 0.92, lry * 0.92),
        (0.086, lrx * 0.78, lry * 0.78),
        (0.068, lrx * 0.68, lry * 0.68),
        (0.054, lrx * 0.52, lry * 0.52),
        (0.048, lrx * 0.28, lry * 0.28),
    ]
    band_pal = ["main", "main", "coral_dk", "lip", "coral_hi", "lip", "coral_dk", "throat", "maw", "maw"]
    lathe(body, mc, axis, prof, lambda k, _i: band_pal[min(k, len(band_pal) - 1)], segs=22, cap_start="main", cap_end="maw")
    with mat_slot(body, "matte"):
        # Sculpted pink tongue resting on the lower inner black throat floor
        body.sphere(mc + a_n * 0.060 - u_up * 0.056, lrx * 0.44, lry * 0.28, lry * 0.19, "lip", segs=10, rings=5)

    # ---- Flush olive-brown spots conforming to bell curvature (strict L/R symmetry)
    spot_specs = [
        (0.62, 0.21, 0.064, 0.056),
        (1.18, 0.29, 0.058, 0.050),
        (1.68, 0.17, 0.054, 0.046),
        (1.65, 0.36, 0.048, 0.042),
        (1.08, 0.52, 0.048, 0.042),
    ]
    for dth, zz, rx_s, rz_s in spot_specs:
        for side in (-1.0, 1.0):
            body.tag = "body" if zz < tag_split else "head"
            _flush_pitcher_spot(body, sec, math.pi * 0.5 + side * dth, zz, rx_s, rz_s, "spot", segs=10)
    for zz, rx_s, rz_s in ((0.25, 0.068, 0.058), (0.53, 0.056, 0.048)):
        body.tag = "body" if zz < tag_split else "head"
        _flush_pitcher_spot(body, sec, math.pi * 0.5, zz, rx_s, rz_s, "spot", segs=10)

    # ---- Crown 5-lobed calyx + graceful curved brown hook-vine stem
    body.tag = "head"
    with mat_slot(body, "matte"):
        lathe(
            body,
            (0.0, 0.004, 0.768),
            (0, 0, 1),
            [(-0.032, 0.112, 0.104), (-0.004, 0.118, 0.110), (0.024, 0.074, 0.070), (0.050, 0.044, 0.044)],
            "under",
            segs=14,
            cap_start="under",
            cap_end="stem_grn",
        )
        for s_i in range(5):
            ang = 2.0 * math.pi * s_i / 5.0
            dx, dy = math.cos(ang), math.sin(ang)
            curved_blade(
                body,
                (dx * 0.045, 0.004 + dy * 0.045, 0.775),
                (dx * 0.095, 0.004 + dy * 0.095, 0.762),
                (dx * 0.140, 0.004 + dy * 0.140, 0.730),
                0.068, 0.056, 0.016, "under", "under", up_hint=V((dx * 0.35, dy * 0.35, 1.0)),
            )

    body.tag = "tail"
    stem = [
        (0.00, 0.004, 0.755),
        (0.01, 0.022, 0.890),
        (0.04, 0.095, 1.005),
        (0.09, 0.180, 1.015),
        (0.11, 0.215, 0.925),
        (0.07, 0.165, 0.855),
    ]
    rad = [(0.044, 0.044), (0.034, 0.034), (0.026, 0.026), (0.020, 0.020), (0.014, 0.014), (0.008, 0.008)]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            stem,
            rad,
            segs=10,
            samples=5,
            pal_fn=lambda k, tot: "stem_grn" if k < max(3, tot // 3) else "stem",
            cap_start="stem_grn",
            cap_end="stem",
        )

    # ---- Lush broader veined serrated verdant side leaves cleanly seated into flank sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "head"
        with mat_slot(body, "matte"):
            sock = (0.255 * side, -0.008, 0.455)
            body.sphere(sock, 0.062, 0.058, 0.058, "under", segs=10, rings=6)
        body.tag = tag
        ctrl = [
            (0.245 * side, -0.008, 0.455),
            (0.470 * side, 0.018, 0.505),
            (0.710 * side, 0.055, 0.460),
            (0.890 * side, 0.092, 0.345),
        ]
        with mat_slot(body, "matte"):
            _serrated_veined_leaf(
                body,
                ctrl,
                0.46,
                "leaf",
                "vein",
                "under",
                up_hint=(0.16 * side, -0.76, 0.62),
                thick=0.020,
                droop=0.34,
                n_veins=4,
                w_peak=0.40,
                samples=4,
                vein_r=0.0065,
                serrate=0.14,
                serrate_fwd=0.22,
                tip_sharp=0.036,
            )
            catmull_tube(
                body,
                ctrl,
                [(0.025, 0.021), (0.018, 0.015), (0.012, 0.010), (0.005, 0.005)],
                segs=6,
                samples=2,
                pal_fn="vein",
                cap_start="vein",
                cap_end="vein",
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.06), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.0, 0.28), (0.0, 0.0, hz)),
        ("Head", "Body", (0.0, hy, hz), (0.0, hy, 0.84)),
        ("Tail", "Head", (0.0, 0.004, 0.76), (0.0, 0.19, 0.96)),
        ("Arm.L", "Body", (0.245, -0.008, 0.455), (0.80, 0.08, 0.34)),
        ("Arm.R", "Body", (-0.245, -0.008, 0.455), (-0.80, 0.08, 0.34)),
        ("Leg.L", "Root", (0.12, 0.0, 0.14), (0.12, -0.04, 0.05)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.14), (-0.12, -0.04, 0.05)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=head_c, hover_z=0.06)


def build_victreebel(spec: dict):
    """Dedicated Gen-1 Victreebel (#071): sleek tapered golden-yellow carnivorous pitcher harmonized with Bellsprout/Weepinbell,
    plump matte coral-pink curled rim with twin sharp white fangs & pitch-black throat recess,
    veined emerald leaf lid cleanly hinged on solid dark-green stem hovering over the mouth,
    broad curved veined emerald side leaves, and long curling dark-green vine tail from base."""
    flush_c = (0.0, -0.018, 0.455)
    flush_r = (0.274, 0.244, 0.205)
    hx, hy, hz = flush_c
    pal_extra = {
        "main": "#dfd24a",
        "maw": "#060408",
        "throat": "#110810",
        "vein": "#9ce26d",
        "fang": "#faf7ee",
        "under": "#2b7a34",
        "stem": "#368032",
        "vine_dk": "#235c24",
        "stem_grn": "#3d8c36",
        "spot": "#8ea830",
        "spot_dk": "#688522",
        "lip": "#e26888",
        "coral_hi": "#f496ae",
        "coral_dk": "#b23b5b",
        "leaf": "#42b84a",
        "leaf_hi": "#5cd062",
        "wing": "#42b84a",
    }
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra=pal_extra,
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.72),
        flush_tag="head",
        flush_protrude=0.016,
    )

    # ---- Sleek gracefully tapered golden-yellow carnivorous pitcher body (less squat!)
    segs = 22
    keys = [
        (0.045, 0.048, 0.115, 0.105, 0.115),
        (0.105, 0.040, 0.242, 0.190, 0.236),
        (0.195, 0.024, 0.312, 0.222, 0.292),
        (0.315, -0.004, 0.316, 0.222, 0.292),
        (0.425, -0.018, 0.278, 0.240, 0.258),
        (0.535, -0.020, 0.236, 0.220, 0.220),
        (0.610, -0.012, 0.222, 0.198, 0.205),
    ]
    sec = core.Sec(keys, pf=1.0, pb=1.0)
    zs = [k[0] for k in keys]
    tag_split = 0.31

    def bell_tag(k, _n):
        return "body" if zs[min(k, len(zs) - 1)] < tag_split else "head"

    with mat_slot(body, "matte"):
        loft_tagged(body, [sec.ring(z, segs) for z in zs], "main", bell_tag, cap_start="main", cap_end="main")

    # ---- Seamless arched pitcher neck flaring into plump matte coral-pink curled rim & pitch-black throat
    body.tag = "head"
    mc = V((0.0, -0.006, 0.858))
    axis = V((0.0, -0.52, 0.854))
    a_n = axis.normalized()
    u_ax = V((1.0, 0.0, 0.0))
    v_ax = a_n.cross(u_ax).normalized()
    lrx, lry = 0.318, 0.245

    w_cy, w_rx, w_ryf, w_ryb = sec.at(0.610)
    w_center = V((0.0, w_cy, 0.610))

    neck_steps = [
        (0.00, 1.00, "main"),
        (0.24, 0.96, "main"),
        (0.50, 0.95, "main"),
        (0.76, 0.98, "main"),
        (0.96, 1.03, "main"),
    ]
    lip_rings = []
    lip_pals = []
    for t_n, r_n, pk in neck_steps:
        c_t = w_center.lerp(mc - a_n * 0.052, t_n)
        ax_t = V((0.0, 0.0, 1.0)).lerp(a_n, t_n).normalized()
        u_t = V((1.0, 0.0, 0.0))
        v_t = ax_t.cross(u_t).normalized()
        rx_t = (w_rx * (1.0 - t_n) + lrx * 0.78 * t_n) * r_n
        ry_f_t = (w_ryf * (1.0 - t_n) + lry * 0.78 * t_n) * r_n
        ry_b_t = (w_ryb * (1.0 - t_n) + lry * 0.78 * t_n) * r_n
        ring_t = []
        for i in range(segs):
            th = -math.pi * 0.5 + 2.0 * math.pi * i / segs
            ry_use = ry_f_t if math.sin(th) < 0 else ry_b_t
            ring_t.append(c_t + u_t * (rx_t * math.cos(th)) + v_t * (ry_use * math.sin(th)))
        lip_rings.append(ring_t)
        lip_pals.append(pk)

    lip_prof = [
        (-0.020, 0.88, "coral_dk"),
        (0.018, 1.02, "lip"),
        (0.058, 1.15, "coral_hi"),
        (0.098, 1.18, "lip"),
        (0.118, 1.04, "lip"),
        (0.102, 0.87, "coral_dk"),
        (0.056, 0.72, "throat"),
        (-0.012, 0.54, "maw"),
        (-0.100, 0.34, "maw"),
    ]
    for ax_off, rad_sc, pk in lip_prof:
        ring_l = []
        for i in range(segs):
            th = -math.pi * 0.5 + 2.0 * math.pi * i / segs
            wave = 1.0 + (0.032 * math.cos(2.0 * th) + 0.016 * math.sin(th)) * max(0.0, min(1.0, (rad_sc - 0.78) / 0.38))
            ring_l.append(mc + a_n * ax_off + u_ax * (lrx * rad_sc * wave * math.cos(th)) + v_ax * (lry * rad_sc * wave * math.sin(th)))
        lip_rings.append(ring_l)
        lip_pals.append(pk)

    with mat_slot(body, "matte"):
        body.loft(lip_rings, lambda k, _i: lip_pals[k], closed=True, cap_start="main", cap_end="maw")

    # ---- Sculpted twin sharp white canine fangs jutting crisply down/forward from upper pink rim
    for side in (-1, 1):
        th = math.pi * 0.5 - 0.24 * math.pi * side
        r_in = (-u_ax * math.cos(th) * lrx - v_ax * math.sin(th) * lry).normalized()
        bp = mc + a_n * 0.100 + u_ax * (lrx * 0.85 * math.cos(th)) + v_ax * (lry * 0.85 * math.sin(th))
        mp = bp + r_in * 0.048 - a_n * 0.018
        tp = mp + r_in * 0.042 - a_n * 0.056 + v_ax * (-0.018)
        with mat_slot(body, "gloss"):
            catmull_tube(body, [bp, mp, tp], [(0.032, 0.028), (0.019, 0.017), (0.002, 0.002)], segs=8, samples=2, pal_fn="fang", cap_start="fang", cap_end="fang")

    # ---- Strictly L/R-symmetric subtle green spots conforming cleanly to pitcher flanks
    spot_specs = [
        (0.84, 0.21, 0.060, 0.050),
        (1.40, 0.29, 0.058, 0.048),
        (1.88, 0.19, 0.052, 0.044),
        (1.26, 0.52, 0.044, 0.038),
    ]
    for dth, zz, rx_s, rz_s in spot_specs:
        for side in (-1.0, 1.0):
            body.tag = "body" if zz < tag_split else "head"
            _flush_pitcher_spot(body, sec, math.pi * 0.5 + side * dth, zz, rx_s, rz_s, "spot", segs=10)
    for zz, rx_s, rz_s in ((0.24, 0.066, 0.054), (0.52, 0.050, 0.042)):
        body.tag = "body" if zz < tag_split else "head"
        _flush_pitcher_spot(body, sec, math.pi * 0.5, zz, rx_s, rz_s, "spot", segs=10)

    # ---- Veined emerald leaf lid cleanly hinged on a solid dark-green stem hovering over the mouth
    body.tag = "head"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.195, 0.790), 0.056, 0.056, 0.050, "vine_dk", segs=10, rings=5)
        lid_stem = [(0.0, 0.195, 0.790), (0.0, 0.255, 0.965), (0.0, 0.145, 1.150), (0.0, -0.015, 1.215)]
        catmull_tube(body, lid_stem, [(0.042, 0.042), (0.034, 0.034), (0.026, 0.026), (0.020, 0.020)], segs=8, samples=3, pal_fn="stem_grn", cap_start="vine_dk", cap_end="stem_grn")
        _serrated_veined_leaf(
            body,
            [(0.0, 0.015, 1.205), (0.0, -0.145, 1.258), (0.0, -0.330, 1.205), (0.0, -0.505, 1.055)],
            0.68,
            "leaf",
            "vein",
            "under",
            up_hint=(0, -0.36, 1),
            thick=0.022,
            droop=0.16,
            n_veins=5,
            w_peak=0.40,
            samples=4,
            vein_r=0.007,
            serrate=0.0,
            serrate_fwd=0.0,
            tip_sharp=0.045,
        )

    # ---- Two broad curved veined emerald side leaves cleanly seated into pitcher flanks
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.265 * side, -0.008, 0.345), 0.060, 0.056, 0.056, "under", segs=10, rings=5)
        body.tag = tag
        ctrl = [(0.255 * side, -0.008, 0.345), (0.495 * side, -0.032, 0.335), (0.740 * side, -0.012, 0.425), (0.915 * side, 0.048, 0.565)]
        with mat_slot(body, "matte"):
            _serrated_veined_leaf(
                body,
                ctrl,
                0.50,
                "leaf",
                "vein",
                "under",
                up_hint=(0.20 * side, -0.88, 0.44),
                thick=0.020,
                droop=0.24,
                n_veins=4,
                w_peak=0.42,
                samples=4,
                vein_r=0.007,
                serrate=0.075,
                serrate_fwd=0.14,
                tip_sharp=0.040,
            )
            catmull_tube(body, ctrl, [(0.025, 0.020), (0.018, 0.015), (0.012, 0.010), (0.005, 0.005)], segs=6, samples=2, pal_fn="vein", cap_start="vein", cap_end="vein")

    # ---- Long curling dark-green vine tail trailing gracefully from the base
    body.tag = "tail"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.215, 0.165), 0.054, 0.054, 0.050, "vine_dk", segs=9, rings=5)
        vine = [
            (0.0, 0.215, 0.165),
            (0.06, 0.445, 0.125),
            (0.14, 0.635, 0.245),
            (0.18, 0.575, 0.465),
            (0.13, 0.415, 0.595),
            (0.16, 0.505, 0.755),
        ]
        rad = [(0.042, 0.042), (0.034, 0.034), (0.027, 0.027), (0.021, 0.021), (0.016, 0.016), (0.011, 0.011)]
        catmull_tube(body, vine, rad, segs=9, samples=5, pal_fn=lambda k, tot: "vine_dk" if k < tot // 2 else "stem_grn", cap_start="vine_dk", cap_end="stem_grn")
        tip = V(vine[-1])
        _serrated_veined_leaf(
            body,
            [tip, tip + V((0.02, -0.02, 0.10)), tip + V((0.04, -0.05, 0.21))],
            0.22,
            "leaf",
            "vein",
            "under",
            up_hint=(0.45, -0.88, 0.2),
            thick=0.015,
            droop=0.14,
            n_veins=2,
            w_peak=0.40,
            samples=3,
            vein_r=0.005,
            serrate=0.07,
            serrate_fwd=0.14,
            tip_sharp=0.034,
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.06), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.0, 0.28), (0.0, 0.0, hz)),
        ("Head", "Body", (0.0, hy, hz), (0.0, hy, 0.94)),
        ("Tail", "Body", (0.0, 0.215, 0.165), (0.15, 0.48, 0.46)),
        ("Arm.L", "Body", (0.255, -0.008, 0.345), (0.85, 0.04, 0.52)),
        ("Arm.R", "Body", (-0.255, -0.008, 0.345), (-0.85, 0.04, 0.52)),
        ("Leg.L", "Root", (0.12, 0.0, 0.14), (0.12, -0.04, 0.05)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.14), (-0.12, -0.04, 0.05)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=flush_c, hover_z=0.06)


# --------------------------------------------------------------------------------------
# Tentacool & Tentacruel
# --------------------------------------------------------------------------------------
def build_tentacool_v6(spec: dict):
    flush_c = (0.0, -0.045, 0.492)
    flush_r = (0.194, 0.192, 0.156)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "bell_hi": "#78d2fc",
            "bell_mid": "#3ca2e6",
            "bell_low": "#2878be",
            "bell_dk": "#195088",
            "ruby": "#de1a3a",
            "ruby_hi": "#ff6280",
            "ruby_dk": "#800c22",
            "tent_mid": "#5c94d0",
            "tent_lt": "#82b8ec",
            "tent_dk": "#3a6ca2",
            "skirt_dk": "#182234",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_protrude=0.017,
    )

    def _ruby_crystal(center, axis, rx, ry, depth, bezel_r_scale=1.09, segs=12):
        """Gleaming faceted beveled crimson ruby crystal lens deeply seated in a dark-blue bezel."""
        c = V(center)
        ax = V(axis).normalized()
        with mat_slot(body, "matte"):
            bezel_prof = [
                (-depth * 0.58, rx * bezel_r_scale * 0.86, ry * bezel_r_scale * 0.86),
                (-depth * 0.08, rx * bezel_r_scale * 1.03, ry * bezel_r_scale * 1.03),
                (depth * 0.12, rx * bezel_r_scale * 0.94, ry * bezel_r_scale * 0.94),
                (depth * 0.22, rx * 0.76, ry * 0.76),
            ]
            lathe(body, c, ax, bezel_prof, "bell_dk", segs=segs, cap_start="bell_dk", cap_end="bell_dk")
        with mat_slot(body, "gloss"):
            gem_prof = [
                (-depth * 0.30, rx * 0.82, ry * 0.82),
                (depth * 0.06, rx * 1.00, ry * 1.00),
                (depth * 0.42, rx * 0.94, ry * 0.94),
                (depth * 0.72, rx * 0.70, ry * 0.70),
                (depth * 0.92, rx * 0.44, ry * 0.44),
                (depth * 1.00, rx * 0.22, ry * 0.22),
            ]
            gem_pals = ["ruby_dk", "ruby", "ruby", "ruby_hi", "ruby_hi"]
            lathe(body, c, ax, gem_prof, lambda k, _i: gem_pals[k], segs=segs, cap_start="ruby_dk", cap_end="ruby_hi")

    body.tag = "body"
    with mat_slot(body, "matte"):
        # 1) Sculpted dark-navy collar rim cleanly framing Joe's face under the turquoise helmet brow
        lathe(
            body,
            V((0.0, -0.045, 0.492)),
            V((0.0, 0.0, 1.0)),
            [
                (-0.132, 0.124, 0.120),
                (-0.095, 0.184, 0.178),
                (-0.042, 0.204, 0.198),
                (0.015, 0.204, 0.198),
                (0.072, 0.192, 0.186),
                (0.118, 0.168, 0.162),
            ],
            "skirt_dk",
            segs=22,
            up_hint=(0, -1, 0),
            cap_start="skirt_dk",
            cap_end="skirt_dk",
        )

        # 2) Sleek rounded-dome turquoise jellyfish bell with arched brow clearing Joe's forehead
        bell_keys = [
            (0.558, -0.008, 0.252, 0.198, 0.222),
            (0.602, -0.008, 0.304, 0.246, 0.256),
            (0.665, -0.006, 0.320, 0.264, 0.270),
            (0.745, -0.002, 0.324, 0.270, 0.274),
            (0.835, 0.002, 0.302, 0.254, 0.258),
            (0.915, 0.006, 0.248, 0.212, 0.216),
            (0.978, 0.008, 0.172, 0.148, 0.150),
            (1.022, 0.008, 0.090, 0.080, 0.082),
            (1.046, 0.008, 0.030, 0.028, 0.028),
        ]
        bell_sec = core.Sec(bell_keys, pf=1.0, pb=1.0)
        bell_zs = [k[0] for k in bell_keys]
        bell_rings = [bell_sec.ring(z, 24) for z in bell_zs]
        # Arch front-center brim slightly up at z=0.558 so Joe's face & brow clear cleanly with zero clip
        for i, p in enumerate(bell_rings[0]):
            if p.y < -0.09:
                lift = max(0.0, 1.0 - abs(p.x) / 0.23)
                bell_rings[0][i] = V((p.x, p.y - 0.014 * lift, p.z + 0.028 * lift))

        def _bell_pal(k: int, _i: int) -> str:
            if k == 0:
                return "bell_dk"
            if k == 1:
                return "bell_low"
            if k >= 5:
                return "bell_hi"
            return "bell_mid"

        body.loft(
            bell_rings,
            _bell_pal,
            closed=True,
            cap_start="skirt_dk",
            cap_end="bell_hi",
        )

        # Crisp central dorsal crest ridge running smoothly between the flanking ruby lenses
        catmull_tube(
            body,
            [
                V((0.0, -0.005, 1.038)),
                V((0.0, -0.125, 0.985)),
                V((0.0, -0.218, 0.875)),
                V((0.0, -0.216, 0.742)),
                V((0.0, -0.206, 0.620)),
            ],
            [(0.034, 0.032), (0.048, 0.046), (0.052, 0.050), (0.042, 0.040), (0.028, 0.026)],
            segs=8,
            samples=2,
            pal_fn=lambda k, _i: "bell_hi" if k <= 4 else "bell_mid",
            cap_start="bell_hi",
            cap_end="bell_dk",
        )

    # 3) 3 Gleaming faceted beveled crimson ruby crystal lenses (2 flanking sides + 1 crown center, deeply seated!)
    for side in (1, -1):
        _ruby_crystal(
            center=(0.212 * side, -0.072, 0.802),
            axis=(0.82 * side, -0.52, 0.20),
            rx=0.148,
            ry=0.174,
            depth=0.150,
            bezel_r_scale=1.08,
            segs=10,
        )
    _ruby_crystal(
        center=(0.0, -0.246, 0.752),
        axis=(0.0, -0.94, 0.34),
        rx=0.084,
        ry=0.100,
        depth=0.092,
        bezel_r_scale=1.10,
        segs=10,
    )

    # 4) 2 Graceful sweeping S-curved blue-and-crimson whip tentacles (watertight tubes, deeply seated, zero floating)
    def _suction_cuff(pt, tan_vec, r_cuff: float):
        lathe(
            body,
            pt,
            tan_vec,
            [
                (-0.018, r_cuff * 0.90, r_cuff * 0.90),
                (0.000, r_cuff * 1.14, r_cuff * 1.14),
                (0.018, r_cuff * 0.90, r_cuff * 0.90),
            ],
            lambda k, _i: "ruby_hi" if k == 0 else "ruby",
            segs=10,
            cap_start="ruby_dk",
            cap_end="ruby_dk",
        )

    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            t_pts = [
                V((0.105 * side, -0.010, 0.422)),
                V((0.195 * side, -0.055, 0.265)),
                V((0.345 * side, -0.025, 0.125)),
                V((0.520 * side, 0.045, 0.085)),
                V((0.640 * side, 0.015, 0.175)),
                V((0.665 * side, -0.055, 0.295)),
            ]
            catmull_tube(
                body,
                t_pts,
                [(0.056, 0.050), (0.047, 0.043), (0.039, 0.036), (0.031, 0.028), (0.023, 0.021), (0.014, 0.014)],
                segs=12,
                samples=5,
                pal_fn=lambda k, _i: "ruby" if k in (7, 8, 15, 16) else ("tent_lt" if k >= 18 else ("tent_dk" if k <= 3 else "tent_mid")),
                cap_start="skirt_dk",
                cap_end="tent_lt",
            )
            # Crisp flush beveled crimson suction-stripe bands along mid-tentacle curves
            for pt_ring, tan_ring, r_cuff in (
                (V((0.290 * side, -0.035, 0.165)), V((0.76 * side, 0.08, -0.64)), 0.044),
                (V((0.560 * side, 0.035, 0.108)), V((0.88 * side, -0.22, 0.42)), 0.032),
            ):
                _suction_cuff(pt_ring, tan_ring, r_cuff)

        # Tucked inner mantle buds seated cleanly inside dark-navy collar (clean 8-bone rig)
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            catmull_tube(
                body,
                [V((0.068 * side, 0.020, 0.412)), V((0.082 * side, 0.034, 0.382)), V((0.064 * side, 0.042, 0.356))],
                [(0.034, 0.030), (0.026, 0.024), (0.016, 0.014)],
                segs=7,
                samples=2,
                pal_fn="skirt_dk",
                cap_start="skirt_dk",
                cap_end="skirt_dk",
            )
        body.tag = "tail"
        catmull_tube(
            body,
            [V((0.0, 0.055, 0.412)), V((0.0, 0.080, 0.382)), V((0.0, 0.075, 0.356))],
            [(0.036, 0.032), (0.028, 0.026), (0.018, 0.016)],
            segs=7,
            samples=2,
            pal_fn="skirt_dk",
            cap_start="skirt_dk",
            cap_end="skirt_dk",
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.46)),
        ("Body", "Root", (0.0, 0.0, 0.46), (0.0, 0.0, 0.76)),
        ("Head", "Body", (0.0, 0.0, 0.76), (0.0, 0.0, 1.05)),
        ("Tail", "Body", (0.0, 0.055, 0.412), (0.0, 0.075, 0.356)),
        ("Arm.L", "Body", (0.105, -0.010, 0.422), (0.640, -0.045, 0.295)),
        ("Arm.R", "Body", (-0.105, -0.010, 0.422), (-0.640, -0.045, 0.295)),
        ("Leg.L", "Root", (0.068, 0.020, 0.412), (0.064, 0.042, 0.356)),
        ("Leg.R", "Root", (-0.068, 0.020, 0.412), (-0.064, 0.042, 0.356)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=flush_c, hover_z=0.14)


def build_tentacruel_v6(spec: dict):
    flush_c = (0.0, -0.025, 0.500)
    flush_r = (0.215, 0.210, 0.158)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "bell_hi": "#7cd4fc",
            "bell_mid": "#3ca2e4",
            "bell_low": "#287ac0",
            "bell_dk": "#184f86",
            "skirt_dk": "#18202e",
            "ruby": "#e01a3b",
            "ruby_hi": "#ff6a86",
            "ruby_dk": "#820b21",
            "tent_mid": "#8ea2ba",
            "tent_lt": "#b8cae0",
            "tent_dk": "#627692",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.70, 0.66),
        flush_tag="body",
        flush_protrude=0.017,
    )

    def _ruby_crystal(center, axis, rx, ry, depth, bezel_r_scale=1.08, segs=14):
        """Plump beveled oval crimson ruby jewel dome deeply seated in a dark-turquoise bezel."""
        c = V(center)
        ax = V(axis).normalized()
        with mat_slot(body, "matte"):
            bezel_prof = [
                (-depth * 0.62, rx * bezel_r_scale * 0.86, ry * bezel_r_scale * 0.86),
                (-depth * 0.08, rx * bezel_r_scale * 1.04, ry * bezel_r_scale * 1.04),
                (depth * 0.12, rx * bezel_r_scale * 0.96, ry * bezel_r_scale * 0.96),
                (depth * 0.22, rx * 0.78, ry * 0.78),
            ]
            lathe(body, c, ax, bezel_prof, "bell_dk", segs=segs, cap_start="bell_dk", cap_end="bell_dk")
        with mat_slot(body, "gloss"):
            gem_prof = [
                (-depth * 0.34, rx * 0.84, ry * 0.84),
                (depth * 0.04, rx * 1.00, ry * 1.00),
                (depth * 0.38, rx * 0.97, ry * 0.97),
                (depth * 0.68, rx * 0.78, ry * 0.78),
                (depth * 0.90, rx * 0.50, ry * 0.50),
                (1.04 * depth, rx * 0.20, ry * 0.20),
            ]
            gem_pals = ["ruby_dk", "ruby", "ruby", "ruby_hi", "ruby_hi"]
            lathe(body, c, ax, gem_prof, lambda k, _i: gem_pals[k], segs=segs, cap_start="ruby_dk", cap_end="ruby_hi")

    body.tag = "body"
    with mat_slot(body, "matte"):
        # 1) Matte charcoal-black lower head collar cleanly cradling Joe's face under the flared helmet brim (zero chin overlap!)
        lathe(
            body,
            V((0.0, -0.025, 0.500)),
            V((0.0, 0.0, 1.0)),
            [
                (-0.145, 0.142, 0.136),
                (-0.105, 0.188, 0.178),
                (-0.045, 0.210, 0.194),
                (0.015, 0.212, 0.196),
                (0.075, 0.204, 0.192),
                (0.130, 0.186, 0.178),
            ],
            "skirt_dk",
            segs=20,
            up_hint=(0, -1, 0),
            cap_start="skirt_dk",
            cap_end="skirt_dk",
        )

        # 2) Broad wide-helmeted domed turquoise bell (wider boss proportions, NOT a tall balloon!)
        bell_keys = [
            (0.576, -0.010, 0.312, 0.212, 0.246),
            (0.618, -0.006, 0.408, 0.264, 0.290),
            (0.675, -0.002, 0.442, 0.292, 0.312),
            (0.742, 0.004, 0.448, 0.306, 0.320),
            (0.818, 0.008, 0.422, 0.298, 0.312),
            (0.892, 0.012, 0.352, 0.260, 0.270),
            (0.955, 0.014, 0.245, 0.194, 0.200),
            (0.998, 0.015, 0.125, 0.102, 0.106),
            (1.022, 0.015, 0.044, 0.036, 0.038),
        ]
        bell_sec = core.Sec(bell_keys, pf=1.0, pb=1.0)
        bell_zs = [k[0] for k in bell_keys]
        bell_rings = [bell_sec.ring(z, 24) for z in bell_zs]
        # Arch the front-center brim slightly up at z=0.576 so Joe's forehead clears cleanly
        for i, p in enumerate(bell_rings[0]):
            if p.y < -0.10:
                lift = max(0.0, 1.0 - abs(p.x) / 0.26)
                bell_rings[0][i] = V((p.x, p.y - 0.018 * lift, p.z + 0.028 * lift))
        body.loft(
            bell_rings,
            lambda k, _i: "bell_dk" if k == 0 else ("bell_low" if k == 1 else ("bell_hi" if k >= 5 else "bell_mid")),
            closed=True,
            cap_start="skirt_dk",
            cap_end="bell_hi",
        )

        # Crisp central dorsal crest ridge sweeping down the broad helmet between the two huge side rubies
        crest_pts = [
            V((0.0, -0.02, 1.015)),
            V((0.0, -0.165, 0.945)),
            V((0.0, -0.275, 0.825)),
            V((0.0, -0.268, 0.705)),
            V((0.0, -0.238, 0.612)),
        ]
        catmull_tube(
            body,
            crest_pts,
            [(0.044, 0.040), (0.064, 0.060), (0.068, 0.064), (0.052, 0.046), (0.036, 0.032)],
            segs=8,
            samples=2,
            pal_fn=lambda k, _i: "bell_hi" if k <= 4 else "bell_mid",
            cap_start="bell_hi",
            cap_end="bell_dk",
        )

        # Dramatic flared DOUBLE-CRESCENT turquoise side-flange crest fins extending proudly on both sides
        for side in (1, -1):
            # Broad sculpted upper crescent helmet wing flange seamlessly growing out of bell brim
            upper_wing = [
                V((0.320 * side, -0.045, 0.695)),
                V((0.495 * side, -0.015, 0.688)),
                V((0.635 * side, 0.045, 0.618)),
                V((0.490 * side, 0.032, 0.585)),
                V((0.335 * side, 0.010, 0.605)),
            ]
            body.bevel_plate(upper_wing, V((0.0, 0.030, -0.036)), "bell_mid", "bell_dk", "bell_hi", bevel=0.28)
            # Crisp lower crescent flange fin sweeping outward-downward underneath the upper wing
            lower_wing = [
                V((0.305 * side, -0.025, 0.625)),
                V((0.465 * side, 0.015, 0.588)),
                V((0.585 * side, 0.068, 0.492)),
                V((0.445 * side, 0.048, 0.502)),
                V((0.285 * side, 0.020, 0.562)),
            ]
            body.bevel_plate(lower_wing, V((0.0, 0.026, -0.030)), "bell_low", "bell_dk", "bell_mid", bevel=0.28)

        # 3) Sharp twin curved turquoise chin-beak plates cleanly seated into dark collar below Joe's chin
        for side in (1, -1):
            catmull_tube(
                body,
                [
                    V((0.056 * side, -0.118, 0.405)),
                    V((0.082 * side, -0.184, 0.322)),
                    V((0.068 * side, -0.204, 0.232)),
                    V((0.024 * side, -0.188, 0.148)),
                ],
                [(0.044, 0.028), (0.042, 0.024), (0.030, 0.018), (0.008, 0.006)],
                segs=6,
                samples=3,
                pal_fn=lambda k, _i: "bell_dk" if k <= 1 else ("bell_mid" if k <= 6 else "bell_hi"),
                cap_start="skirt_dk",
                cap_end="bell_hi",
                up_hint=V((0.0, -1.0, 0.0)),
            )

    # 4) 2 HUGE beveled oval crimson ruby domes on the sides + 1 central ruby gem
    for side in (1, -1):
        _ruby_crystal(
            center=(0.285 * side, -0.136, 0.798),
            axis=(0.74 * side, -0.58, 0.34),
            rx=0.172,
            ry=0.206,
            depth=0.162,
            bezel_r_scale=1.08,
            segs=14,
        )
    _ruby_crystal(
        center=(0.0, -0.298, 0.698),
        axis=(0.0, -0.94, 0.34),
        rx=0.078,
        ry=0.092,
        depth=0.078,
        bezel_r_scale=1.12,
        segs=12,
    )

    # 5) Commanding flared cluster of 14 sinuous S-curved slate-blue tentacles with crisp crimson grip-bands
    def _suction_cuff(pt, tan_vec, r_cuff: float, band_w: float = 0.022):
        lathe(
            body,
            pt,
            tan_vec,
            [
                (-band_w, r_cuff * 0.90, r_cuff * 0.90),
                (-band_w * 0.35, r_cuff * 1.24, r_cuff * 1.24),
                (band_w * 0.35, r_cuff * 1.24, r_cuff * 1.24),
                (band_w, r_cuff * 0.90, r_cuff * 0.90),
            ],
            lambda k, _i: "ruby_hi" if k == 1 else "ruby",
            segs=10,
            cap_start="ruby_dk",
            cap_end="ruby_dk",
        )

    with mat_slot(body, "matte"):
        # Two grand sweeping S-curved outer whip-tentacles (signature Tentacruel silhouette)
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            outer_pts = [
                V((0.135 * side, -0.020, 0.410)),
                V((0.305 * side, -0.095, 0.275)),
                V((0.495 * side, -0.040, 0.150)),
                V((0.675 * side, 0.048, 0.168)),
                V((0.760 * side, 0.020, 0.285)),
                V((0.725 * side, -0.055, 0.382)),
            ]
            catmull_tube(
                body,
                outer_pts,
                [(0.060, 0.054), (0.050, 0.045), (0.042, 0.038), (0.036, 0.032), (0.030, 0.026), (0.019, 0.017)],
                segs=10,
                samples=4,
                pal_fn=lambda k, _i: "tent_lt" if k >= 14 else ("tent_dk" if k <= 2 else "tent_mid"),
                cap_start="skirt_dk",
                cap_end="tent_lt",
            )
            for pt_c, tan_c, r_c in (
                (V((0.305 * side, -0.095, 0.275)), V((0.78 * side, -0.10, -0.60)), 0.050),
                (V((0.585 * side, 0.012, 0.152)), V((0.92 * side, 0.34, 0.18)), 0.039),
                (V((0.755 * side, 0.008, 0.295)), V((-0.18 * side, -0.45, 0.88)), 0.031),
            ):
                _suction_cuff(pt_c, tan_c, r_c, band_w=0.024)

        # 12 gracefully S-curved inner, front, flank & rear tentacles forming a commanding flared cluster (14 total!)
        crown_specs = (
            # (p0, p1, p2, p3, p4, r_base, tag_base)
            (V((0.122, -0.095, 0.410)), V((0.255, -0.205, 0.275)), V((0.385, -0.275, 0.145)), V((0.445, -0.220, 0.068)), V((0.385, -0.165, 0.042)), 0.046, "leg"),
            (V((0.062, -0.105, 0.410)), V((0.140, -0.190, 0.270)), V((0.205, -0.255, 0.140)), V((0.178, -0.215, 0.068)), V((0.132, -0.175, 0.045)), 0.042, "leg"),
            (V((0.155, -0.012, 0.410)), V((0.320, -0.028, 0.265)), V((0.455, 0.030, 0.135)), V((0.495, 0.085, 0.062)), V((0.445, 0.072, 0.038)), 0.046, "leg"),
            (V((0.145, 0.062, 0.410)), V((0.285, 0.148, 0.265)), V((0.395, 0.235, 0.138)), V((0.415, 0.265, 0.065)), V((0.365, 0.220, 0.042)), 0.044, "leg"),
            (V((0.105, 0.118, 0.410)), V((0.205, 0.245, 0.265)), V((0.275, 0.345, 0.140)), V((0.260, 0.340, 0.072)), V((0.218, 0.295, 0.048)), 0.042, "leg"),
            (V((0.045, 0.132, 0.410)), V((0.088, 0.255, 0.265)), V((0.118, 0.345, 0.145)), V((0.102, 0.335, 0.078)), V((0.082, 0.285, 0.055)), 0.040, "tail"),
        )
        for p0, p1, p2, p3, p4, rb, tbase in crown_specs:
            for side in (1, -1):
                body.tag = "tail" if tbase == "tail" else ("leg_l" if side == 1 else "leg_r")
                pts_t = [V((p.x * side, p.y, p.z)) for p in (p0, p1, p2, p3, p4)]
                catmull_tube(
                    body,
                    pts_t,
                    [(rb, rb * 0.90), (rb * 0.84, rb * 0.76), (rb * 0.68, rb * 0.62), (rb * 0.54, rb * 0.48), (rb * 0.34, rb * 0.32)],
                    segs=8,
                    samples=3,
                    pal_fn=lambda k, _i: "tent_lt" if k >= 9 else ("tent_dk" if k <= 1 else "tent_mid"),
                    cap_start="skirt_dk",
                    cap_end="tent_lt",
                )
                # Crisp crimson grip-bands at mid & lower S-curve
                _suction_cuff(pts_t[1], pts_t[2] - pts_t[0], rb * 0.82, band_w=0.018)
                _suction_cuff(pts_t[3], pts_t[4] - pts_t[2], rb * 0.54, band_w=0.016)

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.48)),
        ("Body", "Root", (0.0, 0.0, 0.48), (0.0, 0.0, 0.78)),
        ("Head", "Body", (0.0, 0.0, 0.78), (0.0, 0.0, 1.00)),
        ("Tail", "Body", (0.0, 0.132, 0.410), (0.0, 0.285, 0.055)),
        ("Arm.L", "Body", (0.135, -0.020, 0.410), (0.725, -0.055, 0.382)),
        ("Arm.R", "Body", (-0.135, -0.020, 0.410), (-0.725, -0.055, 0.382)),
        ("Leg.L", "Root", (0.122, 0.0, 0.410), (0.385, 0.02, 0.042)),
        ("Leg.R", "Root", (-0.122, 0.0, 0.410), (-0.385, 0.02, 0.042)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=flush_c, hover_z=0.06)


# --------------------------------------------------------------------------------------
# Graveler -- monolithic planar-cleaved granite titan, 4 distinct arms, heavy rock brow
# --------------------------------------------------------------------------------------
def build_graveler_v6(spec: dict):
    flush_c = (0.0, -0.02, 0.50)
    flush_r = (0.335, 0.305, 0.295)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "rock_mid": "#8c8274",
            "rock_lt": "#aba090",
            "rock_hi": "#c6bba8",
            "rock_dk": "#645c52",
            "rock_deep": "#443e37",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.64, 0.56),
        flush_tag="body",
        flush_protrude=0.016,
    )

    sym_light = V((0.0, -0.58, 0.815)).normalized()

    def _add_monolith_boulder(center, radii, cleave_pairs, keep_front_flush=False, subdiv=2, side_tag=0):
        """Construct ONE bold monolithic chiseled granite boulder via L/R-symmetric planar cleavage (harmonizing with v50 Onix)."""
        c = V(center)
        rx, ry, rz = radii
        phi = (1.0 + math.sqrt(5.0)) * 0.5
        raw_v = [
            (-1, phi, 0), (1, phi, 0), (-1, -phi, 0), (1, -phi, 0),
            (0, -1, phi), (0, 1, phi), (0, -1, -phi), (0, 1, -phi),
            (phi, 0, -1), (phi, 0, 1), (-phi, 0, -1), (-phi, 0, 1),
        ]
        verts = [V(v).normalized() for v in raw_v]
        faces = [
            (0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11),
            (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
            (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9),
            (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1),
        ]
        for _ in range(subdiv):
            edge_mid = {}

            def _mid(a, b):
                key = (a, b) if a < b else (b, a)
                if key not in edge_mid:
                    edge_mid[key] = len(verts)
                    verts.append((verts[a] + verts[b]).normalized())
                return edge_mid[key]

            next_f = []
            for a, b, c_i in faces:
                mab = _mid(a, b)
                mbc = _mid(b, c_i)
                mca = _mid(c_i, a)
                next_f.extend([(a, mab, mca), (mab, b, mbc), (mca, mbc, c_i), (mab, mbc, mca)])
            faces = next_f

        # Expand bilateral cleavage plane pairs symmetrically so torso stays 100% L/R symmetric
        planes = []
        for nx, ny, nz, dc in cleave_pairs:
            pn = V((nx, ny, nz)).normalized()
            planes.append((pn, dc))
            if abs(nx) > 1e-4:
                planes.append((V((-nx, ny, nz)).normalized(), dc))

        def _cleave_pt(u):
            p = u.copy()
            for pn, dc in planes:
                d = p.dot(pn)
                if d > dc:
                    p -= pn * ((d - dc) * 0.96)
            norm_p = max(1e-5, (abs(p.x) ** 2.6 + abs(p.y) ** 2.6 + abs(p.z) ** 2.6) ** (1.0 / 2.6))
            p = p.lerp(p / norm_p, 0.34)
            if keep_front_flush and u.y < -0.32 and abs(u.x) < 0.56 and -0.46 < u.z < 0.44:
                fw = min(1.0, (-u.y - 0.32) / 0.36) * (1.0 - max(0.0, (abs(u.x) - 0.38) / 0.18))
                p = p.lerp(u * 0.96, fw * 0.95)
            return c + V((p.x * rx, p.y * ry, p.z * rz))

        world_pts = [_cleave_pt(v) for v in verts]
        b_verts = [body.vert(p) for p in world_pts]
        for a, b, c_i in faces:
            pa, pb, pc = world_pts[a], world_pts[b], world_pts[c_i]
            nrm = (pb - pa).cross(pc - pa)
            pk = "rock_mid"
            if nrm.length > 1e-6:
                nrm.normalize()
                # Symmetric granite facet shading (mirrored left/right for torso, side-aware for limbs)
                n_sym = V((nrm.x * side_tag if side_tag else abs(nrm.x), nrm.y, nrm.z))
                lit = n_sym.dot(sym_light)
                if lit > 0.48:
                    pk = "rock_hi"
                elif lit < -0.26:
                    pk = "rock_dk"
                elif lit > 0.16:
                    pk = "rock_lt"
            body.face((b_verts[a], b_verts[b], b_verts[c_i]), pk)

    body.tag = "body"
    with mat_slot(body, "matte"):
        # 1) Hefty monolithic planar-cleaved granite titan torso boulder (harmonizing with v50 Onix, zero cobbles!)
        _add_monolith_boulder(
            center=(0.0, -0.02, 0.49),
            radii=(0.388, 0.318, 0.302),
            cleave_pairs=[
                (0.76, -0.26, 0.56, 0.68),
                (0.84, 0.24, 0.44, 0.69),
                (0.72, 0.12, -0.64, 0.68),
                (0.0, 0.78, 0.60, 0.67),
                (0.0, 0.88, -0.44, 0.68),
                (0.0, 0.10, 0.96, 0.73),
                (0.0, -0.18, -0.96, 0.72),
            ],
            keep_front_flush=True,
            subdiv=2,
        )
        # Broad rear upper-shoulder / dorsal granite monolith seamlessly merged behind cranium
        _add_monolith_boulder(
            center=(0.0, 0.06, 0.58),
            radii=(0.350, 0.255, 0.255),
            cleave_pairs=[
                (0.74, 0.22, 0.62, 0.68),
                (0.86, -0.12, 0.46, 0.70),
                (0.0, 0.82, 0.55, 0.68),
                (0.0, 0.18, 0.96, 0.74),
            ],
            keep_front_flush=False,
            subdiv=2,
        )

        # 2) Heavy overhanging angular rocky brow shelf above Joe's face + monolithic granite crown & cheek plates
        glab_pts = [
            V((-0.056, -0.358, 0.626)),
            V((0.0, -0.376, 0.614)),
            V((0.056, -0.358, 0.626)),
            V((0.048, -0.292, 0.704)),
            V((-0.048, -0.292, 0.704)),
        ]
        body.bevel_plate(glab_pts, V((0.0, 0.095, 0.018)), "rock_hi", "rock_dk", "rock_lt", bevel=0.26)
        for side in (1, -1):
            # Heavy overhanging supraorbital brow shelf cleanly above Joe's forehead (pz_top ~ 0.623)
            brow_pts = [
                V((0.002 * side, -0.370, 0.616)),
                V((0.155 * side, -0.326, 0.664)),
                V((0.268 * side, -0.222, 0.676)),
                V((0.242 * side, -0.132, 0.752)),
                V((0.128 * side, -0.236, 0.746)),
                V((0.002 * side, -0.294, 0.692)),
            ]
            body.bevel_plate(brow_pts, V((0.016 * side, 0.092, 0.022)), "rock_hi", "rock_dk", "rock_lt", bevel=0.26)

            # Heavy cleaved granite temple/cheek armor slabs framing Joe's face cleanly on both sides
            cheek_pts = [
                V((0.172 * side, -0.296, 0.568)),
                V((0.325 * side, -0.215, 0.578)),
                V((0.342 * side, -0.165, 0.415)),
                V((0.188 * side, -0.268, 0.396)),
            ]
            body.bevel_plate(cheek_pts, V((-0.036 * side, 0.075, 0.0)), "rock_lt", "rock_dk", "rock_mid", bevel=0.26)

        # Broad chiseled granite crown slabs rising cleanly behind brow shelf (monolithic plates, no picket pegs!)
        crown_center = [
            V((-0.105, -0.175, 0.715)),
            V((0.105, -0.175, 0.715)),
            V((0.145, -0.020, 0.855)),
            V((0.0, 0.040, 0.885)),
            V((-0.145, -0.020, 0.855)),
        ]
        body.bevel_plate(crown_center, V((0.0, 0.115, -0.048)), "rock_hi", "rock_dk", "rock_lt", bevel=0.28)
        for side in (1, -1):
            ridge_slab = [
                V((0.118 * side, -0.155, 0.705)),
                V((0.265 * side, -0.095, 0.675)),
                V((0.295 * side, 0.055, 0.765)),
                V((0.145 * side, 0.015, 0.845)),
            ]
            body.bevel_plate(ridge_slab, V((-0.028 * side, 0.095, -0.036)), "rock_lt", "rock_dk", "rock_mid", bevel=0.28)

        # Broad dorsal & lower-back granite cleavage slabs
        crown_slab = [
            V((-0.165, 0.035, 0.825)),
            V((0.165, 0.035, 0.825)),
            V((0.205, 0.195, 0.755)),
            V((0.0, 0.245, 0.775)),
            V((-0.205, 0.195, 0.755)),
        ]
        body.bevel_plate(crown_slab, V((0.0, -0.055, -0.055)), "rock_lt", "rock_dk", "rock_hi", bevel=0.28)
        back_slab = [
            V((-0.185, 0.245, 0.645)),
            V((0.185, 0.245, 0.645)),
            V((0.235, 0.280, 0.455)),
            V((0.0, 0.220, 0.335)),
            V((-0.235, 0.280, 0.455)),
        ]
        body.bevel_plate(back_slab, V((0.0, -0.068, 0.020)), "rock_dk", "rock_deep", "rock_mid", bevel=0.28)

    def _stone_4finger_fist(wrist, palm_dir, up_dir, side, scale, pal_palm="rock_mid"):
        """Chunky chiseled 4-finger rocky fist (beveled stone palm + 3 thick stone fingers + opposing thumb)."""
        w = V(wrist)
        f_n = V(palm_dir).normalized()
        u_n = (V(up_dir) - f_n * V(up_dir).dot(f_n)).normalized()
        in_n = (u_n.cross(f_n) * side).normalized()
        palm_c = w + f_n * (0.058 * scale) + in_n * (0.024 * scale)

        # Chunky faceted octagonal granite palm block
        _add_monolith_boulder(
            center=tuple(palm_c),
            radii=(0.132 * scale, 0.124 * scale, 0.118 * scale),
            cleave_pairs=[
                (0.75, -0.45, 0.48, 0.66),
                (0.0, -0.78, 0.62, 0.68),
                (0.0, 0.20, 0.96, 0.72),
            ],
            subdiv=1,
            side_tag=side,
        )
        # 3 thick chiseled curled stone fingers (6-sided faceted prisms, NOT thin spikes!)
        for i_f, (spread, len_mul, f_pal) in enumerate(((-0.056, 0.96, "rock_hi"), (0.0, 1.06, "rock_lt"), (0.056, 0.92, "rock_mid"))):
            k0 = palm_c + f_n * (0.088 * scale) + u_n * (spread * scale + 0.012 * scale) + in_n * (0.048 * scale)
            k1 = k0 + f_n * (0.046 * scale * len_mul) + in_n * (0.054 * scale * len_mul) - u_n * (0.016 * scale)
            k2 = k1 - f_n * (0.026 * scale) + in_n * (0.024 * scale) - u_n * (0.042 * scale * len_mul)
            catmull_tube(
                body,
                [k0, k1, k2],
                [(0.042 * scale, 0.038 * scale), (0.040 * scale, 0.036 * scale), (0.030 * scale, 0.028 * scale)],
                segs=6,
                samples=1,
                pal_fn=f_pal,
                cap_start=f_pal,
                cap_end="rock_dk",
                up_hint=u_n,
            )
        # Opposing chunky stone thumb = 4th digit
        th0 = palm_c + u_n * (0.086 * scale) + in_n * (0.022 * scale)
        th1 = th0 + f_n * (0.054 * scale) + in_n * (0.058 * scale) - u_n * (0.014 * scale)
        th2 = th1 + f_n * (0.026 * scale) + in_n * (0.024 * scale) - u_n * (0.046 * scale)
        catmull_tube(
            body,
            [th0, th1, th2],
            [(0.044 * scale, 0.040 * scale), (0.042 * scale, 0.038 * scale), (0.030 * scale, 0.028 * scale)],
            segs=6,
            samples=1,
            pal_fn="rock_hi",
            cap_start="rock_mid",
            cap_end="rock_hi",
            up_hint=u_n,
        )

    # 3) 4 clearly distinct, muscular articulated granite arms:
    #    - 2 HUGE raised upper boulder arms (Arm.L / Arm.R)
    #    - 2 clearly separated lower torso arms seated deeply into sculpted chest sockets (zero chest clipping!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh_soc = V((0.305 * side, -0.010, 0.545))
        with mat_slot(body, "matte"):
            _add_monolith_boulder(
                center=tuple(sh_soc),
                radii=(0.156, 0.145, 0.142),
                cleave_pairs=[(0.72, -0.30, 0.62, 0.68), (0.0, 0.25, 0.94, 0.72)],
                subdiv=1,
                side_tag=side,
            )

        body.tag = tag
        sh = V((0.345 * side, -0.010, 0.548))
        bic = V((0.515 * side, -0.005, 0.575))
        el = V((0.665 * side, -0.045, 0.505))
        f_mid = V((0.675 * side, -0.175, 0.562))
        wr = V((0.605 * side, -0.288, 0.608))
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh, bic, el, f_mid, wr],
                [(0.132, 0.124), (0.154, 0.142), (0.126, 0.118), (0.156, 0.142), (0.120, 0.112)],
                segs=7,
                samples=2,
                pal_fn=lambda k, i: "rock_hi" if (k in (1, 2, 5, 6) and i in (0, 1, 6)) else ("rock_dk" if i in (3, 4) else "rock_mid"),
                cap_start="rock_mid",
                cap_end="rock_lt",
            )
            # Chiseled planar bicep slab, elbow boulder & forearm granite plate
            bicep_plate = [
                V((0.415 * side, -0.088, 0.622)),
                V((0.575 * side, -0.068, 0.638)),
                V((0.585 * side, 0.068, 0.618)),
                V((0.425 * side, 0.058, 0.608)),
            ]
            body.bevel_plate(bicep_plate, V((0.0, 0.0, -0.054)), "rock_hi", "rock_mid", "rock_lt", bevel=0.26)
            _add_monolith_boulder(
                center=(0.685 * side, -0.010, 0.480),
                radii=(0.124, 0.118, 0.114),
                cleave_pairs=[(0.75, 0.45, -0.45, 0.66)],
                subdiv=1,
                side_tag=side,
            )
            fore_plate = [
                V((0.640 * side, -0.095, 0.595)),
                V((0.725 * side, -0.155, 0.625)),
                V((0.715 * side, -0.245, 0.562)),
                V((0.630 * side, -0.180, 0.505)),
            ]
            body.bevel_plate(fore_plate, V((-0.084 * side, 0.022, 0.0)), "rock_lt", "rock_mid", "rock_hi", bevel=0.26)
            _stone_4finger_fist(wr, wr - f_mid, V((0.0, 0.0, 1.0)), side, scale=1.06)

        # Lower torso arms: clearly separated below the chest, rooted deeply inside sculpted chest sockets (zero clipping!)
        body.tag = "body"
        sh2_soc = V((0.268 * side, -0.120, 0.335))
        sh2 = V((0.288 * side, -0.145, 0.328))
        el2 = V((0.378 * side, -0.238, 0.262))
        wr2 = V((0.182 * side, -0.352, 0.252))
        with mat_slot(body, "matte"):
            # Sculpted stone chest socket rim cleanly framing lower arm root
            body.rounded_belt_or_collar((0.262 * side, -0.118, 0.338), 0.112, 0.112, 0.048, "rock_dk", "rock_deep", segs=8)
            body.sphere(sh2_soc, 0.104, 0.098, 0.094, "rock_dk", segs=8, rings=4)
            catmull_tube(
                body,
                [sh2_soc, sh2, el2, wr2],
                [(0.088, 0.082), (0.092, 0.086), (0.094, 0.088), (0.078, 0.072)],
                segs=7,
                samples=2,
                pal_fn=lambda k, _i: "rock_dk" if k <= 1 else "rock_mid",
                cap_start="rock_dk",
                cap_end="rock_lt",
            )
            _add_monolith_boulder(
                center=tuple(el2 + V((0.024 * side, -0.012, -0.012))),
                radii=(0.076, 0.072, 0.068),
                cleave_pairs=[(0.75, -0.45, -0.45, 0.68)],
                subdiv=1,
                side_tag=side,
            )
            _stone_4finger_fist(wr2, wr2 - el2, V((0.0, 0.0, 1.0)), side, scale=0.66)

    # 4) Thick angular faceted rock legs & grounded 3-toed boulder feet at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.202 * side, -0.010, 0.242), 0.142, 0.136, 0.120, "rock_dk", segs=8, rings=5)
        body.tag = tag
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [V((0.202 * side, -0.010, 0.242)), V((0.206 * side, -0.022, 0.142)), V((0.206 * side, -0.022, 0.052))],
                [(0.132, 0.126), (0.120, 0.114), (0.106, 0.104)],
                segs=7,
                samples=1,
                pal_fn=lambda k, i: "rock_lt" if i in (0, 1, 6) else "rock_dk",
                cap_start="rock_dk",
                cap_end="rock_mid",
            )
            # Angular faceted granite knee slab
            knee_plate = [
                V((0.152 * side, -0.132, 0.198)),
                V((0.260 * side, -0.128, 0.198)),
                V((0.252 * side, -0.138, 0.112)),
                V((0.160 * side, -0.138, 0.112)),
            ]
            body.bevel_plate(knee_plate, V((0.0, 0.052, 0.0)), "rock_lt", "rock_dk", "rock_mid", bevel=0.26)
            # Broad grounded granite foot + 3 thick angular faceted stone toes
            foot_c = V((0.206 * side, -0.058, 0.036))
            r0 = core.ellipse_ring(foot_c.x, foot_c.y, 0.002, 0.134, 0.160, 8)
            r1 = core.ellipse_ring(foot_c.x, foot_c.y - 0.008, 0.044, 0.142, 0.166, 8)
            r2 = core.ellipse_ring(foot_c.x, foot_c.y + 0.010, 0.082, 0.104, 0.116, 8)
            body.loft([r0, r1, r2], "rock_mid", closed=True, cap_start="rock_deep", cap_end="rock_lt")
            for frac in (-0.42, 0.0, 0.42):
                tx = foot_c.x + frac * 0.128
                ty = foot_c.y - 0.138 + abs(frac) * 0.022
                catmull_tube(
                    body,
                    [V((tx, ty + 0.015, 0.036)), V((tx + frac * 0.008, ty - 0.032, 0.028)), V((tx + frac * 0.014, ty - 0.066, 0.016))],
                    [(0.042, 0.036), (0.038, 0.032), (0.022, 0.020)],
                    segs=6,
                    samples=1,
                    pal_fn=lambda k, _i: "rock_lt" if k == 0 else "rock_hi",
                    cap_start="rock_dk",
                    cap_end="rock_hi",
                )

    bones = [
        ("Root", None, (0.0, -0.01, 0.20), (0.0, -0.01, 0.34)),
        ("Body", "Root", (0.0, -0.01, 0.34), (0.0, -0.02, 0.72)),
        ("Head", "Body", (0.0, -0.02, 0.72), (0.0, -0.04, 0.82)),
        ("Tail", "Body", (0.0, 0.24, 0.34), (0.0, 0.33, 0.32)),
        ("Arm.L", "Body", (0.345, -0.010, 0.548), (0.605, -0.288, 0.608)),
        ("Arm.R", "Body", (-0.345, -0.010, 0.548), (-0.605, -0.288, 0.608)),
        ("Leg.L", "Root", (0.202, -0.010, 0.242), (0.206, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.202, -0.010, 0.242), (-0.206, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


# --------------------------------------------------------------------------------------
# Slowpoke & Slowbro
# --------------------------------------------------------------------------------------
def _sculpt_slow_hippo_muzzle_and_ears(
    body: core.Part,
    head_c: tuple[float, float, float],
    head_r: tuple[float, float, float],
    face_scale: tuple[float, float],
    pal_main: str = "main",
    pal_muzzle: str = "muzzle",
    pal_muzzle_sh: str = "muzzle_sh",
    pal_ear_in: str = "ear_in",
    muzzle_w: float = 1.0,
    ear_scale: float = 1.0,
):
    """Sculpt unified broad plump hippo snout/cream muzzle (strictly below Joe's chin) and forward-curled spiral ears deeply seated in the skull."""
    hx, hy, hz = head_c
    hrx, hry, hrz = head_r
    max_v = min(math.radians(54.0), math.radians(44.0) * face_scale[1])
    z_face_bot = hz - hrz * math.sin(max_v)
    # Keep top of cream snout strictly below Joe's chin with clean clearance (zero face clipping)
    mz = z_face_bot - 0.072
    mw = muzzle_w

    body.tag = "head"
    # Unified smooth broad pink lower-head / jaw mass
    body.sphere((hx, hy - hry * 0.04, hz - hrz * 0.44), hrx * 0.96, hry * 0.90, hrz * 0.58, pal_main, segs=20, rings=9)

    # Smooth plump rounded pale-cream hippo muzzle nested naturally below Joe's chin
    def _muzzle_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        return pal_muzzle_sh if nrm.z < -0.34 else pal_muzzle

    catmull_tube(
        body,
        [
            V((hx - 0.150 * mw, hy - hry * 0.20, mz + 0.010)),
            V((hx - 0.088 * mw, hy - hry * 0.72, mz + 0.002)),
            V((hx, hy - hry * 0.87, mz - 0.002)),
            V((hx + 0.088 * mw, hy - hry * 0.72, mz + 0.002)),
            V((hx + 0.150 * mw, hy - hry * 0.20, mz + 0.010)),
        ],
        [
            (0.056 * mw, 0.050),
            (0.068 * mw, 0.058),
            (0.074 * mw, 0.062),
            (0.068 * mw, 0.058),
            (0.056 * mw, 0.050),
        ],
        segs=16,
        samples=3,
        pal_pos_fn=_muzzle_pal,
        cap_start=pal_muzzle,
        cap_end=pal_muzzle,
        up_hint=V((0, 0, 1)),
    )
    # Solid plump cream lower jaw blending smoothly down into neck/throat
    body.sphere((hx, hy - hry * 0.36, mz - 0.014), 0.178 * mw, hry * 0.62, 0.060, pal_muzzle, segs=16, rings=7)

    # Cute forward-facing curled spiral pink ears deeply seated in the upper skull (base strictly inside cranium)
    es = ear_scale
    for side in (1, -1):
        ear_root = V((hx + side * hrx * 0.58, hy + hry * 0.08, hz + hrz * 0.60))
        ear_tip = V((hx + side * hrx * 0.84, hy - hry * 0.06, hz + hrz * 0.96))
        ear_ax = (ear_tip - ear_root).normalized()
        ear_c = ear_root + ear_ax * (0.048 * es)
        # Solid deeply-seated ear back dome
        lathe(
            body,
            ear_c,
            ear_ax,
            [
                (-0.048 * es, 0.062 * es, 0.048 * es),
                (-0.010 * es, 0.078 * es, 0.060 * es),
                (0.024 * es, 0.068 * es, 0.052 * es),
                (0.046 * es, 0.036 * es, 0.028 * es),
            ],
            pal_main,
            segs=14,
            cap_start=pal_main,
            cap_end=pal_main,
        )
        # Forward-facing frame for the curled spiral ear rim & clearly visible rose-pink inner ear whorl
        ear_front = V((0.36 * side, -0.90, 0.24)).normalized()
        u_e, v_e = core.ortho_frame(ear_front, V((0.0, 0.0, 1.0)))
        # Rose-pink inner ear cushion proudly facing forward inside the outer ear rim
        body.sphere(
            ear_c + ear_front * (0.036 * es),
            0.042 * es,
            0.026 * es,
            0.042 * es,
            pal_ear_in,
            segs=10,
            rings=5,
        )
        # Curled outer rim wrapping around the rose-pink dish and spiraling gently inward at the top-inner curl
        curl_pts = []
        curl_rads = []
        for idx in range(9):
            t = idx / 8.0
            ang = (-0.25 + t * 1.48 * math.pi) * side
            rad_arc = (0.062 - 0.028 * (t ** 1.15)) * es
            fwd_off = (0.026 + 0.020 * (t if t < 0.7 else 0.7)) * es
            pt = ear_c + ear_front * fwd_off + u_e * (rad_arc * math.cos(ang)) + v_e * (rad_arc * math.sin(ang))
            if idx == 0:
                pt = ear_root + ear_ax * (0.018 * es)
            curl_pts.append(pt)
            curl_rads.append((0.016 * (1.0 - 0.35 * t) * es, 0.015 * (1.0 - 0.35 * t) * es))
        catmull_tube(
            body,
            curl_pts,
            curl_rads,
            segs=8,
            samples=2,
            pal_fn=pal_main,
            cap_start=pal_main,
            cap_end=pal_main,
            up_hint=ear_front,
        )


def build_slowpoke_v6(spec: dict):
    head_c = (0.0, -0.315, 0.484)
    head_r = (0.248, 0.214, 0.194)
    face_scale = (0.68, 0.62)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "belly": "#f6e8cb",
            "belly_sh": "#e4d0a9",
            "muzzle": "#f6e8cb",
            "muzzle_sh": "#e8d6b2",
            "ear_in": "#d1738d",
            "claw": "#f7f3e8",
            "tail_tip": "#f8f1df",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=face_scale,
        sculpt_segs=20,
        sculpt_rings=12,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Cozy, plump, rounded pastel-pink hippo-salamander torso with flush strictly L/R-symmetric pale-cream belly
        def _slowpoke_belly(_k, _i, center: Vector, pos: Vector) -> str:
            nrm = (pos - center).normalized()
            if -0.20 < center.y < 0.38:
                if abs(nrm.x) < 0.72 and nrm.z < -0.26:
                    return "belly"
                if abs(nrm.x) < 0.80 and nrm.z < -0.15:
                    return "belly_sh"
            return "main"

        catmull_tube(
            body,
            [
                V((0.0, -0.255, 0.385)),
                V((0.0, -0.115, 0.338)),
                V((0.0, 0.075, 0.320)),
                V((0.0, 0.275, 0.305)),
                V((0.0, 0.435, 0.275)),
            ],
            [(0.232, 0.178), (0.325, 0.226), (0.376, 0.246), (0.352, 0.234), (0.242, 0.186)],
            segs=22,
            samples=4,
            pal_pos_fn=_slowpoke_belly,
            cap_start="main",
            cap_end="main",
            up_hint=V((0, 0, 1)),
        )
        # Smooth thick neck bridge seating torso seamlessly into the broad rounded hippo head
        body.sphere((0.0, -0.252, 0.412), 0.224, 0.194, 0.156, "main", segs=16, rings=7)

        _sculpt_slow_hippo_muzzle_and_ears(
            body,
            head_c,
            head_r,
            face_scale,
            muzzle_w=1.02,
            ear_scale=1.08,
        )

    # Sturdy, stubby, columnar single-clawed hippo legs grounded cleanly on Z=0
    for is_f, side, tag, lx_sock, lx_out, ly, lz in (
        (True, 1, "arm_l", 0.195, 0.238, -0.150, 0.250),
        (True, -1, "arm_r", 0.195, 0.238, -0.150, 0.250),
        (False, 1, "leg_l", 0.205, 0.258, 0.285, 0.250),
        (False, -1, "leg_r", 0.205, 0.258, 0.285, 0.250),
    ):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((lx_sock * side, ly, lz), 0.128, 0.128, 0.114, "main", segs=12, rings=6)
        body.tag = tag
        sx_start = (lx_sock + (lx_out - lx_sock) * 0.35) * side
        sx_mid = lx_out * side
        sx_bot = (lx_out - 0.004) * side
        with mat_slot(body, "matte"):
            if is_f:
                catmull_tube(
                    body,
                    [
                        V((sx_start, ly, lz)),
                        V((sx_mid, ly + 0.008, lz * 0.54)),
                        V((sx_bot, ly - 0.016, 0.070)),
                    ],
                    [(0.114, 0.116), (0.100, 0.104), (0.086, 0.080)],
                    segs=12,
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
                        V((sx_mid, ly - 0.018, lz * 0.58)),
                        V((sx_mid * 0.99, ly + 0.010, lz * 0.28)),
                        V((sx_bot, ly - 0.016, 0.070)),
                    ],
                    [(0.120, 0.124), (0.106, 0.110), (0.094, 0.092), (0.086, 0.080)],
                    segs=12,
                    samples=2,
                    pal_fn="main",
                    cap_start="main",
                    cap_end="main",
                )
            # Plump rounded foot pad + 1 large iconic creamy-white rounded claw grounded cleanly
            arched_paw(
                body,
                sx_bot,
                ly - 0.036,
                0.024,
                0.156,
                0.178,
                0.052,
                "main",
                pal_claw="claw",
                claw_count=1,
                claw_len=0.058,
                claw_r=0.025,
            )

    # Long thick gracefully curving pink tail sweeping visibly outward with a bold creamy-white dipped tip
    body.tag = "tail"
    p_tail_seam = V((0.0, 0.435, 0.275))
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [
                V((0.0, 0.390, 0.278)),
                V((0.055, 0.530, 0.258)),
                V((0.275, 0.655, 0.278)),
                V((0.480, 0.605, 0.378)),
                V((0.495, 0.478, 0.540)),
                V((0.405, 0.395, 0.680)),
            ],
            [
                (0.160, 0.150),
                (0.142, 0.134),
                (0.122, 0.114),
                (0.100, 0.096),
                (0.080, 0.076),
                (0.048, 0.048),
            ],
            segs=16,
            samples=4,
            pal_fn=lambda k, _i: "tail_tip" if k >= 12 else "main",
            cap_start="main",
            cap_end="tail_tip",
        )
    from blender.gen1_custom_late import _radial_seam_weight_fns

    w_body_sp, w_tail_sp = _radial_seam_weight_fns(p_tail_seam, half_w=0.28, b_a="Body", b_b="Tail")

    bones = [
        ("Root", None, (0.0, 0.06, 0.19), (0.0, 0.04, 0.30)),
        ("Body", "Root", (0.0, 0.04, 0.30), (0.0, -0.20, 0.37)),
        ("Head", "Body", (0.0, -0.20, 0.37), (0.0, -0.315, 0.58)),
        ("Tail", "Body", (0.0, 0.435, 0.275), (0.42, 0.48, 0.62)),
        ("Arm.L", "Body", (0.205, -0.150, 0.24), (0.238, -0.160, 0.02)),
        ("Arm.R", "Body", (-0.205, -0.150, 0.24), (-0.238, -0.160, 0.02)),
        ("Leg.L", "Root", (0.225, 0.285, 0.24), (0.258, 0.275, 0.02)),
        ("Leg.R", "Root", (-0.225, 0.285, 0.24), (-0.258, 0.275, 0.02)),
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
    head_c = (0.0, -0.075, 0.896)
    head_r = (0.238, 0.208, 0.190)
    face_scale = (0.68, 0.62)
    sh_head_c = (0.515, 0.335, 0.395)
    sh_head_r = (0.124, 0.112, 0.102)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "muzzle": "#f6e8cb",
            "muzzle_sh": "#e8d6b2",
            "belly": "#f6e8cb",
            "belly_sh": "#e8d6b2",
            "ear_in": "#d1738d",
            "shell_lt": "#c2d0dc",
            "shell_mid": "#90a4b8",
            "shell_dk": "#5c6f82",
            "shell_spot": "#3e4c5c",
            "shell_maw": "#211622",
            "tooth": "#f7f3e8",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=face_scale,
        sculpt_segs=20,
        sculpt_rings=12,
        extra_sculpted_heads=[("tail", sh_head_c, sh_head_r, "shell_dk", "shell_maw", (0.76, 0.72))],
    )
    body.tag = "body"
    # Plump pear-shaped upright pastel-pink hermit-kaiju torso with crisp strictly L/R-symmetric horizontally-ribbed cream belly
    sec = core.Sec(
        [
            (0.150, 0.036, 0.286, 0.258, 0.268),
            (0.215, 0.025, 0.368, 0.332, 0.340),
            (0.285, 0.016, 0.410, 0.366, 0.372),
            (0.355, 0.008, 0.418, 0.372, 0.378),
            (0.430, 0.002, 0.400, 0.352, 0.360),
            (0.505, -0.004, 0.368, 0.320, 0.330),
            (0.580, -0.010, 0.326, 0.278, 0.290),
            (0.650, -0.022, 0.276, 0.236, 0.248),
            (0.715, -0.040, 0.228, 0.196, 0.208),
            (0.775, -0.060, 0.196, 0.172, 0.182),
        ],
        pf=0.92,
        pb=1.06,
    )
    # Clean pink chest band above z=0.590 separating horizontally-ribbed cream belly from hippo muzzle
    zs = [
        0.150,
        0.195, 0.248,
        0.274, 0.300,
        0.354, 0.380,
        0.406, 0.460,
        0.486, 0.512,
        0.566, 0.606,
        0.685, 0.775,
    ]
    n = 24

    def _belly_half_w(k: int) -> int:
        if k in (2, 3, 4, 5, 6, 7, 8):
            return 6
        if k in (1, 9, 10):
            return 5
        if k in (0, 11):
            return 4
        return 0

    # Strictly L/R-symmetric 3D horizontal belly ribs & crisp narrow recessed grooves
    rings = []
    for k, z in enumerate(zs):
        r = sec.ring(z, n)
        hw = _belly_half_w(k)
        if hw > 0:
            if k in (3, 6, 9):
                dy = 0.016  # Narrow recessed horizontal groove crease
            elif k in (1, 2, 4, 5, 7, 8, 10, 11):
                dy = -0.014  # Plump outward belly rib swell
            else:
                dy = 0.0
            if dy != 0.0:
                for i in range(n):
                    dist = min(i, n - i)
                    if dist <= hw:
                        falloff = max(0.0, 1.0 - (dist / (hw + 0.6)) ** 2)
                        r[i] = r[i] + V((0.0, dy * falloff, 0.0))
        rings.append(r)

    belly_quad_sets = {w: core.ring_front_set(n, w) for w in (4, 5, 6)}

    def slowbro_belly_pal(k: int, i: int) -> str:
        hw = _belly_half_w(k)
        if hw == 0 or i not in belly_quad_sets[hw]:
            return "main"
        return "belly_sh" if k in (0, 3, 6, 9) else "belly"

    with mat_slot(body, "matte"):
        body.loft(
            rings,
            slowbro_belly_pal,
            closed=True,
            cap_start="main",
            cap_end="main",
        )
        # Smooth rounded pink neck bridge leaving clean pink chest collar above cream belly
        body.sphere((0.0, -0.064, 0.795), 0.204, 0.184, 0.092, "main", segs=16, rings=7)

        _sculpt_slow_hippo_muzzle_and_ears(
            body,
            head_c,
            head_r,
            face_scale,
            muzzle_w=0.96,
            ear_scale=1.02,
        )

    # Sturdy 3-clawed waving kaiju arms (relaxed cheerful wave, completely clear of Shellder)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.264 * side, -0.015, 0.618), 0.122, 0.112, 0.110, "main", segs=12, rings=6)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.sphere((0.305 * side, -0.025, 0.618), 0.106, 0.098, 0.096, "main", segs=10, rings=6)
            catmull_tube(
                body,
                [
                    V((0.292 * side, -0.022, 0.618)),
                    V((0.394 * side, -0.098, 0.610)),
                    V((0.434 * side, -0.222, 0.652)),
                ],
                [(0.102, 0.096), (0.090, 0.086), (0.074, 0.070)],
                segs=12,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sculpted_claw_hand(
                V((0.436 * side, -0.234, 0.656)),
                V((0.06 * side, -0.88, 0.46)).normalized(),
                V((0.18 * side, 0.44, 0.88)).normalized(),
                V((side, 0.0, 0.0)),
                0.068,
                "main",
                pal_claw="tooth",
                fingers=3,
            )

    # Sturdy chunky stomping clawed feet planted solidly on ground
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        fx = 0.242 * side
        with mat_slot(body, "matte"):
            body.sphere((0.215 * side, 0.015, 0.245), 0.156, 0.160, 0.146, "main", segs=10, rings=6)
            body.limb(
                [
                    ((0.222 * side, 0.015, 0.245), 0.148, 0.154),
                    ((0.240 * side, -0.032, 0.132), 0.128, 0.136),
                    ((fx, 0.008, 0.052), 0.108, 0.118),
                ],
                "main",
                segs=10,
                cap_start="main",
                cap_end="main",
            )
            arched_paw(
                body,
                fx,
                -0.052,
                0.0,
                0.184,
                0.252,
                0.072,
                "main",
                pal_claw="tooth",
                claw_count=2,
                claw_len=0.054,
                claw_r=0.021,
            )

    # Thick tapered pink tail clamped firmly by bold spiral-ridged Shellder conch with dark spots & jagged teeth
    body.tag = "tail"
    p_tail_seam_sb = V((0.0, 0.255, 0.268))
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [
                V((0.00, 0.220, 0.268)),
                V((0.18, 0.340, 0.250)),
                V((0.35, 0.395, 0.275)),
                V((0.505, 0.415, 0.305)),
            ],
            [(0.126, 0.118), (0.112, 0.106), (0.098, 0.092), (0.084, 0.078)],
            segs=14,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Deep dark Shellder mouth cavity recessed cleanly BEHIND the tiny second Joe face (zero chin clipping)
        body.sphere((0.515, 0.455, 0.340), 0.162, 0.132, 0.125, "shell_maw", segs=14, rings=7)

        # Wide sculpted lower shell valve bowl cradling the pink tail below second Joe face chin (z <= 0.315)
        lathe(
            body,
            V((0.515, 0.388, 0.212)),
            V((0.0, -0.34, -0.94)),
            [
                (-0.074, 0.218, 0.196),
                (-0.012, 0.246, 0.218),
                (0.044, 0.222, 0.200),
                (0.092, 0.172, 0.152),
                (0.124, 0.098, 0.088),
            ],
            lambda k, _i: "shell_lt" if k <= 1 else "shell_mid",
            segs=18,
            up_hint=(0, -1, 0),
            cap_start="shell_maw",
            cap_end="shell_mid",
        )
        # Solid rear shell hinge backing the maw & framing Shellder's face cleanly
        body.sphere((0.522, 0.486, 0.365), 0.236, 0.192, 0.188, "shell_mid", segs=16, rings=7)

        # Sculpted upper jaw brow ridge strictly ABOVE the tiny second Joe face (z >= 0.495 -> zero face clipping)
        catmull_tube(
            body,
            [
                V((0.326, 0.362, 0.478)),
                V((0.414, 0.264, 0.526)),
                V((0.515, 0.232, 0.544)),
                V((0.616, 0.264, 0.526)),
                V((0.704, 0.362, 0.478)),
            ],
            [(0.042, 0.036), (0.050, 0.040), (0.054, 0.042), (0.050, 0.040), (0.042, 0.036)],
            segs=10,
            samples=2,
            pal_fn="shell_lt",
            cap_start="shell_mid",
            cap_end="shell_mid",
            up_hint=V((0, 0, 1)),
        )

    # Prominent jagged white teeth ringing upper & lower Shellder jaws (strictly clear of second Joe face)
    with mat_slot(body, "gloss"):
        for base, tip, r_b in (
            ((0.336, 0.344, 0.464), (0.344, 0.352, 0.346), 0.040),
            ((0.394, 0.278, 0.512), (0.400, 0.288, 0.436), 0.036),
            ((0.466, 0.246, 0.536), (0.468, 0.256, 0.486), 0.030),
            ((0.564, 0.246, 0.536), (0.562, 0.256, 0.486), 0.030),
            ((0.636, 0.278, 0.512), (0.630, 0.288, 0.436), 0.036),
            ((0.694, 0.344, 0.464), (0.686, 0.352, 0.346), 0.040),
        ):
            body.cone(base, tip, r_b, "tooth", segs=6, r_tip=0.005)
        for base, tip, r_b in (
            ((0.358, 0.326, 0.190), (0.366, 0.334, 0.300), 0.038),
            ((0.430, 0.272, 0.174), (0.434, 0.282, 0.280), 0.034),
            ((0.515, 0.254, 0.166), (0.515, 0.264, 0.274), 0.036),
            ((0.600, 0.272, 0.174), (0.596, 0.282, 0.280), 0.034),
            ((0.672, 0.326, 0.190), (0.664, 0.334, 0.300), 0.038),
        ):
            body.cone(base, tip, r_b, "tooth", segs=6, r_tip=0.005)

    with mat_slot(body, "matte"):
        # Chunky, wide spiral-ridged conical Shellder shell with clean stepped helical whorls & crisp flush dark shell spots
        shell_ctrl = [
            V((0.516, 0.432, 0.460)),
            V((0.534, 0.502, 0.530)),
            V((0.548, 0.568, 0.602)),
            V((0.560, 0.628, 0.676)),
            V((0.570, 0.684, 0.750)),
            V((0.578, 0.734, 0.824)),
            V((0.584, 0.778, 0.898)),
            V((0.588, 0.816, 0.972)),
        ]
        shell_rads = [0.296, 0.304, 0.272, 0.236, 0.198, 0.154, 0.106, 0.048]
        sm_pts = core.catmull(shell_ctrl, samples=3)
        sm_rads = [
            float(np.interp(k / max(1, len(sm_pts) - 1), np.linspace(0, 1, len(shell_rads)), shell_rads))
            for k in range(len(sm_pts))
        ]
        n_sh = 22
        sh_rings = []
        sh_waves = []
        sh_centers = []
        m_sh = len(sm_pts)
        for k, (p, rad) in enumerate(zip(sm_pts, sm_rads)):
            t = k / max(1, m_sh - 1)
            tan = sm_pts[min(k + 1, m_sh - 1)] - sm_pts[max(k - 1, 0)]
            u, v = core.ortho_frame(tan, V((0, 0, 1)))
            spiral_phase = t * 5.0 * math.pi
            p_coil = p + u * (rad * 0.07 * math.cos(spiral_phase)) + v * (rad * 0.05 * math.sin(spiral_phase))
            sh_centers.append(p_coil)
            ring = []
            waves = []
            for i in range(n_sh):
                ang = 2.0 * math.pi * i / n_sh
                rel = ((ang - spiral_phase) % (2.0 * math.pi)) / (2.0 * math.pi)
                whorl = (rel * 0.24 - 0.08) if rel < 0.78 else (0.10 - (rel - 0.78) * 0.84)
                r_mod = rad * (1.0 + whorl)
                ring.append(p_coil + u * (r_mod * math.cos(ang)) + v * (r_mod * 0.94 * math.sin(ang)))
                waves.append(rel)
            sh_rings.append(ring)
            sh_waves.append(waves)

        def _spiral_shell_pal(k: int, i: int) -> str:
            rel = sh_waves[k][i]
            if rel > 0.78:
                return "shell_dk"
            if 0.58 <= rel <= 0.78 or k >= m_sh - 5:
                return "shell_lt"
            return "shell_mid"

        body.loft(sh_rings, _spiral_shell_pal, closed=True, cap_start="shell_mid", cap_end="shell_lt")

        # Flush faceted dark shell spots embedded into the stone-grey shell whorls (zero bumps, zero floating parts)
        for k_idx, i_idx, r_sp in (
            (4, 15, 0.058),
            (7, 12, 0.052),
            (8, 1, 0.054),
            (11, 17, 0.048),
            (13, 6, 0.044),
            (16, 14, 0.040),
            (5, 7, 0.050),
        ):
            surf = sh_rings[k_idx][i_idx]
            out_d = (surf - sh_centers[k_idx]).normalized()
            spot_c = surf - out_d * (r_sp * 0.65)
            body.sphere(spot_c, r_sp, r_sp, r_sp * 0.85, "shell_spot", segs=8, rings=4)

        # Twin crown spikes + whorled conical horns computed directly from exact spiral surface points (100% deeply rooted)
        body.cone((0.582, 0.806, 0.948), (0.526, 0.822, 1.062), 0.058, "shell_lt", segs=6, r_tip=0.015)
        body.cone((0.604, 0.822, 0.944), (0.664, 0.848, 1.036), 0.050, "shell_lt", segs=6, r_tip=0.014)
        for k_h, i_h, h_len, r_base, r_tip in (
            (4, 2, 0.135, 0.072, 0.016),
            (5, 9, 0.140, 0.072, 0.016),
            (6, 17, 0.130, 0.068, 0.015),
            (9, 10, 0.135, 0.068, 0.015),
            (10, 19, 0.125, 0.062, 0.014),
            (11, 3, 0.125, 0.060, 0.014),
            (14, 15, 0.115, 0.054, 0.013),
            (15, 5, 0.115, 0.052, 0.013),
            (17, 11, 0.105, 0.048, 0.012),
        ):
            surf = sh_rings[k_h][i_h]
            out_d = (surf - sh_centers[k_h]).normalized()
            h_base = surf - out_d * 0.042
            h_tip = surf + (out_d * 0.88 + V((0.0, 0.0, 0.36))).normalized() * h_len
            body.cone(h_base, h_tip, r_base, "shell_lt", segs=6, r_tip=r_tip)

    from blender.gen1_custom_late import _radial_seam_weight_fns

    w_body_sb, w_tail_sb = _radial_seam_weight_fns(p_tail_seam_sb, half_w=0.22, b_a="Body", b_b="Tail")

    bones = [
        ("Root", None, (0.0, 0.04, 0.17), (0.0, 0.02, 0.30)),
        ("Body", "Root", (0.0, 0.02, 0.30), (0.0, -0.04, 0.74)),
        ("Head", "Body", (0.0, -0.04, 0.74), (0.0, -0.075, 1.03)),
        ("Tail", "Body", (0.0, 0.255, 0.268), (0.56, 0.64, 0.68)),
        ("Arm.L", "Body", (0.292, -0.022, 0.618), (0.436, -0.234, 0.656)),
        ("Arm.R", "Body", (-0.292, -0.022, 0.618), (-0.436, -0.234, 0.656)),
        ("Leg.L", "Root", (0.222, 0.0, 0.245), (0.242, -0.052, 0.02)),
        ("Leg.R", "Root", (-0.222, 0.0, 0.245), (-0.242, -0.052, 0.02)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="biped",
        face_target=head_c,
        weight_overrides={"body": w_body_sb, "tail": w_tail_sb},
    )


# --------------------------------------------------------------------------------------
# Rapidash -- athletic cream unicorn with spiraled horn, broad chest, crisp hooves, flame mane/tail/fetlocks
# --------------------------------------------------------------------------------------
def build_rapidash_v6(spec: dict):
    head_c = (0.0, -0.48, 1.11)
    head_r = (0.162, 0.194, 0.154)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "cream_sh": "#e4d8bd",
            "horn": "#f6ecd2",
            "horn_dk": "#d8c392",
            "hoof": "#2f3b58",
            "hoof_dk": "#1f273c",
            "ear_pink": "#e89ca4",
            "flame": "#e43416",
            "flame_mid": "#f9821e",
            "flame_in": "#ffe54c",
            "flame_dk": "#ae1e12",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    def _flame_tongue(pts, w_profile, h_profile, wave_x=0.0, wave_z=0.0, phase=0.0, samples=3, tip_ext=0.040):
        """Sleek sculpted faceted flame tongue with bright golden core, sinuous S-curl, and crisp crimson pointed tip."""
        sm = core.catmull([V(p) for p in pts], samples=samples)
        wp = core.catmull([V((w, h, 0.0)) for w, h in zip(w_profile, h_profile)], samples=samples)
        m = len(sm)
        rings = []
        for i, (p, wh) in enumerate(zip(sm, wp)):
            t = i / max(1, m - 1)
            sw = (t ** 1.15) * math.sin(t * math.pi * 2.2 + phase)
            p_w = p + V((wave_x * sw, 0.0, wave_z * sw))
            tan = sm[min(i + 1, m - 1)] - sm[max(i - 1, 0)]
            tan_n = tan.normalized() if tan.length > 1e-6 else V((0.0, 1.0, 0.0))
            u, v = core.ortho_frame(tan_n, V((0.0, 0.0, 1.0)))
            hw, hh = max(0.004, wh.x), max(0.005, wh.y)
            rings.append([
                p_w + u * hw,
                p_w + u * (hw * 0.42) + v * (hh * 0.65),
                p_w + v * (hh * 1.15),
                p_w - u * (hw * 0.42) + v * (hh * 0.65),
                p_w - u * hw,
                p_w - u * (hw * 0.48) - v * (hh * 0.52),
                p_w - v * (hh * 0.85),
                p_w + u * (hw * 0.48) - v * (hh * 0.52),
            ])

        def _pal(k, _i):
            u_t = k / max(1, m - 2)
            if u_t < 0.36:
                return "flame_in"
            if u_t < 0.68:
                return "flame_mid"
            if u_t < 0.88:
                return "flame"
            return "flame_dk"

        vr = body.loft(rings, _pal, closed=True, cap_start="flame_in")
        tip_tan = (sm[-1] - sm[-2]).normalized() if m >= 2 and (sm[-1] - sm[-2]).length > 1e-5 else V((0, 1, 0))
        body.fan(vr[-1], sm[-1] + tip_tan * tip_ext, "flame_dk")

    def _flame_crest_core(spine_pts, heights, widths, wave_x=0.018, samples=3):
        """Streamlined solid flame-crest ridge anchored into neck/withers so multi-layered tongues have zero base gaps."""
        sp = core.catmull([V(p) for p in spine_pts], samples=samples)
        hs = core.catmull([V((h, w, 0.0)) for h, w in zip(heights, widths)], samples=samples)
        m = len(sp)
        rings = []
        for i, (p, hw) in enumerate(zip(sp, hs)):
            t = i / max(1, m - 1)
            h, w = hw.x, hw.y
            wx = wave_x * math.sin(t * math.pi * 2.8)
            rings.append([
                p + V((0.0, 0.0, -0.025)),
                p + V((w * 0.62, 0.0, h * 0.18)),
                p + V((w * 0.34 + wx * 0.5, 0.0, h * 0.58)),
                p + V((wx, 0.0, h)),
                p + V((-w * 0.34 + wx * 0.5, 0.0, h * 0.58)),
                p + V((-w * 0.62, 0.0, h * 0.18)),
            ])

        def _c_pal(_k, i):
            if i in (0, 1, 5):
                return "flame_in"
            if i in (2, 4):
                return "flame_mid"
            return "flame"

        body.loft(rings, _c_pal, closed=True, cap_start="flame_in", cap_end="flame_mid")

    def _spiral_horn(base_p, tip_p, r_base=0.045, turns=3.8):
        """Proud tall carved helical ivory unicorn horn with continuous spiral flutes deeply seated inside skull."""
        b, tp = V(base_p), V(tip_p)
        ax = tp - b
        ax_n = ax / max(1e-6, ax.length)
        u, v = core.ortho_frame(ax_n, V((0.0, 1.0, 0.0)))
        n_rings, segs = 20, 12
        rings = []
        for k in range(n_rings):
            t = k / (n_rings - 1)
            c_p = b.lerp(tp, t)
            r_m = r_base * (1.0 - 0.87 * (t ** 0.90))
            ring = []
            for s in range(segs):
                th = 2.0 * math.pi * s / segs
                flute = 1.0 + 0.22 * math.cos(3.0 * th - t * turns * 2.0 * math.pi)
                rr = r_m * flute
                ring.append(c_p + u * (rr * math.cos(th)) + v * (rr * math.sin(th)))
            rings.append(ring)

        def _h_pal(k, s):
            t = k / max(1, n_rings - 1)
            th = 2.0 * math.pi * (s + 0.5) / segs
            return "horn" if math.cos(3.0 * th - t * turns * 2.0 * math.pi) >= 0.0 else "horn_dk"

        with mat_slot(body, "gloss"):
            vr = body.loft(rings, _h_pal, closed=True, cap_start="horn")
            body.fan(vr[-1], tp + ax_n * 0.020, "horn")

    # 1) Sleek equine jaw/muzzle, deeply seated pointed cream ears & proud tall spiraling ivory horn
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere((0.068 * side, -0.485, 1.032), 0.066, 0.088, 0.058, "main", segs=9, rings=5)
        catmull_tube(
            body,
            [V((0.0, -0.460, 1.028)), V((0.0, -0.525, 1.008)), V((0.0, -0.578, 0.988))],
            [(0.096, 0.052), (0.074, 0.042), (0.048, 0.030)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="cream_sh",
        )
        for side in (1, -1):
            eb = V((0.052 * side, -0.445, 1.148))
            em = V((0.110 * side, -0.392, 1.258))
            et = V((0.145 * side, -0.338, 1.352))
            curved_blade(body, eb, em, et, 0.062, 0.066, 0.028, "main", "main", up_hint=V((0, -1, 0)))
            curved_blade(
                body,
                eb + V((0.008 * side, -0.012, 0.010)),
                em + V((0.004 * side, -0.014, 0.004)),
                et * 0.88 + eb * 0.12 + V((0.0, -0.010, 0.0)),
                0.034,
                0.038,
                0.012,
                "ear_pink",
                "ear_pink",
                up_hint=V((0, -1, 0)),
            )
    _spiral_horn((0.0, -0.475, 1.145), (0.0, -0.665, 1.635), r_base=0.045, turns=3.8)

    # 2) Sleek athletic cream equine body & graceful S-arched neck
    body.tag = "body"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [V((0.0, -0.23, 0.59)), V((0.0, -0.33, 0.77)), V((0.0, -0.41, 0.94)), V((0.0, -0.47, 1.07))],
            [(0.160, 0.184), (0.120, 0.150), (0.100, 0.126), (0.098, 0.112)],
            segs=14,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sphere((0.0, -0.25, 0.575), 0.172, 0.175, 0.172, "main", segs=14, rings=8)
        catmull_tube(
            body,
            [
                V((0.0, -0.25, 0.575)),
                V((0.0, -0.12, 0.562)),
                V((0.0, 0.04, 0.555)),
                V((0.0, 0.22, 0.575)),
                V((0.0, 0.37, 0.585)),
                V((0.0, 0.46, 0.565)),
            ],
            [
                (0.172, 0.178),
                (0.180, 0.190),
                (0.154, 0.168),
                (0.152, 0.166),
                (0.174, 0.178),
                (0.122, 0.118),
            ],
            segs=16,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="cream_sh",
            up_hint=V((0, 0, 1)),
        )
        for side in (1, -1):
            body.sphere((0.136 * side, -0.23, 0.545), 0.088, 0.118, 0.118, "main", segs=10, rings=6)
            body.sphere((0.142 * side, 0.32, 0.565), 0.096, 0.126, 0.124, "main", segs=10, rings=6)

    # 3) Sweeping multi-layered flickering S-curled flame mane (crown + neck crest + shoulder flames)
    body.tag = "head"
    with mat_slot(body, "matte"):
        body.sphere((0.0, -0.45, 1.155), 0.072, 0.082, 0.072, "flame_in", segs=9, rings=5)
        _flame_tongue(
            [(0.0, -0.45, 1.155), (0.0, -0.34, 1.29), (0.0, -0.14, 1.32), (0.0, 0.04, 1.46)],
            [0.056, 0.070, 0.046, 0.007],
            [0.070, 0.092, 0.062, 0.012],
            wave_x=0.020, wave_z=0.016, phase=0.2,
        )
        for side in (1, -1):
            _flame_tongue(
                [(0.026 * side, -0.44, 1.14), (0.066 * side, -0.30, 1.23), (0.078 * side, -0.12, 1.25), (0.060 * side, 0.05, 1.37)],
                [0.044, 0.054, 0.036, 0.006],
                [0.056, 0.070, 0.046, 0.010],
                wave_x=0.016 * side, wave_z=0.014, phase=1.0,
            )

    body.tag = "body"
    with mat_slot(body, "matte"):
        _flame_crest_core(
            [V((0.0, -0.40, 1.07)), V((0.0, -0.31, 0.92)), V((0.0, -0.21, 0.77)), V((0.0, -0.06, 0.68)), V((0.0, 0.14, 0.66))],
            [0.18, 0.22, 0.23, 0.20, 0.13],
            [0.10, 0.12, 0.12, 0.10, 0.07],
            wave_x=0.018,
        )
        # Sinuous sweeping neck & withers flame tongues curving back then flicking UP at the tips
        _flame_tongue(
            [(0.0, -0.37, 1.06), (0.0, -0.14, 1.14), (0.0, 0.10, 1.15), (0.0, 0.30, 1.32)],
            [0.062, 0.076, 0.048, 0.008],
            [0.082, 0.102, 0.066, 0.014],
            wave_x=-0.022, wave_z=0.018, phase=0.7,
        )
        _flame_tongue(
            [(0.0, -0.29, 0.94), (0.0, -0.04, 0.98), (0.0, 0.20, 1.00), (0.0, 0.40, 1.18)],
            [0.058, 0.072, 0.045, 0.008],
            [0.078, 0.098, 0.062, 0.012],
            wave_x=0.022, wave_z=0.016, phase=1.8,
        )
        _flame_tongue(
            [(0.0, -0.18, 0.78), (0.0, 0.06, 0.80), (0.0, 0.28, 0.84), (0.0, 0.46, 1.02)],
            [0.052, 0.064, 0.040, 0.007],
            [0.068, 0.086, 0.054, 0.011],
            wave_x=-0.018, wave_z=0.014, phase=2.7,
        )
        for side in (1, -1):
            # Flanking neck mane curls flowing seamlessly into shoulder flames
            _flame_tongue(
                [(0.048 * side, -0.28, 0.89), (0.096 * side, -0.06, 0.93), (0.104 * side, 0.16, 0.96), (0.082 * side, 0.34, 1.12)],
                [0.046, 0.056, 0.036, 0.007],
                [0.062, 0.078, 0.048, 0.010],
                wave_x=0.020 * side, wave_z=0.014, phase=1.3,
            )
            # Shoulder/withers flame plumes rooted into upper shoulder/chest crest
            _flame_tongue(
                [(0.095 * side, -0.22, 0.68), (0.162 * side, -0.04, 0.70), (0.175 * side, 0.14, 0.74), (0.155 * side, 0.28, 0.89)],
                [0.048, 0.058, 0.036, 0.007],
                [0.062, 0.076, 0.046, 0.010],
                wave_x=0.018 * side, wave_z=0.014, phase=2.1,
            )

    # 4) Grand billowing streaming S-curved fiery tail rooted deeply in croup
    body.tag = "tail"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.44, 0.58), 0.115, 0.124, 0.112, "flame_in", segs=10, rings=6)
        _flame_tongue(
            [(0.0, 0.44, 0.58), (0.0, 0.68, 0.65), (0.0, 0.96, 0.88), (0.0, 1.14, 1.18), (0.0, 1.10, 1.40)],
            [0.086, 0.112, 0.084, 0.044, 0.008],
            [0.104, 0.140, 0.108, 0.056, 0.014],
            wave_x=0.034, wave_z=0.022, phase=0.4, tip_ext=0.054,
        )
        _flame_tongue(
            [(0.0, 0.44, 0.56), (0.0, 0.72, 0.55), (0.0, 1.02, 0.68), (0.0, 1.24, 0.94)],
            [0.072, 0.094, 0.064, 0.008],
            [0.090, 0.120, 0.082, 0.012],
            wave_x=-0.032, wave_z=0.020, phase=1.7, tip_ext=0.046,
        )
        _flame_tongue(
            [(0.0, 0.44, 0.60), (0.0, 0.62, 0.78), (0.0, 0.80, 1.04), (0.0, 0.86, 1.32)],
            [0.062, 0.080, 0.052, 0.008],
            [0.080, 0.104, 0.068, 0.012],
            wave_x=-0.024, wave_z=0.022, phase=2.6, tip_ext=0.046,
        )
        for side in (1, -1):
            _flame_tongue(
                [(0.056 * side, 0.44, 0.59), (0.132 * side, 0.68, 0.66), (0.152 * side, 0.94, 0.86), (0.124 * side, 1.08, 1.16)],
                [0.064, 0.084, 0.056, 0.008],
                [0.082, 0.108, 0.072, 0.012],
                wave_x=0.028 * side, wave_z=0.018, phase=1.1, tip_ext=0.044,
            )
            _flame_tongue(
                [(0.050 * side, 0.44, 0.55), (0.118 * side, 0.70, 0.54), (0.140 * side, 0.98, 0.64), (0.120 * side, 1.16, 0.88)],
                [0.056, 0.072, 0.046, 0.008],
                [0.070, 0.092, 0.060, 0.011],
                wave_x=0.024 * side, wave_z=0.016, phase=2.3, tip_ext=0.040,
            )

    # 5) 4 athletic muscular tapered equine legs with joint curvature, dark cloven hooves at Z=0 & sweeping fetlock flames
    leg_specs = (
        ("arm_l", 0.152, -0.23, True, 1),
        ("arm_r", -0.152, -0.23, True, -1),
        ("leg_l", 0.158, 0.32, False, 1),
        ("leg_r", -0.158, 0.32, False, -1),
    )
    for tag, lx, ly, is_front, side in leg_specs:
        body.tag = tag
        with mat_slot(body, "matte"):
            if is_front:
                pts_l = [
                    V((lx, ly, 0.55)),
                    V((lx * 0.96, ly + 0.016, 0.40)),
                    V((lx * 0.94, ly - 0.014, 0.30)),
                    V((lx * 0.93, ly - 0.004, 0.14)),
                    V((lx * 0.93, ly - 0.002, 0.105)),
                    V((lx * 0.93, ly - 0.030, 0.052)),
                ]
                rads_l = [(0.086, 0.096), (0.056, 0.062), (0.046, 0.048), (0.034, 0.036), (0.038, 0.042), (0.040, 0.044)]
                hoof_c = V((lx * 0.93, ly - 0.032, 0.052))
                hoof_b = V((lx * 0.93, ly - 0.044, 0.002))
                fet_p = V((lx * 0.93, ly + 0.002, 0.105))
            else:
                pts_l = [
                    V((lx, ly, 0.56)),
                    V((lx * 0.97, ly - 0.052, 0.41)),
                    V((lx * 0.94, ly + 0.052, 0.27)),
                    V((lx * 0.93, ly + 0.022, 0.14)),
                    V((lx * 0.93, ly + 0.018, 0.105)),
                    V((lx * 0.93, ly - 0.016, 0.052)),
                ]
                rads_l = [(0.096, 0.108), (0.066, 0.074), (0.048, 0.054), (0.034, 0.038), (0.038, 0.042), (0.040, 0.044)]
                hoof_c = V((lx * 0.93, ly - 0.018, 0.052))
                hoof_b = V((lx * 0.93, ly - 0.030, 0.002))
                fet_p = V((lx * 0.93, ly + 0.020, 0.105))

            catmull_tube(body, pts_l, rads_l, segs=10, samples=2, pal_fn="main", cap_start="main", cap_end="cream_sh")

            with mat_slot(body, "gloss"):
                body.cone(hoof_c, hoof_b, (0.044, 0.050), "hoof", segs=8, r_tip=0.050)
                for c_side in (-1, 1):
                    body.cone(
                        hoof_c + V((0.018 * c_side, -0.012, -0.008)),
                        hoof_b + V((0.021 * c_side, -0.022, 0.002)),
                        (0.022, 0.028),
                        "hoof_dk",
                        segs=6,
                        r_tip=0.024,
                    )

            # Deeply seated fetlock ember collar + sweeping backward-and-upward flickering flame tongues
            body.sphere(fet_p, 0.048, 0.054, 0.040, "flame_in", segs=8, rings=4)
            _flame_tongue(
                [fet_p + V((0.0, 0.014, 0.0)), fet_p + V((0.008 * side, 0.088, 0.115)), fet_p + V((0.014 * side, 0.158, 0.275))],
                [0.036, 0.044, 0.006], [0.044, 0.056, 0.009],
                wave_x=0.012 * side, wave_z=0.012, phase=0.5, samples=2, tip_ext=0.028,
            )
            _flame_tongue(
                [fet_p + V((0.014 * side, 0.012, -0.004)), fet_p + V((0.030 * side, 0.074, 0.078)), fet_p + V((0.038 * side, 0.128, 0.185))],
                [0.028, 0.034, 0.005], [0.034, 0.044, 0.008],
                wave_x=0.010 * side, wave_z=0.010, phase=1.7, samples=2, tip_ext=0.024,
            )
            _flame_tongue(
                [fet_p + V((-0.014 * side, 0.012, -0.004)), fet_p + V((-0.024 * side, 0.068, 0.070)), fet_p + V((-0.030 * side, 0.115, 0.165))],
                [0.026, 0.032, 0.005], [0.032, 0.040, 0.008],
                wave_x=-0.008 * side, wave_z=0.009, phase=2.4, samples=2, tip_ext=0.022,
            )

    bones = [
        ("Root", None, (0.0, 0.02, 0.44), (0.0, 0.02, 0.56)),
        ("Body", "Root", (0.0, 0.02, 0.54), (0.0, -0.25, 0.58)),
        ("Head", "Body", (0.0, -0.32, 0.77), (0.0, -0.48, 1.11)),
        ("Tail", "Body", (0.0, 0.44, 0.58), (0.0, 0.94, 0.98)),
        ("Arm.L", "Body", (0.152, -0.23, 0.54), (0.141, -0.26, 0.02)),
        ("Arm.R", "Body", (-0.152, -0.23, 0.54), (-0.141, -0.26, 0.02)),
        ("Leg.L", "Body", (0.158, 0.32, 0.54), (0.147, 0.29, 0.02)),
        ("Leg.R", "Body", (-0.158, 0.32, 0.54), (-0.147, 0.29, 0.02)),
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
