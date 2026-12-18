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
):
    """Sculpt a full, smoothly sloped Pokémon muzzle/jaw strictly below Joe's smile & chin line."""
    cx, cy, cz, rx, ry, rz, sx, sz = _face_bounds(head_c, head_r, face_scale)
    prev_tag = body.tag
    body.tag = tag
    eff_proj = proj * 0.72
    z_top = cz - sz * 0.89
    z_mid = z_top - depth_z * 0.42
    z_tip = z_top - depth_z * 0.62
    y_back = cy - ry * 0.06
    y_front = cy - ry * 0.86 - eff_proj
    w_back = rx * 0.84
    w_mid = sx * (width_s * 1.06)
    w_tip = sx * (width_s * 0.62)
    pal_b = pal_bot or pal_top

    stations = [
        ((cx, y_back, z_mid - depth_z * 0.25), w_back, depth_z * 1.15),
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
        lambda _k, i: pal_b if i in (0, 1, 9) else pal_top,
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
    head_c = (0.0, -0.27, 1.24)
    head_r = (0.186, 0.205, 0.156)
    face_s = (1.14, 1.06)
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
        rim_width=0.010,
        protrude=0.005,
    )

    # Sculpted horned dragon brow, cheek flanks, lower snout strictly below chin & twin swept horns
    _add_sculpted_brow(body, head_c, head_r, face_s, "crimson", arch_z=0.024, ridge_r=0.036, fwd=0.032, dip=0.016, flare_x=1.02)
    _add_lower_snout(body, head_c, head_r, face_s, "crimson", "cream", proj=0.088, width_s=0.70, depth_z=0.042, nostril_pal="orange_dk")
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.125 * side, -0.21, 1.19), 0.066, 0.072, 0.052, "crimson", segs=8, rings=5)
        body.sphere((0.088 * side, -0.17, 1.355), 0.054, 0.054, 0.048, "crimson", segs=8, rings=5)
        body.limb(
            [
                ((0.088 * side, -0.17, 1.355), 0.050, 0.046),
                ((0.136 * side, -0.02, 1.460), 0.038, 0.034),
                ((0.184 * side, 0.13, 1.555), 0.024, 0.022),
                ((0.224 * side, 0.27, 1.635), 0.007, 0.007),
            ],
            "crimson",
            segs=8,
            cap_start="crimson",
            cap_end="orange",
            smooth_path=True,
        )

    # Muscular pear-shaped draconic belly + smooth broad S-curved dragon neck transition
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.28, 0.04, 0.312, 0.284, 0.282),
            (0.42, 0.03, 0.366, 0.330, 0.320),
            (0.56, 0.01, 0.320, 0.286, 0.282),
            (0.70, -0.02, 0.262, 0.232, 0.236),
            (0.82, -0.05, 0.208, 0.184, 0.190),
        ],
        pf=0.84,
        pb=1.0,
    )
    rings = [torso_sec.ring(z, 14) for z in torso_sec.z]

    def blazo_torso_pal(k: int, i: int) -> str:
        if k <= 2 and i in (0, 1, 2, 12, 13):
            return "cream"
        if k >= 3 and i in (0, 1, 13):
            return "cream"
        return "orange_dk" if i in (6, 7) else "crimson"

    body.loft(rings, blazo_torso_pal, cap_start="orange_dk", cap_end="crimson")
    _loft_curved_neck(
        body,
        [
            ((0.0, -0.04, 0.78), 0.192, 0.174),
            ((0.0, -0.10, 0.91), 0.150, 0.140),
            ((0.0, -0.16, 1.04), 0.124, 0.118),
            ((0.0, -0.23, 1.17), 0.114, 0.108),
        ],
        pal_front="cream",
        pal_back="crimson",
        front_indices=(0, 1, 13),
        segs=14,
        cap_start="crimson",
        cap_end="crimson",
    )

    # Organic wing-root-to-back shoulder blends + wide swept 3D arched teal-lined Charizard wings
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = "body"
        body.limb(
            [
                ((0.09 * side, 0.14, 0.78), 0.082, 0.072),
                ((0.14 * side, 0.13, 0.84), 0.068, 0.062),
            ],
            "crimson",
            segs=8,
            cap_start="crimson",
            cap_end="crimson",
            smooth_path=False,
        )
        body.sphere((0.14 * side, 0.13, 0.84), 0.072, 0.068, 0.064, "crimson", segs=8, rings=5)
        add_arched_dragon_wing(
            body,
            side,
            tag,
            shoulder=(0.14, 0.13, 0.84),
            elbow=(0.52, 0.20, 1.46),
            wrist=(0.98, 0.14, 1.42),
            tip=(1.24, 0.08, 1.04),
            trail_pts=[
                (0.18, 0.19, 0.60),
                (0.44, 0.23, 0.70),
                (0.70, 0.25, 0.64),
                (0.95, 0.19, 0.72),
                (1.12, 0.13, 0.68),
            ],
            pal_strut="crimson",
            pal_mem="wing_mem",
            pal_mem_back="wing_mem_dk",
            pal_claw="horn",
            thick=0.022,
            spar_r=0.044,
            camber=0.056,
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

    # Powerful angled muscular dragon haunches/thighs & splayed 3-clawed legs
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.205 * side, 0.024, 0.40), 0.168, 0.172, 0.156, "crimson", segs=9, rings=5)
        body.limb(
            [
                ((0.215 * side, 0.020, 0.39), 0.154, 0.162),
                ((0.285 * side, -0.068, 0.25), 0.128, 0.136),
                ((0.265 * side, -0.042, 0.17), 0.104, 0.112),
                ((0.242 * side, 0.018, 0.10), 0.088, 0.096),
                ((0.238 * side, -0.012, 0.052), 0.078, 0.092),
            ],
            "crimson",
            segs=8,
            cap_start="crimson",
            cap_end="crimson",
            smooth_path=False,
        )
        _add_arched_paw(
            body,
            0.245 * side,
            -0.062,
            0.0,
            0.152,
            0.198,
            0.076,
            "crimson",
            pal_claw="claw",
            claw_count=3,
            claw_len=0.062,
            claw_r=0.019,
        )

    # Thick sweeping 2-part S-tapered dragon tail curving visibly past flank + lush roaring multi-tongue fire tip
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.21, 0.36), 0.168, 0.168),
            ((0.12, 0.40, 0.31), 0.136, 0.136),
            ((0.28, 0.56, 0.32), 0.108, 0.108),
            ((0.40, 0.65, 0.39), 0.086, 0.086),
        ],
        "crimson",
        segs=9,
        cap_start="orange_dk",
        cap_end="crimson",
        smooth_path=True,
    )
    body.tag = "tail2"
    body.tail(
        [
            ((0.39, 0.64, 0.39), 0.084, 0.084),
            ((0.52, 0.62, 0.51), 0.064, 0.064),
            ((0.56, 0.50, 0.67), 0.048, 0.048),
            ((0.52, 0.38, 0.82), 0.036, 0.036),
        ],
        "orange",
        segs=9,
        cap_start="crimson",
        cap_end="flame_out",
        smooth_path=True,
    )
    _add_layered_flame(body, Vector((0.52, 0.38, 0.81)), height=0.52, radius=0.195, pal_out="flame_out", pal_in="flame_in", tag_core="flame_a", tag_outer="flame_b")
    for side_f, dz_f in ((1, 0.06), (-1, 0.09)):
        body.tag = "flame_b"
        _add_curved_blade(
            body,
            Vector((0.52 + 0.04 * side_f, 0.38, 0.86)),
            Vector((0.52 + 0.12 * side_f, 0.41, 1.03 + dz_f)),
            Vector((0.52 + 0.08 * side_f, 0.38, 1.22 + dz_f)),
            0.108,
            0.086,
            0.026,
            "flame_out",
            "flame_in",
            up_hint=Vector((0, -1, 0)),
        )

    core.finalize(body, mat_pal, col, seed=102, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.54)),
        ("Body", "Root", (0.0, 0.0, 0.54), (0.0, -0.10, 1.04)),
        ("Head", "Body", (0.0, -0.20, 1.14), (0.0, -0.25, 1.38)),
        ("Wing.L", "Body", (0.14, 0.13, 0.85), (1.06, 0.32, 1.38)),
        ("Wing.R", "Body", (-0.14, 0.13, 0.85), (-1.06, 0.32, 1.38)),
        ("Tail1", "Root", (0.0, 0.21, 0.36), (0.40, 0.65, 0.39)),
        ("Tail2", "Tail1", (0.40, 0.65, 0.39), (0.52, 0.38, 0.82)),
        ("FlameA", "Tail2", (0.52, 0.38, 0.81), (0.52, 0.38, 1.24)),
        ("FlameB", "Tail2", (0.52, 0.38, 0.81), (0.52, 0.38, 1.24)),
        ("Arm.L", "Body", (0.17, -0.03, 0.81), (0.23, -0.23, 0.67)),
        ("Arm.R", "Body", (-0.17, -0.03, 0.81), (-0.23, -0.23, 0.67)),
        ("Leg.L", "Root", (0.21, 0.02, 0.39), (0.245, -0.05, 0.05)),
        ("Leg.R", "Root", (-0.21, 0.02, 0.39), (-0.245, -0.05, 0.05)),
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
        ortho_scale=2.40,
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
        "ear_in": "#c95b6e",
        "trunk_bark": "#7a4a2a",
        "trunk_ring": "#5c341a",
        "leaf": "#329a44",
        "leaf_hi": "#68db54",
        "lotus": "#d4426e",
        "lotus_hi": "#f0729a",
        "lotus_spot": "#f7ebd2",
        "gold": "#ffd236",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "bulb", "vine_l", "vine_r", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.43, 0.44)
    head_r = (0.238, 0.186, 0.155)
    face_s = (1.12, 1.06)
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
        protrude=0.005,
    )

    # Broad wide toad cranium with sculpted brow ridges, lower jaw below chin & pink-lined ears
    _add_sculpted_brow(body, head_c, head_r, face_s, "teal", arch_z=0.016, ridge_r=0.032, fwd=0.024, dip=0.010, flare_x=0.98)
    _add_lower_snout(body, head_c, head_r, face_s, "teal", "teal_hi", proj=0.068, width_s=0.82, depth_z=0.044)
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.172 * side, -0.38, 0.390), 0.076, 0.072, 0.060, "teal", segs=8, rings=5)
        ear_pts = [
            Vector((0.140 * side, -0.39, 0.530)),
            Vector((0.218 * side, -0.33, 0.675)),
            Vector((0.232 * side, -0.31, 0.510)),
        ]
        body.bevel_plate(ear_pts, Vector((0.0, 0.042, -0.012)), "teal", "teal_dk", pal_rim="teal_dk", bevel=0.18)
        ear_mid = sum(ear_pts, Vector()) / 3.0
        in_pts = [p.lerp(ear_mid, 0.32) + Vector((0.0, -0.008, 0.0)) for p in ear_pts]
        body.bevel_plate(in_pts, Vector((0.0, 0.016, -0.004)), "ear_in", "teal_dk", pal_rim="teal", bevel=0.12)

    # Broad squat heavy frog-dinosaur spotted quadruped torso + wide seamless neck-shoulder collar
    body.tag = "body"
    body.sphere((0.0, -0.26, 0.43), 0.270, 0.205, 0.160, "teal", segs=12, rings=5)
    torso_sec = core.Sec(
        [
            (0.18, 0.10, 0.32, 0.38, 0.38),
            (0.28, 0.09, 0.42, 0.47, 0.46),
            (0.40, 0.08, 0.43, 0.48, 0.47),
            (0.52, 0.09, 0.37, 0.42, 0.41),
            (0.61, 0.11, 0.28, 0.32, 0.32),
        ],
        pf=0.90,
        pb=0.96,
    )
    body.loft(
        [torso_sec.ring(z, 14) for z in torso_sec.z],
        lambda k, i: "teal_hi" if (k <= 2 and i in (0, 1, 2, 12, 13)) else ("teal_dk" if i in (6, 7) else "teal"),
        cap_start="teal_dk",
        cap_end="teal",
    )
    for ox, oy, oz, rx, ry, rz in (
        (0.35, 0.02, 0.43, 0.068, 0.082, 0.056),
        (-0.35, 0.14, 0.41, 0.068, 0.084, 0.056),
        (0.27, 0.40, 0.39, 0.062, 0.070, 0.050),
        (-0.25, -0.10, 0.41, 0.058, 0.068, 0.048),
        (0.18, -0.16, 0.44, 0.048, 0.052, 0.042),
        (-0.28, 0.37, 0.38, 0.058, 0.066, 0.048),
    ):
        body.sphere((ox, oy, oz), rx, ry, rz, "spot", segs=8, rings=4)
    # Subtle warty teal skin accents across brow, flanks & thighs (Venusaur's signature toad warts)
    for wx, wy, wz, wr in (
        (0.22, -0.26, 0.46, 0.026),
        (-0.22, -0.25, 0.45, 0.024),
        (0.39, -0.08, 0.36, 0.028),
        (-0.39, 0.02, 0.35, 0.028),
        (0.34, 0.25, 0.34, 0.025),
        (-0.34, 0.24, 0.36, 0.025),
        (0.16, -0.30, 0.34, 0.022),
        (-0.17, -0.29, 0.33, 0.022),
    ):
        body.sphere((wx, wy, wz), wr, wr * 1.05, wr * 0.62, "teal_dk", segs=6, rings=4)

    # Sturdy ringed palm trunk + wide 6-leaf palm canopy + thick broad spotted crimson Rafflesia blossom
    body.tag = "bulb"
    trunk_sec = core.Sec(
        [
            (0.54, 0.13, 0.268, 0.268, 0.268),
            (0.60, 0.13, 0.236, 0.236, 0.236),
            (0.64, 0.13, 0.244, 0.244, 0.244),
            (0.70, 0.13, 0.212, 0.212, 0.212),
            (0.74, 0.13, 0.218, 0.218, 0.218),
            (0.80, 0.13, 0.186, 0.186, 0.186),
            (0.86, 0.13, 0.172, 0.172, 0.172),
        ]
    )
    body.loft(
        [trunk_sec.ring(z, 10) for z in trunk_sec.z],
        lambda k, _i: "trunk_ring" if k in (1, 3, 5) else "trunk_bark",
        cap_start="trunk_ring",
        cap_end="trunk_bark",
    )
    for rz, r_ring in ((0.60, 0.246), (0.70, 0.220), (0.80, 0.194)):
        add_faceted_ring(body, (0.0, 0.13, rz), (math.pi * 0.5, 0.0, 0.0), r_ring, 0.025, "trunk_ring", segs=12, tube_segs=5)

    # Broad arched 6-frond palm canopy sweeping outward around the sturdy trunk
    for i in range(6):
        a = math.radians(i * 60)
        ca, sa = math.cos(a), math.sin(a)
        is_front = sa < -0.2
        b_pt = Vector((ca * 0.15, 0.13 + sa * 0.15, 0.65))
        m_pt = Vector((ca * (0.50 if is_front else 0.55), 0.13 + sa * (0.44 if is_front else 0.52), 0.78 if is_front else 0.74))
        t_pt = Vector((ca * (0.84 if is_front else 0.92), 0.13 + sa * (0.68 if is_front else 0.82), 0.58 if is_front else 0.51))
        add_cupped_petal(
            body,
            b_pt,
            m_pt,
            t_pt,
            0.32,
            0.46,
            0.048,
            "leaf_hi" if i % 2 == 0 else "leaf",
            "leaf",
        )
        body.limb(
            [(b_pt + Vector((0, 0, 0.020)), 0.022, 0.018), (m_pt + Vector((0, 0, 0.022)), 0.017, 0.012), (t_pt + Vector((0, 0, 0.012)), 0.008, 0.006)],
            "leaf_hi",
            segs=5,
            cap_end="leaf_hi",
            smooth_path=False,
        )

    # Thicker 6-petal spotted crimson Rafflesia flower crowning the trunk
    for i in range(6):
        a = math.radians(i * 60 + 15)
        ca, sa = math.cos(a), math.sin(a)
        b_pt = Vector((ca * 0.13, 0.13 + sa * 0.13, 0.84))
        m_pt = Vector((ca * 0.42, 0.13 + sa * 0.42, 1.00))
        t_pt = Vector((ca * 0.64, 0.13 + sa * 0.64, 0.95))
        add_cupped_petal(body, b_pt, m_pt, t_pt, 0.30, 0.48, 0.064, "lotus", "lotus_hi", spot_pal="lotus_spot")

    for i in range(6):
        a = math.radians(i * 60 + 45)
        ca, sa = math.cos(a), math.sin(a)
        add_cupped_petal(
            body,
            Vector((ca * 0.11, 0.13 + sa * 0.11, 0.88)),
            Vector((ca * 0.28, 0.13 + sa * 0.28, 1.07)),
            Vector((ca * 0.36, 0.13 + sa * 0.36, 1.18)),
            0.20,
            0.28,
            0.044,
            "lotus_hi",
            "lotus",
            spot_pal="lotus_spot",
        )

    # Golden notched stamen crown
    body.sphere((0.0, 0.13, 0.99), 0.125, 0.125, 0.16, "gold", segs=10, rings=5)
    for i in range(8):
        a = math.radians(i * 45)
        ca, sa = math.cos(a), math.sin(a)
        base_s = Vector((ca * 0.07, 0.13 + sa * 0.07, 1.06))
        tip_s = Vector((ca * 0.12, 0.13 + sa * 0.12, 1.18))
        body.cone(base_s, tip_s, 0.020, "gold", segs=5, r_tip=0.006)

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

    # 4 heavy grounded sturdy frog-dinosaur legs (hind legs shifted outward/lower to clear wide torso shell)
    for tag, lx, ly, tz, rt, rb in (
        ("leg_fl", 0.255, -0.17, 0.33, 0.122, 0.106),
        ("leg_fr", -0.255, -0.17, 0.33, 0.122, 0.106),
        ("leg_bl", 0.430, 0.35, 0.24, 0.100, 0.094),
        ("leg_br", -0.430, 0.35, 0.24, 0.100, 0.094),
    ):
        add_quad_leg(body, tag, lx, ly, tz, rt, rb, "teal_dk", "claw")

    core.finalize(body, mat_pal, col, seed=202, jitter=0.028, shade_min=0.72)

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
        ("Head", "Body", (0.0, -0.28, 0.50 + _dz), (0.0, -0.40, 0.72 + _dz)),
        ("Bulb", "Body", (0.0, 0.14, 0.58 + _dz), (0.0, 0.14, 1.24 + _dz)),
        ("Vine.L", "Bulb", (0.21, 0.06, 0.58 + _dz), (0.40, -0.24, 0.82 + _dz)),
        ("Vine.R", "Bulb", (-0.21, 0.06, 0.58 + _dz), (-0.40, -0.24, 0.82 + _dz)),
        ("LegFL", "Root", (0.255, -0.17, 0.30 + _dz), (0.255, -0.17, 0.02 + _dz)),
        ("LegFR", "Root", (-0.255, -0.17, 0.30 + _dz), (-0.255, -0.17, 0.02 + _dz)),
        ("LegBL", "Root", (0.430, 0.35, 0.23 + _dz), (0.430, 0.35, 0.02 + _dz)),
        ("LegBR", "Root", (-0.430, 0.35, 0.23 + _dz), (-0.430, 0.35, 0.02 + _dz)),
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
        face_ortho=0.66,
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
    head_c = (0.0, -0.14, 0.90)
    head_r = (0.176, 0.180, 0.148)
    face_s = (1.16, 1.08)
    col, mat_pal, body = setup_sculpted_creature(
        "hydrojoe",
        "Hydrojoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=301,
        pal_main="navy_body",
        pal_rim="navy_body",
        face_scale=face_s,
        rim_width=0.010,
        protrude=0.005,
    )

    # Wide stout tortoise head with sculpted brow, cream lower jaw below chin & swept ears
    _add_sculpted_brow(body, head_c, head_r, face_s, "navy_body", arch_z=0.016, ridge_r=0.030, fwd=0.024, dip=0.010, flare_x=0.98)
    _add_lower_snout(body, head_c, head_r, face_s, "navy_body", "plastron", proj=0.072, width_s=0.74, depth_z=0.042)
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.122 * side, -0.13, 0.850), 0.056, 0.056, 0.046, "navy_body", segs=8, rings=4)
        ear_pts = [
            Vector((0.138 * side, -0.12, 0.93)),
            Vector((0.122 * side, -0.09, 1.025)),
            Vector((0.278 * side, -0.02, 1.115)),
        ]
        body.bevel_plate(ear_pts, Vector((0.0, 0.044, -0.014)), "navy_body", "ear_dk", pal_rim="navy_body", bevel=0.20)
        ear_mid = sum(ear_pts, Vector()) / 3.0
        in_pts = [p.lerp(ear_mid, 0.30) + Vector((0.0, -0.008, 0.0)) for p in ear_pts]
        body.bevel_plate(in_pts, Vector((0.0, 0.016, -0.004)), "ear_dk", "navy_body", pal_rim="navy_body", bevel=0.14)

    # Heavy rounded armored tortoise tank torso with wide white rim & flush segmented cream plastron
    body.tag = "body"
    plas_sec = core.Sec(
        [
            (0.24, -0.02, 0.23, 0.19, 0.18),
            (0.39, -0.03, 0.31, 0.24, 0.23),
            (0.56, -0.03, 0.33, 0.26, 0.25),
            (0.72, -0.03, 0.28, 0.22, 0.21),
            (0.82, -0.03, 0.20, 0.15, 0.16),
        ],
        pf=0.82,
        pb=0.96,
    )
    body.loft(
        [plas_sec.ring(z, 14) for z in plas_sec.z],
        "plastron",
        cap_start="plastron_dk",
        cap_end="plastron",
    )

    # Heavy rounded brown turtle carapace + thick neck-to-shell tortoise collar seated cleanly under chin
    body.sphere((0.0, 0.14, 0.59), 0.455, 0.375, 0.415, "shell", segs=14, rings=6)
    body.sphere((0.0, -0.06, 0.78), 0.185, 0.135, 0.090, "navy_body", segs=10, rings=5)
    # Angled carapace cannon-slot housings on upper shoulders
    for side in (1, -1):
        slot_c = Vector((0.285 * side, 0.08, 0.83))
        slot_f = Vector((0.315 * side, -0.05, 0.90))
        body.cone(slot_c, slot_f, 0.155, "shell_hi", segs=8, r_tip=0.135)
        body.sphere(slot_c, 0.152, 0.152, 0.142, "shell", segs=8, rings=5)
        add_faceted_ring(body, (0.310 * side, -0.04, 0.89), (-0.65, 0.25 * side, 0.0), 0.126, 0.028, "shell", segs=10, tube_segs=5)

    # Continuous thick white shell rim wrapping shoulders and waist snugly around cream plastron
    rim_c = Vector((0.0, 0.015, 0.58))
    rim_rot = Euler((-0.14, 0.0, 0.0), "XYZ").to_matrix()
    rim_rings = []
    for k_ang in range(18):
        th = 2.0 * math.pi * k_ang / 18
        rad_v = rim_rot @ Vector((0.425 * math.cos(th), 0.0, 0.405 * math.sin(th)))
        tan_v = rim_rot @ Vector((-0.425 * math.sin(th), 0.0, 0.405 * math.cos(th)))
        u_r, v_r = core.ortho_frame(tan_v, rad_v)
        rim_rings.append(core.axis_ring(rim_c + rad_v, u_r, v_r, 0.048, 0.054, 6))
    body.mat_kind = "gloss"
    body.loft(rim_rings, "rim_shell", closed=True)
    body.mat_kind = None

    # Sculpted octagonal brown dorsal scutes across armored carapace
    scute_specs = [
        ((0.0, 0.405, 0.785), 0.145, 0.120, (-0.36, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.468, 0.595), 0.165, 0.140, (0.0, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.405, 0.405), 0.145, 0.120, (0.36, 0.0, 0.0), "shell_hi"),
        ((0.245, 0.368, 0.690), 0.122, 0.106, (-0.22, 0.0, 0.52), "shell"),
        ((-0.245, 0.368, 0.690), 0.122, 0.106, (-0.22, 0.0, -0.52), "shell"),
        ((0.245, 0.368, 0.505), 0.122, 0.106, (0.22, 0.0, 0.52), "shell"),
        ((-0.245, 0.368, 0.505), 0.122, 0.106, (0.22, 0.0, -0.52), "shell"),
    ]
    for c_pt, rx, rz, rot_e, pk in scute_specs:
        c_vec = Vector(c_pt)
        rot_m = Euler(rot_e, "XYZ").to_matrix()
        oct_pts = [
            c_vec + rot_m @ Vector((rx * math.cos(a), 0.0, rz * math.sin(a)))
            for a in (math.pi / 8 + k * math.pi / 4 for k in range(8))
        ]
        body.bevel_plate(oct_pts, rot_m @ Vector((0.0, 0.048, 0.0)), pk, "shell", pal_rim="shell", bevel=0.22)

    # Chunkier metallic steel water cannons angled crisply forward out of shoulder housings
    for side, tag in ((1, "cannon_l"), (-1, "cannon_r")):
        body.tag = tag
        base_p = Vector((0.29 * side, 0.05, 0.85))
        mid_p = Vector((0.32 * side, -0.11, 0.93))
        muz_p = Vector((0.34 * side, -0.33, 0.98))
        c_dir = (muz_p - base_p).normalized()
        u_c, v_c = core.ortho_frame(c_dir, Vector((0, 0, 1)))

        body.cone(base_p, mid_p, 0.092, "steel_dk", segs=10, r_tip=0.090)
        body.cone(mid_p - c_dir * 0.018, muz_p, 0.116, "steel", segs=10, r_tip=0.112)
        body.cone(muz_p - c_dir * 0.024, muz_p + c_dir * 0.022, 0.122, "steel_dk", segs=10, r_tip=0.112)
        lip_ring = core.axis_ring(muz_p + c_dir * 0.018, u_c, v_c, 0.092, 0.092, 10)
        lip_out = core.axis_ring(muz_p + c_dir * 0.028, u_c, v_c, 0.100, 0.100, 10)
        lip_in = core.axis_ring(muz_p + c_dir * 0.022, u_c, v_c, 0.068, 0.068, 10)
        body.loft([lip_ring, lip_out, lip_in], "water_rim", closed=True)
        body.cone(muz_p + c_dir * 0.004, muz_p + c_dir * 0.064, 0.068, "water_tip", segs=10, r_tip=0.044)

    # Broader muscular bent combat arms with blended shoulder caps & sculpted 3-claw hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.29 * side, -0.02, 0.70), 0.124, 0.120, 0.116, "navy_body", segs=8, rings=5)
        body.limb(
            [
                ((0.30 * side, -0.03, 0.70), 0.114, 0.110),
                ((0.44 * side, -0.10, 0.58), 0.102, 0.096),
                ((0.37 * side, -0.27, 0.53), 0.086, 0.080),
            ],
            "navy_body",
            segs=8,
            cap_start="navy_body",
            cap_end="cyan",
            smooth_path=False,
        )
        body.sculpted_claw_hand(
            wrist=(0.37 * side, -0.27, 0.53),
            forward=(-0.18 * side, -0.92, -0.28),
            up=(0.08 * side, 0.28, 0.95),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.072,
            pal_hand="cyan",
            pal_claw="claw",
            fingers=3,
        )

    # Broader heavy muscular 3-clawed tortoise thighs & legs
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.225, 0.32, 0.16, 0.162, 0.128, 0.108, "navy_body", "cyan", "claw", (0.182, 0.212, 0.082), 3)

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
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.05, 0.84)),
        ("Head", "Body", (0.0, -0.07, 0.84), (0.0, -0.09, 1.12)),
        ("Cannon.L", "Body", (0.29, 0.05, 0.85), (0.34, -0.33, 0.98)),
        ("Cannon.R", "Body", (-0.29, 0.05, 0.85), (-0.34, -0.33, 0.98)),
        ("Tail", "Root", (0.0, 0.25, 0.32), (0.0, 0.59, 0.48)),
        ("Arm.L", "Body", (0.30, -0.03, 0.70), (0.37, -0.27, 0.53)),
        ("Arm.R", "Body", (-0.30, -0.03, 0.70), (-0.37, -0.27, 0.53)),
        ("Leg.L", "Root", (0.225, 0.0, 0.32), (0.24, -0.04, 0.04)),
        ("Leg.R", "Root", (-0.225, 0.0, 0.32), (-0.24, -0.04, 0.04)),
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
        face_ortho=0.66,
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
    head_c = (0.0, -0.06, 0.775)
    head_r = (0.192, 0.178, 0.152)
    face_s = (1.16, 1.08)
    col, mat_pal, body = setup_sculpted_creature(
        "thundajoe",
        "Thundajoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=401,
        pal_main="orange",
        pal_rim="orange",
        face_scale=face_s,
        rim_width=0.010,
        protrude=0.005,
    )

    # Plump golden-orange Raichu cranium: soft brow, glowing yellow cheek pouches & curled ears
    _add_sculpted_brow(body, head_c, head_r, face_s, "orange", arch_z=0.010, ridge_r=0.020, fwd=0.014, dip=0.005, flare_x=0.98)
    body.tag = "head"
    body.sphere((0.0, -0.05, 0.690), 0.142, 0.136, 0.050, "orange", segs=10, rings=4)
    for side in (1, -1):
        body.sphere((0.134 * side, -0.136, 0.742), 0.044, 0.036, 0.042, "cheek_glow", segs=8, rings=5)
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        _add_raichu_ear(body, (0.118 * side, -0.01, 0.890), side, pal_outer="brown", pal_inner="yellow", pal_base="orange")

    # Smooth neck-to-shoulder taper into chubby pear-shaped Raichu torso (zero flat shoulder shelf)
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.18, 0.02, 0.245, 0.225, 0.232),
            (0.32, 0.01, 0.324, 0.302, 0.290),
            (0.46, 0.00, 0.292, 0.270, 0.264),
            (0.58, -0.02, 0.222, 0.194, 0.208),
            (0.67, -0.04, 0.172, 0.156, 0.166),
            (0.75, -0.055, 0.146, 0.138, 0.144),
        ],
        pf=0.88,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 14) for z in torso_sec.z],
        lambda k, i: (
            "cream"
            if ((k in (1, 2) and i in (0, 1, 2, 12, 13)) or (k in (0, 3) and i in (0, 1, 13)))
            else "orange"
        ),
        cap_start="orange_dk",
        cap_end="orange",
    )
    for stripe_z in (0.37, 0.49):
        cy_s, rx_s, _ryf_s, ryb_s = torso_sec.at(stripe_z)
        s_pts = []
        for ang_deg in (-54, -27, 0, 27, 54):
            a = math.radians(ang_deg)
            sx = math.sin(a) * rx_s * 0.94
            sy = cy_s + math.cos(a) * ryb_s * 0.98
            s_pts.append(((sx, sy, stripe_z + 0.005 * math.cos(a)), 0.026, 0.018))
        body.limb(s_pts, "brown", segs=6, cap_start="brown", cap_end="brown", smooth_path=False)

    # Chubby orange arms angled outward in front of the golden belly, clear of the torso hull
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.195 * side, -0.04, 0.56), 0.066, 0.062, 0.060, "orange", segs=8, rings=5)
        body.limb(
            [
                ((0.195 * side, -0.04, 0.56), 0.056, 0.056),
                ((0.275 * side, -0.12, 0.50), 0.048, 0.048),
                ((0.245 * side, -0.26, 0.45), 0.042, 0.042),
            ],
            "orange",
            segs=8,
            cap_start="orange",
            cap_end="brown",
            smooth_path=False,
        )
        body.sphere((0.248 * side, -0.285, 0.44), 0.045, 0.050, 0.042, "brown", segs=8, rings=4)

    # Plump orange haunches & big tan/brown paddle feet grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.175, 0.27, 0.13, 0.126, 0.088, 0.064, "orange", "brown", None, (0.148, 0.305, 0.054), 0)
        body.sphere((0.187 * side, -0.175, 0.028), 0.068, 0.060, 0.028, "cream", segs=8, rings=4)
        body.sphere((0.187 * side, -0.205, 0.026), 0.052, 0.046, 0.024, "brown", segs=8, rings=4)

    # Long sweeping dark-brown whip tail ending in a dynamic beveled golden lightning paddle
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.24, 0.26), 0.044, 0.044),
            ((0.19, 0.43, 0.20), 0.032, 0.032),
            ((0.41, 0.50, 0.36), 0.026, 0.026),
            ((0.52, 0.42, 0.64), 0.022, 0.022),
            ((0.46, 0.28, 0.88), 0.020, 0.020),
        ],
        "tail_dk",
        segs=8,
        cap_start="tail_dk",
        cap_end="bolt_glow",
        smooth_path=True,
    )
    paddle_pts = [
        Vector((0.42, 0.29, 0.84)),
        Vector((0.68, 0.24, 0.92)),
        Vector((0.55, 0.22, 1.05)),
        Vector((0.86, 0.15, 1.16)),
        Vector((0.76, 0.12, 1.48)),
        Vector((0.44, 0.20, 1.22)),
        Vector((0.52, 0.22, 1.08)),
        Vector((0.35, 0.28, 0.96)),
    ]
    body.tag = "bolt_fx"
    body.bevel_plate(paddle_pts, Vector((0.026, 0.048, 0.0)), "bolt_glow", "yellow", pal_rim="orange_dk", bevel=0.22)

    core.finalize(body, mat_pal, col, seed=402, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.24), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), (0.0, -0.02, 0.68)),
        ("Head", "Body", (0.0, -0.03, 0.68), (0.0, -0.05, 0.95)),
        ("Ear.L", "Head", (0.094, 0.004, 0.94), (0.28, 0.03, 1.18)),
        ("Ear.R", "Head", (-0.094, 0.004, 0.94), (-0.28, 0.03, 1.18)),
        ("Tail", "Root", (0.0, 0.24, 0.26), (0.46, 0.28, 0.96)),
        ("BoltFx", "Tail", (0.45, 0.28, 0.86), (0.76, 0.14, 1.40)),
        ("Arm.L", "Body", (0.195, -0.04, 0.56), (0.248, -0.285, 0.44)),
        ("Arm.R", "Body", (-0.195, -0.04, 0.56), (-0.248, -0.285, 0.44)),
        ("Leg.L", "Root", (0.175, 0.0, 0.25), (0.185, -0.06, 0.03)),
        ("Leg.R", "Root", (-0.175, 0.0, 0.25), (-0.185, -0.06, 0.03)),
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
        target_z=0.66,
        ortho_scale=1.72,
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
        "rock_dk": "#43403d",
        "rock_hi": "#9c9791",
        "olive": "#a29692",
        "olive_dk": "#766c69",
        "claw": "#f2efe6",
    }
    tags = ["root", "body", "head", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.39, 0.68)
    head_r = (0.194, 0.196, 0.150)
    face_s = (1.18, 1.10)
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
        rim_width=0.010,
        protrude=0.005,
    )

    # Broad reptilian olive-tan head with chiseled rocky brow ridges & stout lower jaw below chin
    _add_sculpted_brow(body, head_c, head_r, face_s, "olive", arch_z=0.020, ridge_r=0.036, fwd=0.030, dip=0.018, flare_x=1.02)
    _add_lower_snout(body, head_c, head_r, face_s, "olive", "olive_dk", proj=0.076, width_s=0.76, depth_z=0.044)
    body.tag = "head"
    body.sphere((0.0, -0.24, 0.68), 0.205, 0.175, 0.152, "olive_dk", segs=10, rings=5)

    # Interlocking craggy-faceted granite boulder plates wrapping rock dome + deep crevices
    shell_part = core.Part("Titanojoe_Shell")
    shell_part.tag = "body"
    shell_c = Vector((0.0, 0.12, 0.66))
    shell_rx, shell_ry, shell_rz = 0.455, 0.425, 0.425
    shell_part.sphere(shell_c, shell_rx, shell_ry, shell_rz, "rock_dk", segs=12, rings=6)

    plate_rings = [
        (82.0, 1, 0.228, 0.088, 6),
        (54.0, 6, 0.214, 0.084, 6),
        (24.0, 9, 0.202, 0.080, 6),
        (-6.0, 9, 0.192, 0.074, 5),
        (-34.0, 6, 0.180, 0.068, 5),
    ]
    for lat_deg, count, p_rad, p_thick, sides in plate_rings:
        lat = math.radians(lat_deg)
        for idx in range(count):
            lon = (2.0 * math.pi * idx / count) + math.radians(lat_deg * 0.5)
            nx = math.cos(lat) * math.sin(lon)
            ny = -math.cos(lat) * math.cos(lon)
            nz = math.sin(lat)
            if ny < -0.50 and -0.18 < nz < 0.62:
                continue
            if abs(nx) > 0.72 and -0.32 < nz < 0.28:
                continue
            if nz < -0.62:
                continue
            n_dir = Vector((nx, ny, nz)).normalized()
            p_pos = shell_c + Vector((nx * shell_rx * 0.88, ny * shell_ry * 0.88, nz * shell_rz * 0.88))
            pal_top = "rock_hi" if (idx + int(lat_deg)) % 2 == 0 else "rock"
            crag_t = p_thick * (1.14 if (idx + int(lat_deg)) % 3 == 0 else 0.92)
            _add_rock_plate(shell_part, p_pos, n_dir, p_rad, crag_t, sides, pal_top, "rock_dk", angle_offset=idx * 0.45)

    # Sculpted rocky shell collars seated cleanly around head and arm sockets
    add_faceted_ring(shell_part, (0.0, -0.22, 0.69), (0.28, 0.0, 0.0), 0.225, 0.052, "rock_dk", segs=12, tube_segs=5)
    for side in (1, -1):
        add_faceted_ring(shell_part, (0.38 * side, -0.02, 0.64), (0.0, 1.35 * side, 0.0), 0.146, 0.050, "rock_dk", segs=10, tube_segs=5)

    core.finalize(shell_part, mat_pal, col, seed=502, jitter=0.046, shade_min=0.68, faceted=True)

    # Sturdier muscular clawed reptilian arms emerging cleanly from shell collars
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.40 * side, -0.02, 0.66), 0.128, 0.124, 0.122, "olive_dk", segs=8, rings=5)
        body.limb(
            [
                ((0.41 * side, -0.02, 0.65), 0.120, 0.114),
                ((0.56 * side, -0.10, 0.54), 0.110, 0.104),
                ((0.54 * side, -0.25, 0.42), 0.108, 0.100),
            ],
            "olive",
            segs=8,
            cap_start="olive_dk",
            cap_end="olive",
            smooth_path=False,
        )
        body.sculpted_claw_hand(
            wrist=(0.54 * side, -0.25, 0.42),
            forward=(0.05 * side, -0.88, -0.45),
            up=(0.0, 0.45, 0.89),
            side=(0.98 * side, 0.05, 0.0),
            radius=0.094,
            pal_hand="olive_dk",
            pal_claw="claw",
            fingers=3,
        )

    # Sturdier muscular clawed tan-olive reptilian legs seated lower/outward below boulder rim at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.320, 0.21, 0.11, 0.130, 0.118, 0.108, "olive", "olive_dk", "claw", (0.190, 0.240, 0.082), 3)

    core.finalize(body, mat_pal, col, seed=503, jitter=0.032, shade_min=0.72)

    _min_z = min(v.co.z for o in col.objects if o.type == "MESH" for v in o.data.vertices)
    _dz = max(0.0, -_min_z + 0.002)
    if _dz > 0.0:
        for o in col.objects:
            if o.type == "MESH":
                for v in o.data.vertices:
                    v.co.z += _dz

    bones = [
        ("Root", None, (0.0, 0.04, 0.32 + _dz), (0.0, 0.04, 0.56 + _dz)),
        ("Body", "Root", (0.0, 0.06, 0.56 + _dz), (0.0, 0.06, 1.04 + _dz)),
        ("Head", "Body", (0.0, -0.26, 0.72 + _dz), (0.0, -0.35, 0.96 + _dz)),
        ("Arm.L", "Body", (0.41, -0.02, 0.65 + _dz), (0.54, -0.27, 0.40 + _dz)),
        ("Arm.R", "Body", (-0.41, -0.02, 0.65 + _dz), (-0.54, -0.27, 0.40 + _dz)),
        ("Leg.L", "Root", (0.320, 0.02, 0.21 + _dz), (0.342, -0.03, 0.03 + _dz)),
        ("Leg.R", "Root", (-0.320, 0.02, 0.21 + _dz), (-0.342, -0.03, 0.03 + _dz)),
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
        "beak_yel": "#e9b83a",
        "beak_tip": "#5a3a22",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    head_c = (0.0, -0.22, 0.99)
    head_r = (0.164, 0.182, 0.146)
    face_s = (1.16, 1.08)
    col, mat_pal, body = setup_sculpted_creature(
        "galejoe",
        "Galejoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=601,
        pal_main="tan",
        pal_rim="tan",
        face_scale=face_s,
        rim_width=0.010,
        protrude=0.005,
    )

    # Sleek crested raptor head: sculpted brow, compact hooked raptor beak strictly below chin, black eye-streaks & crest
    _add_sculpted_brow(body, head_c, head_r, face_s, "crest_red", arch_z=0.014, ridge_r=0.022, fwd=0.020, dip=0.012, flare_x=0.98)
    body.tag = "head"
    body.sphere((0.0, -0.18, 0.875), 0.114, 0.112, 0.032, "cream", segs=10, rings=4)
    # Compact hooked triangular raptor beak strictly below Joe's chin/smile line
    body.limb(
        [
            ((0.0, -0.37, 0.850), 0.048, 0.022),
            ((0.0, -0.440, 0.842), 0.028, 0.018),
            ((0.0, -0.480, 0.808), 0.006, 0.005),
        ],
        "beak_yel",
        segs=6,
        cap_start="beak_yel",
        cap_end="beak_tip",
        smooth_path=False,
    )
    # Small lower mandible tucked under the hooked upper beak
    body.limb(
        [
            ((0.0, -0.36, 0.832), 0.036, 0.012),
            ((0.0, -0.420, 0.826), 0.020, 0.010),
        ],
        "beak_yel",
        segs=6,
        cap_start="beak_yel",
        cap_end="beak_tip",
        smooth_path=False,
    )
    for side in (1, -1):
        # Crisp black Pidgeot cheek-streak blades flanking outer eyes/temples
        streak_pts = [
            Vector((0.132 * side, -0.29, 1.045)),
            Vector((0.158 * side, -0.20, 1.020)),
            Vector((0.152 * side, -0.14, 0.945)),
            Vector((0.125 * side, -0.22, 0.960)),
        ]
        body.bevel_plate(streak_pts, Vector((-0.018 * side, 0.016, 0.0)), "talon_claw", "brown_dk", pal_rim="talon_claw", bevel=0.14)
    crest_specs = (
        ((0.0, -0.26, 1.09), (0.0, 0.16, 1.35), (0.0, 0.74, 1.28), 0.104, 0.140, 0.032, "crest_red", "brown_dk"),
        ((0.028, -0.25, 1.09), (0.064, 0.14, 1.31), (0.108, 0.64, 1.23), 0.088, 0.114, 0.026, "crest_gold", "crest_red"),
        ((-0.028, -0.25, 1.09), (-0.064, 0.14, 1.31), (-0.108, 0.64, 1.23), 0.088, 0.114, 0.026, "crest_gold", "crest_red"),
        ((0.062, -0.21, 1.07), (0.128, 0.13, 1.24), (0.205, 0.52, 1.17), 0.074, 0.092, 0.022, "crest_red", "brown_dk"),
        ((-0.062, -0.21, 1.07), (-0.128, 0.13, 1.24), (-0.205, 0.52, 1.17), 0.074, 0.092, 0.022, "crest_red", "brown_dk"),
        ((0.094, -0.17, 1.04), (0.178, 0.11, 1.16), (0.268, 0.40, 1.09), 0.060, 0.074, 0.018, "crest_gold", "crest_red"),
        ((-0.094, -0.17, 1.04), (-0.178, 0.11, 1.16), (-0.268, 0.40, 1.09), 0.060, 0.074, 0.018, "crest_gold", "crest_red"),
    )
    for b_p, m_p, t_p, wb, wm, th, p_top, p_bot in crest_specs:
        _add_curved_blade(body, Vector(b_p), Vector(m_p), Vector(t_p), wb, wm, th, p_top, p_bot, up_hint=Vector((0, -1, 0)))

    # Forward-angled majestic raptor chest & cream plumage torso tapering smoothly into neck
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.32, 0.14, 0.160, 0.150, 0.168),
            (0.47, 0.06, 0.254, 0.230, 0.236),
            (0.62, -0.05, 0.274, 0.246, 0.248),
            (0.76, -0.12, 0.228, 0.194, 0.210),
            (0.86, -0.17, 0.160, 0.132, 0.148),
            (0.94, -0.20, 0.120, 0.104, 0.118),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso_sec.ring(z, 14) for z in torso_sec.z], lambda k, i: "cream" if (k <= 4 and i in (0, 1, 2, 12, 13)) else ("cream" if i in (0, 1, 13) else "tan"), cap_start="brown_dk", cap_end="tan")
    for side in (1, -1):
        body.sphere((0.185 * side, -0.07, 0.80), 0.095, 0.092, 0.080, "tan", segs=8, rings=5)

    # Dynamic soaring arched raptor wings sweeping upward and back from forward-angled shoulders
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        # Arched wing spar: shoulder -> high arched wrist -> soaring outer wingtip
        s_w = Vector((0.18 * side, -0.06, 0.80))
        w_w = Vector((0.54 * side, 0.04, 1.14))
        t_w = Vector((1.06 * side, 0.18, 1.36))
        body.limb(
            [(s_w, 0.050, 0.042), (w_w, 0.040, 0.034), (t_w, 0.024, 0.020)],
            "tan",
            segs=7,
            cap_start="tan",
            cap_end="brown_dk",
            smooth_path=True,
        )
        # Curved cambered upper-wing covert membrane
        c_out = [
            [s_w + Vector((0, -0.01, 0.018)), w_w + Vector((0, -0.01, 0.018)), t_w + Vector((0, -0.01, 0.012))],
            [Vector((0.24 * side, 0.12, 0.66)), Vector((0.54 * side, 0.18, 0.90)), Vector((0.86 * side, 0.24, 1.04))],
        ]
        c_in = [
            [p + Vector((0.0, 0.024, -0.018)) for p in row]
            for row in c_out
        ]
        body.shell(c_out, c_in, "tan", "cream", pal_rim="tan")

        # Layered upper covert feathers arching along the wing curve
        for idx in range(5):
            u = idx / 4.0
            base_p = s_w.lerp(w_w, u * 1.15) if u < 0.7 else w_w.lerp(t_w, (u - 0.7) / 0.3 * 0.5)
            tip_p = base_p + Vector((0.12 * side, 0.11, -0.20 + u * 0.04))
            mid_p = base_p.lerp(tip_p, 0.5) + Vector((0.0, -0.016, 0.020))
            _add_curved_blade(body, base_p, mid_p, tip_p, 0.112, 0.124, 0.022, "tan", "cream", up_hint=Vector((0, -1, 0)))

        # Layered secondary feathers fanning downward-back along the arched inner wing
        for idx in range(5):
            u = idx / 4.0
            base_p = s_w.lerp(w_w, 0.15 + u * 0.82) + Vector((0.0, 0.05, -0.08))
            tip_p = base_p + Vector((0.16 * side, 0.18, -0.36 + u * 0.06))
            mid_p = base_p.lerp(tip_p, 0.5) + Vector((0.0, -0.01, 0.025))
            _add_curved_blade(body, base_p, mid_p, tip_p, 0.116, 0.130, 0.026, "cream" if idx < 2 else "tan", "cream", up_hint=Vector((0, -1, 0)))

        # 7 sweeping primary flight feathers fanning upward-outward from arched outer wing
        for idx in range(7):
            u = idx / 6.0
            base_p = w_w.lerp(t_w, u * 0.88) + Vector((0.0, 0.03, -0.03))
            ang_out = 0.25 + (1.0 - u) * 0.55
            f_len = 0.44 - abs(u - 0.3) * 0.12
            tip_p = base_p + Vector((math.cos(ang_out) * f_len * side, 0.16 + u * 0.04, math.sin(ang_out) * f_len * 0.85 - u * 0.22))
            mid_p = base_p.lerp(tip_p, 0.5) + Vector((0.0, -0.015, 0.025))
            _add_curved_blade(body, base_p, mid_p, tip_p, 0.098, 0.110, 0.024, "brown_dk" if idx >= 2 else "tan", "cream", up_hint=Vector((0, -1, 0)))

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
        ("Root", None, (0.0, 0.02, 0.38), (0.0, 0.02, 0.56)),
        ("Body", "Root", (0.0, 0.02, 0.56), (0.0, -0.16, 0.90)),
        ("Head", "Body", (0.0, -0.19, 0.92), (0.0, -0.22, 1.18)),
        ("Wing.L", "Body", (0.18, -0.06, 0.80), (0.90, 0.16, 1.22)),
        ("Wing.R", "Body", (-0.18, -0.06, 0.80), (-0.90, 0.16, 1.22)),
        ("Tail", "Root", (0.0, 0.22, 0.37), (0.0, 0.48, 0.26)),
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
    body_c = (0.0, 0.02, 0.44)
    body_r = (0.525, 0.390, 0.375)
    head_c = (0.0, body_c[1] - body_r[1], 0.46)

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Spectrajoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Spectrajoe_Face")

    body = core.Part("Spectrajoe_Body")
    face_s = (0.90, 0.92)
    # Embed Joe's face FLUSH directly into Gengar's plump round shadow-fiend sphere (no dark porthole ring)
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Spectrajoe_Face",
        center=body_c,
        radius_xyz=body_r,
        face_scale=face_s,
        bone_tag="body",
        rim_part=body,
        rim_pal="gengar",
        rim_width=0.010,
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

    # Wide mischievous shadow-fiend silhouette + sculpted brow, taller swept ears, sharp spikes & grinning toothy ridge strictly below chin
    body.tag = "body"
    body.sphere(body_c, body_r[0], body_r[1], body_r[2], "gengar", segs=16, rings=8)
    _add_sculpted_brow(body, body_c, body_r, face_s, "gengar", arch_z=0.020, ridge_r=0.038, fwd=0.018, dip=0.022, flare_x=0.96, tag="body")

    # Wide mischievous grinning toothy ridge strictly below Joe's chin (z <= 0.220 in center, sweeping up past cheek margin)
    grin_pts = [
        Vector((-0.265, -0.270, 0.255)),
        Vector((-0.155, -0.332, 0.212)),
        Vector((0.0, -0.352, 0.198)),
        Vector((0.155, -0.332, 0.212)),
        Vector((0.265, -0.270, 0.255)),
        Vector((0.165, -0.308, 0.155)),
        Vector((0.0, -0.324, 0.140)),
        Vector((-0.165, -0.308, 0.155)),
    ]
    body.bevel_plate(grin_pts, Vector((0.0, 0.038, 0.0)), "gengar_deep", "gengar_dk", pal_rim="gengar_dk", bevel=0.14)
    # Continuous curved toothy smile band nested inside the dark grin socket with crisp tooth dividers
    smile_pts = [
        Vector((-0.235, -0.285, 0.242)),
        Vector((-0.135, -0.338, 0.205)),
        Vector((0.0, -0.356, 0.192)),
        Vector((0.135, -0.338, 0.205)),
        Vector((0.235, -0.285, 0.242)),
        Vector((0.142, -0.322, 0.164)),
        Vector((0.0, -0.338, 0.150)),
        Vector((-0.142, -0.322, 0.164)),
    ]
    body.bevel_plate(smile_pts, Vector((0.0, 0.024, 0.0)), "claw", "claw", pal_rim="gengar_deep", bevel=0.10)
    for sx, sy, sz in (
        (-0.150, -0.338, 0.190),
        (-0.075, -0.356, 0.175),
        (0.0, -0.362, 0.170),
        (0.075, -0.356, 0.175),
        (0.150, -0.338, 0.190),
    ):
        body.cone((sx, sy + 0.004, sz + 0.024), (sx, sy + 0.008, sz - 0.024), 0.007, "gengar_deep", segs=4, r_tip=0.006)

    # Taller swept pointed Gengar ears flowing seamlessly from wider upper silhouette
    for side in (1, -1):
        body.sphere((0.28 * side, 0.01, 0.64), 0.156, 0.142, 0.138, "gengar", segs=8, rings=5)
        body.cone((0.27 * side, 0.01, 0.64), (0.68 * side, 0.16, 1.18), 0.188, "gengar", segs=7)
        body.cone((0.28 * side, -0.02, 0.66), (0.58 * side, 0.12, 1.07), 0.098, "gengar_deep", segs=5)

    # Crown spiky tuft (7 sharp swept spikes between ears) + sharper jagged dorsal spine crest
    body.tag = "body"
    for ox, oy, oz, tx, ty, tz, r, pk in (
        (0.0, 0.00, 0.74, 0.0, 0.14, 1.08, 0.092, "gengar_hi"),
        (0.080, 0.01, 0.73, 0.168, 0.15, 1.01, 0.076, "gengar_dk"),
        (-0.080, 0.01, 0.73, -0.168, 0.15, 1.01, 0.076, "gengar_dk"),
        (0.152, 0.03, 0.70, 0.272, 0.17, 0.93, 0.060, "gengar"),
        (-0.152, 0.03, 0.70, -0.272, 0.17, 0.93, 0.060, "gengar"),
        (0.042, -0.04, 0.75, 0.072, 0.05, 0.98, 0.056, "gengar_hi"),
        (-0.042, -0.04, 0.75, -0.072, 0.05, 0.98, 0.056, "gengar_hi"),
    ):
        body.cone((ox, oy, oz), (tx, ty, tz), r, pk, segs=6)

    body.tag = "body"
    for b_p, m_p, t_p, wb, wm, th, p_top, p_bot in (
        ((0.0, 0.16, 0.67), (0.0, 0.32, 0.83), (0.0, 0.50, 0.92), 0.125, 0.058, 0.042, "gengar_hi", "gengar_dk"),
        ((0.0, 0.26, 0.57), (0.0, 0.44, 0.68), (0.0, 0.62, 0.74), 0.118, 0.054, 0.040, "gengar", "gengar_deep"),
        ((0.0, 0.33, 0.45), (0.0, 0.50, 0.50), (0.0, 0.65, 0.53), 0.108, 0.050, 0.038, "gengar_hi", "gengar_dk"),
        ((0.0, 0.34, 0.33), (0.0, 0.49, 0.35), (0.0, 0.62, 0.34), 0.096, 0.044, 0.034, "gengar", "gengar_deep"),
        ((0.0, 0.30, 0.22), (0.0, 0.43, 0.21), (0.0, 0.54, 0.18), 0.082, 0.038, 0.030, "gengar_dk", "gengar_deep"),
    ):
        _add_curved_blade(body, Vector(b_p), Vector(m_p), Vector(t_p), wb, wm, th, p_top, p_bot, up_hint=Vector((1, 0, 0)))

    # Mischievous wide chunky bent clawed arms emerging seamlessly from sides of wide body
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.41 * side, 0.00, 0.43), 0.138, 0.130, 0.124, "gengar", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.42 * side, 0.00, 0.43), 0.128, 0.122, 0.116, "gengar", segs=8, rings=5)
        body.limb(
            [
                ((0.42 * side, 0.00, 0.43), 0.114, 0.114),
                ((0.54 * side, -0.07, 0.39), 0.096, 0.096),
                ((0.49 * side, -0.22, 0.37), 0.078, 0.078),
            ],
            "gengar",
            segs=8,
            cap_start="gengar",
            cap_end="gengar",
            smooth_path=False,
        )
        body.sculpted_claw_hand(
            wrist=(0.49 * side, -0.22, 0.37),
            forward=(-0.18 * side, -0.92, -0.20),
            up=(0.06 * side, 0.20, 0.97),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.068,
            pal_hand="gengar",
            pal_claw="claw",
            fingers=3,
        )

    # Seamless stubby wide Gengar haunches & legs flared cleanly below/outside plump body base
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.320 * side, 0.01, 0.24), 0.145, 0.140, 0.105, "gengar", segs=10, rings=5)
        add_biped_leg(body, side, tag, 0.365, 0.135, 0.075, 0.105, 0.102, 0.095, "gengar", "gengar_dk", "claw", (0.165, 0.205, 0.060), 3)

    # Short stubby pointed tail at rear flowing continuously from dorsal ridge
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.26, 0.18), 0.125, 0.120),
            ((0.0, 0.40, 0.19), 0.080, 0.078),
            ((0.0, 0.54, 0.24), 0.014, 0.014),
        ],
        "gengar_dk",
        segs=8,
        cap_start="gengar",
        cap_end="gengar_dk",
        smooth_path=False,
    )

    core.finalize(body, mat_pal, col, seed=702, jitter=0.030, shade_min=0.72)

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
        ("Tail", "Root", (0.0, 0.26, 0.17 + _dz), (0.0, 0.51, 0.22 + _dz)),
        ("Arm.L", "Body", (0.41, 0.00, 0.42 + _dz), (0.48, -0.22, 0.36 + _dz)),
        ("Arm.R", "Body", (-0.41, 0.00, 0.42 + _dz), (-0.48, -0.22, 0.36 + _dz)),
        ("Leg.L", "Root", (0.365, 0.0, 0.14 + _dz), (0.39, -0.05, 0.02 + _dz)),
        ("Leg.R", "Root", (-0.365, 0.0, 0.14 + _dz), (-0.39, -0.05, 0.02 + _dz)),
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
        face_ortho=0.66,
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
    head_c = (0.0, -0.48, 1.07)
    head_r = (0.170, 0.188, 0.150)
    face_s = (1.16, 1.08)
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
        rim_width=0.010,
        protrude=0.005,
    )

    # Gentle rounded plesiosaur head: soft brow, cream-underside snout strictly below chin, pearl horn & spiral shell-ears
    _add_sculpted_brow(body, head_c, head_r, face_s, "blue", arch_z=0.016, ridge_r=0.026, fwd=0.020, dip=0.008, flare_x=0.98)
    _add_lower_snout(body, head_c, head_r, face_s, "blue", "cream", proj=0.084, width_s=0.70, depth_z=0.042, nostril_pal="blue_dk")
    body.tag = "head"
    body.cone((0.0, -0.53, 1.195), (0.0, -0.58, 1.300), 0.036, "horn_pearl", segs=8, r_tip=0.016)
    body.sphere((0.0, -0.58, 1.300), 0.016, 0.016, 0.016, "horn_pearl", segs=8, rings=4)
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        _add_lapras_ear(body, (0.124 * side, -0.42, 1.135), side, pal_outer="blue", pal_inner="blue_dk")

    # Longer graceful forward-curving S-neck arching out from chest, sweeping back & cradling head
    body.tag = "neck"
    _loft_curved_neck(
        body,
        [
            ((0.0, -0.15, 0.21), 0.178, 0.154),
            ((0.0, -0.36, 0.36), 0.146, 0.130),
            ((0.0, -0.50, 0.54), 0.122, 0.110),
            ((0.0, -0.43, 0.73), 0.106, 0.098),
            ((0.0, -0.33, 0.90), 0.098, 0.092),
            ((0.0, -0.43, 1.04), 0.094, 0.088),
        ],
        pal_front="cream",
        pal_back="blue",
        front_indices=(0, 1, 2, 12, 13),
        segs=14,
        cap_start="cream",
        cap_end="blue",
    )

    # Sea-plesiosaur hull + pale cream underbelly + wider sculpted grey shell dome with blunt rocky knobs
    body.tag = "body"
    hull_pts = [
        ((0.0, -0.25, 0.19), 0.16, 0.114),
        ((0.0, -0.14, 0.20), 0.29, 0.168),
        ((0.0, -0.02, 0.20), 0.39, 0.188),
        ((0.0, 0.18, 0.20), 0.41, 0.188),
        ((0.0, 0.38, 0.19), 0.32, 0.160),
        ((0.0, 0.52, 0.17), 0.19, 0.116),
    ]
    hull_rings = []
    for pos_t, rx, rz in hull_pts:
        cx, cy, cz = pos_t
        ring = []
        for i in range(14):
            th = -math.pi / 2 + 2.0 * math.pi * i / 14
            ring.append(Vector((cx + rx * math.cos(th), cy, cz + rz * math.sin(th))))
        hull_rings.append(ring)
    body.loft(
        hull_rings,
        lambda _k, i: "cream" if i in (0, 1, 2, 12, 13) else "blue",
        cap_start="cream",
        cap_end="blue_dk",
    )

    shell_c = Vector((0.0, 0.19, 0.33))
    body.sphere(shell_c, 0.435, 0.440, 0.330, "shell", segs=14, rings=6)
    # Scalloped wavy grey shell rim (10-lobe scalloped wave around the wider shell base)
    scallop_rings = []
    n_sc = 20
    for k_ang in range(n_sc):
        th = 2.0 * math.pi * k_ang / n_sc
        wave = 0.032 * math.cos(10.0 * th)
        rx_s = 0.440 + wave
        ry_s = 0.445 + wave
        rad_v = Vector((rx_s * math.cos(th), ry_s * math.sin(th), 0.0))
        tan_v = Vector((-rx_s * math.sin(th), ry_s * math.cos(th), 0.0))
        u_r, v_r = core.ortho_frame(tan_v, rad_v)
        z_rim = 0.244 + 0.015 * math.sin(10.0 * th)
        scallop_rings.append(core.axis_ring(Vector((0.0, 0.19, z_rim)) + rad_v, u_r, v_r, 0.042, 0.046, 5))
    body.loft(scallop_rings, "shell_hi", closed=True)

    bump_specs = (
        (0.0, 0.18, 0.62, 0.0, 0.0, 0.150, 0.100),
        (0.0, -0.04, 0.54, 0.0, -0.05, 0.120, 0.082),
        (0.0, 0.40, 0.54, 0.0, 0.05, 0.120, 0.082),
        (0.25, 0.08, 0.53, 0.09, -0.02, 0.112, 0.080),
        (-0.25, 0.08, 0.53, -0.09, -0.02, 0.112, 0.080),
        (0.26, 0.30, 0.52, 0.10, 0.03, 0.112, 0.080),
        (-0.26, 0.30, 0.52, -0.10, 0.03, 0.112, 0.080),
        (0.18, 0.47, 0.45, 0.07, 0.08, 0.094, 0.066),
        (-0.18, 0.47, 0.45, -0.07, 0.08, 0.094, 0.066),
        (0.37, 0.19, 0.43, 0.08, 0.0, 0.080, 0.058),
        (-0.37, 0.19, 0.43, -0.08, 0.0, 0.080, 0.058),
    )
    for bx, by, bz, dx, dy, dz, br in bump_specs:
        tip_v = Vector((bx + dx, by + dy, bz + dz))
        body.cone((bx, by, bz - 0.02), tip_v, br, "shell_hi", segs=8, r_tip=br * 0.72)
        body.sphere(tip_v, br * 0.72, br * 0.72, br * 0.52, "shell_hi", segs=8, rings=4)

    # Wider scalloped hydrodynamic front/rear sea-turtle flippers grounded cleanly at Z=0
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.28 * side, -0.05, 0.165), 0.112, 0.118, 0.078, "blue", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.30 * side, -0.04, 0.16), 0.098, 0.108, 0.070, "blue", segs=8, rings=5)
        _add_curved_blade(
            body,
            Vector((0.28 * side, -0.04, 0.16)),
            Vector((0.59 * side, 0.14, 0.088)),
            Vector((0.86 * side, 0.45, 0.020)),
            0.270,
            0.355,
            0.060,
            "blue",
            "cream",
            up_hint=Vector((0, 0, 1)),
        )
        # Trailing scalloped fin lobes seated flush along outer flipper edge
        for f_u, f_r in ((0.42, 0.052), (0.68, 0.044)):
            p_sc = Vector((0.28 * side, -0.04, 0.16)).lerp(Vector((0.86 * side, 0.45, 0.020)), f_u) + Vector((-0.05 * side, 0.045, 0.004))
            body.sphere(p_sc, f_r, f_r * 1.15, f_r * 0.52, "blue", segs=7, rings=4)
        body.limb(
            [
                ((0.28 * side, -0.05, 0.16), 0.062, 0.042),
                ((0.56 * side, 0.12, 0.092), 0.048, 0.032),
                ((0.78 * side, 0.36, 0.028), 0.025, 0.017),
            ],
            "blue",
            segs=7,
            cap_end="blue",
            smooth_path=True,
        )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.22 * side, 0.35, 0.115), 0.082, 0.090, 0.060, "blue", segs=8, rings=5)
        _add_curved_blade(
            body,
            Vector((0.22 * side, 0.35, 0.115)),
            Vector((0.40 * side, 0.50, 0.054)),
            Vector((0.56 * side, 0.68, 0.016)),
            0.190,
            0.240,
            0.046,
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
        ("Body", "Root", (0.0, 0.12, 0.22), (0.0, -0.10, 0.30)),
        ("Neck", "Body", (0.0, -0.17, 0.26), (0.0, -0.43, 1.00)),
        ("Head", "Neck", (0.0, -0.45, 1.01), (0.0, -0.48, 1.24)),
        ("Ear.L", "Head", (0.128, -0.42, 1.12), (0.24, -0.38, 1.27)),
        ("Ear.R", "Head", (-0.128, -0.42, 1.12), (-0.24, -0.38, 1.27)),
        ("Arm.L", "Body", (0.28, -0.04, 0.15), (0.78, 0.36, 0.02)),
        ("Arm.R", "Body", (-0.28, -0.04, 0.15), (-0.78, 0.36, 0.02)),
        ("Leg.L", "Root", (0.22, 0.35, 0.11), (0.50, 0.61, 0.02)),
        ("Leg.R", "Root", (-0.22, 0.35, 0.11), (-0.50, 0.61, 0.02)),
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
        target_z=0.66,
        ortho_scale=1.96,
        face_target=head_c,
        face_ortho=0.66,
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
        "brown": "#6c4424",
        "brown_dk": "#4b2e16",
        "spoon": "#d8e2ee",
        "spoon_sh": "#9fb0c7",
        "nail": "#f5eedc",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.07, 1.05)
    head_r = (0.174, 0.170, 0.148)
    face_s = (1.16, 1.08)
    col, mat_pal, body = setup_sculpted_creature(
        "psyjoe",
        "Psyjoe",
        pal,
        tags,
        head_c,
        head_r,
        seed=901,
        pal_main="gold",
        pal_rim="gold",
        face_scale=face_s,
        rim_width=0.010,
        protrude=0.005,
    )

    # Angular fox-like psychic cranium: sculpted brow, tapered lower fox muzzle below chin, cheek flares & swept ear horns
    _add_sculpted_brow(body, head_c, head_r, face_s, "gold", arch_z=0.018, ridge_r=0.028, fwd=0.022, dip=0.014, flare_x=1.02)
    _add_lower_snout(body, head_c, head_r, face_s, "gold", "gold_dk", proj=0.088, width_s=0.58, depth_z=0.042)
    body.tag = "head"
    body.cone((0.0, -0.02, 1.17), (0.0, 0.04, 1.33), 0.044, "gold_hi", segs=6)
    for side in (1, -1):
        body.cone((0.125 * side, -0.08, 0.99), (0.255 * side, -0.01, 1.07), 0.054, "gold", segs=6)
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        body.cone((0.108 * side, -0.02, 1.15), (0.315 * side, 0.08, 1.54), (0.062, 0.074), "gold", segs=6)
        body.cone((0.114 * side, -0.04, 1.17), (0.268 * side, 0.04, 1.44), (0.030, 0.038), "brown", segs=5)

    # Longer sweeping twin golden fox-mustache tendrils flaring dramatically below Joe's chin
    body.tag = "head"
    for side in (1, -1):
        _add_curved_blade(
            body,
            Vector((0.036 * side, -0.222, 0.896)),
            Vector((0.285 * side, -0.218, 0.872)),
            Vector((0.585 * side, -0.145, 0.705)),
            0.054,
            0.090,
            0.028,
            "gold_hi",
            "gold",
            up_hint=Vector((0, -1, 0)),
        )
        body.limb(
            [
                ((0.040 * side, -0.224, 0.894), 0.018, 0.015),
                ((0.165 * side, -0.232, 0.888), 0.030, 0.022),
                ((0.325 * side, -0.205, 0.848), 0.028, 0.020),
                ((0.480 * side, -0.168, 0.775), 0.018, 0.014),
                ((0.590 * side, -0.140, 0.700), 0.007, 0.006),
            ],
            "gold_hi",
            segs=7,
            cap_start="gold",
            cap_end="gold_hi",
            smooth_path=True,
        )
        _add_curved_blade(
            body,
            Vector((0.040 * side, -0.205, 0.902)),
            Vector((0.235 * side, -0.185, 0.815)),
            Vector((0.460 * side, -0.115, 0.640)),
            0.044,
            0.068,
            0.022,
            "gold",
            "gold_dk",
            up_hint=Vector((0, -1, 0)),
        )

    # Sleek organic dark-brown chest carapace, sharp angular shoulder pauldrons & tapered waist/pelvis
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.37, 0.04, 0.156, 0.126, 0.136),
            (0.48, 0.03, 0.114, 0.100, 0.110),
            (0.58, 0.015, 0.124, 0.110, 0.118),
            (0.67, 0.00, 0.194, 0.162, 0.166),
            (0.78, -0.015, 0.242, 0.186, 0.186),
            (0.86, -0.025, 0.165, 0.126, 0.142),
            (0.94, -0.045, 0.116, 0.098, 0.112),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 14) for z in torso_sec.z],
        lambda k, _i: "brown" if k in (3, 4) else "gold",
        cap_start="gold_dk",
        cap_end="gold",
    )
    body.sphere((0.0, 0.03, 0.40), 0.162, 0.128, 0.098, "gold", segs=10, rings=5)
    # Sharper angular brown pectoral chestplates & pointed flared shoulder pauldrons
    for side in (1, -1):
        pec_pts = [
            Vector((0.008 * side, -0.155, 0.835)),
            Vector((0.185 * side, -0.135, 0.825)),
            Vector((0.195 * side, -0.145, 0.695)),
            Vector((0.012 * side, -0.168, 0.645)),
        ]
        body.bevel_plate(pec_pts, Vector((0.0, 0.048, 0.0)), "brown", "brown_dk", pal_rim="brown_dk", bevel=0.22)
        pauldron_pts = [
            Vector((0.145 * side, -0.08, 0.825)),
            Vector((0.235 * side, -0.06, 0.875)),
            Vector((0.365 * side, 0.01, 0.895)),
            Vector((0.295 * side, 0.05, 0.775)),
            Vector((0.165 * side, 0.04, 0.765)),
        ]
        body.bevel_plate(pauldron_pts, Vector((0.0, 0.0, -0.044)), "brown", "brown_dk", pal_rim="brown_dk", bevel=0.20)

    # Raised sleek fox-psychic dual-spoon forearms with sharp brown angular bracers
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.215 * side, -0.02, 0.78), 0.068, 0.064, 0.062, "brown", segs=8, rings=5)
        body.limb(
            [
                ((0.215 * side, -0.02, 0.78), 0.052, 0.052),
                ((0.325 * side, -0.06, 0.68), 0.046, 0.046),
                ((0.275 * side, -0.25, 0.84), 0.050, 0.050),
            ],
            "gold",
            segs=8,
            cap_start="brown",
            cap_end="gold_hi",
            smooth_path=False,
        )
        # Sharper faceted brown forearm armor bracer
        body.limb(
            [
                ((0.315 * side, -0.09, 0.70), 0.062, 0.064),
                ((0.295 * side, -0.17, 0.77), 0.072, 0.070),
                ((0.280 * side, -0.22, 0.82), 0.058, 0.060),
            ],
            "brown",
            segs=6,
            cap_start="brown_dk",
            cap_end="brown",
            smooth_path=False,
        )
        hand_p = Vector((0.275 * side, -0.27, 0.85))
        body.sphere(hand_p, 0.044, 0.046, 0.040, "gold_hi", segs=8, rings=4)
        for dz in (-0.016, 0.0, 0.016):
            body.cone((hand_p.x, hand_p.y - 0.02, hand_p.z + dz), (hand_p.x - 0.015 * side, hand_p.y - 0.06, hand_p.z + dz), 0.011, "nail", segs=5)
        _add_silver_spoon(body, hand_p, side, "spoon", "spoon_sh")

    # Sleeker angled fox-psychic bent-knee stance grounded at Z=0 with sharp brown knee guards
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.145 * side, 0.02, 0.41), 0.096, 0.098, 0.092, "gold", segs=8, rings=5)
        body.limb(
            [
                ((0.150 * side, 0.02, 0.41), 0.090, 0.094),
                ((0.210 * side, -0.105, 0.27), 0.072, 0.078),
                ((0.165 * side, 0.035, 0.12), 0.058, 0.064),
                ((0.160 * side, -0.020, 0.042), 0.052, 0.058),
            ],
            "gold",
            segs=8,
            cap_start="gold",
            cap_end="gold_dk",
            smooth_path=False,
        )
        knee_pts = [
            Vector((0.210 * side, -0.155, 0.345)),
            Vector((0.268 * side, -0.115, 0.270)),
            Vector((0.210 * side, -0.148, 0.205)),
            Vector((0.155 * side, -0.115, 0.270)),
        ]
        body.bevel_plate(knee_pts, Vector((0.0, 0.046, 0.0)), "brown", "brown_dk", pal_rim="brown_dk", bevel=0.18)
        _add_arched_paw(
            body,
            0.165 * side,
            -0.062,
            0.0,
            0.118,
            0.175,
            0.058,
            "gold_dk",
            pal_claw="nail",
            claw_count=2,
            claw_len=0.046,
            claw_r=0.014,
        )

    core.finalize(body, mat_pal, col, seed=902, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.36), (0.0, 0.0, 0.56)),
        ("Body", "Root", (0.0, 0.0, 0.56), (0.0, -0.03, 0.88)),
        ("Head", "Body", (0.0, -0.03, 0.88), (0.0, -0.05, 1.20)),
        ("Ear.L", "Head", (0.098, 0.00, 1.14), (0.275, 0.07, 1.49)),
        ("Ear.R", "Head", (-0.098, 0.00, 1.14), (-0.275, 0.07, 1.49)),
        ("Arm.L", "Body", (0.21, -0.02, 0.78), (0.275, -0.26, 0.84)),
        ("Arm.R", "Body", (-0.21, -0.02, 0.78), (-0.275, -0.26, 0.84)),
        ("Leg.L", "Root", (0.15, 0.02, 0.41), (0.165, -0.04, 0.03)),
        ("Leg.R", "Root", (-0.15, 0.02, 0.41), (-0.165, -0.04, 0.03)),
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
        "red": "#eb6b2d",
        "red_dk": "#b84418",
        "yellow": "#f0d472",
        "beak": "#f2cf9c",
        "orange": "#ec7a34",
        "fire_bump": "#eb6b2d",
        "flame_collar": "#ee742a",
        "flame_tip": "#f5df66",
        "shackle": "#252c38",
        "shackle_hi": "#485266",
        "claw": "#f5eedc",
    }
    tags = ["root", "body", "head", "collar_a", "collar_b", "tail", "flame_tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.08, 0.96)
    head_r = (0.178, 0.174, 0.146)
    face_s = (1.16, 1.08)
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
        rim_width=0.010,
        protrude=0.005,
    )

    # Sculpted fiery salamander-duck head: sculpted brow, cream duck bill strictly below chin, twin forehead flame lobes & crisp twin flame-horns
    _add_sculpted_brow(body, head_c, head_r, face_s, "red", arch_z=0.022, ridge_r=0.030, fwd=0.024, dip=0.014, flare_x=0.98)
    _add_lower_snout(body, head_c, head_r, face_s, "beak", "beak", proj=0.088, width_s=0.76, depth_z=0.042, nostril_pal="red_dk")
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.084 * side, -0.095, 1.095), 0.084, 0.082, 0.068, "fire_bump", segs=9, rings=5)
    for side, tag in ((1, "collar_a"), (-1, "collar_b")):
        body.tag = tag
        # Crisp twin tapering head flame-horns arcing gracefully upward and outward
        body.limb(
            [
                ((0.082 * side, -0.09, 1.115), 0.056, 0.048),
                ((0.125 * side, -0.04, 1.235), 0.042, 0.036),
                ((0.175 * side, 0.02, 1.355), 0.024, 0.020),
                ((0.195 * side, 0.06, 1.445), 0.006, 0.006),
            ],
            "flame_collar",
            segs=7,
            cap_start="fire_bump",
            cap_end="flame_tip",
            smooth_path=True,
        )
        _add_curved_blade(
            body,
            Vector((0.075 * side, -0.08, 1.125)),
            Vector((0.132 * side, -0.02, 1.255)),
            Vector((0.188 * side, 0.06, 1.425)),
            0.095,
            0.076,
            0.022,
            "flame_tip",
            "flame_collar",
            up_hint=Vector((0, -1, 0)),
        )

    # v6 flame crest: three licking flame tongues rising from the crown between the twin horns (behind the brow, never over the face)
    body.tag = "head"
    for fx, fh, fw, fb in ((0.0, 0.30, 0.100, 0.03), (0.050, 0.21, 0.080, 0.06), (-0.050, 0.23, 0.080, 0.00)):
        _add_curved_blade(
            body,
            Vector((fx, 0.00, 1.075)),
            Vector((fx * 1.4, 0.04 + fb, 1.075 + fh * 0.55)),
            Vector((fx * 1.8, 0.09 + fb, 1.075 + fh)),
            fw,
            fw * 0.78,
            0.024,
            "flame_collar",
            "flame_tip",
            up_hint=Vector((0, -1, 0)),
        )

    # Broader athletic crimson-and-yellow pear torso (crimson back/sides + jagged yellow flame chest/belly)
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.30, 0.02, 0.215, 0.195, 0.210),
            (0.45, 0.02, 0.295, 0.268, 0.266),
            (0.59, 0.01, 0.262, 0.232, 0.240),
            (0.72, -0.01, 0.218, 0.190, 0.198),
            (0.80, -0.025, 0.156, 0.132, 0.144),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 14) for z in torso_sec.z],
        lambda k, i: (
            "yellow"
            if ((k == 0 and i in (0, 1, 2, 3, 11, 12, 13)) or (k == 1 and i in (0, 1, 2, 12, 13)) or (k == 2 and i in (0, 1, 13)))
            else "red"
        ),
        cap_start="red_dk",
        cap_end="red",
    )
    # Sculpted yellow flame tongues rising across the crimson chest organically
    for ang_deg, h_t in ((-44, 0.19), (0, 0.25), (44, 0.19)):
        a = math.radians(ang_deg)
        cy_f, rx_f, ryf_f, _ = torso_sec.at(0.49)
        b_pt = Vector((math.sin(a) * rx_f * 0.90, cy_f - math.cos(a) * ryf_f * 0.90, 0.45))
        m_pt = Vector((math.sin(a * 0.95) * rx_f * 0.87, cy_f - math.cos(a * 0.95) * ryf_f * 0.87 - 0.006, 0.45 + h_t * 0.55))
        t_pt = Vector((math.sin(a * 0.78) * rx_f * 0.73, cy_f - math.cos(a * 0.78) * ryf_f * 0.73, 0.45 + h_t))
        _add_curved_blade(body, b_pt, m_pt, t_pt, 0.128, 0.102, 0.018, "yellow", "red", up_hint=Vector((0, -1, 0)))
    for bz in (0.43, 0.56, 0.68):
        body.cone((0.0, 0.21, bz), (0.0, 0.36, bz + 0.07), 0.050, "red_dk", segs=5)

    # Thick Magmar neck bridge, dark metallic collar & rich sculpted flame ruff collar around shoulders
    body.limb(
        [
            ((0.0, -0.02, 0.75), 0.138, 0.126),
            ((0.0, -0.06, 0.85), 0.120, 0.108),
        ],
        "red",
        segs=10,
        cap_start="red",
        cap_end="red",
    )
    add_faceted_ring(body, (0.0, -0.042, 0.795), (math.pi * 0.5, 0.0, 0.0), 0.142, 0.028, "shackle", segs=14, tube_segs=5)
    add_faceted_ring(body, (0.0, -0.042, 0.815), (math.pi * 0.5, 0.0, 0.0), 0.136, 0.012, "yellow", segs=14, tube_segs=4)
    for r_ang in (45, 90, 135, 180, 225, 270, 315):
        ra = math.radians(r_ang)
        rb = Vector((math.sin(ra) * 0.145, -0.04 - math.cos(ra) * 0.130, 0.76))
        rm = Vector((math.sin(ra) * 0.215, -0.04 - math.cos(ra) * 0.185, 0.825))
        rt = Vector((math.sin(ra) * 0.255, -0.04 - math.cos(ra) * 0.215, 0.905))
        _add_curved_blade(body, rb, rm, rt, 0.095, 0.082, 0.022, "flame_collar", "flame_tip", up_hint=Vector((0, 0, 1)))

    # Muscular clawed arms with red-and-yellow flame shoulder markings, spiky forearm scales & black-and-yellow wrist cuffs
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.205 * side, -0.02, 0.71), 0.098, 0.092, 0.088, "yellow", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.215 * side, -0.02, 0.71), 0.090, 0.086, 0.082, "yellow", segs=8, rings=5)
        # Signature Magmar red-and-yellow flame shoulder marking sweeping up over the deltoid
        for f_dy, f_dz in ((-0.045, 0.055), (0.015, 0.070), (0.055, 0.045)):
            _add_curved_blade(
                body,
                Vector((0.255 * side, -0.02 + f_dy * 0.8, 0.65)),
                Vector((0.275 * side, -0.02 + f_dy, 0.72 + f_dz * 0.5)),
                Vector((0.210 * side, -0.02 + f_dy * 0.6, 0.76 + f_dz)),
                0.068,
                0.054,
                0.018,
                "red",
                "yellow",
                up_hint=Vector((side, 0, 0)),
            )
        body.limb(
            [
                ((0.22 * side, -0.02, 0.71), 0.074, 0.074),
                ((0.30 * side, -0.08, 0.62), 0.066, 0.066),
                ((0.25 * side, -0.21, 0.56), 0.058, 0.058),
            ],
            "red",
            segs=8,
            cap_start="red",
            cap_end="red",
            smooth_path=False,
        )
        for fx, fy, fz in ((0.27 * side, -0.07, 0.65), (0.29 * side, -0.12, 0.60), (0.28 * side, -0.16, 0.58)):
            body.cone((fx, fy, fz), (fx + 0.062 * side, fy - 0.01, fz + 0.036), 0.030, "red_dk", segs=5)
        add_faceted_ring(body, (0.255 * side, -0.185, 0.57), (0.65, 0.25 * side, 0.0), 0.066, 0.024, "shackle", segs=12, tube_segs=5)
        add_faceted_ring(body, (0.255 * side, -0.170, 0.582), (0.65, 0.25 * side, 0.0), 0.068, 0.011, "yellow", segs=12, tube_segs=4)
        add_faceted_ring(body, (0.255 * side, -0.200, 0.558), (0.65, 0.25 * side, 0.0), 0.068, 0.011, "yellow", segs=12, tube_segs=4)
        body.sculpted_claw_hand(
            wrist=(0.25 * side, -0.21, 0.56),
            forward=(-0.18 * side, -0.94, -0.24),
            up=(0.06 * side, 0.24, 0.97),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.052,
            pal_hand="red_dk",
            pal_claw="claw",
            fingers=3,
        )

    # Sturdy bipedal legs with red-and-yellow flame thigh markings, black-and-yellow ankle shackles & clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.168, 0.34, 0.18, 0.128, 0.096, 0.076, "yellow", "red_dk", "claw", (0.144, 0.186, 0.066), 3)
        # Jagged red flame markings licking prominently upward along outer & front yellow thighs
        for tf_ang, tf_h in ((-0.45, 0.24), (0.15, 0.26), (0.78, 0.22)):
            ux = math.sin(tf_ang) * side
            uy = -math.cos(tf_ang)
            b_th = Vector((0.172 * side + ux * 0.095, -0.020 + uy * 0.095, 0.13))
            m_th = Vector((0.178 * side + ux * 0.118, -0.024 + uy * 0.118, 0.13 + tf_h * 0.55))
            t_th = Vector((0.168 * side + ux * 0.102, -0.015 + uy * 0.102, 0.13 + tf_h))
            _add_curved_blade(body, b_th, m_th, t_th, 0.095, 0.072, 0.022, "red", "flame_collar", up_hint=Vector((ux, uy, 0)))
        add_faceted_ring(body, (0.176 * side, -0.014, 0.105), (math.pi * 0.5, 0.0, 0.0), 0.090, 0.026, "shackle", segs=12, tube_segs=5)
        add_faceted_ring(body, (0.176 * side, -0.014, 0.126), (math.pi * 0.5, 0.0, 0.0), 0.088, 0.012, "yellow", segs=12, tube_segs=4)
        add_faceted_ring(body, (0.176 * side, -0.014, 0.084), (math.pi * 0.5, 0.0, 0.0), 0.090, 0.012, "yellow", segs=12, tube_segs=4)

    # Bolder curling crimson tail sweeping visibly out to flank, tipped with blazing emissive multi-tongue tail flame
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.21, 0.36), 0.096, 0.096),
            ((0.16, 0.44, 0.30), 0.076, 0.076),
            ((0.36, 0.54, 0.45), 0.058, 0.058),
            ((0.40, 0.42, 0.72), 0.044, 0.044),
        ],
        "red",
        segs=9,
        cap_start="red_dk",
        cap_end="flame_collar",
        smooth_path=True,
    )
    body.tag = "flame_tail"
    _add_layered_flame(body, Vector((0.40, 0.42, 0.71)), height=0.46, radius=0.175, pal_out="flame_collar", pal_in="flame_tip")
    for side_f, dz_f in ((1, 0.05), (-1, 0.08)):
        _add_curved_blade(
            body,
            Vector((0.40 + 0.03 * side_f, 0.42, 0.76)),
            Vector((0.40 + 0.10 * side_f, 0.45, 0.92 + dz_f)),
            Vector((0.40 + 0.06 * side_f, 0.42, 1.09 + dz_f)),
            0.094,
            0.074,
            0.024,
            "flame_collar",
            "flame_tip",
            up_hint=Vector((0, -1, 0)),
        )

    core.finalize(body, mat_pal, col, seed=1002, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.32), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.03, 0.80)),
        ("Head", "Body", (0.0, -0.04, 0.80), (0.0, -0.06, 1.15)),
        ("FlameCollarA", "Head", (0.058, -0.04, 1.12), (0.09, 0.04, 1.36)),
        ("FlameCollarB", "Head", (-0.058, -0.04, 1.12), (-0.09, 0.04, 1.36)),
        ("Tail", "Root", (0.0, 0.21, 0.36), (0.40, 0.42, 0.72)),
        ("FlameTail", "Tail", (0.40, 0.42, 0.71), (0.40, 0.42, 1.15)),
        ("Arm.L", "Body", (0.22, -0.02, 0.71), (0.25, -0.21, 0.56)),
        ("Arm.R", "Body", (-0.22, -0.02, 0.71), (-0.25, -0.21, 0.56)),
        ("Leg.L", "Root", (0.168, 0.0, 0.34), (0.176, -0.03, 0.03)),
        ("Leg.R", "Root", (-0.168, 0.0, 0.34), (-0.176, -0.03, 0.03)),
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
        "cream_line": "#d6be7a",
        "teal": "#0d9488",
        "teal_dk": "#115e59",
        "gold": "#fbbf24",
        "horn": "#fefce8",
        "claw": "#fefce8",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail1", "tail2", "flame_a", "flame_b", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.15, 1.07)
    head_r = (0.194, 0.196, 0.162)
    face_s = (1.16, 1.08)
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
        rim_width=0.010,
        protrude=0.005,
    )

    # Friendly plump golden dragon cranium: sculpted brow, wider friendly muzzle strictly below chin, ivory horn & sleek curved S-antennae
    _add_sculpted_brow(body, head_c, head_r, face_s, "amber", arch_z=0.018, ridge_r=0.032, fwd=0.022, dip=0.008, flare_x=1.00)
    _add_lower_snout(body, head_c, head_r, face_s, "amber", "cream", proj=0.078, width_s=0.94, depth_z=0.048, nostril_pal="orange_dk")
    body.tag = "head"
    body.cone((0.0, -0.22, 1.21), (0.0, -0.26, 1.32), 0.030, "horn", segs=7)
    for side in (1, -1):
        body.sphere((0.148 * side, -0.155, 1.015), 0.074, 0.072, 0.056, "amber", segs=8, rings=4)
        body.sphere((0.080 * side, -0.10, 1.215), 0.026, 0.026, 0.024, "amber", segs=7, rings=4)
        body.limb(
            [
                ((0.080 * side, -0.10, 1.215), 0.022, 0.022),
                ((0.118 * side, -0.04, 1.325), 0.016, 0.016),
                ((0.188 * side, -0.08, 1.430), 0.012, 0.012),
                ((0.275 * side, -0.18, 1.485), 0.009, 0.009),
                ((0.335 * side, -0.25, 1.455), 0.007, 0.007),
            ],
            "gold",
            segs=8,
            cap_start="amber",
            cap_end="gold",
            smooth_path=True,
        )
        body.sphere((0.338 * side, -0.254, 1.452), 0.013, 0.013, 0.013, "gold", segs=6, rings=4)

    # Smooth dragon neck-to-chest flow + broader pear hips & smooth strip-free integrated cream belly
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.24, 0.04, 0.318, 0.288, 0.292),
            (0.36, 0.03, 0.376, 0.342, 0.328),
            (0.48, 0.02, 0.372, 0.338, 0.322),
            (0.60, 0.01, 0.312, 0.282, 0.276),
            (0.71, -0.01, 0.242, 0.212, 0.222),
            (0.81, -0.04, 0.184, 0.160, 0.170),
        ],
        pf=0.88,
        pb=1.0,
    )

    def draco_torso_pal(k: int, i: int) -> str:
        if k <= 3 and i in (0, 1, 2, 14, 15):
            return "cream"
        if k >= 4 and i in (0, 1, 15):
            return "cream"
        return "orange" if i in (7, 8) else "amber"

    body.loft([torso_sec.ring(z, 16) for z in torso_sec.z], draco_torso_pal, cap_start="orange", cap_end="amber")

    _loft_curved_neck(
        body,
        [
            ((0.0, -0.04, 0.77), 0.186, 0.164),
            ((0.0, -0.08, 0.89), 0.160, 0.144),
            ((0.0, -0.13, 1.01), 0.140, 0.128),
        ],
        pal_front="cream",
        pal_back="amber",
        front_indices=(0, 1, 14, 15),
        segs=16,
        cap_start="amber",
        cap_end="amber",
    )

    # Organic wing-root-to-back shoulder blends + compact rounded Dragonite teal wings
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = "body"
        body.limb(
            [
                ((0.09 * side, 0.16, 0.74), 0.068, 0.060),
                ((0.16 * side, 0.16, 0.79), 0.052, 0.046),
            ],
            "amber",
            segs=8,
            cap_start="amber",
            cap_end="amber",
            smooth_path=False,
        )
        body.sphere((0.155 * side, 0.165, 0.79), 0.056, 0.054, 0.050, "amber", segs=8, rings=5)
        add_arched_dragon_wing(
            body,
            side,
            tag,
            shoulder=(0.15, 0.16, 0.79),
            elbow=(0.38, 0.24, 1.05),
            wrist=(0.59, 0.23, 1.02),
            tip=(0.69, 0.21, 0.82),
            trail_pts=[
                (0.14, 0.18, 0.59),
                (0.28, 0.22, 0.62),
                (0.41, 0.24, 0.60),
                (0.53, 0.23, 0.67),
                (0.63, 0.22, 0.67),
            ],
            pal_strut="amber",
            pal_mem="teal",
            pal_mem_back="teal_dk",
            pal_claw="horn",
            thick=0.018,
            spar_r=0.030,
            camber=0.030,
        )

    # Plump friendly arms with gentle natural forward-bent elbows & sculpted 3-claw hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.185 * side, -0.03, 0.73), 0.072, 0.070, 0.068, "amber", segs=8, rings=5)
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

    # Broader pear-hipped grounded bent dragon legs & arched 3-clawed feet at Z = 0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.188, 0.32, 0.16, 0.148, 0.106, 0.084, "amber", "amber", "claw", (0.164, 0.204, 0.076), 3)

    # Thick smooth sweeping golden-amber dragon tail curving visibly past flank
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.20, 0.31), 0.194, 0.194),
            ((0.12, 0.38, 0.27), 0.156, 0.156),
            ((0.26, 0.52, 0.26), 0.124, 0.124),
            ((0.37, 0.59, 0.29), 0.098, 0.098),
        ],
        "amber",
        segs=9,
        cap_start="orange",
        cap_end="amber",
        smooth_path=True,
    )
    body.tag = "tail2"
    body.tail(
        [
            ((0.36, 0.58, 0.28), 0.094, 0.094),
            ((0.46, 0.62, 0.35), 0.070, 0.070),
            ((0.50, 0.56, 0.44), 0.048, 0.048),
            ((0.47, 0.48, 0.52), 0.028, 0.028),
        ],
        "amber",
        segs=9,
        cap_start="amber",
        cap_end="orange",
        smooth_path=True,
    )
    body.sphere((0.47, 0.47, 0.53), 0.028, 0.028, 0.028, "amber", segs=8, rings=5)

    core.finalize(body, mat_pal, col, seed=1102, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.30), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.08, 0.88)),
        ("Head", "Body", (0.0, -0.14, 0.96), (0.0, -0.17, 1.24)),
        ("Wing.L", "Body", (0.15, 0.14, 0.74), (0.60, 0.28, 0.90)),
        ("Wing.R", "Body", (-0.15, 0.14, 0.74), (-0.60, 0.28, 0.90)),
        ("Tail1", "Root", (0.0, 0.20, 0.30), (0.37, 0.59, 0.29)),
        ("Tail2", "Tail1", (0.37, 0.59, 0.29), (0.47, 0.48, 0.52)),
        ("Arm.L", "Body", (0.19, -0.03, 0.73), (0.22, -0.22, 0.60)),
        ("Arm.R", "Body", (-0.19, -0.03, 0.73), (-0.22, -0.22, 0.60)),
        ("Leg.L", "Root", (0.175, 0.0, 0.31), (0.185, -0.03, 0.04)),
        ("Leg.R", "Root", (-0.175, 0.0, 0.31), (-0.185, -0.03, 0.04)),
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
        face_ortho=0.66,
    )


# ======================================================================================
# 12. OMNIJOE (Psychic) — ~1.69 m Mewtwojoe (#150): pale lavender & violet psychic legendary
# ======================================================================================
def build_omnijoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "lavender": "#eae4ef",
        "lavender_sh": "#d2c8dc",
        "violet": "#9e6eb2",
        "violet_dk": "#7f5294",
        "orchid": "#c89ee0",
        "orb_core": "#b472e0",
        "orb_glow": "#e0b4ff",
    }
    tags = ["root", "body", "head", "tail1", "tail2", "arm_l", "arm_r", "leg_l", "leg_r", "orb_core", "orb_ring1", "orb_ring2"]
    head_c = (0.0, -0.08, 1.31)
    head_r = (0.166, 0.176, 0.150)
    face_s = (1.16, 1.08)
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
        rim_width=0.010,
        protrude=0.005,
    )

    # Sleek sculpted feline-psychic cranium: crisp brow framing, clean chin & twin blunt horns
    _add_sculpted_brow(body, head_c, head_r, face_s, "lavender", arch_z=0.015, ridge_r=0.028, fwd=0.022, dip=0.015, flare_x=1.00)
    _add_lower_snout(body, head_c, head_r, face_s, "lavender", "lavender_sh", proj=0.026, width_s=0.66, depth_z=0.034)
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.096 * side, -0.02, 1.432), 0.054, 0.052, 0.050, "lavender", segs=8, rings=5)
        body.limb(
            [
                ((0.096 * side, -0.02, 1.432), 0.052, 0.048),
                ((0.120 * side, 0.008, 1.498), 0.038, 0.036),
                ((0.134 * side, 0.026, 1.552), 0.025, 0.024),
            ],
            "lavender",
            segs=8,
            cap_start="lavender_sh",
            cap_end="lavender",
            smooth_path=True,
        )
        body.sphere((0.136 * side, 0.028, 1.558), 0.025, 0.024, 0.023, "lavender_sh", segs=8, rings=4)

    # Clean curved occipital psychic breathing tube connecting back of head smoothly into upper spine
    body.tag = "body"
    body.sphere((0.0, 0.068, 1.30), 0.052, 0.052, 0.050, "lavender_sh", segs=8, rings=4)
    body.sphere((0.0, 0.062, 1.06), 0.058, 0.058, 0.050, "lavender_sh", segs=8, rings=4)
    body.limb(
        [
            ((0.0, 0.068, 1.30), 0.044, 0.044),
            ((0.0, 0.168, 1.25), 0.042, 0.042),
            ((0.0, 0.208, 1.17), 0.040, 0.040),
            ((0.0, 0.158, 1.10), 0.040, 0.040),
            ((0.0, 0.062, 1.06), 0.044, 0.044),
        ],
        "lavender_sh",
        segs=10,
        cap_start="lavender_sh",
        cap_end="lavender_sh",
        smooth_path=True,
    )

    # Slender feline-psychic chest tapering cleanly into narrow waist & rounded purple pelvis
    torso_sec = core.Sec(
        [
            (0.36, 0.03, 0.112, 0.104, 0.114),
            (0.43, 0.02, 0.178, 0.164, 0.172),
            (0.51, 0.01, 0.196, 0.184, 0.192),
            (0.60, 0.00, 0.152, 0.140, 0.150),
            (0.69, -0.01, 0.100, 0.092, 0.102),
            (0.77, -0.015, 0.086, 0.080, 0.088),
            (0.87, -0.02, 0.128, 0.112, 0.118),
            (0.97, -0.025, 0.182, 0.152, 0.158),
            (1.07, -0.025, 0.186, 0.154, 0.158),
            (1.15, -0.03, 0.152, 0.126, 0.136),
            (1.23, -0.05, 0.102, 0.092, 0.102),
        ],
        pf=0.90,
        pb=1.0,
    )

    def mewtwo_torso_pal(k: int, i: int) -> str:
        if k <= 2:
            return "violet"
        if k == 3:
            return "violet" if i in (0, 1, 2, 3, 13, 14, 15) else "lavender"
        if k >= 7 and i in (7, 8):
            return "lavender_sh"
        return "lavender"

    body.loft([torso_sec.ring(z, 16) for z in torso_sec.z], mewtwo_torso_pal, cap_start="violet_dk", cap_end="lavender")
    # Sleek integrated pectoral ridge & neck-to-shoulder collarbone bridge + sacral pelvis-to-tail junction
    body.sphere((0.0, -0.064, 1.035), 0.150, 0.108, 0.086, "lavender", segs=12, rings=6)
    body.sphere((0.0, 0.075, 0.47), 0.172, 0.172, 0.156, "violet", segs=12, rings=6)

    # Sculpted agile arms with fuller rounded shoulder deltoids & articulated 3-digit hands
    body.tag = "arm_l"
    body.sphere((0.205, -0.02, 1.07), 0.086, 0.082, 0.078, "lavender", segs=10, rings=5)
    body.limb(
        [
            ((0.205, -0.02, 1.07), 0.068, 0.066),
            ((0.31, -0.09, 0.94), 0.046, 0.046),
            ((0.33, -0.24, 1.00), 0.042, 0.040),
        ],
        "lavender",
        segs=8,
        cap_start="lavender_sh",
        cap_end="lavender",
        smooth_path=False,
    )
    body.sphere((0.33, -0.245, 1.00), 0.038, 0.038, 0.036, "lavender", segs=8, rings=4)
    for dx, dz in ((-0.026, 0.022), (0.0, 0.032), (0.026, 0.022)):
        body.limb(
            [((0.33 + dx * 0.7, -0.245, 1.00 + dz * 0.4), 0.015, 0.015), ((0.33 + dx, -0.285, 1.00 + dz), 0.013, 0.013)],
            "lavender",
            segs=6,
            cap_end="lavender",
            smooth_path=False,
        )
        body.sphere((0.33 + dx, -0.292, 1.002 + dz), 0.016, 0.016, 0.016, "lavender_sh", segs=6, rings=4)

    body.tag = "arm_r"
    body.sphere((-0.205, -0.02, 1.07), 0.086, 0.082, 0.078, "lavender", segs=10, rings=5)
    body.limb(
        [
            ((-0.205, -0.02, 1.07), 0.068, 0.066),
            ((-0.29, -0.07, 0.91), 0.046, 0.046),
            ((-0.24, -0.20, 0.86), 0.040, 0.040),
        ],
        "lavender",
        segs=8,
        cap_start="lavender_sh",
        cap_end="lavender",
        smooth_path=False,
    )
    body.sphere((-0.24, -0.205, 0.855), 0.036, 0.036, 0.034, "lavender", segs=8, rings=4)
    for dx, dy in ((-0.024, 0.01), (0.0, -0.01), (0.024, 0.01)):
        body.limb(
            [((-0.24 + dx * 0.7, -0.205, 0.85), 0.014, 0.014), ((-0.235 + dx, -0.245 + dy, 0.815), 0.012, 0.012)],
            "lavender",
            segs=6,
            cap_end="lavender",
            smooth_path=False,
        )
        body.sphere((-0.235 + dx, -0.250 + dy, 0.810), 0.015, 0.015, 0.015, "lavender_sh", segs=6, rings=4)

    # Dramatic muscular purple-and-white thighs tapering sharply into slender calves & 3-toed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.125 * side, 0.010, 0.51), 0.142, 0.156, 0.148, "violet", segs=12, rings=6)
        body.sphere((0.175 * side, -0.015, 0.42), 0.158, 0.168, 0.155, "lavender", segs=12, rings=6)
        body.limb(
            [
                ((0.122 * side, 0.010, 0.52), 0.136, 0.152),
                ((0.184 * side, -0.018, 0.43), 0.162, 0.176),
                ((0.198 * side, -0.042, 0.32), 0.134, 0.144),
                ((0.156 * side, -0.028, 0.20), 0.048, 0.052),
                ((0.146 * side, 0.022, 0.095), 0.036, 0.040),
                ((0.146 * side, -0.040, 0.055), 0.046, 0.052),
            ],
            "lavender",
            segs=12,
            cap_start="violet",
            cap_end="lavender",
            smooth_path=True,
        )
        _add_arched_paw(
            body,
            0.146 * side,
            -0.052,
            0.0,
            0.106,
            0.158,
            0.052,
            "lavender_sh",
            pal_claw=None,
            claw_count=3,
            toe_pal="lavender",
        )

    # Thicker sweeping 3D purple tail flowing organically from sacral pelvis junction
    body.tag = "tail1"
    body.limb(
        [
            ((0.0, 0.08, 0.47), 0.172, 0.168),
            ((0.04, 0.20, 0.41), 0.152, 0.150),
            ((0.10, 0.32, 0.35), 0.134, 0.132),
            ((0.17, 0.43, 0.30), 0.116, 0.116),
            ((0.23, 0.52, 0.30), 0.102, 0.102),
        ],
        "violet",
        segs=10,
        cap_start="violet_dk",
        cap_end="violet",
        up_hint=Vector((1, 0, 0)),
        smooth_path=False,
    )
    body.tag = "tail2"
    body.sphere((0.23, 0.52, 0.30), 0.104, 0.104, 0.104, "violet", segs=10, rings=6)
    body.limb(
        [
            ((0.23, 0.52, 0.30), 0.098, 0.098),
            ((0.31, 0.59, 0.36), 0.090, 0.090),
            ((0.38, 0.64, 0.46), 0.082, 0.082),
            ((0.43, 0.66, 0.59), 0.078, 0.078),
            ((0.46, 0.64, 0.73), 0.078, 0.078),
            ((0.45, 0.60, 0.87), 0.088, 0.088),
            ((0.42, 0.56, 0.99), 0.102, 0.102),
        ],
        "violet",
        segs=10,
        cap_start="violet",
        cap_end="orchid",
        up_hint=Vector((1, 0, 0)),
        smooth_path=False,
    )
    body.sphere((0.41, 0.55, 1.02), 0.112, 0.112, 0.124, "violet", segs=10, rings=6)

    core.finalize(body, mat_pal, col, seed=1202, jitter=0.022, shade_min=0.76)

    # Luminous glowing psychic energy orb split into pulsing core + 2 counter-rotating rings
    orb_part = core.Part("Omnijoe_Orb")
    orb_part.mat_kind = "emissive"
    orb_part.tag = "orb_core"
    orb_part.sphere((0.33, -0.365, 1.080), 0.084, 0.084, 0.084, "orb_core", segs=10, rings=6)
    orb_part.tag = "orb_ring1"
    add_faceted_ring(orb_part, (0.33, -0.365, 1.080), (0.55, 0.45, 0.0), 0.118, 0.012, "orb_glow", segs=14, tube_segs=4)
    orb_part.tag = "orb_ring2"
    add_faceted_ring(orb_part, (0.33, -0.365, 1.080), (-0.45, -0.55, 0.35), 0.138, 0.010, "orchid", segs=14, tube_segs=4)
    core.finalize(orb_part, mat_pal, col, seed=1203, jitter=0.018, shade_min=0.76)

    bones = [
        ("Root", None, (0.0, 0.0, 0.44), (0.0, 0.0, 0.68)),
        ("Body", "Root", (0.0, 0.0, 0.68), (0.0, -0.02, 1.18)),
        ("Head", "Body", (0.0, -0.03, 1.18), (0.0, -0.05, 1.50)),
        ("Tail1", "Root", (0.0, 0.14, 0.48), (0.23, 0.52, 0.30)),
        ("Tail2", "Tail1", (0.23, 0.52, 0.30), (0.42, 0.56, 0.99)),
        ("Arm.L", "Body", (0.20, -0.02, 1.07), (0.33, -0.24, 1.00)),
        ("OrbCore", "Arm.L", (0.33, -0.365, 1.080), (0.33, -0.365, 1.210)),
        ("OrbRing1", "Arm.L", (0.33, -0.365, 1.080), (0.33, -0.365, 1.210)),
        ("OrbRing2", "Arm.L", (0.33, -0.365, 1.080), (0.33, -0.365, 1.210)),
        ("Arm.R", "Body", (-0.20, -0.02, 1.07), (-0.24, -0.20, 0.86)),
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
        target_z=0.86,
        ortho_scale=2.05,
        face_target=head_c,
        face_ortho=0.66,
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
    head_c = (0.0, -0.45, 0.44)
    head_r = (0.180, 0.190, 0.148)
    face_s = (1.16, 1.08)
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
        protrude=0.005,
    )

    # Sculpted Nidorino cranium: angular brow framing sharp nasal horn, lower snout & cheek tusks below chin, ridged ears
    _add_sculpted_brow(body, head_c, head_r, face_s, "nido", arch_z=0.018, ridge_r=0.028, fwd=0.024, dip=0.012, flare_x=0.98)
    _add_lower_snout(body, head_c, head_r, face_s, "nido", "nido_hi", proj=0.082, width_s=0.68, depth_z=0.042)
    body.tag = "head"
    body.cone((0.0, -0.52, 0.555), (0.0, -0.59, 0.605), 0.048, "horn_dk", segs=6, r_tip=0.038)
    body.cone((0.0, -0.570, 0.595), (0.0, -0.825, 0.785), 0.042, "horn", segs=6)
    for side in (1, -1):
        body.cone((0.145 * side, -0.42, 0.39), (0.232 * side, -0.35, 0.42), 0.044, "nido", segs=5)
        body.sphere((0.116 * side, -0.35, 0.542), 0.054, 0.052, 0.048, "nido", segs=8, rings=5)
        ear_pts = [
            Vector((0.100 * side, -0.35, 0.54)),
            Vector((0.280 * side, -0.24, 0.63)),
            Vector((0.425 * side, -0.08, 0.76)),
            Vector((0.375 * side, -0.05, 0.79)),
            Vector((0.435 * side, -0.01, 0.86)),
            Vector((0.285 * side, -0.08, 0.82)),
            Vector((0.165 * side, -0.18, 0.73)),
        ]
        body.bevel_plate(ear_pts, Vector((0.010 * side, 0.038, -0.010)), "nido", "nido_dk", pal_rim="nido_dk", bevel=0.18)
        ear_mid = sum(ear_pts, Vector()) / len(ear_pts)
        in_pts = [p.lerp(ear_mid, 0.25) + Vector((0.0, -0.012, 0.0)) for p in ear_pts]
        body.bevel_plate(in_pts, Vector((0.0, 0.022, 0.0)), "ear_in", "nido_dk", pal_rim="nido", bevel=0.16)
        body.limb(
            [
                ((0.165 * side, -0.27, 0.61), 0.014, 0.010),
                ((0.255 * side, -0.19, 0.69), 0.012, 0.009),
                ((0.335 * side, -0.10, 0.78), 0.008, 0.006),
            ],
            "ear_in",
            segs=5,
            cap_end="ear_in",
            smooth_path=False,
        )
    body.cone((0.0, -0.36, 0.55), (0.0, -0.24, 0.72), 0.048, "nido_dk", segs=6)

    # TRUE HORIZONTAL QUADRUPED (length > height): elongated curved shoulders, ribcage & haunches along Y
    body.tag = "body"
    horiz_stations = [
        ((0.0, -0.34, 0.37), 0.175, 0.150),
        ((0.0, -0.18, 0.39), 0.250, 0.214),
        ((0.0, 0.00, 0.38), 0.268, 0.222),
        ((0.0, 0.18, 0.37), 0.252, 0.208),
        ((0.0, 0.34, 0.35), 0.215, 0.185),
        ((0.0, 0.46, 0.32), 0.138, 0.128),
    ]
    u_x = Vector((1.0, 0.0, 0.0))
    v_z = Vector((0.0, 0.0, 1.0))
    horiz_rings = []
    for pos, rx, rz in horiz_stations:
        p = Vector(pos)
        horiz_rings.append(
            [p + u_x * (rx * math.cos(-math.pi * 0.5 + 2.0 * math.pi * i / 14)) + v_z * (rz * math.sin(-math.pi * 0.5 + 2.0 * math.pi * i / 14)) for i in range(14)]
        )
    body.loft(
        horiz_rings,
        lambda _k, i: "nido_hi" if i in (0, 1, 2, 12, 13) else ("nido_dk" if i in (6, 7, 8) else "nido"),
        cap_start="nido",
        cap_end="nido_dk",
    )
    # Muscular shoulder/haunch caps & bold jagged dorsal poison spines along horizontal back
    for side in (1, -1):
        body.sphere((0.205 * side, -0.20, 0.35), 0.148, 0.156, 0.138, "nido", segs=8, rings=4)
        body.sphere((0.205 * side, 0.28, 0.34), 0.148, 0.156, 0.138, "nido", segs=8, rings=4)
    for base, tip, r, pkey in (
        ((0.0, -0.24, 0.54), (0.0, -0.10, 0.84), 0.070, "nido_dk"),
        ((0.0, -0.07, 0.56), (0.0, 0.09, 0.87), 0.074, "nido_hi"),
        ((0.0, 0.10, 0.55), (0.0, 0.26, 0.84), 0.068, "nido_dk"),
        ((0.0, 0.25, 0.52), (0.0, 0.41, 0.76), 0.060, "nido_hi"),
        ((0.0, 0.37, 0.47), (0.0, 0.52, 0.66), 0.050, "nido_dk"),
        ((0.0, 0.45, 0.40), (0.0, 0.60, 0.54), 0.038, "nido_hi"),
    ):
        body.cone(base, tip, r, pkey, segs=6)
    for ox, oy, oz, rx, ry, rz in (
        (0.24, -0.04, 0.38, 0.056, 0.066, 0.044),
        (-0.24, 0.04, 0.38, 0.056, 0.066, 0.044),
        (0.23, 0.22, 0.36, 0.054, 0.064, 0.042),
        (-0.23, 0.26, 0.35, 0.052, 0.062, 0.042),
        (0.20, -0.20, 0.38, 0.048, 0.056, 0.038),
        (-0.20, -0.18, 0.38, 0.048, 0.056, 0.038),
    ):
        body.sphere((ox, oy, oz), rx, ry, rz, "nido_dk", segs=8, rings=4)

    # Short stubby tail
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.44, 0.33), 0.070, 0.070),
            ((0.0, 0.56, 0.35), 0.045, 0.045),
            ((0.0, 0.66, 0.39), 0.012, 0.012),
        ],
        "nido_dk",
        segs=8,
        cap_start="nido",
        cap_end="nido_dk",
        smooth_path=False,
    )

    # Four sturdier wide-set quadruped legs grounded cleanly at Z=0 with sculpted arched paws & 3 ivory claws
    for tag, lx, ly in (("leg_fl", 0.235, -0.21), ("leg_fr", -0.235, -0.21), ("leg_bl", 0.235, 0.29), ("leg_br", -0.235, 0.29)):
        add_quad_leg(body, tag, lx, ly, 0.33, 0.112, 0.092, "nido_dk", "horn")

    core.finalize(body, mat_pal, col, seed=1302, jitter=0.030, shade_min=0.72)

    _min_z = min(v.co.z for o in col.objects if o.type == "MESH" for v in o.data.vertices)
    _dz = max(0.0, -_min_z + 0.002)
    if _dz > 0.0:
        for o in col.objects:
            if o.type == "MESH":
                for v in o.data.vertices:
                    v.co.z += _dz

    bones = [
        ("Root", None, (0.0, 0.06, 0.28 + _dz), (0.0, 0.06, 0.44 + _dz)),
        ("Body", "Root", (0.0, 0.06, 0.36 + _dz), (0.0, -0.24, 0.40 + _dz)),
        ("Head", "Body", (0.0, -0.32, 0.41 + _dz), (0.0, -0.46, 0.56 + _dz)),
        ("Tail", "Body", (0.0, 0.44, 0.33 + _dz), (0.0, 0.66, 0.39 + _dz)),
        ("LegFL", "Root", (0.235, -0.21, 0.31 + _dz), (0.235, -0.21, 0.02 + _dz)),
        ("LegFR", "Root", (-0.235, -0.21, 0.31 + _dz), (-0.235, -0.21, 0.02 + _dz)),
        ("LegBL", "Root", (0.235, 0.29, 0.31 + _dz), (0.235, 0.29, 0.02 + _dz)),
        ("LegBR", "Root", (-0.235, 0.29, 0.31 + _dz), (-0.235, 0.29, 0.02 + _dz)),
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
        target_z=0.45,
        ortho_scale=1.64,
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
