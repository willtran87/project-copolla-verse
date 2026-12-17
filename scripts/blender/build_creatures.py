"""Build and export all 6 rigged, animated Joe-faced collectible creatures in Blender 5.1.

Creatures:
  - pyrojoe   (Fire)     ~1.05 m bipedal flame lizard
  - bulbajoe  (Grass)    ~0.90 m quadruped sprout dino with back bulb
  - aquajoe   (Water)    ~0.96 m bipedal aqua turtle with shell & wave tail
  - voltajoe  (Electric) ~0.86 m thunder rodent with lightning tail & red cheeks
  - bouldajoe (Rock)     ~1.18 m floating granite golem with amber quartz crystals
  - aerojoe   (Flying)   ~1.12 m sky owl/hawk with articulated wings

Every creature wears Joe's exact face via `joe_face.py` and exports 4 NLA clips in order:
  Idle, Walk, Attack, Hit.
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


def add_head_cowl(
    part: core.Part,
    head_center: tuple[float, float, float],
    scale: tuple[float, float, float],
    pal_main: str,
    pal_accent: str | None = None,
    cowl_extra: float = 0.022,
    tag: str = "head",
):
    """Wrap the back and crown of Joe's head in a faceted species hood/cap without blocking Joe's face."""
    part.tag = tag
    hc = Vector(head_center)
    sx, sy, sz = scale
    pal_accent = pal_accent or pal_main

    def xform(p: Vector) -> Vector:
        d = p - joe_face.CANON_CENTER
        return hc + Vector((d.x * sx, d.y * sy, d.z * sz))

    # 1) Smooth higher-resolution back & side hood wrap behind ears/cheeks (z = 1.275 .. 1.622)
    z_levels = [1.275, 1.340, 1.425, 1.515, 1.585, 1.622]
    rings = []
    inner_l = []
    inner_r = []
    n = 15
    a0, a1 = math.radians(-10), math.radians(190)
    for z in z_levels:
        rings.append([xform(joe_face.SKULL.pt(a0 + (a1 - a0) * i / (n - 1), z, grow=cowl_extra)) for i in range(n)])
        # Crisp inner rim bevel tucked cleanly flush into the skull surface outside Joe's face
        inner_l.append(part.vert(xform(joe_face.SKULL.pt(a0, z, grow=-0.002))))
        inner_r.append(part.vert(xform(joe_face.SKULL.pt(a1, z, grow=-0.002))))

    vr = part.loft(rings, pal_main, closed=False)
    for k in range(len(vr) - 1):
        part.face((vr[k][0], inner_l[k], inner_l[k + 1], vr[k + 1][0]), pal_accent)
        part.face((vr[k][-1], vr[k + 1][-1], inner_r[k + 1], inner_r[k]), pal_accent)

    # 2) Smooth 16-sided crown dome above Joe's hairline with beveled front brow visor
    cap_n = 16
    cap_specs = (
        (1.610, cowl_extra + 0.006),
        (1.642, cowl_extra + 0.008),
        (1.672, cowl_extra + 0.005),
        (1.694, cowl_extra + 0.001),
    )
    cap_rings = [
        [xform(joe_face.SKULL.pt(-math.pi / 2 + 2 * math.pi * i / cap_n, z, grow=extra)) for i in range(cap_n)]
        for z, extra in cap_specs
    ]
    cap_vr = part.loft(cap_rings, pal_main, closed=True)
    part.fan(cap_vr[-1], xform(Vector((0.0, 0.016, 1.708 + cowl_extra * 0.55))), pal_accent)

    # Crisp inner rim bevel along the forehead visor arc (facing -Y above hairline)
    brow_outer = cap_vr[0]
    brow_inner = [
        part.vert(xform(joe_face.SKULL.pt(-math.pi / 2 + 2 * math.pi * i / cap_n, 1.602, grow=-0.002)))
        for i in range(cap_n)
    ]
    for i in range(cap_n):
        j = (i + 1) % cap_n
        part.face((brow_inner[i], brow_inner[j], brow_outer[j], brow_outer[i]), pal_accent)


def make_w_dict(tag_to_bone: dict[str, str]):
    return {t: (lambda _co, b=b: {b: 1.0}) for t, b in tag_to_bone.items()}


def bake_and_finish(
    cid: str,
    col,
    arm,
    clip_specs: list[tuple[str, float, object]],
    root_bone: str,
    target_z: float,
    ortho_scale: float,
    face_target: tuple[float, float, float],
    face_ortho: float = 0.56,
):
    bpy.context.view_layer.update()
    total = sum(len(ob.data.polygons) for ob in core.OBJECTS)
    print(f"[{cid}] {total} tris | {len(arm.data.bones)} bones")

    scene = bpy.context.scene
    scene.render.fps = core.FPS
    clips = []
    for cname, secs, fn in clip_specs:
        act, frames = core.bake_clip(arm, cname, secs, fn, root_bone=root_bone)
        clips.append((cname, act, frames))

    core.assign_action(arm, None)
    core.reset_pose(arm)
    scene.frame_set(0)
    core.stash_clips(arm, clips)

    blend_path = os.path.join(core.BLEND_DIR, f"{cid}.blend")
    glb_path = os.path.join(core.PUBLIC_MODELS_DIR, "creatures", f"{cid}.glb")
    preview_path = os.path.join(core.PREVIEW_DIR, f"{cid}.png")

    core.export_model(arm, core.OBJECTS, blend_path, glb_path)
    core.render_preview_sheet(preview_path, target_z=target_z, ortho_scale=ortho_scale, face_target=face_target, face_ortho=face_ortho)


# ======================================================================================
# 1. PYROJOE (Fire) — ~1.06 m bipedal flame lizard
# ======================================================================================
def build_pyrojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "orange": "#ee5d2c",
        "orange_hi": "#ff7e3e",
        "orange_dk": "#c53f1a",
        "cream": "#f7e2b2",
        "flame_out": "#ff571a",
        "flame_in": "#ffd93b",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "tail1", "tail2", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_palette_material("Mat_Pyrojoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Pyrojoe_Face")

    head_c = (0.0, -0.05, 0.80)
    head_s = (0.98, 0.94, 0.96)
    head_part, uv_fn = joe_face.build_joe_head_part("Pyrojoe_Head", head_c, head_s, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=1, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff")

    body = core.Part("Pyrojoe_Body")
    # Hood & small fiery brow-horns framing Joe's face
    add_head_cowl(body, head_c, head_s, "orange", "orange_hi", cowl_extra=0.020, tag="head")
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.09 * side, 0.04, 0.96), (0.15 * side, 0.10, 1.07), 0.042, "orange_dk", segs=6)
    body.cone((0.0, 0.05, 0.99), (0.0, 0.14, 1.10), 0.048, "flame_out", segs=6)

    # Chunky pear-shaped torso + cream belly plate
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.22, 0.02, 0.17, 0.16, 0.18),
            (0.32, 0.02, 0.21, 0.18, 0.21),
            (0.46, 0.01, 0.19, 0.16, 0.19),
            (0.58, -0.01, 0.14, 0.12, 0.14),
            (0.66, -0.02, 0.10, 0.09, 0.10),
        ],
        pf=0.9,
        pb=1.0,
    )
    rings = [torso_sec.ring(z, 12) for z in torso_sec.z]
    body.loft(rings, lambda _k, i: "cream" if i in (0, 1, 11) else "orange", cap_start="orange_dk", cap_end="orange")

    # Legs + clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.limb(
            [
                ((0.12 * side, 0.01, 0.27), 0.085, 0.095),
                ((0.14 * side, 0.00, 0.15), 0.068, 0.075),
                ((0.14 * side, -0.02, 0.05), 0.060, 0.085),
            ],
            "orange_dk",
            segs=8,
            cap_start="orange_dk",
            cap_end="orange_dk",
        )
        body.box((0.14 * side, -0.06, 0.032), 0.11, 0.14, 0.064, "orange")
        for dx in (-0.03, 0.03):
            body.cone((0.14 * side + dx, -0.12, 0.022), (0.14 * side + dx, -0.17, 0.010), 0.016, "claw", segs=5)

    # Stubby arms + claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.14 * side, -0.02, 0.54), 0.052, 0.052),
                ((0.23 * side, -0.07, 0.48), 0.042, 0.042),
                ((0.27 * side, -0.12, 0.43), 0.038, 0.034),
            ],
            "orange",
            segs=7,
            cap_start="orange",
            cap_end="orange_hi",
        )
        body.cone((0.27 * side, -0.14, 0.43), (0.30 * side, -0.18, 0.40), 0.015, "claw", segs=5)

    # Sweeping flame tail
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.15, 0.28), 0.095, 0.095),
            ((0.0, 0.28, 0.26), 0.072, 0.072),
            ((0.0, 0.40, 0.31), 0.054, 0.054),
        ],
        "orange",
        segs=8,
        cap_start="orange_dk",
        cap_end="orange",
    )
    body.tag = "tail2"
    body.tail(
        [
            ((0.0, 0.39, 0.31), 0.054, 0.054),
            ((0.0, 0.50, 0.42), 0.038, 0.038),
            ((0.0, 0.56, 0.53), 0.024, 0.024),
        ],
        "orange_hi",
        segs=8,
        cap_start="orange",
        cap_end="orange_hi",
    )
    body.octa((0.0, 0.57, 0.62), 0.075, 0.075, 0.12, "flame_out")
    body.octa((0.0, 0.56, 0.61), 0.042, 0.042, 0.08, "flame_in")

    core.finalize(body, mat_pal, col, seed=11, jitter=0.035, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.42)),
        ("Body", "Root", (0.0, 0.0, 0.42), (0.0, -0.02, 0.64)),
        ("Head", "Body", (0.0, -0.04, 0.66), (0.0, -0.05, 0.96)),
        ("Tail1", "Root", (0.0, 0.15, 0.28), (0.0, 0.40, 0.31)),
        ("Tail2", "Tail1", (0.0, 0.40, 0.31), (0.0, 0.56, 0.54)),
        ("Arm.L", "Body", (0.14, -0.02, 0.54), (0.27, -0.12, 0.43)),
        ("Arm.R", "Body", (-0.14, -0.02, 0.54), (-0.27, -0.12, 0.43)),
        ("Leg.L", "Root", (0.12, 0.01, 0.27), (0.14, -0.02, 0.05)),
        ("Leg.R", "Root", (-0.12, 0.01, 0.27), (-0.14, -0.02, 0.05)),
    ]
    arm = core.build_armature_from_spec("Pyrojoe", bones, col)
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
                "Head": [((1, 0, 0), -2 * s), ((0, 0, 1), 4 * c)],
                "Tail1": [((0, 0, 1), 10 * s)],
                "Tail2": [((0, 0, 1), 14 * c), ((1, 0, 0), 6 * s)],
                "Arm.L": [((0, 1, 0), 6 * s)],
                "Arm.R": [((0, 1, 0), -6 * s)],
            },
            (0, 0, 0.015 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 4 * s), ((1, 0, 0), 6)],
                "Head": [((0, 0, 1), -4 * s)],
                "Leg.L": [((1, 0, 0), 26 * s)],
                "Leg.R": [((1, 0, 0), -26 * s)],
                "Arm.L": [((1, 0, 0), -18 * s)],
                "Arm.R": [((1, 0, 0), 18 * s)],
                "Tail1": [((0, 0, 1), 14 * s)],
                "Tail2": [((0, 0, 1), -12 * s)],
            },
            (0, 0, 0.03 * abs(s)),
        )

    def attack(t):
        p = math.sin(math.pi * t)
        lunge = math.sin(math.pi * min(1.0, t * 1.35))
        return (
            {
                "Body": [((1, 0, 0), 22 * lunge)],
                "Head": [((1, 0, 0), -12 * lunge)],
                "Arm.L": [((1, 0, 0), -40 * p), ((0, 0, 1), 22 * p)],
                "Arm.R": [((1, 0, 0), -40 * p), ((0, 0, 1), -22 * p)],
                "Tail1": [((1, 0, 0), -18 * p)],
                "Tail2": [((1, 0, 0), -24 * p)],
            },
            (0, -0.18 * lunge, 0.08 * math.sin(math.pi * t)),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((1, 0, 0), -14 * p), ((0, 0, 1), 10 * math.sin(3 * math.pi * t))],
                "Arm.L": [((0, 1, 0), -25 * p)],
                "Arm.R": [((0, 1, 0), 25 * p)],
            },
            (0, 0.12 * p, 0.03 * p),
        )

    bake_and_finish(
        "pyrojoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.8, walk), ("Attack", 0.9, attack), ("Hit", 0.6, hit)],
        "Root",
        target_z=0.55,
        ortho_scale=1.32,
        face_target=head_c,
    )


# ======================================================================================
# 2. BULBAJOE (Grass) — ~0.90 m quadruped sprout dino with back bulb
# ======================================================================================
def build_bulbajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "teal": "#53b89a",
        "teal_dk": "#2d7d69",
        "spot": "#215c4c",
        "bulb": "#3da34d",
        "bulb_hi": "#68cb5c",
        "bulb_tip": "#a3e65d",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "bulb", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_palette_material("Mat_Bulbajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Bulbajoe_Face")

    head_c = (0.0, -0.25, 0.44)
    head_s = (1.02, 0.92, 0.90)
    head_part, uv_fn = joe_face.build_joe_head_part("Bulbajoe_Head", head_c, head_s, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=2, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff")

    body = core.Part("Bulbajoe_Body")
    add_head_cowl(body, head_c, head_s, "teal", "teal_dk", cowl_extra=0.022, tag="head")
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.12 * side, -0.20, 0.58), (0.16 * side, -0.18, 0.67), 0.045, "teal_dk", segs=5)

    # Broad toad/dino body
    body.tag = "body"
    body.sphere((0.0, 0.08, 0.34), 0.24, 0.30, 0.18, "teal", segs=12, rings=7)
    for ox, oy, oz in ((0.18, 0.06, 0.35), (-0.18, 0.12, 0.33), (0.0, 0.34, 0.32)):
        body.octa((ox, oy, oz), 0.055, 0.055, 0.045, "spot")

    # Onion flower bulb + unfurled leaves on back
    body.tag = "bulb"
    bulb_sec = core.Sec(
        [
            (0.42, 0.11, 0.18, 0.18, 0.18),
            (0.54, 0.12, 0.23, 0.23, 0.23),
            (0.68, 0.12, 0.17, 0.17, 0.17),
            (0.82, 0.12, 0.08, 0.08, 0.08),
            (0.92, 0.12, 0.015, 0.015, 0.015),
        ]
    )
    rings = [bulb_sec.ring(z, 10) for z in bulb_sec.z]
    body.loft(rings, lambda k, i: "bulb_tip" if k >= 3 else ("bulb_hi" if i % 2 == 0 else "bulb"), cap_start="bulb", cap_end="bulb_tip")
    # 4 splayed leafy petals around bulb base
    for ang_deg in (35, 145, 215, 325):
        a = math.radians(ang_deg)
        bx, by = math.cos(a) * 0.16, 0.12 + math.sin(a) * 0.16
        tx, ty = math.cos(a) * 0.33, 0.12 + math.sin(a) * 0.33
        body.cone((bx, by, 0.48), (tx, ty, 0.62), (0.075, 0.032), "bulb_hi", segs=5)

    # 4 sturdy quadruped legs
    leg_coords = [
        ("leg_fl", 0.16, -0.12),
        ("leg_fr", -0.16, -0.12),
        ("leg_bl", 0.17, 0.24),
        ("leg_br", -0.17, 0.24),
    ]
    for tag, lx, ly in leg_coords:
        body.tag = tag
        body.limb(
            [
                ((lx, ly, 0.25), 0.075, 0.078),
                ((lx, ly, 0.12), 0.068, 0.072),
                ((lx, ly - 0.01, 0.02), 0.070, 0.082),
            ],
            "teal_dk",
            segs=8,
            cap_start="teal_dk",
            cap_end="teal_dk",
        )
        for dx in (-0.025, 0.025):
            body.cone((lx + dx, ly - 0.07, 0.022), (lx + dx, ly - 0.11, 0.010), 0.015, "claw", segs=5)

    core.finalize(body, mat_pal, col, seed=22, jitter=0.035, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.08, 0.26), (0.0, 0.08, 0.42)),
        ("Body", "Root", (0.0, 0.08, 0.34), (0.0, -0.12, 0.40)),
        ("Head", "Body", (0.0, -0.16, 0.38), (0.0, -0.25, 0.58)),
        ("Bulb", "Body", (0.0, 0.12, 0.44), (0.0, 0.12, 0.85)),
        ("LegFL", "Root", (0.16, -0.12, 0.24), (0.16, -0.12, 0.02)),
        ("LegFR", "Root", (-0.16, -0.12, 0.24), (-0.16, -0.12, 0.02)),
        ("LegBL", "Root", (0.17, 0.24, 0.24), (0.17, 0.24, 0.02)),
        ("LegBR", "Root", (-0.17, 0.24, 0.24), (-0.17, 0.24, 0.02)),
    ]
    arm = core.build_armature_from_spec("Bulbajoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "bulb": "Bulb",
                "leg_fl": "LegFL",
                "leg_fr": "LegFR",
                "leg_bl": "LegBL",
                "leg_br": "LegBR",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 2.5 * s)],
                "Head": [((1, 0, 0), -3 * s), ((0, 0, 1), 4 * math.cos(2 * math.pi * t))],
                "Bulb": [((1, 0, 0), 5 * s), ((0, 0, 1), 6 * math.cos(2 * math.pi * t))],
            },
            (0, 0, 0.012 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 4 * s)],
                "LegFL": [((1, 0, 0), 22 * s)],
                "LegBR": [((1, 0, 0), 22 * s)],
                "LegFR": [((1, 0, 0), -22 * s)],
                "LegBL": [((1, 0, 0), -22 * s)],
                "Bulb": [((0, 1, 0), -6 * s)],
            },
            (0, 0, 0.02 * abs(s)),
        )

    def attack(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 18 * p)],
                "Head": [((1, 0, 0), -14 * p)],
                "Bulb": [((1, 0, 0), 24 * p)],
            },
            (0, -0.15 * p, 0.05 * p),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -16 * p)],
                "Head": [((1, 0, 0), -12 * p)],
                "Bulb": [((1, 0, 0), -18 * p)],
            },
            (0, 0.10 * p, 0.02 * p),
        )

    bake_and_finish(
        "bulbajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.6, hit)],
        "Root",
        target_z=0.48,
        ortho_scale=1.22,
        face_target=head_c,
    )


# ======================================================================================
# 3. AQUAJOE (Water) — ~0.96 m bipedal aqua turtle
# ======================================================================================
def build_aquajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "aqua": "#5eb6e6",
        "aqua_dk": "#3589be",
        "shell": "#9b552e",
        "shell_hi": "#c06e3e",
        "rim": "#f3eee4",
        "plastron": "#f2dfa6",
    }
    tags = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_palette_material("Mat_Aquajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Aquajoe_Face")

    head_c = (0.0, -0.05, 0.74)
    head_s = (0.98, 0.96, 0.92)
    head_part, uv_fn = joe_face.build_joe_head_part("Aquajoe_Head", head_c, head_s, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=3, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff")

    body = core.Part("Aquajoe_Body")
    add_head_cowl(body, head_c, head_s, "aqua", "aqua_dk", cowl_extra=0.018, tag="head")

    # Torso + cream plastron + domed shell on back
    body.tag = "body"
    body.sphere((0.0, -0.01, 0.40), 0.19, 0.16, 0.21, "plastron", segs=12, rings=6)
    body.sphere((0.0, 0.10, 0.41), 0.22, 0.17, 0.24, "shell", segs=12, rings=7)
    # White equatorial shell rim
    rim_ring_a = core.ellipse_ring(0.0, 0.05, 0.41, 0.225, 0.18, 12)
    rim_ring_b = core.ellipse_ring(0.0, 0.05, 0.44, 0.225, 0.18, 12)
    # Flatten/tilt rim subtly around the shell perimeter
    body.loft(
        [
            [Vector((p.x, p.y + 0.02, p.z - 0.18 * (p.y < 0))) for p in rim_ring_a],
            [Vector((p.x, p.y + 0.02, p.z - 0.18 * (p.y < 0) + 0.04)) for p in rim_ring_b],
        ],
        "rim",
        cap_start="rim",
        cap_end="rim",
    )
    # Shell ridge plate
    body.octa((0.0, 0.24, 0.42), 0.11, 0.06, 0.13, "shell_hi")

    # Flipper arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.18 * side, -0.02, 0.50), 0.058, 0.048),
                ((0.28 * side, -0.08, 0.42), 0.052, 0.036),
                ((0.33 * side, -0.14, 0.36), 0.046, 0.024),
            ],
            "aqua",
            segs=7,
            cap_start="aqua",
            cap_end="aqua_dk",
        )

    # Chunky legs
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.limb(
            [
                ((0.12 * side, -0.01, 0.22), 0.082, 0.082),
                ((0.13 * side, -0.02, 0.10), 0.072, 0.075),
                ((0.13 * side, -0.04, 0.02), 0.072, 0.095),
            ],
            "aqua_dk",
            segs=8,
            cap_start="aqua_dk",
            cap_end="aqua_dk",
        )

    # Curled wave tail
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.14, 0.24), 0.085, 0.085),
            ((0.0, 0.32, 0.25), 0.095, 0.095),
            ((0.0, 0.45, 0.36), 0.115, 0.115),
            ((0.0, 0.42, 0.48), 0.085, 0.085),
            ((0.0, 0.34, 0.49), 0.045, 0.045),
        ],
        "aqua",
        segs=8,
        cap_start="aqua_dk",
        cap_end="aqua",
    )

    core.finalize(body, mat_pal, col, seed=33, jitter=0.035, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.24), (0.0, 0.0, 0.40)),
        ("Body", "Root", (0.0, 0.0, 0.40), (0.0, -0.02, 0.60)),
        ("Head", "Body", (0.0, -0.04, 0.60), (0.0, -0.05, 0.90)),
        ("Tail", "Root", (0.0, 0.14, 0.24), (0.0, 0.44, 0.38)),
        ("Arm.L", "Body", (0.18, -0.02, 0.50), (0.33, -0.14, 0.36)),
        ("Arm.R", "Body", (-0.18, -0.02, 0.50), (-0.33, -0.14, 0.36)),
        ("Leg.L", "Root", (0.12, -0.01, 0.22), (0.13, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.12, -0.01, 0.22), (-0.13, -0.04, 0.02)),
    ]
    arm = core.build_armature_from_spec("Aquajoe", bones, col)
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
        return (
            {
                "Body": [((1, 0, 0), 3 * s)],
                "Head": [((0, 0, 1), 5 * math.cos(2 * math.pi * t))],
                "Tail": [((0, 0, 1), 12 * s)],
                "Arm.L": [((0, 1, 0), 8 * s)],
                "Arm.R": [((0, 1, 0), -8 * s)],
            },
            (0, 0, 0.016 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 6 * s)],
                "Leg.L": [((1, 0, 0), 24 * s)],
                "Leg.R": [((1, 0, 0), -24 * s)],
                "Arm.L": [((1, 0, 0), -18 * s)],
                "Arm.R": [((1, 0, 0), 18 * s)],
                "Tail": [((0, 0, 1), 16 * s)],
            },
            (0, 0, 0.025 * abs(s)),
        )

    def attack(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 20 * p)],
                "Head": [((1, 0, 0), -15 * p)],
                "Arm.L": [((1, 0, 0), -35 * p)],
                "Arm.R": [((1, 0, 0), -35 * p)],
                "Tail": [((1, 0, 0), 25 * p)],
            },
            (0, -0.18 * p, 0.06 * p),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "Head": [((1, 0, 0), -10 * p)],
                "Arm.L": [((0, 1, 0), -25 * p)],
                "Arm.R": [((0, 1, 0), 25 * p)],
            },
            (0, 0.12 * p, 0.02 * p),
        )

    bake_and_finish(
        "aquajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.8, walk), ("Attack", 0.9, attack), ("Hit", 0.6, hit)],
        "Root",
        target_z=0.50,
        ortho_scale=1.26,
        face_target=head_c,
    )


# ======================================================================================
# 4. VOLTAJOE (Electric) — ~0.86 m thunder rodent with lightning tail & red cheeks
# ======================================================================================
def build_voltajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "yellow": "#f6c927",
        "yellow_dk": "#d89e14",
        "cheek": "#e6392e",
        "brown": "#6c3f1d",
        "tip": "#222024",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_palette_material("Mat_Voltajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Voltajoe_Face")

    head_c = (0.0, -0.04, 0.66)
    head_s = (0.94, 0.90, 0.88)
    head_part, uv_fn = joe_face.build_joe_head_part("Voltajoe_Head", head_c, head_s, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=4, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff")

    body = core.Part("Voltajoe_Body")
    add_head_cowl(body, head_c, head_s, "yellow", "yellow_dk", cowl_extra=0.020, tag="head")

    # Iconic red electric cheek pouches right beside Joe's cheeks (clear of eyes/smile)
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.125 * side, -0.10, 0.60), 0.036, 0.028, 0.034, "cheek", segs=8, rings=4)

    # Long yellow ears with dark tips
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        body.cone((0.10 * side, 0.02, 0.80), (0.21 * side, 0.04, 0.96), 0.052, "yellow", segs=6, r_tip=0.032)
        body.cone((0.21 * side, 0.04, 0.96), (0.27 * side, 0.05, 1.06), 0.032, "tip", segs=6)

    # Plump yellow body + brown back stripes
    body.tag = "body"
    body.sphere((0.0, 0.01, 0.34), 0.18, 0.16, 0.21, "yellow", segs=12, rings=6)
    for z in (0.31, 0.40):
        body.box((0.0, 0.145, z), 0.14, 0.04, 0.035, "brown")

    # Stubby arms & feet
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.14 * side, -0.03, 0.42), 0.045, 0.045),
                ((0.20 * side, -0.11, 0.36), 0.036, 0.036),
            ],
            "yellow_dk",
            segs=6,
            cap_start="yellow",
            cap_end="yellow_dk",
        )
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.11 * side, 0.00, 0.14), 0.072, 0.075, 0.085, "yellow_dk", segs=8, rings=5)
        body.box((0.11 * side, -0.06, 0.03), 0.085, 0.15, 0.058, "yellow")

    # Stepped zigzag lightning bolt tail
    body.tag = "tail"
    seg_pts = [
        ((0.0, 0.14, 0.24), (0.04, 0.26, 0.34), 0.030, "brown"),
        ((0.04, 0.26, 0.34), (-0.02, 0.25, 0.44), 0.035, "yellow_dk"),
        ((-0.02, 0.25, 0.44), (0.05, 0.38, 0.56), 0.045, "yellow"),
        ((0.05, 0.38, 0.56), (-0.02, 0.38, 0.66), 0.055, "yellow"),
        ((-0.02, 0.38, 0.66), (0.04, 0.56, 0.84), 0.085, "yellow"),
    ]
    for a, b, rad, col_k in seg_pts:
        c = (Vector(a) + Vector(b)) * 0.5
        d = Vector(b) - Vector(a)
        pitch = math.atan2(d.z, math.hypot(d.x, d.y)) - math.pi / 2
        yaw = math.atan2(-d.x, d.y)
        body.box(c, rad * 0.7, rad * 1.4, d.length, col_k, rot_euler=(pitch, 0.0, yaw))

    core.finalize(body, mat_pal, col, seed=44, jitter=0.035, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.22), (0.0, 0.0, 0.38)),
        ("Body", "Root", (0.0, 0.0, 0.38), (0.0, -0.02, 0.54)),
        ("Head", "Body", (0.0, -0.03, 0.54), (0.0, -0.04, 0.80)),
        ("Ear.L", "Head", (0.10, 0.02, 0.80), (0.27, 0.05, 1.06)),
        ("Ear.R", "Head", (-0.10, 0.02, 0.80), (-0.27, 0.05, 1.06)),
        ("Tail", "Root", (0.0, 0.14, 0.24), (0.02, 0.46, 0.68)),
        ("Arm.L", "Body", (0.14, -0.03, 0.42), (0.20, -0.11, 0.36)),
        ("Arm.R", "Body", (-0.14, -0.03, 0.42), (-0.20, -0.11, 0.36)),
        ("Leg.L", "Root", (0.11, 0.0, 0.16), (0.11, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.11, 0.0, 0.16), (-0.11, -0.04, 0.02)),
    ]
    arm = core.build_armature_from_spec("Voltajoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "ear_l": "Ear.L",
                "ear_r": "Ear.R",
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
                "Body": [((1, 0, 0), 3 * s)],
                "Head": [((0, 0, 1), 6 * c)],
                "Ear.L": [((0, 1, 0), 10 * s)],
                "Ear.R": [((0, 1, 0), -10 * s)],
                "Tail": [((0, 1, 0), 14 * s)],
            },
            (0, 0, 0.018 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        hop = abs(math.sin(2 * math.pi * t))
        return (
            {
                "Body": [((1, 0, 0), 10 * hop)],
                "Leg.L": [((1, 0, 0), 28 * s)],
                "Leg.R": [((1, 0, 0), -28 * s)],
                "Ear.L": [((1, 0, 0), -12 * hop)],
                "Ear.R": [((1, 0, 0), -12 * hop)],
                "Tail": [((0, 1, 0), 18 * s)],
            },
            (0, 0, 0.06 * hop),
        )

    def attack(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 22 * p)],
                "Head": [((1, 0, 0), -12 * p)],
                "Ear.L": [((1, 0, 0), -25 * p)],
                "Ear.R": [((1, 0, 0), -25 * p)],
                "Tail": [((0, 0, 1), 32 * math.sin(4 * math.pi * t))],
            },
            (0, -0.22 * p, 0.14 * p),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Ear.L": [((0, 1, 0), 30 * p)],
                "Ear.R": [((0, 1, 0), -30 * p)],
            },
            (0, 0.12 * p, 0.03 * p),
        )

    bake_and_finish(
        "voltajoe",
        col,
        arm,
        [("Idle", 2.0, idle), ("Walk", 0.7, walk), ("Attack", 0.85, attack), ("Hit", 0.6, hit)],
        "Root",
        target_z=0.52,
        ortho_scale=1.24,
        face_target=head_c,
    )


# ======================================================================================
# 5. BOULDAJOE (Rock) — ~1.18 m floating granite golem with amber quartz crystals
# ======================================================================================
def build_bouldajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "stone": "#727883",
        "stone_hi": "#939aa6",
        "stone_dk": "#4b515b",
        "crystal": "#f59e0b",
        "crystal_hi": "#fcd34d",
    }
    tags = ["root", "body", "head", "arm_l", "arm_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_palette_material("Mat_Bouldajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Bouldajoe_Face")

    # Joe's face sits proudly on the front cliff-face of the boulder!
    head_c = (0.0, -0.16, 0.64)
    head_s = (1.10, 0.78, 1.05)
    head_part, uv_fn = joe_face.build_joe_head_part("Bouldajoe_Face", head_c, head_s, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=5, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff")

    body = core.Part("Bouldajoe_Body")
    # Craggy faceted granite torso wrapping behind and around Joe's face
    body.tag = "body"
    boulder_sec = core.Sec(
        [
            (0.24, 0.06, 0.22, 0.20, 0.22),
            (0.38, 0.05, 0.34, 0.28, 0.32),
            (0.56, 0.06, 0.40, 0.28, 0.36),
            (0.76, 0.08, 0.36, 0.26, 0.34),
            (0.92, 0.08, 0.24, 0.18, 0.24),
        ],
        pf=0.65,
        pb=0.75,
    )
    rings = [boulder_sec.ring(z, 10) for z in boulder_sec.z]
    body.loft(
        rings,
        lambda k, i: "stone_hi" if (k + i) % 3 == 0 else ("stone_dk" if (k + i) % 3 == 2 else "stone"),
        cap_start="stone_dk",
        cap_end="stone_hi",
    )

    # Crown & shoulder amber quartz crystal spikes
    crystals = [
        ((0.0, 0.06, 0.90), (0.0, 0.08, 1.18), 0.075, "crystal_hi"),
        ((0.16, 0.10, 0.86), (0.28, 0.14, 1.12), 0.060, "crystal"),
        ((-0.16, 0.10, 0.86), (-0.28, 0.14, 1.12), 0.060, "crystal"),
        ((0.28, 0.08, 0.72), (0.42, 0.12, 0.92), 0.055, "crystal_hi"),
        ((-0.28, 0.08, 0.72), (-0.42, 0.12, 0.92), 0.055, "crystal_hi"),
    ]
    for base, tip, r, pk in crystals:
        body.cone(base, tip, r, pk, segs=5)

    # Hovering/hinged boulder arms & craggy fists
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.octa((0.46 * side, -0.02, 0.58), 0.11, 0.11, 0.12, "stone")
        body.box((0.52 * side, -0.10, 0.38), 0.18, 0.20, 0.18, "stone_hi", rot_euler=(0.15, 0.1 * side, 0.2 * side))
        body.cone((0.55 * side, -0.12, 0.46), (0.63 * side, -0.10, 0.58), 0.042, "crystal", segs=5)

    # Ground shadow stone pedestals/pebbles hovering under core (kept above z=0)
    body.tag = "root"
    for ox, oy, r in ((0.14, -0.06, 0.07), (-0.15, 0.04, 0.065), (0.02, 0.14, 0.06)):
        body.octa((ox, oy, 0.07), r, r, 0.065, "stone_dk")

    core.finalize(body, mat_pal, col, seed=55, jitter=0.045, shade_min=0.70)

    bones = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, 0.34)),
        ("Body", "Root", (0.0, 0.04, 0.34), (0.0, 0.04, 0.88)),
        ("Head", "Body", (0.0, -0.16, 0.56), (0.0, -0.16, 0.76)),
        ("Arm.L", "Body", (0.44, -0.02, 0.58), (0.54, -0.10, 0.36)),
        ("Arm.R", "Body", (-0.44, -0.02, 0.58), (-0.54, -0.10, 0.36)),
    ]
    arm = core.build_armature_from_spec("Bouldajoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict({"root": "Root", "body": "Body", "head": "Head", "arm_l": "Arm.L", "arm_r": "Arm.R"}),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((0, 0, 1), 3 * c)],
                "Arm.L": [((1, 0, 0), 8 * s)],
                "Arm.R": [((1, 0, 0), -8 * s)],
            },
            (0, 0, 0.045 * s + 0.045),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 10), ((0, 1, 0), 5 * s)],
                "Arm.L": [((1, 0, 0), -20 * s)],
                "Arm.R": [((1, 0, 0), 20 * s)],
            },
            (0, 0, 0.06 * abs(s) + 0.03),
        )

    def attack(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 18 * p)],
                "Arm.L": [((1, 0, 0), -65 * p), ((0, 0, 1), 22 * p)],
                "Arm.R": [((1, 0, 0), -65 * p), ((0, 0, 1), -22 * p)],
            },
            (0, -0.22 * p, 0.12 * p),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -18 * p)],
                "Arm.L": [((0, 1, 0), -25 * p)],
                "Arm.R": [((0, 1, 0), 25 * p)],
            },
            (0, 0.12 * p, 0.04 * p),
        )

    bake_and_finish(
        "bouldajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.9, walk), ("Attack", 0.95, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.58,
        ortho_scale=1.44,
        face_target=head_c,
        face_ortho=0.62,
    )


# ======================================================================================
# 6. AEROJOE (Flying) — ~1.12 m sky owl/hawk with articulated wings
# ======================================================================================
def build_aerojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "cobalt": "#3a66d6",
        "cobalt_dk": "#23429a",
        "sky": "#74a8ff",
        "cream": "#f4ede0",
        "gold": "#f2b705",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_palette_material("Mat_Aerojoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Aerojoe_Face")

    head_c = (0.0, -0.06, 0.84)
    head_s = (0.96, 0.92, 0.92)
    head_part, uv_fn = joe_face.build_joe_head_part("Aerojoe_Head", head_c, head_s, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=6, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff")

    body = core.Part("Aerojoe_Body")
    add_head_cowl(body, head_c, head_s, "cobalt", "sky", cowl_extra=0.022, tag="head")
    # Owl ear-tufts & crest
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.11 * side, -0.02, 0.98), (0.20 * side, 0.04, 1.12), 0.046, "cobalt_dk", segs=5)
        body.cone((0.14 * side, -0.04, 0.96), (0.22 * side, 0.01, 1.07), 0.028, "sky", segs=5)

    # Feathered torso + cream chest
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.28, 0.04, 0.13, 0.12, 0.14),
            (0.42, 0.02, 0.19, 0.17, 0.19),
            (0.56, 0.00, 0.18, 0.16, 0.18),
            (0.68, -0.02, 0.13, 0.12, 0.14),
        ]
    )
    rings = [torso_sec.ring(z, 12) for z in torso_sec.z]
    body.loft(rings, lambda _k, i: "cream" if i in (0, 1, 11) else "cobalt", cap_start="cobalt_dk", cap_end="cobalt")

    # Broad articulated faceted wings
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        wing_pts = [
            Vector((0.16 * side, 0.00, 0.60)),
            Vector((0.40 * side, 0.03, 0.64)),
            Vector((0.68 * side, 0.08, 0.58)),
            Vector((0.76 * side, 0.16, 0.44)),
            Vector((0.52 * side, 0.14, 0.42)),
            Vector((0.22 * side, 0.08, 0.44)),
        ]
        body.plate(wing_pts, Vector((0.0, 0.03, -0.025)), "cobalt", "sky")
        # Layered wingtip feathers overlapping cleanly with main wing
        for i, fy in enumerate((0.52, 0.45)):
            f_pts = [
                Vector(((0.46 - i * 0.14) * side, 0.10, fy)),
                Vector(((0.82 - i * 0.12) * side, 0.16, fy - 0.02)),
                Vector(((0.76 - i * 0.12) * side, 0.20, fy - 0.08)),
                Vector(((0.42 - i * 0.12) * side, 0.14, fy - 0.05)),
            ]
            body.plate(f_pts, Vector((0.0, 0.02, -0.015)), "sky")

    # Fanned tail feathers
    body.tag = "tail"
    for dx, p_key in ((-0.08, "cobalt_dk"), (0.0, "sky"), (0.08, "cobalt_dk")):
        body.box((dx, 0.24, 0.28), 0.075, 0.22, 0.025, p_key, rot_euler=(-0.35, 0.0, -dx * 2.2))

    # Golden talons grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.limb(
            [
                ((0.10 * side, 0.00, 0.30), 0.052, 0.052),
                ((0.11 * side, -0.02, 0.14), 0.036, 0.036),
                ((0.11 * side, -0.02, 0.03), 0.028, 0.035),
            ],
            "gold",
            segs=6,
            cap_start="cobalt_dk",
            cap_end="gold",
        )
        for dx in (-0.028, 0.0, 0.028):
            body.cone((0.11 * side + dx, -0.04, 0.022), (0.11 * side + dx, -0.10, 0.006), 0.014, "gold", segs=5)

    core.finalize(body, mat_pal, col, seed=66, jitter=0.035, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.30), (0.0, 0.0, 0.45)),
        ("Body", "Root", (0.0, 0.0, 0.45), (0.0, -0.02, 0.68)),
        ("Head", "Body", (0.0, -0.04, 0.68), (0.0, -0.06, 0.98)),
        ("Wing.L", "Body", (0.16, 0.02, 0.58), (0.68, 0.08, 0.56)),
        ("Wing.R", "Body", (-0.16, 0.02, 0.58), (-0.68, 0.08, 0.56)),
        ("Tail", "Root", (0.0, 0.14, 0.32), (0.0, 0.34, 0.24)),
        ("Leg.L", "Root", (0.10, 0.0, 0.30), (0.11, -0.02, 0.03)),
        ("Leg.R", "Root", (-0.10, 0.0, 0.30), (-0.11, -0.02, 0.03)),
    ]
    arm = core.build_armature_from_spec("Aerojoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "wing_l": "Wing.L",
                "wing_r": "Wing.R",
                "tail": "Tail",
                "leg_l": "Leg.L",
                "leg_r": "Leg.R",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 3 * s)],
                "Head": [((0, 0, 1), 6 * math.cos(2 * math.pi * t))],
                "Wing.L": [((0, 1, 0), 16 * s)],
                "Wing.R": [((0, 1, 0), -16 * s)],
                "Tail": [((1, 0, 0), 8 * s)],
            },
            (0, 0, 0.02 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        flap = math.sin(4 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 14)],
                "Wing.L": [((0, 1, 0), 34 * flap)],
                "Wing.R": [((0, 1, 0), -34 * flap)],
                "Leg.L": [((1, 0, 0), 22 * s)],
                "Leg.R": [((1, 0, 0), -22 * s)],
                "Tail": [((1, 0, 0), 12 * flap)],
            },
            (0, 0, 0.08 + 0.04 * flap),
        )

    def attack(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 28 * p)],
                "Head": [((1, 0, 0), -16 * p)],
                "Wing.L": [((0, 1, 0), -42 * p), ((0, 0, 1), 24 * p)],
                "Wing.R": [((0, 1, 0), 42 * p), ((0, 0, 1), -24 * p)],
            },
            (0, -0.24 * p, 0.16 * p),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Wing.L": [((0, 1, 0), 38 * p)],
                "Wing.R": [((0, 1, 0), -38 * p)],
            },
            (0, 0.14 * p, 0.04 * p),
        )

    bake_and_finish(
        "aerojoe",
        col,
        arm,
        [("Idle", 2.2, idle), ("Walk", 0.75, walk), ("Attack", 0.9, attack), ("Hit", 0.6, hit)],
        "Root",
        target_z=0.58,
        ortho_scale=1.60,
        face_target=head_c,
    )


def main():
    build_pyrojoe()
    build_bulbajoe()
    build_aquajoe()
    build_voltajoe()
    build_bouldajoe()
    build_aerojoe()
    print("All 6 Joe-faced creatures built successfully.")


if __name__ == "__main__":
    main()
