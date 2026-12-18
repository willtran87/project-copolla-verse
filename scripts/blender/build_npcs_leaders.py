"""Build and export 8 sculpted low-poly rigged Kanto Gym Leader NPCs in Blender 5.1.

Outputs:
  - models/blend/<id>.blend
  - public/models/npcs/<id>.glb
  - models/previews/npcs_leaders_sheet.png

Gym Leaders (~1.58-1.68 m, grounded at Z = 0, facing -Y, 4 NLA clips: Idle, Walk, Talk, Challenge):
  1. brock_joe    (hs=1.03, ~1.65 m): Spiky dark brown hair cap, olive/khaki open jacket over orange tee, brown belt, dark green slacks, trail boots
  2. misty_joe    (hs=0.98, ~1.58 m): Vibrant orange/ginger hair + side ponytail nub, yellow cropped tank, red-and-white suspenders, denim shorts, red/yellow sneakers
  3. lt_surge_joe (hs=1.05, ~1.68 m): Tall broad military build, blonde flat-top/spiky hair, dark olive fatigue jacket + gold dog-tags & belt, camo/olive cargo pants, combat boots
  4. erika_joe    (hs=0.98, ~1.58 m): Classic indigo bob + floral hairpin ribbon, emerald & cream furisode kimono + red/gold obi sash, long flowing sleeves, geta sandals
  5. koga_joe     (hs=1.03, ~1.64 m): Dark purple shinobi gi, lavender scarf wrap, crimson waist sash, forehead guard band, shin/forearm guards, ninja tabi boots
  6. sabrina_joe  (hs=1.00, ~1.60 m): Sleek dark indigo hair + twin red ornaments, crimson/black fitted tunic dress + white collar + belt, dark boots, psychic wrist cuffs
  7. blaine_joe   (hs=1.01, ~1.62 m): Trimmed grey hair fringe + bald crown, stylish brimmed explorer hat, white lab coat over burgundy vest/pants, dress shoes
  8. giovanni_joe (hs=1.04, ~1.66 m): Slicked-back dark hair, charcoal/crimson double-breasted Team Rocket suit + red 'R'-crest badge, black shirt, orange/red tie, dress shoes
"""

from __future__ import annotations

import math
import os
import sys

import numpy as np
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import build_npcs, core, joe_face  # noqa: E402


# --------------------------------------------------------------------------------------
# Shared Gym Leader Helpers (local to this file; build_npcs.py stays untouched)
# --------------------------------------------------------------------------------------
def _init_leader(name: str, pal: dict[str, str], hs: float, seed_face: int):
    """Reset scene, build PBR + Joe face materials, and place the sculpted Joe head."""
    col = core.reset_scene_state(pal, build_npcs.HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials(f"Mat_{name}")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, f"Mat_{name}Face")

    head_c = (0.0, 0.0, 1.35 * hs)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part(
        f"{name}_Head",
        head_c,
        head_s,
        include_ears=True,
        bone_tag="head",
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=seed_face,
        uv_fn=uv_fn,
        jitter=0.012,
        shade_min=0.86,
        base_override="#ffffff",
    )
    body = core.Part(f"{name}_Body")
    return col, mat_pal, head_c, body


def _add_neck(body: core.Part, hs: float, r_bot: float = 0.056, r_top: float = 0.047) -> None:
    """Build a split-weighted neck: lower base in 'chest', upper neck near chin in 'head'."""
    body.tag = "chest"
    body.limb(
        [
            ((0.0, 0.0, 1.072 * hs), r_bot, r_bot * 0.93),
            ((0.0, 0.0, 1.096 * hs), (r_bot + r_top) * 0.53, (r_bot + r_top) * 0.49),
        ],
        "skin",
        segs=10,
        cap_start="skin",
        cap_end="skin",
    )
    body.tag = "head"
    body.limb(
        [
            ((0.0, 0.0, 1.092 * hs), (r_bot + r_top) * 0.53, (r_bot + r_top) * 0.49),
            ((0.0, 0.0, 1.204 * hs), r_top, r_top * 0.94),
        ],
        "skin",
        segs=10,
        cap_start="skin",
        cap_end="skin",
    )


def _add_low_collar(
    body: core.Part,
    hs: float,
    pal_out: str,
    pal_in: str,
    z_bot: float = 1.075,
    z_top: float = 1.114,
    rx_bot: float = 0.104,
    rx_top: float = 0.118,
    ry_bot: float = 0.092,
    ry_top: float = 0.104,
    thick: float = 0.015,
    tag: str = "chest",
) -> None:
    """Build an open-front folded collar sitting cleanly below the chin."""
    body.tag = tag
    c_out, c_in = [], []
    for rz, rx, ry in ((z_bot * hs, rx_bot, ry_bot), (z_top * hs, rx_top, ry_top)):
        row_o, row_i = [], []
        for s_i in range(9):
            ang = math.radians(-48 + 276 * s_i / 8)
            row_o.append(Vector((math.cos(ang) * rx, 0.010 + math.sin(ang) * ry, rz)))
            row_i.append(Vector((math.cos(ang) * (rx - thick), 0.010 + math.sin(ang) * (ry - thick * 0.9), rz)))
        c_out.append(row_o)
        c_in.append(row_i)
    body.shell(c_out, c_in, pal_out, pal_in, pal_out)


def _add_jacket_skirt(
    body: core.Part,
    hs: float,
    z_top: float,
    z_bot: float,
    pal_out: str,
    pal_in: str,
    pal_hem: str | None = None,
    flare: float = 1.18,
    gap_deg: float = 28.0,
) -> None:
    """Build an open-front tailored coat/jacket skirt around hips & thighs."""
    hem = pal_hem or pal_out
    rows = 3
    cols = 11
    a0 = math.radians(-90.0 + gap_deg)
    a1 = math.radians(270.0 - gap_deg)
    outer_g, inner_g = [], []
    for r in range(rows):
        t = r / (rows - 1)
        z = (z_top + (z_bot - z_top) * t) * hs
        s = 1.04 + (flare - 1.04) * t
        body.tag = "spine" if r == 0 else "hips"
        ro, ri = [], []
        for c in range(cols):
            ang = a0 + (a1 - a0) * c / (cols - 1)
            x = 0.166 * s * math.cos(ang)
            y = 0.122 * s * math.sin(ang)
            ro.append(Vector((x, y, z)))
            ri.append(Vector((x * 0.92, y * 0.92, z)))
        outer_g.append(ro)
        inner_g.append(ri)
    body.shell(outer_g, inner_g, pal_out, pal_in, hem)


def _add_sneaker(
    body: core.Part,
    side: float,
    cx: float,
    shoe_main: str,
    shoe_sole: str,
    shoe_accent: str,
) -> None:
    """Build low-cut sculpted athletic sneakers with thick sole, tongue, and laces."""
    sole_rings = [
        build_npcs._footprint_ring(cx, side, 0.000, sx=0.98, sy=0.98),
        build_npcs._footprint_ring(cx, side, 0.014, sx=1.05, sy=1.03, toe_z=0.004),
        build_npcs._footprint_ring(cx, side, 0.032, sx=1.03, sy=1.01, toe_z=0.006),
    ]
    body.loft(sole_rings, shoe_sole, cap_start=shoe_sole, cap_end=shoe_sole)

    u0 = build_npcs._footprint_ring(cx, side, 0.030, sx=0.99, sy=0.99, toe_z=0.005)
    u1 = [
        Vector((cx, -0.130, 0.055)),
        Vector((cx + 0.028 * side, -0.118, 0.055)),
        Vector((cx + 0.044 * side, -0.082, 0.060)),
        Vector((cx + 0.045 * side, -0.030, 0.075)),
        Vector((cx + 0.041 * side, 0.014, 0.074)),
        Vector((cx + 0.037 * side, 0.048, 0.072)),
        Vector((cx, 0.060, 0.072)),
        Vector((cx - 0.037 * side, 0.048, 0.072)),
        Vector((cx - 0.040 * side, 0.014, 0.074)),
        Vector((cx - 0.044 * side, -0.030, 0.075)),
        Vector((cx - 0.044 * side, -0.082, 0.060)),
        Vector((cx - 0.028 * side, -0.118, 0.055)),
    ]
    if side < 0:
        u1 = [u1[0], *u1[:0:-1]]
    u2 = core.ellipse_ring(cx, 0.004, 0.112, 0.049, 0.057, 12)
    u3 = core.ellipse_ring(cx, 0.004, 0.146, 0.052, 0.060, 12)
    body.loft(
        [u0, u1, u2, u3],
        lambda k, i: shoe_accent if (k == 0 and i in (0, 1, 10, 11)) or k == 2 else shoe_main,
        cap_end=shoe_sole,
    )
    # Sneaker tongue & 2 lace bars
    body.plate(
        [
            Vector((cx - 0.022, -0.056, 0.070)),
            Vector((cx + 0.022, -0.056, 0.070)),
            Vector((cx + 0.024, -0.038, 0.150)),
            Vector((cx - 0.024, -0.038, 0.150)),
        ],
        Vector((0.0, 0.010, -0.003)),
        shoe_accent,
        shoe_main,
    )
    for l_i in range(2):
        ly = -0.070 + 0.020 * l_i
        lz = 0.068 + 0.022 * l_i
        body.plate(
            [
                Vector((cx - 0.024, ly - 0.004, lz)),
                Vector((cx + 0.024, ly - 0.004, lz)),
                Vector((cx + 0.024, ly + 0.004, lz + 0.006)),
                Vector((cx - 0.024, ly + 0.004, lz + 0.006)),
            ],
            Vector((0.0, 0.005, -0.004)),
            shoe_sole,
        )


def _add_geta_sandal(
    body: core.Part,
    side: float,
    cx: float,
    wood_pal: str,
    strap_pal: str,
    tabi_pal: str,
) -> None:
    """Build traditional wooden geta sandals with twin teeth, white tabi sock, and V-thong strap."""
    # Twin wooden geta teeth (ha) grounded at Z=0
    for ty in (-0.072, 0.026):
        body.box((cx, ty, 0.014), 0.088, 0.024, 0.028, wood_pal)
    # Wooden platform deck (dai)
    deck_rings = [
        build_npcs._footprint_ring(cx, side, 0.028, sx=1.06, sy=1.04),
        build_npcs._footprint_ring(cx, side, 0.048, sx=1.08, sy=1.05),
    ]
    body.loft(deck_rings, wood_pal, cap_start=wood_pal, cap_end=wood_pal)

    # White tabi socked foot resting on deck
    tabi_rings = [
        build_npcs._footprint_ring(cx, side, 0.048, sx=0.92, sy=0.94),
        build_npcs._footprint_ring(cx, side, 0.072, sx=0.90, sy=0.90, toe_z=-0.006),
        core.ellipse_ring(cx, 0.005, 0.098, 0.045, 0.052, 12),
        core.ellipse_ring(cx, 0.005, 0.145, 0.047, 0.054, 12),
    ]
    body.loft(tabi_rings, tabi_pal, cap_start=tabi_pal, cap_end=tabi_pal)

    # Red V-shaped hanao thong straps
    for s_side in (1, -1):
        body.limb(
            [
                ((cx + 0.006 * side, -0.095, 0.072), 0.008, 0.006),
                ((cx + 0.022 * s_side, -0.045, 0.084), 0.008, 0.006),
                ((cx + 0.040 * s_side, 0.005, 0.054), 0.008, 0.006),
            ],
            strap_pal,
            segs=6,
            cap_start=strap_pal,
            cap_end=strap_pal,
        )


def _add_tabi_boot(
    body: core.Part,
    side: float,
    cx: float,
    boot_pal: str,
    sole_pal: str,
    wrap_pal: str,
) -> None:
    """Build ninja tabi boots with wrapped shin straps and split-toe silhouette."""
    sole_rings = [
        build_npcs._footprint_ring(cx, side, 0.000, sx=0.94, sy=0.98),
        build_npcs._footprint_ring(cx, side, 0.018, sx=1.00, sy=1.00, toe_z=0.005),
    ]
    body.loft(sole_rings, sole_pal, cap_start=sole_pal, cap_end=sole_pal)

    u0 = build_npcs._footprint_ring(cx, side, 0.017, sx=0.97, sy=0.98, toe_z=0.004)
    u1 = [
        Vector((cx, -0.128, 0.046)),
        Vector((cx + 0.026 * side, -0.116, 0.048)),
        Vector((cx + 0.041 * side, -0.080, 0.056)),
        Vector((cx + 0.042 * side, -0.028, 0.068)),
        Vector((cx + 0.039 * side, 0.014, 0.068)),
        Vector((cx + 0.035 * side, 0.046, 0.066)),
        Vector((cx, 0.058, 0.066)),
        Vector((cx - 0.035 * side, 0.046, 0.066)),
        Vector((cx - 0.038 * side, 0.014, 0.068)),
        Vector((cx - 0.041 * side, -0.028, 0.068)),
        Vector((cx - 0.041 * side, -0.080, 0.056)),
        Vector((cx - 0.026 * side, -0.116, 0.048)),
    ]
    if side < 0:
        u1 = [u1[0], *u1[:0:-1]]
    u2 = core.ellipse_ring(cx, 0.004, 0.098, 0.047, 0.055, 12)
    u3 = core.ellipse_ring(cx, 0.004, 0.195, 0.052, 0.060, 12)
    body.loft([u0, u1, u2, u3], boot_pal, cap_end=boot_pal)

    # Split-toe crease ridge & ankle wrap bands
    body.box((cx, -0.118, 0.030), 0.010, 0.034, 0.022, sole_pal)
    for bz in (0.112, 0.156, 0.196):
        body.loft(
            [
                core.ellipse_ring(cx, 0.004, bz - 0.009, 0.055, 0.063, 12),
                core.ellipse_ring(cx, 0.004, bz + 0.009, 0.055, 0.063, 12),
            ],
            wrap_pal,
            cap_start=wrap_pal,
            cap_end=wrap_pal,
        )


# --------------------------------------------------------------------------------------
# 1. Brock (brock_joe, hs=1.03, ~1.65 m)
# --------------------------------------------------------------------------------------
def build_brock() -> np.ndarray:
    hs = 1.03
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#3b2416",
        "hair_dk": "#25160d",
        "jacket": "#6b7042",
        "jacket_dk": "#4e5330",
        "jacket_hi": "#848a54",
        "tee": "#e86f2c",
        "tee_dk": "#c25219",
        "belt": "#5c3a21",
        "buckle": "#94a3b8",
        "pants": "#25442b",
        "pants_dk": "#182d1c",
        "boot": "#5c3d24",
        "sole": "#2b1c10",
    }
    col, mat_pal, head_c, body = _init_leader("Brock", pal, hs, seed_face=301)

    # Spiky dark brown hair cap + radial spikes (strictly clear of brows z >= 1.35*hs + 0.095)
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.260)
    hc_z = 1.35 * hs
    spikes = [
        ([Vector((0.0, -0.095, hc_z + 0.145)), Vector((0.0, -0.105, hc_z + 0.235)), Vector((0.0, -0.060, hc_z + 0.315))], 0.088, 0.044),
        ([Vector((-0.085, -0.080, hc_z + 0.135)), Vector((-0.145, -0.075, hc_z + 0.220)), Vector((-0.185, -0.030, hc_z + 0.295))], 0.076, 0.038),
        ([Vector((0.085, -0.080, hc_z + 0.135)), Vector((0.145, -0.075, hc_z + 0.220)), Vector((0.185, -0.030, hc_z + 0.295))], 0.076, 0.038),
        ([Vector((-0.130, 0.015, hc_z + 0.115)), Vector((-0.215, 0.035, hc_z + 0.175)), Vector((-0.265, 0.065, hc_z + 0.220))], 0.074, 0.036),
        ([Vector((0.130, 0.015, hc_z + 0.115)), Vector((0.215, 0.035, hc_z + 0.175)), Vector((0.265, 0.065, hc_z + 0.220))], 0.074, 0.036),
        ([Vector((-0.075, 0.095, hc_z + 0.120)), Vector((-0.125, 0.180, hc_z + 0.185)), Vector((-0.160, 0.245, hc_z + 0.230))], 0.080, 0.040),
        ([Vector((0.075, 0.095, hc_z + 0.120)), Vector((0.125, 0.180, hc_z + 0.185)), Vector((0.160, 0.245, hc_z + 0.230))], 0.080, 0.040),
        ([Vector((0.0, 0.095, hc_z + 0.145)), Vector((0.0, 0.195, hc_z + 0.220)), Vector((0.0, 0.255, hc_z + 0.280))], 0.090, 0.045),
    ]
    for path, w, th in spikes:
        body.lock(path, width=w, thick=th, center=Vector((0.0, 0.01, hc_z + 0.08)), pal="hair", samples=2, root=0.82, tip_pow=1.35)
    for side in (1, -1):
        body.lock(
            [
                Vector((0.154 * side, -0.022, hc_z + 0.098)),
                Vector((0.164 * side, -0.028, hc_z + 0.055)),
                Vector((0.155 * side, -0.020, hc_z + 0.010)),
            ],
            width=0.040,
            thick=0.018,
            center=Vector((0.0, 0.0, hc_z + 0.05)),
            pal="hair_dk",
            samples=2,
            root=0.80,
            tip_pow=1.4,
        )

    _add_neck(body, hs)

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "tee",
        "jacket",
        "jacket_dk",
        open_v=True,
        belt_pal="belt",
        buckle_pal="buckle",
        pelvis_pal="pants",
    )
    _add_low_collar(body, hs, "jacket_hi", "jacket_dk", z_bot=1.075, z_top=1.116)

    # Open jacket lapels + cargo breast pockets + shoulder field tabs
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.044 * side, torso_sec.front_y(0.044, 0.80 * hs) - 0.002, 0.80 * hs)),
                Vector((0.072 * side, torso_sec.front_y(0.072, 0.80 * hs) - 0.003, 0.80 * hs)),
                Vector((0.088 * side, torso_sec.front_y(0.088, 1.07 * hs) - 0.003, 1.07 * hs)),
                Vector((0.052 * side, torso_sec.front_y(0.052, 1.08 * hs) - 0.002, 1.08 * hs)),
            ],
            Vector((0.0, -0.013, 0.0)),
            "jacket_hi",
            "jacket_dk",
        )
        # Chest cargo pocket
        body.plate(
            [
                Vector((0.078 * side, torso_sec.front_y(0.078, 0.90 * hs) - 0.002, 0.90 * hs)),
                Vector((0.138 * side, torso_sec.front_y(0.138, 0.90 * hs) - 0.002, 0.90 * hs)),
                Vector((0.138 * side, torso_sec.front_y(0.138, 0.97 * hs) - 0.002, 0.97 * hs)),
                Vector((0.078 * side, torso_sec.front_y(0.078, 0.97 * hs) - 0.002, 0.97 * hs)),
            ],
            Vector((0.0, -0.014, 0.0)),
            "jacket_dk",
            "jacket",
        )
        # Shoulder tab
        body.box((0.140 * side, 0.002, 1.080 * hs), 0.068, 0.036, 0.014, "jacket_hi")
    _add_jacket_skirt(body, hs, z_top=0.76, z_bot=0.60, pal_out="jacket", pal_in="jacket_dk", pal_hem="jacket_hi", gap_deg=26.0)

    build_npcs.add_standard_limbs(
        body,
        hs,
        "jacket",
        "jacket_dk",
        "skin",
        "pants",
        "pants_dk",
        "boot",
        "sole",
        cuff_pal="jacket_hi",
        shoe_accent="jacket_hi",
        shoe_style="trail_boot",
    )

    core.finalize(body, mat_pal, col, seed=311, jitter=0.022, shade_min=0.76, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("Brock", col, hs)
    return build_npcs.export_npc("brock_joe", arm, target_z=0.80, face_target=head_c)


# --------------------------------------------------------------------------------------
# 2. Misty (misty_joe, hs=0.98, ~1.58 m)
# --------------------------------------------------------------------------------------
def build_misty() -> np.ndarray:
    hs = 0.98
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#ea580c",
        "hair_dk": "#c2410c",
        "hair_hi": "#fb923c",
        "top": "#facc15",
        "top_dk": "#eab308",
        "susp_red": "#dc2626",
        "susp_wht": "#f8fafc",
        "buckle": "#cbd5e1",
        "shorts": "#2563eb",
        "shorts_dk": "#1d4ed8",
        "socks": "#f8fafc",
        "shoe": "#dc2626",
        "shoe_acc": "#facc15",
        "sole": "#f8fafc",
    }
    col, mat_pal, head_c, body = _init_leader("Misty", pal, hs, seed_face=302)

    # Vibrant ginger hair cap + swept bangs (clear of brows) + iconic side ponytail nub (+X)
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.095, z_top_off=0.258)
    hc_z = 1.35 * hs
    for ox, tx, tz in ((-0.08, -0.13, hc_z + 0.098), (0.0, 0.01, hc_z + 0.108), (0.08, 0.13, hc_z + 0.098)):
        body.lock(
            [
                Vector((ox, -0.105, hc_z + 0.155)),
                Vector((ox * 1.1, -0.145, hc_z + 0.125)),
                Vector((tx, -0.158, tz)),
            ],
            width=0.044,
            thick=0.020,
            center=Vector((0.0, 0.0, hc_z + 0.08)),
            pal="hair_hi",
            samples=2,
            root=0.82,
            tip_pow=1.35,
        )
    # Side ponytail hair-tie band & flared ginger ponytail nub on character's left (+X)
    body.limb(
        [((0.145, 0.020, hc_z + 0.108), 0.036, 0.036), ((0.185, 0.028, hc_z + 0.118), 0.038, 0.038)],
        "susp_red",
        segs=10,
        cap_start="susp_red",
        cap_end="susp_red",
    )
    body.lock(
        [
            Vector((0.178, 0.026, hc_z + 0.116)),
            Vector((0.258, 0.052, hc_z + 0.145)),
            Vector((0.312, 0.078, hc_z + 0.085)),
            Vector((0.295, 0.092, hc_z + 0.010)),
        ],
        width=0.086,
        thick=0.056,
        center=Vector((0.14, 0.02, hc_z + 0.08)),
        pal="hair",
        samples=3,
        root=0.82,
        tip_pow=1.35,
    )
    body.lock(
        [
            Vector((0.178, 0.032, hc_z + 0.112)),
            Vector((0.245, 0.068, hc_z + 0.120)),
            Vector((0.268, 0.096, hc_z + 0.045)),
        ],
        width=0.058,
        thick=0.038,
        center=Vector((0.14, 0.02, hc_z + 0.06)),
        pal="hair_hi",
        samples=2,
        root=0.80,
        tip_pow=1.4,
    )

    _add_neck(body, hs, r_bot=0.051, r_top=0.044)

    # Cropped yellow tank top over slim midriff + denim waistband
    torso_sec = core.Sec(
        [
            (0.700 * hs, 0.002, 0.156, 0.112, 0.118),
            (0.775 * hs, 0.002, 0.144, 0.104, 0.110),
            (0.815 * hs, 0.002, 0.146, 0.106, 0.112),
            (0.905 * hs, 0.000, 0.162, 0.120, 0.124),
            (0.990 * hs, -0.002, 0.174, 0.126, 0.128),
            (1.055 * hs, 0.000, 0.168, 0.114, 0.118),
            (1.105 * hs, 0.004, 0.106, 0.082, 0.086),
        ],
        pf=0.86,
        pb=0.92,
    )
    t_rings = [torso_sec.ring(z, 16) for z in torso_sec.z]
    for k, r in enumerate(t_rings):
        body.tag = "hips" if k == 0 else ("spine" if k <= 3 else "chest")
        t_rings[k] = [body.vert(p) for p in r]
    for k, (a, b) in enumerate(zip(t_rings[:-1], t_rings[1:])):
        pk = "shorts" if k == 0 else ("skin" if k == 1 else ("top_dk" if k == 2 else ("skin" if k == 5 else "top")))
        for i in range(16):
            j = (i + 1) % 16
            if k == 5 and i in (3, 4, 5, 10, 11, 12):
                cell_pal = "top"
            else:
                cell_pal = pk
            body.face((a[i], a[j], b[j], b[i]), cell_pal)
    body.face(t_rings[0][::-1], "shorts")
    body.face(t_rings[-1], "skin")

    # Pelvis in denim shorts
    body.tag = "hips"
    pelvis_sec = core.Sec(
        [
            (0.605 * hs, 0.002, 0.072, 0.068, 0.074),
            (0.640 * hs, 0.002, 0.146, 0.098, 0.108),
            (0.680 * hs, 0.002, 0.156, 0.108, 0.116),
            (0.718 * hs, 0.002, 0.158, 0.112, 0.120),
        ],
        pf=0.86,
        pb=0.90,
    )
    body.loft([pelvis_sec.ring(z, 16) for z in pelvis_sec.z], "shorts", cap_start="shorts", cap_end="shorts")

    # Denim waistband + red & white suspenders over shoulders with silver clips
    body.tag = "spine"
    body.loft(
        [torso_sec.ring(0.730 * hs, 16, grow=0.007), torso_sec.ring(0.775 * hs, 16, grow=0.007)],
        "shorts_dk",
        cap_start="shorts_dk",
        cap_end="shorts_dk",
    )
    for side in (1, -1):
        for r_idx, (z0, z1, pal_s) in enumerate(
            (
                (0.775, 0.875, "susp_red"),
                (0.875, 0.960, "susp_wht"),
                (0.960, 1.050, "susp_red"),
            )
        ):
            body.tag = "spine" if z1 <= 0.90 else "chest"
            x_s = 0.072 * side
            y0 = torso_sec.front_y(x_s, z0 * hs, grow=0.005)
            y1 = torso_sec.front_y(x_s, z1 * hs, grow=0.005)
            body.plate(
                [
                    Vector((x_s - 0.015, y0, z0 * hs)),
                    Vector((x_s + 0.015, y0, z0 * hs)),
                    Vector((x_s + 0.015, y1, z1 * hs)),
                    Vector((x_s - 0.015, y1, z1 * hs)),
                ],
                Vector((0.0, -0.010, 0.0)),
                pal_s,
            )
            # Back suspender strip
            yb0 = torso_sec.at(z0 * hs, grow=0.005)[3]
            yb1 = torso_sec.at(z1 * hs, grow=0.005)[3]
            body.plate(
                [
                    Vector((x_s - 0.015, yb0, z0 * hs)),
                    Vector((x_s + 0.015, yb0, z0 * hs)),
                    Vector((x_s + 0.015, yb1, z1 * hs)),
                    Vector((x_s - 0.015, yb1, z1 * hs)),
                ],
                Vector((0.0, 0.010, 0.0)),
                pal_s,
            )
        # Shoulder arch & silver waist clip
        body.tag = "chest"
        body.limb(
            [
                ((0.072 * side, torso_sec.front_y(0.072, 1.045 * hs) - 0.006, 1.045 * hs), 0.016, 0.008),
                ((0.072 * side, 0.002, 1.095 * hs), 0.016, 0.008),
                ((0.072 * side, torso_sec.at(1.045 * hs, grow=0.006)[3] + 0.006, 1.045 * hs), 0.016, 0.008),
            ],
            "susp_red",
            segs=6,
            cap_start="susp_red",
            cap_end="susp_red",
        )
        body.tag = "spine"
        body.mat_kind = "metal"
        body.box((0.072 * side, torso_sec.front_y(0.072, 0.770 * hs) - 0.010, 0.770 * hs), 0.032, 0.014, 0.024, "buckle")
        body.mat_kind = None

    # Tank-top bare arms + denim shorts + custom red/yellow sneakers
    for side, tag_u, tag_f in ((1, "arm_l", "forearm_l"), (-1, "arm_r", "forearm_r")):
        body.tag = tag_u
        body.sphere((0.174 * side, 0.002, 1.036 * hs), 0.044, 0.046, 0.044, "skin", segs=10, rings=5)
        body.limb(
            [
                ((0.174 * side, 0.002, 1.036 * hs), 0.042, 0.044),
                ((0.205 * side, 0.002, 0.955 * hs), 0.037, 0.039),
                ((0.224 * side, 0.002, 0.875 * hs), 0.035, 0.036),
            ],
            "skin",
            segs=10,
            cap_start="skin",
            cap_end="skin",
        )
        body.tag = tag_f
        body.limb(
            [
                ((0.224 * side, 0.002, 0.875 * hs), 0.035, 0.036),
                ((0.236 * side, -0.010, 0.800 * hs), 0.033, 0.034),
                ((0.244 * side, -0.022, 0.722 * hs), 0.027, 0.029),
            ],
            "skin",
            segs=10,
            cap_start="skin",
            cap_end="skin",
        )
        body.limb(
            [
                ((0.244 * side, -0.024, 0.722 * hs), 0.022, 0.024),
                ((0.245 * side, -0.024, 0.706 * hs), 0.020, 0.022),
            ],
            "skin",
            segs=8,
            cap_start="skin",
            cap_end="skin",
        )
        build_npcs._add_sculpted_hand(body, side, (0.245 * side, -0.024, 0.708 * hs), "skin")

    cx_leg = 0.098
    for side, tag_l, tag_s, tag_ft in ((1, "leg_l", "shin_l", "foot_l"), (-1, "leg_r", "shin_r", "foot_r")):
        body.tag = tag_l
        body.limb(
            [
                ((0.088 * side, 0.002, 0.680 * hs), 0.072, 0.078),
                ((0.096 * side, -0.004, 0.545 * hs), 0.068, 0.072),
                ((cx_leg * side, -0.002, 0.455 * hs), 0.064, 0.068),
            ],
            "shorts",
            segs=12,
            cap_start="shorts",
            cap_end="shorts_dk",
        )
        body.limb(
            [
                ((cx_leg * side, -0.002, 0.460 * hs), 0.055, 0.059),
                ((cx_leg * side, -0.002, 0.395 * hs), 0.050, 0.054),
            ],
            "skin",
            segs=12,
            cap_start="skin",
            cap_end="skin",
        )
        body.tag = tag_s
        body.limb(
            [
                ((cx_leg * side, -0.002, 0.395 * hs), 0.050, 0.054),
                ((cx_leg * side, 0.008, 0.295 * hs), 0.052, 0.057),
                ((cx_leg * side, 0.004, 0.190), 0.044, 0.048),
            ],
            "skin",
            segs=12,
            cap_start="skin",
            cap_end="skin",
        )
        body.limb(
            [
                ((cx_leg * side, 0.004, 0.200), 0.049, 0.053),
                ((cx_leg * side, 0.004, 0.140), 0.047, 0.051),
            ],
            "socks",
            segs=12,
            cap_start="socks",
            cap_end="socks",
        )
        body.tag = tag_ft
        _add_sneaker(body, side, cx_leg * side, "shoe", "sole", "shoe_acc")

    core.finalize(body, mat_pal, col, seed=312, jitter=0.020, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("Misty", col, hs)
    return build_npcs.export_npc("misty_joe", arm, target_z=0.79, face_target=head_c)


# --------------------------------------------------------------------------------------
# 3. Lt. Surge (lt_surge_joe, hs=1.05, ~1.68 m)
# --------------------------------------------------------------------------------------
def build_lt_surge() -> np.ndarray:
    hs = 1.05
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#facc15",
        "hair_dk": "#ca8a04",
        "jacket": "#3f4d2c",
        "jacket_dk": "#2b361d",
        "jacket_hi": "#55663b",
        "shirt": "#1f2419",
        "gold": "#fbbf24",
        "steel": "#94a3b8",
        "belt": "#3d2b1f",
        "pants": "#4b5835",
        "pants_camo": "#2f3a22",
        "pants_tan": "#7c704c",
        "boot": "#1f2421",
        "sole": "#0f1210",
    }
    col, mat_pal, head_c, body = _init_leader("LtSurge", pal, hs, seed_face=303)

    # Blonde flat-top + swept spiky military hair (strictly above brows, face 100% clean)
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.10, z_top_off=0.255)
    hc_z = 1.35 * hs
    flattop_rings = [
        core.ellipse_ring(0.0, 0.010, hc_z + 0.145, 0.168, 0.168, 12),
        core.ellipse_ring(0.0, 0.008, hc_z + 0.220, 0.184, 0.180, 12),
        core.ellipse_ring(0.0, 0.006, hc_z + 0.278, 0.172, 0.170, 12),
    ]
    body.loft(flattop_rings, "hair", cap_start="hair_dk", cap_end="hair")
    for sx, sy, w in ((0.0, -0.095, 0.088), (-0.095, -0.075, 0.076), (0.095, -0.075, 0.076), (-0.135, 0.015, 0.076), (0.135, 0.015, 0.076)):
        body.lock(
            [
                Vector((sx, sy, hc_z + 0.195)),
                Vector((sx * 1.18, sy - 0.020, hc_z + 0.270)),
                Vector((sx * 1.30, sy - 0.010, hc_z + 0.340)),
            ],
            width=w,
            thick=0.042,
            center=Vector((0.0, 0.0, hc_z + 0.12)),
            pal="hair",
            samples=2,
            root=0.84,
            tip_pow=1.35,
        )

    _add_neck(body, hs, r_bot=0.062, r_top=0.050)

    # Broad military torso
    torso_sec = core.Sec(
        [
            (0.700 * hs, 0.002, 0.168, 0.120, 0.128),
            (0.790 * hs, 0.002, 0.158, 0.112, 0.120),
            (0.900 * hs, 0.000, 0.184, 0.134, 0.138),
            (0.995 * hs, -0.002, 0.202, 0.144, 0.146),
            (1.060 * hs, 0.000, 0.196, 0.128, 0.132),
            (1.105 * hs, 0.004, 0.124, 0.094, 0.098),
        ],
        pf=0.84,
        pb=0.90,
    )
    t_rings = [torso_sec.ring(z, 16) for z in torso_sec.z]
    for k, r in enumerate(t_rings):
        body.tag = "hips" if k == 0 else ("spine" if k <= 2 else "chest")
        t_rings[k] = [body.vert(p) for p in r]
    for k, (a, b) in enumerate(zip(t_rings[:-1], t_rings[1:])):
        for i in range(16):
            j = (i + 1) % 16
            if i in (0, 15) or (k >= 3 and i in (1, 14)):
                pk = "shirt"
            else:
                pk = "jacket_dk" if k == 0 else "jacket"
            body.face((a[i], a[j], b[j], b[i]), pk)
    body.face(t_rings[0][::-1], "jacket_dk")
    body.face(t_rings[-1], "shirt")

    body.tag = "hips"
    pelvis_sec = core.Sec(
        [
            (0.605 * hs, 0.002, 0.078, 0.072, 0.078),
            (0.640 * hs, 0.002, 0.154, 0.104, 0.114),
            (0.680 * hs, 0.002, 0.164, 0.114, 0.122),
            (0.718 * hs, 0.002, 0.166, 0.118, 0.126),
        ],
        pf=0.86,
        pb=0.90,
    )
    body.loft([pelvis_sec.ring(z, 16) for z in pelvis_sec.z], "pants", cap_start="pants", cap_end="pants")

    _add_low_collar(body, hs, "jacket_hi", "jacket_dk", z_bot=1.075, z_top=1.115, rx_bot=0.112, rx_top=0.126, ry_bot=0.098, ry_top=0.110)

    # Heavy tactical belt + gold buckle + ammo pouches
    body.tag = "spine"
    body.loft(
        [torso_sec.ring(0.742 * hs, 16, grow=0.009), torso_sec.ring(0.794 * hs, 16, grow=0.009)],
        "belt",
        cap_start="belt",
        cap_end="belt",
    )
    fy_b = torso_sec.front_y(0.0, 0.768 * hs) - 0.009
    body.mat_kind = "metal"
    body.box((0.0, fy_b, 0.768 * hs), 0.062, 0.020, 0.052, "gold")
    body.mat_kind = None
    for side in (1, -1):
        body.box((0.168 * side, -0.022, 0.768 * hs), 0.044, 0.052, 0.058, "jacket_dk")

    # Open fatigue jacket lapels, epaulettes, chest pockets & gold dog-tags
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.048 * side, torso_sec.front_y(0.048, 0.80 * hs) - 0.002, 0.80 * hs)),
                Vector((0.080 * side, torso_sec.front_y(0.080, 0.80 * hs) - 0.003, 0.80 * hs)),
                Vector((0.098 * side, torso_sec.front_y(0.098, 1.08 * hs) - 0.003, 1.08 * hs)),
                Vector((0.058 * side, torso_sec.front_y(0.058, 1.09 * hs) - 0.002, 1.09 * hs)),
            ],
            Vector((0.0, -0.014, 0.0)),
            "jacket_hi",
            "jacket_dk",
        )
        body.plate(
            [
                Vector((0.084 * side, torso_sec.front_y(0.084, 0.90 * hs) - 0.002, 0.90 * hs)),
                Vector((0.148 * side, torso_sec.front_y(0.148, 0.90 * hs) - 0.002, 0.90 * hs)),
                Vector((0.148 * side, torso_sec.front_y(0.148, 0.97 * hs) - 0.002, 0.97 * hs)),
                Vector((0.084 * side, torso_sec.front_y(0.084, 0.97 * hs) - 0.002, 0.97 * hs)),
            ],
            Vector((0.0, -0.014, 0.0)),
            "jacket_dk",
            "jacket",
        )
        # Shoulder epaulette + gold stud
        body.box((0.148 * side, 0.002, 1.088 * hs), 0.074, 0.038, 0.015, "jacket_hi")
        body.mat_kind = "metal"
        body.octa((0.122 * side, 0.002, 1.098 * hs), 0.010, 0.010, 0.008, "gold")
        # Dog-tag chain
        body.limb(
            [
                ((0.044 * side, torso_sec.front_y(0.044, 1.09 * hs) - 0.004, 1.090 * hs), 0.004, 0.004),
                ((0.004 * side, torso_sec.front_y(0.004, 0.985 * hs) - 0.006, 0.985 * hs), 0.004, 0.004),
            ],
            "gold",
            segs=5,
        )
        body.mat_kind = None
    body.mat_kind = "metal"
    body.box((-0.010, torso_sec.front_y(-0.010, 0.962 * hs) - 0.010, 0.962 * hs), 0.026, 0.008, 0.040, "gold", rot_euler=(0.0, 0.14, 0.0))
    body.box((0.012, torso_sec.front_y(0.012, 0.954 * hs) - 0.014, 0.954 * hs), 0.026, 0.008, 0.040, "gold", rot_euler=(0.0, -0.18, 0.0))
    body.mat_kind = None

    # Broad muscular arms + camo cargo legs + combat boots
    for side, tag_u, tag_f in ((1, "arm_l", "forearm_l"), (-1, "arm_r", "forearm_r")):
        body.tag = tag_u
        body.sphere((0.194 * side, 0.002, 1.040 * hs), 0.062, 0.064, 0.058, "jacket", segs=12, rings=5)
        body.limb(
            [
                ((0.194 * side, 0.002, 1.040 * hs), 0.059, 0.060),
                ((0.218 * side, 0.002, 0.955 * hs), 0.052, 0.054),
                ((0.230 * side, 0.002, 0.875 * hs), 0.047, 0.049),
            ],
            "jacket",
            segs=12,
            cap_start="jacket",
            cap_end="jacket",
        )
        body.tag = tag_f
        body.limb(
            [
                ((0.230 * side, 0.002, 0.875 * hs), 0.047, 0.048),
                ((0.240 * side, -0.010, 0.800 * hs), 0.043, 0.045),
                ((0.244 * side, -0.022, 0.728 * hs), 0.036, 0.038),
            ],
            "jacket_dk",
            segs=12,
            cap_start="jacket_dk",
            cap_end="jacket_dk",
        )
        body.limb(
            [
                ((0.243 * side, -0.021, 0.738 * hs), 0.042, 0.043),
                ((0.245 * side, -0.025, 0.715 * hs), 0.041, 0.042),
            ],
            "jacket_hi",
            segs=12,
            cap_start="jacket_hi",
            cap_end="jacket_dk",
        )
        body.limb(
            [
                ((0.244 * side, -0.024, 0.722 * hs), 0.025, 0.027),
                ((0.245 * side, -0.024, 0.706 * hs), 0.022, 0.025),
            ],
            "skin",
            segs=10,
            cap_start="skin",
            cap_end="skin",
        )
        build_npcs._add_sculpted_hand(body, side, (0.245 * side, -0.024, 0.708 * hs), "skin")

    cx_leg = 0.098
    for side, tag_l, tag_s, tag_ft in ((1, "leg_l", "shin_l", "foot_l"), (-1, "leg_r", "shin_r", "foot_r")):
        body.tag = tag_l
        body.limb(
            [
                ((0.088 * side, 0.002, 0.680 * hs), 0.078, 0.084),
                ((0.096 * side, -0.004, 0.540 * hs), 0.074, 0.078),
                ((cx_leg * side, -0.002, 0.400 * hs), 0.064, 0.068),
            ],
            lambda k, i: "pants_camo" if (k == 0 and i % 4 == 1) else ("pants_tan" if (k == 1 and i % 5 == 2) else "pants"),
            segs=12,
            cap_start="pants",
            cap_end="pants",
        )
        # Cargo thigh pocket
        body.box((0.160 * side, -0.002, 0.530 * hs), 0.024, 0.076, 0.092, "pants_camo")
        body.tag = tag_s
        body.limb(
            [
                ((cx_leg * side, -0.002, 0.400 * hs), 0.062, 0.066),
                ((cx_leg * side, 0.010, 0.305 * hs), 0.062, 0.068),
                ((cx_leg * side, 0.004, 0.145), 0.052, 0.056),
            ],
            lambda k, i: "pants_tan" if (k == 0 and i % 4 == 0) else ("pants_camo" if (k == 1 and i % 3 == 1) else "pants"),
            segs=12,
            cap_start="pants",
            cap_end="pants_camo",
        )
        body.tag = tag_ft
        build_npcs._add_sculpted_footwear(body, side, cx_leg * side, "boot", "sole", "steel", "trail_boot")

    core.finalize(body, mat_pal, col, seed=313, jitter=0.022, shade_min=0.76, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("LtSurge", col, hs)
    return build_npcs.export_npc("lt_surge_joe", arm, target_z=0.82, face_target=head_c)


# --------------------------------------------------------------------------------------
# 4. Erika (erika_joe, hs=0.98, ~1.58 m)
# --------------------------------------------------------------------------------------
def build_erika() -> np.ndarray:
    hs = 0.98
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#1e1b4b",
        "hair_dk": "#0f0d2e",
        "ribbon": "#f43f5e",
        "ribbon_hi": "#fb7185",
        "flower_ctr": "#facc15",
        "leaf": "#22c55e",
        "kimono": "#047857",
        "kimono_hi": "#10b981",
        "kimono_dk": "#065f46",
        "cream": "#fef3c7",
        "obi": "#dc2626",
        "obi_dk": "#991b1b",
        "obi_gold": "#fbbf24",
        "wood": "#854d0e",
        "tabi": "#f8fafc",
        "strap": "#dc2626",
    }
    col, mat_pal, head_c, body = _init_leader("Erika", pal, hs, seed_face=304)

    # Classic indigo bob hair + neat bangs + floral hairpin ribbon
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.125, z_top_off=0.258)
    hc_z = 1.35 * hs
    # Bob back fullness & curved side curtains framing outside cheeks/ears
    body.sphere((0.0, 0.068, hc_z - 0.025), 0.168, 0.130, 0.145, "hair_dk", segs=12, rings=6)
    for side in (1, -1):
        body.lock(
            [
                Vector((0.156 * side, -0.015, hc_z + 0.098)),
                Vector((0.172 * side, -0.010, hc_z - 0.015)),
                Vector((0.150 * side, 0.012, hc_z - 0.135)),
            ],
            width=0.072,
            thick=0.032,
            center=Vector((0.0, 0.0, hc_z)),
            pal="hair",
            samples=3,
            root=0.88,
            tip_pow=1.15,
        )
    # Neat curved indigo bangs strictly above brows
    for ox in (-0.085, -0.028, 0.028, 0.085):
        body.lock(
            [
                Vector((ox * 0.9, -0.105, hc_z + 0.155)),
                Vector((ox, -0.148, hc_z + 0.122)),
                Vector((ox * 1.05, -0.158, hc_z + 0.098)),
            ],
            width=0.056,
            thick=0.020,
            center=Vector((0.0, 0.0, hc_z + 0.07)),
            pal="hair",
            samples=2,
            root=0.85,
            tip_pow=1.25,
        )
    # Floral hairpin ribbon on right side (-X)
    fx, fy, fz = -0.165, -0.068, hc_z + 0.145
    for k in range(5):
        a = 2 * math.pi * k / 5
        body.octa((fx - 0.012, fy + math.cos(a) * 0.028, fz + math.sin(a) * 0.028), 0.016, 0.020, 0.020, "ribbon")
    body.sphere((fx - 0.022, fy, fz), 0.015, 0.015, 0.015, "flower_ctr", segs=8, rings=4)
    body.cone((fx - 0.008, fy + 0.015, fz + 0.015), (fx - 0.016, fy + 0.052, fz + 0.048), 0.018, "leaf", segs=4)
    body.cone((fx - 0.008, fy + 0.010, fz - 0.015), (fx - 0.020, fy + 0.042, fz - 0.058), 0.018, "ribbon_hi", segs=4)

    _add_neck(body, hs, r_bot=0.050, r_top=0.043)

    # Furisode kimono torso + cream V-collar + red/gold obi sash + obi bow on back
    torso_sec = build_npcs.add_torso(
        body,
        hs,
        lambda k: "cream" if k >= 3 else "kimono",
        "kimono",
        "kimono_hi",
        open_v=True,
        pelvis_pal="kimono",
    )
    body.tag = "chest"
    # Crossed cream kimono lapels (left-over-right)
    for side, z_lo, z_hi in ((1, 0.86, 1.09), (-1, 0.88, 1.09)):
        body.plate(
            [
                Vector((0.0, torso_sec.front_y(0.0, z_lo * hs) - 0.003, z_lo * hs)),
                Vector((0.036 * side, torso_sec.front_y(0.036, z_lo * hs) - 0.003, z_lo * hs)),
                Vector((0.088 * side, torso_sec.front_y(0.088, z_hi * hs) - 0.003, z_hi * hs)),
                Vector((0.052 * side, torso_sec.front_y(0.052, z_hi * hs) - 0.002, z_hi * hs)),
            ],
            Vector((0.0, -0.011, 0.0)),
            "cream",
            "kimono_dk",
        )

    # Wide ornate red & gold obi sash
    body.tag = "spine"
    body.loft(
        [
            torso_sec.ring(0.715 * hs, 16, grow=0.012),
            torso_sec.ring(0.765 * hs, 16, grow=0.013),
            torso_sec.ring(0.815 * hs, 16, grow=0.013),
            torso_sec.ring(0.855 * hs, 16, grow=0.011),
        ],
        lambda k, _i: "obi_gold" if k == 1 else "obi",
        cap_start="obi_dk",
        cap_end="obi_dk",
    )
    # Front obi gold clasp + back folded obi bow (taiko)
    body.mat_kind = "metal"
    body.octa((0.0, torso_sec.front_y(0.0, 0.785 * hs) - 0.018, 0.785 * hs), 0.024, 0.012, 0.024, "obi_gold")
    body.mat_kind = None
    body.box((0.0, 0.148, 0.785 * hs), 0.175, 0.068, 0.125, "obi")
    body.box((0.0, 0.175, 0.785 * hs), 0.048, 0.038, 0.054, "obi_gold")

    # Full floor-grazing emerald & cream furisode skirt (0.74*hs .. 0.25*hs)
    skirt_rings = []
    for rz, s, tag_k in ((0.74 * hs, 1.05, "spine"), (0.58 * hs, 1.18, "hips"), (0.40 * hs, 1.28, "hips"), (0.25 * hs, 1.34, "hips")):
        body.tag = tag_k
        skirt_rings.append(core.ellipse_ring(0.0, 0.004, rz, 0.168 * s, 0.128 * s, 16))
    body.loft(
        skirt_rings,
        lambda k, _i: "cream" if k == 2 else ("kimono_hi" if k == 1 else "kimono"),
        cap_start="kimono_dk",
        cap_end="kimono_dk",
    )

    # Flowing furisode kimono sleeves + forearms + sculpted hands
    for side, tag_u, tag_f in ((1, "arm_l", "forearm_l"), (-1, "arm_r", "forearm_r")):
        body.tag = tag_u
        body.sphere((0.180 * side, 0.002, 1.036 * hs), 0.052, 0.054, 0.050, "kimono", segs=12, rings=5)
        body.limb(
            [
                ((0.180 * side, 0.002, 1.036 * hs), 0.052, 0.054),
                ((0.212 * side, 0.002, 0.955 * hs), 0.054, 0.056),
                ((0.228 * side, 0.002, 0.875 * hs), 0.052, 0.056),
            ],
            "kimono",
            segs=12,
            cap_start="kimono",
            cap_end="kimono",
        )
        body.tag = tag_f
        body.limb(
            [
                ((0.228 * side, 0.002, 0.875 * hs), 0.052, 0.056),
                ((0.238 * side, -0.010, 0.800 * hs), 0.048, 0.054),
                ((0.244 * side, -0.022, 0.728 * hs), 0.044, 0.050),
            ],
            "cream",
            segs=12,
            cap_start="kimono_hi",
            cap_end="kimono_dk",
        )
        # Long flowing furisode sleeve drape hanging below the arm
        body.plate(
            [
                Vector((0.195 * side, 0.048, 0.900 * hs)),
                Vector((0.252 * side, -0.018, 0.750 * hs)),
                Vector((0.258 * side, -0.024, 0.510 * hs)),
                Vector((0.205 * side, 0.046, 0.530 * hs)),
            ],
            Vector((-0.026 * side, 0.0, 0.0)),
            "kimono_hi",
            "cream",
        )
        body.limb(
            [
                ((0.244 * side, -0.024, 0.722 * hs), 0.023, 0.025),
                ((0.245 * side, -0.024, 0.706 * hs), 0.020, 0.022),
            ],
            "skin",
            segs=10,
            cap_start="skin",
            cap_end="skin",
        )
        build_npcs._add_sculpted_hand(body, side, (0.245 * side, -0.024, 0.708 * hs), "skin")

    cx_leg = 0.098
    for side, tag_l, tag_s, tag_ft in ((1, "leg_l", "shin_l", "foot_l"), (-1, "leg_r", "shin_r", "foot_r")):
        body.tag = tag_l
        body.limb(
            [
                ((0.088 * side, 0.002, 0.680 * hs), 0.064, 0.068),
                ((cx_leg * side, -0.002, 0.400 * hs), 0.056, 0.060),
            ],
            "kimono_dk",
            segs=10,
            cap_start="kimono_dk",
            cap_end="kimono_dk",
        )
        body.tag = tag_s
        body.limb(
            [
                ((cx_leg * side, -0.002, 0.400 * hs), 0.052, 0.056),
                ((cx_leg * side, 0.004, 0.250), 0.048, 0.052),
                ((cx_leg * side, 0.004, 0.145), 0.044, 0.048),
            ],
            "skin",
            segs=10,
            cap_start="skin",
            cap_end="tabi",
        )
        body.tag = tag_ft
        _add_geta_sandal(body, side, cx_leg * side, "wood", "strap", "tabi")

    core.finalize(body, mat_pal, col, seed=314, jitter=0.020, shade_min=0.78, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("Erika", col, hs)
    return build_npcs.export_npc("erika_joe", arm, target_z=0.79, face_target=head_c)


# --------------------------------------------------------------------------------------
# 5. Koga (koga_joe, hs=1.03, ~1.64 m)
# --------------------------------------------------------------------------------------
def build_koga() -> np.ndarray:
    hs = 1.03
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#1e1b2e",
        "hair_dk": "#110f1c",
        "gi": "#3b1d5e",
        "gi_dk": "#271142",
        "gi_hi": "#5b21b6",
        "scarf": "#a78bfa",
        "scarf_dk": "#7c3aed",
        "sash": "#dc2626",
        "sash_dk": "#991b1b",
        "guard": "#334155",
        "metal": "#94a3b8",
        "boot": "#1e1b2e",
        "sole": "#0f172a",
    }
    col, mat_pal, head_c, body = _init_leader("Koga", pal, hs, seed_face=305)

    # Dark spiky ninja hair + forehead guard band with metal plate (strictly above brows)
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.258)
    hc_z = 1.35 * hs
    for sx, sy, tz, w in (
        (0.0, 0.095, hc_z + 0.285, 0.090),
        (-0.088, 0.080, hc_z + 0.250, 0.076),
        (0.088, 0.080, hc_z + 0.250, 0.076),
        (-0.125, -0.010, hc_z + 0.220, 0.072),
        (0.125, -0.010, hc_z + 0.220, 0.072),
    ):
        body.lock(
            [
                Vector((sx, sy, hc_z + 0.145)),
                Vector((sx * 1.25, sy + 0.055, hc_z + 0.210)),
                Vector((sx * 1.35, sy + 0.115, tz)),
            ],
            width=w,
            thick=0.042,
            center=Vector((0.0, 0.0, hc_z + 0.09)),
            pal="hair",
            samples=2,
            root=0.82,
            tip_pow=1.35,
        )

    # Forehead guard headband (z >= hc_z + 0.095, above brows)
    band_rings = [
        core.ellipse_ring(0.0, 0.008, hc_z + 0.096, 0.172, 0.168, 16),
        core.ellipse_ring(0.0, 0.008, hc_z + 0.138, 0.172, 0.168, 16),
    ]
    body.loft(band_rings, "gi_dk", cap_start="gi_dk", cap_end="gi_dk")
    body.mat_kind = "metal"
    body.box((0.0, -0.162, hc_z + 0.117), 0.104, 0.016, 0.036, "metal")
    body.mat_kind = None

    _add_neck(body, hs)

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "gi_dk",
        "gi",
        "gi_dk",
        open_v=True,
        belt_pal="sash",
        buckle_pal="sash_dk",
        pelvis_pal="gi_dk",
    )

    # Crossed shinobi gi lapels & crimson sash tails
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.010 * side, torso_sec.front_y(0.010, 0.84 * hs) - 0.003, 0.84 * hs)),
                Vector((0.046 * side, torso_sec.front_y(0.046, 0.84 * hs) - 0.003, 0.84 * hs)),
                Vector((0.092 * side, torso_sec.front_y(0.092, 1.09 * hs) - 0.003, 1.09 * hs)),
                Vector((0.056 * side, torso_sec.front_y(0.056, 1.09 * hs) - 0.002, 1.09 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            "gi_hi",
            "gi_dk",
        )
    body.tag = "hips"
    for side, z_end in ((1, 0.56), (-1, 0.60)):
        body.plate(
            [
                Vector((0.080 * side, -0.120, 0.75 * hs)),
                Vector((0.122 * side, -0.110, 0.75 * hs)),
                Vector((0.145 * side, -0.122, z_end * hs)),
                Vector((0.098 * side, -0.130, z_end * hs)),
            ],
            Vector((0.0, 0.012, 0.0)),
            "sash",
            "sash_dk",
        )

    # Lavender scarf collar wrap (upper part tagged 'head' to match head bone near chin) + back scarf tails
    body.tag = "head"
    scarf_rings = [
        core.ellipse_ring(0.0, 0.004, 1.080 * hs, 0.118, 0.106, 14),
        core.ellipse_ring(0.0, 0.004, 1.132 * hs, 0.114, 0.102, 14),
        core.ellipse_ring(0.0, 0.004, 1.168 * hs, 0.102, 0.094, 14),
    ]
    body.loft(scarf_rings, lambda k, _i: "scarf_dk" if k == 0 else "scarf", cap_start="scarf_dk", cap_end="scarf")
    body.tag = "pack"
    for side, dx in ((1, 0.065), (-1, 0.025)):
        body.plate(
            [
                Vector((dx * side - 0.026, 0.108, 1.10 * hs)),
                Vector((dx * side + 0.026, 0.108, 1.10 * hs)),
                Vector((dx * side + 0.042 * side, 0.215, 0.84 * hs)),
                Vector((dx * side - 0.018 * side, 0.215, 0.84 * hs)),
            ],
            Vector((0.0, 0.014, 0.0)),
            "scarf",
            "scarf_dk",
        )

    # Limbs + forearm guards + shin guards + ninja tabi boots
    for side, tag_u, tag_f in ((1, "arm_l", "forearm_l"), (-1, "arm_r", "forearm_r")):
        body.tag = tag_u
        body.sphere((0.184 * side, 0.002, 1.036 * hs), 0.054, 0.056, 0.052, "gi", segs=12, rings=5)
        body.limb(
            [
                ((0.184 * side, 0.002, 1.036 * hs), 0.053, 0.054),
                ((0.212 * side, 0.002, 0.955 * hs), 0.046, 0.048),
                ((0.228 * side, 0.002, 0.875 * hs), 0.042, 0.044),
            ],
            "gi",
            segs=12,
            cap_start="gi",
            cap_end="gi",
        )
        body.tag = tag_f
        body.limb(
            [
                ((0.228 * side, 0.002, 0.875 * hs), 0.040, 0.041),
                ((0.238 * side, -0.010, 0.800 * hs), 0.037, 0.039),
                ((0.244 * side, -0.022, 0.728 * hs), 0.032, 0.034),
            ],
            "gi_dk",
            segs=12,
            cap_start="gi_dk",
            cap_end="gi_dk",
        )
        # Armored forearm guard
        body.limb(
            [
                ((0.235 * side, -0.007, 0.822 * hs), 0.044, 0.046),
                ((0.244 * side, -0.022, 0.726 * hs), 0.039, 0.041),
            ],
            "guard",
            segs=8,
            cap_start="metal",
            cap_end="metal",
        )
        body.limb(
            [
                ((0.244 * side, -0.024, 0.722 * hs), 0.024, 0.026),
                ((0.245 * side, -0.024, 0.706 * hs), 0.021, 0.024),
            ],
            "skin",
            segs=10,
            cap_start="skin",
            cap_end="skin",
        )
        build_npcs._add_sculpted_hand(body, side, (0.245 * side, -0.024, 0.708 * hs), "gi_dk", finger_key="skin")

    cx_leg = 0.098
    for side, tag_l, tag_s, tag_ft in ((1, "leg_l", "shin_l", "foot_l"), (-1, "leg_r", "shin_r", "foot_r")):
        body.tag = tag_l
        body.limb(
            [
                ((0.088 * side, 0.002, 0.680 * hs), 0.074, 0.080),
                ((0.096 * side, -0.004, 0.540 * hs), 0.068, 0.074),
                ((cx_leg * side, -0.002, 0.400 * hs), 0.060, 0.064),
            ],
            "gi",
            segs=12,
            cap_start="gi",
            cap_end="gi",
        )
        body.tag = tag_s
        body.limb(
            [
                ((cx_leg * side, -0.002, 0.400 * hs), 0.058, 0.062),
                ((cx_leg * side, 0.010, 0.305 * hs), 0.057, 0.063),
                ((cx_leg * side, 0.004, 0.165), 0.047, 0.051),
            ],
            "gi_dk",
            segs=12,
            cap_start="gi_dk",
            cap_end="gi_dk",
        )
        # Beveled shin guard plate
        body.plate(
            [
                Vector((cx_leg * side - 0.028, -0.052, 0.215)),
                Vector((cx_leg * side + 0.028, -0.052, 0.215)),
                Vector((cx_leg * side + 0.032, -0.055, 0.365 * hs)),
                Vector((cx_leg * side - 0.032, -0.055, 0.365 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            "guard",
            "metal",
        )
        body.tag = tag_ft
        _add_tabi_boot(body, side, cx_leg * side, "boot", "sole", "scarf_dk")

    core.finalize(body, mat_pal, col, seed=315, jitter=0.022, shade_min=0.76, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("Koga", col, hs)
    return build_npcs.export_npc("koga_joe", arm, target_z=0.80, face_target=head_c)


# --------------------------------------------------------------------------------------
# 6. Sabrina (sabrina_joe, hs=1.00, ~1.60 m)
# --------------------------------------------------------------------------------------
def build_sabrina() -> np.ndarray:
    hs = 1.00
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#1e1b4b",
        "hair_dk": "#0f0d2e",
        "hair_hi": "#312e81",
        "ornament": "#dc2626",
        "ornament_hi": "#f87171",
        "dress": "#b91c1c",
        "dress_dk": "#7f1d1d",
        "blk": "#18181b",
        "collar": "#f8fafc",
        "buckle": "#cbd5e1",
        "psychic": "#c084fc",
        "boot": "#18181b",
        "sole": "#09090b",
    }
    col, mat_pal, head_c, body = _init_leader("Sabrina", pal, hs, seed_face=306)

    # Sleek dark indigo hair + long straight back/side locks + twin red ornaments
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.115, z_top_off=0.258)
    hc_z = 1.35 * hs
    # Sleek back curtain down to upper back (split between head & chest-safe length)
    body.plate(
        [
            Vector((-0.140, 0.105, hc_z + 0.04)),
            Vector((0.140, 0.105, hc_z + 0.04)),
            Vector((0.155, 0.135, 1.05 * hs)),
            Vector((-0.155, 0.135, 1.05 * hs)),
        ],
        Vector((0.0, 0.042, 0.0)),
        "hair_dk",
        "hair",
    )
    for side in (1, -1):
        body.lock(
            [
                Vector((0.155 * side, -0.015, hc_z + 0.100)),
                Vector((0.168 * side, -0.015, hc_z - 0.030)),
                Vector((0.156 * side, 0.010, hc_z - 0.210)),
            ],
            width=0.058,
            thick=0.026,
            center=Vector((0.0, 0.0, hc_z - 0.04)),
            pal="hair",
            samples=3,
            root=0.86,
            tip_pow=1.25,
        )
        # Sleek parted bangs above brows
        body.lock(
            [
                Vector((0.018 * side, -0.105, hc_z + 0.155)),
                Vector((0.075 * side, -0.145, hc_z + 0.125)),
                Vector((0.128 * side, -0.148, hc_z + 0.098)),
            ],
            width=0.048,
            thick=0.018,
            center=Vector((0.0, 0.0, hc_z + 0.07)),
            pal="hair_hi",
            samples=2,
            root=0.84,
            tip_pow=1.3,
        )
        # Twin red hair ornaments
        body.octa((0.146 * side, -0.072, hc_z + 0.138), 0.024, 0.022, 0.026, "ornament")
        body.octa((0.154 * side, -0.078, hc_z + 0.138), 0.012, 0.012, 0.014, "ornament_hi")

    _add_neck(body, hs, r_bot=0.051, r_top=0.044)

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "dress",
        "dress",
        "dress_dk",
        open_v=False,
        belt_pal="blk",
        buckle_pal="buckle",
        pelvis_pal="dress_dk",
    )
    _add_low_collar(body, hs, "collar", "collar", z_bot=1.078, z_top=1.116, rx_bot=0.096, rx_top=0.112)
    # Crisp white collar points & black chest yoke trim
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.010 * side, torso_sec.front_y(0.010, 1.110 * hs) - 0.002, 1.110 * hs)),
                Vector((0.056 * side, torso_sec.front_y(0.056, 1.095 * hs) - 0.002, 1.095 * hs)),
                Vector((0.044 * side, torso_sec.front_y(0.044, 1.052 * hs) - 0.004, 1.052 * hs)),
                Vector((0.006 * side, torso_sec.front_y(0.006, 1.085 * hs) - 0.002, 1.085 * hs)),
            ],
            Vector((0.0, -0.008, 0.0)),
            "collar",
        )
        # Black side-seam tunic accent
        body.box((0.155 * side, 0.002, 0.90 * hs), 0.038, 0.145, 0.24 * hs, "blk")

    # Fitted crimson tunic dress skirt (0.75*hs .. 0.49*hs) with black hem band
    skirt_rings = []
    for rz, s, tag_k in ((0.75 * hs, 1.03, "spine"), (0.62 * hs, 1.16, "hips"), (0.50 * hs, 1.24, "hips")):
        body.tag = tag_k
        skirt_rings.append(core.ellipse_ring(0.0, 0.002, rz, 0.162 * s, 0.120 * s, 16))
    body.loft(skirt_rings, lambda k, _i: "blk" if k == 1 else "dress", cap_start="dress_dk", cap_end="dress_dk")

    # Sleeves + psychic wrist cuffs + tall sleek dark boots
    for side, tag_u, tag_f in ((1, "arm_l", "forearm_l"), (-1, "arm_r", "forearm_r")):
        body.tag = tag_u
        body.sphere((0.180 * side, 0.002, 1.036 * hs), 0.050, 0.052, 0.048, "blk", segs=12, rings=5)
        body.limb(
            [
                ((0.180 * side, 0.002, 1.036 * hs), 0.049, 0.050),
                ((0.210 * side, 0.002, 0.955 * hs), 0.042, 0.044),
                ((0.226 * side, 0.002, 0.875 * hs), 0.038, 0.040),
            ],
            "dress",
            segs=12,
            cap_start="blk",
            cap_end="dress",
        )
        body.tag = tag_f
        body.limb(
            [
                ((0.226 * side, 0.002, 0.875 * hs), 0.038, 0.039),
                ((0.237 * side, -0.010, 0.800 * hs), 0.035, 0.037),
                ((0.244 * side, -0.022, 0.728 * hs), 0.030, 0.032),
            ],
            "dress",
            segs=12,
            cap_start="dress",
            cap_end="dress_dk",
        )
        # Psychic wrist cuffs (crisp white/black + glowing psychic violet band)
        body.limb(
            [
                ((0.242 * side, -0.019, 0.750 * hs), 0.038, 0.040),
                ((0.244 * side, -0.022, 0.732 * hs), 0.039, 0.041),
            ],
            "collar",
            segs=12,
            cap_start="collar",
            cap_end="collar",
        )
        body.limb(
            [
                ((0.244 * side, -0.022, 0.732 * hs), 0.036, 0.038),
                ((0.245 * side, -0.024, 0.714 * hs), 0.036, 0.038),
            ],
            "psychic",
            segs=12,
            cap_start="psychic",
            cap_end="psychic",
        )
        body.limb(
            [
                ((0.244 * side, -0.024, 0.716 * hs), 0.022, 0.024),
                ((0.245 * side, -0.024, 0.704 * hs), 0.020, 0.022),
            ],
            "skin",
            segs=10,
            cap_start="skin",
            cap_end="skin",
        )
        build_npcs._add_sculpted_hand(body, side, (0.245 * side, -0.024, 0.706 * hs), "skin")

    cx_leg = 0.098
    for side, tag_l, tag_s, tag_ft in ((1, "leg_l", "shin_l", "foot_l"), (-1, "leg_r", "shin_r", "foot_r")):
        body.tag = tag_l
        body.limb(
            [
                ((0.088 * side, 0.002, 0.680 * hs), 0.068, 0.074),
                ((0.096 * side, -0.004, 0.540 * hs), 0.060, 0.066),
                ((cx_leg * side, -0.002, 0.400 * hs), 0.052, 0.056),
            ],
            "skin",
            segs=12,
            cap_start="skin",
            cap_end="skin",
        )
        body.tag = tag_s
        body.limb(
            [
                ((cx_leg * side, -0.002, 0.400 * hs), 0.052, 0.056),
                ((cx_leg * side, 0.008, 0.305 * hs), 0.053, 0.058),
                ((cx_leg * side, 0.004, 0.220), 0.047, 0.051),
            ],
            "skin",
            segs=12,
            cap_start="skin",
            cap_end="boot",
        )
        body.tag = tag_ft
        build_npcs._add_sculpted_footwear(body, side, cx_leg * side, "boot", "sole", "ornament", "boot")

    core.finalize(body, mat_pal, col, seed=316, jitter=0.020, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("Sabrina", col, hs)
    return build_npcs.export_npc("sabrina_joe", arm, target_z=0.80, face_target=head_c)


# --------------------------------------------------------------------------------------
# 7. Blaine (blaine_joe, hs=1.01, ~1.62 m)
# --------------------------------------------------------------------------------------
def build_blaine() -> np.ndarray:
    hs = 1.01
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#cbd5e1",
        "hair_dk": "#94a3b8",
        "hat": "#b45309",
        "hat_dk": "#78350f",
        "hat_band": "#881337",
        "coat": "#f8fafc",
        "coat_dk": "#cbd5e1",
        "vest": "#881337",
        "vest_dk": "#4c0519",
        "shirt": "#ffffff",
        "tie": "#9f1239",
        "pants": "#6b1d2f",
        "pants_dk": "#45101d",
        "shoe": "#292524",
        "sole": "#0c0a09",
        "gold": "#fbbf24",
    }
    col, mat_pal, head_c, body = _init_leader("Blaine", pal, hs, seed_face=307)

    # Bald crown with trimmed grey side/back hair fringe + stylish brimmed explorer hat (face 100% clean)
    body.tag = "head"
    hc_z = 1.35 * hs
    fringe_sec = core.Sec(
        [
            (hc_z - 0.100, 0.055, 0.132, 0.080, 0.128),
            (hc_z - 0.010, 0.032, 0.174, 0.106, 0.162),
            (hc_z + 0.065, 0.022, 0.184, 0.118, 0.176),
            (hc_z + 0.105, 0.018, 0.176, 0.114, 0.170),
        ]
    )
    fringe_rings = [fringe_sec.ring(z, 13, a0=math.radians(-16), a1=math.radians(196)) for z in fringe_sec.z]
    vr_f = [[body.vert(p) for p in r] for r in fringe_rings]
    body.skin(vr_f, lambda k, _i: "hair_dk" if k == 0 else "hair", closed=False)
    body.face(vr_f[0][::-1], "hair_dk")
    for side in (1, -1):
        body.lock(
            [
                Vector((0.156 * side, -0.020, hc_z + 0.095)),
                Vector((0.166 * side, -0.026, hc_z + 0.052)),
                Vector((0.156 * side, -0.018, hc_z + 0.008)),
            ],
            width=0.038,
            thick=0.018,
            center=Vector((0.0, 0.0, hc_z + 0.05)),
            pal="hair",
            samples=2,
            root=0.82,
            tip_pow=1.35,
        )

    # Stylish brimmed explorer/fedora hat cleanly above brows (z >= hc_z + 0.100)
    brim_top, brim_bot = [], []
    for r, rad in ((0, 0.180), (1, 0.244), (2, 0.308)):
        rt, rb = [], []
        for c in range(17):
            ang = -math.pi / 2 + 2 * math.pi * c / 16
            side_curl = 0.018 * (math.cos(ang) ** 2) * (r / 2.0)
            front_lift = 0.014 * max(0.0, -math.sin(ang)) * (r / 2.0)
            zb = hc_z + 0.105 + side_curl + front_lift
            x = rad * math.cos(ang)
            y = 0.010 + rad * 1.05 * math.sin(ang)
            rt.append(Vector((x, y, zb + 0.011)))
            rb.append(Vector((x, y, zb)))
        brim_top.append(rt)
        brim_bot.append(rb)
    body.shell(brim_top, brim_bot, "hat", "hat_dk", "hat_dk")

    crown_rings = [
        core.ellipse_ring(0.0, 0.010, hc_z + 0.112, 0.184, 0.186, 16),
        core.ellipse_ring(0.0, 0.010, hc_z + 0.150, 0.180, 0.182, 16),
        core.ellipse_ring(0.0, 0.010, hc_z + 0.214, 0.146, 0.162, 16),
        core.ellipse_ring(0.0, 0.010, hc_z + 0.248, 0.106, 0.130, 16),
    ]
    body.loft(crown_rings, lambda k, _i: "hat_band" if k == 0 else "hat", cap_start="hat_dk", cap_end="hat_dk")
    body.mat_kind = "metal"
    body.octa((0.158, -0.095, hc_z + 0.132), 0.014, 0.014, 0.020, "gold")
    body.mat_kind = None

    _add_neck(body, hs)

    # White lab coat over burgundy vest + shirt & tie + burgundy pants
    torso_sec = build_npcs.add_torso(
        body,
        hs,
        lambda k: "shirt" if k >= 3 else "vest",
        "coat",
        "coat",
        open_v=True,
        pelvis_pal="pants",
    )
    _add_low_collar(body, hs, "coat", "coat_dk", z_bot=1.058, z_top=1.095)

    body.tag = "chest"
    for side in (1, -1):
        # Shirt collar points
        body.plate(
            [
                Vector((0.012 * side, torso_sec.front_y(0.012, 1.095 * hs) - 0.002, 1.095 * hs)),
                Vector((0.052 * side, torso_sec.front_y(0.052, 1.080 * hs) - 0.002, 1.080 * hs)),
                Vector((0.044 * side, torso_sec.front_y(0.044, 1.045 * hs) - 0.004, 1.045 * hs)),
                Vector((0.008 * side, torso_sec.front_y(0.008, 1.078 * hs) - 0.002, 1.078 * hs)),
            ],
            Vector((0.0, -0.006, 0.0)),
            "shirt",
        )
        # Lab coat notched lapels
        body.plate(
            [
                Vector((0.046 * side, torso_sec.front_y(0.046, 0.98 * hs) - 0.002, 0.98 * hs)),
                Vector((0.090 * side, torso_sec.front_y(0.090, 1.02 * hs) - 0.004, 1.02 * hs)),
                Vector((0.104 * side, torso_sec.front_y(0.104, 1.09 * hs) - 0.003, 1.09 * hs)),
                Vector((0.068 * side, torso_sec.front_y(0.068, 1.09 * hs) - 0.002, 1.09 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            "coat",
            "coat_dk",
        )
        body.plate(
            [
                Vector((0.036 * side, torso_sec.front_y(0.036, 0.80 * hs) - 0.002, 0.80 * hs)),
                Vector((0.066 * side, torso_sec.front_y(0.066, 0.80 * hs) - 0.003, 0.80 * hs)),
                Vector((0.078 * side, torso_sec.front_y(0.078, 0.98 * hs) - 0.003, 0.98 * hs)),
                Vector((0.046 * side, torso_sec.front_y(0.046, 0.98 * hs) - 0.002, 0.98 * hs)),
            ],
            Vector((0.0, -0.011, 0.0)),
            "coat",
            "coat_dk",
        )

    # Tie knot & blade + chest pocket + gold pen
    fy_tk = torso_sec.front_y(0.0, 1.085 * hs) - 0.006
    fy_tb0 = torso_sec.front_y(0.0, 1.075 * hs) - 0.010
    fy_tb1 = torso_sec.front_y(0.0, 0.950 * hs) - 0.005
    body.octa((0.0, fy_tk, 1.085 * hs), 0.017, 0.011, 0.017, "vest_dk")
    body.plate(
        [
            Vector((-0.013, fy_tb0, 1.075 * hs)),
            Vector((0.013, fy_tb0, 1.075 * hs)),
            Vector((0.020, fy_tb1, 0.950 * hs)),
            Vector((0.0, fy_tb1 + 0.002, 0.922 * hs)),
            Vector((-0.020, fy_tb1, 0.950 * hs)),
        ],
        Vector((0.0, 0.008, 0.0)),
        "tie",
        "vest_dk",
    )
    body.plate(
        [
            Vector((0.088, torso_sec.front_y(0.088, 0.91 * hs) - 0.002, 0.91 * hs)),
            Vector((0.138, torso_sec.front_y(0.138, 0.91 * hs) - 0.002, 0.91 * hs)),
            Vector((0.138, torso_sec.front_y(0.138, 0.96 * hs) - 0.002, 0.96 * hs)),
            Vector((0.088, torso_sec.front_y(0.088, 0.96 * hs) - 0.002, 0.96 * hs)),
        ],
        Vector((0.0, -0.009, 0.0)),
        "coat_dk",
    )
    body.mat_kind = "metal"
    body.box((0.112, torso_sec.front_y(0.112, 0.965 * hs) - 0.007, 0.970 * hs), 0.009, 0.009, 0.032, "gold")
    body.mat_kind = None

    _add_jacket_skirt(body, hs, z_top=0.77, z_bot=0.44, pal_out="coat", pal_in="coat_dk", pal_hem="coat_dk", flare=1.22, gap_deg=30.0)

    build_npcs.add_standard_limbs(
        body,
        hs,
        "coat",
        "coat",
        "skin",
        "pants",
        "pants_dk",
        "shoe",
        "sole",
        cuff_pal="coat_dk",
        shoe_accent="vest",
        shoe_style="dress_shoe",
    )

    core.finalize(body, mat_pal, col, seed=317, jitter=0.020, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("Blaine", col, hs)
    return build_npcs.export_npc("blaine_joe", arm, target_z=0.80, face_target=head_c)


# --------------------------------------------------------------------------------------
# 8. Giovanni (giovanni_joe, hs=1.04, ~1.66 m)
# --------------------------------------------------------------------------------------
def build_giovanni() -> np.ndarray:
    hs = 1.04
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#1e1b18",
        "hair_dk": "#0f0d0c",
        "suit": "#334155",
        "suit_dk": "#1e293b",
        "crimson": "#991b1b",
        "rocket_r": "#dc2626",
        "shirt": "#18181b",
        "tie": "#ea580c",
        "tie_dk": "#c2410c",
        "gold": "#fbbf24",
        "pants": "#1e293b",
        "pants_dk": "#0f172a",
        "shoe": "#18181b",
        "sole": "#09090b",
    }
    col, mat_pal, head_c, body = _init_leader("Giovanni", pal, hs, seed_face=308)

    # Slicked-back dark hair + sculpted pompadour ridge (strictly above brows)
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.264)
    hc_z = 1.35 * hs
    for sx, w, th in ((0.0, 0.128, 0.048), (-0.085, 0.068, 0.030), (0.085, 0.068, 0.030)):
        body.lock(
            [
                Vector((sx, -0.102, hc_z + 0.145)),
                Vector((sx * 1.1, -0.015, hc_z + 0.258)),
                Vector((sx * 1.15, 0.092, hc_z + 0.242)),
            ],
            width=w,
            thick=th,
            center=Vector((0.0, 0.01, hc_z + 0.10)),
            pal="hair",
            samples=3,
            root=0.84,
            tip_pow=1.2,
        )
    for side in (1, -1):
        body.lock(
            [
                Vector((0.156 * side, -0.022, hc_z + 0.098)),
                Vector((0.165 * side, -0.028, hc_z + 0.055)),
                Vector((0.156 * side, -0.020, hc_z + 0.010)),
            ],
            width=0.038,
            thick=0.016,
            center=Vector((0.0, 0.0, hc_z + 0.05)),
            pal="hair_dk",
            samples=2,
            root=0.82,
            tip_pow=1.4,
        )

    _add_neck(body, hs, r_bot=0.057, r_top=0.047)

    # Tailored charcoal/crimson double-breasted Team Rocket Boss suit
    torso_sec = build_npcs.add_torso(
        body,
        hs,
        lambda k: "shirt" if k >= 3 else "suit",
        "suit",
        "suit_dk",
        open_v=True,
        pelvis_pal="pants",
    )
    _add_low_collar(body, hs, "suit", "crimson", z_bot=1.075, z_top=1.115)

    body.tag = "chest"
    for side in (1, -1):
        # Black dress shirt collar points
        body.plate(
            [
                Vector((0.012 * side, torso_sec.front_y(0.012, 1.112 * hs) - 0.002, 1.112 * hs)),
                Vector((0.052 * side, torso_sec.front_y(0.052, 1.095 * hs) - 0.002, 1.095 * hs)),
                Vector((0.044 * side, torso_sec.front_y(0.044, 1.055 * hs) - 0.004, 1.055 * hs)),
                Vector((0.008 * side, torso_sec.front_y(0.008, 1.090 * hs) - 0.002, 1.090 * hs)),
            ],
            Vector((0.0, -0.006, 0.0)),
            "shirt",
        )
        # Double-breasted peaked suit lapels with crimson piping
        body.plate(
            [
                Vector((0.036 * side, torso_sec.front_y(0.036, 0.96 * hs) - 0.002, 0.96 * hs)),
                Vector((0.092 * side, torso_sec.front_y(0.092, 1.02 * hs) - 0.004, 1.02 * hs)),
                Vector((0.106 * side, torso_sec.front_y(0.106, 1.09 * hs) - 0.003, 1.09 * hs)),
                Vector((0.064 * side, torso_sec.front_y(0.064, 1.09 * hs) - 0.002, 1.09 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            "suit_dk",
            "crimson",
        )
        # Double-breasted gold suit buttons (two columns)
        body.mat_kind = "metal"
        for bz in (0.78, 0.85, 0.92):
            bx = 0.050 * side
            body.octa((bx, torso_sec.front_y(bx, bz * hs) - 0.010, bz * hs), 0.010, 0.008, 0.010, "gold")
        body.mat_kind = None

    # Orange/red tie knot & blade
    fy_tk = torso_sec.front_y(0.0, 1.085 * hs) - 0.006
    fy_tb0 = torso_sec.front_y(0.0, 1.075 * hs) - 0.010
    fy_tb1 = torso_sec.front_y(0.0, 0.955 * hs) - 0.005
    body.octa((0.0, fy_tk, 1.085 * hs), 0.018, 0.012, 0.018, "tie_dk")
    body.plate(
        [
            Vector((-0.014, fy_tb0, 1.075 * hs)),
            Vector((0.014, fy_tb0, 1.075 * hs)),
            Vector((0.022, fy_tb1, 0.955 * hs)),
            Vector((0.0, fy_tb1 + 0.002, 0.928 * hs)),
            Vector((-0.022, fy_tb1, 0.955 * hs)),
        ],
        Vector((0.0, 0.008, 0.0)),
        "tie",
        "tie_dk",
    )

    # Red Team Rocket 'R'-crest chest badge on left chest (+X)
    rx_b, rz_b = 0.108, 0.985 * hs
    ry_b = torso_sec.front_y(rx_b, rz_b) - 0.010
    # Dark badge backing + crisp geometric red 'R' (vertical bar, top loop, diagonal leg)
    body.box((rx_b, ry_b, rz_b), 0.050, 0.010, 0.060, "shirt")
    body.box((rx_b - 0.013, ry_b - 0.006, rz_b), 0.010, 0.009, 0.044, "rocket_r")
    body.box((rx_b + 0.002, ry_b - 0.006, rz_b + 0.016), 0.024, 0.009, 0.010, "rocket_r")
    body.box((rx_b + 0.011, ry_b - 0.006, rz_b + 0.009), 0.010, 0.009, 0.018, "rocket_r")
    body.box((rx_b + 0.002, ry_b - 0.006, rz_b + 0.001), 0.024, 0.009, 0.009, "rocket_r")
    body.box((rx_b + 0.005, ry_b - 0.006, rz_b - 0.011), 0.010, 0.009, 0.026, "rocket_r", rot_euler=(0.0, 0.42, 0.0))

    # Structured charcoal suit jacket skirt with crimson lining/trim
    _add_jacket_skirt(body, hs, z_top=0.76, z_bot=0.56, pal_out="suit", pal_in="crimson", pal_hem="crimson", flare=1.15, gap_deg=14.0)

    build_npcs.add_standard_limbs(
        body,
        hs,
        "suit",
        "suit",
        "skin",
        "pants",
        "pants_dk",
        "shoe",
        "sole",
        cuff_pal="crimson",
        shoe_accent="crimson",
        shoe_style="dress_shoe",
    )

    core.finalize(body, mat_pal, col, seed=318, jitter=0.020, shade_min=0.76, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("Giovanni", col, hs)
    return build_npcs.export_npc("giovanni_joe", arm, target_z=0.81, face_target=head_c)


def main():
    os.makedirs(core.PREVIEW_DIR, exist_ok=True)
    os.makedirs(build_npcs.NPCS_OUT_DIR, exist_ok=True)
    rows = [
        build_brock(),
        build_misty(),
        build_lt_surge(),
        build_erika(),
        build_koga(),
        build_sabrina(),
        build_blaine(),
        build_giovanni(),
    ]
    sheet = np.vstack(rows)
    out_sheet = os.path.join(core.PREVIEW_DIR, "npcs_leaders_sheet.png")
    core._save_png(sheet, out_sheet)
    print(f"All 8 Kanto Gym Leader NPCs built and previewed successfully -> {out_sheet}")


if __name__ == "__main__":
    main()
