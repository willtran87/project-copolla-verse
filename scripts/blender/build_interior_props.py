"""Build and export 8 iconic Kanto interior hero props in Blender 5.1.

Outputs:
  - public/models/props/<id>.glb
  - models/blend/props/<id>.blend
  - models/previews/interior_props.png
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


def _export_interior_prop(
    prop_id: str,
    tmp_dir: str,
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

    world = bpy.data.worlds.new(f"IProp_{prop_id}")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
        bg.inputs[1].default_value = 0.88
    scene.world = world

    sun_data = bpy.data.lights.new("IPropSun", "SUN")
    sun_data.energy = 1.20
    sun = bpy.data.objects.new("IPropSun", sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((0.40, 0.60, -0.70)).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("IPropCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = max(ortho_scale, max(size.x, size.y, size.z) * 1.32)
    cam = bpy.data.objects.new("IPropCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    a, e = math.radians(azim), math.radians(elev)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.location = Vector((0.0, 0.0, size.z * 0.48)) + d * 12.0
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
# 1. healing_machine (Joe-Center 6-Ball Recovery Machine)
# --------------------------------------------------------------------------------------
def build_healing_machine(tmp_dir: str) -> np.ndarray:
    pal = {
        "cabinet_gloss": "#f8fafc",
        "coral_gloss": "#ef4444",
        "tray_metal": "#cbd5e1",
        "steel_dk_metal": "#334155",
        "ball_red_gloss": "#dc2626",
        "ball_white_gloss": "#ffffff",
        "screen_crystal": "#22d3ee",
        "gold_metal": "#fbbf24",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_HealingMachine")
    p = core.Part("HealingMachine")

    p.box((0.0, 0.0, 0.48), 1.38, 0.92, 0.96, "cabinet_gloss")
    p.box((0.0, -0.44, 0.52), 1.24, 0.06, 0.22, "coral_gloss")
    p.box((0.0, 0.0, 0.98), 1.44, 0.98, 0.08, "coral_gloss")
    # Angled 6-slot tray
    p.box((0.0, -0.05, 1.05), 1.06, 0.68, 0.08, "tray_metal")
    # Raised vertical telemetry monitor behind tray
    p.box((0.0, 0.36, 1.32), 0.98, 0.16, 0.56, "cabinet_gloss")
    p.box((0.0, 0.27, 1.34), 0.78, 0.04, 0.38, "screen_crystal")
    # 6 seated Joeballs in 2x3 grid
    for row_y in (-0.18, 0.06):
        for col_x in (-0.28, 0.0, 0.28):
            p.sphere((col_x, row_y, 1.16), 0.10, 0.10, 0.10, "ball_red_gloss", segs=10, rings=5)
            p.sphere((col_x, row_y, 1.12), 0.098, 0.098, 0.06, "ball_white_gloss", segs=10, rings=4)
            items_common.add_torus_ring(p, (col_x, row_y, 1.155), 0.098, 0.014, "steel_dk_metal", major_segs=10, minor_segs=4, axis="Z")
            p.sphere((col_x, row_y - 0.096, 1.155), 0.026, 0.014, 0.026, "gold_metal", segs=6, rings=3)

    core.finalize(p, mats, col, seed=851, faceted=True, jitter=0.012, shade_min=0.78)
    return _export_interior_prop("healing_machine", tmp_dir, ortho_scale=2.6)


# --------------------------------------------------------------------------------------
# 2. pc_terminal (Copolla PC Storage Kiosk)
# --------------------------------------------------------------------------------------
def build_pc_terminal(tmp_dir: str) -> np.ndarray:
    pal = {
        "steel_metal": "#cbd5e1",
        "steel_dk_metal": "#475569",
        "navy_gloss": "#1d4ed8",
        "screen_crystal": "#38bdf8",
        "key_matte": "#f8fafc",
        "led_crystal": "#4ade80",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_PcTerminal")
    p = core.Part("PcTerminal")

    p.box((0.0, 0.0, 0.45), 1.12, 0.78, 0.90, "steel_metal")
    p.box((0.0, -0.37, 0.48), 0.92, 0.06, 0.65, "steel_dk_metal")
    p.box((0.0, -0.44, 0.88), 1.18, 0.34, 0.08, "navy_gloss")
    p.box((0.0, -0.44, 0.93), 0.72, 0.22, 0.04, "key_matte")
    # CRT monitor hood
    p.box((0.0, 0.04, 1.24), 0.98, 0.68, 0.74, "steel_metal")
    p.box((0.0, -0.31, 1.25), 0.76, 0.06, 0.52, "screen_crystal")
    p.sphere((0.36, -0.31, 0.96), 0.025, 0.015, 0.025, "led_crystal", segs=6, rings=3)

    core.finalize(p, mats, col, seed=852, faceted=True, jitter=0.012, shade_min=0.78)
    return _export_interior_prop("pc_terminal", tmp_dir, ortho_scale=2.4)


# --------------------------------------------------------------------------------------
# 3. slot_machine (Celadon Game Corner Arcade Slot Machine)
# --------------------------------------------------------------------------------------
def build_slot_machine(tmp_dir: str) -> np.ndarray:
    pal = {
        "cab_gloss": "#dc2626",
        "cab_dk": "#7f1d1d",
        "chrome_metal": "#e2e8f0",
        "gold_metal": "#fbbf24",
        "screen_gloss": "#f8fafc",
        "reel_crystal": "#38bdf8",
        "reel_gold_crystal": "#facc15",
        "dark_metal": "#1e293b",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_SlotMachine")
    p = core.Part("SlotMachine")

    p.box((0.0, 0.0, 0.44), 0.94, 0.84, 0.88, "cab_dk")
    p.box((0.0, 0.06, 1.22), 0.90, 0.68, 0.82, "cab_gloss")
    # Chrome coin hopper lip & stool pedestal
    p.box((0.0, -0.40, 0.68), 0.78, 0.24, 0.14, "chrome_metal")
    p.box((0.0, -0.28, 1.16), 0.74, 0.06, 0.44, "screen_gloss")
    # 3 spinning drum reels
    for rx, rpal in ((-0.21, "reel_gold_crystal"), (0.0, "cab_gloss"), (0.21, "reel_crystal")):
        p.box((rx, -0.29, 1.16), 0.15, 0.14, 0.30, rpal)
    # Crown jackpot topper
    p.box((0.0, 0.02, 1.72), 0.82, 0.48, 0.22, "gold_metal")
    # Right (+X) lever arm & crimson knob
    p.box((0.50, -0.02, 1.06), 0.14, 0.14, 0.14, "chrome_metal")
    p.limb([(Vector((0.56, -0.02, 1.06)), 0.024, 0.024), (Vector((0.64, -0.14, 1.48)), 0.020, 0.020)], "chrome_metal", segs=6, cap_start="chrome_metal", cap_end="chrome_metal")
    p.sphere((0.64, -0.14, 1.52), 0.072, 0.072, 0.072, "cab_gloss", segs=10, rings=5)

    core.finalize(p, mats, col, seed=853, faceted=True, jitter=0.012, shade_min=0.78)
    return _export_interior_prop("slot_machine", tmp_dir, ortho_scale=2.5)


# --------------------------------------------------------------------------------------
# 4. gym_statue (Gym Hall Victory Statue)
# --------------------------------------------------------------------------------------
def build_gym_statue(tmp_dir: str) -> np.ndarray:
    pal = {
        "marble_matte": "#cbd5e1",
        "marble_dk_matte": "#64748b",
        "marble_hi_matte": "#f1f5f9",
        "gold_metal": "#fbbf24",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_GymStatue")
    p = core.Part("GymStatue")

    p.box((0.0, 0.0, 0.12), 1.08, 1.08, 0.24, "marble_dk_matte")
    p.box((0.0, 0.0, 0.62), 0.84, 0.84, 0.82, "marble_matte")
    p.box((0.0, 0.0, 1.08), 0.96, 0.96, 0.12, "marble_hi_matte")
    # Golden Gym Leader plaque on front
    p.box((0.0, -0.44, 0.62), 0.54, 0.06, 0.36, "gold_metal")
    # Sculpted Rhydon/dragonoid stone champion guardian crest atop pedestal
    p.cone((0.0, 0.0, 1.12), (0.0, 0.0, 1.78), 0.36, "marble_hi_matte", segs=8, r_tip=0.22)
    p.sphere((0.0, -0.04, 1.88), 0.24, 0.26, 0.24, "marble_hi_matte", segs=10, rings=5)
    p.cone((0.0, -0.22, 1.94), (0.0, -0.46, 2.24), 0.08, "gold_metal", segs=6)
    for side in (-1.0, 1.0):
        pts = [
            Vector((side * 0.20, 0.04, 1.38)),
            Vector((side * 0.52, 0.18, 1.84)),
            Vector((side * 0.36, 0.22, 2.04)),
            Vector((side * 0.16, 0.08, 1.66)),
        ]
        p.bevel_plate(pts, Vector((0.0, 0.08, 0.0)), "marble_matte", "marble_dk_matte", "marble_dk_matte", bevel=0.18)

    core.finalize(p, mats, col, seed=854, faceted=True, jitter=0.015, shade_min=0.76)
    return _export_interior_prop("gym_statue", tmp_dir, ortho_scale=2.9)


# --------------------------------------------------------------------------------------
# 5. mewtwo_statue (Copollamon Mansion Secret Switch Statue)
# --------------------------------------------------------------------------------------
def build_mewtwo_statue(tmp_dir: str) -> np.ndarray:
    pal = {
        "obsidian_matte": "#334155",
        "obsidian_dk_matte": "#1e293b",
        "lilac_matte": "#c4b5fd",
        "purple_crystal": "#9333ea",
        "switch_crystal": "#ef4444",
        "silver_metal": "#cbd5e1",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_MewtwoStatue")
    p = core.Part("MewtwoStatue")

    p.box((0.0, 0.0, 0.14), 1.12, 1.12, 0.28, "obsidian_dk_matte")
    p.box((0.0, 0.0, 0.66), 0.88, 0.88, 0.84, "obsidian_matte")
    # Secret switch panel + red crystal toggle button on front (-Y)
    p.box((0.0, -0.46, 0.68), 0.42, 0.08, 0.42, "silver_metal")
    p.sphere((0.0, -0.51, 0.68), 0.11, 0.07, 0.11, "switch_crystal", segs=8, rings=4)

    # Stylized psychic figure + curving tail atop plinth
    p.cone((0.0, 0.0, 1.08), (0.0, 0.0, 1.78), 0.30, "lilac_matte", segs=10, r_tip=0.16)
    p.sphere((0.0, 0.0, 1.92), 0.20, 0.22, 0.22, "lilac_matte", segs=10, rings=5)
    for side in (-1.0, 1.0):
        p.cone((side * 0.12, 0.04, 2.08), (side * 0.22, 0.10, 2.34), 0.06, "lilac_matte", segs=6)
    items_common.add_torus_ring(p, (0.0, 0.06, 1.92), 0.34, 0.028, "purple_crystal", major_segs=14, minor_segs=5, axis="Y")

    core.finalize(p, mats, col, seed=855, faceted=True, jitter=0.014, shade_min=0.76)
    return _export_interior_prop("mewtwo_statue", tmp_dir, ortho_scale=3.0)


# --------------------------------------------------------------------------------------
# 6. starter_table (Prof. Joe's Lab 3-Starter Display Table)
# --------------------------------------------------------------------------------------
def build_starter_table(tmp_dir: str) -> np.ndarray:
    pal = {
        "table_wood": "#c08457",
        "table_dk_wood": "#7c2d12",
        "chrome_metal": "#e2e8f0",
        "dark_metal": "#1e293b",
        "grass_gloss": "#22c55e",
        "fire_gloss": "#ef4444",
        "water_gloss": "#38bdf8",
        "white_gloss": "#f8fafc",
        "gold_metal": "#fbbf24",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_StarterTable")
    p = core.Part("StarterTable")

    # Scientific oak/steel table top & 4 legs
    for lx in (-1.05, 1.05):
        for ly in (-0.42, 0.42):
            items_common.add_bevel_cylinder(p, 0.0, 0.86, 0.065, "chrome_metal", segs=8, bevel=0.008, cx=lx, cy=ly)
    p.box((0.0, 0.0, 0.88), 2.46, 1.12, 0.12, "table_wood")
    p.box((0.0, 0.0, 0.82), 2.38, 1.04, 0.08, "table_dk_wood")

    # 3 Starter Joeballs seated on metallic starter cradles
    for bx, bpal in ((-0.72, "grass_gloss"), (0.0, "fire_gloss"), (0.72, "water_gloss")):
        items_common.add_bevel_cylinder(p, 0.94, 1.00, 0.22, "chrome_metal", segs=10, bevel=0.012, cx=bx, cy=0.0)
        p.sphere((bx, 0.0, 1.16), 0.16, 0.16, 0.16, bpal, segs=12, rings=6)
        p.sphere((bx, 0.0, 1.09), 0.155, 0.155, 0.09, "white_gloss", segs=12, rings=4)
        items_common.add_torus_ring(p, (bx, 0.0, 1.155), 0.158, 0.018, "dark_metal", major_segs=14, minor_segs=5, axis="Z")
        p.sphere((bx, -0.158, 1.155), 0.036, 0.018, 0.036, "gold_metal", segs=8, rings=4)

    core.finalize(p, mats, col, seed=856, faceted=True, jitter=0.012, shade_min=0.78)
    return _export_interior_prop("starter_table", tmp_dir, ortho_scale=3.2)


# --------------------------------------------------------------------------------------
# 7. warp_pad (Silph Co. / Saffron Gym Teleport Pad)
# --------------------------------------------------------------------------------------
def build_warp_pad(tmp_dir: str) -> np.ndarray:
    pal = {
        "steel_metal": "#64748b",
        "steel_dk_metal": "#1e293b",
        "ring_crystal": "#38bdf8",
        "core_crystal": "#c084fc",
        "gold_metal": "#fbbf24",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_WarpPad")
    p = core.Part("WarpPad")

    items_common.add_bevel_cylinder(p, 0.0, 0.08, 0.78, "steel_dk_metal", segs=8, bevel=0.018)
    items_common.add_bevel_cylinder(p, 0.07, 0.13, 0.66, "steel_metal", segs=8, bevel=0.014)
    items_common.add_torus_ring(p, (0.0, 0.0, 0.145), 0.56, 0.028, "ring_crystal", major_segs=16, minor_segs=6, axis="Z")
    items_common.add_bevel_cylinder(p, 0.11, 0.16, 0.42, "core_crystal", segs=12, bevel=0.010)
    for i in range(4):
        ang = math.pi * 0.25 + i * math.pi * 0.5
        p.box((math.cos(ang) * 0.64, math.sin(ang) * 0.64, 0.13), 0.10, 0.10, 0.08, "gold_metal")

    core.finalize(p, mats, col, seed=857, faceted=True, jitter=0.012, shade_min=0.78)
    return _export_interior_prop("warp_pad", tmp_dir, ortho_scale=2.2, elev=28.0)


# --------------------------------------------------------------------------------------
# 8. snes_tv (Player's Bedroom Retro TV & SNES Console)
# --------------------------------------------------------------------------------------
def build_snes_tv(tmp_dir: str) -> np.ndarray:
    pal = {
        "stand_wood": "#92400e",
        "tv_matte": "#1e293b",
        "screen_crystal": "#38bdf8",
        "snes_gloss": "#cbd5e1",
        "snes_purple_gloss": "#7c3aed",
        "chrome_metal": "#e2e8f0",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_SnesTV")
    p = core.Part("SnesTV")

    # TV cabinet stand
    p.box((0.0, 0.05, 0.28), 1.34, 0.72, 0.56, "stand_wood")
    # Classic CRT TV box on top
    p.box((0.0, 0.08, 0.86), 1.06, 0.62, 0.64, "tv_matte")
    p.box((-0.08, -0.24, 0.87), 0.74, 0.05, 0.48, "screen_crystal")
    for side in (-1.0, 1.0):
        p.limb([(Vector((0.0, 0.10, 1.18)), 0.016, 0.016), (Vector((side * 0.34, 0.14, 1.54)), 0.010, 0.010)], "chrome_metal", segs=6, cap_start="chrome_metal", cap_end="chrome_metal")
    # SNES console & front controller sitting on floor rug in front (-Y)
    p.box((0.0, -0.58, 0.06), 0.48, 0.40, 0.12, "snes_gloss")
    p.box((0.0, -0.58, 0.13), 0.24, 0.14, 0.04, "snes_purple_gloss")
    p.box((0.0, -0.88, 0.03), 0.28, 0.12, 0.04, "snes_gloss")

    core.finalize(p, mats, col, seed=858, faceted=True, jitter=0.012, shade_min=0.76)
    return _export_interior_prop("snes_tv", tmp_dir, ortho_scale=2.4)


BUILDERS = [
    build_healing_machine,
    build_pc_terminal,
    build_slot_machine,
    build_gym_statue,
    build_mewtwo_statue,
    build_starter_table,
    build_warp_pad,
    build_snes_tv,
]


def main() -> None:
    tmp_dir = os.path.join(core.PREVIEW_DIR, "_tmp_interior_props")
    os.makedirs(tmp_dir, exist_ok=True)
    panels = [builder(tmp_dir) for builder in BUILDERS]
    sheet_path = os.path.join(core.PREVIEW_DIR, "interior_props.png")
    items_common.save_contact_sheet(panels, sheet_path, cols=4)
    print(f"Finished building {len(panels)} interior hero props.")


if __name__ == "__main__":
    main()
