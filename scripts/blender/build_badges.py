"""Build and export 8 sculpted Kanto Gym Badges + 192x192 PNG studio icons in Blender 5.1.

Outputs:
  - public/models/badges/<badge_id>.glb (all 8)
  - public/models/badges/icons/<badge_id>.png (192x192 transparent RGBA icons)
  - models/blend/badges/<badge_id>.blend (all 8)
  - models/previews/badges.png (4x2 contact sheet)
"""

from __future__ import annotations

import math
import os
import sys

import bpy
import numpy as np
from mathutils import Euler, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, items_common  # noqa: E402

BADGES_GLB_DIR = os.path.join(core.PUBLIC_MODELS_DIR, "badges")
BADGES_ICON_DIR = os.path.join(BADGES_GLB_DIR, "icons")
BADGES_BLEND_DIR = os.path.join(core.BLEND_DIR, "badges")


def ensure_badge_dirs(tmp_dir: str) -> None:
    for d in (BADGES_GLB_DIR, BADGES_ICON_DIR, BADGES_BLEND_DIR, core.PREVIEW_DIR, tmp_dir):
        os.makedirs(d, exist_ok=True)


def add_back_clasp(part: core.Part, z_mid: float = 0.16, y_back: float = 0.036, width: float = 0.16) -> None:
    """Add a compact silver pin bar & twin clutch clasps on the +Y back face of a badge."""
    part.box(
        (0.0, y_back + 0.012, z_mid),
        width,
        0.014,
        0.018,
        "silver_dk_metal",
    )
    for side in (-1.0, 1.0):
        c = (side * width * 0.36, y_back + 0.022, z_mid)
        pts = [
            Vector((c[0] + 0.018 * math.cos(a), c[1] - 0.012, c[2] + 0.018 * math.sin(a)))
            for a in (i * 2.0 * math.pi / 8.0 for i in range(8))
        ]
        part.bevel_plate(pts, Vector((0.0, 0.024, 0.0)), "silver_metal", "silver_dk_metal", "silver_dk_metal", bevel=0.22)


def export_badge_and_render(
    badge_id: str,
    objects: list[bpy.types.Object],
    tmp_dir: str,
    azim: float = 16.0,
    elev: float = 12.0,
    icon_size: int = 192,
    panel_size: int = 260,
) -> np.ndarray:
    ensure_badge_dirs(tmp_dir)
    ctr, size = items_common.normalize_ground_and_center(objects, ground_z=0.0)
    blend_path = os.path.join(BADGES_BLEND_DIR, f"{badge_id}.blend")
    glb_path = os.path.join(BADGES_GLB_DIR, f"{badge_id}.glb")
    core.export_model(None, objects, blend_path, glb_path)

    scene = bpy.context.scene
    for engine in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT", "CYCLES"):
        try:
            scene.render.engine = engine
            break
        except TypeError:
            continue
    if scene.render.engine == "CYCLES":
        scene.cycles.samples = 16
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.film_transparent = True

    world = bpy.data.worlds.new(f"BadgeWorld_{badge_id}")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
        bg.inputs[1].default_value = 0.88
    scene.world = world

    sun_data = bpy.data.lights.new("BadgeKeySun", "SUN")
    sun_data.energy = 1.25
    sun = bpy.data.objects.new("BadgeKeySun", sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((0.35, 0.62, -0.70)).to_track_quat("-Z", "Y").to_euler()

    fill_data = bpy.data.lights.new("BadgeFillSun", "SUN")
    fill_data.energy = 0.50
    fill_sun = bpy.data.objects.new("BadgeFillSun", fill_data)
    scene.collection.objects.link(fill_sun)
    fill_sun.rotation_euler = Vector((-0.65, 0.55, -0.45)).to_track_quat("-Z", "Y").to_euler()

    rim_data = bpy.data.lights.new("BadgeRimSun", "SUN")
    rim_data.energy = 0.55
    rim_sun = bpy.data.objects.new("BadgeRimSun", rim_data)
    scene.collection.objects.link(rim_sun)
    rim_sun.rotation_euler = Vector((0.25, -0.80, -0.55)).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("BadgeCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = max(0.36, max(size.x, size.y, size.z) * 1.38)
    cam = bpy.data.objects.new("BadgeCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    a, e = math.radians(azim), math.radians(elev)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.location = ctr + d * 8.0
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()

    icon_abs = os.path.abspath(os.path.join(BADGES_ICON_DIR, f"{badge_id}.png"))
    scene.render.resolution_x = icon_size
    scene.render.resolution_y = icon_size
    scene.render.resolution_percentage = 100
    scene.render.filepath = icon_abs
    bpy.ops.render.render(write_still=True)

    tile_tmp = os.path.abspath(os.path.join(tmp_dir, f"_tmp_{badge_id}.png"))
    scene.render.resolution_x = panel_size
    scene.render.resolution_y = panel_size
    scene.render.filepath = tile_tmp
    bpy.ops.render.render(write_still=True)
    rgb, alpha = core._load_image_rgba(tile_tmp)
    if os.path.exists(tile_tmp):
        os.remove(tile_tmp)

    for ob in (sun, fill_sun, rim_sun, cam):
        bpy.data.objects.remove(ob, do_unlink=True)
    for lgt in (sun_data, fill_data, rim_data):
        bpy.data.lights.remove(lgt)
    bpy.data.cameras.remove(cam_data)
    scene.world = None
    bpy.data.worlds.remove(world)

    backdrop = np.array([0.91, 0.94, 0.97], dtype=np.float32)
    comp = rgb * alpha[..., None] + backdrop * (1.0 - alpha[..., None])
    return items_common._draw_panel_border(comp)


def _oct_ring_xz(cx: float, cz: float, rx: float, rz: float, y: float, segs: int = 8, rot_offset: float = 0.0) -> list[Vector]:
    return [
        Vector((
            cx + rx * math.cos(rot_offset + 2.0 * math.pi * i / segs),
            y,
            cz + rz * math.sin(rot_offset + 2.0 * math.pi * i / segs),
        ))
        for i in range(segs)
    ]


# --------------------------------------------------------------------------------------
# 1. Boulder Badge (Pewter Gym - Brock Joe)
# --------------------------------------------------------------------------------------
def build_boulder_badge(tmp_dir: str) -> np.ndarray:
    pal = {
        "silver_metal": "#d6d3d1",
        "silver_hi_metal": "#f5f5f4",
        "silver_dk_metal": "#78716c",
        "stone_scale": "#a8a29e",
        "stone_dark": "#57534e",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_BoulderBadge")
    p = core.Part("BoulderBadge")

    # Outer octagonal metallic bevel plate
    outer_pts = _oct_ring_xz(0.0, 0.16, 0.16, 0.16, 0.0, segs=8, rot_offset=math.pi / 8.0)
    p.bevel_plate(outer_pts, Vector((0.0, 0.044, 0.0)), "silver_metal", "silver_dk_metal", "silver_hi_metal", bevel=0.22)

    # Inner recessed metallic bezel + raised faceted rock relief
    mid_pts = _oct_ring_xz(0.0, 0.16, 0.125, 0.125, -0.014, segs=8, rot_offset=math.pi / 8.0)
    p.bevel_plate(mid_pts, Vector((0.0, 0.022, 0.0)), "stone_dark", "silver_dk_metal", "silver_dk_metal", bevel=0.18)

    # Raised central gemstone-rock octagon (pyramid bevel)
    front_top = _oct_ring_xz(0.0, 0.16, 0.070, 0.070, -0.040, segs=8, rot_offset=math.pi / 8.0)
    front_base = _oct_ring_xz(0.0, 0.16, 0.112, 0.112, -0.012, segs=8, rot_offset=math.pi / 8.0)
    p.loft([front_base, front_top], "stone_scale", closed=True, cap_start="stone_dark", cap_end="silver_hi_metal")

    add_back_clasp(p, z_mid=0.16, y_back=0.044, width=0.14)
    core.finalize(p, mats, col, seed=901, faceted=True, jitter=0.016, shade_min=0.78)
    return export_badge_and_render("boulder_badge", core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 2. Cascade Badge (Cerulean Gym - Misty Joe)
# --------------------------------------------------------------------------------------
def build_cascade_badge(tmp_dir: str) -> np.ndarray:
    pal = {
        "silver_metal": "#e2e8f0",
        "silver_dk_metal": "#94a3b8",
        "aqua_crystal": "#38bdf8",
        "aqua_hi_crystal": "#bae6fd",
        "aqua_deep_crystal": "#0284c7",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_CascadeBadge")
    p = core.Part("CascadeBadge")

    # Faceted teardrop outline in XZ plane
    def teardrop_pts(scale: float, y: float) -> list[Vector]:
        raw = [
            (0.00, 0.34),
            (-0.075, 0.23),
            (-0.125, 0.13),
            (-0.105, 0.045),
            (-0.050, 0.005),
            (0.00, -0.005),
            (0.050, 0.005),
            (0.105, 0.045),
            (0.125, 0.13),
            (0.075, 0.23),
        ]
        cz = 0.16
        return [Vector((x * scale, y, cz + (z - cz) * scale)) for x, z in raw]

    # Silver backing bezel plate
    p.bevel_plate(teardrop_pts(1.02, 0.004), Vector((0.0, 0.036, 0.0)), "silver_metal", "silver_dk_metal", "silver_metal", bevel=0.22)
    # Recessed inner bezel
    p.bevel_plate(teardrop_pts(0.84, -0.006), Vector((0.0, 0.018, 0.0)), "aqua_deep_crystal", "silver_dk_metal", "aqua_deep_crystal", bevel=0.18)

    # Faceted domed cerulean water drop center
    r0 = teardrop_pts(0.76, -0.010)
    r1 = teardrop_pts(0.48, -0.034)
    p.loft([r0, r1], "aqua_crystal", closed=True, cap_start="aqua_deep_crystal", cap_end="aqua_hi_crystal")

    # Highlight facet ridge near upper-left drop curve
    hi_pts = [Vector((-0.025, -0.038, 0.19)), Vector((-0.045, -0.032, 0.13)), Vector((-0.012, -0.040, 0.11))]
    p.bevel_plate(hi_pts, Vector((0.0, 0.012, 0.0)), "aqua_hi_crystal", "aqua_crystal", "aqua_crystal", bevel=0.15)

    add_back_clasp(p, z_mid=0.14, y_back=0.040, width=0.13)
    core.finalize(p, mats, col, seed=902, faceted=True, jitter=0.014, shade_min=0.80)
    return export_badge_and_render("cascade_badge", core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 3. Thunder Badge (Vermilion Gym - Lt. Surge Joe)
# --------------------------------------------------------------------------------------
def build_thunder_badge(tmp_dir: str) -> np.ndarray:
    pal = {
        "gold_metal": "#fbbf24",
        "gold_hi_metal": "#fef08a",
        "gold_dk_metal": "#b45309",
        "amber_crystal": "#f59e0b",
        "silver_dk_metal": "#94a3b8",
        "silver_metal": "#e2e8f0",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_ThunderBadge")
    p = core.Part("ThunderBadge")

    # 8-point sunburst star plate (rotated into XZ facing -Y)
    items_common.add_star_crystal(
        p,
        (0.0, -0.002, 0.165),
        r_outer=0.18,
        r_inner=0.095,
        thickness=0.044,
        points=8,
        pal="gold_metal",
        pal_core="gold_dk_metal",
        rot_euler=(math.pi * 0.5, 0.0, 0.0),
    )

    # Central raised octagonal amber medallion
    ring_pts = _oct_ring_xz(0.0, 0.165, 0.088, 0.088, -0.022, segs=8)
    p.bevel_plate(ring_pts, Vector((0.0, 0.024, 0.0)), "gold_hi_metal", "gold_dk_metal", "gold_dk_metal", bevel=0.22)
    core_pts = _oct_ring_xz(0.0, 0.165, 0.056, 0.056, -0.036, segs=8)
    p.bevel_plate(core_pts, Vector((0.0, 0.018, 0.0)), "amber_crystal", "gold_dk_metal", "gold_metal", bevel=0.20)

    add_back_clasp(p, z_mid=0.165, y_back=0.024, width=0.14)
    core.finalize(p, mats, col, seed=903, faceted=True, jitter=0.014, shade_min=0.80)
    return export_badge_and_render("thunder_badge", core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 4. Rainbow Badge (Celadon Gym - Erika Joe)
# --------------------------------------------------------------------------------------
def build_rainbow_badge(tmp_dir: str) -> np.ndarray:
    pal = {
        "gold_metal": "#fbbf24",
        "gold_dk_metal": "#b45309",
        "silver_metal": "#f1f5f9",
        "silver_dk_metal": "#94a3b8",
        "p0_crystal": "#ef4444",
        "p1_crystal": "#f97316",
        "p2_crystal": "#facc15",
        "p3_crystal": "#22c55e",
        "p4_crystal": "#06b6d4",
        "p5_crystal": "#3b82f6",
        "p6_crystal": "#a855f7",
        "p7_crystal": "#ec4899",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_RainbowBadge")
    p = core.Part("RainbowBadge")

    # Gold circular base backing disc
    base_ring = _oct_ring_xz(0.0, 0.165, 0.138, 0.138, 0.004, segs=16)
    p.bevel_plate(base_ring, Vector((0.0, 0.030, 0.0)), "gold_metal", "gold_dk_metal", "gold_dk_metal", bevel=0.18)

    # 8 rainbow flower petals radiating around center
    cz = 0.165
    petal_pals = [f"p{i}_crystal" for i in range(8)]
    for i in range(8):
        ang = math.pi * 0.5 - i * (2.0 * math.pi / 8.0)
        ca, sa = math.cos(ang), math.sin(ang)
        perp_x, perp_z = -sa, ca
        base_r = 0.062
        tip_r = 0.168
        w = 0.044
        pts = [
            Vector((ca * base_r + perp_x * (w * 0.55), -0.008, cz + sa * base_r + perp_z * (w * 0.55))),
            Vector((ca * ((base_r + tip_r) * 0.52) + perp_x * w, -0.012, cz + sa * ((base_r + tip_r) * 0.52) + perp_z * w)),
            Vector((ca * tip_r, -0.006, cz + sa * tip_r)),
            Vector((ca * ((base_r + tip_r) * 0.52) - perp_x * w, -0.012, cz + sa * ((base_r + tip_r) * 0.52) - perp_z * w)),
            Vector((ca * base_r - perp_x * (w * 0.55), -0.008, cz + sa * base_r - perp_z * (w * 0.55))),
        ]
        p.bevel_plate(pts, Vector((0.0, 0.022, 0.0)), petal_pals[i], "gold_dk_metal", "gold_metal", bevel=0.22)

    # Central raised golden flower stamen disc
    ctr_pts = _oct_ring_xz(0.0, cz, 0.064, 0.064, -0.028, segs=12)
    p.bevel_plate(ctr_pts, Vector((0.0, 0.032, 0.0)), "gold_metal", "gold_dk_metal", "gold_dk_metal", bevel=0.24)

    add_back_clasp(p, z_mid=cz, y_back=0.034, width=0.14)
    core.finalize(p, mats, col, seed=904, faceted=True, jitter=0.012, shade_min=0.80)
    return export_badge_and_render("rainbow_badge", core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 5. Soul Badge (Fuchsia Gym - Koga Joe)
# --------------------------------------------------------------------------------------
def build_soul_badge(tmp_dir: str) -> np.ndarray:
    pal = {
        "silver_metal": "#f1f5f9",
        "silver_dk_metal": "#94a3b8",
        "pink_crystal": "#ec4899",
        "pink_hi_crystal": "#f9a8d4",
        "pink_deep_crystal": "#be185d",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_SoulBadge")
    p = core.Part("SoulBadge")

    def heart_pts(scale: float, y: float) -> list[Vector]:
        raw = [
            (0.00, 0.00),
            (-0.075, 0.070),
            (-0.145, 0.165),
            (-0.148, 0.250),
            (-0.095, 0.310),
            (-0.032, 0.295),
            (0.00, 0.245),
            (0.032, 0.295),
            (0.095, 0.310),
            (0.148, 0.250),
            (0.145, 0.165),
            (0.075, 0.070),
        ]
        cz = 0.165
        return [Vector((x * scale, y, cz + (z - cz) * scale)) for x, z in raw]

    # Silver heart frame
    p.bevel_plate(heart_pts(1.04, 0.004), Vector((0.0, 0.036, 0.0)), "silver_metal", "silver_dk_metal", "silver_metal", bevel=0.22)
    # Recessed magenta heart inner plate
    p.bevel_plate(heart_pts(0.84, -0.012), Vector((0.0, 0.020, 0.0)), "pink_crystal", "pink_deep_crystal", "pink_deep_crystal", bevel=0.22)

    # Raised central glossy crest inside heart
    p.bevel_plate(heart_pts(0.46, -0.028), Vector((0.0, 0.018, 0.0)), "pink_hi_crystal", "pink_deep_crystal", "silver_metal", bevel=0.24)

    add_back_clasp(p, z_mid=0.175, y_back=0.040, width=0.14)
    core.finalize(p, mats, col, seed=905, faceted=True, jitter=0.014, shade_min=0.78)
    return export_badge_and_render("soul_badge", core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 6. Marsh Badge (Saffron Gym - Sabrina Joe)
# --------------------------------------------------------------------------------------
def build_marsh_badge(tmp_dir: str) -> np.ndarray:
    pal = {
        "gold_metal": "#fbbf24",
        "gold_hi_metal": "#fef08a",
        "gold_dk_metal": "#92400e",
        "amber_crystal": "#f59e0b",
        "silver_metal": "#e2e8f0",
        "silver_dk_metal": "#94a3b8",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_MarshBadge")
    p = core.Part("MarshBadge")

    cz = 0.165
    # Heavy outer golden disc
    outer = _oct_ring_xz(0.0, cz, 0.165, 0.165, 0.004, segs=16)
    p.bevel_plate(outer, Vector((0.0, 0.036, 0.0)), "gold_metal", "gold_dk_metal", "gold_hi_metal", bevel=0.22)

    # Concentric gold torus rings on front (-Y)
    items_common.add_torus_ring(p, (0.0, -0.008, cz), 0.142, 0.018, "gold_hi_metal", major_segs=16, minor_segs=6, axis="Y")
    items_common.add_torus_ring(p, (0.0, -0.018, cz), 0.095, 0.014, "gold_metal", major_segs=14, minor_segs=6, axis="Y")

    # Recessed inner amber-gold mirror & faceted center jewel
    inner = _oct_ring_xz(0.0, cz, 0.072, 0.072, -0.022, segs=12)
    p.bevel_plate(inner, Vector((0.0, 0.020, 0.0)), "amber_crystal", "gold_dk_metal", "gold_dk_metal", bevel=0.20)
    jewel = _oct_ring_xz(0.0, cz, 0.036, 0.036, -0.034, segs=8)
    p.bevel_plate(jewel, Vector((0.0, 0.014, 0.0)), "gold_hi_metal", "amber_crystal", "gold_metal", bevel=0.26)

    add_back_clasp(p, z_mid=cz, y_back=0.040, width=0.14)
    core.finalize(p, mats, col, seed=906, faceted=True, jitter=0.012, shade_min=0.80)
    return export_badge_and_render("marsh_badge", core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 7. Volcano Badge (Cinnabar Gym - Blaine Joe)
# --------------------------------------------------------------------------------------
def build_volcano_badge(tmp_dir: str) -> np.ndarray:
    pal = {
        "gold_metal": "#fbbf24",
        "gold_dk_metal": "#b45309",
        "crimson_crystal": "#dc2626",
        "flame_crystal": "#f97316",
        "core_crystal": "#fde047",
        "silver_metal": "#e2e8f0",
        "silver_dk_metal": "#94a3b8",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_VolcanoBadge")
    p = core.Part("VolcanoBadge")

    def flame_outer_pts(scale: float, y: float) -> list[Vector]:
        raw = [
            (0.00, 0.35),
            (-0.070, 0.24),
            (-0.132, 0.16),
            (-0.115, 0.065),
            (-0.055, 0.008),
            (0.00, -0.005),
            (0.055, 0.008),
            (0.115, 0.065),
            (0.132, 0.16),
            (0.070, 0.24),
        ]
        cz = 0.165
        return [Vector((x * scale, y, cz + (z - cz) * scale)) for x, z in raw]

    # Gold outer backing frame
    p.bevel_plate(flame_outer_pts(1.04, 0.004), Vector((0.0, 0.036, 0.0)), "gold_metal", "gold_dk_metal", "gold_metal", bevel=0.22)
    # Red flame enamel body
    p.bevel_plate(flame_outer_pts(0.84, -0.014), Vector((0.0, 0.022, 0.0)), "crimson_crystal", "gold_dk_metal", "gold_metal", bevel=0.20)
    # Inner orange/gold flame tongue
    inner_pts = [
        Vector((0.00, -0.028, 0.275)),
        Vector((-0.060, -0.024, 0.155)),
        Vector((-0.038, -0.024, 0.072)),
        Vector((0.00, -0.026, 0.052)),
        Vector((0.038, -0.024, 0.072)),
        Vector((0.060, -0.024, 0.155)),
    ]
    p.bevel_plate(inner_pts, Vector((0.0, 0.018, 0.0)), "core_crystal", "flame_crystal", "flame_crystal", bevel=0.22)

    add_back_clasp(p, z_mid=0.145, y_back=0.040, width=0.14)
    core.finalize(p, mats, col, seed=907, faceted=True, jitter=0.014, shade_min=0.78)
    return export_badge_and_render("volcano_badge", core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 8. Earth Badge (Viridian Gym - Giovanni Joe)
# --------------------------------------------------------------------------------------
def build_earth_badge(tmp_dir: str) -> np.ndarray:
    pal = {
        "gold_metal": "#fbbf24",
        "gold_dk_metal": "#92400e",
        "leaf_crystal": "#16a34a",
        "leaf_hi_crystal": "#4ade80",
        "leaf_dk_crystal": "#14532d",
        "silver_metal": "#e2e8f0",
        "silver_dk_metal": "#94a3b8",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_EarthBadge")
    p = core.Part("EarthBadge")

    # Classic Viridian leaf silhouette with notched sides in XZ facing -Y
    raw_leaf = [
        (0.00, 0.355),
        (-0.070, 0.280),
        (-0.055, 0.250),
        (-0.120, 0.205),
        (-0.088, 0.175),
        (-0.135, 0.120),
        (-0.078, 0.070),
        (-0.024, 0.042),
        (0.00, 0.030),
        (0.024, 0.042),
        (0.078, 0.070),
        (0.135, 0.120),
        (0.088, 0.175),
        (0.120, 0.205),
        (0.055, 0.250),
        (0.070, 0.280),
    ]
    cz = 0.175
    outer = [Vector((x * 1.04, 0.004, cz + (z - cz) * 1.04)) for x, z in raw_leaf]
    inner = [Vector((x * 0.85, -0.014, cz + (z - cz) * 0.85)) for x, z in raw_leaf]

    # Gold outer frame + emerald faceted leaf body
    p.bevel_plate(outer, Vector((0.0, 0.034, 0.0)), "gold_metal", "gold_dk_metal", "gold_metal", bevel=0.20)
    p.bevel_plate(inner, Vector((0.0, 0.020, 0.0)), "leaf_crystal", "leaf_dk_crystal", "gold_metal", bevel=0.20)

    # Central vertical golden stem + 2 pairs of angled leaf veins
    p.box((0.0, -0.016, 0.155), 0.022, 0.028, 0.24, "gold_metal")
    for side in (-1.0, 1.0):
        for zv in (0.12, 0.21):
            vein = [
                Vector((side * 0.010, -0.026, zv)),
                Vector((side * 0.068, -0.020, zv + 0.036)),
                Vector((side * 0.062, -0.020, zv + 0.052)),
                Vector((side * 0.010, -0.026, zv + 0.016)),
            ]
            p.bevel_plate(vein, Vector((0.0, 0.014, 0.0)), "leaf_hi_crystal", "gold_metal", "gold_metal", bevel=0.14)

    add_back_clasp(p, z_mid=0.175, y_back=0.038, width=0.13)
    core.finalize(p, mats, col, seed=908, faceted=True, jitter=0.012, shade_min=0.78)
    return export_badge_and_render("earth_badge", core.OBJECTS, tmp_dir)


BUILDERS = [
    build_boulder_badge,
    build_cascade_badge,
    build_thunder_badge,
    build_rainbow_badge,
    build_soul_badge,
    build_marsh_badge,
    build_volcano_badge,
    build_earth_badge,
]


def main() -> None:
    tmp_dir = os.path.join(core.PREVIEW_DIR, "_tmp_badges")
    ensure_badge_dirs(tmp_dir)
    panels = [builder(tmp_dir) for builder in BUILDERS]
    sheet_path = os.path.join(core.PREVIEW_DIR, "badges.png")
    items_common.save_contact_sheet(panels, sheet_path, cols=4)
    print(f"Finished building {len(panels)} Kanto Gym Badges.")


if __name__ == "__main__":
    main()
