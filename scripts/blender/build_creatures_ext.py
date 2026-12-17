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
    lower_jaw: bool = True,
):
    """Initialize Blender scene, PBR materials, Joe's exact face mesh, and optional low-poly species hood."""
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials(f"Mat_{title}")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, f"Mat_{title}_Face")

    head_part, uv_fn = joe_face.build_joe_head_part(f"{title}_Head", head_c, head_s, bone_tag="head")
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

    body = core.Part(f"{title}_Body")
    if cowl_main is not None:
        joe_face.build_smooth_head_cowl(
            body,
            head_c,
            head_s,
            cowl_main,
            cowl_accent or cowl_main,
            cowl_extra=cowl_extra,
            tag="head",
            lower_jaw=lower_jaw,
        )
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
    """Build a crisp low-poly biped leg with blended hip cap, bent knee/calf, and arched clawed paw."""
    body.tag = tag
    fx = hip_x * 1.07 * side
    body.sphere((hip_x * 0.88 * side, 0.016, hip_z), r_hip * 1.12, r_hip * 1.18, r_hip * 1.08, pal_leg, segs=8, rings=5)
    body.limb(
        [
            ((hip_x * 0.92 * side, 0.016, hip_z), r_hip * 1.06, r_hip * 1.15),
            ((hip_x * 1.03 * side, -0.020, (hip_z + mid_z) * 0.52), r_hip * 0.96, r_hip * 1.04),
            ((hip_x * 1.05 * side, -0.042, mid_z), r_mid * 0.98, r_mid * 1.04),
            ((fx, 0.012, mid_z * 0.52), r_mid * 0.88, r_mid * 0.95),
            ((fx, -0.014, foot_size[2] * 0.65), r_ank * 0.92, r_ank * 1.06),
        ],
        pal_leg,
        segs=8,
        cap_start=pal_leg,
        cap_end=pal_foot,
        smooth_path=False,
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
        claw_len=max(0.040, foot_size[1] * 0.30),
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
    """Build a crisp low-poly quadruped leg with blended shoulder/hip cap & arched clawed paw."""
    body.tag = tag
    is_front = ly < 0.06
    body.sphere((lx * 0.86, ly, top_z), r_top * 1.12, r_top * 1.16, r_top * 1.06, pal_leg, segs=8, rings=5)
    if is_front:
        pts = [
            ((lx * 0.90, ly, top_z), r_top * 1.06, r_top * 1.14),
            ((lx * 1.02, ly + 0.040, top_z * 0.58), r_top * 0.86, r_top * 0.92),
            ((lx * 1.01, ly + 0.008, top_z * 0.25), r_bot * 1.06, r_bot * 1.10),
            ((lx, ly - 0.010, 0.032), r_bot * 0.94, r_bot * 1.04),
        ]
    else:
        pts = [
            ((lx * 0.90, ly, top_z), r_top * 1.14, r_top * 1.24),
            ((lx * 1.03, ly - 0.046, top_z * 0.62), r_top * 0.90, r_top * 0.96),
            ((lx * 1.02, ly + 0.036, top_z * 0.28), r_bot * 1.04, r_bot * 1.10),
            ((lx, ly - 0.010, 0.032), r_bot * 0.94, r_bot * 1.04),
        ]
    body.limb(pts, pal_leg, segs=8, cap_start=pal_leg, cap_end=pal_leg, smooth_path=False)
    if pal_claw is not None:
        _add_arched_paw(
            body,
            lx,
            ly - 0.042,
            0.0,
            max(0.088, r_bot * 1.50),
            max(0.118, r_bot * 1.90),
            0.048,
            pal_leg,
            pal_claw=pal_claw,
            claw_count=3,
            claw_len=0.042,
            claw_r=0.014,
        )
    else:
        body.sphere((lx, ly - 0.010, 0.042), r_bot * 1.08, r_bot * 1.12, r_bot * 0.96, pal_leg, segs=8, rings=4)


def add_faceted_ring(
    part: core.Part,
    center: tuple[float, float, float],
    rot_euler: tuple[float, float, float],
    radius: float,
    tube_r: float,
    pal: str,
    segs: int = 14,
    tube_segs: int = 5,
):
    """Build a closed low-poly faceted torus ring oriented by rot_euler."""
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
    pal_claw: str | None = None,
    rib_indices: tuple[int, ...] | None = None,
):
    """Build a crisp low-poly dragon wing with shoulder cap, leading spar, finger ribs, thumb claw & beveled membrane."""
    body.tag = tag
    sx, sy, sz = shoulder
    ex, ey, ez = elbow
    tx, ty, tz = tip
    s_v = Vector((sx * side, sy, sz))
    e_v = Vector((ex * side, ey, ez))
    t_v = Vector((tx * side, ty, tz))
    body.sphere(s_v, 0.044, 0.044, 0.042, pal_strut, segs=8, rings=5)
    body.limb([(s_v, 0.038, 0.036), (e_v, 0.030, 0.030), (t_v, 0.017, 0.017)], pal_strut, segs=7, cap_start=pal_strut, cap_end=pal_strut, smooth_path=False)
    # Wing thumb claw at elbow & radial wing-finger ribs across membrane
    claw_base = e_v + Vector((0.008 * side, -0.022, 0.032))
    body.cone(e_v, claw_base, 0.019, pal_strut, segs=6, r_tip=0.014)
    body.cone(claw_base, e_v + Vector((0.026 * side, -0.068, 0.088)), 0.014, pal_claw or pal_strut, segs=5)
    rib_idxs = set(rib_indices) if rib_indices is not None else set(range(len(bottom_pts) - 1))
    for idx, b_pt in enumerate(bottom_pts[:-1]):
        if idx in rib_idxs:
            bv = Vector((b_pt[0] * side, b_pt[1], b_pt[2]))
            body.limb([(e_v, 0.014, 0.014), (bv, 0.008, 0.008)], pal_strut, segs=5, cap_end=pal_strut, smooth_path=False)
    pts = [s_v, e_v, t_v] + [Vector((px * side, py, pz)) for px, py, pz in bottom_pts]
    body.bevel_plate(pts, Vector((0.0, 0.026, -0.016)), pal_mem, pal_mem_back or pal_mem, pal_rim=pal_strut, bevel=0.18)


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
    """Build a curled spiral ear rising outward and coiling into a crisp low-poly spiral with inner accent."""
    rx0, ry0, rz0 = root
    body.sphere((rx0, ry0, rz0), 0.044 * scale, 0.040 * scale, 0.040 * scale, pal_outer, segs=8, rings=5)
    pts = [
        ((rx0, ry0, rz0), 0.042 * scale, 0.036 * scale),
        ((rx0 + 0.070 * side * scale, ry0 + 0.015 * scale, rz0 + 0.085 * scale), 0.040 * scale, 0.034 * scale),
        ((rx0 + 0.145 * side * scale, ry0 + 0.025 * scale, rz0 + 0.165 * scale), 0.038 * scale, 0.030 * scale),
        ((rx0 + 0.160 * side * scale, ry0 + 0.020 * scale, rz0 + 0.235 * scale), 0.032 * scale, 0.026 * scale),
        ((rx0 + 0.105 * side * scale, ry0 + 0.010 * scale, rz0 + 0.265 * scale), 0.027 * scale, 0.022 * scale),
        ((rx0 + 0.065 * side * scale, ry0 + 0.002 * scale, rz0 + 0.220 * scale), 0.022 * scale, 0.018 * scale),
        ((rx0 + 0.092 * side * scale, ry0 - 0.004 * scale, rz0 + 0.180 * scale), 0.016 * scale, 0.014 * scale),
    ]
    body.limb(pts, pal_outer, segs=8, cap_start=pal_outer, cap_end=pal_outer, smooth_path=False)
    # Inner curl highlight ribbon facing forward (-Y) inside the ear spiral
    inner_pts = [
        ((rx0 + 0.082 * side * scale, ry0 - 0.018 * scale, rz0 + 0.115 * scale), 0.020 * scale, 0.012 * scale),
        ((rx0 + 0.132 * side * scale, ry0 - 0.016 * scale, rz0 + 0.180 * scale), 0.022 * scale, 0.012 * scale),
        ((rx0 + 0.135 * side * scale, ry0 - 0.016 * scale, rz0 + 0.228 * scale), 0.019 * scale, 0.011 * scale),
        ((rx0 + 0.095 * side * scale, ry0 - 0.018 * scale, rz0 + 0.236 * scale), 0.016 * scale, 0.010 * scale),
        ((rx0 + 0.082 * side * scale, ry0 - 0.020 * scale, rz0 + 0.198 * scale), 0.013 * scale, 0.009 * scale),
    ]
    body.limb(inner_pts, pal_inner, segs=6, cap_start=pal_inner, cap_end=pal_inner, smooth_path=False)
    body.sphere(
        (rx0 + 0.096 * side * scale, ry0 - 0.014 * scale, rz0 + 0.205 * scale),
        0.026 * scale,
        0.020 * scale,
        0.026 * scale,
        pal_inner,
        segs=7,
        rings=4,
    )


def _add_lapras_ear(
    body: core.Part,
    root: tuple[float, float, float],
    side: int,
    pal_outer: str,
    pal_inner: str,
):
    """Build a compact rounded Lapras seashell-curl ear nestled snugly at the temple."""
    rx0, ry0, rz0 = root
    body.sphere((rx0, ry0, rz0), 0.044, 0.040, 0.042, pal_outer, segs=8, rings=5)
    body.sphere((rx0 + 0.046 * side, ry0 + 0.008, rz0 + 0.042), 0.056, 0.042, 0.056, pal_outer, segs=10, rings=6)
    curl_pts = [
        ((rx0 + 0.015 * side, ry0 - 0.008, rz0 + 0.012), 0.028, 0.020),
        ((rx0 + 0.068 * side, ry0 - 0.004, rz0 + 0.042), 0.026, 0.020),
        ((rx0 + 0.064 * side, ry0 + 0.002, rz0 + 0.082), 0.022, 0.018),
        ((rx0 + 0.026 * side, ry0 - 0.002, rz0 + 0.080), 0.018, 0.016),
        ((rx0 + 0.032 * side, ry0 - 0.010, rz0 + 0.050), 0.014, 0.014),
    ]
    body.limb(curl_pts, pal_outer, segs=8, cap_start=pal_outer, cap_end=pal_outer, smooth_path=True)
    body.sphere((rx0 + 0.044 * side, ry0 - 0.022, rz0 + 0.046), 0.026, 0.014, 0.026, pal_inner, segs=8, rings=4)


def _add_raichu_ear(
    body: core.Part,
    root: tuple[float, float, float],
    side: int,
    pal_outer: str,
    pal_inner: str,
):
    """Build a crisp angled Raichu ear blade with dark-brown rim & curled yellow inner scroll."""
    rx0, ry0, rz0 = root
    body.sphere((rx0, ry0, rz0), 0.036, 0.036, 0.036, pal_outer, segs=8, rings=5)
    outer_pts = [
        Vector((rx0, ry0 - 0.008, rz0)),
        Vector((rx0 + 0.095 * side, ry0 - 0.004, rz0 + 0.085)),
        Vector((rx0 + 0.175 * side, ry0 + 0.012, rz0 + 0.255)),
        Vector((rx0 + 0.075 * side, ry0 + 0.008, rz0 + 0.185)),
        Vector((rx0 + 0.018 * side, ry0 + 0.004, rz0 + 0.075)),
    ]
    body.bevel_plate(outer_pts, Vector((0.0, 0.030, -0.006)), pal_outer, pal_outer, pal_rim=pal_outer, bevel=0.16)
    inner_pts = [
        Vector((rx0 + 0.032 * side, ry0 - 0.016, rz0 + 0.042)),
        Vector((rx0 + 0.092 * side, ry0 - 0.014, rz0 + 0.105)),
        Vector((rx0 + 0.128 * side, ry0 - 0.008, rz0 + 0.200)),
        Vector((rx0 + 0.068 * side, ry0 - 0.012, rz0 + 0.155)),
    ]
    body.bevel_plate(inner_pts, Vector((0.0, 0.018, 0.0)), pal_inner, pal_outer, pal_rim=pal_outer, bevel=0.14)
    # Signature Raichu coiled ear-scroll tip
    body.limb(
        [
            ((rx0 + 0.068 * side, ry0 - 0.012, rz0 + 0.155), 0.018, 0.015),
            ((rx0 + 0.034 * side, ry0 - 0.016, rz0 + 0.185), 0.015, 0.013),
            ((rx0 + 0.018 * side, ry0 - 0.018, rz0 + 0.160), 0.012, 0.011),
            ((rx0 + 0.036 * side, ry0 - 0.020, rz0 + 0.144), 0.009, 0.009),
        ],
        pal_inner,
        segs=6,
        cap_end=pal_inner,
        smooth_path=True,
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
    """Build a 2-tier chamfered polygonal boulder plate protruding along `normal` with dark crevice seams."""
    n = normal.normalized()
    u, v = core.ortho_frame(n, Vector((0, 0, 1)))
    mid_center = center + n * (thickness * 0.55)
    outer_center = center + n * thickness

    def ring_pts(ctr: Vector, rad: float):
        return [
            ctr + (u * math.cos(angle_offset + 2.0 * math.pi * i / sides) + v * math.sin(angle_offset + 2.0 * math.pi * i / sides)) * rad
            for i in range(sides)
        ]

    vb = [body.vert(p) for p in ring_pts(center, radius)]
    vm = [body.vert(p) for p in ring_pts(mid_center, radius * 0.90)]
    vt = [body.vert(p) for p in ring_pts(outer_center, radius * 0.72)]
    body.face(vt, pal_top)
    body.face(vb[::-1], pal_side)
    for i in range(sides):
        j = (i + 1) % sides
        body.face((vb[i], vb[j], vm[j], vm[i]), pal_side)
        body.face((vm[i], vm[j], vt[j], vt[i]), pal_top)


def _add_silver_spoon(body: core.Part, hand_pos: Vector, side: int, pal_silver: str, pal_shade: str):
    """Build a gleaming bent metallic silver spoon with beveled oval bowl held diagonally upward-forward."""
    hx, hy, hz = hand_pos
    bot_p = Vector((hx + 0.005 * side, hy + 0.025, hz - 0.115))
    grip_p = Vector((hx, hy, hz))
    bend_p = Vector((hx + 0.008 * side, hy - 0.026, hz + 0.095))
    neck_p = Vector((hx + 0.018 * side, hy - 0.056, hz + 0.172))
    bowl_base = Vector((hx + 0.022 * side, hy - 0.068, hz + 0.205))
    body.limb(
        [(bot_p, 0.011, 0.009), (grip_p, 0.012, 0.010), (bend_p, 0.010, 0.008), (neck_p, 0.010, 0.008), (bowl_base, 0.015, 0.009)],
        pal_silver,
        segs=6,
        cap_start=pal_shade,
        cap_end=pal_silver,
        smooth_path=False,
    )
    # Beveled oval silver spoon bowl
    bowl_center = Vector((hx + 0.026 * side, hy - 0.082, hz + 0.290))
    u = Vector((0.96, 0.24 * side, 0.06 * side)).normalized()
    v = Vector((-0.06 * side, -0.22, 0.97)).normalized()
    thick_vec = u.cross(v).normalized() * 0.020
    oval_pts = []
    segs = 10
    for i in range(segs):
        th = 2.0 * math.pi * i / segs
        w_bulge = 1.0 + 0.16 * math.sin(th)
        oval_pts.append(bowl_center + u * (0.046 * w_bulge * math.cos(th)) + v * (0.078 * math.sin(th)))
    body.bevel_plate(oval_pts, thick_vec, pal_silver, pal_shade, pal_rim=pal_silver, bevel=0.22)


# ======================================================================================
# 1. BLAZOJOE (Fire) — ~1.42 m evolved Pyrojoe: draconic flame lizard with wings & horns
# ======================================================================================
def build_blazojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "crimson": "#ec7a2c",
        "orange": "#f39848",
        "orange_dk": "#c85218",
        "cream": "#f4e4b8",
        "cream_sh": "#dcc38c",
        "wing_mem": "#1c6e78",
        "wing_mem_dk": "#134d55",
        "flame_out": "#cc4622",
        "flame_in": "#e2ae3d",
        "horn": "#f3e8d2",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail1", "tail2", "flame_a", "flame_b", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.17, 1.24)
    head_s = (0.80, 0.76, 0.78)
    col, mat_pal, body = setup_creature("blazojoe", "Blazojoe", pal, tags, head_c, head_s, seed=101, cowl_main="crimson", cowl_accent="orange", cowl_extra=0.020)

    # Twin clean swept-back dragon horns (no middle horn — Charizard has TWO horns!)
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.078 * side, -0.09, 1.36), 0.038, 0.038, 0.036, "crimson", segs=8, rings=5)
        body.limb(
            [
                ((0.078 * side, -0.09, 1.36), 0.034, 0.032),
                ((0.120 * side, 0.02, 1.45), 0.026, 0.024),
                ((0.160 * side, 0.14, 1.53), 0.017, 0.017),
                ((0.190 * side, 0.25, 1.59), 0.005, 0.005),
            ],
            "crimson",
            segs=7,
            cap_start="crimson",
            cap_end="orange",
            smooth_path=False,
        )

    # Muscular pear-shaped draconic torso + fuller lower chest/hips + smooth S-curved neck
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.28, 0.03, 0.26, 0.23, 0.25),
            (0.42, 0.03, 0.30, 0.26, 0.28),
            (0.56, 0.02, 0.275, 0.24, 0.26),
            (0.70, 0.00, 0.215, 0.18, 0.21),
            (0.84, -0.03, 0.160, 0.140, 0.160),
            (0.95, -0.06, 0.128, 0.114, 0.126),
            (1.06, -0.10, 0.112, 0.102, 0.112),
            (1.16, -0.15, 0.102, 0.094, 0.102),
        ],
        pf=0.88,
        pb=1.0,
    )
    rings = [torso_sec.ring(z, 12) for z in torso_sec.z]

    def blazo_torso_pal(k: int, i: int) -> str:
        if i in (0, 11):
            return "cream"
        return "orange_dk" if i in (5, 6) else "crimson"

    body.loft(rings, blazo_torso_pal, cap_start="orange_dk", cap_end="crimson")

    # Dramatic wide-spanning teal-lined dragon wings seated firmly into upper back scapula
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        add_dragon_wing(
            body,
            side,
            tag,
            shoulder=(0.11, 0.08, 0.85),
            elbow=(0.56, 0.24, 1.24),
            tip=(1.12, 0.34, 1.44),
            bottom_pts=[
                (0.96, 0.30, 0.79),
                (0.76, 0.26, 0.83),
                (0.58, 0.22, 0.69),
                (0.38, 0.18, 0.73),
                (0.20, 0.14, 0.64),
            ],
            pal_strut="crimson",
            pal_mem="wing_mem",
            pal_mem_back="wing_mem_dk",
            pal_claw="horn",
            rib_indices=(0, 2),
        )

    # Natural muscular bent combat-guard arms angled forward/inward with sculpted 3-claw hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.165 * side, -0.03, 0.81), 0.074, 0.072, 0.070, "crimson", segs=8, rings=5)
        body.limb(
            [
                ((0.17 * side, -0.03, 0.81), 0.068, 0.066),
                ((0.28 * side, -0.07, 0.71), 0.058, 0.056),
                ((0.23 * side, -0.23, 0.67), 0.048, 0.044),
            ],
            "crimson",
            segs=8,
            cap_start="crimson",
            cap_end="orange",
            smooth_path=False,
        )
        body.sculpted_claw_hand(
            wrist=(0.23 * side, -0.23, 0.67),
            forward=(-0.18 * side, -0.92, -0.32),
            up=(0.08 * side, 0.32, 0.94),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.044,
            pal_hand="orange",
            pal_claw="claw",
            fingers=3,
        )

    # Muscular thighs & strong grounded 3-clawed legs
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.165, 0.35, 0.18, 0.124, 0.092, 0.072, "orange_dk", "crimson", "claw", (0.14, 0.18, 0.072), 3)

    # Thick sweeping 2-part S-tapered tail + glowing emissive roaring multi-tongue flame
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.20, 0.36), 0.142, 0.142),
            ((0.0, 0.36, 0.31), 0.114, 0.114),
            ((0.0, 0.52, 0.33), 0.088, 0.088),
            ((0.0, 0.64, 0.40), 0.072, 0.072),
        ],
        "crimson",
        segs=8,
        cap_start="orange_dk",
        cap_end="crimson",
        smooth_path=False,
    )
    body.tag = "tail2"
    body.tail(
        [
            ((0.0, 0.63, 0.40), 0.070, 0.070),
            ((0.0, 0.77, 0.51), 0.054, 0.054),
            ((0.0, 0.88, 0.66), 0.040, 0.040),
            ((0.0, 0.91, 0.79), 0.028, 0.028),
        ],
        "orange",
        segs=8,
        cap_start="crimson",
        cap_end="flame_out",
        smooth_path=False,
    )
    _add_layered_flame(body, Vector((0.0, 0.91, 0.78)), height=0.38, radius=0.150, pal_out="flame_out", pal_in="flame_in", tag_core="flame_a", tag_outer="flame_b")

    core.finalize(body, mat_pal, col, seed=102, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.54)),
        ("Body", "Root", (0.0, 0.0, 0.54), (0.0, -0.09, 1.04)),
        ("Head", "Body", (0.0, -0.14, 1.08), (0.0, -0.17, 1.38)),
        ("Wing.L", "Body", (0.13, 0.10, 0.86), (1.06, 0.32, 1.38)),
        ("Wing.R", "Body", (-0.13, 0.10, 0.86), (-1.06, 0.32, 1.38)),
        ("Tail1", "Root", (0.0, 0.20, 0.36), (0.0, 0.64, 0.40)),
        ("Tail2", "Tail1", (0.0, 0.64, 0.40), (0.0, 0.91, 0.79)),
        ("FlameA", "Tail2", (0.0, 0.91, 0.78), (0.0, 0.91, 1.15)),
        ("FlameB", "Tail2", (0.0, 0.91, 0.78), (0.0, 0.91, 1.15)),
        ("Arm.L", "Body", (0.17, -0.03, 0.81), (0.23, -0.23, 0.67)),
        ("Arm.R", "Body", (-0.17, -0.03, 0.81), (-0.23, -0.23, 0.67)),
        ("Leg.L", "Root", (0.165, 0.01, 0.35), (0.175, -0.02, 0.05)),
        ("Leg.R", "Root", (-0.165, 0.01, 0.35), (-0.175, -0.02, 0.05)),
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
                "flame_a": "FlameA",
                "flame_b": "FlameB",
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
        f1 = math.sin(4 * math.pi * t)
        f2 = math.cos(6 * math.pi * t)
        f3 = math.sin(6 * math.pi * t)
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
                "FlameA": [((0, 1, 0), 11 * f1), ((1, 0, 0), 7 * f2)],
                "FlameB": [((0, 1, 0), -14 * f3), ((1, 0, 0), -9 * f1)],
            },
            (0, 0, 0.018 * abs(s)),
            {
                "FlameA": {"scale": (1.0 - 0.08 * f1, 1.06 + 0.16 * f1, 1.0 - 0.08 * f1)},
                "FlameB": {"scale": (1.0 + 0.09 * f2, 1.04 - 0.15 * f2, 1.0 + 0.09 * f2), "loc": (0.0, 0.0, 0.014 * (1.0 + f3) * 0.5)},
            },
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        f1 = math.sin(4 * math.pi * t)
        f2 = math.cos(8 * math.pi * t)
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
                "FlameA": [((1, 0, 0), 16 + 10 * f1), ((0, 1, 0), 12 * f2)],
                "FlameB": [((1, 0, 0), 22 - 12 * f2), ((0, 1, 0), -15 * f1)],
            },
            (0, 0, 0.034 * abs(s)),
            {
                "FlameA": {"scale": (0.96 - 0.06 * f1, 1.10 + 0.16 * f1, 0.96 - 0.06 * f1)},
                "FlameB": {"scale": (1.02 + 0.08 * f2, 1.06 + 0.14 * f2, 1.02 + 0.08 * f2), "loc": (0.0, 0.018, 0.012 * (1.0 + f1) * 0.5)},
            },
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
                {
                    "FlameA": {"scale": (1.0 - 0.08 * w, 1.0 - 0.10 * w, 1.0 - 0.08 * w)},
                    "FlameB": {"scale": (1.0 - 0.08 * w, 1.0 - 0.10 * w, 1.0 - 0.08 * w)},
                },
            )
        u = (t - 0.26) / 0.74
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        fl = math.sin(6 * math.pi * u)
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
                "FlameA": [((0, 1, 0), 14 * fl)],
                "FlameB": [((0, 1, 0), -18 * fl)],
            },
            (0, -0.22 * p + 0.07 * blend, 0.10 * p - 0.02 * blend),
            {
                "FlameA": {"scale": (1.0 + 0.26 * p, 1.0 + 0.50 * p, 1.0 + 0.26 * p)},
                "FlameB": {"scale": (1.0 + 0.30 * p, 1.0 + 0.44 * p, 1.0 + 0.30 * p), "loc": (0.0, 0.0, 0.024 * p)},
            },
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
                "FlameA": [((0, 1, 0), 20 * sh)],
                "FlameB": [((0, 1, 0), -22 * sh)],
            },
            (0, 0.14 * p, 0.03 * p),
            {
                "FlameA": {"scale": (1.0 - 0.24 * p, 1.0 - 0.28 * p, 1.0 - 0.24 * p)},
                "FlameB": {"scale": (1.0 - 0.24 * p, 1.0 - 0.28 * p, 1.0 - 0.24 * p)},
            },
        )

    bake_and_finish(
        "blazojoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.80,
        ortho_scale=2.20,
        face_target=head_c,
        face_ortho=0.48,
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
        "trunk_bark": "#7a4a2a",
        "trunk_ring": "#5c341a",
        "leaf": "#349e46",
        "leaf_hi": "#6fe05a",
        "lotus": "#f25c9b",
        "lotus_hi": "#ff9ac4",
        "lotus_spot": "#f7ebd2",
        "gold": "#ffd236",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "bulb", "vine_l", "vine_r", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.40, 0.58)
    head_s = (0.84, 0.78, 0.78)
    col, mat_pal, body = setup_creature("florajoe", "Florajoe", pal, tags, head_c, head_s, seed=201, cowl_main="teal", cowl_accent="teal_dk", cowl_extra=0.020)

    body.tag = "head"
    for side in (1, -1):
        _add_curved_blade(
            body,
            Vector((0.100 * side, -0.35, 0.69)),
            Vector((0.145 * side, -0.32, 0.76)),
            Vector((0.172 * side, -0.28, 0.82)),
            0.082,
            0.064,
            0.038,
            "teal",
            "teal_dk",
            up_hint=Vector((0, -1, 0)),
        )

    # Broad squat heavy frog-dinosaur spotted quadruped torso + thick integrated neck blend
    body.tag = "body"
    body.limb(
        [
            ((0.0, -0.14, 0.45), 0.21, 0.18),
            ((0.0, -0.26, 0.50), 0.18, 0.15),
            ((0.0, -0.35, 0.54), 0.14, 0.12),
        ],
        "teal",
        segs=10,
        cap_start="teal",
        cap_end="teal",
    )
    torso_sec = core.Sec(
        [
            (0.21, 0.11, 0.28, 0.35, 0.35),
            (0.30, 0.10, 0.37, 0.43, 0.43),
            (0.42, 0.09, 0.39, 0.45, 0.44),
            (0.54, 0.10, 0.34, 0.40, 0.39),
            (0.64, 0.12, 0.25, 0.30, 0.30),
        ],
        pf=0.92,
        pb=0.96,
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda k, i: "teal_hi" if (k <= 2 and i in (0, 1, 10, 11)) else ("teal_dk" if i in (5, 6) else "teal"),
        cap_start="teal_dk",
        cap_end="teal",
    )
    for ox, oy, oz, rx, ry, rz in (
        (0.33, 0.04, 0.45, 0.064, 0.078, 0.054),
        (-0.33, 0.16, 0.43, 0.064, 0.082, 0.054),
        (0.25, 0.42, 0.41, 0.058, 0.066, 0.048),
        (-0.23, -0.08, 0.43, 0.054, 0.064, 0.046),
        (0.16, -0.14, 0.46, 0.046, 0.050, 0.040),
        (-0.26, 0.39, 0.40, 0.054, 0.062, 0.046),
    ):
        body.sphere((ox, oy, oz), rx, ry, rz, "spot", segs=8, rings=4)

    # Sturdy ringed palm trunk + wide 6-leaf palm canopy + huge spotted coral Rafflesia blossom
    body.tag = "bulb"
    trunk_sec = core.Sec(
        [
            (0.57, 0.14, 0.195, 0.195, 0.195),
            (0.63, 0.14, 0.174, 0.174, 0.174),
            (0.67, 0.14, 0.180, 0.180, 0.180),
            (0.73, 0.14, 0.150, 0.150, 0.150),
            (0.77, 0.14, 0.156, 0.156, 0.156),
            (0.83, 0.14, 0.128, 0.128, 0.128),
            (0.88, 0.14, 0.116, 0.116, 0.116),
        ]
    )
    body.loft(
        [trunk_sec.ring(z, 10) for z in trunk_sec.z],
        lambda k, _i: "trunk_ring" if k in (1, 3, 5) else "trunk_bark",
        cap_start="trunk_ring",
        cap_end="trunk_bark",
    )
    for rz, r_ring in ((0.63, 0.182), (0.73, 0.158), (0.83, 0.135)):
        add_faceted_ring(body, (0.0, 0.14, rz), (math.pi * 0.5, 0.0, 0.0), r_ring, 0.017, "trunk_ring", segs=12, tube_segs=5)

    # Wide lush 6-leaf palm canopy rotated so Joe's crown & ears read 100% cleanly from front view
    for i in range(6):
        a = math.radians(i * 60)
        ca, sa = math.cos(a), math.sin(a)
        is_front_diag = sa < -0.3
        b_pt = Vector((ca * 0.09, 0.14 + sa * 0.09, 0.87))
        m_pt = Vector((ca * (0.38 if is_front_diag else 0.42), 0.14 + sa * (0.38 if is_front_diag else 0.42), 1.03 if is_front_diag else 0.96))
        t_pt = Vector((ca * (0.64 if is_front_diag else 0.74), 0.14 + sa * (0.64 if is_front_diag else 0.74), 0.89 if is_front_diag else 0.73))
        _add_curved_blade(
            body,
            b_pt,
            m_pt,
            t_pt,
            0.22,
            0.30,
            0.036,
            "leaf_hi" if i % 2 == 0 else "leaf",
            "leaf",
        )
        body.limb(
            [(b_pt + Vector((0, 0, 0.014)), 0.018, 0.014), (m_pt + Vector((0, 0, 0.018)), 0.014, 0.010), (t_pt + Vector((0, 0, 0.010)), 0.007, 0.005)],
            "leaf_hi",
            segs=5,
            cap_end="leaf_hi",
            smooth_path=False,
        )

    # Huge 2-tier spotted coral Rafflesia blossom with crisp leaf-vein bevel ridges
    for i in range(8):
        a = math.radians(i * 45)
        ca, sa = math.cos(a), math.sin(a)
        b_pt = Vector((ca * 0.09, 0.14 + sa * 0.09, 0.88))
        m_pt = Vector((ca * 0.32, 0.14 + sa * 0.32, 1.05))
        t_pt = Vector((ca * 0.48, 0.14 + sa * 0.48, 1.14))
        _add_curved_blade(body, b_pt, m_pt, t_pt, 0.19, 0.24, 0.032, "lotus", "lotus_hi")
        body.limb(
            [(b_pt + Vector((0, 0, 0.014)), 0.014, 0.010), (m_pt + Vector((0, 0, 0.018)), 0.011, 0.008), (t_pt + Vector((0, 0, 0.010)), 0.006, 0.004)],
            "lotus_hi",
            segs=5,
            cap_end="lotus_spot",
            smooth_path=False,
        )
        spot_p = m_pt.lerp(t_pt, 0.36) + Vector((0.0, 0.0, 0.022))
        body.sphere(spot_p, 0.034, 0.034, 0.014, "lotus_spot", segs=7, rings=4)

    for i in range(6):
        a = math.radians(i * 60 + 18)
        ca, sa = math.cos(a), math.sin(a)
        _add_curved_blade(
            body,
            Vector((ca * 0.07, 0.14 + sa * 0.07, 0.92)),
            Vector((ca * 0.20, 0.14 + sa * 0.20, 1.12)),
            Vector((ca * 0.24, 0.14 + sa * 0.24, 1.28)),
            0.13,
            0.16,
            0.028,
            "lotus_hi",
            "lotus",
        )

    # Golden stamen crown
    body.sphere((0.0, 0.14, 1.09), 0.115, 0.115, 0.18, "gold", segs=10, rings=5)
    for i in range(6):
        a = math.radians(i * 60)
        ca, sa = math.cos(a), math.sin(a)
        base_s = Vector((ca * 0.06, 0.14 + sa * 0.06, 1.18))
        tip_s = Vector((ca * 0.11, 0.14 + sa * 0.11, 1.31))
        body.cone(base_s, tip_s, 0.016, "gold", segs=5, r_tip=0.010)
        body.sphere(tip_s, 0.020, 0.020, 0.015, "lotus_spot", segs=6, rings=4)

    # Expressive vine-whip buds flanking trunk
    for side, tag in ((1, "vine_l"), (-1, "vine_r")):
        body.tag = tag
        body.limb(
            [
                ((0.21 * side, 0.06, 0.58), 0.030, 0.030),
                ((0.30 * side, 0.02, 0.63), 0.028, 0.028),
                ((0.38 * side, -0.05, 0.68), 0.024, 0.024),
                ((0.43 * side, -0.15, 0.77), 0.018, 0.018),
            ],
            "leaf",
            segs=7,
            cap_start="leaf",
            cap_end="leaf_hi",
            smooth_path=False,
        )
        _add_curved_blade(
            body,
            Vector((0.43 * side, -0.15, 0.77)),
            Vector((0.40 * side, -0.24, 0.82)),
            Vector((0.34 * side, -0.30, 0.85)),
            0.060,
            0.072,
            0.022,
            "leaf_hi",
            "leaf",
        )

    # 4 heavy grounded sturdy frog-dinosaur legs
    for tag, lx, ly in (("leg_fl", 0.255, -0.17), ("leg_fr", -0.255, -0.17), ("leg_bl", 0.265, 0.35), ("leg_br", -0.265, 0.35)):
        add_quad_leg(body, tag, lx, ly, 0.32, 0.114, 0.102, "teal_dk", "claw")

    core.finalize(body, mat_pal, col, seed=202, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.08, 0.32), (0.0, 0.08, 0.50)),
        ("Body", "Root", (0.0, 0.08, 0.44), (0.0, -0.22, 0.50)),
        ("Head", "Body", (0.0, -0.28, 0.50), (0.0, -0.40, 0.72)),
        ("Bulb", "Body", (0.0, 0.14, 0.58), (0.0, 0.14, 1.24)),
        ("Vine.L", "Bulb", (0.21, 0.06, 0.58), (0.40, -0.24, 0.82)),
        ("Vine.R", "Bulb", (-0.21, 0.06, 0.58), (-0.40, -0.24, 0.82)),
        ("LegFL", "Root", (0.255, -0.17, 0.30), (0.255, -0.17, 0.02)),
        ("LegFR", "Root", (-0.255, -0.17, 0.30), (-0.255, -0.17, 0.02)),
        ("LegBL", "Root", (0.265, 0.35, 0.30), (0.265, 0.35, 0.02)),
        ("LegBR", "Root", (-0.265, 0.35, 0.30), (-0.265, 0.35, 0.02)),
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
                "Body": [((1, 0, 0), 4 * s)],
                "Head": [((1, 0, 0), -4 * s), ((0, 0, 1), 7 * c)],
                "Bulb": [((1, 0, 0), 8 * s), ((0, 0, 1), 10 * c)],
                "Vine.L": [((0, 1, 0), 16 * s), ((1, 0, 0), 10 * c)],
                "Vine.R": [((0, 1, 0), -16 * s), ((1, 0, 0), -10 * c)],
            },
            (0, 0, 0.014 * abs(s)),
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
        target_z=0.68,
        ortho_scale=1.82,
        face_target=head_c,
        face_ortho=0.50,
    )


# ======================================================================================
# 3. HYDROJOE (Water) — ~1.35 m evolved Aquajoe: navy-shell tortoise + hydro-cannons
# ======================================================================================
def build_hydrojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "navy_body": "#2b6eb0",
        "cyan": "#4db8e8",
        "ear_dk": "#18416e",
        "shell": "#6e4224",
        "shell_hi": "#935a32",
        "rim_shell": "#f4f6f9",
        "plastron": "#f0deb0",
        "plastron_dk": "#d4bc84",
        "steel": "#98a4ba",
        "steel_dk": "#4f596b",
        "water_tip": "#5ce1ff",
        "water_rim": "#a8efff",
        "foam": "#ffffff",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "cannon_l", "cannon_r", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.10, 1.02)
    head_s = (0.84, 0.80, 0.80)
    col, mat_pal, body = setup_creature("hydrojoe", "Hydrojoe", pal, tags, head_c, head_s, seed=301, cowl_main="navy_body", cowl_accent="cyan", cowl_extra=0.020)

    # Blastoise's iconic twin pointed triangular side ears angling outward-upward on the sides of the cowl (no dorsal fin!)
    body.tag = "head"
    for side in (1, -1):
        ear_pts = [
            Vector((0.120 * side, -0.075, 1.045)),
            Vector((0.105 * side, -0.045, 1.135)),
            Vector((0.255 * side, 0.005, 1.225)),
        ]
        body.bevel_plate(ear_pts, Vector((0.0, 0.042, -0.014)), "navy_body", "ear_dk", pal_rim="navy_body", bevel=0.20)
        ear_mid = sum(ear_pts, Vector()) / 3.0
        in_pts = [p.lerp(ear_mid, 0.30) + Vector((0.0, -0.008, 0.0)) for p in ear_pts]
        body.bevel_plate(in_pts, Vector((0.0, 0.016, -0.004)), "ear_dk", "navy_body", pal_rim="navy_body", bevel=0.14)

    # Broad armored tortoise tank torso with ribbed cream plastron + brown hex-plated shell & crisp white rim
    body.tag = "body"
    plas_sec = core.Sec(
        [
            (0.26, -0.01, 0.22, 0.19, 0.18),
            (0.40, -0.03, 0.30, 0.24, 0.22),
            (0.56, -0.03, 0.32, 0.26, 0.24),
            (0.72, -0.04, 0.28, 0.23, 0.21),
            (0.86, -0.05, 0.19, 0.16, 0.16),
        ],
        pf=0.92,
        pb=0.96,
    )
    body.loft(
        [plas_sec.ring(z, 12) for z in plas_sec.z],
        "plastron",
        cap_start="plastron_dk",
        cap_end="plastron",
    )

    body.sphere((0.0, 0.15, 0.59), 0.36, 0.27, 0.36, "shell", segs=12, rings=6)
    body.sphere((0.0, -0.05, 0.88), 0.165, 0.140, 0.120, "navy_body", segs=10, rings=5)
    for side in (1, -1):
        body.sphere((0.23 * side, 0.12, 0.83), 0.125, 0.125, 0.115, "shell", segs=9, rings=5)
    # Continuous low-poly tilted elliptical crisp white rim wrapping cleanly around the shell perimeter
    rim_c = Vector((0.0, 0.09, 0.59))
    rim_rot = Euler((-0.14, 0.0, 0.0), "XYZ").to_matrix()
    rim_rings = []
    for k_ang in range(14):
        th = 2.0 * math.pi * k_ang / 14
        rad_v = rim_rot @ Vector((0.365 * math.cos(th), 0.0, 0.368 * math.sin(th)))
        tan_v = rim_rot @ Vector((-0.365 * math.sin(th), 0.0, 0.368 * math.cos(th)))
        u_r, v_r = core.ortho_frame(tan_v, rad_v)
        rim_rings.append(core.axis_ring(rim_c + rad_v, u_r, v_r, 0.036, 0.040, 5))
    body.mat_kind = "gloss"
    body.loft(rim_rings, "rim_shell", closed=True)
    body.mat_kind = None
    # Crisp sculpted octagonal brown dorsal scutes across armored carapace
    scute_specs = [
        ((0.0, 0.355, 0.765), 0.125, 0.105, (-0.36, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.402, 0.595), 0.142, 0.122, (0.0, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.355, 0.425), 0.125, 0.105, (0.36, 0.0, 0.0), "shell_hi"),
        ((0.200, 0.320, 0.675), 0.104, 0.092, (-0.22, 0.0, 0.52), "shell"),
        ((-0.200, 0.320, 0.675), 0.104, 0.092, (-0.22, 0.0, -0.52), "shell"),
        ((0.200, 0.320, 0.515), 0.104, 0.092, (0.22, 0.0, 0.52), "shell"),
        ((-0.200, 0.320, 0.515), 0.104, 0.092, (0.22, 0.0, -0.52), "shell"),
    ]
    for c_pt, rx, rz, rot_e, pk in scute_specs:
        c_vec = Vector(c_pt)
        rot_m = Euler(rot_e, "XYZ").to_matrix()
        oct_pts = [
            c_vec + rot_m @ Vector((rx * math.cos(a), 0.0, rz * math.sin(a)))
            for a in (math.pi / 8 + k * math.pi / 4 for k in range(8))
        ]
        body.bevel_plate(oct_pts, rot_m @ Vector((0.0, 0.044, 0.0)), pk, "shell", pal_rim="shell", bevel=0.22)

    # Twin bold heavy metallic shoulder hydro-cannons with dual muzzle collars & glossy water-sheen rims
    for side, tag in ((1, "cannon_l"), (-1, "cannon_r")):
        body.tag = tag
        base_p = Vector((0.26 * side, 0.14, 0.85))
        mid_p = Vector((0.31 * side, -0.07, 1.02))
        muz_p = Vector((0.34 * side, -0.27, 1.15))
        c_dir = (muz_p - base_p).normalized()
        u_c, v_c = core.ortho_frame(c_dir, Vector((0, 0, 1)))

        body.sphere(base_p, 0.102, 0.102, 0.096, "steel_dk", segs=10, rings=5)
        body.cone(base_p, mid_p, 0.088, "steel_dk", segs=10, r_tip=0.084)
        body.cone(mid_p - c_dir * 0.028, mid_p + c_dir * 0.048, 0.098, "steel", segs=10, r_tip=0.094)
        body.cone(mid_p + c_dir * 0.025, muz_p, 0.082, "steel", segs=10, r_tip=0.074)
        # Dual stepped muzzle collars near cannon mouth
        collar_1 = muz_p - c_dir * 0.065
        body.cone(collar_1 - c_dir * 0.018, collar_1 + c_dir * 0.020, 0.090, "steel_dk", segs=10, r_tip=0.088)
        body.cone(muz_p - c_dir * 0.022, muz_p + c_dir * 0.020, 0.088, "steel_dk", segs=10, r_tip=0.082)
        for ri in range(6):
            ra = 2.0 * math.pi * ri / 6
            rib_off = (u_c * math.cos(ra) + v_c * math.sin(ra)) * 0.064
            body.cone(muz_p - c_dir * 0.04 + rib_off, muz_p + c_dir * 0.015 + rib_off, 0.009, "steel_dk", segs=5, r_tip=0.007)
        lip_ring = core.axis_ring(muz_p + c_dir * 0.018, u_c, v_c, 0.068, 0.068, 10)
        lip_out = core.axis_ring(muz_p + c_dir * 0.028, u_c, v_c, 0.074, 0.074, 10)
        lip_in = core.axis_ring(muz_p + c_dir * 0.024, u_c, v_c, 0.052, 0.052, 10)
        body.loft([lip_ring, lip_out, lip_in], "water_rim", closed=True)
        body.cone(muz_p + c_dir * 0.005, muz_p + c_dir * 0.064, 0.052, "water_tip", segs=10, r_tip=0.036)

    # Fuller muscular bent combat arms with blended shoulder caps & sculpted 3-claw hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.26 * side, -0.02, 0.71), 0.104, 0.102, 0.098, "navy_body", segs=8, rings=5)
        body.limb(
            [
                ((0.27 * side, -0.03, 0.71), 0.096, 0.092),
                ((0.40 * side, -0.09, 0.60), 0.086, 0.082),
                ((0.34 * side, -0.25, 0.55), 0.074, 0.068),
            ],
            "navy_body",
            segs=8,
            cap_start="navy_body",
            cap_end="cyan",
            smooth_path=False,
        )
        body.sculpted_claw_hand(
            wrist=(0.34 * side, -0.25, 0.55),
            forward=(-0.18 * side, -0.92, -0.28),
            up=(0.08 * side, 0.28, 0.95),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.062,
            pal_hand="cyan",
            pal_claw="claw",
            fingers=3,
        )

    # Thick heavy grounded 3-clawed tortoise legs
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.19, 0.31, 0.16, 0.132, 0.110, 0.098, "navy_body", "cyan", "claw", (0.16, 0.19, 0.076), 3)

    # Stout multi-ring wave-ridged tail with foam crest
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.25, 0.32), 0.116, 0.116),
            ((0.0, 0.42, 0.33), 0.102, 0.102),
            ((0.0, 0.55, 0.41), 0.082, 0.082),
            ((0.0, 0.61, 0.52), 0.056, 0.056),
            ((0.0, 0.56, 0.59), 0.028, 0.028),
        ],
        "navy_body",
        segs=8,
        cap_start="shell",
        cap_end="foam",
        smooth_path=False,
    )
    _add_curved_blade(
        body,
        Vector((0.0, 0.42, 0.38)),
        Vector((0.0, 0.59, 0.48)),
        Vector((0.0, 0.55, 0.62)),
        0.052,
        0.062,
        0.026,
        "foam",
        "cyan",
        up_hint=Vector((1, 0, 0)),
    )

    core.finalize(body, mat_pal, col, seed=302, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.32), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.05, 0.85)),
        ("Head", "Body", (0.0, -0.07, 0.85), (0.0, -0.10, 1.18)),
        ("Cannon.L", "Body", (0.26, 0.14, 0.85), (0.35, -0.29, 1.16)),
        ("Cannon.R", "Body", (-0.26, 0.14, 0.85), (-0.35, -0.29, 1.16)),
        ("Tail", "Root", (0.0, 0.25, 0.32), (0.0, 0.59, 0.48)),
        ("Arm.L", "Body", (0.27, -0.03, 0.71), (0.34, -0.25, 0.55)),
        ("Arm.R", "Body", (-0.27, -0.03, 0.71), (-0.34, -0.25, 0.55)),
        ("Leg.L", "Root", (0.19, 0.0, 0.31), (0.20, -0.04, 0.04)),
        ("Leg.R", "Root", (-0.19, 0.0, 0.31), (-0.20, -0.04, 0.04)),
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
                "Body": [((1, 0, 0), 4.5 * s)],
                "Head": [((0, 0, 1), 7 * c), ((1, 0, 0), -3 * s)],
                "Cannon.L": [((1, 0, 0), 8 * s)],
                "Cannon.R": [((1, 0, 0), 8 * s)],
                "Arm.L": [((0, 1, 0), 15 * s)],
                "Arm.R": [((0, 1, 0), -15 * s)],
                "Tail": [((0, 0, 1), 18 * s)],
            },
            (0, 0, 0.018 * abs(s)),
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
        ortho_scale=1.68,
        face_target=head_c,
        face_ortho=0.50,
    )


# ======================================================================================
# 4. THUNDAJOE (#026 Raichu) — ~1.22 m warm golden-orange Raichu with spiral ears & whip lightning tail
# ======================================================================================
def build_thundajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "orange": "#ea9634",
        "orange_dk": "#bf6b1c",
        "cream": "#f6eed4",
        "brown": "#5c381c",
        "yellow": "#f0de54",
        "cheek_glow": "#f0de54",
        "bolt_glow": "#f2c63b",
        "tail_dk": "#262028",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "tail", "bolt_fx", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.06, 0.85)
    head_s = (0.84, 0.80, 0.80)
    col, mat_pal, body = setup_creature("thundajoe", "Thundajoe", pal, tags, head_c, head_s, seed=401, cowl_main="orange", cowl_accent="brown", cowl_extra=0.018)

    # Clean bright yellow cheek pouches flush on warm orange cowl + broad angled brown/yellow Raichu ears
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.128 * side, -0.088, 0.805), 0.036, 0.022, 0.034, "cheek_glow", segs=8, rings=5)
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        _add_raichu_ear(body, (0.092 * side, -0.002, 0.965), side, pal_outer="brown", pal_inner="yellow")

    # Sleek golden-orange torso with cream belly patch & flush brown dorsal stripes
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
    body.loft([torso_sec.ring(z, 12) for z in torso_sec.z], lambda _k, i: "cream" if i in (0, 1, 10, 11) else "orange", cap_start="orange_dk", cap_end="orange")
    for stripe_z, _w_half in ((0.40, 0.135), (0.52, 0.118)):
        cy_s, rx_s, _ryf_s, ryb_s = torso_sec.at(stripe_z)
        s_pts = []
        for ang_deg in (-52, -26, 0, 26, 52):
            a = math.radians(ang_deg)
            sx = math.sin(a) * rx_s * 0.94
            sy = cy_s + math.cos(a) * ryb_s * 0.98
            s_pts.append(((sx, sy, stripe_z + 0.005 * math.cos(a)), 0.024, 0.018))
        body.limb(s_pts, "brown", segs=6, cap_start="brown", cap_end="brown", smooth_path=False)

    # Short orange arms bent naturally forward with rounded brown forepaws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.155 * side, -0.03, 0.62), 0.058, 0.056, 0.054, "orange", segs=8, rings=5)
        body.limb(
            [
                ((0.16 * side, -0.03, 0.62), 0.052, 0.052),
                ((0.23 * side, -0.08, 0.56), 0.044, 0.044),
                ((0.19 * side, -0.18, 0.52), 0.038, 0.038),
            ],
            "orange",
            segs=8,
            cap_start="orange",
            cap_end="brown",
            smooth_path=False,
        )
        body.sphere((0.185 * side, -0.20, 0.51), 0.042, 0.046, 0.038, "brown", segs=8, rings=4)

    # Sturdy orange thighs & long brown hind feet grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.13, 0.29, 0.15, 0.095, 0.072, 0.054, "orange", "brown", None, (0.115, 0.245, 0.054), 0)
        body.sphere((0.139 * side, -0.16, 0.032), 0.052, 0.045, 0.030, "brown", segs=8, rings=4)

    # Long sinuous whip tail ending in a sharp beveled emissive lightning paddle
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.16, 0.30), 0.034, 0.034),
            ((0.10, 0.32, 0.25), 0.026, 0.026),
            ((0.24, 0.43, 0.36), 0.022, 0.022),
            ((0.33, 0.44, 0.60), 0.020, 0.020),
            ((0.31, 0.38, 0.84), 0.018, 0.018),
        ],
        "tail_dk",
        segs=7,
        cap_start="tail_dk",
        cap_end="bolt_glow",
        smooth_path=True,
    )
    paddle_pts = [
        Vector((0.29, 0.38, 0.82)),
        Vector((0.44, 0.34, 0.87)),
        Vector((0.36, 0.33, 0.96)),
        Vector((0.54, 0.28, 1.01)),
        Vector((0.50, 0.25, 1.24)),
        Vector((0.31, 0.30, 1.07)),
        Vector((0.36, 0.32, 0.98)),
        Vector((0.24, 0.37, 0.91)),
    ]
    body.tag = "bolt_fx"
    body.bevel_plate(paddle_pts, Vector((0.022, 0.038, 0.0)), "bolt_glow", "bolt_glow", pal_rim="orange_dk", bevel=0.18)

    core.finalize(body, mat_pal, col, seed=402, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.26), (0.0, 0.0, 0.46)),
        ("Body", "Root", (0.0, 0.0, 0.46), (0.0, -0.02, 0.70)),
        ("Head", "Body", (0.0, -0.04, 0.70), (0.0, -0.06, 0.98)),
        ("Ear.L", "Head", (0.094, 0.004, 0.98), (0.25, 0.03, 1.22)),
        ("Ear.R", "Head", (-0.094, 0.004, 0.98), (-0.25, 0.03, 1.22)),
        ("Tail", "Root", (0.0, 0.18, 0.30), (0.35, 0.36, 0.98)),
        ("BoltFx", "Tail", (0.31, 0.38, 0.83), (0.48, 0.27, 1.18)),
        ("Arm.L", "Body", (0.16, -0.03, 0.62), (0.185, -0.20, 0.51)),
        ("Arm.R", "Body", (-0.16, -0.03, 0.62), (-0.185, -0.20, 0.51)),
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
                "bolt_fx": "BoltFx",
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
        cr = math.sin(6 * math.pi * t)
        cr2 = math.cos(8 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 3.5 * s)],
                "Head": [((0, 0, 1), 6 * c), ((1, 0, 0), -2 * s)],
                "Ear.L": [((0, 1, 0), 14 * s + 5 * twitch)],
                "Ear.R": [((0, 1, 0), -14 * s)],
                "Arm.L": [((1, 0, 0), 8 * s)],
                "Arm.R": [((1, 0, 0), -8 * s)],
                "Tail": [((0, 1, 0), 18 * s), ((0, 0, 1), 10 * c)],
                "BoltFx": [((0, 1, 0), 9 * cr), ((1, 0, 0), 6 * cr2)],
            },
            (0, 0, 0.018 * abs(s)),
            {
                "BoltFx": {"scale": (1.0 + 0.08 * cr, 1.0 + 0.06 * cr2, 1.0 + 0.08 * cr)},
            },
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        hop = abs(s)
        cr = math.sin(6 * math.pi * t)
        cr2 = math.sin(8 * math.pi * t)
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
                "BoltFx": [((0, 1, 0), 11 * cr), ((0, 0, 1), 8 * cr2)],
            },
            (0, 0, 0.052 * hop),
            {
                "BoltFx": {"scale": (1.0 + 0.10 * cr, 1.0 + 0.08 * cr2, 1.0 + 0.10 * cr)},
            },
        )

    def attack(t):
        if t < 0.24:
            w = math.sin(math.pi * 0.5 * (t / 0.24))
            cr = math.sin(6 * math.pi * (t / 0.24))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Head": [((1, 0, 0), 10 * w)],
                    "Ear.L": [((1, 0, 0), 16 * w)],
                    "Ear.R": [((1, 0, 0), 16 * w)],
                    "Tail": [((0, 0, 1), -22 * w)],
                    "BoltFx": [((0, 1, 0), 10 * cr)],
                },
                (0, 0.07 * w, -0.03 * w),
                {
                    "BoltFx": {"scale": (1.0 + 0.10 * w, 1.0 + 0.12 * w, 1.0 + 0.10 * w)},
                },
            )
        u = (t - 0.24) / 0.76
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        cr = math.sin(8 * math.pi * u)
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 25 * p)],
                "Head": [((1, 0, 0), 10 * blend - 14 * p)],
                "Ear.L": [((1, 0, 0), 16 * blend - 24 * p)],
                "Ear.R": [((1, 0, 0), 16 * blend - 24 * p)],
                "Arm.L": [((1, 0, 0), -34 * p)],
                "Arm.R": [((1, 0, 0), -34 * p)],
                "Tail": [((0, 0, 1), -22 * blend + 32 * math.sin(4 * math.pi * u))],
                "BoltFx": [((0, 1, 0), 18 * cr), ((1, 0, 0), 12 * math.cos(6 * math.pi * u))],
            },
            (0, -0.24 * p + 0.07 * blend, 0.12 * p - 0.03 * blend),
            {
                "BoltFx": {"scale": (1.0 + 0.28 * p + 0.08 * cr, 1.0 + 0.34 * p, 1.0 + 0.28 * p - 0.08 * cr)},
            },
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
                "BoltFx": [((0, 1, 0), 22 * sh)],
            },
            (0, 0.13 * p, 0.03 * p),
            {
                "BoltFx": {"scale": (1.0 - 0.16 * p, 1.0 - 0.14 * p, 1.0 - 0.16 * p)},
            },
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
        face_ortho=0.48,
    )


# ======================================================================================
# 5. TITANOJOE (#076 Golem) — ~1.18 m huge interlocking brown-grey boulder shell + reptilian limbs
# ======================================================================================
def build_titanojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "rock": "#7a7672",
        "rock_dk": "#4a4643",
        "rock_hi": "#9a958f",
        "olive": "#a29692",
        "olive_dk": "#766c69",
        "claw": "#f2efe6",
    }
    tags = ["root", "body", "head", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.35, 0.76)
    head_s = (0.90, 0.84, 0.84)
    col, mat_pal, body = setup_creature("titanojoe", "Titanojoe", pal, tags, head_c, head_s, seed=501, cowl_main="olive", cowl_accent="olive_dk", cowl_extra=0.022)

    # Bold reptilian olive-tan neck & armored brow locking naturally into the boulder shell opening
    body.tag = "head"
    body.sphere((0.0, -0.22, 0.73), 0.185, 0.175, 0.155, "olive_dk", segs=10, rings=5)
    body.sphere((0.0, -0.32, 0.85), 0.135, 0.125, 0.075, "olive", segs=9, rings=4)

    # Interlocking faceted granite boulder shell with 2-tier rock plates & dark crevice seams
    shell_part = core.Part("Titanojoe_Shell")
    shell_part.tag = "body"
    shell_c = Vector((0.0, 0.10, 0.68))
    shell_rx, shell_ry, shell_rz = 0.45, 0.41, 0.42
    shell_part.sphere(shell_c, shell_rx, shell_ry, shell_rz, "rock_dk", segs=12, rings=6)

    plate_rings = [
        (78.0, 1, 0.188, 0.048, 6),
        (48.0, 6, 0.178, 0.046, 6),
        (14.0, 8, 0.170, 0.044, 6),
        (-20.0, 7, 0.162, 0.042, 5),
    ]
    for lat_deg, count, p_rad, p_thick, sides in plate_rings:
        lat = math.radians(lat_deg)
        for idx in range(count):
            lon = (2.0 * math.pi * idx / count) + math.radians(lat_deg * 0.5)
            nx = math.cos(lat) * math.sin(lon)
            ny = -math.cos(lat) * math.cos(lon)
            nz = math.sin(lat)
            if ny < -0.56 and -0.05 < nz < 0.56:
                continue
            if abs(nx) > 0.76 and -0.28 < nz < 0.24:
                continue
            if nz < -0.60:
                continue
            n_dir = Vector((nx, ny, nz)).normalized()
            p_pos = shell_c + Vector((nx * shell_rx * 0.88, ny * shell_ry * 0.88, nz * shell_rz * 0.88))
            pal_top = "rock_hi" if (idx + int(lat_deg)) % 2 == 0 else "rock"
            _add_rock_plate(shell_part, p_pos, n_dir, p_rad, p_thick, sides, pal_top, "rock_dk", angle_offset=idx * 0.45)

    # Sculpted rocky shell collars seated cleanly around head and arm sockets
    add_faceted_ring(shell_part, (0.0, -0.19, 0.72), (0.28, 0.0, 0.0), 0.195, 0.042, "rock_dk", segs=12, tube_segs=5)
    for side in (1, -1):
        add_faceted_ring(shell_part, (0.36 * side, -0.02, 0.66), (0.0, 1.35 * side, 0.0), 0.125, 0.042, "rock_dk", segs=10, tube_segs=5)

    core.finalize(shell_part, mat_pal, col, seed=502, jitter=0.038, shade_min=0.70, faceted=True)

    # Muscular clawed reptilian arms emerging cleanly from shell collars
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.39 * side, -0.02, 0.66), 0.112, 0.110, 0.108, "olive_dk", segs=8, rings=5)
        body.limb(
            [
                ((0.40 * side, -0.02, 0.65), 0.102, 0.098),
                ((0.54 * side, -0.10, 0.55), 0.092, 0.088),
                ((0.52 * side, -0.24, 0.44), 0.092, 0.086),
            ],
            "olive",
            segs=8,
            cap_start="olive_dk",
            cap_end="olive",
            smooth_path=False,
        )
        body.sculpted_claw_hand(
            wrist=(0.52 * side, -0.24, 0.44),
            forward=(0.05 * side, -0.88, -0.45),
            up=(0.0, 0.45, 0.89),
            side=(0.98 * side, 0.05, 0.0),
            radius=0.082,
            pal_hand="olive_dk",
            pal_claw="claw",
            fingers=3,
        )

    # Thick muscular clawed tan-olive reptilian legs locked cleanly beneath shell at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.22, 0.36, 0.18, 0.155, 0.130, 0.115, "olive", "olive_dk", "claw", (0.18, 0.23, 0.082), 3)

    core.finalize(body, mat_pal, col, seed=503, jitter=0.032, shade_min=0.72)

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
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 6.5 * s), ((0, 0, 1), 5 * c)],
                "Head": [((1, 0, 0), -5.5 * s), ((0, 0, 1), 8 * c)],
                "Arm.L": [((1, 0, 0), 16 * s), ((0, 1, 0), 6 * c)],
                "Arm.R": [((1, 0, 0), -16 * s), ((0, 1, 0), -6 * c)],
                "Leg.L": [((1, 0, 0), 6 * s)],
                "Leg.R": [((1, 0, 0), -6 * s)],
            },
            (0, 0, 0.022 * abs(s)),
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
        # Heavy boulder-stance windup -> explosive earth-shattering slam -> recovery
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -18 * w)],
                    "Head": [((1, 0, 0), 10 * w)],
                    "Arm.L": [((1, 0, 0), 32 * w), ((0, 1, 0), -24 * w)],
                    "Arm.R": [((1, 0, 0), 32 * w), ((0, 1, 0), 24 * w)],
                    "Leg.L": [((1, 0, 0), -14 * w)],
                    "Leg.R": [((1, 0, 0), -14 * w)],
                },
                (0, 0.09 * w, 0.04 * w),
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -18 * blend + 30 * p)],
                "Head": [((1, 0, 0), 10 * blend - 18 * p)],
                "Arm.L": [((1, 0, 0), 32 * blend - 82 * p), ((0, 1, 0), -24 * blend), ((0, 0, 1), 24 * p)],
                "Arm.R": [((1, 0, 0), 32 * blend - 82 * p), ((0, 1, 0), 24 * blend), ((0, 0, 1), -24 * p)],
                "Leg.L": [((1, 0, 0), -14 * blend + 20 * p)],
                "Leg.R": [((1, 0, 0), -14 * blend + 20 * p)],
            },
            (0, -0.28 * p + 0.09 * blend, 0.10 * p + 0.04 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p), ((0, 0, 1), 8 * sh)],
                "Head": [((1, 0, 0), -14 * p), ((0, 0, 1), -10 * sh)],
                "Arm.L": [((0, 1, 0), -28 * p)],
                "Arm.R": [((0, 1, 0), 28 * p)],
                "Leg.L": [((1, 0, 0), 10 * p)],
                "Leg.R": [((1, 0, 0), 10 * p)],
            },
            (0, 0.15 * p, 0.025 * p),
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
        "tan": "#b88752",
        "brown_dk": "#6b4728",
        "cream": "#f5ebd2",
        "crest_red": "#e34f46",
        "crest_gold": "#f5d038",
        "tail_red": "#db503b",
        "claw": "#d9a88c",
        "talon_claw": "#2c2830",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    head_c = (0.0, -0.08, 1.07)
    head_s = (0.80, 0.78, 0.78)
    col, mat_pal, body = setup_creature("galejoe", "Galejoe", pal, tags, head_c, head_s, seed=601, cowl_main="tan", cowl_accent="cream", cowl_extra=0.020)

    # Majestic gracefully swept-back crimson & gold head crest flowing from crown above brows
    body.tag = "head"
    crest_specs = (
        ((0.0, -0.07, 1.19), (0.0, 0.22, 1.34), (0.0, 0.56, 1.36), 0.105, 0.122, 0.030, "crest_red", "brown_dk"),
        ((0.024, -0.06, 1.19), (0.050, 0.20, 1.32), (0.072, 0.49, 1.33), 0.080, 0.092, 0.024, "crest_gold", "crest_red"),
        ((-0.024, -0.06, 1.19), (-0.050, 0.20, 1.32), (-0.072, 0.49, 1.33), 0.080, 0.092, 0.024, "crest_gold", "crest_red"),
        ((0.054, -0.04, 1.17), (0.100, 0.19, 1.28), (0.142, 0.44, 1.28), 0.066, 0.076, 0.020, "crest_red", "brown_dk"),
        ((-0.054, -0.04, 1.17), (-0.100, 0.19, 1.28), (-0.142, 0.44, 1.28), 0.066, 0.076, 0.020, "crest_red", "brown_dk"),
        ((0.086, -0.01, 1.15), (0.152, 0.18, 1.24), (0.212, 0.36, 1.23), 0.052, 0.060, 0.016, "crest_gold", "crest_red"),
        ((-0.086, -0.01, 1.15), (-0.152, 0.18, 1.24), (-0.212, 0.36, 1.23), 0.052, 0.060, 0.016, "crest_gold", "crest_red"),
    )
    for b_p, m_p, t_p, wb, wm, th, p_top, p_bot in crest_specs:
        _add_curved_blade(body, Vector(b_p), Vector(m_p), Vector(t_p), wb, wm, th, p_top, p_bot, up_hint=Vector((0, -1, 0)))

    # Proud warm tan-brown & layered cream breast plumage torso + smooth neck blend
    body.tag = "body"
    body.sphere((0.0, -0.045, 0.885), 0.125, 0.115, 0.088, "cream", segs=10, rings=5)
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
    body.loft([torso_sec.ring(z, 12) for z in torso_sec.z], lambda _k, i: "cream" if i in (0, 1, 10, 11) else "tan", cap_start="brown_dk", cap_end="tan")
    for side in (1, -1):
        body.sphere((0.16 * side, -0.01, 0.83), 0.072, 0.076, 0.062, "tan", segs=8, rings=5)

    # Lush tiered flight wings with covert plate, secondary feathers & 7 primary flight feathers
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        body.limb(
            [((0.18 * side, 0.00, 0.84), 0.042, 0.036), ((0.54 * side, 0.05, 0.92), 0.036, 0.030), ((0.90 * side, 0.15, 0.84), 0.024, 0.018)],
            "tan",
            segs=7,
            cap_start="tan",
            cap_end="brown_dk",
            smooth_path=False,
        )
        w_pts = [
            Vector((0.18 * side, 0.02, 0.83)),
            Vector((0.52 * side, 0.06, 0.91)),
            Vector((0.88 * side, 0.15, 0.83)),
            Vector((0.72 * side, 0.21, 0.65)),
            Vector((0.24 * side, 0.12, 0.62)),
        ]
        body.bevel_plate(w_pts, Vector((0.0, 0.028, -0.026)), "tan", "cream", pal_rim="tan", bevel=0.18)
        # Upper covert feathers cleanly layered in front of wing plate
        for idx in range(4):
            u = idx / 3.0
            bx = (0.24 + u * 0.42) * side
            by = 0.05 + u * 0.04
            bz = 0.82 + u * 0.04
            tx = (0.28 + u * 0.46) * side
            ty = 0.12 + u * 0.04
            tz = 0.68 + u * 0.04
            _add_curved_blade(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5, (by + ty) * 0.5 - 0.012, (bz + tz) * 0.5 + 0.015)),
                Vector((tx, ty, tz)),
                0.088,
                0.096,
                0.018,
                "tan",
                "tan",
                up_hint=Vector((0, -1, 0)),
            )
        # Layered secondary feathers
        for idx in range(5):
            u = idx / 4.0
            bx = (0.24 + u * 0.36) * side
            by = 0.10 + u * 0.04
            bz = 0.74 + u * 0.04
            tx = (0.28 + u * 0.44) * side
            ty = 0.22 + u * 0.04
            tz = 0.51 + u * 0.03
            _add_curved_blade(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5, (by + ty) * 0.5, (bz + tz) * 0.5 + 0.02)),
                Vector((tx, ty, tz)),
                0.094,
                0.104,
                0.024,
                "tan" if idx < 3 else "brown_dk",
                "cream",
                up_hint=Vector((0, -1, 0)),
            )
        # 7 layered primary flight feathers
        for idx in range(7):
            u = idx / 6.0
            bx = (0.56 + u * 0.30) * side
            by = 0.12 + u * 0.03
            bz = 0.80 - u * 0.05
            tx = (0.90 + (1.0 - abs(u - 0.35)) * 0.30) * side
            ty = 0.24 + u * 0.07
            tz = 0.80 - u * 0.28
            _add_curved_blade(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5, (by + ty) * 0.5 - 0.01, (bz + tz) * 0.5 + 0.02)),
                Vector((tx, ty, tz)),
                0.082,
                0.090,
                0.022,
                "brown_dk" if idx >= 2 else "tan",
                "cream",
                up_hint=Vector((0, -1, 0)),
            )

    # Wide fanned 7-feather reddish-brown tail
    body.tag = "tail"
    for idx in range(7):
        ang = (idx - 3) * 0.19
        tx = math.sin(ang) * 0.36
        ty = 0.52 + math.cos(ang) * 0.06
        tz = 0.25 - abs(idx - 3) * 0.018
        _add_curved_blade(
            body,
            Vector((tx * 0.24, 0.18, 0.39)),
            Vector((tx * 0.65, 0.36, 0.33)),
            Vector((tx, ty, tz)),
            0.088,
            0.102,
            0.024,
            "tail_red" if 1 <= idx <= 5 else "brown_dk",
            "brown_dk",
        )

    # Feathered tan thighs & pale tan-pink raptor talons grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.limb(
            [
                ((0.125 * side, 0.01, 0.38), 0.078, 0.080),
                ((0.135 * side, -0.01, 0.30), 0.066, 0.068),
                ((0.140 * side, -0.025, 0.22), 0.052, 0.054),
            ],
            "tan",
            segs=8,
            cap_start="brown_dk",
            cap_end="tan",
            smooth_path=False,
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
            smooth_path=False,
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
                smooth_path=False,
            )
            body.cone(tip_pt, (0.140 * side + dx * 1.32, -0.022 + dy * 1.36, 0.004), 0.011, "talon_claw", segs=5)
        body.cone((0.140 * side, 0.005, 0.026), (0.140 * side, 0.078, 0.006), 0.015, "talon_claw", segs=5)

    core.finalize(body, mat_pal, col, seed=602, jitter=0.028, shade_min=0.72)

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
                "Body": [((1, 0, 0), 4.5 * s)],
                "Head": [((0, 0, 1), 8 * c), ((1, 0, 0), -3 * s)],
                "Wing.L": [((0, 1, 0), 18 * s), ((0, 0, 1), -5 * c)],
                "Wing.R": [((0, 1, 0), -18 * s), ((0, 0, 1), 5 * c)],
                "Tail": [((1, 0, 0), 12 * s)],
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
                "Tail": [((1, 0, 0), -16 * blend + 24 * p)],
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
        face_ortho=0.48,
    )


# ======================================================================================
# 7. SPECTRAJOE (Ghost/Poison) — #094 Gengarjoe: unified chunky silhouette + flush Joe face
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
    tags = ["root", "body", "head", "collar_a", "collar_b", "tail", "flame_tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    body_c = (0.0, 0.02, 0.51)
    body_r = (0.375, 0.285, 0.345)
    head_c = (0.0, body_c[1] - body_r[1], 0.54)

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Spectrajoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Spectrajoe_Face")

    body = core.Part("Spectrajoe_Body")
    # Embed Joe's face FLUSH directly into Gengar's chunky wide body (exact ellipsoid match -> zero chin clip!)
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Spectrajoe_Face",
        center=body_c,
        radius_xyz=body_r,
        face_scale=(0.74, 0.74),
        bone_tag="body",
        rim_part=body,
        rim_pal="gengar_dk",
        rim_width=0.014,
        protrude=0.011,
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=701,
        uv_fn=uv_fn,
        jitter=0.014,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # Chunky wide rounded Gengar shadow silhouette + bold wide swept triangular ears + spine spikes
    body.tag = "body"
    body.sphere(body_c, body_r[0], body_r[1], body_r[2], "gengar", segs=14, rings=8)

    # Bold wide swept Gengar ears emerging organically from upper sides of the silhouette
    for side in (1, -1):
        body.sphere((0.23 * side, 0.00, 0.72), 0.125, 0.115, 0.115, "gengar", segs=8, rings=5)
        body.cone((0.23 * side, 0.00, 0.72), (0.45 * side, 0.06, 0.99), 0.145, "gengar", segs=6)
        body.cone((0.24 * side, -0.02, 0.73), (0.39 * side, 0.03, 0.92), 0.082, "gengar_deep", segs=5)

    # Crown spiky tuft (driven gently by Head) + continuous dorsal spikes flowing down spine into tail
    body.tag = "head"
    for ox, oy, oz, tx, ty, tz, r, pk in (
        (0.0, 0.00, 0.80, 0.0, 0.06, 0.95, 0.070, "gengar_hi"),
        (0.070, 0.02, 0.78, 0.13, 0.10, 0.91, 0.056, "gengar_dk"),
        (-0.070, 0.02, 0.78, -0.13, 0.10, 0.91, 0.056, "gengar_dk"),
    ):
        body.cone((ox, oy, oz), (tx, ty, tz), r, pk, segs=6)

    body.tag = "body"
    for z_b, y_b, z_t, y_t, r, pk in (
        (0.74, 0.14, 0.86, 0.28, 0.068, "gengar_hi"),
        (0.64, 0.22, 0.73, 0.39, 0.064, "gengar"),
        (0.52, 0.26, 0.58, 0.43, 0.058, "gengar_dk"),
        (0.40, 0.27, 0.42, 0.42, 0.050, "gengar"),
        (0.30, 0.25, 0.29, 0.38, 0.042, "gengar_dk"),
    ):
        body.cone((0.0, y_b, z_b), (0.0, y_t, z_t), r, pk, segs=6)

    # Mischievous chunky bent clawed arms emerging seamlessly from shoulders
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.30 * side, -0.01, 0.48), 0.112, 0.108, 0.104, "gengar", segs=8, rings=5)
        body.limb(
            [
                ((0.31 * side, -0.01, 0.48), 0.102, 0.102),
                ((0.41 * side, -0.08, 0.43), 0.086, 0.086),
                ((0.36 * side, -0.22, 0.40), 0.072, 0.072),
            ],
            "gengar",
            segs=8,
            cap_start="gengar",
            cap_end="gengar",
            smooth_path=False,
        )
        body.sculpted_claw_hand(
            wrist=(0.36 * side, -0.22, 0.40),
            forward=(-0.18 * side, -0.92, -0.20),
            up=(0.06 * side, 0.20, 0.97),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.062,
            pal_hand="gengar",
            pal_claw="claw",
            fingers=3,
        )

    # Two sturdy bent legs grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.17, 0.26, 0.13, 0.125, 0.108, 0.095, "gengar", "gengar_dk", "claw", (0.14, 0.18, 0.064), 3)

    # Short stubby pointed tail at rear flowing continuously from dorsal ridge
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.22, 0.23), 0.104, 0.104),
            ((0.0, 0.34, 0.24), 0.068, 0.068),
            ((0.0, 0.45, 0.28), 0.014, 0.014),
        ],
        "gengar_dk",
        segs=8,
        cap_start="gengar",
        cap_end="gengar_dk",
        smooth_path=False,
    )

    core.finalize(body, mat_pal, col, seed=702, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.18), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (0.0, -0.02, 0.68)),
        ("Head", "Body", (0.0, 0.0, 0.74), (0.0, 0.04, 0.94)),
        ("Tail", "Root", (0.0, 0.22, 0.23), (0.0, 0.45, 0.28)),
        ("Arm.L", "Body", (0.31, -0.01, 0.48), (0.36, -0.22, 0.40)),
        ("Arm.R", "Body", (-0.31, -0.01, 0.48), (-0.36, -0.22, 0.40)),
        ("Leg.L", "Root", (0.17, 0.0, 0.20), (0.175, -0.05, 0.02)),
        ("Leg.R", "Root", (-0.17, 0.0, 0.20), (-0.175, -0.05, 0.02)),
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
                "Body": [((0, 0, 1), 6 * c), ((1, 0, 0), 4.5 * s)],
                "Head": [((1, 0, 0), 6 * s), ((0, 0, 1), -4 * c)],
                "Arm.L": [((0, 1, 0), 15 * s)],
                "Arm.R": [((0, 1, 0), -15 * s)],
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
        face_ortho=0.50,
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
        "horn_pearl": "#f2ece0",
    }
    tags = ["root", "body", "neck", "head", "ear_l", "ear_r", "arm_l", "arm_r", "leg_l", "leg_r", "tail"]
    head_c = (0.0, -0.36, 1.04)
    head_s = (0.84, 0.80, 0.82)
    col, mat_pal, body = setup_creature("frostajoe", "Frostajoe", pal, tags, head_c, head_s, seed=801, cowl_main="blue", cowl_accent="blue_dk", cowl_extra=0.020)

    # Smooth short ivory forehead horn cleanly above brows + compact curled Lapras shell-ears
    body.tag = "head"
    body.cone((0.0, -0.405, 1.182), (0.0, -0.442, 1.262), 0.036, "horn_pearl", segs=8, r_tip=0.017)
    body.sphere((0.0, -0.442, 1.262), 0.017, 0.017, 0.017, "horn_pearl", segs=8, rings=4)
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        _add_lapras_ear(body, (0.118 * side, -0.32, 1.075), side, pal_outer="blue", pal_inner="blue_dk")

    # Tall graceful S-curved plesiosaur neck: pale cream front, ocean-blue back, tucked cleanly into chest & chin
    body.tag = "neck"
    neck_pts = [
        ((0.0, -0.06, 0.17), 0.156, 0.152),
        ((0.0, -0.14, 0.29), 0.136, 0.132),
        ((0.0, -0.22, 0.42), 0.118, 0.114),
        ((0.0, -0.29, 0.56), 0.104, 0.102),
        ((0.0, -0.33, 0.70), 0.094, 0.092),
        ((0.0, -0.35, 0.85), 0.098, 0.096),
        ((0.0, -0.35, 0.97), 0.098, 0.096),
    ]
    neck_rings = [core.ellipse_ring(pos_t[0], pos_t[1], pos_t[2], rx, ry, 12) for pos_t, rx, ry in neck_pts]
    body.loft(
        neck_rings,
        lambda _k, i: "cream" if i in (0, 1, 10, 11) else "blue",
        cap_start="cream",
        cap_end="blue",
    )

    # Graceful sea-plesiosaur hull + pale cream underbelly + broad studded grey shell with beveled rim & dorsal knobs
    body.tag = "body"
    hull_pts = [
        ((0.0, -0.20, 0.19), 0.12, 0.095),
        ((0.0, -0.12, 0.195), 0.22, 0.148),
        ((0.0, -0.02, 0.20), 0.30, 0.165),
        ((0.0, 0.16, 0.20), 0.32, 0.165),
        ((0.0, 0.35, 0.19), 0.25, 0.145),
        ((0.0, 0.48, 0.17), 0.15, 0.105),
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
        lambda _k, i: "cream" if i in (0, 1, 10, 11) else "blue",
        cap_start="cream",
        cap_end="blue_dk",
    )

    shell_c = Vector((0.0, 0.20, 0.32))
    body.sphere(shell_c, 0.33, 0.36, 0.22, "shell", segs=12, rings=6)
    add_faceted_ring(body, (0.0, 0.20, 0.255), (math.pi * 0.5, 0.0, 0.0), 0.332, 0.032, "shell_dk", segs=14, tube_segs=5)
    bump_specs = (
        (0.0, 0.19, 0.51, 0.0, 0.0, 0.115, 0.072),
        (0.0, 0.01, 0.45, 0.0, -0.05, 0.095, 0.062),
        (0.0, 0.37, 0.45, 0.0, 0.05, 0.095, 0.062),
        (0.19, 0.09, 0.44, 0.07, -0.02, 0.085, 0.060),
        (-0.19, 0.09, 0.44, -0.07, -0.02, 0.085, 0.060),
        (0.20, 0.28, 0.43, 0.08, 0.03, 0.085, 0.060),
        (-0.20, 0.28, 0.43, -0.08, 0.03, 0.085, 0.060),
        (0.14, 0.43, 0.38, 0.06, 0.07, 0.075, 0.052),
        (-0.14, 0.43, 0.38, -0.06, 0.07, 0.075, 0.052),
    )
    for bx, by, bz, dx, dy, dz, br in bump_specs:
        tip_v = Vector((bx + dx, by + dy, bz + dz))
        body.cone((bx, by, bz - 0.02), tip_v, br, "shell_hi", segs=8, r_tip=br * 0.62)
        body.sphere(tip_v, br * 0.62, br * 0.62, br * 0.50, "shell_hi", segs=8, rings=4)

    # 4 smooth plump hydro-flippers emerging seamlessly from broad shoulder/hip sockets at Z=0
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.23 * side, -0.05, 0.165), 0.088, 0.098, 0.068, "blue", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.25 * side, -0.05, 0.16), 0.080, 0.090, 0.060, "blue", segs=8, rings=5)
        _add_curved_blade(
            body,
            Vector((0.23 * side, -0.05, 0.16)),
            Vector((0.49 * side, -0.01, 0.090)),
            Vector((0.76 * side, 0.13, 0.022)),
            0.178,
            0.235,
            0.052,
            "blue",
            "cream",
            up_hint=Vector((0, 0, 1)),
        )
        body.limb(
            [
                ((0.23 * side, -0.06, 0.16), 0.052, 0.036),
                ((0.47 * side, -0.03, 0.094), 0.038, 0.026),
                ((0.68 * side, 0.09, 0.030), 0.020, 0.014),
            ],
            "blue",
            segs=7,
            cap_end="blue",
            smooth_path=True,
        )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.18 * side, 0.32, 0.115), 0.066, 0.074, 0.050, "blue", segs=8, rings=5)
        _add_curved_blade(
            body,
            Vector((0.18 * side, 0.32, 0.115)),
            Vector((0.32 * side, 0.38, 0.055)),
            Vector((0.47 * side, 0.46, 0.016)),
            0.125,
            0.155,
            0.040,
            "blue",
            "cream",
            up_hint=Vector((0, 0, 1)),
        )

    # Low-poly tapered plesiosaur tail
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
        smooth_path=False,
    )

    core.finalize(body, mat_pal, col, seed=802, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.12, 0.14), (0.0, 0.12, 0.28)),
        ("Body", "Root", (0.0, 0.12, 0.22), (0.0, -0.08, 0.32)),
        ("Neck", "Body", (0.0, -0.14, 0.32), (0.0, -0.35, 0.92)),
        ("Head", "Neck", (0.0, -0.35, 0.92), (0.0, -0.36, 1.18)),
        ("Ear.L", "Head", (0.125, -0.32, 1.04), (0.25, -0.30, 1.22)),
        ("Ear.R", "Head", (-0.125, -0.32, 1.04), (-0.25, -0.30, 1.22)),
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
                "Body": [((1, 0, 0), 4 * s)],
                "Neck": [((1, 0, 0), 9 * s), ((0, 0, 1), 7 * c)],
                "Head": [((1, 0, 0), -7 * s), ((0, 0, 1), 9 * c)],
                "Arm.L": [((0, 1, 0), 16 * s)],
                "Arm.R": [((0, 1, 0), -16 * s)],
                "Tail": [((0, 0, 1), 16 * s)],
            },
            (0, 0, 0.016 * abs(s)),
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
                    "Tail": [((1, 0, 0), -14 * w)],
                },
                (0, 0.06 * w, 0.02 * w),
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -10 * blend + 16 * p)],
                "Neck": [((1, 0, 0), -18 * blend + 32 * p)],
                "Head": [((1, 0, 0), 12 * blend - 18 * p)],
                "Arm.L": [((0, 1, 0), -18 * blend + 24 * p), ((0, 0, 1), -32 * p)],
                "Arm.R": [((0, 1, 0), 18 * blend - 24 * p), ((0, 0, 1), 32 * p)],
                "Tail": [((1, 0, 0), -14 * blend + 24 * p)],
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
        target_z=0.60,
        ortho_scale=1.82,
        face_target=head_c,
        face_ortho=0.50,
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
    head_c = (0.0, -0.05, 1.07)
    head_s = (0.84, 0.80, 0.82)
    col, mat_pal, body = setup_creature("psyjoe", "Psyjoe", pal, tags, head_c, head_s, seed=901, cowl_main="gold", cowl_accent="brown", cowl_extra=0.020)

    # Sharp twin golden fox ears cleanly above brows + iconic sweeping golden handlebar mustache below Joe's smile
    body.tag = "head"
    body.cone((0.0, 0.00, 1.225), (0.0, 0.06, 1.34), 0.038, "gold_hi", segs=5)
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        body.cone((0.098 * side, 0.00, 1.18), (0.240 * side, 0.06, 1.50), (0.050, 0.062), "gold", segs=6)
        body.cone((0.106 * side, -0.02, 1.20), (0.208 * side, 0.03, 1.42), (0.024, 0.032), "brown", segs=5)

    # Sweeping golden handlebar mustache curving cleanly below Joe's smile (smile z ~ 0.972, chin z ~ 0.894; never blocking eyes/nose/smile!)
    body.tag = "head"
    for side in (1, -1):
        body.limb(
            [
                ((0.036 * side, -0.124, 0.928), 0.013, 0.011),
                ((0.098 * side, -0.162, 0.922), 0.022, 0.016),
                ((0.195 * side, -0.172, 0.880), 0.024, 0.018),
                ((0.305 * side, -0.145, 0.785), 0.018, 0.014),
                ((0.385 * side, -0.105, 0.660), 0.006, 0.005),
            ],
            "gold_hi",
            segs=6,
            cap_start="gold",
            cap_end="gold_hi",
            smooth_path=False,
        )
        body.limb(
            [
                ((0.036 * side, -0.128, 0.928), 0.012, 0.010),
                ((0.115 * side, -0.155, 0.895), 0.017, 0.013),
                ((0.215 * side, -0.138, 0.815), 0.014, 0.010),
                ((0.285 * side, -0.105, 0.715), 0.005, 0.004),
            ],
            "gold",
            segs=6,
            cap_start="gold_dk",
            cap_end="gold",
            smooth_path=False,
        )

    # Sleeker waist & sculpted golden-yellow torso with beveled dark-brown chest/shoulder/waist armor plates
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.40, 0.02, 0.140, 0.110, 0.120),
            (0.54, 0.01, 0.095, 0.085, 0.095),
            (0.66, 0.00, 0.145, 0.125, 0.135),
            (0.79, -0.01, 0.185, 0.150, 0.155),
            (0.91, -0.03, 0.100, 0.088, 0.095),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda k, i: "brown" if (k >= 2 and i in (0, 1, 10, 11)) or k == 0 else "gold",
        cap_start="brown_dk",
        cap_end="gold",
    )
    body.sphere((0.0, 0.01, 0.42), 0.155, 0.120, 0.095, "gold", segs=10, rings=5)
    for side in (1, -1):
        body.sphere((0.175 * side, -0.01, 0.805), 0.072, 0.068, 0.058, "brown", segs=8, rings=5)

    # Articulated golden arms with brown bracers & twin gleaming metallic bent silver spoons
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.185 * side, -0.02, 0.79), 0.056, 0.054, 0.052, "brown", segs=8, rings=5)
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
            smooth_path=False,
        )
        body.limb(
            [((0.27 * side, -0.11, 0.68), 0.050, 0.050), ((0.28 * side, -0.18, 0.67), 0.052, 0.052)],
            "brown",
            segs=8,
            cap_start="brown_dk",
            cap_end="brown",
            smooth_path=False,
        )
        hand_p = Vector((0.285 * side, -0.23, 0.66))
        body.sphere(hand_p, 0.042, 0.044, 0.038, "gold_hi", segs=8, rings=4)
        for dz in (-0.016, 0.0, 0.016):
            body.cone((hand_p.x, hand_p.y - 0.02, hand_p.z + dz), (hand_p.x - 0.015 * side, hand_p.y - 0.06, hand_p.z + dz), 0.011, "nail", segs=5)
        _add_silver_spoon(body, hand_p, side, "spoon", "spoon_sh")

    # Articulated bipedal golden legs grounded at Z=0 with smooth knee pads
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.13, 0.44, 0.23, 0.088, 0.068, 0.056, "gold", "gold_dk", "nail", (0.11, 0.165, 0.058), 2)
        body.sphere((0.138 * side, -0.065, 0.230), 0.054, 0.052, 0.054, "brown", segs=8, rings=4)

    core.finalize(body, mat_pal, col, seed=902, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.36), (0.0, 0.0, 0.56)),
        ("Body", "Root", (0.0, 0.0, 0.56), (0.0, -0.03, 0.90)),
        ("Head", "Body", (0.0, -0.04, 0.90), (0.0, -0.05, 1.24)),
        ("Ear.L", "Head", (0.098, 0.00, 1.18), (0.240, 0.06, 1.50)),
        ("Ear.R", "Head", (-0.098, 0.00, 1.18), (-0.240, 0.06, 1.50)),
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
                "Body": [((1, 0, 0), 4 * s)],
                "Head": [((0, 0, 1), 8 * c), ((1, 0, 0), -3 * s)],
                "Ear.L": [((0, 1, 0), 10 * s)],
                "Ear.R": [((0, 1, 0), -10 * s)],
                "Arm.L": [((1, 0, 0), 16 * s), ((0, 0, 1), 8 * c)],
                "Arm.R": [((1, 0, 0), -16 * s), ((0, 0, 1), -8 * c)],
            },
            (0, 0, 0.018 * abs(s)),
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
                    "Head": [((1, 0, 0), 6 * w)],
                    "Ear.L": [((1, 0, 0), -16 * w)],
                    "Ear.R": [((1, 0, 0), -16 * w)],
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
                "Head": [((1, 0, 0), 6 * blend - 14 * p)],
                "Ear.L": [((1, 0, 0), -16 * blend + 20 * p)],
                "Ear.R": [((1, 0, 0), -16 * blend + 20 * p)],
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
        face_ortho=0.50,
    )


# ======================================================================================
# 10. MAGMAJOE (#126 Magmar) — ~1.35 m upright crimson-and-yellow flame-patterned biped
# ======================================================================================
def build_magmajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "red": "#eb6b2d",
        "red_dk": "#b84418",
        "yellow": "#f0d472",
        "orange": "#ec7a34",
        "fire_bump": "#eb6b2d",
        "flame_collar": "#ee742a",
        "flame_tip": "#f5df66",
        "shackle": "#252c38",
        "shackle_hi": "#485266",
        "claw": "#f5eedc",
    }
    tags = ["root", "body", "head", "collar_a", "collar_b", "tail", "flame_tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.06, 0.99)
    head_s = (0.82, 0.78, 0.80)
    col, mat_pal, body = setup_creature("magmajoe", "Magmajoe", pal, tags, head_c, head_s, seed=1001, cowl_main="red", cowl_accent="yellow", cowl_extra=0.020)

    # Twin iconic Magmar forehead lobes & wavy fiery yellow-orange crown plumes (matching 126_magmajoe.png)
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.052 * side, -0.06, 1.135), 0.058, 0.056, 0.048, "fire_bump", segs=8, rings=5)
    for side, tag in ((1, "collar_a"), (-1, "collar_b")):
        body.tag = tag
        body.fur_plume(
            (0.058 * side, -0.04, 1.15),
            (0.095 * side, 0.01, 1.28),
            (0.072 * side, 0.08, 1.40),
            0.095,
            0.078,
            "flame_tip",
            "flame_collar",
            segs=6,
        )
        _add_curved_blade(
            body,
            Vector((0.055 * side, -0.04, 1.15)),
            Vector((0.092 * side, 0.00, 1.26)),
            Vector((0.120 * side, 0.06, 1.38)),
            0.085,
            0.070,
            0.022,
            "flame_tip",
            "flame_collar",
            up_hint=Vector((0, -1, 0)),
        )

    # Upright bipedal fiery-orange & yellow flame-patterned torso + dark charcoal neck collar & yellow shoulders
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
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda k, i: "yellow" if (k <= 1 and i in (0, 1, 10, 11)) or (k == 2 and i in (0, 11)) else "red",
        cap_start="red_dk",
        cap_end="red",
    )
    for bz in (0.44, 0.56, 0.68):
        body.cone((0.0, 0.20, bz), (0.0, 0.31, bz + 0.06), 0.038, "red_dk", segs=5)

    # Smooth Magmar neck bridge & signature dark charcoal metallic neck collar (no chin-biting flower ruff!)
    body.limb(
        [
            ((0.0, -0.03, 0.78), 0.112, 0.106),
            ((0.0, -0.04, 0.86), 0.104, 0.098),
        ],
        "red",
        segs=10,
        cap_start="red",
        cap_end="red",
    )
    add_faceted_ring(body, (0.0, -0.038, 0.815), (math.pi * 0.5, 0.0, 0.0), 0.118, 0.024, "shackle", segs=12, tube_segs=5)
    add_faceted_ring(body, (0.0, -0.038, 0.832), (math.pi * 0.5, 0.0, 0.0), 0.114, 0.010, "shackle_hi", segs=12, tube_segs=4)

    # Muscular clawed arms bent forward in combat guard with yellow Magmar shoulder pads & wrist shackles
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.175 * side, -0.02, 0.72), 0.082, 0.080, 0.078, "yellow", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.185 * side, -0.02, 0.72), 0.076, 0.074, 0.072, "yellow", segs=8, rings=5)
        body.limb(
            [
                ((0.19 * side, -0.02, 0.72), 0.066, 0.066),
                ((0.27 * side, -0.08, 0.63), 0.058, 0.058),
                ((0.24 * side, -0.20, 0.57), 0.052, 0.052),
            ],
            "red",
            segs=8,
            cap_start="red",
            cap_end="red",
            smooth_path=False,
        )
        add_faceted_ring(body, (0.245 * side, -0.18, 0.58), (0.65, 0.25 * side, 0.0), 0.060, 0.018, "shackle", segs=12, tube_segs=5)
        add_faceted_ring(body, (0.245 * side, -0.19, 0.57), (0.65, 0.25 * side, 0.0), 0.058, 0.008, "shackle_hi", segs=12, tube_segs=4)
        body.sculpted_claw_hand(
            wrist=(0.24 * side, -0.20, 0.57),
            forward=(-0.18 * side, -0.94, -0.24),
            up=(0.06 * side, 0.24, 0.97),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.050,
            pal_hand="red_dk",
            pal_claw="claw",
            fingers=3,
        )

    # Sturdy bipedal legs grounded at Z=0 with metallic dark ankle shackles & clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.14, 0.35, 0.18, 0.105, 0.084, 0.072, "red", "red_dk", "claw", (0.135, 0.175, 0.064), 3)
        add_faceted_ring(body, (0.148 * side, -0.014, 0.105), (math.pi * 0.5, 0.0, 0.0), 0.082, 0.022, "shackle", segs=12, tube_segs=5)
        add_faceted_ring(body, (0.148 * side, -0.014, 0.125), (math.pi * 0.5, 0.0, 0.0), 0.076, 0.010, "shackle_hi", segs=12, tube_segs=4)

    # Long curling crimson tail tipped with blazing emissive multi-tongue tail flame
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
        cap_end="flame_collar",
        smooth_path=False,
    )
    body.tag = "flame_tail"
    _add_layered_flame(body, Vector((0.0, 0.56, 0.60)), height=0.31, radius=0.115, pal_out="flame_collar", pal_in="flame_tip")

    core.finalize(body, mat_pal, col, seed=1002, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.32), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.03, 0.82)),
        ("Head", "Body", (0.0, -0.04, 0.82), (0.0, -0.06, 1.18)),
        ("FlameCollarA", "Head", (0.058, -0.04, 1.15), (0.09, 0.04, 1.38)),
        ("FlameCollarB", "Head", (-0.058, -0.04, 1.15), (-0.09, 0.04, 1.38)),
        ("Tail", "Root", (0.0, 0.18, 0.37), (0.0, 0.56, 0.68)),
        ("FlameTail", "Tail", (0.0, 0.56, 0.60), (0.0, 0.56, 0.91)),
        ("Arm.L", "Body", (0.19, -0.02, 0.72), (0.24, -0.20, 0.57)),
        ("Arm.R", "Body", (-0.19, -0.02, 0.72), (-0.24, -0.20, 0.57)),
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
                "collar_a": "FlameCollarA",
                "collar_b": "FlameCollarB",
                "tail": "Tail",
                "flame_tail": "FlameTail",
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
        f1 = math.sin(4 * math.pi * t)
        f2 = math.cos(6 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 3.5 * s)],
                "Head": [((0, 0, 1), 5 * c)],
                "FlameCollarA": [((0, 0, 1), 6 * f1), ((1, 0, 0), 4 * f2)],
                "FlameCollarB": [((0, 0, 1), -6 * f2), ((1, 0, 0), -4 * f1)],
                "Arm.L": [((1, 0, 0), 8 * s)],
                "Arm.R": [((1, 0, 0), -8 * s)],
                "Tail": [((0, 0, 1), 16 * s)],
                "FlameTail": [((0, 1, 0), 15 * f1), ((1, 0, 0), 8 * f2)],
            },
            (0, 0, 0.016 * abs(s)),
            {
                "FlameCollarA": {"scale": (1.0 + 0.12 * f1, 1.02 + 0.08 * f2, 1.0 + 0.12 * f1)},
                "FlameCollarB": {"scale": (1.0 - 0.12 * f2, 1.02 - 0.08 * f1, 1.0 - 0.12 * f2)},
                "FlameTail": {"scale": (1.0 - 0.08 * f1, 1.06 + 0.16 * f1, 1.0 - 0.08 * f1)},
            },
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        f1 = math.sin(4 * math.pi * t)
        f2 = math.cos(8 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 6 * s), ((1, 0, 0), 6)],
                "FlameCollarA": [((1, 0, 0), 8 + 5 * f1), ((0, 0, 1), 7 * f2)],
                "FlameCollarB": [((1, 0, 0), 8 - 5 * f2), ((0, 0, 1), -7 * f1)],
                "Leg.L": [((1, 0, 0), 26 * s)],
                "Leg.R": [((1, 0, 0), -26 * s)],
                "Arm.L": [((1, 0, 0), -20 * s)],
                "Arm.R": [((1, 0, 0), 20 * s)],
                "Tail": [((0, 0, 1), 18 * s)],
                "FlameTail": [((1, 0, 0), 16 + 10 * f1), ((0, 1, 0), 14 * f2)],
            },
            (0, 0, 0.030 * abs(s)),
            {
                "FlameCollarA": {"scale": (1.04 + 0.10 * f1, 1.04 + 0.08 * f2, 1.04 + 0.10 * f1)},
                "FlameCollarB": {"scale": (1.04 - 0.10 * f2, 1.04 - 0.08 * f1, 1.04 - 0.10 * f2)},
                "FlameTail": {"scale": (0.96 - 0.06 * f1, 1.10 + 0.16 * f1, 0.96 - 0.06 * f1)},
            },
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
                {
                    "FlameCollarA": {"scale": (1.0 - 0.08 * w, 1.0 - 0.06 * w, 1.0 - 0.08 * w)},
                    "FlameCollarB": {"scale": (1.0 - 0.08 * w, 1.0 - 0.06 * w, 1.0 - 0.08 * w)},
                    "FlameTail": {"scale": (1.0 - 0.08 * w, 1.0 - 0.10 * w, 1.0 - 0.08 * w)},
                },
            )
        u = (t - 0.25) / 0.75
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        fl = math.sin(6 * math.pi * u)
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 24 * p)],
                "Head": [((1, 0, 0), -10 * p)],
                "FlameCollarA": [((0, 0, 1), 12 * fl)],
                "FlameCollarB": [((0, 0, 1), -12 * fl)],
                "Arm.L": [((0, 1, 0), -26 * blend), ((1, 0, 0), 18 * blend - 48 * p)],
                "Arm.R": [((0, 1, 0), 26 * blend), ((1, 0, 0), 18 * blend - 48 * p)],
                "Tail": [((1, 0, 0), -14 * blend + 24 * p)],
                "FlameTail": [((0, 1, 0), 16 * fl)],
            },
            (0, -0.22 * p + 0.06 * blend, 0.06 * p - 0.02 * blend),
            {
                "FlameCollarA": {"scale": (1.0 + 0.36 * p, 1.0 + 0.22 * p, 1.0 + 0.36 * p)},
                "FlameCollarB": {"scale": (1.0 + 0.32 * p, 1.0 + 0.26 * p, 1.0 + 0.32 * p)},
                "FlameTail": {"scale": (1.0 + 0.26 * p, 1.0 + 0.48 * p, 1.0 + 0.26 * p)},
            },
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
                "FlameCollarA": [((0, 0, 1), 14 * sh)],
                "FlameCollarB": [((0, 0, 1), -14 * sh)],
                "FlameTail": [((0, 1, 0), 18 * sh)],
            },
            (0, 0.14 * p, 0.02 * p),
            {
                "FlameCollarA": {"scale": (1.0 - 0.22 * p, 1.0 - 0.18 * p, 1.0 - 0.22 * p)},
                "FlameCollarB": {"scale": (1.0 - 0.22 * p, 1.0 - 0.18 * p, 1.0 - 0.22 * p)},
                "FlameTail": {"scale": (1.0 - 0.24 * p, 1.0 - 0.28 * p, 1.0 - 0.24 * p)},
            },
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
        face_ortho=0.48,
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
        "horn": "#fefce8",
        "claw": "#fefce8",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail1", "tail2", "flame_a", "flame_b", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.09, 1.06)
    head_s = (0.86, 0.82, 0.82)
    col, mat_pal, body = setup_creature("dracojoe", "Dracojoe", pal, tags, head_c, head_s, seed=1101, cowl_main="amber", cowl_accent="amber", cowl_extra=0.020)

    # Cute small forehead horn + twin smooth curved golden antennae atop the hood
    body.tag = "head"
    body.cone((0.0, -0.145, 1.202), (0.0, -0.180, 1.268), 0.024, "horn", segs=6)
    for side in (1, -1):
        body.sphere((0.070 * side, -0.02, 1.225), 0.022, 0.022, 0.020, "amber", segs=6, rings=4)
        body.limb(
            [
                ((0.070 * side, -0.02, 1.225), 0.019, 0.019),
                ((0.115 * side, 0.01, 1.335), 0.014, 0.014),
                ((0.175 * side, -0.02, 1.430), 0.010, 0.010),
                ((0.225 * side, -0.08, 1.468), 0.008, 0.008),
                ((0.242 * side, -0.11, 1.455), 0.007, 0.007),
            ],
            "gold",
            segs=6,
            cap_start="amber",
            cap_end="gold",
            smooth_path=True,
        )
        body.sphere((0.244 * side, -0.114, 1.452), 0.014, 0.014, 0.014, "gold", segs=6, rings=4)

    # Stout, plump friendly golden-orange silhouette + gentle neck + rounder ridged cream belly
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.24, 0.03, 0.24, 0.22, 0.24),
            (0.34, 0.025, 0.275, 0.255, 0.265),
            (0.45, 0.02, 0.290, 0.268, 0.275),
            (0.56, 0.015, 0.268, 0.248, 0.255),
            (0.67, 0.005, 0.228, 0.210, 0.220),
            (0.78, -0.015, 0.176, 0.160, 0.172),
            (0.88, -0.045, 0.128, 0.118, 0.126),
            (0.95, -0.075, 0.098, 0.092, 0.100),
        ],
        pf=0.92,
        pb=1.0,
    )

    def draco_torso_pal(k: int, i: int) -> str:
        if i in (0, 11):
            return "cream"
        return "orange" if i in (5, 6) else "amber"

    body.loft([torso_sec.ring(z, 12) for z in torso_sec.z], draco_torso_pal, cap_start="orange", cap_end="amber")

    # Fuller rounded Dragonite teal-lined wings with gentle scalloped lower curve
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        add_dragon_wing(
            body,
            side,
            tag,
            shoulder=(0.14, 0.12, 0.74),
            elbow=(0.44, 0.22, 0.99),
            tip=(0.76, 0.30, 0.96),
            bottom_pts=[
                (0.66, 0.26, 0.63),
                (0.51, 0.23, 0.64),
                (0.37, 0.20, 0.56),
                (0.24, 0.17, 0.59),
                (0.16, 0.15, 0.57),
            ],
            pal_strut="amber",
            pal_mem="teal",
            pal_mem_back="teal_dk",
            pal_claw="horn",
            rib_indices=(0, 2),
        )

    # Plump friendly arms with gentle natural forward-bent elbows & sculpted 3-claw hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.185 * side, -0.03, 0.73), 0.070, 0.068, 0.066, "amber", segs=8, rings=5)
        body.limb(
            [
                ((0.19 * side, -0.03, 0.73), 0.064, 0.064),
                ((0.27 * side, -0.09, 0.65), 0.056, 0.056),
                ((0.22 * side, -0.22, 0.60), 0.048, 0.048),
            ],
            "amber",
            segs=8,
            cap_start="amber",
            cap_end="amber",
            smooth_path=False,
        )
        body.sculpted_claw_hand(
            wrist=(0.22 * side, -0.22, 0.60),
            forward=(-0.18 * side, -0.92, -0.28),
            up=(0.06 * side, 0.28, 0.95),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.044,
            pal_hand="amber",
            pal_claw="claw",
            fingers=3,
        )

    # Sturdy plump grounded bent dragon legs & arched 3-clawed feet at Z = 0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.145, 0.28, 0.14, 0.108, 0.088, 0.074, "amber", "amber", "claw", (0.145, 0.185, 0.070), 3)

    # Thick smooth tapering golden-amber dragon tail
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.18, 0.30), 0.165, 0.165),
            ((0.0, 0.33, 0.26), 0.135, 0.135),
            ((0.0, 0.46, 0.24), 0.108, 0.108),
            ((0.0, 0.56, 0.25), 0.088, 0.088),
        ],
        "amber",
        segs=9,
        cap_start="orange",
        cap_end="amber",
        smooth_path=False,
    )
    body.tag = "tail2"
    body.tail(
        [
            ((0.0, 0.55, 0.25), 0.086, 0.086),
            ((0.0, 0.68, 0.28), 0.064, 0.064),
            ((0.0, 0.79, 0.33), 0.042, 0.042),
            ((0.0, 0.87, 0.38), 0.024, 0.024),
        ],
        "amber",
        segs=9,
        cap_start="amber",
        cap_end="orange",
        smooth_path=False,
    )
    body.sphere((0.0, 0.88, 0.385), 0.026, 0.028, 0.026, "amber", segs=8, rings=5)

    core.finalize(body, mat_pal, col, seed=1102, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.30), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.05, 0.88)),
        ("Head", "Body", (0.0, -0.07, 0.90), (0.0, -0.09, 1.24)),
        ("Wing.L", "Body", (0.15, 0.14, 0.74), (0.60, 0.28, 0.90)),
        ("Wing.R", "Body", (-0.15, 0.14, 0.74), (-0.60, 0.28, 0.90)),
        ("Tail1", "Root", (0.0, 0.18, 0.30), (0.0, 0.56, 0.25)),
        ("Tail2", "Tail1", (0.0, 0.56, 0.25), (0.0, 0.87, 0.38)),
        ("Arm.L", "Body", (0.19, -0.03, 0.73), (0.22, -0.22, 0.60)),
        ("Arm.R", "Body", (-0.19, -0.03, 0.73), (-0.22, -0.22, 0.60)),
        ("Leg.L", "Root", (0.145, 0.0, 0.30), (0.155, -0.03, 0.04)),
        ("Leg.R", "Root", (-0.145, 0.0, 0.30), (-0.155, -0.03, 0.04)),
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
                "Body": [((1, 0, 0), 4.5 * s)],
                "Head": [((0, 0, 1), 6 * c), ((1, 0, 0), -3 * s)],
                "Wing.L": [((0, 0, 1), 15 * s), ((0, 1, 0), 7 * c)],
                "Wing.R": [((0, 0, 1), -15 * s), ((0, 1, 0), -7 * c)],
                "Arm.L": [((0, 1, 0), 10 * s)],
                "Arm.R": [((0, 1, 0), -10 * s)],
                "Tail1": [((0, 0, 1), 14 * s)],
                "Tail2": [((0, 0, 1), 20 * s2)],
            },
            (0, 0, 0.016 * abs(s)),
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
        target_z=0.72,
        ortho_scale=1.74,
        face_target=head_c,
        face_ortho=0.50,
    )


# ======================================================================================
# 12. OMNIJOE (Psychic) — ~1.69 m Mewtwojoe (#150): pale lavender & violet psychic legendary
# ======================================================================================
def build_omnijoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "lavender": "#eae4ef",
        "lavender_sh": "#d2c8dc",
        "violet": "#a476b5",
        "violet_dk": "#8b5e9e",
        "orchid": "#be96cc",
        "orb_core": "#8b5e9e",
        "orb_glow": "#b084c4",
    }
    tags = ["root", "body", "head", "tail1", "tail2", "arm_l", "arm_r", "leg_l", "leg_r", "orb_core", "orb_ring1", "orb_ring2"]
    head_c = (0.0, -0.06, 1.38)
    head_s = (0.80, 0.76, 0.78)
    col, mat_pal, body = setup_creature("omnijoe", "Omnijoe", pal, tags, head_c, head_s, seed=1201, cowl_main="lavender", cowl_accent="lavender", cowl_extra=0.020)

    # Signature Mewtwo commanding feline-psychic head: soft blunt cat-like violet-tipped ears
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.082 * side, -0.015, 1.505), 0.048, 0.046, 0.044, "lavender", segs=8, rings=5)
        body.limb(
            [
                ((0.082 * side, -0.015, 1.505), 0.046, 0.044),
                ((0.104 * side, 0.002, 1.555), 0.036, 0.034),
                ((0.116 * side, 0.014, 1.592), 0.026, 0.024),
            ],
            "lavender",
            segs=8,
            cap_start="lavender_sh",
            cap_end="lavender",
            smooth_path=True,
        )
        body.sphere((0.118 * side, 0.016, 1.596), 0.026, 0.025, 0.024, "lavender_sh", segs=8, rings=4)

    # Smooth curved rear head-to-spine psychic bio-tube connecting skull back cleanly into upper spine
    body.tag = "body"
    body.sphere((0.0, 0.068, 1.36), 0.038, 0.038, 0.038, "lavender_sh", segs=8, rings=4)
    body.sphere((0.0, 0.055, 1.10), 0.042, 0.042, 0.040, "lavender_sh", segs=8, rings=4)
    body.limb(
        [
            ((0.0, 0.068, 1.36), 0.035, 0.035),
            ((0.0, 0.172, 1.28), 0.033, 0.033),
            ((0.0, 0.158, 1.18), 0.032, 0.032),
            ((0.0, 0.055, 1.10), 0.035, 0.035),
        ],
        "lavender_sh",
        segs=8,
        cap_start="lavender_sh",
        cap_end="lavender_sh",
        smooth_path=True,
    )

    # Sleek feline-psychic torso: smooth muted orchid pelvis flowing into tail, sleek narrow waist, pale lilac chest
    torso_sec = core.Sec(
        [
            (0.36, 0.03, 0.095, 0.090, 0.105),
            (0.45, 0.02, 0.165, 0.150, 0.175),
            (0.57, 0.01, 0.195, 0.175, 0.200),
            (0.69, 0.00, 0.135, 0.120, 0.135),
            (0.81, -0.01, 0.088, 0.082, 0.090),
            (0.98, -0.02, 0.185, 0.148, 0.155),
            (1.13, -0.03, 0.195, 0.148, 0.155),
            (1.25, -0.04, 0.078, 0.074, 0.080),
        ],
        pf=0.90,
        pb=1.0,
    )

    def mewtwo_torso_pal(k: int, i: int) -> str:
        if k <= 1:
            return "violet_dk"
        if k == 2:
            return "violet"
        if k >= 5 and i in (5, 6):
            return "lavender_sh"
        return "lavender"

    body.loft([torso_sec.ring(z, 12) for z in torso_sec.z], mewtwo_torso_pal, cap_start="violet_dk", cap_end="lavender")
    # Smooth blended pelvis-to-tail socket sphere
    body.sphere((0.0, 0.10, 0.47), 0.145, 0.150, 0.135, "violet_dk", segs=10, rings=5)

    # Sculpted agile arms with blended shoulder deltoid caps & articulated 3-digit hands
    body.tag = "arm_l"
    body.sphere((0.195, -0.02, 1.11), 0.064, 0.062, 0.060, "lavender", segs=8, rings=5)
    body.limb(
        [
            ((0.20, -0.02, 1.11), 0.056, 0.056),
            ((0.31, -0.09, 0.97), 0.040, 0.040),
            ((0.33, -0.24, 1.03), 0.042, 0.040),
        ],
        "lavender",
        segs=8,
        cap_start="lavender_sh",
        cap_end="lavender",
        smooth_path=False,
    )
    body.sphere((0.33, -0.245, 1.03), 0.038, 0.038, 0.036, "lavender", segs=8, rings=4)
    for dx, dz in ((-0.026, 0.022), (0.0, 0.032), (0.026, 0.022)):
        body.limb(
            [((0.33 + dx * 0.7, -0.245, 1.03 + dz * 0.4), 0.015, 0.015), ((0.33 + dx, -0.285, 1.03 + dz), 0.013, 0.013)],
            "lavender",
            segs=6,
            cap_end="lavender",
            smooth_path=False,
        )
        body.sphere((0.33 + dx, -0.292, 1.032 + dz), 0.016, 0.016, 0.016, "lavender_sh", segs=6, rings=4)

    body.tag = "arm_r"
    body.sphere((-0.195, -0.02, 1.11), 0.064, 0.062, 0.060, "lavender", segs=8, rings=5)
    body.limb(
        [
            ((-0.20, -0.02, 1.11), 0.056, 0.056),
            ((-0.29, -0.07, 0.94), 0.042, 0.042),
            ((-0.24, -0.20, 0.89), 0.040, 0.040),
        ],
        "lavender",
        segs=8,
        cap_start="lavender_sh",
        cap_end="lavender",
        smooth_path=False,
    )
    body.sphere((-0.24, -0.205, 0.885), 0.036, 0.036, 0.034, "lavender", segs=8, rings=4)
    for dx, dy in ((-0.024, 0.01), (0.0, -0.01), (0.024, 0.01)):
        body.limb(
            [((-0.24 + dx * 0.7, -0.205, 0.88), 0.014, 0.014), ((-0.235 + dx, -0.245 + dy, 0.845), 0.012, 0.012)],
            "lavender",
            segs=6,
            cap_end="lavender",
            smooth_path=False,
        )
        body.sphere((-0.235 + dx, -0.250 + dy, 0.840), 0.015, 0.015, 0.015, "lavender_sh", segs=6, rings=4)

    # Powerful curving feline thighs tapering to slender calves & 3-toed feet at Z = 0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.115 * side, 0.01, 0.50), 0.118, 0.126, 0.116, "lavender", segs=8, rings=5)
        body.limb(
            [
                ((0.115 * side, 0.01, 0.50), 0.112, 0.124),
                ((0.155 * side, -0.030, 0.37), 0.104, 0.112),
                ((0.148 * side, -0.032, 0.22), 0.046, 0.050),
                ((0.142 * side, 0.022, 0.095), 0.038, 0.042),
                ((0.142 * side, -0.040, 0.055), 0.044, 0.050),
            ],
            "lavender",
            segs=8,
            cap_start="lavender_sh",
            cap_end="lavender",
            smooth_path=False,
        )
        _add_arched_paw(
            body,
            0.142 * side,
            -0.052,
            0.0,
            0.102,
            0.154,
            0.052,
            "lavender_sh",
            pal_claw=None,
            claw_count=3,
            toe_pal="lavender",
        )

    # Long sweeping thick muted-orchid psychic tail integrated smoothly from pelvis to rounded tip
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.08, 0.48), 0.142, 0.142),
            ((0.0, 0.22, 0.39), 0.118, 0.118),
            ((0.0, 0.38, 0.30), 0.092, 0.092),
            ((0.02, 0.52, 0.28), 0.074, 0.074),
        ],
        "violet",
        segs=10,
        cap_start="violet_dk",
        cap_end="violet",
        smooth_path=True,
    )
    body.tag = "tail2"
    body.sphere((0.02, 0.52, 0.28), 0.074, 0.074, 0.074, "violet", segs=8, rings=5)
    body.tail(
        [
            ((0.02, 0.52, 0.28), 0.074, 0.074),
            ((0.04, 0.63, 0.35), 0.064, 0.064),
            ((0.07, 0.75, 0.49), 0.056, 0.056),
            ((0.09, 0.86, 0.74), 0.052, 0.052),
            ((0.08, 0.87, 0.92), 0.068, 0.068),
        ],
        "violet",
        segs=10,
        cap_start="violet",
        cap_end="orchid",
        smooth_path=True,
    )
    body.sphere((0.075, 0.86, 0.96), 0.088, 0.088, 0.098, "violet", segs=10, rings=6)

    core.finalize(body, mat_pal, col, seed=1202, jitter=0.022, shade_min=0.76)

    # Flat-tone matte psychic energy orb split into pulsing core + 2 counter-rotating rings
    orb_part = core.Part("Omnijoe_Orb")
    orb_part.mat_kind = "emissive"
    orb_part.tag = "orb_core"
    orb_part.sphere((0.33, -0.355, 1.105), 0.070, 0.070, 0.070, "orb_core", segs=10, rings=6)
    orb_part.tag = "orb_ring1"
    add_faceted_ring(orb_part, (0.33, -0.355, 1.105), (0.55, 0.45, 0.0), 0.102, 0.010, "orb_glow", segs=14, tube_segs=4)
    orb_part.tag = "orb_ring2"
    add_faceted_ring(orb_part, (0.33, -0.355, 1.105), (-0.45, -0.55, 0.35), 0.120, 0.008, "orchid", segs=14, tube_segs=4)
    core.finalize(orb_part, mat_pal, col, seed=1203, jitter=0.018, shade_min=0.76)

    bones = [
        ("Root", None, (0.0, 0.0, 0.44), (0.0, 0.0, 0.68)),
        ("Body", "Root", (0.0, 0.0, 0.68), (0.0, -0.03, 1.22)),
        ("Head", "Body", (0.0, -0.04, 1.22), (0.0, -0.06, 1.56)),
        ("Tail1", "Root", (0.0, 0.14, 0.48), (0.02, 0.52, 0.28)),
        ("Tail2", "Tail1", (0.02, 0.52, 0.28), (0.08, 0.87, 0.92)),
        ("Arm.L", "Body", (0.20, -0.02, 1.11), (0.33, -0.24, 1.03)),
        ("OrbCore", "Arm.L", (0.33, -0.355, 1.105), (0.33, -0.355, 1.225)),
        ("OrbRing1", "Arm.L", (0.33, -0.355, 1.105), (0.33, -0.355, 1.225)),
        ("OrbRing2", "Arm.L", (0.33, -0.355, 1.105), (0.33, -0.355, 1.225)),
        ("Arm.R", "Body", (-0.20, -0.02, 1.11), (-0.24, -0.20, 0.89)),
        ("Leg.L", "Root", (0.115, 0.01, 0.50), (0.142, -0.04, 0.036)),
        ("Leg.R", "Root", (-0.115, 0.01, 0.50), (-0.142, -0.04, 0.036)),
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
                "orb_core": "OrbCore",
                "orb_ring1": "OrbRing1",
                "orb_ring2": "OrbRing2",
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
        pulse = math.sin(4 * math.pi * t)
        sc = 1.01 + 0.10 * pulse
        r_sc1 = 1.0 + 0.05 * c
        r_sc2 = 1.0 - 0.05 * c
        return (
            {
                "Body": [((1, 0, 0), 3 * s)],
                "Head": [((0, 0, 1), 4.5 * c)],
                "Arm.L": [((1, 0, 0), 3.5 * s)],
                "Arm.R": [((0, 1, 0), -4.5 * s)],
                "OrbCore": [((0, 0, 1), 180 * t)],
                "OrbRing1": [((0.35, 0.65, 0.67), 360 * t), ((1, 0, 0), 10 * s)],
                "OrbRing2": [((-0.45, 0.62, -0.64), -360 * t), ((0, 1, 0), 10 * c)],
                "Tail1": [((0, 0, 1), 12 * s)],
                "Tail2": [((0, 0, 1), 16 * s2)],
            },
            (0, 0, 0.012 * abs(s)),
            {
                "OrbCore": {"scale": (sc, sc, sc), "loc": (0.0, 0.0, 0.014 * s)},
                "OrbRing1": {"scale": (r_sc1, r_sc1, r_sc1), "loc": (0.0, 0.0, 0.010 * s)},
                "OrbRing2": {"scale": (r_sc2, r_sc2, r_sc2), "loc": (0.0, 0.0, 0.010 * s)},
            },
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        pulse = math.sin(4 * math.pi * t)
        sc = 1.01 + 0.10 * pulse
        return (
            {
                "Body": [((1, 0, 0), 9), ((0, 1, 0), 4.5 * s)],
                "Leg.L": [((1, 0, 0), 26 * s)],
                "Leg.R": [((1, 0, 0), -26 * s)],
                "Arm.L": [((1, 0, 0), -8 * s)],
                "Arm.R": [((1, 0, 0), 20 * s)],
                "OrbCore": [((0, 0, 1), 180 * t)],
                "OrbRing1": [((0.35, 0.65, 0.67), 360 * t)],
                "OrbRing2": [((-0.45, 0.62, -0.64), -360 * t)],
                "Tail1": [((0, 0, 1), 15 * s)],
                "Tail2": [((0, 0, 1), -16 * c)],
            },
            (0, 0, 0.026 * abs(s)),
            {
                "OrbCore": {"scale": (sc, sc, sc), "loc": (0.0, 0.0, 0.012 * s)},
            },
        )

    def attack(t):
        # Anticipation telekinetic orb-charge pull-back -> blast thrust & tail whip -> recovery
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            sc = 1.0 + 0.22 * w
            return (
                {
                    "Body": [((1, 0, 0), -12 * w)],
                    "Head": [((1, 0, 0), 6 * w)],
                    "Arm.L": [((1, 0, 0), 22 * w), ((0, 1, 0), -16 * w)],
                    "Arm.R": [((1, 0, 0), -14 * w)],
                    "OrbCore": [((0, 0, 1), 360 * t)],
                    "OrbRing1": [((0.35, 0.65, 0.67), 720 * t)],
                    "OrbRing2": [((-0.45, 0.62, -0.64), -720 * t)],
                    "Tail1": [((0, 0, 1), -16 * w)],
                },
                (0, 0.06 * w, 0.03 * w),
                {
                    "OrbCore": {"scale": (sc, sc, sc), "loc": (0.0, 0.0, 0.020 * w)},
                    "OrbRing1": {"scale": (1.0 + 0.14 * w, 1.0 + 0.14 * w, 1.0 + 0.14 * w)},
                    "OrbRing2": {"scale": (1.0 + 0.16 * w, 1.0 + 0.16 * w, 1.0 + 0.16 * w)},
                },
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        sc = 1.0 + 0.28 * p + 0.22 * blend
        r_sc = 1.0 + 0.22 * p + 0.14 * blend
        return (
            {
                "Body": [((1, 0, 0), -12 * blend + 22 * p)],
                "Head": [((1, 0, 0), 6 * blend - 12 * p)],
                "Arm.L": [((1, 0, 0), 22 * blend - 46 * p)],
                "Arm.R": [((1, 0, 0), -14 * blend + 24 * p)],
                "OrbCore": [((0, 0, 1), 360 * t)],
                "OrbRing1": [((0.35, 0.65, 0.67), 720 * t)],
                "OrbRing2": [((-0.45, 0.62, -0.64), -720 * t)],
                "Tail1": [((0, 0, 1), -16 * blend + 24 * p), ((1, 0, 0), -16 * p)],
                "Tail2": [((1, 0, 0), -20 * p)],
            },
            (0, -0.22 * p + 0.06 * blend, 0.08 * p + 0.03 * blend),
            {
                "OrbCore": {"scale": (sc, sc, sc), "loc": (0.0, -0.04 * p, 0.020 * blend)},
                "OrbRing1": {"scale": (r_sc, r_sc, r_sc)},
                "OrbRing2": {"scale": (r_sc, r_sc, r_sc)},
            },
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        sc = 1.0 - 0.18 * p
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((1, 0, 0), -10 * p), ((0, 0, 1), 10 * sh)],
                "Arm.L": [((0, 1, 0), 22 * p)],
                "Arm.R": [((0, 1, 0), -22 * p)],
                "OrbRing1": [((0, 1, 0), 22 * sh)],
                "OrbRing2": [((1, 0, 0), -22 * sh)],
            },
            (0, 0.14 * p, 0.02 * p),
            {
                "OrbCore": {"scale": (sc, sc, sc)},
            },
        )

    bake_and_finish(
        "omnijoe",
        col,
        arm,
        [("Idle", 2.6, idle), ("Walk", 0.85, walk), ("Attack", 0.95, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.86,
        ortho_scale=2.05,
        face_target=head_c,
        face_ortho=0.50,
    )


# ======================================================================================
# 13. NIDOJOE (Poison) — #033 Nidorino + Joe's face quadruped
# ======================================================================================
def build_nidojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "nido": "#a978b8",
        "nido_dk": "#7b4e8d",
        "nido_hi": "#c59cd4",
        "ear_in": "#3b998e",
        "horn": "#f5f0dc",
        "horn_dk": "#d4c8a6",
    }
    tags = ["root", "body", "head", "tail", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.25, 0.56)
    head_s = (0.84, 0.80, 0.80)
    col, mat_pal, body = setup_creature("nidojoe", "Nidojoe", pal, tags, head_c=head_c, head_s=head_s, seed=1301, cowl_main="nido", cowl_accent="nido_dk", cowl_extra=0.020)

    # Glossy ivory forehead horn + flared notched Nidorino ears with inner teal panels + nape spike
    body.tag = "head"
    body.cone((0.0, -0.270, 0.722), (0.0, -0.330, 0.780), 0.044, "horn_dk", segs=6, r_tip=0.036)
    body.cone((0.0, -0.315, 0.765), (0.0, -0.555, 1.005), 0.038, "horn", segs=6)
    for side in (1, -1):
        body.sphere((0.105 * side, -0.15, 0.68), 0.044, 0.042, 0.044, "nido", segs=8, rings=5)
        ear_pts = [
            Vector((0.095 * side, -0.16, 0.68)),
            Vector((0.265 * side, -0.12, 0.82)),
            Vector((0.365 * side, -0.02, 0.99)),
            Vector((0.325 * side, 0.01, 1.01)),
            Vector((0.375 * side, 0.04, 1.11)),
            Vector((0.245 * side, 0.01, 1.03)),
            Vector((0.155 * side, -0.05, 0.91)),
        ]
        body.bevel_plate(ear_pts, Vector((0.010 * side, 0.038, -0.010)), "nido", "nido_dk", pal_rim="nido_dk", bevel=0.18)
        ear_mid = sum(ear_pts, Vector()) / len(ear_pts)
        in_pts = [p.lerp(ear_mid, 0.25) + Vector((0.0, -0.012, 0.0)) for p in ear_pts]
        body.bevel_plate(in_pts, Vector((0.0, 0.022, 0.0)), "ear_in", "nido_dk", pal_rim="nido", bevel=0.16)
        body.limb(
            [
                ((0.155 * side, -0.11, 0.79), 0.014, 0.010),
                ((0.225 * side, -0.08, 0.88), 0.012, 0.009),
                ((0.29 * side, -0.01, 0.99), 0.008, 0.006),
            ],
            "ear_in",
            segs=5,
            cap_end="ear_in",
            smooth_path=False,
        )
    body.cone((0.0, -0.13, 0.70), (0.0, -0.02, 0.89), 0.048, "nido_dk", segs=6)

    # Stout muscular spotted purple quadruped torso + thick continuous neck blend + dorsal poison spines
    body.tag = "body"
    body.sphere((0.0, -0.14, 0.48), 0.168, 0.152, 0.152, "nido", segs=10, rings=5)
    body.limb(
        [
            ((0.0, 0.02, 0.42), 0.19, 0.18),
            ((0.0, -0.12, 0.47), 0.165, 0.155),
            ((0.0, -0.22, 0.52), 0.135, 0.125),
        ],
        "nido",
        segs=10,
        cap_start="nido",
        cap_end="nido",
    )
    torso_sec = core.Sec(
        [
            (0.18, 0.14, 0.18, 0.22, 0.22),
            (0.28, 0.14, 0.25, 0.31, 0.31),
            (0.39, 0.13, 0.26, 0.33, 0.33),
            (0.50, 0.12, 0.22, 0.28, 0.28),
            (0.57, 0.10, 0.15, 0.20, 0.20),
            (0.61, 0.09, 0.08, 0.12, 0.12),
        ],
        pf=0.92,
        pb=0.98,
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda k, i: "nido_hi" if (k <= 2 and i in (0, 1, 10, 11)) else ("nido_dk" if i in (5, 6) else "nido"),
        cap_start="nido_dk",
        cap_end="nido",
    )
    body.sphere((0.0, -0.08, 0.42), 0.165, 0.145, 0.145, "nido_hi", segs=10, rings=5)
    for base, tip, r, pkey in (
        ((0.0, -0.04, 0.55), (0.0, 0.06, 0.78), 0.064, "nido_dk"),
        ((0.0, 0.07, 0.57), (0.0, 0.21, 0.80), 0.068, "nido_hi"),
        ((0.0, 0.20, 0.55), (0.0, 0.34, 0.75), 0.062, "nido_dk"),
        ((0.0, 0.31, 0.49), (0.0, 0.45, 0.66), 0.054, "nido_hi"),
        ((0.0, 0.39, 0.42), (0.0, 0.52, 0.54), 0.044, "nido_dk"),
        ((0.0, 0.45, 0.35), (0.0, 0.57, 0.43), 0.034, "nido_hi"),
    ):
        body.cone(base, tip, r, pkey, segs=6)
    for ox, oy, oz, rx, ry, rz in (
        (0.22, 0.06, 0.41, 0.056, 0.062, 0.044),
        (-0.22, 0.14, 0.40, 0.056, 0.064, 0.044),
        (0.20, 0.28, 0.37, 0.052, 0.058, 0.042),
        (-0.19, 0.31, 0.36, 0.050, 0.056, 0.040),
        (0.17, -0.05, 0.39, 0.048, 0.054, 0.038),
        (-0.18, -0.02, 0.39, 0.048, 0.054, 0.038),
    ):
        body.sphere((ox, oy, oz), rx, ry, rz, "nido_dk", segs=8, rings=4)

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
        smooth_path=False,
    )

    # Four sturdy bent quadruped legs grounded cleanly at Z=0 with sculpted arched paws & 3 ivory claws
    for tag, lx, ly in (("leg_fl", 0.17, -0.06), ("leg_fr", -0.17, -0.06), ("leg_bl", 0.18, 0.30), ("leg_br", -0.18, 0.30)):
        add_quad_leg(body, tag, lx, ly, 0.36, 0.088, 0.076, "nido_dk", "horn")

    core.finalize(body, mat_pal, col, seed=1302, jitter=0.030, shade_min=0.72)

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
                "Body": [((1, 0, 0), 6.5 * s), ((0, 1, 0), 3.5 * c)],
                "Head": [((1, 0, 0), -8 * s), ((0, 0, 1), 9 * c)],
                "Tail": [((0, 0, 1), 20 * s), ((1, 0, 0), 6 * c)],
                "LegFL": [((1, 0, 0), 8 * s), ((0, 1, 0), 4 * c)],
                "LegFR": [((1, 0, 0), -8 * s), ((0, 1, 0), -4 * c)],
            },
            (0, 0, 0.018 * abs(s)),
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
                    "Body": [((1, 0, 0), -14 * w)],
                    "Head": [((1, 0, 0), -12 * w)],
                    "Tail": [((1, 0, 0), -16 * w)],
                    "LegFL": [((1, 0, 0), -22 * w)],
                    "LegFR": [((1, 0, 0), -22 * w)],
                    "LegBL": [((1, 0, 0), 12 * w)],
                    "LegBR": [((1, 0, 0), 12 * w)],
                },
                (0, 0.08 * w, 0.015 * w),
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
            (0, -0.26 * s + 0.08 * blend, 0.045 * s + 0.015 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((1, 0, 0), -14 * p), ((0, 0, 1), 10 * sh)],
                "Tail": [((1, 0, 0), -16 * p)],
                "LegFL": [((1, 0, 0), -12 * p)],
                "LegFR": [((1, 0, 0), -12 * p)],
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
        face_ortho=0.48,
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
