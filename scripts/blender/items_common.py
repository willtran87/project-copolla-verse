"""Shared Blender 5.1 helper library for low-poly, high-detail faceted 3D item models.

All items follow the Copolla-verse style:
  - Faceted low-poly geometry (`faceted=True`) with layered multi-part silhouettes
  - Flat-tone, non-glowing 5-slot PBR materials (`core.make_pbr_materials`)
  - Z-up, -Y hero front, cleanly grounded at Z = 0
  - Exported to `public/models/items/<item_id>.glb` (+ `.blend` in `models/blend/items/`)
  - Transparent 192x192 RGBA studio icons in `public/models/items/icons/<item_id>.png`
"""

from __future__ import annotations

import math
import os
import shutil

import bpy
import numpy as np
from mathutils import Euler, Vector

from blender import core

ITEMS_GLB_DIR = os.path.join(core.PUBLIC_MODELS_DIR, "items")
ITEMS_ICON_DIR = os.path.join(ITEMS_GLB_DIR, "icons")
ITEMS_BLEND_DIR = os.path.join(core.BLEND_DIR, "items")


def ensure_item_dirs(*extra_dirs: str) -> None:
    for d in (ITEMS_GLB_DIR, ITEMS_ICON_DIR, ITEMS_BLEND_DIR, core.PREVIEW_DIR, *extra_dirs):
        if d:
            os.makedirs(d, exist_ok=True)


def compute_scene_bounds(objects: list[bpy.types.Object]) -> tuple[Vector, Vector, Vector, Vector]:
    """Return (min_co, max_co, center, size) across mesh vertices in world space."""
    xs: list[float] = []
    ys: list[float] = []
    zs: list[float] = []
    bpy.context.view_layer.update()
    for ob in objects:
        if ob is None or ob.type != "MESH" or ob.data is None:
            continue
        mw = ob.matrix_world
        for v in ob.data.vertices:
            co = mw @ v.co
            xs.append(co.x)
            ys.append(co.y)
            zs.append(co.z)
    if not xs:
        z = Vector((0.0, 0.0, 0.0))
        return z, z, z, Vector((0.2, 0.2, 0.2))
    mn = Vector((min(xs), min(ys), min(zs)))
    mx = Vector((max(xs), max(ys), max(zs)))
    return mn, mx, (mn + mx) * 0.5, (mx - mn)


def normalize_ground_and_center(objects: list[bpy.types.Object], ground_z: float = 0.0) -> tuple[Vector, Vector]:
    """Shift mesh vertices so XY bounding-box center is (0, 0) and bottom sits at Z = ground_z."""
    mn, mx, ctr, size = compute_scene_bounds(objects)
    shift = Vector((-ctr.x, -ctr.y, ground_z - mn.z))
    if shift.length > 1e-6:
        for ob in objects:
            if ob is None or ob.type != "MESH" or ob.data is None:
                continue
            mw_inv = ob.matrix_world.inverted()
            local_shift = mw_inv.to_3x3() @ shift
            for v in ob.data.vertices:
                v.co += local_shift
            ob.data.update()
    _, _, new_ctr, new_size = compute_scene_bounds(objects)
    return new_ctr, new_size


def add_bevel_cylinder(
    part: core.Part,
    z0: float,
    z1: float,
    r: float,
    pal: str,
    segs: int = 10,
    bevel: float = 0.012,
    cap_bot: bool = True,
    cap_top: bool = True,
    cx: float = 0.0,
    cy: float = 0.0,
    r_top: float | None = None,
    pal_bevel: str | None = None,
) -> None:
    """Create a crisp faceted cylinder with chamfered bottom/top rims along Z."""
    rt = r if r_top is None else r_top
    b = min(bevel, abs(z1 - z0) * 0.32, r * 0.35, rt * 0.35)
    b = max(0.0, b)
    if b <= 1e-4:
        rings = [
            core.ellipse_ring(cx, cy, z0, r, r, segs),
            core.ellipse_ring(cx, cy, z1, rt, rt, segs),
        ]
        part.loft(rings, pal, closed=True, cap_start=pal if cap_bot else None, cap_end=pal if cap_top else None)
        return

    r_bot_in = max(0.004, r - b * 0.85)
    r_top_in = max(0.004, rt - b * 0.85)
    rings = [
        core.ellipse_ring(cx, cy, z0, r_bot_in, r_bot_in, segs),
        core.ellipse_ring(cx, cy, z0 + b, r, r, segs),
        core.ellipse_ring(cx, cy, z1 - b, rt, rt, segs),
        core.ellipse_ring(cx, cy, z1, r_top_in, r_top_in, segs),
    ]
    if pal_bevel and pal_bevel != pal:
        def _pal(k, _i):
            return pal if k == 1 else pal_bevel
        part.loft(rings, _pal, closed=True, cap_start=pal if cap_bot else None, cap_end=pal if cap_top else None)
    else:
        part.loft(rings, pal, closed=True, cap_start=pal if cap_bot else None, cap_end=pal if cap_top else None)


def add_torus_ring(
    part: core.Part,
    center: tuple[float, float, float] | Vector,
    major_r: float,
    minor_r: float,
    pal: str,
    major_segs: int = 14,
    minor_segs: int = 6,
    axis: str = "Z",
    rot_euler: tuple[float, float, float] | None = None,
) -> None:
    """Create a closed faceted torus ring aligned to axis ('X', 'Y', or 'Z') or rot_euler."""
    c = Vector(center)
    if rot_euler is not None:
        rmat = Euler(rot_euler, "XYZ").to_matrix()
    elif axis.upper() == "X":
        rmat = Euler((0.0, math.pi * 0.5, 0.0), "XYZ").to_matrix()
    elif axis.upper() == "Y":
        rmat = Euler((math.pi * 0.5, 0.0, 0.0), "XYZ").to_matrix()
    else:
        rmat = Euler((0.0, 0.0, 0.0), "XYZ").to_matrix()

    ring_verts: list[list] = []
    for i in range(major_segs):
        phi = 2.0 * math.pi * i / major_segs
        cp, sp = math.cos(phi), math.sin(phi)
        rad_dir = Vector((cp, sp, 0.0))
        row = []
        for j in range(minor_segs):
            th = 2.0 * math.pi * j / minor_segs
            local = rad_dir * (major_r + minor_r * math.cos(th)) + Vector((0.0, 0.0, minor_r * math.sin(th)))
            row.append(part.vert(c + (rmat @ local)))
        ring_verts.append(row)

    for i in range(major_segs):
        inext = (i + 1) % major_segs
        a = ring_verts[i]
        b = ring_verts[inext]
        for j in range(minor_segs):
            jnext = (j + 1) % minor_segs
            part.face((a[j], a[jnext], b[jnext], b[j]), pal)


def add_gear_or_knurl(
    part: core.Part,
    center: tuple[float, float, float] | Vector,
    r_inner: float,
    r_outer: float,
    height: float,
    teeth: int,
    pal: str,
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
    tooth_duty: float = 0.45,
) -> None:
    """Create a faceted gear, fluted grip collar, or knurled ring."""
    c = Vector(center)
    rmat = Euler(rot_euler, "XYZ").to_matrix()
    hz = height * 0.5
    steps = max(6, int(teeth))
    bot_pts = []
    top_pts = []
    step_ang = 2.0 * math.pi / steps
    half_tooth = step_ang * max(0.15, min(0.75, tooth_duty)) * 0.5
    # Build alternating inner/outer stepped gear profile (4 verts per tooth)
    for k in range(steps):
        a0 = k * step_ang
        angles_radii = [
            (a0 - half_tooth * 1.15, r_inner),
            (a0 - half_tooth * 0.65, r_outer),
            (a0 + half_tooth * 0.65, r_outer),
            (a0 + half_tooth * 1.15, r_inner),
        ]
        for ang, rad in angles_radii:
            lx = rad * math.cos(ang)
            ly = rad * math.sin(ang)
            bot_pts.append(c + rmat @ Vector((lx, ly, -hz)))
            top_pts.append(c + rmat @ Vector((lx, ly, hz)))

    part.loft([bot_pts, top_pts], pal, closed=True, cap_start=pal, cap_end=pal)


def add_star_crystal(
    part: core.Part,
    center: tuple[float, float, float] | Vector,
    r_outer: float,
    r_inner: float,
    thickness: float,
    points: int,
    pal: str,
    pal_core: str | None = None,
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> None:
    """Build a double-pyramid faceted multi-point crystal star oriented in XY (thick along Y if rot_euler rotates)."""
    c = Vector(center)
    rmat = Euler(rot_euler, "XYZ").to_matrix()
    n_pts = max(4, int(points))
    half_t = thickness * 0.5
    rim = []
    for i in range(n_pts * 2):
        ang = math.pi * 0.5 + math.pi * i / n_pts
        rad = r_outer if (i % 2 == 0) else r_inner
        p = c + rmat @ Vector((rad * math.cos(ang), rad * math.sin(ang), 0.0))
        rim.append(part.vert(p))
    top_v = part.vert(c + rmat @ Vector((0.0, 0.0, half_t)))
    bot_v = part.vert(c + rmat @ Vector((0.0, 0.0, -half_t)))
    p_face = pal_core or pal
    m = len(rim)
    for i in range(m):
        j = (i + 1) % m
        part.face((rim[i], rim[j], top_v), pal if i % 2 == 0 else p_face)
        part.face((rim[j], rim[i], bot_v), p_face if i % 2 == 0 else pal)


def _draw_panel_border(arr: np.ndarray, border_rgb: tuple[float, float, float] = (0.76, 0.81, 0.88)) -> np.ndarray:
    out = arr.copy()
    col = np.array(border_rgb, dtype=np.float32)
    out[:2, :, :] = col
    out[-2:, :, :] = col
    out[:, :2, :] = col
    out[:, -2:, :] = col
    return out


def export_item_and_render(
    item_id: str,
    arm: bpy.types.Object | None,
    objects: list[bpy.types.Object],
    tmp_dir: str,
    also_root_glb: str | None = None,
    azim: float = 28.0,
    elev: float = 20.0,
    icon_size: int = 192,
    panel_size: int = 260,
    auto_ground: bool = True,
) -> np.ndarray:
    """Export .blend + .glb, copy optional root GLB, render 192x192 RGBA icon, return RGB contact-sheet tile."""
    ensure_item_dirs(tmp_dir)
    if auto_ground and arm is None:
        ctr, size = normalize_ground_and_center(objects, ground_z=0.0)
    else:
        _, _, ctr, size = compute_scene_bounds(objects)

    blend_path = os.path.join(ITEMS_BLEND_DIR, f"{item_id}.blend")
    glb_path = os.path.join(ITEMS_GLB_DIR, f"{item_id}.glb")
    core.export_model(arm, objects, blend_path, glb_path)
    if also_root_glb:
        root_abs = os.path.abspath(also_root_glb)
        os.makedirs(os.path.dirname(root_abs), exist_ok=True)
        shutil.copy2(os.path.abspath(glb_path), root_abs)
        print(f"Copied {glb_path} -> {root_abs}")

    # Studio 3-point lighting & ortho camera render (no emissive/bloom)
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

    world = bpy.data.worlds.new(f"ItemWorld_{item_id}")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
        bg.inputs[1].default_value = 0.85
    scene.world = world

    sun_data = bpy.data.lights.new("ItemKeySun", "SUN")
    sun_data.energy = 1.18
    sun = bpy.data.objects.new("ItemKeySun", sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((0.42, 0.58, -0.70)).to_track_quat("-Z", "Y").to_euler()

    fill_data = bpy.data.lights.new("ItemFillSun", "SUN")
    fill_data.energy = 0.45
    fill_sun = bpy.data.objects.new("ItemFillSun", fill_data)
    scene.collection.objects.link(fill_sun)
    fill_sun.rotation_euler = Vector((-0.65, 0.55, -0.45)).to_track_quat("-Z", "Y").to_euler()

    rim_data = bpy.data.lights.new("ItemRimSun", "SUN")
    rim_data.energy = 0.52
    rim_sun = bpy.data.objects.new("ItemRimSun", rim_data)
    scene.collection.objects.link(rim_sun)
    rim_sun.rotation_euler = Vector((0.25, -0.80, -0.55)).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("ItemCam")
    cam_data.type = "ORTHO"
    ortho_scale = max(0.32, max(size.x, size.y, size.z) * 1.42)
    cam_data.ortho_scale = ortho_scale
    cam = bpy.data.objects.new("ItemCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    a, e = math.radians(azim), math.radians(elev)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.location = ctr + d * 8.0
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()

    # 1. Render transparent icon directly at icon_size x icon_size
    icon_abs = os.path.abspath(os.path.join(ITEMS_ICON_DIR, f"{item_id}.png"))
    scene.render.resolution_x = icon_size
    scene.render.resolution_y = icon_size
    scene.render.resolution_percentage = 100
    scene.render.filepath = icon_abs
    bpy.ops.render.render(write_still=True)

    # 2. Composite tile for preview sheet (render at panel_size if different)
    if panel_size != icon_size:
        tile_tmp = os.path.abspath(os.path.join(tmp_dir, f"_tmp_{item_id}_tile.png"))
        scene.render.resolution_x = panel_size
        scene.render.resolution_y = panel_size
        scene.render.filepath = tile_tmp
        bpy.ops.render.render(write_still=True)
        rgb, alpha = core._load_image_rgba(tile_tmp)
        if os.path.exists(tile_tmp):
            os.remove(tile_tmp)
    else:
        rgb, alpha = core._load_image_rgba(icon_abs)

    # Cleanup lights/cam/world
    for ob in (sun, fill_sun, rim_sun, cam):
        bpy.data.objects.remove(ob, do_unlink=True)
    for lgt in (sun_data, fill_data, rim_data):
        bpy.data.lights.remove(lgt)
    bpy.data.cameras.remove(cam_data)
    scene.world = None
    bpy.data.worlds.remove(world)

    backdrop = np.array([0.91, 0.94, 0.97], dtype=np.float32)
    comp = rgb * alpha[..., None] + backdrop * (1.0 - alpha[..., None])
    return _draw_panel_border(comp)


def save_contact_sheet(panels: list[np.ndarray], out_png: str, cols: int = 5) -> None:
    """Stitch square tile panels into a grid and write PNG via core._save_png."""
    if not panels:
        return
    h, w, c = panels[0].shape
    backdrop = np.full((h, w, c), [0.91, 0.94, 0.97], dtype=np.float32)
    rows: list[np.ndarray] = []
    for idx in range(0, len(panels), cols):
        row_panels = list(panels[idx : idx + cols])
        while len(row_panels) < cols:
            row_panels.append(backdrop)
        rows.append(np.hstack(row_panels))
    sheet = np.vstack(rows)
    core._save_png(sheet, out_png)
    print(f"Saved contact sheet {out_png} ({sheet.shape[1]}x{sheet.shape[0]})")
