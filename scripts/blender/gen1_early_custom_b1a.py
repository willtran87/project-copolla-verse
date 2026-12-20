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
    head_c = (0.0, -0.40, 0.33)
    head_r = (0.200, 0.170, 0.150)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "frond": "#2f8a5e",
            "frond_dk": "#1c5f45",
            "frond_rib": "#74c79a",
            "bud_dk": "#b53268",
            "bud_hi": "#f79bbd",
            "sepal": "#3d9a68",
            "hi2": "#86d3c2",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=12,
    )

    # --- head furniture: short wide triangular cat ears, cheek fangs below chin
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.105 * side, head_c[1] + 0.025, head_c[2] + 0.055), (0.175 * side, head_c[1] + 0.060, head_c[2] + 0.205), 0.076, "main", segs=6)
        body.cone((0.108 * side, head_c[1] + 0.015, head_c[2] + 0.065), (0.170 * side, head_c[1] + 0.048, head_c[2] + 0.185), 0.042, "inner", segs=5)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((0.072 * side, head_c[1] - 0.105, head_c[2] - 0.115), (0.074 * side, head_c[1] - 0.118, head_c[2] - 0.195), 0.026, "horn", segs=5)
    # wide flat jaw/chin shelf under the face
    body.sphere((0.0, head_c[1] - 0.04, head_c[2] - 0.125), 0.125, 0.115, 0.045, "dark", segs=10, rings=4)

    # --- low, wide barrel torso with dark teal blotches (belly lighter, integrated)
    body.tag = "body"
    segs = 12

    def torso_pal(t: float, i: int) -> str:
        d = core.ring_sym_dist(i, segs)
        if d < 2 and 0.12 < t < 0.9:
            return "hi2"
        if d >= 2 and ((int(t * 9) * 5 + i * 3) % 8 == 0) and 0.1 < t < 0.92:
            return "dark"
        return "main"

    tube(
        body,
        [(0.0, 0.44, 0.31), (0.0, 0.22, 0.33), (0.0, -0.02, 0.33), (0.0, -0.24, 0.31)],
        [(0.17, 0.16), (0.28, 0.23), (0.30, 0.24), (0.23, 0.20)],
        segs=segs,
        samples=2,
        ventral=(0, 0, -1),
        pal=torso_pal,
        cs="main",
        ce="main",
    )
    # chest/neck bridge into the head
    tube(
        body,
        [(0.0, -0.20, 0.34), (0.0, -0.30, 0.34), (0.0, -0.37, 0.33)],
        [(0.20, 0.18), (0.19, 0.16), (0.16, 0.13)],
        segs=10,
        samples=2,
        ventral=(0, 0, -1),
        pal="main",
        cs="main",
        ce="main",
    )

    # --- thick short legs: front pair + heavy hind haunches (outward-flared outside torso hull)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        _outward_quad_leg(body, True, side, tag, 0.25, 0.35, -0.19, 0.27, 0.095, 0.082, "main", "dark", pal_claw="horn", claw_count=3)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _outward_quad_leg(body, False, side, tag, 0.26, 0.36, 0.27, 0.30, 0.105, 0.086, "main", "dark", pal_claw="horn", claw_count=3)

    body.tag = "tail"
    body.cone((0.0, 0.46, 0.31), (0.0, 0.62, 0.40), 0.065, "main", segs=6)

    # --- rosebud (fuller): layered petals around a spire, green sepals under it
    body.tag = "body"
    base = V((0.0, 0.12, 0.50))
    with mat_slot(body, "matte"):
        for j in range(5):
            ang = 2.0 * math.pi * j / 5 + 0.35
            r = V((math.cos(ang), math.sin(ang) * 0.9, 0.0))
            b = base + r * 0.05
            m = base + r * 0.17 + V((0, 0, 0.21))
            t = base + r * 0.04 + V((0, 0, 0.47))
            curved_blade(body, b, m, t, 0.15, 0.21, 0.06, "leaf", "bud_dk", up_hint=r)
        for j in range(5):
            ang = 2.0 * math.pi * j / 5 + 0.35 + math.pi / 5
            r = V((math.cos(ang), math.sin(ang) * 0.9, 0.0))
            b = base + r * 0.03 + V((0, 0, 0.05))
            m = base + r * 0.14 + V((0, 0, 0.25))
            t = base + r * 0.04 + V((0, 0, 0.44))
            curved_blade(body, b, m, t, 0.12, 0.17, 0.055, "bud_hi", "leaf", up_hint=r)
        body.sphere(base + V((0, 0, 0.22)), 0.135, 0.135, 0.190, "leaf", segs=10, rings=6)
        for j in range(4):
            ang = 2.0 * math.pi * j / 4 + 0.8
            r = V((math.cos(ang), math.sin(ang), 0.0))
            body.cone(base + r * 0.05 + V((0, 0, 0.02)), base + r * 0.22 + V((0, 0, 0.07)), 0.045, "sepal", segs=5)

        # --- wide horizontal fanning leaves (3 per side), serrated with midrib
        fans = (
            ([(0.07, 0.10, 0.50), (0.28, 0.08, 0.57), (0.52, 0.02, 0.55), (0.72, -0.10, 0.44)], 0.115),
            ([(0.07, 0.14, 0.50), (0.26, 0.22, 0.56), (0.45, 0.34, 0.53), (0.58, 0.48, 0.41)], 0.100),
            ([(0.07, 0.04, 0.50), (0.22, -0.06, 0.58), (0.38, -0.17, 0.58), (0.50, -0.31, 0.49)], 0.092),
        )
        for side in (1, -1):
            for ctrl, wm in fans:
                leaf_blade(
                    body,
                    [(x * side, y, z) for x, y, z in ctrl],
                    wm,
                    0.014,
                    "frond",
                    "frond_dk",
                    "frond_rib",
                )

    bones = [
        ("Root", None, (0.0, 0.10, 0.14), (0.0, 0.10, 0.30)),
        ("Body", "Root", (0.0, 0.10, 0.30), (0.0, -0.22, 0.34)),
        ("Head", "Body", (0.0, -0.22, 0.34), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.40, 0.31), (0.0, 0.62, 0.40)),
        ("Arm.L", "Body", (0.29, -0.19, 0.27), (0.35, -0.22, 0.03)),
        ("Arm.R", "Body", (-0.29, -0.19, 0.27), (-0.35, -0.22, 0.03)),
        ("Leg.L", "Root", (0.30, 0.27, 0.30), (0.36, 0.25, 0.03)),
        ("Leg.R", "Root", (-0.30, 0.27, 0.30), (-0.36, 0.25, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# #005 Charmeleon -- sleek athletic forward-leaning raptor-lizard, deep-rooted horn, broad clawed arms, big flame
# --------------------------------------------------------------------------------------
def build_charmeleon_b1a(spec: dict):
    head_c = (0.0, -0.24, 0.93)
    head_r = (0.158, 0.162, 0.142)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#f7f2dc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.82, 0.78),
    )
    tail_tip = (0.0, 0.92, 0.66)
    _register_fx("flame", "Tail", tail_tip, (0.0, 0.96, 1.08))

    # --- head: prominent swept-back occipital horn rooted deeply in skull, fierce brow & sleek reptile jaw
    body.tag = "head"
    with mat_slot(body, "matte"):
        tube(
            body,
            [
                (0.0, head_c[1] + 0.02, head_c[2] + 0.03),
                (0.0, head_c[1] + 0.13, head_c[2] + 0.09),
                (0.0, head_c[1] + 0.25, head_c[2] + 0.15),
                (0.0, head_c[1] + 0.37, head_c[2] + 0.20),
                (0.0, head_c[1] + 0.47, head_c[2] + 0.23),
            ],
            [(0.080, 0.072), (0.064, 0.058), (0.046, 0.042), (0.028, 0.026), (0.012, 0.012)],
            segs=8,
            samples=3,
            ventral=(0, 0, -1),
            pal="main",
            cs="main",
            ce="main",
        )
    # Sleek reptile jaw tucked cleanly below Joe's chin
    body.cone((0.0, head_c[1] + 0.03, head_c[2] - 0.082), (0.0, head_c[1] - 0.095, head_c[2] - 0.080), (0.070, 0.032), "main", segs=7, r_tip=0.028)

    # --- sleeker athletic forward-leaning crimson raptor torso + neck flowing smoothly into head
    body.tag = "body"
    segs = 22

    def belly_pal(t: float, i: int) -> str:
        d = core.ring_sym_dist(i, segs)
        # Smooth strictly symmetric cream oval belly tapering cleanly at chest and pelvis
        u = min(1.0, max(0.0, (t - 0.05) / 0.72))
        w = 4.0 * (math.sin(math.pi * u) ** 0.85) * (1.0 - 0.20 * u)
        if 0.05 < t < 0.77 and d < w:
            return "hi"
        return "main"

    tube(
        body,
        [
            (0.0, 0.18, 0.39),
            (0.0, 0.10, 0.54),
            (0.0, -0.02, 0.69),
            (0.0, -0.10, 0.79),
            (0.0, -0.17, 0.87),
            (0.0, -0.22, 0.91),
        ],
        [
            (0.180, 0.174),
            (0.204, 0.194),
            (0.168, 0.162),
            (0.126, 0.126),
            (0.102, 0.102),
            (0.094, 0.094),
        ],
        segs=segs,
        samples=3,
        ventral=(0, -1, 0),
        pal=belly_pal,
        cs="main",
        ce="main",
    )

    # --- broader dynamic clawed raptor arms seated deeply in shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V((0.148 * side, -0.04, 0.71))
        el = V((0.305 * side, -0.12, 0.64))
        wr = V((0.355 * side, -0.29, 0.56))
        body.sphere(sh, 0.072, 0.070, 0.070, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.064, 0.058), (0.054, 0.050), (0.046, 0.044)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, V((0.20 * side, -0.84, -0.42)).normalized(), V((0, 0, 1)), V((side, 0, 0)), 0.062, "main", "claw", fingers=3)

    # --- sturdy athletic raptor legs with three claws
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hip = V((0.148 * side, 0.10, 0.42))
        knee = V((0.188 * side, -0.04, 0.24))
        ank = V((0.152 * side, 0.06, 0.10))
        toe = V((0.148 * side, -0.02, 0.055))
        body.sphere(hip, 0.142, 0.148, 0.134, "main", segs=9, rings=6)
        body.limb(
            [(hip, 0.132, 0.136), (hip.lerp(knee, 0.55), 0.108, 0.112), (knee, 0.084, 0.086), (ank, 0.058, 0.060), (toe, 0.050, 0.052)],
            "main",
            segs=8,
            cap_start="main",
            cap_end="main",
        )
        body.sphere(knee, 0.086, 0.086, 0.080, "main", segs=8, rings=5)
        arched_paw(body, 0.150 * side, -0.118, 0.0, 0.132, 0.245, 0.068, "main", pal_claw="claw", claw_count=3, claw_len=0.068, claw_r=0.020)

    # --- sleek curved tail swinging up into a bigger multi-layered blazing flame
    body.tag = "tail"
    tail_ctrl = [(0.0, 0.16, 0.40), (0.0, 0.39, 0.27), (0.0, 0.65, 0.28), (0.0, 0.83, 0.44), tail_tip]
    tail_rad = [(0.118, 0.114), (0.096, 0.092), (0.072, 0.068), (0.054, 0.050), (0.040, 0.040)]
    tube(
        body,
        tail_ctrl,
        tail_rad,
        segs=10,
        samples=3,
        ventral=(0, 0, -1),
        pal=lambda t, i: "hi" if (i in (0, 9) and t < 0.52) else "main",
        cs="main",
        ce="main",
    )
    layered_flame(body, V(tail_tip), 0.58, 0.162, "flame", "flame_in", tilt=(0.0, 0.14, 1.0), tag="fx_a")
    layered_flame(body, V((tail_tip[0], tail_tip[1], tail_tip[2] + 0.04)), 0.38, 0.110, "flame_in", "flame", tilt=(0.0, 0.04, 1.0), tag="fx_b")
    layered_flame(body, V((tail_tip[0], tail_tip[1], tail_tip[2] + 0.07)), 0.22, 0.066, "flame", "flame_in", tilt=(0.0, -0.04, 1.0), tag="fx_a")

    bones = _joe_bones_biped(
        (0.0, 0.16, 0.40),
        (0.0, -0.14, 0.84),
        head_c,
        head_r,
        (0.0, 0.17, 0.40),
        tail_tip,
        ((0.148, -0.04, 0.71), (0.355, -0.29, 0.56)),
        ((-0.148, -0.04, 0.71), (-0.355, -0.29, 0.56)),
        ((0.148, 0.10, 0.42), (0.148, -0.02, 0.04)),
        ((-0.148, 0.10, 0.42), (-0.148, -0.02, 0.04)),
        root=(0.0, 0.14, 0.25),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #010 Caterpie -- bulbous round head, plump segmented body, yellow spots, red Y-osmeterium
# --------------------------------------------------------------------------------------
def build_caterpie_b1a(spec: dict):
    head_c = (0.0, -0.32, 0.42)
    head_r = (0.205, 0.185, 0.185)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"belly": "#f5eab0", "spot": "#f6df58", "y_red": "#e23428", "y_hi": "#ff6e5c"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.78),
    )

    # Plump curved segmented caterpillar body (6 distinct bulbous emerald-green segments)
    seg_pts = [
        (0.0, -0.20, 0.28, 0.172, 0.162),
        (0.0, -0.02, 0.20, 0.198, 0.182),
        (0.0, 0.18, 0.18, 0.194, 0.178),
        (0.0, 0.37, 0.20, 0.172, 0.162),
        (0.0, 0.54, 0.25, 0.142, 0.132),
        (0.0, 0.69, 0.34, 0.102, 0.096),
    ]
    body.tag = "body"
    with mat_slot(body, "matte"):
        for idx, (x, y, z, rx, rz) in enumerate(seg_pts):
            if idx >= 5:
                body.tag = "tail"
            body.sphere((x, y, z), rx, rx * 0.94, rz, "main", segs=14, rings=9)
            # Strictly symmetric pale-yellow side ring-spots on segments 1-3 (outer yellow ring + inner emerald center)
            if 1 <= idx <= 3:
                for side in (1, -1):
                    sx = side * rx * 0.91
                    body.sphere((sx, y, z + 0.014), 0.044, 0.052, 0.048, "spot", segs=10, rings=6)
                    body.sphere((sx + side * 0.012, y, z + 0.014), 0.036, 0.026, 0.024, "main", segs=8, rings=5)

        # Smooth continuous cream-yellow ventral belly along the underside (ends at seg 4 so Tail stays clean)
        body.tag = "body"
        belly_pts = [
            V((0.0, -0.21, 0.185)),
            V((0.0, -0.02, 0.098)),
            V((0.0, 0.18, 0.082)),
            V((0.0, 0.37, 0.112)),
            V((0.0, 0.54, 0.176)),
        ]
        belly_r = [(0.125, 0.072), (0.148, 0.082), (0.144, 0.080), (0.126, 0.072), (0.096, 0.058)]
        catmull_tube(body, belly_pts, belly_r, segs=12, samples=3, pal_fn="belly", cap_start="belly", cap_end="belly")

        # Cute yellow suction feet cleanly seated under segments (green upper socket + plump yellow suction pad)
        for tag_l, tag_r, y_p, z_sock, z_pad in (
            ("arm_l", "arm_r", -0.15, 0.125, 0.052),
            ("leg_l", "leg_r", 0.14, 0.110, 0.048),
        ):
            for side, tag in ((1, tag_l), (-1, tag_r)):
                body.tag = tag
                body.sphere((0.108 * side, y_p, z_sock), 0.044, 0.046, 0.048, "main", segs=8, rings=5)
                body.sphere((0.118 * side, y_p, z_pad), 0.046, 0.052, 0.042, "spot", segs=9, rings=5)

        # Rounded cream-yellow paddle-bulb tail rooted deeply into segment 5
        body.tag = "tail"
        catmull_tube(
            body,
            [V((0.0, 0.68, 0.34)), V((0.0, 0.78, 0.40)), V((0.0, 0.85, 0.47))],
            [(0.062, 0.062), (0.042, 0.042), (0.032, 0.032)],
            segs=10,
            samples=2,
            pal_fn="spot",
            cap_start="spot",
            cap_end="belly",
        )
        body.sphere((0.0, 0.87, 0.50), 0.042, 0.042, 0.056, "belly", segs=10, rings=6)

    # Large bold crimson Y-shaped osmeterium rooted deeply in forehead above Joe's face
    body.tag = "head"
    with mat_slot(body, "gloss"):
        body.sphere((0.0, -0.34, 0.585), 0.050, 0.046, 0.032, "y_red", segs=9, rings=5)
        stem_top = (0.0, -0.365, 0.665)
        body.limb(
            [((0.0, -0.32, 0.52), 0.044, 0.044), (stem_top, 0.036, 0.036)],
            "y_red",
            segs=9,
            cap_start="y_red",
            cap_end="y_red",
        )
        for side in (1, -1):
            tip = (0.145 * side, -0.405, 0.805)
            body.limb(
                [
                    (stem_top, 0.034, 0.034),
                    ((0.082 * side, -0.385, 0.738), 0.030, 0.030),
                    (tip, 0.036, 0.036),
                ],
                "y_red",
                segs=9,
                cap_start="y_red",
                cap_end="y_hi",
            )

    bones = [
        ("Root", None, (0.0, 0.10, 0.10), (0.0, 0.08, 0.22)),
        ("Body", "Root", (0.0, 0.08, 0.22), (0.0, -0.22, 0.34)),
        ("Head", "Body", (0.0, -0.22, 0.34), (0.0, -0.32, 0.60)),
        ("Tail", "Body", (0.0, 0.54, 0.25), (0.0, 0.87, 0.49)),
        ("Arm.L", "Body", (0.10, -0.15, 0.12), (0.12, -0.15, 0.03)),
        ("Arm.R", "Body", (-0.10, -0.15, 0.12), (-0.12, -0.15, 0.03)),
        ("Leg.L", "Root", (0.10, 0.14, 0.11), (0.12, 0.14, 0.03)),
        ("Leg.R", "Root", (-0.10, 0.14, 0.11), (-0.12, 0.14, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quadruped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #011 Metapod -- crescent-shaped angular chrysalis, sharp dorsal ridge, faceted plates
# --------------------------------------------------------------------------------------
def build_metapod_b1a(spec: dict):
    flush_c = (0.0, -0.236, 0.67)
    flush_r = (0.148, 0.148, 0.142)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"plate_hi": "#92de68", "plate_mid": "#5ab846", "plate_dk": "#36782a", "seam": "#214b1a"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_protrude=0.036,
    )

    body.tag = "body"
    # Iconic bold crescent-hooked emerald chrysalis matching Gen-1 Metapod:
    # dramatic swept-back curved lower tail hook (+Y to 0.62), sharp upper crest apex,
    # chiseled dorsal ridge armor plates, and angular V-brow hood framing Joe's face cleanly.
    ctrl = [
        V((0.0, 0.62, 0.25)),
        V((0.0, 0.49, 0.16)),
        V((0.0, 0.34, 0.15)),
        V((0.0, 0.18, 0.19)),
        V((0.0, 0.05, 0.27)),
        V((0.0, -0.06, 0.38)),
        V((0.0, -0.11, 0.52)),
        V((0.0, -0.12, 0.67)),
        V((0.0, -0.15, 0.82)),
        V((0.0, -0.19, 0.97)),
        V((0.0, -0.22, 1.12)),
    ]
    shape = [
        (0.0, 1.12),
        (0.46, 0.92),
        (0.84, 0.54),
        (1.06, 0.08),
        (0.98, -0.44),
        (0.68, -0.88),
        (0.28, -1.18),
        (0.0, -1.38),
        (-0.28, -1.18),
        (-0.68, -0.88),
        (-0.98, -0.44),
        (-1.06, 0.08),
        (-0.84, 0.54),
        (-0.46, 0.92),
    ]
    rads = [
        (0.016, 0.020),
        (0.062, 0.074),
        (0.108, 0.122),
        (0.156, 0.172),
        (0.198, 0.214),
        (0.232, 0.244),
        (0.242, 0.246),
        (0.218, 0.218),
        (0.162, 0.178),
        (0.088, 0.112),
        (0.014, 0.020),
    ]
    with mat_slot(body, "matte"):
        tube(
            body,
            ctrl,
            rads,
            samples=3,
            ventral=(0.0, -0.707, -0.707),
            pal=lambda t, i: "seam" if (t < 0.42 and int(t * 26) % 4 == 1) else ("plate_hi" if i in (0, 6, 7, 13) else ("plate_dk" if i in (4, 5, 8, 9) else "plate_mid")),
            cs="plate_dk",
            ce="plate_hi",
            shape=shape,
        )

        # Curved layered segmented tail-hook carapace plates curving dramatically up at the rear (+Y)
        tail_keel_shape = [(0.0, 1.18), (0.76, 0.45), (0.86, -0.35), (0.45, -1.05), (0.0, -1.28), (-0.45, -1.05), (-0.86, -0.35), (-0.76, 0.45)]
        tube(
            body,
            [V((0.0, 0.16, 0.22)), V((0.0, 0.33, 0.16)), V((0.0, 0.49, 0.17)), V((0.0, 0.64, 0.27))],
            [(0.155, 0.145), (0.122, 0.116), (0.076, 0.076), (0.018, 0.022)],
            samples=3,
            ventral=(0.0, -0.45, -0.89),
            pal=lambda t, i: "seam" if (0.28 < t < 0.38 or 0.62 < t < 0.72) else ("plate_hi" if i in (0, 7) else ("plate_dk" if i in (3, 4) else "plate_mid")),
            cs="plate_mid",
            ce="plate_hi",
            shape=tail_keel_shape,
        )

        # Bold faceted dorsal ridge keel fin + stepped back armor blades jutting sharply from mid-back (+Y)
        fin_pts = [
            V((0.0, 0.08, 0.80)),
            V((0.0, 0.25, 0.70)),
            V((0.0, 0.40, 0.62)),
            V((0.0, 0.26, 0.47)),
            V((0.0, 0.10, 0.35)),
        ]
        fin_r = [(0.032, 0.052), (0.052, 0.095), (0.018, 0.044), (0.046, 0.086), (0.028, 0.052)]
        dorsal_shape = [(0.0, 1.00), (0.72, 0.30), (0.58, -0.75), (0.0, -1.42), (-0.58, -0.75), (-0.72, 0.30)]
        tube(
            body,
            fin_pts,
            fin_r,
            samples=3,
            ventral=(0.0, 1.0, 0.0),
            pal=lambda t, i: "plate_hi" if i in (0, 5) else ("plate_dk" if i in (2, 3) else "plate_mid"),
            cs="plate_mid",
            ce="plate_mid",
            shape=dorsal_shape,
        )

        # Stepped diamond armored crescent chest prow (sharp prow below Joe's chin)
        prow_shape = [(0.0, 1.12), (0.86, 0.22), (0.58, -0.74), (0.0, -1.24), (-0.58, -0.74), (-0.86, 0.22)]
        tube(
            body,
            [
                V((0.0, -0.20, 0.51)),
                V((0.0, -0.35, 0.43)),
                V((0.0, -0.36, 0.33)),
                V((0.0, -0.22, 0.24)),
            ],
            [(0.100, 0.052), (0.132, 0.078), (0.118, 0.070), (0.068, 0.042)],
            samples=3,
            ventral=(0.0, -1.0, 0.0),
            pal=lambda t, i: "seam" if (0.42 < t < 0.54) else ("plate_hi" if i in (0, 5) else ("plate_dk" if i in (2, 3) else "plate_mid")),
            cs="plate_mid",
            ce="plate_dk",
            shape=prow_shape,
        )

        # Sharp sculpted V-brow armor cowl & layered lateral chrysalis plates framing Joe's face cleanly
        plate_shape = [(0.0, 0.92), (0.98, 0.20), (0.62, -0.72), (-0.62, -0.72), (-0.98, 0.20)]
        for side in (1, -1):
            tube(
                body,
                [
                    V((0.015 * side, -0.225, 0.86)),
                    V((0.115 * side, -0.202, 0.81)),
                    V((0.172 * side, -0.168, 0.72)),
                    V((0.180 * side, -0.132, 0.59)),
                ],
                [(0.036, 0.026), (0.046, 0.032), (0.050, 0.034), (0.052, 0.034)],
                samples=3,
                ventral=(0.0, -1.0, 0.0),
                pal=lambda t, i: "plate_hi" if i in (0, 4) else ("seam" if t > 0.84 else "plate_mid"),
                cs="plate_hi",
                ce="plate_mid",
                shape=plate_shape,
            )
            tube(
                body,
                [
                    V((0.120 * side, -0.252, 0.52)),
                    V((0.200 * side, -0.152, 0.45)),
                    V((0.182 * side, -0.048, 0.33)),
                    V((0.088 * side, -0.038, 0.24)),
                ],
                [(0.052, 0.034), (0.080, 0.048), (0.074, 0.046), (0.042, 0.028)],
                samples=3,
                ventral=(0.0, -1.0, 0.0),
                pal=lambda t, i: "seam" if (0.44 < t < 0.56) else ("plate_hi" if i in (0, 4) else ("plate_dk" if i in (2, 3) else "plate_mid")),
                cs="plate_mid",
                ce="plate_dk",
                shape=plate_shape,
            )

    bones = [
        ("Root", None, (0.0, 0.08, 0.08), (0.0, 0.04, 0.24)),
        ("Body", "Root", (0.0, 0.04, 0.24), (0.0, -0.11, 0.65)),
        ("Head", "Body", (0.0, -0.11, 0.65), (0.0, -0.22, 1.11)),
        ("Tail", "Root", (0.0, 0.26, 0.16), (0.0, 0.64, 0.27)),
        ("Arm.L", "Body", (0.14, -0.04, 0.46), (0.19, -0.04, 0.40)),
        ("Arm.R", "Body", (-0.14, -0.04, 0.46), (-0.19, -0.04, 0.40)),
        ("Leg.L", "Root", (0.08, 0.06, 0.16), (0.08, 0.04, 0.08)),
        ("Leg.R", "Root", (-0.08, 0.06, 0.16), (-0.08, 0.04, 0.08)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c, hover_z=0.07)


# --------------------------------------------------------------------------------------
# #008 Wartortle -- crisp blue turtle body, feathered ears, brown shell, non-clipping curled tail
# --------------------------------------------------------------------------------------
def build_wartortle_b1a(spec: dict):
    head_c = (0.0, -0.05, 0.72)
    head_r = (0.186, 0.176, 0.164)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"shell": "#8b5632", "rim": "#f0ead8", "ear_hi": "#d8ecff", "claw": "#f5f0e0"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.82, 0.78),
    )

    # Big fluffy feathered white/sky-blue wing-ears sweeping outward & backward, rooted deeply in head
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere((0.125 * side, -0.015, 0.755), 0.048, 0.044, 0.046, "main", segs=8, rings=5)
            # Three overlapping sculpted feathered plumes per wing-ear
            plumes = (
                (
                    [
                        V((0.120 * side, -0.010, 0.775)),
                        V((0.230 * side, 0.045, 0.885)),
                        V((0.355 * side, 0.115, 1.005)),
                        V((0.415 * side, 0.165, 1.055)),
                    ],
                    [(0.036, 0.024), (0.058, 0.034), (0.046, 0.026), (0.012, 0.010)],
                    lambda k, _i: "ear_hi" if k >= 2 else "wing",
                ),
                (
                    [
                        V((0.125 * side, -0.005, 0.745)),
                        V((0.240 * side, 0.055, 0.820)),
                        V((0.345 * side, 0.125, 0.895)),
                        V((0.385 * side, 0.165, 0.925)),
                    ],
                    [(0.034, 0.024), (0.052, 0.032), (0.040, 0.024), (0.010, 0.008)],
                    lambda k, _i: "ear_hi" if k >= 2 else "wing",
                ),
                (
                    [
                        V((0.125 * side, 0.005, 0.715)),
                        V((0.215 * side, 0.060, 0.755)),
                        V((0.295 * side, 0.115, 0.795)),
                        V((0.325 * side, 0.145, 0.815)),
                    ],
                    [(0.030, 0.022), (0.044, 0.028), (0.032, 0.020), (0.009, 0.008)],
                    lambda k, _i: "ear_hi" if k >= 2 else "wing",
                ),
            )
            for pts, rads, pfn in plumes:
                catmull_tube(body, pts, rads, segs=7, samples=2, pal_fn=pfn, cap_start="wing", cap_end="ear_hi")
            # Fluffy feather-tuft volume at base of wing-ear
            for ox, oy, oz, rx, ry, rz, pk in (
                (0.165 * side, 0.015, 0.785, 0.042, 0.034, 0.044, "wing"),
                (0.215 * side, 0.048, 0.835, 0.046, 0.034, 0.046, "ear_hi"),
            ):
                body.sphere((ox, oy, oz), rx, ry, rz, pk, segs=7, rings=4)

    # Stockier, rounder royal-blue turtle torso with integrated strictly symmetric cream plastron
    body.tag = "body"
    segs = 16
    with mat_slot(body, "matte"):
        tube(
            body,
            [
                V((0.0, 0.01, 0.20)),
                V((0.0, 0.00, 0.30)),
                V((0.0, -0.01, 0.42)),
                V((0.0, -0.02, 0.54)),
                V((0.0, -0.04, 0.63)),
            ],
            [(0.200, 0.180), (0.255, 0.225), (0.260, 0.230), (0.215, 0.190), (0.140, 0.128)],
            segs=segs,
            samples=2,
            ventral=(0.0, -1.0, 0.0),
            pal=lambda t, i: "hi" if (i in (0, 1, 2, 13, 14, 15) and 0.08 < t < 0.90) else "main",
            cs="main",
            ce="main",
        )
        neck_bridge(body, (0.0, -0.04, 0.61), 0.128, 0.115, head_c, (0.8, 0.8, 0.8), "main", segs=10, head_r=head_r)
        # Rounder domed brown carapace + smooth clean white rim
        body.sphere((0.0, 0.120, 0.42), 0.268, 0.185, 0.238, "shell", segs=14, rings=8)
        rim_n = 20
        rim_pts = [
            V((0.260 * math.sin(a), 0.072 + 0.036 * math.cos(a), 0.42 + 0.230 * math.cos(a)))
            for a in (2.0 * math.pi * k / rim_n for k in range(rim_n))
        ]
        for i in range(rim_n):
            body.limb([(rim_pts[i], 0.032, 0.032), (rim_pts[(i + 1) % rim_n], 0.032, 0.032)], "rim", segs=6)

    # Seated sturdy clawed arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V((0.215 * side, -0.035, 0.505))
        el = V((0.305 * side, -0.095, 0.420))
        wr = V((0.285 * side, -0.185, 0.340))
        body.sphere(sh, 0.068, 0.064, 0.064, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.056, 0.054), (0.048, 0.046), (0.040, 0.038)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, V((-0.12 * side, -0.78, -0.52)).normalized(), V((0, 0, 1)), V((side, 0, 0)), 0.046, "main", "claw", fingers=3)

    # Stocky seated clawed legs grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hip = V((0.165 * side, 0.01, 0.22))
        knee = V((0.185 * side, -0.055, 0.125))
        ank = V((0.172 * side, -0.015, 0.05))
        body.sphere(hip, 0.105, 0.105, 0.096, "main", segs=8, rings=5)
        body.limb([(hip, 0.096, 0.098), (knee, 0.074, 0.076), (ank, 0.056, 0.058)], "main", segs=7, cap_start="main", cap_end="main")
        arched_paw(body, 0.172 * side, -0.085, 0.0, 0.102, 0.185, 0.054, "main", pal_claw="claw", claw_count=3, claw_len=0.044, claw_r=0.015)

    # Large fluffy curled white/pale-blue wave-scroll tail anchored deeply at rump
    body.tag = "tail"
    with mat_slot(body, "matte"):
        tail_ctrl = [
            V((0.0, 0.16, 0.21)),
            V((0.0, 0.36, 0.25)),
            V((0.0, 0.53, 0.38)),
            V((0.0, 0.55, 0.56)),
            V((0.0, 0.45, 0.67)),
            V((0.0, 0.41, 0.56)),
        ]
        tail_rad = [(0.082, 0.082), (0.118, 0.116), (0.155, 0.152), (0.148, 0.145), (0.105, 0.102), (0.062, 0.062)]
        catmull_tube(
            body,
            tail_ctrl,
            tail_rad,
            segs=10,
            samples=3,
            pal_fn=lambda k, _i: "ear_hi" if k >= 3 else "wing",
            cap_start="main",
            cap_end="ear_hi",
        )
        for ox_w, oy_w, oz_w, rx_w, ry_w, rz_w, pk_w in (
            (0.0, 0.52, 0.50, 0.145, 0.140, 0.138, "wing"),
            (0.075, 0.47, 0.59, 0.108, 0.104, 0.102, "ear_hi"),
            (-0.075, 0.47, 0.59, 0.108, 0.104, 0.102, "ear_hi"),
            (0.0, 0.43, 0.62, 0.112, 0.108, 0.104, "ear_hi"),
            (0.062, 0.43, 0.49, 0.092, 0.090, 0.088, "wing"),
            (-0.062, 0.43, 0.49, 0.092, 0.090, 0.088, "wing"),
        ):
            body.sphere((ox_w, oy_w, oz_w), rx_w, ry_w, rz_w, pk_w, segs=8, rings=5)

    bones = _joe_bones_biped(
        (0.0, 0.01, 0.22),
        (0.0, -0.02, 0.60),
        head_c,
        head_r,
        (0.0, 0.16, 0.21),
        (0.0, 0.55, 0.56),
        ((0.215, -0.035, 0.505), (0.285, -0.185, 0.340)),
        ((-0.215, -0.035, 0.505), (-0.285, -0.185, 0.340)),
        ((0.165, 0.01, 0.22), (0.172, -0.085, 0.02)),
        ((-0.165, 0.01, 0.22), (-0.172, -0.085, 0.02)),
        root=(0.0, 0.0, 0.15),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #012 Butterfree -- sculpted multi-lobed wings, curved vein ribs, rounded blue hands/feet, curled antennae
# --------------------------------------------------------------------------------------
def build_butterfree_b1a(spec: dict):
    head_c = (0.0, -0.09, 0.67)
    head_r = (0.175, 0.155, 0.150)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"vein": "#181a24", "wing_w": "#f8fafc", "wing_tint": "#dce6f5", "ant": "#7a6aa8", "ant_tip": "#4c3e75"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.76),
    )

    body.tag = "body"
    # Crisp low-poly plump deep-indigo oval body + smooth neck bridge
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.0, 0.41), 0.192, 0.180, 0.220, "main", segs=12, rings=8)
        neck_bridge(body, (0.0, -0.04, 0.55), 0.118, 0.108, head_c, (0.8, 0.8, 0.8), "main", segs=10, head_r=head_r)
        # Tucked small mitten hands seated cleanly against chest (tagged body so wing flaps never pull them loose)
        body.tag = "body"
        for side, _tag in ((1, "arm_l"), (-1, "arm_r")):
            sh = V((0.125 * side, -0.09, 0.455))
            paw = V((0.092 * side, -0.182, 0.415))
            catmull_tube(body, [sh, V((0.128 * side, -0.145, 0.435)), paw], [(0.036, 0.034), (0.034, 0.032), (0.032, 0.030)], segs=7, samples=2, pal_fn="hi", cap_start="main", cap_end="hi")
            body.sphere(paw, 0.034, 0.036, 0.030, "hi", segs=7, rings=4)
            for fi in (-1, 1):
                body.sphere(paw + V((fi * 0.012 * side, -0.022, 0.010 * fi)), 0.012, 0.014, 0.011, "hi", segs=5, rings=3)
        # Rounded teardrop feet seated cleanly inside body-tagged hip sockets
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = "body"
            body.sphere((0.088 * side, -0.02, 0.245), 0.052, 0.052, 0.052, "main", segs=7, rings=4)
            body.tag = tag
            catmull_tube(
                body,
                [V((0.088 * side, -0.02, 0.245)), V((0.105 * side, -0.06, 0.168)), V((0.112 * side, -0.09, 0.108))],
                [(0.044, 0.042), (0.052, 0.054), (0.030, 0.032)],
                segs=8,
                samples=2,
                pal_fn="hi",
                cap_start="main",
                cap_end="hi",
            )

    # Curved lavender antennae rooted deep inside head with clubbed tips
    body.tag = "head"
    for side in (1, -1):
        tip_p = V((0.26 * side, -0.07, 1.11))
        catmull_tube(
            body,
            [V((0.050 * side, -0.09, 0.74)), V((0.085 * side, -0.125, 0.88)), V((0.175 * side, -0.12, 1.03)), tip_p],
            [(0.016, 0.016), (0.013, 0.013), (0.014, 0.014), (0.020, 0.020)],
            segs=6,
            samples=3,
            pal_fn="ant",
            cap_start="main",
            cap_end="ant_tip",
        )
        body.sphere(tip_p, 0.028, 0.025, 0.032, "ant_tip", segs=6, rings=4)

    # Huge sweeping scalloped white butterfly wings with stained-glass veins, crescent arch, bold dark border & subtle radial tint
    def _bf_sculpted_wing(
        side: int,
        ctrl_2d: list[tuple[float, float]],
        root_pt: Vector,
        vein_targets: list[int],
        crescent: bool = False,
        cross_arc: list[int] | None = None,
        cross_t: float = 0.58,
        bold_outer: tuple[int, int] = (2, 6),
        outer_r: float = 0.032,
    ):
        c_pts = [V((x * side, 0.045 + max(0.0, abs(x) - 0.05) * 0.16, z)) for x, z in ctrl_2d]
        n = len(c_pts)
        # Keep membrane thin (±0.0055m) so every dark vein tube (ry >= 0.013m) reads crisply on BOTH front & back faces
        half_t = 0.0055
        mid_pts = [root_pt.lerp(p, 0.62) for p in c_pts]
        in_pts = [root_pt.lerp(p, 0.34) for p in c_pts]
        in_f = [p + V((0.0, -half_t, 0.0)) for p in in_pts]
        mid_f = [p + V((0.0, -half_t, 0.0)) for p in mid_pts]
        out_f = [p + V((0.0, -half_t, 0.0)) for p in c_pts]
        out_b = [p + V((0.0, half_t, 0.0)) for p in c_pts]
        mid_b = [p + V((0.0, half_t, 0.0)) for p in mid_pts]
        in_b = [p + V((0.0, half_t, 0.0)) for p in in_pts]

        def _wing_pal(k: int, _i: int) -> str:
            if k in (0, 4):
                return "wing_tint"
            if k == 2:
                return "vein"
            return "wing_w"

        body.loft(
            [in_f, mid_f, out_f, out_b, mid_b, in_b],
            _wing_pal,
            cap_start="wing_tint",
            cap_end="wing_tint",
        )

        # Bold scalloped dark-vein outer margin (much thicker along outer trailing border)
        y_up = V((0.0, 1.0, 0.0))
        vein_set = set(vein_targets)
        for i in range(n):
            j = (i + 1) % n
            is_bold = bold_outer[0] <= i <= bold_outer[1]
            r_xz = outer_r if is_bold else 0.014
            r_y = 0.015 if is_bold else 0.012
            catmull_tube(
                body,
                [c_pts[i], c_pts[j]],
                [(r_xz, r_y), (r_xz, r_y)],
                segs=5,
                samples=1,
                pal_fn="vein",
                cap_start="vein",
                cap_end="vein",
                up_hint=y_up,
            )
            # Dark cusp swell where each radiating vein meets the bold outer margin
            if is_bold and i in vein_set:
                in_dir = (root_pt - c_pts[i]).normalized()
                body.cone(
                    c_pts[i] - in_dir * 0.008,
                    c_pts[i] + in_dir * 0.058,
                    (0.032, 0.016),
                    "vein",
                    segs=5,
                    r_tip=0.009,
                )

        # Crisp radiating dark vein ribs proud of both front and back membrane surfaces
        vein_paths: dict[int, list[Vector]] = {}
        for idx in vein_targets:
            p_m = root_pt.lerp(c_pts[idx], 0.52) + V((0.0, 0.0, 0.025 if crescent else 0.0))
            vein_paths[idx] = [root_pt, p_m, c_pts[idx]]
            catmull_tube(
                body,
                vein_paths[idx],
                [(0.013, 0.013), (0.011, 0.013), (0.012, 0.013)],
                segs=5,
                samples=2,
                pal_fn="vein",
                cap_start="vein",
                cap_end="vein",
                up_hint=y_up,
            )

        if crescent:
            # Signature bold curved upper-forewing black horseshoe/crescent arch + mid-cell cross-vein
            p_a = root_pt.lerp(c_pts[1], 0.58)
            p_b = root_pt.lerp(c_pts[2], 0.72) + V((0.0, 0.0, 0.028))
            p_c = root_pt.lerp(c_pts[4], 0.68) + V((0.0, 0.0, 0.018))
            p_d = root_pt.lerp(c_pts[5], 0.52)
            catmull_tube(
                body,
                [p_a, p_b, p_c, p_d],
                [(0.015, 0.014), (0.025, 0.015), (0.022, 0.015), (0.014, 0.014)],
                segs=5,
                samples=2,
                pal_fn="vein",
                cap_start="vein",
                cap_end="vein",
                up_hint=y_up,
            )
            # Crisp mid-cell cross-vein linking vein 5 -> vein 7 at 45% radius
            x_a = root_pt.lerp(c_pts[5], 0.45)
            x_b = root_pt.lerp(c_pts[6], 0.48)
            x_c = root_pt.lerp(c_pts[7], 0.45)
            catmull_tube(
                body,
                [x_a, x_b, x_c],
                [(0.011, 0.013), (0.012, 0.013), (0.011, 0.013)],
                segs=5,
                samples=2,
                pal_fn="vein",
                cap_start="vein",
                cap_end="vein",
                up_hint=y_up,
            )

        if cross_arc:
            arc_pts = [root_pt.lerp(c_pts[idx], cross_t) for idx in cross_arc]
            catmull_tube(
                body,
                arc_pts,
                [(0.012, 0.013)] * len(arc_pts),
                segs=5,
                samples=2,
                pal_fn="vein",
                cap_start="vein",
                cap_end="vein",
                up_hint=y_up,
            )

    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = "body"
            body.sphere((0.085 * side, 0.075, 0.47), 0.044, 0.040, 0.044, "main", segs=6, rings=4)
            body.sphere((0.085 * side, 0.085, 0.38), 0.038, 0.036, 0.038, "main", segs=6, rings=4)
            body.tag = tag
            w_root = V((0.06 * side, 0.055, 0.47))
            body.sphere(w_root, 0.032, 0.028, 0.032, "main", segs=6, rings=4)
            # Huge sweeping multi-lobed upper forewing with 6 radiating veins & signature crescent arch
            _bf_sculpted_wing(
                side,
                [
                    (0.05, 0.49), (0.28, 0.76), (0.52, 0.96), (0.76, 1.04),
                    (0.94, 0.94), (0.98, 0.76), (0.90, 0.60), (0.76, 0.46),
                    (0.56, 0.37), (0.28, 0.35), (0.05, 0.40),
                ],
                w_root,
                vein_targets=[1, 2, 3, 5, 7, 9],
                crescent=True,
                bold_outer=(2, 7),
                outer_r=0.032,
            )
            # Broader rounded lower hindwing with 4 radiating veins & mid-wing stained-glass cross-vein arc
            _bf_sculpted_wing(
                side,
                [
                    (0.05, 0.38), (0.34, 0.38), (0.60, 0.28), (0.68, 0.15),
                    (0.59, 0.045), (0.40, 0.035), (0.20, 0.12), (0.05, 0.25),
                ],
                V((0.06 * side, 0.065, 0.38)),
                vein_targets=[1, 3, 4, 6],
                cross_arc=[1, 3, 4, 6],
                cross_t=0.58,
                bold_outer=(2, 5),
                outer_r=0.030,
            )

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
    flush_c = (0.0, -0.095, 0.775)
    flush_r = (0.168, 0.168, 0.140)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"crease": "#261b0c", "ochre_dk": "#9a6c16", "gold_mid": "#d9a92c", "gold_hi": "#fae482"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.72, 0.68),
        flush_tag="head",
        flush_rim="crease",
        flush_rim_width=0.018,
        flush_protrude=0.014,
    )

    pupa_shape = [
        (0.0, 1.06),
        (0.42, 0.94),
        (0.78, 0.64),
        (1.02, 0.20),
        (1.02, -0.26),
        (0.80, -0.68),
        (0.42, -0.96),
        (0.0, -1.06),
        (-0.42, -0.96),
        (-0.80, -0.68),
        (-1.02, -0.26),
        (-1.02, 0.20),
        (-0.78, 0.64),
        (-0.42, 0.94),
    ]

    with mat_slot(body, "matte"):
        # Iconic broad-domed golden-ochre armored pupa body matching Gen-1 Kakuna
        body.tag = "body"
        tube(
            body,
            [
                V((0.0, 0.06, 0.02)),
                V((0.0, 0.03, 0.13)),
                V((0.0, 0.00, 0.27)),
                V((0.0, -0.02, 0.43)),
                V((0.0, -0.03, 0.56)),
                V((0.0, -0.04, 0.64)),
                V((0.0, -0.05, 0.74)),
                V((0.0, -0.04, 0.84)),
                V((0.0, -0.01, 0.94)),
                V((0.0, 0.02, 1.02)),
            ],
            [
                (0.016, 0.018),
                (0.074, 0.070),
                (0.136, 0.128),
                (0.184, 0.168),
                (0.198, 0.174),
                (0.162, 0.148),
                (0.222, 0.196),
                (0.226, 0.194),
                (0.150, 0.136),
                (0.042, 0.040),
            ],
            samples=3,
            ventral=(0.0, -1.0, 0.0),
            pal=lambda t, i: "ochre_dk" if (t < 0.52 and int(t * 22) % 4 == 1) else ("gold_hi" if i in (0, 13) else ("ochre_dk" if i in (5, 6, 7, 8) else "gold_mid")),
            cs="ochre_dk",
            ce="gold_hi",
            shape=pupa_shape,
            tag_fn=lambda t: "head" if t > 0.60 else "body",
        )

        # Bold faceted helmet brow hood crest framing Joe's visor cleanly
        body.tag = "head"
        for side in (1, -1):
            tube(
                body,
                [
                    V((0.02 * side, -0.215, 0.90)),
                    V((0.14 * side, -0.175, 0.87)),
                    V((0.205 * side, -0.075, 0.78)),
                    V((0.175 * side, 0.040, 0.69)),
                ],
                [(0.032, 0.022), (0.044, 0.028), (0.048, 0.030), (0.036, 0.024)],
                samples=2,
                ventral=(0.0, -1.0, 0.0),
                pal=lambda t, i: "gold_hi" if i in (0, 4) else "gold_mid",
                cs="gold_hi",
                ce="ochre_dk",
                shape=[(0.0, 0.90), (1.0, 0.20), (0.60, -0.70), (-0.60, -0.70), (-1.0, 0.20)],
            )

        # Iconic folded geometric necktie/collar carapace plates overlapping on front chest
        body.tag = "body"
        bib_shape = [(0.0, 0.98), (1.0, 0.18), (0.0, -0.78), (-1.0, 0.18)]
        tube(
            body,
            [
                V((0.0, -0.175, 0.675)),
                V((0.0, -0.218, 0.605)),
                V((0.0, -0.200, 0.525)),
            ],
            [(0.092, 0.034), (0.070, 0.032), (0.016, 0.014)],
            samples=3,
            ventral=(0.0, -1.0, 0.0),
            pal=lambda t, i: "gold_hi" if i in (0, 3) else "gold_mid",
            cs="gold_mid",
            ce="gold_hi",
            shape=bib_shape,
        )

        # Strictly symmetric V-shaped folded armored pupa arms & stepped lower abdominal plates
        plate_shape = [(0.0, 0.90), (1.0, 0.18), (0.65, -0.68), (-0.65, -0.68), (-1.0, 0.18)]
        for side in (1, -1):
            tube(
                body,
                [
                    V((0.048 * side, -0.168, 0.640)),
                    V((0.174 * side, -0.118, 0.585)),
                    V((0.208 * side, 0.005, 0.545)),
                    V((0.128 * side, 0.118, 0.525)),
                ],
                [(0.048, 0.024), (0.068, 0.032), (0.058, 0.028), (0.028, 0.016)],
                samples=3,
                ventral=(0.0, -1.0, 0.0),
                pal=lambda t, i: "gold_hi" if i in (0, 4) else ("ochre_dk" if i == 2 else "gold_mid"),
                cs="gold_mid",
                ce="gold_mid",
                shape=plate_shape,
            )
            tube(
                body,
                [
                    V((0.180 * side, -0.105, 0.545)),
                    V((0.168 * side, -0.160, 0.460)),
                    V((0.082 * side, -0.198, 0.388)),
                    V((0.026 * side, -0.194, 0.335)),
                ],
                [(0.050, 0.026), (0.058, 0.028), (0.042, 0.022), (0.016, 0.014)],
                samples=3,
                ventral=(0.0, -1.0, 0.0),
                pal=lambda t, i: "gold_hi" if i in (0, 4) else ("ochre_dk" if i == 2 else "gold_mid"),
                cs="gold_mid",
                ce="gold_hi",
                shape=plate_shape,
            )
            for z_hi, z_lo, r_hi, r_mid in ((0.41, 0.27, 0.046, 0.050), (0.29, 0.14, 0.036, 0.040)):
                tube(
                    body,
                    [
                        V((0.042 * side, -0.150 * (z_hi / 0.41), z_hi)),
                        V((0.140 * side, -0.044 * (z_hi / 0.41), (z_hi + z_lo) * 0.5)),
                        V((0.072 * side, 0.098 * (z_lo / 0.27), z_lo)),
                    ],
                    [(r_hi, 0.018), (r_mid, 0.020), (0.018, 0.014)],
                    samples=2,
                    ventral=(0.0, -1.0, 0.0),
                    pal=lambda t, i: "gold_hi" if i in (0, 4) else ("ochre_dk" if i == 2 else "gold_mid"),
                    cs="gold_mid",
                    ce="ochre_dk",
                    shape=plate_shape,
                )

        # Central faceted necktie keel blade tapering cleanly to the chrysalis tip
        tie_shape = [(0.0, 0.90), (1.0, 0.0), (0.0, -0.70), (-1.0, 0.0)]
        tube(
            body,
            [
                V((0.0, -0.176, 0.59)),
                V((0.0, -0.214, 0.50)),
                V((0.0, -0.208, 0.38)),
                V((0.0, -0.152, 0.22)),
                V((0.0, -0.062, 0.09)),
            ],
            [(0.052, 0.026), (0.072, 0.030), (0.074, 0.030), (0.038, 0.020), (0.012, 0.012)],
            samples=3,
            ventral=(0.0, -1.0, 0.0),
            pal=lambda t, i: "gold_hi" if i in (0, 3) else "gold_mid",
            cs="gold_mid",
            ce="gold_hi",
            shape=tie_shape,
        )

    bones = [
        ("Root", None, (0.0, 0.03, 0.04), (0.0, 0.01, 0.24)),
        ("Body", "Root", (0.0, 0.01, 0.24), (0.0, -0.03, 0.65)),
        ("Head", "Body", (0.0, -0.03, 0.65), (0.0, 0.01, 0.98)),
        ("Tail", "Root", (0.0, 0.04, 0.12), (0.0, 0.06, 0.03)),
        ("Arm.L", "Body", (0.14, 0.0, 0.52), (0.17, 0.0, 0.46)),
        ("Arm.R", "Body", (-0.14, 0.0, 0.52), (-0.17, 0.0, 0.46)),
        ("Leg.L", "Root", (0.08, 0.02, 0.16), (0.08, 0.02, 0.04)),
        ("Leg.R", "Root", (-0.08, 0.02, 0.16), (-0.08, 0.02, 0.04)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="biped",
        face_target=flush_c,
        hover_z=0.04,
        weight_overrides={
            "body": lambda co: {"Body": 1.0 - core.smooth(0.56, 0.67, co.z), "Head": core.smooth(0.56, 0.67, co.z)},
        },
    )


def build_beedrill_b1a(spec: dict):
    head_c = (0.0, -0.10, 0.74)
    head_r = (0.165, 0.155, 0.148)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "vein": "#1c1d24",
            "wing_w": "#edf4fc",
            "lance": "#f4f6f9",
            "lance_rib": "#cfd8e3",
            "ant": "#252430",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.76),
    )

    body.tag = "body"
    with mat_slot(body, "matte"):
        # Sleek tapered wasp thorax (dark collar waist + bright golden upper chest)
        tx_ctrl = [V((0.0, 0.04, 0.36)), V((0.0, 0.00, 0.48)), V((0.0, -0.04, 0.60))]
        tx_rad = [(0.088, 0.088), (0.142, 0.136), (0.108, 0.102)]
        tube(
            body,
            tx_ctrl,
            tx_rad,
            segs=12,
            samples=2,
            ventral=(0.0, -1.0, 0.0),
            pal=lambda t, _i: "dark" if t < 0.34 else "main",
            cs="dark",
            ce="main",
        )
        neck_bridge(body, (0.0, -0.05, 0.60), 0.092, 0.088, head_c, (0.8, 0.8, 0.8), "main", segs=10, head_r=head_r)
        # Iconic bold black-and-gold striped hornet abdomen descending gracefully so stripes & stinger read from front + 3/4!
        ab_ctrl = [
            V((0.0, 0.05, 0.38)),
            V((0.0, 0.19, 0.33)),
            V((0.0, 0.35, 0.25)),
            V((0.0, 0.46, 0.16)),
        ]
        ab_rad = [(0.078, 0.078), (0.205, 0.198), (0.188, 0.182), (0.068, 0.068)]
        tube(
            body,
            ab_ctrl,
            ab_rad,
            segs=14,
            samples=3,
            ventral=(0.0, 0.0, -1.0),
            pal=lambda t, _i: "dark" if (0.24 < t < 0.41 or 0.56 < t < 0.73) else "main",
            cs="dark",
            ce="main",
        )
        # Gleaming rear hornet stinger tip
        with mat_slot(body, "gloss"):
            body.cone((0.0, 0.44, 0.165), (0.0, 0.64, 0.085), 0.054, "lance", segs=8, r_tip=0.005)

    # Bold sweeping V-bent segmented hornet antennae rooted cleanly in crown
    body.tag = "head"
    for side in (1, -1):
        ant_pts = [
            V((0.052 * side, -0.10, 0.81)),
            V((0.115 * side, -0.14, 0.96)),
            V((0.215 * side, -0.05, 1.03)),
            V((0.285 * side, 0.06, 0.99)),
        ]
        catmull_tube(
            body,
            ant_pts,
            [(0.017, 0.017), (0.014, 0.014), (0.013, 0.013), (0.010, 0.010)],
            segs=6,
            samples=2,
            pal_fn="ant",
            cap_start="main",
            cap_end="dark",
        )
        body.sphere(ant_pts[1], 0.019, 0.019, 0.019, "dark", segs=6, rings=3)

    # Dramatic twin flared conical ivory lance-drill arms seated smoothly into golden shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.125 * side, -0.02, 0.52), 0.058, 0.056, 0.056, "main", segs=10, rings=5)
        body.tag = tag
        sh = V((0.130 * side, -0.02, 0.52))
        el = V((0.255 * side, -0.09, 0.48))
        wr = V((0.280 * side, -0.18, 0.45))
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.032, 0.032), (0.028, 0.028), (0.038, 0.038)],
            segs=8,
            samples=2,
            pal_fn="dark",
            cap_start="main",
            cap_end="dark",
        )
        body.sphere(wr, 0.048, 0.048, 0.048, "dark", segs=8, rings=5)
        # Outward & forward-angled conical twin lance drills (clearly readable from BOTH front and 3/4!)
        lance_dir = V((0.22 * side, -0.34, -0.14)).normalized()
        l_base = wr - lance_dir * 0.018
        l_len = 0.52
        l_pts = [l_base + lance_dir * (l_len * f) for f in (0.0, 0.10, 0.25, 0.42, 0.60, 0.78, 0.92, 1.0)]
        l_rads = [
            (0.082, 0.082),
            (0.096, 0.096),
            (0.084, 0.084),
            (0.068, 0.068),
            (0.050, 0.050),
            (0.032, 0.032),
            (0.015, 0.015),
            (0.005, 0.005),
        ]
        with mat_slot(body, "gloss"):
            tube(
                body,
                l_pts,
                l_rads,
                segs=10,
                samples=1,
                pal=lambda t, _i: "lance_rib" if (0.14 < t < 0.78 and int(t * 10) % 2 == 1) else "lance",
                cs="dark",
                ce="lance",
            )

    # Sleek jointed dark insect legs angled cleanly downward & slightly outward above hover plane
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.095 * side, 0.02, 0.39), 0.048, 0.048, 0.048, "dark", segs=8, rings=4)
        body.tag = tag
        body.limb(
            [
                ((0.095 * side, 0.02, 0.39), 0.026, 0.026),
                ((0.185 * side, -0.02, 0.26), 0.020, 0.020),
                ((0.140 * side, -0.08, 0.13), 0.015, 0.015),
            ],
            "dark",
            segs=6,
            cap_start="dark",
            cap_end="dark",
            smooth_path=False,
        )

    # Sweeping double-pair veined translucent white wasp wings anchored cleanly into dorsal thorax sockets
    def _wasp_wing(side: int, pts_2d: list[tuple[float, float]], y_off: float, root_pt: Vector, vein_idxs: tuple[int, ...], cross_pair: tuple[int, int] | None = None):
        c_pts = [V((x * side, y_off + max(0.0, abs(x) - 0.05) * 0.16, z)) for x, z in pts_2d]
        f_ring = [p + V((0, -0.008, 0)) for p in c_pts]
        b_ring = [p + V((0, 0.008, 0)) for p in c_pts]
        body.loft([f_ring, b_ring], "wing_w", cap_start="wing_w", cap_end="wing_w")
        for i in range(len(c_pts)):
            body.limb([(c_pts[i], 0.011, 0.011), (c_pts[(i + 1) % len(c_pts)], 0.011, 0.011)], "vein", segs=4)
        for idx in vein_idxs:
            if idx < len(c_pts):
                body.limb([(root_pt, 0.009, 0.009), (c_pts[idx], 0.008, 0.008)], "vein", segs=4)
        if cross_pair is not None:
            a, b = cross_pair
            p_a = root_pt.lerp(c_pts[a], 0.56)
            p_b = root_pt.lerp(c_pts[b], 0.62)
            body.limb([(p_a, 0.008, 0.008), (p_b, 0.008, 0.008)], "vein", segs=4)

    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = "body"
            body.sphere((0.085 * side, 0.065, 0.54), 0.036, 0.032, 0.036, "main", segs=6, rings=4)
            body.sphere((0.085 * side, 0.085, 0.46), 0.030, 0.028, 0.030, "dark", segs=6, rings=4)
            body.tag = tag
            w_root = V((0.06 * side, 0.065, 0.54))
            body.sphere(w_root, 0.026, 0.024, 0.026, "main", segs=6, rings=4)
            _wasp_wing(
                side,
                [(0.05, 0.56), (0.28, 0.78), (0.56, 0.96), (0.80, 1.00), (0.88, 0.88), (0.80, 0.70), (0.58, 0.58), (0.30, 0.52)],
                y_off=0.065,
                root_pt=w_root,
                vein_idxs=(2, 4, 6),
                cross_pair=(2, 6),
            )
            _wasp_wing(
                side,
                [(0.05, 0.48), (0.30, 0.52), (0.52, 0.48), (0.64, 0.40), (0.56, 0.29), (0.36, 0.28), (0.16, 0.36)],
                y_off=0.085,
                root_pt=V((0.06 * side, 0.085, 0.46)),
                vein_idxs=(2, 4),
                cross_pair=(2, 4),
            )

    bones = _joe_bones_biped(
        (0.0, 0.0, 0.38),
        (0.0, -0.02, 0.60),
        head_c,
        head_r,
        (0.0, 0.08, 0.36),
        (0.0, 0.54, 0.14),
        ((0.13, -0.02, 0.52), (0.42, -0.45, 0.36)),
        ((-0.13, -0.02, 0.52), (-0.42, -0.45, 0.36)),
        ((0.095, 0.02, 0.39), (0.14, -0.08, 0.13)),
        ((-0.095, 0.02, 0.39), (-0.14, -0.08, 0.13)),
        root=(0.0, 0.0, 0.24),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.18)


# --------------------------------------------------------------------------------------
# #020 Raticate -- hunched upright rat stance, ragged dark-tipped ears, whiskers, buck teeth, naked tail
# --------------------------------------------------------------------------------------
def build_rattata_b1a(spec: dict):
    """Custom builder for Rattata (#019): arched purple mouse with cream belly, cupped ears, muzzle, buck teeth, curved whiskers & spiral tail."""
    head_c = (0.0, -0.26, 0.30)
    head_r = (0.142, 0.138, 0.128)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"teeth": "#f8f4e6", "ear_in": "#e8d5b0"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.86, 0.80),
    )

    # Arched purple mouse torso with symmetric cream underbelly via core.ring_front_set
    body.tag = "body"
    ctrl = [V((0.0, 0.22, 0.17)), V((0.0, 0.08, 0.24)), V((0.0, -0.07, 0.25)), V((0.0, -0.19, 0.27))]
    rads = [(0.135, 0.120), (0.172, 0.150), (0.152, 0.136), (0.112, 0.104)]
    belly_set = core.ring_front_set(10, 2)
    with mat_slot(body, "matte"):
        tube(
            body,
            ctrl,
            rads,
            segs=10,
            samples=2,
            ventral=(0.0, 0.0, -1.0),
            pal=lambda t, i: "hi" if i in belly_set else "main",
            cs="main",
            ce="main",
        )

    # Head features: cupped rounded ears, crisp cream muzzle, twin buck-teeth, curved whiskers
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Large cupped rounded purple ears with clean cream inner hollows
            leaf_tube(
                body,
                [
                    V((0.095 * side, -0.22, 0.375)),
                    V((0.185 * side, -0.18, 0.455)),
                    V((0.235 * side, -0.15, 0.525)),
                ],
                [0.075, 0.112, 0.036],
                [0.032, 0.030, 0.015],
                "main",
                "ear_in",
                trough=0.020,
                hint=(0.15 * side, -0.92, 0.22),
                segs=10,
                samples=3,
            )
            # Curved cream cheek-whiskers sweeping outward from muzzle/cheeks
            for kz, ky, kr in ((0.032, 0.0, 0.018), (-0.018, 0.025, 0.016)):
                curved_blade(
                    body,
                    V((0.090 * side, -0.32 + ky * 0.4, 0.245 + kz * 0.5)),
                    V((0.185 * side, -0.29 + ky, 0.255 + kz * 1.2)),
                    V((0.265 * side, -0.23 + ky * 1.5, 0.275 + kz * 1.9)),
                    kr,
                    kr * 0.65,
                    0.012,
                    "hi",
                    "main",
                    up_hint=V((0.0, 0.0, 1.0)),
                )
        # Crisp cream muzzle & lower cheek pad cleanly tucked below Joe's face
        body.sphere((0.0, -0.320, 0.222), 0.068, 0.052, 0.030, "hi", segs=10, rings=5)

    # Prominent twin white buck-teeth rooted cleanly under lip
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((0.022 * side, -0.352, 0.212), (0.021 * side, -0.365, 0.145), (0.018, 0.012), "teeth", segs=4, r_tip=0.011)

    # Sturdy grounded cream paws & purple legs (zero body-limb clipping)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        _outward_quad_leg(body, True, side, tag, 0.100, 0.130, -0.145, 0.165, 0.050, 0.034, "main", "hi", pal_claw="horn", claw_count=3)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _outward_quad_leg(body, False, side, tag, 0.112, 0.142, 0.145, 0.178, 0.062, 0.038, "main", "hi", pal_claw="horn", claw_count=3)

    # Curled spiral purple tail (rooted deeply inside torso rump at y=0.15)
    body.tag = "tail"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [
                V((0.0, 0.15, 0.17)),
                V((0.0, 0.34, 0.21)),
                V((0.0, 0.46, 0.36)),
                V((0.0, 0.40, 0.49)),
                V((0.0, 0.30, 0.49)),
                V((0.0, 0.26, 0.43)),
            ],
            [(0.036, 0.036), (0.028, 0.028), (0.024, 0.024), (0.020, 0.020), (0.016, 0.016), (0.013, 0.013)],
            segs=8,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, 0.22)),
        ("Body", "Root", (0.0, 0.02, 0.22), (0.0, -0.16, 0.27)),
        ("Head", "Body", (0.0, -0.16, 0.27), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, 0.18), (0.0, 0.42, 0.46)),
        ("Arm.L", "Body", (0.105, -0.145, 0.165), (0.130, -0.165, 0.02)),
        ("Arm.R", "Body", (-0.105, -0.145, 0.165), (-0.130, -0.165, 0.02)),
        ("Leg.L", "Root", (0.118, 0.145, 0.178), (0.142, 0.125, 0.02)),
        ("Leg.R", "Root", (-0.118, 0.145, 0.178), (-0.142, 0.125, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


def build_raticate_b1a(spec: dict):
    head_c = (0.0, -0.18, 0.58)
    head_r = (0.185, 0.175, 0.158)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"tail_pink": "#dfbe96", "ear_in": "#5e3c1b", "teeth": "#f8f4e6", "fur_dk": "#8b5e2e"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.82, 0.76),
    )

    # Stout hunched forward-leaning river-rat torso (NOT an upright cylinder!) with strictly symmetric cream chest/belly
    body.tag = "body"
    ctrl = [
        V((0.0, 0.22, 0.22)),
        V((0.0, 0.10, 0.38)),
        V((0.0, -0.03, 0.49)),
        V((0.0, -0.14, 0.56)),
    ]
    rads = [(0.235, 0.205), (0.285, 0.255), (0.245, 0.215), (0.150, 0.140)]
    with mat_slot(body, "matte"):
        tube(
            body,
            ctrl,
            rads,
            segs=14,
            samples=2,
            ventral=(0.0, -1.0, 0.0),
            pal=lambda t, i: "hi" if i in (12, 13, 0, 1) else "main",
            cs="main",
            ce="main",
        )
        # Flared spiky fur shoulder-ruff & cheek-mane framing the hunched silhouette cleanly
        for side in (1, -1):
            body.sphere((0.165 * side, -0.14, 0.52), 0.068, 0.060, 0.056, "main", segs=8, rings=5)
            # Bold 3-prong outward cream cheek whiskers clearly visible from front and 3/4!
            for kz, ky, len_x, r_b in ((0.055, -0.02, 0.42, 0.015), (0.005, -0.04, 0.48, 0.017), (-0.045, -0.03, 0.40, 0.014)):
                catmull_tube(
                    body,
                    [
                        V((0.155 * side, -0.16 + ky, 0.54 + kz)),
                        V((0.300 * side, -0.14 + ky, 0.55 + kz * 1.5)),
                        V((len_x * side, -0.09 + ky, 0.56 + kz * 2.1)),
                    ],
                    [(r_b, r_b), (r_b * 0.72, r_b * 0.72), (0.005, 0.005)],
                    segs=5,
                    samples=1,
                    pal_fn="hi",
                    cap_start="hi",
                    cap_end="hi",
                )
            # Jagged side fur tufts on hunched cheeks/ribs
            body.cone((0.17 * side, -0.06, 0.52), (0.28 * side, 0.02, 0.56), 0.046, "main", segs=5)
            body.cone((0.20 * side, 0.04, 0.44), (0.31 * side, 0.12, 0.46), 0.048, "main", segs=5)

    # Prominent tapered rodent snout chin + twin ivory chisel buck-teeth cleanly below Joe's face
    body.tag = "head"
    with mat_slot(body, "matte"):
        body.sphere((0.0, -0.25, 0.49), 0.072, 0.064, 0.042, "hi", segs=8, rings=4)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((0.032 * side, -0.275, 0.485), (0.030 * side, -0.305, 0.365), (0.028, 0.016), "teeth", segs=4, r_tip=0.015)

    # Compact pointed notched rodent ears seated smoothly into the crown (NOT giant saucers!)
    with mat_slot(body, "matte"):
        for side in (1, -1):
            leaf_tube(
                body,
                [
                    V((0.098 * side, -0.14, 0.675)),
                    V((0.175 * side, -0.10, 0.765)),
                    V((0.225 * side, -0.07, 0.840)),
                ],
                [0.056, 0.076, 0.018],
                [0.028, 0.026, 0.012],
                "main",
                "ear_in",
                trough=0.018,
                hint=(0.18 * side, -0.92, 0.20),
                segs=8,
                samples=2,
            )

    # Hunched clawed front paws seated into muscular shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.185 * side, -0.06, 0.425), 0.078, 0.074, 0.072, "main", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.195 * side, -0.075, 0.420), 0.066, 0.064, 0.062, "main", segs=8, rings=5)
        body.limb(
            [
                ((0.180 * side, -0.065, 0.425), 0.056, 0.054),
                ((0.210 * side, -0.17, 0.365), 0.046, 0.046),
                ((0.195 * side, -0.25, 0.320), 0.040, 0.040),
            ],
            "main",
            segs=7,
            cap_start="main",
            cap_end="hi",
        )
        arched_paw(body, 0.195 * side, -0.27, 0.31, 0.064, 0.094, 0.040, "hi", pal_claw="horn", claw_count=3, claw_len=0.036, claw_r=0.011)

    # Muscular crouched haunches + grounded 3-toed webbed hind feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.178 * side, 0.11, 0.225), 0.122, 0.130, 0.112, "main", segs=9, rings=6)
        body.tag = tag
        body.sphere((0.182 * side, 0.11, 0.220), 0.124, 0.132, 0.114, "main", segs=9, rings=6)
        body.limb(
            [
                ((0.180 * side, 0.10, 0.20), 0.096, 0.100),
                ((0.180 * side, 0.02, 0.12), 0.078, 0.082),
                ((0.180 * side, 0.04, 0.055), 0.060, 0.064),
                ((0.180 * side, -0.02, 0.042), 0.054, 0.058),
            ],
            "main",
            segs=8,
            cap_start="main",
            cap_end="hi",
            smooth_path=False,
        )
        arched_paw(body, 0.180 * side, -0.07, 0.038, 0.120, 0.215, 0.052, "hi", pal_claw="horn", claw_count=3, claw_len=0.044, claw_r=0.013)

    # Long sweeping tapered pale-tan rat whip-tail arcing high beside silhouette
    body.tag = "tail"
    body.sphere((0.0, 0.28, 0.22), 0.058, 0.058, 0.058, "tail_pink", segs=8, rings=5)
    catmull_tube(
        body,
        [
            V((0.0, 0.28, 0.22)),
            V((0.12, 0.50, 0.19)),
            V((0.30, 0.66, 0.34)),
            V((0.36, 0.72, 0.58)),
            V((0.25, 0.70, 0.76)),
        ],
        [(0.048, 0.048), (0.036, 0.036), (0.026, 0.026), (0.018, 0.018), (0.009, 0.009)],
        segs=7,
        samples=2,
        pal_fn="tail_pink",
        cap_start="tail_pink",
        cap_end="tail_pink",
    )

    bones = _joe_bones_biped(
        (0.0, 0.10, 0.24),
        (0.0, -0.08, 0.52),
        head_c,
        head_r,
        (0.0, 0.28, 0.22),
        (0.28, 0.68, 0.64),
        ((0.180, -0.065, 0.425), (0.195, -0.27, 0.31)),
        ((-0.180, -0.065, 0.425), (-0.195, -0.27, 0.31)),
        ((0.180, 0.11, 0.22), (0.180, -0.08, 0.04)),
        ((-0.180, 0.11, 0.22), (-0.180, -0.08, 0.04)),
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
    """Custom outward-limbed builder for Nidoran♀ (#029) and Nidorina (#030)."""
    cid = spec["id"]
    is_nidorina = cid == "nidorinajoe"
    body_r = float(spec.get("body_r", 0.245 if is_nidorina else 0.212))
    head_c = tuple(spec.get("head_c", (0.0, -0.315, 0.425) if is_nidorina else (0.0, -0.268, 0.368)))
    head_r = (0.180, 0.168, 0.160) if is_nidorina else (0.162, 0.150, 0.144)
    pal_extra = {
        "ear_in": "#247e88" if is_nidorina else "#2c8c94",
        "spot": "#3e6c96" if is_nidorina else "#5676a8",
    }
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra=pal_extra,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    # --- Head furniture: cheek puffs, crisp muzzle/teeth/whiskers, cupped teal-lined ears
    body.tag = "head"
    # Lower muzzle cushion tucked cleanly below Joe's chin
    body.sphere((0.0, head_c[1] - head_r[1] * 0.34, head_c[2] - head_r[2] * 0.72), head_r[0] * 0.42, head_r[1] * 0.34, head_r[2] * 0.22, "main", segs=10, rings=5)
    for side in (1, -1):
        body.sphere((head_r[0] * 0.74 * side, head_c[1] - 0.015, head_c[2] - 0.025), head_r[0] * 0.28, head_r[1] * 0.32, head_r[2] * 0.28, "main", segs=8, rings=5)

    # Small crown/brow horn bump (#029 tiny horn, #030 sharper brow horn)
    if is_nidorina:
        body.cone((0.0, head_c[1] - 0.045, head_c[2] + head_r[2] * 0.86), (0.0, head_c[1] - 0.125, head_c[2] + head_r[2] * 1.24), 0.036, "main", segs=6)
        for side in (1, -1):
            body.cone((0.034 * side, head_c[1] - head_r[1] * 0.56, head_c[2] - head_r[2] * 0.76), (0.032 * side, head_c[1] - head_r[1] * 0.60, head_c[2] - head_r[2] * 0.96), 0.011, "horn", segs=4)
    else:
        body.cone((0.0, head_c[1] - 0.025, head_c[2] + head_r[2] * 0.88), (0.0, head_c[1] - 0.055, head_c[2] + head_r[2] * 1.12), 0.026, "main", segs=5)
        # Whiskers + buck teeth for Nidoran♀
        for side in (1, -1):
            for dz, dy, len_x in ((0.012, 0.0, 0.255), (-0.026, 0.012, 0.235)):
                body.cone(
                    (head_c[0] + head_r[0] * 0.74 * side, head_c[1] - 0.055 + dy, head_c[2] - 0.022 + dz),
                    (head_c[0] + len_x * side, head_c[1] - 0.020 + dy, head_c[2] - 0.024 + dz * 1.3),
                    0.009,
                    "hi",
                    segs=4,
                )
        for side in (1, -1):
            body.cone((0.022 * side, head_c[1] - head_r[1] * 0.56, head_c[2] - head_r[2] * 0.76), (0.020 * side, head_c[1] - head_r[1] * 0.60, head_c[2] - head_r[2] * 0.98), 0.012, "horn", segs=4)

    # Large cupped upright/angled-outward ears with dark teal inner hollows & outer notches
    ear_h = 0.285 if is_nidorina else 0.245
    ear_w = 0.215 if is_nidorina else 0.195
    hx, hy, hz = head_c
    ez0 = hz + head_r[2] * 0.62
    for side in (1, -1):
        outer_pts = [
            V((0.075 * side, hy + 0.020, ez0)),
            V(((0.145 + ear_w * 0.35) * side, hy + 0.055, ez0 + ear_h * 0.22)),
            V(((0.165 + ear_w * 0.78) * side, hy + 0.095, ez0 + ear_h * 0.56)),
            V(((0.175 + ear_w * 0.92) * side, hy + 0.105, ez0 + ear_h * 0.72)),
            V(((0.155 + ear_w * 0.75) * side, hy + 0.115, ez0 + ear_h * 0.82)),
            V(((0.170 + ear_w * 0.86) * side, hy + 0.125, ez0 + ear_h * 1.02)),
            V(((0.125 + ear_w * 0.42) * side, hy + 0.105, ez0 + ear_h * 0.96)),
            V(((0.095 + ear_w * 0.18) * side, hy + 0.075, ez0 + ear_h * 0.86)),
            V((0.088 * side, hy + 0.045, ez0 + ear_h * 0.52)),
        ]
        body.bevel_plate(outer_pts, V((0.012 * side, 0.044, -0.010)), "main", "dark", "dark", bevel=0.20)
        inner_pts = [
            V((0.098 * side, hy + 0.008, ez0 + ear_h * 0.12)),
            V(((0.150 + ear_w * 0.38) * side, hy + 0.038, ez0 + ear_h * 0.28)),
            V(((0.162 + ear_w * 0.68) * side, hy + 0.068, ez0 + ear_h * 0.60)),
            V(((0.152 + ear_w * 0.62) * side, hy + 0.086, ez0 + ear_h * 0.86)),
            V(((0.115 + ear_w * 0.30) * side, hy + 0.068, ez0 + ear_h * 0.84)),
            V((0.098 * side, hy + 0.028, ez0 + ear_h * 0.48)),
        ]
        body.bevel_plate(inner_pts, V((0.0, 0.026, 0.0)), "ear_in", "dark", "dark", bevel=0.14)
        # Crisp ear-base tuft spike
        body.cone((0.115 * side, hy + 0.015, ez0 + 0.010), (0.180 * side, hy + 0.025, ez0 + 0.095), 0.022, "main", segs=5)

    # --- Torso: sculpted pear/rhino-rabbit quadruped barrel + smooth neck bridge
    body.tag = "body"
    tz = 0.265 if is_nidorina else 0.235
    y_chest = -body_r * 0.92
    y_mid = body_r * 0.36
    y_rump = body_r * 1.68
    tube(
        body,
        [
            (0.0, y_rump + body_r * 0.26, tz - 0.018),
            (0.0, y_rump - body_r * 0.18, tz + 0.024),
            (0.0, y_mid, tz + 0.022),
            (0.0, y_chest + body_r * 0.18, tz + 0.016),
            (0.0, y_chest - body_r * 0.24, tz - 0.005),
        ],
        [
            (body_r * 0.54, body_r * 0.48),
            (body_r * 1.08, body_r * 0.98),
            (body_r * 1.04, body_r * 0.96),
            (body_r * 0.90, body_r * 0.86),
            (body_r * 0.68, body_r * 0.64),
        ],
        segs=12,
        samples=2,
        ventral=(0, 0, -1),
        pal="main",
        cs="main",
        ce="main",
    )
    tube(
        body,
        [(0.0, y_chest - body_r * 0.08, tz + 0.02), (0.0, (y_chest + head_c[1]) * 0.5, (tz + head_c[2]) * 0.5), (0.0, head_c[1] + 0.04, head_c[2] - 0.015)],
        [(body_r * 0.72, body_r * 0.68), (head_r[0] * 0.84, head_r[2] * 0.80), (head_r[0] * 0.78, head_r[2] * 0.74)],
        segs=10,
        samples=2,
        ventral=(0, 0, -1),
        pal="main",
        cs="main",
        ce="main",
    )

    # Muscular hind haunches & shoulder caps
    for side in (1, -1):
        body.sphere((body_r * 0.74 * side, y_rump - body_r * 0.26, tz - 0.015), body_r * 0.52, body_r * 0.60, body_r * 0.55, "main", segs=8, rings=5)
        body.sphere((body_r * 0.68 * side, y_chest + body_r * 0.22, tz - 0.010), body_r * 0.42, body_r * 0.46, body_r * 0.44, "main", segs=8, rings=5)

    # Sculpted swept-back dorsal spine ridge
    if is_nidorina:
        spine_specs = [
            ((0.0, y_chest + 0.05, tz + body_r * 0.78), (0.0, y_chest + 0.11, tz + body_r * 1.08), (0.0, y_chest + 0.18, tz + body_r * 1.32), 0.052),
            ((0.0, y_mid - 0.04, tz + body_r * 0.86), (0.0, y_mid + 0.04, tz + body_r * 1.24), (0.0, y_mid + 0.13, tz + body_r * 1.52), 0.062),
            ((0.0, y_mid + 0.12, tz + body_r * 0.86), (0.0, y_mid + 0.20, tz + body_r * 1.18), (0.0, y_mid + 0.28, tz + body_r * 1.42), 0.054),
            ((0.0, y_rump - 0.06, tz + body_r * 0.80), (0.0, y_rump + 0.02, tz + body_r * 1.06), (0.0, y_rump + 0.10, tz + body_r * 1.24), 0.044),
        ]
    else:
        spine_specs = [
            ((0.0, y_chest + 0.06, tz + body_r * 0.78), (0.0, y_chest + 0.11, tz + body_r * 1.02), (0.0, y_chest + 0.17, tz + body_r * 1.20), 0.042),
            ((0.0, y_mid + 0.02, tz + body_r * 0.86), (0.0, y_mid + 0.08, tz + body_r * 1.12), (0.0, y_mid + 0.15, tz + body_r * 1.32), 0.048),
            ((0.0, y_rump - 0.04, tz + body_r * 0.80), (0.0, y_rump + 0.03, tz + body_r * 1.00), (0.0, y_rump + 0.09, tz + body_r * 1.15), 0.038),
        ]
    for b, m, t, w in spine_specs:
        curved_blade(body, V(b), V(m), V(t), w, w * 0.90, w * 0.44, "main", "dark", up_hint=V((1, 0, 0)))

    # Symmetric dark teal flank & haunch spots
    for side in (1, -1):
        body.sphere((body_r * 0.95 * side, y_mid + 0.02, tz + 0.055), 0.026, 0.046, 0.038, "spot", segs=7, rings=4)
        body.sphere((body_r * 0.98 * side, y_rump - 0.14, tz + 0.035), 0.028, 0.052, 0.044, "spot", segs=7, rings=4)
        body.sphere((body_r * 0.88 * side, y_rump + 0.02, tz - 0.015), 0.022, 0.036, 0.030, "spot", segs=6, rings=4)
    if is_nidorina:
        body.sphere((0.0, y_chest - body_r * 0.22, tz - 0.045), body_r * 0.44, 0.055, 0.068, "hi", segs=8, rings=4)

    # --- Sturdy quadruped legs tucked closer to torso + grounded 3-clawed paws
    ly_f = y_chest + body_r * 0.28
    ly_r = y_rump - body_r * 0.34
    lx_sock_f = body_r * 0.78
    lx_out_f = body_r * 0.98
    lx_sock_r = body_r * 0.82
    lx_out_r = body_r * 1.04
    r_top = 0.072 if is_nidorina else 0.062
    r_bot = 0.056 if is_nidorina else 0.048
    top_z = tz - 0.02
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        _outward_quad_leg(body, True, side, tag, lx_sock_f, lx_out_f, ly_f, top_z, r_top, r_bot, "main", "dark", pal_claw="horn", claw_count=3)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _outward_quad_leg(body, False, side, tag, lx_sock_r, lx_out_r, ly_r, top_z, r_top * 1.08, r_bot, "main", "dark", pal_claw="horn", claw_count=3)

    body.tag = "tail"
    tail_len = body_r * 0.92 if is_nidorina else body_r * 0.72
    body.cone((0.0, y_rump + body_r * 0.04, tz - 0.01), (0.0, y_rump + body_r * 0.20 + tail_len, tz + 0.065), 0.044, "main", segs=6)

    bones = [
        ("Root", None, (0.0, y_mid, 0.12), (0.0, y_mid, tz)),
        ("Body", "Root", (0.0, y_mid, tz), (0.0, y_chest, tz + 0.02)),
        ("Head", "Body", (0.0, y_chest, tz + 0.02), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, y_rump + body_r * 0.10, tz - 0.01), (0.0, y_rump + body_r * 0.20 + tail_len, tz + 0.065)),
        ("Arm.L", "Body", (lx_sock_f * 1.05, ly_f, top_z), (lx_out_f, ly_f - 0.02, 0.03)),
        ("Arm.R", "Body", (-lx_sock_f * 1.05, ly_f, top_z), (-lx_out_f, ly_f - 0.02, 0.03)),
        ("Leg.L", "Root", (lx_sock_r * 1.05, ly_r, top_z), (lx_out_r, ly_r - 0.02, 0.03)),
        ("Leg.R", "Root", (-lx_sock_r * 1.05, ly_r, top_z), (-lx_out_r, ly_r - 0.02, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


CUSTOM_BUILDERS = {
    "wartortlejoe": build_wartortle_b1a,
    "ivysaurjoe": build_ivysaur_b1a,
    "nidoranfjoe": build_nidoran_b1a,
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
