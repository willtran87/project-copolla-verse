"""v6 dedicated high-detail low-poly Gen-1 builders, slice b1a (early dex).

ivysaurjoe, charmeleonjoe, caterpiejoe, metapodjoe, butterfreejoe, kakunajoe, raticatejoe.

Each builder uses the shared late-dex framework (`setup_late_creature` / `finish_late_creature`) so it gets
Joe's face (facing -Y), the standard 8/10-bone rig and 4 NLA clips (Idle/Walk/Attack/Hit) + GLB/preview export.
"""

from __future__ import annotations

import math
import os
import sys

from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core  # noqa: E402
from blender.gen1_early_custom_b2a import leaf_tube  # noqa: E402
from blender.gen1_custom_late import (  # noqa: E402
    _register_fx,
    arched_paw,
    biped_leg,
    catmull_tube,
    curved_blade,
    finish_late_creature,
    layered_flame,
    mat_slot,
    neck_bridge,
    quad_leg,
    setup_late_creature,
)

V = Vector


# --------------------------------------------------------------------------------------
# Shared sculpting kit
# --------------------------------------------------------------------------------------
def _frame(tan: Vector, ventral) -> tuple[Vector, Vector]:
    """Return (d, lat): d = unit 'ventral' direction perpendicular to tan, lat = unit lateral (+X side)."""
    t = Vector(tan)
    t.normalize()
    v = Vector(ventral)
    d = v - t * v.dot(t)
    if d.length < 1e-4:
        d = Vector((0.0, -1.0, 0.0)) - t * Vector((0.0, -1.0, 0.0)).dot(t)
        if d.length < 1e-4:
            d = Vector((0.0, 0.0, -1.0)) - t * Vector((0.0, 0.0, -1.0)).dot(t)
    d.normalize()
    lat = t.cross(d)
    lat.normalize()
    if lat.x < 0:
        lat = -lat
    return d, lat


def tube(
    part: core.Part,
    ctrl,
    radii,
    segs: int = 8,
    samples: int = 3,
    ventral=(0.0, -1.0, 0.0),
    pal="main",
    cs=None,
    ce=None,
    shape=None,
    tag_fn=None,
    smooth: bool = True,
):
    """Skinned tube along a catmull path. Ring index 0 is the ventral (belly) side, +1.. toward +X.

    radii: list of float | (r_lateral, r_ventral_dorsal). pal: name | fn(t_frac, i) -> name.
    shape: optional list of (lat_factor, vent_factor) polygon replacing the ellipse.
    Returns list of stations (center, d, lat, rx, ry, tan).
    """
    pts = core.catmull([V(p) for p in ctrl], samples=samples) if smooth else [V(p) for p in ctrl]
    rr = core.catmull(
        [V((r[0], r[1], 0.0)) if isinstance(r, (tuple, list)) else V((r, r, 0.0)) for r in radii], samples=samples
    ) if smooth else [V((r[0], r[1], 0.0)) if isinstance(r, (tuple, list)) else V((r, r, 0.0)) for r in radii]
    m = len(pts)
    n = len(shape) if shape is not None else segs
    stations = []
    rings = []
    for i, (p, r) in enumerate(zip(pts, rr)):
        tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
        if tan.length < 1e-6:
            tan = Vector((0.0, 0.0, 1.0))
        d, lat = _frame(tan, ventral)
        rx, ry = max(1e-3, r.x), max(1e-3, r.y)
        if shape is None:
            ring = [p + d * (ry * math.cos(2 * math.pi * k / n)) + lat * (rx * math.sin(2 * math.pi * k / n)) for k in range(n)]
        else:
            ring = [p + lat * (rx * a) + d * (ry * b) for a, b in shape]
        stations.append((p, d, lat, rx, ry, tan.normalized()))
        rings.append(ring)

    prev_tag = part.tag
    vr = []
    for i, ring in enumerate(rings):
        if tag_fn is not None:
            part.tag = tag_fn(i / max(1, m - 1))
        vr.append([part.vert(q) for q in ring])
    part.tag = prev_tag
    for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
        frac = (k + 0.5) / max(1, m - 1)
        for i in range(n):
            j = (i + 1) % n
            nm = pal(frac, i) if callable(pal) else pal
            part.face((a[i], a[j], b[j], b[i]), nm)
    if cs:
        part.face(vr[0][::-1], cs)
    if ce:
        part.face(vr[-1], ce)
    return stations


def blob(part: core.Part, c, rx, ry, rz, pal="main", segs: int = 10, rings: int = 6, pal_fn=None):
    """Lat-long ellipsoid with pole fans; ring column 0 faces -Y. pal_fn(k, i, rings, segs) -> name."""
    cx, cy, cz = c
    rs = []
    for r in range(1, rings):
        phi = -math.pi / 2 + math.pi * r / rings
        rs.append(core.ellipse_ring(cx, cy, cz + rz * math.sin(phi), max(1e-3, rx * math.cos(phi)), max(1e-3, ry * math.cos(phi)), segs))
    vr = [[part.vert(p) for p in ring] for ring in rs]
    for k in range(len(vr) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            nm = pal_fn(k, i, rings, segs) if pal_fn else pal
            part.face((vr[k][i], vr[k][j], vr[k + 1][j], vr[k + 1][i]), nm)
    bot = part.vert(V((cx, cy, cz - rz)))
    top = part.vert(V((cx, cy, cz + rz)))
    for i in range(segs):
        j = (i + 1) % segs
        part.face((bot, vr[0][j], vr[0][i]), pal_fn(0, i, rings, segs) if pal_fn else pal)
        part.face((vr[-1][i], vr[-1][j], top), pal_fn(len(vr) - 2, i, rings, segs) if pal_fn else pal)


def leaf_blade(
    part: core.Part,
    ctrl,
    wmax: float,
    th: float,
    pal_top: str,
    pal_bot: str,
    pal_rib: str | None = None,
    teeth: bool = True,
    samples: int = 4,
    up=(0.0, 0.0, 1.0),
):
    """Flat midrib leaf (hex cross-section) with saw-tooth edge; width lies in the plane perpendicular to `up`."""
    pts = core.catmull([V(p) for p in ctrl], samples=samples)
    m = len(pts)
    upv = V(up)
    rib = pal_rib or pal_top
    rings = []
    for i, p in enumerate(pts):
        t = i / (m - 1)
        tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
        lat = upv.cross(tan)
        if lat.length < 1e-4:
            lat = V((0.0, 1.0, 0.0))
        lat.normalize()
        nrm = tan.cross(lat).normalized()
        prof = math.sin(math.pi * min(1.0, t ** 0.72)) ** 0.75
        w = max(0.004, wmax * prof)
        if teeth and 0.10 < t < 0.97 and i % 2 == 1:
            w *= 0.58
        h = th * (0.35 + 0.65 * prof)
        rings.append(
            [
                p + lat * w,
                p + lat * (w * 0.38) + nrm * (h * 0.85),
                p + nrm * (h * 1.5),
                p - lat * (w * 0.38) + nrm * (h * 0.85),
                p - lat * w,
                p - nrm * (h * 0.7),
            ]
        )

    def _pal(k, i):
        if i in (1, 2):
            return rib
        if i in (0, 3):
            return pal_top
        return pal_bot

    part.loft(rings, _pal, cap_start=pal_bot, cap_end=pal_top)


def whisker(part: core.Part, a, b, r: float, pal: str):
    part.limb([(V(a), r), (V((V(a) + V(b)) * 0.5), r * 0.7), (V(b), r * 0.25)], pal, segs=3, cap_start=pal)


def _joe_bones_biped(hip, top, head_c, head_r, tail_a, tail_b, arm_l, arm_r, leg_l, leg_r, root=None):
    return [
        ("Root", None, root or (0.0, hip[1], hip[2] * 0.5), hip),
        ("Body", "Root", hip, top),
        ("Head", "Body", top, (head_c[0], head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", tail_a, tail_b),
        ("Arm.L", "Body", arm_l[0], arm_l[1]),
        ("Arm.R", "Body", arm_r[0], arm_r[1]),
        ("Leg.L", "Root", leg_l[0], leg_l[1]),
        ("Leg.R", "Root", leg_r[0], leg_r[1]),
    ]


# --------------------------------------------------------------------------------------
# #002 Ivysaur -- stout wide quadruped amphibian stance, fanning leaves, fuller rosebud
# --------------------------------------------------------------------------------------
def build_ivysaur_b1a(spec: dict):
    head_c = (0.0, -0.37, 0.35)
    head_r = (0.214, 0.176, 0.152)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "frond": "#2d925c",
            "frond_dk": "#185a3d",
            "frond_rib": "#7ad19a",
            "bud_dk": "#b02a63",
            "bud_hi": "#f9b4cf",
            "sepal": "#3da669",
            "hi2": "#84d6c4",
            "crown": "#f5d76e",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=14,
        sculpt_rings=8,
    )

    def _palm_leaf(ctrl, w_max: float, th_max: float):
        pts = core.catmull([V(p) for p in ctrl], samples=4)
        m = len(pts)
        upv = V((0.0, 0.0, 1.0))
        rings = []
        for i, p in enumerate(pts):
            t = i / (m - 1)
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            lat = upv.cross(tan)
            if lat.length < 1e-4:
                lat = V((0.0, 1.0, 0.0))
            lat.normalize()
            nrm = tan.cross(lat).normalized()
            if nrm.z < 0:
                nrm = -nrm
                lat = -lat
            # Lush broad palm silhouette tapering smoothly to a crisp pointed tip
            prof = (math.sin(math.pi * min(1.0, t ** 0.78)) ** 0.68) * (1.0 - 0.12 * t)
            w = max(0.005, w_max * (0.20 * (1.0 - t) + 0.92 * prof))
            # Subtle organic palm-edge scalloping (gentle, not jagged sawteeth)
            if 0.22 < t < 0.90 and i % 3 == 1:
                w *= 0.84
            h = th_max * (0.28 + 0.72 * prof)
            rings.append(
                [
                    p + lat * w - nrm * (h * 0.12),
                    p + lat * (w * 0.62) + nrm * (h * 0.45),
                    p + lat * (w * 0.18) + nrm * (h * 0.72),
                    p + nrm * (h * 1.15),
                    p - lat * (w * 0.18) + nrm * (h * 0.72),
                    p - lat * (w * 0.62) + nrm * (h * 0.45),
                    p - lat * w - nrm * (h * 0.12),
                    p - nrm * (h * 0.68),
                ]
            )

        def _lpal(k, idx):
            if idx in (2, 3):
                return "frond_rib"
            if idx in (0, 1, 4, 5):
                return "frond"
            return "frond_dk"

        vr = body.loft(rings, _lpal, closed=True, cap_start="frond_dk")
        tip_dir = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], pts[-1] + tip_dir * 0.022, "frond")

    def _cupped_petal(ang: float, r_base: float, r_mid: float, r_tip: float, z0: float, z_mid: float, z_tip: float, w_mid: float, thick: float, pal_out: str, pal_in: str):
        rad_v = V((math.cos(ang), math.sin(ang) * 0.95, 0.0)).normalized()
        lat_v = V((-rad_v.y, rad_v.x, 0.0)).normalized()
        pts = core.catmull(
            [
                V((0.0, 0.11, z0)) + rad_v * r_base,
                V((0.0, 0.11, z0 + (z_mid - z0) * 0.55)) + rad_v * ((r_base + r_mid) * 0.58),
                V((0.0, 0.11, z_mid)) + rad_v * r_mid,
                V((0.0, 0.11, (z_mid + z_tip) * 0.52)) + rad_v * ((r_mid + r_tip) * 0.54),
                V((0.0, 0.11, z_tip)) + rad_v * r_tip,
            ],
            samples=2,
        )
        m = len(pts)
        rings = []
        for i, p in enumerate(pts):
            t = i / (m - 1)
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            out_n = (rad_v - tan * rad_v.dot(tan)).normalized()
            w = w_mid * (0.42 + 0.58 * math.sin(math.pi * (0.12 + 0.82 * t))) * (1.0 - 0.55 * (t ** 2.4))
            th = thick * (0.55 + 0.45 * math.sin(math.pi * t))
            cup = w * 0.24
            rings.append(
                [
                    p + lat_v * w - out_n * cup,
                    p + lat_v * (w * 0.52) + out_n * (th * 0.45),
                    p + out_n * (th * 0.72),
                    p - lat_v * (w * 0.52) + out_n * (th * 0.45),
                    p - lat_v * w - out_n * cup,
                    p - out_n * (th * 0.65 + cup * 0.4),
                ]
            )
        vr = body.loft(rings, lambda _k, idx: pal_out if idx in (0, 1, 2, 3) else pal_in, closed=True, cap_start=pal_in)
        tip_dir = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], pts[-1] + tip_dir * 0.012, pal_out)

    # --- Head: broad expressive toad-dino cranium, dark-lined pointed ears deeply seated, brow plates, crisp small fangs ---
    body.tag = "head"
    with mat_slot(body, "body"):
        for side in (1, -1):
            # Cheek pads framing lower outer face
            body.sphere((0.155 * side, head_c[1] + 0.005, head_c[2] - 0.042), 0.076, 0.074, 0.058, "main", segs=9, rings=5)
            body.sphere((0.114 * side, head_c[1] - 0.022, head_c[2] - 0.078), 0.056, 0.056, 0.036, "main", segs=8, rings=4)
            # Chiseled toad brow plane leading into ear base (seated cleanly flush without thin rim poke)
            brow_pts = [
                V((0.024 * side, head_c[1] - 0.132, head_c[2] + 0.070)),
                V((0.115 * side, head_c[1] - 0.102, head_c[2] + 0.074)),
                V((0.184 * side, head_c[1] - 0.028, head_c[2] + 0.064)),
                V((0.162 * side, head_c[1] + 0.036, head_c[2] + 0.110)),
                V((0.082 * side, head_c[1] - 0.024, head_c[2] + 0.118)),
                V((0.018 * side, head_c[1] - 0.076, head_c[2] + 0.108)),
            ]
            body.bevel_plate(brow_pts, V((0.0, 0.044, -0.016)), "main", "main", "main", bevel=0.28)
            # Pointed dark-lined triangular ears deeply seated inside skull
            ear_base = V((0.104 * side, head_c[1] + 0.022, head_c[2] + 0.055))
            ear_mid = V((0.156 * side, head_c[1] + 0.044, head_c[2] + 0.145))
            ear_tip = V((0.194 * side, head_c[1] + 0.068, head_c[2] + 0.222))
            leaf_tube(
                body,
                [ear_base, ear_mid, ear_tip],
                [0.066, 0.046, 0.011],
                [0.034, 0.024, 0.008],
                "main",
                "inner",
                trough=0.014,
                hint=(0.0, -1.0, 0.0),
                tip_from=0.78,
                pal_tip="dark",
                segs=8,
                samples=3,
            )
        # Smooth lower jaw shelf in main teal (no beard look)
        body.sphere((0.0, head_c[1] - 0.035, head_c[2] - 0.108), 0.118, 0.108, 0.044, "main", segs=10, rings=5)

        # Crisp darker-teal angular forehead spots (seated cleanly proud of skull surface)
        def _ivy_head_pt(u_deg: float, v_deg: float, grow: float = 0.004) -> Vector:
            u, v = math.radians(u_deg), math.radians(v_deg)
            return V((
                head_c[0] + (head_r[0] + grow) * math.sin(u) * math.cos(v),
                head_c[1] - (head_r[1] + grow) * math.cos(u) * math.cos(v),
                head_c[2] + (head_r[2] + grow) * math.sin(v),
            ))

        for s_pts, ext_v in (
            ([_ivy_head_pt(-16, 48), _ivy_head_pt(16, 48), _ivy_head_pt(22, 64), _ivy_head_pt(0, 74), _ivy_head_pt(-22, 64)], V((0.0, 0.012, -0.014))),
            ([_ivy_head_pt(30, 44), _ivy_head_pt(46, 46), _ivy_head_pt(40, 58)], V((-0.010, 0.010, -0.012))),
            ([_ivy_head_pt(-30, 44), _ivy_head_pt(-46, 46), _ivy_head_pt(-40, 58)], V((0.010, 0.010, -0.012))),
        ):
            body.bevel_plate(s_pts, ext_v, "dark", "main", "dark", bevel=0.24)

    with mat_slot(body, "gloss"):
        for side in (1, -1):
            # Neat small ivory cheek fangs tucked at outer lower-jaw corners (well clear of Joe's mouth)
            body.cone(
                (0.092 * side, head_c[1] - 0.095, head_c[2] - 0.116),
                (0.100 * side, head_c[1] - 0.115, head_c[2] - 0.072),
                0.017,
                "horn",
                segs=5,
            )

    # --- Muscular low-slung spotted toad-dino torso (strictly symmetric belly & angular flank spots) ---
    body.tag = "body"
    segs = 14

    def torso_pal(t: float, i: int) -> str:
        d = core.ring_sym_dist(i, segs)
        if d < 2 and 0.10 < t < 0.90:
            return "hi2"
        return "main"

    with mat_slot(body, "body"):
        tube(
            body,
            [(0.0, 0.44, 0.29), (0.0, 0.24, 0.31), (0.0, 0.00, 0.31), (0.0, -0.22, 0.31)],
            [(0.18, 0.16), (0.29, 0.23), (0.31, 0.24), (0.24, 0.20)],
            segs=segs,
            samples=2,
            ventral=(0, 0, -1),
            pal=torso_pal,
            cs="main",
            ce="main",
        )
        tube(
            body,
            [(0.0, -0.18, 0.33), (0.0, -0.28, 0.34), (0.0, -0.35, 0.34)],
            [(0.21, 0.18), (0.19, 0.16), (0.16, 0.13)],
            segs=12,
            samples=2,
            ventral=(0, 0, -1),
            pal="main",
            cs="main",
            ce="main",
        )
        # Crisp darker-teal angular flank & haunch spots (symmetric L/R on lateral flanks)
        for side in (1, -1):
            for cy_s, cz_s, ry_s, rz_s, x_s in (
                (0.06, 0.34, 0.070, 0.056, 0.288),
                (-0.08, 0.27, 0.048, 0.040, 0.268),
                (0.26, 0.36, 0.058, 0.046, 0.262),
            ):
                s_pts = []
                for k in range(6):
                    a = 2.0 * math.pi * k / 6.0 + 0.25
                    wob = 1.0 + 0.16 * math.sin(a * 2.0)
                    s_pts.append(V((x_s * side, cy_s + math.cos(a) * ry_s * wob, cz_s + math.sin(a) * rz_s * wob)))
                body.bevel_plate(s_pts, V((-0.022 * side, 0.0, 0.0)), "dark", "main", "dark", bevel=0.30)

    # --- Thick sturdy 3-clawed planted toad-dino legs + outer leg spots ---
    for is_f, sock_x, out_x, ly, tz, rt, rb, paw_w, paw_l, f_tag in (
        (True, 0.245, 0.325, -0.17, 0.26, 0.106, 0.078, 0.136, 0.152, "arm"),
        (False, 0.252, 0.335, 0.26, 0.28, 0.118, 0.082, 0.144, 0.162, "leg"),
    ):
        for side, sfx in ((1, "l"), (-1, "r")):
            tag = f"{f_tag}_{sfx}"
            body.tag = "body"
            body.sphere((sock_x * side, ly, tz), rt * 1.06, rt * 1.12, rt * 1.04, "main", segs=10, rings=6)
            body.tag = tag
            sx0 = (sock_x + (out_x - sock_x) * 0.38) * side
            sx1 = out_x * side
            sx_b = (out_x - 0.010) * side
            if is_f:
                lpts = [
                    ((sx0, ly, tz), rt * 0.96, rt * 1.02),
                    ((sx1 * 1.03, ly + 0.020, tz * 0.54), rt * 0.86, rt * 0.92),
                    ((sx_b, ly - 0.010, 0.040), rb, rb * 1.06),
                ]
            else:
                lpts = [
                    ((sx0, ly, tz), rt * 1.02, rt * 1.08),
                    ((sx1 * 1.04, ly - 0.036, tz * 0.58), rt * 0.88, rt * 0.96),
                    ((sx1 * 1.01, ly + 0.024, tz * 0.28), rb * 1.06, rb * 1.10),
                    ((sx_b, ly - 0.010, 0.040), rb, rb * 1.06),
                ]
            body.limb(lpts, "main", segs=10, cap_start="main", cap_end="dark")
            arched_paw(body, sx_b, ly - 0.040, 0.0, paw_w, paw_l, 0.058, "main", pal_claw="horn", claw_count=3, claw_len=0.048, claw_r=0.015, toe_pal="dark")
            # Angular dark-teal spot on outer leg
            lx_s = sx1 + (0.068 if is_f else 0.076) * side
            lz_s = tz * 0.58
            leg_spot = [
                V((lx_s, ly - 0.026, lz_s + 0.020)),
                V((lx_s + 0.008 * side, ly - 0.004, lz_s + 0.034)),
                V((lx_s + 0.004 * side, ly + 0.024, lz_s + 0.010)),
                V((lx_s - 0.004 * side, ly + 0.012, lz_s - 0.026)),
                V((lx_s - 0.004 * side, ly - 0.020, lz_s - 0.016)),
            ]
            body.bevel_plate(leg_spot, V((-0.018 * side, 0.0, 0.0)), "dark", "main", "dark", bevel=0.30)

    body.tag = "tail"
    body.limb([((0.0, 0.42, 0.29), 0.072, 0.068), ((0.0, 0.52, 0.34), 0.044, 0.042), ((0.0, 0.60, 0.39), 0.012, 0.012)], "main", segs=8, cap_start="main", cap_end="dark")

    # --- LUSH bouquet of 6 thick arched beveled emerald palm leaves cradling a plump sculpted multi-petal Rafflesia bud ---
    body.tag = "body"
    base = V((0.0, 0.11, 0.48))
    with mat_slot(body, "matte"):
        # Calyx cushion & thick floral stem pedestal seated into back
        body.sphere(base + V((0.0, 0.0, 0.02)), 0.215, 0.215, 0.092, "frond_dk", segs=12, rings=5)
        body.limb(
            [(base + V((0.0, 0.0, 0.03)), 0.145, 0.145), (base + V((0.0, 0.0, 0.14)), 0.125, 0.125)],
            "frond",
            segs=10,
            cap_start="frond_dk",
            cap_end="sepal",
        )
        # 6 green calyx sepals hugging the base of the plump Rafflesia bud
        for j in range(6):
            ang = 2.0 * math.pi * j / 6 + 0.52
            _cupped_petal(ang, 0.08, 0.21, 0.25, 0.50, 0.56, 0.62, 0.115, 0.028, "sepal", "frond_dk")

        # Plump inner flower core & golden-yellow floral crown center
        body.sphere(base + V((0.0, 0.0, 0.22)), 0.158, 0.158, 0.155, "bud_dk", segs=12, rings=6)
        body.sphere(base + V((0.0, 0.0, 0.355)), 0.084, 0.084, 0.052, "crown", segs=10, rings=4)

        # Outer layer of 5 broad, plump cupped rosy-magenta Rafflesia petals with visible pale-pink spots
        for j in range(5):
            ang = 2.0 * math.pi * j / 5 + 0.30
            _cupped_petal(ang, 0.08, 0.220, 0.095, 0.53, 0.70, 0.87, 0.225, 0.048, "leaf", "bud_dk")
            r_v = V((math.cos(ang), math.sin(ang) * 0.95, 0.0)).normalized()
            lat_v = V((-r_v.y, r_v.x, 0.0)).normalized()
            # Crisp raised pale-pink Rafflesia spots on the outer petal surface (proud of petal belly)
            spot_1 = base + r_v * 0.236 + V((0.0, 0.0, 0.20))
            spot_2 = base + r_v * 0.214 + lat_v * 0.052 + V((0.0, 0.0, 0.25))
            body.sphere(spot_1, 0.025, 0.025, 0.021, "bud_hi", segs=7, rings=4)
            body.sphere(spot_2, 0.017, 0.017, 0.015, "bud_hi", segs=6, rings=4)

        # Inner layer of 5 staggered cupped petals framing the golden Rafflesia center (NOT covering it)
        for j in range(5):
            ang = 2.0 * math.pi * j / 5 + 0.30 + math.pi / 5
            _cupped_petal(ang, 0.06, 0.180, 0.072, 0.58, 0.75, 0.90, 0.182, 0.042, "leaf", "bud_dk")

        # 6 lush, wide, gracefully arched beveled emerald-green palm leaves with raised midribs & pointed tips
        fans = (
            ([(0.08, 0.02, 0.50), (0.25, -0.06, 0.60), (0.42, -0.18, 0.56), (0.55, -0.31, 0.40)], 0.158, 0.026),
            ([(0.09, 0.11, 0.50), (0.30, 0.10, 0.63), (0.52, 0.08, 0.57), (0.72, 0.05, 0.37)], 0.178, 0.028),
            ([(0.08, 0.20, 0.49), (0.26, 0.30, 0.61), (0.43, 0.41, 0.54), (0.57, 0.51, 0.36)], 0.162, 0.026),
        )
        for side in (1, -1):
            for ctrl, wm, thm in fans:
                _palm_leaf([(x * side, y, z) for x, y, z in ctrl], wm, thm)

    bones = [
        ("Root", None, (0.0, 0.08, 0.14), (0.0, 0.08, 0.28)),
        ("Body", "Root", (0.0, 0.08, 0.28), (0.0, -0.22, 0.34)),
        ("Head", "Body", (0.0, -0.22, 0.34), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.40, 0.29), (0.0, 0.60, 0.39)),
        ("Arm.L", "Body", (0.28, -0.17, 0.26), (0.32, -0.20, 0.03)),
        ("Arm.R", "Body", (-0.28, -0.17, 0.26), (-0.32, -0.20, 0.03)),
        ("Leg.L", "Root", (0.29, 0.26, 0.28), (0.33, 0.24, 0.03)),
        ("Leg.R", "Root", (-0.29, 0.26, 0.28), (-0.33, 0.24, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# #005 Charmeleon -- sleek athletic forward-leaning raptor-lizard, deep-rooted horn, broad clawed arms, big flame
# --------------------------------------------------------------------------------------
def build_charmeleon_b1a(spec: dict):
    head_c = (0.0, -0.13, 0.945)
    head_r = (0.168, 0.178, 0.152)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "main_hi": "#ef5640",
            "main_dk": "#a82419",
            "cream": "#f5e3b4",
            "cream_sh": "#dcc48e",
            "claw": "#f7f2dc",
            "flame_out": "#e84418",
            "flame_mid": "#f58a22",
            "flame_in": "#ffe048",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.74),
        sculpt_segs=16,
        sculpt_rings=10,
        sculpt_protrude=0.007,
    )
    tail_tip = (0.0, 0.78, 0.64)
    _register_fx("flame", "Tail", tail_tip, (0.0, 0.80, 1.00))

    def _add_charmeleon_flame(part: core.Part, base: Vector, height: float, radius: float):
        """Multi-layered teardrop tail flame solidly anchored into the tail tip."""
        prev_kind = part.mat_kind
        prev_tag = part.tag
        part.mat_kind = "emissive"
        bx, by, bz = base

        part.tag = "fx_a"
        in_sec = core.Sec(
            [
                (bz - height * 0.03, by, radius * 0.26, radius * 0.26, radius * 0.26),
                (bz + height * 0.18, by - radius * 0.04, radius * 0.56, radius * 0.52, radius * 0.50),
                (bz + height * 0.44, by - radius * 0.03, radius * 0.46, radius * 0.42, radius * 0.42),
                (bz + height * 0.70, by, radius * 0.22, radius * 0.20, radius * 0.20),
            ]
        )
        in_rings = [[V((p.x + bx, p.y, p.z)) for p in in_sec.ring(z, 10)] for z in in_sec.z]
        in_vr = part.loft(
            in_rings,
            lambda k, _i: "flame_in" if k <= 1 else "flame_mid",
            closed=True,
            cap_start="flame_in",
        )
        part.fan(in_vr[-1], V((bx + radius * 0.02, by + radius * 0.02, bz + height * 0.88)), "flame_in")

        part.tag = "fx_b"
        outer_sec = core.Sec(
            [
                (bz - height * 0.06, by, radius * 0.28, radius * 0.28, radius * 0.28),
                (bz + height * 0.07, by + radius * 0.01, radius * 0.64, radius * 0.58, radius * 0.58),
                (bz + height * 0.25, by + radius * 0.03, radius * 0.82, radius * 0.68, radius * 0.74),
                (bz + height * 0.48, by + radius * 0.04, radius * 0.64, radius * 0.54, radius * 0.60),
                (bz + height * 0.72, by + radius * 0.04, radius * 0.36, radius * 0.30, radius * 0.36),
                (bz + height * 0.90, by + radius * 0.03, radius * 0.14, radius * 0.12, radius * 0.14),
            ]
        )
        out_rings = []
        for k, z in enumerate(outer_sec.z):
            ring = outer_sec.ring(z, 12)
            adj = []
            for p in ring:
                if p.y < by - radius * 0.12 and 1 <= k <= 4:
                    adj.append(V((p.x * 0.72 + bx, by - radius * 0.12, p.z)))
                else:
                    adj.append(V((p.x + bx, p.y, p.z)))
            out_rings.append(adj)
        out_vr = part.loft(
            out_rings,
            lambda k, i: "flame_in" if (k in (1, 2) and i in (11, 0)) else ("flame_mid" if k <= 2 else "flame_out"),
            closed=True,
            cap_start="flame_mid",
        )
        part.fan(out_vr[-1], V((bx - radius * 0.02, by + radius * 0.05, bz + height * 1.06)), "flame_out")

        tongue_specs = (
            (0.0, 1.08, 0.54, 0.22, 0.36, "flame_in", "flame_mid", "fx_a"),
            (1.15, 0.94, 0.48, 0.30, 0.42, "flame_mid", "flame_out", "fx_b"),
            (-1.15, 0.92, 0.48, -0.28, 0.42, "flame_mid", "flame_out", "fx_b"),
            (2.25, 0.82, 0.44, 0.32, 0.42, "flame_out", "flame_mid", "fx_b"),
            (-2.25, 0.80, 0.44, -0.32, 0.42, "flame_out", "flame_mid", "fx_b"),
        )
        for ang, h_mul, w_mul, twist, r_mul, p_top, p_bot, t_tag in tongue_specs:
            part.tag = t_tag
            sx, cy = math.sin(ang), math.cos(ang)
            sx_m, cy_m = math.sin(ang + twist), math.cos(ang + twist)
            sx_t, cy_t = math.sin(ang + twist * 0.5), math.cos(ang + twist * 0.5)
            b_pt = V((bx + sx * radius * r_mul, by + cy * radius * r_mul * 0.82, bz + height * 0.04))
            m_pt = V((bx + sx_m * radius * 0.78, by + cy_m * radius * 0.68, bz + height * 0.46 * h_mul))
            t_pt = V((bx + sx_t * radius * 0.16, by + cy_t * radius * 0.14, bz + height * h_mul))
            rad_out = V((-sx_m, -cy_m, 0.22)).normalized()
            curved_blade(
                part,
                b_pt,
                m_pt,
                t_pt,
                radius * w_mul,
                radius * w_mul * 1.04,
                radius * 0.24,
                p_top,
                p_bot,
                up_hint=rad_out,
            )

        part.tag = prev_tag
        part.mat_kind = prev_kind

    # --- Head: sleek reptilian cranium, fierce brow crests, blended jaw, swept-back cranial horn
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        # Prominent swept-back crimson cranial horn curving sleekly backward from upper skull
        tube(
            body,
            [
                (0.0, hy - 0.005, hz + 0.015),
                (0.0, hy + 0.095, hz + 0.048),
                (0.0, hy + 0.205, hz + 0.095),
                (0.0, hy + 0.315, hz + 0.152),
                (0.0, hy + 0.405, hz + 0.205),
            ],
            [(0.116, 0.106), (0.092, 0.084), (0.064, 0.058), (0.036, 0.034), (0.010, 0.010)],
            segs=12,
            samples=3,
            ventral=(0, 0, -1),
            pal=lambda t, i: "main_dk" if (core.ring_sym_dist(i, 12) <= 1 and t > 0.22) else "main",
            cs="main",
            ce="main",
        )
        # Occipital skull volume blending horn seamlessly into back of head
        body.sphere((0.0, hy + 0.068, hz + 0.022), 0.134, 0.138, 0.122, "main", segs=12, rings=6)
        # Smoothly blended reptilian lower jaw & cheek fullness below Joe's face (zero lip step)
        body.sphere((0.0, hy - 0.048, hz - 0.096), 0.096, 0.078, 0.044, "main", segs=10, rings=5)
        for side in (1, -1):
            body.sphere((0.094 * side, hy - 0.044, hz - 0.046), 0.062, 0.068, 0.050, "main", segs=10, rings=5)
            brow_pts = [
                V((0.024 * side, hy - 0.122, hz + 0.112)),
                V((0.092 * side, hy - 0.104, hz + 0.122)),
                V((0.132 * side, hy - 0.050, hz + 0.094)),
                V((0.092 * side, hy - 0.072, hz + 0.084)),
                V((0.024 * side, hy - 0.102, hz + 0.088)),
            ]
            body.bevel_plate(brow_pts, V((0.0, 0.052, -0.012)), "main_hi", "main_dk", "main", bevel=0.22)

    # --- Athletic V-shouldered pear torso + sleek neck bridge with flush symmetric pale-cream belly
    body.tag = "body"
    with mat_slot(body, "matte"):
        neck_sec = core.Sec(
            [
                (0.64, -0.048, 0.134, 0.118, 0.138),
                (0.75, -0.082, 0.112, 0.100, 0.118),
                (0.84, -0.108, 0.102, 0.092, 0.108),
            ],
            pf=0.92,
            pb=1.0,
        )
        neck_front = core.ring_front_set(18, 1)
        neck_back = core.ring_back_set(18, 2)
        body.loft(
            [neck_sec.ring(z, 18) for z in neck_sec.z],
            lambda k, i: "cream" if (k <= 1 and i in neck_front) else ("main_dk" if i in neck_back else "main"),
            closed=True,
            cap_start="main",
            cap_end="main",
        )

        torso_sec = core.Sec(
            [
                (0.20, 0.062, 0.134, 0.122, 0.140),
                (0.27, 0.044, 0.194, 0.172, 0.196),
                (0.35, 0.026, 0.214, 0.188, 0.208),
                (0.44, 0.008, 0.196, 0.172, 0.192),
                (0.53, -0.012, 0.176, 0.152, 0.174),
                (0.61, -0.032, 0.156, 0.136, 0.156),
                (0.66, -0.050, 0.134, 0.118, 0.138),
            ],
            pf=0.90,
            pb=1.0,
        )
        t_segs = 20
        t_rings = [torso_sec.ring(z, t_segs) for z in torso_sec.z]
        belly_wide = core.ring_front_set(t_segs, 3)
        belly_mid = core.ring_front_set(t_segs, 2)
        belly_tip = core.ring_front_set(t_segs, 1)
        t_back = core.ring_back_set(t_segs, 3)

        def _torso_pal(k: int, i: int) -> str:
            if k == 0 and i in belly_mid:
                return "cream_sh"
            if k in (1, 2) and i in belly_wide:
                return "cream"
            if k in (3, 4) and i in belly_mid:
                return "cream"
            if k == 5 and i in belly_tip:
                return "cream"
            return "main_dk" if i in t_back else "main"

        body.loft(t_rings, _torso_pal, closed=True, cap_start="main_dk", cap_end="main")

    # --- Lively wider forward-reaching bent 3-clawed battle arms seated deeply in shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.128 * side, -0.028, 0.608), 0.068, 0.068, 0.066, "main", segs=10, rings=6)
        body.tag = tag
        sh = V((0.112 * side, -0.028, 0.606))
        el = V((0.228 * side, -0.066, 0.556))
        fa = V((0.242 * side, -0.175, 0.562))
        wr = V((0.198 * side, -0.268, 0.585))
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh, el, fa, wr],
                [(0.062, 0.060), (0.052, 0.050), (0.046, 0.044), (0.040, 0.038)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main_hi",
            )
            body.sculpted_claw_hand(
                wr,
                V((-0.34 * side, -0.88, -0.18)).normalized(),
                V((0.16 * side, -0.16, 0.97)).normalized(),
                V((0.92 * side, -0.34 * side, 0.0)).normalized(),
                0.048,
                "main_hi",
                "claw",
                fingers=3,
            )

    # --- Muscular bent thighs with planted 3-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((0.130 * side, 0.032, 0.312), 0.116, 0.126, 0.114, "main", segs=10, rings=6)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.106 * side, 0.032, 0.312), 0.110, 0.120),
                    ((0.160 * side, -0.056, 0.194), 0.088, 0.098),
                    ((0.154 * side, 0.008, 0.100), 0.062, 0.068),
                    ((0.154 * side, -0.020, 0.040), 0.054, 0.060),
                ],
                lambda k, _i: "main" if k <= 3 else "main_dk",
                segs=10,
                cap_start="main",
                cap_end="main",
                smooth_path=True,
            )
            arched_paw(
                body,
                0.154 * side,
                -0.072,
                0.0,
                0.126,
                0.184,
                0.062,
                "main",
                pal_claw="claw",
                claw_count=3,
                claw_len=0.056,
                claw_r=0.016,
                toe_pal="main_hi",
            )

    # --- Sweeping tapered crimson tail (symmetric cream underside) + multi-layered teardrop flame
    body.tag = "tail"
    tail_ctrl = [(0.0, 0.08, 0.31), (0.0, 0.28, 0.24), (0.0, 0.50, 0.26), (0.0, 0.68, 0.41), tail_tip]
    tail_rad = [(0.130, 0.122), (0.102, 0.096), (0.076, 0.072), (0.054, 0.052), (0.034, 0.034)]
    with mat_slot(body, "matte"):
        tube(
            body,
            tail_ctrl,
            tail_rad,
            segs=12,
            samples=3,
            ventral=(0, 0, -1),
            pal=lambda t, i: ("cream_sh" if t < 0.35 else "cream") if (core.ring_sym_dist(i, 12) <= 1 and t < 0.82) else "main",
            cs="main_dk",
            ce="flame_mid",
        )
    _add_charmeleon_flame(body, V(tail_tip) - V((0.0, 0.0, 0.018)), height=0.38, radius=0.140)

    bones = _joe_bones_biped(
        (0.0, 0.03, 0.34),
        (0.0, -0.08, 0.78),
        head_c,
        head_r,
        (0.0, 0.10, 0.31),
        tail_tip,
        ((0.128, -0.028, 0.608), (0.198, -0.268, 0.585)),
        ((-0.128, -0.028, 0.608), (-0.198, -0.268, 0.585)),
        ((0.130, 0.032, 0.312), (0.154, -0.020, 0.04)),
        ((-0.130, 0.032, 0.312), (-0.154, -0.020, 0.04)),
        root=(0.0, 0.03, 0.22),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #010 Caterpie -- S-arched segmented emerald caterpillar, cream ventral belly, ring-spots, Y-osmeterium
# --------------------------------------------------------------------------------------
def build_caterpie_b1a(spec: dict):
    head_c = (0.0, -0.29, 0.495)
    head_r = (0.205, 0.190, 0.188)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "belly": "#f6ecc0",
            "belly_dk": "#ded092",
            "spot": "#f6df58",
            "spot_dk": "#d4b630",
            "main_dk": "#2e8a34",
            "y_red": "#e23428",
            "y_hi": "#ff6e5c",
            "y_dk": "#a81d18",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.78),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    # Subtle sculpted cheek & brow contour unifying the head with the proud S-arched thorax
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere((0.155 * side, -0.265, 0.465), 0.068, 0.072, 0.070, "main", segs=10, rings=6)
        body.sphere((0.0, -0.230, 0.415), 0.165, 0.150, 0.135, "main_dk", segs=12, rings=6)

    # Lively S-arched segmented caterpillar body + upturned bright-yellow tail-tip (single continuous loft, closed=True)
    # Segments arch down from proud head into plump mid-belly, then curl gracefully upward into the yellow tail tip.
    seg_nodes = [
        # (y, z, rx, rz, tag, role)  role: "neck" | "green" | "tail_yel"
        (-0.265, 0.405, 0.162, 0.152, "body", "neck"),
        (-0.195, 0.330, 0.178, 0.162, "body", "green"),
        (-0.105, 0.268, 0.196, 0.174, "body", "green"),
        (0.045, 0.215, 0.212, 0.184, "body", "green"),
        (0.205, 0.208, 0.206, 0.180, "body", "green"),
        (0.365, 0.242, 0.184, 0.164, "body", "green"),
        (0.510, 0.318, 0.154, 0.140, "tail", "green"),
        (0.625, 0.422, 0.118, 0.110, "tail", "green"),
        (0.710, 0.532, 0.084, 0.080, "tail", "green"),
        (0.758, 0.622, 0.056, 0.056, "tail", "tail_yel"),
        (0.766, 0.695, 0.044, 0.044, "tail", "tail_yel"),
        (0.736, 0.745, 0.022, 0.022, "tail", "tail_yel"),
    ]

    # Build smooth catmull spine centers and inject crisp inter-segment creases between green segments
    raw_pts = [V((0.0, s[0], s[1])) for s in seg_nodes]
    raw_rads = [V((s[2], s[3], 0.0)) for s in seg_nodes]
    stations = []  # (pos, rx, rz, tag, role, is_crease)
    for k in range(len(seg_nodes)):
        p_cur = raw_pts[k]
        rx_c, rz_c = raw_rads[k].x, raw_rads[k].y
        tag_c, role_c = seg_nodes[k][4], seg_nodes[k][5]
        stations.append((p_cur, rx_c, rz_c, tag_c, role_c, False))
        if k < len(seg_nodes) - 1:
            p_nxt = raw_pts[k + 1]
            rx_n, rz_n = raw_rads[k + 1].x, raw_rads[k + 1].y
            tag_n, role_n = seg_nodes[k + 1][4], seg_nodes[k + 1][5]
            is_green_pair = (role_c == "green" and role_n == "green") or (role_c == "neck" and role_n == "green")
            if is_green_pair:
                p_a = p_cur.lerp(p_nxt, 0.28)
                p_m = p_cur.lerp(p_nxt, 0.50)
                p_b = p_cur.lerp(p_nxt, 0.72)
                stations.append((p_a, rx_c * 0.96 + rx_n * 0.04, rz_c * 0.96 + rz_n * 0.04, tag_c, role_c, False))
                stations.append((p_m, 0.5 * (rx_c + rx_n) * 0.88, 0.5 * (rz_c + rz_n) * 0.88, tag_n, role_c, True))
                stations.append((p_b, rx_c * 0.04 + rx_n * 0.96, rz_c * 0.04 + rz_n * 0.96, tag_n, role_n, False))
            else:
                p_m = p_cur.lerp(p_nxt, 0.50)
                stations.append((p_m, 0.5 * (rx_c + rx_n), 0.5 * (rz_c + rz_n), tag_n, role_n, False))

    n_seg = 18
    rings = []
    ring_meta = []
    m_st = len(stations)
    with mat_slot(body, "matte"):
        for idx, (pos, rx, rz, tag, role, is_crease) in enumerate(stations):
            tan = stations[min(idx + 1, m_st - 1)][0] - stations[max(idx - 1, 0)][0]
            if tan.length < 1e-6:
                tan = V((0.0, 1.0, 0.0))
            tan.normalize()
            # Ventral direction points downward (-Z) perpendicular to tangent; lat points strictly +X
            lat = V((1.0, 0.0, 0.0))
            vent = lat.cross(tan).normalized()
            if vent.z > 0.0:
                vent = -vent
            ring = []
            for i in range(n_seg):
                th = 2.0 * math.pi * i / n_seg
                # i=0 is exact ventral center; i and n_seg-i are exact L/R mirror pairs
                pt = pos + vent * (rz * math.cos(th)) + lat * (rx * math.sin(th))
                ring.append(pt)
            rings.append(ring)
            ring_meta.append((tag, role, is_crease))

        # Loft with per-ring bone tags so tail bends cleanly
        vr = []
        for ring, (tag, _role, _cr) in zip(rings, ring_meta):
            body.tag = tag
            vr.append([body.vert(p) for p in ring])
        for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
            _tag, role_k, cr_k = ring_meta[k]
            _tag_n, role_n, cr_n = ring_meta[k + 1]
            crease = cr_k or cr_n
            for i in range(n_seg):
                j = (i + 1) % n_seg
                # Symmetric angular distance from ventral centerline (i=0)
                d_i = min(i, n_seg - i)
                d_j = min(j, n_seg - j)
                is_ventral = (d_i <= 2 and d_j <= 2) or (d_i + d_j <= 4)
                if role_k == "tail_yel" or role_n == "tail_yel":
                    p_name = "belly" if (k >= len(vr) - 3) else "spot"
                elif is_ventral and role_k != "neck":
                    p_name = "belly_dk" if crease else "belly"
                else:
                    p_name = "main_dk" if crease else "main"
                body.face((a[i], a[j], b[j], b[i]), p_name)
        body.face(vr[0][::-1], "main_dk")
        body.face(vr[-1], "belly")
        body.sphere((0.0, 0.736, 0.745), 0.025, 0.025, 0.028, "belly", segs=10, rings=6)

        # Flush segmented cream-yellow ventral belly pads adding subtle plump belly contour under segs 1..4
        body.tag = "body"
        for by, bz, brx, bry, brz in (
            (-0.105, 0.145, 0.132, 0.088, 0.062),
            (0.045, 0.082, 0.146, 0.092, 0.066),
            (0.205, 0.076, 0.142, 0.090, 0.064),
            (0.365, 0.120, 0.124, 0.082, 0.058),
        ):
            body.sphere((0.0, by, bz), brx, bry, brz, "belly", segs=12, rings=6)

        # Bold symmetric golden-yellow flank oval ring-spots contoured flush along segments 1..4
        spot_specs = [
            ("body", -0.105, 0.275, 0.194, 0.048, 0.044, 0.28),
            ("body", 0.045, 0.222, 0.210, 0.054, 0.048, 0.12),
            ("body", 0.205, 0.215, 0.204, 0.052, 0.046, -0.08),
            ("body", 0.365, 0.250, 0.182, 0.044, 0.040, -0.25),
        ]
        for stag, sy, sz, flank_x, ry_sp, rz_sp, tilt_x in spot_specs:
            body.tag = stag
            for side in (1, -1):
                # Outer beveled golden-yellow oval ring contoured onto flank + flush inner emerald core
                n_ring = 12
                out_ring = []
                mid_ring = []
                in_ring = []
                for idx_r in range(n_ring):
                    ang = 2.0 * math.pi * idx_r / n_ring
                    dy = ry_sp * math.cos(ang)
                    dz = rz_sp * math.sin(ang)
                    # Follow body curve slightly inward around outer rim
                    x_base = (flank_x - 0.012) * side
                    x_crest = (flank_x + 0.008) * side
                    x_in = (flank_x + 0.010) * side
                    dy_rot = dy * math.cos(tilt_x) - dz * math.sin(tilt_x)
                    dz_rot = dy * math.sin(tilt_x) + dz * math.cos(tilt_x)
                    out_ring.append(V((x_base, sy + dy_rot, sz + dz_rot)))
                    mid_ring.append(V((x_crest, sy + dy_rot * 0.72, sz + dz_rot * 0.72)))
                    in_ring.append(V((x_in, sy + dy_rot * 0.44, sz + dz_rot * 0.44)))
                v_out = [body.vert(p) for p in out_ring]
                v_mid = [body.vert(p) for p in mid_ring]
                v_in = [body.vert(p) for p in in_ring]
                v_ctr = body.vert(V(((flank_x + 0.011) * side, sy, sz)))
                for idx_r in range(n_ring):
                    nxt_r = (idx_r + 1) % n_ring
                    if side == 1:
                        body.face((v_out[idx_r], v_out[nxt_r], v_mid[nxt_r], v_mid[idx_r]), "spot")
                        body.face((v_mid[idx_r], v_mid[nxt_r], v_in[nxt_r], v_in[idx_r]), "spot_dk")
                        body.face((v_in[idx_r], v_in[nxt_r], v_ctr), "main")
                    else:
                        body.face((v_out[nxt_r], v_out[idx_r], v_mid[idx_r], v_mid[nxt_r]), "spot")
                        body.face((v_mid[nxt_r], v_mid[idx_r], v_in[idx_r], v_in[nxt_r]), "spot_dk")
                        body.face((v_in[nxt_r], v_in[idx_r], v_ctr), "main")

        # Cute paired yellow suction-cup prolegs planted cleanly underneath segments 1 & 3 (grounded at Z=0.005)
        for tag_l, tag_r, y_p, x_p, z_sock, z_pad in (
            ("arm_l", "arm_r", -0.105, 0.112, 0.118, 0.044),
            ("leg_l", "leg_r", 0.175, 0.122, 0.098, 0.040),
        ):
            for side, tag in ((1, tag_l), (-1, tag_r)):
                body.tag = tag
                body.sphere((x_p * side, y_p, z_sock), 0.046, 0.048, 0.048, "main_dk", segs=10, rings=6)
                body.sphere(((x_p + 0.008) * side, y_p, z_pad), 0.048, 0.054, 0.042, "spot", segs=10, rings=6)

    # Iconic bold glossy crimson Y-shaped osmeterium horn rooted deeply inside skull above Joe's brow
    body.tag = "head"
    with mat_slot(body, "gloss"):
        # Deep skull-anchored stem + sturdy brow collar
        body.sphere((0.0, -0.295, 0.672), 0.048, 0.044, 0.032, "y_dk", segs=10, rings=6)
        stem_top = (0.0, -0.320, 0.760)
        catmull_tube(
            body,
            [V((0.0, -0.280, 0.590)), V((0.0, -0.300, 0.675)), V(stem_top)],
            [(0.044, 0.044), (0.040, 0.040), (0.034, 0.034)],
            segs=10,
            samples=2,
            pal_fn="y_red",
            cap_start="y_dk",
            cap_end="y_red",
        )
        for side in (1, -1):
            tip_c = (0.145 * side, -0.372, 0.902)
            catmull_tube(
                body,
                [
                    V((0.008 * side, -0.320, 0.752)),
                    V((0.068 * side, -0.348, 0.818)),
                    V((0.118 * side, -0.365, 0.868)),
                    V(tip_c),
                ],
                [(0.032, 0.032), (0.028, 0.028), (0.030, 0.030), (0.030, 0.030)],
                segs=10,
                samples=2,
                pal_fn=lambda k, tot: "y_hi" if k >= tot - 2 else "y_red",
                cap_start="y_red",
                cap_end="y_hi",
            )
            body.sphere(tip_c, 0.031, 0.031, 0.031, "y_hi", segs=10, rings=6)

    bones = [
        ("Root", None, (0.0, 0.12, 0.12), (0.0, 0.10, 0.24)),
        ("Body", "Root", (0.0, 0.10, 0.24), (0.0, -0.20, 0.36)),
        ("Head", "Body", (0.0, -0.20, 0.36), (0.0, -0.29, 0.64)),
        ("Tail", "Body", (0.0, 0.44, 0.27), (0.0, 0.76, 0.72)),
        ("Arm.L", "Body", (0.11, -0.105, 0.12), (0.12, -0.105, 0.01)),
        ("Arm.R", "Body", (-0.11, -0.105, 0.12), (-0.12, -0.105, 0.01)),
        ("Leg.L", "Root", (0.12, 0.175, 0.10), (0.13, 0.175, 0.01)),
        ("Leg.R", "Root", (-0.12, 0.175, 0.10), (-0.13, 0.175, 0.01)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quadruped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #011 Metapod -- crescent-shaped angular chrysalis, sharp dorsal ridge, faceted plates
# --------------------------------------------------------------------------------------
def build_metapod_b1a(spec: dict):
    flush_c = (0.0, -0.105, 0.725)
    flush_r = (0.172, 0.172, 0.150)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "plate_hi": "#92de64",
            "plate_mid": "#5ab844",
            "plate_dk": "#36782a",
            "seam": "#295e20",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="head",
        flush_rim="seam",
        flush_rim_width=0.012,
        flush_protrude=0.016,
    )

    body.tag = "body"
    # Iconic Gen-1 Metapod curved crescent emerald pupa:
    # - Continuous smooth crescent comma curve from forward-tilted top apex down through arched chest
    #   and smooth rounded belly into the upturned lower tail point (zero waist pinch!).
    # - Crisp narrow dark-green armor seam grooves (no thick black stripes)
    # - Sharp angular dorsal back-peak projecting cleanly from mid-back (+Y)
    # - Recessed front visor plane so Joe's full face (eyes, nose, mouth, chin) clears cleanly
    pupa_shape = [
        (0.00, -1.02),   # 0: front center ridge
        (0.38, -0.96),   # 1: front-right bevel
        (0.72, -0.72),   # 2: right cheek
        (0.94, -0.32),   # 3: right front-flank
        (1.00, 0.10),    # 4: right lateral edge
        (0.86, 0.52),    # 5: right back slope
        (0.56, 0.88),    # 6: right dorsal bevel
        (0.24, 1.08),    # 7: right dorsal keel
        (0.00, 1.18),    # 8: dorsal spine ridge (+Y)
        (-0.24, 1.08),   # 9: left dorsal keel
        (-0.56, 0.88),   # 10: left dorsal bevel
        (-0.86, 0.52),   # 11: left back slope
        (-1.00, 0.10),   # 12: left lateral edge
        (-0.94, -0.32),  # 13: left front-flank
        (-0.72, -0.72),  # 14: left cheek
        (-0.38, -0.96),  # 15: front-left bevel
    ]
    n_p = len(pupa_shape)

    # Smooth continuous crescent spine from upturned tail-tip (+Y) -> curved belly -> chest -> visor -> top horn
    hull_stations = [
        ((0.0, 0.58, 0.28), (0.014, 0.016), "hi"),
        ((0.0, 0.50, 0.22), (0.056, 0.056), "mid"),
        ((0.0, 0.41, 0.18), (0.098, 0.096), "mid"),
        ((0.0, 0.31, 0.165), (0.138, 0.132), "seam"),
        ((0.0, 0.20, 0.170), (0.176, 0.166), "mid"),
        ((0.0, 0.09, 0.192), (0.208, 0.192), "mid"),
        ((0.0, -0.01, 0.232), (0.228, 0.206), "seam"),
        ((0.0, -0.07, 0.295), (0.240, 0.214), "mid"),
        ((0.0, -0.11, 0.380), (0.248, 0.218), "mid"),
        ((0.0, -0.125, 0.470), (0.246, 0.214), "seam"),
        ((0.0, -0.122, 0.555), (0.234, 0.194), "mid"),
        ((0.0, -0.112, 0.640), (0.214, 0.168), "mid"),
        ((0.0, -0.105, 0.725), (0.194, 0.156), "mid"),   # face center station
        ((0.0, -0.104, 0.805), (0.166, 0.144), "mid"),
        ((0.0, -0.110, 0.885), (0.126, 0.118), "mid"),
        ((0.0, -0.124, 0.965), (0.076, 0.078), "mid"),
        ((0.0, -0.146, 1.035), (0.028, 0.032), "hi"),
        ((0.0, -0.158, 1.065), (0.010, 0.012), "hi"),
    ]

    with mat_slot(body, "matte"):
        pts = [V(s[0]) for s in hull_stations]
        m_st = len(pts)
        rings = []
        # Walk backwards from top apex (where tan ~ +Z and fwd = -Y) so frame stays 100% continuous with zero twist!
        prev_fwd = V((0.0, -1.0, 0.0))
        fwd_list = [None] * m_st
        for k in range(m_st - 1, -1, -1):
            tan = pts[min(k + 1, m_st - 1)] - pts[max(k - 1, 0)]
            if tan.length < 1e-6:
                tan = V((0.0, 0.0, 1.0))
            tan.normalize()
            lat = V((1.0, 0.0, 0.0))
            fwd = tan.cross(lat)
            if fwd.length < 1e-5:
                fwd = prev_fwd
            else:
                fwd.normalize()
                if fwd.dot(prev_fwd) < 0.0:
                    fwd = -fwd
            prev_fwd = fwd
            fwd_list[k] = fwd

        for k, (pos, (rx, ry), _) in enumerate(hull_stations):
            lat = V((1.0, 0.0, 0.0))
            fwd = fwd_list[k]
            visor_t = max(0.0, 1.0 - abs(pos[2] - 0.725) / 0.145)
            ring = []
            for ax, ay in pupa_shape:
                ay_eff = ay
                if visor_t > 0.0 and ay < -0.25:
                    ay_eff = ay * (1.0 - 0.18 * visor_t)
                ring.append(V(pos) + lat * (rx * ax) + fwd * (-ry * ay_eff))
            rings.append(ring)

        vr = [[body.vert(p) for p in ring] for ring in rings]
        for k in range(len(vr) - 1):
            b2 = hull_stations[k + 1][2]
            for i in range(n_p):
                j = (i + 1) % n_p
                d = core.ring_sym_dist(i, n_p)
                if b2 == "seam":
                    nm = "plate_dk"
                elif d <= 1 or d >= 7:
                    nm = "plate_hi"
                elif d in (3, 4, 5):
                    nm = "plate_dk"
                else:
                    nm = "plate_mid"
                body.face((vr[k][i], vr[k][j], vr[k + 1][j], vr[k + 1][i]), nm)
        body.face(vr[0][::-1], "plate_dk")
        body.face(vr[-1], "plate_hi")

        # Swept-back angular dorsal back-peak integrated seamlessly into the upper-mid back (+Y)
        dorsal_rings = [
            [
                V((0.000, -0.02, 0.31)),
                V((0.098, 0.02, 0.37)),
                V((0.062, 0.16, 0.43)),
                V((0.000, 0.22, 0.45)),
                V((-0.062, 0.16, 0.43)),
                V((-0.098, 0.02, 0.37)),
            ],
            [
                V((0.000, 0.00, 0.45)),
                V((0.096, 0.06, 0.49)),
                V((0.058, 0.25, 0.54)),
                V((0.000, 0.34, 0.56)),
                V((-0.058, 0.25, 0.54)),
                V((-0.096, 0.06, 0.49)),
            ],
            [
                V((0.000, 0.02, 0.58)),
                V((0.072, 0.10, 0.60)),
                V((0.036, 0.32, 0.63)),
                V((0.000, 0.41, 0.65)),
                V((-0.036, 0.32, 0.63)),
                V((-0.072, 0.10, 0.60)),
            ],
            [
                V((0.000, 0.00, 0.72)),
                V((0.054, 0.06, 0.72)),
                V((0.028, 0.20, 0.71)),
                V((0.000, 0.28, 0.71)),
                V((-0.028, 0.20, 0.71)),
                V((-0.054, 0.06, 0.72)),
            ],
            [
                V((0.000, -0.04, 0.86)),
                V((0.032, 0.01, 0.85)),
                V((0.016, 0.08, 0.83)),
                V((0.000, 0.12, 0.82)),
                V((-0.016, 0.08, 0.83)),
                V((-0.032, 0.01, 0.85)),
            ],
        ]
        body.loft(
            dorsal_rings,
            lambda k, i: "plate_hi" if i in (2, 3) else ("plate_dk" if i in (0, 5) else "plate_mid"),
            closed=True,
            cap_start="plate_dk",
            cap_end="plate_hi",
        )

        # Continuous chiseled V-brow armor crest right above Joe's eyes (no center gap, sleek fit)
        brow_shape = [(0.0, 0.90), (0.92, 0.18), (0.58, -0.78), (-0.58, -0.78), (-0.92, 0.18)]
        tube(
            body,
            [
                V((-0.145, -0.155, 0.595)),
                V((-0.168, -0.172, 0.735)),
                V((-0.095, -0.204, 0.852)),
                V((0.000, -0.214, 0.882)),
                V((0.095, -0.204, 0.852)),
                V((0.168, -0.172, 0.735)),
                V((0.145, -0.155, 0.595)),
            ],
            [
                (0.024, 0.018),
                (0.028, 0.020),
                (0.026, 0.020),
                (0.022, 0.018),
                (0.026, 0.020),
                (0.028, 0.020),
                (0.024, 0.018),
            ],
            samples=2,
            ventral=(0.0, -1.0, 0.0),
            pal=lambda t, i: "plate_hi" if i in (0, 4) else "plate_mid",
            cs="plate_dk",
            ce="plate_dk",
            shape=brow_shape,
        )

    bones = [
        ("Root", None, (0.0, 0.05, 0.08), (0.0, 0.02, 0.24)),
        ("Body", "Root", (0.0, 0.02, 0.24), (0.0, -0.10, 0.58)),
        ("Head", "Body", (0.0, -0.10, 0.58), (0.0, -0.16, 1.07)),
        ("Tail", "Root", (0.0, 0.22, 0.18), (0.0, 0.56, 0.28)),
        ("Arm.L", "Body", (0.14, -0.05, 0.46), (0.20, -0.05, 0.40)),
        ("Arm.R", "Body", (-0.14, -0.05, 0.46), (-0.20, -0.05, 0.40)),
        ("Leg.L", "Root", (0.08, 0.04, 0.16), (0.08, 0.02, 0.08)),
        ("Leg.R", "Root", (-0.08, 0.04, 0.16), (-0.08, 0.02, 0.08)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="biped",
        face_target=flush_c,
        hover_z=0.032,
        weight_overrides={
            "body": lambda co: {"Body": 1.0 - core.smooth(0.54, 0.60, co.z), "Head": core.smooth(0.54, 0.60, co.z)},
        },
    )


# --------------------------------------------------------------------------------------
# #008 Wartortle -- crisp blue turtle body, feathered ears, brown shell, non-clipping curled tail
# --------------------------------------------------------------------------------------
def build_wartortle_b1a(spec: dict):
    from mathutils import Euler  # local import allowed inside function body

    head_c = (0.0, -0.05, 0.72)
    head_r = (0.188, 0.178, 0.162)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "shell": "#8b5632",
            "shell_hi": "#b57242",
            "rim": "#f3eee2",
            "ear_hi": "#e4f2ff",
            "claw": "#f5f0e0",
            "plastron_dk": "#d8ceb4",
            "foam": "#ffffff",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.82, 0.78),
        sculpt_segs=14,
        sculpt_rings=8,
    )

    def _wave_ear_feather(side: int, ctrl: list[Vector], widths: list[float], thicks: list[float], pal_tip: str = "ear_hi"):
        pts = core.catmull(ctrl, samples=3)
        ws = core.catmull([V((w, 0.0, 0.0)) for w in widths], samples=3)
        ts = core.catmull([V((t, 0.0, 0.0)) for t in thicks], samples=3)
        m = len(pts)
        # Sweep blade plane diagonally outward/backward so ear reads heroically in front, 3/4, AND side views
        plane_n = V((0.28 * side, 0.88, -0.36)).normalized()
        rings = []
        for i, p in enumerate(pts):
            t = i / (m - 1)
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            nrm = (plane_n - tan * plane_n.dot(tan)).normalized()
            lat = tan.cross(nrm).normalized()
            w = max(0.005, ws[i].x)
            h = max(0.004, ts[i].x)
            # Crisp cambered diamond-wing cross-section (thick central quill + beveled trailing edge)
            rings.append(
                [
                    p + lat * w,
                    p + lat * (w * 0.35) + nrm * (h * 0.75),
                    p + nrm * h,
                    p - lat * (w * 0.35) + nrm * (h * 0.75),
                    p - lat * w,
                    p - lat * (w * 0.35) - nrm * (h * 0.65),
                    p - nrm * (h * 0.85),
                    p + lat * (w * 0.35) - nrm * (h * 0.65),
                ]
            )
        vr = body.loft(rings, lambda k, _idx: pal_tip if k >= int(m * 0.48) else "wing", closed=True, cap_start="wing")
        tip_dir = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], pts[-1] + tip_dir * 0.016, pal_tip)

    # --- Head: subtle sculpted turtle cheeks/brow + gracefully swept-back feathered wave-ears deeply seated in temples ---
    body.tag = "head"
    with mat_slot(body, "body"):
        for side in (1, -1):
            body.sphere((0.096 * side, head_c[1] - 0.018, head_c[2] - 0.052), 0.058, 0.058, 0.044, "main", segs=9, rings=5)
            brow_pts = [
                V((0.016 * side, head_c[1] - 0.148, head_c[2] + 0.082)),
                V((0.102 * side, head_c[1] - 0.118, head_c[2] + 0.078)),
                V((0.156 * side, head_c[1] - 0.044, head_c[2] + 0.068)),
                V((0.128 * side, head_c[1] + 0.004, head_c[2] + 0.126)),
                V((0.052 * side, head_c[1] - 0.058, head_c[2] + 0.142)),
                V((0.004 * side, head_c[1] - 0.102, head_c[2] + 0.128)),
            ]
            body.bevel_plate(brow_pts, V((0.0, 0.040, -0.010)), "main", "inner", "main", bevel=0.30)

    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Deeply rooted temple tuft inside skull (zero base_out overhang)
            body.sphere((0.120 * side, head_c[1] + 0.024, head_c[2] + 0.032), 0.054, 0.054, 0.052, "wing", segs=8, rings=5)
            # Three tightly shingled, swept-back, curved feathered wave-ear blades arching outward & backward
            _wave_ear_feather(
                side,
                [
                    V((0.118 * side, 0.00, 0.745)),
                    V((0.235 * side, 0.11, 0.840)),
                    V((0.355 * side, 0.25, 0.945)),
                    V((0.405 * side, 0.37, 1.005)),
                ],
                [0.054, 0.088, 0.068, 0.014],
                [0.028, 0.032, 0.022, 0.008],
            )
            _wave_ear_feather(
                side,
                [
                    V((0.122 * side, 0.01, 0.735)),
                    V((0.245 * side, 0.12, 0.790)),
                    V((0.355 * side, 0.24, 0.845)),
                    V((0.390 * side, 0.34, 0.880)),
                ],
                [0.050, 0.080, 0.060, 0.012],
                [0.026, 0.028, 0.020, 0.007],
            )
            _wave_ear_feather(
                side,
                [
                    V((0.122 * side, 0.02, 0.720)),
                    V((0.220 * side, 0.12, 0.742)),
                    V((0.305 * side, 0.22, 0.768)),
                    V((0.330 * side, 0.29, 0.782)),
                ],
                [0.044, 0.066, 0.046, 0.010],
                [0.024, 0.025, 0.018, 0.007],
            )

    # --- Heroic athletic cobalt-periwinkle torso with flush strictly L/R symmetric cream plastron ---
    body.tag = "body"
    segs = 16
    with mat_slot(body, "body"):
        def _wt_torso_pal(t: float, i: int) -> str:
            d = core.ring_sym_dist(i, segs)
            if 0.08 < t < 0.88:
                if d <= 1:
                    # Subtle horizontal plastron plate crease bands (strictly L/R symmetric)
                    if 0.33 < t < 0.39 or 0.59 < t < 0.65:
                        return "plastron_dk"
                    return "hi"
                if d == 2 and 0.16 < t < 0.78:
                    return "plastron_dk"
            return "main"

        tube(
            body,
            [
                V((0.0, 0.01, 0.19)),
                V((0.0, 0.00, 0.30)),
                V((0.0, -0.01, 0.42)),
                V((0.0, -0.02, 0.54)),
                V((0.0, -0.04, 0.62)),
            ],
            [(0.192, 0.172), (0.242, 0.208), (0.246, 0.212), (0.206, 0.180), (0.140, 0.128)],
            segs=segs,
            samples=2,
            ventral=(0.0, -1.0, 0.0),
            pal=_wt_torso_pal,
            cs="main",
            ce="main",
        )
        neck_bridge(body, (0.0, -0.04, 0.60), 0.128, 0.114, head_c, (0.8, 0.8, 0.8), "main", segs=12, head_r=head_r)

    # --- Domed mahogany-brown carapace shell + seamless closed torus white rim + hexagonal scutes ---
    with mat_slot(body, "body"):
        body.sphere((0.0, 0.115, 0.42), 0.278, 0.195, 0.246, "shell", segs=14, rings=8)
        rim_tilt = Euler((math.radians(-5.0), 0.0, 0.0), "XYZ").to_matrix()
        rim_segs = 16
        rim_prof = [
            (0.224, 0.214, -0.024),
            (0.272, 0.248, -0.012),
            (0.286, 0.258, 0.016),
            (0.262, 0.238, 0.036),
            (0.224, 0.214, 0.026),
            (0.224, 0.214, -0.024),
        ]
        rim_rings = []
        for rx_r, rz_r, dy_r in rim_prof:
            ring = []
            for i in range(rim_segs):
                a = 2.0 * math.pi * i / rim_segs
                local = V((rx_r * math.cos(a), dy_r, rz_r * math.sin(a)))
                ring.append(V((0.0, 0.048, 0.42)) + rim_tilt @ local)
            rim_rings.append(ring)
        body.loft(rim_rings, "rim", closed=True)

        scute_specs = [
            ((0.0, 0.232, 0.542), 0.082, 0.066, (-0.48, 0.0, 0.0), "shell_hi"),
            ((0.0, 0.296, 0.422), 0.104, 0.086, (0.0, 0.0, 0.0), "shell_hi"),
            ((0.0, 0.232, 0.296), 0.082, 0.066, (0.48, 0.0, 0.0), "shell_hi"),
            ((0.168, 0.205, 0.485), 0.068, 0.058, (-0.28, 0.0, 0.60), "shell"),
            ((-0.168, 0.205, 0.485), 0.068, 0.058, (-0.28, 0.0, -0.60), "shell"),
            ((0.168, 0.205, 0.355), 0.068, 0.058, (0.28, 0.0, 0.60), "shell"),
            ((-0.168, 0.205, 0.355), 0.068, 0.058, (0.28, 0.0, -0.60), "shell"),
        ]
        for c_pt, rx, rz, rot_e, pk in scute_specs:
            c_vec = V(c_pt)
            rot_m = Euler(rot_e, "XYZ").to_matrix()
            hex_outer = [
                c_vec + rot_m @ V((rx * math.cos(a), 0.0, rz * math.sin(a)))
                for a in (math.pi / 6 + k * math.pi / 3 for k in range(6))
            ]
            body.bevel_plate(hex_outer, rot_m @ V((0.0, 0.014, 0.0)), pk, "shell", "shell_hi", bevel=0.34)

    # --- Lively outstretched 3-clawed cobalt arms seated cleanly into shoulders ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.188 * side, -0.028, 0.505), 0.072, 0.068, 0.066, "main", segs=9, rings=5)
        body.tag = tag
        sh = V((0.205 * side, -0.032, 0.505))
        el = V((0.308 * side, -0.088, 0.445))
        wr = V((0.292 * side, -0.192, 0.382))
        body.sphere(sh, 0.064, 0.060, 0.060, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.058, 0.056), (0.050, 0.048), (0.042, 0.040)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, V((-0.14 * side, -0.84, -0.44)).normalized(), V((0, 0, 1)), V((side, 0, 0)), 0.044, "main", "claw", fingers=3)

    # --- Sturdy planted 3-clawed legs grounded at Z=0 ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.155 * side, 0.01, 0.22), 0.105, 0.105, 0.098, "main", segs=9, rings=5)
        body.tag = tag
        hip = V((0.165 * side, 0.01, 0.22))
        knee = V((0.188 * side, -0.055, 0.125))
        ank = V((0.175 * side, -0.015, 0.045))
        body.limb([(hip, 0.098, 0.100), (knee, 0.076, 0.078), (ank, 0.058, 0.060)], "main", segs=9, cap_start="main", cap_end="main")
        arched_paw(body, 0.175 * side, -0.078, 0.0, 0.116, 0.185, 0.056, "main", pal_claw="claw", claw_count=3, claw_len=0.044, claw_r=0.015)

    # --- Grand, billowing, curled white-frosted ocean-wave cloud tail rising dynamically behind shell ---
    body.tag = "tail"
    with mat_slot(body, "matte"):
        tail_ctrl = [
            V((0.0, 0.16, 0.22)),
            V((0.0, 0.34, 0.20)),
            V((0.0, 0.55, 0.29)),
            V((0.0, 0.66, 0.47)),
            V((0.0, 0.60, 0.67)),
            V((0.0, 0.45, 0.74)),
            V((0.0, 0.34, 0.64)),
            V((0.0, 0.37, 0.53)),
            V((0.0, 0.45, 0.54)),
        ]
        tail_rad = [
            (0.088, 0.086),
            (0.142, 0.128),
            (0.195, 0.165),
            (0.202, 0.168),
            (0.168, 0.146),
            (0.124, 0.112),
            (0.084, 0.078),
            (0.052, 0.048),
            (0.024, 0.024),
        ]
        catmull_tube(
            body,
            tail_ctrl,
            tail_rad,
            segs=14,
            samples=3,
            pal_fn=lambda k, i: "foam" if (k >= 17 or (k >= 6 and i in (1, 2, 3, 4))) else ("ear_hi" if k >= 5 else "wing"),
            cap_start="main",
            cap_end="foam",
            up_hint=V((1.0, 0.0, 0.0)),
        )
        # Sculpted billowing ocean-wave crest curls along outer spine & side wave scrolls (zero protruding balls!)
        for c_b, c_m, c_t, wb, wm, th, pk_a, pk_b in (
            (V((0.0, 0.63, 0.42)), V((0.0, 0.71, 0.66)), V((0.0, 0.53, 0.82)), 0.165, 0.185, 0.082, "ear_hi", "foam"),
            (V((0.0, 0.60, 0.65)), V((0.0, 0.46, 0.80)), V((0.0, 0.31, 0.68)), 0.135, 0.145, 0.068, "foam", "ear_hi"),
        ):
            curved_blade(body, c_b, c_m, c_t, wb, wm, th, pk_a, pk_b, up_hint=V((0.0, 0.6, 0.8)))
        for side in (1, -1):
            curved_blade(
                body,
                V((0.095 * side, 0.52, 0.34)),
                V((0.155 * side, 0.64, 0.50)),
                V((0.115 * side, 0.55, 0.67)),
                0.105,
                0.118,
                0.048,
                "ear_hi",
                "wing",
                up_hint=V((side * 0.6, 0.6, 0.5)),
            )

    bones = _joe_bones_biped(
        (0.0, 0.01, 0.22),
        (0.0, -0.02, 0.60),
        head_c,
        head_r,
        (0.0, 0.16, 0.22),
        (0.0, 0.58, 0.58),
        ((0.205, -0.032, 0.505), (0.292, -0.192, 0.382)),
        ((-0.205, -0.032, 0.505), (-0.292, -0.192, 0.382)),
        ((0.165, 0.01, 0.22), (0.175, -0.078, 0.02)),
        ((-0.165, 0.01, 0.22), (-0.175, -0.078, 0.02)),
        root=(0.0, 0.0, 0.15),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #012 Butterfree -- sculpted multi-lobed wings, curved vein ribs, rounded blue hands/feet, curled antennae
# --------------------------------------------------------------------------------------
def build_butterfree_b1a(spec: dict):
    head_c = (0.0, -0.09, 0.67)
    head_r = (0.182, 0.164, 0.154)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "vein": "#161822",
            "wing_w": "#fbfcfe",
            "wing_tint": "#e4ecf9",
            "ant": "#232532",
            "ant_tip": "#181a24",
            "body_hi": "#645ab0",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=14,
        sculpt_rings=8,
    )

    body.tag = "body"
    # Plump velvety deep-violet-indigo faceted butterfly body + smooth neck bridge
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.0, 0.405), 0.205, 0.192, 0.232, "main", segs=14, rings=9)
        body.sphere((0.0, -0.02, 0.385), 0.162, 0.164, 0.185, "body_hi", segs=12, rings=7)
        neck_bridge(body, (0.0, -0.04, 0.56), 0.128, 0.118, head_c, (0.8, 0.8, 0.8), "main", segs=12, head_r=head_r)

        # Cute plump pale-sky-blue forward-held oval mittens (tagged body so wing flaps never pull them loose)
        body.tag = "body"
        for side in (1, -1):
            sh = V((0.125 * side, -0.10, 0.445))
            paw = V((0.095 * side, -0.205, 0.425))
            catmull_tube(
                body,
                [sh, V((0.128 * side, -0.155, 0.435)), paw],
                [(0.042, 0.040), (0.044, 0.042), (0.036, 0.036)],
                segs=8,
                samples=2,
                pal_fn="hi",
                cap_start="main",
                cap_end="hi",
            )
            body.sphere(paw, 0.044, 0.056, 0.038, "hi", segs=9, rings=5)

        # Cute plump pale-sky-blue oval feet seated cleanly inside body-tagged hip sockets
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = "body"
            body.sphere((0.092 * side, -0.02, 0.235), 0.058, 0.058, 0.058, "main", segs=8, rings=5)
            body.tag = tag
            hip_f = V((0.092 * side, -0.02, 0.235))
            ank_f = V((0.112 * side, -0.075, 0.155))
            toe_f = V((0.118 * side, -0.125, 0.115))
            catmull_tube(
                body,
                [hip_f, ank_f, toe_f],
                [(0.048, 0.046), (0.056, 0.058), (0.044, 0.046)],
                segs=9,
                samples=2,
                pal_fn="hi",
                cap_start="main",
                cap_end="hi",
            )
            body.sphere(toe_f + V((0.0, -0.015, -0.008)), 0.046, 0.068, 0.042, "hi", segs=9, rings=5)

    # Graceful curved dark-charcoal antennae deeply seated in skull
    body.tag = "head"
    with mat_slot(body, "body"):
        for side in (1, -1):
            tip_p = V((0.26 * side, -0.06, 1.12))
            catmull_tube(
                body,
                [
                    V((0.052 * side, -0.08, 0.72)),
                    V((0.075 * side, -0.125, 0.86)),
                    V((0.155 * side, -0.135, 1.02)),
                    V((0.235 * side, -0.095, 1.10)),
                    tip_p,
                ],
                [(0.020, 0.020), (0.015, 0.015), (0.014, 0.014), (0.017, 0.017), (0.024, 0.024)],
                segs=7,
                samples=3,
                pal_fn="ant",
                cap_start="main",
                cap_end="ant_tip",
            )
            body.sphere(tip_p, 0.028, 0.026, 0.032, "ant_tip", segs=7, rings=4)

    # Helper: closed smooth beveled vein-rim loop + continuous stained-glass membrane + connected internal vein graph
    def _wing_pt(side: int, x: float, z: float) -> Vector:
        # Graceful backward dihedral sweep (~14 deg) for volumetric 3/4 silhouette
        return V((x * side, 0.048 + max(0.0, x - 0.05) * 0.24, z))

    def _closed_vein_loop(pts: list[Vector], r_xz_fn, r_y: float = 0.013, segs: int = 6):
        n = len(pts)
        # Subdivide each edge smoothly with catmull interpolation while closing seamlessly
        ext = [pts[-1]] + pts + [pts[0], pts[1]]
        dense = []
        rads = []
        sub = 3
        for i in range(n):
            p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
            r1 = r_xz_fn(i)
            r2 = r_xz_fn((i + 1) % n)
            for k in range(sub):
                t = k / sub
                q = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)
                dense.append(q)
                rads.append(r1 * (1.0 - t) + r2 * t)
        m = len(dense)
        rings = []
        for i in range(m):
            p_prev = dense[(i - 1) % m]
            p_curr = dense[i]
            p_next = dense[(i + 1) % m]
            tan = (p_next - p_prev).normalized()
            n_y = V((0.0, 1.0, 0.0))
            in_dir = tan.cross(n_y)
            if in_dir.length < 1e-4:
                in_dir = V((1.0, 0.0, 0.0))
            in_dir.normalize()
            nrm = in_dir.cross(tan).normalized()
            rx = rads[i]
            rings.append(
                [
                    p_curr + in_dir * rx,
                    p_curr + in_dir * (rx * 0.45) + nrm * r_y,
                    p_curr - in_dir * (rx * 0.45) + nrm * r_y,
                    p_curr - in_dir * rx,
                    p_curr - in_dir * (rx * 0.45) - nrm * r_y,
                    p_curr + in_dir * (rx * 0.45) - nrm * r_y,
                ]
            )
        body.loft(rings + [rings[0]], "vein", closed=True)

    def _vein_rib(ctrl: list[Vector], r_xz: float = 0.012, r_y: float = 0.0125, segs: int = 6):
        catmull_tube(
            body,
            ctrl,
            [(r_xz, r_y)] * len(ctrl),
            segs=segs,
            samples=2,
            pal_fn="vein",
            cap_start="vein",
            cap_end="vein",
            up_hint=V((0.0, 1.0, 0.0)),
        )

    def _wing_membrane(side: int, c_pts: list[Vector], root_pt: Vector):
        # Thin pure-white faceted membrane (±0.0045m) so raised black veins (±0.013m) read crisply on BOTH faces
        pts = c_pts if side == 1 else c_pts[::-1]
        half_t = 0.0045
        mid_pts = [root_pt.lerp(p, 0.62) for p in pts]
        in_pts = [root_pt.lerp(p, 0.24) for p in pts]
        in_f = [p + V((0.0, -half_t, 0.0)) for p in in_pts]
        mid_f = [p + V((0.0, -half_t, 0.0)) for p in mid_pts]
        out_f = [p + V((0.0, -half_t, 0.0)) for p in pts]
        out_b = [p + V((0.0, half_t, 0.0)) for p in pts]
        mid_b = [p + V((0.0, half_t, 0.0)) for p in mid_pts]
        in_b = [p + V((0.0, half_t, 0.0)) for p in in_pts]

        def _wpal(k: int, _i: int) -> str:
            if k in (0, 4):
                return "wing_tint"
            if k == 2:
                return "vein"
            return "wing_w"

        vr = body.loft([in_f, mid_f, out_f, out_b, mid_b, in_b], _wpal, closed=True)
        body.fan(vr[0], root_pt + V((0.0, -half_t, 0.0)), "wing_tint", closed=True, flip=True)
        body.fan(vr[-1], root_pt + V((0.0, half_t, 0.0)), "wing_tint", closed=True, flip=False)

    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = "body"
            body.sphere((0.088 * side, 0.075, 0.47), 0.048, 0.044, 0.048, "main", segs=7, rings=4)
            body.sphere((0.088 * side, 0.085, 0.38), 0.042, 0.040, 0.042, "main", segs=7, rings=4)
            body.tag = tag

            # --- MASSIVE, broad, gracefully scalloped pure-white UPPER FOREWING ---
            fw_root = _wing_pt(side, 0.06, 0.47)
            body.sphere(fw_root, 0.036, 0.032, 0.036, "main", segs=7, rings=4)
            fw_2d = [
                (0.06, 0.50), (0.26, 0.77), (0.48, 0.96), (0.72, 1.04),
                (0.88, 0.97), (0.93, 0.82), (0.89, 0.66), (0.80, 0.50),
                (0.66, 0.39), (0.44, 0.35), (0.22, 0.37), (0.06, 0.42),
            ]
            fw_pts = [_wing_pt(side, x, z) for x, z in fw_2d]
            _wing_membrane(side, fw_pts, fw_root)
            _closed_vein_loop(
                fw_pts,
                lambda idx: 0.032 if 2 <= idx <= 7 else (0.020 if idx in (1, 8) else 0.014),
                r_y=0.014,
            )

            # Connected Gen-1 Butterfree forewing stained-glass discal cell & radiating veins (zero floating lines!)
            dc_top = fw_root.lerp(fw_pts[2], 0.46) + V((0.0, 0.0, 0.02))
            dc_mid = fw_root.lerp(fw_pts[4], 0.48)
            dc_bot = fw_root.lerp(fw_pts[7], 0.44) - V((0.0, 0.0, 0.01))
            _vein_rib([fw_root, dc_top, fw_pts[2]], r_xz=0.013)
            _vein_rib([fw_root, dc_bot, fw_pts[7]], r_xz=0.013)
            _vein_rib([dc_top, dc_mid, dc_bot], r_xz=0.013)
            _vein_rib([dc_top, fw_pts[3]], r_xz=0.014)
            _vein_rib([dc_mid, fw_pts[4]], r_xz=0.015)
            _vein_rib([dc_mid, fw_pts[5]], r_xz=0.014)
            _vein_rib([dc_bot, fw_pts[6]], r_xz=0.013)
            _vein_rib([fw_root, fw_root.lerp(fw_pts[8], 0.50), fw_pts[8]], r_xz=0.012)
            _vein_rib([fw_root, fw_root.lerp(fw_pts[9], 0.52), fw_pts[9]], r_xz=0.012)
            # Bold marginal vein cusps & iconic apex dark swells along outer trailing edge
            for m_idx in (3, 4, 5, 6, 7):
                in_d = (fw_root - fw_pts[m_idx]).normalized()
                c_len = 0.088 if m_idx in (3, 4) else 0.064
                c_rad = 0.038 if m_idx in (3, 4) else 0.030
                body.cone(fw_pts[m_idx] - in_d * 0.005, fw_pts[m_idx] + in_d * c_len, (c_rad, 0.015), "vein", segs=6, r_tip=0.009)
            # Secondary stained-glass cross-vein linking outer forewing apex cells
            _vein_rib([dc_top.lerp(fw_pts[3], 0.55), dc_mid.lerp(fw_pts[4], 0.55), dc_mid.lerp(fw_pts[5], 0.52)], r_xz=0.011)

            # --- Broad rounded pure-white LOWER HINDWING ---
            hw_root = _wing_pt(side, 0.06, 0.37)
            hw_2d = [
                (0.06, 0.38), (0.34, 0.38), (0.62, 0.29), (0.72, 0.16),
                (0.64, 0.045), (0.44, 0.025), (0.22, 0.11), (0.06, 0.24),
            ]
            hw_pts = [_wing_pt(side, x, z) for x, z in hw_2d]
            _wing_membrane(side, hw_pts, hw_root)
            _closed_vein_loop(
                hw_pts,
                lambda idx: 0.028 if 2 <= idx <= 5 else 0.015,
                r_y=0.0135,
            )
            # Connected hindwing inner cell & radiating veins meeting the outer margin cleanly
            hc_1 = hw_root.lerp(hw_pts[1], 0.52)
            hc_2 = hw_root.lerp(hw_pts[3], 0.50)
            hc_3 = hw_root.lerp(hw_pts[5], 0.50)
            _vein_rib([hw_root, hc_1, hw_pts[1]], r_xz=0.012)
            _vein_rib([hw_root, hc_3, hw_pts[5]], r_xz=0.012)
            _vein_rib([hc_1, hc_2, hc_3], r_xz=0.012)
            _vein_rib([hc_1, hw_pts[2]], r_xz=0.012)
            _vein_rib([hc_2, hw_pts[3]], r_xz=0.012)
            _vein_rib([hc_2, hw_pts[4]], r_xz=0.012)
            _vein_rib([hw_root, hw_root.lerp(hw_pts[6], 0.5), hw_pts[6]], r_xz=0.011)
            for m_idx in (2, 3, 4, 5):
                in_d = (hw_root - hw_pts[m_idx]).normalized()
                body.cone(hw_pts[m_idx] - in_d * 0.005, hw_pts[m_idx] + in_d * 0.052, (0.026, 0.014), "vein", segs=6, r_tip=0.007)

    bones = _joe_bones_biped(
        (0.0, 0.0, 0.34),
        (0.0, -0.02, 0.56),
        head_c,
        head_r,
        (0.0, 0.14, 0.32),
        (0.0, 0.24, 0.28),
        ((0.10, 0.07, 0.47), (0.75, 0.26, 0.80)),
        ((-0.10, 0.07, 0.47), (-0.75, 0.26, 0.80)),
        ((0.105, -0.02, 0.24), (0.105, -0.06, 0.16)),
        ((-0.105, -0.02, 0.24), (-0.105, -0.06, 0.16)),
        root=(0.0, 0.0, 0.22),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.22)


# --------------------------------------------------------------------------------------
# #014 Kakuna -- tall slender curved golden cocoon, dome helmet top, folded collar crease
# --------------------------------------------------------------------------------------
def build_kakuna_b1a(spec: dict):
    flush_c = (0.0, -0.088, 0.760)
    flush_r = (0.162, 0.164, 0.136)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"crease": "#2b1e0d", "ochre_dk": "#9c6d18", "gold_mid": "#dfb030", "gold_hi": "#fae27e"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.72, 0.68),
        flush_tag="head",
        flush_rim="crease",
        flush_rim_width=0.016,
        flush_protrude=0.014,
    )

    # 16-sided sleek hexagonal-faceted armored pupa cross-section (symmetric around X=0, idx 0 at -Y front)
    pupa_shape = [
        (0.00, -1.04),
        (0.40, -0.94),
        (0.76, -0.64),
        (0.98, -0.22),
        (0.98, 0.22),
        (0.78, 0.64),
        (0.42, 0.94),
        (0.00, 1.05),
        (-0.42, 0.94),
        (-0.78, 0.64),
        (-0.98, 0.22),
        (-0.98, -0.22),
        (-0.76, -0.64),
        (-0.40, -0.94),
    ]
    n_p = len(pupa_shape)

    with mat_slot(body, "matte"):
        # 1) Sleek sculpted armored chrysalis hull with crisp lower abdominal segments & domed hood
        stations = [
            ((0.0, -0.012, 0.02), (0.016, 0.016), "ochre_dk"),
            ((0.0, -0.006, 0.08), (0.056, 0.054), "gold_mid"),
            ((0.0, 0.004, 0.14), (0.096, 0.090), "gold_mid"),
            ((0.0, 0.008, 0.16), (0.090, 0.085), "ochre_dk"),
            ((0.0, 0.014, 0.23), (0.132, 0.124), "gold_mid"),
            ((0.0, 0.014, 0.25), (0.126, 0.118), "ochre_dk"),
            ((0.0, 0.010, 0.33), (0.162, 0.150), "gold_mid"),
            ((0.0, 0.008, 0.35), (0.156, 0.144), "ochre_dk"),
            ((0.0, -0.004, 0.44), (0.184, 0.168), "gold_mid"),
            ((0.0, -0.018, 0.52), (0.192, 0.174), "gold_mid"),
            ((0.0, -0.030, 0.58), (0.180, 0.164), "gold_mid"),
            ((0.0, -0.038, 0.61), (0.168, 0.154), "ochre_dk"),
            ((0.0, -0.043, 0.64), (0.166, 0.152), "ochre_dk"),
            ((0.0, -0.046, 0.67), (0.194, 0.178), "gold_mid"),
            ((0.0, -0.044, 0.74), (0.212, 0.192), "gold_mid"),
            ((0.0, -0.036, 0.81), (0.206, 0.186), "gold_mid"),
            ((0.0, -0.018, 0.89), (0.172, 0.158), "gold_mid"),
            ((0.0, 0.004, 0.96), (0.116, 0.110), "gold_mid"),
            ((0.0, 0.018, 1.02), (0.056, 0.054), "gold_hi"),
            ((0.0, 0.024, 1.05), (0.016, 0.016), "gold_hi"),
        ]
        rings = []
        for (cx, cy, cz), (rx, ry), _ in stations:
            rings.append([V((cx + rx * ax, cy + ry * ay, cz)) for ax, ay in pupa_shape])

        body.tag = "body"
        vr = [[body.vert(p) for p in ring] for ring in rings]

        for k in range(len(vr) - 1):
            band = stations[k + 1][2]
            for i in range(n_p):
                j = (i + 1) % n_p
                d = core.ring_sym_dist(i, n_p)
                if band == "ochre_dk":
                    nm = "ochre_dk"
                elif d <= 1:
                    nm = "gold_hi"
                elif d >= 5:
                    nm = "ochre_dk"
                else:
                    nm = "gold_mid"
                body.face((vr[k][i], vr[k][j], vr[k + 1][j], vr[k + 1][i]), nm)
        body.face(vr[0][::-1], "ochre_dk")
        body.face(vr[-1], "gold_hi")

        # 2) Subtle dorsal helmet keel ridge along the top-back of the pupa hood (clean front brow!)
        body.tag = "head"
        tube(
            body,
            [
                V((0.0, 0.022, 1.04)),
                V((0.0, 0.088, 0.97)),
                V((0.0, 0.140, 0.87)),
                V((0.0, 0.148, 0.74)),
            ],
            [(0.014, 0.014), (0.024, 0.020), (0.026, 0.022), (0.018, 0.016)],
            segs=6,
            samples=2,
            ventral=(0.0, -1.0, 0.0),
            pal="gold_hi",
            cs="gold_hi",
            ce="ochre_dk",
        )

        # 3) Iconic folded tie-like chest scarf & flush folded carapace flaps (strictly L/R symmetric)
        body.tag = "body"
        for side in (1, -1):
            # Angled V-collar shoulder scarf sweeping cleanly into center chest knot
            collar_pts = [
                V((0.150 * side, -0.035, 0.625)),
                V((0.170 * side, -0.125, 0.590)),
                V((0.095 * side, -0.195, 0.555)),
                V((0.012 * side, -0.214, 0.530)),
            ]
            body.bevel_plate(
                [
                    collar_pts[0] + V((0.0, 0.0, 0.024)),
                    collar_pts[1] + V((0.0, -0.010, 0.028)),
                    collar_pts[2] + V((0.0, -0.012, 0.026)),
                    collar_pts[3] + V((0.0, -0.010, 0.024)),
                    collar_pts[3] + V((0.0, -0.008, -0.022)),
                    collar_pts[2] + V((0.0, -0.008, -0.026)),
                    collar_pts[1] + V((0.0, -0.004, -0.026)),
                    collar_pts[0] + V((0.0, 0.006, -0.020)),
                ],
                lambda p: V((-p.x * 0.14, 0.030, 0.0)),
                "gold_hi",
                "ochre_dk",
                "gold_mid",
                bevel=0.22,
            )

            # Flush folded pupa forearm carapace plates hugging the chest cleanly (no sticking-out blobs!)
            arm_pts = [
                V((0.162 * side, -0.075, 0.560)),
                V((0.158 * side, -0.135, 0.485)),
                V((0.088 * side, -0.188, 0.405)),
                V((0.028 * side, -0.194, 0.345)),
                V((0.042 * side, -0.172, 0.332)),
                V((0.115 * side, -0.152, 0.382)),
                V((0.175 * side, -0.095, 0.460)),
                V((0.172 * side, -0.040, 0.535)),
            ]
            body.bevel_plate(
                arm_pts,
                lambda p: V((-p.x * 0.16, 0.030, 0.0)),
                "gold_hi",
                "ochre_dk",
                "gold_mid",
                bevel=0.20,
            )

        # Central folded necktie flap tapering cleanly down the front thorax
        tie_poly = [
            V((-0.036, -0.214, 0.555)),
            V((0.036, -0.214, 0.555)),
            V((0.048, -0.218, 0.465)),
            V((0.032, -0.200, 0.365)),
            V((0.000, -0.172, 0.285)),
            V((-0.032, -0.200, 0.365)),
            V((-0.048, -0.218, 0.465)),
        ]
        body.bevel_plate(tie_poly, V((0.0, 0.032, 0.0)), "gold_hi", "ochre_dk", "gold_mid", bevel=0.22)

    bones = [
        ("Root", None, (0.0, 0.02, 0.04), (0.0, 0.00, 0.24)),
        ("Body", "Root", (0.0, 0.00, 0.24), (0.0, -0.03, 0.63)),
        ("Head", "Body", (0.0, -0.03, 0.63), (0.0, 0.01, 0.98)),
        ("Tail", "Root", (0.0, 0.02, 0.12), (0.0, -0.01, 0.02)),
        ("Arm.L", "Body", (0.14, -0.04, 0.52), (0.16, -0.08, 0.44)),
        ("Arm.R", "Body", (-0.14, -0.04, 0.52), (-0.16, -0.08, 0.44)),
        ("Leg.L", "Root", (0.08, 0.01, 0.16), (0.08, 0.01, 0.04)),
        ("Leg.R", "Root", (-0.08, 0.01, 0.16), (-0.08, 0.01, 0.04)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="biped",
        face_target=flush_c,
        hover_z=0.02,
        weight_overrides={
            "body": lambda co: {"Body": 1.0 - core.smooth(0.58, 0.65, co.z), "Head": core.smooth(0.58, 0.65, co.z)},
        },
    )


def build_beedrill_b1a(spec: dict):
    head_c = (0.0, -0.10, 0.75)
    head_r = (0.168, 0.158, 0.150)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "vein": "#181922",
            "wing_w": "#f2f7fd",
            "wing_tint": "#dce8f7",
            "lance": "#f6f8fb",
            "lance_rib": "#e3eaf3",
            "ant": "#22232e",
            "thorax_hi": "#2d303c",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    body.tag = "body"
    with mat_slot(body, "matte"):
        # Vibrant golden-yellow insect thorax with dark chitin waist petiole (faithful Gen-1 Beedrill)
        tx_ctrl = [
            V((0.0, 0.045, 0.365)),
            V((0.0, 0.018, 0.435)),
            V((0.0, -0.015, 0.515)),
            V((0.0, -0.048, 0.605)),
        ]
        tx_rad = [(0.068, 0.068), (0.128, 0.122), (0.152, 0.140), (0.104, 0.098)]
        tube(
            body,
            tx_ctrl,
            tx_rad,
            segs=16,
            samples=3,
            ventral=(0.0, -1.0, 0.0),
            pal=lambda t, _i: "dark" if t < 0.24 else "main",
            cs="dark",
            ce="main",
        )
        # Golden-yellow dorsal thoracic pronotum shield & dark petiole waist sphere
        body.sphere((0.0, 0.025, 0.518), 0.120, 0.118, 0.100, "main", segs=12, rings=6)
        body.sphere((0.0, 0.048, 0.365), 0.062, 0.062, 0.056, "dark", segs=10, rings=5)
        neck_bridge(body, (0.0, -0.055, 0.605), 0.092, 0.088, head_c, (0.8, 0.8, 0.8), "main", segs=12, head_r=head_r)

        # Predominantly bright golden-yellow faceted hornet abdomen with two crisp slim black bands
        ab_ctrl = [
            V((0.0, 0.052, 0.368)),
            V((0.0, 0.175, 0.325)),
            V((0.0, 0.330, 0.245)),
            V((0.0, 0.460, 0.155)),
            V((0.0, 0.525, 0.108)),
        ]
        ab_rad = [
            (0.072, 0.072),
            (0.188, 0.182),
            (0.226, 0.218),
            (0.158, 0.152),
            (0.062, 0.062),
        ]
        tube(
            body,
            ab_ctrl,
            ab_rad,
            segs=18,
            samples=4,
            ventral=(0.0, 0.0, -1.0),
            pal=lambda t, _i: "dark" if (0.30 < t < 0.42 or 0.58 < t < 0.70) else "main",
            cs="main",
            ce="main",
        )
        # Sharp gleaming ivory-white faceted rear hornet stinger + golden-yellow tail collar
        body.sphere((0.0, 0.515, 0.115), 0.064, 0.062, 0.062, "main", segs=10, rings=5)
        with mat_slot(body, "gloss"):
            body.cone((0.0, 0.495, 0.125), (0.0, 0.725, 0.015), 0.056, "lance", segs=10, r_tip=0.004)

    # Bold curved elbowed dark antennae deeply seated in skull
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            ant_pts = [
                V((0.054 * side, -0.115, 0.805)),
                V((0.095 * side, -0.175, 0.955)),
                V((0.155 * side, -0.130, 1.035)),
                V((0.245 * side, -0.025, 1.035)),
                V((0.315 * side, 0.095, 0.975)),
            ]
            catmull_tube(
                body,
                ant_pts,
                [(0.022, 0.022), (0.018, 0.018), (0.017, 0.017), (0.014, 0.014), (0.009, 0.009)],
                segs=8,
                samples=3,
                pal_fn="ant",
                cap_start="main",
                cap_end="dark",
            )
            body.sphere(ant_pts[2], 0.022, 0.022, 0.022, "dark", segs=8, rings=4)

    # Articulated jet-black forearms wielding HUGE gleaming ivory-white faceted twin conical lance-stingers
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = V((0.132 * side, -0.025, 0.525))
        body.sphere(sh, 0.064, 0.062, 0.062, "thorax_hi", segs=10, rings=5)
        body.tag = tag
        el = V((0.238 * side, -0.068, 0.488))
        wr = V((0.268 * side, -0.168, 0.452))
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.036, 0.036), (0.032, 0.032), (0.044, 0.044)],
            segs=10,
            samples=2,
            pal_fn="dark",
            cap_start="dark",
            cap_end="dark",
        )
        body.sphere(el, 0.038, 0.038, 0.038, "thorax_hi", segs=8, rings=4)
        body.sphere(wr, 0.056, 0.056, 0.056, "dark", segs=10, rings=5)

        # Huge gleaming ivory-white faceted conical lance-stinger with flared wrist collar
        lance_dir = V((0.21 * side, -0.37, -0.11)).normalized()
        l_base = wr - lance_dir * 0.022
        l_len = 0.60
        l_pts = [l_base + lance_dir * (l_len * f) for f in (0.0, 0.07, 0.16, 0.30, 0.48, 0.66, 0.84, 1.0)]
        l_rads = [
            (0.056, 0.056),
            (0.118, 0.118),
            (0.124, 0.124),
            (0.104, 0.104),
            (0.078, 0.078),
            (0.050, 0.050),
            (0.022, 0.022),
            (0.004, 0.004),
        ]
        with mat_slot(body, "gloss"):
            tube(
                body,
                l_pts,
                l_rads,
                segs=12,
                samples=1,
                pal=lambda t, i: "dark" if t < 0.08 else ("lance_rib" if (t < 0.22 and i % 2 == 0) else "lance"),
                cs="dark",
                ce="lance",
                smooth=False,
            )

    # Folded slender black wasp hind legs with crisp joint articulation
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hip_l = V((0.095 * side, 0.022, 0.395))
        body.sphere(hip_l, 0.050, 0.050, 0.050, "dark", segs=8, rings=4)
        body.tag = tag
        knee_l = V((0.188 * side, -0.028, 0.315))
        ank_l = V((0.138 * side, 0.075, 0.168))
        foot_l = V((0.112 * side, -0.015, 0.075))
        catmull_tube(
            body,
            [hip_l, knee_l, ank_l, foot_l],
            [(0.028, 0.028), (0.023, 0.023), (0.017, 0.017), (0.010, 0.010)],
            segs=8,
            samples=2,
            pal_fn="dark",
            cap_start="dark",
            cap_end="thorax_hi",
        )
        body.sphere(knee_l, 0.027, 0.027, 0.027, "thorax_hi", segs=8, rings=4)
        body.sphere(ank_l, 0.021, 0.021, 0.021, "thorax_hi", segs=8, rings=4)

    # Dramatic swept-back angled double translucent veined insect wings (broad forewings + smaller hindwings)
    def _wing_pt(side: int, x: float, z: float, y_off: float, sweep_y: float) -> Vector:
        return V((x * side, y_off + max(0.0, x - 0.05) * sweep_y, z))

    def _closed_vein_loop(pts: list[Vector], r_xz_fn, r_y: float = 0.011):
        n = len(pts)
        ext = [pts[-1]] + pts + [pts[0], pts[1]]
        dense = []
        rads = []
        sub = 3
        for i in range(n):
            p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
            r1 = r_xz_fn(i)
            r2 = r_xz_fn((i + 1) % n)
            for k in range(sub):
                t = k / sub
                q = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)
                dense.append(q)
                rads.append(r1 * (1.0 - t) + r2 * t)
        m = len(dense)
        rings = []
        for i in range(m):
            p_prev = dense[(i - 1) % m]
            p_curr = dense[i]
            p_next = dense[(i + 1) % m]
            tan = (p_next - p_prev).normalized()
            n_y = V((0.0, 1.0, 0.0))
            in_dir = tan.cross(n_y)
            if in_dir.length < 1e-4:
                in_dir = V((1.0, 0.0, 0.0))
            in_dir.normalize()
            nrm = in_dir.cross(tan).normalized()
            rx = rads[i]
            rings.append(
                [
                    p_curr + in_dir * rx,
                    p_curr + in_dir * (rx * 0.45) + nrm * r_y,
                    p_curr - in_dir * (rx * 0.45) + nrm * r_y,
                    p_curr - in_dir * rx,
                    p_curr - in_dir * (rx * 0.45) - nrm * r_y,
                    p_curr + in_dir * (rx * 0.45) - nrm * r_y,
                ]
            )
        body.loft(rings + [rings[0]], "vein", closed=True)

    def _vein_rib(ctrl: list[Vector], r_xz: float = 0.009, r_y: float = 0.010, segs: int = 6):
        catmull_tube(
            body,
            ctrl,
            [(r_xz, r_y)] * len(ctrl),
            segs=segs,
            samples=2,
            pal_fn="vein",
            cap_start="vein",
            cap_end="vein",
            up_hint=V((0.0, 1.0, 0.0)),
        )

    def _wing_membrane(side: int, c_pts: list[Vector], root_pt: Vector):
        pts = c_pts if side == 1 else c_pts[::-1]
        half_t = 0.0045
        mid_pts = [root_pt.lerp(p, 0.58) + V((0.0, -0.010, 0.008)) for p in pts]
        edge_f = [p + V((0.0, -half_t, 0.0)) for p in pts]
        edge_b = [p + V((0.0, half_t, 0.0)) for p in pts]
        mid_f = [p + V((0.0, -half_t, 0.0)) for p in mid_pts]
        mid_b = [p + V((0.0, half_t, 0.0)) for p in mid_pts]
        vf_e = [body.vert(p) for p in edge_f]
        vb_e = [body.vert(p) for p in edge_b]
        vf_m = [body.vert(p) for p in mid_f]
        vb_m = [body.vert(p) for p in mid_b]
        vr_f = body.vert(root_pt + V((0.0, -half_t, 0.0)))
        vr_b = body.vert(root_pt + V((0.0, half_t, 0.0)))
        n = len(pts)
        for i in range(n):
            j = (i + 1) % n
            pal_f = "wing_tint" if i % 2 == 1 else "wing_w"
            body.face((vr_f, vf_m[i], vf_m[j]), "wing_tint")
            body.face((vf_m[i], vf_e[i], vf_e[j], vf_m[j]), pal_f)
            body.face((vr_b, vb_m[j], vb_m[i]), "wing_tint")
            body.face((vb_m[j], vb_e[j], vb_e[i], vb_m[i]), pal_f)
            body.face((vf_e[i], vb_e[i], vb_e[j], vf_e[j]), "wing_w")

    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = "body"
            body.sphere((0.088 * side, 0.068, 0.555), 0.042, 0.036, 0.040, "thorax_hi", segs=8, rings=4)
            body.sphere((0.082 * side, 0.088, 0.470), 0.034, 0.032, 0.034, "dark", segs=8, rings=4)
            body.tag = tag

            # Broad swept-back forewing
            fw_root = V((0.065 * side, 0.068, 0.555))
            body.sphere(fw_root, 0.028, 0.026, 0.028, "thorax_hi", segs=6, rings=4)
            fw_pts = [
                _wing_pt(side, x, z, y_off=0.068, sweep_y=0.46)
                for x, z in (
                    (0.06, 0.56),
                    (0.25, 0.79),
                    (0.50, 0.99),
                    (0.75, 1.07),
                    (0.84, 0.94),
                    (0.76, 0.75),
                    (0.54, 0.61),
                    (0.28, 0.54),
                )
            ]
            _wing_membrane(side, fw_pts, fw_root)
            _closed_vein_loop(fw_pts, lambda i: 0.016 if i in (0, 1, 2) else 0.011, r_y=0.011)
            c_cell = fw_root.lerp(fw_pts[3], 0.52) + V((0.0, -0.008, -0.025))
            c_low = fw_root.lerp(fw_pts[6], 0.56) + V((0.0, -0.006, 0.015))
            _vein_rib([fw_root, fw_root.lerp(c_cell, 0.5), c_cell, fw_pts[3]], r_xz=0.011)
            _vein_rib([fw_root, fw_root.lerp(c_low, 0.5), c_low, fw_pts[6]], r_xz=0.010)
            _vein_rib([c_cell, c_cell.lerp(fw_pts[4], 0.5), fw_pts[4]], r_xz=0.008)
            _vein_rib([c_cell, c_cell.lerp(fw_pts[5], 0.5), fw_pts[5]], r_xz=0.008)
            _vein_rib([c_cell, c_low], r_xz=0.009)
            _vein_rib([c_low, fw_pts[5]], r_xz=0.008)

            # Smaller tucked swept-back hindwing
            hw_root = V((0.065 * side, 0.090, 0.470))
            body.sphere(hw_root, 0.022, 0.022, 0.022, "dark", segs=6, rings=4)
            hw_pts = [
                _wing_pt(side, x, z, y_off=0.092, sweep_y=0.46)
                for x, z in (
                    (0.06, 0.48),
                    (0.28, 0.53),
                    (0.52, 0.49),
                    (0.66, 0.39),
                    (0.58, 0.28),
                    (0.36, 0.27),
                    (0.16, 0.36),
                )
            ]
            _wing_membrane(side, hw_pts, hw_root)
            _closed_vein_loop(hw_pts, lambda i: 0.013 if i in (0, 1) else 0.010, r_y=0.010)
            h_mid = hw_root.lerp(hw_pts[3], 0.54)
            _vein_rib([hw_root, h_mid, hw_pts[3]], r_xz=0.009)
            _vein_rib([hw_root, hw_root.lerp(hw_pts[5], 0.55), hw_pts[5]], r_xz=0.008)
            _vein_rib([h_mid, hw_pts[4]], r_xz=0.008)

    bones = _joe_bones_biped(
        (0.0, 0.0, 0.38),
        (0.0, -0.02, 0.60),
        head_c,
        head_r,
        (0.0, 0.08, 0.36),
        (0.0, 0.56, 0.12),
        ((0.132, -0.025, 0.525), (0.42, -0.45, 0.36)),
        ((-0.132, -0.025, 0.525), (-0.42, -0.45, 0.36)),
        ((0.095, 0.022, 0.395), (0.112, -0.015, 0.075)),
        ((-0.095, 0.022, 0.395), (-0.112, -0.015, 0.075)),
        root=(0.0, 0.0, 0.24),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.18)


# --------------------------------------------------------------------------------------
# #020 Raticate -- hunched upright rat stance, ragged dark-tipped ears, whiskers, buck teeth, naked tail
# --------------------------------------------------------------------------------------
def build_rattata_b1a(spec: dict):
    """Custom builder for Rattata (#019): lively crouching violet rodent with cream belly, upright cupped ears, whiskers, compact buck teeth & prominent curled tail."""
    head_c = (0.0, -0.30, 0.355)
    head_r = (0.162, 0.154, 0.142)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"teeth": "#f8f4e6", "ear_in": "#e8d5b0", "paw": "#f2dec4"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.86, 0.80),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    # Lively arched violet-purple rodent torso with flush integrated warm-cream belly/chest
    body.tag = "body"
    ctrl = [
        V((0.0, 0.27, 0.20)),
        V((0.0, 0.11, 0.28)),
        V((0.0, -0.07, 0.30)),
        V((0.0, -0.22, 0.32)),
    ]
    rads = [(0.145, 0.130), (0.192, 0.168), (0.168, 0.148), (0.125, 0.116)]
    segs_t = 16
    with mat_slot(body, "matte"):
        tube(
            body,
            ctrl,
            rads,
            segs=segs_t,
            samples=3,
            ventral=(0.0, 0.0, -1.0),
            pal=lambda t, i: "hi" if core.ring_sym_dist(i, segs_t) < (2 if t < 0.22 else 3) else "main",
            cs="main",
            ce="main",
        )
        # Muscular haunch & shoulder contours
        for side in (1, -1):
            body.sphere((0.128 * side, 0.17, 0.195), 0.095, 0.118, 0.098, "main", segs=8, rings=5)
            body.sphere((0.105 * side, -0.14, 0.215), 0.074, 0.082, 0.076, "main", segs=8, rings=5)

    # Head features: rounded-oval cupped purple ears, smooth cheek puffs, crisp whiskers, compact buck teeth
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Rounded-oval cupped mouse ears angled up/outward (compact, authentic Gen-1 Rattata proportions)
            leaf_tube(
                body,
                [
                    V((0.085 * side, head_c[1] + 0.015, head_c[2] + 0.075)),
                    V((0.155 * side, head_c[1] + 0.045, head_c[2] + 0.145)),
                    V((0.195 * side, head_c[1] + 0.070, head_c[2] + 0.212)),
                ],
                [0.056, 0.084, 0.032],
                [0.026, 0.024, 0.012],
                "main",
                "ear_in",
                trough=0.018,
                hint=(0.35 * side, -0.88, 0.25),
                segs=10,
                samples=3,
            )
            # Purple cheek puffs blending seamlessly into the skull sides
            body.sphere((0.102 * side, head_c[1] - 0.020, head_c[2] - 0.038), 0.054, 0.056, 0.048, "main", segs=8, rings=5)
            # Crisp slender cheek whiskers sweeping out & gently back
            for kz, ky, lx in ((0.020, 0.00, 0.255), (-0.014, 0.020, 0.235)):
                body.cone(
                    (0.118 * side, head_c[1] - 0.035 + ky, head_c[2] - 0.040 + kz),
                    (lx * side, head_c[1] + 0.035 + ky * 1.4, head_c[2] - 0.018 + kz * 1.5),
                    0.0065,
                    "hi",
                    segs=4,
                    r_tip=0.001,
                )
        # Cream lower muzzle pad tucked seamlessly under Joe's chin
        body.sphere((0.0, head_c[1] - 0.045, head_c[2] - 0.088), 0.068, 0.062, 0.032, "hi", segs=10, rings=5)

    # Cute compact twin ivory buck-teeth cleanly under the muzzle lip
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone(
                (0.014 * side, head_c[1] - 0.102, head_c[2] - 0.090),
                (0.013 * side, head_c[1] - 0.106, head_c[2] - 0.126),
                (0.011, 0.008),
                "teeth",
                segs=4,
                r_tip=0.005,
            )

    # Articulated grounded cream-pink paws & purple rodent limbs
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        _outward_quad_leg(body, True, side, tag, 0.108, 0.142, -0.155, 0.190, 0.056, 0.038, "main", "paw", pal_claw="horn", claw_count=3)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _outward_quad_leg(body, False, side, tag, 0.124, 0.160, 0.170, 0.205, 0.072, 0.042, "main", "paw", pal_claw="horn", claw_count=3)

    # Iconic long thick curling lavender-purple tail sweeping up prominently above the back so it reads from front & 3/4
    body.tag = "tail"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [
                V((0.00, 0.21, 0.20)),
                V((0.04, 0.42, 0.28)),
                V((0.12, 0.50, 0.44)),
                V((0.17, 0.44, 0.60)),
                V((0.12, 0.31, 0.66)),
                V((0.03, 0.26, 0.61)),
                V((-0.02, 0.32, 0.54)),
            ],
            [(0.056, 0.054), (0.046, 0.046), (0.040, 0.040), (0.034, 0.034), (0.028, 0.028), (0.021, 0.021), (0.015, 0.015)],
            segs=10,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    bones = [
        ("Root", None, (0.0, 0.03, 0.13), (0.0, 0.03, 0.25)),
        ("Body", "Root", (0.0, 0.03, 0.25), (0.0, -0.18, 0.32)),
        ("Head", "Body", (0.0, -0.18, 0.32), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.22, 0.20), (0.12, 0.44, 0.56)),
        ("Arm.L", "Body", (0.115, -0.155, 0.190), (0.142, -0.175, 0.02)),
        ("Arm.R", "Body", (-0.115, -0.155, 0.190), (-0.142, -0.175, 0.02)),
        ("Leg.L", "Root", (0.132, 0.170, 0.205), (0.160, 0.150, 0.02)),
        ("Leg.R", "Root", (-0.132, 0.170, 0.205), (-0.160, 0.150, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


def build_raticate_b1a(spec: dict):
    head_c = (0.0, -0.17, 0.56)
    head_r = (0.194, 0.176, 0.158)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "tail_pink": "#dfa98c",
            "ear_in": "#5e3c1b",
            "teeth": "#fbf7ea",
            "fur_dk": "#8b5e2e",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=20,
        sculpt_rings=10,
    )

    def _chisel_tooth(side: int):
        """Faceted chisel-shaped glossy ivory buck tooth cleanly tucked below Joe's chin."""
        cx = 0.026 * side
        w0, w1 = 0.021, 0.020
        t0, t1 = 0.017, 0.007
        y0, y1, y2 = -0.268, -0.294, -0.298
        z0, z1, z2 = 0.482, 0.428, 0.382
        rings = [
            [
                V((cx - w0, y0 - t0, z0)),
                V((cx + w0, y0 - t0, z0)),
                V((cx + w0, y0 + t0, z0)),
                V((cx - w0, y0 + t0, z0)),
            ],
            [
                V((cx - w0 * 1.04, y1 - t0 * 0.9, z1)),
                V((cx + w0 * 1.04, y1 - t0 * 0.9, z1)),
                V((cx + w0 * 1.04, y1 + t0 * 0.75, z1)),
                V((cx - w0 * 1.04, y1 + t0 * 0.75, z1)),
            ],
            [
                V((cx - w1, y2 - t1, z2)),
                V((cx + w1, y2 - t1, z2)),
                V((cx + w1, y2 + t1 * 0.65, z2)),
                V((cx - w1, y2 + t1 * 0.65, z2)),
            ],
        ]
        body.loft(rings, "teeth", closed=True, cap_start="teeth", cap_end="teeth")

    def _webbed_hind_foot(side: int):
        """Broad 3-toed webbed cream hind foot with distinct splayed digits and ivory claws."""
        fx = 0.184 * side
        arched_paw(body, fx, -0.065, 0.0, 0.128, 0.210, 0.048, "hi", pal_claw="horn", claw_count=3, claw_len=0.042, claw_r=0.013)
        # Sculpted webbed membranes spanning cleanly between the 3 splayed toes
        with mat_slot(body, "matte"):
            for toe_a, toe_b in ((-0.040, 0.0), (0.0, 0.040)):
                p0 = V((fx + toe_a * 0.65, -0.105, 0.022))
                p1 = V((fx + toe_a * 1.15, -0.175, 0.018))
                p2 = V((fx + toe_b * 1.15, -0.175, 0.018))
                p3 = V((fx + toe_b * 0.65, -0.105, 0.022))
                body.bevel_plate([p0, p1, p2, p3], V((0.0, 0.0, -0.016)), "hi", "hi", "hi", bevel=0.14)

    # Chunky, stout warm-tawny-brown & flush-cream-belly Gen-1 Raticate torso (24-seg smooth loft)
    body.tag = "body"
    zs = [0.16, 0.23, 0.30, 0.37, 0.44, 0.50, 0.55]
    sec = core.Sec(
        [
            (0.16, 0.13, 0.230, 0.205, 0.220),
            (0.26, 0.09, 0.305, 0.270, 0.285),
            (0.38, 0.02, 0.295, 0.260, 0.275),
            (0.49, -0.06, 0.245, 0.215, 0.228),
            (0.55, -0.12, 0.175, 0.160, 0.168),
        ],
        pf=0.96,
        pb=1.08,
    )
    n_seg = 24
    rings = [sec.ring(z, n_seg) for z in zs]

    def _raticate_belly(k: int, i: int) -> str:
        z_mid = 0.5 * (zs[k] + zs[k + 1])
        th = -math.pi / 2.0 + 2.0 * math.pi * (i + 0.5) / n_seg
        # Smooth symmetric cream belly widest at chest/mid-belly, tapering toward hips & neck
        if z_mid < 0.24:
            bw = 0.62
        elif z_mid < 0.42:
            bw = 0.78
        elif z_mid < 0.50:
            bw = 0.70
        else:
            bw = 0.54
        if math.sin(th) < 0.0 and abs(math.cos(th)) < bw:
            return "hi"
        return "main"

    with mat_slot(body, "matte"):
        body.loft(rings, _raticate_belly, closed=True, cap_start="main", cap_end="main")
        # Subtle back-neck/shoulder hunched fur ruff blending torso into head
        body.sphere((0.0, -0.02, 0.52), 0.185, 0.175, 0.125, "main", segs=12, rings=6)

    # Broad chubby cheeks, cream upper muzzle pad, twin glossy buck teeth, swept whiskers & rounded notched ears
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Chubby rounded cheeks seamlessly widening the rodent face silhouette
            body.sphere((0.128 * side, -0.175, 0.520), 0.082, 0.078, 0.068, "main", segs=10, rings=6)
            # Crisp swept-back cheek fur tufts framing the rodent jawline
            curved_blade(
                body,
                V((0.155 * side, -0.17, 0.525)),
                V((0.228 * side, -0.12, 0.545)),
                V((0.295 * side, -0.05, 0.575)),
                0.058,
                0.044,
                0.026,
                "main",
                "dark",
                up_hint=V((0.0, 0.0, 1.0)),
            )
            curved_blade(
                body,
                V((0.150 * side, -0.16, 0.485)),
                V((0.218 * side, -0.10, 0.495)),
                V((0.275 * side, -0.03, 0.512)),
                0.050,
                0.036,
                0.022,
                "main",
                "dark",
                up_hint=V((0.0, 0.0, 1.0)),
            )
            # Long graceful swept-back cream whiskers deeply seated inside cheeks
            for kz, ky, out_x, back_y, lift_z, r_b in (
                (0.036, -0.01, 0.44, 0.07, 0.085, 0.013),
                (0.002, -0.02, 0.49, 0.10, 0.035, 0.014),
                (-0.032, -0.01, 0.42, 0.09, -0.015, 0.012),
            ):
                catmull_tube(
                    body,
                    [
                        V((0.120 * side, -0.18 + ky, 0.51 + kz)),
                        V((0.245 * side, -0.17 + ky, 0.52 + kz * 1.2 + lift_z * 0.25)),
                        V((0.365 * side, -0.12 + ky + back_y * 0.5, 0.53 + kz * 1.4 + lift_z * 0.65)),
                        V((out_x * side, -0.06 + ky + back_y, 0.54 + kz * 1.5 + lift_z)),
                    ],
                    [(r_b, r_b), (r_b * 0.78, r_b * 0.78), (r_b * 0.48, r_b * 0.48), (0.004, 0.004)],
                    segs=6,
                    samples=2,
                    pal_fn="hi",
                    cap_start="hi",
                    cap_end="hi",
                )
        # Flush cream chin/upper-lip muzzle pad cleanly tucked below Joe's chin
        body.sphere((0.0, -0.265, 0.472), 0.076, 0.064, 0.038, "hi", segs=12, rings=6)
        for side in (1, -1):
            body.sphere((0.038 * side, -0.275, 0.478), 0.042, 0.040, 0.030, "hi", segs=8, rings=5)

    with mat_slot(body, "gloss"):
        for side in (1, -1):
            _chisel_tooth(side)

    # Compact rounded-almond dark-lined rodent ears deeply seated in upper skull
    with mat_slot(body, "matte"):
        for side in (1, -1):
            leaf_tube(
                body,
                [
                    V((0.105 * side, -0.140, 0.640)),
                    V((0.165 * side, -0.115, 0.705)),
                    V((0.205 * side, -0.095, 0.755)),
                    V((0.222 * side, -0.085, 0.782)),
                ],
                [0.048, 0.068, 0.056, 0.018],
                [0.028, 0.028, 0.022, 0.011],
                "main",
                "ear_in",
                trough=0.020,
                hint=(0.18 * side, -0.92, 0.22),
                segs=10,
                samples=3,
            )

    # Sturdy 3-clawed forepaws seated cleanly into muscular shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.188 * side, -0.06, 0.415), 0.084, 0.080, 0.076, "main", segs=10, rings=6)
        body.tag = tag
        body.sphere((0.196 * side, -0.075, 0.410), 0.072, 0.070, 0.066, "main", segs=9, rings=5)
        catmull_tube(
            body,
            [
                V((0.180 * side, -0.065, 0.415)),
                V((0.218 * side, -0.155, 0.365)),
                V((0.198 * side, -0.250, 0.312)),
            ],
            [(0.062, 0.058), (0.050, 0.048), (0.042, 0.040)],
            segs=9,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="hi",
        )
        arched_paw(body, 0.198 * side, -0.275, 0.295, 0.068, 0.096, 0.040, "hi", pal_claw="horn", claw_count=3, claw_len=0.034, claw_r=0.011)

    # Muscular crouched haunches + grounded 3-toed webbed hind feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.182 * side, 0.11, 0.220), 0.126, 0.134, 0.114, "main", segs=10, rings=6)
        body.tag = tag
        body.sphere((0.184 * side, 0.11, 0.216), 0.128, 0.136, 0.116, "main", segs=10, rings=6)
        catmull_tube(
            body,
            [
                V((0.182 * side, 0.105, 0.200)),
                V((0.184 * side, 0.025, 0.122)),
                V((0.184 * side, 0.038, 0.058)),
                V((0.184 * side, -0.020, 0.040)),
            ],
            [(0.100, 0.104), (0.080, 0.084), (0.062, 0.066), (0.054, 0.058)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="hi",
        )
        _webbed_hind_foot(side)

    # Long sinuous tapering pinkish-tan rat tail arcing gracefully beside silhouette
    body.tag = "tail"
    body.sphere((0.0, 0.285, 0.205), 0.060, 0.060, 0.060, "tail_pink", segs=10, rings=6)
    catmull_tube(
        body,
        [
            V((0.0, 0.285, 0.205)),
            V((0.11, 0.45, 0.175)),
            V((0.26, 0.60, 0.26)),
            V((0.35, 0.69, 0.45)),
            V((0.33, 0.72, 0.64)),
            V((0.23, 0.68, 0.78)),
        ],
        [(0.050, 0.050), (0.040, 0.040), (0.031, 0.031), (0.023, 0.023), (0.015, 0.015), (0.008, 0.008)],
        segs=10,
        samples=3,
        pal_fn="tail_pink",
        cap_start="tail_pink",
        cap_end="tail_pink",
    )

    bones = _joe_bones_biped(
        (0.0, 0.10, 0.24),
        (0.0, -0.08, 0.51),
        head_c,
        head_r,
        (0.0, 0.285, 0.205),
        (0.25, 0.68, 0.74),
        ((0.180, -0.065, 0.415), (0.198, -0.275, 0.30)),
        ((-0.180, -0.065, 0.415), (-0.198, -0.275, 0.30)),
        ((0.182, 0.11, 0.216), (0.184, -0.08, 0.04)),
        ((-0.182, 0.11, 0.216), (-0.184, -0.08, 0.04)),
        root=(0.0, 0.12, 0.14),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def _outward_quad_leg(
    part: core.Part,
    is_front: bool,
    side: int,
    tag: str,
    lx_sock: float,
    lx_out: float,
    ly: float,
    top_z: float,
    r_top: float,
    r_bot: float,
    pal_leg: str,
    pal_foot: str,
    pal_claw: str | None = None,
    claw_count: int = 3,
):
    """Quadruped leg with a body-tagged socket bulge and outward-flared limb column outside the torso hull."""
    part.tag = "body"
    part.sphere((lx_sock * side, ly, top_z), r_top * 1.05, r_top * 1.12, r_top * 1.02, pal_leg, segs=8, rings=5)
    part.tag = tag
    sx_start = (lx_sock + (lx_out - lx_sock) * 0.42) * side
    sx_mid = lx_out * side
    sx_bot = (lx_out - 0.008) * side
    if is_front:
        pts = [
            ((sx_start, ly, top_z), r_top * 0.92, r_top * 0.98),
            ((sx_mid, ly + 0.025, top_z * 0.56), r_top * 0.82, r_top * 0.88),
            ((sx_bot, ly - 0.010, 0.036), r_bot, r_bot * 1.04),
        ]
    else:
        pts = [
            ((sx_start, ly, top_z), r_top * 0.96, r_top * 1.04),
            ((sx_mid, ly - 0.035, top_z * 0.60), r_top * 0.84, r_top * 0.92),
            ((sx_mid * 0.99, ly + 0.024, top_z * 0.28), r_bot * 1.02, r_bot * 1.06),
            ((sx_bot, ly - 0.010, 0.036), r_bot, r_bot * 1.04),
        ]
    part.limb(pts, pal_leg, segs=8, cap_start=pal_leg, cap_end=pal_foot)
    arched_paw(
        part,
        sx_bot,
        ly - 0.036,
        0.0,
        max(0.080, r_bot * 1.48),
        max(0.108, r_bot * 1.80),
        0.044,
        pal_foot,
        pal_claw=pal_claw,
        claw_count=claw_count,
    )


def build_nidoran_b1a(spec: dict):
    """Prouder, larger pale-teal armored Gen-1 Nidorina (#030) bridging toward Nidoqueen."""
    cid = spec["id"]
    is_nidorina = cid == "nidorinajoe"
    body_r = float(spec.get("body_r", 0.258 if is_nidorina else 0.212))
    head_c = tuple(spec.get("head_c", (0.0, -0.260, 0.640) if is_nidorina else (0.0, -0.268, 0.368)))
    head_r = (0.194, 0.180, 0.168) if is_nidorina else (0.162, 0.150, 0.144)
    pal_extra = {
        "main_dk": "#327288" if is_nidorina else "#4a78a4",
        "ear_in": "#1c5464" if is_nidorina else "#246e7d",
        "spot": "#265578" if is_nidorina else "#4472a8",
        "belly": "#d8eef5",
        "belly_rim": "#a8cedb",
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
        sculpt_segs=16,
        sculpt_rings=10,
        sculpt_protrude=0.007,
    )
    if is_nidorina:
        pal["main"] = "#62b2c6"
        pal["dark"] = "#2c6b82"
        pal["hi"] = "#cbeaf2"
        core.set_palette(pal)
        mat_pal = core.make_pbr_materials(f"Mat_{spec.get('title', cid.capitalize())}")

    def _armor_spot(pts, inset_vec):
        body.bevel_plate([V(p) for p in pts], V(inset_vec), "spot", "main_dk", "main_dk", bevel=0.22)

    # --- Head: proud armored cranium, crisp forehead spot, brow & cheek plates, smooth wide arched cupped ears
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        body.sphere((0.0, hy - head_r[1] * 0.24, hz - head_r[2] * 0.56), head_r[0] * 0.54, head_r[1] * 0.46, head_r[2] * 0.30, "main", segs=12, rings=6)
        body.sphere((0.0, hy + 0.045, hz + 0.025), head_r[0] * 0.86, head_r[1] * 0.84, head_r[2] * 0.84, "main", segs=12, rings=6)
        for side in (1, -1):
            body.sphere((head_r[0] * 0.76 * side, hy - 0.015, hz - 0.032), head_r[0] * 0.32, head_r[1] * 0.36, head_r[2] * 0.30, "main", segs=10, rings=5)
            curved_blade(
                body,
                V((head_r[0] * 0.68 * side, hy - 0.020, hz - 0.028)),
                V((head_r[0] * 0.96 * side, hy + 0.038, hz - 0.024)),
                V((head_r[0] * 1.14 * side, hy + 0.095, hz - 0.012)),
                0.044,
                0.032,
                0.024,
                "main",
                "main_dk",
                up_hint=V((0.0, 0.0, 1.0)),
            )
            brow_pts = [
                V((0.026 * side, hy - 0.138, hz + 0.112)),
                V((0.112 * side, hy - 0.118, hz + 0.128)),
                V((0.156 * side, hy - 0.062, hz + 0.096)),
                V((0.110 * side, hy - 0.088, hz + 0.084)),
                V((0.026 * side, hy - 0.118, hz + 0.088)),
            ]
            body.bevel_plate(brow_pts, V((0.0, 0.052, -0.012)), "main", "main_dk", "main_dk", bevel=0.18)

        # Clean visible Gen-1 Nidorina angular dark-teal forehead armor spot proud of brow
        _armor_spot(
            [
                (-0.046, hy - 0.118, hz + 0.132),
                (0.0, hy - 0.134, hz + 0.116),
                (0.046, hy - 0.118, hz + 0.132),
                (0.034, hy - 0.058, hz + 0.172),
                (-0.034, hy - 0.058, hz + 0.172),
            ],
            (0.0, 0.056, -0.052),
        )

        # Wide arched pointed-tip pale-teal ears with dark-teal inner hollows, deeply seated in skull
        ez0 = hz + head_r[2] * 0.34
        for side in (1, -1):
            leaf_tube(
                body,
                [
                    V((0.082 * side, hy + 0.020, ez0 - 0.025)),
                    V((0.188 * side, hy + 0.065, ez0 + 0.110)),
                    V((0.288 * side, hy + 0.112, ez0 + 0.258)),
                    V((0.330 * side, hy + 0.140, ez0 + 0.382)),
                ],
                [0.068, 0.142, 0.124, 0.018],
                [0.040, 0.036, 0.028, 0.014],
                "main",
                "ear_in",
                trough=0.022,
                hint=(0.18 * side, -0.92, 0.30),
                segs=14,
                samples=3,
            )

    # --- Torso: proud upright/alert armored quadruped rising from heavy haunches to broad sculpted chest
    body.tag = "body"
    tz_rump = 0.285 if is_nidorina else 0.235
    tz_chest = 0.405 if is_nidorina else 0.255
    y_chest = -0.185 if is_nidorina else -0.180
    y_mid = 0.085
    y_rump = 0.355 if is_nidorina else 0.340
    segs_t = 18
    with mat_slot(body, "matte"):
        tube(
            body,
            [
                (0.0, y_rump + 0.085, tz_rump - 0.042),
                (0.0, y_rump - 0.040, tz_rump + 0.012),
                (0.0, y_mid, (tz_rump + tz_chest) * 0.5 + 0.014),
                (0.0, y_chest + 0.055, tz_chest - 0.005),
                (0.0, y_chest - 0.045, tz_chest + 0.018),
            ],
            [
                (body_r * 0.58, body_r * 0.50),
                (body_r * 1.16, body_r * 1.04),
                (body_r * 1.08, body_r * 0.98),
                (body_r * 1.04, body_r * 0.96),
                (body_r * 0.80, body_r * 0.74),
            ],
            segs=segs_t,
            samples=3,
            ventral=(0, 0, -1),
            pal=lambda t, i: "belly" if (0.34 < t < 0.94 and core.ring_sym_dist(i, segs_t) <= 2) else "main",
            cs="main",
            ce="main",
        )
        # Sturdy proud neck bridge lifting head high & alert
        tube(
            body,
            [
                (0.0, y_chest - 0.015, tz_chest + 0.015),
                (0.0, (y_chest + hy) * 0.52, (tz_chest + hz) * 0.50),
                (0.0, hy + 0.042, hz - 0.025),
            ],
            [
                (body_r * 0.82, body_r * 0.76),
                (head_r[0] * 0.92, head_r[2] * 0.88),
                (head_r[0] * 0.82, head_r[2] * 0.78),
            ],
            segs=14,
            samples=2,
            ventral=(0, 0, -1),
            pal=lambda t, i: "belly" if (t < 0.50 and core.ring_sym_dist(i, 14) <= 1) else "main",
            cs="main",
            ce="main",
        )

        # Broad muscular chest/shoulders & heavy hind haunches
        for side in (1, -1):
            body.sphere((body_r * 0.78 * side, y_rump - 0.070, tz_rump - 0.015), body_r * 0.54, body_r * 0.64, body_r * 0.58, "main", segs=10, rings=6)
            body.sphere((body_r * 0.72 * side, y_chest + 0.055, tz_chest - 0.018), body_r * 0.46, body_r * 0.50, body_r * 0.48, "main", segs=10, rings=5)

        # Sculpted notched dorsal spine ridge marching down neck-back-rump
        spine_specs = [
            ((0.0, y_chest + 0.02, tz_chest + body_r * 0.72), (0.0, y_chest + 0.09, tz_chest + body_r * 1.06), (0.0, y_chest + 0.17, tz_chest + body_r * 1.28), 0.056),
            ((0.0, y_mid - 0.09, (tz_chest + tz_rump) * 0.5 + body_r * 0.80), (0.0, y_mid, (tz_chest + tz_rump) * 0.5 + body_r * 1.18), (0.0, y_mid + 0.10, (tz_chest + tz_rump) * 0.5 + body_r * 1.44), 0.066),
            ((0.0, y_mid + 0.11, tz_rump + body_r * 0.88), (0.0, y_mid + 0.20, tz_rump + body_r * 1.24), (0.0, y_mid + 0.29, tz_rump + body_r * 1.46), 0.060),
            ((0.0, y_rump - 0.08, tz_rump + body_r * 0.76), (0.0, y_rump + 0.01, tz_rump + body_r * 1.06), (0.0, y_rump + 0.10, tz_rump + body_r * 1.24), 0.048),
        ]
        for b, m, t, w in spine_specs:
            curved_blade(body, V(b), V(m), V(t), w, w * 0.88, w * 0.50, "main", "main_dk", up_hint=V((1, 0, 0)))

        # Bold darker-teal angular armor spots hugging flanks, shoulders & haunches flush (+0.009m proud)
        for side in (1, -1):
            _armor_spot(
                [
                    (0.280 * side, y_mid - 0.090, 0.398),
                    (0.264 * side, y_mid - 0.015, 0.444),
                    (0.282 * side, y_mid + 0.065, 0.380),
                    (0.288 * side, y_mid - 0.020, 0.325),
                ],
                (-0.062 * side, 0.0, 0.0),
            )
            _armor_spot(
                [
                    (0.338 * side, y_rump - 0.145, 0.325),
                    (0.326 * side, y_rump - 0.065, 0.355),
                    (0.340 * side, y_rump + 0.015, 0.282),
                    (0.346 * side, y_rump - 0.070, 0.246),
                ],
                (-0.068 * side, 0.0, 0.0),
            )
            _armor_spot(
                [
                    (0.296 * side, y_chest + 0.005, 0.462),
                    (0.282 * side, y_chest + 0.065, 0.480),
                    (0.302 * side, y_chest + 0.088, 0.420),
                    (0.308 * side, y_chest + 0.022, 0.408),
                ],
                (-0.060 * side, 0.0, 0.0),
            )

    # --- Muscular wide-set 3-clawed legs
    ly_f = y_chest + 0.075
    ly_r = y_rump - 0.085
    lx_sock_f = 0.195
    lx_out_f = 0.248
    lx_sock_r = 0.205
    lx_out_r = 0.265
    r_top = 0.086 if is_nidorina else 0.064
    r_bot = 0.064 if is_nidorina else 0.048
    top_z_f = tz_chest - 0.030
    top_z_r = tz_rump - 0.025
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        _outward_quad_leg(body, True, side, tag, lx_sock_f, lx_out_f, ly_f, top_z_f, r_top, r_bot, "main", "main", pal_claw="horn", claw_count=3)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _outward_quad_leg(body, False, side, tag, lx_sock_r, lx_out_r, ly_r, top_z_r, r_top * 1.14, r_bot * 1.02, "main", "main", pal_claw="horn", claw_count=3)

    body.tag = "tail"
    tail_len = 0.26 if is_nidorina else 0.18
    with mat_slot(body, "matte"):
        body.cone((0.0, y_rump + 0.015, tz_rump - 0.035), (0.0, y_rump + 0.065 + tail_len, tz_rump + 0.048), 0.058, "main", segs=8, r_tip=0.010)

    bones = [
        ("Root", None, (0.0, y_mid, 0.14), (0.0, y_mid, (tz_rump + tz_chest) * 0.5)),
        ("Body", "Root", (0.0, y_mid, (tz_rump + tz_chest) * 0.5), (0.0, y_chest, tz_chest + 0.02)),
        ("Head", "Body", (0.0, y_chest, tz_chest + 0.02), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, y_rump + 0.03, tz_rump - 0.03), (0.0, y_rump + 0.065 + tail_len, tz_rump + 0.048)),
        ("Arm.L", "Body", (lx_sock_f * 1.05, ly_f, top_z_f), (lx_out_f, ly_f - 0.02, 0.03)),
        ("Arm.R", "Body", (-lx_sock_f * 1.05, ly_f, top_z_f), (-lx_out_f, ly_f - 0.02, 0.03)),
        ("Leg.L", "Root", (lx_sock_r * 1.05, ly_r, top_z_r), (lx_out_r, ly_r - 0.02, 0.03)),
        ("Leg.R", "Root", (-lx_sock_r * 1.05, ly_r, top_z_r), (-lx_out_r, ly_r - 0.02, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


def build_nidoranf_v33(spec: dict):
    """Adorable, compact, plump pale-sky-blue Gen-1 Nidoran♀ (#029) bunny-rodent with wide cupped leaf ears, twin buck teeth & angular spots."""
    body_r = 0.220
    head_c = (0.0, -0.245, 0.370)
    head_r = (0.172, 0.162, 0.152)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"main_dk": "#4e7ca8", "ear_in": "#246e7d", "spot": "#3e6ca2", "teeth": "#f8f5ea"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=16,
        sculpt_rings=10,
        sculpt_protrude=0.007,
    )

    def _spot_plate(pts, inset_vec):
        body.bevel_plate([V(p) for p in pts], V(inset_vec), "spot", "main_dk", "main_dk", bevel=0.22)

    # --- Head: plump bunny cheeks, tiny forehead horn nub, subtle whiskers, twin ivory buck teeth, smooth leaf ears
    body.tag = "head"
    hx, hy, hz = head_c
    with mat_slot(body, "matte"):
        body.sphere((0.0, hy - head_r[1] * 0.24, hz - head_r[2] * 0.58), 0.084, 0.068, 0.042, "main", segs=10, rings=5)
        for side in (1, -1):
            body.sphere((head_r[0] * 0.74 * side, hy - 0.016, hz - 0.026), 0.056, 0.056, 0.050, "main", segs=10, rings=5)
            # Subtle swept-back bunny cheek whiskers cleanly tucked along plump cheeks
            for dz, dy, len_x, r_w in ((0.012, 0.012, 0.194, 0.014), (-0.014, 0.022, 0.184, 0.012)):
                body.cone(
                    (head_r[0] * 0.64 * side, hy - 0.008 + dy, hz - 0.024 + dz),
                    (len_x * side, hy + 0.070 + dy, hz - 0.022 + dz * 1.15),
                    r_w,
                    "main",
                    segs=6,
                    r_tip=0.003,
                )
        # Cute small crown horn nub deeply seated
        body.cone(
            (0.0, hy - 0.014, hz + head_r[2] * 0.74),
            (0.0, hy - 0.056, hz + head_r[2] * 1.08),
            0.026,
            "main",
            segs=6,
            r_tip=0.005,
        )

    # Cute tiny twin ivory buck teeth cleanly tucked under Joe's chin (zero face clipping)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.box(
                (0.013 * side, hy - head_r[1] * 0.58, hz - head_r[2] * 0.72),
                0.016,
                0.014,
                0.024,
                "teeth",
                rot_euler=(0.12, 0.0, 0.0),
            )

    # Wide smoothly cupped leaf-shaped pale-blue ears with deep-teal inner hollows (smooth curve, zero notch)
    with mat_slot(body, "matte"):
        ez0 = hz + head_r[2] * 0.36
        for side in (1, -1):
            leaf_tube(
                body,
                [
                    V((0.072 * side, hy + 0.015, ez0 - 0.020)),
                    V((0.165 * side, hy + 0.055, ez0 + 0.100)),
                    V((0.245 * side, hy + 0.098, ez0 + 0.225)),
                    V((0.275 * side, hy + 0.125, ez0 + 0.320)),
                ],
                [0.056, 0.114, 0.124, 0.030],
                [0.032, 0.030, 0.024, 0.012],
                "main",
                "ear_in",
                trough=0.018,
                hint=(0.15 * side, -0.94, 0.28),
                segs=14,
                samples=3,
            )

    # --- Compact plump pale-sky-blue bunny-rodent torso + neck bridge
    body.tag = "body"
    tz = 0.232
    y_chest = -0.160
    y_mid = 0.070
    y_rump = 0.295
    segs_t = 18
    with mat_slot(body, "matte"):
        tube(
            body,
            [
                (0.0, y_rump + 0.050, tz - 0.022),
                (0.0, y_rump - 0.040, tz + 0.016),
                (0.0, y_mid, tz + 0.018),
                (0.0, y_chest + 0.036, tz + 0.014),
                (0.0, y_chest - 0.042, tz + 0.006),
            ],
            [
                (body_r * 0.56, body_r * 0.50),
                (body_r * 1.12, body_r * 1.02),
                (body_r * 1.06, body_r * 0.98),
                (body_r * 0.90, body_r * 0.85),
                (body_r * 0.72, body_r * 0.68),
            ],
            segs=segs_t,
            samples=3,
            ventral=(0, 0, -1),
            pal=lambda t, i: "hi" if (0.38 < t < 0.92 and core.ring_sym_dist(i, segs_t) < 2) else "main",
            cs="main",
            ce="main",
        )
        tube(
            body,
            [(0.0, y_chest - 0.01, tz + 0.02), (0.0, (y_chest + hy) * 0.5, (tz + hz) * 0.5), (0.0, hy + 0.04, hz - 0.02)],
            [(body_r * 0.74, body_r * 0.70), (head_r[0] * 0.84, head_r[2] * 0.80), (head_r[0] * 0.76, head_r[2] * 0.72)],
            segs=12,
            samples=2,
            ventral=(0, 0, -1),
            pal="main",
            cs="main",
            ce="main",
        )
        for side in (1, -1):
            body.sphere((0.150 * side, y_rump - 0.055, tz - 0.010), 0.116, 0.132, 0.120, "main", segs=10, rings=6)
            body.sphere((0.132 * side, y_chest + 0.045, tz - 0.008), 0.090, 0.100, 0.092, "main", segs=9, rings=5)

            # Bold darker-blue angular spots hugging flanks & haunches flush (+0.009m proud)
            _spot_plate(
                [
                    (0.232 * side, y_mid - 0.062, tz + 0.056),
                    (0.218 * side, y_mid + 0.005, tz + 0.094),
                    (0.234 * side, y_mid + 0.066, tz + 0.042),
                    (0.240 * side, y_mid - 0.005, tz + 0.002),
                ],
                (-0.056 * side, 0.0, 0.0),
            )
            _spot_plate(
                [
                    (0.264 * side, y_rump - 0.115, tz + 0.036),
                    (0.252 * side, y_rump - 0.048, tz + 0.060),
                    (0.264 * side, y_rump + 0.016, tz + 0.002),
                    (0.268 * side, y_rump - 0.056, tz - 0.024),
                ],
                (-0.062 * side, 0.0, 0.0),
            )
            _spot_plate(
                [
                    (0.174 * side, y_rump - 0.012, tz + 0.130),
                    (0.180 * side, y_rump + 0.046, tz + 0.136),
                    (0.192 * side, y_rump + 0.068, tz + 0.082),
                    (0.186 * side, y_rump + 0.012, tz + 0.078),
                ],
                (-0.052 * side, 0.0, -0.022),
            )

        # Delicate dorsal spine row along the compact back
        spine_specs = [
            ((0.0, y_chest + 0.07, tz + body_r * 0.72), (0.0, y_chest + 0.11, tz + body_r * 0.94), (0.0, y_chest + 0.15, tz + body_r * 1.08), 0.032),
            ((0.0, y_mid + 0.01, tz + body_r * 0.82), (0.0, y_mid + 0.06, tz + body_r * 1.04), (0.0, y_mid + 0.11, tz + body_r * 1.20), 0.038),
            ((0.0, y_rump - 0.04, tz + body_r * 0.76), (0.0, y_rump + 0.01, tz + body_r * 0.95), (0.0, y_rump + 0.06, tz + body_r * 1.08), 0.030),
        ]
        for b, m, t, w in spine_specs:
            curved_blade(body, V(b), V(m), V(t), w, w * 0.86, w * 0.42, "main", "main_dk", up_hint=V((1, 0, 0)))

    # --- Compact dainty limbs & 3-clawed paws
    ly_f = y_chest + 0.052
    ly_r = y_rump - 0.068
    lx_sock_f = 0.145
    lx_out_f = 0.174
    lx_sock_r = 0.158
    lx_out_r = 0.190
    r_top = 0.062
    r_bot = 0.046
    top_z = tz - 0.024
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        _outward_quad_leg(body, True, side, tag, lx_sock_f, lx_out_f, ly_f, top_z, r_top, r_bot, "main", "main", pal_claw="horn", claw_count=3)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _outward_quad_leg(body, False, side, tag, lx_sock_r, lx_out_r, ly_r, top_z, r_top * 1.10, r_bot, "main", "main", pal_claw="horn", claw_count=3)

    body.tag = "tail"
    with mat_slot(body, "matte"):
        body.cone((0.0, y_rump + 0.015, tz - 0.01), (0.0, y_rump + 0.155, tz + 0.052), 0.046, "main", segs=8, r_tip=0.010)

    bones = [
        ("Root", None, (0.0, y_mid, 0.12), (0.0, y_mid, tz)),
        ("Body", "Root", (0.0, y_mid, tz), (0.0, y_chest, tz + 0.02)),
        ("Head", "Body", (0.0, y_chest, tz + 0.02), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, y_rump + 0.015, tz - 0.01), (0.0, y_rump + 0.155, tz + 0.052)),
        ("Arm.L", "Body", (lx_sock_f * 1.05, ly_f, top_z), (lx_out_f, ly_f - 0.02, 0.03)),
        ("Arm.R", "Body", (-lx_sock_f * 1.05, ly_f, top_z), (-lx_out_f, ly_f - 0.02, 0.03)),
        ("Leg.L", "Root", (lx_sock_r * 1.05, ly_r, top_z), (lx_out_r, ly_r - 0.02, 0.03)),
        ("Leg.R", "Root", (-lx_sock_r * 1.05, ly_r, top_z), (-lx_out_r, ly_r - 0.02, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


CUSTOM_BUILDERS = {
    "wartortlejoe": build_wartortle_b1a,
    "ivysaurjoe": build_ivysaur_b1a,
    "nidoranfjoe": build_nidoranf_v33,
    "nidorinajoe": build_nidoran_b1a,
    "charmeleonjoe": build_charmeleon_b1a,
    "caterpiejoe": build_caterpie_b1a,
    "metapodjoe": build_metapod_b1a,
    "butterfreejoe": build_butterfree_b1a,
    "kakunajoe": build_kakuna_b1a,
    "beedrilljoe": build_beedrill_b1a,
    "raticatejoe": build_raticate_b1a,
    "rattatajoe": build_rattata_b1a,
}
