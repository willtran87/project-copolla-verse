"""Build and export 14 low-poly, high-detail faceted 3D item models & studio icons for the
remaining Gen 1 Capture Ball (Safari Joeball), Medicines, Vending Drinks & Vitamins.

Outputs:
  - public/models/items/<item_id>.glb (all 14)
  - models/blend/items/<item_id>.blend (all 14)
  - public/models/items/icons/<item_id>.png (192x192 RGBA studio icons)
  - models/previews/items_gen1_meds_vitamins.png (contact sheet)

Palette key names are chosen to avoid core's emissive keywords (gem/ruby/core/orb/sun/...),
so every item stays flat-tone, non-glowing PBR.
"""

from __future__ import annotations

import math
import os
import sys

import bpy  # noqa: F401
import numpy as np
from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import build_items_balls_meds as bbm  # noqa: E402
from blender import core, items_common  # noqa: E402

PI = math.pi


# --------------------------------------------------------------------------------------
# Local geometry helpers
# --------------------------------------------------------------------------------------
class Lathe:
    """Profile bookkeeping for a lathe body so emblems can be seated on the flat front/sides."""

    def __init__(self, rows, segs: int, flat: bool):
        a = np.array([(r[0], r[1], r[2] if len(r) > 2 else r[1]) for r in rows], dtype=float)
        self.z, self.rxs, self.rys = a[:, 0], a[:, 1], a[:, 2]
        self.segs = segs
        self.start = -PI / 2 + (PI / segs if flat else 0.0)
        angs = [self.start + 2 * PI * k / segs for k in range(segs)]
        self.kf = max(-math.sin(t) for t in angs)
        self.ks = max(math.cos(t) for t in angs)

    def rx(self, z):
        return float(np.interp(z, self.z, self.rxs))

    def ry(self, z):
        return float(np.interp(z, self.z, self.rys))

    def fy(self, z):
        return -self.ry(z) * self.kf

    def fx(self, z):
        return self.rx(z) * self.ks


def lathe(p, rows, pal, segs=8, flat=True, cap_start=None, cap_end=None):
    lt = Lathe(rows, segs, flat)
    rings = [core.ellipse_ring(0.0, 0.0, z, rx, ry, segs, lt.start) for z, rx, ry in zip(lt.z, lt.rxs, lt.rys)]
    p.loft(rings, pal, closed=True, cap_start=cap_start, cap_end=cap_end)
    return lt


def band(p, lt, z0, z1, pal, grow=0.004, bevel=0.004):
    """Chamfered collar/label band hugging a Lathe body between z0 and z1."""
    rows = [
        (z0, lt.rx(z0), lt.ry(z0)),
        (z0 + bevel, lt.rx(z0) + grow, lt.ry(z0) + grow),
        (z1 - bevel, lt.rx(z1) + grow, lt.ry(z1) + grow),
        (z1, lt.rx(z1), lt.ry(z1)),
    ]
    rings = [core.ellipse_ring(0.0, 0.0, z, rx, ry, lt.segs, lt.start) for z, rx, ry in rows]
    p.loft(rings, pal, closed=True, cap_start=pal, cap_end=pal)


def bcyl(p, z0, z1, r, pal, segs=8, bevel=0.006, r_top=None, pal_b=None, flat=True, cx=0.0, cy=0.0, ry_scale=1.0):
    rt = r if r_top is None else r_top
    b = min(bevel, (z1 - z0) * 0.32, r * 0.35, rt * 0.35)
    start = -PI / 2 + (PI / segs if flat else 0.0)

    def ring(z, rr):
        return core.ellipse_ring(cx, cy, z, rr, rr * ry_scale, segs, start)

    if b <= 1e-4:
        rings = [ring(z0, r), ring(z1, rt)]
        p.loft(rings, pal, closed=True, cap_start=pal, cap_end=pal)
        return
    rings = [ring(z0, r - 0.85 * b), ring(z0 + b, r), ring(z1 - b, rt), ring(z1, rt - 0.85 * b)]
    pf = pal if not pal_b else (lambda k, _i: pal if k == 1 else pal_b)
    p.loft(rings, pf, closed=True, cap_start=pal, cap_end=pal)


def ocyl(p, center, axis, length, r0, r1, pal, segs=8, bevel=0.004):
    bbm._add_oriented_cyl(p, center, axis, length, r0, r1, pal, segs=segs, bevel=bevel)


def ngon2(cx, cz, rx, rz, n, rot=PI / 8):
    return [(cx + rx * math.cos(rot + 2 * PI * k / n), cz + rz * math.sin(rot + 2 * PI * k / n)) for k in range(n)]


def poly_plate(p, pts2, y_front, depth, pal, rim=None, bevel=0.0):
    """Front-facing (-Y) plate; front face at y_front, extruded +Y by depth (sunk into body)."""
    pts = [Vector((x, y_front, z)) for x, z in pts2]
    p.bevel_plate(pts, Vector((0.0, depth, 0.0)), pal, pal_back=rim or pal, pal_rim=rim or pal, bevel=bevel)


def emblem_y(lt, z, protrude):
    return lt.fy(z) - protrude, protrude + 0.012


def chevron_pts(cx, cz, w, h, t, up=True):
    s = 1.0 if up else -1.0
    base = [(-w, 0.0), (0.0, h), (w, 0.0), (w, -t), (0.0, h - t), (-w, -t)]
    return [(cx + x, cz + s * (z - h * 0.5 + t * 0.5)) for x, z in base]


def heart_pts(cx, cz, s, n=14):
    pts = []
    for k in range(n):
        t = 2 * PI * k / n
        x = 16 * math.sin(t) ** 3
        z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((cx + x * s / 17.0, cz + (z + 2.5) * s / 17.0))
    return pts


def leaf_pts(cx, cz, L, w, ang):
    base = [(0.0, 0.0), (0.25 * L, 0.5 * w), (0.65 * L, 0.5 * w), (L, 0.0), (0.65 * L, -0.5 * w), (0.25 * L, -0.5 * w)]
    ca, sa = math.cos(ang), math.sin(ang)
    return [(cx + x * ca - y * sa, cz + x * sa + y * ca) for x, y in base]


def shield_pts(cx, cz, w, h):
    base = [(-1.0, 0.5), (0.0, 0.60), (1.0, 0.5), (1.0, 0.05), (0.7, -0.26), (0.0, -0.5), (-0.7, -0.26), (-1.0, 0.05)]
    return [(cx + x * w, cz + z * h) for x, z in base]


def box_xz(p, cx, y, cz, length, depth, thick, phi, pal):
    """Front-facing bar lying in the XZ plane, long axis at angle phi from +X."""
    p.box((cx, y, cz), length, depth, thick, pal, rot_euler=(0.0, -phi, 0.0))


def snowflake(p, c, R, y, depth, pal, pal2):
    cx, cz = c
    for k in range(3):
        box_xz(p, cx, y, cz, R * 2.0, depth, R * 0.17, k * PI / 3, pal)
    for k in range(6):
        phi = k * PI / 3
        for frac, sc in ((0.62, 0.42), (0.34, 0.26)):
            bx, bz = cx + math.cos(phi) * R * frac, cz + math.sin(phi) * R * frac
            for sgn in (-1, 1):
                box_xz(p, bx + math.cos(phi + sgn * 0.9) * R * sc * 0.45, y - depth * 0.1,
                       bz + math.sin(phi + sgn * 0.9) * R * sc * 0.45, R * sc, depth * 0.8, R * 0.11,
                       phi + sgn * 0.9, pal2)
    poly = ngon2(cx, cz, R * 0.27, R * 0.27, 6, rot=PI / 6)
    poly_plate(p, poly, y - depth * 0.4, depth * 1.2, pal2, rim=pal, bevel=0.2)


def crystal(p, base, direction, length, r, pal_a, pal_b, segs=6, twist=0.0):
    b = Vector(base)
    d = Vector(direction).normalized()
    u, v = core.ortho_frame(d)
    marks = [(0.0, 0.72), (0.10, 1.0), (0.64, 0.92), (0.84, 0.55)]
    rings = [core.axis_ring(b + d * (length * t), u, v, r * k, r * k, segs, twist) for t, k in marks]
    vr = p.loft(rings, lambda k, i: pal_a if (i + k) % 2 == 0 else pal_b, closed=True, cap_start=pal_a)
    p.fan(vr[-1], b + d * length, pal_b)


def begin(item_id, pal, name, tags=None):
    col = core.reset_scene_state(pal, tags)
    mats = core.make_pbr_materials(f"Mat_{item_id}")
    return col, mats, core.Part(name)


def finish(item_id, p, mats, col, seed, tmp_dir):
    core.finalize(p, mats, col, seed=seed, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return bbm._export_and_report(item_id, None, core.OBJECTS, tmp_dir)


def studs(p, z, r, n, pal, size=0.008, start=PI / 2, skip_front=0.0):
    for k in range(n):
        a = start + 2 * PI * k / n
        if skip_front and abs(math.atan2(math.sin(a + PI / 2), math.cos(a + PI / 2))) < skip_front:
            continue
        p.octa((r * math.cos(a), r * math.sin(a), z), size, size, size * 1.05, pal)


# --------------------------------------------------------------------------------------
# 1. Safari Joeball (rigged; shares exact OrbRoot/TopShell rig + Idle/Wobble/Open clips)
# --------------------------------------------------------------------------------------
def build_safari_joeball(tmp_dir: str):
    pal = {
        "upper": "#6b7a2f",
        "upper_hi": "#7f8f3a",
        "camo_olive": "#6b7a2f",
        "camo_olive_hi": "#8a9a45",
        "camo_forest": "#2f5d34",
        "camo_tan": "#c9ae7c",
        "camo_dk": "#1f3d24",
        "lower_pearl": "#efe6c9",
        "dark_metal": "#2a2f25",
        "band_metal": "#1f231b",
        "brass_metal": "#c8902a",
        "brass_hi_metal": "#e6b64a",
        "khaki_metal": "#cdbd8a",
        "khaki_hi": "#e8dcae",
        "lens_crystal": "#7fb6c4",
        "leaf_green": "#4f8a3a",
        "leaf_hi": "#78b04f",
    }
    camo = ["camo_olive", "camo_forest", "camo_tan", "camo_olive_hi", "camo_forest"]

    def dome_frame(az, el):
        a, e = math.radians(az), math.radians(el)
        return Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))

    def dome_plate(p, r, cz, az, el, size, k, raise_=0.011):
        n = dome_frame(az, el)
        u, v = core.ortho_frame(n)
        c = Vector((0, 0, cz)) + n * (r + raise_)
        shape = [(-1.0, 0.25), (-0.35, 1.0), (0.9, 0.7), (1.0, -0.45), (-0.45, -0.95)]
        rot = (k * 0.7) % PI
        cr, sr = math.cos(rot), math.sin(rot)
        pts = []
        for x, y in shape:
            xr, yr = x * cr - y * sr, x * sr + y * cr
            pts.append(c + u * (xr * size) + v * (yr * size))
        p.bevel_plate(pts, -n * (raise_ + 0.014), camo[(k + 1) % 3], pal_back="camo_dk",
                      pal_rim=camo[(k + 2) % 3] if k % 2 else "camo_dk", bevel=0.20)

    def _extra(p: core.Part, r: float, cz: float):
        # --- recolour upper dome faces into 3-tone camo ---
        up_idx = {core.PAL_IDX["upper"], core.PAL_IDX["upper_hi"]}
        for f in p.bm.faces:
            if f[p.pal] in up_idx:
                c = f.calc_center_median()
                if c.z > cz + 0.035:
                    ang = math.atan2(c.y, c.x)
                    h = (int((ang + PI) * 14 / (2 * PI)) * 7 + int((c.z - cz) * 90) * 3) % 5
                    f[p.pal] = core.PAL_IDX[camo[h]]

        # --- raised angular camo plates ---
        p.tag = "top"
        spec = [(-150, 24, 0.046), (-32, 26, 0.050), (4, 34, 0.044), (62, 30, 0.050), (122, 28, 0.046),
                (-118, 58, 0.036), (-14, 62, 0.036), (176, 52, 0.040), (84, 66, 0.032)]
        for k, (az, el, sz) in enumerate(spec):
            dome_plate(p, r, cz, az, el, sz, k)

        # --- brass riveted equator ring on bot shell ---
        p.tag = "bot"
        items_common.add_torus_ring(p, (0.0, 0.0, cz + 0.002), r * 1.0, 0.0105, "brass_metal", major_segs=14, minor_segs=5)
        for k in range(14):
            a = -PI / 2 + 2 * PI * k / 14 + PI / 14
            if abs(math.sin(a)) < 0.2 and False:
                continue
            if abs(a + PI / 2) < 0.30 or abs(a - PI / 2) < 0.30 or abs(a - 3 * PI / 2) < 0.30:
                continue
            p.octa((r * 1.012 * math.cos(a), r * 1.012 * math.sin(a), cz + 0.002), 0.0075, 0.0075, 0.0085, "brass_hi_metal")

        # --- crown binocular/leaf crest on top shell ---
        p.tag = "top"
        n = dome_frame(-90, 50)
        P = Vector((0, 0, cz)) + n * (r - 0.004)
        for sx in (-1.0, 1.0):
            c0 = P + Vector((sx * 0.027, 0, 0))
            ocyl(p, c0 + n * 0.020, n, 0.050, 0.021, 0.019, "dark_metal", segs=8, bevel=0.004)
            ocyl(p, c0 + n * 0.006, n, 0.014, 0.027, 0.027, "khaki_metal", segs=8, bevel=0.003)
            ocyl(p, c0 + n * 0.046, n, 0.010, 0.024, 0.024, "brass_metal", segs=8, bevel=0.002)
            ocyl(p, c0 + n * 0.052, n, 0.006, 0.0155, 0.0155, "lens_crystal", segs=8, bevel=0.001)
        bridge = P + n * 0.026
        p.box(bridge, 0.040, 0.016, 0.014, "brass_hi_metal", rot_euler=(Euler((0, 0, 0)).x, 0, 0))
        # leaf spray (three leaves fanned back from crown)
        n2 = dome_frame(-90, 74)
        u2, v2 = core.ortho_frame(n2)
        base = Vector((0, 0, cz)) + n2 * (r + 0.004)
        back = (Vector((0, 1, 0)) - n2 * n2.y).normalized()
        for k, a in enumerate((-0.75, 0.0, 0.75)):
            ax = (Matrix.Rotation(a, 3, n2) @ back).normalized()
            pr = n2.cross(ax).normalized()
            Lf, Wf = 0.092 - 0.012 * abs(k - 1), 0.050
            lp = [(0.0, 0.0), (0.25 * Lf, 0.5 * Wf), (0.65 * Lf, 0.5 * Wf), (Lf, 0.0), (0.65 * Lf, -0.5 * Wf), (0.25 * Lf, -0.5 * Wf)]
            pts = [base + ax * x + pr * y for x, y in lp]
            p.bevel_plate(pts, -n2 * 0.016, "leaf_hi" if k == 1 else "leaf_green", pal_back="leaf_green", pal_rim="leaf_green", bevel=0.25)
            p.limb([(base + ax * 0.01 + n2 * 0.004, 0.004, 0.004), (base + ax * Lf * 0.92 + n2 * 0.004, 0.003, 0.003)],
                   "camo_dk", segs=4, cap_start="camo_dk", cap_end="camo_dk")
        p.octa(base + n2 * 0.004, 0.014, 0.014, 0.012, "brass_metal")

    return bbm._build_joeball_common(
        "safari_joeball", pal, seed=111, tmp_dir=tmp_dir,
        rim_pal="brass_metal", groove_pal="band_metal",
        btn_outer_pal="dark_metal", btn_bezel_pal="khaki_metal", btn_center_pal="khaki_hi",
        extra_fn=_extra,
    )


# --------------------------------------------------------------------------------------
# 2. Ice Heal
# --------------------------------------------------------------------------------------
def build_ice_heal(tmp_dir: str):
    pal = {
        "crystal_frost": "#bfe6ff", "crystal_deep": "#7ec3ee", "crystal_hi": "#e8f7ff", "crystal_dk": "#4a95c9",
        "ice_white": "#f4fbff", "amber_nozzle": "#e8920b", "amber_hi": "#fbbf24", "steel_metal": "#9db2c6",
        "navy_metal": "#2c4a6b", "trigger_ice": "#a7dcf7",
    }
    col, mats, p = begin("ice_heal", pal, "IceHeal")
    S = 6
    bcyl(p, 0.0, 0.022, 0.108, "navy_metal", segs=S, bevel=0.007)
    rows = [(0.022, 0.092), (0.048, 0.106), (0.20, 0.106), (0.245, 0.082), (0.285, 0.048)]
    lt = lathe(p, rows, lambda k, i: ("crystal_deep" if k == 0 else "crystal_hi" if k >= 3 else ("crystal_frost" if i % 2 == 0 else "crystal_deep")),
               segs=S, cap_start="crystal_dk", cap_end="crystal_hi")
    band(p, lt, 0.07, 0.16, "ice_white", grow=0.004)
    # frosted shoulder crystal spikes
    for k in range(6):
        a = -PI / 2 + PI / 6 + 2 * PI * k / 6 + PI / 6
        x, y = 0.082 * math.cos(a), 0.082 * math.sin(a)
        p.cone((x, y, 0.232), (x * 1.55, y * 1.55, 0.292), 0.016, "crystal_hi", segs=5, up_hint=Vector((0, 0, 1)))
    # frost foot shards
    for k in range(6):
        a = 2 * PI * k / 6
        crystal(p, (0.100 * math.cos(a), 0.100 * math.sin(a), 0.010), (math.cos(a) * 0.5, math.sin(a) * 0.5, 1.0), 0.05, 0.010, "crystal_hi", "crystal_deep", segs=5)
    # front snowflake badge
    y, d = emblem_y(lt, 0.115, 0.016)
    poly_plate(p, ngon2(0, 0.115, 0.045, 0.045, 6, rot=PI / 6), y, d, "navy_metal", rim="steel_metal", bevel=0.25)
    snowflake(p, (0.0, 0.115), 0.036, y - 0.004, 0.010, "ice_white", "crystal_hi")
    # icy collar + atomizer
    bcyl(p, 0.280, 0.312, 0.060, "crystal_hi", segs=S, bevel=0.007)
    items_common.add_torus_ring(p, (0, 0, 0.316), 0.056, 0.011, "ice_white", major_segs=12, minor_segs=5)
    items_common.add_gear_or_knurl(p, (0, 0, 0.340), 0.046, 0.056, 0.030, 12, "steel_metal")
    bcyl(p, 0.352, 0.372, 0.036, "steel_metal", segs=8, bevel=0.004)
    p.box((0.0, -0.014, 0.396), 0.078, 0.118, 0.050, "crystal_deep")
    p.box((0.0, 0.030, 0.396), 0.066, 0.050, 0.040, "crystal_dk")
    p.box((0.0, -0.014, 0.425), 0.060, 0.090, 0.010, "ice_white")
    ocyl(p, (0.0, -0.088, 0.398), (0.0, -1.0, 0.06), 0.040, 0.026, 0.020, "amber_nozzle", segs=8)
    p.cone((0.0, -0.106, 0.399), (0.0, -0.132, 0.402), 0.017, "amber_hi", segs=8, r_tip=0.009)
    p.limb([(Vector((0.0, -0.060, 0.372)), 0.014, 0.010), (Vector((0.0, -0.096, 0.344)), 0.013, 0.009), (Vector((0.0, -0.088, 0.306)), 0.011, 0.008)],
           "trigger_ice", segs=4, cap_start="trigger_ice", cap_end="trigger_ice", up_hint=Vector((1, 0, 0)))
    return finish("ice_heal", p, mats, col, 301, tmp_dir)


# --------------------------------------------------------------------------------------
# 3. Max Ether
# --------------------------------------------------------------------------------------
def build_max_ether(tmp_dir: str):
    pal = {
        "indigo": "#3730a3", "indigo_hi": "#4f46e5", "indigo_dk": "#1e1b4b", "crystal_indigo": "#5b5bd6",
        "silver_metal": "#d5dbe6", "gold_metal": "#e0a82a", "gold_hi_metal": "#fbd25e",
        "jewel_cyan": "#5ee7f2", "jewel_violet": "#a78bfa",
    }
    col, mats, p = begin("max_ether", pal, "MaxEther")
    bcyl(p, 0.0, 0.030, 0.104, "indigo_dk", segs=8, bevel=0.008)
    bcyl(p, 0.030, 0.048, 0.094, "silver_metal", segs=8, bevel=0.005)
    rows = [(0.048, 0.080), (0.095, 0.104), (0.175, 0.112), (0.245, 0.088), (0.305, 0.052), (0.350, 0.036), (0.402, 0.034)]
    lt = lathe(p, rows, lambda k, i: ("indigo_hi" if k >= 3 else "crystal_indigo" if (k == 1 and i % 2) else "indigo"),
               segs=8, cap_start="indigo_dk", cap_end="indigo_hi")
    # vertical silver arris strips down corner edges
    for k in range(8):
        a = lt.start + 2 * PI * k / 8
        pts = [(Vector((math.cos(a) * lt.rx(z) * 1.005, math.sin(a) * lt.ry(z) * 1.005, z)), 0.004, 0.004) for z in (0.07, 0.13, 0.20, 0.25)]
        p.limb(pts, "silver_metal", segs=4, cap_start="silver_metal", cap_end="silver_metal", up_hint=Vector((0, 0, 1)))
    # twin gold collar rings
    bcyl(p, 0.296, 0.318, 0.060, "gold_metal", segs=8, bevel=0.005)
    bcyl(p, 0.334, 0.352, 0.048, "gold_hi_metal", segs=8, bevel=0.004)
    items_common.add_torus_ring(p, (0, 0, 0.325), 0.050, 0.009, "gold_hi_metal", major_segs=8, minor_segs=5)
    # gem crest
    y, d = emblem_y(lt, 0.17, 0.016)
    poly_plate(p, ngon2(0, 0.17, 0.052, 0.062, 8), y, d, "silver_metal", rim="gold_metal", bevel=0.22)
    poly_plate(p, [(0, 0.17 + 0.044), (0.030, 0.17), (0, 0.17 - 0.044), (-0.030, 0.17)], y - 0.006, d, "jewel_cyan", rim="gold_hi_metal", bevel=0.24)
    for dz in (0.060, -0.060):
        p.octa((0.0, y - 0.004, 0.17 + dz), 0.009, 0.009, 0.011, "jewel_violet")
    for dx in (-0.042, 0.042):
        p.octa((dx, y - 0.002, 0.17), 0.008, 0.008, 0.010, "gold_hi_metal")
    # winged silver stopper
    bcyl(p, 0.398, 0.420, 0.046, "silver_metal", segs=8, bevel=0.005)
    lathe(p, [(0.420, 0.026), (0.440, 0.040), (0.466, 0.034), (0.490, 0.014)], lambda k, i: "silver_metal" if i % 2 else "gold_hi_metal",
          segs=8, cap_start="silver_metal", cap_end="silver_metal")
    for sx in (-1.0, 1.0):
        for k in range(3):
            zr = 0.436 + 0.012 * k
            pts = [(sx * 0.030, zr), (sx * (0.066 + 0.020 * k), zr + 0.018), (sx * (0.112 + 0.022 * k), zr + 0.026 + 0.014 * k), (sx * (0.066 + 0.020 * k), zr - 0.004)]
            poly_plate(p, pts, -0.005, 0.010, "silver_metal" if k % 2 == 0 else "gold_hi_metal", rim="silver_metal", bevel=0.18)
    p.octa((0, 0, 0.506), 0.016, 0.016, 0.024, "jewel_cyan")
    return finish("max_ether", p, mats, col, 302, tmp_dir)


# --------------------------------------------------------------------------------------
# 4. Elixir
# --------------------------------------------------------------------------------------
def build_elixir(tmp_dir: str):
    pal = {
        "crystal_rose": "#e11d6a", "crystal_rose_hi": "#fb6fa0", "crystal_rose_dk": "#9d1458",
        "gold_metal": "#d9a21f", "gold_hi_metal": "#f6cf55", "brass_metal": "#a8741a",
        "cork_wood": "#c8935a", "cork_dk": "#a2703c", "wax_crimson": "#a4162b", "wax_hi": "#c8283e",
        "ribbon_cloth": "#f9c6dd",
    }
    col, mats, p = begin("elixir", pal, "Elixir")
    S = 10
    bcyl(p, 0.0, 0.026, 0.086, "brass_metal", segs=S, bevel=0.007)
    bcyl(p, 0.024, 0.040, 0.078, "gold_hi_metal", segs=S, bevel=0.004)
    rows = [(0.040, 0.066), (0.075, 0.108), (0.140, 0.126), (0.200, 0.104), (0.245, 0.062), (0.285, 0.038), (0.345, 0.032)]
    lt = lathe(p, rows, lambda k, i: ("crystal_rose_hi" if k >= 3 else "crystal_rose_dk" if k == 0 else ("crystal_rose" if i % 2 == 0 else "crystal_rose_hi")),
               segs=S, cap_start="crystal_rose_dk", cap_end="crystal_rose_hi")
    # twin brushed-gold shoulder bands
    for z0, z1 in ((0.202, 0.222), (0.236, 0.254)):
        band(p, lt, z0, z1, "gold_metal", grow=0.006, bevel=0.005)
    bcyl(p, 0.340, 0.362, 0.046, "gold_hi_metal", segs=S, bevel=0.005)
    # cork stopper
    bcyl(p, 0.360, 0.410, 0.034, "cork_wood", segs=S, bevel=0.005, r_top=0.040, pal_b="cork_dk")
    bcyl(p, 0.408, 0.418, 0.036, "cork_dk", segs=S, bevel=0.003)
    # neck ribbon bow
    items_common.add_torus_ring(p, (0, 0, 0.300), 0.040, 0.007, "ribbon_cloth", major_segs=10, minor_segs=5)
    for sx in (-1.0, 1.0):
        p.limb([(Vector((sx * 0.02, -0.040, 0.300)), 0.010, 0.004), (Vector((sx * 0.052, -0.050, 0.284)), 0.012, 0.004), (Vector((sx * 0.062, -0.052, 0.250)), 0.009, 0.004)],
               "ribbon_cloth", segs=4, cap_start="ribbon_cloth", cap_end="ribbon_cloth", up_hint=Vector((0, -1, 0)))
        p.octa((sx * 0.018, -0.042, 0.302), 0.014, 0.008, 0.012, "ribbon_cloth")
    # wax seal medallion
    y, d = emblem_y(lt, 0.130, 0.020)
    poly_plate(p, ngon2(0, 0.130, 0.050, 0.050, 10, rot=PI / 10), y, d, "wax_crimson", rim="gold_metal", bevel=0.24)
    poly_plate(p, ngon2(0, 0.130, 0.032, 0.032, 10, rot=PI / 10), y - 0.006, d, "wax_hi", rim="wax_crimson", bevel=0.28)
    items_common.add_star_crystal(p, (0.0, y - 0.012, 0.130), 0.026, 0.011, 0.012, 5, "gold_hi_metal", pal_core="gold_metal", rot_euler=(PI / 2, 0, 0))
    for sx, dz in ((-0.030, -0.052), (0.020, -0.056)):
        p.sphere((sx, y + 0.004, 0.130 + dz), 0.010, 0.008, 0.012, "wax_crimson", segs=6, rings=3)
    return finish("elixir", p, mats, col, 303, tmp_dir)


# --------------------------------------------------------------------------------------
# 5. Max Elixir
# --------------------------------------------------------------------------------------
def build_max_elixir(tmp_dir: str):
    pal = {
        "crimson": "#b91c3c", "crimson_hi": "#e0415f", "crystal_crimson": "#d12a4c", "crimson_dk": "#6e0f26",
        "gold_metal": "#e0a82a", "gold_hi_metal": "#fbd25e", "brass_metal": "#a8741a",
        "jewel_crimson": "#ff4d6d", "jewel_gold": "#ffd66b",
    }
    col, mats, p = begin("max_elixir", pal, "MaxElixir")
    bcyl(p, 0.0, 0.026, 0.108, "brass_metal", segs=8, bevel=0.008)
    bcyl(p, 0.026, 0.050, 0.092, "gold_metal", segs=8, bevel=0.006)
    bcyl(p, 0.050, 0.064, 0.074, "crimson_dk", segs=8, bevel=0.004)
    rows = [(0.064, 0.070), (0.098, 0.102), (0.170, 0.112), (0.222, 0.080), (0.262, 0.038), (0.302, 0.080), (0.354, 0.112), (0.424, 0.102), (0.458, 0.064), (0.482, 0.042)]
    lt = lathe(p, rows, lambda k, i: ("crimson_hi" if k in (3, 4, 5) else "crystal_crimson" if k in (1, 7) else "crimson") if i % 2 == 0 else ("crimson" if k in (3, 4, 5) else "crimson_hi"),
               segs=8, cap_start="crimson_dk", cap_end="crimson_hi")
    # gold bands at bulb transitions
    for z0, z1 in ((0.250, 0.275), ):
        band(p, lt, z0, z1, "gold_metal", grow=0.007, bevel=0.005)
    band(p, lt, 0.090, 0.104, "gold_hi_metal", grow=0.005, bevel=0.003)
    band(p, lt, 0.430, 0.444, "gold_hi_metal", grow=0.005, bevel=0.003)
    # double side ribs
    zs = [0.085, 0.130, 0.185, 0.235, 0.268, 0.300, 0.340, 0.395, 0.440, 0.470]
    for sx in (-1.0, 1.0):
        for yo in (-0.026, 0.026):
            pts = [(Vector((sx * (lt.fx(z) + 0.002), yo, z)), 0.0085, 0.0085) for z in zs]
            p.limb(pts, "gold_metal", segs=5, cap_start="gold_hi_metal", cap_end="gold_hi_metal", up_hint=Vector((0, -1, 0)), smooth_path=True)
    # front plaque
    y, d = emblem_y(lt, 0.162, 0.018)
    poly_plate(p, ngon2(0, 0.162, 0.040, 0.054, 8), y, d, "gold_metal", rim="gold_hi_metal", bevel=0.24)
    poly_plate(p, [(0, 0.162 + 0.036), (0.024, 0.162), (0, 0.162 - 0.036), (-0.024, 0.162)], y - 0.006, d, "jewel_crimson", rim="gold_hi_metal", bevel=0.24)
    poly_plate(p, ngon2(0, 0.372, 0.040, 0.054, 8), emblem_y(lt, 0.372, 0.016)[0], 0.028, "gold_metal", rim="gold_hi_metal", bevel=0.24)
    # neck collar + crowned ruby-gold stopper
    bcyl(p, 0.476, 0.504, 0.054, "gold_metal", segs=8, bevel=0.006)
    bcyl(p, 0.502, 0.520, 0.046, "gold_hi_metal", segs=8, bevel=0.004)
    bcyl(p, 0.518, 0.540, 0.050, "crimson_dk", segs=8, bevel=0.005, r_top=0.040)
    for k in range(8):
        a = 2 * PI * k / 8 + PI / 8
        x, y2 = 0.040 * math.cos(a), 0.040 * math.sin(a)
        p.cone((x, y2, 0.536), (x * 1.18, y2 * 1.18, 0.563), 0.0115, "gold_hi_metal", segs=5)
    p.octa((0, 0, 0.552), 0.026, 0.026, 0.026, "jewel_crimson")
    return finish("max_elixir", p, mats, col, 304, tmp_dir)


# --------------------------------------------------------------------------------------
# 6. Max Revive
# --------------------------------------------------------------------------------------
def build_max_revive(tmp_dir: str):
    pal = {
        "obsidian_dk": "#16131f", "obsidian_hi": "#2a2438", "gold_metal": "#e0a82a", "gold_hi_metal": "#fbd25e",
        "crystal_gold": "#f7b928", "crystal_gold_hi": "#ffe27a", "crystal_amber": "#e08a10", "jewel_white": "#fff6d0",
    }
    col, mats, p = begin("max_revive", pal, "MaxRevive")
    bcyl(p, 0.0, 0.040, 0.158, "obsidian_dk", segs=8, bevel=0.010)
    bcyl(p, 0.040, 0.062, 0.138, "gold_metal", segs=8, bevel=0.006)
    lt = lathe(p, [(0.062, 0.114), (0.092, 0.104), (0.122, 0.112)], lambda k, i: "obsidian_hi" if i % 2 else "obsidian_dk", segs=8,
               cap_start="obsidian_dk", cap_end="obsidian_dk")
    bcyl(p, 0.120, 0.138, 0.126, "gold_hi_metal", segs=8, bevel=0.005)
    bcyl(p, 0.136, 0.146, 0.098, "obsidian_hi", segs=8, bevel=0.004)
    # corner gold studs + front plaque
    for k in range(8):
        a = lt.start + 2 * PI * k / 8
        p.octa((0.152 * math.cos(a), 0.152 * math.sin(a), 0.050), 0.012, 0.012, 0.016, "gold_hi_metal")
    y, d = emblem_y(lt, 0.092, 0.014)
    poly_plate(p, ngon2(0, 0.092, 0.036, 0.020, 8), y, d, "gold_metal", rim="gold_hi_metal", bevel=0.22)
    poly_plate(p, [(0, 0.092 + 0.016), (0.020, 0.092), (0, 0.092 - 0.016), (-0.020, 0.092)], y - 0.005, d, "jewel_white", rim="gold_hi_metal", bevel=0.24)
    # crystal cluster
    c = Vector((0.0, 0.0, 0.250))
    p.octa(c, 0.050, 0.050, 0.050, "crystal_amber")
    base_z = 0.146
    crystal(p, (0, 0, base_z), (0.02, 0.0, 1.0), 0.320, 0.044, "crystal_gold", "crystal_gold_hi", segs=6)
    for k in range(6):  # 6 low shards
        a = math.radians(30 + 60 * k)
        dirv = Vector((math.cos(a) * math.cos(0.58), math.sin(a) * math.cos(0.58), math.sin(0.58)))
        crystal(p, c + dirv * 0.020, dirv, 0.150, 0.026, "crystal_gold", "crystal_gold_hi", segs=6, twist=0.2 * k)
    for k in range(6):  # 6 high shards
        a = math.radians(60 * k)
        dirv = Vector((math.cos(a) * math.cos(1.08), math.sin(a) * math.cos(1.08), math.sin(1.08)))
        crystal(p, c + dirv * 0.020, dirv, 0.185, 0.028, "crystal_gold_hi", "crystal_gold", segs=6, twist=0.3 * k)
    for k in range(6):  # tiny near-horizontal chips (12-point starburst fill)
        a = math.radians(30 + 60 * k + 12)
        dirv = Vector((math.cos(a) * math.cos(0.20), math.sin(a) * math.cos(0.20), math.sin(0.20)))
        crystal(p, c + dirv * 0.030 + Vector((0, 0, -0.012)), dirv, 0.100, 0.015, "crystal_amber", "crystal_gold", segs=5)
    return finish("max_revive", p, mats, col, 305, tmp_dir)


# --------------------------------------------------------------------------------------
# 7. Soda Pop
# --------------------------------------------------------------------------------------
def build_soda_pop(tmp_dir: str):
    pal = {
        "crystal_cherry": "#d61f3c", "crystal_cherry_hi": "#f0536b", "crystal_cherry_dk": "#8f1230",
        "celadon_green": "#9fd4a8", "celadon_dk": "#5fa57a", "label_cream": "#fbf1d6",
        "silver_metal": "#d4dbe4", "silver_dk_metal": "#8d99a8", "bubble_white": "#fffdf2",
    }
    col, mats, p = begin("soda_pop", pal, "SodaPop")
    bcyl(p, 0.0, 0.022, 0.080, "celadon_dk", segs=8, bevel=0.006)
    rows = [(0.022, 0.066), (0.050, 0.080), (0.175, 0.082), (0.222, 0.070), (0.268, 0.040), (0.312, 0.028), (0.350, 0.028)]
    lt = lathe(p, rows, lambda k, i: ("crystal_cherry_dk" if k == 0 else "crystal_cherry_hi" if k >= 3 else ("crystal_cherry" if i % 2 == 0 else "crystal_cherry_hi")),
               segs=8, cap_start="crystal_cherry_dk", cap_end="crystal_cherry_hi")
    for k in range(8):
        a = lt.start + 2 * PI * k / 8
        p.octa((0.086 * math.cos(a), 0.086 * math.sin(a), 0.040), 0.010, 0.010, 0.012, "celadon_green")
    band(p, lt, 0.088, 0.168, "label_cream", grow=0.005, bevel=0.005)
    band(p, lt, 0.178, 0.194, "celadon_green", grow=0.007, bevel=0.004)
    band(p, lt, 0.256, 0.266, "celadon_dk", grow=0.004, bevel=0.003)
    # diagonal celadon stripe + bubble emblem
    y, d = emblem_y(lt, 0.128, 0.014)
    zc = 0.128
    poly_plate(p, [(-0.030, zc - 0.034), (-0.010, zc - 0.034), (0.030, zc + 0.034), (0.010, zc + 0.034)], y, d, "celadon_green", rim="celadon_dk", bevel=0.0)
    poly_plate(p, [(-0.004, zc - 0.034), (0.008, zc - 0.034), (0.030, zc + 0.010), (0.022, zc + 0.034), (0.010, zc + 0.034), (-0.010, zc - 0.012)], y - 0.003, d, "crystal_cherry", rim="crystal_cherry_dk", bevel=0.0)
    for (bx, bz, br, pl) in ((-0.016, zc - 0.012, 0.012, "bubble_white"), (0.006, zc + 0.012, 0.009, "celadon_green"), (-0.014, zc + 0.026, 0.0065, "bubble_white"), (0.016, zc - 0.026, 0.0055, "bubble_white")):
        p.sphere((bx, y - 0.007, bz), br, br * 0.8, br, pl, segs=7, rings=4)
    # lip, crimped crown cap
    bcyl(p, 0.340, 0.356, 0.036, "crystal_cherry_dk", segs=8, bevel=0.003)
    items_common.add_gear_or_knurl(p, (0, 0, 0.366), 0.035, 0.045, 0.024, 14, "silver_metal")
    bcyl(p, 0.376, 0.386, 0.038, "silver_dk_metal", segs=14, bevel=0.003)
    return finish("soda_pop", p, mats, col, 306, tmp_dir)


# --------------------------------------------------------------------------------------
# 8. Lemonade
# --------------------------------------------------------------------------------------
def build_lemonade(tmp_dir: str):
    pal = {
        "citrus_yellow": "#f6d21a", "citrus_hi": "#fde85e", "citrus_dk": "#d4a90c", "pith_white": "#fffbe0",
        "cap_white": "#f6f7f9", "cap_dk": "#c7ccd4", "leaf_green": "#4a9a36", "leaf_hi": "#7ac04c", "leaf_dk": "#2f6e27",
    }
    col, mats, p = begin("lemonade", pal, "Lemonade")
    N = 16

    def rib_ring(z, r, amp=0.075):
        return [Vector((r * (1.0 if i % 2 == 0 else 1.0 - amp) * math.cos(-PI / 2 + 2 * PI * i / N),
                        r * (1.0 if i % 2 == 0 else 1.0 - amp) * math.sin(-PI / 2 + 2 * PI * i / N), z)) for i in range(N)]

    prof = [(0.012, 0.062), (0.034, 0.078), (0.125, 0.082), (0.195, 0.078), (0.250, 0.054), (0.298, 0.036), (0.352, 0.034), (0.372, 0.040)]
    rings = [rib_ring(z, r) for z, r in prof]
    p.loft(rings, lambda k, i: ("citrus_dk" if k == 0 else "citrus_hi" if i % 2 == 0 else "citrus_yellow"), closed=True, cap_start="citrus_dk", cap_end="citrus_dk")
    bcyl(p, 0.0, 0.016, 0.070, "leaf_dk", segs=N, bevel=0.004)
    bcyl(p, 0.248, 0.264, 0.060, "leaf_green", segs=N, bevel=0.004, flat=False)
    bcyl(p, 0.352, 0.370, 0.044, "cap_dk", segs=N, bevel=0.003, flat=False)
    items_common.add_gear_or_knurl(p, (0, 0, 0.394), 0.043, 0.050, 0.040, 18, "cap_white")
    bcyl(p, 0.411, 0.424, 0.046, "cap_white", segs=N, bevel=0.004, flat=False)
    p.octa((0, 0, 0.432), 0.018, 0.018, 0.010, "cap_dk")
    # lemon-slice medallion
    yf = -0.082
    zc = 0.130
    poly_plate(p, ngon2(0, zc, 0.052, 0.052, 12, rot=PI / 12), yf - 0.014, 0.026, "leaf_green", rim="leaf_dk", bevel=0.22)
    poly_plate(p, ngon2(0, zc, 0.043, 0.043, 12, rot=PI / 12), yf - 0.021, 0.018, "pith_white", rim="pith_white", bevel=0.18)
    for k in range(8):
        a0, a1 = 2 * PI * k / 8 + 0.06, 2 * PI * (k + 1) / 8 - 0.06
        pts = [(0.0, zc), (0.034 * math.cos(a0), zc + 0.034 * math.sin(a0)), (0.036 * math.cos((a0 + a1) / 2), zc + 0.036 * math.sin((a0 + a1) / 2)), (0.034 * math.cos(a1), zc + 0.034 * math.sin(a1))]
        poly_plate(p, pts, yf - 0.027, 0.014, "citrus_hi" if k % 2 == 0 else "citrus_yellow", rim="citrus_dk", bevel=0.0)
    p.octa((0.0, yf - 0.029, zc), 0.007, 0.006, 0.007, "pith_white")
    # leaf accent (two leaves, upper-right of the slice)
    poly_plate(p, leaf_pts(0.030, zc + 0.036, 0.060, 0.030, 0.95), yf - 0.030, 0.014, "leaf_hi", rim="leaf_dk", bevel=0.22)
    poly_plate(p, leaf_pts(0.034, zc + 0.040, 0.040, 0.022, 0.25), yf - 0.026, 0.012, "leaf_green", rim="leaf_dk", bevel=0.22)
    # neck rings
    bcyl(p, 0.300, 0.312, 0.040, "leaf_green", segs=N, bevel=0.003, flat=False)
    return finish("lemonade", p, mats, col, 307, tmp_dir)


# --------------------------------------------------------------------------------------
# Supplement jars (9-14)
# --------------------------------------------------------------------------------------
def build_hp_up(tmp_dir: str):
    pal = {
        "emerald_teal": "#0f9c86", "emerald_hi": "#2fd1b1", "teal_dk": "#0a6558", "cap_white": "#f1f7f6",
        "crimson_heart": "#d6213f", "heart_hi": "#f0556d", "silver_metal": "#d4dbe4", "label_white": "#f6fbfa",
    }
    col, mats, p = begin("hp_up", pal, "HpUp")
    bcyl(p, 0.0, 0.024, 0.116, "teal_dk", segs=8, bevel=0.008)
    rows = [(0.024, 0.098), (0.046, 0.114), (0.186, 0.114), (0.212, 0.092), (0.232, 0.092), (0.258, 0.066), (0.272, 0.064)]
    lt = lathe(p, rows, lambda k, i: ("emerald_hi" if k >= 3 else "emerald_teal") if i % 2 == 0 else ("emerald_teal" if k >= 3 else "emerald_hi"),
               segs=8, cap_start="teal_dk", cap_end="emerald_hi")
    band(p, lt, 0.090, 0.174, "teal_dk", grow=0.005, bevel=0.005)
    for k in range(4):  # shoulder chamfer armour wedges at corners
        a = lt.start + PI / 4 + PI / 2 * k
        x, y = 0.104 * math.cos(a), 0.104 * math.sin(a)
        p.cone((x, y, 0.198), (x * 0.86, y * 0.86, 0.244), 0.018, "silver_metal", segs=4)
    bcyl(p, 0.268, 0.288, 0.070, "silver_metal", segs=8, bevel=0.004)
    items_common.add_gear_or_knurl(p, (0, 0, 0.330), 0.062, 0.071, 0.064, 18, "cap_white")
    bcyl(p, 0.360, 0.374, 0.068, "teal_dk", segs=8, bevel=0.004)
    bcyl(p, 0.372, 0.380, 0.040, "cap_white", segs=8, bevel=0.002)
    # heart-cross crest
    zc = 0.132
    y, d = emblem_y(lt, zc, 0.016)
    poly_plate(p, ngon2(0, zc, 0.058, 0.068, 8), y, d, "label_white", rim="silver_metal", bevel=0.20)
    poly_plate(p, heart_pts(0, zc + 0.002, 0.050), y - 0.007, d, "crimson_heart", rim="heart_hi", bevel=0.18)
    p.box((0.0, y - 0.016, zc + 0.002), 0.046, 0.008, 0.013, "label_white")
    p.box((0.0, y - 0.016, zc + 0.002), 0.013, 0.008, 0.046, "label_white")
    return finish("hp_up", p, mats, col, 308, tmp_dir)


def build_protein(tmp_dir: str):
    pal = {
        "crimson": "#c4162f", "crimson_hi": "#e5384f", "crimson_dk": "#7d0b1d", "silver_metal": "#d4dbe4",
        "gunmetal": "#2a2e38", "steel_metal": "#8f9bab", "label_dk": "#1b1d24", "crystal_hilite": "#f3b0b8",
    }
    col, mats, p = begin("protein", pal, "Protein")
    bcyl(p, 0.0, 0.022, 0.118, "crimson_dk", segs=8, bevel=0.008)
    rows = [(0.022, 0.100), (0.044, 0.116), (0.196, 0.112), (0.228, 0.094), (0.246, 0.076), (0.256, 0.074)]
    lt = lathe(p, rows, lambda k, i: ("crimson_hi" if k >= 3 else "crimson") if i % 2 == 0 else ("crimson" if k >= 3 else "crimson_hi"),
               segs=8, cap_start="crimson_dk", cap_end="crimson_hi")
    band(p, lt, 0.082, 0.180, "label_dk", grow=0.005, bevel=0.005)
    # side grip flutes
    for sx in (-1.0, 1.0):
        for yo in (-0.030, 0.0, 0.030):
            p.box((sx * (lt.fx(0.12) + 0.004), yo, 0.122), 0.010, 0.012, 0.130, "crimson_hi")
            p.octa((sx * (lt.fx(0.05) + 0.004), yo, 0.062), 0.007, 0.007, 0.010, "crimson_dk")
    # metal cap with grip flutes
    bcyl(p, 0.248, 0.270, 0.086, "gunmetal", segs=8, bevel=0.005)
    items_common.add_gear_or_knurl(p, (0, 0, 0.314), 0.076, 0.085, 0.060, 20, "silver_metal")
    bcyl(p, 0.342, 0.360, 0.082, "steel_metal", segs=8, bevel=0.006, r_top=0.074)
    p.octa((0, 0, 0.368), 0.030, 0.030, 0.010, "silver_metal")
    # barbell + flex chevron crest
    zc = 0.136
    y, d = emblem_y(lt, zc, 0.012)
    poly_plate(p, ngon2(0, zc, 0.056, 0.060, 8), y, d, "gunmetal", rim="silver_metal", bevel=0.22)
    by = y - 0.012
    ocyl(p, (0, by, zc + 0.018), (1, 0, 0), 0.100, 0.0055, 0.0055, "steel_metal", segs=6, bevel=0.0)
    for sx in (-1.0, 1.0):
        ocyl(p, (sx * 0.030, by, zc + 0.018), (1, 0, 0), 0.012, 0.022, 0.022, "silver_metal", segs=8, bevel=0.003)
        ocyl(p, (sx * 0.043, by, zc + 0.018), (1, 0, 0), 0.010, 0.016, 0.016, "crimson_hi", segs=8, bevel=0.002)
        ocyl(p, (sx * 0.052, by, zc + 0.018), (1, 0, 0), 0.006, 0.0095, 0.0095, "silver_metal", segs=8, bevel=0.001)
    poly_plate(p, chevron_pts(0, zc - 0.022, 0.034, 0.022, 0.011, up=True), y - 0.004, d, "crimson_hi", rim="crimson", bevel=0.0)
    poly_plate(p, chevron_pts(0, zc - 0.040, 0.034, 0.022, 0.011, up=True), y - 0.004, d, "silver_metal", rim="steel_metal", bevel=0.0)
    return finish("protein", p, mats, col, 309, tmp_dir)


def build_iron(tmp_dir: str):
    pal = {
        "slate_metal": "#4a5568", "slate_hi_metal": "#66748a", "slate_dk": "#2a303c", "steel_metal": "#aeb9c7",
        "iron_metal": "#3a4150", "silver_metal": "#dde3ea", "rivet_brass_metal": "#c8902a", "crest_blue": "#3b5b8c",
    }
    col, mats, p = begin("iron", pal, "Iron")
    bcyl(p, 0.0, 0.026, 0.120, "iron_metal", segs=8, bevel=0.009)
    rows = [(0.026, 0.100), (0.050, 0.118), (0.178, 0.118), (0.212, 0.098), (0.234, 0.092)]
    lt = lathe(p, rows, lambda k, i: ("slate_hi_metal" if k >= 3 else "slate_metal") if i % 2 == 0 else ("slate_metal" if k >= 3 else "slate_dk"),
               segs=8, cap_start="slate_dk", cap_end="slate_hi_metal")
    # armoured corner ridges
    for k in range(8):
        a = lt.start + 2 * PI * k / 8
        pts = [(Vector((math.cos(a) * lt.rx(z) * 1.01, math.sin(a) * lt.ry(z) * 1.01, z)), 0.0075, 0.0075) for z in (0.060, 0.120, 0.176)]
        p.limb(pts, "steel_metal", segs=4, cap_start="steel_metal", cap_end="steel_metal", up_hint=Vector((0, 0, 1)))
    # grip ribs on the sides
    for sx in (-1.0, 1.0):
        for yo in (-0.022, 0.0, 0.022):
            p.box((sx * (lt.fx(0.12) + 0.003), yo, 0.118), 0.008, 0.010, 0.100, "iron_metal")
    # beveled collar + rivets
    bcyl(p, 0.228, 0.268, 0.102, "steel_metal", segs=8, bevel=0.012)
    bcyl(p, 0.266, 0.290, 0.088, "slate_dk", segs=8, bevel=0.006)
    for k in range(8):
        a = lt.start + PI / 8 + 2 * PI * k / 8
        p.octa((0.104 * math.cos(a), 0.104 * math.sin(a), 0.248), 0.0095, 0.0095, 0.011, "rivet_brass_metal")
    items_common.add_gear_or_knurl(p, (0, 0, 0.326), 0.074, 0.084, 0.056, 12, "iron_metal")
    bcyl(p, 0.352, 0.376, 0.088, "steel_metal", segs=8, bevel=0.008, r_top=0.074)
    bcyl(p, 0.374, 0.384, 0.050, "slate_hi_metal", segs=6, bevel=0.003)
    # knight-shield crest
    zc = 0.114
    y, d = emblem_y(lt, zc, 0.014)
    poly_plate(p, shield_pts(0, zc, 0.050, 0.130), y, d, "steel_metal", rim="silver_metal", bevel=0.14)
    poly_plate(p, shield_pts(0, zc - 0.002, 0.038, 0.100), y - 0.006, d, "slate_dk", rim="steel_metal", bevel=0.14)
    poly_plate(p, [(-0.038, zc + 0.045), (0.0, zc + 0.052), (0.0, zc - 0.002), (-0.038, zc - 0.002)], y - 0.010, d, "crest_blue", rim="steel_metal", bevel=0.0)
    poly_plate(p, [(0.038, zc - 0.002), (0.0, zc - 0.002), (0.0, zc - 0.046), (0.030, zc - 0.024)], y - 0.010, d, "crest_blue", rim="steel_metal", bevel=0.0)
    p.box((0.0, y - 0.016, zc + 0.002), 0.010, 0.008, 0.088, "silver_metal")
    p.box((0.0, y - 0.016, zc + 0.016), 0.062, 0.008, 0.010, "silver_metal")
    return finish("iron", p, mats, col, 310, tmp_dir)


def build_carbos(tmp_dir: str):
    pal = {
        "sky_cyan": "#2bb7e6", "sky_hi": "#6fd6f5", "sky_dk": "#117aa6", "race_white": "#f6fbff",
        "silver_metal": "#dde5ee", "fin_hi_metal": "#f4f8fc", "navy_dk": "#12365a", "cap_white": "#eef6fb",
    }
    col, mats, p = begin("carbos", pal, "Carbos")
    S = 10
    bcyl(p, 0.0, 0.022, 0.100, "navy_dk", segs=S, bevel=0.007, ry_scale=0.84)
    rows = [(0.022, 0.082, 0.070), (0.050, 0.104, 0.088), (0.120, 0.106, 0.090), (0.205, 0.084, 0.072), (0.262, 0.060, 0.052), (0.292, 0.048, 0.044)]
    lt = lathe(p, rows, lambda k, i: ("sky_hi" if k >= 3 else "sky_cyan") if i % 2 == 0 else ("sky_cyan" if k >= 3 else "sky_dk"),
               segs=S, cap_start="sky_dk", cap_end="sky_hi")
    band(p, lt, 0.074, 0.118, "race_white", grow=0.005, bevel=0.005)
    band(p, lt, 0.128, 0.138, "race_white", grow=0.005, bevel=0.003)
    band(p, lt, 0.100, 0.110, "navy_dk", grow=0.007, bevel=0.003)
    # twin swept silver speed-wing fins (planar swept blades, thin in Z)
    for sx in (-1.0, 1.0):
        for (zf, sc, pm) in ((0.138, 1.0, "silver_metal"), (0.104, 0.62, "fin_hi_metal")):
            x0 = sx * (lt.rx(zf) * 0.90)
            pts = [
                Vector((x0, -0.040 * sc, zf)),
                Vector((sx * (0.106 + 0.060 * sc), 0.030 * sc, zf)),
                Vector((sx * (0.106 + 0.098 * sc), 0.112 * sc, zf)),
                Vector((sx * (0.106 + 0.024 * sc), 0.080 * sc, zf)),
                Vector((x0, 0.052 * sc, zf)),
            ]
            p.bevel_plate(pts, Vector((0.0, 0.0, 0.022 * (0.6 + 0.4 * sc))), pm, pal_back="silver_metal", pal_rim="navy_dk", bevel=0.16)
            p.limb([(Vector((x0, 0.0, zf + 0.012)), 0.006, 0.004), (Vector((sx * (0.106 + 0.060 * sc), 0.070 * sc, zf + 0.012)), 0.004, 0.003)],
                   "navy_dk", segs=4, cap_start="navy_dk", cap_end="navy_dk", up_hint=Vector((0, 0, 1)))    # front aero badge
    zc = 0.158
    y, d = emblem_y(lt, zc, 0.012)
    poly_plate(p, [(0, zc + 0.034), (0.030, zc), (0, zc - 0.034), (-0.030, zc)], y, d, "race_white", rim="silver_metal", bevel=0.22)
    poly_plate(p, chevron_pts(0, zc + 0.002, 0.016, 0.018, 0.008, up=True), y - 0.004, d, "sky_dk", rim="sky_dk", bevel=0.0)
    # aero cap
    bcyl(p, 0.286, 0.306, 0.054, "silver_metal", segs=S, bevel=0.004, ry_scale=0.92)
    items_common.add_gear_or_knurl(p, (0, 0, 0.332), 0.046, 0.054, 0.040, 14, "cap_white")
    bcyl(p, 0.350, 0.384, 0.050, "cap_white", segs=S, bevel=0.006, r_top=0.030)
    p.octa((0, 0, 0.394), 0.018, 0.018, 0.014, "sky_dk")
    return finish("carbos", p, mats, col, 311, tmp_dir)


def build_calcium(tmp_dir: str):
    pal = {
        "violet": "#6d28d9", "violet_hi": "#8b5cf6", "magenta": "#c026d3", "magenta_hi": "#e879f9",
        "violet_dk": "#3b0f7d", "gold_metal": "#e0a82a", "gold_hi_metal": "#fbd25e", "crystal_star": "#fff0b0",
    }
    col, mats, p = begin("calcium", pal, "Calcium")
    S = 10
    bcyl(p, 0.0, 0.024, 0.104, "gold_metal", segs=S, bevel=0.007)
    rows = [(0.024, 0.086), (0.046, 0.104), (0.116, 0.112), (0.186, 0.104), (0.226, 0.074), (0.248, 0.064)]
    lt = lathe(p, rows, lambda k, i: ("magenta_hi" if i % 2 else "violet_hi") if k >= 3 else ("magenta" if i % 2 else "violet"),
               segs=S, cap_start="violet_dk", cap_end="violet_hi")
    band(p, lt, 0.060, 0.074, "gold_hi_metal", grow=0.005, bevel=0.003)
    band(p, lt, 0.162, 0.176, "gold_hi_metal", grow=0.005, bevel=0.003)
    # shoulder prisms
    for k in range(S):
        a = lt.start + PI / S + 2 * PI * k / S
        x, y = 0.100 * math.cos(a), 0.100 * math.sin(a)
        p.cone((x, y, 0.196), (x * 0.84, y * 0.84, 0.244), 0.013, "magenta_hi" if k % 2 else "violet_hi", segs=4)
    # gold cap ring + cap
    bcyl(p, 0.244, 0.270, 0.078, "gold_metal", segs=S, bevel=0.006)
    bcyl(p, 0.268, 0.332, 0.068, "violet_dk", segs=S, bevel=0.006, r_top=0.062)
    items_common.add_gear_or_knurl(p, (0, 0, 0.300), 0.066, 0.072, 0.026, 20, "violet")
    bcyl(p, 0.318, 0.340, 0.072, "gold_hi_metal", segs=S, bevel=0.005)
    p.octa((0, 0, 0.352), 0.030, 0.030, 0.014, "gold_metal")
    # 4-point star-prism crest
    zc = 0.118
    y, d = emblem_y(lt, zc, 0.014)
    poly_plate(p, ngon2(0, zc, 0.050, 0.052, 10, rot=PI / 10), y, d, "gold_metal", rim="gold_hi_metal", bevel=0.22)
    poly_plate(p, ngon2(0, zc, 0.038, 0.040, 10, rot=PI / 10), y - 0.005, d, "violet_dk", rim="gold_metal", bevel=0.22)
    items_common.add_star_crystal(p, (0.0, y - 0.014, zc), 0.046, 0.0155, 0.030, 4, "crystal_star", pal_core="magenta_hi", rot_euler=(PI / 2, 0, 0))
    for dx, dz in ((-0.030, 0.0), (0.030, 0.0), (0.0, 0.032), (0.0, -0.032)):
        p.octa((dx, y - 0.008, zc + dz), 0.006, 0.006, 0.007, "gold_hi_metal")
    return finish("calcium", p, mats, col, 312, tmp_dir)


def build_pp_up(tmp_dir: str):
    pal = {
        "lavender": "#a88be0", "lavender_hi": "#c6b2f5", "lavender_dk": "#6f56b0",
        "crystal_gold": "#f2b61e", "crystal_gold_hi": "#ffe27a", "gold_metal": "#e0a82a", "gold_hi_metal": "#fbd25e",
        "crystal_lilac": "#d9ccff",
    }
    col, mats, p = begin("pp_up", pal, "PpUp")
    S = 10
    bcyl(p, 0.0, 0.024, 0.090, "gold_metal", segs=S, bevel=0.007)
    rows = [(0.024, 0.072), (0.046, 0.088), (0.218, 0.088), (0.250, 0.066), (0.272, 0.052)]
    lt = lathe(p, rows, lambda k, i: ("lavender_hi" if k >= 3 else "lavender") if i % 2 == 0 else ("lavender" if k >= 3 else "lavender_hi"),
               segs=S, cap_start="lavender_dk", cap_end="lavender_hi")
    band(p, lt, 0.054, 0.070, "gold_metal", grow=0.005, bevel=0.004)
    band(p, lt, 0.190, 0.206, "gold_metal", grow=0.005, bevel=0.004)
    for k in range(6):
        a = 2 * PI * k / 6
        p.octa((0.098 * math.cos(a), 0.098 * math.sin(a), 0.018), 0.009, 0.009, 0.013, "gold_hi_metal")
    # double upward gold chevrons
    y, d = emblem_y(lt, 0.128, 0.012)
    p.octa((0.0, y - 0.002, 0.128), 0.001, 0.001, 0.001, "gold_metal")
    for dz, pl in ((0.020, "gold_hi_metal"), (-0.014, "gold_metal")):
        poly_plate(p, chevron_pts(0, 0.128 + dz, 0.026, 0.028, 0.013, up=True), y, d, pl, rim="gold_metal", bevel=0.0)
    # fluted crystal cap
    bcyl(p, 0.268, 0.292, 0.060, "gold_metal", segs=S, bevel=0.005)
    N = 12

    def flute_ring(z, r, amp=0.14):
        return [Vector((r * (1.0 if i % 2 == 0 else 1.0 - amp) * math.cos(2 * PI * i / N), r * (1.0 if i % 2 == 0 else 1.0 - amp) * math.sin(2 * PI * i / N), z)) for i in range(N)]

    capp = [(0.292, 0.050), (0.318, 0.066), (0.350, 0.070), (0.384, 0.056), (0.418, 0.034), (0.442, 0.012)]
    vr = p.loft([flute_ring(z, r) for z, r in capp], lambda k, i: ("crystal_gold_hi" if i % 2 == 0 else "crystal_gold") if k % 2 == 0 else ("crystal_gold" if i % 2 == 0 else "crystal_lilac"),
                closed=True, cap_start="crystal_gold")
    p.fan(vr[-1], Vector((0, 0, 0.462)), "crystal_gold_hi")
    return finish("pp_up", p, mats, col, 313, tmp_dir)


# --------------------------------------------------------------------------------------
# Driver
# --------------------------------------------------------------------------------------
BUILDERS = [
    build_safari_joeball, build_ice_heal, build_max_ether, build_elixir, build_max_elixir,
    build_max_revive, build_soda_pop, build_lemonade, build_hp_up, build_protein,
    build_iron, build_carbos, build_calcium, build_pp_up,
]


def main() -> None:
    tmp_dir = os.path.join(core.PREVIEW_DIR, "_tmp_gen1_meds_vitamins")
    items_common.ensure_item_dirs(tmp_dir)
    for fname in os.listdir(items_common.ITEMS_BLEND_DIR):
        if fname.endswith(".blend@"):
            try:
                os.remove(os.path.join(items_common.ITEMS_BLEND_DIR, fname))
            except OSError:
                pass
    only = os.environ.get("ONLY_ITEMS")
    panels = []
    for builder in BUILDERS:
        if only and builder.__name__.replace("build_", "") not in only.split(","):
            continue
        panels.append(builder(tmp_dir))
    if not only:
        items_common.save_contact_sheet(panels, os.path.join(core.PREVIEW_DIR, "items_gen1_meds_vitamins.png"), cols=5)
    else:
        items_common.save_contact_sheet(panels, os.path.join(tmp_dir, "partial_sheet.png"), cols=5)
    print(f"Finished building {len(panels)} items.")


if __name__ == "__main__":
    main()


