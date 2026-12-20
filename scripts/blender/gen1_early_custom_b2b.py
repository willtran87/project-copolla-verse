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
    head_c = (0.0, -0.258, 0.242)
    head_r = (0.196, 0.158, 0.142)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "leg": "#a84c20",
            "shell": "#cf6224",
            "hi_o": "#f59d56",
            "belly": "#e6be8a",
            "spot": "#ffe34d",
            "spot_dk": "#e5be24",
            "stem": "#f4e3b2",
            "gill": "#dfd0a0",
            "cap": "#e04028",
            "cap_dk": "#b82e1c",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    def _beveled_spot(center: Vector, normal: Vector, r_tan: float, h_norm: float, pal_top: str, pal_bevel: str):
        n = normal.normalized()
        u, v = core.ortho_frame(n, V(0.0, 0.0, 1.0))
        c = center - n * (h_norm * 0.34)
        segs_s = 8
        prof_s = [
            (-h_norm * 0.35, r_tan * 0.92),
            (h_norm * 0.25, r_tan * 1.00),
            (h_norm * 0.76, r_tan * 0.74),
            (h_norm * 0.98, r_tan * 0.34),
        ]
        rings_s = []
        for zn, rr in prof_s:
            rings_s.append([c + n * zn + u * (rr * math.cos(2.0 * math.pi * i / segs_s)) + v * (rr * math.sin(2.0 * math.pi * i / segs_s)) for i in range(segs_s)])
        vr = body.loft(rings_s, lambda k, _i: pal_bevel if k == 0 else pal_top, cap_start=pal_bevel, cap_end=pal_top)
        return vr

    def _paras_tochukaso(side: int):
        # Carapace socket ring on upper back
        sock_c = V(0.145 * side, 0.06, 0.335)
        body.sphere(sock_c, 0.090, 0.088, 0.042, "shell", segs=12, rings=5)
        # Clearly visible organic cream stalk rising out of the carapace socket
        base = V(0.140 * side, 0.06, 0.320)
        mid = V(0.200 * side, 0.075, 0.445)
        top = V(0.250 * side, 0.095, 0.565)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [base, mid, top],
                [(0.072, 0.070), (0.054, 0.054), (0.066, 0.066)],
                segs=12,
                samples=3,
                pal_fn="stem",
                cap_start="stem",
                cap_end="stem",
            )
        # Sculpted plump beveled vermilion-red mushroom cap with gilled underside & raised golden spots
        cap_c = top + V(0.0, 0.0, -0.014)
        rx, ry, h = 0.196, 0.186, 0.172
        M = Euler((math.radians(6.0), math.radians(21.0 * side), 0.0), "XYZ").to_matrix()

        def P(x, y, z):
            return cap_c + M @ Vector((x, y, z))

        n_c = 18
        prof = [
            (0.32, 0.08),
            (0.68, 0.01),
            (0.92, -0.05),
            (1.01, 0.02),
        ]
        n_dome = 8
        for k in range(n_dome):
            th = (math.pi * 0.46) * (k + 0.35) / n_dome
            rs = max(0.12, math.cos(th) ** 0.78)
            zf = 0.04 + 0.96 * (math.sin(th) ** 0.90)
            prof.append((rs, zf))

        rings_c = []
        for rs, zf in prof:
            rings_c.append([P(rx * rs * math.cos(-math.pi / 2 + 2.0 * math.pi * i / n_c), ry * rs * math.sin(-math.pi / 2 + 2.0 * math.pi * i / n_c), h * zf) for i in range(n_c)])

        def cap_pal(k, _i):
            if k < 2:
                return "gill"
            if k == 2:
                return "cap_dk"
            return "cap"

        with mat_slot(body, "matte"):
            vr = body.loft(rings_c, cap_pal, cap_start=None, cap_end=None)
            body.fan(vr[0][::-1], P(0.0, 0.0, h * 0.06), "gill")
            body.fan(vr[-1], P(0.0, 0.0, h * 1.01), "cap")
            # Radial gill ribs underneath the cap
            for gi in range(9):
                ang = 2.0 * math.pi * gi / 9.0
                g_in = P(rx * 0.34 * math.cos(ang), ry * 0.34 * math.sin(ang), h * 0.07)
                g_out = P(rx * 0.88 * math.cos(ang), ry * 0.88 * math.sin(ang), -h * 0.02)
                body.cone(g_in, g_out, 0.011, "gill", segs=4, r_tip=0.005)
            # Raised beveled golden-yellow spots
            paras_spots = [
                (26, -34, 0.046),
                (30, 48, 0.044),
                (34, 132, 0.046),
                (28, -125, 0.044),
                (58, 10, 0.040),
                (60, -146, 0.040),
                (76, 85, 0.034),
            ]
            for lat_deg, lon_deg, sr in paras_spots:
                th = math.radians(lat_deg)
                ph = math.radians(lon_deg * side)
                rs = math.cos(th) ** 0.78
                zf = 0.04 + 0.96 * (math.sin(th) ** 0.90)
                lx = rx * rs * math.sin(ph)
                ly = -ry * rs * math.cos(ph)
                lz = h * zf
                pos = P(lx, ly, lz)
                nrm = (M @ Vector((lx / max(rx * rx, 1e-4), ly / max(ry * ry, 1e-4), max(0.05, lz - h * 0.04) / max(h * h, 1e-4)))).normalized()
                _beveled_spot(pos, nrm, sr, sr * 0.42, "spot", "spot_dk")

    # Head carapace crown ridge & clean lateral cheek armor (zero face clipping, smooth beetle head)
    body.tag = "head"
    with mat_slot(body, "matte"):
        for ang, dy, rr in ((-28, 0.02, 0.026), (0, 0.06, 0.030), (28, 0.02, 0.026)):
            p = V(
                head_c[0] + math.sin(math.radians(ang)) * head_r[0] * 0.48,
                head_c[1] + head_r[1] * (0.08 + dy * 1.4),
                head_c[2] + head_r[2] * 0.86,
            )
            body.sphere(p, rr * 1.25, rr * 1.05, rr * 0.52, "shell", segs=8, rings=4)
        for side in (1, -1):
            # Clean lateral cheek carapace plates flanking the jaw cleanly
            ck = V(0.170 * side, -0.275, 0.205)
            body.sphere(ck, 0.046, 0.056, 0.040, "shell", segs=8, rings=4)

    # Chunky wide oval segmented crab-beetle carapace with pale-tan underbelly
    body.tag = "body"
    segs = 18
    rows = [
        (-0.18, 0.242, 0.182, 0.138),
        (-0.08, 0.254, 0.278, 0.192),
        (0.02, 0.264, 0.318, 0.214),
        (0.10, 0.262, 0.296, 0.200),
        (0.18, 0.264, 0.318, 0.214),
        (0.27, 0.254, 0.280, 0.194),
        (0.35, 0.242, 0.215, 0.156),
        (0.42, 0.230, 0.120, 0.098),
    ]

    def body_pal(k, i):
        if i in core.ring_front_set(segs, 2):
            return "belly"
        if k in (2, 4):
            return "hi_o" if (segs // 2 - 2 <= i <= segs // 2 + 2) else "main"
        return "shell" if k % 2 == 1 else "main"

    with mat_slot(body, "matte"):
        yloft(body, rows, segs, body_pal, cap_start="main", cap_end="shell")
        neck_bridge(body, (0.0, -0.11, 0.242), 0.165, 0.132, head_c, (1, 1, 1), "main", head_r=head_r)

    # Two iconic sculpted tochukaso mushrooms rising visibly on cream stalks
    body.tag = "body"
    for side in (1, -1):
        _paras_tochukaso(side)

    # Two sturdy jointed curved serrated front pincer-claws flanking the face
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = V(0.24 * side, -0.09, 0.248)
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.078, 0.078, 0.072, "shell", segs=8, rings=5)
        body.tag = tag
        el = V(0.38 * side, -0.20, 0.235)
        wr = V(0.41 * side, -0.35, 0.140)
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.072, 0.072, 0.068, "main", segs=8, rings=5)
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.068, 0.064), (0.064, 0.060), (0.068, 0.064)],
                segs=9,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(el, 0.070, 0.070, 0.066, "shell", segs=8, rings=4)
            claw_fwd = V(0.03 * side, -0.80, -0.38)
            crab_claw(body, side, wr + V(0.0, -0.02, -0.02), claw_fwd, 1.06, "main", "shell", jaw_len=0.30, palm_r=0.100, jaw_w=0.116, jaw_th=0.080, bow=0.082)
            cf = claw_fwd.normalized()
            for frac in (0.36, 0.54, 0.72):
                tb = wr + V(0.0, -0.02, -0.02) + cf * (0.30 * 1.06 * frac) + V(0.028 * side, 0.0, 0.0)
                tp = tb - V(0.038 * side, 0.015, 0.0)
                body.cone(tb, tp, 0.016, "horn", segs=5)

    # 4 articulated segmented orange insect legs (2 per side) grounded solidly at z=0
    with mat_slot(body, "matte"):
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            for y_off, dy, kx, kz, fx in ((0.03, -0.06, 0.46, 0.31, 0.57), (0.21, 0.10, 0.45, 0.30, 0.55)):
                hp = V(0.24 * side, y_off, 0.210)
                body.tag = "body"
                body.sphere(hp, 0.062, 0.062, 0.058, "shell", segs=8, rings=4)
                body.tag = tag
                kn = V(kx * side, y_off + dy * 0.32, kz)
                ak = V((fx - 0.04) * side, y_off + dy * 0.80, 0.10)
                ft = V(fx * side, y_off + dy, 0.012)
                body.sphere(hp, 0.056, 0.056, 0.052, "main", segs=8, rings=4)
                catmull_tube(
                    body,
                    [hp, kn, ak, ft],
                    [(0.054, 0.050), (0.048, 0.046), (0.036, 0.034), (0.022, 0.022)],
                    segs=8,
                    samples=2,
                    pal_fn=lambda k, tot: "leg" if k >= tot - 2 else ("main" if k < 2 else "shell"),
                    cap_start="main",
                    cap_end="leg",
                )
                body.sphere(kn, 0.054, 0.054, 0.050, "shell", segs=8, rings=4)
                body.sphere(ak, 0.038, 0.038, 0.036, "shell", segs=7, rings=4)
                body.cone(ak + V(0.0, 0.0, -0.01), ft + V(0.015 * side, dy * 0.04, -0.010), 0.024, "leg", segs=6, r_tip=0.008)

    bones = [
        ("Root", None, (0.0, 0.05, 0.10), (0.0, 0.05, 0.25)),
        ("Body", "Root", (0.0, 0.05, 0.25), (0.0, -0.10, 0.25)),
        ("Head", "Body", (0.0, -0.10, 0.24), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.28, 0.24), (0.0, 0.42, 0.23)),
        ("Arm.L", "Body", (0.24, -0.09, 0.248), (0.41, -0.42, 0.10)),
        ("Arm.R", "Body", (-0.24, -0.09, 0.248), (-0.41, -0.42, 0.10)),
        ("Leg.L", "Body", (0.24, 0.12, 0.210), (0.56, 0.12, 0.02)),
        ("Leg.R", "Body", (-0.24, 0.12, 0.210), (-0.56, 0.12, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="crab", face_target=head_c)


# --------------------------------------------------------------------------------------
# #047 Parasect
# --------------------------------------------------------------------------------------
def build_parasect(spec: dict):
    head_c = (0.0, -0.305, 0.275)
    head_r = (0.155, 0.142, 0.130)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "leg": "#b85c28",
            "shell": "#d47236",
            "cap": "#c92b36",
            "cap_hi": "#e23f48",
            "cap_dk": "#9d1d28",
            "spot": "#ffe348",
            "spot_bevel": "#e6bd20",
            "gill": "#f5e3b0",
            "gill_dk": "#dcc488",
            "ochre": "#e4af64",
            "belly": "#edd2a0",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    def _parasect_wart(center: Vector, normal: Vector, r_tan: float, h_norm: float):
        n = normal.normalized()
        u, v = core.ortho_frame(n, V(0.0, 0.0, 1.0))
        c = center - n * (h_norm * 0.34)
        segs_w = 9
        prof_w = [
            (-h_norm * 0.35, r_tan * 0.92),
            (h_norm * 0.24, r_tan * 1.00),
            (h_norm * 0.74, r_tan * 0.76),
            (h_norm * 0.98, r_tan * 0.36),
        ]
        rings_w = []
        for zn, rr in prof_w:
            rings_w.append([c + n * zn + u * (rr * math.cos(2.0 * math.pi * i / segs_w)) + v * (rr * math.sin(2.0 * math.pi * i / segs_w)) for i in range(segs_w)])
        body.loft(rings_w, lambda k, _i: "spot_bevel" if k == 0 else "spot", cap_start="spot_bevel", cap_end="spot")

    # Head cheek armor framing Joe's face cleanly beneath cap rim
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere((0.140 * side, -0.305, 0.238), 0.046, 0.052, 0.038, "shell", segs=8, rings=4)

    # Rugged segmented orange-ochre crab-beetle carapace with pale segmented underbelly
    body.tag = "body"
    segs = 18
    rows = [
        (-0.20, 0.275, 0.160, 0.128),
        (-0.08, 0.285, 0.255, 0.195),
        (0.06, 0.290, 0.295, 0.216),
        (0.20, 0.285, 0.290, 0.214),
        (0.32, 0.272, 0.228, 0.175),
        (0.42, 0.255, 0.132, 0.112),
    ]

    def body_pal(k, i):
        if i in core.ring_front_set(segs, 2):
            return "belly"
        return "ochre" if k % 2 == 0 else "main"

    with mat_slot(body, "matte"):
        yloft(body, rows, segs, body_pal, cap_start="main", cap_end="ochre")
        neck_bridge(body, (0.0, -0.13, 0.280), 0.142, 0.122, head_c, (1, 1, 1), "main", head_r=head_r)
        # Thick fungal stalk core anchoring the massive mushroom cap solidly into back carapace
        body.limb(
            [((0.0, 0.10, 0.34), 0.23, 0.21), ((0.0, 0.11, 0.50), 0.25, 0.23), ((0.0, 0.12, 0.65), 0.21, 0.20)],
            "gill",
            segs=14,
            cap_start="gill",
            cap_end="gill_dk",
        )

    # Massive sculpted oversized faceted vermilion-red mushroom cap with undulating beveled rim & radial gills
    cap_c = V(0.0, 0.135, 0.505)
    rx, ry, h = 0.585, 0.565, 0.575
    M = Euler((math.radians(2.0), 0.0, 0.0), "XYZ").to_matrix()

    def P(x, y, z):
        return cap_c + M @ Vector((x, y, z))

    n_cap = 26
    prof = [
        (0.36, 0.10),
        (0.68, 0.03),
        (0.92, -0.04),
        (1.01, 0.02),
    ]
    n_dome = 9
    for k in range(n_dome):
        th = (math.pi * 0.46) * (k + 0.35) / n_dome
        rs = max(0.11, math.cos(th) ** 0.72)
        zf = 0.04 + 0.96 * (math.sin(th) ** 0.92)
        prof.append((rs, zf))

    rings_cap = []
    for k_idx, (rs, zf) in enumerate(prof):
        skirt_w = 1.0 if k_idx < 2 or k_idx > 6 else (1.0 - (k_idx - 2) / 5.0)
        ring = []
        for i in range(n_cap):
            a = -math.pi / 2 + 2.0 * math.pi * i / n_cap
            lobe = math.cos(6.0 * a)
            r_mod = 1.0 + 0.035 * skirt_w * lobe
            z_mod = -0.024 * skirt_w * lobe
            ring.append(P(rx * rs * r_mod * math.cos(a), ry * rs * r_mod * math.sin(a), h * (zf + z_mod)))
        rings_cap.append(ring)

    def cap_pal(k, _i):
        if k < 2:
            return "gill"
        if k == 2:
            return "cap_dk"
        if k >= len(prof) - 4:
            return "cap_hi"
        return "cap"

    with mat_slot(body, "matte"):
        vr = body.loft(rings_cap, cap_pal, cap_start=None, cap_end=None)
        body.fan(vr[0][::-1], P(0.0, 0.0, h * 0.07), "gill")
        body.fan(vr[-1], P(0.0, 0.0, h * 1.01), "cap_hi")
        # Sculpted radial gill fins under the overhanging cap rim
        for gi in range(16):
            ang = 2.0 * math.pi * gi / 16.0
            g_in = P(rx * 0.36 * math.cos(ang), ry * 0.36 * math.sin(ang), h * 0.08)
            g_out = P(rx * 0.90 * math.cos(ang), ry * 0.90 * math.sin(ang), h * (-0.015 - 0.012 * math.cos(6.0 * ang)))
            body.cone(g_in, g_out, 0.016, "gill_dk" if gi % 2 else "gill", segs=4, r_tip=0.006)
        # Raised beveled golden-yellow mushroom warts (varied organic Gen-1 spots)
        parasect_spots = [
            (22, 0, 0.098),
            (24, 52, 0.094),
            (24, -52, 0.094),
            (26, 110, 0.104),
            (26, -110, 0.104),
            (24, 168, 0.090),
            (24, -168, 0.090),
            (50, 30, 0.086),
            (50, -30, 0.086),
            (52, 98, 0.092),
            (52, -98, 0.092),
            (54, 178, 0.084),
            (76, 22, 0.070),
            (78, -145, 0.068),
        ]
        for lat_deg, lon_deg, sr in parasect_spots:
            th = math.radians(lat_deg)
            ph = math.radians(lon_deg)
            rs = math.cos(th) ** 0.72
            zf = 0.04 + 0.96 * (math.sin(th) ** 0.92)
            lx = rx * rs * math.sin(ph)
            ly = -ry * rs * math.cos(ph)
            lz = h * zf
            pos = P(lx, ly, lz)
            nrm = (M @ Vector((lx / max(rx * rx, 1e-4), ly / max(ry * ry, 1e-4), max(0.05, lz - h * 0.04) / max(h * h, 1e-4)))).normalized()
            _parasect_wart(pos, nrm, sr, sr * 0.44)

    # Massive formidable forward curved scythe-pincer claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = V(0.24 * side, -0.10, 0.275)
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.084, 0.084, 0.078, "shell", segs=8, rings=5)
        body.tag = tag
        el = V(0.47 * side, -0.15, 0.315)
        wr = V(0.53 * side, -0.26, 0.285)
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.078, 0.078, 0.072, "main", segs=8, rings=5)
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.072, 0.068), (0.068, 0.064), (0.076, 0.070)],
                segs=9,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(el, 0.076, 0.076, 0.072, "shell", segs=8, rings=4)
            claw_fwd = V(-0.18 * side, -0.92, -0.18)
            crab_claw(body, side, wr + V(0.0, -0.02, -0.01), claw_fwd, 1.16, "main", "ochre", jaw_len=0.44, palm_r=0.106, jaw_w=0.148, jaw_th=0.082, bow=0.122)
            cf = claw_fwd.normalized()
            for frac in (0.32, 0.50, 0.68, 0.82):
                tb = wr + V(0.0, -0.02, -0.01) + cf * (0.44 * 1.16 * frac) + V(0.032 * side, 0.0, 0.0)
                tp = tb - V(0.044 * side, 0.018, 0.0)
                body.cone(tb, tp, 0.018, "horn", segs=5)

    # 6 sturdy articulated segmented insect legs grounded solidly at Z=0
    with mat_slot(body, "matte"):
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            for y_off, dy, kx, kz, fx in ((-0.02, -0.10, 0.49, 0.33, 0.63), (0.12, 0.01, 0.53, 0.32, 0.67), (0.26, 0.14, 0.48, 0.30, 0.61)):
                hp = V(0.24 * side, y_off, 0.225)
                body.tag = "body"
                body.sphere(hp, 0.064, 0.064, 0.060, "shell", segs=8, rings=4)
                body.tag = tag
                kn = V(kx * side, y_off + dy * 0.35, kz)
                ak = V((fx - 0.04) * side, y_off + dy * 0.84, 0.105)
                ft = V(fx * side, y_off + dy, 0.012)
                body.sphere(hp, 0.058, 0.058, 0.054, "main", segs=8, rings=4)
                catmull_tube(
                    body,
                    [hp, kn, ak, ft],
                    [(0.056, 0.052), (0.050, 0.048), (0.038, 0.036), (0.022, 0.022)],
                    segs=8,
                    samples=2,
                    pal_fn=lambda k, tot: "leg" if k >= tot - 2 else ("main" if k < 2 else "shell"),
                    cap_start="main",
                    cap_end="leg",
                )
                body.sphere(kn, 0.056, 0.056, 0.052, "shell", segs=8, rings=4)
                body.sphere(ak, 0.040, 0.040, 0.038, "shell", segs=7, rings=4)
                body.cone(ak + V(0.0, 0.0, -0.01), ft + V(0.016 * side, dy * 0.04, -0.010), 0.024, "leg", segs=6, r_tip=0.008)

    bones = [
        ("Root", None, (0.0, 0.05, 0.12), (0.0, 0.05, 0.28)),
        ("Body", "Root", (0.0, 0.05, 0.28), (0.0, -0.12, 0.28)),
        ("Head", "Body", (0.0, -0.12, 0.28), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.30, 0.28), (0.0, 0.45, 0.27)),
        ("Arm.L", "Body", (0.24, -0.10, 0.275), (0.48, -0.50, 0.04)),
        ("Arm.R", "Body", (-0.24, -0.10, 0.275), (-0.48, -0.50, 0.04)),
        ("Leg.L", "Root", (0.24, 0.11, 0.225), (0.68, 0.11, 0.02)),
        ("Leg.R", "Root", (-0.24, 0.11, 0.225), (-0.68, 0.11, 0.02)),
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
    # High-detail Gen-1 Meowth: wide expressive feline cranium with dark-rimmed pointed cat ears,
    # gleaming beveled golden Koban forehead coin, sleek dark whiskers, lithe tapered cream torso
    # with symmetric cream chest/belly oval, playful Maneki-neko waving pose with clawed feline paws,
    # chocolate-brown-tipped hind feet, and a gracefully curled brown-tipped spiral tail.
    head_c = (0.0, -0.020, 0.655)
    head_r = (0.236, 0.198, 0.186)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "coin_hi": "#fae284",
            "coin_rim": "#c49222",
            "nail": "#f6eed8",
            "paw": "#7c5230",
            "ear_in": "#e3c598",
            "ear_dk": "#2b2119",
            "whisk": "#2a2018",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.66, 0.62),
        sculpt_segs=16,
        sculpt_rings=9,
    )

    body.tag = "head"
    with mat_slot(body, "matte"):
        # Soft feline cheek fullness framing Joe's face cleanly (no chin-lump!)
        for side in (1, -1):
            body.sphere((0.152 * side, head_c[1] - 0.036, head_c[2] - 0.042), 0.084, 0.068, 0.060, "main", segs=9, rings=5)

        # Broad dark-charcoal cat ears with warm tan inner blades deeply seated into skull
        for side in (1, -1):
            b_ear = V(0.092 * side, head_c[1] + 0.014, head_c[2] + head_r[2] * 0.36)
            m_ear = V(0.165 * side, head_c[1] + 0.014, head_c[2] + head_r[2] * 1.06)
            t_ear = V(0.228 * side, head_c[1] + 0.018, head_c[2] + head_r[2] * 1.66)
            curved_blade(body, b_ear, m_ear, t_ear, 0.118, 0.086, 0.044, "ear_dk", "ear_dk", up_hint=V(0.0, -1.0, 0.15))
            curved_blade(
                body,
                b_ear + V(0.004 * side, -0.014, 0.008),
                m_ear + V(-0.004 * side, -0.016, -0.004),
                t_ear + V(-0.022 * side, -0.011, -0.042),
                0.074,
                0.050,
                0.018,
                "ear_in",
                "ear_in",
                up_hint=V(0.0, -1.0, 0.15),
            )

        # Sleek curved dark cheek whiskers (clear of waving left paw) + 2 subtle curved forehead whiskers
        for side in (1, -1):
            for dz, tz, ty in ((0.018, 0.026, -0.018), (-0.014, -0.036, -0.018)):
                wb = V((head_c[0] + head_r[0] * 0.78) * side, head_c[1] - head_r[1] * 0.22, head_c[2] - 0.022 + dz)
                wm = V((head_c[0] + head_r[0] * 0.78 + 0.058) * side, head_c[1] - head_r[1] * 0.22 + ty * 0.5, head_c[2] - 0.022 + (dz + tz) * 0.5)
                wt = V((head_c[0] + head_r[0] * 0.78 + 0.112) * side, head_c[1] - head_r[1] * 0.22 + ty, head_c[2] - 0.022 + tz)
                catmull_tube(
                    body,
                    [wb, wm, wt],
                    [(0.0055, 0.0055), (0.0038, 0.0038), (0.0016, 0.0016)],
                    segs=5,
                    samples=1,
                    pal_fn="whisk",
                    cap_start="whisk",
                    cap_end="whisk",
                )
            fb = V(0.054 * side, head_c[1] - 0.028, head_c[2] + head_r[2] * 0.80)
            fm = V(0.080 * side, head_c[1] - 0.042, head_c[2] + head_r[2] + 0.055)
            ft = V(0.104 * side, head_c[1] - 0.032, head_c[2] + head_r[2] + 0.105)
            catmull_tube(
                body,
                [fb, fm, ft],
                [(0.0062, 0.0062), (0.0042, 0.0042), (0.0016, 0.0016)],
                segs=5,
                samples=1,
                pal_fn="whisk",
                cap_start="whisk",
                cap_end="whisk",
            )

    # Gleaming beveled golden oval Koban coin deeply seated on forehead above Joe's brow
    p, n = sphere_dir(head_c, head_r, 55.0, 0.0, -0.007)
    with mat_slot(body, "metal"):
        u_ax = V(1, 0, 0)
        v_ax = u_ax.cross(n).normalized()
        front_p = p + n * 0.028
        pts = [front_p + u_ax * (0.050 * math.cos(a)) + v_ax * (0.072 * math.sin(a)) for a in (2 * math.pi * i / 14 for i in range(14))]
        body.bevel_plate(pts, -n * 0.030, "coin", pal_back="coin_rim", pal_rim="coin_rim", bevel=0.26)
        # Crisp Koban vertical & horizontal relief bars seated cleanly on the front face
        bar_c = front_p + n * 0.002
        catmull_tube(
            body,
            [bar_c - v_ax * 0.040, bar_c + v_ax * 0.040],
            [(0.0065, 0.0038), (0.0065, 0.0038)],
            segs=6,
            samples=1,
            pal_fn="coin_hi",
            cap_start="coin_hi",
            cap_end="coin_hi",
            up_hint=n,
        )
        for dz_bar in (-0.024, 0.0, 0.024):
            bp = bar_c + v_ax * dz_bar
            catmull_tube(
                body,
                [bp - u_ax * 0.022, bp + u_ax * 0.022],
                [(0.0045, 0.0030), (0.0045, 0.0030)],
                segs=5,
                samples=1,
                pal_fn="coin_rim",
                cap_start="coin_rim",
                cap_end="coin_rim",
                up_hint=n,
            )

    # Lithe tapered feline torso (narrower shoulders, soft rounded belly, tapered hips)
    body.tag = "body"
    segs = 16
    rows = [
        (0.20, 0.018, 0.098, 0.092),
        (0.27, 0.012, 0.136, 0.122),
        (0.36, 0.002, 0.144, 0.126),
        (0.45, -0.006, 0.116, 0.102),
        (0.51, -0.012, 0.088, 0.082),
    ]

    def torso_pal(k, i):
        return "hi" if (i in core.ring_front_set(segs, 3) and k in (1, 2)) else "main"

    with mat_slot(body, "matte"):
        vloft(body, rows, segs, torso_pal, cap_start="main", cap_end="main")
        neck_bridge(body, (0.0, -0.016, 0.49), 0.086, 0.080, head_c, (1, 1, 1), "main", segs=12, head_r=head_r)
        for side in (1, -1):
            body.sphere(V(0.072 * side, 0.016, 0.255), 0.072, 0.078, 0.068, "main", segs=9, rings=5)

    # Slender feline hind legs with chocolate-brown feet & cream claws
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hp = V(0.084 * side, 0.008, 0.250)
        body.sphere(hp, 0.056, 0.058, 0.054, "main", segs=9, rings=5)
        body.tag = tag
        kn = V(0.098 * side, -0.042, 0.145)
        hk = V(0.102 * side, 0.015, 0.078)
        an = V(0.102 * side, -0.022, 0.026)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hp, kn, hk, an],
                [(0.050, 0.054), (0.040, 0.042), (0.035, 0.036), (0.032, 0.034)],
                segs=9,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="paw",
            )
            catmull_tube(
                body,
                [hk, an, V(0.102 * side, -0.028, 0.014)],
                [(0.036, 0.038), (0.034, 0.036), (0.032, 0.034)],
                segs=9,
                samples=1,
                pal_fn="paw",
                cap_start="paw",
                cap_end="paw",
            )
            arched_paw(body, 0.102 * side, -0.044, 0.0, 0.096, 0.144, 0.048, "paw", pal_claw="nail", claw_count=3, claw_len=0.032, claw_r=0.009)

    # Playful Maneki-neko arms with expressive sculpted 3-clawed feline paws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh_in = V(0.088 * side, -0.008, 0.455)
        body.sphere(V(0.114 * side, -0.010, 0.455), 0.048, 0.048, 0.046, "main", segs=9, rings=5)
        body.tag = tag
        sh = V(0.116 * side, -0.012, 0.455)
        if side == 1:
            el = V(0.228 * side, -0.042, 0.445)
            fa = V(0.285 * side, -0.095, 0.540)
            wr = V(0.278 * side, -0.140, 0.618)
            fwd = V(-0.22, -0.84, -0.48).normalized()
            up_v = V(0.0, -0.48, 0.88).normalized()
        else:
            el = V(0.198 * side, -0.048, 0.375)
            fa = V(0.220 * side, -0.115, 0.320)
            wr = V(0.215 * side, -0.165, 0.275)
            fwd = V(0.08, -0.78, -0.62).normalized()
            up_v = V(0.0, 0.62, -0.78).normalized()
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_in, sh, el, fa, wr],
                [(0.040, 0.040), (0.042, 0.042), (0.036, 0.036), (0.034, 0.034), (0.032, 0.032)],
                segs=9,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(wr, 0.042, 0.042, 0.038, "main", segs=8, rings=5)
            for df in (-0.020, 0.0, 0.020):
                fb = wr + fwd * 0.024 + V(df, 0.0, 0.0)
                ft = fb + fwd * 0.032 + up_v * (-0.010 if side == 1 else 0.006)
                digit(body, fb, ft, 0.014, 0.010, "main", pal_claw="nail", claw_len=0.016, segs=5)
            th_b = wr + V(-0.024 * side, -0.012, 0.004)
            digit(body, th_b, th_b + fwd * 0.022 + V(-0.014 * side, 0.0, 0.008), 0.012, 0.008, "main", pal_claw="nail", claw_len=0.012, segs=5)

    # Gracefully curled brown-tipped spiral cat tail (Tail parented to Body)
    body.tag = "tail"
    curl_c = V(0.055, 0.365, 0.595)
    spiral = []
    for a_deg, r in ((0, 0.132), (50, 0.118), (105, 0.104), (165, 0.090), (225, 0.074), (290, 0.058), (355, 0.044), (415, 0.032)):
        a = math.radians(a_deg)
        spiral.append(curl_c + V(0.035, r * math.cos(a + math.pi), r * math.sin(a + math.pi) * -1.0))
    tail_pts = [V(0.0, 0.085, 0.235), V(0.018, 0.235, 0.215), V(0.045, 0.425, 0.275), V(0.065, 0.505, 0.415), V(0.075, 0.485, 0.525)] + spiral
    radii = [(0.044, 0.044), (0.039, 0.039), (0.035, 0.035), (0.032, 0.032), (0.030, 0.030)] + [(0.029 - 0.0012 * j, 0.029 - 0.0012 * j) for j in range(len(spiral))]
    n_seg_total = (len(tail_pts) - 1) * 2
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            tail_pts,
            radii,
            segs=9,
            samples=2,
            pal_fn=lambda k, _i: "paw" if k >= int(0.64 * n_seg_total) else "main",
            cap_start="main",
            cap_end="paw",
        )

    bones = [
        ("Root", None, (0.0, 0.015, 0.13), (0.0, 0.015, 0.255)),
        ("Body", "Root", (0.0, 0.015, 0.255), (0.0, -0.016, 0.49)),
        ("Head", "Body", (0.0, -0.016, 0.49), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.08, 0.235), (0.055, 0.40, 0.53)),
        ("Arm.L", "Body", (0.116, -0.012, 0.455), (0.258, -0.135, 0.625)),
        ("Arm.R", "Body", (-0.116, -0.012, 0.455), (-0.215, -0.165, 0.275)),
        ("Leg.L", "Root", (0.084, 0.008, 0.250), (0.102, -0.015, 0.03)),
        ("Leg.R", "Root", (-0.084, 0.008, 0.250), (-0.102, -0.015, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #053 Persian
# --------------------------------------------------------------------------------------
def build_persian(spec: dict):
    # Sleek, aristocratic Gen-1 Siamese panther silhouette: lithe arched feline torso, pointed dark-rimmed ears,
    # vivid crimson forehead gem, delicate dark cheek whiskers, supple seamless feline legs & paws, curled-tip high tail.
    head_c = (0.0, -0.44, 0.67)
    head_r = (0.168, 0.152, 0.145)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"nail": "#f5eedc", "tan": "#d8c096", "ear_dk": "#201a16", "pad": "#6e4e3c"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.72, 0.66),
        sculpt_segs=16,
        sculpt_rings=9,
    )
    body.tag = "head"
    with mat_slot(body, "matte"):
        # Subtle feline cheek-ruff fullness framing Joe's face
        for side in (1, -1):
            body.sphere((0.112 * side, head_c[1] - 0.018, head_c[2] - 0.048), 0.068, 0.058, 0.048, "main", segs=8, rings=5)

        # Tall, sharp-pointed triangular Siamese cat ears deeply seated into skull with fuller ear shell
        for side in (1, -1):
            b_ear = V(0.072 * side, head_c[1] + 0.016, head_c[2] + head_r[2] * 0.34)
            m_ear = V(0.132 * side, head_c[1] + 0.016, head_c[2] + head_r[2] * 1.05)
            t_ear = V(0.184 * side, head_c[1] + 0.020, head_c[2] + head_r[2] * 1.66)
            curved_blade(body, b_ear, m_ear, t_ear, 0.110, 0.082, 0.042, "ear_dk", "tan", up_hint=V(0.0, -1.0, 0.15))
            curved_blade(
                body,
                b_ear + V(0.004 * side, -0.012, 0.006),
                m_ear + V(-0.004 * side, -0.014, -0.004),
                t_ear + V(-0.020 * side, -0.009, -0.040),
                0.070,
                0.048,
                0.018,
                "tan",
                "ear_dk",
                up_hint=V(0.0, -1.0, 0.15),
            )

    # Prominent vivid crimson-ruby oval forehead gem cleanly seated above Joe's brow
    p, n = sphere_dir(head_c, head_r, 50.0, 0.0, 0.001)
    with mat_slot(body, "matte"):
        body.sphere(p - n * 0.004, 0.032, 0.012, 0.038, "dark", segs=10, rings=5)
    with mat_slot(body, "gloss"):
        body.sphere(p + n * 0.001, 0.026, 0.015, 0.032, "gem", segs=10, rings=6)

    # 3 delicate, sleek dark cheek whiskers per side sweeping cleanly outward & slightly forward/down
    with mat_slot(body, "matte"):
        for side in (1, -1):
            for dz, tz, ty in ((0.024, 0.042, -0.025), (0.000, -0.010, -0.032), (-0.024, -0.056, -0.025)):
                b_w = V((head_c[0] + head_r[0] * 0.78) * side, head_c[1] - head_r[1] * 0.28, head_c[2] - 0.016 + dz)
                m_w = V((head_c[0] + head_r[0] * 0.78 + 0.095) * side, head_c[1] - head_r[1] * 0.28 + ty * 0.55, head_c[2] - 0.016 + (dz + tz) * 0.5)
                t_w = V((head_c[0] + head_r[0] * 0.78 + 0.190) * side, head_c[1] - head_r[1] * 0.28 + ty, head_c[2] - 0.016 + tz)
                catmull_tube(
                    body,
                    [b_w, m_w, t_w],
                    [(0.0052, 0.0052), (0.0036, 0.0036), (0.0014, 0.0014)],
                    segs=5,
                    samples=1,
                    pal_fn="ear_dk",
                    cap_start="ear_dk",
                    cap_end="ear_dk",
                )

    # --- lithe, arched Siamese panther torso, uniform sleek warm-cream coat ---
    body.tag = "body"
    segs = 16
    rows = [
        (-0.35, 0.49, 0.118, 0.124),
        (-0.23, 0.43, 0.164, 0.166),
        (-0.10, 0.445, 0.146, 0.144),
        (0.05, 0.470, 0.122, 0.120),
        (0.19, 0.480, 0.136, 0.134),
        (0.32, 0.460, 0.160, 0.154),
        (0.42, 0.450, 0.108, 0.108),
    ]
    yloft(body, rows, segs, lambda _k, _i: "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.32, 0.51), 0.116, 0.110, head_c, (1, 1, 1), "main", segs=12, head_r=head_r)
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere(V(0.108 * side, -0.22, 0.44), 0.074, 0.108, 0.098, "main", segs=10, rings=6)
            body.sphere(V(0.114 * side, 0.29, 0.455), 0.084, 0.118, 0.108, "main", segs=10, rings=6)

    # --- supple slender feline forelegs & hindlegs seated seamlessly into paws (zero ankle gaps!) ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere(V(0.110 * side, -0.24, 0.42), 0.068, 0.076, 0.076, "main", segs=8, rings=5)
        body.tag = tag
        sh = V(0.116 * side, -0.24, 0.42)
        el = V(0.124 * side, -0.175, 0.240)
        wr = V(0.116 * side, -0.242, 0.052)
        pw = V(0.116 * side, -0.262, 0.018)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh, el, wr, pw],
                [(0.066, 0.078), (0.048, 0.054), (0.036, 0.038), (0.034, 0.034)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(wr, 0.036, 0.038, 0.034, "main", segs=8, rings=4)
            arched_paw(body, 0.116 * side, -0.275, 0.0, 0.080, 0.116, 0.044, "main", pal_claw="nail", claw_count=3)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere(V(0.112 * side, 0.27, 0.435), 0.076, 0.088, 0.084, "main", segs=8, rings=5)
        body.tag = tag
        hp = V(0.118 * side, 0.27, 0.435)
        kn = V(0.128 * side, 0.175, 0.265)
        hk = V(0.118 * side, 0.315, 0.130)
        ak = V(0.116 * side, 0.250, 0.046)
        pw = V(0.116 * side, 0.235, 0.018)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hp, kn, hk, ak, pw],
                [(0.074, 0.092), (0.056, 0.066), (0.040, 0.046), (0.035, 0.038), (0.034, 0.034)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(ak, 0.035, 0.038, 0.034, "main", segs=8, rings=4)
            arched_paw(body, 0.116 * side, 0.222, 0.0, 0.082, 0.118, 0.044, "main", pal_claw="nail", claw_count=3)

    # --- long sweeping high cream feline tail ending in an aristocratic curl ---
    body.tag = "tail"
    base_pts = [V(0.0, 0.38, 0.455), V(0.0, 0.56, 0.405), V(0.0, 0.74, 0.495), V(0.0, 0.87, 0.655), V(0.0, 0.88, 0.835)]
    cc = V(0.0, 0.75, 0.875)
    spiral = []
    for a_deg, r in ((0, 0.135), (60, 0.120), (120, 0.104), (180, 0.088), (240, 0.072), (300, 0.056), (360, 0.044)):
        a = math.radians(a_deg)
        spiral.append(cc + V(0.0, r * math.cos(a), r * math.sin(a)))
    tail_pts = base_pts + spiral[1:]
    radii = [(0.054, 0.052), (0.046, 0.044), (0.040, 0.038), (0.036, 0.034), (0.034, 0.032)] + [(0.032 - 0.0018 * j, 0.030 - 0.0018 * j) for j in range(len(spiral) - 1)]
    catmull_tube(body, tail_pts, radii, segs=10, samples=2, pal_fn="main", cap_start="main", cap_end="tan")

    bones = [
        ("Root", None, (0.0, 0.02, 0.20), (0.0, 0.02, 0.45)),
        ("Body", "Root", (0.0, 0.02, 0.45), (0.0, -0.32, 0.51)),
        ("Head", "Body", (0.0, -0.32, 0.51), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.38, 0.455), (0.0, 0.87, 0.835)),
        ("Arm.L", "Root", (0.116, -0.24, 0.42), (0.116, -0.275, 0.03)),
        ("Arm.R", "Root", (-0.116, -0.24, 0.42), (-0.116, -0.275, 0.03)),
        ("Leg.L", "Root", (0.118, 0.27, 0.435), (0.116, 0.222, 0.03)),
        ("Leg.R", "Root", (-0.118, 0.27, 0.435), (-0.116, 0.222, 0.03)),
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
    # Plump pear-shaped golden-yellow Gen-1 Psyduck with 3 crisp jet-black crown tufts,
    # expressive wide flat pale-cream duck bill cleanly below Joe's chin, lively muscular arms
    # with 3-fingered hands raised toward temples, plump tapered tail, and sturdy webbed feet.
    head_c = (0.0, -0.055, 0.785)
    head_r = (0.200, 0.186, 0.174)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"nostril": "#4d3620", "bill_cream": "#f6eac4", "bill_rim": "#dcc794"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.72, 0.68),
        sculpt_segs=22,
        sculpt_rings=10,
    )

    def _psy_bill(c0: Vector):
        """Expressive wide, flat spatulate pale-cream Gen-1 duck bill tucked below Joe's chin."""
        # Stations: (t_frac, y_off, z_off, rx, rz_top, rz_bot)
        stations = (
            (0.00, 0.025, 0.006, 0.130, 0.040, 0.036),
            (0.20, -0.038, 0.004, 0.172, 0.044, 0.036),
            (0.45, -0.105, -0.002, 0.232, 0.042, 0.032),
            (0.70, -0.178, -0.008, 0.256, 0.038, 0.028),
            (0.88, -0.236, -0.008, 0.214, 0.030, 0.022),
            (0.97, -0.270, -0.004, 0.120, 0.020, 0.015),
        )
        n_b = 18
        rings = []
        for _t, dy, dz, rx, rzt, rzb in stations:
            ring = []
            for i in range(n_b):
                a = -math.pi / 2.0 + 2.0 * math.pi * i / n_b
                ca, sa = math.cos(a), math.sin(a)
                rz = rzt if sa >= 0.0 else rzb
                ring.append(V(c0.x + rx * ca, c0.y + dy, c0.z + dz + rz * sa))
            rings.append(ring)

        def _bpal(_k, i):
            if i in (0, 1, n_b - 1, n_b - 2):
                return "bill_rim"
            return "bill_cream"

        vr = body.loft(rings, _bpal, closed=True, cap_start="bill_cream")
        tip_c = V(c0.x, c0.y - 0.284, c0.z - 0.002)
        body.fan(vr[-1], tip_c, "bill_cream")

    def _duck_hand(wr: Vector, side: int):
        """Sculpted flattened duck palm + 3 distinct tapered fingers curving toward temples."""
        # Orient palm inward toward side of head without touching skull
        inward = V(-0.96 * side, -0.10, 0.24).normalized()
        fwd = V(-0.08 * side, -0.94, -0.32).normalized()
        palm_u = inward.cross(fwd).normalized()
        palm_v = fwd.cross(palm_u).normalized()
        palm_rings = [
            core.axis_ring(wr, palm_u, palm_v, 0.056, 0.038, 8),
            core.axis_ring(wr + inward * 0.034, palm_u, palm_v, 0.064, 0.040, 8),
            core.axis_ring(wr + inward * 0.066, palm_u, palm_v, 0.054, 0.032, 8),
        ]
        body.loft(palm_rings, "main", closed=True, cap_start="main", cap_end="main")
        # 3 distinct tapered fingers curving cleanly toward temples (outside skull radius)
        for f_off, f_len, f_rad in (
            (V(0.0, 0.032, 0.028), 0.052, 0.020),
            (V(0.0, -0.006, 0.038), 0.060, 0.022),
            (V(0.0, -0.040, 0.018), 0.050, 0.019),
        ):
            fb = wr + inward * 0.054 + f_off * 0.65
            fm = fb + inward * (f_len * 0.60) + V(0.0, f_off.y * 0.30, f_len * 0.18)
            ft = fb + inward * f_len + V(0.0, f_off.y * 0.45, f_len * 0.24)
            catmull_tube(
                body,
                [fb, fm, ft],
                [(f_rad, f_rad * 0.9), (f_rad * 0.82, f_rad * 0.75), (0.008, 0.008)],
                segs=6,
                samples=1,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )

    def _webbed_duck_foot(side: int):
        """Sturdy broad 3-toed webbed pale-cream duck foot grounded cleanly at z=0."""
        fx = 0.175 * side
        with mat_slot(body, "matte"):
            # Solid beveled heel/instep pad
            arched_paw(body, fx, -0.045, 0.0, 0.145, 0.155, 0.046, "bill_cream", pal_claw=None, claw_count=0)
            # 3 splayed rounded duck toes + beveled webbing between toes
            base = V(fx, -0.075, 0.020)
            fwd = V(0.06 * side, -1.0, 0.0).normalized()
            lat = V(side, 0.06 * side, 0.0).normalized()
            webbed_digits(
                body,
                base,
                fwd,
                lat,
                n=3,
                spread=0.46,
                length=0.165,
                r0=0.026,
                r1=0.018,
                pal="bill_cream",
                pal_web="bill_rim",
                pal_claw=None,
                web_t=0.22,
                web_th=0.016,
            )

    # --- Three crisp jet-black crown head hairs deeply rooted inside skull ---
    body.tag = "head"
    crown = V(0.0, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.72)
    with mat_slot(body, "matte"):
        for dx, tx, ty, h in ((-0.055, -0.135, 0.035, 0.195), (0.0, 0.005, 0.080, 0.235), (0.055, 0.135, 0.040, 0.195)):
            b = crown + V(dx * 0.35, 0.0, 0.0)
            t = crown + V(tx, ty, h)
            m = (b + t) * 0.5 + V(tx * 0.30, -0.02, 0.0)
            curved_blade(body, b, m, t, 0.038, 0.046, 0.020, "inner", "inner", up_hint=V(0, 1, 0))

    # --- Iconic WIDE flat pale-cream duck bill cleanly below Joe's chin (zero face clip!) ---
    bill_z = head_c[2] - head_r[2] * 0.84
    bill_y0 = head_c[1] - head_r[1] * 0.62
    with mat_slot(body, "matte"):
        body.sphere((0.0, bill_y0 + 0.038, bill_z + 0.010), 0.135, 0.082, 0.042, "bill_cream", segs=14, rings=6)
        _psy_bill(V(0.0, bill_y0, bill_z))
        # Crisp recessed dark-brown nostrils placed cleanly forward on upper bill surface
        for side in (1, -1):
            body.sphere((0.044 * side, bill_y0 - 0.105, bill_z + 0.035), 0.010, 0.016, 0.006, "nostril", segs=7, rings=4)

    # --- Plump pear-shaped golden-yellow duck body (22-seg smooth loft) ---
    body.tag = "body"
    segs = 22
    rows = [
        (0.085, 0.010, 0.230, 0.220),
        (0.140, 0.015, 0.320, 0.300),
        (0.220, 0.022, 0.378, 0.354),
        (0.310, 0.026, 0.392, 0.366),
        (0.400, 0.018, 0.362, 0.340),
        (0.490, 0.002, 0.302, 0.286),
        (0.575, -0.020, 0.230, 0.218),
        (0.655, -0.042, 0.165, 0.158),
    ]
    with mat_slot(body, "matte"):
        vloft(body, rows, segs, "main", cap_start="main", cap_end="main")
        neck_bridge(body, (0.0, -0.035, 0.625), 0.155, 0.145, head_c, (1, 1, 1), "main", segs=16, head_r=head_r)

    # --- Lively muscular yellow arms with 3-fingered hands raised toward temples ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        sh = V(0.235 * side, -0.015, 0.545)
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.114, 0.106, 0.102, "main", segs=10, rings=6)
        body.tag = tag
        el = V(0.410 * side, -0.045, 0.645)
        wr = V(0.310 * side, -0.055, 0.760)
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.096, 0.092, 0.088, "main", segs=10, rings=6)
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.094, 0.090), (0.084, 0.080), (0.064, 0.060)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            _duck_hand(wr, side)

    # --- Short stubby legs + sturdy webbed pale-cream duck feet ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        hp = V(0.156 * side, 0.012, 0.155)
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere(hp, 0.112, 0.108, 0.092, "main", segs=10, rings=6)
        body.tag = tag
        ak = V(0.175 * side, -0.025, 0.026)
        with mat_slot(body, "matte"):
            body.sphere(hp, 0.098, 0.098, 0.082, "main", segs=10, rings=6)
            body.limb([(hp, 0.084, 0.086), (ak, 0.058, 0.060)], "bill_rim", segs=10, cap_start="bill_rim", cap_end="bill_cream")
        _webbed_duck_foot(side)

    # --- Plump tapered golden-yellow duck tail ---
    body.tag = "tail"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [
                V(0.0, 0.245, 0.285),
                V(0.0, 0.365, 0.320),
                V(0.0, 0.465, 0.380),
                V(0.0, 0.530, 0.435),
            ],
            [(0.122, 0.114), (0.092, 0.086), (0.052, 0.048), (0.015, 0.015)],
            segs=10,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, 0.33)),
        ("Body", "Root", (0.0, 0.02, 0.33), (0.0, -0.035, 0.62)),
        ("Head", "Body", (0.0, -0.035, 0.62), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.245, 0.285), (0.0, 0.485, 0.41)),
        ("Arm.L", "Body", (0.235, -0.015, 0.545), (0.320, -0.055, 0.775)),
        ("Arm.R", "Body", (-0.235, -0.015, 0.545), (-0.320, -0.055, 0.775)),
        ("Leg.L", "Root", (0.156, 0.012, 0.155), (0.175, -0.10, 0.02)),
        ("Leg.R", "Root", (-0.156, 0.012, 0.155), (-0.175, -0.10, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #055 Golduck
# --------------------------------------------------------------------------------------
def build_golduck(spec: dict):
    # Sleek, athletic deep-cobalt Gen-1 Golduck: swept-back 4-spike blue crown crest,
    # glowing beveled faceted crimson forehead jewel, sculpted pale-cream duck bill below chin,
    # broad hydrodynamic chest, muscular bent swimmer arms with 3-clawed webbed blue-cream hands,
    # strong bent legs with webbed cream-accented feet, and sweeping muscular swimmer tail.
    head_c = (0.0, -0.18, 0.96)
    head_r = (0.160, 0.150, 0.146)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "nail": "#f8f1dc",
            "web_cream": "#ebe1be",
            "bill_hi": "#f7e7b8",
            "bill_sh": "#d9bd78",
            "nostril": "#5e492c",
            "gem_hi": "#ff5a5e",
            "gem_dk": "#8e151d",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.70),
        sculpt_segs=18,
        sculpt_rings=10,
    )

    def _swept_fin(base, mid, tip, w_base, w_mid, th_base, th_mid, pal_top, pal_bot, up_hint):
        b, m, t = Vector(base), Vector(mid), Vector(tip)
        ctrl = m * 2.0 - (b + t) * 0.5
        ts = (0.0, 0.22, 0.46, 0.70, 0.90, 1.0)
        pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in ts]
        ws = [w_base, w_base * 0.55 + w_mid * 0.50, w_mid, w_mid * 0.72, w_mid * 0.32, 0.004]
        ths = [th_base, th_base * 0.88, th_mid, th_mid * 0.68, th_mid * 0.36, 0.003]
        rings = []
        for idx_p, p in enumerate(pts):
            tan = pts[min(idx_p + 1, len(pts) - 1)] - pts[max(idx_p - 1, 0)]
            u, v = core.ortho_frame(tan, up_hint)
            hw, ht = ws[idx_p] * 0.5, ths[idx_p] * 0.5
            rings.append([
                p + u * hw,
                p + u * (hw * 0.35) + v * ht,
                p - u * (hw * 0.35) + v * ht,
                p - u * hw,
                p - u * (hw * 0.35) - v * (ht * 0.72),
                p + u * (hw * 0.35) - v * (ht * 0.72),
            ])
        vr = body.loft(rings[:-1], lambda _k, idx_f: pal_top if idx_f in (0, 1, 2) else pal_bot, closed=True, cap_start=pal_bot)
        tan_end = (t - pts[-2]).normalized()
        body.fan(vr[-1], t + tan_end * 0.008, pal_top)

    def _clawed_web_hand(wrist_p, fwd, side_v, pal_f, pal_w, pal_cl):
        wp = Vector(wrist_p)
        F = Vector(fwd).normalized()
        S = Vector(side_v).normalized()
        U = F.cross(S).normalized()
        # Roll palm slightly so webbed blue-and-cream hand reads cleanly from front & 3/4
        S_r = (S * 0.90 + U * 0.44).normalized()
        U_r = F.cross(S_r).normalized()
        palm_c = wp + F * 0.022
        body.sphere(palm_c, 0.048, 0.050, 0.036, pal_f, segs=10, rings=5)
        bases, mids = [], []
        for j in range(3):
            f = -1.0 + j
            d = (F * math.cos(0.46 * f) + S_r * math.sin(0.46 * f) - U_r * 0.06).normalized()
            ln = 0.145 * (1.0 - 0.10 * abs(f))
            b_d = palm_c + d * 0.020
            m_d = palm_c + d * (ln * 0.55) - U_r * 0.006
            t_d = palm_c + d * ln - U_r * 0.018
            catmull_tube(
                body,
                [b_d, m_d, t_d],
                [(0.020, 0.016), (0.016, 0.013), (0.010, 0.009)],
                segs=7,
                samples=2,
                pal_fn=pal_f,
                cap_start=pal_f,
                cap_end=pal_f,
                up_hint=U_r,
            )
            with mat_slot(body, "gloss"):
                body.cone(t_d - d * 0.005, t_d + (d - U_r * 0.22).normalized() * 0.052, 0.012, pal_cl, segs=6, r_tip=0.002)
            bases.append(b_d + d * 0.016)
            mids.append(palm_c + d * (ln * 0.80) - U_r * 0.008)
        for j in range(2):
            body.bevel_plate([bases[j], mids[j], mids[j + 1], bases[j + 1]], U_r * 0.013, pal_w, pal_w, pal_w, bevel=0.14)

    def _sculpted_duck_bill(c0, length, w0, w1, th_top, th_bot, droop):
        c0 = Vector(c0)
        stations = [
            (0.00, w0 * 0.92, th_top * 0.95, th_bot * 0.90, 0.000),
            (0.22, w0 * 1.04, th_top * 1.05, th_bot * 1.00, droop * 0.10),
            (0.48, w1, th_top * 0.92, th_bot * 0.92, droop * 0.34),
            (0.74, w1 * 0.84, th_top * 0.70, th_bot * 0.72, droop * 0.66),
            (0.92, w1 * 0.46, th_top * 0.44, th_bot * 0.46, droop * 0.90),
            (1.00, 0.018, th_top * 0.22, th_bot * 0.22, droop),
        ]
        n_b = 14
        rings_b = []
        for t, rx_b, tz_u, tz_l, dz_b in stations:
            cy_b = c0.y - length * t
            cz_b = c0.z - dz_b
            ring_b = []
            for i in range(n_b):
                a = -math.pi * 0.5 + 2.0 * math.pi * i / n_b
                sa = math.sin(a)
                ca = math.cos(a)
                # Subtle arched culmen ridge along top center
                ridge = (0.008 * (1.0 - t * 0.75) * max(0.0, sa) ** 3)
                rz_local = tz_u if sa >= 0 else tz_l
                ring_b.append(V(c0.x + rx_b * ca, cy_b, cz_b + rz_local * sa + ridge))
            rings_b.append(ring_b)
        body.loft(
            rings_b,
            lambda _k, idx_b: "bill_sh" if idx_b in (0, 1, n_b - 2, n_b - 1) else "bill_hi",
            closed=True,
            cap_start="bill_hi",
            cap_end="bill_hi",
        )

    body.tag = "head"
    # Swept-back 4-spike cobalt crown crest deeply seated inside skull (flowing backward, NOT vertical forks!)
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Upper inner swept crest fin
            _swept_fin(
                V(0.036 * side, head_c[1] - 0.010, head_c[2] + 0.058),
                V(0.056 * side, head_c[1] + 0.130, head_c[2] + 0.175),
                V(0.072 * side, head_c[1] + 0.295, head_c[2] + 0.228),
                0.054,
                0.066,
                0.036,
                0.028,
                "main",
                "dark",
                up_hint=V(0.28 * side, -0.58, 0.76),
            )
            # Lower outer swept temple fin
            _swept_fin(
                V(0.068 * side, head_c[1] + 0.008, head_c[2] + 0.022),
                V(0.148 * side, head_c[1] + 0.125, head_c[2] + 0.098),
                V(0.212 * side, head_c[1] + 0.268, head_c[2] + 0.142),
                0.048,
                0.058,
                0.032,
                0.024,
                "main",
                "dark",
                up_hint=V(0.14 * side, -0.52, 0.84),
            )

    # Glowing beveled faceted crimson forehead jewel cleanly centered above Joe's brow (zero clip!)
    p_gem, n_gem = sphere_dir(head_c, head_r, 53.0, 0.0, 0.0)
    u_g = V(1.0, 0.0, 0.0)
    v_g = n_gem.cross(u_g).normalized()
    with mat_slot(body, "matte"):
        bez_pts = [p_gem - n_gem * 0.007 + u_g * (0.033 * math.cos(a)) + v_g * (0.041 * math.sin(a)) for a in [2 * math.pi * k / 8 for k in range(8)]]
        body.bevel_plate(bez_pts, n_gem * 0.011, "dark", "dark", "dark", bevel=0.22)
    with mat_slot(body, "gloss"):
        gem_pts = [p_gem + n_gem * 0.002 + u_g * (0.025 * math.cos(a)) + v_g * (0.033 * math.sin(a)) for a in [2 * math.pi * k / 8 for k in range(8)]]
        body.bevel_plate(gem_pts, n_gem * 0.014, "gem", "gem_hi", "gem_dk", bevel=0.44)

    # Sleek sculpted 3D pale-cream duck bill tucked cleanly below Joe's chin (zero face clip)
    bill_z = head_c[2] - head_r[2] * 0.78
    bill_y0 = head_c[1] - head_r[1] * 0.36
    with mat_slot(body, "matte"):
        body.sphere((0.0, bill_y0 + 0.015, bill_z + 0.002), 0.076, 0.056, 0.028, "bill_hi", segs=12, rings=6)
        _sculpted_duck_bill((0.0, bill_y0 - 0.008, bill_z), 0.195, 0.074, 0.088, 0.028, 0.018, 0.030)
        for side in (1, -1):
            body.sphere((0.022 * side, bill_y0 - 0.074, bill_z + 0.022), 0.007, 0.013, 0.004, "nostril", segs=6, rings=3)

    # --- Broad hydrodynamic cobalt-blue kappa torso (strict L/R symmetry) ---
    body.tag = "body"
    segs = 20
    rows = [
        (0.37, 0.068, 0.160, 0.128),
        (0.45, 0.044, 0.154, 0.124),
        (0.53, 0.008, 0.168, 0.130),
        (0.61, -0.034, 0.196, 0.142),
        (0.69, -0.076, 0.214, 0.148),
        (0.76, -0.110, 0.206, 0.142),
        (0.82, -0.138, 0.158, 0.116),
        (0.88, -0.160, 0.112, 0.092),
    ]
    with mat_slot(body, "matte"):
        vloft(body, rows, segs, lambda _k, _i: "main", cap_start="main", cap_end="main")
        neck_bridge(body, (0.0, -0.152, 0.85), 0.110, 0.092, head_c, (1, 1, 1), "main", segs=14, head_r=head_r)
        for side in (1, -1):
            # Sculpted swimmer pectoral slabs, flaring lats, traps & broad deltoid sockets
            body.sphere(V(0.082 * side, -0.145, 0.708), 0.106, 0.062, 0.076, "main", segs=10, rings=6)
            body.sphere(V(0.145 * side, -0.055, 0.635), 0.082, 0.056, 0.072, "main", segs=8, rings=5)
            body.sphere(V(0.198 * side, -0.092, 0.728), 0.090, 0.084, 0.082, "main", segs=10, rings=6)
            body.sphere(V(0.074 * side, -0.125, 0.815), 0.078, 0.068, 0.064, "main", segs=8, rings=5)

    # --- Strong bent swimmer legs with webbed cream-accented feet ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere(V(0.124 * side, 0.050, 0.43), 0.104, 0.100, 0.096, "main", segs=10, rings=5)
        body.tag = tag
        hp = V(0.128 * side, 0.052, 0.43)
        kn = V(0.150 * side, -0.102, 0.270)
        cf = V(0.142 * side, 0.015, 0.150)
        an = V(0.140 * side, 0.012, 0.052)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hp, kn, cf, an],
                [(0.108, 0.112), (0.082, 0.084), (0.072, 0.072), (0.050, 0.050)],
                segs=12,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(kn + V(0.0, -0.012, 0.008), 0.078, 0.076, 0.074, "main", segs=9, rings=5)
            body.sphere(an, 0.054, 0.056, 0.042, "main", segs=9, rings=5)
            body.sphere(V(0.140 * side, -0.036, 0.028), 0.074, 0.092, 0.030, "main", segs=10, rings=5)
            webbed_digits(
                body,
                V(0.140 * side, -0.086, 0.024),
                V(0, -1, 0),
                V(side, 0, 0),
                3,
                0.56,
                0.205,
                0.026,
                0.015,
                "main",
                "web_cream",
                "nail",
                claw_len=0.054,
                web_t=0.40,
                web_th=0.013,
            )

    # --- Muscular bent swimmer arms ending in 3-clawed webbed blue-and-cream hands ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh_in = V(0.145 * side, -0.086, 0.725)
        sh = V(0.210 * side, -0.094, 0.728)
        bi = V(0.285 * side, -0.072, 0.648)
        el = V(0.322 * side, -0.082, 0.558)
        fa = V(0.296 * side, -0.204, 0.552)
        wr = V(0.252 * side, -0.326, 0.564)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_in, sh, bi, el, fa, wr],
                [(0.076, 0.074), (0.084, 0.082), (0.074, 0.072), (0.058, 0.056), (0.072, 0.064), (0.046, 0.042)],
                segs=12,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(bi + V(0.0, -0.016, 0.010), 0.066, 0.062, 0.062, "main", segs=9, rings=5)
            body.sphere(el, 0.060, 0.058, 0.058, "main", segs=9, rings=5)
            fwd = (wr - fa).normalized()
            _clawed_web_hand(wr, fwd, V(side, 0.16, 0.0), "main", "web_cream", "nail")

    # --- Sweeping muscular blue swimmer tail ---
    body.tag = "tail"
    tail_pts = [
        V(0.0, 0.04, 0.42),
        V(0.0, 0.25, 0.34),
        V(0.0, 0.50, 0.36),
        V(0.0, 0.74, 0.49),
        V(0.0, 0.92, 0.72),
    ]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            tail_pts,
            [(0.132, 0.148), (0.102, 0.126), (0.068, 0.098), (0.036, 0.068), (0.012, 0.028)],
            segs=14,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    bones = [
        ("Root", None, (0.0, 0.05, 0.22), (0.0, 0.05, 0.43)),
        ("Body", "Root", (0.0, 0.05, 0.43), (0.0, -0.15, 0.85)),
        ("Head", "Body", (0.0, -0.15, 0.85), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.06, 0.42), (0.0, 0.92, 0.72)),
        ("Arm.L", "Body", (0.210, -0.094, 0.728), (0.252, -0.38, 0.55)),
        ("Arm.R", "Body", (-0.210, -0.094, 0.728), (-0.252, -0.38, 0.55)),
        ("Leg.L", "Root", (0.136, 0.052, 0.43), (0.152, -0.09, 0.03)),
        ("Leg.R", "Root", (-0.136, 0.052, 0.43), (-0.152, -0.09, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_venomoth(spec: dict):
    # Graceful high-detail Gen-1 Venomoth: plump fuzzy banded lavender thorax & abdomen,
    # 3 soft powdery-lavender feathered head plumes, HUGE wide lush scalloped powdery-lavender wings
    # with clean flush violet pattern bands & eye-spots, and cute tiny tucked moth feet.
    head_c = (0.0, -0.13, 0.71)
    head_r = (0.150, 0.140, 0.136)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "crest": "#b39ed6",
            "vein": "#735a9a",
            "band": "#9c85c4",
            "wing_mid": "#d4c8ec",
            "wing_hi": "#ece6f9",
            "wing_dk": "#876fb0",
            "spot": "#f3effc",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="crest",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=16,
        sculpt_rings=9,
    )
    body.tag = "head"
    # Soft 3-plume powdery-lavender head crest (tapered rounded plumes, NOT spiky needles)
    with mat_slot(body, "matte"):
        plume_specs = (
            (0.0, 0.0, 0.090, 0.25, 0.042, 0.025),
            (0.048, 0.155, 0.070, 0.20, 0.036, 0.021),
            (-0.048, -0.155, 0.070, 0.20, 0.036, 0.021),
        )
        for bx, tx, ty, th, rx_p, ry_p in plume_specs:
            p0 = V(bx, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.45)
            p1 = V((bx + tx) * 0.48, head_c[1] + 0.020 + ty * 0.42, head_c[2] + head_r[2] * 0.72 + th * 0.58)
            p2 = V(tx, head_c[1] + 0.025 + ty, head_c[2] + head_r[2] * 0.72 + th)
            catmull_tube(
                body,
                [p0, p1, p2],
                [(rx_p * 0.88, ry_p * 0.88), (rx_p * 1.15, ry_p * 1.05), (rx_p * 0.28, ry_p * 0.30)],
                segs=10,
                samples=3,
                pal_fn=lambda k, total: "wing_mid" if k >= total - 2 else "crest",
                cap_start="crest",
                cap_end="wing_mid",
                up_hint=V(0, -1, 0),
            )

    # Plump fuzzy banded purple moth thorax + tapered abdomen (16-seg crisp facets)
    body.tag = "body"
    segs = 16
    rows = [
        (0.24, 0.14, 0.048, 0.044),
        (0.30, 0.12, 0.108, 0.100),
        (0.37, 0.09, 0.152, 0.140),
        (0.45, 0.05, 0.176, 0.162),
        (0.53, 0.02, 0.186, 0.168),
        (0.61, -0.01, 0.170, 0.154),
        (0.67, -0.05, 0.136, 0.124),
        (0.71, -0.08, 0.098, 0.090),
    ]
    with mat_slot(body, "matte"):
        vloft(body, rows, segs, lambda k, _i: "vein" if k in (1, 3, 5) else "crest", cap_start="vein", cap_end="crest")
        body.sphere((0.0, -0.095, 0.600), 0.108, 0.090, 0.040, "crest", segs=12, rings=5)
    neck_bridge(body, (0.0, -0.08, 0.69), 0.098, 0.090, head_c, (1, 1, 1), "crest", segs=12, head_r=head_r)

    # Cute tiny tucked moth legs beneath thorax (2 neat pairs)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            for dy_l, dz_l, r_l in ((0.0, 0.0, 0.022), (0.055, -0.065, 0.019)):
                catmull_tube(
                    body,
                    [
                        V(0.082 * side, -0.05 + dy_l, 0.45 + dz_l),
                        V(0.105 * side, -0.12 + dy_l, 0.39 + dz_l),
                        V(0.072 * side, -0.16 + dy_l, 0.34 + dz_l),
                    ],
                    [(r_l * 1.15, r_l), (r_l * 0.90, r_l * 0.85), (r_l * 0.55, r_l * 0.55)],
                    segs=7,
                    samples=2,
                    pal_fn="vein",
                    cap_start="vein",
                    cap_end="crest",
                )

    def _moth_wing_mesh(side: int, root_pt: Vector, perim_pts: list[Vector], band_fn, thick_root: float = 0.014, thick_tip: float = 0.005):
        """Build a watertight multi-ring faceted moth wing shell with symmetric front/back patterns."""
        pts = [V(p.x * side, p.y, p.z) for p in perim_pts]
        if side < 0:
            pts = pts[::-1]
        n = len(pts)
        r_fracs = (0.14, 0.34, 0.54, 0.74, 0.90, 1.00)
        n_rad = len(r_fracs)
        r_root = V(root_pt.x * side, root_pt.y, root_pt.z)

        f_rings, b_rings = [], []
        for k, u in enumerate(r_fracs):
            half_t = thick_root + (thick_tip - thick_root) * (u ** 0.8)
            f_row, b_row = [], []
            for i in range(n):
                p_out = pts[i]
                mid = r_root.lerp(p_out, u)
                nrm = V(0.0, -1.0, 0.0)
                if k == n_rad - 1:
                    f_row.append(mid + nrm * (half_t * 0.35))
                    b_row.append(mid - nrm * (half_t * 0.35))
                else:
                    f_row.append(mid + nrm * half_t)
                    b_row.append(mid - nrm * half_t)
            f_rings.append(f_row)
            b_rings.append(b_row)

        f_verts = [[body.vert(p) for p in row] for row in f_rings]
        b_verts = [[body.vert(p) for p in row] for row in b_rings]
        f_ctr = body.vert(r_root + V(0.0, -thick_root, 0.0))
        b_ctr = body.vert(r_root + V(0.0, thick_root, 0.0))

        for i in range(n):
            j = (i + 1) % n
            idx_orig = (n - 1 - i) if side < 0 else i
            p0 = band_fn(0, idx_orig)
            body.face((f_ctr, f_verts[0][i], f_verts[0][j]), p0)
            body.face((b_verts[0][j], b_verts[0][i], b_ctr), p0)

        for k in range(n_rad - 1):
            for i in range(n):
                j = (i + 1) % n
                idx_orig = (n - 1 - i) if side < 0 else i
                pk = band_fn(k + 1, idx_orig)
                body.face((f_verts[k][i], f_verts[k + 1][i], f_verts[k + 1][j], f_verts[k][j]), pk)
                body.face((b_verts[k][j], b_verts[k + 1][j], b_verts[k + 1][i], b_verts[k][i]), pk)

        for i in range(n):
            j = (i + 1) % n
            idx_orig = (n - 1 - i) if side < 0 else i
            pr = band_fn(n_rad, idx_orig)
            body.face((f_verts[-1][i], b_verts[-1][i], b_verts[-1][j], f_verts[-1][j]), pr)

    def _wing_spot(side: int, cx: float, cy: float, cz: float, rx: float, rz: float, nrm_y: float = 0.24):
        """Thin flush two-ring faceted eye-spot cleanly proud of planar wing surface."""
        c = V(cx * side, cy, cz)
        n_v = V(-nrm_y * side, -1.0, 0.0).normalized()
        u_v, v_v = core.ortho_frame(n_v, V(0, 0, 1))
        for r_sc, th_sc, pk in ((1.0, 0.020, "band"), (0.56, 0.024, "wing_hi")):
            ring_f = core.axis_ring(c + n_v * (th_sc * 0.5), u_v, v_v, rx * r_sc, rz * r_sc, 10)
            ring_b = core.axis_ring(c - n_v * (th_sc * 0.5), u_v, v_v, rx * r_sc, rz * r_sc, 10)
            if side < 0:
                ring_f = ring_f[::-1]
                ring_b = ring_b[::-1]
            vf = [body.vert(p) for p in ring_f]
            vb = [body.vert(p) for p in ring_b]
            cf = body.vert(c + n_v * (th_sc * 0.65))
            cb = body.vert(c - n_v * (th_sc * 0.65))
            for idx_s in range(10):
                jn = (idx_s + 1) % 10
                body.face((vf[idx_s], vf[jn], cf), pk)
                body.face((vb[jn], vb[idx_s], cb), pk)
                body.face((vf[idx_s], vb[idx_s], vb[jn], vf[jn]), pk)

    # HUGE wide lush scalloped powdery-lavender moth wings with integrated pattern bands & eye-spots
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.115 * side, 0.02, 0.56), 0.072, 0.064, 0.076, "crest", segs=10, rings=6)
        body.tag = tag
        with mat_slot(body, "matte"):
            fw_perim = [
                V(0.07, 0.02, 0.62),
                V(0.24, 0.07, 0.81),
                V(0.46, 0.12, 0.97),
                V(0.68, 0.18, 1.05),
                V(0.85, 0.22, 1.04),
                V(0.92, 0.23, 0.95),
                V(0.91, 0.23, 0.83),
                V(0.85, 0.21, 0.73),
                V(0.84, 0.21, 0.65),
                V(0.75, 0.19, 0.58),
                V(0.69, 0.17, 0.53),
                V(0.54, 0.14, 0.50),
                V(0.35, 0.09, 0.48),
                V(0.15, 0.04, 0.49),
                V(0.07, 0.02, 0.52),
            ]

            def fw_band(k, i):
                if k == 6:
                    return "wing_dk" if 4 <= i <= 11 else "band"
                if k == 5 and 4 <= i <= 11:
                    return "band"
                if k == 3 and 2 <= i <= 12:
                    return "band"
                if k == 1 and 2 <= i <= 12:
                    return "wing_hi"
                return "wing_mid"

            _moth_wing_mesh(side, V(0.08, 0.02, 0.56), fw_perim, fw_band, thick_root=0.014, thick_tip=0.005)
            for sx_p, sy_p, sz_p, rx_p, rz_p in (
                (0.64, 0.165, 0.90, 0.078, 0.058),
                (0.65, 0.165, 0.70, 0.070, 0.050),
                (0.43, 0.110, 0.62, 0.060, 0.044),
            ):
                _wing_spot(side, sx_p, sy_p, sz_p, rx_p, rz_p)

            hw_perim = [
                V(0.07, 0.045, 0.52),
                V(0.40, 0.125, 0.55),
                V(0.64, 0.185, 0.50),
                V(0.68, 0.195, 0.42),
                V(0.60, 0.175, 0.36),
                V(0.62, 0.180, 0.29),
                V(0.50, 0.150, 0.24),
                V(0.42, 0.130, 0.25),
                V(0.35, 0.110, 0.22),
                V(0.22, 0.080, 0.28),
                V(0.10, 0.050, 0.36),
                V(0.07, 0.045, 0.43),
            ]

            def hw_band(k, i):
                if k == 6:
                    return "wing_dk" if 2 <= i <= 9 else "band"
                if k == 5 and 2 <= i <= 9:
                    return "band"
                if k == 3 and 2 <= i <= 9:
                    return "band"
                if k == 1:
                    return "wing_hi"
                return "wing_mid"

            _moth_wing_mesh(side, V(0.08, 0.045, 0.44), hw_perim, hw_band, thick_root=0.013, thick_tip=0.005)
            for sx_p, sy_p, sz_p, rx_p, rz_p in (
                (0.44, 0.130, 0.39, 0.064, 0.048),
                (0.27, 0.088, 0.37, 0.048, 0.036),
            ):
                _wing_spot(side, sx_p, sy_p, sz_p, rx_p, rz_p)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.50)),
        ("Body", "Root", (0.0, 0.0, 0.50), (0.0, -0.07, 0.67)),
        ("Head", "Body", (0.0, -0.07, 0.67), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.08, 0.40), (0.0, 0.14, 0.26)),
        ("Arm.L", "Body", (0.115, 0.02, 0.56), (0.85, 0.20, 0.88)),
        ("Arm.R", "Body", (-0.115, 0.02, 0.56), (-0.85, 0.20, 0.88)),
        ("Leg.L", "Root", (0.082, -0.05, 0.42), (0.075, -0.16, 0.32)),
        ("Leg.R", "Root", (-0.082, -0.05, 0.42), (-0.075, -0.16, 0.32)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.18)


def build_venonat(spec: dict):
    flush_c = (0.0, -0.018, 0.375)
    flush_r = (0.322, 0.295, 0.305)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "fur_lt": "#7b5eb8",
            "fur_dk": "#42296e",
            "tan": "#8e5854",
            "foot_dk": "#6b3c39",
            "lav": "#dfd4f6",
            "ant": "#eae8f6",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.72, 0.68),
        flush_tag="body",
        flush_protrude=0.015,
    )

    def _plush_tuft(base: Vector, tip: Vector, r_base: float, pal_base: str, pal_tip: str, curve_vec: Vector = V(0.0, 0.0, 0.0), segs_t: int = 8):
        """Soft, broad, swept-back overlapping rounded fur lock (plush fur, zero bumpy knobs!)."""
        mid1 = base.lerp(tip, 0.42) + curve_vec * 0.55
        mid2 = base.lerp(tip, 0.78) + curve_vec
        pts = [base, mid1, mid2, tip]
        rads = [r_base, r_base * 0.82, r_base * 0.52, r_base * 0.22]
        rings_t = []
        for idx, (p, rr) in enumerate(zip(pts, rads)):
            tan = pts[min(idx + 1, 3)] - pts[max(idx - 1, 0)]
            u, v = core.ortho_frame(tan, V(0.0, 0.0, 1.0))
            rings_t.append([p + u * (rr * math.cos(2.0 * math.pi * i / segs_t)) + v * (rr * math.sin(2.0 * math.pi * i / segs_t)) for i in range(segs_t)])
        vr = body.loft(rings_t, lambda k, _i: pal_base if k == 0 else pal_tip, cap_start=pal_base, cap_end=None)
        tan_end = (tip - mid2).normalized()
        body.fan(vr[-1], tip + tan_end * (r_base * 0.14), pal_tip)

    body.tag = "body"
    bc = V(0.0, 0.005, 0.375)
    with mat_slot(body, "matte"):
        # Plush faceted violet furball core
        body.sphere(bc, 0.335, 0.308, 0.315, "main", segs=18, rings=12)

        # Broad swept overlapping polygonal fur locks giving plush Gen-1 shaggy furball silhouette
        tuft_specs = [
            # (base_off, tip_off, r_base, pal_base, pal_tip, curve_off, sym_x)
            # Crown ruff locks sweeping up-back
            ((0.0, -0.02, 0.245), (0.0, 0.10, 0.365), 0.135, "main", "fur_lt", (0.0, 0.04, 0.04), False),
            ((0.125, -0.02, 0.215), (0.215, 0.08, 0.325), 0.125, "main", "fur_lt", (0.02, 0.04, 0.03), True),
            # Upper-side & cheek fur ruffs framing the face silhouette cleanly
            ((0.215, -0.05, 0.135), (0.335, 0.05, 0.210), 0.130, "main", "fur_lt", (0.02, 0.04, 0.03), True),
            ((0.245, -0.06, 0.005), (0.375, 0.05, 0.055), 0.136, "main", "main", (0.02, 0.05, 0.02), True),
            ((0.220, -0.05, -0.125), (0.335, 0.06, -0.105), 0.128, "fur_dk", "main", (0.02, 0.04, 0.01), True),
            ((0.140, -0.06, -0.210), (0.225, 0.04, -0.225), 0.115, "fur_dk", "fur_dk", (0.02, 0.03, 0.0), True),
            # Cheek fluff framing the jaw cleanly
            ((0.205, -0.155, -0.010), (0.295, -0.095, 0.050), 0.108, "main", "fur_lt", (0.02, 0.04, 0.02), True),
            # Swept back fur layers (low profile, lush overlap, no round grape bumps)
            ((0.135, 0.175, 0.155), (0.210, 0.275, 0.235), 0.128, "main", "fur_lt", (0.01, 0.03, 0.04), True),
            ((0.165, 0.195, 0.005), (0.245, 0.305, 0.065), 0.132, "main", "main", (0.01, 0.03, 0.03), True),
            ((0.125, 0.190, -0.135), (0.195, 0.285, -0.115), 0.124, "fur_dk", "fur_dk", (0.01, 0.03, 0.02), True),
            ((0.0, 0.190, 0.175), (0.0, 0.290, 0.265), 0.135, "main", "fur_lt", (0.0, 0.03, 0.04), False),
            ((0.0, 0.220, 0.025), (0.0, 0.335, 0.095), 0.140, "main", "main", (0.0, 0.03, 0.03), False),
            ((0.0, 0.210, -0.125), (0.0, 0.315, -0.095), 0.130, "fur_dk", "fur_dk", (0.0, 0.03, 0.02), False),
        ]
        for (bx, by, bz), (tx, ty, tz), r_b, pb, pt, (cx, cy, cz), sym in tuft_specs:
            sides = (1, -1) if sym else (0,)
            for s in sides:
                _plush_tuft(
                    bc + V(bx * s, by, bz),
                    bc + V(tx * s, ty, tz),
                    r_b,
                    pb,
                    pt,
                    curve_vec=V(cx * s, cy, cz),
                    segs_t=8,
                )

    # Bold curved glossy white-silver antennae deeply seated into skull
    body.tag = "body"
    for side in (1, -1):
        base_c = V(0.088 * side, -0.020, 0.545)
        with mat_slot(body, "matte"):
            body.sphere(V(0.100 * side, -0.010, 0.655), 0.056, 0.054, 0.042, "fur_lt", segs=9, rings=5)
        a_pts = [
            base_c,
            V(0.132 * side, -0.015, 0.735),
            V(0.195 * side, 0.020, 0.880),
            V(0.252 * side, 0.095, 1.005),
        ]
        with mat_slot(body, "gloss"):
            catmull_tube(
                body,
                a_pts,
                [(0.044, 0.040), (0.036, 0.033), (0.028, 0.026), (0.017, 0.017)],
                segs=10,
                samples=3,
                pal_fn=lambda k, total: "ant" if k < total // 2 else "hi",
                cap_start="ant",
                cap_end="hi",
            )
            for seg_pt, sr in ((a_pts[1], 0.039), (a_pts[2], 0.031)):
                body.sphere(seg_pt, sr, sr, sr * 0.82, "ant", segs=9, rings=5)
            body.sphere(a_pts[-1], 0.019, 0.019, 0.022, "hi", segs=8, rings=4)

    # Cute stubby rounded pale-violet mittens tucked cleanly below Joe's chin
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh_c = V(0.155 * side, -0.155, 0.205)
        hc = V(0.148 * side, -0.268, 0.188)
        with mat_slot(body, "matte"):
            body.limb(
                [(sh_c, 0.046, 0.046), (hc, 0.050, 0.048)],
                "lav",
                segs=10,
                cap_start="main",
                cap_end="lav",
            )
            body.sphere(hc, 0.054, 0.058, 0.048, "lav", segs=10, rings=6)
            # Smooth rounded thumb lobe (zero spiky cones!)
            body.sphere(hc + V(-0.028 * side, -0.012, 0.024), 0.025, 0.026, 0.024, "hi", segs=8, rings=5)

    # Chunky dark-maroon oval feet solidly planted at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.152 * side, -0.015, 0.165), 0.064, 0.064),
                    ((0.152 * side, -0.035, 0.056), 0.058, 0.058),
                ],
                "tan",
                segs=10,
                cap_start="tan",
                cap_end="tan",
            )
            body.sphere(V(0.152 * side, -0.058, 0.056), 0.102, 0.162, 0.056, "tan", segs=12, rings=6)
            for tx_off in (-0.034, 0.034):
                body.sphere(V((0.152 + tx_off) * side, -0.182, 0.038), 0.036, 0.042, 0.034, "foot_dk", segs=8, rings=4)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.27)),
        ("Body", "Root", (0.0, 0.0, 0.27), (0.0, -0.01, 0.56)),
        ("Head", "Body", (0.0, -0.01, 0.56), (0.0, 0.08, 0.88)),
        ("Tail", "Body", (0.0, 0.25, 0.24), (0.0, 0.34, 0.22)),
        ("Arm.L", "Body", (0.155, -0.155, 0.205), (0.148, -0.268, 0.188)),
        ("Arm.R", "Body", (-0.155, -0.155, 0.205), (-0.148, -0.268, 0.188)),
        ("Leg.L", "Root", (0.152, -0.02, 0.12), (0.152, -0.058, 0.02)),
        ("Leg.R", "Root", (-0.152, -0.02, 0.12), (-0.152, -0.058, 0.02)),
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
    flush_c = (0.0, 0.0, 0.390)
    flush_r = (0.194, 0.188, 0.178)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "main": "#b57242",
            "hi": "#cf8b58",
            "dark": "#87502a",
            "dirt_dk": "#544134",
            "dirt_mid": "#735b49",
            "pebble": "#96877a",
            "pebble_lt": "#b8aaa0",
            "rock_dk": "#63574e",
            "nose": "#f27a94",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.82, 0.76),
        flush_tag="body",
        flush_protrude=0.011,
    )

    def _add_faceted_stone(cx: float, cy: float, cz: float, rx: float, ry: float, rz: float, yaw: float, tilt: float, pal_stone: str, seed_k: int):
        """Sculpt an angular beveled granite rock or dirt clod anchored into the ground."""
        rot = Euler((tilt, 0.25 * math.sin(seed_k), yaw), "XYZ").to_matrix()
        rnd = random.Random(seed_k)
        segs_s = 6
        angs = [2.0 * math.pi * i / segs_s + rnd.uniform(-0.14, 0.14) for i in range(segs_s)]
        rad_jit = [rnd.uniform(0.86, 1.16) for _ in range(segs_s)]
        rings_s = []
        for z_f, sc_r in ((-0.45, 1.05), (0.10, 1.00), (0.58, 0.74)):
            ring = []
            for i, a in enumerate(angs):
                local = V(rx * sc_r * rad_jit[i] * math.cos(a), ry * sc_r * rad_jit[i] * math.sin(a), rz * z_f)
                wp = V(cx, cy, cz) + (rot @ local)
                wp.z = max(0.0, wp.z)
                ring.append(wp)
            rings_s.append(ring)
        body.loft(rings_s, pal_stone, closed=True, cap_start=pal_stone, cap_end=pal_stone)

    def _build_faceted_mole_dome(tag: str, cx: float, cy: float, rx: float, ry: float, h_cyl: float, h_dome: float):
        """Build a richly faceted tapered warm-sienna mole dome seated deep in the excavation mound."""
        body.tag = tag
        segs = 14
        z_steps = [
            (0.02, 1.08),
            (0.11, 1.03),
            (0.22, 1.00),
            (h_cyl * 0.88, 0.99),
            (h_cyl, 0.98),
            (h_cyl + h_dome * 0.32, 0.91),
            (h_cyl + h_dome * 0.62, 0.75),
            (h_cyl + h_dome * 0.86, 0.48),
            (h_cyl + h_dome * 1.00, 0.18),
        ]
        rings = [
            [V(cx + rx * sc * math.cos(2.0 * math.pi * i / segs), cy + ry * sc * math.sin(2.0 * math.pi * i / segs), z) for i in range(segs)]
            for z, sc in z_steps
        ]
        with mat_slot(body, "matte"):
            body.loft(rings, lambda k, _i: "hi" if k >= 6 else ("dark" if k == 0 else "main"), closed=True, cap_start="dark", cap_end="hi")

    # Chiseled polygonal earthen rock-and-pebble excavation mound around Diglett's burrow (symmetric L/R balance)
    body.tag = "root"
    segs_m = 14
    mound_rings = []
    for z_m, rx_m, ry_m, amp in (
        (0.000, 0.405, 0.375, 0.08),
        (0.048, 0.365, 0.338, 0.10),
        (0.102, 0.305, 0.285, 0.10),
        (0.140, 0.215, 0.205, 0.05),
    ):
        ring = []
        for i in range(segs_m):
            a = 2.0 * math.pi * i / segs_m
            # Cosine-based harmonics in sin/cos symmetry around X=0
            jag = 1.0 + amp * math.sin(a * 3.0) + amp * 0.5 * math.cos(a * 4.0)
            dz = 0.0 if z_m == 0.0 else 0.012 * math.sin(a * 3.0)
            ring.append(V(rx_m * jag * math.cos(a), 0.01 + ry_m * jag * math.sin(a), max(0.0, z_m + dz)))
        mound_rings.append(ring)
    with mat_slot(body, "matte"):
        body.loft(mound_rings, lambda k, _i: "dirt_mid" if k >= 2 else "dirt_dk", closed=True, cap_start="dirt_dk", cap_end="dirt_dk")
        # Interlocking beveled angular stones & dirt clods heaped around the collar (mirrored L/R)
        collar_stones = [
            (0.00, -0.27, 0.074, 0.084, 0.068, 0.064, "pebble"),
            (0.16, -0.22, 0.064, 0.078, 0.066, 0.056, "dirt_mid"),
            (-0.16, -0.22, 0.064, 0.078, 0.066, 0.056, "dirt_mid"),
            (0.27, -0.11, 0.078, 0.082, 0.068, 0.068, "pebble_lt"),
            (-0.27, -0.11, 0.078, 0.082, 0.068, 0.068, "pebble_lt"),
            (0.29, 0.08, 0.076, 0.084, 0.072, 0.066, "rock_dk"),
            (-0.29, 0.08, 0.076, 0.084, 0.072, 0.066, "rock_dk"),
            (0.19, 0.23, 0.082, 0.086, 0.074, 0.072, "pebble"),
            (-0.19, 0.23, 0.082, 0.086, 0.074, 0.072, "pebble"),
            (0.00, 0.28, 0.086, 0.090, 0.074, 0.074, "dirt_mid"),
        ]
        for idx, (sx_k, sy_k, sz_k, rx_k, ry_k, rz_k, pal_k) in enumerate(collar_stones):
            _add_faceted_stone(sx_k, sy_k, sz_k, rx_k, ry_k, rz_k, idx * 0.55, 0.22, pal_k, 500 + (idx // 2 if idx > 0 else 0))
        # Outer grounded chunky angular pebbles around perimeter
        outer_pebbles = [
            (0.11, -0.33, 0.036, 0.068, 0.056, 0.042, "pebble_lt"),
            (-0.11, -0.33, 0.036, 0.068, 0.056, 0.042, "pebble_lt"),
            (0.31, -0.20, 0.038, 0.070, 0.058, 0.044, "rock_dk"),
            (-0.31, -0.20, 0.038, 0.070, 0.058, 0.044, "rock_dk"),
            (0.35, 0.00, 0.040, 0.072, 0.060, 0.046, "pebble"),
            (-0.35, 0.00, 0.040, 0.072, 0.060, 0.046, "pebble"),
            (0.28, 0.22, 0.042, 0.072, 0.062, 0.048, "pebble_lt"),
            (-0.28, 0.22, 0.042, 0.072, 0.062, 0.048, "pebble_lt"),
        ]
        for idx, (sx_k, sy_k, sz_k, rx_k, ry_k, rz_k, pal_k) in enumerate(outer_pebbles):
            _add_faceted_stone(sx_k, sy_k, sz_k, rx_k, ry_k, rz_k, idx * 0.65, 0.18, pal_k, 550 + idx // 2)

    # Richly faceted warm-sienna mole dome (slimmed slightly inside flush_r so chin never clips!)
    _build_faceted_mole_dome("body", 0.0, 0.0, 0.184, 0.178, 0.390, 0.182)

    # Iconic glossy bright-pink horizontal oval mole nose cleanly seated directly below Joe's chin
    body.tag = "body"
    with mat_slot(body, "gloss"):
        body.sphere((0.0, -0.180, 0.240), 0.074, 0.054, 0.042, "nose", segs=10, rings=5)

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
    # Iconic staggered triangular formation: tall center-rear, medium front-left, medium-low front-right
    c_main = (0.0, 0.145, 0.455)
    r_main = (0.184, 0.176, 0.174)
    c_left = (-0.215, -0.095, 0.325)
    r_left = (0.174, 0.166, 0.164)
    c_right = (0.215, -0.075, 0.245)
    r_right = (0.168, 0.160, 0.158)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "main": "#b57242",
            "hi": "#cf8b58",
            "dark": "#87502a",
            "dirt_dk": "#564336",
            "dirt_mid": "#745c4a",
            "rock_dk": "#635b54",
            "rock_mid": "#857a70",
            "rock_lt": "#a89d92",
            "nose": "#f27a94",
        },
        face_mode="flush",
        flush_c=c_main,
        flush_r=r_main,
        flush_scale=(0.82, 0.76),
        flush_tag="body",
        flush_protrude=0.011,
        extra_flush_heads=[
            ("arm_r", c_left, r_left, (0.82, 0.76), None, 0.011),
            ("arm_l", c_right, r_right, (0.82, 0.76), None, 0.011),
        ],
    )

    def _add_faceted_boulder(cx: float, cy: float, cz: float, rx: float, ry: float, rz: float, yaw: float, tilt: float, pal_b: str, seed_k: int):
        """Sculpt an angular faceted granite rock or dirt clod anchored into the rubble."""
        rot = Euler((tilt, 0.22 * math.cos(seed_k), yaw), "XYZ").to_matrix()
        rnd = random.Random(seed_k)
        segs_s = 6
        angs = [2.0 * math.pi * i / segs_s + rnd.uniform(-0.16, 0.16) for i in range(segs_s)]
        rad_jit = [rnd.uniform(0.85, 1.16) for _ in range(segs_s)]
        rings_s = []
        for z_f, sc_r in ((-0.45, 1.06), (0.12, 1.00), (0.60, 0.72)):
            ring = []
            for i, a in enumerate(angs):
                local = V(rx * sc_r * rad_jit[i] * math.cos(a), ry * sc_r * rad_jit[i] * math.sin(a), rz * z_f)
                wp = V(cx, cy, cz) + (rot @ local)
                wp.z = max(0.0, wp.z)
                ring.append(wp)
            rings_s.append(ring)
        body.loft(rings_s, pal_b, closed=True, cap_start=pal_b, cap_end=pal_b)

    def _build_faceted_mole_dome(tag: str, cx: float, cy: float, rx: float, ry: float, h_cyl: float, h_dome: float):
        """Build a richly faceted warm-sienna mole dome anchored solidly into the rubble mound."""
        body.tag = tag
        segs = 14
        z_steps = [
            (0.02, 1.06),
            (0.10, 1.02),
            (h_cyl * 0.55, 1.00),
            (h_cyl * 0.88, 0.99),
            (h_cyl, 0.98),
            (h_cyl + h_dome * 0.34, 0.91),
            (h_cyl + h_dome * 0.65, 0.74),
            (h_cyl + h_dome * 0.88, 0.46),
            (h_cyl + h_dome * 1.00, 0.18),
        ]
        rings = [
            [V(cx + rx * sc * math.cos(2.0 * math.pi * i / segs), cy + ry * sc * math.sin(2.0 * math.pi * i / segs), z) for i in range(segs)]
            for z, sc in z_steps
        ]
        with mat_slot(body, "matte"):
            body.loft(rings, lambda k, _i: "hi" if k >= 6 else ("dark" if k == 0 else "main"), closed=True, cap_start="dark", cap_end="hi")

    # Dramatic sprawling chiseled polygonal boulder-and-rubble excavation mound
    body.tag = "root"
    segs_m = 16
    mound_rings = []
    for z_m, rx_m, ry_m, amp in (
        (0.000, 0.540, 0.425, 0.08),
        (0.044, 0.485, 0.380, 0.10),
        (0.088, 0.415, 0.325, 0.10),
        (0.120, 0.310, 0.245, 0.06),
    ):
        ring = []
        for i in range(segs_m):
            a = 2.0 * math.pi * i / segs_m
            # Keep front-right rubble slightly lower so the low front-right nose stays completely clear
            front_dip = 0.72 if math.sin(a) < -0.25 else 1.0
            jag = 1.0 + amp * math.sin(a * 3.0) + amp * 0.5 * math.cos(a * 4.0)
            dz = 0.0 if z_m == 0.0 else 0.012 * math.sin(a * 3.0)
            ring.append(V(rx_m * jag * math.cos(a), 0.02 + ry_m * jag * math.sin(a), max(0.0, z_m * front_dip + dz)))
        mound_rings.append(ring)
    with mat_slot(body, "matte"):
        body.loft(mound_rings, lambda k, _i: "dirt_mid" if k >= 2 else "dirt_dk", closed=True, cap_start="dirt_dk", cap_end="dirt_dk")

        # Symmetric outer granite boulders & churned dirt clods framing the 3-dome cluster
        rubble_ring = [
            (0.00, -0.26, 0.056, 0.078, 0.068, 0.052, "rock_mid"),
            (0.36, -0.22, 0.048, 0.082, 0.070, 0.048, "rock_lt"),
            (-0.36, -0.22, 0.052, 0.084, 0.072, 0.052, "rock_lt"),
            (0.45, -0.02, 0.064, 0.090, 0.078, 0.064, "dirt_mid"),
            (-0.45, -0.02, 0.064, 0.090, 0.078, 0.064, "dirt_mid"),
            (0.38, 0.22, 0.084, 0.096, 0.084, 0.076, "rock_mid"),
            (-0.38, 0.22, 0.084, 0.096, 0.084, 0.076, "rock_mid"),
            (0.20, 0.34, 0.096, 0.092, 0.080, 0.078, "rock_lt"),
            (-0.20, 0.34, 0.096, 0.092, 0.080, 0.078, "rock_lt"),
            (0.00, 0.37, 0.088, 0.086, 0.076, 0.070, "rock_dk"),
            (0.14, -0.32, 0.036, 0.066, 0.058, 0.036, "rock_dk"),
            (-0.14, -0.32, 0.038, 0.066, 0.058, 0.038, "rock_dk"),
            (0.49, 0.12, 0.042, 0.072, 0.062, 0.044, "rock_lt"),
            (-0.49, 0.12, 0.042, 0.072, 0.062, 0.044, "rock_lt"),
        ]
        for idx, (rx_p, ry_p, rz_p, sx_p, sy_p, sz_p, pal_p) in enumerate(rubble_ring):
            _add_faceted_boulder(rx_p, ry_p, rz_p, sx_p, sy_p, sz_p, idx * 0.72, 0.22, pal_p, 600 + idx)

    # 3 crisp faceted warm-sienna mole domes (slimmed slightly inside flush_r so chins never clip!)
    _build_faceted_mole_dome("body", c_main[0], c_main[1], 0.174, 0.166, 0.455, 0.175)
    _build_faceted_mole_dome("arm_r", c_left[0], c_left[1], 0.164, 0.156, 0.325, 0.165)
    _build_faceted_mole_dome("arm_l", c_right[0], c_right[1], 0.158, 0.150, 0.245, 0.158)

    with mat_slot(body, "gloss"):
        body.tag = "body"
        body.sphere((0.0, c_main[1] - 0.164, 0.312), 0.068, 0.050, 0.038, "nose", segs=10, rings=5)
        body.tag = "arm_r"
        body.sphere((c_left[0], c_left[1] - 0.154, 0.192), 0.064, 0.048, 0.036, "nose", segs=10, rings=5)
        body.tag = "arm_l"
        body.sphere((c_right[0], c_right[1] - 0.148, 0.120), 0.062, 0.046, 0.034, "nose", segs=10, rings=5)

    bones = [
        ("Root", None, (0.0, 0.01, 0.04), (0.0, 0.01, 0.16)),
        ("Body", "Root", (0.0, 0.145, 0.10), (0.0, 0.145, 0.60)),
        ("Head", "Body", (0.0, 0.145, 0.60), (0.0, 0.145, 0.66)),
        ("Tail", "Root", (0.0, 0.22, 0.06), (0.0, 0.30, 0.06)),
        ("Arm.L", "Root", (0.215, -0.075, 0.07), (0.215, -0.075, 0.38)),
        ("Arm.R", "Root", (-0.215, -0.095, 0.08), (-0.215, -0.095, 0.46)),
        ("Leg.L", "Root", (0.16, 0.02, 0.08), (0.18, 0.02, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.02, 0.08), (-0.18, 0.02, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, 0.0, 0.32))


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
