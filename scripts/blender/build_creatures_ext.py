"""Build and export all 13 evolved, regional, and legendary Joe-faced creatures in Blender 5.1.

Creatures:
  1.  blazojoe   (Fire)            ~1.42 m evolved Pyrojoe: draconic flame lizard with fiery wings & twin horns
  2.  florajoe   (Grass)           ~1.22 m evolved Bulbajoe: broad quadruped with blooming pink/gold lotus & palm leaves
  3.  hydrojoe   (Water)           ~1.35 m evolved Aquajoe: armored navy-shell tortoise with dual shoulder hydro-cannons
  4.  thundajoe  (Electric)        ~1.22 m Raichujoe (#026): warm golden-orange Raichu with curled spiral ears, yellow cheeks, twin dorsal stripes & whip lightning-paddle tail
  5.  titanojoe  (Rock/Ground)     ~1.18 m Golemjoe (#076): huge interlocking brown-grey faceted boulder shell with tan-olive clawed reptilian limbs
  6.  galejoe    (Flying)          ~1.52 m Pidgeotjoe (#018): tan-brown & cream Pidgeot with sweeping crimson-gold crest, layered avian wings & reddish-brown fanned tail
  7.  spectrajoe (Ghost/Poison)    ~1.10 m Gengarjoe (#094): plump round deep-violet Gengar with pointed ears, dorsal spikes & clawed limbs
  8.  frostajoe  (Ice)             ~1.26 m Laprasjoe (#131): ocean-blue & cream sea-plesiosaur with long swan neck, spiral ears, forehead horn, 4 flippers & bumped grey shell
  9.  psyjoe     (Psychic)         ~1.48 m Alakazamjoe (#065): sleek golden-yellow fox-humanoid with brown chest/shoulder/knee armor, sweeping whiskers & twin silver spoons
  10. magmajoe   (Fire/Rock)       ~1.35 m Magmarjoe (#126): upright crimson-and-yellow flame-patterned biped with twin forehead bumps, flame collar, shackles & flaming tail
  11. dracojoe   (Dragon/Flying)   ~1.48 m Dragonjoe (#149): golden-orange plump dragon with cream belly, teal wings & antennae
  12. omnijoe    (Psychic)         ~1.69 m Mewtwojoe (#150): pale lavender-white & deep violet psychic legendary with energy orb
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


def _add_spiral_ear(
    body: core.Part,
    root: tuple[float, float, float],
    side: int,
    scale: float,
    pal_outer: str,
    pal_inner: str,
):
    """Build a curled spiral ear rising outward and coiling into a clean low-poly spiral with inner curl accent."""
    rx0, ry0, rz0 = root
    pts = [
        ((rx0, ry0, rz0), 0.042 * scale, 0.036 * scale),
        ((rx0 + 0.070 * side * scale, ry0 + 0.015 * scale, rz0 + 0.085 * scale), 0.040 * scale, 0.034 * scale),
        ((rx0 + 0.145 * side * scale, ry0 + 0.025 * scale, rz0 + 0.165 * scale), 0.038 * scale, 0.030 * scale),
        ((rx0 + 0.160 * side * scale, ry0 + 0.020 * scale, rz0 + 0.235 * scale), 0.032 * scale, 0.026 * scale),
        ((rx0 + 0.105 * side * scale, ry0 + 0.010 * scale, rz0 + 0.265 * scale), 0.027 * scale, 0.022 * scale),
        ((rx0 + 0.065 * side * scale, ry0 + 0.002 * scale, rz0 + 0.220 * scale), 0.022 * scale, 0.018 * scale),
        ((rx0 + 0.092 * side * scale, ry0 - 0.004 * scale, rz0 + 0.180 * scale), 0.016 * scale, 0.014 * scale),
    ]
    body.limb(pts, pal_outer, segs=8, cap_start=pal_outer, cap_end=pal_outer)
    # Inner curl highlight ribbon facing forward (-Y) inside the ear spiral
    inner_pts = [
        ((rx0 + 0.082 * side * scale, ry0 - 0.018 * scale, rz0 + 0.115 * scale), 0.020 * scale, 0.012 * scale),
        ((rx0 + 0.132 * side * scale, ry0 - 0.016 * scale, rz0 + 0.180 * scale), 0.022 * scale, 0.012 * scale),
        ((rx0 + 0.135 * side * scale, ry0 - 0.016 * scale, rz0 + 0.228 * scale), 0.019 * scale, 0.011 * scale),
        ((rx0 + 0.095 * side * scale, ry0 - 0.018 * scale, rz0 + 0.236 * scale), 0.016 * scale, 0.010 * scale),
        ((rx0 + 0.082 * side * scale, ry0 - 0.020 * scale, rz0 + 0.198 * scale), 0.013 * scale, 0.009 * scale),
    ]
    body.limb(inner_pts, pal_inner, segs=6, cap_start=pal_inner, cap_end=pal_inner)
    body.sphere(
        (rx0 + 0.096 * side * scale, ry0 - 0.014 * scale, rz0 + 0.205 * scale),
        0.026 * scale,
        0.020 * scale,
        0.026 * scale,
        pal_inner,
        segs=7,
        rings=4,
    )


def _add_rock_plate(
    body: core.Part,
    center: Vector,
    normal: Vector,
    radius: float,
    thickness: float,
    sides: int,
    pal_top: str,
    pal_side: str,
    angle_offset: float = 0.0,
):
    """Build a beveled polygonal boulder plate protruding along `normal` with dark seam edges."""
    n = normal.normalized()
    u, v = core.ortho_frame(n, Vector((0, 0, 1)))
    outer_center = center + n * thickness
    top_pts = [
        outer_center + (u * math.cos(angle_offset + 2.0 * math.pi * i / sides) + v * math.sin(angle_offset + 2.0 * math.pi * i / sides)) * (radius * 0.84)
        for i in range(sides)
    ]
    base_pts = [
        center + (u * math.cos(angle_offset + 2.0 * math.pi * i / sides) + v * math.sin(angle_offset + 2.0 * math.pi * i / sides)) * radius
        for i in range(sides)
    ]
    vt = [body.vert(p) for p in top_pts]
    vb = [body.vert(p) for p in base_pts]
    body.face(vt, pal_top)
    body.face(vb[::-1], pal_side)
    for i in range(sides):
        j = (i + 1) % sides
        body.face((vb[i], vb[j], vt[j], vt[i]), pal_side)


def _add_silver_spoon(body: core.Part, hand_pos: Vector, side: int, pal_silver: str, pal_shade: str):
    """Build a gleaming silver spoon with a rounded oval bowl held diagonally upward-forward."""
    hx, hy, hz = hand_pos
    bot_p = Vector((hx + 0.005 * side, hy + 0.025, hz - 0.11))
    grip_p = Vector((hx, hy, hz))
    neck_p = Vector((hx + 0.014 * side, hy - 0.048, hz + 0.16))
    bowl_base = Vector((hx + 0.018 * side, hy - 0.058, hz + 0.19))
    body.limb(
        [(bot_p, 0.011, 0.009), (grip_p, 0.012, 0.010), (neck_p, 0.010, 0.008), (bowl_base, 0.014, 0.009)],
        pal_silver,
        segs=6,
        cap_start=pal_shade,
        cap_end=pal_silver,
    )
    # Rounded oval silver spoon bowl (wider rounded top, no spear point)
    bowl_center = Vector((hx + 0.023 * side, hy - 0.072, hz + 0.275))
    u = Vector((0.96, 0.24 * side, 0.06 * side)).normalized()
    v = Vector((-0.06 * side, -0.22, 0.97)).normalized()
    thick_vec = u.cross(v).normalized() * 0.018
    oval_pts = []
    segs = 10
    for i in range(segs):
        th = 2.0 * math.pi * i / segs
        w_bulge = 1.0 + 0.16 * math.sin(th)
        oval_pts.append(bowl_center + u * (0.044 * w_bulge * math.cos(th)) + v * (0.076 * math.sin(th)))
    body.plate(oval_pts, thick_vec, pal_silver, pal_shade)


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
# 4. THUNDAJOE (#026 Raichu) — ~1.22 m warm golden-orange Raichu with spiral ears & whip lightning tail
# ======================================================================================
def build_thundajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "orange": "#e88e28",
        "orange_dk": "#b86416",
        "cream": "#f7edd2",
        "brown": "#5c3419",
        "yellow": "#f5d028",
        "tail_dk": "#262028",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.06, 0.86)
    head_s = (0.98, 0.94, 0.92)
    col, mat_pal, body = setup_creature("thundajoe", "Thundajoe", pal, tags, head_c, head_s, seed=401, cowl_main="orange", cowl_accent="brown", cowl_extra=0.020)

    # Yellow electric cheek pouches flanking Joe's cheeks (unobstructed face) + curled spiral ears above brows
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.156 * side, -0.095, 0.810), 0.036, 0.024, 0.034, "yellow", segs=8, rings=5)
        body.sphere((0.168 * side, -0.055, 0.825), 0.038, 0.034, 0.036, "orange", segs=7, rings=4)
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        _add_spiral_ear(body, (0.112 * side, 0.005, 1.01), side, scale=1.02, pal_outer="brown", pal_inner="yellow")

    # Plump pear-shaped golden-orange torso with cream belly patch & twin brown dorsal stripes
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.24, 0.02, 0.175, 0.165, 0.180),
            (0.36, 0.02, 0.220, 0.200, 0.215),
            (0.49, 0.01, 0.205, 0.185, 0.200),
            (0.61, 0.00, 0.170, 0.150, 0.170),
            (0.70, -0.01, 0.135, 0.120, 0.135),
            (0.76, -0.02, 0.110, 0.100, 0.115),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso_sec.ring(z, 14) for z in torso_sec.z], lambda _k, i: "cream" if i in (0, 1, 2, 12, 13) else "orange", cap_start="orange_dk", cap_end="orange")
    for stripe_z, stripe_y, w_half in ((0.40, 0.214, 0.135), (0.52, 0.198, 0.118)):
        body.limb(
            [
                ((-w_half, stripe_y - 0.048, stripe_z), 0.022, 0.022),
                ((-w_half * 0.5, stripe_y - 0.014, stripe_z + 0.005), 0.025, 0.025),
                ((0.0, stripe_y, stripe_z + 0.008), 0.028, 0.028),
                ((w_half * 0.5, stripe_y - 0.014, stripe_z + 0.005), 0.025, 0.025),
                ((w_half, stripe_y - 0.048, stripe_z), 0.022, 0.022),
            ],
            "brown",
            segs=6,
            cap_start="brown",
            cap_end="brown",
        )

    # Short orange arms ending in dark brown rounded forepaws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.16 * side, -0.03, 0.62), 0.052, 0.052),
                ((0.22 * side, -0.09, 0.56), 0.044, 0.044),
                ((0.25 * side, -0.15, 0.51), 0.038, 0.038),
            ],
            "orange",
            segs=8,
            cap_start="orange",
            cap_end="brown",
        )
        body.sphere((0.255 * side, -0.17, 0.50), 0.042, 0.046, 0.038, "brown", segs=8, rings=4)

    # Sturdy orange thighs & long brown hind feet grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.13, 0.29, 0.15, 0.095, 0.072, 0.054, "orange", "brown", None, (0.115, 0.245, 0.054), 0)
        body.sphere((0.139 * side, -0.16, 0.032), 0.052, 0.045, 0.030, "brown", segs=8, rings=4)

    # Long thin dark whip tail ending in a flat yellow lightning-bolt paddle!
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.18, 0.30), 0.024, 0.024),
            ((0.10, 0.32, 0.25), 0.020, 0.020),
            ((0.24, 0.43, 0.36), 0.018, 0.018),
            ((0.33, 0.44, 0.60), 0.016, 0.016),
            ((0.31, 0.38, 0.84), 0.015, 0.015),
        ],
        "tail_dk",
        segs=7,
        cap_start="tail_dk",
        cap_end="yellow",
    )
    # Flat beveled yellow lightning-bolt paddle at whip tip (large iconic silhouette visible from all angles)
    paddle_pts = [
        Vector((0.29, 0.38, 0.82)),
        Vector((0.43, 0.34, 0.87)),
        Vector((0.36, 0.33, 0.96)),
        Vector((0.52, 0.28, 1.01)),
        Vector((0.49, 0.25, 1.22)),
        Vector((0.32, 0.30, 1.07)),
        Vector((0.36, 0.32, 0.98)),
        Vector((0.24, 0.37, 0.91)),
    ]
    body.plate(paddle_pts, Vector((0.020, 0.036, 0.0)), "yellow", "orange_dk")

    core.finalize(body, mat_pal, col, seed=402, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.26), (0.0, 0.0, 0.46)),
        ("Body", "Root", (0.0, 0.0, 0.46), (0.0, -0.02, 0.70)),
        ("Head", "Body", (0.0, -0.04, 0.70), (0.0, -0.06, 1.00)),
        ("Ear.L", "Head", (0.112, 0.005, 1.01), (0.27, 0.03, 1.25)),
        ("Ear.R", "Head", (-0.112, 0.005, 1.01), (-0.27, 0.03, 1.25)),
        ("Tail", "Root", (0.0, 0.18, 0.30), (0.35, 0.36, 0.98)),
        ("Arm.L", "Body", (0.16, -0.03, 0.62), (0.255, -0.17, 0.50)),
        ("Arm.R", "Body", (-0.16, -0.03, 0.62), (-0.255, -0.17, 0.50)),
        ("Leg.L", "Root", (0.13, 0.0, 0.26), (0.14, -0.06, 0.03)),
        ("Leg.R", "Root", (-0.13, 0.0, 0.26), (-0.14, -0.06, 0.03)),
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
                "Ear.L": [((0, 1, 0), 8 * s + 4 * twitch)],
                "Ear.R": [((0, 1, 0), -8 * s)],
                "Arm.L": [((1, 0, 0), 6 * s)],
                "Arm.R": [((1, 0, 0), -6 * s)],
                "Tail": [((0, 1, 0), 14 * s), ((0, 0, 1), 8 * c)],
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
                "Ear.L": [((1, 0, 0), -10 * hop)],
                "Ear.R": [((1, 0, 0), -10 * hop)],
                "Tail": [((0, 1, 0), 18 * s)],
            },
            (0, 0, 0.052 * hop),
        )

    def attack(t):
        if t < 0.24:
            w = math.sin(math.pi * 0.5 * (t / 0.24))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Head": [((1, 0, 0), 10 * w)],
                    "Ear.L": [((1, 0, 0), 16 * w)],
                    "Ear.R": [((1, 0, 0), 16 * w)],
                    "Tail": [((0, 0, 1), -22 * w)],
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
                "Ear.L": [((1, 0, 0), 16 * blend - 24 * p)],
                "Ear.R": [((1, 0, 0), 16 * blend - 24 * p)],
                "Arm.L": [((1, 0, 0), -34 * p)],
                "Arm.R": [((1, 0, 0), -34 * p)],
                "Tail": [((0, 0, 1), -22 * blend + 32 * math.sin(4 * math.pi * u))],
            },
            (0, -0.24 * p + 0.07 * blend, 0.12 * p - 0.03 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(4 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "Head": [((0, 0, 1), 12 * sh)],
                "Ear.L": [((0, 1, 0), 26 * p)],
                "Ear.R": [((0, 1, 0), -26 * p)],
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
        ortho_scale=1.58,
        face_target=head_c,
    )


# ======================================================================================
# 5. TITANOJOE (#076 Golem) — ~1.18 m huge interlocking brown-grey boulder shell + reptilian limbs
# ======================================================================================
def build_titanojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "rock": "#7c7060",
        "rock_dk": "#5c5246",
        "rock_hi": "#9c8f7d",
        "olive": "#a8986c",
        "olive_dk": "#7e704c",
        "claw": "#f2efe6",
    }
    tags = ["root", "body", "head", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.35, 0.78)
    head_s = (0.96, 0.88, 0.90)
    col, mat_pal, body = setup_creature("titanojoe", "Titanojoe", pal, tags, head_c, head_s, seed=501, cowl_main="olive", cowl_accent="olive_dk", cowl_extra=0.022)

    # Olive-tan reptilian neck collar connecting head cleanly into the front shell opening
    body.tag = "head"
    body.sphere((0.0, -0.25, 0.74), 0.16, 0.14, 0.14, "olive_dk", segs=10, rings=5)

    # HUGE round interlocking brown-grey faceted boulder shell with beveled polygonal rock-plate seams
    body.tag = "body"
    shell_c = Vector((0.0, 0.10, 0.68))
    shell_rx, shell_ry, shell_rz = 0.45, 0.41, 0.42
    body.sphere(shell_c, shell_rx, shell_ry, shell_rz, "rock_dk", segs=14, rings=7)

    # Layered interlocking beveled rock plates across the boulder dome, back, sides, and chest
    plate_rings = [
        (78.0, 1, 0.185, 0.046, 6),
        (48.0, 6, 0.175, 0.044, 6),
        (14.0, 8, 0.168, 0.042, 6),
        (-20.0, 7, 0.160, 0.040, 5),
    ]
    for lat_deg, count, p_rad, p_thick, sides in plate_rings:
        lat = math.radians(lat_deg)
        for idx in range(count):
            lon = (2.0 * math.pi * idx / count) + math.radians(lat_deg * 0.5)
            nx = math.cos(lat) * math.sin(lon)
            ny = -math.cos(lat) * math.cos(lon)
            nz = math.sin(lat)
            # Leave openings cleanly for Joe's front head socket, side arm sockets, and bottom leg sockets
            if ny < -0.56 and -0.05 < nz < 0.56:
                continue
            if abs(nx) > 0.76 and -0.28 < nz < 0.24:
                continue
            if nz < -0.60:
                continue
            n_dir = Vector((nx, ny, nz)).normalized()
            p_pos = shell_c + Vector((nx * shell_rx * 0.94, ny * shell_ry * 0.94, nz * shell_rz * 0.94))
            pal_top = "rock_hi" if (idx + int(lat_deg)) % 2 == 0 else "rock"
            _add_rock_plate(body, p_pos, n_dir, p_rad, p_thick, sides, pal_top, "rock_dk", angle_offset=idx * 0.45)

    # Tan-olive reptilian muscular arms emerging from shell sockets with 3 white claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.40 * side, -0.02, 0.66), 0.105, 0.105, 0.105, "rock_dk", segs=8, rings=4)
        body.limb(
            [
                ((0.41 * side, -0.02, 0.65), 0.092, 0.088),
                ((0.54 * side, -0.10, 0.55), 0.084, 0.080),
                ((0.52 * side, -0.24, 0.44), 0.088, 0.082),
            ],
            "olive",
            segs=9,
            cap_start="olive_dk",
            cap_end="olive",
        )
        fx, fy, fz = 0.52 * side, -0.27, 0.41
        body.sphere((fx, fy, fz), 0.082, 0.088, 0.072, "olive_dk", segs=8, rings=4)
        for dx, dz in ((-0.044, -0.015), (0.0, 0.016), (0.044, -0.015)):
            body.cone((fx + dx, fy - 0.06, fz + dz), (fx + dx * 1.25, fy - 0.16, fz - 0.02 + dz), 0.024, "claw", segs=5)

    # Chunky clawed tan-olive reptilian legs grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.22, 0.34, 0.17, 0.132, 0.112, 0.102, "olive", "olive_dk", "claw", (0.16, 0.21, 0.078), 3)

    core.finalize(body, mat_pal, col, seed=502, jitter=0.036, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.04, 0.32), (0.0, 0.04, 0.56)),
        ("Body", "Root", (0.0, 0.06, 0.56), (0.0, 0.06, 1.04)),
        ("Head", "Body", (0.0, -0.26, 0.72), (0.0, -0.35, 0.96)),
        ("Arm.L", "Body", (0.41, -0.02, 0.65), (0.52, -0.27, 0.41)),
        ("Arm.R", "Body", (-0.41, -0.02, 0.65), (-0.52, -0.27, 0.41)),
        ("Leg.L", "Root", (0.22, 0.02, 0.34), (0.23, -0.03, 0.03)),
        ("Leg.R", "Root", (-0.22, 0.02, 0.34), (-0.23, -0.03, 0.03)),
    ]
    arm = core.build_armature_from_spec("Titanojoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {"root": "Root", "body": "Body", "head": "Head", "arm_l": "Arm.L", "arm_r": "Arm.R", "leg_l": "Leg.L", "leg_r": "Leg.R"}
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 2.5 * s)],
                "Head": [((1, 0, 0), -2.0 * s)],
                "Arm.L": [((1, 0, 0), 7 * s)],
                "Arm.R": [((1, 0, 0), -7 * s)],
            },
            (0, 0, 0.014 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 6.0 * s), ((1, 0, 0), 5)],
                "Leg.L": [((1, 0, 0), 24 * s)],
                "Leg.R": [((1, 0, 0), -24 * s)],
                "Arm.L": [((1, 0, 0), -22 * s)],
                "Arm.R": [((1, 0, 0), 22 * s)],
            },
            (0, 0, 0.032 * abs(s)),
        )

    def attack(t):
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Arm.L": [((1, 0, 0), 26 * w), ((0, 1, 0), -20 * w)],
                    "Arm.R": [((1, 0, 0), 26 * w), ((0, 1, 0), 20 * w)],
                },
                (0, 0.08 * w, 0.03 * w),
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 26 * p)],
                "Arm.L": [((1, 0, 0), 26 * blend - 72 * p), ((0, 0, 1), 20 * p)],
                "Arm.R": [((1, 0, 0), 26 * blend - 72 * p), ((0, 0, 1), -20 * p)],
            },
            (0, -0.26 * p + 0.08 * blend, 0.08 * p + 0.03 * blend),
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
        target_z=0.62,
        ortho_scale=1.70,
        face_target=head_c,
        face_ortho=0.56,
    )


# ======================================================================================
# 6. GALEJOE (#018 Pidgeot) — ~1.52 m tan-brown & cream Pidgeot with crimson-gold crest
# ======================================================================================
def build_galejoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "tan": "#b6844e",
        "brown_dk": "#6b4728",
        "cream": "#f5ebd2",
        "crest_red": "#d93829",
        "crest_gold": "#f5d038",
        "tail_red": "#c4452b",
        "claw": "#d9a88c",
        "talon_tip": "#2c2830",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    head_c = (0.0, -0.08, 1.08)
    head_s = (0.98, 0.94, 0.94)
    col, mat_pal, body = setup_creature("galejoe", "Galejoe", pal, tags, head_c, head_s, seed=601, cowl_main="tan", cowl_accent="cream", cowl_extra=0.022)

    # Iconic long sweeping crimson-red & golden-yellow Pidgeot crest plumage flowing far back from crown above brows
    body.tag = "head"
    crest_specs = (
        ((0.0, -0.02, 1.24), (0.0, 0.22, 1.44), (0.0, 0.52, 1.54), 0.105, 0.125, 0.032, "crest_red", "brown_dk"),
        ((0.050, -0.01, 1.23), (0.090, 0.21, 1.38), (0.125, 0.45, 1.45), 0.074, 0.086, 0.026, "crest_gold", "crest_red"),
        ((-0.050, -0.01, 1.23), (-0.090, 0.21, 1.38), (-0.125, 0.45, 1.45), 0.074, 0.086, 0.026, "crest_gold", "crest_red"),
        ((0.092, 0.01, 1.21), (0.155, 0.20, 1.33), (0.215, 0.37, 1.37), 0.060, 0.068, 0.022, "crest_red", "brown_dk"),
        ((-0.092, 0.01, 1.21), (-0.155, 0.20, 1.33), (-0.215, 0.37, 1.37), 0.060, 0.068, 0.022, "crest_red", "brown_dk"),
    )
    for b_p, m_p, t_p, wb, wm, th, p_top, p_bot in crest_specs:
        _add_curved_blade(body, Vector(b_p), Vector(m_p), Vector(t_p), wb, wm, th, p_top, p_bot, up_hint=Vector((0, -1, 0)))

    # Swept cheek-side plumage strictly behind Joe's cheeks
    for side in (1, -1):
        _add_curved_blade(
            body,
            Vector((0.155 * side, -0.01, 1.07)),
            Vector((0.205 * side, 0.06, 1.11)),
            Vector((0.250 * side, 0.14, 1.15)),
            0.052,
            0.048,
            0.020,
            "tan",
            "cream",
            up_hint=Vector((0, -1, 0)),
        )

    # Proud warm tan-brown & soft cream avian raptor torso
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.33, 0.05, 0.15, 0.14, 0.16),
            (0.48, 0.03, 0.23, 0.20, 0.22),
            (0.64, 0.01, 0.24, 0.21, 0.23),
            (0.79, -0.01, 0.21, 0.18, 0.20),
            (0.92, -0.03, 0.15, 0.14, 0.15),
        ],
        pf=0.92,
        pb=1.0,
    )
    body.loft([torso_sec.ring(z, 14) for z in torso_sec.z], lambda _k, i: "cream" if i in (0, 1, 2, 12, 13) else "tan", cap_start="brown_dk", cap_end="tan")
    for side in (1, -1):
        body.sphere((0.18 * side, -0.04, 0.84), 0.082, 0.088, 0.068, "tan", segs=8, rings=4)

    # Wide layered avian wings: tan top plumage, dark brown wing-tips, soft cream underwings
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        body.limb(
            [((0.18 * side, 0.00, 0.84), 0.038, 0.032), ((0.54 * side, 0.05, 0.92), 0.034, 0.028), ((0.90 * side, 0.15, 0.84), 0.024, 0.018)],
            "tan",
            segs=7,
            cap_start="tan",
            cap_end="brown_dk",
        )
        w_pts = [
            Vector((0.18 * side, 0.02, 0.83)),
            Vector((0.52 * side, 0.06, 0.91)),
            Vector((0.88 * side, 0.15, 0.83)),
            Vector((0.72 * side, 0.21, 0.63)),
            Vector((0.24 * side, 0.12, 0.60)),
        ]
        body.plate(w_pts, Vector((0.0, 0.028, -0.026)), "tan", "cream")
        for idx in range(4):
            u = idx / 3.0
            bx = (0.25 + u * 0.34) * side
            by = 0.10 + u * 0.04
            bz = 0.74 + u * 0.04
            tx = (0.29 + u * 0.42) * side
            ty = 0.22 + u * 0.04
            tz = 0.52 + u * 0.03
            _add_curved_blade(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5, (by + ty) * 0.5, (bz + tz) * 0.5 + 0.02)),
                Vector((tx, ty, tz)),
                0.098,
                0.108,
                0.024,
                "tan" if idx < 2 else "brown_dk",
                "cream",
                up_hint=Vector((0, -1, 0)),
            )
        for idx in range(6):
            u = idx / 5.0
            bx = (0.58 + u * 0.27) * side
            by = 0.12 + u * 0.03
            bz = 0.79 - u * 0.04
            tx = (0.90 + (1.0 - abs(u - 0.35)) * 0.28) * side
            ty = 0.24 + u * 0.07
            tz = 0.78 - u * 0.26
            _add_curved_blade(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5, (by + ty) * 0.5 - 0.01, (bz + tz) * 0.5 + 0.02)),
                Vector((tx, ty, tz)),
                0.084,
                0.092,
                0.022,
                "brown_dk" if idx >= 2 else "tan",
                "cream",
                up_hint=Vector((0, -1, 0)),
            )

    # Fanned reddish-brown tail feathers
    body.tag = "tail"
    for idx in range(5):
        ang = (idx - 2) * 0.24
        tx = math.sin(ang) * 0.32
        ty = 0.50 + math.cos(ang) * 0.06
        tz = 0.25 - abs(idx - 2) * 0.02
        _add_curved_blade(
            body,
            Vector((tx * 0.25, 0.18, 0.39)),
            Vector((tx * 0.65, 0.35, 0.33)),
            Vector((tx, ty, tz)),
            0.090,
            0.104,
            0.024,
            "tail_red" if idx in (1, 2, 3) else "brown_dk",
            "brown_dk",
        )

    # Feathered tan thighs & pale tan-pink raptor talons grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.limb(
            [
                ((0.125 * side, 0.01, 0.38), 0.076, 0.078),
                ((0.140 * side, -0.025, 0.22), 0.052, 0.054),
            ],
            "tan",
            segs=8,
            cap_start="brown_dk",
            cap_end="tan",
        )
        body.limb(
            [
                ((0.140 * side, -0.025, 0.22), 0.044, 0.044),
                ((0.140 * side, 0.018, 0.11), 0.034, 0.036),
                ((0.140 * side, -0.015, 0.030), 0.032, 0.038),
            ],
            "claw",
            segs=8,
            cap_start="claw",
            cap_end="claw",
        )
        for ang in (-0.40, 0.0, 0.40):
            dx = math.sin(ang) * 0.072
            dy = -0.082 * math.cos(ang)
            mid_pt = (0.140 * side + dx * 0.6, -0.022 + dy * 0.6, 0.028)
            tip_pt = (0.140 * side + dx, -0.022 + dy, 0.014)
            body.limb(
                [((0.140 * side, -0.022, 0.028), 0.016, 0.016), (mid_pt, 0.014, 0.014), (tip_pt, 0.010, 0.010)],
                "claw",
                segs=5,
                cap_end="claw",
            )
            body.cone(tip_pt, (0.140 * side + dx * 1.30, -0.022 + dy * 1.34, 0.004), 0.011, "talon_tip", segs=5)
        body.cone((0.140 * side, 0.005, 0.026), (0.140 * side, 0.078, 0.006), 0.015, "claw", segs=5)

    core.finalize(body, mat_pal, col, seed=602, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.38), (0.0, 0.0, 0.58)),
        ("Body", "Root", (0.0, 0.0, 0.58), (0.0, -0.03, 0.92)),
        ("Head", "Body", (0.0, -0.05, 0.92), (0.0, -0.08, 1.24)),
        ("Wing.L", "Body", (0.18, 0.02, 0.83), (0.94, 0.16, 0.80)),
        ("Wing.R", "Body", (-0.18, 0.02, 0.83), (-0.94, 0.16, 0.80)),
        ("Tail", "Root", (0.0, 0.18, 0.39), (0.0, 0.44, 0.27)),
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
# 8. FROSTAJOE (#131 Lapras) — ~1.26 m ocean-blue & cream sea-plesiosaur with bumped grey shell
# ======================================================================================
def build_frostajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "blue": "#4ba3d9",
        "blue_dk": "#2f78ad",
        "cream": "#f3ebd0",
        "shell": "#8c96a4",
        "shell_dk": "#646d7a",
        "shell_hi": "#b4bcc7",
        "horn": "#e8e2d0",
    }
    tags = ["root", "body", "neck", "head", "ear_l", "ear_r", "arm_l", "arm_r", "leg_l", "leg_r", "tail"]
    head_c = (0.0, -0.34, 0.96)
    head_s = (0.94, 0.90, 0.92)
    col, mat_pal, body = setup_creature("frostajoe", "Frostajoe", pal, tags, head_c, head_s, seed=801, cowl_main="blue", cowl_accent="blue_dk", cowl_extra=0.020)

    # Small blunt ivory forehead horn cleanly above brows + curled spiral ears
    body.tag = "head"
    body.cone((0.0, -0.39, 1.13), (0.0, -0.44, 1.25), 0.036, "horn", segs=8, r_tip=0.015)
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        _add_spiral_ear(body, (0.145 * side, -0.30, 0.96), side, scale=0.80, pal_outer="blue", pal_inner="blue_dk")

    # Long curving swan-like neck: pale cream front, ocean-blue back
    body.tag = "neck"
    neck_pts = [
        ((0.0, -0.10, 0.28), 0.135, 0.130),
        ((0.0, -0.20, 0.44), 0.118, 0.115),
        ((0.0, -0.27, 0.60), 0.106, 0.104),
        ((0.0, -0.31, 0.74), 0.098, 0.096),
        ((0.0, -0.33, 0.85), 0.096, 0.092),
    ]
    neck_rings = []
    for pos_t, rx, ry in neck_pts:
        neck_rings.append(core.ellipse_ring(pos_t[0], pos_t[1], pos_t[2], rx, ry, 12))
    body.loft(
        neck_rings,
        lambda _k, i: "cream" if i in (0, 1, 2, 10, 11) else "blue",
        cap_start="blue_dk",
        cap_end="blue",
    )

    # Graceful sea-plesiosaur hull + pale cream underbelly + large rounded grey turtle shell with conical bumps
    body.tag = "body"
    hull_pts = [
        ((0.0, -0.16, 0.19), 0.18, 0.14),
        ((0.0, -0.02, 0.20), 0.28, 0.16),
        ((0.0, 0.16, 0.20), 0.30, 0.16),
        ((0.0, 0.34, 0.19), 0.24, 0.14),
        ((0.0, 0.47, 0.17), 0.14, 0.10),
    ]
    hull_rings = []
    for pos_t, rx, rz in hull_pts:
        cx, cy, cz = pos_t
        ring = []
        for i in range(12):
            th = -math.pi / 2 + 2.0 * math.pi * i / 12
            ring.append(Vector((cx + rx * math.cos(th), cy, cz + rz * math.sin(th))))
        hull_rings.append(ring)
    body.loft(
        hull_rings,
        lambda _k, i: "cream" if i in (0, 1, 2, 10, 11) else "blue",
        cap_start="cream",
        cap_end="blue_dk",
    )

    # Large rounded grey turtle shell & beveled rim (positioned behind neck so rim never crosses cream neck front)
    shell_c = Vector((0.0, 0.20, 0.31))
    body.sphere(shell_c, 0.31, 0.34, 0.21, "shell", segs=14, rings=6)
    add_faceted_ring(body, (0.0, 0.20, 0.25), (math.pi * 0.5, 0.0, 0.0), 0.31, 0.028, "shell_dk", segs=16, tube_segs=6)
    # Blunt conical bumps studded cleanly across the grey carapace
    bump_specs = (
        (0.0, 0.19, 0.49, 0.0, 0.0, 0.11, 0.070),
        (0.0, 0.02, 0.44, 0.0, -0.05, 0.09, 0.060),
        (0.0, 0.36, 0.44, 0.0, 0.05, 0.09, 0.060),
        (0.18, 0.09, 0.43, 0.07, -0.02, 0.08, 0.058),
        (-0.18, 0.09, 0.43, -0.07, -0.02, 0.08, 0.058),
        (0.19, 0.27, 0.42, 0.08, 0.03, 0.08, 0.058),
        (-0.19, 0.27, 0.42, -0.08, 0.03, 0.08, 0.058),
        (0.13, 0.42, 0.37, 0.06, 0.07, 0.07, 0.050),
        (-0.13, 0.42, 0.37, -0.06, 0.07, 0.07, 0.050),
    )
    for bx, by, bz, dx, dy, dz, br in bump_specs:
        body.cone((bx, by, bz - 0.02), (bx + dx, by + dy, bz + dz), br, "shell_hi", segs=7, r_tip=br * 0.36)

    # 2 large wide hydrodynamic front flippers grounded cleanly at Z=0
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        _add_curved_blade(
            body,
            Vector((0.23 * side, -0.05, 0.16)),
            Vector((0.48 * side, -0.01, 0.09)),
            Vector((0.74 * side, 0.12, 0.018)),
            0.16,
            0.22,
            0.044,
            "blue",
            "blue_dk",
            up_hint=Vector((0, 0, 1)),
        )
        body.sphere((0.46 * side, -0.01, 0.065), 0.12, 0.085, 0.032, "blue_dk", segs=8, rings=4)

    # 2 smaller hydrodynamic rear flippers grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        _add_curved_blade(
            body,
            Vector((0.18 * side, 0.32, 0.11)),
            Vector((0.32 * side, 0.38, 0.05)),
            Vector((0.46 * side, 0.46, 0.014)),
            0.11,
            0.14,
            0.032,
            "blue",
            "blue_dk",
            up_hint=Vector((0, 0, 1)),
        )

    # Smooth tapered plesiosaur tail
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.45, 0.17), 0.105, 0.085),
            ((0.0, 0.60, 0.17), 0.065, 0.055),
            ((0.0, 0.74, 0.19), 0.022, 0.020),
        ],
        "blue",
        segs=8,
        cap_start="blue_dk",
        cap_end="blue",
    )

    core.finalize(body, mat_pal, col, seed=802, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.12, 0.14), (0.0, 0.12, 0.28)),
        ("Body", "Root", (0.0, 0.12, 0.22), (0.0, -0.08, 0.32)),
        ("Neck", "Body", (0.0, -0.14, 0.32), (0.0, -0.32, 0.84)),
        ("Head", "Neck", (0.0, -0.32, 0.84), (0.0, -0.34, 1.12)),
        ("Ear.L", "Head", (0.145, -0.30, 0.96), (0.28, -0.28, 1.16)),
        ("Ear.R", "Head", (-0.145, -0.30, 0.96), (-0.28, -0.28, 1.16)),
        ("Arm.L", "Body", (0.23, -0.05, 0.15), (0.72, 0.10, 0.02)),
        ("Arm.R", "Body", (-0.23, -0.05, 0.15), (-0.72, 0.10, 0.02)),
        ("Leg.L", "Root", (0.18, 0.32, 0.11), (0.45, 0.45, 0.02)),
        ("Leg.R", "Root", (-0.18, 0.32, 0.11), (-0.45, 0.45, 0.02)),
        ("Tail", "Root", (0.0, 0.45, 0.17), (0.0, 0.74, 0.19)),
    ]
    arm = core.build_armature_from_spec("Frostajoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "neck": "Neck",
                "head": "Head",
                "ear_l": "Ear.L",
                "ear_r": "Ear.R",
                "arm_l": "Arm.L",
                "arm_r": "Arm.R",
                "leg_l": "Leg.L",
                "leg_r": "Leg.R",
                "tail": "Tail",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 2.5 * s)],
                "Neck": [((1, 0, 0), 4.5 * s), ((0, 0, 1), 4 * c)],
                "Head": [((1, 0, 0), -3.5 * s), ((0, 0, 1), 5 * c)],
                "Arm.L": [((0, 1, 0), 7 * s)],
                "Arm.R": [((0, 1, 0), -7 * s)],
                "Tail": [((0, 0, 1), 8 * s)],
            },
            (0, 0, 0.014 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 4.5 * s), ((1, 0, 0), 4)],
                "Neck": [((1, 0, 0), 7 * c)],
                "Head": [((1, 0, 0), -5 * c)],
                "Arm.L": [((0, 0, 1), 20 * s), ((0, 1, 0), 12 * c)],
                "Arm.R": [((0, 0, 1), 20 * s), ((0, 1, 0), -12 * c)],
                "Leg.L": [((0, 0, 1), -16 * s)],
                "Leg.R": [((0, 0, 1), -16 * s)],
                "Tail": [((0, 0, 1), 14 * s)],
            },
            (0, 0, 0.024 * abs(s)),
        )

    def attack(t):
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -10 * w)],
                    "Neck": [((1, 0, 0), -18 * w)],
                    "Head": [((1, 0, 0), 12 * w)],
                    "Arm.L": [((0, 1, 0), -18 * w)],
                    "Arm.R": [((0, 1, 0), 18 * w)],
                },
                (0, 0.06 * w, 0.02 * w),
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -10 * blend + 16 * p)],
                "Neck": [((1, 0, 0), -18 * blend + 28 * p)],
                "Head": [((1, 0, 0), 12 * blend - 16 * p)],
                "Arm.L": [((0, 1, 0), -18 * blend + 22 * p), ((0, 0, 1), -24 * p)],
                "Arm.R": [((0, 1, 0), 18 * blend - 22 * p), ((0, 0, 1), 24 * p)],
                "Tail": [((1, 0, 0), 14 * p)],
            },
            (0, -0.22 * p + 0.06 * blend, 0.06 * p + 0.02 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -14 * p)],
                "Neck": [((1, 0, 0), -14 * p)],
                "Head": [((0, 0, 1), 12 * sh)],
                "Arm.L": [((0, 1, 0), -20 * p)],
                "Arm.R": [((0, 1, 0), 20 * p)],
            },
            (0, 0.14 * p, 0.02 * p),
        )

    bake_and_finish(
        "frostajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.9, walk), ("Attack", 0.95, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.56,
        ortho_scale=1.74,
        face_target=head_c,
        face_ortho=0.54,
    )


# ======================================================================================
# 9. PSYJOE (#065 Alakazam) — ~1.48 m golden-yellow fox-humanoid with brown armor & twin silver spoons
# ======================================================================================
def build_psyjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "gold": "#e8c238",
        "gold_hi": "#f7dc5e",
        "gold_dk": "#b8941e",
        "brown": "#784c28",
        "brown_dk": "#523218",
        "spoon": "#d8e2ee",
        "spoon_sh": "#9fb0c7",
        "nail": "#f5eedc",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.05, 1.06)
    head_s = (0.96, 0.92, 0.94)
    col, mat_pal, body = setup_creature("psyjoe", "Psyjoe", pal, tags, head_c, head_s, seed=901, cowl_main="gold", cowl_accent="brown", cowl_extra=0.020)

    # Tall pointed golden fox ears cleanly above brows + sweeping golden mustache whiskers strictly outside/below cheeks
    body.tag = "head"
    body.cone((0.0, 0.01, 1.24), (0.0, 0.08, 1.36), 0.044, "gold_hi", segs=5)
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        body.cone((0.115 * side, 0.00, 1.19), (0.255 * side, 0.06, 1.50), (0.058, 0.070), "gold", segs=6)
        body.cone((0.125 * side, -0.02, 1.21), (0.220 * side, 0.03, 1.42), (0.028, 0.036), "brown", segs=5)

    # Long sweeping golden mustache whiskers flanking the lower jaw (strictly outside/below cheeks, clear in front of pauldrons)
    body.tag = "head"
    for side in (1, -1):
        _add_curved_blade(
            body,
            Vector((0.115 * side, -0.145, 0.865)),
            Vector((0.235 * side, -0.215, 0.785)),
            Vector((0.390 * side, -0.175, 0.655)),
            0.064,
            0.088,
            0.022,
            "gold_hi",
            "gold_dk",
            up_hint=Vector((0, -1, 0)),
        )
        _add_curved_blade(
            body,
            Vector((0.105 * side, -0.135, 0.840)),
            Vector((0.195 * side, -0.185, 0.750)),
            Vector((0.275 * side, -0.155, 0.640)),
            0.044,
            0.056,
            0.018,
            "gold",
            "gold_dk",
            up_hint=Vector((0, -1, 0)),
        )

    # Sleek golden-yellow torso with sculpted brown chest plate, hip belt & shoulder pauldrons
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.40, 0.02, 0.145, 0.115, 0.125),
            (0.54, 0.01, 0.115, 0.100, 0.110),
            (0.66, 0.00, 0.145, 0.125, 0.135),
            (0.78, -0.01, 0.175, 0.145, 0.155),
            (0.88, -0.03, 0.110, 0.095, 0.105),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 14) for z in torso_sec.z],
        lambda k, i: "brown" if (k >= 2 and i in (0, 1, 2, 12, 13)) or (k == 0 and i in (0, 1, 13)) else "gold",
        cap_start="brown_dk",
        cap_end="gold",
    )
    # Rounded pelvic bridge + angular sculpted brown chest armor plate & shoulder pauldrons
    body.sphere((0.0, 0.01, 0.42), 0.155, 0.120, 0.095, "gold", segs=10, rings=5)
    body.box((0.0, -0.125, 0.73), 0.21, 0.050, 0.15, "brown")
    body.box((0.0, -0.132, 0.67), 0.15, 0.044, 0.055, "brown_dk")
    body.box((0.0, -0.105, 0.46), 0.16, 0.045, 0.065, "brown")
    for side in (1, -1):
        body.octa((0.205 * side, -0.01, 0.81), 0.082, 0.095, 0.062, "brown")

    # Articulated golden arms with brown forearm bracers & TWO gleaming silver spoons (one in each hand!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.19 * side, -0.02, 0.79), 0.048, 0.048),
                ((0.27 * side, -0.09, 0.69), 0.042, 0.042),
                ((0.28 * side, -0.21, 0.66), 0.046, 0.046),
            ],
            "gold",
            segs=8,
            cap_start="brown",
            cap_end="gold_hi",
        )
        # Brown forearm bracer & 3-fingered golden fist gripping spoon
        body.limb(
            [((0.27 * side, -0.11, 0.68), 0.050, 0.050), ((0.28 * side, -0.18, 0.67), 0.052, 0.052)],
            "brown",
            segs=8,
            cap_start="brown_dk",
            cap_end="brown",
        )
        hand_p = Vector((0.285 * side, -0.23, 0.66))
        body.sphere(hand_p, 0.042, 0.044, 0.038, "gold_hi", segs=8, rings=4)
        for dz in (-0.016, 0.0, 0.016):
            body.cone((hand_p.x, hand_p.y - 0.02, hand_p.z + dz), (hand_p.x - 0.015 * side, hand_p.y - 0.06, hand_p.z + dz), 0.011, "nail", segs=5)
        _add_silver_spoon(body, hand_p, side, "spoon", "spoon_sh")

    # Articulated bipedal golden legs grounded at Z=0 with sculpted brown knee guards
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.13, 0.44, 0.23, 0.088, 0.068, 0.056, "gold", "gold_dk", "nail", (0.11, 0.165, 0.058), 2)
        body.octa((0.136 * side, -0.095, 0.235), 0.056, 0.048, 0.066, "brown")

    core.finalize(body, mat_pal, col, seed=902, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.36), (0.0, 0.0, 0.56)),
        ("Body", "Root", (0.0, 0.0, 0.56), (0.0, -0.03, 0.88)),
        ("Head", "Body", (0.0, -0.04, 0.88), (0.0, -0.05, 1.24)),
        ("Ear.L", "Head", (0.115, 0.00, 1.19), (0.255, 0.06, 1.50)),
        ("Ear.R", "Head", (-0.115, 0.00, 1.19), (-0.255, 0.06, 1.50)),
        ("Arm.L", "Body", (0.19, -0.02, 0.79), (0.285, -0.23, 0.66)),
        ("Arm.R", "Body", (-0.19, -0.02, 0.79), (-0.285, -0.23, 0.66)),
        ("Leg.L", "Root", (0.13, 0.0, 0.44), (0.14, -0.04, 0.03)),
        ("Leg.R", "Root", (-0.13, 0.0, 0.44), (-0.14, -0.04, 0.03)),
    ]
    arm = core.build_armature_from_spec("Psyjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "ear_l": "Ear.L",
                "ear_r": "Ear.R",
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
                "Body": [((1, 0, 0), 2.5 * s)],
                "Head": [((0, 0, 1), 5 * c)],
                "Ear.L": [((0, 1, 0), 6 * s)],
                "Ear.R": [((0, 1, 0), -6 * s)],
                "Arm.L": [((1, 0, 0), 8 * s), ((0, 0, 1), 5 * c)],
                "Arm.R": [((1, 0, 0), -8 * s), ((0, 0, 1), -5 * c)],
            },
            (0, 0, 0.016 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 8), ((0, 1, 0), 5 * s)],
                "Leg.L": [((1, 0, 0), 26 * s)],
                "Leg.R": [((1, 0, 0), -26 * s)],
                "Arm.L": [((1, 0, 0), -18 * s)],
                "Arm.R": [((1, 0, 0), 18 * s)],
            },
            (0, 0, 0.032 * abs(s)),
        )

    def attack(t):
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -12 * w)],
                    "Arm.L": [((0, 1, 0), -28 * w), ((1, 0, 0), 14 * w)],
                    "Arm.R": [((0, 1, 0), 28 * w), ((1, 0, 0), 14 * w)],
                },
                (0, 0.06 * w, 0.03 * w),
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -12 * blend + 20 * p)],
                "Head": [((1, 0, 0), -10 * p)],
                "Arm.L": [((0, 1, 0), -28 * blend), ((1, 0, 0), 14 * blend - 48 * p)],
                "Arm.R": [((0, 1, 0), 28 * blend), ((1, 0, 0), 14 * blend - 48 * p)],
            },
            (0, -0.20 * p + 0.06 * blend, 0.08 * p + 0.03 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -18 * p)],
                "Head": [((0, 0, 1), 12 * sh)],
                "Arm.L": [((0, 1, 0), -24 * p)],
                "Arm.R": [((0, 1, 0), 24 * p)],
            },
            (0, 0.14 * p, 0.03 * p),
        )

    bake_and_finish(
        "psyjoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.76,
        ortho_scale=1.74,
        face_target=head_c,
    )


# ======================================================================================
# 10. MAGMAJOE (#126 Magmar) — ~1.35 m upright crimson-and-yellow flame-patterned biped
# ======================================================================================
def build_magmajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "red": "#d92d26",
        "red_dk": "#9e1c16",
        "yellow": "#f5c828",
        "orange": "#f26419",
        "shackle": "#2e3038",
        "shackle_hi": "#565a68",
        "claw": "#f5eedc",
    }
    tags = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.06, 1.00)
    head_s = (0.98, 0.94, 0.94)
    col, mat_pal, body = setup_creature("magmajoe", "Magmajoe", pal, tags, head_c, head_s, seed=1001, cowl_main="red", cowl_accent="yellow", cowl_extra=0.022)

    # Twin rounded crimson flame forehead bumps cleanly above Joe's crown
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.082 * side, 0.01, 1.24), 0.074, 0.074, 0.092, "red", segs=10, rings=6)
        body.sphere((0.086 * side, 0.02, 1.32), 0.040, 0.040, 0.052, "red", segs=8, rings=5)

    # Upright bipedal crimson-red & bright-yellow flame-patterned torso + flared yellow flame-ruff collar
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.32, 0.02, 0.18, 0.16, 0.18),
            (0.46, 0.02, 0.24, 0.22, 0.23),
            (0.60, 0.01, 0.22, 0.20, 0.21),
            (0.72, -0.01, 0.17, 0.15, 0.16),
            (0.80, -0.03, 0.12, 0.11, 0.12),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 14) for z in torso_sec.z],
        lambda k, i: "yellow" if i in (0, 1, 2, 12, 13) or (k in (1, 2) and i in (3, 11)) else "red",
        cap_start="red_dk",
        cap_end="yellow",
    )
    # Crimson flame-pattern tongues rising across the bright-yellow belly & yellow dorsal spine spikes
    for fx, fz, h in ((0.0, 0.36, 0.16), (0.08, 0.38, 0.13), (-0.08, 0.38, 0.13)):
        body.cone((fx, -0.20, fz), (fx * 1.1, -0.21, fz + h), 0.044, "red", segs=5)
    for bz in (0.44, 0.56, 0.68):
        body.cone((0.0, 0.20, bz), (0.0, 0.30, bz + 0.06), 0.036, "yellow", segs=5)

    # Flared yellow flame-ruff collar circling the neck (low enough in front to leave Joe's chin 100% clear)
    for idx in range(10):
        ang = 2.0 * math.pi * idx / 10
        sx, sy = math.sin(ang), -math.cos(ang)
        z_base = 0.77 if sy < -0.3 else 0.80
        z_tip = 0.83 if sy < -0.3 else 0.90
        _add_curved_blade(
            body,
            Vector((sx * 0.12, sy * 0.12 - 0.02, z_base)),
            Vector((sx * 0.21, sy * 0.21 - 0.02, (z_base + z_tip) * 0.5 + 0.02)),
            Vector((sx * 0.27, sy * 0.27 - 0.02, z_tip)),
            0.068,
            0.082,
            0.024,
            "yellow",
            "orange",
            up_hint=Vector((0, 0, 1)),
        )

    # Clawed crimson arms with dark metallic wrist shackles
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.19 * side, -0.02, 0.72), 0.066, 0.066),
                ((0.27 * side, -0.08, 0.63), 0.058, 0.058),
                ((0.30 * side, -0.16, 0.54), 0.052, 0.052),
            ],
            "red",
            segs=8,
            cap_start="red",
            cap_end="red",
        )
        add_faceted_ring(body, (0.29 * side, -0.14, 0.57), (0.65, 0.25 * side, 0.0), 0.060, 0.018, "shackle", segs=10, tube_segs=5)
        body.sphere((0.305 * side, -0.18, 0.52), 0.054, 0.056, 0.048, "red_dk", segs=8, rings=4)
        for dx, dz in ((-0.024, -0.014), (0.0, 0.016), (0.024, -0.014)):
            body.cone((0.305 * side + dx, -0.22, 0.52 + dz), (0.315 * side + dx * 1.2, -0.29, 0.50 + dz), 0.016, "claw", segs=5)

    # Sturdy bipedal legs grounded at Z=0 with dark metallic ankle shackles & clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.14, 0.35, 0.18, 0.105, 0.084, 0.072, "red", "red_dk", "claw", (0.135, 0.175, 0.064), 3)
        add_faceted_ring(body, (0.148 * side, -0.014, 0.105), (math.pi * 0.5, 0.0, 0.0), 0.082, 0.022, "shackle", segs=12, tube_segs=5)
        add_faceted_ring(body, (0.148 * side, -0.014, 0.125), (math.pi * 0.5, 0.0, 0.0), 0.076, 0.010, "shackle_hi", segs=12, tube_segs=4)

    # Long curling crimson tail tipped with blazing layered flames
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.18, 0.37), 0.074, 0.074),
            ((0.0, 0.34, 0.32), 0.058, 0.058),
            ((0.0, 0.49, 0.42), 0.044, 0.044),
            ((0.0, 0.56, 0.60), 0.032, 0.032),
        ],
        "red",
        segs=8,
        cap_start="red_dk",
        cap_end="orange",
    )
    _add_layered_flame(body, Vector((0.0, 0.56, 0.60)), height=0.28, radius=0.105, pal_out="orange", pal_in="yellow")

    core.finalize(body, mat_pal, col, seed=1002, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.32), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.03, 0.82)),
        ("Head", "Body", (0.0, -0.04, 0.82), (0.0, -0.06, 1.18)),
        ("Tail", "Root", (0.0, 0.18, 0.37), (0.0, 0.56, 0.68)),
        ("Arm.L", "Body", (0.19, -0.02, 0.72), (0.305, -0.18, 0.52)),
        ("Arm.R", "Body", (-0.19, -0.02, 0.72), (-0.305, -0.18, 0.52)),
        ("Leg.L", "Root", (0.14, 0.0, 0.34), (0.15, -0.03, 0.03)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.34), (-0.15, -0.03, 0.03)),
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
                "Head": [((0, 0, 1), 5 * c)],
                "Arm.L": [((1, 0, 0), 8 * s)],
                "Arm.R": [((1, 0, 0), -8 * s)],
                "Tail": [((0, 0, 1), 14 * s)],
            },
            (0, 0, 0.016 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 6 * s), ((1, 0, 0), 6)],
                "Leg.L": [((1, 0, 0), 26 * s)],
                "Leg.R": [((1, 0, 0), -26 * s)],
                "Arm.L": [((1, 0, 0), -20 * s)],
                "Arm.R": [((1, 0, 0), 20 * s)],
                "Tail": [((0, 0, 1), 18 * s)],
            },
            (0, 0, 0.030 * abs(s)),
        )

    def attack(t):
        if t < 0.25:
            w = math.sin(math.pi * 0.5 * (t / 0.25))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Arm.L": [((0, 1, 0), -26 * w), ((1, 0, 0), 18 * w)],
                    "Arm.R": [((0, 1, 0), 26 * w), ((1, 0, 0), 18 * w)],
                    "Tail": [((1, 0, 0), -14 * w)],
                },
                (0, 0.06 * w, -0.02 * w),
            )
        u = (t - 0.25) / 0.75
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 24 * p)],
                "Head": [((1, 0, 0), -10 * p)],
                "Arm.L": [((0, 1, 0), -26 * blend), ((1, 0, 0), 18 * blend - 48 * p)],
                "Arm.R": [((0, 1, 0), 26 * blend), ((1, 0, 0), 18 * blend - 48 * p)],
                "Tail": [((1, 0, 0), -14 * blend + 24 * p)],
            },
            (0, -0.22 * p + 0.06 * blend, 0.06 * p - 0.02 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((0, 0, 1), 10 * sh)],
                "Arm.L": [((0, 1, 0), -24 * p)],
                "Arm.R": [((0, 1, 0), 24 * p)],
            },
            (0, 0.14 * p, 0.02 * p),
        )

    bake_and_finish(
        "magmajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.72,
        ortho_scale=1.68,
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
