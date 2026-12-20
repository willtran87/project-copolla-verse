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
    eff_proj = proj * 0.45
    z_top = cz - sz * 0.92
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
    head_c = (0.0, -0.29, 1.32)
    head_r = (0.182, 0.200, 0.152)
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

    # Sculpted horned dragon brow, cheek flanks, lower snout strictly below chin & deeply rooted twin swept back-horns
    _add_sculpted_brow(body, head_c, head_r, face_s, "crimson", arch_z=0.024, ridge_r=0.036, fwd=0.032, dip=0.016, flare_x=1.02)
    _add_lower_snout(body, head_c, head_r, face_s, "crimson", "cream", proj=0.088, width_s=0.70, depth_z=0.042, nostril_pal="orange_dk")
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.122 * side, -0.23, 1.27), 0.064, 0.070, 0.052, "crimson", segs=8, rings=5)
        body.sphere((0.082 * side, -0.19, 1.415), 0.056, 0.056, 0.050, "crimson", segs=8, rings=5)
        body.limb(
            [
                ((0.082 * side, -0.19, 1.415), 0.048, 0.044),
                ((0.118 * side, -0.05, 1.475), 0.034, 0.030),
                ((0.145 * side, 0.08, 1.505), 0.014, 0.012),
            ],
            "crimson",
            segs=8,
            cap_start="crimson",
            cap_end="orange",
            smooth_path=True,
        )

    # Sleeker muscular pear-shaped draconic belly + taller prouder S-curved dragon neck transition
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.28, 0.04, 0.308, 0.280, 0.278),
            (0.42, 0.03, 0.360, 0.324, 0.314),
            (0.56, 0.01, 0.312, 0.278, 0.274),
            (0.70, -0.02, 0.252, 0.224, 0.228),
            (0.83, -0.05, 0.198, 0.176, 0.182),
        ],
        pf=0.84,
        pb=1.0,
    )
    rings = [torso_sec.ring(z, 14) for z in torso_sec.z]

    def blazo_torso_pal(k: int, i: int) -> str:
        if k <= 2 and i in (0, 1, 12, 13):
            return "cream"
        if k >= 3 and i in (0, 13):
            return "cream"
        return "orange_dk" if i in (6, 7) else "crimson"

    body.loft(rings, blazo_torso_pal, cap_start="orange_dk", cap_end="crimson")
    _loft_curved_neck(
        body,
        [
            ((0.0, -0.04, 0.79), 0.184, 0.168),
            ((0.0, -0.10, 0.94), 0.142, 0.132),
            ((0.0, -0.17, 1.10), 0.118, 0.112),
            ((0.0, -0.24, 1.25), 0.108, 0.104),
        ],
        pal_front="cream",
        pal_back="crimson",
        front_indices=(0, 13),
        segs=14,
        cap_start="crimson",
        cap_end="crimson",
    )

    # Organic wing-root-to-back shoulder blends + wider sweeping dramatic teal-membrane Charizard wings
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = "body"
        body.limb(
            [
                ((0.08 * side, 0.13, 0.79), 0.082, 0.074),
                ((0.14 * side, 0.13, 0.86), 0.070, 0.064),
            ],
            "crimson",
            segs=8,
            cap_start="crimson",
            cap_end="crimson",
            smooth_path=False,
        )
        body.sphere((0.14 * side, 0.13, 0.86), 0.074, 0.070, 0.066, "crimson", segs=8, rings=5)
        add_arched_dragon_wing(
            body,
            side,
            tag,
            shoulder=(0.14, 0.13, 0.86),
            elbow=(0.50, 0.16, 1.52),
            wrist=(0.96, 0.10, 1.38),
            tip=(1.28, 0.02, 0.92),
            trail_pts=[
                (0.18, 0.18, 0.58),
                (0.46, 0.22, 0.72),
                (0.74, 0.22, 0.64),
                (1.00, 0.16, 0.74),
                (1.20, 0.08, 0.66),
            ],
            pal_strut="crimson",
            pal_mem="wing_mem",
            pal_mem_back="wing_mem_dk",
            pal_claw="horn",
            thick=0.022,
            spar_r=0.046,
            camber=0.062,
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
            ((0.0, 0.20, 0.36), 0.188, 0.188),
            ((0.13, 0.41, 0.31), 0.152, 0.152),
            ((0.30, 0.58, 0.32), 0.120, 0.120),
            ((0.43, 0.67, 0.39), 0.096, 0.096),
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
            ((0.42, 0.66, 0.39), 0.094, 0.094),
            ((0.55, 0.63, 0.52), 0.072, 0.072),
            ((0.59, 0.51, 0.69), 0.054, 0.054),
            ((0.55, 0.39, 0.85), 0.042, 0.042),
        ],
        "orange",
        segs=9,
        cap_start="crimson",
        cap_end="flame_out",
        smooth_path=True,
    )
    _add_layered_flame(body, Vector((0.55, 0.39, 0.84)), height=0.58, radius=0.215, pal_out="flame_out", pal_in="flame_in", tag_core="flame_a", tag_outer="flame_b")
    for side_f, dy_f, dz_f in ((1, 0.03, 0.07), (-1, 0.03, 0.10), (0, -0.05, 0.14)):
        body.tag = "flame_b"
        _add_curved_blade(
            body,
            Vector((0.55 + 0.045 * side_f, 0.39 + dy_f * 0.4, 0.89)),
            Vector((0.55 + 0.13 * side_f, 0.41 + dy_f, 1.07 + dz_f)),
            Vector((0.55 + 0.09 * side_f, 0.39 + dy_f * 0.5, 1.28 + dz_f)),
            0.116,
            0.092,
            0.028,
            "flame_out",
            "flame_in",
            up_hint=Vector((0, -1, 0)),
        )

    core.finalize(body, mat_pal, col, seed=102, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.54)),
        ("Body", "Root", (0.0, 0.0, 0.54), (0.0, -0.10, 1.08)),
        ("Head", "Body", (0.0, -0.22, 1.22), (0.0, -0.27, 1.46)),
        ("Wing.L", "Body", (0.14, 0.13, 0.86), (1.16, 0.32, 1.44)),
        ("Wing.R", "Body", (-0.14, 0.13, 0.86), (-1.16, 0.32, 1.44)),
        ("Tail1", "Root", (0.0, 0.20, 0.36), (0.43, 0.67, 0.39)),
        ("Tail2", "Tail1", (0.43, 0.67, 0.39), (0.55, 0.39, 0.85)),
        ("FlameA", "Tail2", (0.55, 0.39, 0.84), (0.55, 0.39, 1.30)),
        ("FlameB", "Tail2", (0.55, 0.39, 0.84), (0.55, 0.39, 1.30)),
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
        "lotus": "#d83e48",
        "lotus_hi": "#ef676e",
        "lotus_spot": "#f7ebd2",
        "gold": "#ffd236",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "bulb", "vine_l", "vine_r", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.43, 0.44)
    head_r = (0.236, 0.184, 0.152)
    face_s = (1.10, 1.04)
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
        segs=12,
        rings=7,
    )

    # Wide fierce toad head cleanly framing Joe's face, with compact rounded toad ears
    body.tag = "head"
    for side in (1, -1):
        # Crisp faceted brow ridges cleanly above Joe's eyes
        body.limb(
            [
                ((0.0, -0.585, 0.525), 0.020, 0.018),
                ((0.105 * side, -0.545, 0.542), 0.024, 0.022),
                ((0.185 * side, -0.465, 0.522), 0.022, 0.020),
                ((0.195 * side, -0.375, 0.485), 0.018, 0.018),
            ],
            "teal",
            segs=5,
            cap_start="teal",
            cap_end="teal",
            smooth_path=False,
        )
        body.sphere((0.168 * side, -0.37, 0.395), 0.070, 0.066, 0.054, "teal", segs=8, rings=4)
        body.sphere((0.148 * side, -0.35, 0.502), 0.056, 0.052, 0.046, "teal", segs=8, rings=4)
        ear_pts = [
            Vector((0.112 * side, -0.37, 0.495)),
            Vector((0.198 * side, -0.32, 0.608)),
            Vector((0.214 * side, -0.31, 0.485)),
        ]
        body.bevel_plate(ear_pts, Vector((0.0, 0.046, -0.010)), "teal", "teal_dk", pal_rim="teal_dk", bevel=0.14)
        ear_mid = sum(ear_pts, Vector()) / 3.0
        in_pts = [p.lerp(ear_mid, 0.34) + Vector((0.0, -0.008, 0.0)) for p in ear_pts]
        body.bevel_plate(in_pts, Vector((0.0, 0.018, -0.004)), "ear_in", "teal_dk", pal_rim="teal", bevel=0.08)
    # Clean faceted wide lower toad jaw below Joe's chin (integrated seamlessly into head)
    jaw_rings = [
        core.ellipse_ring(0.0, -0.43, 0.312, 0.200, 0.050, 10),
        core.ellipse_ring(0.0, -0.49, 0.306, 0.178, 0.044, 10),
        core.ellipse_ring(0.0, -0.54, 0.300, 0.138, 0.036, 10),
    ]
    body.loft(jaw_rings, lambda _k, i: "teal_hi" if i in (0, 1, 8, 9) else "teal", closed=True, cap_start="teal_hi", cap_end="teal")

    # Broad sturdy faceted blue-green toad torso with darker teal spots/patches
    body.tag = "body"
    body.sphere((0.0, -0.25, 0.41), 0.285, 0.212, 0.166, "teal", segs=12, rings=6)
    torso_sec = core.Sec(
        [
            (0.18, 0.10, 0.35, 0.40, 0.40),
            (0.26, 0.09, 0.44, 0.47, 0.46),
            (0.35, 0.08, 0.47, 0.50, 0.49),
            (0.44, 0.08, 0.45, 0.48, 0.47),
            (0.53, 0.09, 0.40, 0.43, 0.42),
            (0.61, 0.11, 0.32, 0.35, 0.35),
        ],
        pf=0.90,
        pb=0.96,
    )
    body.loft(
        [torso_sec.ring(z, 16) for z in torso_sec.z],
        lambda k, i: "teal_hi" if (k <= 3 and i in (0, 1, 14, 15)) else ("teal_dk" if i in (7, 8) else "teal"),
        closed=True,
        cap_start="teal_dk",
        cap_end="teal",
    )
    for side in (1, -1):
        for ox, oy, oz, rx, ry, rz in (
            (0.39, 0.05, 0.42, 0.074, 0.088, 0.058),
            (0.30, 0.38, 0.39, 0.066, 0.074, 0.052),
            (0.24, -0.13, 0.42, 0.056, 0.064, 0.046),
        ):
            body.sphere((ox * side, oy, oz), rx, ry, rz, "spot", segs=7, rings=4)

    # Stout tree-trunk palm stem rising solidly from back
    body.tag = "bulb"
    trunk_sec = core.Sec(
        [
            (0.47, 0.13, 0.305, 0.305, 0.305),
            (0.55, 0.13, 0.270, 0.270, 0.270),
            (0.63, 0.13, 0.246, 0.246, 0.246),
            (0.72, 0.13, 0.214, 0.214, 0.214),
        ]
    )
    body.loft(
        [trunk_sec.ring(z, 12) for z in trunk_sec.z],
        lambda k, _i: "trunk_ring" if k == 1 else "trunk_bark",
        closed=True,
        cap_start="trunk_ring",
        cap_end="trunk_bark",
    )
    for rz, r_ring in ((0.55, 0.278), (0.64, 0.252)):
        add_faceted_ring(body, (0.0, 0.13, rz), (math.pi * 0.5, 0.0, 0.0), r_ring, 0.026, "trunk_ring", segs=12, tube_segs=4)

    # 5 wide arched ribbed green palm fronds (front pair arched higher & clear of Joe's face)
    for i, a_deg in enumerate((34, 106, 180, 254, 326)):
        a = math.radians(a_deg)
        ca, sa = math.cos(a), math.sin(a)
        is_front = sa < -0.20
        b_pt = Vector((ca * 0.16, 0.13 + sa * 0.16, 0.62))
        m_pt = Vector((ca * (0.56 if is_front else 0.62), 0.13 + sa * (0.46 if is_front else 0.58), 0.82 if is_front else 0.75))
        t_pt = Vector((ca * (0.86 if is_front else 1.00), 0.13 + sa * (0.64 if is_front else 0.90), 0.64 if is_front else 0.47))
        add_cupped_petal(
            body,
            b_pt,
            m_pt,
            t_pt,
            0.38,
            0.58,
            0.052,
            "leaf_hi" if i % 2 == 0 else "leaf",
            "leaf",
        )
        body.limb(
            [
                (b_pt + Vector((0, 0, 0.020)), 0.022, 0.018),
                (m_pt + Vector((0, 0, 0.022)), 0.016, 0.012),
                (t_pt + Vector((0, 0, 0.012)), 0.008, 0.006),
            ],
            "leaf_hi",
            segs=4,
            cap_end="leaf_hi",
            smooth_path=False,
        )

    # Bold sculpted 6-petal coral-red Rafflesia blossom with crisp faceted cream raised warts & yellow stamen center
    for i in range(6):
        a = math.radians(i * 60 + 30)
        ca, sa = math.cos(a), math.sin(a)
        b_pt = Vector((ca * 0.14, 0.13 + sa * 0.14, 0.71))
        m_pt = Vector((ca * 0.46, 0.13 + sa * 0.46, 0.89))
        t_pt = Vector((ca * 0.71, 0.13 + sa * 0.71, 0.84))
        add_cupped_petal(body, b_pt, m_pt, t_pt, 0.38, 0.62, 0.076, "lotus", "lotus_hi", spot_pal=None)
        ctrl = m_pt * 2.0 - (b_pt + t_pt) * 0.5
        tan = (t_pt - b_pt).normalized()
        u_ax, v_ax = core.ortho_frame(tan, Vector((0, 0, 1)))
        for frac, u_off, r_sp in ((0.44, 0.0, 0.044), (0.68, 0.24, 0.030), (0.64, -0.22, 0.028)):
            p_sp = b_pt * ((1.0 - frac) ** 2) + ctrl * (2.0 * (1.0 - frac) * frac) + t_pt * (frac * frac)
            sp_c = p_sp + u_ax * (0.62 * u_off) + v_ax * (0.076 * 0.34)
            body.octa(sp_c, r_sp, r_sp, r_sp * 0.46, "lotus_spot")

    # Crisp faceted golden Rafflesia central pistil column & flared crown rim
    stamen_sec = core.Sec(
        [
            (0.71, 0.13, 0.145, 0.145, 0.145),
            (0.84, 0.13, 0.170, 0.170, 0.170),
            (0.95, 0.13, 0.210, 0.210, 0.210),
            (1.01, 0.13, 0.175, 0.175, 0.175),
            (1.03, 0.13, 0.095, 0.095, 0.095),
        ]
    )
    body.loft(
        [stamen_sec.ring(z, 12) for z in stamen_sec.z],
        "gold",
        closed=True,
        cap_start="gold",
        cap_end="gold",
    )

    # Compact vine-whip buds flanking trunk (cleanly seated & animated)
    for side, tag in ((1, "vine_l"), (-1, "vine_r")):
        body.tag = tag
        body.limb(
            [
                ((0.20 * side, 0.07, 0.58), 0.028, 0.028),
                ((0.31 * side, 0.00, 0.65), 0.024, 0.024),
                ((0.40 * side, -0.13, 0.75), 0.018, 0.018),
            ],
            "leaf",
            segs=5,
            cap_start="leaf",
            cap_end="leaf_hi",
            smooth_path=False,
        )
        body.cone(
            Vector((0.40 * side, -0.13, 0.75)),
            Vector((0.33 * side, -0.27, 0.84)),
            0.046,
            "leaf_hi",
            segs=5,
            r_tip=0.006,
        )

    # 4 thick clawed legs firmly seated into body sockets
    for tag, lx, ly, tz, rt, rb in (
        ("leg_fl", 0.275, -0.18, 0.34, 0.138, 0.122),
        ("leg_fr", -0.275, -0.18, 0.34, 0.138, 0.122),
        ("leg_bl", 0.445, 0.34, 0.26, 0.120, 0.112),
        ("leg_br", -0.445, 0.34, 0.26, 0.120, 0.112),
    ):
        body.tag = tag
        is_front = ly < 0.06
        body.sphere((lx * 0.86, ly, tz), rt * 1.12, rt * 1.16, rt * 1.06, "teal_dk", segs=8, rings=4)
        if is_front:
            l_pts = [
                ((lx * 0.90, ly, tz), rt * 1.06, rt * 1.14),
                ((lx * 1.02, ly + 0.040, tz * 0.58), rt * 0.86, rt * 0.92),
                ((lx * 1.01, ly + 0.008, tz * 0.25), rb * 1.06, rb * 1.10),
                ((lx, ly - 0.010, 0.032), rb * 0.94, rb * 1.04),
            ]
        else:
            l_pts = [
                ((lx * 0.90, ly, tz), rt * 1.14, rt * 1.24),
                ((lx * 1.03, ly - 0.046, tz * 0.62), rt * 0.90, rt * 0.96),
                ((lx * 1.02, ly + 0.036, tz * 0.28), rb * 1.04, rb * 1.10),
                ((lx, ly - 0.010, 0.032), rb * 0.94, rb * 1.04),
            ]
        body.limb(l_pts, "teal_dk", segs=8, cap_start="teal_dk", cap_end="teal_dk", smooth_path=False)
        px, py = lx, ly - 0.042
        pw, pl, ph = max(0.088, rb * 1.50), max(0.118, rb * 1.90), 0.048
        body.loft(
            [
                core.ellipse_ring(px, py, 0.0, pw * 0.72, pl * 0.70, 8),
                core.ellipse_ring(px, py - pl * 0.06, ph * 0.48, pw * 0.68, pl * 0.66, 8),
                core.ellipse_ring(px, py - pl * 0.02, ph * 0.96, pw * 0.44, pl * 0.44, 8),
            ],
            "teal_dk",
            closed=True,
            cap_start="teal_dk",
            cap_end="teal_dk",
        )
        for ci in range(3):
            ox = (ci - 1) * pw * 0.34
            cb = Vector((px + ox, py - pl * 0.50, 0.022))
            ct = Vector((px + ox * 1.06, py - pl * 0.50 - 0.044, 0.008))
            body.cone(cb, ct, 0.015, "claw", segs=5)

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
        ("Bulb", "Body", (0.0, 0.14, 0.58 + _dz), (0.0, 0.14, 1.14 + _dz)),
        ("Vine.L", "Bulb", (0.21, 0.06, 0.58 + _dz), (0.40, -0.24, 0.82 + _dz)),
        ("Vine.R", "Bulb", (-0.21, 0.06, 0.58 + _dz), (-0.40, -0.24, 0.82 + _dz)),
        ("LegFL", "Root", (0.275, -0.18, 0.30 + _dz), (0.275, -0.18, 0.02 + _dz)),
        ("LegFR", "Root", (-0.275, -0.18, 0.30 + _dz), (-0.275, -0.18, 0.02 + _dz)),
        ("LegBL", "Root", (0.445, 0.34, 0.23 + _dz), (0.445, 0.34, 0.02 + _dz)),
        ("LegBR", "Root", (-0.445, 0.34, 0.23 + _dz), (-0.445, 0.34, 0.02 + _dz)),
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

    # Wide stout tortoise head with sculpted brow, cream lower jaw below chin & sharper swept ears rooted deeply
    _add_sculpted_brow(body, head_c, head_r, face_s, "navy_body", arch_z=0.018, ridge_r=0.032, fwd=0.025, dip=0.012, flare_x=0.98)
    _add_lower_snout(body, head_c, head_r, face_s, "navy_body", "plastron", proj=0.074, width_s=0.76, depth_z=0.044)
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.122 * side, -0.13, 0.850), 0.056, 0.056, 0.046, "navy_body", segs=8, rings=4)
        ear_pts = [
            Vector((0.095 * side, -0.13, 0.910)),
            Vector((0.115 * side, -0.075, 1.035)),
            Vector((0.295 * side, 0.015, 1.155)),
        ]
        body.bevel_plate(ear_pts, Vector((0.0, 0.044, -0.014)), "navy_body", "ear_dk", pal_rim="navy_body", bevel=0.20)
        ear_mid = sum(ear_pts, Vector()) / 3.0
        in_pts = [p.lerp(ear_mid, 0.30) + Vector((0.0, -0.008, 0.0)) for p in ear_pts]
        body.bevel_plate(in_pts, Vector((0.0, 0.016, -0.004)), "ear_dk", "navy_body", pal_rim="navy_body", bevel=0.14)

    # Heavy broader armored tortoise tank torso with strictly symmetric segmented cream plastron
    body.tag = "body"
    plas_sec = core.Sec(
        [
            (0.23, -0.02, 0.25, 0.20, 0.19),
            (0.39, -0.03, 0.34, 0.26, 0.24),
            (0.56, -0.03, 0.36, 0.28, 0.26),
            (0.72, -0.03, 0.30, 0.23, 0.22),
            (0.82, -0.03, 0.21, 0.16, 0.17),
        ],
        pf=0.82,
        pb=0.96,
    )
    plas_zs = [0.23, 0.34, 0.45, 0.56, 0.67, 0.76, 0.82]
    body.loft(
        [plas_sec.ring(z, 16) for z in plas_zs],
        lambda k, _i: "plastron_dk" if k in (1, 3) else "plastron",
        cap_start="plastron_dk",
        cap_end="plastron",
    )

    # Rounder domed mahogany turtle carapace + thick neck-to-shell tortoise collar seated cleanly under chin
    body.sphere((0.0, 0.15, 0.59), 0.480, 0.405, 0.435, "shell", segs=16, rings=7)
    body.sphere((0.0, -0.06, 0.78), 0.192, 0.140, 0.094, "navy_body", segs=10, rings=5)
    # Carved upper-shoulder shell ports (smoothly integrated into dome, less boxy)
    for side in (1, -1):
        slot_c = Vector((0.270 * side, 0.12, 0.81))
        slot_f = Vector((0.295 * side, -0.02, 0.88))
        body.cone(slot_c, slot_f, 0.148, "shell_hi", segs=10, r_tip=0.128)
        body.sphere(slot_c, 0.146, 0.146, 0.138, "shell", segs=10, rings=5)
        add_faceted_ring(body, (0.292 * side, -0.01, 0.875), (-0.65, 0.22 * side, 0.0), 0.122, 0.026, "shell_hi", segs=10, tube_segs=5)
        body.cone(slot_f - Vector((0.0, 0.02, 0.0)), slot_f + Vector((0.01 * side, -0.04, 0.02)), 0.112, "steel_dk", segs=10, r_tip=0.106)

    # Continuous crisp white shell rim wrapping shoulders and waist snugly around cream plastron
    rim_c = Vector((0.0, 0.015, 0.58))
    rim_rot = Euler((-0.14, 0.0, 0.0), "XYZ").to_matrix()
    rim_rings = []
    for k_ang in range(20):
        th = 2.0 * math.pi * k_ang / 20
        rad_v = rim_rot @ Vector((0.448 * math.cos(th), 0.0, 0.422 * math.sin(th)))
        tan_v = rim_rot @ Vector((-0.448 * math.sin(th), 0.0, 0.422 * math.cos(th)))
        u_r, v_r = core.ortho_frame(tan_v, rad_v)
        rim_rings.append(core.axis_ring(rim_c + rad_v, u_r, v_r, 0.052, 0.058, 6))
    body.mat_kind = "gloss"
    body.loft(rim_rings, "rim_shell", closed=True)
    body.mat_kind = None

    # Sculpted octagonal mahogany dorsal scutes across armored carapace
    scute_specs = [
        ((0.0, 0.435, 0.795), 0.155, 0.125, (-0.36, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.498, 0.595), 0.175, 0.148, (0.0, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.435, 0.395), 0.155, 0.125, (0.36, 0.0, 0.0), "shell_hi"),
        ((0.260, 0.392, 0.695), 0.128, 0.112, (-0.22, 0.0, 0.52), "shell"),
        ((-0.260, 0.392, 0.695), 0.128, 0.112, (-0.22, 0.0, -0.52), "shell"),
        ((0.260, 0.392, 0.500), 0.128, 0.112, (0.22, 0.0, 0.52), "shell"),
        ((-0.260, 0.392, 0.500), 0.128, 0.112, (0.22, 0.0, -0.52), "shell"),
    ]
    for c_pt, rx, rz, rot_e, pk in scute_specs:
        c_vec = Vector(c_pt)
        rot_m = Euler(rot_e, "XYZ").to_matrix()
        oct_pts = [
            c_vec + rot_m @ Vector((rx * math.cos(a), 0.0, rz * math.sin(a)))
            for a in (math.pi / 8 + k * math.pi / 4 for k in range(8))
        ]
        body.bevel_plate(oct_pts, rot_m @ Vector((0.0, 0.048, 0.0)), pk, "shell", pal_rim="shell", bevel=0.22)

    # Thicker gleaming twin steel shoulder hydro-cannons seated cleanly into carved shell ports
    for side, tag in ((1, "cannon_l"), (-1, "cannon_r")):
        body.tag = tag
        base_p = Vector((0.275 * side, 0.09, 0.83))
        mid_p = Vector((0.305 * side, -0.09, 0.91))
        muz_p = Vector((0.330 * side, -0.35, 0.97))
        c_dir = (muz_p - base_p).normalized()
        u_c, v_c = core.ortho_frame(c_dir, Vector((0, 0, 1)))

        body.mat_kind = "gloss"
        body.cone(base_p, mid_p, 0.104, "steel_dk", segs=12, r_tip=0.102)
        body.cone(mid_p - c_dir * 0.022, muz_p, 0.130, "steel", segs=12, r_tip=0.126)
        body.cone(muz_p - c_dir * 0.028, muz_p + c_dir * 0.024, 0.138, "steel_dk", segs=12, r_tip=0.126)
        lip_ring = core.axis_ring(muz_p + c_dir * 0.020, u_c, v_c, 0.104, 0.104, 12)
        lip_out = core.axis_ring(muz_p + c_dir * 0.032, u_c, v_c, 0.114, 0.114, 12)
        lip_in = core.axis_ring(muz_p + c_dir * 0.024, u_c, v_c, 0.078, 0.078, 12)
        body.loft([lip_ring, lip_out, lip_in], "water_rim", closed=True)
        body.cone(muz_p + c_dir * 0.004, muz_p + c_dir * 0.072, 0.076, "water_tip", segs=10, r_tip=0.048)
        body.mat_kind = None

    # Broader muscular bent combat arms with blended shoulder caps & sculpted 3-claw hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.30 * side, -0.02, 0.69), 0.134, 0.128, 0.124, "navy_body", segs=8, rings=5)
        body.limb(
            [
                ((0.31 * side, -0.03, 0.69), 0.126, 0.120),
                ((0.46 * side, -0.10, 0.57), 0.114, 0.106),
                ((0.39 * side, -0.28, 0.52), 0.096, 0.088),
            ],
            "navy_body",
            segs=8,
            cap_start="navy_body",
            cap_end="cyan",
            smooth_path=False,
        )
        body.sculpted_claw_hand(
            wrist=(0.39 * side, -0.28, 0.52),
            forward=(-0.18 * side, -0.92, -0.28),
            up=(0.08 * side, 0.28, 0.95),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.080,
            pal_hand="cyan",
            pal_claw="claw",
            fingers=3,
        )

    # Broader heavy muscular 3-clawed stomping tortoise thighs & legs
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.235, 0.342, 0.16, 0.174, 0.140, 0.118, "navy_body", "cyan", "claw", (0.194, 0.228, 0.062), 3)

    # Stout multi-ring wave-ridged tail with foam crest
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.38, 0.33), 0.114, 0.114),
            ((0.0, 0.49, 0.36), 0.100, 0.100),
            ((0.0, 0.58, 0.43), 0.080, 0.080),
            ((0.0, 0.63, 0.53), 0.056, 0.056),
            ((0.0, 0.58, 0.60), 0.028, 0.028),
        ],
        "navy_body",
        segs=8,
        cap_start="shell",
        cap_end="foam",
        smooth_path=False,
    )
    _add_curved_blade(
        body,
        Vector((0.0, 0.48, 0.40)),
        Vector((0.0, 0.61, 0.50)),
        Vector((0.0, 0.57, 0.62)),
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
        ("Tail", "Body", (0.0, 0.38, 0.33), (0.0, 0.61, 0.50)),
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
        "orange": "#ee8c28",
        "orange_dk": "#c56414",
        "cream": "#fcfaf5",
        "brown": "#593218",
        "brown_dk": "#43230f",
        "yellow": "#f7df40",
        "cheek_glow": "#f7df40",
        "bolt_glow": "#f5c227",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "tail", "bolt_fx", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.045, 0.775)
    head_r = (0.192, 0.178, 0.156)
    face_s = (1.14, 1.06)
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
        rim_width=0.009,
        protrude=0.005,
    )

    def _add_curled_ear(side: int, ear_tag: str):
        """Sculpt a deeply rooted spiral-curled chocolate-brown ear with curled bright-yellow inner lobe."""
        prev_tag = body.tag
        body.tag = ear_tag
        # Root socket sphere seated deeply inside skull cranium (base_out == 0)
        ex0, ey0, ez0 = 0.088 * side, -0.012, 0.842
        body.sphere((ex0, ey0, ez0), 0.044, 0.040, 0.042, "orange", segs=8, rings=5)

        # Parametric spiral curve from inside skull -> broad flared ear -> tight 270-deg curled scroll
        # (center_xyz, width_rad, thick_rad, show_yellow_inner)
        stations = [
            ((0.084 * side, -0.010, 0.838), 0.028, 0.024, False),
            ((0.126 * side, -0.008, 0.884), 0.036, 0.024, False),
            ((0.178 * side, -0.004, 0.946), 0.052, 0.022, False),
            ((0.226 * side, 0.002, 1.024), 0.064, 0.021, True),
            ((0.244 * side, 0.003, 1.098), 0.056, 0.019, True),
            ((0.220 * side, -0.006, 1.148), 0.046, 0.017, True),
            ((0.176 * side, -0.014, 1.150), 0.036, 0.015, True),
            ((0.144 * side, -0.019, 1.116), 0.028, 0.013, True),
            ((0.152 * side, -0.020, 1.076), 0.022, 0.011, True),
            ((0.180 * side, -0.020, 1.068), 0.016, 0.010, False),
            ((0.192 * side, -0.018, 1.090), 0.011, 0.008, False),
        ]
        pts = [Vector(s[0]) for s in stations]
        fwd = Vector((0.22 * side, -0.975, 0.0)).normalized()
        rings = []
        n_cs = 8
        for k, (_pt, w_r, t_r, _yel) in enumerate(stations):
            if k == 0:
                tan = (pts[1] - pts[0]).normalized()
            elif k == len(pts) - 1:
                tan = (pts[-1] - pts[-2]).normalized()
            else:
                tan = (pts[k + 1] - pts[k - 1]).normalized()
            lat = tan.cross(fwd).normalized()
            ring = []
            for i in range(n_cs):
                th = 2.0 * math.pi * i / n_cs
                # Cupped crescent cross-section: flat/slightly dished inner yellow front (-fwd), convex brown back (+fwd)
                cu, su = math.cos(th), math.sin(th)
                cup = -0.25 * t_r * (1.0 - cu * cu) if su < 0 else 0.0
                off = lat * (w_r * cu) + fwd * (-t_r * su + cup)
                ring.append(pts[k] + off)
            rings.append(ring)

        # Exact L/R symmetric center-front quads: i in (5, 6) span 225..315 deg centered on 270 deg
        def ear_pal(k: int, i: int) -> str:
            if k == 0:
                return "orange"
            if stations[k][3] and i in (5, 6):
                return "yellow"
            return "brown"

        body.loft(rings, ear_pal, closed=True, cap_start="orange", cap_end="brown")
        # Rounded scroll nub sealing the inner tip cleanly
        body.sphere(pts[-1], 0.013, 0.011, 0.013, "brown", segs=7, rings=4)
        body.tag = prev_tag

    # Chubby rounded Raichu head with soft brow blend, lower jowls & bright-yellow circular cheek pouches
    body.tag = "head"
    body.sphere((0.0, -0.042, 0.700), 0.156, 0.146, 0.062, "orange", segs=12, rings=5)
    body.sphere((0.0, -0.056, 0.858), 0.154, 0.142, 0.072, "orange", segs=12, rings=5)
    for side in (1, -1):
        # Soft chubby cheek puff + bright-yellow circular cheek pouch strictly beside Joe's face
        body.sphere((0.125 * side, -0.105, 0.742), 0.072, 0.064, 0.058, "orange", segs=10, rings=5)
        body.sphere((0.142 * side, -0.144, 0.752), 0.040, 0.028, 0.042, "cheek_glow", segs=10, rings=5)

    # Iconic spiral-curled chocolate-brown ears with bright-yellow inner lobes
    _add_curled_ear(1, "ear_l")
    _add_curled_ear(-1, "ear_r")

    # Sleek pear-shaped warm tangerine-orange torso with flush symmetric pure-white belly & twin dorsal brown stripes
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.15, 0.015, 0.228, 0.208, 0.224),
            (0.28, 0.010, 0.304, 0.276, 0.286),
            (0.41, 0.000, 0.274, 0.244, 0.252),
            (0.53, -0.016, 0.214, 0.186, 0.202),
            (0.63, -0.030, 0.168, 0.148, 0.162),
            (0.72, -0.042, 0.145, 0.132, 0.142),
        ],
        pf=0.92,
        pb=1.0,
    )
    n_torso_segs = 20
    body.loft(
        [torso_sec.ring(z, n_torso_segs) for z in torso_sec.z],
        lambda k, i: (
            "cream"
            if (
                (k in (1, 2) and core.ring_sym_dist(i, n_torso_segs) <= 2)
                or (k in (0, 3) and core.ring_sym_dist(i, n_torso_segs) <= 1)
            )
            else "orange"
        ),
        closed=True,
        cap_start="orange_dk",
        cap_end="orange",
    )

    # Two contoured chocolate-brown dorsal stripes hugging the curved back smoothly
    for stripe_z in (0.35, 0.46):
        s_rings = []
        for dz in (-0.020, 0.020):
            z_cur = stripe_z + dz
            ring = []
            for idx in range(7):
                a = math.pi * 0.5 + math.radians(-50.0 + 100.0 * idx / 6.0)
                ring.append(torso_sec.pt(a, z_cur, grow=0.006))
            for idx in range(6, -1, -1):
                a = math.pi * 0.5 + math.radians(-50.0 + 100.0 * idx / 6.0)
                ring.append(torso_sec.pt(a, z_cur, grow=-0.018))
            s_rings.append(ring)
        body.loft(s_rings, "brown", closed=True, cap_start="brown", cap_end="brown")

    # Chubby warm-orange arms with dark-brown-tipped rounded paws reaching forward
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.185 * side, -0.04, 0.545), 0.066, 0.064, 0.062, "orange", segs=8, rings=5)
        body.limb(
            [
                ((0.185 * side, -0.04, 0.545), 0.056, 0.056),
                ((0.252 * side, -0.14, 0.495), 0.048, 0.048),
                ((0.214 * side, -0.26, 0.462), 0.042, 0.040),
            ],
            "orange",
            segs=8,
            cap_start="orange",
            cap_end="brown",
            smooth_path=True,
        )
        body.limb(
            [
                ((0.214 * side, -0.255, 0.462), 0.042, 0.038),
                ((0.198 * side, -0.308, 0.455), 0.038, 0.034),
                ((0.186 * side, -0.342, 0.448), 0.024, 0.022),
            ],
            "brown",
            segs=8,
            cap_start="brown",
            cap_end="brown",
            smooth_path=True,
        )
        body.sphere((0.186 * side, -0.340, 0.448), 0.026, 0.028, 0.024, "brown", segs=8, rings=4)

    # Sturdy warm-orange haunches & long flat dark-brown feet with cream soles grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hx = 0.174 * side
        body.sphere((hx * 0.90, 0.015, 0.245), 0.106, 0.112, 0.102, "orange", segs=9, rings=5)
        body.limb(
            [
                ((hx * 0.92, 0.015, 0.245), 0.098, 0.104),
                ((hx * 1.04, -0.010, 0.145), 0.078, 0.082),
                ((hx * 1.06, -0.018, 0.052), 0.056, 0.062),
            ],
            "orange",
            segs=8,
            cap_start="orange",
            cap_end="brown",
            smooth_path=False,
        )
        # Long flat dark-brown Raichu foot with cream sole pad on bottom (8-seg cross-section)
        foot_fx = hx * 1.06
        foot_stations = [
            ((foot_fx, 0.042, 0.032), 0.056, 0.032),
            ((foot_fx, -0.060, 0.030), 0.060, 0.030),
            ((foot_fx, -0.185, 0.026), 0.058, 0.026),
            ((foot_fx, -0.282, 0.022), 0.046, 0.022),
            ((foot_fx, -0.320, 0.016), 0.024, 0.016),
        ]
        f_rings = []
        for f_pos, f_rx, f_rz in foot_stations:
            pv = Vector(f_pos)
            ring = []
            for i in range(8):
                th = -math.pi * 0.5 + 2.0 * math.pi * i / 8
                # Flatten bottom cleanly at z=0.000
                rz_pt = max(0.0, pv.z + f_rz * math.sin(th))
                ring.append(Vector((pv.x + f_rx * math.cos(th), pv.y, rz_pt)))
            f_rings.append(ring)
        body.loft(
            f_rings,
            lambda _k, i: "cream" if i in (0, 7) else "brown",
            closed=True,
            cap_start="brown",
            cap_end="brown",
        )

    # Long sweeping dark-brown whip-cord tail ending in a bold crisp beveled golden-yellow lightning-bolt paddle
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.21, 0.24), 0.048, 0.048),
            ((0.18, 0.39, 0.20), 0.034, 0.034),
            ((0.38, 0.45, 0.36), 0.026, 0.026),
            ((0.46, 0.36, 0.62), 0.022, 0.022),
            ((0.40, 0.24, 0.86), 0.020, 0.020),
        ],
        "brown_dk",
        segs=8,
        cap_start="brown_dk",
        cap_end="bolt_glow",
        smooth_path=True,
    )
    paddle_pts = [
        Vector((0.36, 0.25, 0.82)),
        Vector((0.62, 0.20, 0.88)),
        Vector((0.50, 0.19, 1.00)),
        Vector((0.78, 0.15, 1.09)),
        Vector((0.68, 0.12, 1.32)),
        Vector((0.38, 0.18, 1.13)),
        Vector((0.46, 0.20, 1.02)),
        Vector((0.30, 0.24, 0.93)),
    ]
    body.tag = "bolt_fx"
    body.bevel_plate(paddle_pts, Vector((0.026, 0.048, 0.0)), "bolt_glow", "yellow", pal_rim="orange_dk", bevel=0.22)

    core.finalize(body, mat_pal, col, seed=402, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.24), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), (0.0, -0.02, 0.68)),
        ("Head", "Body", (0.0, -0.03, 0.68), (0.0, -0.045, 0.94)),
        ("Ear.L", "Head", (0.092, -0.010, 0.86), (0.24, 0.0, 1.14)),
        ("Ear.R", "Head", (-0.092, -0.010, 0.86), (-0.24, 0.0, 1.14)),
        ("Tail", "Body", (0.0, 0.21, 0.24), (0.40, 0.24, 0.86)),
        ("BoltFx", "Tail", (0.39, 0.24, 0.82), (0.64, 0.15, 1.24)),
        ("Arm.L", "Body", (0.185, -0.04, 0.545), (0.198, -0.308, 0.455)),
        ("Arm.R", "Body", (-0.185, -0.04, 0.545), (-0.198, -0.308, 0.455)),
        ("Leg.L", "Root", (0.165, 0.01, 0.24), (0.184, -0.06, 0.03)),
        ("Leg.R", "Root", (-0.165, 0.01, 0.24), (-0.184, -0.06, 0.03)),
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
        "rock": "#596066",
        "rock_dk": "#272b2f",
        "rock_mid": "#6e767d",
        "rock_hi": "#8a9299",
        "olive": "#a99278",
        "olive_dk": "#7b6650",
        "claw": "#f4f1e8",
    }
    tags = ["root", "body", "head", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.43, 0.67)
    head_r = (0.194, 0.188, 0.152)
    face_s = (1.16, 1.08)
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
        protrude=0.005,
    )

    def _build_geodesic_carapace(part: core.Part, center: Vector, rx: float, ry: float, rz: float):
        """Construct an interlocking geodesic Goldberg polyhedron carapace of beveled hex & pent rock plates."""
        phi = (1.0 + math.sqrt(5.0)) * 0.5
        raw_v = [
            (-1, phi, 0), (1, phi, 0), (-1, -phi, 0), (1, -phi, 0),
            (0, -1, phi), (0, 1, phi), (0, -1, -phi), (0, 1, -phi),
            (phi, 0, -1), (phi, 0, 1), (-phi, 0, -1), (-phi, 0, 1),
        ]
        ico_v = [Vector(v).normalized() for v in raw_v]
        ico_f = [
            (0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11),
            (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
            (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9),
            (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1),
        ]
        verts = list(ico_v)
        edge_mid: dict[tuple[int, int], int] = {}

        def midpoint(a: int, b: int) -> int:
            key = (a, b) if a < b else (b, a)
            if key not in edge_mid:
                edge_mid[key] = len(verts)
                verts.append((verts[a] + verts[b]).normalized())
            return edge_mid[key]

        sub_f = []
        for a, b, c in ico_f:
            mab = midpoint(a, b)
            mbc = midpoint(b, c)
            mca = midpoint(c, a)
            sub_f.extend([(a, mab, mca), (mab, b, mbc), (mca, mbc, c), (mab, mbc, mca)])

        # Recessed dark-slate boulder core (zero gaps in seams)
        def to_shell(d: Vector, s: float) -> Vector:
            return center + Vector((d.x * rx * s, d.y * ry * s, d.z * rz * s))

        core_verts = [part.vert(to_shell(v, 0.93)) for v in verts]
        for a, b, c in sub_f:
            part.face((core_verts[a], core_verts[b], core_verts[c]), "rock_dk")

        # Dual polygonal cells (12 pentagons + 30 hexagons) around every subdivided vertex
        tri_centroids = [(verts[a] + verts[b] + verts[c]) / 3.0 for a, b, c in sub_f]
        vert_tris: list[list[int]] = [[] for _ in verts]
        for fi, (a, b, c) in enumerate(sub_f):
            vert_tris[a].append(fi)
            vert_tris[b].append(fi)
            vert_tris[c].append(fi)

        for vi, n_dir in enumerate(verts):
            # Carve clean socket openings for head cavity, arm sockets, and lower hip underbelly
            if n_dir.y < -0.58 and -0.22 < n_dir.z < 0.58:
                continue
            if abs(n_dir.x) > 0.84 and -0.18 < n_dir.z < 0.24:
                continue
            if n_dir.z < -0.64:
                continue

            u, v_ax = core.ortho_frame(n_dir, Vector((0, 0, 1)))
            f_idxs = vert_tris[vi]
            f_idxs.sort(key=lambda fi: math.atan2((tri_centroids[fi] - n_dir).dot(v_ax), (tri_centroids[fi] - n_dir).dot(u)))
            poly_dirs = [tri_centroids[fi].normalized() for fi in f_idxs]

            # Subtle deterministic granite facet height variation per plate
            crag = 1.055 if (vi % 3 == 0) else (1.038 if vi % 2 == 0 else 1.024)
            pal_top = "rock_hi" if (vi % 3 == 0) else ("rock_mid" if vi % 2 == 0 else "rock")
            pal_bev = "rock" if pal_top == "rock_hi" else "rock_dk"

            base_ring = [to_shell(d, 0.91) for d in poly_dirs]
            mid_ring = [to_shell(n_dir.lerp(d, 0.88).normalized(), 0.995) for d in poly_dirs]
            top_ring = [to_shell(n_dir.lerp(d, 0.68).normalized(), crag) for d in poly_dirs]
            # Loft seam wall + beveled granite plate + flat-shaded polygonal top
            part.loft([base_ring, mid_ring], "rock_dk", closed=True)
            part.loft([mid_ring, top_ring], pal_bev, closed=True, cap_end=pal_top)

    # Rugged pale-olive reptilian horned brow & square-jawed head emerging solidly from shell cavity
    body.tag = "head"
    cx, cy, cz = head_c
    # Thick armored reptilian neck rooted deep inside boulder cavity
    body.limb(
        [
            ((0.0, -0.10, 0.65), 0.215, 0.175),
            ((0.0, -0.26, 0.67), 0.198, 0.160),
            ((0.0, -0.39, 0.67), 0.176, 0.144),
        ],
        "olive_dk",
        segs=10,
        cap_start="olive_dk",
        cap_end="olive",
        smooth_path=False,
    )
    # Square-jawed lower mandible & beveled cheek plates framing Joe's chin cleanly
    jaw_pts = [
        Vector((-0.142, -0.39, 0.576)),
        Vector((-0.112, -0.525, 0.556)),
        Vector((0.0, -0.562, 0.552)),
        Vector((0.112, -0.525, 0.556)),
        Vector((0.142, -0.39, 0.576)),
        Vector((0.124, -0.29, 0.586)),
        Vector((-0.124, -0.29, 0.586)),
    ]
    body.bevel_plate(jaw_pts, Vector((0.0, 0.014, -0.040)), "olive", "olive_dk", pal_rim="olive_dk", bevel=0.22)
    for side in (1, -1):
        # Angular side-cheek jaw armor plates
        body.sphere((0.158 * side, -0.43, 0.635), 0.068, 0.088, 0.064, "olive", segs=7, rings=4)
        # Sharp angular reptilian brow crest & horned brow ridge cleanly above Joe's eyes (sealed across glabella)
        brow_pts = [
            Vector((-0.022 * side, -0.586, 0.784)),
            Vector((0.110 * side, -0.570, 0.808)),
            Vector((0.196 * side, -0.460, 0.838)),
            Vector((0.178 * side, -0.305, 0.816)),
            Vector((0.068 * side, -0.320, 0.802)),
            Vector((-0.020 * side, -0.440, 0.794)),
        ]
        body.bevel_plate(brow_pts, Vector((0.0, 0.014, -0.044)), "olive", "olive_dk", pal_rim="olive_dk", bevel=0.22)
        # Distinct horned brow spikes angling back-outward over temples
        body.cone(
            (0.148 * side, -0.48, 0.802),
            (0.225 * side, -0.38, 0.885),
            0.048,
            "olive",
            segs=6,
            r_tip=0.010,
        )

    # Massive geodesic polygonal granite boulder carapace
    shell_part = core.Part("Titanojoe_Shell")
    shell_part.tag = "body"
    shell_c = Vector((0.0, 0.13, 0.67))
    _build_geodesic_carapace(shell_part, shell_c, 0.478, 0.448, 0.444)

    # Sculpted angular granite collar framing the head cavity & arm sockets cleanly
    for ang_deg in range(-150, 151, 30):
        a = math.radians(ang_deg)
        c_pt = Vector((0.215 * math.sin(a), -0.175 - 0.04 * abs(math.sin(a)), 0.67 + 0.185 * math.cos(a)))
        n_pt = Vector((math.sin(a) * 0.7, -0.7, math.cos(a) * 0.7)).normalized()
        _add_rock_plate(shell_part, c_pt, n_pt, 0.095, 0.052, 6, "rock_mid" if (ang_deg // 30) % 2 == 0 else "rock", "rock_dk", angle_offset=a)
    for side in (1, -1):
        for ang_deg in range(0, 360, 60):
            a = math.radians(ang_deg)
            c_pt = Vector((0.395 * side, -0.05 + 0.135 * math.cos(a), 0.66 + 0.135 * math.sin(a)))
            n_pt = Vector((0.8 * side, math.cos(a) * 0.5, math.sin(a) * 0.5)).normalized()
            _add_rock_plate(shell_part, c_pt, n_pt, 0.088, 0.048, 5, "rock" if (ang_deg // 60) % 2 == 0 else "rock_dk", "rock_dk", angle_offset=a)

    core.finalize(shell_part, mat_pal, col, seed=502, jitter=0.022, shade_min=0.60, faceted=True)

    # Massive thick muscular pale-olive boulder-crushing arms in aggressive battle stance (flexed forward-outward!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh_p = Vector((0.41 * side, -0.05, 0.66))
        el_p = Vector((0.59 * side, -0.15, 0.62))
        wr_p = Vector((0.48 * side, -0.39, 0.60))
        body.sphere(sh_p, 0.150, 0.146, 0.142, "olive_dk", segs=8, rings=5)
        body.sphere(el_p, 0.138, 0.134, 0.130, "olive", segs=8, rings=5)
        body.limb(
            [
                (sh_p, 0.144, 0.138),
                (el_p, 0.134, 0.128),
                (wr_p, 0.124, 0.118),
            ],
            "olive",
            segs=8,
            cap_start="olive_dk",
            cap_end="olive_dk",
            smooth_path=False,
        )
        # Aggressive forward-facing clawed boulder-crushing fist with 3 sharp white claws
        body.sculpted_claw_hand(
            wrist=wr_p,
            forward=(-0.22 * side, -0.94, -0.16),
            up=(0.0, 0.16, 0.98),
            side=(0.96 * side, -0.22, 0.0),
            radius=0.116,
            pal_hand="olive_dk",
            pal_claw="claw",
            fingers=3,
        )

    # Thick sturdy armored reptilian legs with 3 white claws firmly planted
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.31 * side, 0.03, 0.28), 0.160, 0.160, 0.148, "olive_dk", segs=8, rings=5)
        add_biped_leg(body, side, tag, 0.315, 0.28, 0.11, 0.152, 0.136, 0.124, "olive", "olive_dk", "claw", (0.214, 0.268, 0.094), 3)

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
        ("Head", "Body", (0.0, -0.26, 0.70 + _dz), (0.0, -0.40, 0.92 + _dz)),
        ("Arm.L", "Body", (0.41, -0.05, 0.66 + _dz), (0.48, -0.39, 0.60 + _dz)),
        ("Arm.R", "Body", (-0.41, -0.05, 0.66 + _dz), (-0.48, -0.39, 0.60 + _dz)),
        ("Leg.L", "Root", (0.310, 0.03, 0.27 + _dz), (0.342, -0.03, 0.03 + _dz)),
        ("Leg.R", "Root", (-0.310, 0.03, 0.27 + _dz), (-0.342, -0.03, 0.03 + _dz)),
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
                "Body": [((1, 0, 0), 5.5 * s), ((0, 0, 1), 5 * c)],
                "Head": [((1, 0, 0), -5.0 * s), ((0, 0, 1), 8 * c)],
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
        "cream_sh": "#e8d6ae",
        "crest_red": "#e33b2e",
        "crest_red_dk": "#ad2219",
        "crest_gold": "#f7d13b",
        "tail_red": "#dc3d2d",
        "mask_blk": "#1e1b24",
        "claw": "#d9a273",
        "talon_claw": "#242029",
        "beak_yel": "#f0b938",
        "beak_tip": "#54351c",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    head_c = (0.0, -0.22, 1.00)
    head_r = (0.168, 0.184, 0.150)
    face_s = (1.12, 1.04)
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
        segs=16,
        rings=10,
    )

    def _sculpted_feather(
        pts_ctrl: list[tuple[float, float, float]],
        w_base: float,
        w_mid: float,
        thick: float,
        pal_top: str,
        pal_bot: str,
        pal_tip: str | None = None,
        up_hint: Vector = Vector((0.0, -1.0, 0.2)),
        tip_start: float = 0.72,
    ):
        """Build a rich, cambered catmull-lofted lanceolate feather with center rib & crisp facets."""
        pts = core.catmull([Vector(p) for p in pts_ctrl], samples=2)
        m = len(pts)
        rings = []
        for i, p in enumerate(pts):
            u = i / max(1, m - 1)
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            u_v, v_v = core.ortho_frame(tan, up_hint)
            w_cur = (w_base * (1.0 - 0.15 * u) + w_mid * math.sin(math.pi * min(1.0, u * 0.90))) * (1.0 - 0.84 * (u ** 2.4))
            w_cur = max(0.008, w_cur)
            t_cur = max(0.005, thick * (1.0 - 0.68 * (u ** 1.8)))
            hw, ht = w_cur * 0.5, t_cur * 0.5
            rings.append(
                [
                    p + u_v * hw - v_v * (ht * 0.10),
                    p + u_v * (hw * 0.44) + v_v * (ht * 0.58),
                    p + v_v * ht,
                    p - u_v * (hw * 0.44) + v_v * (ht * 0.58),
                    p - u_v * hw - v_v * (ht * 0.10),
                    p - v_v * (ht * 0.64),
                ]
            )

        def _fpal(k: int, idx: int) -> str:
            u_k = k / max(1, m - 2)
            if pal_tip is not None and u_k >= tip_start:
                return pal_tip if idx in (0, 1, 2, 3) else pal_bot
            return pal_top if idx in (0, 1, 2, 3) else pal_bot

        vr = body.loft(rings, _fpal, cap_start=pal_bot)
        tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else Vector((0.0, 1.0, 0.0))
        body.fan(vr[-1], pts[-1] + tan_end * max(0.006, w_mid * 0.08), pal_tip or pal_top)

    # Regal eagle-like Gen-1 Pidgeot head: cream throat, fierce hooked golden beak below chin,
    # crisp jet-black cheek-mask accents beside Joe's face, and long flowing crimson-and-gold crest!
    body.tag = "head"
    body.sphere((0.0, -0.20, 0.902), 0.106, 0.100, 0.038, "cream", segs=12, rings=5)

    # Fierce hooked golden eagle beak cleanly tucked strictly below Joe's chin (zero face clipping)
    body.limb(
        [
            ((0.0, -0.260, 0.878), 0.064, 0.036),
            ((0.0, -0.345, 0.874), 0.050, 0.030),
            ((0.0, -0.415, 0.866), 0.034, 0.022),
            ((0.0, -0.465, 0.848), 0.016, 0.014),
            ((0.0, -0.492, 0.808), 0.004, 0.005),
        ],
        "beak_yel",
        segs=8,
        cap_start="beak_yel",
        cap_end="beak_tip",
        smooth_path=True,
    )
    body.limb(
        [
            ((0.0, -0.265, 0.858), 0.048, 0.018),
            ((0.0, -0.360, 0.854), 0.032, 0.014),
            ((0.0, -0.425, 0.842), 0.016, 0.010),
        ],
        "beak_yel",
        segs=6,
        cap_start="beak_yel",
        cap_end="beak_tip",
        smooth_path=False,
    )

    # Crisp jet-black cheek-mask accents hugging temples/cheeks flush along Joe's face sides
    for side in (1, -1):
        mask_pts = [
            Vector((0.140 * side, -0.275, 1.035)),
            Vector((0.164 * side, -0.175, 1.015)),
            Vector((0.150 * side, -0.065, 0.955)),
            Vector((0.138 * side, -0.185, 0.950)),
        ]
        body.bevel_plate(mask_pts, Vector((-0.014 * side, 0.010, 0.0)), "mask_blk", "brown_dk", pal_rim="mask_blk", bevel=0.14)
        cheek_pts = [
            Vector((0.136 * side, -0.258, 0.968)),
            Vector((0.158 * side, -0.155, 0.948)),
            Vector((0.142 * side, -0.055, 0.905)),
            Vector((0.132 * side, -0.172, 0.916)),
        ]
        body.bevel_plate(cheek_pts, Vector((-0.012 * side, 0.008, 0.0)), "mask_blk", "tan", pal_rim="mask_blk", bevel=0.14)

    # Crimson forehead crown root deeply seated inside skull (base_out == 0.0) feeding the swept crest
    body.sphere((0.0, -0.235, 1.080), 0.088, 0.098, 0.062, "crest_red", segs=12, rings=5)
    for side in (1, -1):
        body.sphere((0.048 * side, -0.205, 1.066), 0.064, 0.078, 0.052, "crest_red", segs=10, rings=5)

    # Dramatic long flowing swept-back crimson-red & golden-yellow multi-plume head crest
    crest_plumes = (
        ([(0.0, -0.245, 1.088), (0.0, -0.035, 1.245), (0.0, 0.340, 1.265), (0.0, 0.840, 1.125)], 0.096, 0.134, 0.042, "crest_red", "crest_red_dk", None),
        ([(0.034, -0.220, 1.074), (0.072, 0.015, 1.200), (0.112, 0.355, 1.185), (0.140, 0.740, 1.025)], 0.080, 0.112, 0.034, "crest_gold", "crest_red", None),
        ([(-0.034, -0.220, 1.074), (-0.072, 0.015, 1.200), (-0.112, 0.355, 1.185), (-0.140, 0.740, 1.025)], 0.080, 0.112, 0.034, "crest_gold", "crest_red", None),
        ([(0.054, -0.185, 1.050), (0.104, 0.040, 1.145), (0.150, 0.330, 1.085), (0.178, 0.620, 0.945)], 0.068, 0.094, 0.028, "crest_red", "crest_red_dk", None),
        ([(-0.054, -0.185, 1.050), (-0.104, 0.040, 1.145), (-0.150, 0.330, 1.085), (-0.178, 0.620, 0.945)], 0.068, 0.094, 0.028, "crest_red", "crest_red_dk", None),
        ([(0.0, -0.175, 1.050), (0.0, 0.050, 1.140), (0.0, 0.335, 1.110), (0.0, 0.650, 0.975)], 0.084, 0.108, 0.030, "crest_gold", "crest_red_dk", None),
    )
    for pts_c, w0, wm, th, pt, pb, ptip in crest_plumes:
        _sculpted_feather(pts_c, w0, wm, th, pt, pb, ptip, up_hint=Vector((0.0, -1.0, 0.25)))

    # Proud broad cream chest & flush symmetric warm-brown shoulders tapering smoothly into neck
    body.tag = "body"
    segs_t = 16
    torso_sec = core.Sec(
        [
            (0.30, 0.14, 0.156, 0.146, 0.164),
            (0.41, 0.09, 0.232, 0.212, 0.218),
            (0.53, 0.01, 0.278, 0.252, 0.254),
            (0.65, -0.07, 0.284, 0.254, 0.256),
            (0.76, -0.13, 0.238, 0.204, 0.218),
            (0.85, -0.17, 0.174, 0.144, 0.160),
            (0.92, -0.20, 0.130, 0.112, 0.128),
            (0.97, -0.21, 0.110, 0.098, 0.112),
        ],
        pf=0.90,
        pb=1.0,
    )
    chest_wide = core.ring_front_set(segs_t, 3)
    chest_mid = core.ring_front_set(segs_t, 2)

    def _gale_torso_pal(k: int, i: int) -> str:
        if k <= 4 and i in chest_wide:
            return "cream"
        if k >= 5 and i in chest_mid:
            return "cream"
        return "brown_dk" if i in (7, 8) else "tan"

    body.loft([torso_sec.ring(z, segs_t) for z in torso_sec.z], _gale_torso_pal, closed=True, cap_start="brown_dk", cap_end="tan")
    # Sculpted flush cream chest-collar plumage bridge & symmetric brown shoulder sockets
    body.sphere((0.0, -0.185, 0.815), 0.142, 0.096, 0.068, "cream", segs=12, rings=5)
    for side in (1, -1):
        body.sphere((0.182 * side, -0.065, 0.795), 0.114, 0.106, 0.094, "tan", segs=10, rings=5)

    # Massive sweeping multi-layered brown & cream-tipped sculpted feathered wings deeply seated in torso
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        s_w = Vector((0.172 * side, -0.055, 0.800))
        w_w = Vector((0.575 * side, 0.025, 1.150))
        t_w = Vector((1.150 * side, 0.170, 1.385))
        body.sphere(s_w, 0.098, 0.092, 0.084, "tan", segs=10, rings=5)
        body.limb(
            [(s_w + Vector((0, 0.02, -0.01)), 0.044, 0.038), (w_w + Vector((0, 0.02, -0.01)), 0.034, 0.028), (t_w + Vector((0, 0.015, -0.01)), 0.016, 0.014)],
            "brown_hi",
            segs=8,
            cap_start="tan",
            cap_end="brown_dk",
            smooth_path=True,
        )
        # Lush cambered upper-wing covert shell bridging leading spar to trailing wing edge (zero gaps)
        c_out = [
            [s_w + Vector((0, -0.005, 0.014)), w_w + Vector((0, -0.005, 0.014)), t_w + Vector((0, -0.005, 0.010))],
            [Vector((0.22 * side, 0.14, 0.65)), Vector((0.56 * side, 0.19, 0.88)), Vector((0.92 * side, 0.25, 1.03))],
        ]
        c_in = [[p + Vector((0.0, 0.026, -0.020)) for p in row] for row in c_out]
        body.shell(c_out, c_in, "tan", "cream", pal_rim="brown_dk")

        # Tier 1: 7 overlapping broad chestnut-brown upper covert feathers arching along leading edge
        for idx in range(7):
            u = idx / 6.0
            base_p = (s_w.lerp(w_w, u * 1.12) if u < 0.72 else w_w.lerp(t_w, (u - 0.72) / 0.28 * 0.48)) + Vector((0.0, -0.008, 0.014))
            tip_p = base_p + Vector((0.12 * side, 0.12, -0.22 + u * 0.04))
            mid_p = base_p.lerp(tip_p, 0.50) + Vector((0.0, -0.018, 0.024))
            _sculpted_feather(
                [tuple(base_p), tuple(mid_p), tuple(tip_p)],
                0.136,
                0.156,
                0.028,
                "brown_hi" if idx % 2 == 0 else "tan",
                "brown_dk",
                up_hint=Vector((0.0, -1.0, 0.2)),
            )

        # Tier 2: 7 broad warm-brown & cream-tipped secondary flight feathers
        for idx in range(7):
            u = idx / 6.0
            base_p = s_w.lerp(w_w, 0.10 + u * 0.88) + Vector((0.0, 0.045, -0.07))
            tip_p = base_p + Vector((0.18 * side, 0.21, -0.42 + u * 0.06))
            mid_p = base_p.lerp(tip_p, 0.50) + Vector((0.0, -0.014, 0.028))
            _sculpted_feather(
                [tuple(base_p), tuple(mid_p), tuple(tip_p)],
                0.140,
                0.162,
                0.028,
                "tan" if idx >= 2 else "cream_sh",
                "cream",
                pal_tip="cream",
                up_hint=Vector((0.0, -1.0, 0.15)),
                tip_start=0.62,
            )

        # Tier 3: 8 sweeping soaring primary flight feathers fanning outward-back at the wingtip
        for idx in range(8):
            u = idx / 7.0
            base_p = w_w.lerp(t_w, u * 0.90) + Vector((0.0, 0.025, -0.028))
            ang_out = 0.22 + (1.0 - u) * 0.54
            f_len = 0.52 - abs(u - 0.30) * 0.12
            tip_p = base_p + Vector((math.cos(ang_out) * f_len * side, 0.18 + u * 0.05, math.sin(ang_out) * f_len * 0.86 - u * 0.25))
            mid_p = base_p.lerp(tip_p, 0.50) + Vector((0.0, -0.016, 0.028))
            _sculpted_feather(
                [tuple(base_p), tuple(mid_p), tuple(tip_p)],
                0.124,
                0.144,
                0.026,
                "brown_dk" if idx >= 4 else "tan",
                "cream",
                pal_tip="cream" if idx < 5 else "brown_dk",
                up_hint=Vector((0.0, -1.0, 0.15)),
                tip_start=0.66,
            )

    # Wide fanned 9-feather crimson-red tail plumes rooted cleanly at rump (parented to Body!)
    body.tag = "tail"
    body.sphere((0.0, 0.18, 0.37), 0.092, 0.084, 0.068, "brown_dk", segs=10, rings=5)
    for idx in range(9):
        ang = (idx - 4) * 0.195
        tx = math.sin(ang) * 0.52
        ty = 0.65 + math.cos(ang) * 0.09
        tz = 0.26 - abs(idx - 4) * 0.016
        _sculpted_feather(
            [(tx * 0.20, 0.18, 0.38), (tx * 0.62, 0.41, 0.33), (tx, ty, tz)],
            0.120,
            0.146,
            0.028,
            "tail_red" if 1 <= idx <= 7 else "crest_red_dk",
            "brown_dk",
            up_hint=Vector((0.0, -1.0, 0.25)),
        )

    # Plump feathered tan thighs & sturdy gripped eagle talons grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.128 * side, 0.01, 0.36), 0.082, 0.084, 0.078, "tan", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.132 * side, 0.005, 0.35), 0.094, 0.096, 0.092, "tan", segs=10, rings=5)
        body.limb(
            [
                ((0.130 * side, 0.01, 0.37), 0.088, 0.090),
                ((0.138 * side, -0.01, 0.29), 0.076, 0.078),
                ((0.142 * side, -0.025, 0.21), 0.058, 0.060),
            ],
            "tan",
            segs=8,
            cap_start="brown_dk",
            cap_end="cream",
            smooth_path=False,
        )
        body.limb(
            [
                ((0.142 * side, -0.025, 0.21), 0.048, 0.048),
                ((0.142 * side, 0.016, 0.11), 0.038, 0.040),
                ((0.142 * side, -0.015, 0.032), 0.038, 0.044),
            ],
            "claw",
            segs=8,
            cap_start="claw",
            cap_end="claw",
            smooth_path=False,
        )
        body.sphere((0.142 * side, -0.018, 0.032), 0.042, 0.046, 0.032, "claw", segs=8, rings=4)
        for ang in (-0.42, 0.0, 0.42):
            dx = math.sin(ang) * 0.080
            dy = -0.090 * math.cos(ang)
            mid_pt = (0.142 * side + dx * 0.58, -0.024 + dy * 0.58, 0.032)
            tip_pt = (0.142 * side + dx, -0.024 + dy, 0.016)
            body.limb(
                [((0.142 * side, -0.024, 0.030), 0.020, 0.020), (mid_pt, 0.017, 0.017), (tip_pt, 0.012, 0.012)],
                "claw",
                segs=6,
                cap_end="claw",
                smooth_path=False,
            )
            body.cone(tip_pt, (0.142 * side + dx * 1.38, -0.024 + dy * 1.42, 0.002), 0.013, "talon_claw", segs=6)
        body.limb(
            [((0.142 * side, 0.004, 0.030), 0.018, 0.018), ((0.142 * side, 0.056, 0.018), 0.013, 0.013)],
            "claw",
            segs=6,
            cap_end="claw",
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
        ("Tail", "Body", (0.0, 0.18, 0.37), (0.0, 0.52, 0.25)),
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
        "gengar_deep": "#1d0b33",
        "gengar_dk": "#2e144a",
        "gengar": "#4e2a78",
        "gengar_hi": "#6e3fa3",
        "claw": "#dcd6ee",
        "aura": "#a855f7",
    }
    tags = ["root", "body", "head", "collar_a", "collar_b", "tail", "flame_tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    body_c = (0.0, 0.02, 0.45)
    body_r = (0.495, 0.415, 0.410)
    head_c = (0.0, body_c[1] - body_r[1], 0.47)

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

    # Bolder, chunkier menacing violet-indigo shadow-imp silhouette + sculpted brow
    body.tag = "body"
    body.sphere(body_c, body_r[0], body_r[1], body_r[2], "gengar", segs=16, rings=10)
    _add_sculpted_brow(body, body_c, body_r, face_s, "gengar", arch_z=0.016, ridge_r=0.028, fwd=0.014, dip=0.016, flare_x=0.96, tag="body")

    # Classic wicked toothy grin framing Joe's face cleanly without clipping (strictly below chin)
    grin_pts = [
        Vector((-0.250, -0.278, 0.242)),
        Vector((-0.145, -0.336, 0.200)),
        Vector((0.0, -0.354, 0.188)),
        Vector((0.145, -0.336, 0.200)),
        Vector((0.250, -0.278, 0.242)),
        Vector((0.156, -0.312, 0.142)),
        Vector((0.0, -0.326, 0.128)),
        Vector((-0.156, -0.312, 0.142)),
    ]
    body.bevel_plate(grin_pts, Vector((0.0, 0.028, 0.0)), "gengar_deep", "gengar_dk", pal_rim="gengar_dk", bevel=0.14)
    smile_pts = [
        Vector((-0.224, -0.290, 0.232)),
        Vector((-0.126, -0.342, 0.194)),
        Vector((0.0, -0.358, 0.182)),
        Vector((0.126, -0.342, 0.194)),
        Vector((0.224, -0.290, 0.232)),
        Vector((0.134, -0.324, 0.150)),
        Vector((0.0, -0.338, 0.138)),
        Vector((-0.134, -0.324, 0.150)),
    ]
    body.bevel_plate(smile_pts, Vector((0.0, 0.020, 0.0)), "claw", "claw", pal_rim="gengar_deep", bevel=0.10)
    for sx, sy, sz in (
        (-0.142, -0.340, 0.178),
        (-0.070, -0.356, 0.164),
        (0.0, -0.362, 0.158),
        (0.070, -0.356, 0.164),
        (0.142, -0.340, 0.178),
    ):
        body.cone((sx, sy + 0.004, sz + 0.024), (sx, sy + 0.008, sz - 0.024), 0.007, "gengar_deep", segs=4, r_tip=0.005)

    # Thicker swept pointed Gengar ears rooted deeply in head
    for side in (1, -1):
        body.sphere((0.26 * side, 0.01, 0.64), 0.175, 0.160, 0.155, "gengar", segs=9, rings=5)
        body.cone((0.24 * side, 0.01, 0.62), (0.60 * side, 0.15, 1.12), 0.235, "gengar", segs=7)
        body.cone((0.26 * side, -0.02, 0.64), (0.52 * side, 0.11, 1.03), 0.120, "gengar_deep", segs=5)

    # Crisp spiky dorsal head-to-back spine-tuft row rooted deeply in body
    body.tag = "body"
    for ox, oy, oz, tx, ty, tz, r, pk in (
        (0.0, 0.00, 0.74, 0.0, 0.14, 1.12, 0.104, "gengar_hi"),
        (0.084, 0.01, 0.73, 0.175, 0.16, 1.04, 0.086, "gengar_dk"),
        (-0.084, 0.01, 0.73, -0.175, 0.16, 1.04, 0.086, "gengar_dk"),
        (0.160, 0.03, 0.70, 0.285, 0.18, 0.95, 0.068, "gengar"),
        (-0.160, 0.03, 0.70, -0.285, 0.18, 0.95, 0.068, "gengar"),
        (0.044, -0.04, 0.75, 0.076, 0.06, 1.00, 0.062, "gengar_hi"),
        (-0.044, -0.04, 0.75, -0.076, 0.06, 1.00, 0.062, "gengar_hi"),
    ):
        body.cone((ox, oy, oz), (tx, ty, tz), r, pk, segs=6)

    body.tag = "body"
    for b_p, m_p, t_p, wb, wm, th, p_top, p_bot in (
        ((0.0, 0.15, 0.69), (0.0, 0.34, 0.86), (0.0, 0.54, 0.96), 0.132, 0.064, 0.046, "gengar_hi", "gengar_dk"),
        ((0.0, 0.26, 0.58), (0.0, 0.46, 0.70), (0.0, 0.66, 0.77), 0.126, 0.060, 0.044, "gengar", "gengar_deep"),
        ((0.0, 0.33, 0.45), (0.0, 0.52, 0.52), (0.0, 0.69, 0.55), 0.116, 0.056, 0.042, "gengar_hi", "gengar_dk"),
        ((0.0, 0.34, 0.33), (0.0, 0.51, 0.36), (0.0, 0.66, 0.35), 0.104, 0.050, 0.038, "gengar", "gengar_deep"),
        ((0.0, 0.30, 0.22), (0.0, 0.45, 0.21), (0.0, 0.58, 0.18), 0.090, 0.042, 0.034, "gengar_dk", "gengar_deep"),
    ):
        _add_curved_blade(body, Vector(b_p), Vector(m_p), Vector(t_p), wb, wm, th, p_top, p_bot, up_hint=Vector((1, 0, 0)))

    # Broad seated clawed arms rooted deeply in sides of body
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.39 * side, 0.00, 0.44), 0.148, 0.140, 0.134, "gengar", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.40 * side, 0.00, 0.44), 0.136, 0.130, 0.124, "gengar", segs=8, rings=5)
        body.limb(
            [
                ((0.40 * side, 0.00, 0.44), 0.122, 0.122),
                ((0.52 * side, -0.08, 0.39), 0.104, 0.104),
                ((0.48 * side, -0.24, 0.36), 0.084, 0.084),
            ],
            "gengar",
            segs=8,
            cap_start="gengar",
            cap_end="gengar",
            smooth_path=False,
        )
        body.sculpted_claw_hand(
            wrist=(0.48 * side, -0.24, 0.36),
            forward=(-0.18 * side, -0.92, -0.20),
            up=(0.06 * side, 0.20, 0.97),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.074,
            pal_hand="gengar",
            pal_claw="claw",
            fingers=3,
        )

    # Sturdy wide Gengar haunches & grounded clawed legs
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.310 * side, 0.01, 0.24), 0.152, 0.148, 0.112, "gengar", segs=10, rings=5)
        add_biped_leg(body, side, tag, 0.355, 0.135, 0.075, 0.110, 0.106, 0.098, "gengar", "gengar_dk", "claw", (0.172, 0.215, 0.062), 3)

    # Bolder pointed tail rooted deeply at rear
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.26, 0.18), 0.138, 0.132),
            ((0.0, 0.44, 0.20), 0.092, 0.088),
            ((0.0, 0.62, 0.27), 0.014, 0.014),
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
        ("Tail", "Body", (0.0, 0.26, 0.17 + _dz), (0.0, 0.51, 0.22 + _dz)),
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

    # Gentle rounded plesiosaur head: soft brow, cream-underside snout strictly below chin, deep-rooted cream horn & curled spiral ears
    _add_sculpted_brow(body, head_c, head_r, face_s, "blue", arch_z=0.016, ridge_r=0.026, fwd=0.020, dip=0.008, flare_x=0.98)
    _add_lower_snout(body, head_c, head_r, face_s, "blue", "cream", proj=0.086, width_s=0.72, depth_z=0.042, nostril_pal="blue_dk")
    body.tag = "head"
    body.cone((0.0, -0.51, 1.172), (0.0, -0.585, 1.300), 0.040, "horn_pearl", segs=8, r_tip=0.016)
    body.sphere((0.0, -0.585, 1.300), 0.016, 0.016, 0.016, "horn_pearl", segs=8, rings=4)
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        _add_lapras_ear(body, (0.114 * side, -0.425, 1.125), side, pal_outer="blue", pal_inner="blue_dk")

    # Graceful sweeping swan-like sea-serpent S-neck arching out from chest, sweeping back & cradling head
    body.tag = "neck"
    _loft_curved_neck(
        body,
        [
            ((0.0, -0.14, 0.21), 0.186, 0.162),
            ((0.0, -0.37, 0.34), 0.152, 0.136),
            ((0.0, -0.52, 0.50), 0.128, 0.116),
            ((0.0, -0.47, 0.68), 0.112, 0.104),
            ((0.0, -0.36, 0.84), 0.102, 0.096),
            ((0.0, -0.38, 0.96), 0.098, 0.092),
            ((0.0, -0.45, 1.05), 0.096, 0.090),
        ],
        pal_front="cream",
        pal_back="blue",
        front_indices=(0, 1, 2, 13, 14, 15),
        segs=16,
        cap_start="cream",
        cap_end="blue",
    )

    # Sea-plesiosaur hull + smooth strictly symmetric cream underbelly + wider iconic studded grey shell with rounded knobs
    body.tag = "body"
    hull_pts = [
        ((0.0, -0.26, 0.19), 0.17, 0.118),
        ((0.0, -0.14, 0.20), 0.31, 0.174),
        ((0.0, -0.02, 0.20), 0.42, 0.194),
        ((0.0, 0.18, 0.20), 0.44, 0.194),
        ((0.0, 0.38, 0.19), 0.34, 0.164),
        ((0.0, 0.52, 0.17), 0.20, 0.118),
    ]
    hull_rings = []
    for pos_t, rx, rz in hull_pts:
        cx, cy, cz = pos_t
        ring = []
        for i in range(16):
            th = -math.pi / 2 + 2.0 * math.pi * i / 16
            ring.append(Vector((cx + rx * math.cos(th), cy, cz + rz * math.sin(th))))
        hull_rings.append(ring)
    body.loft(
        hull_rings,
        lambda _k, i: "cream" if i in (0, 1, 2, 13, 14, 15) else "blue",
        cap_start="cream",
        cap_end="blue_dk",
    )

    shell_c = Vector((0.0, 0.19, 0.32))
    body.sphere(shell_c, 0.482, 0.470, 0.340, "shell", segs=16, rings=7)
    # Scalloped wavy grey shell rim (10-lobe scalloped wave around the wider shell base)
    scallop_rings = []
    n_sc = 20
    for k_ang in range(n_sc):
        th = 2.0 * math.pi * k_ang / n_sc
        wave = 0.036 * math.cos(10.0 * th)
        rx_s = 0.486 + wave
        ry_s = 0.474 + wave
        rad_v = Vector((rx_s * math.cos(th), ry_s * math.sin(th), 0.0))
        tan_v = Vector((-rx_s * math.sin(th), ry_s * math.cos(th), 0.0))
        u_r, v_r = core.ortho_frame(tan_v, rad_v)
        z_rim = 0.238 + 0.016 * math.sin(10.0 * th)
        scallop_rings.append(core.axis_ring(Vector((0.0, 0.19, z_rim)) + rad_v, u_r, v_r, 0.044, 0.048, 5))
    body.loft(scallop_rings, "shell_hi", closed=True)

    bump_specs = (
        (0.0, 0.18, 0.62, 0.0, 0.0, 0.155, 0.114),
        (0.0, -0.05, 0.54, 0.0, -0.05, 0.124, 0.094),
        (0.0, 0.41, 0.54, 0.0, 0.05, 0.124, 0.094),
        (0.27, 0.08, 0.53, 0.09, -0.02, 0.118, 0.090),
        (-0.27, 0.08, 0.53, -0.09, -0.02, 0.118, 0.090),
        (0.28, 0.31, 0.52, 0.10, 0.03, 0.118, 0.090),
        (-0.28, 0.31, 0.52, -0.10, 0.03, 0.118, 0.090),
        (0.20, 0.48, 0.45, 0.07, 0.08, 0.098, 0.076),
        (-0.20, 0.48, 0.45, -0.07, 0.08, 0.098, 0.076),
        (0.40, 0.19, 0.43, 0.08, 0.0, 0.088, 0.068),
        (-0.40, 0.19, 0.43, -0.08, 0.0, 0.088, 0.068),
    )
    for bx, by, bz, dx, dy, dz, br in bump_specs:
        tip_v = Vector((bx + dx * 0.65, by + dy * 0.65, bz + dz * 0.65))
        body.cone((bx, by, bz - 0.03), tip_v, br * 1.15, "shell_hi", segs=8, r_tip=br * 0.90)
        body.sphere(tip_v, br * 0.95, br * 0.95, br * 0.78, "shell_hi", segs=8, rings=4)

    # Broad sweeping wing-like blue sea-flippers cleanly seated into torso sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.30 * side, -0.05, 0.165), 0.122, 0.124, 0.084, "blue", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.31 * side, -0.04, 0.16), 0.104, 0.114, 0.074, "blue", segs=8, rings=5)
        _add_curved_blade(
            body,
            Vector((0.29 * side, -0.04, 0.16)),
            Vector((0.63 * side, 0.12, 0.094)),
            Vector((0.94 * side, 0.46, 0.020)),
            0.295,
            0.390,
            0.064,
            "blue",
            "cream",
            up_hint=Vector((0, 0, 1)),
        )
        # Trailing scalloped fin lobes seated flush along outer flipper edge
        for f_u, f_r in ((0.42, 0.056), (0.68, 0.048)):
            p_sc = Vector((0.29 * side, -0.04, 0.16)).lerp(Vector((0.94 * side, 0.46, 0.020)), f_u) + Vector((-0.055 * side, 0.048, 0.004))
            body.sphere(p_sc, f_r, f_r * 1.15, f_r * 0.52, "blue", segs=7, rings=4)
        body.limb(
            [
                ((0.29 * side, -0.05, 0.16), 0.066, 0.046),
                ((0.60 * side, 0.11, 0.094), 0.052, 0.034),
                ((0.85 * side, 0.37, 0.028), 0.028, 0.018),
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
# 9. PSYJOE (#065 Alakazam) — ~1.50 m regal golden psychic sage with brown armor, flowing moustache & twin silver spoons
# ======================================================================================
def build_psyjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "gold": "#ecc438",
        "gold_hi": "#fae062",
        "gold_dk": "#bc941c",
        "brown": "#6c4424",
        "brown_hi": "#8a5a32",
        "brown_dk": "#4a2c14",
        "spoon": "#dce6f2",
        "spoon_sh": "#9eb0c8",
        "nail": "#f6f0de",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.060, 1.070)
    head_r = (0.172, 0.166, 0.154)
    face_s = (0.84, 0.80)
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
        protrude=0.006,
        segs=16,
        rings=10,
    )

    # Angular fox-like psychic cranium: clean forehead framing Joe, tapered pointed fox muzzle below chin,
    # cheek flares, dual upward cranial brow-horns & tall swept-back golden fox-ears
    body.tag = "head"
    fox_muzzle = [
        Vector((-0.095, -0.140, 0.960)),
        Vector((-0.048, -0.220, 0.946)),
        Vector((0.000, -0.268, 0.930)),
        Vector((0.048, -0.220, 0.946)),
        Vector((0.095, -0.140, 0.960)),
        Vector((0.068, -0.132, 0.902)),
        Vector((0.000, -0.236, 0.896)),
        Vector((-0.068, -0.132, 0.902)),
    ]
    body.bevel_plate(fox_muzzle, Vector((0.0, 0.085, 0.016)), "gold_hi", "gold_dk", pal_rim="gold", bevel=0.22)
    for side in (1, -1):
        # Sharp fox-cheek flares framing the lower jaw
        _add_curved_blade(
            body,
            Vector((0.105 * side, -0.080, 1.015)),
            Vector((0.175 * side, -0.045, 1.025)),
            Vector((0.238 * side, 0.005, 1.055)),
            0.048,
            0.036,
            0.016,
            "gold_hi",
            "gold_dk",
            up_hint=Vector((0, -1, 0.2)),
        )
        # Dual upward cranial brow-horns seated deeply into upper forehead/temples (base inside skull!)
        body.sphere((0.058 * side, -0.092, 1.135), 0.040, 0.040, 0.040, "gold", segs=8, rings=5)
        _add_curved_blade(
            body,
            Vector((0.054 * side, -0.095, 1.130)),
            Vector((0.088 * side, -0.085, 1.245)),
            Vector((0.118 * side, -0.055, 1.355)),
            0.048,
            0.034,
            0.018,
            "gold_hi",
            "gold",
            up_hint=Vector((0, -1, 0.25)),
        )

    # Tall sharp swept-back golden fox-ears with dark-brown inner recesses deeply seated in skull
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        body.sphere((0.084 * side, -0.025, 1.115), 0.060, 0.058, 0.054, "gold", segs=8, rings=5)
        _add_curved_blade(
            body,
            Vector((0.078 * side, -0.025, 1.100)),
            Vector((0.195 * side, 0.035, 1.285)),
            Vector((0.300 * side, 0.115, 1.475)),
            0.094,
            0.064,
            0.040,
            "gold",
            "gold_dk",
            up_hint=Vector((0, -1, 0.15)),
        )
        _add_curved_blade(
            body,
            Vector((0.084 * side, -0.042, 1.110)),
            Vector((0.184 * side, 0.018, 1.265)),
            Vector((0.265 * side, 0.085, 1.410)),
            0.052,
            0.034,
            0.016,
            "brown",
            "brown_dk",
            up_hint=Vector((0, -1, 0.15)),
        )

    # Magnificent long flowing sweeping golden sage moustache cascading gracefully outward & downward
    # Rooted deeply in pointed fox muzzle below Joe's chin (100% L/R symmetric coloring, zero clipping!)
    body.tag = "head"
    for side in (1, -1):
        m_pts = [
            Vector((0.008 * side, -0.185, 0.922)),
            Vector((0.048 * side, -0.238, 0.910)),
            Vector((0.132 * side, -0.235, 0.878)),
            Vector((0.205 * side, -0.205, 0.812)),
            Vector((0.245 * side, -0.175, 0.715)),
            Vector((0.262 * side, -0.152, 0.615)),
            Vector((0.278 * side, -0.132, 0.525)),
            Vector((0.295 * side, -0.112, 0.455)),
        ]
        m_dense = core.catmull(m_pts, samples=3)
        m_rads = [0.020, 0.028, 0.034, 0.035, 0.032, 0.025, 0.016, 0.005]
        m_rings = []
        m_cnt = len(m_dense)
        for idx_m, pm in enumerate(m_dense):
            u_m = idx_m / max(1, m_cnt - 1)
            f_idx = u_m * (len(m_rads) - 1)
            i0 = min(len(m_rads) - 2, int(f_idx))
            frac = f_idx - i0
            rad_m = m_rads[i0] * (1.0 - frac) + m_rads[i0 + 1] * frac
            tan_m = m_dense[min(idx_m + 1, m_cnt - 1)] - m_dense[max(idx_m - 1, 0)]
            if tan_m.length < 1e-6:
                tan_m = Vector((0, 0, -1))
            tan_m.normalize()
            fwd = Vector((0.0, -1.0, 0.0))
            fwd = fwd - tan_m * fwd.dot(tan_m)
            if fwd.length < 1e-4:
                fwd = Vector((0.0, 0.0, 1.0)) - tan_m * tan_m.z
            fwd.normalize()
            lat = tan_m.cross(fwd).normalized()
            m_rings.append(core.axis_ring(pm, lat, fwd, rad_m * 1.32, rad_m * 0.72, 6))
        body.loft(
            m_rings,
            lambda k, _i: "gold_hi" if k >= m_cnt // 2 else "gold",
            closed=True,
            cap_start="gold",
            cap_end="gold_hi",
        )

    # Regal athletic golden psychic sage torso with sculpted chocolate-brown chest carapace & pointed shoulder pauldrons
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.39, 0.03, 0.156, 0.124, 0.132),
            (0.50, 0.02, 0.120, 0.102, 0.108),
            (0.60, 0.005, 0.134, 0.112, 0.116),
            (0.70, -0.010, 0.210, 0.152, 0.158),
            (0.81, -0.020, 0.252, 0.168, 0.172),
            (0.89, -0.030, 0.168, 0.126, 0.136),
            (0.97, -0.048, 0.108, 0.096, 0.104),
        ],
        pf=0.92,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 16) for z in torso_sec.z],
        lambda k, _i: "brown" if k in (3, 4) else ("brown_dk" if k == 2 else "gold"),
        cap_start="gold_dk",
        cap_end="gold",
    )
    # Smooth neck bridge into head
    body.limb(
        [((0.0, -0.042, 0.94), 0.104, 0.094), ((0.0, -0.054, 1.03), 0.098, 0.092)],
        "gold",
        segs=12,
        cap_start="gold",
        cap_end="gold",
    )
    body.sphere((0.0, 0.02, 0.42), 0.158, 0.126, 0.096, "gold", segs=12, rings=6)

    # Sculpted symmetric chocolate-brown chest breastplate & flared pointed shoulder pauldrons
    chest_plate = [
        Vector((-0.185, -0.125, 0.855)),
        Vector((0.0, -0.168, 0.862)),
        Vector((0.185, -0.125, 0.855)),
        Vector((0.178, -0.145, 0.695)),
        Vector((0.0, -0.176, 0.645)),
        Vector((-0.178, -0.145, 0.695)),
    ]
    body.bevel_plate(chest_plate, Vector((0.0, 0.150, -0.006)), "brown", "brown_dk", pal_rim="brown_dk", bevel=0.22)
    # Crisp sternum center ridge
    body.bevel_plate(
        [
            Vector((-0.115, -0.148, 0.830)),
            Vector((0.0, -0.176, 0.838)),
            Vector((0.115, -0.148, 0.830)),
            Vector((0.095, -0.164, 0.725)),
            Vector((0.0, -0.184, 0.692)),
            Vector((-0.095, -0.164, 0.725)),
        ],
        Vector((0.0, 0.065, 0.0)),
        "brown_hi",
        "brown_dk",
        pal_rim="brown",
        bevel=0.20,
    )

    for side in (1, -1):
        body.sphere((0.215 * side, -0.015, 0.805), 0.082, 0.078, 0.070, "brown", segs=10, rings=6)
        _add_curved_blade(
            body,
            Vector((0.155 * side, -0.020, 0.825)),
            Vector((0.275 * side, -0.015, 0.875)),
            Vector((0.390 * side, 0.005, 0.915)),
            0.102,
            0.072,
            0.038,
            "brown_hi",
            "brown_dk",
            up_hint=Vector((0, -0.6, 0.8)),
        )

    def _big_psy_spoon(hand_pos: Vector, s: int):
        """Gleaming curved silver psychic spoon firmly gripped in hand."""
        hx, hy, hz = hand_pos
        bot_p = Vector((hx + 0.010 * s, hy + 0.038, hz - 0.165))
        grip_p = Vector((hx, hy, hz))
        bend_p = Vector((hx + 0.014 * s, hy - 0.042, hz + 0.135))
        neck_p = Vector((hx + 0.032 * s, hy - 0.086, hz + 0.245))
        bowl_base = Vector((hx + 0.042 * s, hy - 0.104, hz + 0.292))
        prev_mk = body.mat_kind
        body.mat_kind = "metal"
        body.limb(
            [(bot_p, 0.016, 0.013), (grip_p, 0.017, 0.014), (bend_p, 0.015, 0.012), (neck_p, 0.013, 0.010), (bowl_base, 0.021, 0.014)],
            "spoon",
            segs=8,
            cap_start="spoon_sh",
            cap_end="spoon",
            smooth_path=True,
        )
        bowl_center = Vector((hx + 0.050 * s, hy - 0.125, hz + 0.408))
        u = Vector((0.94, 0.28 * s, 0.08 * s)).normalized()
        v = Vector((-0.08 * s, -0.24, 0.96)).normalized()
        n_f = u.cross(v).normalized()
        if n_f.y > 0:
            n_f = -n_f
        n_b = -n_f
        rows_out = []
        rows_in = []
        specs = [(-0.118, 0.025, 0.005), (-0.060, 0.066, -0.020), (0.0, 0.078, -0.025), (0.062, 0.064, -0.017), (0.118, 0.024, 0.005)]
        for dv, hw, dish in specs:
            p_mid = bowl_center + v * dv
            l_pt = p_mid - u * hw + n_f * 0.005
            c_pt = p_mid + n_f * dish
            r_pt = p_mid + u * hw + n_f * 0.005
            rows_out.append([l_pt, c_pt, r_pt])
            rows_in.append([l_pt + n_b * 0.018, c_pt + n_b * 0.026, r_pt + n_b * 0.018])
        body.shell(rows_out, rows_in, "spoon", "spoon_sh", pal_rim="spoon")
        body.mat_kind = prev_mk

    # Articulated arms with sculpted chocolate-brown forearm & elbow armor plates gripping twin silver spoons
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh_in = Vector((0.185 * side, -0.015, 0.805))
        sh = Vector((0.235 * side, -0.020, 0.798))
        el = Vector((0.345 * side, -0.055, 0.675))
        fa = Vector((0.335 * side, -0.165, 0.755))
        wr = Vector((0.305 * side, -0.255, 0.830))
        body.limb(
            [
                (sh_in, 0.060, 0.058),
                (sh, 0.054, 0.052),
                (el, 0.046, 0.046),
                (fa, 0.064, 0.064),
                (wr, 0.046, 0.046),
            ],
            lambda k, _i: "gold" if k < 2 else ("brown_hi" if k == 2 else "brown"),
            segs=10,
            cap_start="brown",
            cap_end="brown_dk",
            smooth_path=False,
        )
        # Crisp articulated elbow armor spur & forearm bracer flare
        body.sphere(el, 0.058, 0.058, 0.056, "brown_dk", segs=8, rings=5)
        body.cone(el + Vector((0.0, 0.015, 0.0)), el + Vector((0.042 * side, 0.085, -0.045)), 0.030, "brown_hi", segs=6, r_tip=0.005)

        # Articulated golden hand + 3 curled fingers & thumb firmly gripping spoon handle
        hand_p = Vector((0.302 * side, -0.270, 0.842))
        body.sphere(hand_p, 0.045, 0.046, 0.042, "gold_hi", segs=8, rings=5)
        for dz in (-0.017, 0.0, 0.017):
            f_base = hand_p + Vector((0.010 * side, -0.022, dz))
            f_mid = hand_p + Vector((-0.006 * side, -0.044, dz + 0.002))
            f_tip = hand_p + Vector((-0.022 * side, -0.032, dz))
            body.limb([(f_base, 0.012, 0.012), (f_mid, 0.010, 0.010), (f_tip, 0.004, 0.004)], "gold", segs=5, cap_start="gold", cap_end="nail")
        body.cone(hand_p + Vector((-0.018 * side, -0.006, 0.024)), hand_p + Vector((0.004 * side, -0.030, 0.036)), 0.012, "gold_hi", segs=5, r_tip=0.005)
        _big_psy_spoon(hand_p, side)

    # Athletic angled golden legs grounded at Z=0 with clean sculpted brown knee & shin armor plates (zero clipping!)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hip_p = Vector((0.140 * side, 0.015, 0.425))
        knee_p = Vector((0.205 * side, -0.105, 0.275))
        ankle_p = Vector((0.165 * side, 0.028, 0.120))
        foot_p = Vector((0.160 * side, -0.020, 0.042))
        body.sphere(hip_p, 0.098, 0.100, 0.094, "gold", segs=10, rings=6)
        body.limb(
            [
                (hip_p, 0.092, 0.096),
                (knee_p, 0.068, 0.072),
                (ankle_p, 0.056, 0.060),
                (foot_p, 0.050, 0.054),
            ],
            "gold",
            segs=10,
            cap_start="gold",
            cap_end="gold_dk",
            smooth_path=False,
        )
        # Clean sculpted brown knee & shin armor cuff wrapping cleanly around the lower leg (zero clipping!)
        body.sphere(knee_p + Vector((0.0, -0.022, 0.008)), 0.068, 0.068, 0.072, "brown_hi", segs=8, rings=5)
        body.cone(
            knee_p + Vector((0.0, -0.028, 0.012)),
            knee_p + Vector((0.0, -0.075, 0.055)),
            0.048,
            "brown",
            segs=6,
            r_tip=0.010,
        )
        shin_mid = knee_p.lerp(ankle_p, 0.45)
        shin_bot = knee_p.lerp(ankle_p, 0.85)
        body.limb(
            [
                (knee_p + Vector((0.0, -0.006, -0.010)), 0.074, 0.076),
                (shin_mid + Vector((0.0, -0.008, 0.0)), 0.072, 0.074),
                (shin_bot + Vector((0.0, -0.004, 0.0)), 0.062, 0.064),
            ],
            lambda k, _i: "brown_hi" if k == 0 else "brown",
            segs=8,
            cap_start="brown_dk",
            cap_end="brown_dk",
            smooth_path=False,
        )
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
        ("Root", None, (0.0, 0.0, 0.38), (0.0, 0.0, 0.58)),
        ("Body", "Root", (0.0, 0.0, 0.58), (0.0, -0.03, 0.90)),
        ("Head", "Body", (0.0, -0.03, 0.90), (0.0, -0.06, 1.22)),
        ("Ear.L", "Head", (0.084, -0.025, 1.115), (0.300, 0.115, 1.475)),
        ("Ear.R", "Head", (-0.084, -0.025, 1.115), (-0.300, 0.115, 1.475)),
        ("Arm.L", "Body", (0.22, -0.02, 0.80), (0.302, -0.26, 0.84)),
        ("Arm.R", "Body", (-0.22, -0.02, 0.80), (-0.302, -0.26, 0.84)),
        ("Leg.L", "Root", (0.145, 0.015, 0.425), (0.165, -0.04, 0.03)),
        ("Leg.R", "Root", (-0.145, 0.015, 0.425), (-0.165, -0.04, 0.03)),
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
        "red": "#e33f22",
        "red_hi": "#f26129",
        "red_dk": "#a82412",
        "yellow": "#f5c842",
        "yellow_hi": "#fae066",
        "beak": "#f6c83b",
        "beak_dk": "#d4981c",
        "flame_out": "#ea481c",
        "flame_collar": "#f59e24",
        "flame_tip": "#fde047",
        "shackle": "#222733",
        "shackle_hi": "#4b556b",
        "claw": "#f7f0dc",
    }
    tags = ["root", "body", "head", "collar_a", "collar_b", "tail", "flame_tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.08, 0.96)
    head_r = (0.180, 0.176, 0.150)
    face_s = (1.12, 1.04)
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
        segs=16,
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
            w_cur = max(0.006, (w_base * (1.0 - 0.15 * u) + w_mid * math.sin(math.pi * min(1.0, u * 0.88))) * (1.0 - 0.88 * (u ** 2.1)))
            t_cur = max(0.004, thick * (1.0 - 0.72 * (u ** 1.7)))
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
            if pal_tip is not None and u_k >= 0.65:
                return pal_tip
            return pal_top if idx in (0, 1, 2, 3) else pal_bot

        vr = body.loft(rings, _fpal, cap_start=pal_bot)
        tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else Vector((0.0, 0.0, 1.0))
        body.fan(vr[-1], pts[-1] + tan_end * max(0.006, w_mid * 0.08), pal_tip or pal_top)

    # Fierce Gen-1 Magmar flame-duck head: sculpted crimson brow, wide duck-like golden fire bill below chin,
    # and bold sculpted double rounded forehead flame-domes deeply seated inside skull!
    _add_sculpted_brow(body, head_c, head_r, face_s, "red_hi", arch_z=0.020, ridge_r=0.028, fwd=0.020, dip=0.012, flare_x=0.96)
    body.tag = "head"

    # Wide sculpted golden-yellow duck-like fire bill cleanly seated in neck/jaw below Joe's chin (zero clipping)
    bill_rings = [
        core.ellipse_ring(0.0, -0.09, 0.814, 0.088, 0.046, 12),
        core.ellipse_ring(0.0, -0.19, 0.810, 0.100, 0.046, 12),
        core.ellipse_ring(0.0, -0.28, 0.802, 0.094, 0.038, 12),
        core.ellipse_ring(0.0, -0.35, 0.792, 0.068, 0.026, 12),
    ]
    body.loft(
        bill_rings,
        lambda _k, i: "beak_dk" if i in (0, 11) else "beak",
        closed=True,
        cap_start="beak_dk",
        cap_end="beak",
    )
    body.sphere((0.0, -0.22, 0.784), 0.080, 0.086, 0.030, "beak_dk", segs=10, rings=4)

    # Bold sculpted double rounded forehead flame-domes deeply seated in skull (unified Gen-1 Magmar domes!)
    for side, c_tag in ((1, "collar_a"), (-1, "collar_b")):
        body.tag = "head"
        body.sphere((0.078 * side, -0.072, 1.068), 0.096, 0.094, 0.084, "red", segs=12, rings=6)
        body.tag = c_tag
        dome_sec = core.Sec(
            [
                (1.035, -0.075, 0.074, 0.072, 0.072),
                (1.088, -0.068, 0.104, 0.100, 0.098),
                (1.148, -0.048, 0.102, 0.098, 0.096),
                (1.202, -0.012, 0.076, 0.076, 0.072),
                (1.238, 0.036, 0.042, 0.044, 0.040),
                (1.258, 0.076, 0.018, 0.020, 0.018),
            ]
        )
        dome_rings = [[p + Vector((0.090 * side, 0.0, 0.0)) for p in dome_sec.ring(z, 12)] for z in dome_sec.z]
        body.loft(
            dome_rings,
            lambda k, _i: "flame_collar" if k >= 4 else ("flame_out" if k == 3 else ("red_hi" if k >= 1 else "red")),
            closed=True,
            cap_start="red",
            cap_end="flame_tip",
        )
    # Center rear crown flame bridge tying the two domes smoothly into nape
    body.tag = "head"
    body.sphere((0.0, 0.015, 1.075), 0.084, 0.080, 0.074, "red_hi", segs=10, rings=5)

    # Muscular crimson-and-tangerine titan torso with strictly symmetric golden-yellow belly/chest contour
    body.tag = "body"
    segs_t = 16
    torso_sec = core.Sec(
        [
            (0.28, 0.03, 0.205, 0.186, 0.198),
            (0.37, 0.03, 0.268, 0.242, 0.248),
            (0.47, 0.02, 0.292, 0.262, 0.266),
            (0.57, 0.01, 0.270, 0.238, 0.244),
            (0.67, 0.00, 0.248, 0.214, 0.222),
            (0.75, -0.015, 0.214, 0.182, 0.194),
            (0.81, -0.030, 0.160, 0.136, 0.146),
        ],
        pf=0.90,
        pb=1.0,
    )
    belly_w3 = core.ring_front_set(segs_t, 3)
    belly_w2 = core.ring_front_set(segs_t, 2)
    belly_w1 = core.ring_front_set(segs_t, 1)

    def _magma_torso_pal(k: int, i: int) -> str:
        if k in (1, 2) and i in belly_w3:
            return "yellow"
        if k == 3 and i in belly_w2:
            return "yellow"
        if k == 4 and i in belly_w1:
            return "yellow"
        return "red_dk" if i in (7, 8) else "red"

    body.loft([torso_sec.ring(z, segs_t) for z in torso_sec.z], _magma_torso_pal, closed=True, cap_start="red_dk", cap_end="red")
    # Crisp dorsal flame-fin ridges along the spine
    for bz, bh in ((0.41, 0.068), (0.53, 0.078), (0.65, 0.070)):
        body.cone((0.0, 0.22, bz), (0.0, 0.37, bz + bh), 0.056, "red_dk", segs=6)

    # Strong neck bridge + thick layered jagged golden-yellow flame collar ruff framing the broad shoulders
    body.limb(
        [((0.0, -0.02, 0.76), 0.146, 0.134), ((0.0, -0.06, 0.86), 0.128, 0.116)],
        "red",
        segs=12,
        cap_start="red",
        cap_end="red",
    )
    body.sphere((0.0, -0.030, 0.742), 0.186, 0.162, 0.052, "flame_out", segs=14, rings=5)
    # Outer ring of 10 overlapping sculpted golden-amber flame collar tongues flaring out over shoulders
    for idx in range(10):
        ra = math.radians(idx * 36.0 + 18.0)
        sx_a, cy_a = math.sin(ra), -math.cos(ra)
        # Keep front center dipped cleanly below the golden duck bill while shoulders & nape flare upward
        is_front = cy_a < -0.30
        z_dip = 0.086 if is_front else 0.0
        rb = (sx_a * 0.165, -0.030 + cy_a * 0.145, 0.720 - z_dip * 0.4)
        rm = (sx_a * 0.268, -0.030 + cy_a * 0.222, 0.800 - z_dip * 0.8)
        rt = (sx_a * 0.325, -0.030 + cy_a * 0.258, 0.888 - z_dip * 1.1)
        _flame_tongue(
            [rb, rm, rt],
            0.132,
            0.118,
            0.032,
            "flame_collar",
            "flame_out",
            "flame_tip",
            up_hint=Vector((-sx_a, -cy_a, 0.40)).normalized(),
        )
    # Inner crown tier of 8 bright golden-yellow jagged collar tips framing shoulders & side-neck
    for idx in range(8):
        ra = math.radians(idx * 45.0)
        sx_a, cy_a = math.sin(ra), -math.cos(ra)
        if cy_a < -0.50:
            continue  # leave front open for the golden duck bill!
        z_dip = 0.038 if cy_a < -0.15 else 0.0
        rb = (sx_a * 0.140, -0.035 + cy_a * 0.120, 0.750 - z_dip * 0.3)
        rm = (sx_a * 0.215, -0.035 + cy_a * 0.180, 0.830 - z_dip * 0.8)
        rt = (sx_a * 0.248, -0.035 + cy_a * 0.205, 0.912 - z_dip * 1.1)
        _flame_tongue(
            [rb, rm, rt],
            0.102,
            0.092,
            0.026,
            "flame_tip",
            "flame_collar",
            "flame_tip",
            up_hint=Vector((-sx_a, -cy_a, 0.40)).normalized(),
        )

    # Powerful clawed arms with golden deltoids, dark-bracelet cuffs & 3-clawed hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.220 * side, -0.015, 0.710), 0.112, 0.104, 0.098, "red_hi", segs=10, rings=5)
        body.tag = tag
        body.sphere((0.232 * side, -0.015, 0.710), 0.104, 0.096, 0.090, "red_hi", segs=10, rings=5)
        body.limb(
            [
                ((0.235 * side, -0.015, 0.710), 0.088, 0.088),
                ((0.326 * side, -0.075, 0.618), 0.076, 0.076),
                ((0.268 * side, -0.215, 0.558), 0.068, 0.068),
            ],
            "red",
            segs=10,
            cap_start="red_hi",
            cap_end="red",
            smooth_path=False,
        )
        for fx, fy, fz in ((0.295 * side, -0.075, 0.640), (0.305 * side, -0.138, 0.588)):
            body.cone((fx, fy, fz), (fx + 0.068 * side, fy - 0.01, fz + 0.036), 0.034, "red_dk", segs=6)
        add_faceted_ring(body, (0.272 * side, -0.188, 0.568), (0.65, 0.25 * side, 0.0), 0.072, 0.026, "shackle", segs=12, tube_segs=5)
        body.sculpted_claw_hand(
            wrist=(0.268 * side, -0.215, 0.558),
            forward=(-0.18 * side, -0.94, -0.24),
            up=(0.06 * side, 0.24, 0.97),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.058,
            pal_hand="red_dk",
            pal_claw="claw",
            fingers=3,
        )

    # Sturdy muscular crimson bipedal legs with golden knee-flame accents, studded dark ankle cuffs & 2-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.175, 0.34, 0.18, 0.138, 0.104, 0.082, "red", "red_dk", "claw", (0.156, 0.198, 0.070), 2)
        body.sphere((0.184 * side, -0.042, 0.185), 0.076, 0.074, 0.062, "yellow", segs=8, rings=4)
        add_faceted_ring(body, (0.182 * side, -0.014, 0.110), (math.pi * 0.5, 0.0, 0.0), 0.092, 0.026, "shackle", segs=12, tube_segs=5)
        for s_ang in (0.0, math.pi * 0.5, math.pi, math.pi * 1.5):
            sx_s = 0.182 * side + math.cos(s_ang) * 0.100
            sy_s = -0.014 + math.sin(s_ang) * 0.100
            body.sphere((sx_s, sy_s, 0.110), 0.018, 0.018, 0.018, "shackle_hi", segs=6, rings=4)

    # Muscular crimson S-curved tail solidly anchored into rump + sweeping multi-tongued blazing flame tail
    body.tag = "tail"
    body.sphere((0.0, 0.16, 0.37), 0.116, 0.116, 0.108, "red", segs=10, rings=5)
    body.tail(
        [
            ((0.0, 0.16, 0.37), 0.112, 0.112),
            ((0.17, 0.43, 0.32), 0.086, 0.086),
            ((0.37, 0.54, 0.48), 0.068, 0.068),
            ((0.42, 0.42, 0.74), 0.054, 0.054),
        ],
        "red",
        segs=10,
        cap_start="red_dk",
        cap_end="flame_out",
        smooth_path=False,
    )
    body.tag = "flame_tail"
    _add_layered_flame(body, Vector((0.42, 0.42, 0.73)), height=0.54, radius=0.205, pal_out="flame_out", pal_in="flame_tip")
    for tx_o, ty_o, tz_o, p_o in (
        ((0.42, 0.42, 0.74), (0.50, 0.50, 0.98), (0.48, 0.54, 1.24), "flame_collar"),
        ((0.42, 0.42, 0.74), (0.34, 0.52, 0.96), (0.30, 0.56, 1.18), "flame_out"),
        ((0.42, 0.42, 0.74), (0.52, 0.34, 0.94), (0.54, 0.28, 1.14), "flame_tip"),
    ):
        _flame_tongue(
            [tx_o, ty_o, tz_o],
            0.095,
            0.105,
            0.032,
            p_o,
            "flame_out",
            "flame_tip",
            up_hint=Vector((0.0, -1.0, 0.2)),
        )

    core.finalize(body, mat_pal, col, seed=1002, jitter=0.026, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.32), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.03, 0.80)),
        ("Head", "Body", (0.0, -0.04, 0.80), (0.0, -0.06, 1.15)),
        ("FlameCollarA", "Head", (0.078, -0.05, 1.10), (0.10, 0.02, 1.30)),
        ("FlameCollarB", "Head", (-0.078, -0.05, 1.10), (-0.10, 0.02, 1.30)),
        ("Tail", "Body", (0.0, 0.16, 0.37), (0.42, 0.42, 0.74)),
        ("FlameTail", "Tail", (0.42, 0.42, 0.73), (0.42, 0.42, 1.20)),
        ("Arm.L", "Body", (0.23, -0.015, 0.71), (0.268, -0.215, 0.558)),
        ("Arm.R", "Body", (-0.23, -0.015, 0.71), (-0.268, -0.215, 0.558)),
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
    head_c = (0.0, -0.14, 1.12)
    head_r = (0.184, 0.192, 0.156)
    face_s = (1.10, 1.02)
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
        segs=12,
        rings=7,
    )

    # Friendly warm-amber dragon cranium: crisp faceted brow, broad friendly dragon snout, horn & curving antennae
    body.tag = "head"
    for side in (1, -1):
        body.limb(
            [
                ((0.0, -0.320, 1.210), 0.018, 0.016),
                ((0.088 * side, -0.295, 1.225), 0.022, 0.020),
                ((0.155 * side, -0.215, 1.205), 0.020, 0.018),
                ((0.165 * side, -0.125, 1.175), 0.016, 0.016),
            ],
            "amber",
            segs=5,
            cap_start="amber",
            cap_end="amber",
            smooth_path=False,
        )
    _add_lower_snout(body, head_c, head_r, face_s, "amber", "cream", proj=0.080, width_s=1.00, depth_z=0.048, nostril_pal=None)
    body.tag = "head"
    body.cone((0.0, -0.18, 1.24), (0.0, -0.24, 1.38), (0.028, 0.006), "horn", segs=6)
    for side in (1, -1):
        body.sphere((0.146 * side, -0.145, 1.065), 0.072, 0.070, 0.054, "amber", segs=8, rings=4)
        body.sphere((0.078 * side, -0.09, 1.250), 0.028, 0.028, 0.024, "amber", segs=6, rings=3)
        body.limb(
            [
                ((0.078 * side, -0.09, 1.250), 0.022, 0.022),
                ((0.120 * side, -0.03, 1.365), 0.017, 0.017),
                ((0.190 * side, -0.04, 1.485), 0.014, 0.014),
                ((0.295 * side, -0.12, 1.565), 0.011, 0.011),
                ((0.390 * side, -0.22, 1.575), 0.008, 0.008),
                ((0.432 * side, -0.285, 1.525), 0.007, 0.007),
            ],
            "gold",
            segs=6,
            cap_start="amber",
            cap_end="gold",
            smooth_path=False,
        )
        body.sphere((0.432 * side, -0.285, 1.525), 0.012, 0.012, 0.012, "gold", segs=6, rings=3)

    # Crisp faceted pear-shaped golden-orange dragon body with strictly L/R symmetric flush cream segmented belly
    body.tag = "body"
    segs = 14
    torso_sec = core.Sec(
        [
            (0.22, 0.04, 0.285, 0.258, 0.268),
            (0.30, 0.03, 0.356, 0.330, 0.316),
            (0.38, 0.03, 0.370, 0.344, 0.328),
            (0.47, 0.02, 0.344, 0.318, 0.302),
            (0.57, 0.01, 0.292, 0.268, 0.262),
            (0.67, 0.00, 0.236, 0.212, 0.216),
            (0.76, -0.02, 0.190, 0.170, 0.178),
            (0.85, -0.04, 0.152, 0.134, 0.144),
        ],
        pf=0.92,
        pb=1.0,
    )
    belly_wide = core.ring_front_set(segs, 3)
    belly_narrow = core.ring_front_set(segs, 2)

    def draco_torso_pal(k: int, i: int) -> str:
        is_front = (k <= 4 and i in belly_wide) or (k >= 5 and i in belly_narrow)
        if is_front:
            return "cream_line" if k in (1, 3, 5) else "cream"
        return "amber"

    body.loft([torso_sec.ring(z, segs) for z in torso_sec.z], draco_torso_pal, closed=True, cap_start="amber", cap_end="amber")

    _loft_curved_neck(
        body,
        [
            ((0.0, -0.04, 0.81), 0.156, 0.140),
            ((0.0, -0.08, 0.94), 0.136, 0.124),
            ((0.0, -0.12, 1.06), 0.124, 0.114),
        ],
        pal_front="cream",
        pal_back="amber",
        front_indices=(0, 1, 10, 11),
        segs=12,
        cap_start="amber",
        cap_end="amber",
    )

    # Bold curved bat-like teal-green webbed dragon wings solidly seated into back sockets (wrist & elbow hit exact spar)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = "body"
        body.limb(
            [
                ((0.06 * side, 0.12, 0.76), 0.066, 0.060),
                ((0.14 * side, 0.17, 0.83), 0.052, 0.046),
            ],
            "amber",
            segs=7,
            cap_start="amber",
            cap_end="amber",
            smooth_path=False,
        )
        body.tag = tag
        s_v = Vector((0.14 * side, 0.17, 0.83))
        e_v = Vector((0.36 * side, 0.27, 1.20))
        w_v = Vector((0.64 * side, 0.27, 1.24))
        t_v = Vector((0.84 * side, 0.24, 0.96))
        body.sphere(s_v, 0.044, 0.042, 0.040, "amber", segs=7, rings=4)
        lead_st = [s_v, s_v.lerp(e_v, 0.56), e_v, w_v, t_v]
        trail_st = [
            Vector((0.13 * side, 0.19, 0.71)),
            Vector((0.32 * side, 0.24, 0.75)),
            Vector((0.50 * side, 0.26, 0.77)),
            Vector((0.67 * side, 0.25, 0.81)),
            Vector((0.78 * side, 0.24, 0.86)),
        ]
        n_sp = 9
        lps, mps, tps = [], [], []
        out_rows, in_rows = [], []
        thick_w, spar_r, camber_w = 0.022, 0.034, 0.054
        for k in range(n_sp):
            u_k = k / (n_sp - 1)
            f = u_k * 4.0
            i0 = min(int(f), 3)
            lp = lead_st[i0].lerp(lead_st[i0 + 1], f - i0)
            tp = trail_st[i0].lerp(trail_st[i0 + 1], f - i0)
            if k % 2 == 1 and k < n_sp - 1:
                tp = tp.lerp(lp, 0.09)
            arch = math.sin(u_k * math.pi) * camber_w + camber_w * 0.20
            mp = lp.lerp(tp, 0.48) + Vector((0.0, -0.012, arch))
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
        spar_rads = [(lp, spar_r * (1.0 - 0.62 * ((k / (n_sp - 1)) ** 1.15)), spar_r * 0.94 * (1.0 - 0.62 * ((k / (n_sp - 1)) ** 1.15))) for k, lp in enumerate(lps)]
        body.limb(spar_rads, "amber", segs=6, cap_start="amber", cap_end="amber", smooth_path=False)
        thumb_b = e_v + Vector((0.010 * side, -0.020, 0.034))
        thumb_t = e_v + Vector((0.032 * side, -0.072, 0.098))
        body.cone(e_v, thumb_b, spar_r * 0.56, "amber", segs=5, r_tip=spar_r * 0.40)
        body.cone(thumb_b, thumb_t, spar_r * 0.40, "horn", segs=5)
        body.sphere(e_v, spar_r * 0.88, spar_r * 0.84, spar_r * 0.84, "amber", segs=6, rings=4)
        body.sphere(w_v, spar_r * 0.70, spar_r * 0.66, spar_r * 0.66, "amber", segs=6, rings=4)
        for k in (2, 4, 6, 8):
            body.limb(
                [(lps[k], spar_r * 0.48, spar_r * 0.48), (mps[k], spar_r * 0.38, spar_r * 0.38), (tps[k], spar_r * 0.24, spar_r * 0.24)],
                "amber",
                segs=5,
                cap_end="amber",
                smooth_path=False,
            )
        body.shell(out_rows, in_rows, "teal", "teal_dk", pal_rim="amber")

    # Plump friendly arms with 3-claw hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.205 * side, -0.02, 0.73), 0.076, 0.072, 0.070, "amber", segs=7, rings=4)
        body.limb(
            [
                ((0.21 * side, -0.02, 0.73), 0.068, 0.066),
                ((0.30 * side, -0.10, 0.65), 0.060, 0.058),
                ((0.25 * side, -0.23, 0.60), 0.052, 0.050),
            ],
            "amber",
            segs=7,
            cap_start="amber",
            cap_end="amber",
            smooth_path=False,
        )
        body.sculpted_claw_hand(
            wrist=(0.25 * side, -0.23, 0.60),
            forward=(-0.18 * side, -0.92, -0.28),
            up=(0.06 * side, 0.28, 0.95),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.048,
            pal_hand="amber",
            pal_claw="claw",
            fingers=3,
        )

    # Muscular clawed legs grounded at Z = 0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.215, 0.34, 0.175, 0.162, 0.114, 0.090, "amber", "amber", "claw", (0.178, 0.220, 0.082), 3)

    # Sturdy tapered cream-underside Dragonite tail (solidly seated, parented to Body)
    def _add_tail_seg(tag_name: str, pts_rads: list[tuple[tuple[float, float, float], float, float]], segs_t: int = 8):
        body.tag = tag_name
        rings_t = []
        m = len(pts_rads)
        under_set = core.ring_front_set(segs_t, 2)
        for idx, (pt, rx, ry) in enumerate(pts_rads):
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
            rings_t.append(core.axis_ring(p, u_ax, v_ax, rx, ry, segs_t, start=-math.pi * 0.5))
        body.loft(
            rings_t,
            lambda _k, i: "cream" if i in under_set else "amber",
            closed=True,
            cap_start="amber",
            cap_end="amber",
        )

    _add_tail_seg(
        "tail1",
        [
            ((0.0, 0.19, 0.31), 0.225, 0.220),
            ((0.08, 0.34, 0.28), 0.194, 0.190),
            ((0.20, 0.48, 0.27), 0.164, 0.160),
            ((0.33, 0.59, 0.28), 0.134, 0.130),
            ((0.44, 0.66, 0.32), 0.106, 0.102),
        ],
        segs_t=8,
    )
    _add_tail_seg(
        "tail2",
        [
            ((0.44, 0.66, 0.32), 0.106, 0.102),
            ((0.52, 0.69, 0.36), 0.084, 0.080),
            ((0.58, 0.66, 0.44), 0.064, 0.060),
            ((0.59, 0.59, 0.52), 0.044, 0.042),
            ((0.56, 0.51, 0.59), 0.026, 0.026),
        ],
        segs_t=8,
    )
    body.sphere((0.56, 0.51, 0.59), 0.028, 0.028, 0.028, "amber", segs=7, rings=4)

    core.finalize(body, mat_pal, col, seed=1102, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.30), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.08, 0.88)),
        ("Head", "Body", (0.0, -0.14, 0.96), (0.0, -0.17, 1.24)),
        ("Wing.L", "Body", (0.15, 0.14, 0.74), (0.60, 0.28, 0.90)),
        ("Wing.R", "Body", (-0.15, 0.14, 0.74), (-0.60, 0.28, 0.90)),
        ("Tail1", "Body", (0.0, 0.20, 0.30), (0.37, 0.59, 0.29)),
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

    # Sleek sculpted feline-psychic cranium: crisp brow framing, clean chin & sculpted feline-horn ear-crests
    _add_sculpted_brow(body, head_c, head_r, face_s, "lavender", arch_z=0.015, ridge_r=0.028, fwd=0.022, dip=0.015, flare_x=1.00)
    _add_lower_snout(body, head_c, head_r, face_s, "lavender", "lavender_sh", proj=0.026, width_s=0.66, depth_z=0.034)
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.092 * side, -0.02, 1.425), 0.054, 0.052, 0.050, "lavender", segs=8, rings=5)
        body.limb(
            [
                ((0.092 * side, -0.02, 1.425), 0.048, 0.046),
                ((0.102 * side, -0.006, 1.465), 0.042, 0.040),
                ((0.106 * side, 0.004, 1.498), 0.034, 0.032),
            ],
            "lavender",
            segs=8,
            cap_start="lavender_sh",
            cap_end="lavender",
            smooth_path=True,
        )
        body.sphere((0.106 * side, 0.004, 1.500), 0.034, 0.032, 0.028, "lavender_sh", segs=8, rings=4)

    # Iconic posterior neck-to-spine psychic breathing tube cleanly attached at both ends
    body.tag = "body"
    body.sphere((0.0, 0.052, 1.29), 0.056, 0.056, 0.052, "lavender_sh", segs=8, rings=4)
    body.sphere((0.0, 0.050, 1.05), 0.062, 0.062, 0.052, "lavender_sh", segs=8, rings=4)
    body.limb(
        [
            ((0.0, 0.052, 1.29), 0.046, 0.046),
            ((0.0, 0.168, 1.25), 0.044, 0.044),
            ((0.0, 0.212, 1.17), 0.042, 0.042),
            ((0.0, 0.160, 1.09), 0.042, 0.042),
            ((0.0, 0.050, 1.05), 0.046, 0.046),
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
            return "violet" if i in (0, 1, 2, 13, 14, 15) else "lavender"
        if k >= 7 and i in (7, 8):
            return "lavender_sh"
        return "lavender"

    body.loft([torso_sec.ring(z, 16) for z in torso_sec.z], mewtwo_torso_pal, cap_start="violet_dk", cap_end="lavender")
    # Sleek sculpted pectoral chest-plate contours & sternum bridge + sacral pelvis-to-tail junction
    for side in (1, -1):
        body.sphere((0.072 * side, -0.078, 1.045), 0.096, 0.088, 0.078, "lavender", segs=10, rings=5)
    body.sphere((0.0, -0.086, 1.025), 0.078, 0.076, 0.074, "lavender_sh", segs=10, rings=5)
    body.sphere((0.0, 0.075, 0.47), 0.176, 0.176, 0.158, "violet", segs=12, rings=6)

    # Sculpted agile arms with fuller rounded shoulder deltoids & poised 3-fingered bulbous-tipped psychic hands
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
    for dx, dz in ((-0.028, 0.024), (0.0, 0.036), (0.028, 0.024)):
        body.limb(
            [((0.33 + dx * 0.65, -0.245, 1.00 + dz * 0.35), 0.014, 0.014), ((0.33 + dx, -0.292, 1.00 + dz), 0.012, 0.012)],
            "lavender",
            segs=6,
            cap_end="lavender",
            smooth_path=False,
        )
        body.sphere((0.33 + dx, -0.300, 1.002 + dz), 0.018, 0.018, 0.018, "lavender_sh", segs=6, rings=4)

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
    for dx, dy in ((-0.026, 0.012), (0.0, -0.012), (0.026, 0.012)):
        body.limb(
            [((-0.24 + dx * 0.65, -0.205, 0.85), 0.013, 0.013), ((-0.235 + dx, -0.254 + dy, 0.808), 0.011, 0.011)],
            "lavender",
            segs=6,
            cap_end="lavender",
            smooth_path=False,
        )
        body.sphere((-0.235 + dx, -0.260 + dy, 0.802), 0.017, 0.017, 0.017, "lavender_sh", segs=6, rings=4)

    # Lean muscular lavender-violet thighs tapering sharply into slender calves & 3-toed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.118 * side, 0.010, 0.51), 0.122, 0.134, 0.130, "violet", segs=12, rings=6)
        body.sphere((0.158 * side, -0.012, 0.42), 0.132, 0.144, 0.136, "lavender", segs=12, rings=6)
        body.limb(
            [
                ((0.116 * side, 0.010, 0.52), 0.116, 0.128),
                ((0.162 * side, -0.014, 0.43), 0.132, 0.144),
                ((0.174 * side, -0.034, 0.32), 0.110, 0.120),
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

    # Massive sweeping 3D violet psychic tail flowing organically from sacral pelvis junction
    body.tag = "tail1"
    body.limb(
        [
            ((0.0, 0.08, 0.47), 0.182, 0.178),
            ((0.04, 0.20, 0.41), 0.160, 0.158),
            ((0.11, 0.33, 0.35), 0.140, 0.138),
            ((0.18, 0.44, 0.30), 0.122, 0.122),
            ((0.24, 0.54, 0.30), 0.106, 0.106),
        ],
        "violet",
        segs=10,
        cap_start="violet_dk",
        cap_end="violet",
        up_hint=Vector((1, 0, 0)),
        smooth_path=False,
    )
    body.tag = "tail2"
    body.sphere((0.24, 0.54, 0.30), 0.108, 0.108, 0.108, "violet", segs=10, rings=6)
    body.limb(
        [
            ((0.24, 0.54, 0.30), 0.104, 0.104),
            ((0.32, 0.61, 0.36), 0.096, 0.096),
            ((0.40, 0.66, 0.47), 0.088, 0.088),
            ((0.45, 0.68, 0.60), 0.084, 0.084),
            ((0.48, 0.65, 0.75), 0.086, 0.086),
            ((0.47, 0.61, 0.90), 0.096, 0.096),
            ((0.44, 0.56, 1.03), 0.110, 0.110),
        ],
        "violet",
        segs=10,
        cap_start="violet",
        cap_end="orchid",
        up_hint=Vector((1, 0, 0)),
        smooth_path=False,
    )
    body.sphere((0.43, 0.55, 1.06), 0.120, 0.120, 0.132, "violet", segs=10, rings=6)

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
        "nido": "#b07ac4",
        "nido_dk": "#79498e",
        "nido_spot": "#592c6e",
        "nido_hi": "#cca0de",
        "ear_in": "#2a9688",
        "ear_dk": "#1b695f",
        "horn": "#f5f0dc",
        "horn_hi": "#fffbe8",
        "horn_dk": "#d4c8a6",
    }
    tags = ["root", "body", "head", "tail", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.43, 0.45)
    head_r = (0.206, 0.198, 0.174)
    face_s = (0.96, 0.92)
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
    )

    # Fierce Nidorino cranium: sculpted brow, lower snout with subtle fangs, swept cheek spikes, bold horn & huge serrated teal ears
    _add_sculpted_brow(body, head_c, head_r, face_s, "nido_hi", arch_z=0.024, ridge_r=0.028, fwd=0.024, dip=0.004, flare_x=0.98)
    _add_lower_snout(body, head_c, head_r, face_s, "nido", "nido_hi", proj=0.088, width_s=0.68, depth_z=0.044)
    body.tag = "head"
    # Cute subtle ivory lower fangs cleanly below Joe's chin
    for side in (1, -1):
        body.cone((0.044 * side, -0.592, 0.270), (0.040 * side, -0.616, 0.300), 0.014, "horn", segs=5)
        # Broad muscular cheek mass & fierce double swept-back cheek spikes
        body.sphere((0.162 * side, -0.435, 0.405), 0.088, 0.088, 0.076, "nido", segs=10, rings=5)
        _add_curved_blade(
            body,
            Vector((0.148 * side, -0.445, 0.402)),
            Vector((0.230 * side, -0.365, 0.382)),
            Vector((0.292 * side, -0.260, 0.358)),
            0.068,
            0.052,
            0.042,
            "nido_hi",
            "nido_dk",
            up_hint=Vector((0, 0, 1)),
        )
        _add_curved_blade(
            body,
            Vector((0.138 * side, -0.435, 0.352)),
            Vector((0.210 * side, -0.355, 0.332)),
            Vector((0.262 * side, -0.265, 0.312)),
            0.054,
            0.040,
            0.034,
            "nido",
            "nido_dk",
            up_hint=Vector((0, 0, 1)),
        )

    # Bold sharp conical ivory forehead horn rooted deeply inside skull above Joe's brow
    body.sphere((0.0, -0.485, 0.562), 0.066, 0.056, 0.044, "horn_dk", segs=10, rings=5)
    body.limb(
        [
            ((0.0, -0.400, 0.520), 0.076, 0.076),
            ((0.0, -0.485, 0.568), 0.066, 0.064),
            ((0.0, -0.595, 0.642), 0.044, 0.044),
            ((0.0, -0.715, 0.722), 0.022, 0.022),
            ((0.0, -0.825, 0.798), 0.005, 0.005),
        ],
        lambda k, _i: "horn_dk" if k == 0 else ("horn_hi" if k >= 6 else "horn"),
        segs=7,
        cap_start="horn_dk",
        cap_end="horn_hi",
        up_hint=Vector((0, 0, 1)),
        smooth_path=True,
    )

    # Wide expressive serrated purple Nidorino ears with vivid deep-teal interiors seated deeply in skull
    for side in (1, -1):
        body.limb(
            [
                ((0.098 * side, -0.355, 0.470), 0.060, 0.054),
                ((0.165 * side, -0.315, 0.565), 0.054, 0.044),
            ],
            "nido",
            segs=7,
            cap_start="nido_dk",
            cap_end="nido",
        )
        ear_pts = [
            Vector((0.105 * side, -0.365, 0.488)),
            Vector((0.205 * side, -0.315, 0.545)),
            Vector((0.320 * side, -0.250, 0.630)),
            Vector((0.388 * side, -0.215, 0.688)),
            Vector((0.345 * side, -0.192, 0.728)),  # lower serrated notch
            Vector((0.432 * side, -0.148, 0.805)),
            Vector((0.380 * side, -0.132, 0.838)),  # upper serrated notch
            Vector((0.445 * side, -0.090, 0.945)),  # tall sharp ear apex
            Vector((0.325 * side, -0.118, 0.915)),
            Vector((0.220 * side, -0.175, 0.830)),
            Vector((0.145 * side, -0.255, 0.700)),
        ]
        body.bevel_plate(ear_pts, Vector((-0.020 * side, 0.052, -0.012)), "nido", "nido_dk", pal_rim="nido_hi", bevel=0.22)
        in_pts = [
            Vector((0.140 * side, -0.345, 0.542)),
            Vector((0.238 * side, -0.295, 0.592)),
            Vector((0.330 * side, -0.228, 0.678)),
            Vector((0.368 * side, -0.172, 0.785)),
            Vector((0.380 * side, -0.125, 0.885)),
            Vector((0.305 * side, -0.145, 0.865)),
            Vector((0.220 * side, -0.205, 0.788)),
            Vector((0.162 * side, -0.275, 0.658)),
        ]
        body.bevel_plate(in_pts, Vector((-0.009 * side, 0.030, -0.006)), "ear_in", "ear_dk", pal_rim="ear_dk", bevel=0.18)
        body.cone((0.132 * side, -0.350, 0.515), (0.215 * side, -0.335, 0.605), 0.030, "nido_hi", segs=5)
        body.cone((0.122 * side, -0.328, 0.548), (0.185 * side, -0.312, 0.642), 0.024, "nido", segs=5)

    # Muscular crouched horizontal quadruped barrel with sculpted shoulders, ribcage & powerful haunches
    body.tag = "body"
    body.limb(
        [
            ((0.0, -0.355, 0.395), 0.175, 0.155),
            ((0.0, -0.210, 0.385), 0.228, 0.202),
            ((0.0, -0.020, 0.380), 0.242, 0.212),
            ((0.0, 0.170, 0.368), 0.230, 0.200),
            ((0.0, 0.340, 0.342), 0.182, 0.164),
            ((0.0, 0.445, 0.312), 0.112, 0.106),
        ],
        "nido",
        segs=14,
        cap_start="nido",
        cap_end="nido_dk",
        up_hint=Vector((0, 0, 1)),
        smooth_path=True,
    )
    for side in (1, -1):
        body.sphere((0.168 * side, -0.20, 0.345), 0.116, 0.128, 0.112, "nido", segs=10, rings=6)
        body.sphere((0.172 * side, 0.26, 0.338), 0.132, 0.144, 0.122, "nido", segs=10, rings=6)

    # Lush multi-row sweeping sculpted tapered purple dorsal quills/spines along arched back
    central_spines = [
        ((0.0, -0.285, 0.515), (0.0, -0.215, 0.655), (0.0, -0.105, 0.785), 0.082, 0.062),
        ((0.0, -0.155, 0.538), (0.0, -0.055, 0.715), (0.0, 0.085, 0.855), 0.094, 0.070),
        ((0.0, -0.005, 0.542), (0.0, 0.105, 0.708), (0.0, 0.245, 0.835), 0.088, 0.064),
        ((0.0, 0.145, 0.518), (0.0, 0.255, 0.655), (0.0, 0.385, 0.755), 0.076, 0.054),
        ((0.0, 0.275, 0.468), (0.0, 0.365, 0.578), (0.0, 0.475, 0.655), 0.062, 0.044),
        ((0.0, 0.375, 0.405), (0.0, 0.455, 0.492), (0.0, 0.545, 0.555), 0.048, 0.034),
    ]
    for b, m, t, wb, wm in central_spines:
        _add_curved_blade(
            body,
            Vector(b),
            Vector(m),
            Vector(t),
            wb,
            wm,
            wb * 0.64,
            "nido_hi",
            "nido_dk",
            up_hint=Vector((1, 0, 0)),
        )
    # Flanking symmetric secondary rows of sweeping tapered dorsal quills
    for side in (1, -1):
        flank_spines = [
            ((0.082 * side, -0.185, 0.505), (0.115 * side, -0.105, 0.625), (0.145 * side, -0.005, 0.725), 0.054, 0.040),
            ((0.092 * side, -0.035, 0.512), (0.128 * side, 0.060, 0.635), (0.158 * side, 0.175, 0.730), 0.056, 0.042),
            ((0.086 * side, 0.120, 0.488), (0.118 * side, 0.215, 0.595), (0.145 * side, 0.315, 0.675), 0.050, 0.036),
            ((0.072 * side, 0.255, 0.438), (0.098 * side, 0.335, 0.525), (0.122 * side, 0.420, 0.588), 0.042, 0.030),
        ]
        for b, m, t, wb, wm in flank_spines:
            _add_curved_blade(
                body,
                Vector(b),
                Vector(m),
                Vector(t),
                wb,
                wm,
                wb * 0.58,
                "nido",
                "nido_dk",
                up_hint=Vector((side, 0, 0.25)),
            )

    # Strictly symmetric darker-purple flank, shoulder & haunch spots flush on flanks
    for side in (1, -1):
        spot_main = [
            Vector((0.236 * side, -0.105, 0.428)),
            Vector((0.252 * side, 0.015, 0.478)),
            Vector((0.242 * side, 0.125, 0.392)),
            Vector((0.234 * side, 0.010, 0.318)),
        ]
        body.bevel_plate(spot_main, Vector((-0.052 * side, 0.0, 0.0)), "nido_spot", "nido_dk", "nido_dk", bevel=0.20)
        spot_hind = [
            Vector((0.242 * side, 0.155, 0.402)),
            Vector((0.252 * side, 0.265, 0.430)),
            Vector((0.232 * side, 0.335, 0.345)),
            Vector((0.236 * side, 0.228, 0.295)),
        ]
        body.bevel_plate(spot_hind, Vector((-0.052 * side, 0.0, 0.0)), "nido_spot", "nido_dk", "nido_dk", bevel=0.20)
        spot_shoulder = [
            Vector((0.214 * side, -0.245, 0.405)),
            Vector((0.226 * side, -0.165, 0.438)),
            Vector((0.220 * side, -0.108, 0.362)),
            Vector((0.210 * side, -0.195, 0.332)),
        ]
        body.bevel_plate(spot_shoulder, Vector((-0.048 * side, 0.0, 0.0)), "nido_spot", "nido_dk", "nido_dk", bevel=0.20)

    # Sturdy tapered tail
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.42, 0.312), 0.072, 0.072),
            ((0.0, 0.54, 0.335), 0.046, 0.046),
            ((0.0, 0.65, 0.375), 0.012, 0.012),
        ],
        "nido_dk",
        segs=8,
        cap_start="nido",
        cap_end="nido_dk",
        smooth_path=False,
    )

    # Powerful crouched muscular quadruped legs seated in shoulder/haunch sockets, grounded at Z=0
    for tag, lx, ly in (("leg_fl", 0.200, -0.205), ("leg_fr", -0.200, -0.205), ("leg_bl", 0.205, 0.275), ("leg_br", -0.205, 0.275)):
        add_quad_leg(body, tag, lx, ly, 0.335, 0.098, 0.074, "nido", "horn")

    core.finalize(body, mat_pal, col, seed=1302, jitter=0.030, shade_min=0.72)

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
        ("Head", "Body", (0.0, -0.31, 0.40 + _dz), (0.0, -0.45, 0.56 + _dz)),
        ("Tail", "Body", (0.0, 0.42, 0.31 + _dz), (0.0, 0.65, 0.37 + _dz)),
        ("LegFL", "Root", (0.200, -0.205, 0.31 + _dz), (0.200, -0.205, 0.02 + _dz)),
        ("LegFR", "Root", (-0.200, -0.205, 0.31 + _dz), (-0.200, -0.205, 0.02 + _dz)),
        ("LegBL", "Root", (0.205, 0.275, 0.31 + _dz), (0.205, 0.275, 0.02 + _dz)),
        ("LegBR", "Root", (-0.205, 0.275, 0.31 + _dz), (-0.205, 0.275, 0.02 + _dz)),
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
