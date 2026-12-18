"""Build and export 23 classic Gen-1 extra item 3D models & studio icons in Blender 5.1.

Items (all exported to public/models/items/<id>.glb + public/models/items/icons/<id>.png):
  1.  safari_joeball   (Camo Safari Zone Joeball)
  2.  ice_heal         (Frosted Defrost Spray)
  3.  max_revive       (Multi-Prong Golden Star Crystal)
  4.  max_ether        (Emerald-Teal PP Elixir Vial)
  5.  elixir           (Indigo Alchemical Bottle)
  6.  max_elixir       (Royal Magenta-Gold Winged Decanter)
  7.  soda_pop         (Vending Machine Cyan Soda Bottle)
  8.  lemonade         (Vending Machine Citrus Bottle + Straw)
  9.  x_attack         (Crimson Battle Attack Booster)
  10. x_defend         (Cobalt Battle Defense Booster)
  11. x_speed          (Volt Winged Speed Booster)
  12. x_special        (Magenta Prism Special Booster)
  13. dire_hit         (Orange-Gold Critical Lens Booster)
  14. guard_spec       (Teal-Silver Barrier Booster)
  15. joe_doll         (Plush Copollamon Decoy Substitute Doll)
  16. hp_up            (Crimson Vitality Vitamin Bottle)
  17. protein          (Amber Power Vitamin Bottle)
  18. iron             (Slate Armor Vitamin Bottle)
  19. carbos           (Lime Velocity Vitamin Bottle)
  20. calcium          (Cyan Special Vitamin Bottle)
  21. pp_up            (Gold-Violet Chevron Vial)
  22. exp_all          (Silph EXP.ALL Telemetry Unit)
  23. lift_key         (Ornate Brass Rocket Elevator Key)
"""

from __future__ import annotations

import math
import os
import sys

import bpy
from mathutils import Euler, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, items_common  # noqa: E402


def _build_canister_base(part: core.Part, pal_body: str, pal_dark: str, pal_metal: str, pal_band: str) -> None:
    """Shared sleek faceted battle-booster canister body grounded at Z=0."""
    items_common.add_bevel_cylinder(part, 0.0, 0.036, 0.095, pal_metal, segs=8, bevel=0.008)
    items_common.add_bevel_cylinder(part, 0.034, 0.255, 0.088, pal_body, segs=8, bevel=0.010, pal_bevel=pal_dark)
    # Waist band
    items_common.add_bevel_cylinder(part, 0.115, 0.175, 0.093, pal_band, segs=8, bevel=0.006)
    # Chamfered cap & top collar
    items_common.add_bevel_cylinder(part, 0.252, 0.285, 0.072, pal_metal, segs=8, bevel=0.007)
    items_common.add_bevel_cylinder(part, 0.282, 0.345, 0.062, pal_dark, segs=8, bevel=0.010)
    items_common.add_torus_ring(part, (0.0, 0.0, 0.270), 0.070, 0.010, pal_metal, major_segs=10, minor_segs=5, axis="Z")


def _build_vitamin_bottle(
    item_id: str,
    seed: int,
    main_hex: str,
    hi_hex: str,
    dk_hex: str,
    label_hex: str,
    emblem_kind: str,
    tmp_dir: str,
):
    pal = {
        "body_gloss": main_hex,
        "body_hi_gloss": hi_hex,
        "body_dk": dk_hex,
        "label_matte": label_hex,
        "cap_metal": "#e2e8f0",
        "cap_dk_metal": "#94a3b8",
        "accent_crystal": "#fde047" if emblem_kind in ("pp", "calcium") else "#ffffff",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials(f"Mat_{item_id}")
    p = core.Part(item_id)

    # Rounded octagonal glass/tonic bottle body
    items_common.add_bevel_cylinder(p, 0.0, 0.025, 0.092, "body_dk", segs=10, bevel=0.007)
    items_common.add_bevel_cylinder(p, 0.022, 0.220, 0.098, "body_gloss", segs=10, bevel=0.014, pal_bevel="body_dk")
    items_common.add_bevel_cylinder(p, 0.075, 0.168, 0.102, "label_matte", segs=10, bevel=0.006)
    # Shoulder taper & ribbed screw cap
    items_common.add_bevel_cylinder(p, 0.215, 0.258, 0.094, "body_hi_gloss", r_top=0.056, segs=10, bevel=0.008)
    items_common.add_bevel_cylinder(p, 0.254, 0.278, 0.052, "cap_dk_metal", segs=10, bevel=0.005)
    items_common.add_bevel_cylinder(p, 0.275, 0.342, 0.062, "cap_metal", segs=10, bevel=0.010, pal_bevel="cap_dk_metal")
    items_common.add_gear_or_knurl(p, (0.0, 0.0, 0.308), 0.058, 0.066, 0.036, teeth=10, pal="cap_dk_metal")

    # Distinct front (-Y) emblem relief on label
    if emblem_kind == "plus":
        p.box((0.0, -0.102, 0.122), 0.052, 0.014, 0.016, "body_hi_gloss")
        p.box((0.0, -0.102, 0.122), 0.016, 0.014, 0.052, "body_hi_gloss")
    elif emblem_kind == "barbell":
        p.box((0.0, -0.102, 0.122), 0.064, 0.012, 0.012, "cap_metal")
        for sx in (-0.028, 0.028):
            p.box((sx, -0.103, 0.122), 0.014, 0.016, 0.042, "cap_metal")
    elif emblem_kind == "shield":
        pts = [
            Vector((0.0, -0.106, 0.092)),
            Vector((-0.026, -0.103, 0.115)),
            Vector((-0.026, -0.103, 0.148)),
            Vector((0.026, -0.103, 0.148)),
            Vector((0.026, -0.103, 0.115)),
        ]
        p.bevel_plate(pts, Vector((0.0, 0.012, 0.0)), "cap_metal", "cap_dk_metal", "cap_dk_metal", bevel=0.18)
    elif emblem_kind == "wing":
        for side in (-1.0, 1.0):
            pts = [
                Vector((side * 0.006, -0.104, 0.106)),
                Vector((side * 0.044, -0.098, 0.132)),
                Vector((side * 0.036, -0.098, 0.148)),
                Vector((side * 0.006, -0.104, 0.122)),
            ]
            p.bevel_plate(pts, Vector((0.0, 0.010, 0.0)), "accent_crystal", "cap_metal", "cap_metal", bevel=0.14)
    elif emblem_kind == "calcium":
        items_common.add_star_crystal(p, (0.0, -0.104, 0.122), 0.034, 0.016, 0.014, 6, "accent_crystal", rot_euler=(math.pi * 0.5, 0.0, 0.0))
    else:  # pp chevron
        for dz in (-0.014, 0.014):
            pts = [
                Vector((0.0, -0.106, 0.122 + dz + 0.022)),
                Vector((-0.028, -0.102, 0.122 + dz - 0.004)),
                Vector((-0.016, -0.102, 0.122 + dz - 0.014)),
                Vector((0.0, -0.106, 0.122 + dz + 0.006)),
                Vector((0.016, -0.102, 0.122 + dz - 0.014)),
                Vector((0.028, -0.102, 0.122 + dz - 0.004)),
            ]
            p.bevel_plate(pts, Vector((0.0, 0.012, 0.0)), "accent_crystal", "cap_dk_metal", "cap_metal", bevel=0.14)

    core.finalize(p, mats, col, seed=seed, faceted=True, jitter=0.016, shade_min=0.76)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 1. Safari Joeball
# --------------------------------------------------------------------------------------
def build_safari_joeball(tmp_dir: str):
    item_id = "safari_joeball"
    pal = {
        "camo_green_gloss": "#3f6212",
        "camo_olive_gloss": "#65a30d",
        "camo_tan_gloss": "#a16207",
        "white_gloss": "#f8fafc",
        "band_metal": "#1e293b",
        "btn_metal": "#e2e8f0",
        "btn_glow_crystal": "#a3e635",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_SafariBall")
    p = core.Part("SafariJoeball")

    r = 0.165
    cz = r
    segs, rings_n = 14, 10
    ring_pts = []
    for k in range(rings_n + 1):
        phi = -math.pi * 0.5 + math.pi * (k / rings_n)
        cp, sp = math.cos(phi), math.sin(phi)
        rad = max(0.002, r * cp)
        row = []
        for s in range(segs):
            th = 2.0 * math.pi * s / segs
            row.append(Vector((rad * math.cos(th), rad * math.sin(th), cz + r * sp)))
        ring_pts.append(row)

    def _ball_pal(k, i):
        if k >= rings_n // 2:
            if (k + i) % 3 == 0:
                return "camo_tan_gloss"
            if (k * 2 + i) % 4 == 0:
                return "camo_olive_gloss"
            return "camo_green_gloss"
        return "white_gloss"

    p.loft(ring_pts, _ball_pal, closed=True)
    # Waist band
    items_common.add_torus_ring(p, (0.0, 0.0, cz), r * 0.995, 0.015, "band_metal", major_segs=16, minor_segs=5, axis="Z")
    # Front button collar & center crystal
    items_common.add_bevel_cylinder(p, cz - 0.015, cz + 0.015, 0.044, "band_metal", segs=10, bevel=0.006, cx=0.0, cy=0.0)
    p.sphere((0.0, -r * 0.97, cz), 0.044, 0.022, 0.044, "band_metal", segs=10, rings=5)
    p.sphere((0.0, -r * 1.03, cz), 0.027, 0.016, 0.027, "btn_glow_crystal", segs=8, rings=4)

    core.finalize(p, mats, col, seed=701, faceted=True, jitter=0.014, shade_min=0.78)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 2. Ice Heal
# --------------------------------------------------------------------------------------
def build_ice_heal(tmp_dir: str):
    item_id = "ice_heal"
    pal = {
        "bottle_crystal": "#38bdf8",
        "bottle_hi_crystal": "#bae6fd",
        "bottle_dk": "#0369a1",
        "nozzle_metal": "#e2e8f0",
        "trig_metal": "#0284c7",
        "label_gloss": "#f8fafc",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_IceHeal")
    p = core.Part("IceHeal")

    # Hexagonal frosted spray bottle body
    items_common.add_bevel_cylinder(p, 0.0, 0.215, 0.088, "bottle_crystal", segs=6, bevel=0.014, pal_bevel="bottle_dk")
    items_common.add_bevel_cylinder(p, 0.065, 0.165, 0.092, "label_gloss", segs=6, bevel=0.005)
    # Collar & pump nozzle head
    items_common.add_bevel_cylinder(p, 0.212, 0.258, 0.056, "bottle_hi_crystal", r_top=0.038, segs=8, bevel=0.006)
    items_common.add_bevel_cylinder(p, 0.256, 0.285, 0.044, "nozzle_metal", segs=8, bevel=0.005)
    # Spray spout pointing -Y
    p.box((0.0, -0.025, 0.305), 0.048, 0.115, 0.044, "nozzle_metal")
    p.box((0.0, -0.090, 0.305), 0.026, 0.022, 0.026, "trig_metal")
    # Trigger handle on front-lower nozzle
    p.box((0.0, -0.058, 0.265), 0.018, 0.028, 0.052, "trig_metal", rot_euler=(0.35, 0.0, 0.0))
    # Snowflake gem on label
    items_common.add_star_crystal(p, (0.0, -0.094, 0.115), 0.034, 0.014, 0.014, 6, "bottle_hi_crystal", rot_euler=(math.pi * 0.5, 0.0, 0.0))

    core.finalize(p, mats, col, seed=702, faceted=True, jitter=0.015, shade_min=0.80)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 3. Max Revive
# --------------------------------------------------------------------------------------
def build_max_revive(tmp_dir: str):
    item_id = "max_revive"
    pal = {
        "gold_crystal": "#fde047",
        "amber_crystal": "#f59e0b",
        "gold_metal": "#fbbf24",
        "gold_dk_metal": "#b45309",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_MaxRevive")
    p = core.Part("MaxRevive")

    # 8-point large golden star crystal standing upright + angled crossing spikes
    items_common.add_star_crystal(
        p, (0.0, 0.0, 0.175), 0.175, 0.068, 0.072, 8, "gold_crystal", "amber_crystal", rot_euler=(math.pi * 0.5, 0.0, 0.0)
    )
    items_common.add_star_crystal(
        p, (0.0, 0.0, 0.175), 0.125, 0.052, 0.115, 6, "gold_metal", "gold_dk_metal", rot_euler=(math.pi * 0.5, math.pi / 6.0, 0.0)
    )
    # Central raised diamond facet core
    p.octa((0.0, -0.042, 0.175), 0.042, 0.032, 0.042, "gold_crystal")

    core.finalize(p, mats, col, seed=703, faceted=True, jitter=0.015, shade_min=0.82)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 4. Max Ether / 5. Elixir / 6. Max Elixir
# --------------------------------------------------------------------------------------
def _build_flask(
    item_id: str,
    seed: int,
    liquid_hex: str,
    hi_hex: str,
    dk_hex: str,
    gold_trim: bool,
    winged: bool,
    tmp_dir: str,
):
    pal = {
        "glass_crystal": liquid_hex,
        "glass_hi_crystal": hi_hex,
        "glass_dk": dk_hex,
        "trim_metal": "#fbbf24" if gold_trim else "#cbd5e1",
        "trim_dk_metal": "#b45309" if gold_trim else "#64748b",
        "cork_wood": "#c08457",
        "jewel_crystal": "#fde047" if gold_trim else "#67e8f9",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials(f"Mat_{item_id}")
    p = core.Part(item_id)

    # Flared faceted alchemical flask base -> bulb -> slim neck
    items_common.add_bevel_cylinder(p, 0.0, 0.025, 0.078, "trim_dk_metal", segs=8, bevel=0.006)
    items_common.add_bevel_cylinder(p, 0.022, 0.155, 0.092, "glass_crystal", r_top=0.106, segs=10, bevel=0.012, pal_bevel="glass_dk")
    items_common.add_bevel_cylinder(p, 0.152, 0.210, 0.102, "glass_hi_crystal", r_top=0.042, segs=10, bevel=0.010)
    items_common.add_bevel_cylinder(p, 0.205, 0.285, 0.040, "glass_crystal", segs=8, bevel=0.005)
    items_common.add_torus_ring(p, (0.0, 0.0, 0.232), 0.045, 0.012, "trim_metal", major_segs=10, minor_segs=5, axis="Z")
    items_common.add_bevel_cylinder(p, 0.282, 0.312, 0.052, "trim_metal", segs=8, bevel=0.007)
    # Stopper / faceted crystal cork
    if winged:
        p.octa((0.0, 0.0, 0.352), 0.042, 0.042, 0.048, "jewel_crystal")
        for side in (-1.0, 1.0):
            pts = [
                Vector((side * 0.088, -0.012, 0.115)),
                Vector((side * 0.152, -0.008, 0.205)),
                Vector((side * 0.132, -0.008, 0.252)),
                Vector((side * 0.072, -0.012, 0.175)),
            ]
            p.bevel_plate(pts, Vector((0.0, 0.022, 0.0)), "trim_metal", "trim_dk_metal", "trim_dk_metal", bevel=0.18)
    else:
        items_common.add_bevel_cylinder(p, 0.308, 0.352, 0.032, "cork_wood", r_top=0.038, segs=8, bevel=0.005)

    core.finalize(p, mats, col, seed=seed, faceted=True, jitter=0.015, shade_min=0.78)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 7. Soda Pop / 8. Lemonade
# --------------------------------------------------------------------------------------
def build_soda_pop(tmp_dir: str):
    item_id = "soda_pop"
    pal = {
        "soda_crystal": "#0ea5e9",
        "soda_hi_crystal": "#7dd3fc",
        "soda_dk": "#0369a1",
        "label_gloss": "#f8fafc",
        "stripe_gloss": "#ef4444",
        "cap_metal": "#e2e8f0",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_SodaPop")
    p = core.Part("SodaPop")

    items_common.add_bevel_cylinder(p, 0.0, 0.175, 0.068, "soda_crystal", segs=10, bevel=0.010, pal_bevel="soda_dk")
    items_common.add_bevel_cylinder(p, 0.065, 0.135, 0.072, "label_gloss", segs=10, bevel=0.004)
    items_common.add_bevel_cylinder(p, 0.090, 0.112, 0.075, "stripe_gloss", segs=10, bevel=0.003)
    items_common.add_bevel_cylinder(p, 0.172, 0.255, 0.066, "soda_hi_crystal", r_top=0.028, segs=10, bevel=0.006)
    items_common.add_bevel_cylinder(p, 0.252, 0.312, 0.028, "soda_crystal", segs=10, bevel=0.004)
    # Bottlecap crown
    items_common.add_gear_or_knurl(p, (0.0, 0.0, 0.320), 0.028, 0.036, 0.022, teeth=10, pal="cap_metal")

    core.finalize(p, mats, col, seed=707, faceted=True, jitter=0.012, shade_min=0.80)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


def build_lemonade(tmp_dir: str):
    item_id = "lemonade"
    pal = {
        "lemon_crystal": "#facc15",
        "lemon_hi_crystal": "#fef08a",
        "lemon_dk": "#ca8a04",
        "label_gloss": "#f8fafc",
        "citrus_gloss": "#84cc16",
        "straw_gloss": "#22c55e",
        "cap_metal": "#fbbf24",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_Lemonade")
    p = core.Part("Lemonade")

    items_common.add_bevel_cylinder(p, 0.0, 0.205, 0.072, "lemon_crystal", segs=10, bevel=0.010, pal_bevel="lemon_dk")
    items_common.add_bevel_cylinder(p, 0.068, 0.155, 0.075, "label_gloss", segs=10, bevel=0.004)
    items_common.add_bevel_cylinder(p, 0.202, 0.245, 0.070, "lemon_hi_crystal", r_top=0.044, segs=10, bevel=0.006)
    items_common.add_bevel_cylinder(p, 0.242, 0.285, 0.048, "cap_metal", segs=10, bevel=0.006)
    # Citrus emblem on label
    p.sphere((0.0, -0.075, 0.112), 0.028, 0.012, 0.028, "citrus_gloss", segs=8, rings=4)
    # Bent drinking straw sticking out top-right
    straw = [
        (Vector((0.010, 0.0, 0.275)), 0.010, 0.010),
        (Vector((0.024, -0.010, 0.345)), 0.010, 0.010),
        (Vector((0.068, -0.022, 0.368)), 0.009, 0.009),
    ]
    p.limb(straw, "straw_gloss", segs=6, cap_start="straw_gloss", cap_end="straw_gloss")

    core.finalize(p, mats, col, seed=708, faceted=True, jitter=0.014, shade_min=0.80)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 9-14. Battle Boosters (X Attack, X Defend, X Speed, X Special, Dire Hit, Guard Spec)
# --------------------------------------------------------------------------------------
def build_x_attack(tmp_dir: str):
    item_id = "x_attack"
    pal = {"body_gloss": "#dc2626", "dk": "#7f1d1d", "metal": "#cbd5e1", "band_gloss": "#f97316", "blade_metal": "#f8fafc"}
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_XAttack")
    p = core.Part("XAttack")
    _build_canister_base(p, "body_gloss", "dk", "metal", "band_gloss")
    # Diagonal X cross blades on front
    for ang in (math.pi * 0.25, -math.pi * 0.25):
        p.box((0.0, -0.095, 0.145), 0.022, 0.016, 0.095, "blade_metal", rot_euler=(0.0, ang, 0.0))
    # Twin side attack fins
    for side in (-1.0, 1.0):
        pts = [
            Vector((side * 0.086, -0.010, 0.08)),
            Vector((side * 0.135, -0.006, 0.14)),
            Vector((side * 0.125, -0.006, 0.22)),
            Vector((side * 0.086, -0.010, 0.19)),
        ]
        p.bevel_plate(pts, Vector((0.0, 0.020, 0.0)), "band_gloss", "dk", "metal", bevel=0.18)
    core.finalize(p, mats, col, seed=709, faceted=True, jitter=0.014, shade_min=0.76)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


def build_x_defend(tmp_dir: str):
    item_id = "x_defend"
    pal = {"body_gloss": "#2563eb", "dk": "#1e3a8a", "metal": "#cbd5e1", "band_gloss": "#60a5fa", "gold_metal": "#fbbf24"}
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_XDefend")
    p = core.Part("XDefend")
    _build_canister_base(p, "body_gloss", "dk", "metal", "band_gloss")
    # Armored shield crest on front
    pts = [
        Vector((0.0, -0.104, 0.095)),
        Vector((-0.044, -0.096, 0.132)),
        Vector((-0.044, -0.096, 0.195)),
        Vector((0.044, -0.096, 0.195)),
        Vector((0.044, -0.096, 0.132)),
    ]
    p.bevel_plate(pts, Vector((0.0, 0.018, 0.0)), "gold_metal", "dk", "metal", bevel=0.20)
    core.finalize(p, mats, col, seed=710, faceted=True, jitter=0.014, shade_min=0.76)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


def build_x_speed(tmp_dir: str):
    item_id = "x_speed"
    pal = {"body_gloss": "#eab308", "dk": "#a16207", "metal": "#e2e8f0", "band_gloss": "#fef08a", "trim_metal": "#334155"}
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_XSpeed")
    p = core.Part("XSpeed")
    _build_canister_base(p, "body_gloss", "dk", "trim_metal", "band_gloss")
    # Swept aerodynamic wing blades on left & right + front chevron
    for side in (-1.0, 1.0):
        pts = [
            Vector((side * 0.085, 0.0, 0.12)),
            Vector((side * 0.165, 0.03, 0.24)),
            Vector((side * 0.145, 0.03, 0.27)),
            Vector((side * 0.085, 0.0, 0.19)),
        ]
        p.bevel_plate(pts, Vector((0.0, 0.020, 0.0)), "metal", "dk", "metal", bevel=0.16)
    for ang in (math.pi * 0.25, -math.pi * 0.25):
        p.box((0.0, -0.095, 0.145), 0.018, 0.014, 0.082, "trim_metal", rot_euler=(0.0, ang, 0.0))
    core.finalize(p, mats, col, seed=711, faceted=True, jitter=0.014, shade_min=0.78)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


def build_x_special(tmp_dir: str):
    item_id = "x_special"
    pal = {"body_gloss": "#a855f7", "dk": "#581c87", "metal": "#e2e8f0", "band_gloss": "#ec4899", "prism_crystal": "#f5d0fe"}
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_XSpecial")
    p = core.Part("XSpecial")
    _build_canister_base(p, "body_gloss", "dk", "metal", "band_gloss")
    items_common.add_star_crystal(p, (0.0, -0.096, 0.145), 0.048, 0.022, 0.022, 4, "prism_crystal", rot_euler=(math.pi * 0.5, 0.0, 0.0))
    p.octa((0.0, 0.0, 0.370), 0.032, 0.032, 0.038, "prism_crystal")
    core.finalize(p, mats, col, seed=712, faceted=True, jitter=0.014, shade_min=0.78)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


def build_dire_hit(tmp_dir: str):
    item_id = "dire_hit"
    pal = {"body_gloss": "#f97316", "dk": "#9a3412", "metal": "#334155", "band_gloss": "#fbbf24", "lens_crystal": "#ef4444"}
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_DireHit")
    p = core.Part("DireHit")
    _build_canister_base(p, "body_gloss", "dk", "metal", "band_gloss")
    # Precision targeting lens + crosshair ring on front
    items_common.add_torus_ring(p, (0.0, -0.094, 0.145), 0.046, 0.012, "band_gloss", major_segs=12, minor_segs=5, axis="Y")
    p.sphere((0.0, -0.094, 0.145), 0.026, 0.016, 0.026, "lens_crystal", segs=8, rings=4)
    core.finalize(p, mats, col, seed=713, faceted=True, jitter=0.014, shade_min=0.76)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


def build_guard_spec(tmp_dir: str):
    item_id = "guard_spec"
    pal = {"body_gloss": "#0d9488", "dk": "#134e4a", "metal": "#e2e8f0", "band_gloss": "#5eead4", "prism_crystal": "#99f6e4"}
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_GuardSpec")
    p = core.Part("GuardSpec")
    _build_canister_base(p, "body_gloss", "dk", "metal", "band_gloss")
    # Twin vertical barrier shield bars
    for sx in (-0.026, 0.026):
        p.box((sx, -0.095, 0.145), 0.018, 0.016, 0.088, "prism_crystal")
    core.finalize(p, mats, col, seed=714, faceted=True, jitter=0.014, shade_min=0.78)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 15. Joe Doll (Classic Substitute Plush Decoy with Friendly Grin)
# --------------------------------------------------------------------------------------
def build_joe_doll(tmp_dir: str):
    item_id = "joe_doll"
    pal = {
        "plush_cloth": "#4ade80",
        "plush_hi_cloth": "#86efac",
        "plush_dk_cloth": "#15803d",
        "belly_cloth": "#fef3c7",
        "eye_gloss": "#1e293b",
        "smile_gloss": "#ffffff",
        "stitch_dk": "#92400e",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_JoeDoll")
    p = core.Part("JoeDoll")

    # Plump stitched plush body & belly patch
    p.sphere((0.0, 0.01, 0.125), 0.105, 0.095, 0.105, "plush_cloth", segs=12, rings=6)
    p.sphere((0.0, -0.055, 0.115), 0.068, 0.048, 0.072, "belly_cloth", segs=10, rings=5)
    # Stubby feet & arms
    for side in (-1.0, 1.0):
        p.sphere((side * 0.068, -0.025, 0.036), 0.042, 0.052, 0.036, "plush_dk_cloth", segs=8, rings=4)
        p.sphere((side * 0.115, -0.015, 0.140), 0.036, 0.036, 0.036, "plush_hi_cloth", segs=8, rings=4)
    # Plump head
    p.sphere((0.0, -0.010, 0.255), 0.095, 0.088, 0.084, "plush_cloth", segs=12, rings=6)
    # Pointed twin plush ears + back tail
    for side in (-1.0, 1.0):
        p.cone((side * 0.068, 0.005, 0.305), (side * 0.112, 0.018, 0.388), 0.032, "plush_hi_cloth", segs=6)
    p.cone((0.0, 0.085, 0.085), (0.0, 0.165, 0.135), 0.042, "plush_dk_cloth", segs=6)
    # Cute button eyes & warm stitched grin on front face
    for side in (-1.0, 1.0):
        p.sphere((side * 0.040, -0.092, 0.268), 0.014, 0.009, 0.015, "eye_gloss", segs=6, rings=3)
    p.box((0.0, -0.094, 0.238), 0.058, 0.010, 0.014, "smile_gloss")

    core.finalize(p, mats, col, seed=715, faceted=True, jitter=0.018, shade_min=0.76)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 22. EXP.ALL (Silph Telemetry Link Device)
# --------------------------------------------------------------------------------------
def build_exp_all(tmp_dir: str):
    item_id = "exp_all"
    pal = {
        "chassis_metal": "#334155",
        "chassis_hi_metal": "#64748b",
        "red_gloss": "#dc2626",
        "gold_metal": "#fbbf24",
        "screen_crystal": "#38bdf8",
        "btn_gloss": "#f8fafc",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_ExpAll")
    p = core.Part("ExpAll")

    # Angled telemetry casing
    p.box((0.0, 0.0, 0.125), 0.24, 0.075, 0.19, "chassis_metal")
    p.box((0.0, 0.0, 0.228), 0.18, 0.062, 0.025, "red_gloss")
    # Recessed bright cyan EXP wave screen
    p.box((0.0, -0.036, 0.155), 0.175, 0.016, 0.088, "screen_crystal")
    # Gold side dial & front distribution buttons
    for sx in (-0.065, 0.0, 0.065):
        p.sphere((sx, -0.042, 0.075), 0.018, 0.012, 0.018, "gold_metal" if sx == 0.0 else "btn_gloss", segs=8, rings=4)
    # Dual telemetry antenna masts on top
    for sx in (-0.072, 0.072):
        items_common.add_bevel_cylinder(p, 0.240, 0.345, 0.012, "chassis_hi_metal", r_top=0.008, segs=6, bevel=0.003, cx=sx, cy=0.0)
        p.sphere((sx, 0.0, 0.352), 0.018, 0.018, 0.018, "gold_metal", segs=8, rings=4)

    core.finalize(p, mats, col, seed=722, faceted=True, jitter=0.014, shade_min=0.76)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


# --------------------------------------------------------------------------------------
# 23. Lift Key (Ornate Brass Elevator Passkey)
# --------------------------------------------------------------------------------------
def build_lift_key(tmp_dir: str):
    item_id = "lift_key"
    pal = {
        "brass_metal": "#fbbf24",
        "brass_hi_metal": "#fef08a",
        "brass_dk_metal": "#b45309",
        "gem_crystal": "#dc2626",
        "tag_metal": "#334155",
    }
    col = core.reset_scene_state(pal)
    mats = core.make_pbr_materials("Mat_LiftKey")
    p = core.Part("LiftKey")

    # Ornate hexagonal key bow on top (Z = 0.26)
    bow_pts = [
        Vector((0.082 * math.cos(i * math.pi / 3.0), -0.014, 0.26 + 0.082 * math.sin(i * math.pi / 3.0)))
        for i in range(6)
    ]
    p.bevel_plate(bow_pts, Vector((0.0, 0.028, 0.0)), "brass_metal", "brass_dk_metal", "brass_hi_metal", bevel=0.22)
    # Inset ruby security gem in key bow
    p.sphere((0.0, -0.018, 0.26), 0.030, 0.016, 0.030, "gem_crystal", segs=8, rings=4)
    # Key shank descending to Z=0.01
    items_common.add_bevel_cylinder(p, 0.012, 0.195, 0.018, "brass_metal", segs=8, bevel=0.005)
    # Three key teeth jutting right (+X)
    for tz, tw in ((0.028, 0.056), (0.064, 0.042), (0.098, 0.052)):
        p.box((tw * 0.5, 0.0, tz), tw, 0.018, 0.022, "brass_hi_metal")

    core.finalize(p, mats, col, seed=723, faceted=True, jitter=0.012, shade_min=0.78)
    return items_common.export_item_and_render(item_id, None, core.OBJECTS, tmp_dir)


BUILDERS = [
    build_safari_joeball,
    build_ice_heal,
    build_max_revive,
    lambda tmp: _build_flask("max_ether", 704, "#10b981", "#6ee7b7", "#047857", False, False, tmp),
    lambda tmp: _build_flask("elixir", 705, "#6366f1", "#a5b4fc", "#3730a3", True, False, tmp),
    lambda tmp: _build_flask("max_elixir", 706, "#ec4899", "#f9a8d4", "#9d174d", True, True, tmp),
    build_soda_pop,
    build_lemonade,
    build_x_attack,
    build_x_defend,
    build_x_speed,
    build_x_special,
    build_dire_hit,
    build_guard_spec,
    build_joe_doll,
    lambda tmp: _build_vitamin_bottle("hp_up", 716, "#ef4444", "#fca5a5", "#991b1b", "#f8fafc", "plus", tmp),
    lambda tmp: _build_vitamin_bottle("protein", 717, "#f97316", "#fdba74", "#9a3412", "#f8fafc", "barbell", tmp),
    lambda tmp: _build_vitamin_bottle("iron", 718, "#64748b", "#cbd5e1", "#334155", "#f8fafc", "shield", tmp),
    lambda tmp: _build_vitamin_bottle("carbos", 719, "#84cc16", "#bef264", "#3f6212", "#f8fafc", "wing", tmp),
    lambda tmp: _build_vitamin_bottle("calcium", 720, "#0ea5e9", "#7dd3fc", "#0369a1", "#f8fafc", "calcium", tmp),
    lambda tmp: _build_vitamin_bottle("pp_up", 721, "#9333ea", "#d8b4fe", "#581c87", "#fbbf24", "pp", tmp),
    build_exp_all,
    build_lift_key,
]


def main() -> None:
    tmp_dir = os.path.join(core.PREVIEW_DIR, "_tmp_items_gen1_extras")
    items_common.ensure_item_dirs(tmp_dir)
    panels = [builder(tmp_dir) for builder in BUILDERS]
    sheet_path = os.path.join(core.PREVIEW_DIR, "items_gen1_extras.png")
    items_common.save_contact_sheet(panels, sheet_path, cols=5)
    print(f"Finished building {len(panels)} extra Gen-1 items.")


if __name__ == "__main__":
    main()
