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
    head_c = (0.0, -0.218, 0.288)
    head_r = (0.184, 0.160, 0.152)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "leg": "#b55222",
            "shell": "#d26324",
            "hi_o": "#f5a566",
            "belly": "#f4dec0",
            "claw_in": "#f5e8cc",
            "claw_tip": "#faf4e6",
            "spot": "#ffe34a",
            "spot_rim": "#dfb026",
            "stem": "#f4e3b2",
            "gill": "#f2ddb0",
            "gill_dk": "#d4bc84",
            "cap": "#e23c24",
            "cap_hi": "#f46038",
            "cap_dk": "#aa2614",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=20,
        sculpt_rings=10,
        sculpt_mat="body",
    )

    def _paras_tochukaso(side: int):
        # Carapace socket collar seated solidly on upper-middle back
        sock_c = V(0.132 * side, 0.042, 0.405)
        with mat_slot(body, "body"):
            body.sphere(sock_c, 0.088, 0.086, 0.042, "shell", segs=14, rings=6)

        # Stout curved pale-cream tochukaso stalk emerging visibly from carapace socket
        base = V(0.130 * side, 0.042, 0.376)
        mid = V(0.158 * side, 0.042, 0.448)
        top = V(0.184 * side, 0.038, 0.512)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [base, mid, top],
                [(0.076, 0.074), (0.066, 0.066), (0.074, 0.074)],
                segs=14,
                samples=3,
                pal_fn="stem",
                cap_start="stem",
                cap_end="stem",
            )

        # Big unmistakable glossy scarlet-orange mushroom dome tilted slightly forward & outward
        # so both mushroom caps and their bright yellow oval spots read boldly from front & 3/4!
        cap_c = top + V(0.0, 0.0, -0.016)
        rx, ry, h = 0.198, 0.192, 0.184
        M = Euler((math.radians(-7.0), math.radians(17.0 * side), 0.0), "XYZ").to_matrix()

        def P(x, y, z):
            return cap_c + M @ Vector((x, y, z))

        prof = [
            (0.34, 0.09),
            (0.66, 0.02),
            (0.90, -0.04),
            (0.99, 0.03),
            (1.02, 0.14),
        ]
        n_dome = 10
        for k in range(n_dome):
            u = (k + 1) / n_dome
            th = math.radians(12.0 + 76.0 * u)
            rs = max(0.06, 1.02 * (math.cos(th) / math.cos(math.radians(12.0))) ** 0.78)
            zf = 0.14 + 0.86 * ((math.sin(th) - math.sin(math.radians(12.0))) / (1.0 - math.sin(math.radians(12.0)))) ** 0.90
            prof.append((rs, zf))

        n_c = 24
        rings_c = []
        for rs, zf in prof:
            rings_c.append(
                [
                    P(
                        rx * rs * math.cos(-math.pi / 2 + 2.0 * math.pi * i / n_c),
                        ry * rs * math.sin(-math.pi / 2 + 2.0 * math.pi * i / n_c),
                        h * zf,
                    )
                    for i in range(n_c)
                ]
            )

        def cap_pal(k, _i):
            if k < 2:
                return "gill"
            if k == 2:
                return "cap_dk"
            if k >= len(prof) - 3:
                return "cap_hi"
            return "cap"

        def _cap_surf(lat_deg: float, lon_deg: float):
            th = math.radians(lat_deg)
            ph = math.radians(lon_deg * side)
            th0 = math.radians(12.0)
            if lat_deg <= 12.0:
                t_b = max(0.0, lat_deg / 12.0)
                rs = 0.99 + 0.03 * t_b
                zf = 0.03 + 0.11 * t_b
            else:
                rs = max(0.06, 1.02 * (math.cos(th) / math.cos(th0)) ** 0.78)
                zf = 0.14 + 0.86 * ((math.sin(th) - math.sin(th0)) / (1.0 - math.sin(th0))) ** 0.90
            lx = rx * rs * math.sin(ph)
            ly = -ry * rs * math.cos(ph)
            lz = h * zf
            pos = P(lx, ly, lz)
            nrm = (M @ Vector((lx / max(rx * rx, 1e-4), ly / max(ry * ry, 1e-4), max(0.04, lz - h * 0.08) / max(h * h, 1e-4)))).normalized()
            return pos, nrm

        def _cap_blotch(lat_c: float, lon_c: float, r_lat: float, r_lon: float, phase: float):
            """Flush jewel-faceted bright-yellow oval spot hugging the mushroom dome curvature (mirrored L/R)."""
            n_b = 12
            ring_in, ring_mid, ring_out = [], [], []
            p_ctr, n_ctr = _cap_surf(lat_c, lon_c)
            for i in range(n_b):
                ang = 2.0 * math.pi * i / n_b
                wob = 1.0 + 0.12 * math.cos(2.0 * ang + phase) + 0.06 * math.sin(3.0 * ang - phase * 0.5)
                la = max(14.0, min(86.0, lat_c + r_lat * wob * math.sin(ang)))
                lo = lon_c + (r_lon * wob * math.cos(ang)) / max(0.32, math.cos(math.radians(la)))
                p, n = _cap_surf(la, lo)
                ring_in.append(p - n * 0.010)
                ring_mid.append(p + n * 0.0044)
                p_m, n_m = _cap_surf((lat_c + la) * 0.5, (lon_c + lo) * 0.5)
                ring_out.append(p_m + n_m * 0.0058)
            vr_b = body.loft([ring_in, ring_mid, ring_out], lambda k, _i: "spot_rim" if k == 0 else "spot", closed=True, cap_start="spot_rim")
            body.fan(vr_b[-1], p_ctr + n_ctr * 0.0066, "spot")

        with mat_slot(body, "matte"):
            # Underside gills stay matte/warm cream
            vr = body.loft(rings_c[:3], cap_pal, cap_start=None, cap_end=None)
            body.fan(vr[0][::-1], P(0.0, 0.0, h * 0.05), "gill")
            for gi in range(12):
                ang = 2.0 * math.pi * gi / 12.0
                g_in = P(rx * 0.36 * math.cos(ang), ry * 0.36 * math.sin(ang), h * 0.06)
                g_out = P(rx * 0.86 * math.cos(ang), ry * 0.86 * math.sin(ang), -h * 0.01)
                body.cone(g_in, g_out, 0.011, "gill_dk" if gi % 2 else "gill", segs=4, r_tip=0.004)
        with mat_slot(body, "gloss"):
            # Glossy jewel-faceted scarlet-orange cap dome & flush bright-yellow oval spots
            dome_rings = rings_c[2:]
            vr_d = body.loft(dome_rings, lambda k, i: cap_pal(k + 2, i), cap_start=None, cap_end=None)
            body.fan(vr_d[-1], P(0.0, 0.0, h * 1.005), "cap_hi")
            paras_spots = [
                (28.0, -30.0, 14.0, 19.0, 0.3),
                (30.0, 42.0, 13.5, 18.5, 1.8),
                (32.0, 124.0, 14.0, 19.0, 1.0),
                (28.0, -120.0, 13.5, 18.5, 2.5),
                (56.0, 6.0, 13.0, 17.0, 0.8),
                (58.0, -142.0, 12.5, 16.0, 1.7),
                (76.0, 82.0, 11.0, 14.0, 0.2),
            ]
            for lat_c, lon_c, r_la, r_lo, ph_b in paras_spots:
                _cap_blotch(lat_c, lon_c, r_la, r_lo, ph_b)

    def _paras_digging_claw(side: int, palm: Vector, fwd: Vector):
        """Plump articulated orange cicada-nymph digging claw with sharp white-tipped pincers."""
        F = fwd.normalized()
        O = V(side, 0.0, 0.0)
        U = V(0.0, 0.0, 1.0)
        body.sphere(palm, 0.088, 0.094, 0.078, "shell", segs=10, rings=6)

        def _jaw(ctrl_pts, radii_pts, tooth_fracs, tooth_dir_sign: float):
            pts_sm = core.catmull([Vector(q) for q in ctrl_pts], samples=3)
            r_sm = core.catmull([Vector((r[0], r[1], 0.0)) for r in radii_pts], samples=3)
            m = len(pts_sm)
            rings_j = []
            prev_u = None
            for i, (pt, rv) in enumerate(zip(pts_sm, r_sm)):
                tan = pts_sm[min(i + 1, m - 1)] - pts_sm[max(i - 1, 0)]
                tan = tan.normalized() if tan.length > 1e-6 else F
                if prev_u is None:
                    u, v = core.ortho_frame(tan, U)
                else:
                    u = prev_u - tan * prev_u.dot(tan)
                    if u.length < 1e-4:
                        u, v = core.ortho_frame(tan, U)
                    else:
                        u.normalize()
                        v = tan.cross(u).normalized()
                prev_u = u
                rings_j.append(core.axis_ring(pt, u, v, max(0.004, rv.x), max(0.004, rv.y), 8))

            vr_j = body.loft(rings_j, lambda k, _i: "claw_tip" if k >= int(0.62 * (m - 1)) else "main", cap_start="main")
            tip_dir = (pts_sm[-1] - pts_sm[-2]).normalized()
            body.fan(vr_j[-1], pts_sm[-1] + tip_dir * 0.018, "claw_tip")
            for frac in tooth_fracs:
                idx = min(m - 2, max(1, int(round(frac * (m - 1)))))
                tb = pts_sm[idx] - O * (0.010 * side * tooth_dir_sign) + U * 0.006
                tp = tb - O * (0.042 * side * tooth_dir_sign) + F * 0.010
                body.cone(tb, tp, 0.015, "claw_in", segs=5)

        _jaw(
            [
                palm + O * (0.018 * side) + U * 0.010,
                palm + F * 0.105 + O * (0.088 * side) + U * 0.022,
                palm + F * 0.225 + O * (0.080 * side) + U * 0.010,
                palm + F * 0.320 + O * (0.008 * side) - U * 0.010,
            ],
            [(0.056, 0.048), (0.058, 0.050), (0.042, 0.036), (0.011, 0.011)],
            (0.38, 0.60),
            1.0,
        )
        _jaw(
            [
                palm - O * (0.026 * side) - U * 0.012,
                palm + F * 0.095 - O * (0.040 * side) - U * 0.018,
                palm + F * 0.195 - O * (0.012 * side) - U * 0.014,
                palm + F * 0.270 + O * (0.028 * side) - U * 0.006,
            ],
            [(0.044, 0.038), (0.042, 0.036), (0.030, 0.026), (0.009, 0.009)],
            (0.46,),
            -1.0,
        )

    # Head details: lateral cheek carapace plates, subtle upper forehead studs, & cute chin mandibles
    body.tag = "head"
    with mat_slot(body, "body"):
        for fx, fy_off, fz_off, rr in (
            (-0.046, -0.056, -0.012, 0.014),
            (0.000, -0.062, -0.004, 0.016),
            (0.046, -0.056, -0.012, 0.014),
            (-0.024, -0.082, -0.024, 0.012),
            (0.024, -0.082, -0.024, 0.012),
        ):
            p = V(head_c[0] + fx, head_c[1] + fy_off, head_c[2] + head_r[2] * 0.84 + fz_off)
            body.sphere(p, rr * 1.15, rr * 0.90, rr * 0.55, "shell", segs=8, rings=4)

        for side in (1, -1):
            ck = V(0.160 * side, -0.225, 0.248)
            body.sphere(ck, 0.046, 0.054, 0.040, "shell", segs=10, rings=5)
            body.cone(
                V(0.040 * side, -0.322, 0.194),
                V(0.014 * side, -0.366, 0.178),
                0.015,
                "shell",
                segs=6,
                r_tip=0.004,
            )
            body.sphere((0.013 * side, -0.356, 0.184), 0.013, 0.013, 0.011, "claw_in", segs=7, rings=4)

    # Plump rounded warm-orange cicada nymph body with clean segmented carapace facets & cream underbelly
    body.tag = "body"
    segs = 24
    rows = [
        (-0.14, 0.288, 0.158, 0.122),
        (-0.06, 0.298, 0.228, 0.158),
        (0.02, 0.304, 0.264, 0.172),
        (0.10, 0.308, 0.274, 0.178),
        (0.17, 0.304, 0.256, 0.168),
        (0.24, 0.304, 0.266, 0.172),
        (0.32, 0.294, 0.240, 0.158),
        (0.39, 0.280, 0.186, 0.128),
        (0.45, 0.264, 0.112, 0.084),
    ]

    def body_pal(k, i):
        if i in core.ring_front_set(segs, 2):
            return "belly"
        if k in (3, 5):
            return "hi_o" if (segs // 2 - 4 <= i <= segs // 2 + 4) else "main"
        return "shell" if k in (2, 4, 7) else "main"

    with mat_slot(body, "body"):
        yloft(body, rows, segs, body_pal, cap_start="main", cap_end="shell")
        neck_bridge(body, (0.0, -0.09, 0.288), 0.154, 0.126, head_c, (1, 1, 1), "main", head_r=head_r)

    # Two big unmistakable scarlet-orange tochukaso mushrooms seated on upper back
    body.tag = "body"
    for side in (1, -1):
        _paras_tochukaso(side)

    # Articulated orange lobster digging claws with sharp white-tipped pincers framing Joe's face
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = V(0.205 * side, -0.075, 0.278)
        with mat_slot(body, "body"):
            body.sphere(sh, 0.074, 0.074, 0.068, "shell", segs=10, rings=5)
        body.tag = tag
        el = V(0.338 * side, -0.155, 0.268)
        wr = V(0.312 * side, -0.315, 0.215)
        with mat_slot(body, "body"):
            body.sphere(sh, 0.068, 0.068, 0.064, "main", segs=10, rings=5)
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.064, 0.060), (0.062, 0.058), (0.072, 0.068)],
                segs=11,
                samples=2,
                pal_fn=lambda k, tot: "shell" if k in (2, 3) else "main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(el, 0.068, 0.068, 0.064, "shell", segs=10, rings=5)
            claw_fwd = V(-0.24 * side, -0.94, -0.24).normalized()
            _paras_digging_claw(side, wr + V(0.0, -0.022, -0.008), claw_fwd)

    # 4 sturdy jointed insect legs (2 per side) grounded cleanly on Z=0
    with mat_slot(body, "body"):
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            for y_off, dy, kx, kz, fx in ((0.02, -0.10, 0.375, 0.315, 0.448), (0.19, 0.12, 0.368, 0.305, 0.436)):
                hp = V(0.210 * side, y_off, 0.252)
                body.tag = "body"
                body.sphere(hp, 0.060, 0.060, 0.056, "shell", segs=10, rings=5)
                body.tag = tag
                kn = V(kx * side, y_off + dy * 0.35, kz)
                ak = V((fx - 0.036) * side, y_off + dy * 0.78, 0.120)
                ft = V(fx * side, y_off + dy, 0.012)
                body.sphere(hp, 0.054, 0.054, 0.050, "main", segs=10, rings=5)
                catmull_tube(
                    body,
                    [hp, kn, ak, ft],
                    [(0.052, 0.048), (0.046, 0.044), (0.034, 0.032), (0.020, 0.020)],
                    segs=10,
                    samples=2,
                    pal_fn=lambda k, tot: "leg" if k >= tot - 2 else ("main" if k < 2 else "shell"),
                    cap_start="main",
                    cap_end="leg",
                )
                body.sphere(kn, 0.052, 0.052, 0.048, "shell", segs=10, rings=5)
                body.sphere(ak, 0.036, 0.036, 0.034, "shell", segs=8, rings=4)
                body.cone(ak + V(0.0, 0.0, -0.01), ft + V(0.012 * side, dy * 0.04, -0.012), 0.022, "leg", segs=7, r_tip=0.005)

    bones = [
        ("Root", None, (0.0, 0.05, 0.10), (0.0, 0.05, 0.28)),
        ("Body", "Root", (0.0, 0.05, 0.28), (0.0, -0.08, 0.28)),
        ("Head", "Body", (0.0, -0.08, 0.27), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.28, 0.28), (0.0, 0.44, 0.26)),
        ("Arm.L", "Body", (0.205, -0.075, 0.278), (0.312, -0.44, 0.16)),
        ("Arm.R", "Body", (-0.205, -0.075, 0.278), (-0.312, -0.44, 0.16)),
        ("Leg.L", "Body", (0.210, 0.10, 0.252), (0.44, 0.10, 0.02)),
        ("Leg.R", "Body", (-0.210, 0.10, 0.252), (-0.44, 0.10, 0.02)),
    ]
    render_spec = dict(spec, target_z=0.38, ortho_scale=1.50)
    finish_late_creature(render_spec, col, mat_pal, body, bones, anim_kind="crab", face_target=head_c)


# --------------------------------------------------------------------------------------
# #047 Parasect
# --------------------------------------------------------------------------------------
def _parasect_lobster_claw(
    part: core.Part,
    side: int,
    palm,
    fwd: Vector,
    pal_main: str,
    pal_shell: str,
    pal_in: str,
    pal_tip: str,
):
    """Fierce articulated lobster pincer claw with swollen armored palm, hooked white-tipped jaws & white serrations."""
    p = Vector(palm)
    F = Vector(fwd).normalized()
    O = V(side, 0.0, 0.0)
    U = V(0.0, 0.0, 1.0)
    part.sphere(p, 0.112, 0.118, 0.098, pal_shell, segs=10, rings=6)

    def _pincer_jaw(ctrl_pts, radii_pts, tooth_fracs, tooth_dir_sign: float):
        pts_sm = core.catmull([Vector(q) for q in ctrl_pts], samples=3)
        r_sm = core.catmull([Vector((r[0], r[1], 0.0)) for r in radii_pts], samples=3)
        m = len(pts_sm)
        rings = []
        prev_u = None
        for i, (pt, rv) in enumerate(zip(pts_sm, r_sm)):
            tan = pts_sm[min(i + 1, m - 1)] - pts_sm[max(i - 1, 0)]
            tan = tan.normalized() if tan.length > 1e-6 else F
            if prev_u is None:
                u, v = core.ortho_frame(tan, U)
            else:
                u = prev_u - tan * prev_u.dot(tan)
                if u.length < 1e-4:
                    u, v = core.ortho_frame(tan, U)
                else:
                    u.normalize()
                    v = tan.cross(u).normalized()
            prev_u = u
            rings.append(core.axis_ring(pt, u, v, max(0.005, rv.x), max(0.005, rv.y), 8))

        def jaw_pal(k, _i):
            return pal_tip if k >= int(0.56 * (m - 1)) else pal_main

        vr = part.loft(rings, jaw_pal, cap_start=pal_main)
        tip_dir = (pts_sm[-1] - pts_sm[-2]).normalized()
        part.fan(vr[-1], pts_sm[-1] + tip_dir * 0.022, pal_tip)
        for frac in tooth_fracs:
            idx = min(m - 2, max(1, int(round(frac * (m - 1)))))
            tb = pts_sm[idx] - O * (0.012 * side * tooth_dir_sign) + U * 0.008
            tp = tb - O * (0.056 * side * tooth_dir_sign) + F * 0.014
            part.cone(tb, tp, 0.020, pal_tip, segs=5)

    # Outer main hooked lobster dactyl (arching wide then hooking fiercely inward with sharp ivory-white tip)
    _pincer_jaw(
        [
            p + O * (0.022 * side) + U * 0.012,
            p + F * 0.14 + O * (0.125 * side) + U * 0.036,
            p + F * 0.31 + O * (0.118 * side) + U * 0.016,
            p + F * 0.45 + O * (0.018 * side) - U * 0.012,
        ],
        [(0.072, 0.062), (0.076, 0.064), (0.056, 0.046), (0.014, 0.014)],
        (0.36, 0.56, 0.74),
        1.0,
    )
    # Inner opposable thumb jaw (tucked lower/inward with white-tipped hook & serration teeth)
    _pincer_jaw(
        [
            p - O * (0.036 * side) - U * 0.016,
            p + F * 0.13 - O * (0.056 * side) - U * 0.026,
            p + F * 0.27 - O * (0.020 * side) - U * 0.018,
            p + F * 0.38 + O * (0.038 * side) - U * 0.008,
        ],
        [(0.056, 0.048), (0.052, 0.044), (0.038, 0.032), (0.012, 0.012)],
        (0.42, 0.66),
        -1.0,
    )


# --------------------------------------------------------------------------------------
# #047 Parasect
# --------------------------------------------------------------------------------------
def build_parasect(spec: dict):
    head_c = (0.0, -0.275, 0.265)
    head_r = (0.155, 0.145, 0.132)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "leg": "#a8461f",
            "shell": "#c96934",
            "cap": "#d94724",
            "cap_hi": "#ef6734",
            "cap_dk": "#942511",
            "spot": "#f6d444",
            "spot_rim": "#deb024",
            "gill": "#6d3221",
            "gill_dk": "#4b1f14",
            "gill_rib": "#8d472e",
            "ochre": "#eeb47d",
            "belly": "#f4dec0",
            "claw_in": "#f2d6ae",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=18,
        sculpt_rings=10,
    )

    # Head cheek carapace & mantis-crab palps cleanly below Joe's chin
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere((0.118 * side, -0.262, 0.232), 0.038, 0.046, 0.034, "shell", segs=8, rings=4)
            body.cone(
                V(0.042 * side, -0.372, 0.184),
                V(0.020 * side, -0.412, 0.164),
                0.015,
                "shell",
                segs=5,
                r_tip=0.004,
            )

    # Sleek pale-orange segmented crab-beetle body tucked underneath
    body.tag = "body"
    segs = 20
    rows = [
        (-0.18, 0.265, 0.155, 0.122),
        (-0.08, 0.276, 0.246, 0.178),
        (0.04, 0.280, 0.296, 0.204),
        (0.16, 0.276, 0.294, 0.202),
        (0.28, 0.262, 0.242, 0.170),
        (0.38, 0.246, 0.154, 0.116),
    ]

    def body_pal(k, i):
        if i in core.ring_front_set(segs, 2):
            return "belly"
        return "ochre" if k % 2 == 0 else "main"

    with mat_slot(body, "matte"):
        yloft(body, rows, segs, body_pal, cap_start="main", cap_end="ochre")
        neck_bridge(body, (0.0, -0.13, 0.270), 0.138, 0.118, head_c, (1, 1, 1), "main", head_r=head_r)
        # Sculpted abdominal rear shell ridge & lateral carapace segments
        for y_seg, r_seg in ((0.06, 0.285), (0.18, 0.278), (0.30, 0.228)):
            body.sphere((0.0, y_seg, 0.292), r_seg * 0.96, 0.058, 0.130, "shell", segs=12, rings=5)
        # Deep fungal core anchoring the huge towering mushroom dome into the back carapace
        body.limb(
            [((0.0, 0.12, 0.29), 0.26, 0.25), ((0.0, 0.13, 0.44), 0.30, 0.29), ((0.0, 0.13, 0.58), 0.26, 0.25)],
            "gill_dk",
            segs=18,
            cap_start="gill_dk",
            cap_end="gill",
        )

    # HUGE bulbous towering red-orange parasitic mushroom dome enveloping the upper back
    # with dark fluted underside gill collar cleanly arching above Joe's face (ZERO face clipping!)
    cap_c = V(0.0, 0.145, 0.352)
    rx, ry, h = 0.555, 0.580, 0.805
    M = Euler((math.radians(-3.0), 0.0, 0.0), "XYZ").to_matrix()

    def P(x, y, z):
        return cap_c + M @ Vector((x, y, z))

    # Tall bulbous dome profile: tucked underside gill collar -> proud flared rim -> huge towering dome
    prof = [
        (0.36, 0.09),
        (0.66, 0.03),
        (0.88, -0.01),
        (0.98, 0.05),
        (1.03, 0.16),
        (1.04, 0.28),
    ]
    n_dome = 14
    for k in range(n_dome):
        u = (k + 1) / n_dome
        th = math.radians(16.0 + 73.0 * u)
        rs = max(0.04, 1.04 * (math.cos(th) / math.cos(math.radians(16.0))) ** 0.72)
        zf = 0.28 + 0.72 * ((math.sin(th) - math.sin(math.radians(16.0))) / (1.0 - math.sin(math.radians(16.0)))) ** 0.86
        prof.append((rs, zf))

    n_cap = 32
    rings_cap = []
    for k_idx, (rs, zf) in enumerate(prof):
        ring = []
        for i in range(n_cap):
            a = -math.pi / 2 + 2.0 * math.pi * i / n_cap
            # Dramatic arched front hood directly above Joe's head (-Y) exposing dark fluted gill collar
            front_w = max(0.0, -math.sin(a)) ** 1.6
            arch_lift = 0.118 * front_w * max(0.0, 1.0 - zf / 0.36)
            # Crisp 16-fold radial fluting along the dark underside gill collar
            flute = 1.0 + (0.028 * math.cos(16.0 * a) if k_idx in (1, 2) else 0.0)
            w_mod = flute * (1.0 + 0.012 * (1.0 - min(1.0, zf / 0.45)) * math.cos(6.0 * a))
            ring.append(P(rx * rs * w_mod * math.cos(a), ry * rs * w_mod * math.sin(a), h * zf + arch_lift))
        rings_cap.append(ring)

    def cap_pal(k, i):
        if k < 2:
            return "gill_dk" if i % 2 == 0 else "gill"
        if k == 2:
            return "cap_dk"
        if k >= len(prof) - 5:
            return "cap_hi"
        return "cap"

    def _dome_surf(lat_deg: float, lon_deg: float):
        """Return (point, unit_normal) on the towering mushroom dome for lat in [14..88], lon=0 front (-Y)."""
        th = math.radians(lat_deg)
        ph = math.radians(lon_deg)
        th0 = math.radians(16.0)
        if lat_deg <= 16.0:
            t_b = max(0.0, lat_deg / 16.0)
            rs = 0.98 + 0.06 * t_b
            zf = 0.05 + 0.23 * t_b
        else:
            rs = max(0.05, 1.04 * (math.cos(th) / math.cos(th0)) ** 0.72)
            zf = 0.28 + 0.72 * ((math.sin(th) - math.sin(th0)) / (1.0 - math.sin(th0))) ** 0.86
        lx = rx * rs * math.sin(ph)
        ly = -ry * rs * math.cos(ph)
        a_ang = math.atan2(ly / ry, lx / rx)
        front_w = max(0.0, -math.sin(a_ang)) ** 1.6
        arch_lift = 0.118 * front_w * max(0.0, 1.0 - zf / 0.36)
        lz = h * zf + arch_lift
        pos = P(lx, ly, lz)
        nrm = (M @ Vector((lx / max(rx * rx, 1e-4), ly / max(ry * ry, 1e-4), max(0.04, lz - h * 0.16) / max(h * h, 1e-4)))).normalized()
        return pos, nrm

    def _oval_spot(lat_c: float, lon_c: float, r_lat: float, r_lon: float, tilt_deg: float = 0.0):
        """Crisp flush golden-yellow oval spot cleanly conforming to the towering dome curvature."""
        n_b = 14
        tr = math.radians(tilt_deg)
        ct, st = math.cos(tr), math.sin(tr)
        ring_in, ring_mid, ring_out = [], [], []
        p_ctr, n_ctr = _dome_surf(lat_c, lon_c)
        for i in range(n_b):
            ang = 2.0 * math.pi * i / n_b
            ca, sa = math.cos(ang), math.sin(ang)
            d_la = r_lat * (sa * ct - ca * st)
            d_lo = r_lon * (ca * ct + sa * st)
            la = max(16.0, min(87.0, lat_c + d_la))
            lo = lon_c + d_lo / max(0.32, math.cos(math.radians(la)))
            p, n = _dome_surf(la, lo)
            ring_in.append(p - n * 0.014)
            ring_mid.append(p + n * 0.0032)
            p_m, n_m = _dome_surf((lat_c + la) * 0.5, (lon_c + lo) * 0.5)
            ring_out.append(p_m + n_m * 0.0052)
        vr_b = body.loft([ring_in, ring_mid, ring_out], lambda k, _i: "spot_rim" if k == 0 else "spot", closed=True, cap_start="spot_rim")
        body.fan(vr_b[-1], p_ctr + n_ctr * 0.0060, "spot")

    with mat_slot(body, "matte"):
        vr = body.loft(rings_cap, cap_pal, cap_start=None, cap_end=None)
        body.fan(vr[0][::-1], P(0.0, 0.0, h * 0.08), "gill_dk")
        body.fan(vr[-1], P(0.0, 0.0, h * 1.005), "cap_hi")
        # 28 crisp dark radial gill pleats clearly visible inside the front arch framing Joe's face
        for gi in range(28):
            ang = -math.pi / 2 + 2.0 * math.pi * gi / 28.0
            front_w = max(0.0, -math.sin(ang)) ** 1.6
            lift_in = 0.075 * front_w
            lift_out = 0.112 * front_w
            g_in = P(rx * 0.36 * math.cos(ang), ry * 0.36 * math.sin(ang), h * 0.065 + lift_in)
            g_out = P(rx * 0.93 * math.cos(ang), ry * 0.93 * math.sin(ang), -0.010 + lift_out)
            body.cone(g_in, g_out, 0.024, "gill_dk" if gi % 2 else "gill_rib", segs=4, r_tip=0.008)

        # 11 crisp flush golden-yellow oval spots balanced across front, crown, and flanks
        oval_spots = [
            (65.0, 0.0, 9.5, 19.5, 0.0),
            (37.0, 32.0, 10.5, 18.0, -18.0),
            (37.0, -32.0, 10.5, 18.0, 18.0),
            (24.0, 68.0, 8.5, 14.5, 14.0),
            (24.0, -68.0, 8.5, 14.5, -14.0),
            (41.0, 102.0, 11.0, 19.0, 12.0),
            (41.0, -102.0, 11.0, 19.0, -12.0),
            (59.0, 134.0, 9.5, 17.0, -16.0),
            (59.0, -134.0, 9.5, 17.0, 16.0),
            (28.0, 158.0, 10.0, 18.0, 8.0),
            (28.0, -158.0, 10.0, 18.0, -8.0),
        ]
        for lat_c, lon_c, r_la, r_lo, tilt_s in oval_spots:
            _oval_spot(lat_c, lon_c, r_la, r_lo, tilt_s)

    # Bold fierce sharp white-tipped articulated lobster pincer claws reaching dynamically forward
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = V(0.24 * side, -0.09, 0.265)
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.078, 0.078, 0.072, "shell", segs=9, rings=5)
        body.tag = tag
        el = V(0.43 * side, -0.15, 0.295)
        wr = V(0.42 * side, -0.32, 0.255)
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.074, 0.074, 0.068, "main", segs=8, rings=5)
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.068, 0.064), (0.062, 0.058), (0.076, 0.070)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(el, 0.070, 0.070, 0.066, "shell", segs=8, rings=5)
            claw_fwd = V(-0.32 * side, -0.93, -0.14).normalized()
            _parasect_lobster_claw(
                body,
                side,
                wr + V(0.0, -0.025, -0.012),
                claw_fwd,
                "main",
                "shell",
                "claw_in",
                "horn",
            )

    # 4 sleek articulated crab/insect legs (2 per side) solidly grounded at Z=0
    with mat_slot(body, "matte"):
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            leg_specs = (
                (0.01, -0.17, 0.49, 0.33, 0.59),
                (0.21, 0.21, 0.47, 0.31, 0.57),
            )
            for y_off, dy, kx, kz, fx in leg_specs:
                hp = V(0.23 * side, y_off, 0.218)
                body.tag = "body"
                body.sphere(hp, 0.062, 0.062, 0.056, "shell", segs=8, rings=4)
                body.tag = tag
                kn = V(kx * side, y_off + dy * 0.42, kz)
                ak = V((fx - 0.045) * side, y_off + dy * 0.86, 0.115)
                ft = V(fx * side, y_off + dy, 0.008)
                body.sphere(hp, 0.056, 0.056, 0.052, "main", segs=8, rings=4)
                catmull_tube(
                    body,
                    [hp, kn, ak, ft],
                    [(0.054, 0.050), (0.046, 0.042), (0.032, 0.030), (0.016, 0.016)],
                    segs=9,
                    samples=2,
                    pal_fn=lambda k, tot: "leg" if k >= tot - 2 else ("main" if k < 2 else "shell"),
                    cap_start="main",
                    cap_end="leg",
                )
                # Sleek angular knee armor cap + pointed tarsus claw tip
                body.cone(kn - V(0.02 * side, 0.0, 0.02), kn + V(0.028 * side, dy * 0.05, 0.045), 0.042, "shell", segs=6, r_tip=0.012)
                body.cone(ak + V(0.0, 0.0, -0.006), ft + V(0.018 * side, dy * 0.04, -0.008), 0.022, "leg", segs=6, r_tip=0.005)

    bones = [
        ("Root", None, (0.0, 0.05, 0.12), (0.0, 0.05, 0.28)),
        ("Body", "Root", (0.0, 0.05, 0.28), (0.0, -0.12, 0.28)),
        ("Head", "Body", (0.0, -0.12, 0.28), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.30, 0.27), (0.0, 0.44, 0.26)),
        ("Arm.L", "Body", (0.24, -0.09, 0.265), (0.34, -0.62, 0.14)),
        ("Arm.R", "Body", (-0.24, -0.09, 0.265), (-0.34, -0.62, 0.14)),
        ("Leg.L", "Root", (0.23, 0.11, 0.218), (0.58, 0.11, 0.02)),
        ("Leg.R", "Root", (-0.23, 0.11, 0.218), (-0.58, 0.11, 0.02)),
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
    # High-detail Gen-1 Meowth: wide expressive feline head with plush lateral cheek tufts,
    # black-tipped triangular cat ears deeply seated in skull, bold sweeping twin black cheek &
    # forehead whiskers, gleaming faceted oval gold koban with crisp dark etched center emblem,
    # clean tapered torso, mischievous beckoning stance, brown-dipped hind feet, and lush
    # high-curled spiral brown-tipped tail swept visibly into silhouette.
    head_c = (0.0, -0.022, 0.668)
    head_r = (0.214, 0.186, 0.172)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "coin_hi": "#fae284",
            "coin_rim": "#b88218",
            "coin_dk": "#2e1f10",
            "nail": "#f6eed8",
            "paw": "#7a502c",
            "ear_in": "#e3c598",
            "ear_dk": "#1f1812",
            "whisk": "#1b140f",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.68, 0.64),
        sculpt_segs=20,
        sculpt_rings=10,
    )

    body.tag = "head"
    with mat_slot(body, "matte"):
        # Sculpted feline cheek fullness + plush twin-tufted Gen-1 Meowth cheek ruffs
        for side in (1, -1):
            body.sphere((0.128 * side, head_c[1] - 0.028, head_c[2] - 0.040), 0.084, 0.068, 0.058, "main", segs=10, rings=5)
            for dz_t, x_tip, z_tip, w_t in (
                (0.012, 0.288, 0.024, 0.054),
                (-0.036, 0.260, -0.054, 0.046),
            ):
                tb = V(0.150 * side, head_c[1] - 0.004, head_c[2] - 0.022 + dz_t)
                tm = V(0.218 * side, head_c[1] - 0.004, head_c[2] - 0.022 + (dz_t + z_tip) * 0.5)
                tt = V(x_tip * side, head_c[1] - 0.002, head_c[2] - 0.022 + z_tip)
                curved_blade(body, tb, tm, tt, w_t, w_t * 0.88, w_t * 0.68, "main", "hi", up_hint=V(0.0, -1.0, 0.15))

        # Black-tipped triangular cat ears deeply seated into skull
        for side in (1, -1):
            ear_pts = [
                (V(0.082 * side, head_c[1] + 0.014, head_c[2] + head_r[2] * 0.26), 0.146, 0.062),
                (V(0.126 * side, head_c[1] + 0.014, head_c[2] + head_r[2] * 0.78), 0.132, 0.052),
                (V(0.172 * side, head_c[1] + 0.015, head_c[2] + head_r[2] * 1.24), 0.100, 0.040),
                (V(0.208 * side, head_c[1] + 0.018, head_c[2] + head_r[2] * 1.56), 0.064, 0.028),
                (V(0.230 * side, head_c[1] + 0.022, head_c[2] + head_r[2] * 1.76), 0.028, 0.016),
            ]
            ear_rings = []
            for idx_e, (ep, ew, eth) in enumerate(ear_pts):
                tan_e = ear_pts[min(idx_e + 1, 4)][0] - ear_pts[max(idx_e - 1, 0)][0]
                u_e, v_e = core.ortho_frame(tan_e, V(0.0, -1.0, 0.15))
                if side < 0:
                    u_e = -u_e
                front_dir = v_e if v_e.y < 0 else -v_e
                back_dir = -front_dir
                hw, ht = ew * 0.5, eth * 0.5
                ear_rings.append([
                    ep + u_e * (hw * 0.64) + front_dir * (ht * 0.15),
                    ep + u_e * (hw * 0.28) + front_dir * (ht * 0.36),
                    ep - u_e * (hw * 0.28) + front_dir * (ht * 0.36),
                    ep - u_e * (hw * 0.64) + front_dir * (ht * 0.15),
                    ep - u_e * hw + back_dir * (ht * 0.22),
                    ep - u_e * (hw * 0.45) + back_dir * (ht * 0.96),
                    ep + u_e * (hw * 0.45) + back_dir * (ht * 0.96),
                    ep + u_e * hw + back_dir * (ht * 0.22),
                ])
            if side < 0:
                ear_rings = [r[::-1] for r in ear_rings]
            vr_ear = body.loft(
                ear_rings,
                lambda k, idx: "ear_in" if (k < 2 and ((idx in (0, 1, 2)) if side > 0 else (idx in (5, 6, 7)))) else "ear_dk",
                cap_start="ear_dk",
            )
            body.fan(vr_ear[-1], ear_pts[-1][0] + V(0.016 * side, 0.004, 0.022), "ear_dk")

        # Bold sweeping twin black whiskers per cheek + curved forehead whisker tufts
        for side in (1, -1):
            for dz, tz, ty, span in ((0.026, 0.068, 0.072, 0.215), (-0.014, -0.048, 0.064, 0.205)):
                wb = V((head_c[0] + head_r[0] * 0.72) * side, head_c[1] - head_r[1] * 0.16, head_c[2] - 0.024 + dz)
                wm = V((head_c[0] + head_r[0] * 0.72 + span * 0.52) * side, head_c[1] - head_r[1] * 0.16 + ty * 0.45, head_c[2] - 0.024 + (dz + tz) * 0.52)
                wt = V((head_c[0] + head_r[0] * 0.72 + span) * side, head_c[1] - head_r[1] * 0.16 + ty, head_c[2] - 0.024 + tz)
                catmull_tube(
                    body,
                    [wb, wm, wt],
                    [(0.0085, 0.0085), (0.0056, 0.0056), (0.0022, 0.0022)],
                    segs=6,
                    samples=3,
                    pal_fn="whisk",
                    cap_start="whisk",
                    cap_end="whisk",
                )
            fb = V(0.054 * side, head_c[1] - 0.024, head_c[2] + head_r[2] * 0.68)
            fm = V(0.092 * side, head_c[1] - 0.042, head_c[2] + head_r[2] + 0.062)
            ft = V(0.132 * side, head_c[1] - 0.022, head_c[2] + head_r[2] + 0.120)
            catmull_tube(
                body,
                [fb, fm, ft],
                [(0.0090, 0.0090), (0.0058, 0.0058), (0.0022, 0.0022)],
                segs=6,
                samples=3,
                pal_fn="whisk",
                cap_start="whisk",
                cap_end="whisk",
            )

    # Gleaming faceted oval golden Koban forehead coin with crisp DARK etched center emblem
    p, n = sphere_dir(head_c, head_r, 47.0, 0.0, -0.006)
    n_coin = (n + V(0.0, -0.18, 0.0)).normalized()
    u_ax = V(1.0, 0.0, 0.0)
    v_ax = u_ax.cross(n_coin).normalized()
    front_p = p + n_coin * 0.017
    with mat_slot(body, "metal"):
        pts = [front_p + u_ax * (0.052 * math.cos(a)) + v_ax * (0.074 * math.sin(a)) for a in (2 * math.pi * i / 16 for i in range(16))]
        body.bevel_plate(pts, -n_coin * 0.030, "coin", pal_back="coin_rim", pal_rim="coin_rim", bevel=0.30)
    with mat_slot(body, "matte"):
        bar_c = front_p + n_coin * 0.0025
        catmull_tube(
            body,
            [bar_c - v_ax * 0.042, bar_c + v_ax * 0.042],
            [(0.0065, 0.0038), (0.0065, 0.0038)],
            segs=6,
            samples=1,
            pal_fn="coin_dk",
            cap_start="coin_dk",
            cap_end="coin_dk",
            up_hint=n_coin,
        )
        for dz_bar in (-0.025, 0.0, 0.025):
            bp = bar_c + v_ax * dz_bar
            catmull_tube(
                body,
                [bp - u_ax * 0.022, bp + u_ax * 0.022],
                [(0.0046, 0.0030), (0.0046, 0.0030)],
                segs=5,
                samples=1,
                pal_fn="coin_dk",
                cap_start="coin_dk",
                cap_end="coin_dk",
                up_hint=n_coin,
            )

    # Agile upright tapered feline torso (clean tucked pelvis, rounded belly, trim shoulders)
    body.tag = "body"
    segs = 18
    rows = [
        (0.265, 0.014, 0.104, 0.094),
        (0.310, 0.008, 0.132, 0.118),
        (0.365, 0.002, 0.134, 0.120),
        (0.425, -0.004, 0.114, 0.102),
        (0.485, -0.010, 0.092, 0.086),
        (0.532, -0.016, 0.082, 0.078),
    ]

    def torso_pal(k, i):
        return "hi" if (i in core.ring_front_set(segs, 3) and k in (1, 2, 3)) else "main"

    with mat_slot(body, "matte"):
        vloft(body, rows, segs, torso_pal, cap_start="main", cap_end="main")
        neck_bridge(body, (0.0, -0.018, 0.51), 0.082, 0.076, head_c, (1, 1, 1), "main", segs=14, head_r=head_r)
        for side in (1, -1):
            body.sphere(V(0.076 * side, 0.010, 0.285), 0.068, 0.072, 0.064, "main", segs=10, rings=5)

    # Agile digitigrade feline hind legs with dark-brown dipped hind feet & cream claws
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hp = V(0.084 * side, 0.008, 0.276)
        body.sphere(hp, 0.060, 0.062, 0.056, "main", segs=10, rings=5)
        body.tag = tag
        kn = V(0.098 * side, -0.048, 0.165)
        hk = V(0.100 * side, 0.018, 0.090)
        an = V(0.100 * side, -0.024, 0.030)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hp, kn, hk],
                [(0.058, 0.062), (0.043, 0.046), (0.035, 0.037)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="paw",
            )
            catmull_tube(
                body,
                [hk, an, V(0.100 * side, -0.028, 0.014)],
                [(0.036, 0.038), (0.034, 0.036), (0.032, 0.034)],
                segs=10,
                samples=2,
                pal_fn="paw",
                cap_start="paw",
                cap_end="paw",
            )
            arched_paw(
                body,
                0.100 * side,
                -0.048,
                0.0,
                0.102,
                0.152,
                0.048,
                "paw",
                pal_claw="nail",
                claw_count=3,
                claw_len=0.028,
                claw_r=0.008,
                toe_pal="paw",
            )

    # Charming bipedal mischievous waving stance: left paw waving forward, right arm relaxed
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh_in = V(0.082 * side, -0.008, 0.482)
        body.sphere(V(0.104 * side, -0.010, 0.482), 0.046, 0.046, 0.044, "main", segs=9, rings=5)
        body.tag = tag
        sh = V(0.106 * side, -0.010, 0.482)
        if side == 1:
            el = V(0.228 * side, -0.036, 0.440)
            fa = V(0.312 * side, -0.105, 0.505)
            wr = V(0.320 * side, -0.158, 0.558)
            palm_c = wr + V(-0.004, -0.012, 0.018)
            fwd = V(-0.18, -0.84, 0.51).normalized()
            up_v = V(0.0, 0.51, 0.86).normalized()
        else:
            el = V(0.184 * side, -0.034, 0.396)
            fa = V(0.205 * side, -0.102, 0.338)
            wr = V(0.196 * side, -0.152, 0.292)
            palm_c = wr + V(0.008, -0.012, -0.014)
            fwd = V(0.12, -0.78, -0.61).normalized()
            up_v = V(0.0, 0.61, -0.79).normalized()
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_in, sh, el, fa, wr],
                [(0.038, 0.038), (0.040, 0.040), (0.034, 0.034), (0.032, 0.032), (0.030, 0.030)],
                segs=10,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(palm_c, 0.040, 0.028, 0.042, "main", segs=10, rings=5)
            for df in (-0.022, 0.0, 0.022):
                fb = palm_c + up_v * (0.022 if side == 1 else 0.012) + V(df, -0.006, 0.0)
                ft = fb + (V(df * 0.45, -0.014, 0.032) if side == 1 else fwd * 0.028)
                digit(body, fb, ft, 0.013, 0.009, "main", pal_claw="nail", claw_len=0.015, segs=5)
            th_b = palm_c + V(-0.026 * side, -0.008, 0.002)
            th_t = th_b + (V(-0.020 * side, -0.014, 0.018) if side == 1 else fwd * 0.020 + V(-0.014 * side, 0.0, 0.006))
            digit(body, th_b, th_t, 0.011, 0.008, "main", pal_claw="nail", claw_len=0.011, segs=5)

    # Lush high-curled spiral brown-tipped cat tail angled clearly into Front, 3/4, and Side silhouettes
    body.tag = "tail"
    base_pts = [
        V(0.0, 0.090, 0.270),
        V(-0.115, 0.225, 0.245),
        V(-0.245, 0.340, 0.335),
        V(-0.325, 0.355, 0.475),
        V(-0.355, 0.300, 0.585),
    ]
    curl_c = V(-0.285, 0.235, 0.595)
    spiral = []
    for a_deg, r in ((0, 0.115), (55, 0.102), (115, 0.088), (175, 0.074), (235, 0.060), (295, 0.046), (355, 0.034), (410, 0.022)):
        a = math.radians(a_deg)
        spiral.append(curl_c + V(-0.62 * r * math.cos(a), 0.78 * r * math.cos(a), r * math.sin(a)))
    tail_pts = base_pts + spiral[1:]
    radii = [(0.048, 0.048), (0.044, 0.044), (0.040, 0.040), (0.037, 0.037), (0.034, 0.034)] + [
        (0.032 - 0.0016 * j, 0.032 - 0.0016 * j) for j in range(len(spiral) - 1)
    ]
    n_seg_total = (len(tail_pts) - 1) * 3
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            tail_pts,
            radii,
            segs=12,
            samples=3,
            pal_fn=lambda k, _i: "paw" if k >= int(0.56 * n_seg_total) else "main",
            cap_start="main",
            cap_end="paw",
        )

    bones = [
        ("Root", None, (0.0, 0.015, 0.13), (0.0, 0.015, 0.27)),
        ("Body", "Root", (0.0, 0.015, 0.27), (0.0, -0.018, 0.51)),
        ("Head", "Body", (0.0, -0.018, 0.51), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.090, 0.270), (-0.305, 0.275, 0.580)),
        ("Arm.L", "Body", (0.106, -0.010, 0.482), (0.320, -0.158, 0.558)),
        ("Arm.R", "Body", (-0.106, -0.010, 0.482), (-0.196, -0.152, 0.292)),
        ("Leg.L", "Root", (0.084, 0.008, 0.276), (0.100, -0.018, 0.03)),
        ("Leg.R", "Root", (-0.084, 0.008, 0.276), (-0.100, -0.018, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #053 Persian
# --------------------------------------------------------------------------------------
def build_persian(spec: dict):
    # Sleek, regal, muscular Gen-1 Siamese panther-cat: broader sculpted feline cheeks with
    # long crisp curving black whiskers (3 per side), gleaming faceted crimson forehead jewel,
    # black-rimmed triangular cat ears deeply seated, muscular feline shoulders, slender arched
    # torso, powerful panther haunches tapering to neat paws, and graceful curled panther tail.
    head_c = (0.0, -0.43, 0.68)
    head_r = (0.178, 0.156, 0.146)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"nail": "#f5eedc", "tan": "#d8be92", "ear_dk": "#1f1916", "pad": "#c4847a", "gem_hi": "#ff6a70"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.68, 0.64),
        sculpt_segs=20,
        sculpt_rings=10,
    )
    body.tag = "head"
    with mat_slot(body, "matte"):
        # Broader sculpted feline cheek ruffs + swept lynx cheek tufts framing Joe's face
        for side in (1, -1):
            body.sphere((0.128 * side, head_c[1] - 0.016, head_c[2] - 0.044), 0.088, 0.072, 0.060, "main", segs=10, rings=6)
            body.sphere((0.102 * side, head_c[1] - 0.032, head_c[2] - 0.072), 0.066, 0.056, 0.044, "hi", segs=9, rings=5)
            tb = V(0.162 * side, head_c[1] - 0.004, head_c[2] - 0.034)
            tm = V(0.214 * side, head_c[1] + 0.008, head_c[2] - 0.024)
            tt = V(0.262 * side, head_c[1] + 0.020, head_c[2] - 0.010)
            curved_blade(body, tb, tm, tt, 0.052, 0.046, 0.032, "main", "hi", up_hint=V(0.0, -1.0, 0.15))

        # Smoothly integrated cream feline jaw & muzzle cushion cleanly below Joe's chin
        body.sphere((0.0, head_c[1] - 0.104, head_c[2] - 0.104), 0.080, 0.058, 0.038, "main", segs=12, rings=6)
        for side in (1, -1):
            body.sphere((0.038 * side, head_c[1] - 0.118, head_c[2] - 0.098), 0.044, 0.038, 0.026, "main", segs=8, rings=5)
        body.sphere((0.0, head_c[1] - 0.108, head_c[2] - 0.120), 0.054, 0.044, 0.024, "main", segs=8, rings=5)

        # Black-rimmed triangular cat ears deeply seated into skull
        for side in (1, -1):
            ear_pts = [
                (V(0.072 * side, head_c[1] + 0.016, head_c[2] + head_r[2] * 0.26), 0.138, 0.054),
                (V(0.108 * side, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.78), 0.124, 0.046),
                (V(0.144 * side, head_c[1] + 0.015, head_c[2] + head_r[2] * 1.20), 0.094, 0.036),
                (V(0.172 * side, head_c[1] + 0.018, head_c[2] + head_r[2] * 1.50), 0.062, 0.026),
                (V(0.190 * side, head_c[1] + 0.022, head_c[2] + head_r[2] * 1.68), 0.026, 0.015),
            ]
            ear_rings = []
            for idx_e, (ep, ew, eth) in enumerate(ear_pts):
                tan_e = ear_pts[min(idx_e + 1, 4)][0] - ear_pts[max(idx_e - 1, 0)][0]
                u_e, v_e = core.ortho_frame(tan_e, V(0.0, -1.0, 0.15))
                if side < 0:
                    u_e = -u_e
                front_dir = v_e if v_e.y < 0 else -v_e
                back_dir = -front_dir
                hw, ht = ew * 0.5, eth * 0.5
                ear_rings.append([
                    ep + u_e * (hw * 0.64) + front_dir * (ht * 0.15),
                    ep + u_e * (hw * 0.28) + front_dir * (ht * 0.36),
                    ep - u_e * (hw * 0.28) + front_dir * (ht * 0.36),
                    ep - u_e * (hw * 0.64) + front_dir * (ht * 0.15),
                    ep - u_e * hw + back_dir * (ht * 0.22),
                    ep - u_e * (hw * 0.45) + back_dir * (ht * 0.96),
                    ep + u_e * (hw * 0.45) + back_dir * (ht * 0.96),
                    ep + u_e * hw + back_dir * (ht * 0.22),
                ])
            if side < 0:
                ear_rings = [r[::-1] for r in ear_rings]
            vr_ear = body.loft(
                ear_rings,
                lambda k, idx: "tan" if (k < 3 and ((idx in (0, 1, 2)) if side > 0 else (idx in (5, 6, 7)))) else "ear_dk",
                cap_start="ear_dk",
            )
            body.fan(vr_ear[-1], ear_pts[-1][0] + V(0.012 * side, 0.004, 0.018), "ear_dk")

    # Gleaming faceted crimson forehead jewel cleanly above Joe's brow (ZERO face clipping!)
    p_gem, n_gem = sphere_dir(head_c, head_r, 47.0, 0.0, 0.001)
    n_g = (n_gem + V(0.0, -0.14, 0.0)).normalized()
    u_g, v_g = core.ortho_frame(n_g, V(0.0, 0.0, 1.0))
    with mat_slot(body, "matte"):
        gem_bezel = [p_gem - n_g * 0.016 + u_g * (0.040 * math.cos(2.0 * math.pi * i / 8)) + v_g * (0.048 * math.sin(2.0 * math.pi * i / 8)) for i in range(8)]
        body.bevel_plate(gem_bezel, n_g * 0.022, "ear_dk", "ear_dk", "ear_dk", bevel=0.26)
    with mat_slot(body, "gloss"):
        gem_r0 = [p_gem + n_g * 0.002 + u_g * (0.032 * math.cos(2.0 * math.pi * i / 8)) + v_g * (0.040 * math.sin(2.0 * math.pi * i / 8)) for i in range(8)]
        gem_r1 = [p_gem + n_g * 0.016 + u_g * (0.020 * math.cos(2.0 * math.pi * i / 8)) + v_g * (0.028 * math.sin(2.0 * math.pi * i / 8)) for i in range(8)]
        vr_gem = body.loft([gem_r0, gem_r1], lambda _k, i: "gem_hi" if i in (1, 2, 3) else "gem", cap_start="gem")
        body.fan(vr_gem[-1], p_gem + n_g * 0.024, "gem_hi")

    # 3 long crisp curving black whiskers per side deeply rooted in broad feline cheeks
    with mat_slot(body, "matte"):
        for side in (1, -1):
            for dz, tz, ty, span in (
                (0.026, 0.062, 0.034, 0.255),
                (0.000, -0.004, 0.024, 0.265),
                (-0.026, -0.070, 0.018, 0.245),
            ):
                b_w = V((head_c[0] + head_r[0] * 0.74) * side, head_c[1] - head_r[1] * 0.22, head_c[2] - 0.036 + dz)
                m_w = V((head_c[0] + head_r[0] * 0.74 + span * 0.52) * side, head_c[1] - head_r[1] * 0.22 + ty * 0.45, head_c[2] - 0.036 + (dz + tz) * 0.50)
                t_w = V((head_c[0] + head_r[0] * 0.74 + span) * side, head_c[1] - head_r[1] * 0.22 + ty, head_c[2] - 0.036 + tz)
                catmull_tube(
                    body,
                    [b_w, m_w, t_w],
                    [(0.0076, 0.0076), (0.0050, 0.0050), (0.0020, 0.0020)],
                    segs=6,
                    samples=3,
                    pal_fn="ear_dk",
                    cap_start="ear_dk",
                    cap_end="ear_dk",
                )

    # Sleek, regal, muscular lithe cream panther-cat torso with arched ribcage & tucked waist
    body.tag = "body"
    segs = 20
    rows = [
        (-0.35, 0.498, 0.118, 0.126),
        (-0.24, 0.452, 0.168, 0.184),
        (-0.11, 0.460, 0.142, 0.154),
        (0.05, 0.488, 0.110, 0.120),
        (0.19, 0.488, 0.138, 0.142),
        (0.31, 0.468, 0.162, 0.164),
        (0.42, 0.448, 0.106, 0.106),
    ]
    with mat_slot(body, "matte"):
        yloft(body, rows, segs, lambda k, i: "hi" if (i in (0, 1, segs - 1) and k in (1, 2, 3, 4)) else "main", cap_start="main", cap_end="main")
        neck_bridge(body, (0.0, -0.32, 0.515), 0.124, 0.120, head_c, (1, 1, 1), "main", pal_front="hi", segs=14, head_r=head_r)
        body.sphere(V(0.0, -0.305, 0.450), 0.120, 0.112, 0.132, "hi", segs=12, rings=6)
        # Muscular feline shoulders & powerful panther haunch saddles
        for side in (1, -1):
            body.sphere(V(0.128 * side, -0.220, 0.452), 0.088, 0.120, 0.122, "main", segs=10, rings=6)
            body.sphere(V(0.128 * side, 0.275, 0.458), 0.094, 0.134, 0.130, "main", segs=10, rings=6)

    # Graceful muscular feline shoulders tapering through athletic forelegs to neat paws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere(V(0.132 * side, -0.230, 0.442), 0.084, 0.098, 0.102, "main", segs=10, rings=5)
        body.tag = tag
        sh = V(0.136 * side, -0.230, 0.442)
        el = V(0.128 * side, -0.155, 0.262)
        wr = V(0.098 * side, -0.242, 0.066)
        pw = V(0.096 * side, -0.262, 0.020)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh, el, wr, pw],
                [(0.078, 0.094), (0.056, 0.064), (0.038, 0.042), (0.031, 0.034)],
                segs=10,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(el, 0.056, 0.064, 0.058, "main", segs=9, rings=4)
            body.sphere(wr, 0.036, 0.040, 0.034, "main", segs=8, rings=4)
            arched_paw(body, 0.096 * side, -0.276, 0.0, 0.074, 0.110, 0.042, "main", pal_claw="nail", claw_count=3, claw_len=0.022, claw_r=0.007, toe_pal="hi")

    # Powerful panther haunches tapering through swept athletic hocks to neat hind paws
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere(V(0.124 * side, 0.265, 0.445), 0.090, 0.108, 0.104, "main", segs=10, rings=5)
        body.tag = tag
        hp = V(0.128 * side, 0.265, 0.445)
        kn = V(0.132 * side, 0.158, 0.276)
        hk = V(0.116 * side, 0.342, 0.145)
        ak = V(0.112 * side, 0.252, 0.048)
        pw = V(0.112 * side, 0.236, 0.018)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hp, kn, hk, ak, pw],
                [(0.088, 0.110), (0.064, 0.078), (0.044, 0.052), (0.034, 0.038), (0.031, 0.034)],
                segs=10,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(ak, 0.034, 0.038, 0.034, "main", segs=8, rings=4)
            arched_paw(body, 0.112 * side, 0.222, 0.0, 0.078, 0.114, 0.042, "main", pal_claw="nail", claw_count=3, claw_len=0.022, claw_r=0.007, toe_pal="hi")

    # Long graceful curled panther tail (cleanly framed inside side view & arched slightly aside for front silhouette)
    body.tag = "tail"
    base_pts = [
        V(0.0, 0.37, 0.455),
        V(-0.045, 0.54, 0.378),
        V(-0.095, 0.70, 0.458),
        V(-0.120, 0.77, 0.605),
        V(-0.115, 0.75, 0.725),
    ]
    cc = V(-0.105, 0.640, 0.742)
    spiral = []
    for a_deg, r in ((0, 0.112), (60, 0.098), (120, 0.084), (180, 0.070), (240, 0.056), (300, 0.042), (360, 0.030)):
        a = math.radians(a_deg)
        spiral.append(cc + V(0.015, r * math.cos(a), r * math.sin(a)))
    tail_pts = base_pts + spiral[1:]
    radii = [(0.058, 0.056), (0.049, 0.047), (0.042, 0.040), (0.037, 0.035), (0.034, 0.032)] + [
        (0.032 - 0.0018 * j, 0.030 - 0.0018 * j) for j in range(len(spiral) - 1)
    ]
    with mat_slot(body, "matte"):
        catmull_tube(body, tail_pts, radii, segs=12, samples=3, pal_fn=lambda k, total: "hi" if k >= total - 5 else "main", cap_start="main", cap_end="tan")

    bones = [
        ("Root", None, (0.0, 0.02, 0.20), (0.0, 0.02, 0.45)),
        ("Body", "Root", (0.0, 0.02, 0.45), (0.0, -0.32, 0.515)),
        ("Head", "Body", (0.0, -0.32, 0.515), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.37, 0.455), (-0.115, 0.75, 0.725)),
        ("Arm.L", "Root", (0.136, -0.230, 0.442), (0.096, -0.276, 0.03)),
        ("Arm.R", "Root", (-0.136, -0.230, 0.442), (-0.096, -0.276, 0.03)),
        ("Leg.L", "Root", (0.128, 0.265, 0.445), (0.112, 0.222, 0.03)),
        ("Leg.R", "Root", (-0.128, 0.265, 0.445), (-0.112, 0.222, 0.03)),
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
    # Iconic adorable Gen-1 Psyduck (#054):
    # - Large rounded duckling cranium with plump cheeks & 3 crisp volumetric jet-black crown spikes deeply seated
    # - Bold wide rounded cream-beige platypus duck bill cleanly seated beneath Joe's chin (ZERO gap or face clip!)
    # - Plump sunlit-yellow pear duck body (strict L/R symmetry, smooth neck & belly curvature)
    # - Chubby raised arms clutching both temples with webbed 3-digit duck hands
    # - Broad flat webbed cream-orange duck feet grounded cleanly on Z=0 + stubby upturned yellow tail (Tail -> Body)
    head_c = (0.0, -0.042, 0.722)
    head_r = (0.226, 0.206, 0.190)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "nostril": "#48321e",
            "bill_cream": "#fae3ad",
            "bill_under": "#edd090",
            "foot": "#f2b656",
            "foot_web": "#f9d68a",
            "foot_dk": "#d49236",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.64, 0.58),
        sculpt_segs=24,
        sculpt_rings=12,
    )

    def _psy_bill(c0: Vector):
        """Plump, wide, rounded cream-beige platypus bill emerging seamlessly from lower head."""
        # Stations from deep inside head (dy=+0.075) out to broad rounded tip (dy=-0.242)
        # (dy, dz, rx, rz_top, rz_bot, ridge)
        stations = (
            (0.075, 0.008, 0.132, 0.042, 0.036, 0.004),
            (0.015, 0.006, 0.160, 0.046, 0.038, 0.006),
            (-0.048, 0.002, 0.184, 0.045, 0.038, 0.007),
            (-0.112, -0.004, 0.196, 0.040, 0.034, 0.006),
            (-0.168, -0.006, 0.182, 0.033, 0.028, 0.004),
            (-0.210, -0.004, 0.136, 0.024, 0.020, 0.002),
            (-0.236, -0.001, 0.068, 0.014, 0.012, 0.000),
        )
        n_b = 24
        rings = []
        for dy, dz, rx, rzt, rzb, ridge in stations:
            ring = []
            for i in range(n_b):
                a = -math.pi / 2.0 + 2.0 * math.pi * i / n_b
                ca, sa = math.cos(a), math.sin(a)
                # Slightly flattened super-ellipse cross-section for authentic plump platypus paddle bill
                ca_s = core.sgn(ca) * (abs(ca) ** 0.88)
                sa_s = core.sgn(sa) * (abs(sa) ** 0.92)
                rz = rzt if sa >= 0.0 else rzb
                crest = ridge * (max(0.0, sa) ** 2.0)
                ring.append(V(c0.x + rx * ca_s, c0.y + dy, c0.z + dz + rz * sa_s + crest))
            rings.append(ring)

        def _bpal(_k, i):
            if i in (0, 1, n_b - 1, n_b - 2):
                return "bill_under"
            return "bill_cream"

        vr = body.loft(rings, _bpal, closed=True, cap_start="bill_cream")
        body.fan(vr[-1], V(c0.x, c0.y - 0.246, c0.z), "bill_cream")

    def _duck_hand(wr: Vector, side: int):
        """Broad sculpted webbed 3-clawed duck paddle hand hugging temple cleanly."""
        inward = V(-0.90 * side, -0.04, 0.42).normalized()
        fwd = V(-0.08 * side, -0.94, -0.26).normalized()
        palm_u = inward.cross(fwd).normalized()
        palm_v = fwd.cross(palm_u).normalized()
        palm_rings = [
            core.axis_ring(wr - inward * 0.010, palm_u, palm_v, 0.056, 0.032, 10),
            core.axis_ring(wr + inward * 0.016, palm_u, palm_v, 0.062, 0.030, 10),
            core.axis_ring(wr + inward * 0.038, palm_u, palm_v, 0.052, 0.024, 10),
        ]
        body.loft(palm_rings, "main", closed=True, cap_start="main", cap_end="main")
        # Splay 3 crisp webbed digits upward/backward along the temple (clear of face)
        dig_dir_base = V(-0.32 * side, 0.16, 0.93).normalized()
        dig_bases, dig_mids = [], []
        for f_off, f_len, f_rad in (
            (V(0.0, -0.034, 0.012), 0.064, 0.017),
            (V(0.0, 0.000, 0.018), 0.074, 0.019),
            (V(0.0, 0.034, 0.008), 0.062, 0.017),
        ):
            fb = wr + inward * 0.028 + f_off * 0.85
            d = (dig_dir_base + V(0.0, f_off.y * 9.5, 0.0)).normalized()
            fm = fb + d * (f_len * 0.55)
            ft = fb + d * f_len
            catmull_tube(
                body,
                [fb, fm, ft],
                [(f_rad, f_rad * 0.88), (f_rad * 0.78, f_rad * 0.72), (0.007, 0.007)],
                segs=8,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            dig_bases.append(fb + d * 0.010)
            dig_mids.append(fb + d * (f_len * 0.68))
        for j in range(2):
            body.bevel_plate(
                [dig_bases[j], dig_mids[j], dig_mids[j + 1], dig_bases[j + 1]],
                V(side * 0.012, 0.0, 0.0),
                "main",
                "main",
                "main",
                bevel=0.14,
            )

    def _webbed_duck_foot(side: int):
        """Broad flat 3-toed webbed cream-orange duck foot grounded cleanly at Z=0."""
        fx = 0.166 * side
        with mat_slot(body, "matte"):
            arched_paw(body, fx, -0.046, 0.0, 0.172, 0.168, 0.042, "foot", pal_claw=None, claw_count=0)
            base = V(fx, -0.070, 0.020)
            fwd = V(0.12 * side, -1.0, 0.0).normalized()
            lat = V(side, 0.12 * side, 0.0).normalized()
            webbed_digits(
                body,
                base,
                fwd,
                lat,
                n=3,
                spread=0.62,
                length=0.204,
                r0=0.028,
                r1=0.016,
                pal="foot",
                pal_web="foot_web",
                pal_claw=None,
                web_t=0.18,
                web_th=0.017,
            )

    # --- Plump cheeks + 3 volumetric jet-black crown spikes deeply seated ---
    body.tag = "head"
    crown = V(0.0, head_c[1] + 0.032, head_c[2] + head_r[2] * 0.56)
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere((0.122 * side, head_c[1] - 0.026, head_c[2] - 0.046), 0.108, 0.098, 0.084, "main", segs=14, rings=7)
        for dx, tx, ty, h, r0, r1 in (
            (-0.042, -0.106, 0.072, 0.178, 0.027, 0.020),
            (0.0, 0.0, 0.098, 0.214, 0.031, 0.023),
            (0.042, 0.106, 0.072, 0.178, 0.027, 0.020),
        ):
            b = crown + V(dx * 0.36, 0.0, 0.0)
            m = crown + V(tx * 0.48, ty * 0.36, h * 0.52)
            t = crown + V(tx, ty, h)
            catmull_tube(
                body,
                [b, m, t],
                [(r0, r0 * 0.92), (r1, r1 * 0.90), (0.004, 0.004)],
                segs=8,
                samples=3,
                pal_fn="inner",
                cap_start="inner",
                cap_end="inner",
                up_hint=V(0, 1, 0),
            )

    # --- Bold wide rounded cream-beige duck bill cleanly seated beneath Joe's chin (chin >= 0.640) ---
    bill_z = head_c[2] - head_r[2] * 0.74
    bill_y0 = head_c[1] - head_r[1] * 0.56
    with mat_slot(body, "matte"):
        _psy_bill(V(0.0, bill_y0, bill_z))
        for side in (1, -1):
            body.sphere((0.044 * side, bill_y0 - 0.104, bill_z + 0.043), 0.011, 0.017, 0.008, "nostril", segs=8, rings=4)

    # --- Plump sunlit-yellow pear duck body (strict L/R symmetry, smooth curvature) ---
    body.tag = "body"
    segs = 24
    rows = [
        (0.068, 0.006, 0.208, 0.196),
        (0.112, 0.012, 0.296, 0.276),
        (0.174, 0.016, 0.344, 0.322),
        (0.246, 0.016, 0.356, 0.334),
        (0.320, 0.012, 0.340, 0.318),
        (0.392, 0.004, 0.304, 0.284),
        (0.458, -0.008, 0.258, 0.244),
        (0.518, -0.020, 0.214, 0.202),
        (0.574, -0.032, 0.174, 0.166),
        (0.620, -0.038, 0.146, 0.138),
    ]
    with mat_slot(body, "matte"):
        vloft(body, rows, segs, "main", cap_start="main", cap_end="main")
        neck_bridge(body, (0.0, -0.038, 0.600), 0.144, 0.136, head_c, (1, 1, 1), "main", segs=18, head_r=head_r)

    # --- Expressive raised arms clutching both temples cleanly ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        sh = V(0.206 * side, -0.016, 0.512)
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.104, 0.098, 0.094, "main", segs=10, rings=6)
        body.tag = tag
        el = V(0.338 * side, -0.038, 0.588)
        wr = V(0.258 * side, -0.046, 0.706)
        with mat_slot(body, "matte"):
            body.sphere(sh, 0.088, 0.084, 0.080, "main", segs=10, rings=6)
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.088, 0.084), (0.078, 0.074), (0.058, 0.054)],
                segs=12,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            _duck_hand(wr, side)

    # --- Short chubby legs + wide webbed cream-orange duck feet grounded at Z=0 ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        hp = V(0.150 * side, 0.008, 0.142)
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere(hp, 0.106, 0.100, 0.086, "main", segs=10, rings=6)
        body.tag = tag
        ak = V(0.166 * side, -0.024, 0.024)
        with mat_slot(body, "matte"):
            body.sphere(hp, 0.092, 0.092, 0.078, "main", segs=10, rings=6)
            body.limb([(hp, 0.082, 0.084), (ak, 0.056, 0.058)], "foot_dk", segs=12, cap_start="foot_dk", cap_end="foot")
        _webbed_duck_foot(side)

    # --- Stubby tapered yellow tail (Tail parented to Body) ---
    body.tag = "tail"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [
                V(0.0, 0.220, 0.244),
                V(0.0, 0.340, 0.280),
                V(0.0, 0.428, 0.342),
                V(0.0, 0.484, 0.398),
            ],
            [(0.116, 0.108), (0.082, 0.076), (0.042, 0.038), (0.011, 0.011)],
            segs=14,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, 0.32)),
        ("Body", "Root", (0.0, 0.02, 0.32), (0.0, -0.032, 0.59)),
        ("Head", "Body", (0.0, -0.032, 0.59), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.220, 0.244), (0.0, 0.460, 0.375)),
        ("Arm.L", "Body", (0.206, -0.016, 0.512), (0.268, -0.046, 0.722)),
        ("Arm.R", "Body", (-0.206, -0.016, 0.512), (-0.268, -0.046, 0.722)),
        ("Leg.L", "Root", (0.150, 0.008, 0.142), (0.166, -0.098, 0.02)),
        ("Leg.R", "Root", (-0.150, 0.008, 0.142), (-0.166, -0.098, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# #055 Golduck
# --------------------------------------------------------------------------------------
def build_golduck(spec: dict):
    # Sleek athletic hydrodynamic kappa-swimmer Gen-1 Golduck (#055):
    # - 4 bold swept-back cobalt head crest spikes deeply seated on crown
    # - Gleaming faceted crimson forehead jewel centered cleanly above Joe's brow
    # - Sharp sculpted pale-blue-cream duck bill cleanly seated beneath Joe's chin (ZERO side-view gap!)
    # - Chiseled cobalt-blue V-taper chest & shoulders, smooth traps, trim waist & muscular hips
    # - Dynamic clawed webbed swimmer hands held ready
    # - Athletic tapered swimmer legs with webbed 3-clawed feet & long sweeping swimmer tail (Tail -> Body)
    head_c = (0.0, -0.132, 0.972)
    head_r = (0.148, 0.146, 0.142)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "nail": "#faf5e6",
            "web_cream": "#e8e9d6",
            "bill_hi": "#ebe9ce",
            "bill_sh": "#c4c8b4",
            "nostril": "#48504c",
            "gem_hi": "#ff6b6f",
            "gem_dk": "#8a121b",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.70, 0.64),
        sculpt_segs=22,
        sculpt_rings=12,
    )

    def _swept_fin(base, mid, tip, w_base, w_mid, th_base, th_mid, pal_top, pal_bot, up_hint):
        b, m, t = Vector(base), Vector(mid), Vector(tip)
        ctrl = m * 2.0 - (b + t) * 0.5
        ts = (0.0, 0.18, 0.38, 0.58, 0.78, 0.92, 1.0)
        pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in ts]
        ws = [
            w_base,
            w_base * 0.64 + w_mid * 0.40,
            w_mid,
            w_mid * 0.84,
            w_mid * 0.54,
            w_mid * 0.24,
            0.004,
        ]
        ths = [
            th_base,
            th_base * 0.90,
            th_mid,
            th_mid * 0.78,
            th_mid * 0.52,
            th_mid * 0.26,
            0.003,
        ]
        rings = []
        for idx_p, p in enumerate(pts):
            tan = pts[min(idx_p + 1, len(pts) - 1)] - pts[max(idx_p - 1, 0)]
            u, v = core.ortho_frame(tan, up_hint)
            hw, ht = ws[idx_p] * 0.5, ths[idx_p] * 0.5
            rings.append([
                p + u * hw,
                p + u * (hw * 0.52) + v * (ht * 0.78),
                p + v * (ht * 1.12),
                p - u * (hw * 0.52) + v * (ht * 0.78),
                p - u * hw,
                p - u * (hw * 0.52) - v * (ht * 0.66),
                p - v * (ht * 0.88),
                p + u * (hw * 0.52) - v * (ht * 0.66),
            ])
        vr = body.loft(
            rings[:-1],
            lambda _k, idx_f: pal_top if idx_f in (0, 1, 2, 3) else pal_bot,
            closed=True,
            cap_start=pal_bot,
        )
        tan_end = (t - pts[-2]).normalized()
        body.fan(vr[-1], t + tan_end * 0.010, pal_top)

    def _clawed_web_hand(wrist_p, fwd, side_v, up_v, pal_f, pal_w, pal_cl):
        wp = Vector(wrist_p)
        F = Vector(fwd).normalized()
        U = Vector(up_v).normalized()
        S = F.cross(U).normalized()
        if S.dot(Vector(side_v)) < 0.0:
            S = -S
        U = S.cross(F).normalized()

        palm_c = wp + F * 0.022
        palm_rings = [
            core.axis_ring(wp - F * 0.008, S, U, 0.044, 0.032, 10),
            core.axis_ring(palm_c, S, U, 0.058, 0.026, 10),
            core.axis_ring(palm_c + F * 0.036, S, U, 0.068, 0.020, 10),
        ]
        body.loft(palm_rings, pal_f, closed=True, cap_start=pal_f, cap_end=pal_f)

        bases, mids, outers = [], [], []
        spread = 0.58
        for j in range(3):
            f = -1.0 + j
            d = (F * math.cos(spread * f) + S * math.sin(spread * f) - U * 0.05).normalized()
            ln = 0.148 * (1.0 - 0.08 * abs(f))
            b_d = palm_c + d * 0.020
            m_d = palm_c + d * (ln * 0.52) - U * 0.005
            t_d = palm_c + d * ln - U * 0.016
            catmull_tube(
                body,
                [b_d, m_d, t_d],
                [(0.020, 0.014), (0.016, 0.011), (0.010, 0.008)],
                segs=8,
                samples=3,
                pal_fn=pal_f,
                cap_start=pal_f,
                cap_end=pal_f,
                up_hint=U,
            )
            with mat_slot(body, "gloss"):
                claw_dir = (d - U * 0.22).normalized()
                body.cone(t_d - d * 0.006, t_d + claw_dir * 0.058, 0.012, pal_cl, segs=6, r_tip=0.002, up_hint=U)
            bases.append(palm_c + d * 0.024)
            mids.append(palm_c + d * (ln * 0.56) - U * 0.003)
            outers.append(palm_c + d * (ln * 0.88) - U * 0.009)
        for j in range(2):
            web_poly = [bases[j], mids[j], outers[j], outers[j + 1], mids[j + 1], bases[j + 1]]
            body.bevel_plate(web_poly, U * 0.012, pal_w, pal_w, pal_w, bevel=0.14)

    def _sculpted_duck_bill(c0, length, w0, w1, th_top, th_bot, droop):
        c0 = Vector(c0)
        # Starts deep inside lower head (t=-0.22) and tapers into a sharp sculpted kappa beak
        stations = [
            (-0.22, w0 * 1.10, th_top * 1.16, th_bot * 1.16, -0.004),
            (0.00, w0 * 1.00, th_top * 1.04, th_bot * 1.04, 0.000),
            (0.22, w0 * 0.94, th_top * 0.96, th_bot * 0.94, droop * 0.14),
            (0.48, w1 * 0.96, th_top * 0.80, th_bot * 0.76, droop * 0.42),
            (0.72, w1 * 0.82, th_top * 0.58, th_bot * 0.54, droop * 0.72),
            (0.88, w1 * 0.50, th_top * 0.36, th_bot * 0.34, droop * 0.90),
            (0.97, w1 * 0.22, th_top * 0.20, th_bot * 0.18, droop * 0.96),
            (1.00, 0.010, th_top * 0.12, th_bot * 0.12, droop * 0.94),
        ]
        n_b = 18
        rings_b = []
        for t, rx_b, tz_u, tz_l, dz_b in stations:
            cy_b = c0.y - length * t
            cz_b = c0.z - dz_b
            ring_b = []
            for i in range(n_b):
                a = -math.pi * 0.5 + 2.0 * math.pi * i / n_b
                sa = math.sin(a)
                ca = math.cos(a)
                # Crisp central culmen beak ridge on top + sculpted duck-bill edge
                ridge = 0.014 * max(0.0, 1.0 - max(0.0, t) * 0.72) * (max(0.0, sa) ** 2.2)
                flange = 1.0 + 0.06 * (ca * ca) * (1.0 - max(0.0, t) * 0.4)
                rz_local = tz_u if sa >= 0 else tz_l
                ring_b.append(V(c0.x + rx_b * flange * ca, cy_b, cz_b + rz_local * sa + ridge))
            rings_b.append(ring_b)
        vr_b = body.loft(
            rings_b,
            lambda _k, idx_b: "bill_sh" if idx_b in (0, 1, 2, n_b - 3, n_b - 2, n_b - 1) else "bill_hi",
            closed=True,
            cap_start="bill_sh",
        )
        body.fan(vr_b[-1], V(c0.x, c0.y - length * 1.04, c0.z - droop * 0.92), "bill_hi")

    body.tag = "head"
    # 4 bold swept-back cobalt head crest spikes deeply seated on crown
    with mat_slot(body, "matte"):
        for side in (1, -1):
            _swept_fin(
                V(0.022 * side, head_c[1] + 0.012, head_c[2] + 0.044),
                V(0.050 * side, head_c[1] + 0.128, head_c[2] + 0.174),
                V(0.076 * side, head_c[1] + 0.278, head_c[2] + 0.270),
                0.068,
                0.078,
                0.056,
                0.044,
                "main",
                "dark",
                up_hint=V(0.28 * side, -0.58, 0.76),
            )
            _swept_fin(
                V(0.052 * side, head_c[1] + 0.016, head_c[2] + 0.012),
                V(0.118 * side, head_c[1] + 0.128, head_c[2] + 0.098),
                V(0.176 * side, head_c[1] + 0.246, head_c[2] + 0.156),
                0.062,
                0.070,
                0.050,
                0.038,
                "main",
                "dark",
                up_hint=V(0.18 * side, -0.52, 0.83),
            )

    # Gleaming faceted crimson forehead jewel centered cleanly above Joe's brow (brow <= 1.039)
    p_gem, n_gem = sphere_dir(head_c, head_r, 46.0, 0.0, 0.0)
    u_g = V(1.0, 0.0, 0.0)
    v_g = n_gem.cross(u_g).normalized()
    with mat_slot(body, "matte"):
        bez_pts = [
            p_gem - n_gem * 0.014 + u_g * (0.030 * math.cos(a)) + v_g * (0.038 * math.sin(a))
            for a in [2 * math.pi * k / 8 for k in range(8)]
        ]
        body.bevel_plate(bez_pts, n_gem * 0.014, "dark", "dark", "dark", bevel=0.20)
    with mat_slot(body, "gloss"):
        gem_pts = [
            p_gem - n_gem * 0.002 + u_g * (0.023 * math.cos(a)) + v_g * (0.030 * math.sin(a))
            for a in [2 * math.pi * k / 8 for k in range(8)]
        ]
        body.bevel_plate(gem_pts, n_gem * 0.018, "gem", "gem_hi", "gem_dk", bevel=0.46)

    # Sharp sculpted pale-blue-cream duck bill cleanly seated beneath Joe's chin (chin >= 0.905)
    bill_z = head_c[2] - head_r[2] * 0.70
    bill_y0 = head_c[1] - head_r[1] * 0.36
    with mat_slot(body, "matte"):
        body.sphere((0.0, bill_y0 + 0.016, bill_z + 0.006), 0.106, 0.096, 0.044, "main", segs=14, rings=6)
        _sculpted_duck_bill((0.0, bill_y0 - 0.014, bill_z), 0.232, 0.082, 0.072, 0.028, 0.022, 0.026)
        for side in (1, -1):
            body.sphere((0.019 * side, bill_y0 - 0.114, bill_z + 0.020), 0.0065, 0.013, 0.004, "nostril", segs=6, rings=3)

    # --- Sleek hydrodynamic cobalt-blue V-taper swimmer torso (strict L/R symmetry) ---
    body.tag = "body"
    segs = 24
    torso_stations = [
        (0.355, 0.038, 0.152, 0.114, 0.120, 0.000, 0.00),
        (0.415, 0.024, 0.158, 0.120, 0.126, 0.000, 0.02),
        (0.488, 0.006, 0.146, 0.110, 0.116, 0.006, 0.05),
        (0.572, -0.018, 0.168, 0.122, 0.124, 0.014, 0.10),
        (0.658, -0.046, 0.204, 0.140, 0.134, 0.022, 0.15),
        (0.742, -0.074, 0.226, 0.148, 0.136, 0.024, 0.18),
        (0.804, -0.098, 0.184, 0.124, 0.118, 0.012, 0.10),
        (0.854, -0.118, 0.126, 0.096, 0.096, 0.002, 0.03),
        (0.902, -0.130, 0.096, 0.086, 0.086, 0.000, 0.00),
    ]
    torso_rings = []
    for z_t, cy_t, rx_t, ryf_t, ryb_t, pec_b, sh_sq in torso_stations:
        ring_t = []
        for i in range(segs):
            th = -math.pi / 2 + 2.0 * math.pi * i / segs
            ct, st = math.cos(th), math.sin(th)
            p_exp = 0.88 if sh_sq > 0.08 else 0.96
            x_val = rx_t * core.sgn(ct) * (abs(ct) ** p_exp)
            ry_base = ryf_t if st < 0.0 else ryb_t
            y_off = ry_base * core.sgn(st) * (abs(st) ** p_exp)
            if st < -0.15 and pec_b > 0.0:
                pec_lobe = math.sin(min(1.0, abs(ct) * 1.35) * math.pi)
                y_off -= pec_b * (-st) * (0.45 + 0.55 * pec_lobe)
            if st > 0.72:
                y_off += 0.010 * ((st - 0.72) / 0.28)
            ring_t.append(V(x_val, cy_t + y_off, z_t))
        torso_rings.append(ring_t)

    with mat_slot(body, "matte"):
        body.loft(torso_rings, lambda _k, _i: "main", closed=True, cap_start="main", cap_end="main")
        neck_bridge(body, (0.0, -0.130, 0.892), 0.096, 0.086, head_c, (1, 1, 1), "main", segs=18, head_r=head_r)

    # --- Athletic tapered swimmer legs with webbed 3-clawed feet ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere(V(0.100 * side, 0.018, 0.412), 0.092, 0.098, 0.092, "main", segs=12, rings=6)
        body.tag = tag
        hp = V(0.106 * side, 0.018, 0.412)
        th_m = V(0.124 * side, -0.044, 0.326)
        kn = V(0.130 * side, -0.084, 0.242)
        cf = V(0.128 * side, 0.018, 0.138)
        an = V(0.124 * side, 0.020, 0.046)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hp, th_m, kn, cf, an],
                [(0.102, 0.112), (0.090, 0.100), (0.068, 0.072), (0.062, 0.064), (0.044, 0.046)],
                segs=14,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(kn + V(0.0, -0.010, 0.006), 0.066, 0.068, 0.064, "main", segs=10, rings=6)
            body.sphere(an, 0.048, 0.050, 0.036, "main", segs=10, rings=5)
            body.sphere(V(0.128 * side, -0.038, 0.028), 0.074, 0.092, 0.026, "main", segs=12, rings=5)
            webbed_digits(
                body,
                V(0.128 * side, -0.086, 0.024),
                V(0.08 * side, -1.0, 0.0),
                V(side, 0.08, 0.0),
                3,
                0.56,
                0.214,
                0.023,
                0.014,
                "main",
                "web_cream",
                "nail",
                claw_len=0.056,
                web_t=0.22,
                web_th=0.016,
            )

    # --- Dynamic clawed webbed swimmer hands held ready ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere(V(0.198 * side, -0.076, 0.742), 0.088, 0.086, 0.082, "main", segs=12, rings=6)
        body.tag = tag
        sh_in = V(0.136 * side, -0.076, 0.742)
        sh = V(0.232 * side, -0.078, 0.742)
        bi = V(0.314 * side, -0.056, 0.660)
        el = V(0.346 * side, -0.044, 0.582)
        fa = V(0.340 * side, -0.166, 0.554)
        wr = V(0.308 * side, -0.288, 0.544)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_in, sh, bi, el, fa, wr],
                [(0.076, 0.074), (0.086, 0.082), (0.068, 0.066), (0.054, 0.052), (0.066, 0.058), (0.042, 0.038)],
                segs=14,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(el, 0.054, 0.054, 0.054, "main", segs=10, rings=5)
            fwd = V(0.22 * side, -0.94, -0.26).normalized()
            hand_up = V(-0.22 * side, -0.32, 0.92).normalized()
            _clawed_web_hand(wr, fwd, V(side, 0.24, 0.0), hand_up, "main", "web_cream", "nail")

    # --- Long sweeping hydrodynamic swimmer tail (Tail parented to Body) ---
    body.tag = "tail"
    tail_pts = [
        V(0.0, 0.02, 0.438),
        V(0.0, 0.22, 0.390),
        V(0.0, 0.49, 0.408),
        V(0.0, 0.75, 0.545),
        V(0.0, 0.94, 0.785),
    ]
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            tail_pts,
            [(0.106, 0.120), (0.082, 0.114), (0.056, 0.100), (0.030, 0.072), (0.009, 0.022)],
            segs=14,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    bones = [
        ("Root", None, (0.0, 0.03, 0.22), (0.0, 0.03, 0.42)),
        ("Body", "Root", (0.0, 0.03, 0.42), (0.0, -0.13, 0.89)),
        ("Head", "Body", (0.0, -0.13, 0.89), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.04, 0.438), (0.0, 0.94, 0.785)),
        ("Arm.L", "Body", (0.224, -0.078, 0.742), (0.312, -0.36, 0.51)),
        ("Arm.R", "Body", (-0.224, -0.078, 0.742), (-0.312, -0.36, 0.51)),
        ("Leg.L", "Root", (0.118, 0.018, 0.412), (0.132, -0.10, 0.03)),
        ("Leg.R", "Root", (-0.118, 0.018, 0.412), (-0.132, -0.10, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_venomoth(spec: dict):
    # Delicate Gen-1 Venomoth: fuller plush mauve-purple fuzzy striped moth thorax & abdomen,
    # iconic 3-pronged spiked lavender head crown crest, cute tiny tucked moth feet,
    # and sweeping pale powdery lavender-white scalloped moth wings with crisp dusty-violet
    # scalloped cross-bands and proud 8-sided spars over slim 0.0075m membranes (zero clipping!).
    head_c = (0.0, -0.118, 0.715)
    head_r = (0.148, 0.140, 0.134)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "crest": "#d5c6ec",
            "crest_tip": "#ebe3fa",
            "body_hi": "#b99ed1",
            "body_band": "#80669c",
            "body_lt": "#cbb7e0",
            "wing_hi": "#f5f2fc",
            "wing_mid": "#ede6fa",
            "wing_edge": "#dfd4f2",
            "band": "#a68fcf",
            "band_dk": "#8c74b8",
            "spar": "#b29ed6",
            "spar_edge": "#8f78ba",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="body_lt",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=18,
        sculpt_rings=10,
    )
    pal["main"] = "#a387bf"
    core.set_palette(pal)

    # Iconic 3-pronged spiked lavender head crown crest deeply seated into skull
    body.tag = "head"
    with mat_slot(body, "matte"):
        spike_specs = (
            (
                [
                    V(0.0, head_c[1] + 0.015, head_c[2] + 0.055),
                    V(0.0, head_c[1] + 0.028, head_c[2] + 0.165),
                    V(0.0, head_c[1] + 0.048, head_c[2] + 0.305),
                ],
                [(0.052, 0.042), (0.036, 0.028), (0.010, 0.009)],
            ),
            (
                [
                    V(0.054, head_c[1] + 0.015, head_c[2] + 0.048),
                    V(0.122, head_c[1] + 0.026, head_c[2] + 0.148),
                    V(0.195, head_c[1] + 0.042, head_c[2] + 0.255),
                ],
                [(0.044, 0.036), (0.030, 0.024), (0.009, 0.008)],
            ),
            (
                [
                    V(-0.054, head_c[1] + 0.015, head_c[2] + 0.048),
                    V(-0.122, head_c[1] + 0.026, head_c[2] + 0.148),
                    V(-0.195, head_c[1] + 0.042, head_c[2] + 0.255),
                ],
                [(0.044, 0.036), (0.030, 0.024), (0.009, 0.008)],
            ),
        )
        for pts_s, rads_s in spike_specs:
            catmull_tube(
                body,
                pts_s,
                rads_s,
                segs=8,
                samples=3,
                pal_fn=lambda k, total: "crest_tip" if k >= total - 3 else "crest",
                cap_start="body_lt",
                cap_end="crest_tip",
            )
            body.sphere(pts_s[-1], rads_s[-1][0], rads_s[-1][1], rads_s[-1][0], "crest_tip", segs=6, rings=3)

    # Fuller plush mauve-purple fuzzy striped moth thorax & segmented abdomen
    body.tag = "body"
    segs = 20
    rows = [
        (0.20, 0.155, 0.056, 0.052),
        (0.25, 0.142, 0.118, 0.110),
        (0.30, 0.122, 0.152, 0.140),
        (0.36, 0.098, 0.172, 0.158),
        (0.42, 0.070, 0.194, 0.178),
        (0.48, 0.042, 0.204, 0.186),
        (0.54, 0.015, 0.206, 0.188),
        (0.60, -0.012, 0.188, 0.172),
        (0.65, -0.042, 0.156, 0.144),
        (0.69, -0.072, 0.116, 0.106),
    ]

    def _thorax_pal(k: int, _i: int) -> str:
        if k in (1, 3, 5):
            return "body_band"
        if k in (2, 4):
            return "body_lt"
        if k >= 7:
            return "body_hi"
        return "main"

    with mat_slot(body, "matte"):
        vloft(body, rows, segs, _thorax_pal, cap_start="body_band", cap_end="body_hi")
        body.sphere((0.0, -0.088, 0.618), 0.122, 0.104, 0.062, "body_lt", segs=14, rings=6)
    neck_bridge(body, (0.0, -0.072, 0.680), 0.112, 0.102, head_c, (1, 1, 1), "body_lt", segs=14, head_r=head_r)

    # Cute tiny tucked mauve-violet moth feet nestled compactly beneath plush chest
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.068 * side, -0.072, 0.455), 0.034, 0.032, 0.034, "main", segs=8, rings=4)
        body.sphere((0.062 * side, -0.064, 0.394), 0.030, 0.028, 0.030, "main", segs=8, rings=4)
        body.tag = tag
        with mat_slot(body, "matte"):
            for dy_l, dz_l, r_l in ((0.0, 0.0, 0.021), (0.010, -0.058, 0.019)):
                p0 = V(0.068 * side, -0.072 + dy_l, 0.455 + dz_l)
                p1 = V(0.078 * side, -0.114 + dy_l, 0.426 + dz_l)
                p2 = V(0.052 * side, -0.128 + dy_l, 0.398 + dz_l)
                catmull_tube(
                    body,
                    [p0, p1, p2],
                    [(r_l, r_l), (r_l * 0.92, r_l * 0.90), (r_l * 0.78, r_l * 0.76)],
                    segs=8,
                    samples=2,
                    pal_fn=lambda k, total: "main" if k >= total - 2 else "body_band",
                    cap_start="body_band",
                    cap_end="main",
                )
                body.sphere(p2, r_l * 0.85, r_l * 0.92, r_l * 0.82, "main", segs=8, rings=4)

    def _wing_surface_y(ax: float, y_root: float, sweep_k: float) -> float:
        return y_root + sweep_k * ax + 0.050 * (ax * ax)

    def _wing_normal(side: int, ax: float, sweep_k: float) -> Vector:
        dy_dx = sweep_k + 0.100 * ax
        return V(dy_dx * side, -1.0, 0.0).normalized()

    def _moth_wing_mesh(
        side: int,
        root_x: float,
        root_y: float,
        root_z: float,
        sweep_k: float,
        perim_xz: list[tuple[float, float]],
        band_fn,
        half_t_root: float = 0.0045,
        half_t_blade: float = 0.00375,
    ):
        """Build a slim 0.0075m watertight cambered faceted moth wing membrane with crisp scalloped bands."""
        pts_3d = [V(x * side, _wing_surface_y(x, root_y, sweep_k), z) for x, z in perim_xz]
        if side < 0:
            pts_3d = pts_3d[::-1]
        n = len(pts_3d)
        r_fracs = (0.14, 0.28, 0.42, 0.56, 0.70, 0.82, 0.92, 1.00)
        n_rad = len(r_fracs)
        r_root = V(root_x * side, _wing_surface_y(root_x, root_y, sweep_k), root_z)

        f_rings, b_rings = [], []
        for k, u in enumerate(r_fracs):
            half_t = half_t_root if k == 0 else (half_t_blade * 0.65 if k == n_rad - 1 else half_t_blade)
            f_row, b_row = [], []
            for i in range(n):
                idx_orig = (n - 1 - i) if side < 0 else i
                p_out = pts_3d[i]
                # Subtle scalloped wave on inner band rings (k=2..6) matching outer scalloped margin
                scallop = 1.0 + (0.045 * math.cos(idx_orig * math.pi) if 1 <= k <= n_rad - 2 else 0.0)
                u_eff = min(0.985, u * scallop) if k < n_rad - 1 else u
                ax_mid = abs(r_root.x + (p_out.x - r_root.x) * u_eff)
                z_mid = r_root.z + (p_out.z - r_root.z) * u_eff
                mid = V(r_root.x + (p_out.x - r_root.x) * u_eff, _wing_surface_y(ax_mid, root_y, sweep_k), z_mid)
                nrm = _wing_normal(side, ax_mid, sweep_k)
                f_row.append(mid + nrm * half_t)
                b_row.append(mid - nrm * half_t)
            f_rings.append(f_row)
            b_rings.append(b_row)

        f_verts = [[body.vert(p) for p in row] for row in f_rings]
        b_verts = [[body.vert(p) for p in row] for row in b_rings]
        n_root = _wing_normal(side, root_x, sweep_k)
        f_ctr = body.vert(r_root + n_root * half_t_root)
        b_ctr = body.vert(r_root - n_root * half_t_root)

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

    def _wing_spar_8(side: int, xz_pts: list[tuple[float, float]], y_root: float, sweep_k: float, r_start: float, r_end: float, r_y: float = 0.0080, pal_s: str = "spar"):
        """Build a proud 8-sided wing spar centered on the wing surface (strictly proud of 0.0075m membrane)."""
        pts = [V(x * side, _wing_surface_y(x, y_root, sweep_k), z) for x, z in xz_pts]
        m = len(pts)
        rads = [(r_start + (r_end - r_start) * (i / max(1, m - 1)), r_y) for i in range(m)]
        catmull_tube(body, pts, rads, segs=8, samples=2, pal_fn=pal_s, cap_start=pal_s, cap_end=pal_s, up_hint=V(0.0, 1.0, 0.0))

    # Sweeping pale powdery lavender-white scalloped moth wings with dusty-violet cross-bands & proud 8-sided spars
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.122 * side, 0.025, 0.56), 0.074, 0.066, 0.078, "main", segs=10, rings=6)
        body.tag = tag
        with mat_slot(body, "matte"):
            fw_y0, fw_sk = 0.012, 0.27
            fw_perim = [
                (0.08, 0.63),
                (0.24, 0.84),
                (0.46, 1.02),
                (0.68, 1.12),
                (0.84, 1.11),
                (0.88, 1.01),
                (0.85, 0.90),
                (0.87, 0.81),
                (0.82, 0.72),
                (0.83, 0.63),
                (0.76, 0.56),
                (0.74, 0.49),
                (0.61, 0.47),
                (0.44, 0.46),
                (0.25, 0.48),
                (0.09, 0.52),
            ]

            def fw_band(k, i):
                if k in (7, 8):
                    return "wing_edge"
                if k == 6 and 3 <= i <= 12:
                    return "band"
                if k == 3 and 2 <= i <= 13:
                    return "band"
                if k in (0, 1, 2):
                    return "wing_hi"
                return "wing_mid"

            _moth_wing_mesh(side, 0.09, fw_y0, 0.56, fw_sk, fw_perim, fw_band, half_t_root=0.0045, half_t_blade=0.00375)

            # Delicate proud 8-sided costal leading-edge spar + 4 radiating vein spars (zero membrane clipping)
            _wing_spar_8(side, [(0.09, 0.61), (0.30, 0.89), (0.56, 1.05), (0.81, 1.08)], fw_y0, fw_sk, 0.0125, 0.0075, r_y=0.0095, pal_s="spar_edge")
            _wing_spar_8(side, [(0.11, 0.58), (0.42, 0.82), (0.81, 0.97)], fw_y0, fw_sk, 0.0085, 0.0055, r_y=0.0078, pal_s="spar")
            _wing_spar_8(side, [(0.11, 0.56), (0.44, 0.69), (0.79, 0.80)], fw_y0, fw_sk, 0.0085, 0.0055, r_y=0.0078, pal_s="spar")
            _wing_spar_8(side, [(0.11, 0.54), (0.42, 0.58), (0.76, 0.63)], fw_y0, fw_sk, 0.0082, 0.0055, r_y=0.0076, pal_s="spar")
            _wing_spar_8(side, [(0.11, 0.52), (0.38, 0.49), (0.68, 0.49)], fw_y0, fw_sk, 0.0080, 0.0052, r_y=0.0075, pal_s="spar")

            hw_y0, hw_sk = 0.062, 0.29
            hw_perim = [
                (0.09, 0.49),
                (0.40, 0.52),
                (0.66, 0.47),
                (0.71, 0.39),
                (0.65, 0.32),
                (0.66, 0.24),
                (0.54, 0.19),
                (0.45, 0.22),
                (0.36, 0.17),
                (0.24, 0.23),
                (0.13, 0.32),
                (0.09, 0.41),
            ]

            def hw_band(k, i):
                if k in (7, 8):
                    return "wing_edge"
                if k == 6 and 2 <= i <= 9:
                    return "band"
                if k == 3 and 2 <= i <= 9:
                    return "band"
                if k in (0, 1, 2):
                    return "wing_hi"
                return "wing_mid"

            _moth_wing_mesh(side, 0.09, hw_y0, 0.42, hw_sk, hw_perim, hw_band, half_t_root=0.0045, half_t_blade=0.00375)
            _wing_spar_8(side, [(0.10, 0.45), (0.38, 0.44), (0.66, 0.40)], hw_y0, hw_sk, 0.0085, 0.0055, r_y=0.0076, pal_s="spar")
            _wing_spar_8(side, [(0.10, 0.42), (0.36, 0.33), (0.61, 0.26)], hw_y0, hw_sk, 0.0082, 0.0052, r_y=0.0075, pal_s="spar")
            _wing_spar_8(side, [(0.10, 0.39), (0.26, 0.27), (0.38, 0.20)], hw_y0, hw_sk, 0.0080, 0.0052, r_y=0.0075, pal_s="spar")

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.50)),
        ("Body", "Root", (0.0, 0.0, 0.50), (0.0, -0.07, 0.67)),
        ("Head", "Body", (0.0, -0.07, 0.67), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.08, 0.40), (0.0, 0.14, 0.26)),
        ("Arm.L", "Body", (0.122, 0.025, 0.56), (0.85, 0.26, 0.90)),
        ("Arm.R", "Body", (-0.122, 0.025, 0.56), (-0.85, 0.26, 0.90)),
        ("Leg.L", "Root", (0.076, -0.064, 0.45), (0.060, -0.140, 0.38)),
        ("Leg.R", "Root", (-0.076, -0.064, 0.45), (-0.060, -0.140, 0.38)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.18)


def build_venonat(spec: dict):
    # Lush Gen-1 Venonat plush, fluffy, richly faceted deep-violet furball:
    # soft sculpted layered low-poly fur tufts/ruffs hugging the round body (crisp faceted volume,
    # NOT sharp thin sea-urchin spikes), tall glossy forked white clubbed antennae deeply seated
    # in the crown, cute sculpted violet-white fang-pincers cleanly below Joe's face,
    # plump purple hands emerging naturally from the fur sides, and two large sturdy rounded
    # chestnut-brown feet solidly planted at Z=0.
    flush_c = (0.0, -0.016, 0.398)
    flush_r = (0.312, 0.288, 0.294)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "fur_lt": "#7b5eb8",
            "fur_mid": "#5c4190",
            "fur_dk": "#3c2566",
            "hand": "#6d50a4",
            "hand_lt": "#8568bd",
            "hand_dk": "#4a3278",
            "foot": "#8c4f38",
            "foot_lt": "#a5634a",
            "foot_dk": "#5f3222",
            "ant": "#ede8f8",
            "ant_tip": "#ffffff",
            "ant_ring": "#c7bddc",
            "fang_base": "#7a5ea8",
            "fang_tip": "#faf8ff",
            "mouth_in": "#2c1646",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.68, 0.64),
        flush_tag="body",
        flush_protrude=0.016,
    )

    def _plush_fur_tuft(
        base: Vector,
        tip: Vector,
        r_base: float,
        r_mid: float,
        r_tip: float,
        pal_base: str,
        pal_tip: str,
        sweep: Vector = V(0.0, 0.0, 0.0),
        segs_t: int = 8,
    ):
        """Soft, plump, pillowy faceted fur tuft hugging the round furball (blunt rounded crest, never needle-sharp)."""
        p1 = base.lerp(tip, 0.38) + sweep * 0.45
        p2 = base.lerp(tip, 0.74) + sweep * 0.88
        pts = [base, p1, p2, tip + sweep]
        rads = [r_base, r_mid, r_mid * 0.74, r_tip]
        rings_t = []
        for idx, (p, rr) in enumerate(zip(pts, rads)):
            tan = pts[min(idx + 1, 3)] - pts[max(idx - 1, 0)]
            u, v = core.ortho_frame(tan, V(0.0, 0.0, 1.0))
            rings_t.append(
                [
                    p + u * (rr * math.cos(2.0 * math.pi * i / segs_t)) + v * (rr * math.sin(2.0 * math.pi * i / segs_t))
                    for i in range(segs_t)
                ]
            )
        vr = body.loft(rings_t, lambda k, _i: pal_base if k == 0 else pal_tip, cap_start=pal_base, cap_end=None)
        tan_end = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], pts[-1] + tan_end * (r_tip * 0.65), pal_tip)

    body.tag = "body"
    bc = V(0.0, -0.004, 0.398)
    br = (0.316, 0.290, 0.298)
    with mat_slot(body, "matte"):
        # Richly faceted plump deep-violet furball core (24x14 crisp low-poly facets)
        body.sphere(bc, br[0], br[1], br[2], "fur_mid", segs=24, rings=14)

        # Layered plush, fluffy fur puffs & shaggy ruffs hugging the round silhouette (NO sea-urchin spikes!)
        # (elev_deg, azim_deg, len_out, r_base, r_mid, r_tip, pal_base, pal_tip, sweep_xyz, sym)
        plush_tufts = [
            # Crown & cheek halo framing Joe's face softly
            (72.0, 0.0, 0.072, 0.125, 0.108, 0.044, "fur_mid", "fur_lt", (0.0, 0.048, 0.022), False),
            (60.0, 26.0, 0.074, 0.122, 0.104, 0.042, "fur_mid", "fur_lt", (0.024, 0.046, 0.022), True),
            (40.0, 52.0, 0.078, 0.126, 0.108, 0.044, "fur_mid", "fur_lt", (0.030, 0.046, 0.012), True),
            (18.0, 68.0, 0.080, 0.130, 0.112, 0.046, "fur_mid", "fur_mid", (0.026, 0.046, -0.008), True),
            (-6.0, 74.0, 0.076, 0.126, 0.108, 0.044, "fur_dk", "fur_mid", (0.020, 0.042, -0.018), True),
            (-30.0, 68.0, 0.068, 0.116, 0.098, 0.040, "fur_dk", "fur_dk", (0.016, 0.036, -0.020), True),
            # Mid-flank lush fur pillows
            (84.0, 90.0, 0.070, 0.124, 0.106, 0.044, "fur_mid", "fur_lt", (0.010, 0.040, 0.018), True),
            (56.0, 92.0, 0.076, 0.130, 0.112, 0.046, "fur_mid", "fur_lt", (0.014, 0.044, 0.014), True),
            (28.0, 100.0, 0.082, 0.134, 0.116, 0.048, "fur_mid", "fur_mid", (0.016, 0.042, -0.006), True),
            (2.0, 106.0, 0.080, 0.132, 0.114, 0.046, "fur_dk", "fur_mid", (0.014, 0.038, -0.016), True),
            (-24.0, 102.0, 0.070, 0.122, 0.104, 0.042, "fur_dk", "fur_dk", (0.012, 0.032, -0.020), True),
            # Rear shoulders, back & plump fur rump
            (62.0, 136.0, 0.074, 0.128, 0.110, 0.046, "fur_mid", "fur_lt", (0.010, 0.030, 0.022), True),
            (32.0, 140.0, 0.080, 0.134, 0.116, 0.048, "fur_mid", "fur_mid", (0.010, 0.026, 0.008), True),
            (4.0, 144.0, 0.078, 0.132, 0.112, 0.046, "fur_dk", "fur_mid", (0.008, 0.022, -0.012), True),
            (-24.0, 142.0, 0.068, 0.120, 0.102, 0.042, "fur_dk", "fur_dk", (0.006, 0.018, -0.018), True),
            (84.0, 180.0, 0.072, 0.128, 0.110, 0.046, "fur_mid", "fur_lt", (0.0, 0.034, 0.014), False),
            (54.0, 180.0, 0.076, 0.134, 0.114, 0.048, "fur_mid", "fur_lt", (0.0, 0.026, 0.016), False),
            (24.0, 180.0, 0.080, 0.136, 0.116, 0.048, "fur_mid", "fur_mid", (0.0, 0.020, 0.004), False),
            (-4.0, 180.0, 0.074, 0.130, 0.110, 0.046, "fur_dk", "fur_mid", (0.0, 0.016, -0.012), False),
            (-32.0, 180.0, 0.064, 0.118, 0.100, 0.040, "fur_dk", "fur_dk", (0.0, 0.012, -0.018), False),
            # Soft secondary crown ruff locks between main puffs
            (62.0, 0.0, 0.056, 0.102, 0.088, 0.038, "fur_mid", "fur_lt", (0.0, 0.042, 0.018), False),
            (66.0, 62.0, 0.064, 0.110, 0.094, 0.040, "fur_mid", "fur_lt", (0.016, 0.040, 0.018), True),
            (38.0, 82.0, 0.066, 0.114, 0.098, 0.042, "fur_mid", "fur_lt", (0.018, 0.038, 0.006), True),
            (-14.0, 88.0, 0.062, 0.110, 0.094, 0.038, "fur_dk", "fur_mid", (0.014, 0.032, -0.016), True),
        ]
        for el_d, az_d, l_out, rb, rm, rt, pb, pt, sw, sym in plush_tufts:
            azs = (az_d, -az_d) if sym else (az_d,)
            for az in azs:
                s_sign = -1.0 if az < 0 else 1.0
                p_surf, nrm = sphere_dir(bc, br, el_d, az, 0.0)
                base_in = p_surf - nrm * 0.068
                tip_out = p_surf + nrm * l_out
                _plush_fur_tuft(base_in, tip_out, rb, rm, rt, pb, pt, sweep=V(sw[0] * s_sign, sw[1], sw[2]), segs_t=8)

        # Cute sculpted violet-white fang-pincers cleanly below Joe's chin (face bottom is ~0.258)
        body.sphere(V(0.0, -0.264, 0.212), 0.046, 0.024, 0.022, "mouth_in", segs=10, rings=5)
        for side in (1, -1):
            catmull_tube(
                body,
                [
                    V(0.034 * side, -0.264, 0.218),
                    V(0.028 * side, -0.288, 0.210),
                    V(0.012 * side, -0.304, 0.196),
                ],
                [(0.015, 0.014), (0.011, 0.010), (0.003, 0.003)],
                segs=7,
                samples=2,
                pal_fn=lambda k, tot: "fang_base" if k < 2 else "fang_tip",
                cap_start="fang_base",
                cap_end="fang_tip",
            )
            body.sphere(V(0.012 * side, -0.304, 0.196), 0.003, 0.003, 0.003, "fang_tip", segs=5, rings=3)

    # Tall glossy forked white clubbed antennae deeply seated in the upper crown
    body.tag = "body"
    for side in (1, -1):
        base_c = V(0.086 * side, -0.026, 0.568)
        with mat_slot(body, "matte"):
            body.sphere(V(0.102 * side, -0.028, 0.674), 0.056, 0.054, 0.044, "fur_lt", segs=10, rings=5)
        a_pts = [
            base_c,
            V(0.118 * side, -0.032, 0.742),
            V(0.168 * side, -0.014, 0.888),
            V(0.212 * side, 0.024, 1.008),
        ]
        with mat_slot(body, "gloss"):
            catmull_tube(
                body,
                a_pts,
                [(0.028, 0.026), (0.024, 0.022), (0.020, 0.019), (0.024, 0.024)],
                segs=10,
                samples=3,
                pal_fn=lambda k, total: "ant_tip" if k >= total - 3 else ("ant_ring" if k in (3, 6) else "ant"),
                cap_start="ant",
                cap_end="ant_tip",
            )
            # Sleek plump glossy clubbed tip + subtle forked side bud
            club_c = a_pts[-1] + V(0.006 * side, 0.004, 0.024)
            body.sphere(club_c, 0.034, 0.032, 0.042, "ant_tip", segs=10, rings=6)
            fork_base = a_pts[-1] + V(0.0, 0.0, -0.008)
            fork_tip = fork_base + V(0.044 * side, 0.010, 0.040)
            catmull_tube(
                body,
                [fork_base, fork_base.lerp(fork_tip, 0.55), fork_tip],
                [(0.016, 0.015), (0.018, 0.017), (0.022, 0.022)],
                segs=8,
                samples=2,
                pal_fn="ant_tip",
                cap_start="ant",
                cap_end="ant_tip",
            )
            body.sphere(fork_tip, 0.023, 0.021, 0.024, "ant_tip", segs=8, rings=5)

    # Plump purple hands emerging naturally from the fur sides (cleanly below face & flanking belly)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh_c = V(0.215 * side, -0.155, 0.215)
        with mat_slot(body, "matte"):
            body.sphere(sh_c, 0.068, 0.066, 0.062, "fur_mid", segs=10, rings=5)
        body.tag = tag
        hc = V(0.188 * side, -0.268, 0.195)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh_c, sh_c.lerp(hc, 0.55), hc],
                [(0.052, 0.050), (0.050, 0.048), (0.054, 0.050)],
                segs=10,
                samples=2,
                pal_fn="hand",
                cap_start="hand_dk",
                cap_end="hand",
            )
            body.sphere(hc, 0.060, 0.062, 0.052, "hand", segs=10, rings=6)
            # 3 plump rounded purple fingers emerging naturally
            for df_x, df_z, f_len in ((-0.024, 0.018, 0.032), (0.0, 0.008, 0.038), (0.024, -0.006, 0.032)):
                fb = hc + V(df_x * side, -0.032, df_z)
                ft = fb + V(-0.014 * side, -f_len, -0.006)
                digit(body, fb, ft, 0.019, 0.015, "hand_lt", pal_claw=None, segs=7)
                body.sphere(ft, 0.015, 0.015, 0.014, "hand_lt", segs=7, rings=4)

    # Two large sturdy rounded chestnut-brown feet solidly planted at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.155 * side, -0.020, 0.165), 0.068, 0.068),
                    ((0.155 * side, -0.042, 0.058), 0.064, 0.064),
                ],
                "foot_dk",
                segs=10,
                cap_start="foot_dk",
                cap_end="foot",
            )
            arched_paw(
                body,
                0.155 * side,
                -0.068,
                0.0,
                0.204,
                0.295,
                0.094,
                "foot",
                pal_claw=None,
                claw_count=3,
                toe_pal="foot_lt",
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.27)),
        ("Body", "Root", (0.0, 0.0, 0.27), (0.0, -0.01, 0.56)),
        ("Head", "Body", (0.0, -0.01, 0.56), (0.0, 0.08, 0.88)),
        ("Tail", "Body", (0.0, 0.25, 0.24), (0.0, 0.34, 0.22)),
        ("Arm.L", "Body", (0.215, -0.155, 0.215), (0.188, -0.268, 0.195)),
        ("Arm.R", "Body", (-0.215, -0.155, 0.215), (-0.188, -0.268, 0.195)),
        ("Leg.L", "Root", (0.155, -0.02, 0.12), (0.155, -0.068, 0.02)),
        ("Leg.R", "Root", (-0.155, -0.02, 0.12), (-0.155, -0.068, 0.02)),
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


def _faceted_crag_stone(
    part: core.Part,
    cx: float,
    cy: float,
    cz: float,
    rx: float,
    ry: float,
    rz: float,
    yaw: float,
    tilt: float,
    pal_stone: str,
    seed_k: int,
    pal_top: str | None = None,
):
    """Sculpt a multi-faceted chiseled granite boulder or dirt clod grounded cleanly into the crater."""
    rot = Euler((tilt, 0.20 * math.sin(seed_k * 1.3), yaw), "XYZ").to_matrix()
    rnd = random.Random(seed_k)
    segs_s = 8
    angs = [2.0 * math.pi * i / segs_s + rnd.uniform(-0.12, 0.12) for i in range(segs_s)]
    rad_jit = [rnd.uniform(0.84, 1.18) for _ in range(segs_s)]
    rings_s = []
    for z_f, sc_r in ((-0.52, 1.10), (-0.06, 1.04), (0.34, 0.86), (0.64, 0.56)):
        ring = []
        for i, a in enumerate(angs):
            local = V(rx * sc_r * rad_jit[i] * math.cos(a), ry * sc_r * rad_jit[i] * math.sin(a), rz * z_f)
            wp = V(cx, cy, cz) + (rot @ local)
            wp.z = max(0.0, wp.z)
            ring.append(wp)
        rings_s.append(ring)
    top_pal = pal_top or pal_stone
    part.loft(rings_s, lambda k, _i: top_pal if k >= 2 else pal_stone, closed=True, cap_start=pal_stone, cap_end=top_pal)


def _faceted_mole_dome(part: core.Part, tag: str, cx: float, cy: float, rx: float, ry: float, h_cyl: float, h_dome: float):
    """Build a richly jewel-faceted warm-chestnut mole dome seated deep in the excavation crater."""
    part.tag = tag
    segs = 24
    z_steps = [
        (0.015, 1.07),
        (0.065, 1.045),
        (0.125, 1.025),
        (h_cyl * 0.42, 0.995),
        (h_cyl * 0.62, 0.955),
        (h_cyl * 0.80, 0.920),
        (h_cyl, 0.930),
        (h_cyl + h_dome * 0.20, 0.905),
        (h_cyl + h_dome * 0.40, 0.845),
        (h_cyl + h_dome * 0.58, 0.745),
        (h_cyl + h_dome * 0.75, 0.610),
        (h_cyl + h_dome * 0.88, 0.430),
        (h_cyl + h_dome * 0.96, 0.245),
        (h_cyl + h_dome * 1.00, 0.100),
    ]
    rings = [
        [V(cx + rx * sc * math.cos(2.0 * math.pi * i / segs), cy + ry * sc * math.sin(2.0 * math.pi * i / segs), z) for i in range(segs)]
        for z, sc in z_steps
    ]

    def dome_pal(k, _i):
        if k <= 1:
            return "dark"
        if k >= 10:
            return "crown_hi"
        if k >= 7:
            return "hi"
        return "main"

    with mat_slot(part, "body"):
        part.loft(rings, dome_pal, closed=True, cap_start="dark", cap_end="crown_hi")


def _mole_button_nose(part: core.Part, tag: str, cx: float, cy: float, cz: float, rx: float, ry: float, rz: float):
    """Build a plump glossy oval rosy-pink button nose deeply seated cleanly below Joe's chin."""
    part.tag = tag
    with mat_slot(part, "gloss"):
        part.sphere((cx, cy, cz), rx, ry, rz, "nose", segs=16, rings=8)


def _monolith_cleaved_rock(
    part: core.Part,
    center: tuple[float, float, float],
    radii: tuple[float, float, float],
    rot_euler: tuple[float, float, float],
    seed_phase: float = 0.0,
    subdiv: int = 1,
    mirror_x: bool = False,
    pal_hi: str = "stone_hi",
    pal_mid: str = "stone_mid",
    pal_dk: str = "stone_dk",
    pal_deep: str = "stone_deep",
):
    """Construct ONE monolithic planar-cleaved granite boulder grounded on Z>=0 (harmonizes with Onix/Geodude)."""
    cx, cy, cz = center
    c = V(abs(cx) if mirror_x else cx, cy, cz)
    rx, ry, rz = radii
    rot = Euler(rot_euler, "XYZ").to_matrix()

    phi = (1.0 + math.sqrt(5.0)) * 0.5
    raw_v = [
        (-1, phi, 0), (1, phi, 0), (-1, -phi, 0), (1, -phi, 0),
        (0, -1, phi), (0, 1, phi), (0, -1, -phi), (0, 1, -phi),
        (phi, 0, -1), (phi, 0, 1), (-phi, 0, -1), (-phi, 0, 1),
    ]
    verts = [V(*v).normalized() for v in raw_v]
    faces = [
        (0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11),
        (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
        (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9),
        (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1),
    ]
    for _ in range(subdiv):
        edge_mid: dict[tuple[int, int], int] = {}

        def _mid(a: int, b: int) -> int:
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

    cleave_planes = [
        (V(math.cos(seed_phase), math.sin(seed_phase), 0.62).normalized(), 0.52),
        (V(math.cos(seed_phase + 1.9), math.sin(seed_phase + 1.9), -0.52).normalized(), 0.54),
        (V(math.cos(seed_phase + 3.8), math.sin(seed_phase + 3.8), 0.34).normalized(), 0.53),
        (V(math.cos(seed_phase + 5.1), math.sin(seed_phase + 5.1), -0.28).normalized(), 0.55),
        (V(math.sin(seed_phase * 0.8), -math.cos(seed_phase * 0.8), 0.82).normalized(), 0.56),
        (V(-math.sin(seed_phase * 1.1), math.cos(seed_phase * 1.1), -0.78).normalized(), 0.57),
        (V(math.cos(seed_phase + 0.9), -math.sin(seed_phase + 0.9), 0.08).normalized(), 0.56),
        (V(-math.cos(seed_phase + 2.6), math.sin(seed_phase + 2.6), -0.10).normalized(), 0.57),
    ]

    def _cleave_pt(u: Vector) -> Vector:
        p = u.copy()
        for pn, dc in cleave_planes:
            d = p.dot(pn)
            if d > dc:
                p -= pn * ((d - dc) * 0.98)
        norm_p = max(1e-5, (abs(p.x) ** 2.1 + abs(p.y) ** 2.1 + abs(p.z) ** 2.1) ** (1.0 / 2.1))
        p = p.lerp(p / norm_p, 0.25)
        w = rot @ p
        wp = c + V(w.x * rx, w.y * ry, w.z * rz)
        wp.z = max(0.0, wp.z)
        return wp

    sym_light = V(0.0, -0.58, 0.81).normalized()
    unmirrored_pts = [_cleave_pt(v) for v in verts]
    world_pts = [V(-p.x, p.y, p.z) if mirror_x else p for p in unmirrored_pts]
    b_verts = [part.vert(p) for p in world_pts]
    for a, b, c_i in faces:
        pa, pb, pc = unmirrored_pts[a], unmirrored_pts[b], unmirrored_pts[c_i]
        nrm = (pb - pa).cross(pc - pa)
        pk = pal_mid
        if nrm.length > 1e-6:
            nrm.normalize()
            lit = nrm.dot(sym_light)
            if lit > 0.42:
                pk = pal_hi
            elif lit < -0.24:
                pk = pal_deep
            elif lit < 0.08:
                pk = pal_dk
        if mirror_x:
            part.face((b_verts[a], b_verts[c_i], b_verts[b]), pk)
        else:
            part.face((b_verts[a], b_verts[b], b_verts[c_i]), pk)


def _earthen_crater_mound(
    part: core.Part,
    cy_off: float,
    tiers: list[tuple[float, float, float, float]],
    segs: int = 24,
    front_dip_scale: float = 1.0,
):
    """Build a multi-tiered craggy sculpted earthen crater collar grounded cleanly at z=0."""
    rings = []
    for z_m, rx_m, ry_m, amp in tiers:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            jag = 1.0 + amp * math.sin(a * 3.0) + amp * 0.55 * math.cos(a * 5.0) + amp * 0.30 * math.sin(a * 7.0)
            dz = 0.0 if z_m == 0.0 else 0.015 * math.sin(a * 3.0) + 0.008 * math.cos(a * 5.0)
            dip = front_dip_scale if math.sin(a) < -0.25 else 1.0
            ring.append(V(rx_m * jag * math.cos(a), cy_off + ry_m * jag * math.sin(a), max(0.0, z_m * dip + dz)))
        rings.append(ring)
    with mat_slot(part, "matte"):
        part.loft(rings, lambda k, _i: "dirt_lt" if k >= len(tiers) - 2 else ("dirt_mid" if k >= 2 else "dirt_dk"), closed=True, cap_start="dirt_dk", cap_end="dirt_dk")


def build_diglett(spec: dict):
    print("[b2b] custom diglettjoe")
    flush_c = (0.0, -0.008, 0.415)
    flush_r = (0.204, 0.194, 0.184)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "crown_hi": "#d4986d",
            "dirt_dk": "#3e2e23",
            "dirt_mid": "#574233",
            "dirt_lt": "#6e5442",
            "stone_hi": "#b5bac4",
            "stone_mid": "#878d98",
            "stone_dk": "#5f6570",
            "stone_deep": "#414650",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.80, 0.74),
        flush_tag="body",
        flush_protrude=0.009,
    )
    pal["main"] = "#a86b42"
    pal["hi"] = "#c28356"
    pal["dark"] = "#7a4928"
    pal["nose"] = "#f27994"
    core.set_palette(pal)

    # Rich dark-soil earthen crater collar grounded solidly at Z=0
    body.tag = "root"
    _earthen_crater_mound(
        body,
        0.01,
        [
            (0.000, 0.465, 0.425, 0.08),
            (0.038, 0.428, 0.392, 0.10),
            (0.082, 0.375, 0.346, 0.11),
            (0.126, 0.308, 0.288, 0.10),
            (0.156, 0.242, 0.228, 0.06),
            (0.132, 0.184, 0.174, 0.02),
        ],
        segs=24,
    )

    # Monolithic planar-cleaved slate-grey granite slabs & soil clods grounded solidly at Z=0
    with mat_slot(body, "matte"):
        collar_slabs = [
            (0.000, -0.268, 0.070, (0.132, 0.104, 0.092), (0.20, 0.0, 0.0), 0.45),
            (0.180, -0.220, 0.074, (0.138, 0.108, 0.098), (0.18, 0.12, 0.62), 1.35),
            (-0.180, -0.220, 0.074, (0.138, 0.108, 0.098), (0.18, 0.12, 0.62), 1.35),
            (0.285, -0.095, 0.082, (0.144, 0.114, 0.106), (0.10, 0.22, 1.32), 2.15),
            (-0.285, -0.095, 0.082, (0.144, 0.114, 0.106), (0.10, 0.22, 1.32), 2.15),
            (0.278, 0.125, 0.090, (0.148, 0.118, 0.112), (-0.12, 0.20, 2.05), 3.05),
            (-0.278, 0.125, 0.090, (0.148, 0.118, 0.112), (-0.12, 0.20, 2.05), 3.05),
            (0.145, 0.270, 0.094, (0.142, 0.116, 0.114), (-0.18, 0.10, 2.65), 3.90),
            (-0.145, 0.270, 0.094, (0.142, 0.116, 0.114), (-0.18, 0.10, 2.65), 3.90),
            (0.000, 0.305, 0.090, (0.145, 0.116, 0.110), (-0.20, 0.0, 3.14), 4.65),
        ]
        for xk, yk, zk, rad_k, rot_k, sp_k in collar_slabs:
            _monolith_cleaved_rock(body, (xk, yk, zk), rad_k, rot_k, seed_phase=sp_k, subdiv=1, mirror_x=(xk < -1e-4))

        outer_slabs = [
            (0.110, -0.365, 0.046, (0.116, 0.096, 0.078), (0.14, 0.08, 0.32), 5.10),
            (-0.110, -0.365, 0.046, (0.116, 0.096, 0.078), (0.14, 0.08, 0.32), 5.10),
            (0.295, -0.265, 0.048, (0.120, 0.098, 0.080), (0.12, 0.16, 0.92), 5.85),
            (-0.295, -0.265, 0.048, (0.120, 0.098, 0.080), (0.12, 0.16, 0.92), 5.85),
            (0.390, 0.030, 0.052, (0.124, 0.102, 0.084), (0.04, 0.18, 1.65), 0.75),
            (-0.390, 0.030, 0.052, (0.124, 0.102, 0.084), (0.04, 0.18, 1.65), 0.75),
            (0.295, 0.275, 0.052, (0.120, 0.100, 0.082), (-0.12, 0.16, 2.40), 1.65),
            (-0.295, 0.275, 0.052, (0.120, 0.100, 0.082), (-0.12, 0.16, 2.40), 1.65),
        ]
        for xk, yk, zk, rad_k, rot_k, sp_k in outer_slabs:
            _monolith_cleaved_rock(body, (xk, yk, zk), rad_k, rot_k, seed_phase=sp_k, subdiv=1, mirror_x=(xk < -1e-4))

    # Sleek rounded warm-chestnut mole dome matching flush_r closely
    _faceted_mole_dome(body, "body", 0.0, 0.0, 0.204, 0.194, 0.415, 0.184)

    # Adorable glossy rosy-pink oval mole nose seated snugly right below Joe's chin (zero side-view gap)
    _mole_button_nose(body, "body", 0.0, -0.172, 0.272, 0.084, 0.072, 0.048)

    bones = [
        ("Root", None, (0.0, 0.0, 0.04), (0.0, 0.0, 0.16)),
        ("Body", "Root", (0.0, 0.0, 0.16), (0.0, 0.0, 0.52)),
        ("Head", "Body", (0.0, 0.0, 0.52), (0.0, 0.0, 0.60)),
        ("Tail", "Root", (0.0, 0.16, 0.06), (0.0, 0.24, 0.06)),
        ("Arm.L", "Body", (0.14, 0.0, 0.22), (0.20, 0.0, 0.22)),
        ("Arm.R", "Body", (-0.14, 0.0, 0.22), (-0.20, 0.0, 0.22)),
        ("Leg.L", "Root", (0.12, 0.0, 0.08), (0.14, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.08), (-0.14, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


def build_dugtrio(spec: dict):
    print("[b2b] custom dugtriojoe")
    # Iconic staggered triangular formation: tall center-back leader, medium left, lower front-right
    c_main = (0.0, 0.140, 0.505)
    r_main = (0.188, 0.178, 0.178)
    c_left = (-0.228, -0.095, 0.352)
    r_left = (0.178, 0.168, 0.168)
    c_right = (0.218, -0.085, 0.275)
    r_right = (0.172, 0.162, 0.162)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "crown_hi": "#d4986d",
            "dirt_dk": "#3e2e23",
            "dirt_mid": "#574233",
            "dirt_lt": "#6e5442",
            "stone_hi": "#b5bac4",
            "stone_mid": "#878d98",
            "stone_dk": "#5f6570",
            "stone_deep": "#414650",
        },
        face_mode="flush",
        flush_c=(c_main[0], c_main[1] - 0.008, c_main[2]),
        flush_r=(r_main[0], r_main[1], r_main[2]),
        flush_scale=(0.80, 0.74),
        flush_tag="body",
        flush_protrude=0.009,
        extra_flush_heads=[
            ("arm_r", (c_left[0], c_left[1] - 0.008, c_left[2]), (r_left[0], r_left[1], r_left[2]), (0.80, 0.74), None, 0.009),
            ("arm_l", (c_right[0], c_right[1] - 0.008, c_right[2]), (r_right[0], r_right[1], r_right[2]), (0.80, 0.74), None, 0.009),
        ],
    )
    pal["main"] = "#a86b42"
    pal["hi"] = "#c28356"
    pal["dark"] = "#7a4928"
    pal["nose"] = "#f27994"
    core.set_palette(pal)

    # Broad dark-soil earthen crater mound framing all 3 mole domes
    body.tag = "root"
    _earthen_crater_mound(
        body,
        0.02,
        [
            (0.000, 0.610, 0.470, 0.09),
            (0.036, 0.560, 0.432, 0.11),
            (0.076, 0.490, 0.382, 0.11),
            (0.114, 0.405, 0.318, 0.10),
            (0.140, 0.308, 0.244, 0.06),
            (0.112, 0.225, 0.184, 0.02),
        ],
        segs=24,
        front_dip_scale=0.64,
    )

    # Broad L/R balanced planar-cleaved granite rubble crater grounded solidly at Z=0
    with mat_slot(body, "matte"):
        crater_slabs = [
            # Front/valley & inner collar slabs (keeping lower front-right nose unobstructed)
            (0.000, -0.205, 0.060, (0.132, 0.100, 0.082), (0.18, 0.0, 0.0), 0.45),
            (0.000, -0.320, 0.044, (0.116, 0.092, 0.070), (0.14, 0.0, 0.12), 1.10),
            (0.175, -0.300, 0.042, (0.114, 0.090, 0.068), (0.14, 0.08, 0.48), 1.85),
            (-0.175, -0.300, 0.042, (0.114, 0.090, 0.068), (0.14, 0.08, 0.48), 1.85),
            (0.375, -0.215, 0.052, (0.128, 0.100, 0.080), (0.12, 0.18, 0.96), 2.65),
            (-0.375, -0.215, 0.052, (0.128, 0.100, 0.080), (0.12, 0.18, 0.96), 2.65),
            (0.455, -0.045, 0.064, (0.142, 0.112, 0.096), (0.06, 0.22, 1.52), 3.40),
            (-0.455, -0.045, 0.064, (0.142, 0.112, 0.096), (0.06, 0.22, 1.52), 3.40),
            (0.415, 0.185, 0.086, (0.148, 0.118, 0.112), (-0.12, 0.20, 2.18), 4.15),
            (-0.415, 0.185, 0.086, (0.148, 0.118, 0.112), (-0.12, 0.20, 2.18), 4.15),
            (0.215, 0.345, 0.094, (0.146, 0.116, 0.116), (-0.18, 0.12, 2.75), 4.95),
            (-0.215, 0.345, 0.094, (0.146, 0.116, 0.116), (-0.18, 0.12, 2.75), 4.95),
            (0.000, 0.380, 0.090, (0.144, 0.114, 0.108), (-0.20, 0.0, 3.14), 5.65),
            # Outer perimeter cleaved flagstones grounded at Z=0
            (0.535, 0.095, 0.042, (0.118, 0.096, 0.072), (0.04, 0.18, 1.75), 0.90),
            (-0.535, 0.095, 0.042, (0.118, 0.096, 0.072), (0.04, 0.18, 1.75), 0.90),
            (0.455, 0.315, 0.046, (0.122, 0.100, 0.076), (-0.14, 0.16, 2.45), 1.55),
            (-0.455, 0.315, 0.046, (0.122, 0.100, 0.076), (-0.14, 0.16, 2.45), 1.55),
            (0.000, 0.455, 0.044, (0.120, 0.098, 0.074), (-0.16, 0.0, 3.14), 2.30),
        ]
        for xk, yk, zk, rad_k, rot_k, sp_k in crater_slabs:
            _monolith_cleaved_rock(body, (xk, yk, zk), rad_k, rot_k, seed_phase=sp_k, subdiv=1, mirror_x=(xk < -1e-4))

    # 3 sleek warm-chestnut mole domes at varied heroic heights
    _faceted_mole_dome(body, "body", c_main[0], c_main[1], r_main[0], r_main[1], c_main[2], r_main[2])
    _faceted_mole_dome(body, "arm_r", c_left[0], c_left[1], r_left[0], r_left[1], c_left[2], r_left[2])
    _faceted_mole_dome(body, "arm_l", c_right[0], c_right[1], r_right[0], r_right[1], c_right[2], r_right[2])

    # 3 glossy rosy-pink oval mole noses solidly seated right below each Joe chin (zero side-view gap)
    _mole_button_nose(body, "body", c_main[0], c_main[1] - r_main[1] + 0.014, 0.370, 0.078, 0.070, 0.045)
    _mole_button_nose(body, "arm_r", c_left[0], c_left[1] - r_left[1] + 0.014, 0.226, 0.074, 0.066, 0.043)
    _mole_button_nose(body, "arm_l", c_right[0], c_right[1] - r_right[1] + 0.014, 0.152, 0.072, 0.064, 0.041)

    bones = [
        ("Root", None, (0.0, 0.01, 0.04), (0.0, 0.01, 0.16)),
        ("Body", "Root", c_main[0], 0.10, c_main[2] + 0.14) if False else ("Body", "Root", (0.0, 0.140, 0.10), (0.0, 0.140, 0.64)),
        ("Head", "Body", (0.0, 0.140, 0.64), (0.0, 0.140, 0.70)),
        ("Tail", "Root", (0.0, 0.22, 0.06), (0.0, 0.30, 0.06)),
        ("Arm.L", "Root", (c_right[0], c_right[1], 0.07), (c_right[0], c_right[1], 0.40)),
        ("Arm.R", "Root", (c_left[0], c_left[1], 0.08), (c_left[0], c_left[1], 0.48)),
        ("Leg.L", "Root", (0.16, 0.02, 0.08), (0.18, 0.02, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.02, 0.08), (-0.18, 0.02, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, 0.0, 0.35))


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
