"""Build 21 canonical Gen 1 TM models (TM01-TM25 minus the 4 already built) + 192x192 icons.

Same optical-disc-in-colored-sleeve silhouette & faceted PBR styling as
`build_items_stones_tms.py` (shared sleeve assembly is imported, not edited), but every
TM carries its own bespoke sculpted 3D move emblem on the sleeve badge.

Items (21): tm01_mega_punch, tm02_razor_wind, tm03_swords_dance, tm04_whirlwind,
tm05_mega_kick, tm07_horn_drill, tm08_body_slam, tm09_take_down, tm10_double_edge,
tm12_water_gun, tm13_ice_beam, tm14_blizzard, tm15_hyper_beam, tm16_pay_day,
tm17_submission, tm18_counter, tm19_seismic_toss, tm20_rage, tm22_solar_beam,
tm23_dragon_rage, tm25_thunder

Outputs:
  - public/models/items/<item_id>.glb
  - models/blend/items/<item_id>.blend
  - public/models/items/icons/<item_id>.png
  - models/previews/items_gen1_tms_a.png
"""

from __future__ import annotations

import math
import os
import sys

from mathutils import Vector
from mathutils.geometry import tessellate_polygon

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import build_items_stones_tms as base  # noqa: E402
from blender import core, items_common  # noqa: E402

TMP_DIR = os.path.join(core.PREVIEW_DIR, "_tmp_gen1_tms_a")
CONTACT_SHEET_PATH = os.path.join(core.PREVIEW_DIR, "items_gen1_tms_a.png")

ROT_XZ_FACE = base.ROT_XZ_FACE
add_curved_ribbon = base.add_curved_ribbon
add_xz_bevel_disc = base.add_xz_bevel_disc
add_flat_bar = base.add_flat_bar
add_poly_slab_xz = base.add_poly_slab_xz


# --------------------------------------------------------------------------------------
# 2D polygon helpers (local emblem coords: u = right, w = up, relative to emblem center)
# --------------------------------------------------------------------------------------
def P(c: Vector, u: float, w: float, dy: float = 0.0) -> Vector:
    return Vector((c.x + u, c.y + dy, c.z + w))


def _area(pts):
    a = 0.0
    n = len(pts)
    for i in range(n):
        x0, z0 = pts[i]
        x1, z1 = pts[(i + 1) % n]
        a += x0 * z1 - x1 * z0
    return 0.5 * a


def _clean(pts):
    """Remove consecutive duplicates (incl. wrap) and orient CCW (front normal -Y)."""
    out = []
    for q in pts:
        q = (float(q[0]), float(q[1]))
        if not out or math.hypot(q[0] - out[-1][0], q[1] - out[-1][1]) > 1e-5:
            out.append(q)
    while len(out) > 1 and math.hypot(out[0][0] - out[-1][0], out[0][1] - out[-1][1]) <= 1e-5:
        out.pop()
    if _area(out) < 0:
        out.reverse()
    return out


def offset_poly(pts, d):
    """Mitered inward offset (d>0 inward, d<0 outward) of a CCW polygon."""
    n = len(pts)
    out = []

    def nrm(a, b):
        dx, dz = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(dx, dz) or 1.0
        return (-dz / ln, dx / ln)

    for i in range(n):
        p0, p1, p2 = pts[i - 1], pts[i], pts[(i + 1) % n]
        n1, n2 = nrm(p0, p1), nrm(p1, p2)
        dot = max(0.25, 1.0 + n1[0] * n2[0] + n1[1] * n2[1])
        k = d / dot
        out.append((p1[0] + (n1[0] + n2[0]) * k, p1[1] + (n1[1] + n2[1]) * k))
    return out


def outline(pts, d):
    return offset_poly(_clean(pts), -d)


def xform(pts, ang_deg=0.0, ox=0.0, oz=0.0, k=1.0):
    """Local (a,b) with b along the axis -> (u,w); axis tilts clockwise by ang from vertical."""
    ca, sa = math.cos(math.radians(ang_deg)), math.sin(math.radians(ang_deg))
    return [(ox + k * (a * ca + b * sa), oz + k * (-a * sa + b * ca)) for a, b in pts]


def circ(cx, cz, rx, rz, n, rot_deg=0.0):
    return [
        (cx + rx * math.cos(math.radians(rot_deg) + 2 * math.pi * i / n), cz + rz * math.sin(math.radians(rot_deg) + 2 * math.pi * i / n))
        for i in range(n)
    ]


def star(cx, cz, ro, ri, n, rot_deg=0.0, zs=1.0, tips=None):
    pts = []
    for i in range(2 * n):
        a = math.radians(90.0 + rot_deg + 180.0 * i / n)
        if i % 2 == 0:
            r = tips[(i // 2) % len(tips)] if tips else ro
        else:
            r = ri
        pts.append((cx + r * math.cos(a), cz + r * zs * math.sin(a)))
    return pts


def crescent(cx, cz, rx, rz, a0, a1, T, n=10):
    outer, inner = [], []
    for i in range(n + 1):
        t = i / n
        a = math.radians(a0 + (a1 - a0) * t)
        s = math.sin(math.pi * t)
        fr = 1.0 - T * s / rz
        outer.append((cx + rx * math.cos(a), cz + rz * math.sin(a)))
        inner.append((cx + rx * fr * math.cos(a), cz + rz * fr * math.sin(a)))
    return outer + inner[::-1]


def chevron(cx, cz, d, hh, s=1.0):
    return [(cx - s * d, cz + hh), (cx, cz + hh), (cx + s * d, cz), (cx, cz - hh), (cx - s * d, cz - hh), (cx, cz)]


def rect(u0, w0, u1, w1):
    return [(u0, w0), (u1, w0), (u1, w1), (u0, w1)]


def bar2d(a, b, w0, w1=None):
    """Tapered bar polygon from a to b with half-widths w0 -> w1."""
    w1 = w0 if w1 is None else w1
    dx, dz = b[0] - a[0], b[1] - a[1]
    ln = math.hypot(dx, dz) or 1.0
    nx, nz = -dz / ln, dx / ln
    return [(a[0] + nx * w0, a[1] + nz * w0), (b[0] + nx * w1, b[1] + nz * w1), (b[0] - nx * w1, b[1] - nz * w1), (a[0] - nx * w0, a[1] - nz * w0)]


def arrow2d(sl, sw, hl, hw):
    return [(-sw, 0.0), (sw, 0.0), (sw, sl), (hw, sl), (0.0, sl + hl), (-hw, sl), (-sw, sl)]


def drop2d(cx, cz, r, hh=2.2):
    pts = [(cx, cz + r * hh)]
    for i in range(10):
        a = math.radians(48.0 - (276.0 * i / 9.0))
        pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return pts


# --------------------------------------------------------------------------------------
# Emblem solids
# --------------------------------------------------------------------------------------
def ext(p: core.Part, c: Vector, pts, h: float, pal: str, side: str | None = None, layer: float = 0.0, bev: float = 0.003) -> None:
    """Extrude an arbitrary (concave ok) polygon toward the viewer with a chamfered front."""
    poly = _clean(pts)
    if len(poly) < 3:
        return
    side = side or pal
    y_back = c.y - layer + 0.008
    y_front = c.y - layer - h
    ch = min(h * 0.5, 0.006)
    y_mid = y_front + ch
    inner = offset_poly(poly, min(bev, h * 0.6)) if bev > 0 else poly

    def ring(pl, y):
        return [Vector((c.x + u, y, c.z + w)) for u, w in pl]

    r0, r1, r2 = ring(poly, y_back), ring(poly, y_mid), ring(inner, y_front)
    vr = [[p.vert(v) for v in r] for r in (r0, r1, r2)]
    p.skin(vr, lambda k, _i: side if k == 0 else pal, True)
    for t in tessellate_polygon([r2]):
        p.face([vr[2][i] for i in t], pal)
    for t in tessellate_polygon([r0]):
        p.face([vr[0][i] for i in t][::-1], side)


def tube_arc(p, c, cu, cw, R, a0, a1, r, dy, pal, n=8):
    pts, ws = [], []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        pts.append(P(c, cu + R * math.cos(a), cw + R * math.sin(a), dy))
        ws.append(r)
    add_curved_ribbon(p, pts, ws, ws, pal, segs=6)


def spiral_drill(p, c, base_uw, tip_uw, r0, r1, turns, lobes, pal_a, pal_b, cap_pal, n=18, m=14):
    a = P(c, base_uw[0], base_uw[1], -0.014)
    b = P(c, tip_uw[0], tip_uw[1], -0.014)
    axis = (b - a).normalized()
    u = Vector((-axis.z, 0.0, axis.x)).normalized()
    v = Vector((0.0, -1.0, 0.0))
    rings = []
    twists = []
    for k in range(m + 1):
        t = k / m
        ctr = a + (b - a) * t
        r = r0 + (r1 - r0) * (t ** 0.95)
        tw = turns * 2 * math.pi * t
        twists.append(tw)
        ring = []
        for i in range(n):
            th = 2 * math.pi * i / n
            rad = r * (1.0 + 0.34 * math.cos(lobes * (th - tw)) * (1.0 - 0.4 * t))
            ring.append(ctr + u * (rad * math.cos(th)) + v * (rad * 0.72 * math.sin(th)))
        rings.append(ring)

    def pal(k, i):
        th = 2 * math.pi * (i + 0.5) / n
        return pal_a if math.cos(lobes * (th - twists[k])) > -0.05 else pal_b

    p.loft(rings, pal, closed=True, cap_start=cap_pal, cap_end=pal_a)


# --------------------------------------------------------------------------------------
# 21 emblems
# --------------------------------------------------------------------------------------
def _emb_mega_punch(p, c):
    gold = "em_gold_metal"
    items_common.add_torus_ring(p, P(c, 0, 0, -0.004), 0.069, 0.0065, gold, 20, 5, axis="Y")
    for k in range(8):
        a = math.radians(22.5 + 45.0 * k)
        p.octa(P(c, 0.069 * math.cos(a), 0.069 * math.sin(a), -0.012), 0.008, 0.006, 0.008, "em_gold_bright")
    ext(p, c, [(-0.046, -0.034), (0.038, -0.036), (0.048, -0.018), (0.046, 0.008), (-0.044, 0.008), (-0.050, -0.012)], 0.012, "theme_main", "slate_dark", layer=0.003)
    for i, xc in enumerate((-0.033, -0.011, 0.011, 0.033)):
        hw = 0.0095
        ext(p, c, [(xc - hw, 0.002), (xc + hw, 0.002), (xc + hw + 0.001, 0.030), (xc + 0.006, 0.040), (xc - 0.006, 0.040), (xc - hw - 0.001, 0.030)], 0.017, "theme_accent", "theme_main", layer=0.003)
        p.octa(P(c, xc, 0.034, -0.023), 0.0055, 0.004, 0.0055, gold)
    ext(p, c, [(-0.050, -0.008), (-0.046, -0.024), (0.020, -0.020), (0.030, -0.010), (0.020, 0.002), (-0.040, 0.006)], 0.012, "theme_main", "slate_dark", layer=0.016)
    ext(p, c, rect(-0.042, -0.050, 0.042, -0.036), 0.012, gold, "em_gold_bright", layer=0.006)


def _emb_razor_wind(p, c):
    for cz, a0, a1 in ((-0.022, 18, 152), (0.022, 198, 332)):
        cx = -0.004 if cz < 0 else 0.004
        ext(p, c, crescent(cx, cz, 0.080, 0.064, a0, a1, 0.030, 12), 0.012, "theme_main", "slate_dark")
        ext(p, c, crescent(cx, cz, 0.076, 0.060, a0 + 12, a1 - 12, 0.014, 10), 0.008, "theme_accent", "theme_main", layer=0.010)
    for sgn in (-1, 1):
        ext(p, c, bar2d((sgn * 0.010, 0.0), (sgn * 0.058, 0.0), 0.0035, 0.0015), 0.008, "theme_accent", "theme_main", layer=0.004)
        ext(p, c, bar2d((sgn * 0.016, 0.012), (sgn * 0.046, 0.012), 0.0025, 0.001), 0.007, "em_wind_white", "theme_accent", layer=0.004)
        ext(p, c, bar2d((sgn * 0.016, -0.012), (sgn * 0.046, -0.012), 0.0025, 0.001), 0.007, "em_wind_white", "theme_accent", layer=0.004)
    p.octa(P(c, 0, 0, -0.016), 0.012, 0.008, 0.016, "em_wind_white")


def _emb_swords_dance(p, c):
    def sword(ang, layer):
        k = 0.9
        blade = [(-0.010, -0.026), (0.010, -0.026), (0.010, 0.056), (0.0, 0.088), (-0.010, 0.056)]
        ext(p, c, xform(blade, ang, 0, 0, k), 0.010, "em_ivory_steel", "em_steel_edge", layer=layer)
        ridge = [(-0.0035, -0.020), (0.0035, -0.020), (0.0035, 0.066), (0.0, 0.074), (-0.0035, 0.066)]
        ext(p, c, xform(ridge, ang, 0, 0, k), 0.005, "em_steel_edge", layer=layer + 0.008)
        guard = [(-0.030, -0.030), (-0.027, -0.041), (0.027, -0.041), (0.030, -0.030), (0.0, -0.024)]
        ext(p, c, xform(guard, ang, 0, 0, k), 0.012, "theme_accent", "em_crimson_dark", layer=layer + 0.004)
        grip = rect(-0.0055, -0.070, 0.0055, -0.040)
        ext(p, c, xform(grip, ang, 0, 0, k), 0.010, "em_grip_cloth", layer=layer + 0.002)
        pommel = [(0.0, -0.090), (0.010, -0.080), (0.0, -0.070), (-0.010, -0.080)]
        ext(p, c, xform(pommel, ang, 0, 0, k), 0.012, "theme_accent", "em_crimson_dark", layer=layer + 0.002)

    sword(46.0, 0.0)
    sword(-46.0, 0.016)
    p.octa(P(c, 0, 0, -0.036), 0.009, 0.007, 0.012, "theme_accent")


def _emb_whirlwind(p, c):
    pals = ["em_sky_wind", "theme_accent", "em_white_wind", "em_sky_wind", "theme_accent"]
    tiers = [(0.050, 0.082), (0.027, 0.068), (0.005, 0.054), (-0.016, 0.040), (-0.036, 0.026)]
    for k, ((z, rx), pal) in enumerate(zip(tiers, pals)):
        cx = 0.007 * (-1) ** k
        ext(p, c, crescent(cx, z, rx, rx * 0.34, 195, 345, 0.013 + 0.001 * (4 - k), 11), 0.010, pal, "theme_main", layer=0.002 * k)
    p.cone(P(c, 0, -0.040, -0.006), P(c, 0.006, -0.064, -0.006), 0.010, "em_sky_wind", segs=5, up_hint=Vector((0, -1, 0)))
    p.octa(P(c, 0.074, 0.044, -0.012), 0.008, 0.006, 0.006, "em_white_wind")
    p.octa(P(c, -0.078, 0.024, -0.012), 0.007, 0.005, 0.005, "em_sky_wind")
    p.octa(P(c, 0.058, -0.020, -0.012), 0.006, 0.005, 0.005, "em_sky_wind")


def _emb_mega_kick(p, c):
    ext(p, c, star(0.056, 0.026, 0.040, 0.019, 8, 10), 0.010, "em_amber", "theme_accent", layer=0.0)
    ext(p, c, star(0.056, 0.026, 0.024, 0.012, 8, 32), 0.008, "theme_accent", "em_amber", layer=0.008)
    ang = -26.0
    ox, oz = -0.030, -0.004; kb = 1.15
    boot = [(-0.030, 0.040), (0.004, 0.040), (0.008, 0.004), (0.050, -0.008), (0.064, -0.020), (0.062, -0.034), (-0.036, -0.034), (-0.038, -0.016), (-0.032, 0.0)]
    ext(p, c, xform(boot, ang, ox, oz, kb), 0.014, "theme_main", "slate_dark", layer=0.012)
    sole = [(-0.040, -0.048), (0.056, -0.048), (0.068, -0.040), (0.066, -0.034), (-0.036, -0.034), (-0.040, -0.040)]
    ext(p, c, xform(sole, ang, ox, oz, kb), 0.016, "em_gold_metal", "slate_dark", layer=0.012)
    ext(p, c, xform(rect(-0.032, 0.030, 0.006, 0.044), ang, ox, oz, kb), 0.018, "em_gold_metal", "em_amber", layer=0.012)
    for lz in (0.0, 0.010, 0.020):
        ext(p, c, xform(bar2d((0.014 + lz * 0.9, -0.004 + lz * 0.1 + 0.002), (0.034 + lz * 0.9, -0.014 + lz * 0.1), 0.0035), ang, ox, oz, kb), 0.020, "em_amber", layer=0.012)
    p.octa(P(c, 0.034, 0.012, -0.042), 0.009, 0.007, 0.009, "em_gold_bright")


def _emb_horn_drill(p, c):
    base_pt, tip_pt = (-0.056, -0.042), (0.066, 0.050)
    axis = Vector((tip_pt[0] - base_pt[0], 0.0, tip_pt[1] - base_pt[1])).normalized()
    # collar rings
    for off, r, pal in ((-0.026, 0.034, "em_charcoal_horn"), (-0.010, 0.038, "em_silver_horn")):
        s = (base_pt[0] + axis.x * off, base_pt[1] + axis.z * off)
        e = (base_pt[0] + axis.x * (off + 0.014), base_pt[1] + axis.z * (off + 0.014))
        a3, b3 = P(c, s[0], s[1], -0.014), P(c, e[0], e[1], -0.014)
        ax = (b3 - a3).normalized()
        u = Vector((-ax.z, 0.0, ax.x)).normalized()
        v = Vector((0.0, -1.0, 0.0))
        rr = [core.axis_ring(a3, u, v, r, r * 0.72, 12), core.axis_ring(b3, u, v, r, r * 0.72, 12)]
        p.loft(rr, pal, closed=True, cap_start=pal, cap_end=pal)
    spiral_drill(p, c, base_pt, tip_pt, 0.032, 0.002, 2.2, 3, "em_silver_horn", "em_charcoal_horn", "em_charcoal_horn")
    for k in range(3):
        ext(p, c, bar2d((-0.080 + 0.006 * k, 0.020 - 0.014 * k - 0.0), (-0.052 + 0.006 * k, 0.020 - 0.014 * k - 0.0), 0.0025, 0.001), 0.006, "theme_accent", layer=0.002)


def _emb_body_slam(p, c):
    ext(p, c, rect(-0.080, -0.060, 0.080, -0.050), 0.008, "titanium_metal", "slate_dark", layer=0.0)
    ext(p, c, rect(-0.056, -0.052, 0.056, -0.022), 0.012, "em_steel_deep", "slate_dark", layer=0.004)
    ext(p, c, rect(-0.044, -0.022, 0.044, 0.006), 0.012, "theme_main", "em_steel_deep", layer=0.012)
    ext(p, c, rect(-0.030, 0.006, 0.030, 0.030), 0.012, "theme_accent", "theme_main", layer=0.020)
    ext(p, c, rect(-0.016, 0.014, 0.016, 0.040), 0.010, "em_slam_white", "theme_accent", layer=0.028)
    for s in (-1, 1):
        ext(p, c, chevron(s * 0.068, 0.0, 0.012, 0.030, s), 0.008, "theme_accent", "em_steel_deep", layer=0.002)
        ext(p, c, chevron(s * 0.084, 0.0, 0.009, 0.020, s), 0.007, "em_slam_white", "theme_accent", layer=0.002)
    for ox, oz in ((-0.064, -0.044), (0.066, -0.044), (-0.020, -0.058)):
        p.octa(P(c, ox, oz, -0.016), 0.008, 0.006, 0.006, "titanium_metal")


def _emb_take_down(p, c):
    arr = arrow2d(0.064, 0.017, 0.046, 0.040)
    a_pts = xform(arr, 90, -0.032, 0.0)
    ext(p, c, outline(a_pts, 0.007), 0.008, "em_ram_brown", "slate_dark", layer=0.0)
    ext(p, c, a_pts, 0.010, "theme_accent", "em_crimson_dark", layer=0.006)
    for cx in (-0.012, 0.006):
        ext(p, c, chevron(cx, 0.0, 0.006, 0.011, 1.0), 0.006, "em_ram_pink", "theme_accent", layer=0.014)
    for z, ln in ((0.036, 0.040), (0.0, 0.028), (-0.036, 0.040)):
        ext(p, c, bar2d((-0.042 - ln, z), (-0.042, z), 0.0035, 0.0012), 0.008, "em_ram_brown", "slate_dark", layer=0.002)
    p.octa(P(c, 0.072, 0.0, -0.028), 0.008, 0.006, 0.010, "em_ram_pink")


def _emb_double_edge(p, c):
    dia = [(0.0, 0.066), (0.084, 0.0), (0.0, -0.066), (-0.084, 0.0)]
    ext(p, c, outline(dia, 0.0), 0.006, "em_crimson_dark", "slate_dark", layer=0.0)
    inner = offset_poly(_clean(dia), 0.012)
    ext(p, c, inner, 0.008, "theme_main", "em_crimson_dark", layer=0.004)
    inner2 = offset_poly(_clean(dia), 0.020)
    ext(p, c, inner2, 0.008, "slate_dark", "em_crimson_dark", layer=0.010)
    for s in (-1, 1):
        blade = [(-0.014, 0.008), (0.014, 0.008), (0.013, 0.036), (0.0, 0.060), (-0.013, 0.036)]
        ext(p, c, [(u, s * w) for u, w in blade], 0.010, "em_ivory_steel", "em_steel_edge", layer=0.016)
        ext(p, c, [(u * 0.28, s * w) for u, w in [(-0.014, 0.012), (0.014, 0.012), (0.013, 0.036), (0.0, 0.056), (-0.013, 0.036)]], 0.005, "em_steel_edge", layer=0.024)
        ext(p, c, [(s * 0.054, 0.0), (s * 0.030, 0.011), (s * 0.030, -0.011)], 0.008, "em_ivory_steel", "em_steel_edge", layer=0.016)
    ext(p, c, rect(-0.026, -0.006, 0.026, 0.006), 0.012, "em_gold_metal", "em_crimson_dark", layer=0.020)
    p.octa(P(c, 0, 0, -0.036), 0.010, 0.008, 0.014, "theme_main")


def _emb_water_gun(p, c):
    ext(p, c, [(-0.080, 0.004), (-0.080, 0.030), (-0.064, 0.042), (-0.004, 0.042), (0.010, 0.030), (0.010, 0.008), (-0.006, 0.0)], 0.014, "em_water_deep", "slate_dark", layer=0.0)
    ext(p, c, [(-0.072, 0.040), (-0.014, 0.040), (-0.010, 0.054), (-0.022, 0.062), (-0.062, 0.062), (-0.074, 0.054)], 0.012, "em_water_light", "em_water_deep", layer=0.004)
    ext(p, c, [(-0.072, 0.006), (-0.044, 0.006), (-0.040, -0.030), (-0.054, -0.046), (-0.074, -0.040)], 0.014, "theme_main", "em_water_deep", layer=0.0)
    ext(p, c, [(0.008, 0.034), (0.028, 0.029), (0.028, 0.013), (0.008, 0.008)], 0.018, "em_water_light", "em_water_deep", layer=0.0)
    ext(p, c, rect(-0.036, -0.014, -0.028, 0.002), 0.020, "em_water_white", layer=0.0)
    ext(p, c, rect(-0.060, 0.018, -0.020, 0.028), 0.018, "em_water_white", "em_water_light", layer=0.004)
    pts = [P(c, *uv, -0.010) for uv in [(0.028, 0.021), (0.046, 0.030), (0.062, 0.022), (0.072, 0.002), (0.076, -0.014)]]
    ws = [0.003, 0.0045, 0.0055, 0.0065, 0.0075]
    add_curved_ribbon(p, pts, ws, ws, "em_water_light", segs=6)
    ext(p, c, drop2d(0.076, -0.040, 0.012), 0.012, "em_water_light", "theme_main", layer=0.0)
    ext(p, c, drop2d(0.052, -0.040, 0.0065), 0.010, "em_water_white", "em_water_light", layer=0.0)
    ext(p, c, drop2d(0.092, -0.026, 0.0055), 0.010, "em_water_light", "theme_main", layer=0.0)


def _emb_ice_beam(p, c):
    arm = [(-0.007, 0.012), (-0.0055, 0.046), (0.0, 0.064), (0.0055, 0.046), (0.007, 0.012)]
    br = [(-0.0035, 0.0), (-0.003, 0.014), (0.0, 0.024), (0.003, 0.014), (0.0035, 0.0)]
    for k in range(6):
        ang = 60.0 * k
        pal = "em_ice_white" if k % 2 == 0 else "em_ice_blue"
        ext(p, c, xform(arm, ang), 0.012, pal, "theme_main", layer=0.0)
        for bz, bl in ((0.028, 1.0), (0.044, 0.7)):
            for s in (-1, 1):
                b2 = xform([(a * bl, b * bl) for a, b in br], s * 52.0, 0.0, bz)
                ext(p, c, xform(b2, ang), 0.009, "em_ice_blue", "theme_main", layer=0.0, bev=0.0015)
    ext(p, c, circ(0, 0, 0.020, 0.020, 6, 30), 0.018, "em_ice_white", "em_ice_blue", layer=0.006)
    ext(p, c, circ(0, 0, 0.010, 0.010, 6, 0), 0.010, "em_ice_blue", "em_ice_white", layer=0.020)
    p.octa(P(c, 0, 0, -0.034), 0.008, 0.007, 0.010, "em_ice_white")


def _emb_blizzard(p, c):
    ledge = [(-0.088, 0.068), (0.088, 0.068), (0.088, 0.054), (0.072, 0.046), (0.058, 0.056), (0.040, 0.044), (0.020, 0.054), (0.0, 0.044), (-0.020, 0.054), (-0.040, 0.044), (-0.058, 0.056), (-0.072, 0.046), (-0.088, 0.054)]
    ext(p, c, ledge, 0.014, "em_frost_blue", "theme_main", layer=0.0)
    y = -0.012
    for x, tip_z, r in ((-0.050, -0.040, 0.0145), (0.0, -0.062, 0.018), (0.050, -0.046, 0.0155)):
        p.cone(P(c, x, 0.050, y), P(c, x + 0.002, tip_z, y), r, "em_frost_blue", segs=5, up_hint=Vector((0, -1, 0)))
        p.cone(P(c, x - 0.004, 0.046, y - 0.007), P(c, x + 0.001, tip_z + 0.010, y - 0.007), r * 0.45, "em_frost_white", segs=4, up_hint=Vector((0, -1, 0)))
    for x, tip_z, r in ((-0.025, -0.002, 0.0085), (0.026, 0.002, 0.009), (-0.076, 0.012, 0.007), (0.076, 0.016, 0.007)):
        p.cone(P(c, x, 0.050, y), P(c, x, tip_z, y), r, "theme_accent", segs=4, up_hint=Vector((0, -1, 0)))
    p.octa(P(c, -0.072, -0.040, -0.014), 0.010, 0.008, 0.022, "em_frost_white")
    p.octa(P(c, 0.074, -0.048, -0.014), 0.009, 0.007, 0.018, "em_frost_blue")
    items_common.add_star_crystal(p, P(c, 0, 0.062, -0.014), 0.017, 0.008, 0.014, 6, "em_frost_white", "em_frost_blue", rot_euler=ROT_XZ_FACE)


def _emb_hyper_beam(p, c):
    items_common.add_star_crystal(p, P(c, 0, 0, -0.004), 0.068, 0.030, 0.020, 8, "em_crimson_dark", "theme_main", rot_euler=ROT_XZ_FACE)
    items_common.add_star_crystal(p, P(c, 0, 0, -0.010), 0.050, 0.022, 0.020, 8, "theme_accent", "theme_main", rot_euler=(math.pi * 0.5, math.radians(22.5), 0.0))
    ext(p, c, [(-0.092, 0.0), (-0.060, 0.011), (0.060, 0.011), (0.092, 0.0), (0.060, -0.011), (-0.060, -0.011)], 0.012, "em_beam_gold", "em_amber", layer=0.018)
    ext(p, c, [(-0.060, 0.0), (-0.030, 0.005), (0.030, 0.005), (0.060, 0.0), (0.030, -0.005), (-0.030, -0.005)], 0.006, "em_beam_white", layer=0.028)
    p.octa(P(c, 0, 0, -0.040), 0.020, 0.012, 0.020, "em_beam_gold")
    p.octa(P(c, 0, 0, -0.046), 0.009, 0.007, 0.009, "em_beam_white")


def _emb_pay_day(p, c):
    add_xz_bevel_disc(p, P(c, 0.030, 0.008, -0.002), 0.044, 0.044, 0.012, "em_coin_bronze", "em_coin_dark", segs=16, bevel=0.004)
    items_common.add_torus_ring(p, P(c, 0.030, 0.008, -0.010), 0.036, 0.004, "em_coin_gold", 16, 4, axis="Y")
    fc = (-0.016, -0.002)
    items_common.add_gear_or_knurl(p, P(c, fc[0], fc[1], -0.010), 0.050, 0.057, 0.016, 22, "em_coin_gold", rot_euler=ROT_XZ_FACE, tooth_duty=0.55)
    add_xz_bevel_disc(p, P(c, fc[0], fc[1], -0.016), 0.047, 0.047, 0.010, "em_coin_bright", "em_coin_gold", segs=18, bevel=0.003)
    items_common.add_torus_ring(p, P(c, fc[0], fc[1], -0.021), 0.039, 0.003, "em_coin_gold", 18, 4, axis="Y")
    j = [(-0.012, 0.030), (0.016, 0.030), (0.016, 0.021), (0.011, 0.021), (0.011, -0.012), (0.004, -0.026), (-0.006, -0.030), (-0.016, -0.024), (-0.018, -0.014), (-0.009, -0.014), (-0.007, -0.019), (-0.002, -0.020), (0.002, -0.014), (0.002, 0.021), (-0.012, 0.021)]
    ext(p, c, xform(j, 0, fc[0], fc[1]), 0.008, "em_coin_bronze", "em_coin_dark", layer=0.016, bev=0.0015)


def _emb_submission(p, c):
    ext(p, c, rect(-0.094, -0.016, 0.094, 0.016), 0.008, "em_belt_dark", "slate_dark", layer=0.0)
    for k in range(-5, 6):
        ext(p, c, rect(k * 0.017 - 0.004, -0.016, k * 0.017 + 0.004, 0.016), 0.0095, "theme_accent", "em_belt_dark", layer=0.0, bev=0.0012)
    ra, rb = (-0.025, 0.0), (0.025, 0.0)
    R = 0.040
    items_common.add_torus_ring(p, P(c, ra[0], ra[1], -0.014), R, 0.0085, "em_lock_steel", 20, 6, axis="Y")
    items_common.add_torus_ring(p, P(c, rb[0], rb[1], -0.014), R, 0.0085, "em_lock_metal", 20, 6, axis="Y")
    # over/under bridges so the rings read as interlocked
    tube_arc(p, c, ra[0], ra[1], R, -66, -38, 0.0085, -0.026, "em_lock_steel", 6)
    tube_arc(p, c, rb[0], rb[1], R, 114, 142, 0.0085, -0.026, "em_lock_metal", 6)
    p.octa(P(c, 0, 0, -0.034), 0.007, 0.006, 0.007, "em_lock_metal")


def _emb_counter(p, c):
    shield = [(-0.056, 0.052), (0.056, 0.052), (0.056, 0.002), (0.032, -0.040), (0.0, -0.064), (-0.032, -0.040), (-0.056, 0.002)]
    ext(p, c, shield, 0.010, "em_shield_steel", "slate_dark", layer=0.0)
    ext(p, c, offset_poly(_clean(shield), 0.008), 0.008, "em_shield_dark", "em_shield_steel", layer=0.008)
    ext(p, c, xform(chevron(0, 0, 0.018, 0.040, 1.0), -90, 0.0, 0.008), 0.010, "theme_main", "theme_accent", layer=0.014)
    ext(p, c, xform(chevron(0, 0, 0.014, 0.034, 1.0), -90, 0.0, -0.022), 0.010, "theme_accent", "theme_main", layer=0.014)
    for s in (-1, 1):
        ext(p, c, xform(arrow2d(0.016, 0.0055, 0.016, 0.0125), s * 52.0, s * 0.070, 0.026), 0.012, "theme_main", "theme_accent", layer=0.0)
        ext(p, c, xform(arrow2d(0.010, 0.0035, 0.010, 0.008), s * 52.0, s * 0.064, 0.046), 0.008, "theme_accent", "theme_main", layer=0.0)
    p.octa(P(c, 0, 0.026, -0.028), 0.008, 0.006, 0.008, "em_shield_steel")


def _emb_seismic_toss(p, c):
    gc = P(c, 0.0, -0.014, -0.022)
    p.sphere(gc, 0.032, 0.028, 0.032, "em_stone_tan", segs=9, rings=5)
    for (u, w, rx, rz) in ((-0.014, 0.004, 0.010, 0.008), (0.014, -0.024, 0.009, 0.007)):
        p.octa(P(c, u, w - 0.014, -0.048), rx, 0.004, rz, "em_land_green")
    crack = [(0.004, 0.018), (-0.008, 0.005), (0.006, -0.006), (-0.006, -0.020), (0.002, -0.042)]
    for a, b in zip(crack[:-1], crack[1:]):
        add_flat_bar(p, P(c, a[0], a[1], -0.046), P(c, b[0], b[1], -0.046), 0.0032, 0.003, "em_crack_dark")
    add_flat_bar(p, P(c, -0.008, 0.005, -0.046), P(c, -0.024, 0.000, -0.046), 0.0025, 0.003, "em_crack_dark")
    add_flat_bar(p, P(c, 0.006, -0.006, -0.046), P(c, 0.022, -0.012, -0.046), 0.0025, 0.003, "em_crack_dark")
    cu, cw, R = 0.0, -0.018, 0.066
    angs = [160.0 - 125.0 * i / 8.0 for i in range(9)]
    pts = [P(c, cu + R * math.cos(math.radians(a)), cw + R * math.sin(math.radians(a)), -0.010) for a in angs]
    ws = [0.003 + 0.004 * math.sin(math.pi * i / 8.0 * 0.5 + 0.3) for i in range(9)]
    add_curved_ribbon(p, pts, ws, ws, "em_toss_cream", segs=6)
    a_end = math.radians(angs[-1])
    ex, ez = cu + R * math.cos(a_end), cw + R * math.sin(a_end)
    d = (math.sin(a_end), -math.cos(a_end))
    ext(p, c, xform(arrow2d(0.0, 0.0, 0.030, 0.016), math.degrees(math.atan2(d[0], d[1])), ex - d[0] * 0.012, ez - d[1] * 0.012), 0.008, "em_toss_cream", "theme_accent", layer=0.0)
    for ox, oz, s in ((-0.056, -0.046, 1.0), (0.056, -0.046, 0.8), (0.040, -0.056, 0.6)):
        p.octa(P(c, ox, oz, -0.014), 0.009 * s, 0.006 * s, 0.007 * s, "em_stone_tan")


def _emb_rage(p, c):
    tips = [0.080, 0.070, 0.082, 0.072, 0.078, 0.070]
    ext(p, c, star(0, 0, 0.080, 0.036, 6, 0, 0.82, tips), 0.010, "em_crimson_dark", "slate_dark", layer=0.0)
    ext(p, c, star(0, 0, 0.062, 0.030, 6, 30, 0.82, [0.062, 0.056, 0.064, 0.056, 0.062, 0.056]), 0.010, "theme_main", "em_crimson_dark", layer=0.008)
    ext(p, c, circ(0, 0, 0.040, 0.034, 9, 10), 0.010, "theme_accent", "theme_main", layer=0.016)
    for s in (-1, 1):
        ext(p, c, [(s * 0.034, 0.014), (s * 0.006, -0.004), (s * 0.010, -0.018), (s * 0.032, -0.012)], 0.010, "em_rage_cream", "em_crimson_dark", layer=0.022, bev=0.0015)
        ext(p, c, [(s * 0.022, -0.002), (s * 0.012, -0.004), (s * 0.014, -0.012), (s * 0.022, -0.010)], 0.006, "slate_dark", layer=0.030, bev=0.001)
        ext(p, c, bar2d((s * 0.044, 0.030), (s * 0.006, 0.006), 0.005, 0.0035), 0.008, "em_crimson_dark", layer=0.022, bev=0.0015)
    ext(p, c, [(-0.018, -0.026), (0.018, -0.026), (0.012, -0.036), (-0.012, -0.036)], 0.008, "slate_dark", "em_crimson_dark", layer=0.022, bev=0.0012)


def _emb_solar_beam(p, c):
    ray_long = [(-0.010, 0.036), (0.010, 0.036), (0.0, 0.066)]
    ray_short = [(-0.009, 0.036), (0.009, 0.036), (0.0, 0.058)]
    for k in range(8):
        if k % 2 == 0:
            ext(p, c, xform(ray_long, 45.0 * k), 0.010, "theme_accent", "em_amber", layer=0.0, bev=0.002)
        else:
            ext(p, c, xform(ray_short, 45.0 * k), 0.010, "theme_main", "slate_dark", layer=0.0, bev=0.002)
    items_common.add_torus_ring(p, P(c, 0, 0, -0.010), 0.034, 0.0045, "em_leaf_deep", 16, 4, axis="Y")
    add_xz_bevel_disc(p, P(c, 0, 0, -0.012), 0.031, 0.031, 0.014, "em_disc_gold", "em_amber", segs=16, bevel=0.004)
    items_common.add_torus_ring(p, P(c, 0, 0, -0.020), 0.022, 0.0035, "em_amber", 14, 4, axis="Y")
    p.octa(P(c, 0, 0, -0.026), 0.014, 0.008, 0.014, "em_disc_bright")


def _emb_dragon_rage(p, c):
    for s in (-1, 1):
        pts = [P(c, s * 0.030, 0.020, -0.010), P(c, s * 0.054, 0.036, -0.012), P(c, s * 0.064, 0.060, -0.010)]
        add_curved_ribbon(p, pts, [0.012, 0.009, 0.002], [0.009, 0.007, 0.002], "em_fang_ivory", segs=5)
        p.cone(P(c, s * 0.036, 0.008, -0.010), P(c, s * 0.070, 0.002, -0.010), 0.008, "theme_accent", segs=5, up_hint=Vector((0, -1, 0)))
    head = [(-0.044, 0.032), (-0.020, 0.042), (0.020, 0.042), (0.044, 0.032), (0.040, 0.004), (0.022, -0.022), (0.0, -0.034), (-0.022, -0.022), (-0.040, 0.004)]
    ext(p, c, head, 0.014, "em_dragon_dark", "slate_dark", layer=0.0)
    ext(p, c, xform(chevron(0, 0, 0.010, 0.026, 1.0), -90, 0.0, 0.020), 0.007, "theme_accent", "theme_main", layer=0.012)
    for s in (-1, 1):
        ext(p, c, [(s * 0.036, 0.014), (s * 0.010, 0.002), (s * 0.012, -0.006), (s * 0.034, 0.006)], 0.008, "em_amber_scale", "slate_dark", layer=0.012, bev=0.0012)
        p.cone(P(c, s * 0.018, -0.014, -0.014), P(c, s * 0.014, -0.058, -0.014), 0.0105, "em_fang_ivory", segs=5, up_hint=Vector((0, -1, 0)))
    p.octa(P(c, 0, -0.012, -0.020), 0.006, 0.005, 0.010, "theme_main")


def _emb_thunder(p, c):
    bolt = [(0.010, 0.064), (-0.040, 0.000), (-0.008, 0.000), (-0.030, -0.064), (0.040, -0.010), (0.008, -0.010), (0.040, 0.036)]
    for k, ox, oz, layer in ((1.0, 0.0, 0.0, 0.004), (0.42, -0.072, 0.020, 0.0), (0.42, 0.072, -0.016, 0.0)):
        pts = xform(bolt, 0, ox, oz, k)
        ext(p, c, outline(pts, 0.006 * (k + 0.3)), 0.008, "em_volt_bronze", "slate_dark", layer=layer - 0.004 if layer else 0.0)
        ext(p, c, pts, 0.012, "em_volt_gold", "theme_main", layer=layer + 0.004)
    ext(p, c, xform([(0.010, 0.050), (-0.026, 0.008), (-0.018, 0.008), (0.014, 0.046)], 0, 0, 0, 1.0), 0.006, "theme_accent", layer=0.018, bev=0.0012)


# --------------------------------------------------------------------------------------
# Specs
# --------------------------------------------------------------------------------------
TM_SPECS = [
    ("tm01_mega_punch", "#94a3b8", "#cbd5e1", {"em_gold_metal": "#eab308", "em_gold_bright": "#fde047"}, _emb_mega_punch, 301),
    ("tm02_razor_wind", "#cbd5e1", "#22d3ee", {"em_wind_white": "#f0f9ff"}, _emb_razor_wind, 302),
    ("tm03_swords_dance", "#e2e8f0", "#dc2626", {"em_ivory_steel": "#e2e8f0", "em_steel_edge": "#94a3b8", "em_crimson_dark": "#7f1d1d", "em_grip_cloth": "#991b1b"}, _emb_swords_dance, 303),
    ("tm04_whirlwind", "#94a3b8", "#6ee7b7", {"em_sky_wind": "#7dd3fc", "em_white_wind": "#e0f2fe"}, _emb_whirlwind, 304),
    ("tm05_mega_kick", "#94a3b8", "#fbbf24", {"em_amber": "#f59e0b", "em_gold_metal": "#eab308", "em_gold_bright": "#fde047"}, _emb_mega_kick, 305),
    ("tm07_horn_drill", "#94a3b8", "#475569", {"em_silver_horn": "#cbd5e1", "em_charcoal_horn": "#64748b"}, _emb_horn_drill, 307),
    ("tm08_body_slam", "#94a3b8", "#3b82f6", {"em_steel_deep": "#475569", "em_slam_white": "#dbeafe"}, _emb_body_slam, 308),
    ("tm09_take_down", "#94a3b8", "#dc2626", {"em_ram_brown": "#78350f", "em_ram_pink": "#fecaca", "em_crimson_dark": "#7f1d1d"}, _emb_take_down, 309),
    ("tm10_double_edge", "#dc2626", "#94a3b8", {"em_crimson_dark": "#7f1d1d", "em_ivory_steel": "#e2e8f0", "em_steel_edge": "#94a3b8", "em_gold_metal": "#eab308"}, _emb_double_edge, 310),
    ("tm12_water_gun", "#0ea5e9", "#7dd3fc", {"em_water_deep": "#0369a1", "em_water_light": "#7dd3fc", "em_water_white": "#e0f2fe"}, _emb_water_gun, 312),
    ("tm13_ice_beam", "#38bdf8", "#e0f2fe", {"em_ice_white": "#e0f2fe", "em_ice_blue": "#7dd3fc"}, _emb_ice_beam, 313),
    ("tm14_blizzard", "#06b6d4", "#a5f3fc", {"em_frost_blue": "#67e8f9", "em_frost_white": "#ecfeff"}, _emb_blizzard, 314),
    ("tm15_hyper_beam", "#e11d48", "#fb7185", {"em_crimson_dark": "#9f1239", "em_beam_gold": "#f59e0b", "em_amber": "#d97706", "em_beam_white": "#fef3c7"}, _emb_hyper_beam, 315),
    ("tm16_pay_day", "#f59e0b", "#fcd34d", {"em_coin_gold": "#fbbf24", "em_coin_bright": "#fde047", "em_coin_bronze": "#d97706", "em_coin_dark": "#92400e"}, _emb_pay_day, 316),
    ("tm17_submission", "#c2410c", "#fb923c", {"em_belt_dark": "#7c2d12", "em_lock_steel": "#cbd5e1", "em_lock_metal": "#f59e0b"}, _emb_submission, 317),
    ("tm18_counter", "#ea580c", "#fdba74", {"em_shield_steel": "#cbd5e1", "em_shield_dark": "#334155"}, _emb_counter, 318),
    ("tm19_seismic_toss", "#b91c1c", "#f87171", {"em_stone_tan": "#d6a45a", "em_land_green": "#4d7c0f", "em_crack_dark": "#1c1917", "em_toss_cream": "#fef3c7"}, _emb_seismic_toss, 319),
    ("tm20_rage", "#dc2626", "#f87171", {"em_crimson_dark": "#7f1d1d", "em_rage_cream": "#fde68a"}, _emb_rage, 320),
    ("tm22_solar_beam", "#22c55e", "#eab308", {"em_amber": "#f59e0b", "em_disc_gold": "#fbbf24", "em_disc_bright": "#fef08a", "em_leaf_deep": "#15803d"}, _emb_solar_beam, 322),
    ("tm23_dragon_rage", "#6366f1", "#a5b4fc", {"em_dragon_dark": "#3730a3", "em_fang_ivory": "#f1f5f9", "em_amber_scale": "#fbbf24"}, _emb_dragon_rage, 323),
    ("tm25_thunder", "#eab308", "#fde047", {"em_volt_gold": "#facc15", "em_volt_bronze": "#a16207"}, _emb_thunder, 325),
]


def build_tm_by_spec(spec) -> str:
    item_id, c_main, c_acc, extra_pal, emb_fn, seed = spec
    pal = {
        "theme_main": c_main,
        "theme_accent": c_acc,
        "slate_dark": "#1e293b",
        "titanium_metal": "#64748b",
        "disc_silver": "#cbd5e1",
        **extra_pal,
    }
    return base.build_tm_assembly(item_id, pal, emb_fn, seed)


def build_all() -> None:
    items_common.ensure_item_dirs(TMP_DIR)
    panels = []
    total = len(TM_SPECS)
    for idx, spec in enumerate(TM_SPECS, start=1):
        item_id = build_tm_by_spec(spec)
        _, _, _ctr, size = items_common.compute_scene_bounds(core.OBJECTS)
        tris = sum(len(ob.data.polygons) for ob in core.OBJECTS if ob.type == "MESH")
        print(f"[{idx:02d}/{total}] {item_id}: {tris} tris, raw size=({size.x:.3f}, {size.y:.3f}, {size.z:.3f})")
        tile = items_common.export_item_and_render(
            item_id=item_id,
            arm=None,
            objects=core.OBJECTS,
            tmp_dir=TMP_DIR,
            azim=26.0,
            elev=20.0,
            icon_size=192,
            panel_size=260,
            auto_ground=True,
        )
        panels.append(tile)
    items_common.save_contact_sheet(panels, CONTACT_SHEET_PATH, cols=5)


if __name__ == "__main__":
    build_all()
