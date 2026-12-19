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
from blender.gen1_early_custom_b2a import leaf_tube  # noqa: E402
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
# #046 Paras & #047 Parasect — smooth tochukaso cap & spot helpers
# --------------------------------------------------------------------------------------
def _oriented_spot(part: core.Part, center: Vector, normal: Vector, r_tan: float, r_norm: float, pal: str, segs: int = 10, rings: int = 4):
    """Closed smooth round spot dome oriented along `normal`, embedded slightly to avoid gaps."""
    n = normal.normalized()
    u, v = core.ortho_frame(n, V(0.0, 0.0, 1.0))
    # Embed center slightly below surface so the circular intersection is crisp with zero floating
    c = center - n * (r_norm * 0.25)
    ring_list = []
    for j in range(1, rings):
        phi = -math.pi * 0.5 + math.pi * j / rings
        rc = r_tan * math.cos(phi)
        zc = r_norm * math.sin(phi)
        ring_list.append([c + n * zc + u * (rc * math.cos(2.0 * math.pi * i / segs)) + v * (rc * math.sin(2.0 * math.pi * i / segs)) for i in range(segs)])
    vr = part.loft(ring_list, pal, cap_start=None, cap_end=None)
    part.fan(vr[0][::-1], c - n * r_norm, pal)
    part.fan(vr[-1], c + n * r_norm, pal)


def _smooth_tochukaso_cap(
    part: core.Part,
    center,
    rx: float,
    ry: float,
    h: float,
    pal_cap: str,
    pal_spot: str,
    pal_gill: str,
    tilt_deg=(0.0, 0.0, 0.0),
    n: int = 24,
    spots_spec=None,
    dome_exp_r: float = 0.78,
    dome_exp_z: float = 0.90,
):
    """Smooth, plump, organic domed mushroom cap with gilled underside and round embedded spots."""
    c = Vector(center)
    M = Euler(tuple(math.radians(a) for a in tilt_deg), "XYZ").to_matrix()

    def P(x, y, z):
        return c + M @ Vector((x, y, z))

    # Underside gill rings + plump rounded rim + smooth dome up to apex
    prof = [
        (0.32, 0.08),
        (0.66, 0.02),
        (0.90, -0.04),
        (0.985, 0.01),
    ]
    n_dome = 8
    for k in range(n_dome):
        th = (math.pi * 0.46) * (k + 0.35) / n_dome
        rs = max(0.12, math.cos(th) ** dome_exp_r)
        zf = 0.04 + 0.96 * (math.sin(th) ** dome_exp_z)
        prof.append((rs, zf))

    rings = []
    for rs, zf in prof:
        rings.append([P(rx * rs * math.cos(-math.pi / 2 + 2.0 * math.pi * i / n), ry * rs * math.sin(-math.pi / 2 + 2.0 * math.pi * i / n), h * zf) for i in range(n)])

    def cap_pal(k, _i):
        return pal_gill if k < 2 else pal_cap

    vr = part.loft(rings, cap_pal, cap_start=None, cap_end=None)
    part.fan(vr[0][::-1], P(0.0, 0.0, h * 0.06), pal_gill)
    part.fan(vr[-1], P(0.0, 0.0, h * 1.01), pal_cap)

    if spots_spec:
        for lat_deg, lon_deg, sr in spots_spec:
            th = math.radians(lat_deg)
            ph = math.radians(lon_deg)
            rs = math.cos(th) ** dome_exp_r
            zf = 0.04 + 0.96 * (math.sin(th) ** dome_exp_z)
            lx = rx * rs * math.sin(ph)
            ly = -ry * rs * math.cos(ph)
            lz = h * zf
            pos = P(lx, ly, lz)
            nrm = (M @ Vector((lx / max(rx * rx, 1e-4), ly / max(ry * ry, 1e-4), max(0.05, lz - h * 0.04) / max(h * h, 1e-4)))).normalized()
            _oriented_spot(part, pos, nrm, sr, sr * 0.36, pal_spot, segs=10, rings=4)


# --------------------------------------------------------------------------------------
# #046 Paras
# --------------------------------------------------------------------------------------
def build_paras(spec: dict):
    head_c = (0.0, -0.290, 0.310)
    head_r = (0.185, 0.165, 0.160)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"leg": "#a84c20", "shell": "#cf6224", "spot": "#ffe34d", "stem": "#f4e3b2", "cap": "#e04028"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=14,
        sculpt_rings=9,
    )
    body.tag = "head"
    # five tiny brown carapace studs on the crown (deeply rooted, clear of Joe's face)
    for ang, dy in ((-40, 0.0), (-14, 0.03), (14, 0.03), (40, 0.0), (0, 0.075)):
        p = V(head_c[0] + math.sin(math.radians(ang)) * head_r[0] * 0.52, head_c[1] + head_r[1] * (0.12 + dy * 1.8), head_c[2] + head_r[2] * 0.88)
        body.sphere(p, 0.022, 0.022, 0.016, "leg", segs=6, rings=3)

    # --- larger, chunkier, crisp segmented warm-orange cicada-crab body ---
    body.tag = "body"
    segs = 16
    rows = [
        (-0.16, 0.290, 0.165, 0.148),
        (-0.04, 0.302, 0.265, 0.218),
        (0.05, 0.312, 0.295, 0.236),
        (0.14, 0.312, 0.280, 0.226),
        (0.22, 0.306, 0.295, 0.238),
        (0.30, 0.294, 0.264, 0.214),
        (0.37, 0.278, 0.218, 0.180),
        (0.44, 0.258, 0.122, 0.110),
    ]

    def body_pal(k, i):
        if i in core.ring_front_set(segs, 1) and k >= 1:
            return "horn"
        return "shell" if k % 2 == 1 else "main"

    yloft(body, rows, segs, body_pal, cap_start="horn", cap_end="shell")
    neck_bridge(body, (0.0, -0.10, 0.305), 0.135, 0.124, head_c, (1, 1, 1), "main", head_r=head_r)

    # --- two smooth plump spotted red-orange-and-yellow tochukaso mushrooms rooted on upper back ---
    body.tag = "body"
    paras_spots = [
        (26, -32, 0.048),
        (30, 48, 0.046),
        (34, 132, 0.048),
        (28, -125, 0.046),
        (60, 12, 0.042),
        (62, -148, 0.042),
    ]
    for side in (1, -1):
        base = V(0.135 * side, 0.11, 0.40)
        top = V(0.205 * side, 0.13, 0.53)
        body.limb([(base, 0.076, 0.076), ((base + top) * 0.5, 0.066, 0.066), (top, 0.060, 0.060)], "stem", segs=10, cap_start="stem", cap_end="stem")
        _smooth_tochukaso_cap(
            body,
            top + V(0.0, 0.0, -0.02),
            0.228,
            0.215,
            0.225,
            "cap",
            "spot",
            "stem",
            tilt_deg=(4.0, 18.0 * side, 0.0),
            n=22,
            spots_spec=[(lat, lon * side, sr) for lat, lon, sr in paras_spots],
        )

    # --- two sturdy jointed curved serrated front pincer-claws flanking the face ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = V(0.23 * side, -0.08, 0.295)
        body.sphere(sh, 0.078, 0.078, 0.074, "main", segs=8, rings=5)
        body.tag = tag
        el = V(0.36 * side, -0.20, 0.265)
        wr = V(0.40 * side, -0.35, 0.165)
        body.sphere(sh, 0.072, 0.072, 0.068, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.068, 0.065), (0.062, 0.060), (0.066, 0.064)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        claw_fwd = V(0.05 * side, -0.78, -0.40)
        crab_claw(body, side, wr + V(0.0, -0.02, -0.02), claw_fwd, 1.08, "main", "shell", jaw_len=0.32, palm_r=0.104, jaw_w=0.118, jaw_th=0.082, bow=0.078)
        # Serration teeth along inner edge of outer claw
        cf = claw_fwd.normalized()
        for frac in (0.38, 0.56, 0.72):
            tb = wr + V(0.0, -0.02, -0.02) + cf * (0.32 * 1.08 * frac) + V(0.03 * side, 0.0, 0.0)
            tp = tb - V(0.036 * side, 0.015, 0.0)
            body.cone(tb, tp, 0.016, "horn", segs=5)

    # --- 4 thicker cleanly jointed bug legs (2 per side) grounded solidly at z=0 ---
    with mat_slot(body, "matte"):
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            for y_off, dy, kx, kz, fx in ((0.03, -0.05, 0.46, 0.34, 0.57), (0.22, 0.10, 0.45, 0.32, 0.55)):
                hp = V(0.23 * side, y_off, 0.245)
                body.tag = "body"
                body.sphere(hp, 0.060, 0.060, 0.058, "main", segs=8, rings=4)
                body.tag = tag
                kn = V(kx * side, y_off + dy * 0.35, kz)
                ak = V((fx - 0.03) * side, y_off + dy * 0.85, 0.11)
                ft = V(fx * side, y_off + dy, 0.014)
                body.sphere(hp, 0.054, 0.054, 0.052, "main", segs=8, rings=4)
                catmull_tube(
                    body,
                    [hp, kn, ak, ft],
                    [(0.052, 0.048), (0.046, 0.044), (0.036, 0.034), (0.024, 0.022)],
                    segs=8,
                    samples=2,
                    pal_fn="shell",
                    cap_start="main",
                    cap_end="leg",
                )
                body.sphere(kn, 0.052, 0.052, 0.050, "shell", segs=8, rings=4)
                body.sphere(ak, 0.038, 0.038, 0.036, "shell", segs=7, rings=4)
                body.sphere(ft + V(0.0, 0.0, -0.002), 0.026, 0.028, 0.012, "leg", segs=7, rings=3)

    bones = [
        ("Root", None, (0.0, 0.05, 0.10), (0.0, 0.05, 0.30)),
        ("Body", "Root", (0.0, 0.05, 0.30), (0.0, -0.10, 0.31)),
        ("Head", "Body", (0.0, -0.10, 0.30), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.30, 0.30), (0.0, 0.43, 0.28)),
        ("Arm.L", "Body", (0.23, -0.08, 0.295), (0.40, -0.42, 0.12)),
        ("Arm.R", "Body", (-0.23, -0.08, 0.295), (-0.40, -0.42, 0.12)),
        ("Leg.L", "Body", (0.23, 0.12, 0.245), (0.56, 0.14, 0.02)),
        ("Leg.R", "Body", (-0.23, 0.12, 0.245), (-0.56, 0.14, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="crab", face_target=head_c)


# --------------------------------------------------------------------------------------
# #047 Parasect
# --------------------------------------------------------------------------------------
def build_parasect(spec: dict):
    head_c = (0.0, -0.295, 0.325)
    head_r = (0.145, 0.135, 0.130)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"leg": "#b85c28", "shell": "#d47236", "cap": "#c92b36", "spot": "#ffe348", "gill": "#f5e3b0", "ochre": "#e4af64"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.70),
        sculpt_segs=14,
        sculpt_rings=9,
    )
    # --- pale yellow-orange segmented crab-bug thorax tucked cleanly beneath the cap ---
    body.tag = "body"
    segs = 16
    rows = [
        (-0.20, 0.30, 0.14, 0.125),
        (-0.08, 0.31, 0.235, 0.202),
        (0.06, 0.315, 0.275, 0.222),
        (0.20, 0.31, 0.275, 0.222),
        (0.32, 0.29, 0.210, 0.178),
        (0.42, 0.27, 0.122, 0.110),
    ]

    def body_pal(k, i):
        if i in core.ring_front_set(segs, 1) and k >= 1:
            return "horn"
        return "ochre" if k % 2 == 0 else "main"

    yloft(body, rows, segs, body_pal, cap_start="horn", cap_end="ochre")
    neck_bridge(body, (0.0, -0.12, 0.31), 0.125, 0.115, head_c, (1, 1, 1), "main", head_r=head_r)

    # --- HUGE, SMOOTH, PLUMP, DOMED CRIMSON-RED TOCHUKASO MUSHROOM CAP ---
    body.tag = "body"
    with mat_slot(body, "matte"):
        body.limb([((0.0, 0.08, 0.36), 0.21, 0.20), ((0.0, 0.08, 0.68), 0.20, 0.19)], "cap", segs=12)
    parasect_spots = [
        (22, 0, 0.095),
        (24, 52, 0.092),
        (24, -52, 0.092),
        (26, 112, 0.096),
        (26, -112, 0.096),
        (24, 168, 0.090),
        (24, -168, 0.090),
        (52, 32, 0.084),
        (52, -32, 0.084),
        (54, 102, 0.086),
        (54, -102, 0.086),
        (56, 180, 0.082),
        (80, 0, 0.072),
    ]
    _smooth_tochukaso_cap(
        body,
        (0.0, 0.115, 0.455),
        0.575,
        0.560,
        0.610,
        "cap",
        "spot",
        "gill",
        tilt_deg=(12.0, 0.0, 0.0),
        n=28,
        spots_spec=parasect_spots,
        dome_exp_r=0.72,
        dome_exp_z=0.92,
    )

    # --- large menacing curved twin scythe-pincers on sturdy front arms ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.23 * side, -0.10, 0.31), 0.082, 0.082, 0.078, "main", segs=8, rings=5)
        body.tag = tag
        sh = V(0.22 * side, -0.10, 0.31)
        el = V(0.45 * side, -0.17, 0.34)
        wr = V(0.52 * side, -0.26, 0.29)
        body.sphere(sh, 0.076, 0.076, 0.072, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.070, 0.066), (0.064, 0.062), (0.070, 0.066)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        claw_fwd = V(-0.08 * side, -0.88, -0.36)
        crab_claw(body, side, wr + V(0.0, -0.02, -0.02), claw_fwd, 1.10, "main", "shell", jaw_len=0.40, palm_r=0.098, jaw_w=0.126, jaw_th=0.084, bow=0.090)
        # Inner scythe serration teeth
        cf = claw_fwd.normalized()
        for frac in (0.36, 0.56, 0.74):
            tb = wr + V(0.0, -0.02, -0.02) + cf * (0.40 * 1.10 * frac) + V(0.032 * side, 0.0, 0.0)
            tp = tb - V(0.042 * side, 0.018, 0.0)
            body.cone(tb, tp, 0.018, "horn", segs=5)

    # --- 6 thick cleanly jointed insect legs grounded solidly at Z=0 ---
    with mat_slot(body, "matte"):
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            for y_off, dy, kx, kz, fx in ((-0.02, -0.10, 0.49, 0.34, 0.63), (0.12, 0.01, 0.53, 0.33, 0.67), (0.26, 0.14, 0.48, 0.31, 0.61)):
                hp = V(0.23 * side, y_off, 0.245)
                body.tag = "body"
                body.sphere(hp, 0.062, 0.062, 0.058, "main", segs=8, rings=4)
                body.tag = tag
                kn = V(kx * side, y_off + dy * 0.35, kz)
                ak = V((fx - 0.03) * side, y_off + dy * 0.85, 0.11)
                ft = V(fx * side, y_off + dy, 0.014)
                body.sphere(hp, 0.058, 0.058, 0.055, "main", segs=8, rings=4)
                catmull_tube(
                    body,
                    [hp, kn, ak, ft],
                    [(0.054, 0.050), (0.048, 0.046), (0.038, 0.036), (0.024, 0.024)],
                    segs=8,
                    samples=2,
                    pal_fn="shell",
                    cap_start="main",
                    cap_end="leg",
                )
                body.sphere(kn, 0.054, 0.054, 0.052, "shell", segs=8, rings=4)
                body.sphere(ak, 0.040, 0.040, 0.038, "shell", segs=7, rings=4)
                body.sphere(ft + V(0.0, 0.0, -0.002), 0.026, 0.028, 0.012, "leg", segs=7, rings=3)

    bones = [
        ("Root", None, (0.0, 0.05, 0.12), (0.0, 0.05, 0.31)),
        ("Body", "Root", (0.0, 0.05, 0.31), (0.0, -0.12, 0.32)),
        ("Head", "Body", (0.0, -0.12, 0.31), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.31, 0.30), (0.0, 0.46, 0.30)),
        ("Arm.L", "Body", (0.23, -0.10, 0.31), (0.48, -0.50, 0.04)),
        ("Arm.R", "Body", (-0.23, -0.10, 0.31), (-0.48, -0.50, 0.04)),
        ("Leg.L", "Root", (0.23, 0.11, 0.245), (0.68, 0.11, 0.02)),
        ("Leg.R", "Root", (-0.23, 0.11, 0.245), (-0.68, 0.11, 0.02)),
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
    # --- ears: prominent broad dark-brown cat ears with warm tan inner faces (deeply rooted in cranium) ---
    body.tag = "head"
    for side in (1, -1):
        eb = V(0.108 * side, head_c[1] + 0.020, head_c[2] + head_r[2] * 0.42)
        pyramid(body, eb, eb + V(0.125 * side, 0.015, 0.255), V(1, 0, 0), V(0, 1, 0), 0.105, 0.044, "dark", segs=7)
        eb2 = eb + V(0.004 * side, -0.022, 0.022)
        pyramid(body, eb2, eb2 + V(0.095 * side, -0.004, 0.185), V(1, 0, 0), V(0, 1, 0), 0.070, 0.018, "inner", segs=7)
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
        return "hi" if (i in core.ring_front_set(segs, 2) and k in (1, 2)) else "main"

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

    # --- curled brown-tipped tail (clear of head back y=0.185) ---
    body.tag = "tail"
    curl_c = V(0.06, 0.38, 0.60)
    spiral = []
    for a_deg, r in ((0, 0.135), (55, 0.120), (110, 0.104), (170, 0.088), (235, 0.072), (300, 0.056), (360, 0.042), (420, 0.030)):
        a = math.radians(a_deg)
        spiral.append(curl_c + V(0.04, r * math.cos(a + math.pi), r * math.sin(a + math.pi) * -1.0))
    tail_pts = [V(0.0, 0.10, 0.24), V(0.02, 0.25, 0.22), V(0.05, 0.44, 0.28), V(0.07, 0.52, 0.42), V(0.08, 0.50, 0.53)] + spiral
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
    # Sleek muscular cream cougar silhouette, larger regal cat head, sharp black-rimmed triangular ears,
    # bold crimson forehead gem, crisp whiskers, thick muscular legs/paws, graceful curved high tail.
    head_c = (0.0, -0.48, 0.70)
    head_r = (0.180, 0.160, 0.155)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"nail": "#f3ead6", "tan": "#d8c096", "ear_dk": "#261f1b"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.70, 0.64),
        sculpt_segs=14,
        sculpt_rings=8,
    )
    body.tag = "head"
    # Rounded black-rimmed feline ears deeply rooted in the head with tan inner faces
    with mat_slot(body, "matte"):
        for side in (1, -1):
            ear_path = [
                V(0.088 * side, head_c[1] + 0.018, head_c[2] + head_r[2] * 0.42),
                V(0.138 * side, head_c[1] + 0.016, head_c[2] + head_r[2] * 0.92),
                V(0.168 * side, head_c[1] + 0.012, head_c[2] + head_r[2] * 1.28),
            ]
            leaf_tube(
                body,
                ear_path,
                [0.068, 0.072, 0.026],
                [0.030, 0.026, 0.012],
                "ear_dk",
                "tan",
                trough=0.014,
                hint=(0.0, -1.0, 0.0),
                tip_from=0.72,
                pal_tip="ear_dk",
                segs=8,
                samples=2,
            )
    # Bold glossy crimson oval forehead gem seated flush
    p, n = sphere_dir(head_c, head_r, 56.0, 0.0, 0.002)
    with mat_slot(body, "gloss"):
        body.sphere(p + n * 0.004, 0.025, 0.012, 0.028, "gem", segs=8, rings=5)
    # 3 crisp cheek whiskers per side
    for side in (1, -1):
        for dz, tz, ty in ((0.030, 0.056, -0.07), (0.002, 0.006, -0.08), (-0.026, -0.044, -0.07)):
            b = (head_c[0] + head_r[0] * 0.86, head_c[1] - head_r[1] * 0.34, head_c[2] - 0.010 + dz)
            tip = (head_c[0] + head_r[0] * 0.86 + 0.21, head_c[1] + ty, head_c[2] - 0.010 + tz)
            whiskers(body, side, b, [tip], "horn", r=0.008)

    # --- sleek muscular cougar torso, smooth shoulders tapering to a tucked waist ---
    body.tag = "body"
    tz = 0.45
    rows = [
        (-0.39, tz + 0.04, 0.120, 0.122),
        (-0.27, tz + 0.02, 0.178, 0.172),
        (-0.13, tz, 0.172, 0.168),
        (0.04, tz, 0.146, 0.146),
        (0.20, tz + 0.01, 0.150, 0.144),
        (0.34, tz + 0.015, 0.170, 0.162),
        (0.44, tz + 0.01, 0.114, 0.116),
    ]
    segs = 12

    def torso_pal(k, i):
        return "tan" if i in core.ring_front_set(segs, 1) else "main"

    yloft(body, rows, segs, torso_pal, cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.35, tz + 0.07), 0.130, 0.122, head_c, (1, 1, 1), "main", head_r=head_r)
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere(V(0.118 * side, -0.24, tz + 0.01), 0.084, 0.118, 0.108, "main", segs=8, rings=5)  # muscular shoulder
            body.sphere(V(0.124 * side, 0.30, tz + 0.01), 0.092, 0.126, 0.116, "main", segs=8, rings=5)  # muscular haunch

    # --- muscular sleek cream feline legs & paws ---
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, 0.124, -0.33),
        ("arm_r", True, -1, 0.124, -0.22),
        ("leg_l", False, 1, 0.124, 0.24),
        ("leg_r", False, -1, 0.124, 0.34),
    ):
        quad_leg(body, is_f, side, tag, lx, ly, tz - 0.02, 0.078, 0.044, "main", "main", pal_claw="nail", claw_count=3)

    # --- graceful curved high cream tail ending in a spiral curl ---
    body.tag = "tail"
    base_pts = [V(0.0, 0.40, tz + 0.02), V(0.03, 0.58, tz - 0.03), V(0.06, 0.76, tz + 0.04), V(0.09, 0.89, tz + 0.18), V(0.10, 0.91, tz + 0.34)]
    cc = V(0.10, 0.77, tz + 0.39)
    spiral = []
    for a_deg, r in ((0, 0.140), (60, 0.126), (120, 0.110), (180, 0.092), (240, 0.075), (300, 0.060), (360, 0.048)):
        a = math.radians(a_deg)
        spiral.append(cc + V(0.0, r * math.cos(a), r * math.sin(a)))
    tail_pts = base_pts + spiral[1:]
    radii = [(0.056, 0.054), (0.048, 0.046), (0.042, 0.040), (0.038, 0.036), (0.036, 0.034)] + [(0.034 - 0.0020 * j, 0.032 - 0.0020 * j) for j in range(len(spiral) - 1)]
    catmull_tube(body, tail_pts, radii, segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="tan")

    bones = [
        ("Root", None, (0.0, 0.02, 0.20), (0.0, 0.02, tz)),
        ("Body", "Root", (0.0, 0.02, tz), (0.0, -0.36, tz + 0.07)),
        ("Head", "Body", (0.0, -0.36, tz + 0.07), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.40, tz + 0.02), (0.10, 0.90, tz + 0.34)),
        ("Arm.L", "Root", (0.112, -0.28, tz - 0.02), (0.112, -0.32, 0.03)),
        ("Arm.R", "Root", (-0.112, -0.28, tz - 0.02), (-0.112, -0.26, 0.03)),
        ("Leg.L", "Root", (0.112, 0.29, tz - 0.02), (0.112, 0.26, 0.03)),
        ("Leg.R", "Root", (-0.112, 0.29, tz - 0.02), (-0.112, 0.31, 0.03)),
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
    # Plump squat pear-shaped golden duck + broad prominent cream-ivory bill below chin + plump arms in shoulder sockets
    head_c = (0.0, -0.05, 0.815)
    head_r = (0.180, 0.165, 0.162)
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
    # --- three crisp black head hairs deeply rooted in crown ---
    body.tag = "head"
    crown = V(0.0, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.80)
    for dx, tx, ty, h in ((-0.058, -0.120, 0.03, 0.175), (0.0, 0.010, 0.075, 0.210), (0.058, 0.125, 0.04, 0.175)):
        b = crown + V(dx * 0.35, 0.0, 0.0)
        t = crown + V(tx, ty, h)
        m = (b + t) * 0.5 + V(tx * 0.30, -0.02, 0.0)
        curved_blade(body, b, m, t, 0.032, 0.038, 0.018, "inner", "inner", up_hint=V(0, 1, 0))

    # --- broad prominent cream-ivory flattened duck bill below Joe's chin (clear of Joe's face!) ---
    bill_z = head_c[2] - head_r[2] * 0.72
    bill_y0 = head_c[1] - head_r[1] * 0.55
    with mat_slot(body, "matte"):
        body.sphere((0.0, bill_y0 + 0.02, bill_z + 0.008), 0.135, 0.085, 0.046, "bill", segs=12, rings=6)
    duck_bill(body, (0.0, bill_y0, bill_z), 0.315, 0.140, 0.235, 0.048, 0.040, 0.045, "bill", pal_under="bill", n=14, taper_start=0.68, tip_w=0.0)
    for side in (1, -1):
        body.sphere((0.036 * side, bill_y0 - 0.065, bill_z + 0.036), 0.011, 0.016, 0.008, "nostril", segs=6, rings=3)

    # --- plump squat pear-shaped golden duck body ---
    body.tag = "body"
    segs = 14
    rows = [
        (0.09, 0.01, 0.230, 0.220),
        (0.19, 0.02, 0.338, 0.320),
        (0.32, 0.03, 0.365, 0.345),
        (0.45, 0.01, 0.305, 0.295),
        (0.57, -0.02, 0.215, 0.205),
        (0.68, -0.04, 0.138, 0.132),
    ]

    def belly_pal(k, i):
        return "hi" if (i in core.ring_front_set(segs, 2) and k in (1, 2, 3)) else "main"

    vloft(body, rows, segs, belly_pal, cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.025, 0.63), 0.140, 0.130, head_c, (1, 1, 1), "main", head_r=head_r)

    # --- plump rounded arms seated in yellow shoulder sockets, clutching near temples ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        sh = V(0.225 * side, -0.01, 0.545)
        body.tag = "body"
        body.sphere(sh, 0.105, 0.098, 0.096, "main", segs=8, rings=5)
        body.tag = tag
        el = V(0.390 * side, -0.04, 0.685)
        hd = V(0.268 * side, -0.055, 0.835)
        body.sphere(sh, 0.088, 0.086, 0.084, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, hd], [(0.084, 0.080), (0.076, 0.072), (0.064, 0.060)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sphere(hd, 0.064, 0.060, 0.060, "main", segs=8, rings=5)
        # 3 short stubby fingers beside temple (clear of head_r)
        for dz, dy in ((0.042, 0.0), (0.0, -0.038), (-0.042, 0.0)):
            fb = hd + V(-0.016 * side, dy - 0.005, dz)
            body.sphere(fb, 0.024, 0.024, 0.024, "main", segs=5, rings=3)

    # --- short stub legs in body sockets and big splayed webbed orange duck feet ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        hp = V(0.145 * side, 0.01, 0.16)
        body.tag = "body"
        body.sphere(hp, 0.102, 0.100, 0.084, "main", segs=8, rings=5)
        body.tag = tag
        ak = V(0.165 * side, -0.025, 0.022)
        body.sphere(hp, 0.095, 0.095, 0.076, "main", segs=8, rings=5)
        body.limb([(hp, 0.080, 0.082), (ak, 0.056, 0.058)], "dark", segs=8, cap_start="dark", cap_end="dark")
        webbed_foot(body, 0.165 * side, side, "dark", scale=1.28, toe_y=-0.225)

    # --- plump stubby duck tail ---
    body.tag = "tail"
    body.cone(V(0.0, 0.245, 0.295), V(0.0, 0.435, 0.375), 0.085, "main", segs=8, r_tip=0.014)

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, 0.33)),
        ("Body", "Root", (0.0, 0.02, 0.33), (0.0, -0.025, 0.62)),
        ("Head", "Body", (0.0, -0.025, 0.62), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.24, 0.29), (0.0, 0.43, 0.38)),
        ("Arm.L", "Body", (0.225, -0.01, 0.545), (0.268, -0.055, 0.835)),
        ("Arm.R", "Body", (-0.225, -0.01, 0.545), (-0.268, -0.055, 0.835)),
        ("Leg.L", "Root", (0.145, 0.01, 0.16), (0.165, -0.10, 0.02)),
        ("Leg.R", "Root", (-0.145, 0.01, 0.16), (-0.165, -0.10, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #055 Golduck
# --------------------------------------------------------------------------------------
def build_golduck(spec: dict):
    # Sleeker athletic muscular deep-cobalt kappa-swimmer silhouette, prominent cream duck bill
    # under Joe's chin, 4 swept webbed head-crest fins + glowing crimson forehead gem,
    # broader muscular webbed forearms posed dynamically, strong sweeping swimmer's tail.
    head_c = (0.0, -0.22, 0.98)
    head_r = (0.162, 0.150, 0.148)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"nail": "#f4ead0", "belly": "#b4d8f8", "bill": "#f6e4b2"},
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
    # 4 iconic swept-back pointed kappa-fin head-crest spikes + crimson forehead gem
    for side in (1, -1):
        with mat_slot(body, "matte"):
            # Upper inner fin spike
            b1 = V(0.052 * side, head_c[1] + 0.010, head_c[2] + 0.095)
            t1 = V(0.105 * side, head_c[1] + 0.230, head_c[2] + 0.345)
            pyramid(body, b1, t1, V(1, 0, 0), V(0, 1, 0), 0.042, 0.055, "main", segs=6)
            # Lower outer fin spike
            b2 = V(0.105 * side, head_c[1] + 0.020, head_c[2] + 0.045)
            t2 = V(0.255 * side, head_c[1] + 0.215, head_c[2] + 0.215)
            pyramid(body, b2, t2, V(1, 0, 0), V(0, 1, 0), 0.038, 0.048, "main", segs=6)
    p, n = sphere_dir(head_c, head_r, 60.0, 0.0, 0.003)
    with mat_slot(body, "gloss"):
        body.sphere(p + n * 0.005, 0.026, 0.014, 0.030, "gem", segs=8, rings=4)

    # Tapered pointed cream kappa-duck beak seated cleanly under Joe's chin (zero face clip)
    bill_z = head_c[2] - head_r[2] * 0.74
    with mat_slot(body, "matte"):
        body.sphere((0.0, head_c[1] - 0.055, bill_z + 0.006), 0.088, 0.068, 0.038, "bill", segs=10, rings=5)
    duck_bill(body, (0.0, head_c[1] - 0.006, bill_z), 0.295, 0.080, 0.095, 0.038, 0.032, 0.038, "bill", pal_under="bill", n=10, taper_start=0.25, tip_w=0.008)

    # --- sleeker athletic V-tapered solid-blue kappa torso ---
    body.tag = "body"
    segs = 16
    rows = [
        (0.39, 0.085, 0.155, 0.130),
        (0.48, 0.055, 0.152, 0.125),
        (0.58, 0.005, 0.190, 0.145),
        (0.68, -0.055, 0.222, 0.156),
        (0.76, -0.100, 0.234, 0.158),
        (0.84, -0.140, 0.154, 0.115),
        (0.89, -0.168, 0.112, 0.092),
    ]

    vloft(body, rows, segs, lambda k, i: "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.160, 0.85), 0.112, 0.096, head_c, (1, 1, 1), "main", head_r=head_r)
    # Sculpted symmetric pectoral slabs & seated deltoid shoulders inside torso socket
    for side in (1, -1):
        body.sphere(V(0.088 * side, -0.172, 0.725), 0.078, 0.044, 0.058, "main", segs=8, rings=5)
        body.sphere(V(0.210 * side, -0.095, 0.755), 0.092, 0.088, 0.086, "main", segs=9, rings=5)

    # --- muscular swimmer thighs & webbed clawed feet ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hp = V(0.140 * side, 0.065, 0.44)
        kn = V(0.175 * side, -0.125, 0.27)
        an = V(0.155 * side, 0.025, 0.062)
        body.sphere(hp, 0.118, 0.112, 0.104, "main", segs=8, rings=5)
        body.limb([(hp, 0.110, 0.112), (kn, 0.072, 0.074), (an, 0.050, 0.052)], "main", segs=9, cap_start="main", cap_end="main")
        body.sphere(an, 0.054, 0.058, 0.044, "main", segs=7, rings=4)
        body.sphere(V(0.155 * side, -0.030, 0.032), 0.070, 0.090, 0.034, "main", segs=8, rings=4)
        webbed_digits(body, V(0.155 * side, -0.082, 0.028), V(0, -1, 0), V(side, 0, 0), 3, 0.54, 0.220, 0.025, 0.015, "main", "hi", "nail", claw_len=0.058, web_t=0.46, web_th=0.014)

    # --- athletic arms with broader muscular webbed forearms/hands posed dynamically ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = V(0.215 * side, -0.095, 0.755)
        bi = V(0.295 * side, -0.135, 0.680)
        el = V(0.350 * side, -0.180, 0.605)
        fa = V(0.325 * side, -0.275, 0.565)
        wr = V(0.280 * side, -0.365, 0.555)
        catmull_tube(
            body,
            [sh, bi, el, fa, wr],
            [(0.078, 0.074), (0.068, 0.064), (0.056, 0.054), (0.074, 0.066), (0.048, 0.044)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sphere(el, 0.060, 0.058, 0.058, "main", segs=7, rings=4)
        body.sphere(wr + V(0.0, -0.02, -0.01), 0.056, 0.060, 0.046, "main", segs=7, rings=4)
        webbed_digits(body, wr + V(0.0, -0.04, -0.02), V(0.0, -0.86, -0.42), V(side, 0, 0), 3, 0.58, 0.200, 0.023, 0.014, "main", "hi", "nail", claw_len=0.060, web_t=0.48, web_th=0.014)

    # --- strong sweeping muscular swimmer's tail ---
    body.tag = "tail"
    tail_pts = [V(0.0, 0.08, 0.43), V(0.0, 0.28, 0.37), V(0.0, 0.52, 0.36), V(0.0, 0.74, 0.45), V(0.0, 0.90, 0.64)]
    catmull_tube(
        body,
        tail_pts,
        [(0.134, 0.138), (0.105, 0.115), (0.062, 0.086), (0.032, 0.058), (0.012, 0.022)],
        segs=10,
        samples=2,
        pal_fn="main",
        cap_start="main",
        cap_end="main",
    )

    bones = [
        ("Root", None, (0.0, 0.06, 0.22), (0.0, 0.06, 0.44)),
        ("Body", "Root", (0.0, 0.06, 0.44), (0.0, -0.16, 0.85)),
        ("Head", "Body", (0.0, -0.16, 0.85), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.08, 0.43), (0.0, 0.90, 0.64)),
        ("Arm.L", "Body", (0.195, -0.095, 0.755), (0.28, -0.42, 0.50)),
        ("Arm.R", "Body", (-0.195, -0.095, 0.755), (-0.28, -0.42, 0.50)),
        ("Leg.L", "Root", (0.125, 0.065, 0.44), (0.145, -0.10, 0.03)),
        ("Leg.R", "Root", (-0.125, 0.065, 0.44), (-0.145, -0.10, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_venomoth(spec: dict):
    # Hovering moth matching Gen-1 Venomoth: rich sweeping scalloped lavender forewings & hindwings
    # with raised lilac spot panels & symmetrical vein ribs, fuzzy banded thorax/abdomen, 3-spike crest, tucked feet
    head_c = (0.0, -0.14, 0.76)
    head_r = (0.148, 0.138, 0.138)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "crest": "#8c7ab8",
            "vein": "#6a558e",
            "band": "#c9bedf",
            "wing_mid": "#b8a8d8",
            "wing_hi": "#dcd2f0",
            "wing_dk": "#8f7db2",
            "spot": "#e8e0f8",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="crest",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.68),
        sculpt_segs=14,
        sculpt_rings=8,
    )
    body.tag = "head"
    # Bold sculpted 3-spike crown horn crest + fuzzy collar + tiny mandible fangs
    with mat_slot(body, "matte"):
        for bx, tx, ty, tz, rb in (
            (0.0, 0.0, 0.09, 0.39, 0.056),
            (0.058, 0.175, 0.06, 0.27, 0.044),
            (-0.058, -0.175, 0.06, 0.27, 0.044),
        ):
            b = V(bx, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.60)
            t = V(tx, head_c[1] + 0.02 + ty, head_c[2] + head_r[2] * 0.80 + tz)
            pyramid(body, b, t, V(1, 0, 0), V(0, 1, 0), rb, rb * 0.74, "crest", segs=7)
        for side in (1, -1):
            fb = V(0.044 * side, head_c[1] - 0.10, head_c[2] - 0.105)
            body.cone(fb, fb + V(0.008 * side, -0.02, -0.048), 0.015, "horn", segs=5)

    # Plump fuzzy banded purple moth thorax + tapered segmented abdomen (14-seg crisp facets)
    body.tag = "body"
    segs = 14
    rows = [
        (0.30, 0.14, 0.052, 0.048),
        (0.36, 0.11, 0.118, 0.110),
        (0.43, 0.07, 0.162, 0.150),
        (0.51, 0.03, 0.180, 0.164),
        (0.59, -0.01, 0.174, 0.158),
        (0.66, -0.04, 0.142, 0.130),
        (0.71, -0.07, 0.104, 0.096),
    ]
    with mat_slot(body, "matte"):
        vloft(body, rows, segs, lambda k, _i: "vein" if k in (1, 3, 5) else "crest", cap_start="vein", cap_end="crest")
    neck_bridge(body, (0.0, -0.07, 0.70), 0.104, 0.096, head_c, (1, 1, 1), "crest", head_r=head_r)

    # Cute tucked little moth feet underneath the thorax
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [V(0.085 * side, -0.04, 0.44), V(0.105 * side, -0.12, 0.37), V(0.075 * side, -0.16, 0.33)],
                [(0.028, 0.026), (0.022, 0.020), (0.016, 0.014)],
                segs=6,
                samples=1,
                pal_fn="vein",
                cap_start="vein",
                cap_end="vein",
            )

    # Rich sweeping scalloped pale-lavender moth wings with layered scale bands, vein ribs & decorative spots!
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.125 * side, 0.02, 0.59), 0.068, 0.062, 0.074, "crest", segs=10, rings=6)
        body.tag = tag
        with mat_slot(body, "matte"):
            # Broad sweeping sculpted forewing contour (12-point graceful moth wing)
            fw_pts = [
                V(0.08 * side, 0.02, 0.65),
                V(0.28 * side, 0.09, 0.85),
                V(0.54 * side, 0.16, 1.04),
                V(0.80 * side, 0.22, 1.15),
                V(0.98 * side, 0.25, 1.14),
                V(1.06 * side, 0.25, 1.03),
                V(1.02 * side, 0.24, 0.88),
                V(0.90 * side, 0.21, 0.73),
                V(0.72 * side, 0.17, 0.62),
                V(0.48 * side, 0.12, 0.55),
                V(0.24 * side, 0.07, 0.52),
                V(0.08 * side, 0.03, 0.54),
            ]
            body.bevel_plate(fw_pts, V(0.0, 0.026, 0.0), "wing_mid", "wing_dk", "wing_hi", bevel=0.18)

            # Sleek flush faceted pastel-lilac wing-pattern scale markings on forewing
            for sx_p, sy_p, sz_p, rx_p, rz_p, pk in (
                (0.76, 0.21, 0.96, 0.115, 0.082, "wing_hi"),
                (0.54, 0.15, 0.82, 0.095, 0.068, "band"),
                (0.72, 0.19, 0.72, 0.082, 0.056, "wing_hi"),
            ):
                body.sphere((sx_p * side, sy_p, sz_p), rx_p, 0.011, rz_p, pk, segs=8, rings=4)

            # Sculpted radiating wing vein ribs (6 segs) + bold leading-edge costal spar
            for vt, vr in (
                (V(0.97 * side, 0.24, 1.12), 0.016),
                (V(0.98 * side, 0.23, 0.95), 0.013),
                (V(0.86 * side, 0.20, 0.78), 0.012),
                (V(0.64 * side, 0.15, 0.64), 0.011),
            ):
                body.limb([(V(0.10 * side, 0.025, 0.60), 0.018, 0.016), (vt, vr * 0.55, vr * 0.55)], "wing_dk", segs=6, cap_start="crest", cap_end="wing_hi")

            # Rich scalloped dusty-lavender hindwing with bold wavy lobes & tail plume
            hw_pts = [
                V(0.08 * side, 0.04, 0.54),
                V(0.44 * side, 0.13, 0.60),
                V(0.66 * side, 0.18, 0.54),
                V(0.61 * side, 0.17, 0.46),
                V(0.68 * side, 0.18, 0.39),
                V(0.55 * side, 0.15, 0.32),
                V(0.46 * side, 0.13, 0.29),
                V(0.36 * side, 0.11, 0.32),
                V(0.24 * side, 0.08, 0.37),
                V(0.08 * side, 0.04, 0.43),
            ]
            body.bevel_plate(hw_pts, V(0.0, 0.022, 0.0), "wing_mid", "wing_dk", "wing_hi", bevel=0.18)
            body.sphere((0.44 * side, 0.13, 0.44), 0.080, 0.010, 0.062, "wing_hi", segs=8, rings=4)
            for vt in (V(0.61 * side, 0.17, 0.50), V(0.56 * side, 0.15, 0.37)):
                body.limb([(V(0.10 * side, 0.04, 0.49), 0.014, 0.014), (vt, 0.007, 0.007)], "wing_dk", segs=6, cap_start="crest", cap_end="wing_hi")

    bones = [
        ("Root", None, (0.0, 0.0, 0.30), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.06, 0.68)),
        ("Head", "Body", (0.0, -0.06, 0.68), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.06, 0.44), (0.0, 0.14, 0.32)),
        ("Arm.L", "Body", (0.125, 0.02, 0.59), (0.80, 0.20, 0.92)),
        ("Arm.R", "Body", (-0.125, 0.02, 0.59), (-0.80, 0.20, 0.92)),
        ("Leg.L", "Root", (0.08, -0.04, 0.42), (0.08, -0.16, 0.33)),
        ("Leg.R", "Root", (-0.08, -0.04, 0.42), (-0.08, -0.16, 0.33)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.18)


def build_venonat(spec: dict):
    # Plush, smooth, round deep-violet furball with gentle soft layered fur-fluff collar/tufts,
    # two sleek smooth pale-white upward-curving antennae with soft rounded tips,
    # two cute stubby pale paws tucked neatly on front belly below Joe's chin,
    # and two plump rounded mauve-brown feet grounded cleanly at Z=0.
    flush_c = (0.0, -0.015, 0.355)
    flush_r = (0.292, 0.268, 0.270)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"fur_lt": "#7a5eb0", "fur_dk": "#4b3378", "tan": "#a87e6c", "lav": "#eae2f8"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.76, 0.72),
        flush_tag="body",
        flush_protrude=0.014,
    )
    body.tag = "body"
    bc = V(0.0, 0.01, 0.345)
    with mat_slot(body, "matte"):
        # Smooth, plush round furball core
        body.sphere(bc, 0.312, 0.285, 0.285, "main", segs=22, rings=14)

        # Gentle soft layered fur-fluff puffs (crown, cheeks, back, and lower collar — NO sharp spikes)
        fluff_puffs = [
            # (x, y, z, rx, ry, rz, pal_key)
            # Crown fluff
            (0.0, 0.03, 0.595, 0.110, 0.105, 0.068, "fur_lt"),
            (0.115, 0.03, 0.565, 0.095, 0.092, 0.062, "main"),
            (0.215, 0.02, 0.490, 0.092, 0.088, 0.068, "fur_lt"),
            # Side & cheek fluff (strictly behind face plane)
            (0.275, 0.00, 0.375, 0.088, 0.092, 0.082, "main"),
            (0.265, 0.01, 0.255, 0.086, 0.088, 0.076, "fur_lt"),
            (0.205, 0.03, 0.165, 0.082, 0.084, 0.068, "fur_dk"),
            (0.235, -0.055, 0.425, 0.068, 0.062, 0.064, "fur_lt"),
            (0.235, -0.055, 0.290, 0.070, 0.064, 0.066, "main"),
            # Back layered fur-fluff
            (0.155, 0.195, 0.485, 0.096, 0.088, 0.080, "fur_lt"),
            (0.190, 0.215, 0.350, 0.102, 0.092, 0.086, "main"),
            (0.135, 0.225, 0.215, 0.092, 0.084, 0.074, "fur_dk"),
            (0.0, 0.245, 0.485, 0.104, 0.090, 0.082, "fur_lt"),
            (0.0, 0.265, 0.340, 0.112, 0.094, 0.090, "main"),
            (0.0, 0.240, 0.200, 0.098, 0.088, 0.076, "fur_dk"),
            # Soft lower collar / under-belly fluff (strictly below Joe's chin)
            (0.0, -0.115, 0.138, 0.095, 0.075, 0.052, "fur_dk"),
            (0.105, -0.095, 0.145, 0.082, 0.072, 0.052, "fur_dk"),
        ]
        for fx, fy, fz, frx, fry, frz, pkey in fluff_puffs:
            sides = (0,) if abs(fx) < 1e-4 else (1, -1)
            for s in sides:
                body.sphere(V(fx * s, fy, fz), frx, fry, frz, pkey, segs=10, rings=6)

    # Two sleek smooth pale-white upward-curving antennae with soft rounded tips
    body.tag = "body"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            base_c = V(0.076 * side, -0.015, 0.560)
            body.sphere(base_c + V(0.0, 0.0, 0.022), 0.036, 0.036, 0.028, "fur_lt", segs=8, rings=5)
            a_pts = [
                base_c,
                V(0.108 * side, 0.005, 0.675),
                V(0.152 * side, 0.060, 0.790),
                V(0.195 * side, 0.145, 0.885),
            ]
            catmull_tube(
                body,
                a_pts,
                [(0.024, 0.024), (0.020, 0.020), (0.017, 0.017), (0.015, 0.015)],
                segs=10,
                samples=3,
                pal_fn=lambda k, total: "lav" if k < total // 2 else "hi",
                cap_start="lav",
                cap_end="hi",
            )
            body.sphere(a_pts[-1], 0.032, 0.038, 0.028, "hi", segs=10, rings=6)

    # Two cute stubby pale paws tucked neatly on front belly below Joe's chin (zero face clip)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh_c = V(0.138 * side, -0.150, 0.190)
        hc = V(0.128 * side, -0.242, 0.168)
        with mat_slot(body, "matte"):
            body.limb(
                [(sh_c, 0.038, 0.038), (hc, 0.044, 0.042)],
                "lav",
                segs=10,
                cap_start="main",
                cap_end="lav",
            )
            body.sphere(hc, 0.046, 0.048, 0.042, "lav", segs=10, rings=6)
            # Soft rounded mitten thumb & paw-tip puffs
            body.sphere(hc + V(-0.020 * side, -0.020, 0.018), 0.018, 0.018, 0.018, "hi", segs=8, rings=5)
            body.sphere(hc + V(0.008 * side, -0.028, 0.002), 0.020, 0.022, 0.018, "hi", segs=8, rings=5)

    # Two plump rounded mauve-brown feet grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.142 * side, -0.01, 0.152), 0.056, 0.056),
                    ((0.142 * side, -0.03, 0.056), 0.052, 0.052),
                ],
                "tan",
                segs=10,
                cap_start="tan",
                cap_end="tan",
            )
            body.sphere(V(0.142 * side, -0.048, 0.056), 0.088, 0.144, 0.056, "tan", segs=12, rings=8)
            for tx_off in (-0.028, 0.028):
                body.sphere(V((0.142 + tx_off) * side, -0.156, 0.038), 0.028, 0.034, 0.028, "tan", segs=8, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.26)),
        ("Body", "Root", (0.0, 0.0, 0.26), (0.0, -0.01, 0.54)),
        ("Head", "Body", (0.0, -0.01, 0.54), (0.0, 0.08, 0.84)),
        ("Tail", "Body", (0.0, 0.24, 0.22), (0.0, 0.30, 0.20)),
        ("Arm.L", "Body", (0.145, -0.15, 0.195), (0.135, -0.24, 0.17)),
        ("Arm.R", "Body", (-0.145, -0.15, 0.195), (-0.135, -0.24, 0.17)),
        ("Leg.L", "Root", (0.145, -0.02, 0.12), (0.145, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.145, -0.02, 0.12), (-0.145, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


# --------------------------------------------------------------------------------------
# #050 Diglett & #051 Dugtrio
# --------------------------------------------------------------------------------------
def _pebble_mound(part: core.Part, cx: float, cy: float, rx: float, ry: float, h: float, n_pebbles: int, pal_dirt: str, pal_pebble: str, seed: int = 50):
    """Sculpted organic earth mound at Z=0 with rounded river-pebble stones along the rim."""
    part.tag = "root"
    rnd = random.Random(seed)
    segs = 24
    ring_specs = [
        (0.00, 1.00, 1.00),
        (h * 0.35, 0.90, 0.90),
        (h * 0.72, 0.76, 0.76),
        (h * 1.00, 0.56, 0.56),
    ]
    rings = []
    for z, sx, sy in ring_specs:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            wob = 1.0 + 0.07 * math.sin(a * 3.0 + seed) + 0.04 * math.cos(a * 5.0 - seed)
            dz = 0.0 if z == 0.0 else 0.008 * math.sin(a * 4.0 + seed)
            ring.append(V(cx + rx * sx * wob * math.cos(a), cy + ry * sy * wob * math.sin(a), z + dz))
        rings.append(ring)
    with mat_slot(part, "matte"):
        part.loft(rings, pal_dirt, cap_start=pal_dirt, cap_end=pal_dirt)
        for i in range(n_pebbles):
            a = 2.0 * math.pi * i / n_pebbles + rnd.uniform(-0.12, 0.12)
            rad_f = rnd.uniform(0.74, 0.94)
            px = cx + rx * rad_f * math.cos(a)
            py = cy + ry * rad_f * math.sin(a)
            pz = h * rnd.uniform(0.28, 0.55)
            prx = rnd.uniform(0.046, 0.072)
            pry = prx * rnd.uniform(0.72, 0.95)
            prz = prx * rnd.uniform(0.55, 0.75)
            part.sphere((px, py, pz), prx, pry, prz, pal_pebble, segs=8, rings=4)


def _mole_dome(part: core.Part, tag: str, cx: float, cy: float, rx: float, ry: float, h_cyl: float, h_dome: float, pal_main: str, pal_hi: str, segs: int = 24):
    """Smooth cylindrical brown mole dome rising cleanly out of the earth mound."""
    part.tag = tag
    rings = []
    z_steps = [
        (0.03, 1.03),
        (h_cyl * 0.35, 1.01),
        (h_cyl * 0.72, 1.00),
        (h_cyl, 0.99),
        (h_cyl + h_dome * 0.36, 0.92),
        (h_cyl + h_dome * 0.68, 0.74),
        (h_cyl + h_dome * 0.90, 0.44),
        (h_cyl + h_dome * 1.00, 0.16),
    ]
    for z, sc in z_steps:
        rings.append([V(cx + rx * sc * math.cos(2.0 * math.pi * i / segs), cy + ry * sc * math.sin(2.0 * math.pi * i / segs), z) for i in range(segs)])
    with mat_slot(part, "matte"):
        part.loft(rings, lambda k, _i: pal_hi if k >= 6 else pal_main, cap_start=pal_main, cap_end=pal_hi)


def build_diglett(spec: dict):
    print("[b2b] custom diglettjoe")
    flush_c = (0.0, 0.0, 0.37)
    flush_r = (0.200, 0.194, 0.196)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "dirt_dk": "#5c4a3c",
            "dirt_mid": "#7b6552",
            "pebble": "#9d8e82",
            "pebble_lt": "#b8aba0",
            "nose": "#f08a98",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.72, 0.66),
        flush_tag="body",
        flush_protrude=0.015,
    )
    # Rich multi-tiered angular faceted dirt clods & scattered river pebbles around Diglett's burrow!
    _pebble_mound(body, 0.0, 0.01, 0.38, 0.35, 0.145, 14, "dirt_dk", "pebble", seed=50)
    body.tag = "root"
    with mat_slot(body, "matte"):
        # Inner ring of taller angular churned-earth clods hugging Diglett's base tightly
        for k in range(10):
            ang = 2.0 * math.pi * k / 10.0 + 0.16
            r_in = 0.255 if k % 2 == 0 else 0.295
            cx_k, cy_k = r_in * math.cos(ang), 0.01 + r_in * 0.92 * math.sin(ang)
            cz_k = 0.075 if k % 2 == 0 else 0.055
            pk = "dirt_mid" if k % 3 == 0 else ("pebble_lt" if k % 3 == 1 else "pebble")
            body.sphere((cx_k, cy_k, cz_k), 0.078, 0.070, 0.068, pk, segs=7, rings=5)
        # Outer grounded angular pebbles for iconic Gen-1 rocky crater silhouette
        for k in range(8):
            ang = 2.0 * math.pi * (k + 0.5) / 8.0
            r_out = 0.345
            body.sphere((r_out * math.cos(ang), 0.01 + r_out * 0.92 * math.sin(ang), 0.036), 0.064, 0.058, 0.040, "pebble_lt" if k % 2 == 0 else "dirt_mid", segs=7, rings=4)

    # Crisp 16-seg jewel-faceted brown mole dome (not over-smooth 24-seg cylinder!)
    _mole_dome(body, "body", 0.0, 0.0, 0.198, 0.190, 0.36, 0.210, "main", "hi", segs=16)

    # Iconic glossy oval pink Diglett nose neatly sculpted cleanly below Joe's chin (zero face clip!)
    body.tag = "body"
    with mat_slot(body, "gloss"):
        body.sphere((0.0, -0.198, 0.215), 0.072, 0.048, 0.042, "nose", segs=12, rings=6)

    bones = [
        ("Root", None, (0.0, 0.0, 0.04), (0.0, 0.0, 0.16)),
        ("Body", "Root", (0.0, 0.0, 0.16), (0.0, 0.0, 0.50)),
        ("Head", "Body", (0.0, 0.0, 0.50), (0.0, 0.0, 0.58)),
        ("Tail", "Root", (0.0, 0.16, 0.06), (0.0, 0.24, 0.06)),
        ("Arm.L", "Body", (0.14, 0.0, 0.22), (0.20, 0.0, 0.22)),
        ("Arm.R", "Body", (-0.14, 0.0, 0.22), (-0.20, 0.0, 0.22)),
        ("Leg.L", "Root", (0.12, 0.0, 0.08), (0.14, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.08), (-0.14, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


def build_dugtrio(spec: dict):
    print("[b2b] custom dugtriojoe")
    # Tight triangular staggered-height formation: tall back-center, medium front-left, shorter front-right
    c_main = (0.0, 0.13, 0.43)
    r_main = (0.180, 0.174, 0.178)
    c_left = (-0.185, -0.08, 0.30)
    r_left = (0.172, 0.166, 0.170)
    c_right = (0.185, -0.06, 0.22)
    r_right = (0.166, 0.160, 0.164)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"pebble": "#92847a", "dirt": "#6b5a4e"},
        face_mode="flush",
        flush_c=c_main,
        flush_r=r_main,
        flush_scale=(0.70, 0.66),
        flush_tag="body",
        flush_protrude=0.015,
        extra_flush_heads=[
            ("arm_r", c_left, r_left, (0.70, 0.66), None, 0.015),
            ("arm_l", c_right, r_right, (0.70, 0.66), None, 0.015),
        ],
    )
    _pebble_mound(body, 0.0, 0.01, 0.48, 0.38, 0.14, 15, "dirt", "pebble", seed=51)
    _mole_dome(body, "body", c_main[0], c_main[1], 0.175, 0.166, 0.43, 0.195, "main", "hi", segs=24)
    _mole_dome(body, "arm_r", c_left[0], c_left[1], 0.168, 0.160, 0.30, 0.185, "main", "hi", segs=22)
    _mole_dome(body, "arm_l", c_right[0], c_right[1], 0.162, 0.154, 0.22, 0.175, "main", "hi", segs=22)

    bones = [
        ("Root", None, (0.0, 0.01, 0.04), (0.0, 0.01, 0.16)),
        ("Body", "Root", (0.0, 0.13, 0.16), (0.0, 0.13, 0.58)),
        ("Head", "Body", (0.0, 0.13, 0.58), (0.0, 0.13, 0.64)),
        ("Tail", "Root", (0.0, 0.22, 0.06), (0.0, 0.30, 0.06)),
        ("Arm.L", "Root", (0.185, -0.06, 0.10), (0.185, -0.06, 0.38)),
        ("Arm.R", "Root", (-0.185, -0.08, 0.10), (-0.185, -0.08, 0.46)),
        ("Leg.L", "Root", (0.16, 0.02, 0.08), (0.18, 0.02, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.02, 0.08), (-0.18, 0.02, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, 0.0, 0.30))


CUSTOM_BUILDERS = {
    "parasjoe": build_paras,
    "parasectjoe": build_parasect,
    "diglettjoe": build_diglett,
    "dugtriojoe": build_dugtrio,
    "venonatjoe": build_venonat,
    "venomothjoe": build_venomoth,
    "meowthjoe": build_meowth,
    "persianjoe": build_persian,
    "psyduckjoe": build_psyduck,
    "golduckjoe": build_golduck,
}
