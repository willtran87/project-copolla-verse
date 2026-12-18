"""Build and export 20 low-poly, high-detail Key Items & Field Gear in Blender 5.1.

Outputs under models/blend/items/, public/models/items/, public/models/items/icons/,
and models/previews/items_key_gear.png.
"""

from __future__ import annotations

import argparse
import math
import os
import shutil
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, items_common  # noqa: E402

TMP_DIR = os.path.join(core.PREVIEW_DIR, "_tmp_key_gear")
CONTACT_SHEET_PATH = os.path.join(core.PREVIEW_DIR, "items_key_gear.png")


# --------------------------------------------------------------------------------------
# Shared geometry & transform helpers
# --------------------------------------------------------------------------------------
def xf(loc=(0.0, 0.0, 0.0), rot_deg=(0.0, 0.0, 0.0)) -> Matrix:
    """Build a rigid 4x4 transform matrix (XYZ Euler in degrees + translation)."""
    rx, ry, rz = (math.radians(a) for a in rot_deg)
    return Matrix.Translation(Vector(loc)) @ Euler((rx, ry, rz), "XYZ").to_matrix().to_4x4()


def finalize_part(part: core.Part, mats, col, seed: int) -> bpy.types.Object:
    """Apply mandatory Copolla-verse faceted item finalization."""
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


def add_box_xf(part: core.Part, mat: Matrix, center, sx: float, sy: float, sz: float, pal: str, rot_deg=(0.0, 0.0, 0.0)):
    """Add a closed faceted box transformed by mat."""
    local_m = mat @ xf(center, rot_deg)
    hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
    corners = [
        Vector((-hx, -hy, -hz)),
        Vector((hx, -hy, -hz)),
        Vector((hx, hy, -hz)),
        Vector((-hx, hy, -hz)),
        Vector((-hx, -hy, hz)),
        Vector((hx, -hy, hz)),
        Vector((hx, hy, hz)),
        Vector((-hx, hy, hz)),
    ]
    vs = [part.vert(local_m @ p) for p in corners]
    faces = [
        (0, 3, 2, 1),
        (4, 5, 6, 7),
        (0, 1, 5, 4),
        (1, 2, 6, 5),
        (2, 3, 7, 6),
        (3, 0, 4, 7),
    ]
    for f in faces:
        part.face([vs[i] for i in f], pal)


def add_bevel_rect_xf(
    part: core.Part,
    mat: Matrix,
    center,
    sx: float,
    sy: float,
    sz: float,
    pal: str,
    pal_rim: str | None = None,
    bevel: float = 0.16,
    rot_deg=(0.0, 0.0, 0.0),
):
    """Add a chamfered/beveled box transformed by mat (plate in local XZ extruded along +Y)."""
    local_m = mat @ xf(center, rot_deg)
    hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
    pts = [
        local_m @ Vector((-hx, -hy, -hz)),
        local_m @ Vector((hx, -hy, -hz)),
        local_m @ Vector((hx, -hy, hz)),
        local_m @ Vector((-hx, -hy, hz)),
    ]
    ext = local_m.to_3x3() @ Vector((0.0, sy, 0.0))
    part.bevel_plate(pts, ext, pal, pal_back=pal, pal_rim=pal_rim or pal, bevel=bevel)


def add_bevel_poly_xf(
    part: core.Part,
    mat: Matrix,
    pts_xz: list[tuple[float, float]],
    y0: float,
    thick: float,
    pal_front: str,
    pal_back: str | None = None,
    pal_rim: str | None = None,
    bevel: float = 0.18,
):
    """Extrude a 2D polygon in local XZ from y0 along +Y by thick, transformed by mat."""
    pts_3d = [mat @ Vector((px, y0, pz)) for px, pz in pts_xz]
    ext = mat.to_3x3() @ Vector((0.0, thick, 0.0))
    part.bevel_plate(pts_3d, ext, pal_front, pal_back=pal_back or pal_front, pal_rim=pal_rim or pal_front, bevel=bevel)


def add_cyl_xf(
    part: core.Part,
    mat: Matrix,
    p0,
    p1,
    r0: float,
    r1: float,
    pal: str,
    segs: int = 10,
    bevel: float = 0.0,
    pal_bevel: str | None = None,
    cap0: bool = True,
    cap1: bool = True,
):
    """Add a faceted (optionally beveled) cylinder between p0 and p1 in mat space."""
    w0 = mat @ Vector(p0)
    w1 = mat @ Vector(p1)
    d = w1 - w0
    length = d.length
    if length < 1e-6:
        return
    t = d / length
    u, v = core.ortho_frame(t, Vector((0.0, 0.0, 1.0)))
    b = min(bevel, length * 0.30, r0 * 0.35, r1 * 0.35)
    if b <= 1e-4:
        rings = [
            core.axis_ring(w0, u, v, r0, r0, segs),
            core.axis_ring(w1, u, v, r1, r1, segs),
        ]
        part.loft(rings, pal, closed=True, cap_start=pal if cap0 else None, cap_end=pal if cap1 else None)
        return

    r0_in = max(0.002, r0 - b * 0.85)
    r1_in = max(0.002, r1 - b * 0.85)
    rings = [
        core.axis_ring(w0, u, v, r0_in, r0_in, segs),
        core.axis_ring(w0 + t * b, u, v, r0, r0, segs),
        core.axis_ring(w1 - t * b, u, v, r1, r1, segs),
        core.axis_ring(w1, u, v, r1_in, r1_in, segs),
    ]
    if pal_bevel and pal_bevel != pal:
        def _pal(k, _i):
            return pal if k == 1 else pal_bevel
        part.loft(rings, _pal, closed=True, cap_start=pal if cap0 else None, cap_end=pal if cap1 else None)
    else:
        part.loft(rings, pal, closed=True, cap_start=pal if cap0 else None, cap_end=pal if cap1 else None)


def add_ring_xf(
    part: core.Part,
    mat: Matrix,
    center,
    major_r: float,
    minor_r: float,
    pal: str,
    major_segs: int = 14,
    minor_segs: int = 6,
    axis: str = "Y",
    rot_deg=(0.0, 0.0, 0.0),
):
    """Add a closed torus ring transformed by mat."""
    local_m = mat @ xf(center, rot_deg)
    if axis.upper() == "X":
        local_m = local_m @ xf(rot_deg=(0.0, 90.0, 0.0))
    elif axis.upper() == "Y":
        local_m = local_m @ xf(rot_deg=(90.0, 0.0, 0.0))

    ring_verts = []
    for i in range(major_segs):
        phi = 2.0 * math.pi * i / major_segs
        cp, sp = math.cos(phi), math.sin(phi)
        rad_dir = Vector((cp, sp, 0.0))
        row = []
        for j in range(minor_segs):
            th = 2.0 * math.pi * j / minor_segs
            p_local = rad_dir * (major_r + minor_r * math.cos(th)) + Vector((0.0, 0.0, minor_r * math.sin(th)))
            row.append(part.vert(local_m @ p_local))
        ring_verts.append(row)

    for i in range(major_segs):
        inext = (i + 1) % major_segs
        a, b = ring_verts[i], ring_verts[inext]
        for j in range(minor_segs):
            jnext = (j + 1) % minor_segs
            part.face((a[j], a[jnext], b[jnext], b[j]), pal)


def add_arc_tube_xf(
    part: core.Part,
    mat: Matrix,
    center,
    major_r: float,
    minor_r: float,
    ang0_deg: float,
    ang1_deg: float,
    steps: int,
    pal: str,
    minor_segs: int = 6,
    axis: str = "Y",
    rot_deg=(0.0, 0.0, 0.0),
):
    """Add a capped partial torus arc in local plane perpendicular to axis."""
    local_m = mat @ xf(center, rot_deg)
    if axis.upper() == "X":
        local_m = local_m @ xf(rot_deg=(0.0, 90.0, 0.0))
    elif axis.upper() == "Y":
        local_m = local_m @ xf(rot_deg=(90.0, 0.0, 0.0))

    rings = []
    a0 = math.radians(ang0_deg)
    a1 = math.radians(ang1_deg)
    for k in range(steps + 1):
        phi = a0 + (a1 - a0) * k / steps
        rad = Vector((math.cos(phi), math.sin(phi), 0.0))
        row = []
        for j in range(minor_segs):
            th = 2.0 * math.pi * j / minor_segs
            p_local = rad * (major_r + minor_r * math.cos(th)) + Vector((0.0, 0.0, minor_r * math.sin(th)))
            row.append(local_m @ p_local)
        rings.append(row)
    part.loft(rings, pal, closed=True, cap_start=pal, cap_end=pal)


def add_gear_xf(
    part: core.Part,
    mat: Matrix,
    center,
    r_inner: float,
    r_outer: float,
    height: float,
    teeth: int,
    pal: str,
    rot_deg=(0.0, 0.0, 0.0),
    tooth_duty: float = 0.45,
):
    """Add a faceted gear / knurled collar transformed by mat."""
    local_m = mat @ xf(center, rot_deg)
    hz = height * 0.5
    steps = max(6, int(teeth))
    bot_pts = []
    top_pts = []
    step_ang = 2.0 * math.pi / steps
    half_tooth = step_ang * max(0.15, min(0.75, tooth_duty)) * 0.5
    for k in range(steps):
        a0 = k * step_ang
        for ang, rad in (
            (a0 - half_tooth * 1.15, r_inner),
            (a0 - half_tooth * 0.65, r_outer),
            (a0 + half_tooth * 0.65, r_outer),
            (a0 + half_tooth * 1.15, r_inner),
        ):
            bot_pts.append(local_m @ Vector((rad * math.cos(ang), rad * math.sin(ang), -hz)))
            top_pts.append(local_m @ Vector((rad * math.cos(ang), rad * math.sin(ang), hz)))
    part.loft([bot_pts, top_pts], pal, closed=True, cap_start=pal, cap_end=pal)


def add_star_xf(
    part: core.Part,
    mat: Matrix,
    center,
    r_outer: float,
    r_inner: float,
    thickness: float,
    points: int,
    pal: str,
    pal_core: str | None = None,
    rot_deg=(0.0, 0.0, 0.0),
):
    """Add a double-pyramid faceted star crystal transformed by mat."""
    local_m = mat @ xf(center, rot_deg)
    n_pts = max(4, int(points))
    half_t = thickness * 0.5
    rim = []
    for i in range(n_pts * 2):
        ang = math.pi * 0.5 + math.pi * i / n_pts
        rad = r_outer if (i % 2 == 0) else r_inner
        rim.append(part.vert(local_m @ Vector((rad * math.cos(ang), rad * math.sin(ang), 0.0))))
    top_v = part.vert(local_m @ Vector((0.0, 0.0, half_t)))
    bot_v = part.vert(local_m @ Vector((0.0, 0.0, -half_t)))
    p_face = pal_core or pal
    m = len(rim)
    for i in range(m):
        j = (i + 1) % m
        part.face((rim[i], rim[j], top_v), pal if i % 2 == 0 else p_face)
        part.face((rim[j], rim[i], bot_v), p_face if i % 2 == 0 else pal)


def add_sphere_xf(part: core.Part, mat: Matrix, center, rx: float, ry: float, rz: float, pal: str, segs: int = 10, rings: int = 6):
    """Add a faceted sphere transformed by mat."""
    c = Vector(center)
    bot = part.vert(mat @ (c + Vector((0.0, 0.0, -rz))))
    top = part.vert(mat @ (c + Vector((0.0, 0.0, rz))))
    ring_verts = []
    for r in range(1, rings):
        phi = -math.pi * 0.5 + math.pi * r / rings
        cp, sp = math.cos(phi), math.sin(phi)
        row = []
        for s in range(segs):
            th = 2.0 * math.pi * s / segs
            p = c + Vector((rx * cp * math.cos(th), ry * cp * math.sin(th), rz * sp))
            row.append(part.vert(mat @ p))
        ring_verts.append(row)
    for s in range(segs):
        sn = (s + 1) % segs
        part.face((bot, ring_verts[0][sn], ring_verts[0][s]), pal)
        part.face((ring_verts[-1][s], ring_verts[-1][sn], top), pal)
    for r in range(len(ring_verts) - 1):
        a, b = ring_verts[r], ring_verts[r + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            part.face((a[s], a[sn], b[sn], b[s]), pal)


def add_tube_xf(
    part: core.Part,
    mat: Matrix,
    pts_radii,
    pal: str,
    segs: int = 8,
    cap_start: str | None = None,
    cap_end: str | None = None,
    smooth_path: bool = False,
    up_hint=(0.0, -1.0, 0.0),
):
    """Loft a tube along mat-transformed points/radii."""
    world_pts = []
    for item in pts_radii:
        p = mat @ Vector(item[0])
        rx = item[1]
        ry = item[2] if len(item) > 2 else rx
        world_pts.append((p, rx, ry))
    uh = (mat.to_3x3() @ Vector(up_hint)).normalized()
    return part.limb(world_pts, pal, segs=segs, cap_start=cap_start, cap_end=cap_end, up_hint=uh, smooth_path=smooth_path)


def add_cone_xf(part: core.Part, mat: Matrix, p0, p1, r_base: float, r_tip: float, pal: str, segs: int = 8):
    w0 = mat @ Vector(p0)
    w1 = mat @ Vector(p1)
    uh = (mat.to_3x3() @ Vector((0.0, 0.0, 1.0))).normalized()
    part.cone(w0, w1, r_base, pal, segs=segs, up_hint=uh, r_tip=r_tip)


# --------------------------------------------------------------------------------------
# 1. town_map: Accordion-folded 4-panel Kanto map
# --------------------------------------------------------------------------------------
def build_town_map():
    pal = {
        "parchment_cloth": "#E8D7B2",
        "leather_matte": "#5E3B26",
        "ocean_water": "#3E89C9",
        "meadow_leaf": "#5FA852",
        "forest_leaf": "#3B7A3B",
        "ridge_stone": "#8D8A82",
        "marker_red": "#D93A3A",
        "gold_metal": "#E4B842",
        "brass_metal": "#C49532",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_town_map")

    base = core.Part("TownMap_Panels")
    acc = core.Part("TownMap_Details")
    m = xf(rot_deg=(-26.0, 0.0, -7.0))

    # 4 accordion panels along a crisp zigzag in XY (heights along Z)
    joints = [
        Vector((-0.21, -0.022, 0.0)),
        Vector((-0.07, 0.024, 0.0)),
        Vector((0.07, -0.024, 0.0)),
        Vector((0.21, 0.022, 0.0)),
        Vector((0.33, -0.020, 0.0)),  # shifted slightly below, re-centered by normalize
    ]
    # Center X symmetrically around 0
    joints = [
        Vector((-0.22, -0.020, 0.0)),
        Vector((-0.11, 0.024, 0.0)),
        Vector((0.00, -0.024, 0.0)),
        Vector((0.11, 0.024, 0.0)),
        Vector((0.22, -0.020, 0.0)),
    ]
    panel_h = 0.29
    panel_t = 0.012

    panel_frames = []
    for k in range(4):
        a, b = joints[k], joints[k + 1]
        mid = (a + b) * 0.5
        dx = b - a
        pw = dx.length
        ang_z = math.degrees(math.atan2(dx.y, dx.x))
        pm = m @ xf((mid.x, mid.y, 0.0), (0.0, 0.0, ang_z))
        panel_frames.append((pm, pw))

        # Parchment panel body
        base.mat_kind = "matte"
        add_bevel_rect_xf(base, pm, (0.0, 0.0, 0.0), pw * 0.99, panel_t, panel_h, "parchment_cloth", bevel=0.14)
        # Top & bottom leather trim strips
        add_box_xf(acc, pm, (0.0, 0.0, panel_h * 0.5 + 0.003), pw * 1.01, panel_t * 1.15, 0.012, "leather_matte")
        add_box_xf(acc, pm, (0.0, 0.0, -panel_h * 0.5 - 0.003), pw * 1.01, panel_t * 1.15, 0.012, "leather_matte")

    # Outer leather book cover edge trims on panel 0 left and panel 3 right
    add_box_xf(acc, panel_frames[0][0], (-panel_frames[0][1] * 0.5 - 0.004, 0.0, 0.0), 0.014, panel_t * 1.25, panel_h + 0.018, "leather_matte")
    add_box_xf(acc, panel_frames[3][0], (panel_frames[3][1] * 0.5 + 0.004, 0.0, 0.0), 0.014, panel_t * 1.25, panel_h + 0.018, "leather_matte")

    # Fold hinge spine pins at joints 1, 2, 3
    for j_pt in joints[1:4]:
        add_cyl_xf(acc, m, (j_pt.x, j_pt.y, -panel_h * 0.51), (j_pt.x, j_pt.y, panel_h * 0.51), 0.006, 0.006, "brass_metal", segs=8)

    # Sea-blue and meadow-green landmass plates + mountains + town marker pins
    map_features = [
        # (panel_idx, lx, lz, sx, sz, pal, y_raise)
        (0, -0.005, 0.04, 0.085, 0.14, "meadow_leaf", 0.007),
        (0, -0.01, -0.08, 0.075, 0.07, "ocean_water", 0.006),
        (1, 0.0, 0.03, 0.092, 0.16, "meadow_leaf", 0.007),
        (1, 0.01, -0.09, 0.082, 0.06, "ocean_water", 0.006),
        (1, -0.015, 0.085, 0.038, 0.035, "forest_leaf", 0.010),
        (2, 0.0, 0.045, 0.090, 0.14, "meadow_leaf", 0.007),
        (2, -0.005, -0.075, 0.085, 0.08, "ocean_water", 0.006),
        (3, -0.01, 0.05, 0.072, 0.12, "meadow_leaf", 0.007),
        (3, 0.0, -0.065, 0.085, 0.09, "ocean_water", 0.006),
        (0, 0.015, -0.09, 0.028, 0.028, "meadow_leaf", 0.009),  # Cinnabar isle
    ]
    for p_idx, lx, lz, sx, sz, p_col, yr in map_features:
        pm, _ = panel_frames[p_idx]
        add_bevel_rect_xf(acc, pm, (lx, -panel_t * 0.5 - yr * 0.45, lz), sx, yr, sz, p_col, bevel=0.16)

    # Raised mountain ridge cones (Mt. Moon / Rock Tunnel / Indigo Plateau)
    for p_idx, lx, lz in ((0, -0.015, 0.085), (1, 0.015, 0.088), (2, 0.018, 0.075)):
        pm, _ = panel_frames[p_idx]
        add_cone_xf(acc, pm, (lx, -panel_t * 0.5 - 0.005, lz), (lx, -panel_t * 0.5 - 0.022, lz + 0.004), 0.018, 0.003, "ridge_stone", segs=5)

    # Raised red & gold town marker pins
    pins = [
        (0, -0.018, -0.02),
        (0, 0.020, 0.04),
        (1, -0.022, 0.05),
        (1, 0.015, -0.02),
        (2, -0.015, 0.03),
        (2, 0.022, -0.03),
        (3, -0.012, 0.05),
        (2, 0.002, -0.08),
    ]
    for p_idx, lx, lz in pins:
        pm, _ = panel_frames[p_idx]
        add_cyl_xf(acc, pm, (lx, -panel_t * 0.5 - 0.006, lz), (lx, -panel_t * 0.5 - 0.018, lz), 0.007, 0.009, "marker_red", segs=6)
        add_cyl_xf(acc, pm, (lx, -panel_t * 0.5 - 0.018, lz), (lx, -panel_t * 0.5 - 0.023, lz), 0.009, 0.005, "gold_metal", segs=6)

    # Miniature brass compass medallion on panel 3 bottom-right
    pm3, _ = panel_frames[3]
    comp_c = (0.018, -panel_t * 0.5 - 0.010, -0.085)
    add_ring_xf(acc, pm3, comp_c, 0.026, 0.005, "gold_metal", major_segs=12, minor_segs=5, axis="Y")
    add_cyl_xf(acc, pm3, (comp_c[0], comp_c[1] + 0.003, comp_c[2]), (comp_c[0], comp_c[1] - 0.002, comp_c[2]), 0.024, 0.024, "parchment_cloth", segs=12)
    add_star_xf(acc, pm3, (comp_c[0], comp_c[1] - 0.004, comp_c[2]), 0.021, 0.007, 0.008, 4, "gold_metal", "marker_red", rot_deg=(90.0, 0.0, 0.0))

    finalize_part(base, mats, col, seed=101)
    finalize_part(acc, mats, col, seed=1011)


# --------------------------------------------------------------------------------------
# 2. oaks_parcel: Corrugated crate with cross twine, bow, Joeball wax seal, address tag
# --------------------------------------------------------------------------------------
def build_oaks_parcel():
    pal = {
        "kraft_wood": "#B58350",
        "cardboard_bark": "#96683B",
        "flap_wood": "#C99660",
        "dark_wood": "#5C3D22",
        "twine_cloth": "#EADCC2",
        "ribbon_cloth": "#C83434",
        "wax_gloss": "#D62D2D",
        "white_shell": "#F4F2EC",
        "gold_metal": "#DFAF3B",
        "tag_cloth": "#F5EAD4",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_oaks_parcel")

    crate = core.Part("OaksParcel_Crate")
    trim = core.Part("OaksParcel_RibbonAndSeal")
    m = xf(rot_deg=(0.0, 0.0, -8.0))

    bw, bd, bh = 0.36, 0.28, 0.24
    # Main corrugated crate body
    add_bevel_rect_xf(crate, m, (0.0, 0.0, 0.0), bw, bd, bh, "kraft_wood", pal_rim="cardboard_bark", bevel=0.10)

    # Folded top seam flaps (slightly lifted & stepped)
    add_bevel_rect_xf(crate, m, (-bw * 0.245, 0.0, bh * 0.5 + 0.007), bw * 0.47, bd * 0.94, 0.014, "flap_wood", bevel=0.18, rot_deg=(0.0, -3.5, 0.0))
    add_bevel_rect_xf(crate, m, (bw * 0.245, 0.0, bh * 0.5 + 0.007), bw * 0.47, bd * 0.94, 0.014, "flap_wood", bevel=0.18, rot_deg=(0.0, 3.5, 0.0))
    # Center seam groove bar
    add_box_xf(crate, m, (0.0, 0.0, bh * 0.5 + 0.002), 0.012, bd * 0.93, 0.008, "dark_wood")

    # Side recessed handle slots & corner guard strips
    for sx in (-1, 1):
        add_box_xf(crate, m, (sx * (bw * 0.5 + 0.003), 0.0, 0.025), 0.008, 0.11, 0.032, "dark_wood")
        for sy in (-1, 1):
            add_box_xf(crate, m, (sx * (bw * 0.48), sy * (bd * 0.48), 0.0), 0.026, 0.026, bh * 0.96, "cardboard_bark")

    # Cross-wrapped cream twine bands + crimson ribbon overlay (around X and around Y)
    rb_w = 0.044
    rb_red = 0.022
    # Band along X-Z (wrapping left/right/top/bottom)
    add_bevel_rect_xf(trim, m, (0.0, 0.0, 0.0), bw + 0.018, rb_w, bh + 0.028, "twine_cloth", bevel=0.12)
    add_bevel_rect_xf(trim, m, (0.0, 0.0, 0.0), bw + 0.025, rb_red, bh + 0.034, "ribbon_cloth", bevel=0.14)
    # Band along Y-Z (wrapping front/back/top/bottom)
    add_bevel_rect_xf(trim, m, (0.0, 0.0, 0.0), rb_w, bd + 0.018, bh + 0.028, "twine_cloth", bevel=0.12)
    add_bevel_rect_xf(trim, m, (0.0, 0.0, 0.0), rb_red, bd + 0.025, bh + 0.034, "ribbon_cloth", bevel=0.14)

    # Top bow knot (4 sculpted loops + center knot + 2 tails)
    bow_z = bh * 0.5 + 0.026
    add_sphere_xf(trim, m, (0.0, 0.0, bow_z), 0.024, 0.024, 0.018, "ribbon_cloth", segs=8, rings=4)
    for ang_z in (32.0, 148.0, -32.0, -148.0):
        lm = m @ xf((0.0, 0.0, bow_z), (14.0, 0.0, ang_z))
        add_arc_tube_xf(trim, lm, (0.038, 0.0, 0.010), 0.034, 0.010, -145.0, 145.0, 8, "ribbon_cloth", minor_segs=5, axis="Y")
    # Hanging bow tails onto front face
    add_bevel_rect_xf(trim, m, (-0.028, -bd * 0.28, bow_z - 0.008), 0.020, 0.095, 0.008, "ribbon_cloth", bevel=0.15, rot_deg=(12.0, 0.0, 22.0))
    add_bevel_rect_xf(trim, m, (0.030, -bd * 0.27, bow_z - 0.008), 0.020, 0.090, 0.008, "ribbon_cloth", bevel=0.15, rot_deg=(12.0, 0.0, -24.0))

    # Stamped red/white Joeball wax seal on front (-Y) face
    trim.mat_kind = "gloss"
    seal_c = (0.0, -bd * 0.5 - 0.016, 0.018)
    add_ring_xf(trim, m, seal_c, 0.038, 0.008, "wax_gloss", major_segs=12, minor_segs=5, axis="Y")
    add_cyl_xf(trim, m, (0.0, seal_c[1] + 0.006, seal_c[2] + 0.015), (0.0, seal_c[1] - 0.004, seal_c[2] + 0.015), 0.031, 0.029, "wax_gloss", segs=10)
    add_cyl_xf(trim, m, (0.0, seal_c[1] + 0.006, seal_c[2] - 0.012), (0.0, seal_c[1] - 0.004, seal_c[2] - 0.012), 0.030, 0.028, "white_shell", segs=10)
    trim.mat_kind = None
    add_box_xf(trim, m, (0.0, seal_c[1] - 0.003, seal_c[2]), 0.068, 0.010, 0.010, "dark_wood")
    add_cyl_xf(trim, m, (0.0, seal_c[1], seal_c[2]), (0.0, seal_c[1] - 0.010, seal_c[2]), 0.013, 0.010, "gold_metal", segs=8)

    # Angled ivory address tag on front-right face
    tm = m @ xf((0.095, -bd * 0.5 - 0.010, -0.022), (0.0, 14.0, 0.0))
    add_bevel_rect_xf(trim, tm, (0.0, 0.0, 0.0), 0.115, 0.008, 0.078, "tag_cloth", bevel=0.16)
    add_box_xf(trim, tm, (0.034, -0.005, 0.018), 0.022, 0.005, 0.022, "ribbon_cloth")
    for z_line in (0.012, -0.006, -0.022):
        add_box_xf(trim, tm, (-0.012, -0.005, z_line), 0.066, 0.004, 0.006, "dark_wood")

    finalize_part(crate, mats, col, seed=102)
    finalize_part(trim, mats, col, seed=1022)


# --------------------------------------------------------------------------------------
# 3. ss_ticket: Luxury ocean-blue & gold S.S. Anne boarding pass
# --------------------------------------------------------------------------------------
def build_ss_ticket():
    pal = {
        "cream_paper": "#F4EBCE",
        "gold_metal": "#E4B83E",
        "brass_metal": "#BC8E2B",
        "ocean_blue": "#1F64A6",
        "sea_teal": "#2B9AB0",
        "sky_blue": "#6DC1DE",
        "wax_gloss": "#C82D32",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_ss_ticket")

    body = core.Part("SSTicket_Card")
    acc = core.Part("SSTicket_Details")
    m = xf(rot_deg=(-28.0, 0.0, -8.0))

    # Main ticket body with serrated tear-off right stub
    # Left main ticket: x = -0.24..+0.12; serrated notch at x = +0.12; stub x = +0.12..+0.24
    pts_main = [
        (-0.24, -0.13),
        (0.115, -0.13),
        (0.125, -0.105),
        (0.115, -0.075),
        (0.125, -0.045),
        (0.115, -0.015),
        (0.125, 0.015),
        (0.115, 0.045),
        (0.125, 0.075),
        (0.115, 0.105),
        (0.115, 0.13),
        (-0.24, 0.13),
    ]
    add_bevel_poly_xf(body, m, pts_main, -0.008, 0.016, "cream_paper", "cream_paper", "gold_metal", bevel=0.16)

    # Stub section slightly angled/offset at perforation
    sm = m @ xf((0.128, 0.0, 0.0), (0.0, -4.0, 6.0))
    pts_stub = [
        (0.0, -0.126),
        (0.102, -0.126),
        (0.112, -0.105),
        (0.112, 0.105),
        (0.102, 0.126),
        (0.0, 0.126),
    ]
    add_bevel_poly_xf(body, sm, pts_stub, -0.008, 0.015, "cream_paper", "cream_paper", "gold_metal", bevel=0.16)

    # Gold metallic outer border bars
    add_box_xf(acc, m, (-0.062, -0.009, 0.122), 0.35, 0.006, 0.012, "gold_metal")
    add_box_xf(acc, m, (-0.062, -0.009, -0.122), 0.35, 0.006, 0.012, "gold_metal")
    add_box_xf(acc, m, (-0.232, -0.009, 0.0), 0.012, 0.006, 0.252, "gold_metal")

    # Ocean-blue header band & stepped wave stripes
    add_bevel_rect_xf(acc, m, (-0.062, -0.010, 0.082), 0.31, 0.007, 0.044, "ocean_blue", bevel=0.14)
    add_bevel_rect_xf(acc, m, (-0.062, -0.010, -0.062), 0.31, 0.007, 0.022, "sea_teal", bevel=0.14)
    add_bevel_rect_xf(acc, m, (-0.062, -0.010, -0.092), 0.31, 0.007, 0.020, "sky_blue", bevel=0.14)
    # Stub matching bands
    add_bevel_rect_xf(acc, sm, (0.056, -0.010, 0.082), 0.082, 0.006, 0.044, "ocean_blue", bevel=0.14)
    add_bevel_rect_xf(acc, sm, (0.056, -0.010, -0.075), 0.082, 0.006, 0.036, "sea_teal", bevel=0.14)

    # Raised sculpted gold ship anchor on left-center (-0.14, 0, 0.0)
    anc_m = m @ xf((-0.135, -0.013, 0.005))
    add_ring_xf(acc, anc_m, (0.0, 0.0, 0.042), 0.014, 0.004, "gold_metal", major_segs=10, minor_segs=4, axis="Y")
    add_cyl_xf(acc, anc_m, (0.0, 0.0, 0.032), (0.0, 0.0, -0.044), 0.006, 0.006, "gold_metal", segs=6)
    add_cyl_xf(acc, anc_m, (-0.026, 0.0, 0.018), (0.026, 0.0, 0.018), 0.005, 0.005, "gold_metal", segs=6)
    add_arc_tube_xf(acc, anc_m, (0.0, 0.0, -0.012), 0.038, 0.006, -155.0, -25.0, 8, "gold_metal", minor_segs=5, axis="Y")
    add_cone_xf(acc, anc_m, (-0.036, 0.0, -0.024), (-0.046, 0.0, -0.006), 0.010, 0.002, "gold_metal", segs=5)
    add_cone_xf(acc, anc_m, (0.036, 0.0, -0.024), (0.046, 0.0, -0.006), 0.010, 0.002, "gold_metal", segs=5)

    # Embossed passenger berth gold bars
    for zx in (0.028, 0.004, -0.020):
        add_box_xf(acc, m, (0.010, -0.010, zx), 0.145, 0.005, 0.011, "brass_metal")

    # Crimson wax crest over stub seam
    acc.mat_kind = "gloss"
    add_cyl_xf(acc, m, (0.118, -0.009, 0.005), (0.118, -0.019, 0.005), 0.030, 0.026, "wax_gloss", segs=10)
    acc.mat_kind = None
    add_ring_xf(acc, m, (0.118, -0.018, 0.005), 0.020, 0.004, "gold_metal", major_segs=10, minor_segs=4, axis="Y")

    finalize_part(body, mats, col, seed=103)
    finalize_part(acc, mats, col, seed=1033)


# --------------------------------------------------------------------------------------
# 4. silph_scope: Retro Silph Co. spectral visor goggles
# --------------------------------------------------------------------------------------
def build_silph_scope():
    pal = {
        "slate_body": "#5A6578",
        "charcoal_matte": "#2D323B",
        "visor_purple": "#4D2378",
        "lens_visor": "#7B3BB8",
        "brass_metal": "#CFA036",
        "silver_metal": "#C8D0DA",
        "steel_metal": "#7A8494",
        "silph_gloss": "#D43838",
        "teal_visor": "#48C2B8",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_silph_scope")

    housing = core.Part("SilphScope_Housing")
    optics = core.Part("SilphScope_Optics")
    m = xf(rot_deg=(12.0, 0.0, 0.0))

    # Arched slate visor frame & temple arms
    add_bevel_rect_xf(housing, m, (0.0, 0.02, 0.02), 0.34, 0.10, 0.11, "slate_body", bevel=0.18)
    for sx in (-1, 1):
        # Cheek/temple flank housings
        add_bevel_rect_xf(housing, m, (sx * 0.17, 0.05, 0.015), 0.05, 0.10, 0.10, "charcoal_matte", bevel=0.18, rot_deg=(0.0, 0.0, sx * -16.0))
        # Swept rear temple strap arms grounding cleanly
        add_tube_xf(
            housing,
            m,
            [
                ((sx * 0.185, 0.07, 0.015), 0.022, 0.028),
                ((sx * 0.195, 0.14, 0.005), 0.018, 0.022),
                ((sx * 0.165, 0.21, -0.020), 0.014, 0.018),
            ],
            "charcoal_matte",
            segs=6,
            cap_start="charcoal_matte",
            cap_end="charcoal_matte",
        )

    # Twin hexagonal dark-purple lens barrels with knurled brass focus rings
    for sx in (-1, 1):
        lm = m @ xf((sx * 0.092, -0.045, 0.015), (0.0, 0.0, sx * 7.0))
        # Outer hexagonal cowl
        add_cyl_xf(optics, lm, (0.0, 0.03, 0.0), (0.0, -0.055, 0.0), 0.068, 0.064, "slate_body", segs=6, bevel=0.008)
        # Knurled brass focus ring
        add_gear_xf(optics, lm, (0.0, -0.042, 0.0), 0.065, 0.075, 0.026, 12, "brass_metal", rot_deg=(90.0, 0.0, 0.0))
        # Silver inner bezel ring
        add_ring_xf(optics, lm, (0.0, -0.058, 0.0), 0.056, 0.008, "silver_metal", major_segs=12, minor_segs=5, axis="Y")
        # Faceted dark-purple spectral lens dome
        add_cyl_xf(optics, lm, (0.0, -0.050, 0.0), (0.0, -0.068, 0.0), 0.052, 0.042, "visor_purple", segs=6)
        add_cyl_xf(optics, lm, (0.0, -0.068, 0.0), (0.0, -0.074, 0.0), 0.042, 0.024, "lens_visor", segs=6)

    # Forehead bridge telemetry gauge pod
    add_bevel_rect_xf(housing, m, (0.0, -0.025, 0.088), 0.095, 0.075, 0.058, "steel_metal", bevel=0.18)
    add_ring_xf(optics, m, (0.0, -0.064, 0.090), 0.024, 0.005, "brass_metal", major_segs=10, minor_segs=4, axis="Y")
    add_cyl_xf(optics, m, (0.0, -0.060, 0.090), (0.0, -0.067, 0.090), 0.020, 0.020, "teal_visor", segs=10)
    add_box_xf(optics, m, (0.006, -0.069, 0.095), 0.004, 0.004, 0.016, "silph_gloss", rot_deg=(0.0, -35.0, 0.0))

    # Top crimson Silph Co. badge plate
    optics.mat_kind = "gloss"
    add_bevel_rect_xf(optics, m, (0.0, 0.02, 0.080), 0.072, 0.040, 0.016, "silph_gloss", bevel=0.18)
    optics.mat_kind = None

    # Right-side telemetry antenna
    am = m @ xf((0.185, 0.045, 0.060), (0.0, -8.0, 0.0))
    add_gear_xf(optics, am, (0.0, 0.0, 0.0), 0.016, 0.020, 0.020, 8, "brass_metal")
    add_cyl_xf(optics, am, (0.0, 0.0, 0.010), (0.0, 0.0, 0.145), 0.008, 0.004, "silver_metal", segs=6)
    optics.mat_kind = "gloss"
    add_sphere_xf(optics, am, (0.0, 0.0, 0.152), 0.012, 0.012, 0.012, "silph_gloss", segs=8, rings=4)
    optics.mat_kind = None

    finalize_part(housing, mats, col, seed=104)
    finalize_part(optics, mats, col, seed=1044)


# --------------------------------------------------------------------------------------
# 5. poke_flute: Ornate emerald-green & brushed-gold tapered Joe Flute
# --------------------------------------------------------------------------------------
def build_poke_flute():
    pal = {
        "emerald_shell": "#228E5A",
        "jade_body": "#2FAE70",
        "gold_metal": "#E4B83E",
        "brass_metal": "#B88829",
        "dark_wood": "#1E2D24",
        "tassel_cloth": "#C83238",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_poke_flute")

    body = core.Part("PokeFlute_Body")
    trim = core.Part("PokeFlute_Details")
    # Posed at dynamic 44-deg diagonal in X-Z (mouthpiece top-left, bell bottom-right)
    m = xf((0.0, 0.0, 0.24), (0.0, 44.0, -8.0))

    # Tapered 8-sided emerald flute barrel along local X (-0.25 to +0.24)
    add_cyl_xf(body, m, (-0.24, 0.0, 0.0), (0.00, 0.0, 0.0), 0.025, 0.029, "emerald_shell", segs=8, bevel=0.005)
    add_cyl_xf(body, m, (0.00, 0.0, 0.0), (0.22, 0.0, 0.0), 0.029, 0.034, "jade_body", segs=8, bevel=0.005)

    # Ornate gold mouthpiece end cap & beveled blowhole lip
    add_cyl_xf(trim, m, (-0.27, 0.0, 0.0), (-0.24, 0.0, 0.0), 0.020, 0.028, "gold_metal", segs=8, bevel=0.004)
    add_bevel_rect_xf(trim, m, (-0.185, -0.024, 0.014), 0.038, 0.018, 0.024, "gold_metal", bevel=0.18, rot_deg=(28.0, 0.0, 0.0))
    add_cyl_xf(trim, m, (-0.185, -0.025, 0.015), (-0.185, -0.034, 0.020), 0.009, 0.008, "dark_wood", segs=6)

    # 2 intermediate gold joint ferrules
    for x_col in (-0.115, 0.125):
        add_ring_xf(trim, m, (x_col, 0.0, 0.0), 0.031, 0.006, "gold_metal", major_segs=10, minor_segs=4, axis="X")

    # 6 raised gold finger-hole rings + dark tone holes facing front-up
    for i in range(6):
        hx = -0.075 + i * 0.036
        # Interpolate radius along barrel
        hr = 0.028 + (hx + 0.24) / 0.46 * 0.005
        hm = m @ xf((hx, -hr * 0.72, hr * 0.65), (-42.0, 0.0, 0.0))
        add_ring_xf(trim, hm, (0.0, 0.0, 0.0), 0.011, 0.0035, "gold_metal", major_segs=8, minor_segs=4, axis="Z")
        add_cyl_xf(trim, hm, (0.0, 0.0, -0.004), (0.0, 0.0, 0.003), 0.008, 0.008, "dark_wood", segs=6)

    # Flared gold bell cap & fluted collar
    add_gear_xf(trim, m, (0.215, 0.0, 0.0), 0.034, 0.041, 0.018, 8, "brass_metal", rot_deg=(0.0, 90.0, 0.0))
    add_cyl_xf(trim, m, (0.224, 0.0, 0.0), (0.268, 0.0, 0.0), 0.036, 0.052, "gold_metal", segs=8, bevel=0.005)
    add_ring_xf(trim, m, (0.268, 0.0, 0.0), 0.052, 0.007, "gold_metal", major_segs=10, minor_segs=4, axis="X")

    # Hanging crimson cord tassel anchored at upper-middle collar, draping straight down in world -Z
    anchor_world = m @ Vector((-0.115, -0.010, -0.028))
    wm = xf(anchor_world)
    add_ring_xf(trim, wm, (0.0, 0.0, -0.012), 0.014, 0.0035, "tassel_cloth", major_segs=10, minor_segs=4, axis="Y")
    add_cyl_xf(trim, wm, (0.0, 0.0, -0.022), (0.0, 0.0, -0.072), 0.005, 0.005, "tassel_cloth", segs=6)
    add_cyl_xf(trim, wm, (0.0, 0.0, -0.068), (0.0, 0.0, -0.088), 0.013, 0.016, "gold_metal", segs=8, bevel=0.003)
    add_cone_xf(trim, wm, (0.0, 0.0, -0.150), (0.0, 0.0, -0.086), 0.026, 0.013, "tassel_cloth", segs=8)

    finalize_part(body, mats, col, seed=105)
    finalize_part(trim, mats, col, seed=1055)


# --------------------------------------------------------------------------------------
# 6. secret_key: Ornate crimson-and-brass Joeball skeleton key
# --------------------------------------------------------------------------------------
def build_secret_key():
    pal = {
        "brass_metal": "#C99832",
        "gold_metal": "#E8BF46",
        "crimson_gloss": "#D43036",
        "ivory_shell": "#F2ECE0",
        "steel_metal": "#3E434D",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_secret_key")

    key_metal = core.Part("SecretKey_Metal")
    key_enamel = core.Part("SecretKey_Enamel")
    # Posed diagonally upright (~52 deg tilt) so bow is top-left and bit rests near bottom-right
    m = xf((0.0, 0.0, 0.24), (-14.0, 40.0, -10.0))

    # Ornate circular bow handle at local top (z = +0.155)
    bow_c = (0.0, 0.0, 0.155)
    add_ring_xf(key_metal, m, bow_c, 0.088, 0.014, "brass_metal", major_segs=16, minor_segs=6, axis="Y")
    # Decorative outer crown finials on bow
    for ang_deg in (0.0, 60.0, -60.0):
        rad = math.radians(ang_deg)
        fx, fz = math.sin(rad) * 0.105, bow_c[2] + math.cos(rad) * 0.105
        add_sphere_xf(key_metal, m, (fx, 0.0, fz), 0.014, 0.014, 0.014, "gold_metal", segs=8, rings=4)

    # Joeball inner motif inside bow
    key_enamel.mat_kind = "gloss"
    add_arc_tube_xf(key_enamel, m, bow_c, 0.062, 0.012, 12.0, 168.0, 8, "crimson_gloss", minor_segs=5, axis="Y")
    add_arc_tube_xf(key_enamel, m, bow_c, 0.062, 0.012, 192.0, 348.0, 8, "ivory_shell", minor_segs=5, axis="Y")
    key_enamel.mat_kind = None
    add_box_xf(key_metal, m, bow_c, 0.152, 0.022, 0.016, "steel_metal")
    add_cyl_xf(key_metal, m, (0.0, -0.016, bow_c[2]), (0.0, 0.016, bow_c[2]), 0.022, 0.022, "gold_metal", segs=10, bevel=0.004)
    add_cyl_xf(key_metal, m, (0.0, -0.020, bow_c[2]), (0.0, 0.020, bow_c[2]), 0.011, 0.011, "ivory_shell", segs=8)

    # Fluted octagonal brass shaft (z = +0.065 down to -0.225)
    add_cyl_xf(key_metal, m, (0.0, 0.0, 0.068), (0.0, 0.0, -0.225), 0.019, 0.016, "brass_metal", segs=8, bevel=0.004)
    # Twin turned gold collars + crimson enamel inlay sleeve
    add_ring_xf(key_metal, m, (0.0, 0.0, 0.055), 0.026, 0.008, "gold_metal", major_segs=10, minor_segs=5, axis="Z")
    key_enamel.mat_kind = "gloss"
    add_cyl_xf(key_enamel, m, (0.0, 0.0, 0.042), (0.0, 0.0, -0.005), 0.022, 0.022, "crimson_gloss", segs=8, bevel=0.003)
    key_enamel.mat_kind = None
    add_ring_xf(key_metal, m, (0.0, 0.0, -0.012), 0.025, 0.007, "gold_metal", major_segs=10, minor_segs=5, axis="Z")
    add_sphere_xf(key_metal, m, (0.0, 0.0, -0.232), 0.020, 0.020, 0.020, "gold_metal", segs=8, rings=4)

    # Intricate stepped skeleton bit & ward teeth extending +X from shaft
    add_bevel_rect_xf(key_metal, m, (0.044, 0.0, -0.172), 0.072, 0.016, 0.088, "brass_metal", bevel=0.14)
    add_bevel_rect_xf(key_metal, m, (0.072, 0.0, -0.140), 0.048, 0.018, 0.022, "gold_metal", bevel=0.16)
    add_bevel_rect_xf(key_metal, m, (0.064, 0.0, -0.172), 0.036, 0.018, 0.018, "gold_metal", bevel=0.16)
    add_bevel_rect_xf(key_metal, m, (0.078, 0.0, -0.204), 0.052, 0.018, 0.024, "gold_metal", bevel=0.16)
    # Cross-ward pin
    add_cyl_xf(key_metal, m, (0.052, -0.016, -0.172), (0.052, 0.016, -0.172), 0.009, 0.009, "crimson_gloss", segs=6)

    finalize_part(key_metal, mats, col, seed=106)
    finalize_part(key_enamel, mats, col, seed=1066)


# --------------------------------------------------------------------------------------
# 7. bicycle: Detailed low-poly crimson Miracle Cycle bike
# --------------------------------------------------------------------------------------
def build_bicycle():
    pal = {
        "crimson_body": "#D92B2B",
        "crimson_gloss": "#EE3E3E",
        "rubber_matte": "#24272C",
        "silver_metal": "#CFD6DF",
        "steel_metal": "#6E7784",
        "leather_matte": "#543522",
        "gold_metal": "#E4B83E",
        "lens_visor": "#B8E6FA",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_bicycle")

    frame = core.Part("Bicycle_Frame")
    wheels = core.Part("Bicycle_Wheels")
    gear = core.Part("Bicycle_Hardware")

    # Yaw -16 deg so front (-X) angles toward camera at azim=28
    m = xf(rot_deg=(0.0, 0.0, -16.0))
    wheel_r = 0.108
    wheel_z = wheel_r + 0.015
    front_x = -0.180
    rear_x = 0.180

    # Front & rear tires, rims, hubs, and 6 spokes each
    for wx in (front_x, rear_x):
        wc = (wx, 0.0, wheel_z)
        add_ring_xf(wheels, m, wc, wheel_r, 0.015, "rubber_matte", major_segs=14, minor_segs=5, axis="Y")
        add_ring_xf(wheels, m, wc, wheel_r - 0.017, 0.007, "silver_metal", major_segs=14, minor_segs=4, axis="Y")
        add_cyl_xf(gear, m, (wx, -0.022, wheel_z), (wx, 0.022, wheel_z), 0.014, 0.014, "steel_metal", segs=8)
        for s in range(6):
            ang = math.pi * s / 3.0
            p0 = (wx + math.cos(ang) * (wheel_r - 0.019), 0.0, wheel_z + math.sin(ang) * (wheel_r - 0.019))
            p1 = (wx - math.cos(ang) * (wheel_r - 0.019), 0.0, wheel_z - math.sin(ang) * (wheel_r - 0.019))
            add_cyl_xf(gear, m, p0, p1, 0.0035, 0.0035, "silver_metal", segs=4, cap0=False, cap1=False)

    # Key frame coordinates
    bb = Vector((0.015, 0.0, wheel_z - 0.012))
    seat_top = Vector((0.088, 0.0, wheel_z + 0.165))
    head_bot = Vector((-0.138, 0.0, wheel_z + 0.115))
    head_top = Vector((-0.155, 0.0, wheel_z + 0.185))
    fork_crown = Vector((-0.145, 0.0, wheel_z + 0.108))

    # Diamond main tubular frame
    add_cyl_xf(frame, m, bb, seat_top, 0.012, 0.011, "crimson_body", segs=6)
    add_cyl_xf(frame, m, bb, head_bot, 0.013, 0.013, "crimson_body", segs=6)
    add_cyl_xf(frame, m, seat_top - Vector((0.0, 0.0, 0.012)), head_top - Vector((0.0, 0.0, 0.010)), 0.011, 0.011, "crimson_body", segs=6)
    add_cyl_xf(frame, m, head_bot - Vector((0.0, 0.0, 0.008)), head_top + Vector((0.0, 0.0, 0.008)), 0.015, 0.015, "crimson_gloss", segs=6, bevel=0.003)
    # Gold head-tube badge
    add_box_xf(gear, m, (-0.162, 0.0, wheel_z + 0.150), 0.006, 0.012, 0.022, "gold_metal", rot_deg=(0.0, -14.0, 0.0))

    # Twin rear chainstays & seatstays
    for sy in (-0.022, 0.022):
        axle_r = Vector((rear_x, sy, wheel_z))
        add_cyl_xf(frame, m, (bb.x, sy * 0.55, bb.z), axle_r, 0.008, 0.007, "crimson_body", segs=6)
        add_cyl_xf(frame, m, (seat_top.x, sy * 0.45, seat_top.z - 0.014), axle_r, 0.007, 0.006, "crimson_body", segs=6)
        # Dual front fork blades
        axle_f = Vector((front_x, sy, wheel_z))
        add_cyl_xf(frame, m, (fork_crown.x, sy * 0.65, fork_crown.z), axle_f, 0.009, 0.007, "crimson_body", segs=6)

    # Seatpost + contoured cushioned leather saddle
    post_top = seat_top + Vector((0.015, 0.0, 0.055))
    add_cyl_xf(gear, m, seat_top, post_top, 0.008, 0.008, "silver_metal", segs=6)
    add_bevel_rect_xf(gear, m, post_top + Vector((0.008, 0.0, 0.012)), 0.095, 0.048, 0.024, "leather_matte", bevel=0.22)
    add_bevel_rect_xf(gear, m, post_top + Vector((-0.036, 0.0, 0.010)), 0.042, 0.024, 0.018, "leather_matte", bevel=0.20)

    # Angled handlebar stem + swept handlebars + black grips
    stem_top = head_top + Vector((-0.014, 0.0, 0.056))
    stem_fwd = stem_top + Vector((-0.036, 0.0, 0.008))
    add_cyl_xf(gear, m, head_top, stem_top, 0.009, 0.009, "silver_metal", segs=6)
    add_cyl_xf(gear, m, stem_top, stem_fwd, 0.009, 0.009, "silver_metal", segs=6)
    for sy in (-1, 1):
        bar_mid = stem_fwd + Vector((0.015, sy * 0.055, 0.014))
        bar_end = bar_mid + Vector((0.038, sy * 0.048, 0.004))
        add_cyl_xf(gear, m, stem_fwd, bar_mid, 0.007, 0.007, "silver_metal", segs=6)
        add_cyl_xf(gear, m, bar_mid, bar_end, 0.010, 0.011, "rubber_matte", segs=8, bevel=0.003)

    # Toothed chainring, chain loop, cranks & pedals
    add_gear_xf(gear, m, (bb.x, -0.022, bb.z), 0.028, 0.038, 0.008, 12, "steel_metal", rot_deg=(90.0, 0.0, 0.0))
    add_cyl_xf(gear, m, (bb.x, -0.022, bb.z + 0.032), (rear_x, -0.020, wheel_z + 0.014), 0.004, 0.004, "steel_metal", segs=4)
    add_cyl_xf(gear, m, (bb.x, -0.022, bb.z - 0.032), (rear_x, -0.020, wheel_z - 0.014), 0.004, 0.004, "steel_metal", segs=4)
    for sy, ang_cr in ((-1, -40.0), (1, 140.0)):
        rad = math.radians(ang_cr)
        ped_p = Vector((bb.x + math.cos(rad) * 0.052, sy * 0.032, bb.z + math.sin(rad) * 0.052))
        add_cyl_xf(gear, m, (bb.x, sy * 0.024, bb.z), ped_p, 0.006, 0.006, "silver_metal", segs=6)
        add_box_xf(gear, m, (ped_p.x, ped_p.y + sy * 0.014, ped_p.z), 0.028, 0.022, 0.010, "rubber_matte")

    # Front silver headlamp + rear luggage rack & crimson reflector
    lamp_c = (head_bot.x - 0.035, 0.0, head_bot.z + 0.018)
    add_cyl_xf(gear, m, (head_bot.x, 0.0, head_bot.z + 0.015), lamp_c, 0.006, 0.006, "silver_metal", segs=6)
    add_cyl_xf(gear, m, (lamp_c[0] + 0.014, 0.0, lamp_c[2]), (lamp_c[0] - 0.016, 0.0, lamp_c[2]), 0.016, 0.020, "silver_metal", segs=8, bevel=0.003)
    add_cyl_xf(gear, m, (lamp_c[0] - 0.015, 0.0, lamp_c[2]), (lamp_c[0] - 0.021, 0.0, lamp_c[2]), 0.017, 0.014, "lens_visor", segs=8)

    rack_z = wheel_z + 0.132
    add_bevel_rect_xf(gear, m, (rear_x + 0.010, 0.0, rack_z), 0.135, 0.056, 0.010, "silver_metal", bevel=0.18)
    add_cyl_xf(gear, m, (rear_x + 0.055, -0.022, rack_z), (rear_x, -0.022, wheel_z + 0.008), 0.005, 0.005, "silver_metal", segs=5)
    add_cyl_xf(gear, m, (rear_x + 0.055, 0.022, rack_z), (rear_x, 0.022, wheel_z + 0.008), 0.005, 0.005, "silver_metal", segs=5)
    add_box_xf(gear, m, (rear_x + 0.080, 0.0, rack_z - 0.004), 0.010, 0.024, 0.018, "crimson_gloss")

    finalize_part(frame, mats, col, seed=107)
    finalize_part(wheels, mats, col, seed=1071)
    finalize_part(gear, mats, col, seed=1072)


# --------------------------------------------------------------------------------------
# 8. bike_voucher: Golden-amber scalloped certificate coupon with wheel medallion
# --------------------------------------------------------------------------------------
def build_bike_voucher():
    pal = {
        "amber_gold": "#E8A832",
        "cream_paper": "#F6E9C8",
        "gold_metal": "#ECC244",
        "crimson_gloss": "#C82D34",
        "silver_metal": "#D0D8E2",
        "wax_gloss": "#B8242A",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_bike_voucher")

    body = core.Part("BikeVoucher_Card")
    acc = core.Part("BikeVoucher_Medallion")
    m = xf(rot_deg=(-28.0, 0.0, -8.0))

    # Scalloped 16-point certificate polygon
    pts = [
        (-0.22, -0.135), (-0.12, -0.125), (0.0, -0.138), (0.12, -0.125), (0.22, -0.135),
        (0.238, -0.065), (0.225, 0.0), (0.238, 0.065), (0.22, 0.135),
        (0.12, 0.125), (0.0, 0.138), (-0.12, 0.125), (-0.22, 0.135),
        (-0.238, 0.065), (-0.225, 0.0), (-0.238, -0.065),
    ]
    add_bevel_poly_xf(body, m, pts, -0.008, 0.016, "amber_gold", "cream_paper", "gold_metal", bevel=0.18)

    # Inner cream parchment panel
    add_bevel_rect_xf(acc, m, (0.0, -0.009, 0.0), 0.40, 0.006, 0.21, "cream_paper", bevel=0.15)
    # Crimson ribbon top/bottom border bands
    add_bevel_rect_xf(acc, m, (0.0, -0.011, 0.095), 0.41, 0.007, 0.022, "crimson_gloss", bevel=0.14)
    add_bevel_rect_xf(acc, m, (0.0, -0.011, -0.095), 0.41, 0.007, 0.022, "crimson_gloss", bevel=0.14)

    # Corner rosette studs
    for sx in (-0.195, 0.195):
        for sz in (-0.095, 0.095):
            add_cyl_xf(acc, m, (sx, -0.010, sz), (sx, -0.018, sz), 0.012, 0.008, "gold_metal", segs=8)

    # Raised spoked bicycle-wheel medallion on front-center
    med_c = (-0.035, -0.016, 0.0)
    add_ring_xf(acc, m, med_c, 0.068, 0.009, "gold_metal", major_segs=14, minor_segs=5, axis="Y")
    add_cyl_xf(acc, m, (med_c[0], -0.010, 0.0), (med_c[0], -0.022, 0.0), 0.016, 0.016, "silver_metal", segs=8)
    for s in range(6):
        ang = math.pi * s / 3.0
        p0 = (med_c[0] + math.cos(ang) * 0.064, -0.016, math.sin(ang) * 0.064)
        p1 = (med_c[0] - math.cos(ang) * 0.064, -0.016, -math.sin(ang) * 0.064)
        add_cyl_xf(acc, m, p0, p1, 0.0035, 0.0035, "silver_metal", segs=4, cap0=False, cap1=False)
    # Embossed crimson voucher bars on right side + wax seal
    for lz in (0.038, 0.008, -0.022):
        add_box_xf(acc, m, (0.115, -0.013, lz), 0.125, 0.006, 0.013, "gold_metal")
    acc.mat_kind = "gloss"
    add_cyl_xf(acc, m, (0.165, -0.010, -0.068), (0.165, -0.020, -0.068), 0.026, 0.022, "wax_gloss", segs=10)
    acc.mat_kind = None

    finalize_part(body, mats, col, seed=108)
    finalize_part(acc, mats, col, seed=1088)


# --------------------------------------------------------------------------------------
# 9. fresh_water: Faceted sky-blue mineral water bottle
# --------------------------------------------------------------------------------------
def build_fresh_water():
    pal = {
        "bottle_water": "#66C5F0",
        "sky_water": "#98DFF8",
        "label_cloth": "#F2F6FA",
        "azure_body": "#247FD1",
        "cap_visor": "#1C56AD",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_fresh_water")

    bottle = core.Part("FreshWater_Bottle")
    trim = core.Part("FreshWater_LabelAndCap")
    m = xf(rot_deg=(0.0, 6.0, 0.0))

    # Multi-ring sculpted 10-sided water bottle (height ~0.46m)
    bottle.mat_kind = "gloss"
    profile = [
        (0.000, 0.070, "bottle_water"),
        (0.016, 0.088, "bottle_water"),
        (0.048, 0.088, "bottle_water"),
        (0.058, 0.079, "sky_water"),   # grip flute 1
        (0.068, 0.088, "bottle_water"),
        (0.088, 0.088, "bottle_water"),
        (0.098, 0.079, "sky_water"),   # grip flute 2
        (0.108, 0.088, "bottle_water"),
        (0.128, 0.088, "bottle_water"),
        (0.138, 0.081, "sky_water"),   # grip flute 3
        (0.148, 0.089, "bottle_water"),
        (0.285, 0.089, "bottle_water"),
        (0.325, 0.074, "sky_water"),   # tapered shoulder
        (0.368, 0.042, "sky_water"),
        (0.388, 0.036, "bottle_water"),
        (0.415, 0.036, "bottle_water"),
    ]
    rings = [
        [m @ p for p in core.ellipse_ring(0.0, 0.0, z, r, r, 10)]
        for z, r, _ in profile
    ]
    def _bpal(k, _i):
        return profile[k][2]
    bottle.loft(rings, _bpal, closed=True, cap_start="bottle_water", cap_end="bottle_water")
    bottle.mat_kind = None

    # Neck collar ring
    add_ring_xf(trim, m, (0.0, 0.0, 0.392), 0.041, 0.006, "cap_visor", major_segs=10, minor_segs=4, axis="Z")

    # Crisp white & azure wrap-around label band (z = 0.158..0.275)
    l_rings = [
        [m @ p for p in core.ellipse_ring(0.0, 0.0, z, 0.092, 0.092, 10)]
        for z in (0.158, 0.184, 0.252, 0.275)
    ]
    def _lpal(k, _i):
        return "azure_body" if k in (0, 2) else "label_cloth"
    trim.loft(l_rings, _lpal, closed=True, cap_start="azure_body", cap_end="azure_body")

    # Raised blue wave droplet emblem centered on front label face (-Y, z=0.215)
    add_bevel_poly_xf(
        trim,
        m @ xf((0.0, 0.0, 0.215)),
        [(0.0, 0.032), (0.022, -0.008), (0.014, -0.026), (0.0, -0.032), (-0.014, -0.026), (-0.022, -0.008)],
        -0.095,
        0.009,
        "azure_body",
        bevel=0.20,
    )

    # Ridged blue screw cap at top (z = 0.405..0.460)
    add_gear_xf(trim, m, (0.0, 0.0, 0.428), 0.038, 0.044, 0.042, 12, "cap_visor")
    add_cyl_xf(trim, m, (0.0, 0.0, 0.446), (0.0, 0.0, 0.462), 0.041, 0.034, "cap_visor", segs=10)

    finalize_part(bottle, mats, col, seed=109)
    finalize_part(trim, mats, col, seed=1099)


# --------------------------------------------------------------------------------------
# 10. gold_teeth: Sculpted coral-pink gum arches hinged open at 38 deg with gold teeth
# --------------------------------------------------------------------------------------
def _build_gum_and_teeth(part_gum: core.Part, part_teeth: core.Part, m: Matrix, is_upper: bool):
    # Horseshoe U-curve in XY from rear-left (+Y) -> front (-Y) -> rear-right (+Y)
    n_arc = 11
    u_pts = []
    for i in range(n_arc):
        t = -1.0 + 2.0 * i / (n_arc - 1)  # -1..+1
        ang = t * math.pi * 0.56
        x = math.sin(ang) * 0.125
        y = -math.cos(ang) * 0.125 + 0.015
        u_pts.append(Vector((x, y, 0.0)))

    # Loft U-shaped gum ridge
    rings = []
    z_dir = -1.0 if is_upper else 1.0
    for i, p in enumerate(u_pts):
        if i == 0:
            tan = (u_pts[1] - p).normalized()
        elif i == n_arc - 1:
            tan = (p - u_pts[-2]).normalized()
        else:
            tan = (u_pts[i + 1] - u_pts[i - 1]).normalized()
        out_n = Vector((tan.y, -tan.x, 0.0)).normalized()
        up_n = Vector((0.0, 0.0, z_dir))
        # Rounded gum cross-section (6 pts)
        sec = [
            p - out_n * 0.022 + up_n * 0.002,
            p - out_n * 0.024 - up_n * 0.026,
            p - out_n * 0.010 - up_n * 0.036,
            p + out_n * 0.012 - up_n * 0.036,
            p + out_n * 0.025 - up_n * 0.024,
            p + out_n * 0.022 + up_n * 0.002,
        ]
        rings.append([m @ v for v in sec])
    part_gum.loft(rings, "gum_coral", closed=True, cap_start="gum_coral", cap_end="gum_coral")

    # 10 individual chamfered solid-gold faceted teeth along the arch
    tooth_angles = [-88, -68, -48, -30, -14, 14, 30, 48, 68, 88]
    for idx, deg in enumerate(tooth_angles):
        rad = math.radians(deg)
        tx = math.sin(rad) * 0.125
        ty = -math.cos(rad) * 0.125 + 0.015
        tm = m @ xf((tx, ty, z_dir * 0.018), (0.0, 0.0, deg))
        # Distinguish molars, canines, incisors
        if abs(deg) > 60:
            tw, td, th = 0.030, 0.032, 0.034  # molars
        elif abs(deg) > 40:
            tw, td, th = 0.024, 0.026, 0.042  # canines
        else:
            tw, td, th = 0.025, 0.020, 0.038  # incisors
        # Tapered faceted crown
        add_bevel_rect_xf(part_teeth, tm, (0.0, 0.0, 0.0), tw, td, th, "gold_metal", pal_rim="brass_metal", bevel=0.22)


def build_gold_teeth():
    pal = {
        "gum_coral": "#EA7276",
        "gold_metal": "#F0C442",
        "brass_metal": "#C8982A",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_gold_teeth")

    gums = core.Part("GoldTeeth_Gums")
    teeth = core.Part("GoldTeeth_Crowns")
    root_m = xf(rot_deg=(0.0, 0.0, -10.0)) @ Matrix.Scale(1.22, 4)

    # Lower jaw resting near Z=0
    low_m = root_m @ xf((0.0, 0.0, 0.042), (4.0, 0.0, 0.0))
    _build_gum_and_teeth(gums, teeth, low_m, is_upper=False)

    # Upper jaw hinged at rear (+Y = +0.06) opened upward by 38 deg
    hinge_y = 0.062
    hinge_z = 0.065
    up_m = root_m @ xf((0.0, hinge_y, hinge_z)) @ xf(rot_deg=(-38.0, 0.0, 0.0)) @ xf((0.0, -hinge_y, 0.022))
    _build_gum_and_teeth(gums, teeth, up_m, is_upper=True)

    # Rear brass hinge pins
    for sx in (-0.125, 0.125):
        add_cyl_xf(teeth, root_m, (sx - 0.015, hinge_y, hinge_z - 0.012), (sx + 0.015, hinge_y, hinge_z - 0.012), 0.014, 0.014, "brass_metal", segs=8, bevel=0.003)

    finalize_part(gums, mats, col, seed=110)
    finalize_part(teeth, mats, col, seed=1101)


# --------------------------------------------------------------------------------------
# 11. old_amber: Honey-gold hexagonal beveled amber crystal with prehistoric dragonfly
# --------------------------------------------------------------------------------------
def build_old_amber():
    pal = {
        "stone_rock": "#6C6A64",
        "slate_stone": "#54524E",
        "amber_crystal": "#E69524",
        "honey_crystal": "#F5B83D",
        "fossil_dark": "#3A2210",
        "wing_amber": "#633B18",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_old_amber")

    rock = core.Part("OldAmber_Base")
    amber = core.Part("OldAmber_Crystal")
    bug = core.Part("OldAmber_Insect")

    # Rough faceted stone cradle base
    rock.mat_kind = "matte"
    add_bevel_poly_xf(
        rock,
        xf((0.0, 0.0, 0.055), (90.0, 0.0, 12.0)),
        [(-0.15, -0.09), (-0.06, -0.11), (0.09, -0.10), (0.16, -0.02), (0.12, 0.09), (-0.04, 0.11), (-0.15, 0.06)],
        -0.055,
        0.11,
        "stone_rock",
        "slate_stone",
        "slate_stone",
        bevel=0.26,
    )
    rock.mat_kind = None

    # Tilted honey-gold hexagonal beveled amber slab
    am = xf((0.0, -0.008, 0.225), (-14.0, 8.0, -8.0))
    amber.mat_kind = "gloss"
    hex_pts = [
        (-0.085, -0.145),
        (0.075, -0.155),
        (0.145, -0.015),
        (0.092, 0.148),
        (-0.078, 0.160),
        (-0.148, 0.010),
    ]
    add_bevel_poly_xf(amber, am, hex_pts, -0.046, 0.092, "honey_crystal", "amber_crystal", "amber_crystal", bevel=0.24)
    # Extra secondary crystal facet tier on front & top for rich mineral silhouette
    sub_pts = [
        (-0.055, -0.100),
        (0.055, -0.105),
        (0.100, -0.010),
        (0.060, 0.105),
        (-0.055, 0.110),
        (-0.098, 0.005),
    ]
    add_bevel_poly_xf(amber, am, sub_pts, -0.056, 0.016, "amber_crystal", "honey_crystal", "honey_crystal", bevel=0.20)
    amber.mat_kind = None

    # Sculpted prehistoric dragonfly/insect in crisp bas-relief on front (-Y) face
    bm = am @ xf((0.0, -0.056, 0.005), (0.0, -14.0, 0.0))
    # Segmented abdomen, thorax, head
    add_tube_xf(
        bug,
        bm,
        [
            ((0.0, 0.0, -0.088), 0.005),
            ((0.0, -0.003, -0.045), 0.008),
            ((0.0, -0.005, 0.000), 0.012),
            ((0.0, -0.006, 0.032), 0.018),
            ((0.0, -0.005, 0.062), 0.015),
        ],
        "fossil_dark",
        segs=6,
        cap_start="fossil_dark",
        cap_end="fossil_dark",
    )
    add_sphere_xf(bug, bm, (-0.011, -0.008, 0.066), 0.007, 0.007, 0.007, "fossil_dark", segs=6, rings=3)
    add_sphere_xf(bug, bm, (0.011, -0.008, 0.066), 0.007, 0.007, 0.007, "fossil_dark", segs=6, rings=3)

    # 4 veined faceted wing plates extending outward
    for sx in (-1, 1):
        # Upper forewing
        add_bevel_poly_xf(
            bug,
            bm,
            [(sx * 0.012, 0.025), (sx * 0.095, 0.065), (sx * 0.105, 0.045), (sx * 0.020, 0.012)],
            -0.006,
            0.008,
            "wing_amber",
            bevel=0.14,
        )
        # Lower hindwing
        add_bevel_poly_xf(
            bug,
            bm,
            [(sx * 0.012, 0.012), (sx * 0.082, -0.008), (sx * 0.075, -0.026), (sx * 0.012, -0.005)],
            -0.006,
            0.008,
            "wing_amber",
            bevel=0.14,
        )

    finalize_part(rock, mats, col, seed=111)
    finalize_part(amber, mats, col, seed=1112)
    finalize_part(bug, mats, col, seed=1113)


# --------------------------------------------------------------------------------------
# 12. helix_fossil: Multi-chambered spiraling ammonite shell in limestone matrix
# --------------------------------------------------------------------------------------
def build_helix_fossil():
    pal = {
        "limestone_stone": "#9D988C",
        "matrix_stone": "#7E7A70",
        "shell_cream": "#E8D7B4",
        "fossil_tan": "#C6A878",
        "rib_tan": "#AD8A58",
        "dark_stone": "#3E3932",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_helix_fossil")

    matrix = core.Part("HelixFossil_Matrix")
    shell = core.Part("HelixFossil_Shell")

    # Tilted limestone matrix slab facing -Y
    m = xf(rot_deg=(-32.0, 0.0, -8.0))
    matrix.mat_kind = "matte"
    rock_pts = [
        (-0.15, -0.15), (-0.03, -0.18), (0.12, -0.15), (0.18, -0.03),
        (0.16, 0.12), (0.04, 0.17), (-0.11, 0.15), (-0.18, 0.02),
    ]
    add_bevel_poly_xf(matrix, m, rock_pts, -0.035, 0.095, "limestone_stone", "matrix_stone", "matrix_stone", bevel=0.22)
    matrix.mat_kind = None

    # Logarithmic spiraling ammonite loft emerging from front face (-Y)
    sm = m @ xf((0.0, -0.036, 0.005))
    steps = 36
    turns = 2.05
    rings = []
    rib_centers = []
    for k in range(steps + 1):
        t = k / steps
        ang = t * turns * 2.0 * math.pi + 0.5
        r_sp = 0.010 + 0.105 * (t ** 1.18)
        r_tb = 0.008 + 0.040 * (t ** 1.10)
        cx = r_sp * math.cos(ang)
        cz = r_sp * math.sin(ang)
        cy = -0.004 - r_tb * 0.55
        pos = Vector((cx, cy, cz))
        # Radial & forward basis for cross-section
        rad_out = Vector((math.cos(ang), 0.0, math.sin(ang)))
        fwd_y = Vector((0.0, -1.0, 0.0))
        ring = core.axis_ring(pos, rad_out, fwd_y, r_tb, r_tb * 0.92, 8)
        rings.append([sm @ p for p in ring])
        if k >= 6 and k % 2 == 0 and k < steps:
            rib_centers.append((pos, rad_out, fwd_y, r_tb))

    def _spal(k, _i):
        return "shell_cream" if k % 2 == 0 else "fossil_tan"
    shell.loft(rings, _spal, closed=True, cap_start="fossil_tan", cap_end="dark_stone")

    # Raised transverse chamber ribs hugging the outer turns
    for pos, rad_out, fwd_y, r_tb in rib_centers:
        tan = rad_out.cross(fwd_y).normalized()
        u, v = core.ortho_frame(tan, fwd_y)
        r0 = core.axis_ring(pos - tan * 0.005, u, v, r_tb * 1.10, r_tb * 1.02, 8)
        r1 = core.axis_ring(pos + tan * 0.005, u, v, r_tb * 1.10, r_tb * 1.02, 8)
        shell.loft([[sm @ p for p in r0], [sm @ p for p in r1]], "rib_tan", closed=True, cap_start="rib_tan", cap_end="rib_tan")

    finalize_part(matrix, mats, col, seed=112)
    finalize_part(shell, mats, col, seed=1122)


# --------------------------------------------------------------------------------------
# 13. dome_fossil: Domed horseshoe-crab / trilobite carapace in sandstone matrix
# --------------------------------------------------------------------------------------
def build_dome_fossil():
    pal = {
        "sandstone_rock": "#C99F6A",
        "ochre_stone": "#A67C49",
        "carapace_brown": "#8C5832",
        "fossil_tan": "#B88450",
        "ridge_shell": "#6A3E20",
        "eye_shell": "#3A2516",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_dome_fossil")

    matrix = core.Part("DomeFossil_Matrix")
    carapace = core.Part("DomeFossil_Carapace")

    m = xf(rot_deg=(-32.0, 0.0, -8.0))
    matrix.mat_kind = "matte"
    rock_pts = [
        (-0.16, -0.15), (0.0, -0.18), (0.16, -0.14), (0.18, 0.02),
        (0.14, 0.16), (-0.02, 0.18), (-0.15, 0.14), (-0.18, -0.01),
    ]
    add_bevel_poly_xf(matrix, m, rock_pts, -0.035, 0.095, "sandstone_rock", "ochre_stone", "ochre_stone", bevel=0.22)
    matrix.mat_kind = None

    # Domed horseshoe-crab cephalon carapace emerging on front face
    cm = m @ xf((0.0, -0.034, 0.010))
    # Main crescent dome shield
    dome_pts = [
        (-0.115, -0.030), (-0.105, 0.048), (-0.055, 0.105), (0.0, 0.120),
        (0.055, 0.105), (0.105, 0.048), (0.115, -0.030), (0.092, -0.075),
        (0.050, -0.040), (-0.050, -0.040), (-0.092, -0.075),
    ]
    add_bevel_poly_xf(carapace, cm, dome_pts, 0.005, -0.048, "carapace_brown", "carapace_brown", "fossil_tan", bevel=0.28)
    # Upper tiered dome cap
    cap_pts = [
        (-0.075, -0.015), (-0.065, 0.042), (0.0, 0.085),
        (0.065, 0.042), (0.075, -0.015), (0.0, -0.035),
    ]
    add_bevel_poly_xf(carapace, cm, cap_pts, -0.036, -0.028, "fossil_tan", "carapace_brown", "carapace_brown", bevel=0.26)

    # Central segmented axial spine ridge (4 stepped tergites)
    for k in range(4):
        zk = 0.055 - k * 0.032
        add_bevel_rect_xf(carapace, cm, (0.0, -0.065 + k * 0.002, zk), 0.036 - k * 0.003, 0.022, 0.026, "ridge_shell", bevel=0.20)

    # 4 pairs of angled side pleural ribs
    for k in range(4):
        zk = 0.035 - k * 0.026
        for sx in (-1, 1):
            add_bevel_rect_xf(carapace, cm, (sx * 0.055, -0.042, zk), 0.056, 0.016, 0.016, "ridge_shell", bevel=0.18, rot_deg=(0.0, sx * 22.0, 0.0))

    # Twin raised fossilized eye nodules
    for sx in (-1, 1):
        add_sphere_xf(carapace, cm, (sx * 0.055, -0.052, 0.045), 0.016, 0.014, 0.022, "eye_shell", segs=8, rings=4)

    finalize_part(matrix, mats, col, seed=113)
    finalize_part(carapace, mats, col, seed=1133)


# --------------------------------------------------------------------------------------
# 14. card_key: Sleek indigo & silver Silph Co. security keycard
# --------------------------------------------------------------------------------------
def build_card_key():
    pal = {
        "indigo_body": "#24356B",
        "navy_body": "#18234A",
        "silver_metal": "#CFD7E2",
        "steel_metal": "#586274",
        "gold_metal": "#E4B83E",
        "brass_metal": "#B88C2A",
        "charcoal_matte": "#22252C",
        "silph_gloss": "#D6343A",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_card_key")

    card = core.Part("CardKey_Body")
    acc = core.Part("CardKey_ChipAndBadge")
    m = xf(rot_deg=(-26.0, 0.0, -8.0))

    # Sleek beveled indigo keycard with chamfered top-right notch
    card_pts = [
        (-0.22, -0.135),
        (0.22, -0.135),
        (0.22, 0.085),
        (0.165, 0.135),
        (-0.22, 0.135),
    ]
    add_bevel_poly_xf(card, m, card_pts, -0.009, 0.018, "indigo_body", "navy_body", "silver_metal", bevel=0.18)

    # Silver lanyard slot bezel at top-center
    add_bevel_rect_xf(acc, m, (0.0, -0.011, 0.106), 0.068, 0.008, 0.022, "silver_metal", bevel=0.18)
    add_box_xf(acc, m, (0.0, -0.013, 0.106), 0.048, 0.006, 0.010, "charcoal_matte")

    # Dark magnetic stripe across upper band + silver trim accent bar
    add_box_xf(acc, m, (0.0, -0.010, 0.056), 0.415, 0.006, 0.030, "charcoal_matte")
    add_box_xf(acc, m, (0.0, -0.010, -0.118), 0.415, 0.005, 0.012, "silver_metal")

    # Raised gold EMV chip grid (4 contact pads on left-center)
    add_bevel_rect_xf(acc, m, (-0.125, -0.012, -0.012), 0.084, 0.008, 0.068, "brass_metal", bevel=0.16)
    for dx in (-0.020, 0.020):
        for dz in (-0.016, 0.016):
            add_box_xf(acc, m, (-0.125 + dx, -0.016, -0.012 + dz), 0.032, 0.005, 0.024, "gold_metal")
    # Center chip contact stud + edge corner rivets for extra crispness
    add_box_xf(acc, m, (-0.125, -0.017, -0.012), 0.018, 0.005, 0.018, "gold_metal")
    for rx, rz in ((-0.195, -0.100), (0.195, -0.100), (-0.195, 0.105)):
        add_cyl_xf(acc, m, (rx, -0.010, rz), (rx, -0.016, rz), 0.009, 0.007, "silver_metal", segs=6)

    # Crimson Silph badge + embossed silver security bars on right
    acc.mat_kind = "gloss"
    add_cyl_xf(acc, m, (0.095, -0.009, -0.005), (0.095, -0.018, -0.005), 0.038, 0.034, "silph_gloss", segs=8)
    acc.mat_kind = None
    add_star_xf(acc, m, (0.095, -0.019, -0.005), 0.027, 0.010, 0.008, 4, "silver_metal", rot_deg=(90.0, 0.0, 0.0))
    for bz in (-0.056, -0.074, -0.092):
        add_box_xf(acc, m, (0.095, -0.011, bz), 0.145, 0.005, 0.009, "silver_metal")

    finalize_part(card, mats, col, seed=114)
    finalize_part(acc, mats, col, seed=1144)


# --------------------------------------------------------------------------------------
# 15-17. Shared fishing rod builder + old_rod, good_rod, super_rod
# --------------------------------------------------------------------------------------
def _rod_frame():
    """Return diagonal rod matrix: local X runs from butt (-0.24) to tip (+0.28) at 45 deg."""
    return xf((0.0, 0.0, 0.25), (0.0, -45.0, -8.0))


def build_old_rod():
    pal = {
        "bamboo_wood": "#C99F54",
        "tan_wood": "#B5863C",
        "node_bark": "#6E4A22",
        "dark_wood": "#4A3018",
        "cork_matte": "#B88B56",
        "twine_cloth": "#7E5B34",
        "brass_metal": "#D1A23A",
        "steel_metal": "#8E96A2",
        "bobber_gloss": "#D92D2D",
        "white_shell": "#F2EFE6",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_old_rod")

    rod = core.Part("OldRod_Pole")
    rig = core.Part("OldRod_ReelAndBobber")
    m = _rod_frame()

    # Segmented bamboo cane shaft (4 tapered sections)
    segs_x = [(-0.24, 0.016), (-0.11, 0.014), (0.02, 0.011), (0.15, 0.0085), (0.28, 0.006)]
    for k in range(4):
        x0, r0 = segs_x[k]
        x1, r1 = segs_x[k + 1]
        p_col = "bamboo_wood" if k % 2 == 0 else "tan_wood"
        add_cyl_xf(rod, m, (x0, 0.0, 0.0), (x1, 0.0, 0.0), r0, r1, p_col, segs=8)
        if k > 0:
            add_ring_xf(rod, m, (x0, 0.0, 0.0), r0 + 0.002, 0.004, "node_bark", major_segs=8, minor_segs=4, axis="X")
            add_cyl_xf(rod, m, (x0 - 0.012, 0.0, 0.0), (x0 + 0.012, 0.0, 0.0), r0 + 0.003, r0 + 0.003, "twine_cloth", segs=8)

    # Cork handle grip & wooden butt cap
    add_cyl_xf(rod, m, (-0.23, 0.0, 0.0), (-0.13, 0.0, 0.0), 0.022, 0.021, "cork_matte", segs=8, bevel=0.004)
    add_cyl_xf(rod, m, (-0.255, 0.0, 0.0), (-0.23, 0.0, 0.0), 0.025, 0.024, "dark_wood", segs=8, bevel=0.004)

    # Simple open brass spool reel beneath handle
    rc = (-0.125, -0.010, -0.044)
    add_box_xf(rig, m, (-0.125, -0.004, -0.024), 0.032, 0.012, 0.026, "brass_metal")
    add_cyl_xf(rig, m, (rc[0], rc[1] - 0.022, rc[2]), (rc[0], rc[1] + 0.022, rc[2]), 0.032, 0.032, "brass_metal", segs=10, bevel=0.004)
    add_cyl_xf(rig, m, (rc[0], rc[1] - 0.012, rc[2]), (rc[0], rc[1] + 0.012, rc[2]), 0.024, 0.024, "twine_cloth", segs=10)
    add_cyl_xf(rig, m, (rc[0], rc[1] - 0.022, rc[2]), (rc[0] + 0.018, rc[1] - 0.036, rc[2] + 0.012), 0.005, 0.006, "dark_wood", segs=6)

    # 3 wire line eyes + taut fishing line
    guide_pts = []
    for gx, gr in ((0.01, 0.013), (0.14, 0.010), (0.275, 0.008)):
        add_cyl_xf(rig, m, (gx, 0.0, -0.006), (gx, 0.0, -0.020), 0.003, 0.003, "steel_metal", segs=4)
        add_ring_xf(rig, m, (gx, 0.0, -0.022), gr, 0.003, "steel_metal", major_segs=8, minor_segs=4, axis="X")
        guide_pts.append((gx, 0.0, -0.022))

    # Line from reel through guides to tip, then hanging vertically in world -Z
    tip_world = m @ Vector((0.28, 0.0, -0.022))
    bob_world = tip_world + Vector((0.0, 0.0, -0.175))
    add_cyl_xf(rig, m, rc, guide_pts[0], 0.0025, 0.0025, "steel_metal", segs=4)
    add_cyl_xf(rig, m, guide_pts[0], guide_pts[2], 0.0025, 0.0025, "steel_metal", segs=4)
    add_cyl_xf(rig, xf(), tip_world, bob_world + Vector((0.0, 0.0, 0.032)), 0.0025, 0.0025, "steel_metal", segs=4)

    # Classic red-and-white cork bobber hanging vertically
    bm_w = xf(bob_world)
    add_cyl_xf(rig, bm_w, (0.0, 0.0, 0.026), (0.0, 0.0, 0.044), 0.005, 0.004, "dark_wood", segs=6)
    rig.mat_kind = "gloss"
    add_sphere_xf(rig, bm_w, (0.0, 0.0, 0.006), 0.034, 0.034, 0.024, "bobber_gloss", segs=10, rings=5)
    add_sphere_xf(rig, bm_w, (0.0, 0.0, -0.008), 0.033, 0.033, 0.024, "white_shell", segs=10, rings=5)
    rig.mat_kind = None

    finalize_part(rod, mats, col, seed=115)
    finalize_part(rig, mats, col, seed=1155)


def build_good_rod():
    pal = {
        "azure_shell": "#2484D6",
        "cobalt_body": "#1C5DA8",
        "cork_matte": "#C99B62",
        "silver_metal": "#D2DAE4",
        "steel_metal": "#727D8C",
        "white_shell": "#F0F4FA",
        "dark_matte": "#262B34",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_good_rod")

    rod = core.Part("GoodRod_Blank")
    reel = core.Part("GoodRod_SpinningReel")
    m = _rod_frame()

    # Sleek tapered azure fiberglass rod blank
    add_cyl_xf(rod, m, (-0.12, 0.0, 0.0), (0.08, 0.0, 0.0), 0.015, 0.010, "cobalt_body", segs=10, bevel=0.003)
    add_cyl_xf(rod, m, (0.08, 0.0, 0.0), (0.28, 0.0, 0.0), 0.010, 0.005, "azure_shell", segs=10, bevel=0.002)
    # Silver ferrule collars
    for fx in (-0.11, 0.08):
        add_cyl_xf(rod, m, (fx - 0.010, 0.0, 0.0), (fx + 0.010, 0.0, 0.0), 0.016, 0.015, "silver_metal", segs=10)

    # Cork handle + cobalt reel seat + silver butt cap
    add_cyl_xf(rod, m, (-0.235, 0.0, 0.0), (-0.145, 0.0, 0.0), 0.022, 0.022, "cork_matte", segs=10, bevel=0.004)
    add_cyl_xf(rod, m, (-0.258, 0.0, 0.0), (-0.235, 0.0, 0.0), 0.025, 0.022, "silver_metal", segs=10, bevel=0.004)
    add_cyl_xf(rod, m, (-0.145, 0.0, 0.0), (-0.105, 0.0, 0.0), 0.021, 0.019, "cobalt_body", segs=10)

    # Geared silver spinning reel
    rc = (-0.125, -0.010, -0.056)
    add_cyl_xf(reel, m, (-0.125, 0.0, -0.015), (-0.125, -0.008, -0.048), 0.008, 0.007, "silver_metal", segs=6)
    add_bevel_rect_xf(reel, m, (rc[0] - 0.010, rc[1], rc[2]), 0.042, 0.036, 0.032, "steel_metal", bevel=0.22)
    add_cyl_xf(reel, m, (rc[0] + 0.006, rc[1], rc[2]), (rc[0] + 0.042, rc[1], rc[2]), 0.026, 0.020, "silver_metal", segs=10, bevel=0.004)
    # Bail arm loop + crank handle
    add_arc_tube_xf(reel, m, (rc[0] + 0.028, rc[1], rc[2]), 0.030, 0.0035, -80.0, 140.0, 7, "silver_metal", minor_segs=4, axis="X")
    add_cyl_xf(reel, m, (rc[0] - 0.008, rc[1] - 0.018, rc[2]), (rc[0] - 0.026, rc[1] - 0.038, rc[2] + 0.022), 0.0045, 0.0045, "silver_metal", segs=6)
    add_cyl_xf(reel, m, (rc[0] - 0.026, rc[1] - 0.038, rc[2] + 0.022), (rc[0] - 0.026, rc[1] - 0.052, rc[2] + 0.022), 0.008, 0.007, "dark_matte", segs=6)

    # 3 braced silver line guides
    guide_pts = []
    for gx, gr in ((-0.01, 0.014), (0.13, 0.011), (0.275, 0.008)):
        add_cyl_xf(reel, m, (gx - 0.008, 0.0, -0.006), (gx, 0.0, -0.024), 0.0035, 0.003, "silver_metal", segs=4)
        add_ring_xf(reel, m, (gx, 0.0, -0.024), gr, 0.0035, "silver_metal", major_segs=8, minor_segs=4, axis="X")
        guide_pts.append((gx, 0.0, -0.024))

    tip_world = m @ Vector((0.28, 0.0, -0.024))
    lure_world = tip_world + Vector((0.0, 0.0, -0.175))
    add_cyl_xf(reel, m, (rc[0] + 0.040, rc[1], rc[2]), guide_pts[0], 0.0025, 0.0025, "silver_metal", segs=4)
    add_cyl_xf(reel, m, guide_pts[0], guide_pts[2], 0.0025, 0.0025, "silver_metal", segs=4)
    add_cyl_xf(reel, xf(), tip_world, lure_world + Vector((0.0, 0.0, 0.040)), 0.0025, 0.0025, "silver_metal", segs=4)

    # Blue-white torpedo float lure + silver tail spinner
    lm_w = xf(lure_world)
    reel.mat_kind = "gloss"
    add_cyl_xf(reel, lm_w, (0.0, 0.0, 0.042), (0.0, 0.0, 0.004), 0.005, 0.024, "azure_shell", segs=8)
    add_cyl_xf(reel, lm_w, (0.0, 0.0, 0.004), (0.0, 0.0, -0.036), 0.024, 0.006, "white_shell", segs=8)
    reel.mat_kind = None
    add_bevel_rect_xf(reel, lm_w, (0.0, 0.0, -0.048), 0.018, 0.006, 0.022, "silver_metal", bevel=0.18)

    finalize_part(rod, mats, col, seed=116)
    finalize_part(reel, mats, col, seed=1166)


def build_super_rod():
    pal = {
        "charcoal_body": "#2A2E38",
        "gold_metal": "#E8BD3E",
        "brass_metal": "#BE8F26",
        "steel_metal": "#7B8596",
        "crimson_gloss": "#D42E38",
        "eva_matte": "#1B1E24",
        "silver_metal": "#D6DEE8",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_super_rod")

    rod = core.Part("SuperRod_Blank")
    reel = core.Part("SuperRod_Baitcaster")
    m = _rod_frame()

    # Heavy charcoal-carbon tapered rod blank with gold & crimson tournament wraps
    add_cyl_xf(rod, m, (-0.11, 0.0, 0.0), (0.28, 0.0, 0.0), 0.016, 0.006, "charcoal_body", segs=10)
    for wx in (-0.09, 0.02, 0.14, 0.25):
        wr = 0.016 - (wx + 0.11) / 0.39 * 0.009
        add_cyl_xf(rod, m, (wx - 0.010, 0.0, 0.0), (wx + 0.010, 0.0, 0.0), wr + 0.0025, wr + 0.0025, "gold_metal", segs=10)
        add_cyl_xf(rod, m, (wx + 0.010, 0.0, 0.0), (wx + 0.017, 0.0, 0.0), wr + 0.002, wr + 0.002, "crimson_gloss", segs=10)

    # Split black EVA foam grip + gold fighting butt pommel
    add_cyl_xf(rod, m, (-0.245, 0.0, 0.0), (-0.185, 0.0, 0.0), 0.024, 0.022, "eva_matte", segs=10, bevel=0.004)
    add_cyl_xf(rod, m, (-0.185, 0.0, 0.0), (-0.155, 0.0, 0.0), 0.017, 0.017, "gold_metal", segs=10)
    add_cyl_xf(rod, m, (-0.155, 0.0, 0.0), (-0.105, 0.0, 0.0), 0.022, 0.020, "eva_matte", segs=10, bevel=0.004)
    add_cyl_xf(rod, m, (-0.265, 0.0, 0.0), (-0.245, 0.0, 0.0), 0.027, 0.025, "gold_metal", segs=10, bevel=0.004)

    # Star-drag brass-and-steel baitcaster reel sitting atop handle (+Z)
    rc = (-0.125, 0.0, 0.036)
    add_bevel_rect_xf(reel, m, rc, 0.056, 0.058, 0.042, "steel_metal", bevel=0.22)
    add_cyl_xf(reel, m, (rc[0], -0.024, rc[2]), (rc[0], 0.024, rc[2]), 0.020, 0.020, "gold_metal", segs=10)
    # 5-point star drag wheel + dual-paddle crank handle on -Y side
    add_star_xf(reel, m, (rc[0], -0.034, rc[2]), 0.024, 0.012, 0.008, 5, "gold_metal", "brass_metal", rot_deg=(90.0, 0.0, 0.0))
    add_bevel_rect_xf(reel, m, (rc[0], -0.042, rc[2]), 0.012, 0.006, 0.052, "gold_metal", bevel=0.16, rot_deg=(0.0, 28.0, 0.0))
    add_cyl_xf(reel, m, (rc[0] - 0.010, -0.042, rc[2] + 0.022), (rc[0] - 0.010, -0.054, rc[2] + 0.022), 0.007, 0.006, "eva_matte", segs=6)
    add_cyl_xf(reel, m, (rc[0] + 0.010, -0.042, rc[2] - 0.022), (rc[0] + 0.010, -0.054, rc[2] - 0.022), 0.007, 0.006, "eva_matte", segs=6)

    # 4 heavy braced gold line guides along top (+Z)
    guide_pts = []
    for gx, gr in ((-0.03, 0.014), (0.07, 0.012), (0.17, 0.010), (0.275, 0.008)):
        add_cyl_xf(reel, m, (gx - 0.008, 0.0, 0.006), (gx, 0.0, 0.022), 0.0035, 0.003, "gold_metal", segs=4)
        add_ring_xf(reel, m, (gx, 0.0, 0.022), gr, 0.0035, "gold_metal", major_segs=8, minor_segs=4, axis="X")
        guide_pts.append((gx, 0.0, 0.022))

    tip_world = m @ Vector((0.28, 0.0, 0.022))
    lure_world = tip_world + Vector((0.0, 0.0, -0.180))
    add_cyl_xf(reel, m, (rc[0] + 0.026, 0.0, rc[2]), guide_pts[0], 0.0025, 0.0025, "silver_metal", segs=4)
    add_cyl_xf(reel, m, guide_pts[0], guide_pts[3], 0.0025, 0.0025, "silver_metal", segs=4)
    add_cyl_xf(reel, xf(), tip_world, lure_world + Vector((0.0, 0.0, 0.032)), 0.0025, 0.0025, "silver_metal", segs=4)

    # Faceted golden-and-crimson diving plug lure hanging vertically
    lm_w = xf(lure_world, (0.0, 12.0, 0.0))
    add_cyl_xf(reel, lm_w, (0.0, 0.0, 0.032), (0.0, 0.0, 0.002), 0.010, 0.024, "gold_metal", segs=6, bevel=0.003)
    add_cyl_xf(reel, lm_w, (0.0, 0.0, 0.002), (0.0, 0.0, -0.038), 0.024, 0.008, "crimson_gloss", segs=6, bevel=0.003)
    # Diving lip & tail fin
    add_bevel_rect_xf(reel, lm_w, (0.0, -0.020, 0.026), 0.024, 0.022, 0.006, "silver_metal", bevel=0.14, rot_deg=(-25.0, 0.0, 0.0))
    add_bevel_rect_xf(reel, lm_w, (0.0, 0.0, -0.048), 0.022, 0.006, 0.018, "gold_metal", bevel=0.16)

    finalize_part(rod, mats, col, seed=117)
    finalize_part(reel, mats, col, seed=1177)


# --------------------------------------------------------------------------------------
# 18. running_shoes: Pair of sporty crimson-and-white athletic sneakers
# --------------------------------------------------------------------------------------
def _build_single_shoe(shoe_upper: core.Part, shoe_trim: core.Part, m: Matrix, side_sign: float):
    # Chunky white midsole + charcoal tread outsole (Y: -0.145 toe to +0.125 heel)
    sole_pts = [
        (-0.046, -0.125), (0.046, -0.125), (0.056, -0.055),
        (0.050, 0.035), (0.054, 0.115), (0.032, 0.140),
        (-0.032, 0.140), (-0.054, 0.115), (-0.050, 0.035), (-0.056, -0.055),
    ]
    # rot_deg=(90, 0, 0) maps (x, y_ext, z_poly) -> (x, -z_poly, +y_ext)
    sole_pts_flipped = [(px, -py) for px, py in sole_pts]
    sm = m @ xf((0.0, 0.0, 0.0), (90.0, 0.0, 0.0))
    add_bevel_poly_xf(shoe_trim, sm, sole_pts_flipped, 0.000, 0.020, "tread_matte", "tread_matte", "tread_matte", bevel=0.14)
    add_bevel_poly_xf(shoe_trim, sm, sole_pts_flipped, 0.018, 0.032, "sole_white", "sole_white", "sole_white", bevel=0.16)

    # White sculpted rubber toe bumper at -Y seated onto midsole
    add_sphere_xf(shoe_trim, m, (0.0, -0.116, 0.048), 0.046, 0.036, 0.024, "sole_white", segs=8, rings=4)

    # Crimson vamp & heel upper lofted along Y (bottom overlaps cleanly into white midsole z=0.038..0.050)
    upper_specs = [
        (-0.112, 0.052, 0.038, 0.024),
        (-0.062, 0.064, 0.048, 0.036),
        (-0.012, 0.078, 0.050, 0.046),
        (0.045, 0.090, 0.048, 0.056),
        (0.102, 0.092, 0.046, 0.058),
        (0.125, 0.086, 0.038, 0.050),
    ]
    u_rings = []
    for cy, cz, rx, rz in upper_specs:
        ring = core.axis_ring(Vector((0.0, cy, cz)), Vector((1.0, 0.0, 0.0)), Vector((0.0, 0.0, 1.0)), rx, rz, 8)
        u_rings.append([m @ p for p in ring])
    shoe_upper.loft(u_rings, "crimson_body", closed=True, cap_start="crimson_gloss", cap_end="crimson_body")

    # Padded white ankle collar + puffed tongue + rear heel pull loop
    add_ring_xf(shoe_trim, m, (0.0, 0.072, 0.138), 0.044, 0.016, "collar_white", major_segs=10, minor_segs=5, axis="Z", rot_deg=(-12.0, 0.0, 0.0))
    add_bevel_rect_xf(shoe_upper, m, (0.0, 0.018, 0.125), 0.048, 0.024, 0.056, "crimson_gloss", bevel=0.22, rot_deg=(-36.0, 0.0, 0.0))
    add_bevel_rect_xf(shoe_trim, m, (0.0, 0.124, 0.152), 0.020, 0.016, 0.030, "sole_white", bevel=0.18, rot_deg=(18.0, 0.0, 0.0))

    # White chevron speed stripes on outer & inner flanks
    for sx in (-1, 1):
        add_bevel_rect_xf(shoe_trim, m, (sx * 0.049, 0.010, 0.076), 0.010, 0.082, 0.016, "sole_white", bevel=0.14, rot_deg=(18.0, 0.0, sx * -4.0))
        add_bevel_rect_xf(shoe_trim, m, (sx * 0.049, -0.006, 0.062), 0.010, 0.068, 0.014, "sole_white", bevel=0.14, rot_deg=(-12.0, 0.0, sx * -4.0))

    # Crisscross white shoelaces & gold eyelet studs
    for k in range(3):
        ly = -0.042 + k * 0.026
        lz = 0.076 + k * 0.018
        add_cyl_xf(shoe_trim, m, (-0.028, ly - 0.006, lz), (0.028, ly + 0.008, lz + 0.005), 0.0045, 0.0045, "lace_white", segs=5)
        add_cyl_xf(shoe_trim, m, (0.028, ly - 0.006, lz), (-0.028, ly + 0.008, lz + 0.005), 0.0045, 0.0045, "lace_white", segs=5)
        for sx in (-0.032, 0.032):
            add_sphere_xf(shoe_trim, m, (sx, ly, lz + 0.002), 0.006, 0.006, 0.006, "gold_metal", segs=6, rings=3)


def build_running_shoes():
    pal = {
        "crimson_body": "#D42A32",
        "crimson_gloss": "#EB3F46",
        "sole_white": "#F4F5F8",
        "collar_white": "#E6E9F0",
        "lace_white": "#FAFAFC",
        "tread_matte": "#2B2F36",
        "gold_metal": "#E4B83E",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_running_shoes")

    upper = core.Part("RunningShoes_Upper")
    trim = core.Part("RunningShoes_Trim")

    _build_single_shoe(upper, trim, xf((-0.095, -0.028, 0.0), (0.0, 0.0, -10.0)), -1.0)
    _build_single_shoe(upper, trim, xf((0.095, 0.028, 0.0), (0.0, 0.0, 14.0)), 1.0)

    finalize_part(upper, mats, col, seed=118)
    finalize_part(trim, mats, col, seed=1188)


# --------------------------------------------------------------------------------------
# 19. joe_finder: Retro handheld dowsing radar scanner
# --------------------------------------------------------------------------------------
def build_joe_finder():
    pal = {
        "charcoal_matte": "#2C313A",
        "slate_body": "#566172",
        "crimson_body": "#D43238",
        "crimson_gloss": "#E8444A",
        "silver_metal": "#CFD7E2",
        "radar_visor": "#32B868",
        "emerald_visor": "#62DE8E",
        "brass_metal": "#D6A63A",
        "gold_metal": "#ECC248",
        "amber_body": "#E8A628",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_joe_finder")

    body = core.Part("JoeFinder_Console")
    radar = core.Part("JoeFinder_RadarAndAntennas")

    # Contoured handheld pistol grip grounded cleanly at Z=0
    add_bevel_rect_xf(body, xf((0.0, 0.015, 0.018)), (0.0, 0.0, 0.0), 0.095, 0.115, 0.036, "charcoal_matte", bevel=0.22)
    add_tube_xf(
        body,
        xf(),
        [
            ((0.0, 0.012, 0.030), 0.034, 0.044),
            ((0.0, -0.002, 0.095), 0.032, 0.040),
            ((0.0, -0.015, 0.165), 0.036, 0.044),
        ],
        "charcoal_matte",
        segs=8,
        cap_start="charcoal_matte",
        cap_end="charcoal_matte",
    )
    # Crimson grip pads
    for gz in (0.072, 0.105, 0.138):
        add_box_xf(body, xf(), (0.0, -0.036 - (gz - 0.07) * 0.15, gz), 0.048, 0.014, 0.018, "crimson_body")

    # Main retro console head tilted slightly toward viewer
    hm = xf((0.0, -0.010, 0.255), (-14.0, 0.0, 0.0))
    add_bevel_rect_xf(body, hm, (0.0, 0.0, 0.0), 0.225, 0.145, 0.175, "slate_body", pal_rim="charcoal_matte", bevel=0.18)
    # Crimson top cowl + rear battery block
    add_bevel_rect_xf(body, hm, (0.0, 0.0, 0.088), 0.205, 0.125, 0.026, "crimson_body", bevel=0.18)
    add_bevel_rect_xf(body, hm, (0.0, 0.082, -0.008), 0.145, 0.036, 0.115, "charcoal_matte", bevel=0.16)

    # Tilted circular green faceted radar dish + silver bezel + gold sweep needle
    rc = (0.0, -0.078, 0.022)
    add_ring_xf(radar, hm, rc, 0.068, 0.011, "silver_metal", major_segs=14, minor_segs=5, axis="Y")
    add_cyl_xf(radar, hm, (0.0, rc[1] + 0.008, rc[2]), (0.0, rc[1] - 0.006, rc[2]), 0.062, 0.058, "radar_visor", segs=12)
    add_cyl_xf(radar, hm, (0.0, rc[1] - 0.006, rc[2]), (0.0, rc[1] - 0.011, rc[2]), 0.038, 0.020, "emerald_visor", segs=10)
    add_box_xf(radar, hm, (0.014, rc[1] - 0.012, rc[2] + 0.014), 0.006, 0.005, 0.046, "gold_metal", rot_deg=(0.0, -42.0, 0.0))
    add_cyl_xf(radar, hm, (0.0, rc[1] - 0.008, rc[2]), (0.0, rc[1] - 0.016, rc[2]), 0.010, 0.007, "gold_metal", segs=6)

    # Indicator buttons & speaker grille ribs below radar dish
    add_cyl_xf(radar, hm, (-0.062, -0.072, -0.062), (-0.062, -0.086, -0.062), 0.014, 0.012, "crimson_gloss", segs=8)
    add_cyl_xf(radar, hm, (-0.024, -0.072, -0.062), (-0.024, -0.086, -0.062), 0.012, 0.010, "amber_body", segs=8)
    for sz in (-0.050, -0.062, -0.074):
        add_box_xf(body, hm, (0.048, -0.076, sz), 0.068, 0.008, 0.006, "charcoal_matte")

    # Twin curved brass dowsing antenna prongs arcing outward & upward
    for sx in (-1, 1):
        add_cyl_xf(radar, hm, (sx * 0.075, 0.0, 0.095), (sx * 0.080, 0.0, 0.118), 0.015, 0.013, "brass_metal", segs=8)
        add_tube_xf(
            radar,
            hm,
            [
                ((sx * 0.080, 0.0, 0.115), 0.009),
                ((sx * 0.118, -0.015, 0.165), 0.008),
                ((sx * 0.162, -0.032, 0.195), 0.006),
            ],
            "brass_metal",
            segs=6,
            cap_start="brass_metal",
            cap_end="brass_metal",
        )
        add_sphere_xf(radar, hm, (sx * 0.168, -0.034, 0.198), 0.013, 0.013, 0.013, "gold_metal", segs=8, rings=4)

    finalize_part(body, mats, col, seed=119)
    finalize_part(radar, mats, col, seed=1199)


# --------------------------------------------------------------------------------------
# 20. coin_case: Velvet burgundy-and-brass hinged coin pouch cracked open with gold coins
# --------------------------------------------------------------------------------------
def build_coin_case():
    pal = {
        "burgundy_cloth": "#7A1F38",
        "velvet_cloth": "#982B48",
        "crimson_body": "#B8344E",
        "brass_metal": "#C69630",
        "gold_metal": "#EAC042",
        "coin_gold": "#F4CD4A",
        "buckle_gold": "#DCA832",
        "leather_matte": "#543220",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_coin_case")

    pouch = core.Part("CoinCase_Pouch")
    hardware = core.Part("CoinCase_HardwareAndCoins")
    m = xf(rot_deg=(0.0, 0.0, -10.0))

    # Lower plush burgundy pouch body (z = 0..0.15)
    add_bevel_rect_xf(pouch, m, (0.0, 0.0, 0.075), 0.34, 0.24, 0.15, "burgundy_cloth", pal_rim="velvet_cloth", bevel=0.24)
    # Stitched front & side trim piping + brass corner guards
    add_box_xf(pouch, m, (0.0, -0.118, 0.095), 0.32, 0.012, 0.014, "crimson_body")
    for sx in (-1, 1):
        add_bevel_rect_xf(hardware, m, (sx * 0.158, -0.105, 0.025), 0.044, 0.044, 0.050, "brass_metal", bevel=0.18)

    # Rear brass hinge barrels
    hinge_y, hinge_z = 0.115, 0.152
    for sx in (-0.095, 0.095):
        add_cyl_xf(hardware, m, (sx - 0.032, hinge_y, hinge_z), (sx + 0.032, hinge_y, hinge_z), 0.014, 0.014, "brass_metal", segs=8, bevel=0.003)

    # Hinged upper burgundy lid cracked open ~26 deg toward -Y viewer
    lm = m @ xf((0.0, hinge_y, hinge_z)) @ xf(rot_deg=(-26.0, 0.0, 0.0)) @ xf((0.0, -hinge_y, 0.052))
    add_bevel_rect_xf(pouch, lm, (0.0, 0.0, 0.0), 0.345, 0.245, 0.098, "velvet_cloth", pal_rim="burgundy_cloth", bevel=0.24)
    # Ornate gold clasp strap & buckle on front of lid
    add_bevel_rect_xf(hardware, lm, (0.0, -0.125, -0.025), 0.068, 0.016, 0.065, "leather_matte", bevel=0.16)
    add_bevel_rect_xf(hardware, lm, (0.0, -0.132, -0.042), 0.076, 0.014, 0.052, "buckle_gold", bevel=0.16)
    add_box_xf(hardware, lm, (0.0, -0.138, -0.042), 0.042, 0.010, 0.026, "leather_matte")

    # Twin side leather strap loops + brass D-rings
    for sx in (-1, 1):
        add_bevel_rect_xf(hardware, m, (sx * 0.175, 0.0, 0.115), 0.020, 0.038, 0.038, "leather_matte", bevel=0.16)
        add_ring_xf(hardware, m, (sx * 0.195, 0.0, 0.115), 0.024, 0.006, "brass_metal", major_segs=10, minor_segs=4, axis="X")

    # 7 gleaming faceted octagonal gold coins peeking out of the open mouth slot!
    coin_specs = [
        (-0.095, -0.095, 0.162, (62.0, -18.0, 12.0)),
        (-0.050, -0.105, 0.175, (72.0, -8.0, -6.0)),
        (-0.005, -0.112, 0.184, (68.0, 4.0, 8.0)),
        (0.042, -0.106, 0.176, (74.0, 12.0, -10.0)),
        (0.090, -0.094, 0.162, (64.0, 20.0, 14.0)),
        (-0.028, -0.078, 0.196, (54.0, -12.0, 4.0)),
        (0.032, -0.076, 0.198, (56.0, 14.0, -8.0)),
    ]
    for cx, cy, cz, rot in coin_specs:
        cm = m @ xf((cx, cy, cz), rot)
        add_cyl_xf(hardware, cm, (0.0, -0.006, 0.0), (0.0, 0.006, 0.0), 0.038, 0.038, "coin_gold", segs=8, bevel=0.002)
        add_ring_xf(hardware, cm, (0.0, -0.006, 0.0), 0.030, 0.004, "gold_metal", major_segs=8, minor_segs=4, axis="Y")
        add_box_xf(hardware, cm, (0.0, -0.007, 0.0), 0.012, 0.004, 0.030, "gold_metal")

    finalize_part(pouch, mats, col, seed=120)
    finalize_part(hardware, mats, col, seed=1202)


# --------------------------------------------------------------------------------------
# Registry & build runner
# --------------------------------------------------------------------------------------
ITEM_BUILDERS = [
    ("town_map", build_town_map),
    ("oaks_parcel", build_oaks_parcel),
    ("ss_ticket", build_ss_ticket),
    ("silph_scope", build_silph_scope),
    ("poke_flute", build_poke_flute),
    ("secret_key", build_secret_key),
    ("bicycle", build_bicycle),
    ("bike_voucher", build_bike_voucher),
    ("fresh_water", build_fresh_water),
    ("gold_teeth", build_gold_teeth),
    ("old_amber", build_old_amber),
    ("helix_fossil", build_helix_fossil),
    ("dome_fossil", build_dome_fossil),
    ("card_key", build_card_key),
    ("old_rod", build_old_rod),
    ("good_rod", build_good_rod),
    ("super_rod", build_super_rod),
    ("running_shoes", build_running_shoes),
    ("joe_finder", build_joe_finder),
    ("coin_case", build_coin_case),
]


def _parse_args(argv: list[str]) -> argparse.Namespace:
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    p = argparse.ArgumentParser(description="Build 20 Key Items & Field Gear GLBs and studio icons.")
    p.add_argument("--only", nargs="*", help="Optional subset of item IDs to build")
    return p.parse_args(argv)


def main() -> int:
    args = _parse_args(sys.argv)
    only_set = set(args.only) if args.only else None

    items_common.ensure_item_dirs(TMP_DIR)
    panels = []

    for item_id, builder in ITEM_BUILDERS:
        if only_set is not None and item_id not in only_set:
            continue
        builder()
        objs = list(core.OBJECTS)
        tri_count = sum(len(ob.data.polygons) for ob in objs if ob.type == "MESH" and ob.data is not None)
        _, _, _, size = items_common.compute_scene_bounds(objs)
        print(f"[{item_id}] meshes={len(objs)}, tris={tri_count}, size=({size.x:.3f}, {size.y:.3f}, {size.z:.3f})")
        tile = items_common.export_item_and_render(
            item_id=item_id,
            arm=None,
            objects=objs,
            tmp_dir=TMP_DIR,
            azim=28.0,
            elev=20.0,
            icon_size=192,
            panel_size=260,
            auto_ground=True,
        )
        panels.append(tile)

    if only_set is None and panels:
        items_common.save_contact_sheet(panels, CONTACT_SHEET_PATH, cols=5)

    if os.path.isdir(TMP_DIR):
        shutil.rmtree(TMP_DIR, ignore_errors=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
