"""Build and export 6 Gen 1 Title Screen Joe-faced creatures (Batch A) in Blender 5.1.

Creatures:
  1. weedlejoe   (#013 Weedle)     round tan grub head + button nose + horn + curved multi-segment caterpillar & stinger
  2. nidoranjoe  (#032 Nidoran♂)   low sturdy horizontal lavender quadruped with huge teal-lined ears, horn & dorsal spines
  3. scytherjoe  (#123 Scyther)    sleek triangular-crowned mantis with twin crests, wasp waist, spiked thighs, scythes & 4 wings
  4. clefairyjoe (#035 Clefairy)   plump pastel-pink fairy with broad brown-tipped ears, plush curl, back wings & spiral tail
  5. rhydonjoe   (#112 Rhydon)     wide faceted stony kaiju cranium, drill horn, cheek shields, ribbed belly & sweeping tail
  6. abrajoe     (#063 Abra)       compact golden fox cranium, plated shoulder pads, cross-legged lotus pose & ringed tail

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
from blender.build_creatures_ext import add_biped_leg, add_quad_leg  # noqa: E402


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


def _setup_sculpted_creature(
    title: str,
    pal: dict[str, str],
    tags: list[str],
    head_c: tuple[float, float, float],
    head_r: tuple[float, float, float],
    seed: int,
    head_pal: str,
    rim_pal: str | None = None,
    face_scale: tuple[float, float] = (0.74, 0.70),
    head_tag: str = "head",
    segs: int = 12,
    rings: int = 8,
    rim_width: float = 0.014,
    protrude: float = 0.008,
    mat_kind: str = "body",
):
    """Initialize scene, materials, and a sculpted low-poly Pokémon head carrying Joe's flush face."""
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials(f"Mat_{title}")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, f"Mat_{title}_Face")

    body = core.Part(f"{title}_Body")
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        f"{title}_Face",
        head_c,
        head_r,
        head_pal,
        pal_rim=rim_pal,
        face_scale=face_scale,
        tag=head_tag,
        segs=segs,
        rings=rings,
        rim_width=rim_width,
        protrude=protrude,
        mat_kind=mat_kind,
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=seed,
        uv_fn=uv_fn,
        jitter=0.014,
        shade_min=0.84,
        base_override="#ffffff",
    )
    return col, mat_pal, body


def _add_tapered_horn(
    part: core.Part,
    base: tuple[float, float, float],
    mid: tuple[float, float, float],
    tip: tuple[float, float, float],
    r_base: float,
    r_mid: float,
    pal_collar: str,
    pal_horn: str,
    segs: int = 8,
):
    """Build a crisp faceted curved glossy horn with a smooth beveled base collar."""
    vb, vm, vt = Vector(base), Vector(mid), Vector(tip)
    collar_top = vb.lerp(vm, 0.24)
    part.limb(
        [
            (vb, r_base, r_base),
            (collar_top, r_base * 0.84, r_base * 0.84),
            (vm, r_mid, r_mid),
            (vm.lerp(vt, 0.56), r_mid * 0.50, r_mid * 0.50),
            (vt, 0.004, 0.004),
        ],
        lambda k, _i: pal_collar if k == 0 else pal_horn,
        segs=segs,
        cap_start=pal_collar,
        cap_end=pal_horn,
        smooth_path=False,
    )


# ======================================================================================
# 1. WEEDLEJOE (#013 Weedle) — round tan grub head + curved caterpillar body & stinger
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
    head_c = (0.0, -0.27, 0.435)
    head_r = (0.214, 0.204, 0.194)
    col, mat_pal, body = _setup_sculpted_creature(
        "Weedlejoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1401,
        head_pal="tan",
        rim_pal=None,
        face_scale=(0.86, 0.82),
        segs=16,
        rings=10,
        rim_width=0.008,
        protrude=0.008,
        mat_kind="body",
    )

    # Stout conical cream forehead horn seated cleanly on top of the round grub head
    body.tag = "head"
    _add_tapered_horn(
        body,
        (0.0, -0.268, 0.588),
        (0.0, -0.288, 0.696),
        (0.0, -0.310, 0.806),
        0.072,
        0.038,
        "horn_dk",
        "horn",
        segs=9,
    )

    # Iconic plump Weedle pink oval nose button tucked cleanly below Joe's chin
    body.sphere((0.0, -0.440, 0.290), 0.068, 0.052, 0.036, "pink_nose", segs=12, rings=7)

    # Smooth neck bridge blending the big round grub head seamlessly into the curved body
    body.tag = "body"
    body.sphere((0.0, -0.205, 0.302), 0.148, 0.138, 0.130, "tan", segs=14, rings=8)

    # Curved multi-segment golden-tan caterpillar body grounded nicely on pink bead feet
    seg_specs = [
        ("body", (0.0, -0.150, 0.236), (0.160, 0.138, 0.142), "tan_hi", 14, 8),
        ("body", (0.0, -0.086, 0.190), (0.132, 0.080, 0.120), "tan_dk", 12, 6),
        ("body", (0.0, -0.018, 0.164), (0.164, 0.140, 0.142), "tan", 14, 8),
        ("mid", (0.0, 0.056, 0.148), (0.136, 0.078, 0.120), "tan_dk", 12, 6),
        ("mid", (0.0, 0.128, 0.152), (0.160, 0.138, 0.138), "tan_hi", 14, 8),
        ("mid", (0.0, 0.202, 0.172), (0.130, 0.074, 0.116), "tan_dk", 12, 6),
        ("mid", (0.0, 0.270, 0.202), (0.146, 0.128, 0.130), "tan", 14, 8),
        ("tail", (0.0, 0.338, 0.240), (0.116, 0.068, 0.106), "tan_dk", 12, 6),
        ("tail", (0.0, 0.400, 0.282), (0.128, 0.116, 0.118), "tan_hi", 14, 8),
        ("tail", (0.0, 0.458, 0.326), (0.100, 0.060, 0.094), "tan_dk", 12, 6),
        ("tail", (0.0, 0.508, 0.368), (0.102, 0.098, 0.100), "tan", 12, 7),
    ]
    for tag, ctr, rads, pkey, s_cnt, r_cnt in seg_specs:
        body.tag = tag
        body.sphere(ctr, rads[0], rads[1], rads[2], pkey, segs=s_cnt, rings=r_cnt)

    # Signature Weedle curved teardrop-to-sharp tail stinger
    body.tag = "tail"
    body.limb(
        [
            ((0.0, 0.535, 0.395), 0.048, 0.048),
            ((0.0, 0.592, 0.448), 0.064, 0.066),
            ((0.0, 0.630, 0.528), 0.042, 0.044),
            ((0.0, 0.634, 0.610), 0.015, 0.015),
            ((0.0, 0.620, 0.674), 0.004, 0.004),
        ],
        "horn",
        segs=8,
        cap_start="horn_dk",
        cap_end="horn",
        smooth_path=True,
    )

    # Plump pink bead feet along the curved segments, grounded cleanly at Z=0
    for tag, fx, fy, fz in (
        ("body", 0.118, -0.148, 0.092),
        ("body", 0.120, -0.022, 0.042),
        ("mid", 0.116, 0.124, 0.042),
        ("mid", 0.108, 0.258, 0.076),
        ("tail", 0.096, 0.392, 0.168),
    ):
        body.tag = tag
        for side in (1, -1):
            body.sphere((fx * side, fy, fz), 0.045, 0.046, 0.042, "pink_foot", segs=10, rings=6)

    core.finalize(body, mat_pal, col, seed=1402, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.06, 0.12), (0.0, 0.06, 0.26)),
        ("Body", "Root", (0.0, -0.02, 0.18), (0.0, -0.20, 0.28)),
        ("Head", "Body", (0.0, -0.23, 0.32), (0.0, -0.27, 0.56)),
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
        target_z=0.38,
        ortho_scale=1.34,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
    )


# ======================================================================================
# 2. NIDORANJOE (#032 Nidoran♂) — TRUE HORIZONTAL QUADRUPED with huge teal-lined ears
# ======================================================================================
def build_nidoranjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "nido": "#ad72b8",
        "nido_dk": "#7b4a88",
        "nido_hi": "#c996d4",
        "ear_in": "#2a9d8f",
        "horn": "#f5f0dc",
        "horn_dk": "#d4c8a6",
        "claw": "#f5f0dc",
    }
    tags = ["root", "body", "head", "tail", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.300, 0.348)
    head_r = (0.184, 0.184, 0.154)
    col, mat_pal, body = _setup_sculpted_creature(
        "Nidoranjoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1501,
        head_pal="nido",
        rim_pal=None,
        face_scale=(0.86, 0.82),
        segs=16,
        rings=10,
        rim_width=0.009,
        protrude=0.008,
        mat_kind="body",
    )

    # Sculpted rabbit-rhino cheek puffs & compact lower snout/buck-tooth contour below Joe's chin
    body.tag = "head"
    body.sphere((0.0, -0.362, 0.236), 0.102, 0.088, 0.044, "nido", segs=12, rings=6)
    body.sphere((0.0, -0.415, 0.232), 0.060, 0.048, 0.032, "nido_hi", segs=10, rings=5)
    for side in (1, -1):
        body.sphere((0.146 * side, -0.305, 0.326), 0.074, 0.078, 0.068, "nido", segs=10, rings=6)
        body.cone((0.028 * side, -0.432, 0.224), (0.025 * side, -0.444, 0.184), 0.014, "claw", segs=4)

    # Glossy tapered ivory forehead horn projecting boldly forward-upward
    _add_tapered_horn(
        body,
        (0.0, -0.342, 0.456),
        (0.0, -0.452, 0.524),
        (0.0, -0.556, 0.576),
        0.054,
        0.027,
        "horn_dk",
        "horn",
        segs=8,
    )

    # Huge broad cupped leaf-shaped teal-lined Nidoran♂ ears with jagged outer-rim notches
    for side in (1, -1):
        ear_pts = [
            Vector((0.078 * side, -0.230, 0.412)),
            Vector((0.235 * side, -0.155, 0.525)),
            Vector((0.355 * side, -0.055, 0.635)),
            Vector((0.405 * side, -0.035, 0.655)),
            Vector((0.382 * side, -0.005, 0.700)),
            Vector((0.442 * side, 0.042, 0.778)),
            Vector((0.400 * side, 0.062, 0.798)),
            Vector((0.422 * side, 0.098, 0.865)),
            Vector((0.328 * side, 0.088, 0.840)),
            Vector((0.245 * side, 0.042, 0.810)),
            Vector((0.175 * side, -0.025, 0.735)),
            Vector((0.118 * side, -0.125, 0.585)),
        ]
        body.bevel_plate(ear_pts, Vector((0.016 * side, 0.048, -0.016)), "nido", "nido_dk", "nido_hi", bevel=0.22)
        in_pts = [
            Vector((0.118 * side, -0.205, 0.455)),
            Vector((0.240 * side, -0.130, 0.550)),
            Vector((0.345 * side, -0.025, 0.675)),
            Vector((0.380 * side, 0.050, 0.785)),
            Vector((0.325 * side, 0.065, 0.805)),
            Vector((0.245 * side, 0.025, 0.775)),
            Vector((0.180 * side, -0.035, 0.700)),
            Vector((0.135 * side, -0.125, 0.575)),
        ]
        body.bevel_plate(in_pts, Vector((0.0, 0.022, 0.0)), "ear_in", "nido_dk", "nido_hi", bevel=0.16)
        # Subtle ear-base tuft spikes matching #032 ref
        body.cone((0.145 * side, -0.215, 0.410), (0.212 * side, -0.205, 0.478), 0.026, "nido_hi", segs=5)

    # TRUE HORIZONTAL QUADRUPED barrel (length > height: y from -0.24 to +0.30, low sturdy stance)
    body.tag = "body"
    body.limb(
        [
            ((0.0, -0.245, 0.315), 0.148, 0.132),
            ((0.0, -0.140, 0.285), 0.195, 0.165),
            ((0.0, 0.000, 0.275), 0.220, 0.178),
            ((0.0, 0.160, 0.270), 0.215, 0.172),
            ((0.0, 0.285, 0.255), 0.162, 0.138),
            ((0.0, 0.355, 0.240), 0.090, 0.086),
        ],
        "nido",
        segs=12,
        cap_start="nido",
        cap_end="nido_dk",
        up_hint=Vector((0, 0, 1)),
        smooth_path=True,
    )
    # Muscular shoulders and rounded hind haunches
    for sx, sy, sz, rx, ry, rz in (
        (0.135, -0.13, 0.245, 0.096, 0.106, 0.092),
        (-0.135, -0.13, 0.245, 0.096, 0.106, 0.092),
        (0.142, 0.19, 0.245, 0.112, 0.124, 0.104),
        (-0.142, 0.19, 0.245, 0.112, 0.124, 0.104),
    ):
        body.sphere((sx, sy, sz), rx, ry, rz, "nido", segs=9, rings=5)

    # Bold swept-back jagged dorsal spine blades down the horizontal back
    barb_specs = [
        ((0.0, -0.10, 0.400), (0.0, -0.03, 0.510), (0.0, 0.06, 0.605), 0.072, "nido_dk", "nido_hi"),
        ((0.0, 0.01, 0.412), (0.0, 0.10, 0.538), (0.0, 0.21, 0.640), 0.078, "nido_hi", "nido_dk"),
        ((0.0, 0.13, 0.398), (0.0, 0.22, 0.505), (0.0, 0.32, 0.585), 0.070, "nido_dk", "nido_hi"),
        ((0.0, 0.23, 0.362), (0.0, 0.31, 0.440), (0.0, 0.39, 0.502), 0.056, "nido_hi", "nido_dk"),
    ]
    for b, m, t, w, p1, p2 in barb_specs:
        _add_curved_blade(body, Vector(b), Vector(m), Vector(t), w, w * 0.95, w * 0.46, p1, p2, up_hint=Vector((1, 0, 0)))

    # Flush organic dark-purple flank & haunch spots
    for ox, oy, oz, rx, ry, rz in (
        (0.208, 0.01, 0.295, 0.026, 0.054, 0.038),
        (-0.208, 0.04, 0.285, 0.026, 0.054, 0.038),
        (0.205, 0.18, 0.265, 0.028, 0.050, 0.038),
        (-0.205, 0.20, 0.255, 0.028, 0.050, 0.038),
    ):
        body.sphere((ox, oy, oz), rx, ry, rz, "nido_dk", segs=8, rings=5)

    # Stubby pointed tail
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.33, 0.235), 0.058, 0.058),
            ((0.0, 0.41, 0.255), 0.036, 0.036),
            ((0.0, 0.48, 0.290), 0.009, 0.009),
        ],
        "nido_dk",
        segs=7,
        cap_start="nido",
        cap_end="nido_dk",
    )

    # Four sturdy bent quadruped legs grounded cleanly at Z=0
    for tag, lx, ly in (
        ("leg_fl", 0.150, -0.140),
        ("leg_fr", -0.150, -0.140),
        ("leg_bl", 0.156, 0.205),
        ("leg_br", -0.156, 0.205),
    ):
        add_quad_leg(body, tag, lx, ly, 0.235, 0.078, 0.062, "nido_dk", "claw")

    core.finalize(body, mat_pal, col, seed=1502, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.03, 0.18), (0.0, 0.03, 0.32)),
        ("Body", "Root", (0.0, 0.05, 0.26), (0.0, -0.18, 0.31)),
        ("Head", "Body", (0.0, -0.21, 0.32), (0.0, -0.31, 0.45)),
        ("Tail", "Body", (0.0, 0.33, 0.235), (0.0, 0.48, 0.29)),
        ("LegFL", "Root", (0.150, -0.14, 0.22), (0.150, -0.14, 0.02)),
        ("LegFR", "Root", (-0.150, -0.14, 0.22), (-0.150, -0.14, 0.02)),
        ("LegBL", "Root", (0.156, 0.205, 0.22), (0.156, 0.205, 0.02)),
        ("LegBR", "Root", (-0.156, 0.205, 0.22), (-0.156, 0.205, 0.02)),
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
        target_z=0.40,
        ortho_scale=1.42,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
    )


# ======================================================================================
# 3. SCYTHERJOE (#123 Scyther) — triangular-crowned mantis with wasp waist & scythes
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
    head_c = (0.0, -0.098, 1.005)
    head_r = (0.156, 0.154, 0.136)
    col, mat_pal, body = _setup_sculpted_creature(
        "Scytherjoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1601,
        head_pal="emerald",
        rim_pal=None,
        face_scale=(0.86, 0.82),
        segs=14,
        rings=9,
        rim_width=0.008,
        protrude=0.008,
        mat_kind="body",
    )

    # Sharper 3-crest triangular mantis head + tapered snout strictly below Joe's chin
    body.tag = "head"
    body.sphere((0.0, -0.112, 0.896), 0.096, 0.098, 0.052, "emerald", segs=10, rings=5)
    # Tapered mantis snout/jaw prow below Joe's chin
    mantis_snout = [
        Vector((-0.072, -0.175, 0.916)),
        Vector((0.0, -0.258, 0.902)),
        Vector((0.072, -0.175, 0.916)),
        Vector((0.052, -0.150, 0.860)),
        Vector((0.0, -0.236, 0.858)),
        Vector((-0.052, -0.150, 0.860)),
    ]
    body.bevel_plate(mantis_snout, Vector((0.0, 0.068, 0.018)), "emerald_hi", "emerald_dk", "emerald", bevel=0.20)
    # Tall razor-sharp central mantis crest rising cleanly above brow
    _add_curved_blade(
        body,
        Vector((0.0, -0.135, 1.095)),
        Vector((0.0, -0.045, 1.225)),
        Vector((0.0, 0.085, 1.315)),
        0.068,
        0.046,
        0.032,
        "emerald_hi",
        "emerald_dk",
        up_hint=Vector((0, -1, 0)),
    )
    for side in (1, -1):
        # Sleek angular mantis temple/cheek plates framing Joe's face cleanly
        brow_plate = [
            Vector((0.018 * side, -0.220, 1.098)),
            Vector((0.145 * side, -0.160, 1.120)),
            Vector((0.192 * side, -0.025, 1.055)),
            Vector((0.140 * side, -0.135, 0.945)),
            Vector((0.086 * side, -0.185, 1.068)),
        ]
        body.bevel_plate(brow_plate, Vector((-0.024 * side, 0.055, -0.012)), "emerald_hi", "emerald_dk", "emerald", bevel=0.22)
        # Sharp flared outer mantis side crests (forming crisp 3-crest \_||_/ crown silhouette)
        _add_curved_blade(
            body,
            Vector((0.082 * side, -0.090, 1.080)),
            Vector((0.195 * side, -0.005, 1.185)),
            Vector((0.310 * side, 0.120, 1.285)),
            0.066,
            0.048,
            0.028,
            "emerald_hi",
            "emerald_dk",
            up_hint=Vector((0, -1, 0)),
        )

    # Sleek tapered neck + contoured armored mantis thorax tapering smoothly to a trim cream wasp waist
    body.tag = "body"
    body.rounded_belt_or_collar((0.0, -0.068, 0.868), 0.084, 0.080, 0.040, "chitin_cream_dk", "emerald_dk", segs=10)
    torso_sec = core.Sec(
        [
            (0.45, 0.025, 0.076, 0.070, 0.076),
            (0.54, 0.010, 0.106, 0.094, 0.102),
            (0.67, -0.010, 0.184, 0.152, 0.164),
            (0.79, -0.030, 0.172, 0.142, 0.154),
            (0.86, -0.055, 0.098, 0.088, 0.096),
            (0.91, -0.075, 0.082, 0.074, 0.082),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda k, i: "chitin_cream_dk" if k == 0 else ("emerald_dk" if i in (5, 6, 7) else "emerald"),
        cap_start="chitin_cream_dk",
        cap_end="emerald",
    )
    # Contoured sculpted pectoral carapace plates & armored dark-green shoulder pauldrons
    for side in (1, -1):
        pec_pts = [
            Vector((0.012 * side, -0.156, 0.790)),
            Vector((0.148 * side, -0.112, 0.805)),
            Vector((0.168 * side, -0.055, 0.715)),
            Vector((0.118 * side, -0.125, 0.635)),
            Vector((0.012 * side, -0.152, 0.625)),
        ]
        body.bevel_plate(pec_pts, Vector((0.0, 0.045, 0.012)), "chitin_plate", "emerald_dk", "emerald_hi", bevel=0.26)
        body.sphere((0.176 * side, -0.02, 0.775), 0.086, 0.082, 0.080, "emerald_dk", segs=10, rings=6)
        body.sphere((0.170 * side, -0.01, 0.792), 0.078, 0.076, 0.072, "chitin_plate", segs=10, rings=6)
        pauldron_pts = [
            Vector((0.115 * side, -0.09, 0.855)),
            Vector((0.258 * side, -0.04, 0.838)),
            Vector((0.268 * side, 0.08, 0.758)),
            Vector((0.135 * side, 0.08, 0.768)),
        ]
        body.bevel_plate(pauldron_pts, Vector((0.0, 0.0, -0.046)), "emerald_dk", "chitin_plate", "emerald_hi", bevel=0.26)

    # Sleek segmented oval mantis abdomen with cream collar ring & tapered tip
    body.tag = "tail"
    ab_sec = core.Sec(
        [
            (0.24, 0.36, 0.082, 0.080, 0.084),
            (0.29, 0.27, 0.146, 0.136, 0.148),
            (0.35, 0.18, 0.164, 0.154, 0.164),
            (0.41, 0.10, 0.132, 0.124, 0.132),
            (0.46, 0.03, 0.080, 0.074, 0.080),
        ],
        pf=0.92,
        pb=1.0,
    )
    body.loft(
        [ab_sec.ring(z, 12) for z in ab_sec.z],
        lambda k, _i: "chitin_cream_dk" if k == 3 else ("emerald_hi" if k == 2 else ("chitin_plate" if k == 1 else "emerald")),
        cap_start="emerald_dk",
        cap_end="chitin_cream_dk",
    )
    body.tail(
        [
            ((0.0, 0.34, 0.25), 0.086, 0.086),
            ((0.0, 0.44, 0.28), 0.056, 0.056),
            ((0.0, 0.53, 0.33), 0.014, 0.014),
        ],
        "chitin_plate",
        segs=8,
        cap_start="emerald",
        cap_end="emerald_hi",
        smooth_path=True,
    )

    # Smooth sculpted green chitin wing-root shoulder fairings & multi-vein ribs for twin-layered wings
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        # Smooth wing-root socket bridging seamlessly from upper back into both wing layers
        root_fairing = [
            Vector((0.055 * side, 0.085, 0.795)),
            Vector((0.155 * side, 0.148, 0.812)),
            Vector((0.172 * side, 0.165, 0.695)),
            Vector((0.120 * side, 0.138, 0.605)),
            Vector((0.048 * side, 0.095, 0.635)),
        ]
        body.bevel_plate(root_fairing, Vector((-0.025 * side, -0.045, 0.0)), "chitin_plate", "emerald_dk", "emerald_hi", bevel=0.26)
        body.sphere((0.110 * side, 0.122, 0.735), 0.056, 0.050, 0.072, "emerald_dk", segs=9, rings=5)
        # Upper forewing leading spar + inner structural vein
        body.limb(
            [
                ((0.10 * side, 0.12, 0.775), 0.020),
                ((0.30 * side, 0.22, 0.965), 0.014),
                ((0.50 * side, 0.31, 1.135), 0.010),
                ((0.71 * side, 0.38, 1.255), 0.004),
            ],
            "chitin_plate",
            segs=6,
            cap_start="emerald_dk",
            cap_end="wing_vein_chitin",
            smooth_path=True,
        )
        body.limb(
            [
                ((0.13 * side, 0.14, 0.730), 0.012),
                ((0.38 * side, 0.26, 0.855), 0.008),
                ((0.63 * side, 0.36, 0.965), 0.004),
            ],
            "wing_vein_chitin",
            segs=5,
            cap_start="chitin_plate",
            cap_end="wing_vein_chitin",
            smooth_path=True,
        )
        # Lower hindwing leading spar + structural vein
        body.limb(
            [
                ((0.09 * side, 0.135, 0.665), 0.016),
                ((0.30 * side, 0.245, 0.735), 0.011),
                ((0.56 * side, 0.365, 0.640), 0.004),
            ],
            "chitin_plate",
            segs=5,
            cap_start="emerald_dk",
            cap_end="wing_vein_chitin",
            smooth_path=True,
        )
        body.limb(
            [
                ((0.11 * side, 0.145, 0.635), 0.010),
                ((0.31 * side, 0.245, 0.565), 0.006),
                ((0.46 * side, 0.315, 0.515), 0.003),
            ],
            "wing_vein_chitin",
            segs=5,
            cap_start="chitin_plate",
            cap_end="wing_vein_chitin",
            smooth_path=True,
        )

    # Sleek mantis arms + razor-thin sweeping curved ivory scythe blades with emerald chitin back-spine
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.18 * side, -0.02, 0.77), 0.056, 0.056),
                ((0.31 * side, 0.02, 0.66), 0.048, 0.048),
                ((0.34 * side, -0.17, 0.73), 0.054, 0.054),
            ],
            "emerald_hi",
            segs=8,
            cap_start="chitin_plate",
            cap_end="chitin_plate",
        )
        body.sphere((0.34 * side, -0.17, 0.73), 0.056, 0.060, 0.056, "chitin_plate", segs=8, rings=5)
        blade_spine = [
            (Vector((0.34 * side, -0.17, 0.74)), 0.012, 0.056),
            (Vector((0.35 * side, -0.35, 0.85)), 0.014, 0.088),
            (Vector((0.30 * side, -0.56, 0.78)), 0.012, 0.092),
            (Vector((0.20 * side, -0.74, 0.60)), 0.009, 0.068),
            (Vector((0.10 * side, -0.86, 0.39)), 0.006, 0.036),
        ]
        blade_rings = []
        for pos, w, h in blade_spine:
            blade_rings.append(
                [
                    pos + Vector((0.0, 0.0, h)),
                    pos + Vector((w * side, 0.0, h * 0.32)),
                    pos + Vector((w * 0.38 * side, 0.0, -h * 0.38)),
                    pos + Vector((0.0, 0.0, -h)),
                    pos + Vector((-w * 0.38 * side, 0.0, -h * 0.38)),
                    pos + Vector((-w * side, 0.0, h * 0.32)),
                ]
            )
        bvr = body.loft(
            blade_rings,
            lambda _k, i: "emerald_hi" if i in (0, 5) else ("blade_edge" if i in (2, 3, 4) else "blade"),
            closed=True,
            cap_start="chitin_plate",
        )
        body.fan(bvr[-1], Vector((0.03 * side, -0.94, 0.22)), "blade")

    # Heavy 3-spiked armored thighs -> slender cream knee joints -> emerald shin boots & 3 talons at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.168 * side, -0.01, 0.385), 0.104, 0.110, 0.108, "emerald", segs=10, rings=6)
        body.cone((0.145 * side, -0.04, 0.455), (0.165 * side, -0.09, 0.565), 0.040, "emerald_hi", segs=5)
        body.cone((0.185 * side, -0.01, 0.455), (0.220 * side, -0.01, 0.575), 0.042, "emerald_hi", segs=5)
        body.cone((0.215 * side, 0.03, 0.435), (0.258 * side, 0.06, 0.525), 0.034, "emerald_hi", segs=5)
        body.limb(
            [
                ((0.175 * side, -0.02, 0.335), 0.042, 0.044),
                ((0.185 * side, 0.02, 0.240), 0.036, 0.038),
            ],
            "chitin_cream_dk",
            segs=7,
            cap_start="emerald_dk",
            cap_end="emerald",
        )
        add_biped_leg(body, side, tag, 0.170, 0.25, 0.15, 0.076, 0.072, 0.064, "emerald", "emerald_dk", "claw", (0.125, 0.175, 0.056), 3)

    core.finalize(body, mat_pal, col, seed=1602, jitter=0.026, shade_min=0.72)

    # 4 sleek twin-layered translucent pearlescent wing blades seated seamlessly inside green wing-root fairings
    wings_part = core.Part("Scytherjoe_Wings")
    mat_wings = _make_translucent_vc_mat("Mat_Scytherjoe_Wings", alpha=0.72, roughness=0.18)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        wings_part.tag = tag
        upper_pts = [
            Vector((0.10 * side, 0.115, 0.78)),
            Vector((0.39 * side, 0.255, 1.08)),
            Vector((0.71 * side, 0.380, 1.255)),
            Vector((0.63 * side, 0.365, 0.93)),
            Vector((0.50 * side, 0.320, 0.80)),
            Vector((0.16 * side, 0.160, 0.68)),
        ]
        wings_part.bevel_plate(upper_pts, Vector((0.0, 0.012, -0.006)), "wing_pearl", "wing_vein_chitin", "wing_vein_chitin", bevel=0.16)

        lower_pts = [
            Vector((0.095 * side, 0.132, 0.665)),
            Vector((0.380 * side, 0.285, 0.765)),
            Vector((0.560 * side, 0.365, 0.640)),
            Vector((0.460 * side, 0.315, 0.515)),
            Vector((0.260 * side, 0.215, 0.480)),
        ]
        wings_part.bevel_plate(lower_pts, Vector((0.0, 0.010, -0.006)), "wing_pearl", "wing_vein_chitin", "wing_vein_chitin", bevel=0.16)

    core.finalize(wings_part, mat_wings, col, seed=1603, jitter=0.018, shade_min=0.80)

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.48)),
        ("Body", "Root", (0.0, 0.0, 0.48), (0.0, -0.04, 0.86)),
        ("Head", "Body", (0.0, -0.06, 0.88), (0.0, -0.10, 1.22)),
        ("Tail", "Root", (0.0, 0.08, 0.44), (0.0, 0.55, 0.51)),
        ("Wing.L", "Body", (0.08, 0.12, 0.73), (0.48, 0.34, 0.97)),
        ("Wing.R", "Body", (-0.08, 0.12, 0.73), (-0.48, 0.34, 0.97)),
        ("Arm.L", "Body", (0.18, -0.02, 0.77), (0.31, -0.15, 0.72)),
        ("Arm.R", "Body", (-0.18, -0.02, 0.77), (-0.31, -0.15, 0.72)),
        ("Leg.L", "Root", (0.160, 0.00, 0.42), (0.175, -0.02, 0.02)),
        ("Leg.R", "Root", (-0.160, 0.00, 0.42), (-0.175, -0.02, 0.02)),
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
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
        face_ortho=0.46,
    )


# ======================================================================================
# 4. CLEFAIRYJOE (#035 Clefairy) — plump star-puff fairy with broad brown-tipped ears
# ======================================================================================
def build_clefairyjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "pink": "#f7b2c8",
        "pink_hi": "#ffd0e0",
        "pink_dk": "#d9849f",
        "ear_brn": "#5a392c",
        "ear_dark": "#2d1d17",
        "ear_blk": "#17110f",
        "nail": "#fff6fa",
    }
    tags = ["root", "body", "head", "tail", "wing_l", "wing_r", "arm_l", "arm_r", "leg_l", "leg_r"]
    blob_c = (0.0, 0.0, 0.395)
    blob_r = (0.355, 0.295, 0.310)
    head_c = (0.0, blob_c[1] - blob_r[1], 0.400)

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Clefairyjoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Clefairyjoe_Face")

    body = core.Part("Clefairyjoe_Body")
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Clefairyjoe_Face",
        center=blob_c,
        radius_xyz=blob_r,
        face_scale=(0.78, 0.76),
        bone_tag="body",
        rim_part=None,
        rim_pal=None,
        rim_width=0.008,
        protrude=0.009,
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=1701,
        uv_fn=uv_fn,
        jitter=0.012,
        shade_min=0.86,
        base_override="#ffffff",
    )

    # v6: rounder soft-pink fairy body (low-poly faceted), black-tipped ears, crisp forehead spiral curl,
    # cute scalloped back fairy wings, chubby natural limb joins that start inside the torso.
    body.tag = "body"
    body.sphere(blob_c, blob_r[0], blob_r[1], blob_r[2], "pink", segs=20, rings=12)
    # soft pear-belly swell low on the torso (stays behind/below Joe's flush face plate)
    body.sphere((0.0, 0.035, 0.255), 0.305, 0.260, 0.205, "pink", segs=18, rings=8)

    # Broad cat-fairy ears angled outward: pink base blending into torso, then crisp black-tipped upper third.
    for side in (1, -1):
        e_base = Vector((0.155 * side, 0.000, 0.595))
        e_mid = Vector((0.285 * side, 0.020, 0.750))
        e_hi = Vector((0.358 * side, 0.034, 0.832))
        e_tip = Vector((0.408 * side, 0.044, 0.890))
        eu, ev = core.ortho_frame(e_tip - e_base, Vector((0.0, -1.0, 0.0)))
        e_rings = [
            core.axis_ring(e_base, eu, ev, 0.175, 0.106, 6),
            core.axis_ring(e_mid, eu, ev, 0.104, 0.064, 6),
            core.axis_ring(e_hi, eu, ev, 0.062, 0.042, 6),
        ]

        def _ear_pal(k, i, eb=e_base, ring0=e_rings[0]):
            if k >= 1:
                return "ear_blk"
            return "pink_dk" if (ring0[i] - eb).y < -0.002 else "pink"

        e_vr = body.loft(e_rings, _ear_pal, closed=True, cap_start="pink")
        body.fan(e_vr[-1], e_tip, "ear_blk", closed=True, flip=False)

    # Crisp forehead spiral curl (tube coiling up and over the brow, clear of Joe's face)
    body.tag = "body"
    curl_pts = []
    n_c = 10
    for k in range(n_c):
        a = math.radians(215.0 - 340.0 * k / (n_c - 1))
        rr = 0.078 - 0.046 * k / (n_c - 1)
        curl_pts.append(
            (
                (rr * math.cos(a) - 0.005, -0.140 - 0.004 * k, 0.752 + rr * math.sin(a)),
                0.044 - 0.018 * k / (n_c - 1),
                0.044 - 0.018 * k / (n_c - 1),
            )
        )
    body.limb(
        [((0.0, -0.080, 0.635), 0.068, 0.068), ((-0.044, -0.125, 0.695), 0.056, 0.056)] + curl_pts,
        "pink_hi",
        segs=8,
        cap_start="pink_hi",
        cap_end="pink_hi",
        smooth_path=True,
    )

    # Neat 3-lobed scalloped fairy wings on the back (solidly anchored into torso, visible in front/3-4 view)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        body.sphere((0.15 * side, 0.19, 0.48), 0.090, 0.050, 0.115, "pink_dk", segs=8, rings=5)
        for lx, ly, lz, rx, ry, rz in (
            (0.27 * side, 0.24, 0.61, 0.108, 0.036, 0.078),
            (0.34 * side, 0.25, 0.50, 0.118, 0.036, 0.080),
            (0.28 * side, 0.24, 0.39, 0.098, 0.036, 0.070),
        ):
            body.sphere((lx, ly, lz), rx, ry, rz, "pink_hi", segs=10, rings=6)
            body.sphere((lx * 0.88, ly - 0.012, lz), rx * 0.72, ry * 0.85, rz * 0.72, "pink_dk", segs=8, rings=4)

    # Small curled puffy tail at rear
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.22, 0.25), 0.080, 0.080),
            ((0.0, 0.33, 0.27), 0.072, 0.072),
            ((0.0, 0.42, 0.34), 0.066, 0.066),
            ((0.0, 0.40, 0.43), 0.058, 0.058),
            ((0.0, 0.32, 0.45), 0.050, 0.050),
            ((0.0, 0.29, 0.40), 0.040, 0.040),
        ],
        "pink",
        segs=10,
        cap_start="pink",
        cap_end="pink_hi",
        smooth_path=True,
    )

    # Chubby short arms that grow out of the torso sides (start buried in the body), rounded paw ends
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.24 * side, -0.01, 0.44), 0.100, 0.096),
                ((0.35 * side, -0.05, 0.47), 0.084, 0.082),
                ((0.425 * side, -0.09, 0.51), 0.072, 0.070),
                ((0.455 * side, -0.115, 0.550), 0.062, 0.062),
            ],
            "pink",
            segs=10,
            cap_start="pink",
            cap_end="pink_hi",
            smooth_path=True,
        )
        body.sphere((0.462 * side, -0.122, 0.562), 0.070, 0.066, 0.068, "pink_hi", segs=10, rings=6)
        for fx, fz in ((-0.022, 0.048), (0.014, 0.055), (0.044, 0.025)):
            body.sphere(((0.462 + fx) * side, -0.128, 0.562 + fz), 0.022, 0.020, 0.022, "nail", segs=6, rings=4)

    # Short chubby legs and rounded feet planted at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.135 * side, -0.01, 0.180), 0.112, 0.106, 0.098, "pink", segs=12, rings=7)
        body.limb(
            [
                ((0.135 * side, -0.01, 0.190), 0.104, 0.100),
                ((0.140 * side, -0.02, 0.105), 0.094, 0.092),
                ((0.142 * side, -0.03, 0.040), 0.092, 0.098),
            ],
            "pink",
            segs=12,
            cap_start="pink",
            cap_end="pink_dk",
        )
        body.sphere((0.142 * side, -0.050, 0.038), 0.094, 0.112, 0.040, "pink_dk", segs=12, rings=6)
        body.sphere((0.142 * side, -0.128, 0.030), 0.040, 0.028, 0.026, "nail", segs=8, rings=4)

    core.finalize(body, mat_pal, col, seed=1702, jitter=0.016, shade_min=0.78)

    bones = [
        ("Root", None, (0.0, 0.0, 0.15), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.0, 0.28), (0.0, 0.0, 0.66)),
        ("Head", "Body", (0.0, -0.05, 0.68), (0.0, -0.08, 0.90)),
        ("Tail", "Root", (0.0, 0.22, 0.25), (0.0, 0.39, 0.42)),
        ("Wing.L", "Body", (0.12, 0.20, 0.50), (0.42, 0.30, 0.70)),
        ("Wing.R", "Body", (-0.12, 0.20, 0.50), (-0.42, 0.30, 0.70)),
        ("Arm.L", "Body", (0.24, -0.01, 0.46), (0.46, -0.12, 0.56)),
        ("Arm.R", "Body", (-0.24, -0.01, 0.46), (-0.46, -0.12, 0.56)),
        ("Leg.L", "Root", (0.135, 0.0, 0.19), (0.14, -0.04, 0.03)),
        ("Leg.R", "Root", (-0.135, 0.0, 0.19), (-0.14, -0.04, 0.03)),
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
        target_z=0.45,
        ortho_scale=1.38,
        face_target=head_c,
    )


# ======================================================================================
# 5. RHYDONJOE (#112 Rhydon) — wide stony kaiju cranium, drill horn & ribbed armor torso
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
    head_c = (0.0, -0.155, 1.055)
    head_r = (0.228, 0.226, 0.190)
    col, mat_pal, body = _setup_sculpted_creature(
        "Rhydonjoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1801,
        head_pal="slate",
        rim_pal=None,
        face_scale=(0.90, 0.86),
        segs=14,
        rings=9,
        rim_width=0.009,
        protrude=0.008,
        mat_kind="body",
    )

    # Bolder horned kaiju drill-horn, faceted brow/snout bridge & jagged cheek/ear frill armor framing Joe's face
    body.tag = "head"
    snout_brow = [
        Vector((-0.15, -0.31, 1.155)),
        Vector((0.0, -0.385, 1.175)),
        Vector((0.15, -0.31, 1.155)),
        Vector((0.16, -0.17, 1.255)),
        Vector((0.0, -0.19, 1.280)),
        Vector((-0.16, -0.17, 1.255)),
    ]
    body.bevel_plate(snout_brow, Vector((0.0, 0.095, -0.045)), "slate_hi", "slate_dk", "slate", bevel=0.24)

    # Stronger spiraled ivory drill horn with crisp helical ridge rings
    drill_base = Vector((0.0, -0.270, 1.180))
    drill_tip = Vector((0.0, -0.625, 1.430))
    drill_dir = drill_tip - drill_base
    u_ax, v_ax = core.ortho_frame(drill_dir, Vector((0, 0, 1)))
    drill_segs = 9
    drill_rings = []
    n_st = 10
    for k in range(n_st):
        t = k / (n_st - 1)
        pos = drill_base.lerp(drill_tip, t)
        r_base = 0.108 * (1.0 - 0.90 * t)
        ring_step = 1.0 + 0.14 * math.sin(t * 5.0 * math.pi) * (1.0 - 0.25 * t)
        ring = []
        for i in range(drill_segs):
            ang = 2.0 * math.pi * i / drill_segs + t * 2.2
            flute = 1.0 + 0.22 * math.sin(2.0 * ang - t * 4.5 * math.pi) * (1.0 - 0.35 * t)
            rr = max(0.005, r_base * flute * ring_step)
            ring.append(pos + (u_ax * math.cos(ang) + v_ax * math.sin(ang)) * rr)
        drill_rings.append(ring)

    d_vr = body.loft(
        drill_rings,
        lambda k, _i: "horn_ivory_dk" if k % 2 == 0 else "horn_ivory",
        closed=True,
        cap_start="horn_ivory_dk",
    )
    body.fan(d_vr[-1], drill_tip + drill_dir.normalized() * 0.032, "horn_ivory")

    # Swept-back triangular rhino ear-horns, jagged wing-like neck frills & chunky horned snout below Joe's chin
    body.cone((0.0, -0.06, 1.240), (0.0, 0.09, 1.445), 0.072, "slate_hi", segs=5)
    body.sphere((0.0, -0.145, 0.892), 0.195, 0.160, 0.068, "slate", segs=12, rings=6)
    jaw_snout = [
        Vector((-0.145, -0.255, 0.916)),
        Vector((0.000, -0.398, 0.902)),
        Vector((0.145, -0.255, 0.916)),
        Vector((0.130, -0.215, 0.840)),
        Vector((0.000, -0.358, 0.835)),
        Vector((-0.130, -0.215, 0.840)),
    ]
    body.bevel_plate(jaw_snout, Vector((0.0, 0.125, 0.024)), "slate_hi", "slate_dk", "slate", bevel=0.22)
    for side in (1, -1):
        # Lower kaiju snout corner fangs strictly below Joe's chin, embedded in the angled jaw plate
        body.cone((0.092 * side, -0.292, 0.882), (0.100 * side, -0.312, 0.924), 0.020, "claw", segs=4)
    for side in (1, -1):
        # Swept-back triangular rhino ear-horns
        ear_horn = [
            Vector((0.105 * side, -0.08, 1.155)),
            Vector((0.205 * side, -0.01, 1.135)),
            Vector((0.260 * side, 0.12, 1.415)),
            Vector((0.150 * side, 0.06, 1.255)),
        ]
        body.bevel_plate(ear_horn, Vector((-0.025 * side, 0.055, -0.015)), "slate_hi", "slate_dk", "slate", bevel=0.22)
        # Jagged ear/neck frill crest behind the ear-horns matching #112 ref
        ear_frill = [
            Vector((0.170 * side, 0.03, 1.145)),
            Vector((0.295 * side, 0.11, 1.235)),
            Vector((0.275 * side, 0.12, 1.125)),
            Vector((0.330 * side, 0.15, 1.075)),
            Vector((0.265 * side, 0.12, 0.995)),
            Vector((0.165 * side, 0.04, 0.965)),
        ]
        body.bevel_plate(ear_frill, Vector((-0.022 * side, 0.045, 0.0)), "slate_hi", "slate_dk", "slate", bevel=0.22)
        # Broad jagged cheek armor plates framing Joe's face cleanly
        cheek_shield = [
            Vector((0.148 * side, -0.215, 1.075)),
            Vector((0.265 * side, -0.04, 1.125)),
            Vector((0.245 * side, 0.00, 1.035)),
            Vector((0.275 * side, 0.02, 0.985)),
            Vector((0.220 * side, 0.02, 0.925)),
            Vector((0.130 * side, -0.155, 0.925)),
        ]
        body.bevel_plate(cheek_shield, Vector((-0.034 * side, 0.045, 0.0)), "slate_hi", "slate_dk", "slate", bevel=0.22)

    # Broader kaiju torso with smoothly integrated arched cream belly (no flat square apron!)
    body.tag = "body"
    body.sphere((0.0, -0.08, 0.925), 0.226, 0.190, 0.118, "slate", segs=12, rings=6)
    torso_sec = core.Sec(
        [
            (0.27, 0.04, 0.332, 0.275, 0.292),
            (0.36, 0.02, 0.358, 0.302, 0.312),
            (0.46, 0.01, 0.366, 0.310, 0.318),
            (0.56, 0.00, 0.356, 0.302, 0.312),
            (0.65, -0.01, 0.338, 0.282, 0.296),
            (0.74, -0.02, 0.314, 0.258, 0.274),
            (0.83, -0.04, 0.278, 0.220, 0.245),
            (0.92, -0.07, 0.208, 0.168, 0.192),
        ],
        pf=0.84,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 14) for z in torso_sec.z],
        lambda k, i: (
            "belly" if (1 <= k <= 4 and i in (0, 1, 13))
            else ("slate_dk" if i in (6, 7, 8) else "slate")
        ),
        cap_start="slate_dk",
        cap_end="slate",
    )

    # Smoothly integrated curved cream belly plates contoured directly to the broad torso curvature (zero horizontal strip lines!)
    belly_rings = []
    belly_z_rows = [
        (0.285, 0.200, -0.272),
        (0.335, 0.232, -0.302),
        (0.388, 0.250, -0.318),
        (0.442, 0.262, -0.328),
        (0.500, 0.264, -0.328),
        (0.558, 0.256, -0.318),
        (0.616, 0.242, -0.302),
        (0.674, 0.222, -0.284),
        (0.730, 0.194, -0.260),
    ]
    n_belly = 11
    for bz, brx, bry_f in belly_z_rows:
        row = []
        for j in range(n_belly):
            u = -1.0 + 2.0 * j / (n_belly - 1)
            ang = math.pi * 0.44 * u
            px = brx * math.sin(ang)
            py = bry_f * (math.cos(ang) ** 0.88)
            row.append(Vector((px, py, bz)))
        row.append(Vector((brx * 0.58, bry_f * 0.30 + 0.08, bz)))
        row.append(Vector((-brx * 0.58, bry_f * 0.30 + 0.08, bz)))
        belly_rings.append(row)
    body.loft(
        belly_rings,
        lambda k, i: "belly_dk" if (i >= n_belly - 1 or k == 0) else "belly",
        closed=True,
        cap_start="belly_dk",
        cap_end="belly_dk",
    )

    # Heavy slate-grey V-chevron chest carapace plate overlapping the top of the curved cream belly
    chest_collar = [
        Vector((-0.29, -0.13, 0.905)),
        Vector((0.0, -0.23, 0.905)),
        Vector((0.29, -0.13, 0.905)),
        Vector((0.31, -0.18, 0.745)),
        Vector((0.15, -0.29, 0.710)),
        Vector((0.0, -0.33, 0.640)),
        Vector((-0.15, -0.29, 0.710)),
        Vector((-0.31, -0.18, 0.745)),
    ]
    body.bevel_plate(chest_collar, Vector((0.0, 0.105, 0.026)), "slate_hi", "slate_dk", "slate", bevel=0.24)

    # Heavier overlapping multi-tiered shoulder, upper-back & hip kaiju rock armor plates
    for side in (1, -1):
        body.sphere((0.292 * side, -0.02, 0.81), 0.130, 0.128, 0.118, "slate", segs=10, rings=6)
        sh_pts = [
            Vector((0.17 * side, -0.12, 0.93)),
            Vector((0.44 * side, -0.05, 0.87)),
            Vector((0.42 * side, 0.16, 0.77)),
            Vector((0.18 * side, 0.12, 0.81)),
        ]
        body.bevel_plate(sh_pts, Vector((0.0, 0.0, -0.075)), "slate_hi", "slate_dk", "slate", bevel=0.24)
        sh_lower = [
            Vector((0.24 * side, -0.11, 0.81)),
            Vector((0.47 * side, -0.02, 0.75)),
            Vector((0.43 * side, 0.14, 0.66)),
            Vector((0.22 * side, 0.08, 0.71)),
        ]
        body.bevel_plate(sh_lower, Vector((0.0, 0.0, -0.058)), "slate", "slate_dk", "slate_hi", bevel=0.24)
        back_flank = [
            Vector((0.11 * side, 0.14, 0.84)),
            Vector((0.32 * side, 0.18, 0.78)),
            Vector((0.30 * side, 0.24, 0.56)),
            Vector((0.10 * side, 0.22, 0.58)),
        ]
        body.bevel_plate(back_flank, Vector((-0.02 * side, -0.08, 0.0)), "slate_hi", "slate_dk", "slate", bevel=0.24)
        hip_plate = [
            Vector((0.20 * side, -0.10, 0.52)),
            Vector((0.38 * side, -0.04, 0.46)),
            Vector((0.37 * side, 0.15, 0.36)),
            Vector((0.20 * side, 0.12, 0.39)),
        ]
        body.bevel_plate(hip_plate, Vector((0.0, 0.0, -0.098)), "slate_hi", "slate_dk", "slate", bevel=0.24)

    # Bolder serrated chiseled dorsal back ridge blades running down the spine
    dorsal_plates = [
        ((0.0, 0.05, 0.96), (0.0, 0.21, 1.13), (0.0, 0.34, 1.24), 0.094, "slate_hi", "slate_dk"),
        ((0.0, 0.17, 0.84), (0.0, 0.35, 0.99), (0.0, 0.50, 1.09), 0.104, "slate_dk", "slate_hi"),
        ((0.0, 0.24, 0.70), (0.0, 0.43, 0.82), (0.0, 0.58, 0.90), 0.102, "slate_hi", "slate_dk"),
        ((0.0, 0.27, 0.54), (0.0, 0.45, 0.64), (0.0, 0.59, 0.70), 0.092, "slate_dk", "slate_hi"),
        ((0.0, 0.27, 0.40), (0.0, 0.43, 0.48), (0.0, 0.56, 0.53), 0.080, "slate_hi", "slate_dk"),
    ]
    for b, m, t, w, p1, p2 in dorsal_plates:
        _add_curved_blade(body, Vector(b), Vector(m), Vector(t), w, w * 0.92, w * 0.50, p1, p2, up_hint=Vector((1, 0, 0)))

    # Heavy banded segmented spiked kaiju tail sweeping boldly back, outward, and upward
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.21, 0.38), 0.204, 0.196),
            ((0.06, 0.46, 0.34), 0.172, 0.166),
            ((0.16, 0.69, 0.36), 0.136, 0.132),
        ],
        "slate",
        segs=10,
        cap_start="slate_dk",
        cap_end="slate",
    )
    body.rounded_belt_or_collar((0.03, 0.34, 0.36), 0.190, 0.052, 0.186, "slate_dk", "slate", segs=10)
    body.rounded_belt_or_collar((0.10, 0.56, 0.35), 0.162, 0.048, 0.158, "slate_dk", "slate", segs=10)
    _add_curved_blade(body, Vector((0.06, 0.44, 0.46)), Vector((0.10, 0.55, 0.59)), Vector((0.14, 0.65, 0.68)), 0.082, 0.068, 0.042, "slate_hi", "slate_dk", up_hint=Vector((1, 0, 0)))

    body.tag = "tail2"
    body.rounded_belt_or_collar((0.16, 0.69, 0.36), 0.138, 0.046, 0.134, "slate_dk", "slate", segs=10)
    body.tail(
        [
            ((0.16, 0.67, 0.355), 0.134, 0.130),
            ((0.26, 0.89, 0.44), 0.094, 0.092),
            ((0.35, 1.07, 0.57), 0.030, 0.030),
        ],
        "slate",
        segs=10,
        cap_start="slate_dk",
        cap_end="slate_hi",
    )
    body.rounded_belt_or_collar((0.22, 0.81, 0.41), 0.114, 0.042, 0.110, "slate_dk", "slate", segs=10)
    _add_curved_blade(body, Vector((0.21, 0.78, 0.48)), Vector((0.26, 0.87, 0.61)), Vector((0.31, 0.96, 0.72)), 0.066, 0.052, 0.034, "slate_hi", "slate_dk", up_hint=Vector((1, 0, 0)))
    body.cone((0.30, 0.94, 0.52), (0.37, 1.08, 0.66), 0.052, "slate_hi", segs=5)

    # Muscular clawed kaiju arms bent forward in dynamic combat guard
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.30 * side, -0.02, 0.80), 0.102, 0.102),
                ((0.41 * side, -0.09, 0.67), 0.088, 0.088),
                ((0.38 * side, -0.25, 0.63), 0.076, 0.076),
            ],
            "slate_hi",
            segs=8,
            cap_start="slate",
            cap_end="slate_dk",
        )
        body.sculpted_claw_hand(
            (0.38 * side, -0.25, 0.63),
            (-0.18 * side, -1.0, -0.15),
            (0.0, 0.20, 1.0),
            (side, -0.18 * side, 0.0),
            0.076,
            "slate_dk",
            "claw",
            fingers=3,
        )

    # Bulky kaiju thigh haunches & heavy grounded legs at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.23 * side, 0.00, 0.36), 0.145, 0.165, 0.145, "slate", segs=9, rings=5)
        add_biped_leg(body, side, tag, 0.20, 0.35, 0.18, 0.142, 0.122, 0.106, "slate", "slate_dk", "claw", (0.172, 0.232, 0.078), 3)

    core.finalize(body, mat_pal, col, seed=1802, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), (0.0, -0.06, 0.94)),
        ("Head", "Body", (0.0, -0.09, 0.96), (0.0, -0.14, 1.24)),
        ("Tail1", "Root", (0.0, 0.22, 0.37), (0.12, 0.65, 0.34)),
        ("Tail2", "Tail1", (0.12, 0.65, 0.34), (0.26, 0.98, 0.52)),
        ("Arm.L", "Body", (0.30, -0.02, 0.80), (0.38, -0.25, 0.63)),
        ("Arm.R", "Body", (-0.30, -0.02, 0.80), (-0.38, -0.25, 0.63)),
        ("Leg.L", "Root", (0.205, 0.0, 0.34), (0.215, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.205, 0.0, 0.34), (-0.215, -0.04, 0.02)),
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
        target_z=0.74,
        ortho_scale=1.82,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
        face_ortho=0.50,
    )


# ======================================================================================
# 6. ABRAJOE (#063 Abra) — compact golden fox cranium, plated shoulders & lotus tail pose
# ======================================================================================
def build_abrajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "gold": "#f2cb38",
        "gold_hi": "#ffe066",
        "gold_dk": "#c99b1a",
        "armor": "#7d4f2c",
        "armor_hi": "#9c6840",
        "armor_dk": "#523017",
        "ear_tan": "#d8be86",
        "nail": "#f8f4e2",
    }
    tags = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.105, 0.708)
    head_r = (0.194, 0.184, 0.150)
    col, mat_pal, body = _setup_sculpted_creature(
        "Abrajoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1901,
        head_pal="gold",
        rim_pal=None,
        face_scale=(0.82, 0.78),
        segs=14,
        rings=9,
        rim_width=0.008,
        protrude=0.008,
        mat_kind="body",
    )

    # Sharper angular fox-snout cheeks, tapered fox muzzle below chin & tall pointed yellow ears
    body.tag = "head"
    body.sphere((0.0, -0.148, 0.594), 0.118, 0.104, 0.044, "gold", segs=12, rings=5)
    fox_snout = [
        Vector((-0.140, -0.165, 0.625)),
        Vector((-0.070, -0.245, 0.608)),
        Vector((0.000, -0.296, 0.592)),
        Vector((0.070, -0.245, 0.608)),
        Vector((0.140, -0.165, 0.625)),
        Vector((0.105, -0.155, 0.565)),
        Vector((0.000, -0.268, 0.560)),
        Vector((-0.105, -0.155, 0.565)),
    ]
    body.bevel_plate(fox_snout, Vector((0.0, 0.088, 0.020)), "gold_hi", "gold_dk", "gold", bevel=0.22)
    for side in (1, -1):
        cheek_wing = [
            Vector((0.125 * side, -0.175, 0.745)),
            Vector((0.285 * side, -0.030, 0.708)),
            Vector((0.240 * side, -0.055, 0.625)),
            Vector((0.105 * side, -0.185, 0.612)),
        ]
        body.bevel_plate(cheek_wing, Vector((-0.030 * side, 0.075, 0.0)), "gold_hi", "gold_dk", "gold", bevel=0.22)
        body.sphere((0.132 * side, -0.045, 0.775), 0.068, 0.064, 0.056, "gold", segs=9, rings=5)
        # Tall sharp pointed triangular fox ears with recessed cream-tan inner triangles
        body.cone((0.128 * side, -0.042, 0.782), (0.278 * side, 0.035, 1.038), (0.096, 0.088), "gold", segs=4)
        body.cone((0.136 * side, -0.076, 0.798), (0.248 * side, 0.005, 0.992), (0.054, 0.044), "ear_tan", segs=4)

    # Richer segmented chocolate-brown chest carapace & domed shoulder pauldrons over golden belly
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.28, 0.02, 0.138, 0.128, 0.138),
            (0.38, 0.01, 0.165, 0.146, 0.156),
            (0.49, -0.01, 0.176, 0.154, 0.164),
            (0.58, -0.03, 0.152, 0.136, 0.146),
            (0.635, -0.055, 0.108, 0.098, 0.108),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda k, i: "armor_dk" if k >= 3 else ("armor" if k == 2 else ("gold_dk" if i in (5, 6, 7) else "gold")),
        cap_start="gold_dk",
        cap_end="armor_dk",
    )
    body.rounded_belt_or_collar((0.0, -0.030, 0.578), 0.138, 0.126, 0.052, "armor_dk", "armor", segs=12)
    chest_plate = [
        Vector((-0.145, -0.115, 0.575)),
        Vector((0.000, -0.172, 0.582)),
        Vector((0.145, -0.115, 0.575)),
        Vector((0.155, -0.142, 0.455)),
        Vector((0.000, -0.178, 0.432)),
        Vector((-0.155, -0.142, 0.455)),
    ]
    body.bevel_plate(chest_plate, Vector((0.0, 0.065, 0.016)), "armor", "armor_dk", "armor_hi", bevel=0.26)

    # Richer segmented domed shoulder pauldrons + dark inner joint accents
    for side in (1, -1):
        body.sphere((0.156 * side, -0.02, 0.545), 0.066, 0.066, 0.060, "armor_dk", segs=8, rings=5)
        body.sphere((0.184 * side, -0.02, 0.548), 0.088, 0.084, 0.076, "armor", segs=10, rings=6)
        sh_plate = [
            Vector((0.095 * side, -0.095, 0.608)),
            Vector((0.275 * side, -0.040, 0.585)),
            Vector((0.260 * side, 0.105, 0.495)),
            Vector((0.110 * side, 0.075, 0.520)),
        ]
        body.bevel_plate(sh_plate, Vector((0.0, 0.0, -0.048)), "armor_hi", "armor_dk", "armor", bevel=0.26)

    # Sweeping thick brown-banded yellow fox tail clearly visible in 3/4 and front views
    body.tag = "tail"
    tail_raw = [
        ((0.00, 0.13, 0.30), 0.088, 0.088),
        ((0.13, 0.28, 0.29), 0.102, 0.102),
        ((0.27, 0.39, 0.37), 0.106, 0.106),
        ((0.36, 0.38, 0.53), 0.098, 0.098),
        ((0.35, 0.31, 0.71), 0.082, 0.082),
        ((0.29, 0.24, 0.87), 0.056, 0.056),
        ((0.22, 0.18, 0.97), 0.016, 0.016),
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
        u, v = core.ortho_frame(tan, Vector((1, 0, 0)))
        rings.append(core.axis_ring(pos, u, v, rx, ry, 10))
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

    # Sitting crossed-leg lotus meditation pose with expressive 3-toed splayed fox feet grounded near Z=0
    for side, tag, shin_z in ((1, "leg_l", 0.185), (-1, "leg_r", 0.145)):
        body.tag = tag
        body.limb(
            [
                ((0.11 * side, 0.00, 0.27), 0.074, 0.074),
                ((0.23 * side, -0.07, 0.22), 0.062, 0.062),
                ((0.09 * side, -0.20, shin_z), 0.050, 0.050),
                ((-0.07 * side, -0.18, shin_z - 0.012), 0.044, 0.044),
            ],
            "gold",
            segs=8,
            cap_start="gold_dk",
            cap_end="gold_dk",
        )
        body.sphere((0.23 * side, -0.07, 0.22), 0.064, 0.064, 0.060, "gold_hi", segs=8, rings=5)
        body.sphere((0.18 * side, -0.10, 0.245), 0.030, 0.030, 0.022, "armor", segs=6, rings=4)
        body.sculpted_claw_hand(
            (-0.07 * side, -0.18, shin_z - 0.012),
            (-0.75 * side, -0.65, -0.06),
            (0.0, 0.0, 1.0),
            (0.65 * side, -0.75, 0.0),
            0.052,
            "gold_hi",
            "nail",
            fingers=3,
        )

    core.finalize(body, mat_pal, col, seed=1902, jitter=0.026, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.22), (0.0, 0.0, 0.34)),
        ("Body", "Root", (0.0, 0.0, 0.34), (0.0, -0.04, 0.61)),
        ("Head", "Body", (0.0, -0.06, 0.62), (0.0, -0.095, 0.88)),
        ("Tail", "Root", (0.0, 0.13, 0.32), (0.16, 0.48, 0.72)),
        ("Arm.L", "Body", (0.17, -0.02, 0.52), (0.14, -0.21, 0.39)),
        ("Arm.R", "Body", (-0.17, -0.02, 0.52), (-0.14, -0.21, 0.39)),
        ("Leg.L", "Root", (0.11, 0.0, 0.26), (0.20, -0.12, 0.18)),
        ("Leg.R", "Root", (-0.11, 0.0, 0.26), (-0.20, -0.12, 0.15)),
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
        target_z=0.48,
        ortho_scale=1.38,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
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
