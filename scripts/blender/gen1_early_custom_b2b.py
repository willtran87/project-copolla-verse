"""Dedicated v6 high-detail low-poly builders for early-dex Gen-1 'joe' species (slice b2b).

Species: parasjoe, parasectjoe, meowthjoe, persianjoe, psyduckjoe, golduckjoe.
Exposes `CUSTOM_BUILDERS = {id: fn(spec)}` for `gen1_early_dispatch`.
Every builder reuses the late-dex framework (`setup_late_creature` / `finish_late_creature`) so the
output has the standard 8-bone rig, 4 NLA clips (Idle/Walk/Attack/Hit), flat-shaded low-poly facets and
Joe's unobstructed face looking down -Y.
"""

from __future__ import annotations

import math
import os
import random
import sys

from mathutils import Euler, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core  # noqa: E402
from blender.gen1_custom_late import (  # noqa: E402
    arched_paw,
    catmull_tube,
    curved_blade,
    finish_late_creature,
    mat_slot,
    neck_bridge,
    quad_leg,
    setup_late_creature,
)


# --------------------------------------------------------------------------------------
# Shared sculpting helpers
# --------------------------------------------------------------------------------------
def V(x, y, z) -> Vector:
    return Vector((x, y, z))


def vloft(part: core.Part, rows, n: int, pal, cap_start=None, cap_end=None):
    """Upright loft; rows are (z, cy, rx, ry). Ring vertex 0 faces -Y (front)."""
    rings = [core.ellipse_ring(0.0, cy, z, rx, ry, n) for z, cy, rx, ry in rows]
    return part.loft(rings, pal, cap_start=cap_start, cap_end=cap_end)


def yloft(part: core.Part, rows, n: int, pal, cap_start=None, cap_end=None):
    """Horizontal loft along Y; rows are (y, z, rx, rz). Ring vertex 0 is the belly line (bottom)."""
    rings = []
    for y, z, rx, rz in rows:
        ring = []
        for i in range(n):
            a = -math.pi / 2 + 2.0 * math.pi * i / n
            ring.append(V(rx * math.cos(a), y, z + rz * math.sin(a)))
        rings.append(ring)
    return part.loft(rings, pal, cap_start=cap_start, cap_end=cap_end)


def pyramid(part: core.Part, base, tip, u: Vector, v: Vector, ru: float, rv: float, pal: str, segs: int = 6):
    ring = core.axis_ring(Vector(base), u, v, ru, rv, segs)
    vs = [part.vert(p) for p in ring]
    t = part.vert(Vector(tip))
    part.face(vs[::-1], pal)
    for i in range(segs):
        part.face((vs[i], vs[(i + 1) % segs], t), pal)


def sphere_dir(c, r, elev_deg: float, azim_deg: float = 0.0, push: float = 0.0):
    """Point + outward normal on an axis-aligned ellipsoid at elevation/azimuth (azim 0 = front, -Y)."""
    el, az = math.radians(elev_deg), math.radians(azim_deg)
    d = V(math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))
    p = V(c[0] + r[0] * d.x, c[1] + r[1] * d.y, c[2] + r[2] * d.z)
    n = V(d.x / r[0], d.y / r[1], d.z / r[2]).normalized()
    return p + n * push, n


def disc(part: core.Part, centre, normal: Vector, radius: float, thick: float, pal: str, segs: int = 8):
    n = Vector(normal).normalized()
    c = Vector(centre)
    part.cone(c - n * (thick * 0.3), c + n * thick, radius, pal, segs=segs, r_tip=radius * 0.94)


def digit(part: core.Part, base, tip, r0: float, r1: float, pal: str, pal_claw: str | None = None, claw_len: float = 0.045, segs: int = 5):
    b, t = Vector(base), Vector(tip)
    part.limb([(b, r0, r0), (t, r1, r1)], pal, segs=segs, cap_start=pal, cap_end=pal)
    if pal_claw:
        d = (t - b).normalized()
        part.cone(t - d * 0.006, t + d * claw_len, r1 * 1.25, pal_claw, segs=5)


def webbed_digits(
    part: core.Part,
    base,
    forward: Vector,
    side: Vector,
    n: int,
    spread: float,
    length: float,
    r0: float,
    r1: float,
    pal: str,
    pal_web: str,
    pal_claw: str | None,
    claw_len: float = 0.05,
    web_t: float = 0.30,
    web_th: float = 0.008,
):
    b = Vector(base)
    F, S = Vector(forward).normalized(), Vector(side).normalized()
    ds, tips = [], []
    for j in range(n):
        f = 0.0 if n == 1 else -1.0 + 2.0 * j / (n - 1)
        d = (F * math.cos(spread * f) + S * math.sin(spread * f)).normalized()
        ln = length * (1.0 - 0.10 * abs(f))
        ds.append(d)
        tips.append(b + d * ln)
        digit(part, b + d * (length * 0.06), b + d * ln, r0, r1, pal, pal_claw, claw_len)
    for j in range(n - 1):
        m0 = b + ds[j] * (length * web_t)
        m1 = b + ds[j + 1] * (length * web_t)
        t0 = b + ds[j] * (length * 0.84)
        t1 = b + ds[j + 1] * (length * 0.84)
        part.bevel_plate([m0, t0, t1, m1], web_th, pal_web, pal_web, pal_web, bevel=0.10)
    return tips


def duck_bill(
    part: core.Part,
    c0,
    length: float,
    w0: float,
    w1: float,
    th0: float,
    th1: float,
    droop: float,
    pal: str,
    pal_under: str | None = None,
    n: int = 10,
    taper_start: float = 0.72,
    tip_w: float = 0.0,
):
    """Flat spatulate/pointed duck bill loft that projects toward -Y from `c0`."""
    c0 = Vector(c0)
    ts = [0.0, 0.22, 0.48, taper_start, min(0.92, taper_start + 0.18), min(0.985, taper_start + 0.26)]
    rows = []
    for t in ts:
        if t <= taper_start:
            k = math.sin(min(1.0, t / max(1e-3, taper_start)) * math.pi / 2.0)
            rx = w0 + (w1 - w0) * k
            rz = th0 + (th1 - th0) * k
        else:
            u = (t - taper_start) / max(1e-3, 1.0 - taper_start)
            f = math.sqrt(max(0.05, 1.0 - u * u))
            rx = max(tip_w, w1 * f)
            rz = max(0.006, th1 * (0.45 + 0.55 * f))
        rows.append((c0.y - length * t, c0.z - droop * (t ** 1.7), rx, rz))
    rings = []
    for y, z, rx, rz in rows:
        ring = []
        for i in range(n):
            a = -math.pi / 2 + 2.0 * math.pi * i / n
            ring.append(V(c0.x + rx * math.cos(a), y, z + rz * math.sin(a)))
        rings.append(ring)

    def pal_fn(_k, i):
        # belly/underside of bill (bottom 3 faces) uses the under tone, integrated into the loft
        if pal_under and (i in (0, n - 1, 1, n - 2)):
            return pal_under
        return pal

    part.loft(rings, pal_fn, cap_start=pal, cap_end=pal)
    return rows


def mushroom_cap(
    part: core.Part,
    center,
    rx: float,
    ry: float,
    h: float,
    pal_cap: str,
    pal_spot: str,
    pal_gill: str,
    tilt_deg=(0.0, 0.0, 0.0),
    profile=None,
    n: int = 14,
    seed: int = 1,
    n_spots: int = 9,
    spot_rows=(3, 4, 5),
):
    """Faceted domed mushroom cap with a gilled underside and blotchy spots coloured per facet."""
    prof = profile or [
        (0.40, 0.12),
        (0.78, 0.04),
        (1.00, -0.06),
        (1.03, 0.08),
        (0.97, 0.32),
        (0.80, 0.60),
        (0.52, 0.84),
        (0.24, 0.97),
    ]
    c = Vector(center)
    M = Euler(tuple(math.radians(a) for a in tilt_deg), "XYZ").to_matrix()

    def P(x, y, z):
        return c + M @ Vector((x, y, z))

    rings = []
    for rs, zf in prof:
        rings.append([P(rx * rs * math.cos(-math.pi / 2 + 2 * math.pi * i / n), ry * rs * math.sin(-math.pi / 2 + 2 * math.pi * i / n), h * zf) for i in range(n)])

    rnd = random.Random(seed)
    spots: set[tuple[int, int]] = set()
    rows = [k for k in spot_rows if 2 < k < len(prof) - 1]
    tries = 0
    while len(spots) < n_spots * 2 and tries < 400:
        tries += 1
        k = rnd.choice(rows)
        i = rnd.randrange(n)
        w = rnd.choice((1, 2, 2))
        cells = {(k, (i + d) % n) for d in range(w)}
        # keep spots from touching
        near = {(kk, (ii + dd) % n) for kk, ii in cells for dd in (-1, 0, 1) for kk in (kk - 1, kk, kk + 1)}
        if near & spots:
            continue
        spots |= cells

    def pal(k, i):
        if k < 2:
            return pal_gill
        if (k, i) in spots:
            return pal_spot
        return pal_cap

    vr = part.loft(rings, pal, cap_start=None, cap_end=None)
    part.fan(vr[0][::-1], P(0, 0, h * (prof[0][1] - 0.04)), pal_gill)
    part.fan(vr[-1], P(0, 0, h * 1.02), pal_cap)
    return vr


def insect_leg(
    part: core.Part,
    tag: str,
    side: int,
    hip,
    knee,
    foot,
    r0: float,
    pal: str,
    pal_tip: str | None = None,
):
    part.tag = tag
    h = V(hip[0] * side, hip[1], hip[2])
    k = V(knee[0] * side, knee[1], knee[2])
    f = V(foot[0] * side, foot[1], foot[2])
    part.sphere(h, r0 * 1.25, r0 * 1.25, r0 * 1.25, pal, segs=6, rings=4)
    part.limb([(h, r0, r0), (k, r0 * 0.82, r0 * 0.82), (f, r0 * 0.34, r0 * 0.34)], pal, segs=5, cap_start=pal, cap_end=pal_tip or pal)
    part.sphere(k, r0 * 1.12, r0 * 1.12, r0 * 1.12, pal, segs=6, rings=4)


def whiskers(part: core.Part, side: int, base, tips, pal: str, r: float = 0.0065):
    for t in tips:
        b = V(base[0] * side, base[1], base[2])
        tp = V(t[0] * side, t[1], t[2])
        part.cone(b, tp, r, pal, segs=4)


def crab_claw(
    part: core.Part,
    side: int,
    palm,
    fwd: Vector,
    sc: float,
    pal_main: str,
    pal_in: str,
    jaw_len: float = 0.30,
    palm_r: float = 0.095,
    jaw_w: float = 0.11,
    jaw_th: float = 0.075,
    bow: float = 0.075,
):
    """Large crescent pincer: rounded palm + two curved jaw blades that meet at the tips."""
    p = Vector(palm)
    F = Vector(fwd).normalized()
    O = V(side, 0.0, 0.0)
    part.sphere(p, palm_r * sc, palm_r * sc * 1.05, palm_r * sc * 0.95, pal_main, segs=9, rings=6)
    L = jaw_len * sc
    # outer (fixed) jaw bows outward then hooks in; inner (movable) jaw is shorter and straighter
    b1 = p + O * (0.025 * sc)
    m1 = p + F * (L * 0.52) + O * (bow * sc)
    t1 = p + F * L + O * (0.008 * sc)
    curved_blade(part, b1, m1, t1, jaw_w * sc, jaw_w * 0.96 * sc, jaw_th * sc, pal_main, pal_in, up_hint=V(0, 0, 1))
    b2 = p - O * (0.030 * sc)
    m2 = p + F * (L * 0.48) - O * (bow * 0.18 * sc) + V(0, 0, -0.012 * sc)
    t2 = p + F * (L * 0.88) + O * (0.030 * sc)
    curved_blade(part, b2, m2, t2, jaw_w * 0.78 * sc, jaw_w * 0.74 * sc, jaw_th * 0.86 * sc, pal_main, pal_in, up_hint=V(0, 0, 1))


# --------------------------------------------------------------------------------------
# #046 Paras
# --------------------------------------------------------------------------------------
def build_paras(spec: dict):
    head_c = (0.0, -0.27, 0.31)
    head_r = (0.168, 0.152, 0.150)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"leg": "#a8562a", "shell": "#d4722e", "spot": "#f4d878", "stem": "#f2dfa8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=12,
        sculpt_rings=8,
    )
    body.tag = "head"
    # five tiny brown carapace studs on the crown (above the brow, clear of the face)
    for ang, dy in ((-40, 0.0), (-14, 0.03), (14, 0.03), (40, 0.0), (0, 0.075)):
        p, n = sphere_dir(head_c, head_r, 66.0 + (dy * 90.0), ang if abs(ang) > 0 else 0.0, 0.0)
        p = V(head_c[0] + math.sin(math.radians(ang)) * head_r[0] * 0.55, head_c[1] + head_r[1] * (0.10 + dy * 2.0), head_c[2] + head_r[2] * 0.92)
        body.sphere(p, 0.018, 0.018, 0.014, "leg", segs=6, rings=3)

    # --- plump segmented cicada carapace: horizontal loft with ridged segments, cream underbelly integrated ---
    body.tag = "body"
    segs = 12
    rows = [
        (-0.14, 0.28, 0.14, 0.13),
        (-0.04, 0.29, 0.225, 0.19),
        (0.04, 0.30, 0.250, 0.205),
        (0.11, 0.30, 0.232, 0.195),
        (0.19, 0.30, 0.262, 0.210),
        (0.26, 0.29, 0.240, 0.195),
        (0.33, 0.28, 0.215, 0.180),
        (0.41, 0.26, 0.120, 0.110),
    ]

    def body_pal(k, i):
        if i in (0, 1, segs - 1) and k >= 1:
            return "horn"
        return "shell" if k % 2 == 1 else "main"

    yloft(body, rows, segs, body_pal, cap_start="horn", cap_end="shell")
    # neck/head blend
    neck_bridge(body, (0.0, -0.10, 0.30), 0.12, 0.11, head_c, (1, 1, 1), "main", head_r=head_r)

    # --- two plump spotted mushrooms on the back (stalk + domed cap), splayed outward ---
    body.tag = "body"
    for side in (1, -1):
        base = V(0.12 * side, 0.12, 0.43)
        top = V(0.20 * side, 0.14, 0.60)
        body.limb([(base, 0.058, 0.058), ((base + top) * 0.5, 0.048, 0.048), (top, 0.044, 0.044)], "stem", segs=7, cap_start="stem", cap_end="stem")
        mushroom_cap(
            body,
            top + V(0.0, 0.0, -0.01),
            0.185,
            0.170,
            0.185,
            "dark",
            "spot",
            "stem",
            tilt_deg=(0.0, 18.0 * side, 0.0),
            n=14,
            seed=3 + (side > 0) * 11,
            n_spots=5,
        )

    # --- two big crescent claws (arms) flanking the face ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V(0.20 * side, -0.08, 0.29)
        el = V(0.33 * side, -0.20, 0.26)
        wr = V(0.37 * side, -0.33, 0.16)
        body.sphere(sh, 0.066, 0.066, 0.064, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.058, 0.056), (0.052, 0.050), (0.056, 0.054)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        crab_claw(body, side, wr + V(0.0, -0.02, -0.02), V(0.05 * side, -0.78, -0.40), 1.0, "main", "shell", jaw_len=0.30, palm_r=0.092, jaw_w=0.105, jaw_th=0.072, bow=0.070)

    # --- six articulated insect legs (3 per side) ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        for y_off, dy in ((-0.02, -0.07), (0.12, 0.02), (0.26, 0.11)):
            insect_leg(body, tag, side, (0.21, y_off, 0.24), (0.38, y_off + 0.02, 0.34), (0.50, y_off + dy, 0.012), 0.030, "leg", "leg")

    bones = [
        ("Root", None, (0.0, 0.05, 0.10), (0.0, 0.05, 0.30)),
        ("Body", "Root", (0.0, 0.05, 0.30), (0.0, -0.10, 0.31)),
        ("Head", "Body", (0.0, -0.10, 0.30), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.30, 0.30), (0.0, 0.42, 0.28)),
        ("Arm.L", "Body", (0.20, -0.08, 0.29), (0.38, -0.40, 0.12)),
        ("Arm.R", "Body", (-0.20, -0.08, 0.29), (-0.38, -0.40, 0.12)),
        ("Leg.L", "Root", (0.21, 0.12, 0.24), (0.50, 0.14, 0.02)),
        ("Leg.R", "Root", (-0.21, 0.12, 0.24), (-0.50, 0.14, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="crab", face_target=head_c)


# --------------------------------------------------------------------------------------
# #047 Parasect
# --------------------------------------------------------------------------------------
def build_parasect(spec: dict):
    head_c = (0.0, -0.275, 0.355)
    head_r = (0.140, 0.130, 0.125)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"leg": "#b8632f", "shell": "#cf6c34", "spot": "#f5da78", "gill": "#f6e6b8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.70),
        sculpt_segs=12,
        sculpt_rings=8,
    )
    # --- crab-bug body tucked beneath the cap ---
    body.tag = "body"
    segs = 12
    rows = [
        (-0.20, 0.30, 0.13, 0.12),
        (-0.08, 0.31, 0.225, 0.195),
        (0.06, 0.315, 0.262, 0.215),
        (0.20, 0.31, 0.262, 0.215),
        (0.31, 0.29, 0.200, 0.170),
        (0.41, 0.27, 0.115, 0.105),
    ]

    def body_pal(k, i):
        if i in (0, 1, segs - 1) and k >= 1:
            return "horn"
        return "shell" if k % 2 == 0 else "main"

    yloft(body, rows, segs, body_pal, cap_start="horn", cap_end="shell")
    neck_bridge(body, (0.0, -0.12, 0.31), 0.12, 0.11, head_c, (1, 1, 1), "main", head_r=head_r)

    # --- massive overhanging bell-shaped spotted mushroom cap engulfing the back ---
    body.tag = "body"
    bell = [
        (0.30, 0.10),
        (0.74, 0.03),
        (0.97, -0.06),
        (1.03, 0.07),
        (1.02, 0.24),
        (0.90, 0.46),
        (0.70, 0.69),
        (0.42, 0.88),
        (0.20, 0.97),
    ]
    # Hidden stout mushroom stem joining insect back solidly to overhanging cap
    with mat_slot(body, "matte"):
        body.limb([((0.0, 0.07, 0.42), 0.15, 0.14), ((0.0, 0.07, 0.72), 0.15, 0.14)], "dark", segs=8)
    mushroom_cap(
        body,
        (0.0, 0.07, 0.535),
        0.52,
        0.50,
        0.46,
        "dark",
        "spot",
        "gill",
        tilt_deg=(0.0, 0.0, 0.0),
        profile=bell,
        n=16,
        seed=21,
        n_spots=8,
        spot_rows=(3, 4, 5, 6),
    )

    # --- scythe claws tucked below the cap, tips curling forward to the ground ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V(0.26 * side, -0.10, 0.31)
        el = V(0.43 * side, -0.16, 0.32)
        wr = V(0.50 * side, -0.24, 0.27)
        body.sphere(sh, 0.070, 0.070, 0.066, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.062, 0.058), (0.056, 0.054), (0.062, 0.058)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        crab_claw(body, side, wr + V(0.0, -0.02, -0.03), V(-0.02 * side, -0.78, -0.62), 1.0, "main", "shell", jaw_len=0.40, palm_r=0.085, jaw_w=0.115, jaw_th=0.075, bow=0.075)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        for y_off, dy in ((-0.04, -0.10), (0.11, 0.0), (0.26, 0.13)):
            insect_leg(body, tag, side, (0.23, y_off, 0.24), (0.52, y_off + 0.02, 0.32), (0.68, y_off + dy, 0.012), 0.030, "leg", "leg")

    bones = [
        ("Root", None, (0.0, 0.05, 0.12), (0.0, 0.05, 0.31)),
        ("Body", "Root", (0.0, 0.05, 0.31), (0.0, -0.12, 0.32)),
        ("Head", "Body", (0.0, -0.12, 0.31), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.31, 0.30), (0.0, 0.46, 0.30)),
        ("Arm.L", "Body", (0.26, -0.10, 0.31), (0.46, -0.50, 0.04)),
        ("Arm.R", "Body", (-0.26, -0.10, 0.31), (-0.46, -0.50, 0.04)),
        ("Leg.L", "Root", (0.23, 0.11, 0.24), (0.68, 0.11, 0.02)),
        ("Leg.R", "Root", (-0.23, 0.11, 0.24), (-0.68, 0.11, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="crab", face_target=head_c)


# --------------------------------------------------------------------------------------
# #052 Meowth
# --------------------------------------------------------------------------------------
def _cat_whiskers(part, head_c, head_r, spread: float = 0.28, lift: float = 0.015):
    for side in (1, -1):
        for dz, tz, ty in ((0.022, 0.055, -0.11), (-0.018, -0.045, -0.12)):
            b = (head_c[0] + head_r[0] * 0.88, head_c[1] - head_r[1] * 0.36, head_c[2] - 0.015 + dz)
            tip = (head_c[0] + head_r[0] * 0.88 + spread, head_c[1] + ty, head_c[2] - 0.015 + tz + lift)
            whiskers(part, side, (b[0], b[1], b[2]), [tip], "horn", r=0.007)


def build_meowth(spec: dict):
    # Compact feline proportions with big wide round cream head, prominent dark-brown ears,
    # bold gold Koban forehead coin, crisp whisker bars, curled brown-tipped tail.
    head_c = (0.0, -0.02, 0.66)
    head_r = (0.242, 0.205, 0.195)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"coin_hi": "#f8e08a", "nail": "#f4ead2", "paw": "#8c6239"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.68, 0.64),
        sculpt_segs=14,
        sculpt_rings=8,
    )
    # --- ears: prominent broad dark-brown cat ears with warm tan inner faces ---
    body.tag = "head"
    for side in (1, -1):
        eb = V(0.145 * side, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.68)
        pyramid(body, eb, eb + V(0.085 * side, 0.015, 0.205), V(1, 0, 0), V(0, 1, 0), 0.105, 0.044, "dark", segs=7)
        eb2 = eb + V(-0.004 * side, -0.032, 0.012)
        pyramid(body, eb2, eb2 + V(0.068 * side, -0.004, 0.145), V(1, 0, 0), V(0, 1, 0), 0.070, 0.018, "inner", segs=7)
    # --- bold oval golden Koban coin on the forehead above Joe's face ---
    p, n = sphere_dir(head_c, head_r, 56.0, 0.0, 0.006)
    with mat_slot(body, "gloss"):
        u_ax = V(1, 0, 0)
        v_ax = u_ax.cross(n).normalized()
        pts = [p + u_ax * (0.052 * math.cos(a)) + v_ax * (0.074 * math.sin(a)) for a in (2 * math.pi * i / 12 for i in range(12))]
        body.plate(pts, n * 0.024, "coin", pal_back="coin")
        for dz_bar in (-0.028, 0.0, 0.028):
            bp = p + n * 0.024 + v_ax * dz_bar
            body.limb([(bp - u_ax * 0.030, 0.007, 0.007), (bp + u_ax * 0.030, 0.007, 0.007)], "coin_hi", segs=5, cap_start="coin_hi", cap_end="coin_hi")
    # --- crisp side whiskers + 2 tall forehead whiskers ---
    _cat_whiskers(body, head_c, head_r, spread=0.30, lift=0.018)
    for side in (1, -1):
        wb = V(0.072 * side, head_c[1] - 0.04, head_c[2] + head_r[2] * 0.85)
        wt = V(0.125 * side, head_c[1] - 0.06, head_c[2] + head_r[2] + 0.17)
        body.limb([(wb, 0.009, 0.009), (wt, 0.004, 0.004)], "horn", segs=5, cap_start="horn", cap_end="horn")

    # --- compact feline torso (less tall cylindrical body) ---
    body.tag = "body"
    segs = 12
    rows = [
        (0.21, 0.02, 0.105, 0.095),
        (0.29, 0.015, 0.142, 0.120),
        (0.38, 0.005, 0.146, 0.122),
        (0.46, -0.005, 0.118, 0.102),
        (0.52, -0.01, 0.088, 0.082),
    ]

    def torso_pal(k, i):
        return "hi" if (i in (0, 1, segs - 1) and k in (1, 2)) else "main"

    vloft(body, rows, segs, torso_pal, cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.015, 0.49), 0.088, 0.082, head_c, (1, 1, 1), "main", head_r=head_r)
    for side in (1, -1):
        body.sphere(V(0.090 * side, 0.035, 0.24), 0.078, 0.080, 0.070, "main", segs=8, rings=5)

    # --- compact legs with brown socks and brown arched paws ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hx, hz = 0.090, 0.24
        hp = V(hx * side, 0.01, hz)
        body.sphere(hp, 0.054, 0.056, 0.052, "main", segs=8, rings=5)
        kn = V(hx * 1.08 * side, -0.03, 0.135)
        an = V(hx * 1.12 * side, -0.02, 0.025)
        body.limb([(hp, 0.048, 0.052), (kn, 0.038, 0.040), (an, 0.034, 0.036)], "main", segs=7, cap_start="main", cap_end="paw")
        body.limb([(V(hx * 1.11 * side, -0.005, 0.115), 0.037, 0.039), (an, 0.036, 0.038)], "paw", segs=7, cap_start="paw", cap_end="paw")
        arched_paw(body, hx * 1.12 * side, -0.048, 0.0, 0.102, 0.145, 0.050, "paw", pal_claw="nail", claw_count=3, claw_len=0.034, claw_r=0.010)

    # --- arms: one playfully raised, one swinging forward ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V(0.135 * side, 0.0, 0.455)
        body.sphere(sh, 0.048, 0.048, 0.046, "main", segs=8, rings=5)
        if side == 1:
            el = V(0.255 * side, -0.05, 0.495)
            hd = V(0.300 * side, -0.10, 0.655)
            ft = V(0.0, 0.0, 1.0)
        else:
            el = V(0.240 * side, -0.07, 0.385)
            hd = V(0.275 * side, -0.18, 0.310)
            ft = V(0.0, -0.6, -0.8)
        catmull_tube(body, [sh, el, hd], [(0.038, 0.038), (0.033, 0.033), (0.033, 0.033)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sphere(hd, 0.048, 0.048, 0.044, "main", segs=8, rings=5)
        for dx in (-0.024, 0.0, 0.024):
            fb = hd + V(dx, -0.02, 0.0) + (ft.normalized() * 0.032)
            body.sphere(fb, 0.017, 0.017, 0.017, "main", segs=5, rings=3)

    # --- curled brown-tipped tail ---
    body.tag = "tail"
    curl_c = V(0.06, 0.28, 0.64)
    spiral = []
    for a_deg, r in ((0, 0.145), (55, 0.130), (110, 0.112), (170, 0.094), (235, 0.075), (300, 0.058), (360, 0.044), (420, 0.032)):
        a = math.radians(a_deg)
        spiral.append(curl_c + V(0.04, r * math.cos(a + math.pi), r * math.sin(a + math.pi) * -1.0))
    tail_pts = [V(0.0, 0.08, 0.24), V(0.02, 0.23, 0.22), V(0.05, 0.40, 0.28), V(0.07, 0.46, 0.44), V(0.08, 0.42, 0.56)] + spiral
    radii = [(0.044, 0.044), (0.039, 0.039), (0.035, 0.035), (0.032, 0.032), (0.030, 0.030)] + [(0.030 - 0.0012 * j, 0.030 - 0.0012 * j) for j in range(len(spiral))]
    n_ctrl = len(tail_pts)
    catmull_tube(
        body,
        tail_pts,
        radii,
        segs=7,
        samples=2,
        pal_fn=lambda k, _i: "paw" if k >= int(0.58 * (n_ctrl - 1) * 2) else "main",
        cap_start="main",
        cap_end="paw",
    )

    bones = [
        ("Root", None, (0.0, 0.02, 0.13), (0.0, 0.02, 0.26)),
        ("Body", "Root", (0.0, 0.02, 0.26), (0.0, -0.015, 0.49)),
        ("Head", "Body", (0.0, -0.015, 0.49), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.08, 0.24), (0.06, 0.42, 0.54)),
        ("Arm.L", "Body", (0.135, 0.0, 0.455), (0.300, -0.10, 0.655)),
        ("Arm.R", "Body", (-0.135, 0.0, 0.455), (-0.275, -0.18, 0.310)),
        ("Leg.L", "Root", (0.090, 0.01, 0.24), (0.101, 0.0, 0.03)),
        ("Leg.R", "Root", (-0.090, 0.01, 0.24), (-0.101, 0.0, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #053 Persian
# --------------------------------------------------------------------------------------
def build_persian(spec: dict):
    # Sleek muscular cream cougar silhouette, rounded dark-rimmed ears, bold red forehead gem
    head_c = (0.0, -0.49, 0.68)
    head_r = (0.156, 0.140, 0.135)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"nail": "#f3ead6", "tan": "#d8c096"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.66),
        sculpt_segs=14,
        sculpt_rings=8,
    )
    body.tag = "head"
    # Rounded dark-rimmed cat ears firmly rooted in the head with tan inner faces
    for side in (1, -1):
        ep = V(0.115 * side, head_c[1] + 0.018, head_c[2] + head_r[2] * 0.92)
        body.sphere(ep, 0.072, 0.028, 0.078, "inner", segs=10, rings=5)
        body.sphere(ep + V(-0.004 * side, -0.014, -0.008), 0.052, 0.024, 0.056, "tan", segs=9, rings=4)
    # Bold glossy red oval forehead gem
    p, n = sphere_dir(head_c, head_r, 60.0, 0.0, 0.005)
    with mat_slot(body, "gloss"):
        body.sphere(p + n * 0.008, 0.026, 0.018, 0.032, "gem", segs=8, rings=5)
    _cat_whiskers(body, head_c, head_r, spread=0.26, lift=0.0)

    # --- sleek muscular cougar torso, smooth shoulders tapering to a tucked waist ---
    body.tag = "body"
    tz = 0.45
    rows = [
        (-0.39, tz + 0.04, 0.112, 0.115),
        (-0.27, tz + 0.02, 0.172, 0.168),
        (-0.13, tz, 0.168, 0.165),
        (0.04, tz, 0.142, 0.142),
        (0.20, tz + 0.01, 0.145, 0.140),
        (0.34, tz + 0.015, 0.165, 0.158),
        (0.44, tz + 0.01, 0.108, 0.112),
    ]
    segs = 12

    def torso_pal(k, i):
        return "tan" if i in (0, 1, segs - 1) else "main"

    yloft(body, rows, segs, torso_pal, cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.35, tz + 0.07), 0.122, 0.115, head_c, (1, 1, 1), "main", head_r=head_r)
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere(V(0.118 * side, -0.24, tz + 0.01), 0.072, 0.108, 0.095, "main", segs=8, rings=5)  # sleek shoulder
            body.sphere(V(0.124 * side, 0.30, tz + 0.01), 0.082, 0.115, 0.105, "main", segs=8, rings=5)  # muscular haunch

    # --- long graceful legs, wider athletic stance ---
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, 0.122, -0.33),
        ("arm_r", True, -1, 0.122, -0.22),
        ("leg_l", False, 1, 0.122, 0.24),
        ("leg_r", False, -1, 0.122, 0.34),
    ):
        quad_leg(body, is_f, side, tag, lx, ly, tz - 0.02, 0.056, 0.031, "main", "main", pal_claw="nail", claw_count=3)

    # --- long sweeping tail ending in a graceful spiral curl slightly off-center ---
    body.tag = "tail"
    base_pts = [V(0.0, 0.40, tz + 0.02), V(0.03, 0.58, tz - 0.04), V(0.07, 0.76, tz + 0.02), V(0.10, 0.90, tz + 0.15), V(0.11, 0.93, tz + 0.31)]
    cc = V(0.11, 0.79, tz + 0.36)
    spiral = []
    for a_deg, r in ((0, 0.140), (60, 0.126), (120, 0.110), (180, 0.092), (240, 0.075), (300, 0.060), (360, 0.048)):
        a = math.radians(a_deg)
        spiral.append(cc + V(0.0, r * math.cos(a), r * math.sin(a)))
    tail_pts = base_pts + spiral[1:]
    radii = [(0.052, 0.050), (0.046, 0.044), (0.040, 0.038), (0.036, 0.034), (0.034, 0.032)] + [(0.032 - 0.0020 * j, 0.030 - 0.0020 * j) for j in range(len(spiral) - 1)]
    catmull_tube(body, tail_pts, radii, segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="tan")

    bones = [
        ("Root", None, (0.0, 0.02, 0.20), (0.0, 0.02, tz)),
        ("Body", "Root", (0.0, 0.02, tz), (0.0, -0.36, tz + 0.07)),
        ("Head", "Body", (0.0, -0.36, tz + 0.07), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.40, tz + 0.02), (0.11, 0.92, tz + 0.30)),
        ("Arm.L", "Root", (0.105, -0.28, tz - 0.02), (0.105, -0.32, 0.03)),
        ("Arm.R", "Root", (-0.105, -0.28, tz - 0.02), (-0.105, -0.26, 0.03)),
        ("Leg.L", "Root", (0.108, 0.29, tz - 0.02), (0.108, 0.26, 0.03)),
        ("Leg.R", "Root", (-0.108, 0.29, tz - 0.02), (-0.108, 0.31, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# #054 Psyduck
# --------------------------------------------------------------------------------------
def webbed_foot(part: core.Part, cx: float, side: int, pal_top: str, scale: float = 1.0, toe_y: float = -0.20):
    s = scale
    pts = [
        V(cx - 0.050 * s, 0.050, 0.0),
        V(cx - 0.092 * s, -0.080, 0.0),
        V(cx - 0.125 * s, toe_y * 0.95, 0.0),
        V(cx - 0.066 * s, toe_y * 0.70, 0.0),
        V(cx, toe_y * 1.04, 0.0),
        V(cx + 0.066 * s, toe_y * 0.70, 0.0),
        V(cx + 0.125 * s, toe_y * 0.95, 0.0),
        V(cx + 0.092 * s, -0.080, 0.0),
        V(cx + 0.050 * s, 0.050, 0.0),
    ]
    pts = pts[:-1]
    part.bevel_plate(pts, V(0.0, 0.0, 0.030), pal_top, pal_top, pal_top, bevel=0.22)


def build_psyduck(spec: dict):
    # Broader pear-shaped yellow duck body + wider flat cream bill + non-clipping head-clutching hands
    head_c = (0.0, -0.05, 0.835)
    head_r = (0.178, 0.162, 0.162)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"nostril": "#6b4a2a"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.70),
        sculpt_segs=14,
        sculpt_rings=8,
    )
    # --- three black head hairs fanning from the crown ---
    body.tag = "head"
    crown = V(0.0, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.93)
    for dx, tx, ty, h in ((-0.062, -0.115, 0.03, 0.150), (0.0, 0.012, 0.075, 0.185), (0.062, 0.125, 0.04, 0.150)):
        b = crown + V(dx * 0.35, 0.0, 0.0)
        t = crown + V(tx, ty, h)
        m = (b + t) * 0.5 + V(tx * 0.30, -0.02, 0.0)
        curved_blade(body, b, m, t, 0.030, 0.036, 0.018, "inner", "inner", up_hint=V(0, 1, 0))
    # --- wider flat cream duck bill below the chin (clear of the face) ---
    bill_z = head_c[2] - head_r[2] * 0.72 - 0.038
    duck_bill(body, (0.0, head_c[1] - 0.055, bill_z), 0.330, 0.115, 0.175, 0.024, 0.036, 0.028, "bill", pal_under="bill", n=10, taper_start=0.68, tip_w=0.0)
    for side in (1, -1):
        body.sphere(V(0.044 * side, head_c[1] - 0.135, bill_z + 0.034), 0.011, 0.016, 0.008, "nostril", segs=5, rings=3)

    # --- broader pear-shaped duck body ---
    body.tag = "body"
    segs = 12
    rows = [
        (0.10, 0.01, 0.195, 0.195),
        (0.20, 0.02, 0.285, 0.275),
        (0.34, 0.03, 0.320, 0.305),
        (0.48, 0.01, 0.275, 0.265),
        (0.60, -0.02, 0.190, 0.180),
        (0.70, -0.04, 0.125, 0.120),
    ]

    def belly_pal(k, i):
        return "hi" if (i in (0, 1, segs - 1) and k in (1, 2, 3)) else "main"

    vloft(body, rows, segs, belly_pal, cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.025, 0.65), 0.130, 0.120, head_c, (1, 1, 1), "main", head_r=head_r)

    # --- arms clutching near temples without clipping into head/face ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V(0.265 * side, -0.01, 0.560)
        el = V(0.375 * side, -0.04, 0.695)
        hd = V(0.250 * side, -0.055, 0.855)
        body.sphere(sh, 0.082, 0.080, 0.078, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, hd], [(0.072, 0.068), (0.060, 0.056), (0.050, 0.048)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sphere(hd, 0.056, 0.054, 0.054, "main", segs=8, rings=5)
        # 3 short fingers angled cleanly beside the temple (not intersecting head_r)
        for dz, dy in ((0.040, 0.0), (0.0, -0.036), (-0.040, 0.0)):
            fb = hd + V(-0.022 * side, dy - 0.005, dz)
            body.sphere(fb, 0.022, 0.022, 0.022, "main", segs=5, rings=3)

    # --- short stub legs and webbed orange feet ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hp = V(0.130 * side, 0.01, 0.17)
        ak = V(0.140 * side, -0.025, 0.015)
        body.sphere(hp, 0.088, 0.088, 0.070, "main", segs=8, rings=5)
        body.limb([(hp, 0.070, 0.072), (ak, 0.044, 0.046)], "dark", segs=8, cap_start="dark", cap_end="dark")
        webbed_foot(body, 0.140 * side, side, "dark", scale=1.0, toe_y=-0.200)

    # --- small tail tuft ---
    body.tag = "tail"
    for dx, dz, ln in ((-0.05, 0.0, 0.10), (0.0, 0.035, 0.14), (0.05, 0.0, 0.10)):
        body.cone(V(dx * 0.4, 0.250, 0.30 + dz), V(dx, 0.250 + ln, 0.34 + dz + 0.05), 0.040, "main", segs=5)

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, 0.34)),
        ("Body", "Root", (0.0, 0.02, 0.34), (0.0, -0.025, 0.64)),
        ("Head", "Body", (0.0, -0.025, 0.64), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.24, 0.30), (0.0, 0.40, 0.40)),
        ("Arm.L", "Body", (0.25, -0.01, 0.56), (0.255, -0.075, 0.86)),
        ("Arm.R", "Body", (-0.25, -0.01, 0.56), (-0.255, -0.075, 0.86)),
        ("Leg.L", "Root", (0.13, 0.01, 0.17), (0.14, -0.1, 0.02)),
        ("Leg.R", "Root", (-0.13, 0.01, 0.17), (-0.14, -0.1, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #055 Golduck
# --------------------------------------------------------------------------------------
def build_golduck(spec: dict):
    # Sleek athletic deep-blue kappa silhouette, broader webbed hands/feet, 4 swept-back crest spikes, red gem
    head_c = (0.0, -0.17, 0.99)
    head_r = (0.158, 0.145, 0.145)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"nail": "#f4ead0", "belly": "#a9d2f6"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.68),
        sculpt_segs=14,
        sculpt_rings=8,
    )
    body.tag = "head"
    # Four broader swept-back head crest spikes + red forehead gem
    for side in (1, -1):
        for bx, by, bz, tx, ty, tz, rb in (
            (0.058, 0.015, 0.115, 0.120, 0.215, 0.340, 0.058),
            (0.118, 0.030, 0.065, 0.260, 0.185, 0.225, 0.050),
        ):
            b = V(bx * side, head_c[1] + by, head_c[2] + bz)
            t = V(tx * side, head_c[1] + ty, head_c[2] + tz)
            pyramid(body, b, t, V(1, 0, 0), V(0, 1, 0), rb, rb * 0.72, "main", segs=6)
    p, n = sphere_dir(head_c, head_r, 62.0, 0.0, 0.005)
    with mat_slot(body, "gloss"):
        body.sphere(p + n * 0.008, 0.025, 0.018, 0.032, "gem", segs=8, rings=5)
    # Sleek pointed duck bill attached cleanly below Joe's chin (vm <= 0.80 clear, zero floating gap)
    bill_z = head_c[2] - head_r[2] * 0.72
    duck_bill(body, (0.0, head_c[1] - 0.025, bill_z), 0.295, 0.082, 0.096, 0.024, 0.030, 0.038, "bill", pal_under="bill", n=10, taper_start=0.45, tip_w=0.018)
    for side in (1, -1):
        body.sphere(V(0.034 * side, head_c[1] - 0.130, bill_z + 0.018), 0.009, 0.014, 0.007, "dark", segs=5, rings=3)

    # --- athletic V-tapered deep-blue kappa torso ---
    body.tag = "body"
    segs = 12
    rows = [
        (0.38, 0.06, 0.140, 0.118),
        (0.49, 0.045, 0.165, 0.134),
        (0.62, 0.015, 0.175, 0.140),
        (0.74, -0.025, 0.195, 0.144),
        (0.83, -0.060, 0.132, 0.102),
        (0.88, -0.085, 0.100, 0.085),
    ]

    def torso_pal(k, i):
        return "hi" if (i in (0, 1, segs - 1) and k in (1, 2, 3)) else "main"

    vloft(body, rows, segs, torso_pal, cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.085, 0.84), 0.100, 0.092, head_c, (1, 1, 1), "main", head_r=head_r)
    for z0, cy, dz in ((0.80, 0.095, 0.08), (0.68, 0.125, 0.09), (0.56, 0.145, 0.085)):
        body.cone(V(0.0, cy, z0), V(0.0, cy + 0.080, z0 + dz), (0.034, 0.022), "dark", segs=5)
    for side in (1, -1):
        body.sphere(V(0.185 * side, -0.03, 0.75), 0.068, 0.068, 0.065, "main", segs=8, rings=5)

    # --- muscular legs with broader webbed clawed feet ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hp = V(0.130 * side, 0.045, 0.45)
        kn = V(0.155 * side, -0.075, 0.26)
        an = V(0.145 * side, 0.020, 0.060)
        body.sphere(hp, 0.098, 0.098, 0.088, "main", segs=8, rings=5)
        body.limb([(hp, 0.086, 0.090), (kn, 0.060, 0.062), (an, 0.044, 0.048)], "main", segs=8, cap_start="main", cap_end="main")
        body.sphere(an, 0.050, 0.054, 0.042, "main", segs=7, rings=4)
        body.sphere(V(0.145 * side, -0.030, 0.030), 0.066, 0.086, 0.032, "main", segs=8, rings=4)
        webbed_digits(body, V(0.145 * side, -0.078, 0.026), V(0, -1, 0), V(side, 0, 0), 3, 0.52, 0.215, 0.024, 0.014, "main", "hi", "nail", claw_len=0.055, web_t=0.45, web_th=0.014)

    # --- athletic arms swept forward with broader webbed clawed hands ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V(0.215 * side, -0.03, 0.755)
        el = V(0.320 * side, -0.115, 0.630)
        wr = V(0.285 * side, -0.255, 0.550)
        catmull_tube(body, [sh, el, wr], [(0.058, 0.056), (0.046, 0.044), (0.038, 0.036)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sphere(el, 0.052, 0.052, 0.052, "main", segs=6, rings=4)
        body.sphere(wr + V(0.0, -0.02, -0.01), 0.048, 0.054, 0.042, "main", segs=7, rings=4)
        webbed_digits(body, wr + V(0.0, -0.04, -0.02), V(0.0, -0.85, -0.45), V(side, 0, 0), 3, 0.56, 0.180, 0.020, 0.012, "main", "hi", "nail", claw_len=0.055, web_t=0.45, web_th=0.012)

    # --- sweeping swimmer tail with dorsal fin ridge ---
    body.tag = "tail"
    tail_pts = [V(0.0, 0.10, 0.44), V(0.0, 0.26, 0.38), V(0.0, 0.46, 0.34), V(0.0, 0.66, 0.38), V(0.0, 0.82, 0.52)]
    catmull_tube(
        body,
        tail_pts,
        [(0.078, 0.082), (0.064, 0.068), (0.046, 0.050), (0.030, 0.034), (0.010, 0.012)],
        segs=8,
        samples=2,
        pal_fn="main",
        cap_start="main",
        cap_end="dark",
    )
    for (by, bz), (ty, tz), w in (((0.24, 0.43), (0.34, 0.60), 0.09), ((0.44, 0.39), (0.54, 0.58), 0.10), ((0.62, 0.43), (0.76, 0.62), 0.09)):
        curved_blade(body, V(0.0, by, bz), V(0.0, (by + ty) * 0.5 + 0.03, (bz + tz) * 0.5), V(0.0, ty, tz), w, w * 1.1, 0.020, "dark", "hi", up_hint=V(1, 0, 0))

    bones = [
        ("Root", None, (0.0, 0.03, 0.22), (0.0, 0.03, 0.44)),
        ("Body", "Root", (0.0, 0.03, 0.44), (0.0, -0.085, 0.84)),
        ("Head", "Body", (0.0, -0.085, 0.84), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.10, 0.44), (0.0, 0.82, 0.52)),
        ("Arm.L", "Body", (0.18, -0.03, 0.765), (0.25, -0.35, 0.50)),
        ("Arm.R", "Body", (-0.18, -0.03, 0.765), (-0.25, -0.35, 0.50)),
        ("Leg.L", "Root", (0.105, 0.045, 0.45), (0.125, -0.10, 0.03)),
        ("Leg.R", "Root", (-0.105, 0.045, 0.45), (-0.125, -0.10, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_venomoth(spec: dict):
    # Hovering moth well above ground (min_z >= 0.20 so min_y >= 0.0 with zero ground clipping),
    # 3-pronged swept-back head crest, segmented abdomen, sweeping veined moth wings.
    head_c = (0.0, -0.14, 0.76)
    head_r = (0.145, 0.135, 0.135)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"crest": "#8e7eb8", "vein": "#5c487a"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="crest",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.68),
        sculpt_segs=12,
        sculpt_rings=8,
    )
    body.tag = "head"
    # 3-pronged swept-back lavender crest (tall center + 2 side spikes) + cute pale lower fangs
    with mat_slot(body, "matte"):
        for bx, tx, ty, tz, rb in (
            (0.0, 0.0, 0.06, 0.34, 0.042),
            (0.055, 0.145, 0.04, 0.22, 0.032),
            (-0.055, -0.145, 0.04, 0.22, 0.032),
        ):
            b = V(bx, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.80)
            t = V(tx, head_c[1] + 0.02 + ty, head_c[2] + head_r[2] * 0.80 + tz)
            pyramid(body, b, t, V(1, 0, 0), V(0, 1, 0), rb, rb * 0.70, "crest", segs=6)
        for side in (1, -1):
            fb = V(0.042 * side, head_c[1] - 0.10, head_c[2] - 0.105)
            body.cone(fb, fb + V(0.008 * side, -0.02, -0.045), 0.014, "horn", segs=5)

    # Segmented plump moth thorax + abdomen (all z >= 0.34)
    body.tag = "body"
    segs = 12
    rows = [
        (0.34, 0.12, 0.065, 0.060),
        (0.42, 0.08, 0.130, 0.120),
        (0.51, 0.03, 0.155, 0.140),
        (0.60, -0.02, 0.145, 0.130),
        (0.68, -0.06, 0.105, 0.095),
    ]
    with mat_slot(body, "matte"):
        vloft(body, rows, segs, lambda k, _i: "vein" if k in (1, 3) else "main", cap_start="main", cap_end="crest")
    neck_bridge(body, (0.0, -0.06, 0.67), 0.095, 0.090, head_c, (1, 1, 1), "crest", head_r=head_r)

    # Sweeping large forewings + lobed hindwings (kept high above z >= 0.32, zero ground clipping)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            # Forewing plate
            fw_pts = [
                V(0.11 * side, 0.03, 0.64),
                V(0.42 * side, 0.14, 0.88),
                V(0.82 * side, 0.24, 1.08),
                V(0.86 * side, 0.24, 0.86),
                V(0.62 * side, 0.18, 0.64),
                V(0.13 * side, 0.05, 0.54),
            ]
            body.bevel_plate(fw_pts, V(0.0, 0.022, 0.0), "wing", "wing", "vein", bevel=0.12)
            # Crisp dark wing veins on forewing
            for vt, vr in (
                (V(0.80 * side, 0.23, 1.04), 0.012),
                (V(0.76 * side, 0.22, 0.86), 0.009),
                (V(0.60 * side, 0.17, 0.68), 0.009),
            ):
                body.limb([(V(0.12 * side, 0.03, 0.60), 0.014, 0.014), (vt, vr * 0.5, vr * 0.5)], "vein", segs=5, cap_start="vein", cap_end="vein")

            # Hindwing plate with signature bottom lobe (all z >= 0.32)
            hw_pts = [
                V(0.11 * side, 0.05, 0.53),
                V(0.48 * side, 0.16, 0.58),
                V(0.56 * side, 0.18, 0.44),
                V(0.42 * side, 0.14, 0.34),
                V(0.32 * side, 0.11, 0.38),
                V(0.11 * side, 0.05, 0.43),
            ]
            body.bevel_plate(hw_pts, V(0.0, 0.018, 0.0), "wing", "wing", "vein", bevel=0.12)
            body.sphere((0.40 * side, 0.14, 0.35), 0.036, 0.022, 0.038, "wing", segs=7, rings=4)

    bones = [
        ("Root", None, (0.0, 0.0, 0.32), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.06, 0.68)),
        ("Head", "Body", (0.0, -0.06, 0.68), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.06, 0.44), (0.0, 0.14, 0.34)),
        ("Arm.L", "Body", (0.12, 0.04, 0.60), (0.68, 0.20, 0.88)),
        ("Arm.R", "Body", (-0.12, 0.04, 0.60), (-0.68, 0.20, 0.88)),
        ("Leg.L", "Root", (0.06, 0.02, 0.40), (0.08, 0.02, 0.34)),
        ("Leg.R", "Root", (-0.06, 0.02, 0.40), (-0.08, 0.02, 0.34)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.18)


def build_venonat(spec: dict):
    # Soft fluffy purple fur-ball bug silhouette (shorter softer fur tufts, not sea-urchin spikes),
    # cute stubby brown feet & front hands, twin sweeping cream antennae.
    flush_c = (0.0, -0.01, 0.34)
    flush_r = (0.275, 0.250, 0.255)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"fur_lt": "#7b5eb0", "tan": "#b89c86"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.80, 0.76),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.01, 0.33), 0.290, 0.265, 0.265, "main", segs=16, rings=10)
        # Soft shorter broader fur tufts around perimeter & crown (avoiding face front)
        tufts = (
            (0.0, 0.02, 0.59, 0.085, 0.075),
            (0.14, 0.04, 0.54, 0.075, 0.070),
            (-0.14, 0.04, 0.54, 0.075, 0.070),
            (0.25, 0.02, 0.45, 0.075, 0.065),
            (-0.25, 0.02, 0.45, 0.075, 0.065),
            (0.28, 0.02, 0.33, 0.078, 0.065),
            (-0.28, 0.02, 0.33, 0.078, 0.065),
            (0.24, 0.02, 0.21, 0.072, 0.060),
            (-0.24, 0.02, 0.21, 0.072, 0.060),
            (0.12, 0.22, 0.42, 0.080, 0.070),
            (-0.12, 0.22, 0.42, 0.080, 0.070),
            (0.0, 0.25, 0.30, 0.082, 0.068),
        )
        for tx, ty, tz, r_base, h_tuft in tufts:
            c = V(0.0, 0.01, 0.33)
            p = V(tx, ty, tz)
            d = (p - c).normalized()
            body.cone(p - d * 0.03, p + d * h_tuft, r_base, "fur_lt", segs=6)

    # Twin sweeping cream antennae with rounded paddle tips
    body.tag = "body"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            a_pts = [
                V(0.065 * side, -0.02, 0.56),
                V(0.115 * side, 0.04, 0.69),
                V(0.175 * side, 0.13, 0.80),
            ]
            catmull_tube(body, a_pts, [(0.016, 0.016), (0.014, 0.014), (0.012, 0.012)], segs=6, samples=2, pal_fn="hi", cap_start="hi", cap_end="hi")
            body.sphere(a_pts[-1], 0.036, 0.046, 0.024, "hi", segs=8, rings=5)

    # Cute stubby tan-brown front hands tucked on chest
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        hc = V(0.175 * side, -0.225, 0.220)
        with mat_slot(body, "matte"):
            body.sphere(hc, 0.044, 0.046, 0.042, "tan", segs=8, rings=5)
            for dx, dz in ((-0.022, 0.022), (0.0, 0.028), (0.022, 0.018)):
                body.sphere(hc + V(dx * side, -0.025, dz - 0.01), 0.016, 0.018, 0.016, "tan", segs=5, rings=3)

    # Cute stubby tan-brown oval feet planted at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            body.sphere(V(0.135 * side, -0.035, 0.048), 0.072, 0.115, 0.048, "tan", segs=10, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.26)),
        ("Body", "Root", (0.0, 0.0, 0.26), (0.0, -0.01, 0.54)),
        ("Head", "Body", (0.0, -0.01, 0.54), (0.0, 0.08, 0.80)),
        ("Tail", "Body", (0.0, 0.24, 0.22), (0.0, 0.30, 0.20)),
        ("Arm.L", "Body", (0.14, -0.18, 0.22), (0.18, -0.24, 0.22)),
        ("Arm.R", "Body", (-0.14, -0.18, 0.22), (-0.18, -0.24, 0.22)),
        ("Leg.L", "Root", (0.135, -0.02, 0.10), (0.135, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.135, -0.02, 0.10), (-0.135, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


CUSTOM_BUILDERS = {
    "parasjoe": build_paras,
    "parasectjoe": build_parasect,
    "venonatjoe": build_venonat,
    "venomothjoe": build_venomoth,
    "meowthjoe": build_meowth,
    "persianjoe": build_persian,
    "psyduckjoe": build_psyduck,
    "golduckjoe": build_golduck,
}
