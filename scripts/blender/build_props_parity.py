"""Build and export 18 Landmark & Interior parity props in Blender 5.1.

Flat matte PBR low-poly style matching build_interior_props.py (no emissive palette keys).
Props face -Y (front), grounded at z = 0, XY-centered.

Outputs:
  - public/models/props/<id>.glb
  - models/blend/props/<id>.blend
  - models/previews/props_parity_a.png / props_parity_b.png (contact sheets)
"""

from __future__ import annotations

import math
import os
import sys

import bmesh
import numpy as np
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, items_common  # noqa: E402
from blender.build_interior_props import _export_interior_prop  # noqa: E402


def V(*a):
    return Vector(a[0] if len(a) == 1 else a)



# --------------------------------------------------------------------------------------
# Helpers
# --------------------------------------------------------------------------------------
def begin(pal: dict, prefix: str, name: str):
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials(prefix)
    return core.Part(name), mats, col


BONE_K = 1.0


def _bk(pal):
    return BONE_K if pal.startswith(("bone", "tooth")) else 1.0


def tube(p, a, b, r0, pal, r1=None, segs=8, cap=True, up=None):
    """Straight (optionally tapered) capped tube from a to b."""
    a, b = V(a), V(b)
    r1 = r0 if r1 is None else r1
    r0, r1 = r0 * _bk(pal), r1 * _bk(pal)
    d = b - a
    if up is None:
        up = V((0, 0, 1)) if abs(d.z) < 0.9 * d.length else V((0, -1, 0))
    c = pal if cap else None
    p.limb([(a, r0, r0), (b, r1, r1)], pal, segs=segs, cap_start=c, cap_end=c, up_hint=up)


def path(p, pts, radii, pal, segs=6, smooth=True, cap=True, up=None):
    k = _bk(pal)
    items = [(V(pt), r * k, r * k) if not isinstance(r, tuple) else (V(pt), r[0] * k, r[1] * k) for pt, r in zip(pts, radii)]
    c = pal if cap else None
    p.limb(items, pal, segs=segs, cap_start=c, cap_end=c, up_hint=up or V((0, -1, 0)), smooth_path=smooth)


def cyl(p, z0, z1, r, pal, segs=10, cx=0.0, cy=0.0, r_top=None, bevel=0.01):
    items_common.add_bevel_cylinder(p, z0, z1, r, pal, segs=segs, bevel=bevel, cx=cx, cy=cy, r_top=r_top)


def ring(p, c, major, minor, pal, axis="Z", ms=12, ns=5):
    items_common.add_torus_ring(p, c, major, minor, pal, major_segs=ms, minor_segs=ns, axis=axis)


def mark(p) -> int:
    return len(p.bm.verts)


def tilt(p, start: int, deg: float, pivot, axis="X"):
    verts = list(p.bm.verts)[start:]
    bmesh.ops.rotate(p.bm, verts=verts, cent=V(pivot), matrix=Matrix.Rotation(math.radians(deg), 3, axis))


def rot_pt(pt, deg, pivot, axis="X"):
    pv = V(pivot)
    return pv + Matrix.Rotation(math.radians(deg), 3, axis) @ (V(pt) - pv)


def done(p, mats, col, prop_id, seed, tmp_dir, ortho=3.0, azim=34.0, elev=20.0, jitter=0.010):
    core.finalize(p, mats, col, seed=seed, faceted=True, jitter=jitter, shade_min=0.78)
    return _export_interior_prop(prop_id, tmp_dir, ortho_scale=ortho, azim=azim, elev=elev)


# --------------------------------------------------------------------------------------
# 1. tower_gravestone
# --------------------------------------------------------------------------------------
def build_tower_gravestone(tmp_dir):
    pal = {
        "lavender_stone": "#a9a3c4",
        "light_stone": "#c9c5dc",
        "dark_stone": "#7a7494",
        "carving_stone": "#5f5a78",
        "brass_metal": "#b08d3c",
        "ash_matte": "#3f3a4a",
        "incense_wood": "#6b4423",
        "tip_red": "#b4402f",
        "moss_leaf": "#6f8f5c",
    }
    p, mats, col = begin(pal, "Mat_TowerGrave", "TowerGrave")
    p.box((0, 0, 0.06), 1.14, 0.92, 0.12, "dark_stone")
    p.box((0, 0.12, 0.19), 0.88, 0.52, 0.14, "lavender_stone")
    p.box((0, 0.12, 0.30), 0.74, 0.40, 0.08, "light_stone")
    p.box((0, 0.12, 0.84), 0.60, 0.30, 1.00, "lavender_stone")
    p.box((0, 0.12, 1.37), 0.70, 0.38, 0.06, "light_stone")
    y0 = 0.12 - 0.15
    pts = [V(-0.35, y0, 1.40), V(0.35, y0, 1.40), V(0.35, y0, 1.48), V(0, y0, 1.66), V(-0.35, y0, 1.48)]
    p.plate(pts, V(0, 0.30, 0), "light_stone")
    # carved cross + inscription bands
    p.box((0, -0.04, 1.02), 0.07, 0.03, 0.46, "carving_stone")
    p.box((0, -0.04, 1.14), 0.26, 0.03, 0.07, "carving_stone")
    for z, w in ((0.74, 0.38), (0.64, 0.30), (0.54, 0.34)):
        p.box((0, -0.04, z), w, 0.03, 0.04, "carving_stone")
    # incense dish
    cyl(p, 0.12, 0.20, 0.17, "brass_metal", segs=10, cy=-0.28, bevel=0.02)
    cyl(p, 0.20, 0.215, 0.12, "ash_matte", segs=10, cy=-0.28, bevel=0.0)
    for dx, tx in ((-0.06, -0.10), (0.0, 0.0), (0.06, 0.10)):
        tube(p, (dx, -0.28, 0.21), (tx, -0.28 - abs(tx) * 0.5, 0.66), 0.008, "incense_wood", segs=5)
        p.sphere((tx, -0.28 - abs(tx) * 0.5, 0.67), 0.014, 0.014, 0.014, "tip_red", segs=5, rings=3)
    p.box((0.38, -0.32, 0.135), 0.22, 0.16, 0.03, "moss_leaf")
    p.box((-0.40, -0.12, 0.135), 0.18, 0.18, 0.03, "moss_leaf")
    return done(p, mats, col, "tower_gravestone", 901, tmp_dir, ortho=2.4)


# --------------------------------------------------------------------------------------
# 2. power_generator
# --------------------------------------------------------------------------------------
def build_power_generator(tmp_dir):
    pal = {
        "steel_metal": "#94a3b8",
        "steel_dk_metal": "#475569",
        "frame_metal": "#334155",
        "copper_metal": "#b86b3a",
        "copper_dk_metal": "#8a4a26",
        "yellow_hazard": "#e8b923",
        "black_hazard": "#1b1f2a",
        "gauge_white": "#e5e7eb",
        "needle_red": "#b91c1c",
        "pip_green": "#6b9f78",
        "pip_amber": "#c9a14a",
        "cable_rubber": "#1f2937",
    }
    p, mats, col = begin(pal, "Mat_PowerGen", "PowerGen")
    p.box((0, 0, 0.06), 2.40, 1.20, 0.12, "frame_metal")
    for x in (-0.55, 0.50):
        p.box((x, 0.10, 0.22), 0.24, 0.70, 0.20, "steel_dk_metal")
    zc, yc = 0.68, 0.10
    tube(p, (-0.95, yc, zc), (0.40, yc, zc), 0.40, "steel_metal", segs=12)
    tube(p, (-0.98, yc, zc), (-0.90, yc, zc), 0.45, "steel_dk_metal", segs=12)
    tube(p, (0.40, yc, zc), (0.48, yc, zc), 0.45, "steel_dk_metal", segs=12)
    for i in range(8):
        x0 = -0.78 + i * 0.12
        tube(p, (x0, yc, zc), (x0 + 0.12, yc, zc), 0.415, "yellow_hazard" if i % 2 == 0 else "black_hazard", segs=12)
    tube(p, (0.48, yc, zc), (1.10, yc, zc), 0.34, "copper_metal", segs=12)
    for x in (0.56, 0.72, 0.88, 1.04):
        ring(p, (x, yc, zc), 0.34, 0.045, "copper_dk_metal", axis="X", ms=12, ns=5)
    tube(p, (1.10, yc, zc), (1.18, yc, zc), 0.20, "steel_dk_metal", segs=10)
    tube(p, (-0.98, yc, zc), (-1.14, yc, zc), 0.28, "steel_metal", segs=10)
    p.cone((-1.14, yc, zc), (-1.34, yc, zc), 0.26, "steel_dk_metal", segs=10)
    # exhaust stack
    cyl(p, 1.05, 1.50, 0.09, "steel_dk_metal", segs=8, cx=-0.55, cy=0.40)
    cyl(p, 1.50, 1.56, 0.13, "frame_metal", segs=8, cx=-0.55, cy=0.40)
    # control cabinet + gauges
    p.box((-0.45, -0.46, 0.37), 0.62, 0.26, 0.50, "steel_metal")
    p.box((-0.45, -0.46, 0.64), 0.62, 0.28, 0.04, "yellow_hazard")
    for gx in (-0.62, -0.30):
        tube(p, (gx, -0.58, 0.48), (gx, -0.615, 0.48), 0.085, "gauge_white", segs=10, up=V(0, 0, 1))
        p.box((gx + 0.015, -0.62, 0.50), 0.015, 0.012, 0.07, "needle_red", rot_euler=(0, -0.5, 0))
    for i, pc in enumerate(("pip_green", "pip_amber", "pip_green")):
        p.box((-0.62 + i * 0.12, -0.595, 0.28), 0.06, 0.02, 0.05, pc)
    # cable runs
    path(p, [(-0.45, -0.46, 0.62), (-0.35, -0.20, 0.80), (-0.45, 0.0, 0.95)], [0.025, 0.025, 0.025], "cable_rubber", segs=5)
    path(p, [(1.18, yc, zc), (1.0, -0.45, 0.30), (0.5, -0.55, 0.14)], [0.04, 0.04, 0.04], "cable_rubber", segs=5)
    return done(p, mats, col, "power_generator", 902, tmp_dir, ortho=3.2)


# --------------------------------------------------------------------------------------
# 3. silph_server_rack
# --------------------------------------------------------------------------------------
def build_silph_server_rack(tmp_dir):
    pal = {
        "slate_metal": "#475569",
        "slate_dk_metal": "#1e293b",
        "panel_metal": "#64748b",
        "vent_dark": "#0f172a",
        "reel_white": "#d9dfe8",
        "tape_dark": "#2a2f3a",
        "silph_blue": "#2f5fc4",
        "pip_green": "#6b9f78",
        "pip_amber": "#c9a14a",
        "pip_rust": "#a0524a",
        "cable_rubber": "#1f2937",
    }
    p, mats, col = begin(pal, "Mat_SilphRack", "SilphRack")
    p.box((0, 0, 0.06), 1.00, 0.80, 0.12, "slate_dk_metal")
    p.box((0, 0, 1.02), 0.90, 0.70, 1.80, "slate_metal")
    p.box((0, 0, 1.95), 0.98, 0.78, 0.06, "slate_dk_metal")
    fy = -0.35
    p.box((0, fy - 0.01, 1.84), 0.82, 0.02, 0.10, "silph_blue")
    p.box((0, fy - 0.008, 1.60), 0.76, 0.016, 0.32, "vent_dark")
    for x in (-0.19, 0.19):
        tube(p, (x, fy - 0.01, 1.60), (x, fy - 0.045, 1.60), 0.125, "reel_white", segs=8, up=V(0, 0, 1))
        for k in range(3):
            a = k * math.tau / 3
            p.box((x + math.cos(a) * 0.06, fy - 0.05, 1.60 + math.sin(a) * 0.06), 0.045, 0.012, 0.045, "vent_dark")
        tube(p, (x, fy - 0.045, 1.60), (x, fy - 0.06, 1.60), 0.03, "tape_dark", segs=6, up=V(0, 0, 1))
    p.box((0, fy - 0.03, 1.46), 0.28, 0.012, 0.03, "tape_dark")
    for z in (1.32, 1.24, 1.16, 1.08, 1.00):
        p.box((0, fy - 0.008, z), 0.70, 0.016, 0.04, "vent_dark")
    for i, z in enumerate((0.84, 0.68, 0.52)):
        p.box((0, fy - 0.01, z), 0.78, 0.02, 0.13, "panel_metal")
        p.box((-0.20, fy - 0.025, z), 0.30, 0.012, 0.03, "slate_dk_metal")
        for j, pc in enumerate(("pip_green", "pip_amber", "pip_rust")):
            p.box((0.16 + j * 0.08, fy - 0.025, z), 0.04, 0.012, 0.04, pc if (i + j) % 2 == 0 else "pip_green")
    for z in (0.36, 0.26):
        p.box((0, fy - 0.008, z), 0.70, 0.016, 0.05, "vent_dark")
    for i in range(6):
        p.box((0.455, 0.0, 0.5 + i * 0.22), 0.02, 0.46, 0.05, "vent_dark")
    path(p, [(0.30, 0.30, 1.98), (0.50, 0.40, 1.60), (0.50, 0.45, 1.0)], [0.03, 0.03, 0.03], "cable_rubber", segs=5)
    return done(p, mats, col, "silph_server_rack", 903, tmp_dir, ortho=2.8)


# --------------------------------------------------------------------------------------
# 4. office_desk
# --------------------------------------------------------------------------------------
def build_office_desk(tmp_dir):
    pal = {
        "mahogany_wood": "#7c2d12",
        "mahogany_dk_wood": "#552010",
        "steel_metal": "#94a3b8",
        "steel_dk_metal": "#475569",
        "brass_metal": "#b08d3c",
        "monitor_body": "#cfd6df",
        "screen_crystal": "#6f9cb8",
        "key_matte": "#e2e8f0",
        "paper_matte": "#f1f5f9",
        "lamp_shade_cloth": "#1f6b45",
        "mug_gloss": "#b4402f",
    }
    p, mats, col = begin(pal, "Mat_OfficeDesk", "OfficeDesk")
    p.box((0, 0, 0.74), 1.90, 0.95, 0.08, "mahogany_wood")
    p.box((0, -0.485, 0.74), 1.94, 0.02, 0.06, "steel_metal")
    p.box((-0.70, 0, 0.35), 0.50, 0.80, 0.70, "mahogany_dk_wood")
    for z in (0.14, 0.36, 0.58):
        p.box((-0.70, -0.41, z), 0.44, 0.02, 0.18, "mahogany_wood")
        p.box((-0.70, -0.43, z), 0.14, 0.02, 0.025, "brass_metal")
    p.box((0.88, 0, 0.35), 0.06, 0.80, 0.70, "steel_dk_metal")
    p.box((0.20, 0.38, 0.40), 1.30, 0.04, 0.60, "mahogany_dk_wood")
    # monitor
    p.box((0.15, 0.15, 0.795), 0.26, 0.20, 0.03, "steel_dk_metal")
    p.box((0.15, 0.17, 0.89), 0.05, 0.05, 0.16, "steel_dk_metal")
    p.box((0.15, 0.12, 1.14), 0.66, 0.08, 0.46, "monitor_body")
    p.box((0.15, 0.075, 1.14), 0.56, 0.02, 0.37, "screen_crystal")
    # keyboard
    p.box((0.15, -0.22, 0.80), 0.50, 0.16, 0.03, "steel_metal")
    p.box((0.15, -0.22, 0.822), 0.44, 0.12, 0.012, "key_matte")
    # stacked papers
    for k in range(4):
        p.box((0.68, -0.08, 0.786 + k * 0.013), 0.28, 0.38, 0.012, "paper_matte", rot_euler=(0, 0, 0.14 * (k - 1.5)))
    p.box((0.68, -0.08, 0.84), 0.06, 0.06, 0.03, "steel_dk_metal")
    # banker lamp
    cyl(p, 0.78, 0.82, 0.10, "brass_metal", segs=8, cx=-0.72, cy=0.22, bevel=0.01)
    tube(p, (-0.72, 0.22, 0.82), (-0.72, 0.22, 1.02), 0.016, "brass_metal", segs=5)
    p.cone((-0.72, 0.18, 1.00), (-0.72, 0.12, 1.15), 0.14, "lamp_shade_cloth", segs=8, r_tip=0.05)
    # nameplate & mug
    p.box((-0.05, -0.38, 0.795), 0.32, 0.07, 0.03, "brass_metal")
    cyl(p, 0.78, 0.86, 0.045, "mug_gloss", segs=8, cx=0.45, cy=-0.30, bevel=0.005)
    return done(p, mats, col, "office_desk", 904, tmp_dir, ortho=2.8)


# --------------------------------------------------------------------------------------
# 5. ship_bunk
# --------------------------------------------------------------------------------------
def build_ship_bunk(tmp_dir):
    pal = {
        "mahogany_wood": "#7c2d12",
        "mahogany_dk_wood": "#552010",
        "brass_metal": "#b08d3c",
        "navy_cloth": "#1e3a6e",
        "stripe_cloth": "#d9cfae",
        "pillow_cloth": "#f1f5f9",
    }
    p, mats, col = begin(pal, "Mat_ShipBunk", "ShipBunk")
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box((sx * 0.96, sy * 0.46, 0.875), 0.10, 0.10, 1.75, "mahogany_dk_wood")
            p.box((sx * 0.96, sy * 0.46, 1.78), 0.07, 0.07, 0.05, "brass_metal")
    for zd in (0.32, 0.97):
        p.box((0, 0, zd), 1.90, 0.88, 0.05, "mahogany_wood")
        p.box((0, 0, zd + 0.10), 1.82, 0.80, 0.14, "navy_cloth")
        p.box((0.22, 0, zd + 0.175), 0.12, 0.82, 0.02, "stripe_cloth")
        p.box((0.32, 0, zd + 0.175), 0.03, 0.82, 0.02, "stripe_cloth")
        p.box((-0.70, 0, zd + 0.22), 0.40, 0.50, 0.10, "pillow_cloth")
    for z in (0.50, 1.15):
        p.box((-0.96, 0, z), 0.05, 0.90, 0.42, "mahogany_wood")
    for y in (-0.47, 0.47):
        p.box((0.0, y, 1.36), 1.90, 0.04, 0.10, "mahogany_wood")
        p.box((0.0, y, 0.70), 1.90, 0.04, 0.08, "mahogany_wood")
    # ladder at front, foot end
    for lx in (0.62, 0.92):
        p.box((lx, -0.56, 0.68), 0.045, 0.05, 1.36, "mahogany_dk_wood")
    for z in (0.18, 0.42, 0.66, 0.90, 1.14):
        p.box((0.77, -0.56, z), 0.30, 0.04, 0.04, "mahogany_wood")
    for lx in (0.62, 0.92):
        p.box((lx, -0.52, 1.36), 0.05, 0.10, 0.04, "brass_metal")
    return done(p, mats, col, "ship_bunk", 905, tmp_dir, ortho=3.2)


# --------------------------------------------------------------------------------------
# 6. galley_stove
# --------------------------------------------------------------------------------------
def build_galley_stove(tmp_dir):
    pal = {
        "steel_metal": "#cbd5e1",
        "steel_dk_metal": "#475569",
        "pot_steel_metal": "#94a3b8",
        "chrome_metal": "#e2e8f0",
        "brass_metal": "#b08d3c",
        "iron_metal": "#1f2937",
        "oven_window_crystal": "#1f2937",
        "water_crystal": "#79aec6",
        "foam_matte": "#e8eef4",
        "handle_black": "#111827",
    }
    p, mats, col = begin(pal, "Mat_GalleyStove", "GalleyStove")
    p.box((0, 0, 0.04), 1.24, 0.80, 0.08, "steel_dk_metal")
    p.box((0, 0, 0.49), 1.30, 0.85, 0.82, "steel_metal")
    p.box((0, 0, 0.925), 1.32, 0.87, 0.05, "steel_dk_metal")
    for bx in (-0.30, 0.30):
        for by in (-0.17, 0.17):
            ring(p, (bx, by, 0.955), 0.12, 0.02, "iron_metal", axis="Z", ms=10, ns=4)
            cyl(p, 0.95, 0.985, 0.06, "iron_metal", segs=8, cx=bx, cy=by, bevel=0.005)
            p.box((bx, by, 0.99), 0.30, 0.025, 0.02, "iron_metal")
            p.box((bx, by, 0.99), 0.025, 0.30, 0.02, "iron_metal")
    # boiling pot on front-right burner
    px, py = 0.30, -0.17
    cyl(p, 0.99, 1.24, 0.15, "pot_steel_metal", segs=10, cx=px, cy=py, bevel=0.01)
    ring(p, (px, py, 1.245), 0.15, 0.018, "pot_steel_metal", axis="Z", ms=10, ns=4)
    cyl(p, 1.22, 1.255, 0.135, "water_crystal", segs=10, cx=px, cy=py, bevel=0.0)
    for bxo, byo in ((-0.05, 0.02), (0.04, -0.04), (0.05, 0.05)):
        p.sphere((px + bxo, py + byo, 1.265), 0.03, 0.03, 0.025, "foam_matte", segs=6, rings=3)
    for s in (-1, 1):
        p.box((px + s * 0.19, py, 1.16), 0.09, 0.03, 0.03, "handle_black")
    # control strip + knobs
    p.box((0, -0.435, 0.83), 1.20, 0.02, 0.14, "steel_dk_metal")
    for kx in (-0.45, -0.15, 0.15, 0.45):
        tube(p, (kx, -0.44, 0.83), (kx, -0.49, 0.83), 0.04, "chrome_metal", segs=8, up=V(0, 0, 1))
    # oven
    p.box((0, -0.435, 0.42), 1.10, 0.03, 0.58, "steel_dk_metal")
    p.box((0, -0.455, 0.44), 0.84, 0.02, 0.32, "oven_window_crystal")
    tube(p, (-0.45, -0.51, 0.69), (0.45, -0.51, 0.69), 0.02, "chrome_metal", segs=6)
    for s in (-0.45, 0.45):
        p.box((s, -0.48, 0.69), 0.03, 0.06, 0.03, "chrome_metal")
    p.box((0, -0.435, 0.11), 1.10, 0.03, 0.10, "steel_dk_metal")
    # backsplash + hood
    p.box((0, 0.40, 1.25), 1.30, 0.05, 0.62, "steel_metal")
    p.box((0, 0.20, 1.64), 1.34, 0.64, 0.14, "steel_dk_metal")
    p.box((0, -0.125, 1.64), 1.34, 0.03, 0.10, "brass_metal")
    p.box((0, 0.30, 1.98), 0.52, 0.42, 0.56, "steel_metal")
    return done(p, mats, col, "galley_stove", 906, tmp_dir, ortho=3.2)


# --------------------------------------------------------------------------------------
# 7. cryo_tank
# --------------------------------------------------------------------------------------
def build_cryo_tank(tmp_dir):
    pal = {
        "brass_metal": "#a57c2a",
        "brass_dk_metal": "#6b4f1d",
        "steel_dk_metal": "#334155",
        "steel_metal": "#7b8798",
        "teal_crystal": "#5b9a94",
        "murk_matte": "#2f4f4a",
        "specimen_matte": "#8a9486",
        "rust_matte": "#7c4a2d",
        "shard_crystal": "#7fb3ab",
        "cable_rubber": "#1f2937",
    }
    p, mats, col = begin(pal, "Mat_CryoTank", "CryoTank")
    cyl(p, 0.0, 0.18, 0.64, "steel_dk_metal", segs=12, bevel=0.02)
    cyl(p, 0.18, 0.32, 0.56, "brass_metal", segs=12, bevel=0.02)
    # open arc glass tube with a shattered window facing the front
    n = 14
    a0, a1 = -math.pi / 2 + 0.60, -math.pi / 2 + math.tau - 0.60
    tops = [1.56, 1.40, 1.50, 1.34, 1.54, 1.44, 1.58, 1.38, 1.52, 1.46, 1.57, 1.36, 1.50, 1.42, 1.55]

    def arc(r, z0, jag):
        pts = []
        for i in range(n + 1):
            a = a0 + (a1 - a0) * i / n
            z = tops[i] if jag else z0
            pts.append(V(math.cos(a) * r, math.sin(a) * r, z))
        return pts

    outer = [arc(0.46, 0.32, False), arc(0.46, 0, True)]
    inner = [arc(0.41, 0.32, False), arc(0.41, 0, True)]
    p.shell(outer, inner, "teal_crystal", "teal_crystal", "brass_dk_metal")
    cyl(p, 0.32, 0.80, 0.385, "murk_matte", segs=12, bevel=0.0)
    p.sphere((0, 0.0, 0.98), 0.17, 0.15, 0.20, "specimen_matte", segs=8, rings=4)
    p.sphere((0, -0.05, 1.22), 0.11, 0.11, 0.11, "specimen_matte", segs=7, rings=4)
    path(p, [(0, 0.1, 0.9), (0, 0.22, 0.75), (0.10, 0.26, 0.62)], [0.06, 0.04, 0.015], "specimen_matte", segs=5, smooth=False)
    # ajar brass lid resting crooked on the broken rim
    s0 = mark(p)
    cyl(p, 1.54, 1.66, 0.52, "brass_metal", segs=12, bevel=0.02)
    tilt(p, s0, 9.0, (0, 0, 1.54), axis="Y")
    # pipes + cable
    tube(p, (0.50, 0.38, 0.30), (0.50, 0.38, 1.25), 0.05, "steel_metal", segs=6)
    tube(p, (0.50, 0.38, 1.25), (0.26, 0.20, 1.62), 0.05, "steel_metal", segs=6)
    cyl(p, 1.58, 1.64, 0.08, "steel_dk_metal", segs=8, cx=0.26, cy=0.20, bevel=0.005)
    path(p, [(-0.5, 0.30, 0.2), (-0.8, 0.0, 0.10), (-0.7, -0.5, 0.06)], [0.035, 0.035, 0.035], "cable_rubber", segs=5)
    # rubble + shards
    p.octa(V(0.62, -0.58, 0.05), 0.12, 0.08, 0.05, "shard_crystal")
    p.octa(V(-0.60, -0.62, 0.04), 0.09, 0.06, 0.04, "shard_crystal")
    p.octa(V(0.15, -0.78, 0.04), 0.08, 0.05, 0.04, "shard_crystal")
    p.box((-0.72, -0.20, 0.05), 0.20, 0.14, 0.10, "rust_matte", rot_euler=(0, 0, 0.5))
    return done(p, mats, col, "cryo_tank", 907, tmp_dir, ortho=3.0)


# --------------------------------------------------------------------------------------
# shared museum plinth
# --------------------------------------------------------------------------------------
def _plinth(p, w, d):
    p.box((0, 0, 0.09), w, d, 0.18, "plinth_dk_stone")
    p.box((0, 0, 0.22), w - 0.20, d - 0.20, 0.08, "plinth_stone")
    p.box((0, -d / 2 - 0.005, 0.10), 0.62, 0.02, 0.10, "brass_metal")


MUSEUM_PAL = {
    "bone_ivory": "#e9e3cf",
    "bone_shade": "#cfc6a8",
    "tooth_gloss": "#f5f1e4",
    "membrane_cloth": "#b8ad8e",
    "socket_dark": "#3a352c",
    "plinth_dk_stone": "#272a36",
    "plinth_stone": "#3b3f50",
    "brass_metal": "#b08d3c",
    "rod_steel_metal": "#5b6678",
}


# --------------------------------------------------------------------------------------
# 8. museum_aerodactyl
# --------------------------------------------------------------------------------------
def build_museum_aerodactyl(tmp_dir):
    global BONE_K
    BONE_K = 1.45
    p, mats, col = begin(dict(MUSEUM_PAL), "Mat_MuseumAero", "MuseumAero")
    _plinth(p, 3.2, 2.5)
    zt = 0.26
    zs = 1.10
    # spine + ribs
    for i in range(7):
        y = -0.35 + i * 0.13
        p.sphere((0, y, zs), 0.055, 0.06, 0.055, "bone_ivory", segs=6, rings=3)
    for i in range(5):
        y = -0.28 + i * 0.10
        ring(p, (0, y, zs - 0.10), 0.20 - abs(i - 1.5) * 0.02, 0.016, "bone_shade", axis="Y", ms=10, ns=4)
    p.box((0, 0.50, zs - 0.02), 0.30, 0.22, 0.10, "bone_ivory")
    path(p, [(0, 0.45, 1.06), (0, 0.80, 0.98), (0, 1.00, 0.80), (0, 1.12, 0.55)], [0.05, 0.04, 0.03, 0.012], "bone_ivory", segs=5)
    # neck + skull
    path(p, [(0, -0.35, zs), (0, -0.62, 1.22), (0, -0.88, 1.32)], [0.07, 0.06, 0.06], "bone_ivory", segs=6)
    tube(p, (0, -0.88, 1.32), (0, -1.28, 1.26), 0.11, "bone_ivory", r1=0.03, segs=6, up=V(0, 0, 1))
    tube(p, (0, -0.92, 1.23), (0, -1.24, 1.17), 0.05, "bone_shade", r1=0.02, segs=5, up=V(0, 0, 1))
    p.cone((0, -0.86, 1.38), (0, -0.60, 1.56), 0.06, "bone_ivory", segs=5)
    for s in (-1, 1):
        p.sphere((s * 0.10, -0.98, 1.34), 0.035, 0.035, 0.035, "socket_dark", segs=5, rings=3)
        for k in range(3):
            p.cone((s * 0.035, -1.04 - k * 0.07, 1.21 - k * 0.012), (s * 0.035, -1.04 - k * 0.07, 1.14 - k * 0.012), 0.012, "tooth_gloss", segs=4)
    # wings: arm, forearm, finger fan
    for s in (-1, 1):
        sh = (s * 0.10, -0.22, 1.12)
        el = (s * 0.62, -0.05, 1.34)
        wr = (s * 0.98, -0.40, 1.34)
        tube(p, sh, el, 0.05, "bone_ivory", r1=0.04, segs=5)
        tube(p, el, wr, 0.04, "bone_ivory", r1=0.035, segs=5)
        p.sphere(wr, 0.055, 0.055, 0.055, "bone_shade", segs=6, rings=3)
        tips = [(1.55, -0.70, 1.20), (1.62, -0.15, 1.16), (1.55, 0.40, 1.08), (1.30, 0.85, 1.00)]
        for k, (tx, ty, tz) in enumerate(tips):
            tube(p, wr, (s * tx, ty, tz), 0.03, "bone_ivory", r1=0.008, segs=5)
        mem = [wr] + [(s * tx, ty, tz - 0.015) for tx, ty, tz in tips]
        for k in range(len(mem) - 1):
            p.plate([V(mem[k]), V(mem[k + 1]), V(s * 0.12, 0.56, 1.02)], V(0, 0, 0.012), "membrane_cloth")
        tube(p, el, (s * 1.12, 0.62, 1.05), 0.028, "bone_shade", r1=0.008, segs=5)
        tube(p, sh, (s * 0.64, 0.62, 1.04), 0.024, "bone_shade", r1=0.008, segs=5)
        p.cone(wr, (s * 1.02, -0.62, 1.36), 0.035, "tooth_gloss", segs=4)
        # hind legs
        hip = (s * 0.12, 0.50, 1.02)
        knee = (s * 0.32, 0.55, 0.72)
        foot = (s * 0.34, 0.45, zt + 0.02)
        tube(p, hip, knee, 0.05, "bone_ivory", r1=0.04, segs=5)
        tube(p, knee, foot, 0.04, "bone_ivory", r1=0.03, segs=5)
        p.box((s * 0.34, 0.38, zt + 0.03), 0.14, 0.26, 0.05, "bone_shade")
        # wing support rods
        tube(p, (s * 1.00, -0.40, zt), (s * 1.00, -0.40, 1.28), 0.016, "rod_steel_metal", segs=5)
    tube(p, (0, 0.05, zt), (0, 0.05, zs - 0.15), 0.018, "rod_steel_metal", segs=5)
    tube(p, (0, 0.98, zt), (0, 0.98, 0.78), 0.016, "rod_steel_metal", segs=5)
    BONE_K = 1.0
    return done(p, mats, col, "museum_aerodactyl", 908, tmp_dir, ortho=4.2, elev=32.0)


# --------------------------------------------------------------------------------------
# 9. museum_kabutops
# --------------------------------------------------------------------------------------
def build_museum_kabutops(tmp_dir):
    global BONE_K
    BONE_K = 1.4
    p, mats, col = begin(dict(MUSEUM_PAL), "Mat_MuseumKab", "MuseumKab")
    _plinth(p, 2.2, 2.4)
    zt = 0.26
    pelvis = V(0, 0.30, 0.98)
    chest = V(0, -0.12, 1.50)
    neck = V(0, -0.30, 1.76)
    d = (chest - pelvis).normalized()
    alpha = math.atan2(-d.y, d.z)
    for i in range(7):
        t = i / 6
        c = pelvis.lerp(chest, t)
        p.sphere(c, 0.06, 0.06, 0.06, "bone_ivory", segs=6, rings=3)
    for i in range(5):
        c = pelvis.lerp(chest, 0.30 + i * 0.16)
        items_common.add_torus_ring(p, c, 0.21 - i * 0.012, 0.018, "bone_shade", major_segs=10, minor_segs=4, rot_euler=(alpha, 0, 0))
    p.box(pelvis + V(0, 0.02, -0.04), 0.36, 0.22, 0.12, "bone_ivory")
    path(p, [chest, neck], [0.07, 0.06], "bone_ivory", segs=6, smooth=False)
    # helmet skull
    p.sphere((0, -0.42, 1.88), 0.20, 0.24, 0.20, "bone_ivory", segs=8, rings=5)
    p.cone((0, -0.34, 2.00), (0, 0.05, 2.34), 0.10, "bone_shade", segs=5)
    tube(p, (0, -0.52, 1.80), (0, -0.70, 1.72), 0.09, "bone_ivory", r1=0.04, segs=6, up=V(0, 0, 1))
    for s in (-1, 1):
        p.sphere((s * 0.11, -0.58, 1.90), 0.04, 0.04, 0.04, "socket_dark", segs=5, rings=3)
    # scythe arms
    for s in (-1, 1):
        sh = (s * 0.20, -0.10, 1.42)
        el = (s * 0.50, -0.30, 1.20)
        wr = (s * 0.56, -0.66, 1.28)
        tube(p, sh, el, 0.05, "bone_ivory", r1=0.04, segs=5)
        tube(p, el, wr, 0.04, "bone_ivory", r1=0.045, segs=5)
        blade = [wr, (s * 0.54, -0.96, 1.36), (s * 0.44, -1.18, 1.56), (s * 0.28, -1.20, 1.82), (s * 0.12, -1.04, 2.02)]
        path(p, blade, [(0.05, 0.085), (0.04, 0.075), (0.032, 0.062), (0.024, 0.045), (0.006, 0.01)], "tooth_gloss", segs=4, smooth=True, up=V(1, 0, 0))
        # legs
        hip = (s * 0.17, 0.30, 0.96)
        knee = (s * 0.28, -0.08, 0.66)
        ank = (s * 0.28, 0.22, 0.38)
        toe = (s * 0.28, -0.12, zt + 0.03)
        tube(p, hip, knee, 0.06, "bone_ivory", r1=0.045, segs=5)
        tube(p, knee, ank, 0.045, "bone_ivory", r1=0.035, segs=5)
        tube(p, ank, toe, 0.035, "bone_ivory", r1=0.03, segs=5)
        p.box((s * 0.28, -0.06, zt + 0.03), 0.16, 0.40, 0.05, "bone_shade")
        for k in (-1, 0, 1):
            p.cone((s * 0.28 + k * 0.05, -0.26, zt + 0.04), (s * 0.28 + k * 0.05, -0.38, zt + 0.02), 0.02, "tooth_gloss", segs=4)
    path(p, [pelvis, (0, 0.70, 0.92), (0, 1.12, 0.62), (0, 1.32, 0.36)], [0.09, 0.07, 0.04, 0.015], "bone_ivory", segs=6)
    tube(p, (0, 1.05, zt), (0, 1.05, 0.70), 0.016, "rod_steel_metal", segs=5)
    tube(p, (0, 0.55, zt), (0, 0.45, 1.00), 0.018, "rod_steel_metal", segs=5)
    BONE_K = 1.0
    return done(p, mats, col, "museum_kabutops", 909, tmp_dir, ortho=4.2, elev=26.0)


# --------------------------------------------------------------------------------------
# 10. museum_shuttle
# --------------------------------------------------------------------------------------
def build_museum_shuttle(tmp_dir):
    pal = {
        "shuttle_white": "#eef2f6",
        "tile_black": "#1f2530",
        "window_crystal": "#334155",
        "nozzle_steel_metal": "#4b5565",
        "stripe_blue": "#2f5fc4",
        "plinth_dk_stone": "#272a36",
        "plinth_stone": "#3b3f50",
        "brass_metal": "#b08d3c",
        "strut_steel_metal": "#6b7688",
    }
    p, mats, col = begin(pal, "Mat_MuseumShuttle", "MuseumShuttle")
    _plinth(p, 3.0, 2.4)
    z0 = 1.25
    up = V(0, 0, 1)
    pitch = -14.0
    s0 = mark(p)
    # fuselage: black nose, white body
    p.limb([(V(0, -1.48, z0), 0.02, 0.02), (V(0, -1.28, z0 - 0.02), 0.15, 0.14), (V(0, -1.00, z0), 0.25, 0.25)],
           "tile_black", segs=10, cap_start="tile_black", cap_end="tile_black", up_hint=up)
    p.limb([(V(0, -1.00, z0), 0.25, 0.25), (V(0, -0.50, z0), 0.32, 0.32), (V(0, 0.90, z0), 0.35, 0.35), (V(0, 1.06, z0), 0.30, 0.30)],
           "shuttle_white", segs=10, cap_start="shuttle_white", cap_end="shuttle_white", up_hint=up)
    p.box((0, -0.1, z0 - 0.33), 0.44, 2.0, 0.05, "tile_black")
    p.box((0, -0.97, z0 + 0.25), 0.22, 0.14, 0.05, "window_crystal")
    for s in (-1, 1):
        p.box((s * 0.14, 0.15, z0 + 0.34), 0.03, 1.1, 0.025, "tile_black")
        p.box((s * 0.20, 0.88, z0 + 0.27), 0.14, 0.50, 0.14, "shuttle_white")
        # delta wings (black underside + white top)
        pts = [V(s * 0.28, -0.80, z0 - 0.24), V(s * 1.32, 0.82, z0 - 0.24), V(s * 1.32, 1.00, z0 - 0.24), V(s * 0.28, 1.00, z0 - 0.24)]
        p.plate(pts, V(0, 0, 0.03), "tile_black")
        pts2 = [V(q.x, q.y, q.z + 0.03) for q in pts]
        p.plate(pts2, V(0, 0, 0.04), "shuttle_white")
        p.box((s * 1.31, 0.92, z0 - 0.2), 0.05, 0.20, 0.10, "tile_black")
    # vertical tail
    tail = [V(-0.03, 0.32, z0 + 0.30), V(-0.03, 1.02, z0 + 0.30), V(-0.03, 0.96, z0 + 1.05), V(-0.03, 0.74, z0 + 1.05)]
    p.plate(tail, V(0.06, 0, 0), "shuttle_white")
    p.box((0, 0.85, z0 + 1.02), 0.07, 0.24, 0.07, "stripe_blue")
    # main engines
    for ex, ez in ((0, 0.12), (-0.17, -0.10), (0.17, -0.10)):
        p.cone((ex, 1.04, z0 + ez), (ex, 1.34, z0 + ez), 0.085, "nozzle_steel_metal", segs=8, r_tip=0.14)
    tilt(p, s0, pitch, (0, 0, z0), axis="X")
    # display struts to the (rotated) belly
    for sy in (-0.55, 0.55):
        top = rot_pt(V(0, sy, z0 - 0.34), pitch, (0, 0, z0))
        tube(p, (0, top.y, 0.26), (0, top.y, top.z + 0.02), 0.045, "strut_steel_metal", segs=6)
        p.box((0, top.y, top.z - 0.02), 0.30, 0.10, 0.05, "brass_metal")
    return done(p, mats, col, "museum_shuttle", 910, tmp_dir, ortho=4.0, azim=38.0, elev=26.0)


# --------------------------------------------------------------------------------------
# 11. museum_moon_stone
# --------------------------------------------------------------------------------------
def build_museum_moon_stone(tmp_dir):
    pal = {
        "plinth_dk_stone": "#272a36",
        "glass_crystal": "#9fc4d6",
        "brass_metal": "#b08d3c",
        "moon_stone": "#8f95a6",
        "moon_stone_lt": "#b9bdcb",
        "moon_stone_dk": "#626879",
        "flake_gold_metal": "#d4a93a",
    }
    p, mats, col = begin(pal, "Mat_MoonStone", "MoonStone")
    p.box((0, 0, 0.07), 1.0, 1.0, 0.14, "plinth_dk_stone")
    p.box((0, 0, 0.17), 0.84, 0.84, 0.06, "brass_metal")
    p.box((0, 0, 0.60), 0.62, 0.62, 0.80, "glass_crystal")
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box((sx * 0.32, sy * 0.32, 0.60), 0.06, 0.06, 0.84, "brass_metal")
    p.box((0, 0, 1.04), 0.84, 0.84, 0.06, "brass_metal")
    p.box((0, 0, 1.10), 0.70, 0.70, 0.06, "plinth_dk_stone")
    # brass cradle prongs
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        p.cone((math.cos(a) * 0.26, math.sin(a) * 0.26, 1.13), (math.cos(a) * 0.14, math.sin(a) * 0.14, 1.52), 0.035, "brass_metal", segs=5)
    # faceted stone chunk
    c = V(0, 0, 1.38)
    p.sphere(c, 0.30, 0.26, 0.28, "moon_stone", segs=7, rings=4)
    p.octa(c + V(-0.12, -0.06, 0.20), 0.18, 0.15, 0.17, "moon_stone_lt")
    p.octa(c + V(0.16, 0.05, 0.06), 0.16, 0.14, 0.22, "moon_stone_dk")
    p.octa(c + V(0.02, -0.12, -0.12), 0.17, 0.12, 0.14, "moon_stone_lt")
    for fx, fy, fz, sz in ((0.30, -0.08, 0.10, 0.07), (-0.28, 0.06, 0.02, 0.06), (0.10, -0.24, 0.26, 0.05), (-0.04, 0.20, 0.24, 0.06)):
        p.octa(c + V(fx, fy, fz), sz, sz * 0.9, sz * 1.4, "flake_gold_metal")
    return done(p, mats, col, "museum_moon_stone", 911, tmp_dir, ortho=2.4)


# --------------------------------------------------------------------------------------
# 12. vending_machine
# --------------------------------------------------------------------------------------
def build_vending_machine(tmp_dir):
    pal = {
        "red_gloss": "#bf3a2e",
        "red_dk_gloss": "#8f2a22",
        "cream_gloss": "#f1e7cf",
        "base_dark": "#2b2f3a",
        "window_crystal": "#2a3342",
        "chrome_metal": "#d5dbe3",
        "slot_dark": "#111827",
        "can_blue": "#3f72c4",
        "can_yellow": "#d9b73d",
        "can_green": "#4f9a64",
        "can_white": "#ecebe6",
        "btn_red": "#b4402f",
        "btn_blue": "#3b6fc0",
    }
    p, mats, col = begin(pal, "Mat_Vending", "Vending")
    fy = -0.375
    p.box((0, 0, 0.05), 0.96, 0.76, 0.10, "base_dark")
    p.box((0, 0, 0.90), 0.94, 0.74, 1.60, "red_gloss")
    p.box((0, 0, 1.76), 0.96, 0.76, 0.14, "cream_gloss")
    p.box((0, fy - 0.012, 1.76), 0.80, 0.02, 0.07, "red_gloss")
    for sx in (-1, 1):
        p.box((sx * 0.475, 0, 0.90), 0.02, 0.50, 1.40, "cream_gloss")
    # product window
    p.box((-0.18, fy - 0.008, 1.20), 0.58, 0.016, 0.88, "cream_gloss")
    p.box((-0.18, fy - 0.018, 1.20), 0.50, 0.016, 0.80, "window_crystal")
    for i, z in enumerate((1.50, 1.30, 1.10, 0.90)):
        p.box((-0.18, fy - 0.03, z - 0.07), 0.48, 0.03, 0.015, "chrome_metal")
        for j, x in enumerate((-0.32, -0.18, -0.04)):
            cpal = ("can_blue", "can_yellow", "can_green", "can_white")[(i + j) % 4]
            cyl(p, z - 0.06, z + 0.06, 0.05, cpal, segs=6, cx=x, cy=fy - 0.05, bevel=0.006)
    # coin + selection column
    p.box((0.29, fy - 0.008, 1.22), 0.28, 0.016, 0.74, "cream_gloss")
    p.box((0.29, fy - 0.02, 1.46), 0.15, 0.014, 0.18, "chrome_metal")
    p.box((0.29, fy - 0.03, 1.46), 0.03, 0.012, 0.12, "slot_dark")
    for i, bp in enumerate(("btn_red", "btn_blue", "btn_red", "btn_blue")):
        p.box((0.29, fy - 0.025, 1.24 - i * 0.11), 0.16, 0.025, 0.06, bp)
    p.box((0.29, fy - 0.02, 0.80), 0.10, 0.014, 0.08, "slot_dark")
    # chute
    p.box((0, fy - 0.008, 0.40), 0.64, 0.016, 0.26, "red_dk_gloss")
    p.box((0, fy - 0.018, 0.40), 0.54, 0.016, 0.17, "slot_dark")
    p.box((0, fy - 0.03, 0.43), 0.52, 0.02, 0.11, "chrome_metal", rot_euler=(0.25, 0, 0))
    p.box((0, fy - 0.01, 0.22), 0.80, 0.016, 0.10, "cream_gloss")
    return done(p, mats, col, "vending_machine", 912, tmp_dir, ortho=2.6)


# --------------------------------------------------------------------------------------
# 13. display_bicycle
# --------------------------------------------------------------------------------------
def build_display_bicycle(tmp_dir):
    pal = {
        "red_gloss": "#c0392b",
        "blue_gloss": "#2f5fc4",
        "tire_rubber": "#1f2937",
        "rim_metal": "#cbd5e1",
        "spoke_disc_metal": "#9db0c8",
        "chrome_metal": "#d5dbe3",
        "saddle_dark": "#2b2f3a",
        "stand_wood": "#5a3a22",
        "brass_metal": "#b08d3c",
        "steel_dk_metal": "#475569",
        "card_matte": "#f1e7cf",
    }
    p, mats, col = begin(pal, "Mat_DisplayBike", "DisplayBike")
    p.box((0, 0, 0.06), 0.90, 2.20, 0.12, "stand_wood")
    p.box((0, -1.105, 0.06), 0.94, 0.02, 0.06, "brass_metal")
    zc, r = 0.55, 0.42
    for y in (-0.60, 0.60):
        ring(p, (0, y, zc), 0.385, 0.036, "tire_rubber", axis="X", ms=18, ns=5)
        ring(p, (0, y, zc), 0.335, 0.012, "rim_metal", axis="X", ms=18, ns=4)
        tube(p, (-0.012, y, zc), (0.012, y, zc), 0.33, "spoke_disc_metal", segs=14, up=V(0, 0, 1))
        tube(p, (-0.08, y, zc), (0.08, y, zc), 0.045, "chrome_metal", segs=6, up=V(0, 0, 1))
    BB, ST, HT, HB = V(0, 0.12, 0.42), V(0, 0.30, 1.02), V(0, -0.40, 1.00), V(0, -0.43, 0.86)
    for a, b, rad, pc in ((ST, HT, 0.028, "red_gloss"), (BB, HB, 0.032, "red_gloss"), (BB, ST, 0.030, "red_gloss"), (HB, HT, 0.042, "red_gloss")):
        tube(p, a, b, rad, pc, segs=6)
    for s in (-1, 1):
        tube(p, (s * 0.05, 0.12, 0.42), (s * 0.05, 0.60, zc), 0.020, "red_gloss", segs=5)
        tube(p, (s * 0.05, 0.30, 1.0), (s * 0.05, 0.60, zc), 0.016, "red_gloss", segs=5)
        tube(p, (s * 0.05, -0.43, 0.88), (s * 0.05, -0.60, zc), 0.024, "blue_gloss", segs=5)
        # drop handlebars
        path(p, [(s * 0.25, -0.42, 1.14), (s * 0.25, -0.56, 1.08), (s * 0.25, -0.60, 0.94)], [0.02, 0.02, 0.02], "blue_gloss", segs=5, smooth=False)
        # panniers on rear rack
        p.box((s * 0.19, 0.60, 0.82), 0.10, 0.30, 0.26, "blue_gloss")
    tube(p, (0, -0.40, 1.00), (0, -0.42, 1.14), 0.026, "blue_gloss", segs=5)
    tube(p, (-0.25, -0.42, 1.14), (0.25, -0.42, 1.14), 0.020, "blue_gloss", segs=5)
    tube(p, (0, 0.30, 1.02), (0, 0.31, 1.12), 0.02, "chrome_metal", segs=5)
    p.box((0, 0.33, 1.145), 0.15, 0.30, 0.05, "saddle_dark")
    p.box((0, 0.14, 1.14), 0.07, 0.14, 0.045, "saddle_dark")
    p.box((0, 0.60, 0.96), 0.26, 0.42, 0.022, "steel_dk_metal")
    # drivetrain
    tube(p, (0.06, 0.12, 0.42), (0.085, 0.12, 0.42), 0.09, "chrome_metal", segs=10, up=V(0, 0, 1))
    tube(p, (0.09, 0.12, 0.42), (0.09, 0.22, 0.26), 0.014, "chrome_metal", segs=5)
    tube(p, (-0.09, 0.12, 0.42), (-0.09, 0.02, 0.58), 0.014, "chrome_metal", segs=5)
    p.box((0.12, 0.22, 0.25), 0.09, 0.06, 0.02, "saddle_dark")
    p.box((-0.12, 0.02, 0.59), 0.09, 0.06, 0.02, "saddle_dark")
    tube(p, (0.075, 0.12, 0.33), (0.075, 0.60, 0.52), 0.007, "saddle_dark", segs=4)
    # headlamp
    p.box((0, -0.46, 1.04), 0.07, 0.06, 0.07, "chrome_metal")
    # display cradle for rear axle + front wheel chocks
    for s in (-1, 1):
        tube(p, (s * 0.12, 0.60, 0.12), (s * 0.07, 0.60, zc), 0.018, "steel_dk_metal", segs=5)
        p.box((s * 0.06, -0.86, 0.17), 0.05, 0.16, 0.10, "saddle_dark")
    p.box((0, 0.60, 0.13), 0.30, 0.06, 0.02, "steel_dk_metal")
    p.box((0, -0.97, 0.20), 0.44, 0.03, 0.22, "card_matte", rot_euler=(-0.25, 0, 0))
    return done(p, mats, col, "display_bicycle", 913, tmp_dir, ortho=3.2, azim=50.0)


# --------------------------------------------------------------------------------------
# 14. fossil_reviver
# --------------------------------------------------------------------------------------
def build_fossil_reviver(tmp_dir):
    pal = {
        "steel_metal": "#94a3b8",
        "steel_dk_metal": "#475569",
        "frame_metal": "#2b3342",
        "dome_crystal": "#6fb0b6",
        "brass_metal": "#b08d3c",
        "console_body": "#d3dae3",
        "screen_crystal": "#5f8fae",
        "pip_green": "#6b9f78",
        "pip_amber": "#c9a14a",
        "pip_rust": "#a0524a",
        "tray_metal": "#cbd5e1",
        "fossil_shell": "#c8b27d",
        "fossil_rock": "#8d8068",
        "strand_pink": "#c46a8a",
        "strand_blue": "#4a79c4",
        "rung_gold_metal": "#d4a93a",
        "cable_rubber": "#1f2937",
        "red_gloss": "#b4402f",
    }
    p, mats, col = begin(pal, "Mat_FossilReviver", "FossilReviver")
    p.box((0, 0, 0.12), 2.00, 1.40, 0.24, "frame_metal")
    p.box((0, 0, 0.27), 1.90, 1.30, 0.06, "steel_dk_metal")
    dc = V(-0.20, 0.12, 0.30)
    p.sphere(dc, 0.52, 0.52, 0.64, "dome_crystal", segs=12, rings=6)
    ring(p, (dc.x, dc.y, 0.31), 0.52, 0.045, "brass_metal", axis="Z", ms=12, ns=5)
    tube(p, (dc.x, dc.y, 0.92), (dc.x, dc.y, 1.04), 0.03, "brass_metal", segs=6)
    # DNA helix above dome
    za, zb, hr = 1.06, 1.60, 0.14
    for ph, pc in ((0.0, "strand_pink"), (math.pi, "strand_blue")):
        pts = [(dc.x + hr * math.cos(ph + 1.5 * math.tau * t), dc.y + hr * math.sin(ph + 1.5 * math.tau * t), za + (zb - za) * t) for t in [i / 12 for i in range(13)]]
        path(p, pts, [0.022] * 13, pc, segs=4, smooth=False)
    for i in range(1, 12):
        t = i / 12
        a = 1.5 * math.tau * t
        z = za + (zb - za) * t
        tube(p, (dc.x + hr * math.cos(a), dc.y + hr * math.sin(a), z), (dc.x - hr * math.cos(a), dc.y - hr * math.sin(a), z), 0.009, "rung_gold_metal", segs=4)
    # console
    cx, cy = 0.68, 0.0
    p.box((cx, cy, 0.56), 0.56, 0.52, 0.52, "console_body")
    ang = 0.5
    n = V(0, -math.sin(ang), math.cos(ang))
    vdir = V(0, math.cos(ang), math.sin(ang))
    dctr = V(cx, cy - 0.22, 0.84)
    p.box(dctr, 0.54, 0.34, 0.05, "steel_dk_metal", rot_euler=(ang, 0, 0))
    p.box(dctr + n * 0.035 + vdir * 0.05, 0.40, 0.02, 0.20, "screen_crystal", rot_euler=(ang, 0, 0))
    for i, pc in enumerate(("pip_green", "pip_amber", "pip_rust", "pip_green")):
        p.box(dctr + n * 0.04 + vdir * -0.10 + V(-0.15 + i * 0.10, 0, 0), 0.06, 0.02, 0.05, pc, rot_euler=(ang, 0, 0))
    p.box((cx, cy - 0.27, 0.40), 0.30, 0.02, 0.20, "steel_dk_metal")
    p.box((cx, cy - 0.285, 0.40), 0.12, 0.02, 0.06, "red_gloss")
    # fossil tray
    fx, fy = -0.62, -0.46
    p.box((fx, fy, 0.34), 0.70, 0.44, 0.04, "tray_metal")
    for s in (-1, 1):
        p.box((fx + s * 0.34, fy, 0.375), 0.03, 0.44, 0.04, "tray_metal")
    p.box((fx, fy - 0.21, 0.375), 0.70, 0.03, 0.04, "tray_metal")
    p.box((fx, fy + 0.21, 0.375), 0.70, 0.03, 0.04, "tray_metal")
    p.sphere((fx, fy, 0.40), 0.20, 0.17, 0.05, "fossil_rock", segs=8, rings=3)
    ring(p, (fx, fy, 0.45), 0.10, 0.035, "fossil_shell", axis="Z", ms=10, ns=5)
    p.sphere((fx, fy, 0.45), 0.065, 0.065, 0.05, "fossil_shell", segs=7, rings=3)
    p.cone((fx + 0.16, fy - 0.06, 0.44), (fx + 0.28, fy - 0.10, 0.50), 0.03, "fossil_shell", segs=5)
    # cables + canisters
    path(p, [(0.45, 0.10, 0.32), (0.25, 0.30, 0.20), (0.05, 0.28, 0.33)], [0.035] * 3, "cable_rubber", segs=5)
    path(p, [(-0.62, -0.20, 0.34), (-0.60, 0.0, 0.2), (-0.50, 0.10, 0.34)], [0.03] * 3, "cable_rubber", segs=5)
    for x in (0.55, 0.85):
        cyl(p, 0.30, 0.90, 0.11, "steel_metal", segs=8, cx=x, cy=0.50, bevel=0.015)
        cyl(p, 0.90, 0.96, 0.05, "steel_dk_metal", segs=6, cx=x, cy=0.50, bevel=0.005)
    return done(p, mats, col, "fossil_reviver", 914, tmp_dir, ortho=3.4)


# --------------------------------------------------------------------------------------
# 15. hof_recorder
# --------------------------------------------------------------------------------------
def build_hof_recorder(tmp_dir):
    pal = {
        "marble_stone": "#e9e8ee",
        "marble_dk_stone": "#c3c2cf",
        "base_dk_stone": "#7c7a8c",
        "gold_metal": "#d4a93a",
        "gold_dk_metal": "#a87f22",
        "console_navy": "#233461",
        "screen_crystal": "#6f9cb8",
        "ball_red_gloss": "#bf3a2e",
        "ball_white_gloss": "#f4f4f6",
        "pip_green": "#6b9f78",
    }
    p, mats, col = begin(pal, "Mat_HofRecorder", "HofRecorder")
    cyl(p, 0.0, 0.14, 1.00, "base_dk_stone", segs=8, bevel=0.02)
    cyl(p, 0.14, 0.28, 0.82, "marble_dk_stone", segs=8, bevel=0.02)
    cyl(p, 0.28, 0.42, 0.64, "marble_stone", segs=8, bevel=0.02)
    cyl(p, 0.42, 1.00, 0.34, "marble_stone", segs=8, bevel=0.02, r_top=0.30)
    cyl(p, 0.42, 0.48, 0.39, "gold_metal", segs=8, bevel=0.01)
    cyl(p, 0.92, 1.00, 0.36, "gold_metal", segs=8, bevel=0.01)
    # slanted terminal head
    p.box((0, 0.0, 1.14), 0.92, 0.66, 0.22, "console_navy")
    p.box((0, -0.335, 1.14), 0.94, 0.02, 0.24, "gold_dk_metal")
    ang = 0.45
    n = V(0, -math.sin(ang), math.cos(ang))
    dctr = V(0, -0.02, 1.30)
    p.box(dctr, 0.84, 0.50, 0.06, "gold_metal", rot_euler=(ang, 0, 0))
    p.box(dctr + n * 0.04 + V(0, 0.02, 0.01), 0.64, 0.02, 0.28, "screen_crystal", rot_euler=(ang, 0, 0))
    for i in range(6):
        x = -0.30 + i * 0.12
        p.box((x, -0.35, 1.07), 0.09, 0.03, 0.03, "gold_dk_metal")
        pc = "ball_red_gloss" if i % 2 == 0 else "ball_white_gloss"
        p.sphere((x, -0.36, 1.12), 0.042, 0.03, 0.042, pc, segs=7, rings=4)
    # golden Indigo League crest
    cz = 1.82
    p.box((0, 0.22, 1.50), 0.12, 0.08, 0.40, "gold_dk_metal")
    tube(p, (0, 0.18, cz), (0, 0.26, cz), 0.33, "gold_dk_metal", segs=8, up=V(0, 0, 1))
    items_common.add_star_crystal(p, (0, 0.14, cz), 0.30, 0.13, 0.05, 8, "gold_metal", rot_euler=(math.pi / 2, 0, 0))
    for s in (-1, 1):
        p.box((s * 0.44, 0.22, cz - 0.10), 0.26, 0.05, 0.07, "gold_metal", rot_euler=(0, s * 0.5, 0))
        p.box((s * 0.50, 0.22, cz + 0.05), 0.22, 0.05, 0.06, "gold_metal", rot_euler=(0, -s * 0.4, 0))
    return done(p, mats, col, "hof_recorder", 915, tmp_dir, ortho=3.0)


# --------------------------------------------------------------------------------------
# 16. gate_binoculars
# --------------------------------------------------------------------------------------
def build_gate_binoculars(tmp_dir):
    pal = {
        "slate_stone": "#4a5568",
        "slate_dk_stone": "#2f3747",
        "brass_metal": "#b08d3c",
        "brass_dk_metal": "#7d6128",
        "chrome_metal": "#d5dbe3",
        "lens_crystal": "#4f7f9a",
        "rubber_matte": "#1f2937",
        "slot_dark": "#111827",
    }
    p, mats, col = begin(pal, "Mat_GateBino", "GateBino")
    cyl(p, 0.0, 0.14, 0.46, "slate_dk_stone", segs=8, bevel=0.02)
    cyl(p, 0.14, 1.12, 0.32, "slate_stone", segs=8, bevel=0.02, r_top=0.25)
    p.box((0, -0.27, 0.80), 0.30, 0.07, 0.28, "brass_metal")
    p.box((0, -0.31, 0.88), 0.04, 0.02, 0.10, "slot_dark")
    tube(p, (0, -0.31, 0.70), (0, -0.35, 0.70), 0.06, "chrome_metal", segs=8, up=V(0, 0, 1))
    cyl(p, 1.12, 1.20, 0.31, "brass_dk_metal", segs=8, bevel=0.01)
    tube(p, (0, 0, 1.20), (0, 0, 1.36), 0.08, "brass_metal", segs=8)
    for s in (-1, 1):
        p.box((s * 0.22, 0.02, 1.52), 0.05, 0.34, 0.36, "brass_metal")
        tube(p, (s * 0.20, 0.02, 1.52), (s * 0.27, 0.02, 1.52), 0.055, "chrome_metal", segs=6, up=V(0, 0, 1))
    p.box((0, 0.02, 1.32), 0.50, 0.34, 0.06, "brass_metal")
    s0 = mark(p)
    for s in (-1, 1):
        x = s * 0.11
        tube(p, (x, 0.34, 1.52), (x, -0.20, 1.52), 0.075, "brass_metal", segs=8, up=V(0, 0, 1))
        tube(p, (x, -0.20, 1.52), (x, -0.44, 1.52), 0.075, "slate_dk_stone", r1=0.115, segs=8, up=V(0, 0, 1))
        tube(p, (x, -0.44, 1.52), (x, -0.46, 1.52), 0.095, "lens_crystal", segs=8, up=V(0, 0, 1))
        tube(p, (x, 0.34, 1.52), (x, 0.40, 1.52), 0.055, "rubber_matte", segs=8, up=V(0, 0, 1))
    p.box((0, 0.0, 1.52), 0.12, 0.30, 0.08, "brass_dk_metal")
    tilt(p, s0, -9.0, (0, 0.02, 1.52), axis="X")
    return done(p, mats, col, "gate_binoculars", 916, tmp_dir, ortho=2.4)


# --------------------------------------------------------------------------------------
# 17. link_machine
# --------------------------------------------------------------------------------------
def build_link_machine(tmp_dir):
    pal = {
        "red_gloss": "#c0392b",
        "red_dk_gloss": "#8f2a22",
        "blue_gloss": "#2f5fc4",
        "blue_dk_gloss": "#223f86",
        "cream_gloss": "#eee6d0",
        "base_dark": "#2b2f3a",
        "bezel_dark": "#1f2530",
        "screen_crystal": "#6f9cb8",
        "cable_gray": "#9aa3b2",
        "plug_metal": "#d5dbe3",
        "port_dark": "#111827",
        "pip_green": "#6b9f78",
    }
    p, mats, col = begin(pal, "Mat_LinkMachine", "LinkMachine")
    p.box((0, 0, 0.05), 1.96, 0.96, 0.10, "base_dark")
    for s, bp, dp in ((-1, "red_gloss", "red_dk_gloss"), (1, "blue_gloss", "blue_dk_gloss")):
        x = s * 0.48
        p.box((x, 0.14, 0.75), 0.90, 0.54, 1.30, bp)
        p.box((x, -0.50, 0.36), 0.94, 0.30, 0.52, dp)
        p.box((x, -0.185, 1.06), 0.70, 0.07, 0.54, "bezel_dark", rot_euler=(-0.3, 0, 0))
        p.box((x, -0.22, 1.07), 0.58, 0.02, 0.42, "screen_crystal", rot_euler=(-0.3, 0, 0))
        p.box((x + s * 0.20, -0.66, 0.50), 0.10, 0.02, 0.10, "port_dark")
        p.box((x - s * 0.28, -0.66, 0.40), 0.06, 0.02, 0.06, "pip_green")
    p.box((0, 0.14, 0.75), 0.07, 0.56, 1.30, "cream_gloss")
    p.box((0, -0.50, 0.64), 1.98, 0.34, 0.04, "cream_gloss")
    p.box((0, 0.14, 1.55), 1.96, 0.58, 0.22, "cream_gloss")
    for s, bp in ((-1, "red_dk_gloss"), (1, "blue_dk_gloss")):
        tube(p, (s * 0.48, -0.16, 1.55), (s * 0.48, -0.18, 1.55), 0.075, bp, segs=8, up=V(0, 0, 1))
    # coiled link cable between the two ports
    zc, yc = 0.70, -0.55
    n = 11
    for i in range(n):
        x = -0.34 + i * 0.068
        ring(p, (x, yc, zc), 0.05, 0.016, "cable_gray", axis="X", ms=8, ns=4)
    for s in (-1, 1):
        p.box((s * 0.40, yc, zc), 0.08, 0.08, 0.08, "plug_metal")
        path(p, [(s * 0.44, yc, zc), (s * 0.58, yc + 0.04, 0.60), (s * 0.60, yc + 0.04, 0.45)], [0.02] * 3, "cable_gray", segs=4)
    return done(p, mats, col, "link_machine", 917, tmp_dir, ortho=3.0)


# --------------------------------------------------------------------------------------
# 18. vermilion_truck
# --------------------------------------------------------------------------------------
def build_vermilion_truck(tmp_dir):
    pal = {
        "red_gloss": "#c0392b",
        "red_dk_gloss": "#8f2a22",
        "cream_gloss": "#f1e7cf",
        "chassis_dark": "#2b2f3a",
        "tire_rubber": "#1f2937",
        "hub_metal": "#cbd5e1",
        "bumper_chrome_metal": "#d5dbe3",
        "window_crystal": "#33475f",
        "headlight_cream": "#f6edc4",
        "grille_dark": "#161a22",
    }
    p, mats, col = begin(pal, "Mat_VermilionTruck", "VermilionTruck")
    p.box((0, 0.0, 0.36), 0.90, 2.90, 0.14, "chassis_dark")
    for s in (-1, 1):
        for y in (-0.95, 0.90):
            tube(p, (s * 0.40, y, 0.31), (s * 0.60, y, 0.31), 0.31, "tire_rubber", segs=8)
            tube(p, (s * 0.60, y, 0.31), (s * 0.63, y, 0.31), 0.16, "hub_metal", segs=8)
            p.box((s * 0.52, y, 0.64), 0.16, 0.74, 0.06, "red_dk_gloss")
    # hood, cab, roof
    p.box((0, -1.05, 0.68), 0.98, 0.82, 0.40, "red_gloss")
    p.box((0, -0.30, 0.88), 0.98, 0.92, 0.80, "red_gloss")
    p.box((0, -0.30, 1.31), 1.04, 0.98, 0.06, "cream_gloss")
    p.box((0, -0.77, 1.02), 0.84, 0.03, 0.40, "window_crystal")
    p.box((0, 0.17, 1.02), 0.64, 0.03, 0.32, "window_crystal")
    for s in (-1, 1):
        p.box((s * 0.495, -0.28, 1.02), 0.03, 0.62, 0.36, "window_crystal")
        p.box((s * 0.58, -0.72, 1.00), 0.06, 0.08, 0.15, "chassis_dark")
        p.box((s * 0.495, -0.30, 0.55), 0.02, 0.92, 0.09, "cream_gloss")
    # bed
    p.box((0, 0.95, 0.55), 0.96, 1.40, 0.07, "red_dk_gloss")
    for s in (-1, 1):
        p.box((s * 0.47, 0.95, 0.74), 0.06, 1.40, 0.32, "red_gloss")
        p.box((s * 0.495, 0.95, 0.60), 0.02, 1.40, 0.08, "cream_gloss")
    p.box((0, 1.64, 0.74), 0.98, 0.06, 0.32, "red_gloss")
    p.box((0, 1.665, 0.60), 0.98, 0.02, 0.08, "cream_gloss")
    # front end
    p.box((0, -1.455, 0.66), 0.62, 0.03, 0.22, "grille_dark")
    p.box((0, -1.44, 0.87), 1.00, 0.06, 0.04, "cream_gloss")
    for s in (-1, 1):
        tube(p, (s * 0.37, -1.44, 0.74), (s * 0.37, -1.48, 0.74), 0.09, "headlight_cream", segs=8, up=V(0, 0, 1))
        p.box((s * 0.42, 1.675, 0.74), 0.12, 0.03, 0.10, "red_dk_gloss")
    p.box((0, -1.53, 0.46), 1.12, 0.10, 0.10, "bumper_chrome_metal")
    p.box((0, 1.70, 0.46), 1.12, 0.10, 0.10, "bumper_chrome_metal")
    p.box((0, 1.70, 0.58), 0.24, 0.03, 0.12, "cream_gloss")
    return done(p, mats, col, "vermilion_truck", 918, tmp_dir, ortho=4.0, azim=38.0, elev=24.0)


BUILDERS = [
    build_tower_gravestone,
    build_power_generator,
    build_silph_server_rack,
    build_office_desk,
    build_ship_bunk,
    build_galley_stove,
    build_cryo_tank,
    build_museum_aerodactyl,
    build_museum_kabutops,
    build_museum_shuttle,
    build_museum_moon_stone,
    build_vending_machine,
    build_display_bicycle,
    build_fossil_reviver,
    build_hof_recorder,
    build_gate_binoculars,
    build_link_machine,
    build_vermilion_truck,
]


def main() -> None:
    tmp_dir = os.path.join(core.PREVIEW_DIR, "_tmp_props_parity")
    os.makedirs(tmp_dir, exist_ok=True)
    panels = [builder(tmp_dir) for builder in BUILDERS]
    sheet_path = os.path.join(core.PREVIEW_DIR, "props_parity.png")
    items_common.save_contact_sheet(panels, sheet_path, cols=6)
    print(f"Finished building {len(panels)} landmark & interior parity props.")


if __name__ == "__main__":
    main()
