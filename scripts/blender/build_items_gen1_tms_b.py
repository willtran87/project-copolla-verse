"""Build the remaining 21 canonical Gen 1 TMs (TM26-TM50) as faceted 3D items + 192x192 icons.

Reuses the exact TM optical-disc-in-colored-sleeve assembly from build_items_stones_tms.py
(build_tm_assembly) so all 55 TMs read as one cohesive set, with a bespoke sculpted move
emblem on each sleeve face.

Outputs:
  - public/models/items/<item_id>.glb
  - models/blend/items/<item_id>.blend
  - public/models/items/icons/<item_id>.png
  - models/previews/items_gen1_tms_b.png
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

from blender import build_items_stones_tms as base  # noqa: E402
from blender import core, items_common  # noqa: E402

TMP_DIR = os.path.join(core.PREVIEW_DIR, "_tmp_gen1_tms_b")
CONTACT_SHEET_PATH = os.path.join(core.PREVIEW_DIR, "items_gen1_tms_b.png")
ROT_XZ_FACE = base.ROT_XZ_FACE


# --------------------------------------------------------------------------------------
# Emblem helpers. `c` is the emblem center; x/z are local offsets in the sleeve face plane,
# `dy` is the Y offset (negative = toward the viewer).
# --------------------------------------------------------------------------------------
def V(c: Vector, x: float, dy: float, z: float) -> Vector:
    return c + Vector((x, dy, z))


def bar(p, c, a, b, hw, hd, pal, dy=-0.007, bevel=0.003):
    base.add_flat_bar(p, V(c, a[0], dy, a[1]), V(c, b[0], dy, b[1]), hw, hd, pal, bevel=bevel)


def slab(p, c, pts, pal, pal_back=None, pal_rim=None, dy=-0.004, thick=0.012, bevel=0.22):
    base.add_poly_slab_xz(
        p,
        [(c.x + x, c.z + z) for x, z in pts],
        c.y + dy,
        thick,
        pal,
        pal_back or pal,
        pal_rim or pal,
        bevel=bevel,
    )


def ngon(cx, cz, r, n, rot_deg=0.0, sx=1.0, sz=1.0):
    pts = []
    for i in range(n):
        a = math.radians(rot_deg) + 2.0 * math.pi * i / n
        pts.append((cx + r * sx * math.cos(a), cz + r * sz * math.sin(a)))
    return pts


def star(p, c, x, z, ro, ri, n, pal, pal2=None, dy=-0.009, th=0.014):
    items_common.add_star_crystal(p, V(c, x, dy, z), ro, ri, th, n, pal, pal2 or pal, rot_euler=ROT_XZ_FACE)


def arc(p, c, cx, cz, rx, rz, a0, a1, wmax, dmax, pal, n=9, dy=-0.007, wmin=0.003, taper=True):
    pts, ws, ds = [], [], []
    for i in range(n):
        t = i / (n - 1)
        ang = math.radians(a0 + (a1 - a0) * t)
        pts.append(V(c, cx + rx * math.cos(ang), dy, cz + rz * math.sin(ang)))
        env = math.sin(t * math.pi) if taper else 1.0
        ws.append(wmin + (wmax - wmin) * env)
        ds.append(wmin + (dmax - wmin) * env)
    base.add_curved_ribbon(p, pts, ws, ds, pal, segs=4)


def lathe(p, center, profile, pal, segs=10, ky=0.7, cap=None):
    rings = [core.ellipse_ring(center.x, center.y, center.z + z, r, r * ky, segs) for z, r in profile]
    p.loft(rings, pal, closed=True, cap_start=cap or pal, cap_end=cap or pal)


def egg_r(h, rmax, t):
    s = (t - 0.42) / 0.42 if t < 0.42 else (t - 0.42) / 0.58
    return max(0.004, rmax * math.sqrt(max(0.0, 1.0 - s * s)) * (1.0 + 0.06 * (0.42 - t)))


def egg_profile(h, rmax, n=8):
    return [(-h / 2 + h * (i / n), egg_r(h, rmax, i / n)) for i in range(n + 1)]


# --------------------------------------------------------------------------------------
# 21 bespoke emblems
# --------------------------------------------------------------------------------------
def _emb_earthquake(p, c):
    # Two mountain halves, split by a golden tectonic crack; right half heaved upward.
    slab(p, c, [(-0.088, -0.062), (-0.014, -0.062), (-0.014, -0.050), (-0.088, -0.050)], "emblem_rock", "slate_dark", "theme_main", dy=-0.003, thick=0.012)
    slab(p, c, [(0.012, -0.052), (0.088, -0.052), (0.088, -0.040), (0.012, -0.040)], "emblem_rock", "slate_dark", "theme_main", dy=-0.003, thick=0.012)
    slab(p, c, [(-0.086, -0.052), (-0.050, 0.040), (-0.016, -0.052)], "theme_main", "slate_dark", "theme_accent", dy=-0.005, thick=0.016)
    slab(p, c, [(-0.061, 0.012), (-0.050, 0.040), (-0.0397, 0.012)], "emblem_light", "theme_accent", "theme_accent", dy=-0.012, thick=0.006)
    slab(p, c, [(-0.088, -0.052), (-0.076, -0.006), (-0.062, -0.052)], "emblem_rock", "slate_dark", "theme_main", dy=-0.003, thick=0.012)
    slab(p, c, [(0.062, -0.042), (0.078, 0.014), (0.090, -0.042)], "emblem_rock", "slate_dark", "theme_accent", dy=-0.003, thick=0.012)
    slab(p, c, [(0.014, -0.042), (0.048, 0.058), (0.086, -0.042)], "theme_accent", "slate_dark", "theme_main", dy=-0.005, thick=0.016)
    slab(p, c, [(0.038, 0.028), (0.048, 0.058), (0.0596, 0.028)], "emblem_light", "theme_accent", "theme_accent", dy=-0.012, thick=0.006)
    # shockwave crack
    zz = [(0.002, 0.064), (-0.010, 0.030), (0.004, -0.004), (-0.008, -0.034), (0.002, -0.064)]
    for a, b in zip(zz[:-1], zz[1:]):
        bar(p, c, a, b, 0.004, 0.005, "emblem_crack", dy=-0.004, bevel=0.0)
    for (x, z, r) in [(-0.008, 0.052, 0.006), (0.012, 0.040, 0.005), (-0.004, -0.050, 0.006)]:
        p.octa(V(c, x, -0.012, z), r, r * 0.8, r, "emblem_crack")


def _emb_dig(p, c):
    # Dirt mound with twin angled digging claws
    p.sphere(V(c, 0.0, -0.007, -0.050), 0.082, 0.020, 0.032, "emblem_earth", segs=10, rings=4)
    p.sphere(V(c, 0.0, -0.012, -0.052), 0.050, 0.016, 0.022, "theme_accent", segs=8, rings=4)
    for side in (-1.0, 1.0):
        palm = V(c, side * 0.030, -0.010, -0.014)
        p.octa(palm, 0.020, 0.010, 0.018, "emblem_claw_base")
        for k, ang in enumerate((-24, 0, 24)):
            a = math.radians(ang + side * 14.0)
            d = Vector((math.sin(a) * side * 0.7 + side * 0.28, 0.0, math.cos(a)))
            d.normalize()
            base_p = palm + Vector((side * (k - 1) * 0.011, -0.004, 0.010))
            tip = base_p + d * 0.066
            p.cone(base_p, tip, 0.0105, "emblem_claw", segs=5)
        bar(p, c, (side * 0.040, -0.040), (side * 0.030, -0.022), 0.012, 0.007, "emblem_claw_base", dy=-0.009)


def _emb_psychic(p, c):
    # Bent silver spoon flanked by psychic wave arcs
    p.limb(
        [(V(c, -0.016, -0.008, -0.060), 0.0065, 0.0065), (V(c, -0.012, -0.008, -0.030), 0.0058, 0.0058), (V(c, 0.002, -0.008, -0.006), 0.0058, 0.0058)],
        "emblem_silver_metal",
        segs=5,
        cap_start="emblem_silver_metal",
        cap_end="emblem_silver_metal",
    )
    base.add_curved_ribbon(
        p,
        [V(c, 0.002, -0.008, -0.008), V(c, 0.014, -0.010, 0.014), V(c, 0.030, -0.012, 0.036), V(c, 0.036, -0.011, 0.058)],
        [0.007, 0.019, 0.022, 0.004],
        [0.006, 0.010, 0.010, 0.004],
        "emblem_silver_metal",
        segs=6,
    )
    p.octa(V(c, 0.027, -0.021, 0.032), 0.008, 0.004, 0.012, "emblem_silver_light")
    for k, (rad, pal) in enumerate([(0.050, "theme_main"), (0.066, "theme_accent"), (0.082, "theme_main")]):
        arc(p, c, 0.01, 0.0, rad, rad * 0.78, 142, 218, 0.006, 0.005, pal, n=7, dy=-0.006)
        arc(p, c, 0.01, 0.0, rad, rad * 0.78, -38, 38, 0.006, 0.005, pal, n=7, dy=-0.006)


def _emb_teleport(p, c):
    # Diamond warp ring, inner ring, twin 4-point phase stars
    items_common.add_torus_ring(p, V(c, 0.0, -0.008, 0.0), 0.074, 0.008, "theme_main", major_segs=4, minor_segs=4, axis="Y")
    items_common.add_torus_ring(p, V(c, 0.0, -0.010, 0.0), 0.052, 0.006, "theme_accent", major_segs=4, minor_segs=4, axis="Y")
    for (x, z) in [(0.0, 0.074), (0.0, -0.074), (0.074, 0.0), (-0.074, 0.0)]:
        p.octa(V(c, x * 0.999, -0.012, z * 0.999), 0.008, 0.007, 0.008, "emblem_pale")
    star(p, c, -0.022, -0.012, 0.030, 0.008, 4, "emblem_pale", "theme_main", dy=-0.012, th=0.016)
    star(p, c, 0.022, 0.014, 0.036, 0.009, 4, "theme_accent", "emblem_pale", dy=-0.014, th=0.016)


def _mask(p, c, cx, mal, cream, rim, dark, happy):
    pts = [(-0.030, 0.052), (0.030, 0.052), (0.035, 0.002), (0.019, -0.040), (0.0, -0.054), (-0.019, -0.040), (-0.035, 0.002)]
    slab(p, c, [(cx + x, z) for x, z in pts], cream, rim, rim, dy=-0.006, thick=0.014, bevel=0.2)
    slab(p, c, [(cx + x * 0.72, z * 0.78 + 0.004) for x, z in pts], mal, cream, cream, dy=-0.012, thick=0.005, bevel=0.2)
    s = 1.0 if happy else -1.0
    for side in (-1.0, 1.0):
        ex = cx + side * 0.014
        dz = -0.005 * s * side
        bar(p, c, (ex - 0.008, 0.016 - dz), (ex + 0.008, 0.016 + dz), 0.0035, 0.004, dark, dy=-0.016, bevel=0.0)
    mz = -0.020
    mpts = [V(c, cx - 0.016, -0.016, mz + 0.008 * s), V(c, cx, -0.017, mz - 0.006 * s), V(c, cx + 0.016, -0.016, mz + 0.008 * s)]
    base.add_curved_ribbon(p, mpts, [0.004, 0.0055, 0.004], [0.004, 0.0045, 0.004], dark, segs=4)


def _emb_mimic(p, c):
    _mask(p, c, -0.040, "emblem_cream_light", "emblem_cream", "emblem_cream_dark", "slate_dark", True)
    _mask(p, c, 0.040, "theme_accent", "theme_main", "emblem_slate_dark", "slate_dark", False)


def _emb_double_team(p, c):
    # Three staggered afterimage chevrons, most recent in front
    specs = [(-0.052, "emblem_ghost_b", -0.005, 0.009), (-0.012, "emblem_ghost_a", -0.008, 0.010), (0.030, "theme_accent", -0.011, 0.011)]
    for x, pal, dy, hw in specs:
        bar(p, c, (x - 0.022, 0.056), (x + 0.020, 0.0), hw, 0.006, pal, dy=dy, bevel=0.003)
        bar(p, c, (x + 0.020, 0.0), (x - 0.022, -0.056), hw, 0.006, pal, dy=dy, bevel=0.003)
        p.octa(V(c, x + 0.020, dy, 0.0), hw * 1.2, 0.006, hw * 1.2, pal)


def _emb_reflect(p, c):
    # Beveled hexagonal crystal barrier wall: big hex + honeycomb neighbors
    slab(p, c, ngon(0.0, 0.0, 0.056, 6, 30), "theme_main", "slate_dark", "theme_accent", dy=-0.005, thick=0.016, bevel=0.28)
    slab(p, c, ngon(0.0, 0.0, 0.039, 6, 30), "emblem_crystal", "theme_main", "theme_accent", dy=-0.014, thick=0.008, bevel=0.25)
    slab(p, c, [(-0.010, 0.026), (0.004, 0.030), (0.012, 0.004), (-0.002, 0.0)], "emblem_pale", "emblem_crystal", "emblem_crystal", dy=-0.019, thick=0.004, bevel=0.1)
    for (x, z) in [(-0.074, 0.040), (0.074, -0.040)]:
        slab(p, c, ngon(x, z, 0.022, 6, 30), "theme_accent", "slate_dark", "theme_main", dy=-0.005, thick=0.012, bevel=0.28)
        slab(p, c, ngon(x, z, 0.013, 6, 30), "emblem_crystal", "theme_accent", "theme_accent", dy=-0.011, thick=0.005, bevel=0.2)


def _emb_metronome(p, c):
    slab(p, c, [(-0.040, -0.052), (0.040, -0.052), (0.016, 0.064), (-0.016, 0.064)], "theme_main", "slate_dark", "theme_accent", dy=-0.005, thick=0.016, bevel=0.2)
    slab(p, c, [(-0.026, -0.040), (0.026, -0.040), (0.010, 0.050), (-0.010, 0.050)], "emblem_dark_stone", "slate_dark", "theme_accent", dy=-0.012, thick=0.006, bevel=0.15)
    p.box(V(c, 0.0, -0.008, -0.058), 0.092, 0.024, 0.014, "emblem_dark_stone")
    # tick marks
    for z in (-0.020, 0.0, 0.020, 0.038):
        p.box(V(c, -0.040 + 0.024 * (z + 0.052) / 0.116 - 0.010, -0.010, z), 0.008, 0.004, 0.003, "emblem_pale")
    # wagging baton from pivot, angled right
    bar(p, c, (0.0, -0.040), (0.030, 0.074), 0.0045, 0.0055, "theme_accent", dy=-0.019, bevel=0.0)
    p.box(V(c, 0.0, -0.025, -0.040), 0.018, 0.012, 0.012, "emblem_brass_metal")
    p.box(V(c, 0.019, -0.023, 0.026), 0.026, 0.012, 0.016, "emblem_brass_metal")
    p.octa(V(c, 0.030, -0.019, 0.076), 0.006, 0.006, 0.006, "emblem_pale")
    arc(p, c, 0.0, -0.040, 0.116, 0.116, 56, 70, 0.004, 0.003, "theme_accent", n=5, dy=-0.006)
    arc(p, c, 0.0, -0.040, 0.116, 0.116, 110, 124, 0.004, 0.003, "theme_accent", n=5, dy=-0.006)


def _emb_self_destruct(p, c):
    bc = V(c, -0.006, -0.014, -0.026)
    p.sphere(bc, 0.040, 0.034, 0.040, "emblem_bomb_dark", segs=10, rings=6)
    p.octa(bc + Vector((-0.016, -0.026, 0.018)), 0.008, 0.006, 0.010, "emblem_bomb_gloss")
    items_common.add_bevel_cylinder(p, bc.z + 0.034, bc.z + 0.050, 0.015, "emblem_brass_metal", segs=8, bevel=0.003, cx=bc.x, cy=bc.y)
    items_common.add_bevel_cylinder(p, bc.z + 0.034, bc.z + 0.040, 0.019, "emblem_brass_metal", segs=8, bevel=0.002, cx=bc.x, cy=bc.y)
    base.add_curved_ribbon(
        p,
        [Vector((bc.x, bc.y, bc.z + 0.050)), Vector((bc.x + 0.010, bc.y, bc.z + 0.062)), Vector((bc.x + 0.004, bc.y - 0.002, bc.z + 0.074)), Vector((bc.x + 0.022, bc.y - 0.002, bc.z + 0.080))],
        [0.004, 0.0035, 0.0035, 0.003],
        [0.004, 0.0035, 0.0035, 0.003],
        "emblem_fuse",
        segs=4,
    )
    items_common.add_star_crystal(p, Vector((bc.x + 0.026, bc.y - 0.006, bc.z + 0.082)), 0.018, 0.0065, 0.010, 4, "emblem_spark_gold", "emblem_spark_orange", rot_euler=ROT_XZ_FACE)
    p.octa(Vector((bc.x + 0.024, bc.y - 0.012, bc.z + 0.080)), 0.006, 0.005, 0.006, "emblem_pale")


def _emb_egg_bomb(p, c):
    h, rm = 0.118, 0.046
    ec = V(c, 0.0, -0.014, 0.0)
    lathe(p, ec, egg_profile(h, rm), "emblem_cream", segs=10, ky=0.72)
    # highlight facet
    p.octa(V(ec, -0.022, -0.026, 0.020), 0.007, 0.004, 0.015, "emblem_cream_light")
    # jagged crimson blast crack seam across the shell
    pts = [(-0.046, 0.020), (-0.022, 0.004), (-0.008, 0.026), (0.010, -0.004), (0.026, 0.018), (0.046, 0.002)]
    for a, b in zip(pts[:-1], pts[1:]):
        zmid = (a[1] + b[1]) * 0.5
        t = (zmid + h / 2) / h
        yf = -egg_r(h, rm, t) * 0.72 - 0.006
        base.add_flat_bar(p, ec + Vector((a[0], yf, a[1])), ec + Vector((b[0], yf, b[1])), 0.0055, 0.0045, "emblem_crimson", bevel=0.0)
    star(p, c, 0.0, 0.0, 0.020, 0.008, 5, "emblem_crimson", "emblem_spark_orange", dy=-0.046, th=0.010)


def _emb_swift(p, c):
    for (x, z, ro, tail_len) in [(0.034, 0.024, 0.044, 0.050), (-0.030, -0.014, 0.031, 0.040), (-0.064, -0.046, 0.021, 0.0)]:
        if tail_len > 0:
            base.add_curved_ribbon(
                p,
                [V(c, x - tail_len * 1.0, -0.006, z - tail_len * 0.55), V(c, x - tail_len * 0.5, -0.007, z - tail_len * 0.28), V(c, x - ro * 0.4, -0.008, z - ro * 0.2)],
                [0.003, 0.007, 0.010],
                [0.003, 0.004, 0.005],
                "emblem_trail",
                segs=4,
            )
        star(p, c, x, z, ro, ro * 0.44, 5, "theme_main", "theme_accent", dy=-0.010, th=0.018)
        p.octa(V(c, x, -0.020, z), ro * 0.26, 0.004, ro * 0.26, "emblem_pale")


def _emb_skull_bash(p, c):
    sc = V(c, 0.0, -0.012, 0.012)
    p.sphere(sc, 0.046, 0.030, 0.042, "emblem_bone", segs=8, rings=5)
    p.box(V(c, 0.0, -0.014, -0.040), 0.050, 0.030, 0.020, "emblem_bone_dark")
    for tx in (-0.015, -0.005, 0.005, 0.015):
        p.box(V(c, tx, -0.030, -0.044), 0.007, 0.004, 0.014, "emblem_bone")
    for side in (-1.0, 1.0):
        p.octa(V(sc, side * 0.019, -0.026, -0.002), 0.012, 0.008, 0.014, "slate_dark")
        p.octa(V(sc, side * 0.019, -0.031, 0.002), 0.004, 0.003, 0.004, "emblem_bash_red")
    p.octa(V(sc, 0.0, -0.030, -0.022), 0.006, 0.005, 0.010, "slate_dark")
    # silver crest spikes
    for x, z0, z1, rb in [(-0.022, 0.040, 0.074, 0.009), (0.0, 0.046, 0.086, 0.011), (0.022, 0.040, 0.074, 0.009)]:
        p.cone(V(c, x, -0.012, z0), V(c, x * 1.15, -0.012, z1), rb, "theme_accent", segs=5)
    # impact marks
    bar(p, c, (-0.080, 0.020), (-0.056, 0.012), 0.004, 0.004, "theme_main", dy=-0.008, bevel=0.0)
    bar(p, c, (0.080, 0.020), (0.056, 0.012), 0.004, 0.004, "theme_main", dy=-0.008, bevel=0.0)
    bar(p, c, (-0.082, -0.004), (-0.058, -0.004), 0.004, 0.004, "theme_main", dy=-0.008, bevel=0.0)
    bar(p, c, (0.082, -0.004), (0.058, -0.004), 0.004, 0.004, "theme_main", dy=-0.008, bevel=0.0)


def _emb_soft_boiled(p, c):
    ec = V(c, 0.0, -0.014, 0.008)
    lathe(p, ec, egg_profile(0.086, 0.036), "theme_main", segs=10, ky=0.75)
    p.octa(V(ec, -0.016, -0.022, 0.014), 0.006, 0.004, 0.012, "emblem_pale")
    # gold cradle rim: U-shaped cup under the egg
    pts, ws, ds = [], [], []
    n = 9
    for i in range(n):
        t = i / (n - 1)
        ang = math.radians(-195 + 210 * t)
        pts.append(V(c, 0.052 * math.cos(ang), -0.010, -0.006 + 0.044 * math.sin(ang) - 0.006))
        env = math.sin(t * math.pi)
        ws.append(0.005 + 0.007 * env)
        ds.append(0.007 + 0.004 * env)
    base.add_curved_ribbon(p, pts, ws, ds, "emblem_gold_metal", segs=4)
    for side in (-1.0, 1.0):
        p.octa(V(c, side * 0.057, -0.012, 0.016), 0.008, 0.007, 0.008, "emblem_gold_metal")
    p.box(V(c, 0.0, -0.008, -0.052), 0.034, 0.016, 0.010, "emblem_gold_metal")
    star(p, c, 0.060, 0.050, 0.016, 0.005, 4, "emblem_gold_metal", "emblem_pale", dy=-0.012, th=0.008)
    star(p, c, -0.062, 0.044, 0.011, 0.004, 4, "emblem_gold_metal", "emblem_pale", dy=-0.012, th=0.008)


def _emb_dream_eater(p, c):
    # Crescent moon cradling dark spectral wisps
    pts, ws, ds = [], [], []
    n = 11
    for i in range(n):
        t = i / (n - 1)
        ang = math.radians(60 + 240 * t)
        pts.append(V(c, 0.004 + 0.070 * math.cos(ang), -0.008, 0.0 + 0.074 * math.sin(ang)))
        env = math.sin(t * math.pi) ** 0.8
        ws.append(0.004 + 0.022 * env)
        ds.append(0.005 + 0.011 * env)
    base.add_curved_ribbon(p, pts, ws, ds, "emblem_moon", segs=6)
    for (x, z, w, h, pal) in [(-0.004, -0.030, 0.018, 0.054, "emblem_wisp_dark"), (0.020, -0.020, 0.014, 0.046, "emblem_wisp_mid"), (-0.026, -0.024, 0.012, 0.038, "emblem_wisp_mid")]:
        base.add_curved_ribbon(
            p,
            [V(c, x, -0.008, z), V(c, x + 0.012, -0.010, z + h * 0.35), V(c, x - 0.008, -0.011, z + h * 0.68), V(c, x + 0.008, -0.010, z + h)],
            [w, w * 0.85, w * 0.6, 0.003],
            [0.009, 0.009, 0.006, 0.003],
            pal,
            segs=5,
        )
    for ex in (-0.007, 0.011):
        p.octa(V(c, ex, -0.020, -0.006), 0.0045, 0.003, 0.006, "emblem_eye_pink")
    star(p, c, 0.050, 0.044, 0.014, 0.005, 4, "emblem_pale", "theme_main", dy=-0.011, th=0.008)


def _emb_sky_attack(p, c):
    # Swept azure falcon wing (feathers fanning up-left) + sharp dive arrow
    root = (0.018, -0.010)
    tips = [(-0.082, 0.060), (-0.088, 0.036), (-0.082, 0.010), (-0.068, -0.014)]
    pals = ["theme_main", "theme_accent", "theme_main", "theme_accent"]
    for k, ((tx, tz), pal) in enumerate(zip(tips, pals)):
        mid = ((root[0] + tx) * 0.5, (root[1] + tz) * 0.5 + 0.010 - 0.002 * k)
        base.add_curved_ribbon(
            p,
            [V(c, root[0], -0.006 - k * 0.0015, root[1]), V(c, mid[0], -0.007 - k * 0.0015, mid[1]), V(c, tx, -0.006 - k * 0.0015, tz)],
            [0.010, 0.013, 0.003],
            [0.006, 0.007, 0.003],
            pal,
            segs=4,
        )
    p.octa(V(c, 0.020, -0.012, -0.010), 0.014, 0.008, 0.012, "emblem_pale")
    # dive arrow
    bar(p, c, (0.070, 0.066), (0.046, -0.030), 0.0085, 0.007, "emblem_dive", dy=-0.011, bevel=0.0)
    p.cone(V(c, 0.047, -0.011, -0.022), V(c, 0.034, -0.011, -0.066), 0.021, "emblem_dive", segs=4)
    for ox in (0.016, 0.028):
        bar(p, c, (0.080 + ox * 0.3, 0.064 + ox), (0.060 + ox * 0.3, 0.024 + ox), 0.0025, 0.003, "emblem_pale", dy=-0.008, bevel=0.0)


def _z_glyph(p, c, cx, cz, size, tilt_deg, pal, pal_hi, dy):
    t = math.radians(tilt_deg)
    ct, st = math.cos(t), math.sin(t)

    def rot(x, z):
        return (cx + x * ct - z * st, cz + x * st + z * ct)

    s = size
    a, b = rot(-s, s), rot(s, s)
    d, e = rot(-s, -s), rot(s, -s)
    hw = s * 0.26
    bar(p, c, (a[0], a[1]), (b[0], b[1]), hw, 0.008, pal, dy=dy, bevel=0.004)
    bar(p, c, (b[0], b[1]), (d[0], d[1]), hw, 0.008, pal, dy=dy, bevel=0.004)
    bar(p, c, (d[0], d[1]), (e[0], e[1]), hw, 0.008, pal, dy=dy, bevel=0.004)
    bar(p, c, (a[0], a[1] + hw * 0.6), (b[0], b[1] + hw * 0.6), hw * 0.28, 0.010, pal_hi, dy=dy - 0.003, bevel=0.0)


def _emb_rest(p, c):
    _z_glyph(p, c, -0.030, -0.022, 0.034, -8.0, "theme_main", "emblem_pale", -0.008)
    _z_glyph(p, c, 0.040, 0.034, 0.022, -8.0, "theme_accent", "emblem_pale", -0.010)
    star(p, c, -0.064, 0.046, 0.012, 0.004, 4, "emblem_pale", "theme_main", dy=-0.010, th=0.006)
    star(p, c, 0.066, -0.040, 0.010, 0.0035, 4, "emblem_pale", "theme_main", dy=-0.010, th=0.006)


def _emb_thunder_wave(p, c):
    # Jagged sine-wave electric bolt arc
    pts = [(-0.084, -0.010), (-0.056, 0.040), (-0.028, -0.040), (0.0, 0.040), (0.028, -0.040), (0.056, 0.040), (0.084, -0.010)]
    for a, b in zip(pts[:-1], pts[1:]):
        bar(p, c, (a[0], a[1] - 0.002), (b[0], b[1] - 0.002), 0.0105, 0.007, "emblem_volt_dark", dy=-0.005, bevel=0.0)
    for a, b in zip(pts[:-1], pts[1:]):
        bar(p, c, a, b, 0.0075, 0.007, "theme_main", dy=-0.010, bevel=0.0)
    for (x, z) in pts[1:-1]:
        p.octa(V(c, x, -0.010, z), 0.010, 0.007, 0.010, "emblem_volt_bright")
    star(p, c, -0.084, -0.010, 0.016, 0.005, 4, "emblem_volt_bright", "theme_main", dy=-0.012, th=0.008)
    star(p, c, 0.084, -0.010, 0.016, 0.005, 4, "emblem_volt_bright", "theme_main", dy=-0.012, th=0.008)
    for (x, z) in [(-0.040, 0.062), (0.040, -0.062)]:
        star(p, c, x, z, 0.012, 0.004, 4, "emblem_volt_bright", "theme_main", dy=-0.010, th=0.006)


def _emb_explosion(p, c):
    star(p, c, 0.0, 0.0, 0.084, 0.040, 10, "emblem_blast_red", "emblem_blast_dark", dy=-0.007, th=0.016)
    star(p, c, 0.0, 0.0, 0.058, 0.028, 10, "theme_main", "emblem_blast_red", dy=-0.014, th=0.014)
    star(p, c, 0.0, 0.0, 0.034, 0.016, 10, "emblem_blast_yellow", "theme_accent", dy=-0.021, th=0.012)
    p.octa(V(c, 0.0, -0.030, 0.0), 0.011, 0.007, 0.011, "emblem_pale")


def _boulder(p, c, x, z, r, rot, pal, pal_hi, pal_dk, dy):
    n = 7
    pts = []
    for i in range(n):
        a = math.radians(rot) + 2 * math.pi * i / n
        w = 1.0 + 0.16 * math.sin(i * 2.1 + rot)
        pts.append((x + r * w * math.cos(a), z + r * 0.88 * w * math.sin(a)))
    slab(p, c, pts, pal, pal_dk, pal_dk, dy=dy, thick=0.018, bevel=0.30)
    p.octa(V(c, x - r * 0.25, dy - 0.012, z + r * 0.25), r * 0.38, 0.004, r * 0.30, pal_hi)
    p.octa(V(c, x + r * 0.30, dy - 0.012, z - r * 0.30), r * 0.20, 0.003, r * 0.16, pal_dk)


def _emb_rock_slide(p, c):
    bar(p, c, (-0.086, 0.062), (0.086, -0.062), 0.012, 0.004, "emblem_slope", dy=0.0, bevel=0.0)
    _boulder(p, c, -0.042, 0.034, 0.034, 12, "theme_accent", "emblem_pale", "emblem_boulder_dark", -0.006)
    _boulder(p, c, 0.004, -0.008, 0.048, 40, "theme_main", "theme_accent", "emblem_boulder_dark", -0.008)
    _boulder(p, c, 0.056, -0.044, 0.030, 75, "theme_accent", "emblem_pale", "emblem_boulder_dark", -0.006)
    for (x, z) in [(-0.074, 0.006), (-0.056, -0.020), (0.036, 0.030), (0.068, 0.010)]:
        p.octa(V(c, x, -0.008, z), 0.007, 0.005, 0.006, "theme_main")


def _emb_tri_attack(p, c):
    cs = [(0.0, 0.034, "emblem_tri_red", -0.008), (-0.038, -0.030, "emblem_tri_ice", -0.011), (0.038, -0.030, "emblem_tri_volt", -0.014)]
    for (x, z, pal, dy) in cs:
        items_common.add_torus_ring(p, V(c, x, dy, z), 0.037, 0.0095, pal, major_segs=12, minor_segs=4, axis="Y")
    # flame cone (top), ice star (bottom-left), volt zig (bottom-right)
    p.cone(V(c, 0.0, -0.012, 0.018), V(c, 0.002, -0.012, 0.056), 0.016, "emblem_tri_red", segs=5)
    p.octa(V(c, 0.0, -0.014, 0.024), 0.011, 0.006, 0.011, "emblem_tri_flame_in")
    star(p, c, -0.038, -0.030, 0.024, 0.009, 6, "emblem_tri_ice", "emblem_pale", dy=-0.016, th=0.010)
    bar(p, c, (0.046, -0.008), (0.032, -0.030), 0.0065, 0.005, "emblem_tri_volt", dy=-0.018, bevel=0.0)
    bar(p, c, (0.032, -0.030), (0.046, -0.034), 0.0065, 0.005, "emblem_tri_volt", dy=-0.018, bevel=0.0)
    bar(p, c, (0.046, -0.034), (0.032, -0.052), 0.0065, 0.005, "emblem_tri_volt", dy=-0.018, bevel=0.0)
    p.octa(V(c, 0.0, -0.020, -0.004), 0.008, 0.006, 0.008, "emblem_pale")


def _emb_substitute(p, c):
    # Miniature sculpted Substitute plush doll
    # legs / body / arms / head with big X-stitch eyes
    for side in (-1.0, 1.0):
        p.sphere(V(c, side * 0.016, -0.010, -0.058), 0.014, 0.012, 0.011, "emblem_doll_dark", segs=8, rings=4)
        p.sphere(V(c, side * 0.038, -0.012, -0.026), 0.011, 0.010, 0.016, "emblem_doll_dark", segs=8, rings=4)
        p.cone(V(c, side * 0.022, -0.013, 0.050), V(c, side * 0.040, -0.013, 0.074), 0.012, "theme_accent", segs=5)
    p.sphere(V(c, 0.0, -0.011, -0.030), 0.030, 0.020, 0.030, "emblem_doll_body", segs=9, rings=5)
    p.sphere(V(c, 0.0, -0.013, 0.022), 0.046, 0.026, 0.040, "theme_main", segs=10, rings=6)
    p.sphere(V(c, 0.0, -0.016, 0.034), 0.030, 0.021, 0.026, "theme_accent", segs=8, rings=4)
    # eyes: dark button + white glint; mouth: X stitch
    for side in (-1.0, 1.0):
        p.octa(V(c, side * 0.018, -0.036, 0.024), 0.0095, 0.005, 0.012, "slate_dark")
        p.octa(V(c, side * 0.016, -0.041, 0.028), 0.0035, 0.002, 0.0045, "emblem_pale")
    bar(p, c, (-0.007, 0.0), (0.007, 0.0 - 0.014), 0.0028, 0.003, "slate_dark", dy=-0.038, bevel=0.0)
    bar(p, c, (0.007, 0.0), (-0.007, 0.0 - 0.014), 0.0028, 0.003, "slate_dark", dy=-0.038, bevel=0.0)
    # chest stitch cross
    bar(p, c, (-0.008, -0.034), (0.008, -0.034), 0.002, 0.003, "emblem_pale", dy=-0.032, bevel=0.0)
    bar(p, c, (0.0, -0.042), (0.0, -0.026), 0.002, 0.003, "emblem_pale", dy=-0.032, bevel=0.0)


# (item_id, theme_main, theme_accent, extra palette, emblem fn, seed)
TM_SPECS = [
    ("tm26_earthquake", "#b45309", "#d97706", {"emblem_rock": "#78350f", "emblem_light": "#fde68a", "emblem_crack": "#fbbf24"}, _emb_earthquake, 126),
    ("tm28_dig", "#a16207", "#ca8a04", {"emblem_earth": "#78350f", "emblem_claw": "#fef3c7", "emblem_claw_base": "#92400e"}, _emb_dig, 128),
    ("tm29_psychic", "#ec4899", "#f472b6", {"emblem_silver_metal": "#cbd5e1", "emblem_silver_light": "#f1f5f9"}, _emb_psychic, 129),
    ("tm30_teleport", "#d946ef", "#e879f9", {"emblem_pale": "#fae8ff"}, _emb_teleport, 130),
    ("tm31_mimic", "#94a3b8", "#cbd5e1", {"emblem_cream": "#fef3c7", "emblem_cream_light": "#fffbeb", "emblem_cream_dark": "#d6c9a0", "emblem_slate_dark": "#64748b"}, _emb_mimic, 131),
    ("tm32_double_team", "#64748b", "#94a3b8", {"emblem_ghost_a": "#7c8ba1", "emblem_ghost_b": "#4b5a70"}, _emb_double_team, 132),
    ("tm33_reflect", "#f472b6", "#f9a8d4", {"emblem_crystal": "#fbcfe8", "emblem_pale": "#fff1f7"}, _emb_reflect, 133),
    ("tm35_metronome", "#a8a29e", "#d6d3d1", {"emblem_dark_stone": "#57534e", "emblem_brass_metal": "#eab308", "emblem_pale": "#f5f5f4"}, _emb_metronome, 135),
    ("tm36_self_destruct", "#ef4444", "#f87171", {"emblem_bomb_dark": "#111827", "emblem_bomb_gloss": "#475569", "emblem_brass_metal": "#eab308", "emblem_fuse": "#a16207", "emblem_spark_gold": "#fde047", "emblem_spark_orange": "#f97316", "emblem_pale": "#fff7ed"}, _emb_self_destruct, 136),
    ("tm37_egg_bomb", "#fde68a", "#fbbf24", {"emblem_cream": "#fef3c7", "emblem_cream_light": "#fffbeb", "emblem_crimson": "#dc2626", "emblem_spark_orange": "#f97316"}, _emb_egg_bomb, 137),
    ("tm39_swift", "#facc15", "#fde047", {"emblem_trail": "#ca8a04", "emblem_pale": "#fefce8"}, _emb_swift, 139),
    ("tm40_skull_bash", "#94a3b8", "#cbd5e1", {"emblem_bone": "#e2e8f0", "emblem_bone_dark": "#b6c2d3", "emblem_bash_red": "#ef4444"}, _emb_skull_bash, 140),
    ("tm41_soft_boiled", "#f9a8d4", "#fbcfe8", {"emblem_pale": "#fff1f7", "emblem_gold_metal": "#eab308"}, _emb_soft_boiled, 141),
    ("tm42_dream_eater", "#7c3aed", "#a78bfa", {"emblem_moon": "#ddd6fe", "emblem_wisp_dark": "#5b21b6", "emblem_wisp_mid": "#8b5cf6", "emblem_eye_pink": "#f472b6", "emblem_pale": "#f5f3ff"}, _emb_dream_eater, 142),
    ("tm43_sky_attack", "#60a5fa", "#93c5fd", {"emblem_pale": "#eff6ff", "emblem_dive": "#e0f2fe"}, _emb_sky_attack, 143),
    ("tm44_rest", "#818cf8", "#a5b4fc", {"emblem_pale": "#eef2ff"}, _emb_rest, 144),
    ("tm45_thunder_wave", "#facc15", "#eab308", {"emblem_volt_dark": "#a16207", "emblem_volt_bright": "#fef08a"}, _emb_thunder_wave, 145),
    ("tm47_explosion", "#f97316", "#fb923c", {"emblem_blast_red": "#dc2626", "emblem_blast_dark": "#991b1b", "emblem_blast_yellow": "#fde047", "emblem_pale": "#fff7ed"}, _emb_explosion, 147),
    ("tm48_rock_slide", "#78716c", "#a8a29e", {"emblem_boulder_dark": "#44403c", "emblem_slope": "#57534e", "emblem_pale": "#d6d3d1"}, _emb_rock_slide, 148),
    ("tm49_tri_attack", "#f43f5e", "#fbbf24", {"emblem_tri_red": "#ef4444", "emblem_tri_ice": "#22d3ee", "emblem_tri_volt": "#facc15", "emblem_tri_flame_in": "#fb923c", "emblem_pale": "#f8fafc"}, _emb_tri_attack, 149),
    ("tm50_substitute", "#4ade80", "#86efac", {"emblem_doll_body": "#22c55e", "emblem_doll_dark": "#16a34a", "emblem_pale": "#f0fdf4"}, _emb_substitute, 150),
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
    only = [a for a in sys.argv if a.startswith("tm")]
    panels = []
    specs = [s for s in TM_SPECS if not only or s[0] in only]
    for idx, spec in enumerate(specs, start=1):
        item_id = build_tm_by_spec(spec)
        _, _, ctr, size = items_common.compute_scene_bounds(core.OBJECTS)
        tris = sum(len(ob.data.polygons) for ob in core.OBJECTS if ob.type == "MESH")
        print(f"[{idx:02d}/{len(specs)}] {item_id}: {tris} polys, raw size=({size.x:.3f}, {size.y:.3f}, {size.z:.3f})")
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
