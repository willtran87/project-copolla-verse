"""Build 12 low-poly faceted Gen-1 battle-stat capsules, Joe Doll & iconic key items in Blender 5.1.

Items (-> public/models/items/<id>.glb, models/blend/items/<id>.blend, public/models/items/icons/<id>.png):
  1. x_attack    2. x_defend   3. x_speed     4. x_special   5. x_accuracy  6. dire_hit
  7. guard_spec  8. poke_doll  9. lift_key   10. exp_all    11. game_coin  12. joedex

Run:
  blender --background --factory-startup --python-exit-code 1 --python scripts/blender/build_items_gen1_battle_key.py
"""

from __future__ import annotations

import math
import os
import sys

import bpy  # noqa: F401
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, items_common  # noqa: E402

PI = math.pi


# --------------------------------------------------------------------------------------
# Local-frame helpers (a = right, b = up, c = outward normal of the frame)
# --------------------------------------------------------------------------------------
class Fr:
    def __init__(self, o, ax, ay, az):
        self.o = Vector(o)
        self.ax = Vector(ax).normalized()
        self.ay = Vector(ay).normalized()
        self.az = Vector(az).normalized()

    def pt(self, a, b, c=0.0) -> Vector:
        return self.o + self.ax * a + self.ay * b + self.az * c

    def at(self, a, b, c=0.0) -> "Fr":
        return Fr(self.pt(a, b, c), self.ax, self.ay, self.az)

    def rot(self, ang: float) -> "Fr":
        cs, sn = math.cos(ang), math.sin(ang)
        return Fr(self.o, self.ax * cs + self.ay * sn, -self.ax * sn + self.ay * cs, self.az)

    def euler(self):
        return Matrix((self.ax, self.ay, self.az)).transposed().to_euler()


def front_fr(z: float, y: float = 0.0) -> Fr:
    """Frame on a plane facing -Y at height z."""
    return Fr((0.0, y, z), (1, 0, 0), (0, 0, 1), (0, -1, 0))


def fbox(p, fr, a, b, c, sa, sb, sc, pal):
    p.box(fr.pt(a, b, c), sa, sb, sc, pal, rot_euler=tuple(fr.euler()))


def fplate(p, fr, pts2, c, thick, pal, pal_rim=None, pal_back=None, bevel=0.2):
    pts = [fr.pt(a, b, c) for a, b in pts2]
    p.bevel_plate(pts, -fr.az * thick, pal, pal_back or pal, pal_rim or pal, bevel=bevel)


def fcyl(p, fr, a, b, c0, c1, r, pal, segs=8, rt=None, bevel=0.006, pal_bevel=None, caps=True):
    rt = r if rt is None else rt
    bv = max(0.0, min(bevel, abs(c1 - c0) * 0.32, r * 0.35, rt * 0.35))

    def ring(c, rad):
        return core.axis_ring(fr.pt(a, b, c), fr.ax, fr.ay, rad, rad, segs)

    if bv <= 1e-4:
        rings = [ring(c0, r), ring(c1, rt)]
        p.loft(rings, pal, closed=True, cap_start=pal if caps else None, cap_end=pal if caps else None)
        return
    rings = [ring(c0, max(0.003, r - bv * 0.85)), ring(c0 + bv, r), ring(c1 - bv, rt), ring(c1, max(0.003, rt - bv * 0.85))]
    pb = pal_bevel or pal
    p.loft(rings, lambda k, i: pal if k == 1 else pb, closed=True, cap_start=pal if caps else None, cap_end=pal if caps else None)


def zring(z, r, n, start, cx=0.0, cy=0.0):
    return core.ellipse_ring(cx, cy, z, r, r, n, start)


def revolve(p, rows, n, start, cap0, cap1, cx=0.0, cy=0.0, pal_fn=None):
    rings = [zring(z, r, n, start, cx, cy) for z, r, _ in rows]
    pals = [row[2] for row in rows]
    p.loft(rings, pal_fn or (lambda k, i: pals[k]), closed=True, cap_start=cap0, cap_end=cap1)


def regular_poly(r, n, off=0.0, sx=1.0, sy=1.0):
    return [(r * sx * math.cos(off + 2 * PI * k / n), r * sy * math.sin(off + 2 * PI * k / n)) for k in range(n)]


def finish(item_id, p, mats, col, seed, tmp_dir):
    core.finalize(p, mats, col, seed=seed, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir, auto_ground=True)


# --------------------------------------------------------------------------------------
# Battle capsule family
# --------------------------------------------------------------------------------------
def capsule_pal(body, lt, dk, cap, cap_dk, trim, **extra):
    d = {
        "body": body,
        "body_lt": lt,
        "body_dk": dk,
        "cap_metal": cap,
        "cap_dk_metal": cap_dk,
        "trim_metal": trim,
        "badge_dk": "#1c1917",
        "badge_lt": "#fef9ef",
    }
    d.update(extra)
    return d


def capsule_shell(p, n=8, R=0.098, flat_top=False):
    """Upright faceted prism capsule with end-caps, grooves, grip bands and side panels."""
    s = R / 0.098
    start = -PI / 2 + PI / n
    rows = [
        (0.000, 0.066 * s, "cap_dk_metal"),
        (0.010, 0.092 * s, "cap_metal"),
        (0.040, 0.092 * s, "cap_dk_metal"),
        (0.050, 0.084 * s, "trim_metal"),
        (0.060, 0.084 * s, "body_dk"),
        (0.072, 0.098 * s, "body"),
        (0.300, 0.098 * s, "body_dk"),
        (0.312, 0.086 * s, "trim_metal"),
        (0.320, 0.086 * s, "cap_dk_metal"),
        (0.332, 0.094 * s, "cap_metal"),
        (0.350 if flat_top else 0.362, 0.094 * s, "cap_dk_metal"),
    ]
    if flat_top:
        rows.append((0.358, 0.086 * s, "cap_metal"))
    else:
        rows += [(0.380, 0.072 * s, "cap_metal"), (0.388, 0.050 * s, "cap_metal")]

    def pal_fn(k, i):
        if k == 5:
            return "body_lt" if i % 2 == 1 else "body"
        return rows[k][2]

    revolve(p, rows, n, start, "cap_dk_metal", "cap_metal", pal_fn=pal_fn)
    if not flat_top:
        fcyl(p, Fr((0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1)), 0, 0, 0.386, 0.412, 0.026 * s, "trim_metal", segs=n, bevel=0.006)

    # grip bands (upper and lower)
    for z0 in (0.090, 0.264):
        band = [
            (z0, 0.098 * s, "badge_dk"),
            (z0 + 0.005, 0.105 * s, "badge_dk"),
            (z0 + 0.013, 0.105 * s, "badge_dk"),
            (z0 + 0.018, 0.098 * s, "badge_dk"),
        ]
        revolve(p, band, n, start, "badge_dk", "badge_dk")

    # recessed-look side panels on all but the front face
    ap = R * math.cos(PI / n)
    for i in range(n - 1):
        phi = start + (i + 0.5) * 2 * PI / n
        fr = Fr(
            (ap * math.cos(phi), ap * math.sin(phi), 0.0),
            (-math.sin(phi), math.cos(phi), 0),
            (0, 0, 1),
            (math.cos(phi), math.sin(phi), 0),
        )
        fbox(p, fr, 0, 0.186, 0.002, 0.020 * s, 0.150, 0.006, "body_dk")
        fbox(p, fr, 0, 0.268, 0.003, 0.030 * s, 0.010, 0.006, "trim_metal")
        fbox(p, fr, 0, 0.104, 0.003, 0.030 * s, 0.010, 0.006, "trim_metal")


def x_badge(p, fr):
    pts = regular_poly(0.044, 8, 22.5 * PI / 180)
    fplate(p, fr, pts, 0.008, 0.012, "badge_dk", "cap_dk_metal", bevel=0.22)
    for ang in (PI / 4, -PI / 4):
        fbox(p, fr.rot(ang), 0, 0, 0.0115, 0.070, 0.016, 0.007, "trim_metal")
    fbox(p, fr, 0, 0, 0.0155, 0.014, 0.014, 0.004, "badge_lt")


def build_capsule(item_id, seed, pal, tmp_dir, crest_fn, n=8, R=0.098, flat_top=False, show_x=True, extra_fn=None):
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials(f"Mat_{item_id}")
    p = core.Part(item_id)
    capsule_shell(p, n, R, flat_top)
    ap = R * math.cos(PI / n)
    if show_x:
        x_badge(p, front_fr(0.148, -ap))
    crest_fn(p, front_fr(0.229 if show_x else 0.19, -ap))
    if extra_fn:
        extra_fn(p, n, R)
    return finish(item_id, p, mats, col, seed, tmp_dir)


def crest_sword(p, fr):
    fplate(p, fr, regular_poly(0.037, 8, 22.5 * PI / 180), 0.008, 0.012, "badge_dk", "cap_dk_metal", bevel=0.2)
    fplate(p, fr, [(0, 0.032), (0.012, 0.018), (0.012, -0.012), (-0.012, -0.012), (-0.012, 0.018)], 0.016, 0.008,
           "blade_metal", "steel_metal", bevel=0.22)
    fbox(p, fr, 0, 0.010, 0.0185, 0.005, 0.038, 0.004, "steel_metal")
    fbox(p, fr, 0, -0.019, 0.015, 0.052, 0.009, 0.010, "trim_metal")
    fbox(p, fr, 0, -0.030, 0.013, 0.009, 0.015, 0.008, "body_dk")
    p.octa(fr.pt(0, -0.039, 0.013), 0.008, 0.007, 0.008, "trim_metal")
    for sx in (-1, 1):
        p.octa(fr.pt(sx * 0.026, -0.019, 0.015), 0.005, 0.005, 0.006, "trim_metal")


def crest_shield(p, fr):
    hexa = [(0, 0.040), (0.034, 0.022), (0.034, -0.018), (0, -0.038), (-0.034, -0.018), (-0.034, 0.022)]
    fplate(p, fr, hexa, 0.010, 0.014, "cap_metal", "cap_dk_metal", bevel=0.22)
    inner = [(a * 0.72, b * 0.72) for a, b in hexa]
    fplate(p, fr, inner, 0.015, 0.008, "body", "body_dk", bevel=0.22)
    fbox(p, fr, 0, 0.0, 0.0185, 0.008, 0.052, 0.005, "cap_metal")
    fbox(p, fr, 0, 0.006, 0.0185, 0.040, 0.008, 0.005, "cap_metal")
    p.octa(fr.pt(0, 0.006, 0.022), 0.008, 0.006, 0.008, "badge_lt")


def crest_speed(p, fr):
    fplate(p, fr, regular_poly(0.037, 8, 22.5 * PI / 180), 0.008, 0.012, "badge_dk", "cap_dk_metal", bevel=0.2)
    for k, dz in enumerate((0.012, -0.006, -0.024)):
        for sgn in (-1, 1):
            c = fr.pt(sgn * 0.0105, dz, 0.0)
            f2 = Fr(c, fr.ax, fr.ay, fr.az).rot(-sgn * 0.62)
            fbox(p, f2, 0, 0, 0.0125, 0.026, 0.0085, 0.006, "trim_metal" if k != 1 else "badge_lt")


def speed_wings(p, n, R):
    cz = 0.175
    w = Fr((0, 0, cz), (1, 0, 0), (0, 0, 1), (0, -1, 0))
    feathers = [
        ([(0.080, 0.050), (0.205, 0.130), (0.185, 0.070), (0.080, 0.000)], "trim_metal"),
        ([(0.080, 0.000), (0.185, 0.070), (0.165, 0.016), (0.080, -0.044)], "cap_metal"),
        ([(0.080, -0.044), (0.165, 0.016), (0.140, -0.030), (0.080, -0.082)], "trim_metal"),
    ]
    for sx in (-1, 1):
        for pts, pal in feathers:
            mp = [(sx * a, b) for a, b in pts]
            fplate(p, w, mp, 0.007, 0.014, pal, "body_dk", bevel=0.2)
        # wing root mount
        fcyl(p, Fr((sx * 0.092, 0, cz), (0, 1, 0), (0, 0, 1), (sx, 0, 0)), 0, 0, -0.006, 0.020, 0.022, "cap_dk_metal", segs=6, bevel=0.004)


def ribbed_extra(p, n, R):
    start = -PI / 2 + PI / n
    for k in range(n):
        a = start + k * 2 * PI / n
        p.octa(Vector(((R + 0.004) * math.cos(a), (R + 0.004) * math.sin(a), 0.186)), 0.011, 0.011, 0.118, "body_lt")
        p.octa(Vector(((R + 0.002) * math.cos(a), (R + 0.002) * math.sin(a), 0.330)), 0.008, 0.008, 0.016, "trim_metal")


def crest_star(p, fr):
    fplate(p, fr, regular_poly(0.044, 8, 22.5 * PI / 180), 0.006, 0.010, "badge_dk", "trim_metal", bevel=0.2)
    items_common.add_star_crystal(p, fr.pt(0, 0.001, 0.012), 0.040, 0.020, 0.018, 5, "trim_metal", pal_core="cap_dk_metal",
                                  rot_euler=tuple(fr.euler()))
    p.octa(fr.pt(0, 0.001, 0.022), 0.015, 0.015, 0.015, "prism_crystal")


def crest_reticle(p, fr):
    fcyl(p, fr, 0, 0, 0.004, 0.012, 0.043, "badge_dk", segs=12, bevel=0.003, pal_bevel="cap_dk_metal")
    items_common.add_torus_ring(p, fr.pt(0, 0, 0.017), 0.027, 0.0055, "trim_metal", major_segs=12, minor_segs=4,
                                rot_euler=tuple(fr.euler()))
    for sgn in (-1, 1):
        fbox(p, fr, sgn * 0.031, 0, 0.0165, 0.020, 0.005, 0.006, "badge_lt")
        fbox(p, fr, 0, sgn * 0.031, 0.0165, 0.005, 0.020, 0.006, "badge_lt")
    fbox(p, fr, 0, 0, 0.0145, 0.050, 0.003, 0.003, "cap_dk_metal")
    fbox(p, fr, 0, 0, 0.0145, 0.003, 0.050, 0.003, "cap_dk_metal")
    p.octa(fr.pt(0, 0, 0.019), 0.007, 0.007, 0.007, "badge_lt")


def scope_extra(p, n, R):
    # side-mounted scope sight rails
    for sx in (-1, 1):
        f = Fr((sx * (R + 0.002), 0, 0.186), (0, 1, 0), (0, 0, 1), (sx, 0, 0))
        fbox(p, f, 0, 0, 0.007, 0.036, 0.170, 0.012, "cap_dk_metal")
        fcyl(p, f, 0, 0.075, 0.010, 0.036, 0.015, "cap_metal", segs=8, bevel=0.004)
        fcyl(p, f, 0, -0.075, 0.010, 0.036, 0.015, "cap_metal", segs=8, bevel=0.004)


def crest_bullseye(p, fr):
    layers = [(0.056, "trim_metal"), (0.046, "body"), (0.036, "badge_lt"), (0.026, "body"), (0.015, "trim_metal")]
    c0 = 0.004
    for k, (r, pal) in enumerate(layers):
        fcyl(p, fr, 0, 0, c0 + k * 0.004, c0 + (k + 1) * 0.0055 + k * 0.004, r, pal, segs=14, bevel=0.002,
             pal_bevel="body_dk")
    p.octa(fr.pt(0, 0, 0.030), 0.009, 0.009, 0.010, "badge_lt")


def spike_extra(p, n, R):
    start = -PI / 2 + PI / n
    for k in range(n):
        a = start + k * 2 * PI / n
        ca, sa = math.cos(a), math.sin(a)
        rr = 0.092
        p.cone(Vector((rr * ca, rr * sa, 0.338)), Vector(((rr + 0.040) * ca, (rr + 0.040) * sa, 0.392)), 0.015, "trim_metal", segs=4)
        p.cone(Vector((rr * ca, rr * sa, 0.030)), Vector(((rr + 0.044) * ca, (rr + 0.044) * sa, 0.004)), 0.015, "trim_metal", segs=4)
        if abs(math.cos(a - (-PI / 2))) < 0.9:  # skip two front corners near the bullseye
            p.cone(Vector((0.1 * ca, 0.1 * sa, 0.186)), Vector((0.146 * ca, 0.146 * sa, 0.186)), 0.017, "cap_metal", segs=4,
                   up_hint=Vector((0, 0, 1)))


def crest_guard(p, fr):
    fplate(p, fr, regular_poly(0.046, 6, PI / 6), 0.008, 0.012, "badge_dk", "cap_dk_metal", bevel=0.2)
    sh = [(0, 0.038), (0.032, 0.024), (0.032, -0.010), (0, -0.036), (-0.032, -0.010), (-0.032, 0.024)]
    fplate(p, fr, sh, 0.014, 0.012, "silver_metal", "cap_dk_metal", bevel=0.22)
    fplate(p, fr, [(a * 0.62, b * 0.62) for a, b in sh], 0.018, 0.008, "body", "body_dk", bevel=0.22)
    fbox(p, fr, 0, 0.0, 0.0215, 0.008, 0.042, 0.005, "silver_metal")
    p.octa(fr.pt(0, 0.0, 0.025), 0.010, 0.008, 0.010, "badge_lt")


def guard_dome(p, n, R):
    z0 = 0.352
    Rd = 0.080
    rings = [zring(z0 + 0.070 * math.sin(math.radians(t)) * 1.0, Rd * 0.94 * math.cos(math.radians(t)), 12, 0.0)
             for t in (0, 25, 50, 72)]
    p.loft(rings, "dome_crystal", closed=True, cap_start="dome_crystal", cap_end="dome_crystal")
    start = -PI / 2 + PI / n
    rr = Rd + 0.006
    for k in range(n):
        phi = start + k * 2 * PI / n
        pts = []
        for t in (0, 22, 45, 67, 84):
            th = math.radians(t)
            pts.append((Vector((rr * math.cos(th) * math.cos(phi), rr * math.cos(th) * math.sin(phi), z0 + 0.074 * math.sin(th) * 1.0 + 0.0)),
                        0.0075, 0.0075))
        pts.append((Vector((0, 0, z0 + 0.082)), 0.0055, 0.0055))
        p.limb(pts, "silver_metal", segs=4, cap_start="silver_metal", cap_end="silver_metal")
    items_common.add_torus_ring(p, (0, 0, z0 + 0.002), rr, 0.0075, "cap_metal", major_segs=12, minor_segs=4)
    items_common.add_torus_ring(p, (0, 0, z0 + 0.074 * math.sin(math.radians(40))), rr * math.cos(math.radians(40)), 0.0065,
                                "silver_metal", major_segs=12, minor_segs=4)
    p.octa(Vector((0, 0, z0 + 0.088)), 0.012, 0.012, 0.014, "trim_metal")


def build_x_attack(tmp):
    pal = capsule_pal("#dc2626", "#ef4444", "#7f1d1d", "#fbbf24", "#b45309", "#fde047", blade_metal="#e5e7eb", steel_metal="#94a3b8")
    return build_capsule("x_attack", 901, pal, tmp, crest_sword)


def build_x_defend(tmp):
    pal = capsule_pal("#2563eb", "#3b82f6", "#1e3a8a", "#e2e8f0", "#94a3b8", "#cbd5e1")
    return build_capsule("x_defend", 902, pal, tmp, crest_shield)


def build_x_speed(tmp):
    pal = capsule_pal("#22c55e", "#4ade80", "#166534", "#cbd5e1", "#64748b", "#a3e635")
    return build_capsule("x_speed", 903, pal, tmp, crest_speed, extra_fn=speed_wings)


def build_x_special(tmp):
    pal = capsule_pal("#7c3aed", "#a78bfa", "#4c1d95", "#fbbf24", "#b45309", "#fde047", prism_crystal="#e9d5ff")
    return build_capsule("x_special", 904, pal, tmp, crest_star, extra_fn=ribbed_extra)


def build_x_accuracy(tmp):
    pal = capsule_pal("#f59e0b", "#fbbf24", "#b45309", "#475569", "#1e293b", "#94a3b8")
    return build_capsule("x_accuracy", 905, pal, tmp, crest_reticle, extra_fn=scope_extra)


def build_dire_hit(tmp):
    pal = capsule_pal("#dc2626", "#f87171", "#7f1d1d", "#fbbf24", "#b45309", "#facc15")
    return build_capsule("dire_hit", 906, pal, tmp, crest_bullseye, show_x=False, extra_fn=spike_extra)


def build_guard_spec(tmp):
    pal = capsule_pal("#06b6d4", "#67e8f9", "#0e7490", "#e2e8f0", "#94a3b8", "#cbd5e1", silver_metal="#f1f5f9", dome_crystal="#a5f3fc")
    return build_capsule("guard_spec", 907, pal, tmp, crest_guard, n=6, R=0.104, flat_top=True, show_x=False, extra_fn=guard_dome)


# --------------------------------------------------------------------------------------
# 8. Joe Doll (plush)
# --------------------------------------------------------------------------------------
def build_poke_doll(tmp):
    pal = {
        "pink_fur": "#f9a8d4",
        "pink_dk_fur": "#ec6fae",
        "tip_fur": "#e0529a",
        "cream_fur": "#fff0dc",
        "rosy_fur": "#fb7fa6",
        "eye_blk": "#1b1320",
        "eye_hi": "#ffffff",
        "mouth_blk": "#7a1f4a",
        "bow_cloth": "#dc2626",
        "bow_dk_cloth": "#991b1b",
        "tag_gold_metal": "#fbbf24",
        "cord_cloth": "#fde68a",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_poke_doll")
    p = core.Part("poke_doll")
    V = Vector

    # pear torso
    prof = [(0.020, 0.080, 0.074), (0.060, 0.128, 0.116), (0.120, 0.142, 0.126), (0.180, 0.120, 0.106), (0.235, 0.090, 0.082), (0.268, 0.074, 0.068)]
    rings = [core.ellipse_ring(0, 0, z, rx, ry, 10, -PI / 2 + PI / 10) for z, rx, ry in prof]
    p.loft(rings, lambda k, i: "pink_fur" if k > 0 else "pink_dk_fur", closed=True, cap_start="pink_dk_fur", cap_end="pink_fur")
    p.sphere(V((0, -0.106, 0.122)), 0.082, 0.040, 0.092, "cream_fur", segs=10, rings=6)

    # head
    p.sphere(V((0, -0.010, 0.322)), 0.136, 0.122, 0.118, "pink_fur", segs=12, rings=7)
    # cheeks / face
    for sx in (-1, 1):
        p.sphere(V((sx * 0.088, -0.100, 0.284)), 0.027, 0.013, 0.019, "rosy_fur", segs=8, rings=4)
        p.sphere(V((sx * 0.050, -0.118, 0.328)), 0.015, 0.012, 0.019, "eye_blk", segs=8, rings=4)
        p.sphere(V((sx * 0.046, -0.126, 0.336)), 0.0055, 0.004, 0.0065, "eye_hi", segs=6, rings=3)
    p.box(V((0, -0.123, 0.270)), 0.024, 0.008, 0.007, "mouth_blk")
    p.octa(V((0, -0.128, 0.296)), 0.009, 0.007, 0.007, "mouth_blk")

    # pointed ears
    for sx in (-1, 1):
        p.cone(V((sx * 0.082, 0.0, 0.405)), V((sx * 0.112, 0.004, 0.468)), (0.043, 0.030), "pink_fur", segs=6, r_tip=0.021)
        p.cone(V((sx * 0.112, 0.004, 0.466)), V((sx * 0.128, 0.006, 0.520)), (0.025, 0.019), "tip_fur", segs=6)
        p.cone(V((sx * 0.080, -0.022, 0.412)), V((sx * 0.108, -0.016, 0.480)), 0.021, "cream_fur", segs=4)

    # curled hair tuft
    tuft = [
        (V((0, -0.020, 0.432)), 0.017),
        (V((0, -0.030, 0.468)), 0.015),
        (V((0, -0.064, 0.492)), 0.013),
        (V((0, -0.098, 0.476)), 0.011),
        (V((0, -0.100, 0.446)), 0.0085),
        (V((0, -0.080, 0.432)), 0.006),
    ]
    p.limb([(a, r, r) for a, r in tuft], "pink_dk_fur", segs=5, cap_start="pink_dk_fur", cap_end="tip_fur", up_hint=V((1, 0, 0)), smooth_path=True)

    # stubby arms
    for sx in (-1, 1):
        p.limb([(V((sx * 0.118, -0.010, 0.215)), 0.046, 0.046), (V((sx * 0.168, -0.040, 0.182)), 0.040, 0.040), (V((sx * 0.190, -0.078, 0.152)), 0.032, 0.032)],
               "pink_fur", segs=7, cap_start="pink_fur", cap_end="pink_fur")
        p.sphere(V((sx * 0.192, -0.084, 0.146)), 0.038, 0.036, 0.034, "cream_fur", segs=8, rings=5)

    # feet + pads
    for sx in (-1, 1):
        p.sphere(V((sx * 0.078, -0.090, 0.046)), 0.060, 0.084, 0.046, "pink_fur", segs=10, rings=5)
        p.sphere(V((sx * 0.078, -0.160, 0.050)), 0.034, 0.013, 0.032, "cream_fur", segs=8, rings=4)
        for tx in (-1, 0, 1):
            p.octa(V((sx * 0.078 + tx * 0.020, -0.170, 0.070)), 0.007, 0.005, 0.007, "rosy_fur")

    # curly tail
    p.limb([(V((0, 0.108, 0.060)), 0.030, 0.030), (V((0, 0.160, 0.085)), 0.028, 0.028), (V((0, 0.190, 0.140)), 0.024, 0.024), (V((0, 0.176, 0.190)), 0.018, 0.018)],
           "pink_dk_fur", segs=6, cap_start="pink_dk_fur", cap_end="cream_fur", smooth_path=True)
    p.sphere(V((0, 0.172, 0.200)), 0.028, 0.028, 0.026, "cream_fur", segs=8, rings=4)

    # red/gold bow + Joe tag
    bz = 0.228
    for sx in (-1, 1):
        p.octa(V((sx * 0.044, -0.092, bz)), 0.040, 0.016, 0.026, "bow_cloth")
        p.octa(V((sx * 0.050, -0.094, bz)), 0.024, 0.012, 0.015, "bow_dk_cloth")
        p.box(V((sx * 0.020, -0.094, bz - 0.036)), 0.016, 0.010, 0.050, "bow_cloth", rot_euler=(0, sx * 0.30, 0))
    p.octa(V((0, -0.098, bz)), 0.016, 0.014, 0.016, "bow_dk_cloth")
    p.box(V((0, -0.140, 0.198)), 0.006, 0.006, 0.048, "cord_cloth")
    items_common.add_star_crystal(p, V((0, -0.150, 0.162)), 0.030, 0.015, 0.012, 5, "tag_gold_metal", rot_euler=(PI / 2, 0, 0))
    return finish("poke_doll", p, mats, col, 908, tmp)


# --------------------------------------------------------------------------------------
# 9. Lift Key
# --------------------------------------------------------------------------------------
def build_lift_key(tmp):
    pal = {
        "fob_steel_metal": "#334155",
        "fob_dk_metal": "#1e293b",
        "crimson": "#b91c1c",
        "crimson_dk": "#7f1d1d",
        "brass_metal": "#d9a441",
        "brass_dk_metal": "#92651a",
        "ivory": "#fef3e2",
        "shaft_steel_metal": "#94a3b8",
        "plinth": "#451a1a",
        "plinth_trim_metal": "#d9a441",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_lift_key")
    p = core.Part("lift_key")
    f = front_fr(0.0, 0.0)

    # plinth
    items_common.add_bevel_cylinder(p, 0.0, 0.030, 0.090, "plinth", segs=8, bevel=0.008, pal_bevel="plinth_trim_metal")
    # fob housing (trapezoid with chamfered shoulders)
    fob = [(-0.060, 0.170), (0.060, 0.170), (0.096, 0.400), (0.074, 0.440), (-0.074, 0.440), (-0.096, 0.400)]
    fplate(p, f, fob, 0.024, 0.048, "fob_steel_metal", "fob_dk_metal", "fob_dk_metal", bevel=0.2)
    # crimson stripes
    for z0, z1 in ((0.178, 0.194), (0.204, 0.220)):
        hw = lambda z: 0.060 + (z - 0.170) * 0.15 - 0.007
        fplate(p, f, [(-hw(z0), z0), (hw(z0), z0), (hw(z1), z1), (-hw(z1), z1)], 0.029, 0.008, "crimson", "crimson_dk", bevel=0.2)
    # R-chevron plate
    chev = [(-0.062, 0.412), (0.062, 0.412), (0.062, 0.325), (0, 0.272), (-0.062, 0.325)]
    fplate(p, f, chev, 0.031, 0.010, "crimson", "crimson_dk", bevel=0.2)
    fplate(p, f, [(-0.050, 0.400), (0.050, 0.400), (0.050, 0.330), (0, 0.288), (-0.050, 0.330)], 0.034, 0.006, "crimson_dk", "crimson", bevel=0.2)
    zr = 0.352
    fbox(p, f, -0.020, zr, 0.0385, 0.010, 0.060, 0.007, "ivory")
    fbox(p, f, -0.002, zr + 0.026, 0.0385, 0.034, 0.009, 0.007, "ivory")
    fbox(p, f, -0.002, zr - 0.002, 0.0385, 0.034, 0.009, 0.007, "ivory")
    fbox(p, f, 0.019, zr + 0.012, 0.0385, 0.010, 0.032, 0.007, "ivory")
    fbox(p, f.at(0.009, zr - 0.026, 0.0).rot(-0.85), 0, 0, 0.0385, 0.040, 0.010, 0.007, "ivory")
    # twin elevator arrow studs
    for sx, up in ((-1, True), (1, False)):
        fcyl(p, f, sx * 0.034, 0.250, 0.024, 0.044, 0.025, "brass_metal", segs=10, bevel=0.004, pal_bevel="brass_dk_metal")
        tri = [(0, 0.017), (0.015, -0.010), (-0.015, -0.010)] if up else [(0, -0.017), (0.015, 0.010), (-0.015, 0.010)]
        fplate(p, f, [(sx * 0.034 + a, 0.250 + b) for a, b in tri], 0.049, 0.006, "fob_dk_metal", "fob_steel_metal", bevel=0.2)
    # key ring
    items_common.add_torus_ring(p, (0, 0, 0.470), 0.031, 0.0085, "brass_metal", major_segs=12, minor_segs=5, axis="Y")
    # collar & shaft
    items_common.add_bevel_cylinder(p, 0.124, 0.172, 0.036, "brass_metal", segs=8, bevel=0.007, pal_bevel="brass_dk_metal")
    items_common.add_bevel_cylinder(p, 0.114, 0.128, 0.028, "brass_dk_metal", segs=8, bevel=0.004)
    p.box((0, 0, 0.074), 0.042, 0.032, 0.100, "shaft_steel_metal")
    # notched bit teeth
    for z0, z1, ln in ((0.034, 0.054, 0.050), (0.066, 0.080, 0.036), (0.092, 0.112, 0.056)):
        p.box((0.021 + ln * 0.5, 0, (z0 + z1) * 0.5), ln, 0.030, z1 - z0, "brass_metal")
    p.box((-0.0, 0, 0.032), 0.050, 0.030, 0.010, "brass_dk_metal")
    return finish("lift_key", p, mats, col, 909, tmp)


# --------------------------------------------------------------------------------------
# 10. EXP. All headband transmitter
# --------------------------------------------------------------------------------------
def build_exp_all(tmp):
    pal = {
        "band_slate": "#475569",
        "pad_cloth": "#334155",
        "slate_dk": "#1e293b",
        "gold_metal": "#fbbf24",
        "gold_dk_metal": "#b7791f",
        "cyan_visor": "#22d3ee",
        "cyan_dk_visor": "#0e7490",
        "pod_slate": "#64748b",
        "tip_gold_metal": "#fde68a",
        "stalk_steel_metal": "#cbd5e1",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_exp_all")
    p = core.Part("exp_all")
    V = Vector
    Rr, cz = 0.190, 0.110

    def arc(t0, t1, k, rx, ry):
        pts = []
        for i in range(k + 1):
            th = math.radians(t0 + (t1 - t0) * i / k)
            pts.append((V((Rr * math.cos(th), 0, cz + Rr * math.sin(th))), rx, ry))
        return pts

    p.limb(arc(0, 180, 18, 0.014, 0.034), "band_slate", segs=6, cap_start="band_slate", cap_end="band_slate")
    p.limb(arc(48, 132, 8, 0.022, 0.040), "pad_cloth", segs=6, cap_start="pad_cloth", cap_end="pad_cloth")
    for deg in (28, 152, 62, 118):
        th = math.radians(deg)
        pos = V((Rr * math.cos(th), 0, cz + Rr * math.sin(th)))
        p.box(pos, 0.038 if deg in (28, 152) else 0.050, 0.050 if deg in (28, 152) else 0.046, 0.014 if deg in (28, 152) else 0.008,
              "gold_metal" if deg in (28, 152) else "gold_dk_metal", rot_euler=(0, -th, 0))

    # ear-pods
    for sx in (-1, 1):
        fp = Fr((sx * 0.190, 0, 0.076), (0, sx, 0), (0, 0, 1), (sx, 0, 0))
        fcyl(p, fp, 0, 0, -0.032, 0.030, 0.068, "pod_slate", segs=12, bevel=0.010, pal_bevel="slate_dk")
        fcyl(p, fp, 0, 0, 0.022, 0.038, 0.076, "gold_metal", segs=12, bevel=0.005, pal_bevel="gold_dk_metal")
        fcyl(p, fp, 0, 0, 0.036, 0.046, 0.046, "slate_dk", segs=12, bevel=0.004, pal_bevel="gold_dk_metal")
        fcyl(p, fp, 0, 0, 0.044, 0.052, 0.024, "cyan_visor", segs=8, bevel=0.003)
    # visor / telemetry bar
    f = Fr((0, -0.036, 0), (1, 0, 0), (0, 0, 1), (0, -1, 0))
    bar = [(-0.092, 0.285), (-0.074, 0.316), (0.074, 0.316), (0.092, 0.285), (0.074, 0.254), (-0.074, 0.254)]
    fplate(p, f, bar, 0.0, 0.036, "band_slate", "slate_dk", bevel=0.2)
    fplate(p, f, [(-0.064, 0.298), (0.064, 0.298), (0.064, 0.272), (-0.064, 0.272)], 0.004, 0.006, "cyan_visor", "cyan_dk_visor", bevel=0.15)
    for ax_ in (-0.030, 0.0, 0.030):
        fbox(p, f, ax_, 0.285, 0.0085, 0.004, 0.026, 0.004, "cyan_dk_visor")
    for sx in (-1, 1):
        p.octa(f.pt(sx * 0.082, 0.285, 0.006), 0.006, 0.006, 0.007, "gold_metal")
    # antenna (right pod)
    p.cone(V((0.236, 0.0, 0.122)), V((0.236, 0.0, 0.135)), 0.016, "gold_dk_metal", segs=8, r_tip=0.011)
    p.limb([(V((0.236, 0, 0.130)), 0.009, 0.009), (V((0.254, 0, 0.250)), 0.0065, 0.0065), (V((0.266, 0, 0.350)), 0.005, 0.005)], "stalk_steel_metal", segs=5,
           cap_start="stalk_steel_metal", cap_end="stalk_steel_metal")
    p.sphere(V((0.267, 0, 0.360)), 0.016, 0.016, 0.016, "tip_gold_metal", segs=8, rings=4)
    return finish("exp_all", p, mats, col, 910, tmp)


# --------------------------------------------------------------------------------------
# 11. Game Corner coin
# --------------------------------------------------------------------------------------
def gear_ring(p, fr, c0, c1, r_in, r_out, r_hub, teeth, pal):
    verts_o0, verts_o1, verts_i0, verts_i1 = [], [], [], []
    step = 2 * PI / teeth
    ht = step * 0.22
    for k in range(teeth):
        a0 = k * step
        for ang, rad in ((a0 - ht * 1.5, r_in), (a0 - ht * 0.8, r_out), (a0 + ht * 0.8, r_out), (a0 + ht * 1.5, r_in)):
            for lst, c, r in ((verts_o0, c0, rad), (verts_o1, c1, rad)):
                lst.append(p.vert(fr.pt(r * math.cos(ang), r * math.sin(ang), c)))
            for lst, c in ((verts_i0, c0), (verts_i1, c1)):
                lst.append(p.vert(fr.pt(r_hub * math.cos(ang), r_hub * math.sin(ang), c)))
    m = len(verts_o0)
    for i in range(m):
        j = (i + 1) % m
        p.face((verts_o0[i], verts_o0[j], verts_o1[j], verts_o1[i]), pal)
        p.face((verts_o1[i], verts_o1[j], verts_i1[j], verts_i1[i]), pal)
        p.face((verts_i0[j], verts_i0[i], verts_o0[i], verts_o0[j]), pal)
        p.face((verts_i1[i], verts_i1[j], verts_i0[j], verts_i0[i]), pal)


def build_game_coin(tmp):
    pal = {
        "coin_gold": "#fbbf24",
        "coin_lt": "#fde68a",
        "coin_dk": "#d08c12",
        "coin_deep": "#a16207",
        "joe_red": "#dc2626",
        "joe_white": "#fffbeb",
        "plinth_wood": "#5b2a12",
        "plinth_trim_metal": "#e5b53a",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_game_coin")
    p = core.Part("game_coin")
    t = math.radians(12)
    n = Vector((0, -math.cos(t), math.sin(t)))
    v = Vector((0, math.sin(t), math.cos(t)))
    cz = 0.216
    fr = Fr((0, 0, cz), (1, 0, 0), v, n)
    frb = Fr((0, 0, cz), (-1, 0, 0), v, -n)
    p.mat_kind = "metal"

    # revolved face profile with concentric recessed ring
    F = [(0.010, 0.021), (0.118, 0.021), (0.126, 0.012), (0.142, 0.012), (0.150, 0.024), (0.170, 0.024), (0.172, 0.014)]
    profile = [(r, -d) for r, d in F] + [(r, d) for r, d in reversed(F)]
    segs = 16
    rings = [[fr.pt(r * math.cos(2 * PI * i / segs), r * math.sin(2 * PI * i / segs), d) for i in range(segs)] for r, d in profile]

    def band(k, i):
        r0 = profile[k][0]
        r1 = profile[k + 1][0]
        return "coin_deep" if (r0 > 0.119 and r1 < 0.143 and abs(profile[k][1]) < 0.0125) else "coin_gold"

    p.loft(rings, band, closed=True, cap_start="coin_gold", cap_end="coin_gold")
    gear_ring(p, fr, -0.022, 0.022, 0.172, 0.186, 0.165, 22, "coin_lt")
    # medallions both faces
    for f_ in (fr, frb):
        fcyl(p, f_, 0, 0, 0.018, 0.032, 0.078, "coin_dk", segs=10, bevel=0.005, pal_bevel="coin_lt")
        items_common.add_star_crystal(p, f_.pt(0, 0, 0.032), 0.066, 0.030, 0.020, 5, "coin_lt", pal_core="coin_gold", rot_euler=tuple(f_.euler()))
        fcyl(p, f_, 0, 0, 0.034, 0.046, 0.026, "joe_white", segs=8, bevel=0.003, pal_bevel="joe_red")
        fcyl(p, f_, 0, 0, 0.046, 0.050, 0.012, "joe_red", segs=6, bevel=0.0)
        for sg in (-1, 1):
            p.octa(f_.pt(sg * 0.108, 0.0, 0.026), 0.006, 0.006, 0.006, "coin_lt")
            p.octa(f_.pt(0.0, sg * 0.108, 0.026), 0.006, 0.006, 0.006, "coin_lt")

    # display plinth + cradle
    p.mat_kind = None
    items_common.add_bevel_cylinder(p, 0.0, 0.032, 0.085, "plinth_wood", segs=8, bevel=0.009, pal_bevel="plinth_trim_metal")
    for sg in (-1, 1):
        fbox(p, fr, 0, -0.155, sg * 0.042, 0.120, 0.074, 0.014, "plinth_trim_metal")
    return finish("game_coin", p, mats, col, 911, tmp)


# --------------------------------------------------------------------------------------
# 12. Joedex
# --------------------------------------------------------------------------------------
def build_joedex(tmp):
    pal = {
        "shell_red": "#dc2626",
        "shell_dk": "#991b1b",
        "shell_lt": "#ef4444",
        "bezel_dk": "#1f2937",
        "frame_dk": "#334155",
        "screen_visor": "#2dd4bf",
        "screen_dk_visor": "#0f766e",
        "lens_crystal": "#2563eb",
        "lens_lt_crystal": "#93c5fd",
        "led_red": "#ef4444",
        "led_yellow": "#facc15",
        "led_green": "#4ade80",
        "dpad_cloth": "#111827",
        "key_blue": "#3b82f6",
        "key_gold": "#fbbf24",
        "hinge_dk_metal": "#64748b",
        "hinge_gold_metal": "#fbbf24",
        "trim_gold_metal": "#e5b53a",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_joedex")
    p = core.Part("joedex")
    V = Vector
    HZ, HY = 0.036, 0.140

    base = Fr((0, HY, HZ), (1, 0, 0), (0, 1, 0), (0, 0, 1))
    ang = math.radians(115)
    d = V((0, -math.cos(ang), math.sin(ang)))
    nrm = V((1, 0, 0)).cross(d)
    lid = Fr((0, HY + 0.012, HZ), (1, 0, 0), d, nrm)

    # lower shell
    slab = [(-0.150, 0.0), (0.150, 0.0), (0.150, -0.240), (0.122, -0.280), (-0.122, -0.280), (-0.150, -0.240)]
    fplate(p, base, slab, 0.0, 0.036, "shell_red", "shell_dk", "shell_dk", bevel=0.2)
    fplate(p, base, [(-0.132, -0.022), (0.132, -0.022), (0.132, -0.236), (0.108, -0.262), (-0.108, -0.262), (-0.132, -0.236)], 0.006, 0.006,
           "bezel_dk", "frame_dk", bevel=0.15)
    # d-pad
    fcyl(p, base, -0.075, -0.125, 0.006, 0.010, 0.056, "frame_dk", segs=10, bevel=0.002)
    fbox(p, base, -0.075, -0.125, 0.015, 0.092, 0.030, 0.011, "dpad_cloth")
    fbox(p, base, -0.075, -0.125, 0.015, 0.030, 0.092, 0.011, "dpad_cloth")
    p.octa(base.pt(-0.075, -0.125, 0.021), 0.010, 0.010, 0.006, "frame_dk")
    # blue/gold keypad 3x2
    for ri, bb in enumerate((-0.082, -0.128)):
        for ci, aa in enumerate((0.040, 0.080, 0.120)):
            fcyl(p, base, aa, bb, 0.006, 0.017, 0.015, "key_blue" if (ri + ci) % 2 == 0 else "key_gold", segs=6, bevel=0.003)
    # speaker slits + start/select
    for k in range(3):
        fbox(p, base, 0.040, -0.190 - k * 0.016, 0.009, 0.150, 0.007, 0.006, "frame_dk")
    for aa in (-0.105, -0.058):
        fbox(p, base, aa, -0.200, 0.010, 0.032, 0.011, 0.008, "key_gold")
    for sx in (-1, 1):
        p.octa(base.pt(sx * 0.140, -0.262, 0.0), 0.012, 0.012, 0.008, "trim_gold_metal")

    # hinge barrel
    hf = Fr((0, HY + 0.012, HZ - 0.004), (0, 1, 0), (0, 0, 1), (1, 0, 0))
    fcyl(p, hf, 0, 0, -0.140, 0.140, 0.027, "hinge_dk_metal", segs=10, bevel=0.004)
    for sg in (-1, 1):
        fcyl(p, hf, 0, 0, sg * 0.150 - 0.012, sg * 0.150 + 0.012, 0.031, "hinge_gold_metal", segs=10, bevel=0.004)

    # lid
    lslab = [(-0.150, 0.0), (0.150, 0.0), (0.150, 0.270), (0.122, 0.300), (-0.122, 0.300), (-0.150, 0.270)]
    fplate(p, lid, lslab, 0.0, 0.032, "shell_red", "shell_dk", "shell_dk", bevel=0.2)
    fplate(p, lid, [(-0.132, 0.030), (0.132, 0.030), (0.132, 0.262), (-0.132, 0.262)], 0.006, 0.006, "bezel_dk", "frame_dk", bevel=0.12)
    # screen window (right panel)
    for (aa, bb, sa, sb) in ((0.018, 0.150, 0.010, 0.190), (0.126, 0.150, 0.010, 0.190), (0.072, 0.059, 0.118, 0.010), (0.072, 0.241, 0.118, 0.010)):
        fbox(p, lid, aa, bb, 0.0105, sa, sb, 0.009, "frame_dk")
    fplate(p, lid, [(0.024, 0.065), (0.120, 0.065), (0.120, 0.235), (0.024, 0.235)], 0.0085, 0.003, "screen_visor", "screen_dk_visor", bevel=0.1)
    for k, ln in enumerate((0.070, 0.054, 0.062)):
        fbox(p, lid, 0.024 + 0.008 + ln * 0.5, 0.215 - k * 0.020, 0.0105, ln, 0.008, 0.003, "screen_dk_visor")
    fbox(p, lid, 0.072, 0.115, 0.0105, 0.070, 0.050, 0.003, "screen_dk_visor")
    fbox(p, lid, 0.072, 0.115, 0.0125, 0.052, 0.032, 0.003, "screen_visor")
    # seam strip
    fbox(p, lid, 0.000, 0.146, 0.0115, 0.010, 0.230, 0.010, "trim_gold_metal")
    # camera sensor dome (left panel)
    fcyl(p, lid, -0.072, 0.178, 0.006, 0.020, 0.056, "frame_dk", segs=10, bevel=0.004, pal_bevel="hinge_dk_metal")
    p.sphere(lid.pt(-0.072, 0.178, 0.018), 0.046, 0.046, 0.046, "lens_crystal", segs=10, rings=6)
    p.octa(lid.pt(-0.086, 0.192, 0.054), 0.010, 0.010, 0.011, "lens_lt_crystal")
    # LED studs on the top cover seam
    for aa, pn in ((-0.110, "led_red"), (-0.082, "led_yellow"), (-0.054, "led_green")):
        fbox(p, lid, aa, 0.247, 0.0105, 0.022, 0.022, 0.009, "frame_dk")
        fcyl(p, lid, aa, 0.247, 0.012, 0.024, 0.0085, pn, segs=6, bevel=0.002)
    # speaker slits
    for k in range(4):
        fbox(p, lid, -0.072, 0.060 + k * 0.013, 0.0095, 0.082, 0.006, 0.006, "frame_dk")
    # antenna stub + top trim
    fcyl(p, lid, 0.118, 0.296, 0.000, 0.016, 0.0 + 0.010, "hinge_dk_metal", segs=6, bevel=0.0)
    fbox(p, lid, 0.0, 0.297, 0.001, 0.200, 0.008, 0.006, "trim_gold_metal")
    return finish("joedex", p, mats, col, 912, tmp)


BUILDERS = [
    build_x_attack,
    build_x_defend,
    build_x_speed,
    build_x_special,
    build_x_accuracy,
    build_dire_hit,
    build_guard_spec,
    build_poke_doll,
    build_lift_key,
    build_exp_all,
    build_game_coin,
    build_joedex,
]


def main() -> None:
    tmp_dir = os.path.join(core.PREVIEW_DIR, "_tmp_gen1_battle_key")
    items_common.ensure_item_dirs(tmp_dir)
    only = os.environ.get("GEN1_ONLY")
    builders = [b for b in BUILDERS if not only or b.__name__[6:] in only.split(",")]
    panels = [builder(tmp_dir) for builder in builders]
    if only:
        return
    sheet_path = os.path.join(core.PREVIEW_DIR, "items_gen1_battle_key.png")
    items_common.save_contact_sheet(panels, sheet_path, cols=4)
    print(f"Finished building {len(panels)} gen1 battle/key items.")


if __name__ == "__main__":
    main()
