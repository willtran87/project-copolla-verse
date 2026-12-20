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
# 4. THUNDAJOE (#026 Raichu) — ~1.22 m warm golden-orange Raichu with spiral ears & whip lightning tail
# ======================================================================================
def build_thundajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "orange": "#ee9630",
        "orange_dk": "#c26a19",
        "cream": "#faf6ea",
        "brown": "#5a3519",
        "yellow": "#f5e14c",
        "cheek_glow": "#f5e14c",
        "bolt_glow": "#f6c935",
        "tail_dk": "#262028",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "tail", "bolt_fx", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.06, 0.775)
    head_r = (0.194, 0.180, 0.154)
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

    # Plump golden-orange Raichu cranium: soft brow, glowing yellow cheek pouches & iconic curled scroll-tipped ears
    _add_sculpted_brow(body, head_c, head_r, face_s, "orange", arch_z=0.010, ridge_r=0.020, fwd=0.014, dip=0.005, flare_x=0.98)
    body.tag = "head"
    body.sphere((0.0, -0.05, 0.690), 0.144, 0.138, 0.052, "orange", segs=10, rings=4)
    for side in (1, -1):
        body.sphere((0.136 * side, -0.138, 0.742), 0.046, 0.036, 0.044, "cheek_glow", segs=8, rings=5)

    # Iconic curled scroll-tipped brown-and-yellow ears rooted deeply in skull
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        ex0, ey0, ez0 = 0.098 * side, -0.015, 0.858
        body.sphere((ex0, ey0, ez0), 0.048, 0.044, 0.046, "orange", segs=8, rings=5)
        body.limb(
            [
                ((ex0, ey0, ez0), 0.038, 0.034),
                ((ex0 + 0.068 * side, ey0 + 0.004, ez0 + 0.068), 0.036, 0.028),
                ((ex0 + 0.145 * side, ey0 + 0.012, ez0 + 0.145), 0.034, 0.026),
            ],
            "brown",
            segs=8,
            cap_start="orange",
            cap_end="brown",
            smooth_path=True,
        )
        # Curved dark-brown outer ear shell + bright yellow inner face
        outer_ear = [
            Vector((ex0 + 0.028 * side, ey0 - 0.006, ez0 + 0.028)),
            Vector((ex0 + 0.135 * side, ey0 - 0.002, ez0 + 0.100)),
            Vector((ex0 + 0.255 * side, ey0 + 0.018, ez0 + 0.260)),
            Vector((ex0 + 0.175 * side, ey0 + 0.018, ez0 + 0.305)),
            Vector((ex0 + 0.092 * side, ey0 + 0.012, ez0 + 0.220)),
            Vector((ex0 + 0.036 * side, ey0 + 0.004, ez0 + 0.105)),
        ]
        body.bevel_plate(outer_ear, Vector((0.0, 0.036, -0.008)), "brown", "brown", pal_rim="brown", bevel=0.18)
        inner_ear = [
            Vector((ex0 + 0.055 * side, ey0 - 0.018, ez0 + 0.064)),
            Vector((ex0 + 0.142 * side, ey0 - 0.014, ez0 + 0.125)),
            Vector((ex0 + 0.205 * side, ey0 - 0.004, ez0 + 0.238)),
            Vector((ex0 + 0.108 * side, ey0 - 0.010, ez0 + 0.205)),
        ]
        body.bevel_plate(inner_ear, Vector((0.0, 0.022, 0.0)), "yellow", "brown", pal_rim="brown", bevel=0.14)
        # Bold coiled brown-and-yellow scroll tip
        body.limb(
            [
                ((ex0 + 0.195 * side, ey0 + 0.008, ez0 + 0.228), 0.022, 0.018),
                ((ex0 + 0.175 * side, ey0 - 0.002, ez0 + 0.268), 0.019, 0.015),
                ((ex0 + 0.132 * side, ey0 - 0.008, ez0 + 0.264), 0.016, 0.013),
                ((ex0 + 0.112 * side, ey0 - 0.012, ez0 + 0.232), 0.013, 0.011),
                ((ex0 + 0.132 * side, ey0 - 0.014, ez0 + 0.214), 0.010, 0.009),
            ],
            "yellow",
            segs=8,
            cap_start="brown",
            cap_end="yellow",
            smooth_path=True,
        )
        body.sphere((ex0 + 0.132 * side, ey0 - 0.014, ez0 + 0.214), 0.013, 0.012, 0.013, "yellow", segs=7, rings=4)

    # Rounder plush warm-orange body with strictly symmetric crisp white oval belly
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.17, 0.02, 0.258, 0.238, 0.244),
            (0.32, 0.01, 0.346, 0.322, 0.308),
            (0.46, 0.00, 0.312, 0.288, 0.278),
            (0.58, -0.02, 0.232, 0.204, 0.216),
            (0.67, -0.04, 0.176, 0.160, 0.170),
            (0.75, -0.055, 0.148, 0.140, 0.146),
        ],
        pf=0.90,
        pb=1.0,
    )
    n_torso_segs = 18
    body.loft(
        [torso_sec.ring(z, n_torso_segs) for z in torso_sec.z],
        lambda k, i: (
            "cream"
            if (
                (k in (1, 2) and min(i, n_torso_segs - 1 - i) <= 2)
                or (k in (0, 3) and min(i, n_torso_segs - 1 - i) <= 1)
            )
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

    # Chubby orange arms angled outward with sleek tapered brown paws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.205 * side, -0.04, 0.56), 0.070, 0.066, 0.064, "orange", segs=8, rings=5)
        body.limb(
            [
                ((0.205 * side, -0.04, 0.56), 0.058, 0.058),
                ((0.285 * side, -0.12, 0.50), 0.050, 0.050),
                ((0.250 * side, -0.26, 0.45), 0.042, 0.042),
            ],
            "orange",
            segs=8,
            cap_start="orange",
            cap_end="brown",
            smooth_path=False,
        )
        body.limb(
            [
                ((0.250 * side, -0.255, 0.45), 0.042, 0.038),
                ((0.246 * side, -0.305, 0.435), 0.036, 0.030),
                ((0.242 * side, -0.340, 0.422), 0.022, 0.018),
            ],
            "brown",
            segs=8,
            cap_start="brown",
            cap_end="brown",
            smooth_path=True,
        )

    # Plump orange haunches & long golden-tipped brown feet grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.180, 0.27, 0.13, 0.128, 0.090, 0.064, "orange", "brown", None, (0.140, 0.280, 0.050), 0)
        body.limb(
            [
                ((0.184 * side, -0.05, 0.044), 0.060, 0.036),
                ((0.188 * side, -0.18, 0.038), 0.058, 0.032),
                ((0.190 * side, -0.29, 0.034), 0.048, 0.026),
            ],
            "brown",
            segs=8,
            cap_start="brown",
            cap_end="bolt_glow",
            smooth_path=True,
        )
        body.sphere((0.190 * side, -0.315, 0.033), 0.046, 0.052, 0.024, "bolt_glow", segs=8, rings=4)

    # Dramatic sweeping dark-brown whip-tail ending in a large bold golden lightning bolt
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.24, 0.26), 0.052, 0.052),
            ((0.21, 0.45, 0.20), 0.036, 0.036),
            ((0.44, 0.52, 0.38), 0.028, 0.028),
            ((0.55, 0.43, 0.68), 0.024, 0.024),
            ((0.48, 0.28, 0.92), 0.022, 0.022),
        ],
        "tail_dk",
        segs=8,
        cap_start="tail_dk",
        cap_end="bolt_glow",
        smooth_path=True,
    )
    paddle_pts = [
        Vector((0.43, 0.29, 0.88)),
        Vector((0.76, 0.23, 0.96)),
        Vector((0.60, 0.21, 1.12)),
        Vector((0.96, 0.14, 1.24)),
        Vector((0.84, 0.10, 1.62)),
        Vector((0.46, 0.20, 1.32)),
        Vector((0.56, 0.22, 1.16)),
        Vector((0.36, 0.28, 1.02)),
    ]
    body.tag = "bolt_fx"
    body.bevel_plate(paddle_pts, Vector((0.030, 0.054, 0.0)), "bolt_glow", "yellow", pal_rim="orange_dk", bevel=0.22)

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
        "rock": "#5a6065",
        "rock_dk": "#202326",
        "rock_hi": "#878f96",
        "olive": "#a99278",
        "olive_dk": "#7b6650",
        "claw": "#f2efe6",
    }
    tags = ["root", "body", "head", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.41, 0.69)
    head_r = (0.196, 0.198, 0.152)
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

    # Fierce scaly olive-brown reptilian head emerging cleanly from front collar (zero face clip)
    _add_sculpted_brow(body, head_c, head_r, face_s, "olive", arch_z=0.022, ridge_r=0.038, fwd=0.032, dip=0.018, flare_x=1.02)
    _add_lower_snout(body, head_c, head_r, face_s, "olive", "olive_dk", proj=0.078, width_s=0.78, depth_z=0.046)
    body.tag = "head"
    body.sphere((0.0, -0.25, 0.69), 0.212, 0.184, 0.156, "olive_dk", segs=10, rings=5)

    # Massive faceted hexagonal stone-plate boulder shell with bold contrasting charcoal-grey slabs & crisp recessed seams
    shell_part = core.Part("Titanojoe_Shell")
    shell_part.tag = "body"
    shell_c = Vector((0.0, 0.12, 0.67))
    shell_rx, shell_ry, shell_rz = 0.468, 0.438, 0.435
    shell_part.sphere(shell_c, shell_rx, shell_ry, shell_rz, "rock_dk", segs=14, rings=7)

    plate_rings = [
        (84.0, 1, 0.225, 0.105, 6),
        (54.0, 6, 0.214, 0.098, 6),
        (24.0, 9, 0.202, 0.092, 6),
        (-6.0, 9, 0.192, 0.086, 6),
        (-34.0, 6, 0.178, 0.078, 6),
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
            p_pos = shell_c + Vector((nx * shell_rx * 0.87, ny * shell_ry * 0.87, nz * shell_rz * 0.87))
            pal_top = "rock_hi" if (idx + int(lat_deg)) % 2 == 0 else "rock"
            crag_t = p_thick * (1.16 if (idx + int(lat_deg)) % 3 == 0 else 0.94)
            _add_rock_plate(shell_part, p_pos, n_dir, p_rad, crag_t, sides, pal_top, "rock_dk", angle_offset=idx * 0.52)

    # Sculpted rocky shell collars seated cleanly around head and arm sockets
    add_faceted_ring(shell_part, (0.0, -0.18, 0.69), (0.28, 0.0, 0.0), 0.228, 0.052, "rock_dk", segs=12, tube_segs=5)
    for side in (1, -1):
        add_faceted_ring(shell_part, (0.39 * side, -0.02, 0.64), (0.0, 1.35 * side, 0.0), 0.156, 0.054, "rock_dk", segs=10, tube_segs=5)

    core.finalize(shell_part, mat_pal, col, seed=502, jitter=0.022, shade_min=0.60, faceted=True)

    # Thicker muscular clawed reptilian arms seated cleanly in shell sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((0.40 * side, -0.02, 0.65), 0.140, 0.136, 0.132, "olive_dk", segs=8, rings=5)
        body.limb(
            [
                ((0.40 * side, -0.02, 0.65), 0.136, 0.128),
                ((0.57 * side, -0.10, 0.54), 0.126, 0.118),
                ((0.55 * side, -0.26, 0.42), 0.118, 0.110),
            ],
            "olive",
            segs=8,
            cap_start="olive_dk",
            cap_end="olive",
            smooth_path=False,
        )
        body.sculpted_claw_hand(
            wrist=(0.55 * side, -0.26, 0.42),
            forward=(0.05 * side, -0.88, -0.45),
            up=(0.0, 0.45, 0.89),
            side=(0.98 * side, 0.05, 0.0),
            radius=0.106,
            pal_hand="olive_dk",
            pal_claw="claw",
            fingers=3,
        )

    # Stompy 3-clawed reptilian legs seated inside body-tagged boulder hip sockets
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.31 * side, 0.02, 0.28), 0.156, 0.156, 0.144, "olive_dk", segs=8, rings=5)
        add_biped_leg(body, side, tag, 0.315, 0.28, 0.11, 0.146, 0.132, 0.120, "olive", "olive_dk", "claw", (0.208, 0.258, 0.090), 3)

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
        ("Leg.L", "Root", (0.310, 0.02, 0.27 + _dz), (0.342, -0.03, 0.03 + _dz)),
        ("Leg.R", "Root", (-0.310, 0.02, 0.27 + _dz), (-0.342, -0.03, 0.03 + _dz)),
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
    body.sphere((0.0, -0.18, 0.895), 0.092, 0.090, 0.026, "cream", segs=10, rings=4)
    # Compact hooked triangular raptor beak strictly below Joe's chin/smile line
    body.limb(
        [
            ((0.0, -0.365, 0.868), 0.046, 0.022),
            ((0.0, -0.435, 0.860), 0.028, 0.018),
            ((0.0, -0.475, 0.828), 0.007, 0.006),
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
            ((0.0, -0.355, 0.850), 0.034, 0.012),
            ((0.0, -0.415, 0.844), 0.020, 0.010),
        ],
        "beak_yel",
        segs=6,
        cap_start="beak_yel",
        cap_end="beak_tip",
        smooth_path=False,
    )
    for side in (1, -1):
        # Crisp black Pidgeot eye-streamer blades framing outer eyes/temples without clipping Joe's face
        streak_pts = [
            Vector((0.136 * side, -0.285, 1.048)),
            Vector((0.166 * side, -0.185, 1.018)),
            Vector((0.162 * side, -0.075, 0.945)),
            Vector((0.130 * side, -0.205, 0.958)),
        ]
        body.bevel_plate(streak_pts, Vector((-0.018 * side, 0.016, 0.0)), "talon_claw", "brown_dk", pal_rim="talon_claw", bevel=0.14)
    # Sweeping multi-layered gold-and-crimson flowing head crest arcing gracefully backward over head & neck
    crest_specs = (
        ((0.0, -0.24, 1.07), (0.0, 0.14, 1.20), (0.0, 0.78, 1.12), 0.112, 0.138, 0.034, "crest_gold", "crest_red"),
        ((0.028, -0.23, 1.06), (0.056, 0.12, 1.18), (0.095, 0.68, 1.08), 0.092, 0.112, 0.028, "crest_red", "brown_dk"),
        ((-0.028, -0.23, 1.06), (-0.056, 0.12, 1.18), (-0.095, 0.68, 1.08), 0.092, 0.112, 0.028, "crest_red", "brown_dk"),
        ((0.052, -0.21, 1.04), (0.098, 0.08, 1.14), (0.145, 0.54, 1.02), 0.076, 0.090, 0.024, "crest_gold", "crest_red"),
        ((-0.052, -0.21, 1.04), (-0.098, 0.08, 1.14), (-0.145, 0.54, 1.02), 0.076, 0.090, 0.024, "crest_gold", "crest_red"),
        ((0.0, -0.18, 1.04), (0.0, 0.14, 1.14), (0.0, 0.56, 1.00), 0.088, 0.104, 0.024, "crest_red", "brown_dk"),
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
    body.loft([torso_sec.ring(z, 14) for z in torso_sec.z], lambda k, i: "cream" if (k <= 4 and i in (0, 1, 12, 13)) else ("cream" if i in (0, 13) else "tan"), cap_start="brown_dk", cap_end="tan")
    for side in (1, -1):
        body.sphere((0.185 * side, -0.07, 0.80), 0.102, 0.098, 0.086, "tan", segs=8, rings=5)

    # Broader tiered brown/cream/tan primary & secondary flight wings deeply seated in torso sockets
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        # Arched wing spar: shoulder seated in torso -> high arched wrist -> soaring outer wingtip
        s_w = Vector((0.16 * side, -0.06, 0.80))
        w_w = Vector((0.56 * side, 0.04, 1.16))
        t_w = Vector((1.10 * side, 0.18, 1.38))
        body.limb(
            [(s_w, 0.054, 0.046), (w_w, 0.042, 0.036), (t_w, 0.024, 0.020)],
            "tan",
            segs=7,
            cap_start="tan",
            cap_end="brown_dk",
            smooth_path=True,
        )
        # Curved cambered upper-wing covert membrane
        c_out = [
            [s_w + Vector((0, -0.01, 0.018)), w_w + Vector((0, -0.01, 0.018)), t_w + Vector((0, -0.01, 0.012))],
            [Vector((0.22 * side, 0.13, 0.65)), Vector((0.55 * side, 0.19, 0.89)), Vector((0.89 * side, 0.25, 1.03))],
        ]
        c_in = [
            [p + Vector((0.0, 0.024, -0.018)) for p in row]
            for row in c_out
        ]
        body.shell(c_out, c_in, "tan", "cream", pal_rim="tan")

        # Tier 1: Broader upper covert feathers arching along the wing curve
        for idx in range(6):
            u = idx / 5.0
            base_p = s_w.lerp(w_w, u * 1.12) if u < 0.72 else w_w.lerp(t_w, (u - 0.72) / 0.28 * 0.48)
            tip_p = base_p + Vector((0.13 * side, 0.12, -0.22 + u * 0.04))
            mid_p = base_p.lerp(tip_p, 0.5) + Vector((0.0, -0.016, 0.022))
            _add_curved_blade(body, base_p, mid_p, tip_p, 0.122, 0.134, 0.024, "tan", "cream", up_hint=Vector((0, -1, 0)))

        # Tier 2: Broader secondary feathers fanning downward-back along the arched inner wing
        for idx in range(6):
            u = idx / 5.0
            base_p = s_w.lerp(w_w, 0.14 + u * 0.84) + Vector((0.0, 0.05, -0.08))
            tip_p = base_p + Vector((0.17 * side, 0.20, -0.40 + u * 0.06))
            mid_p = base_p.lerp(tip_p, 0.5) + Vector((0.0, -0.01, 0.026))
            _add_curved_blade(body, base_p, mid_p, tip_p, 0.126, 0.142, 0.028, "cream" if idx < 3 else "tan", "cream", up_hint=Vector((0, -1, 0)))

        # Tier 3: 7 broader sweeping primary flight feathers fanning upward-outward from arched outer wing
        for idx in range(7):
            u = idx / 6.0
            base_p = w_w.lerp(t_w, u * 0.88) + Vector((0.0, 0.03, -0.03))
            ang_out = 0.24 + (1.0 - u) * 0.55
            f_len = 0.48 - abs(u - 0.3) * 0.12
            tip_p = base_p + Vector((math.cos(ang_out) * f_len * side, 0.17 + u * 0.04, math.sin(ang_out) * f_len * 0.85 - u * 0.24))
            mid_p = base_p.lerp(tip_p, 0.5) + Vector((0.0, -0.015, 0.026))
            _add_curved_blade(body, base_p, mid_p, tip_p, 0.108, 0.120, 0.026, "brown_dk" if idx >= 2 else "tan", "cream", up_hint=Vector((0, -1, 0)))

    # Richer sweeping 9-feather crimson fanned tail rooted cleanly at rump
    body.tag = "tail"
    for idx in range(9):
        ang = (idx - 4) * 0.16
        tx = math.sin(ang) * 0.42
        ty = 0.58 + math.cos(ang) * 0.08
        tz = 0.24 - abs(idx - 4) * 0.015
        _add_curved_blade(
            body,
            Vector((tx * 0.24, 0.18, 0.39)),
            Vector((tx * 0.64, 0.37, 0.33)),
            Vector((tx, ty, tz)),
            0.098,
            0.116,
            0.025,
            "tail_red" if 1 <= idx <= 7 else "brown_dk",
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

    # Angular fox-like psychic cranium: sculpted brow, tapered lower fox muzzle below chin, cheek flares & taller sharper ears
    _add_sculpted_brow(body, head_c, head_r, face_s, "gold", arch_z=0.020, ridge_r=0.030, fwd=0.024, dip=0.015, flare_x=1.02)
    _add_lower_snout(body, head_c, head_r, face_s, "gold", "gold_dk", proj=0.088, width_s=0.58, depth_z=0.042)
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.085 * side, -0.075, 0.995), (0.205 * side, -0.010, 1.035), 0.044, "gold", segs=6, r_tip=0.008)
    # Broader swept-back twin fox-ears rooted deeply in head
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        body.cone((0.068 * side, -0.045, 1.050), (0.295 * side, 0.145, 1.420), (0.082, 0.088), "gold", segs=6, r_tip=0.010)
        body.cone((0.078 * side, -0.058, 1.070), (0.255 * side, 0.105, 1.335), (0.040, 0.046), "brown", segs=5, r_tip=0.008)

    # Sleek sweeping golden-yellow wizard mustaches curving outward & slightly upward (zero downward horns)
    body.tag = "head"
    for side in (1, -1):
        _add_curved_blade(
            body,
            Vector((0.032 * side, -0.222, 0.892)),
            Vector((0.245 * side, -0.210, 0.915)),
            Vector((0.485 * side, -0.110, 0.945)),
            0.052,
            0.086,
            0.026,
            "gold_hi",
            "gold",
            up_hint=Vector((0, -1, 0)),
        )
        body.limb(
            [
                ((0.036 * side, -0.224, 0.890), 0.018, 0.016),
                ((0.165 * side, -0.224, 0.902), 0.028, 0.022),
                ((0.325 * side, -0.180, 0.922), 0.026, 0.020),
                ((0.485 * side, -0.110, 0.945), 0.008, 0.007),
            ],
            "gold_hi",
            segs=7,
            cap_start="gold",
            cap_end="gold_hi",
            smooth_path=True,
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
    # Crisp sculpted strictly symmetric brown chest & shoulder armor plates
    for side in (1, -1):
        pec_pts = [
            Vector((0.008 * side, -0.158, 0.840)),
            Vector((0.192 * side, -0.136, 0.830)),
            Vector((0.202 * side, -0.146, 0.690)),
            Vector((0.012 * side, -0.172, 0.640)),
        ]
        body.bevel_plate(pec_pts, Vector((0.0, 0.050, 0.0)), "brown", "brown_dk", pal_rim="brown_dk", bevel=0.22)
        pauldron_pts = [
            Vector((0.142 * side, -0.08, 0.830)),
            Vector((0.240 * side, -0.06, 0.885)),
            Vector((0.382 * side, 0.01, 0.905)),
            Vector((0.305 * side, 0.05, 0.775)),
            Vector((0.165 * side, 0.04, 0.765)),
        ]
        body.bevel_plate(pauldron_pts, Vector((0.0, 0.0, -0.046)), "brown", "brown_dk", pal_rim="brown_dk", bevel=0.20)

    def _big_psy_spoon(hand_pos: Vector, s: int):
        """Bigger gleaming silver psychic spoon held prominently in hand."""
        hx, hy, hz = hand_pos
        bot_p = Vector((hx + 0.008 * s, hy + 0.036, hz - 0.175))
        grip_p = Vector((hx, hy, hz))
        bend_p = Vector((hx + 0.012 * s, hy - 0.042, hz + 0.140))
        neck_p = Vector((hx + 0.028 * s, hy - 0.088, hz + 0.252))
        bowl_base = Vector((hx + 0.036 * s, hy - 0.106, hz + 0.298))
        body.mat_kind = "gloss"
        body.limb(
            [(bot_p, 0.016, 0.013), (grip_p, 0.017, 0.014), (bend_p, 0.015, 0.012), (neck_p, 0.013, 0.010), (bowl_base, 0.021, 0.014)],
            "spoon",
            segs=8,
            cap_start="spoon_sh",
            cap_end="spoon",
            smooth_path=True,
        )
        bowl_center = Vector((hx + 0.042 * s, hy - 0.128, hz + 0.415))
        u = Vector((0.95, 0.26 * s, 0.08 * s)).normalized()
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
        body.mat_kind = None

    # Raised sleek fox-psychic dual-spoon forearms with crisp brown forearm armor bracers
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
        # Crisp sculpted symmetric brown forearm armor bracer
        body.limb(
            [
                ((0.315 * side, -0.09, 0.70), 0.066, 0.068),
                ((0.295 * side, -0.17, 0.77), 0.076, 0.074),
                ((0.280 * side, -0.22, 0.82), 0.062, 0.064),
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
        _big_psy_spoon(hand_p, side)

    # Sleeker angled fox-psychic bent-knee stance grounded at Z=0 with crisp brown knee & shin armor plates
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
            Vector((0.210 * side, -0.158, 0.348)),
            Vector((0.272 * side, -0.115, 0.270)),
            Vector((0.210 * side, -0.150, 0.205)),
            Vector((0.152 * side, -0.115, 0.270)),
        ]
        body.bevel_plate(knee_pts, Vector((0.0, 0.048, 0.0)), "brown", "brown_dk", pal_rim="brown_dk", bevel=0.18)
        # Crisp sculpted symmetric brown shin armor plate
        shin_pts = [
            Vector((0.195 * side, -0.132, 0.225)),
            Vector((0.242 * side, -0.078, 0.195)),
            Vector((0.205 * side, -0.020, 0.105)),
            Vector((0.165 * side, -0.042, 0.098)),
            Vector((0.145 * side, -0.088, 0.195)),
        ]
        body.bevel_plate(shin_pts, Vector((0.0, 0.044, 0.0)), "brown", "brown_dk", pal_rim="brown_dk", bevel=0.20)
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
        ("Ear.L", "Head", (0.085, -0.030, 1.105), (0.275, 0.07, 1.49)),
        ("Ear.R", "Head", (-0.085, -0.030, 1.105), (-0.275, 0.07, 1.49)),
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
        "beak": "#f5c84c",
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

    # Sculpted fiery salamander-duck head: sculpted brow, prominent golden duck-bill strictly below chin, sleek twin forehead flame domes
    _add_sculpted_brow(body, head_c, head_r, face_s, "red", arch_z=0.022, ridge_r=0.030, fwd=0.022, dip=0.014, flare_x=0.96)
    _add_lower_snout(body, head_c, head_r, face_s, "beak", "beak", proj=0.128, width_s=0.92, depth_z=0.050, nostril_pal="red_dk")
    body.tag = "head"
    for side in (1, -1):
        # Sleeker Gen-1 Magmar twin flame-forehead lobes (NOT oversized smooth balloons!)
        body.sphere((0.074 * side, -0.082, 1.105), 0.090, 0.086, 0.078, "fire_bump", segs=10, rings=5)
    for side, tag in ((1, "collar_a"), (-1, "collar_b")):
        body.tag = tag
        # Crisp twin faceted head flame-peaks arcing smoothly upward and outward from the forehead lobes
        body.limb(
            [
                ((0.078 * side, -0.074, 1.135), 0.062, 0.056),
                ((0.118 * side, -0.028, 1.255), 0.044, 0.038),
                ((0.155 * side, 0.025, 1.365), 0.024, 0.020),
                ((0.172 * side, 0.060, 1.445), 0.006, 0.006),
            ],
            "flame_collar",
            segs=7,
            cap_start="fire_bump",
            cap_end="flame_tip",
            smooth_path=False,
        )

    # Clean center rear crown flame ridge behind twin domes
    body.tag = "head"
    _add_curved_blade(
        body,
        Vector((0.0, 0.00, 1.070)),
        Vector((0.0, 0.05, 1.215)),
        Vector((0.0, 0.11, 1.345)),
        0.092,
        0.072,
        0.024,
        "flame_collar",
        "flame_tip",
        up_hint=Vector((0, -1, 0)),
    )

    # Muscular pyromancer torso in crisp 14-seg flat facets with strictly symmetric crimson/gold flame pattern!
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.30, 0.02, 0.215, 0.195, 0.208),
            (0.45, 0.02, 0.278, 0.252, 0.254),
            (0.59, 0.01, 0.250, 0.222, 0.230),
            (0.72, -0.01, 0.212, 0.186, 0.194),
            (0.80, -0.025, 0.156, 0.134, 0.144),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 14) for z in torso_sec.z],
        lambda k, i: (
            "yellow"
            if ((k == 0 and i in (0, 1, 2, 11, 12, 13)) or (k == 1 and i in (0, 1, 12, 13)) or (k == 2 and i in (0, 13)))
            else "red"
        ),
        cap_start="red_dk",
        cap_end="red",
    )
    # 3 crisp dorsal spine ridges
    for bz in (0.43, 0.56, 0.68):
        body.cone((0.0, 0.22, bz), (0.0, 0.36, bz + 0.07), 0.052, "red_dk", segs=5)

    # Thick Magmar neck bridge, crisp dark-iron collar shackle & 8 sculptural flame collar petals (down from 15 noisy blades!)
    body.limb(
        [
            ((0.0, -0.02, 0.75), 0.140, 0.128),
            ((0.0, -0.06, 0.85), 0.122, 0.110),
        ],
        "red",
        segs=10,
        cap_start="red",
        cap_end="red",
    )
    add_faceted_ring(body, (0.0, -0.042, 0.798), (math.pi * 0.5, 0.0, 0.0), 0.144, 0.028, "shackle", segs=10, tube_segs=4)
    for r_ang in (38, 82, 128, 180, 232, 278, 322):
        ra = math.radians(r_ang)
        rb = Vector((math.sin(ra) * 0.150, -0.04 - math.cos(ra) * 0.135, 0.750))
        rm = Vector((math.sin(ra) * 0.238, -0.04 - math.cos(ra) * 0.205, 0.830))
        rt = Vector((math.sin(ra) * 0.285, -0.04 - math.cos(ra) * 0.240, 0.925))
        _add_curved_blade(body, rb, rm, rt, 0.112, 0.090, 0.024, "flame_collar", "flame_tip", up_hint=Vector((0, 0, 1)))

    # Muscular clawed arms with golden deltoids, crisp forearm scales & sleek dark wrist shackles
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.212 * side, -0.02, 0.71), 0.102, 0.096, 0.092, "yellow", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.222 * side, -0.02, 0.71), 0.094, 0.088, 0.084, "yellow", segs=8, rings=5)
        body.limb(
            [
                ((0.225 * side, -0.02, 0.71), 0.078, 0.078),
                ((0.310 * side, -0.08, 0.62), 0.068, 0.068),
                ((0.255 * side, -0.21, 0.56), 0.060, 0.060),
            ],
            "red",
            segs=8,
            cap_start="yellow",
            cap_end="red",
            smooth_path=False,
        )
        for fx, fy, fz in ((0.28 * side, -0.08, 0.64), (0.29 * side, -0.14, 0.59)):
            body.cone((fx, fy, fz), (fx + 0.064 * side, fy - 0.01, fz + 0.036), 0.032, "red_dk", segs=5)
        add_faceted_ring(body, (0.258 * side, -0.185, 0.57), (0.65, 0.25 * side, 0.0), 0.062, 0.022, "shackle", segs=10, tube_segs=4)
        body.sculpted_claw_hand(
            wrist=(0.255 * side, -0.21, 0.56),
            forward=(-0.18 * side, -0.94, -0.24),
            up=(0.06 * side, 0.24, 0.97),
            side=(0.96 * side, -0.18 * side, 0.0),
            radius=0.054,
            pal_hand="red_dk",
            pal_claw="claw",
            fingers=3,
        )

    # Sturdy bipedal 2-clawed raptor legs with bold dark ankle shackles
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        add_biped_leg(body, side, tag, 0.172, 0.34, 0.18, 0.132, 0.098, 0.078, "yellow", "red_dk", "claw", (0.148, 0.190, 0.068), 2)
        add_faceted_ring(body, (0.178 * side, -0.014, 0.105), (math.pi * 0.5, 0.0, 0.0), 0.086, 0.024, "shackle", segs=10, tube_segs=4)

    # Bold curling crimson tail anchored deeply in torso (parented to Body so Hit animation has zero seam shear!)
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.16, 0.37), 0.102, 0.102),
            ((0.16, 0.43, 0.31), 0.080, 0.080),
            ((0.36, 0.53, 0.46), 0.062, 0.062),
            ((0.40, 0.42, 0.72), 0.048, 0.048),
        ],
        "red",
        segs=8,
        cap_start="red_dk",
        cap_end="flame_collar",
        smooth_path=False,
    )
    body.tag = "flame_tail"
    _add_layered_flame(body, Vector((0.40, 0.42, 0.71)), height=0.48, radius=0.185, pal_out="flame_collar", pal_in="flame_tip")

    core.finalize(body, mat_pal, col, seed=1002, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.32), (0.0, 0.0, 0.52)),
        ("Body", "Root", (0.0, 0.0, 0.52), (0.0, -0.03, 0.80)),
        ("Head", "Body", (0.0, -0.04, 0.80), (0.0, -0.06, 1.15)),
        ("FlameCollarA", "Head", (0.058, -0.04, 1.12), (0.09, 0.04, 1.36)),
        ("FlameCollarB", "Head", (-0.058, -0.04, 1.12), (-0.09, 0.04, 1.36)),
        ("Tail", "Body", (0.0, 0.16, 0.37), (0.40, 0.42, 0.72)),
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

    # Sculpted Nidorino cranium: angular brow framing deeply rooted sharp nasal horn, lower snout & cheek tusks, swept flared ears
    _add_sculpted_brow(body, head_c, head_r, face_s, "nido", arch_z=0.018, ridge_r=0.028, fwd=0.024, dip=0.012, flare_x=0.98)
    _add_lower_snout(body, head_c, head_r, face_s, "nido", "nido_hi", proj=0.082, width_s=0.68, depth_z=0.042)
    body.tag = "head"
    body.cone((0.0, -0.49, 0.525), (0.0, -0.58, 0.595), 0.052, "horn_dk", segs=6, r_tip=0.040)
    body.cone((0.0, -0.56, 0.585), (0.0, -0.85, 0.815), 0.044, "horn", segs=6)
    for side in (1, -1):
        body.cone((0.145 * side, -0.42, 0.39), (0.232 * side, -0.35, 0.42), 0.044, "nido", segs=5)
        body.sphere((0.100 * side, -0.35, 0.525), 0.058, 0.056, 0.052, "nido", segs=8, rings=5)
        ear_pts = [
            Vector((0.095 * side, -0.35, 0.525)),
            Vector((0.185 * side, -0.22, 0.635)),
            Vector((0.255 * side, -0.06, 0.775)),
            Vector((0.220 * side, -0.03, 0.795)),
            Vector((0.250 * side, 0.02, 0.855)),
            Vector((0.165 * side, -0.07, 0.810)),
            Vector((0.115 * side, -0.19, 0.710)),
        ]
        body.bevel_plate(ear_pts, Vector((0.008 * side, 0.036, -0.008)), "nido", "nido_dk", pal_rim="nido_dk", bevel=0.18)
        ear_mid = sum(ear_pts, Vector()) / len(ear_pts)
        in_pts = [p.lerp(ear_mid, 0.25) + Vector((0.0, -0.012, 0.0)) for p in ear_pts]
        body.bevel_plate(in_pts, Vector((0.0, 0.020, 0.0)), "ear_in", "nido_dk", pal_rim="nido", bevel=0.16)
        body.limb(
            [
                ((0.125 * side, -0.26, 0.60), 0.014, 0.010),
                ((0.175 * side, -0.16, 0.69), 0.012, 0.009),
                ((0.215 * side, -0.06, 0.78), 0.008, 0.006),
            ],
            "ear_in",
            segs=5,
            cap_end="ear_in",
            smooth_path=False,
        )
    body.cone((0.0, -0.36, 0.55), (0.0, -0.24, 0.72), 0.048, "nido_dk", segs=6)

    # SLEEKER MUSCULAR QUADRUPED (length > height): sculpted shoulders, ribcage taper & haunches along Y
    body.tag = "body"
    horiz_stations = [
        ((0.0, -0.34, 0.39), 0.165, 0.148),
        ((0.0, -0.18, 0.40), 0.225, 0.212),
        ((0.0, 0.00, 0.39), 0.232, 0.218),
        ((0.0, 0.18, 0.38), 0.215, 0.202),
        ((0.0, 0.34, 0.36), 0.188, 0.180),
        ((0.0, 0.46, 0.33), 0.125, 0.124),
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
        lambda _k, i: "nido_hi" if i in (0, 1, 12, 13) else ("nido_dk" if i in (6, 7) else "nido"),
        cap_start="nido",
        cap_end="nido_dk",
    )
    # Muscular shoulder/haunch caps & bold jagged dorsal poison spines along horizontal back
    for side in (1, -1):
        body.sphere((0.175 * side, -0.20, 0.36), 0.136, 0.148, 0.132, "nido", segs=8, rings=4)
        body.sphere((0.175 * side, 0.28, 0.35), 0.136, 0.148, 0.132, "nido", segs=8, rings=4)
    for base, tip, r, pkey in (
        ((0.0, -0.26, 0.54), (0.0, -0.11, 0.85), 0.070, "nido_dk"),
        ((0.0, -0.09, 0.56), (0.0, 0.07, 0.88), 0.074, "nido_hi"),
        ((0.0, 0.08, 0.55), (0.0, 0.24, 0.85), 0.068, "nido_dk"),
        ((0.0, 0.23, 0.52), (0.0, 0.39, 0.77), 0.060, "nido_hi"),
        ((0.0, 0.35, 0.47), (0.0, 0.50, 0.67), 0.050, "nido_dk"),
        ((0.0, 0.44, 0.40), (0.0, 0.59, 0.55), 0.038, "nido_hi"),
    ):
        body.cone(base, tip, r, pkey, segs=6)
    for side in (1, -1):
        for ox, oy, oz, rx, ry, rz in (
            (0.205, -0.01, 0.39, 0.054, 0.064, 0.042),
            (0.195, 0.22, 0.37, 0.052, 0.062, 0.040),
            (0.175, -0.20, 0.39, 0.046, 0.054, 0.036),
        ):
            body.sphere((ox * side, oy, oz), rx, ry, rz, "nido_dk", segs=8, rings=4)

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

    # Four sturdy clawed quadruped legs seated in shoulder/haunch sockets, grounded at Z=0
    for tag, lx, ly in (("leg_fl", 0.205, -0.21), ("leg_fr", -0.205, -0.21), ("leg_bl", 0.205, 0.29), ("leg_br", -0.205, 0.29)):
        add_quad_leg(body, tag, lx, ly, 0.34, 0.116, 0.094, "nido_dk", "horn")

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
        ("LegFL", "Root", (0.205, -0.21, 0.31 + _dz), (0.205, -0.21, 0.02 + _dz)),
        ("LegFR", "Root", (-0.205, -0.21, 0.31 + _dz), (-0.205, -0.21, 0.02 + _dz)),
        ("LegBL", "Root", (0.205, 0.29, 0.31 + _dz), (0.205, 0.29, 0.02 + _dz)),
        ("LegBR", "Root", (-0.205, 0.29, 0.31 + _dz), (-0.205, 0.29, 0.02 + _dz)),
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
