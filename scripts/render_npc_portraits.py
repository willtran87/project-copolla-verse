"""Render 26 setting-specific RGBA head-and-shoulders NPC Joe portraits in Blender 5.1.

Outputs 256x256 transparent WebP portraits to public/models/portraits/<key>.webp
from the rigged NPC GLBs in public/models/npcs/.

Usage:
  "C:/Program Files/Blender Foundation/Blender 5.1/blender.exe" --background --python scripts/render_npc_portraits.py
  "C:/Program Files/Blender Foundation/Blender 5.1/blender.exe" --background --python scripts/render_npc_portraits.py -- --only nurse_joe
  "C:/Program Files/Blender Foundation/Blender 5.1/blender.exe" --background --python scripts/render_npc_portraits.py -- --flip-y
"""

from __future__ import annotations

import math
import os
import sys

import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(SCRIPT_DIR)
NPCS_DIR = os.path.join(REPO_ROOT, "public", "models", "npcs")
OUT_DIR = os.path.join(REPO_ROOT, "public", "models", "portraits")

PORTRAIT_MAP: list[tuple[str, str]] = [
    ("nurse_joe", "nurse_joe.glb"),
    ("prof_joe", "prof_copolla.glb"),
    ("scientist_joe", "scientist_joe.glb"),
    ("giovanni_joe", "giovanni_joe.glb"),
    ("mart_clerk", "mart_clerk.glb"),
    ("brock_joe", "brock_joe.glb"),
    ("misty_joe", "misty_joe.glb"),
    ("lt_surge_joe", "lt_surge_joe.glb"),
    ("erika_joe", "erika_joe.glb"),
    ("koga_joe", "koga_joe.glb"),
    ("sabrina_joe", "sabrina_joe.glb"),
    ("blaine_joe", "blaine_joe.glb"),
    ("lorelei_joe", "lorelei_joe.glb"),
    ("bruno_joe", "bruno_joe.glb"),
    ("agatha_joe", "agatha_joe.glb"),
    ("lance_joe", "lance_joe.glb"),
    ("rival_joe", "rival.glb"),
    ("silph_president", "silph_president.glb"),
    ("captain_joe", "captain_joe.glb"),
    ("blackbelt_joe", "blackbelt_joe.glb"),
    ("bill_joe", "bill_joe.glb"),
    ("mr_fuji", "mr_fuji.glb"),
    ("safari_warden", "safari_warden.glb"),
    ("mama_joe", "mama_joe.glb"),
    ("daisy_joe", "daisy_joe.glb"),
    ("gentleman_joe", "gentleman_joe.glb"),
]

# Per-NPC slight vertical framing tweaks (extra headroom for tall hats/crowns)
HEAD_FRAMING: dict[str, dict[str, float]] = {
    "nurse_joe": {"top_pad": 0.08, "bot_ratio": 0.67, "scale": 1.02},
    "erika_joe": {"top_pad": 0.09, "bot_ratio": 0.66, "scale": 1.04},
    "captain_joe": {"top_pad": 0.10, "bot_ratio": 0.66, "scale": 1.04},
    "lance_joe": {"top_pad": 0.11, "bot_ratio": 0.65, "scale": 1.08},
    "safari_warden": {"top_pad": 0.09, "bot_ratio": 0.66, "scale": 1.04},
    "mart_clerk": {"top_pad": 0.08, "bot_ratio": 0.67, "scale": 1.02},
    "lt_surge_joe": {"top_pad": 0.08, "bot_ratio": 0.65, "scale": 1.04},
    "gentleman_joe": {"top_pad": 0.10, "bot_ratio": 0.66, "scale": 1.05},
    "giovanni_joe": {"top_pad": 0.08, "bot_ratio": 0.66, "scale": 1.02},
}


def parse_args() -> tuple[list[str] | None, bool]:
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    only: list[str] | None = None
    flip_y = False
    i = 0
    while i < len(argv):
        if argv[i] == "--only" and i + 1 < len(argv):
            only = [x.strip() for x in argv[i + 1].split(",") if x.strip()]
            i += 2
        elif argv[i] == "--flip-y":
            flip_y = True
            i += 1
        else:
            i += 1
    return only, flip_y


def choose_engine(scene: bpy.types.Scene) -> str:
    enum_items = [it.identifier for it in scene.render.bl_rna.properties["engine"].enum_items]
    for candidate in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "BLENDER_WORKBENCH"):
        if candidate in enum_items:
            return candidate
    return enum_items[0]


def world_bounds(meshes: list[bpy.types.Object]) -> tuple[Vector, Vector]:
    depsgraph = bpy.context.evaluated_depsgraph_get()
    xs: list[float] = []
    ys: list[float] = []
    zs: list[float] = []
    for obj in meshes:
        ev = obj.evaluated_get(depsgraph)
        mw = ev.matrix_world
        mesh = ev.to_mesh()
        try:
            for v in mesh.vertices:
                wc = mw @ v.co
                xs.append(wc.x)
                ys.append(wc.y)
                zs.append(wc.z)
        finally:
            ev.to_mesh_clear()
    return Vector((min(xs), min(ys), min(zs))), Vector((max(xs), max(ys), max(zs)))


def head_mesh_bounds(meshes: list[bpy.types.Object], body_bmax: Vector) -> tuple[Vector, Vector] | None:
    head_objs = [o for o in meshes if "head" in o.name.lower()]
    if not head_objs:
        return None
    return world_bounds(head_objs)


def head_bone_world_pos(armatures: list[bpy.types.Object]) -> Vector | None:
    for arm in armatures:
        if not arm.data or not arm.pose:
            continue
        for pb in arm.pose.bones:
            if pb.name.lower() == "head":
                return arm.matrix_world @ pb.head
    return None


def look_at(obj: bpy.types.Object, target: Vector) -> None:
    direction = target - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def setup_lighting(center: Vector, front_dir: float) -> None:
    # World neutral ambient fill (subtle so flat-shaded facets read cleanly)
    world = bpy.data.worlds.new("PortraitWorld")
    bpy.context.scene.world = world
    bg = world.node_tree.nodes.get("Background") if world.node_tree else None
    if bg:
        bg.inputs[0].default_value = (0.94, 0.94, 0.96, 1.0)
        bg.inputs[1].default_value = 0.28

    def add_area(name: str, loc: Vector, energy: float, size: float, color: tuple[float, float, float]):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name=name, object_data=ld)
        bpy.context.scene.collection.objects.link(lo)
        lo.location = loc
        look_at(lo, center)

    add_area("KeyLight", center + Vector((1.0, front_dir * 2.1, 0.65)), 30.0, 1.4, (1.0, 0.96, 0.90))
    add_area("FillLight", center + Vector((-1.4, front_dir * 1.5, 0.15)), 14.0, 1.8, (0.86, 0.92, 1.0))
    add_area("RimLight", center + Vector((-0.5, -front_dir * 1.8, 0.9)), 16.0, 1.3, (1.0, 0.98, 0.94))


def render_portrait(key: str, glb_name: str, flip_y: bool) -> None:
    glb_path = os.path.join(NPCS_DIR, glb_name)
    out_path = os.path.join(OUT_DIR, f"{key}.webp")
    if not os.path.exists(glb_path):
        raise FileNotFoundError(f"Missing GLB: {glb_path}")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    # Import GLB
    bpy.ops.import_scene.gltf(filepath=glb_path)

    meshes = [o for o in scene.objects if o.type == "MESH"]
    armatures = [o for o in scene.objects if o.type == "ARMATURE"]
    if not meshes:
        raise RuntimeError(f"No meshes imported from {glb_path}")

    bmin, bmax = world_bounds(meshes)
    height = max(0.2, bmax.z - bmin.z)
    cx = (bmin.x + bmax.x) * 0.5
    cy = (bmin.y + bmax.y) * 0.5

    tune = HEAD_FRAMING.get(key, {})
    top_pad = tune.get("top_pad", 0.06)
    bot_ratio = tune.get("bot_ratio", 0.66)
    scale_mult = tune.get("scale", 1.0)

    # Frame tightly from upper chest/shoulders to top of hat/hair (vertex-accurate!)
    hbounds = head_mesh_bounds(meshes, bmax)
    if hbounds is not None:
        hmin, hmax = hbounds
        z_head_h = max(0.2, hmax.z - hmin.z)
        z_top = max(bmax.z, hmax.z) + top_pad * z_head_h * 0.7
        z_bot = min(hmin.z - z_head_h * 0.42, bmin.z + bot_ratio * height)
        cx = (hmin.x + hmax.x) * 0.5
        cy = (hmin.y + hmax.y) * 0.5
        span = max(z_top - z_bot, (hmax.x - hmin.x) * 1.25, 0.52) * scale_mult
    else:
        z_top = bmax.z + top_pad * height * 0.5
        z_bot = bmin.z + bot_ratio * height
        hb = head_bone_world_pos(armatures)
        if hb is not None:
            cx = cx * 0.3 + hb.x * 0.7
            cy = cy * 0.3 + hb.y * 0.7
        span = max(z_top - z_bot, (bmax.x - bmin.x) * 0.85, 0.52) * scale_mult

    # Also ensure full portrait frame bottom doesn't exceed z_bot when centered on target_z
    target_z = (z_top + z_bot) * 0.5
    target = Vector((cx, cy, target_z))

    # NPCs face -Y in Blender (glTF +Z forward -> -Y on import). Use --flip-y to swap to +Y.
    front_dir = 1.0 if flip_y else -1.0

    # Orthographic front portrait camera for clean, undistorted framing
    cam_data = bpy.data.cameras.new("PortraitCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = span
    cam_data.clip_start = 0.05
    cam_data.clip_end = 20.0
    cam_obj = bpy.data.objects.new("PortraitCam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = Vector((cx, cy + front_dir * 3.0, target_z))
    look_at(cam_obj, target)
    scene.camera = cam_obj

    setup_lighting(target, front_dir)

    # Render settings: EEVEE, Standard view transform, transparent RGBA WebP
    engine = choose_engine(scene)
    scene.render.engine = engine
    if hasattr(scene, "eevee") and hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 16
    scene.render.resolution_x = 256
    scene.render.resolution_y = 256
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0

    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.quality = 90
    scene.render.filepath = out_path

    bpy.ops.render.render(write_still=True)
    size_kb = os.path.getsize(out_path) / 1024.0 if os.path.exists(out_path) else 0.0
    print(f"[portrait] {key} <- {glb_name} ({engine}, ortho={span:.2f}, z={z_bot:.2f}..{z_top:.2f}) -> {size_kb:.1f} KiB")


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    only, flip_y = parse_args()
    items = [(k, f) for k, f in PORTRAIT_MAP if (only is None or k in only)]
    if not items:
        raise ValueError(f"No matching portraits for --only={only}")
    for key, glb_name in items:
        render_portrait(key, glb_name, flip_y)
    print(f"[portrait] Done: rendered {len(items)} portrait(s) into {OUT_DIR}")


if __name__ == "__main__":
    main()
