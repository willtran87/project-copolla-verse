"""Build and export all 12 evolved, regional, and legendary Joe-faced creatures in Blender 5.1.

Creatures:
  1.  blazojoe   (Fire)            ~1.42 m evolved Pyrojoe: draconic flame lizard with fiery wings & twin horns
  2.  florajoe   (Grass)           ~1.22 m evolved Bulbajoe: broad quadruped with blooming pink/gold lotus & palm leaves
  3.  hydrojoe   (Water)           ~1.35 m evolved Aquajoe: armored navy-shell tortoise with dual shoulder hydro-cannons
  4.  thundajoe  (Electric)        ~1.20 m evolved Voltajoe: sleek orange-gold thunder-fox with huge forked lightning tail
  5.  titanojoe  (Rock/Ground)     ~1.58 m evolved Bouldajoe: obsidian & amethyst crystal colossus with orbiting stones
  6.  galejoe    (Flying)          ~1.48 m evolved Aerojoe: royal-blue & gold sky-griffin/eagle with wide swept wings
  7.  spectrajoe (Ghost/Poison)    ~1.10 m Gengarjoe (#094): plump round deep-violet Gengar with pointed ears, dorsal spikes & clawed limbs
  8.  frostajoe  (Ice)             ~1.05 m chubby crystalline glacier-penguin/yeti with icicle crown & frosty scarf
  9.  psyjoe     (Psychic)         ~1.15 m levitating lavender-gold mystic sage with psychic rings & forehead gem
  10. magmajoe   (Fire/Rock)       ~1.08 m molten basalt & glowing magma salamander/crab with volcanic crest
  11. dracojoe   (Dragon/Flying)  ~1.48 m Dragonjoe (#149): golden-orange plump dragon with cream belly, teal wings & antennae
  12. omnijoe    (Psychic)        ~1.69 m Mewtwojoe (#150): pale lavender-white & deep violet psychic legendary with energy orb
  13. nidojoe    (Poison)          ~1.06 m Nidojoe (#033): stout purple Nidorino quadruped with ivory forehead horn, flared teal-inner ears & dorsal spikes

Every creature wears Joe's exact face via `joe_face.py`, faces -Y, is grounded at Z=0,
and exports 4 NLA clips in exact order: Idle, Walk, Attack, Hit.
"""

from __future__ import annotations

import math
import os
import sys

from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, joe_face  # noqa: E402
from blender.build_creatures import (  # noqa: E402
    _add_arched_paw,
    _add_beveled_bolt,
    _add_curved_blade,
    _add_layered_flame,
    add_head_cowl,
    bake_and_finish,
    make_w_dict,
)


# --------------------------------------------------------------------------------------
# Shared creature geometry helpers
# --------------------------------------------------------------------------------------
def setup_creature(
    cid: str,
    title: str,
    pal: dict[str, str],
    tags: list[str],
    head_c: tuple[float, float, float],
    head_s: tuple[float, float, float],
    seed: int,
    cowl_main: str | None = None,
    cowl_accent: str | None = None,
    cowl_extra: float = 0.022,
):
    """Initialize Blender scene, materials, Joe's exact face mesh, and optional species hood."""
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_palette_material(f"Mat_{title}")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, f"Mat_{title}_Face")

    head_part, uv_fn = joe_face.build_joe_head_part(f"{title}_Head", head_c, head_s, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=seed, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff")

    body = core.Part(f"{title}_Body")
    if cowl_main is not None:
        add_head_cowl(body, head_c, head_s, cowl_main, cowl_accent or cowl_main, cowl_extra=cowl_extra, tag="head")
    return col, mat_pal, body


def add_biped_leg(
    body: core.Part,
    side: int,
    tag: str,
    hip_x: float,
    hip_z: float,
    mid_z: float,
    r_hip: float,
    r_mid: float,
    r_ank: float,
    pal_leg: str,
    pal_foot: str,
    pal_claw: str | None = None,
    foot_size: tuple[float, float, float] = (0.12, 0.16, 0.068),
    claw_count: int = 2,
):
    """Build a 3-segment bent sculpted biped leg with muscular thigh, knee bend, ankle, and arched paw/foot."""
    body.tag = tag
    fx = hip_x * 1.07 * side
    body.limb(
        [
            ((hip_x * 0.94 * side, 0.015, hip_z), r_hip * 1.05, r_hip * 1.14),
            ((hip_x * 1.05 * side, -0.040, mid_z), r_mid * 0.98, r_mid * 1.04),
            ((fx, 0.010, mid_z * 0.52), r_mid * 0.85, r_mid * 0.92),
            ((fx, -0.014, foot_size[2] * 0.65), r_ank * 0.90, r_ank * 1.05),
        ],
        pal_leg,
        segs=10,
        cap_start=pal_leg,
        cap_end=pal_foot,
    )
    _add_arched_paw(
        body,
        fx,
        -0.054,
        0.0,
        foot_size[0],
        foot_size[1],
        foot_size[2],
        pal_foot,
        pal_claw=pal_claw,
        claw_count=claw_count,
        claw_len=max(0.038, foot_size[1] * 0.30),
        claw_r=max(0.013, foot_size[0] * 0.12),
    )


def add_quad_leg(
    body: core.Part,
    tag: str,
    lx: float,
    ly: float,
    top_z: float,
    r_top: float,
    r_bot: float,
    pal_leg: str,
    pal_claw: str | None = None,
):
    """Build a 3-segment bent sculpted quadruped leg with arched paw & 3 tapered claws when clawed."""
    body.tag = tag
    is_front = ly < 0.06
    if is_front:
        pts = [
            ((lx * 0.90, ly, top_z), r_top * 1.05, r_top * 1.12),
            ((lx * 1.02, ly + 0.042, top_z * 0.58), r_top * 0.86, r_top * 0.92),
            ((lx * 1.01, ly + 0.008, top_z * 0.25), r_bot * 1.06, r_bot * 1.10),
            ((lx, ly - 0.010, 0.032), r_bot * 0.92, r_bot * 1.02),
        ]
    else:
        pts = [
            ((lx * 0.90, ly, top_z), r_top * 1.14, r_top * 1.24),
            ((lx * 1.03, ly - 0.048, top_z * 0.62), r_top * 0.90, r_top * 0.96),
            ((lx * 1.02, ly + 0.038, top_z * 0.30), r_bot * 1.04, r_bot * 1.10),
            ((lx, ly - 0.010, 0.032), r_bot * 0.92, r_bot * 1.02),
        ]
    body.limb(pts, pal_leg, segs=10, cap_start=pal_leg, cap_end=pal_leg)
    if pal_claw is not None:
        _add_arched_paw(
            body,
            lx,
            ly - 0.042,
            0.0,
            max(0.085, r_bot * 1.50),
            max(0.115, r_bot * 1.90),
            0.048,
            pal_leg,
            pal_claw=pal_claw,
            claw_count=3,
            claw_len=0.040,
            claw_r=0.014,
        )
    else:
        body.sphere((lx, ly - 0.010, 0.042), r_bot * 1.06, r_bot * 1.10, r_bot * 0.95, pal_leg, segs=8, rings=4)


def add_faceted_ring(
    part: core.Part,
    center: tuple[float, float, float],
    rot_euler: tuple[float, float, float],
    radius: float,
    tube_r: float,
    pal: str,
    segs: int = 18,
    tube_segs: int = 5,
):
    """Build a closed low-poly torus ring oriented by rot_euler."""
    c = Vector(center)
    rot = Euler(rot_euler, "XYZ").to_matrix()
    rings = []
    for i in range(segs):
        th = 2.0 * math.pi * i / segs
        radial = rot @ Vector((math.cos(th), 0.0, math.sin(th)))
        tangent = rot @ Vector((-math.sin(th), 0.0, math.cos(th)))
        u, v = core.ortho_frame(tangent, radial)
        rings.append(core.axis_ring(c + radial * radius, u, v, tube_r, tube_r, tube_segs))
    vr = [[part.vert(p) for p in r] for r in rings]
    for i in range(segs):
        a = vr[i]
        b = vr[(i + 1) % segs]
        for j in range(tube_segs):
            jn = (j + 1) % tube_segs
            part.face((a[j], a[jn], b[jn], b[j]), pal)


def add_dragon_wing(
    body: core.Part,
    side: int,
    tag: str,
    shoulder: tuple[float, float, float],
    elbow: tuple[float, float, float],
    tip: tuple[float, float, float],
    bottom_pts: list[tuple[float, float, float]],
    pal_strut: str,
    pal_mem: str,
    pal_mem_back: str | None = None,
):
    """Build a sculpted dragon wing with articulated leading spar, wing-finger ribs, thumb claw & membrane."""
    body.tag = tag
    sx, sy, sz = shoulder
    ex, ey, ez = elbow
    tx, ty, tz = tip
    s_v = Vector((sx * side, sy, sz))
    e_v = Vector((ex * side, ey, ez))
    t_v = Vector((tx * side, ty, tz))
    body.limb([(s_v, 0.036, 0.034), (e_v, 0.028, 0.028), (t_v, 0.016, 0.016)], pal_strut, segs=7, cap_start=pal_strut, cap_end=pal_strut)
    # Wing thumb spur at elbow & radial wing-finger ribs across membrane
    body.cone(e_v, e_v + Vector((0.02 * side, -0.05, 0.07)), 0.015, pal_strut, segs=5)
    for b_pt in bottom_pts[:-1]:
        bv = Vector((b_pt[0] * side, b_pt[1], b_pt[2]))
        body.limb([(e_v, 0.014, 0.014), (bv, 0.008, 0.008)], pal_strut, segs=5, cap_end=pal_strut)
    pts = [s_v, e_v, t_v] + [Vector((px * side, py, pz)) for px, py, pz in bottom_pts]
    body.plate(pts, Vector((0.0, 0.024, -0.014)), pal_mem, pal_mem_back or pal_mem)


def add_lightning_segments(body: core.Part, seg_pts):
    _add_beveled_bolt(body, seg_pts)


def add_hover_stones(body: core.Part, specs, pal: str):
    body.tag = "root"
    for ox, oy, oz, rx, ry, rz in specs:
        body.octa((ox, oy, oz), rx, ry, rz, pal)


# ======================================================================================
# 1. BLAZOJOE (Fire) — ~1.42 m evolved Pyrojoe: draconic flame lizard with wings & horns
# ======================================================================================
def build_blazojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "crimson": "#d93b1f",
        "orange": "#f06224",
        "orange_dk": "#9f2412",
        "cream": "#f7dfb0",
        "cream_sh": "#dfc38c",
        "wing_mem": "#246670",
        "wing_glow": "#ff8c2e",
        "flame_out": "#ff5412",
        "flame_in": "#ffe042",
        "horn": "#f3e8d2",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail1", "tail2", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.07, 1.07)
    head_s = (1.02, 0.96, 0.98)
    col, mat_pal, body = setup_creature("blazojoe", "Blazojoe", pal, tags, head_c, head_s, seed=101, cowl_main="crimson", cowl_accent="orange", cowl_extra=0.022)

    # Twin swept dragon horns + central flame crest above Joe's unobstructed head
    body.tag = "head"
    for side in (1, -1):
        body.limb(
            [
                ((0.10 * side, 0.03, 1.24), 0.046, 0.044),
                ((0.165 * side, 0.11, 1.34), 0.032, 0.030),
                ((0.215 * side, 0.20, 1.43), 0.018, 0.018),
                ((0.245 * side, 0.26, 1.48), 0.008, 0.008),
            ],
            "horn",
            segs=7,
            cap_start="crimson",
            cap_end="horn",
        )
    _add_curved_blade(
        body,
        Vector((0.0, 0.04, 1.26)),
        Vector((0.0, 0.12, 1.36)),
        Vector((0.0, 0.19, 1.45)),
        0.068,
        0.058,
        0.032,
        "flame_out",
        "orange_dk",
        up_hint=Vector((0, -1, 0)),
    )

    # Tall segs=14 draconic torso with segmented cream belly armor and dorsal ridges
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.29, 0.02, 0.20, 0.19, 0.21),
            (0.42, 0.02, 0.24, 0.21, 0.24),
            (0.56, 0.01, 0.23, 0.20, 0.23),
            (0.70, -0.01, 0.19, 0.16, 0.19),
            (0.82, -0.02, 0.15, 0.13, 0.16),
            (0.92, -0.04, 0.12, 0.11, 0.12),
        ],
        pf=0.88,
        pb=1.0,
    )
    rings = [torso_sec.ring(z, 14) for z in torso_sec.z]

    def blazo_torso_pal(k: int, i: int) -> str:
        if i in (0, 1, 13):
            return "cream_sh" if k in (1, 3) else "cream"
        return "orange_dk" if i in (6, 7, 8) else "crimson"

    body.loft(rings, blazo_torso_pal, cap_start="orange_dk", cap_end="crimson")
    for z in (0.45, 0.58, 0.72, 0.84):
        body.cone((0.0, 0.19, z), (0.0, 0.30, z + 0.05), 0.036, "orange", segs=5)

    # Fiery draconic back wings with radial finger struts & wingtip flame flare
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        add_dragon_wing(
            body,
            side,
            tag,
            shoulder=(0.14, 0.11, 0.80),
            elbow=(0.44, 0.24, 1.04),
            tip=(0.80, 0.30, 1.18),
            bottom_pts=[(0.66, 0.26, 0.72), (0.40, 0.20, 0.66), (0.18, 0.14, 0.62)],
            pal_strut="crimson",
            pal_mem="wing_mem",
            pal_mem_back="wing_glow",
        )
        body.octa((0.77 * side, 0.29, 1.16), 0.055, 0.038, 0.088, "flame_out")

    # Muscular bent arms with 3 claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.16 * side, -0.02, 0.78), 0.064, 0.064),
                ((0.26 * side, -0.06, 0.68), 0.050, 0.050),
                ((0.34 * side, -0.18, 0.58), 0.044, 0.040),
            ],
            "crimson",
            segs=8,
            cap_start="crimson",
            cap_end="orange",
        )
        body.sphere((0.345 * side, -0.19, 0.575), 0.042, 0.044, 0.038, "orange", segs=7, rings=4)
        for dx, dz in ((-0.020, 0.008), (0.0, -0.004), (0.020, 0.008)):
            body.cone((0.345 * side + dx, -0.215, 0.57 + dz), (0.375 * side + dx * 1.2, -0.28, 0.52 + dz), 0.013, "claw", segs=5)

    # Strong grounded bent legs with 3 claws
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.14, 0.34, 0.18, 0.105, 0.082, 0.068, "orange_dk", "crimson", "claw", (0.13, 0.17, 0.070), 3)

    # Sweeping 2-part S-tapered tail + multi-layered outer orange / inner yellow teardrop flame
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.18, 0.36), 0.118, 0.118),
            ((0.0, 0.32, 0.31), 0.096, 0.096),
            ((0.0, 0.45, 0.33), 0.078, 0.078),
            ((0.0, 0.56, 0.39), 0.066, 0.066),
        ],
        "crimson",
        segs=10,
        cap_start="orange_dk",
        cap_end="crimson",
    )
    body.tag = "tail2"
    body.tail(
        [
            ((0.0, 0.55, 0.39), 0.065, 0.065),
            ((0.0, 0.68, 0.49), 0.050, 0.050),
            ((0.0, 0.77, 0.62), 0.036, 0.036),
            ((0.0, 0.80, 0.73), 0.026, 0.026),
        ],
        "orange",
        segs=10,
        cap_start="crimson",
        cap_end="flame_out",
    )
    _add_layered_flame(body, Vector((0.0, 0.80, 0.72)), height=0.30, radius=0.125, pal_out="flame_out", pal_in="flame_in")

    core.finalize(body, mat_pal, col, seed=102, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.54)),
        ("Body", "Root", (0.0, 0.0, 0.54), (0.0, -0.04, 0.90)),
        ("Head", "Body", (0.0, -0.05, 0.90), (0.0, -0.07, 1.24)),
        ("Wing.L", "Body", (0.14, 0.11, 0.80), (0.76, 0.28, 1.12)),
        ("Wing.R", "Body", (-0.14, 0.11, 0.80), (-0.76, 0.28, 1.12)),
        ("Tail1", "Root", (0.0, 0.18, 0.36), (0.0, 0.56, 0.39)),
        ("Tail2", "Tail1", (0.0, 0.56, 0.39), (0.0, 0.80, 0.74)),
        ("Arm.L", "Body", (0.16, -0.02, 0.78), (0.34, -0.18, 0.58)),
        ("Arm.R", "Body", (-0.16, -0.02, 0.78), (-0.34, -0.18, 0.58)),
        ("Leg.L", "Root", (0.14, 0.01, 0.34), (0.15, -0.02, 0.05)),
        ("Leg.R", "Root", (-0.14, 0.01, 0.34), (-0.15, -0.02, 0.05)),
    ]
    arm = core.build_armature_from_spec("Blazojoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "wing_l": "Wing.L",
                "wing_r": "Wing.R",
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
        s2 = math.sin(2 * math.pi * t - 0.6)
        return (
            {
                "Body": [((1, 0, 0), 3.5 * s)],
                "Head": [((1, 0, 0), -2.5 * s), ((0, 0, 1), 4.5 * c)],
                "Wing.L": [((0, 0, 1), 10 * s), ((0, 1, 0), 6 * c)],
                "Wing.R": [((0, 0, 1), -10 * s), ((0, 1, 0), -6 * c)],
                "Arm.L": [((0, 1, 0), 6 * s)],
                "Arm.R": [((0, 1, 0), -6 * s)],
                "Tail1": [((0, 0, 1), 12 * s)],
                "Tail2": [((0, 0, 1), 18 * s2), ((1, 0, 0), 7 * s)],
            },
            (0, 0, 0.018 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 5 * s), ((1, 0, 0), 8)],
                "Head": [((0, 0, 1), -4 * s)],
                "Leg.L": [((1, 0, 0), 26 * s)],
                "Leg.R": [((1, 0, 0), -26 * s)],
                "Arm.L": [((1, 0, 0), -20 * s)],
                "Arm.R": [((1, 0, 0), 20 * s)],
                "Wing.L": [((0, 0, 1), 14 * s), ((0, 1, 0), 6 * c)],
                "Wing.R": [((0, 0, 1), -14 * s), ((0, 1, 0), -6 * c)],
                "Tail1": [((0, 0, 1), 15 * s)],
                "Tail2": [((0, 0, 1), -16 * c)],
            },
            (0, 0, 0.034 * abs(s)),
        )

    def attack(t):
        # Anticipation wing-tuck crouch -> roaring fire-wing flare & claw slash -> follow-through
        if t < 0.26:
            w = math.sin(math.pi * 0.5 * (t / 0.26))
            return (
                {
                    "Body": [((1, 0, 0), -15 * w)],
                    "Head": [((1, 0, 0), 8 * w)],
                    "Wing.L": [((0, 0, 1), 22 * w), ((0, 1, 0), 16 * w)],
                    "Wing.R": [((0, 0, 1), -22 * w), ((0, 1, 0), -16 * w)],
                    "Arm.L": [((1, 0, 0), 20 * w)],
                    "Arm.R": [((1, 0, 0), 20 * w)],
                    "Tail1": [((0, 0, 1), -18 * w)],
                },
                (0, 0.07 * w, -0.02 * w),
            )
        u = (t - 0.26) / 0.74
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -15 * blend + 26 * p)],
                "Head": [((1, 0, 0), 8 * blend - 16 * p)],
                "Wing.L": [((0, 0, 1), 22 * blend - 34 * p), ((0, 1, 0), 16 * blend - 24 * p)],
                "Wing.R": [((0, 0, 1), -22 * blend + 34 * p), ((0, 1, 0), -16 * blend + 24 * p)],
                "Arm.L": [((1, 0, 0), 20 * blend - 48 * p), ((0, 0, 1), 24 * p)],
                "Arm.R": [((1, 0, 0), 20 * blend - 48 * p), ((0, 0, 1), -24 * p)],
                "Tail1": [((0, 0, 1), -18 * blend + 28 * p), ((1, 0, 0), -18 * p)],
                "Tail2": [((1, 0, 0), -26 * p)],
            },
            (0, -0.22 * p + 0.07 * blend, 0.10 * p - 0.02 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "Head": [((1, 0, 0), -14 * p), ((0, 0, 1), 12 * sh)],
                "Wing.L": [((0, 0, 1), 26 * p)],
                "Wing.R": [((0, 0, 1), -26 * p)],
                "Tail1": [((1, 0, 0), 16 * p)],
            },
            (0, 0.14 * p, 0.03 * p),
        )

    bake_and_finish(
        "blazojoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.72,
        ortho_scale=1.78,
        face_target=head_c,
    )


# ======================================================================================
# 2. FLORAJOE (Grass) — ~1.22 m evolved Bulbajoe: broad quadruped with blooming lotus
# ======================================================================================
def build_florajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "teal": "#3ea88c",
        "teal_hi": "#62c7ab",
        "teal_dk": "#236b58",
        "spot": "#184f40",
        "trunk": "#7a4a2a",
        "leaf": "#349e46",
        "leaf_hi": "#6fe05a",
        "lotus": "#f25c9b",
        "lotus_hi": "#ff9ac4",
        "gold": "#ffd236",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "bulb", "vine_l", "vine_r", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.35, 0.56)
    head_s = (1.06, 0.96, 0.94)
    col, mat_pal, body = setup_creature("florajoe", "Florajoe", pal, tags, head_c, head_s, seed=201, cowl_main="teal", cowl_accent="teal_dk", cowl_extra=0.022)

    body.tag = "head"
    for side in (1, -1):
        _add_curved_blade(
            body,
            Vector((0.125 * side, -0.30, 0.69)),
            Vector((0.170 * side, -0.27, 0.77)),
            Vector((0.195 * side, -0.23, 0.835)),
            0.092,
            0.072,
            0.044,
            "teal",
            "teal_dk",
            up_hint=Vector((0, -1, 0)),
        )

    # Broad segs=14 frog-dino quadruped body + sculpted hide spots
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.21, 0.11, 0.22, 0.30, 0.30),
            (0.30, 0.10, 0.30, 0.38, 0.37),
            (0.41, 0.09, 0.32, 0.40, 0.39),
            (0.52, 0.10, 0.29, 0.36, 0.35),
            (0.61, 0.12, 0.21, 0.26, 0.26),
        ],
        pf=0.92,
        pb=0.96,
    )
    body.loft(
        [torso_sec.ring(z, 14) for z in torso_sec.z],
        lambda k, i: "teal_hi" if (k <= 2 and i in (0, 1, 13)) else ("teal_dk" if i in (6, 7, 8) else "teal"),
        cap_start="teal_dk",
        cap_end="teal",
    )
    for ox, oy, oz, rx, ry, rz in (
        (0.26, 0.04, 0.44, 0.054, 0.068, 0.048),
        (-0.26, 0.16, 0.42, 0.054, 0.072, 0.048),
        (0.20, 0.36, 0.40, 0.050, 0.058, 0.044),
        (-0.18, -0.06, 0.42, 0.046, 0.056, 0.042),
    ):
        body.sphere((ox, oy, oz), rx, ry, rz, "spot", segs=8, rings=4)

    # Woody trunk + radiating curved palm fronds + double-tier blooming lotus + golden center
    body.tag = "bulb"
    trunk_sec = core.Sec(
        [
            (0.55, 0.14, 0.16, 0.16, 0.16),
            (0.68, 0.14, 0.12, 0.12, 0.12),
            (0.84, 0.14, 0.095, 0.095, 0.095),
        ]
    )
    body.loft([trunk_sec.ring(z, 10) for z in trunk_sec.z], "trunk", cap_start="trunk", cap_end="trunk")

    for i in range(6):
        a = math.radians(i * 60 + 30)
        ca, sa = math.cos(a), math.sin(a)
        _add_curved_blade(
            body,
            Vector((ca * 0.08, 0.14 + sa * 0.08, 0.82)),
            Vector((ca * 0.33, 0.14 + sa * 0.33, 0.90)),
            Vector((ca * 0.58, 0.14 + sa * 0.58, 0.72)),
            0.16,
            0.22,
            0.032,
            "leaf_hi" if i % 2 == 0 else "leaf",
            "leaf",
        )

    for i in range(8):
        a = math.radians(i * 45)
        ca, sa = math.cos(a), math.sin(a)
        _add_curved_blade(
            body,
            Vector((ca * 0.08, 0.14 + sa * 0.08, 0.84)),
            Vector((ca * 0.25, 0.14 + sa * 0.25, 0.99)),
            Vector((ca * 0.36, 0.14 + sa * 0.36, 1.07)),
            0.14,
            0.18,
            0.028,
            "lotus",
            "lotus_hi",
        )

    for i in range(6):
        a = math.radians(i * 60 + 18)
        ca, sa = math.cos(a), math.sin(a)
        _add_curved_blade(
            body,
            Vector((ca * 0.06, 0.14 + sa * 0.06, 0.88)),
            Vector((ca * 0.16, 0.14 + sa * 0.16, 1.06)),
            Vector((ca * 0.19, 0.14 + sa * 0.19, 1.19)),
            0.10,
            0.12,
            0.024,
            "lotus_hi",
            "lotus",
        )

    body.sphere((0.0, 0.14, 1.03), 0.095, 0.095, 0.16, "gold", segs=10, rings=5)

    # Expressive vine-whip buds flanking trunk
    for side, tag in ((1, "vine_l"), (-1, "vine_r")):
        body.tag = tag
        body.limb(
            [
                ((0.18 * side, 0.06, 0.56), 0.028, 0.028),
                ((0.32 * side, -0.02, 0.64), 0.024, 0.024),
                ((0.38 * side, -0.14, 0.74), 0.018, 0.018),
            ],
            "leaf",
            segs=7,
            cap_start="leaf",
            cap_end="leaf_hi",
        )
        _add_curved_blade(
            body,
            Vector((0.38 * side, -0.14, 0.74)),
            Vector((0.36 * side, -0.22, 0.79)),
            Vector((0.30 * side, -0.27, 0.82)),
            0.052,
            0.062,
            0.020,
            "leaf_hi",
            "leaf",
        )

    # 4 heavy grounded quadruped legs (3-segment bent + 3 claws)
    for tag, lx, ly in (("leg_fl", 0.21, -0.15), ("leg_fr", -0.21, -0.15), ("leg_bl", 0.22, 0.32), ("leg_br", -0.22, 0.32)):
        add_quad_leg(body, tag, lx, ly, 0.30, 0.095, 0.088, "teal_dk", "claw")

    core.finalize(body, mat_pal, col, seed=202, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.08, 0.30), (0.0, 0.08, 0.48)),
        ("Body", "Root", (0.0, 0.08, 0.42), (0.0, -0.18, 0.48)),
        ("Head", "Body", (0.0, -0.22, 0.48), (0.0, -0.35, 0.72)),
        ("Bulb", "Body", (0.0, 0.14, 0.56), (0.0, 0.14, 1.15)),
        ("Vine.L", "Bulb", (0.18, 0.06, 0.56), (0.36, -0.22, 0.79)),
        ("Vine.R", "Bulb", (-0.18, 0.06, 0.56), (-0.36, -0.22, 0.79)),
        ("LegFL", "Root", (0.21, -0.15, 0.28), (0.21, -0.15, 0.02)),
        ("LegFR", "Root", (-0.21, -0.15, 0.28), (-0.21, -0.15, 0.02)),
        ("LegBL", "Root", (0.22, 0.32, 0.28), (0.22, 0.32, 0.02)),
        ("LegBR", "Root", (-0.22, 0.32, 0.28), (-0.22, 0.32, 0.02)),
    ]
    arm = core.build_armature_from_spec("Florajoe", bones, col)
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
                "Bulb": [((1, 0, 0), 4.5 * s), ((0, 0, 1), 8 * c)],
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
                "Head": [((1, 0, 0), 3 * abs(s))],
                "LegFL": [((1, 0, 0), 24 * s)],
                "LegBR": [((1, 0, 0), 24 * s)],
                "LegFR": [((1, 0, 0), -24 * s)],
                "LegBL": [((1, 0, 0), -24 * s)],
                "Bulb": [((0, 1, 0), -6 * c)],
                "Vine.L": [((1, 0, 0), 14 * s)],
                "Vine.R": [((1, 0, 0), -14 * s)],
            },
            (0, 0, 0.022 * abs(s)),
        )

    def attack(t):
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
                "Bulb": [((1, 0, 0), -18 * blend + 30 * p)],
                "Vine.L": [((1, 0, 0), 24 * blend - 58 * p), ((0, 0, 1), 22 * blend - 18 * p)],
                "Vine.R": [((1, 0, 0), 24 * blend - 58 * p), ((0, 0, 1), -22 * blend + 18 * p)],
            },
            (0, -0.18 * p + 0.06 * blend, 0.05 * p - 0.02 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -18 * p)],
                "Head": [((1, 0, 0), -12 * p), ((0, 0, 1), 10 * sh)],
                "Bulb": [((1, 0, 0), -20 * p)],
                "Vine.L": [((0, 1, 0), 26 * p)],
                "Vine.R": [((0, 1, 0), -26 * p)],
            },
            (0, 0.11 * p, 0.02 * p),
        )

    bake_and_finish(
        "florajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.62,
        ortho_scale=1.60,
        face_target=head_c,
    )


# ======================================================================================
# 3. HYDROJOE (Water) — ~1.35 m evolved Aquajoe: navy-shell tortoise + hydro-cannons
# ======================================================================================
def build_hydrojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "navy_body": "#2b6eb0",
        "cyan": "#4db8e8",
        "shell": "#1b2e4b",
        "shell_hi": "#2d4c78",
        "rim": "#e8edf2",
        "plastron": "#f0deb0",
        "plastron_dk": "#d4bc84",
        "steel": "#8f9bb0",
        "steel_dk": "#4f596b",
        "water_tip": "#5ce1ff",
        "foam": "#ffffff",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "cannon_l", "cannon_r", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.09, 1.02)
    head_s = (1.02, 0.96, 0.96)
    col, mat_pal, body = setup_creature("hydrojoe", "Hydrojoe", pal, tags, head_c, head_s, seed=301, cowl_main="navy_body", cowl_accent="cyan", cowl_extra=0.020)

    # Dorsal fin crest on top of head cowl
    body.tag = "head"
    _add_curved_blade(
        body,
        Vector((0.0, 0.00, 1.20)),
        Vector((0.0, 0.12, 1.31)),
        Vector((0.0, 0.21, 1.37)),
        0.056,
        0.048,
        0.028,
        "cyan",
        "navy_body",
        up_hint=Vector((0, -1, 0)),
    )

    # Contoured segs=14 plastron with horizontal plates + domed navy shell with beveled rim & hexagonal scutes
    body.tag = "body"
    plas_sec = core.Sec(
        [
            (0.30, -0.01, 0.18, 0.16, 0.16),
            (0.42, -0.02, 0.24, 0.20, 0.19),
            (0.56, -0.02, 0.26, 0.22, 0.21),
            (0.70, -0.03, 0.23, 0.19, 0.18),
            (0.82, -0.04, 0.16, 0.14, 0.14),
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

    body.sphere((0.0, 0.13, 0.59), 0.30, 0.24, 0.33, "shell", segs=14, rings=7)
    rim_in = core.ellipse_ring(0.0, 0.06, 0.58, 0.285, 0.22, 14)
    rim_out = core.ellipse_ring(0.0, 0.06, 0.60, 0.320, 0.255, 14)
    rim_top = core.ellipse_ring(0.0, 0.06, 0.645, 0.310, 0.245, 14)
    body.loft(
        [
            [Vector((p.x, p.y + 0.02, p.z - 0.21 * (p.y < 0))) for p in rim_in],
            [Vector((p.x, p.y + 0.02, p.z - 0.21 * (p.y < 0))) for p in rim_out],
            [Vector((p.x, p.y + 0.02, p.z - 0.21 * (p.y < 0))) for p in rim_top],
        ],
        "rim",
        cap_start="rim",
        cap_end="rim",
    )
    # Hexagonal dorsal scutes across armored carapace
    scute_specs = [
        ((0.0, 0.315, 0.745), 0.105, 0.095, (-0.36, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.355, 0.595), 0.120, 0.110, (0.0, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.315, 0.445), 0.105, 0.095, (0.36, 0.0, 0.0), "shell_hi"),
        ((0.165, 0.285, 0.665), 0.088, 0.082, (-0.22, 0.0, 0.52), "shell"),
        ((-0.165, 0.285, 0.665), 0.088, 0.082, (-0.22, 0.0, -0.52), "shell"),
        ((0.165, 0.285, 0.515), 0.088, 0.082, (0.22, 0.0, 0.52), "shell"),
        ((-0.165, 0.285, 0.515), 0.088, 0.082, (0.22, 0.0, -0.52), "shell"),
    ]
    for c_pt, rx, rz, rot_e, pk in scute_specs:
        c_vec = Vector(c_pt)
        rot_m = Euler(rot_e, "XYZ").to_matrix()
        hex_pts = [
            c_vec + rot_m @ Vector((rx * math.cos(a), 0.0, rz * math.sin(a)))
            for a in (math.pi / 6 + k * math.pi / 3 for k in range(6))
        ]
        body.plate(hex_pts, rot_m @ Vector((0.0, 0.028, 0.0)), pk, "shell")

    # Armored dual shoulder hydro-cannons with recoil collars & glowing water-jet nozzles
    for side, tag in ((1, "cannon_l"), (-1, "cannon_r")):
        body.tag = tag
        body.sphere((0.23 * side, 0.14, 0.84), 0.090, 0.090, 0.085, "steel_dk", segs=10, rings=5)
        body.cone((0.23 * side, 0.14, 0.84), (0.28 * side, -0.06, 0.99), 0.078, "steel_dk", segs=10, r_tip=0.074)
        body.cone((0.275 * side, -0.04, 0.975), (0.29 * side, -0.11, 1.02), 0.086, "steel", segs=10, r_tip=0.084)
        body.cone((0.28 * side, -0.08, 1.00), (0.31 * side, -0.25, 1.10), 0.072, "steel", segs=10, r_tip=0.064)
        body.cone((0.305 * side, -0.23, 1.088), (0.315 * side, -0.27, 1.112), 0.076, "steel_dk", segs=10, r_tip=0.070)
        body.cone((0.31 * side, -0.25, 1.10), (0.325 * side, -0.31, 1.135), 0.054, "water_tip", segs=10, r_tip=0.040)

    # Sturdy armored arms with 3 claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.23 * side, -0.03, 0.70), 0.074, 0.070),
                ((0.34 * side, -0.08, 0.58), 0.064, 0.060),
                ((0.40 * side, -0.19, 0.48), 0.056, 0.052),
            ],
            "navy_body",
            segs=9,
            cap_start="navy_body",
            cap_end="cyan",
        )
        body.sphere((0.405 * side, -0.20, 0.475), 0.054, 0.056, 0.048, "cyan", segs=8, rings=4)
        for dx, dz in ((-0.024, 0.010), (0.0, -0.004), (0.024, 0.010)):
            body.cone((0.405 * side + dx, -0.23, 0.47 + dz), (0.435 * side + dx * 1.2, -0.30, 0.44 + dz), 0.016, "claw", segs=5)

    # Grounded 3-clawed bent tortoise legs
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.16, 0.30, 0.16, 0.110, 0.092, 0.086, "navy_body", "cyan", "claw", (0.14, 0.17, 0.072), 3)

    # Thick multi-ring wave-ridged tail with foam crest
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.22, 0.32), 0.105, 0.105),
            ((0.0, 0.38, 0.33), 0.095, 0.095),
            ((0.0, 0.50, 0.41), 0.078, 0.078),
            ((0.0, 0.56, 0.52), 0.052, 0.052),
            ((0.0, 0.51, 0.59), 0.026, 0.026),
        ],
        "navy_body",
        segs=10,
        cap_start="shell",
        cap_end="foam",
    )
    _add_curved_blade(
        body,
        Vector((0.0, 0.38, 0.38)),
        Vector((0.0, 0.54, 0.48)),
        Vector((0.0, 0.50, 0.62)),
        0.048,
        0.058,
        0.024,
        "foam",
        "cyan",
        up_hint=Vector((1, 0, 0)),
    )

    core.finalize(body, mat_pal, col, seed=302, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.32), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.04, 0.84)),
        ("Head", "Body", (0.0, -0.06, 0.84), (0.0, -0.09, 1.20)),
        ("Cannon.L", "Body", (0.23, 0.14, 0.84), (0.32, -0.28, 1.12)),
        ("Cannon.R", "Body", (-0.23, 0.14, 0.84), (-0.32, -0.28, 1.12)),
        ("Tail", "Root", (0.0, 0.22, 0.32), (0.0, 0.54, 0.48)),
        ("Arm.L", "Body", (0.23, -0.03, 0.70), (0.40, -0.19, 0.48)),
        ("Arm.R", "Body", (-0.23, -0.03, 0.70), (-0.40, -0.19, 0.48)),
        ("Leg.L", "Root", (0.16, 0.0, 0.30), (0.17, -0.04, 0.04)),
        ("Leg.R", "Root", (-0.16, 0.0, 0.30), (-0.17, -0.04, 0.04)),
    ]
    arm = core.build_armature_from_spec("Hydrojoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "cannon_l": "Cannon.L",
                "cannon_r": "Cannon.R",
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
                "Head": [((0, 0, 1), 4.5 * c)],
                "Cannon.L": [((1, 0, 0), 5 * s)],
                "Cannon.R": [((1, 0, 0), 5 * s)],
                "Arm.L": [((0, 1, 0), 8 * s)],
                "Arm.R": [((0, 1, 0), -8 * s)],
                "Tail": [((0, 0, 1), 12 * s)],
            },
            (0, 0, 0.015 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 5.5 * s), ((1, 0, 0), 4)],
                "Leg.L": [((1, 0, 0), 24 * s)],
                "Leg.R": [((1, 0, 0), -24 * s)],
                "Arm.L": [((1, 0, 0), -20 * s), ((0, 1, 0), 6 * c)],
                "Arm.R": [((1, 0, 0), 20 * s), ((0, 1, 0), -6 * c)],
                "Cannon.L": [((1, 0, 0), 6 * c)],
                "Cannon.R": [((1, 0, 0), -6 * c)],
                "Tail": [((0, 0, 1), 16 * s)],
            },
            (0, 0, 0.028 * abs(s)),
        )

    def attack(t):
        # Anticipation brace forward -> dual hydro-cannon recoil burst -> settle
        if t < 0.25:
            w = math.sin(math.pi * 0.5 * (t / 0.25))
            return (
                {
                    "Body": [((1, 0, 0), 16 * w)],
                    "Head": [((1, 0, 0), -10 * w)],
                    "Cannon.L": [((1, 0, 0), 20 * w)],
                    "Cannon.R": [((1, 0, 0), 20 * w)],
                    "Arm.L": [((1, 0, 0), -26 * w)],
                    "Arm.R": [((1, 0, 0), -26 * w)],
                },
                (0, -0.08 * w, -0.02 * w),
            )
        u = (t - 0.25) / 0.75
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), 16 * blend - 14 * p)],
                "Head": [((1, 0, 0), -10 * blend + 6 * p)],
                "Cannon.L": [((1, 0, 0), 20 * blend - 26 * p)],
                "Cannon.R": [((1, 0, 0), 20 * blend - 26 * p)],
                "Arm.L": [((1, 0, 0), -26 * blend - 34 * p)],
                "Arm.R": [((1, 0, 0), -26 * blend - 34 * p)],
                "Tail": [((1, 0, 0), 24 * p)],
            },
            (0, 0.14 * p - 0.08 * blend, 0.04 * p - 0.02 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "Head": [((1, 0, 0), -10 * p), ((0, 0, 1), 10 * sh)],
                "Cannon.L": [((1, 0, 0), -18 * p)],
                "Cannon.R": [((1, 0, 0), -18 * p)],
                "Arm.L": [((0, 1, 0), -24 * p)],
                "Arm.R": [((0, 1, 0), 24 * p)],
            },
            (0, 0.14 * p, 0.02 * p),
        )

    bake_and_finish(
        "hydrojoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.68,
        ortho_scale=1.60,
        face_target=head_c,
    )


# ======================================================================================
# 4. THUNDAJOE (Electric) — ~1.20 m evolved Voltajoe: thunder-fox + forked bolt tail
# ======================================================================================
def build_thundajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "amber": "#f59e0b",
        "gold": "#ffd43b",
        "cream": "#fff3d1",
        "cheek": "#e6392e",
        "brown": "#5c3317",
        "tip": "#1f1d24",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.06, 0.88)
    head_s = (0.98, 0.94, 0.92)
    col, mat_pal, body = setup_creature("thundajoe", "Thundajoe", pal, tags, head_c, head_s, seed=401, cowl_main="amber", cowl_accent="gold", cowl_extra=0.020)

    # Cheek fur tufts + red electric cheek pouches + swept dark-tipped fox ears
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.160 * side, -0.065, 0.840), 0.046, 0.040, 0.042, "gold", segs=8, rings=4)
        body.cone((0.180 * side, -0.055, 0.838), (0.225 * side, -0.030, 0.858), 0.026, "amber", segs=5)
        body.sphere((0.132 * side, -0.120, 0.820), 0.038, 0.028, 0.035, "cheek", segs=8, rings=5)
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        body.limb(
            [
                ((0.105 * side, 0.02, 1.01), 0.052, 0.046),
                ((0.185 * side, 0.055, 1.09), 0.048, 0.040),
                ((0.250 * side, 0.085, 1.155), 0.034, 0.028),
            ],
            "amber",
            segs=8,
            cap_start="amber",
            cap_end="gold",
        )
        body.cone((0.250 * side, 0.085, 1.155), (0.335 * side, 0.125, 1.245), (0.034, 0.028), "tip", segs=8)

    # Sleek segs=14 orange-gold fox torso + spiky cream chest ruff + contoured brown back stripes
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.26, 0.02, 0.16, 0.15, 0.17),
            (0.38, 0.02, 0.195, 0.175, 0.195),
            (0.50, 0.01, 0.185, 0.165, 0.185),
            (0.61, 0.00, 0.165, 0.145, 0.165),
            (0.70, -0.01, 0.135, 0.120, 0.135),
            (0.76, -0.02, 0.110, 0.100, 0.115),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso_sec.ring(z, 14) for z in torso_sec.z], lambda _k, i: "cream" if i in (0, 1, 13) else "amber", cap_start="amber", cap_end="gold")
    for ang in (-38, 0, 38):
        a = math.radians(ang)
        _add_curved_blade(
            body,
            Vector((math.sin(a) * 0.11, -0.13, 0.69)),
            Vector((math.sin(a) * 0.18, -0.19, 0.63)),
            Vector((math.sin(a) * 0.23, -0.23, 0.56)),
            0.068,
            0.056,
            0.028,
            "cream",
            "gold",
            up_hint=Vector((0, -1, 0)),
        )
    for stripe_z, stripe_y, w_half in ((0.41, 0.195, 0.12), (0.54, 0.180, 0.105)):
        body.limb(
            [
                ((-w_half, stripe_y - 0.044, stripe_z), 0.020, 0.020),
                ((-w_half * 0.5, stripe_y - 0.012, stripe_z + 0.005), 0.022, 0.022),
                ((0.0, stripe_y, stripe_z + 0.008), 0.024, 0.024),
                ((w_half * 0.5, stripe_y - 0.012, stripe_z + 0.005), 0.022, 0.022),
                ((w_half, stripe_y - 0.044, stripe_z), 0.020, 0.020),
            ],
            "brown",
            segs=6,
            cap_start="brown",
            cap_end="brown",
        )

    # Nimble arms with rounded forepaws & swift grounded bent legs
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.15 * side, -0.03, 0.64), 0.050, 0.050),
                ((0.21 * side, -0.08, 0.59), 0.042, 0.042),
                ((0.24 * side, -0.14, 0.54), 0.038, 0.038),
            ],
            "amber",
            segs=8,
            cap_start="amber",
            cap_end="gold",
        )
        body.sphere((0.245 * side, -0.15, 0.535), 0.038, 0.040, 0.034, "gold", segs=8, rings=4)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.12, 0.30, 0.16, 0.088, 0.066, 0.056, "amber", "gold", None, (0.105, 0.175, 0.058), 3)

    # Huge beveled forked lightning bolt tail!
    body.tag = "tail"
    main_segs = [
        ((0.0, 0.16, 0.34), (0.04, 0.30, 0.48), 0.036, "brown"),
        ((0.04, 0.30, 0.48), (-0.03, 0.28, 0.62), 0.046, "amber"),
        ((-0.03, 0.28, 0.62), (0.03, 0.44, 0.78), 0.058, "gold"),
    ]
    fork_l = [
        ((0.03, 0.44, 0.78), (0.14, 0.56, 0.96), 0.056, "gold"),
        ((0.14, 0.56, 0.96), (0.24, 0.68, 1.18), 0.074, "gold"),
    ]
    fork_r = [
        ((0.03, 0.44, 0.78), (-0.12, 0.54, 0.92), 0.052, "amber"),
        ((-0.12, 0.54, 0.92), (-0.22, 0.66, 1.12), 0.068, "gold"),
    ]
    add_lightning_segments(body, main_segs + fork_l + fork_r)

    core.finalize(body, mat_pal, col, seed=402, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.48)),
        ("Body", "Root", (0.0, 0.0, 0.48), (0.0, -0.02, 0.72)),
        ("Head", "Body", (0.0, -0.04, 0.72), (0.0, -0.06, 1.02)),
        ("Ear.L", "Head", (0.105, 0.02, 1.01), (0.335, 0.125, 1.245)),
        ("Ear.R", "Head", (-0.105, 0.02, 1.01), (-0.335, 0.125, 1.245)),
        ("Tail", "Root", (0.0, 0.16, 0.34), (0.02, 0.52, 0.92)),
        ("Arm.L", "Body", (0.15, -0.03, 0.64), (0.245, -0.15, 0.535)),
        ("Arm.R", "Body", (-0.15, -0.03, 0.64), (-0.245, -0.15, 0.535)),
        ("Leg.L", "Root", (0.12, 0.0, 0.28), (0.13, -0.04, 0.03)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.28), (-0.13, -0.04, 0.03)),
    ]
    arm = core.build_armature_from_spec("Thundajoe", bones, col)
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
                "Ear.L": [((0, 1, 0), 9 * s + 5 * twitch)],
                "Ear.R": [((0, 1, 0), -9 * s)],
                "Arm.L": [((1, 0, 0), 6 * s)],
                "Arm.R": [((1, 0, 0), -6 * s)],
                "Tail": [((0, 1, 0), 15 * s), ((0, 0, 1), 7 * c)],
            },
            (0, 0, 0.018 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        hop = abs(s)
        return (
            {
                "Body": [((1, 0, 0), 12 * hop), ((0, 1, 0), 4 * s)],
                "Head": [((1, 0, 0), -5 * hop)],
                "Leg.L": [((1, 0, 0), 28 * s)],
                "Leg.R": [((1, 0, 0), -28 * s)],
                "Arm.L": [((1, 0, 0), -22 * s)],
                "Arm.R": [((1, 0, 0), 22 * s)],
                "Ear.L": [((1, 0, 0), -12 * hop)],
                "Ear.R": [((1, 0, 0), -12 * hop)],
                "Tail": [((0, 1, 0), 20 * s)],
            },
            (0, 0, 0.056 * hop),
        )

    def attack(t):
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
                "Body": [((1, 0, 0), -16 * blend + 25 * p)],
                "Head": [((1, 0, 0), 10 * blend - 14 * p)],
                "Ear.L": [((1, 0, 0), 18 * blend - 28 * p)],
                "Ear.R": [((1, 0, 0), 18 * blend - 28 * p)],
                "Arm.L": [((1, 0, 0), -34 * p)],
                "Arm.R": [((1, 0, 0), -34 * p)],
                "Tail": [((0, 0, 1), -24 * blend + 34 * math.sin(4 * math.pi * u))],
            },
            (0, -0.24 * p + 0.07 * blend, 0.13 * p - 0.03 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(4 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "Head": [((0, 0, 1), 12 * sh)],
                "Ear.L": [((0, 1, 0), 30 * p)],
                "Ear.R": [((0, 1, 0), -30 * p)],
                "Tail": [((0, 1, 0), 20 * sh)],
            },
            (0, 0.13 * p, 0.03 * p),
        )

    bake_and_finish(
        "thundajoe",
        col,
        arm,
        [("Idle", 2.2, idle), ("Walk", 0.75, walk), ("Attack", 0.85, attack), ("Hit", 0.6, hit)],
        "Root",
        target_z=0.64,
        ortho_scale=1.52,
        face_target=head_c,
    )


# ======================================================================================
# 5. TITANOJOE (Rock/Ground) — ~1.58 m obsidian & amethyst crystal colossus
# ======================================================================================
def build_titanojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "obsidian": "#23202b",
        "basalt": "#3c374a",
        "basalt_hi": "#5b546e",
        "amethyst": "#9d4edd",
        "amethyst_hi": "#dfb0ff",
    }
    tags = ["root", "body", "head", "orbit", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.24, 1.02)
    head_s = (1.14, 0.82, 1.08)
    col, mat_pal, body = setup_creature("titanojoe", "Titanojoe", pal, tags, head_c, head_s, seed=501, cowl_main=None)

    # Massive chiseled obsidian colossus torso wrapping behind Joe's face
    body.tag = "body"
    colossus_sec = core.Sec(
        [
            (0.42, 0.06, 0.28, 0.24, 0.26),
            (0.66, 0.06, 0.42, 0.30, 0.36),
            (0.92, 0.07, 0.48, 0.32, 0.40),
            (1.16, 0.08, 0.42, 0.28, 0.36),
            (1.32, 0.08, 0.26, 0.20, 0.25),
        ],
        pf=0.60,
        pb=0.70,
    )
    rings = [colossus_sec.ring(z, 12) for z in colossus_sec.z]
    body.loft(
        rings,
        lambda k, i: "basalt_hi" if (k + i) % 3 == 0 else ("obsidian" if (k + i) % 3 == 2 else "basalt"),
        cap_start="obsidian",
        cap_end="basalt_hi",
    )
    # Beveled obsidian chest & shoulder armor slabs + glowing amethyst mineral veins
    body.plate(
        [Vector((-0.22, -0.22, 0.66)), Vector((0.22, -0.22, 0.66)), Vector((0.28, -0.16, 0.50)), Vector((-0.28, -0.16, 0.50))],
        Vector((0.0, -0.05, -0.01)),
        "basalt_hi",
        "obsidian",
    )
    for sx in (1, -1):
        body.limb(
            [((0.30 * sx, -0.12, 0.78), 0.022, 0.020), ((0.18 * sx, -0.24, 0.66), 0.024, 0.020), ((0.0, -0.26, 0.58), 0.022, 0.018)],
            "amethyst",
            segs=5,
            cap_start="amethyst_hi",
            cap_end="amethyst_hi",
        )

    # Crown & shoulder hexagonal amethyst crystal spires peaking at ~1.58 m
    crystals = [
        ((0.0, 0.08, 1.28), (0.0, 0.10, 1.58), 0.085, "amethyst_hi"),
        ((0.18, 0.11, 1.24), (0.32, 0.15, 1.50), 0.068, "amethyst"),
        ((-0.18, 0.11, 1.24), (-0.32, 0.15, 1.50), 0.068, "amethyst"),
        ((0.36, 0.10, 1.06), (0.54, 0.14, 1.28), 0.064, "amethyst_hi"),
        ((-0.36, 0.10, 1.06), (-0.54, 0.14, 1.28), 0.064, "amethyst_hi"),
    ]
    for base, tip, r, pk in crystals:
        body.cone(base, tip, r, pk, segs=6)

    # Heavy obsidian shoulder boulders, bent forearms & sculpted 4-fingered fists
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.octa((0.54 * side, 0.00, 0.94), 0.135, 0.135, 0.145, "basalt")
        body.limb(
            [
                ((0.55 * side, -0.02, 0.90), 0.105, 0.105),
                ((0.60 * side, -0.04, 0.76), 0.098, 0.098),
                ((0.62 * side, -0.12, 0.64), 0.110, 0.110),
            ],
            "obsidian",
            segs=8,
            cap_start="basalt",
            cap_end="basalt_hi",
        )
        fx, fy, fz = 0.63 * side, -0.15, 0.56
        body.box((fx, fy, fz), 0.18, 0.19, 0.16, "basalt_hi", rot_euler=(0.14, 0.10 * side, 0.18 * side))
        body.box((fx - 0.08 * side, fy - 0.05, fz + 0.03), 0.06, 0.08, 0.06, "basalt", rot_euler=(0.2, 0.0, -0.3 * side))
        for i, dx in enumerate((-0.054, 0.0, 0.054)):
            body.box((fx + dx, fy - 0.085, fz - 0.02), 0.048, 0.068, 0.085, "basalt" if i == 1 else "obsidian", rot_euler=(0.30, 0.0, 0.1 * side))
        body.cone((0.66 * side, -0.16, 0.65), (0.76 * side, -0.14, 0.78), 0.048, "amethyst", segs=6)

    # Massive bent pillar legs grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.20, 0.46, 0.22, 0.13, 0.12, 0.11, "obsidian", "basalt", None, (0.18, 0.22, 0.09), 0)

    # Orbiting crystal-stone shards around the colossus
    body.tag = "orbit"
    for ang in (25, 145, 225, 320):
        a = math.radians(ang)
        ox, oy = math.cos(a) * 0.76, math.sin(a) * 0.56 + 0.06
        oz = 0.86 + 0.14 * math.sin(a * 2)
        body.octa((ox, oy, oz), 0.085, 0.085, 0.11, "basalt_hi" if ang % 2 else "amethyst")

    core.finalize(body, mat_pal, col, seed=502, jitter=0.042, shade_min=0.70)

    bones = [
        ("Root", None, (0.0, 0.0, 0.40), (0.0, 0.0, 0.66)),
        ("Body", "Root", (0.0, 0.04, 0.66), (0.0, 0.04, 1.24)),
        ("Head", "Body", (0.0, -0.24, 0.90), (0.0, -0.24, 1.16)),
        ("Orbit", "Body", (0.0, 0.06, 0.86), (0.0, 0.06, 1.06)),
        ("Arm.L", "Body", (0.52, 0.00, 0.94), (0.63, -0.14, 0.56)),
        ("Arm.R", "Body", (-0.52, 0.00, 0.94), (-0.63, -0.14, 0.56)),
        ("Leg.L", "Root", (0.20, 0.02, 0.44), (0.21, -0.02, 0.04)),
        ("Leg.R", "Root", (-0.20, 0.02, 0.44), (-0.21, -0.02, 0.04)),
    ]
    arm = core.build_armature_from_spec("Titanojoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {"root": "Root", "body": "Body", "head": "Head", "orbit": "Orbit", "arm_l": "Arm.L", "arm_r": "Arm.R", "leg_l": "Leg.L", "leg_r": "Leg.R"}
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 2.5 * s)],
                "Orbit": [((0, 0, 1), 360 * t)],
                "Arm.L": [((1, 0, 0), 7 * s)],
                "Arm.R": [((1, 0, 0), -7 * s)],
            },
            (0, 0, 0.015 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 5.5 * s), ((1, 0, 0), 5)],
                "Leg.L": [((1, 0, 0), 22 * s)],
                "Leg.R": [((1, 0, 0), -22 * s)],
                "Arm.L": [((1, 0, 0), -20 * s)],
                "Arm.R": [((1, 0, 0), 20 * s)],
                "Orbit": [((0, 0, 1), 360 * t)],
            },
            (0, 0, 0.032 * abs(s)),
        )

    def attack(t):
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Arm.L": [((1, 0, 0), 24 * w), ((0, 1, 0), -20 * w)],
                    "Arm.R": [((1, 0, 0), 24 * w), ((0, 1, 0), 20 * w)],
                    "Orbit": [((0, 0, 1), 360 * t)],
                },
                (0, 0.08 * w, 0.03 * w),
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 24 * p)],
                "Arm.L": [((1, 0, 0), 24 * blend - 72 * p), ((0, 0, 1), 22 * p)],
                "Arm.R": [((1, 0, 0), 24 * blend - 72 * p), ((0, 0, 1), -22 * p)],
                "Orbit": [((0, 0, 1), 360 * t)],
            },
            (0, -0.24 * p + 0.08 * blend, 0.09 * p + 0.03 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -18 * p), ((0, 0, 1), 8 * sh)],
                "Arm.L": [((0, 1, 0), -24 * p)],
                "Arm.R": [((0, 1, 0), 24 * p)],
            },
            (0, 0.14 * p, 0.02 * p),
        )

    bake_and_finish(
        "titanojoe",
        col,
        arm,
        [("Idle", 2.6, idle), ("Walk", 0.95, walk), ("Attack", 1.0, attack), ("Hit", 0.7, hit)],
        "Root",
        target_z=0.80,
        ortho_scale=1.96,
        face_target=head_c,
        face_ortho=0.64,
    )


# ======================================================================================
# 6. GALEJOE (Flying) — ~1.48 m evolved Aerojoe: royal-blue & gold sky-griffin/eagle
# ======================================================================================
def build_galejoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "royal": "#214ec4",
        "royal_dk": "#153282",
        "sky": "#66b2ff",
        "cream": "#f6f0e4",
        "gold": "#f4b918",
        "talon_tip": "#2c2830",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    head_c = (0.0, -0.08, 1.12)
    head_s = (1.00, 0.96, 0.94)
    col, mat_pal, body = setup_creature("galejoe", "Galejoe", pal, tags, head_c, head_s, seed=601, cowl_main="royal", cowl_accent="gold", cowl_extra=0.022)

    # Swept multi-feather golden crest & layered royal ear plumes peaking ~1.48 m
    body.tag = "head"
    for ox, oy, oz, tx, ty, tz, pk in (
        (0.0, 0.02, 1.28, 0.0, 0.18, 1.49, "gold"),
        (0.045, 0.04, 1.27, 0.08, 0.20, 1.44, "sky"),
        (-0.045, 0.04, 1.27, -0.08, 0.20, 1.44, "sky"),
    ):
        _add_curved_blade(
            body,
            Vector((ox, oy, oz)),
            Vector(((ox + tx) * 0.5, (oy + ty) * 0.5, (oz + tz) * 0.5 + 0.02)),
            Vector((tx, ty, tz)),
            0.064,
            0.056,
            0.026,
            pk,
            "royal_dk",
            up_hint=Vector((0, -1, 0)),
        )
    for side in (1, -1):
        _add_curved_blade(
            body,
            Vector((0.12 * side, -0.02, 1.25)),
            Vector((0.20 * side, 0.05, 1.35)),
            Vector((0.28 * side, 0.12, 1.44)),
            0.072,
            0.060,
            0.030,
            "royal_dk",
            "sky",
            up_hint=Vector((0, -1, 0)),
        )
        _add_curved_blade(
            body,
            Vector((0.14 * side, -0.04, 1.22)),
            Vector((0.20 * side, 0.02, 1.30)),
            Vector((0.26 * side, 0.08, 1.37)),
            0.050,
            0.044,
            0.022,
            "gold",
            "royal",
            up_hint=Vector((0, -1, 0)),
        )

    # Noble segs=14 griffin/eagle torso + golden shoulder pauldrons
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.35, 0.05, 0.15, 0.14, 0.16),
            (0.50, 0.03, 0.23, 0.20, 0.22),
            (0.65, 0.01, 0.24, 0.21, 0.23),
            (0.80, -0.01, 0.21, 0.18, 0.20),
            (0.94, -0.03, 0.15, 0.14, 0.15),
        ],
        pf=0.92,
        pb=1.0,
    )
    body.loft([torso_sec.ring(z, 14) for z in torso_sec.z], lambda _k, i: "cream" if i in (0, 1, 2, 12, 13) else "royal", cap_start="royal_dk", cap_end="royal")
    for side in (1, -1):
        body.octa((0.21 * side, -0.01, 0.84), 0.088, 0.098, 0.072, "gold")

    # Wide swept sky-griffin wings with fanned secondary & primary flight feathers
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        body.limb(
            [((0.18 * side, 0.00, 0.85), 0.038, 0.032), ((0.54 * side, 0.05, 0.93), 0.032, 0.026), ((0.90 * side, 0.15, 0.85), 0.022, 0.018)],
            "gold",
            segs=7,
            cap_start="gold",
            cap_end="gold",
        )
        w_pts = [
            Vector((0.18 * side, 0.02, 0.84)),
            Vector((0.52 * side, 0.06, 0.92)),
            Vector((0.88 * side, 0.15, 0.84)),
            Vector((0.72 * side, 0.21, 0.65)),
            Vector((0.24 * side, 0.12, 0.62)),
        ]
        body.plate(w_pts, Vector((0.0, 0.028, -0.026)), "royal", "sky")
        for idx in range(4):
            u = idx / 3.0
            bx = (0.26 + u * 0.34) * side
            by = 0.10 + u * 0.04
            bz = 0.75 + u * 0.04
            tx = (0.30 + u * 0.42) * side
            ty = 0.22 + u * 0.04
            tz = 0.54 + u * 0.03
            _add_curved_blade(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5, (by + ty) * 0.5, (bz + tz) * 0.5 + 0.02)),
                Vector((tx, ty, tz)),
                0.095,
                0.105,
                0.024,
                "royal" if idx % 2 == 0 else "sky",
                "royal_dk",
            )
        for idx in range(5):
            u = idx / 4.0
            bx = (0.60 + u * 0.24) * side
            by = 0.12 + u * 0.03
            bz = 0.80 - u * 0.04
            tx = (0.90 + (1.0 - abs(u - 0.35)) * 0.24) * side
            ty = 0.24 + u * 0.07
            tz = 0.78 - u * 0.22
            _add_curved_blade(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5, (by + ty) * 0.5 - 0.01, (bz + tz) * 0.5 + 0.02)),
                Vector((tx, ty, tz)),
                0.082,
                0.088,
                0.022,
                "gold" if idx == 0 else ("sky" if idx % 2 == 0 else "royal"),
                "royal_dk",
            )

    # 5 fanned regal tail feathers
    body.tag = "tail"
    for idx, p_key in enumerate(("royal_dk", "sky", "gold", "sky", "royal_dk")):
        ang = (idx - 2) * 0.24
        tx = math.sin(ang) * 0.30
        ty = 0.48 + math.cos(ang) * 0.05
        tz = 0.26 - abs(idx - 2) * 0.02
        _add_curved_blade(
            body,
            Vector((tx * 0.25, 0.18, 0.40)),
            Vector((tx * 0.65, 0.34, 0.34)),
            Vector((tx, ty, tz)),
            0.082,
            0.095,
            0.024,
            p_key,
            "royal_dk",
        )

    # Curved golden raptor talons grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.limb(
            [
                ((0.125 * side, 0.01, 0.38), 0.074, 0.076),
                ((0.140 * side, -0.025, 0.22), 0.048, 0.050),
                ((0.140 * side, 0.018, 0.11), 0.034, 0.036),
                ((0.140 * side, -0.015, 0.030), 0.032, 0.038),
            ],
            "gold",
            segs=8,
            cap_start="royal_dk",
            cap_end="gold",
        )
        for ang in (-0.40, 0.0, 0.40):
            dx = math.sin(ang) * 0.072
            dy = -0.082 * math.cos(ang)
            mid_pt = (0.140 * side + dx * 0.6, -0.022 + dy * 0.6, 0.028)
            tip_pt = (0.140 * side + dx, -0.022 + dy, 0.014)
            body.limb(
                [((0.140 * side, -0.022, 0.028), 0.016, 0.016), (mid_pt, 0.014, 0.014), (tip_pt, 0.010, 0.010)],
                "gold",
                segs=5,
                cap_end="gold",
            )
            body.cone(tip_pt, (0.140 * side + dx * 1.30, -0.022 + dy * 1.34, 0.004), 0.011, "talon_tip", segs=5)
        body.cone((0.140 * side, 0.005, 0.026), (0.140 * side, 0.078, 0.006), 0.015, "gold", segs=5)

    core.finalize(body, mat_pal, col, seed=602, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.38), (0.0, 0.0, 0.58)),
        ("Body", "Root", (0.0, 0.0, 0.58), (0.0, -0.03, 0.94)),
        ("Head", "Body", (0.0, -0.05, 0.94), (0.0, -0.08, 1.28)),
        ("Wing.L", "Body", (0.18, 0.02, 0.84), (0.94, 0.16, 0.80)),
        ("Wing.R", "Body", (-0.18, 0.02, 0.84), (-0.94, 0.16, 0.80)),
        ("Tail", "Root", (0.0, 0.18, 0.40), (0.0, 0.44, 0.28)),
        ("Leg.L", "Root", (0.125, 0.01, 0.38), (0.14, -0.02, 0.03)),
        ("Leg.R", "Root", (-0.125, 0.01, 0.38), (-0.14, -0.02, 0.03)),
    ]
    arm = core.build_armature_from_spec("Galejoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict({"root": "Root", "body": "Body", "head": "Head", "wing_l": "Wing.L", "wing_r": "Wing.R", "tail": "Tail", "leg_l": "Leg.L", "leg_r": "Leg.R"}),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 3.5 * s)],
                "Head": [((0, 0, 1), 6 * c)],
                "Wing.L": [((0, 1, 0), 15 * s), ((0, 0, 1), -4 * c)],
                "Wing.R": [((0, 1, 0), -15 * s), ((0, 0, 1), 4 * c)],
                "Tail": [((1, 0, 0), 9 * s)],
            },
            (0, 0, 0.02 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        flap = math.sin(4 * math.pi * t)
        flap_lag = math.sin(4 * math.pi * t - 0.5)
        return (
            {
                "Body": [((1, 0, 0), 12 + 4 * flap)],
                "Wing.L": [((0, 1, 0), 34 * flap), ((0, 0, 1), 10 * flap_lag)],
                "Wing.R": [((0, 1, 0), -34 * flap), ((0, 0, 1), -10 * flap_lag)],
                "Leg.L": [((1, 0, 0), 22 * s)],
                "Leg.R": [((1, 0, 0), -22 * s)],
                "Tail": [((1, 0, 0), 12 * flap_lag)],
            },
            (0, 0, 0.07 + 0.042 * flap),
        )

    def attack(t):
        if t < 0.25:
            w = math.sin(math.pi * 0.5 * (t / 0.25))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w)],
                    "Wing.L": [((0, 1, 0), 32 * w), ((0, 0, 1), -18 * w)],
                    "Wing.R": [((0, 1, 0), -32 * w), ((0, 0, 1), 18 * w)],
                    "Tail": [((1, 0, 0), -16 * w)],
                },
                (0, 0.07 * w, 0.09 * w),
            )
        u = (t - 0.25) / 0.75
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 28 * p)],
                "Head": [((1, 0, 0), -16 * p)],
                "Wing.L": [((0, 1, 0), 32 * blend - 42 * p), ((0, 0, 1), -18 * blend + 26 * p)],
                "Wing.R": [((0, 1, 0), -32 * blend + 42 * p), ((0, 0, 1), 18 * blend - 26 * p)],
                "Leg.L": [((1, 0, 0), -34 * p)],
                "Leg.R": [((1, 0, 0), -34 * p)],
            },
            (0, -0.26 * p + 0.07 * blend, 0.16 * p + 0.09 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((0, 0, 1), 10 * sh)],
                "Wing.L": [((0, 1, 0), 38 * p)],
                "Wing.R": [((0, 1, 0), -38 * p)],
            },
            (0, 0.14 * p, 0.04 * p),
        )

    bake_and_finish(
        "galejoe",
        col,
        arm,
        [("Idle", 2.2, idle), ("Walk", 0.8, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.76,
        ortho_scale=2.18,
        face_target=head_c,
    )


# ======================================================================================
# 7. SPECTRAJOE (Ghost/Poison) — #094 Gengarjoe: plump deep-violet Gengar + Joe's face
# ======================================================================================
def build_spectrajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "gengar_deep": "#1d0b33",
        "gengar_dk": "#2e144a",
        "gengar": "#4e2a78",
        "gengar_hi": "#6e3fa3",
        "claw": "#dcd6ee",
        "aura": "#a855f7",
    }
    tags = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.14, 0.64)
    head_s = (1.02, 0.94, 0.94)
    col, mat_pal, body = setup_creature("spectrajoe", "Spectrajoe", pal, tags, head_c, head_s, seed=701, cowl_main="gengar", cowl_accent="gengar_dk", cowl_extra=0.024)

    # Tall pointed faceted Gengar ears & upper head ridge spikes
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.14 * side, -0.05, 0.77), (0.36 * side, 0.10, 1.11), 0.095, "gengar", segs=8)
        body.cone((0.16 * side, -0.06, 0.78), (0.31 * side, 0.05, 1.02), 0.052, "gengar_deep", segs=6)
    for ox, oy, oz, tx, ty, tz, r, pk in (
        (0.0, -0.02, 0.84, 0.0, 0.08, 1.06, 0.056, "gengar_hi"),
        (0.06, 0.02, 0.81, 0.10, 0.14, 0.98, 0.044, "gengar_dk"),
        (-0.06, 0.02, 0.81, -0.10, 0.14, 0.98, 0.044, "gengar_dk"),
        (0.0, 0.06, 0.77, 0.0, 0.22, 0.94, 0.056, "gengar_dk"),
    ):
        body.cone((ox, oy, oz), (tx, ty, tz), r, pk, segs=6)

    # Plump round segs=16 deep-violet Gengar body + jagged dorsal back-spikes
    body.tag = "body"
    body.sphere((0.0, 0.05, 0.44), 0.32, 0.24, 0.31, "gengar", segs=16, rings=8)
    for z_b, y_b, z_t, y_t, r, pk in (
        (0.66, 0.17, 0.79, 0.35, 0.058, "gengar_hi"),
        (0.56, 0.22, 0.65, 0.42, 0.056, "gengar"),
        (0.46, 0.25, 0.51, 0.43, 0.050, "gengar_dk"),
        (0.36, 0.25, 0.38, 0.40, 0.042, "aura"),
    ):
        body.cone((0.0, y_b, z_b), (0.0, y_t, z_t), r, pk, segs=6)

    # Two bent clawed arms with 3 claws each
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.26 * side, -0.02, 0.46), 0.090, 0.090),
                ((0.36 * side, -0.07, 0.42), 0.078, 0.078),
                ((0.44 * side, -0.16, 0.36), 0.066, 0.066),
            ],
            "gengar_hi",
            segs=9,
            cap_start="gengar",
            cap_end="gengar_hi",
        )
        for dz, dy in ((-0.026, 0.01), (0.0, -0.012), (0.026, 0.01)):
            body.cone((0.44 * side, -0.17 + dy, 0.36 + dz), (0.52 * side, -0.24 + dy, 0.34 + dz * 1.4), 0.020, "claw", segs=5)

    # Two sturdy bent legs grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.16, 0.28, 0.14, 0.115, 0.102, 0.092, "gengar", "gengar_dk", "claw", (0.14, 0.18, 0.064), 3)

    # Short stubby pointed tail at rear
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.23, 0.22), 0.098, 0.098),
            ((0.0, 0.35, 0.23), 0.066, 0.066),
            ((0.0, 0.47, 0.27), 0.012, 0.012),
        ],
        "gengar_dk",
        segs=9,
        cap_start="gengar",
        cap_end="aura",
    )

    core.finalize(body, mat_pal, col, seed=702, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.18), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (0.0, -0.04, 0.54)),
        ("Head", "Body", (0.0, -0.10, 0.54), (0.0, -0.14, 0.90)),
        ("Tail", "Root", (0.0, 0.23, 0.22), (0.0, 0.47, 0.27)),
        ("Arm.L", "Body", (0.26, -0.02, 0.46), (0.45, -0.16, 0.36)),
        ("Arm.R", "Body", (-0.26, -0.02, 0.46), (-0.45, -0.16, 0.36)),
        ("Leg.L", "Root", (0.165, 0.0, 0.20), (0.175, -0.05, 0.02)),
        ("Leg.R", "Root", (-0.165, 0.0, 0.20), (-0.175, -0.05, 0.02)),
    ]
    arm = core.build_armature_from_spec("Spectrajoe", bones, col)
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
                "Body": [((0, 0, 1), 6 * c), ((1, 0, 0), 3.5 * s)],
                "Head": [((1, 0, 0), 4 * s), ((0, 0, 1), -3 * c)],
                "Arm.L": [((0, 1, 0), 12 * s)],
                "Arm.R": [((0, 1, 0), -12 * s)],
                "Tail": [((0, 0, 1), 18 * s)],
            },
            (0, 0, 0.018 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 8 * s), ((1, 0, 0), 6)],
                "Head": [((0, 0, 1), -4 * s)],
                "Leg.L": [((1, 0, 0), 25 * s)],
                "Leg.R": [((1, 0, 0), -25 * s)],
                "Arm.L": [((0, 0, 1), 20 * s)],
                "Arm.R": [((0, 0, 1), 20 * s)],
                "Tail": [((0, 0, 1), 22 * s)],
            },
            (0, 0, 0.026 * abs(s)),
        )

    def attack(t):
        if t < 0.32:
            w = math.sin(math.pi * 0.5 * (t / 0.32))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Head": [((1, 0, 0), -8 * w)],
                    "Arm.L": [((0, 1, 0), -54 * w), ((0, 0, 1), 20 * w)],
                    "Arm.R": [((0, 1, 0), 54 * w), ((0, 0, 1), -20 * w)],
                    "Tail": [((1, 0, 0), -14 * w)],
                },
                (0, 0.05 * w, 0.03 * w),
            )
        u = (t - 0.32) / 0.68
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 28 * s)],
                "Head": [((1, 0, 0), -8 * blend - 12 * s)],
                "Arm.L": [((0, 1, 0), -54 * blend), ((0, 0, 1), 20 * blend - 52 * s), ((1, 0, 0), 42 * s)],
                "Arm.R": [((0, 1, 0), 54 * blend), ((0, 0, 1), -20 * blend + 52 * s), ((1, 0, 0), 42 * s)],
                "Tail": [((1, 0, 0), -14 * blend + 26 * s)],
            },
            (0, -0.24 * s + 0.05 * blend, 0.07 * s + 0.03 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -24 * p)],
                "Head": [((1, 0, 0), -12 * p), ((0, 0, 1), 14 * sh)],
                "Arm.L": [((0, 1, 0), -30 * p)],
                "Arm.R": [((0, 1, 0), 30 * p)],
            },
            (0, 0.14 * p, 0.03 * p),
        )

    bake_and_finish(
        "spectrajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.56,
        ortho_scale=1.42,
        face_target=head_c,
    )


# ======================================================================================
# 8. FROSTAJOE (Ice) — ~1.05 m chubby glacier-penguin/yeti + icicle crown & scarf
# ======================================================================================
def build_frostajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "glacier": "#4ba8e0",
        "ice_dk": "#276da8",
        "snow": "#f2f8ff",
        "icicle": "#c7f2ff",
        "scarf": "#2b59c3",
        "scarf_hi": "#78a6ff",
    }
    tags = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.05, 0.72)
    head_s = (1.02, 0.96, 0.92)
    col, mat_pal, body = setup_creature("frostajoe", "Frostajoe", pal, tags, head_c, head_s, seed=801, cowl_main="glacier", cowl_accent="snow", cowl_extra=0.022)

    # Crystalline hexagonal icicle crown on top of Joe's head
    body.tag = "head"
    body.cone((0.0, 0.02, 0.89), (0.0, 0.03, 1.07), 0.054, "icicle", segs=6)
    for side in (1, -1):
        body.cone((0.09 * side, 0.03, 0.88), (0.145 * side, 0.05, 1.03), 0.040, "icicle", segs=6)
        body.cone((0.14 * side, 0.05, 0.85), (0.20 * side, 0.08, 0.97), 0.028, "snow", segs=5)

    # Chubby segs=14 glacier-penguin/yeti torso + frosty scarf around neck
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.14, 0.02, 0.21, 0.19, 0.21),
            (0.28, 0.02, 0.26, 0.24, 0.25),
            (0.46, 0.00, 0.24, 0.22, 0.23),
            (0.58, -0.02, 0.17, 0.15, 0.16),
        ]
    )
    body.loft([torso_sec.ring(z, 14) for z in torso_sec.z], lambda _k, i: "snow" if i in (0, 1, 2, 12, 13) else "glacier", cap_start="ice_dk", cap_end="glacier")
    add_faceted_ring(body, (0.0, -0.02, 0.56), (0.0, 0.0, 0.0), 0.195, 0.044, "scarf", segs=16, tube_segs=6)
    _add_curved_blade(
        body,
        Vector((0.06, -0.17, 0.56)),
        Vector((0.08, -0.21, 0.48)),
        Vector((0.09, -0.22, 0.39)),
        0.072,
        0.084,
        0.024,
        "scarf_hi",
        "scarf",
        up_hint=Vector((0, -1, 0)),
    )

    # Fluttering curved scarf tail on the back-left
    body.tag = "tail"
    _add_curved_blade(
        body,
        Vector((0.12, 0.08, 0.58)),
        Vector((0.24, 0.22, 0.52)),
        Vector((0.22, 0.33, 0.36)),
        0.080,
        0.098,
        0.024,
        "scarf_hi",
        "scarf",
    )

    # Flipper-yeti arms with icicle cuffs
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [((0.22 * side, -0.02, 0.48), 0.064, 0.048), ((0.34 * side, -0.07, 0.37), 0.058, 0.038), ((0.40 * side, -0.12, 0.28), 0.046, 0.026)],
            "glacier",
            segs=8,
            cap_start="glacier",
            cap_end="icicle",
        )

    # Chubby webbed feet grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.13, 0.18, 0.10, 0.082, 0.072, 0.068, "ice_dk", "icicle", None, (0.125, 0.165, 0.056), 0)

    core.finalize(body, mat_pal, col, seed=802, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.16), (0.0, 0.0, 0.36)),
        ("Body", "Root", (0.0, 0.0, 0.36), (0.0, -0.02, 0.58)),
        ("Head", "Body", (0.0, -0.04, 0.58), (0.0, -0.05, 0.88)),
        ("Tail", "Body", (0.12, 0.08, 0.56), (0.24, 0.28, 0.40)),
        ("Arm.L", "Body", (0.22, -0.02, 0.48), (0.40, -0.12, 0.28)),
        ("Arm.R", "Body", (-0.22, -0.02, 0.48), (-0.40, -0.12, 0.28)),
        ("Leg.L", "Root", (0.13, 0.0, 0.16), (0.14, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.13, 0.0, 0.16), (-0.14, -0.04, 0.02)),
    ]
    arm = core.build_armature_from_spec("Frostajoe", bones, col)
    core.skin_by_tags(arm, make_w_dict({"root": "Root", "body": "Body", "head": "Head", "tail": "Tail", "arm_l": "Arm.L", "arm_r": "Arm.R", "leg_l": "Leg.L", "leg_r": "Leg.R"}))

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 4 * s)],
                "Head": [((0, 0, 1), 5 * c)],
                "Arm.L": [((0, 1, 0), 10 * s)],
                "Arm.R": [((0, 1, 0), -10 * s)],
                "Tail": [((1, 0, 0), 12 * s)],
            },
            (0, 0, 0.016 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 9 * s), ((1, 0, 0), 5)],
                "Leg.L": [((1, 0, 0), 22 * s)],
                "Leg.R": [((1, 0, 0), -22 * s)],
                "Arm.L": [((0, 1, 0), 20 * s)],
                "Arm.R": [((0, 1, 0), -20 * s)],
                "Tail": [((0, 1, 0), 16 * s)],
            },
            (0, 0, 0.026 * abs(s)),
        )

    def attack(t):
        if t < 0.25:
            w = math.sin(math.pi * 0.5 * (t / 0.25))
            return (
                {"Body": [((1, 0, 0), -14 * w)], "Arm.L": [((0, 1, 0), -24 * w)], "Arm.R": [((0, 1, 0), 24 * w)]},
                (0, 0.06 * w, -0.02 * w),
            )
        u = (t - 0.25) / 0.75
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 26 * p)],
                "Arm.L": [((0, 1, 0), -24 * blend), ((1, 0, 0), -44 * p)],
                "Arm.R": [((0, 1, 0), 24 * blend), ((1, 0, 0), -44 * p)],
                "Tail": [((1, 0, 0), 20 * p)],
            },
            (0, -0.22 * p + 0.06 * blend, 0.07 * p - 0.02 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {"Body": [((1, 0, 0), -22 * p)], "Head": [((0, 0, 1), 10 * sh)], "Arm.L": [((0, 1, 0), -26 * p)], "Arm.R": [((0, 1, 0), 26 * p)]},
            (0, 0.14 * p, 0.03 * p),
        )

    bake_and_finish(
        "frostajoe",
        col,
        arm,
        [("Idle", 2.3, idle), ("Walk", 0.8, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.54,
        ortho_scale=1.34,
        face_target=head_c,
    )


# ======================================================================================
# 9. PSYJOE (Psychic) — ~1.15 m levitating lavender-gold mystic sage + psychic rings
# ======================================================================================
def build_psyjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "lavender": "#966fd6",
        "indigo": "#4b2c82",
        "gold": "#f5c230",
        "gem": "#ff388c",
        "aura": "#c89eff",
    }
    tags = ["root", "body", "head", "rings", "arm_l", "arm_r"]
    head_c = (0.0, -0.06, 0.86)
    head_s = (0.98, 0.94, 0.94)
    col, mat_pal, body = setup_creature("psyjoe", "Psyjoe", pal, tags, head_c, head_s, seed=901, cowl_main="lavender", cowl_accent="indigo", cowl_extra=0.022)

    # Gold mystic tiara + glowing forehead gem CLEARLY above Joe's brows (z ~ 1.03)
    body.tag = "head"
    body.cone((0.0, 0.03, 1.04), (0.0, 0.06, 1.17), 0.054, "gold", segs=6)
    body.octa((0.0, -0.15, 1.03), 0.032, 0.022, 0.044, "gem")
    for side in (1, -1):
        body.box((0.075 * side, -0.11, 1.03), 0.09, 0.025, 0.024, "gold", rot_euler=(0.0, 0.15 * side, -0.35 * side))

    # Levitating segs=14 sage robe torso + golden sash
    body.tag = "body"
    robe_sec = core.Sec(
        [
            (0.22, 0.02, 0.21, 0.19, 0.21),
            (0.40, 0.01, 0.18, 0.16, 0.18),
            (0.58, 0.00, 0.15, 0.13, 0.15),
            (0.75, -0.03, 0.12, 0.11, 0.12),
        ]
    )
    body.loft([robe_sec.ring(z, 14) for z in robe_sec.z], lambda k, i: "gold" if k == 2 and i in (0, 1, 13) else "indigo", cap_start="indigo", cap_end="lavender")
    body.octa((0.0, -0.14, 0.56), 0.045, 0.028, 0.055, "gem")

    # Floating psychic rings behind/around the sage
    body.tag = "rings"
    add_faceted_ring(body, (0.0, 0.16, 0.68), (0.35, 0.25, 0.0), 0.34, 0.024, "gold", segs=18, tube_segs=5)
    add_faceted_ring(body, (0.0, 0.16, 0.68), (-0.30, -0.30, 0.0), 0.26, 0.020, "aura", segs=16, tube_segs=5)

    # Mystic hovering arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb([((0.15 * side, -0.02, 0.62), 0.048, 0.048), ((0.28 * side, -0.12, 0.54), 0.042, 0.042)], "lavender", segs=8, cap_start="indigo", cap_end="gold")
        body.octa((0.30 * side, -0.14, 0.53), 0.042, 0.042, 0.042, "gem")

    add_hover_stones(body, [(0.14, -0.05, 0.06, 0.04, 0.04, 0.045), (-0.14, 0.06, 0.06, 0.04, 0.04, 0.045), (0.0, 0.14, 0.06, 0.04, 0.04, 0.045)], "aura")

    core.finalize(body, mat_pal, col, seed=902, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.40)),
        ("Body", "Root", (0.0, 0.0, 0.40), (0.0, -0.02, 0.70)),
        ("Head", "Body", (0.0, -0.04, 0.70), (0.0, -0.06, 1.06)),
        ("Rings", "Body", (0.0, 0.16, 0.68), (0.0, 0.16, 0.92)),
        ("Arm.L", "Body", (0.15, -0.02, 0.62), (0.30, -0.14, 0.53)),
        ("Arm.R", "Body", (-0.15, -0.02, 0.62), (-0.30, -0.14, 0.53)),
    ]
    arm = core.build_armature_from_spec("Psyjoe", bones, col)
    core.skin_by_tags(arm, make_w_dict({"root": "Root", "body": "Body", "head": "Head", "rings": "Rings", "arm_l": "Arm.L", "arm_r": "Arm.R"}))

    def idle(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 3 * s)],
                "Rings": [((0, 1, 0), 360 * t)],
                "Arm.L": [((0, 1, 0), 10 * s)],
                "Arm.R": [((0, 1, 0), -10 * s)],
            },
            (0, 0, 0.045 * s + 0.045),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 12), ((0, 1, 0), 5 * s)],
                "Rings": [((0, 1, 0), 360 * t)],
                "Arm.L": [((1, 0, 0), -16 * s)],
                "Arm.R": [((1, 0, 0), 16 * s)],
            },
            (0, 0, 0.05 + 0.03 * abs(s)),
        )

    def attack(t):
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -12 * w)],
                    "Rings": [((0, 1, 0), 720 * t)],
                    "Arm.L": [((0, 1, 0), -30 * w)],
                    "Arm.R": [((0, 1, 0), 30 * w)],
                },
                (0, 0.06 * w, 0.05 * w),
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -12 * blend + 20 * p)],
                "Rings": [((0, 1, 0), 720 * t)],
                "Arm.L": [((0, 1, 0), -30 * blend), ((1, 0, 0), -52 * p)],
                "Arm.R": [((0, 1, 0), 30 * blend), ((1, 0, 0), -52 * p)],
            },
            (0, -0.20 * p + 0.06 * blend, 0.12 * p + 0.05 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {"Body": [((1, 0, 0), -18 * p)], "Head": [((0, 0, 1), 10 * sh)], "Arm.L": [((0, 1, 0), -26 * p)], "Arm.R": [((0, 1, 0), 26 * p)]},
            (0, 0.14 * p, 0.04 * p),
        )

    bake_and_finish(
        "psyjoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.9, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.60,
        ortho_scale=1.42,
        face_target=head_c,
    )


# ======================================================================================
# 10. MAGMAJOE (Fire/Rock) — ~1.08 m molten basalt & magma salamander/crab + crest
# ======================================================================================
def build_magmajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "basalt": "#352e36",
        "basalt_dk": "#1f1b21",
        "magma": "#ff5400",
        "lava": "#ffbe0b",
    }
    tags = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.15, 0.68)
    head_s = (1.04, 0.94, 0.94)
    col, mat_pal, body = setup_creature("magmajoe", "Magmajoe", pal, tags, head_c, head_s, seed=1001, cowl_main="basalt", cowl_accent="magma", cowl_extra=0.024)

    # Volcanic jagged crater crest glowing with lava
    body.tag = "head"
    for cx, cz in ((0.0, 1.08), (0.11, 1.02), (-0.11, 1.02)):
        body.cone((cx * 0.7, 0.04, 0.86), (cx, 0.08, cz), 0.056, "basalt_dk", segs=6)
    body.octa((0.0, 0.02, 0.94), 0.075, 0.065, 0.095, "lava")

    # Wide basalt carapace + glowing magma underbelly seams
    body.tag = "body"
    body.sphere((0.0, 0.12, 0.42), 0.31, 0.30, 0.21, "basalt", segs=14, rings=7)
    body.sphere((0.0, 0.06, 0.36), 0.25, 0.26, 0.15, "magma", segs=12, rings=5)
    for ox, oy in ((0.16, 0.12), (-0.16, 0.12), (0.0, 0.28)):
        body.cone((ox, oy, 0.56), (ox * 1.15, oy * 1.15, 0.72), 0.064, "basalt_dk", segs=6)

    # Heavy volcanic crab-pincer arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb([((0.28 * side, 0.00, 0.48), 0.075, 0.075), ((0.44 * side, -0.14, 0.46), 0.072, 0.072)], "basalt", segs=8, cap_start="basalt_dk", cap_end="magma")
        body.box((0.48 * side, -0.24, 0.46), 0.15, 0.18, 0.13, "basalt_dk", rot_euler=(0.0, 0.0, 0.25 * side))
        body.cone((0.46 * side, -0.32, 0.47), (0.42 * side, -0.44, 0.49), 0.038, "lava", segs=5)
        body.cone((0.50 * side, -0.32, 0.45), (0.52 * side, -0.42, 0.44), 0.032, "magma", segs=5)

    # 4 splayed magma crab/salamander legs grounded at Z=0
    for tag, lx, ly in (("leg_fl", 0.24, -0.06), ("leg_fr", -0.24, -0.06), ("leg_bl", 0.24, 0.26), ("leg_br", -0.24, 0.26)):
        add_quad_leg(body, tag, lx, ly, 0.30, 0.088, 0.076, "basalt_dk", "magma")

    # Stubby glowing magma tail
    body.tag = "tail"
    body.tail([((0.0, 0.34, 0.34), 0.10, 0.10), ((0.0, 0.54, 0.42), 0.065, 0.065)], "basalt", segs=8, cap_start="basalt_dk", cap_end="lava")
    body.octa((0.0, 0.58, 0.46), 0.07, 0.07, 0.08, "lava")

    core.finalize(body, mat_pal, col, seed=1002, jitter=0.038, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.08, 0.28), (0.0, 0.08, 0.46)),
        ("Body", "Root", (0.0, 0.08, 0.42), (0.0, -0.08, 0.54)),
        ("Head", "Body", (0.0, -0.10, 0.54), (0.0, -0.15, 0.86)),
        ("Tail", "Root", (0.0, 0.34, 0.34), (0.0, 0.56, 0.46)),
        ("Arm.L", "Body", (0.28, 0.00, 0.48), (0.46, -0.28, 0.46)),
        ("Arm.R", "Body", (-0.28, 0.00, 0.48), (-0.46, -0.28, 0.46)),
        ("LegFL", "Root", (0.24, -0.06, 0.28), (0.24, -0.06, 0.02)),
        ("LegFR", "Root", (-0.24, -0.06, 0.28), (-0.24, -0.06, 0.02)),
        ("LegBL", "Root", (0.24, 0.26, 0.28), (0.24, 0.26, 0.02)),
        ("LegBR", "Root", (-0.24, 0.26, 0.28), (-0.24, 0.26, 0.02)),
    ]
    arm = core.build_armature_from_spec("Magmajoe", bones, col)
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
            {"Body": [((1, 0, 0), 3 * s)], "Arm.L": [((0, 0, 1), 8 * s)], "Arm.R": [((0, 0, 1), -8 * s)], "Tail": [((0, 0, 1), 10 * s)]},
            (0, 0, 0.015 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 5 * s)],
                "LegFL": [((1, 0, 0), 22 * s)],
                "LegBR": [((1, 0, 0), 22 * s)],
                "LegFR": [((1, 0, 0), -22 * s)],
                "LegBL": [((1, 0, 0), -22 * s)],
                "Arm.L": [((0, 0, 1), 12 * s)],
                "Arm.R": [((0, 0, 1), -12 * s)],
            },
            (0, 0, 0.025 * abs(s)),
        )

    def attack(t):
        if t < 0.25:
            w = math.sin(math.pi * 0.5 * (t / 0.25))
            return (
                {"Body": [((1, 0, 0), -14 * w)], "Arm.L": [((0, 0, 1), -26 * w)], "Arm.R": [((0, 0, 1), 26 * w)]},
                (0, 0.06 * w, -0.02 * w),
            )
        u = (t - 0.25) / 0.75
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 22 * p)],
                "Arm.L": [((0, 0, 1), -26 * blend + 42 * p), ((1, 0, 0), -28 * p)],
                "Arm.R": [((0, 0, 1), 26 * blend - 42 * p), ((1, 0, 0), -28 * p)],
            },
            (0, -0.22 * p + 0.06 * blend, 0.06 * p - 0.02 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {"Body": [((1, 0, 0), -18 * p)], "Arm.L": [((0, 1, 0), -24 * p)], "Arm.R": [((0, 1, 0), 24 * p)]},
            (0, 0.12 * p, 0.02 * p),
        )

    bake_and_finish(
        "magmajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.56,
        ortho_scale=1.42,
        face_target=head_c,
    )


# ======================================================================================
# 11. DRACOJOE (Dragon/Flying) — ~1.48 m Dragonjoe (#149): golden-orange plump dragon
# ======================================================================================
def build_dracojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "amber": "#f59e0b",
        "orange": "#ea580c",
        "orange_dk": "#c2410c",
        "cream": "#fef3c7",
        "cream_line": "#e6cf8b",
        "teal": "#0d9488",
        "teal_dk": "#115e59",
        "gold": "#fbbf24",
        "claw": "#fefce8",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail1", "tail2", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.07, 1.04)
    head_s = (1.02, 0.96, 0.96)
    col, mat_pal, body = setup_creature("dracojoe", "Dracojoe", pal, tags, head_c, head_s, seed=1101, cowl_main="amber", cowl_accent="amber", cowl_extra=0.022)

    # Small cream forehead horn + twin delicate curved golden antennae atop the hood
    body.tag = "head"
    body.cone((0.0, -0.04, 1.255), (0.0, -0.08, 1.385), 0.028, "claw", segs=6)
    for side in (1, -1):
        body.limb(
            [
                ((0.082 * side, -0.01, 1.250), 0.015, 0.015),
                ((0.135 * side, 0.03, 1.350), 0.011, 0.011),
                ((0.195 * side, 0.01, 1.430), 0.008, 0.008),
                ((0.238 * side, -0.04, 1.468), 0.006, 0.006),
            ],
            "gold",
            segs=6,
            cap_start="amber",
            cap_end="gold",
        )
        body.sphere((0.240 * side, -0.044, 1.470), 0.014, 0.014, 0.014, "gold", segs=8, rings=5)

    # Plump segs=14 golden-amber/orange dragon torso with segmented pale cream belly plates & dorsal ridge
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.24, 0.03, 0.21, 0.20, 0.22),
            (0.33, 0.025, 0.235, 0.225, 0.24),
            (0.42, 0.02, 0.25, 0.24, 0.25),
            (0.51, 0.015, 0.238, 0.228, 0.24),
            (0.60, 0.01, 0.218, 0.208, 0.22),
            (0.70, 0.00, 0.188, 0.175, 0.19),
            (0.81, -0.02, 0.152, 0.138, 0.155),
            (0.91, -0.04, 0.118, 0.108, 0.12),
        ],
        pf=0.92,
        pb=1.0,
    )

    def draco_torso_pal(k: int, i: int) -> str:
        if i in (0, 1, 13):
            return "cream_line" if k in (1, 3, 5) else "cream"
        return "orange" if i in (6, 7, 8) else "amber"

    body.loft([torso_sec.ring(z, 14) for z in torso_sec.z], draco_torso_pal, cap_start="orange", cap_end="amber")
    for z in (0.48, 0.62, 0.76):
        body.cone((0.0, 0.19, z), (0.0, 0.27, z + 0.04), 0.030, "orange_dk", segs=5)

    # Broad teal-lined dragon wings with golden-amber wing arms & finger struts
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        add_dragon_wing(
            body,
            side,
            tag,
            shoulder=(0.14, 0.12, 0.76),
            elbow=(0.42, 0.24, 0.98),
            tip=(0.76, 0.28, 1.06),
            bottom_pts=[(0.64, 0.25, 0.62), (0.38, 0.19, 0.56), (0.17, 0.14, 0.58)],
            pal_strut="amber",
            pal_mem="teal",
            pal_mem_back="teal_dk",
        )

    # Plump friendly arms with 3 small ivory claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.17 * side, -0.03, 0.74), 0.062, 0.062),
                ((0.26 * side, -0.11, 0.65), 0.052, 0.052),
                ((0.30 * side, -0.18, 0.57), 0.044, 0.044),
            ],
            "amber",
            segs=9,
            cap_start="amber",
            cap_end="amber",
        )
        body.sphere((0.305 * side, -0.19, 0.565), 0.040, 0.042, 0.036, "amber", segs=8, rings=4)
        for dx, dz in ((-0.018, 0.006), (0.0, -0.003), (0.018, 0.006)):
            body.cone((0.305 * side + dx, -0.215, 0.56 + dz), (0.325 * side + dx, -0.265, 0.53 + dz), 0.012, "claw", segs=5)

    # Sturdy plump grounded bent dragon legs & arched 3-clawed feet at Z = 0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.13, 0.28, 0.14, 0.098, 0.082, 0.070, "amber", "amber", "claw", (0.14, 0.18, 0.068), 3)

    # Sturdy rounded golden-amber/orange dragon tail
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.16, 0.30), 0.135, 0.135),
            ((0.0, 0.30, 0.26), 0.112, 0.112),
            ((0.0, 0.42, 0.24), 0.092, 0.092),
            ((0.0, 0.52, 0.25), 0.080, 0.080),
        ],
        "amber",
        segs=10,
        cap_start="orange",
        cap_end="amber",
    )
    body.tag = "tail2"
    body.tail(
        [
            ((0.0, 0.51, 0.25), 0.078, 0.078),
            ((0.0, 0.63, 0.28), 0.058, 0.058),
            ((0.0, 0.74, 0.33), 0.038, 0.038),
            ((0.0, 0.82, 0.38), 0.024, 0.024),
        ],
        "amber",
        segs=10,
        cap_start="amber",
        cap_end="orange",
    )
    body.sphere((0.0, 0.83, 0.385), 0.026, 0.028, 0.026, "amber", segs=8, rings=5)

    core.finalize(body, mat_pal, col, seed=1102, jitter=0.028, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.0, 0.30), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.03, 0.86)),
        ("Head", "Body", (0.0, -0.05, 0.86), (0.0, -0.07, 1.24)),
        ("Wing.L", "Body", (0.14, 0.12, 0.76), (0.74, 0.27, 1.04)),
        ("Wing.R", "Body", (-0.14, 0.12, 0.76), (-0.74, 0.27, 1.04)),
        ("Tail1", "Root", (0.0, 0.16, 0.30), (0.0, 0.52, 0.25)),
        ("Tail2", "Tail1", (0.0, 0.52, 0.25), (0.0, 0.82, 0.38)),
        ("Arm.L", "Body", (0.17, -0.03, 0.74), (0.30, -0.18, 0.57)),
        ("Arm.R", "Body", (-0.17, -0.03, 0.74), (-0.30, -0.18, 0.57)),
        ("Leg.L", "Root", (0.14, 0.0, 0.30), (0.15, -0.03, 0.04)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.30), (-0.15, -0.03, 0.04)),
    ]
    arm = core.build_armature_from_spec("Dracojoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "wing_l": "Wing.L",
                "wing_r": "Wing.R",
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
        s2 = math.sin(2 * math.pi * t - 0.6)
        return (
            {
                "Body": [((1, 0, 0), 3.5 * s)],
                "Head": [((0, 0, 1), 4.5 * c), ((1, 0, 0), -2 * s)],
                "Wing.L": [((0, 0, 1), 9 * s), ((0, 1, 0), 5 * c)],
                "Wing.R": [((0, 0, 1), -9 * s), ((0, 1, 0), -5 * c)],
                "Arm.L": [((0, 1, 0), 6 * s)],
                "Arm.R": [((0, 1, 0), -6 * s)],
                "Tail1": [((0, 0, 1), 11 * s)],
                "Tail2": [((0, 0, 1), 16 * s2)],
            },
            (0, 0, 0.014 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 4.5 * s), ((1, 0, 0), 6)],
                "Head": [((0, 0, 1), -3.5 * s)],
                "Leg.L": [((1, 0, 0), 24 * s)],
                "Leg.R": [((1, 0, 0), -24 * s)],
                "Arm.L": [((1, 0, 0), -18 * s)],
                "Arm.R": [((1, 0, 0), 18 * s)],
                "Wing.L": [((0, 0, 1), 10 * c)],
                "Wing.R": [((0, 0, 1), -10 * c)],
                "Tail1": [((0, 0, 1), 15 * s)],
                "Tail2": [((0, 0, 1), -16 * c)],
            },
            (0, 0, 0.028 * abs(s)),
        )

    def attack(t):
        if t < 0.25:
            w = math.sin(math.pi * 0.5 * (t / 0.25))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w)],
                    "Head": [((1, 0, 0), 8 * w)],
                    "Wing.L": [((0, 0, 1), 22 * w), ((0, 1, 0), 14 * w)],
                    "Wing.R": [((0, 0, 1), -22 * w), ((0, 1, 0), -14 * w)],
                    "Arm.L": [((1, 0, 0), 18 * w)],
                    "Arm.R": [((1, 0, 0), 18 * w)],
                    "Tail1": [((0, 0, 1), -18 * w)],
                },
                (0, 0.07 * w, -0.02 * w),
            )
        u = (t - 0.25) / 0.75
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 26 * p)],
                "Head": [((1, 0, 0), 8 * blend - 16 * p)],
                "Wing.L": [((0, 0, 1), 22 * blend - 32 * p), ((0, 1, 0), 14 * blend - 20 * p)],
                "Wing.R": [((0, 0, 1), -22 * blend + 32 * p), ((0, 1, 0), -14 * blend + 20 * p)],
                "Arm.L": [((1, 0, 0), 18 * blend - 46 * p)],
                "Arm.R": [((1, 0, 0), 18 * blend - 46 * p)],
                "Tail1": [((0, 0, 1), -18 * blend + 28 * p)],
                "Tail2": [((0, 0, 1), 32 * p)],
            },
            (0, -0.24 * p + 0.07 * blend, 0.09 * p - 0.02 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "Head": [((1, 0, 0), -12 * p), ((0, 0, 1), 10 * sh)],
                "Wing.L": [((0, 0, 1), 22 * p)],
                "Wing.R": [((0, 0, 1), -22 * p)],
            },
            (0, 0.14 * p, 0.03 * p),
        )

    bake_and_finish(
        "dracojoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.73,
        ortho_scale=1.92,
        face_target=head_c,
    )


# ======================================================================================
# 12. OMNIJOE (Psychic) — ~1.69 m Mewtwojoe (#150): pale lavender & violet psychic legendary
# ======================================================================================
def build_omnijoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "lavender": "#eae6f3",
        "lavender_sh": "#d6cee8",
        "violet": "#7c3aed",
        "violet_dk": "#6d28d9",
        "orchid": "#a855f7",
        "orb_core": "#c026d3",
        "orb_glow": "#9333ea",
    }
    tags = ["root", "body", "head", "tail1", "tail2", "arm_l", "arm_r", "leg_l", "leg_r", "orb"]
    head_c = (0.0, -0.06, 1.36)
    head_s = (1.02, 0.96, 0.98)
    col, mat_pal, body = setup_creature("omnijoe", "Omnijoe", pal, tags, head_c, head_s, seed=1201, cowl_main="lavender", cowl_accent="lavender", cowl_extra=0.022)

    # Signature Mewtwo head hood: smooth lavender cranium + two curved cat-like side horns/ears
    body.tag = "head"
    for side in (1, -1):
        body.limb(
            [
                ((0.095 * side, 0.00, 1.525), 0.048, 0.046),
                ((0.132 * side, 0.02, 1.595), 0.036, 0.034),
                ((0.152 * side, 0.035, 1.645), 0.024, 0.023),
            ],
            "lavender",
            segs=9,
            cap_start="lavender_sh",
            cap_end="lavender",
        )
        body.sphere((0.154 * side, 0.038, 1.650), 0.025, 0.024, 0.024, "lavender", segs=8, rings=5)

    # Signature curved psychic conduit tube from back of skull into upper spine
    body.tag = "body"
    body.limb(
        [
            ((0.0, 0.09, 1.35), 0.034, 0.034),
            ((0.0, 0.19, 1.26), 0.030, 0.030),
            ((0.0, 0.17, 1.16), 0.028, 0.028),
            ((0.0, 0.06, 1.08), 0.032, 0.032),
        ],
        "lavender_sh",
        segs=9,
        cap_start="lavender_sh",
        cap_end="lavender_sh",
    )

    # Sleek segs=14 pale lavender-white upper torso + prominent deep violet lower pelvis
    torso_sec = core.Sec(
        [
            (0.42, 0.02, 0.14, 0.13, 0.15),
            (0.55, 0.01, 0.195, 0.175, 0.195),
            (0.68, 0.00, 0.15, 0.13, 0.15),
            (0.80, -0.01, 0.105, 0.095, 0.105),
            (0.97, -0.02, 0.16, 0.135, 0.145),
            (1.11, -0.03, 0.17, 0.135, 0.145),
            (1.21, -0.04, 0.088, 0.082, 0.088),
        ],
        pf=0.90,
        pb=1.0,
    )

    def mewtwo_torso_pal(k: int, i: int) -> str:
        if k == 0:
            return "violet_dk"
        if k == 1:
            return "violet"
        if k >= 4 and i in (6, 7, 8):
            return "lavender_sh"
        return "lavender"

    body.loft([torso_sec.ring(z, 14) for z in torso_sec.z], mewtwo_torso_pal, cap_start="violet_dk", cap_end="lavender")

    # Violet chest/collar armor ridge wrapping across upper chest & sternum
    body.limb(
        [
            ((-0.175, -0.03, 1.11), 0.034, 0.028),
            ((-0.095, -0.135, 1.075), 0.032, 0.026),
            ((0.0, -0.160, 1.055), 0.036, 0.028),
            ((0.095, -0.135, 1.075), 0.032, 0.026),
            ((0.175, -0.03, 1.11), 0.034, 0.028),
        ],
        "violet",
        segs=8,
        cap_start="violet_dk",
        cap_end="violet_dk",
    )
    body.octa((0.0, -0.165, 1.035), 0.044, 0.024, 0.072, "violet_dk")

    # Sculpted agile arms with 3 rounded psychic digits; left paw raised for psychic energy orb
    body.tag = "arm_l"
    body.limb(
        [
            ((0.17, -0.02, 1.09), 0.050, 0.050),
            ((0.29, -0.09, 0.96), 0.038, 0.038),
            ((0.31, -0.24, 1.02), 0.040, 0.038),
        ],
        "lavender",
        segs=9,
        cap_start="lavender_sh",
        cap_end="lavender",
    )
    for dx, dz in ((-0.026, 0.022), (0.0, 0.032), (0.026, 0.022)):
        body.limb(
            [((0.31 + dx * 0.7, -0.245, 1.02 + dz * 0.4), 0.015, 0.015), ((0.31 + dx, -0.285, 1.02 + dz), 0.013, 0.013)],
            "lavender",
            segs=6,
            cap_end="lavender",
        )
        body.sphere((0.31 + dx, -0.292, 1.022 + dz), 0.015, 0.015, 0.015, "lavender_sh", segs=6, rings=4)

    body.tag = "arm_r"
    body.limb(
        [
            ((-0.17, -0.02, 1.09), 0.050, 0.050),
            ((-0.27, -0.04, 0.91), 0.038, 0.038),
            ((-0.30, -0.15, 0.82), 0.038, 0.038),
        ],
        "lavender",
        segs=9,
        cap_start="lavender_sh",
        cap_end="lavender",
    )
    for dx, dy in ((-0.024, 0.01), (0.0, -0.01), (0.024, 0.01)):
        body.limb(
            [((-0.30 + dx * 0.7, -0.155, 0.81), 0.014, 0.014), ((-0.305 + dx, -0.185 + dy, 0.765), 0.012, 0.012)],
            "lavender",
            segs=6,
            cap_end="lavender",
        )
        body.sphere((-0.305 + dx, -0.188 + dy, 0.760), 0.014, 0.014, 0.014, "lavender_sh", segs=6, rings=4)

    # Sculpted agile digitigrade legs with arched sculpted heel pad & 3 rounded psychic digits at Z = 0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.limb(
            [
                ((0.105 * side, 0.01, 0.49), 0.094, 0.104),
                ((0.145 * side, -0.025, 0.37), 0.088, 0.094),
                ((0.145 * side, -0.030, 0.22), 0.048, 0.052),
                ((0.140 * side, 0.022, 0.095), 0.038, 0.042),
                ((0.140 * side, -0.040, 0.055), 0.044, 0.050),
            ],
            "lavender",
            segs=10,
            cap_start="lavender_sh",
            cap_end="lavender",
        )
        _add_arched_paw(
            body,
            0.140 * side,
            -0.052,
            0.0,
            0.096,
            0.145,
            0.052,
            "lavender_sh",
            pal_claw=None,
            claw_count=3,
            toe_pal="lavender",
        )

    # Long sweeping curved deep-violet psychic tail ending in bulbous rounded tip
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.13, 0.48), 0.116, 0.116),
            ((0.0, 0.30, 0.32), 0.084, 0.084),
            ((0.02, 0.48, 0.28), 0.064, 0.064),
        ],
        "violet_dk",
        segs=10,
        cap_start="violet_dk",
        cap_end="violet",
    )
    body.tag = "tail2"
    body.tail(
        [
            ((0.02, 0.48, 0.28), 0.064, 0.064),
            ((0.07, 0.67, 0.44), 0.050, 0.050),
            ((0.10, 0.79, 0.68), 0.044, 0.044),
            ((0.08, 0.80, 0.84), 0.058, 0.058),
        ],
        "violet",
        segs=10,
        cap_start="violet",
        cap_end="orchid",
    )
    body.sphere((0.075, 0.79, 0.88), 0.076, 0.076, 0.084, "violet", segs=10, rings=6)

    core.finalize(body, mat_pal, col, seed=1202, jitter=0.022, shade_min=0.76)

    # Glowing magenta/violet psychic energy orb with dual orbiting tilted rings by raised left paw
    orb_part = core.Part("Omnijoe_Orb")
    orb_part.tag = "orb"
    orb_part.sphere((0.31, -0.355, 1.095), 0.066, 0.066, 0.066, "orb_core", segs=12, rings=8)
    add_faceted_ring(orb_part, (0.31, -0.355, 1.095), (0.55, 0.45, 0.0), 0.095, 0.009, "orb_glow", segs=16, tube_segs=4)
    add_faceted_ring(orb_part, (0.31, -0.355, 1.095), (-0.45, -0.55, 0.35), 0.112, 0.007, "orchid", segs=16, tube_segs=4)

    mat_orb, nt_orb, bsdf_orb = core.new_principled("Mat_Omnijoe_Orb", roughness=0.22, metallic=0.0)
    vc_orb = nt_orb.nodes.new("ShaderNodeVertexColor")
    vc_orb.layer_name = "Col"
    vc_orb.location = (-250, 0)
    nt_orb.links.new(vc_orb.outputs["Color"], bsdf_orb.inputs["Base Color"])
    em_in = bsdf_orb.inputs.get("Emission Color") or bsdf_orb.inputs.get("Emission")
    if em_in is not None:
        nt_orb.links.new(vc_orb.outputs["Color"], em_in)
    if "Emission Strength" in bsdf_orb.inputs:
        bsdf_orb.inputs["Emission Strength"].default_value = 0.85
    core.finalize(orb_part, mat_orb, col, seed=1203, jitter=0.0, shade_min=1.0)

    bones = [
        ("Root", None, (0.0, 0.0, 0.44), (0.0, 0.0, 0.68)),
        ("Body", "Root", (0.0, 0.0, 0.68), (0.0, -0.03, 1.18)),
        ("Head", "Body", (0.0, -0.04, 1.18), (0.0, -0.06, 1.56)),
        ("Tail1", "Root", (0.0, 0.13, 0.48), (0.02, 0.48, 0.28)),
        ("Tail2", "Tail1", (0.02, 0.48, 0.28), (0.08, 0.80, 0.84)),
        ("Arm.L", "Body", (0.17, -0.02, 1.09), (0.31, -0.24, 1.02)),
        ("Orb", "Arm.L", (0.31, -0.355, 1.095), (0.31, -0.355, 1.215)),
        ("Arm.R", "Body", (-0.17, -0.02, 1.09), (-0.30, -0.15, 0.82)),
        ("Leg.L", "Root", (0.105, 0.01, 0.49), (0.140, -0.04, 0.036)),
        ("Leg.R", "Root", (-0.105, 0.01, 0.49), (-0.140, -0.04, 0.036)),
    ]
    arm = core.build_armature_from_spec("Omnijoe", bones, col)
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
                "orb": "Orb",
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
                "Body": [((1, 0, 0), 3 * s)],
                "Head": [((0, 0, 1), 4.5 * c)],
                "Arm.L": [((1, 0, 0), 3.5 * s)],
                "Arm.R": [((0, 1, 0), -4.5 * s)],
                "Orb": [((0, 0, 1), 360 * t), ((1, 0, 0), 12 * s)],
                "Tail1": [((0, 0, 1), 12 * s)],
                "Tail2": [((0, 0, 1), 16 * s2)],
            },
            (0, 0, 0.012 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 9), ((0, 1, 0), 4.5 * s)],
                "Leg.L": [((1, 0, 0), 26 * s)],
                "Leg.R": [((1, 0, 0), -26 * s)],
                "Arm.L": [((1, 0, 0), -8 * s)],
                "Arm.R": [((1, 0, 0), 20 * s)],
                "Orb": [((0, 0, 1), 360 * t)],
                "Tail1": [((0, 0, 1), 15 * s)],
                "Tail2": [((0, 0, 1), -16 * c)],
            },
            (0, 0, 0.026 * abs(s)),
        )

    def attack(t):
        # Anticipation telekinetic orb-charge pull-back -> blast thrust & tail whip -> recovery
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -12 * w)],
                    "Head": [((1, 0, 0), 6 * w)],
                    "Arm.L": [((1, 0, 0), 22 * w), ((0, 1, 0), -16 * w)],
                    "Arm.R": [((1, 0, 0), -14 * w)],
                    "Orb": [((0, 0, 1), 720 * t)],
                    "Tail1": [((0, 0, 1), -16 * w)],
                },
                (0, 0.06 * w, 0.03 * w),
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -12 * blend + 22 * p)],
                "Head": [((1, 0, 0), 6 * blend - 12 * p)],
                "Arm.L": [((1, 0, 0), 22 * blend - 46 * p)],
                "Arm.R": [((1, 0, 0), -14 * blend + 24 * p)],
                "Orb": [((0, 0, 1), 720 * t)],
                "Tail1": [((0, 0, 1), -16 * blend + 24 * p), ((1, 0, 0), -16 * p)],
                "Tail2": [((1, 0, 0), -20 * p)],
            },
            (0, -0.22 * p + 0.06 * blend, 0.08 * p + 0.03 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((1, 0, 0), -10 * p), ((0, 0, 1), 10 * sh)],
                "Arm.L": [((0, 1, 0), 22 * p)],
                "Arm.R": [((0, 1, 0), -22 * p)],
            },
            (0, 0.14 * p, 0.02 * p),
        )

    bake_and_finish(
        "omnijoe",
        col,
        arm,
        [("Idle", 2.6, idle), ("Walk", 0.85, walk), ("Attack", 0.95, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.85,
        ortho_scale=2.05,
        face_target=head_c,
        face_ortho=0.60,
    )


# ======================================================================================
# 13. NIDOJOE (Poison) — #033 Nidorino + Joe's face quadruped
# ======================================================================================
def build_nidojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "nido": "#9364b8",
        "nido_dk": "#683e8c",
        "nido_hi": "#b890db",
        "ear_in": "#2ba89c",
        "horn": "#f5f0dc",
        "horn_dk": "#d4c8a6",
    }
    tags = ["root", "body", "head", "tail", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.24, 0.56)
    head_s = (0.94, 0.90, 0.90)
    col, mat_pal, body = setup_creature("nidojoe", "Nidojoe", pal, tags, head_c=head_c, head_s=head_s, seed=1301, cowl_main="nido", cowl_accent="nido_dk", cowl_extra=0.022)

    # Long sharp ivory forehead horn rooted cleanly above Joe's hairline + flared Nidorino ears + nape spike
    body.tag = "head"
    body.cone((0.0, -0.265, 0.748), (0.0, -0.325, 0.805), 0.048, "horn_dk", segs=6, r_tip=0.038)
    body.cone((0.0, -0.310, 0.790), (0.0, -0.545, 1.015), 0.039, "horn", segs=6)
    for side in (1, -1):
        ear_pts = [
            Vector((0.12 * side, -0.14, 0.73)),
            Vector((0.29 * side, -0.11, 0.88)),
            Vector((0.35 * side, 0.03, 1.08)),
            Vector((0.18 * side, -0.02, 0.95)),
        ]
        body.plate(ear_pts, Vector((0.010 * side, 0.038, -0.010)), "nido", "nido_dk")
        ear_mid = sum(ear_pts, Vector()) * 0.25
        in_pts = [p.lerp(ear_mid, 0.24) + Vector((0.0, -0.012, 0.0)) for p in ear_pts]
        body.plate(in_pts, Vector((0.0, 0.024, 0.0)), "ear_in", "nido_dk")
    body.cone((0.0, -0.11, 0.72), (0.0, -0.01, 0.90), 0.052, "nido_dk", segs=6)

    # Stout muscular segs=14 purple-lavender quadruped torso, dorsal spine spikes, and dark flank spots
    body.tag = "body"
    body.sphere((0.0, 0.14, 0.38), 0.25, 0.33, 0.21, "nido", segs=14, rings=7)
    body.sphere((0.0, -0.08, 0.42), 0.16, 0.14, 0.14, "nido_hi", segs=10, rings=5)
    for base, tip, r, pkey in (
        ((0.0, -0.02, 0.56), (0.0, 0.08, 0.77), 0.064, "nido_dk"),
        ((0.0, 0.09, 0.57), (0.0, 0.22, 0.79), 0.068, "nido_hi"),
        ((0.0, 0.22, 0.55), (0.0, 0.35, 0.74), 0.062, "nido_dk"),
        ((0.0, 0.33, 0.49), (0.0, 0.46, 0.65), 0.054, "nido_hi"),
        ((0.0, 0.41, 0.41), (0.0, 0.53, 0.52), 0.044, "nido_dk"),
    ):
        body.cone(base, tip, r, pkey, segs=6)
    for ox, oy, oz in ((0.22, 0.06, 0.41), (-0.22, 0.14, 0.40), (0.20, 0.28, 0.37), (-0.19, 0.31, 0.36), (0.17, -0.05, 0.39), (-0.18, -0.02, 0.39)):
        body.octa((ox, oy, oz), 0.056, 0.062, 0.044, "nido_dk")

    # Short stubby tail
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.42, 0.34), 0.072, 0.072),
            ((0.0, 0.54, 0.36), 0.045, 0.045),
            ((0.0, 0.63, 0.40), 0.012, 0.012),
        ],
        "nido_dk",
        segs=8,
        cap_start="nido",
        cap_end="nido_dk",
    )

    # Four sturdy bent quadruped legs grounded cleanly at Z=0 with sculpted arched paws & 3 ivory claws
    for tag, lx, ly in (("leg_fl", 0.17, -0.06), ("leg_fr", -0.17, -0.06), ("leg_bl", 0.18, 0.30), ("leg_br", -0.18, 0.30)):
        add_quad_leg(body, tag, lx, ly, 0.36, 0.088, 0.076, "nido_dk", "horn")

    core.finalize(body, mat_pal, col, seed=1302, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.10, 0.28), (0.0, 0.10, 0.46)),
        ("Body", "Root", (0.0, 0.10, 0.40), (0.0, -0.12, 0.46)),
        ("Head", "Body", (0.0, -0.16, 0.46), (0.0, -0.24, 0.68)),
        ("Tail", "Body", (0.0, 0.42, 0.34), (0.0, 0.63, 0.40)),
        ("LegFL", "Root", (0.17, -0.06, 0.32), (0.17, -0.06, 0.02)),
        ("LegFR", "Root", (-0.17, -0.06, 0.32), (-0.17, -0.06, 0.02)),
        ("LegBL", "Root", (0.18, 0.30, 0.32), (0.18, 0.30, 0.02)),
        ("LegBR", "Root", (-0.18, 0.30, 0.32), (-0.18, 0.30, 0.02)),
    ]
    arm = core.build_armature_from_spec("Nidojoe", bones, col)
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
                "Body": [((1, 0, 0), 3.5 * s)],
                "Head": [((1, 0, 0), -4.5 * s), ((0, 0, 1), 5 * c)],
                "Tail": [((0, 0, 1), 16 * s)],
            },
            (0, 0, 0.014 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 5 * s)],
                "Head": [((1, 0, 0), 4 * abs(s)), ((0, 0, 1), -3 * s)],
                "LegFL": [((1, 0, 0), 25 * s)],
                "LegBR": [((1, 0, 0), 25 * s)],
                "LegFR": [((1, 0, 0), -25 * s)],
                "LegBL": [((1, 0, 0), -25 * s)],
                "Tail": [((0, 0, 1), 18 * s)],
            },
            (0, 0, 0.024 * abs(s)),
        )

    def attack(t):
        if t < 0.30:
            w = math.sin(math.pi * 0.5 * (t / 0.30))
            return (
                {
                    "Body": [((1, 0, 0), -10 * w)],
                    "Head": [((1, 0, 0), 16 * w)],
                    "LegFL": [((1, 0, 0), -18 * w)],
                    "LegFR": [((1, 0, 0), -18 * w)],
                },
                (0, 0.07 * w, 0.01 * w),
            )
        u = (t - 0.30) / 0.70
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -10 * blend + 16 * s)],
                "Head": [((1, 0, 0), 16 * blend + 24 * s)],
                "LegFL": [((1, 0, 0), -18 * blend + 22 * s)],
                "LegFR": [((1, 0, 0), -18 * blend + 22 * s)],
                "LegBL": [((1, 0, 0), -26 * s)],
                "LegBR": [((1, 0, 0), -26 * s)],
            },
            (0, -0.24 * s + 0.07 * blend, 0.04 * s + 0.01 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((1, 0, 0), -14 * p), ((0, 0, 1), 10 * sh)],
                "Tail": [((1, 0, 0), -16 * p)],
            },
            (0, 0.13 * p, 0.025 * p),
        )

    bake_and_finish(
        "nidojoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.52,
        ortho_scale=1.46,
        face_target=head_c,
    )


BUILDERS = {
    "blazojoe": build_blazojoe,
    "florajoe": build_florajoe,
    "hydrojoe": build_hydrojoe,
    "thundajoe": build_thundajoe,
    "titanojoe": build_titanojoe,
    "galejoe": build_galejoe,
    "spectrajoe": build_spectrajoe,
    "frostajoe": build_frostajoe,
    "psyjoe": build_psyjoe,
    "magmajoe": build_magmajoe,
    "dracojoe": build_dracojoe,
    "omnijoe": build_omnijoe,
    "nidojoe": build_nidojoe,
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
    print(f"Built {len(targets)} extended Joe-faced creatures successfully.")


if __name__ == "__main__":
    main()
