"""Build and export 25 low-poly, high-detail faceted item models & 192x192 studio icons.

Owned items (25):
  - Treasure & Link Cable (2): joe_nugget, joe_link_cable
  - Evolution Stones (5): fire_stone, water_stone, thunder_stone, leaf_stone, moon_stone
  - TMs (13): tm01_lotus_whip, tm02_volt_surge, tm03_draco_pulse, tm04_pay_day,
              tm05_hyper_beam, tm06_toxic, tm11_bubble_beam, tm21_mega_drain,
              tm24_thunderbolt, tm27_fissure, tm34_bide, tm38_fire_blast, tm46_psywave
  - HMs (5): hm01_cut, hm02_fly, hm03_surf, hm04_strength, hm05_flash

Outputs:
  - public/models/items/<item_id>.glb
  - models/blend/items/<item_id>.blend
  - public/models/items/icons/<item_id>.png
  - models/previews/items_stones_tms.png
"""

from __future__ import annotations

import math
import os
import sys

import bmesh
from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, items_common  # noqa: E402

TMP_DIR = os.path.join(core.PREVIEW_DIR, "_tmp_stones_tms")
CONTACT_SHEET_PATH = os.path.join(core.PREVIEW_DIR, "items_stones_tms.png")

ROT_XZ_FACE = (math.pi * 0.5, 0.0, 0.0)


# --------------------------------------------------------------------------------------
# Clean faceted geometry helpers (all outward-wound, zero inverted shells)
# --------------------------------------------------------------------------------------
def finalize_part(part: core.Part, mats, col, seed: int):
    return core.finalize(
        part,
        mats,
        col,
        seed=seed,
        faceted=True,
        jitter=0.024,
        shade_min=0.72,
        ao_strength=0.18,
        grad_strength=0.09,
    )


def tilt_part(part: core.Part, tilt_deg: float, pivot: tuple[float, float, float] = (0.0, 0.0, 0.04)) -> None:
    """Lean an upright -Y-facing part backward slightly so its front tilts upward toward -Y/+Z."""
    pv = Vector(pivot)
    rot = Euler((-math.radians(tilt_deg), 0.0, 0.0), "XYZ").to_matrix().to_4x4()
    mat = Matrix.Translation(pv) @ rot @ Matrix.Translation(-pv)
    bmesh.ops.transform(part.bm, matrix=mat, verts=part.bm.verts)


def add_xz_bevel_disc(
    part: core.Part,
    center: tuple[float, float, float] | Vector,
    rx: float,
    rz: float,
    thickness: float,
    pal_face: str,
    pal_rim: str | None = None,
    pal_back: str | None = None,
    segs: int = 16,
    bevel: float = 0.005,
) -> None:
    """Build a beveled circular/oval disc facing -Y (axis along Y) with outward winding."""
    c = Vector(center)
    pal_rim = pal_rim or pal_face
    pal_back = pal_back or pal_face
    ht = thickness * 0.5
    b = min(bevel, ht * 0.42, rx * 0.25, rz * 0.25)
    u = Vector((1.0, 0.0, 0.0))
    v = Vector((0.0, 0.0, -1.0))

    if b <= 1e-4:
        rings = [
            core.axis_ring(c + Vector((0.0, -ht, 0.0)), u, v, rx, rz, segs),
            core.axis_ring(c + Vector((0.0, ht, 0.0)), u, v, rx, rz, segs),
        ]
        part.loft(rings, pal_rim, closed=True, cap_start=pal_face, cap_end=pal_back)
        return

    irx = max(0.003, rx - b * 0.9)
    irz = max(0.003, rz - b * 0.9)
    rings = [
        core.axis_ring(c + Vector((0.0, -ht, 0.0)), u, v, irx, irz, segs),
        core.axis_ring(c + Vector((0.0, -ht + b, 0.0)), u, v, rx, rz, segs),
        core.axis_ring(c + Vector((0.0, ht - b, 0.0)), u, v, rx, rz, segs),
        core.axis_ring(c + Vector((0.0, ht, 0.0)), u, v, irx, irz, segs),
    ]
    part.loft(rings, pal_rim, closed=True, cap_start=pal_face, cap_end=pal_back)


def add_flat_bar(
    part: core.Part,
    p0: tuple[float, float, float] | Vector,
    p1: tuple[float, float, float] | Vector,
    half_w: float,
    half_d: float,
    pal: str,
    bevel: float = 0.0,
) -> None:
    """Build a crisp flat-faced rectangular prism bar between p0 and p1 facing -Y."""
    a, b = Vector(p0), Vector(p1)
    d = b - a
    if d.length < 1e-5:
        return
    t = d.normalized()
    up_hint = Vector((0.0, -1.0, 0.0)) if abs(t.y) < 0.92 else Vector((0.0, 0.0, 1.0))
    u, v = core.ortho_frame(t, up_hint)
    # u is perpendicular in plane (width), v points toward -Y/back (depth)
    corners = [
        u * half_w + v * half_d,
        -u * half_w + v * half_d,
        -u * half_w - v * half_d,
        u * half_w - v * half_d,
    ]
    if bevel > 1e-4 and d.length > bevel * 2.5:
        a_in = a + t * bevel
        b_in = b - t * bevel
        sc = 0.72
        rings = [
            [a + c * sc for c in corners],
            [a_in + c for c in corners],
            [b_in + c for c in corners],
            [b + c * sc for c in corners],
        ]
    else:
        rings = [[a + c for c in corners], [b + c for c in corners]]
    part.loft(rings, pal, closed=True, cap_start=pal, cap_end=pal)


def add_curved_ribbon(
    part: core.Part,
    pts: list[tuple[float, float, float] | Vector],
    widths: list[float],
    depths: list[float],
    pal: str,
    segs: int = 6,
    up_hint: Vector = Vector((0.0, -1.0, 0.0)),
) -> None:
    """Loft a tapered curved faceted ribbon along pts (widths along cross, depths along -Y/+Y)."""
    vs = [Vector(p) for p in pts]
    m = len(vs)
    rings = []
    for i, p in enumerate(vs):
        if i == 0:
            tan = vs[1] - p
        elif i == m - 1:
            tan = p - vs[m - 2]
        else:
            tan = vs[i + 1] - vs[i - 1]
        if tan.length < 1e-5:
            tan = Vector((0.0, 0.0, 1.0))
        u, v = core.ortho_frame(tan, up_hint)
        rings.append(core.axis_ring(p, u, v, max(0.002, widths[i]), max(0.002, depths[i]), segs))
    part.loft(rings, pal, closed=True, cap_start=pal, cap_end=pal)


def add_rock_cradle(
    part: core.Part,
    rx: float,
    ry: float,
    height: float,
    pal_main: str,
    pal_dark: str,
    seed: int = 1,
) -> None:
    """Build a faceted mineral/volcanic rock cradle base with rear support & front prongs."""
    # Stepped irregular 8-sided mineral plinth
    rings = []
    specs = [
        (0.0, 1.0, 1.0),
        (height * 0.45, 0.94, 0.94),
        (height * 0.85, 0.78, 0.80),
        (height, 0.62, 0.64),
    ]
    for k, (z, sx, sy) in enumerate(specs):
        pts = []
        for i in range(8):
            ang = -math.pi * 0.5 + 2.0 * math.pi * i / 8.0
            wob = 1.0 + 0.12 * math.sin(i * 2.3 + seed * 1.7 + k * 0.9)
            pts.append(Vector((rx * sx * wob * math.cos(ang), ry * sy * wob * math.sin(ang), z)))
        rings.append(pts)
    part.loft(rings, pal_main, closed=True, cap_start=pal_dark, cap_end=pal_dark)

    # Rear support buttress & flanking cradle claws
    part.bevel_plate(
        [
            (-rx * 0.52, ry * 0.18, height * 0.45),
            (rx * 0.52, ry * 0.18, height * 0.45),
            (rx * 0.36, ry * 0.32, height * 1.75),
            (-rx * 0.36, ry * 0.32, height * 1.75),
        ],
        (0.0, ry * 0.45, 0.0),
        pal_main,
        pal_dark,
        pal_dark,
        bevel=0.22,
    )
    for side in (-1.0, 1.0):
        part.cone(
            (side * rx * 0.56, -ry * 0.28, height * 0.35),
            (side * rx * 0.66, -ry * 0.42, height * 1.38),
            (rx * 0.22, ry * 0.22),
            pal_dark,
            segs=5,
        )


def add_poly_slab_xz(
    part: core.Part,
    pts_xz: list[tuple[float, float]],
    y_center: float,
    thickness: float,
    pal_front: str,
    pal_back: str | None = None,
    pal_rim: str | None = None,
    bevel: float = 0.22,
) -> None:
    """Convex polygon in XZ extruded symmetrically around y_center toward +Y."""
    ht = thickness * 0.5
    pts_3d = [(x, y_center - ht, z) for x, z in pts_xz]
    part.bevel_plate(pts_3d, (0.0, thickness, 0.0), pal_front, pal_back or pal_front, pal_rim or pal_front, bevel=bevel)


# --------------------------------------------------------------------------------------
# 1. Joe Nugget
# --------------------------------------------------------------------------------------
def build_joe_nugget():
    item_id = "joe_nugget"
    pal = {
        "gold_metal": "#fbbf24",
        "gold_bright_metal": "#fde047",
        "gold_deep_metal": "#d97706",
        "gold_bronze_metal": "#92400e",
        "slate_rock": "#1e293b",
        "slate_trim": "#334155",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials(f"Mat_{item_id}")

    # Compact dark slate museum presentation cradle at Z=0
    base = core.Part("NuggetStand")
    base.box((0.0, 0.015, 0.020), 0.24, 0.13, 0.040, "slate_rock")
    base.box((0.0, 0.055, 0.055), 0.18, 0.055, 0.055, "slate_trim")
    finalize_part(base, mats, col, seed=101)

    # Asymmetric sculpted gold bullion ingot + chiseled nugget spurs
    body = core.Part("NuggetBody")
    ingot_xz = [
        (-0.155, 0.048),
        (0.148, 0.045),
        (0.185, 0.148),
        (0.125, 0.312),
        (-0.025, 0.348),
        (-0.165, 0.270),
        (-0.188, 0.142),
    ]
    add_poly_slab_xz(body, ingot_xz, 0.0, 0.105, "gold_metal", "gold_deep_metal", "gold_bright_metal", bevel=0.28)

    # Stepped front bullion tier
    inner_xz = [
        (-0.115, 0.082),
        (0.110, 0.082),
        (0.132, 0.158),
        (0.088, 0.276),
        (-0.018, 0.302),
        (-0.118, 0.242),
        (-0.132, 0.152),
    ]
    add_poly_slab_xz(body, inner_xz, -0.056, 0.024, "gold_bright_metal", "gold_metal", "gold_deep_metal", bevel=0.24)

    # Asymmetric chiseled gold nugget spurs on sides & top
    body.octa((-0.168, 0.005, 0.236), 0.048, 0.044, 0.062, "gold_bright_metal")
    body.octa((0.162, 0.008, 0.248), 0.046, 0.042, 0.056, "gold_metal")
    body.octa((0.145, -0.015, 0.105), 0.040, 0.042, 0.044, "gold_deep_metal")
    body.octa((-0.075, 0.010, 0.338), 0.052, 0.036, 0.046, "gold_bright_metal")

    # Raised central Joe-crest bullion medallion
    med_c = Vector((0.0, -0.072, 0.190))
    add_xz_bevel_disc(body, med_c, 0.084, 0.084, 0.020, "gold_metal", "gold_deep_metal", segs=16, bevel=0.005)
    items_common.add_torus_ring(body, med_c + Vector((0.0, -0.008, 0.0)), 0.076, 0.008, "gold_bright_metal", 16, 6, axis="Y")

    # Sculpted Joe-crest relief inside medallion: face oval, flat-top hair cap, glasses/brow bar, chin
    add_xz_bevel_disc(body, med_c + Vector((0.0, -0.012, -0.004)), 0.042, 0.048, 0.014, "gold_bright_metal", "gold_deep_metal", segs=10, bevel=0.003)
    # Classic flat-top Joe hair block
    add_poly_slab_xz(
        body,
        [(-0.044, 0.208), (0.044, 0.208), (0.050, 0.236), (0.016, 0.244), (-0.042, 0.236)],
        med_c.y - 0.017,
        0.014,
        "gold_bronze_metal",
        "gold_deep_metal",
        "gold_deep_metal",
        bevel=0.18,
    )
    # Calm brow/glasses bar & nose ridge
    body.box((0.0, med_c.y - 0.022, med_c.z + 0.006), 0.054, 0.010, 0.011, "gold_bronze_metal")
    body.box((0.0, med_c.y - 0.023, med_c.z - 0.008), 0.012, 0.010, 0.014, "gold_deep_metal")
    body.box((0.0, med_c.y - 0.021, med_c.z - 0.024), 0.024, 0.008, 0.006, "gold_bronze_metal")

    tilt_part(body, 22.0, pivot=(0.0, 0.0, 0.04))
    finalize_part(body, mats, col, seed=102)
    return item_id


# --------------------------------------------------------------------------------------
# 2. Fire Stone
# --------------------------------------------------------------------------------------
def build_fire_stone():
    item_id = "fire_stone"
    pal = {
        "basalt_rock": "#1e293b",
        "charcoal_rock": "#334155",
        "amber_crystal": "#ea580c",
        "tangerine_crystal": "#f97316",
        "topaz_crystal": "#fb923c",
        "crimson_flame": "#dc2626",
        "vivid_flame": "#f97316",
        "saffron_flame": "#f59e0b",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials(f"Mat_{item_id}")

    cradle = core.Part("FireCradle")
    add_rock_cradle(cradle, 0.145, 0.105, 0.068, "basalt_rock", "charcoal_rock", seed=2)
    cradle.octa((-0.115, -0.055, 0.058), 0.024, 0.022, 0.036, "amber_crystal")
    cradle.octa((0.118, -0.048, 0.052), 0.022, 0.020, 0.032, "tangerine_crystal")
    finalize_part(cradle, mats, col, seed=201)

    stone = core.Part("FireStone")
    # Beveled octagonal amber-orange stone slab
    oct_pts = []
    for i in range(8):
        ang = math.pi * 0.125 + 2.0 * math.pi * i / 8.0
        oct_pts.append((0.145 * math.cos(ang), 0.215 + 0.175 * math.sin(ang)))
    add_poly_slab_xz(stone, oct_pts, 0.0, 0.088, "tangerine_crystal", "amber_crystal", "amber_crystal", bevel=0.28)

    inner_pts = [(x * 0.72, 0.215 + (z - 0.215) * 0.72) for x, z in oct_pts]
    add_poly_slab_xz(stone, inner_pts, -0.046, 0.020, "topaz_crystal", "tangerine_crystal", "amber_crystal", bevel=0.22)

    # Sculpted multi-tongue crimson/orange flat-tone flame crest rising across front
    # Base flame cup
    stone.sphere((0.0, -0.062, 0.155), 0.054, 0.024, 0.048, "crimson_flame", segs=8, rings=4)
    # Center tall curled flame tongue
    add_curved_ribbon(
        stone,
        [(0.0, -0.066, 0.145), (-0.014, -0.074, 0.205), (0.016, -0.076, 0.268), (0.002, -0.068, 0.335)],
        [0.036, 0.034, 0.022, 0.004],
        [0.022, 0.020, 0.014, 0.004],
        "crimson_flame",
        segs=4,
    )
    # Left flame tongue
    add_curved_ribbon(
        stone,
        [(-0.028, -0.064, 0.152), (-0.068, -0.070, 0.198), (-0.080, -0.068, 0.250), (-0.058, -0.062, 0.292)],
        [0.026, 0.024, 0.016, 0.004],
        [0.018, 0.016, 0.012, 0.004],
        "vivid_flame",
        segs=4,
    )
    # Right flame tongue
    add_curved_ribbon(
        stone,
        [(0.028, -0.064, 0.152), (0.066, -0.070, 0.195), (0.084, -0.068, 0.242), (0.062, -0.062, 0.285)],
        [0.026, 0.024, 0.016, 0.004],
        [0.018, 0.016, 0.012, 0.004],
        "vivid_flame",
        segs=4,
    )
    # Inner saffron-gold flame core
    add_curved_ribbon(
        stone,
        [(0.0, -0.078, 0.150), (0.008, -0.084, 0.192), (-0.004, -0.082, 0.236), (0.004, -0.074, 0.272)],
        [0.022, 0.020, 0.012, 0.003],
        [0.014, 0.014, 0.010, 0.003],
        "saffron_flame",
        segs=4,
    )

    tilt_part(stone, 18.0, pivot=(0.0, 0.0, 0.05))
    finalize_part(stone, mats, col, seed=202)
    return item_id


# --------------------------------------------------------------------------------------
# 3. Water Stone
# --------------------------------------------------------------------------------------
def build_water_stone():
    item_id = "water_stone"
    pal = {
        "slate_rock": "#1e293b",
        "slate_rim": "#334155",
        "sapphire_crystal": "#1d4ed8",
        "cobalt_crystal": "#2563eb",
        "aqua_crystal": "#0ea5e9",
        "cyan_crystal": "#38bdf8",
        "ice_crystal": "#7dd3fc",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials(f"Mat_{item_id}")

    cradle = core.Part("WaterCradle")
    add_rock_cradle(cradle, 0.145, 0.105, 0.065, "slate_rock", "slate_rim", seed=3)
    cradle.octa((-0.105, -0.055, 0.058), 0.022, 0.020, 0.032, "sapphire_crystal")
    cradle.octa((0.108, -0.050, 0.054), 0.020, 0.018, 0.030, "aqua_crystal")
    finalize_part(cradle, mats, col, seed=301)

    stone = core.Part("WaterStone")
    # Dark slate outer oval rim framing the sapphire stone
    rim_pts = [(0.148 * math.cos(2.0 * math.pi * i / 10.0), 0.215 + 0.182 * math.sin(2.0 * math.pi * i / 10.0)) for i in range(10)]
    add_poly_slab_xz(stone, rim_pts, 0.008, 0.078, "slate_rim", "slate_rock", "slate_rock", bevel=0.25)

    # Faceted deep-sapphire upright oval stone
    sap_pts = [(0.126 * math.cos(2.0 * math.pi * i / 10.0), 0.215 + 0.160 * math.sin(2.0 * math.pi * i / 10.0)) for i in range(10)]
    add_poly_slab_xz(stone, sap_pts, -0.018, 0.058, "sapphire_crystal", "slate_rock", "cobalt_crystal", bevel=0.28)

    # Central sculpted 3D aqua water-droplet gem
    add_curved_ribbon(
        stone,
        [
            (0.0, -0.056, 0.142),
            (0.0, -0.062, 0.172),
            (0.0, -0.060, 0.218),
            (0.0, -0.054, 0.270),
            (0.0, -0.048, 0.305),
        ],
        [0.034, 0.046, 0.036, 0.016, 0.003],
        [0.018, 0.026, 0.020, 0.012, 0.003],
        "aqua_crystal",
        segs=8,
    )
    # Highlight crescent facet on droplet
    stone.octa((-0.014, -0.076, 0.182), 0.014, 0.012, 0.024, "ice_crystal")

    # 4 layered aqua/cyan bubble relief domes
    bubbles = [
        (-0.068, -0.054, 0.260, 0.026, "cyan_crystal"),
        (0.066, -0.054, 0.245, 0.022, "aqua_crystal"),
        (-0.056, -0.054, 0.132, 0.020, "aqua_crystal"),
        (0.064, -0.054, 0.148, 0.028, "cyan_crystal"),
    ]
    for bx, by, bz, br, bpal in bubbles:
        add_xz_bevel_disc(stone, (bx, by, bz), br, br, 0.018, bpal, "sapphire_crystal", segs=10, bevel=0.006)
        stone.octa((bx - br * 0.22, by - 0.010, bz + br * 0.22), br * 0.32, 0.007, br * 0.32, "ice_crystal")

    tilt_part(stone, 18.0, pivot=(0.0, 0.0, 0.05))
    finalize_part(stone, mats, col, seed=302)
    return item_id


# --------------------------------------------------------------------------------------
# 4. Thunder Stone
# --------------------------------------------------------------------------------------
def build_thunder_stone():
    item_id = "thunder_stone"
    pal = {
        "mineral_rock": "#1f2937",
        "slate_rock": "#334155",
        "forest_crystal": "#14532d",
        "emerald_crystal": "#15803d",
        "jade_crystal": "#16a34a",
        "volt_gold": "#eab308",
        "bright_amber": "#facc15",
        "bronze_metal": "#a16207",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials(f"Mat_{item_id}")

    cradle = core.Part("ThunderCradle")
    add_rock_cradle(cradle, 0.150, 0.105, 0.066, "mineral_rock", "slate_rock", seed=4)
    cradle.cone((-0.118, -0.032, 0.042), (-0.152, -0.052, 0.105), 0.024, "forest_crystal", segs=5)
    cradle.cone((0.115, -0.028, 0.042), (0.148, -0.048, 0.098), 0.022, "emerald_crystal", segs=5)
    finalize_part(cradle, mats, col, seed=401)

    stone = core.Part("ThunderStone")
    # Hexagonal deep-forest/emerald stone with chipped upper-right mineral facet
    hex_pts = [
        (0.0, 0.048),
        (0.132, 0.118),
        (0.138, 0.285),
        (0.088, 0.355),
        (0.004, 0.398),
        (-0.135, 0.312),
        (-0.135, 0.122),
    ]
    add_poly_slab_xz(stone, hex_pts, 0.0, 0.090, "emerald_crystal", "forest_crystal", "forest_crystal", bevel=0.26)
    inner_hex = [(x * 0.74, 0.218 + (z - 0.218) * 0.74) for x, z in hex_pts]
    add_poly_slab_xz(stone, inner_hex, -0.048, 0.018, "jade_crystal", "emerald_crystal", "forest_crystal", bevel=0.20)

    # Bold thick jagged golden-yellow lightning bolt inlaid proudly across the front
    # Bronze backing ridge + vivid gold top bars
    y_bk = -0.060
    y_fg = -0.068
    # Segment 1: top-right down-left to center-left elbow
    add_flat_bar(stone, (0.048, y_bk, 0.352), (-0.052, y_bk, 0.222), 0.032, 0.012, "bronze_metal", bevel=0.005)
    add_flat_bar(stone, (0.044, y_fg, 0.348), (-0.048, y_fg, 0.224), 0.025, 0.010, "bright_amber", bevel=0.005)
    # Segment 2: sharp horizontal-angled step right
    add_flat_bar(stone, (-0.054, y_bk, 0.224), (0.054, y_bk, 0.206), 0.028, 0.012, "bronze_metal", bevel=0.004)
    add_flat_bar(stone, (-0.048, y_fg, 0.224), (0.048, y_fg, 0.206), 0.022, 0.010, "volt_gold", bevel=0.004)
    # Segment 3: thick tapered lower spike down to bottom tip
    add_curved_ribbon(
        stone,
        [(0.046, y_bk, 0.210), (0.002, y_bk, 0.145), (-0.050, y_bk, 0.082)],
        [0.032, 0.022, 0.004],
        [0.014, 0.012, 0.005],
        "bronze_metal",
        segs=4,
    )
    add_curved_ribbon(
        stone,
        [(0.044, y_fg, 0.208), (0.002, y_fg, 0.145), (-0.046, y_fg, 0.086)],
        [0.025, 0.017, 0.003],
        [0.011, 0.010, 0.004],
        "bright_amber",
        segs=4,
    )
    # Flanking crystal spark pips
    stone.octa((-0.082, -0.060, 0.292), 0.016, 0.010, 0.024, "volt_gold")
    stone.octa((0.082, -0.060, 0.135), 0.016, 0.010, 0.024, "volt_gold")

    tilt_part(stone, 16.0, pivot=(0.0, 0.0, 0.05))
    finalize_part(stone, mats, col, seed=402)
    return item_id


# --------------------------------------------------------------------------------------
# 5. Leaf Stone
# --------------------------------------------------------------------------------------
def build_leaf_stone():
    item_id = "leaf_stone"
    pal = {
        "moss_rock": "#365314",
        "slate_rock": "#334155",
        "jade_crystal": "#15803d",
        "leaf_crystal": "#22c55e",
        "emerald_crystal": "#16a34a",
        "lime_vein": "#84cc16",
        "gold_metal": "#eab308",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials(f"Mat_{item_id}")

    cradle = core.Part("LeafCradle")
    add_rock_cradle(cradle, 0.142, 0.100, 0.062, "slate_rock", "moss_rock", seed=5)
    cradle.sphere((-0.095, -0.052, 0.052), 0.028, 0.024, 0.022, "moss_rock", segs=7, rings=4)
    cradle.sphere((0.098, -0.048, 0.048), 0.025, 0.022, 0.020, "moss_rock", segs=7, rings=4)
    finalize_part(cradle, mats, col, seed=501)

    stone = core.Part("LeafStone")
    # Teardrop jade-green crystal stone
    tear_xz = [
        (0.0, 0.052),
        (0.088, 0.082),
        (0.142, 0.155),
        (0.132, 0.238),
        (0.082, 0.318),
        (0.0, 0.398),
        (-0.082, 0.318),
        (-0.132, 0.238),
        (-0.142, 0.155),
        (-0.088, 0.082),
    ]
    add_poly_slab_xz(stone, tear_xz, 0.0, 0.082, "leaf_crystal", "jade_crystal", "emerald_crystal", bevel=0.28)
    inner_tear = [(x * 0.75, 0.210 + (z - 0.210) * 0.75) for x, z in tear_xz]
    add_poly_slab_xz(stone, inner_tear, -0.044, 0.016, "emerald_crystal", "jade_crystal", "jade_crystal", bevel=0.22)

    # Curled petiole stem at base
    add_curved_ribbon(
        stone,
        [(0.0, -0.054, 0.095), (-0.004, -0.058, 0.058), (0.014, -0.054, 0.032)],
        [0.014, 0.012, 0.009],
        [0.012, 0.010, 0.008],
        "gold_metal",
        segs=5,
    )

    # Sculpted central midrib spine
    add_curved_ribbon(
        stone,
        [(0.0, -0.056, 0.090), (0.0, -0.062, 0.185), (0.0, -0.060, 0.280), (0.0, -0.054, 0.365)],
        [0.016, 0.014, 0.011, 0.004],
        [0.012, 0.012, 0.009, 0.004],
        "gold_metal",
        segs=4,
    )

    # 3 pairs of angled V-shaped flanking leaf veins in lime/gold relief
    vein_levels = [
        (0.125, 0.098, 0.182, "lime_vein"),
        (0.188, 0.096, 0.248, "gold_metal"),
        (0.252, 0.068, 0.305, "lime_vein"),
    ]
    for z0, dx, z1, vpal in vein_levels:
        for side in (-1.0, 1.0):
            add_flat_bar(
                stone,
                (side * 0.008, -0.058, z0),
                (side * dx, -0.055, z1),
                0.010,
                0.008,
                vpal,
                bevel=0.003,
            )

    tilt_part(stone, 18.0, pivot=(0.0, 0.0, 0.05))
    finalize_part(stone, mats, col, seed=502)
    return item_id


# --------------------------------------------------------------------------------------
# 6. Moon Stone
# --------------------------------------------------------------------------------------
def build_moon_stone():
    item_id = "moon_stone"
    pal = {
        "meteor_rock": "#1e1b4b",
        "indigo_stone": "#312e81",
        "crater_slate": "#334155",
        "lavender_crystal": "#c4b5fd",
        "silver_metal": "#cbd5e1",
        "amethyst_crystal": "#a855f7",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials(f"Mat_{item_id}")

    cradle = core.Part("MoonCradle")
    add_rock_cradle(cradle, 0.146, 0.102, 0.064, "meteor_rock", "crater_slate", seed=6)
    cradle.octa((-0.112, -0.048, 0.056), 0.024, 0.020, 0.032, "indigo_stone")
    finalize_part(cradle, mats, col, seed=601)

    stone = core.Part("MoonStone")
    # Irregular 9-sided meteorite body
    met_pts = []
    for i in range(9):
        ang = -math.pi * 0.5 + 2.0 * math.pi * i / 9.0
        r_mod = 1.0 + 0.09 * math.sin(i * 2.7 + 0.5)
        met_pts.append((0.146 * r_mod * math.cos(ang), 0.215 + 0.172 * r_mod * math.sin(ang)))
    add_poly_slab_xz(stone, met_pts, 0.0, 0.088, "indigo_stone", "meteor_rock", "crater_slate", bevel=0.26)

    # Faceted crater dimples (raised rim rings + dark crater centers)
    craters = [
        (-0.085, -0.044, 0.305, 0.026),
        (0.082, -0.044, 0.285, 0.022),
        (-0.072, -0.044, 0.115, 0.024),
        (0.078, -0.044, 0.125, 0.020),
    ]
    for cx, cy, cz, cr in craters:
        items_common.add_torus_ring(stone, (cx, cy, cz), cr, 0.006, "crater_slate", major_segs=8, minor_segs=4, axis="Y")
        add_xz_bevel_disc(stone, (cx, cy + 0.004, cz), cr * 0.65, cr * 0.65, 0.008, "meteor_rock", "crater_slate", segs=8, bevel=0.002)

    # Carved raised pale-lavender / silver crescent moon across the front face
    c_pts = []
    c_w = []
    c_d = []
    n_arc = 11
    for i in range(n_arc):
        t = i / (n_arc - 1)
        # Arc from upper tip (+118 deg) through left (-180 deg) to lower tip (-118 deg)
        ang = math.radians(65.0 + 230.0 * t)
        rx_c = 0.078
        rz_c = 0.088
        cx_m = 0.006
        cz_m = 0.215
        c_pts.append((cx_m + rx_c * math.cos(ang), -0.056, cz_m + rz_c * math.sin(ang)))
        env = math.sin(t * math.pi)
        c_w.append(0.004 + 0.024 * (env ** 0.8))
        c_d.append(0.005 + 0.015 * (env ** 0.8))
    add_curved_ribbon(stone, c_pts, c_w, c_d, "lavender_crystal", segs=6)

    # 3 crisp 4-point micro star crystals beside & inside the crescent
    stars = [
        (0.032, -0.056, 0.228, 0.028, 0.011, "silver_metal"),
        (0.068, -0.054, 0.185, 0.018, 0.007, "amethyst_crystal"),
        (-0.008, -0.054, 0.268, 0.016, 0.006, "lavender_crystal"),
    ]
    for sx, sy, sz, ro, ri, spal in stars:
        items_common.add_star_crystal(stone, (sx, sy, sz), ro, ri, 0.016, 4, spal, "lavender_crystal", rot_euler=ROT_XZ_FACE)

    tilt_part(stone, 18.0, pivot=(0.0, 0.0, 0.05))
    finalize_part(stone, mats, col, seed=602)
    return item_id


# --------------------------------------------------------------------------------------
# 7. Joe-Link Cable
# --------------------------------------------------------------------------------------
def _add_gb_link_plug(part: core.Part, center: Vector, yaw_deg: float, pitch_deg: float) -> None:
    """Build a chunky beveled Gen-1 Game Boy link plug in a local sub-bmesh and merge into part."""
    sub = core.Part("TmpPlug")
    # Build plug along -Y (back at +Y, brass pin block at -Y)
    # Strain-relief collar (3 stepped bevel cylinders along Y)
    for k, (y0, y1, r) in enumerate([(0.055, 0.075, 0.026), (0.075, 0.095, 0.021), (0.095, 0.114, 0.016)]):
        add_xz_bevel_disc(sub, (0.0, (y0 + y1) * 0.5, 0.0), r, r * 0.86, y1 - y0, "cable_dark", "plug_slate", segs=8, bevel=0.003)

    # Chunky beveled rectangular plug body
    add_poly_slab_xz(
        sub,
        [(-0.036, -0.024), (0.036, -0.024), (0.040, 0.020), (-0.040, 0.020)],
        0.020,
        0.072,
        "plug_slate",
        "cable_dark",
        "cable_indigo",
        bevel=0.18,
    )
    # 4 raised grip ridges across top & bottom
    for ry in (0.004, 0.018, 0.032, 0.046):
        sub.box((0.0, ry, 0.023), 0.056, 0.008, 0.008, "cable_dark")
        sub.box((0.0, ry, -0.025), 0.052, 0.008, 0.008, "cable_dark")

    # Exposed metallic silver shroud & dark inner socket
    sub.box((0.0, -0.028, -0.002), 0.058, 0.028, 0.032, "silver_metal")
    sub.box((0.0, -0.036, -0.002), 0.044, 0.016, 0.022, "cable_dark")
    # 6 tiny brass contact pin blocks
    for row_z in (-0.007, 0.003):
        for col_x in (-0.013, 0.0, 0.013):
            sub.box((col_x, -0.044, row_z), 0.007, 0.012, 0.005, "brass_metal")

    rot = Euler((math.radians(pitch_deg), 0.0, math.radians(yaw_deg)), "XYZ").to_matrix().to_4x4()
    mat = Matrix.Translation(center) @ rot
    bmesh.ops.transform(sub.bm, matrix=mat, verts=sub.bm.verts)

    # Merge sub faces/verts into main part
    vmap = {}
    for v in sub.bm.verts:
        vmap[v] = part.vert(v.co)
    for f in sub.bm.faces:
        pal_key = core.PAL_KEYS[f[sub.pal]]
        part.face([vmap[v] for v in f.verts], pal_key)
    sub.bm.free()


def build_joe_link_cable():
    item_id = "joe_link_cable"
    pal = {
        "cable_indigo": "#4f46e5",
        "cable_dark": "#312e81",
        "plug_slate": "#475569",
        "hub_metal": "#94a3b8",
        "brass_metal": "#eab308",
        "silver_metal": "#cbd5e1",
        "accent_cyan": "#38bdf8",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials(f"Mat_{item_id}")

    cable = core.Part("JoeLinkCable")
    # Sweeping upright coiled indigo loop from left plug -> upper loop -> right plug
    pts_radii = [
        ((-0.154, -0.052, 0.086), 0.014, 0.014),
        ((-0.168, 0.025, 0.150), 0.014, 0.014),
        ((-0.118, 0.055, 0.278), 0.014, 0.014),
        ((0.0, 0.042, 0.342), 0.014, 0.014),
        ((0.115, 0.018, 0.272), 0.014, 0.014),
        ((0.095, 0.006, 0.148), 0.014, 0.014),
        ((0.0, 0.002, 0.165), 0.015, 0.015),
        ((-0.095, 0.006, 0.148), 0.014, 0.014),
        ((-0.108, 0.026, 0.054), 0.014, 0.014),
        ((0.0, 0.038, 0.026), 0.014, 0.014),
        ((0.112, 0.036, 0.052), 0.014, 0.014),
        ((0.172, 0.010, 0.092), 0.014, 0.014),
        ((0.154, -0.052, 0.086), 0.014, 0.014),
    ]
    cable.limb(pts_radii, "cable_indigo", segs=6, cap_start="cable_dark", cap_end="cable_dark", smooth_path=True)

    # Central metallic Joe-Link junction hub gripping the crossover at (0, 0.008, 0.165)
    hub_c = Vector((0.0, 0.008, 0.165))
    hub_oct = [
        (-0.044, 0.128),
        (0.044, 0.128),
        (0.062, 0.148),
        (0.062, 0.184),
        (0.044, 0.202),
        (-0.044, 0.202),
        (-0.062, 0.184),
        (-0.062, 0.148),
    ]
    add_poly_slab_xz(cable, hub_oct, hub_c.y, 0.048, "hub_metal", "plug_slate", "cable_indigo", bevel=0.22)
    cable.box((0.0, hub_c.y - 0.028, hub_c.z), 0.076, 0.012, 0.044, "cable_indigo")
    cable.box((0.0, hub_c.y - 0.035, hub_c.z), 0.034, 0.008, 0.030, "silver_metal")
    cable.octa((0.0, hub_c.y - 0.040, hub_c.z), 0.012, 0.006, 0.012, "accent_cyan")
    # Hub corner rivets
    for sx in (-0.042, 0.042):
        cable.octa((sx, hub_c.y - 0.026, hub_c.z + 0.018), 0.006, 0.005, 0.006, "brass_metal")
        cable.octa((sx, hub_c.y - 0.026, hub_c.z - 0.018), 0.006, 0.005, 0.006, "brass_metal")

    # Twin chunky beveled Gen-1 Game Boy link plugs angled forward-outward
    _add_gb_link_plug(cable, Vector((-0.122, -0.155, 0.068)), yaw_deg=18.0, pitch_deg=10.0)
    _add_gb_link_plug(cable, Vector((0.122, -0.155, 0.068)), yaw_deg=-18.0, pitch_deg=10.0)

    finalize_part(cable, mats, col, seed=701)
    return item_id


# --------------------------------------------------------------------------------------
# 8-20. Shared TM Sleeve + Optical Disc + 13 Bespoke 3D Move Emblems
# --------------------------------------------------------------------------------------
def build_tm_assembly(item_id: str, pal: dict[str, str], emblem_fn, seed: int) -> str:
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials(f"Mat_{item_id}")

    # Sleek beveled dark-slate display cradle foot at Z=0
    stand = core.Part(f"{item_id}_Stand")
    stand.box((0.0, 0.012, 0.014), 0.245, 0.095, 0.028, "slate_dark")
    stand.box((0.0, 0.044, 0.036), 0.195, 0.034, 0.044, "titanium_metal")
    finalize_part(stand, mats, col, seed=seed * 10 + 1)

    tm = core.Part(f"{item_id}_Body")
    # Optical data disc (centered at Z=0.252, r=0.116 -> rises above sleeve top Z=0.235)
    disc_c = Vector((0.0, 0.0, 0.252))
    add_xz_bevel_disc(tm, disc_c, 0.116, 0.116, 0.014, "disc_silver", "theme_accent", "disc_silver", segs=18, bevel=0.003)
    # Concentric data rings & outer theme color track band
    items_common.add_torus_ring(tm, disc_c + Vector((0.0, -0.007, 0.0)), 0.104, 0.004, "theme_main", major_segs=18, minor_segs=4, axis="Y")
    items_common.add_torus_ring(tm, disc_c + Vector((0.0, -0.007, 0.0)), 0.078, 0.003, "theme_accent", major_segs=16, minor_segs=4, axis="Y")
    # Silver spindle hub + knurled ring + dark spindle bore
    add_xz_bevel_disc(tm, disc_c + Vector((0.0, -0.004, 0.0)), 0.030, 0.030, 0.018, "titanium_metal", "disc_silver", segs=12, bevel=0.003)
    items_common.add_gear_or_knurl(tm, disc_c + Vector((0.0, -0.010, 0.0)), 0.015, 0.022, 0.008, 8, "disc_silver", rot_euler=ROT_XZ_FACE)
    add_xz_bevel_disc(tm, disc_c + Vector((0.0, -0.008, 0.0)), 0.011, 0.011, 0.020, "slate_dark", "slate_dark", segs=10, bevel=0.001)

    # Color-coded beveled protective sleeve (lower half, Z=0.020..0.238)
    sleeve_xz = [
        (-0.128, 0.022),
        (0.128, 0.022),
        (0.142, 0.044),
        (0.142, 0.214),
        (0.118, 0.242),
        (0.082, 0.242),
        (0.064, 0.222),
        (-0.064, 0.222),
        (-0.082, 0.242),
        (-0.124, 0.242),
        (-0.142, 0.214),
        (-0.142, 0.044),
    ]
    # Note: sleeve top has a central U-dip (concave), so build sleeve from 3 clean convex slabs!
    # Main sleeve body (Z=0.022..0.224)
    main_sleeve_xz = [
        (-0.126, 0.022),
        (0.126, 0.022),
        (0.140, 0.042),
        (0.140, 0.216),
        (0.124, 0.226),
        (-0.124, 0.226),
        (-0.140, 0.216),
        (-0.140, 0.042),
    ]
    add_poly_slab_xz(tm, main_sleeve_xz, 0.0, 0.036, "theme_main", "slate_dark", "theme_accent", bevel=0.18)
    # Left & right raised sleeve shoulder ears framing the disc
    add_poly_slab_xz(tm, [(-0.140, 0.216), (-0.072, 0.216), (-0.086, 0.252), (-0.126, 0.252)], 0.0, 0.036, "theme_main", "slate_dark", "theme_accent", bevel=0.16)
    add_poly_slab_xz(tm, [(0.072, 0.216), (0.140, 0.216), (0.126, 0.252), (0.086, 0.252)], 0.0, 0.036, "theme_main", "slate_dark", "theme_accent", bevel=0.16)

    # Left & right titanium metal spine rails + laser notch accent
    for side in (-1.0, 1.0):
        tm.box((side * 0.142, 0.0, 0.130), 0.014, 0.040, 0.188, "titanium_metal")
        for nz in (0.068, 0.115, 0.162):
            tm.box((side * 0.146, -0.008, nz), 0.008, 0.022, 0.014, "slate_dark")
    # Laser notch sensor pip on upper-right sleeve shoulder
    tm.box((0.106, -0.021, 0.236), 0.026, 0.008, 0.012, "disc_silver")

    # Recessed dark-slate emblem badge frame on front lower case
    badge_xz = [
        (-0.098, 0.044),
        (0.098, 0.044),
        (0.110, 0.062),
        (0.110, 0.182),
        (0.094, 0.198),
        (-0.094, 0.198),
        (-0.110, 0.182),
        (-0.110, 0.062),
    ]
    add_poly_slab_xz(tm, badge_xz, -0.021, 0.012, "slate_dark", "slate_dark", "titanium_metal", bevel=0.16)

    # Bespoke 3D move emblem centered at (0, -0.032, 0.120)
    emblem_fn(tm, Vector((0.0, -0.031, 0.120)))

    tilt_part(tm, 17.0, pivot=(0.0, 0.0, 0.03))
    finalize_part(tm, mats, col, seed=seed * 10 + 2)
    return item_id


# --- 13 Bespoke TM Move Emblems ---
def _emb_lotus_whip(p: core.Part, c: Vector):
    # 5-petal lotus crest + curled vine whip
    for ang_deg in (-56, -28, 0, 28, 56):
        ang = math.radians(ang_deg)
        tip = c + Vector((0.056 * math.sin(ang), -0.004, 0.054 * math.cos(ang) - 0.008))
        base = c + Vector((0.014 * math.sin(ang), 0.0, -0.012))
        add_curved_ribbon(p, [base, base.lerp(tip, 0.55) + Vector((0, -0.007, 0)), tip], [0.012, 0.017, 0.003], [0.007, 0.009, 0.003], "theme_accent", segs=4)
    p.octa(c + Vector((0.0, -0.008, -0.004)), 0.016, 0.010, 0.016, "emblem_gold")
    add_curved_ribbon(
        p,
        [c + Vector((-0.058, -0.005, -0.036)), c + Vector((0.0, -0.008, -0.044)), c + Vector((0.062, -0.005, -0.028))],
        [0.006, 0.008, 0.005],
        [0.006, 0.007, 0.005],
        "theme_main",
        segs=5,
    )


def _emb_volt_surge(p: core.Part, c: Vector):
    # Twin crossed/paired spark bolts flanking central electric diamond
    p.octa(c + Vector((0.0, -0.007, 0.0)), 0.018, 0.010, 0.022, "emblem_bright")
    for side in (-1.0, 1.0):
        add_flat_bar(p, c + Vector((side * 0.048, -0.005, 0.048)), c + Vector((side * 0.018, -0.007, 0.004)), 0.011, 0.007, "theme_main", bevel=0.002)
        add_flat_bar(p, c + Vector((side * 0.018, -0.007, 0.004)), c + Vector((side * 0.052, -0.006, -0.006)), 0.010, 0.007, "emblem_bright", bevel=0.002)
        add_flat_bar(p, c + Vector((side * 0.052, -0.006, -0.006)), c + Vector((side * 0.020, -0.005, -0.050)), 0.009, 0.007, "theme_main", bevel=0.002)


def _emb_draco_pulse(p: core.Part, c: Vector):
    # Dragon chevron brow crest + twin curved ivory fangs + indigo pulse diamond
    for side in (-1.0, 1.0):
        add_flat_bar(p, c + Vector((0.0, -0.007, 0.042)), c + Vector((side * 0.062, -0.005, 0.008)), 0.014, 0.008, "theme_main", bevel=0.003)
        add_curved_ribbon(
            p,
            [c + Vector((side * 0.048, -0.006, 0.005)), c + Vector((side * 0.044, -0.008, -0.026)), c + Vector((side * 0.024, -0.005, -0.052))],
            [0.011, 0.008, 0.002],
            [0.007, 0.006, 0.003],
            "emblem_fang",
            segs=4,
        )
    p.octa(c + Vector((0.0, -0.009, -0.012)), 0.022, 0.010, 0.026, "theme_accent")


def _emb_pay_day(p: core.Part, c: Vector):
    # Stamped gold Koban-style coin emblem
    add_xz_bevel_disc(p, c + Vector((0.0, -0.006, 0.0)), 0.048, 0.056, 0.014, "emblem_gold", "emblem_bronze", segs=14, bevel=0.004)
    items_common.add_torus_ring(p, c + Vector((0.0, -0.011, 0.0)), 0.042, 0.005, "emblem_bright", major_segs=14, minor_segs=4, axis="Y")
    p.box(c + Vector((0.0, -0.013, 0.0)), 0.016, 0.008, 0.044, "emblem_bronze")
    p.box(c + Vector((0.0, -0.014, 0.0)), 0.036, 0.006, 0.012, "emblem_bright")


def _emb_hyper_beam(p: core.Part, c: Vector):
    # Star-burst beam prism
    items_common.add_star_crystal(p, c + Vector((0.0, -0.007, 0.0)), 0.058, 0.022, 0.016, 6, "theme_main", "emblem_gold", rot_euler=ROT_XZ_FACE)
    p.octa(c + Vector((0.0, -0.012, 0.0)), 0.020, 0.010, 0.020, "emblem_gold")


def _emb_toxic(p: core.Part, c: Vector):
    # 3 bulbous poison droplets around toxic core ring + dripping fangs
    items_common.add_torus_ring(p, c + Vector((0.0, -0.006, 0.004)), 0.024, 0.006, "theme_accent", major_segs=12, minor_segs=4, axis="Y")
    for ox, oz, r in [(0.0, 0.034, 0.020), (-0.034, -0.018, 0.019), (0.034, -0.018, 0.019)]:
        add_xz_bevel_disc(p, c + Vector((ox, -0.007, oz)), r, r, 0.014, "theme_main", "theme_accent", segs=10, bevel=0.004)
    for ox in (-0.018, 0.018):
        p.cone(c + Vector((ox, -0.007, -0.032)), c + Vector((ox, -0.007, -0.058)), 0.008, "theme_accent", segs=5)


def _emb_bubble_beam(p: core.Part, c: Vector):
    # Triple bubble cluster with specular highlight facets
    for ox, oz, r, pal_b in [(-0.024, 0.018, 0.028, "theme_main"), (0.028, 0.004, 0.022, "theme_accent"), (-0.004, -0.030, 0.018, "emblem_ice")]:
        add_xz_bevel_disc(p, c + Vector((ox, -0.007, oz)), r, r, 0.015, pal_b, "theme_main", segs=12, bevel=0.005)
        p.octa(c + Vector((ox - r * 0.25, -0.013, oz + r * 0.25)), r * 0.28, 0.005, r * 0.28, "emblem_ice")


def _emb_mega_drain(p: core.Part, c: Vector):
    # Absorbing spiral leaf/orb
    add_xz_bevel_disc(p, c + Vector((0.0, -0.007, 0.0)), 0.024, 0.024, 0.015, "theme_accent", "theme_main", segs=10, bevel=0.004)
    for side in (-1.0, 1.0):
        add_curved_ribbon(
            p,
            [
                c + Vector((side * 0.056, -0.004, side * 0.022)),
                c + Vector((side * 0.032, -0.008, side * 0.048)),
                c + Vector((-side * 0.018, -0.009, side * 0.038)),
            ],
            [0.004, 0.013, 0.009],
            [0.004, 0.008, 0.006],
            "theme_main",
            segs=5,
        )


def _emb_thunderbolt(p: core.Part, c: Vector):
    # Thick heavy single bolt emblem
    add_flat_bar(p, c + Vector((0.028, -0.006, 0.054)), c + Vector((-0.030, -0.008, 0.004)), 0.022, 0.009, "emblem_bright", bevel=0.004)
    add_flat_bar(p, c + Vector((-0.032, -0.008, 0.004)), c + Vector((0.034, -0.008, -0.006)), 0.018, 0.009, "theme_main", bevel=0.004)
    add_curved_ribbon(
        p,
        [c + Vector((0.028, -0.008, -0.006)), c + Vector((0.0, -0.007, -0.032)), c + Vector((-0.028, -0.005, -0.056))],
        [0.021, 0.014, 0.003],
        [0.009, 0.008, 0.004],
        "emblem_bright",
        segs=4,
    )


def _emb_fissure(p: core.Part, c: Vector):
    # Split tectonic rock plates + jagged amber fault crystal spikes
    add_poly_slab_xz(p, [(-0.062, c.z - 0.044), (-0.016, c.z - 0.044), (-0.006, c.z + 0.038), (-0.058, c.z + 0.038)], c.y - 0.004, 0.012, "emblem_earth", "slate_dark", "theme_main", bevel=0.18)
    add_poly_slab_xz(p, [(0.016, c.z - 0.044), (0.062, c.z - 0.044), (0.058, c.z + 0.038), (0.006, c.z + 0.038)], c.y - 0.004, 0.012, "emblem_earth", "slate_dark", "theme_main", bevel=0.18)
    p.cone(c + Vector((0.0, -0.009, -0.022)), c + Vector((0.0, -0.012, 0.052)), 0.014, "theme_accent", segs=5)
    p.cone(c + Vector((-0.016, -0.008, -0.038)), c + Vector((-0.006, -0.010, 0.016)), 0.010, "theme_main", segs=5)


def _emb_bide(p: core.Part, c: Vector):
    # Armored shield crest with steel cross-rib & boss
    shield_xz = [
        (0.0, c.z - 0.052),
        (0.046, c.z - 0.022),
        (0.052, c.z + 0.034),
        (0.0, c.z + 0.048),
        (-0.052, c.z + 0.034),
        (-0.046, c.z - 0.022),
    ]
    add_poly_slab_xz(p, shield_xz, c.y - 0.005, 0.014, "theme_main", "slate_dark", "titanium_metal", bevel=0.22)
    p.box(c + Vector((0.0, -0.012, 0.002)), 0.016, 0.008, 0.072, "disc_silver")
    p.box(c + Vector((0.0, -0.012, 0.008)), 0.068, 0.008, 0.016, "disc_silver")
    p.octa(c + Vector((0.0, -0.015, 0.008)), 0.014, 0.008, 0.014, "emblem_gold")


def _emb_fire_blast(p: core.Part, c: Vector):
    # Five-point Dai (大) flame emblem!
    # Vertical center spike
    add_curved_ribbon(p, [c + Vector((0.0, -0.006, -0.012)), c + Vector((0.0, -0.009, 0.022)), c + Vector((0.0, -0.006, 0.058))], [0.015, 0.012, 0.003], [0.008, 0.008, 0.003], "theme_main", segs=4)
    # Horizontal flame arms (left & right)
    for side in (-1.0, 1.0):
        add_curved_ribbon(p, [c + Vector((0.0, -0.007, 0.012)), c + Vector((side * 0.034, -0.008, 0.014)), c + Vector((side * 0.064, -0.005, 0.020))], [0.013, 0.010, 0.003], [0.008, 0.007, 0.003], "theme_accent", segs=4)
        # Lower angled leg flames
        add_curved_ribbon(p, [c + Vector((0.0, -0.007, -0.004)), c + Vector((side * 0.026, -0.008, -0.028)), c + Vector((side * 0.052, -0.005, -0.054))], [0.014, 0.011, 0.003], [0.008, 0.007, 0.003], "emblem_crimson", segs=4)
    p.octa(c + Vector((0.0, -0.012, 0.008)), 0.016, 0.008, 0.016, "emblem_gold")


def _emb_psywave(p: core.Part, c: Vector):
    # Central psychic eye + 3 concentric curved wave crescents
    p.octa(c + Vector((0.0, -0.009, 0.006)), 0.022, 0.010, 0.016, "theme_accent")
    p.octa(c + Vector((0.0, -0.014, 0.006)), 0.008, 0.007, 0.012, "slate_dark")
    for k, (rad, z_off, pal_w) in enumerate([(0.038, -0.006, "theme_main"), (0.054, -0.012, "theme_accent"), (0.070, -0.018, "theme_main")]):
        pts = [c + Vector((rad * math.cos(math.radians(-155 + 130 * i / 6.0)), -0.006, z_off + rad * 0.65 * math.sin(math.radians(-155 + 130 * i / 6.0)))) for i in range(7)]
        ws = [0.003 + 0.006 * math.sin(math.pi * i / 6.0) for i in range(7)]
        add_curved_ribbon(p, pts, ws, ws, pal_w, segs=4)


TM_SPECS = [
    ("tm01_lotus_whip", "#22c55e", "#84cc16", {"emblem_gold": "#eab308"}, _emb_lotus_whip, 101),
    ("tm02_volt_surge", "#eab308", "#facc15", {"emblem_bright": "#fde047"}, _emb_volt_surge, 102),
    ("tm03_draco_pulse", "#6366f1", "#818cf8", {"emblem_fang": "#e2e8f0"}, _emb_draco_pulse, 103),
    ("tm04_pay_day", "#f59e0b", "#fbbf24", {"emblem_gold": "#fbbf24", "emblem_bright": "#fde047", "emblem_bronze": "#b45309"}, _emb_pay_day, 104),
    ("tm05_hyper_beam", "#e11d48", "#fb7185", {"emblem_gold": "#f59e0b"}, _emb_hyper_beam, 105),
    ("tm06_toxic", "#a21caf", "#d946ef", {}, _emb_toxic, 106),
    ("tm11_bubble_beam", "#0ea5e9", "#38bdf8", {"emblem_ice": "#7dd3fc"}, _emb_bubble_beam, 107),
    ("tm21_mega_drain", "#22c55e", "#10b981", {}, _emb_mega_drain, 108),
    ("tm24_thunderbolt", "#eab308", "#f59e0b", {"emblem_bright": "#facc15"}, _emb_thunderbolt, 109),
    ("tm27_fissure", "#b45309", "#f59e0b", {"emblem_earth": "#78350f"}, _emb_fissure, 110),
    ("tm34_bide", "#94a3b8", "#cbd5e1", {"emblem_gold": "#eab308"}, _emb_bide, 111),
    ("tm38_fire_blast", "#f97316", "#fb923c", {"emblem_crimson": "#dc2626", "emblem_gold": "#facc15"}, _emb_fire_blast, 112),
    ("tm46_psywave", "#ec4899", "#f472b6", {}, _emb_psywave, 113),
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
    return build_tm_assembly(item_id, pal, emb_fn, seed)


# --------------------------------------------------------------------------------------
# 21-25. Shared HM Armored Vault Case + 5 Bespoke 3D HM Badges
# --------------------------------------------------------------------------------------
def build_hm_assembly(item_id: str, pal: dict[str, str], badge_fn, seed: int) -> str:
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials(f"Mat_{item_id}")

    # Integrated lower armored foot bumper at Z=0
    foot = core.Part(f"{item_id}_Foot")
    foot.box((-0.105, 0.014, 0.022), 0.095, 0.105, 0.044, "titanium_dark")
    foot.box((0.105, 0.014, 0.022), 0.095, 0.105, 0.044, "titanium_dark")
    foot.box((0.0, 0.022, 0.018), 0.245, 0.088, 0.034, "gold_metal")
    finalize_part(foot, mats, col, seed=seed * 10 + 1)

    hm = core.Part(f"{item_id}_Vault")
    # Heavy titanium beveled armored cartridge/disc Vault Case (Z=0.024..0.356)
    case_xz = [
        (-0.145, 0.026),
        (0.145, 0.026),
        (0.168, 0.056),
        (0.168, 0.326),
        (0.142, 0.356),
        (-0.142, 0.356),
        (-0.168, 0.326),
        (-0.168, 0.056),
    ]
    add_poly_slab_xz(hm, case_xz, 0.0, 0.062, "titanium_metal", "titanium_dark", "titanium_dark", bevel=0.22)

    # Chunky side armor rib bumpers
    for side in (-1.0, 1.0):
        hm.box((side * 0.168, 0.0, 0.192), 0.020, 0.054, 0.235, "titanium_dark")
        hm.box((side * 0.174, -0.004, 0.192), 0.012, 0.038, 0.165, "theme_main")

    # Top grip handle / latch bar (Z=0.354..0.440)
    for side in (-1.0, 1.0):
        hm.box((side * 0.095, 0.0, 0.382), 0.034, 0.046, 0.056, "titanium_dark")
    hm.box((0.0, 0.0, 0.420), 0.226, 0.044, 0.032, "titanium_metal")
    items_common.add_gear_or_knurl(hm, (0.0, 0.0, 0.420), 0.020, 0.026, 0.068, 8, "gold_metal", rot_euler=(0.0, math.pi * 0.5, 0.0))

    # 4 corner hex rivets on front armor frame
    for rx in (-0.128, 0.128):
        for rz in (0.064, 0.314):
            add_xz_bevel_disc(hm, (rx, -0.033, rz), 0.015, 0.015, 0.012, "gold_metal", "gold_bronze", segs=6, bevel=0.003)

    # Upper gold viewport window showing the internal HM disc edge
    hm.box((0.0, -0.028, 0.308), 0.175, 0.016, 0.048, "gold_metal")
    hm.box((0.0, -0.033, 0.308), 0.145, 0.010, 0.030, "titanium_dark")
    add_xz_bevel_disc(hm, (0.0, -0.030, 0.296), 0.062, 0.022, 0.010, "silver_metal", "theme_main", segs=12, bevel=0.002)

    # Heavy gold octagonal lock bezel + dark recessed vault badge bay (centered at Z=0.172)
    bay_c = Vector((0.0, -0.032, 0.172))
    items_common.add_torus_ring(hm, bay_c, 0.102, 0.015, "gold_metal", major_segs=8, minor_segs=5, axis="Y")
    add_xz_bevel_disc(hm, bay_c + Vector((0.0, 0.004, 0.0)), 0.096, 0.096, 0.012, "titanium_dark", "gold_bronze", segs=8, bevel=0.003)

    # Prominent sculpted 3D HM badge
    badge_fn(hm, bay_c + Vector((0.0, -0.008, 0.0)))

    tilt_part(hm, 16.0, pivot=(0.0, 0.0, 0.03))
    finalize_part(hm, mats, col, seed=seed * 10 + 2)
    return item_id


def _hm_cut(p: core.Part, c: Vector):
    # Crossed silver-emerald slash blades
    for side in (-1.0, 1.0):
        add_curved_ribbon(
            p,
            [
                c + Vector((-side * 0.062, -0.004, -0.058)),
                c + Vector((0.0, -0.010, 0.0)),
                c + Vector((side * 0.064, -0.004, 0.062)),
            ],
            [0.010, 0.018, 0.003],
            [0.008, 0.010, 0.004],
            "silver_metal",
            segs=4,
        )
        add_flat_bar(p, c + Vector((-side * 0.054, -0.008, -0.050)), c + Vector((side * 0.048, -0.008, 0.046)), 0.006, 0.006, "theme_main", bevel=0.002)
    p.octa(c + Vector((0.0, -0.014, 0.0)), 0.018, 0.010, 0.018, "gold_metal")


def _hm_fly(p: core.Part, c: Vector):
    # Swept sky-blue aero wings spreading from central fuselage crest
    p.cone(c + Vector((0.0, -0.010, -0.036)), c + Vector((0.0, -0.012, 0.056)), 0.015, "silver_metal", segs=6)
    for side in (-1.0, 1.0):
        for k, (dz, w_reach, pal_w) in enumerate([(0.024, 0.082, "theme_main"), (0.0, 0.068, "theme_accent"), (-0.022, 0.050, "silver_metal")]):
            add_curved_ribbon(
                p,
                [
                    c + Vector((side * 0.010, -0.008, dz - 0.008)),
                    c + Vector((side * w_reach * 0.55, -0.010, dz + 0.012)),
                    c + Vector((side * w_reach, -0.004, dz + 0.026)),
                ],
                [0.014, 0.012, 0.003],
                [0.008, 0.007, 0.003],
                pal_w,
                segs=4,
            )


def _hm_surf(p: core.Part, c: Vector):
    # Curling ocean wave crest + foaming tips + wave base bar
    p.box(c + Vector((0.0, -0.006, -0.044)), 0.118, 0.014, 0.020, "theme_dark")
    add_curved_ribbon(
        p,
        [
            c + Vector((-0.060, -0.006, -0.030)),
            c + Vector((-0.038, -0.010, 0.032)),
            c + Vector((0.012, -0.012, 0.058)),
            c + Vector((0.058, -0.010, 0.038)),
            c + Vector((0.046, -0.008, 0.008)),
        ],
        [0.022, 0.026, 0.024, 0.016, 0.005],
        [0.012, 0.014, 0.014, 0.010, 0.005],
        "theme_main",
        segs=6,
    )
    for ox, oz in [(0.048, 0.022), (0.028, 0.052), (-0.012, 0.048)]:
        p.octa(c + Vector((ox, -0.014, oz)), 0.012, 0.008, 0.012, "foam_ice")


def _hm_strength(p: core.Part, c: Vector):
    # Heavy faceted cavern boulder gripped by power clamp bars
    b_pts = [
        (c.x - 0.048, c.z - 0.036),
        (c.x + 0.044, c.z - 0.044),
        (c.x + 0.056, c.z + 0.008),
        (c.x + 0.032, c.z + 0.050),
        (c.x - 0.028, c.z + 0.048),
        (c.x - 0.056, c.z + 0.004),
    ]
    add_poly_slab_xz(p, b_pts, c.y - 0.008, 0.032, "theme_main", "boulder_brown", "boulder_brown", bevel=0.30)
    p.octa(c + Vector((-0.012, -0.022, 0.012)), 0.022, 0.012, 0.020, "theme_accent")
    # Power grip clamp bars on left & right
    for side in (-1.0, 1.0):
        p.box(c + Vector((side * 0.058, -0.010, 0.0)), 0.018, 0.022, 0.072, "gold_metal")
        p.box(c + Vector((side * 0.052, -0.018, 0.024)), 0.026, 0.012, 0.014, "silver_metal")
        p.box(c + Vector((side * 0.052, -0.018, -0.024)), 0.026, 0.012, 0.014, "silver_metal")


def _hm_flash(p: core.Part, c: Vector):
    # 8-point golden sun-burst core (flat non-glowing)
    items_common.add_star_crystal(p, c + Vector((0.0, -0.009, 0.0)), 0.076, 0.036, 0.022, 8, "theme_main", "theme_accent", rot_euler=ROT_XZ_FACE)
    add_xz_bevel_disc(p, c + Vector((0.0, -0.015, 0.0)), 0.028, 0.028, 0.012, "theme_accent", "gold_metal", segs=8, bevel=0.003)


HM_SPECS = [
    ("hm01_cut", "#22c55e", "#16a34a", {}, _hm_cut, 201),
    ("hm02_fly", "#38bdf8", "#0ea5e9", {}, _hm_fly, 202),
    ("hm03_surf", "#0ea5e9", "#38bdf8", {"theme_dark": "#0369a1", "foam_ice": "#bae6fd"}, _hm_surf, 203),
    ("hm04_strength", "#d97706", "#f59e0b", {"boulder_brown": "#78350f"}, _hm_strength, 204),
    ("hm05_flash", "#facc15", "#eab308", {}, _hm_flash, 205),
]


def build_hm_by_spec(spec) -> str:
    item_id, c_main, c_acc, extra_pal, badge_fn, seed = spec
    pal = {
        "theme_main": c_main,
        "theme_accent": c_acc,
        "titanium_metal": "#64748b",
        "titanium_dark": "#334155",
        "gold_metal": "#eab308",
        "gold_bronze": "#a16207",
        "silver_metal": "#cbd5e1",
        **extra_pal,
    }
    return build_hm_assembly(item_id, pal, badge_fn, seed)


# --------------------------------------------------------------------------------------
# Batch build, export, render & contact sheet
# --------------------------------------------------------------------------------------
def build_all() -> None:
    items_common.ensure_item_dirs(TMP_DIR)

    builders = [
        build_joe_nugget,
        build_fire_stone,
        build_water_stone,
        build_thunder_stone,
        build_leaf_stone,
        build_moon_stone,
        build_joe_link_cable,
        *[lambda s=spec: build_tm_by_spec(s) for spec in TM_SPECS],
        *[lambda s=spec: build_hm_by_spec(s) for spec in HM_SPECS],
    ]

    panels = []
    for idx, fn in enumerate(builders, start=1):
        item_id = fn()
        _, _, ctr, size = items_common.compute_scene_bounds(core.OBJECTS)
        tris = sum(len(ob.data.polygons) for ob in core.OBJECTS if ob.type == "MESH")
        print(f"[{idx:02d}/25] {item_id}: {tris} tris, raw size=({size.x:.3f}, {size.y:.3f}, {size.z:.3f})")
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
