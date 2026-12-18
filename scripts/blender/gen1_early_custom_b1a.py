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

    # --- head furniture: pointed ears, cheek fangs below chin
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.125 * side, head_c[1] + 0.03, head_c[2] + 0.11), (0.185 * side, head_c[1] + 0.07, head_c[2] + 0.27), 0.062, "main", segs=6)
        body.cone((0.128 * side, head_c[1] + 0.025, head_c[2] + 0.115), (0.178 * side, head_c[1] + 0.055, head_c[2] + 0.23), 0.030, "inner", segs=5)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((0.072 * side, head_c[1] - 0.105, head_c[2] - 0.115), (0.074 * side, head_c[1] - 0.118, head_c[2] - 0.195), 0.026, "horn", segs=5)
    # wide flat jaw/chin shelf under the face
    body.sphere((0.0, head_c[1] - 0.04, head_c[2] - 0.125), 0.125, 0.115, 0.045, "dark", segs=10, rings=4)

    # --- low, wide barrel torso with dark teal blotches (belly lighter, integrated)
    body.tag = "body"
    segs = 12

    def torso_pal(t: float, i: int) -> str:
        d = min(i, segs - i)
        if d <= 1 and 0.12 < t < 0.9:
            return "hi2"
        if 2 <= i <= segs - 2 and ((int(t * 9) * 5 + i * 3) % 8 == 0) and 0.1 < t < 0.92:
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

    # --- thick short legs: front pair + heavy hind haunches
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        quad_leg(body, True, side, tag, 0.27, -0.19, 0.27, 0.112, 0.088, "main", "dark", pal_claw="horn", claw_count=3)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        quad_leg(body, False, side, tag, 0.28, 0.27, 0.30, 0.135, 0.092, "main", "dark", pal_claw="horn", claw_count=3)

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
            m = base + r * 0.12 + V((0, 0, 0.26))
            t = base + r * 0.02 + V((0, 0, 0.50))
            curved_blade(body, b, m, t, 0.11, 0.16, 0.05, "bud_hi", "leaf", up_hint=r)
        body.cone(base + V((0, 0, 0.18)), base + V((0, 0, 0.58)), 0.06, "bud_dk", segs=6)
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
        ("Arm.L", "Body", (0.27, -0.19, 0.27), (0.27, -0.22, 0.03)),
        ("Arm.R", "Body", (-0.27, -0.19, 0.27), (-0.27, -0.22, 0.03)),
        ("Leg.L", "Root", (0.28, 0.27, 0.30), (0.28, 0.25, 0.03)),
        ("Leg.R", "Root", (-0.28, 0.27, 0.30), (-0.28, 0.25, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# #005 Charmeleon -- lean forward-tilted raptor stance, swept horn, integrated cream belly, flame tail
# --------------------------------------------------------------------------------------
def build_charmeleon_b1a(spec: dict):
    head_c = (0.0, -0.17, 0.96)
    head_r = (0.160, 0.160, 0.142)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#f7f2dc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    _register_fx("flame", "Tail", (0.0, 0.80, 0.68), (0.0, 0.88, 1.00))

    # --- head: bold backward-swept occipital horn, reptile snout/jaw wedge below chin
    body.tag = "head"
    with mat_slot(body, "matte"):
        tube(
            body,
            [
                (0.0, head_c[1] + 0.08, head_c[2] + 0.10),
                (0.0, head_c[1] + 0.20, head_c[2] + 0.18),
                (0.0, head_c[1] + 0.34, head_c[2] + 0.23),
                (0.0, head_c[1] + 0.45, head_c[2] + 0.24),
            ],
            [(0.068, 0.075), (0.056, 0.062), (0.036, 0.040), (0.012, 0.012)],
            segs=6,
            samples=3,
            ventral=(0, 0, -1),
            pal="main",
            cs="main",
            ce="main",
        )
    # Reptile snout / lower jaw wedge below face
    body.cone((0.0, head_c[1] - 0.02, head_c[2] - 0.105), (0.0, head_c[1] - 0.16, head_c[2] - 0.095), (0.105, 0.055), "main", segs=6, r_tip=0.042)
    body.sphere((0.0, head_c[1] - 0.012, head_c[2] - 0.115), 0.098, 0.115, 0.048, "dark", segs=10, rings=4)
    for side in (1, -1):  # subtle cheek-jaw angles outside face plate
        body.cone((0.125 * side, head_c[1] + 0.04, head_c[2] - 0.02), (0.195 * side, head_c[1] + 0.12, head_c[2] + 0.00), 0.044, "dark", segs=5)

    # --- stockier muscular torso with broader seamless cream belly
    body.tag = "body"
    segs = 16

    def belly_pal(t: float, i: int) -> str:
        d = min(i, segs - i)
        w = 4.2 * math.sin(math.pi * min(1.0, max(0.0, (t - 0.02) / 0.88))) ** 0.72
        if 0.03 < t < 0.92 and d <= w:
            return "hi"
        return "main"

    tube(
        body,
        [(0.0, 0.14, 0.40), (0.0, 0.08, 0.58), (0.0, -0.01, 0.75), (0.0, -0.09, 0.88)],
        [(0.220, 0.205), (0.255, 0.240), (0.215, 0.205), (0.130, 0.130)],
        segs=segs,
        samples=3,
        ventral=(0, -1, 0),
        pal=belly_pal,
        cs="main",
        ce="main",
    )
    tube(
        body,
        [(0.0, -0.06, 0.82), (0.0, -0.13, 0.90), (0.0, -0.17, 0.93)],
        [(0.115, 0.115), (0.115, 0.115), (0.105, 0.105)],
        segs=10,
        samples=2,
        ventral=(0, -1, 0),
        pal="main",
        cs="main",
        ce="main",
    )

    # --- muscular arms with sharp claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V((0.215 * side, -0.02, 0.78))
        el = V((0.305 * side, -0.10, 0.63))
        wr = V((0.255 * side, -0.24, 0.54))
        body.sphere(sh, 0.088, 0.084, 0.084, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.070, 0.066), (0.056, 0.054), (0.048, 0.046)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, V((-0.10 * side, -0.78, -0.42)).normalized(), V((0, 0, 1)), V((side, 0, 0)), 0.056, "main", "claw", fingers=3)

    # --- stockier heavy dinosaur legs with three claws
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hip = V((0.165 * side, 0.07, 0.44))
        knee = V((0.205 * side, -0.06, 0.25))
        ank = V((0.165 * side, 0.05, 0.10))
        toe = V((0.160 * side, -0.02, 0.055))
        body.sphere(hip, 0.150, 0.155, 0.138, "main", segs=9, rings=6)
        body.limb(
            [(hip, 0.138, 0.142), (hip.lerp(knee, 0.55), 0.115, 0.118), (knee, 0.088, 0.090), (ank, 0.060, 0.062), (toe, 0.050, 0.052)],
            "main",
            segs=8,
            cap_start="main",
            cap_end="main",
        )
        body.sphere(knee, 0.092, 0.092, 0.084, "main", segs=8, rings=5)
        arched_paw(body, 0.165 * side, -0.115, 0.0, 0.140, 0.245, 0.068, "main", pal_claw="claw", claw_count=3, claw_len=0.065, claw_r=0.019)

    # --- thick curved tail swinging up into a fuller multi-tongue flame
    body.tag = "tail"
    tail_ctrl = [(0.0, 0.13, 0.41), (0.0, 0.35, 0.29), (0.0, 0.60, 0.29), (0.0, 0.78, 0.42), (0.0, 0.86, 0.62)]
    tail_rad = [(0.128, 0.122), (0.105, 0.100), (0.078, 0.074), (0.058, 0.055), (0.044, 0.044)]
    tube(
        body,
        tail_ctrl,
        tail_rad,
        segs=8,
        samples=3,
        ventral=(0, 0, -1),
        pal=lambda t, i: "hi" if (i in (0, 7, 1) and t < 0.48) else "main",
        cs="main",
        ce="main",
    )
    layered_flame(body, V((0.0, 0.86, 0.62)), 0.48, 0.135, "flame", "flame_in", tilt=(0.0, 0.16, 1.0), tag="fx_a")
    layered_flame(body, V((0.0, 0.86, 0.67)), 0.30, 0.090, "flame_in", "flame", tilt=(0.0, 0.04, 1.0), tag="fx_b")

    bones = _joe_bones_biped(
        (0.0, 0.12, 0.42),
        (0.0, -0.09, 0.88),
        head_c,
        head_r,
        (0.0, 0.14, 0.41),
        (0.0, 0.86, 0.62),
        ((0.215, -0.02, 0.78), (0.255, -0.24, 0.54)),
        ((-0.215, -0.02, 0.78), (-0.255, -0.24, 0.54)),
        ((0.165, 0.07, 0.44), (0.160, -0.02, 0.04)),
        ((-0.165, 0.07, 0.44), (-0.160, -0.02, 0.04)),
        root=(0.0, 0.12, 0.25),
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
        pal_extra={"belly": "#f0e292", "spot": "#f2d852", "y_red": "#e0382e", "y_hi": "#ff6b5a"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.78),
    )

    # Plump curved segmented caterpillar body (6 distinct bulbous segments)
    seg_pts = [
        (0.0, -0.20, 0.28, 0.165, 0.155),
        (0.0, -0.02, 0.20, 0.190, 0.175),
        (0.0, 0.18, 0.18, 0.185, 0.170),
        (0.0, 0.37, 0.20, 0.165, 0.155),
        (0.0, 0.54, 0.25, 0.135, 0.125),
        (0.0, 0.69, 0.34, 0.095, 0.090),
    ]
    body.tag = "body"
    with mat_slot(body, "matte"):
        for idx, (x, y, z, rx, rz) in enumerate(seg_pts):
            if idx >= 4:
                body.tag = "tail"
            body.sphere((x, y, z), rx, rx * 0.92, rz, "main", segs=10, rings=7)
            # Integrated cream-yellow ventral belly lobe
            body.sphere((x, y - 0.01, z - rz * 0.58), rx * 0.76, rx * 0.74, rz * 0.52, "belly", segs=9, rings=5)
            # Yellow side spots on segments 1-3
            if 1 <= idx <= 3:
                for side in (1, -1):
                    body.sphere((side * rx * 0.90, y, z + 0.01), 0.042, 0.048, 0.042, "spot", segs=7, rings=5)
        # Tiny green prolegs underneath front/mid
        for idx, (tag_l, tag_r, y_p, z_p) in enumerate((("arm_l", "arm_r", -0.14, 0.06), ("leg_l", "leg_r", 0.14, 0.05))):
            for side, tag in ((1, tag_l), (-1, tag_r)):
                body.tag = tag
                body.sphere((0.11 * side, y_p, z_p), 0.042, 0.048, 0.042, "main", segs=7, rings=4)
        # Tail horn tip
        body.tag = "tail"
        body.cone((0.0, 0.73, 0.38), (0.0, 0.85, 0.48), (0.048, 0.048), "spot", segs=6, r_tip=0.010)

    # Bright red Y-shaped osmeterium on top of head (above face!)
    body.tag = "head"
    with mat_slot(body, "gloss"):
        stem_top = (0.0, -0.31, 0.62)
        body.limb([((0.0, -0.31, 0.56), 0.036, 0.036), (stem_top, 0.030, 0.030)], "y_red", segs=7, cap_start="y_red", cap_end="y_red")
        for side in (1, -1):
            tip = (0.115 * side, -0.32, 0.74)
            body.limb([(stem_top, 0.028, 0.028), ((0.065 * side, -0.315, 0.68), 0.024, 0.024), (tip, 0.028, 0.028)], "y_red", segs=7, cap_start="y_red", cap_end="y_hi")

    bones = [
        ("Root", None, (0.0, 0.10, 0.10), (0.0, 0.08, 0.22)),
        ("Body", "Root", (0.0, 0.08, 0.22), (0.0, -0.22, 0.34)),
        ("Head", "Body", (0.0, -0.22, 0.34), (0.0, -0.32, 0.60)),
        ("Tail", "Body", (0.0, 0.37, 0.20), (0.0, 0.84, 0.46)),
        ("Arm.L", "Body", (0.10, -0.14, 0.10), (0.12, -0.14, 0.02)),
        ("Arm.R", "Body", (-0.10, -0.14, 0.10), (-0.12, -0.14, 0.02)),
        ("Leg.L", "Root", (0.10, 0.14, 0.10), (0.12, 0.14, 0.02)),
        ("Leg.R", "Root", (-0.10, 0.14, 0.10), (-0.12, 0.14, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quadruped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #011 Metapod -- crescent-shaped angular chrysalis, sharp dorsal ridge, faceted plates
# --------------------------------------------------------------------------------------
def build_metapod_b1a(spec: dict):
    flush_c = (0.0, -0.20, 0.60)
    flush_r = (0.150, 0.140, 0.155)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"plate_hi": "#88d468", "seam": "#2c5f22"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_protrude=0.012,
    )

    body.tag = "body"
    # Iconic forward-leaning crescent-shell cocoon:
    # segmented tail-tip curves back at base (z=0.06..0.24), chest bulges forward (z=0.40..0.60),
    # upper prow sweeps forward-and-up to a sharp crescent crown (z=0.92).
    ctrl = [
        V((0.0, 0.34, 0.08)),
        V((0.0, 0.18, 0.18)),
        V((0.0, 0.02, 0.32)),
        V((0.0, -0.08, 0.50)),
        V((0.0, -0.07, 0.68)),
        V((0.0, -0.12, 0.84)),
        V((0.0, -0.16, 0.94)),
    ]
    # Sharp angular faceted keel cross-section (narrower dorsal/ventral keels, broad cheek facets)
    shape = [
        (0.0, 1.08),
        (0.72, 0.56),
        (1.00, -0.04),
        (0.58, -0.68),
        (0.0, -1.24),
        (-0.58, -0.68),
        (-1.00, -0.04),
        (-0.72, 0.56),
    ]
    rads = [
        (0.045, 0.050),
        (0.115, 0.125),
        (0.180, 0.195),
        (0.205, 0.220),
        (0.180, 0.195),
        (0.105, 0.125),
        (0.028, 0.040),
    ]
    with mat_slot(body, "matte"):
        tube(
            body,
            ctrl,
            rads,
            samples=2,
            ventral=(0.0, -1.0, 0.0),
            pal=lambda t, i: "seam" if (t < 0.28 and int(t * 28) % 2 == 1) else ("plate_hi" if i in (0, 7) else ("dark" if i in (3, 4, 5) else "main")),
            cs="dark",
            ce="plate_hi",
            shape=shape,
        )
        # Sharp dorsal keel fin jutting back from mid-upper back (iconic Metapod silhouette)
        curved_blade(
            body,
            V((0.0, 0.08, 0.66)),
            V((0.0, 0.22, 0.56)),
            V((0.0, 0.30, 0.44)),
            0.052,
            0.018,
            0.045,
            "plate_hi",
            "dark",
            up_hint=V((1.0, 0.0, 0.0)),
        )
        # Overlapping angular carapace chest plates below face
        for side in (1, -1):
            body.cone((0.06 * side, -0.18, 0.42), (0.01 * side, -0.27, 0.32), (0.095, 0.065), "plate_hi", segs=4, r_tip=0.022)
            body.limb(
                [((0.0, -0.23, 0.46), 0.012, 0.012), ((0.14 * side, -0.14, 0.40), 0.014, 0.014), ((0.16 * side, 0.02, 0.36), 0.012, 0.012)],
                "seam",
                segs=4,
            )

    bones = [
        ("Root", None, (0.0, 0.06, 0.06), (0.0, 0.04, 0.24)),
        ("Body", "Root", (0.0, 0.04, 0.24), (0.0, -0.06, 0.64)),
        ("Head", "Body", (0.0, -0.06, 0.64), (0.0, -0.15, 0.94)),
        ("Tail", "Root", (0.0, 0.18, 0.16), (0.0, 0.34, 0.08)),
        ("Arm.L", "Body", (0.14, -0.02, 0.46), (0.18, -0.02, 0.40)),
        ("Arm.R", "Body", (-0.14, -0.02, 0.46), (-0.18, -0.02, 0.40)),
        ("Leg.L", "Root", (0.08, 0.06, 0.16), (0.08, 0.04, 0.06)),
        ("Leg.R", "Root", (-0.08, 0.06, 0.16), (-0.08, 0.04, 0.06)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c, hover_z=0.04)


# --------------------------------------------------------------------------------------
# #012 Butterfree -- tall broad rounded upper wings, smaller lower wings, dark-vein white panels
# --------------------------------------------------------------------------------------
def build_butterfree_b1a(spec: dict):
    head_c = (0.0, -0.09, 0.67)
    head_r = (0.175, 0.155, 0.150)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"vein": "#181a24", "wing_w": "#f8fafc", "wing_tint": "#dce6f5"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.76),
    )

    body.tag = "body"
    # Plump dark-purple oval body
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.0, 0.42), 0.195, 0.180, 0.220, "main", segs=12, rings=8)
        neck_bridge(body, (0.0, -0.04, 0.56), 0.12, 0.11, head_c, (0.8, 0.8, 0.8), "main", segs=10, head_r=head_r)
        # Cute pale-blue mitten hands & big flat oval feet
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            body.limb([((0.15 * side, -0.06, 0.48), 0.044, 0.044), ((0.22 * side, -0.17, 0.42), 0.040, 0.040)], "hi", segs=7, cap_start="main", cap_end="hi")
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            body.sphere((0.105 * side, -0.05, 0.20), 0.062, 0.105, 0.044, "hi", segs=8, rings=5)

    # Curved dark-purple antennae on head
    body.tag = "head"
    for side in (1, -1):
        catmull_tube(
            body,
            [V((0.06 * side, -0.10, 0.80)), V((0.14 * side, -0.14, 0.94)), V((0.24 * side, -0.10, 1.02))],
            [(0.016, 0.016), (0.012, 0.012), (0.018, 0.018)],
            segs=5,
            samples=2,
            pal_fn="vein",
            cap_start="main",
            cap_end="vein",
        )

    # Tall broad rounded upper wings + smaller lower wings with crisp dark-vein borders
    def _bf_wing_panel(side: int, pts_2d: list[tuple[float, float]], y_off: float, z_off: float, thick: float = 0.018):
        # Extruded faceted wing panel + dark vein border + inner vein ribs
        c_pts = [V((x * side, y_off + abs(x) * 0.14, z_off + z)) for x, z in pts_2d]
        n = len(c_pts)
        f_ring = [p + V((0, -thick * 0.5, 0)) for p in c_pts]
        b_ring = [p + V((0, thick * 0.5, 0)) for p in c_pts]
        body.loft([f_ring, b_ring], "wing_w", cap_start="wing_w", cap_end="wing_w")
        # Dark vein rim around perimeter + 2 internal vein struts
        for i in range(n):
            j = (i + 1) % n
            body.limb([(c_pts[i], 0.016, 0.016), (c_pts[j], 0.016, 0.016)], "vein", segs=4)
        for idx in (1, 3):
            body.limb([(c_pts[0], 0.012, 0.012), (c_pts[idx], 0.010, 0.010)], "vein", segs=4)

    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            body.limb([((0.08 * side, 0.04, 0.46), 0.030, 0.028), ((0.14 * side, 0.08, 0.46), 0.026, 0.024)], "main", segs=6)
            # Upper tall broad rounded butterfly wing rooted into thorax
            _bf_wing_panel(
                side,
                [(0.07, 0.50), (0.36, 0.84), (0.72, 0.94), (0.86, 0.72), (0.74, 0.44), (0.38, 0.36)],
                y_off=0.06,
                z_off=0.0,
            )
            # Lower smaller rounded butterfly wing rooted into thorax (kept well above z=0)
            _bf_wing_panel(
                side,
                [(0.07, 0.40), (0.44, 0.36), (0.58, 0.18), (0.44, 0.06), (0.14, 0.16)],
                y_off=0.07,
                z_off=0.0,
            )

    bones = _joe_bones_biped(
        (0.0, 0.0, 0.34),
        (0.0, -0.02, 0.56),
        head_c,
        head_r,
        (0.0, 0.14, 0.32),
        (0.0, 0.24, 0.28),
        ((0.14, 0.14, 0.50), (0.75, 0.26, 0.80)),
        ((-0.14, 0.14, 0.50), (-0.75, 0.26, 0.80)),
        ((0.105, -0.02, 0.24), (0.105, -0.06, 0.16)),
        ((-0.105, -0.02, 0.24), (-0.105, -0.06, 0.16)),
        root=(0.0, 0.0, 0.22),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.22)


# --------------------------------------------------------------------------------------
# #014 Kakuna -- tall slender curved golden cocoon, dome helmet top, folded collar crease
# --------------------------------------------------------------------------------------
def build_kakuna_b1a(spec: dict):
    flush_c = (0.0, -0.055, 0.72)
    flush_r = (0.160, 0.155, 0.145)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"crease": "#7c5a18", "gold_hi": "#f8e284"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_protrude=0.012,
    )

    body.tag = "body"
    # Angular hexagonal-shield cocoon with broad dome helmet top, sharp shoulder facets, and tapered lower apex
    ctrl = [
        V((0.0, 0.06, 0.04)),
        V((0.0, 0.02, 0.18)),
        V((0.0, -0.02, 0.36)),
        V((0.0, -0.03, 0.56)),
        V((0.0, -0.02, 0.72)),
        V((0.0, 0.02, 0.86)),
        V((0.0, 0.04, 0.94)),
    ]
    # Crisp 8-vertex hexagonal-shield cross-section
    shape = [
        (0.0, 1.04),
        (0.78, 0.68),
        (1.06, 0.0),
        (0.74, -0.72),
        (0.0, -1.06),
        (-0.74, -0.72),
        (-1.06, 0.0),
        (-0.78, 0.68),
    ]
    rads = [
        (0.036, 0.036),
        (0.115, 0.105),
        (0.170, 0.145),
        (0.220, 0.165),
        (0.195, 0.175),
        (0.145, 0.135),
        (0.045, 0.045),
    ]
    with mat_slot(body, "matte"):
        tube(
            body,
            ctrl,
            rads,
            samples=2,
            ventral=(0.0, -1.0, 0.0),
            pal=lambda t, i: "crease" if (t < 0.25 and int(t * 28) % 2 == 1) else ("gold_hi" if i in (0, 7) else ("dark" if i in (3, 4, 5) else "main")),
            cs="dark",
            ce="gold_hi",
            shape=shape,
        )
        # Sharp shoulder facets jutting outward below the helmet rim
        for side in (1, -1):
            body.cone((0.14 * side, -0.03, 0.56), (0.28 * side, 0.01, 0.50), (0.085, 0.075), "gold_hi", segs=4, r_tip=0.018)
            # Folded wing-like frontal chest plates flanking the central tie
            body.cone((0.11 * side, -0.14, 0.46), (0.03 * side, -0.19, 0.28), (0.075, 0.045), "main", segs=4, r_tip=0.020)
            body.limb(
                [((0.0, -0.19, 0.50), 0.012, 0.012), ((0.14 * side, -0.13, 0.52), 0.013, 0.013), ((0.22 * side, -0.02, 0.50), 0.011, 0.011)],
                "crease",
                segs=4,
            )
        # Central folded tie-like frontal chest plate below face
        body.cone((0.0, -0.18, 0.54), (0.0, -0.22, 0.24), (0.068, 0.042), "gold_hi", segs=4, r_tip=0.014)

    bones = [
        ("Root", None, (0.0, 0.04, 0.04), (0.0, 0.02, 0.24)),
        ("Body", "Root", (0.0, 0.02, 0.24), (0.0, -0.02, 0.68)),
        ("Head", "Body", (0.0, -0.02, 0.68), (0.0, 0.04, 0.94)),
        ("Tail", "Root", (0.0, 0.05, 0.12), (0.0, 0.08, 0.04)),
        ("Arm.L", "Body", (0.16, 0.0, 0.52), (0.24, 0.0, 0.46)),
        ("Arm.R", "Body", (-0.16, 0.0, 0.52), (-0.24, 0.0, 0.46)),
        ("Leg.L", "Root", (0.08, 0.02, 0.16), (0.08, 0.02, 0.04)),
        ("Leg.R", "Root", (-0.08, 0.02, 0.16), (-0.08, 0.02, 0.04)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c, hover_z=0.04)


def build_beedrill_b1a(spec: dict):
    head_c = (0.0, -0.09, 0.72)
    head_r = (0.165, 0.155, 0.150)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"vein": "#1c1d24", "wing_w": "#ebf2fa", "lance": "#f4f6f8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.80, 0.76),
    )

    body.tag = "body"
    with mat_slot(body, "matte"):
        # Wasp thorax
        body.sphere((0.0, 0.0, 0.48), 0.145, 0.140, 0.160, "main", segs=10, rings=6)
        neck_bridge(body, (0.0, -0.04, 0.58), 0.10, 0.095, head_c, (0.8, 0.8, 0.8), "main", segs=8, head_r=head_r)
        # Striped wasp abdomen + sharp stinger lifted well above ground (z >= 0.24)
        ab_ctrl = [V((0.0, 0.08, 0.38)), V((0.0, 0.24, 0.32)), V((0.0, 0.42, 0.30)), V((0.0, 0.56, 0.27))]
        ab_rad = [(0.110, 0.110), (0.175, 0.170), (0.145, 0.140), (0.065, 0.065)]
        tube(
            body,
            ab_ctrl,
            ab_rad,
            segs=10,
            samples=2,
            ventral=(0.0, 0.0, -1.0),
            pal=lambda t, i: "dark" if (0.28 < t < 0.44 or 0.58 < t < 0.74) else "main",
            cs="main",
            ce="dark",
        )
        body.cone((0.0, 0.54, 0.27), (0.0, 0.70, 0.23), 0.055, "horn", segs=6, r_tip=0.008)

    # Curved dark antennae on head
    body.tag = "head"
    for side in (1, -1):
        catmull_tube(
            body,
            [V((0.06 * side, -0.10, 0.85)), V((0.14 * side, -0.16, 0.98)), V((0.24 * side, -0.22, 1.02))],
            [(0.015, 0.015), (0.012, 0.012), (0.012, 0.012)],
            segs=5,
            samples=2,
            pal_fn="dark",
            cap_start="main",
            cap_end="dark",
        )

    # Arms with conical white-silver lance drills
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V((0.13 * side, -0.02, 0.52))
        el = V((0.24 * side, -0.12, 0.48))
        wr = V((0.22 * side, -0.22, 0.52))
        catmull_tube(body, [sh, el, wr], [(0.032, 0.032), (0.026, 0.026), (0.030, 0.030)], segs=6, samples=2, pal_fn="dark", cap_start="main", cap_end="dark")
        with mat_slot(body, "gloss"):
            body.cone(wr, wr + V((0.04 * side, -0.28, 0.08)), 0.072, "lance", segs=7, r_tip=0.008)

    # Jointed dark wasp legs lifted cleanly above z=0.10
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.limb(
            [
                ((0.10 * side, 0.02, 0.36), 0.024, 0.024),
                ((0.17 * side, 0.00, 0.24), 0.018, 0.018),
                ((0.15 * side, -0.06, 0.14), 0.014, 0.014),
            ],
            "dark",
            segs=5,
            cap_start="main",
            cap_end="dark",
            smooth_path=False,
        )

    # 4 veined wasp wings on upper back
    def _wasp_wing(side: int, pts_2d: list[tuple[float, float]], y_off: float):
        c_pts = [V((x * side, y_off + abs(x) * 0.18, z)) for x, z in pts_2d]
        f_ring = [p + V((0, -0.008, 0)) for p in c_pts]
        b_ring = [p + V((0, 0.008, 0)) for p in c_pts]
        body.loft([f_ring, b_ring], "wing_w", cap_start="wing_w", cap_end="wing_w")
        for i in range(len(c_pts)):
            body.limb([(c_pts[i], 0.012, 0.012), (c_pts[(i + 1) % len(c_pts)], 0.012, 0.012)], "vein", segs=4)

    with mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            _wasp_wing(side, [(0.08, 0.56), (0.44, 0.84), (0.68, 0.78), (0.54, 0.56), (0.14, 0.48)], y_off=0.08)
            _wasp_wing(side, [(0.08, 0.48), (0.42, 0.50), (0.50, 0.36), (0.16, 0.40)], y_off=0.10)

    bones = _joe_bones_biped(
        (0.0, 0.0, 0.38),
        (0.0, -0.02, 0.58),
        head_c,
        head_r,
        (0.0, 0.10, 0.38),
        (0.0, 0.58, 0.27),
        ((0.13, -0.02, 0.52), (0.26, -0.45, 0.58)),
        ((-0.13, -0.02, 0.52), (-0.26, -0.45, 0.58)),
        ((0.10, 0.02, 0.36), (0.15, -0.06, 0.14)),
        ((-0.10, 0.02, 0.36), (-0.15, -0.06, 0.14)),
        root=(0.0, 0.0, 0.24),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.18)


# --------------------------------------------------------------------------------------
# #020 Raticate -- hunched upright rat stance, ragged dark-tipped ears, whiskers, buck teeth, naked tail
# --------------------------------------------------------------------------------------
def build_raticate_b1a(spec: dict):
    head_c = (0.0, -0.15, 0.62)
    head_r = (0.195, 0.180, 0.165)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"tail_pink": "#e2a296", "ear_in": "#5e3c1b", "teeth": "#f8f4e6"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_scale=(0.82, 0.76),
    )

    # Stockier hunched upright rat torso with broad integrated cream belly
    body.tag = "body"
    ctrl = [V((0.0, 0.10, 0.20)), V((0.0, 0.04, 0.34)), V((0.0, -0.04, 0.48)), V((0.0, -0.11, 0.58))]
    rads = [(0.23, 0.20), (0.28, 0.24), (0.24, 0.21), (0.15, 0.14)]
    with mat_slot(body, "matte"):
        tube(
            body,
            ctrl,
            rads,
            segs=10,
            samples=2,
            ventral=(0.0, -1.0, 0.0),
            pal=lambda t, i: "hi" if i in (0, 1, 2, 8, 9) else "main",
            cs="main",
            ce="main",
        )
        # Sculpted cream cheek-fur tufts & thick sculpted cheek-whisker blades (replacing thin stick whiskers)
        for side in (1, -1):
            body.sphere((0.165 * side, -0.13, 0.55), 0.092, 0.082, 0.072, "hi", segs=8, rings=5)
            for kz, ky, kr in ((0.05, 0.0, 0.036), (0.0, 0.03, 0.040), (-0.05, 0.05, 0.034)):
                curved_blade(
                    body,
                    V((0.175 * side, -0.12 + ky * 0.5, 0.56 + kz * 0.5)),
                    V((0.29 * side, -0.08 + ky, 0.58 + kz * 1.3)),
                    V((0.39 * side, -0.02 + ky * 1.4, 0.61 + kz * 2.0)),
                    kr,
                    kr * 0.75,
                    0.022,
                    "hi",
                    "main",
                    up_hint=V((0.0, 0.0, 1.0)),
                )

    # Clean non-clipping buck teeth rooted inside chin and jutting slightly forward
    body.tag = "head"
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((0.034 * side, -0.225, 0.49), (0.032 * side, -0.265, 0.39), (0.028, 0.016), "teeth", segs=4, r_tip=0.014)

    # Ragged dark-tipped rat ears rooted cleanly inside skull
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.cone((0.105 * side, -0.095, 0.705), (0.255 * side, -0.035, 0.885), (0.096, 0.042), "main", segs=6, r_tip=0.024)
            body.cone((0.112 * side, -0.110, 0.705), (0.235 * side, -0.050, 0.855), (0.058, 0.024), "ear_in", segs=5, r_tip=0.014)

    # Hunched clawed front paws + thicker muscular hind legs grounded at z >= 0.01
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb([((0.19 * side, -0.06, 0.45), 0.056, 0.054), ((0.20 * side, -0.22, 0.36), 0.044, 0.044)], "main", segs=7, cap_start="main", cap_end="hi")
        arched_paw(body, 0.20 * side, -0.24, 0.35, 0.065, 0.095, 0.042, "hi", pal_claw="horn", claw_count=3, claw_len=0.035, claw_r=0.012)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.175 * side, 0.05, 0.21), 0.120, 0.128, 0.110, "main", segs=9, rings=6)
        body.limb(
            [
                ((0.175 * side, 0.04, 0.19), 0.098, 0.102),
                ((0.175 * side, -0.02, 0.12), 0.082, 0.086),
                ((0.175 * side, 0.01, 0.06), 0.062, 0.066),
                ((0.175 * side, -0.03, 0.045), 0.056, 0.060),
            ],
            "main",
            segs=8,
            cap_start="main",
            cap_end="hi",
            smooth_path=False,
        )
        arched_paw(body, 0.175 * side, -0.08, 0.040, 0.11, 0.21, 0.055, "hi", pal_claw="horn", claw_count=3, claw_len=0.045, claw_r=0.014)

    # Naked pink-tan curling rat tail
    body.tag = "tail"
    catmull_tube(
        body,
        [V((0.0, 0.19, 0.22)), V((0.07, 0.40, 0.17)), V((0.19, 0.58, 0.25)), V((0.25, 0.70, 0.43)), V((0.19, 0.74, 0.58))],
        [(0.048, 0.048), (0.038, 0.038), (0.028, 0.028), (0.020, 0.020), (0.012, 0.012)],
        segs=7,
        samples=3,
        pal_fn="tail_pink",
        cap_start="tail_pink",
        cap_end="tail_pink",
    )

    bones = _joe_bones_biped(
        (0.0, 0.05, 0.24),
        (0.0, -0.08, 0.55),
        head_c,
        head_r,
        (0.0, 0.19, 0.22),
        (0.19, 0.74, 0.58),
        ((0.19, -0.06, 0.45), (0.20, -0.24, 0.35)),
        ((-0.19, -0.06, 0.45), (-0.20, -0.24, 0.35)),
        ((0.175, 0.05, 0.21), (0.175, -0.10, 0.04)),
        ((-0.175, 0.05, 0.21), (-0.175, -0.10, 0.04)),
        root=(0.0, 0.06, 0.14),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


CUSTOM_BUILDERS = {
    "ivysaurjoe": build_ivysaur_b1a,
    "charmeleonjoe": build_charmeleon_b1a,
    "caterpiejoe": build_caterpie_b1a,
    "metapodjoe": build_metapod_b1a,
    "butterfreejoe": build_butterfree_b1a,
    "kakunajoe": build_kakuna_b1a,
    "beedrilljoe": build_beedrill_b1a,
    "raticatejoe": build_raticate_b1a,
}
