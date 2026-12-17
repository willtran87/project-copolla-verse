"""Build and export world/battle props + rigged Joeball in Blender 5.1.

Outputs under models/blend/ and public/models/:
  - joeball.glb         (rigged with OrbRoot: Idle, Wobble, Open)
  - props/tree_oak.glb
  - props/tree_pine.glb
  - props/tall_grass.glb
  - props/rock_prop.glb
  - props/healing_shrine.glb
And renders a combined preview sheet at models/previews/props.png.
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


def render_single_shot(out_path: str, target_z: float, ortho_scale: float, azim: float = 32.0, elev: float = 16.0):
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

    world = bpy.data.worlds.new("PropWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
        bg.inputs[1].default_value = 0.90
    scene.world = world

    sun_data = bpy.data.lights.new("PropSun", "SUN")
    sun_data.energy = 1.15
    sun = bpy.data.objects.new("PropSun", sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((0.42, 0.58, -0.70)).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("PropCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ortho_scale
    cam = bpy.data.objects.new("PropCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    a, e = math.radians(azim), math.radians(elev)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.location = Vector((0.0, 0.0, target_z)) + d * 12.0
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    scene.render.resolution_x, scene.render.resolution_y = (360, 360)
    scene.render.resolution_percentage = 100
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    rgb, alpha = core._load_image_rgba(out_path)
    return rgb * alpha[..., None] + backdrop * (1.0 - alpha[..., None])


def build_joeball(tmp_dir: str):
    pal = {
        "red": "#e12d39",
        "red_hi": "#f25560",
        "white": "#f5f7fa",
        "band": "#23272e",
        "btn": "#ffffff",
        "btn_glow": "#56d4ff",
        "gold": "#fbbf24",
    }
    col = core.reset_scene_state(pal, ["root", "top", "bot"])
    mat = core.make_palette_material("Mat_Joeball", roughness=0.45, metallic=0.1)

    p = core.Part("Joeball")
    r = 0.18
    cz = 0.18
    # Upper red dome & lower white dome via Sec
    rings_lo = []
    rings_hi = []
    for k in range(5):
        ang = -math.pi / 2 + (math.pi / 2) * (k / 4)
        rad = max(0.015, r * math.cos(ang))
        z = cz + r * math.sin(ang)
        rings_lo.append(core.ellipse_ring(0.0, 0.0, z, rad, rad, 14))
    for k in range(5):
        ang = (math.pi / 2) * (k / 4)
        rad = max(0.015, r * math.cos(ang))
        z = cz + r * math.sin(ang)
        rings_hi.append(core.ellipse_ring(0.0, 0.0, z, rad, rad, 14))

    p.tag = "bot"
    p.loft(rings_lo, "white", cap_start="white")
    p.tag = "top"
    p.loft(rings_hi, "red", cap_end="red_hi")
    # Equatorial band
    p.tag = "bot"
    band_a = core.ellipse_ring(0.0, 0.0, cz - 0.020, r * 1.015, r * 1.015, 14)
    band_b = core.ellipse_ring(0.0, 0.0, cz + 0.020, r * 1.015, r * 1.015, 14)
    p.loft([band_a, band_b], "band")

    # Front button + ring
    p.sphere((0.0, -r * 0.96, cz), 0.052, 0.025, 0.052, "band", segs=10, rings=4)
    p.sphere((0.0, -r * 1.02, cz), 0.034, 0.022, 0.034, "btn_glow", segs=8, rings=4)
    # Golden J crest accent on crown
    p.tag = "top"
    p.octa((0.0, -0.06, cz + r * 0.90), 0.032, 0.024, 0.018, "gold")

    core.finalize(p, mat, col, seed=101, jitter=0.02, shade_min=0.78)

    bones = [
        ("OrbRoot", None, (0.0, 0.0, 0.0), (0.0, 0.0, 0.18)),
        ("TopShell", "OrbRoot", (0.0, 0.08, 0.18), (0.0, 0.08, 0.34)),
    ]
    arm = core.build_armature_from_spec("Joeball", bones, col)
    core.skin_by_tags(
        arm,
        {
            "root": lambda _co: {"OrbRoot": 1.0},
            "bot": lambda _co: {"OrbRoot": 1.0},
            "top": lambda _co: {"TopShell": 1.0},
        },
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        return ({"OrbRoot": [((0, 0, 1), 6 * s)]}, (0, 0, 0.01 * abs(s)))

    def wobble(t):
        # Iconic capture wobble left-right-pause
        s = math.sin(2 * math.pi * t) * math.exp(-1.5 * (t - 0.5) ** 2)
        return ({"OrbRoot": [((0, 1, 0), 26 * s)]}, (0.04 * s, 0, 0.02 * abs(s)))

    def open_clip(t):
        p_val = math.sin(math.pi * t)
        return ({"TopShell": [((1, 0, 0), -58 * p_val)]}, (0, 0, 0.04 * p_val))

    scene = bpy.context.scene
    scene.render.fps = core.FPS
    clips = []
    for cname, secs, fn in [("Idle", 1.6, idle), ("Wobble", 0.7, wobble), ("Open", 0.6, open_clip)]:
        act, frames = core.bake_clip(arm, cname, secs, fn, root_bone="OrbRoot")
        clips.append((cname, act, frames))

    core.assign_action(arm, None)
    core.reset_pose(arm)
    scene.frame_set(0)
    core.stash_clips(arm, clips)

    core.export_model(
        arm,
        core.OBJECTS,
        os.path.join(core.BLEND_DIR, "joeball.blend"),
        os.path.join(core.PUBLIC_MODELS_DIR, "joeball.glb"),
    )
    return render_single_shot(os.path.join(tmp_dir, "_prop_joeball.png"), target_z=0.18, ortho_scale=0.55)


def build_tree_oak(tmp_dir: str):
    pal = {
        "bark": "#6f492d",
        "bark_dk": "#4f321e",
        "leaf": "#3ea34d",
        "leaf_hi": "#62c45a",
        "leaf_dk": "#2a7a38",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_TreeOak")
    p = core.Part("TreeOak")

    # Trunk + root flares
    p.cone((0.0, 0.0, 0.0), (0.0, 0.0, 1.95), 0.34, "bark", segs=7, r_tip=0.20)
    for ang_deg in (0, 120, 240):
        a = math.radians(ang_deg)
        p.cone((math.cos(a) * 0.20, math.sin(a) * 0.20, 0.0), (math.cos(a) * 0.48, math.sin(a) * 0.48, 0.04), 0.14, "bark_dk", segs=5)
    # Branches
    p.cone((0.0, 0.0, 1.40), (0.55, 0.25, 2.05), 0.13, "bark_dk", segs=5, r_tip=0.07)
    p.cone((0.0, 0.0, 1.50), (-0.50, -0.25, 2.10), 0.12, "bark_dk", segs=5, r_tip=0.06)

    # Faceted canopy clusters
    canopy = [
        ((0.0, 0.0, 2.45), 1.05, 1.05, 0.85, "leaf"),
        ((0.68, 0.25, 2.20), 0.72, 0.70, 0.62, "leaf_hi"),
        ((-0.66, -0.20, 2.25), 0.70, 0.72, 0.60, "leaf_dk"),
        ((0.15, -0.58, 2.30), 0.68, 0.64, 0.58, "leaf_hi"),
        ((-0.18, 0.58, 2.32), 0.66, 0.65, 0.58, "leaf"),
        ((0.0, 0.0, 3.05), 0.68, 0.68, 0.55, "leaf_hi"),
    ]
    for c, rx, ry, rz, pk in canopy:
        p.sphere(c, rx, ry, rz, pk, segs=8, rings=5)

    core.finalize(p, mat, col, seed=102, jitter=0.04, shade_min=0.72)
    core.export_model(
        None,
        core.OBJECTS,
        os.path.join(core.BLEND_DIR, "tree_oak.blend"),
        os.path.join(core.PUBLIC_MODELS_DIR, "props", "tree_oak.glb"),
    )
    return render_single_shot(os.path.join(tmp_dir, "_prop_oak.png"), target_z=1.8, ortho_scale=4.2)


def build_tree_pine(tmp_dir: str):
    pal = {
        "bark": "#5c3b24",
        "pine": "#246c44",
        "pine_hi": "#348a57",
        "pine_dk": "#184f31",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_TreePine")
    p = core.Part("TreePine")

    p.cone((0.0, 0.0, 0.0), (0.0, 0.0, 1.65), 0.26, "bark", segs=7, r_tip=0.14)
    tiers = [
        (0.95, 2.25, 1.18, "pine_dk"),
        (1.70, 3.05, 0.96, "pine"),
        (2.45, 3.80, 0.74, "pine_hi"),
        (3.15, 4.35, 0.48, "pine_hi"),
    ]
    for z0, z1, rad, pk in tiers:
        p.cone((0.0, 0.0, z0), (0.0, 0.0, z1), rad, pk, segs=8)

    core.finalize(p, mat, col, seed=103, jitter=0.04, shade_min=0.72)
    core.export_model(
        None,
        core.OBJECTS,
        os.path.join(core.BLEND_DIR, "tree_pine.blend"),
        os.path.join(core.PUBLIC_MODELS_DIR, "props", "tree_pine.glb"),
    )
    return render_single_shot(os.path.join(tmp_dir, "_prop_pine.png"), target_z=2.1, ortho_scale=4.8)


def build_tall_grass(tmp_dir: str):
    pal = {
        "grass_dk": "#28823c",
        "grass": "#44b349",
        "grass_hi": "#84db4b",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_TallGrass")
    p = core.Part("TallGrass")

    # Dense cluster of angled faceted blades
    rng_pts = [
        (0.0, 0.0, 0.68, 0.08, 0.04, "grass_hi"),
        (0.18, -0.10, 0.56, 0.14, -0.08, "grass"),
        (-0.20, -0.08, 0.58, -0.16, -0.06, "grass_hi"),
        (0.14, 0.16, 0.60, 0.12, 0.14, "grass_dk"),
        (-0.15, 0.18, 0.54, -0.14, 0.14, "grass"),
        (0.32, 0.04, 0.46, 0.20, 0.02, "grass_dk"),
        (-0.32, 0.06, 0.48, -0.20, 0.04, "grass"),
        (0.02, -0.24, 0.50, 0.02, -0.18, "grass_hi"),
        (-0.04, 0.28, 0.52, -0.04, 0.18, "grass_dk"),
    ]
    for bx, by, h, lean_x, lean_y, pk in rng_pts:
        p.cone((bx, by, 0.0), (bx + lean_x, by + lean_y, h), (0.095, 0.045), pk, segs=4)

    core.finalize(p, mat, col, seed=104, jitter=0.04, shade_min=0.74)
    core.export_model(
        None,
        core.OBJECTS,
        os.path.join(core.BLEND_DIR, "tall_grass.blend"),
        os.path.join(core.PUBLIC_MODELS_DIR, "props", "tall_grass.glb"),
    )
    return render_single_shot(os.path.join(tmp_dir, "_prop_grass.png"), target_z=0.35, ortho_scale=1.15)


def build_rock_prop(tmp_dir: str):
    pal = {
        "stone": "#787f8c",
        "stone_hi": "#9ba3b0",
        "stone_dk": "#535963",
        "moss": "#4ea84f",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_RockProp")
    p = core.Part("RockProp")

    p.sphere((0.0, 0.0, 0.32), 0.72, 0.62, 0.44, "stone", segs=8, rings=4)
    p.sphere((0.46, -0.25, 0.22), 0.36, 0.32, 0.28, "stone_dk", segs=7, rings=4)
    p.sphere((-0.44, 0.24, 0.20), 0.34, 0.30, 0.24, "stone_hi", segs=7, rings=4)
    p.octa((0.05, 0.05, 0.68), 0.34, 0.28, 0.10, "moss")

    core.finalize(p, mat, col, seed=105, jitter=0.045, shade_min=0.70)
    core.export_model(
        None,
        core.OBJECTS,
        os.path.join(core.BLEND_DIR, "rock_prop.blend"),
        os.path.join(core.PUBLIC_MODELS_DIR, "props", "rock_prop.glb"),
    )
    return render_single_shot(os.path.join(tmp_dir, "_prop_rock.png"), target_z=0.35, ortho_scale=1.85)


def build_healing_shrine(tmp_dir: str):
    pal = {
        "stone": "#d8dde6",
        "stone_dk": "#9ea7b5",
        "pillar": "#f2f4f8",
        "roof": "#e12d39",
        "roof_hi": "#f25761",
        "gold": "#fbbf24",
        "heart": "#ff4d8d",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_HealingShrine")
    p = core.Part("HealingShrine")

    # Stepped plinth
    p.box((0.0, 0.0, 0.12), 2.8, 2.8, 0.24, "stone_dk")
    p.box((0.0, 0.0, 0.30), 2.3, 2.3, 0.14, "stone")
    # Center healing pedestal
    p.cone((0.0, 0.0, 0.37), (0.0, 0.0, 1.15), 0.42, "pillar", segs=8, r_tip=0.32)
    p.sphere((0.0, 0.0, 1.38), 0.24, 0.24, 0.24, "heart", segs=8, rings=5)

    # 4 corner pillars
    for sx in (-0.95, 0.95):
        for sy in (-0.95, 0.95):
            p.cone((sx, sy, 0.37), (sx, sy, 2.35), 0.14, "pillar", segs=6, r_tip=0.12)

    # Pitched red gazebo roof
    p.cone((0.0, 0.0, 2.30), (0.0, 0.0, 3.35), 1.95, "roof", segs=4)
    p.octa((0.0, 0.0, 3.52), 0.26, 0.26, 0.28, "gold")
    # Front roof heart emblem
    p.octa((0.0, -1.36, 2.58), 0.22, 0.12, 0.22, "heart")

    core.finalize(p, mat, col, seed=106, jitter=0.025, shade_min=0.75)
    core.export_model(
        None,
        core.OBJECTS,
        os.path.join(core.BLEND_DIR, "healing_shrine.blend"),
        os.path.join(core.PUBLIC_MODELS_DIR, "props", "healing_shrine.glb"),
    )
    return render_single_shot(os.path.join(tmp_dir, "_prop_shrine.png"), target_z=1.7, ortho_scale=4.3)


def _resize_tile(arr: np.ndarray, target_h: int = 360, target_w: int = 360) -> np.ndarray:
    h, w = arr.shape[:2]
    if (h, w) == (target_h, target_w):
        return arr
    yi = np.linspace(0, h - 1, target_h).astype(int)
    xi = np.linspace(0, w - 1, target_w).astype(int)
    return arr[np.ix_(yi, xi)]


def main():
    os.makedirs(core.PREVIEW_DIR, exist_ok=True)
    from blender import build_buildings_glb, build_env_glb

    shots = [
        build_joeball(core.PREVIEW_DIR),
        _resize_tile(build_env_glb.build_tree_oak()[0]),
        _resize_tile(build_env_glb.build_tree_pine()[0]),
        _resize_tile(build_env_glb.build_tall_grass()[0]),
        _resize_tile(build_env_glb.build_rock_prop()[0]),
        _resize_tile(build_buildings_glb.export_building(build_buildings_glb.build_healing_shrine())),
    ]
    core._save_png(np.hstack(shots), os.path.join(core.PREVIEW_DIR, "props.png"))
    p = os.path.join(core.PREVIEW_DIR, "_prop_joeball.png")
    if os.path.exists(p):
        os.remove(p)
    print("All props built successfully.")


if __name__ == "__main__":
    main()
