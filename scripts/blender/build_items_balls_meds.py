"""Build and export 21 low-poly, high-detail faceted 3D models & studio icons for
Joeballs, Medicines, and Field Consumables in Blender 5.1.

Outputs:
  - public/models/items/<item_id>.glb (all 21) + public/models/joeball.glb
  - models/blend/items/<item_id>.blend (all 21)
  - public/models/items/icons/<item_id>.png (192x192 RGBA studio icons)
  - models/previews/items_balls_meds.png (contact sheet)
"""

from __future__ import annotations

import math
import os
import sys

import bpy
from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, items_common  # noqa: E402


# --------------------------------------------------------------------------------------
# Shared geometry helpers (local to this builder)
# --------------------------------------------------------------------------------------
def _add_oriented_cyl(
    part: core.Part,
    center: tuple[float, float, float] | Vector,
    axis_vec: tuple[float, float, float] | Vector,
    length: float,
    r0: float,
    r1: float,
    pal: str,
    segs: int = 10,
    bevel: float = 0.006,
    pal_bevel: str | None = None,
) -> None:
    """Closed chamfered cylinder centered at `center` oriented along `axis_vec`."""
    c = Vector(center)
    ax = Vector(axis_vec).normalized()
    u, v = core.ortho_frame(ax)
    half = length * 0.5
    b = min(bevel, length * 0.30, r0 * 0.35, r1 * 0.35)
    if b <= 1e-4:
        rings = [
            core.axis_ring(c - ax * half, u, v, r0, r0, segs),
            core.axis_ring(c + ax * half, u, v, r1, r1, segs),
        ]
        part.loft(rings, pal, closed=True, cap_start=pal, cap_end=pal)
        return

    r0_in = max(0.003, r0 - b * 0.85)
    r1_in = max(0.003, r1 - b * 0.85)
    rings = [
        core.axis_ring(c - ax * half, u, v, r0_in, r0_in, segs),
        core.axis_ring(c - ax * (half - b), u, v, r0, r0, segs),
        core.axis_ring(c + ax * (half - b), u, v, r1, r1, segs),
        core.axis_ring(c + ax * half, u, v, r1_in, r1_in, segs),
    ]
    if pal_bevel and pal_bevel != pal:
        def _pal(k, _i):
            return pal if k == 1 else pal_bevel
        part.loft(rings, _pal, closed=True, cap_start=pal, cap_end=pal)
    else:
        part.loft(rings, pal, closed=True, cap_start=pal, cap_end=pal)


def _add_octa_plate(
    part: core.Part,
    center: tuple[float, float, float] | Vector,
    rx: float,
    rz: float,
    depth: float,
    pal_front: str,
    pal_rim: str | None = None,
    bevel: float = 0.24,
    rot_y: float = 0.0,
) -> None:
    """Front-facing (-Y) beveled 8-gon badge/emblem plate extruded toward +Y."""
    c = Vector(center)
    rot = Euler((0.0, rot_y, 0.0), "XYZ").to_matrix()
    pts = []
    for i in range(8):
        ang = math.pi / 8.0 + 2.0 * math.pi * i / 8.0
        local = Vector((rx * math.cos(ang), 0.0, rz * math.sin(ang)))
        pts.append(c + rot @ local)
    part.bevel_plate(pts, Vector((0.0, depth, 0.0)), pal_front, pal_back=pal_rim or pal_front, pal_rim=pal_rim or pal_front, bevel=bevel)


def _add_diamond_plate(
    part: core.Part,
    center: tuple[float, float, float] | Vector,
    rx: float,
    rz: float,
    depth: float,
    pal_front: str,
    pal_rim: str | None = None,
    bevel: float = 0.25,
    normal_dir: tuple[float, float, float] = (0.0, -1.0, 0.0),
) -> None:
    """Beveled 4-point diamond crest oriented facing `normal_dir`."""
    c = Vector(center)
    nrm = Vector(normal_dir).normalized()
    u, v = core.ortho_frame(nrm, Vector((0.0, 0.0, 1.0)))
    # Ensure v points mostly +Z when normal is mostly horizontal
    if v.z < 0:
        v = -v
        u = -u
    pts = [
        c + v * rz,
        c + u * rx,
        c - v * rz,
        c - u * rx,
    ]
    part.bevel_plate(pts, -nrm * depth, pal_front, pal_back=pal_rim or pal_front, pal_rim=pal_rim or pal_front, bevel=bevel)


def _add_cross_emblem(
    part: core.Part,
    center: tuple[float, float, float] | Vector,
    arm: float,
    thick: float,
    depth: float,
    pal: str,
    pal_rim: str | None = None,
) -> None:
    """Front-facing (-Y) crisp 3D faceted plus/cross emblem."""
    c = Vector(center)
    part.box((c.x, c.y + depth * 0.5, c.z), arm * 2.0, depth, thick, pal)
    part.box((c.x, c.y + depth * 0.5, c.z), thick, depth, arm * 2.0, pal)
    if pal_rim:
        part.box((c.x, c.y + depth * 0.15, c.z), thick * 1.15, depth * 0.5, thick * 1.15, pal_rim)


def _add_chevron(
    part: core.Part,
    center: tuple[float, float, float] | Vector,
    width: float,
    height: float,
    thick: float,
    depth: float,
    pal: str,
    point_up: bool = False,
) -> None:
    """Front-facing (-Y) crisp V-chevron emblem."""
    c = Vector(center)
    sgn = 1.0 if point_up else -1.0
    hw = width * 0.5
    p_mid_top = Vector((c.x, c.y, c.z + sgn * height * 0.55))
    p_mid_bot = Vector((c.x, c.y, c.z + sgn * (height * 0.55 - thick)))
    p_l = Vector((c.x - hw, c.y, c.z - sgn * height * 0.45))
    p_r = Vector((c.x + hw, c.y, c.z - sgn * height * 0.45))
    # Build two angled beveled arms meeting cleanly at center
    part.limb([(p_l, thick * 0.55, depth * 0.55), (p_mid_top, thick * 0.55, depth * 0.55)], pal, segs=4, cap_start=pal, cap_end=pal)
    part.limb([(p_r, thick * 0.55, depth * 0.55), (p_mid_top, thick * 0.55, depth * 0.55)], pal, segs=4, cap_start=pal, cap_end=pal)
    part.octa((p_mid_bot.x, p_mid_bot.y - depth * 0.1, p_mid_top.z), thick * 0.55, depth * 0.65, thick * 0.55, pal)


def _add_shield_collar_flask(
    part: core.Part,
    profile_rows: list[tuple[float, float, float, float, float]],
    pal_fn,
    segs: int = 10,
    pf: float = 1.0,
    pb: float = 1.0,
    cap_start: str | None = None,
    cap_end: str | None = None,
) -> None:
    """Loft a Sec profile cleanly with optional per-band palette function."""
    sec = core.Sec(profile_rows, pf=pf, pb=pb)
    rings = [sec.ring(row[0], segs) for row in profile_rows]
    part.loft(rings, pal_fn, closed=True, cap_start=cap_start, cap_end=cap_end)


def _export_and_report(item_id, arm, objects, tmp_dir, also_root_glb=None, auto_ground=True):
    tris = sum(len(ob.data.polygons) for ob in objects if ob.type == "MESH" and ob.data is not None)
    print(f"[{item_id}] meshes={len(objects)} tris={tris}")
    return items_common.export_item_and_render(
        item_id,
        arm,
        objects,
        tmp_dir,
        also_root_glb=also_root_glb,
        auto_ground=auto_ground,
    )


# --------------------------------------------------------------------------------------
# 1-4. Rigged Joeballs (Idle, Wobble, Open NLA clips)
# --------------------------------------------------------------------------------------
def _build_joeball_common(
    item_id: str,
    pal: dict[str, str],
    seed: int,
    tmp_dir: str,
    rim_pal: str = "gunmetal",
    groove_pal: str = "band_metal",
    btn_outer_pal: str = "gunmetal",
    btn_bezel_pal: str = "silver_metal",
    btn_center_pal: str = "btn_ice",
    extra_fn=None,
    also_root_glb: str | None = None,
):
    col = core.reset_scene_state(pal, ["root", "top", "bot"])
    mats = core.make_pbr_materials(f"Mat_{item_id}")

    p = core.Part(item_id.title())
    r = 0.18
    cz = 0.18
    segs = 14

    # --- Lower Hemisphere ("bot") ---
    # Pearl lower dome up to cz - 0.015, closed into an inner recessed metallic deck
    p.tag = "bot"
    lo_rings = []
    for k in range(5):
        ang = -math.pi / 2 + (math.pi / 2 - 0.09) * (k / 4)
        rad = max(0.018, r * math.cos(ang))
        z = cz + r * math.sin(ang)
        lo_rings.append(core.ellipse_ring(0.0, 0.0, z, rad, rad, segs))
    # Stepped metallic lower rim lip
    lo_rings.append(core.ellipse_ring(0.0, 0.0, cz - 0.012, r * 1.015, r * 1.015, segs))
    lo_rings.append(core.ellipse_ring(0.0, 0.0, cz - 0.008, r * 0.92, r * 0.92, segs))

    def _lo_pal(k, _i):
        if k >= 4:
            return rim_pal
        return "lower_pearl"

    p.loft(lo_rings, _lo_pal, closed=True, cap_start="lower_pearl", cap_end=groove_pal)

    # Recessed dark metal equator core (sits inside groove between bot and top)
    items_common.add_bevel_cylinder(
        p, cz - 0.012, cz + 0.012, r * 0.915, groove_pal, segs=segs, bevel=0.003
    )

    # Multi-ring beveled front lock button (on "bot")
    by = -r * 0.955
    _add_oriented_cyl(p, (0.0, by, cz), (0.0, -1.0, 0.0), 0.032, 0.056, 0.048, btn_outer_pal, segs=10, bevel=0.005)
    _add_oriented_cyl(p, (0.0, by - 0.013, cz), (0.0, -1.0, 0.0), 0.018, 0.042, 0.038, btn_bezel_pal, segs=10, bevel=0.004)
    _add_oriented_cyl(p, (0.0, by - 0.022, cz), (0.0, -1.0, 0.0), 0.014, 0.027, 0.024, btn_center_pal, segs=8, bevel=0.003)

    # Rear hinged clasp block (lower housing + hinge pin on "bot")
    p.box((0.0, r * 0.955, cz - 0.004), 0.068, 0.030, 0.034, groove_pal)
    _add_oriented_cyl(p, (0.0, r * 0.985, cz + 0.004), (1.0, 0.0, 0.0), 0.076, 0.012, 0.012, btn_bezel_pal, segs=8, bevel=0.003)

    # --- Upper Hemisphere ("top") ---
    # Closed solid upper shell starting at cz + 0.014 so TopShell hinges cleanly without welding to bot!
    p.tag = "top"
    hi_rings = [
        core.ellipse_ring(0.0, 0.0, cz + 0.014, r * 0.92, r * 0.92, segs),
        core.ellipse_ring(0.0, 0.0, cz + 0.018, r * 1.016, r * 1.016, segs),
    ]
    for k in range(5):
        ang = 0.095 + (math.pi / 2 - 0.095) * (k / 4)
        rad = max(0.018, r * math.cos(ang))
        z = cz + r * math.sin(ang)
        hi_rings.append(core.ellipse_ring(0.0, 0.0, z, rad, rad, segs))

    def _hi_pal(k, _i):
        if k <= 1:
            return rim_pal
        if k >= 5:
            return "upper_hi"
        return "upper"

    p.loft(hi_rings, _hi_pal, closed=True, cap_start=groove_pal, cap_end="upper_hi")

    # Upper hinge clasp lug on "top"
    p.box((0.0, r * 0.945, cz + 0.028), 0.044, 0.028, 0.026, btn_bezel_pal)

    if extra_fn is not None:
        extra_fn(p, r, cz)

    core.finalize(
        p,
        mats,
        col,
        seed=seed,
        faceted=True,
        jitter=0.024,
        shade_min=0.72,
        ao_strength=0.18,
        grad_strength=0.09,
    )

    bones = [
        ("OrbRoot", None, (0.0, 0.0, 0.0), (0.0, 0.0, 0.18)),
        ("TopShell", "OrbRoot", (0.0, 0.08, 0.18), (0.0, 0.08, 0.34)),
    ]
    arm = core.build_armature_from_spec(item_id.title(), bones, col)
    core.skin_by_tags(
        arm,
        {
            "root": lambda _co: {"OrbRoot": 1.0},
            "bot": lambda _co: {"OrbRoot": 1.0},
            "top": lambda _co: {"TopShell": 1.0},
        },
    )

    def idle(t):
        s = math.sin(2.0 * math.pi * t)
        return ({"OrbRoot": [((0, 0, 1), 6.0 * s)]}, (0.0, 0.0, 0.01 * abs(s)))

    def wobble(t):
        s = math.sin(2.0 * math.pi * t) * math.exp(-1.5 * (t - 0.5) ** 2)
        return ({"OrbRoot": [((0, 1, 0), 26.0 * s)]}, (0.04 * s, 0.0, 0.02 * abs(s)))

    def open_clip(t):
        pval = math.sin(math.pi * t)
        return ({"TopShell": [((1, 0, 0), -58.0 * pval)]}, (0.0, 0.0, 0.04 * pval))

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

    return _export_and_report(item_id, arm, core.OBJECTS, tmp_dir, also_root_glb=also_root_glb, auto_ground=False)


def build_joeball(tmp_dir: str):
    pal = {
        "upper": "#dc2626",
        "upper_hi": "#ef4444",
        "lower_pearl": "#f4f6f9",
        "gunmetal": "#242933",
        "band_metal": "#1b1f27",
        "silver_metal": "#cbd5e1",
        "gold_metal": "#f59e0b",
        "btn_ice": "#56d4ff",
    }

    def _extra(p: core.Part, r: float, cz: float):
        # Golden crown J-diamond emblem on upper front brow
        p.tag = "top"
        _add_diamond_plate(
            p, (0.0, -0.072, cz + r * 0.90), 0.040, 0.030, 0.016,
            "gold_metal", pal_rim="gunmetal", bevel=0.25, normal_dir=(0.0, -0.45, 0.90)
        )
        p.octa((0.0, -0.078, cz + r * 0.945), 0.016, 0.012, 0.010, "btn_ice")

    return _build_joeball_common(
        "joeball",
        pal,
        seed=101,
        tmp_dir=tmp_dir,
        rim_pal="gunmetal",
        groove_pal="band_metal",
        btn_outer_pal="gunmetal",
        btn_bezel_pal="silver_metal",
        btn_center_pal="btn_ice",
        extra_fn=_extra,
        also_root_glb=os.path.join(core.PUBLIC_MODELS_DIR, "joeball.glb"),
    )


def build_great_joeball(tmp_dir: str):
    pal = {
        "upper": "#2563eb",
        "upper_hi": "#3b82f6",
        "lower_pearl": "#f4f6f9",
        "crimson": "#e11d48",
        "crimson_hi": "#fb7185",
        "gunmetal": "#1e293b",
        "band_metal": "#27303f",
        "silver_metal": "#dbe4ee",
        "btn_ice": "#7dd3fc",
    }

    def _extra(p: core.Part, r: float, cz: float):
        p.tag = "top"
        # Twin flared crimson angled 3D swept wing-fins on left/right upper dome
        for sx in (-1.0, 1.0):
            root_ring = [
                Vector((sx * 0.068, -0.115, cz + 0.072)),
                Vector((sx * 0.095, -0.102, cz + 0.056)),
                Vector((sx * 0.112, -0.020, cz + 0.070)),
                Vector((sx * 0.078, -0.032, cz + 0.135)),
            ]
            mid_ring = [
                Vector((sx * 0.115, -0.118, cz + 0.112)),
                Vector((sx * 0.145, -0.092, cz + 0.092)),
                Vector((sx * 0.165, -0.008, cz + 0.110)),
                Vector((sx * 0.125, -0.022, cz + 0.162)),
            ]
            tip_ring = [
                Vector((sx * 0.158, -0.108, cz + 0.168)),
                Vector((sx * 0.184, -0.078, cz + 0.152)),
                Vector((sx * 0.194, -0.012, cz + 0.166)),
                Vector((sx * 0.162, -0.026, cz + 0.192)),
            ]
            if sx < 0:
                rings = [root_ring[::-1], mid_ring[::-1], tip_ring[::-1]]
            else:
                rings = [root_ring, mid_ring, tip_ring]
            p.loft(rings, lambda k, _i: "crimson_hi" if k == 1 else "crimson", closed=True, cap_start="crimson", cap_end="crimson_hi")
        # Small silver crown chevron
        _add_chevron(p, (0.0, -0.088, cz + r * 0.87), 0.064, 0.032, 0.013, 0.014, "silver_metal", point_up=True)

    return _build_joeball_common(
        "great_joeball",
        pal,
        seed=102,
        tmp_dir=tmp_dir,
        rim_pal="silver_metal",
        groove_pal="gunmetal",
        btn_outer_pal="gunmetal",
        btn_bezel_pal="silver_metal",
        btn_center_pal="btn_ice",
        extra_fn=_extra,
    )


def build_ultra_joeball(tmp_dir: str):
    pal = {
        "upper": "#26282e",
        "upper_hi": "#343741",
        "lower_pearl": "#f1f5f9",
        "gold_metal": "#f59e0b",
        "gold_hi": "#fbbf24",
        "gunmetal": "#1f242c",
        "band_metal": "#171a21",
        "silver_metal": "#94a3b8",
        "btn_ice": "#fde047",
    }

    def _extra(p: core.Part, r: float, cz: float):
        p.tag = "top"
        # Raised golden twin H-band arches wrapping front-to-back over crown
        for sx in (-1.0, 1.0):
            x_off = sx * 0.072
            arch_pts = []
            steps = 9
            for i in range(steps):
                theta = -math.pi * 0.44 + (math.pi * 0.88) * (i / (steps - 1))
                # Arch radius in YZ plane adjusted for x_off on sphere
                rad_yz = math.sqrt(max(0.01, r * r - x_off * x_off)) + 0.010
                y = rad_yz * math.sin(theta)
                z = cz + rad_yz * math.cos(theta)
                arch_pts.append((Vector((x_off, y, z)), 0.018, 0.011))
            p.limb(arch_pts, "gold_metal", segs=6, cap_start="gold_metal", cap_end="gold_metal", up_hint=Vector((1, 0, 0)))

        # Crossbar connecting the twin H-arches across the front brow
        p.box((0.0, -0.105, cz + 0.145), 0.144, 0.026, 0.024, "gold_metal", rot_euler=(0.45, 0.0, 0.0))
        # Crown back crossbar for full H symmetry
        p.box((0.0, 0.095, cz + 0.148), 0.140, 0.024, 0.022, "gold_metal", rot_euler=(-0.42, 0.0, 0.0))

    return _build_joeball_common(
        "ultra_joeball",
        pal,
        seed=103,
        tmp_dir=tmp_dir,
        rim_pal="gunmetal",
        groove_pal="band_metal",
        btn_outer_pal="gold_metal",
        btn_bezel_pal="gunmetal",
        btn_center_pal="btn_ice",
        extra_fn=_extra,
    )


def build_master_joeball(tmp_dir: str):
    pal = {
        "upper": "#6d28d9",
        "upper_hi": "#7c3aed",
        "lower_pearl": "#f8fafc",
        "magenta": "#ec4899",
        "magenta_hi": "#f472b6",
        "gold_metal": "#f59e0b",
        "silver_metal": "#e2e8f0",
        "gunmetal": "#1e1b2e",
        "band_metal": "#2b2340",
        "btn_ice": "#e879f9",
    }

    def _extra(p: core.Part, r: float, cz: float):
        # Double-beveled gold-trimmed equator accent ring on bot & top
        p.tag = "bot"
        items_common.add_torus_ring(p, (0.0, 0.0, cz - 0.014), r * 0.99, 0.010, "gold_metal", major_segs=14, minor_segs=5)
        p.tag = "top"
        items_common.add_torus_ring(p, (0.0, 0.0, cz + 0.018), r * 0.99, 0.010, "gold_metal", major_segs=14, minor_segs=5)

        # Twin raised magenta shoulder pods
        for sx in (-1.0, 1.0):
            pod_c = Vector((sx * 0.118, -0.042, cz + 0.122))
            p.sphere(pod_c, 0.056, 0.048, 0.036, "magenta", segs=10, rings=5)
            p.sphere(pod_c + Vector((sx * 0.012, -0.012, 0.012)), 0.034, 0.030, 0.022, "magenta_hi", segs=8, rings=4)

        # Sculpted raised white/gold M/J brow crest on front upper dome
        m_pts = [
            (Vector((-0.068, -0.132, cz + 0.088)), 0.012, 0.010),
            (Vector((-0.046, -0.105, cz + 0.148)), 0.013, 0.011),
            (Vector((0.0, -0.128, cz + 0.112)), 0.013, 0.011),
            (Vector((0.046, -0.105, cz + 0.148)), 0.013, 0.011),
            (Vector((0.068, -0.132, cz + 0.088)), 0.012, 0.010),
        ]
        p.limb(m_pts, "lower_pearl", segs=5, cap_start="lower_pearl", cap_end="lower_pearl", up_hint=Vector((0, -1, 0)))
        _add_diamond_plate(
            p, (0.0, -0.138, cz + 0.116), 0.022, 0.022, 0.014,
            "gold_metal", pal_rim="magenta", bevel=0.24, normal_dir=(0.0, -0.82, 0.57)
        )

    return _build_joeball_common(
        "master_joeball",
        pal,
        seed=104,
        tmp_dir=tmp_dir,
        rim_pal="gold_metal",
        groove_pal="band_metal",
        btn_outer_pal="gold_metal",
        btn_bezel_pal="silver_metal",
        btn_center_pal="btn_ice",
        extra_fn=_extra,
    )


# --------------------------------------------------------------------------------------
# 5-9. Potions (distinct progressive spray-bottle / elixir atomizer shapes)
# --------------------------------------------------------------------------------------
def build_potion(tmp_dir: str):
    pal = {
        "violet": "#7c3aed",
        "violet_hi": "#a78bfa",
        "violet_dk": "#5b21b6",
        "cyan_ice": "#38bdf8",
        "slate_metal": "#334155",
        "silver_metal": "#cbd5e1",
        "ivory": "#f8fafc",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_potion")
    p = core.Part("Potion")

    # Stepped base + compact faceted bottle with tapered waist
    items_common.add_bevel_cylinder(p, 0.0, 0.032, 0.098, "slate_metal", segs=8, bevel=0.008)
    profile = [
        (0.028, 0.0, 0.096, 0.088, 0.088),
        (0.060, 0.0, 0.118, 0.106, 0.106),
        (0.165, 0.0, 0.116, 0.104, 0.104),
        (0.220, 0.0, 0.072, 0.068, 0.068),
        (0.268, 0.0, 0.088, 0.080, 0.080),
        (0.300, 0.0, 0.056, 0.056, 0.056),
    ]
    def _body_pal(k, _i):
        if k == 1:
            return "cyan_ice"
        if k >= 4:
            return "violet_hi"
        return "violet"
    _add_shield_collar_flask(p, profile, _body_pal, segs=8, cap_start="violet_dk", cap_end="violet_hi")

    # Front bezel frame around cyan fluid window
    _add_octa_plate(p, (0.0, -0.114, 0.115), 0.056, 0.044, 0.018, "cyan_ice", pal_rim="ivory", bevel=0.25)

    # Ribbed trigger collar
    items_common.add_gear_or_knurl(p, (0.0, 0.0, 0.312), 0.054, 0.066, 0.034, 10, "slate_metal")
    items_common.add_bevel_cylinder(p, 0.328, 0.352, 0.052, "silver_metal", segs=8, bevel=0.005)

    # Angled mist spray head + nozzle + trigger lever
    p.box((0.0, -0.018, 0.384), 0.072, 0.112, 0.058, "violet_hi")
    p.box((0.0, 0.025, 0.384), 0.064, 0.045, 0.048, "violet_dk")
    _add_oriented_cyl(p, (0.0, -0.095, 0.392), (0.0, -1.0, 0.18), 0.054, 0.024, 0.016, "silver_metal", segs=8, bevel=0.004)
    p.cone((0.0, -0.120, 0.396), (0.0, -0.145, 0.402), 0.014, "cyan_ice", segs=8, r_tip=0.008)

    # Trigger lever curving down in front
    trig = [
        (Vector((0.0, -0.058, 0.358)), 0.014, 0.010),
        (Vector((0.0, -0.092, 0.330)), 0.013, 0.009),
        (Vector((0.0, -0.086, 0.292)), 0.011, 0.008),
    ]
    p.limb(trig, "ivory", segs=4, cap_start="ivory", cap_end="ivory", up_hint=Vector((1, 0, 0)))

    core.finalize(p, mats, col, seed=201, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report("potion", None, core.OBJECTS, tmp_dir)


def build_super_potion(tmp_dir: str):
    pal = {
        "coral": "#e11d48",
        "coral_hi": "#fb7185",
        "coral_dk": "#9f1239",
        "brass_metal": "#d97706",
        "gold_metal": "#fbbf24",
        "ivory": "#fef2f2",
        "slate_metal": "#334155",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_super_potion")
    p = core.Part("SuperPotion")

    items_common.add_bevel_cylinder(p, 0.0, 0.036, 0.108, "slate_metal", segs=8, bevel=0.009)
    profile = [
        (0.032, 0.0, 0.104, 0.094, 0.094),
        (0.090, 0.0, 0.128, 0.110, 0.110),
        (0.195, 0.0, 0.092, 0.084, 0.084),
        (0.275, 0.0, 0.112, 0.098, 0.098),
        (0.320, 0.0, 0.064, 0.062, 0.062),
    ]
    def _body_pal(k, _i):
        return "coral_hi" if k >= 3 else "coral"
    _add_shield_collar_flask(p, profile, _body_pal, segs=8, cap_start="coral_dk", cap_end="coral_hi")

    # Dual side grip fins (left/right)
    for sx in (-1.0, 1.0):
        pts = [
            Vector((sx * 0.098, -0.020, 0.070)),
            Vector((sx * 0.155, -0.015, 0.125)),
            Vector((sx * 0.140, -0.012, 0.255)),
            Vector((sx * 0.096, -0.018, 0.285)),
        ]
        p.bevel_plate(pts, Vector((0.0, 0.038, 0.0)), "slate_metal", pal_back="slate_metal", pal_rim="brass_metal", bevel=0.22)

    # Ivory front label crest + coral gem center
    _add_octa_plate(p, (0.0, -0.115, 0.162), 0.054, 0.056, 0.024, "ivory", pal_rim="brass_metal", bevel=0.24)
    _add_diamond_plate(p, (0.0, -0.128, 0.162), 0.026, 0.034, 0.014, "coral", pal_rim="gold_metal", bevel=0.22)

    # Brass collar + ribbed neck
    items_common.add_bevel_cylinder(p, 0.315, 0.348, 0.072, "brass_metal", segs=10, bevel=0.008)
    items_common.add_torus_ring(p, (0.0, 0.0, 0.354), 0.064, 0.011, "gold_metal", major_segs=10, minor_segs=5)
    items_common.add_gear_or_knurl(p, (0.0, 0.0, 0.372), 0.052, 0.064, 0.026, 10, "slate_metal")

    # Spray head + brass nozzle + wide trigger lever
    p.box((0.0, -0.022, 0.418), 0.078, 0.128, 0.066, "coral_hi")
    _add_oriented_cyl(p, (0.0, -0.105, 0.422), (0.0, -1.0, 0.10), 0.062, 0.026, 0.018, "brass_metal", segs=8, bevel=0.005)
    p.cone((0.0, -0.132, 0.425), (0.0, -0.160, 0.429), 0.016, "gold_metal", segs=8, r_tip=0.008)

    # Wide pistol-style spray trigger lever
    pts_tr = [
        Vector((-0.022, -0.062, 0.392)),
        Vector((0.022, -0.062, 0.392)),
        Vector((0.020, -0.118, 0.338)),
        Vector((-0.020, -0.118, 0.338)),
    ]
    p.bevel_plate(pts_tr, Vector((0.0, 0.024, 0.0)), "ivory", pal_back="slate_metal", pal_rim="brass_metal", bevel=0.22)

    core.finalize(p, mats, col, seed=202, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report("super_potion", None, core.OBJECTS, tmp_dir)


def build_hyper_potion(tmp_dir: str):
    pal = {
        "rose": "#db2777",
        "rose_hi": "#f472b6",
        "rose_dk": "#9d174d",
        "gold_metal": "#f59e0b",
        "brass_metal": "#b45309",
        "cyan_ice": "#67e8f9",
        "gunmetal": "#1e293b",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_hyper_potion")
    p = core.Part("HyperPotion")

    # Heavy armored stepped base
    items_common.add_bevel_cylinder(p, 0.0, 0.030, 0.122, "gunmetal", segs=10, bevel=0.009)
    items_common.add_bevel_cylinder(p, 0.028, 0.052, 0.114, "gold_metal", segs=10, bevel=0.006)

    # Ergonomic central tank
    profile = [
        (0.048, 0.0, 0.108, 0.096, 0.096),
        (0.140, 0.0, 0.126, 0.108, 0.108),
        (0.240, 0.0, 0.102, 0.092, 0.092),
        (0.320, 0.0, 0.118, 0.100, 0.100),
        (0.365, 0.0, 0.068, 0.064, 0.064),
    ]
    def _body_pal(k, _i):
        return "rose_hi" if k >= 3 else "rose"
    _add_shield_collar_flask(p, profile, _body_pal, segs=10, cap_start="rose_dk", cap_end="rose_hi")

    # Twin side flasks mounted on ±X with gold mounting straps
    for sx in (-1.0, 1.0):
        fx = sx * 0.138
        items_common.add_bevel_cylinder(p, 0.075, 0.255, 0.034, "cyan_ice", segs=8, bevel=0.007, cx=fx, cy=0.0)
        items_common.add_bevel_cylinder(p, 0.068, 0.088, 0.039, "gold_metal", segs=8, bevel=0.004, cx=fx, cy=0.0)
        items_common.add_bevel_cylinder(p, 0.245, 0.268, 0.039, "gold_metal", segs=8, bevel=0.004, cx=fx, cy=0.0)
        # Bracket bars into main tank
        p.box((sx * 0.105, 0.0, 0.115), 0.055, 0.034, 0.020, "gunmetal")
        p.box((sx * 0.105, 0.0, 0.225), 0.055, 0.034, 0.020, "gunmetal")

    # Stepped shoulder armor pauldrons
    for sx in (-1.0, 1.0):
        pts = [
            Vector((sx * 0.060, -0.042, 0.290)),
            Vector((sx * 0.145, -0.025, 0.285)),
            Vector((sx * 0.132, -0.015, 0.345)),
            Vector((sx * 0.062, -0.035, 0.352)),
        ]
        p.bevel_plate(pts, Vector((0.0, 0.072, 0.0)), "rose_dk", pal_back="rose_dk", pal_rim="gold_metal", bevel=0.22)

    # Front crystal gauge + gold diamond badge
    _add_octa_plate(p, (0.0, -0.108, 0.180), 0.048, 0.072, 0.022, "cyan_ice", pal_rim="gold_metal", bevel=0.25)
    _add_diamond_plate(p, (0.0, -0.120, 0.180), 0.026, 0.038, 0.012, "gold_metal", pal_rim="rose_dk", bevel=0.24)

    # Brass mist head + gold collar + trigger
    items_common.add_gear_or_knurl(p, (0.0, 0.0, 0.378), 0.058, 0.072, 0.032, 12, "gold_metal")
    p.box((0.0, -0.018, 0.434), 0.088, 0.136, 0.076, "brass_metal")
    p.box((0.0, 0.0, 0.478), 0.068, 0.084, 0.022, "gold_metal")
    _add_oriented_cyl(p, (0.0, -0.115, 0.438), (0.0, -1.0, 0.08), 0.068, 0.028, 0.018, "gold_metal", segs=8, bevel=0.005)
    p.cone((0.0, -0.145, 0.442), (0.0, -0.175, 0.446), 0.015, "cyan_ice", segs=8, r_tip=0.007)

    trig = [
        (Vector((0.0, -0.065, 0.405)), 0.018, 0.011),
        (Vector((0.0, -0.115, 0.365)), 0.016, 0.010),
        (Vector((0.0, -0.098, 0.322)), 0.013, 0.009),
    ]
    p.limb(trig, "gold_metal", segs=4, cap_start="gold_metal", cap_end="gold_metal", up_hint=Vector((1, 0, 0)))

    core.finalize(p, mats, col, seed=203, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report("hyper_potion", None, core.OBJECTS, tmp_dir)


def build_max_potion(tmp_dir: str):
    pal = {
        "emerald": "#059669",
        "emerald_hi": "#34d399",
        "teal_dk": "#065f46",
        "crystal_aqua": "#2dd4bf",
        "silver_metal": "#e2e8f0",
        "gold_metal": "#f59e0b",
        "gunmetal": "#1e293b",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_max_potion")
    p = core.Part("MaxPotion")

    # Stepped octagonal dark + silver pedestal
    items_common.add_bevel_cylinder(p, 0.0, 0.032, 0.126, "gunmetal", segs=8, bevel=0.008)
    items_common.add_bevel_cylinder(p, 0.030, 0.056, 0.116, "silver_metal", segs=8, bevel=0.006)

    # Crystal-faceted octagonal emerald bottle
    profile = [
        (0.052, 0.0, 0.110, 0.098, 0.098),
        (0.145, 0.0, 0.132, 0.115, 0.115),
        (0.255, 0.0, 0.118, 0.104, 0.104),
        (0.340, 0.0, 0.088, 0.082, 0.082),
        (0.382, 0.0, 0.064, 0.064, 0.064),
    ]
    def _body_pal(k, i):
        if k == 1 and i % 2 == 0:
            return "crystal_aqua"
        return "emerald_hi" if k >= 2 else "emerald"
    _add_shield_collar_flask(p, profile, _body_pal, segs=8, cap_start="teal_dk", cap_end="emerald_hi")

    # Twin silver side guard rails
    for sx in (-1.0, 1.0):
        rail = [
            (Vector((sx * 0.128, 0.0, 0.048)), 0.014, 0.016),
            (Vector((sx * 0.152, 0.0, 0.155)), 0.015, 0.018),
            (Vector((sx * 0.142, 0.0, 0.275)), 0.015, 0.018),
            (Vector((sx * 0.095, 0.0, 0.360)), 0.013, 0.015),
        ]
        p.limb(rail, "silver_metal", segs=6, cap_start="silver_metal", cap_end="silver_metal", up_hint=Vector((0, -1, 0)))

    # Gold cross emblem on front
    _add_octa_plate(p, (0.0, -0.114, 0.185), 0.056, 0.062, 0.018, "teal_dk", pal_rim="silver_metal", bevel=0.22)
    _add_cross_emblem(p, (0.0, -0.130, 0.185), 0.036, 0.018, 0.018, "gold_metal", pal_rim="silver_metal")

    # Tall crowned atomizer head
    items_common.add_gear_or_knurl(p, (0.0, 0.0, 0.398), 0.056, 0.072, 0.034, 10, "silver_metal")
    items_common.add_bevel_cylinder(p, 0.415, 0.442, 0.064, "gold_metal", segs=8, bevel=0.006)
    p.box((0.0, -0.016, 0.478), 0.088, 0.132, 0.072, "silver_metal")
    # Crown crest on top of head
    items_common.add_bevel_cylinder(p, 0.512, 0.538, 0.052, "gold_metal", segs=6, bevel=0.008, r_top=0.036)
    # Nozzle + trigger
    _add_oriented_cyl(p, (0.0, -0.110, 0.482), (0.0, -1.0, 0.06), 0.066, 0.028, 0.018, "gold_metal", segs=8, bevel=0.005)
    p.cone((0.0, -0.142, 0.485), (0.0, -0.172, 0.488), 0.016, "crystal_aqua", segs=8, r_tip=0.008)
    pts_tr = [
        Vector((-0.018, -0.062, 0.450)),
        Vector((0.018, -0.062, 0.450)),
        Vector((0.016, -0.116, 0.392)),
        Vector((-0.016, -0.116, 0.392)),
    ]
    p.bevel_plate(pts_tr, Vector((0.0, 0.022, 0.0)), "gold_metal", pal_back="gunmetal", pal_rim="silver_metal", bevel=0.22)

    core.finalize(p, mats, col, seed=204, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report("max_potion", None, core.OBJECTS, tmp_dir)


def build_full_restore(tmp_dir: str):
    pal = {
        "emerald": "#10b981",
        "emerald_hi": "#6ee7b7",
        "emerald_dk": "#047857",
        "crystal_mint": "#a7f3d0",
        "gold_metal": "#f59e0b",
        "gold_hi": "#fde047",
        "gunmetal": "#1e293b",
        "silver_metal": "#e2e8f0",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_full_restore")
    p = core.Part("FullRestore")

    # Stepped octagonal foot
    items_common.add_bevel_cylinder(p, 0.0, 0.028, 0.136, "gunmetal", segs=8, bevel=0.008)
    items_common.add_bevel_cylinder(p, 0.026, 0.056, 0.122, "gold_metal", segs=8, bevel=0.007)

    # Double-chamber faceted crystal tank (lower emerald + gold divider + upper bright mint crystal)
    items_common.add_bevel_cylinder(p, 0.052, 0.195, 0.106, "emerald", segs=8, bevel=0.014, r_top=0.118, pal_bevel="emerald_dk")
    items_common.add_bevel_cylinder(p, 0.188, 0.224, 0.128, "gold_metal", segs=8, bevel=0.007)
    items_common.add_bevel_cylinder(p, 0.220, 0.365, 0.116, "crystal_mint", segs=8, bevel=0.014, r_top=0.088, pal_bevel="emerald_hi")

    # Gold wing guards flanking ±X sides
    for sx in (-1.0, 1.0):
        pts = [
            Vector((sx * 0.115, -0.028, 0.125)),
            Vector((sx * 0.192, -0.020, 0.220)),
            Vector((sx * 0.175, -0.014, 0.365)),
            Vector((sx * 0.095, -0.026, 0.350)),
        ]
        p.bevel_plate(pts, Vector((0.0, 0.054, 0.0)), "gold_metal", pal_back="gold_hi", pal_rim="gunmetal", bevel=0.24)
        # Small crystal side inlay
        p.octa((sx * 0.156, 0.0, 0.255), 0.018, 0.026, 0.042, "emerald_hi")

    # Front royal crest (gold frame + emerald star/cross)
    _add_octa_plate(p, (0.0, -0.114, 0.205), 0.062, 0.068, 0.022, "gunmetal", pal_rim="gold_metal", bevel=0.25)
    _add_cross_emblem(p, (0.0, -0.132, 0.205), 0.038, 0.018, 0.016, "gold_hi", pal_rim="emerald")

    # Deluxe trigger pump
    items_common.add_gear_or_knurl(p, (0.0, 0.0, 0.382), 0.058, 0.078, 0.034, 12, "gold_metal")
    items_common.add_bevel_cylinder(p, 0.400, 0.430, 0.068, "emerald_dk", segs=8, bevel=0.006)
    p.box((0.0, -0.018, 0.472), 0.094, 0.145, 0.082, "gold_metal")
    items_common.add_bevel_cylinder(p, 0.512, 0.556, 0.054, "emerald_hi", segs=8, bevel=0.010, r_top=0.024, pal_bevel="gold_hi")

    # Dual-stage brass/gold mist nozzle + sculpted trigger with guard
    _add_oriented_cyl(p, (0.0, -0.120, 0.476), (0.0, -1.0, 0.05), 0.072, 0.030, 0.020, "silver_metal", segs=8, bevel=0.005)
    p.cone((0.0, -0.155, 0.480), (0.0, -0.188, 0.484), 0.018, "gold_hi", segs=8, r_tip=0.008)

    trig = [
        (Vector((0.0, -0.072, 0.442)), 0.018, 0.012),
        (Vector((0.0, -0.126, 0.398)), 0.016, 0.011),
        (Vector((0.0, -0.102, 0.352)), 0.013, 0.009),
    ]
    p.limb(trig, "silver_metal", segs=4, cap_start="silver_metal", cap_end="silver_metal", up_hint=Vector((1, 0, 0)))

    core.finalize(p, mats, col, seed=205, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report("full_restore", None, core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 10-14. Status Cures (distinct apothecary silhouettes)
# --------------------------------------------------------------------------------------
def build_antidote(tmp_dir: str):
    pal = {
        "amber_crystal": "#f59e0b",
        "violet_crystal": "#7c3aed",
        "violet_dk": "#4c1d95",
        "cork_wood": "#c28e5c",
        "cork_dk": "#96693d",
        "leather_belt": "#5c3a21",
        "brass_metal": "#d97706",
        "leaf_green": "#22c55e",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_antidote")
    p = core.Part("Antidote")

    # Faceted hexagonal vial (amber lower fluid, violet upper glass)
    items_common.add_bevel_cylinder(p, 0.0, 0.024, 0.098, "violet_dk", segs=6, bevel=0.006)
    profile = [
        (0.020, 0.0, 0.098, 0.098, 0.098),
        (0.115, 0.0, 0.128, 0.128, 0.128),
        (0.215, 0.0, 0.118, 0.118, 0.118),
        (0.285, 0.0, 0.068, 0.068, 0.068),
        (0.325, 0.0, 0.056, 0.056, 0.056),
    ]
    def _vial_pal(k, _i):
        if k <= 1:
            return "amber_crystal"
        return "violet_crystal"
    _add_shield_collar_flask(p, profile, _vial_pal, segs=6, cap_start="violet_dk", cap_end="violet_crystal")

    # Flared glass lip ring
    items_common.add_bevel_cylinder(p, 0.322, 0.348, 0.072, "violet_dk", segs=6, bevel=0.006)

    # Tapered cork stopper
    items_common.add_bevel_cylinder(p, 0.346, 0.425, 0.048, "cork_wood", segs=8, bevel=0.006, r_top=0.058, pal_bevel="cork_dk")

    # Leather neck strap + brass buckle + hanging carved cross-leaf medallion
    items_common.add_bevel_cylinder(p, 0.278, 0.314, 0.074, "leather_belt", segs=8, bevel=0.005)
    p.box((0.0, -0.076, 0.296), 0.036, 0.022, 0.034, "brass_metal")
    # Leather cord dropping down to medallion
    cord = [
        (Vector((0.0, -0.076, 0.282)), 0.009, 0.006),
        (Vector((0.0, -0.118, 0.210)), 0.009, 0.006),
        (Vector((0.0, -0.125, 0.165)), 0.009, 0.006),
    ]
    p.limb(cord, "leather_belt", segs=4, cap_start="leather_belt", cap_end="leather_belt", up_hint=Vector((1, 0, 0)))

    # Carved cross-leaf medallion
    _add_octa_plate(p, (0.0, -0.122, 0.145), 0.048, 0.054, 0.018, "brass_metal", pal_rim="leather_belt", bevel=0.22)
    _add_cross_emblem(p, (0.0, -0.136, 0.145), 0.028, 0.014, 0.014, "leaf_green")

    core.finalize(p, mats, col, seed=206, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report("antidote", None, core.OBJECTS, tmp_dir)


def build_paralyze_heal(tmp_dir: str):
    pal = {
        "yellow": "#eab308",
        "yellow_hi": "#fde047",
        "amber_dk": "#ca8a04",
        "slate_metal": "#1e293b",
        "brass_metal": "#d97706",
        "silver_metal": "#cbd5e1",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_paralyze_heal")
    p = core.Part("ParalyzeHeal")

    # Stepped slate base + golden-yellow tapered flask + dark slate waist band
    items_common.add_bevel_cylinder(p, 0.0, 0.032, 0.104, "slate_metal", segs=8, bevel=0.008)
    items_common.add_bevel_cylinder(p, 0.030, 0.145, 0.108, "yellow", segs=8, bevel=0.010, r_top=0.118, pal_bevel="amber_dk")
    items_common.add_bevel_cylinder(p, 0.142, 0.184, 0.124, "slate_metal", segs=8, bevel=0.006)
    items_common.add_bevel_cylinder(p, 0.180, 0.318, 0.116, "yellow_hi", segs=8, bevel=0.012, r_top=0.068, pal_bevel="yellow")

    # Twin jagged lightning-bolt side fins (±X)
    for sx in (-1.0, 1.0):
        bolt = [
            (Vector((sx * 0.098, 0.0, 0.095)), 0.020, 0.017),
            (Vector((sx * 0.172, 0.0, 0.165)), 0.022, 0.018),
            (Vector((sx * 0.126, 0.0, 0.215)), 0.020, 0.017),
            (Vector((sx * 0.198, 0.0, 0.315)), 0.017, 0.015),
            (Vector((sx * 0.152, 0.0, 0.382)), 0.008, 0.008),
        ]
        p.limb(bolt, "yellow_hi", segs=4, cap_start="amber_dk", cap_end="yellow_hi", up_hint=Vector((0, -1, 0)))

    # Front dark slate diamond badge with golden bolt relief
    _add_diamond_plate(p, (0.0, -0.114, 0.163), 0.044, 0.052, 0.016, "slate_metal", pal_rim="silver_metal", bevel=0.22)
    z_pts = [
        (Vector((-0.012, -0.130, 0.190)), 0.008, 0.007),
        (Vector((0.014, -0.130, 0.172)), 0.008, 0.007),
        (Vector((-0.010, -0.130, 0.154)), 0.008, 0.007),
        (Vector((0.012, -0.130, 0.134)), 0.007, 0.006),
    ]
    p.limb(z_pts, "yellow_hi", segs=4, cap_start="yellow_hi", cap_end="yellow_hi", up_hint=Vector((0, -1, 0)))

    # Ribbed brass cap
    items_common.add_gear_or_knurl(p, (0.0, 0.0, 0.342), 0.058, 0.072, 0.044, 12, "brass_metal")
    items_common.add_bevel_cylinder(p, 0.364, 0.425, 0.064, "brass_metal", segs=8, bevel=0.012, r_top=0.044, pal_bevel="yellow_hi")

    core.finalize(p, mats, col, seed=207, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report("paralyze_heal", None, core.OBJECTS, tmp_dir)


def build_burn_heal(tmp_dir: str):
    pal = {
        "ice_mint": "#5eead4",
        "ice_hi": "#99f6e4",
        "teal_dk": "#0f766e",
        "amber_warm": "#f97316",
        "amber_hi": "#fdba74",
        "silver_metal": "#e2e8f0",
        "slate_metal": "#334155",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_burn_heal")
    p = core.Part("BurnHeal")

    # Wide chamfered squircle cooling bottle (ice-mint & warm-amber bands)
    items_common.add_bevel_cylinder(p, 0.0, 0.030, 0.112, "slate_metal", segs=10, bevel=0.008)
    profile = [
        (0.026, 0.0, 0.115, 0.088, 0.088),
        (0.110, 0.0, 0.132, 0.098, 0.098),
        (0.200, 0.0, 0.128, 0.095, 0.095),
        (0.275, 0.0, 0.104, 0.082, 0.082),
        (0.312, 0.0, 0.064, 0.060, 0.060),
    ]
    def _bh_pal(k, _i):
        if k == 1:
            return "amber_warm"
        if k >= 3:
            return "ice_hi"
        return "ice_mint"
    _add_shield_collar_flask(p, profile, _bh_pal, segs=10, pf=0.72, pb=0.72, cap_start="teal_dk", cap_end="ice_hi")

    # Front cooling drop / flame shield emblem
    _add_octa_plate(p, (0.0, -0.098, 0.158), 0.048, 0.056, 0.020, "amber_hi", pal_rim="teal_dk", bevel=0.25)
    p.cone((0.0, -0.112, 0.130), (0.0, -0.112, 0.188), 0.022, "ice_mint", segs=6)

    # Protective shield collar wrapping back & sides around the angled pump
    shield_pts = [
        Vector((-0.072, -0.048, 0.305)),
        Vector((-0.084, 0.032, 0.305)),
        Vector((0.0, 0.084, 0.305)),
        Vector((0.084, 0.032, 0.305)),
        Vector((0.072, -0.048, 0.305)),
        Vector((0.058, -0.042, 0.305)),
        Vector((0.066, 0.024, 0.305)),
        Vector((0.0, 0.064, 0.305)),
        Vector((-0.066, 0.024, 0.305)),
        Vector((-0.058, -0.042, 0.305)),
    ]
    p.bevel_plate(shield_pts, Vector((0.0, 0.0, 0.072)), "silver_metal", pal_back="teal_dk", pal_rim="teal_dk", bevel=0.18)

    # Angled pump mist head & silver nozzle
    items_common.add_bevel_cylinder(p, 0.310, 0.352, 0.052, "slate_metal", segs=8, bevel=0.005)
    p.box((0.0, -0.015, 0.388), 0.066, 0.104, 0.056, "ice_hi", rot_euler=(0.18, 0.0, 0.0))
    _add_oriented_cyl(p, (0.0, -0.085, 0.398), (0.0, -1.0, 0.22), 0.064, 0.022, 0.015, "silver_metal", segs=8, bevel=0.004)
    p.cone((0.0, -0.115, 0.405), (0.0, -0.142, 0.412), 0.014, "amber_warm", segs=8, r_tip=0.007)

    core.finalize(p, mats, col, seed=208, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report("burn_heal", None, core.OBJECTS, tmp_dir)


def build_awakening(tmp_dir: str):
    pal = {
        "sky": "#0284c7",
        "sky_hi": "#38bdf8",
        "sky_lt": "#bae6fd",
        "ivory": "#f8fafc",
        "gold_metal": "#f59e0b",
        "silver_metal": "#cbd5e1",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_awakening")
    p = core.Part("Awakening")

    # Bell-shaped sky-blue aromatic flacon (flared skirt tapering smoothly up to slim neck)
    items_common.add_bevel_cylinder(p, 0.0, 0.024, 0.142, "silver_metal", segs=10, bevel=0.006)
    profile = [
        (0.022, 0.0, 0.138, 0.138, 0.138),
        (0.075, 0.0, 0.128, 0.128, 0.128),
        (0.155, 0.0, 0.098, 0.098, 0.098),
        (0.240, 0.0, 0.072, 0.072, 0.072),
        (0.295, 0.0, 0.048, 0.048, 0.048),
    ]
    def _aw_pal(k, _i):
        return "sky_hi" if k >= 2 else "sky"
    _add_shield_collar_flask(p, profile, _aw_pal, segs=10, cap_start="sky", cap_end="sky_hi")

    # Crisp chevron collar around neck
    items_common.add_bevel_cylinder(p, 0.278, 0.305, 0.064, "ivory", segs=10, bevel=0.005)
    _add_chevron(p, (0.0, -0.070, 0.268), 0.096, 0.056, 0.016, 0.018, "gold_metal", point_up=False)

    # Front bell-crest plate
    _add_octa_plate(p, (0.0, -0.105, 0.135), 0.044, 0.048, 0.018, "sky_lt", pal_rim="gold_metal", bevel=0.24)
    p.octa((0.0, -0.118, 0.135), 0.022, 0.012, 0.022, "ivory")

    # Neck + faceted star-crested stopper
    items_common.add_bevel_cylinder(p, 0.302, 0.345, 0.042, "gold_metal", segs=8, bevel=0.005)
    items_common.add_torus_ring(p, (0.0, 0.0, 0.348), 0.048, 0.009, "ivory", major_segs=10, minor_segs=5)
    items_common.add_star_crystal(
        p, (0.0, 0.0, 0.405), 0.068, 0.032, 0.038, 6, "sky_lt", pal_core="gold_metal", rot_euler=(math.pi * 0.5, 0.0, 0.0)
    )

    core.finalize(p, mats, col, seed=209, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report("awakening", None, core.OBJECTS, tmp_dir)


def build_full_heal(tmp_dir: str):
    pal = {
        "lavender": "#9333ea",
        "lavender_lt": "#c084fc",
        "lavender_dk": "#6b21a8",
        "gold_metal": "#f59e0b",
        "brass_metal": "#d97706",
        "gunmetal": "#1e293b",
        "tri_crimson": "#ef4444",
        "tri_amber": "#facc15",
        "tri_emerald": "#22c55e",
        "tri_sky": "#38bdf8",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_full_heal")
    p = core.Part("FullHeal")

    # Stepped base
    items_common.add_bevel_cylinder(p, 0.0, 0.028, 0.122, "gunmetal", segs=8, bevel=0.007)
    items_common.add_bevel_cylinder(p, 0.026, 0.052, 0.110, "gold_metal", segs=8, bevel=0.006)

    # Lower lavender body
    items_common.add_bevel_cylinder(p, 0.048, 0.145, 0.104, "lavender", segs=8, bevel=0.010, r_top=0.116, pal_bevel="lavender_dk")

    # 4-quadrant tricolor band (8-sided ring: 2 faces per quadrant, rotated to show 3 hues from hero 3/4 view)
    items_common.add_bevel_cylinder(p, 0.140, 0.156, 0.122, "gold_metal", segs=8, bevel=0.004)
    quad_cols = ("tri_crimson", "tri_amber", "tri_emerald", "tri_sky")
    band_rings = [
        core.ellipse_ring(0.0, 0.0, 0.154, 0.120, 0.120, 8, start=-math.pi * 0.75),
        core.ellipse_ring(0.0, 0.0, 0.228, 0.120, 0.120, 8, start=-math.pi * 0.75),
    ]
    def _quad_pal(_k, i):
        return quad_cols[(i // 2) % 4]
    p.loft(band_rings, _quad_pal, closed=True)
    items_common.add_bevel_cylinder(p, 0.226, 0.244, 0.122, "gold_metal", segs=8, bevel=0.004)

    # Upper faceted lavender shoulder
    items_common.add_bevel_cylinder(p, 0.242, 0.342, 0.114, "lavender_lt", segs=8, bevel=0.012, r_top=0.068, pal_bevel="lavender")

    # Front gold medallion
    _add_octa_plate(p, (0.0, -0.118, 0.190), 0.044, 0.044, 0.018, "gold_metal", pal_rim="gunmetal", bevel=0.24)
    p.octa((0.0, -0.132, 0.190), 0.020, 0.012, 0.020, "lavender_lt")

    # Crowned brass spray nozzle
    items_common.add_gear_or_knurl(p, (0.0, 0.0, 0.360), 0.056, 0.072, 0.032, 10, "brass_metal")
    p.box((0.0, -0.016, 0.414), 0.080, 0.120, 0.066, "brass_metal")
    items_common.add_bevel_cylinder(p, 0.448, 0.482, 0.054, "gold_metal", segs=6, bevel=0.008, r_top=0.034)
    _add_oriented_cyl(p, (0.0, -0.100, 0.416), (0.0, -1.0, 0.06), 0.064, 0.024, 0.016, "gold_metal", segs=8, bevel=0.004)
    p.cone((0.0, -0.130, 0.420), (0.0, -0.156, 0.424), 0.015, "lavender_lt", segs=8, r_tip=0.007)

    core.finalize(p, mats, col, seed=210, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report("full_heal", None, core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 15-16. Ether & Revive
# --------------------------------------------------------------------------------------
def build_ether(tmp_dir: str):
    pal = {
        "violet_crystal": "#8b5cf6",
        "violet_hi": "#c4b5fd",
        "violet_dk": "#4c1d95",
        "gold_metal": "#f59e0b",
        "wax_crimson": "#dc2626",
        "cork_wood": "#c28e5c",
        "teal_crystal": "#2dd4bf",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_ether")
    p = core.Part("Ether")

    # Stepped octagonal foot
    items_common.add_bevel_cylinder(p, 0.0, 0.026, 0.120, "gold_metal", segs=8, bevel=0.006)
    items_common.add_bevel_cylinder(p, 0.024, 0.048, 0.108, "violet_dk", segs=8, bevel=0.006)

    # Hourglass faceted violet elixir decanter
    profile = [
        (0.044, 0.0, 0.104, 0.104, 0.104),
        (0.110, 0.0, 0.126, 0.126, 0.126),
        (0.188, 0.0, 0.056, 0.056, 0.056),  # pinched hourglass waist
        (0.275, 0.0, 0.118, 0.118, 0.118),  # plump upper bulb
        (0.345, 0.0, 0.054, 0.054, 0.054),  # neck
    ]
    def _eth_pal(k, _i):
        return "violet_hi" if k >= 2 else "violet_crystal"
    _add_shield_collar_flask(p, profile, _eth_pal, segs=8, cap_start="violet_dk", cap_end="violet_hi")

    # Twin gold shoulder/waist rings
    items_common.add_torus_ring(p, (0.0, 0.0, 0.188), 0.064, 0.014, "gold_metal", major_segs=10, minor_segs=5)
    items_common.add_torus_ring(p, (0.0, 0.0, 0.340), 0.062, 0.013, "gold_metal", major_segs=10, minor_segs=5)

    # Flared decanter lip + wax-sealed cork
    items_common.add_bevel_cylinder(p, 0.344, 0.370, 0.072, "wax_crimson", segs=8, bevel=0.006)
    # Wax drip tabs around rim
    for a_deg in (-65, 20, 130, 225):
        a = math.radians(a_deg)
        p.box((math.cos(a) * 0.068, math.sin(a) * 0.068, 0.335), 0.022, 0.022, 0.036, "wax_crimson")
    items_common.add_bevel_cylinder(p, 0.368, 0.438, 0.044, "cork_wood", segs=8, bevel=0.006, r_top=0.052)

    # Gem crest on upper bulb front
    _add_diamond_plate(p, (0.0, -0.114, 0.275), 0.036, 0.044, 0.018, "gold_metal", pal_rim="violet_dk", bevel=0.25)
    p.octa((0.0, -0.128, 0.275), 0.020, 0.014, 0.026, "teal_crystal")

    core.finalize(p, mats, col, seed=211, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report("ether", None, core.OBJECTS, tmp_dir)


def build_revive(tmp_dir: str):
    pal = {
        "onyx_stone": "#1e293b",
        "slate_stone": "#334155",
        "gold_metal": "#f59e0b",
        "gold_crystal": "#fbbf24",
        "lemon_crystal": "#fef08a",
        "amber_crystal": "#d97706",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_revive")
    p = core.Part("Revive")

    # Small stepped onyx facet pedestal
    items_common.add_bevel_cylinder(p, 0.0, 0.032, 0.128, "onyx_stone", segs=8, bevel=0.008)
    items_common.add_bevel_cylinder(p, 0.030, 0.064, 0.098, "slate_stone", segs=8, bevel=0.007, r_top=0.082)
    items_common.add_bevel_cylinder(p, 0.062, 0.082, 0.072, "gold_metal", segs=8, bevel=0.005)
    items_common.add_torus_ring(p, (0.0, 0.0, 0.066), 0.078, 0.008, "gold_metal", major_segs=8, minor_segs=4)
    _add_diamond_plate(p, (0.0, -0.094, 0.044), 0.022, 0.022, 0.012, "gold_crystal", pal_rim="onyx_stone", bevel=0.22)

    # Iconic 3D intersecting 8-point golden crystal star shard (perched at cz = 0.235)
    cz = 0.235
    # Primary front-facing 8-point star (rotated into XZ plane)
    items_common.add_star_crystal(
        p, (0.0, 0.0, cz), 0.165, 0.068, 0.084, 8, "gold_crystal", pal_core="lemon_crystal", rot_euler=(math.pi * 0.5, 0.0, 0.0)
    )
    # Orthogonal intersecting 8-point star rotated 90° around Z (fills side silhouette & 3D volume)
    items_common.add_star_crystal(
        p, (0.0, 0.0, cz), 0.135, 0.062, 0.080, 8, "amber_crystal", pal_core="gold_crystal", rot_euler=(math.pi * 0.5, 0.0, math.pi * 0.5)
    )
    # Horizontal cross-star ring for rich multi-angle facets
    items_common.add_star_crystal(
        p, (0.0, 0.0, cz), 0.125, 0.058, 0.074, 4, "lemon_crystal", pal_core="gold_crystal", rot_euler=(0.0, 0.0, math.pi * 0.25)
    )
    # Crisp central crystal octahedron core
    p.octa((0.0, 0.0, cz), 0.062, 0.062, 0.062, "lemon_crystal")

    core.finalize(p, mats, col, seed=212, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report("revive", None, core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 17-19. Repels (progressively larger/armored teal pressurized aerosol canisters)
# --------------------------------------------------------------------------------------
def _build_repel_tier(
    item_id: str,
    seed: int,
    tmp_dir: str,
    height_scale: float,
    radius: float,
    pal: dict[str, str],
    accent_pal: str,
    tier: int,
):
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials(f"Mat_{item_id}")
    p = core.Part(item_id.title())

    segs = 10
    z_base = 0.028 * height_scale
    z_grip0 = 0.065 * height_scale
    z_grip1 = 0.145 * height_scale
    z_body_top = 0.265 * height_scale
    z_dome_top = 0.315 * height_scale

    # Base foot & pressure rim
    items_common.add_bevel_cylinder(p, 0.0, z_base, radius * 1.05, "gunmetal", segs=segs, bevel=0.006)
    items_common.add_bevel_cylinder(p, z_base - 0.003, z_base + 0.024, radius * 1.08, accent_pal, segs=segs, bevel=0.005)

    # Lower barrel + ribbed grip collar
    items_common.add_bevel_cylinder(p, z_base + 0.020, z_grip0, radius, "teal_dk", segs=segs, bevel=0.004)
    items_common.add_gear_or_knurl(p, (0.0, 0.0, (z_grip0 + z_grip1) * 0.5), radius * 0.96, radius * 1.06, z_grip1 - z_grip0, 12, "gunmetal")

    # Main upper canister barrel + dome shoulder
    items_common.add_bevel_cylinder(p, z_grip1 - 0.004, z_body_top, radius, "teal", segs=segs, bevel=0.006, pal_bevel="teal_hi")
    items_common.add_bevel_cylinder(p, z_body_top - 0.004, z_dome_top, radius * 0.98, "teal_hi", segs=segs, bevel=0.010, r_top=radius * 0.62)

    # Beveled pressure rings
    items_common.add_torus_ring(p, (0.0, 0.0, z_grip1), radius * 1.03, 0.010, accent_pal, major_segs=segs, minor_segs=5)
    items_common.add_torus_ring(p, (0.0, 0.0, z_body_top), radius * 1.03, 0.010, accent_pal, major_segs=segs, minor_segs=5)
    if tier >= 2:
        items_common.add_torus_ring(p, (0.0, 0.0, (z_grip1 + z_body_top) * 0.5), radius * 1.02, 0.008, "silver_metal", major_segs=segs, minor_segs=5)

    # Tier 3 armor flank bumper rails
    if tier >= 3:
        for sx in (-1.0, 1.0):
            rail = [
                (Vector((sx * (radius + 0.012), 0.0, z_base + 0.02)), 0.012, 0.016),
                (Vector((sx * (radius + 0.014), 0.0, z_body_top)), 0.012, 0.016),
                (Vector((sx * (radius * 0.72), 0.0, z_dome_top + 0.01)), 0.010, 0.014),
            ]
            p.limb(rail, accent_pal, segs=5, cap_start=accent_pal, cap_end=accent_pal, up_hint=Vector((0, -1, 0)))

    # Front chevron emblem(s)
    z_em = (z_grip1 + z_body_top) * 0.52
    _add_chevron(p, (0.0, -(radius + 0.006), z_em), radius * 0.95, 0.045 * height_scale, 0.014, 0.014, accent_pal, point_up=False)
    if tier >= 2:
        _add_chevron(p, (0.0, -(radius + 0.006), z_em + 0.036 * height_scale), radius * 0.75, 0.034 * height_scale, 0.012, 0.012, "silver_metal", point_up=False)

    # Guarded actuator cap + spray nozzle
    items_common.add_bevel_cylinder(p, z_dome_top - 0.004, z_dome_top + 0.024, radius * 0.64, accent_pal, segs=segs, bevel=0.005)
    cap_z0 = z_dome_top + 0.022
    cap_z1 = cap_z0 + 0.056 * height_scale
    items_common.add_bevel_cylinder(p, cap_z0, cap_z1, radius * 0.50, "gunmetal", segs=8, bevel=0.006)
    # Actuator button + front nozzle insert
    items_common.add_bevel_cylinder(p, cap_z1 - 0.004, cap_z1 + 0.014, radius * 0.34, accent_pal, segs=8, bevel=0.004)
    _add_oriented_cyl(p, (0.0, -radius * 0.48, (cap_z0 + cap_z1) * 0.52), (0.0, -1.0, 0.05), 0.038, 0.016, 0.012, "silver_metal", segs=8, bevel=0.003)

    # Shroud ear guards around actuator cap on super/max
    if tier >= 2:
        for sx in (-1.0, 1.0):
            p.box((sx * radius * 0.52, 0.008, (cap_z0 + cap_z1) * 0.54), 0.018, radius * 0.72, (cap_z1 - cap_z0) * 1.15, accent_pal)

    core.finalize(p, mats, col, seed=seed, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report(item_id, None, core.OBJECTS, tmp_dir)


def build_repel(tmp_dir: str):
    pal = {
        "teal": "#0d9488",
        "teal_hi": "#2dd4bf",
        "teal_dk": "#115e59",
        "gunmetal": "#1e293b",
        "silver_metal": "#cbd5e1",
    }
    return _build_repel_tier("repel", 213, tmp_dir, height_scale=0.98, radius=0.088, pal=pal, accent_pal="silver_metal", tier=1)


def build_super_repel(tmp_dir: str):
    pal = {
        "teal": "#0f766e",
        "teal_hi": "#14b8a6",
        "teal_dk": "#134e4a",
        "crimson": "#e11d48",
        "gunmetal": "#1e293b",
        "silver_metal": "#e2e8f0",
    }
    return _build_repel_tier("super_repel", 214, tmp_dir, height_scale=1.14, radius=0.100, pal=pal, accent_pal="crimson", tier=2)


def build_max_repel(tmp_dir: str):
    pal = {
        "teal": "#065f46",
        "teal_hi": "#10b981",
        "teal_dk": "#064e3b",
        "gold_metal": "#f59e0b",
        "gunmetal": "#1e293b",
        "silver_metal": "#e2e8f0",
    }
    return _build_repel_tier("max_repel", 215, tmp_dir, height_scale=1.30, radius=0.112, pal=pal, accent_pal="gold_metal", tier=3)


# --------------------------------------------------------------------------------------
# 20-21. Field Consumables (rare_candy, escape_rope)
# --------------------------------------------------------------------------------------
def build_rare_candy(tmp_dir: str):
    pal = {
        "candy_blue": "#38bdf8",
        "candy_hi": "#7dd3fc",
        "candy_dk": "#0284c7",
        "paper_ice": "#e0f2fe",
        "gold_metal": "#f59e0b",
        "gold_hi": "#fde047",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_rare_candy")
    p = core.Part("RareCandy")

    # Plump sky-blue faceted diamond bonbon body oriented along X (tilted slightly so it sits proudly)
    tilt = Euler((0.0, math.radians(-14.0), math.radians(10.0)), "XYZ").to_matrix()
    ctr = Vector((0.0, 0.0, 0.145))

    def _xform(v: Vector) -> Vector:
        return ctr + tilt @ v

    # Bonbon profile along X from -0.115 to +0.115
    x_prof = [
        (-0.112, 0.032, "candy_dk"),
        (-0.072, 0.095, "candy_blue"),
        (-0.028, 0.122, "candy_hi"),
        (0.028, 0.122, "candy_hi"),
        (0.072, 0.095, "candy_blue"),
        (0.112, 0.032, "candy_dk"),
    ]
    rings = []
    for x, rad, _ in x_prof:
        ring_pts = []
        for i in range(8):
            ang = math.pi / 8.0 + 2.0 * math.pi * i / 8.0
            ring_pts.append(_xform(Vector((x, rad * math.cos(ang), rad * math.sin(ang)))))
        rings.append(ring_pts)

    def _candy_pal(k, i):
        if k in (0, 4):
            return "candy_dk"
        return "candy_hi" if i % 2 == 0 else "candy_blue"

    p.loft(rings, _candy_pal, closed=True, cap_start="candy_dk", cap_end="candy_dk")

    # Gold star band wrapping center
    band_rings = []
    for x, rad in ((-0.026, 0.126), (-0.018, 0.130), (0.018, 0.130), (0.026, 0.126)):
        r_pts = []
        for i in range(8):
            ang = math.pi / 8.0 + 2.0 * math.pi * i / 8.0
            r_pts.append(_xform(Vector((x, rad * math.cos(ang), rad * math.sin(ang)))))
        band_rings.append(r_pts)
    p.loft(band_rings, "gold_metal", closed=True, cap_start="gold_metal", cap_end="gold_metal")

    # 5-point gold star badge on -Y front of center band
    star_c = _xform(Vector((0.0, -0.134, 0.0)))
    items_common.add_star_crystal(
        p, star_c, 0.048, 0.022, 0.020, 5, "gold_hi", pal_core="gold_metal",
        rot_euler=(math.pi * 0.5, math.radians(-14.0), math.radians(10.0))
    )

    # Twisted pinched collar + pleated paper fan-tails flaring at both ±X ends
    for sx in (-1.0, 1.0):
        # Pinched twisted wrapper ring
        knot_r = []
        for x, rad in ((sx * 0.105, 0.042), (sx * 0.122, 0.026), (sx * 0.136, 0.040)):
            r_pts = []
            for i in range(8):
                ang = 2.0 * math.pi * i / 8.0 + (0.35 if abs(x) > 0.115 else 0.0)
                r_pts.append(_xform(Vector((x, rad * math.cos(ang), rad * math.sin(ang)))))
            knot_r.append(r_pts)
        p.loft(knot_r, "gold_metal", closed=True, cap_start="gold_metal", cap_end="gold_metal")

        # 6 radiating pleated paper fan wedges flaring outward
        for f_idx in range(6):
            ang = 2.0 * math.pi * f_idx / 6.0 + (0.25 if sx > 0 else 0.0)
            ca, sa = math.cos(ang), math.sin(ang)
            ang2 = ang + math.pi / 7.5
            ca2, sa2 = math.cos(ang2), math.sin(ang2)
            pts = [
                _xform(Vector((sx * 0.132, 0.028 * ca, 0.028 * sa))),
                _xform(Vector((sx * 0.228, 0.105 * ca, 0.105 * sa))),
                _xform(Vector((sx * 0.222, 0.102 * ca2, 0.102 * sa2))),
                _xform(Vector((sx * 0.132, 0.028 * ca2, 0.028 * sa2))),
            ]
            pal_f = "paper_ice" if f_idx % 2 == 0 else "candy_hi"
            n_w = _xform(Vector((0.0, -0.012 * sa, 0.012 * ca))) - ctr
            p.bevel_plate(pts, n_w.normalized() * 0.014, pal_f, pal_back="candy_blue", pal_rim="paper_ice", bevel=0.16)

    core.finalize(p, mats, col, seed=216, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report("rare_candy", None, core.OBJECTS, tmp_dir)


def build_escape_rope(tmp_dir: str):
    pal = {
        "hemp_cloth": "#c89d66",
        "hemp_lt": "#deb887",
        "hemp_dk": "#9a7240",
        "leather_belt": "#5c3a21",
        "brass_metal": "#d97706",
        "iron_metal": "#475569",
        "steel_metal": "#94a3b8",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_escape_rope")
    p = core.Part("EscapeRope")

    # 3D stacked coiled braided hemp rope loops (4 angled oval rings with alternating hemp facets)
    coil_specs = [
        (0.036, 0.132, 0.028, (0.06, -0.04, 0.0), "hemp_dk"),
        (0.094, 0.138, 0.029, (-0.05, 0.06, 0.2), "hemp_cloth"),
        (0.154, 0.134, 0.029, (0.05, 0.05, -0.2), "hemp_lt"),
        (0.214, 0.126, 0.028, (-0.06, -0.05, 0.15), "hemp_cloth"),
    ]
    for z_c, maj_r, min_r, rot_e, pal_c in coil_specs:
        items_common.add_torus_ring(
            p, (0.0, 0.0, z_c), maj_r, min_r, pal_c, major_segs=12, minor_segs=5, rot_euler=rot_e
        )
        # Braided diagonal rope ridge collars around the coil for crisp braided texture
        rmat = Euler(rot_e, "XYZ").to_matrix()
        for k in range(0, 12, 3):
            phi = 2.0 * math.pi * k / 12.0
            local_pos = Vector((maj_r * math.cos(phi), maj_r * math.sin(phi), 0.0))
            tan = Vector((-math.sin(phi), math.cos(phi), 0.25)).normalized()
            _add_oriented_cyl(
                p,
                Vector((0.0, 0.0, z_c)) + rmat @ local_pos,
                rmat @ tan,
                0.030,
                min_r * 1.14,
                min_r * 1.14,
                "hemp_lt" if k % 6 == 0 else "hemp_dk",
                segs=5,
                bevel=0.0,
            )

    # Leather cinch strap wrapping the front bundle of coils vertically + brass buckle
    strap_pts = [
        (Vector((0.0, -0.158, 0.015)), 0.030, 0.014),
        (Vector((0.0, -0.172, 0.125)), 0.030, 0.014),
        (Vector((0.0, -0.158, 0.242)), 0.030, 0.014),
        (Vector((0.0, -0.095, 0.248)), 0.028, 0.012),
        (Vector((0.0, -0.095, 0.015)), 0.028, 0.012),
    ]
    p.limb(strap_pts, "leather_belt", segs=4, cap_start="leather_belt", cap_end="leather_belt", up_hint=Vector((1, 0, 0)))

    # Brass buckle on front of cinch strap
    p.box((0.0, -0.178, 0.125), 0.056, 0.022, 0.056, "brass_metal")
    p.box((0.0, -0.184, 0.125), 0.034, 0.016, 0.034, "leather_belt")
    p.box((0.0, -0.190, 0.125), 0.010, 0.012, 0.044, "brass_metal")

    # Upper rope sling wrapping cleanly from top coil sides up to carabiner ring
    loop_pts = [
        (Vector((-0.118, 0.0, 0.214)), 0.022, 0.022),
        (Vector((-0.072, 0.0, 0.275)), 0.020, 0.020),
        (Vector((0.0, 0.0, 0.314)), 0.022, 0.022),
        (Vector((0.072, 0.0, 0.275)), 0.020, 0.020),
        (Vector((0.118, 0.0, 0.214)), 0.022, 0.022),
    ]
    p.limb(loop_pts, "hemp_cloth", segs=6, cap_start="hemp_dk", cap_end="hemp_dk", up_hint=Vector((0, -1, 0)))

    # Forged iron grappling carabiner ring (closed seamless torus along Y) + 3-prong grappling hook crown
    items_common.add_torus_ring(p, (0.0, 0.0, 0.372), 0.064, 0.016, "iron_metal", major_segs=10, minor_segs=5, axis="Y")
    # Spring-gate sleeve on right side of carabiner
    _add_oriented_cyl(p, (0.062, 0.0, 0.372), (0.0, 0.0, 1.0), 0.054, 0.022, 0.022, "steel_metal", segs=6, bevel=0.004)
    # Forged iron grappling hook hub + outward-flaring prongs at top
    items_common.add_bevel_cylinder(p, 0.425, 0.456, 0.026, "iron_metal", segs=6, bevel=0.005)
    for ang_deg in (-90, 30, 150):
        a = math.radians(ang_deg)
        dx, dy = math.cos(a), math.sin(a)
        prong = [
            (Vector((dx * 0.016, dy * 0.016, 0.448)), 0.012, 0.012),
            (Vector((dx * 0.072, dy * 0.072, 0.464)), 0.011, 0.011),
            (Vector((dx * 0.096, dy * 0.096, 0.422)), 0.006, 0.006),
        ]
        p.limb(prong, "steel_metal", segs=4, cap_start="iron_metal", cap_end="steel_metal", up_hint=Vector((0, 0, 1)))

    core.finalize(p, mats, col, seed=217, faceted=True, jitter=0.024, shade_min=0.72, ao_strength=0.18, grad_strength=0.09)
    return _export_and_report("escape_rope", None, core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# Driver
# --------------------------------------------------------------------------------------
BUILDERS = [
    build_joeball,
    build_great_joeball,
    build_ultra_joeball,
    build_master_joeball,
    build_potion,
    build_super_potion,
    build_hyper_potion,
    build_max_potion,
    build_full_restore,
    build_antidote,
    build_paralyze_heal,
    build_burn_heal,
    build_awakening,
    build_full_heal,
    build_ether,
    build_revive,
    build_repel,
    build_super_repel,
    build_max_repel,
    build_rare_candy,
    build_escape_rope,
]


def main() -> None:
    tmp_dir = os.path.join(core.PREVIEW_DIR, "_tmp_balls_meds")
    items_common.ensure_item_dirs(tmp_dir)
    # Remove any stale Blender @ temp files from interrupted runs on Windows
    for fname in os.listdir(items_common.ITEMS_BLEND_DIR):
        if fname.endswith(".blend@"):
            try:
                os.remove(os.path.join(items_common.ITEMS_BLEND_DIR, fname))
            except OSError:
                pass
    panels = []
    for builder in BUILDERS:
        panels.append(builder(tmp_dir))

    sheet_path = os.path.join(core.PREVIEW_DIR, "items_balls_meds.png")
    items_common.save_contact_sheet(panels, sheet_path, cols=5)
    print(f"Finished building {len(panels)} items.")


if __name__ == "__main__":
    main()
