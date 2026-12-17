"""Build and export 6 Gen 1 Title Screen Joe-faced creatures (Batch A) in Blender 5.1.

Creatures:
  1. weedlejoe   (#013 Weedle)     tan segmented caterpillar with pink bead feet, pink chin-nose puff, horn & stinger
  2. nidoranjoe  (#032 Nidoran♂)   compact lavender quadruped with large teal-lined ears, horn, spines & spots
  3. scytherjoe  (#123 Scyther)    sleek emerald bipedal mantis with twin curved cream scythes, back wings & 3-crest head
  4. clefairyjoe (#035 Clefairy)   plump pastel-pink fairy with brown-tipped ears, forehead curl, fairy wings & curled tail
  5. rhydonjoe   (#112 Rhydon)     broad slate-grey armored bipedal rhino with drill horn, belly armor & jagged spine
  6. abrajoe     (#063 Abra)       golden-yellow psychic fox-like creature with tall ears, brown armor & ringed tail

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
from blender.build_creatures import add_head_cowl, bake_and_finish, make_w_dict  # noqa: E402
from blender.build_creatures_ext import add_biped_leg, add_quad_leg, setup_creature  # noqa: E402


# ======================================================================================
# 1. WEEDLEJOE (#013 Weedle) — tan segmented caterpillar with horn, stinger & pink feet
# ======================================================================================
def build_weedlejoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "tan": "#d6a461",
        "tan_hi": "#eab977",
        "tan_dk": "#a8763b",
        "pink_nose": "#f296a0",
        "pink_foot": "#ea7f8c",
        "horn": "#f5ecd2",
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

    # Sharp cream forehead horn rooted cleanly above Joe's hairline (hairline ~0.581, crown ~0.627)
    body.tag = "head"
    body.cone((0.0, -0.30, 0.605), (0.0, -0.34, 0.655), 0.046, "horn_dk", segs=6, r_tip=0.036)
    body.cone((0.0, -0.33, 0.642), (0.0, -0.46, 0.875), 0.037, "horn", segs=6)

    # Signature Weedle pink/tan bulbous nose-puff tucked cleanly below Joe's chin (face stays 100% open)
    body.sphere((0.0, -0.38, 0.185), 0.068, 0.066, 0.048, "pink_nose", segs=10, rings=6)

    # Curving segmented tan caterpillar body (segments 1..6 curving along +Y)
    body.tag = "body"
    body.sphere((0.0, -0.20, 0.25), 0.142, 0.120, 0.132, "tan", segs=12, rings=6)
    body.sphere((0.0, -0.06, 0.185), 0.162, 0.130, 0.140, "tan_hi", segs=12, rings=6)
    body.sphere((0.0, -0.13, 0.215), 0.128, 0.060, 0.118, "tan_dk", segs=10, rings=5)

    body.tag = "mid"
    body.sphere((0.0, 0.09, 0.175), 0.164, 0.132, 0.138, "tan", segs=12, rings=6)
    body.sphere((0.0, 0.015, 0.178), 0.138, 0.058, 0.120, "tan_dk", segs=10, rings=5)
    body.sphere((0.0, 0.24, 0.195), 0.152, 0.126, 0.132, "tan_hi", segs=12, rings=6)
    body.sphere((0.0, 0.165, 0.182), 0.132, 0.056, 0.114, "tan_dk", segs=10, rings=5)

    body.tag = "tail"
    body.sphere((0.0, 0.39, 0.235), 0.132, 0.116, 0.116, "tan", segs=12, rings=6)
    body.sphere((0.0, 0.315, 0.212), 0.114, 0.052, 0.100, "tan_dk", segs=10, rings=5)
    body.sphere((0.0, 0.52, 0.285), 0.102, 0.096, 0.096, "tan_hi", segs=10, rings=6)
    # Sharp cream tail stinger
    body.cone((0.0, 0.56, 0.300), (0.0, 0.62, 0.335), 0.048, "horn_dk", segs=6, r_tip=0.036)
    body.cone((0.0, 0.60, 0.325), (0.0, 0.81, 0.455), 0.037, "horn", segs=6)

    # Pairs of small pink bead feet grounded cleanly at Z=0
    for tag, fy in (("body", -0.14), ("body", -0.02), ("mid", 0.10), ("mid", 0.22)):
        body.tag = tag
        for side in (1, -1):
            body.sphere((0.115 * side, fy, 0.036), 0.042, 0.044, 0.036, "pink_foot", segs=8, rings=5)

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
                "Body": [((1, 0, 0), 4 * s)],
                "Head": [((1, 0, 0), -5 * s), ((0, 0, 1), 6 * c)],
                "Mid": [((0, 0, 1), 5 * s)],
                "Tail": [((0, 0, 1), 12 * c), ((1, 0, 0), 4 * s)],
            },
            (0, 0, 0.008 * abs(s)),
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
        # Poison Sting lunge: coil back then jab forehead horn forward
        if t < 0.32:
            w = math.sin(math.pi * 0.5 * (t / 0.32))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w)],
                    "Head": [((1, 0, 0), -10 * w)],
                    "Mid": [((1, 0, 0), 8 * w)],
                    "Tail": [((1, 0, 0), 16 * w)],
                },
                (0, 0.06 * w, 0.02 * w),
            )
        u = (t - 0.32) / 0.68
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 20 * s)],
                "Head": [((1, 0, 0), -10 * blend + 24 * s)],
                "Mid": [((1, 0, 0), 8 * blend - 12 * s)],
                "Tail": [((1, 0, 0), 16 * blend + 18 * s)],
            },
            (0, -0.20 * s + 0.06 * blend, 0.04 * s + 0.02 * blend),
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
        "nido": "#9c70c4",
        "nido_dk": "#6a428e",
        "nido_hi": "#c09be2",
        "ear_in": "#2ba89c",
        "horn": "#f5f0dc",
        "horn_dk": "#d4c8a6",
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

    # Modest ivory forehead horn rooted cleanly above Joe's hairline (hairline ~0.614, crown ~0.657)
    body.tag = "head"
    body.cone((0.0, -0.215, 0.635), (0.0, -0.260, 0.680), 0.036, "horn_dk", segs=6, r_tip=0.028)
    body.cone((0.0, -0.250, 0.668), (0.0, -0.375, 0.815), 0.029, "horn", segs=6)

    # Large flared teal-lined Nidoran♂ ears
    for side in (1, -1):
        ear_pts = [
            Vector((0.105 * side, -0.11, 0.60)),
            Vector((0.285 * side, -0.09, 0.74)),
            Vector((0.335 * side, 0.04, 0.96)),
            Vector((0.155 * side, -0.01, 0.84)),
        ]
        body.plate(ear_pts, Vector((0.008 * side, 0.034, -0.008)), "nido", "nido_dk")
        ear_mid = sum(ear_pts, Vector()) * 0.25
        in_pts = [p.lerp(ear_mid, 0.22) + Vector((0.0, -0.010, 0.0)) for p in ear_pts]
        body.plate(in_pts, Vector((0.0, 0.022, 0.0)), "ear_in", "nido_dk")

    # Compact lavender-purple quadruped torso, small dorsal spines, and dark flank spots
    body.tag = "body"
    body.sphere((0.0, 0.08, 0.30), 0.21, 0.25, 0.17, "nido", segs=12, rings=7)
    body.sphere((0.0, -0.08, 0.33), 0.135, 0.115, 0.115, "nido_hi", segs=10, rings=5)
    for base, tip, r, pkey in (
        ((0.0, -0.02, 0.45), (0.0, 0.04, 0.59), 0.046, "nido_dk"),
        ((0.0, 0.07, 0.46), (0.0, 0.14, 0.61), 0.048, "nido_hi"),
        ((0.0, 0.16, 0.44), (0.0, 0.24, 0.56), 0.042, "nido_dk"),
        ((0.0, 0.24, 0.39), (0.0, 0.32, 0.48), 0.036, "nido_hi"),
    ):
        body.cone(base, tip, r, pkey, segs=5)
    for ox, oy, oz in ((0.185, 0.04, 0.33), (-0.185, 0.08, 0.32), (0.17, 0.18, 0.30), (-0.165, 0.20, 0.29)):
        body.octa((ox, oy, oz), 0.046, 0.050, 0.036, "nido_dk")

    # Tiny stubby tail
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.29, 0.26), 0.052, 0.052),
            ((0.0, 0.37, 0.28), 0.032, 0.032),
            ((0.0, 0.43, 0.31), 0.010, 0.010),
        ],
        "nido_dk",
        segs=7,
        cap_start="nido",
        cap_end="nido_dk",
    )

    # Four sturdy quadruped legs grounded cleanly at Z=0
    for tag, lx, ly in (("leg_fl", 0.14, -0.07), ("leg_fr", -0.14, -0.07), ("leg_bl", 0.14, 0.20), ("leg_br", -0.14, 0.20)):
        add_quad_leg(body, tag, lx, ly, 0.28, 0.072, 0.062, "nido_dk", "horn")
        body.box((lx, ly - 0.005, 0.010), 0.09, 0.09, 0.020, "nido_dk")

    core.finalize(body, mat_pal, col, seed=1502, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.06, 0.22), (0.0, 0.06, 0.36)),
        ("Body", "Root", (0.0, 0.06, 0.31), (0.0, -0.10, 0.37)),
        ("Head", "Body", (0.0, -0.13, 0.38), (0.0, -0.20, 0.56)),
        ("Tail", "Body", (0.0, 0.29, 0.26), (0.0, 0.43, 0.31)),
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
                "Body": [((1, 0, 0), 3 * s)],
                "Head": [((1, 0, 0), -5 * s), ((0, 0, 1), 6 * c)],
                "Tail": [((0, 0, 1), 16 * s)],
            },
            (0, 0, 0.010 * abs(s)),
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
        # Quick Horn Attack lunge
        if t < 0.30:
            w = math.sin(math.pi * 0.5 * (t / 0.30))
            return (
                {
                    "Body": [((1, 0, 0), -10 * w)],
                    "Head": [((1, 0, 0), 14 * w)],
                    "LegFL": [((1, 0, 0), -18 * w)],
                    "LegFR": [((1, 0, 0), -18 * w)],
                },
                (0, 0.06 * w, 0.01 * w),
            )
        u = (t - 0.30) / 0.70
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -10 * blend + 16 * s)],
                "Head": [((1, 0, 0), 14 * blend + 22 * s)],
                "LegFL": [((1, 0, 0), -18 * blend + 22 * s)],
                "LegFR": [((1, 0, 0), -18 * blend + 22 * s)],
                "LegBL": [((1, 0, 0), -24 * s)],
                "LegBR": [((1, 0, 0), -24 * s)],
            },
            (0, -0.22 * s + 0.06 * blend, 0.03 * s + 0.01 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -18 * p)],
                "Head": [((1, 0, 0), -14 * p)],
                "Tail": [((1, 0, 0), -14 * p)],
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
# 3. SCYTHERJOE (#123 Scyther) — emerald bipedal mantis with twin scythes & back wings
# ======================================================================================
def build_scytherjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "emerald": "#38a148",
        "emerald_hi": "#58c464",
        "emerald_dk": "#236b30",
        "cream": "#f4ecc8",
        "cream_dk": "#dcd09c",
        "blade": "#faf6e8",
        "blade_edge": "#dfd7bd",
        "wing": "#d8f5d4",
        "wing_back": "#b8e2b4",
    }
    tags = ["root", "body", "head", "tail", "wing_l", "wing_r", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.09, 1.04)
    head_s = (0.94, 0.90, 0.92)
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
        cowl_extra=0.020,
    )

    # Iconic 3-crest green mantis head framing Joe's face cleanly (above hairline ~1.208)
    body.tag = "head"
    body.cone((0.0, -0.06, 1.235), (0.0, 0.12, 1.44), (0.026, 0.046), "emerald_hi", segs=5)
    for side in (1, -1):
        body.cone((0.105 * side, -0.03, 1.200), (0.235 * side, 0.10, 1.430), (0.028, 0.042), "emerald", segs=5)

    # Sleek emerald bipedal mantis thorax + segmented cream chest plates
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.42, 0.02, 0.105, 0.095, 0.105),
            (0.54, 0.01, 0.120, 0.110, 0.120),
            (0.68, -0.01, 0.185, 0.150, 0.165),
            (0.81, -0.03, 0.165, 0.135, 0.145),
            (0.91, -0.06, 0.082, 0.078, 0.084),
        ],
        pf=0.92,
        pb=1.0,
    )

    def scyther_torso_pal(k: int, i: int) -> str:
        if i in (0, 1, 11):
            return "cream_dk" if k % 2 == 0 else "cream"
        return "emerald_dk" if i in (5, 6, 7) else "emerald"

    body.loft([torso_sec.ring(z, 12) for z in torso_sec.z], scyther_torso_pal, cap_start="emerald_dk", cap_end="emerald")

    # Tapered mantis abdomen tail at rear
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.08, 0.45), 0.095, 0.095),
            ((0.0, 0.23, 0.41), 0.138, 0.126),
            ((0.0, 0.39, 0.44), 0.108, 0.098),
            ((0.0, 0.54, 0.52), 0.026, 0.026),
        ],
        "emerald",
        segs=8,
        cap_start="emerald_dk",
        cap_end="emerald_hi",
    )

    # Swept pale-green/cream twin-pair mantis back wings
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        upper_pts = [
            Vector((0.08 * side, 0.12, 0.78)),
            Vector((0.36 * side, 0.26, 1.04)),
            Vector((0.58 * side, 0.36, 1.14)),
            Vector((0.50 * side, 0.34, 0.80)),
            Vector((0.18 * side, 0.18, 0.68)),
        ]
        body.plate(upper_pts, Vector((0.0, 0.016, -0.008)), "wing", "wing_back")
        lower_pts = [
            Vector((0.07 * side, 0.13, 0.66)),
            Vector((0.34 * side, 0.28, 0.74)),
            Vector((0.46 * side, 0.33, 0.60)),
            Vector((0.28 * side, 0.23, 0.48)),
        ]
        body.plate(lower_pts, Vector((0.0, 0.014, -0.008)), "wing", "wing_back")

    # Agile mantis arms + twin long curved cream scythe blades on forearms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.18 * side, -0.02, 0.79), 0.050, 0.050),
                ((0.30 * side, 0.04, 0.66), 0.042, 0.042),
                ((0.33 * side, -0.14, 0.61), 0.048, 0.048),
            ],
            "emerald_hi",
            segs=8,
            cap_start="emerald",
            cap_end="emerald_dk",
        )
        # Curved diamond-cross-section scythe blade sweeping forward and down
        blade_spine = [
            (Vector((0.33 * side, -0.14, 0.61)), 0.016, 0.048),
            (Vector((0.32 * side, -0.30, 0.57)), 0.014, 0.054),
            (Vector((0.27 * side, -0.46, 0.48)), 0.011, 0.044),
            (Vector((0.20 * side, -0.58, 0.35)), 0.006, 0.022),
        ]
        blade_rings = []
        for pos, w, h in blade_spine:
            blade_rings.append(
                [
                    pos + Vector((0.0, 0.0, h)),
                    pos + Vector((w * side, 0.0, 0.0)),
                    pos + Vector((0.0, 0.0, -h)),
                    pos + Vector((-w * side, 0.0, 0.0)),
                ]
            )
        bvr = body.loft(blade_rings, lambda _k, i: "blade_edge" if i in (1, 2) else "blade", closed=True, cap_start="blade_edge")
        body.fan(bvr[-1], Vector((0.15 * side, -0.66, 0.25)), "blade")

    # Sturdy mantis legs grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.limb(
            [
                ((0.125 * side, 0.01, 0.44), 0.078, 0.095),
                ((0.175 * side, -0.07, 0.25), 0.056, 0.068),
                ((0.165 * side, 0.01, 0.045), 0.044, 0.048),
            ],
            "emerald",
            segs=8,
            cap_start="emerald_dk",
            cap_end="emerald",
        )
        fx = 0.165 * side
        body.box((fx, -0.04, 0.028), 0.10, 0.15, 0.056, "emerald_dk")
        for dx in (-0.028, 0.028):
            body.cone((fx + dx, -0.105, 0.020), (fx + dx, -0.165, 0.008), 0.015, "cream", segs=5)

    core.finalize(body, mat_pal, col, seed=1602, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.48)),
        ("Body", "Root", (0.0, 0.0, 0.48), (0.0, -0.04, 0.88)),
        ("Head", "Body", (0.0, -0.06, 0.90), (0.0, -0.09, 1.24)),
        ("Tail", "Root", (0.0, 0.08, 0.45), (0.0, 0.54, 0.52)),
        ("Wing.L", "Body", (0.08, 0.12, 0.74), (0.48, 0.34, 0.98)),
        ("Wing.R", "Body", (-0.08, 0.12, 0.74), (-0.48, 0.34, 0.98)),
        ("Arm.L", "Body", (0.18, -0.02, 0.79), (0.33, -0.14, 0.61)),
        ("Arm.R", "Body", (-0.18, -0.02, 0.79), (-0.33, -0.14, 0.61)),
        ("Leg.L", "Root", (0.13, 0.01, 0.42), (0.165, -0.02, 0.02)),
        ("Leg.R", "Root", (-0.13, 0.01, 0.42), (-0.165, -0.02, 0.02)),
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
                "Body": [((1, 0, 0), 4 * s)],
                "Head": [((1, 0, 0), -4 * s), ((0, 0, 1), 5 * c)],
                "Arm.L": [((1, 0, 0), 6 * s), ((0, 1, 0), 6 * c)],
                "Arm.R": [((1, 0, 0), -6 * s), ((0, 1, 0), -6 * c)],
                "Wing.L": [((0, 0, 1), 10 * w)],
                "Wing.R": [((0, 0, 1), -10 * w)],
                "Tail": [((1, 0, 0), 5 * c)],
            },
            (0, 0, 0.014 * abs(s)),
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
        # Twin X-Scissor scythe slash
        if t < 0.34:
            w = math.sin(math.pi * 0.5 * (t / 0.34))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w)],
                    "Arm.L": [((0, 1, 0), -42 * w), ((0, 0, 1), 24 * w), ((1, 0, 0), -22 * w)],
                    "Arm.R": [((0, 1, 0), 42 * w), ((0, 0, 1), -24 * w), ((1, 0, 0), -22 * w)],
                    "Wing.L": [((0, 0, 1), 20 * w)],
                    "Wing.R": [((0, 0, 1), -20 * w)],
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
    )


# ======================================================================================
# 4. CLEFAIRYJOE (#035 Clefairy) — plump pastel-pink fairy with curl tuft & brown-tipped ears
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
    head_c = (0.0, -0.10, 0.56)
    head_s = (0.94, 0.90, 0.90)
    col, mat_pal, body = setup_creature(
        "clefairyjoe",
        "Clefairyjoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=1701,
        cowl_main="pink",
        cowl_accent="pink_hi",
        cowl_extra=0.024,
    )

    # Twin brown-tipped pointed Clefairy ears + curled pink forehead hair tuft ABOVE Joe's hairline (~0.725)
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.125 * side, -0.02, 0.68), (0.235 * side, 0.03, 0.86), 0.068, "pink", segs=6, r_tip=0.034)
        body.cone((0.235 * side, 0.03, 0.86), (0.300 * side, 0.06, 0.98), 0.034, "ear_brn", segs=6)

    # Curled forehead hair tuft rooted cleanly at z=0.755..0.88 (well above hairline)
    body.limb(
        [
            ((0.0, -0.08, 0.755), 0.036, 0.036),
            ((0.0, -0.12, 0.815), 0.034, 0.034),
            ((0.02, -0.16, 0.865), 0.030, 0.030),
            ((0.055, -0.15, 0.895), 0.024, 0.024),
        ],
        "pink_hi",
        segs=8,
        cap_start="pink",
        cap_end="pink_hi",
    )
    body.sphere((0.055, -0.135, 0.875), 0.036, 0.034, 0.036, "pink_hi", segs=8, rings=5)

    # Plump pastel-pink fairy body
    body.tag = "body"
    body.sphere((0.0, 0.02, 0.37), 0.26, 0.21, 0.25, "pink", segs=14, rings=8)
    body.sphere((0.0, -0.11, 0.35), 0.15, 0.10, 0.16, "pink_hi", segs=10, rings=5)

    # Tiny dark-tipped fairy wings on upper back
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        wpts = [
            Vector((0.09 * side, 0.18, 0.48)),
            Vector((0.24 * side, 0.27, 0.58)),
            Vector((0.28 * side, 0.30, 0.46)),
            Vector((0.14 * side, 0.22, 0.38)),
        ]
        body.plate(wpts, Vector((0.0, 0.018, -0.008)), "pink_hi", "pink_dk")
        body.sphere((0.26 * side, 0.29, 0.52), 0.030, 0.024, 0.038, "ear_brn", segs=6, rings=4)

    # Curled pink tail at rear
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.19, 0.25), 0.068, 0.068),
            ((0.0, 0.33, 0.29), 0.062, 0.062),
            ((0.0, 0.38, 0.39), 0.056, 0.056),
            ((0.0, 0.31, 0.46), 0.048, 0.048),
        ],
        "pink",
        segs=8,
        cap_start="pink_dk",
        cap_end="pink_hi",
    )
    body.sphere((0.0, 0.29, 0.45), 0.062, 0.058, 0.062, "pink_hi", segs=8, rings=5)

    # Stubby arms with tiny cream-pink fingers
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.21 * side, -0.02, 0.41), 0.068, 0.068),
                ((0.30 * side, -0.09, 0.37), 0.056, 0.056),
                ((0.35 * side, -0.14, 0.34), 0.046, 0.046),
            ],
            "pink_hi",
            segs=8,
            cap_start="pink",
            cap_end="pink_hi",
        )
        for dz in (-0.016, 0.016):
            body.cone((0.35 * side, -0.15, 0.34 + dz), (0.40 * side, -0.19, 0.33 + dz), 0.014, "nail", segs=5)

    # Grounded stubby pink legs at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.13, 0.22, 0.11, 0.092, 0.082, 0.074, "pink", "pink_dk", "nail", (0.115, 0.145, 0.056), 2)

    core.finalize(body, mat_pal, col, seed=1702, jitter=0.028, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.0, 0.15), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.0, 0.28), (0.0, -0.04, 0.48)),
        ("Head", "Body", (0.0, -0.08, 0.48), (0.0, -0.10, 0.80)),
        ("Tail", "Root", (0.0, 0.19, 0.25), (0.0, 0.36, 0.42)),
        ("Wing.L", "Body", (0.10, 0.18, 0.48), (0.26, 0.29, 0.54)),
        ("Wing.R", "Body", (-0.10, 0.18, 0.48), (-0.26, 0.29, 0.54)),
        ("Arm.L", "Body", (0.21, -0.02, 0.41), (0.35, -0.14, 0.34)),
        ("Arm.R", "Body", (-0.21, -0.02, 0.41), (-0.35, -0.14, 0.34)),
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
        w = math.sin(4 * math.pi * t)
        return (
            {
                "Body": [((0, 0, 1), 6 * c), ((1, 0, 0), 3 * s)],
                "Head": [((1, 0, 0), 4 * s)],
                "Arm.L": [((0, 1, 0), 14 * s)],
                "Arm.R": [((0, 1, 0), -14 * s)],
                "Wing.L": [((0, 0, 1), 12 * w)],
                "Wing.R": [((0, 0, 1), -12 * w)],
                "Tail": [((0, 0, 1), 14 * s)],
            },
            (0, 0, 0.014 * abs(s)),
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
        # Cheerful Metronome finger-waggle / double-slap hop
        if t < 0.35:
            w = math.sin(math.pi * 0.5 * (t / 0.35))
            return (
                {
                    "Body": [((1, 0, 0), -12 * w)],
                    "Arm.L": [((0, 1, 0), -48 * w), ((0, 0, 1), 16 * w)],
                    "Arm.R": [((0, 1, 0), 48 * w), ((0, 0, 1), -16 * w)],
                },
                (0, 0.04 * w, 0.04 * w),
            )
        u = (t - 0.35) / 0.65
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -12 * blend + 20 * s)],
                "Arm.L": [((0, 1, 0), -48 * blend), ((0, 0, 1), 16 * blend - 42 * s), ((1, 0, 0), 34 * s)],
                "Arm.R": [((0, 1, 0), 48 * blend), ((0, 0, 1), -16 * blend + 42 * s), ((1, 0, 0), 34 * s)],
            },
            (0, -0.18 * s + 0.04 * blend, 0.07 * s + 0.04 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((1, 0, 0), -12 * p)],
                "Arm.L": [((0, 1, 0), -26 * p)],
                "Arm.R": [((0, 1, 0), 26 * p)],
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
        "ivory": "#f5f0de",
        "ivory_dk": "#d4ccb2",
    }
    tags = ["root", "body", "head", "tail1", "tail2", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.12, 1.12)
    head_s = (1.02, 0.96, 0.96)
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
        cowl_extra=0.026,
    )

    # Pale ivory stepped drill forehead horn rooted cleanly ABOVE Joe's hairline (hairline ~1.296, crown ~1.346)
    body.tag = "head"
    body.cone((0.0, -0.145, 1.320), (0.0, -0.220, 1.385), 0.062, "ivory_dk", segs=6, r_tip=0.048)
    body.cone((0.0, -0.210, 1.375), (0.0, -0.295, 1.460), 0.052, "ivory", segs=6, r_tip=0.036)
    body.cone((0.0, -0.285, 1.450), (0.0, -0.435, 1.605), 0.039, "ivory", segs=6)
    # Smaller rear horn & side armored brow plates framing the hood
    body.cone((0.0, -0.04, 1.345), (0.0, 0.05, 1.475), 0.045, "slate_hi", segs=5)
    for side in (1, -1):
        body.cone((0.145 * side, -0.02, 1.24), (0.255 * side, 0.06, 1.37), (0.032, 0.046), "slate_dk", segs=5)

    # Broad armored slate-grey bipedal rhino torso + ridged light-grey belly armor
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.32, 0.04, 0.27, 0.24, 0.26),
            (0.46, 0.02, 0.30, 0.26, 0.28),
            (0.62, 0.00, 0.29, 0.25, 0.27),
            (0.78, -0.02, 0.26, 0.22, 0.24),
            (0.92, -0.05, 0.20, 0.17, 0.19),
            (1.00, -0.08, 0.13, 0.12, 0.13),
        ],
        pf=0.88,
        pb=1.0,
    )

    def rhydon_torso_pal(k: int, i: int) -> str:
        if i in (0, 1, 11):
            return "belly_dk" if k % 2 == 1 else "belly"
        return "slate_dk" if i in (5, 6, 7) else "slate"

    body.loft([torso_sec.ring(z, 12) for z in torso_sec.z], rhydon_torso_pal, cap_start="slate_dk", cap_end="slate")

    # Armored shoulder plates + jagged dorsal spine ridge down the back
    for side in (1, -1):
        body.octa((0.275 * side, -0.02, 0.85), 0.105, 0.125, 0.095, "slate_hi")
    for base, tip, r, pkey in (
        ((0.0, 0.08, 1.02), (0.0, 0.22, 1.16), 0.068, "slate_hi"),
        ((0.0, 0.18, 0.88), (0.0, 0.36, 0.99), 0.072, "slate_dk"),
        ((0.0, 0.24, 0.72), (0.0, 0.43, 0.80), 0.072, "slate_hi"),
        ((0.0, 0.26, 0.56), (0.0, 0.44, 0.62), 0.066, "slate_dk"),
        ((0.0, 0.26, 0.42), (0.0, 0.42, 0.46), 0.056, "slate_hi"),
    ):
        body.cone(base, tip, r, pkey, segs=5)

    # Thick armored tail with dorsal spikes
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.22, 0.39), 0.145, 0.145),
            ((0.0, 0.44, 0.34), 0.115, 0.115),
            ((0.0, 0.62, 0.36), 0.088, 0.088),
        ],
        "slate",
        segs=8,
        cap_start="slate_dk",
        cap_end="slate",
    )
    body.cone((0.0, 0.46, 0.43), (0.0, 0.54, 0.54), 0.044, "slate_dk", segs=5)

    body.tag = "tail2"
    body.tail(
        [
            ((0.0, 0.62, 0.36), 0.086, 0.086),
            ((0.0, 0.78, 0.42), 0.056, 0.056),
            ((0.0, 0.94, 0.52), 0.018, 0.018),
        ],
        "slate_dk",
        segs=8,
        cap_start="slate",
        cap_end="slate_hi",
    )
    body.cone((0.0, 0.76, 0.46), (0.0, 0.84, 0.56), 0.036, "slate_hi", segs=5)

    # Muscular clawed arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.28 * side, -0.02, 0.82), 0.095, 0.095),
                ((0.39 * side, -0.10, 0.68), 0.082, 0.082),
                ((0.42 * side, -0.22, 0.56), 0.072, 0.072),
            ],
            "slate_hi",
            segs=8,
            cap_start="slate",
            cap_end="slate_dk",
        )
        for dx, dz in ((-0.024, -0.015), (0.0, 0.020), (0.024, -0.015)):
            body.cone(
                (0.42 * side + dx, -0.24, 0.56 + dz),
                (0.45 * side + dx * 1.2, -0.33, 0.52 + dz),
                0.020,
                "ivory",
                segs=5,
            )

    # Heavy grounded legs at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.19, 0.36, 0.18, 0.135, 0.118, 0.102, "slate", "slate_dk", "ivory", (0.16, 0.22, 0.078), 3)

    core.finalize(body, mat_pal, col, seed=1802, jitter=0.034, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), (0.0, -0.06, 0.96)),
        ("Head", "Body", (0.0, -0.08, 0.98), (0.0, -0.12, 1.34)),
        ("Tail1", "Root", (0.0, 0.22, 0.39), (0.0, 0.62, 0.36)),
        ("Tail2", "Tail1", (0.0, 0.62, 0.36), (0.0, 0.94, 0.52)),
        ("Arm.L", "Body", (0.28, -0.02, 0.82), (0.42, -0.22, 0.56)),
        ("Arm.R", "Body", (-0.28, -0.02, 0.82), (-0.42, -0.22, 0.56)),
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
                "Body": [((1, 0, 0), 3 * s)],
                "Head": [((1, 0, 0), -4 * s), ((0, 0, 1), 4 * c)],
                "Arm.L": [((0, 1, 0), 8 * s)],
                "Arm.R": [((0, 1, 0), -8 * s)],
                "Tail1": [((0, 0, 1), 10 * s)],
                "Tail2": [((0, 0, 1), 14 * c)],
            },
            (0, 0, 0.014 * abs(s)),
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
        # Heavy Horn Drill / Megahorn lunge
        if t < 0.34:
            w = math.sin(math.pi * 0.5 * (t / 0.34))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Head": [((1, 0, 0), 10 * w)],
                    "Arm.L": [((0, 1, 0), -34 * w)],
                    "Arm.R": [((0, 1, 0), 34 * w)],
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
        body.cone((0.125 * side, -0.02, 0.84), (0.255 * side, 0.05, 1.15), (0.052, 0.068), "gold", segs=5)
        body.cone((0.132 * side, -0.04, 0.86), (0.220 * side, 0.02, 1.07), (0.026, 0.036), "armor", segs=4)

    # Slender golden-yellow torso with brown chest & shoulder armor plates
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.28, 0.02, 0.13, 0.12, 0.13),
            (0.38, 0.01, 0.16, 0.14, 0.15),
            (0.49, -0.01, 0.165, 0.145, 0.155),
            (0.58, -0.03, 0.14, 0.125, 0.135),
            (0.64, -0.05, 0.08, 0.075, 0.082),
        ],
        pf=0.90,
        pb=1.0,
    )

    def abra_torso_pal(k: int, i: int) -> str:
        if k >= 2 and i in (0, 1, 11):
            return "armor_dk" if k == 2 else "armor"
        return "gold_dk" if i in (5, 6, 7) else "gold"

    body.loft([torso_sec.ring(z, 12) for z in torso_sec.z], abra_torso_pal, cap_start="gold_dk", cap_end="armor")

    # Sculpted brown shoulder armor pauldrons & central chest ridge
    for side in (1, -1):
        body.octa((0.175 * side, -0.01, 0.545), 0.066, 0.078, 0.056, "armor")
    body.box((0.0, -0.145, 0.48), 0.15, 0.045, 0.12, "armor")
    body.box((0.0, -0.152, 0.43), 0.11, 0.040, 0.04, "armor_dk")

    # Long golden tail with distinct brown ring band
    body.tag = "tail"
    tail_pts = [
        ((0.0, 0.13, 0.34), 0.072, 0.072),
        ((0.0, 0.28, 0.31), 0.068, 0.068),
        ((0.0, 0.42, 0.34), 0.064, 0.064),
        ((0.0, 0.54, 0.42), 0.058, 0.058),
        ((0.0, 0.64, 0.52), 0.036, 0.036),
        ((0.0, 0.70, 0.59), 0.012, 0.012),
    ]
    rings = []
    m = len(tail_pts)
    for i, (pos_t, rx, ry) in enumerate(tail_pts):
        pos = Vector(pos_t)
        if i == 0:
            tan = Vector(tail_pts[1][0]) - pos
        elif i == m - 1:
            tan = pos - Vector(tail_pts[m - 2][0])
        else:
            tan = Vector(tail_pts[i + 1][0]) - Vector(tail_pts[i - 1][0])
        u, v = core.ortho_frame(tan, Vector((0, 0, 1)))
        rings.append(core.axis_ring(pos, u, v, rx, ry, 8))
    body.loft(
        rings,
        lambda k, _i: "armor" if k == 2 else ("gold_dk" if k == 4 else "gold"),
        closed=True,
        cap_start="gold_dk",
        cap_end="gold_hi",
    )

    # Slender golden arms with 3-fingered hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.17 * side, -0.02, 0.52), 0.048, 0.048),
                ((0.25 * side, -0.10, 0.43), 0.040, 0.040),
                ((0.26 * side, -0.19, 0.39), 0.036, 0.036),
            ],
            "gold_hi",
            segs=8,
            cap_start="armor",
            cap_end="gold",
        )
        for dx, dz in ((-0.016, -0.010), (0.0, 0.012), (0.016, -0.010)):
            body.cone((0.26 * side + dx, -0.21, 0.39 + dz), (0.28 * side + dx * 1.2, -0.27, 0.37 + dz), 0.011, "nail", segs=5)

    # Grounded golden legs at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.11, 0.30, 0.15, 0.085, 0.072, 0.062, "gold", "gold_dk", "nail", (0.10, 0.15, 0.056), 3)

    core.finalize(body, mat_pal, col, seed=1902, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.22), (0.0, 0.0, 0.34)),
        ("Body", "Root", (0.0, 0.0, 0.34), (0.0, -0.04, 0.62)),
        ("Head", "Body", (0.0, -0.06, 0.64), (0.0, -0.08, 0.94)),
        ("Tail", "Root", (0.0, 0.13, 0.34), (0.0, 0.64, 0.52)),
        ("Arm.L", "Body", (0.17, -0.02, 0.52), (0.26, -0.19, 0.39)),
        ("Arm.R", "Body", (-0.17, -0.02, 0.52), (-0.26, -0.19, 0.39)),
        ("Leg.L", "Root", (0.115, 0.0, 0.28), (0.12, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.115, 0.0, 0.28), (-0.12, -0.04, 0.02)),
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
                "Body": [((1, 0, 0), 4 * s)],
                "Head": [((1, 0, 0), -5 * s), ((0, 0, 1), 6 * c)],
                "Arm.L": [((0, 1, 0), 10 * s)],
                "Arm.R": [((0, 1, 0), -10 * s)],
                "Tail": [((0, 0, 1), 16 * s)],
            },
            (0, 0, 0.014 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 6 * s), ((1, 0, 0), 6)],
                "Leg.L": [((1, 0, 0), 24 * s)],
                "Leg.R": [((1, 0, 0), -24 * s)],
                "Arm.L": [((1, 0, 0), -18 * s)],
                "Arm.R": [((1, 0, 0), 18 * s)],
                "Tail": [((0, 0, 1), 18 * s)],
            },
            (0, 0, 0.022 * abs(s)),
        )

    def attack(t):
        # Psychic Teleport/Confusion focus & palm thrust
        if t < 0.34:
            w = math.sin(math.pi * 0.5 * (t / 0.34))
            return (
                {
                    "Body": [((1, 0, 0), -12 * w)],
                    "Head": [((1, 0, 0), -8 * w)],
                    "Arm.L": [((0, 1, 0), -38 * w), ((1, 0, 0), -18 * w)],
                    "Arm.R": [((0, 1, 0), 38 * w), ((1, 0, 0), -18 * w)],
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
