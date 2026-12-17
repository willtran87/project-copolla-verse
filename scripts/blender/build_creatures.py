"""Build and export all 6 rigged, animated Joe-faced collectible creatures in Blender 5.1.

Creatures:
  - pyrojoe   (Fire)     ~1.05 m bipedal flame lizard
  - bulbajoe  (Grass)    ~0.90 m quadruped sprout dino with back bulb
  - aquajoe   (Water)    ~0.96 m bipedal aqua turtle with shell & wave tail
  - voltajoe  (Electric) ~0.86 m thunder rodent with lightning tail & red cheeks
  - bouldajoe (Rock)     ~0.74 m hovering faceted granite boulder golem with muscular stone fists
  - aerojoe   (Flying)   ~1.12 m plump tan-brown & cream songbird with 3-feather crest and rounded wings

Every creature wears Joe's exact face via `joe_face.py` and exports 4 NLA clips in order:
  Idle, Walk, Attack, Hit.
"""

from __future__ import annotations

import math
import os
import sys

import bpy
from mathutils import Euler, Vector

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


def _add_arched_paw(
    part: core.Part,
    cx: float,
    cy: float,
    z0: float,
    w: float,
    l: float,
    h: float,
    pal_paw: str,
    pal_claw: str | None = None,
    claw_count: int = 3,
    claw_len: float = 0.045,
    claw_r: float = 0.014,
    toe_pal: str | None = None,
):
    """Build a beveled elliptical lofted paw/foot grounded at z0 with rounded toes & tapered claws."""
    rx, ry = w * 0.5, l * 0.5
    r0 = core.ellipse_ring(cx, cy, z0, rx * 0.88, ry * 0.90, 10)
    r1 = core.ellipse_ring(cx, cy - ry * 0.04, z0 + h * 0.38, rx * 1.02, ry * 1.02, 10)
    r2 = core.ellipse_ring(cx, cy - ry * 0.02, z0 + h * 0.78, rx * 0.84, ry * 0.82, 10)
    r3 = core.ellipse_ring(cx, cy + ry * 0.04, z0 + h, rx * 0.56, ry * 0.54, 10)
    part.loft([r0, r1, r2, r3], pal_paw, cap_start=pal_paw, cap_end=pal_paw)

    if claw_count > 0:
        span = w * 0.62
        for i in range(claw_count):
            frac = 0.0 if claw_count == 1 else -0.5 + i / (claw_count - 1)
            dx = frac * span
            yaw = frac * 0.38
            toe_y = cy - ry * 0.86 + abs(frac) * ry * 0.24
            part.sphere((cx + dx, toe_y, z0 + h * 0.34), rx * 0.28, ry * 0.26, h * 0.34, toe_pal or pal_paw, segs=6, rings=4)
            if pal_claw:
                base = (cx + dx, toe_y - ry * 0.14, z0 + h * 0.32)
                tip = (cx + dx + math.sin(yaw) * claw_len * 0.45, toe_y - ry * 0.14 - math.cos(yaw) * claw_len, z0 + 0.006)
                part.cone(base, tip, claw_r, pal_claw, segs=5)


def _add_curved_blade(
    part: core.Part,
    base: Vector,
    mid: Vector,
    tip: Vector,
    width_base: float,
    width_mid: float,
    thick: float,
    pal_top: str,
    pal_bot: str | None = None,
    up_hint: Vector = Vector((0, 0, 1)),
):
    """Build a sculpted 3-station cambered leaf, petal, or feather blade with tapered tip."""
    pal_bot = pal_bot or pal_top
    b, m, t = Vector(base), Vector(mid), Vector(tip)
    pts = [b, b.lerp(m, 0.55), m, m.lerp(t, 0.55), t]
    widths = [width_base, (width_base + width_mid) * 0.55, width_mid, width_mid * 0.52, 0.008]
    thicks = [thick, thick * 0.92, thick * 0.78, thick * 0.48, 0.004]
    rings = []
    for i, p in enumerate(pts):
        tan = pts[min(i + 1, 4)] - pts[max(i - 1, 0)]
        u, v = core.ortho_frame(tan, up_hint)
        hw, ht = widths[i] * 0.5, thicks[i] * 0.5
        rings.append([p + u * hw, p + v * ht, p - u * hw, p - v * (ht * 0.75)])
    part.loft(rings, lambda _k, idx: pal_top if idx in (0, 1) else pal_bot, cap_start=pal_bot, cap_end=pal_top)


def _add_beveled_bolt(part: core.Part, seg_pts):
    """Build a beveled 6-sided prism lightning bolt chain with chamfered edges."""
    for a, b, rad, col_k in seg_pts:
        va, vb = Vector(a), Vector(b)
        tan = vb - va
        u, v = core.ortho_frame(tan, Vector((1, 0, 0)))
        rx, ry = rad * 0.42, rad * 0.85
        profile = [
            (rx, 0.0),
            (rx * 0.45, ry),
            (-rx * 0.45, ry),
            (-rx, 0.0),
            (-rx * 0.45, -ry),
            (rx * 0.45, -ry),
        ]
        ra = [va + u * px + v * py for px, py in profile]
        rb = [vb + u * (px * 1.06) + v * (py * 1.06) for px, py in profile]
        part.loft([ra, rb], col_k, cap_start=col_k, cap_end=col_k)


def _add_layered_flame(part: core.Part, base: Vector, height: float, radius: float, pal_out: str, pal_in: str):
    """Build a multi-layered teardrop flame: glowing yellow inner core cupped seamlessly by outer orange tongues."""
    bx, by, bz = base
    # Bright inner yellow teardrop core protruding cleanly at front & center
    in_sec = core.Sec(
        [
            (bz + height * 0.01, by - radius * 0.10, radius * 0.42, radius * 0.42, radius * 0.42),
            (bz + height * 0.24, by - radius * 0.12, radius * 0.58, radius * 0.58, radius * 0.54),
            (bz + height * 0.52, by - radius * 0.09, radius * 0.36, radius * 0.36, radius * 0.34),
            (bz + height * 0.74, by - radius * 0.04, radius * 0.14, radius * 0.14, radius * 0.14),
        ]
    )
    in_rings = [[Vector((p.x + bx, p.y, p.z)) for p in in_sec.ring(z, 8)] for z in in_sec.z]
    in_vr = part.loft(in_rings, pal_in, cap_start=pal_in)
    part.fan(in_vr[-1], Vector((bx, by - radius * 0.02, bz + height * 0.82)), pal_in)

    # Outer orange sculpted flame tongues cupping the base, back, and sides into a swirling peak
    tongue_specs = [
        (0.0, 1.00, 0.72),
        (0.58, 0.86, 0.64),
        (-0.58, 0.86, 0.64),
        (1.15, 0.68, 0.54),
        (-1.15, 0.68, 0.54),
    ]
    for ang, h_mul, w_mul in tongue_specs:
        sx = math.sin(ang)
        cy = math.cos(ang)
        b_pt = Vector((bx + sx * radius * 0.28, by + cy * radius * 0.16, bz + height * 0.02))
        m_pt = Vector((bx + sx * radius * 0.66, by + cy * radius * 0.44, bz + height * 0.44 * h_mul))
        t_pt = Vector((bx + sx * radius * 0.20, by + cy * radius * 0.10, bz + height * h_mul))
        _add_curved_blade(
            part,
            b_pt,
            m_pt,
            t_pt,
            radius * w_mul,
            radius * w_mul * 1.15,
            radius * 0.28,
            pal_out,
            pal_out,
            up_hint=Vector((0, -1, 0)),
        )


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
        "cream_sh": "#dfbf86",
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
    # Hood & swept dino brow-horns + fiery crown ridge framing Joe's unobstructed face
    add_head_cowl(body, head_c, head_s, "orange", "orange_hi", cowl_extra=0.020, tag="head")
    body.tag = "head"
    for side in (1, -1):
        body.limb(
            [
                ((0.095 * side, 0.03, 0.95), 0.038, 0.036),
                ((0.140 * side, 0.08, 1.03), 0.024, 0.024),
                ((0.175 * side, 0.13, 1.09), 0.008, 0.008),
            ],
            "orange_dk",
            segs=7,
            cap_start="orange",
            cap_end="orange_dk",
        )
    _add_curved_blade(
        body,
        Vector((0.0, 0.04, 0.98)),
        Vector((0.0, 0.11, 1.06)),
        Vector((0.0, 0.17, 1.13)),
        0.055,
        0.048,
        0.030,
        "flame_out",
        "orange_dk",
        up_hint=Vector((0, -1, 0)),
    )

    # Contoured segs=14 bipedal dino body with cream belly ridge & dorsal spine bumps
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.21, 0.03, 0.16, 0.15, 0.17),
            (0.31, 0.02, 0.21, 0.19, 0.21),
            (0.42, 0.01, 0.20, 0.18, 0.20),
            (0.52, 0.00, 0.16, 0.14, 0.17),
            (0.60, -0.02, 0.12, 0.11, 0.13),
            (0.67, -0.03, 0.095, 0.085, 0.10),
        ],
        pf=0.88,
        pb=1.0,
    )
    rings = [torso_sec.ring(z, 14) for z in torso_sec.z]

    def pyro_torso_pal(k: int, i: int) -> str:
        if i in (0, 1, 13):
            return "cream_sh" if k in (1, 3) else "cream"
        return "orange_dk" if i in (6, 7, 8) else "orange"

    body.loft(rings, pyro_torso_pal, cap_start="orange_dk", cap_end="orange")
    for z in (0.34, 0.45, 0.55):
        body.cone((0.0, 0.16, z), (0.0, 0.24, z + 0.03), 0.026, "orange_dk", segs=5)

    # Bent thighs -> knees -> tapered calves/ankles -> sculpted arched 3-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.limb(
            [
                ((0.115 * side, 0.01, 0.27), 0.088, 0.098),
                ((0.138 * side, -0.042, 0.16), 0.068, 0.074),
                ((0.140 * side, 0.010, 0.088), 0.056, 0.062),
                ((0.140 * side, -0.016, 0.038), 0.052, 0.060),
            ],
            "orange_dk",
            segs=10,
            cap_start="orange_dk",
            cap_end="orange",
        )
        _add_arched_paw(
            body,
            0.140 * side,
            -0.054,
            0.0,
            0.115,
            0.155,
            0.062,
            "orange",
            "claw",
            claw_count=3,
            claw_len=0.048,
            claw_r=0.014,
            toe_pal="orange_hi",
        )

    # Articulated bent clawed arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.145 * side, -0.02, 0.54), 0.054, 0.054),
                ((0.225 * side, -0.04, 0.48), 0.044, 0.044),
                ((0.275 * side, -0.13, 0.43), 0.038, 0.036),
            ],
            "orange",
            segs=8,
            cap_start="orange",
            cap_end="orange_hi",
        )
        body.sphere((0.282 * side, -0.142, 0.425), 0.036, 0.038, 0.032, "orange_hi", segs=7, rings=4)
        for dx, dz in ((-0.018, 0.008), (0.0, -0.004), (0.018, 0.008)):
            body.cone(
                (0.282 * side + dx, -0.165, 0.425 + dz),
                (0.305 * side + dx * 1.2, -0.210, 0.405 + dz),
                0.012,
                "claw",
                segs=5,
            )

    # Curved S-tapered tail + multi-layered outer orange / inner yellow glowing teardrop flame
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.14, 0.29), 0.098, 0.098),
            ((0.0, 0.24, 0.25), 0.080, 0.080),
            ((0.0, 0.34, 0.26), 0.066, 0.066),
            ((0.0, 0.43, 0.32), 0.054, 0.054),
        ],
        "orange",
        segs=10,
        cap_start="orange_dk",
        cap_end="orange",
    )
    body.tag = "tail2"
    body.tail(
        [
            ((0.0, 0.42, 0.31), 0.054, 0.054),
            ((0.0, 0.51, 0.40), 0.042, 0.042),
            ((0.0, 0.56, 0.49), 0.032, 0.032),
            ((0.0, 0.57, 0.56), 0.024, 0.024),
        ],
        "orange_hi",
        segs=10,
        cap_start="orange",
        cap_end="flame_out",
    )
    _add_layered_flame(body, Vector((0.0, 0.57, 0.55)), height=0.22, radius=0.095, pal_out="flame_out", pal_in="flame_in")

    core.finalize(body, mat_pal, col, seed=11, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.42)),
        ("Body", "Root", (0.0, 0.0, 0.42), (0.0, -0.02, 0.64)),
        ("Head", "Body", (0.0, -0.04, 0.66), (0.0, -0.05, 0.96)),
        ("Tail1", "Root", (0.0, 0.14, 0.29), (0.0, 0.43, 0.32)),
        ("Tail2", "Tail1", (0.0, 0.43, 0.32), (0.0, 0.57, 0.56)),
        ("Arm.L", "Body", (0.145, -0.02, 0.54), (0.282, -0.14, 0.425)),
        ("Arm.R", "Body", (-0.145, -0.02, 0.54), (-0.282, -0.14, 0.425)),
        ("Leg.L", "Root", (0.115, 0.01, 0.27), (0.14, -0.02, 0.04)),
        ("Leg.R", "Root", (-0.115, 0.01, 0.27), (-0.14, -0.02, 0.04)),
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
        s2 = math.sin(2 * math.pi * t - 0.65)
        return (
            {
                "Body": [((1, 0, 0), 3.5 * s)],
                "Head": [((1, 0, 0), -2.5 * s), ((0, 0, 1), 5 * c)],
                "Tail1": [((0, 0, 1), 12 * s), ((1, 0, 0), 4 * c)],
                "Tail2": [((0, 0, 1), 18 * s2), ((1, 0, 0), 8 * s)],
                "Arm.L": [((0, 1, 0), 8 * s), ((1, 0, 0), -4 * c)],
                "Arm.R": [((0, 1, 0), -8 * s), ((1, 0, 0), -4 * c)],
            },
            (0, 0, 0.016 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 5 * s), ((1, 0, 0), 8)],
                "Head": [((0, 0, 1), -5 * s), ((1, 0, 0), -4)],
                "Leg.L": [((1, 0, 0), 28 * s)],
                "Leg.R": [((1, 0, 0), -28 * s)],
                "Arm.L": [((1, 0, 0), -22 * s), ((0, 0, 1), 6 * c)],
                "Arm.R": [((1, 0, 0), 22 * s), ((0, 0, 1), 6 * c)],
                "Tail1": [((0, 0, 1), 16 * s)],
                "Tail2": [((0, 0, 1), -18 * c)],
            },
            (0, 0, 0.032 * abs(s)),
        )

    def attack(t):
        # Anticipation crouch/coil -> fiery claw & tail-whip lunge -> follow-through
        if t < 0.25:
            w = math.sin(math.pi * 0.5 * (t / 0.25))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w)],
                    "Head": [((1, 0, 0), 8 * w)],
                    "Arm.L": [((1, 0, 0), 18 * w), ((0, 1, 0), -18 * w)],
                    "Arm.R": [((1, 0, 0), 18 * w), ((0, 1, 0), 18 * w)],
                    "Tail1": [((0, 0, 1), -22 * w)],
                    "Tail2": [((0, 0, 1), -18 * w)],
                },
                (0, 0.06 * w, -0.02 * w),
            )
        u = (t - 0.25) / 0.75
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 26 * p)],
                "Head": [((1, 0, 0), 8 * blend - 14 * p)],
                "Arm.L": [((1, 0, 0), 18 * blend - 48 * p), ((0, 0, 1), 26 * p)],
                "Arm.R": [((1, 0, 0), 18 * blend - 48 * p), ((0, 0, 1), -26 * p)],
                "Tail1": [((0, 0, 1), -22 * blend + 32 * p), ((1, 0, 0), -18 * p)],
                "Tail2": [((0, 0, 1), -18 * blend + 38 * p), ((1, 0, 0), -24 * p)],
            },
            (0, -0.20 * p + 0.06 * blend, 0.08 * p - 0.02 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -24 * p)],
                "Head": [((1, 0, 0), -14 * p), ((0, 0, 1), 14 * sh)],
                "Arm.L": [((0, 1, 0), -30 * p)],
                "Arm.R": [((0, 1, 0), 30 * p)],
                "Tail1": [((1, 0, 0), 18 * p)],
                "Tail2": [((1, 0, 0), 24 * p)],
            },
            (0, 0.14 * p, 0.03 * p),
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
        "teal_hi": "#75d4b6",
        "teal_dk": "#2d7d69",
        "spot": "#215c4c",
        "bulb": "#3da34d",
        "bulb_hi": "#68cb5c",
        "bulb_tip": "#a3e65d",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "bulb", "vine_l", "vine_r", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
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

    # Sculpted pointed cat-dino ears framing Joe's unobstructed face
    body.tag = "head"
    for side in (1, -1):
        _add_curved_blade(
            body,
            Vector((0.115 * side, -0.21, 0.56)),
            Vector((0.155 * side, -0.19, 0.635)),
            Vector((0.175 * side, -0.15, 0.695)),
            0.088,
            0.068,
            0.042,
            "teal",
            "teal_dk",
            up_hint=Vector((0, -1, 0)),
        )

    # Sculpted 6-ring segs=14 frog-dino body with darker hide spots
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.18, 0.09, 0.16, 0.22, 0.22),
            (0.24, 0.08, 0.23, 0.29, 0.28),
            (0.32, 0.07, 0.25, 0.31, 0.30),
            (0.40, 0.08, 0.23, 0.28, 0.27),
            (0.46, 0.10, 0.18, 0.22, 0.22),
            (0.50, 0.11, 0.12, 0.14, 0.15),
        ],
        pf=0.92,
        pb=0.96,
    )
    rings = [torso_sec.ring(z, 14) for z in torso_sec.z]
    body.loft(
        rings,
        lambda k, i: "teal_hi" if (k <= 2 and i in (0, 1, 13)) else ("teal_dk" if i in (6, 7, 8) else "teal"),
        cap_start="teal_dk",
        cap_end="teal",
    )
    for ox, oy, oz, rx, ry, rz in (
        (0.225, 0.04, 0.34, 0.042, 0.058, 0.044),
        (-0.220, 0.12, 0.33, 0.042, 0.062, 0.044),
        (0.165, 0.27, 0.31, 0.044, 0.052, 0.040),
        (-0.145, -0.06, 0.32, 0.038, 0.048, 0.036),
    ):
        body.sphere((ox, oy, oz), rx, ry, rz, "spot", segs=7, rings=4)

    # Multi-layered overlapping 5-petal garlic bulb on back with curled leaf tips
    body.tag = "bulb"
    bulb_sec = core.Sec(
        [
            (0.43, 0.12, 0.185, 0.185, 0.185),
            (0.51, 0.12, 0.228, 0.228, 0.228),
            (0.61, 0.12, 0.210, 0.210, 0.210),
            (0.72, 0.12, 0.150, 0.150, 0.150),
            (0.83, 0.12, 0.075, 0.075, 0.075),
            (0.93, 0.12, 0.018, 0.018, 0.018),
        ]
    )
    bulb_rings = [bulb_sec.ring(z, 15) for z in bulb_sec.z]
    body.loft(
        bulb_rings,
        lambda k, i: "bulb_tip" if k >= 4 else ("bulb_hi" if i % 3 == 0 else "bulb"),
        cap_start="bulb",
        cap_end="bulb_tip",
    )
    # Outer 5-petal calyx ring with curled leaf tips
    for i in range(5):
        a = math.radians(i * 72 + 18)
        ca, sa = math.cos(a), math.sin(a)
        _add_curved_blade(
            body,
            Vector((ca * 0.17, 0.12 + sa * 0.17, 0.46)),
            Vector((ca * 0.27, 0.12 + sa * 0.27, 0.57)),
            Vector((ca * 0.32, 0.12 + sa * 0.32, 0.67)),
            0.125,
            0.145,
            0.032,
            "bulb_hi",
            "bulb",
        )
    # Inner overlapping 5-petal curled crown swirling up the garlic bulb
    for i in range(5):
        a = math.radians(i * 72 + 54)
        ca, sa = math.cos(a), math.sin(a)
        _add_curved_blade(
            body,
            Vector((ca * 0.13, 0.12 + sa * 0.13, 0.62)),
            Vector((ca * 0.16, 0.12 + sa * 0.16, 0.77)),
            Vector((ca * 0.12, 0.12 + sa * 0.12, 0.90)),
            0.095,
            0.088,
            0.026,
            "bulb_tip",
            "bulb_hi",
        )

    # Expressive vine whip buds emerging from beneath the bulb collar
    for side, tag in ((1, "vine_l"), (-1, "vine_r")):
        body.tag = tag
        body.limb(
            [
                ((0.15 * side, 0.04, 0.46), 0.024, 0.024),
                ((0.26 * side, -0.02, 0.52), 0.020, 0.020),
                ((0.30 * side, -0.11, 0.60), 0.015, 0.015),
            ],
            "bulb",
            segs=7,
            cap_start="bulb",
            cap_end="bulb_hi",
        )
        _add_curved_blade(
            body,
            Vector((0.30 * side, -0.11, 0.60)),
            Vector((0.28 * side, -0.18, 0.64)),
            Vector((0.23 * side, -0.22, 0.67)),
            0.044,
            0.052,
            0.018,
            "bulb_tip",
            "bulb_hi",
        )

    # Bent articulated 4-legs with rounded toes & 3 ivory claws each
    quad_specs = [
        ("leg_fl", 1, True, 0.16, -0.12),
        ("leg_fr", -1, True, 0.16, -0.12),
        ("leg_bl", 1, False, 0.17, 0.24),
        ("leg_br", -1, False, 0.17, 0.24),
    ]
    for tag, side, is_front, lx_abs, ly in quad_specs:
        body.tag = tag
        x0 = lx_abs * 0.90 * side
        x1 = lx_abs * side
        if is_front:
            pts = [
                ((x0, ly, 0.25), 0.072, 0.078),
                ((x1 * 1.03, ly + 0.040, 0.145), 0.060, 0.066),
                ((x1, ly - 0.012, 0.038), 0.056, 0.062),
            ]
        else:
            pts = [
                ((x0, ly, 0.26), 0.086, 0.094),
                ((x1 * 1.04, ly - 0.048, 0.165), 0.066, 0.072),
                ((x1 * 1.02, ly + 0.036, 0.088), 0.054, 0.060),
                ((x1, ly - 0.012, 0.036), 0.054, 0.060),
            ]
        body.limb(pts, "teal_dk", segs=10, cap_start="teal_dk", cap_end="teal")
        _add_arched_paw(
            body,
            x1,
            ly - 0.042,
            0.0,
            0.105,
            0.125,
            0.052,
            "teal",
            "claw",
            claw_count=3,
            claw_len=0.040,
            claw_r=0.013,
            toe_pal="teal_hi",
        )

    core.finalize(body, mat_pal, col, seed=22, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.08, 0.26), (0.0, 0.08, 0.42)),
        ("Body", "Root", (0.0, 0.08, 0.34), (0.0, -0.12, 0.40)),
        ("Head", "Body", (0.0, -0.16, 0.38), (0.0, -0.25, 0.58)),
        ("Bulb", "Body", (0.0, 0.12, 0.44), (0.0, 0.12, 0.85)),
        ("Vine.L", "Bulb", (0.15, 0.04, 0.46), (0.28, -0.18, 0.64)),
        ("Vine.R", "Bulb", (-0.15, 0.04, 0.46), (-0.28, -0.18, 0.64)),
        ("LegFL", "Root", (0.16, -0.12, 0.25), (0.16, -0.12, 0.02)),
        ("LegFR", "Root", (-0.16, -0.12, 0.25), (-0.16, -0.12, 0.02)),
        ("LegBL", "Root", (0.17, 0.24, 0.26), (0.17, 0.24, 0.02)),
        ("LegBR", "Root", (-0.17, 0.24, 0.26), (-0.17, 0.24, 0.02)),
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
                "vine_l": "Vine.L",
                "vine_r": "Vine.R",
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
                "Head": [((1, 0, 0), -3 * s), ((0, 0, 1), 4.5 * c)],
                "Bulb": [((1, 0, 0), 5 * s), ((0, 0, 1), 6 * c)],
                "Vine.L": [((0, 1, 0), 10 * s), ((1, 0, 0), 8 * c)],
                "Vine.R": [((0, 1, 0), -10 * s), ((1, 0, 0), -8 * c)],
            },
            (0, 0, 0.012 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 4.5 * s)],
                "Head": [((1, 0, 0), 3 * abs(s)), ((0, 0, 1), -3 * s)],
                "LegFL": [((1, 0, 0), 24 * s)],
                "LegBR": [((1, 0, 0), 24 * s)],
                "LegFR": [((1, 0, 0), -24 * s)],
                "LegBL": [((1, 0, 0), -24 * s)],
                "Bulb": [((0, 1, 0), -7 * c)],
                "Vine.L": [((1, 0, 0), 14 * s)],
                "Vine.R": [((1, 0, 0), -14 * s)],
            },
            (0, 0, 0.022 * abs(s)),
        )

    def attack(t):
        # Anticipation crouch -> explosive Vine Whip + headbutt lunge -> settle
        if t < 0.25:
            w = math.sin(math.pi * 0.5 * (t / 0.25))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w)],
                    "Head": [((1, 0, 0), 8 * w)],
                    "Bulb": [((1, 0, 0), -18 * w)],
                    "Vine.L": [((1, 0, 0), 24 * w), ((0, 0, 1), 22 * w)],
                    "Vine.R": [((1, 0, 0), 24 * w), ((0, 0, 1), -22 * w)],
                },
                (0, 0.06 * w, -0.02 * w),
            )
        u = (t - 0.25) / 0.75
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 22 * p)],
                "Head": [((1, 0, 0), 8 * blend - 16 * p)],
                "Bulb": [((1, 0, 0), -18 * blend + 28 * p)],
                "Vine.L": [((1, 0, 0), 24 * blend - 58 * p), ((0, 0, 1), 22 * blend - 18 * p)],
                "Vine.R": [((1, 0, 0), 24 * blend - 58 * p), ((0, 0, 1), -22 * blend + 18 * p)],
            },
            (0, -0.17 * p + 0.06 * blend, 0.05 * p - 0.02 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((1, 0, 0), -14 * p), ((0, 0, 1), 10 * sh)],
                "Bulb": [((1, 0, 0), -22 * p)],
                "Vine.L": [((0, 1, 0), 28 * p)],
                "Vine.R": [((0, 1, 0), -28 * p)],
            },
            (0, 0.12 * p, 0.025 * p),
        )

    bake_and_finish(
        "bulbajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.6, hit)],
        "Root",
        target_z=0.48,
        ortho_scale=1.24,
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
        "plastron_dk": "#d4bc7e",
        "foam": "#ffffff",
        "claw": "#f5f1e6",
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

    # Contoured cream plastron with horizontal plates
    body.tag = "body"
    plas_sec = core.Sec(
        [
            (0.21, -0.01, 0.14, 0.13, 0.13),
            (0.29, -0.02, 0.19, 0.16, 0.15),
            (0.40, -0.02, 0.20, 0.17, 0.16),
            (0.51, -0.02, 0.18, 0.15, 0.15),
            (0.60, -0.03, 0.13, 0.11, 0.12),
        ],
        pf=0.92,
        pb=0.96,
    )
    body.loft(
        [plas_sec.ring(z, 14) for z in plas_sec.z],
        lambda k, i: "plastron_dk" if (k in (1, 3) and i in (0, 1, 2, 12, 13)) else "plastron",
        cap_start="plastron_dk",
        cap_end="plastron",
    )

    # Sculpted turtle carapace + beveled white rim + hexagonal dorsal scutes
    body.sphere((0.0, 0.105, 0.41), 0.225, 0.175, 0.245, "shell", segs=14, rings=7)
    rim_in = core.ellipse_ring(0.0, 0.055, 0.40, 0.208, 0.162, 14)
    rim_out = core.ellipse_ring(0.0, 0.055, 0.415, 0.236, 0.190, 14)
    rim_top = core.ellipse_ring(0.0, 0.055, 0.448, 0.228, 0.182, 14)
    body.loft(
        [
            [Vector((p.x, p.y + 0.02, p.z - 0.17 * (p.y < 0))) for p in rim_in],
            [Vector((p.x, p.y + 0.02, p.z - 0.17 * (p.y < 0))) for p in rim_out],
            [Vector((p.x, p.y + 0.02, p.z - 0.17 * (p.y < 0))) for p in rim_top],
        ],
        "rim",
        cap_start="rim",
        cap_end="rim",
    )
    scute_specs = [
        ((0.0, 0.235, 0.525), 0.082, 0.072, (-0.36, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.270, 0.410), 0.095, 0.085, (0.0, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.235, 0.295), 0.082, 0.072, (0.36, 0.0, 0.0), "shell_hi"),
        ((0.125, 0.215, 0.465), 0.068, 0.062, (-0.22, 0.0, 0.52), "shell"),
        ((-0.125, 0.215, 0.465), 0.068, 0.062, (-0.22, 0.0, -0.52), "shell"),
        ((0.125, 0.215, 0.345), 0.068, 0.062, (0.22, 0.0, 0.52), "shell"),
        ((-0.125, 0.215, 0.345), 0.068, 0.062, (0.22, 0.0, -0.52), "shell"),
    ]
    for c_pt, rx, rz, rot_e, pk in scute_specs:
        c_vec = Vector(c_pt)
        rot_m = Euler(rot_e, "XYZ").to_matrix()
        hex_outer = [
            c_vec + rot_m @ Vector((rx * math.cos(a), 0.0, rz * math.sin(a)))
            for a in (math.pi / 6 + k * math.pi / 3 for k in range(6))
        ]
        body.plate(hex_outer, rot_m @ Vector((0.0, 0.024, 0.0)), pk, "shell")

    # Bent clawed flipper-arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.18 * side, -0.02, 0.50), 0.058, 0.048),
                ((0.26 * side, -0.04, 0.43), 0.050, 0.038),
                ((0.33 * side, -0.14, 0.36), 0.044, 0.026),
            ],
            "aqua",
            segs=8,
            cap_start="aqua",
            cap_end="aqua_dk",
        )
        for dx, dz in ((-0.018, 0.006), (0.0, -0.003), (0.018, 0.006)):
            body.cone((0.33 * side + dx, -0.16, 0.36 + dz), (0.35 * side + dx, -0.20, 0.34 + dz), 0.011, "claw", segs=5)

    # Bent clawed legs grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.limb(
            [
                ((0.12 * side, -0.01, 0.24), 0.084, 0.086),
                ((0.13 * side, -0.045, 0.14), 0.068, 0.072),
                ((0.13 * side, 0.005, 0.08), 0.060, 0.066),
                ((0.13 * side, -0.018, 0.034), 0.058, 0.068),
            ],
            "aqua_dk",
            segs=10,
            cap_start="aqua_dk",
            cap_end="aqua",
        )
        _add_arched_paw(
            body,
            0.13 * side,
            -0.056,
            0.0,
            0.125,
            0.160,
            0.062,
            "aqua",
            "claw",
            claw_count=3,
            claw_len=0.042,
            claw_r=0.013,
            toe_pal="aqua_dk",
        )

    # Multi-ring swirled wave tail with curled foam tip
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.14, 0.24), 0.084, 0.084),
            ((0.0, 0.26, 0.23), 0.092, 0.092),
            ((0.0, 0.38, 0.28), 0.108, 0.108),
            ((0.0, 0.46, 0.38), 0.102, 0.102),
            ((0.0, 0.44, 0.48), 0.076, 0.076),
            ((0.0, 0.36, 0.51), 0.048, 0.048),
            ((0.0, 0.31, 0.46), 0.024, 0.024),
        ],
        "aqua",
        segs=10,
        cap_start="aqua_dk",
        cap_end="foam",
    )
    _add_curved_blade(
        body,
        Vector((0.0, 0.34, 0.31)),
        Vector((0.0, 0.49, 0.41)),
        Vector((0.0, 0.42, 0.54)),
        0.042,
        0.052,
        0.022,
        "foam",
        "aqua_dk",
        up_hint=Vector((1, 0, 0)),
    )
    body.sphere((0.0, 0.31, 0.455), 0.036, 0.036, 0.032, "foam", segs=8, rings=5)
    body.sphere((0.0, 0.36, 0.525), 0.024, 0.024, 0.022, "rim", segs=6, rings=4)

    core.finalize(body, mat_pal, col, seed=33, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.24), (0.0, 0.0, 0.40)),
        ("Body", "Root", (0.0, 0.0, 0.40), (0.0, -0.02, 0.60)),
        ("Head", "Body", (0.0, -0.04, 0.60), (0.0, -0.05, 0.90)),
        ("Tail", "Root", (0.0, 0.14, 0.24), (0.0, 0.44, 0.38)),
        ("Arm.L", "Body", (0.18, -0.02, 0.50), (0.33, -0.14, 0.36)),
        ("Arm.R", "Body", (-0.18, -0.02, 0.50), (-0.33, -0.14, 0.36)),
        ("Leg.L", "Root", (0.12, -0.01, 0.24), (0.13, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.12, -0.01, 0.24), (-0.13, -0.04, 0.02)),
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
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 3 * s)],
                "Head": [((0, 0, 1), 5 * c), ((1, 0, 0), -2 * s)],
                "Tail": [((0, 0, 1), 14 * s), ((1, 0, 0), 5 * c)],
                "Arm.L": [((0, 1, 0), 10 * s)],
                "Arm.R": [((0, 1, 0), -10 * s)],
            },
            (0, 0, 0.016 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 6.5 * s), ((1, 0, 0), 5)],
                "Head": [((0, 0, 1), -4 * s)],
                "Leg.L": [((1, 0, 0), 26 * s)],
                "Leg.R": [((1, 0, 0), -26 * s)],
                "Arm.L": [((1, 0, 0), -20 * s), ((0, 1, 0), 8 * c)],
                "Arm.R": [((1, 0, 0), 20 * s), ((0, 1, 0), -8 * c)],
                "Tail": [((0, 0, 1), 18 * s)],
            },
            (0, 0, 0.026 * abs(s)),
        )

    def attack(t):
        # Anticipation shell-tuck -> forward aqua-bash lunge + tail whip -> recovery
        if t < 0.24:
            w = math.sin(math.pi * 0.5 * (t / 0.24))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Head": [((1, 0, 0), 10 * w)],
                    "Arm.L": [((0, 1, 0), -26 * w)],
                    "Arm.R": [((0, 1, 0), 26 * w)],
                    "Tail": [((1, 0, 0), -14 * w)],
                },
                (0, 0.06 * w, -0.03 * w),
            )
        u = (t - 0.24) / 0.76
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 26 * p)],
                "Head": [((1, 0, 0), 10 * blend - 18 * p)],
                "Arm.L": [((0, 1, 0), -26 * blend), ((1, 0, 0), -42 * p)],
                "Arm.R": [((0, 1, 0), 26 * blend), ((1, 0, 0), -42 * p)],
                "Tail": [((1, 0, 0), -14 * blend + 32 * p)],
            },
            (0, -0.20 * p + 0.06 * blend, 0.07 * p - 0.03 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -24 * p)],
                "Head": [((1, 0, 0), -12 * p), ((0, 0, 1), 10 * sh)],
                "Arm.L": [((0, 1, 0), -28 * p)],
                "Arm.R": [((0, 1, 0), 28 * p)],
                "Tail": [((1, 0, 0), 16 * p)],
            },
            (0, 0.14 * p, 0.02 * p),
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
        "yellow_hi": "#ffe158",
        "yellow_dk": "#d89e14",
        "cream": "#fff1ba",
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

    # Plump cheek tufts + red electric cheek pouches flanking Joe's unobstructed face
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.155 * side, -0.048, 0.620), 0.046, 0.042, 0.044, "yellow_hi", segs=8, rings=4)
        body.cone((0.175 * side, -0.035, 0.618), (0.218 * side, -0.012, 0.635), 0.026, "yellow", segs=5)
        body.sphere((0.128 * side, -0.098, 0.598), 0.035, 0.026, 0.033, "cheek", segs=8, rings=5)

    # Long dark-tipped swept ears
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        body.limb(
            [
                ((0.095 * side, 0.01, 0.79), 0.046, 0.040),
                ((0.165 * side, 0.035, 0.90), 0.044, 0.036),
                ((0.220 * side, 0.055, 0.98), 0.032, 0.026),
            ],
            "yellow",
            segs=8,
            cap_start="yellow_dk",
            cap_end="yellow",
        )
        body.cone((0.220 * side, 0.055, 0.98), (0.285 * side, 0.080, 1.075), (0.032, 0.025), "tip", segs=8)

    # Contoured segs=14 pear-shaped rodent body with twin brown dorsal stripes
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.15, 0.02, 0.145, 0.135, 0.145),
            (0.24, 0.02, 0.188, 0.170, 0.185),
            (0.34, 0.01, 0.182, 0.162, 0.178),
            (0.43, 0.00, 0.152, 0.136, 0.150),
            (0.50, -0.01, 0.120, 0.108, 0.120),
            (0.55, -0.02, 0.092, 0.084, 0.095),
        ],
        pf=0.92,
        pb=0.98,
    )
    body.loft(
        [torso_sec.ring(z, 14) for z in torso_sec.z],
        lambda k, i: "cream" if (k >= 1 and i in (0, 1, 13)) else "yellow",
        cap_start="yellow_dk",
        cap_end="yellow",
    )
    # Twin contoured brown dorsal stripes hugging the back curve
    for stripe_z, stripe_y, w_half in ((0.30, 0.185, 0.11), (0.41, 0.165, 0.095)):
        body.limb(
            [
                ((-w_half, stripe_y - 0.042, stripe_z), 0.018, 0.018),
                ((-w_half * 0.5, stripe_y - 0.010, stripe_z + 0.004), 0.020, 0.020),
                ((0.0, stripe_y, stripe_z + 0.006), 0.022, 0.022),
                ((w_half * 0.5, stripe_y - 0.010, stripe_z + 0.004), 0.020, 0.020),
                ((w_half, stripe_y - 0.042, stripe_z), 0.018, 0.018),
            ],
            "brown",
            segs=6,
            cap_start="brown",
            cap_end="brown",
        )

    # Nimble arms with rounded forepaws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.135 * side, -0.02, 0.43), 0.046, 0.046),
                ((0.185 * side, -0.07, 0.39), 0.036, 0.036),
                ((0.205 * side, -0.125, 0.35), 0.032, 0.032),
            ],
            "yellow_dk",
            segs=8,
            cap_start="yellow",
            cap_end="yellow_hi",
        )
        body.sphere((0.208 * side, -0.136, 0.346), 0.034, 0.036, 0.030, "yellow_hi", segs=8, rings=4)

    # Bent hind legs & long sculpted arched rodent hind paws
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.limb(
            [
                ((0.105 * side, 0.01, 0.21), 0.076, 0.084),
                ((0.115 * side, -0.038, 0.12), 0.056, 0.062),
                ((0.115 * side, 0.008, 0.065), 0.044, 0.048),
                ((0.115 * side, -0.012, 0.030), 0.040, 0.046),
            ],
            "yellow_dk",
            segs=10,
            cap_start="yellow_dk",
            cap_end="yellow",
        )
        _add_arched_paw(
            body,
            0.115 * side,
            -0.065,
            0.0,
            0.088,
            0.155,
            0.052,
            "yellow",
            pal_claw=None,
            claw_count=3,
            toe_pal="yellow_hi",
        )

    # Beveled multi-kink lightning-bolt tail with brown base
    body.tag = "tail"
    seg_pts = [
        ((0.0, 0.14, 0.22), (0.045, 0.25, 0.32), 0.030, "brown"),
        ((0.045, 0.25, 0.32), (-0.025, 0.24, 0.42), 0.038, "yellow_dk"),
        ((-0.025, 0.24, 0.42), (0.055, 0.37, 0.55), 0.048, "yellow"),
        ((0.055, 0.37, 0.55), (-0.025, 0.36, 0.65), 0.058, "yellow"),
        ((-0.025, 0.36, 0.65), (0.045, 0.56, 0.85), 0.088, "yellow_hi"),
    ]
    _add_beveled_bolt(body, seg_pts)

    core.finalize(body, mat_pal, col, seed=44, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.22), (0.0, 0.0, 0.38)),
        ("Body", "Root", (0.0, 0.0, 0.38), (0.0, -0.02, 0.54)),
        ("Head", "Body", (0.0, -0.03, 0.54), (0.0, -0.04, 0.80)),
        ("Ear.L", "Head", (0.095, 0.01, 0.79), (0.285, 0.080, 1.075)),
        ("Ear.R", "Head", (-0.095, 0.01, 0.79), (-0.285, 0.080, 1.075)),
        ("Tail", "Root", (0.0, 0.14, 0.22), (0.02, 0.46, 0.68)),
        ("Arm.L", "Body", (0.135, -0.02, 0.43), (0.208, -0.136, 0.346)),
        ("Arm.R", "Body", (-0.135, -0.02, 0.43), (-0.208, -0.136, 0.346)),
        ("Leg.L", "Root", (0.105, 0.0, 0.18), (0.115, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.105, 0.0, 0.18), (-0.115, -0.04, 0.02)),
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
        twitch = math.sin(4 * math.pi * t) * 0.5 + 0.5
        return (
            {
                "Body": [((1, 0, 0), 3.5 * s)],
                "Head": [((0, 0, 1), 6 * c), ((1, 0, 0), -2 * s)],
                "Ear.L": [((0, 1, 0), 10 * s + 6 * twitch)],
                "Ear.R": [((0, 1, 0), -10 * s)],
                "Arm.L": [((1, 0, 0), 6 * s)],
                "Arm.R": [((1, 0, 0), -6 * s)],
                "Tail": [((0, 1, 0), 15 * s), ((0, 0, 1), 8 * c)],
            },
            (0, 0, 0.018 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        hop = abs(s)
        return (
            {
                "Body": [((1, 0, 0), 11 * hop), ((0, 1, 0), 4 * s)],
                "Head": [((1, 0, 0), -5 * hop)],
                "Leg.L": [((1, 0, 0), 30 * s)],
                "Leg.R": [((1, 0, 0), -30 * s)],
                "Arm.L": [((1, 0, 0), -20 * s)],
                "Arm.R": [((1, 0, 0), 20 * s)],
                "Ear.L": [((1, 0, 0), -14 * hop), ((0, 1, 0), 6 * s)],
                "Ear.R": [((1, 0, 0), -14 * hop), ((0, 1, 0), 6 * s)],
                "Tail": [((0, 1, 0), 20 * s), ((1, 0, 0), -8 * hop)],
            },
            (0, 0, 0.062 * hop),
        )

    def attack(t):
        # Anticipation crouch/charge -> electric tackle leap + rapid tail-whip -> landing
        if t < 0.24:
            w = math.sin(math.pi * 0.5 * (t / 0.24))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Head": [((1, 0, 0), 10 * w)],
                    "Ear.L": [((1, 0, 0), 18 * w)],
                    "Ear.R": [((1, 0, 0), 18 * w)],
                    "Tail": [((0, 0, 1), -24 * w)],
                },
                (0, 0.07 * w, -0.03 * w),
            )
        u = (t - 0.24) / 0.76
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 26 * p)],
                "Head": [((1, 0, 0), 10 * blend - 14 * p)],
                "Ear.L": [((1, 0, 0), 18 * blend - 30 * p)],
                "Ear.R": [((1, 0, 0), 18 * blend - 30 * p)],
                "Arm.L": [((1, 0, 0), -34 * p)],
                "Arm.R": [((1, 0, 0), -34 * p)],
                "Tail": [((0, 0, 1), -24 * blend + 36 * math.sin(4 * math.pi * u))],
            },
            (0, -0.24 * p + 0.07 * blend, 0.14 * p - 0.03 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(4 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "Head": [((0, 0, 1), 12 * sh)],
                "Ear.L": [((0, 1, 0), 34 * p)],
                "Ear.R": [((0, 1, 0), -34 * p)],
                "Tail": [((0, 1, 0), 22 * sh)],
            },
            (0, 0.14 * p, 0.03 * p),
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
# 5. BOULDAJOE (Rock) — ~0.74 m hovering Geodude-style boulder golem with stone fists
# ======================================================================================
def build_bouldajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "stone": "#a89d8b",
        "stone_hi": "#c4baa8",
        "stone_dk": "#7d7365",
        "stone_deep": "#645b4f",
    }
    tags = ["root", "body", "head", "arm_l", "arm_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_palette_material("Mat_Bouldajoe", roughness=0.86, metallic=0.0)
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Bouldajoe_Face")

    # Joe's face sits proudly and 100% unobstructed on the front cliff of the boulder
    head_c = (0.0, -0.14, 0.41)
    head_s = (1.12, 0.80, 1.02)
    head_part, uv_fn = joe_face.build_joe_head_part("Bouldajoe_Face", head_c, head_s, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=5, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff")

    body = core.Part("Bouldajoe_Body")
    body.tag = "body"

    # Faceted lumpy round boulder body hovering cleanly above Z=0 (Z ~ 0.14..0.69)
    boulder_sec = core.Sec(
        [
            (0.14, 0.04, 0.15, 0.13, 0.15),
            (0.22, 0.04, 0.25, 0.19, 0.23),
            (0.34, 0.04, 0.30, 0.21, 0.27),
            (0.46, 0.05, 0.30, 0.21, 0.27),
            (0.58, 0.05, 0.25, 0.19, 0.24),
            (0.68, 0.06, 0.15, 0.13, 0.16),
        ],
        pf=0.68,
        pb=0.72,
    )
    rings = []
    for k, z in enumerate(boulder_sec.z):
        ring = boulder_sec.ring(z, 14)
        lumpy = []
        for i, p in enumerate(ring):
            # Keep front face pocket clean behind Joe's face; add craggy boulder asymmetry to sides/back/top
            if p.y < -0.09 and abs(p.x) < 0.20:
                lumpy.append(p)
                continue
            bump = 1.0 + 0.075 * math.sin(i * 2.1 + k * 1.4) + 0.045 * math.cos(i * 3.3 - k * 0.9)
            lumpy.append(Vector((p.x * bump, 0.04 + (p.y - 0.04) * bump, p.z + 0.012 * math.sin(i * 1.7 + k))))
        rings.append(lumpy)

    body.loft(
        rings,
        lambda k, i: "stone_hi" if (k >= 3 and (k + i) % 3 == 0) else ("stone_dk" if (k <= 1 or (k + i) % 4 == 2) else "stone"),
        cap_start="stone_deep",
        cap_end="stone_hi",
    )

    # Thick muscular rocky brow ridge framing Joe's forehead well above his brows (z ~ 0.56..0.68)
    brow_plates = [
        (
            [Vector((-0.18, -0.23, 0.57)), Vector((0.0, -0.25, 0.55)), Vector((0.0, -0.20, 0.66)), Vector((-0.17, -0.17, 0.65))],
            Vector((0.0, 0.15, 0.01)),
            "stone_hi",
            "stone_dk",
        ),
        (
            [Vector((0.0, -0.25, 0.55)), Vector((0.18, -0.23, 0.57)), Vector((0.17, -0.17, 0.65)), Vector((0.0, -0.20, 0.66))],
            Vector((0.0, 0.15, 0.01)),
            "stone_hi",
            "stone_dk",
        ),
        # Cheek/temple granite cheek-walls framing Joe's face cleanly on the sides
        (
            [Vector((0.20, -0.13, 0.55)), Vector((0.28, -0.05, 0.52)), Vector((0.27, -0.02, 0.28)), Vector((0.19, -0.12, 0.30))],
            Vector((-0.05, 0.07, 0.0)),
            "stone",
            "stone_dk",
        ),
        (
            [Vector((-0.28, -0.05, 0.52)), Vector((-0.20, -0.13, 0.55)), Vector((-0.19, -0.12, 0.30)), Vector((-0.27, -0.02, 0.28))],
            Vector((0.05, 0.07, 0.0)),
            "stone",
            "stone_dk",
        ),
        # Chin/jaw stone shelf tucked below Joe's chin (z <= 0.22)
        (
            [Vector((-0.15, -0.18, 0.22)), Vector((0.15, -0.18, 0.22)), Vector((0.19, -0.12, 0.15)), Vector((-0.19, -0.12, 0.15))],
            Vector((0.0, 0.08, 0.0)),
            "stone_dk",
            "stone_deep",
        ),
    ]
    for pts, vec, p_front, p_back in brow_plates:
        body.plate(pts, vec, p_front, p_back)

    # Craggy faceted boulder bosses on crown, flanks, and back for authentic Geodude silhouette
    rock_bosses = [
        ((0.0, 0.04, 0.67), 0.14, 0.12, 0.055, "stone_hi"),
        ((0.14, 0.14, 0.61), 0.12, 0.12, 0.08, "stone"),
        ((-0.15, 0.12, 0.60), 0.12, 0.11, 0.08, "stone_hi"),
        ((0.0, 0.25, 0.45), 0.18, 0.11, 0.16, "stone_dk"),
        ((0.21, 0.18, 0.36), 0.11, 0.12, 0.13, "stone"),
        ((-0.21, 0.18, 0.36), 0.11, 0.12, 0.13, "stone_dk"),
    ]
    for pos, rx, ry, rz, pk in rock_bosses:
        body.octa(pos, rx, ry, rz, pk)

    # Two thick muscular multi-segmented rocky arms ending in chunky sculpted 5-fingered stone fists
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        # Heavy rocky deltoid/shoulder boulder
        body.octa((0.33 * side, 0.02, 0.48), 0.135, 0.130, 0.135, "stone_hi")
        body.octa((0.36 * side, 0.05, 0.51), 0.095, 0.095, 0.090, "stone")

        # Thick muscular upper arm (bicep/tricep rock segments) -> craggy elbow
        body.limb(
            [
                ((0.36 * side, 0.02, 0.47), 0.100, 0.102),
                ((0.49 * side, -0.01, 0.42), 0.116, 0.118),
                ((0.60 * side, -0.05, 0.35), 0.095, 0.098),
            ],
            "stone",
            segs=8,
            cap_start="stone_dk",
            cap_end="stone_hi",
        )
        # Elbow rock cap
        body.octa((0.62 * side, -0.04, 0.35), 0.105, 0.100, 0.100, "stone_dk")

        # Thick muscular forearm angling forward into fist
        body.limb(
            [
                ((0.61 * side, -0.07, 0.33), 0.098, 0.098),
                ((0.59 * side, -0.17, 0.28), 0.116, 0.112),
                ((0.54 * side, -0.27, 0.26), 0.100, 0.096),
            ],
            "stone_hi",
            segs=8,
            cap_start="stone",
            cap_end="stone",
        )

        # Chunky sculpted 5-fingered stone fist (palm block + 4 curled fingers + 1 opposable thumb)
        fx, fy, fz = 0.52 * side, -0.34, 0.25
        # Main fist palm & dorsal knuckle ridge
        body.box((fx, fy, fz), 0.175, 0.155, 0.140, "stone", rot_euler=(0.10, 0.06 * side, 0.22 * side))
        body.box((fx, fy - 0.02, fz + 0.052), 0.168, 0.110, 0.048, "stone_hi", rot_euler=(0.16, 0.06 * side, 0.22 * side))

        # 4 distinct chunky curled fingers across the knuckle line
        for i, (lat_off, len_mul) in enumerate(((-0.056, 0.96), (-0.019, 1.04), (0.019, 0.98), (0.056, 0.86))):
            # Fingers ordered inner-to-outer relative to fist center
            f_x = fx - lat_off * side
            f_y = fy - 0.072
            f_z = fz + 0.018
            f_pal = "stone_hi" if i in (0, 1) else ("stone" if i == 2 else "stone_dk")
            # Proximal phalanx jutting forward & down
            body.box(
                (f_x, f_y - 0.014, f_z - 0.012),
                0.036,
                0.058 * len_mul,
                0.054,
                f_pal,
                rot_euler=(0.48, 0.0, 0.18 * side),
            )
            # Distal curled fingertip tucking under into palm
            body.box(
                (f_x, f_y - 0.008, f_z - 0.054),
                0.034,
                0.052 * len_mul,
                0.044,
                "stone_dk" if i >= 2 else "stone",
                rot_euler=(-0.35, 0.0, 0.18 * side),
            )

        # 1 thick opposable thumb wrapping across the inner front of the curled fingers
        body.box(
            (fx - 0.078 * side, fy - 0.032, fz + 0.016),
            0.052,
            0.088,
            0.054,
            "stone_hi",
            rot_euler=(0.24, 0.18 * side, -0.45 * side),
        )
        body.box(
            (fx - 0.048 * side, fy - 0.078, fz - 0.006),
            0.046,
            0.062,
            0.048,
            "stone",
            rot_euler=(0.15, 0.10 * side, -0.78 * side),
        )

    core.finalize(body, mat_pal, col, seed=55, jitter=0.040, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.03, 0.28), (0.0, 0.03, 0.68)),
        ("Head", "Body", (0.0, -0.14, 0.34), (0.0, -0.14, 0.56)),
        ("Arm.L", "Body", (0.33, 0.02, 0.48), (0.52, -0.34, 0.25)),
        ("Arm.R", "Body", (-0.33, 0.02, 0.48), (-0.52, -0.34, 0.25)),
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
                "Body": [((0, 0, 1), 4 * c), ((1, 0, 0), 2.5 * s)],
                "Arm.L": [((1, 0, 0), 9 * s), ((0, 1, 0), 4 * c)],
                "Arm.R": [((1, 0, 0), -9 * s), ((0, 1, 0), -4 * c)],
            },
            (0, 0, 0.045 * s + 0.045),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 10), ((0, 1, 0), 6 * s)],
                "Arm.L": [((1, 0, 0), -22 * s), ((0, 0, 1), 8 * c)],
                "Arm.R": [((1, 0, 0), 22 * s), ((0, 0, 1), -8 * c)],
            },
            (0, 0, 0.060 * abs(s) + 0.03),
        )

    def attack(t):
        # Anticipation rear-back -> crushing double-fist seismic punch -> hover recovery
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Arm.L": [((1, 0, 0), 26 * w), ((0, 1, 0), -22 * w)],
                    "Arm.R": [((1, 0, 0), 26 * w), ((0, 1, 0), 22 * w)],
                },
                (0, 0.08 * w, 0.06 * w),
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 24 * p)],
                "Arm.L": [((1, 0, 0), 26 * blend - 72 * p), ((0, 0, 1), 24 * p)],
                "Arm.R": [((1, 0, 0), 26 * blend - 72 * p), ((0, 0, 1), -24 * p)],
            },
            (0, -0.22 * p + 0.08 * blend, 0.12 * p + 0.06 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p), ((0, 0, 1), 10 * sh)],
                "Arm.L": [((0, 1, 0), -28 * p), ((1, 0, 0), 14 * p)],
                "Arm.R": [((0, 1, 0), 28 * p), ((1, 0, 0), 14 * p)],
            },
            (0, 0.14 * p, 0.04 * p),
        )

    bake_and_finish(
        "bouldajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.9, walk), ("Attack", 0.95, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.42,
        ortho_scale=1.56,
        face_target=head_c,
        face_ortho=0.58,
    )


# ======================================================================================
# 6. AEROJOE (Flying) — ~1.12 m Pidgey-style plump songbird with 3-feather crest
# ======================================================================================
def _add_rounded_feather(
    part: core.Part,
    base: Vector,
    mid: Vector,
    tip: Vector,
    width_base: float,
    width_mid: float,
    thick: float,
    pal_top: str,
    pal_bot: str | None = None,
    up_hint: Vector = Vector((0, 0, 1)),
):
    """Build a cambered songbird feather with a rounded paddle tip."""
    pal_bot = pal_bot or pal_top
    b, m, t = Vector(base), Vector(mid), Vector(tip)
    pts = [b, b.lerp(m, 0.52), m, m.lerp(t, 0.58), t]
    widths = [width_base, (width_base + width_mid) * 0.56, width_mid, width_mid * 0.80, width_mid * 0.36]
    thicks = [thick, thick * 0.90, thick * 0.76, thick * 0.52, thick * 0.28]
    rings = []
    for i, p in enumerate(pts):
        tan = pts[min(i + 1, 4)] - pts[max(i - 1, 0)]
        u, v = core.ortho_frame(tan, up_hint)
        hw, ht = widths[i] * 0.5, thicks[i] * 0.5
        rings.append([p + u * hw, p + v * ht, p - u * hw, p - v * (ht * 0.78)])
    vr = part.loft(rings, lambda _k, idx: pal_top if idx in (0, 1) else pal_bot, cap_start=pal_bot)
    tan_end = (t - m).normalized() if (t - m).length > 1e-5 else Vector((0, 1, 0))
    part.fan(vr[-1], t + tan_end * (width_mid * 0.14), pal_top)


def build_aerojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "brown": "#b88854",
        "choc": "#6e4c2e",
        "cream": "#f5ebd2",
        "cream_sh": "#e2d4b5",
        "foot": "#d9a88c",
        "talon_tip": "#bd896e",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_palette_material("Mat_Aerojoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Aerojoe_Face")

    head_c = (0.0, -0.06, 0.82)
    head_s = (1.00, 0.95, 0.94)
    head_part, uv_fn = joe_face.build_joe_head_part("Aerojoe_Head", head_c, head_s, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=6, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff")

    body = core.Part("Aerojoe_Body")
    add_head_cowl(body, head_c, head_s, "brown", "cream", cowl_extra=0.024, tag="head")

    # Swept cream-and-brown 3-feather Pidgey head crest strictly above Joe's brows (z >= 0.98)
    body.tag = "head"
    for ox, oy, oz, mx, my, mz, tx, ty, tz, pk_top, pk_bot in (
        (0.0, -0.03, 0.99, 0.0, 0.08, 1.10, 0.0, 0.23, 1.18, "cream", "brown"),
        (0.046, -0.01, 0.98, 0.085, 0.10, 1.06, 0.125, 0.22, 1.11, "brown", "choc"),
        (-0.046, -0.01, 0.98, -0.085, 0.10, 1.06, -0.125, 0.22, 1.11, "brown", "choc"),
    ):
        _add_rounded_feather(
            body,
            Vector((ox, oy, oz)),
            Vector((mx, my, mz)),
            Vector((tx, ty, tz)),
            0.068,
            0.082,
            0.026,
            pk_top,
            pk_bot,
            up_hint=Vector((0, -1, 0)),
        )

    # Signature soft cream Pidgey cheek-feathers & throat bib (behind -Y face plane, 100% clear of face)
    for side in (1, -1):
        _add_rounded_feather(
            body,
            Vector((0.150 * side, -0.01, 0.78)),
            Vector((0.200 * side, 0.04, 0.74)),
            Vector((0.210 * side, 0.11, 0.68)),
            0.066,
            0.078,
            0.026,
            "cream",
            "cream_sh",
            up_hint=Vector((0, 0, 1)),
        )
        _add_rounded_feather(
            body,
            Vector((0.140 * side, -0.02, 0.72)),
            Vector((0.185 * side, 0.03, 0.68)),
            Vector((0.190 * side, 0.09, 0.63)),
            0.058,
            0.068,
            0.024,
            "cream",
            "cream_sh",
            up_hint=Vector((0, 0, 1)),
        )

    # Plump songbird torso (segs=14) with soft cream chest/belly and warm brown/chocolate back
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.23, 0.05, 0.115, 0.105, 0.120),
            (0.32, 0.02, 0.185, 0.175, 0.190),
            (0.42, 0.00, 0.225, 0.210, 0.220),
            (0.52, -0.01, 0.210, 0.190, 0.205),
            (0.61, -0.01, 0.165, 0.140, 0.170),
            (0.68, -0.01, 0.120, 0.105, 0.130),
        ],
        pf=0.90,
        pb=1.0,
    )
    rings = [torso_sec.ring(z, 14) for z in torso_sec.z]

    def pidgey_torso_pal(k: int, i: int) -> str:
        if i in (0, 1, 2, 12, 13) or (k <= 2 and i in (3, 11)):
            return "cream_sh" if k == 0 else "cream"
        if i in (6, 7, 8) and k >= 1:
            return "choc"
        return "brown"

    body.loft(
        rings,
        pidgey_torso_pal,
        cap_start="cream_sh",
        cap_end="brown",
    )

    # Layered chocolate/cream rounded songbird wings
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        # Rounded brown shoulder & leading wing arm
        body.sphere((0.18 * side, 0.01, 0.56), 0.072, 0.076, 0.068, "brown", segs=8, rings=5)
        body.limb(
            [
                ((0.17 * side, 0.00, 0.56), 0.044, 0.038),
                ((0.36 * side, 0.04, 0.57), 0.036, 0.030),
                ((0.52 * side, 0.09, 0.51), 0.024, 0.020),
            ],
            "brown",
            segs=7,
            cap_start="brown",
            cap_end="choc",
        )
        # Broad rounded songbird wing surface: warm brown upper, soft cream underwing
        wing_pts = [
            Vector((0.17 * side, 0.01, 0.56)),
            Vector((0.36 * side, 0.04, 0.57)),
            Vector((0.53 * side, 0.10, 0.50)),
            Vector((0.46 * side, 0.16, 0.40)),
            Vector((0.20 * side, 0.10, 0.41)),
        ]
        body.plate(wing_pts, Vector((0.0, 0.022, -0.024)), "brown", "cream")

        # Upper chocolate covert scallops
        for idx in range(4):
            u = idx / 3.0
            bx = (0.20 + u * 0.21) * side
            by = 0.05 + u * 0.03
            bz = 0.53 + (1.0 - u) * 0.02
            tx = (0.24 + u * 0.24) * side
            ty = 0.14 + u * 0.04
            tz = 0.40 + u * 0.02
            _add_rounded_feather(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5, (by + ty) * 0.5, (bz + tz) * 0.5 + 0.014)),
                Vector((tx, ty, tz)),
                0.072,
                0.084,
                0.022,
                "choc" if idx % 2 == 0 else "brown",
                "cream",
            )

        # Rounded chocolate & cream primary feathers fanning outward
        for idx in range(5):
            u = idx / 4.0
            bx = (0.37 + u * 0.14) * side
            by = 0.07 + u * 0.03
            bz = 0.54 - u * 0.04
            tx = (0.54 + math.sin(u * math.pi) * 0.12) * side
            ty = 0.15 + u * 0.05
            tz = 0.49 - u * 0.14
            _add_rounded_feather(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5, (by + ty) * 0.5 - 0.01, (bz + tz) * 0.5 + 0.016)),
                Vector((tx, ty, tz)),
                0.062,
                0.072,
                0.020,
                "choc" if idx % 2 == 0 else "brown",
                "cream",
            )

    # 5 fanned rounded brown & chocolate tail feathers
    body.tag = "tail"
    for idx, (p_top, p_bot) in enumerate(
        (
            ("choc", "brown"),
            ("brown", "cream_sh"),
            ("choc", "brown"),
            ("brown", "cream_sh"),
            ("choc", "brown"),
        )
    ):
        ang = (idx - 2) * 0.25
        tx = math.sin(ang) * 0.21
        ty = 0.36 + math.cos(ang) * 0.04
        tz = 0.20 - abs(idx - 2) * 0.012
        _add_rounded_feather(
            body,
            Vector((tx * 0.24, 0.14, 0.30)),
            Vector((tx * 0.65, 0.25, 0.26)),
            Vector((tx, ty, tz)),
            0.066,
            0.080,
            0.022,
            p_top,
            p_bot,
        )

    # Pale tan-pink songbird legs & 3-forward + rear talons grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        # Feathered brown thigh puff tapering into slender pale tan-pink tarsus
        body.limb(
            [
                ((0.095 * side, 0.00, 0.28), 0.056, 0.060),
                ((0.105 * side, 0.01, 0.19), 0.042, 0.044),
            ],
            "brown",
            segs=8,
            cap_start="cream_sh",
            cap_end="brown",
        )
        body.limb(
            [
                ((0.105 * side, 0.01, 0.20), 0.026, 0.026),
                ((0.105 * side, 0.02, 0.10), 0.020, 0.022),
                ((0.105 * side, -0.010, 0.022), 0.020, 0.024),
            ],
            "foot",
            segs=8,
            cap_start="foot",
            cap_end="foot",
        )
        # 3 forward toes with pale tan-pink claws grounded at Z=0
        for ang in (-0.38, 0.0, 0.38):
            dx = math.sin(ang) * 0.056
            dy = -0.066 * math.cos(ang)
            mid_pt = (0.105 * side + dx * 0.58, -0.014 + dy * 0.58, 0.020)
            tip_pt = (0.105 * side + dx, -0.014 + dy, 0.010)
            body.limb(
                [((0.105 * side, -0.014, 0.020), 0.013, 0.013), (mid_pt, 0.011, 0.011), (tip_pt, 0.008, 0.008)],
                "foot",
                segs=5,
                cap_end="foot",
            )
            body.cone(tip_pt, (0.105 * side + dx * 1.24, -0.014 + dy * 1.28, 0.002), 0.008, "talon_tip", segs=5)
        # Rear hallux toe grounded at Z=0
        rear_mid = (0.105 * side, 0.026, 0.018)
        rear_tip = (0.105 * side, 0.058, 0.009)
        body.limb(
            [((0.105 * side, 0.002, 0.020), 0.012, 0.012), (rear_mid, 0.010, 0.010), (rear_tip, 0.008, 0.008)],
            "foot",
            segs=5,
            cap_end="foot",
        )
        body.cone(rear_tip, (0.105 * side, 0.078, 0.002), 0.008, "talon_tip", segs=5)

    core.finalize(body, mat_pal, col, seed=66, jitter=0.030, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.0, 0.26), (0.0, 0.0, 0.40)),
        ("Body", "Root", (0.0, 0.0, 0.40), (0.0, -0.02, 0.65)),
        ("Head", "Body", (0.0, -0.04, 0.65), (0.0, -0.06, 0.97)),
        ("Wing.L", "Body", (0.17, 0.01, 0.56), (0.53, 0.10, 0.50)),
        ("Wing.R", "Body", (-0.17, 0.01, 0.56), (-0.53, 0.10, 0.50)),
        ("Tail", "Root", (0.0, 0.14, 0.30), (0.0, 0.36, 0.22)),
        ("Leg.L", "Root", (0.095, 0.00, 0.28), (0.105, -0.010, 0.022)),
        ("Leg.R", "Root", (-0.095, 0.00, 0.28), (-0.105, -0.010, 0.022)),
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
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 3.5 * s)],
                "Head": [((0, 0, 1), 6 * c), ((1, 0, 0), -2 * s)],
                "Wing.L": [((0, 1, 0), 14 * s), ((0, 0, 1), -4 * c)],
                "Wing.R": [((0, 1, 0), -14 * s), ((0, 0, 1), 4 * c)],
                "Tail": [((1, 0, 0), 8 * s)],
            },
            (0, 0, 0.018 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        flap = math.sin(4 * math.pi * t)
        flap_lag = math.sin(4 * math.pi * t - 0.5)
        return (
            {
                "Body": [((1, 0, 0), 12 + 4 * flap)],
                "Head": [((1, 0, 0), -7)],
                "Wing.L": [((0, 1, 0), 34 * flap), ((0, 0, 1), 10 * flap_lag)],
                "Wing.R": [((0, 1, 0), -34 * flap), ((0, 0, 1), -10 * flap_lag)],
                "Leg.L": [((1, 0, 0), 22 * s)],
                "Leg.R": [((1, 0, 0), -22 * s)],
                "Tail": [((1, 0, 0), 14 * flap_lag)],
            },
            (0, 0, 0.065 + 0.038 * flap),
        )

    def attack(t):
        # Anticipation wing-spread rear-up -> quick wing-gust peck swoop -> recovery
        if t < 0.25:
            w = math.sin(math.pi * 0.5 * (t / 0.25))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w)],
                    "Wing.L": [((0, 1, 0), 32 * w), ((0, 0, 1), -16 * w)],
                    "Wing.R": [((0, 1, 0), -32 * w), ((0, 0, 1), 16 * w)],
                    "Tail": [((1, 0, 0), -16 * w)],
                },
                (0, 0.07 * w, 0.08 * w),
            )
        u = (t - 0.25) / 0.75
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 28 * p)],
                "Head": [((1, 0, 0), -16 * p)],
                "Wing.L": [((0, 1, 0), 32 * blend - 42 * p), ((0, 0, 1), -16 * blend + 26 * p)],
                "Wing.R": [((0, 1, 0), -32 * blend + 42 * p), ((0, 0, 1), 16 * blend - 26 * p)],
                "Leg.L": [((1, 0, 0), -32 * p)],
                "Leg.R": [((1, 0, 0), -32 * p)],
                "Tail": [((1, 0, 0), -16 * blend + 20 * p)],
            },
            (0, -0.22 * p + 0.07 * blend, 0.14 * p + 0.08 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "Head": [((1, 0, 0), -10 * p), ((0, 0, 1), 12 * sh)],
                "Wing.L": [((0, 1, 0), 40 * p)],
                "Wing.R": [((0, 1, 0), -40 * p)],
                "Tail": [((1, 0, 0), 20 * p)],
            },
            (0, 0.15 * p, 0.05 * p),
        )

    bake_and_finish(
        "aerojoe",
        col,
        arm,
        [("Idle", 2.2, idle), ("Walk", 0.75, walk), ("Attack", 0.9, attack), ("Hit", 0.6, hit)],
        "Root",
        target_z=0.56,
        ortho_scale=1.50,
        face_target=head_c,
    )


BUILDERS = {
    "pyrojoe": build_pyrojoe,
    "bulbajoe": build_bulbajoe,
    "aquajoe": build_aquajoe,
    "voltajoe": build_voltajoe,
    "bouldajoe": build_bouldajoe,
    "aerojoe": build_aerojoe,
}


def main():
    selected = []
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    skip_next = False
    for i, arg in enumerate(args):
        if skip_next:
            skip_next = False
            continue
        if arg == "--only" and i + 1 < len(args):
            selected.extend(tok for tok in args[i + 1].split(",") if tok in BUILDERS)
            skip_next = True
        elif arg.startswith("--only="):
            selected.extend(tok for tok in arg.split("=", 1)[1].split(",") if tok in BUILDERS)
        elif arg in BUILDERS:
            selected.append(arg)
    targets = selected or list(BUILDERS.keys())
    for cid in targets:
        BUILDERS[cid]()
    print(f"Built {len(targets)} starter Joe-faced creatures successfully.")


if __name__ == "__main__":
    main()
