"""Build and export 11 sculpted low-poly rigged Kanto Trainer Class NPCs in Blender 5.1.

Outputs:
  - models/blend/<id>.blend
  - public/models/npcs/<id>.glb
  - models/previews/npcs_trainers_sheet.png

Trainer Classes (~1.52-1.65 m, grounded at Z = 0, facing -Y, 4 NLA clips: Idle, Walk, Talk, Challenge):
  1. rocket_grunt     (Team Rocket peaked cap, black uniform, crimson 'R'-crest chest plate, gloves, tall boots)
  2. bug_catcher      (wide-brim straw sun hat with green band, sky/teal camp shirt, khaki shorts, pack, trail sneakers)
  3. lass_joe         (chestnut hair + side clips, sailor-collar blouse + red ribbon, pleated skirt/shorts, loafers)
  4. hiker_joe        (knit beanie, red/orange flannel, brown suspenders, utility pack, denim, hiking boots)
  5. biker_joe        (spiky pompadour, forehead sunglasses above brows, studded leather vest, jeans, moto boots)
  6. swimmer_joe      (forehead swim goggles above brows, sporty swim vest/bare chest, swim trunks, flip-flop sandals)
  7. channeler_joe    (dark flowing hair, white shrine headband, prayer beads, purple/white kimono robe, sandals)
  8. blackbelt_joe    (crimson martial headband, sleeveless white karate gi, black belt sash, rolled pants, martial boots)
  9. burglar_joe      (dark knit cap hood clear of face, striped charcoal sweater, utility vest, loot pack, sneakers)
 10. super_nerd       (parted hair, sleek glasses clear of face, polo/vest + pocket protector, high slacks, loafers)
 11. cooltrainer_joe  (spiked dark hair, crimson/black track jacket + white/gold stripes, fingerless gloves, boots)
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
# Shared sculpting helpers for trainer accessories & anatomical grounding
# --------------------------------------------------------------------------------------
def _init_trainer(
    npc_prefix: str,
    pal: dict[str, str],
    hs: float,
    seed: int,
    head_dz: float = 0.0,
):
    """Initialize scene, face mesh, and body Part with split-bone neck for 0% bone mismatch."""
    col = core.reset_scene_state(pal, build_npcs.HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials(f"Mat_{npc_prefix}")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, f"Mat_{npc_prefix}Face")

    head_c = (0.0, 0.0, 1.35 * hs + head_dz)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part(
        f"{npc_prefix}_Head", head_c, head_s, include_ears=True, bone_tag="head"
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=seed,
        uv_fn=uv_fn,
        jitter=0.012,
        shade_min=0.86,
        base_override="#ffffff",
    )

    body = core.Part(f"{npc_prefix}_Body")
    # Split neck across the Head pivot (1.12 * hs) so lower jaw/chin never mismatch to Chest
    body.tag = "chest"
    body.limb(
        [((0.0, 0.0, 1.075 * hs), 0.055, 0.051), ((0.0, 0.0, 1.108 * hs), 0.052, 0.048)],
        "skin",
        segs=10,
        cap_start="skin",
    )
    body.tag = "head"
    body.limb(
        [
            ((0.0, 0.0, 1.108 * hs), 0.052, 0.048),
            ((0.0, 0.0, 1.155 * hs + head_dz * 0.5), 0.048, 0.045),
            ((0.0, 0.0, 1.202 * hs + head_dz), 0.046, 0.043),
        ],
        "skin",
        segs=10,
        cap_end="skin",
    )
    return col, mat_pal, head_c, body


def _add_sideburns(body: core.Part, hs: float, pal: str = "hair", z_bot: float = 1.360) -> None:
    body.tag = "head"
    for side in (1, -1):
        body.lock(
            [
                Vector((0.155 * side, -0.020, 1.450 * hs)),
                Vector((0.163 * side, -0.026, 1.408 * hs)),
                Vector((0.156 * side, -0.020, z_bot * hs)),
            ],
            width=0.036,
            thick=0.016,
            center=Vector((0.0, 0.0, 1.40 * hs)),
            pal=pal,
            samples=2,
            root=0.80,
            tip_pow=1.4,
        )


def _add_peaked_cap(
    body: core.Part,
    hs: float,
    cap_pal: str,
    cap_dk: str,
    trim_pal: str,
    visor_pal: str,
    badge_pal: str | None = None,
) -> None:
    """Build a sculpted peaked cap cleanly above Joe's brows (z >= 1.452 * hs)."""
    body.tag = "head"
    cap_sec = core.Sec(
        [
            (1.452 * hs, 0.012, 0.184, 0.160, 0.194),
            (1.505 * hs, 0.012, 0.190, 0.166, 0.200),
            (1.568 * hs, 0.012, 0.180, 0.158, 0.190),
            (1.622 * hs, 0.012, 0.146, 0.130, 0.154),
            (1.662 * hs, 0.012, 0.082, 0.074, 0.088),
        ],
        pf=0.90,
        pb=0.96,
    )
    cap_rings = [cap_sec.ring(z, 16) for z in cap_sec.z]
    body.loft(
        cap_rings,
        lambda k, _i: trim_pal if k == 0 else cap_pal,
        cap_start=cap_dk,
        cap_end=cap_pal,
    )
    body.sphere((0.0, 0.012, 1.665 * hs), 0.018, 0.018, 0.009, trim_pal, segs=8, rings=4)
    if badge_pal:
        body.octa((0.0, -0.158, 1.505 * hs), 0.024, 0.012, 0.024, badge_pal)

    v_top, v_bot = [], []
    for r in range(3):
        t = r / 2.0
        rt, rb = [], []
        for c in range(9):
            u = -1.0 + 2.0 * c / 8
            ang = u * math.radians(65)
            reach = 0.150 + 0.138 * t * (1.0 - 0.16 * u * u)
            x = math.sin(ang) * reach * (1.0 - 0.12 * t)
            y = 0.012 - math.cos(ang) * reach
            arch_z = 1.466 * hs - 0.014 * (u * u) + 0.008 * t
            thick = 0.013 - 0.004 * t
            rt.append(Vector((x, y, arch_z + thick)))
            rb.append(Vector((x, y, arch_z)))
        v_top.append(rt)
        v_bot.append(rb)
    body.shell(v_top, v_bot, visor_pal, cap_dk, cap_dk)


def _add_headband(
    body: core.Part,
    hs: float,
    band_pal: str,
    band_dk: str,
    z_bot: float | None = None,
    z_top: float | None = None,
    tail_side: float = 1.0,
) -> None:
    """Wrap a closed-thickness headband strictly above Joe's brows (z >= 1.418 * hs)."""
    body.tag = "head"
    zb = z_bot if z_bot is not None else (1.35 * hs + 0.068)
    zt = z_top if z_top is not None else (1.35 * hs + 0.104)
    out_grid, in_grid = [], []
    for rz, rx, ry in ((zb, 0.178, 0.172), (zt, 0.175, 0.169)):
        ro, ri = [], []
        for i in range(17):
            ang = -math.pi / 2 + 2 * math.pi * i / 16
            x = math.cos(ang) * rx
            y = 0.008 + math.sin(ang) * ry
            ro.append(Vector((x, y, rz)))
            ri.append(Vector((x * 0.90, 0.008 + (y - 0.008) * 0.90, rz)))
        out_grid.append(ro)
        in_grid.append(ri)
    body.shell(out_grid, in_grid, band_pal, band_dk, band_dk)

    # Rear knot + twin trailing ribbons
    kx = 0.024 * tail_side
    ky = 0.184
    kz = (zb + zt) * 0.5
    body.octa((kx, ky, kz), 0.022, 0.018, 0.020, band_dk)
    for off_x, drop_z in ((-0.028, 0.125), (0.028, 0.105)):
        body.cone(
            (kx + off_x * 0.3, ky + 0.006, kz - 0.006),
            (kx + off_x * 1.4, ky + 0.055, kz - drop_z),
            0.016,
            band_pal,
            segs=4,
        )


def _add_dress_collar(
    body: core.Part,
    hs: float,
    collar_pal: str,
    collar_in: str,
    z_bot: float = 1.084,
    z_top: float = 1.108,
) -> None:
    """Short sculpted collar kept at or below Head pivot so neck/head weighting stays clean."""
    body.tag = "chest"
    c_out, c_in = [], []
    for rz, rx, ry in ((z_bot * hs, 0.098, 0.086), (z_top * hs, 0.112, 0.096)):
        ro, ri = [], []
        for s_i in range(9):
            ang = math.radians(-48 + 276 * s_i / 8)
            ro.append(Vector((math.cos(ang) * rx, 0.008 + math.sin(ang) * ry, rz)))
            ri.append(Vector((math.cos(ang) * (rx - 0.015), 0.008 + math.sin(ang) * (ry - 0.013), rz)))
        c_out.append(ro)
        c_in.append(ri)
    body.shell(c_out, c_in, collar_pal, collar_in, collar_pal)


def _add_bare_sandal_legs(
    body: core.Part,
    hs: float,
    skin_key: str,
    shorts_pal: str | None,
    sole_pal: str,
    strap_pal: str,
    sock_pal: str | None = None,
    pants_pal: str | None = None,
) -> None:
    """Build legs with bare feet / sandals (flip-flops or zori/tabi sandals) grounded at Z = 0."""
    cx_leg = 0.098
    for side, tag_l, tag_s, tag_ft in ((1, "leg_l", "shin_l", "foot_l"), (-1, "leg_r", "shin_r", "foot_r")):
        body.tag = tag_l
        if shorts_pal:
            body.limb(
                [
                    ((0.088 * side, 0.002, 0.680 * hs), 0.074, 0.080),
                    ((0.096 * side, -0.004, 0.550 * hs), 0.070, 0.075),
                    ((cx_leg * side, -0.002, 0.430 * hs), 0.066, 0.070),
                ],
                shorts_pal,
                segs=12,
                cap_start=shorts_pal,
                cap_end=shorts_pal,
            )
            body.limb(
                [
                    ((0.097 * side, -0.002, 0.452 * hs), 0.071, 0.075),
                    ((cx_leg * side, -0.002, 0.422 * hs), 0.070, 0.074),
                ],
                shorts_pal,
                segs=12,
                cap_start=shorts_pal,
                cap_end=skin_key,
            )
            body.limb(
                [
                    ((cx_leg * side, -0.002, 0.430 * hs), 0.054, 0.058),
                    ((cx_leg * side, -0.002, 0.395 * hs), 0.052, 0.056),
                ],
                skin_key,
                segs=12,
                cap_start=skin_key,
                cap_end=skin_key,
            )
            body.tag = tag_s
            body.limb(
                [
                    ((cx_leg * side, -0.002, 0.395 * hs), 0.052, 0.056),
                    ((cx_leg * side, 0.008, 0.295 * hs), 0.054, 0.059),
                    ((cx_leg * side, 0.004, 0.080), 0.041, 0.044),
                ],
                skin_key,
                segs=12,
                cap_start=skin_key,
                cap_end=skin_key,
            )
        else:
            tp = pants_pal or skin_key
            body.limb(
                [
                    ((0.088 * side, 0.002, 0.680 * hs), 0.074, 0.080),
                    ((0.096 * side, -0.004, 0.540 * hs), 0.068, 0.074),
                    ((cx_leg * side, -0.002, 0.400 * hs), 0.060, 0.064),
                ],
                tp,
                segs=12,
                cap_start=tp,
                cap_end=tp,
            )
            body.tag = tag_s
            body.limb(
                [
                    ((cx_leg * side, -0.002, 0.400 * hs), 0.059, 0.063),
                    ((cx_leg * side, 0.010, 0.305 * hs), 0.058, 0.065),
                    ((cx_leg * side, 0.004, 0.140), 0.049, 0.053),
                ],
                tp,
                segs=12,
                cap_start=tp,
                cap_end=skin_key,
            )
            ankle_pal = sock_pal or skin_key
            body.limb(
                [
                    ((cx_leg * side, 0.004, 0.148), 0.043, 0.046),
                    ((cx_leg * side, 0.004, 0.075), 0.040, 0.044),
                ],
                ankle_pal,
                segs=12,
                cap_start=ankle_pal,
                cap_end=ankle_pal,
            )

        # Sandal sole grounded at Z = 0.000 .. 0.022 + bare/tabi foot + Y-thong straps
        body.tag = tag_ft
        cx = cx_leg * side
        sole_rings = [
            build_npcs._footprint_ring(cx, side, 0.000, sx=0.98, sy=0.98),
            build_npcs._footprint_ring(cx, side, 0.012, sx=1.03, sy=1.01, toe_z=0.002),
            build_npcs._footprint_ring(cx, side, 0.022, sx=1.00, sy=0.99, toe_z=0.003),
        ]
        body.loft(sole_rings, sole_pal, cap_start=sole_pal, cap_end=sole_pal)

        foot_pal = sock_pal or skin_key
        f_r0 = build_npcs._footprint_ring(cx, side, 0.022, sx=0.88, sy=0.92, toe_z=0.002)
        f_r1 = [
            Vector((cx, -0.118, 0.040)),
            Vector((cx + 0.024 * side, -0.106, 0.040)),
            Vector((cx + 0.038 * side, -0.074, 0.046)),
            Vector((cx + 0.038 * side, -0.028, 0.064)),
            Vector((cx + 0.036 * side, 0.012, 0.066)),
            Vector((cx + 0.032 * side, 0.042, 0.064)),
            Vector((cx, 0.052, 0.064)),
            Vector((cx - 0.032 * side, 0.042, 0.064)),
            Vector((cx - 0.036 * side, 0.012, 0.066)),
            Vector((cx - 0.038 * side, -0.028, 0.064)),
            Vector((cx - 0.038 * side, -0.074, 0.046)),
            Vector((cx - 0.024 * side, -0.106, 0.040)),
        ]
        if side < 0:
            f_r1 = [f_r1[0], *f_r1[:0:-1]]
        f_r2 = core.ellipse_ring(cx, 0.004, 0.082, 0.039, 0.045, 12)
        body.loft([f_r0, f_r1, f_r2], foot_pal, cap_end=foot_pal)

        # Raised V-straps across forefoot
        toe_anchor = Vector((cx - 0.010 * side, -0.095, 0.048))
        for side_x in (0.038, -0.038):
            body.limb(
                [
                    (toe_anchor, 0.006, 0.006),
                    ((cx + side_x * 0.55 * side, -0.048, 0.068), 0.007, 0.007),
                    ((cx + side_x * side, -0.014, 0.036), 0.006, 0.006),
                ],
                strap_pal,
                segs=5,
                cap_start=strap_pal,
                cap_end=strap_pal,
            )


def _add_bare_arms(
    body: core.Part,
    hs: float,
    skin_key: str,
    shoulder_pal: str,
    sleeve_bot: str,
    cuff_pal: str,
    hand_key: str | None = None,
    finger_key: str | None = None,
    short_sleeve: bool = True,
) -> None:
    """Build standard arms with explicit shoulder palette (supports bare shoulders cleanly)."""
    hand = hand_key or skin_key
    for side, tag_u, tag_f in ((1, "arm_l", "forearm_l"), (-1, "arm_r", "forearm_r")):
        body.tag = tag_u
        body.sphere((0.184 * side, 0.002, 1.036 * hs), 0.054, 0.056, 0.052, shoulder_pal, segs=12, rings=5)
        body.limb(
            [
                ((0.184 * side, 0.002, 1.036 * hs), 0.053, 0.054),
                ((0.212 * side, 0.002, 0.955 * hs), 0.046, 0.048),
                ((0.228 * side, 0.002, 0.875 * hs), 0.042, 0.044),
            ],
            shoulder_pal,
            segs=12,
            cap_start=shoulder_pal,
            cap_end=shoulder_pal,
        )
        if short_sleeve and shoulder_pal != skin_key and sleeve_bot == skin_key:
            body.limb(
                [
                    ((0.223 * side, 0.002, 0.895 * hs), 0.047, 0.049),
                    ((0.228 * side, 0.002, 0.872 * hs), 0.046, 0.048),
                ],
                cuff_pal,
                segs=12,
                cap_start=cuff_pal,
                cap_end=skin_key,
            )

        body.tag = tag_f
        body.limb(
            [
                ((0.228 * side, 0.002, 0.875 * hs), 0.042, 0.043),
                ((0.238 * side, -0.010, 0.800 * hs), 0.039, 0.041),
                ((0.244 * side, -0.022, 0.728 * hs), 0.034, 0.035),
            ],
            sleeve_bot,
            segs=12,
            cap_start=sleeve_bot,
            cap_end=sleeve_bot,
        )
        if cuff_pal != skin_key and (not short_sleeve or sleeve_bot != skin_key):
            body.limb(
                [
                    ((0.243 * side, -0.021, 0.738 * hs), 0.040, 0.041),
                    ((0.245 * side, -0.025, 0.715 * hs), 0.039, 0.040),
                ],
                cuff_pal,
                segs=12,
                cap_start=cuff_pal,
                cap_end=sleeve_bot,
            )
        body.limb(
            [
                ((0.244 * side, -0.024, 0.722 * hs), 0.024, 0.026),
                ((0.245 * side, -0.024, 0.706 * hs), 0.021, 0.024),
            ],
            hand,
            segs=10,
            cap_start=hand,
            cap_end=hand,
        )
        build_npcs._add_sculpted_hand(body, side, (0.245 * side, -0.024, 0.708 * hs), hand, finger_key=finger_key)


def _add_arm_only_legs_standard(
    body: core.Part,
    hs: float,
    skin_key: str,
    pants_top: str,
    pants_bot: str,
    shoe_main: str,
    shoe_sole: str,
    shoe_accent: str | None = None,
    shoe_style: str = "boot",
    shorts: bool = False,
) -> None:
    """Build standard legs/footwear without touching arms (for custom sleeves like kimono)."""
    cx_leg = 0.098
    for side, tag_l, tag_s, tag_ft in ((1, "leg_l", "shin_l", "foot_l"), (-1, "leg_r", "shin_r", "foot_r")):
        body.tag = tag_l
        body.limb(
            [
                ((0.088 * side, 0.002, 0.680 * hs), 0.074, 0.080),
                ((0.096 * side, -0.004, 0.540 * hs), 0.068, 0.074),
                ((cx_leg * side, -0.002, 0.400 * hs), 0.060, 0.064),
            ],
            pants_top,
            segs=12,
            cap_start=pants_top,
            cap_end=pants_top,
        )
        body.tag = tag_s
        body.limb(
            [
                ((cx_leg * side, -0.002, 0.400 * hs), 0.059, 0.063),
                ((cx_leg * side, 0.010, 0.305 * hs), 0.058, 0.065),
                ((cx_leg * side, 0.004, 0.115), 0.047, 0.051),
            ],
            pants_top,
            segs=12,
            cap_start=pants_top,
            cap_end=pants_bot,
        )
        body.tag = tag_ft
        build_npcs._add_sculpted_footwear(body, side, cx_leg * side, shoe_main, shoe_sole, shoe_accent, shoe_style)


# --------------------------------------------------------------------------------------
# 1. Rocket Grunt (~1.60 m): black peaked cap, charcoal hair, black uniform + crimson 'R' chest plate
# --------------------------------------------------------------------------------------
def build_rocket_grunt() -> np.ndarray:
    hs = 1.00
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#27272a",
        "hair_dk": "#18181b",
        "cap": "#18181b",
        "cap_dk": "#09090b",
        "cap_trim": "#3f3f46",
        "uniform": "#18181b",
        "uniform_hi": "#2d323b",
        "crimson": "#dc2626",
        "crimson_dk": "#991b1b",
        "silver": "#cbd5e1",
        "belt": "#111827",
        "glove": "#27272a",
        "pants": "#18181b",
        "pants_dk": "#0f172a",
        "boot": "#1f2937",
        "boot_cuff": "#475569",
        "sole": "#090d16",
    }
    col, mat_pal, head_c, body = _init_trainer("RocketGrunt", pal, hs, seed=301)

    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.255)
    _add_sideburns(body, hs, "hair")
    _add_peaked_cap(body, hs, "cap", "cap_dk", "cap_trim", "cap", badge_pal="crimson")

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "uniform",
        "uniform",
        "uniform",
        open_v=False,
        belt_pal="belt",
        buckle_pal="silver",
        pelvis_pal="pants",
    )
    _add_dress_collar(body, hs, "uniform_hi", "uniform")

    # Sculpted tactical chest plate + bold crimson 'R' emblem
    body.tag = "chest"
    y_stem0 = torso_sec.front_y(-0.042, 0.875 * hs) - 0.006
    y_stem1 = torso_sec.front_y(-0.042, 1.035 * hs) - 0.006
    # Backing dark chest shield
    body.plate(
        [
            Vector((-0.088, torso_sec.front_y(-0.088, 0.855 * hs) - 0.002, 0.855 * hs)),
            Vector((0.088, torso_sec.front_y(0.088, 0.855 * hs) - 0.002, 0.855 * hs)),
            Vector((0.096, torso_sec.front_y(0.096, 1.050 * hs) - 0.002, 1.050 * hs)),
            Vector((-0.096, torso_sec.front_y(-0.096, 1.050 * hs) - 0.002, 1.050 * hs)),
        ],
        Vector((0.0, -0.009, 0.0)),
        "uniform_hi",
        "uniform",
    )
    # R vertical bar (viewer left = -X)
    body.plate(
        [
            Vector((-0.048, y_stem0, 0.878 * hs)),
            Vector((-0.022, y_stem0, 0.878 * hs)),
            Vector((-0.022, y_stem1, 1.030 * hs)),
            Vector((-0.048, y_stem1, 1.030 * hs)),
        ],
        Vector((0.0, -0.012, 0.0)),
        "crimson",
        "crimson_dk",
    )
    # R top bar, right loop bar, mid crossbar, and diagonal leg
    for pts in (
        [
            Vector((-0.024, y_stem1, 1.006 * hs)),
            Vector((0.036, torso_sec.front_y(0.036, 1.006 * hs) - 0.006, 1.006 * hs)),
            Vector((0.024, torso_sec.front_y(0.024, 1.030 * hs) - 0.006, 1.030 * hs)),
            Vector((-0.024, y_stem1, 1.030 * hs)),
        ],
        [
            Vector((0.020, torso_sec.front_y(0.020, 0.962 * hs) - 0.006, 0.962 * hs)),
            Vector((0.044, torso_sec.front_y(0.044, 0.962 * hs) - 0.006, 0.962 * hs)),
            Vector((0.044, torso_sec.front_y(0.044, 1.014 * hs) - 0.006, 1.014 * hs)),
            Vector((0.020, torso_sec.front_y(0.020, 1.014 * hs) - 0.006, 1.014 * hs)),
        ],
        [
            Vector((-0.024, torso_sec.front_y(-0.024, 0.946 * hs) - 0.006, 0.946 * hs)),
            Vector((0.032, torso_sec.front_y(0.032, 0.946 * hs) - 0.006, 0.946 * hs)),
            Vector((0.038, torso_sec.front_y(0.038, 0.970 * hs) - 0.006, 0.970 * hs)),
            Vector((-0.024, torso_sec.front_y(-0.024, 0.970 * hs) - 0.006, 0.970 * hs)),
        ],
        [
            Vector((0.022, torso_sec.front_y(0.022, 0.878 * hs) - 0.006, 0.878 * hs)),
            Vector((0.048, torso_sec.front_y(0.048, 0.878 * hs) - 0.006, 0.878 * hs)),
            Vector((0.012, torso_sec.front_y(0.012, 0.954 * hs) - 0.006, 0.954 * hs)),
            Vector((-0.012, torso_sec.front_y(-0.012, 0.954 * hs) - 0.006, 0.954 * hs)),
        ],
    ):
        body.plate(pts, Vector((0.0, -0.012, 0.0)), "crimson", "crimson_dk")

    # Tactical shoulder guards
    for side in (1, -1):
        body.sphere((0.184 * side, 0.004, 1.045 * hs), 0.058, 0.062, 0.036, "uniform_hi", segs=10, rings=4)

    build_npcs.add_standard_limbs(
        body,
        hs,
        "uniform",
        "uniform",
        "skin",
        "pants",
        "pants_dk",
        "boot",
        "sole",
        hand_key="glove",
        finger_key="glove",
        cuff_pal="glove",
        shoe_accent="boot_cuff",
        shoe_style="boot",
    )

    core.finalize(body, mat_pal, col, seed=311, jitter=0.020, shade_min=0.76, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("RocketGrunt", col, hs)
    return build_npcs.export_npc("rocket_grunt", arm, target_z=0.80, face_target=head_c)


# --------------------------------------------------------------------------------------
# 2. Bug Catcher (~1.52 m): straw sun hat, sky/teal camp shirt, khaki shorts, pack, sneakers
# --------------------------------------------------------------------------------------
def build_bug_catcher() -> np.ndarray:
    hs = 0.95
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#4b3423",
        "hair_dk": "#322115",
        "hat": "#e6c373",
        "hat_dk": "#c7a252",
        "hat_band": "#16a34a",
        "shirt": "#38bdf8",
        "shirt_hi": "#2dd4bf",
        "collar": "#e0f2fe",
        "shorts": "#b89b6a",
        "socks": "#f1f5f9",
        "boot": "#4d7c0f",
        "shoe_acc": "#f59e0b",
        "sole": "#1f2937",
        "pack": "#15803d",
        "pack_dk": "#14532d",
        "buckle": "#eab308",
    }
    head_dz = 0.020
    col, mat_pal, head_c, body = _init_trainer("BugCatcher", pal, hs, seed=302, head_dz=head_dz)

    body.tag = "head"
    hc_z = 1.35 * hs + head_dz
    hair_sec = core.Sec(
        [
            (hc_z - 0.105, 0.055, 0.132, 0.080, 0.128),
            (hc_z - 0.010, 0.032, 0.174, 0.106, 0.162),
            (hc_z + 0.070, 0.020, 0.186, 0.120, 0.180),
            (hc_z + 0.118, 0.010, 0.186, 0.152, 0.186),
            (hc_z + 0.185, 0.010, 0.170, 0.140, 0.172),
            (hc_z + 0.228, 0.012, 0.126, 0.104, 0.130),
        ]
    )
    wrap_rings = [hair_sec.ring(z, 13, a0=math.radians(-16), a1=math.radians(196)) for z in hair_sec.z[:4]]
    vr = [[body.vert(p) for p in r] for r in wrap_rings]
    body.skin(vr, lambda k, _i: "hair_dk" if k == 0 else "hair", closed=False)
    body.face(vr[0][::-1], "hair_dk")
    body.loft([hair_sec.ring(z, 16) for z in hair_sec.z[3:]], "hair", cap_start="hair_dk", cap_end="hair")

    for side in (1, -1):
        body.lock(
            [
                Vector((0.155 * side, -0.020, 1.450 * hs + head_dz)),
                Vector((0.163 * side, -0.026, 1.408 * hs + head_dz)),
                Vector((0.156 * side, -0.020, 1.360 * hs + head_dz)),
            ],
            width=0.036,
            thick=0.016,
            center=Vector((0.0, 0.0, 1.40 * hs + head_dz)),
            pal="hair",
            samples=2,
            root=0.80,
            tip_pow=1.4,
        )

    # Wide-brim straw sun hat cleanly above brows (z >= 1.458 * hs + head_dz)
    brim_top, brim_bot = [], []
    for r, rad in ((0, 0.184), (1, 0.255), (2, 0.336)):
        rt, rb = [], []
        for c in range(17):
            ang = -math.pi / 2 + 2 * math.pi * c / 16
            wave = 0.008 * math.cos(2 * ang) * (r / 2.0)
            front_lift = 0.014 * max(0.0, -math.sin(ang)) * (r / 2.0)
            zb = 1.460 * hs + head_dz + wave + front_lift
            x = rad * math.cos(ang)
            y = 0.010 + rad * math.sin(ang)
            rt.append(Vector((x, y, zb + 0.012)))
            rb.append(Vector((x, y, zb)))
        brim_top.append(rt)
        brim_bot.append(rb)
    body.shell(brim_top, brim_bot, "hat", "hat_dk", "hat_dk")

    crown_rings = [
        core.ellipse_ring(0.0, 0.010, 1.468 * hs + head_dz, 0.188, 0.188, 16),
        core.ellipse_ring(0.0, 0.010, 1.506 * hs + head_dz, 0.184, 0.184, 16),
        core.ellipse_ring(0.0, 0.010, 1.572 * hs + head_dz, 0.162, 0.162, 16),
        core.ellipse_ring(0.0, 0.010, 1.615 * hs + head_dz, 0.128, 0.128, 16),
    ]
    body.loft(crown_rings, lambda k, _i: "hat_band" if k == 0 else "hat", cap_start="hat_dk", cap_end="hat_dk")
    body.octa((0.150, -0.105, 1.488 * hs + head_dz), 0.016, 0.016, 0.022, "buckle")

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "shirt_hi",
        "shirt",
        "shirt",
        open_v=True,
        belt_pal="hat_band",
        buckle_pal="buckle",
        pelvis_pal="shorts",
    )

    # Explorer collar lapels & chest pockets
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.014 * side, torso_sec.front_y(0.014, 1.092 * hs) - 0.002, 1.092 * hs)),
                Vector((0.064 * side, torso_sec.front_y(0.064, 1.076 * hs) - 0.004, 1.076 * hs)),
                Vector((0.048 * side, torso_sec.front_y(0.048, 1.040 * hs) - 0.004, 1.040 * hs)),
                Vector((0.010 * side, torso_sec.front_y(0.010, 1.070 * hs) - 0.002, 1.070 * hs)),
            ],
            Vector((0.0, -0.007, 0.0)),
            "collar",
        )
        body.plate(
            [
                Vector((0.056 * side, torso_sec.front_y(0.056, 0.935 * hs) - 0.002, 0.935 * hs)),
                Vector((0.104 * side, torso_sec.front_y(0.104, 0.935 * hs) - 0.002, 0.935 * hs)),
                Vector((0.104 * side, torso_sec.front_y(0.104, 0.992 * hs) - 0.002, 0.992 * hs)),
                Vector((0.056 * side, torso_sec.front_y(0.056, 0.992 * hs) - 0.002, 0.992 * hs)),
            ],
            Vector((0.0, -0.010, 0.0)),
            "shirt_hi",
        )

    # Backpack + bedroll + over-shoulder straps
    body.tag = "pack"
    pack_sec = core.Sec(
        [
            (0.75 * hs, 0.168, 0.102, 0.060, 0.062),
            (0.85 * hs, 0.176, 0.114, 0.068, 0.070),
            (0.96 * hs, 0.170, 0.106, 0.064, 0.066),
            (1.00 * hs, 0.164, 0.072, 0.046, 0.048),
        ],
        pf=0.82,
        pb=0.82,
    )
    body.loft([pack_sec.ring(z, 10) for z in pack_sec.z], "pack", cap_start="pack_dk", cap_end="pack_dk")
    body.limb(
        [((-0.138, 0.176, 1.018 * hs), 0.044, 0.044), ((0.138, 0.176, 1.018 * hs), 0.044, 0.044)],
        "hat",
        segs=10,
        cap_start="hat_dk",
        cap_end="hat_dk",
    )
    for side in (1, -1):
        build_npcs._add_over_shoulder_strap(
            body, side, torso_sec, hs, pal_strap="pack_dk", pal_buckle="buckle", apron_mode=False
        )

    build_npcs.add_standard_limbs(
        body,
        hs,
        "shirt",
        "skin",
        "skin",
        "shorts",
        "skin",
        "boot",
        "sole",
        cuff_pal="shirt_hi",
        shoe_accent="shoe_acc",
        shoe_style="trail_boot",
        shorts=True,
    )

    core.finalize(body, mat_pal, col, seed=312, jitter=0.022, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("BugCatcher", col, hs)
    return build_npcs.export_npc("bug_catcher", arm, target_z=0.77, face_target=head_c)


# --------------------------------------------------------------------------------------
# 3. Lass Joe (~1.55 m): chestnut hair + side clips, sailor-collar blouse + ribbon, pleated skirt, loafers
# --------------------------------------------------------------------------------------
def build_lass_joe() -> np.ndarray:
    hs = 0.96
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#7c3f26",
        "hair_dk": "#5a2b18",
        "clip": "#f43f5e",
        "blouse": "#f8fafc",
        "navy": "#1e3a8a",
        "navy_dk": "#172554",
        "ribbon": "#e11d48",
        "ribbon_dk": "#9f1239",
        "shorts": "#1e3a8a",
        "socks": "#f8fafc",
        "shoe": "#4a2c18",
        "shoe_acc": "#78350f",
        "sole": "#1f120a",
    }
    col, mat_pal, head_c, body = _init_trainer("LassJoe", pal, hs, seed=303)

    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.125, z_top_off=0.258)
    body.sphere((0.0, 0.080, 1.24 * hs), 0.145, 0.118, 0.108, "hair_dk", segs=10, rings=5)
    for side in (1, -1):
        body.lock(
            [
                Vector((0.152 * side, -0.012, 1.44 * hs)),
                Vector((0.164 * side, -0.012, 1.31 * hs)),
                Vector((0.146 * side, 0.016, 1.15 * hs)),
            ],
            width=0.056,
            thick=0.026,
            center=Vector((0.0, 0.0, 1.30 * hs)),
            pal="hair",
            samples=3,
            root=0.85,
            tip_pow=1.2,
        )
        # Cute brow-skimming side bangs strictly above brows (z >= 1.445 * hs)
        body.lock(
            [
                Vector((0.068 * side, -0.112, 1.485 * hs)),
                Vector((0.112 * side, -0.142, 1.462 * hs)),
                Vector((0.138 * side, -0.148, 1.446 * hs)),
            ],
            width=0.038,
            thick=0.018,
            center=Vector((0.0, 0.0, 1.42 * hs)),
            pal="hair",
            samples=2,
            root=0.80,
            tip_pow=1.4,
        )
        # Cute hair clips at temples
        body.box((0.146 * side, -0.118, 1.466 * hs), 0.032, 0.012, 0.012, "clip", rot_euler=(0.0, 0.0, -0.45 * side))

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "blouse",
        "blouse",
        "blouse",
        open_v=True,
        pelvis_pal="shorts",
    )

    # Preppy sailor-collar shawl (kept at z <= 1.115 * hs) + red neckerchief ribbon
    body.tag = "chest"
    sc_out, sc_in = [], []
    for rz, rx, ry, ang0, ang1 in (
        (1.015 * hs, 0.175, 0.136, 15, 165),
        (1.112 * hs, 0.116, 0.100, -40, 220),
    ):
        ro, ri = [], []
        for s_i in range(9):
            ang = math.radians(ang0 + (ang1 - ang0) * s_i / 8)
            ro.append(Vector((math.cos(ang) * rx, 0.008 + math.sin(ang) * ry, rz)))
            ri.append(Vector((math.cos(ang) * (rx - 0.018), 0.008 + math.sin(ang) * (ry - 0.016), rz)))
        sc_out.append(ro)
        sc_in.append(ri)
    body.shell(sc_out, sc_in, "navy", "navy_dk", "blouse")

    for side in (1, -1):
        body.plate(
            [
                Vector((0.012 * side, torso_sec.front_y(0.012, 1.005 * hs) - 0.002, 1.005 * hs)),
                Vector((0.095 * side, torso_sec.front_y(0.095, 1.075 * hs) - 0.004, 1.075 * hs)),
                Vector((0.068 * side, torso_sec.front_y(0.068, 1.108 * hs) - 0.002, 1.108 * hs)),
                Vector((0.008 * side, torso_sec.front_y(0.008, 1.032 * hs) - 0.002, 1.032 * hs)),
            ],
            Vector((0.0, -0.009, 0.0)),
            "navy",
            "navy_dk",
        )
    # Red neckerchief knot & ribbon tails
    body.octa((0.0, torso_sec.front_y(0.0, 1.015 * hs) - 0.008, 1.015 * hs), 0.022, 0.016, 0.020, "ribbon_dk")
    for side in (1, -1):
        body.cone(
            (0.008 * side, torso_sec.front_y(0.008, 1.005 * hs) - 0.008, 1.005 * hs),
            (0.036 * side, torso_sec.front_y(0.036, 0.905 * hs) - 0.012, 0.905 * hs),
            0.018,
            "ribbon",
            segs=4,
        )

    # Pleated navy skirt over shorts (16-seg flared pleated loft around hips)
    body.tag = "hips"
    pleat_rings = []
    for rz, r_base, amp in ((0.74 * hs, 1.00, 0.002), (0.64 * hs, 1.16, 0.012), (0.52 * hs, 1.32, 0.018)):
        row = []
        for i in range(16):
            ang = -math.pi / 2 + 2 * math.pi * i / 16
            mod = 1.0 + amp * math.cos(8 * ang) / 0.16
            row.append(Vector((0.165 * r_base * mod * math.cos(ang), 0.122 * r_base * mod * math.sin(ang), rz)))
        pleat_rings.append(row)
    body.loft(pleat_rings, lambda k, _i: "navy_dk" if k == 0 else "navy", cap_start="navy_dk", cap_end="navy_dk")

    build_npcs.add_standard_limbs(
        body,
        hs,
        "blouse",
        "skin",
        "skin",
        "shorts",
        "skin",
        "shoe",
        "sole",
        cuff_pal="navy",
        shoe_accent="shoe_acc",
        shoe_style="loafer",
        shorts=True,
    )

    core.finalize(body, mat_pal, col, seed=313, jitter=0.020, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("LassJoe", col, hs)
    return build_npcs.export_npc("lass_joe", arm, target_z=0.78, face_target=head_c)


# --------------------------------------------------------------------------------------
# 4. Hiker Joe (~1.65 m): knit beanie, red/orange flannel, suspenders, utility pack, denim, hiking boots
# --------------------------------------------------------------------------------------
def build_hiker_joe() -> np.ndarray:
    hs = 1.03
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#3d281c",
        "hair_dk": "#261810",
        "beanie": "#c2410c",
        "beanie_rib": "#9a3412",
        "flannel": "#dc2626",
        "flannel_hi": "#ea580c",
        "flannel_dk": "#991b1b",
        "strap": "#5c3a21",
        "buckle": "#d97706",
        "pack": "#78350f",
        "pack_dk": "#451a03",
        "pants": "#1d4ed8",
        "pants_dk": "#1e3a8a",
        "boot": "#6b4226",
        "sole": "#1c1917",
    }
    col, mat_pal, head_c, body = _init_trainer("HikerJoe", pal, hs, seed=304)

    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.254)
    _add_sideburns(body, hs, "hair", z_bot=1.345)

    # Knit beanie cap cleanly above brows (z >= 1.450 * hs)
    beanie_sec = core.Sec(
        [
            (1.450 * hs, 0.010, 0.184, 0.158, 0.194),
            (1.495 * hs, 0.010, 0.190, 0.164, 0.200),
            (1.515 * hs, 0.010, 0.180, 0.154, 0.190),
            (1.578 * hs, 0.012, 0.166, 0.142, 0.176),
            (1.635 * hs, 0.016, 0.122, 0.104, 0.132),
            (1.668 * hs, 0.020, 0.064, 0.056, 0.072),
        ],
        pf=0.88,
        pb=0.96,
    )
    body.loft(
        [beanie_sec.ring(z, 16) for z in beanie_sec.z],
        lambda k, _i: "beanie_rib" if k in (0, 1) else "beanie",
        cap_start="hair",
        cap_end="beanie_rib",
    )
    body.sphere((0.0, 0.020, 1.682 * hs), 0.036, 0.036, 0.032, "beanie_rib", segs=8, rings=4)

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        lambda k: "flannel_hi" if k % 2 == 0 else "flannel_dk",
        "flannel",
        "flannel_dk",
        open_v=False,
        belt_pal="strap",
        buckle_pal="buckle",
        pelvis_pal="pants",
    )
    _add_dress_collar(body, hs, "flannel_dk", "flannel_hi")

    # Flannel chest pockets & plaid accent band
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.052 * side, torso_sec.front_y(0.052, 0.935 * hs) - 0.002, 0.935 * hs)),
                Vector((0.104 * side, torso_sec.front_y(0.104, 0.935 * hs) - 0.002, 0.935 * hs)),
                Vector((0.104 * side, torso_sec.front_y(0.104, 0.992 * hs) - 0.002, 0.992 * hs)),
                Vector((0.052 * side, torso_sec.front_y(0.052, 0.992 * hs) - 0.002, 0.992 * hs)),
            ],
            Vector((0.0, -0.010, 0.0)),
            "flannel_hi",
        )
    # Brown suspenders + utility pack
    for side in (1, -1):
        build_npcs._add_over_shoulder_strap(
            body, side, torso_sec, hs, pal_strap="strap", pal_buckle="buckle", apron_mode=False
        )

    body.tag = "pack"
    pack_sec = core.Sec(
        [
            (0.75 * hs, 0.175, 0.118, 0.068, 0.072),
            (0.86 * hs, 0.184, 0.132, 0.078, 0.082),
            (1.00 * hs, 0.176, 0.122, 0.072, 0.076),
            (1.05 * hs, 0.168, 0.082, 0.052, 0.054),
        ],
        pf=0.82,
        pb=0.82,
    )
    body.loft([pack_sec.ring(z, 10) for z in pack_sec.z], "pack", cap_start="pack_dk", cap_end="pack_dk")
    body.limb(
        [((-0.155, 0.178, 1.072 * hs), 0.050, 0.050), ((0.155, 0.178, 1.072 * hs), 0.050, 0.050)],
        "beanie_rib",
        segs=10,
        cap_start="pack_dk",
        cap_end="pack_dk",
    )

    build_npcs.add_standard_limbs(
        body,
        hs,
        "flannel",
        "flannel_hi",
        "skin",
        "pants",
        "pants_dk",
        "boot",
        "sole",
        cuff_pal="flannel_dk",
        shoe_accent="buckle",
        shoe_style="trail_boot",
    )

    core.finalize(body, mat_pal, col, seed=314, jitter=0.022, shade_min=0.76, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("HikerJoe", col, hs)
    return build_npcs.export_npc("hiker_joe", arm, target_z=0.82, face_target=head_c)


# --------------------------------------------------------------------------------------
# 5. Biker Joe (~1.64 m): pompadour, forehead sunglasses above brows, studded leather vest, jeans, moto boots
# --------------------------------------------------------------------------------------
def build_biker_joe() -> np.ndarray:
    hs = 1.02
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#18181b",
        "hair_hi": "#3f3f46",
        "frame": "#111827",
        "visor_red": "#ef4444",
        "leather": "#18181b",
        "leather_hi": "#27272a",
        "crimson": "#dc2626",
        "silver": "#e2e8f0",
        "shirt": "#f1f5f9",
        "pants": "#1e40af",
        "pants_dk": "#1e3a8a",
        "boot": "#111827",
        "sole": "#090d16",
    }
    col, mat_pal, head_c, body = _init_trainer("BikerJoe", pal, hs, seed=305)

    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair", z_start_off=-0.105, z_top_off=0.264)
    _add_sideburns(body, hs, "hair")
    # Spiky pompadour crest & swept spikes strictly above forehead sunglasses
    for path, w, th, pk in (
        ([Vector((0.0, -0.09, 1.52 * hs)), Vector((0.0, -0.14, 1.63 * hs)), Vector((0.0, -0.02, 1.72 * hs))], 0.115, 0.062, "hair_hi"),
        ([Vector((0.0, -0.01, 1.55 * hs)), Vector((0.0, 0.08, 1.65 * hs)), Vector((0.0, 0.17, 1.71 * hs))], 0.100, 0.052, "hair"),
        ([Vector((0.09, -0.02, 1.52 * hs)), Vector((0.17, 0.02, 1.61 * hs)), Vector((0.24, 0.07, 1.67 * hs))], 0.076, 0.040, "hair_hi"),
        ([Vector((-0.09, -0.02, 1.52 * hs)), Vector((-0.17, 0.02, 1.61 * hs)), Vector((-0.24, 0.07, 1.67 * hs))], 0.076, 0.040, "hair_hi"),
    ):
        body.lock(path, width=w, thick=th, center=Vector((0.0, 0.0, 1.44 * hs)), pal=pk, samples=2, root=0.82, tip_pow=1.3)

    # Forehead sunglasses sitting cleanly ABOVE Joe's brows (z >= 1.35 * hs + 0.072 = 1.449)
    sg_z = 1.35 * hs + 0.088
    sg_y = -0.162
    for side in (1, -1):
        cx = 0.068 * side
        body.box((cx, sg_y, sg_z), 0.092, 0.010, 0.036, "frame")
        body.box((cx, sg_y - 0.004, sg_z), 0.076, 0.008, 0.024, "visor_red")
        body.limb(
            [
                ((0.114 * side, sg_y, sg_z + 0.006), 0.004, 0.004),
                ((0.164 * side, -0.080, sg_z + 0.004), 0.004, 0.004),
                ((0.172 * side, 0.010, sg_z), 0.004, 0.004),
            ],
            "frame",
            segs=4,
            cap_start="frame",
            cap_end="frame",
        )
    body.box((0.0, sg_y, sg_z + 0.006), 0.044, 0.008, 0.008, "frame")

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "shirt",
        "leather",
        "leather",
        open_v=True,
        belt_pal="leather_hi",
        buckle_pal="silver",
        pelvis_pal="pants",
    )
    _add_dress_collar(body, hs, "leather_hi", "leather")

    # Studded leather lapels, shoulder pads, and crimson chest patch
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.042 * side, torso_sec.front_y(0.042, 0.94 * hs) - 0.002, 0.94 * hs)),
                Vector((0.082 * side, torso_sec.front_y(0.082, 0.98 * hs) - 0.004, 0.98 * hs)),
                Vector((0.106 * side, torso_sec.front_y(0.106, 1.09 * hs) - 0.003, 1.09 * hs)),
                Vector((0.066 * side, torso_sec.front_y(0.066, 1.10 * hs) - 0.002, 1.10 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            "leather_hi",
            "leather",
        )
        body.sphere((0.184 * side, 0.004, 1.045 * hs), 0.058, 0.062, 0.036, "leather_hi", segs=10, rings=4)
        body.mat_kind = "metal"
        for sz in (0.98 * hs, 1.03 * hs, 1.08 * hs):
            sx = (0.062 + (sz - 0.98 * hs) * 0.25) * side
            body.octa((sx, torso_sec.front_y(abs(sx), sz) - 0.014, sz), 0.008, 0.008, 0.008, "silver")
        body.mat_kind = None

    # Crimson biker emblem on back
    body.octa((0.0, 0.145, 0.96 * hs), 0.055, 0.016, 0.065, "crimson")

    build_npcs.add_standard_limbs(
        body,
        hs,
        "leather_hi",
        "skin",
        "skin",
        "pants",
        "pants_dk",
        "boot",
        "sole",
        hand_key="leather",
        finger_key="skin",
        cuff_pal="silver",
        shoe_accent="silver",
        shoe_style="boot",
    )

    core.finalize(body, mat_pal, col, seed=315, jitter=0.022, shade_min=0.76, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("BikerJoe", col, hs)
    return build_npcs.export_npc("biker_joe", arm, target_z=0.82, face_target=head_c)


# --------------------------------------------------------------------------------------
# 6. Swimmer Joe (~1.60 m): forehead swim goggles, sporty swim vest/bare chest, blue trunks, sandals
# --------------------------------------------------------------------------------------
def build_swimmer_joe() -> np.ndarray:
    hs = 1.00
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#292524",
        "hair_dk": "#1c1917",
        "goggle_band": "#0284c7",
        "goggle_rim": "#0f172a",
        "visor_cyan": "#38bdf8",
        "vest": "#0ea5e9",
        "vest_navy": "#0f172a",
        "trunks": "#0284c7",
        "trunks_stripe": "#f8fafc",
        "sandal": "#0ea5e9",
        "sole": "#0f172a",
    }
    col, mat_pal, head_c, body = _init_trainer("SwimmerJoe", pal, hs, seed=306)

    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.256)
    _add_sideburns(body, hs, "hair")

    # Forehead swim goggles + elastic band strictly above brows (z >= 1.35 * hs + 0.074)
    gz = 1.35 * hs + 0.090
    g_out, g_in = [], []
    for rz in (gz - 0.014, gz + 0.014):
        ro, ri = [], []
        for i in range(17):
            ang = -math.pi / 2 + 2 * math.pi * i / 16
            x = math.cos(ang) * 0.178
            y = 0.008 + math.sin(ang) * 0.172
            ro.append(Vector((x, y, rz)))
            ri.append(Vector((x * 0.90, 0.008 + (y - 0.008) * 0.90, rz)))
        g_out.append(ro)
        g_in.append(ri)
    body.shell(g_out, g_in, "goggle_band", "goggle_rim", "goggle_rim")

    for side in (1, -1):
        cx = 0.062 * side
        body.loft(
            [
                core.ellipse_ring(cx, -0.152, gz, 0.042, 0.014, 10),
                core.ellipse_ring(cx, -0.172, gz, 0.036, 0.012, 10),
            ],
            "goggle_rim",
            cap_start="goggle_rim",
            cap_end="visor_cyan",
        )
        body.sphere((cx, -0.172, gz), 0.032, 0.010, 0.020, "visor_cyan", segs=8, rings=4)

    # Open sporty cyan/navy swim vest over bare skin chest & bare shoulders/arms
    build_npcs.add_torso(
        body,
        hs,
        "skin",
        "vest",
        "vest_navy",
        open_v=True,
        belt_pal="trunks_stripe",
        pelvis_pal="trunks",
    )

    # Bare arms & shoulders + blue swim trunks + flip-flop sandals
    _add_bare_arms(body, hs, "skin", shoulder_pal="skin", sleeve_bot="skin", cuff_pal="skin")
    _add_bare_sandal_legs(
        body,
        hs,
        "skin",
        shorts_pal="trunks",
        sole_pal="sole",
        strap_pal="sandal",
    )

    core.finalize(body, mat_pal, col, seed=316, jitter=0.020, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("SwimmerJoe", col, hs)
    return build_npcs.export_npc("swimmer_joe", arm, target_z=0.80, face_target=head_c)


# --------------------------------------------------------------------------------------
# 7. Channeler Joe (~1.58 m): dark flowing hair, white shrine headband, prayer beads, purple/white kimono
# --------------------------------------------------------------------------------------
def build_channeler_joe() -> np.ndarray:
    hs = 0.98
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#18181b",
        "hair_dk": "#09090b",
        "headband": "#f8fafc",
        "headband_dk": "#cbd5e1",
        "kimono": "#6b21a8",
        "kimono_hi": "#9333ea",
        "kimono_dk": "#4c1d95",
        "white": "#f8fafc",
        "obi": "#d8b4fe",
        "beads": "#78350f",
        "beads_hi": "#b45309",
        "pants": "#3b0764",
        "socks": "#f8fafc",
        "sandal": "#c084fc",
        "sole": "#4c1d95",
    }
    col, mat_pal, head_c, body = _init_trainer("ChannelerJoe", pal, hs, seed=307)

    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.125, z_top_off=0.258)
    body.sphere((0.0, 0.082, 1.24 * hs), 0.148, 0.120, 0.110, "hair_dk", segs=10, rings=5)
    for side in (1, -1):
        body.lock(
            [
                Vector((0.154 * side, -0.012, 1.44 * hs)),
                Vector((0.166 * side, -0.012, 1.30 * hs)),
                Vector((0.148 * side, 0.016, 1.13 * hs)),
            ],
            width=0.056,
            thick=0.026,
            center=Vector((0.0, 0.0, 1.30 * hs)),
            pal="hair",
            samples=3,
            root=0.85,
            tip_pow=1.2,
        )
    _add_headband(body, hs, "headband", "headband_dk")

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "white",
        "kimono",
        "kimono",
        open_v=True,
        belt_pal="obi",
        pelvis_pal="pants",
    )

    # Crossed kimono lapels + wooden prayer beads necklace
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.010 * side, torso_sec.front_y(0.010, 0.94 * hs) - 0.004, 0.94 * hs)),
                Vector((0.052 * side, torso_sec.front_y(0.052, 0.96 * hs) - 0.006, 0.96 * hs)),
                Vector((0.082 * side, torso_sec.front_y(0.082, 1.095 * hs) - 0.004, 1.095 * hs)),
                Vector((0.045 * side, torso_sec.front_y(0.045, 1.105 * hs) - 0.002, 1.105 * hs)),
            ],
            Vector((0.0, -0.009, 0.0)),
            "white",
            "kimono_hi",
        )
    # Prayer beads arc around upper chest
    for i in range(11):
        u = -1.0 + 2.0 * i / 10
        bx = 0.092 * u
        bz = (1.015 + 0.058 * (u * u)) * hs
        by = torso_sec.front_y(abs(bx), bz) - 0.016
        body.sphere((bx, by, bz), 0.014, 0.014, 0.014, "beads_hi" if i % 2 == 0 else "beads", segs=8, rings=4)

    # Flared kimono lower robe wrap (waist z=0.76*hs down to z=0.40*hs)
    robe_out, robe_in = [], []
    for rz, rad_s, tag_s in (
        (0.76 * hs, 1.04, "spine"),
        (0.62 * hs, 1.16, "hips"),
        (0.42 * hs, 1.28, "hips"),
    ):
        body.tag = tag_s
        ro, ri = [], []
        for s_i in range(11):
            ang = math.radians(-52 + 284 * s_i / 10)
            x = 0.172 * rad_s * math.cos(ang)
            y = 0.005 + 0.126 * rad_s * math.sin(ang)
            ro.append(Vector((x, y, rz)))
            ri.append(Vector((x * 0.92, y * 0.92, rz)))
        robe_out.append(ro)
        robe_in.append(ri)
    body.shell(robe_out, robe_in, "kimono", "kimono_dk", "white")

    # Wide draped kimono sleeves + forearms/hands
    for side, tag_u, tag_f in ((1, "arm_l", "forearm_l"), (-1, "arm_r", "forearm_r")):
        body.tag = tag_u
        body.sphere((0.184 * side, 0.002, 1.036 * hs), 0.056, 0.058, 0.054, "kimono_hi", segs=12, rings=5)
        body.limb(
            [
                ((0.184 * side, 0.002, 1.036 * hs), 0.055, 0.056),
                ((0.214 * side, 0.002, 0.945 * hs), 0.058, 0.068),
                ((0.232 * side, -0.006, 0.855 * hs), 0.064, 0.088),
            ],
            "kimono",
            segs=12,
            cap_start="kimono",
            cap_end="white",
        )
        body.tag = tag_f
        body.limb(
            [
                ((0.228 * side, 0.002, 0.875 * hs), 0.052, 0.068),
                ((0.238 * side, -0.010, 0.790 * hs), 0.048, 0.064),
                ((0.244 * side, -0.022, 0.728 * hs), 0.036, 0.040),
            ],
            "kimono_hi",
            segs=12,
            cap_start="kimono_hi",
            cap_end="white",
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
        build_npcs._add_sculpted_hand(body, side, (0.245 * side, -0.024, 0.708 * hs), "skin")

    _add_bare_sandal_legs(
        body,
        hs,
        "skin",
        shorts_pal=None,
        sole_pal="sole",
        strap_pal="sandal",
        sock_pal="socks",
        pants_pal="pants",
    )

    core.finalize(body, mat_pal, col, seed=317, jitter=0.020, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("ChannelerJoe", col, hs)
    return build_npcs.export_npc("channeler_joe", arm, target_z=0.79, face_target=head_c)


# --------------------------------------------------------------------------------------
# 8. Blackbelt Joe (~1.64 m): crimson headband, sleeveless white gi, black belt sash, martial boots
# --------------------------------------------------------------------------------------
def build_blackbelt_joe() -> np.ndarray:
    hs = 1.03
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#1c1917",
        "hair_dk": "#0c0a09",
        "headband": "#dc2626",
        "headband_dk": "#991b1b",
        "gi": "#f8fafc",
        "gi_dk": "#cbd5e1",
        "belt": "#111827",
        "belt_hi": "#374151",
        "pants": "#f1f5f9",
        "pants_dk": "#cbd5e1",
        "boot": "#1c1917",
        "sole": "#090d16",
    }
    col, mat_pal, head_c, body = _init_trainer("BlackbeltJoe", pal, hs, seed=308)

    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.258)
    _add_sideburns(body, hs, "hair")
    for path, w, th in (
        ([Vector((0.0, -0.02, 1.54 * hs)), Vector((0.0, 0.04, 1.65 * hs)), Vector((0.0, 0.12, 1.72 * hs))], 0.098, 0.050),
        ([Vector((0.09, -0.02, 1.52 * hs)), Vector((0.16, 0.02, 1.61 * hs)), Vector((0.24, 0.06, 1.67 * hs))], 0.076, 0.040),
        ([Vector((-0.09, -0.02, 1.52 * hs)), Vector((-0.16, 0.02, 1.61 * hs)), Vector((-0.24, 0.06, 1.67 * hs))], 0.076, 0.040),
    ):
        body.lock(path, width=w, thick=th, center=Vector((0.0, 0.0, 1.44 * hs)), pal="hair", samples=2, root=0.82, tip_pow=1.3)
    _add_headband(body, hs, "headband", "headband_dk")

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "skin",
        "gi",
        "gi",
        open_v=True,
        belt_pal="belt",
        pelvis_pal="pants",
    )

    # Crossed gi V-lapel & black belt knot with twin dangling sash tails
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.008 * side, torso_sec.front_y(0.008, 0.90 * hs) - 0.004, 0.90 * hs)),
                Vector((0.044 * side, torso_sec.front_y(0.044, 0.92 * hs) - 0.006, 0.92 * hs)),
                Vector((0.078 * side, torso_sec.front_y(0.078, 1.095 * hs) - 0.004, 1.095 * hs)),
                Vector((0.042 * side, torso_sec.front_y(0.042, 1.105 * hs) - 0.002, 1.105 * hs)),
            ],
            Vector((0.0, -0.009, 0.0)),
            "gi_dk",
            "gi",
        )
    body.tag = "spine"
    fy_kb = torso_sec.front_y(0.0, 0.768 * hs) - 0.012
    body.octa((0.0, fy_kb, 0.768 * hs), 0.026, 0.018, 0.024, "belt_hi")
    body.tag = "hips"
    for side in (1, -1):
        body.cone(
            (0.010 * side, fy_kb - 0.002, 0.755 * hs),
            (0.048 * side, fy_kb - 0.020, 0.560 * hs),
            0.020,
            "belt",
            segs=4,
        )

    # Sleeveless bare arms with martial wrist wraps + rolled gi pants + strapped martial boots
    _add_bare_arms(body, hs, "skin", shoulder_pal="skin", sleeve_bot="skin", cuff_pal="gi_dk", short_sleeve=False)
    _add_arm_only_legs_standard(
        body,
        hs,
        "skin",
        "pants",
        "pants_dk",
        "boot",
        "sole",
        shoe_accent="gi_dk",
        shoe_style="trail_boot",
    )

    core.finalize(body, mat_pal, col, seed=318, jitter=0.022, shade_min=0.76, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("BlackbeltJoe", col, hs)
    return build_npcs.export_npc("blackbelt_joe", arm, target_z=0.82, face_target=head_c)


# --------------------------------------------------------------------------------------
# 9. Burglar Joe (~1.59 m): dark knit cap/hood clear of face, striped sweater, utility vest, loot pack
# --------------------------------------------------------------------------------------
def build_burglar_joe() -> np.ndarray:
    hs = 0.99
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hood": "#18181b",
        "hood_dk": "#09090b",
        "sweater": "#4b5563",
        "stripe": "#cbd5e1",
        "vest": "#111827",
        "vest_hi": "#27272a",
        "buckle": "#94a3b8",
        "pack": "#854d0e",
        "pack_dk": "#422006",
        "pants": "#1f2937",
        "pants_dk": "#111827",
        "shoe": "#111827",
        "sole": "#f8fafc",
    }
    col, mat_pal, head_c, body = _init_trainer("BurglarJoe", pal, hs, seed=309)

    body.tag = "head"
    # Knit cap hood/mask wrapping back, sides & crown strictly clear of Joe's front face plane
    build_npcs.add_hair_cap(body, hs, "hood", "hood_dk", z_start_off=-0.120, z_top_off=0.258)
    hood_sec = core.Sec(
        [
            (1.448 * hs, 0.010, 0.184, 0.158, 0.194),
            (1.495 * hs, 0.010, 0.190, 0.164, 0.200),
            (1.520 * hs, 0.010, 0.180, 0.154, 0.190),
            (1.585 * hs, 0.012, 0.164, 0.140, 0.174),
            (1.648 * hs, 0.014, 0.110, 0.095, 0.120),
        ],
        pf=0.88,
        pb=0.96,
    )
    body.loft(
        [hood_sec.ring(z, 16) for z in hood_sec.z],
        lambda k, _i: "hood_dk" if k in (0, 1) else "hood",
        cap_start="hood_dk",
        cap_end="hood",
    )
    # Side balaclava collar framing jaw (strictly outside |x| >= 0.135)
    for side in (1, -1):
        body.lock(
            [
                Vector((0.156 * side, -0.022, 1.445 * hs)),
                Vector((0.164 * side, -0.032, 1.380 * hs)),
                Vector((0.148 * side, -0.024, 1.300 * hs)),
            ],
            width=0.044,
            thick=0.020,
            center=Vector((0.0, 0.0, 1.37 * hs)),
            pal="hood",
            samples=2,
            root=0.85,
            tip_pow=1.2,
        )

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        lambda k: "stripe" if k % 2 == 1 else "sweater",
        "vest",
        "vest",
        open_v=True,
        belt_pal="vest_hi",
        buckle_pal="buckle",
        pelvis_pal="pants",
    )
    _add_dress_collar(body, hs, "hood", "sweater")

    # Utility vest pockets + bulging loot sack backpack
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.056 * side, torso_sec.front_y(0.056, 0.92 * hs) - 0.002, 0.92 * hs)),
                Vector((0.106 * side, torso_sec.front_y(0.106, 0.92 * hs) - 0.002, 0.92 * hs)),
                Vector((0.106 * side, torso_sec.front_y(0.106, 0.99 * hs) - 0.002, 0.99 * hs)),
                Vector((0.056 * side, torso_sec.front_y(0.056, 0.99 * hs) - 0.002, 0.99 * hs)),
            ],
            Vector((0.0, -0.011, 0.0)),
            "vest_hi",
        )
    body.tag = "pack"
    body.sphere((0.0, 0.205, 0.895 * hs), 0.135, 0.105, 0.155, "pack", segs=10, rings=6)
    body.limb(
        [((-0.075, 0.195, 1.030 * hs), 0.022, 0.022), ((0.075, 0.195, 1.030 * hs), 0.022, 0.022)],
        "pack_dk",
        segs=8,
        cap_start="pack_dk",
        cap_end="pack_dk",
    )
    for side in (1, -1):
        build_npcs._add_over_shoulder_strap(
            body, side, torso_sec, hs, pal_strap="pack_dk", pal_buckle="buckle", apron_mode=False
        )

    build_npcs.add_standard_limbs(
        body,
        hs,
        "sweater",
        "stripe",
        "skin",
        "pants",
        "pants_dk",
        "shoe",
        "sole",
        hand_key="hood",
        finger_key="hood",
        cuff_pal="sweater",
        shoe_accent="sole",
        shoe_style="dress_shoe",
    )

    core.finalize(body, mat_pal, col, seed=319, jitter=0.020, shade_min=0.76, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("BurglarJoe", col, hs)
    return build_npcs.export_npc("burglar_joe", arm, target_z=0.79, face_target=head_c)


# --------------------------------------------------------------------------------------
# 10. Super Nerd (~1.58 m): parted hair, sleek glasses, polo/vest + pocket protector, high slacks, loafers
# --------------------------------------------------------------------------------------
def build_super_nerd() -> np.ndarray:
    hs = 0.98
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#3f2e21",
        "hair_dk": "#261b13",
        "frame": "#1e293b",
        "shirt": "#e0f2fe",
        "vest": "#1e3a8a",
        "vest_dk": "#172554",
        "tie": "#dc2626",
        "pocket": "#f8fafc",
        "pen_r": "#ef4444",
        "pen_b": "#2563eb",
        "belt": "#3f2e21",
        "buckle": "#cbd5e1",
        "pants": "#475569",
        "pants_dk": "#334155",
        "shoe": "#4a2c18",
        "shoe_acc": "#78350f",
        "sole": "#1c1917",
    }
    col, mat_pal, head_c, body = _init_trainer("SuperNerd", pal, hs, seed=310)

    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.258)
    _add_sideburns(body, hs, "hair")
    # Neat side-parted hair waves above brows
    for path, w, th in (
        ([Vector((-0.05, -0.11, 1.50 * hs)), Vector((0.02, -0.06, 1.59 * hs)), Vector((0.08, 0.04, 1.61 * hs))], 0.095, 0.042),
        ([Vector((-0.06, -0.11, 1.50 * hs)), Vector((-0.11, -0.05, 1.56 * hs)), Vector((-0.13, 0.04, 1.58 * hs))], 0.072, 0.032),
    ):
        body.lock(path, width=w, thick=th, center=Vector((0.0, 0.0, 1.42 * hs)), pal="hair", samples=2, root=0.82, tip_pow=1.2)

    # Sleek eyeglasses centered on Joe's eyes (same safe clearance as prof_copolla)
    gz = 1.35 * hs + 0.002
    gy = -0.168
    for side in (1, -1):
        cx = 0.076 * side
        body.box((cx, gy, gz + 0.027), 0.088, 0.005, 0.0038, "frame")
        body.box((cx, gy, gz - 0.026), 0.084, 0.005, 0.0036, "frame")
        body.box((cx - 0.042, gy, gz), 0.0038, 0.005, 0.054, "frame")
        body.box((cx + 0.042, gy, gz), 0.0038, 0.005, 0.054, "frame")
        body.limb(
            [
                ((0.118 * side, gy, gz + 0.018), 0.0025, 0.0025),
                ((0.166 * side, -0.090, gz + 0.014), 0.0025, 0.0025),
                ((0.172 * side, -0.005, gz + 0.006), 0.0025, 0.0025),
            ],
            "frame",
            segs=4,
            cap_start="frame",
            cap_end="frame",
        )
    body.box((0.0, gy, gz + 0.014), 0.068, 0.005, 0.0038, "frame")

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "shirt",
        "vest",
        "pants",
        open_v=True,
        belt_pal="belt",
        buckle_pal="buckle",
        pelvis_pal="pants",
    )
    _add_dress_collar(body, hs, "shirt", "vest_dk")

    # High-waisted slacks waistband & red tie & pocket protector with twin pens
    body.tag = "spine"
    body.loft(
        [torso_sec.ring(0.755 * hs, 16, grow=0.009), torso_sec.ring(0.815 * hs, 16, grow=0.009)],
        "pants_dk",
        cap_start="pants_dk",
        cap_end="pants_dk",
    )
    body.tag = "chest"
    fy_tk = torso_sec.front_y(0.0, 1.085 * hs) - 0.006
    fy_tb0 = torso_sec.front_y(0.0, 1.075 * hs) - 0.010
    fy_tb1 = torso_sec.front_y(0.0, 0.945 * hs) - 0.005
    body.octa((0.0, fy_tk, 1.085 * hs), 0.016, 0.010, 0.016, "tie")
    body.plate(
        [
            Vector((-0.012, fy_tb0, 1.075 * hs)),
            Vector((0.012, fy_tb0, 1.075 * hs)),
            Vector((0.018, fy_tb1, 0.945 * hs)),
            Vector((0.0, fy_tb1 + 0.002, 0.920 * hs)),
            Vector((-0.018, fy_tb1, 0.945 * hs)),
        ],
        Vector((0.0, 0.007, 0.0)),
        "tie",
    )
    # Pocket protector & pens on left breast
    fy_p0 = torso_sec.front_y(0.125, 0.925 * hs) - 0.003
    fy_p1 = torso_sec.front_y(0.075, 0.925 * hs) - 0.003
    body.plate(
        [
            Vector((-0.125, fy_p0, 0.925 * hs)),
            Vector((-0.075, fy_p1, 0.925 * hs)),
            Vector((-0.075, torso_sec.front_y(0.075, 0.985 * hs) - 0.003, 0.985 * hs)),
            Vector((-0.125, torso_sec.front_y(0.125, 0.985 * hs) - 0.003, 0.985 * hs)),
        ],
        Vector((0.0, -0.008, 0.0)),
        "pocket",
    )
    for px, p_pal in ((-0.108, "pen_r"), (-0.090, "pen_b")):
        fy_pen = torso_sec.front_y(abs(px), 0.985 * hs) - 0.006
        body.limb(
            [((px, fy_pen, 0.960 * hs), 0.0055, 0.0055), ((px, fy_pen, 1.008 * hs), 0.0055, 0.0055)],
            p_pal,
            segs=6,
            cap_start=p_pal,
            cap_end=p_pal,
        )

    build_npcs.add_standard_limbs(
        body,
        hs,
        "shirt",
        "skin",
        "skin",
        "pants",
        "pants_dk",
        "shoe",
        "sole",
        cuff_pal="vest",
        shoe_accent="shoe_acc",
        shoe_style="loafer",
    )

    core.finalize(body, mat_pal, col, seed=320, jitter=0.020, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("SuperNerd", col, hs)
    return build_npcs.export_npc("super_nerd", arm, target_z=0.79, face_target=head_c)


# --------------------------------------------------------------------------------------
# 11. Cooltrainer Joe (~1.62 m): spiked hair, crimson/black track jacket + white/gold stripes, fingerless gloves
# --------------------------------------------------------------------------------------
def build_cooltrainer_joe() -> np.ndarray:
    hs = 1.01
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#18181b",
        "hair_hi": "#3f3f46",
        "crimson": "#dc2626",
        "crimson_dk": "#991b1b",
        "black": "#18181b",
        "stripe": "#f8fafc",
        "gold": "#facc15",
        "shirt": "#0f172a",
        "glove": "#18181b",
        "pants": "#1e293b",
        "pants_dk": "#0f172a",
        "boot": "#991b1b",
        "sole": "#090d16",
    }
    col, mat_pal, head_c, body = _init_trainer("CooltrainerJoe", pal, hs, seed=311)

    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair", z_start_off=-0.105, z_top_off=0.264)
    _add_sideburns(body, hs, "hair")
    for path, w, th, pk in (
        ([Vector((0.0, -0.02, 1.54 * hs)), Vector((0.02, -0.03, 1.66 * hs)), Vector((0.03, 0.04, 1.75 * hs))], 0.100, 0.052, "hair_hi"),
        ([Vector((0.08, -0.02, 1.52 * hs)), Vector((0.16, -0.02, 1.63 * hs)), Vector((0.24, 0.04, 1.70 * hs))], 0.084, 0.044, "hair_hi"),
        ([Vector((-0.08, -0.02, 1.52 * hs)), Vector((-0.16, -0.02, 1.63 * hs)), Vector((-0.24, 0.04, 1.70 * hs))], 0.084, 0.044, "hair_hi"),
        ([Vector((0.0, 0.08, 1.48 * hs)), Vector((0.0, 0.18, 1.55 * hs)), Vector((0.0, 0.26, 1.60 * hs))], 0.086, 0.044, "hair"),
        ([Vector((-0.075, -0.115, 1.505 * hs)), Vector((-0.105, -0.155, 1.475 * hs)), Vector((-0.125, -0.175, 1.448 * hs))], 0.036, 0.018, "hair"),
        ([Vector((0.075, -0.115, 1.505 * hs)), Vector((0.105, -0.155, 1.475 * hs)), Vector((0.125, -0.175, 1.448 * hs))], 0.036, 0.018, "hair"),
    ):
        body.lock(path, width=w, thick=th, center=Vector((0.0, 0.0, 1.42 * hs)), pal=pk, samples=2, root=0.80, tip_pow=1.3)

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "shirt",
        "crimson",
        "black",
        open_v=True,
        belt_pal="black",
        buckle_pal="gold",
        pelvis_pal="pants",
    )
    _add_dress_collar(body, hs, "black", "crimson_dk")

    # White & gold shoulder stripes + chest ace emblem
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.068 * side, -0.055, 1.092 * hs)),
                Vector((0.176 * side, -0.025, 1.045 * hs)),
                Vector((0.176 * side, 0.025, 1.045 * hs)),
                Vector((0.068 * side, 0.048, 1.092 * hs)),
            ],
            Vector((0.0, 0.0, 0.014)),
            "stripe",
            "gold",
        )
        body.plate(
            [
                Vector((0.044 * side, torso_sec.front_y(0.044, 0.94 * hs) - 0.002, 0.94 * hs)),
                Vector((0.076 * side, torso_sec.front_y(0.076, 0.98 * hs) - 0.004, 0.98 * hs)),
                Vector((0.098 * side, torso_sec.front_y(0.098, 1.09 * hs) - 0.003, 1.09 * hs)),
                Vector((0.062 * side, torso_sec.front_y(0.062, 1.10 * hs) - 0.002, 1.10 * hs)),
            ],
            Vector((0.0, -0.011, 0.0)),
            "black",
            "crimson_dk",
        )
    body.mat_kind = "metal"
    body.octa((0.0, torso_sec.front_y(0.0, 0.975 * hs) - 0.008, 0.975 * hs), 0.022, 0.012, 0.028, "gold")
    body.mat_kind = None

    build_npcs.add_standard_limbs(
        body,
        hs,
        "crimson",
        "black",
        "skin",
        "pants",
        "pants_dk",
        "boot",
        "sole",
        hand_key="glove",
        finger_key="skin",
        cuff_pal="stripe",
        shoe_accent="gold",
        shoe_style="boot",
    )

    core.finalize(body, mat_pal, col, seed=321, jitter=0.022, shade_min=0.76, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("CooltrainerJoe", col, hs)
    return build_npcs.export_npc("cooltrainer_joe", arm, target_z=0.81, face_target=head_c)


def main():
    os.makedirs(core.PREVIEW_DIR, exist_ok=True)
    os.makedirs(build_npcs.NPCS_OUT_DIR, exist_ok=True)
    rows = [
        build_rocket_grunt(),
        build_bug_catcher(),
        build_lass_joe(),
        build_hiker_joe(),
        build_biker_joe(),
        build_swimmer_joe(),
        build_channeler_joe(),
        build_blackbelt_joe(),
        build_burglar_joe(),
        build_super_nerd(),
        build_cooltrainer_joe(),
    ]
    sheet = np.vstack(rows)
    core._save_png(sheet, os.path.join(core.PREVIEW_DIR, "npcs_trainers_sheet.png"))
    print("All 11 trainer NPCs built and previewed successfully.")


if __name__ == "__main__":
    main()
