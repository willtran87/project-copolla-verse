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
    _curved_belly_rings,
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


def setup_sculpted_creature(
    cid: str,
    title: str,
    pal: dict[str, str],
    tags: list[str],
    head_c: tuple[float, float, float],
    head_r: tuple[float, float, float],
    seed: int,
    pal_main: str,
    pal_rim: str | None = None,
    face_scale: tuple[float, float] = (1.14, 1.06),
    rim_width: float = 0.010,
    protrude: float = 0.005,
    mat_kind: str = "body",
    head_tag: str = "head",
    segs: int = 14,
    rings: int = 8,
):
    """Initialize Blender scene, PBR materials, and a Pokémon-shaped cranium with flush Joe face."""
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials(f"Mat_{title}")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, f"Mat_{title}_Face")

    body = core.Part(f"{title}_Body")
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        f"{title}_Head",
        head_c,
        head_r,
        pal_main=pal_main,
        pal_rim=pal_rim if pal_rim is not None else pal_main,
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


def _face_bounds(
    head_c: tuple[float, float, float],
    head_r: tuple[float, float, float],
    face_scale: tuple[float, float],
) -> tuple[float, float, float, float, float, float, float, float]:
    """Return (cx, cy, cz, rx, ry, rz, span_x, span_z) matching joe_face.build_flush_face_plate."""
    cx, cy, cz = float(head_c[0]), float(head_c[1]), float(head_c[2])
    rx, ry, rz = max(1e-4, float(head_r[0])), max(1e-4, float(head_r[1])), max(1e-4, float(head_r[2]))
    max_u = min(math.radians(54.0), math.radians(42.0) * max(0.15, float(face_scale[0])))
    max_v = min(math.radians(54.0), math.radians(44.0) * max(0.15, float(face_scale[1])))
    return cx, cy, cz, rx, ry, rz, rx * math.sin(max_u), rz * math.sin(max_v)


def _add_sculpted_brow(
    body: core.Part,
    head_c: tuple[float, float, float],
    head_r: tuple[float, float, float],
    face_scale: tuple[float, float],
    pal: str,
    arch_z: float = 0.018,
    ridge_r: float = 0.026,
    fwd: float = 0.020,
    dip: float = 0.012,
    flare_x: float = 1.00,
    tag: str = "head",
):
    """Sculpt expressive Pokémon brow contours strictly above Joe's eyebrows with clean forehead blend."""
    cx, cy, cz, rx, ry, rz, sx, sz = _face_bounds(head_c, head_r, face_scale)
    prev_tag = body.tag
    body.tag = tag

    def surf_y(dx: float, dz: float, extra_fwd: float) -> float:
        q = (dx / rx) ** 2 + (dz / rz) ** 2
        return cy - ry * math.sqrt(max(0.04, 1.0 - min(0.96, q))) - extra_fwd

    # Smooth forehead bridge covering the top skin margin above the brow arch
    body.sphere(
        (cx, cy - ry * 0.28, cz + sz * 0.88),
        sx * 0.86,
        ry * 0.70,
        sz * 0.30,
        pal,
        segs=12,
        rings=5,
    )

    dz_mid = sz * 0.55 + arch_z * 0.3 - dip
    dz_peak = sz * 0.63 + arch_z * 0.5
    dz_temple = sz * 0.32
    for side in (1, -1):
        dx_pk = sx * 0.54 * side
        dx_fl = sx * flare_x * side
        dx_tp = sx * (flare_x * 0.94) * side
        body.limb(
            [
                ((cx, surf_y(0.0, dz_mid, fwd * 0.32), cz + dz_mid), ridge_r * 0.72, ridge_r * 0.64),
                ((cx + dx_pk, surf_y(dx_pk, dz_peak, fwd * 0.50), cz + dz_peak), ridge_r * 0.92, ridge_r * 0.84),
                ((cx + dx_fl, surf_y(dx_fl, dz_peak - 0.010, fwd * 0.38), cz + dz_peak - 0.010), ridge_r * 0.82, ridge_r * 0.76),
                ((cx + dx_tp, cy + ry * 0.06, cz + dz_temple), ridge_r * 0.62, ridge_r * 0.62),
            ],
            pal,
            segs=7,
            cap_start=pal,
            cap_end=pal,
            smooth_path=True,
        )
    body.tag = prev_tag


def _add_lower_snout(
    body: core.Part,
    head_c: tuple[float, float, float],
    head_r: tuple[float, float, float],
    face_scale: tuple[float, float],
    pal_top: str,
    pal_bot: str | None = None,
    proj: float = 0.064,
    width_s: float = 0.74,
    depth_z: float = 0.048,
    nostril_pal: str | None = None,
    tag: str = "head",
    back_w_s: float = 0.84,
    back_z_lift: float = 0.0,
    back_y_off: float = -0.06,
):
    """Sculpt a full, smoothly sloped Pokémon muzzle/jaw strictly below Joe's smile & chin line."""
    cx, cy, cz, rx, ry, rz, sx, sz = _face_bounds(head_c, head_r, face_scale)
    prev_tag = body.tag
    body.tag = tag
    eff_proj = proj * 0.45
    z_top = cz - sz * 0.92
    z_mid = z_top - depth_z * 0.42
    z_tip = z_top - depth_z * 0.62
    y_back = cy + ry * back_y_off
    y_front = cy - ry * 0.86 - eff_proj
    w_back = rx * back_w_s
    w_mid = sx * (width_s * 1.06)
    w_tip = sx * (width_s * 0.62)
    pal_b = pal_bot or pal_top

    stations = [
        ((cx, y_back, z_mid - depth_z * 0.25 + back_z_lift), w_back, depth_z * 1.15),
        ((cx, cy - ry * 0.50, z_mid - depth_z * 0.14), w_mid, depth_z * 1.05),
        ((cx, cy - ry * 0.78 - eff_proj * 0.45, z_tip), w_tip * 1.18, depth_z * 0.82),
        ((cx, y_front, z_tip - depth_z * 0.16), w_tip, depth_z * 0.58),
    ]
    rings = []
    u = Vector((1.0, 0.0, 0.0))
    v_z = Vector((0.0, 0.0, 1.0))
    for p, wx, hz in stations:
        pv = Vector(p)
        ring = []
        for i in range(10):
            th = -math.pi * 0.5 + 2.0 * math.pi * i / 10
            ring.append(pv + u * (wx * math.cos(th)) + v_z * (hz * math.sin(th)))
        rings.append(ring)
    body.loft(
        rings,
        lambda _k, i: pal_b if i in (0, 9) else pal_top,
        cap_start=pal_b,
        cap_end=pal_top,
    )
    if nostril_pal:
        for side in (1, -1):
            body.sphere(
                (cx + w_tip * 0.52 * side, y_front + eff_proj * 0.22, z_tip + depth_z * 0.22),
                0.013,
                0.015,
                0.011,
                nostril_pal,
                segs=6,
                rings=4,
            )
    body.tag = prev_tag


def _loft_curved_neck(
    body: core.Part,
    stations: list[tuple[tuple[float, float, float], float, float]],
    pal_front: str,
    pal_back: str,
    front_indices: tuple[int, ...] = (0, 1, 10, 11),
    segs: int = 12,
    cap_start: str | None = None,
    cap_end: str | None = None,
):
    """Loft a smooth symmetry-plane curved neck along (pos, rx, ry) stations with front throat color."""
    pts = [Vector(p) for p, _, _ in stations]
    rings = []
    n = len(pts)
    u = Vector((1.0, 0.0, 0.0))
    for k, (p, rx, ry) in enumerate(zip(pts, (s[1] for s in stations), (s[2] for s in stations))):
        if k == 0:
            tan = (pts[1] - pts[0]).normalized()
        elif k == n - 1:
            tan = (pts[-1] - pts[-2]).normalized()
        else:
            tan = (pts[k + 1] - pts[k - 1]).normalized()
        v = tan.cross(u).normalized()
        ring = []
        for i in range(segs):
            th = -math.pi * 0.5 + 2.0 * math.pi * i / segs
            ring.append(p + u * (rx * math.cos(th)) + v * (ry * math.sin(th)))
        rings.append(ring)
    body.loft(
        rings,
        lambda _k, i: pal_front if i in front_indices else pal_back,
        cap_start=cap_start or pal_back,
        cap_end=cap_end or pal_back,
    )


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


def add_arched_dragon_wing(
    body: core.Part,
    side: int,
    tag: str,
    shoulder: tuple[float, float, float],
    elbow: tuple[float, float, float],
    wrist: tuple[float, float, float],
    tip: tuple[float, float, float],
    trail_pts: list[tuple[float, float, float]],
    pal_strut: str,
    pal_mem: str,
    pal_mem_back: str | None = None,
    pal_claw: str | None = None,
    thick: float = 0.018,
    spar_r: float = 0.036,
    camber: float = 0.042,
):
    """Build a 3D cambered, dynamically arched dragon wing with curved leading spar, finger ribs & scalloped membrane."""
    body.tag = tag
    pal_back = pal_mem_back or pal_mem
    s_v = Vector((shoulder[0] * side, shoulder[1], shoulder[2]))
    e_v = Vector((elbow[0] * side, elbow[1], elbow[2]))
    w_v = Vector((wrist[0] * side, wrist[1], wrist[2]))
    t_v = Vector((tip[0] * side, tip[1], tip[2]))
    tr_vs = [Vector((px * side, py, pz)) for px, py, pz in trail_pts]
    assert len(tr_vs) == 5, "trail_pts must provide 5 trailing stations from inner root to outer scallop"

    # Blended shoulder cap + smoothly curved leading-edge wing arm & co-aligned manifold membrane
    body.sphere(s_v, spar_r * 1.25, spar_r * 1.22, spar_r * 1.18, pal_strut, segs=8, rings=5)

    # 5 primary leading stations corresponding to even span indices 0, 2, 4, 6, 8
    lead_stations = [
        s_v,
        s_v.lerp(e_v, 0.56),
        e_v,
        w_v,
        t_v,
    ]
    trail_stations = [
        tr_vs[0],
        tr_vs[1],
        tr_vs[2],
        tr_vs[3],
        tr_vs[4],
    ]

    def _poly_at(pts_list, u):
        f = u * (len(pts_list) - 1)
        i0 = min(int(f), len(pts_list) - 2)
        return pts_list[i0].lerp(pts_list[i0 + 1], f - i0)

    n_span = 9
    lps = []
    mps = []
    tps = []
    outer_rows = []
    inner_rows = []
    for k in range(n_span):
        u = k / (n_span - 1)
        lp = _poly_at(lead_stations, u)
        tp = _poly_at(trail_stations, u)
        if k % 2 == 1 and k < n_span - 1:
            tp = tp.lerp(lp, 0.24)  # scallop notch between finger ribs
        arch = math.sin(u * math.pi) * camber + camber * 0.20
        mp = lp.lerp(tp, 0.48) + Vector((0.0, -0.012, arch))
        if k == n_span - 1 and (lp - tp).length < 0.03:
            tp = lp + Vector((-0.025 * side, 0.025, -0.045))
            mp = lp.lerp(tp, 0.5) + Vector((0.0, -0.008, 0.012))
        lps.append(lp)
        mps.append(mp)
        tps.append(tp)
        chord = (tp - lp).normalized()
        span = (w_v - s_v).normalized()
        nrm = span.cross(chord).normalized()
        if nrm.y > 0:
            nrm = -nrm
        off = nrm * (thick * 0.5)
        outer_rows.append([lp + off, mp + off, tp + off])
        inner_rows.append([lp - off, mp - off, tp - off])

    # Leading spar follows exact lps[0..8] so spar & membrane leading edge align with 0 clipping
    spar_radii = []
    for k, lp in enumerate(lps):
        u = k / (n_span - 1)
        r = spar_r * (1.0 - 0.64 * (u ** 1.15))
        spar_radii.append((lp, r, r * 0.94))
    body.limb(
        spar_radii,
        pal_strut,
        segs=7,
        cap_start=pal_strut,
        cap_end=pal_strut,
        smooth_path=False,
    )

    # Wing-thumb horn/claw at high arched elbow + wrist knuckle ridge
    thumb_base = e_v + Vector((0.010 * side, -0.020, 0.036))
    thumb_tip = e_v + Vector((0.034 * side, -0.076, 0.104))
    body.cone(e_v, thumb_base, spar_r * 0.58, pal_strut, segs=6, r_tip=spar_r * 0.42)
    body.cone(thumb_base, thumb_tip, spar_r * 0.42, pal_claw or pal_strut, segs=5)
    body.sphere(e_v, spar_r * 0.92, spar_r * 0.88, spar_r * 0.88, pal_strut, segs=7, rings=4)
    body.sphere(w_v, spar_r * 0.74, spar_r * 0.70, spar_r * 0.70, pal_strut, segs=7, rings=4)

    # 4 finger ribs directly on even span stations k=2, 4, 6, 8 along exact [lp, mp, tp] centerlines,
    # sized strictly larger than thick*0.5 so every rib sits cleanly proud on both sides of membrane
    r_start = max(spar_r * 0.50, thick * 0.92)
    r_mid = max(spar_r * 0.40, thick * 0.84)
    r_end = max(spar_r * 0.28, thick * 0.72)
    for k in (2, 4, 6, 8):
        body.limb(
            [(lps[k], r_start, r_start), (mps[k], r_mid, r_mid), (tps[k], r_end, r_end)],
            pal_strut,
            segs=6,
            cap_end=pal_strut,
            smooth_path=False,
        )

    body.shell(outer_rows, inner_rows, pal_mem, pal_back, pal_rim=pal_strut)


def add_cupped_petal(
    part: core.Part,
    base: Vector,
    mid: Vector,
    tip: Vector,
    width_base: float,
    width_mid: float,
    thick: float,
    pal_top: str,
    pal_bot: str,
    spot_pal: str | None = None,
    up_hint: Vector = Vector((0, 0, 1)),
):
    """Build a broad, cupped low-poly Rafflesia petal with notched tip and optional cream spots."""
    b, m, t = Vector(base), Vector(mid), Vector(tip)
    ctrl = m * 2.0 - (b + t) * 0.5
    s_vals = (0.0, 0.25, 0.52, 0.78, 1.0)
    pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in s_vals]
    widths = [width_base, width_mid * 0.78, width_mid, width_mid * 0.88, width_mid * 0.42]
    rings = []
    for i, p in enumerate(pts):
        tan = pts[min(i + 1, 4)] - pts[max(i - 1, 0)]
        u, v = core.ortho_frame(tan, up_hint)
        hw = widths[i] * 0.5
        ht = thick * (0.55 if i == 4 else 0.90 - i * 0.08) * 0.5
        cup = widths[i] * 0.09
        rings.append(
            [
                p + u * hw + v * (cup - ht * 0.2),
                p + u * (hw * 0.45) + v * (ht * 0.65),
                p + v * (ht * 0.95),
                p - u * (hw * 0.45) + v * (ht * 0.65),
                p - u * hw + v * (cup - ht * 0.2),
                p - v * (ht * 0.75),
            ]
        )
    vr = part.loft(rings, lambda _k, idx: pal_top if idx in (0, 1, 2, 3) else pal_bot, cap_start=pal_bot)
    tan_end = (t - pts[-2]).normalized() if (t - pts[-2]).length > 1e-5 else (t - b).normalized()
    part.fan(vr[-1], t + tan_end * (width_mid * 0.06), pal_top)
    if spot_pal:
        # Raised cream Rafflesia spots nestled cleanly on the top petal surface
        for frac, u_off, r_sp in ((0.44, 0.0, 0.036), (0.68, 0.24, 0.024), (0.64, -0.22, 0.022)):
            p_sp = b * ((1.0 - frac) ** 2) + ctrl * (2.0 * (1.0 - frac) * frac) + t * (frac * frac)
            tan = (t - b).normalized()
            u, v = core.ortho_frame(tan, up_hint)
            sp_c = p_sp + u * (width_mid * u_off) + v * (thick * 0.34)
            part.sphere(sp_c, r_sp, r_sp, r_sp * 0.42, spot_pal, segs=6, rings=4)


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
    pal_base: str | None = None,
):
    """Build a crisp angled Raichu ear blade with dark-brown outer rim & bold curled yellow scroll tip."""
    rx0, ry0, rz0 = root
    body.sphere((rx0, ry0, rz0), 0.046, 0.042, 0.042, pal_base or pal_outer, segs=8, rings=5)
    body.limb(
        [
            ((rx0, ry0, rz0), 0.036, 0.032),
            ((rx0 + 0.058 * side, ry0 + 0.004, rz0 + 0.062), 0.032, 0.025),
        ],
        pal_outer,
        segs=7,
        cap_start=pal_base or pal_outer,
        cap_end=pal_outer,
        smooth_path=False,
    )
    outer_pts = [
        Vector((rx0 + 0.020 * side, ry0 - 0.008, rz0 + 0.015)),
        Vector((rx0 + 0.138 * side, ry0 - 0.002, rz0 + 0.095)),
        Vector((rx0 + 0.242 * side, ry0 + 0.018, rz0 + 0.280)),
        Vector((rx0 + 0.112 * side, ry0 + 0.014, rz0 + 0.232)),
        Vector((rx0 + 0.032 * side, ry0 + 0.006, rz0 + 0.102)),
    ]
    body.bevel_plate(outer_pts, Vector((0.0, 0.036, -0.008)), pal_outer, pal_outer, pal_rim=pal_outer, bevel=0.18)
    inner_pts = [
        Vector((rx0 + 0.048 * side, ry0 - 0.018, rz0 + 0.054)),
        Vector((rx0 + 0.130 * side, ry0 - 0.014, rz0 + 0.118)),
        Vector((rx0 + 0.182 * side, ry0 - 0.004, rz0 + 0.232)),
        Vector((rx0 + 0.096 * side, ry0 - 0.010, rz0 + 0.192)),
    ]
    body.bevel_plate(inner_pts, Vector((0.0, 0.022, 0.0)), pal_inner, pal_outer, pal_rim=pal_outer, bevel=0.15)
    # Signature Raichu coiled dark-and-gold ear-scroll tip
    body.limb(
        [
            ((rx0 + 0.182 * side, ry0 + 0.004, rz0 + 0.235), 0.025, 0.020),
            ((rx0 + 0.125 * side, ry0 - 0.012, rz0 + 0.268), 0.022, 0.018),
            ((rx0 + 0.068 * side, ry0 - 0.018, rz0 + 0.240), 0.020, 0.016),
            ((rx0 + 0.046 * side, ry0 - 0.022, rz0 + 0.194), 0.017, 0.014),
            ((rx0 + 0.076 * side, ry0 - 0.024, rz0 + 0.164), 0.013, 0.012),
        ],
        pal_inner,
        segs=7,
        cap_start=pal_outer,
        cap_end=pal_inner,
        smooth_path=True,
    )
    body.sphere((rx0 + 0.076 * side, ry0 - 0.024, rz0 + 0.164), 0.017, 0.015, 0.017, pal_inner, segs=6, rings=4)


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
    """Build a gleaming bent metallic silver spoon with dished 3D oval bowl held diagonally upward-forward."""
    hx, hy, hz = hand_pos
    bot_p = Vector((hx + 0.006 * side, hy + 0.028, hz - 0.130))
    grip_p = Vector((hx, hy, hz))
    bend_p = Vector((hx + 0.010 * side, hy - 0.030, hz + 0.105))
    neck_p = Vector((hx + 0.022 * side, hy - 0.064, hz + 0.188))
    bowl_base = Vector((hx + 0.028 * side, hy - 0.078, hz + 0.222))
    body.limb(
        [(bot_p, 0.012, 0.010), (grip_p, 0.013, 0.011), (bend_p, 0.011, 0.009), (neck_p, 0.010, 0.008), (bowl_base, 0.016, 0.010)],
        pal_silver,
        segs=7,
        cap_start=pal_shade,
        cap_end=pal_silver,
        smooth_path=True,
    )
    # Curved dished 3D silver spoon bowl (manifold shell with concave front dish & convex back)
    bowl_center = Vector((hx + 0.032 * side, hy - 0.094, hz + 0.308))
    u = Vector((0.95, 0.26 * side, 0.08 * side)).normalized()
    v = Vector((-0.08 * side, -0.24, 0.96)).normalized()
    n_f = u.cross(v).normalized()
    if n_f.y > 0:
        n_f = -n_f
    n_b = -n_f
    # Build 5-station curved spoon bowl along v (length) with 3 chord points across u (left, center-dish, right)
    rows_out = []
    rows_in = []
    specs = [(-0.086, 0.018, 0.004), (-0.044, 0.048, -0.014), (0.0, 0.056, -0.018), (0.046, 0.046, -0.012), (0.086, 0.018, 0.004)]
    for dv, hw, dish in specs:
        p_mid = bowl_center + v * dv
        l_pt = p_mid - u * hw + n_f * 0.004
        c_pt = p_mid + n_f * dish
        r_pt = p_mid + u * hw + n_f * 0.004
        rows_out.append([l_pt, c_pt, r_pt])
        rows_in.append([l_pt + n_b * 0.014, c_pt + n_b * 0.020, r_pt + n_b * 0.014])
    body.shell(rows_out, rows_in, pal_silver, pal_shade, pal_rim=pal_silver)


# ======================================================================================
# 1. BLAZOJOE (Fire) — ~1.42 m evolved Pyrojoe: draconic flame lizard with wings & horns
# ======================================================================================
def build_blazojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "crimson": "#eb7124",
        "orange": "#f5923e",
        "orange_dk": "#c24b14",
        "cream": "#f7e8bd",
        "cream_sh": "#dfca94",
        "wing_mem": "#18767e",
        "wing_mem_dk": "#0e4f56",
        "flame_out": "#e85418",
        "flame_mid": "#f79424",
        "flame_in": "#ffe24a",
        "horn": "#f5ecd8",
        "claw": "#f6f2e8",
        "mouth_dk": "#6e1c10",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail1", "tail2", "flame_a", "flame_b", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.33, 1.39)
    head_r = (0.192, 0.214, 0.164)
    face_s = (0.94, 0.88)
    col, mat_pal, body = setup_sculpted_creature(
        "blazojoe",
        "Blazojoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=101,
        pal_main="crimson",
        pal_rim="crimson",
        face_scale=face_s,
        rim_width=0.012,
        protrude=0.006,
        segs=18,
        rings=10,
    )

    # Sculpted roaring Charizard head: fierce angled dragon brow plates, deeply seated swept-back twin horns,
    # smooth cheeks, and tapered roaring orange snout with nostrils & tiny white fangs cleanly below Joe's chin
    body.tag = "head"
    hx, hy, hz = head_c
    # Sleek forehead cap sealing upper face rim + fierce beveled supraorbital brow ridges (zero white peek-through)
    body.sphere((hx, hy - 0.042, hz + 0.100), 0.132, 0.136, 0.056, "crimson", segs=12, rings=6)
    for side in (1, -1):
        brow_pts = [
            Vector((0.020 * side, hy - 0.148, hz + 0.094)),
            Vector((0.092 * side, hy - 0.126, hz + 0.110)),
            Vector((0.152 * side, hy - 0.056, hz + 0.090)),
            Vector((0.102 * side, hy - 0.072, hz + 0.076)),
            Vector((0.022 * side, hy - 0.124, hz + 0.080)),
        ]
        body.bevel_plate(brow_pts, Vector((0.0, 0.054, -0.026)), "orange", "orange_dk", "crimson", bevel=0.22)
        # Cheek/jaw contours & occipital skull fullness bridging into horns
        body.sphere((0.136 * side, hy + 0.020, hz - 0.048), 0.076, 0.082, 0.062, "crimson", segs=10, rings=6)
        body.sphere((0.078 * side, hy + 0.068, hz + 0.036), 0.068, 0.072, 0.062, "crimson", segs=10, rings=5)
        # Bold swept-back twin dragon horns deeply seated inside cranium (base_out == 0)
        body.limb(
            [
                ((0.064 * side, hy + 0.032, hz + 0.042), 0.062, 0.056),
                ((0.104 * side, hy + 0.145, hz + 0.118), 0.048, 0.044),
                ((0.144 * side, hy + 0.275, hz + 0.188), 0.034, 0.031),
                ((0.172 * side, hy + 0.405, hz + 0.242), 0.019, 0.017),
                ((0.186 * side, hy + 0.505, hz + 0.274), 0.007, 0.007),
            ],
            lambda k, i: "orange" if k >= 8 else ("orange_dk" if i in (0, 7, 8, 9) else "crimson"),
            segs=10,
            cap_start="crimson",
            cap_end="orange",
            smooth_path=True,
        )

    # Tapered roaring Charizard upper muzzle + open mouth crease + lower jaw + tiny white fangs strictly below chin
    # Joe's chin sits at hz - 0.103 = 1.287; keep all snout/fang vertices strictly <= 1.282
    snout_stations = [
        (-0.018, -0.130, 0.142, 0.022, 0.046),
        (-0.108, -0.140, 0.120, 0.024, 0.038),
        (-0.192, -0.152, 0.090, 0.022, 0.030),
        (-0.256, -0.162, 0.054, 0.014, 0.018),
    ]
    snout_rings = []
    for y_off, z_off, rx, rz_top, rz_bot in snout_stations:
        cy = hy + y_off
        cz = hz + z_off
        snout_rings.append(
            [
                Vector((0.0, cy, cz - rz_bot)),
                Vector((rx * 0.68, cy + 0.008, cz - rz_bot * 0.72)),
                Vector((rx, cy + 0.014, cz)),
                Vector((rx * 0.64, cy + 0.008, cz + rz_top)),
                Vector((0.0, cy, cz + rz_top)),
                Vector((-rx * 0.64, cy + 0.008, cz + rz_top)),
                Vector((-rx, cy + 0.014, cz)),
                Vector((-rx * 0.68, cy + 0.008, cz - rz_bot * 0.72)),
            ]
        )
    body.loft(
        snout_rings,
        lambda k, i: "mouth_dk" if (k >= 1 and i in (0, 1, 7)) else ("orange" if i in (3, 4, 5) else "crimson"),
        closed=True,
        cap_start="crimson",
        cap_end="orange",
    )
    # Sculpted roaring lower mandible seated back into throat/chin & angling cleanly open at tip
    jaw_rings = []
    for y_off, z_off, rx, rz in (
        (0.010, -0.162, 0.112, 0.028),
        (-0.070, -0.172, 0.096, 0.024),
        (-0.148, -0.184, 0.076, 0.020),
        (-0.214, -0.194, 0.050, 0.014),
    ):
        cy, cz = hy + y_off, hz + z_off
        jaw_rings.append(
            [
                Vector((0.0, cy, cz - rz)),
                Vector((rx * 0.72, cy + 0.006, cz - rz * 0.65)),
                Vector((rx, cy + 0.010, cz)),
                Vector((rx * 0.68, cy + 0.006, cz + rz * 0.65)),
                Vector((0.0, cy, cz + rz * 0.65)),
                Vector((-rx * 0.68, cy + 0.006, cz + rz * 0.65)),
                Vector((-rx, cy + 0.010, cz)),
                Vector((-rx * 0.72, cy + 0.006, cz - rz * 0.65)),
            ]
        )
    body.loft(
        jaw_rings,
        lambda _k, i: "mouth_dk" if i in (3, 4, 5) else ("cream" if i in (0, 1, 7) else "crimson"),
        closed=True,
        cap_start="crimson",
        cap_end="crimson",
    )
    # Seal inner mouth hinge so side view shows a dark roaring throat rather than background gap
    body.sphere((0.0, hy - 0.095, hz - 0.162), 0.076, 0.078, 0.026, "mouth_dk", segs=8, rings=4)
    prev_kind = body.mat_kind
    for side in (1, -1):
        # Crisp nostrils near snout tip
        body.sphere((0.032 * side, hy - 0.222, hz - 0.144), 0.012, 0.014, 0.010, "orange_dk", segs=6, rings=4)
        # Tiny gleaming white upper & lower fangs strictly below Joe's chin
        body.mat_kind = "gloss"
        body.cone(
            (0.056 * side, hy - 0.192, hz - 0.158),
            (0.058 * side, hy - 0.198, hz - 0.190),
            0.011,
            "claw",
            segs=5,
            r_tip=0.002,
        )
        body.cone(
            (0.040 * side, hy - 0.184, hz - 0.188),
            (0.042 * side, hy - 0.190, hz - 0.162),
            0.009,
            "claw",
            segs=5,
            r_tip=0.002,
        )
        body.mat_kind = prev_kind

    # Smooth plump pear-shaped Charizard torso (24-seg strictly L/R-symmetric _curved_belly_rings) + graceful S-arched neck
    body.tag = "body"
    torso_segs = 24
    torso_half_w = 4
    torso_sec = core.Sec(
        [
            (0.22, 0.04, 0.305, 0.278, 0.276),
            (0.32, 0.04, 0.372, 0.342, 0.324),
            (0.42, 0.03, 0.394, 0.358, 0.336),
            (0.52, 0.01, 0.356, 0.320, 0.304),
            (0.62, -0.01, 0.302, 0.270, 0.264),
            (0.72, -0.03, 0.244, 0.218, 0.220),
            (0.81, -0.04, 0.196, 0.176, 0.182),
            (0.88, -0.05, 0.166, 0.150, 0.156),
        ],
        pf=0.90,
        pb=1.0,
    )
    torso_spans = [
        (0.22, 0.72),
        (0.28, 0.88),
        (0.35, 1.00),
        (0.42, 1.04),
        (0.49, 1.00),
        (0.56, 0.92),
        (0.63, 0.82),
        (0.70, 0.72),
        (0.76, 0.64),
        (0.82, 0.56),
        (0.88, 0.48),
    ]
    rings = _curved_belly_rings(torso_sec, torso_spans, torso_segs, torso_half_w)
    belly_set = core.ring_front_set(torso_segs, torso_half_w)
    back_set = core.ring_back_set(torso_segs, 1)

    def blazo_torso_pal(k: int, i: int) -> str:
        if i in belly_set:
            return "cream_sh" if k == 0 else "cream"
        return "orange_dk" if i in back_set else "crimson"

    body.loft(rings, blazo_torso_pal, closed=True, cap_start="cream_sh", cap_end="crimson")

    neck_segs = 18
    neck_front = core.ring_front_set(neck_segs, 3)
    _loft_curved_neck(
        body,
        [
            ((0.0, -0.04, 0.82), 0.182, 0.168),
            ((0.0, -0.06, 0.89), 0.164, 0.152),
            ((0.0, -0.09, 0.98), 0.140, 0.132),
            ((0.0, -0.14, 1.08), 0.124, 0.118),
            ((0.0, -0.20, 1.18), 0.114, 0.110),
            ((0.0, -0.26, 1.28), 0.106, 0.104),
            ((0.0, -0.31, 1.36), 0.102, 0.100),
        ],
        pal_front="cream",
        pal_back="crimson",
        front_indices=tuple(sorted(neck_front)),
        segs=neck_segs,
        cap_start="crimson",
        cap_end="crimson",
    )

    # Grand soaring bat-dragon wings: proud 8-sided warm-orange wing spars over slim 0.0075m dark-teal inner membranes
    # + crisp wing-thumb claws + sweeping pointed outer wingtip & smooth concave scalloped bays (zero clipping!)
    def _add_charizard_wing(side: int, tag: str):
        body.tag = tag
        s_v = Vector((0.14 * side, 0.13, 0.87))
        e_v = Vector((0.48 * side, 0.20, 1.56))
        w_v = Vector((0.98 * side, 0.22, 1.46))
        t_v = Vector((1.34 * side, 0.15, 1.12))
        tr_vs = [
            Vector((0.15 * side, 0.19, 0.56)),
            Vector((0.46 * side, 0.26, 0.66)),
            Vector((0.82 * side, 0.26, 0.66)),
            Vector((1.12 * side, 0.22, 0.80)),
            t_v + Vector((-0.024 * side, 0.01, -0.045)),
        ]
        body.sphere(s_v, 0.072, 0.068, 0.066, "crimson", segs=8, rings=5)
        lead_st = [s_v, s_v.lerp(e_v, 0.56), e_v, w_v, t_v]
        n_sp = 13
        lps, mps, tps = [], [], []
        out_rows, in_rows = [], []
        # Membrane half-thickness = 0.0075m (thick_w = 0.015m) stays strictly inside all 8-sided spars (r >= 0.017m)
        thick_w, spar_r, camber_w = 0.015, 0.048, 0.072
        for k in range(n_sp):
            u = k / (n_sp - 1)
            f = u * 4.0
            i0 = min(int(f), 3)
            bay_u = f - i0
            lp = lead_st[i0].lerp(lead_st[i0 + 1], bay_u)
            tp = tr_vs[i0].lerp(tr_vs[i0 + 1], bay_u)
            if k < n_sp - 1:
                scallop = math.sin(bay_u * math.pi) * (0.20 if i0 < 3 else 0.12)
                tp = tp.lerp(lp, scallop)
            arch = math.sin(u * math.pi) * camber_w + camber_w * 0.20
            mp = lp.lerp(tp, 0.48) + Vector((0.0, -0.014, arch))
            lps.append(lp)
            mps.append(mp)
            tps.append(tp)
            chord = (tp - lp).normalized()
            span = (w_v - s_v).normalized()
            nrm = span.cross(chord).normalized()
            if nrm.y > 0:
                nrm = -nrm
            off = nrm * (thick_w * 0.5)
            out_rows.append([lp + off, mp + off, tp + off])
            in_rows.append([lp - off, mp - off, tp - off])
        spar_rads = [
            (
                lp,
                max(0.020, spar_r * (1.0 - 0.54 * ((k / (n_sp - 1)) ** 1.15))),
                max(0.019, spar_r * 0.94 * (1.0 - 0.54 * ((k / (n_sp - 1)) ** 1.15))),
            )
            for k, lp in enumerate(lps)
        ]
        body.limb(spar_rads, "crimson", segs=8, cap_start="crimson", cap_end="crimson", smooth_path=False)
        # Crisp wing-thumb digit + glossy ivory thumb claw
        thumb_b = e_v + Vector((0.010 * side, -0.024, 0.042))
        thumb_t = e_v + Vector((0.036 * side, -0.088, 0.126))
        body.cone(e_v, thumb_b, spar_r * 0.60, "crimson", segs=8, r_tip=spar_r * 0.44)
        body.mat_kind = "gloss"
        body.cone(thumb_b, thumb_t, spar_r * 0.44, "horn", segs=6, r_tip=0.003)
        body.mat_kind = None
        body.sphere(e_v, spar_r * 0.94, spar_r * 0.90, spar_r * 0.90, "crimson", segs=8, rings=4)
        body.sphere(w_v, spar_r * 0.78, spar_r * 0.74, spar_r * 0.74, "crimson", segs=8, rings=4)
        for k in (3, 6, 9):
            body.limb(
                [
                    (lps[k], 0.027, 0.027),
                    (mps[k], 0.021, 0.021),
                    (tps[k], 0.0175, 0.0175),
                ],
                "crimson",
                segs=8,
                cap_start="crimson",
                cap_end="crimson",
                smooth_path=False,
            )
        body.shell(out_rows, in_rows, "wing_mem", "wing_mem_dk", pal_rim="wing_mem_dk")

    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = "body"
        body.limb(
            [
                ((0.07 * side, 0.11, 0.78), 0.088, 0.080),
                ((0.14 * side, 0.13, 0.87), 0.072, 0.068),
            ],
            "crimson",
            segs=8,
            cap_start="crimson",
            cap_end="crimson",
            smooth_path=False,
        )
        _add_charizard_wing(side, tag)

    # Muscular combat-guard arms angled forward/outward with sculpted 3-clawed hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.172 * side, -0.022, 0.81), 0.084, 0.080, 0.078, "crimson", segs=10, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.168 * side, -0.022, 0.81), 0.078, 0.074),
                ((0.295 * side, -0.085, 0.71), 0.070, 0.066),
                ((0.275 * side, -0.255, 0.66), 0.058, 0.054),
            ],
            "crimson",
            segs=10,
            cap_start="crimson",
            cap_end="orange",
            smooth_path=True,
        )
        body.sculpted_claw_hand(
            wrist=(0.275 * side, -0.255, 0.66),
            forward=(-0.18 * side, -0.92, -0.28),
            up=(0.08 * side, 0.28, 0.95),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.054,
            pal_hand="orange",
            pal_claw="claw",
            fingers=3,
        )

    # Powerful angled muscular dragon haunches/thighs & stomping 3-clawed legs grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.205 * side, 0.022, 0.39), 0.180, 0.184, 0.168, "crimson", segs=10, rings=6)
        body.tag = tag
        body.limb(
            [
                ((0.212 * side, 0.020, 0.39), 0.168, 0.176),
                ((0.292 * side, -0.072, 0.25), 0.138, 0.146),
                ((0.272 * side, -0.044, 0.17), 0.112, 0.120),
                ((0.248 * side, 0.016, 0.10), 0.096, 0.104),
                ((0.246 * side, -0.012, 0.052), 0.086, 0.098),
            ],
            "crimson",
            segs=12,
            cap_start="crimson",
            cap_end="crimson",
            smooth_path=True,
        )
        _add_arched_paw(
            body,
            0.250 * side,
            -0.064,
            0.0,
            0.164,
            0.212,
            0.080,
            "crimson",
            pal_claw="claw",
            claw_count=3,
            claw_len=0.068,
            claw_r=0.021,
        )

    # Sweeping tapered 2-part warm-orange dragon tail with seamless flush cream underside + roaring multi-layered flame
    def _add_blazo_tail_seg(
        tag_name: str,
        pts_rads: list[tuple[tuple[float, float, float], float, float]],
        top_pal: str,
        cap_s: str,
        cap_e: str,
        segs_t: int = 14,
    ):
        body.tag = tag_name
        raw_pts = [Vector(item[0]) for item in pts_rads]
        raw_rads = [Vector((float(item[1]), float(item[2]), 0.0)) for item in pts_rads]
        sm_pts = core.catmull(raw_pts, samples=3)
        sm_rads = core.catmull(raw_rads, samples=3)
        sm_spec = [(p, max(1e-4, r.x), max(1e-4, r.y)) for p, r in zip(sm_pts, sm_rads)]
        rings_t = []
        m = len(sm_spec)
        under_set = core.ring_front_set(segs_t, 3)
        dorsal_set = core.ring_back_set(segs_t, 1)
        for idx, (p, rx, ry) in enumerate(sm_spec):
            if idx == 0:
                tan = (sm_spec[1][0] - p).normalized()
            elif idx == m - 1:
                tan = (p - sm_spec[m - 2][0]).normalized()
            else:
                tan = (sm_spec[idx + 1][0] - sm_spec[idx - 1][0]).normalized()
            u_ax, v_ax = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
            if v_ax.z < 0.0:
                v_ax = -v_ax
                u_ax = -u_ax
            rings_t.append(core.axis_ring(p, u_ax, v_ax, rx, ry, segs_t, start=-math.pi * 0.5))
        body.loft(
            rings_t,
            lambda _k, i: "cream" if i in under_set else ("orange_dk" if i in dorsal_set else top_pal),
            closed=True,
            cap_start=cap_s,
            cap_end=cap_e,
        )

    _add_blazo_tail_seg(
        "tail1",
        [
            ((0.0, 0.18, 0.35), 0.200, 0.194),
            ((0.12, 0.37, 0.30), 0.166, 0.160),
            ((0.28, 0.55, 0.31), 0.132, 0.128),
            ((0.44, 0.68, 0.38), 0.102, 0.098),
        ],
        "crimson",
        "cream_sh",
        "crimson",
        segs_t=14,
    )
    _add_blazo_tail_seg(
        "tail2",
        [
            ((0.44, 0.68, 0.38), 0.100, 0.096),
            ((0.55, 0.64, 0.51), 0.076, 0.074),
            ((0.60, 0.52, 0.69), 0.058, 0.056),
            ((0.57, 0.39, 0.89), 0.044, 0.044),
        ],
        "orange",
        "crimson",
        "flame_out",
        segs_t=14,
    )

    def _add_charizard_flame(base_v: Vector):
        """Vibrant roaring golden-orange-to-crimson teardrop flame solidly seated into tail tip."""
        prev_mat = body.mat_kind
        body.mat_kind = "emissive"
        bx, by, bz = base_v
        height, radius = 0.64, 0.22

        # Bright golden-yellow inner teardrop core
        body.tag = "flame_a"
        in_sec = core.Sec(
            [
                (bz - height * 0.06, by, radius * 0.28, radius * 0.28, radius * 0.28),
                (bz + height * 0.18, by - radius * 0.04, radius * 0.60, radius * 0.56, radius * 0.54),
                (bz + height * 0.45, by - radius * 0.01, radius * 0.48, radius * 0.44, radius * 0.44),
                (bz + height * 0.74, by + radius * 0.02, radius * 0.22, radius * 0.20, radius * 0.22),
            ]
        )
        in_rings = [[Vector((p.x + bx, p.y, p.z)) for p in in_sec.ring(z, 10)] for z in in_sec.z]
        in_vr = body.loft(
            in_rings,
            lambda k, _i: "flame_in" if k <= 1 else "flame_mid",
            closed=True,
            cap_start="flame_in",
        )
        body.fan(in_vr[-1], Vector((bx + radius * 0.02, by + radius * 0.04, bz + height * 0.92)), "flame_in")

        # Sculpted roaring orange-to-crimson outer body cupping the tail tip cleanly (no flat shelf)
        body.tag = "flame_b"
        outer_sec = core.Sec(
            [
                (bz - height * 0.09, by, radius * 0.28, radius * 0.28, radius * 0.28),
                (bz + height * 0.08, by + radius * 0.01, radius * 0.66, radius * 0.60, radius * 0.62),
                (bz + height * 0.26, by + radius * 0.03, radius * 0.86, radius * 0.74, radius * 0.80),
                (bz + height * 0.48, by + radius * 0.05, radius * 0.66, radius * 0.56, radius * 0.62),
                (bz + height * 0.72, by + radius * 0.06, radius * 0.36, radius * 0.30, radius * 0.36),
                (bz + height * 0.92, by + radius * 0.05, radius * 0.14, radius * 0.12, radius * 0.14),
            ]
        )
        out_rings = []
        for k, z in enumerate(outer_sec.z):
            ring = outer_sec.ring(z, 12)
            adj = []
            for p in ring:
                if p.y < by - radius * 0.12 and 1 <= k <= 4:
                    adj.append(Vector((p.x * 0.72 + bx, by - radius * 0.12, p.z)))
                else:
                    adj.append(Vector((p.x + bx, p.y, p.z)))
            out_rings.append(adj)
        out_vr = body.loft(
            out_rings,
            lambda k, i: "flame_in" if (k in (1, 2) and i in (11, 0)) else ("flame_mid" if k <= 2 else "flame_out"),
            closed=True,
            cap_start="flame_mid",
        )
        body.fan(out_vr[-1], Vector((bx - radius * 0.02, by + radius * 0.07, bz + height * 1.12)), "flame_out")

        # 6 dynamic roaring outer flame tongues flaring cleanly upward from the teardrop body
        for ang, h_mul, w_mul, twist, r_mul, p_top, p_bot, t_tag in (
            (0.0, 1.14, 0.52, 0.24, 0.34, "flame_in", "flame_mid", "flame_a"),
            (3.14, 1.06, 0.50, -0.22, 0.36, "flame_mid", "flame_out", "flame_b"),
            (1.05, 0.98, 0.46, 0.34, 0.40, "flame_mid", "flame_out", "flame_b"),
            (-1.05, 0.96, 0.46, -0.32, 0.40, "flame_mid", "flame_out", "flame_b"),
            (2.15, 0.86, 0.42, 0.36, 0.42, "flame_out", "flame_mid", "flame_b"),
            (-2.15, 0.84, 0.42, -0.36, 0.42, "flame_out", "flame_mid", "flame_b"),
        ):
            sx_a, cy_a = math.sin(ang), math.cos(ang)
            sx_m, cy_m = math.sin(ang + twist), math.cos(ang + twist)
            sx_t, cy_t = math.sin(ang + twist * 0.5), math.cos(ang + twist * 0.5)
            body.tag = t_tag
            _add_curved_blade(
                body,
                Vector((bx + sx_a * radius * r_mul, by + cy_a * radius * r_mul * 0.84, bz + height * 0.05)),
                Vector((bx + sx_m * radius * 0.88, by + cy_m * radius * 0.74 + radius * 0.10, bz + height * 0.48 * h_mul)),
                Vector((bx + sx_t * radius * 0.22, by + cy_t * radius * 0.18 + radius * 0.18, bz + height * h_mul)),
                radius * w_mul,
                radius * w_mul * 1.04,
                radius * 0.24,
                p_top,
                p_bot,
                up_hint=Vector((-sx_m, -cy_m, 0.24)),
            )
        body.mat_kind = prev_mat

    _add_charizard_flame(Vector((0.57, 0.39, 0.88)))

    core.finalize(body, mat_pal, col, seed=102, jitter=0.026, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.54)),
        ("Body", "Root", (0.0, 0.0, 0.54), (0.0, -0.10, 1.12)),
        ("Head", "Body", (0.0, -0.25, 1.28), (0.0, -0.32, 1.54)),
        ("Wing.L", "Body", (0.14, 0.13, 0.87), (1.24, 0.30, 1.48)),
        ("Wing.R", "Body", (-0.14, 0.13, 0.87), (-1.24, 0.30, 1.48)),
        ("Tail1", "Body", (0.0, 0.18, 0.35), (0.44, 0.68, 0.38)),
        ("Tail2", "Tail1", (0.44, 0.68, 0.38), (0.57, 0.39, 0.89)),
        ("FlameA", "Tail2", (0.57, 0.39, 0.88), (0.57, 0.39, 1.38)),
        ("FlameB", "Tail2", (0.57, 0.39, 0.88), (0.57, 0.39, 1.38)),
        ("Arm.L", "Body", (0.172, -0.022, 0.81), (0.275, -0.255, 0.66)),
        ("Arm.R", "Body", (-0.172, -0.022, 0.81), (-0.275, -0.255, 0.66)),
        ("Leg.L", "Root", (0.21, 0.02, 0.39), (0.250, -0.05, 0.05)),
        ("Leg.R", "Root", (-0.21, 0.02, 0.39), (-0.250, -0.05, 0.05)),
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
        target_z=0.84,
        ortho_scale=2.76,
        face_target=head_c,
        face_ortho=0.48,
    )


# ======================================================================================
# 2. FLORAJOE (Grass) — ~1.22 m evolved Bulbajoe: broad quadruped with blooming lotus
# ======================================================================================
def build_florajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "teal": "#3ea799",
        "teal_hi": "#62cab9",
        "teal_dk": "#217066",
        "spot": "#164d47",
        "ear_in": "#cc4c64",
        "trunk_bark": "#7a4726",
        "trunk_ring": "#583018",
        "leaf": "#1f8248",
        "leaf_hi": "#38ad62",
        "leaf_rib": "#68cf88",
        "leaf_dk": "#12522d",
        "lotus": "#d82938",
        "lotus_hi": "#ee4854",
        "lotus_dk": "#8c1420",
        "lotus_rim": "#b41d2b",
        "lotus_spot": "#faf1da",
        "spot_rim": "#e5d5b5",
        "gold": "#e8a824",
        "gold_hi": "#fad04e",
        "gold_dk": "#9c640e",
        "gold_pit": "#4a2806",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "bulb", "vine_l", "vine_r", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.45, 0.450)
    head_r = (0.252, 0.198, 0.164)
    face_s = (0.86, 0.80)
    col, mat_pal, body = setup_sculpted_creature(
        "florajoe",
        "Florajoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=201,
        pal_main="teal",
        pal_rim="teal",
        face_scale=face_s,
        rim_width=0.010,
        protrude=0.006,
        segs=16,
        rings=10,
    )

    def _contoured_wart(
        front_pts: list[Vector],
        ctr_pt: Vector,
        out_nrm: Vector,
        depth: float = 0.016,
        pal_top: str = "spot",
        pal_rim: str = "teal_dk",
    ):
        """Closed surface-hugging dark-teal wart patch embedded cleanly into curved toad skin."""
        n = len(front_pts)
        if n < 3:
            return
        nrm = out_nrm.normalized()
        avg_cross = Vector((0.0, 0.0, 0.0))
        for i in range(n):
            avg_cross += (front_pts[i] - ctr_pt).cross(front_pts[(i + 1) % n] - ctr_pt)
        pts_f = front_pts[::-1] if avg_cross.dot(nrm) < 0 else list(front_pts)
        pts_b = [p - nrm * depth for p in pts_f]
        ctr_b = ctr_pt - nrm * (depth * 1.15)
        vr_f = [body.vert(p) for p in pts_f]
        vr_b = [body.vert(p) for p in pts_b]
        vc_f = body.vert(ctr_pt)
        vc_b = body.vert(ctr_b)
        for i in range(n):
            j = (i + 1) % n
            body.face((vr_f[i], vr_f[j], vc_f), pal_top)
            body.face((vr_b[j], vr_b[i], vr_f[i], vr_f[j]), pal_rim)
            body.face((vr_b[j], vr_b[i], vc_b), pal_rim)

    def _add_palm_frond(base: Vector, peak: Vector, tip: Vector, width_mid: float, thick: float):
        """Sculpt a broad, gracefully arching ribbed tropical palm frond with crisp central midrib."""
        ctrl = peak * 2.0 - (base + tip) * 0.5
        s_vals = (0.0, 0.14, 0.30, 0.48, 0.66, 0.82, 0.93, 1.0)
        pts = [base * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + tip * (s * s) for s in s_vals]
        m = len(pts)
        rings = []
        for i, p in enumerate(pts):
            t = s_vals[i]
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            lat = Vector((0.0, 0.0, 1.0)).cross(tan)
            if lat.length < 1e-4:
                lat = Vector((1.0, 0.0, 0.0))
            lat.normalize()
            nrm = tan.cross(lat).normalized()
            if nrm.z < 0.0:
                nrm = -nrm
                lat = -lat
            prof = (math.sin(math.pi * min(1.0, t ** 0.72)) ** 0.56) * (1.0 - 0.12 * t)
            hw = max(0.010, width_mid * 0.5 * (0.34 * (1.0 - t) + 0.96 * prof))
            ht = thick * 0.5 * (0.38 + 0.62 * prof)
            cup = hw * 0.11 * prof
            rings.append(
                [
                    p + lat * hw + nrm * (cup - ht * 0.10),
                    p + lat * (hw * 0.64) + nrm * (ht * 0.38 + cup * 0.35),
                    p + lat * (hw * 0.24) + nrm * (ht * 0.70),
                    p + nrm * (ht * 1.24),
                    p - lat * (hw * 0.24) + nrm * (ht * 0.70),
                    p - lat * (hw * 0.64) + nrm * (ht * 0.38 + cup * 0.35),
                    p - lat * hw + nrm * (cup - ht * 0.10),
                    p - lat * (hw * 0.45) - nrm * (ht * 0.48),
                    p - nrm * (ht * 0.74),
                    p + lat * (hw * 0.45) - nrm * (ht * 0.48),
                ]
            )

        vr = body.loft(
            rings,
            lambda _k, idx: "leaf_rib" if idx in (2, 3) else ("leaf_hi" if idx in (1, 4) else ("leaf" if idx in (0, 5) else "leaf_dk")),
            closed=True,
            cap_start="leaf_dk",
        )
        tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else (tip - base).normalized()
        body.fan(vr[-1], pts[-1] + tan_end * 0.042, "leaf")

    tilt_rad = math.radians(5.0)
    ct_f, st_f = math.cos(tilt_rad), math.sin(tilt_rad)
    flower_ctr = Vector((0.0, 0.13, 0.945))

    def _flower_pt(ang: float, u: float, a_ring: float) -> Vector:
        """Surface point on thick fleshy undulating 6-petal Rafflesia canopy at radial frac u in [0..1]."""
        ca, sa = math.cos(ang), math.sin(ang)
        tx, ty = -sa, ca
        rad = 0.135 + 0.645 * u
        curl_lip = 0.036 * ((max(0.0, u - 0.72) / 0.28) ** 1.40)
        z_arc = flower_ctr.z + 0.092 * math.sin(math.pi * (u ** 0.70)) - 0.035 * (u ** 2.3) + curl_lip
        w_prof = math.sin(math.pi * (0.14 + 0.82 * (u ** 0.60)))
        hw = (0.115 + 0.242 * w_prof) * max(0.24, math.sqrt(max(0.0, 1.0 - (u ** 5.0) * 0.90)))
        ht = (0.056 + 0.052 * math.sin(math.pi * (0.14 + 0.82 * (u ** 0.72)))) * max(0.30, 1.0 - (u ** 3.4) * 0.72)
        cw, sw = math.cos(a_ring), math.sin(a_ring)
        dz_local = ht * (sw * (1.14 if sw > 0 else 0.78))
        cup_wave = 0.024 * (cw * cw) * math.sin(math.pi * u) + 0.010 * (cw * cw * cw * cw) * u
        px = flower_ctr.x + ca * rad + tx * (hw * cw)
        py = ca * 0.0 + sa * rad + ty * (hw * cw)
        pz = z_arc + dz_local + cup_wave
        dz_t = pz - flower_ctr.z
        return Vector((px, flower_ctr.y + py * ct_f - dz_t * st_f, flower_ctr.z + py * st_f + dz_t * ct_f))

    def _add_rafflesia_petal(ang: float):
        """Sculpt a thick fleshy convex closed-manifold Rafflesia petal with curled outer edge & flush spots."""
        us = (0.0, 0.14, 0.30, 0.46, 0.62, 0.76, 0.88, 0.95, 0.988)
        n_ring = 18
        rings = [[_flower_pt(ang, u, 2.0 * math.pi * j / n_ring) for j in range(n_ring)] for u in us]

        def _ppal(k: int, j: int) -> str:
            a = 2.0 * math.pi * (j + 0.5) / n_ring
            sa = math.sin(a)
            if k >= 7:
                return "lotus_rim" if sa >= -0.15 else "lotus_dk"
            if sa > 0.20:
                return "lotus_hi" if (k in (2, 3, 4, 5) and sa > 0.62) else "lotus"
            return "lotus_dk"

        vr = body.loft(rings, _ppal, closed=True, cap_start="lotus_dk")
        tip_c = _flower_pt(ang, 1.0, 0.0)
        body.fan(vr[-1], tip_c, "lotus_rim")

        # Crisp flush pale-cream spots embedded smoothly into the convex petal dome
        for u_s, lat_f, rad_s in ((0.38, 0.08, 0.056), (0.58, -0.44, 0.046), (0.62, 0.42, 0.044), (0.80, -0.06, 0.038)):
            a_center = math.pi * 0.5 + lat_f * 0.82
            p_surf = _flower_pt(ang, u_s, a_center)
            pu = (_flower_pt(ang, min(0.99, u_s + 0.02), a_center) - _flower_pt(ang, max(0.0, u_s - 0.02), a_center)).normalized()
            pv = (_flower_pt(ang, u_s, a_center + 0.06) - _flower_pt(ang, u_s, a_center - 0.06)).normalized()
            nrm = pu.cross(pv).normalized()
            if nrm.z < 0.0:
                nrm = -nrm
            tv = nrm.cross(pu).normalized()
            tu = tv.cross(nrm).normalized()
            n_s = 10
            base_r, mid_r, top_r = [], [], []
            for idx_s in range(n_s):
                th_s = 2.0 * math.pi * idx_s / n_s
                ox = tu * (rad_s * math.cos(th_s)) + tv * (rad_s * math.sin(th_s))
                base_r.append(p_surf - nrm * 0.018 + ox * 1.02)
                mid_r.append(p_surf + nrm * 0.002 + ox * 0.96)
                top_r.append(p_surf + nrm * 0.004 + ox * 0.78)
            body.loft(
                [base_r, mid_r, top_r],
                lambda k, _i: "spot_rim" if k == 0 else "lotus_spot",
                closed=True,
                cap_start="spot_rim",
                cap_end="lotus_spot",
            )

    def _add_pillar_leg(tag: str, lx: float, ly: float, top_z: float, r_top: float, r_bot: float):
        """Sculpt a heavy, muscular Gen-1 Venusaur pillar leg with broad thigh/shoulder, padded foot & 3 claws."""
        body.tag = tag
        is_front = ly < 0.06
        body.sphere((lx * 0.84, ly, top_z), r_top * 1.18, r_top * 1.20, r_top * 1.10, "teal", segs=10, rings=5)
        if is_front:
            l_pts = [
                ((lx * 0.88, ly, top_z), r_top * 1.10, r_top * 1.18),
                ((lx * 1.03, ly + 0.028, top_z * 0.62), r_top * 0.96, r_top * 1.02),
                ((lx * 1.02, ly + 0.004, top_z * 0.30), r_bot * 1.12, r_bot * 1.16),
                ((lx, ly - 0.012, 0.036), r_bot * 1.04, r_bot * 1.10),
            ]
        else:
            l_pts = [
                ((lx * 0.88, ly, top_z), r_top * 1.18, r_top * 1.26),
                ((lx * 1.05, ly - 0.034, top_z * 0.64), r_top * 1.00, r_top * 1.06),
                ((lx * 1.02, ly + 0.024, top_z * 0.32), r_bot * 1.10, r_bot * 1.16),
                ((lx, ly - 0.012, 0.036), r_bot * 1.04, r_bot * 1.10),
            ]
        body.limb(l_pts, "teal_dk", segs=10, cap_start="teal", cap_end="teal_dk", smooth_path=False)
        _add_arched_paw(
            body,
            lx,
            ly - 0.046,
            0.0,
            max(0.215, r_bot * 1.68),
            max(0.245, r_bot * 1.98),
            0.058,
            "teal_dk",
            pal_claw="claw",
            claw_count=3,
            claw_len=0.054,
            claw_r=0.019,
            toe_pal="teal",
        )

    # Broad muscular toad cranium framing Joe's face, sculpted brow plates, wide triangular ears & flush warts
    body.tag = "head"
    body.sphere((0.0, -0.415, 0.515), 0.212, 0.168, 0.098, "teal", segs=14, rings=6)
    for side in (1, -1):
        # Cohesive cheek fullness tucked smoothly into cranium
        body.sphere((0.186 * side, -0.41, 0.392), 0.088, 0.084, 0.068, "teal", segs=10, rings=5)
        # Beveled sculpted brow ridge curving smoothly above Joe's eyes (bulbajoe/ivysaurjoe craft)
        brow_pts = [
            Vector((0.020 * side, -0.618, 0.522)),
            Vector((0.118 * side, -0.588, 0.528)),
            Vector((0.198 * side, -0.502, 0.512)),
            Vector((0.172 * side, -0.432, 0.562)),
            Vector((0.086 * side, -0.488, 0.570)),
            Vector((0.018 * side, -0.556, 0.562)),
        ]
        body.bevel_plate(brow_pts, Vector((0.0, 0.052, -0.020)), "teal_hi", "teal", "teal", bevel=0.25)

        # Crisp wide triangular toad ears deeply seated in skull with clean teal rim & rose-pink inner hollow
        e_root = Vector((0.130 * side, -0.395, 0.495))
        e_mid = Vector((0.190 * side, -0.350, 0.598))
        e_up = Vector((0.220 * side, -0.324, 0.648))
        e_tip = Vector((0.238 * side, -0.310, 0.678))
        e_pts = [e_root, e_mid, e_up, e_tip]
        e_rads = [(0.110, 0.084), (0.068, 0.052), (0.036, 0.028), (0.008, 0.008)]
        e_rings = []
        for idx_e, (ep, (erx, ery)) in enumerate(zip(e_pts, e_rads)):
            tan_e = e_pts[min(idx_e + 1, 3)] - e_pts[max(idx_e - 1, 0)]
            eu, ev = core.ortho_frame(tan_e, Vector((0.0, -1.0, 0.0)))
            e_rings.append(core.axis_ring(ep, eu, ev, erx, ery, 8))
        vr_e = body.loft(
            e_rings,
            lambda k, i: "ear_in" if (k in (0, 1) and i in (1, 2, 3)) else "teal",
            closed=True,
            cap_start="teal",
        )
        body.fan(vr_e[-1], e_tip + (e_tip - e_up).normalized() * 0.015, "teal")

    # Flush contoured dark-teal wart patches on forehead (matching bulbajoe/ivysaurjoe)
    for fx, fy, fz, frx, fry in (
        (0.0, -0.525, 0.578, 0.042, 0.026),
        (0.072, -0.492, 0.572, 0.028, 0.020),
        (-0.072, -0.492, 0.572, 0.028, 0.020),
    ):
        n_f = Vector((fx * 0.8, fy + 0.45, (fz - 0.45) * 1.4)).normalized()
        u_f, v_f = core.ortho_frame(n_f, Vector((0.0, 1.0, 0.0)))
        c_f = Vector((fx, fy, fz))
        _contoured_wart(
            [c_f + u_f * (frx * math.cos(2 * math.pi * k / 6)) + v_f * (fry * math.sin(2 * math.pi * k / 6)) for k in range(6)],
            c_f + n_f * 0.003,
            n_f,
            depth=0.015,
        )

    # Wide muscular lower jaw smoothly blended below Joe's chin + two clean upward ivory fangs (ZERO face clipping!)
    body.sphere((0.0, -0.465, 0.342), 0.222, 0.172, 0.064, "teal", segs=14, rings=6)
    body.sphere((0.0, -0.528, 0.326), 0.176, 0.116, 0.044, "teal_hi", segs=12, rings=5)
    body.mat_kind = "gloss"
    for side in (1, -1):
        body.cone(
            Vector((0.128 * side, -0.576, 0.324)),
            Vector((0.136 * side, -0.590, 0.366)),
            0.018,
            "claw",
            segs=6,
            r_tip=0.003,
        )
    body.mat_kind = None

    # Wider, muscular faceted turquoise toad torso + flush contoured dark-teal wart patches
    body.tag = "body"
    body.sphere((0.0, -0.24, 0.40), 0.335, 0.245, 0.186, "teal", segs=16, rings=7)
    torso_sec = core.Sec(
        [
            (0.15, 0.10, 0.40, 0.44, 0.44),
            (0.25, 0.09, 0.52, 0.54, 0.52),
            (0.35, 0.08, 0.55, 0.57, 0.54),
            (0.45, 0.08, 0.52, 0.54, 0.52),
            (0.55, 0.09, 0.45, 0.47, 0.46),
            (0.64, 0.11, 0.36, 0.39, 0.38),
        ],
        pf=0.90,
        pb=0.96,
    )
    body.loft(
        [torso_sec.ring(z, 18) for z in torso_sec.z],
        lambda k, i: "teal_hi" if (k <= 3 and i in (0, 1, 16, 17)) else ("teal_dk" if i in (8, 9) else "teal"),
        closed=True,
        cap_start="teal_dk",
        cap_end="teal",
    )

    # Flush contoured dark-teal wart patches across flanks, shoulders & haunches (bulbajoe/ivysaurjoe craft)
    for side in (1, -1):
        for ang_deg, z_w, rx_w, rz_w in (
            (92.0, 0.42, 0.082, 0.064),
            (54.0, 0.41, 0.068, 0.052),
            (126.0, 0.38, 0.078, 0.058),
            (108.0, 0.52, 0.072, 0.050),
            (148.0, 0.35, 0.064, 0.048),
        ):
            th_w = -math.pi * 0.5 + math.radians(ang_deg * side)
            p_base = torso_sec.pt(th_w, z_w, grow=0.002)
            n_w = torso_sec.normal(th_w, z_w)
            u_w, v_w = core.ortho_frame(n_w, Vector((0.0, 0.0, 1.0)))
            ring_w = [
                p_base + u_w * (rx_w * math.cos(2.0 * math.pi * j / 8)) + v_w * (rz_w * math.sin(2.0 * math.pi * j / 8))
                for j in range(8)
            ]
            _contoured_wart(ring_w, p_base + n_w * 0.004, n_w, depth=0.018)

    # Thick sculpted segmented brown palm trunk rising from the back (zero floating rings!)
    body.tag = "bulb"
    trunk_stations = [
        (0.45, 0.365, "trunk_ring"),
        (0.51, 0.315, "trunk_bark"),
        (0.56, 0.328, "trunk_ring"),
        (0.61, 0.278, "trunk_bark"),
        (0.66, 0.292, "trunk_ring"),
        (0.71, 0.252, "trunk_bark"),
        (0.76, 0.266, "trunk_ring"),
        (0.81, 0.228, "trunk_bark"),
        (0.87, 0.240, "trunk_ring"),
        (0.92, 0.195, "trunk_bark"),
    ]
    body.loft(
        [core.ellipse_ring(0.0, 0.13, z_t, r_t, r_t, 16) for z_t, r_t, _ in trunk_stations],
        lambda k, _i: trunk_stations[min(k + 1, len(trunk_stations) - 1)][2],
        closed=True,
        cap_start="trunk_ring",
        cap_end="trunk_bark",
    )

    # 5 broad, gracefully arching ribbed tropical palm fronds radiating outward beneath the flower
    for a_deg in (-56, -124, 14, 90, 166):
        a = math.radians(a_deg)
        ca, sa = math.cos(a), math.sin(a)
        is_front = sa < -0.20
        b_pt = Vector((ca * 0.16, 0.13 + sa * 0.16, 0.84))
        m_pt = Vector((ca * (0.58 if is_front else 0.64), 0.13 + sa * (0.48 if is_front else 0.62), 1.03 if is_front else 0.98))
        t_pt = Vector((ca * (0.98 if is_front else 1.12), 0.13 + sa * (0.74 if is_front else 1.02), 0.66 if is_front else 0.54))
        _add_palm_frond(b_pt, m_pt, t_pt, 0.48, 0.064)

    # Deeply seated crimson under-calyx collar sealing massive Rafflesia canopy onto palm trunk
    calyx_prof = (
        (0.855, 0.175, "lotus_dk"),
        (0.900, 0.255, "lotus_dk"),
        (0.945, 0.295, "lotus_rim"),
        (0.980, 0.245, "lotus"),
    )
    body.loft(
        [core.ellipse_ring(0.0, 0.13, z_c, r_c, r_c, 16) for z_c, r_c, _ in calyx_prof],
        lambda k, _i: calyx_prof[min(k + 1, len(calyx_prof) - 1)][2],
        closed=True,
        cap_start="lotus_dk",
        cap_end="lotus",
    )

    # MASSIVE thick undulating 6-petal crimson Rafflesia canopy with crisp flush pale-cream spots
    for i in range(6):
        _add_rafflesia_petal(math.radians(i * 60 + 30))

    # Sculpted golden central stamen bulb: flared calyx cup -> beveled spotted rim -> recessed crater -> golden pistil dome
    stamen_stations = [
        (0.90, 0.155, "gold_dk"),
        (1.01, 0.190, "gold"),
        (1.11, 0.246, "gold_hi"),
        (1.18, 0.256, "gold_hi"),
        (1.22, 0.222, "gold_hi"),
        (1.21, 0.165, "gold_dk"),
        (1.12, 0.132, "gold_pit"),
        (1.16, 0.095, "gold"),
        (1.22, 0.048, "gold_hi"),
    ]
    stamen_rings = []
    for z_s, r_s, _ in stamen_stations:
        ring_s = core.ellipse_ring(0.0, 0.13, z_s, r_s, r_s, 16)
        # Apply gentle 5-degree forward tilt matching flower canopy
        tilted_s = []
        for p_s in ring_s:
            dz_t = p_s.z - flower_ctr.z
            dy_t = p_s.y - flower_ctr.y
            tilted_s.append(Vector((p_s.x, flower_ctr.y + dy_t * ct_f - dz_t * st_f, flower_ctr.z + dy_t * st_f + dz_t * ct_f)))
        stamen_rings.append(tilted_s)
    vr_st = body.loft(
        stamen_rings,
        lambda k, _i: stamen_stations[min(k + 1, len(stamen_stations) - 1)][2],
        closed=True,
        cap_start="gold_dk",
    )
    top_pistil = Vector((0.0, flower_ctr.y - (1.245 - flower_ctr.z) * st_f, flower_ctr.z + (1.245 - flower_ctr.z) * ct_f))
    body.fan(vr_st[-1], top_pistil, "gold_hi")

    # Compact vine-whip buds flanking trunk (cleanly seated & animated)
    for side, tag in ((1, "vine_l"), (-1, "vine_r")):
        body.tag = tag
        body.limb(
            [
                ((0.20 * side, 0.07, 0.66), 0.028, 0.028),
                ((0.32 * side, -0.02, 0.74), 0.024, 0.024),
                ((0.40 * side, -0.15, 0.84), 0.018, 0.018),
            ],
            "leaf",
            segs=5,
            cap_start="leaf",
            cap_end="leaf_hi",
            smooth_path=False,
        )
        body.cone(
            Vector((0.40 * side, -0.15, 0.84)),
            Vector((0.34 * side, -0.28, 0.92)),
            0.044,
            "leaf_hi",
            segs=5,
            r_tip=0.006,
        )

    # 4 thick muscular 3-clawed pillar legs firmly seated into body sockets
    for tag, lx, ly, tz, rt, rb in (
        ("leg_fl", 0.310, -0.18, 0.34, 0.158, 0.136),
        ("leg_fr", -0.310, -0.18, 0.34, 0.158, 0.136),
        ("leg_bl", 0.465, 0.34, 0.27, 0.142, 0.126),
        ("leg_br", -0.465, 0.34, 0.27, 0.142, 0.126),
    ):
        _add_pillar_leg(tag, lx, ly, tz, rt, rb)

    core.finalize(body, mat_pal, col, seed=202, jitter=0.026, shade_min=0.74)

    _min_z = min(v.co.z for o in col.objects if o.type == "MESH" for v in o.data.vertices)
    _dz = max(0.0, -_min_z + 0.002)
    if _dz > 0.0:
        for o in col.objects:
            if o.type == "MESH":
                for v in o.data.vertices:
                    v.co.z += _dz

    bones = [
        ("Root", None, (0.0, 0.08, 0.32 + _dz), (0.0, 0.08, 0.50 + _dz)),
        ("Body", "Root", (0.0, 0.08, 0.44 + _dz), (0.0, -0.22, 0.50 + _dz)),
        ("Head", "Body", (0.0, -0.28, 0.50 + _dz), (0.0, -0.42, 0.72 + _dz)),
        ("Bulb", "Body", (0.0, 0.14, 0.62 + _dz), (0.0, 0.14, 1.24 + _dz)),
        ("Vine.L", "Bulb", (0.21, 0.06, 0.64 + _dz), (0.40, -0.25, 0.88 + _dz)),
        ("Vine.R", "Bulb", (-0.21, 0.06, 0.64 + _dz), (-0.40, -0.25, 0.88 + _dz)),
        ("LegFL", "Root", (0.310, -0.18, 0.30 + _dz), (0.310, -0.18, 0.02 + _dz)),
        ("LegFR", "Root", (-0.310, -0.18, 0.30 + _dz), (-0.310, -0.18, 0.02 + _dz)),
        ("LegBL", "Root", (0.465, 0.34, 0.23 + _dz), (0.465, 0.34, 0.02 + _dz)),
        ("LegBR", "Root", (-0.465, 0.34, 0.23 + _dz), (-0.465, 0.34, 0.02 + _dz)),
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
        ortho_scale=1.98,
        face_target=head_c,
        face_ortho=0.64,
    )


# ======================================================================================
# 3. HYDROJOE (Water) — ~1.35 m evolved Aquajoe: navy-shell tortoise + hydro-cannons
# ======================================================================================
def build_hydrojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "navy_body": "#2466b8",
        "navy_dk": "#184785",
        "cyan": "#3f8de2",
        "ear_dk": "#143b70",
        "shell": "#734222",
        "shell_hi": "#9a5b32",
        "shell_dk": "#472510",
        "rim_shell": "#f6f8fb",
        "rim_sh": "#dce2ec",
        "plastron": "#f4e3ba",
        "plastron_hi": "#faf0d4",
        "plastron_dk": "#cab078",
        "steel": "#aab6ca",
        "steel_hi": "#d4deee",
        "steel_dk": "#525e72",
        "bore_dk": "#171c26",
        "claw": "#f6f2e6",
    }
    tags = ["root", "body", "head", "cannon_l", "cannon_r", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.172, 0.902)
    head_r = (0.194, 0.190, 0.160)
    face_s = (0.94, 0.88)
    col, mat_pal, body = setup_sculpted_creature(
        "hydrojoe",
        "Hydrojoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=301,
        pal_main="navy_body",
        pal_rim=None,
        face_scale=face_s,
        rim_width=0.008,
        protrude=0.007,
        segs=18,
        rings=10,
    )

    def _add_watertight_cannon(side: int, tag: str):
        """Build one brushed-steel shoulder cannon emerging cleanly from its notched shell port."""
        prev_tag = body.tag
        body.tag = tag
        base_p = Vector((0.278 * side, 0.08, 0.835))
        muz_p = Vector((0.342 * side, -0.34, 0.995))
        c_dir = (muz_p - base_p).normalized()
        c_len = (muz_p - base_p).length
        u_c, v_c = core.ortho_frame(c_dir, Vector((0.0, 0.0, 1.0)))

        # Stepped breech -> cooling ribs -> heavy mid collar -> flared muzzle lip -> recessed dark bore
        stations = [
            (-0.045, 0.102, "steel_dk"),
            (0.065, 0.120, "steel_dk"),
            (0.085, 0.128, "steel"),
            (0.115, 0.110, "steel_dk"),
            (0.145, 0.120, "steel"),
            (0.175, 0.110, "steel_dk"),
            (0.240, 0.114, "steel"),
            (0.260, 0.132, "steel_hi"),
            (0.305, 0.132, "steel_hi"),
            (0.325, 0.118, "steel"),
            (c_len - 0.045, 0.136, "steel_hi"),
            (c_len, 0.142, "steel"),
            (c_len + 0.018, 0.128, "steel_hi"),
            (c_len + 0.016, 0.094, "steel_dk"),
            (c_len - 0.120, 0.086, "bore_dk"),
        ]
        rings = [core.axis_ring(base_p + c_dir * d, u_c, v_c, r, r, 16) for d, r, _ in stations]
        body.mat_kind = "metal"
        body.loft(
            rings,
            lambda k, _i: stations[k][2],
            closed=True,
            cap_start="steel_dk",
            cap_end="bore_dk",
        )
        body.mat_kind = None
        body.tag = prev_tag

    # Heroic broad-cheeked Blastoise head: plump integrated cheeks, smooth lower jaw/chin, and triangular ears
    body.tag = "head"
    # Integrated cranial brow fullness & smooth rounded cheeks (no floating brow bar or detached chin-strap)
    body.sphere((0.0, -0.190, 0.995), 0.134, 0.120, 0.056, "navy_body", segs=12, rings=5)
    body.sphere((0.0, -0.192, 0.786), 0.130, 0.118, 0.056, "navy_body", segs=12, rings=5)
    for side in (1, -1):
        body.sphere((0.126 * side, -0.168, 0.858), 0.068, 0.066, 0.054, "navy_body", segs=10, rings=5)
        # Sturdy broad-based triangular Blastoise ears deeply seated inside skull (base_out == 0)
        ear_pts = [
            Vector((0.098 * side, -0.125, 0.930)),
            Vector((0.145 * side, -0.095, 0.995)),
            Vector((0.198 * side, -0.055, 1.072)),
            Vector((0.242 * side, -0.015, 1.132)),
        ]
        ear_w = (0.062, 0.052, 0.034, 0.010)
        ear_t = (0.050, 0.040, 0.024, 0.008)
        ear_rings = []
        for idx, (pv, ew, et) in enumerate(zip(ear_pts, ear_w, ear_t)):
            tan = ear_pts[min(idx + 1, 3)] - ear_pts[max(idx - 1, 0)]
            u_e, v_e = core.ortho_frame(tan, Vector((0.0, -1.0, 0.0)))
            ear_rings.append(
                [
                    pv + u_e * ew,
                    pv + u_e * (ew * 0.42) + v_e * et,
                    pv - u_e * (ew * 0.42) + v_e * et,
                    pv - u_e * ew,
                    pv - u_e * (ew * 0.45) - v_e * (et * 0.55),
                    pv + u_e * (ew * 0.45) - v_e * (et * 0.55),
                ]
            )
        vr_e = body.loft(
            ear_rings,
            lambda k, i: "ear_dk" if (k >= 1 and i in (4, 5)) else "navy_body",
            closed=True,
            cap_start="navy_body",
        )
        body.fan(vr_e[-1], Vector((0.256 * side, 0.002, 1.158)), "navy_body")

    # Muscular heroic blue torso + flush integrated segmented cream plastron (_curved_belly_rings)
    body.tag = "body"
    # Smooth muscular neck collar sealing head to upper chest and shell
    body.limb(
        [
            ((0.0, -0.065, 0.755), 0.195, 0.150),
            ((0.0, -0.105, 0.815), 0.165, 0.132),
            ((0.0, -0.145, 0.865), 0.136, 0.118),
        ],
        "navy_body",
        segs=14,
        cap_start="navy_body",
        cap_end="navy_body",
        smooth_path=True,
    )
    plas_sec = core.Sec(
        [
            (0.22, -0.01, 0.270, 0.222, 0.206),
            (0.32, -0.03, 0.340, 0.268, 0.242),
            (0.38, -0.04, 0.362, 0.284, 0.252),
            (0.46, -0.04, 0.378, 0.296, 0.264),
            (0.54, -0.04, 0.382, 0.298, 0.268),
            (0.62, -0.04, 0.364, 0.282, 0.254),
            (0.69, -0.04, 0.332, 0.256, 0.232),
            (0.76, -0.04, 0.284, 0.214, 0.198),
            (0.82, -0.04, 0.224, 0.172, 0.168),
        ],
        pf=0.86,
        pb=0.96,
    )
    # Crisp horizontal plate grooves sculpted cleanly into the flush curved plastron
    plas_z_spec = [
        (0.220, 0.62, 0.0, "plastron_dk"),
        (0.300, 0.88, 0.0, "plastron"),
        (0.368, 0.96, 0.0, "plastron"),
        (0.382, 0.96, -0.009, "plastron_dk"),
        (0.396, 0.96, 0.0, "plastron_hi"),
        (0.514, 0.98, 0.0, "plastron"),
        (0.528, 0.98, -0.009, "plastron_dk"),
        (0.542, 0.98, 0.0, "plastron_hi"),
        (0.654, 0.92, 0.0, "plastron"),
        (0.668, 0.92, -0.009, "plastron_dk"),
        (0.682, 0.92, 0.0, "plastron_hi"),
        (0.755, 0.78, 0.0, "plastron"),
        (0.820, 0.60, 0.0, "plastron_dk"),
    ]
    n_p_segs = 24
    t_half_w = 5
    plas_rings = _curved_belly_rings(plas_sec, [(z, sp) for z, sp, _, _ in plas_z_spec], n_p_segs, t_half_w)
    # Apply subtle inward seam indent on groove rings for crisp 3D plastron segmentation
    for k_idx, (z_p, _sp, grow_p, _pk) in enumerate(plas_z_spec):
        if grow_p != 0.0:
            ring_k = plas_rings[k_idx]
            for i_v in range(n_p_segs):
                if core.ring_sym_dist(i_v, n_p_segs) <= t_half_w:
                    ring_k[i_v] = Vector((ring_k[i_v].x, ring_k[i_v].y - grow_p, ring_k[i_v].z))
    plas_front = core.ring_front_set(n_p_segs, t_half_w)
    plas_back = core.ring_back_set(n_p_segs, 4)

    def _plas_pal(k: int, i: int) -> str:
        if i in plas_front:
            if plas_z_spec[k][3] == "plastron_dk" or plas_z_spec[k + 1][3] == "plastron_dk":
                return "plastron_dk"
            if core.ring_sym_dist(i, n_p_segs) <= 1:
                return "plastron_hi"
            return "plastron"
        return "navy_dk" if i in plas_back else "navy_body"

    body.loft(plas_rings, _plas_pal, closed=True, cap_start="plastron_dk", cap_end="navy_body")

    # Faceted mahogany carapace dome + dome-conformed hexagonal scute tiles + notched shell cannon ports
    shell_c = Vector((0.0, 0.145, 0.565))
    tilt = Euler((math.radians(-8.0), 0.0, 0.0), "XYZ").to_matrix()
    s_rx, s_ry, s_rz = 0.455, 0.385, 0.425
    s_dy0 = 0.025

    def _dome_surf(xl: float, zl: float, out: float = 0.0) -> Vector:
        q = min(0.98, (xl / s_rx) ** 2 + (zl / s_rz) ** 2)
        yl = math.sqrt(max(0.0, 1.0 - q)) * s_ry
        p_loc = Vector((xl, s_dy0 + yl, zl))
        if out == 0.0:
            return shell_c + tilt @ p_loc
        n_loc = Vector((xl / (s_rx * s_rx), max(0.05, yl) / (s_ry * s_ry), zl / (s_rz * s_rz))).normalized()
        return shell_c + tilt @ (p_loc + n_loc * out)

    n_sh_seg = 20
    dome_rings = []
    for phi_deg in (-10.0, 4.0, 22.0, 40.0, 58.0, 74.0):
        ph = math.radians(phi_deg)
        sc = math.cos(ph)
        dy = s_dy0 + s_ry * math.sin(ph)
        ring = []
        for i in range(n_sh_seg):
            a = 2.0 * math.pi * i / n_sh_seg
            ring.append(shell_c + tilt @ Vector((s_rx * sc * math.cos(a), dy, s_rz * sc * math.sin(a))))
        dome_rings.append(ring)
    vr_dome = body.loft(
        dome_rings,
        lambda k, i: "shell_dk" if k == 0 else ("shell_hi" if (k + i) % 2 == 0 else "shell"),
        closed=True,
    )
    body.fan(vr_dome[-1], _dome_surf(0.0, 0.0, 0.008), "shell_hi")

    def _add_hex_scute(cx_l: float, cz_l: float, hrx: float, hrz: float, out_h: float, pk_top: str):
        """Build a low-profile beveled hexagonal scute conformed smoothly to the curved dome surface."""
        ang_offs = [math.pi / 6 + k * math.pi / 3 for k in range(6)]
        ring_base = [_dome_surf(cx_l + hrx * math.cos(a), cz_l + hrz * math.sin(a), -0.012) for a in ang_offs]
        ring_rim = [_dome_surf(cx_l + hrx * math.cos(a), cz_l + hrz * math.sin(a), out_h * 0.45) for a in ang_offs]
        ring_top = [_dome_surf(cx_l + hrx * 0.74 * math.cos(a), cz_l + hrz * 0.74 * math.sin(a), out_h) for a in ang_offs]
        vb = [body.vert(p) for p in ring_base]
        vr = [body.vert(p) for p in ring_rim]
        vt = [body.vert(p) for p in ring_top]
        vc = body.vert(_dome_surf(cx_l, cz_l, out_h + 0.003))
        vbot = body.vert(_dome_surf(cx_l, cz_l, -0.012))
        for k in range(6):
            kn = (k + 1) % 6
            body.face((vb[k], vb[kn], vbot), "shell_dk")
            body.face((vb[k], vb[kn], vr[kn], vr[k]), "shell_dk")
            body.face((vr[k], vr[kn], vt[kn], vt[k]), "shell_dk")
            body.face((vt[kn], vt[k], vc), pk_top)

    # Central spine hexagonal scutes + symmetric flank hexagonal scutes conformed smoothly to dome
    _add_hex_scute(0.0, 0.220, 0.134, 0.106, 0.011, "shell_hi")
    _add_hex_scute(0.0, 0.000, 0.152, 0.126, 0.012, "shell_hi")
    _add_hex_scute(0.0, -0.215, 0.134, 0.106, 0.011, "shell_hi")
    for side in (1, -1):
        _add_hex_scute(0.220 * side, 0.115, 0.116, 0.102, 0.010, "shell")
        _add_hex_scute(0.220 * side, -0.115, 0.116, 0.102, 0.010, "shell")
        _add_hex_scute(0.325 * side, 0.000, 0.088, 0.096, 0.009, "shell")

    # Crisp raised beveled white shell rim collar bridging carapace & torso cleanly
    rim_c = Vector((0.0, 0.088, 0.558))
    rim_rx, rim_rz = 0.448, 0.418
    rw, rd = 0.038, 0.044
    rim_prof = [
        (rw * 0.55, -rd),
        (rw, -rd * 0.32),
        (rw, rd * 0.42),
        (rw * 0.45, rd),
        (-rw * 0.68, rd * 0.68),
        (-rw * 0.78, -rd * 0.54),
    ]
    n_rim_seg = 24
    rim_rings = []
    for i in range(n_rim_seg):
        a = 2.0 * math.pi * i / n_rim_seg
        p_local = Vector((rim_rx * math.cos(a), 0.0, rim_rz * math.sin(a)))
        out_local = Vector((math.cos(a) / rim_rx, 0.0, math.sin(a) / rim_rz)).normalized()
        p_world = rim_c + tilt @ p_local
        u_w = (tilt @ out_local).normalized()
        v_w = (tilt @ Vector((0.0, 1.0, 0.0))).normalized()
        rim_rings.append([p_world + u_w * pu + v_w * pv for pu, pv in rim_prof])
    vr_rim = [[body.vert(p) for p in r] for r in rim_rings]
    n_cross = len(rim_prof)
    body.mat_kind = "gloss"
    for i in range(n_rim_seg):
        ni = (i + 1) % n_rim_seg
        ra, rb = vr_rim[i], vr_rim[ni]
        for j in range(n_cross):
            nj = (j + 1) % n_cross
            body.face((ra[j], rb[j], rb[nj], ra[nj]), "rim_sh" if j in (4, 5) else "rim_shell")
    body.mat_kind = None

    # Notched upper shell cannon ports & raised rim collars behind shoulders
    for side in (1, -1):
        slot_c = Vector((0.275 * side, 0.135, 0.805))
        slot_f = Vector((0.292 * side, -0.005, 0.865))
        body.cone(slot_c, slot_f, 0.152, "shell_hi", segs=14, r_tip=0.132)
        body.sphere(slot_c, 0.148, 0.148, 0.140, "shell_dk", segs=10, rings=5)
        body.mat_kind = "gloss"
        add_faceted_ring(body, (0.290 * side, 0.002, 0.862), (-0.65, 0.22 * side, 0.0), 0.128, 0.028, "rim_shell", segs=14, tube_segs=6)
        body.mat_kind = None

    # Twin gleaming metallic-silver water cannons emerging cleanly from notched shell ports
    _add_watertight_cannon(1, "cannon_l")
    _add_watertight_cannon(-1, "cannon_r")

    # Heroic muscular 3-clawed arms (deltoid cap -> bicep -> forearm -> 3-clawed hand)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.305 * side, -0.020, 0.675), 0.142, 0.136, 0.130, "navy_body", segs=10, rings=6)
        body.tag = tag
        sh_p = Vector((0.315 * side, -0.022, 0.675))
        bi_p = Vector((0.445 * side, -0.068, 0.605))
        el_p = Vector((0.485 * side, -0.120, 0.545))
        fa_p = Vector((0.445 * side, -0.220, 0.520))
        wr_p = Vector((0.398 * side, -0.305, 0.502))
        body.limb(
            [
                (sh_p, 0.138, 0.132),
                (bi_p, 0.132, 0.124),
                (el_p, 0.116, 0.108),
                (fa_p, 0.118, 0.110),
                (wr_p, 0.098, 0.090),
            ],
            lambda k, _i: "cyan" if k >= 3 else "navy_body",
            segs=12,
            cap_start="navy_body",
            cap_end="cyan",
            smooth_path=True,
        )
        body.sphere(bi_p + Vector((0.0, -0.018, 0.014)), 0.098, 0.092, 0.090, "navy_body", segs=8, rings=5)
        body.sculpted_claw_hand(
            wrist=wr_p,
            forward=(-0.18 * side, -0.92, -0.26),
            up=(0.08 * side, 0.26, 0.96),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.086,
            pal_hand="cyan",
            pal_claw="claw",
            fingers=3,
        )

    # Sturdy muscular 3-clawed planted legs (broad thigh -> curved knee/calf -> chunky 3-clawed foot at Z=0)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.235 * side, 0.004, 0.345), 0.168, 0.172, 0.154, "navy_body", segs=10, rings=6)
        body.tag = tag
        body.limb(
            [
                ((0.238 * side, 0.004, 0.342), 0.164, 0.168),
                ((0.268 * side, -0.032, 0.220), 0.150, 0.156),
                ((0.264 * side, -0.020, 0.118), 0.132, 0.138),
                ((0.262 * side, -0.024, 0.052), 0.122, 0.130),
            ],
            lambda k, _i: "cyan" if k >= 3 else "navy_body",
            segs=12,
            cap_start="navy_body",
            cap_end="navy_body",
            smooth_path=True,
        )
        _add_arched_paw(
            body,
            0.262 * side,
            -0.068,
            0.0,
            0.214,
            0.252,
            0.086,
            "navy_body",
            pal_claw="claw",
            claw_count=3,
            claw_len=0.072,
            claw_r=0.026,
            toe_pal="cyan",
        )

    # Stout tapered sapphire-blue turtle tail curving cleanly from beneath lower shell
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.36, 0.33), 0.126, 0.122),
            ((0.0, 0.50, 0.35), 0.096, 0.094),
            ((0.0, 0.62, 0.40), 0.062, 0.060),
            ((0.0, 0.71, 0.47), 0.028, 0.028),
            ((0.0, 0.75, 0.52), 0.010, 0.010),
        ],
        "navy_body",
        segs=10,
        cap_start="shell_dk",
        cap_end="cyan",
        smooth_path=True,
    )

    core.finalize(body, mat_pal, col, seed=302, jitter=0.026, shade_min=0.74)

    _min_z = min(v.co.z for o in col.objects if o.type == "MESH" for v in o.data.vertices)
    _dz = max(0.0, -_min_z + 0.002)
    if _dz > 0.0:
        for o in col.objects:
            if o.type == "MESH":
                for v in o.data.vertices:
                    v.co.z += _dz

    bones = [
        ("Root", None, (0.0, 0.0, 0.32 + _dz), (0.0, 0.0, 0.52 + _dz)),
        ("Body", "Root", (0.0, 0.0, 0.52 + _dz), (0.0, -0.05, 0.84 + _dz)),
        ("Head", "Body", (0.0, -0.07, 0.84 + _dz), (0.0, -0.10, 1.12 + _dz)),
        ("Cannon.L", "Body", (0.28, 0.05, 0.84 + _dz), (0.34, -0.34, 0.99 + _dz)),
        ("Cannon.R", "Body", (-0.28, 0.05, 0.84 + _dz), (-0.34, -0.34, 0.99 + _dz)),
        ("Tail", "Body", (0.0, 0.36, 0.33 + _dz), (0.0, 0.70, 0.46 + _dz)),
        ("Arm.L", "Body", (0.31, -0.03, 0.68 + _dz), (0.40, -0.30, 0.51 + _dz)),
        ("Arm.R", "Body", (-0.31, -0.03, 0.68 + _dz), (-0.40, -0.30, 0.51 + _dz)),
        ("Leg.L", "Root", (0.240, 0.0, 0.32 + _dz), (0.262, -0.05, 0.04 + _dz)),
        ("Leg.R", "Root", (-0.240, 0.0, 0.32 + _dz), (-0.262, -0.05, 0.04 + _dz)),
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
                "Tail": [((0, 0, 1), 12 * s)],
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
                "Tail": [((1, 0, 0), 12 * p)],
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
        face_ortho=0.66,
    )


# ======================================================================================
# 4. THUNDAJOE (#026 Raichu) — ~1.22 m sleek pear-shaped Raichu with spiral ears & whip lightning tail
# ======================================================================================
def build_thundajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "orange": "#eb801e",
        "orange_hi": "#ffa640",
        "orange_dk": "#bd560e",
        "cream": "#fffcf2",
        "cream_sh": "#ebe1c8",
        "brown": "#593016",
        "brown_dk": "#3d1e0b",
        "yellow": "#fae03c",
        "cheek_glow": "#ffec4f",
        "bolt_glow": "#ffd92e",
        "sole_gold": "#f2c64b",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "tail", "bolt_fx", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.045, 0.782)
    head_r = (0.200, 0.184, 0.162)
    face_s = (0.78, 0.74)
    col, mat_pal, body = setup_sculpted_creature(
        "thundajoe",
        "Thundajoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=401,
        pal_main="orange",
        pal_rim=None,
        face_scale=face_s,
        rim_width=0.008,
        protrude=0.007,
        segs=20,
        rings=12,
    )

    def _add_electric_cheek(center: Vector, side: int):
        """Crisp rounded golden electric cheek disc contoured flush along Raichu's chubby cheek."""
        rot = Euler((0.06, 0.0, -0.52 * side), "XYZ").to_matrix()
        rx, ry, rz = 0.045, 0.017, 0.045
        segs, rings = 12, 6
        bot = body.vert(center + rot @ Vector((0.0, 0.0, -rz)))
        top = body.vert(center + rot @ Vector((0.0, 0.0, rz)))
        ring_vs = []
        for r in range(1, rings):
            phi = -math.pi * 0.5 + math.pi * r / rings
            cp, sp = math.cos(phi), math.sin(phi)
            row = []
            for s in range(segs):
                th = 2.0 * math.pi * s / segs
                p = center + rot @ Vector((rx * cp * math.cos(th), ry * cp * math.sin(th), rz * sp))
                row.append(body.vert(p))
            ring_vs.append(row)
        for s in range(segs):
            sn = (s + 1) % segs
            body.face((bot, ring_vs[0][sn], ring_vs[0][s]), "cheek_glow")
            body.face((ring_vs[-1][s], ring_vs[-1][sn], top), "cheek_glow")
        for r in range(len(ring_vs) - 1):
            a, b = ring_vs[r], ring_vs[r + 1]
            for s in range(segs):
                sn = (s + 1) % segs
                body.face((a[s], a[sn], b[sn], b[s]), "cheek_glow")

    def _add_curled_ear(side: int, ear_tag: str):
        """Sculpt an iconic large curled chocolate-brown & golden spiral ear deeply seated in skull."""
        prev_tag = body.tag
        body.tag = ear_tag
        ex0, ey0, ez0 = 0.102 * side, -0.010, 0.844
        body.sphere((ex0, ey0, ez0), 0.050, 0.044, 0.048, "orange", segs=10, rings=5)

        raw_stations = [
            ((0.092 * side, -0.010, 0.842), 0.038, 0.030),
            ((0.155 * side, -0.008, 0.912), 0.052, 0.028),
            ((0.228 * side, -0.002, 0.992), 0.070, 0.026),
            ((0.282 * side, 0.004, 1.084), 0.072, 0.024),
            ((0.264 * side, 0.000, 1.174), 0.064, 0.022),
            ((0.202 * side, -0.010, 1.212), 0.054, 0.020),
            ((0.144 * side, -0.018, 1.176), 0.044, 0.018),
            ((0.136 * side, -0.022, 1.112), 0.034, 0.016),
            ((0.178 * side, -0.020, 1.086), 0.024, 0.015),
            ((0.202 * side, -0.018, 1.124), 0.017, 0.013),
        ]
        sm_pts = core.catmull([Vector(p) for p, _, _ in raw_stations], samples=2)
        sm_rads = core.catmull([Vector((wr, tr, 0.0)) for _, wr, tr in raw_stations], samples=2)
        fwd = Vector((0.22 * side, -0.975, 0.0)).normalized()
        rings = []
        n_cs = 12
        m = len(sm_pts)
        for k, (pt, rr) in enumerate(zip(sm_pts, sm_rads)):
            tan = (sm_pts[min(k + 1, m - 1)] - sm_pts[max(k - 1, 0)]).normalized()
            lat = tan.cross(fwd).normalized()
            w_r, t_r = max(0.011, rr.x), max(0.010, rr.y)
            ring = []
            for i in range(n_cs):
                th = 2.0 * math.pi * i / n_cs
                cu, su = math.cos(th), math.sin(th)
                cup = -0.22 * t_r * (1.0 - cu * cu) if su < 0 else 0.0
                ring.append(pt + lat * (w_r * cu) + fwd * (-t_r * su + cup))
            rings.append(ring)

        # Keep outer ear rim & spiral hook rich chocolate brown; golden yellow strictly on inner-front curve
        def ear_pal(k: int, i: int) -> str:
            u_k = k / max(1, m - 2)
            if u_k < 0.14:
                return "orange"
            if 0.28 <= u_k <= 0.78 and i in (8, 9, 10):
                return "yellow"
            return "brown"

        body.loft(rings, ear_pal, closed=True, cap_start="orange", cap_end="brown")
        body.sphere(sm_pts[-1], 0.019, 0.015, 0.019, "brown_dk", segs=8, rings=4)
        # Compact golden-yellow inner whorl disc tucked cleanly inside the dark brown spiral frame
        body.sphere((0.194 * side, -0.014, 1.130), 0.032, 0.016, 0.032, "yellow", segs=12, rings=6)
        # Broad sculpted outer brown ear-tip flare integrated cleanly on outer ear arch
        flare_pts = [
            Vector((0.238 * side, -0.006, 1.005)),
            Vector((0.278 * side, 0.000, 1.055)),
            Vector((0.362 * side, 0.014, 1.124)),
            Vector((0.270 * side, 0.004, 1.148)),
            Vector((0.232 * side, 0.000, 1.095)),
        ]
        body.bevel_plate(
            flare_pts,
            Vector((-0.006 * side, 0.030, 0.0)),
            "brown",
            "brown_dk",
            "brown_dk",
            bevel=0.22,
        )
        body.tag = prev_tag

    def _add_raichu_paw(wrist: Vector, side: int):
        """Cute rounded brown-mittened Raichu paw with plump palm and 4 stubby digits."""
        palm_c = wrist + Vector((-0.008 * side, -0.022, 0.002))
        body.sphere(palm_c, 0.036, 0.036, 0.030, "brown", segs=10, rings=5)
        for fi in range(4):
            frac = (fi - 1.5) / 1.5
            f_dir = Vector(((-0.18 + frac * 0.42) * side, -0.78, 0.24 + (1.0 - abs(frac)) * 0.16)).normalized()
            f_base = palm_c + f_dir * 0.018 + Vector((frac * 0.012 * side, 0.0, -abs(frac) * 0.004))
            f_tip = f_base + f_dir * (0.022 if fi in (1, 2) else 0.016)
            body.limb(
                [(f_base, 0.011, 0.011), (f_tip, 0.006, 0.006)],
                "brown_dk",
                segs=6,
                cap_start="brown",
                cap_end="brown_dk",
            )

    def _add_sharp_raichu_bolt(a: Vector, b: Vector, w_a: float, w_b: float, thick: float, pal_face: str, pal_edge: str):
        """Crisp faceted beveled golden lightning-bolt segment clearly visible in front & 3/4 views."""
        tan = b - a
        tan_n = tan.normalized() if tan.length > 1e-6 else Vector((0, 0, 1))
        flat_n = Vector((0.28, -0.96, 0.0)).normalized()
        u = flat_n.cross(tan_n).normalized()
        v = tan_n.cross(u).normalized()
        ext = tan_n * (thick * 0.32)
        va, vb = a - ext, b + ext

        def _ring(pt: Vector, w: float, th: float):
            hw, ht = w * 0.5, th * 0.5
            pts_r = [
                pt + u * hw,
                pt + u * (hw * 0.72) + v * ht,
                pt - u * (hw * 0.72) + v * ht,
                pt - u * hw,
                pt - u * (hw * 0.72) - v * ht,
                pt + u * (hw * 0.72) - v * ht,
            ]
            return [body.vert(p) for p in pts_r]

        ra = _ring(va, w_a, thick)
        rb = _ring(vb, w_b, thick)
        body.face(ra[::-1], pal_face)
        body.face(rb, pal_face)
        for idx in range(6):
            nxt = (idx + 1) % 6
            pk = pal_edge if idx in (0, 2, 3, 5) else pal_face
            body.face((ra[idx], ra[nxt], rb[nxt], rb[idx]), pk)

    # Plump chubby-cheeked Raichu head + vivid golden electric cheek circles
    body.tag = "head"
    body.sphere((0.0, -0.070, 0.696), 0.142, 0.120, 0.054, "orange", segs=14, rings=7)
    for side in (1, -1):
        body.sphere((0.130 * side, -0.084, 0.744), 0.082, 0.076, 0.064, "orange", segs=12, rings=7)
        _add_electric_cheek(Vector((0.144 * side, -0.145, 0.744)), side)

    # Iconic curled spiral chocolate-brown & golden ears deeply seated into skull
    _add_curled_ear(1, "ear_l")
    _add_curled_ear(-1, "ear_r")

    # Plump muscular burnt-orange pear body with broad strictly symmetric snowy-white oval belly
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.140, 0.022, 0.228, 0.208, 0.218),
            (0.205, 0.016, 0.292, 0.268, 0.274),
            (0.280, 0.012, 0.318, 0.294, 0.298),
            (0.360, 0.006, 0.304, 0.280, 0.284),
            (0.440, -0.002, 0.270, 0.246, 0.252),
            (0.520, -0.012, 0.232, 0.208, 0.216),
            (0.595, -0.022, 0.194, 0.172, 0.184),
            (0.665, -0.032, 0.164, 0.144, 0.158),
            (0.735, -0.042, 0.146, 0.130, 0.142),
        ],
        pf=0.90,
        pb=0.98,
    )
    n_torso_segs = 26
    t_half_w = 6
    z_spans = [
        (0.140, 0.36),
        (0.205, 0.68),
        (0.280, 0.84),
        (0.360, 0.88),
        (0.440, 0.84),
        (0.520, 0.74),
        (0.595, 0.62),
        (0.665, 0.46),
        (0.735, 0.30),
    ]
    torso_rings = _curved_belly_rings(torso_sec, z_spans, n_torso_segs, t_half_w)
    belly_set = core.ring_front_set(n_torso_segs, t_half_w)
    back_set = core.ring_back_set(n_torso_segs, 4)

    def _raichu_torso_pal(k: int, i: int) -> str:
        if i in belly_set and 1 <= k <= 6:
            return "cream_sh" if k == 1 else "cream"
        if i in back_set:
            return "orange_dk"
        return "orange_hi" if i in belly_set else "orange"

    body.loft(torso_rings, _raichu_torso_pal, closed=True, cap_start="orange_dk", cap_end="orange")

    # Twin contoured chocolate-brown dorsal stripes hugging the curved back smoothly
    for stripe_z, span_deg in ((0.33, 46.0), (0.45, 42.0)):
        s_rings = []
        for dz in (-0.022, 0.022):
            z_cur = stripe_z + dz
            ring = []
            for idx in range(7):
                a = math.pi * 0.5 + math.radians(-span_deg + 2.0 * span_deg * idx / 6.0)
                ring.append(torso_sec.pt(a, z_cur, grow=0.006))
            for idx in range(6, -1, -1):
                a = math.pi * 0.5 + math.radians(-span_deg + 2.0 * span_deg * idx / 6.0)
                ring.append(torso_sec.pt(a, z_cur, grow=-0.018))
            s_rings.append(ring)
        body.loft(s_rings, "brown", closed=True, cap_start="brown", cap_end="brown")

    # Lively muscular orange arms with brown-mittened 4-fingered paws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.180 * side, -0.026, 0.556), 0.070, 0.068, 0.066, "orange", segs=10, rings=6)
        body.tag = tag
        w_pos = Vector((0.222 * side, -0.238, 0.528))
        body.limb(
            [
                ((0.172 * side, -0.026, 0.556), 0.062, 0.060),
                ((0.256 * side, -0.098, 0.532), 0.054, 0.052),
                ((0.246 * side, -0.176, 0.526), 0.046, 0.044),
                (w_pos, 0.037, 0.035),
            ],
            lambda k, _i: "brown" if k >= 4 else "orange",
            segs=10,
            cap_start="orange",
            cap_end="brown",
            smooth_path=True,
        )
        _add_raichu_paw(w_pos, side)

    # Sturdy orange haunches & long brown/golden-soled rabbit feet grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hx = 0.176 * side
        body.sphere((hx * 0.88, 0.014, 0.238), 0.118, 0.124, 0.110, "orange", segs=12, rings=6)
        body.tag = tag
        body.limb(
            [
                ((hx * 0.90, 0.014, 0.238), 0.108, 0.114),
                ((hx * 1.04, -0.016, 0.136), 0.082, 0.088),
                ((hx * 1.06, 0.012, 0.072), 0.060, 0.066),
                ((hx * 1.06, -0.008, 0.034), 0.054, 0.060),
            ],
            lambda k, _i: "brown" if k >= 4 else "orange",
            segs=10,
            cap_start="orange",
            cap_end="brown",
            smooth_path=True,
        )
        foot_fx = hx * 1.06
        foot_stations = [
            ((foot_fx, 0.042, 0.033), 0.056, 0.033),
            ((foot_fx, -0.042, 0.034), 0.060, 0.034),
            ((foot_fx, -0.145, 0.030), 0.056, 0.030),
            ((foot_fx, -0.228, 0.025), 0.044, 0.025),
            ((foot_fx, -0.268, 0.019), 0.026, 0.018),
        ]
        f_rings = []
        for f_pos, f_rx, f_rz in foot_stations:
            pv = Vector(f_pos)
            ring = []
            for i in range(12):
                th = -math.pi * 0.5 + 2.0 * math.pi * i / 12
                rz_pt = max(0.0, pv.z + f_rz * math.sin(th))
                ring.append(Vector((pv.x + f_rx * math.cos(th), pv.y, rz_pt)))
            f_rings.append(ring)
        body.loft(
            f_rings,
            lambda _k, i: "sole_gold" if i in (0, 1, 2, 10, 11) else ("brown_dk" if i in (5, 6, 7) else "brown"),
            closed=True,
            cap_start="brown",
            cap_end="sole_gold",
        )
        for ti in (-1, 0, 1):
            dx = ti * 0.020 * side
            ty = -0.238 + abs(ti) * 0.014
            t_base = Vector((foot_fx + dx * 0.72, ty + 0.010, 0.020))
            t_tip = Vector((foot_fx + dx * 1.02, ty - 0.042, 0.013))
            body.limb(
                [(t_base, 0.014, 0.013), ((t_base + t_tip) * 0.5, 0.012, 0.011), (t_tip, 0.007, 0.006)],
                lambda k, _i: "sole_gold" if k >= 2 else "brown",
                segs=7,
                cap_start="brown",
                cap_end="sole_gold",
            )

    # Dramatic sweeping dark whip-cord tail ending in a HUGE crisp golden lightning-bolt paddle
    body.tag = "body"
    body.sphere((0.0, 0.215, 0.225), 0.046, 0.046, 0.040, "brown_dk", segs=10, rings=5)
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.205, 0.225), 0.040, 0.040),
            ((0.17, 0.365, 0.195), 0.024, 0.024),
            ((0.36, 0.415, 0.355), 0.020, 0.020),
            ((0.43, 0.315, 0.610), 0.018, 0.018),
            ((0.39, 0.225, 0.835), 0.018, 0.018),
            ((0.41, 0.205, 0.895), 0.018, 0.018),
        ],
        "brown_dk",
        segs=10,
        cap_start="brown_dk",
        cap_end="bolt_glow",
        smooth_path=True,
    )
    body.tag = "bolt_fx"
    prev_mk = body.mat_kind
    body.mat_kind = "gloss"
    # Cohesive crisp beveled golden lightning-bolt paddle cleanly seated on whip-cord tip & facing front/3/4
    paddle_pts = [
        Vector((0.36, 0.220, 0.85)),
        Vector((0.66, 0.145, 0.90)),
        Vector((0.54, 0.175, 1.03)),
        Vector((0.88, 0.095, 1.14)),
        Vector((0.76, 0.115, 1.40)),
        Vector((0.40, 0.195, 1.18)),
        Vector((0.48, 0.180, 1.06)),
        Vector((0.28, 0.230, 0.97)),
    ]
    body.bevel_plate(paddle_pts, Vector((0.024, 0.048, 0.0)), "bolt_glow", "yellow", pal_rim="orange_dk", bevel=0.24)
    body.mat_kind = prev_mk

    core.finalize(body, mat_pal, col, seed=402, jitter=0.026, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.24), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), (0.0, -0.02, 0.68)),
        ("Head", "Body", (0.0, -0.03, 0.68), (0.0, -0.045, 0.94)),
        ("Ear.L", "Head", (0.102, -0.010, 0.844), (0.26, 0.0, 1.16)),
        ("Ear.R", "Head", (-0.102, -0.010, 0.844), (-0.26, 0.0, 1.16)),
        ("Tail", "Body", (0.0, 0.205, 0.225), (0.41, 0.205, 0.895)),
        ("BoltFx", "Tail", (0.39, 0.21, 0.86), (0.76, 0.12, 1.30)),
        ("Arm.L", "Body", (0.180, -0.026, 0.556), (0.222, -0.238, 0.528)),
        ("Arm.R", "Body", (-0.180, -0.026, 0.556), (-0.222, -0.238, 0.528)),
        ("Leg.L", "Root", (0.172, 0.01, 0.24), (0.188, -0.06, 0.03)),
        ("Leg.R", "Root", (-0.172, 0.01, 0.24), (-0.188, -0.06, 0.03)),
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
                "Ear.L": [((0, 1, 0), 12 * s + 4 * twitch)],
                "Ear.R": [((0, 1, 0), -12 * s)],
                "Arm.L": [((1, 0, 0), 8 * s)],
                "Arm.R": [((1, 0, 0), -8 * s)],
                "Tail": [((0, 1, 0), 14 * s), ((0, 0, 1), 8 * c)],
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
                "Tail": [((0, 1, 0), 14 * s)],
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
                    "Ear.L": [((1, 0, 0), 14 * w)],
                    "Ear.R": [((1, 0, 0), 14 * w)],
                    "Tail": [((0, 0, 1), -18 * w)],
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
                "Ear.L": [((1, 0, 0), 14 * blend - 22 * p)],
                "Ear.R": [((1, 0, 0), 14 * blend - 22 * p)],
                "Arm.L": [((1, 0, 0), -34 * p)],
                "Arm.R": [((1, 0, 0), -34 * p)],
                "Tail": [((0, 0, 1), -18 * blend + 26 * math.sin(4 * math.pi * u))],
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
                "Ear.L": [((0, 1, 0), 22 * p)],
                "Ear.R": [((0, 1, 0), -22 * p)],
                "Tail": [((0, 1, 0), 18 * sh)],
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
        ortho_scale=1.72,
        face_target=head_c,
        face_ortho=0.48,
    )


# ======================================================================================
# 5. TITANOJOE (#076 Golem) — ~1.46 m geodesic polygonal granite carapace + battle-stance reptilian limbs
# ======================================================================================
def build_titanojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "rock": "#63676e",
        "rock_dk": "#42454a",
        "rock_deep": "#2b2d31",
        "rock_mid": "#7c818a",
        "rock_hi": "#9ca2ad",
        "olive": "#bfa27c",
        "olive_hi": "#d6ba96",
        "olive_dk": "#8c7252",
        "claw": "#f4f1e8",
    }
    tags = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.43, 0.615)
    head_r = (0.194, 0.186, 0.154)
    face_s = (0.90, 0.84)
    col, mat_pal, body = setup_sculpted_creature(
        "titanojoe",
        "Titanojoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=501,
        pal_main="olive",
        pal_rim="olive",
        face_scale=face_s,
        rim_width=0.009,
        protrude=0.006,
        segs=18,
        rings=10,
    )

    def _build_monolith_shell_core(part: core.Part, center: Vector, rx: float, ry: float, rz: float):
        """Planar-cleaved dark charcoal boulder core ensuring deep watertight crevices."""
        phi = (1.0 + math.sqrt(5.0)) * 0.5
        raw_v = [
            (-1, phi, 0), (1, phi, 0), (-1, -phi, 0), (1, -phi, 0),
            (0, -1, phi), (0, 1, phi), (0, -1, -phi), (0, 1, -phi),
            (phi, 0, -1), (phi, 0, 1), (-phi, 0, -1), (-phi, 0, 1),
        ]
        verts = [Vector(v).normalized() for v in raw_v]
        faces = [
            (0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11),
            (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
            (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9),
            (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1),
        ]
        for _ in range(2):
            edge_mid: dict[tuple[int, int], int] = {}

            def _mid(a: int, b: int) -> int:
                key = (a, b) if a < b else (b, a)
                if key not in edge_mid:
                    edge_mid[key] = len(verts)
                    verts.append((verts[a] + verts[b]).normalized())
                return edge_mid[key]

            next_f = []
            for a, b, c_i in faces:
                mab, mbc, mca = _mid(a, b), _mid(b, c_i), _mid(c_i, a)
                next_f.extend([(a, mab, mca), (mab, b, mbc), (mca, mbc, c_i), (mab, mbc, mca)])
            faces = next_f

        core_verts = [part.vert(center + Vector((v.x * rx * 0.94, v.y * ry * 0.94, v.z * rz * 0.94))) for v in verts]
        for a, b, c_i in faces:
            part.face((core_verts[a], core_verts[b], core_verts[c_i]), "rock_deep")

    def _clip_voronoi_poly(n_dir: Vector, u: Vector, v_ax: Vector, neighbors: list[Vector]) -> list[tuple[float, float]]:
        """Compute exact convex spherical Voronoi polygon in tangent space (u, v_ax)."""
        poly = [(1.35 * math.cos(2.0 * math.pi * k / 18), 1.35 * math.sin(2.0 * math.pi * k / 18)) for k in range(18)]
        for nb in neighbors:
            a = u.dot(nb)
            b = v_ax.dot(nb)
            c = 1.0 - n_dir.dot(nb)
            if abs(a) < 1e-7 and abs(b) < 1e-7:
                continue
            out: list[tuple[float, float]] = []
            m = len(poly)
            if m < 3:
                return []
            for k in range(m):
                p0 = poly[k]
                p1 = poly[(k + 1) % m]
                d0 = a * p0[0] + b * p0[1] - c
                d1 = a * p1[0] + b * p1[1] - c
                if d0 <= 1e-7:
                    out.append(p0)
                if (d0 <= 1e-7) != (d1 <= 1e-7):
                    t = d0 / (d0 - d1)
                    out.append((p0[0] + t * (p1[0] - p0[0]), p0[1] + t * (p1[1] - p0[1])))
            poly = out
        # Deduplicate short edges
        cleaned: list[tuple[float, float]] = []
        for pt in poly:
            if not cleaned or math.hypot(pt[0] - cleaned[-1][0], pt[1] - cleaned[-1][1]) > 0.035:
                cleaned.append(pt)
        if len(cleaned) >= 2 and math.hypot(cleaned[0][0] - cleaned[-1][0], cleaned[0][1] - cleaned[-1][1]) <= 0.035:
            cleaned.pop()
        return cleaned

    def _build_monumental_carapace(part: core.Part, center: Vector, rx: float, ry: float, rz: float):
        """Construct monumental interlocking planar-cleaved slate-grey boulder slabs (zero tiny cobbles)."""
        _build_monolith_shell_core(part, center, rx, ry, rz)

        # 18 large L/R-symmetric geodesic plate centers + 4 virtual port masks (head, arm_l, arm_r, underbelly)
        plate_raw = [
            (0.0, -0.36, 0.93),
            (0.0, 0.30, 0.95),
            (0.68, -0.04, 0.73), (-0.68, -0.04, 0.73),
            (0.64, 0.56, 0.52), (-0.64, 0.56, 0.52),
            (0.0, 0.88, 0.47),
            (0.0, 0.98, -0.04),
            (0.0, 0.78, -0.58),
            (0.48, -0.62, 0.62), (-0.48, -0.62, 0.62),
            (0.86, 0.34, 0.06), (-0.86, 0.34, 0.06),
            (0.62, 0.72, -0.26), (-0.62, 0.72, -0.26),
            (0.54, -0.58, -0.44), (-0.54, -0.58, -0.44),
            (0.0, -0.78, -0.54),
        ]
        port_masks = [
            Vector((0.0, -0.97, 0.06)).normalized(),     # head port
            Vector((0.94, -0.26, -0.02)).normalized(),   # arm_l port
            Vector((-0.94, -0.26, -0.02)).normalized(),  # arm_r port
            Vector((0.0, 0.05, -0.98)).normalized(),     # lower hip underbelly
        ]
        plate_dirs = [Vector(p).normalized() for p in plate_raw]
        all_sites = plate_dirs + port_masks

        def to_shell(d: Vector, s: float) -> Vector:
            return center + Vector((d.x * rx * s, d.y * ry * s, d.z * rz * s))

        sym_light = Vector((0.0, -0.55, 0.835)).normalized()

        for idx, n_dir in enumerate(plate_dirs):
            u, v_ax = core.ortho_frame(n_dir, Vector((0, 0, 1)))
            if u.cross(v_ax).dot(n_dir) < 0:
                u = -u
            neighbors = [s for j, s in enumerate(all_sites) if j != idx]
            poly_2d = _clip_voronoi_poly(n_dir, u, v_ax, neighbors)
            if len(poly_2d) < 3:
                continue

            poly_dirs = [(n_dir + u * s + v_ax * t).normalized() for s, t in poly_2d]
            if (poly_dirs[0] - n_dir).cross(poly_dirs[1] - n_dir).dot(n_dir) < 0:
                poly_dirs.reverse()

            sym_hash = int(round(abs(n_dir.x) * 17.0) + round((n_dir.y + 1.0) * 11.0) + round((n_dir.z + 1.0) * 7.0))
            slab_h = 1.072 if (sym_hash % 3 == 0) else (1.052 if sym_hash % 2 == 0 else 1.036)
            tilt_v = 0.09 if sym_hash % 2 == 0 else -0.07
            cleave_n = (n_dir + v_ax * tilt_v).normalized()

            outer_dirs = [n_dir.lerp(d, 0.90).normalized() for d in poly_dirs]
            inner_dirs = [n_dir.lerp(d, 0.76).normalized() for d in poly_dirs]

            base_ring = [to_shell(d, 0.89) for d in outer_dirs]
            mid_ring = [to_shell(d, 1.005) for d in outer_dirs]

            # Project top ring onto planar cleaved boulder face (harmonizing with bouldajoe/gravelerjoe)
            apex_pt = to_shell(n_dir, slab_h)
            top_ring = []
            for d in inner_dirs:
                p_raw = to_shell(d, slab_h)
                off = (p_raw - apex_pt).dot(cleave_n)
                top_ring.append(p_raw - cleave_n * (off * 0.82))

            lit = Vector((abs(cleave_n.x), cleave_n.y, cleave_n.z)).dot(sym_light)
            if lit > 0.38:
                pal_top, pal_bev = "rock_hi", "rock_mid"
            elif lit < -0.36:
                pal_top, pal_bev = "rock_dk", "rock_deep"
            elif lit > 0.02:
                pal_top, pal_bev = "rock_mid", "rock"
            else:
                pal_top, pal_bev = "rock", "rock_dk"

            part.loft([base_ring, mid_ring], "rock_deep", closed=True)
            vr_top = part.loft([mid_ring, top_ring], pal_bev, closed=True)
            part.fan(vr_top[-1], apex_pt, pal_top)

    # Fierce armored warm-earth lizard head jutting forward with overhanging angular brow & solid jaw
    body.tag = "head"
    body.limb(
        [
            ((0.0, -0.08, 0.60), 0.228, 0.182),
            ((0.0, -0.25, 0.615), 0.205, 0.166),
            ((0.0, -0.39, 0.615), 0.182, 0.150),
        ],
        "olive_dk",
        segs=12,
        cap_start="olive_dk",
        cap_end="olive",
        smooth_path=False,
    )
    # Heavy sculpted reptilian lower jaw & solid chin (no thin floating donut)
    jaw_pts = [
        Vector((-0.118, -0.515, 0.542)),
        Vector((0.0, -0.558, 0.526)),
        Vector((0.118, -0.515, 0.542)),
        Vector((0.150, -0.392, 0.502)),
        Vector((0.0, -0.382, 0.488)),
        Vector((-0.150, -0.392, 0.502)),
    ]
    body.bevel_plate(jaw_pts, Vector((0.0, 0.130, 0.042)), "olive", "olive_dk", "olive_hi", bevel=0.28)
    # Heavy overhanging angular brow shelf & temple armor crests harmonizing with bouldajoe/gravelerjoe
    glab_pts = [
        Vector((-0.044, -0.606, 0.722)),
        Vector((0.0, -0.624, 0.710)),
        Vector((0.044, -0.606, 0.722)),
        Vector((0.036, -0.544, 0.782)),
        Vector((-0.036, -0.544, 0.782)),
    ]
    body.bevel_plate(glab_pts, Vector((0.0, 0.098, -0.022)), "olive_hi", "olive_dk", "olive", bevel=0.26)
    for side in (1, -1):
        brow_pts = [
            Vector((0.000 * side, -0.614, 0.716)),
            Vector((0.124 * side, -0.582, 0.742)),
            Vector((0.204 * side, -0.484, 0.762)),
            Vector((0.186 * side, -0.370, 0.788)),
            Vector((0.092 * side, -0.436, 0.782)),
            Vector((0.000 * side, -0.546, 0.768)),
        ]
        body.bevel_plate(brow_pts, Vector((0.014 * side, 0.092, -0.048)), "olive_hi", "olive_dk", "olive", bevel=0.24)
        cheek_pts = [
            Vector((0.146 * side, -0.512, 0.628)),
            Vector((0.208 * side, -0.432, 0.622)),
            Vector((0.200 * side, -0.372, 0.538)),
            Vector((0.126 * side, -0.472, 0.530)),
        ]
        body.bevel_plate(cheek_pts, Vector((-0.034 * side, 0.068, 0.0)), "olive", "olive_dk", "olive_dk", bevel=0.24)
        crest_pts = [
            Vector((0.140 * side, -0.456, 0.748)),
            Vector((0.196 * side, -0.416, 0.752)),
            Vector((0.214 * side, -0.330, 0.790)),
            Vector((0.158 * side, -0.354, 0.796)),
        ]
        body.bevel_plate(crest_pts, Vector((0.0, 0.046, -0.044)), "olive_hi", "olive_dk", "olive", bevel=0.24)

    # Monumental geodesic armored slate-grey boulder shell
    shell_part = core.Part("Titanojoe_Shell")
    shell_part.tag = "body"
    shell_c = Vector((0.0, 0.11, 0.61))
    _build_monumental_carapace(shell_part, shell_c, 0.495, 0.450, 0.440)
    core.finalize(shell_part, mat_pal, col, seed=502, jitter=0.022, shade_min=0.64, faceted=True)

    # Massive muscular 3-clawed lizard arms seated cleanly in armored shell shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.36 * side, -0.04, 0.605), 0.148, 0.148, 0.142, "rock_dk", segs=8, rings=5)
        body.tag = tag
        sh_p = Vector((0.39 * side, -0.04, 0.605))
        el_p = Vector((0.59 * side, -0.14, 0.565))
        wr_p = Vector((0.49 * side, -0.37, 0.545))
        body.limb(
            [
                (sh_p - Vector((0.04 * side, 0.0, 0.0)), 0.154, 0.148),
                ((sh_p + el_p) * 0.5 + Vector((0.02 * side, 0.0, 0.015)), 0.152, 0.144),
                (el_p, 0.144, 0.136),
                ((el_p + wr_p) * 0.5 + Vector((0.015 * side, -0.01, 0.01)), 0.136, 0.128),
                (wr_p, 0.126, 0.120),
            ],
            "olive",
            segs=8,
            cap_start="olive_dk",
            cap_end="olive_dk",
            smooth_path=False,
        )
        # Planar-faceted dorsal forearm armor ridge
        fore_pts = [
            Vector((0.56 * side, -0.12, 0.64)),
            Vector((0.63 * side, -0.18, 0.63)),
            Vector((0.56 * side, -0.35, 0.61)),
            Vector((0.48 * side, -0.28, 0.62)),
        ]
        body.bevel_plate(fore_pts, Vector((-0.02 * side, 0.0, -0.06)), "olive_hi", "olive_dk", "olive", bevel=0.24)
        body.sculpted_claw_hand(
            wrist=wr_p,
            forward=(-0.22 * side, -0.94, -0.16),
            up=(0.0, 0.16, 0.98),
            side=(0.96 * side, -0.22, 0.0),
            radius=0.122,
            pal_hand="olive_dk",
            pal_claw="claw",
            fingers=3,
        )

    # Thick columnar 3-clawed reptilian legs seated into lower shell hip ports
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.315 * side, 0.04, 0.25), 0.172, 0.172, 0.156, "olive_dk", segs=8, rings=5)
        add_biped_leg(body, side, tag, 0.320, 0.25, 0.11, 0.162, 0.146, 0.132, "olive", "olive_dk", "claw", (0.222, 0.276, 0.098), 3)

    # Sturdy tapered warm-earth reptilian stubby tail emerging from lower rear carapace
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.32, 0.32), 0.135, 0.118),
            ((0.0, 0.48, 0.29), 0.098, 0.086),
            ((0.0, 0.62, 0.26), 0.056, 0.048),
            ((0.0, 0.72, 0.24), 0.016, 0.014),
        ],
        "olive_dk",
        segs=8,
        cap_start="olive_dk",
        cap_end="olive",
        smooth_path=False,
    )

    core.finalize(body, mat_pal, col, seed=503, jitter=0.030, shade_min=0.72)

    _min_z = min(v.co.z for o in col.objects if o.type == "MESH" for v in o.data.vertices)
    _dz = max(0.0, -_min_z + 0.002)
    if _dz > 0.0:
        for o in col.objects:
            if o.type == "MESH":
                for v in o.data.vertices:
                    v.co.z += _dz

    bones = [
        ("Root", None, (0.0, 0.04, 0.30 + _dz), (0.0, 0.04, 0.52 + _dz)),
        ("Body", "Root", (0.0, 0.06, 0.52 + _dz), (0.0, 0.06, 0.98 + _dz)),
        ("Head", "Body", (0.0, -0.26, 0.64 + _dz), (0.0, -0.40, 0.86 + _dz)),
        ("Tail", "Body", (0.0, 0.34, 0.32 + _dz), (0.0, 0.66, 0.25 + _dz)),
        ("Arm.L", "Body", (0.40, -0.04, 0.605 + _dz), (0.49, -0.37, 0.545 + _dz)),
        ("Arm.R", "Body", (-0.40, -0.04, 0.605 + _dz), (-0.49, -0.37, 0.545 + _dz)),
        ("Leg.L", "Root", (0.315, 0.04, 0.25 + _dz), (0.342, -0.03, 0.03 + _dz)),
        ("Leg.R", "Root", (-0.315, 0.04, 0.25 + _dz), (-0.342, -0.03, 0.03 + _dz)),
    ]
    arm = core.build_armature_from_spec("Titanojoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {"root": "Root", "body": "Body", "head": "Head", "tail": "Tail", "arm_l": "Arm.L", "arm_r": "Arm.R", "leg_l": "Leg.L", "leg_r": "Leg.R"}
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 5.5 * s), ((0, 0, 1), 5 * c)],
                "Head": [((1, 0, 0), -5.0 * s), ((0, 0, 1), 8 * c)],
                "Tail": [((0, 0, 1), 10 * s)],
                "Arm.L": [((1, 0, 0), 14 * s), ((0, 1, 0), 6 * c)],
                "Arm.R": [((1, 0, 0), -14 * s), ((0, 1, 0), -6 * c)],
                "Leg.L": [((1, 0, 0), 5 * s)],
                "Leg.R": [((1, 0, 0), -5 * s)],
            },
            (0, 0, 0.020 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 6.0 * s), ((1, 0, 0), 5)],
                "Tail": [((0, 0, 1), -10 * s)],
                "Leg.L": [((1, 0, 0), 24 * s)],
                "Leg.R": [((1, 0, 0), -24 * s)],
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
                    "Body": [((1, 0, 0), -18 * w)],
                    "Head": [((1, 0, 0), 10 * w)],
                    "Tail": [((1, 0, 0), -12 * w)],
                    "Arm.L": [((1, 0, 0), 30 * w), ((0, 1, 0), -22 * w)],
                    "Arm.R": [((1, 0, 0), 30 * w), ((0, 1, 0), 22 * w)],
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
                "Body": [((1, 0, 0), -18 * blend + 28 * p)],
                "Head": [((1, 0, 0), 10 * blend - 16 * p)],
                "Tail": [((1, 0, 0), -12 * blend + 16 * p)],
                "Arm.L": [((1, 0, 0), 30 * blend - 72 * p), ((0, 1, 0), -22 * blend), ((0, 0, 1), 22 * p)],
                "Arm.R": [((1, 0, 0), 30 * blend - 72 * p), ((0, 1, 0), 22 * blend), ((0, 0, 1), -22 * p)],
                "Leg.L": [((1, 0, 0), -14 * blend + 20 * p)],
                "Leg.R": [((1, 0, 0), -14 * blend + 20 * p)],
            },
            (0, -0.26 * p + 0.09 * blend, 0.09 * p + 0.04 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p), ((0, 0, 1), 8 * sh)],
                "Head": [((1, 0, 0), -14 * p), ((0, 0, 1), -10 * sh)],
                "Tail": [((0, 0, 1), 14 * sh)],
                "Arm.L": [((0, 1, 0), -24 * p)],
                "Arm.R": [((0, 1, 0), 24 * p)],
                "Leg.L": [((1, 0, 0), 10 * p)],
                "Leg.R": [((1, 0, 0), 10 * p)],
            },
            (0, 0.14 * p, 0.025 * p),
        )

    bake_and_finish(
        "titanojoe",
        col,
        arm,
        [("Idle", 2.6, idle), ("Walk", 0.95, walk), ("Attack", 1.0, attack), ("Hit", 0.7, hit)],
        "Root",
        target_z=0.62,
        ortho_scale=1.74,
        face_target=head_c,
        face_ortho=0.56,
    )


# ======================================================================================
# 6. GALEJOE (#018 Pidgeot) — ~1.52 m tan-brown & cream Pidgeot with crimson-gold crest
# ======================================================================================
def build_galejoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "tan": "#b57e46",
        "brown_hi": "#cc965a",
        "brown_dk": "#6b4320",
        "cream": "#fbf0d4",
        "cream_sh": "#e6d4aa",
        "wing_cream": "#f2e4bd",
        "crest_red": "#e33b2e",
        "crest_red_hi": "#f86454",
        "crest_red_dk": "#ab2118",
        "crest_gold": "#f7d442",
        "crest_gold_dk": "#cfa222",
        "tail_red": "#dc3d2d",
        "mask_blk": "#1d1a24",
        "gold": "#edb538",
        "gold_hi": "#fad264",
        "gold_dk": "#bf881c",
        "talon_claw": "#242029",
        "beak_yel": "#f0b938",
        "beak_hi": "#fad366",
        "beak_dk": "#bd861e",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    head_c = (0.0, -0.22, 1.00)
    head_r = (0.172, 0.184, 0.152)
    face_s = (0.86, 0.82)
    col, mat_pal, body = setup_sculpted_creature(
        "galejoe",
        "Galejoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=601,
        pal_main="tan",
        pal_rim=None,
        face_scale=face_s,
        rim_width=0.008,
        protrude=0.007,
        segs=18,
        rings=10,
    )

    def _add_volumetric_crest_plume(pts_raw, w_vals, h_vals, p_top, p_bot):
        """Swept volumetric faceted crest plume (matches v43 pidgeottojoe & v44 aerojoe craft)."""
        pts = core.catmull([Vector(p) for p in pts_raw], samples=3)
        ws = core.catmull([Vector((w, 0.0, 0.0)) for w in w_vals], samples=3)
        hs = core.catmull([Vector((h, 0.0, 0.0)) for h in h_vals], samples=3)
        m = len(pts)
        rings = []
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, Vector((0, 0, 1)))
            if u.x < 0:
                u = -u
            hw = max(0.006, ws[i].x * 0.5)
            ht = max(0.005, hs[i].x * 0.5)
            rings.append(
                [
                    p + u * hw - v * (ht * 0.12),
                    p + u * (hw * 0.52) + v * (ht * 0.72),
                    p + v * ht,
                    p - u * (hw * 0.52) + v * (ht * 0.72),
                    p - u * hw - v * (ht * 0.12),
                    p - u * (hw * 0.45) - v * (ht * 0.76),
                    p + u * (hw * 0.45) - v * (ht * 0.76),
                ]
            )
        vr = body.loft(rings, lambda _k, idx: p_top if idx in (0, 1, 2, 3) else p_bot, cap_start=p_bot)
        tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else Vector((0, 1, -0.3))
        body.fan(vr[-1], pts[-1] + tan_end * 0.024, p_top)

    def _add_pidgeot_beak():
        """Crisp chiseled hooked golden raptor beak cleanly below Joe's chin (z <= 0.896)."""
        upper_pts = [
            Vector((0.0, -0.275, 0.894)),
            Vector((0.0, -0.352, 0.892)),
            Vector((0.0, -0.422, 0.874)),
            Vector((0.0, -0.466, 0.834)),
        ]
        u_w = (0.058, 0.040, 0.022, 0.004)
        u_h = (0.028, 0.022, 0.015, 0.004)
        rings = []
        for i, (p, hw, hh) in enumerate(zip(upper_pts, u_w, u_h)):
            tan = upper_pts[min(i + 1, 3)] - upper_pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, Vector((0, 0, 1)))
            if u.x < 0:
                u = -u
            rings.append(
                [
                    p + v * hh,
                    p + u * hw - v * (hh * 0.25),
                    p - v * (hh * 0.45),
                    p - u * hw - v * (hh * 0.25),
                ]
            )
        vr = body.loft(rings, lambda _k, idx: "beak_hi" if idx in (0, 3) else "beak_yel", closed=True, cap_start="beak_dk")
        body.fan(vr[-1], upper_pts[-1] + Vector((0.0, -0.010, -0.012)), "beak_dk")

        lower_pts = [
            Vector((0.0, -0.275, 0.870)),
            Vector((0.0, -0.342, 0.866)),
            Vector((0.0, -0.394, 0.860)),
        ]
        l_w = (0.040, 0.026, 0.009)
        l_h = (0.015, 0.011, 0.004)
        l_rings = []
        for i, (p, hw, hh) in enumerate(zip(lower_pts, l_w, l_h)):
            tan = lower_pts[min(i + 1, 2)] - lower_pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, Vector((0, 0, 1)))
            if u.x < 0:
                u = -u
            l_rings.append([p + v * (hh * 0.3), p + u * hw, p - v * hh, p - u * hw])
        body.loft(l_rings, "beak_dk", closed=True, cap_start="beak_dk", cap_end="beak_dk")

    # Regal eagle-like Gen-1 Pidgeot head: cream throat/cheeks, sleek black eye-streamers, hooked golden beak
    body.tag = "head"
    body.sphere((0.0, -0.235, 0.896), 0.104, 0.096, 0.046, "cream", segs=12, rings=6)
    prev_mk = body.mat_kind
    body.mat_kind = "gloss"
    _add_pidgeot_beak()
    body.mat_kind = prev_mk

    for side in (1, -1):
        body.sphere((0.102 * side, -0.215, 0.946), 0.066, 0.078, 0.056, "cream", segs=10, rings=6)
        # Sleek contour-hugging black raptor eye-streamer tucked cleanly inside temple surface
        st_pts = [
            Vector((0.122 * side, -0.282, 1.026)),
            Vector((0.150 * side, -0.218, 1.016)),
            Vector((0.120 * side, -0.148, 0.988)),
        ]
        st_rads = [(0.014, 0.007), (0.016, 0.008), (0.006, 0.004)]
        st_rings = []
        for i, (p, (rw, rh)) in enumerate(zip(st_pts, st_rads)):
            tan = st_pts[min(i + 1, 2)] - st_pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, Vector((side, 0, 0)))
            st_rings.append(core.axis_ring(p, u, v, rw, rh, 6))
        body.loft(st_rings, "mask_blk", closed=True, cap_start="mask_blk", cap_end="mask_blk")

        hk_pts = [
            Vector((0.126 * side, -0.264, 1.000)),
            Vector((0.150 * side, -0.204, 0.970)),
            Vector((0.120 * side, -0.152, 0.944)),
        ]
        hk_rads = [(0.011, 0.006), (0.013, 0.007), (0.006, 0.004)]
        hk_rings = []
        for i, (p, (rw, rh)) in enumerate(zip(hk_pts, hk_rads)):
            tan = hk_pts[min(i + 1, 2)] - hk_pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, Vector((side, 0, 0)))
            hk_rings.append(core.axis_ring(p, u, v, rw, rh, 6))
        body.loft(hk_rings, "mask_blk", closed=True, cap_start="mask_blk", cap_end="mask_blk")

    # Longer, dramatic sweeping multi-layered golden-and-crimson head crest flowing gracefully backward (zero gaps!)
    _add_volumetric_crest_plume(
        [(0.0, -0.228, 1.062), (0.0, -0.055, 1.202), (0.0, 0.225, 1.242), (0.0, 0.560, 1.155), (0.0, 0.840, 1.020)],
        [0.128, 0.162, 0.142, 0.088, 0.018],
        [0.106, 0.128, 0.108, 0.068, 0.014],
        "crest_red",
        "crest_red_dk",
    )
    _add_volumetric_crest_plume(
        [(0.0, -0.244, 1.076), (0.0, -0.095, 1.258), (0.0, 0.205, 1.326), (0.0, 0.575, 1.245), (0.0, 0.895, 1.105)],
        [0.098, 0.126, 0.114, 0.072, 0.016],
        [0.074, 0.092, 0.078, 0.048, 0.012],
        "crest_red_hi",
        "crest_red",
    )
    for side in (1, -1):
        _add_volumetric_crest_plume(
            [
                (0.048 * side, -0.232, 1.066),
                (0.078 * side, -0.075, 1.215),
                (0.108 * side, 0.185, 1.256),
                (0.132 * side, 0.495, 1.162),
                (0.152 * side, 0.770, 1.015),
            ],
            [0.088, 0.116, 0.104, 0.066, 0.014],
            [0.066, 0.082, 0.068, 0.044, 0.010],
            "crest_gold",
            "crest_gold_dk",
        )
        _add_volumetric_crest_plume(
            [
                (0.076 * side, -0.208, 1.046),
                (0.112 * side, -0.045, 1.158),
                (0.146 * side, 0.175, 1.175),
                (0.174 * side, 0.440, 1.072),
                (0.194 * side, 0.670, 0.925),
            ],
            [0.078, 0.102, 0.090, 0.056, 0.012],
            [0.058, 0.072, 0.060, 0.038, 0.010],
            "crest_red",
            "crest_red_dk",
        )

    # Sculpted arched cream breast with crisp faceted feather contour & symmetric warm-brown mantle
    body.tag = "body"
    segs_t = 20
    t_half_w = 4
    torso_sec = core.Sec(
        [
            (0.30, 0.14, 0.154, 0.146, 0.164),
            (0.39, 0.09, 0.224, 0.208, 0.214),
            (0.50, 0.02, 0.272, 0.252, 0.250),
            (0.62, -0.06, 0.286, 0.266, 0.256),
            (0.73, -0.12, 0.252, 0.228, 0.226),
            (0.83, -0.16, 0.188, 0.164, 0.172),
            (0.91, -0.19, 0.136, 0.118, 0.132),
            (0.97, -0.21, 0.112, 0.100, 0.114),
        ],
        pf=0.89,
        pb=1.0,
    )
    z_spans = [
        (0.30, 0.56),
        (0.39, 0.84),
        (0.50, 0.96),
        (0.62, 1.00),
        (0.73, 0.92),
        (0.83, 0.78),
        (0.91, 0.64),
        (0.97, 0.54),
    ]
    torso_rings = _curved_belly_rings(torso_sec, z_spans, segs_t, t_half_w)
    chest_set = core.ring_front_set(segs_t, t_half_w)
    back_set = core.ring_back_set(segs_t, 3)

    def _gale_torso_pal(k: int, i: int) -> str:
        if i in chest_set:
            return "cream_sh" if (k == 0 or core.ring_sym_dist(i, segs_t) == t_half_w) else "cream"
        if i in back_set:
            return "brown_dk"
        return "brown_hi" if k >= 4 and core.ring_sym_dist(i, segs_t) == t_half_w + 1 else "tan"

    body.loft(torso_rings, _gale_torso_pal, closed=True, cap_start="brown_dk", cap_end="cream")
    # Sculpted arched cream breast contour plumage & symmetric shoulder caps
    body.sphere((0.0, -0.205, 0.820), 0.140, 0.096, 0.068, "cream", segs=12, rings=5)
    for idx in range(7):
        ang = (idx - 3) * 0.25
        bx = math.sin(ang) * 0.162
        by = -math.cos(ang) * 0.214 - 0.056
        tx = math.sin(ang) * 0.196
        ty = -math.cos(ang) * 0.262 - 0.022
        _add_curved_blade(
            body,
            Vector((bx, by, 0.725)),
            Vector((bx * 0.45 + tx * 0.55, by * 0.45 + ty * 0.55 - 0.014, 0.625)),
            Vector((tx, ty, 0.530 + abs(idx - 3) * 0.014)),
            0.114,
            0.122,
            0.016,
            "cream",
            "cream",
            up_hint=Vector((math.sin(ang), -math.cos(ang), 0.18)).normalized(),
        )
    for side in (1, -1):
        body.sphere((0.182 * side, -0.065, 0.795), 0.116, 0.108, 0.096, "tan", segs=10, rings=5)

    # Grander multi-tiered soaring brown-and-cream shingled wings (proud 8-sided wing spars over slim 0.0075m membranes, zero clipping!)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        s_w = Vector((0.172 * side, -0.055, 0.800))
        e_w = Vector((0.395 * side, -0.020, 0.990))
        w_w = Vector((0.640 * side, 0.025, 1.175))
        t_w = Vector((1.165 * side, 0.165, 1.395))
        body.sphere(s_w, 0.098, 0.092, 0.084, "tan", segs=10, rings=5)
        # Proud 8-sided leading wing spar
        body.limb(
            [
                (s_w + Vector((0, 0.006, -0.004)), 0.054, 0.046),
                (e_w + Vector((0, 0.006, -0.004)), 0.044, 0.038),
                (w_w + Vector((0, 0.006, -0.004)), 0.034, 0.028),
                (t_w + Vector((0, 0.004, -0.002)), 0.015, 0.013),
            ],
            "brown_hi",
            segs=8,
            cap_start="tan",
            cap_end="brown_dk",
            smooth_path=True,
        )
        # Slim 0.0075m cambered upper-wing covert membrane bridging spar to trailing covert line
        c_out = [
            [s_w + Vector((0, -0.004, 0.010)), e_w + Vector((0, -0.004, 0.010)), w_w + Vector((0, -0.004, 0.010)), t_w + Vector((0, -0.002, 0.004))],
            [Vector((0.22 * side, 0.13, 0.65)), Vector((0.41 * side, 0.16, 0.78)), Vector((0.61 * side, 0.19, 0.92)), t_w + Vector((-0.03 * side, 0.04, -0.05))],
        ]
        c_in = [[p + Vector((0.0, 0.0075, -0.002)) for p in row] for row in c_out]
        body.shell(c_out, c_in, "tan", "wing_cream", pal_rim="brown_dk")

        # Tier 3 (rear shingle layer, deepest Y): 8 sweeping soaring primary flight feathers
        for idx in range(8):
            u = idx / 7.0
            base_p = w_w.lerp(t_w, u * 0.90) + Vector((0.0, 0.036 + idx * 0.006, -0.016))
            ang_out = 0.24 + (1.0 - u) * 0.52
            f_len = 0.52 - abs(u - 0.34) * 0.12
            tip_p = base_p + Vector((math.cos(ang_out) * f_len * side, 0.16 + idx * 0.007, math.sin(ang_out) * f_len * 0.84 - u * 0.24))
            mid_p = base_p.lerp(tip_p, 0.52) + Vector((0.0, -0.012, 0.022))
            _add_curved_blade(
                body,
                base_p,
                mid_p,
                tip_p,
                0.106,
                0.120,
                0.018,
                "wing_cream" if idx < 5 else "tan",
                "cream_sh",
                up_hint=Vector((0.0, -1.0, 0.15)),
            )

        # Tier 2 (middle shingle layer): 7 lush brown-and-cream secondary flight feathers staggered in front of Tier 3
        for idx in range(7):
            u = idx / 6.0
            base_p = s_w.lerp(w_w, 0.08 + u * 0.88) + Vector((0.0, 0.024 + idx * 0.005, -0.034))
            tip_p = base_p + Vector((0.17 * side, 0.16 + idx * 0.006, -0.40 + u * 0.06))
            mid_p = base_p.lerp(tip_p, 0.52) + Vector((0.0, -0.010, 0.020))
            _add_curved_blade(
                body,
                base_p,
                mid_p,
                tip_p,
                0.122,
                0.138,
                0.018,
                "wing_cream",
                "cream_sh",
                up_hint=Vector((0.0, -1.0, 0.15)),
            )

        # Tier 1 (front shingle layer): 7 scalloped chestnut-brown upper covert feathers hugging leading spar
        for idx in range(7):
            u = idx / 6.0
            base_p = (s_w.lerp(w_w, u * 1.10) if u < 0.72 else w_w.lerp(t_w, (u - 0.72) / 0.28 * 0.45)) + Vector((0.0, 0.004 + idx * 0.004, -0.006))
            tip_p = base_p + Vector((0.11 * side, 0.095 + idx * 0.005, -0.21 + u * 0.04))
            mid_p = base_p.lerp(tip_p, 0.52) + Vector((0.0, -0.010, 0.018))
            _add_curved_blade(
                body,
                base_p,
                mid_p,
                tip_p,
                0.116,
                0.128,
                0.018,
                "brown_hi" if idx % 2 == 0 else "tan",
                "brown_dk",
                up_hint=Vector((0.0, -1.0, 0.2)),
            )

    # Sweeping crimson tail fan (9 cleanly staggered crimson & gold-accented plumes, parented to Body!)
    body.tag = "tail"
    body.sphere((0.0, 0.18, 0.37), 0.094, 0.086, 0.070, "brown_dk", segs=10, rings=5)
    for idx in range(9):
        ang = (idx - 4) * 0.195
        y_stag = abs(idx - 4) * 0.006
        tx = math.sin(ang) * 0.54
        ty = 0.68 + math.cos(ang) * 0.09 + y_stag
        tz = 0.26 - abs(idx - 4) * 0.016
        _add_curved_blade(
            body,
            Vector((tx * 0.20, 0.18 + y_stag, 0.38)),
            Vector((tx * 0.62, 0.42 + y_stag, 0.33)),
            Vector((tx, ty, tz)),
            0.124,
            0.152,
            0.022,
            "tail_red" if 1 <= idx <= 7 else "crest_red_dk",
            "brown_dk",
            up_hint=Vector((0.0, -1.0, 0.25)),
        )

    # Sturdy teardrop feathered cream/tan thighs & fierce 3-talon golden raptor feet grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.128 * side, 0.01, 0.36), 0.084, 0.086, 0.080, "tan", segs=10, rings=5)
        body.tag = tag
        thigh_pts = [
            Vector((0.132 * side, 0.010, 0.380)),
            Vector((0.138 * side, 0.004, 0.315)),
            Vector((0.142 * side, -0.006, 0.245)),
            Vector((0.142 * side, -0.018, 0.200)),
        ]
        thigh_r = ((0.092, 0.096), (0.098, 0.102), (0.072, 0.074), (0.044, 0.046))
        t_rings = [core.ellipse_ring(p.x, p.y, p.z, rx, ry, 12) for p, (rx, ry) in zip(thigh_pts, thigh_r)]
        body.loft(t_rings, lambda k, _i: "cream" if k >= 2 else "tan", closed=True, cap_start="brown_dk", cap_end="cream_sh")
        body.limb(
            [
                ((0.142 * side, -0.016, 0.220), 0.048, 0.048),
                ((0.142 * side, 0.014, 0.115), 0.038, 0.040),
                ((0.142 * side, -0.018, 0.032), 0.038, 0.044),
            ],
            "gold",
            segs=8,
            cap_start="cream_sh",
            cap_end="gold_dk",
            smooth_path=True,
        )
        body.sphere((0.142 * side, -0.020, 0.032), 0.042, 0.046, 0.030, "gold", segs=8, rings=4)
        for ang in (-0.42, 0.0, 0.42):
            dx = math.sin(ang) * 0.082
            dy = -0.092 * math.cos(ang)
            mid_pt = (0.142 * side + dx * 0.58, -0.026 + dy * 0.58, 0.032)
            tip_pt = (0.142 * side + dx, -0.026 + dy, 0.016)
            body.limb(
                [((0.142 * side, -0.026, 0.030), 0.020, 0.020), (mid_pt, 0.017, 0.017), (tip_pt, 0.012, 0.012)],
                "gold_hi",
                segs=6,
                cap_end="gold_dk",
                smooth_path=False,
            )
            body.cone(tip_pt, (0.142 * side + dx * 1.40, -0.026 + dy * 1.44, 0.002), 0.013, "talon_claw", segs=6)
        body.limb(
            [((0.142 * side, 0.004, 0.030), 0.018, 0.018), ((0.142 * side, 0.056, 0.018), 0.013, 0.013)],
            "gold_dk",
            segs=6,
            cap_end="gold_dk",
            smooth_path=False,
        )
        body.cone((0.142 * side, 0.054, 0.018), (0.142 * side, 0.094, 0.002), 0.014, "talon_claw", segs=6)

    core.finalize(body, mat_pal, col, seed=602, jitter=0.026, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.02, 0.38), (0.0, 0.02, 0.56)),
        ("Body", "Root", (0.0, 0.02, 0.56), (0.0, -0.16, 0.90)),
        ("Head", "Body", (0.0, -0.19, 0.92), (0.0, -0.22, 1.18)),
        ("Wing.L", "Body", (0.175, -0.055, 0.80), (0.94, 0.16, 1.24)),
        ("Wing.R", "Body", (-0.175, -0.055, 0.80), (-0.94, 0.16, 1.24)),
        ("Tail", "Body", (0.0, 0.18, 0.37), (0.0, 0.54, 0.25)),
        ("Leg.L", "Root", (0.130, 0.01, 0.37), (0.142, -0.02, 0.03)),
        ("Leg.R", "Root", (-0.130, 0.01, 0.37), (-0.142, -0.02, 0.03)),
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
        "gengar_deep": "#18072e",
        "gengar_dk": "#321459",
        "gengar": "#4f2682",
        "gengar_hi": "#6e3ca8",
        "teeth": "#f6f4ff",
        "teeth_sh": "#d8d4ec",
        "claw": "#dcd6f0",
    }
    tags = ["root", "body", "head", "collar_a", "collar_b", "tail", "flame_tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    body_c = (0.0, 0.02, 0.45)
    body_r = (0.485, 0.412, 0.410)
    head_c = (0.0, body_c[1] - body_r[1], 0.46)

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Spectrajoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Spectrajoe_Face")

    body = core.Part("Spectrajoe_Body")
    face_s = (0.82, 0.80)
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Spectrajoe_Face",
        center=body_c,
        radius_xyz=body_r,
        face_scale=face_s,
        bone_tag="body",
        rim_part=body,
        rim_pal="gengar",
        rim_width=0.008,
        protrude=0.006,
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

    def _surf_ellipsoid(u: float, v: float, out: float = 0.0) -> Vector:
        su, cu = math.sin(u), math.cos(u)
        sv, cv = math.sin(v), math.cos(v)
        px = body_c[0] + body_r[0] * su * cv
        py = body_c[1] - body_r[1] * cu * cv
        pz = body_c[2] + body_r[2] * sv
        if out == 0.0:
            return Vector((px, py, pz))
        nrm = Vector((su * cv / body_r[0], -cu * cv / body_r[1], sv / body_r[2])).normalized()
        return Vector((px, py, pz)) + nrm * out

    def _add_dorsal_fin(base: Vector, mid: Vector, tip: Vector, w_base: float, th_base: float, pal_hi: str, pal_lo: str):
        """Build a sleek broad-based serrated shadow-fin spike deeply rooted in crown/spine."""
        pts = [base, base.lerp(mid, 0.52), mid, tip]
        envs = [(1.0, 1.0), (0.78, 0.80), (0.48, 0.50), (0.06, 0.06)]
        rings = []
        for idx, (p, (ew, et)) in enumerate(zip(pts, envs)):
            tan = pts[min(idx + 1, 3)] - pts[max(idx - 1, 0)]
            u_s, v_s = core.ortho_frame(tan, Vector((1.0, 0.0, 0.0)))
            hw, ht = w_base * 0.5 * ew, th_base * 0.5 * et
            rings.append(
                [
                    p + u_s * hw,
                    p + v_s * ht,
                    p - u_s * hw,
                    p - v_s * (ht * 0.85),
                    p - u_s * (hw * 0.45) - v_s * (ht * 0.65),
                    p + u_s * (hw * 0.45) - v_s * (ht * 0.65),
                ]
            )
        vr = body.loft(rings, lambda _k, i: pal_hi if i in (0, 1, 2) else pal_lo, closed=True, cap_start=pal_lo)
        tan_end = (tip - mid).normalized()
        body.fan(vr[-1], tip + tan_end * 0.016, pal_hi)

    # Sleek, menacing dark-violet phantom torso tapering cleanly into muscular short legs (smooth cranium dome)
    body.tag = "body"
    body.sphere(body_c, body_r[0], body_r[1], body_r[2], "gengar", segs=20, rings=12)
    body.sphere((0.0, 0.11, 0.27), 0.492, 0.320, 0.220, "gengar_dk", segs=18, rings=8)

    # Crisp mischievous curved crescent white toothy grin sculpted cleanly BELOW Joe's chin (ZERO face clipping!)
    v_face_max = math.radians(44.0) * face_s[1]
    u_grin_max = 0.48
    n_arc = 15
    cavity_rings = []
    for k in range(n_arc):
        t = -1.0 + 2.0 * k / (n_arc - 1)
        u = t * u_grin_max
        v_rim = -v_face_max * math.sqrt(max(0.08, 1.0 - (t * 0.86) ** 2))
        v_top = v_rim - 0.062 + 0.078 * (t * t)
        taper = max(0.16, 1.0 - 0.80 * (t * t))
        v_bot = v_top - 0.128 * taper
        cavity_rings.append(
            [
                _surf_ellipsoid(u, v_top, 0.005),
                _surf_ellipsoid(u, v_bot, 0.005),
                _surf_ellipsoid(u, v_bot, -0.018),
                _surf_ellipsoid(u, v_top, -0.018),
            ]
        )
    body.loft(cavity_rings, "gengar_deep", closed=True, cap_start="gengar_deep", cap_end="gengar_deep")

    # 7 crisp tapered crescent-arc white teeth segments with tight mischievous seam lines
    n_teeth = 7
    t_span = 1.78
    t_step = t_span / n_teeth
    gap = 0.008
    for ti in range(n_teeth):
        t0 = -t_span * 0.5 + ti * t_step + gap
        t1 = -t_span * 0.5 + (ti + 1) * t_step - gap
        tm = (t0 + t1) * 0.5
        tooth_rings = []
        for t in (t0, tm, t1):
            u = t * u_grin_max
            v_rim = -v_face_max * math.sqrt(max(0.08, 1.0 - (t * 0.86) ** 2))
            v_top = v_rim - 0.066 + 0.078 * (t * t)
            taper = max(0.16, 1.0 - 0.80 * (t * t))
            v_bot = v_top - 0.114 * taper
            tooth_rings.append(
                [
                    _surf_ellipsoid(u, v_top, 0.011),
                    _surf_ellipsoid(u, v_bot, 0.011),
                    _surf_ellipsoid(u, v_bot, -0.005),
                    _surf_ellipsoid(u, v_top, -0.005),
                ]
            )
        body.loft(
            tooth_rings,
            lambda _k, i: "teeth_sh" if i in (1, 2) else "teeth",
            closed=True,
            cap_start="teeth_sh",
            cap_end="teeth_sh",
        )

    # Sharper swept-back tapered devil ears deeply seated in skull
    for side in (1, -1):
        body.sphere((0.25 * side, 0.02, 0.64), 0.174, 0.158, 0.152, "gengar", segs=10, rings=5)
        ear_st = [
            ((0.23 * side, 0.03, 0.64), 0.158, 0.128),
            ((0.36 * side, 0.08, 0.79), 0.132, 0.104),
            ((0.49 * side, 0.14, 0.94), 0.082, 0.064),
            ((0.60 * side, 0.21, 1.08), 0.020, 0.016),
        ]
        e_pts = [Vector(s[0]) for s in ear_st]
        e_rings = []
        for idx, (pt, rx_e, ry_e) in enumerate(ear_st):
            pv = Vector(pt)
            tan = e_pts[min(idx + 1, 3)] - e_pts[max(idx - 1, 0)]
            u_e, v_e = core.ortho_frame(tan, Vector((0.0, -1.0, 0.0)))
            e_rings.append(core.axis_ring(pv, u_e, v_e, rx_e, ry_e, 8))
        vr_e = body.loft(
            e_rings,
            lambda k, i: "gengar_deep" if (k >= 1 and i in (0, 1, 7)) else ("gengar_hi" if i in (3, 4) else "gengar"),
            closed=True,
            cap_start="gengar",
        )
        body.fan(vr_e[-1], Vector((0.64 * side, 0.23, 1.13)), "gengar_hi")

    # Curved serrated dorsal spine crest: cohesive broad-based crown & dorsal shadow fins
    body.tag = "body"
    _add_dorsal_fin(Vector((0.0, -0.02, 0.71)), Vector((0.0, 0.09, 0.91)), Vector((0.0, 0.24, 1.06)), 0.180, 0.210, "gengar_hi", "gengar")
    for side in (1, -1):
        _add_dorsal_fin(Vector((0.115 * side, 0.00, 0.69)), Vector((0.175 * side, 0.11, 0.86)), Vector((0.245 * side, 0.24, 0.98)), 0.145, 0.165, "gengar", "gengar_dk")

    for b_p, m_p, t_p, wb, th, p_hi, p_lo in (
        ((0.0, 0.13, 0.67), (0.0, 0.34, 0.82), (0.0, 0.54, 0.92), 0.138, 0.176, "gengar_hi", "gengar_dk"),
        ((0.0, 0.24, 0.57), (0.0, 0.45, 0.68), (0.0, 0.66, 0.74), 0.132, 0.168, "gengar", "gengar_dk"),
        ((0.0, 0.30, 0.45), (0.0, 0.50, 0.52), (0.0, 0.69, 0.54), 0.124, 0.154, "gengar_hi", "gengar_dk"),
        ((0.0, 0.31, 0.33), (0.0, 0.49, 0.37), (0.0, 0.65, 0.36), 0.112, 0.136, "gengar", "gengar_deep"),
        ((0.0, 0.27, 0.22), (0.0, 0.43, 0.22), (0.0, 0.57, 0.20), 0.098, 0.116, "gengar_dk", "gengar_deep"),
    ):
        _add_dorsal_fin(Vector(b_p), Vector(m_p), Vector(t_p), wb, th, p_hi, p_lo)

    # Dynamic 3-clawed shadow hands reaching forward from plump phantom shoulders
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.37 * side, -0.01, 0.45), 0.150, 0.142, 0.136, "gengar", segs=10, rings=5)
        body.tag = tag
        body.sphere((0.39 * side, -0.01, 0.45), 0.138, 0.132, 0.126, "gengar", segs=10, rings=5)
        body.limb(
            [
                ((0.39 * side, -0.01, 0.45), 0.124, 0.122),
                ((0.50 * side, -0.12, 0.41), 0.106, 0.104),
                ((0.46 * side, -0.28, 0.38), 0.086, 0.084),
            ],
            "gengar",
            segs=10,
            cap_start="gengar",
            cap_end="gengar",
            smooth_path=True,
        )
        body.sculpted_claw_hand(
            wrist=(0.46 * side, -0.28, 0.38),
            forward=(-0.18 * side, -0.94, -0.14),
            up=(0.06 * side, 0.16, 0.98),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.078,
            pal_hand="gengar_hi",
            pal_claw="claw",
            fingers=3,
        )

    # Plump haunches tapering cleanly into muscular short legs & grounded 3-toed shadow feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.285 * side, 0.01, 0.25), 0.162, 0.158, 0.128, "gengar", segs=10, rings=6)
        body.tag = tag
        fx = 0.335 * side
        body.limb(
            [
                ((0.295 * side, 0.01, 0.24), 0.146, 0.152),
                ((0.328 * side, -0.025, 0.14), 0.126, 0.132),
                ((fx, -0.018, 0.052), 0.108, 0.116),
            ],
            "gengar",
            segs=10,
            cap_start="gengar",
            cap_end="gengar_dk",
            smooth_path=True,
        )
        _add_arched_paw(
            body,
            fx,
            -0.056,
            0.0,
            0.182,
            0.220,
            0.068,
            "gengar_dk",
            pal_claw="claw",
            claw_count=3,
            claw_len=0.058,
            claw_r=0.020,
            toe_pal="gengar",
        )

    # Stubby pointed shadow tail rooted cleanly at lower back (parented to Body)
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.22, 0.19), 0.132, 0.128),
            ((0.0, 0.37, 0.20), 0.094, 0.092),
            ((0.0, 0.52, 0.24), 0.050, 0.048),
            ((0.0, 0.65, 0.29), 0.012, 0.012),
        ],
        "gengar_dk",
        segs=10,
        cap_start="gengar",
        cap_end="gengar_dk",
        smooth_path=True,
    )

    core.finalize(body, mat_pal, col, seed=702, jitter=0.026, shade_min=0.74)

    _min_z = min(v.co.z for o in col.objects if o.type == "MESH" for v in o.data.vertices)
    _dz = max(0.0, -_min_z + 0.002)
    if _dz > 0.0:
        for o in col.objects:
            if o.type == "MESH":
                for v in o.data.vertices:
                    v.co.z += _dz

    bones = [
        ("Root", None, (0.0, 0.0, 0.16 + _dz), (0.0, 0.0, 0.28 + _dz)),
        ("Body", "Root", (0.0, 0.0, 0.28 + _dz), (0.0, -0.02, 0.62 + _dz)),
        ("Head", "Body", (0.0, 0.0, 0.66 + _dz), (0.0, 0.04, 0.86 + _dz)),
        ("Tail", "Body", (0.0, 0.22, 0.19 + _dz), (0.0, 0.54, 0.24 + _dz)),
        ("Arm.L", "Body", (0.39, -0.01, 0.44 + _dz), (0.46, -0.26, 0.38 + _dz)),
        ("Arm.R", "Body", (-0.39, -0.01, 0.44 + _dz), (-0.46, -0.26, 0.38 + _dz)),
        ("Leg.L", "Root", (0.310, 0.0, 0.16 + _dz), (0.335, -0.05, 0.02 + _dz)),
        ("Leg.R", "Root", (-0.310, 0.0, 0.16 + _dz), (-0.335, -0.05, 0.02 + _dz)),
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
                "Tail": [((0, 0, 1), 12 * s)],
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
                "Tail": [((0, 0, 1), 13 * s)],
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
        ortho_scale=1.44,
        face_target=head_c,
        face_ortho=0.66,
    )


# ======================================================================================
# 8. FROSTAJOE (#131 Lapras) — ~1.26 m ocean-blue & cream sea-plesiosaur with bumped grey shell
# ======================================================================================
def build_frostajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "blue": "#4bb2e6",
        "blue_hi": "#78cef7",
        "blue_dk": "#2779ad",
        "spot": "#1d5885",
        "cream": "#f7efc8",
        "cream_dk": "#dfd19a",
        "shell": "#7f8a99",
        "shell_dk": "#525d6b",
        "shell_hi": "#a6b1c2",
        "horn_pearl": "#f6f1e4",
    }
    tags = ["root", "body", "neck", "head", "ear_l", "ear_r", "arm_l", "arm_r", "leg_l", "leg_r", "tail"]
    head_c = (0.0, -0.44, 1.07)
    head_r = (0.186, 0.210, 0.160)
    face_s = (0.86, 0.80)
    col, mat_pal, body = setup_sculpted_creature(
        "frostajoe",
        "Frostajoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=801,
        pal_main="blue",
        pal_rim="blue",
        face_scale=face_s,
        rim_width=0.009,
        protrude=0.006,
        segs=16,
        rings=10,
    )

    def _contoured_spot(
        front_pts: list[Vector],
        ctr_pt: Vector,
        out_nrm: Vector,
        depth: float = 0.015,
        pal_top: str = "spot",
        pal_rim: str = "blue_dk",
    ):
        """Closed surface-hugging dark-blue spot lens embedded cleanly into curved cerulean skin."""
        n = len(front_pts)
        if n < 3:
            return
        nrm = out_nrm.normalized()
        avg_cross = Vector((0.0, 0.0, 0.0))
        for i in range(n):
            avg_cross += (front_pts[i] - ctr_pt).cross(front_pts[(i + 1) % n] - ctr_pt)
        pts_f = front_pts[::-1] if avg_cross.dot(nrm) < 0 else list(front_pts)
        pts_b = [p - nrm * depth for p in pts_f]
        ctr_b = ctr_pt - nrm * (depth * 1.15)
        vr_f = [body.vert(p) for p in pts_f]
        vr_b = [body.vert(p) for p in pts_b]
        vc_f = body.vert(ctr_pt)
        vc_b = body.vert(ctr_b)
        for i in range(n):
            j = (i + 1) % n
            body.face((vr_f[i], vr_f[j], vc_f), pal_top)
            body.face((vr_b[j], vr_b[i], vr_f[i], vr_f[j]), pal_rim)
            body.face((vr_b[j], vr_b[i], vc_b), pal_rim)

    def _add_spiral_conch_ear(side: int):
        """Sculpt a graceful curled spiral conch ear deeply rooted inside skull."""
        rx0, ry0, rz0 = 0.136 * side, -0.390, 1.100
        body.sphere((rx0, ry0, rz0), 0.046, 0.044, 0.044, "blue", segs=8, rings=5)
        stations = [
            ((rx0, ry0, rz0), 0.034, 0.024, False),
            ((rx0 + 0.040 * side, ry0 + 0.008, rz0 + 0.034), 0.038, 0.028, False),
            ((rx0 + 0.078 * side, ry0 + 0.012, rz0 + 0.078), 0.036, 0.027, True),
            ((rx0 + 0.076 * side, ry0 + 0.008, rz0 + 0.122), 0.031, 0.023, True),
            ((rx0 + 0.044 * side, ry0 + 0.002, rz0 + 0.136), 0.026, 0.020, True),
            ((rx0 + 0.022 * side, ry0 - 0.004, rz0 + 0.112), 0.021, 0.016, True),
            ((rx0 + 0.034 * side, ry0 - 0.008, rz0 + 0.088), 0.016, 0.013, True),
            ((rx0 + 0.050 * side, ry0 - 0.010, rz0 + 0.094), 0.012, 0.010, False),
        ]
        pts_e = [Vector(s[0]) for s in stations]
        fwd_e = Vector((0.20 * side, -0.98, 0.0)).normalized()
        rings_e = []
        for idx, (_p, wr, tr, _) in enumerate(stations):
            tan = pts_e[min(idx + 1, len(pts_e) - 1)] - pts_e[max(idx - 1, 0)]
            lat = tan.cross(fwd_e).normalized()
            rings_e.append(
                [
                    pts_e[idx] + lat * (wr * math.cos(2.0 * math.pi * j / 10)) + fwd_e * (-tr * math.sin(2.0 * math.pi * j / 10))
                    for j in range(10)
                ]
            )
        body.loft(
            rings_e,
            lambda k, i: "blue_dk" if (stations[k][3] and i in (6, 7, 8)) else "blue",
            closed=True,
            cap_start="blue",
            cap_end="blue_dk",
        )

    def _add_rounded_shell_knob(pos: tuple[float, float, float], normal: tuple[float, float, float], rad: float, height: float):
        """Build a smooth rounded low-poly boulder-knob dome deeply seated into the carapace (zero sharp cones!)."""
        n = Vector(normal).normalized()
        c = Vector(pos) - n * 0.028
        u_k, v_k = core.ortho_frame(n, Vector((0.0, 1.0, 0.0)))
        profile = [
            (0.0, rad * 1.12, "shell_dk"),
            (height * 0.28, rad * 1.04, "shell"),
            (height * 0.56, rad * 0.88, "shell"),
            (height * 0.80, rad * 0.62, "shell_hi"),
            (height * 0.96, rad * 0.34, "shell_hi"),
        ]
        rings = [core.axis_ring(c + n * h_k, u_k, v_k, r_k, r_k, 10) for h_k, r_k, _ in profile]
        vr = body.loft(
            rings,
            lambda k, _i: profile[min(k + 1, len(profile) - 1)][2],
            closed=True,
            cap_start="shell_dk",
        )
        # Gentle flattened dome cap (barely above final ring, NOT a pointed cone!)
        body.fan(vr[-1], c + n * (height * 1.02), "shell_hi")

    def _add_sculpted_flipper(
        stations: list[tuple[tuple[float, float, float], float, float]],
        pal_top: str,
        pal_bot: str,
    ):
        """Build a broad, sweeping, gracefully curved cambered sea-flipper airfoil loft."""
        pts = [Vector(s[0]) for s in stations]
        rings = []
        n_st = len(stations)
        for idx, (pt, chord_w, thick) in enumerate(stations):
            pv = Vector(pt)
            tan = pts[min(idx + 1, n_st - 1)] - pts[max(idx - 1, 0)]
            span = tan.normalized()
            chord = Vector((0.0, 1.0, 0.0))
            if abs(span.dot(chord)) > 0.92:
                chord = Vector((-span.y, span.x, 0.0)).normalized()
            else:
                chord = (chord - span * chord.dot(span)).normalized()
            up_n = span.cross(chord).normalized()
            if up_n.z < 0.0:
                up_n = -up_n
            hw, ht = chord_w * 0.5, thick * 0.5
            rings.append(
                [
                    pv - chord * hw,
                    pv - chord * (hw * 0.64) + up_n * (ht * 0.92),
                    pv + up_n * (ht * 1.05),
                    pv + chord * (hw * 0.58) + up_n * (ht * 0.72),
                    pv + chord * hw + up_n * (ht * 0.10),
                    pv + chord * hw - up_n * (ht * 0.16),
                    pv + chord * (hw * 0.58) - up_n * (ht * 0.52),
                    pv - up_n * (ht * 0.68),
                    pv - chord * (hw * 0.64) - up_n * (ht * 0.62),
                    pv - chord * (hw * 0.95) - up_n * (ht * 0.20),
                ]
            )
        vr = body.loft(
            rings,
            lambda _k, i: pal_top if i in (0, 1, 2, 3, 4) else pal_bot,
            closed=True,
            cap_start=pal_top,
        )
        tip_dir = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], pts[-1] + tip_dir * 0.036, pal_top)

    # Serene tapered plesiosaur head: gentle brow, smooth chin-muzzle, deeply seated ivory horn & curled spiral ears
    _add_sculpted_brow(body, head_c, head_r, face_s, "blue", arch_z=0.014, ridge_r=0.022, fwd=0.016, dip=0.008, flare_x=0.96)
    body.tag = "head"
    body.sphere((0.0, -0.455, 0.975), 0.138, 0.155, 0.056, "blue", segs=14, rings=6)
    body.sphere((0.0, -0.445, 0.952), 0.102, 0.118, 0.042, "cream", segs=12, rings=5)
    body.mat_kind = "gloss"
    body.limb(
        [
            ((0.0, -0.49, 1.155), 0.032, 0.036),
            ((0.0, -0.525, 1.225), 0.022, 0.024),
            ((0.0, -0.550, 1.285), 0.012, 0.013),
            ((0.0, -0.562, 1.318), 0.005, 0.005),
        ],
        "horn_pearl",
        segs=8,
        cap_start="horn_pearl",
        cap_end="horn_pearl",
        smooth_path=False,
    )
    body.sphere((0.0, -0.562, 1.318), 0.007, 0.007, 0.007, "horn_pearl", segs=6, rings=3)
    body.mat_kind = None
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        _add_spiral_conch_ear(side)

    # Graceful gently arched cerulean swan-neck with strictly L/R symmetric flush pale-cream throat
    body.tag = "neck"
    n_neck_segs = 20
    neck_front = core.ring_front_set(n_neck_segs, 4)
    neck_stations = [
        ((0.0, -0.14, 0.22), 0.224, 0.194),
        ((0.0, -0.28, 0.29), 0.196, 0.172),
        ((0.0, -0.40, 0.40), 0.168, 0.148),
        ((0.0, -0.47, 0.54), 0.146, 0.132),
        ((0.0, -0.47, 0.68), 0.132, 0.122),
        ((0.0, -0.43, 0.82), 0.122, 0.114),
        ((0.0, -0.40, 0.94), 0.116, 0.110),
        ((0.0, -0.42, 1.04), 0.112, 0.106),
    ]
    _loft_curved_neck(
        body,
        neck_stations,
        pal_front="cream",
        pal_back="blue",
        front_indices=tuple(sorted(neck_front)),
        segs=n_neck_segs,
        cap_start="cream",
        cap_end="blue",
    )
    # Smooth dark-blue spots on exterior sides of the swan-neck (exact X-mirrored symmetry!)
    def _mirror_spot_pair(cx_p: float, cy_p: float, cz_p: float, n_p: Vector, rx_s: float, rz_s: float, segs_s: int = 8):
        n_v = n_p.normalized()
        u_v, v_v = core.ortho_frame(n_v, Vector((0.0, 0.0, 1.0)))
        c_v = Vector((cx_p, cy_p, cz_p))
        pts_pos = [c_v + u_v * (rx_s * math.cos(2 * math.pi * k / segs_s)) + v_v * (rz_s * math.sin(2 * math.pi * k / segs_s)) for k in range(segs_s)]
        ctr_pos = c_v + n_v * 0.005
        _contoured_spot(pts_pos, ctr_pos, n_v, depth=0.016)
        # Exact mathematical X-mirror so +X and -X triangles match identically
        pts_neg = [Vector((-p.x, p.y, p.z)) for p in reversed(pts_pos)]
        ctr_neg = Vector((-ctr_pos.x, ctr_pos.y, ctr_pos.z))
        n_neg = Vector((-n_v.x, n_v.y, n_v.z))
        _contoured_spot(pts_neg, ctr_neg, n_neg, depth=0.016)

    for sx_n, sy_n, sz_n, r_n in (
        (0.162, -0.39, 0.42, 0.042),
        (0.136, -0.44, 0.63, 0.036),
        (0.120, -0.40, 0.84, 0.030),
    ):
        _mirror_spot_pair(sx_n, sy_n, sz_n, Vector((0.96, -0.22, 0.06)), r_n, r_n * 1.15)

    # Broad sleek sea-plesiosaur hull with strictly L/R symmetric flush pale-cream underbelly
    body.tag = "body"
    hull_pts = [
        ((0.0, -0.29, 0.19), 0.21, 0.128),
        ((0.0, -0.15, 0.20), 0.36, 0.186),
        ((0.0, -0.01, 0.20), 0.45, 0.204),
        ((0.0, 0.18, 0.20), 0.46, 0.202),
        ((0.0, 0.37, 0.19), 0.34, 0.166),
        ((0.0, 0.48, 0.17), 0.20, 0.118),
    ]
    n_hull_segs = 20
    hull_front = core.ring_front_set(n_hull_segs, 4)
    hull_rings = []
    for pos_t, rx, rz in hull_pts:
        cx, cy, cz = pos_t
        ring = []
        for i in range(n_hull_segs):
            th = -math.pi / 2 + 2.0 * math.pi * i / n_hull_segs
            ring.append(Vector((cx + rx * math.cos(th), cy, cz + rz * math.sin(th))))
        hull_rings.append(ring)
    body.loft(
        hull_rings,
        lambda _k, i: "cream" if i in hull_front else "blue",
        closed=True,
        cap_start="cream",
        cap_end="blue_dk",
    )
    # Smooth dark-blue flank spots on exposed blue flanks ahead of shell rim (exact X-mirrored symmetry!)
    for sx_b, sy_b, sz_b, rx_b, rz_b, nx_b, ny_b in (
        (0.268, -0.22, 0.225, 0.042, 0.034, 0.78, -0.60),
        (0.355, -0.14, 0.200, 0.048, 0.036, 0.90, -0.40),
    ):
        _mirror_spot_pair(sx_b, sy_b, sz_b, Vector((nx_b, ny_b, 0.18)), rx_b, rz_b)

    # Rich faceted stone-grey carapace shell with beveled rim skirt & smooth rounded low-poly knob domes
    shell_c = Vector((0.0, 0.16, 0.30))
    body.mat_kind = "matte"
    body.sphere(shell_c, 0.458, 0.466, 0.318, "shell", segs=18, rings=9)
    rim_rings = []
    n_rim = 18
    for k_ang in range(n_rim):
        th = 2.0 * math.pi * k_ang / n_rim
        rad_v = Vector((0.468 * math.cos(th), 0.476 * math.sin(th), 0.0))
        tan_v = Vector((-0.468 * math.sin(th), 0.476 * math.cos(th), 0.0))
        u_r, v_r = core.ortho_frame(tan_v, rad_v)
        rim_rings.append(core.axis_ring(Vector((0.0, 0.16, 0.236)) + rad_v, u_r, v_r, 0.036, 0.044, 6))
    body.loft(rim_rings, lambda _k, idx: "shell_hi" if idx in (0, 1, 5) else "shell_dk", closed=True)

    knob_specs = (
        ((0.0, 0.16, 0.598), (0.0, 0.0, 1.0), 0.156, 0.132),
        ((0.0, -0.09, 0.514), (0.0, -0.52, 0.85), 0.124, 0.108),
        ((0.0, 0.41, 0.514), (0.0, 0.52, 0.85), 0.124, 0.108),
        ((0.255, 0.03, 0.494), (0.52, -0.26, 0.81), 0.118, 0.102),
        ((-0.255, 0.03, 0.494), (-0.52, -0.26, 0.81), 0.118, 0.102),
        ((0.265, 0.29, 0.490), (0.52, 0.26, 0.81), 0.118, 0.102),
        ((-0.265, 0.29, 0.490), (-0.52, 0.26, 0.81), 0.118, 0.102),
        ((0.180, 0.48, 0.422), (0.36, 0.64, 0.68), 0.100, 0.088),
        ((-0.180, 0.48, 0.422), (-0.36, 0.64, 0.68), 0.100, 0.088),
        ((0.380, 0.16, 0.404), (0.78, 0.0, 0.62), 0.096, 0.086),
        ((-0.380, 0.16, 0.404), (-0.78, 0.0, 0.62), 0.096, 0.086),
    )
    for pos, nrm, r_k, h_k in knob_specs:
        _add_rounded_shell_knob(pos, nrm, r_k, h_k)
    body.mat_kind = None

    # 4 broad sweeping gracefully curved cerulean flippers with cream underside & shoulder spots
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.31 * side, -0.05, 0.165), 0.132, 0.134, 0.088, "blue", segs=10, rings=5)
        body.tag = tag
        body.sphere((0.31 * side, -0.04, 0.16), 0.114, 0.122, 0.078, "blue", segs=10, rings=5)
        _add_sculpted_flipper(
            [
                ((0.28 * side, -0.05, 0.165), 0.305, 0.092),
                ((0.48 * side, -0.07, 0.148), 0.365, 0.080),
                ((0.69 * side, 0.02, 0.110), 0.355, 0.066),
                ((0.88 * side, 0.19, 0.068), 0.275, 0.048),
                ((1.02 * side, 0.40, 0.038), 0.168, 0.032),
                ((1.09 * side, 0.56, 0.026), 0.082, 0.020),
            ],
            "blue",
            "cream",
        )
        for sx_f, sy_f, sz_f, rad_f in ((0.54, -0.05, 0.175, 0.056), (0.72, 0.04, 0.134, 0.046)):
            n_fl_pos = Vector((0.18, -0.05, 0.98)).normalized()
            u_fl, v_fl = core.ortho_frame(n_fl_pos, Vector((0.0, 1.0, 0.0)))
            c_fl_pos = Vector((sx_f, sy_f, sz_f))
            pts_fl = [c_fl_pos + u_fl * (rad_f * math.cos(2 * math.pi * k / 8)) + v_fl * (rad_f * 0.88 * math.sin(2 * math.pi * k / 8)) for k in range(8)]
            ctr_fl = c_fl_pos + n_fl_pos * 0.005
            if side == -1:
                pts_fl = [Vector((-p.x, p.y, p.z)) for p in reversed(pts_fl)]
                ctr_fl = Vector((-ctr_fl.x, ctr_fl.y, ctr_fl.z))
                n_fl_pos = Vector((-n_fl_pos.x, n_fl_pos.y, n_fl_pos.z))
            _contoured_spot(pts_fl, ctr_fl, n_fl_pos, depth=0.015)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.22 * side, 0.35, 0.115), 0.092, 0.100, 0.064, "blue", segs=9, rings=5)
        _add_sculpted_flipper(
            [
                ((0.21 * side, 0.34, 0.115), 0.205, 0.066),
                ((0.36 * side, 0.41, 0.082), 0.230, 0.054),
                ((0.52 * side, 0.54, 0.048), 0.185, 0.038),
                ((0.64 * side, 0.70, 0.028), 0.092, 0.022),
            ],
            "blue",
            "cream",
        )

    # Low-poly tapered plesiosaur tail seated cleanly below rear shell rim
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.47, 0.150), 0.096, 0.076),
            ((0.0, 0.66, 0.140), 0.064, 0.052),
            ((0.0, 0.84, 0.172), 0.020, 0.018),
        ],
        "blue",
        segs=10,
        cap_start="blue_dk",
        cap_end="blue",
        smooth_path=False,
    )

    core.finalize(body, mat_pal, col, seed=802, jitter=0.024, shade_min=0.74)

    _min_z = min(v.co.z for o in col.objects if o.type == "MESH" for v in o.data.vertices)
    _dz = max(0.0, -_min_z + 0.002)
    if _dz > 0.0:
        for o in col.objects:
            if o.type == "MESH":
                for v in o.data.vertices:
                    v.co.z += _dz

    bones = [
        ("Root", None, (0.0, 0.12, 0.14 + _dz), (0.0, 0.12, 0.28 + _dz)),
        ("Body", "Root", (0.0, 0.12, 0.22 + _dz), (0.0, -0.10, 0.30 + _dz)),
        ("Neck", "Body", (0.0, -0.17, 0.26 + _dz), (0.0, -0.42, 0.98 + _dz)),
        ("Head", "Neck", (0.0, -0.42, 1.04 + _dz), (0.0, -0.44, 1.24 + _dz)),
        ("Ear.L", "Head", (0.130, -0.385, 1.105 + _dz), (0.22, -0.38, 1.22 + _dz)),
        ("Ear.R", "Head", (-0.130, -0.385, 1.105 + _dz), (-0.22, -0.38, 1.22 + _dz)),
        ("Arm.L", "Body", (0.29, -0.04, 0.16 + _dz), (0.90, 0.26, 0.04 + _dz)),
        ("Arm.R", "Body", (-0.29, -0.04, 0.16 + _dz), (-0.90, 0.26, 0.04 + _dz)),
        ("Leg.L", "Root", (0.22, 0.35, 0.11 + _dz), (0.58, 0.64, 0.03 + _dz)),
        ("Leg.R", "Root", (-0.22, 0.35, 0.11 + _dz), (-0.58, 0.64, 0.03 + _dz)),
        ("Tail", "Body", (0.0, 0.48, 0.15 + _dz), (0.0, 0.84, 0.17 + _dz)),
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
                "Tail": [((0, 0, 1), 12 * s)],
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
        target_z=0.66,
        ortho_scale=2.02,
        face_target=head_c,
        face_ortho=0.66,
    )


# ======================================================================================
# 9. PSYJOE (#065 Alakazam) — ~1.50 m regal golden psychic sage with brown armor, flowing moustache & twin silver spoons
# ======================================================================================
def build_psyjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "gold": "#f0c83a",
        "gold_hi": "#ffe268",
        "gold_dk": "#c2961a",
        "brown": "#724624",
        "brown_hi": "#965e34",
        "brown_dk": "#4b2b12",
        "ear_tan": "#cda562",
        "spoon": "#e0eaf6",
        "spoon_sh": "#9db0c8",
        "nail": "#f6f1e0",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.062, 1.072)
    head_r = (0.172, 0.166, 0.152)
    face_s = (0.76, 0.72)
    col, mat_pal, body = setup_sculpted_creature(
        "psyjoe",
        "Psyjoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=901,
        pal_main="gold",
        pal_rim=None,
        face_scale=face_s,
        rim_width=0.008,
        protrude=0.007,
        segs=18,
        rings=10,
    )

    # Sleek golden psychic fox-mage cranium: brow arch, tapered fox muzzle below chin,
    # cheek tufts, tall swept-back 3D pointed ears & dual cranial horns (matching v41 abrajoe/kadabrajoe!)
    body.tag = "head"
    snout_pts = [
        (Vector((0.0, -0.115, 0.968)), 0.088, 0.042),
        (Vector((0.0, -0.178, 0.955)), 0.064, 0.034),
        (Vector((0.0, -0.236, 0.942)), 0.038, 0.022),
        (Vector((0.0, -0.278, 0.934)), 0.014, 0.011),
    ]
    body.limb(
        snout_pts,
        lambda k, _i: "gold_hi" if k >= 2 else "gold",
        segs=10,
        cap_start="gold_dk",
        cap_end="gold_hi",
        up_hint=Vector((0, 0, 1)),
        smooth_path=True,
    )
    brow_rings = [
        [
            Vector((-0.086, -0.198, 1.148)),
            Vector((0.000, -0.222, 1.168)),
            Vector((0.086, -0.198, 1.148)),
            Vector((0.000, -0.162, 1.138)),
        ],
        [
            Vector((-0.074, -0.136, 1.196)),
            Vector((0.000, -0.158, 1.216)),
            Vector((0.074, -0.136, 1.196)),
            Vector((0.000, -0.094, 1.176)),
        ],
        [
            Vector((-0.044, -0.062, 1.206)),
            Vector((0.000, -0.082, 1.222)),
            Vector((0.044, -0.062, 1.206)),
            Vector((0.000, -0.028, 1.184)),
        ],
    ]
    body.loft(brow_rings, lambda _k, i: "gold_hi" if i in (0, 1) else "gold", closed=True, cap_start="gold", cap_end="gold_dk")

    # Sharp swept-back fox cheek tufts & dual cranial brow-crest horns deeply seated in skull
    for side in (1, -1):
        for z_ck, y_ck, tip_off, w_ck in (
            (1.072, -0.052, Vector((0.125 * side, 0.058, 0.030)), 0.060),
            (1.022, -0.064, Vector((0.145 * side, 0.048, -0.008)), 0.068),
            (0.978, -0.054, Vector((0.115 * side, 0.044, -0.036)), 0.054),
        ):
            b_ck = Vector((0.112 * side, y_ck, z_ck))
            _add_curved_blade(
                body,
                b_ck,
                b_ck + tip_off * 0.52,
                b_ck + tip_off,
                w_ck,
                w_ck * 0.60,
                0.022,
                "gold_hi",
                "gold_dk",
                up_hint=Vector((0, -1, 0.15)),
            )
        # Dual swept cranial brow-horns deeply seated in forehead
        body.sphere((0.062 * side, -0.095, 1.148), 0.042, 0.042, 0.042, "gold", segs=8, rings=5)
        _add_curved_blade(
            body,
            Vector((0.058 * side, -0.096, 1.142)),
            Vector((0.092 * side, -0.072, 1.258)),
            Vector((0.124 * side, -0.032, 1.372)),
            0.054,
            0.036,
            0.022,
            "gold_hi",
            "gold_dk",
            up_hint=Vector((0, -1, 0.25)),
        )

    # Tall swept-back 5-sided 3D pointed golden fox ears with warm-tan/brown inner ear triangles
    ear_stations_pos = [
        (Vector((0.086, -0.028, 1.116)), 0.068, 0.048),
        (Vector((0.142, 0.014, 1.215)), 0.066, 0.042),
        (Vector((0.205, 0.064, 1.320)), 0.048, 0.030),
        (Vector((0.260, 0.112, 1.415)), 0.026, 0.016),
        (Vector((0.298, 0.148, 1.482)), 0.008, 0.006),
    ]
    ear_rings_pos = []
    ne = len(ear_stations_pos)
    for ke, (epos, rw, rt) in enumerate(ear_stations_pos):
        etan = ear_stations_pos[min(ke + 1, ne - 1)][0] - ear_stations_pos[max(ke - 1, 0)][0]
        eu, ev = core.ortho_frame(etan, Vector((0.0, -1.0, 0.0)))
        ear_rings_pos.append(
            [
                epos + eu * rw,
                epos + eu * (rw * 0.42) + ev * (rt * 0.95),
                epos - eu * (rw * 0.42) + ev * (rt * 0.95),
                epos - eu * rw,
                epos - ev * (rt * 0.52),
            ]
        )
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        if side == 1:
            e_rings = ear_rings_pos
            e_pal = lambda k, i: "gold_hi" if (i == 4 or k >= 3) else ("gold_dk" if i in (1, 2) else "gold")
        else:
            e_rings = [[Vector((-p.x, p.y, p.z)) for p in r][::-1] for r in ear_rings_pos]
            e_pal = lambda k, i: "gold_hi" if (((5 - 2 - i) % 5) == 4 or k >= 3) else ("gold_dk" if ((5 - 2 - i) % 5) in (1, 2) else "gold")
        evr = body.loft(e_rings, e_pal, closed=True, cap_start="gold_dk")
        body.fan(evr[-1], Vector((0.314 * side, 0.164, 1.514)), "gold_hi")
        inner_ear_plate = [
            Vector((0.092 * side, -0.064, 1.142)),
            Vector((0.152 * side, -0.056, 1.158)),
            Vector((0.246 * side, 0.068, 1.392)),
            Vector((0.168 * side, 0.012, 1.278)),
        ]
        body.bevel_plate(inner_ear_plate, Vector((0.0, 0.032, -0.012)), "brown", "brown_dk", "gold_hi", bevel=0.20)

    # Dramatic long drooping twin golden sage mustaches cleanly below Joe's chin (exact L/R mirror, ZERO face clipping!)
    body.tag = "head"
    m_pts_pos = [
        Vector((0.010, -0.188, 0.928)),
        Vector((0.062, -0.252, 0.916)),
        Vector((0.148, -0.245, 0.872)),
        Vector((0.214, -0.215, 0.795)),
        Vector((0.248, -0.188, 0.688)),
        Vector((0.264, -0.168, 0.568)),
        Vector((0.278, -0.152, 0.455)),
        Vector((0.292, -0.138, 0.365)),
    ]
    m_dense_pos = core.catmull(m_pts_pos, samples=3)
    m_w = [0.022, 0.034, 0.044, 0.042, 0.036, 0.028, 0.018, 0.005]
    m_t = [0.016, 0.020, 0.022, 0.020, 0.016, 0.013, 0.009, 0.004]
    m_rings_pos = []
    m_cnt = len(m_dense_pos)
    for idx_m, pm in enumerate(m_dense_pos):
        u_m = idx_m / max(1, m_cnt - 1)
        f_idx = u_m * (len(m_w) - 1)
        i0 = min(len(m_w) - 2, int(f_idx))
        frac = f_idx - i0
        rw = m_w[i0] * (1.0 - frac) + m_w[i0 + 1] * frac
        rt = m_t[i0] * (1.0 - frac) + m_t[i0 + 1] * frac
        tan_m = m_dense_pos[min(idx_m + 1, m_cnt - 1)] - m_dense_pos[max(idx_m - 1, 0)]
        if tan_m.length < 1e-6:
            tan_m = Vector((0, 0, -1))
        tan_m.normalize()
        fwd = Vector((0.0, -1.0, 0.0))
        fwd = fwd - tan_m * fwd.dot(tan_m)
        if fwd.length < 1e-4:
            fwd = Vector((0.0, 0.0, 1.0)) - tan_m * tan_m.z
        fwd.normalize()
        lat = tan_m.cross(fwd).normalized()
        m_rings_pos.append(
            [
                pm + lat * rw,
                pm + lat * (rw * 0.45) + fwd * rt,
                pm - lat * (rw * 0.45) + fwd * rt,
                pm - lat * rw,
                pm - fwd * rt,
            ]
        )
    for side in (1, -1):
        if side == 1:
            m_rings = m_rings_pos
            m_pal = lambda k, i: "gold_hi" if (k >= m_cnt // 2 or i in (1, 2)) else "gold_dk"
        else:
            m_rings = [[Vector((-p.x, p.y, p.z)) for p in r][::-1] for r in m_rings_pos]
            m_pal = lambda k, i: "gold_hi" if (k >= m_cnt // 2 or ((5 - 2 - i) % 5) in (1, 2)) else "gold_dk"
        m_vr = body.loft(m_rings, m_pal, closed=True, cap_start="gold")
        body.fan(m_vr[-1], Vector((0.300 * side, -0.130, 0.343)), "gold_hi")

    # Lean agile golden psychic sage torso + sculpted angular chocolate-brown pectoral & shoulder armor plates
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.39, 0.028, 0.124, 0.106, 0.114),
            (0.49, 0.018, 0.112, 0.098, 0.104),
            (0.59, 0.004, 0.126, 0.106, 0.112),
            (0.69, -0.012, 0.188, 0.140, 0.146),
            (0.80, -0.024, 0.226, 0.154, 0.160),
            (0.89, -0.036, 0.156, 0.118, 0.128),
            (0.97, -0.052, 0.102, 0.090, 0.100),
        ],
        pf=0.92,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 18) for z in torso_sec.z],
        lambda k, _i: "brown" if k in (3, 4) else ("brown_dk" if k == 2 else "gold"),
        closed=True,
        cap_start="gold_dk",
        cap_end="gold",
    )
    body.limb(
        [((0.0, -0.044, 0.94), 0.098, 0.088), ((0.0, -0.056, 1.03), 0.094, 0.088)],
        "gold",
        segs=12,
        cap_start="gold",
        cap_end="gold",
    )
    body.sphere((0.0, 0.02, 0.41), 0.128, 0.108, 0.084, "gold", segs=12, rings=6)

    # Sculpted angular chocolate-brown collar, pectoral breastplate, sternum crest & layered pauldrons
    body.rounded_belt_or_collar((0.0, -0.040, 0.905), 0.118, 0.102, 0.032, "brown_dk", "brown", segs=12)
    chest_plate = [
        Vector((-0.178, -0.118, 0.858)),
        Vector((0.0, -0.166, 0.866)),
        Vector((0.178, -0.118, 0.858)),
        Vector((0.172, -0.136, 0.705)),
        Vector((0.078, -0.156, 0.652)),
        Vector((0.0, -0.178, 0.635)),
        Vector((-0.078, -0.156, 0.652)),
        Vector((-0.172, -0.136, 0.705)),
    ]
    body.bevel_plate(chest_plate, Vector((0.0, 0.145, -0.006)), "brown", "brown_dk", pal_rim="brown_dk", bevel=0.24)
    body.bevel_plate(
        [
            Vector((-0.105, -0.148, 0.832)),
            Vector((0.0, -0.178, 0.840)),
            Vector((0.105, -0.148, 0.832)),
            Vector((0.086, -0.164, 0.725)),
            Vector((0.0, -0.186, 0.686)),
            Vector((-0.086, -0.164, 0.725)),
        ],
        Vector((0.0, 0.062, 0.0)),
        "brown_hi",
        "brown_dk",
        pal_rim="brown",
        bevel=0.22,
    )

    # Form-fitting sculpted chocolate-brown shoulder pauldrons built on +X and mirrored cleanly to -X
    pauldron_rings_pos = []
    for cx, cy, cz, rx, rz in (
        (0.145, -0.025, 0.835, 0.072, 0.048),
        (0.205, -0.022, 0.822, 0.092, 0.056),
        (0.268, -0.014, 0.840, 0.084, 0.048),
        (0.325, -0.004, 0.865, 0.054, 0.032),
        (0.365, 0.004, 0.888, 0.022, 0.014),
    ):
        pauldron_rings_pos.append(
            [
                Vector((cx, cy - rx * 0.85, cz)),
                Vector((cx + 0.016, cy - rx * 0.35, cz + rz * 0.85)),
                Vector((cx, cy + rx * 0.45, cz + rz)),
                Vector((cx - 0.012, cy + rx * 0.92, cz + rz * 0.25)),
                Vector((cx, cy + rx * 0.72, cz - rz * 0.55)),
                Vector((cx, cy - rx * 0.45, cz - rz * 0.65)),
            ]
        )
    for side in (1, -1):
        body.sphere((0.195 * side, -0.018, 0.802), 0.074, 0.072, 0.066, "brown_dk", segs=8, rings=5)
        if side == 1:
            p_rings = pauldron_rings_pos
            p_pal = lambda _k, i: "brown_hi" if i in (1, 2) else ("brown_dk" if i in (4, 5) else "brown")
        else:
            p_rings = [[Vector((-p.x, p.y, p.z)) for p in r][::-1] for r in pauldron_rings_pos]
            p_pal = lambda _k, i: "brown_hi" if ((6 - 2 - i) % 6) in (1, 2) else ("brown_dk" if ((6 - 2 - i) % 6) in (4, 5) else "brown")
        body.loft(p_rings, p_pal, closed=True, cap_start="brown_dk", cap_end="brown_hi")

    def _big_psy_spoon(hand_pos: Vector, s: int):
        """Gleaming bent silver psychic spoon held aloft in commanding telekinetic stance."""
        hx, hy, hz = hand_pos
        bot_p = Vector((hx + 0.012 * s, hy + 0.032, hz - 0.145))
        grip_p = Vector((hx, hy, hz))
        bend_p = Vector((hx + 0.022 * s, hy - 0.044, hz + 0.125))
        neck_p = Vector((hx + 0.042 * s, hy - 0.088, hz + 0.228))
        bowl_base = Vector((hx + 0.052 * s, hy - 0.106, hz + 0.270))
        prev_mk = body.mat_kind
        body.mat_kind = "metal"
        body.limb(
            [(bot_p, 0.014, 0.011), (grip_p, 0.015, 0.012), (bend_p, 0.013, 0.011), (neck_p, 0.012, 0.009), (bowl_base, 0.019, 0.013)],
            "spoon",
            segs=8,
            cap_start="spoon_sh",
            cap_end="spoon",
            smooth_path=True,
        )
        bowl_center = Vector((hx + 0.060 * s, hy - 0.126, hz + 0.378))
        u = Vector((0.92, 0.30 * s, 0.10 * s)).normalized()
        v = Vector((-0.08 * s, -0.24, 0.96)).normalized()
        n_f = u.cross(v).normalized()
        if n_f.y > 0:
            n_f = -n_f
        n_b = -n_f
        rows_out = []
        rows_in = []
        specs = [(-0.108, 0.022, 0.005), (-0.054, 0.060, -0.018), (0.0, 0.072, -0.024), (0.056, 0.058, -0.016), (0.108, 0.022, 0.005)]
        for dv, hw, dish in specs:
            p_mid = bowl_center + v * dv
            l_pt = p_mid - u * hw + n_f * 0.005
            c_pt = p_mid + n_f * dish
            r_pt = p_mid + u * hw + n_f * 0.005
            rows_out.append([l_pt, c_pt, r_pt])
            rows_in.append([l_pt + n_b * 0.016, c_pt + n_b * 0.024, r_pt + n_b * 0.016])
        body.shell(rows_out, rows_in, "spoon", "spoon_sh", pal_rim="spoon")
        body.mat_kind = prev_mk

    # Lean agile arms with sculpted chocolate-brown wrist/forearm armor & twin bent silver spoons aloft
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh_in = Vector((0.175 * side, -0.018, 0.800))
        sh = Vector((0.232 * side, -0.024, 0.790))
        el = Vector((0.355 * side, -0.062, 0.675))
        fa = Vector((0.360 * side, -0.175, 0.765))
        wr = Vector((0.338 * side, -0.268, 0.848))
        body.limb(
            [
                (sh_in, 0.052, 0.050),
                (sh, 0.046, 0.044),
                (el, 0.040, 0.040),
                (fa, 0.054, 0.054),
                (wr, 0.042, 0.042),
            ],
            lambda k, _i: "gold" if k < 2 else ("brown_hi" if k == 2 else "brown"),
            segs=10,
            cap_start="brown",
            cap_end="brown_dk",
            smooth_path=True,
        )
        # Sculpted angular wrist/forearm bracer plate & sharp elbow spur
        body.sphere(el, 0.052, 0.052, 0.050, "brown_dk", segs=8, rings=5)
        body.cone(el + Vector((0.0, 0.015, 0.0)), el + Vector((0.046 * side, 0.090, -0.048)), 0.028, "brown_hi", segs=6, r_tip=0.004)
        body.rounded_belt_or_collar((wr.x, wr.y, wr.z - 0.008), 0.048, 0.048, 0.036, "brown_hi", "brown_dk", segs=8)

        hand_p = Vector((0.335 * side, -0.282, 0.862))
        body.sphere(hand_p, 0.042, 0.044, 0.040, "gold_hi", segs=8, rings=5)
        for dz in (-0.016, 0.0, 0.016):
            f_base = hand_p + Vector((0.010 * side, -0.022, dz))
            f_mid = hand_p + Vector((-0.006 * side, -0.042, dz + 0.002))
            f_tip = hand_p + Vector((-0.020 * side, -0.030, dz))
            body.limb([(f_base, 0.011, 0.011), (f_mid, 0.009, 0.009), (f_tip, 0.004, 0.004)], "gold", segs=5, cap_start="gold", cap_end="nail")
        body.cone(hand_p + Vector((-0.016 * side, -0.006, 0.022)), hand_p + Vector((0.004 * side, -0.028, 0.034)), 0.011, "gold_hi", segs=5, r_tip=0.005)
        _big_psy_spoon(hand_p, side)

    # Lean agile golden legs with sculpted angular chocolate-brown knee & shin armor plates (no boxy tubes!)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        hip_p = Vector((0.128 * side, 0.015, 0.420))
        body.sphere(hip_p, 0.088, 0.090, 0.086, "gold", segs=10, rings=6)
        body.tag = tag
        knee_p = Vector((0.196 * side, -0.105, 0.275))
        ankle_p = Vector((0.162 * side, 0.026, 0.118))
        foot_p = Vector((0.158 * side, -0.020, 0.042))
        body.limb(
            [
                (hip_p, 0.084, 0.088),
                (knee_p, 0.060, 0.064),
                (ankle_p, 0.048, 0.052),
                (foot_p, 0.044, 0.048),
            ],
            "gold",
            segs=10,
            cap_start="gold",
            cap_end="gold_dk",
            smooth_path=True,
        )
        # Sculpted angular shield-shaped chocolate-brown knee armor guard + contoured shin plate
        knee_plate = [
            knee_p + Vector((-0.054, -0.048, 0.032)),
            knee_p + Vector((0.000, -0.072, 0.068)),
            knee_p + Vector((0.054, -0.048, 0.032)),
            knee_p + Vector((0.046, -0.056, -0.058)),
            knee_p + Vector((0.000, -0.066, -0.082)),
            knee_p + Vector((-0.046, -0.056, -0.058)),
        ]
        body.bevel_plate(knee_plate, Vector((0.0, 0.072, -0.008)), "brown_hi", "brown_dk", pal_rim="brown", bevel=0.22)
        shin_mid = knee_p.lerp(ankle_p, 0.50)
        shin_plate = [
            knee_p + Vector((-0.044, -0.044, -0.028)),
            knee_p + Vector((0.044, -0.044, -0.028)),
            shin_mid + Vector((0.040, -0.046, 0.0)),
            ankle_p + Vector((0.032, -0.044, 0.022)),
            ankle_p + Vector((0.000, -0.052, 0.008)),
            ankle_p + Vector((-0.032, -0.044, 0.022)),
            shin_mid + Vector((-0.040, -0.046, 0.0)),
        ]
        body.bevel_plate(shin_plate, Vector((0.0, 0.068, 0.0)), "brown", "brown_dk", pal_rim="brown_dk", bevel=0.20)
        _add_arched_paw(
            body,
            0.160 * side,
            -0.062,
            0.0,
            0.114,
            0.172,
            0.056,
            "gold_dk",
            pal_claw="nail",
            claw_count=2,
            claw_len=0.046,
            claw_r=0.014,
            toe_pal="gold",
        )

    core.finalize(body, mat_pal, col, seed=902, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.38), (0.0, 0.0, 0.58)),
        ("Body", "Root", (0.0, 0.0, 0.58), (0.0, -0.03, 0.90)),
        ("Head", "Body", (0.0, -0.03, 0.90), (0.0, -0.06, 1.22)),
        ("Ear.L", "Head", (0.086, -0.028, 1.116), (0.298, 0.148, 1.482)),
        ("Ear.R", "Head", (-0.086, -0.028, 1.116), (-0.298, 0.148, 1.482)),
        ("Arm.L", "Body", (0.22, -0.02, 0.80), (0.335, -0.27, 0.85)),
        ("Arm.R", "Body", (-0.22, -0.02, 0.80), (-0.335, -0.27, 0.85)),
        ("Leg.L", "Root", (0.138, 0.015, 0.420), (0.160, -0.04, 0.03)),
        ("Leg.R", "Root", (-0.138, 0.015, 0.420), (-0.160, -0.04, 0.03)),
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
        face_ortho=0.66,
    )


# ======================================================================================
# 10. MAGMAJOE (#126 Magmar) — ~1.35 m upright crimson-and-yellow flame-patterned biped
# ======================================================================================
def build_magmajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "red": "#df381c",
        "red_hi": "#f55c24",
        "red_dk": "#9c1e0e",
        "yellow": "#f7cc36",
        "yellow_hi": "#fde86e",
        "beak": "#f7c634",
        "beak_hi": "#fde264",
        "beak_dk": "#c47f10",
        "flame_out": "#ea481c",
        "flame_collar": "#f79a1e",
        "flame_tip": "#fde047",
        "shackle": "#262b36",
        "shackle_hi": "#5d6882",
        "claw": "#f7f0dc",
    }
    tags = ["root", "body", "head", "collar_a", "collar_b", "tail", "flame_tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.08, 0.99)
    head_r = (0.178, 0.178, 0.158)
    face_s = (0.86, 0.80)
    col, mat_pal, body = setup_sculpted_creature(
        "magmajoe",
        "Magmajoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=1001,
        pal_main="red",
        pal_rim="red",
        face_scale=face_s,
        rim_width=0.009,
        protrude=0.006,
        segs=18,
        rings=10,
    )

    def _flame_tongue(
        pts_ctrl: list[tuple[float, float, float]],
        w_base: float,
        w_mid: float,
        thick: float,
        pal_top: str,
        pal_bot: str,
        pal_tip: str | None = None,
        up_hint: Vector = Vector((0.0, -1.0, 0.25)),
    ):
        """Build a crisp faceted sculptural flame tongue via catmull loft & tip fan."""
        pts = core.catmull([Vector(p) for p in pts_ctrl], samples=2)
        m = len(pts)
        rings = []
        for i, p in enumerate(pts):
            u = i / max(1, m - 1)
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            u_v, v_v = core.ortho_frame(tan, up_hint)
            w_cur = max(0.010, (w_base * (1.0 - 0.10 * u) + w_mid * math.sin(math.pi * min(1.0, u * 0.86))) * (1.0 - 0.78 * (u ** 1.9)))
            t_cur = max(0.006, thick * (1.0 - 0.65 * (u ** 1.6)))
            hw, ht = w_cur * 0.5, t_cur * 0.5
            rings.append(
                [
                    p + u_v * hw,
                    p + u_v * (hw * 0.42) + v_v * (ht * 0.72),
                    p + v_v * ht,
                    p - u_v * (hw * 0.42) + v_v * (ht * 0.72),
                    p - u_v * hw,
                    p - v_v * (ht * 0.65),
                ]
            )

        def _fpal(k: int, idx: int) -> str:
            u_k = k / max(1, m - 2)
            if pal_tip is not None and u_k >= 0.62:
                return pal_tip
            return pal_top if idx in (0, 1, 2, 3) else pal_bot

        vr = body.loft(rings, _fpal, closed=True, cap_start=pal_bot)
        tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else Vector((0.0, 0.0, 1.0))
        body.fan(vr[-1], pts[-1] + tan_end * max(0.010, w_mid * 0.14), pal_tip or pal_top)

    def _contoured_flame_patch(
        front_pts: list[Vector],
        ctr_pt: Vector,
        out_nrm: Vector,
        depth: float = 0.016,
        pal_top: str = "yellow",
        pal_rim: str = "flame_collar",
    ):
        """Closed surface-hugging golden flame accent embedded cleanly into crimson muscle."""
        n = len(front_pts)
        if n < 3:
            return
        nrm = out_nrm.normalized()
        avg_cross = Vector((0.0, 0.0, 0.0))
        for i in range(n):
            avg_cross += (front_pts[i] - ctr_pt).cross(front_pts[(i + 1) % n] - ctr_pt)
        pts_f = front_pts[::-1] if avg_cross.dot(nrm) < 0 else list(front_pts)
        pts_b = [p - nrm * depth for p in pts_f]
        ctr_b = ctr_pt - nrm * (depth * 1.15)
        vr_f = [body.vert(p) for p in pts_f]
        vr_b = [body.vert(p) for p in pts_b]
        vc_f = body.vert(ctr_pt)
        vc_b = body.vert(ctr_b)
        for i in range(n):
            j = (i + 1) % n
            body.face((vr_f[i], vr_f[j], vc_f), pal_top)
            body.face((vr_b[j], vr_b[i], vr_f[i], vr_f[j]), pal_rim)
            body.face((vr_b[j], vr_b[i], vc_b), pal_rim)

    # Fierce volcanic duck-drake head: sculpted crimson brow, solid crimson jaw & sharp duck-drake bill (ZERO side-view gap!),
    # crowned by iconic twin bulbous fiery crimson-orange forehead domes!
    body.tag = "head"
    body.sphere((0.0, -0.072, 1.088), 0.166, 0.160, 0.084, "red", segs=12, rings=6)
    for side in (1, -1):
        brow_pts = [
            Vector((0.012 * side, -0.222, 1.076)),
            Vector((0.092 * side, -0.204, 1.086)),
            Vector((0.152 * side, -0.138, 1.072)),
            Vector((0.138 * side, -0.074, 1.124)),
            Vector((0.068 * side, -0.118, 1.130)),
            Vector((0.010 * side, -0.168, 1.120)),
        ]
        body.bevel_plate(brow_pts, Vector((0.0, 0.102, -0.036)), "red_hi", "red", "red_dk", bevel=0.26)
        # Sculpted swept cheek-ear crest framing lower temples cleanly
        ear_pts = [
            Vector((0.132 * side, -0.115, 0.960)),
            Vector((0.188 * side, -0.062, 0.978)),
            Vector((0.172 * side, -0.010, 0.920)),
            Vector((0.118 * side, -0.082, 0.910)),
        ]
        body.bevel_plate(ear_pts, Vector((-0.036 * side, 0.056, 0.0)), "red_hi", "red_dk", "red", bevel=0.24)

    # Solid crimson lower-jaw cradle extending continuously from skull behind Joe's chin to bill base (ZERO side-view gap!)
    body.sphere((0.0, -0.112, 0.874), 0.144, 0.138, 0.052, "red", segs=14, rings=6)
    body.limb(
        [
            ((0.0, -0.070, 0.878), 0.128, 0.044),
            ((0.0, -0.155, 0.874), 0.118, 0.038),
            ((0.0, -0.220, 0.870), 0.094, 0.030),
        ],
        "red",
        segs=12,
        cap_start="red",
        cap_end="red",
    )

    # Sharp sculpted golden-yellow duck-drake bill cleanly seated beneath Joe's chin (upper ridge z <= 0.894 < z_chin=0.899)
    bill_stations = [
        (0.0, -0.095, 0.866, 0.078, 0.028),
        (0.0, -0.180, 0.865, 0.090, 0.030),
        (0.0, -0.265, 0.862, 0.106, 0.026),
        (0.0, -0.348, 0.856, 0.078, 0.018),
        (0.0, -0.408, 0.850, 0.038, 0.012),
    ]
    u_bx = Vector((1.0, 0.0, 0.0))
    v_bz = Vector((0.0, 0.0, 1.0))
    bill_rings = []
    for bx, by, bz, brx, brz in bill_stations:
        ring = core.axis_ring(Vector((bx, by, bz)), u_bx, v_bz, brx, brz, 12)
        # Subtle sharp central culmen crest on top of drake bill (index 3 is +Z)
        ring[3] += Vector((0.0, 0.0, brz * 0.28))
        bill_rings.append(ring)
    vr_bill = body.loft(
        bill_rings,
        lambda _k, i: "beak_dk" if i in (7, 8, 9, 10, 11) else ("beak_hi" if i in (2, 3, 4) else "beak"),
        closed=True,
        cap_start="beak_dk",
    )
    body.fan(vr_bill[-1], Vector((0.0, -0.436, 0.846)), "beak_hi")

    # Iconic twin bulbous fiery crimson-orange forehead domes crowning the skull
    for side, c_tag in ((1, "collar_a"), (-1, "collar_b")):
        body.tag = "head"
        body.sphere((0.082 * side, -0.068, 1.084), 0.096, 0.096, 0.084, "red", segs=12, rings=6)
        body.tag = c_tag
        dome_sec = core.Sec(
            [
                (1.055, -0.070, 0.076, 0.074, 0.074),
                (1.102, -0.066, 0.104, 0.102, 0.100),
                (1.150, -0.052, 0.108, 0.106, 0.102),
                (1.196, -0.026, 0.090, 0.088, 0.086),
                (1.226, 0.004, 0.056, 0.056, 0.054),
            ]
        )
        dome_rings = [[p + Vector((0.094 * side, 0.0, 0.0)) for p in dome_sec.ring(z, 12)] for z in dome_sec.z]
        vr_d = body.loft(
            dome_rings,
            lambda k, _i: "flame_out" if k >= 3 else ("red_hi" if k >= 1 else "red"),
            closed=True,
            cap_start="red",
        )
        body.fan(vr_d[-1], Vector((0.094 * side, 0.022, 1.244)), "flame_out")
    body.tag = "head"
    body.sphere((0.0, 0.010, 1.088), 0.086, 0.082, 0.074, "red_hi", segs=10, rings=5)

    # Plump muscular volcanic drake torso with strictly symmetric jagged golden-yellow chest flame-pattern
    body.tag = "body"
    segs_t = 24
    torso_sec = core.Sec(
        [
            (0.27, 0.02, 0.220, 0.185, 0.194),
            (0.37, 0.02, 0.244, 0.205, 0.212),
            (0.48, 0.01, 0.236, 0.198, 0.204),
            (0.59, 0.00, 0.268, 0.222, 0.226),
            (0.69, -0.01, 0.286, 0.230, 0.236),
            (0.77, -0.02, 0.228, 0.188, 0.198),
            (0.83, -0.03, 0.158, 0.134, 0.144),
        ],
        pf=0.92,
        pb=1.0,
    )
    belly_back = core.ring_back_set(segs_t, 4)
    body.loft(
        [torso_sec.ring(z, segs_t) for z in torso_sec.z],
        lambda _k, i: "red_dk" if i in belly_back else "red",
        closed=True,
        cap_start="red_dk",
        cap_end="red",
    )

    # Strictly symmetric sculpted jagged golden-yellow chest & belly flame-pattern inlaid cleanly on front torso
    def _tfront(x: float, z: float, out: float = 0.010) -> Vector:
        ang_c = -math.pi * 0.5
        p_c = torso_sec.pt(ang_c, z)
        # Approximate angle on front torso from x / rx
        rx_approx = 0.245
        ang = ang_c + math.asin(max(-0.92, min(0.92, x / rx_approx)))
        return torso_sec.pt(ang, z, grow=out)

    # Main symmetric golden belly & 3-peak jagged flame chest shield
    chest_flame_pts = [
        _tfront(0.000, 0.295, 0.010),
        _tfront(0.110, 0.345, 0.010),
        _tfront(0.138, 0.455, 0.010),
        _tfront(0.108, 0.555, 0.010),
        _tfront(0.168, 0.655, 0.010),   # outer right flame peak
        _tfront(0.088, 0.610, 0.010),
        _tfront(0.048, 0.725, 0.010),   # inner right flame peak
        _tfront(0.000, 0.665, 0.010),   # center notch
        _tfront(-0.048, 0.725, 0.010),  # inner left flame peak
        _tfront(-0.088, 0.610, 0.010),
        _tfront(-0.168, 0.655, 0.010),  # outer left flame peak
        _tfront(-0.108, 0.555, 0.010),
        _tfront(-0.138, 0.455, 0.010),
        _tfront(-0.110, 0.345, 0.010),
    ]
    _contoured_flame_patch(chest_flame_pts, _tfront(0.0, 0.495, 0.014), Vector((0.0, -1.0, 0.0)), depth=0.024, pal_top="yellow", pal_rim="flame_collar")

    # Crisp sculpted dorsal spine flame-fin plates
    for bz, bh in ((0.41, 0.074), (0.54, 0.088), (0.67, 0.076)):
        body.cone((0.0, 0.20, bz), (0.0, 0.36, bz + bh), 0.056, "red_dk", segs=6)

    # Strong neck bridge + bold jagged golden-yellow flame-crest collar
    body.limb(
        [((0.0, -0.02, 0.78), 0.146, 0.134), ((0.0, -0.06, 0.89), 0.128, 0.116)],
        "red",
        segs=12,
        cap_start="red",
        cap_end="red",
    )
    body.sphere((0.0, -0.025, 0.775), 0.200, 0.172, 0.058, "flame_out", segs=14, rings=5)

    # Outer tier of 12 sweeping sculpted golden-yellow & fiery-amber collar flames flaring boldly around shoulders & back
    for idx in range(12):
        ra = math.radians(idx * 30.0 + 15.0)
        sx_a, cy_a = math.sin(ra), -math.cos(ra)
        if cy_a < -0.78:
            continue
        z_dip = 0.092 if cy_a < -0.35 else (0.036 if cy_a < 0.0 else 0.0)
        rb = (sx_a * 0.172, -0.025 + cy_a * 0.148, 0.752 - z_dip * 0.45)
        rm = (sx_a * 0.298, -0.025 + cy_a * 0.246, 0.856 - z_dip * 0.80)
        rt = (sx_a * 0.376, -0.025 + cy_a * 0.296, 0.980 - z_dip * 1.15)
        _flame_tongue(
            [rb, rm, rt],
            0.148,
            0.134,
            0.038,
            "flame_tip",
            "flame_collar",
            "flame_tip",
            up_hint=Vector((-sx_a, -cy_a, 0.35)).normalized(),
        )
    # Inner crown tier of 8 bright golden-amber flame plumes framing neck & nape
    for idx in range(8):
        ra = math.radians(idx * 45.0)
        sx_a, cy_a = math.sin(ra), -math.cos(ra)
        if cy_a < -0.52:
            continue
        z_dip = 0.044 if cy_a < -0.15 else 0.0
        rb = (sx_a * 0.142, -0.030 + cy_a * 0.122, 0.782 - z_dip * 0.35)
        rm = (sx_a * 0.232, -0.030 + cy_a * 0.192, 0.888 - z_dip * 0.80)
        rt = (sx_a * 0.275, -0.030 + cy_a * 0.226, 0.996 - z_dip * 1.10)
        _flame_tongue(
            [rb, rm, rt],
            0.116,
            0.106,
            0.030,
            "yellow_hi",
            "flame_collar",
            "flame_tip",
            up_hint=Vector((-sx_a, -cy_a, 0.40)).normalized(),
        )

    # Athletic clawed arms with sculpted deltoids, gleaming dark steel wrist shackles & 3-clawed hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.242 * side, -0.015, 0.720), 0.118, 0.108, 0.102, "red_hi", segs=10, rings=5)
        body.tag = tag
        body.sphere((0.256 * side, -0.015, 0.720), 0.108, 0.100, 0.094, "red_hi", segs=10, rings=5)
        body.limb(
            [
                ((0.256 * side, -0.015, 0.720), 0.094, 0.092),
                ((0.356 * side, -0.080, 0.620), 0.080, 0.080),
                ((0.288 * side, -0.235, 0.558), 0.068, 0.068),
            ],
            "red",
            segs=10,
            cap_start="red_hi",
            cap_end="red",
            smooth_path=True,
        )
        for fx, fy, fz in ((0.314 * side, -0.078, 0.642), (0.326 * side, -0.145, 0.588)):
            body.cone((fx, fy, fz), (fx + 0.068 * side, fy - 0.01, fz + 0.036), 0.034, "red_dk", segs=6)
        add_faceted_ring(body, (0.294 * side, -0.204, 0.568), (0.65, 0.25 * side, 0.0), 0.074, 0.026, "shackle", segs=12, tube_segs=5)
        for s_ang in (0.0, math.pi * 0.5, math.pi, math.pi * 1.5):
            st_off = Euler((0.65, 0.25 * side, 0.0), "XYZ").to_matrix() @ Vector((math.cos(s_ang) * 0.082, 0.0, math.sin(s_ang) * 0.082))
            body.sphere(Vector((0.294 * side, -0.204, 0.568)) + st_off, 0.015, 0.015, 0.015, "shackle_hi", segs=6, rings=4)
        body.sculpted_claw_hand(
            wrist=(0.288 * side, -0.235, 0.558),
            forward=(-0.18 * side, -0.94, -0.24),
            up=(0.06 * side, 0.24, 0.97),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.062,
            pal_hand="red_dk",
            pal_claw="claw",
            fingers=3,
        )

    # Athletic muscular crimson bipedal legs with symmetric golden thigh-flame streaks, steel anklets & 2-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.175, 0.34, 0.18, 0.144, 0.102, 0.080, "red", "red_dk", "claw", (0.158, 0.202, 0.070), 2)
        n_th = Vector((0.46 * side, -0.88, 0.12)).normalized()
        c_th = Vector((0.184 * side, -0.114, 0.225))
        flame_pts = [
            c_th + Vector((0.0, 0.010, -0.056)),
            c_th + Vector((0.036 * side, -0.010, -0.018)),
            c_th + Vector((0.022 * side, -0.008, 0.048)),
            c_th + Vector((-0.014 * side, -0.002, 0.062)),
            c_th + Vector((-0.034 * side, 0.012, -0.014)),
        ]
        _contoured_flame_patch(flame_pts, c_th + n_th * 0.003, n_th, depth=0.014)
        add_faceted_ring(body, (0.184 * side, -0.014, 0.106), (math.pi * 0.5, 0.0, 0.0), 0.090, 0.026, "shackle", segs=12, tube_segs=5)
        for s_ang in (0.0, math.pi * 0.5, math.pi, math.pi * 1.5):
            sx_s = 0.184 * side + math.cos(s_ang) * 0.098
            sy_s = -0.014 + math.sin(s_ang) * 0.098
            body.sphere((sx_s, sy_s, 0.106), 0.016, 0.016, 0.016, "shackle_hi", segs=6, rings=4)

    # Sweeping arched volcanic tail (smooth S-curve!) erupting into a vibrant layered multi-tongue flame plume
    body.tag = "tail"
    body.sphere((0.0, 0.15, 0.36), 0.116, 0.116, 0.106, "red", segs=10, rings=5)
    body.tail(
        [
            ((0.0, 0.15, 0.36), 0.110, 0.110),
            ((0.16, 0.36, 0.30), 0.088, 0.088),
            ((0.35, 0.46, 0.44), 0.072, 0.072),
            ((0.43, 0.38, 0.68), 0.056, 0.056),
            ((0.42, 0.33, 0.82), 0.048, 0.048),
        ],
        "red",
        segs=12,
        cap_start="red_dk",
        cap_end="flame_out",
        smooth_path=True,
    )
    body.tag = "flame_tail"
    t_tip = Vector((0.42, 0.34, 0.78))
    _add_layered_flame(body, t_tip, height=0.48, radius=0.148, pal_out="flame_out", pal_in="flame_tip")
    for idx_t, (p1, p2, p3, p_col) in enumerate((
        ((0.42, 0.34, 0.78), (0.54, 0.44, 0.99), (0.48, 0.50, 1.28), "flame_collar"),
        ((0.42, 0.34, 0.78), (0.30, 0.45, 0.98), (0.26, 0.52, 1.23), "flame_out"),
        ((0.42, 0.34, 0.78), (0.53, 0.25, 0.97), (0.57, 0.20, 1.19), "flame_tip"),
        ((0.42, 0.34, 0.78), (0.34, 0.24, 0.98), (0.36, 0.18, 1.17), "flame_collar"),
        ((0.42, 0.34, 0.78), (0.43, 0.36, 1.07), (0.39, 0.40, 1.35), "flame_tip"),
        ((0.42, 0.34, 0.78), (0.48, 0.30, 0.94), (0.52, 0.28, 1.14), "flame_out"),
    )):
        _flame_tongue(
            [p1, p2, p3],
            0.106,
            0.120,
            0.068,
            p_col,
            "flame_out",
            "flame_tip",
            up_hint=Vector((1.0, 0.0, 0.2)) if (idx_t % 2 == 1) else Vector((0.0, -1.0, 0.2)),
        )

    core.finalize(body, mat_pal, col, seed=1002, jitter=0.026, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.32), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.03, 0.82)),
        ("Head", "Body", (0.0, -0.04, 0.82), (0.0, -0.06, 1.16)),
        ("FlameCollarA", "Head", (0.078, -0.05, 1.10), (0.10, 0.02, 1.24)),
        ("FlameCollarB", "Head", (-0.078, -0.05, 1.10), (-0.10, 0.02, 1.24)),
        ("Tail", "Body", (0.0, 0.15, 0.36), (0.42, 0.33, 0.82)),
        ("FlameTail", "Tail", (0.42, 0.34, 0.78), (0.42, 0.34, 1.26)),
        ("Arm.L", "Body", (0.25, -0.015, 0.72), (0.288, -0.235, 0.558)),
        ("Arm.R", "Body", (-0.25, -0.015, 0.72), (-0.288, -0.235, 0.558)),
        ("Leg.L", "Root", (0.172, 0.0, 0.34), (0.180, -0.03, 0.03)),
        ("Leg.R", "Root", (-0.172, 0.0, 0.34), (-0.180, -0.03, 0.03)),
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
        "amber": "#f29d18",
        "amber_hi": "#f9be48",
        "orange": "#e06d10",
        "orange_dk": "#b84e08",
        "cream": "#faeec0",
        "cream_groove": "#e3cf94",
        "teal": "#128a7e",
        "teal_dk": "#0b5c54",
        "gold": "#f7c438",
        "horn": "#fcf8e6",
        "claw": "#fcf8e6",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail1", "tail2", "flame_a", "flame_b", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.145, 1.15)
    head_r = (0.192, 0.198, 0.164)
    face_s = (1.04, 0.98)
    col, mat_pal, body = setup_sculpted_creature(
        "dracojoe",
        "Dracojoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=1101,
        pal_main="amber",
        pal_rim="amber",
        face_scale=face_s,
        rim_width=0.008,
        protrude=0.005,
        segs=16,
        rings=9,
    )

    # Charming rounded golden-amber dragon head: smooth friendly brow, plump cheeks, rounded snout below chin, ivory horn & S-curved golden antennae
    _add_sculpted_brow(body, head_c, head_r, face_s, "amber", arch_z=0.007, ridge_r=0.011, fwd=0.003, dip=0.003, flare_x=0.88)
    _add_lower_snout(
        body,
        head_c,
        head_r,
        face_s,
        "amber",
        "amber_hi",
        proj=0.068,
        width_s=0.92,
        depth_z=0.058,
        nostril_pal="orange_dk",
        back_w_s=0.86,
        back_z_lift=0.008,
    )
    body.tag = "head"
    body.mat_kind = "gloss"
    body.limb(
        [
            ((0.0, -0.165, 1.240), 0.028, 0.028),
            ((0.0, -0.200, 1.320), 0.017, 0.017),
            ((0.0, -0.232, 1.388), 0.005, 0.005),
        ],
        "horn",
        segs=8,
        cap_start="horn",
        cap_end="horn",
        smooth_path=True,
    )
    body.mat_kind = None
    for side in (1, -1):
        body.sphere((0.124 * side, -0.155, 1.086), 0.064, 0.066, 0.052, "amber", segs=10, rings=5)
        body.sphere((0.072 * side, -0.095, 1.262), 0.030, 0.030, 0.026, "amber", segs=8, rings=4)
        body.limb(
            [
                ((0.072 * side, -0.095, 1.255), 0.022, 0.022),
                ((0.112 * side, -0.050, 1.385), 0.018, 0.018),
                ((0.190 * side, -0.030, 1.515), 0.015, 0.015),
                ((0.300 * side, -0.070, 1.620), 0.012, 0.012),
                ((0.405 * side, -0.160, 1.662), 0.010, 0.010),
                ((0.472 * side, -0.258, 1.625), 0.008, 0.008),
                ((0.492 * side, -0.318, 1.568), 0.007, 0.007),
            ],
            "gold",
            segs=8,
            cap_start="amber",
            cap_end="gold",
            smooth_path=True,
        )
        body.sphere((0.492 * side, -0.318, 1.568), 0.012, 0.012, 0.012, "gold", segs=8, rings=4)

    # Plump warm-amber pear-dragon body with strictly L/R-symmetric flush gently-grooved pale-cream ventral belly
    body.tag = "body"
    segs = 24
    half_w = 4
    torso_sec = core.Sec(
        [
            (0.20, 0.04, 0.305, 0.282, 0.292),
            (0.31, 0.03, 0.402, 0.382, 0.354),
            (0.42, 0.02, 0.414, 0.394, 0.362),
            (0.54, 0.01, 0.362, 0.340, 0.320),
            (0.66, 0.00, 0.292, 0.268, 0.264),
            (0.77, -0.02, 0.226, 0.202, 0.208),
            (0.87, -0.04, 0.174, 0.156, 0.164),
        ],
        pf=0.92,
        pb=1.0,
    )
    belly_set = core.ring_front_set(segs, half_w)

    def _belly_span(z: float) -> float:
        zs_ctrl = [0.20, 0.31, 0.42, 0.54, 0.66, 0.77, 0.87]
        sp_ctrl = [50.0, 64.0, 68.0, 65.0, 58.0, 50.0, 44.0]
        for idx in range(len(zs_ctrl) - 1):
            if z <= zs_ctrl[idx + 1]:
                u = max(0.0, min(1.0, (z - zs_ctrl[idx]) / (zs_ctrl[idx + 1] - zs_ctrl[idx])))
                return math.radians(sp_ctrl[idx] + (sp_ctrl[idx + 1] - sp_ctrl[idx]) * u)
        return math.radians(sp_ctrl[-1])

    # Smooth pillowy belly rings with gentle horizontal grooves (strictly symmetric angular span)
    torso_rows = [
        (0.20, 0.0, False),
        (0.300, 0.0, False),
        (0.312, -0.0055, True),
        (0.324, 0.0, False),
        (0.410, 0.0, False),
        (0.422, -0.0055, True),
        (0.434, 0.0, False),
        (0.530, 0.0, False),
        (0.542, -0.0055, True),
        (0.554, 0.0, False),
        (0.650, 0.0, False),
        (0.662, -0.0055, True),
        (0.674, 0.0, False),
        (0.760, 0.0, False),
        (0.772, -0.005, True),
        (0.784, 0.0, False),
        (0.87, 0.0, False),
    ]

    rem = segs - 2 * half_w
    torso_rings = []
    for z, grow, _is_g in torso_rows:
        span = _belly_span(z)
        thetas = [0.0] * segs
        thetas[0] = -math.pi * 0.5
        for m in range(1, half_w + 1):
            ang = span * (m / half_w)
            thetas[m] = -math.pi * 0.5 + ang
            thetas[segs - m] = -math.pi * 0.5 - ang
        back_arc = 2.0 * math.pi - 2.0 * span
        for j in range(1, rem):
            thetas[half_w + j] = (-math.pi * 0.5 + span) + back_arc * (j / rem)
        torso_rings.append([torso_sec.pt(th, z, grow=grow) for th in thetas])

    def draco_torso_pal(k: int, i: int) -> str:
        if i in belly_set:
            return "cream_groove" if (torso_rows[k][2] or torso_rows[k + 1][2]) else "cream"
        return "amber"

    body.loft(torso_rings, draco_torso_pal, closed=True, cap_start="amber", cap_end="amber")

    neck_segs = 16
    neck_front = core.ring_front_set(neck_segs, 2)
    _loft_curved_neck(
        body,
        [
            ((0.0, -0.04, 0.83), 0.172, 0.158),
            ((0.0, -0.08, 0.96), 0.148, 0.138),
            ((0.0, -0.125, 1.09), 0.132, 0.124),
        ],
        pal_front="cream",
        pal_back="amber",
        front_indices=tuple(sorted(neck_front)),
        segs=neck_segs,
        cap_start="amber",
        cap_end="amber",
    )

    # Grand sculpted bat-dragon wings (proud 8-sided amber wing spars over slim 0.0075m teal membranes — zero clipping!)
    def _add_dragonite_wing(side: int, tag: str):
        body.tag = tag
        s_v = Vector((0.15 * side, 0.16, 0.82))
        e_v = Vector((0.40 * side, 0.29, 1.26))
        w_v = Vector((0.76 * side, 0.34, 1.31))
        t_v = Vector((1.00 * side, 0.27, 0.95))
        tr_vs = [
            Vector((0.14 * side, 0.20, 0.63)),
            Vector((0.36 * side, 0.28, 0.66)),
            Vector((0.58 * side, 0.31, 0.70)),
            Vector((0.78 * side, 0.31, 0.77)),
            Vector((0.93 * side, 0.27, 0.86)),
        ]
        body.sphere(s_v, 0.048, 0.046, 0.044, "amber", segs=8, rings=5)
        lead_st = [s_v, s_v.lerp(e_v, 0.56), e_v, w_v, t_v]
        n_sp = 9
        lps, mps, tps = [], [], []
        out_rows, in_rows = [], []
        # Membrane half-thickness = 0.0075m (thick_w = 0.015m) stays strictly inside all 8-sided amber spars (r >= 0.015m).
        thick_w, spar_r, camber_w = 0.015, 0.040, 0.064
        for k in range(n_sp):
            u = k / (n_sp - 1)
            f = u * 4.0
            i0 = min(int(f), 3)
            lp = lead_st[i0].lerp(lead_st[i0 + 1], f - i0)
            tp = tr_vs[i0].lerp(tr_vs[i0 + 1], f - i0)
            if k % 2 == 1 and k < n_sp - 1:
                tp = tp.lerp(lp, 0.14)
            arch = math.sin(u * math.pi) * camber_w + camber_w * 0.22
            mp = lp.lerp(tp, 0.48) + Vector((0.0, -0.014, arch))
            lps.append(lp)
            mps.append(mp)
            tps.append(tp)
            chord = (tp - lp).normalized()
            span = (w_v - s_v).normalized()
            nrm = span.cross(chord).normalized()
            if nrm.y > 0:
                nrm = -nrm
            off = nrm * (thick_w * 0.5)
            out_rows.append([lp + off, mp + off, tp + off])
            in_rows.append([lp - off, mp - off, tp - off])
        spar_rads = [
            (
                lp,
                max(0.0185, spar_r * (1.0 - 0.50 * ((k / (n_sp - 1)) ** 1.15))),
                max(0.0175, spar_r * 0.94 * (1.0 - 0.50 * ((k / (n_sp - 1)) ** 1.15))),
            )
            for k, lp in enumerate(lps)
        ]
        body.limb(spar_rads, "amber", segs=8, cap_start="amber", cap_end="amber", smooth_path=False)
        thumb_b = e_v + Vector((0.012 * side, -0.022, 0.036))
        thumb_t = e_v + Vector((0.034 * side, -0.076, 0.104))
        body.cone(e_v, thumb_b, spar_r * 0.56, "amber", segs=6, r_tip=spar_r * 0.40)
        body.cone(thumb_b, thumb_t, spar_r * 0.40, "horn", segs=6)
        body.sphere(e_v, spar_r * 0.92, spar_r * 0.88, spar_r * 0.88, "amber", segs=8, rings=4)
        body.sphere(w_v, spar_r * 0.76, spar_r * 0.72, spar_r * 0.72, "amber", segs=8, rings=4)
        for k in (2, 4, 6, 8):
            body.limb(
                [
                    (lps[k], 0.023, 0.023),
                    (mps[k], 0.0185, 0.0185),
                    (tps[k], 0.0150, 0.0150),
                ],
                "amber",
                segs=8,
                cap_start="amber",
                cap_end="amber",
                smooth_path=False,
            )
        body.shell(out_rows, in_rows, "teal", "teal_dk", pal_rim="teal_dk")

    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = "body"
        body.limb(
            [
                ((0.06 * side, 0.12, 0.77), 0.074, 0.068),
                ((0.15 * side, 0.16, 0.82), 0.056, 0.050),
            ],
            "amber",
            segs=8,
            cap_start="amber",
            cap_end="amber",
            smooth_path=False,
        )
        _add_dragonite_wing(side, tag)

    # Sturdy muscular 3-clawed arms & stomping dragon legs
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.220 * side, -0.02, 0.74), 0.088, 0.084, 0.080, "amber", segs=10, rings=5)
        body.limb(
            [
                ((0.225 * side, -0.02, 0.74), 0.078, 0.076),
                ((0.340 * side, -0.10, 0.65), 0.070, 0.068),
                ((0.295 * side, -0.25, 0.59), 0.058, 0.055),
            ],
            "amber",
            segs=10,
            cap_start="amber",
            cap_end="amber",
            smooth_path=True,
        )
        body.sculpted_claw_hand(
            wrist=(0.295 * side, -0.25, 0.59),
            forward=(-0.18 * side, -0.92, -0.26),
            up=(0.06 * side, 0.26, 0.96),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.055,
            pal_hand="amber",
            pal_claw="claw",
            fingers=3,
        )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        fx = 0.236 * side
        body.sphere((0.208 * side, 0.015, 0.35), 0.184, 0.192, 0.174, "amber", segs=12, rings=6)
        body.limb(
            [
                ((0.214 * side, 0.015, 0.35), 0.178, 0.188),
                ((0.252 * side, -0.022, 0.25), 0.162, 0.174),
                ((0.244 * side, -0.036, 0.15), 0.120, 0.128),
                ((fx, -0.012, 0.060), 0.096, 0.106),
            ],
            "amber",
            segs=12,
            cap_start="amber",
            cap_end="amber",
            smooth_path=True,
        )
        _add_arched_paw(
            body,
            fx,
            -0.060,
            0.0,
            0.204,
            0.258,
            0.088,
            "amber",
            pal_claw="claw",
            claw_count=3,
            claw_len=0.062,
            claw_r=0.020,
        )

    # Grand sweeping tapered dragon tail with seamless gently-grooved cream ventral belly running to tip
    def _add_tail_seg(tag_name: str, pts_rads: list[tuple[tuple[float, float, float], float, float, bool]], segs_t: int = 14):
        body.tag = tag_name
        rings_t = []
        m = len(pts_rads)
        under_set = core.ring_front_set(segs_t, 3)
        for idx, (pt, rx, ry, is_band) in enumerate(pts_rads):
            p = Vector(pt)
            if idx == 0:
                tan = (Vector(pts_rads[1][0]) - p).normalized()
            elif idx == m - 1:
                tan = (p - Vector(pts_rads[m - 2][0])).normalized()
            else:
                tan = (Vector(pts_rads[idx + 1][0]) - Vector(pts_rads[idx - 1][0])).normalized()
            u_ax, v_ax = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
            if v_ax.z < 0.0:
                v_ax = -v_ax
                u_ax = -u_ax
            g = -0.004 if is_band else 0.0
            rings_t.append(core.axis_ring(p, u_ax, v_ax, rx + g, ry + g, segs_t, start=-math.pi * 0.5))
        body.loft(
            rings_t,
            lambda k, i: ("cream_groove" if (pts_rads[k][3] or pts_rads[k + 1][3]) else "cream") if i in under_set else "amber",
            closed=True,
            cap_start="amber",
            cap_end="amber",
        )

    _add_tail_seg(
        "tail1",
        [
            ((0.0, 0.14, 0.32), 0.252, 0.244, False),
            ((0.05, 0.26, 0.29), 0.222, 0.214, False),
            ((0.08, 0.31, 0.285), 0.208, 0.200, True),
            ((0.11, 0.36, 0.28), 0.198, 0.190, False),
            ((0.20, 0.47, 0.272), 0.172, 0.166, False),
            ((0.27, 0.54, 0.276), 0.154, 0.148, True),
            ((0.33, 0.59, 0.285), 0.140, 0.134, False),
            ((0.46, 0.67, 0.33), 0.114, 0.110, False),
        ],
        segs_t=14,
    )
    _add_tail_seg(
        "tail2",
        [
            ((0.46, 0.67, 0.33), 0.114, 0.110, False),
            ((0.53, 0.69, 0.37), 0.094, 0.090, False),
            ((0.55, 0.69, 0.39), 0.088, 0.084, True),
            ((0.58, 0.66, 0.44), 0.074, 0.070, False),
            ((0.60, 0.60, 0.52), 0.054, 0.052, False),
            ((0.60, 0.57, 0.57), 0.044, 0.042, True),
            ((0.58, 0.52, 0.63), 0.030, 0.029, False),
            ((0.55, 0.47, 0.69), 0.014, 0.014, False),
        ],
        segs_t=14,
    )
    body.sphere((0.55, 0.47, 0.69), 0.016, 0.016, 0.016, "amber", segs=8, rings=4)

    core.finalize(body, mat_pal, col, seed=1102, jitter=0.022, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.0, 0.30), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.08, 0.90)),
        ("Head", "Body", (0.0, -0.145, 0.99), (0.0, -0.175, 1.27)),
        ("Wing.L", "Body", (0.15, 0.14, 0.77), (0.66, 0.30, 0.95)),
        ("Wing.R", "Body", (-0.15, 0.14, 0.77), (-0.66, 0.30, 0.95)),
        ("Tail1", "Body", (0.0, 0.18, 0.31), (0.39, 0.60, 0.31)),
        ("Tail2", "Tail1", (0.39, 0.60, 0.31), (0.52, 0.50, 0.58)),
        ("Arm.L", "Body", (0.21, -0.03, 0.74), (0.28, -0.24, 0.59)),
        ("Arm.R", "Body", (-0.21, -0.03, 0.74), (-0.28, -0.24, 0.59)),
        ("Leg.L", "Root", (0.22, 0.01, 0.33), (0.242, -0.03, 0.04)),
        ("Leg.R", "Root", (-0.22, 0.01, 0.33), (-0.242, -0.03, 0.04)),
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
        target_z=0.78,
        ortho_scale=1.96,
        face_target=head_c,
        face_ortho=0.66,
    )


# ======================================================================================
# 12. OMNIJOE (Psychic) — ~1.69 m Mewtwojoe (#150): pale lavender & violet psychic legendary
# ======================================================================================
def build_omnijoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "lavender": "#e4dcf0",
        "lavender_hi": "#f3eefb",
        "lavender_sh": "#c5b7d8",
        "violet": "#864ea6",
        "violet_dk": "#5e317a",
        "orchid": "#c28ee6",
        "orb_core": "#b668f0",
        "orb_glow": "#ecc8ff",
    }
    tags = ["root", "body", "head", "tail1", "tail2", "arm_l", "arm_r", "leg_l", "leg_r", "orb_core", "orb_ring1", "orb_ring2"]
    head_c = (0.0, -0.10, 1.48)
    head_r = (0.152, 0.170, 0.148)
    face_s = (1.12, 1.06)
    col, mat_pal, body = setup_sculpted_creature(
        "omnijoe",
        "Omnijoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=1201,
        pal_main="lavender",
        pal_rim="lavender",
        face_scale=face_s,
        rim_width=0.008,
        protrude=0.004,
        segs=16,
        rings=9,
    )

    # Sharper tapered feline cranium: sleek angular brow ridge, tapered cheekbones/chin & deeply seated twin swept-back blunt horns
    _add_sculpted_brow(body, head_c, head_r, face_s, "lavender", arch_z=0.012, ridge_r=0.016, fwd=0.012, dip=0.014, flare_x=0.94)
    _add_lower_snout(body, head_c, head_r, face_s, "lavender", "lavender_sh", proj=0.026, width_s=0.52, depth_z=0.024, back_w_s=0.74, back_z_lift=0.010)
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.112 * side, -0.106, 1.445), 0.044, 0.056, 0.042, "lavender", segs=8, rings=4)
        body.sphere((0.072 * side, -0.055, 1.545), 0.052, 0.054, 0.048, "lavender", segs=10, rings=5)
        body.limb(
            [
                ((0.072 * side, -0.055, 1.545), 0.050, 0.048),
                ((0.105 * side, 0.006, 1.612), 0.040, 0.036),
                ((0.128 * side, 0.074, 1.676), 0.030, 0.027),
                ((0.136 * side, 0.122, 1.714), 0.024, 0.022),
            ],
            "lavender",
            segs=10,
            cap_start="lavender_sh",
            cap_end="lavender_sh",
            smooth_path=True,
        )
        body.sphere((0.136 * side, 0.122, 1.714), 0.024, 0.022, 0.022, "lavender", segs=8, rings=4)

    # Sleek slender neck & arched occipital-to-spine psychic bio-tube cleanly connecting lower skull to upper back
    body.tag = "body"
    _loft_curved_neck(
        body,
        [
            ((0.0, -0.05, 1.24), 0.092, 0.088),
            ((0.0, -0.07, 1.34), 0.078, 0.074),
            ((0.0, -0.09, 1.43), 0.084, 0.082),
        ],
        pal_front="lavender",
        pal_back="lavender_sh",
        front_indices=tuple(sorted(core.ring_front_set(14, 4))),
        segs=14,
        cap_start="lavender",
        cap_end="lavender",
    )
    body.limb(
        [
            ((0.0, 0.022, 1.445), 0.042, 0.042),
            ((0.0, 0.112, 1.392), 0.044, 0.042),
            ((0.0, 0.152, 1.292), 0.040, 0.040),
            ((0.0, 0.122, 1.192), 0.042, 0.042),
            ((0.0, 0.032, 1.120), 0.046, 0.046),
        ],
        "lavender_sh",
        segs=12,
        cap_start="lavender_sh",
        cap_end="lavender_sh",
        smooth_path=True,
    )

    # Towering lean athletic pearlescent-lavender torso: armored pectoral/sternum shield, lean waist & royal-violet pelvis
    torso_segs = 22
    torso_sec = core.Sec(
        [
            (0.44, 0.03, 0.118, 0.110, 0.120),
            (0.52, 0.02, 0.174, 0.160, 0.170),
            (0.60, 0.01, 0.184, 0.170, 0.178),
            (0.68, 0.00, 0.136, 0.126, 0.134),
            (0.78, -0.01, 0.088, 0.082, 0.090),
            (0.89, -0.015, 0.096, 0.088, 0.094),
            (1.00, -0.02, 0.148, 0.128, 0.130),
            (1.11, -0.03, 0.196, 0.156, 0.154),
            (1.20, -0.04, 0.184, 0.144, 0.146),
            (1.28, -0.055, 0.104, 0.094, 0.102),
        ],
        pf=0.88,
        pb=1.0,
    )
    torso_zs = [0.44, 0.52, 0.60, 0.68, 0.78, 0.89, 1.00, 1.11, 1.20, 1.28]
    pelvis_front = core.ring_front_set(torso_segs, 6)

    def mewtwo_torso_pal(k: int, i: int) -> str:
        if k <= 2:
            return "violet"
        if k == 3:
            return "violet" if i in pelvis_front else "lavender"
        if k >= 6 and i in (10, 11):
            return "lavender_sh"
        return "lavender"

    body.loft([torso_sec.ring(z, torso_segs) for z in torso_zs], mewtwo_torso_pal, closed=True, cap_start="violet_dk", cap_end="lavender")

    # Defined armored chest & rib sternum wrapping across pectorals with sharp center sternum keel
    def _add_chest_armor():
        row_specs = [
            (0.950, -24.0, 24.0, 0.004),
            (1.010, -52.0, 52.0, 0.022),
            (1.075, -62.0, 62.0, 0.034),
            (1.140, -64.0, 64.0, 0.036),
            (1.195, -54.0, 54.0, 0.026),
            (1.238, -36.0, 36.0, 0.005),
        ]
        outer, inner = [], []
        ncols = 13
        nr = len(row_specs)
        for r_i, (z, a0, a1, g_max) in enumerate(row_specs):
            vf = r_i / max(1, nr - 1)
            ve = math.sin(math.pi * vf) if 0 < r_i < nr - 1 else 0.0
            orow, irow = [], []
            for c_i in range(ncols):
                uf = c_i / max(1, ncols - 1)
                ue = math.sin(math.pi * uf) if 0 < c_i < ncols - 1 else 0.0
                pectoral = math.sin(math.pi * abs(uf - 0.5) * 2.0) * 0.009 * ve
                keel = 0.018 * max(0.0, 1.0 - abs(uf - 0.5) * 5.0) * ve
                phi = math.radians(a0 + (a1 - a0) * uf)
                th = -math.pi * 0.5 + phi
                g = 0.004 + g_max * (0.35 + 0.65 * ue) * (0.30 + 0.70 * ve) + pectoral + keel
                orow.append(torso_sec.pt(th, z, grow=g))
                irow.append(torso_sec.pt(th, z, grow=-0.018))
            outer.append(orow)
            inner.append(irow)
        body.shell(outer, inner, "lavender_hi", "lavender_sh", pal_rim="lavender_sh")

    _add_chest_armor()
    body.sphere((0.0, 0.045, 0.52), 0.146, 0.146, 0.138, "violet", segs=12, rings=6)

    # Poised slender arms with athletic deltoids & iconic 3 bulb-tipped psychic fingers
    def _add_psychic_hand(tag_name: str, wrist: tuple[float, float, float], fwd: tuple[float, float, float], up: tuple[float, float, float], side_v: tuple[float, float, float], spread: float = 1.0):
        body.tag = tag_name
        w = Vector(wrist)
        f = Vector(fwd).normalized()
        u = Vector(up).normalized()
        s = Vector(side_v).normalized()
        palm_u = u.cross(f)
        if palm_u.length < 1e-5:
            palm_u = Vector((1.0, 0.0, 0.0)).cross(f)
        palm_u.normalize()
        palm_v = f.cross(palm_u).normalized()
        palm_rings = [
            core.axis_ring(w, palm_u, palm_v, 0.030, 0.024, 10),
            core.axis_ring(w + f * 0.028, palm_u, palm_v, 0.040, 0.028, 10),
            core.axis_ring(w + f * 0.056, palm_u, palm_v, 0.036, 0.022, 10),
        ]
        body.loft(palm_rings, "lavender", closed=True, cap_start="lavender", cap_end="lavender")
        for s_off, u_off in ((-0.86 * spread, -0.15), (0.0, 0.35), (0.86 * spread, -0.15)):
            k_p = w + f * 0.052 + s * (0.032 * s_off) + u * (0.012 * u_off)
            m_p = k_p + f * 0.034 + s * (0.018 * s_off) + u * (0.018 * u_off)
            t_p = m_p + f * 0.034 + s * (0.012 * s_off) + u * (0.008 * u_off)
            body.limb(
                [(k_p, 0.013, 0.013), (m_p, 0.011, 0.011), (t_p, 0.010, 0.010)],
                "lavender",
                segs=8,
                cap_start="lavender",
                cap_end="lavender_sh",
                up_hint=u,
                smooth_path=False,
            )
            body.sphere(t_p + f * 0.008, 0.019, 0.019, 0.019, "lavender_hi", segs=8, rings=4)

    body.tag = "body"
    body.sphere((0.180, -0.025, 1.17), 0.064, 0.068, 0.066, "lavender", segs=10, rings=5)
    body.sphere((-0.180, -0.025, 1.17), 0.064, 0.068, 0.066, "lavender", segs=10, rings=5)

    body.tag = "arm_l"
    body.sphere((0.194, -0.025, 1.17), 0.060, 0.064, 0.062, "lavender", segs=10, rings=5)
    body.limb(
        [
            ((0.192, -0.025, 1.17), 0.054, 0.054),
            ((0.335, -0.085, 1.01), 0.041, 0.041),
            ((0.375, -0.265, 1.08), 0.036, 0.035),
        ],
        "lavender",
        segs=12,
        cap_start="lavender_sh",
        cap_end="lavender",
        smooth_path=True,
    )
    _add_psychic_hand("arm_l", (0.375, -0.265, 1.08), (-0.04, -0.82, 0.56), (0.0, 0.56, 0.82), (1.0, 0.0, 0.0), spread=1.12)

    body.tag = "arm_r"
    body.sphere((-0.194, -0.025, 1.17), 0.060, 0.064, 0.062, "lavender", segs=10, rings=5)
    body.limb(
        [
            ((-0.192, -0.025, 1.17), 0.054, 0.054),
            ((-0.330, -0.050, 0.99), 0.041, 0.041),
            ((-0.315, -0.220, 0.90), 0.036, 0.035),
        ],
        "lavender",
        segs=12,
        cap_start="lavender_sh",
        cap_end="lavender",
        smooth_path=True,
    )
    _add_psychic_hand("arm_r", (-0.315, -0.220, 0.90), (0.14, -0.82, -0.55), (-0.12, 0.55, -0.82), (-0.98, -0.18, 0.0), spread=1.12)

    # Powerful feline digitigrade thighs tapering smoothly into slim ankles & 3-toed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.105 * side, 0.010, 0.57), 0.120, 0.132, 0.124, "violet", segs=12, rings=6)
        body.limb(
            [
                ((0.105 * side, 0.010, 0.58), 0.114, 0.126),
                ((0.146 * side, -0.028, 0.46), 0.128, 0.144),
                ((0.148 * side, -0.056, 0.34), 0.098, 0.114),
                ((0.138 * side, -0.038, 0.23), 0.050, 0.056),
                ((0.132 * side, 0.036, 0.132), 0.039, 0.044),
                ((0.132 * side, -0.028, 0.054), 0.042, 0.048),
            ],
            lambda k, _i: "violet" if k <= 1 else "lavender",
            segs=14,
            cap_start="violet",
            cap_end="lavender",
            smooth_path=True,
        )
        _add_arched_paw(
            body,
            0.132 * side,
            -0.058,
            0.0,
            0.114,
            0.184,
            0.054,
            "lavender_sh",
            pal_claw=None,
            claw_count=3,
            toe_pal="lavender_hi",
        )

    # Long sweeping glossy royal-violet tail curving gracefully upward behind opposite the orb (Tail1 parented to Body)
    prev_mk = body.mat_kind
    body.mat_kind = "gloss"
    body.tag = "tail1"
    body.limb(
        [
            ((0.0, 0.05, 0.54), 0.168, 0.164),
            ((-0.06, 0.21, 0.45), 0.142, 0.140),
            ((-0.15, 0.39, 0.37), 0.116, 0.114),
            ((-0.25, 0.56, 0.34), 0.094, 0.094),
            ((-0.34, 0.68, 0.37), 0.078, 0.078),
        ],
        "violet",
        segs=14,
        cap_start="violet_dk",
        cap_end="violet",
        up_hint=Vector((-1, 0, 0)),
        smooth_path=True,
    )
    body.tag = "tail2"
    body.limb(
        [
            ((-0.34, 0.68, 0.37), 0.078, 0.078),
            ((-0.44, 0.76, 0.48), 0.064, 0.064),
            ((-0.51, 0.78, 0.66), 0.054, 0.054),
            ((-0.53, 0.73, 0.86), 0.048, 0.048),
            ((-0.50, 0.64, 1.05), 0.054, 0.054),
            ((-0.45, 0.55, 1.19), 0.074, 0.074),
            ((-0.42, 0.50, 1.28), 0.080, 0.080),
            ((-0.40, 0.47, 1.35), 0.058, 0.058),
            ((-0.39, 0.45, 1.39), 0.022, 0.022),
        ],
        "violet",
        segs=14,
        cap_start="violet",
        cap_end="violet",
        up_hint=Vector((-1, 0, 0)),
        smooth_path=True,
    )
    body.mat_kind = prev_mk

    core.finalize(body, mat_pal, col, seed=1202, jitter=0.020, shade_min=0.76)

    # Luminous glowing psychic energy orb poised above raised left psychic hand (1 connected cluster)
    orb_part = core.Part("Omnijoe_Orb")
    orb_part.mat_kind = "emissive"
    orb_part.tag = "orb_core"
    orb_part.sphere((0.37, -0.360, 1.300), 0.084, 0.084, 0.084, "orb_core", segs=12, rings=7)
    orb_part.tag = "orb_ring1"
    add_faceted_ring(orb_part, (0.37, -0.360, 1.300), (0.55, 0.45, 0.0), 0.110, 0.011, "orb_glow", segs=16, tube_segs=5)
    orb_part.tag = "orb_ring2"
    add_faceted_ring(orb_part, (0.37, -0.360, 1.300), (-0.45, -0.55, 0.35), 0.128, 0.010, "orchid", segs=16, tube_segs=5)
    core.finalize(orb_part, mat_pal, col, seed=1203, jitter=0.018, shade_min=0.76)

    bones = [
        ("Root", None, (0.0, 0.0, 0.48), (0.0, 0.0, 0.72)),
        ("Body", "Root", (0.0, 0.0, 0.72), (0.0, -0.02, 1.28)),
        ("Head", "Body", (0.0, -0.06, 1.34), (0.0, -0.08, 1.66)),
        ("Tail1", "Body", (0.0, 0.10, 0.54), (-0.34, 0.68, 0.37)),
        ("Tail2", "Tail1", (-0.34, 0.68, 0.37), (-0.42, 0.50, 1.26)),
        ("Arm.L", "Body", (0.194, -0.025, 1.17), (0.375, -0.265, 1.08)),
        ("OrbCore", "Arm.L", (0.37, -0.360, 1.300), (0.37, -0.360, 1.430)),
        ("OrbRing1", "Arm.L", (0.37, -0.360, 1.300), (0.37, -0.360, 1.430)),
        ("OrbRing2", "Arm.L", (0.37, -0.360, 1.300), (0.37, -0.360, 1.430)),
        ("Arm.R", "Body", (-0.194, -0.025, 1.17), (-0.315, -0.220, 0.90)),
        ("Leg.L", "Root", (0.105, 0.01, 0.56), (0.132, -0.04, 0.036)),
        ("Leg.R", "Root", (-0.105, 0.01, 0.56), (-0.132, -0.04, 0.036)),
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
        s2 = math.sin(2 * math.pi * t) * 0.75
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
        target_z=0.92,
        ortho_scale=2.16,
        face_target=head_c,
        face_ortho=0.66,
    )


# ======================================================================================
# 13. NIDOJOE (Poison) — #033 Nidorino + Joe's face quadruped
# ======================================================================================
def build_nidojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "nido": "#8646a6",
        "nido_dk": "#582773",
        "nido_spot": "#431a5a",
        "nido_hi": "#9f5ec0",
        "ear_in": "#27857c",
        "ear_dk": "#185953",
        "horn": "#f6f1de",
        "horn_hi": "#fffdf0",
        "horn_dk": "#d4c8a6",
    }
    tags = ["root", "body", "head", "tail", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.44, 0.46)
    head_r = (0.208, 0.204, 0.178)
    face_s = (0.94, 0.90)
    col, mat_pal, body = setup_sculpted_creature(
        "nidojoe",
        "Nidojoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=1301,
        pal_main="nido",
        pal_rim="nido",
        face_scale=face_s,
        rim_width=0.010,
        protrude=0.006,
        segs=16,
        rings=8,
    )

    # Fierce Nidorino cranium: angular brow, well-seated broad lower jaw/snout & upward fangs, cheek-jaw armor, bold ivory horn & jagged teal ears
    _add_sculpted_brow(body, head_c, head_r, face_s, "nido_hi", arch_z=0.026, ridge_r=0.032, fwd=0.026, dip=0.006, flare_x=1.00)
    _add_lower_snout(
        body,
        head_c,
        head_r,
        face_s,
        "nido",
        "nido_dk",
        proj=0.080,
        width_s=0.92,
        depth_z=0.044,
        back_w_s=0.58,
        back_z_lift=0.026,
        back_y_off=0.08,
    )
    body.tag = "head"
    body.mat_kind = "gloss"
    for side in (1, -1):
        # Crisp upward-angled ivory corner fangs seated cleanly on lower jaw corners below Joe's chin
        body.cone((0.078 * side, -0.592, 0.314), (0.084 * side, -0.618, 0.344), 0.014, "horn", segs=6, r_tip=0.003)
    body.mat_kind = "matte"
    for side in (1, -1):
        body.sphere((0.158 * side, -0.440, 0.415), 0.094, 0.094, 0.078, "nido", segs=10, rings=5)
        # Sculpted cheek-jaw armor crests bridging the broad lower jaw cleanly into the cheeks
        body.cone((0.135 * side, -0.445, 0.385), (0.238 * side, -0.350, 0.405), (0.048, 0.058), "nido_hi", segs=6, r_tip=0.010)
        body.cone((0.128 * side, -0.436, 0.342), (0.214 * side, -0.358, 0.344), (0.040, 0.048), "nido", segs=6, r_tip=0.008)

    # Bold thick angled conical ivory forehead horn deeply rooted inside skull above Joe's brow (base_out == 0.000m)
    body.mat_kind = "gloss"
    body.limb(
        [
            ((0.0, -0.345, 0.485), 0.094, 0.090),
            ((0.0, -0.465, 0.555), 0.076, 0.074),
            ((0.0, -0.605, 0.640), 0.050, 0.050),
            ((0.0, -0.735, 0.720), 0.026, 0.026),
            ((0.0, -0.855, 0.795), 0.005, 0.005),
        ],
        lambda k, _i: "horn_dk" if k == 0 else ("horn_hi" if k >= 7 else "horn"),
        segs=10,
        cap_start="horn_dk",
        cap_end="horn_hi",
        up_hint=Vector((0, 0, 1)),
        smooth_path=True,
    )

    # Angular jagged serrated dark-teal-lined rhino ears deeply seated in skull (matching Nidokingjoe craft)
    body.mat_kind = "matte"

    def _add_nido_ear(side: int):
        body.limb(
            [
                ((0.092 * side, -0.365, 0.470), 0.066, 0.056),
                ((0.172 * side, -0.318, 0.558), 0.058, 0.048),
            ],
            "nido",
            segs=8,
            cap_start="nido_dk",
            cap_end="nido",
        )
        axis_pts = [
            Vector((0.105 * side, -0.355, 0.495)),
            Vector((0.200 * side, -0.305, 0.590)),
            Vector((0.295 * side, -0.245, 0.695)),
            Vector((0.375 * side, -0.185, 0.785)),
            Vector((0.435 * side, -0.130, 0.855)),
        ]
        widths = [0.072, 0.132, 0.148, 0.106, 0.024]
        thicks = [0.036, 0.040, 0.036, 0.026, 0.015]
        fwd_dir = Vector((-0.18 * side, -0.94, 0.28)).normalized()
        ear_rings = []
        outer_rim = []
        for k, (cp, hw, thk) in enumerate(zip(axis_pts, widths, thicks)):
            tan = axis_pts[min(k + 1, 4)] - axis_pts[max(k - 1, 0)]
            u_lat = tan.cross(fwd_dir).normalized()
            if u_lat.x * side < 0:
                u_lat = -u_lat
            hw_in = hw * 0.56
            trough = thk * 0.72
            outer_pt = cp + u_lat * hw + fwd_dir * (thk * 0.15)
            outer_rim.append((outer_pt, u_lat))
            ring = [
                cp - u_lat * hw + fwd_dir * (thk * 0.15),
                cp - u_lat * hw_in + fwd_dir * (thk * 0.44),
                cp - fwd_dir * trough,
                cp + u_lat * hw_in + fwd_dir * (thk * 0.44),
                outer_pt,
                cp + u_lat * (hw * 0.56) - fwd_dir * (thk * 0.90),
                cp - fwd_dir * (thk * 1.18),
                cp - u_lat * (hw * 0.56) - fwd_dir * (thk * 0.90),
            ]
            ear_rings.append(ring)

        def ear_pal(_k: int, i: int) -> str:
            return "ear_dk" if i in (1, 2) else ("nido_hi" if i in (0, 3) else "nido")

        body.loft(ear_rings, ear_pal, closed=True, cap_start="nido_dk", cap_end="nido")
        # 3 bold upward-swept serrated royal-violet ear spikes rooted strictly on OUTER rim (matching nidokingjoe)
        for r_idx, sp_len, sp_rad, sp_up in ((1, 0.110, 0.036, 0.095), (2, 0.120, 0.034, 0.118), (3, 0.092, 0.028, 0.110)):
            p_rim, u_l = outer_rim[r_idx]
            body.cone(
                p_rim - u_l * 0.020,
                p_rim + u_l * sp_len + Vector((0.0, 0.02, sp_up)),
                (sp_rad, sp_rad * 0.75),
                "nido",
                segs=5,
                r_tip=0.006,
            )
        body.cone((0.125 * side, -0.355, 0.520), (0.205 * side, -0.335, 0.605), 0.028, "nido_hi", segs=5, r_tip=0.006)

    for side in (1, -1):
        _add_nido_ear(side)

    # Sleeker fierce royal-violet quadruped charger barrel + flush-contoured dark-purple flank patches
    body.tag = "body"
    barrel_stations = [
        (-0.365, 0.415, 0.188, 0.170),
        (-0.215, 0.405, 0.248, 0.222),
        (-0.020, 0.396, 0.258, 0.226),
        (0.175, 0.376, 0.236, 0.208),
        (0.350, 0.344, 0.182, 0.164),
        (0.455, 0.312, 0.114, 0.106),
    ]
    body.limb(
        [((0.0, y, z), rx, rz) for y, z, rx, rz in barrel_stations],
        lambda _k, i: "nido_dk" if i in (0, 1, 19) else "nido",
        segs=20,
        cap_start="nido",
        cap_end="nido_dk",
        up_hint=Vector((0, 0, 1)),
        smooth_path=True,
    )
    for side in (1, -1):
        body.sphere((0.182 * side, -0.210, 0.348), 0.128, 0.140, 0.122, "nido", segs=10, rings=6)
        body.sphere((0.186 * side, 0.275, 0.340), 0.142, 0.154, 0.128, "nido", segs=10, rings=6)

    # Jagged serrated royal-violet dorsal spine crest marching down neck & back (matching nidokingjoe craft)
    dorsal_ridge = [
        ((0.0, -0.320, 0.515), (0.0, -0.195, 0.725), (0.060, 0.084)),
        ((0.0, -0.200, 0.545), (0.0, -0.045, 0.810), (0.072, 0.102)),
        ((0.0, -0.060, 0.548), (0.0, 0.110, 0.815), (0.074, 0.104)),
        ((0.0, 0.075, 0.525), (0.0, 0.245, 0.760), (0.068, 0.094)),
        ((0.0, 0.200, 0.482), (0.0, 0.360, 0.680), (0.058, 0.082)),
        ((0.0, 0.310, 0.432), (0.0, 0.455, 0.592), (0.048, 0.068)),
        ((0.0, 0.400, 0.376), (0.0, 0.528, 0.502), (0.038, 0.052)),
    ]
    for base_p, tip_p, rad_xy in dorsal_ridge:
        body.cone(base_p, tip_p, rad_xy, "nido_dk", segs=5, up_hint=Vector((1, 0, 0)), r_tip=0.008)
    for side in (1, -1):
        for base_p, tip_p, rad_xy in (
            ((0.086 * side, -0.115, 0.495), (0.145 * side, 0.015, 0.625), (0.034, 0.044)),
            ((0.088 * side, 0.125, 0.470), (0.148 * side, 0.255, 0.590), (0.032, 0.042)),
        ):
            body.cone(base_p, tip_p, rad_xy, "nido_hi", segs=5, up_hint=Vector((1, 0, 0)), r_tip=0.006)

    # Flush-contoured bold dark-purple angular flank patches hugging the sleek barrel flanks
    def _barrel_profile(y: float) -> tuple[float, float, float]:
        if y <= barrel_stations[0][0]:
            return barrel_stations[0][1:]
        if y >= barrel_stations[-1][0]:
            return barrel_stations[-1][1:]
        for idx in range(len(barrel_stations) - 1):
            y0, z0, rx0, rz0 = barrel_stations[idx]
            y1, z1, rx1, rz1 = barrel_stations[idx + 1]
            if y0 <= y <= y1:
                t = (y - y0) / (y1 - y0)
                return z0 + (z1 - z0) * t, rx0 + (rx1 - rx0) * t, rz0 + (rz1 - rz0) * t
        return barrel_stations[-1][1:]

    def _add_flush_flank_spot(side: int, cy: float, th_c: float, hy: float, hth: float):
        y_rows = [cy - hy, cy - hy * 0.45, cy, cy + hy * 0.45, cy + hy]
        outer, inner = [], []
        for r_i, y_v in enumerate(y_rows):
            vf = r_i / 4.0
            ve = math.sin(math.pi * vf) if 0 < r_i < 4 else 0.0
            zc, rx, rz = _barrel_profile(y_v)
            orow, irow = [], []
            span = hth * (0.28 + 0.72 * ve)
            for c_i in range(5):
                uf = c_i / 4.0
                ue = math.sin(math.pi * uf) if 0 < c_i < 4 else 0.0
                th = th_c + (uf * 2.0 - 1.0) * span
                g = 0.002 + 0.010 * ue * ve
                p_surf = Vector((side * (rx + g) * math.cos(th), y_v, zc + (rz + g) * math.sin(th)))
                p_in = Vector((side * (rx - 0.016) * math.cos(th), y_v, zc + (rz - 0.016) * math.sin(th)))
                orow.append(p_surf)
                irow.append(p_in)
            outer.append(orow)
            inner.append(irow)
        body.shell(outer, inner, "nido_spot", "nido_dk", pal_rim="nido_dk")

    for side in (1, -1):
        _add_flush_flank_spot(side, -0.01, 0.14, 0.105, 0.38)
        _add_flush_flank_spot(side, 0.21, 0.22, 0.088, 0.34)
        _add_flush_flank_spot(side, -0.20, 0.24, 0.072, 0.30)

    # Sturdy tapered tail
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.42, 0.314), 0.078, 0.076),
            ((0.0, 0.55, 0.338), 0.050, 0.050),
            ((0.0, 0.67, 0.382), 0.014, 0.014),
        ],
        "nido_dk",
        segs=8,
        cap_start="nido",
        cap_end="nido_dk",
        smooth_path=False,
    )

    # Muscular sturdy 3-clawed charging limbs seated in shoulder/haunch sockets with armor accents, grounded at Z=0
    for tag, lx, ly in (("leg_fl", 0.222, -0.210), ("leg_fr", -0.222, -0.210), ("leg_bl", 0.226, 0.280), ("leg_br", -0.226, 0.280)):
        add_quad_leg(body, tag, lx, ly, 0.344, 0.114, 0.084, "nido", "horn")
        side = 1 if lx > 0 else -1
        # Sculpted elbow/knee armor cap matching nidokingjoe craft
        body.tag = tag
        if ly < 0:
            body.sphere((lx * 1.03, ly + 0.036, 0.200), 0.074, 0.068, 0.076, "nido_hi", segs=8, rings=5)
        else:
            body.sphere((lx * 1.04, ly - 0.044, 0.214), 0.078, 0.072, 0.080, "nido_hi", segs=8, rings=5)

    core.finalize(body, mat_pal, col, seed=1302, jitter=0.028, shade_min=0.72)

    _min_z = min(v.co.z for o in col.objects if o.type == "MESH" for v in o.data.vertices)
    _dz = max(0.0, -_min_z + 0.002)
    if _dz > 0.0:
        for o in col.objects:
            if o.type == "MESH":
                for v in o.data.vertices:
                    v.co.z += _dz

    bones = [
        ("Root", None, (0.0, 0.04, 0.27 + _dz), (0.0, 0.04, 0.43 + _dz)),
        ("Body", "Root", (0.0, 0.05, 0.35 + _dz), (0.0, -0.25, 0.39 + _dz)),
        ("Head", "Body", (0.0, -0.32, 0.41 + _dz), (0.0, -0.46, 0.57 + _dz)),
        ("Tail", "Body", (0.0, 0.42, 0.31 + _dz), (0.0, 0.67, 0.38 + _dz)),
        ("LegFL", "Root", (0.218, -0.210, 0.31 + _dz), (0.218, -0.210, 0.02 + _dz)),
        ("LegFR", "Root", (-0.218, -0.210, 0.31 + _dz), (-0.218, -0.210, 0.02 + _dz)),
        ("LegBL", "Root", (0.222, 0.280, 0.31 + _dz), (0.222, 0.280, 0.02 + _dz)),
        ("LegBR", "Root", (-0.222, 0.280, 0.31 + _dz), (-0.222, 0.280, 0.02 + _dz)),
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
        target_z=0.50,
        ortho_scale=1.68,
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
