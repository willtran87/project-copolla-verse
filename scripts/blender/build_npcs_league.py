"""Build and export 6 sculpted low-poly rigged Kanto League / Story NPCs in Blender 5.1.

Outputs:
  - models/blend/<id>.blend
  - public/models/npcs/<id>.glb
  - models/previews/npcs_league_sheet.png

NPCs (~1.58-1.68 m, grounded at Z = 0, facing -Y, 4 NLA clips: Idle, Walk, Talk, Challenge):
  1. lorelei_joe   (crimson/wine-red long hair, slim glasses, white blouse, ice-blue/violet blazer, miniskirt, tall boots)
  2. bruno_joe     (spiky dark hair, broad sleeveless charcoal gi, martial belt with sash ends, baggy gi pants, boots)
  3. agatha_joe    (silver hair bun + swept side locks, high-collar violet/lavender cloak dress, gold brooch, loafers)
  4. lance_joe     (spiky crimson hair, high-collared midnight-navy & gold uniform, crimson-lined dragon cape, bandolier, royal boots)
  5. scientist_joe (neat chestnut hair, crisp lab coat with ID badge & pen, sky-blue shirt, teal tie, dark slacks, dress shoes)
  6. safari_warden (domed tan pith helmet, khaki safari tunic with twin pockets & belt, khaki shorts, trail boots)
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

HEAD_OFFSET_Z = 1.39


def _add_hair_cap(
    body: core.Part,
    hc_z: float,
    main_pal: str,
    dark_pal: str | None = None,
    z_start_off: float = -0.105,
    z_top_off: float = 0.264,
) -> None:
    """Wrap-around sculpted hair shell anchored to `hc_z` covering sides, back, and skull apex."""
    dk = dark_pal or main_pal
    body.tag = "head"
    hair_sec = core.Sec(
        [
            (hc_z + z_start_off, 0.055, 0.132, 0.080, 0.128),
            (hc_z - 0.010, 0.032, 0.174, 0.106, 0.162),
            (hc_z + 0.070, 0.020, 0.186, 0.120, 0.180),
            (hc_z + 0.118, 0.010, 0.186, 0.152, 0.186),
            (hc_z + 0.185, 0.010, 0.170, 0.140, 0.172),
            (hc_z + 0.235, 0.012, 0.126, 0.104, 0.130),
            (hc_z + z_top_off, 0.014, 0.058, 0.048, 0.060),
        ]
    )
    wrap_rings = [hair_sec.ring(z, 13, a0=math.radians(-16), a1=math.radians(196)) for z in hair_sec.z[:4]]
    vr = [[body.vert(p) for p in r] for r in wrap_rings]
    body.skin(vr, lambda k, _i: dk if k == 0 else main_pal, closed=False)
    body.face(vr[0][::-1], dk)
    crown_rings = [hair_sec.ring(z, 16) for z in hair_sec.z[3:]]
    body.loft(crown_rings, main_pal, cap_start=dk, cap_end=main_pal)


def _add_neck(body: core.Part, hs: float, r_bot: float = 0.055, r_top: float = 0.046) -> None:
    """Two-segment neck: lower base weighted to Chest (<=1.105*hs), upper neck weighted to Head."""
    r_mid = (r_bot + r_top) * 0.5
    body.tag = "chest"
    body.limb(
        [((0.0, 0.0, 1.075 * hs), r_bot, r_bot * 0.93), ((0.0, 0.0, 1.108 * hs), r_mid, r_mid * 0.93)],
        "skin",
        segs=10,
    )
    body.tag = "head"
    body.limb(
        [((0.0, 0.0, 1.105 * hs), r_mid, r_mid * 0.93), ((0.0, 0.0, 1.240 * hs), r_top, r_top * 0.94)],
        "skin",
        segs=10,
    )


def _add_high_collar(
    body: core.Part,
    hs: float,
    pal_out: str,
    pal_in: str,
    pal_rim: str,
    z_bot: float,
    z_top: float,
    rx_bot: float = 0.128,
    rx_top: float = 0.178,
    ry_bot: float = 0.112,
    ry_top: float = 0.158,
) -> None:
    body.tag = "chest"
    c_out, c_in = [], []
    for rz, rx, ry in ((z_bot, rx_bot, ry_bot), (z_top, rx_top, ry_top)):
        ro, ri = [], []
        for s_i in range(11):
            ang = math.radians(-50 + 280 * s_i / 10)
            ro.append(Vector((math.cos(ang) * rx, 0.022 + math.sin(ang) * ry, rz)))
            ri.append(Vector((math.cos(ang) * (rx - 0.020), 0.022 + math.sin(ang) * (ry - 0.018), rz)))
        c_out.append(ro)
        c_in.append(ri)
    body.shell(c_out, c_in, pal_out, pal_in, pal_rim)


def _add_shirt_collar_and_tie(
    body: core.Part,
    torso_sec: core.Sec,
    hs: float,
    collar_pal: str,
    tie_pal: str,
    tie_dk_pal: str,
    z_tip: float = 0.945,
) -> None:
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.011 * side, torso_sec.front_y(0.011, 1.104 * hs), 1.104 * hs)),
                Vector((0.054 * side, torso_sec.front_y(0.054, 1.092 * hs) - 0.002, 1.092 * hs)),
                Vector((0.044 * side, torso_sec.front_y(0.044, 1.055 * hs) - 0.004, 1.055 * hs)),
                Vector((0.007 * side, torso_sec.front_y(0.007, 1.090 * hs) - 0.002, 1.090 * hs)),
            ],
            Vector((0.0, -0.006, 0.0)),
            collar_pal,
        )
    fy_tk = torso_sec.front_y(0.0, 1.084 * hs) - 0.006
    fy_tb0 = torso_sec.front_y(0.0, 1.074 * hs) - 0.010
    fy_tb1 = torso_sec.front_y(0.0, z_tip * hs) - 0.005
    body.octa((0.0, fy_tk, 1.084 * hs), 0.017, 0.011, 0.017, tie_dk_pal)
    body.plate(
        [
            Vector((-0.013, fy_tb0, 1.074 * hs)),
            Vector((0.013, fy_tb0, 1.074 * hs)),
            Vector((0.020, fy_tb1, z_tip * hs)),
            Vector((0.0, fy_tb1 + 0.002, (z_tip - 0.030) * hs)),
            Vector((-0.020, fy_tb1, z_tip * hs)),
        ],
        Vector((0.0, 0.007, 0.0)),
        tie_pal,
        tie_dk_pal,
    )


def _add_notched_lapels(
    body: core.Part,
    torso_sec: core.Sec,
    hs: float,
    pal_main: str,
    pal_dk: str,
) -> None:
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.046 * side, torso_sec.front_y(0.046, 0.99 * hs) - 0.002, 0.99 * hs)),
                Vector((0.088 * side, torso_sec.front_y(0.088, 1.02 * hs) - 0.004, 1.02 * hs)),
                Vector((0.102 * side, torso_sec.front_y(0.102, 1.092 * hs) - 0.003, 1.092 * hs)),
                Vector((0.066 * side, torso_sec.front_y(0.066, 1.102 * hs) - 0.002, 1.102 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            pal_dk,
            pal_main,
        )
        body.plate(
            [
                Vector((0.040 * side, torso_sec.front_y(0.040, 0.85 * hs) - 0.002, 0.85 * hs)),
                Vector((0.065 * side, torso_sec.front_y(0.065, 0.87 * hs) - 0.004, 0.87 * hs)),
                Vector((0.072 * side, torso_sec.front_y(0.072, 0.99 * hs) - 0.004, 0.99 * hs)),
                Vector((0.046 * side, torso_sec.front_y(0.046, 0.99 * hs) - 0.002, 0.99 * hs)),
            ],
            Vector((0.0, -0.010, 0.0)),
            pal_main,
            pal_dk,
        )


def _add_sideburns(body: core.Part, hc_z: float, hs: float, pal: str) -> None:
    body.tag = "head"
    for side in (1, -1):
        body.lock(
            [
                Vector((0.155 * side, -0.020, hc_z + 0.100 * hs)),
                Vector((0.163 * side, -0.026, hc_z + 0.060 * hs)),
                Vector((0.156 * side, -0.020, hc_z + 0.010 * hs)),
            ],
            width=0.036,
            thick=0.016,
            center=Vector((0.0, 0.0, hc_z + 0.05 * hs)),
            pal=pal,
            samples=2,
            root=0.80,
            tip_pow=1.4,
        )


# --------------------------------------------------------------------------------------
# 1. Lorelei Joe (~1.62 m): crimson/wine-red long hair, slim glasses, white blouse,
#    ice-blue/violet blazer, dark miniskirt + tights, tall boots
# --------------------------------------------------------------------------------------
def build_lorelei_joe() -> np.ndarray:
    hs = 1.00
    hc_z = HEAD_OFFSET_Z * hs
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#881337",
        "hair_hi": "#be123c",
        "hair_dk": "#4c0519",
        "frame": "#7f1d1d",
        "blouse": "#f8fafc",
        "blouse_dk": "#e2e8f0",
        "blazer": "#6366f1",
        "blazer_hi": "#93c5fd",
        "blazer_dk": "#3730a3",
        "skirt": "#1e293b",
        "skirt_dk": "#0f172a",
        "tights": "#1e293b",
        "tights_dk": "#0f172a",
        "belt": "#312e81",
        "silver": "#e2e8f0",
        "boot": "#1e1b4b",
        "sole": "#0f172a",
    }
    col = core.reset_scene_state(pal, build_npcs.HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials("Mat_LoreleiJoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_LoreleiFace")

    head_c = (0.0, 0.0, hc_z)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Lorelei_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=301, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Lorelei_Body")
    body.tag = "head"
    _add_hair_cap(body, hc_z, "hair", "hair_dk", z_start_off=-0.125, z_top_off=0.264)

    body.sphere((0.0, 0.090, hc_z - 0.11 * hs), 0.162, 0.130, 0.122, "hair_dk", segs=10, rings=5)
    body.lock(
        [
            Vector((0.0, 0.125, hc_z + 0.05 * hs)),
            Vector((0.0, 0.192, hc_z - 0.13 * hs)),
            Vector((0.0, 0.215, hc_z - 0.33 * hs)),
        ],
        width=0.265,
        thick=0.092,
        center=Vector((0.0, 0.04, hc_z - 0.10 * hs)),
        pal="hair",
        samples=3,
        root=0.92,
        tip_pow=1.15,
    )
    for side in (1, -1):
        body.lock(
            [
                Vector((0.120 * side, 0.075, hc_z + 0.03 * hs)),
                Vector((0.168 * side, 0.125, hc_z - 0.14 * hs)),
                Vector((0.155 * side, 0.160, hc_z - 0.31 * hs)),
            ],
            width=0.102,
            thick=0.046,
            center=Vector((0.0, 0.02, hc_z - 0.10 * hs)),
            pal="hair_dk",
            samples=3,
            root=0.88,
            tip_pow=1.20,
        )
        body.lock(
            [
                Vector((0.156 * side, -0.014, hc_z + 0.10 * hs)),
                Vector((0.172 * side, -0.014, hc_z - 0.05 * hs)),
                Vector((0.148 * side, 0.018, hc_z - 0.20 * hs)),
            ],
            width=0.064,
            thick=0.028,
            center=Vector((0.0, 0.0, hc_z - 0.05 * hs)),
            pal="hair",
            samples=3,
            root=0.88,
            tip_pow=1.20,
        )
        body.lock(
            [
                Vector((0.015 * side, -0.108, hc_z + 0.175 * hs)),
                Vector((0.088 * side, -0.132, hc_z + 0.138 * hs)),
                Vector((0.148 * side, -0.098, hc_z + 0.106 * hs)),
            ],
            width=0.052,
            thick=0.022,
            center=Vector((0.0, 0.0, hc_z + 0.09 * hs)),
            pal="hair_hi",
            samples=3,
            root=0.85,
            tip_pow=1.25,
        )

    # Slim wine-red rectangular eyeglasses
    gz = hc_z + 0.002
    gy = -0.168
    for side in (1, -1):
        cx = 0.076 * side
        body.box((cx, gy, gz + 0.027), 0.088, 0.005, 0.0036, "frame")
        body.box((cx, gy, gz - 0.026), 0.084, 0.005, 0.0034, "frame")
        body.box((cx - 0.042, gy, gz), 0.0036, 0.005, 0.054, "frame")
        body.box((cx + 0.042, gy, gz), 0.0036, 0.005, 0.054, "frame")
        body.limb(
            [
                ((0.118 * side, gy, gz + 0.018), 0.0024, 0.0024),
                ((0.166 * side, -0.090, gz + 0.014), 0.0024, 0.0024),
                ((0.172 * side, -0.005, gz + 0.006), 0.0024, 0.0024),
            ],
            "frame",
            segs=4,
        )
    body.box((0.0, gy, gz + 0.014), 0.068, 0.005, 0.0036, "frame")

    _add_neck(body, hs, r_bot=0.052, r_top=0.044)
    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "blouse",
        "blazer",
        "blazer_dk",
        open_v=True,
        belt_pal="belt",
        buckle_pal="silver",
        pelvis_pal="skirt",
    )

    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.014 * side, torso_sec.front_y(0.014, 1.104 * hs), 1.104 * hs)),
                Vector((0.056 * side, torso_sec.front_y(0.056, 1.090 * hs) - 0.002, 1.090 * hs)),
                Vector((0.044 * side, torso_sec.front_y(0.044, 1.052 * hs) - 0.004, 1.052 * hs)),
                Vector((0.010 * side, torso_sec.front_y(0.010, 1.088 * hs) - 0.002, 1.088 * hs)),
            ],
            Vector((0.0, -0.006, 0.0)),
            "blouse",
            "blouse_dk",
        )
    _add_notched_lapels(body, torso_sec, hs, "blazer_hi", "blazer")
    for bz in (0.905, 0.840):
        body.mat_kind = "metal"
        body.octa((0.028, torso_sec.front_y(0.028, bz * hs) - 0.006, bz * hs), 0.010, 0.007, 0.010, "silver")
        body.mat_kind = None

    body.tag = "hips"
    skirt_rings = []
    for rz, r_base, amp in ((0.77 * hs, 1.02, 0.0), (0.67 * hs, 1.15, 0.008), (0.56 * hs, 1.28, 0.014)):
        row = []
        for i in range(16):
            ang = -math.pi / 2 + 2 * math.pi * i / 16
            mod = 1.0 + amp * math.cos(8 * ang) / 0.18
            row.append(Vector((0.166 * r_base * mod * math.cos(ang), 0.122 * r_base * mod * math.sin(ang), rz)))
        skirt_rings.append(row)
    body.loft(skirt_rings, lambda k, _i: "skirt_dk" if k == 0 else "skirt", cap_end="skirt_dk")

    build_npcs.add_standard_limbs(
        body,
        hs,
        "blazer",
        "blazer",
        "skin",
        "tights",
        "tights_dk",
        "boot",
        "sole",
        cuff_pal="blouse",
        shoe_accent="blazer_hi",
        shoe_style="boot",
    )

    core.finalize(body, mat_pal, col, seed=311, jitter=0.020, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("LoreleiJoe", col, hs)
    return build_npcs.export_npc("lorelei_joe", arm, target_z=0.81, face_target=head_c)


# --------------------------------------------------------------------------------------
# 2. Bruno Joe (~1.68 m): towering martial artist, spiky dark hair, sleeveless dark gi,
#    broad chest, martial belt with dangling sash ends, baggy gi pants, wrapped boots
# --------------------------------------------------------------------------------------
def build_bruno_joe() -> np.ndarray:
    hs = 1.04
    hc_z = HEAD_OFFSET_Z * hs
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#1b1822",
        "hair_hi": "#302b3c",
        "gi": "#27272a",
        "gi_hi": "#3f3f46",
        "gi_dk": "#18181b",
        "belt": "#451a03",
        "belt_dk": "#271002",
        "pants": "#27272a",
        "pants_dk": "#18181b",
        "boot": "#1f2937",
        "sole": "#0f172a",
        "wrap": "#d6d3d1",
    }
    col = core.reset_scene_state(pal, build_npcs.HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials("Mat_BrunoJoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_BrunoFace")

    head_c = (0.0, 0.0, hc_z)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Bruno_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=302, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Bruno_Body")
    body.tag = "head"
    _add_hair_cap(body, hc_z, "hair", "hair", z_start_off=-0.11, z_top_off=0.266)

    hair_locks = [
        ([Vector((0.0, -0.02, hc_z + 0.19 * hs)), Vector((0.0, -0.03, hc_z + 0.32 * hs)), Vector((0.0, 0.02, hc_z + 0.43 * hs))], 0.108, 0.058, "hair_hi"),
        ([Vector((0.09, -0.02, hc_z + 0.17 * hs)), Vector((0.17, -0.02, hc_z + 0.29 * hs)), Vector((0.25, 0.02, hc_z + 0.38 * hs))], 0.092, 0.050, "hair_hi"),
        ([Vector((-0.09, -0.02, hc_z + 0.17 * hs)), Vector((-0.17, -0.02, hc_z + 0.29 * hs)), Vector((-0.25, 0.02, hc_z + 0.38 * hs))], 0.092, 0.050, "hair_hi"),
        ([Vector((0.13, 0.04, hc_z + 0.11 * hs)), Vector((0.22, 0.09, hc_z + 0.19 * hs)), Vector((0.29, 0.14, hc_z + 0.25 * hs))], 0.082, 0.044, "hair"),
        ([Vector((-0.13, 0.04, hc_z + 0.11 * hs)), Vector((-0.22, 0.09, hc_z + 0.19 * hs)), Vector((-0.29, 0.14, hc_z + 0.25 * hs))], 0.082, 0.044, "hair"),
        ([Vector((0.0, 0.09, hc_z + 0.13 * hs)), Vector((0.0, 0.18, hc_z + 0.22 * hs)), Vector((0.0, 0.27, hc_z + 0.29 * hs))], 0.094, 0.050, "hair_hi"),
        ([Vector((-0.075, -0.115, hc_z + 0.155 * hs)), Vector((-0.110, -0.155, hc_z + 0.125 * hs)), Vector((-0.135, -0.172, hc_z + 0.100 * hs))], 0.040, 0.020, "hair"),
        ([Vector((0.075, -0.115, hc_z + 0.155 * hs)), Vector((0.110, -0.155, hc_z + 0.125 * hs)), Vector((0.135, -0.172, hc_z + 0.100 * hs))], 0.040, 0.020, "hair"),
        ([Vector((0.0, -0.120, hc_z + 0.170 * hs)), Vector((0.008, -0.155, hc_z + 0.138 * hs)), Vector((0.014, -0.170, hc_z + 0.112 * hs))], 0.038, 0.018, "hair_hi"),
    ]
    for path, w, th, pk in hair_locks:
        body.lock(path, width=w, thick=th, center=Vector((0.0, 0.0, hc_z + 0.07 * hs)), pal=pk, samples=2, root=0.82, tip_pow=1.35)
    _add_sideburns(body, hc_z, hs, "hair")

    _add_neck(body, hs, r_bot=0.064, r_top=0.052)

    torso_sec = core.Sec(
        [
            (0.700 * hs, 0.002, 0.162, 0.116, 0.124),
            (0.790 * hs, 0.002, 0.154, 0.112, 0.118),
            (0.900 * hs, -0.002, 0.188, 0.136, 0.136),
            (0.990 * hs, -0.004, 0.206, 0.144, 0.142),
            (1.055 * hs, 0.000, 0.194, 0.128, 0.130),
            (1.105 * hs, 0.004, 0.122, 0.092, 0.096),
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
            if (k == 3 and i in (0, 15)) or (k == 4 and i in (0, 1, 14, 15)):
                pk = "skin"
            else:
                pk = "gi_dk" if k == 0 else "gi"
            body.face((a[i], a[j], b[j], b[i]), pk)
    body.face(t_rings[0][::-1], "gi_dk")
    body.face(t_rings[-1], "skin")

    body.tag = "hips"
    pelvis_sec = core.Sec(
        [
            (0.605 * hs, 0.002, 0.074, 0.070, 0.076),
            (0.640 * hs, 0.002, 0.150, 0.102, 0.112),
            (0.680 * hs, 0.002, 0.160, 0.112, 0.120),
            (0.718 * hs, 0.002, 0.162, 0.116, 0.124),
        ],
        pf=0.86,
        pb=0.90,
    )
    body.loft([pelvis_sec.ring(z, 16) for z in pelvis_sec.z], "pants", cap_start="pants", cap_end="pants")

    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.004 * side, torso_sec.front_y(0.004, 0.79 * hs) - 0.004, 0.79 * hs)),
                Vector((0.044 * side, torso_sec.front_y(0.044, 0.79 * hs) - 0.004, 0.79 * hs)),
                Vector((0.080 * side, torso_sec.front_y(0.080, 1.075 * hs) - 0.004, 1.075 * hs)),
                Vector((0.044 * side, torso_sec.front_y(0.044, 1.100 * hs) - 0.003, 1.100 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            "gi_hi",
            "gi_dk",
        )
        body.sphere((0.184 * side, 0.002, 1.045 * hs), 0.062, 0.068, 0.040, "gi_hi", segs=10, rings=4)

    body.tag = "spine"
    body.loft(
        [torso_sec.ring(0.735 * hs, 16, grow=0.010), torso_sec.ring(0.790 * hs, 16, grow=0.010)],
        "belt",
        cap_start="belt_dk",
        cap_end="belt_dk",
    )
    fy_knot = torso_sec.front_y(0.0, 0.762 * hs) - 0.014
    body.octa((0.0, fy_knot, 0.762 * hs), 0.032, 0.018, 0.028, "belt_dk")
    body.tag = "hips"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.012 * side, fy_knot - 0.004, 0.750 * hs)),
                Vector((0.042 * side, fy_knot - 0.004, 0.742 * hs)),
                Vector((0.072 * side, fy_knot - 0.014, 0.565 * hs)),
                Vector((0.032 * side, fy_knot - 0.014, 0.578 * hs)),
            ],
            Vector((0.0, 0.012, 0.0)),
            "belt",
            "belt_dk",
        )

    build_npcs.add_standard_limbs(
        body,
        hs,
        "skin",
        "skin",
        "skin",
        "pants",
        "pants_dk",
        "boot",
        "sole",
        cuff_pal="skin",
        shoe_accent="wrap",
        shoe_style="trail_boot",
    )
    for side, tag_f, tag_s in ((1, "forearm_l", "shin_l"), (-1, "forearm_r", "shin_r")):
        body.tag = tag_f
        body.limb(
            [
                ((0.241 * side, -0.018, 0.768 * hs), 0.041, 0.042),
                ((0.244 * side, -0.024, 0.720 * hs), 0.037, 0.038),
            ],
            "gi_dk",
            segs=10,
            cap_start="gi_hi",
            cap_end="gi_dk",
        )
        body.tag = tag_s
        body.limb(
            [
                ((0.098 * side, 0.006, 0.290 * hs), 0.074, 0.080),
                ((0.098 * side, 0.004, 0.205), 0.068, 0.074),
            ],
            "gi_hi",
            segs=12,
            cap_start="gi",
            cap_end="gi_dk",
        )

    core.finalize(body, mat_pal, col, seed=312, jitter=0.022, shade_min=0.76, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("BrunoJoe", col, hs)
    return build_npcs.export_npc("bruno_joe", arm, target_z=0.84, face_target=head_c)


# --------------------------------------------------------------------------------------
# 3. Agatha Joe (~1.58 m): Ghost-type elder, silver hair bun + swept side locks,
#    regal violet/lavender high-collar cloak dress & gold brooch, dark loafers
# --------------------------------------------------------------------------------------
def build_agatha_joe() -> np.ndarray:
    hs = 0.97
    hc_z = HEAD_OFFSET_Z * hs
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#cbd5e1",
        "hair_hi": "#f1f5f9",
        "hair_dk": "#94a3b8",
        "cloak": "#5b21b6",
        "cloak_hi": "#7c3aed",
        "cloak_dk": "#3b0764",
        "lavender": "#ddd6fe",
        "gold": "#fbbf24",
        "crystal_rose": "#ec4899",
        "pants": "#2e1065",
        "pants_dk": "#1e0a45",
        "shoe": "#1e1b2e",
        "sole": "#0f0e17",
    }
    col = core.reset_scene_state(pal, build_npcs.HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials("Mat_AgathaJoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_AgathaFace")

    head_c = (0.0, 0.0, hc_z)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Agatha_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=303, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Agatha_Body")
    body.tag = "head"
    _add_hair_cap(body, hc_z, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.262)

    body.sphere((0.0, 0.110, hc_z + 0.240), 0.095, 0.092, 0.088, "hair_hi", segs=10, rings=5)
    body.mat_kind = "metal"
    body.loft(
        [
            core.ellipse_ring(0.0, 0.095, hc_z + 0.195, 0.084, 0.084, 10),
            core.ellipse_ring(0.0, 0.100, hc_z + 0.215, 0.088, 0.088, 10),
        ],
        "gold",
    )
    body.mat_kind = None

    for side in (1, -1):
        body.lock(
            [
                Vector((0.015 * side, -0.115, hc_z + 0.175 * hs)),
                Vector((0.125 * side, -0.090, hc_z + 0.145 * hs)),
                Vector((0.175 * side, 0.025, hc_z + 0.105 * hs)),
            ],
            width=0.062,
            thick=0.032,
            center=Vector((0.0, 0.0, hc_z + 0.07 * hs)),
            pal="hair_hi",
            samples=3,
            root=0.86,
            tip_pow=1.20,
        )
        body.lock(
            [
                Vector((0.160 * side, -0.022, hc_z + 0.105 * hs)),
                Vector((0.172 * side, -0.020, hc_z + 0.018 * hs)),
                Vector((0.152 * side, 0.010, hc_z - 0.070 * hs)),
            ],
            width=0.048,
            thick=0.024,
            center=Vector((0.0, 0.0, hc_z + 0.01 * hs)),
            pal="hair",
            samples=2,
            root=0.84,
            tip_pow=1.30,
        )

    _add_neck(body, hs, r_bot=0.050, r_top=0.042)
    _add_high_collar(
        body,
        hs,
        pal_out="cloak",
        pal_in="cloak_dk",
        pal_rim="lavender",
        z_bot=1.085 * hs,
        z_top=1.185 * hs,
        rx_bot=0.130,
        rx_top=0.180,
        ry_bot=0.112,
        ry_top=0.156,
    )

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "lavender",
        "cloak",
        "cloak_dk",
        open_v=True,
        belt_pal="cloak_dk",
        buckle_pal="gold",
        pelvis_pal="cloak_dk",
    )

    build_npcs.add_cape(
        body,
        hs,
        z_top=1.08 * hs,
        z_bot=0.24 * hs,
        w_top=0.19,
        w_bot=0.36,
        pal_outer="cloak",
        pal_inner="cloak_dk",
        arch_back=0.10,
        scalloped=True,
    )
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.044 * side, torso_sec.front_y(0.044, 0.96 * hs) - 0.002, 0.96 * hs)),
                Vector((0.084 * side, torso_sec.front_y(0.084, 0.99 * hs) - 0.004, 0.99 * hs)),
                Vector((0.104 * side, torso_sec.front_y(0.104, 1.09 * hs) - 0.003, 1.09 * hs)),
                Vector((0.064 * side, torso_sec.front_y(0.064, 1.10 * hs) - 0.002, 1.10 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            "cloak_hi",
            "cloak_dk",
        )
        body.sphere((0.178 * side, 0.004, 1.050 * hs), 0.058, 0.064, 0.036, "cloak_hi", segs=10, rings=4)

    fy_br = torso_sec.front_y(0.0, 1.045 * hs) - 0.008
    body.mat_kind = "metal"
    body.octa((0.0, fy_br, 1.045 * hs), 0.030, 0.014, 0.032, "gold")
    body.mat_kind = None
    body.octa((0.0, fy_br - 0.008, 1.045 * hs), 0.016, 0.010, 0.018, "crystal_rose")

    skirt_outer, skirt_inner = [], []
    for z_s, rad_s, tag_s in (
        (0.77 * hs, 1.02, "spine"),
        (0.62 * hs, 1.16, "hips"),
        (0.46 * hs, 1.30, "hips"),
        (0.28 * hs, 1.42, "hips"),
    ):
        body.tag = tag_s
        o_row, i_row = [], []
        for s_i in range(11):
            ang = math.radians(-58 + 296 * s_i / 10)
            rx = 0.172 * rad_s
            ry = (0.120 if math.sin(ang) < 0 else 0.132) * rad_s
            x = math.cos(ang) * rx
            y = 0.005 + math.sin(ang) * ry
            o_row.append(Vector((x, y, z_s)))
            i_row.append(Vector((x * 0.92, y * 0.92, z_s)))
        skirt_outer.append(o_row)
        skirt_inner.append(i_row)
    body.shell(skirt_outer, skirt_inner, "cloak", "cloak_dk", "lavender")

    build_npcs.add_standard_limbs(
        body,
        hs,
        "cloak",
        "cloak_hi",
        "skin",
        "pants",
        "pants_dk",
        "shoe",
        "sole",
        cuff_pal="lavender",
        shoe_accent="gold",
        shoe_style="loafer",
    )

    core.finalize(body, mat_pal, col, seed=313, jitter=0.020, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("AgathaJoe", col, hs)
    return build_npcs.export_npc("agatha_joe", arm, target_z=0.79, face_target=head_c)


# --------------------------------------------------------------------------------------
# 4. Lance Joe (~1.67 m): Dragon Master, iconic spiky crimson hair, high-collared
#    midnight-navy & gold-trimmed uniform, crimson-lined Dragon Cape, bandolier, royal boots
# --------------------------------------------------------------------------------------
def build_lance_joe() -> np.ndarray:
    hs = 1.03
    hc_z = HEAD_OFFSET_Z * hs
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#b91c1c",
        "hair_hi": "#ef4444",
        "hair_dk": "#7f1d1d",
        "navy": "#0f172a",
        "navy_hi": "#1e293b",
        "crimson": "#991b1b",
        "crimson_hi": "#dc2626",
        "gold": "#fbbf24",
        "gold_dk": "#d97706",
        "belt": "#1e1b24",
        "pants": "#0f172a",
        "pants_dk": "#090d16",
        "boot": "#0f172a",
        "sole": "#090d16",
    }
    col = core.reset_scene_state(pal, build_npcs.HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials("Mat_LanceJoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_LanceFace")

    head_c = (0.0, 0.0, hc_z)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Lance_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=304, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Lance_Body")
    body.tag = "head"
    _add_hair_cap(body, hc_z, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.266)

    hair_locks = [
        ([Vector((0.0, -0.02, hc_z + 0.19 * hs)), Vector((0.01, -0.03, hc_z + 0.32 * hs)), Vector((0.02, 0.03, hc_z + 0.44 * hs))], 0.116, 0.062, "hair_hi"),
        ([Vector((0.08, -0.02, hc_z + 0.17 * hs)), Vector((0.17, -0.02, hc_z + 0.29 * hs)), Vector((0.27, 0.04, hc_z + 0.38 * hs))], 0.098, 0.052, "hair_hi"),
        ([Vector((-0.08, -0.02, hc_z + 0.17 * hs)), Vector((-0.17, -0.02, hc_z + 0.29 * hs)), Vector((-0.27, 0.04, hc_z + 0.38 * hs))], 0.098, 0.052, "hair_hi"),
        ([Vector((0.12, 0.02, hc_z + 0.11 * hs)), Vector((0.23, 0.06, hc_z + 0.19 * hs)), Vector((0.33, 0.11, hc_z + 0.26 * hs))], 0.090, 0.048, "hair"),
        ([Vector((-0.12, 0.02, hc_z + 0.11 * hs)), Vector((-0.23, 0.06, hc_z + 0.19 * hs)), Vector((-0.33, 0.11, hc_z + 0.26 * hs))], 0.090, 0.048, "hair"),
        ([Vector((0.0, 0.09, hc_z + 0.13 * hs)), Vector((0.0, 0.19, hc_z + 0.21 * hs)), Vector((0.0, 0.28, hc_z + 0.29 * hs))], 0.098, 0.052, "hair_hi"),
        ([Vector((0.10, 0.10, hc_z + 0.03 * hs)), Vector((0.19, 0.18, hc_z + 0.07 * hs)), Vector((0.26, 0.25, hc_z + 0.11 * hs))], 0.078, 0.040, "hair_dk"),
        ([Vector((-0.10, 0.10, hc_z + 0.03 * hs)), Vector((-0.19, 0.18, hc_z + 0.07 * hs)), Vector((-0.26, 0.25, hc_z + 0.11 * hs))], 0.078, 0.040, "hair_dk"),
        ([Vector((-0.075, -0.115, hc_z + 0.155 * hs)), Vector((-0.108, -0.155, hc_z + 0.125 * hs)), Vector((-0.132, -0.175, hc_z + 0.100 * hs))], 0.040, 0.020, "hair"),
        ([Vector((0.075, -0.115, hc_z + 0.155 * hs)), Vector((0.108, -0.155, hc_z + 0.125 * hs)), Vector((0.132, -0.175, hc_z + 0.100 * hs))], 0.040, 0.020, "hair"),
    ]
    for path, w, th, pk in hair_locks:
        body.lock(path, width=w, thick=th, center=Vector((0.0, 0.0, hc_z + 0.07 * hs)), pal=pk, samples=2, root=0.84, tip_pow=1.35)
    _add_sideburns(body, hc_z, hs, "hair_dk")

    _add_neck(body, hs, r_bot=0.058, r_top=0.048)
    _add_high_collar(
        body,
        hs,
        pal_out="navy",
        pal_in="crimson_hi",
        pal_rim="gold",
        z_bot=1.090 * hs,
        z_top=1.188 * hs,
        rx_bot=0.130,
        rx_top=0.182,
        ry_bot=0.112,
        ry_top=0.158,
    )

    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "navy_hi",
        "navy",
        "navy",
        open_v=False,
        belt_pal="belt",
        buckle_pal="gold",
        pelvis_pal="pants",
    )

    build_npcs.add_cape(
        body,
        hs,
        z_top=1.10 * hs,
        z_bot=0.24 * hs,
        w_top=0.22,
        w_bot=0.40,
        pal_outer="navy",
        pal_inner="crimson_hi",
        arch_back=0.13,
        scalloped=True,
    )

    body.tag = "chest"
    for side in (1, -1):
        body.loft(
            [
                core.ellipse_ring(0.182 * side, 0.004, 1.034 * hs, 0.072, 0.080, 10),
                core.ellipse_ring(0.204 * side, 0.004, 1.076 * hs, 0.066, 0.074, 10),
                core.ellipse_ring(0.222 * side, 0.004, 1.108 * hs, 0.040, 0.046, 10),
            ],
            lambda k, _i: "gold" if k == 0 else "navy_hi",
            cap_end="gold",
        )
        body.mat_kind = "metal"
        body.octa((0.125 * side, torso_sec.front_y(0.125, 1.055 * hs) - 0.006, 1.055 * hs), 0.020, 0.012, 0.020, "gold")
        body.mat_kind = None

    for rz, hw in ((1.035, 0.115), (0.975, 0.110), (0.915, 0.102)):
        body.mat_kind = "metal"
        body.plate(
            [
                Vector((-hw, torso_sec.front_y(-hw, rz * hs) - 0.003, rz * hs)),
                Vector((hw, torso_sec.front_y(hw, rz * hs) - 0.003, rz * hs)),
                Vector((hw, torso_sec.front_y(hw, (rz + 0.016) * hs) - 0.003, (rz + 0.016) * hs)),
                Vector((-hw, torso_sec.front_y(-hw, (rz + 0.016) * hs) - 0.003, (rz + 0.016) * hs)),
            ],
            Vector((0.0, -0.008, 0.0)),
            "gold",
            "gold_dk",
        )
        body.mat_kind = None

    band_pts = [
        (0.110, 1.075 * hs, "chest"),
        (0.045, 0.990 * hs, "chest"),
        (-0.025, 0.900 * hs, "spine"),
        (-0.095, 0.805 * hs, "spine"),
    ]
    for i in range(len(band_pts) - 1):
        x0, z0, tg0 = band_pts[i]
        x1, z1, _tg1 = band_pts[i + 1]
        body.tag = tg0
        body.plate(
            [
                Vector((x0 - 0.022, torso_sec.front_y(x0 - 0.022, z0) - 0.006, z0)),
                Vector((x0 + 0.022, torso_sec.front_y(x0 + 0.022, z0) - 0.006, z0)),
                Vector((x1 + 0.022, torso_sec.front_y(x1 + 0.022, z1) - 0.006, z1)),
                Vector((x1 - 0.022, torso_sec.front_y(x1 - 0.022, z1) - 0.006, z1)),
            ],
            Vector((0.0, -0.009, 0.0)),
            "crimson",
            "gold_dk",
        )
    for bx, bz, tg in ((0.065, 1.015 * hs, "chest"), (0.005, 0.935 * hs, "spine"), (-0.058, 0.855 * hs, "spine")):
        body.tag = tg
        body.mat_kind = "metal"
        body.octa((bx, torso_sec.front_y(bx, bz) - 0.016, bz), 0.014, 0.009, 0.014, "gold")
        body.mat_kind = None

    build_npcs.add_standard_limbs(
        body,
        hs,
        "navy",
        "navy_hi",
        "skin",
        "pants",
        "pants_dk",
        "boot",
        "sole",
        cuff_pal="gold",
        shoe_accent="gold",
        shoe_style="royal_boot",
    )

    core.finalize(body, mat_pal, col, seed=314, jitter=0.022, shade_min=0.76, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("LanceJoe", col, hs)
    return build_npcs.export_npc("lance_joe", arm, target_z=0.84, face_target=head_c)


# --------------------------------------------------------------------------------------
# 5. Scientist Joe (~1.62 m): Silph/Cinnabar/Museum researcher — neat chestnut hair,
#    crisp lab coat with chest pocket ID badge/clipboard over sky-blue shirt, teal tie,
#    dark slacks, dress shoes
# --------------------------------------------------------------------------------------
def build_scientist_joe() -> np.ndarray:
    hs = 1.00
    hc_z = HEAD_OFFSET_Z * hs
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#6b3e26",
        "hair_hi": "#8b5a3c",
        "hair_dk": "#4a2816",
        "coat": "#f8fafc",
        "coat_dk": "#cbd5e1",
        "shirt": "#7dd3fc",
        "shirt_hi": "#bae6fd",
        "tie": "#0f766e",
        "tie_dk": "#115e59",
        "badge": "#e2e8f0",
        "badge_blue": "#0284c7",
        "pen": "#0284c7",
        "silver": "#94a3b8",
        "pants": "#1e293b",
        "pants_dk": "#0f172a",
        "shoe": "#1e293b",
        "sole": "#0f172a",
    }
    col = core.reset_scene_state(pal, build_npcs.HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials("Mat_ScientistJoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_ScientistFace")

    head_c = (0.0, 0.0, hc_z)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Scientist_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=305, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Scientist_Body")
    body.tag = "head"
    _add_hair_cap(body, hc_z, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.262)

    body.lock(
        [
            Vector((-0.035, -0.105, hc_z + 0.16)),
            Vector((0.025, -0.020, hc_z + 0.27)),
            Vector((0.040, 0.085, hc_z + 0.26)),
        ],
        width=0.125,
        thick=0.050,
        center=Vector((0.0, 0.0, hc_z + 0.10)),
        pal="hair_hi",
        samples=3,
        root=0.82,
        tip_pow=1.15,
    )
    for side in (1, -1):
        body.lock(
            [
                Vector((0.060 * side, -0.115, hc_z + 0.150 * hs)),
                Vector((0.115 * side, -0.145, hc_z + 0.122 * hs)),
                Vector((0.145 * side, -0.120, hc_z + 0.100 * hs)),
            ],
            width=0.044,
            thick=0.020,
            center=Vector((0.0, 0.0, hc_z + 0.07 * hs)),
            pal="hair",
            samples=2,
            root=0.82,
            tip_pow=1.35,
        )
        body.lock(
            [
                Vector((0.095 * side, -0.085, hc_z + 0.14)),
                Vector((0.142 * side, -0.030, hc_z + 0.19)),
                Vector((0.148 * side, 0.050, hc_z + 0.21)),
            ],
            width=0.052,
            thick=0.024,
            center=Vector((0.0, 0.0, hc_z + 0.10)),
            pal="hair",
            samples=2,
            root=0.85,
            tip_pow=1.2,
        )
    _add_sideburns(body, hc_z, hs, "hair")

    _add_neck(body, hs, r_bot=0.055, r_top=0.046)
    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "shirt",
        "coat",
        "coat",
        open_v=True,
        pelvis_pal="pants",
    )
    _add_shirt_collar_and_tie(body, torso_sec, hs, "shirt_hi", "tie", "tie_dk", z_tip=0.945)
    _add_notched_lapels(body, torso_sec, hs, "coat", "coat_dk")

    body.tag = "chest"
    body.plate(
        [
            Vector((-0.130, torso_sec.front_y(0.130, 0.935 * hs) - 0.003, 0.935 * hs)),
            Vector((-0.080, torso_sec.front_y(0.080, 0.935 * hs) - 0.003, 0.935 * hs)),
            Vector((-0.080, torso_sec.front_y(0.080, 0.985 * hs) - 0.003, 0.985 * hs)),
            Vector((-0.130, torso_sec.front_y(0.130, 0.985 * hs) - 0.003, 0.985 * hs)),
        ],
        Vector((0.0, -0.008, 0.0)),
        "coat_dk",
    )
    fy_pen = torso_sec.front_y(0.095, 0.985 * hs) - 0.006
    body.limb([((-0.095, fy_pen, 0.960 * hs), 0.0055, 0.0055), ((-0.095, fy_pen, 1.008 * hs), 0.0055, 0.0055)], "pen", segs=6)

    fy_id0 = torso_sec.front_y(0.106, 0.965 * hs) - 0.008
    body.plate(
        [
            Vector((0.082, fy_id0, 0.935 * hs)),
            Vector((0.130, fy_id0, 0.935 * hs)),
            Vector((0.130, fy_id0, 0.992 * hs)),
            Vector((0.082, fy_id0, 0.992 * hs)),
        ],
        Vector((0.0, -0.007, 0.0)),
        "badge",
        "silver",
    )
    body.plate(
        [
            Vector((0.086, fy_id0 - 0.008, 0.972 * hs)),
            Vector((0.126, fy_id0 - 0.008, 0.972 * hs)),
            Vector((0.126, fy_id0 - 0.008, 0.988 * hs)),
            Vector((0.086, fy_id0 - 0.008, 0.988 * hs)),
        ],
        Vector((0.0, -0.003, 0.0)),
        "badge_blue",
    )

    skirt_outer, skirt_inner = [], []
    for z_s, rad_s, tag_s in (
        (0.77 * hs, 1.02, "spine"),
        (0.64 * hs, 1.12, "hips"),
        (0.51 * hs, 1.24, "hips"),
        (0.39 * hs, 1.34, "hips"),
    ):
        body.tag = tag_s
        o_row, i_row = [], []
        for s_i in range(11):
            ang = math.radians(-48 + 276 * s_i / 10)
            rx = 0.172 * rad_s
            ry = (0.118 if math.sin(ang) < 0 else 0.130) * rad_s
            x = math.cos(ang) * rx
            y = 0.005 + math.sin(ang) * ry
            o_row.append(Vector((x, y, z_s)))
            i_row.append(Vector((x * 0.92, y * 0.92, z_s)))
        skirt_outer.append(o_row)
        skirt_inner.append(i_row)
    body.shell(skirt_outer, skirt_inner, "coat", "coat_dk", "coat_dk")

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
        cuff_pal="coat",
        shoe_accent="coat_dk",
        shoe_style="dress_shoe",
    )

    core.finalize(body, mat_pal, col, seed=315, jitter=0.020, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("ScientistJoe", col, hs)
    return build_npcs.export_npc("scientist_joe", arm, target_z=0.81, face_target=head_c)


# --------------------------------------------------------------------------------------
# 6. Safari Warden (~1.63 m): Fuchsia Safari Zone Warden — tan pith/safari helmet,
#    khaki safari tunic with twin chest pockets & belt, khaki shorts, trail boots
# --------------------------------------------------------------------------------------
def build_safari_warden() -> np.ndarray:
    hs = 1.01
    hc_z = HEAD_OFFSET_Z * hs
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#5c4a3d",
        "hair_dk": "#3d3027",
        "helmet": "#e6d5a7",
        "helmet_dk": "#c7b17b",
        "band": "#785333",
        "tunic": "#c8b078",
        "tunic_dk": "#a38b54",
        "shirt": "#f5f0dc",
        "brass": "#eab308",
        "buckle": "#eab308",
        "shorts": "#9c8452",
        "socks": "#e5e7eb",
        "boot": "#6b4423",
        "sole": "#2e1d0f",
    }
    col = core.reset_scene_state(pal, build_npcs.HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials("Mat_SafariWarden")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_SafariFace")

    head_c = (0.0, 0.0, hc_z)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Safari_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=306, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Safari_Body")
    body.tag = "head"
    _add_hair_cap(body, hc_z, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.255)
    _add_sideburns(body, hc_z, hs, "hair")

    # Tan pith/safari helmet seated snugly above brows (z >= hc_z + 0.106*hs)
    brim_top, brim_bot = [], []
    for r, rad in ((0, 0.184), (1, 0.244), (2, 0.304)):
        rt, rb = [], []
        for c in range(17):
            ang = -math.pi / 2 + 2 * math.pi * c / 16
            slope = -0.012 * (r / 2.0) * (0.4 + 0.6 * abs(math.sin(ang)))
            front_lift = 0.014 * max(0.0, -math.sin(ang)) * (r / 2.0)
            zb = hc_z + 0.106 * hs + slope + front_lift
            x = rad * 0.94 * math.cos(ang)
            y = 0.010 + rad * 1.12 * math.sin(ang)
            rt.append(Vector((x, y, zb + 0.012)))
            rb.append(Vector((x, y, zb)))
        brim_top.append(rt)
        brim_bot.append(rb)
    body.shell(brim_top, brim_bot, "helmet", "helmet_dk", "helmet_dk")

    crown_rings = [
        core.ellipse_ring(0.0, 0.010, hc_z + 0.110 * hs, 0.186, 0.194, 16),
        core.ellipse_ring(0.0, 0.010, hc_z + 0.152 * hs, 0.180, 0.188, 16),
        core.ellipse_ring(0.0, 0.010, hc_z + 0.218 * hs, 0.146, 0.156, 16),
        core.ellipse_ring(0.0, 0.010, hc_z + 0.262 * hs, 0.088, 0.096, 16),
    ]
    body.loft(crown_rings, lambda k, _i: "band" if k == 0 else "helmet", cap_end="helmet")
    body.sphere((0.0, 0.010, hc_z + 0.268 * hs), 0.024, 0.024, 0.014, "helmet_dk", segs=8, rings=4)
    body.mat_kind = "metal"
    body.octa((0.0, -0.182, hc_z + 0.140 * hs), 0.024, 0.010, 0.022, "brass")
    body.mat_kind = None

    _add_neck(body, hs, r_bot=0.056, r_top=0.047)
    torso_sec = build_npcs.add_torso(
        body,
        hs,
        "shirt",
        "tunic",
        "tunic_dk",
        open_v=True,
        belt_pal="band",
        buckle_pal="buckle",
        pelvis_pal="shorts",
    )

    body.tag = "chest"
    for side in (1, -1):
        # Safari shirt collar points
        body.plate(
            [
                Vector((0.016 * side, torso_sec.front_y(0.016, 1.104 * hs), 1.104 * hs)),
                Vector((0.064 * side, torso_sec.front_y(0.064, 1.092 * hs) - 0.002, 1.092 * hs)),
                Vector((0.050 * side, torso_sec.front_y(0.050, 1.052 * hs) - 0.004, 1.052 * hs)),
                Vector((0.012 * side, torso_sec.front_y(0.012, 1.088 * hs) - 0.002, 1.088 * hs)),
            ],
            Vector((0.0, -0.006, 0.0)),
            "tunic",
            "tunic_dk",
        )
        body.plate(
            [
                Vector((0.052 * side, torso_sec.front_y(0.052, 0.92 * hs) - 0.002, 0.92 * hs)),
                Vector((0.112 * side, torso_sec.front_y(0.112, 0.92 * hs) - 0.002, 0.92 * hs)),
                Vector((0.112 * side, torso_sec.front_y(0.112, 0.995 * hs) - 0.002, 0.995 * hs)),
                Vector((0.052 * side, torso_sec.front_y(0.052, 0.995 * hs) - 0.002, 0.995 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            "tunic_dk",
        )
        body.mat_kind = "metal"
        body.box((0.082 * side, torso_sec.front_y(0.082, 0.980 * hs) - 0.013, 0.980 * hs), 0.012, 0.010, 0.012, "brass")
        body.mat_kind = None
        body.plate(
            [
                Vector((0.085 * side, -0.022, 1.095 * hs)),
                Vector((0.155 * side, -0.018, 1.072 * hs)),
                Vector((0.155 * side, 0.024, 1.072 * hs)),
                Vector((0.085 * side, 0.028, 1.095 * hs)),
            ],
            Vector((0.0, 0.0, 0.010)),
            "tunic_dk",
        )

    body.tag = "hips"
    body.loft(
        [
            torso_sec.ring(0.75 * hs, 16, grow=0.005),
            torso_sec.ring(0.65 * hs, 16, grow=0.016),
        ],
        "tunic",
        cap_end="tunic_dk",
    )

    body.tag = "spine"
    for side in (1, -1):
        body.limb(
            [
                ((0.154 * side, -0.022, 0.740 * hs), 0.022, 0.030),
                ((0.158 * side, -0.022, 0.792 * hs), 0.022, 0.030),
            ],
            "band",
            segs=6,
            cap_start="sole",
            cap_end="tunic_dk",
        )
    body.sphere((-0.168, 0.018, 0.725 * hs), 0.028, 0.036, 0.042, "band", segs=8, rings=5)

    build_npcs.add_standard_limbs(
        body,
        hs,
        "tunic",
        "skin",
        "skin",
        "shorts",
        "skin",
        "boot",
        "sole",
        cuff_pal="tunic_dk",
        shoe_accent="tunic_dk",
        shoe_style="trail_boot",
        shorts=True,
    )

    core.finalize(body, mat_pal, col, seed=316, jitter=0.022, shade_min=0.77, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips("SafariWarden", col, hs)
    return build_npcs.export_npc("safari_warden", arm, target_z=0.82, face_target=head_c)


def main():
    os.makedirs(core.PREVIEW_DIR, exist_ok=True)
    os.makedirs(build_npcs.NPCS_OUT_DIR, exist_ok=True)
    rows = [
        build_lorelei_joe(),
        build_bruno_joe(),
        build_agatha_joe(),
        build_lance_joe(),
        build_scientist_joe(),
        build_safari_warden(),
    ]
    sheet = np.vstack(rows)
    core._save_png(sheet, os.path.join(core.PREVIEW_DIR, "npcs_league_sheet.png"))
    print("All 6 League/Story NPCs built and previewed successfully.")


if __name__ == "__main__":
    main()
