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
    head_r = (0.205, 0.195, 0.188)
    col, mat_pal, body = _setup_sculpted_creature(
        "Weedlejoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1401,
        head_pal="tan",
        rim_pal="tan_dk",
        face_scale=(0.82, 0.78),
        segs=14,
        rings=8,
        rim_width=0.012,
        protrude=0.008,
        mat_kind="body",
    )

    # Stout conical cream forehead horn seated cleanly on top of the round grub head
    body.tag = "head"
    _add_tapered_horn(
        body,
        (0.0, -0.27, 0.595),
        (0.0, -0.295, 0.705),
        (0.0, -0.320, 0.820),
        0.058,
        0.032,
        "horn_dk",
        "horn",
        segs=7,
    )

    # Iconic plump Weedle pink oval nose button tucked cleanly below chin
    body.sphere((0.0, -0.428, 0.270), 0.058, 0.046, 0.034, "pink_nose", segs=10, rings=6)

    # Smooth neck bridge blending the big round grub head seamlessly into the curved body
    body.tag = "body"
    body.sphere((0.0, -0.21, 0.305), 0.140, 0.132, 0.125, "tan", segs=12, rings=6)

    # Curved multi-segment golden-tan caterpillar body grounded nicely on pink bead feet
    seg_specs = [
        ("body", (0.0, -0.155, 0.238), (0.156, 0.132, 0.138), "tan_hi", 12, 6),
        ("body", (0.0, -0.090, 0.194), (0.120, 0.068, 0.110), "chitin_band", 10, 5),
        ("body", (0.0, -0.022, 0.168), (0.160, 0.134, 0.138), "tan", 12, 6),
        ("mid", (0.0, 0.054, 0.152), (0.124, 0.066, 0.112), "chitin_band", 10, 5),
        ("mid", (0.0, 0.126, 0.154), (0.156, 0.132, 0.134), "tan_hi", 12, 6),
        ("mid", (0.0, 0.200, 0.172), (0.118, 0.062, 0.108), "chitin_band", 10, 5),
        ("mid", (0.0, 0.268, 0.200), (0.142, 0.122, 0.126), "tan", 12, 6),
        ("tail", (0.0, 0.335, 0.236), (0.106, 0.056, 0.098), "chitin_band", 10, 5),
        ("tail", (0.0, 0.398, 0.278), (0.124, 0.110, 0.114), "tan_hi", 12, 6),
        ("tail", (0.0, 0.456, 0.322), (0.090, 0.050, 0.086), "chitin_band", 10, 5),
        ("tail", (0.0, 0.506, 0.365), (0.098, 0.092, 0.096), "tan", 10, 6),
    ]
    for tag, ctr, rads, pkey, s_cnt, r_cnt in seg_specs:
        body.tag = tag
        body.sphere(ctr, rads[0], rads[1], rads[2], pkey, segs=s_cnt, rings=r_cnt)

    # Signature Weedle curved teardrop-to-sharp tail stinger
    body.tag = "tail"
    body.limb(
        [
            ((0.0, 0.535, 0.395), 0.046, 0.046),
            ((0.0, 0.590, 0.448), 0.062, 0.064),
            ((0.0, 0.628, 0.525), 0.042, 0.044),
            ((0.0, 0.632, 0.608), 0.016, 0.016),
            ((0.0, 0.620, 0.672), 0.004, 0.004),
        ],
        "horn",
        segs=7,
        cap_start="horn_dk",
        cap_end="horn",
        smooth_path=True,
    )

    # Plump pink bead feet along the curved segments, grounded cleanly at Z=0
    for tag, fx, fy, fz in (
        ("body", 0.110, -0.145, 0.096),
        ("body", 0.114, -0.025, 0.042),
        ("mid", 0.112, 0.120, 0.042),
        ("mid", 0.106, 0.255, 0.072),
        ("tail", 0.094, 0.388, 0.165),
    ):
        body.tag = tag
        for side in (1, -1):
            body.sphere((fx * side, fy, fz), 0.044, 0.046, 0.042, "pink_foot", segs=8, rings=5)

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
    head_c = (0.0, -0.295, 0.345)
    head_r = (0.172, 0.178, 0.150)
    col, mat_pal, body = _setup_sculpted_creature(
        "Nidoranjoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1501,
        head_pal="nido",
        rim_pal="nido_dk",
        face_scale=(0.82, 0.78),
        segs=14,
        rings=8,
        rim_width=0.012,
        protrude=0.008,
        mat_kind="body",
    )

    # Subtle sculpted lower snout/jaw contour (no awkward floating collar fangs)
    body.tag = "head"
    body.sphere((0.0, -0.365, 0.258), 0.105, 0.088, 0.058, "nido", segs=10, rings=5)

    # Glossy tapered ivory forehead horn projecting boldly forward-upward
    _add_tapered_horn(
        body,
        (0.0, -0.345, 0.455),
        (0.0, -0.445, 0.518),
        (0.0, -0.540, 0.568),
        0.044,
        0.023,
        "horn_dk",
        "horn",
        segs=6,
    )

    # Huge broad swept-back scalloped teal-lined Nidoran♂ ears blended smoothly into crown
    for side in (1, -1):
        body.sphere((0.095 * side, -0.215, 0.425), 0.054, 0.056, 0.052, "nido", segs=8, rings=5)
        ear_pts = [
            Vector((0.115 * side, -0.210, 0.440)),
            Vector((0.265 * side, -0.145, 0.560)),
            Vector((0.390 * side, -0.020, 0.720)),
            Vector((0.358 * side, 0.025, 0.755)),
            Vector((0.405 * side, 0.095, 0.865)),
            Vector((0.268 * side, 0.060, 0.820)),
            Vector((0.220 * side, 0.015, 0.790)),
            Vector((0.140 * side, -0.095, 0.625)),
        ]
        body.bevel_plate(ear_pts, Vector((0.008 * side, 0.038, -0.012)), "nido", "nido_dk", "nido_hi", bevel=0.22)
        ear_mid = sum(ear_pts, Vector()) / len(ear_pts)
        in_pts = [p.lerp(ear_mid, 0.22) + Vector((0.0, -0.010, 0.0)) for p in ear_pts]
        body.bevel_plate(in_pts, Vector((0.0, 0.022, 0.0)), "ear_in", "nido_dk", "nido_hi", bevel=0.18)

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
        ((0.0, -0.11, 0.405), (0.0, -0.05, 0.505), (0.0, 0.03, 0.595), 0.060, "nido_dk", "nido_hi"),
        ((0.0, 0.00, 0.415), (0.0, 0.08, 0.530), (0.0, 0.18, 0.630), 0.068, "nido_hi", "nido_dk"),
        ((0.0, 0.12, 0.400), (0.0, 0.20, 0.500), (0.0, 0.29, 0.580), 0.060, "nido_dk", "nido_hi"),
        ((0.0, 0.22, 0.365), (0.0, 0.29, 0.440), (0.0, 0.37, 0.500), 0.048, "nido_hi", "nido_dk"),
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
    head_c = (0.0, -0.095, 1.00)
    head_r = (0.148, 0.150, 0.132)
    col, mat_pal, body = _setup_sculpted_creature(
        "Scytherjoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1601,
        head_pal="emerald",
        rim_pal="emerald_dk",
        face_scale=(0.84, 0.80),
        segs=12,
        rings=8,
        rim_width=0.012,
        protrude=0.008,
        mat_kind="body",
    )

    # Sleek triangular mantis brow-crown, central spike & razor twin swept-back crests
    body.tag = "head"
    _add_curved_blade(
        body,
        Vector((0.0, -0.11, 1.11)),
        Vector((0.0, 0.00, 1.22)),
        Vector((0.0, 0.14, 1.32)),
        0.078,
        0.068,
        0.030,
        "emerald_hi",
        "emerald_dk",
        up_hint=Vector((0, -1, 0)),
    )
    for side in (1, -1):
        # Swept-back angular mantis temple taper (cleanly integrated into head silhouette)
        body.cone((0.095 * side, -0.09, 1.01), (0.175 * side, 0.04, 1.06), 0.056, "emerald", segs=5)
        # Razor twin swept-back mantis crests
        crest_pts = [
            Vector((0.07 * side, -0.07, 1.09)),
            Vector((0.16 * side, -0.01, 1.17)),
            Vector((0.26 * side, 0.11, 1.30)),
            Vector((0.18 * side, 0.07, 1.14)),
            Vector((0.10 * side, -0.03, 1.04)),
        ]
        body.bevel_plate(crest_pts, Vector((0.0, 0.024, -0.012)), "emerald_hi", "emerald_dk", "emerald", bevel=0.22)

    # Slender neck collar + armored thorax tapering sharply to a narrow wasp waist (ZERO chest strip!)
    body.tag = "body"
    body.rounded_belt_or_collar((0.0, -0.075, 0.885), 0.088, 0.082, 0.044, "chitin_cream_dk", "emerald_dk", segs=10)
    torso_sec = core.Sec(
        [
            (0.45, 0.02, 0.074, 0.068, 0.076),
            (0.54, 0.01, 0.092, 0.084, 0.092),
            (0.67, -0.01, 0.176, 0.146, 0.158),
            (0.79, -0.03, 0.166, 0.138, 0.150),
            (0.87, -0.06, 0.096, 0.088, 0.096),
            (0.92, -0.08, 0.080, 0.074, 0.082),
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
    # Faceted pectoral chest armor plates (distinct left/right armor plates, NOT a flat vertical strip!)
    for side in (1, -1):
        pec_pts = [
            Vector((0.015 * side, -0.150, 0.785)),
            Vector((0.150 * side, -0.115, 0.795)),
            Vector((0.140 * side, -0.115, 0.665)),
            Vector((0.015 * side, -0.148, 0.640)),
        ]
        body.bevel_plate(pec_pts, Vector((0.0, 0.036, 0.010)), "chitin_plate", "emerald_dk", "emerald_hi", bevel=0.22)
        body.sphere((0.168 * side, -0.02, 0.775), 0.076, 0.074, 0.072, "emerald", segs=9, rings=5)
        body.sphere((0.155 * side, 0.01, 0.795), 0.066, 0.066, 0.062, "chitin_plate", segs=8, rings=5)

    # Wasp-waisted segmented mantis abdomen with horizontal cream armor band
    body.tag = "tail"
    ab_sec = core.Sec(
        [
            (0.30, 0.25, 0.142, 0.135, 0.145),
            (0.35, 0.18, 0.160, 0.152, 0.162),
            (0.41, 0.11, 0.134, 0.125, 0.134),
            (0.46, 0.04, 0.082, 0.076, 0.082),
        ],
        pf=0.92,
        pb=1.0,
    )
    body.loft(
        [ab_sec.ring(z, 10) for z in ab_sec.z],
        lambda k, _i: "chitin_cream_dk" if k == 2 else ("chitin_plate" if k == 0 else "emerald"),
        cap_start="emerald_dk",
        cap_end="chitin_cream_dk",
    )
    body.sphere((0.0, 0.30, 0.30), 0.116, 0.118, 0.106, "emerald", segs=10, rings=5)
    body.cone((0.0, 0.34, 0.30), (0.0, 0.50, 0.34), 0.090, "chitin_plate", segs=7)

    # Solid chitin wing roots & leading-edge ribs on body mesh
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        body.sphere((0.09 * side, 0.12, 0.74), 0.044, 0.044, 0.056, "chitin_plate", segs=8, rings=5)
        body.limb(
            [((0.09 * side, 0.12, 0.77), 0.015), ((0.38 * side, 0.27, 1.06), 0.011), ((0.64 * side, 0.38, 1.20), 0.005)],
            "wing_vein_chitin",
            segs=5,
            cap_end="wing_vein_chitin",
        )
        body.limb(
            [((0.08 * side, 0.13, 0.65), 0.012), ((0.35 * side, 0.28, 0.75), 0.009), ((0.50 * side, 0.35, 0.63), 0.004)],
            "wing_vein_chitin",
            segs=5,
            cap_end="wing_vein_chitin",
        )

    # Sleek mantis arms + broad curved glossy ivory scythe forearms raised in dynamic guard
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.18 * side, -0.02, 0.77), 0.060, 0.060),
                ((0.29 * side, 0.02, 0.68), 0.054, 0.054),
                ((0.32 * side, -0.16, 0.73), 0.062, 0.062),
            ],
            "emerald_hi",
            segs=8,
            cap_start="chitin_plate",
            cap_end="chitin_plate",
        )
        body.sphere((0.32 * side, -0.16, 0.73), 0.062, 0.066, 0.062, "chitin_plate", segs=8, rings=5)
        blade_spine = [
            (Vector((0.32 * side, -0.16, 0.73)), 0.022, 0.066),
            (Vector((0.31 * side, -0.30, 0.80)), 0.024, 0.082),
            (Vector((0.26 * side, -0.46, 0.75)), 0.020, 0.074),
            (Vector((0.18 * side, -0.59, 0.62)), 0.014, 0.054),
            (Vector((0.11 * side, -0.68, 0.47)), 0.008, 0.028),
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
        body.fan(bvr[-1], Vector((0.065 * side, -0.76, 0.34)), "blade")

    # Heavy spiked armored thighs -> slender cream knee joints -> emerald shin boots & 3 talons at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        # Bulky spiked thigh carapace
        body.sphere((0.165 * side, -0.01, 0.385), 0.102, 0.108, 0.108, "emerald", segs=9, rings=5)
        body.cone((0.155 * side, -0.03, 0.460), (0.185 * side, -0.07, 0.560), 0.044, "emerald_hi", segs=5)
        body.cone((0.205 * side, 0.00, 0.440), (0.245 * side, 0.02, 0.530), 0.034, "emerald_hi", segs=5)
        # Slender tan/cream mid-leg joint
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
        # Chunky armored emerald shin-boot & clawed mantis foot grounded at Z=0
        add_biped_leg(body, side, tag, 0.170, 0.25, 0.15, 0.076, 0.072, 0.064, "emerald", "emerald_dk", "claw", (0.125, 0.175, 0.056), 3)

    core.finalize(body, mat_pal, col, seed=1602, jitter=0.028, shade_min=0.72)

    # 4 sleek translucent pearlescent wing blades on separate translucent mesh object
    wings_part = core.Part("Scytherjoe_Wings")
    mat_wings = _make_translucent_vc_mat("Mat_Scytherjoe_Wings", alpha=0.72, roughness=0.22)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        wings_part.tag = tag
        upper_pts = [
            Vector((0.09 * side, 0.12, 0.77)),
            Vector((0.38 * side, 0.27, 1.06)),
            Vector((0.64 * side, 0.38, 1.20)),
            Vector((0.54 * side, 0.36, 0.83)),
            Vector((0.18 * side, 0.18, 0.67)),
        ]
        wings_part.bevel_plate(upper_pts, Vector((0.0, 0.012, -0.006)), "wing_pearl", "wing_vein_chitin", "wing_vein_chitin", bevel=0.18)

        lower_pts = [
            Vector((0.08 * side, 0.13, 0.65)),
            Vector((0.35 * side, 0.28, 0.75)),
            Vector((0.50 * side, 0.35, 0.63)),
            Vector((0.30 * side, 0.24, 0.48)),
        ]
        wings_part.bevel_plate(lower_pts, Vector((0.0, 0.010, -0.006)), "wing_pearl", "wing_vein_chitin", "wing_vein_chitin", bevel=0.18)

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
        "nail": "#fff6fa",
    }
    tags = ["root", "body", "head", "tail", "wing_l", "wing_r", "arm_l", "arm_r", "leg_l", "leg_r"]
    blob_c = (0.0, 0.0, 0.425)
    blob_r = (0.315, 0.260, 0.295)
    head_c = (0.0, blob_c[1] - blob_r[1], 0.435)

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Clefairyjoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Clefairyjoe_Face")

    body = core.Part("Clefairyjoe_Body")
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Clefairyjoe_Face",
        center=blob_c,
        radius_xyz=blob_r,
        face_scale=(0.74, 0.72),
        bone_tag="body",
        rim_part=body,
        rim_pal="pink",
        rim_width=0.014,
        protrude=0.009,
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

    # Plump round star-puff pastel-pink body
    body.tag = "body"
    body.sphere(blob_c, blob_r[0], blob_r[1], blob_r[2], "pink", segs=14, rings=8)

    # Broad wide triangular ears with dark-brown tips & charcoal-brown lower rim edge (035_clefairyjoe.png)
    for side in (1, -1):
        body.sphere((0.205 * side, -0.01, 0.595), 0.105, 0.092, 0.094, "pink", segs=8, rings=5)
        body.limb(
            [
                ((0.205 * side, -0.01, 0.590), 0.128, 0.088),
                ((0.345 * side, 0.02, 0.725), 0.064, 0.046),
            ],
            "pink",
            segs=6,
            cap_start="pink",
            cap_end="ear_brn",
            up_hint=Vector((0, -1, 0)),
        )
        body.cone((0.345 * side, 0.02, 0.725), (0.435 * side, 0.04, 0.815), (0.064, 0.046), "ear_brn", segs=6, up_hint=Vector((0, -1, 0)))
        # Signature dark outer ear-rim accent tucked cleanly behind the outer ear edge
        body.cone((0.265 * side, 0.035, 0.585), (0.375 * side, 0.055, 0.725), 0.026, "ear_dark", segs=5)

    # Plush sculpted spiral pink forehead curl nestled cleanly on crown
    body.tag = "head"
    body.sphere((-0.020, -0.03, 0.715), 0.084, 0.076, 0.072, "pink_hi", segs=9, rings=5)
    body.limb(
        [
            ((-0.025, -0.03, 0.700), 0.074, 0.070),
            ((-0.032, -0.09, 0.770), 0.072, 0.068),
            ((0.018, -0.145, 0.825), 0.062, 0.060),
            ((0.078, -0.145, 0.842), 0.052, 0.052),
            ((0.092, -0.105, 0.812), 0.042, 0.042),
            ((0.056, -0.086, 0.778), 0.036, 0.036),
        ],
        "pink_hi",
        segs=9,
        cap_start="pink",
        cap_end="pink_hi",
        smooth_path=True,
    )
    body.sphere((0.048, -0.100, 0.790), 0.048, 0.048, 0.048, "pink_hi", segs=8, rings=5)

    # Scalloped pastel-pink back wings
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        wpts = [
            Vector((0.09 * side, 0.21, 0.49)),
            Vector((0.24 * side, 0.29, 0.59)),
            Vector((0.30 * side, 0.33, 0.51)),
            Vector((0.27 * side, 0.31, 0.41)),
            Vector((0.14 * side, 0.24, 0.37)),
        ]
        body.bevel_plate(wpts, Vector((0.0, 0.020, -0.008)), "pink_hi", "pink_dk", "pink", bevel=0.26)
        for lx, ly, lz, rx, rz, pk in (
            (0.23 * side, 0.30, 0.56, 0.046, 0.046, "pink_hi"),
            (0.28 * side, 0.33, 0.49, 0.044, 0.046, "pink_hi"),
            (0.25 * side, 0.31, 0.42, 0.042, 0.042, "pink_dk"),
        ):
            body.sphere((lx, ly, lz), rx, 0.028, rz, pk, segs=7, rings=4)

    # Curled puffy spiral pink tail at rear
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.21, 0.24), 0.074, 0.074),
            ((0.0, 0.34, 0.26), 0.070, 0.070),
            ((0.0, 0.43, 0.35), 0.064, 0.064),
            ((0.0, 0.40, 0.44), 0.058, 0.058),
            ((0.0, 0.32, 0.46), 0.050, 0.050),
            ((0.0, 0.29, 0.41), 0.040, 0.040),
        ],
        "pink",
        segs=8,
        cap_start="pink_dk",
        cap_end="pink_hi",
    )
    body.sphere((0.0, 0.30, 0.42), 0.058, 0.056, 0.058, "pink_hi", segs=8, rings=5)

    # Cute chubby fairy arms raised slightly outward in welcoming pose with 3 white claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.25 * side, -0.02, 0.43), 0.078, 0.076),
                ((0.35 * side, -0.08, 0.45), 0.064, 0.064),
                ((0.39 * side, -0.15, 0.48), 0.050, 0.050),
            ],
            "pink_hi",
            segs=8,
            cap_start="pink",
            cap_end="pink_hi",
        )
        for dz in (-0.016, 0.0, 0.016):
            body.cone((0.40 * side, -0.16, 0.48 + dz), (0.44 * side, -0.20, 0.49 + dz), 0.012, "nail", segs=5)

    # Grounded stubby pink legs at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.135, 0.20, 0.10, 0.094, 0.084, 0.076, "pink", "pink_dk", "nail", (0.118, 0.148, 0.056), 1)

    core.finalize(body, mat_pal, col, seed=1702, jitter=0.024, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.0, 0.15), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.0, 0.28), (0.0, 0.0, 0.65)),
        ("Head", "Body", (0.0, -0.05, 0.68), (0.0, -0.08, 0.84)),
        ("Tail", "Root", (0.0, 0.21, 0.24), (0.0, 0.39, 0.41)),
        ("Wing.L", "Body", (0.10, 0.20, 0.48), (0.28, 0.31, 0.53)),
        ("Wing.R", "Body", (-0.10, 0.20, 0.48), (-0.28, 0.31, 0.53)),
        ("Arm.L", "Body", (0.25, -0.02, 0.43), (0.39, -0.15, 0.48)),
        ("Arm.R", "Body", (-0.25, -0.02, 0.43), (-0.39, -0.15, 0.48)),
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
    head_c = (0.0, -0.145, 1.045)
    head_r = (0.200, 0.210, 0.165)
    col, mat_pal, body = _setup_sculpted_creature(
        "Rhydonjoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1801,
        head_pal="slate",
        rim_pal="slate_dk",
        face_scale=(0.86, 0.82),
        segs=12,
        rings=8,
        rim_width=0.014,
        protrude=0.008,
        mat_kind="body",
    )

    # Prominent spiraling ivory drill horn projecting boldly forward-upward from upper snout/brow
    body.tag = "head"
    drill_base = Vector((0.0, -0.225, 1.150))
    drill_tip = Vector((0.0, -0.585, 1.385))
    drill_dir = drill_tip - drill_base
    u_ax, v_ax = core.ortho_frame(drill_dir, Vector((0, 0, 1)))
    drill_segs = 6
    drill_rings = []
    n_st = 7
    for k in range(n_st):
        t = k / (n_st - 1)
        pos = drill_base.lerp(drill_tip, t)
        r_base = 0.072 * (1.0 - 0.86 * t)
        ring = []
        for i in range(drill_segs):
            ang = 2.0 * math.pi * i / drill_segs + t * 1.4
            flute = 1.0 + 0.18 * math.sin(2.0 * ang - t * 3.5 * math.pi) * (1.0 - 0.4 * t)
            rr = max(0.005, r_base * flute)
            ring.append(pos + (u_ax * math.cos(ang) + v_ax * math.sin(ang)) * rr)
        drill_rings.append(ring)

    d_vr = body.loft(drill_rings, lambda k, _i: "horn_ivory_dk" if k == 0 else "horn_ivory", closed=True, cap_start="horn_ivory_dk")
    body.fan(d_vr[-1], drill_tip + drill_dir.normalized() * 0.024, "horn_ivory")

    # Swept-back triangular rhino head horns & jagged tucked cheek armor shields
    body.cone((0.0, -0.05, 1.210), (0.0, 0.07, 1.385), 0.054, "slate_hi", segs=5)
    for side in (1, -1):
        body.cone((0.120 * side, -0.05, 1.145), (0.235 * side, 0.09, 1.365), 0.060, "slate_hi", segs=5)
        body.cone((0.145 * side, -0.05, 1.06), (0.245 * side, 0.07, 1.12), 0.046, "slate_hi", segs=5)
        body.cone((0.145 * side, -0.05, 0.99), (0.230 * side, 0.06, 1.01), 0.044, "slate", segs=5)

    # Bulky armored kaiju torso with smooth thick neck-bridge & segmented curved cream belly ribs (NO flat strip!)
    body.tag = "body"
    body.sphere((0.0, -0.10, 0.935), 0.205, 0.175, 0.115, "slate", segs=12, rings=6)
    torso_sec = core.Sec(
        [
            (0.28, 0.04, 0.300, 0.255, 0.275),
            (0.41, 0.02, 0.335, 0.285, 0.305),
            (0.55, 0.00, 0.325, 0.275, 0.295),
            (0.69, -0.02, 0.300, 0.245, 0.270),
            (0.81, -0.04, 0.265, 0.205, 0.235),
            (0.91, -0.07, 0.195, 0.160, 0.185),
        ],
        pf=0.86,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda k, i: "slate_dk" if i in (5, 6, 7) else "slate",
        cap_start="slate_dk",
        cap_end="slate",
    )

    # Sculpted curved cream-beige abdominal rib plates protruding cleanly over the front belly
    for rz, rh, rx_w, ry_fwd in (
        (0.680, 0.052, 0.210, -0.292),
        (0.580, 0.054, 0.232, -0.315),
        (0.475, 0.054, 0.236, -0.320),
        (0.375, 0.048, 0.210, -0.296),
    ):
        rib_pts = [
            Vector((-rx_w, ry_fwd + 0.085, rz + rh * 0.48)),
            Vector((-rx_w * 0.52, ry_fwd + 0.020, rz + rh * 0.56)),
            Vector((0.0, ry_fwd, rz + rh * 0.60)),
            Vector((rx_w * 0.52, ry_fwd + 0.020, rz + rh * 0.56)),
            Vector((rx_w, ry_fwd + 0.085, rz + rh * 0.48)),
            Vector((rx_w * 0.94, ry_fwd + 0.085, rz - rh * 0.48)),
            Vector((rx_w * 0.50, ry_fwd + 0.020, rz - rh * 0.52)),
            Vector((0.0, ry_fwd, rz - rh * 0.55)),
            Vector((-rx_w * 0.50, ry_fwd + 0.020, rz - rh * 0.52)),
            Vector((-rx_w * 0.94, ry_fwd + 0.085, rz - rh * 0.48)),
        ]
        body.bevel_plate(rib_pts, Vector((0.0, 0.090, 0.0)), "belly", "belly_dk", "belly_dk", bevel=0.22)

    # Heavy slate-grey V-chevron chest carapace plate overlapping the top rib
    chest_collar = [
        Vector((-0.26, -0.14, 0.90)),
        Vector((0.0, -0.23, 0.90)),
        Vector((0.26, -0.14, 0.90)),
        Vector((0.27, -0.18, 0.76)),
        Vector((0.12, -0.28, 0.74)),
        Vector((0.0, -0.31, 0.68)),
        Vector((-0.12, -0.28, 0.74)),
        Vector((-0.27, -0.18, 0.76)),
    ]
    body.bevel_plate(chest_collar, Vector((0.0, 0.070, 0.020)), "slate_hi", "slate_dk", "slate", bevel=0.22)

    for side in (1, -1):
        body.sphere((0.265 * side, -0.02, 0.81), 0.112, 0.112, 0.104, "slate", segs=10, rings=6)
        sh_pts = [
            Vector((0.17 * side, -0.10, 0.91)),
            Vector((0.38 * side, -0.04, 0.85)),
            Vector((0.36 * side, 0.13, 0.77)),
            Vector((0.17 * side, 0.09, 0.81)),
        ]
        body.bevel_plate(sh_pts, Vector((0.0, 0.0, -0.058)), "slate_hi", "slate_dk", "slate", bevel=0.24)

    # Bold chiseled dorsal armor plates running down the spine
    dorsal_plates = [
        ((0.0, 0.06, 0.96), (0.0, 0.18, 1.09), (0.0, 0.29, 1.18), 0.078, "slate_hi", "slate_dk"),
        ((0.0, 0.17, 0.83), (0.0, 0.31, 0.95), (0.0, 0.44, 1.02), 0.086, "slate_dk", "slate_hi"),
        ((0.0, 0.24, 0.68), (0.0, 0.38, 0.77), (0.0, 0.50, 0.83), 0.084, "slate_hi", "slate_dk"),
        ((0.0, 0.26, 0.52), (0.0, 0.40, 0.59), (0.0, 0.51, 0.63), 0.076, "slate_dk", "slate_hi"),
        ((0.0, 0.26, 0.38), (0.0, 0.38, 0.43), (0.0, 0.48, 0.46), 0.064, "slate_hi", "slate_dk"),
    ]
    for b, m, t, w, p1, p2 in dorsal_plates:
        _add_curved_blade(body, Vector(b), Vector(m), Vector(t), w, w * 0.90, w * 0.48, p1, p2, up_hint=Vector((1, 0, 0)))

    # Sweeping thick armored tail curving gracefully back and up with dark ring bands
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.22, 0.37), 0.156, 0.156),
            ((0.05, 0.45, 0.32), 0.126, 0.126),
            ((0.12, 0.65, 0.34), 0.096, 0.096),
        ],
        "slate",
        segs=8,
        cap_start="slate_dk",
        cap_end="slate",
    )
    _add_curved_blade(body, Vector((0.05, 0.45, 0.40)), Vector((0.08, 0.54, 0.49)), Vector((0.10, 0.61, 0.55)), 0.056, 0.048, 0.032, "slate_dk", "slate_hi", up_hint=Vector((1, 0, 0)))

    body.tag = "tail2"
    body.sphere((0.12, 0.645, 0.340), 0.098, 0.054, 0.098, "slate_dk", segs=8, rings=5)
    body.tail(
        [
            ((0.12, 0.62, 0.335), 0.095, 0.095),
            ((0.20, 0.82, 0.41), 0.064, 0.064),
            ((0.26, 0.98, 0.52), 0.018, 0.018),
        ],
        "slate_dk",
        segs=8,
        cap_start="slate",
        cap_end="slate_hi",
    )
    body.cone((0.19, 0.80, 0.45), (0.24, 0.89, 0.57), 0.038, "slate_hi", segs=5)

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
        "armor_dk": "#563319",
        "ear_tan": "#d8be86",
        "nail": "#f8f4e2",
    }
    tags = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.095, 0.695)
    head_r = (0.175, 0.178, 0.142)
    col, mat_pal, body = _setup_sculpted_creature(
        "Abrajoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1901,
        head_pal="gold",
        rim_pal="gold_dk",
        face_scale=(0.82, 0.78),
        segs=12,
        rings=8,
        rim_width=0.012,
        protrude=0.008,
        mat_kind="body",
    )

    # Sleek tapered fox cheek flares & tall pointed fox ears (integrated cleanly, NO flat paddles!)
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.115 * side, -0.10, 0.70), (0.205 * side, 0.01, 0.73), 0.068, "gold_hi", segs=5)
        body.sphere((0.125 * side, -0.04, 0.785), 0.056, 0.056, 0.052, "gold", segs=8, rings=5)
        body.cone((0.125 * side, -0.04, 0.785), (0.265 * side, 0.045, 1.045), (0.068, 0.082), "gold", segs=5)
        body.cone((0.135 * side, -0.068, 0.805), (0.230 * side, 0.012, 0.990), (0.036, 0.042), "ear_tan", segs=4)

    # Dark-brown neck collar + sculpted beveled brown chest & plated shoulder armor over slim golden torso
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.28, 0.02, 0.128, 0.118, 0.128),
            (0.38, 0.01, 0.154, 0.136, 0.146),
            (0.49, -0.01, 0.166, 0.146, 0.156),
            (0.58, -0.03, 0.140, 0.126, 0.136),
            (0.635, -0.055, 0.098, 0.090, 0.098),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda k, i: "armor_dk" if k >= 3 else ("gold_dk" if i in (5, 6, 7) else "gold"),
        cap_start="gold_dk",
        cap_end="armor_dk",
    )

    # Sculpted beveled brown chestplate wrapping the front/sides smoothly
    chest_plate = [
        Vector((-0.145, -0.11, 0.56)),
        Vector((0.0, -0.155, 0.55)),
        Vector((0.145, -0.11, 0.56)),
        Vector((0.155, -0.12, 0.44)),
        Vector((0.0, -0.168, 0.41)),
        Vector((-0.155, -0.12, 0.44)),
    ]
    body.bevel_plate(chest_plate, Vector((0.0, 0.055, 0.015)), "armor", "armor_dk", "armor_dk", bevel=0.22)

    # Plated domed shoulder pauldrons
    for side in (1, -1):
        body.sphere((0.168 * side, -0.02, 0.535), 0.074, 0.072, 0.066, "armor", segs=8, rings=5)
        sh_plate = [
            Vector((0.10 * side, -0.08, 0.585)),
            Vector((0.24 * side, -0.03, 0.565)),
            Vector((0.22 * side, 0.09, 0.495)),
            Vector((0.11 * side, 0.06, 0.515)),
        ]
        body.bevel_plate(sh_plate, Vector((0.0, 0.0, -0.038)), "armor", "armor_dk", "armor_dk", bevel=0.24)

    # Long curved golden fox tail with crisp dark-brown ring band
    body.tag = "tail"
    tail_raw = [
        ((0.0, 0.13, 0.32), 0.078, 0.078),
        ((0.06, 0.29, 0.29), 0.086, 0.086),
        ((0.14, 0.43, 0.35), 0.090, 0.090),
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

    # Sitting crossed-leg lotus meditation pose grounded nicely near Z=0
    for side, tag, shin_z in ((1, "leg_l", 0.185), (-1, "leg_r", 0.145)):
        body.tag = tag
        body.limb(
            [
                ((0.11 * side, 0.00, 0.27), 0.072, 0.072),
                ((0.23 * side, -0.07, 0.22), 0.060, 0.060),
                ((0.08 * side, -0.19, shin_z), 0.048, 0.048),
                ((-0.07 * side, -0.17, shin_z - 0.015), 0.040, 0.040),
            ],
            "gold",
            segs=8,
            cap_start="gold_dk",
            cap_end="gold_dk",
        )
        body.sphere((0.23 * side, -0.07, 0.22), 0.062, 0.062, 0.058, "gold_hi", segs=8, rings=5)
        body.sphere((0.18 * side, -0.10, 0.245), 0.028, 0.028, 0.022, "armor", segs=6, rings=4)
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
