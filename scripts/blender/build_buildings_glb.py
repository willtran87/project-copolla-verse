"""Build and export the 6 hero building & landmark GLB models in Blender 5.1.

Outputs:
  - models/blend/{lab_building,joecenter,joemart,gym_gate,healing_shrine,summit_altar}.blend
  - public/models/props/{lab_building,joecenter,joemart,gym_gate,healing_shrine,summit_altar}.glb
  - models/previews/buildings_sheet.png (2x3 preview sheet)

Conventions:
  - Blender Z-up, front faces -Y, grounded solidly at Z = 0.
  - Multi-material PBR richness per building:
      1. Matte plaster/stone  (roughness=0.78, metallic=0.02)
      2. Semi-gloss roof/trim (roughness=0.40, metallic=0.14)
      3. Reflective glass     (roughness=0.15, metallic=0.22)
      4. Emissive glow        (make_glow_material)
  - All meshes are closed manifold 3D solids (backface culling enabled).
"""

from __future__ import annotations

import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core  # noqa: E402

PROPS_OUT_DIR = os.path.join(core.PUBLIC_MODELS_DIR, "props")

def _limb(part, pts_radii, pal, **kwargs):
    import inspect
    if "smooth_path" in inspect.signature(part.limb).parameters:
        kwargs.setdefault("smooth_path", False)
    return part.limb(pts_radii, pal, **kwargs)



def make_glow_material(name: str, strength: float = 0.85, roughness: float = 0.30):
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


def make_building_materials(prefix: str, glow_strength: float = 0.85):
    return {
        "wall": core.make_palette_material(f"Mat_{prefix}_Wall", roughness=0.78, metallic=0.02),
        "trim": core.make_palette_material(f"Mat_{prefix}_Trim", roughness=0.40, metallic=0.14),
        "glass": core.make_palette_material(f"Mat_{prefix}_Glass", roughness=0.15, metallic=0.22),
        "glow": make_glow_material(f"Mat_{prefix}_Glow", strength=glow_strength, roughness=0.28),
    }


def make_parts(prefix: str):
    return {
        "wall": core.Part(f"{prefix}_Wall"),
        "trim": core.Part(f"{prefix}_Trim"),
        "glass": core.Part(f"{prefix}_Glass"),
        "glow": core.Part(f"{prefix}_Glow"),
    }


def _call_finalize(part, mat, col, **kwargs):
    import inspect
    if "faceted" in inspect.signature(core.finalize).parameters:
        kwargs.setdefault("faceted", True)
    return core.finalize(part, mat, col, **kwargs)


def finalize_parts(parts: dict[str, core.Part], mats: dict, col, seed_base: int):
    specs = [
        ("wall", 0.020, 0.74),
        ("trim", 0.016, 0.78),
        ("glass", 0.010, 0.84),
        ("glow", 0.012, 0.92),
    ]
    for idx, (key, jitter, shade_min) in enumerate(specs):
        part = parts[key]
        if len(part.bm.faces) > 0:
            _call_finalize(part, mats[key], col, seed=seed_base + idx, jitter=jitter, shade_min=shade_min)
        else:
            part.bm.free()


# --------------------------------------------------------------------------------------
# Shared architectural geometry helpers (closed manifold solids)
# --------------------------------------------------------------------------------------
def chamfer_rect_ring(cx: float, cy: float, z: float, hw: float, hd: float, cham: float):
    """8-point octagonal/chamfered rectangle ring ordered CCW in XY."""
    c = min(cham, hw * 0.45, hd * 0.45)
    return [
        Vector((cx - hw + c, cy - hd, z)),
        Vector((cx + hw - c, cy - hd, z)),
        Vector((cx + hw, cy - hd + c, z)),
        Vector((cx + hw, cy + hd - c, z)),
        Vector((cx + hw - c, cy + hd, z)),
        Vector((cx - hw + c, cy + hd, z)),
        Vector((cx - hw, cy + hd - c, z)),
        Vector((cx - hw, cy - hd + c, z)),
    ]


def fluted_ring(cx: float, cy: float, z: float, r_outer: float, r_inner: float, flutes: int = 8):
    """Alternating ridge/groove ring for fluted classical columns & obelisks."""
    n = flutes * 2
    pts = []
    for i in range(n):
        a = -math.pi / 2 + 2.0 * math.pi * i / n
        r = r_outer if i % 2 == 0 else r_inner
        pts.append(Vector((cx + r * math.cos(a), cy + r * math.sin(a), z)))
    return pts


def add_sculpted_heart(
    part: core.Part,
    center: tuple[float, float, float],
    scale: float,
    depth: float,
    pal: str,
    rot_z: float = 0.0,
):
    """Build a plump, faceted 3D heart solid via beveled multi-ring loft along local Y."""
    cx, cy, cz = center
    rot = Matrix.Rotation(rot_z, 3, "Z")

    # Parametric heart curve in XZ, normalized to ~[-1, 1]
    n_pts = 16
    outline = []
    for i in range(n_pts):
        t = 2.0 * math.pi * i / n_pts
        hx = 16.0 * (math.sin(t) ** 3)
        hz = 13.0 * math.cos(t) - 5.0 * math.cos(2 * t) - 2.0 * math.cos(3 * t) - math.cos(4 * t)
        outline.append((hx / 16.5, (hz + 2.0) / 16.0))

    # Flip order so ring is CCW when viewed from -Y
    outline = list(reversed(outline))

    layers = [
        (-depth * 0.50, 0.58),
        (-depth * 0.25, 0.94),
        (0.0, 1.00),
        (depth * 0.25, 0.94),
        (depth * 0.50, 0.58),
    ]
    rings = []
    for dy, s_fac in layers:
        ring = []
        for ox, oz in outline:
            local = Vector((ox * scale * s_fac, dy, oz * scale * s_fac))
            ring.append(Vector((cx, cy, cz)) + rot @ local)
        rings.append(ring)

    # Note: loft caps front/back cleanly
    part.loft(rings, pal, closed=True, cap_start=pal, cap_end=pal)


def add_joeball_crest(
    p_trim: core.Part,
    p_glow: core.Part,
    center: tuple[float, float, float],
    radius: float,
    depth: float,
    pal_top: str,
    pal_bot: str,
    pal_band: str,
    pal_glow: str,
    facing_y: float = -1.0,
):
    """Build a crisp 3D relief Joeball medallion facing -Y (or +Y)."""
    cx, cy, cz = center
    segs = 12
    # Back housing disc
    p_trim.cone(
        (cx, cy - facing_y * depth * 0.15, cz),
        (cx, cy + facing_y * depth * 0.55, cz),
        radius * 1.06,
        pal_band,
        segs=segs,
        up_hint=Vector((0, 0, 1)),
        r_tip=radius * 0.96,
    )
    # Upper & lower half-discs built from polygonal plates (slightly separated inside band)
    half_pts_top = []
    half_pts_bot = []
    n_arc = 7
    z_gap = radius * 0.08
    for i in range(n_arc):
        a = math.pi * i / (n_arc - 1)
        half_pts_top.append(Vector((cx + radius * 0.90 * math.cos(a), cy + facing_y * depth * 0.45, cz + z_gap + radius * 0.84 * math.sin(a))))
        half_pts_bot.append(Vector((cx + radius * 0.90 * math.cos(math.pi + a), cy + facing_y * depth * 0.45, cz - z_gap + radius * 0.84 * math.sin(math.pi + a))))
    vec = Vector((0.0, facing_y * depth * 0.40, 0.0))
    p_trim.plate(half_pts_top, vec, pal_top)
    p_trim.plate(half_pts_bot, vec, pal_bot)
    # Equatorial band bar
    p_trim.box((cx, cy + facing_y * depth * 0.72, cz), radius * 1.92, depth * 0.42, radius * 0.24, pal_band)
    # Center glowing jewel button
    p_glow.cone(
        (cx, cy + facing_y * depth * 0.75, cz),
        (cx, cy + facing_y * depth * 1.10, cz),
        radius * 0.34,
        pal_glow,
        segs=10,
        up_hint=Vector((0, 0, 1)),
        r_tip=radius * 0.24,
    )


def add_framed_window(
    p_wall: core.Part,
    p_trim: core.Part,
    p_glass: core.Part,
    p_glow: core.Part | None,
    center: tuple[float, float, float],
    width: float,
    height: float,
    normal_axis: str,
    normal_sign: float,
    pal_frame: str,
    pal_sill: str,
    pal_glass: str,
    pal_glow: str | None = None,
    mullions_x: int = 1,
    mullions_z: int = 1,
):
    """Build a framed, mullioned, sill-projecting window with reflective glass & optional transom glow."""
    cx, cy, cz = center
    frame_t = 0.07
    frame_d = 0.11

    def offset_pos(along: float, out: float, up: float):
        if normal_axis == "Y":
            return (cx + along, cy + normal_sign * out, cz + up)
        return (cx + normal_sign * out, cy + along, cz + up)

    def box_oriented(along: float, out: float, up: float, s_along: float, s_out: float, s_up: float, part: core.Part, pal: str):
        pos = offset_pos(along, out, up)
        if normal_axis == "Y":
            part.box(pos, s_along, s_out, s_up, pal)
        else:
            part.box(pos, s_out, s_along, s_up, pal)

    # Outer frame jambs, lintel, and projecting sill
    box_oriented(-width * 0.5 + frame_t * 0.5, 0.04, 0.0, frame_t, frame_d, height, p_trim, pal_frame)
    box_oriented(width * 0.5 - frame_t * 0.5, 0.04, 0.0, frame_t, frame_d, height, p_trim, pal_frame)
    box_oriented(0.0, 0.05, height * 0.5 - frame_t * 0.4, width + 0.08, frame_d + 0.03, frame_t * 1.15, p_trim, pal_frame)
    box_oriented(0.0, 0.07, -height * 0.5 - 0.02, width + 0.16, frame_d + 0.10, frame_t * 1.25, p_wall, pal_sill)

    # Glass pane (plus optional warm glowing upper transom band)
    inner_w = width - frame_t * 1.6
    inner_h = height - frame_t * 1.6
    if p_glow is not None and pal_glow is not None:
        transom_h = inner_h * 0.28
        main_h = inner_h - transom_h - 0.03
        box_oriented(0.0, 0.02, -inner_h * 0.5 + main_h * 0.5, inner_w, 0.05, main_h, p_glass, pal_glass)
        box_oriented(0.0, 0.025, inner_h * 0.5 - transom_h * 0.5, inner_w, 0.05, transom_h, p_glow, pal_glow)
        # Transom divider bar
        box_oriented(0.0, 0.05, inner_h * 0.5 - transom_h - 0.015, inner_w + 0.02, 0.06, 0.045, p_trim, pal_frame)
    else:
        box_oriented(0.0, 0.02, 0.0, inner_w, 0.05, inner_h, p_glass, pal_glass)

    # Mullions
    for i in range(1, mullions_x + 1):
        ax = -inner_w * 0.5 + inner_w * (i / (mullions_x + 1))
        box_oriented(ax, 0.048, 0.0, 0.04, 0.05, inner_h, p_trim, pal_frame)
    for j in range(1, mullions_z + 1):
        az = -inner_h * 0.5 + inner_h * (j / (mullions_z + 1))
        box_oriented(0.0, 0.048, az, inner_w, 0.05, 0.04, p_trim, pal_frame)


def add_ac_unit(part_trim: core.Part, center: tuple[float, float, float], pal_body: str, pal_dark: str, rot_z: float = 0.0):
    """Compact rooftop/wall AC condenser unit with fan housing and grille."""
    cx, cy, cz = center
    rot = Matrix.Rotation(rot_z, 3, "Z")

    def place_box(lx, ly, lz, sx, sy, sz, pal):
        pos = Vector((cx, cy, cz)) + rot @ Vector((lx, ly, lz))
        part_trim.box(pos, sx, sy, sz, pal, rot_euler=(0.0, 0.0, rot_z))

    place_box(0.0, 0.0, 0.22, 0.68, 0.44, 0.44, pal_body)
    place_box(0.0, 0.0, 0.45, 0.72, 0.48, 0.05, pal_dark)
    # Fan shroud on -Y local face
    fan_c = Vector((cx, cy, cz)) + rot @ Vector((-0.12, -0.22, 0.23))
    fan_tip = Vector((cx, cy, cz)) + rot @ Vector((-0.12, -0.27, 0.23))
    part_trim.cone(fan_c, fan_tip, 0.14, pal_dark, segs=8, up_hint=Vector((0, 0, 1)), r_tip=0.12)
    # Louver fins
    for kz in (0.14, 0.23, 0.32):
        place_box(0.18, -0.22, kz, 0.20, 0.04, 0.04, pal_dark)


def add_lantern(
    p_trim: core.Part,
    p_glow: core.Part,
    anchor: tuple[float, float, float],
    pal_metal: str,
    pal_glow: str,
    scale: float = 1.0,
):
    """Hanging shrine lantern suspended beneath anchor point."""
    ax, ay, az = anchor
    p_trim.box((ax, ay, az - 0.06 * scale), 0.03 * scale, 0.03 * scale, 0.14 * scale, pal_metal)
    p_trim.cone((ax, ay, az - 0.11 * scale), (ax, ay, az - 0.18 * scale), 0.11 * scale, pal_metal, segs=6, r_tip=0.16 * scale)
    p_glow.cone((ax, ay, az - 0.17 * scale), (ax, ay, az - 0.35 * scale), 0.12 * scale, pal_glow, segs=6, r_tip=0.10 * scale)
    p_trim.cone((ax, ay, az - 0.34 * scale), (ax, ay, az - 0.41 * scale), 0.11 * scale, pal_metal, segs=6, r_tip=0.03 * scale)


# --------------------------------------------------------------------------------------
# 1. lab_building (~6.2m W x 5.0m D x 4.60m H)
# --------------------------------------------------------------------------------------
def build_lab_building() -> dict:
    pal = {
        "stone": "#8b95a7",
        "stone_hi": "#adb6c4",
        "stone_dk": "#5a6373",
        "wall": "#f1f5f9",
        "wall_dk": "#d6dfe9",
        "teal": "#266d78",
        "teal_hi": "#39909d",
        "teal_dk": "#18474f",
        "metal": "#94a3b8",
        "metal_dk": "#334155",
        "glass": "#56d4ff",
        "solar": "#1d4ed8",
        "cyan_glow": "#38e8ff",
        "warm_glow": "#fde68a",
        "gold": "#fbbf24",
    }
    col = core.reset_scene_state(pal)
    mats = make_building_materials("Lab", glow_strength=0.75)
    parts = make_parts("Lab")
    pw, pt, pg, pl = parts["wall"], parts["trim"], parts["glass"], parts["glow"]

    door_x = -0.53  # pokered 6-tile Lab (-0.70m / 8.26m = -0.0847 of 6.20m width)

    # 1. Stepped stone plinth & flush threshold steps at door_x (within plinth bounds)
    pw.box((0.0, 0.0, 0.12), 6.20, 5.00, 0.24, "stone_dk")
    pw.box((0.0, 0.0, 0.30), 5.98, 4.78, 0.14, "stone")
    pw.box((door_x, -2.40, 0.09), 1.84, 0.24, 0.18, "stone_dk")
    pw.box((door_x, -2.34, 0.22), 1.68, 0.18, 0.14, "stone_hi")

    # Foundation vents along front wings & sides
    for vx in (-2.28, -1.78, 0.96, 1.62, 2.28):
        pt.box((vx, -2.40, 0.22), 0.38, 0.06, 0.16, "metal_dk")
    for vy in (-1.35, 0.0, 1.35):
        for sx in (-3.00, 3.00):
            pt.box((sx, vy, 0.22), 0.06, 0.42, 0.16, "metal_dk")

    # 2. Main lab walls with recessed front vestibule alcove at door_x & corner pilasters
    pw.box((0.0, 0.11, 1.72), 5.82, 4.44, 2.74, "wall")
    # Left front wing [-2.91, door_x - 0.85 = -1.38] (w = 1.53, cx = -2.145)
    # Right front wing [door_x + 0.85 = 0.32, 2.91] (w = 2.59, cx = 1.615)
    pw.box((-2.145, -2.19, 1.72), 1.53, 0.22, 2.74, "wall")
    pw.box((1.615, -2.19, 1.72), 2.59, 0.22, 2.74, "wall")
    pw.box((door_x, -2.19, 2.72), 1.78, 0.22, 0.74, "wall")
    # Horizontal architectural wainscot band (sides, rear, & front wings)
    pw.box((0.0, 0.11, 0.86), 5.88, 4.50, 0.12, "wall_dk")
    pw.box((-2.155, -2.20, 0.86), 1.55, 0.24, 0.12, "wall_dk")
    pw.box((1.625, -2.20, 0.86), 2.61, 0.24, 0.12, "wall_dk")
    # Corner pilasters (fluted/chamfered corners)
    for sx in (-2.86, 2.86):
        for sy in (-2.24, 2.28):
            pw.box((sx, sy, 1.74), 0.34, 0.34, 2.78, "wall_dk")
            pw.box((sx, sy, 0.48), 0.40, 0.40, 0.22, "stone_hi")
            pt.box((sx, sy, 3.04), 0.38, 0.38, 0.16, "teal")
    # Entrance flanking pilasters at door_x +- 0.96
    for sx in (door_x - 0.96, door_x + 0.96):
        pw.box((sx, -2.28, 1.62), 0.22, 0.20, 2.52, "wall_dk")
        pt.box((sx, -2.28, 2.84), 0.26, 0.24, 0.14, "teal")

    # 3. Recessed glass automatic entry vestibule at door_x + awning & support brackets
    pt.box((door_x - 0.80, -2.29, 1.38), 0.14, 0.18, 2.16, "teal_dk")
    pt.box((door_x + 0.80, -2.29, 1.38), 0.14, 0.18, 2.16, "teal_dk")
    pt.box((door_x, -2.29, 2.40), 1.78, 0.18, 0.18, "teal_dk")
    # Recessed dark interior backdrop behind glass doors
    pt.box((door_x, -2.13, 1.34), 1.50, 0.06, 2.02, "metal_dk")
    # Recessed sliding double glass doors
    for dx in (-0.36, 0.36):
        sx = door_x + dx
        pg.box((sx, -2.20, 1.24), 0.66, 0.07, 1.80, "glass")
        pt.box((sx + (-0.18 if dx < 0 else 0.18), -2.24, 1.18), 0.04, 0.04, 0.36, "metal")
    pt.box((door_x, -2.19, 1.24), 0.06, 0.09, 1.84, "metal")
    pt.box((door_x, -2.22, 0.36), 1.58, 0.14, 0.06, "metal")
    # Glowing interior entry transom
    pl.box((door_x, -2.20, 2.22), 1.44, 0.06, 0.22, "cyan_glow")
    # Projecting sloped vestibule awning & diagonal steel brackets
    pt.box((door_x, -2.50, 2.45), 2.10, 0.56, 0.12, "teal", rot_euler=(0.14, 0.0, 0.0))
    pt.box((door_x, -2.52, 2.51), 2.14, 0.58, 0.05, "teal_hi", rot_euler=(0.14, 0.0, 0.0))
    for sx in (door_x - 0.88, door_x + 0.88):
        _limb(pt,
            [((sx, -2.30, 2.12), 0.035), ((sx, -2.68, 2.42), 0.035)],
            "metal",
            segs=6,
            cap_start="metal",
            cap_end="metal",
        )

    # 4. Framed mullioned multi-pane windows rebalanced around asymmetric door_x
    # 1 window on left wing [-2.69, -1.60], 2 windows on wider right wing [0.54, 2.69]
    for wx, ww in ((-2.145, 0.86), (1.10, 0.82), (2.13, 0.82)):
        add_framed_window(
            pw, pt, pg, pl,
            center=(wx, -2.29, 1.66),
            width=ww,
            height=1.10,
            normal_axis="Y",
            normal_sign=-1.0,
            pal_frame="teal",
            pal_sill="stone_hi",
            pal_glass="glass",
            pal_glow="warm_glow",
            mullions_x=1,
            mullions_z=1,
        )
    for sx, sign in ((-2.91, -1.0), (2.91, 1.0)):
        for sy in (-0.98, 0.96):
            add_framed_window(
                pw, pt, pg, pl,
                center=(sx, sy, 1.66),
                width=1.14,
                height=1.06,
                normal_axis="X",
                normal_sign=sign,
                pal_frame="teal",
                pal_sill="stone_hi",
                pal_glass="glass",
                pal_glow="cyan_glow",
                mullions_x=1,
                mullions_z=1,
            )
    # Rear lab windows
    for sx in (-1.65, 0.0, 1.65):
        add_framed_window(
            pw, pt, pg, None,
            center=(sx, 2.33, 1.72),
            width=1.00,
            height=0.92,
            normal_axis="Y",
            normal_sign=1.0,
            pal_frame="teal",
            pal_sill="stone_hi",
            pal_glass="glass",
            mullions_x=1,
            mullions_z=0,
        )

    # 5. Side research wing / exhaust pipes & AC condenser unit
    # Left (-X) research utility alcove + twin exhaust stacks
    pw.box((-2.92, 0.02, 1.25), 0.16, 1.02, 1.75, "wall_dk")
    pt.box((-2.98, 0.02, 2.14), 0.20, 1.08, 0.12, "teal")
    for py in (-0.28, 0.30):
        _limb(pt, 
            [
                ((-2.98, py, 0.42), 0.068),
                ((-2.98, py, 3.05), 0.068),
                ((-2.88, py, 3.42), 0.062),
            ],
            "metal",
            segs=8,
            cap_start="metal_dk",
            cap_end="metal_dk",
        )
        pt.cone((-2.88, py, 3.42), (-2.88, py, 3.56), 0.095, "metal_dk", segs=8, r_tip=0.065)

    # Right (+X) wall-mounted AC condenser unit + conduit pipe
    add_ac_unit(pt, (2.92, 0.02, 0.52), "wall_dk", "metal_dk", rot_z=math.pi / 2)
    pt.box((2.92, 0.02, 0.46), 0.18, 0.72, 0.08, "metal")
    _limb(pt, 
        [((2.96, -0.25, 0.96), 0.036), ((2.96, -0.25, 2.90), 0.036), ((2.82, -0.25, 3.16), 0.036)],
        "metal",
        segs=6,
        cap_start="metal",
        cap_end="metal",
    )

    # 6. Rooftop parapet wall with scalloped trim & cornice
    pw.box((0.0, 0.02, 3.12), 6.12, 4.92, 0.18, "wall_dk")
    pt.box((0.0, 0.02, 2.98), 5.96, 4.76, 0.12, "teal")
    # Roof deck slab
    pw.box((0.0, 0.02, 3.24), 5.84, 4.64, 0.10, "stone")
    # Parapet walls around perimeter
    pw.box((0.0, -2.36, 3.36), 6.08, 0.20, 0.30, "wall")
    pw.box((0.0, 2.40, 3.36), 6.08, 0.20, 0.30, "wall")
    pw.box((-2.94, 0.02, 3.36), 0.20, 4.64, 0.30, "wall")
    pw.box((2.94, 0.02, 3.36), 0.20, 4.64, 0.30, "wall")
    # Scalloped parapet coping blocks
    for sx in (-2.55, -1.70, -0.85, 0.0, 0.85, 1.70, 2.55):
        pt.box((sx, -2.36, 3.54), 0.56, 0.24, 0.09, "teal_hi")
        pt.box((sx, 2.40, 3.54), 0.56, 0.24, 0.09, "teal_hi")
    for sy in (-1.65, -0.55, 0.55, 1.65):
        pt.box((-2.94, sy, 3.54), 0.24, 0.62, 0.09, "teal_hi")
        pt.box((2.94, sy, 3.54), 0.24, 0.62, 0.09, "teal_hi")

    # 7. Glowing Copolla Lab crest sign aligned above the entrance
    pt.box((door_x, -2.40, 2.98), 2.18, 0.20, 0.58, "teal_dk")
    pt.box((door_x, -2.44, 2.98), 2.04, 0.14, 0.44, "metal_dk")
    pl.box((door_x, -2.48, 2.98), 1.84, 0.08, 0.30, "cyan_glow")
    # Sculpted crest emblem centered on sign
    pt.octa((door_x, -2.53, 2.98), 0.22, 0.08, 0.22, "gold")
    pl.octa((door_x, -2.56, 2.98), 0.11, 0.06, 0.11, "warm_glow")

    # 8. Ribbed geodesic glass observatory dome with metal ribs & collar
    dcx, dcy = -0.35, 0.18
    dome_segs = 12
    pt.loft(
        [
            core.ellipse_ring(dcx, dcy, 3.26, 1.56, 1.48, dome_segs),
            core.ellipse_ring(dcx, dcy, 3.48, 1.48, 1.40, dome_segs),
        ],
        "metal",
        cap_start="metal_dk",
        cap_end="metal",
    )
    pt.loft(
        [
            core.ellipse_ring(dcx, dcy, 3.46, 1.46, 1.38, dome_segs),
            core.ellipse_ring(dcx, dcy, 3.54, 1.40, 1.32, dome_segs),
        ],
        "teal",
        cap_start="teal",
        cap_end="teal",
    )
    # Glass dome shell
    dome_r = 1.34
    dome_h = 1.04
    dome_rings = []
    for k in range(4):
        phi = (math.pi / 2) * (k / 3.4)
        rad = dome_r * math.cos(phi)
        z = 3.52 + dome_h * math.sin(phi)
        dome_rings.append(core.ellipse_ring(dcx, dcy, z, rad, rad * 0.95, dome_segs))
    pg.loft(dome_rings, "glass", cap_start="glass", cap_end="glass")

    # Exterior geodesic metal ribs (6 meridian arches + equatorial ring)
    for m in range(6):
        ang = math.pi * m / 6.0
        ca, sa = math.cos(ang), math.sin(ang)
        pts_a = []
        pts_b = []
        for k in range(5):
            phi = (math.pi / 2) * (k / 4.0)
            rad = (dome_r + 0.03) * math.cos(phi)
            z = 3.52 + (dome_h + 0.025) * math.sin(phi)
            pts_a.append(((dcx + rad * ca, dcy + rad * 0.95 * sa, z), 0.035))
            if k > 0:
                pts_b.append(((dcx - rad * ca, dcy - rad * 0.95 * sa, z), 0.035))
        arc_pts = list(reversed(pts_b)) + pts_a
        _limb(pt, arc_pts, "metal_dk", segs=5, cap_start="metal_dk", cap_end="metal_dk", up_hint=Vector((-sa, ca, 0)))

    # Observatory dome apex cap + glowing cyan beacon
    pt.cone((dcx, dcy, 4.46), (dcx, dcy, 4.56), 0.24, "teal", segs=8, r_tip=0.14)
    pl.octa((dcx, dcy, 4.60), 0.14, 0.14, 0.09, "cyan_glow")

    # 9. Angled radar dish assembly on roof back-right
    rx, ry = 1.98, 1.32
    pt.cone((rx, ry, 3.26), (rx, ry, 3.92), 0.20, "metal_dk", segs=6, r_tip=0.10)
    pt.box((rx, ry, 3.94), 0.24, 0.22, 0.16, "teal")
    # Angled parabolic dish pointing toward -Y/-X sky
    dish_base = Vector((rx - 0.06, ry - 0.06, 4.04))
    dish_dir = Vector((-0.55, -0.58, 0.60)).normalized()
    dish_front = dish_base + dish_dir * 0.26
    pt.cone(dish_base, dish_front, 0.12, "metal", segs=10, up_hint=Vector((0, 0, 1)), r_tip=0.52)
    pt.cone(dish_front, dish_front + dish_dir * 0.34, 0.045, "gold", segs=6, up_hint=Vector((0, 0, 1)), r_tip=0.015)
    pl.octa(dish_front + dish_dir * 0.36, 0.06, 0.06, 0.06, "cyan_glow")

    # 10. Solar panel array on roof deck
    for sx, sy in ((1.85, -1.05), (1.85, -0.15), (-2.18, -1.10)):
        pt.box((sx, sy, 3.36), 0.88, 0.62, 0.12, "metal_dk", rot_euler=(0.35, 0.0, 0.0))
        pg.box((sx, sy, 3.41), 0.80, 0.54, 0.04, "solar", rot_euler=(0.35, 0.0, 0.0))

    finalize_parts(parts, mats, col, seed_base=400)
    return {"id": "lab_building", "target_z": 2.25, "ortho_scale": 7.8}


# --------------------------------------------------------------------------------------
# 2. joecenter (~6.2m W x 5.0m D x 4.72m H)
# --------------------------------------------------------------------------------------
def build_joecenter() -> dict:
    pal = {
        "stone": "#dce2ec",
        "stone_hi": "#f1f5f9",
        "stone_dk": "#94a3b8",
        "wall": "#fafbfc",
        "wall_shade": "#e5ebf3",
        "red": "#e12d39",
        "red_hi": "#f4525d",
        "red_dk": "#a81c26",
        "glass": "#67d7ff",
        "warm_glow": "#fde68a",
        "heart": "#ff4d94",
        "gold": "#fbbf24",
        "wood": "#8d5b34",
        "leaf": "#3ca34d",
        "flower": "#f472b6",
    }
    col = core.reset_scene_state(pal)
    mats = make_building_materials("JoeCenter", glow_strength=0.90)
    parts = make_parts("JoeCenter")
    pw, pt, pg, pl = parts["wall"], parts["trim"], parts["glass"], parts["glow"]

    door_x = -0.80  # pokered 4-tile Center (-0.70m / 5.46m = -0.1282 of 6.20m width)

    # 1. Stepped plinth & flush entrance threshold step at door_x
    pw.box((0.0, 0.0, 0.12), 6.20, 5.00, 0.24, "stone_dk")
    pw.box((0.0, 0.0, 0.30), 5.96, 4.76, 0.14, "stone")
    pw.box((door_x, -2.40, 0.09), 1.96, 0.24, 0.18, "stone_dk")
    pw.box((door_x, -2.32, 0.22), 1.78, 0.18, 0.14, "stone_hi")

    # 2. Chamfered main clinic body with recessed entry vestibule shifted to door_x
    def clinic_ring(z: float, grow: float = 0.0):
        hw, hd, ch = 2.90 + grow, 2.26 + grow, 0.28
        cy = 0.04
        return [
            Vector((-hw + ch, cy - hd, z)),
            Vector((door_x - 0.70 - grow * 0.5, cy - hd, z)),
            Vector((door_x - 0.70 - grow * 0.5, cy - hd + 0.22, z)),
            Vector((door_x + 0.70 + grow * 0.5, cy - hd + 0.22, z)),
            Vector((door_x + 0.70 + grow * 0.5, cy - hd, z)),
            Vector((hw - ch, cy - hd, z)),
            Vector((hw, cy - hd + ch, z)),
            Vector((hw, cy + hd - ch, z)),
            Vector((hw - ch, cy + hd, z)),
            Vector((-hw + ch, cy + hd, z)),
            Vector((-hw, cy + hd - ch, z)),
            Vector((-hw, cy - hd + ch, z)),
        ]

    pw.loft([clinic_ring(0.35), clinic_ring(2.74)], "wall", cap_start="wall_shade", cap_end="wall")
    # Header above recessed entrance
    pw.box((door_x, -2.12, 2.52), 1.48, 0.22, 0.44, "wall")
    # Wainscot lower stone band
    pw.loft([clinic_ring(0.36, grow=0.04), clinic_ring(0.80, grow=0.04)], "wall_shade", cap_start="stone_dk", cap_end="stone")

    # 3. Twin red/white columns & recessed automatic sliding glass doors at door_x
    for sx in (door_x - 0.84, door_x + 0.84):
        pw.box((sx, -2.28, 0.48), 0.32, 0.34, 0.26, "stone_hi")
        pt.cone((sx, -2.28, 0.58), (sx, -2.28, 2.48), 0.14, "red", segs=10, r_tip=0.13)
        pw.cone((sx, -2.28, 1.48), (sx, -2.28, 1.66), 0.155, "wall", segs=10, r_tip=0.155)
        pw.box((sx, -2.28, 2.54), 0.34, 0.36, 0.16, "wall")

    # Entry portico arch header & recessed sliding glass doors (hollow frame)
    pt.box((door_x, -2.26, 2.42), 1.88, 0.34, 0.22, "red")
    pt.box((door_x - 0.66, -2.20, 1.36), 0.12, 0.16, 1.98, "red_dk")
    pt.box((door_x + 0.66, -2.20, 1.36), 0.12, 0.16, 1.98, "red_dk")
    pt.box((door_x, -2.20, 2.29), 1.48, 0.16, 0.16, "red_dk")
    pt.box((door_x, -2.02, 1.32), 1.28, 0.06, 1.86, "red_dk")
    for dx in (-0.30, 0.30):
        sx = door_x + dx
        pg.box((sx, -2.12, 1.22), 0.56, 0.08, 1.68, "glass")
        pw.box((sx + (-0.15 if dx < 0 else 0.15), -2.17, 1.16), 0.04, 0.04, 0.36, "wall")
    pw.box((door_x, -2.11, 1.22), 0.05, 0.09, 1.72, "wall")
    pl.box((door_x, -2.12, 2.14), 1.18, 0.06, 0.18, "warm_glow")

    # 4. Framed panoramic clinic windows rebalanced cleanly around door_x (1 left, 2 right)
    front_win_specs = [
        (-2.21, 0.64, 0, (-0.16, 0.16)),
        (0.86, 0.86, 1, (-0.24, 0.0, 0.24)),
        (1.96, 0.86, 1, (-0.24, 0.0, 0.24)),
    ]
    for wx, ww, mx, flower_offsets in front_win_specs:
        add_framed_window(
            pw, pt, pg, pl,
            center=(wx, -2.22, 1.64),
            width=ww,
            height=1.08,
            normal_axis="Y",
            normal_sign=-1.0,
            pal_frame="red",
            pal_sill="stone_hi",
            pal_glass="glass",
            pal_glow="warm_glow",
            mullions_x=mx,
            mullions_z=1,
        )
        # Flower planter box beneath window
        pw.box((wx, -2.36, 0.84), ww - 0.02, 0.28, 0.24, "stone")
        pt.box((wx, -2.36, 0.96), ww + 0.02, 0.32, 0.06, "wood")
        for fx in flower_offsets:
            pt.sphere((wx + fx, -2.36, 1.04), 0.13, 0.11, 0.11, "leaf", segs=6, rings=3)
            pl.octa((wx + fx, -2.38, 1.13), 0.052, 0.052, 0.05, "flower" if fx != 0.0 else "gold")

    # Side panoramic windows
    for sx, sign in ((-2.90, -1.0), (2.90, 1.0)):
        for sy in (-0.85, 0.90):
            add_framed_window(
                pw, pt, pg, pl,
                center=(sx, sy, 1.62),
                width=1.14,
                height=1.00,
                normal_axis="X",
                normal_sign=sign,
                pal_frame="red",
                pal_sill="stone_hi",
                pal_glass="glass",
                pal_glow="warm_glow",
                mullions_x=1,
                mullions_z=0,
            )

    # 5. White cornice band & rounded/chamfered coral-red domed-mansard roof
    pw.loft(
        [
            chamfer_rect_ring(0.0, 0.04, 2.68, 3.08, 2.44, 0.40),
            chamfer_rect_ring(0.0, 0.04, 2.86, 3.12, 2.48, 0.42),
        ],
        "wall",
        cap_start="wall_shade",
        cap_end="wall",
    )

    # Multi-tier curved mansard dome profile
    roof_tiers = [
        (2.84, 3.06, 2.42, 0.42),
        (3.36, 2.86, 2.22, 0.46),
        (3.84, 2.42, 1.84, 0.48),
        (4.18, 1.80, 1.32, 0.40),
        (4.32, 1.28, 0.90, 0.26),
    ]
    roof_rings = [chamfer_rect_ring(0.0, 0.04, z, hw, hd, ch) for (z, hw, hd, ch) in roof_tiers]
    pt.loft(roof_rings, lambda k, _i: "red_hi" if k in (1, 2) else "red", cap_start="red_dk", cap_end="red_dk")

    # Standing-seam coral roof ribs along the 8 chamfered corners
    for corner_idx in range(8):
        rib_pts = []
        for (z, hw, hd, ch) in roof_tiers[:4]:
            ring = chamfer_rect_ring(0.0, 0.04, z, hw + 0.03, hd + 0.03, ch)
            rib_pts.append((ring[corner_idx], 0.042))
        _limb(pt, rib_pts, "red_dk", segs=5, cap_start="red_dk", cap_end="red_dk")

    # Rooftop framed glass skylight cupola & side vents
    pw.box((0.0, 0.56, 4.36), 1.40, 0.88, 0.14, "wall")
    pg.box((0.0, 0.56, 4.46), 1.20, 0.70, 0.14, "glass")
    pt.box((0.0, 0.56, 4.53), 0.10, 0.72, 0.06, "red")

    # 6. Framed roof pediment + sculpted 3D glowing heart medallion aligned to door_x
    ped_pts = [
        Vector((door_x - 0.94, -2.54, 2.86)),
        Vector((door_x + 0.94, -2.54, 2.86)),
        Vector((door_x + 0.70, -2.54, 3.82)),
        Vector((door_x, -2.54, 4.14)),
        Vector((door_x - 0.70, -2.54, 3.82)),
    ]
    pw.plate(ped_pts, Vector((0.0, 0.85, 0.0)), "wall", pal_back="wall_shade")
    # Pediment outer trim arch
    _limb(pt,
        [
            ((door_x - 0.97, -2.56, 2.88), 0.065),
            ((door_x - 0.72, -2.56, 3.84), 0.065),
            ((door_x, -2.56, 4.17), 0.075),
            ((door_x + 0.72, -2.56, 3.84), 0.065),
            ((door_x + 0.97, -2.56, 2.88), 0.065),
        ],
        "red",
        segs=6,
        cap_start="red_dk",
        cap_end="red_dk",
    )
    # Recessed gold-rimmed clinic medallion housing + plump 3D glowing heart
    pt.cone((door_x, -2.54, 3.44), (door_x, -2.63, 3.44), 0.54, "gold", segs=12, up_hint=Vector((0, 0, 1)), r_tip=0.48)
    pt.cone((door_x, -2.61, 3.44), (door_x, -2.66, 3.44), 0.41, "wall", segs=12, up_hint=Vector((0, 0, 1)), r_tip=0.39)
    add_sculpted_heart(pl, (door_x, -2.72, 3.42), scale=0.31, depth=0.14, pal="heart")

    # 7. Rooftop beacon finial (~4.76m max height, cleanly in front of skylight)
    pw.cone((0.0, -0.48, 4.32), (0.0, -0.48, 4.48), 0.28, "gold", segs=8, r_tip=0.18)
    pt.octa((0.0, -0.48, 4.46), 0.22, 0.22, 0.06, "red")
    pl.octa((0.0, -0.48, 4.62), 0.16, 0.16, 0.18, "heart")

    finalize_parts(parts, mats, col, seed_base=410)
    return {"id": "joecenter", "target_z": 2.30, "ortho_scale": 7.8}


# --------------------------------------------------------------------------------------
# 3. joemart (~5.0m W x 4.2m D x 4.05m H)
# --------------------------------------------------------------------------------------
def build_joemart() -> dict:
    pal = {
        "stone": "#cbd5e1",
        "stone_hi": "#e2e8f0",
        "stone_dk": "#7c899c",
        "wall": "#f8fafc",
        "wall_dk": "#dbe4ef",
        "blue": "#2563eb",
        "blue_hi": "#3b82f6",
        "blue_dk": "#1d4ed8",
        "navy": "#1e293b",
        "glass": "#7dd3fc",
        "cyan_glow": "#38bdf8",
        "warm_glow": "#fef08a",
        "crate": "#b47b44",
        "crate_dk": "#7c4e24",
        "metal": "#94a3b8",
    }
    col = core.reset_scene_state(pal)
    mats = make_building_materials("JoeMart", glow_strength=0.82)
    parts = make_parts("JoeMart")
    pw, pt, pg, pl = parts["wall"], parts["trim"], parts["glass"], parts["glow"]

    door_x = -0.65  # pokered 4-tile Mart (-0.70m / 5.46m = -0.1282 of 5.00m width)

    # 1. Stepped stone base & flush threshold step at door_x
    pw.box((0.0, 0.0, 0.10), 5.00, 4.20, 0.20, "stone_dk")
    pw.box((0.0, 0.0, 0.25), 4.82, 4.02, 0.12, "stone")
    pw.box((door_x, -2.02, 0.08), 1.66, 0.20, 0.16, "stone_dk")
    pw.box((door_x, -1.96, 0.18), 1.50, 0.16, 0.12, "stone_hi")

    # 2. Main retail shop body with recessed front door at door_x & asymmetric storefront bays
    pw.box((0.0, 0.14, 1.42), 4.64, 3.62, 2.24, "wall")
    # Left apron [-2.16, -1.44] (cx = -1.805, w = 0.72), Right apron [0.15, 2.16] (cx = 1.155, w = 2.02)
    pw.box((-1.805, -1.76, 0.50), 0.72, 0.22, 0.40, "wall")
    pw.box((1.155, -1.76, 0.50), 2.02, 0.22, 0.40, "wall")
    pw.box((0.0, -1.76, 2.24), 4.64, 0.22, 0.60, "wall")
    # Vertical structural piers framing left window, entrance bay, and expanded right storefront
    for px, pw_x in ((-2.20, 0.24), (-1.36, 0.20), (0.06, 0.20), (2.20, 0.24)):
        pw.box((px, -1.76, 1.34), pw_x, 0.22, 1.48, "wall")
    for sx in (-2.28, 2.28):
        for sy in (-1.84, 1.92):
            pw.box((sx, sy, 1.44), 0.26, 0.26, 2.26, "wall_dk")
            pt.box((sx, sy, 2.48), 0.30, 0.30, 0.12, "blue")

    # 3. Recessed double glass entry doors at door_x with flush interior threshold mat
    pt.box((door_x - 0.62, -1.87, 1.28), 0.11, 0.16, 1.96, "blue_dk")
    pt.box((door_x + 0.62, -1.87, 1.28), 0.11, 0.16, 1.96, "blue_dk")
    pt.box((door_x, -1.87, 2.20), 1.38, 0.16, 0.14, "blue_dk")
    pt.box((door_x, -1.69, 1.24), 1.18, 0.06, 1.84, "navy")
    for dx in (-0.27, 0.27):
        sx = door_x + dx
        pg.box((sx, -1.79, 1.16), 0.50, 0.07, 1.60, "glass")
        pw.box((sx + (-0.14 if dx < 0 else 0.14), -1.84, 1.12), 0.04, 0.05, 0.42, "metal")
    pw.box((door_x, -1.78, 1.16), 0.05, 0.08, 1.64, "wall")
    pl.box((door_x, -1.79, 2.04), 1.10, 0.06, 0.18, "warm_glow")
    # Threshold mat tucked flush inside recessed entrance bay (never protruding past front wall)
    pt.box((door_x, -1.80, 0.26), 1.12, 0.16, 0.04, "navy")

    # 4. Storefront display windows: compact left bay + expanded right MART display window
    # Left display window (cx = -1.805, inner w = 0.56)
    lx = -1.805
    pt.box((lx, -1.70, 1.32), 0.54, 0.08, 1.12, "navy")
    for sz in (0.94, 1.28, 1.60):
        pw.box((lx, -1.78, sz), 0.48, 0.08, 0.04, "stone_hi")
        for bx, pk in ((-0.12, "blue_hi"), (0.12, "crate")):
            pt.box((lx + bx, -1.79, sz + 0.09), 0.14, 0.06, 0.14, pk)
    pt.box((lx - 0.28, -1.88, 1.32), 0.06, 0.14, 1.22, "blue")
    pt.box((lx + 0.28, -1.88, 1.32), 0.06, 0.14, 1.22, "blue")
    pt.box((lx, -1.89, 1.90), 0.64, 0.16, 0.08, "blue")
    pw.box((lx, -1.92, 0.69), 0.68, 0.22, 0.09, "stone_hi")
    pg.box((lx, -1.84, 1.77), 0.50, 0.04, 0.20, "glass")
    pg.box((lx - 0.16, -1.84, 1.24), 0.16, 0.04, 0.92, "glass")
    pg.box((lx + 0.16, -1.84, 1.24), 0.16, 0.04, 0.92, "glass")

    # Expanded right-hand storefront window & MART merchandise display (cx = +1.155, w = 1.76)
    rx = 1.155
    pt.box((rx, -1.70, 1.32), 1.66, 0.08, 1.12, "navy")
    for sz in (0.94, 1.28, 1.60):
        pw.box((rx, -1.78, sz), 1.56, 0.08, 0.04, "stone_hi")
        for bx, pk in ((-0.58, "blue_hi"), (-0.29, "crate"), (0.0, "wall"), (0.29, "blue_hi"), (0.58, "crate")):
            pt.box((rx + bx, -1.79, sz + 0.09), 0.17, 0.06, 0.14, pk)
    pt.box((rx - 0.86, -1.88, 1.32), 0.07, 0.14, 1.22, "blue")
    pt.box((rx + 0.86, -1.88, 1.32), 0.07, 0.14, 1.22, "blue")
    pt.box((rx, -1.89, 1.90), 1.84, 0.16, 0.08, "blue")
    pw.box((rx, -1.92, 0.69), 1.90, 0.22, 0.09, "stone_hi")
    for mx in (-0.29, 0.29):
        pt.box((rx + mx, -1.88, 1.32), 0.04, 0.10, 1.14, "blue")
    pg.box((rx, -1.84, 1.77), 1.64, 0.04, 0.20, "glass")
    pg.box((rx - 0.68, -1.84, 1.24), 0.24, 0.04, 0.92, "glass")
    pg.box((rx + 0.68, -1.84, 1.24), 0.24, 0.04, 0.92, "glass")

    # Side store windows (rear-half of sides so front/mid has room for vending machine & crates)
    for sx, sign in ((-2.33, -1.0), (2.33, 1.0)):
        add_framed_window(
            pw, pt, pg, pl,
            center=(sx, 0.85, 1.52),
            width=1.08,
            height=0.94,
            normal_axis="X",
            normal_sign=sign,
            pal_frame="blue",
            pal_sill="stone_hi",
            pal_glass="glass",
            pal_glow="warm_glow",
            mullions_x=1,
            mullions_z=0,
        )

    # 5. Sculpted curved/scalloped blue-and-white striped entrance awning centered at door_x
    n_stripes = 5
    aw_w = 1.75
    sw = aw_w / n_stripes
    for i in range(n_stripes):
        sx = door_x - aw_w * 0.5 + sw * (i + 0.5)
        pk = "blue" if i % 2 == 0 else "wall"
        target_part = pt if i % 2 == 0 else pw
        rings = [
            [
                Vector((sx - sw * 0.495, -1.88, 2.36)),
                Vector((sx + sw * 0.495, -1.88, 2.36)),
                Vector((sx + sw * 0.495, -1.88, 2.24)),
                Vector((sx - sw * 0.495, -1.88, 2.24)),
            ],
            [
                Vector((sx - sw * 0.495, -2.14, 2.26)),
                Vector((sx + sw * 0.495, -2.14, 2.26)),
                Vector((sx + sw * 0.495, -2.14, 2.15)),
                Vector((sx - sw * 0.495, -2.14, 2.15)),
            ],
            [
                Vector((sx - sw * 0.495, -2.35, 2.08)),
                Vector((sx + sw * 0.495, -2.35, 2.08)),
                Vector((sx + sw * 0.495, -2.35, 1.98)),
                Vector((sx - sw * 0.495, -2.35, 1.98)),
            ],
        ]
        target_part.loft(rings, pk, cap_start=pk, cap_end=pk)
        target_part.loft(
            [
                core.ellipse_ring(sx, -2.32, 1.99, sw * 0.44, 0.048, 8),
                core.ellipse_ring(sx, -2.32, 1.87, sw * 0.24, 0.028, 8),
            ],
            pk,
            cap_start=pk,
            cap_end=pk,
        )

    # Iron side brackets supporting entrance awning (mounted on door piers at -1.36 and +0.06)
    for sx in (door_x - 0.72, door_x + 0.72):
        _limb(pt,
            [((sx, -1.90, 1.76), 0.032), ((sx, -2.28, 2.03), 0.032)],
            "navy",
            segs=6,
            cap_start="navy",
            cap_end="navy",
        )
        pt.box((sx, -1.91, 1.76), 0.08, 0.08, 0.14, "navy")

    # 6. Stepped cobalt-blue mansard roof with ridge cap & corner fascia trim
    pw.box((0.0, 0.04, 2.54), 4.86, 4.06, 0.16, "wall")
    roof_tiers = [
        (2.60, 2.48, 2.06, 0.18),
        (3.12, 2.16, 1.76, 0.18),
        (3.56, 1.60, 1.22, 0.16),
    ]
    pt.loft(
        [chamfer_rect_ring(0.0, 0.04, z, hw, hd, ch) for (z, hw, hd, ch) in roof_tiers],
        lambda k, _i: "blue_hi" if k == 1 else "blue",
        cap_start="blue_dk",
        cap_end="blue_dk",
    )
    # Corner fascia ribs & stepped ridge cap
    for c_idx in range(8):
        rib = [
            (chamfer_rect_ring(0.0, 0.04, z, hw + 0.025, hd + 0.025, ch)[c_idx], 0.035)
            for (z, hw, hd, ch) in roof_tiers
        ]
        _limb(pt, rib, "blue_dk", segs=4, cap_start="blue_dk", cap_end="blue_dk")
    pw.box((0.0, 0.04, 3.63), 2.88, 2.14, 0.10, "wall_dk")
    pt.box((0.0, 0.04, 3.74), 2.40, 1.66, 0.12, "blue_dk")

    # 7. Rooftop AC unit (top at ~4.16m)
    add_ac_unit(pt, (0.68, 0.36, 3.68), "wall_dk", "navy", rot_z=0.0)

    # 8. Side delivery crates (+X) & vending machine (-X)
    # Vending machine on -X side
    pt.box((-2.35, -0.78, 0.92), 0.30, 0.70, 1.44, "blue")
    pl.box((-2.49, -0.78, 1.12), 0.06, 0.54, 0.72, "cyan_glow")
    pt.box((-2.49, -0.78, 0.48), 0.06, 0.46, 0.24, "navy")
    # Delivery crates on +X side
    pt.box((2.37, -0.68, 0.40), 0.38, 0.42, 0.42, "crate")
    pt.box((2.36, -1.14, 0.36), 0.34, 0.36, 0.34, "crate_dk", rot_euler=(0.0, 0.0, 0.18))
    pt.box((2.36, -0.70, 0.78), 0.32, 0.32, 0.34, "crate", rot_euler=(0.0, 0.0, -0.14))

    # 9. Bold framed glowing MART emblem signboard spanning entrance & right storefront display
    sign_cx = 0.15
    pt.box((sign_cx, -1.96, 2.98), 2.92, 0.22, 0.68, "blue_dk")
    pw.box((sign_cx, -2.00, 2.98), 2.78, 0.16, 0.54, "wall")
    pl.box((sign_cx, -2.04, 2.98), 2.60, 0.10, 0.40, "cyan_glow")
    # Sculpted 3D MART crest badge (M + Joeball + glowing chevrons)
    for mx in (sign_cx - 0.96, sign_cx - 0.68):
        pt.box((mx, -2.16, 2.98), 0.075, 0.08, 0.28, "blue_dk")
    _limb(pt, [((sign_cx - 0.96, -2.16, 3.10), 0.036), ((sign_cx - 0.82, -2.16, 2.95), 0.036), ((sign_cx - 0.68, -2.16, 3.10), 0.036)], "blue_dk", segs=4, cap_start="blue_dk", cap_end="blue_dk")
    add_joeball_crest(
        pt, pl,
        center=(sign_cx - 0.10, -2.08, 2.98),
        radius=0.20,
        depth=0.10,
        pal_top="blue",
        pal_bot="wall",
        pal_band="navy",
        pal_glow="warm_glow",
    )
    # Glowing indicator chevrons on right half of sign
    for dx in (0.48, 0.78, 1.08):
        pl.octa((sign_cx + dx, -2.10, 2.98), 0.10, 0.06, 0.15, "warm_glow")

    finalize_parts(parts, mats, col, seed_base=420)
    return {"id": "joemart", "target_z": 1.98, "ortho_scale": 6.8}


# --------------------------------------------------------------------------------------
# 4. gym_gate (~5.5m W x 4.95m H, pillars at X=+-2.15, clear central walkthrough)
# --------------------------------------------------------------------------------------
def build_gym_gate() -> dict:
    pal = {
        "stone": "#94a3b8",
        "stone_hi": "#cbd5e1",
        "stone_lt": "#e2e8f0",
        "stone_dk": "#475569",
        "gold": "#fbbf24",
        "gold_dk": "#b45309",
        "bronze": "#92400e",
        "banner": "#b91c1c",
        "banner_hi": "#dc2626",
        "flame": "#fde047",
        "ember": "#fb923c",
        "red_crest": "#ef4444",
    }
    col = core.reset_scene_state(pal)
    mats = make_building_materials("GymGate", glow_strength=0.95)
    parts = make_parts("GymGate")
    pw, pt, pg, pl = parts["wall"], parts["trim"], parts["glass"], parts["glow"]

    # 1. Twin monumental fluted stone pillars at X = +-2.15
    for side in (-1, 1):
        px = 2.15 * side
        # Tiered plinth base
        pw.box((px, 0.0, 0.16), 1.24, 1.32, 0.32, "stone_dk")
        pw.box((px, 0.0, 0.42), 1.08, 1.16, 0.22, "stone")
        pw.box((px, 0.0, 0.60), 0.96, 1.02, 0.14, "stone_hi")
        # Fluted octagonal column core + square pier backing so arch/spandrels seat cleanly
        pw.box((px, 0.0, 2.05), 0.72, 0.84, 2.84, "stone")
        flute_rings = [
            fluted_ring(px, 0.0, 0.66, 0.48, 0.40, flutes=8),
            fluted_ring(px, 0.0, 3.44, 0.45, 0.37, flutes=8),
        ]
        pw.loft(flute_rings, "stone_lt", cap_start="stone", cap_end="stone")
        # Mid-shaft bronze/gold collar band
        pt.loft(
            [
                fluted_ring(px, 0.0, 1.98, 0.50, 0.44, flutes=8),
                fluted_ring(px, 0.0, 2.14, 0.50, 0.44, flutes=8),
            ],
            "bronze",
            cap_start="bronze",
            cap_end="bronze",
        )
        # Carved impost shelf at arch springline + capital at top
        pw.box((px, 0.0, 2.74), 0.96, 1.04, 0.14, "stone_hi")
        pt.box((px, 0.0, 2.84), 1.00, 1.08, 0.07, "gold_dk")
        pt.box((px, 0.0, 3.52), 0.98, 1.04, 0.16, "gold_dk")
        pw.box((px, 0.0, 3.74), 1.12, 1.18, 0.28, "stone_hi")
        pt.box((px, 0.0, 3.94), 1.18, 1.24, 0.12, "bronze")

        # 2. Draped crimson victory banners hanging along inner face of pillars
        bx = 1.56 * side
        # Gold banner rod + end finials
        pt.cone((bx, -0.56, 3.18), (bx, 0.56, 3.18), 0.038, "gold", segs=6, r_tip=0.038)
        pt.octa((bx, -0.58, 3.18), 0.06, 0.06, 0.06, "gold_dk")
        pt.octa((bx, 0.58, 3.18), 0.06, 0.06, 0.06, "gold_dk")
        # Draped banner cloth (front & rear paired along pillar inner face, leaving [-1.45, 1.45] open)
        for by in (-0.30, 0.30):
            # Main banner body with swallowtail bottom
            banner_pts = [
                Vector((bx - 0.03, by - 0.21, 3.16)),
                Vector((bx - 0.03, by + 0.21, 3.16)),
                Vector((bx - 0.03, by + 0.21, 1.56)),
                Vector((bx - 0.03, by, 1.78)),
                Vector((bx - 0.03, by - 0.21, 1.56)),
            ]
            pt.plate(banner_pts, Vector((0.06, 0.0, 0.0)), "banner")
            # Gold fringe accent strip near bottom
            pt.box((bx, by, 1.88), 0.08, 0.40, 0.07, "gold")

        # 3. Twin glowing brazier torches atop the side piers (Z=4.00..4.88)
        pw.cone((px, 0.0, 4.00), (px, 0.0, 4.24), 0.34, "stone_dk", segs=8, r_tip=0.22)
        pt.cone((px, 0.0, 4.22), (px, 0.0, 4.42), 0.22, "bronze", segs=8, r_tip=0.40)
        pt.cone((px, 0.0, 4.40), (px, 0.0, 4.46), 0.42, "gold", segs=8, r_tip=0.38)
        pl.cone((px, 0.0, 4.42), (px, 0.0, 4.86), 0.24, "ember", segs=6)
        pl.octa((px, 0.0, 4.64), 0.17, 0.17, 0.24, "flame")

    # 4. True segmented curved stone arch with keystone (clear central span X=[-1.68, 1.68])
    arch_cx, arch_cz = 0.0, 2.75
    r_in, r_out = 1.68, 2.12
    n_voussoirs = 11
    # Recessed inner arch backing core so voussoir mortar joints have crisp relief
    core_segs = 14
    arch_core_in = [
        Vector((arch_cx - (r_in + 0.02) * math.cos(math.pi * k / core_segs), -0.40, arch_cz + (r_in + 0.02) * math.sin(math.pi * k / core_segs)))
        for k in range(core_segs + 1)
    ]
    arch_core_out = [
        Vector((arch_cx - (r_out - 0.04) * math.cos(math.pi * (core_segs - k) / core_segs), -0.40, arch_cz + (r_out - 0.04) * math.sin(math.pi * (core_segs - k) / core_segs)))
        for k in range(core_segs + 1)
    ]
    pw.plate(arch_core_in + arch_core_out, Vector((0.0, 0.80, 0.0)), "stone_dk")

    for i in range(n_voussoirs):
        gap = 0.014
        a0 = math.pi * (i / n_voussoirs) + gap
        a1 = math.pi * ((i + 1) / n_voussoirs) - gap
        is_keystone = i == n_voussoirs // 2
        ro = r_out + (0.14 if is_keystone else 0.0)
        ri = r_in - (0.06 if is_keystone else 0.0)
        pts = [
            Vector((arch_cx - ri * math.cos(a0), -0.48, arch_cz + ri * math.sin(a0))),
            Vector((arch_cx - ro * math.cos(a0), -0.48, arch_cz + ro * math.sin(a0))),
            Vector((arch_cx - ro * math.cos(a1), -0.48, arch_cz + ro * math.sin(a1))),
            Vector((arch_cx - ri * math.cos(a1), -0.48, arch_cz + ri * math.sin(a1))),
        ]
        depth_v = Vector((0.0, 0.96, 0.0))
        if is_keystone:
            pts_k = [p + Vector((0.0, -0.06, 0.0)) for p in pts]
            pt.plate(pts_k, Vector((0.0, 1.08, 0.0)), "gold_dk")
            pl.octa((0.0, -0.57, arch_cz + (ri + ro) * 0.5), 0.12, 0.06, 0.14, "flame")
        else:
            pk = "stone_lt" if i % 2 == 0 else "stone_hi"
            pw.plate(pts, depth_v, pk)

    # 5. Sculpted corner spandrels filling between arch extrados, pillars, and entablature
    entab_z = 3.92
    for side in (-1, 1):
        sp_pts = []
        # Outer upper corner safely inside pillar core
        sp_pts.append(Vector((1.92 * side, -0.34, entab_z + 0.02)))
        sp_pts.append(Vector((1.92 * side, -0.34, arch_cz)))
        # Follow arch curve from springline up to top near keystone
        for k in range(1, 6):
            ang = math.pi * 0.5 * (k / 5.0)
            ax = (r_out * 0.95 * math.cos(ang)) * side
            az = arch_cz + r_out * 0.95 * math.sin(ang)
            if az < entab_z:
                sp_pts.append(Vector((ax, -0.34, az)))
        sp_pts.append(Vector((0.28 * side, -0.34, entab_z + 0.02)))
        if side == -1:
            sp_pts.reverse()
        pw.plate(sp_pts, Vector((0.0, 0.68, 0.0)), "stone")
        # Bronze relief accent diamond in each spandrel
        pt.octa((1.38 * side, -0.36, 3.60), 0.14, 0.06, 0.14, "bronze")

    # 6. Overhead classical entablature & stepped pediment with glowing golden Joeball crest
    pw.box((0.0, 0.0, 4.02), 5.48, 1.12, 0.28, "stone")
    pt.box((0.0, 0.0, 4.20), 5.54, 1.16, 0.12, "gold_dk")
    # Classical pediment gable (Z=4.26..4.95)
    ped_pts = [
        Vector((-2.35, -0.46, 4.24)),
        Vector((2.35, -0.46, 4.24)),
        Vector((0.0, -0.46, 4.92)),
    ]
    pw.plate(ped_pts, Vector((0.0, 0.92, 0.0)), "stone_hi")
    # Raking cornice beams
    for side in (-1, 1):
        _limb(pt, 
            [((2.44 * side, 0.0, 4.26), 0.085), ((0.0, 0.0, 4.95), 0.095)],
            "gold_dk",
            segs=6,
            cap_start="gold_dk",
            cap_end="gold",
        )
    # Central glowing golden Joeball / champion crest on front & back pediment faces
    for fy, fsign in ((-0.46, -1.0), (0.46, 1.0)):
        add_joeball_crest(
            pt, pl,
            center=(0.0, fy, 4.48),
            radius=0.34,
            depth=0.14,
            pal_top="gold",
            pal_bot="stone_lt",
            pal_band="bronze",
            pal_glow="flame",
            facing_y=fsign,
        )
    # Apex crown finial
    pt.octa((0.0, 0.0, 4.96), 0.18, 0.18, 0.14, "gold")

    finalize_parts(parts, mats, col, seed_base=430)
    return {"id": "gym_gate", "target_z": 2.48, "ortho_scale": 7.0}


# --------------------------------------------------------------------------------------
# 5. healing_shrine (~2.8m W x 3.82m H)
# --------------------------------------------------------------------------------------
def build_healing_shrine() -> dict:
    pal = {
        "stone": "#dce2ec",
        "stone_hi": "#f1f5f9",
        "stone_dk": "#8b95a7",
        "pillar": "#e12d39",
        "pillar_base": "#f8fafc",
        "roof": "#d92632",
        "roof_hi": "#f24b57",
        "roof_dk": "#961822",
        "wood": "#7c4a26",
        "gold": "#fbbf24",
        "gold_dk": "#d97706",
        "heart": "#ff4d94",
        "lantern": "#fde68a",
    }
    col = core.reset_scene_state(pal)
    mats = make_building_materials("HealingShrine", glow_strength=0.95)
    parts = make_parts("HealingShrine")
    pw, pt, pg, pl = parts["wall"], parts["trim"], parts["glass"], parts["glow"]

    # 1. Multi-tiered octagonal stone dais with front stairs (-Y)
    pw.cone((0.0, 0.0, 0.0), (0.0, 0.0, 0.20), 1.42, "stone_dk", segs=8, r_tip=1.36)
    pw.cone((0.0, 0.0, 0.20), (0.0, 0.0, 0.38), 1.24, "stone", segs=8, r_tip=1.20)
    pw.cone((0.0, 0.0, 0.38), (0.0, 0.0, 0.44), 1.12, "stone_hi", segs=8, r_tip=1.10)
    # Front approach steps (-Y, keeping footprint compact <= 1.44m)
    pw.box((0.0, -1.30, 0.10), 1.02, 0.34, 0.20, "stone")
    pw.box((0.0, -1.16, 0.28), 0.90, 0.28, 0.18, "stone_hi")
    for sx in (-0.54, 0.54):
        pw.box((sx, -1.24, 0.20), 0.12, 0.42, 0.36, "stone_dk")

    # 2. Carved corner pillars with bases, collars & capitals
    pillar_xy = [(-0.82, -0.82), (0.82, -0.82), (0.82, 0.82), (-0.82, 0.82)]
    for px, py in pillar_xy:
        pw.box((px, py, 0.48), 0.28, 0.28, 0.18, "pillar_base")
        pt.cone((px, py, 0.54), (px, py, 2.24), 0.115, "pillar", segs=8, r_tip=0.10)
        pt.cone((px, py, 1.38), (px, py, 1.48), 0.13, "gold", segs=8, r_tip=0.13)
        pt.box((px, py, 2.26), 0.26, 0.26, 0.14, "gold_dk")
        pt.box((px, py, 2.38), 0.32, 0.32, 0.12, "roof_dk")

    # Horizontal tie-beams connecting the 4 pillars under the eaves
    for sy in (-0.82, 0.82):
        pt.box((0.0, sy, 2.28), 1.64, 0.12, 0.14, "wood")
    for sx in (-0.82, 0.82):
        pt.box((sx, 0.0, 2.28), 0.12, 1.64, 0.14, "wood")

    # 3. Curved/tiered pagoda-style red eaves with gold corner finials & underside rafters
    # Helper to build 4-corner pagoda tier with upturned corner tips
    def pagoda_tier(z_base: float, z_top: float, r_outer: float, r_top: float, lift: float, pal_main: str):
        # 8-point ring: 4 corners + 4 mid-edge points so edges sag gracefully and corners lift
        def tier_ring(z: float, r: float, corner_dz: float):
            pts = []
            for i in range(8):
                a = math.pi / 4.0 + i * (math.pi / 4.0)
                is_corner = i % 2 == 0
                rad = r * (1.34 if is_corner else 0.96)
                pts.append(Vector((rad * math.cos(a), rad * math.sin(a), z + (corner_dz if is_corner else 0.0))))
            return pts

        rings = [
            tier_ring(z_base, r_outer, lift),
            tier_ring(z_base + (z_top - z_base) * 0.45, r_outer * 0.68 + r_top * 0.32, lift * 0.35),
            tier_ring(z_top, r_top, 0.0),
        ]
        pt.loft(rings, lambda k, _i: "roof_hi" if k == 1 else pal_main, cap_start="roof_dk", cap_end="roof_dk")
        # Gold corner hip ribs & upturned finials
        for c_i in range(4):
            ang = math.pi / 4.0 + c_i * (math.pi / 2.0)
            p_out = Vector((r_outer * 1.36 * math.cos(ang), r_outer * 1.36 * math.sin(ang), z_base + lift + 0.02))
            p_mid = Vector(((r_outer * 0.68 + r_top * 0.32) * 1.34 * math.cos(ang), (r_outer * 0.68 + r_top * 0.32) * 1.34 * math.sin(ang), z_base + (z_top - z_base) * 0.45 + lift * 0.35 + 0.02))
            p_in = Vector((r_top * 1.34 * math.cos(ang), r_top * 1.34 * math.sin(ang), z_top + 0.02))
            _limb(pt, [(p_out, 0.032), (p_mid, 0.028), (p_in, 0.026)], "gold", segs=5, cap_start="gold", cap_end="gold")
            pt.octa(p_out + Vector((0, 0, 0.06)), 0.065, 0.065, 0.09, "gold")

    # Lower broad pagoda eave tier
    pagoda_tier(2.38, 2.98, 1.06, 0.56, 0.14, "roof")
    # Visible underside rafters radiating under the lower eaves
    for ang_deg in range(0, 360, 45):
        a = math.radians(ang_deg)
        ca, sa = math.cos(a), math.sin(a)
        is_diag = ang_deg % 90 == 45
        r_end = 1.28 if is_diag else 0.96
        z_end = 2.46 if is_diag else 2.36
        _limb(pt, 
            [((0.45 * ca, 0.45 * sa, 2.34), 0.028), ((r_end * ca, r_end * sa, z_end), 0.024)],
            "wood",
            segs=4,
            cap_start="wood",
            cap_end="wood",
        )

    # Upper pagoda tier & spire finial (up to 3.82m)
    pt.box((0.0, 0.0, 2.94), 1.06, 1.06, 0.16, "gold_dk")
    pagoda_tier(2.96, 3.48, 0.72, 0.18, 0.10, "roof_hi")
    pt.cone((0.0, 0.0, 3.46), (0.0, 0.0, 3.64), 0.22, "gold", segs=8, r_tip=0.09)
    pt.octa((0.0, 0.0, 3.74), 0.11, 0.11, 0.14, "gold")

    # 4. Carved lotus/stone altar bowl & sculpted glowing floating heart crystal
    pw.cone((0.0, 0.0, 0.44), (0.0, 0.0, 0.94), 0.38, "stone", segs=8, r_tip=0.28)
    pt.cone((0.0, 0.0, 0.92), (0.0, 0.0, 1.08), 0.28, "gold_dk", segs=8, r_tip=0.44)
    # 8 carved lotus petals around bowl rim
    for i in range(8):
        a = 2.0 * math.pi * i / 8.0
        px, py = math.cos(a) * 0.40, math.sin(a) * 0.40
        pw.cone((px * 0.75, py * 0.75, 1.02), (px * 1.12, py * 1.12, 1.18), 0.11, "stone_hi", segs=4, up_hint=Vector((0, 0, 1)), r_tip=0.02)

    # Floating glowing heart crystal suspended above the lotus bowl
    add_sculpted_heart(pl, (0.0, 0.0, 1.56), scale=0.28, depth=0.14, pal="heart")
    # Small orbiting gold sparkle facets around heart
    for ang_deg in (30, 150, 270):
        a = math.radians(ang_deg)
        pl.octa((math.cos(a) * 0.42, math.sin(a) * 0.42, 1.56 + 0.08 * math.sin(a)), 0.045, 0.045, 0.065, "gold")

    # 5. Warm shrine lanterns hanging cleanly from the 4 corner eave brackets
    for px, py in pillar_xy:
        lx, ly = px * 1.18, py * 1.18
        add_lantern(pt, pl, (lx, ly, 2.50), pal_metal="gold_dk", pal_glow="lantern", scale=0.88)

    finalize_parts(parts, mats, col, seed_base=440)
    return {"id": "healing_shrine", "target_z": 1.94, "ortho_scale": 5.0}


# --------------------------------------------------------------------------------------
# 6. summit_altar (~5.1m W x 2.52m H, leave -Y front steps open!)
# --------------------------------------------------------------------------------------
def build_summit_altar() -> dict:
    pal = {
        "marble": "#e2e8f0",
        "marble_hi": "#f8fafc",
        "marble_dk": "#94a3b8",
        "slate": "#475569",
        "gold": "#fbbf24",
        "gold_dk": "#d97706",
        "rune": "#38bdf8",
        "crystal": "#a855f7",
        "crystal_hi": "#d8b4fe",
    }
    col = core.reset_scene_state(pal)
    mats = make_building_materials("SummitAltar", glow_strength=0.95)
    parts = make_parts("SummitAltar")
    pw, pt, pg, pl = parts["wall"], parts["trim"], parts["glass"], parts["glow"]

    # 1. 3 concentric octagonal marble tiers with carved trim inlays (~5.10m W)
    pw.cone((0.0, 0.0, 0.0), (0.0, 0.0, 0.28), 2.55, "marble_dk", segs=8, r_tip=2.44)
    pt.cone((0.0, 0.0, 0.26), (0.0, 0.0, 0.30), 2.46, "gold_dk", segs=8, r_tip=2.44)
    pw.cone((0.0, 0.0, 0.28), (0.0, 0.0, 0.56), 2.06, "marble", segs=8, r_tip=1.96)
    pt.cone((0.0, 0.0, 0.54), (0.0, 0.0, 0.58), 1.98, "gold_dk", segs=8, r_tip=1.96)
    pw.cone((0.0, 0.0, 0.56), (0.0, 0.0, 0.82), 1.52, "marble_hi", segs=8, r_tip=1.45)

    # 2. Grand front stairway (-Y) with low carved cheek-walls, leaving center wide open
    stairs = [
        (-2.42, 0.14, 1.52, 0.58, 0.28, "marble"),
        (-2.00, 0.42, 1.44, 0.54, 0.28, "marble_hi"),
        (-1.60, 0.68, 1.36, 0.48, 0.26, "marble_hi"),
    ]
    for sy, sz, sw, sd, sh, pk in stairs:
        pw.box((0.0, sy, sz), sw, sd, sh, pk)
    # Stepped low cheek-walls flanking the stairs + carved post finials
    for side in (-1, 1):
        cx = 0.84 * side
        pw.box((cx, -2.28, 0.24), 0.24, 0.86, 0.48, "marble_dk")
        pw.box((cx, -1.78, 0.46), 0.24, 0.72, 0.64, "marble")
        pt.box((cx, -2.28, 0.50), 0.28, 0.90, 0.06, "gold_dk")
        pt.box((cx, -1.78, 0.80), 0.28, 0.76, 0.06, "gold_dk")
        # Front stair post finial
        pw.box((cx, -2.62, 0.34), 0.30, 0.30, 0.68, "marble_hi")
        pt.cone((cx, -2.62, 0.68), (cx, -2.62, 0.80), 0.16, "gold", segs=6, r_tip=0.10)
        pl.octa((cx, -2.62, 0.88), 0.075, 0.075, 0.095, "rune")

    # 3. 4 carved fluted obelisk pillars with gold collars & hovering faceted arcane crystals
    # Positioned at 35, 145, 215, 325 deg (leaving -Y front at 270 deg completely open!)
    for ang_deg in (35.0, 145.0, 215.0, 325.0):
        a = math.radians(ang_deg)
        px, py = math.cos(a) * 2.12, math.sin(a) * 2.12
        # Stepped plinth
        pw.box((px, py, 0.40), 0.56, 0.56, 0.26, "marble_dk", rot_euler=(0.0, 0.0, a))
        pt.box((px, py, 0.56), 0.48, 0.48, 0.08, "gold_dk", rot_euler=(0.0, 0.0, a))
        # Fluted tapered obelisk shaft
        pw.loft(
            [
                fluted_ring(px, py, 0.58, 0.24, 0.19, flutes=6),
                fluted_ring(px, py, 1.66, 0.17, 0.13, flutes=6),
            ],
            "marble_hi",
            cap_start="marble",
            cap_end="marble",
        )
        # Gold collar bands + pyramidion tip
        pt.cone((px, py, 1.12), (px, py, 1.22), 0.22, "gold", segs=6, r_tip=0.22)
        pt.cone((px, py, 1.65), (px, py, 1.75), 0.21, "gold_dk", segs=6, r_tip=0.19)
        pw.cone((px, py, 1.74), (px, py, 1.94), 0.18, "slate", segs=6)

        # Hovering faceted arcane crystal + floating orbit shard above each obelisk
        pl.octa((px, py, 2.26), 0.17, 0.17, 0.26, "crystal")
        pl.octa((px, py, 2.26), 0.11, 0.11, 0.16, "crystal_hi")
        ox, oy = px + math.cos(a) * 0.24, py + math.sin(a) * 0.24
        pl.octa((ox, oy, 2.12), 0.055, 0.055, 0.085, "rune")

    # 4. Intricate inlaid glowing golden star/ring rune geometry flush on top of dais (Z=0.825)
    rz = 0.825
    # Outer golden octagonal rune ring
    pl.loft(
        [
            core.ellipse_ring(0.0, 0.0, rz, 1.04, 1.04, 8),
            core.ellipse_ring(0.0, 0.0, rz, 1.22, 1.22, 8),
            core.ellipse_ring(0.0, 0.0, rz + 0.022, 1.20, 1.20, 8),
            core.ellipse_ring(0.0, 0.0, rz + 0.022, 1.06, 1.06, 8),
        ],
        "gold",
        cap_start="gold",
        cap_end="gold",
    )
    # Inner cyan rune ring
    pl.loft(
        [
            core.ellipse_ring(0.0, 0.0, rz, 0.54, 0.54, 8),
            core.ellipse_ring(0.0, 0.0, rz, 0.66, 0.66, 8),
            core.ellipse_ring(0.0, 0.0, rz + 0.022, 0.64, 0.64, 8),
            core.ellipse_ring(0.0, 0.0, rz + 0.022, 0.56, 0.56, 8),
        ],
        "rune",
        cap_start="rune",
        cap_end="rune",
    )
    # 8-pointed star spokes inlaid across top dais
    for i in range(4):
        ang = math.radians(i * 45.0)
        pl.box((0.0, 0.0, rz + 0.012), 2.18, 0.08, 0.022, "gold", rot_euler=(0.0, 0.0, ang))
    # Central glowing celestial core sigil
    pl.cone((0.0, 0.0, rz), (0.0, 0.0, rz + 0.045), 0.28, "crystal_hi", segs=8, r_tip=0.16)

    # 5. Floating outer stone rune monolith accents (rear/side arcs, clear of -Y stairs)
    for ang_deg in (-5.0, 65.0, 115.0, 185.0):
        a = math.radians(ang_deg)
        fx, fy = math.cos(a) * 2.38, math.sin(a) * 2.38
        pw.cone((fx, fy, 1.00), (fx, fy, 1.38), 0.14, "marble", segs=6, r_tip=0.04)
        pw.cone((fx, fy, 1.03), (fx, fy, 0.74), 0.125, "slate", segs=6, r_tip=0.03)
        pt.cone((fx, fy, 1.00), (fx, fy, 1.06), 0.16, "gold", segs=6, r_tip=0.16)
        pl.octa((fx, fy, 1.16), 0.085, 0.085, 0.14, "rune")

    finalize_parts(parts, mats, col, seed_base=450)
    return {"id": "summit_altar", "target_z": 1.25, "ortho_scale": 6.4}


# --------------------------------------------------------------------------------------
# Verification, export, and 2x3 preview sheet renderer
# --------------------------------------------------------------------------------------
def inspect_exported_meshes(prop_id: str):
    """Compute exact bounding box, grounding Z, tri count, and manifold integrity."""
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    total_tris = 0
    non_manifold_edges = 0
    for ob in core.OBJECTS:
        me = ob.data
        total_tris += len(me.polygons)
        bm = bmesh.new()
        bm.from_mesh(me)
        for e in bm.edges:
            if not e.is_manifold:
                non_manifold_edges += 1
        bm.free()
        for v in me.vertices:
            co = ob.matrix_world @ v.co
            min_v.x = min(min_v.x, co.x)
            min_v.y = min(min_v.y, co.y)
            min_v.z = min(min_v.z, co.z)
            max_v.x = max(max_v.x, co.x)
            max_v.y = max(max_v.y, co.y)
            max_v.z = max(max_v.z, co.z)
    size = max_v - min_v
    print(
        f"[{prop_id}] tris={total_tris} meshes={len(core.OBJECTS)} "
        f"size=({size.x:.2f}W x {size.y:.2f}D x {size.z:.2f}H) "
        f"z=[{min_v.z:.3f}, {max_v.z:.3f}] y=[{min_v.y:.2f}, {max_v.y:.2f}] "
        f"non_manifold={non_manifold_edges}"
    )
    assert non_manifold_edges == 0, f"{prop_id} has {non_manifold_edges} non-manifold edges!"
    assert abs(min_v.z) < 0.02, f"{prop_id} not grounded at Z=0 (min_z={min_v.z:.4f})"


def render_tile(
    prop_id: str,
    target_z: float,
    ortho_scale: float,
    azim: float = 34.0,
    elev: float = 20.0,
    res: tuple[int, int] = (480, 440),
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

    world = bpy.data.worlds.new("BldgWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
        bg.inputs[1].default_value = 0.92
    scene.world = world

    sun_data = bpy.data.lights.new("BldgSun", "SUN")
    sun_data.energy = 1.25
    sun = bpy.data.objects.new("BldgSun", sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((0.42, 0.58, -0.70)).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("BldgCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ortho_scale
    cam = bpy.data.objects.new("BldgCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    a, e = math.radians(azim), math.radians(elev)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.location = Vector((0.0, 0.0, target_z)) + d * 18.0
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = 100

    tmp_path = os.path.join(core.PREVIEW_DIR, f"_tmp_bldg_{prop_id}.png")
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


def export_building(spec: dict) -> np.ndarray:
    prop_id = spec["id"]
    bpy.context.view_layer.update()
    inspect_exported_meshes(prop_id)
    core.export_model(
        None,
        core.OBJECTS,
        os.path.join(core.BLEND_DIR, f"{prop_id}.blend"),
        os.path.join(PROPS_OUT_DIR, f"{prop_id}.glb"),
    )
    return render_tile(
        prop_id,
        target_z=spec["target_z"],
        ortho_scale=spec["ortho_scale"],
        azim=spec.get("azim", 32.0),
        elev=spec.get("elev", 20.0),
    )


def main():
    os.makedirs(core.PREVIEW_DIR, exist_ok=True)
    os.makedirs(PROPS_OUT_DIR, exist_ok=True)

    builders = [
        build_lab_building,
        build_joecenter,
        build_joemart,
        build_gym_gate,
        build_healing_shrine,
        build_summit_altar,
    ]
    tiles = []
    for builder in builders:
        spec = builder()
        tiles.append(export_building(spec))

    # 2 rows x 3 columns preview sheet
    row0 = np.hstack(tiles[:3])
    row1 = np.hstack(tiles[3:])
    sheet = np.vstack([row0, row1])
    out_sheet = os.path.join(core.PREVIEW_DIR, "buildings_sheet.png")
    core._save_png(sheet, out_sheet)
    print(f"Saved preview sheet: {out_sheet}")


if __name__ == "__main__":
    main()
