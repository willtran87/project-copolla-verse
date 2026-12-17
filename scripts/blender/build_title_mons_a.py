"""Build and export 6 Gen 1 Title Screen Joe-faced creatures (Batch A) in Blender 5.1.

Creatures:
  1. weedlejoe   (#013 Weedle)     tan segmented caterpillar with glossy bands, pink bead feet, chin-nose puff, horn & stinger
  2. nidoranjoe  (#032 Nidoran♂)   compact lavender quadruped with organic spots, sculpted teal-lined ears, horn & barbs
  3. scytherjoe  (#123 Scyther)    sleek emerald bipedal mantis with beveled chitin plates, ivory scythes, veined wings & 3-crest head
  4. clefairyjoe (#035 Clefairy)   plump pastel-pink fairy with brown-tipped ears, spiral forehead curl, ruffled wings & spiral tail
  5. rhydonjoe   (#112 Rhydon)     broad slate-grey armored bipedal rhino with spiraling drill horn, beveled armor & jagged spine
  6. abrajoe     (#063 Abra)       golden-yellow psychic fox with tall ears, beveled brown armor & sculpted ringed tail

Every creature wears Joe's exact 1024px face via `joe_face.py`, faces -Y, is grounded at Z=0,
and exports 4 NLA clips in exact order: Idle, Walk, Attack, Hit.
"""

from __future__ import annotations

import math
import os
import sys

from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, joe_face  # noqa: E402
from blender.build_creatures import bake_and_finish, make_w_dict  # noqa: E402
from blender.build_creatures_ext import add_biped_leg, add_quad_leg, setup_creature  # noqa: E402


def _add_tapered_horn(
    part: core.Part,
    base: tuple[float, float, float],
    mid: tuple[float, float, float],
    tip: tuple[float, float, float],
    r_base: float,
    r_mid: float,
    pal_collar: str,
    pal_horn: str,
    segs: int = 6,
):
    """Build a crisp faceted curved glossy horn with a beveled dark base collar."""
    vb, vm, vt = Vector(base), Vector(mid), Vector(tip)
    collar_top = vb.lerp(vm, 0.30)
    part.cone(vb, collar_top, r_base, pal_collar, segs=segs, r_tip=r_base * 0.84)
    part.limb(
        [
            (collar_top, r_base * 0.82, r_base * 0.82),
            (vm, r_mid, r_mid),
            (vm.lerp(vt, 0.55), r_mid * 0.52, r_mid * 0.52),
            (vt, 0.004, 0.004),
        ],
        pal_horn,
        segs=segs,
        cap_start=pal_collar,
        cap_end=pal_horn,
        smooth_path=False,
    )


# ======================================================================================
# 1. WEEDLEJOE (#013 Weedle) — tan segmented caterpillar with horn, stinger & pink feet
# ======================================================================================
def build_weedlejoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "tan": "#d6a461",
        "tan_hi": "#eab977",
        "tan_dk": "#a8763b",
        "chitin_band": "#b37c3d",
        "pink_nose": "#f296a0",
        "pink_foot": "#ea7f8c",
        "horn": "#f7efd8",
        "horn_dk": "#d8caa8",
    }
    tags = ["root", "body", "head", "mid", "tail"]
    head_c = (0.0, -0.30, 0.42)
    head_s = (0.90, 0.88, 0.88)
    col, mat_pal, body = setup_creature(
        "weedlejoe",
        "Weedlejoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=1401,
        cowl_main="tan",
        cowl_accent="tan_hi",
        cowl_extra=0.022,
    )

    # Sharp glossy cream forehead horn rooted cleanly above Joe's hairline (hairline ~0.581, crown ~0.627)
    body.tag = "head"
    _add_tapered_horn(
        body,
        (0.0, -0.30, 0.602),
        (0.0, -0.38, 0.745),
        (0.0, -0.46, 0.880),
        0.048,
        0.027,
        "horn_dk",
        "horn",
        segs=6,
    )

    # Signature Weedle pink button nose tucked cleanly below Joe's chin (face stays 100% open)
    body.sphere((0.0, -0.342, 0.214), 0.052, 0.050, 0.040, "pink_nose", segs=10, rings=6)

    # Curving segmented tan caterpillar segments with subtle glossy inter-segment chitin bands
    seg_specs = [
        ("body", (0.0, -0.21, 0.250), (0.148, 0.126, 0.134), "tan", 12, 6),
        ("body", (0.0, -0.14, 0.216), (0.136, 0.064, 0.122), "chitin_band", 10, 5),
        ("body", (0.0, -0.065, 0.186), (0.164, 0.132, 0.142), "tan_hi", 12, 6),
        ("mid", (0.0, 0.012, 0.178), (0.142, 0.060, 0.124), "chitin_band", 10, 5),
        ("mid", (0.0, 0.088, 0.175), (0.166, 0.134, 0.140), "tan", 12, 6),
        ("mid", (0.0, 0.164, 0.182), (0.136, 0.058, 0.118), "chitin_band", 10, 5),
        ("mid", (0.0, 0.238, 0.195), (0.154, 0.128, 0.134), "tan_hi", 12, 6),
        ("tail", (0.0, 0.312, 0.212), (0.118, 0.054, 0.104), "chitin_band", 10, 5),
        ("tail", (0.0, 0.388, 0.235), (0.134, 0.118, 0.118), "tan", 12, 6),
        ("tail", (0.0, 0.454, 0.260), (0.098, 0.048, 0.090), "chitin_band", 10, 5),
        ("tail", (0.0, 0.518, 0.285), (0.104, 0.098, 0.098), "tan_hi", 10, 6),
    ]
    for tag, ctr, rads, pkey, s_cnt, r_cnt in seg_specs:
        body.tag = tag
        body.sphere(ctr, rads[0], rads[1], rads[2], pkey, segs=s_cnt, rings=r_cnt)

    # Sharp glossy cream tail stinger
    body.tag = "tail"
    _add_tapered_horn(
        body,
        (0.0, 0.56, 0.300),
        (0.0, 0.69, 0.380),
        (0.0, 0.82, 0.465),
        0.048,
        0.025,
        "horn_dk",
        "horn",
        segs=6,
    )

    # Pairs of plump pink pod feet tucked snugly under caterpillar segments at Z=0
    for tag, fy in (("body", -0.14), ("body", -0.02), ("mid", 0.10), ("mid", 0.22)):
        body.tag = tag
        for side in (1, -1):
            body.sphere((0.100 * side, fy, 0.040), 0.042, 0.045, 0.040, "pink_foot", segs=8, rings=5)

    core.finalize(body, mat_pal, col, seed=1402, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.04, 0.12), (0.0, 0.04, 0.26)),
        ("Body", "Root", (0.0, -0.02, 0.18), (0.0, -0.22, 0.26)),
        ("Head", "Body", (0.0, -0.24, 0.28), (0.0, -0.30, 0.56)),
        ("Mid", "Root", (0.0, 0.04, 0.18), (0.0, 0.28, 0.20)),
        ("Tail", "Mid", (0.0, 0.32, 0.22), (0.0, 0.72, 0.40)),
    ]
    arm = core.build_armature_from_spec("Weedlejoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict({"root": "Root", "body": "Body", "head": "Head", "mid": "Mid", "tail": "Tail"}),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 6 * s)],
                "Head": [((1, 0, 0), -7 * s), ((0, 0, 1), 10 * c)],
                "Mid": [((0, 0, 1), 8 * s)],
                "Tail": [((0, 0, 1), 18 * c), ((1, 0, 0), 6 * s)],
            },
            (0, 0, 0.010 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((0, 0, 1), 10 * s), ((1, 0, 0), 6 * c)],
                "Head": [((0, 0, 1), -8 * s), ((1, 0, 0), -5 * c)],
                "Mid": [((0, 0, 1), -12 * s)],
                "Tail": [((0, 0, 1), 16 * c), ((1, 0, 0), 8 * s)],
            },
            (0, -0.02 * abs(s), 0.018 * abs(s)),
        )

    def attack(t):
        if t < 0.32:
            w = math.sin(math.pi * 0.5 * (t / 0.32))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Head": [((1, 0, 0), -12 * w)],
                    "Mid": [((1, 0, 0), 10 * w)],
                    "Tail": [((1, 0, 0), 18 * w)],
                },
                (0, 0.06 * w, 0.02 * w),
            )
        u = (t - 0.32) / 0.68
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 28 * s)],
                "Head": [((1, 0, 0), -12 * blend + 44 * s)],
                "Mid": [((1, 0, 0), 10 * blend - 14 * s)],
                "Tail": [((1, 0, 0), 18 * blend + 22 * s)],
            },
            (0, -0.22 * s + 0.06 * blend, 0.04 * s + 0.02 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -18 * p)],
                "Head": [((1, 0, 0), -14 * p)],
                "Tail": [((1, 0, 0), 20 * p)],
            },
            (0, 0.11 * p, 0.02 * p),
        )

    bake_and_finish(
        "weedlejoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.38,
        ortho_scale=1.28,
        face_target=head_c,
    )


# ======================================================================================
# 2. NIDORANJOE (#032 Nidoran♂) — compact lavender quadruped with flared teal-lined ears
# ======================================================================================
def build_nidoranjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "nido": "#ad72b8",
        "nido_dk": "#7b4a88",
        "nido_hi": "#c996d4",
        "ear_in": "#2f9c8e",
        "horn": "#f5f0dc",
        "horn_dk": "#d4c8a6",
        "claw": "#f5f0dc",
    }
    tags = ["root", "body", "head", "tail", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.20, 0.46)
    head_s = (0.86, 0.84, 0.84)
    col, mat_pal, body = setup_creature(
        "nidoranjoe",
        "Nidoranjoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=1501,
        cowl_main="nido",
        cowl_accent="nido_hi",
        cowl_extra=0.020,
    )

    # Glossy tapered ivory forehead horn rooted cleanly above Joe's hairline (hairline ~0.614, crown ~0.657)
    body.tag = "head"
    _add_tapered_horn(
        body,
        (0.0, -0.215, 0.635),
        (0.0, -0.305, 0.735),
        (0.0, -0.382, 0.825),
        0.038,
        0.020,
        "horn_dk",
        "horn",
        segs=6,
    )

    # Large sculpted beveled leaf-shaped teal-lined Nidoran♂ ears with notched outer rim & seamless root
    for side in (1, -1):
        body.sphere((0.095 * side, -0.105, 0.578), 0.036, 0.038, 0.038, "nido", segs=8, rings=5)
        ear_pts = [
            Vector((0.095 * side, -0.115, 0.585)),
            Vector((0.265 * side, -0.095, 0.715)),
            Vector((0.365 * side, -0.015, 0.875)),
            Vector((0.328 * side, 0.015, 0.895)),
            Vector((0.360 * side, 0.055, 0.995)),
            Vector((0.225 * side, 0.025, 0.920)),
            Vector((0.145 * side, -0.025, 0.770)),
        ]
        body.bevel_plate(ear_pts, Vector((0.006 * side, 0.036, -0.008)), "nido", "nido_dk", "nido_hi", bevel=0.20)
        ear_mid = sum(ear_pts, Vector()) / len(ear_pts)
        in_pts = [p.lerp(ear_mid, 0.25) + Vector((0.0, -0.010, 0.0)) for p in ear_pts]
        body.bevel_plate(in_pts, Vector((0.0, 0.020, 0.0)), "ear_in", "nido_dk", "nido_hi", bevel=0.18)

    # Compact lavender-purple quadruped torso with smooth thick neck-to-shoulder blend & dorsal barbs
    body.tag = "body"
    body.sphere((0.0, 0.08, 0.30), 0.215, 0.255, 0.175, "nido", segs=12, rings=7)
    body.limb(
        [
            ((0.0, -0.04, 0.33), 0.165, 0.155),
            ((0.0, -0.12, 0.37), 0.145, 0.135),
            ((0.0, -0.18, 0.42), 0.118, 0.112),
        ],
        "nido",
        segs=10,
        cap_start="nido",
        cap_end="nido",
    )
    body.sphere((0.0, -0.09, 0.35), 0.148, 0.135, 0.126, "nido_hi", segs=10, rings=5)
    for sx, sy, sz in ((0.11, -0.06, 0.27), (-0.11, -0.06, 0.27), (0.12, 0.19, 0.28), (-0.12, 0.19, 0.28)):
        body.sphere((sx, sy, sz), 0.085, 0.092, 0.085, "nido", segs=8, rings=5)

    # Graded curved dorsal barbs running down spine
    barb_specs = [
        ((0.0, -0.03, 0.44), (0.0, 0.00, 0.52), (0.0, 0.05, 0.595), 0.044, "nido_dk"),
        ((0.0, 0.06, 0.455), (0.0, 0.10, 0.545), (0.0, 0.155, 0.625), 0.048, "nido_hi"),
        ((0.0, 0.15, 0.435), (0.0, 0.195, 0.510), (0.0, 0.245, 0.575), 0.042, "nido_dk"),
        ((0.0, 0.23, 0.390), (0.0, 0.275, 0.450), (0.0, 0.325, 0.495), 0.036, "nido_hi"),
        ((0.0, 0.29, 0.335), (0.0, 0.330, 0.375), (0.0, 0.370, 0.405), 0.028, "nido_dk"),
    ]
    for b, m, t, r, pkey in barb_specs:
        body.fur_plume(b, m, t, r * 1.4, r * 1.8, pkey, segs=5)

    # Organic contoured dark flank/haunch spots
    for ox, oy, oz, rx, ry, rz in (
        (0.192, 0.03, 0.33, 0.030, 0.054, 0.038),
        (-0.192, 0.07, 0.32, 0.030, 0.054, 0.038),
        (0.174, 0.18, 0.30, 0.028, 0.046, 0.034),
        (-0.170, 0.20, 0.29, 0.028, 0.046, 0.034),
        (0.150, -0.05, 0.27, 0.026, 0.040, 0.032),
        (-0.145, 0.24, 0.35, 0.026, 0.038, 0.030),
    ):
        body.sphere((ox, oy, oz), rx, ry, rz, "nido_dk", segs=8, rings=5)

    # Stubby tail
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.29, 0.26), 0.054, 0.054),
            ((0.0, 0.37, 0.28), 0.034, 0.034),
            ((0.0, 0.44, 0.315), 0.008, 0.008),
        ],
        "nido_dk",
        segs=7,
        cap_start="nido",
        cap_end="nido_dk",
    )

    # Four sturdy quadruped legs with arched clawed paws grounded cleanly at Z=0
    for tag, lx, ly in (("leg_fl", 0.14, -0.07), ("leg_fr", -0.14, -0.07), ("leg_bl", 0.14, 0.20), ("leg_br", -0.14, 0.20)):
        add_quad_leg(body, tag, lx, ly, 0.28, 0.074, 0.062, "nido_dk", "claw")

    core.finalize(body, mat_pal, col, seed=1502, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.06, 0.22), (0.0, 0.06, 0.36)),
        ("Body", "Root", (0.0, 0.06, 0.31), (0.0, -0.10, 0.37)),
        ("Head", "Body", (0.0, -0.13, 0.38), (0.0, -0.20, 0.56)),
        ("Tail", "Body", (0.0, 0.29, 0.26), (0.0, 0.44, 0.315)),
        ("LegFL", "Root", (0.14, -0.07, 0.25), (0.14, -0.07, 0.02)),
        ("LegFR", "Root", (-0.14, -0.07, 0.25), (-0.14, -0.07, 0.02)),
        ("LegBL", "Root", (0.14, 0.20, 0.25), (0.14, 0.20, 0.02)),
        ("LegBR", "Root", (-0.14, 0.20, 0.25), (-0.14, 0.20, 0.02)),
    ]
    arm = core.build_armature_from_spec("Nidoranjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "tail": "Tail",
                "leg_fl": "LegFL",
                "leg_fr": "LegFR",
                "leg_bl": "LegBL",
                "leg_br": "LegBR",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 6.5 * s), ((0, 1, 0), 3.5 * c)],
                "Head": [((1, 0, 0), -8.5 * s), ((0, 0, 1), 9.5 * c)],
                "Tail": [((0, 0, 1), 20 * s), ((1, 0, 0), 6 * c)],
                "LegFL": [((1, 0, 0), 8 * s), ((0, 1, 0), 4 * c)],
                "LegFR": [((1, 0, 0), -8 * s), ((0, 1, 0), -4 * c)],
            },
            (0, 0, 0.014 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 5 * s)],
                "Head": [((1, 0, 0), 5 * abs(s))],
                "LegFL": [((1, 0, 0), 24 * s)],
                "LegBR": [((1, 0, 0), 24 * s)],
                "LegFR": [((1, 0, 0), -24 * s)],
                "LegBL": [((1, 0, 0), -24 * s)],
                "Tail": [((0, 0, 1), 18 * s)],
            },
            (0, 0, 0.018 * abs(s)),
        )

    def attack(t):
        if t < 0.30:
            w = math.sin(math.pi * 0.5 * (t / 0.30))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w)],
                    "Head": [((1, 0, 0), -12 * w)],
                    "Tail": [((1, 0, 0), -16 * w)],
                    "LegFL": [((1, 0, 0), -22 * w)],
                    "LegFR": [((1, 0, 0), -22 * w)],
                    "LegBL": [((1, 0, 0), 12 * w)],
                    "LegBR": [((1, 0, 0), 12 * w)],
                },
                (0, 0.07 * w, 0.015 * w),
            )
        u = (t - 0.30) / 0.70
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 24 * s)],
                "Head": [((1, 0, 0), -12 * blend + 46 * s)],
                "Tail": [((1, 0, 0), -16 * blend + 28 * s)],
                "LegFL": [((1, 0, 0), -22 * blend + 32 * s)],
                "LegFR": [((1, 0, 0), -22 * blend + 32 * s)],
                "LegBL": [((1, 0, 0), 12 * blend - 42 * s)],
                "LegBR": [((1, 0, 0), 12 * blend - 42 * s)],
            },
            (0, -0.24 * s + 0.07 * blend, 0.04 * s + 0.015 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -18 * p)],
                "Head": [((1, 0, 0), -14 * p), ((0, 0, 1), 10 * sh)],
                "Tail": [((1, 0, 0), -14 * p)],
                "LegFL": [((1, 0, 0), -12 * p)],
                "LegFR": [((1, 0, 0), -12 * p)],
            },
            (0, 0.11 * p, 0.02 * p),
        )

    bake_and_finish(
        "nidoranjoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.42,
        ortho_scale=1.32,
        face_target=head_c,
    )


# ======================================================================================
# 3. SCYTHERJOE (#123 Scyther) — emerald bipedal mantis with twin scythes & veined wings
# ======================================================================================
def build_scytherjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "emerald": "#38a148",
        "emerald_hi": "#58c464",
        "emerald_dk": "#236b30",
        "chitin_plate": "#2f8c3e",
        "chitin_cream": "#f4ecc8",
        "chitin_cream_dk": "#dcd09c",
        "blade": "#faf6e8",
        "blade_edge": "#dfd7bd",
        "wing_pearl": "#dff7db",
        "wing_vein_chitin": "#93d19a",
        "claw": "#f4ecc8",
    }
    tags = ["root", "body", "head", "tail", "wing_l", "wing_r", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.09, 1.03)
    head_s = (0.80, 0.76, 0.78)
    col, mat_pal, body = setup_creature(
        "scytherjoe",
        "Scytherjoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=1601,
        cowl_main="emerald",
        cowl_accent="emerald_hi",
        cowl_extra=0.018,
    )

    # Sleek emerald mantis head crest (3 sharp swept-back ear/brow ridges matching Scyther)
    body.tag = "head"
    body.fur_plume((0.0, -0.07, 1.185), (0.0, 0.04, 1.295), (0.0, 0.18, 1.385), 0.080, 0.068, "emerald", "emerald_hi", segs=5)
    for side in (1, -1):
        body.fur_plume(
            (0.088 * side, -0.06, 1.155),
            (0.165 * side, 0.04, 1.255),
            (0.240 * side, 0.14, 1.345),
            0.068,
            0.062,
            "emerald_hi",
            "emerald_dk",
            segs=5,
        )
        body.sphere((0.095 * side, -0.05, 1.155), 0.046, 0.048, 0.044, "emerald", segs=7, rings=4)

    # Sleek wasp-waisted emerald mantis thorax with SMOOTH flush cream chest (ZERO protruding chest chevron!)
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.42, 0.02, 0.092, 0.084, 0.094),
            (0.54, 0.01, 0.115, 0.105, 0.115),
            (0.68, -0.01, 0.182, 0.148, 0.162),
            (0.81, -0.03, 0.165, 0.136, 0.146),
            (0.91, -0.06, 0.098, 0.088, 0.096),
        ],
        pf=0.92,
        pb=1.0,
    )

    def scyther_torso_pal(k: int, i: int) -> str:
        if k >= 1 and i in (0, 1, 11):
            return "chitin_cream"
        return "emerald_dk" if i in (5, 6, 7) else "emerald"

    body.loft([torso_sec.ring(z, 12) for z in torso_sec.z], scyther_torso_pal, cap_start="emerald_dk", cap_end="emerald")

    # Smooth emerald shoulder sockets connecting naturally into arms
    for side in (1, -1):
        body.sphere((0.168 * side, -0.02, 0.785), 0.076, 0.074, 0.072, "emerald", segs=9, rings=5)
        body.sphere((0.155 * side, 0.01, 0.805), 0.066, 0.066, 0.062, "chitin_plate", segs=8, rings=5)

    # Wasp-waisted segmented mantis abdomen curving gracefully back & down with smooth side plating
    body.tag = "tail"
    ab_sec = core.Sec(
        [
            (0.32, 0.25, 0.142, 0.135, 0.145),
            (0.36, 0.18, 0.162, 0.155, 0.165),
            (0.41, 0.11, 0.138, 0.128, 0.138),
            (0.45, 0.05, 0.095, 0.088, 0.095),
        ],
        pf=0.92,
        pb=1.0,
    )
    body.loft(
        [ab_sec.ring(z, 10) for z in ab_sec.z],
        lambda k, i: "chitin_cream_dk" if i in (0, 1, 9) and k in (1, 2) else ("chitin_plate" if k in (0, 2) else "emerald"),
        cap_start="emerald_dk",
        cap_end="emerald",
    )
    body.sphere((0.0, 0.30, 0.31), 0.118, 0.120, 0.108, "emerald", segs=10, rings=5)
    body.cone((0.0, 0.34, 0.31), (0.0, 0.50, 0.35), 0.092, "chitin_plate", segs=7)

    # Veined glossy double back wings
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        body.sphere((0.09 * side, 0.12, 0.75), 0.044, 0.044, 0.056, "chitin_plate", segs=8, rings=5)
        upper_pts = [
            Vector((0.08 * side, 0.12, 0.78)),
            Vector((0.36 * side, 0.26, 1.04)),
            Vector((0.59 * side, 0.36, 1.15)),
            Vector((0.51 * side, 0.34, 0.80)),
            Vector((0.18 * side, 0.18, 0.68)),
        ]
        body.bevel_plate(upper_pts, Vector((0.0, 0.015, -0.008)), "wing_pearl", "wing_vein_chitin", "wing_vein_chitin", bevel=0.18)
        for v_mid, v_tip in (
            ((0.34 * side, 0.24, 0.99), (0.55 * side, 0.34, 1.10)),
            ((0.33 * side, 0.24, 0.87), (0.49 * side, 0.33, 0.91)),
            ((0.28 * side, 0.22, 0.77), (0.46 * side, 0.32, 0.80)),
        ):
            body.limb(
                [((0.10 * side, 0.13, 0.77), 0.011), (v_mid, 0.008), (v_tip, 0.004)],
                "wing_vein_chitin",
                segs=5,
                cap_end="wing_vein_chitin",
            )

        lower_pts = [
            Vector((0.07 * side, 0.13, 0.66)),
            Vector((0.34 * side, 0.28, 0.74)),
            Vector((0.47 * side, 0.33, 0.60)),
            Vector((0.28 * side, 0.23, 0.48)),
        ]
        body.bevel_plate(lower_pts, Vector((0.0, 0.013, -0.008)), "wing_pearl", "wing_vein_chitin", "wing_vein_chitin", bevel=0.18)
        for v_mid, v_tip in (
            ((0.26 * side, 0.23, 0.68), (0.43 * side, 0.31, 0.63)),
            ((0.21 * side, 0.20, 0.58), (0.32 * side, 0.25, 0.51)),
        ):
            body.limb(
                [((0.09 * side, 0.14, 0.65), 0.009), (v_mid, 0.007), (v_tip, 0.003)],
                "wing_vein_chitin",
                segs=5,
                cap_end="wing_vein_chitin",
            )

    # Strong mantis arms + broad curved glossy ivory scythe-blade forearms raised in dynamic guard
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.18 * side, -0.02, 0.78), 0.062, 0.062),
                ((0.29 * side, 0.02, 0.69), 0.056, 0.056),
                ((0.32 * side, -0.16, 0.74), 0.064, 0.064),
            ],
            "emerald_hi",
            segs=8,
            cap_start="chitin_plate",
            cap_end="chitin_plate",
        )
        body.sphere((0.32 * side, -0.16, 0.74), 0.064, 0.068, 0.064, "chitin_plate", segs=8, rings=5)
        # Curved broad sickle scythe blade with emerald dorsal spine + ivory cutting edge
        blade_spine = [
            (Vector((0.32 * side, -0.16, 0.74)), 0.022, 0.066),
            (Vector((0.31 * side, -0.29, 0.80)), 0.024, 0.080),
            (Vector((0.26 * side, -0.44, 0.76)), 0.020, 0.072),
            (Vector((0.19 * side, -0.57, 0.65)), 0.014, 0.052),
            (Vector((0.12 * side, -0.66, 0.52)), 0.008, 0.028),
        ]
        blade_rings = []
        for pos, w, h in blade_spine:
            blade_rings.append(
                [
                    pos + Vector((0.0, 0.0, h)),
                    pos + Vector((w * side, 0.0, h * 0.25)),
                    pos + Vector((w * 0.48 * side, 0.0, -h * 0.35)),
                    pos + Vector((0.0, 0.0, -h)),
                    pos + Vector((-w * 0.48 * side, 0.0, -h * 0.35)),
                    pos + Vector((-w * side, 0.0, h * 0.25)),
                ]
            )
        bvr = body.loft(
            blade_rings,
            lambda _k, i: "emerald_hi" if i in (0, 5) else ("blade_edge" if i in (2, 3, 4) else "blade"),
            closed=True,
            cap_start="chitin_plate",
        )
        body.fan(bvr[-1], Vector((0.075 * side, -0.73, 0.39)), "blade")

    # Sturdy mantis legs with armored emerald thigh/knee cuffs grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.145, 0.44, 0.24, 0.092, 0.068, 0.050, "emerald", "emerald_dk", "claw", (0.115, 0.165, 0.054), 3)
        body.sphere((0.155 * side, -0.02, 0.28), 0.072, 0.078, 0.088, "emerald_hi", segs=8, rings=5)

    core.finalize(body, mat_pal, col, seed=1602, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.48)),
        ("Body", "Root", (0.0, 0.0, 0.48), (0.0, -0.04, 0.88)),
        ("Head", "Body", (0.0, -0.06, 0.90), (0.0, -0.09, 1.24)),
        ("Tail", "Root", (0.0, 0.08, 0.45), (0.0, 0.55, 0.525)),
        ("Wing.L", "Body", (0.08, 0.12, 0.74), (0.48, 0.34, 0.98)),
        ("Wing.R", "Body", (-0.08, 0.12, 0.74), (-0.48, 0.34, 0.98)),
        ("Arm.L", "Body", (0.18, -0.02, 0.79), (0.31, -0.15, 0.73)),
        ("Arm.R", "Body", (-0.18, -0.02, 0.79), (-0.31, -0.15, 0.73)),
        ("Leg.L", "Root", (0.135, 0.01, 0.42), (0.145, -0.02, 0.02)),
        ("Leg.R", "Root", (-0.135, 0.01, 0.42), (-0.145, -0.02, 0.02)),
    ]
    arm = core.build_armature_from_spec("Scytherjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "tail": "Tail",
                "wing_l": "Wing.L",
                "wing_r": "Wing.R",
                "arm_l": "Arm.L",
                "arm_r": "Arm.R",
                "leg_l": "Leg.L",
                "leg_r": "Leg.R",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        w = math.sin(6 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 5 * s)],
                "Head": [((1, 0, 0), -5 * s), ((0, 0, 1), 7 * c)],
                "Arm.L": [((1, 0, 0), 10 * s), ((0, 1, 0), 10 * c)],
                "Arm.R": [((1, 0, 0), -10 * s), ((0, 1, 0), -10 * c)],
                "Wing.L": [((0, 0, 1), 18 * w)],
                "Wing.R": [((0, 0, 1), -18 * w)],
                "Tail": [((1, 0, 0), 10 * c)],
            },
            (0, 0, 0.016 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        w = math.sin(4 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 10), ((0, 1, 0), 5 * s)],
                "Head": [((1, 0, 0), -6)],
                "Leg.L": [((1, 0, 0), 28 * s)],
                "Leg.R": [((1, 0, 0), -28 * s)],
                "Arm.L": [((1, 0, 0), -18 * s)],
                "Arm.R": [((1, 0, 0), 18 * s)],
                "Wing.L": [((0, 0, 1), 14 * w)],
                "Wing.R": [((0, 0, 1), -14 * w)],
            },
            (0, 0, 0.025 * abs(s)),
        )

    def attack(t):
        if t < 0.34:
            w = math.sin(math.pi * 0.5 * (t / 0.34))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w)],
                    "Arm.L": [((0, 1, 0), -42 * w), ((0, 0, 1), 24 * w), ((1, 0, 0), -22 * w)],
                    "Arm.R": [((0, 1, 0), 42 * w), ((0, 0, 1), -24 * w), ((1, 0, 0), -22 * w)],
                    "Wing.L": [((0, 0, 1), 20 * w)],
                    "Wing.R": [((0, 0, 1), -20 * w)],
                    "Tail": [((1, 0, 0), -16 * w)],
                },
                (0, 0.05 * w, 0.03 * w),
            )
        u = (t - 0.34) / 0.66
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 26 * s)],
                "Head": [((1, 0, 0), -10 * s)],
                "Arm.L": [((0, 1, 0), -42 * blend + 24 * s), ((0, 0, 1), 24 * blend - 52 * s), ((1, 0, 0), -22 * blend + 42 * s)],
                "Arm.R": [((0, 1, 0), 42 * blend - 24 * s), ((0, 0, 1), -24 * blend + 52 * s), ((1, 0, 0), -22 * blend + 42 * s)],
                "Wing.L": [((0, 0, 1), 20 * blend - 18 * s)],
                "Wing.R": [((0, 0, 1), -20 * blend + 18 * s)],
                "Tail": [((1, 0, 0), -16 * blend + 24 * s)],
            },
            (0, -0.26 * s + 0.05 * blend, 0.05 * s + 0.03 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "Head": [((1, 0, 0), -12 * p)],
                "Arm.L": [((0, 1, 0), -28 * p)],
                "Arm.R": [((0, 1, 0), 28 * p)],
                "Wing.L": [((0, 0, 1), 24 * p)],
                "Wing.R": [((0, 0, 1), -24 * p)],
            },
            (0, 0.14 * p, 0.03 * p),
        )

    bake_and_finish(
        "scytherjoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.72,
        ortho_scale=1.72,
        face_target=head_c,
        face_ortho=0.48,
    )


# ======================================================================================
# 4. CLEFAIRYJOE (#035 Clefairy) — unified plump pastel-pink fairy (flush Joe, zero neck pinch)
# ======================================================================================
def build_clefairyjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "pink": "#f7b2c8",
        "pink_hi": "#ffd0e0",
        "pink_dk": "#d9849f",
        "ear_brn": "#6e4738",
        "nail": "#fff6fa",
    }
    tags = ["root", "body", "head", "tail", "wing_l", "wing_r", "arm_l", "arm_r", "leg_l", "leg_r"]
    blob_c = (0.0, 0.0, 0.43)
    blob_r = (0.285, 0.250, 0.310)
    head_c = (0.0, blob_c[1] - blob_r[1], 0.46)

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Clefairyjoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Clefairyjoe_Face")

    body = core.Part("Clefairyjoe_Body")
    # Embed Joe's face FLUSH into the upper-front face of the unified plump Clefairy body (exact ellipsoid match -> zero intersection!)
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Clefairyjoe_Face",
        center=blob_c,
        radius_xyz=blob_r,
        face_scale=(0.72, 0.72),
        bone_tag="body",
        rim_part=body,
        rim_pal="pink",
        rim_width=0.014,
        protrude=0.010,
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=1701,
        uv_fn=uv_fn,
        jitter=0.014,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # Unified plump oval pastel-pink fairy body-head matching 035_clefairyjoe.png (zero belly bump, zero snowman pinch)
    body.tag = "body"
    body.sphere(blob_c, blob_r[0], blob_r[1], blob_r[2], "pink", segs=14, rings=8)

    # Twin wide triangular brown-tipped fairy ears integrated smoothly into upper sides
    for side in (1, -1):
        body.sphere((0.185 * side, -0.02, 0.625), 0.088, 0.082, 0.082, "pink", segs=8, rings=5)
        body.cone((0.185 * side, -0.02, 0.625), (0.295 * side, 0.01, 0.790), 0.092, "pink", segs=6, r_tip=0.044)
        body.cone((0.295 * side, 0.01, 0.790), (0.370 * side, 0.03, 0.905), 0.044, "ear_brn", segs=6)

    # Sculpted curly pink forehead tuft resting cleanly on crown (driven gently by Head bone)
    body.tag = "head"
    body.limb(
        [
            ((0.0, -0.05, 0.700), 0.048, 0.048),
            ((0.0, -0.10, 0.765), 0.046, 0.046),
            ((0.020, -0.155, 0.822), 0.042, 0.042),
            ((0.064, -0.155, 0.862), 0.036, 0.036),
            ((0.086, -0.110, 0.848), 0.030, 0.030),
            ((0.056, -0.092, 0.810), 0.024, 0.024),
        ],
        "pink_hi",
        segs=8,
        cap_start="pink",
        cap_end="pink_hi",
    )
    body.sphere((0.054, -0.102, 0.815), 0.036, 0.036, 0.036, "pink_hi", segs=8, rings=5)

    # Cute small ruffled fairy wings on upper back
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        wpts = [
            Vector((0.09 * side, 0.19, 0.49)),
            Vector((0.24 * side, 0.27, 0.60)),
            Vector((0.30 * side, 0.31, 0.52)),
            Vector((0.28 * side, 0.30, 0.42)),
            Vector((0.15 * side, 0.22, 0.38)),
        ]
        body.bevel_plate(wpts, Vector((0.0, 0.018, -0.008)), "pink_hi", "pink_dk", "pink", bevel=0.24)
        for lx, ly, lz, rx, rz, pk in (
            (0.24 * side, 0.28, 0.57, 0.042, 0.042, "pink_hi"),
            (0.29 * side, 0.31, 0.51, 0.036, 0.040, "ear_brn"),
            (0.26 * side, 0.29, 0.43, 0.038, 0.038, "pink_hi"),
        ):
            body.sphere((lx, ly, lz), rx, 0.024, rz, pk, segs=7, rings=4)

    # Curled puffy pink tail at rear
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.20, 0.25), 0.072, 0.072),
            ((0.0, 0.33, 0.27), 0.068, 0.068),
            ((0.0, 0.42, 0.36), 0.062, 0.062),
            ((0.0, 0.39, 0.45), 0.056, 0.056),
            ((0.0, 0.31, 0.47), 0.048, 0.048),
            ((0.0, 0.28, 0.42), 0.038, 0.038),
        ],
        "pink",
        segs=8,
        cap_start="pink_dk",
        cap_end="pink_hi",
    )
    body.sphere((0.0, 0.29, 0.43), 0.058, 0.056, 0.058, "pink_hi", segs=8, rings=5)

    # Plump bent fairy arms emerging cleanly from sides with tiny white claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.23 * side, -0.02, 0.42), 0.074, 0.072),
                ((0.32 * side, -0.09, 0.40), 0.058, 0.058),
                ((0.29 * side, -0.18, 0.38), 0.046, 0.046),
            ],
            "pink_hi",
            segs=8,
            cap_start="pink",
            cap_end="pink_hi",
        )
        for dz in (-0.014, 0.014):
            body.cone((0.29 * side, -0.19, 0.38 + dz), (0.27 * side, -0.24, 0.37 + dz), 0.013, "nail", segs=5)

    # Grounded stubby pink legs at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.13, 0.20, 0.10, 0.092, 0.082, 0.074, "pink", "pink_dk", "nail", (0.115, 0.145, 0.056), 1)

    core.finalize(body, mat_pal, col, seed=1702, jitter=0.028, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.0, 0.15), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.0, 0.28), (0.0, 0.0, 0.65)),
        ("Head", "Body", (0.0, -0.06, 0.68), (0.0, -0.10, 0.86)),
        ("Tail", "Root", (0.0, 0.20, 0.25), (0.0, 0.38, 0.42)),
        ("Wing.L", "Body", (0.10, 0.19, 0.49), (0.27, 0.30, 0.54)),
        ("Wing.R", "Body", (-0.10, 0.19, 0.49), (-0.27, 0.30, 0.54)),
        ("Arm.L", "Body", (0.23, -0.02, 0.42), (0.29, -0.18, 0.38)),
        ("Arm.R", "Body", (-0.23, -0.02, 0.42), (-0.29, -0.18, 0.38)),
        ("Leg.L", "Root", (0.135, 0.0, 0.18), (0.14, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.135, 0.0, 0.18), (-0.14, -0.04, 0.02)),
    ]
    arm = core.build_armature_from_spec("Clefairyjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "tail": "Tail",
                "wing_l": "Wing.L",
                "wing_r": "Wing.R",
                "arm_l": "Arm.L",
                "arm_r": "Arm.R",
                "leg_l": "Leg.L",
                "leg_r": "Leg.R",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        w = math.sin(6 * math.pi * t)
        return (
            {
                "Body": [((0, 0, 1), 8 * c), ((1, 0, 0), 4.5 * s)],
                "Head": [((1, 0, 0), 8 * s), ((0, 0, 1), 8 * c)],
                "Arm.L": [((0, 1, 0), 22 * s), ((0, 0, 1), 10 * c)],
                "Arm.R": [((0, 1, 0), -22 * s), ((0, 0, 1), -10 * c)],
                "Wing.L": [((0, 0, 1), 22 * w)],
                "Wing.R": [((0, 0, 1), -22 * w)],
                "Tail": [((0, 0, 1), 20 * s), ((1, 0, 0), 6 * c)],
            },
            (0, 0, 0.022 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 8 * s), ((1, 0, 0), 5)],
                "Leg.L": [((1, 0, 0), 22 * s)],
                "Leg.R": [((1, 0, 0), -22 * s)],
                "Arm.L": [((0, 0, 1), 18 * s)],
                "Arm.R": [((0, 0, 1), 18 * s)],
                "Wing.L": [((0, 0, 1), 14 * abs(s))],
                "Wing.R": [((0, 0, 1), -14 * abs(s))],
                "Tail": [((0, 0, 1), 16 * s)],
            },
            (0, 0, 0.022 * abs(s)),
        )

    def attack(t):
        # Energetic Metronome finger-waggle windup -> star-hop fairy burst across 9 bones
        if t < 0.35:
            w = math.sin(math.pi * 0.5 * (t / 0.35))
            wag = math.sin(8 * math.pi * (t / 0.35))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w), ((0, 1, 0), 10 * wag * w)],
                    "Head": [((0, 0, 1), -14 * wag * w), ((1, 0, 0), -10 * w)],
                    "Arm.L": [((0, 1, 0), -54 * w), ((0, 0, 1), 20 * w + 16 * wag * w)],
                    "Arm.R": [((0, 1, 0), 54 * w), ((0, 0, 1), -20 * w + 16 * wag * w)],
                    "Wing.L": [((0, 0, 1), 28 * w)],
                    "Wing.R": [((0, 0, 1), -28 * w)],
                    "Tail": [((1, 0, 0), -18 * w)],
                    "Leg.L": [((1, 0, 0), -20 * w)],
                    "Leg.R": [((1, 0, 0), -20 * w)],
                },
                (0, 0.05 * w, 0.06 * w),
            )
        u = (t - 0.35) / 0.65
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        flut = math.sin(8 * math.pi * u)
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 24 * s)],
                "Head": [((1, 0, 0), -10 * blend - 14 * s)],
                "Arm.L": [((0, 1, 0), -54 * blend), ((0, 0, 1), 20 * blend - 50 * s), ((1, 0, 0), 42 * s)],
                "Arm.R": [((0, 1, 0), 54 * blend), ((0, 0, 1), -20 * blend + 50 * s), ((1, 0, 0), 42 * s)],
                "Wing.L": [((0, 0, 1), 28 * blend - 26 * s + 12 * flut * s)],
                "Wing.R": [((0, 0, 1), -28 * blend + 26 * s - 12 * flut * s)],
                "Tail": [((1, 0, 0), -18 * blend + 26 * s)],
                "Leg.L": [((1, 0, 0), -20 * blend + 26 * s)],
                "Leg.R": [((1, 0, 0), -20 * blend + 26 * s)],
            },
            (0, -0.20 * s + 0.05 * blend, 0.11 * s + 0.06 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((1, 0, 0), -12 * p), ((0, 0, 1), 12 * sh)],
                "Arm.L": [((0, 1, 0), -28 * p)],
                "Arm.R": [((0, 1, 0), 28 * p)],
                "Wing.L": [((0, 0, 1), 26 * p)],
                "Wing.R": [((0, 0, 1), -26 * p)],
                "Tail": [((1, 0, 0), -18 * p)],
            },
            (0, 0.12 * p, 0.03 * p),
        )

    bake_and_finish(
        "clefairyjoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.46,
        ortho_scale=1.34,
        face_target=head_c,
    )


# ======================================================================================
# 5. RHYDONJOE (#112 Rhydon) — broad slate-grey armored rhino with drill horn & spine ridge
# ======================================================================================
def build_rhydonjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "slate": "#7c8594",
        "slate_hi": "#98a2b3",
        "slate_dk": "#535b68",
        "belly": "#c8ced8",
        "belly_dk": "#9ba3b0",
        "horn_ivory": "#f5f0de",
        "horn_ivory_dk": "#d4ccb2",
        "claw": "#f5f0de",
    }
    tags = ["root", "body", "head", "tail1", "tail2", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.12, 1.10)
    head_s = (0.82, 0.78, 0.80)
    col, mat_pal, body = setup_creature(
        "rhydonjoe",
        "Rhydonjoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=1801,
        cowl_main="slate",
        cowl_accent="slate_dk",
        cowl_extra=0.022,
    )

    # Bold spiraling glossy ivory drill horn projecting strongly forward-upward above Joe's hairline
    body.tag = "head"
    drill_base = Vector((0.0, -0.155, 1.245))
    drill_tip = Vector((0.0, -0.525, 1.515))
    drill_dir = drill_tip - drill_base
    u_ax, v_ax = core.ortho_frame(drill_dir, Vector((0, 0, 1)))
    drill_segs = 6
    drill_rings = []
    n_st = 7
    for k in range(n_st):
        t = k / (n_st - 1)
        pos = drill_base.lerp(drill_tip, t)
        r_base = 0.074 * (1.0 - 0.86 * t)
        ring = []
        for i in range(drill_segs):
            ang = 2.0 * math.pi * i / drill_segs + t * 1.4
            flute = 1.0 + 0.18 * math.sin(2.0 * ang - t * 3.5 * math.pi) * (1.0 - 0.4 * t)
            rr = max(0.005, r_base * flute)
            ring.append(pos + (u_ax * math.cos(ang) + v_ax * math.sin(ang)) * rr)
        drill_rings.append(ring)

    def drill_pal(k: int, _i: int) -> str:
        return "horn_ivory_dk" if k == 0 else "horn_ivory"

    d_vr = body.loft(drill_rings, drill_pal, closed=True, cap_start="horn_ivory_dk")
    body.fan(d_vr[-1], drill_tip + drill_dir.normalized() * 0.024, "horn_ivory")

    # Smaller rear horn & sculpted swept-back triangular Rhydon ears + serrated neck frill (matching 112_rhydonjoe.png)
    body.cone((0.0, -0.04, 1.285), (0.0, 0.065, 1.465), 0.050, "slate_hi", segs=5)
    for side in (1, -1):
        body.cone((0.105 * side, -0.04, 1.19), (0.245 * side, 0.06, 1.40), 0.058, "slate_hi", segs=5)
        frill_pts = [
            Vector((0.115 * side, 0.00, 1.16)),
            Vector((0.235 * side, 0.09, 1.25)),
            Vector((0.265 * side, 0.14, 1.16)),
            Vector((0.215 * side, 0.10, 1.08)),
            Vector((0.125 * side, 0.02, 1.05)),
        ]
        body.bevel_plate(frill_pts, Vector((0.012 * side, 0.026, -0.010)), "slate_dk", "slate", "slate_hi", bevel=0.22)

    # Broad juggernaut slate-grey bipedal rhino torso with smooth kaiju neck-to-shoulder flow & 100% clear Joe chin
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.32, 0.04, 0.285, 0.245, 0.265),
            (0.46, 0.02, 0.325, 0.275, 0.295),
            (0.62, 0.00, 0.315, 0.265, 0.285),
            (0.78, -0.02, 0.290, 0.215, 0.260),
            (0.89, -0.03, 0.235, 0.155, 0.215),
            (0.955, -0.04, 0.165, 0.105, 0.175),
        ],
        pf=0.86,
        pb=1.0,
    )

    def rhydon_torso_pal(k: int, i: int) -> str:
        if k <= 3 and i in (0, 1, 11):
            return "belly"
        return "slate_dk" if i in (5, 6, 7) else "slate"

    body.loft([torso_sec.ring(z, 12) for z in torso_sec.z], rhydon_torso_pal, cap_start="slate_dk", cap_end="slate")
    body.sphere((0.0, -0.01, 0.965), 0.165, 0.125, 0.115, "slate", segs=10, rings=5)

    # Beveled broad shoulder armor pauldrons + tall jagged dorsal spine ridge down the back
    for side in (1, -1):
        body.sphere((0.250 * side, -0.02, 0.82), 0.098, 0.102, 0.096, "slate", segs=10, rings=6)
        sh_pts = [
            Vector((0.17 * side, -0.10, 0.91)),
            Vector((0.37 * side, -0.04, 0.86)),
            Vector((0.35 * side, 0.12, 0.78)),
            Vector((0.17 * side, 0.09, 0.82)),
        ]
        body.bevel_plate(sh_pts, Vector((0.0, 0.0, -0.055)), "slate_hi", "slate_dk", "slate", bevel=0.24)

    for base, tip, r, pkey in (
        ((0.0, 0.08, 1.02), (0.0, 0.25, 1.21), 0.074, "slate_hi"),
        ((0.0, 0.18, 0.88), (0.0, 0.41, 1.04), 0.080, "slate_dk"),
        ((0.0, 0.25, 0.72), (0.0, 0.48, 0.85), 0.080, "slate_hi"),
        ((0.0, 0.27, 0.56), (0.0, 0.49, 0.65), 0.074, "slate_dk"),
        ((0.0, 0.27, 0.42), (0.0, 0.46, 0.48), 0.062, "slate_hi"),
    ):
        body.cone(base, tip, r, pkey, segs=5)

    # Thick armored tail with banded rings and dorsal spikes
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.22, 0.39), 0.148, 0.148),
            ((0.0, 0.44, 0.34), 0.118, 0.118),
            ((0.0, 0.62, 0.36), 0.090, 0.090),
        ],
        "slate",
        segs=8,
        cap_start="slate_dk",
        cap_end="slate",
    )
    body.cone((0.0, 0.46, 0.43), (0.0, 0.55, 0.55), 0.044, "slate_dk", segs=5)

    body.tag = "tail2"
    body.sphere((0.0, 0.615, 0.360), 0.092, 0.050, 0.092, "slate_dk", segs=8, rings=5)
    body.tail(
        [
            ((0.0, 0.59, 0.355), 0.090, 0.090),
            ((0.0, 0.78, 0.42), 0.058, 0.058),
            ((0.0, 0.94, 0.52), 0.016, 0.016),
        ],
        "slate_dk",
        segs=8,
        cap_start="slate",
        cap_end="slate_hi",
    )
    body.cone((0.0, 0.76, 0.46), (0.0, 0.85, 0.57), 0.036, "slate_hi", segs=5)

    # Muscular clawed arms bent forward in heavy combat guard with articulated 3-claw hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.29 * side, -0.02, 0.82), 0.098, 0.098),
                ((0.40 * side, -0.08, 0.69), 0.086, 0.086),
                ((0.37 * side, -0.24, 0.64), 0.074, 0.074),
            ],
            "slate_hi",
            segs=8,
            cap_start="slate",
            cap_end="slate_dk",
        )
        body.sculpted_claw_hand(
            (0.37 * side, -0.24, 0.64),
            (-0.18 * side, -1.0, -0.15),
            (0.0, 0.20, 1.0),
            (side, -0.18 * side, 0.0),
            0.074,
            "slate_dk",
            "claw",
            fingers=3,
        )

    # Heavy grounded legs at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.19, 0.36, 0.18, 0.138, 0.120, 0.104, "slate", "slate_dk", "claw", (0.165, 0.225, 0.078), 3)

    core.finalize(body, mat_pal, col, seed=1802, jitter=0.034, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), (0.0, -0.06, 0.96)),
        ("Head", "Body", (0.0, -0.08, 0.98), (0.0, -0.12, 1.34)),
        ("Tail1", "Root", (0.0, 0.22, 0.39), (0.0, 0.62, 0.36)),
        ("Tail2", "Tail1", (0.0, 0.62, 0.36), (0.0, 0.94, 0.52)),
        ("Arm.L", "Body", (0.29, -0.02, 0.82), (0.37, -0.24, 0.64)),
        ("Arm.R", "Body", (-0.29, -0.02, 0.82), (-0.37, -0.24, 0.64)),
        ("Leg.L", "Root", (0.195, 0.0, 0.34), (0.205, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.195, 0.0, 0.34), (-0.205, -0.04, 0.02)),
    ]
    arm = core.build_armature_from_spec("Rhydonjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "tail1": "Tail1",
                "tail2": "Tail2",
                "arm_l": "Arm.L",
                "arm_r": "Arm.R",
                "leg_l": "Leg.L",
                "leg_r": "Leg.R",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 4.5 * s)],
                "Head": [((1, 0, 0), -6 * s), ((0, 0, 1), 6 * c)],
                "Arm.L": [((0, 1, 0), 14 * s)],
                "Arm.R": [((0, 1, 0), -14 * s)],
                "Tail1": [((0, 0, 1), 14 * s)],
                "Tail2": [((0, 0, 1), 18 * c)],
            },
            (0, 0, 0.016 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 6 * s), ((1, 0, 0), 6)],
                "Leg.L": [((1, 0, 0), 22 * s)],
                "Leg.R": [((1, 0, 0), -22 * s)],
                "Arm.L": [((1, 0, 0), -18 * s)],
                "Arm.R": [((1, 0, 0), 18 * s)],
                "Tail1": [((0, 0, 1), 14 * s)],
                "Tail2": [((0, 0, 1), 16 * s)],
            },
            (0, 0, 0.026 * abs(s)),
        )

    def attack(t):
        if t < 0.34:
            w = math.sin(math.pi * 0.5 * (t / 0.34))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Head": [((1, 0, 0), 10 * w)],
                    "Arm.L": [((0, 1, 0), -34 * w)],
                    "Arm.R": [((0, 1, 0), 34 * w)],
                    "Tail1": [((0, 0, 1), -14 * w)],
                },
                (0, 0.06 * w, 0.02 * w),
            )
        u = (t - 0.34) / 0.66
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 26 * s)],
                "Head": [((1, 0, 0), 10 * blend + 22 * s)],
                "Arm.L": [((0, 1, 0), -34 * blend), ((1, 0, 0), 38 * s)],
                "Arm.R": [((0, 1, 0), 34 * blend), ((1, 0, 0), 38 * s)],
                "Tail1": [((0, 0, 1), -14 * blend + 22 * s)],
                "Tail2": [((0, 0, 1), 26 * s)],
            },
            (0, -0.24 * s + 0.06 * blend, 0.04 * s + 0.02 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((1, 0, 0), -14 * p)],
                "Arm.L": [((0, 1, 0), -24 * p)],
                "Arm.R": [((0, 1, 0), 24 * p)],
            },
            (0, 0.14 * p, 0.02 * p),
        )

    bake_and_finish(
        "rhydonjoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.76,
        ortho_scale=1.78,
        face_target=head_c,
        face_ortho=0.48,
    )


# ======================================================================================
# 6. ABRAJOE (#063 Abra) — golden-yellow psychic fox with tall ears, brown armor & ringed tail
# ======================================================================================
def build_abrajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "gold": "#f2cb38",
        "gold_hi": "#ffe066",
        "gold_dk": "#c99b1a",
        "armor": "#7d4f2c",
        "armor_dk": "#563319",
        "nail": "#f8f4e2",
    }
    tags = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.08, 0.72)
    head_s = (0.94, 0.90, 0.90)
    col, mat_pal, body = setup_creature(
        "abrajoe",
        "Abrajoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=1901,
        cowl_main="gold",
        cowl_accent="gold_hi",
        cowl_extra=0.020,
    )

    # Tall pointed fox-like ears framing the cowl (well above/beside Joe's face)
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.125 * side, -0.02, 0.84), 0.048, 0.048, 0.048, "gold", segs=8, rings=5)
        body.cone((0.125 * side, -0.02, 0.84), (0.260 * side, 0.055, 1.16), (0.054, 0.070), "gold", segs=5)
        body.cone((0.132 * side, -0.042, 0.86), (0.222 * side, 0.018, 1.08), (0.028, 0.038), "armor", segs=4)

    # Smooth golden-yellow torso with flush dark-brown chest & waist coloring + rounded shoulder pauldrons
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.28, 0.02, 0.135, 0.124, 0.134),
            (0.38, 0.01, 0.166, 0.146, 0.156),
            (0.49, -0.01, 0.172, 0.152, 0.162),
            (0.58, -0.03, 0.148, 0.132, 0.142),
            (0.65, -0.05, 0.104, 0.094, 0.104),
        ],
        pf=0.90,
        pb=1.0,
    )

    def abra_torso_pal(k: int, i: int) -> str:
        if k == 1:
            return "armor_dk"
        if k >= 2 and i in (0, 1, 10, 11):
            return "armor"
        return "gold_dk" if i in (5, 6, 7) else "gold"

    body.loft([torso_sec.ring(z, 12) for z in torso_sec.z], abra_torso_pal, cap_start="gold_dk", cap_end="armor")

    for side in (1, -1):
        body.sphere((0.155 * side, -0.02, 0.525), 0.064, 0.062, 0.060, "armor", segs=8, rings=5)
        body.sphere((0.175 * side, -0.01, 0.535), 0.056, 0.058, 0.048, "armor_dk", segs=8, rings=4)

    # Long sculpted curled golden fox tail with raised dark-brown ring band
    body.tag = "tail"
    tail_raw = [
        ((0.0, 0.13, 0.32), 0.078, 0.078),
        ((0.05, 0.29, 0.29), 0.082, 0.082),
        ((0.12, 0.42, 0.34), 0.086, 0.086),
        ((0.18, 0.50, 0.42), 0.092, 0.092),
        ((0.20, 0.54, 0.53), 0.080, 0.080),
        ((0.16, 0.49, 0.66), 0.054, 0.054),
        ((0.11, 0.41, 0.76), 0.014, 0.014),
    ]
    rings = []
    m = len(tail_raw)
    for i, (pos_t, rx, ry) in enumerate(tail_raw):
        pos = Vector(pos_t)
        if i == 0:
            tan = Vector(tail_raw[1][0]) - pos
        elif i == m - 1:
            tan = pos - Vector(tail_raw[m - 2][0])
        else:
            tan = Vector(tail_raw[i + 1][0]) - Vector(tail_raw[i - 1][0])
        u, v = core.ortho_frame(tan, Vector((0, 0, 1)))
        rings.append(core.axis_ring(pos, u, v, rx, ry, 8))
    body.loft(
        rings,
        lambda k, _i: "armor_dk" if k == 2 else ("armor" if k == 3 else ("gold_dk" if k == 5 else "gold")),
        closed=True,
        cap_start="gold_dk",
        cap_end="gold_hi",
    )

    # Slender golden arms folded forward in calm psychic meditation pose
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.17 * side, -0.02, 0.52), 0.048, 0.048),
                ((0.24 * side, -0.09, 0.42), 0.040, 0.040),
                ((0.14 * side, -0.21, 0.39), 0.036, 0.036),
            ],
            "gold_hi",
            segs=8,
            cap_start="armor",
            cap_end="gold",
        )
        body.sculpted_claw_hand(
            (0.14 * side, -0.21, 0.39),
            (-0.35 * side, -0.90, -0.10),
            (0.0, 0.15, 1.0),
            (side, -0.30 * side, 0.0),
            0.038,
            "gold_hi",
            "nail",
            fingers=3,
        )

    # Clean levitating crossed-leg lotus meditation pose (zero stray floating diamond motes!)
    for side, tag, shin_z in ((1, "leg_l", 0.195), (-1, "leg_r", 0.155)):
        body.tag = tag
        body.limb(
            [
                ((0.11 * side, 0.00, 0.28), 0.072, 0.072),
                ((0.23 * side, -0.07, 0.23), 0.060, 0.060),
                ((0.08 * side, -0.19, shin_z), 0.048, 0.048),
                ((-0.07 * side, -0.17, shin_z - 0.015), 0.040, 0.040),
            ],
            "gold",
            segs=8,
            cap_start="gold_dk",
            cap_end="gold_dk",
        )
        body.sphere((0.23 * side, -0.07, 0.23), 0.062, 0.062, 0.058, "gold_hi", segs=8, rings=5)
        body.sphere((0.18 * side, -0.10, 0.255), 0.028, 0.028, 0.022, "armor", segs=6, rings=4)
        body.sculpted_claw_hand(
            (-0.07 * side, -0.17, shin_z - 0.015),
            (-0.85 * side, -0.45, -0.10),
            (0.0, 0.0, 1.0),
            (0.0, -1.0, 0.0),
            0.042,
            "gold_dk",
            "nail",
            fingers=3,
        )

    core.finalize(body, mat_pal, col, seed=1902, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.22), (0.0, 0.0, 0.34)),
        ("Body", "Root", (0.0, 0.0, 0.34), (0.0, -0.04, 0.62)),
        ("Head", "Body", (0.0, -0.06, 0.64), (0.0, -0.08, 0.94)),
        ("Tail", "Root", (0.0, 0.13, 0.32), (0.15, 0.48, 0.68)),
        ("Arm.L", "Body", (0.17, -0.02, 0.52), (0.14, -0.21, 0.39)),
        ("Arm.R", "Body", (-0.17, -0.02, 0.52), (-0.14, -0.21, 0.39)),
        ("Leg.L", "Root", (0.11, 0.0, 0.26), (0.20, -0.12, 0.19)),
        ("Leg.R", "Root", (-0.11, 0.0, 0.26), (-0.20, -0.12, 0.16)),
    ]
    arm = core.build_armature_from_spec("Abrajoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "tail": "Tail",
                "arm_l": "Arm.L",
                "arm_r": "Arm.R",
                "leg_l": "Leg.L",
                "leg_r": "Leg.R",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 4.5 * s)],
                "Head": [((1, 0, 0), -5 * s), ((0, 0, 1), 7 * c)],
                "Arm.L": [((0, 1, 0), 10 * s), ((1, 0, 0), 5 * c)],
                "Arm.R": [((0, 1, 0), -10 * s), ((1, 0, 0), 5 * c)],
                "Leg.L": [((1, 0, 0), 6 * s)],
                "Leg.R": [((1, 0, 0), -6 * s)],
                "Tail": [((0, 0, 1), 16 * s), ((1, 0, 0), 5 * c)],
            },
            (0, 0, 0.032 * s + 0.032),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 14), ((0, 1, 0), 6 * s)],
                "Head": [((1, 0, 0), -10)],
                "Leg.L": [((1, 0, 0), 10 * s), ((0, 1, 0), 5 * c)],
                "Leg.R": [((1, 0, 0), -10 * s), ((0, 1, 0), -5 * c)],
                "Arm.L": [((1, 0, 0), 8 * c)],
                "Arm.R": [((1, 0, 0), -8 * c)],
                "Tail": [((0, 0, 1), 20 * s)],
            },
            (0, 0, 0.045 + 0.025 * c),
        )

    def attack(t):
        if t < 0.34:
            w = math.sin(math.pi * 0.5 * (t / 0.34))
            return (
                {
                    "Body": [((1, 0, 0), -12 * w)],
                    "Head": [((1, 0, 0), -8 * w)],
                    "Arm.L": [((0, 1, 0), -38 * w), ((1, 0, 0), -18 * w)],
                    "Arm.R": [((0, 1, 0), 38 * w), ((1, 0, 0), -18 * w)],
                    "Tail": [((0, 0, 1), -16 * w)],
                },
                (0, 0.04 * w, 0.04 * w),
            )
        u = (t - 0.34) / 0.66
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -12 * blend + 20 * s)],
                "Head": [((1, 0, 0), -8 * blend + 10 * s)],
                "Arm.L": [((0, 1, 0), -38 * blend), ((1, 0, 0), -18 * blend + 46 * s)],
                "Arm.R": [((0, 1, 0), 38 * blend), ((1, 0, 0), -18 * blend + 46 * s)],
                "Tail": [((0, 0, 1), -16 * blend + 28 * s)],
            },
            (0, -0.18 * s + 0.04 * blend, 0.06 * s + 0.04 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((1, 0, 0), -14 * p)],
                "Arm.L": [((0, 1, 0), -26 * p)],
                "Arm.R": [((0, 1, 0), 26 * p)],
            },
            (0, 0.12 * p, 0.03 * p),
        )

    bake_and_finish(
        "abrajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.50,
        ortho_scale=1.38,
        face_target=head_c,
    )


BUILDERS = {
    "weedlejoe": build_weedlejoe,
    "nidoranjoe": build_nidoranjoe,
    "scytherjoe": build_scytherjoe,
    "clefairyjoe": build_clefairyjoe,
    "rhydonjoe": build_rhydonjoe,
    "abrajoe": build_abrajoe,
}


def main():
    selected = []
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    for i, arg in enumerate(args):
        if arg == "--only" and i + 1 < len(args):
            selected.extend(tok for tok in args[i + 1].split(",") if tok in BUILDERS)
        elif arg.startswith("--only="):
            selected.extend(tok for tok in arg.split("=", 1)[1].split(",") if tok in BUILDERS)
        elif arg in BUILDERS:
            selected.append(arg)
    targets = selected or list(BUILDERS.keys())
    for cid in targets:
        BUILDERS[cid]()
    print(f"Built {len(targets)} Title Screen Batch A creatures successfully.")


if __name__ == "__main__":
    main()
