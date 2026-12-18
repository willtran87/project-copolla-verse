"""Build and export 10 overworld landmarks, vehicles & field obstacles in Blender 5.1.

Outputs:
  - public/models/props/<id>.glb
  - models/blend/props/<id>.blend
  - models/previews/extra_world_props.png
"""

from __future__ import annotations

import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, items_common  # noqa: E402

PROPS_OUT_DIR = os.path.join(core.PUBLIC_MODELS_DIR, "props")
PROPS_BLEND_DIR = os.path.join(core.BLEND_DIR, "props")


def _export_extra_prop(
    prop_id: str,
    tmp_dir: str,
    target_z: float,
    ortho_scale: float,
    azim: float = 34.0,
    elev: float = 20.0,
) -> np.ndarray:
    for d in (PROPS_OUT_DIR, PROPS_BLEND_DIR, core.PREVIEW_DIR, tmp_dir):
        os.makedirs(d, exist_ok=True)
    _, size = items_common.normalize_ground_and_center(core.OBJECTS, ground_z=0.0)
    blend_path = os.path.join(PROPS_BLEND_DIR, f"{prop_id}.blend")
    glb_path = os.path.join(PROPS_OUT_DIR, f"{prop_id}.glb")
    core.export_model(None, core.OBJECTS, blend_path, glb_path)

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

    world = bpy.data.worlds.new(f"EWProp_{prop_id}")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
        bg.inputs[1].default_value = 0.88
    scene.world = world

    sun_data = bpy.data.lights.new("EWPropSun", "SUN")
    sun_data.energy = 1.18
    sun = bpy.data.objects.new("EWPropSun", sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((0.42, 0.58, -0.70)).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("EWPropCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = max(ortho_scale, max(size.x, size.y, size.z) * 1.28)
    cam = bpy.data.objects.new("EWPropCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    a, e = math.radians(azim), math.radians(elev)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.location = Vector((0.0, 0.0, size.z * 0.48)) + d * 18.0
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    scene.render.resolution_x, scene.render.resolution_y = (280, 280)
    scene.render.resolution_percentage = 100

    tmp_png = os.path.abspath(os.path.join(tmp_dir, f"_tmp_{prop_id}.png"))
    scene.render.filepath = tmp_png
    bpy.ops.render.render(write_still=True)
    rgb, alpha = core._load_image_rgba(tmp_png)
    if os.path.exists(tmp_png):
        os.remove(tmp_png)

    for ob in (sun, cam):
        bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.lights.remove(sun_data)
    bpy.data.cameras.remove(cam_data)
    scene.world = None
    bpy.data.worlds.remove(world)

    backdrop = np.array([0.91, 0.94, 0.97], dtype=np.float32)
    comp = rgb * alpha[..., None] + backdrop * (1.0 - alpha[..., None])
    return items_common._draw_panel_border(comp)


# --------------------------------------------------------------------------------------
# 1. ss_anne (Luxury Vermilion Harbor Cruise Liner)
# --------------------------------------------------------------------------------------
def build_ss_anne(tmp_dir: str) -> np.ndarray:
    pal = {
        "hull_dark": "#1e293b",
        "keel_red": "#dc2626",
        "deck_white": "#f8fafc",
        "deck_trim": "#cbd5e1",
        "wood_deck": "#b45309",
        "glass_visor": "#38bdf8",
        "stack_red": "#ef4444",
        "stack_black": "#0f172a",
        "gold_metal": "#fbbf24",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_SSAnne")
    p = core.Part("SSAnne")

    # Lofted tapered ship hull (keel + upper hull + bow prow)
    rings = [
        [Vector((-2.6, 0.72, 0.0)), Vector((2.6, 0.72, 0.0)), Vector((3.2, 0.0, 0.0)), Vector((2.6, -0.72, 0.0)), Vector((-2.6, -0.72, 0.0)), Vector((-2.9, 0.0, 0.0))],
        [Vector((-2.8, 0.92, 0.55)), Vector((2.9, 0.92, 0.55)), Vector((3.9, 0.0, 0.60)), Vector((2.9, -0.92, 0.55)), Vector((-2.8, -0.92, 0.55)), Vector((-3.2, 0.0, 0.55))],
        [Vector((-2.9, 1.02, 1.25)), Vector((3.1, 1.02, 1.25)), Vector((4.4, 0.0, 1.38)), Vector((3.1, -1.02, 1.25)), Vector((-2.9, -1.02, 1.25)), Vector((-3.3, 0.0, 1.28))],
    ]
    p.loft(rings, lambda k, _i: "keel_red" if k == 0 else "hull_dark", closed=True, cap_start="keel_red", cap_end="wood_deck")

    # Passenger superstructure decks (2 tiers)
    p.box((-0.15, 0.0, 1.72), 4.6, 1.56, 0.85, "deck_white")
    p.box((-0.15, 0.0, 2.18), 4.75, 1.66, 0.12, "deck_trim")
    p.box((-0.05, 0.0, 2.55), 3.3, 1.25, 0.68, "deck_white")
    p.box((-0.05, 0.0, 2.92), 3.45, 1.34, 0.10, "deck_trim")
    # Captain's bridge
    p.box((1.05, 0.0, 3.28), 1.25, 1.08, 0.62, "deck_white")
    p.box((1.48, 0.0, 3.32), 0.44, 0.98, 0.28, "glass_visor")

    # Porthole & cabin windows along -Y / +Y sides
    for side in (-1.0, 1.0):
        for wx in (-2.0, -1.2, -0.4, 0.4, 1.2, 2.0):
            p.box((wx, side * 0.79, 1.72), 0.36, 0.05, 0.28, "glass_visor")
        for wx in (-1.2, -0.4, 0.4, 1.1):
            p.box((wx, side * 0.63, 2.55), 0.34, 0.05, 0.24, "glass_visor")

    # Twin angled smokestacks
    for sx in (-0.85, 0.15):
        p.cone((sx, 0.0, 2.95), (sx - 0.14, 0.0, 3.92), 0.28, "stack_red", segs=10, r_tip=0.23)
        p.cone((sx - 0.11, 0.0, 3.70), (sx - 0.15, 0.0, 3.98), 0.25, "stack_black", segs=10, r_tip=0.24)

    # Bow mast & golden stern crest
    p.cone((2.45, 0.0, 1.30), (2.45, 0.0, 3.10), 0.08, "gold_metal", segs=6, r_tip=0.04)
    p.box((2.45, 0.0, 2.55), 0.08, 0.95, 0.06, "gold_metal")

    core.finalize(p, mats, col, seed=801, faceted=True, jitter=0.015, shade_min=0.76)
    return _export_extra_prop("ss_anne", tmp_dir, target_z=1.8, ortho_scale=8.4)


# --------------------------------------------------------------------------------------
# 2. bike_mount (Cerulean Miracle Cycle)
# --------------------------------------------------------------------------------------
def build_bike_mount(tmp_dir: str) -> np.ndarray:
    pal = {
        "frame_gloss": "#dc2626",
        "frame_hi_gloss": "#f87171",
        "tire_matte": "#1e293b",
        "rim_metal": "#e2e8f0",
        "seat_matte": "#0f172a",
        "gold_metal": "#fbbf24",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_BikeMount")
    p = core.Part("BikeMount")

    r_wheel = 0.34
    # Front (-Y = +0.58 or -X/+X -> let's orient side-facing -Y, rolling along +X, or facing -Y)
    # Orient facing -Y (front wheel at -0.56 Y, rear wheel at +0.56 Y)
    for wy in (-0.56, 0.56):
        items_common.add_torus_ring(p, (0.0, wy, r_wheel), r_wheel - 0.045, 0.048, "tire_matte", major_segs=16, minor_segs=6, axis="X")
        items_common.add_torus_ring(p, (0.0, wy, r_wheel), r_wheel - 0.09, 0.016, "rim_metal", major_segs=14, minor_segs=5, axis="X")
        p.box((0.0, wy, r_wheel), 0.09, 0.04, 0.04, "rim_metal")
        for ang_deg in (0, 60, 120):
            p.box((0.0, wy, r_wheel), 0.016, r_wheel * 1.45, 0.016, "rim_metal", rot_euler=(math.radians(ang_deg), 0.0, 0.0))

    # Tubular diamond frame
    tubes = [
        ((0.0, 0.56, r_wheel), (0.0, 0.02, 0.32)),
        ((0.0, 0.02, 0.32), (0.0, 0.20, 0.80)),
        ((0.0, 0.20, 0.80), (0.0, 0.56, r_wheel)),
        ((0.0, 0.02, 0.32), (0.0, -0.34, 0.72)),
        ((0.0, 0.16, 0.74), (0.0, -0.36, 0.80)),
        ((0.0, -0.32, 0.84), (0.0, -0.56, r_wheel)),
    ]
    for a, b in tubes:
        p.limb([(Vector(a), 0.028, 0.028), (Vector(b), 0.028, 0.028)], "frame_gloss", segs=6, cap_start="frame_gloss", cap_end="frame_gloss")

    # Fork bridge + handlebars + headlamp
    p.limb([(Vector((0.0, -0.32, 0.80)), 0.024, 0.024), (Vector((0.0, -0.30, 1.00)), 0.022, 0.022)], "rim_metal", segs=6, cap_start="rim_metal", cap_end="rim_metal")
    p.box((0.0, -0.28, 1.01), 0.52, 0.036, 0.032, "rim_metal")
    for side in (-1.0, 1.0):
        p.box((side * 0.24, -0.24, 1.01), 0.12, 0.044, 0.044, "seat_matte")
    p.sphere((0.0, -0.38, 0.88), 0.048, 0.055, 0.048, "gold_metal", segs=8, rings=4)

    # Saddle & crankset
    p.limb([(Vector((0.0, 0.16, 0.74)), 0.022, 0.022), (Vector((0.0, 0.20, 0.90)), 0.020, 0.020)], "rim_metal", segs=6, cap_start="rim_metal", cap_end="rim_metal")
    p.box((0.0, 0.22, 0.92), 0.14, 0.26, 0.06, "seat_matte")
    items_common.add_bevel_cylinder(p, 0.28, 0.36, 0.08, "rim_metal", segs=8, bevel=0.008)

    core.finalize(p, mats, col, seed=802, faceted=True, jitter=0.012, shade_min=0.78)
    return _export_extra_prop("bike_mount", tmp_dir, target_z=0.52, ortho_scale=1.9, azim=52.0, elev=18.0)


# --------------------------------------------------------------------------------------
# 3. surf_mount (Aquatic Laprajoe-inspired Surf Shell Mount)
# --------------------------------------------------------------------------------------
def build_surf_mount(tmp_dir: str) -> np.ndarray:
    pal = {
        "board_crystal": "#0284c7",
        "board_hi_crystal": "#38bdf8",
        "belly_matte": "#fef3c7",
        "shell_matte": "#64748b",
        "shell_dk_matte": "#475569",
        "foam_crystal": "#e0f2fe",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_SurfMount")
    p = core.Part("SurfMount")

    # Streamlined surfboard hull facing -Y
    p.sphere((0.0, 0.0, 0.14), 0.62, 1.15, 0.14, "board_hi_crystal", segs=12, rings=5)
    p.sphere((0.0, 0.0, 0.09), 0.56, 1.05, 0.09, "belly_matte", segs=12, rings=4)
    # Gray spiked riding saddle shell
    p.sphere((0.0, 0.12, 0.30), 0.42, 0.52, 0.24, "shell_matte", segs=10, rings=5)
    for hx, hy, hz in ((0.0, -0.04, 0.52), (-0.18, 0.18, 0.46), (0.18, 0.18, 0.46), (0.0, 0.36, 0.44)):
        p.cone((hx, hy, hz - 0.06), (hx, hy, hz + 0.14), 0.10, "shell_dk_matte", segs=5)
    # Curved prow neck & front fins
    neck = [
        (Vector((0.0, -0.62, 0.22)), 0.16, 0.14),
        (Vector((0.0, -0.82, 0.52)), 0.13, 0.12),
        (Vector((0.0, -0.92, 0.80)), 0.14, 0.15),
    ]
    p.limb(neck, "board_crystal", segs=8, cap_start="board_crystal", cap_end="board_hi_crystal")
    for side in (-1.0, 1.0):
        pts = [
            Vector((side * 0.46, -0.25, 0.12)),
            Vector((side * 0.88, 0.15, 0.08)),
            Vector((side * 0.62, 0.48, 0.10)),
            Vector((side * 0.42, 0.20, 0.14)),
        ]
        p.bevel_plate(pts, Vector((0.0, 0.0, 0.07)), "board_hi_crystal", "board_crystal", "foam_crystal", bevel=0.20)

    core.finalize(p, mats, col, seed=803, faceted=True, jitter=0.015, shade_min=0.78)
    return _export_extra_prop("surf_mount", tmp_dir, target_z=0.40, ortho_scale=2.6)


# --------------------------------------------------------------------------------------
# 4. cut_bush (HM01 Cuttable Thorn Bush)
# --------------------------------------------------------------------------------------
def build_cut_bush(tmp_dir: str) -> np.ndarray:
    pal = {
        "bark_wood": "#5c3d28",
        "leaf_matte": "#15803d",
        "leaf_hi_matte": "#22c55e",
        "leaf_dk_matte": "#14532d",
        "thorn_wood": "#a16207",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_CutBush")
    p = core.Part("CutBush")

    p.cone((0.0, 0.0, 0.0), (0.0, 0.0, 0.45), 0.32, "bark_wood", segs=7, r_tip=0.20)
    lobes = [
        ((0.0, 0.0, 0.72), 0.68, 0.66, 0.56, "leaf_matte"),
        ((-0.44, -0.25, 0.55), 0.45, 0.42, 0.40, "leaf_dk_matte"),
        ((0.46, -0.22, 0.56), 0.46, 0.42, 0.40, "leaf_hi_matte"),
        ((0.0, -0.45, 0.52), 0.48, 0.40, 0.38, "leaf_hi_matte"),
        ((0.0, 0.42, 0.56), 0.48, 0.42, 0.40, "leaf_dk_matte"),
        ((0.0, 0.0, 1.10), 0.46, 0.44, 0.36, "leaf_hi_matte"),
    ]
    for ctr, rx, ry, rz, pal_k in lobes:
        p.sphere(ctr, rx, ry, rz, pal_k, segs=8, rings=5)

    # Brambly thorns poking out
    for i in range(8):
        ang = i * (2.0 * math.pi / 8.0)
        z_sp = 0.52 + (i % 2) * 0.24
        base = Vector((math.cos(ang) * 0.52, math.sin(ang) * 0.52, z_sp))
        tip = Vector((math.cos(ang) * 0.92, math.sin(ang) * 0.92, z_sp + 0.14))
        p.cone(base, tip, 0.06, "thorn_wood", segs=4)

    core.finalize(p, mats, col, seed=804, faceted=True, jitter=0.04, shade_min=0.72)
    return _export_extra_prop("cut_bush", tmp_dir, target_z=0.68, ortho_scale=2.1)


# --------------------------------------------------------------------------------------
# 5. strength_boulder (HM04 Heavy Pushable Boulder)
# --------------------------------------------------------------------------------------
def build_strength_boulder(tmp_dir: str) -> np.ndarray:
    pal = {
        "stone_matte": "#78716c",
        "stone_hi_matte": "#a8a29e",
        "stone_dk_matte": "#44403c",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_StrengthBoulder")
    p = core.Part("StrengthBoulder")

    p.sphere((0.0, 0.0, 0.68), 0.78, 0.76, 0.68, "stone_matte", segs=9, rings=5)
    p.sphere((-0.34, -0.32, 0.52), 0.42, 0.40, 0.40, "stone_hi_matte", segs=7, rings=4)
    p.sphere((0.36, 0.28, 0.48), 0.44, 0.42, 0.42, "stone_dk_matte", segs=7, rings=4)
    p.sphere((0.10, -0.10, 1.06), 0.46, 0.44, 0.28, "stone_hi_matte", segs=7, rings=3)

    core.finalize(p, mats, col, seed=805, faceted=True, jitter=0.055, shade_min=0.68)
    return _export_extra_prop("strength_boulder", tmp_dir, target_z=0.68, ortho_scale=2.0)


# --------------------------------------------------------------------------------------
# 6-10. Signature Town Landmarks (Pewter Museum, Celadon Dept, Silph HQ, Tower, Mansion)
# --------------------------------------------------------------------------------------
def build_pewter_museum(tmp_dir: str) -> np.ndarray:
    pal = {
        "limestone_matte": "#e7e5e4",
        "limestone_dk_matte": "#a8a29e",
        "roof_matte": "#475569",
        "gold_metal": "#fbbf24",
        "glass_visor": "#38bdf8",
        "step_matte": "#d6d3d1",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_PewterMuseum")
    p = core.Part("PewterMuseum")

    p.box((0.0, 0.0, 0.20), 6.2, 4.4, 0.40, "step_matte")
    p.box((0.0, -2.35, 0.12), 2.8, 0.65, 0.24, "limestone_dk_matte")
    p.box((0.0, 0.0, 1.75), 5.6, 3.8, 2.7, "limestone_matte")
    p.box((0.0, 0.0, 3.25), 5.9, 4.1, 0.35, "limestone_dk_matte")
    # Vaulted central fossil-hall glass dome
    p.sphere((0.0, 0.0, 3.38), 1.85, 1.55, 1.05, "glass_visor", segs=12, rings=5)
    # 4 Classical front columns (-Y)
    for cx in (-2.1, -0.95, 0.95, 2.1):
        items_common.add_bevel_cylinder(p, 0.40, 3.10, 0.24, "limestone_matte", segs=8, bevel=0.04, cx=cx, cy=-2.05)
    # Entrance archway & museum banner
    p.box((0.0, -1.92, 1.25), 1.35, 0.22, 1.65, "roof_matte")
    p.box((0.0, -1.96, 2.58), 2.6, 0.18, 0.50, "gold_metal")

    core.finalize(p, mats, col, seed=806, faceted=True, jitter=0.015, shade_min=0.76)
    return _export_extra_prop("pewter_museum", tmp_dir, target_z=2.1, ortho_scale=8.2)


def build_celadon_dept(tmp_dir: str) -> np.ndarray:
    pal = {
        "wall_matte": "#fef9c3",
        "trim_matte": "#84cc16",
        "roof_matte": "#15803d",
        "glass_visor": "#38bdf8",
        "sign_gloss": "#f97316",
        "door_metal": "#334155",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_CeladonDept")
    p = core.Part("CeladonDept")

    p.box((0.0, 0.0, 0.16), 6.2, 4.6, 0.32, "door_metal")
    p.box((0.0, 0.0, 2.95), 5.8, 4.2, 5.2, "wall_matte")
    # 4 banded retail floor trim + glass window rows
    for fl in (1.25, 2.45, 3.65, 4.85):
        p.box((0.0, 0.0, fl), 5.95, 4.35, 0.22, "trim_matte")
        if fl < 4.5:
            p.box((0.0, -2.12, fl + 0.52), 4.6, 0.08, 0.62, "glass_visor")
    # Rooftop parapet & plaza greenhouses
    p.box((0.0, 0.0, 5.68), 6.0, 4.4, 0.28, "roof_matte")
    p.box((-1.5, 0.0, 6.22), 1.4, 1.4, 0.85, "glass_visor")
    p.box((1.5, 0.0, 6.18), 1.2, 1.2, 0.78, "sign_gloss")
    # Entrance canopy & sign
    p.box((0.0, -2.42, 1.65), 2.6, 0.75, 0.22, "roof_matte")
    p.box((0.0, -2.16, 0.92), 1.6, 0.12, 1.28, "glass_visor")

    core.finalize(p, mats, col, seed=807, faceted=True, jitter=0.014, shade_min=0.76)
    return _export_extra_prop("celadon_dept", tmp_dir, target_z=3.2, ortho_scale=8.8)


def build_silph_co_hq(tmp_dir: str) -> np.ndarray:
    pal = {
        "steel_metal": "#475569",
        "steel_hi_metal": "#94a3b8",
        "glass_visor": "#0ea5e9",
        "glass_hi_visor": "#7dd3fc",
        "accent_gloss": "#dc2626",
        "gold_metal": "#fbbf24",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_SilphCoHQ")
    p = core.Part("SilphCoHQ")

    p.box((0.0, 0.0, 0.20), 6.0, 4.6, 0.40, "steel_metal")
    # Lower podium
    p.box((0.0, 0.0, 1.45), 5.4, 4.2, 2.1, "steel_hi_metal")
    # Tall sleek corporate tower shaft
    p.box((0.0, 0.0, 4.95), 4.2, 3.4, 5.2, "steel_metal")
    # Curtain glass facade columns (-Y)
    for gx in (-1.35, 0.0, 1.35):
        p.box((gx, -1.72, 4.95), 0.92, 0.08, 4.5, "glass_visor")
    for gz in (3.2, 4.3, 5.4, 6.5):
        p.box((0.0, 0.0, gz), 4.35, 3.55, 0.16, "steel_hi_metal")
    # Crown & communications spire
    p.box((0.0, 0.0, 7.75), 3.4, 2.8, 0.42, "accent_gloss")
    p.cone((0.0, 0.0, 7.95), (0.0, 0.0, 9.65), 0.24, "steel_hi_metal", segs=8, r_tip=0.05)
    p.box((0.0, -2.14, 1.15), 2.1, 0.14, 1.65, "glass_hi_visor")

    core.finalize(p, mats, col, seed=808, faceted=True, jitter=0.014, shade_min=0.76)
    return _export_extra_prop("silph_co_hq", tmp_dir, target_z=4.6, ortho_scale=11.0)


def build_copollamon_tower(tmp_dir: str) -> np.ndarray:
    pal = {
        "stone_matte": "#4c1d95",
        "stone_dk_matte": "#2e1065",
        "stone_hi_matte": "#7c3aed",
        "roof_matte": "#1e1b4b",
        "crystal_visor": "#c084fc",
        "gold_metal": "#fbbf24",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_CopollamonTower")
    p = core.Part("CopollamonTower")

    tiers = [
        (0.0, 4.8, 1.5),
        (1.6, 4.1, 1.4),
        (3.1, 3.4, 1.3),
        (4.5, 2.7, 1.2),
        (5.8, 2.0, 1.1),
    ]
    for z0, w, h in tiers:
        p.box((0.0, 0.0, z0 + h * 0.5), w, w, h, "stone_matte")
        # Pagoda flared eave roof overhang
        r0 = [
            Vector((-w * 0.58, -w * 0.58, z0 + h)),
            Vector((w * 0.58, -w * 0.58, z0 + h)),
            Vector((w * 0.58, w * 0.58, z0 + h)),
            Vector((-w * 0.58, w * 0.58, z0 + h)),
        ]
        r1 = [
            Vector((-w * 0.45, -w * 0.45, z0 + h + 0.35)),
            Vector((w * 0.45, -w * 0.45, z0 + h + 0.35)),
            Vector((w * 0.45, w * 0.45, z0 + h + 0.35)),
            Vector((-w * 0.45, w * 0.45, z0 + h + 0.35)),
        ]
        p.loft([r0, r1], "roof_matte", closed=True, cap_start="stone_dk_matte", cap_end="stone_dk_matte")
        p.box((0.0, -w * 0.51, z0 + h * 0.48), w * 0.36, 0.08, h * 0.48, "crystal_visor")

    # Tall amethyst finial spire on roof peak
    p.cone((0.0, 0.0, 7.20), (0.0, 0.0, 9.10), 0.32, "gold_metal", segs=8, r_tip=0.04)
    p.octa((0.0, 0.0, 9.25), 0.24, 0.24, 0.34, "crystal_visor")

    core.finalize(p, mats, col, seed=809, faceted=True, jitter=0.02, shade_min=0.72)
    return _export_extra_prop("copollamon_tower", tmp_dir, target_z=4.6, ortho_scale=10.8)


def build_copollamon_mansion(tmp_dir: str) -> np.ndarray:
    pal = {
        "wall_matte": "#57534e",
        "wall_dk_matte": "#292524",
        "roof_matte": "#7f1d1d",
        "trim_matte": "#a8a29e",
        "glass_visor": "#ef4444",
        "rubble_matte": "#44403c",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_CopollamonMansion")
    p = core.Part("CopollamonMansion")

    p.box((0.0, 0.0, 0.18), 6.4, 4.6, 0.36, "wall_dk_matte")
    # Main ruined center hall + west wing + scorched jagged east wing
    p.box((0.0, 0.0, 1.85), 3.2, 3.6, 3.0, "wall_matte")
    p.box((-2.2, 0.15, 1.65), 1.8, 3.0, 2.6, "wall_matte")
    p.box((2.15, 0.20, 1.25), 1.7, 2.8, 1.8, "wall_dk_matte")
    # Slanted crimson gables (west intact, east damaged)
    p.cone((0.0, 0.0, 3.35), (0.0, 0.0, 4.65), (2.3, 2.3), "roof_matte", segs=4)
    p.cone((-2.2, 0.15, 2.95), (-2.2, 0.15, 3.95), (1.35, 1.85), "roof_matte", segs=4)
    # Grand archway & tall Gothic windows
    p.box((0.0, -1.82, 1.15), 1.25, 0.14, 1.55, "wall_dk_matte")
    for wx in (-2.2, -0.95, 0.95, 2.15):
        p.box((wx, -1.55 if abs(wx) > 1.5 else -1.82, 1.95 if wx < 1.5 else 1.45), 0.56, 0.10, 0.92, "glass_visor")
    # Fallen cinder rubble outside east wing
    p.sphere((2.4, -1.65, 0.35), 0.62, 0.55, 0.38, "rubble_matte", segs=6, rings=3)
    p.sphere((-2.6, -1.70, 0.28), 0.45, 0.42, 0.30, "rubble_matte", segs=6, rings=3)

    core.finalize(p, mats, col, seed=810, faceted=True, jitter=0.032, shade_min=0.72)
    return _export_extra_prop("copollamon_mansion", tmp_dir, target_z=2.3, ortho_scale=8.6)


BUILDERS = [
    build_ss_anne,
    build_bike_mount,
    build_surf_mount,
    build_cut_bush,
    build_strength_boulder,
    build_pewter_museum,
    build_celadon_dept,
    build_silph_co_hq,
    build_copollamon_tower,
    build_copollamon_mansion,
]


def main() -> None:
    tmp_dir = os.path.join(core.PREVIEW_DIR, "_tmp_extra_world_props")
    os.makedirs(tmp_dir, exist_ok=True)
    panels = [builder(tmp_dir) for builder in BUILDERS]
    sheet_path = os.path.join(core.PREVIEW_DIR, "extra_world_props.png")
    items_common.save_contact_sheet(panels, sheet_path, cols=5)
    print(f"Finished building {len(panels)} extra overworld props & landmarks.")


if __name__ == "__main__":
    main()
