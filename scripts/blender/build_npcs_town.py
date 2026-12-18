"""Build and export 8 sculpted low-poly rigged town & story NPCs in Blender 5.1.

Outputs:
  - models/blend/<id>.blend
  - public/models/npcs/<id>.glb
  - models/previews/npcs_town_sheet.png

NPCs (~1.58-1.64 m, grounded at Z = 0, facing -Y, 4 NLA clips: Idle, Walk, Talk, Challenge):
  1. nurse_joe     (clinic cap with red cross/Joeball badge, pink smock, white pockets, pink belt, clinic shoes)
  2. mama_joe      (chestnut hair + bun, coral cardigan over cream blouse, pleated skirt, cozy apron, loafers)
  3. daisy_joe     (auburn wavy hair + ribbon headband, lavender/sky vest over collared shirt, pleated skirt, wrist cuff)
  4. bill_joe      (sandy tousled hair + forehead goggles, green utility vest with orange pocket & tech badge, cargo shorts)
  5. mr_fuji       (silver elder hair, silver brows & chin goatee, tan cardigan vest over kimono tunic, wooden clogs)
  6. captain_joe   (white peaked captain's cap with gold anchor, double-breasted navy coat, gold epaulets, dress shoes)
  7. gate_guard    (navy peaked officer cap with silver badge, navy uniform jacket, gold badge & belt, polished boots)
  8. fishing_guru  (wide-brim khaki hat with lure band, multi-pocket olive tackle vest, rolled waders, fishing boots)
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
# Shared setup & garment helpers for town NPCs
# --------------------------------------------------------------------------------------
def _init_npc(
    pal: dict[str, str],
    hs: float,
    seed: int,
    prefix: str,
) -> tuple[object, list, core.Part, tuple[float, float, float]]:
    col = core.reset_scene_state(pal, build_npcs.HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials(f"Mat_{prefix}")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, f"Mat_{prefix}Face")

    head_c = (0.0, 0.0, 1.35 * hs)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part(
        f"{prefix}_Head", head_c, head_s, include_ears=True, bone_tag="head"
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
    body = core.Part(f"{prefix}_Body")
    return col, mat_pal, body, head_c


def _add_neck(body: core.Part, hs: float, pal: str = "skin", r_bot: float = 0.054, r_top: float = 0.045) -> None:
    body.tag = "chest"
    body.limb(
        [((0.0, 0.0, 1.075 * hs), r_bot, r_bot * 0.93), ((0.0, 0.0, 1.095 * hs), r_bot * 0.95, r_bot * 0.89)],
        pal,
        segs=10,
    )
    body.tag = "head"
    body.limb(
        [((0.0, 0.0, 1.092 * hs), r_bot * 0.95, r_bot * 0.89), ((0.0, 0.0, 1.20 * hs), r_top, r_top * 0.95)],
        pal,
        segs=10,
    )


def _add_low_collar(
    body: core.Part,
    hs: float,
    collar_pal: str,
    collar_in_pal: str | None = None,
) -> None:
    """Folded collar sitting neatly on the shoulders (z = 1.058..1.094*hs), clear of chin bone-check."""
    body.tag = "chest"
    c_out, c_in = [], []
    for rz, rx, ry in ((1.058 * hs, 0.106, 0.092), (1.094 * hs, 0.114, 0.096)):
        row_o, row_i = [], []
        for s_i in range(9):
            ang = math.radians(-38 + 256 * s_i / 8)
            row_o.append(Vector((math.cos(ang) * rx, 0.012 + math.sin(ang) * ry, rz)))
            row_i.append(Vector((math.cos(ang) * (rx - 0.016), 0.012 + math.sin(ang) * (ry - 0.014), rz)))
        c_out.append(row_o)
        c_in.append(row_i)
    body.shell(c_out, c_in, collar_pal, collar_in_pal or collar_pal, collar_pal)


def _add_collar_points_and_tie(
    body: core.Part,
    torso_sec: core.Sec,
    hs: float,
    collar_pal: str,
    tie_pal: str,
    tie_dk_pal: str,
    with_tie: bool = True,
) -> None:
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.010 * side, torso_sec.front_y(0.010, 1.088 * hs), 1.088 * hs)),
                Vector((0.052 * side, torso_sec.front_y(0.052, 1.074 * hs) - 0.002, 1.074 * hs)),
                Vector((0.042 * side, torso_sec.front_y(0.042, 1.040 * hs) - 0.004, 1.040 * hs)),
                Vector((0.006 * side, torso_sec.front_y(0.006, 1.074 * hs) - 0.002, 1.074 * hs)),
            ],
            Vector((0.0, -0.006, 0.0)),
            collar_pal,
        )
    if with_tie:
        fy_tk = torso_sec.front_y(0.0, 1.068 * hs) - 0.006
        fy_tb0 = torso_sec.front_y(0.0, 1.060 * hs) - 0.009
        fy_tb1 = torso_sec.front_y(0.0, 0.955 * hs) - 0.004
        body.octa((0.0, fy_tk, 1.068 * hs), 0.015, 0.011, 0.015, tie_dk_pal)
        body.plate(
            [
                Vector((-0.012, fy_tb0, 1.060 * hs)),
                Vector((0.012, fy_tb0, 1.060 * hs)),
                Vector((0.019, fy_tb1, 0.955 * hs)),
                Vector((0.0, fy_tb1 + 0.002, 0.928 * hs)),
                Vector((-0.019, fy_tb1, 0.955 * hs)),
            ],
            Vector((0.0, 0.007, 0.0)),
            tie_pal,
            tie_dk_pal,
        )


def _add_pleated_skirt(
    body: core.Part,
    hs: float,
    z_top: float,
    z_mid: float,
    z_bot: float,
    r_mid: float,
    r_bot: float,
    pleat_amp: float,
    pal_main: str,
    pal_hem: str,
    pal_band: str | None = None,
    pleats: int = 10,
) -> None:
    """Build a flared pleated skirt around waist/hips with closed outward-normal volume."""
    segs = pleats * 2
    if pal_band:
        body.tag = "spine"
        band_rings = [
            core.ellipse_ring(0.0, 0.002, z_top - 0.015 * hs, 0.165, 0.123, segs),
            core.ellipse_ring(0.0, 0.002, z_top + 0.022 * hs, 0.163, 0.122, segs),
        ]
        body.loft(band_rings, pal_band, cap_start=pal_band, cap_end=pal_band)

    rings = []
    for rz, r_base, amp, tag_s in (
        (z_top, 1.00, 0.0, "spine"),
        (z_mid, r_mid, pleat_amp * 0.60, "hips"),
        (z_bot, r_bot, pleat_amp, "hips"),
    ):
        body.tag = tag_s
        row = []
        for i in range(segs):
            ang = -math.pi / 2 + 2 * math.pi * i / segs
            mod = 1.0 + amp * math.cos(pleats * ang) / 0.18
            row.append(Vector((0.166 * r_base * mod * math.cos(ang), 0.124 * r_base * mod * math.sin(ang), rz)))
        rings.append(row)
    body.loft(
        rings,
        lambda k, _i: pal_hem if k == 1 else pal_main,
        cap_start=pal_main,
        cap_end=pal_hem,
    )


def _add_waist_apron(
    body: core.Part,
    torso_sec: core.Sec,
    hs: float,
    pal_apron: str,
    pal_trim: str,
    pal_band: str,
    z_top: float = 0.77,
    z_bot: float = 0.54,
    with_pocket: bool = True,
) -> None:
    """Build a cozy waist apron with tie band and optional front pocket."""
    body.tag = "spine"
    body.loft(
        [torso_sec.ring((z_top - 0.015) * hs, 16, grow=0.010), torso_sec.ring((z_top + 0.018) * hs, 16, grow=0.010)],
        pal_band,
        cap_start=pal_band,
        cap_end=pal_band,
    )
    sk_out, sk_in = [], []
    for rz, rad_s, tag_s in (
        (z_top * hs, 1.06, "spine"),
        ((z_top + z_bot) * 0.5 * hs, 1.15, "hips"),
        (z_bot * hs, 1.24, "hips"),
    ):
        body.tag = tag_s
        ro, ri = [], []
        for s_i in range(9):
            ang = math.radians(-165 + 150 * s_i / 8)
            x = 0.174 * rad_s * math.cos(ang)
            y = 0.126 * rad_s * math.sin(ang)
            ro.append(Vector((x, y - 0.014, rz)))
            ri.append(Vector((x * 0.94, y, rz)))
        sk_out.append(ro)
        sk_in.append(ri)
    body.shell(sk_out, sk_in, pal_apron, pal_trim, pal_trim)

    if with_pocket:
        body.tag = "hips"
        pz0 = (z_bot + 0.07) * hs
        pz1 = (z_bot + 0.16) * hs
        body.plate(
            [
                Vector((-0.068, -0.146, pz0)),
                Vector((0.068, -0.146, pz0)),
                Vector((0.068, -0.142, pz1)),
                Vector((-0.068, -0.142, pz1)),
            ],
            Vector((0.0, -0.010, 0.0)),
            pal_trim,
            pal_apron,
        )


def _add_peaked_cap(
    body: core.Part,
    hs: float,
    crown_pal: str,
    crown_dk_pal: str,
    band_pal: str,
    visor_pal: str,
    visor_in_pal: str,
    badge_pal: str,
    badge_accent: str | None = None,
    brim_trim_pal: str | None = None,
) -> None:
    """Build a structured peaked officer/captain cap cleanly above brows (z >= 1.456*hs)."""
    body.tag = "head"
    cap_sec = core.Sec(
        [
            (1.456 * hs, 0.012, 0.192, 0.168, 0.198),
            (1.496 * hs, 0.012, 0.194, 0.170, 0.200),
            (1.560 * hs, 0.008, 0.214, 0.192, 0.218),
            (1.610 * hs, 0.008, 0.200, 0.178, 0.206),
            (1.644 * hs, 0.010, 0.128, 0.118, 0.135),
        ],
        pf=0.90,
        pb=0.96,
    )
    cap_rings = [cap_sec.ring(z, 16) for z in cap_sec.z]
    body.loft(
        cap_rings,
        lambda k, _i: band_pal if k == 0 else (crown_dk_pal if k == 1 else crown_pal),
        cap_start="hair",
        cap_end=crown_pal,
    )

    # Glossy curved visor cleanly above brows
    v_top, v_bot = [], []
    for r in range(3):
        t = r / 2.0
        rt, rb = [], []
        for c in range(9):
            u = -1.0 + 2.0 * c / 8
            ang = u * math.radians(66)
            reach = 0.150 + 0.132 * t * (1.0 - 0.15 * u * u)
            x = math.sin(ang) * reach * (1.0 - 0.12 * t)
            y = 0.012 - math.cos(ang) * reach
            arch_z = 1.466 * hs - 0.012 * (u * u) + 0.006 * t
            thick = 0.012 - 0.003 * t
            rt.append(Vector((x, y, arch_z + thick)))
            rb.append(Vector((x, y, arch_z)))
        v_top.append(rt)
        v_bot.append(rb)
    body.shell(v_top, v_bot, visor_pal, visor_in_pal, brim_trim_pal or visor_pal)

    # Front chin cord / braid above visor
    if brim_trim_pal:
        cord_pts = []
        for c in range(7):
            u = -1.0 + 2.0 * c / 6
            ang = u * math.radians(58)
            cord_pts.append(((math.sin(ang) * 0.184, 0.012 - math.cos(ang) * 0.162, 1.482 * hs), 0.006, 0.006))
        body.limb(cord_pts, brim_trim_pal, segs=6, cap_start=brim_trim_pal, cap_end=brim_trim_pal)

    # Front cap crest badge
    body.mat_kind = "metal"
    body.octa((0.0, -0.174, 1.540 * hs), 0.032, 0.014, 0.036, badge_pal)
    if badge_accent:
        body.octa((0.0, -0.182, 1.540 * hs), 0.016, 0.010, 0.018, badge_accent)
    body.mat_kind = None


def _add_wide_brim_hat(
    body: core.Part,
    hs: float,
    hat_pal: str,
    hat_dk_pal: str,
    band_pal: str,
    side_curl: float = 0.018,
    crown_h: float = 0.145,
) -> None:
    """Build a sculpted wide-brim hat cleanly above brows (z >= 1.460*hs)."""
    body.tag = "head"
    brim_top, brim_bot = [], []
    for r, rad in ((0, 0.182), (1, 0.252), (2, 0.326)):
        rt, rb = [], []
        for c in range(17):
            ang = -math.pi / 2 + 2 * math.pi * c / 16
            sc = side_curl * (math.cos(ang) ** 2) * (r / 2.0)
            front_lift = 0.012 * max(0.0, -math.sin(ang)) * (r / 2.0)
            zb = 1.462 * hs + sc + front_lift
            x = rad * math.cos(ang)
            y = 0.010 + rad * 1.03 * math.sin(ang)
            rt.append(Vector((x, y, zb + 0.011)))
            rb.append(Vector((x, y, zb)))
        brim_top.append(rt)
        brim_bot.append(rb)
    body.shell(brim_top, brim_bot, hat_pal, hat_dk_pal, hat_dk_pal)

    crown_rings = [
        core.ellipse_ring(0.0, 0.010, 1.468 * hs, 0.194, 0.194, 16),
        core.ellipse_ring(0.0, 0.010, 1.508 * hs, 0.190, 0.190, 16),
        core.ellipse_ring(0.0, 0.010, (1.468 + crown_h * 0.72) * hs, 0.158, 0.166, 16),
        core.ellipse_ring(0.0, 0.010, (1.468 + crown_h) * hs, 0.118, 0.130, 16),
    ]
    body.loft(crown_rings, lambda k, _i: band_pal if k == 0 else hat_pal, cap_end=hat_dk_pal)


def _add_sock_bridge(body: core.Part, hs: float, sock_pal: str = "socks") -> None:
    """Bridge ankle sock down into loafer opening (z=0.152 -> 0.078) when shorts=True with loafers."""
    cx_leg = 0.098
    for side, tag_s in ((1, "shin_l"), (-1, "shin_r")):
        body.tag = tag_s
        body.limb(
            [
                ((cx_leg * side, 0.004, 0.152), 0.047, 0.051),
                ((cx_leg * side, 0.004, 0.078), 0.045, 0.049),
            ],
            sock_pal,
            segs=12,
            cap_start=sock_pal,
            cap_end=sock_pal,
        )


def _add_vest_pockets(
    body: core.Part,
    torso_sec: core.Sec,
    hs: float,
    pocket_l_pal: str,
    pocket_r_pal: str,
    lower_pal: str,
    button_pal: str,
    flap_pal: str | None = None,
) -> None:
    """Add sculpted chest & waist cargo/tackle pockets to a vest front."""
    flp = flap_pal or lower_pal
    body.tag = "chest"
    for side, p_pal in ((1, pocket_l_pal), (-1, pocket_r_pal)):
        body.plate(
            [
                Vector((0.056 * side, torso_sec.front_y(0.056, 0.935 * hs) - 0.002, 0.935 * hs)),
                Vector((0.114 * side, torso_sec.front_y(0.114, 0.935 * hs) - 0.002, 0.935 * hs)),
                Vector((0.114 * side, torso_sec.front_y(0.114, 0.998 * hs) - 0.002, 0.998 * hs)),
                Vector((0.056 * side, torso_sec.front_y(0.056, 0.998 * hs) - 0.002, 0.998 * hs)),
            ],
            Vector((0.0, -0.014, 0.0)),
            p_pal,
            flp,
        )
        body.mat_kind = "metal"
        body.box((0.085 * side, torso_sec.front_y(0.085, 0.985 * hs) - 0.016, 0.985 * hs), 0.012, 0.008, 0.012, button_pal)
        body.mat_kind = None

    body.tag = "spine"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.056 * side, torso_sec.front_y(0.056, 0.785 * hs) - 0.002, 0.785 * hs)),
                Vector((0.120 * side, torso_sec.front_y(0.120, 0.785 * hs) - 0.002, 0.785 * hs)),
                Vector((0.120 * side, torso_sec.front_y(0.120, 0.870 * hs) - 0.002, 0.870 * hs)),
                Vector((0.056 * side, torso_sec.front_y(0.056, 0.870 * hs) - 0.002, 0.870 * hs)),
            ],
            Vector((0.0, -0.016, 0.0)),
            lower_pal,
            flp,
        )
        body.mat_kind = "metal"
        body.box((0.088 * side, torso_sec.front_y(0.088, 0.855 * hs) - 0.018, 0.855 * hs), 0.012, 0.008, 0.012, button_pal)
        body.mat_kind = None


def _add_cardigan_placket_and_buttons(
    body: core.Part,
    torso_sec: core.Sec,
    hs: float,
    placket_pal: str,
    button_pal: str,
    z_bot: float = 0.74,
    z_top: float = 1.07,
) -> None:
    body.tag = "chest"
    for side in (1, -1):
        x_in = 0.024 * side
        x_out = 0.054 * side
        body.plate(
            [
                Vector((x_in, torso_sec.front_y(x_in, z_bot * hs) - 0.002, z_bot * hs)),
                Vector((x_out, torso_sec.front_y(x_out, z_bot * hs) - 0.002, z_bot * hs)),
                Vector((x_out + 0.008 * side, torso_sec.front_y(x_out, z_top * hs) - 0.002, z_top * hs)),
                Vector((x_in + 0.008 * side, torso_sec.front_y(x_in, z_top * hs) - 0.002, z_top * hs)),
            ],
            Vector((0.0, -0.008, 0.0)),
            placket_pal,
        )
    for bz in (0.79, 0.86, 0.93):
        body.tag = "spine" if bz < 0.90 else "chest"
        fy = torso_sec.front_y(0.036, bz * hs) - 0.011
        body.octa((0.036, fy, bz * hs), 0.009, 0.007, 0.009, button_pal)


# --------------------------------------------------------------------------------------
# 1. Nurse Joe (hs 0.98, ~1.58m): Nurse Joy-style cap + red Joeball/cross badge, pink smock, white pockets
# --------------------------------------------------------------------------------------
def build_nurse_joe() -> np.ndarray:
    hs = 0.98
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#f472b6",
        "hair_dk": "#db2777",
        "hair_hi": "#f9a8d4",
        "cap_white": "#f8fafc",
        "cap_trim": "#ec4899",
        "badge_red": "#dc2626",
        "smock": "#f9a8d4",
        "smock_hi": "#fbcfe8",
        "smock_dk": "#ec4899",
        "apron": "#f8fafc",
        "apron_dk": "#e2e8f0",
        "belt": "#db2777",
        "silver": "#e2e8f0",
        "pants": "#f8fafc",
        "pants_dk": "#e2e8f0",
        "shoe": "#f8fafc",
        "sole": "#f472b6",
    }
    col, mat_pal, body, head_c = _init_npc(pal, hs, seed=221, prefix="NurseJoe")

    # Pink styled hair cap + signature looped clinic curls framing sides (outside face band)
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.115, z_top_off=0.252)
    for side in (1, -1):
        # Swept pink side bangs curving outward clear of face expression band
        body.lock(
            [
                Vector((0.088 * side, -0.108, 1.490 * hs)),
                Vector((0.145 * side, -0.118, 1.445 * hs)),
                Vector((0.168 * side, -0.040, 1.335 * hs)),
            ],
            width=0.052,
            thick=0.024,
            center=Vector((0.0, 0.0, 1.40 * hs)),
            pal="hair_hi",
            samples=3,
            root=0.82,
            tip_pow=1.25,
        )
        # Signature Nurse Joy-style looped side curl by jawline
        body.limb(
            [
                ((0.160 * side, -0.015, 1.345 * hs), 0.036, 0.036),
                ((0.192 * side, -0.018, 1.292 * hs), 0.040, 0.040),
                ((0.172 * side, 0.010, 1.250 * hs), 0.036, 0.036),
                ((0.138 * side, 0.035, 1.270 * hs), 0.028, 0.028),
            ],
            "hair",
            segs=10,
            cap_start="hair",
            cap_end="hair_dk",
            smooth_path=True,
        )

    # Structured Nurse clinic cap perched cleanly above brows (z >= 1.460*hs)
    cap_out, cap_in = [], []
    for rz, rx_f, ry_f, flare in (
        (1.464 * hs, 0.145, 0.138, 1.00),
        (1.535 * hs, 0.168, 0.146, 1.06),
        (1.595 * hs, 0.155, 0.125, 1.02),
    ):
        ro, ri = [], []
        for s_i in range(9):
            ang = math.radians(-165 + 150 * s_i / 8)
            x = math.cos(ang) * rx_f * flare
            y = 0.020 + math.sin(ang) * ry_f
            ro.append(Vector((x, y, rz)))
            ri.append(Vector((x * 0.88, y + 0.024, rz)))
        cap_out.append(ro)
        cap_in.append(ri)
    body.shell(cap_out, cap_in, "cap_white", "cap_trim", "cap_trim")
    # Crisp closed cap dome & pink band behind front shield
    body.loft(
        [
            core.ellipse_ring(0.0, 0.016, 1.464 * hs, 0.190, 0.172, 12),
            core.ellipse_ring(0.0, 0.016, 1.540 * hs, 0.176, 0.160, 12),
            core.ellipse_ring(0.0, 0.016, 1.592 * hs, 0.124, 0.120, 12),
        ],
        lambda k, _i: "cap_trim" if k == 0 else "cap_white",
        cap_start="hair",
        cap_end="cap_white",
    )
    # Red cross / Joeball emblem badge on cap front
    body.box((0.0, -0.130, 1.535 * hs), 0.056, 0.014, 0.018, "badge_red")
    body.box((0.0, -0.130, 1.535 * hs), 0.018, 0.014, 0.056, "badge_red")
    body.sphere((0.0, -0.138, 1.535 * hs), 0.012, 0.010, 0.012, "cap_white", segs=8, rings=4)

    _add_neck(body, hs, "skin")

    # Pastel pink collarless smock/tunic with white rounded neckline & clinic apron pockets
    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "smock_hi",
        "smock",
        "smock",
        open_v=False,
        belt_pal="belt",
        buckle_pal="silver",
        pelvis_pal="pants",
    )
    body.tag = "chest"
    body.rounded_belt_or_collar((0.0, 0.002, 1.102 * hs), 0.096, 0.088, 0.028, "apron", "apron_dk", segs=12)

    # Flared pastel pink clinic smock skirt hem (z=0.77 -> 0.50)
    _add_pleated_skirt(
        body,
        hs,
        z_top=0.77 * hs,
        z_mid=0.64 * hs,
        z_bot=0.50 * hs,
        r_mid=1.14,
        r_bot=1.28,
        pleat_amp=0.006,
        pal_main="smock",
        pal_hem="smock_hi",
        pleats=8,
    )
    # White twin clinic pockets on smock skirt + heart/cross chest pin
    body.tag = "hips"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.052 * side, -0.132, 0.56 * hs)),
                Vector((0.128 * side, -0.118, 0.56 * hs)),
                Vector((0.122 * side, -0.112, 0.67 * hs)),
                Vector((0.048 * side, -0.126, 0.67 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            "apron",
            "apron_dk",
        )
    body.tag = "chest"
    body.octa((-0.075, torso_sec.front_y(-0.075, 0.99 * hs) - 0.008, 0.99 * hs), 0.018, 0.010, 0.018, "badge_red")

    build_npcs.add_standard_limbs(
        body,
        hs,
        "smock",
        "skin",
        "skin",
        "pants",
        "pants_dk",
        "shoe",
        "sole",
        cuff_pal="apron",
        shoe_accent="sole",
        shoe_style="loafer",
    )

    core.finalize(body, mat_pal, col, seed=221, jitter=0.018, shade_min=0.79, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("NurseJoe", col, hs)
    return build_npcs.export_npc("nurse_joe", arm, target_z=0.79, face_target=head_c)


# --------------------------------------------------------------------------------------
# 2. Mama Joe (hs 0.98, ~1.58m): chestnut hair + bun, coral cardigan, cream blouse, pleated skirt, cozy apron
# --------------------------------------------------------------------------------------
def build_mama_joe() -> np.ndarray:
    hs = 0.98
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#7c4a2d",
        "hair_dk": "#58311b",
        "hair_hi": "#9c623e",
        "cardigan": "#fb923c",
        "cardigan_dk": "#ea580c",
        "cardigan_hi": "#fdba74",
        "blouse": "#fae8d0",
        "skirt": "#849b76",
        "skirt_dk": "#647a57",
        "apron": "#fef9c3",
        "apron_trim": "#fcd34d",
        "apron_band": "#d97706",
        "button": "#78350f",
        "pants": "#4b5563",
        "pants_dk": "#374151",
        "shoe": "#854d27",
        "sole": "#452310",
    }
    col, mat_pal, body, head_c = _init_npc(pal, hs, seed=222, prefix="MamaJoe")

    # Warm chestnut hair cap + side temple waves + back bun
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.258)
    for side in (1, -1):
        body.lock(
            [
                Vector((0.095 * side, -0.100, 1.488 * hs)),
                Vector((0.152 * side, -0.095, 1.430 * hs)),
                Vector((0.158 * side, -0.020, 1.335 * hs)),
                Vector((0.144 * side, 0.025, 1.260 * hs)),
            ],
            width=0.048,
            thick=0.022,
            center=Vector((0.0, 0.0, 1.36 * hs)),
            pal="hair_hi",
            samples=3,
            root=0.80,
            tip_pow=1.3,
        )
    # Sculpted chignon bun at back of skull + coral hair tie ring
    body.sphere((0.0, 0.195, 1.425 * hs), 0.078, 0.072, 0.076, "hair_dk", segs=10, rings=6)
    body.rounded_belt_or_collar((0.0, 0.172, 1.425 * hs), 0.070, 0.060, 0.018, "cardigan", "cardigan_dk", segs=10)

    _add_neck(body, hs, "skin")

    # Coral/apricot cardigan over cream blouse
    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "blouse",
        "cardigan",
        "cardigan_dk",
        open_v=True,
        pelvis_pal="pants",
    )
    _add_low_collar(body, hs, "cardigan_hi", "cardigan")
    _add_collar_points_and_tie(body, torso_sec, hs, "blouse", "blouse", "blouse", with_tie=False)
    _add_cardigan_placket_and_buttons(body, torso_sec, hs, "cardigan_hi", "button", z_bot=0.75, z_top=1.04)

    # Pleated sage/khaki skirt + cozy waist apron over slacks
    _add_pleated_skirt(
        body,
        hs,
        z_top=0.76 * hs,
        z_mid=0.61 * hs,
        z_bot=0.45 * hs,
        r_mid=1.18,
        r_bot=1.34,
        pleat_amp=0.014,
        pal_main="skirt",
        pal_hem="skirt_dk",
        pleats=12,
    )
    _add_waist_apron(
        body,
        torso_sec,
        hs,
        pal_apron="apron",
        pal_trim="apron_trim",
        pal_band="apron_band",
        z_top=0.77,
        z_bot=0.53,
        with_pocket=True,
    )

    build_npcs.add_standard_limbs(
        body,
        hs,
        "cardigan",
        "cardigan_dk",
        "skin",
        "pants",
        "pants_dk",
        "shoe",
        "sole",
        cuff_pal="cardigan_hi",
        shoe_accent="apron_trim",
        shoe_style="loafer",
    )

    core.finalize(body, mat_pal, col, seed=222, jitter=0.020, shade_min=0.78, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("MamaJoe", col, hs)
    return build_npcs.export_npc("mama_joe", arm, target_z=0.79, face_target=head_c)


# --------------------------------------------------------------------------------------
# 3. Daisy Joe (hs 0.98, ~1.58m): auburn wavy hair + ribbon headband, lavender/sky vest, pleated skirt, wrist cuff
# --------------------------------------------------------------------------------------
def build_daisy_joe() -> np.ndarray:
    hs = 0.98
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#a13d22",
        "hair_dk": "#722612",
        "hair_hi": "#c85a38",
        "ribbon": "#a78bfa",
        "ribbon_sky": "#7dd3fc",
        "shirt": "#f8fafc",
        "vest": "#c4b5fd",
        "vest_trim": "#7dd3fc",
        "vest_dk": "#8b5cf6",
        "skirt": "#6366f1",
        "skirt_dk": "#4338ca",
        "socks": "#f8fafc",
        "shoe": "#4c1d95",
        "sole": "#2e1065",
        "gold": "#fbbf24",
    }
    col, mat_pal, body, head_c = _init_npc(pal, hs, seed=223, prefix="DaisyJoe")

    # Stylish auburn wavy hair + flowing back/side waves + ribbon headband
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.115, z_top_off=0.258)
    for side in (1, -1):
        # Wavy side-swept locks falling past shoulders (strictly outside |x| >= 0.146)
        body.lock(
            [
                Vector((0.148 * side, -0.025, 1.445 * hs)),
                Vector((0.172 * side, -0.020, 1.320 * hs)),
                Vector((0.160 * side, 0.015, 1.190 * hs)),
                Vector((0.142 * side, 0.045, 1.120 * hs)),
            ],
            width=0.056,
            thick=0.024,
            center=Vector((0.0, 0.0, 1.30 * hs)),
            pal="hair_hi",
            samples=3,
            root=0.84,
            tip_pow=1.15,
        )
        # Back wavy cascade
        body.lock(
            [
                Vector((0.075 * side, 0.125, 1.44 * hs)),
                Vector((0.095 * side, 0.172, 1.30 * hs)),
                Vector((0.085 * side, 0.155, 1.14 * hs)),
            ],
            width=0.082,
            thick=0.032,
            center=Vector((0.0, 0.0, 1.30 * hs)),
            pal="hair",
            samples=3,
            root=0.85,
            tip_pow=1.2,
        )

    # Ribbon headband cleanly above forehead (z >= 1.485*hs) + side bow
    hb_out, hb_in = [], []
    for rz in (1.488 * hs, 1.524 * hs):
        ro, ri = [], []
        for s_i in range(11):
            ang = math.radians(-168 + 156 * s_i / 10)
            ro.append(Vector((math.cos(ang) * 0.194, 0.008 + math.sin(ang) * 0.192, rz)))
            ri.append(Vector((math.cos(ang) * 0.170, 0.008 + math.sin(ang) * 0.168, rz)))
        hb_out.append(ro)
        hb_in.append(ri)
    body.shell(hb_out, hb_in, "ribbon", "ribbon_sky", "ribbon_sky")
    # Sculpted bow on left temple
    bx, by, bz = 0.162, -0.055, 1.522 * hs
    body.octa((bx, by, bz), 0.018, 0.018, 0.018, "ribbon_sky")
    body.cone((bx, by, bz), (bx + 0.042, by + 0.025, bz + 0.032), 0.024, "ribbon", segs=4)
    body.cone((bx, by, bz), (bx + 0.032, by - 0.030, bz - 0.024), 0.022, "ribbon", segs=4)

    _add_neck(body, hs, "skin")

    # Pastel lavender/sky sweater vest over crisp collared shirt
    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "shirt",
        "vest",
        "vest_dk",
        open_v=True,
        pelvis_pal="skirt",
    )
    _add_low_collar(body, hs, "shirt", "vest_trim")
    _add_collar_points_and_tie(body, torso_sec, hs, "shirt", "ribbon_sky", "ribbon", with_tie=False)
    # V-neck sky knit trim lines along vest opening
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.006 * side, torso_sec.front_y(0.006, 0.94 * hs) - 0.004, 0.94 * hs)),
                Vector((0.026 * side, torso_sec.front_y(0.026, 0.94 * hs) - 0.004, 0.94 * hs)),
                Vector((0.072 * side, torso_sec.front_y(0.072, 1.07 * hs) - 0.004, 1.07 * hs)),
                Vector((0.052 * side, torso_sec.front_y(0.052, 1.07 * hs) - 0.004, 1.07 * hs)),
            ],
            Vector((0.0, -0.006, 0.0)),
            "vest_trim",
        )

    # Pleated skirt + bare legs + white ankle socks + loafers
    _add_pleated_skirt(
        body,
        hs,
        z_top=0.75 * hs,
        z_mid=0.62 * hs,
        z_bot=0.48 * hs,
        r_mid=1.18,
        r_bot=1.34,
        pleat_amp=0.016,
        pal_main="skirt",
        pal_hem="skirt_dk",
        pal_band="vest_trim",
        pleats=12,
    )

    build_npcs.add_standard_limbs(
        body,
        hs,
        "shirt",
        "skin",
        "skin",
        "skirt",
        "skirt_dk",
        "shoe",
        "sole",
        cuff_pal="vest_trim",
        shoe_accent="gold",
        shoe_style="loafer",
        shorts=True,
    )
    _add_sock_bridge(body, hs, "socks")

    # Stylish gold & lavender wrist cuff on Forearm.L (plus matching thin bangle on Forearm.R)
    body.tag = "forearm_l"
    body.mat_kind = "metal"
    body.rounded_belt_or_collar((0.244, -0.024, 0.722 * hs), 0.036, 0.038, 0.034, "gold", "vest", segs=10)
    body.mat_kind = None
    body.octa((0.278, -0.028, 0.722 * hs), 0.012, 0.012, 0.014, "ribbon_sky")

    body.tag = "forearm_r"
    body.mat_kind = "metal"
    body.rounded_belt_or_collar((-0.244, -0.024, 0.720 * hs), 0.033, 0.035, 0.018, "gold", "gold", segs=10)
    body.mat_kind = None

    core.finalize(body, mat_pal, col, seed=223, jitter=0.020, shade_min=0.78, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("DaisyJoe", col, hs)
    return build_npcs.export_npc("daisy_joe", arm, target_z=0.79, face_target=head_c)


# --------------------------------------------------------------------------------------
# 4. Bill Joe (hs 1.00, ~1.60m): sandy tousled hair, green utility vest w/ orange pocket & tech badge, cargo shorts
# --------------------------------------------------------------------------------------
def build_bill_joe() -> np.ndarray:
    hs = 1.00
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#d4a359",
        "hair_dk": "#a16e28",
        "hair_hi": "#eab668",
        "goggle_blk": "#1e293b",
        "goggle_glass": "#38bdf8",
        "shirt": "#fef3c7",
        "shirt_dk": "#e5d3a1",
        "vest": "#15803d",
        "vest_dk": "#14532d",
        "orange": "#f97316",
        "orange_dk": "#c2410c",
        "badge_steel": "#cbd5e1",
        "shorts": "#a89060",
        "shorts_dk": "#7c6840",
        "belt": "#5c4028",
        "gold": "#fbbf24",
        "socks": "#e2e8f0",
        "boot": "#6b4423",
        "sole": "#2b1c10",
    }
    col, mat_pal, body, head_c = _init_npc(pal, hs, seed=224, prefix="BillJoe")

    # Sandy tousled hair + wild crown spikes + high inventor goggles (strictly above brows z >= 1.498*hs)
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.258)
    for path, w, th in (
        ([Vector((-0.02, -0.05, 1.35 * hs + 0.17)), Vector((0.02, -0.02, 1.35 * hs + 0.27)), Vector((0.06, 0.04, 1.35 * hs + 0.34))], 0.092, 0.042),
        ([Vector((0.10, -0.03, 1.35 * hs + 0.15)), Vector((0.18, -0.01, 1.35 * hs + 0.22)), Vector((0.24, 0.03, 1.35 * hs + 0.27))], 0.072, 0.036),
        ([Vector((-0.10, -0.03, 1.35 * hs + 0.15)), Vector((-0.18, -0.01, 1.35 * hs + 0.22)), Vector((-0.24, 0.03, 1.35 * hs + 0.27))], 0.072, 0.036),
        ([Vector((0.0, 0.06, 1.35 * hs + 0.15)), Vector((0.0, 0.15, 1.35 * hs + 0.21)), Vector((0.0, 0.22, 1.35 * hs + 0.25))], 0.086, 0.040),
        ([Vector((0.145, -0.03, 1.35 * hs + 0.09)), Vector((0.168, -0.03, 1.35 * hs + 0.03)), Vector((0.155, -0.01, 1.35 * hs - 0.02))], 0.040, 0.018),
        ([Vector((-0.145, -0.03, 1.35 * hs + 0.09)), Vector((-0.168, -0.03, 1.35 * hs + 0.03)), Vector((-0.155, -0.01, 1.35 * hs - 0.02))], 0.040, 0.018),
    ):
        body.lock(path, width=w, thick=th, center=Vector((0.0, 0.0, 1.35 * hs + 0.09)), pal="hair_hi", samples=2, root=0.80, tip_pow=1.35)

    # Forehead inventor goggles (z = 1.505*hs .. 1.560*hs, well above brows)
    g_out, g_in = [], []
    for rz in (1.512 * hs, 1.544 * hs):
        ro, ri = [], []
        for s_i in range(11):
            ang = math.radians(-168 + 156 * s_i / 10)
            ro.append(Vector((math.cos(ang) * 0.192, 0.010 + math.sin(ang) * 0.192, rz)))
            ri.append(Vector((math.cos(ang) * 0.168, 0.010 + math.sin(ang) * 0.168, rz)))
        g_out.append(ro)
        g_in.append(ri)
    body.shell(g_out, g_in, "goggle_blk", "goggle_blk", "goggle_blk")
    for side in (1, -1):
        body.cone((0.068 * side, -0.146, 1.530 * hs), (0.068 * side, -0.172, 1.534 * hs), 0.036, "goggle_blk", segs=8, r_tip=0.034)
        body.cone((0.068 * side, -0.170, 1.534 * hs), (0.068 * side, -0.178, 1.535 * hs), 0.028, "goggle_glass", segs=8, r_tip=0.024)

    _add_neck(body, hs, "skin")

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "shirt",
        "vest",
        "vest_dk",
        open_v=True,
        belt_pal="belt",
        buckle_pal="gold",
        pelvis_pal="shorts",
    )
    _add_low_collar(body, hs, "vest_dk", "vest")
    # Green utility vest with orange pocket & tech badge
    _add_vest_pockets(
        body,
        torso_sec,
        hs,
        pocket_l_pal="orange",
        pocket_r_pal="vest_dk",
        lower_pal="vest_dk",
        button_pal="gold",
        flap_pal="orange_dk",
    )
    # Tech badge + stylus pen in orange pocket
    body.tag = "chest"
    body.mat_kind = "metal"
    body.octa((-0.085, torso_sec.front_y(-0.085, 0.965 * hs) - 0.018, 0.965 * hs), 0.022, 0.010, 0.022, "badge_steel")
    body.mat_kind = None
    body.octa((-0.085, torso_sec.front_y(-0.085, 0.965 * hs) - 0.024, 0.965 * hs), 0.012, 0.008, 0.012, "goggle_glass")
    body.limb(
        [
            ((0.095, torso_sec.front_y(0.095, 0.985 * hs) - 0.012, 0.985 * hs), 0.006, 0.006),
            ((0.095, torso_sec.front_y(0.095, 1.032 * hs) - 0.012, 1.032 * hs), 0.006, 0.006),
        ],
        "badge_steel",
        segs=6,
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
        cuff_pal="shirt_dk",
        shoe_accent="orange",
        shoe_style="trail_boot",
        shorts=True,
    )
    # Cargo shorts side thigh pockets
    for side, tag_l in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag_l
        body.box((0.156 * side, -0.002, 0.535 * hs), 0.022, 0.072, 0.086, "shorts_dk")
        body.box((0.164 * side, -0.002, 0.568 * hs), 0.014, 0.074, 0.024, "shorts")

    core.finalize(body, mat_pal, col, seed=224, jitter=0.022, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("BillJoe", col, hs)
    return build_npcs.export_npc("bill_joe", arm, target_z=0.80, face_target=head_c)


# --------------------------------------------------------------------------------------
# 5. Mr. Fuji (hs 1.01, ~1.62m): silver hair, brows & chin goatee (clear of face check), tan vest over kimono tunic
# --------------------------------------------------------------------------------------
def build_mr_fuji() -> np.ndarray:
    hs = 1.01
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#e2e8f0",
        "hair_dk": "#cbd5e1",
        "hair_hi": "#f8fafc",
        "vest": "#c29b61",
        "vest_dk": "#9a7642",
        "vest_hi": "#d6b47e",
        "kimono": "#3b4f6b",
        "kimono_dk": "#28374d",
        "kimono_trim": "#f1f5f9",
        "obi": "#991b1b",
        "button": "#5c3a1e",
        "pants": "#1e293b",
        "pants_dk": "#0f172a",
        "shoe": "#854d0e",
        "sole": "#5c3308",
    }
    col, mat_pal, body, head_c = _init_npc(pal, hs, seed=225, prefix="MrFuji")

    # Silver/white hair cap + wispy elder side locks + silver brows & neat chin goatee (100% clear of face band)
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.252)
    for side in (1, -1):
        body.lock(
            [
                Vector((0.152 * side, -0.018, 1.448 * hs)),
                Vector((0.164 * side, -0.022, 1.402 * hs)),
                Vector((0.154 * side, -0.014, 1.352 * hs)),
            ],
            width=0.038,
            thick=0.018,
            center=Vector((0.0, 0.0, 1.40 * hs)),
            pal="hair_hi",
            samples=2,
            root=0.82,
            tip_pow=1.3,
        )
        # Bushy silver elder eyebrows strictly above vm=0.46 ceiling (z >= 1.402)
        body.lock(
            [
                Vector((0.030 * side, -0.150, 1.408)),
                Vector((0.072 * side, -0.146, 1.418)),
                Vector((0.114 * side, -0.128, 1.406)),
            ],
            width=0.024,
            thick=0.014,
            center=Vector((0.0, 0.0, 1.35 * hs)),
            pal="hair_hi",
            samples=2,
            root=0.85,
            tip_pow=1.4,
        )

    # Neat white elder chin goatee strictly below vm=0.77 floor (z <= 1.202, well below mouth)
    body.loft(
        [
            core.ellipse_ring(0.0, -0.088, 1.198, 0.044, 0.028, 10),
            core.ellipse_ring(0.0, -0.084, 1.160, 0.036, 0.024, 10),
            core.ellipse_ring(0.0, -0.078, 1.122, 0.018, 0.014, 10),
        ],
        "hair_hi",
        cap_start="hair",
        cap_end="hair_dk",
    )

    _add_neck(body, hs, "skin")

    # Cozy tan cardigan vest over kimono-style crossed wrap tunic
    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "kimono_trim",
        "vest",
        "vest_dk",
        open_v=True,
        collar_pal="vest_hi",
        collar_in_pal="vest_dk",
        belt_pal="obi",
        pelvis_pal="pants",
    )
    # Crossed kimono inner wrap collar (left over right)
    body.tag = "chest"
    body.plate(
        [
            Vector((-0.056, torso_sec.front_y(-0.056, 1.105 * hs) - 0.002, 1.105 * hs)),
            Vector((-0.024, torso_sec.front_y(-0.024, 1.112 * hs) - 0.002, 1.112 * hs)),
            Vector((0.042, torso_sec.front_y(0.042, 0.960 * hs) - 0.002, 0.960 * hs)),
            Vector((0.014, torso_sec.front_y(0.014, 0.950 * hs) - 0.002, 0.950 * hs)),
        ],
        Vector((0.0, -0.006, 0.0)),
        "kimono_trim",
    )
    body.plate(
        [
            Vector((0.056, torso_sec.front_y(0.056, 1.105 * hs) - 0.002, 1.105 * hs)),
            Vector((0.024, torso_sec.front_y(0.024, 1.112 * hs) - 0.002, 1.112 * hs)),
            Vector((-0.042, torso_sec.front_y(-0.042, 0.960 * hs) - 0.002, 0.960 * hs)),
            Vector((-0.014, torso_sec.front_y(-0.014, 0.950 * hs) - 0.002, 0.950 * hs)),
        ],
        Vector((0.0, -0.008, 0.0)),
        "kimono",
        "kimono_trim",
    )
    _add_cardigan_placket_and_buttons(body, torso_sec, hs, "vest_hi", "button", z_bot=0.77, z_top=1.06)

    # Cozy cardigan pockets
    body.tag = "spine"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.062 * side, torso_sec.front_y(0.062, 0.80 * hs) - 0.002, 0.80 * hs)),
                Vector((0.122 * side, torso_sec.front_y(0.122, 0.80 * hs) - 0.002, 0.80 * hs)),
                Vector((0.122 * side, torso_sec.front_y(0.122, 0.88 * hs) - 0.002, 0.88 * hs)),
                Vector((0.062 * side, torso_sec.front_y(0.062, 0.88 * hs) - 0.002, 0.88 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            "vest_dk",
            "vest_hi",
        )

    # Kimono lower tunic skirt wrap (hips)
    _add_pleated_skirt(
        body,
        hs,
        z_top=0.75 * hs,
        z_mid=0.63 * hs,
        z_bot=0.51 * hs,
        r_mid=1.10,
        r_bot=1.18,
        pleat_amp=0.005,
        pal_main="kimono",
        pal_hem="kimono_dk",
        pleats=8,
    )

    build_npcs.add_standard_limbs(
        body,
        hs,
        "kimono",
        "kimono_dk",
        "skin",
        "pants",
        "pants_dk",
        "shoe",
        "sole",
        cuff_pal="kimono_trim",
        shoe_accent="kimono",
        shoe_style="loafer",
    )

    core.finalize(body, mat_pal, col, seed=225, jitter=0.020, shade_min=0.78, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("MrFuji", col, hs)
    return build_npcs.export_npc("mr_fuji", arm, target_z=0.81, face_target=head_c)


# --------------------------------------------------------------------------------------
# 6. Captain Joe (hs 1.02, ~1.64m): white captain's peaked cap w/ gold anchor, double-breasted navy coat, epaulets
# --------------------------------------------------------------------------------------
def build_captain_joe() -> np.ndarray:
    hs = 1.02
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#3b2a22",
        "hair_dk": "#261b15",
        "cap_white": "#f8fafc",
        "cap_dk": "#e2e8f0",
        "cap_band": "#0f172a",
        "visor": "#0f172a",
        "coat": "#1e3a5f",
        "coat_dk": "#132642",
        "shirt": "#f8fafc",
        "tie": "#0f172a",
        "gold": "#fbbf24",
        "gold_dk": "#d97706",
        "pants": "#f8fafc",
        "pants_dk": "#e2e8f0",
        "shoe": "#111827",
        "sole": "#030712",
    }
    col, mat_pal, body, head_c = _init_npc(pal, hs, seed=226, prefix="CaptainJoe")

    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.250)
    for side in (1, -1):
        body.lock(
            [
                Vector((0.155 * side, -0.020, 1.448 * hs)),
                Vector((0.163 * side, -0.024, 1.406 * hs)),
                Vector((0.156 * side, -0.018, 1.362 * hs)),
            ],
            width=0.036,
            thick=0.016,
            center=Vector((0.0, 0.0, 1.40 * hs)),
            pal="hair",
            samples=2,
            root=0.80,
            tip_pow=1.4,
        )

    _add_peaked_cap(
        body,
        hs,
        crown_pal="cap_white",
        crown_dk_pal="cap_dk",
        band_pal="cap_band",
        visor_pal="visor",
        visor_in_pal="cap_band",
        badge_pal="gold",
        badge_accent="gold_dk",
        brim_trim_pal="gold",
    )
    # Gold anchor bar across captain badge
    body.mat_kind = "metal"
    body.box((0.0, -0.184, 1.548 * hs), 0.044, 0.010, 0.010, "gold")
    body.mat_kind = None

    _add_neck(body, hs, "skin")

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "shirt",
        "coat",
        "coat_dk",
        open_v=True,
        belt_pal="coat_dk",
        buckle_pal="gold",
        pelvis_pal="pants",
    )
    _add_low_collar(body, hs, "coat", "coat_dk")
    _add_collar_points_and_tie(body, torso_sec, hs, "shirt", "tie", "cap_band", with_tie=True)

    # Notched naval lapels + double-breasted twin brass button columns
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.042 * side, torso_sec.front_y(0.042, 0.96 * hs) - 0.002, 0.96 * hs)),
                Vector((0.088 * side, torso_sec.front_y(0.088, 1.00 * hs) - 0.004, 1.00 * hs)),
                Vector((0.100 * side, torso_sec.front_y(0.100, 1.09 * hs) - 0.003, 1.09 * hs)),
                Vector((0.062 * side, torso_sec.front_y(0.062, 1.10 * hs) - 0.002, 1.10 * hs)),
            ],
            Vector((0.0, -0.011, 0.0)),
            "coat_dk",
            "coat",
        )
        # Gold naval epaulets on shoulders
        body.mat_kind = "metal"
        body.box((0.150 * side, 0.004, 1.095 * hs), 0.086, 0.048, 0.022, "gold")
        body.box((0.184 * side, 0.004, 1.084 * hs), 0.022, 0.052, 0.016, "gold_dk")
        body.mat_kind = None

    # Double-breasted brass buttons (2 columns x 3 rows)
    body.mat_kind = "metal"
    for bz in (0.83, 0.90, 0.97):
        body.tag = "spine" if bz < 0.92 else "chest"
        for side in (1, -1):
            fy = torso_sec.front_y(0.052, bz * hs) - 0.008
            body.octa((0.052 * side, fy, bz * hs), 0.011, 0.008, 0.011, "gold")
    body.mat_kind = None

    # Tailored naval coat skirt (hips)
    _add_pleated_skirt(
        body,
        hs,
        z_top=0.76 * hs,
        z_mid=0.62 * hs,
        z_bot=0.49 * hs,
        r_mid=1.08,
        r_bot=1.18,
        pleat_amp=0.004,
        pal_main="coat",
        pal_hem="coat_dk",
        pleats=8,
    )

    build_npcs.add_standard_limbs(
        body,
        hs,
        "coat",
        "coat_dk",
        "skin",
        "pants",
        "pants_dk",
        "shoe",
        "sole",
        cuff_pal="gold",
        shoe_accent="coat_dk",
        shoe_style="dress_shoe",
    )

    core.finalize(body, mat_pal, col, seed=226, jitter=0.020, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("CaptainJoe", col, hs)
    return build_npcs.export_npc("captain_joe", arm, target_z=0.82, face_target=head_c)


# --------------------------------------------------------------------------------------
# 7. Gate Guard (hs 1.02, ~1.63m): Kanto security peaked officer cap w/ silver badge, navy jacket, gold badge & belt
# --------------------------------------------------------------------------------------
def build_gate_guard() -> np.ndarray:
    hs = 1.02
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#2a201b",
        "hair_dk": "#18120f",
        "cap_navy": "#1e3a8a",
        "cap_dk": "#172554",
        "cap_band": "#0f172a",
        "visor": "#090d16",
        "jacket": "#1e40af",
        "jacket_dk": "#172554",
        "shirt": "#bfdbfe",
        "tie": "#0f172a",
        "silver": "#e2e8f0",
        "gold": "#fbbf24",
        "belt": "#111827",
        "pants": "#0f172a",
        "pants_dk": "#090d16",
        "boot": "#111827",
        "sole": "#030712",
    }
    col, mat_pal, body, head_c = _init_npc(pal, hs, seed=227, prefix="GateGuard")

    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.250)
    for side in (1, -1):
        body.lock(
            [
                Vector((0.155 * side, -0.020, 1.448 * hs)),
                Vector((0.163 * side, -0.024, 1.406 * hs)),
                Vector((0.156 * side, -0.018, 1.362 * hs)),
            ],
            width=0.036,
            thick=0.016,
            center=Vector((0.0, 0.0, 1.40 * hs)),
            pal="hair",
            samples=2,
            root=0.80,
            tip_pow=1.4,
        )

    _add_peaked_cap(
        body,
        hs,
        crown_pal="cap_navy",
        crown_dk_pal="cap_dk",
        band_pal="cap_band",
        visor_pal="visor",
        visor_in_pal="cap_band",
        badge_pal="silver",
        badge_accent="cap_navy",
        brim_trim_pal="silver",
    )

    _add_neck(body, hs, "skin")

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "shirt",
        "jacket",
        "jacket_dk",
        open_v=True,
        belt_pal="belt",
        buckle_pal="gold",
        pelvis_pal="pants",
    )
    _add_low_collar(body, hs, "jacket", "jacket_dk")
    _add_collar_points_and_tie(body, torso_sec, hs, "shirt", "tie", "cap_band", with_tie=True)

    # Security uniform shoulder tabs, chest pockets & gold shield badge
    body.tag = "chest"
    for side in (1, -1):
        body.box((0.145 * side, 0.004, 1.090 * hs), 0.076, 0.038, 0.016, "jacket_dk")
        body.plate(
            [
                Vector((0.058 * side, torso_sec.front_y(0.058, 0.92 * hs) - 0.002, 0.92 * hs)),
                Vector((0.114 * side, torso_sec.front_y(0.114, 0.92 * hs) - 0.002, 0.92 * hs)),
                Vector((0.114 * side, torso_sec.front_y(0.114, 0.98 * hs) - 0.002, 0.98 * hs)),
                Vector((0.058 * side, torso_sec.front_y(0.058, 0.98 * hs) - 0.002, 0.98 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            "jacket_dk",
        )
    # Gold security shield badge on left chest
    body.mat_kind = "metal"
    body.octa((0.086, torso_sec.front_y(0.086, 1.018 * hs) - 0.012, 1.018 * hs), 0.022, 0.010, 0.026, "gold")
    body.mat_kind = None

    # Duty belt pouch on right hip
    body.tag = "spine"
    body.box((-0.172, -0.018, 0.768 * hs), 0.036, 0.058, 0.072, "belt")
    body.mat_kind = "metal"
    body.box((-0.188, -0.018, 0.785 * hs), 0.010, 0.018, 0.014, "silver")
    body.mat_kind = None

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
        cuff_pal="jacket_dk",
        shoe_accent="cap_band",
        shoe_style="boot",
    )

    core.finalize(body, mat_pal, col, seed=227, jitter=0.020, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("GateGuard", col, hs)
    return build_npcs.export_npc("gate_guard", arm, target_z=0.82, face_target=head_c)


# --------------------------------------------------------------------------------------
# 8. Fishing Guru (hs 1.01, ~1.62m): wide-brim khaki hat w/ lure band, olive tackle vest, rolled waders, fishing boots
# --------------------------------------------------------------------------------------
def build_fishing_guru() -> np.ndarray:
    hs = 1.01
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#475569",
        "hair_dk": "#334155",
        "hat": "#c2b280",
        "hat_dk": "#9e8e5d",
        "hat_band": "#4d5d2b",
        "lure_red": "#ef4444",
        "lure_gold": "#fbbf24",
        "shirt": "#d99b52",
        "shirt_dk": "#b07332",
        "vest": "#556b2f",
        "vest_dk": "#3d4f20",
        "vest_hi": "#6e873e",
        "wader": "#57534e",
        "wader_dk": "#3f3b37",
        "belt": "#44403c",
        "boot": "#365314",
        "sole": "#ca8a04",
    }
    col, mat_pal, body, head_c = _init_npc(pal, hs, seed=228, prefix="FishingGuru")

    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.252)
    for side in (1, -1):
        body.lock(
            [
                Vector((0.155 * side, -0.020, 1.448 * hs)),
                Vector((0.163 * side, -0.024, 1.406 * hs)),
                Vector((0.156 * side, -0.018, 1.362 * hs)),
            ],
            width=0.036,
            thick=0.016,
            center=Vector((0.0, 0.0, 1.40 * hs)),
            pal="hair",
            samples=2,
            root=0.80,
            tip_pow=1.4,
        )

    _add_wide_brim_hat(body, hs, "hat", "hat_dk", "hat_band", side_curl=0.016, crown_h=0.145)
    # Colorful fishing lures & bobber tucked into hatband
    body.sphere((0.158, -0.095, 1.495 * hs), 0.018, 0.018, 0.018, "lure_red", segs=8, rings=4)
    body.cone((0.172, -0.072, 1.495 * hs), (0.195, -0.032, 1.515 * hs), 0.010, "lure_gold", segs=5)
    body.octa((-0.148, -0.112, 1.495 * hs), 0.014, 0.014, 0.022, "lure_gold")

    _add_neck(body, hs, "skin")

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "shirt",
        "vest",
        "vest_dk",
        open_v=True,
        belt_pal="belt",
        buckle_pal="lure_gold",
        pelvis_pal="wader",
    )
    _add_low_collar(body, hs, "shirt", "shirt_dk")
    _add_collar_points_and_tie(body, torso_sec, hs, "shirt", "shirt_dk", "shirt_dk", with_tie=False)

    # Multi-pocket olive tackle vest + hanging bobber on chest pocket
    _add_vest_pockets(
        body,
        torso_sec,
        hs,
        pocket_l_pal="vest_hi",
        pocket_r_pal="vest_hi",
        lower_pal="vest_dk",
        button_pal="lure_gold",
        flap_pal="vest_dk",
    )
    body.tag = "chest"
    body.sphere((0.105, torso_sec.front_y(0.105, 0.945 * hs) - 0.020, 0.945 * hs), 0.014, 0.014, 0.014, "lure_red", segs=8, rings=4)

    build_npcs.add_standard_limbs(
        body,
        hs,
        "shirt",
        "shirt_dk",
        "skin",
        "wader",
        "wader_dk",
        "boot",
        "sole",
        cuff_pal="shirt_dk",
        shoe_accent="sole",
        shoe_style="boot",
    )
    # Rolled wader cuffs right above fishing boot tops (z ~ 0.255)
    for side, tag_s in ((1, "shin_l"), (-1, "shin_r")):
        body.tag = tag_s
        body.rounded_belt_or_collar((0.098 * side, 0.004, 0.252), 0.062, 0.068, 0.032, "wader_dk", "wader", segs=12)

    core.finalize(body, mat_pal, col, seed=228, jitter=0.022, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("FishingGuru", col, hs)
    return build_npcs.export_npc("fishing_guru", arm, target_z=0.81, face_target=head_c)


def main():
    os.makedirs(core.PREVIEW_DIR, exist_ok=True)
    os.makedirs(build_npcs.NPCS_OUT_DIR, exist_ok=True)
    rows = [
        build_nurse_joe(),
        build_mama_joe(),
        build_daisy_joe(),
        build_bill_joe(),
        build_mr_fuji(),
        build_captain_joe(),
        build_gate_guard(),
        build_fishing_guru(),
    ]
    sheet = np.vstack(rows)
    core._save_png(sheet, os.path.join(core.PREVIEW_DIR, "npcs_town_sheet.png"))
    print("All 8 town & story NPCs built and previewed successfully.")


if __name__ == "__main__":
    main()
