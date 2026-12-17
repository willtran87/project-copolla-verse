"""Build and export 6 Gen 1 Title Screen Joe-faced creatures (Batch A) in Blender 5.1.

Creatures:
  1. weedlejoe   (#013 Weedle)     curved multi-segment tan caterpillar with pink button nose, bead feet, horn & curved stinger
  2. nidoranjoe  (#032 Nidoran♂)   compact lavender quadruped with organic spots, broad teal-lined ears, horn & dorsal barbs
  3. scytherjoe  (#123 Scyther)    sleek emerald bipedal mantis with brow/cheek crests, ivory scythes & 4 translucent wing blades
  4. clefairyjoe (#035 Clefairy)   plump pastel-pink fairy with broad brown-tipped ears, plush curled tuft, back wings & spiral tail
  5. rhydonjoe   (#112 Rhydon)     broad slate-grey armored bipedal rhino with spiraling drill horn, chest/dorsal plates & tail
  6. abrajoe     (#063 Abra)       golden-yellow psychic fox with curved fox cowl, brown chest/shoulder armor & floating ringed tail

Every creature wears Joe's exact 1024px face via `joe_face.py`, faces -Y, is grounded at Z=0,
and exports 4 NLA clips in exact order: Idle, Walk, Attack, Hit.
"""

from __future__ import annotations

import math
import os
import sys

import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, joe_face  # noqa: E402
from blender.build_creatures import _add_curved_blade, bake_and_finish, make_w_dict  # noqa: E402
from blender.build_creatures_ext import add_biped_leg, add_quad_leg, setup_creature  # noqa: E402


def _make_translucent_vc_mat(
    name: str,
    alpha: float = 0.72,
    roughness: float = 0.24,
) -> bpy.types.Material:
    """Create a double-sided translucent pearlescent material for insect wings."""
    mat, nt, bsdf = core.new_principled(name, roughness=roughness, metallic=0.05)
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    vc.location = (-260, 0)
    nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Alpha"].default_value = alpha
    coat_in = bsdf.inputs.get("Coat Weight")
    if coat_in is not None:
        coat_in.default_value = 0.35
    if hasattr(mat, "blend_method"):
        mat.blend_method = "BLEND"
    mat.use_backface_culling = False
    return mat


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
# 1. WEEDLEJOE (#013 Weedle) — curved multi-segment grub with sharp stinger & pink nose
# ======================================================================================
def build_weedlejoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "tan": "#d6a461",
        "tan_hi": "#eab977",
        "tan_dk": "#a8763b",
        "chitin_band": "#9e6b32",
        "pink_nose": "#f296a0",
        "pink_foot": "#ea7f8c",
        "horn": "#f7efd8",
        "horn_dk": "#d8caa8",
    }
    tags = ["root", "body", "head", "mid", "tail"]
    head_c = (0.0, -0.27, 0.44)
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

    # Sharp glossy cream forehead horn rooted cleanly above Joe's hairline
    body.tag = "head"
    _add_tapered_horn(
        body,
        (0.0, -0.27, 0.620),
        (0.0, -0.34, 0.755),
        (0.0, -0.41, 0.885),
        0.050,
        0.028,
        "horn_dk",
        "horn",
        segs=6,
    )

    # Iconic plump Weedle pink button nose tucked cleanly below Joe's chin (face stays 100% open)
    body.sphere((0.0, -0.315, 0.238), 0.068, 0.060, 0.048, "pink_nose", segs=10, rings=6)

    # Smooth neck bridge sealing Joe's cowl cleanly into the curved caterpillar body
    body.tag = "body"
    body.sphere((0.0, -0.235, 0.340), 0.146, 0.132, 0.128, "tan", segs=12, rings=6)

    # Curved multi-segment tan grub arching cleanly down onto grounded belly segments and up to tail
    seg_specs = [
        ("body", (0.0, -0.175, 0.260), (0.160, 0.132, 0.142), "tan_hi", 12, 6),
        ("body", (0.0, -0.115, 0.215), (0.126, 0.072, 0.116), "chitin_band", 10, 5),
        ("body", (0.0, -0.055, 0.185), (0.168, 0.136, 0.144), "tan", 12, 6),
        ("mid", (0.0, 0.022, 0.168), (0.130, 0.068, 0.116), "chitin_band", 10, 5),
        ("mid", (0.0, 0.095, 0.162), (0.166, 0.136, 0.140), "tan_hi", 12, 6),
        ("mid", (0.0, 0.172, 0.176), (0.124, 0.064, 0.112), "chitin_band", 10, 5),
        ("mid", (0.0, 0.242, 0.198), (0.152, 0.128, 0.134), "tan", 12, 6),
        ("tail", (0.0, 0.312, 0.230), (0.112, 0.058, 0.104), "chitin_band", 10, 5),
        ("tail", (0.0, 0.378, 0.268), (0.132, 0.116, 0.118), "tan_hi", 12, 6),
        ("tail", (0.0, 0.440, 0.310), (0.096, 0.052, 0.090), "chitin_band", 10, 5),
        ("tail", (0.0, 0.495, 0.352), (0.104, 0.098, 0.100), "tan", 10, 6),
    ]
    for tag, ctr, rads, pkey, s_cnt, r_cnt in seg_specs:
        body.tag = tag
        body.sphere(ctr, rads[0], rads[1], rads[2], pkey, segs=s_cnt, rings=r_cnt)

    # Signature Weedle curved teardrop-to-sharp tail stinger (matching 013_weedlejoe.png)
    body.tag = "tail"
    body.limb(
        [
            ((0.0, 0.530, 0.382), 0.046, 0.046),
            ((0.0, 0.585, 0.435), 0.062, 0.064),
            ((0.0, 0.625, 0.515), 0.042, 0.044),
            ((0.0, 0.630, 0.600), 0.016, 0.016),
            ((0.0, 0.618, 0.665), 0.004, 0.004),
        ],
        "horn",
        segs=7,
        cap_start="horn_dk",
        cap_end="horn",
        smooth_path=True,
    )

    # Pairs of plump pink pod feet along the curved segments, grounded cleanly at Z=0
    for tag, fy, fz in (
        ("body", -0.145, 0.095),
        ("body", -0.045, 0.042),
        ("mid", 0.088, 0.040),
        ("mid", 0.220, 0.068),
        ("tail", 0.365, 0.155),
    ):
        body.tag = tag
        for side in (1, -1):
            body.sphere((0.112 * side, fy, fz), 0.044, 0.046, 0.042, "pink_foot", segs=8, rings=5)

    core.finalize(body, mat_pal, col, seed=1402, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.06, 0.12), (0.0, 0.06, 0.26)),
        ("Body", "Root", (0.0, -0.02, 0.18), (0.0, -0.20, 0.28)),
        ("Head", "Body", (0.0, -0.23, 0.32), (0.0, -0.27, 0.58)),
        ("Mid", "Root", (0.0, 0.06, 0.17), (0.0, 0.28, 0.21)),
        ("Tail", "Mid", (0.0, 0.31, 0.23), (0.0, 0.60, 0.52)),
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
        target_z=0.40,
        ortho_scale=1.34,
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
    head_c = (0.0, -0.20, 0.45)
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

    # Glossy tapered ivory forehead horn rooted cleanly above Joe's hairline
    body.tag = "head"
    _add_tapered_horn(
        body,
        (0.0, -0.215, 0.625),
        (0.0, -0.310, 0.725),
        (0.0, -0.395, 0.815),
        0.040,
        0.021,
        "horn_dk",
        "horn",
        segs=6,
    )

    # Broad swept-back scalloped teal-lined Nidoran♂ ears with seamless root & spiked outer edge
    for side in (1, -1):
        body.sphere((0.105 * side, -0.105, 0.545), 0.056, 0.058, 0.056, "nido", segs=8, rings=5)
        ear_pts = [
            Vector((0.105 * side, -0.115, 0.545)),
            Vector((0.265 * side, -0.055, 0.665)),
            Vector((0.385 * side, 0.065, 0.825)),
            Vector((0.355 * side, 0.110, 0.860)),
            Vector((0.395 * side, 0.165, 0.965)),
            Vector((0.265 * side, 0.130, 0.920)),
            Vector((0.220 * side, 0.085, 0.895)),
            Vector((0.135 * side, -0.015, 0.735)),
        ]
        body.bevel_plate(ear_pts, Vector((0.008 * side, 0.036, -0.010)), "nido", "nido_dk", "nido_hi", bevel=0.22)
        ear_mid = sum(ear_pts, Vector()) / len(ear_pts)
        in_pts = [p.lerp(ear_mid, 0.22) + Vector((0.0, -0.010, 0.0)) for p in ear_pts]
        body.bevel_plate(in_pts, Vector((0.0, 0.020, 0.0)), "ear_in", "nido_dk", "nido_hi", bevel=0.18)

    # Smooth thick lavender neck-to-chest bridge sealing Joe's cowl cleanly into compact quadruped torso
    body.tag = "body"
    body.sphere((0.0, 0.08, 0.305), 0.220, 0.255, 0.180, "nido", segs=12, rings=7)
    body.limb(
        [
            ((0.0, -0.01, 0.32), 0.182, 0.168),
            ((0.0, -0.10, 0.36), 0.162, 0.150),
            ((0.0, -0.175, 0.415), 0.136, 0.128),
        ],
        "nido",
        segs=10,
        cap_start="nido",
        cap_end="nido",
        smooth_path=True,
    )
    body.sphere((0.0, -0.11, 0.345), 0.162, 0.145, 0.136, "nido_hi", segs=10, rings=5)
    for sx, sy, sz in ((0.12, -0.06, 0.275), (-0.12, -0.06, 0.275), (0.125, 0.19, 0.285), (-0.125, 0.19, 0.285)):
        body.sphere((sx, sy, sz), 0.092, 0.098, 0.092, "nido", segs=8, rings=5)

    # Bold swept-back jagged dorsal spine blades down Nidoran♂'s back
    barb_specs = [
        ((0.0, -0.03, 0.44), (0.0, 0.02, 0.54), (0.0, 0.10, 0.635), 0.062, "nido_dk", "nido_hi"),
        ((0.0, 0.07, 0.46), (0.0, 0.14, 0.57), (0.0, 0.23, 0.665), 0.068, "nido_hi", "nido_dk"),
        ((0.0, 0.17, 0.44), (0.0, 0.24, 0.53), (0.0, 0.32, 0.605), 0.060, "nido_dk", "nido_hi"),
        ((0.0, 0.25, 0.39), (0.0, 0.31, 0.46), (0.0, 0.38, 0.515), 0.048, "nido_hi", "nido_dk"),
    ]
    for b, m, t, w, p1, p2 in barb_specs:
        _add_curved_blade(body, Vector(b), Vector(m), Vector(t), w, w * 0.95, w * 0.46, p1, p2, up_hint=Vector((1, 0, 0)))

    # Flush organic dark flank/haunch spots
    for ox, oy, oz, rx, ry, rz in (
        (0.196, 0.03, 0.33, 0.026, 0.052, 0.038),
        (-0.196, 0.07, 0.32, 0.026, 0.052, 0.038),
        (0.178, 0.18, 0.30, 0.024, 0.044, 0.034),
        (-0.174, 0.20, 0.29, 0.024, 0.044, 0.034),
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

    # Four sturdy quadruped legs grounded cleanly at Z=0
    for tag, lx, ly in (("leg_fl", 0.14, -0.07), ("leg_fr", -0.14, -0.07), ("leg_bl", 0.14, 0.20), ("leg_br", -0.14, 0.20)):
        add_quad_leg(body, tag, lx, ly, 0.28, 0.076, 0.062, "nido_dk", "claw")

    core.finalize(body, mat_pal, col, seed=1502, jitter=0.030, shade_min=0.72)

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
        ortho_scale=1.34,
        face_target=head_c,
    )


# ======================================================================================
# 3. SCYTHERJOE (#123 Scyther) — emerald bipedal mantis with scythes & 4 translucent wings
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
        "wing_pearl": "#d8f5d5",
        "wing_vein_chitin": "#86cb8e",
        "claw": "#f4ecc8",
    }
    tags = ["root", "body", "head", "tail", "wing_l", "wing_r", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.09, 1.04)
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

    # Integrated sleek mantis brow-and-cheek crest horns (swept-back faceted blades, NOT thin sticks!)
    body.tag = "head"
    _add_curved_blade(
        body,
        Vector((0.0, -0.09, 1.18)),
        Vector((0.0, 0.02, 1.29)),
        Vector((0.0, 0.16, 1.38)),
        0.075,
        0.068,
        0.028,
        "emerald_hi",
        "emerald_dk",
        up_hint=Vector((0, -1, 0)),
    )
    for side in (1, -1):
        crest_pts = [
            Vector((0.08 * side, -0.06, 1.15)),
            Vector((0.15 * side, -0.01, 1.22)),
            Vector((0.25 * side, 0.10, 1.33)),
            Vector((0.18 * side, 0.07, 1.19)),
            Vector((0.11 * side, -0.02, 1.10)),
        ]
        body.bevel_plate(crest_pts, Vector((0.0, 0.024, -0.012)), "emerald_hi", "emerald_dk", "emerald", bevel=0.22)

    # Sleek contoured emerald-and-cream mantis neck bridge + wasp-waisted thorax (zero neck gap!)
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.42, 0.02, 0.092, 0.084, 0.094),
            (0.54, 0.01, 0.118, 0.106, 0.116),
            (0.68, -0.01, 0.182, 0.150, 0.162),
            (0.81, -0.035, 0.162, 0.136, 0.146),
            (0.90, -0.065, 0.104, 0.094, 0.102),
            (0.955, -0.082, 0.092, 0.084, 0.092),
        ],
        pf=0.92,
        pb=1.0,
    )

    def scyther_torso_pal(k: int, i: int) -> str:
        if 1 <= k <= 4 and i in (0, 1, 11):
            return "chitin_cream"
        return "emerald_dk" if i in (5, 6, 7) else "emerald"

    body.loft([torso_sec.ring(z, 12) for z in torso_sec.z], scyther_torso_pal, cap_start="emerald_dk", cap_end="emerald")

    # Smooth emerald shoulder sockets
    for side in (1, -1):
        body.sphere((0.168 * side, -0.02, 0.785), 0.078, 0.076, 0.074, "emerald", segs=9, rings=5)
        body.sphere((0.155 * side, 0.01, 0.805), 0.068, 0.068, 0.064, "chitin_plate", segs=8, rings=5)

    # Wasp-waisted segmented mantis abdomen curving gracefully back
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

    # Solid chitin wing roots & leading-edge ribs on body mesh
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        body.sphere((0.09 * side, 0.12, 0.75), 0.044, 0.044, 0.056, "chitin_plate", segs=8, rings=5)
        body.limb(
            [((0.09 * side, 0.12, 0.78), 0.015), ((0.38 * side, 0.27, 1.07), 0.011), ((0.64 * side, 0.38, 1.21), 0.005)],
            "wing_vein_chitin",
            segs=5,
            cap_end="wing_vein_chitin",
        )
        body.limb(
            [((0.08 * side, 0.13, 0.66), 0.012), ((0.35 * side, 0.28, 0.76), 0.009), ((0.50 * side, 0.35, 0.64), 0.004)],
            "wing_vein_chitin",
            segs=5,
            cap_end="wing_vein_chitin",
        )

    # Sleek mantis arms + broad curved glossy ivory scythe-blade forearms raised in dynamic guard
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
        blade_spine = [
            (Vector((0.32 * side, -0.16, 0.74)), 0.022, 0.066),
            (Vector((0.31 * side, -0.30, 0.81)), 0.024, 0.082),
            (Vector((0.26 * side, -0.46, 0.76)), 0.020, 0.074),
            (Vector((0.18 * side, -0.59, 0.63)), 0.014, 0.054),
            (Vector((0.11 * side, -0.68, 0.48)), 0.008, 0.028),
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
        body.fan(bvr[-1], Vector((0.065 * side, -0.76, 0.35)), "blade")

    # Sturdy mantis legs with armored emerald thigh/knee guards grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.145, 0.44, 0.24, 0.092, 0.068, 0.050, "emerald", "emerald_dk", "claw", (0.115, 0.165, 0.054), 3)
        body.sphere((0.155 * side, -0.02, 0.28), 0.072, 0.078, 0.088, "emerald_hi", segs=8, rings=5)
        body.cone((0.155 * side, -0.03, 0.33), (0.175 * side, -0.06, 0.44), 0.042, "emerald_hi", segs=5)

    core.finalize(body, mat_pal, col, seed=1602, jitter=0.030, shade_min=0.72)

    # 4 sleek translucent pearlescent wing blades on separate translucent mesh object
    wings_part = core.Part("Scytherjoe_Wings")
    mat_wings = _make_translucent_vc_mat("Mat_Scytherjoe_Wings", alpha=0.72, roughness=0.22)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        wings_part.tag = tag
        upper_pts = [
            Vector((0.09 * side, 0.12, 0.78)),
            Vector((0.38 * side, 0.27, 1.07)),
            Vector((0.64 * side, 0.38, 1.21)),
            Vector((0.54 * side, 0.36, 0.84)),
            Vector((0.18 * side, 0.18, 0.68)),
        ]
        wings_part.bevel_plate(upper_pts, Vector((0.0, 0.012, -0.006)), "wing_pearl", "wing_vein_chitin", "wing_vein_chitin", bevel=0.18)

        lower_pts = [
            Vector((0.08 * side, 0.13, 0.66)),
            Vector((0.35 * side, 0.28, 0.76)),
            Vector((0.50 * side, 0.35, 0.64)),
            Vector((0.30 * side, 0.24, 0.49)),
        ]
        wings_part.bevel_plate(lower_pts, Vector((0.0, 0.010, -0.006)), "wing_pearl", "wing_vein_chitin", "wing_vein_chitin", bevel=0.18)

    core.finalize(wings_part, mat_wings, col, seed=1603, jitter=0.018, shade_min=0.80)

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
        ortho_scale=1.74,
        face_target=head_c,
        face_ortho=0.48,
    )


# ======================================================================================
# 4. CLEFAIRYJOE (#035 Clefairy) — round/plush pastel-pink fairy with curled tuft & back wings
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
    blob_r = (0.290, 0.255, 0.310)
    head_c = (0.0, blob_c[1] - blob_r[1], 0.46)

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Clefairyjoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Clefairyjoe_Face")

    body = core.Part("Clefairyjoe_Body")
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

    # Round plush pastel-pink oval body
    body.tag = "body"
    body.sphere(blob_c, blob_r[0], blob_r[1], blob_r[2], "pink", segs=14, rings=8)

    # Broad wide triangular brown-tipped fairy ears (wide in Front view, matching 035_clefairyjoe.png)
    for side in (1, -1):
        body.sphere((0.185 * side, -0.01, 0.615), 0.100, 0.088, 0.090, "pink", segs=8, rings=5)
        body.limb(
            [
                ((0.185 * side, -0.01, 0.610), 0.122, 0.086),
                ((0.305 * side, 0.02, 0.760), 0.058, 0.044),
            ],
            "pink",
            segs=6,
            cap_start="pink",
            cap_end="ear_brn",
            up_hint=Vector((0, -1, 0)),
        )
        body.cone((0.305 * side, 0.02, 0.760), (0.390 * side, 0.04, 0.865), (0.058, 0.044), "ear_brn", segs=6, up_hint=Vector((0, -1, 0)))

    # Plush sculpted curled pink forehead hair tuft resting snugly on crown
    body.tag = "head"
    body.sphere((-0.015, -0.04, 0.735), 0.078, 0.072, 0.068, "pink_hi", segs=9, rings=5)
    body.limb(
        [
            ((-0.025, -0.03, 0.720), 0.068, 0.064),
            ((-0.030, -0.09, 0.790), 0.066, 0.064),
            ((0.015, -0.145, 0.848), 0.058, 0.056),
            ((0.072, -0.145, 0.865), 0.048, 0.048),
            ((0.088, -0.105, 0.835), 0.038, 0.038),
            ((0.054, -0.088, 0.802), 0.032, 0.032),
        ],
        "pink_hi",
        segs=9,
        cap_start="pink",
        cap_end="pink_hi",
        smooth_path=True,
    )
    body.sphere((0.046, -0.102, 0.812), 0.046, 0.046, 0.046, "pink_hi", segs=8, rings=5)

    # Cute plush ruffled pastel-pink back wings (clean silhouette without awkward brown side knobs)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        wpts = [
            Vector((0.09 * side, 0.20, 0.50)),
            Vector((0.23 * side, 0.28, 0.60)),
            Vector((0.29 * side, 0.32, 0.52)),
            Vector((0.26 * side, 0.30, 0.42)),
            Vector((0.14 * side, 0.23, 0.38)),
        ]
        body.bevel_plate(wpts, Vector((0.0, 0.020, -0.008)), "pink_hi", "pink_dk", "pink", bevel=0.26)
        for lx, ly, lz, rx, rz, pk in (
            (0.22 * side, 0.29, 0.57, 0.046, 0.046, "pink_hi"),
            (0.27 * side, 0.32, 0.50, 0.044, 0.046, "pink_hi"),
            (0.24 * side, 0.30, 0.43, 0.042, 0.042, "pink_dk"),
        ):
            body.sphere((lx, ly, lz), rx, 0.028, rz, pk, segs=7, rings=4)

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

    # Plump fairy arms with tiny white claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.23 * side, -0.02, 0.42), 0.076, 0.074),
                ((0.32 * side, -0.09, 0.40), 0.060, 0.060),
                ((0.29 * side, -0.18, 0.38), 0.048, 0.048),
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

    core.finalize(body, mat_pal, col, seed=1702, jitter=0.026, shade_min=0.74)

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
# 5. RHYDONJOE (#112 Rhydon) — armored rhino with drill horn, chest carapace & dorsal plates
# ======================================================================================
def build_rhydonjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "slate": "#7c8594",
        "slate_hi": "#98a2b3",
        "slate_dk": "#535b68",
        "belly": "#ddd4be",
        "belly_dk": "#b8ae96",
        "horn_ivory": "#f5f0de",
        "horn_ivory_dk": "#d4ccb2",
        "claw": "#f5f0de",
    }
    tags = ["root", "body", "head", "tail1", "tail2", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.11, 1.09)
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

    # Bold spiraling glossy ivory drill horn projecting strongly forward-upward
    body.tag = "head"
    drill_base = Vector((0.0, -0.145, 1.235))
    drill_tip = Vector((0.0, -0.520, 1.505))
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

    d_vr = body.loft(drill_rings, lambda k, _i: "horn_ivory_dk" if k == 0 else "horn_ivory", closed=True, cap_start="horn_ivory_dk")
    body.fan(d_vr[-1], drill_tip + drill_dir.normalized() * 0.024, "horn_ivory")

    # Swept-back triangular rhino head horns & jagged tucked cheek/neck armor frill (matching 112_rhydonjoe.png)
    body.cone((0.0, -0.02, 1.275), (0.0, 0.09, 1.445), 0.050, "slate_hi", segs=5)
    for side in (1, -1):
        body.cone((0.095 * side, -0.02, 1.19), (0.195 * side, 0.10, 1.40), 0.056, "slate_hi", segs=5)
        body.cone((0.125 * side, 0.02, 1.14), (0.215 * side, 0.14, 1.21), 0.044, "slate", segs=5)
        body.cone((0.125 * side, 0.02, 1.07), (0.205 * side, 0.12, 1.08), 0.042, "slate_dk", segs=5)

    # Broad juggernaut armored torso with tight neck-to-chest carapace overlap over ribbed cream belly
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.32, 0.04, 0.285, 0.245, 0.265),
            (0.44, 0.02, 0.320, 0.275, 0.295),
            (0.58, 0.00, 0.315, 0.268, 0.285),
            (0.72, -0.02, 0.295, 0.235, 0.265),
            (0.84, -0.04, 0.255, 0.190, 0.225),
            (0.925, -0.06, 0.175, 0.135, 0.170),
            (0.985, -0.085, 0.130, 0.108, 0.128),
        ],
        pf=0.86,
        pb=1.0,
    )

    def rhydon_torso_pal(k: int, i: int) -> str:
        if k <= 3 and i in (0, 1, 11):
            return "belly_dk" if k == 2 else "belly"
        return "slate_dk" if i in (5, 6, 7) else "slate"

    body.loft([torso_sec.ring(z, 12) for z in torso_sec.z], rhydon_torso_pal, cap_start="slate_dk", cap_end="slate")

    # Sculpted slate-grey chest armor carapace collar & broad shoulder pauldrons overlapping the cream belly
    chest_collar = [
        Vector((-0.24, -0.14, 0.89)),
        Vector((0.0, -0.19, 0.88)),
        Vector((0.24, -0.14, 0.89)),
        Vector((0.25, -0.16, 0.77)),
        Vector((0.12, -0.23, 0.74)),
        Vector((0.0, -0.25, 0.78)),
        Vector((-0.12, -0.23, 0.74)),
        Vector((-0.25, -0.16, 0.77)),
    ]
    body.bevel_plate(chest_collar, Vector((0.0, 0.045, 0.020)), "slate_hi", "slate_dk", "slate", bevel=0.22)

    for side in (1, -1):
        body.sphere((0.255 * side, -0.02, 0.82), 0.102, 0.104, 0.098, "slate", segs=10, rings=6)
        sh_pts = [
            Vector((0.17 * side, -0.10, 0.91)),
            Vector((0.37 * side, -0.04, 0.86)),
            Vector((0.35 * side, 0.12, 0.78)),
            Vector((0.17 * side, 0.09, 0.82)),
        ]
        body.bevel_plate(sh_pts, Vector((0.0, 0.0, -0.055)), "slate_hi", "slate_dk", "slate", bevel=0.24)

    # Bold chiseled dorsal armor plates running down the spine
    dorsal_plates = [
        ((0.0, 0.07, 1.00), (0.0, 0.19, 1.13), (0.0, 0.30, 1.22), 0.078, "slate_hi", "slate_dk"),
        ((0.0, 0.17, 0.86), (0.0, 0.31, 0.98), (0.0, 0.44, 1.05), 0.086, "slate_dk", "slate_hi"),
        ((0.0, 0.24, 0.70), (0.0, 0.38, 0.79), (0.0, 0.50, 0.85), 0.084, "slate_hi", "slate_dk"),
        ((0.0, 0.26, 0.54), (0.0, 0.40, 0.61), (0.0, 0.51, 0.65), 0.076, "slate_dk", "slate_hi"),
        ((0.0, 0.26, 0.40), (0.0, 0.38, 0.45), (0.0, 0.48, 0.48), 0.064, "slate_hi", "slate_dk"),
    ]
    for b, m, t, w, p1, p2 in dorsal_plates:
        _add_curved_blade(body, Vector(b), Vector(m), Vector(t), w, w * 0.90, w * 0.48, p1, p2, up_hint=Vector((1, 0, 0)))

    # Thick armored tail with banded rings and dorsal plates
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
    _add_curved_blade(body, Vector((0.0, 0.44, 0.42)), Vector((0.0, 0.52, 0.50)), Vector((0.0, 0.58, 0.56)), 0.056, 0.048, 0.032, "slate_dk", "slate_hi", up_hint=Vector((1, 0, 0)))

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

    # Muscular clawed arms bent forward in dynamic combat guard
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

    core.finalize(body, mat_pal, col, seed=1802, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), (0.0, -0.06, 0.96)),
        ("Head", "Body", (0.0, -0.08, 0.98), (0.0, -0.11, 1.34)),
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
# 6. ABRAJOE (#063 Abra) — golden-yellow psychic fox with curved cowl, armor & floating tail
# ======================================================================================
def build_abrajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "gold": "#f2cb38",
        "gold_hi": "#ffe066",
        "gold_dk": "#c99b1a",
        "armor": "#7d4f2c",
        "armor_dk": "#563319",
        "ear_tan": "#d8be86",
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
        cowl_extra=0.022,
    )

    # Curved fox-like cowl temple flares tapering smoothly down to jawline + medium-tall fox ears
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.155 * side, -0.045, 0.755), 0.068, 0.066, 0.072, "gold", segs=8, rings=5)
        body.cone((0.145 * side, -0.04, 0.76), (0.225 * side, 0.01, 0.80), 0.064, "gold_hi", segs=5)
        body.sphere((0.135 * side, -0.01, 0.835), 0.056, 0.054, 0.054, "gold", segs=8, rings=5)
        body.cone((0.135 * side, -0.01, 0.835), (0.275 * side, 0.055, 1.075), (0.068, 0.084), "gold", segs=5)
        body.cone((0.145 * side, -0.038, 0.855), (0.240 * side, 0.022, 1.020), (0.038, 0.044), "ear_tan", segs=4)

    # Tightened dark-brown neck collar + sculpted beveled brown chest & shoulder armor over slim golden torso
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.28, 0.02, 0.128, 0.118, 0.128),
            (0.38, 0.01, 0.156, 0.138, 0.148),
            (0.49, -0.01, 0.168, 0.148, 0.158),
            (0.58, -0.03, 0.146, 0.130, 0.140),
            (0.64, -0.055, 0.106, 0.096, 0.106),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda k, i: "armor_dk" if k >= 2 else ("gold_dk" if i in (5, 6, 7) else "gold"),
        cap_start="gold_dk",
        cap_end="armor_dk",
    )

    # Sculpted beveled brown chestplate wrapping the front/sides smoothly
    chest_plate = [
        Vector((-0.145, -0.11, 0.57)),
        Vector((0.0, -0.155, 0.56)),
        Vector((0.145, -0.11, 0.57)),
        Vector((0.155, -0.12, 0.44)),
        Vector((0.0, -0.168, 0.41)),
        Vector((-0.155, -0.12, 0.44)),
    ]
    body.bevel_plate(chest_plate, Vector((0.0, 0.055, 0.015)), "armor", "armor_dk", "armor_dk", bevel=0.22)

    for side in (1, -1):
        body.sphere((0.165 * side, -0.02, 0.535), 0.072, 0.070, 0.064, "armor", segs=8, rings=5)
        body.sphere((0.185 * side, -0.01, 0.545), 0.060, 0.062, 0.052, "armor_dk", segs=8, rings=4)

    # Long floating curved golden fox tail with raised dark-brown ring band
    body.tag = "tail"
    tail_raw = [
        ((0.0, 0.13, 0.32), 0.078, 0.078),
        ((0.06, 0.29, 0.29), 0.084, 0.084),
        ((0.14, 0.43, 0.35), 0.088, 0.088),
        ((0.20, 0.52, 0.45), 0.092, 0.092),
        ((0.22, 0.55, 0.58), 0.078, 0.078),
        ((0.18, 0.50, 0.72), 0.052, 0.052),
        ((0.12, 0.42, 0.83), 0.014, 0.014),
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
        lambda k, _i: "armor_dk" if k == 3 else ("armor" if k == 4 else ("gold_dk" if k == 5 else "gold")),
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

    # Clean levitating crossed-leg lotus meditation pose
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

    core.finalize(body, mat_pal, col, seed=1902, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.22), (0.0, 0.0, 0.34)),
        ("Body", "Root", (0.0, 0.0, 0.34), (0.0, -0.04, 0.62)),
        ("Head", "Body", (0.0, -0.06, 0.64), (0.0, -0.08, 0.94)),
        ("Tail", "Root", (0.0, 0.13, 0.32), (0.16, 0.48, 0.72)),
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
