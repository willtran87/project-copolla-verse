"""Build and export 12 low-poly faceted world/biome props in Blender 5.1.

Outputs:
  - models/blend/<id>.blend
  - public/models/props/<id>.glb
  - models/previews/world_props_sheet.png

Props (grounded at Z = 0, facing -Y):
  1.  lab_building    (~6m wide research lab with dome skylight)
  2.  joecenter       (~6m red-roofed Joe-Center clinic with glowing heart emblem)
  3.  joemart         (~5m blue-roofed shop kiosk)
  4.  gym_gate        (~5.5m grand stone/gold Gym archway)
  5.  route_sign      (wooden signpost)
  6.  bridge          (wooden plank bridge section ~4m long x 2.4m wide)
  7.  fence           (wooden rail fence segment ~3m wide)
  8.  item_orb        (glowing red/gold collectible ground orb ~0.55m tall)
  9.  summit_altar    (celestial stone dais for Omnijoe ~5m wide)
  10. crystal_pillar  (glowing purple/cyan mystic crystal ~2.6m tall)
  11. pine_snow       (snow-dusted alpine conifer ~4.5m tall)
  12. cactus_ember    (volcanic ember-tipped desert spire/cactus ~2.4m tall)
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

from blender import core  # noqa: E402

PROPS_OUT_DIR = os.path.join(core.PUBLIC_MODELS_DIR, "props")


def make_glow_material(name: str, strength: float = 0.85, roughness: float = 0.35):
    mat, nt, bsdf = core.new_principled(name, roughness=roughness, metallic=0.05)
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    vc.location = (-250, 0)
    nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    if "Emission Color" in bsdf.inputs:
        nt.links.new(vc.outputs["Color"], bsdf.inputs["Emission Color"])
    if "Emission Strength" in bsdf.inputs:
        bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def render_prop_tile(
    prop_id: str,
    target_z: float,
    ortho_scale: float,
    azim: float = 34.0,
    elev: float = 20.0,
    res: tuple[int, int] = (360, 360),
) -> np.ndarray:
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
    backdrop = np.array([0.92, 0.94, 0.97], dtype=np.float32)

    world = bpy.data.worlds.new("WPropWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
        bg.inputs[1].default_value = 0.90
    scene.world = world

    sun_data = bpy.data.lights.new("WPropSun", "SUN")
    sun_data.energy = 1.15
    sun = bpy.data.objects.new("WPropSun", sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((0.42, 0.58, -0.70)).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("WPropCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ortho_scale
    cam = bpy.data.objects.new("WPropCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    a, e = math.radians(azim), math.radians(elev)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.location = Vector((0.0, 0.0, target_z)) + d * 16.0
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = 100

    tmp_path = os.path.join(core.PREVIEW_DIR, f"_tmp_wprop_{prop_id}.png")
    scene.render.filepath = tmp_path
    bpy.ops.render.render(write_still=True)
    rgb, alpha = core._load_image_rgba(tmp_path)
    if os.path.exists(tmp_path):
        os.remove(tmp_path)

    for ob in (sun, cam):
        bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.lights.remove(sun_data)
    bpy.data.cameras.remove(cam_data)
    scene.world = None
    bpy.data.worlds.remove(world)
    return rgb * alpha[..., None] + backdrop * (1.0 - alpha[..., None])


def export_prop(prop_id: str, target_z: float, ortho_scale: float, azim: float = 34.0, elev: float = 20.0) -> np.ndarray:
    bpy.context.view_layer.update()
    total = sum(len(ob.data.polygons) for ob in core.OBJECTS)
    print(f"[{prop_id}] {total} tris")
    core.export_model(
        None,
        core.OBJECTS,
        os.path.join(core.BLEND_DIR, f"{prop_id}.blend"),
        os.path.join(PROPS_OUT_DIR, f"{prop_id}.glb"),
    )
    return render_prop_tile(prop_id, target_z=target_z, ortho_scale=ortho_scale, azim=azim, elev=elev)


# --------------------------------------------------------------------------------------
# 1. lab_building (~6m wide research lab with dome skylight)
# --------------------------------------------------------------------------------------
def build_lab_building() -> np.ndarray:
    pal = {
        "stone": "#8a94a6",
        "stone_dk": "#636b7a",
        "wall": "#f2f5f8",
        "wall_dk": "#d8e0ea",
        "trim": "#2b6e78",
        "glass": "#56d4ff",
        "glass_dk": "#1f5f7a",
        "door": "#1f3542",
        "metal": "#9aa5b5",
        "gold": "#fbbf24",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_LabBuilding")
    mat_glow = make_glow_material("Mat_LabGlow", strength=0.55)

    p = core.Part("LabBuilding")
    # Foundation & front steps (-Y)
    p.box((0.0, 0.0, 0.18), 6.2, 5.0, 0.36, "stone_dk")
    p.box((0.0, -2.65, 0.10), 2.2, 0.50, 0.20, "stone")
    # Main lab walls
    p.box((0.0, 0.05, 1.72), 5.8, 4.6, 2.75, "wall")
    # Roof cornice & trim band
    p.box((0.0, 0.05, 3.16), 6.1, 4.9, 0.24, "wall_dk")
    p.box((0.0, 0.05, 2.98), 5.9, 4.7, 0.14, "trim")
    # Front entrance recess, door, & canopy
    p.box((0.0, -2.28, 1.30), 1.65, 0.12, 1.90, "door")
    p.box((0.0, -2.35, 2.38), 2.15, 0.65, 0.16, "trim")
    # Side windows
    for sx in (-1.95, 1.95):
        p.box((sx, -2.26, 1.65), 1.05, 0.08, 0.95, "glass_dk")
    for sx in (-2.91, 2.91):
        for sy in (-1.0, 0.9):
            p.box((sx, sy, 1.65), 0.08, 1.15, 0.95, "glass_dk")
    # Roof skylight collar & radar dish spire
    rings = [
        core.ellipse_ring(0.0, 0.15, 3.28, 1.65, 1.55, 10),
        core.ellipse_ring(0.0, 0.15, 3.45, 1.55, 1.45, 10),
    ]
    p.loft(rings, "metal", cap_end="metal")
    p.cone((2.15, 1.45, 3.28), (2.15, 1.45, 4.25), 0.14, "metal", segs=6, r_tip=0.06)
    p.cone((2.15, 1.45, 4.25), (1.90, 1.25, 4.55), 0.06, "gold", segs=6, r_tip=0.38)
    core.finalize(p, mat, col, seed=301, jitter=0.02, shade_min=0.76)

    g = core.Part("LabDomeGlow")
    dome_rings = [
        core.ellipse_ring(0.0, 0.15, 3.44, 1.42, 1.32, 10),
        core.ellipse_ring(0.0, 0.15, 3.92, 1.12, 1.05, 10),
        core.ellipse_ring(0.0, 0.15, 4.28, 0.58, 0.54, 10),
    ]
    g.loft(dome_rings, "glass", cap_end="glass")
    g.octa((0.0, -2.36, 2.66), 0.24, 0.10, 0.24, "gold")
    core.finalize(g, mat_glow, col, seed=302, jitter=0.015, shade_min=0.88)

    return export_prop("lab_building", target_z=2.1, ortho_scale=7.8)


# --------------------------------------------------------------------------------------
# 2. joecenter (~6m red-roofed Joe-Center clinic with glowing heart emblem)
# --------------------------------------------------------------------------------------
def build_joecenter() -> np.ndarray:
    pal = {
        "stone": "#d8dde6",
        "stone_dk": "#9ea7b5",
        "wall": "#fafbfc",
        "red": "#e12d39",
        "red_hi": "#f25560",
        "red_dk": "#b01d28",
        "glass": "#67d7ff",
        "heart": "#ff4d94",
        "gold": "#fbbf24",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_JoeCenter")
    mat_glow = make_glow_material("Mat_JoeCenterGlow", strength=0.95)

    p = core.Part("JoeCenter")
    p.box((0.0, 0.0, 0.18), 6.2, 5.0, 0.36, "stone_dk")
    p.box((0.0, -2.65, 0.10), 2.3, 0.52, 0.20, "stone")
    p.box((0.0, 0.05, 1.55), 5.8, 4.5, 2.42, "wall")
    # Front coral pillars & glass doors
    for sx in (-0.95, 0.95):
        p.box((sx, -2.25, 1.45), 0.34, 0.34, 2.20, "red")
    p.box((0.0, -2.22, 1.25), 1.58, 0.12, 1.85, "glass")
    for sx in (-2.0, 2.0):
        p.box((sx, -2.22, 1.55), 1.10, 0.08, 0.95, "glass")
    # Red pitched clinic roof
    roof_rings = [
        [Vector((-3.15, -2.45, 2.74)), Vector((3.15, -2.45, 2.74)), Vector((3.15, 2.55, 2.74)), Vector((-3.15, 2.55, 2.74))],
        [Vector((-2.75, -2.15, 3.65)), Vector((2.75, -2.15, 3.65)), Vector((2.75, 2.25, 3.65)), Vector((-2.75, 2.25, 3.65))],
        [Vector((-1.95, -1.35, 4.35)), Vector((1.95, -1.35, 4.35)), Vector((1.95, 1.45, 4.35)), Vector((-1.95, 1.45, 4.35))],
    ]
    p.loft(roof_rings, lambda k, _i: "red_hi" if k == 1 else "red", cap_end="red_dk")
    p.box((0.0, -2.42, 2.72), 6.3, 0.24, 0.18, "wall")
    # Pediment medallion housing
    p.octa((0.0, -2.25, 3.35), 0.72, 0.18, 0.72, "wall")
    core.finalize(p, mat, col, seed=303, jitter=0.02, shade_min=0.76)

    # Glowing Heart Emblem
    h = core.Part("JoeCenterHeart")
    h.octa((-0.18, -2.38, 3.45), 0.22, 0.14, 0.22, "heart")
    h.octa((0.18, -2.38, 3.45), 0.22, 0.14, 0.22, "heart")
    h.cone((0.0, -2.38, 3.45), (0.0, -2.38, 2.98), (0.36, 0.14), "heart", segs=4)
    h.octa((0.0, 0.05, 4.44), 0.26, 0.26, 0.28, "gold")
    core.finalize(h, mat_glow, col, seed=304, jitter=0.015, shade_min=0.90)

    return export_prop("joecenter", target_z=2.1, ortho_scale=7.8)


# --------------------------------------------------------------------------------------
# 3. joemart (~5m blue-roofed shop kiosk)
# --------------------------------------------------------------------------------------
def build_joemart() -> np.ndarray:
    pal = {
        "stone": "#cbd5e1",
        "stone_dk": "#94a3b8",
        "wall": "#f8fafc",
        "blue": "#2563eb",
        "blue_hi": "#3b82f6",
        "blue_dk": "#1d4ed8",
        "glass": "#7dd3fc",
        "cyan": "#38bdf8",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_JoeMart")
    mat_glow = make_glow_material("Mat_JoeMartGlow", strength=0.80)

    p = core.Part("JoeMart")
    p.box((0.0, 0.0, 0.15), 5.0, 4.2, 0.30, "stone_dk")
    p.box((0.0, -2.22, 0.08), 1.9, 0.44, 0.16, "stone")
    p.box((0.0, 0.05, 1.42), 4.6, 3.8, 2.24, "wall")
    # Shopfront windows & sliding doors
    p.box((0.0, -1.86, 1.18), 1.38, 0.10, 1.75, "glass")
    for sx in (-1.50, 1.50):
        p.box((sx, -1.86, 1.38), 0.98, 0.08, 1.05, "glass")
    # Blue-and-white striped awning over entrance
    for i, sx in enumerate((-1.5, -0.75, 0.0, 0.75, 1.5)):
        pk = "blue" if i % 2 == 0 else "wall"
        p.box((sx, -2.18, 2.24), 0.76, 0.70, 0.22, pk, rot_euler=(0.24, 0.0, 0.0))
    # Blue pitched roof
    roof_rings = [
        [Vector((-2.62, -2.08, 2.54)), Vector((2.62, -2.08, 2.54)), Vector((2.62, 2.18, 2.54)), Vector((-2.62, 2.18, 2.54))],
        [Vector((-2.25, -1.78, 3.35)), Vector((2.25, -1.78, 3.35)), Vector((2.25, 1.88, 3.35)), Vector((-2.25, 1.88, 3.35))],
        [Vector((-1.35, -0.95, 3.92)), Vector((1.35, -0.95, 3.92)), Vector((1.35, 1.05, 3.92)), Vector((-1.35, 1.05, 3.92))],
    ]
    p.loft(roof_rings, lambda k, _i: "blue_hi" if k == 1 else "blue", cap_end="blue_dk")
    core.finalize(p, mat, col, seed=305, jitter=0.02, shade_min=0.76)

    g = core.Part("JoeMartSign")
    g.box((0.0, -1.96, 2.95), 2.35, 0.16, 0.56, "cyan")
    g.octa((0.0, -2.06, 2.95), 0.24, 0.10, 0.24, "wall")
    core.finalize(g, mat_glow, col, seed=306, jitter=0.015, shade_min=0.88)

    return export_prop("joemart", target_z=1.9, ortho_scale=6.8)


# --------------------------------------------------------------------------------------
# 4. gym_gate (~5.5m grand stone/gold Gym archway)
# --------------------------------------------------------------------------------------
def build_gym_gate() -> np.ndarray:
    pal = {
        "stone": "#94a3b8",
        "stone_hi": "#cbd5e1",
        "stone_dk": "#475569",
        "gold": "#fbbf24",
        "gold_dk": "#d97706",
        "banner": "#b91c1c",
        "gem": "#fde047",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_GymGate")
    mat_glow = make_glow_material("Mat_GymGateGlow", strength=0.85)

    p = core.Part("GymGate")
    # Twin stepped grand pillars (~5.5m total outer span)
    for side in (-1, 1):
        px = 2.15 * side
        p.box((px, 0.0, 0.22), 1.25, 1.30, 0.44, "stone_dk")
        p.box((px, 0.0, 0.55), 1.08, 1.12, 0.22, "stone")
        p.box((px, 0.0, 2.15), 0.92, 0.96, 3.00, "stone_hi")
        p.box((px, 0.0, 3.72), 1.10, 1.14, 0.24, "gold_dk")
        p.box((px, 0.0, 4.05), 1.00, 1.04, 0.44, "stone")
        # Hanging banners on inner side of pillars
        p.box((1.66 * side, -0.49, 2.40), 0.45, 0.06, 1.45, "banner")

    # Overhead grand archway lintel & stepped pediment
    p.box((0.0, 0.0, 3.92), 5.45, 1.08, 0.56, "stone")
    p.box((0.0, 0.0, 4.38), 4.75, 0.96, 0.42, "stone_hi")
    p.box((0.0, 0.0, 4.72), 2.85, 0.82, 0.34, "gold_dk")
    # Arch corner spandrels
    for side in (-1, 1):
        p.cone((1.68 * side, 0.0, 3.15), (1.15 * side, 0.0, 3.65), (0.35, 0.45), "stone_dk", segs=4)
    core.finalize(p, mat, col, seed=307, jitter=0.025, shade_min=0.74)

    g = core.Part("GymGateCrest")
    g.octa((0.0, -0.56, 4.42), 0.48, 0.16, 0.48, "gold")
    g.octa((0.0, -0.64, 4.42), 0.24, 0.12, 0.24, "gem")
    for side in (-1, 1):
        g.box((2.15 * side, 0.0, 4.30), 0.48, 0.48, 0.16, "gold")
        g.octa((2.15 * side, 0.0, 4.52), 0.26, 0.26, 0.32, "gem")
    core.finalize(g, mat_glow, col, seed=308, jitter=0.015, shade_min=0.90)

    return export_prop("gym_gate", target_z=2.45, ortho_scale=7.0)


# --------------------------------------------------------------------------------------
# 5. route_sign (wooden signpost)
# --------------------------------------------------------------------------------------
def build_route_sign() -> np.ndarray:
    pal = {
        "wood": "#8d5b34",
        "wood_dk": "#5c391d",
        "wood_hi": "#b0794a",
        "board": "#f3e5c8",
        "iron": "#475569",
        "stone": "#787f8c",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_RouteSign")

    p = core.Part("RouteSign")
    p.cone((0.0, 0.0, 0.0), (0.0, 0.0, 0.16), 0.24, "stone", segs=6, r_tip=0.18)
    p.box((0.0, 0.0, 0.82), 0.18, 0.18, 1.56, "wood_dk")
    p.box((0.0, -0.06, 1.24), 1.18, 0.12, 0.58, "wood")
    p.box((0.0, -0.11, 1.24), 1.02, 0.05, 0.44, "board")
    # Small directional arrow board below
    p.box((0.10, -0.04, 0.82), 0.72, 0.09, 0.20, "wood_hi")
    p.cone((0.46, -0.04, 0.82), (0.64, -0.04, 0.82), (0.05, 0.13), "wood_hi", segs=4)
    for sx in (-0.42, 0.42):
        p.box((sx, -0.13, 1.24), 0.05, 0.04, 0.05, "iron")
    core.finalize(p, mat, col, seed=309, jitter=0.03, shade_min=0.74)

    return export_prop("route_sign", target_z=0.82, ortho_scale=2.2)


# --------------------------------------------------------------------------------------
# 6. bridge (wooden plank bridge section ~4m long x 2.4m wide)
# --------------------------------------------------------------------------------------
def build_bridge() -> np.ndarray:
    pal = {
        "plank": "#a46d3d",
        "plank_hi": "#be8550",
        "plank_dk": "#754b27",
        "beam": "#59371b",
        "post": "#6b4222",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_Bridge")

    p = core.Part("Bridge")
    # 4.0m long along X, 2.4m wide along Y, with gentle arch grounded at Z=0 at both ends
    def arch_z(x: float) -> float:
        t = x / 2.0
        return 0.18 * max(0.0, 1.0 - t * t)

    # Support stringer beams
    for sy in (-0.98, 0.0, 0.98):
        p.box((-1.0, sy, 0.14), 2.05, 0.16, 0.16, "beam", rot_euler=(0.0, -0.09, 0.0))
        p.box((1.0, sy, 0.14), 2.05, 0.16, 0.16, "beam", rot_euler=(0.0, 0.09, 0.0))

    # 12 wooden planks spanning 4.0m
    n_planks = 12
    for i in range(n_planks):
        px = -1.84 + (3.68 * i / (n_planks - 1))
        pz = arch_z(px) + 0.16
        tilt = -0.14 * (px / 2.0)
        pk = "plank_hi" if i % 3 == 0 else ("plank_dk" if i % 3 == 2 else "plank")
        p.box((px, 0.0, pz), 0.28, 2.36, 0.10, pk, rot_euler=(0.0, tilt, 0.0))

    # Side rail posts & continuous handrails at Y = +-1.12
    for sy in (-1.12, 1.12):
        for px in (-1.75, -0.60, 0.60, 1.75):
            pz = arch_z(px)
            p.box((px, sy, pz + 0.48), 0.15, 0.15, 0.96, "post")
            p.octa((px, sy, pz + 0.99), 0.10, 0.10, 0.07, "plank_hi")
        p.box((-0.95, sy, 0.90), 2.05, 0.10, 0.10, "plank", rot_euler=(0.0, -0.09, 0.0))
        p.box((0.95, sy, 0.90), 2.05, 0.10, 0.10, "plank", rot_euler=(0.0, 0.09, 0.0))

    core.finalize(p, mat, col, seed=310, jitter=0.03, shade_min=0.74)
    return export_prop("bridge", target_z=0.55, ortho_scale=5.2, azim=38.0, elev=24.0)


# --------------------------------------------------------------------------------------
# 7. fence (wooden rail fence segment ~3m wide)
# --------------------------------------------------------------------------------------
def build_fence() -> np.ndarray:
    pal = {
        "post": "#6e4626",
        "post_hi": "#8a5a34",
        "rail": "#a67042",
        "rail_dk": "#84552e",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_Fence")

    p = core.Part("Fence")
    for px in (-1.32, 0.0, 1.32):
        p.box((px, 0.0, 0.56), 0.16, 0.16, 1.12, "post")
        p.octa((px, 0.0, 1.16), 0.11, 0.11, 0.08, "post_hi")
    p.box((0.0, 0.0, 0.40), 3.00, 0.09, 0.13, "rail_dk")
    p.box((0.0, 0.0, 0.84), 3.00, 0.09, 0.13, "rail")
    core.finalize(p, mat, col, seed=311, jitter=0.03, shade_min=0.74)

    return export_prop("fence", target_z=0.58, ortho_scale=3.6, azim=26.0, elev=16.0)


# --------------------------------------------------------------------------------------
# 8. item_orb (glowing red/gold collectible ground orb ~0.55m tall)
# --------------------------------------------------------------------------------------
def build_item_orb() -> np.ndarray:
    pal = {
        "red": "#ef4444",
        "red_hi": "#f87171",
        "white": "#f8fafc",
        "band": "#1e293b",
        "gold": "#fbbf24",
        "glow": "#fde047",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_ItemOrb", roughness=0.38, metallic=0.12)
    mat_glow = make_glow_material("Mat_ItemOrbGlow", strength=0.90, roughness=0.25)

    p = core.Part("ItemOrb")
    r = 0.22
    cz = 0.30
    # Subtle golden ground ring pedestal
    ring_a = core.ellipse_ring(0.0, 0.0, 0.02, 0.28, 0.28, 12)
    ring_b = core.ellipse_ring(0.0, 0.0, 0.07, 0.21, 0.21, 12)
    p.loft([ring_a, ring_b], "gold", cap_start="gold", cap_end="gold")

    # Lower white shell & upper red shell
    lo_rings = []
    hi_rings = []
    for k in range(5):
        ang = -math.pi / 2 + (math.pi / 2) * (k / 4)
        rad = max(0.02, r * math.cos(ang))
        lo_rings.append(core.ellipse_ring(0.0, 0.0, cz + r * math.sin(ang), rad, rad, 12))
    for k in range(5):
        ang = (math.pi / 2) * (k / 4)
        rad = max(0.02, r * math.cos(ang))
        hi_rings.append(core.ellipse_ring(0.0, 0.0, cz + r * math.sin(ang), rad, rad, 12))
    p.loft(lo_rings, "white", cap_start="white")
    p.loft(hi_rings, "red", cap_end="red_hi")
    # Dark band
    p.loft(
        [core.ellipse_ring(0.0, 0.0, cz - 0.022, r * 1.02, r * 1.02, 12), core.ellipse_ring(0.0, 0.0, cz + 0.022, r * 1.02, r * 1.02, 12)],
        "band",
    )
    core.finalize(p, mat, col, seed=312, jitter=0.02, shade_min=0.78)

    g = core.Part("ItemOrbGlow")
    g.octa((0.0, -r * 1.03, cz), 0.065, 0.035, 0.065, "glow")
    g.octa((0.0, 0.0, cz + r + 0.015), 0.055, 0.055, 0.065, "gold")
    core.finalize(g, mat_glow, col, seed=313, jitter=0.015, shade_min=0.90)

    return export_prop("item_orb", target_z=0.28, ortho_scale=0.82)


# --------------------------------------------------------------------------------------
# 9. summit_altar (celestial stone dais for Omnijoe ~5m wide)
# --------------------------------------------------------------------------------------
def build_summit_altar() -> np.ndarray:
    pal = {
        "marble": "#e2e8f0",
        "marble_hi": "#f8fafc",
        "marble_dk": "#94a3b8",
        "gold": "#fbbf24",
        "gold_dk": "#d97706",
        "rune": "#38bdf8",
        "crystal": "#a855f7",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_SummitAltar")
    mat_glow = make_glow_material("Mat_SummitGlow", strength=0.90)

    p = core.Part("SummitAltar")
    # 3 stepped octagonal celestial tiers (~5.0m wide)
    p.cone((0.0, 0.0, 0.0), (0.0, 0.0, 0.28), 2.55, "marble_dk", segs=8, r_tip=2.45)
    p.cone((0.0, 0.0, 0.28), (0.0, 0.0, 0.56), 2.05, "marble", segs=8, r_tip=1.95)
    p.cone((0.0, 0.0, 0.56), (0.0, 0.0, 0.80), 1.48, "marble_hi", segs=8, r_tip=1.42)
    # Front approach steps (-Y)
    p.box((0.0, -2.35, 0.14), 1.65, 0.60, 0.28, "marble")
    p.box((0.0, -1.85, 0.42), 1.45, 0.55, 0.28, "marble_hi")

    # 4 outer celestial obelisk pillars (flanking sides & back, leaving -Y front open)
    for ang_deg in (35.0, 145.0, 215.0, 325.0):
        a = math.radians(ang_deg)
        px, py = math.cos(a) * 2.10, math.sin(a) * 2.10
        p.cone((px, py, 0.28), (px, py, 1.85), 0.24, "marble", segs=6, r_tip=0.16)
        p.box((px, py, 1.86), 0.36, 0.36, 0.14, "gold_dk")
    core.finalize(p, mat, col, seed=314, jitter=0.02, shade_min=0.76)

    g = core.Part("SummitAltarGlow")
    # Glowing celestial ring & star spokes on top dais
    ring_o = core.ellipse_ring(0.0, 0.0, 0.815, 1.18, 1.18, 8)
    ring_i = core.ellipse_ring(0.0, 0.0, 0.815, 0.96, 0.96, 8)
    g.loft([ring_i, ring_o], "gold")
    g.octa((0.0, 0.0, 0.82), 0.46, 0.46, 0.04, "rune")
    for ang_deg in (35.0, 145.0, 215.0, 325.0):
        a = math.radians(ang_deg)
        px, py = math.cos(a) * 2.10, math.sin(a) * 2.10
        g.octa((px, py, 2.22), 0.18, 0.18, 0.30, "crystal")
    core.finalize(g, mat_glow, col, seed=315, jitter=0.015, shade_min=0.90)

    return export_prop("summit_altar", target_z=1.15, ortho_scale=6.4, azim=26.0, elev=26.0)


# --------------------------------------------------------------------------------------
# 10. crystal_pillar (glowing purple/cyan mystic crystal ~2.6m tall)
# --------------------------------------------------------------------------------------
def build_crystal_pillar() -> np.ndarray:
    pal = {
        "stone": "#475569",
        "stone_dk": "#27303f",
        "purple": "#9333ea",
        "purple_hi": "#c084fc",
        "cyan": "#22d3ee",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_CrystalStone")
    mat_glow = make_glow_material("Mat_CrystalGlow", strength=0.95, roughness=0.25)

    p = core.Part("CrystalBase")
    p.sphere((0.0, 0.0, 0.18), 0.72, 0.68, 0.32, "stone_dk", segs=8, rings=4)
    p.sphere((0.40, -0.25, 0.14), 0.34, 0.32, 0.22, "stone", segs=6, rings=3)
    p.sphere((-0.38, 0.22, 0.14), 0.32, 0.30, 0.20, "stone", segs=6, rings=3)
    core.finalize(p, mat, col, seed=316, jitter=0.04, shade_min=0.72)

    g = core.Part("CrystalSpire")
    # Tall primary crystal (~2.60 m)
    g.cone((0.0, 0.0, 0.15), (0.04, -0.04, 2.05), 0.38, "purple", segs=6, r_tip=0.26)
    g.cone((0.04, -0.04, 2.05), (0.06, -0.05, 2.60), 0.26, "cyan", segs=6)
    # 3 angled satellite shards
    shards = [
        ((0.28, -0.18, 0.16), (0.62, -0.36, 1.38), 0.20, "purple_hi"),
        ((-0.30, -0.12, 0.16), (-0.64, -0.22, 1.15), 0.18, "cyan"),
        ((-0.10, 0.30, 0.16), (-0.18, 0.62, 1.48), 0.21, "purple"),
    ]
    for bc, tp, rad, pk in shards:
        mid = tuple(bc[i] * 0.28 + tp[i] * 0.72 for i in range(3))
        g.cone(bc, mid, rad, pk, segs=5, r_tip=rad * 0.68)
        g.cone(mid, tp, rad * 0.68, "cyan" if pk != "cyan" else "purple_hi", segs=5)
    core.finalize(g, mat_glow, col, seed=317, jitter=0.025, shade_min=0.86)

    return export_prop("crystal_pillar", target_z=1.30, ortho_scale=3.3)


# --------------------------------------------------------------------------------------
# 11. pine_snow (snow-dusted alpine conifer ~4.5m tall)
# --------------------------------------------------------------------------------------
def build_pine_snow() -> np.ndarray:
    pal = {
        "bark": "#5c3b24",
        "bark_dk": "#3d2515",
        "pine": "#1e5642",
        "pine_dk": "#133d2e",
        "snow": "#f1f5f9",
        "snow_ice": "#cfe3f7",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_PineSnow")

    p = core.Part("PineSnow")
    p.cone((0.0, 0.0, 0.0), (0.0, 0.0, 1.75), 0.28, "bark", segs=7, r_tip=0.14)
    for ang_deg in (0, 120, 240):
        a = math.radians(ang_deg)
        p.cone((math.cos(a) * 0.18, math.sin(a) * 0.18, 0.0), (math.cos(a) * 0.42, math.sin(a) * 0.42, 0.05), 0.13, "bark_dk", segs=5)

    tiers = [
        (0.95, 2.35, 1.28, "pine_dk"),
        (1.75, 3.15, 1.04, "pine"),
        (2.55, 3.90, 0.78, "pine"),
        (3.25, 4.48, 0.50, "pine"),
    ]
    for idx, (z0, z1, rad, pk) in enumerate(tiers):
        p.cone((0.0, 0.0, z0), (0.0, 0.0, z1), rad, pk, segs=8)
        # Snow mantle resting generously on upper half of each tier
        sz0 = z0 + (z1 - z0) * 0.45
        srad = rad * 0.64
        if idx < len(tiers) - 1:
            p.cone((0.0, 0.0, sz0), (0.0, 0.0, z1 + 0.06), srad, "snow_ice" if idx == 0 else "snow", segs=8, r_tip=srad * 0.28)
        else:
            p.cone((0.0, 0.0, sz0), (0.0, 0.0, z1 + 0.06), srad, "snow", segs=8)

    core.finalize(p, mat, col, seed=318, jitter=0.03, shade_min=0.74)
    return export_prop("pine_snow", target_z=2.25, ortho_scale=5.1)


# --------------------------------------------------------------------------------------
# 12. cactus_ember (volcanic ember-tipped desert spire/cactus ~2.4m tall)
# --------------------------------------------------------------------------------------
def build_cactus_ember() -> np.ndarray:
    pal = {
        "rock": "#3f2e2b",
        "rock_hi": "#5c433d",
        "cactus": "#2f6f4e",
        "cactus_dk": "#1f4d36",
        "cactus_hi": "#418d64",
        "ember": "#f97316",
        "glow": "#fde047",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_CactusEmber")
    mat_glow = make_glow_material("Mat_CactusEmberGlow", strength=0.95)

    p = core.Part("CactusEmber")
    # Basalt ground pebbles
    p.sphere((0.0, 0.0, 0.10), 0.52, 0.48, 0.18, "rock", segs=8, rings=3)
    p.sphere((0.36, -0.20, 0.08), 0.24, 0.22, 0.14, "rock_hi", segs=6, rings=3)
    # Main ribbed spire trunk
    p.cone((0.0, 0.0, 0.08), (0.0, 0.0, 2.08), 0.26, "cactus", segs=8, r_tip=0.22)
    # Right (+X) arm
    p.limb(
        [
            ((0.18, 0.0, 0.95), 0.14, 0.14),
            ((0.52, 0.0, 1.05), 0.13, 0.13),
            ((0.58, 0.0, 1.62), 0.12, 0.12),
        ],
        "cactus_hi",
        segs=7,
        cap_start="cactus_dk",
        cap_end="cactus_hi",
    )
    # Left (-X) arm
    p.limb(
        [
            ((-0.18, 0.0, 0.72), 0.13, 0.13),
            ((-0.48, 0.0, 0.80), 0.12, 0.12),
            ((-0.52, 0.0, 1.32), 0.11, 0.11),
        ],
        "cactus_dk",
        segs=7,
        cap_start="cactus_dk",
        cap_end="cactus",
    )
    core.finalize(p, mat, col, seed=319, jitter=0.035, shade_min=0.74)

    g = core.Part("CactusEmberTips")
    # Glowing volcanic ember crystal tips atop main spire & both arms (~2.40m total)
    g.cone((0.0, 0.0, 1.98), (0.0, 0.0, 2.40), 0.23, "ember", segs=6)
    g.octa((0.0, 0.0, 2.26), 0.12, 0.12, 0.16, "glow")
    g.cone((0.58, 0.0, 1.56), (0.60, 0.0, 1.88), 0.13, "ember", segs=5)
    g.cone((-0.52, 0.0, 1.26), (-0.54, 0.0, 1.56), 0.12, "ember", segs=5)
    core.finalize(g, mat_glow, col, seed=320, jitter=0.02, shade_min=0.90)

    return export_prop("cactus_ember", target_z=1.20, ortho_scale=3.0)


def _resize_tile(arr: np.ndarray, target_h: int = 360, target_w: int = 360) -> np.ndarray:
    h, w = arr.shape[:2]
    if (h, w) == (target_h, target_w):
        return arr
    yi = np.linspace(0, h - 1, target_h).astype(int)
    xi = np.linspace(0, w - 1, target_w).astype(int)
    return arr[np.ix_(yi, xi)]


def main():
    os.makedirs(core.PREVIEW_DIR, exist_ok=True)
    os.makedirs(PROPS_OUT_DIR, exist_ok=True)
    from blender import build_buildings_glb, build_env_glb

    tiles = [
        _resize_tile(build_buildings_glb.export_building(build_buildings_glb.build_lab_building())),
        _resize_tile(build_buildings_glb.export_building(build_buildings_glb.build_joecenter())),
        _resize_tile(build_buildings_glb.export_building(build_buildings_glb.build_joemart())),
        _resize_tile(build_buildings_glb.export_building(build_buildings_glb.build_gym_gate())),
        _resize_tile(build_env_glb.build_route_sign()[0]),
        _resize_tile(build_env_glb.build_bridge()[0]),
        _resize_tile(build_env_glb.build_fence()[0]),
        _resize_tile(build_env_glb.build_item_orb()[0]),
        _resize_tile(build_buildings_glb.export_building(build_buildings_glb.build_summit_altar())),
        _resize_tile(build_env_glb.build_crystal_pillar()[0]),
        _resize_tile(build_env_glb.build_pine_snow()[0]),
        _resize_tile(build_env_glb.build_cactus_ember()[0]),
    ]
    # 3 rows x 4 columns sheet
    rows = [np.hstack(tiles[i : i + 4]) for i in range(0, 12, 4)]
    core._save_png(np.vstack(rows), os.path.join(core.PREVIEW_DIR, "world_props_sheet.png"))
    print("All 12 world props built and previewed successfully.")


if __name__ == "__main__":
    main()
