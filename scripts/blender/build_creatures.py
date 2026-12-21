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
    lower_jaw: bool = True,
):
    """Wrap the back and crown of Joe's head in a smooth rolled-rim cowl without blocking Joe's face."""
    joe_face.build_smooth_head_cowl(
        part,
        head_center,
        scale,
        pal_main,
        pal_accent=pal_accent,
        cowl_extra=cowl_extra,
        tag=tag,
        lower_jaw=lower_jaw,
    )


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
    """Build a crisp 10-seg low-poly arched paw grounded at z0 with rounded toes & glossy curved claws."""
    rx, ry = w * 0.5, l * 0.5
    r0 = core.ellipse_ring(cx, cy, z0, rx * 0.90, ry * 0.92, 10)
    r1 = core.ellipse_ring(cx, cy - ry * 0.04, z0 + h * 0.36, rx * 1.03, ry * 1.04, 10)
    r2 = core.ellipse_ring(cx, cy - ry * 0.02, z0 + h * 0.74, rx * 0.86, ry * 0.84, 10)
    r3 = core.ellipse_ring(cx, cy + ry * 0.04, z0 + h, rx * 0.56, ry * 0.54, 10)
    part.loft([r0, r1, r2, r3], pal_paw, cap_start=pal_paw, cap_end=pal_paw)

    if claw_count > 0:
        span = w * 0.62
        prev_kind = part.mat_kind
        for i in range(claw_count):
            frac = 0.0 if claw_count == 1 else -0.5 + i / (claw_count - 1)
            dx = frac * span
            yaw = frac * 0.36
            toe_y = cy - ry * 0.84 + abs(frac) * ry * 0.24
            part.sphere(
                (cx + dx, toe_y, z0 + h * 0.34),
                rx * 0.28,
                ry * 0.27,
                h * 0.34,
                toe_pal or pal_paw,
                segs=6,
                rings=4,
            )
            if pal_claw:
                part.mat_kind = "gloss"
                sin_y, cos_y = math.sin(yaw), math.cos(yaw)
                base = Vector((cx + dx, toe_y - ry * 0.14, z0 + h * 0.32))
                mid = Vector((cx + dx + sin_y * claw_len * 0.25, toe_y - ry * 0.14 - cos_y * claw_len * 0.52, z0 + h * 0.24))
                tip = Vector((cx + dx + sin_y * claw_len * 0.45, toe_y - ry * 0.14 - cos_y * claw_len, z0 + 0.005))
                part.limb(
                    [
                        (base, claw_r, claw_r * 0.95),
                        (mid, claw_r * 0.68, claw_r * 0.64),
                        (tip, max(0.002, claw_r * 0.12), max(0.002, claw_r * 0.12)),
                    ],
                    pal_claw,
                    segs=5,
                    cap_start=pal_claw,
                    cap_end=pal_claw,
                    smooth_path=False,
                )
        part.mat_kind = prev_kind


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
    """Build a crisp 5-station low-poly cambered leaf, petal, or feather blade with center rib."""
    pal_bot = pal_bot or pal_top
    b, m, t = Vector(base), Vector(mid), Vector(tip)
    ctrl = m * 2.0 - (b + t) * 0.5
    s_vals = (0.0, 0.24, 0.50, 0.76, 1.0)
    pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in s_vals]

    widths = [
        width_base,
        width_base * 0.45 + width_mid * 0.62,
        width_mid,
        width_mid * 0.62,
        max(0.005, width_mid * 0.09),
    ]
    thicks = [
        thick,
        thick * 0.90,
        thick * 0.74,
        thick * 0.46,
        max(0.003, thick * 0.14),
    ]

    rings = []
    n_pts = len(pts)
    for i, p in enumerate(pts):
        tan = pts[min(i + 1, n_pts - 1)] - pts[max(i - 1, 0)]
        u, v = core.ortho_frame(tan, up_hint)
        hw, ht = widths[i] * 0.5, thicks[i] * 0.5
        rings.append(
            [
                p + u * hw - v * (ht * 0.08),
                p + u * (hw * 0.42) + v * (ht * 0.48),
                p + v * (ht * 0.96),  # raised center rib
                p - u * (hw * 0.42) + v * (ht * 0.48),
                p - u * hw - v * (ht * 0.08),
                p - v * (ht * 0.66),
            ]
        )

    vr = part.loft(rings, lambda _k, idx: pal_top if idx in (0, 1, 2, 3) else pal_bot, cap_start=pal_bot)
    tan_end = (t - pts[-2]).normalized() if (t - pts[-2]).length > 1e-5 else (t - b).normalized()
    part.fan(vr[-1], t + tan_end * max(0.004, width_mid * 0.05), pal_top)


def _add_beveled_bolt(part: core.Part, seg_pts, edge_pal: str | None = None, edge_kind: str | None = None):
    """Build a crisp beveled lightning bolt chain with chamfered facets and glossy/emissive edge."""
    prev_kind = part.mat_kind
    auto_edge_pal = edge_pal or next((k for k in ("bolt_glow", "spark", "glow", "yellow_hi") if k in core.PALETTE), None)
    if edge_kind is not None:
        resolved_edge_kind = edge_kind
    elif auto_edge_pal and core.infer_mat_slot(auto_edge_pal) == 3:
        resolved_edge_kind = "emissive"
    else:
        resolved_edge_kind = "gloss"

    total_segs = len(seg_pts)
    for seg_i, (a, b, rad, col_k) in enumerate(seg_pts):
        va, vb = Vector(a), Vector(b)
        tan = vb - va
        tan_n = tan.normalized() if tan.length > 1e-6 else Vector((0, 0, 1))
        # Slight overlap at internal kinks so sharp bends seal cleanly
        va_ext = va - (tan_n * (rad * 0.12) if seg_i > 0 else Vector((0, 0, 0)))
        vb_ext = vb + (tan_n * (rad * 0.12) if seg_i < total_segs - 1 else Vector((0, 0, 0)))
        u, v = core.ortho_frame(tan_n, Vector((1, 0, 0)))
        rx, ry = rad * 0.36, rad * 0.92
        tip_scale = 1.08 if seg_i < total_segs - 1 else 0.72
        profile = [
            (rx * 0.32, ry),
            (rx, ry * 0.56),
            (rx, -ry * 0.56),
            (rx * 0.32, -ry),
            (-rx * 0.32, -ry),
            (-rx, -ry * 0.56),
            (-rx, ry * 0.56),
            (-rx * 0.32, ry),
        ]
        ra = [part.vert(va_ext + u * px + v * py) for px, py in profile]
        rb = [part.vert(vb_ext + u * (px * tip_scale) + v * (py * tip_scale)) for px, py in profile]

        is_base_wood = "brown" in (col_k or "").lower()
        pal_e = col_k if is_base_wood else (auto_edge_pal or col_k)
        part.mat_kind = prev_kind
        part.face(ra[::-1], col_k)

        for idx in range(8):
            nxt = (idx + 1) % 8
            if not is_base_wood and idx in (7, 3):
                part.mat_kind = resolved_edge_kind
                face_pal = pal_e
            elif not is_base_wood and idx in (0, 2, 4, 6):
                part.mat_kind = "gloss"
                face_pal = col_k
            else:
                part.mat_kind = prev_kind
                face_pal = col_k
            part.face((ra[idx], ra[nxt], rb[nxt], rb[idx]), face_pal)

        if seg_i == total_segs - 1:
            part.mat_kind = resolved_edge_kind if not is_base_wood else prev_kind
            part.fan(rb, vb_ext + tan_n * (rad * 0.95), pal_e)
        else:
            part.mat_kind = prev_kind
            part.face(rb, col_k)

    part.mat_kind = prev_kind


def _add_layered_flame(
    part: core.Part,
    base: Vector,
    height: float,
    radius: float,
    pal_out: str,
    pal_in: str,
    tag_core: str | None = None,
    tag_outer: str | None = None,
):
    """Build a rich volumetric 3D teardrop flame: inner yellow core, outer teardrop shell, radial tongues & wisps."""
    prev_kind = part.mat_kind
    prev_tag = part.tag
    part.mat_kind = "emissive"
    if tag_core:
        part.tag = tag_core
    bx, by, bz = base
    # 1) 8-seg vivid bright yellow inner teardrop core
    in_sec = core.Sec(
        [
            (bz + height * 0.01, by - radius * 0.05, radius * 0.44, radius * 0.44, radius * 0.44),
            (bz + height * 0.24, by - radius * 0.08, radius * 0.62, radius * 0.60, radius * 0.58),
            (bz + height * 0.54, by - radius * 0.05, radius * 0.40, radius * 0.40, radius * 0.38),
            (bz + height * 0.78, by - radius * 0.01, radius * 0.16, radius * 0.16, radius * 0.16),
        ]
    )
    in_rings = [[Vector((p.x + bx, p.y, p.z)) for p in in_sec.ring(z, 8)] for z in in_sec.z]
    in_vr = part.loft(in_rings, pal_in, cap_start=pal_in)
    part.fan(in_vr[-1], Vector((bx + radius * 0.03, by + radius * 0.03, bz + height * 0.92)), pal_in)

    # 2) Rich volumetric 10-seg teardrop flame body cupping the lower/rear core (reads full from every angle)
    if tag_outer:
        part.tag = tag_outer
    mid_pal = "flame_mid" if "flame_mid" in core.PALETTE else pal_out
    outer_sec = core.Sec(
        [
            (bz - height * 0.02, by, radius * 0.36, radius * 0.36, radius * 0.36),
            (bz + height * 0.18, by + radius * 0.04, radius * 0.84, radius * 0.72, radius * 0.80),
            (bz + height * 0.42, by + radius * 0.06, radius * 0.72, radius * 0.60, radius * 0.70),
            (bz + height * 0.66, by + radius * 0.05, radius * 0.44, radius * 0.36, radius * 0.44),
            (bz + height * 0.88, by + radius * 0.03, radius * 0.16, radius * 0.14, radius * 0.16),
        ]
    )
    # Offset forward arc slightly open so the glowing yellow inner teardrop shines cleanly from 3/4 & front
    out_rings = []
    for k, z in enumerate(outer_sec.z):
        ring = outer_sec.ring(z, 10)
        adj = []
        for p in ring:
            if p.y < by - radius * 0.14 and 0 < k < 4:
                adj.append(Vector((p.x * 0.70 + bx, by - radius * 0.15, p.z)))
            else:
                adj.append(Vector((p.x + bx, p.y, p.z)))
        out_rings.append(adj)
    out_vr = part.loft(
        out_rings,
        lambda k, _i: pal_out if k >= 1 else mid_pal,
        cap_start=pal_out,
    )
    part.fan(out_vr[-1], Vector((bx - radius * 0.04, by + radius * 0.06, bz + height * 1.08)), pal_out)

    # 3) Inner yellow flame licks rising dynamically inside the outer teardrop crown
    if tag_core:
        part.tag = tag_core
    for ang, h_mul, w_mul in ((0.18, 0.90, 0.50), (2.15, 0.76, 0.44), (-2.10, 0.74, 0.44)):
        sx, cy = math.sin(ang), math.cos(ang)
        rad_out = Vector((sx, cy, 0.15)).normalized()
        _add_curved_blade(
            part,
            Vector((bx + sx * radius * 0.14, by + cy * radius * 0.12, bz + height * 0.06)),
            Vector((bx + sx * radius * 0.44, by + cy * radius * 0.36, bz + height * 0.48 * h_mul)),
            Vector((bx + sx * radius * 0.10, by + cy * radius * 0.08, bz + height * h_mul)),
            radius * w_mul,
            radius * w_mul * 1.08,
            radius * 0.28,
            pal_in,
            pal_in,
            up_hint=rad_out,
        )

    # 4) 7 swirling tapered outer flame tongues distributed radially with outward radial up_hints
    tongue_specs = [
        (0.0, 1.16, 0.76, 0.20, 0.34),
        (0.92, 1.02, 0.68, 0.32, 0.42),
        (-0.92, 0.98, 0.68, -0.30, 0.42),
        (1.85, 0.86, 0.62, 0.34, 0.44),
        (-1.85, 0.84, 0.62, -0.34, 0.44),
        (2.65, 0.72, 0.54, 0.26, 0.38),
        (-2.65, 0.70, 0.54, -0.26, 0.38),
    ]
    for ang, h_mul, w_mul, twist, r_mul in tongue_specs:
        if abs(ang) < 1.0:
            if tag_core:
                part.tag = tag_core
        elif tag_outer:
            part.tag = tag_outer
        sx, cy = math.sin(ang), math.cos(ang)
        sx_m, cy_m = math.sin(ang + twist), math.cos(ang + twist)
        sx_t, cy_t = math.sin(ang + twist * 0.55), math.cos(ang + twist * 0.55)
        b_pt = Vector((bx + sx * radius * r_mul, by + cy * radius * r_mul * 0.80, bz + height * 0.03))
        m_pt = Vector((bx + sx_m * radius * 0.88, by + cy_m * radius * 0.74, bz + height * 0.48 * h_mul))
        t_pt = Vector((bx + sx_t * radius * 0.20, by + cy_t * radius * 0.16, bz + height * h_mul))
        rad_out = Vector((-sx_m, -cy_m, 0.22)).normalized()
        t_mid_pal = mid_pal if abs(ang) > 0.4 else pal_out
        _add_curved_blade(
            part,
            b_pt,
            m_pt,
            t_pt,
            radius * w_mul,
            radius * w_mul * 1.12,
            radius * 0.30,
            pal_out,
            t_mid_pal,
            up_hint=rad_out,
        )

    # 5) Subtle ember wisps nestled close to upper teardrop flame silhouette
    if tag_outer:
        part.tag = tag_outer
    for wx, wy, wz, wr, wh, w_pal in (
        (radius * 0.30, radius * 0.10, height * 0.76, radius * 0.085, height * 0.15, pal_in),
        (-radius * 0.32, -radius * 0.04, height * 0.70, radius * 0.080, height * 0.14, pal_out),
    ):
        w_base = Vector((bx + wx, by + wy, bz + wz))
        part.sphere(w_base, wr, wr, wr * 1.18, w_pal, segs=5, rings=4)
        part.cone(w_base + Vector((0, 0, wr * 0.4)), w_base + Vector((wx * 0.14, wy * 0.14, wh)), wr * 0.64, w_pal, segs=5)

    part.tag = prev_tag
    part.mat_kind = prev_kind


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

    # Windows can transiently reject the GLB write (Errno 22) while other tools hold the file; retry.
    import time

    for attempt in range(30):
        try:
            core.export_model(arm, core.OBJECTS, blend_path, glb_path)
            break
        except (OSError, RuntimeError) as exc:
            if attempt == 29:
                raise
            print(f"[{cid}] export retry {attempt + 1} after: {str(exc)[:80]}")
            time.sleep(1.5)
    core.render_preview_sheet(preview_path, target_z=target_z, ortho_scale=ortho_scale, face_target=face_target, face_ortho=face_ortho)


def _curved_belly_rings(
    sec: core.Sec,
    z_spans: list[tuple[float, float]],
    segs: int,
    half_w: int,
) -> list[list[Vector]]:
    """Build L/R-symmetric cross-section rings whose front belly quad count stays fixed while angular span varies smoothly."""
    assert segs % 2 == 0 and 1 <= half_w < segs // 2
    rem = segs - 2 * half_w
    rings: list[list[Vector]] = []
    for z, span in z_spans:
        thetas = [0.0] * segs
        thetas[0] = -math.pi * 0.5
        for m in range(1, half_w + 1):
            ang = span * (m / half_w)
            thetas[m] = -math.pi * 0.5 + ang
            thetas[segs - m] = -math.pi * 0.5 - ang
        back_arc = 2.0 * math.pi - 2.0 * span
        for j in range(1, rem):
            thetas[half_w + j] = (-math.pi * 0.5 + span) + back_arc * (j / rem)
        rings.append([sec.pt(th, z) for th in thetas])
    return rings


def _orient_tail_rings(
    pts_rads: list[tuple[tuple[float, float, float], float, float]],
    segs: int = 12,
    smooth_path: bool = True,
) -> list[list[Vector]]:
    """Loft-ready tail rings whose vertex 0 always sits symmetrically at the bottom-center underside."""
    if smooth_path and len(pts_rads) >= 3:
        raw_pts = [Vector(item[0]) for item in pts_rads]
        raw_rads = [Vector((float(item[1]), float(item[2]), 0.0)) for item in pts_rads]
        sm_pts = core.catmull(raw_pts, samples=3)
        sm_rads = core.catmull(raw_rads, samples=3)
        pts_rads = [(p, max(1e-4, r.x), max(1e-4, r.y)) for p, r in zip(sm_pts, sm_rads)]

    rings: list[list[Vector]] = []
    m = len(pts_rads)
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
        rings.append(core.axis_ring(p, u_ax, v_ax, rx, ry, segs, start=-math.pi * 0.5))
    return rings


# ======================================================================================
# 1. PYROJOE (Fire) — ~1.06 m bipedal flame lizard
# ======================================================================================
def build_pyrojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "orange": "#f27e28",
        "orange_hi": "#fa9e4b",
        "orange_dk": "#c95b14",
        "cream": "#fae6b8",
        "cream_sh": "#dfc08a",
        "flame_out": "#e63b14",
        "flame_mid": "#f7881e",
        "flame_in": "#ffe44a",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "tail1", "tail2", "flame_a", "flame_b", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Pyrojoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Pyrojoe_Face")

    head_c = (0.0, -0.095, 0.692)
    head_rad = (0.160, 0.172, 0.150)

    def _add_charmander_teardrop_flame(part: core.Part, base: Vector, height: float, radius: float):
        """Vivid multi-layered crimson-amber-gold flame plume seated solidly onto the tail tip."""
        prev_kind = part.mat_kind
        prev_tag = part.tag
        part.mat_kind = "emissive"
        bx, by, bz = base

        # 1) Sculpted crimson-to-amber outer flame mantle with dynamic asymmetric flame-lick wave
        part.tag = "flame_b"
        mantle_specs = (
            (bz - height * 0.06, by, 0.0, radius * 0.34, radius * 0.34, 0.00),
            (bz + height * 0.12, by + radius * 0.04, 0.010, radius * 0.84, radius * 0.72, 0.16),
            (bz + height * 0.34, by + radius * 0.08, 0.022, radius * 0.78, radius * 0.66, 0.22),
            (bz + height * 0.56, by + radius * 0.10, 0.018, radius * 0.54, radius * 0.46, 0.20),
            (bz + height * 0.78, by + radius * 0.12, 0.008, radius * 0.28, radius * 0.24, 0.14),
            (bz + height * 0.95, by + radius * 0.13, -0.005, radius * 0.09, radius * 0.09, 0.00),
        )
        m_rings = []
        for k, (mz, my, mx_off, rx, ry, wave) in enumerate(mantle_specs):
            ring = []
            for i in range(14):
                th = -math.pi * 0.5 + 2.0 * math.pi * i / 14
                mod = 1.0 + wave * math.cos(5.0 * th + k * 0.55)
                px = bx + mx_off + rx * mod * math.cos(th)
                py = my + ry * mod * math.sin(th)
                if math.sin(th) < -0.25 and 1 <= k <= 4:
                    py = my + ry * 0.50 * math.sin(th)
                ring.append(Vector((px, py, mz)))
            m_rings.append(ring)
        m_vr = part.loft(
            m_rings,
            lambda k, _i: "flame_mid" if k <= 1 else ("flame_out" if k >= 3 else "flame_mid"),
            closed=True,
            cap_start="flame_mid",
        )
        part.fan(m_vr[-1], Vector((bx - radius * 0.04, by + radius * 0.16, bz + height * 1.12)), "flame_out")

        # 2) Three dynamic curling outer flame tongues (crimson-to-amber) wrapping the plume
        for ang, h_t, twist, r_off in ((0.35, 1.02, 0.26, 0.34), (2.15, 0.86, 0.24, 0.42), (-1.95, 0.82, -0.24, 0.42)):
            sx, cy = math.sin(ang), math.cos(ang)
            sx_m, cy_m = math.sin(ang + twist), math.cos(ang + twist)
            pts = [
                Vector((bx + sx * radius * r_off, by + cy * radius * r_off, bz + height * 0.06)),
                Vector((bx + sx_m * radius * 0.82, by + cy_m * radius * 0.72, bz + height * 0.38 * h_t)),
                Vector((bx + sx_m * radius * 0.54, by + cy_m * radius * 0.48, bz + height * 0.72 * h_t)),
                Vector((bx + sx * radius * 0.16, by + cy * radius * 0.18, bz + height * h_t)),
            ]
            rads = [
                (radius * 0.32, radius * 0.20),
                (radius * 0.28, radius * 0.18),
                (radius * 0.18, radius * 0.12),
                (radius * 0.05, radius * 0.04),
            ]
            rad_out = Vector((sx_m, cy_m, 0.20)).normalized()
            t_rings = []
            for idx_p, (cp, (rw, rt)) in enumerate(zip(pts, rads)):
                tan = (pts[min(idx_p + 1, 3)] - pts[max(idx_p - 1, 0)]).normalized()
                u_ax, v_ax = core.ortho_frame(tan, rad_out)
                t_rings.append(core.axis_ring(cp, u_ax, v_ax, rw, rt, 6))
            part.loft(t_rings, lambda k, _i: "flame_mid" if k == 0 else "flame_out", closed=True, cap_start="flame_mid", cap_end="flame_out")

        # 3) Radiant golden-yellow inner teardrop core glowing inside the amber-crimson mantle
        part.tag = "flame_a"
        in_sec = core.Sec(
            [
                (bz - height * 0.04, by - radius * 0.03, radius * 0.22, radius * 0.22, radius * 0.22),
                (bz + height * 0.18, by - radius * 0.12, radius * 0.56, radius * 0.50, radius * 0.52),
                (bz + height * 0.42, by - radius * 0.08, radius * 0.42, radius * 0.38, radius * 0.40),
                (bz + height * 0.66, by - radius * 0.02, radius * 0.20, radius * 0.18, radius * 0.20),
                (bz + height * 0.84, by + radius * 0.03, radius * 0.06, radius * 0.06, radius * 0.06),
            ]
        )
        in_rings = [[Vector((p.x + bx, p.y, p.z)) for p in in_sec.ring(z, 12)] for z in in_sec.z]
        in_vr = part.loft(
            in_rings,
            lambda k, _i: "flame_in" if k <= 2 else "flame_mid",
            closed=True,
            cap_start="flame_in",
        )
        part.fan(in_vr[-1], Vector((bx + radius * 0.02, by + radius * 0.06, bz + height * 0.96)), "flame_mid")

        part.tag = prev_tag
        part.mat_kind = prev_kind

    body = core.Part("Pyrojoe_Body")
    # Sleek tapered salamander cranium framing Joe's face cleanly
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Pyrojoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="orange",
        pal_rim=None,
        face_scale=(0.76, 0.72),
        tag="head",
        segs=18,
        rings=10,
        protrude=0.007,
        mat_kind="body",
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=1,
        uv_fn=uv_fn,
        jitter=0.015,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # Smoothly integrated tapered baby-salamander chin & cheeks seated cleanly below Joe's face (zero protruding goatee!)
    body.tag = "head"
    body.sphere((0.0, -0.098, 0.584), 0.096, 0.082, 0.044, "orange", segs=12, rings=6)
    for side in (1, -1):
        # Smooth cheek cushions bridging skull, jaw, and neck seamlessly
        body.sphere((0.092 * side, -0.096, 0.634), 0.058, 0.064, 0.048, "orange", segs=10, rings=6)
        brow_pts = [
            Vector((0.022 * side, -0.194, 0.778)),
            Vector((0.078 * side, -0.170, 0.772)),
            Vector((0.108 * side, -0.122, 0.750)),
            Vector((0.088 * side, -0.068, 0.804)),
            Vector((0.024 * side, -0.098, 0.822)),
        ]
        body.bevel_plate(
            brow_pts,
            Vector((-0.012 * side, 0.036, -0.018)),
            "orange_hi",
            "orange",
            "orange",
            bevel=0.28,
        )

    # Sleek athletic Gen-1 salamander torso leaning gently forward with strictly L/R-symmetric bright cream belly
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.148, 0.044, 0.146, 0.136, 0.146),
            (0.215, 0.034, 0.194, 0.180, 0.190),
            (0.290, 0.018, 0.206, 0.190, 0.202),
            (0.365, 0.000, 0.192, 0.176, 0.188),
            (0.435, -0.020, 0.168, 0.154, 0.168),
            (0.500, -0.042, 0.142, 0.130, 0.144),
            (0.560, -0.064, 0.120, 0.110, 0.124),
            (0.612, -0.080, 0.106, 0.098, 0.110),
            (0.652, -0.090, 0.098, 0.090, 0.102),
        ],
        pf=0.88,
        pb=1.0,
    )
    t_segs = 24
    t_half_w = 5
    z_spans = [
        (0.148, 0.42),
        (0.215, 0.72),
        (0.290, 0.84),
        (0.365, 0.80),
        (0.435, 0.68),
        (0.500, 0.54),
        (0.560, 0.42),
        (0.612, 0.34),
        (0.652, 0.26),
    ]
    rings = _curved_belly_rings(torso_sec, z_spans, t_segs, t_half_w)
    belly_set = core.ring_front_set(t_segs, t_half_w)
    t_back = core.ring_back_set(t_segs, 3)

    def pyro_torso_pal(k: int, i: int) -> str:
        if i in belly_set:
            return "cream_sh" if k == 0 else "cream"
        return "orange_dk" if i in t_back else "orange"

    body.loft(rings, pyro_torso_pal, closed=True, cap_start="orange_dk", cap_end="orange")

    # Athletic salamander thighs -> bent knees -> sturdy grounded 3-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.128 * side, 0.014, 0.242), 0.112, 0.120, 0.108, "orange", segs=10, rings=6)
        body.tag = tag
        body.limb(
            [
                ((0.102 * side, 0.012, 0.246), 0.108, 0.118),
                ((0.168 * side, -0.064, 0.158), 0.086, 0.096),
                ((0.160 * side, -0.002, 0.082), 0.062, 0.070),
                ((0.160 * side, -0.020, 0.034), 0.056, 0.062),
            ],
            lambda k, _i: "orange" if k <= 4 else "orange_dk",
            segs=10,
            cap_start="orange",
            cap_end="orange",
            smooth_path=True,
        )
        _add_arched_paw(
            body,
            0.160 * side,
            -0.070,
            0.0,
            0.132,
            0.178,
            0.066,
            "orange",
            "claw",
            claw_count=3,
            claw_len=0.050,
            claw_r=0.015,
            toe_pal="orange_hi",
        )

    # Lively forward-angled 3-clawed arms seated deeply in sleek athletic shoulders
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.116 * side, -0.038, 0.482), 0.066, 0.066, 0.062, "orange", segs=10, rings=6)
        body.tag = tag
        body.limb(
            [
                ((0.098 * side, -0.038, 0.482), 0.060, 0.058),
                ((0.194 * side, -0.090, 0.450), 0.050, 0.048),
                ((0.218 * side, -0.166, 0.448), 0.042, 0.040),
                ((0.188 * side, -0.218, 0.476), 0.038, 0.036),
            ],
            "orange",
            segs=10,
            cap_start="orange",
            cap_end="orange_hi",
            smooth_path=True,
        )
        body.sculpted_claw_hand(
            wrist=(0.188 * side, -0.218, 0.476),
            forward=(-0.20 * side, -0.92, 0.34),
            up=(0.06 * side, 0.34, 0.94),
            side=(0.94 * side, -0.22 * side, 0.0),
            radius=0.042,
            pal_hand="orange_hi",
            pal_claw="claw",
            fingers=3,
        )

    # Gracefully curving tapered orange tail sweeping outward/up with bright cream underside & vivid flame plume
    t_tail_segs = 14
    tail_under = core.ring_front_set(t_tail_segs, 2)
    body.tag = "tail1"
    t1_rings = _orient_tail_rings(
        [
            ((0.0, 0.056, 0.214), 0.136, 0.128),
            ((0.036, 0.204, 0.186), 0.114, 0.108),
            ((0.090, 0.352, 0.208), 0.090, 0.086),
            ((0.140, 0.476, 0.292), 0.068, 0.066),
        ],
        segs=t_tail_segs,
        smooth_path=True,
    )
    body.loft(
        t1_rings,
        lambda k, i: ("cream_sh" if k <= 3 else "cream") if i in tail_under else "orange",
        closed=True,
        cap_start="orange_dk",
        cap_end="orange",
    )
    body.tag = "tail2"
    t2_rings = _orient_tail_rings(
        [
            ((0.134, 0.466, 0.282), 0.068, 0.066),
            ((0.168, 0.556, 0.388), 0.054, 0.052),
            ((0.182, 0.588, 0.492), 0.044, 0.042),
            ((0.174, 0.578, 0.588), 0.038, 0.038),
        ],
        segs=t_tail_segs,
        smooth_path=True,
    )
    body.loft(
        t2_rings,
        lambda _k, i: "cream" if i in tail_under else "orange_hi",
        closed=True,
        cap_start="orange",
        cap_end="flame_mid",
    )
    _add_charmander_teardrop_flame(body, Vector((0.174, 0.578, 0.580)), height=0.35, radius=0.142)

    core.finalize(body, mat_pal, col, seed=11, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.25), (0.0, 0.0, 0.40)),
        ("Body", "Root", (0.0, 0.0, 0.40), (0.0, -0.065, 0.59)),
        ("Head", "Body", (0.0, -0.084, 0.60), (0.0, -0.095, 0.84)),
        ("Tail1", "Body", (0.0, 0.11, 0.23), (0.140, 0.476, 0.292)),
        ("Tail2", "Tail1", (0.140, 0.476, 0.292), (0.174, 0.578, 0.576)),
        ("FlameA", "Tail2", (0.174, 0.578, 0.568), (0.174, 0.578, 0.84)),
        ("FlameB", "Tail2", (0.174, 0.578, 0.568), (0.174, 0.578, 0.84)),
        ("Arm.L", "Body", (0.118, -0.042, 0.482), (0.188, -0.218, 0.476)),
        ("Arm.R", "Body", (-0.118, -0.042, 0.482), (-0.188, -0.218, 0.476)),
        ("Leg.L", "Root", (0.126, 0.014, 0.242), (0.160, -0.026, 0.04)),
        ("Leg.R", "Root", (-0.126, 0.014, 0.242), (-0.160, -0.026, 0.04)),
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
        s2 = math.sin(2 * math.pi * t - 0.65)
        w1 = math.sin(4 * math.pi * t)
        w2 = math.sin(6 * math.pi * t + 0.5)
        w3 = math.cos(4 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 3.5 * s)],
                "Head": [((1, 0, 0), -2.5 * s), ((0, 0, 1), 5 * c)],
                "Tail1": [((0, 0, 1), 12 * s), ((1, 0, 0), 4 * c)],
                "Tail2": [((0, 0, 1), 18 * s2), ((1, 0, 0), 8 * s)],
                "FlameA": [((0, 1, 0), 11 * w1), ((1, 0, 0), 6 * w3)],
                "FlameB": [((0, 1, 0), -14 * w2), ((1, 0, 0), -8 * w1)],
                "Arm.L": [((1, 0, 0), -7 * s), ((0, 1, 0), 6 * c)],
                "Arm.R": [((1, 0, 0), -7 * s), ((0, 1, 0), -6 * c)],
            },
            (0, 0, 0.016 * abs(s)),
            {
                "FlameA": {"scale": (1.0 - 0.08 * w1, 1.06 + 0.14 * w1 + 0.04 * w2, 1.0 - 0.08 * w1)},
                "FlameB": {
                    "scale": (1.0 + 0.10 * w2, 1.04 - 0.12 * w1 + 0.08 * w2, 1.0 + 0.10 * w2),
                    "loc": (0.0, 0.0, 0.014 * (0.5 + 0.5 * w2)),
                },
            },
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        f1 = math.sin(4 * math.pi * t)
        f2 = math.sin(8 * math.pi * t + 0.7)
        return (
            {
                "Body": [((0, 1, 0), 5 * s), ((1, 0, 0), 7)],
                "Head": [((0, 0, 1), -5 * s), ((1, 0, 0), -4)],
                "Leg.L": [((1, 0, 0), 28 * s)],
                "Leg.R": [((1, 0, 0), -28 * s)],
                "Arm.L": [((1, 0, 0), -20 * s), ((0, 0, 1), 6 * c)],
                "Arm.R": [((1, 0, 0), 20 * s), ((0, 0, 1), 6 * c)],
                "Tail1": [((0, 0, 1), 16 * s)],
                "Tail2": [((0, 0, 1), -18 * c)],
                "FlameA": [((1, 0, 0), -14 + 8 * f1), ((0, 1, 0), 11 * f2)],
                "FlameB": [((1, 0, 0), -18 - 10 * f2), ((0, 1, 0), -15 * f1)],
            },
            (0, 0, 0.032 * abs(s)),
            {
                "FlameA": {"scale": (0.96 - 0.06 * f1, 1.08 + 0.16 * f2, 0.96 - 0.06 * f1)},
                "FlameB": {
                    "scale": (1.02 + 0.08 * f2, 1.06 - 0.14 * f1, 1.02 + 0.08 * f2),
                    "loc": (0.0, 0.012, 0.016 * (0.5 + 0.5 * f2)),
                },
            },
        )

    def attack(t):
        # Anticipation crouch/coil -> fiery claw & tail-whip lunge + roaring flame surge -> follow-through
        if t < 0.25:
            w = math.sin(math.pi * 0.5 * (t / 0.25))
            return (
                {
                    "Body": [((1, 0, 0), -10 * w)],
                    "Head": [((1, 0, 0), 6 * w)],
                    "Arm.L": [((1, 0, 0), 20 * w), ((0, 1, 0), -18 * w)],
                    "Arm.R": [((1, 0, 0), 20 * w), ((0, 1, 0), 18 * w)],
                    "Tail1": [((0, 0, 1), -22 * w), ((1, 0, 0), 8 * w)],
                    "Tail2": [((0, 0, 1), -18 * w)],
                    "FlameA": [((1, 0, 0), 8 * w)],
                    "FlameB": [((1, 0, 0), 12 * w)],
                },
                (0, 0.06 * w, -0.02 * w),
                {
                    "FlameA": {"scale": (1.0 + 0.06 * w, 1.0 - 0.12 * w, 1.0 + 0.06 * w)},
                    "FlameB": {"scale": (1.0 + 0.08 * w, 1.0 - 0.14 * w, 1.0 + 0.08 * w)},
                },
            )
        u = (t - 0.25) / 0.75
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        cr = math.sin(6 * math.pi * u)
        return (
            {
                "Body": [((1, 0, 0), -10 * blend + 22 * p)],
                "Head": [((1, 0, 0), 6 * blend - 14 * p)],
                "Arm.L": [((1, 0, 0), 20 * blend - 38 * p), ((0, 0, 1), 24 * p)],
                "Arm.R": [((1, 0, 0), 20 * blend - 38 * p), ((0, 0, 1), -24 * p)],
                "Tail1": [((0, 0, 1), -22 * blend + 32 * p), ((1, 0, 0), 8 * blend - 22 * p)],
                "Tail2": [((0, 0, 1), -18 * blend + 38 * p), ((1, 0, 0), -24 * p)],
                "FlameA": [((1, 0, 0), 8 * blend - 14 * p), ((0, 1, 0), 14 * cr * p)],
                "FlameB": [((1, 0, 0), 12 * blend - 18 * p), ((0, 1, 0), -16 * cr * p)],
            },
            (0, -0.20 * p + 0.06 * blend, 0.08 * p - 0.02 * blend),
            {
                "FlameA": {
                    "scale": (
                        1.0 + 0.06 * blend + 0.24 * p,
                        1.0 - 0.12 * blend + 0.45 * p + 0.08 * cr * p,
                        1.0 + 0.06 * blend + 0.24 * p,
                    )
                },
                "FlameB": {
                    "scale": (
                        1.0 + 0.08 * blend + 0.26 * p - 0.06 * cr * p,
                        1.0 - 0.14 * blend + 0.40 * p - 0.08 * cr * p,
                        1.0 + 0.08 * blend + 0.26 * p,
                    ),
                    "loc": (0.0, 0.0, 0.028 * p),
                },
            },
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        wob = math.sin(6 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((1, 0, 0), -14 * p), ((0, 0, 1), 14 * sh)],
                "Arm.L": [((0, 1, 0), -28 * p)],
                "Arm.R": [((0, 1, 0), 28 * p)],
                "Tail1": [((1, 0, 0), 22 * p)],
                "Tail2": [((1, 0, 0), 24 * p)],
                "FlameA": [((0, 1, 0), 18 * wob)],
                "FlameB": [((0, 1, 0), -22 * wob)],
            },
            (0, 0.14 * p, 0.03 * p),
            {
                "FlameA": {"scale": (1.0 - 0.24 * p, 1.0 - 0.28 * p, 1.0 - 0.24 * p)},
                "FlameB": {"scale": (1.0 - 0.26 * p, 1.0 - 0.28 * p, 1.0 - 0.26 * p)},
            },
        )

    bake_and_finish(
        "pyrojoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.8, walk), ("Attack", 0.9, attack), ("Hit", 0.6, hit)],
        "Root",
        target_z=0.52,
        ortho_scale=1.36,
        face_target=(head_c[0], head_c[1] - head_rad[1], head_c[2]),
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
        "spot": "#1d5848",
        "bulb": "#389f48",
        "bulb_hi": "#62c757",
        "bulb_tip": "#99e05a",
        "bulb_rib": "#267834",
        "vine": "#389c46",
        "bud": "#b8ef6a",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "bulb", "vine_l", "vine_r", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Bulbajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Bulbajoe_Face")

    head_c = (0.0, -0.258, 0.348)
    head_rad = (0.214, 0.178, 0.148)

    def _add_contoured_spot(
        part: core.Part,
        front_pts: list[Vector],
        ctr_pt: Vector,
        out_nrm: Vector,
        depth: float = 0.015,
        pal_spot: str = "spot",
        pal_rim: str = "teal_dk",
    ):
        """Build a closed, surface-hugging contoured spot lens embedded cleanly into curved skin."""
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
        vr_f = [part.vert(p) for p in pts_f]
        vr_b = [part.vert(p) for p in pts_b]
        vc_f = part.vert(ctr_pt)
        vc_b = part.vert(ctr_b)
        for i in range(n):
            j = (i + 1) % n
            part.face((vr_f[i], vr_f[j], vc_f), pal_spot)
            part.face((vr_b[j], vr_b[i], vr_f[i], vr_f[j]), pal_rim)
            part.face((vr_b[j], vr_b[i], vc_b), pal_rim)

    def _add_garlic_sepal(
        part: core.Part,
        bulb_sec: core.Sec,
        ang: float,
        z_start: float,
        z_end: float,
        w_base: float,
        w_mid: float,
        thick: float,
        pal_top: str,
        pal_rib: str,
        twist: float = 0.0,
        crown_pt: Vector | None = None,
    ):
        """Build a tightly-hugging ribbed garlic-clove sepal embedded at base and tucking into the crown."""
        s_vals = (0.0, 0.22, 0.48, 0.74, 0.90, 1.0)
        pts = []
        rads_out = []
        for s in s_vals:
            zz = z_start + (z_end - z_start) * s
            cur_ang = ang + twist * s
            # Embed base deeply (-0.011m) inside bulb surface so zero base step; swell cleanly at belly
            grow = -0.011 * (1.0 - s) ** 1.3 + 0.011 * math.sin(math.pi * s)
            surf_p = bulb_sec.pt(-math.pi / 2 + cur_ang, zz, grow=grow)
            cy, _, _, _ = bulb_sec.at(zz)
            rad = Vector((surf_p.x, surf_p.y - cy, 0.0))
            if rad.length < 1e-4:
                rad = Vector((math.sin(cur_ang), -math.cos(cur_ang), 0.0))
            rad.normalize()
            if s > 0.80 and crown_pt is not None:
                surf_p = surf_p.lerp(crown_pt, (s - 0.80) / 0.20 * 0.65)
            pts.append(surf_p)
            rads_out.append((rad + Vector((0.0, 0.0, 0.30 * s))).normalized())

        widths = [
            w_base,
            w_base * 0.45 + w_mid * 0.60,
            w_mid,
            w_mid * 0.68,
            w_mid * 0.34,
            max(0.012, w_mid * 0.14),
        ]
        thicks = [
            thick * 0.85,
            thick,
            thick * 0.88,
            thick * 0.68,
            thick * 0.42,
            max(0.008, thick * 0.20),
        ]
        rings = []
        n_pts = len(pts)
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, n_pts - 1)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, rads_out[i])
            hw, ht = widths[i] * 0.5, thicks[i] * 0.5
            rings.append(
                [
                    p + u * hw - v * (ht * 0.20),
                    p + u * (hw * 0.42) + v * (ht * 0.52),
                    p + v * ht,
                    p - u * (hw * 0.42) + v * (ht * 0.52),
                    p - u * hw - v * (ht * 0.20),
                    p - v * (ht * 0.72),
                ]
            )
        vr = part.loft(
            rings,
            lambda k, idx: ("bulb_tip" if k >= 3 else pal_top) if idx in (1, 2) else pal_rib,
            closed=True,
            cap_start=pal_rib,
        )
        tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else Vector((0, 0, 1))
        part.fan(vr[-1], pts[-1] + tan_end * 0.014, "bulb_tip")

    body = core.Part("Bulbajoe_Body")
    # Broad sculpted toad cranium + cleanly framed flush Joe face
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Bulbajoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="teal",
        pal_rim=None,
        face_scale=(0.76, 0.72),
        tag="head",
        segs=16,
        rings=10,
        protrude=0.007,
        mat_kind="body",
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=2,
        uv_fn=uv_fn,
        jitter=0.014,
        shade_min=0.85,
        base_override="#ffffff",
    )

    # Cohesive sculpted toad jaw, subtle cheek fullness & wide triangular cat-toad ears deeply seated in skull
    body.tag = "head"
    body.sphere((0.0, -0.256, 0.278), 0.162, 0.124, 0.056, "teal", segs=12, rings=6)
    for side in (1, -1):
        # Smooth cheek bolster tucked inside cranium silhouette (zero protruding cheek lumps)
        body.sphere((0.146 * side, -0.244, 0.308), 0.082, 0.086, 0.064, "teal", segs=10, rings=6)
        # Subtle chiseled brow ridge curving smoothly above Joe's eyes into ear root
        brow_pts = [
            Vector((0.022 * side, -0.398, 0.416)),
            Vector((0.104 * side, -0.368, 0.422)),
            Vector((0.168 * side, -0.296, 0.408)),
            Vector((0.146 * side, -0.236, 0.450)),
            Vector((0.072 * side, -0.288, 0.458)),
            Vector((0.018 * side, -0.342, 0.450)),
        ]
        body.bevel_plate(brow_pts, Vector((0.0, 0.046, -0.018)), "teal_hi", "teal", "teal", bevel=0.25)

        # Wider, cleaner triangular cat-toad ear deeply seated in skull with crisp dark inner ear hollow
        e_root = Vector((0.106 * side, -0.214, 0.388))
        e_mid = Vector((0.168 * side, -0.204, 0.486))
        e_tip = Vector((0.204 * side, -0.192, 0.548))
        e_pts = [e_root, e_mid, e_tip]
        e_rads = [(0.096, 0.074), (0.056, 0.044), (0.008, 0.008)]
        e_rings = []
        for idx_e, (ep, (erx, ery)) in enumerate(zip(e_pts, e_rads)):
            tan_e = e_pts[min(idx_e + 1, 2)] - e_pts[max(idx_e - 1, 0)]
            eu, ev = core.ortho_frame(tan_e, Vector((0.0, -1.0, 0.0)))
            e_rings.append(core.axis_ring(ep, eu, ev, erx, ery, 8))
        vr_e = body.loft(
            e_rings,
            lambda k, i: "teal_dk" if (k >= 1 and i in (1, 2, 3)) else "teal",
            closed=True,
            cap_start="teal",
        )
        body.fan(vr_e[-1], e_tip + (e_tip - e_mid).normalized() * 0.014, "teal")

    def _toad_pt(u_deg: float, v_deg: float, grow: float = 0.0020) -> Vector:
        u, v = math.radians(u_deg), math.radians(v_deg)
        return Vector(
            (
                head_c[0] + (head_rad[0] + grow) * math.sin(u) * math.cos(v),
                head_c[1] - (head_rad[1] + grow) * math.cos(u) * math.cos(v),
                head_c[2] + (head_rad[2] + grow) * math.sin(v),
            )
        )

    # Flush contoured dark-emerald forehead spots (8-pt perimeter + projected center, zero coaster edges)
    forehead_spots = [
        (-7.0, 56.0, 17.5, 13.5),
        (25.0, 48.0, 10.5, 8.8),
        (-36.0, 50.0, 11.5, 9.2),
    ]
    for uc, vc, ru, rv in forehead_spots:
        ctr_p = _toad_pt(uc, vc, grow=0.0028)
        perim = []
        for k in range(8):
            a = 2.0 * math.pi * k / 8.0 + 0.35
            wob = 1.0 + 0.16 * math.sin(a * 3.0 + uc)
            perim.append(_toad_pt(uc + math.cos(a) * ru * wob, vc + math.sin(a) * rv * wob, grow=0.0018))
        out_n = Vector(
            (
                (ctr_p.x - head_c[0]) / head_rad[0],
                (ctr_p.y - head_c[1]) / head_rad[1],
                (ctr_p.z - head_c[2]) / head_rad[2],
            )
        ).normalized()
        _add_contoured_spot(body, perim, ctr_p, out_n, depth=0.016, pal_spot="spot", pal_rim="teal_dk")

    # Compact, muscular forward-pitched frog-toad quadruped body (20-seg smooth low-poly facets)
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.13, 0.08, 0.188, 0.168, 0.214),
            (0.18, 0.09, 0.254, 0.220, 0.278),
            (0.24, 0.09, 0.284, 0.252, 0.312),
            (0.30, 0.08, 0.282, 0.256, 0.312),
            (0.36, 0.08, 0.256, 0.236, 0.286),
            (0.42, 0.09, 0.216, 0.198, 0.246),
            (0.47, 0.10, 0.168, 0.152, 0.194),
            (0.51, 0.11, 0.118, 0.108, 0.142),
        ],
        pf=0.94,
        pb=0.97,
    )
    t_segs = 20
    front_hi = core.ring_front_set(t_segs, 3)
    back_dk = core.ring_back_set(t_segs, 2)
    rings = [torso_sec.ring(z, t_segs) for z in torso_sec.z]
    body.loft(
        rings,
        lambda k, i: "teal_hi" if (k <= 3 and i in front_hi) else ("teal_dk" if i in back_dk else "teal"),
        closed=True,
        cap_start="teal_dk",
        cap_end="teal",
    )
    # Smooth muscular chest/neck bridge connecting torso cleanly to skull
    body.sphere((0.0, -0.142, 0.316), 0.168, 0.148, 0.112, "teal", segs=12, rings=6)

    # Flush contoured dark-emerald spots hugging curved torso flanks & haunches
    spot_specs = [
        (math.radians(16), 0.28, 0.062, 0.048),
        (math.radians(164), 0.28, 0.062, 0.048),
        (math.radians(44), 0.29, 0.056, 0.042),
        (math.radians(136), 0.29, 0.056, 0.042),
        (math.radians(-18), 0.27, 0.046, 0.036),
        (math.radians(-162), 0.27, 0.046, 0.036),
    ]
    for th_c, z_c, r_th, r_z in spot_specs:
        ctr_p = torso_sec.pt(th_c, z_c, grow=0.0028)
        spot_pts = []
        for k in range(8):
            a = 2.0 * math.pi * k / 8.0
            wob = 1.0 + 0.14 * math.sin(a * 2.0 + th_c)
            th = th_c + math.cos(a) * r_th * wob * 3.8
            zz = z_c + math.sin(a) * r_z * wob
            spot_pts.append(torso_sec.pt(th, zz, grow=0.0018))
        out_n = torso_sec.normal(th_c, z_c)
        if out_n.dot(Vector((math.cos(th_c), math.sin(th_c), 0.0))) < 0:
            out_n = -out_n
        _add_contoured_spot(body, spot_pts, ctr_p, out_n, depth=0.016, pal_spot="spot", pal_rim="teal_dk")

    # Lush multi-lobed faceted garlic-bulb seed with tightly hugging overlapping sepals & pointed ribbed crown
    body.tag = "bulb"
    bulb_sec = core.Sec(
        [
            (0.34, 0.09, 0.242, 0.236, 0.242),
            (0.43, 0.12, 0.298, 0.290, 0.296),
            (0.52, 0.16, 0.296, 0.288, 0.294),
            (0.61, 0.20, 0.244, 0.236, 0.244),
            (0.70, 0.24, 0.158, 0.152, 0.158),
            (0.77, 0.27, 0.082, 0.078, 0.082),
            (0.83, 0.29, 0.028, 0.028, 0.028),
        ],
        pf=0.96,
        pb=0.96,
    )
    b_segs = 24
    bulb_rings = []
    for k_z, z_b in enumerate(bulb_sec.z):
        ring_b = []
        cy_b = bulb_sec.col(z_b, 0)
        lobe_amp = 0.055 * math.sin(math.pi * min(1.0, k_z / 6.0))
        for i in range(b_segs):
            th = -math.pi / 2 + 2.0 * math.pi * i / b_segs
            # 6 plump garlic-clove lobes with crisp rib valleys every 60 degrees
            lobe_s = 1.0 + lobe_amp * abs(math.cos(3.0 * th))
            p_b = bulb_sec.pt(th, z_b)
            ring_b.append(Vector((p_b.x * lobe_s, cy_b + (p_b.y - cy_b) * lobe_s, p_b.z)))
        bulb_rings.append(ring_b)

    bulb_vr = body.loft(
        bulb_rings,
        lambda k, i: "bulb_tip" if k >= 5 else ("bulb_rib" if i % 4 == 0 else ("bulb_hi" if i % 4 == 2 else "bulb")),
        closed=True,
        cap_start="bulb",
    )
    crown_apex = Vector((0.0, 0.305, 0.875))
    body.fan(bulb_vr[-1], crown_apex, "bulb_tip")

    # Two staggered tiers of tightly-hugging overlapping faceted garlic sepals converging into pointed crown
    for idx_s in range(6):
        ang = math.radians(idx_s * 60.0 + 30.0)
        pal_s = "bulb_hi" if idx_s % 2 == 0 else "bulb"
        _add_garlic_sepal(
            body,
            bulb_sec,
            ang=ang,
            z_start=0.36,
            z_end=0.81,
            w_base=0.220,
            w_mid=0.245,
            thick=0.036,
            pal_top=pal_s,
            pal_rib="bulb_rib",
            twist=0.12 if idx_s % 2 == 0 else -0.12,
            crown_pt=crown_apex,
        )
    for idx_s in range(6):
        ang = math.radians(idx_s * 60.0)
        _add_garlic_sepal(
            body,
            bulb_sec,
            ang=ang,
            z_start=0.50,
            z_end=0.85,
            w_base=0.155,
            w_mid=0.165,
            thick=0.030,
            pal_top="bulb_hi",
            pal_rib="bulb",
            twist=-0.10 if idx_s % 2 == 0 else 0.10,
            crown_pt=crown_apex,
        )

    # Compact curled vine tendrils nestled snugly beside the bulb base (animated in Attack Vine Whip!)
    for side, tag in ((1, "vine_l"), (-1, "vine_r")):
        body.tag = tag
        body.limb(
            [
                ((0.180 * side, 0.08, 0.38), 0.022, 0.022),
                ((0.232 * side, 0.06, 0.44), 0.018, 0.018),
                ((0.226 * side, 0.14, 0.50), 0.015, 0.015),
                ((0.190 * side, 0.20, 0.52), 0.012, 0.012),
            ],
            "vine",
            segs=8,
            cap_start="bulb",
            cap_end="bulb_hi",
        )
        body.sphere((0.186 * side, 0.205, 0.522), 0.018, 0.022, 0.018, "bud", segs=6, rings=4)
        _add_curved_blade(
            body,
            Vector((0.190 * side, 0.20, 0.52)),
            Vector((0.208 * side, 0.23, 0.56)),
            Vector((0.190 * side, 0.26, 0.59)),
            0.034,
            0.040,
            0.014,
            "bulb_tip",
            "bulb_hi",
        )

    # Thick muscular 3-clawed planted legs cleanly seated into body sockets
    quad_specs = [
        ("leg_fl", 1, True, 0.214, -0.135),
        ("leg_fr", -1, True, 0.214, -0.135),
        ("leg_bl", 1, False, 0.226, 0.235),
        ("leg_br", -1, False, 0.226, 0.235),
    ]
    for tag, side, is_front, lx_abs, ly in quad_specs:
        body.tag = "body"
        body.sphere((lx_abs * 0.74 * side, ly, 0.244), 0.114, 0.118, 0.106, "teal", segs=10, rings=6)
        body.tag = tag
        x0 = lx_abs * 0.72 * side
        x1 = lx_abs * side
        if is_front:
            pts = [
                ((x0, ly, 0.244), 0.108, 0.114),
                ((x1 * 1.01, ly + 0.012, 0.146), 0.092, 0.098),
                ((x1, ly - 0.010, 0.044), 0.078, 0.084),
            ]
        else:
            pts = [
                ((x0, ly, 0.252), 0.122, 0.128),
                ((x1 * 1.04, ly - 0.024, 0.162), 0.102, 0.110),
                ((x1 * 1.01, ly + 0.016, 0.090), 0.084, 0.090),
                ((x1, ly - 0.012, 0.042), 0.076, 0.082),
            ]
        body.limb(pts, "teal", segs=12, cap_start="teal", cap_end="teal", smooth_path=True)
        _add_arched_paw(
            body,
            x1,
            ly - 0.044,
            0.0,
            0.142,
            0.156,
            0.064,
            "teal",
            "claw",
            claw_count=3,
            claw_len=0.050,
            claw_r=0.015,
            toe_pal="teal_hi",
        )
        # Flush contoured dark-emerald spots on outer thighs & forelegs
        sx_c = x1 + (0.076 if is_front else 0.084) * side
        sy_c = ly - (0.008 if is_front else 0.010)
        sz_c = 0.146 if is_front else 0.162
        ctr_l = Vector((sx_c + 0.014 * side, sy_c, sz_c))
        leg_spot = []
        for k in range(8):
            a = 2.0 * math.pi * k / 8.0
            wob = 1.0 + 0.14 * math.sin(a * 2.0)
            dy = math.cos(a) * 0.032 * wob
            dz = math.sin(a) * 0.028 * wob
            # Curve slightly inward along cylinder radius
            dx = -0.006 * (dy * dy + dz * dz) / 0.001
            leg_spot.append(Vector((ctr_l.x + dx * side, ctr_l.y + dy, ctr_l.z + dz)))
        _add_contoured_spot(body, leg_spot, ctr_l, Vector((side, 0.0, 0.0)), depth=0.016, pal_spot="spot", pal_rim="teal_dk")

    core.finalize(body, mat_pal, col, seed=22, jitter=0.026, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.08, 0.25), (0.0, 0.08, 0.40)),
        ("Body", "Root", (0.0, 0.08, 0.32), (0.0, -0.13, 0.36)),
        ("Head", "Body", (0.0, -0.16, 0.34), (0.0, -0.255, 0.50)),
        ("Bulb", "Body", (0.0, 0.12, 0.39), (0.0, 0.28, 0.82)),
        ("Vine.L", "Bulb", (0.180, 0.08, 0.39), (0.190, 0.20, 0.52)),
        ("Vine.R", "Bulb", (-0.180, 0.08, 0.39), (-0.190, 0.20, 0.52)),
        ("LegFL", "Root", (0.198, -0.135, 0.24), (0.214, -0.135, 0.02)),
        ("LegFR", "Root", (-0.198, -0.135, 0.24), (-0.214, -0.135, 0.02)),
        ("LegBL", "Root", (0.210, 0.235, 0.25), (0.226, 0.235, 0.02)),
        ("LegBR", "Root", (-0.210, 0.235, 0.25), (-0.226, 0.235, 0.02)),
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
                "Body": [((1, 0, 0), 4 * s)],
                "Head": [((1, 0, 0), -4 * s), ((0, 0, 1), 7 * c)],
                "Bulb": [((1, 0, 0), 8 * s), ((0, 0, 1), 8 * c)],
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
        target_z=0.45,
        ortho_scale=1.24,
        face_target=(head_c[0], head_c[1] - head_rad[1], head_c[2]),
    )


# ======================================================================================
# 3. AQUAJOE (Water) — ~0.96 m bipedal aqua turtle
# ======================================================================================
def build_aquajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "aqua": "#5eb8e8",
        "aqua_hi": "#84d2f6",
        "aqua_dk": "#3286bc",
        "shell": "#944c26",
        "shell_hi": "#ba6638",
        "shell_dk": "#642c10",
        "rim": "#f5f7fa",
        "rim_sh": "#dce3ec",
        "plastron": "#f6e6b2",
        "plastron_hi": "#fbf0ca",
        "plastron_dk": "#d8bc78",
        "foam": "#ffffff",
        "splash": "#bfe8fc",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Aquajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Aquajoe_Face")

    head_c = (0.0, -0.056, 0.684)
    head_rad = (0.174, 0.168, 0.152)

    def _build_squirtle_shell(part: core.Part):
        """Glossy warm chestnut carapace with dome-conformed hex scutes + crisp raised snowy-white rim collar."""
        shell_c = Vector((0.0, 0.032, 0.382))
        tilt = Euler((math.radians(-6.0), 0.0, 0.0), "XYZ").to_matrix()
        s_rx, s_ry, s_rz = 0.252, 0.218, 0.244
        s_dy0 = 0.016

        def _dome_surf(xl: float, zl: float, out: float = 0.0) -> Vector:
            q = min(0.98, (xl / s_rx) ** 2 + (zl / s_rz) ** 2)
            yl = math.sqrt(max(0.0, 1.0 - q)) * s_ry
            p_loc = Vector((xl, s_dy0 + yl, zl))
            if out == 0.0:
                return shell_c + tilt @ p_loc
            n_loc = Vector((xl / (s_rx * s_rx), max(0.05, yl) / (s_ry * s_ry), zl / (s_rz * s_rz))).normalized()
            return shell_c + tilt @ (p_loc + n_loc * out)

        prev_kind = part.mat_kind
        part.mat_kind = "gloss"

        # 1) Glossy faceted warm chestnut dome carapace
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

        vr_dome = part.loft(
            dome_rings,
            lambda k, i: "shell_dk" if k == 0 else ("shell_hi" if k >= 3 and (k + i) % 2 == 0 else "shell"),
            closed=True,
        )
        part.fan(vr_dome[-1], _dome_surf(0.0, 0.0, 0.008), "shell_hi")

        # 2) Dome-conformed hexagonal scute plates seated solidly into the curved chestnut dome
        def _add_hex_scute(cx_l: float, cz_l: float, hrx: float, hrz: float, out_h: float, pk_top: str):
            ang_offs = [math.pi / 6 + k * math.pi / 3 for k in range(6)]
            ring_base = [_dome_surf(cx_l + hrx * math.cos(a), cz_l + hrz * math.sin(a), -0.012) for a in ang_offs]
            ring_rim = [_dome_surf(cx_l + hrx * math.cos(a), cz_l + hrz * math.sin(a), out_h * 0.45) for a in ang_offs]
            ring_top = [_dome_surf(cx_l + hrx * 0.74 * math.cos(a), cz_l + hrz * 0.74 * math.sin(a), out_h) for a in ang_offs]
            vb = [part.vert(p) for p in ring_base]
            vr = [part.vert(p) for p in ring_rim]
            vt = [part.vert(p) for p in ring_top]
            vc = part.vert(_dome_surf(cx_l, cz_l, out_h + 0.003))
            vbot = part.vert(_dome_surf(cx_l, cz_l, -0.012))
            for k in range(6):
                kn = (k + 1) % 6
                part.face((vb[k], vb[kn], vbot), "shell_dk")
                part.face((vb[k], vb[kn], vr[kn], vr[k]), "shell_dk")
                part.face((vr[k], vr[kn], vt[kn], vt[k]), "shell_dk")
                part.face((vt[kn], vt[k], vc), pk_top)

        _add_hex_scute(0.0, 0.130, 0.076, 0.062, 0.010, "shell_hi")
        _add_hex_scute(0.0, 0.000, 0.088, 0.074, 0.011, "shell_hi")
        _add_hex_scute(0.0, -0.128, 0.076, 0.062, 0.010, "shell_hi")
        for side in (1, -1):
            _add_hex_scute(0.128 * side, 0.070, 0.068, 0.060, 0.009, "shell")
            _add_hex_scute(0.128 * side, -0.070, 0.068, 0.060, 0.009, "shell")

        # 3) Crisp raised beveled snowy-white shell rim collar framing carapace & plastron cleanly
        rim_c = Vector((0.0, 0.022, 0.382))
        rim_rx, rim_rz = 0.232, 0.228
        rw, rd = 0.026, 0.030
        rim_prof = [
            (rw * 0.55, -rd),
            (rw, -rd * 0.32),
            (rw, rd * 0.44),
            (rw * 0.45, rd),
            (-rw * 1.40, rd * 0.72),
            (-rw * 1.45, -rd * 0.58),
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
        vr_rim = [[part.vert(p) for p in r] for r in rim_rings]
        n_cross = len(rim_prof)
        for i in range(n_rim_seg):
            ni = (i + 1) % n_rim_seg
            ra, rb = vr_rim[i], vr_rim[ni]
            for j in range(n_cross):
                nj = (j + 1) % n_cross
                part.face((ra[j], rb[j], rb[nj], ra[nj]), "rim_sh" if j in (4, 5) else "rim")
        part.mat_kind = prev_kind

    body = core.Part("Aquajoe_Body")
    # Smooth rounded sky-blue dome head cleanly framing Joe's face
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Aquajoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="aqua",
        pal_rim=None,
        face_scale=(0.76, 0.72),
        tag="head",
        segs=18,
        rings=10,
        protrude=0.007,
        mat_kind="body",
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=3,
        uv_fn=uv_fn,
        jitter=0.015,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # Plump baby-turtle cheeks & cleanly blended rounded chin (harmonized with Wartortle — no protruding chin shelf)
    body.tag = "head"
    body.sphere((0.0, -0.100, 0.588), 0.098, 0.080, 0.042, "aqua", segs=12, rings=6)
    for side in (1, -1):
        body.sphere((0.100 * side, -0.076, 0.634), 0.062, 0.066, 0.048, "aqua", segs=10, rings=6)

    # Smooth curved neck collar sealing turtle head cleanly into plastron & shell rim
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.525, -0.022, 0.142, 0.128, 0.136),
            (0.582, -0.036, 0.124, 0.112, 0.124),
            (0.642, -0.048, 0.110, 0.098, 0.112),
        ],
        pf=0.92,
        pb=0.98,
    )
    neck_back = core.ring_back_set(18, 3)
    body.loft(
        [neck_sec.ring(z, 18) for z in neck_sec.z],
        lambda _k, i: "aqua_dk" if i in neck_back else "aqua",
        closed=True,
        cap_start="aqua",
        cap_end="aqua",
    )

    # Plump sculpted sky-blue baby-turtle torso with 6 strictly L/R-symmetric beveled cream-yellow plastron scute panels
    plas_sec = core.Sec(
        [
            (0.175, -0.012, 0.152, 0.140, 0.128),
            (0.235, -0.022, 0.190, 0.176, 0.150),
            (0.300, -0.030, 0.208, 0.192, 0.160),
            (0.365, -0.034, 0.212, 0.196, 0.164),
            (0.425, -0.032, 0.204, 0.188, 0.160),
            (0.480, -0.028, 0.186, 0.170, 0.150),
            (0.530, -0.024, 0.156, 0.142, 0.136),
            (0.575, -0.022, 0.132, 0.120, 0.122),
        ],
        pf=0.86,
        pb=0.98,
    )
    t_segs = 22
    t_half_w = 5
    plas_spans = [
        (0.175, 0.52),
        (0.235, 0.80),
        (0.300, 0.92),
        (0.365, 0.94),
        (0.425, 0.90),
        (0.480, 0.78),
        (0.530, 0.60),
        (0.575, 0.40),
    ]
    plas_rings = _curved_belly_rings(plas_sec, plas_spans, t_segs, t_half_w)
    plas_set = core.ring_front_set(t_segs, t_half_w)
    plas_back = core.ring_back_set(t_segs, 4)

    def aqua_torso_pal(k: int, i: int) -> str:
        if i in plas_set:
            return "plastron_dk"
        return "aqua_dk" if i in plas_back else "aqua"

    body.loft(plas_rings, aqua_torso_pal, closed=True, cap_start="aqua_dk", cap_end="aqua")

    # 6 strictly L/R-symmetric beveled cream-yellow plastron scute panels (harmonized with Wartortle)
    def _curved_scute_plate(th_a: float, th_b: float, z_bot: float, z_top: float, pal_top: str, pal_rim: str):
        n_u, n_v = 4, 3
        th_mid = 0.5 * (th_a + th_b)
        z_mid = 0.5 * (z_bot + z_top)

        def _grid_pts(grow_val: float, inset_frac: float):
            a0 = th_a + (th_mid - th_a) * inset_frac
            a1 = th_b + (th_mid - th_b) * inset_frac
            zb = z_bot + (z_mid - z_bot) * inset_frac
            zt = z_top + (z_mid - z_top) * inset_frac
            perim = []
            for iu in range(n_u):
                perim.append((a0 + (a1 - a0) * (iu / n_u), zb))
            for iv in range(n_v):
                perim.append((a1, zb + (zt - zb) * (iv / n_v)))
            for iu in range(n_u):
                perim.append((a1 + (a0 - a1) * (iu / n_u), zt))
            for iv in range(n_v):
                perim.append((a0, zt + (zb - zt) * (iv / n_v)))
            return [plas_sec.pt(th, z, grow=grow_val) for th, z in perim]

        base_ring = _grid_pts(-0.008, 0.0)
        bevel_ring = _grid_pts(0.011, 0.14)
        vr_base = [body.vert(p) for p in base_ring]
        vr_bev = [body.vert(p) for p in bevel_ring]
        n_p = len(base_ring)
        for idx_p in range(n_p):
            nxt_p = (idx_p + 1) % n_p
            body.face((vr_base[idx_p], vr_base[nxt_p], vr_bev[nxt_p], vr_bev[idx_p]), pal_rim)
        ctr_pt = plas_sec.pt(th_mid, z_mid, grow=0.013)
        body.fan(vr_bev, ctr_pt, pal_top, closed=True, flip=False)

    scute_tiers = [
        (0.438, 0.526, 0.045, 0.60),   # upper pectoral scutes
        (0.328, 0.428, 0.045, 0.76),   # mid abdominal scutes
        (0.222, 0.318, 0.045, 0.64),   # lower pelvic scutes
    ]
    for zb, zt, dth_in, dth_out in scute_tiers:
        _curved_scute_plate(-math.pi * 0.5 + dth_in, -math.pi * 0.5 + dth_out, zb, zt, "plastron", "plastron_dk")
        _curved_scute_plate(-math.pi * 0.5 - dth_out, -math.pi * 0.5 - dth_in, zb, zt, "plastron", "plastron_dk")

    # Glossy warm chestnut carapace + crisp snowy-white shell rim
    _build_squirtle_shell(body)

    # Lively forward-raised articulated baby-turtle arms with cute 3-clawed hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.138 * side, -0.020, 0.482), 0.070, 0.068, 0.066, "aqua", segs=10, rings=6)
        body.tag = tag
        w_pos = Vector((0.194 * side, -0.214, 0.496))
        body.limb(
            [
                ((0.116 * side, -0.020, 0.482), 0.066, 0.064),
                ((0.212 * side, -0.054, 0.448), 0.056, 0.054),
                ((0.228 * side, -0.140, 0.464), 0.048, 0.046),
                (w_pos, 0.042, 0.038),
            ],
            "aqua",
            segs=12,
            cap_start="aqua",
            cap_end="aqua_hi",
            smooth_path=True,
        )
        fwd_h = Vector((-0.28 * side, -0.84, 0.46)).normalized()
        up_h = Vector((0.18 * side, 0.40, 0.90)).normalized()
        side_h = Vector((0.94 * side, -0.32 * side, 0.06)).normalized()
        body.sculpted_claw_hand(
            wrist=w_pos,
            forward=fwd_h,
            up=up_h,
            side=side_h,
            radius=0.040,
            pal_hand="aqua_hi",
            pal_claw="claw",
            fingers=3,
        )

    # Sturdy stomping 3-toed legs seated cleanly under lower hips and grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.118 * side, -0.008, 0.238), 0.094, 0.098, 0.090, "aqua_dk", segs=10, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.100 * side, -0.010, 0.238), 0.090, 0.092),
                ((0.140 * side, -0.044, 0.140), 0.074, 0.078),
                ((0.140 * side, 0.004, 0.080), 0.064, 0.070),
                ((0.140 * side, -0.018, 0.034), 0.062, 0.070),
            ],
            lambda k, _i: "aqua" if k <= 4 else "aqua_dk",
            segs=12,
            cap_start="aqua_dk",
            cap_end="aqua",
            smooth_path=True,
        )
        _add_arched_paw(
            body,
            0.140 * side,
            -0.056,
            0.0,
            0.136,
            0.172,
            0.066,
            "aqua",
            "claw",
            claw_count=3,
            claw_len=0.038,
            claw_r=0.014,
            toe_pal="aqua_hi",
        )

    # Plump tightly-curled sky-blue squirrel tail clearly visible in 3/4 view (parented to Body)
    body.tag = "body"
    body.sphere((0.0, 0.09, 0.22), 0.086, 0.086, 0.082, "aqua_dk", segs=10, rings=5)
    body.tag = "tail"
    body.limb(
        [
            ((0.0, 0.07, 0.22), 0.088, 0.086),
            ((0.0, 0.22, 0.20), 0.118, 0.114),
            ((0.0, 0.39, 0.29), 0.142, 0.138),
            ((0.0, 0.48, 0.44), 0.142, 0.136),
            ((0.0, 0.44, 0.56), 0.118, 0.112),
            ((0.0, 0.34, 0.57), 0.090, 0.086),
            ((0.0, 0.28, 0.47), 0.064, 0.062),
            ((0.0, 0.33, 0.40), 0.044, 0.042),
            ((0.0, 0.39, 0.42), 0.024, 0.024),
        ],
        lambda _k, i: "aqua_dk" if i in (10, 11, 12) else ("aqua_hi" if i in (2, 3, 4, 5, 6) else "aqua"),
        segs=16,
        cap_start="aqua_dk",
        cap_end="aqua_hi",
        up_hint=Vector((1.0, 0.0, 0.0)),
        smooth_path=True,
    )
    body.sphere((0.0, 0.39, 0.42), 0.026, 0.026, 0.026, "aqua_hi", segs=8, rings=5)

    core.finalize(body, mat_pal, col, seed=33, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.24), (0.0, 0.0, 0.40)),
        ("Body", "Root", (0.0, 0.0, 0.40), (0.0, -0.02, 0.58)),
        ("Head", "Body", (0.0, -0.038, 0.59), (0.0, -0.056, 0.84)),
        ("Tail", "Body", (0.0, 0.11, 0.22), (0.0, 0.42, 0.42)),
        ("Arm.L", "Body", (0.138, -0.020, 0.482), (0.194, -0.214, 0.496)),
        ("Arm.R", "Body", (-0.138, -0.020, 0.482), (-0.194, -0.214, 0.496)),
        ("Leg.L", "Root", (0.12, -0.01, 0.24), (0.140, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.12, -0.01, 0.24), (-0.140, -0.04, 0.02)),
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
                "Body": [((1, 0, 0), 4.5 * s)],
                "Head": [((0, 0, 1), 7 * c), ((1, 0, 0), -3 * s)],
                "Tail": [((0, 0, 1), 16 * s), ((1, 0, 0), 6 * c)],
                "Arm.L": [((0, 1, 0), -12 * s), ((1, 0, 0), -6 * c)],
                "Arm.R": [((0, 1, 0), 12 * s), ((1, 0, 0), -6 * c)],
            },
            (0, 0, 0.018 * abs(s)),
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
                "Arm.L": [((1, 0, 0), -18 * s), ((0, 1, 0), 10 * c)],
                "Arm.R": [((1, 0, 0), 18 * s), ((0, 1, 0), -10 * c)],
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
                    "Arm.L": [((0, 1, 0), -18 * w)],
                    "Arm.R": [((0, 1, 0), 18 * w)],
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
                "Arm.L": [((0, 1, 0), -18 * blend + 22 * p), ((1, 0, 0), -36 * p)],
                "Arm.R": [((0, 1, 0), 18 * blend - 22 * p), ((1, 0, 0), -36 * p)],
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
                "Arm.L": [((0, 1, 0), -22 * p)],
                "Arm.R": [((0, 1, 0), 22 * p)],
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
        target_z=0.47,
        ortho_scale=1.34,
        face_target=(head_c[0], head_c[1] - head_rad[1], head_c[2]),
    )


# ======================================================================================
# 4. VOLTAJOE (Electric) — ~0.86 m thunder rodent with lightning tail & red cheeks
# ======================================================================================
def build_voltajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "yellow": "#f7cb24",
        "yellow_hi": "#ffe668",
        "yellow_dk": "#d49812",
        "cream": "#fff3be",
        "cheek": "#e62c24",
        "brown": "#6b3d1b",
        "brown_dk": "#4a2810",
        "tip": "#1b191e",
        "bolt_glow": "#fff27a",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "tail", "bolt_fx", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Voltajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Voltajoe_Face")

    head_c = (0.0, -0.042, 0.618)
    head_rad = (0.194, 0.174, 0.156)

    def _add_cute_pikachu_paw(part: core.Part, wrist: Vector, side: int):
        """Adorable rounded waving Pikachu paw with plump palm and 5 neat stubby digits."""
        palm_c = wrist + Vector((-0.008 * side, -0.014, 0.010))
        part.sphere(palm_c, 0.028, 0.028, 0.025, "yellow_hi", segs=10, rings=6)
        for fi in range(5):
            frac = (fi - 2.0) / 2.0
            f_dir = Vector(((-0.14 + frac * 0.44) * side, -0.74, 0.42 + (1.0 - abs(frac)) * 0.16)).normalized()
            f_base = palm_c + f_dir * 0.016 + Vector((frac * 0.010 * side, 0.0, -abs(frac) * 0.004))
            f_tip = f_base + f_dir * (0.016 if fi in (1, 2, 3) else 0.012)
            part.limb(
                [(f_base, 0.008, 0.008), (f_tip, 0.0045, 0.0045)],
                "yellow_hi",
                segs=6,
                cap_start="yellow_hi",
                cap_end="yellow_hi",
            )

    def _add_rabbit_foot(part: core.Part, x_c: float, side: int):
        """Long neat tapered Pikachu rabbit foot grounded cleanly at Z=0 with subtle 3-toe sculpt."""
        foot_stations = [
            ((x_c, 0.036, 0.028), 0.044, 0.028),
            ((x_c, -0.028, 0.028), 0.048, 0.028),
            ((x_c, -0.108, 0.024), 0.044, 0.024),
            ((x_c, -0.168, 0.019), 0.032, 0.019),
            ((x_c, -0.198, 0.013), 0.018, 0.013),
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
        part.loft(
            f_rings,
            lambda _k, i: "yellow_dk" if i in (0, 1, 11) else ("yellow_hi" if i in (5, 6, 7) else "yellow"),
            closed=True,
            cap_start="yellow_dk",
            cap_end="yellow_hi",
        )
        for ti in (-1, 0, 1):
            dx = ti * 0.017 * side
            ty = -0.168 + abs(ti) * 0.014
            t_base = Vector((x_c + dx * 0.72, ty + 0.010, 0.015))
            t_tip = Vector((x_c + dx * 1.04, ty - 0.036, 0.010))
            part.limb(
                [(t_base, 0.012, 0.011), ((t_base + t_tip) * 0.5, 0.010, 0.009), (t_tip, 0.005, 0.005)],
                "yellow_hi",
                segs=7,
                cap_start="yellow",
                cap_end="yellow_hi",
            )

    def _add_sharp_bolt_seg(
        part: core.Part,
        a: Vector,
        b: Vector,
        w_a: float,
        w_b: float,
        thick: float,
        pal_face: str,
        pal_edge: str,
    ):
        """Sharp flat-sided beveled zigzag lightning segment clearly visible from front and 3/4 views."""
        tan = b - a
        tan_n = tan.normalized() if tan.length > 1e-6 else Vector((0, 0, 1))
        flat_n = Vector((0.24, -0.97, 0.0)).normalized()
        u = flat_n.cross(tan_n).normalized()
        v = tan_n.cross(u).normalized()
        ext = tan_n * (thick * 0.34)
        va, vb = a - ext, b + ext

        def _ring(pt: Vector, w: float, th: float):
            hw, ht = w * 0.5, th * 0.5
            pts_r = [
                pt + u * hw,
                pt + u * (hw * 0.74) + v * ht,
                pt - u * (hw * 0.74) + v * ht,
                pt - u * hw,
                pt - u * (hw * 0.74) - v * ht,
                pt + u * (hw * 0.74) - v * ht,
            ]
            return [part.vert(p) for p in pts_r]

        ra = _ring(va, w_a, thick)
        rb = _ring(vb, w_b, thick)
        part.face(ra[::-1], pal_face)
        part.face(rb, pal_face)
        for idx in range(6):
            nxt = (idx + 1) % 6
            pk = pal_edge if idx in (0, 2, 3, 5) else pal_face
            part.face((ra[idx], ra[nxt], rb[nxt], rb[idx]), pk)

    def _add_cheek_pouch(part: core.Part, center: Vector, side: int):
        """Crisp rosy faceted red electric cheek disc contoured flush on Pikachu's chubby cheek."""
        prev_mk = part.mat_kind
        part.mat_kind = "body"
        rot = Euler((0.06, 0.0, -0.56 * side), "XYZ").to_matrix()
        rx, ry, rz = 0.038, 0.017, 0.038
        segs, rings = 12, 6
        bot = part.vert(center + rot @ Vector((0.0, 0.0, -rz)))
        top = part.vert(center + rot @ Vector((0.0, 0.0, rz)))
        ring_vs = []
        for r in range(1, rings):
            phi = -math.pi * 0.5 + math.pi * r / rings
            cp, sp = math.cos(phi), math.sin(phi)
            row = []
            for s in range(segs):
                th = 2.0 * math.pi * s / segs
                p = center + rot @ Vector((rx * cp * math.cos(th), ry * cp * math.sin(th), rz * sp))
                row.append(part.vert(p))
            ring_vs.append(row)
        for s in range(segs):
            sn = (s + 1) % segs
            part.face((bot, ring_vs[0][sn], ring_vs[0][s]), "cheek")
            part.face((ring_vs[-1][s], ring_vs[-1][sn], top), "cheek")
        for r in range(len(ring_vs) - 1):
            a, b = ring_vs[r], ring_vs[r + 1]
            for s in range(segs):
                sn = (s + 1) % segs
                part.face((a[s], a[sn], b[sn], b[s]), "cheek")
        part.mat_kind = prev_mk

    body = core.Part("Voltajoe_Body")
    # Rounded chubby-cheeked Pikachu cranium + cleanly framed flush Joe face
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Voltajoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="yellow",
        pal_rim=None,
        face_scale=(0.76, 0.72),
        tag="head",
        segs=20,
        rings=12,
        protrude=0.007,
        mat_kind="body",
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=4,
        uv_fn=uv_fn,
        jitter=0.015,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # Plump mouse cheeks & soft chin + rosy crimson electric cheek pads cleanly flanking Joe's smile
    body.tag = "head"
    body.sphere((0.0, -0.094, 0.522), 0.114, 0.088, 0.044, "yellow", segs=14, rings=7)
    for side in (1, -1):
        body.sphere((0.122 * side, -0.084, 0.566), 0.078, 0.074, 0.060, "yellow", segs=12, rings=7)
        _add_cheek_pouch(body, Vector((0.142 * side, -0.142, 0.566)), side)

    # Sleek long black-tipped rabbit ears angled cheerfully outward (deeply seated in skull, zero pinched neck)
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        body.sphere((0.086 * side, -0.004, 0.692), 0.042, 0.036, 0.040, "yellow", segs=10, rings=5)
        body.limb(
            [
                ((0.076 * side, -0.008, 0.680), 0.038, 0.030),
                ((0.130 * side, 0.004, 0.756), 0.052, 0.034),
                ((0.194 * side, 0.020, 0.838), 0.056, 0.034),
                ((0.258 * side, 0.038, 0.918), 0.048, 0.028),
                ((0.296 * side, 0.052, 0.964), 0.037, 0.022),
            ],
            lambda _k, i: "yellow_hi" if i in (8, 9, 10) else ("yellow_dk" if i in (2, 3, 4) else "yellow"),
            segs=12,
            cap_start="yellow_dk",
            cap_end="yellow",
            up_hint=Vector((0.0, -1.0, 0.0)),
            smooth_path=True,
        )
        body.limb(
            [
                ((0.296 * side, 0.052, 0.964), 0.037, 0.022),
                ((0.340 * side, 0.068, 1.018), 0.023, 0.014),
                ((0.382 * side, 0.084, 1.068), 0.005, 0.004),
            ],
            "tip",
            segs=12,
            cap_start="tip",
            cap_end="tip",
            up_hint=Vector((0.0, -1.0, 0.0)),
            smooth_path=True,
        )

    # Irresistibly plump golden-yellow pear-shaped Pikachu torso with sunlit front belly oval
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.115, 0.024, 0.172, 0.162, 0.174),
            (0.175, 0.018, 0.232, 0.218, 0.224),
            (0.245, 0.014, 0.248, 0.232, 0.236),
            (0.315, 0.008, 0.226, 0.212, 0.218),
            (0.385, -0.002, 0.194, 0.180, 0.186),
            (0.450, -0.012, 0.162, 0.148, 0.156),
            (0.510, -0.024, 0.136, 0.124, 0.134),
            (0.562, -0.036, 0.118, 0.106, 0.118),
        ],
        pf=0.90,
        pb=0.98,
    )
    t_segs = 26
    t_half_w = 5
    z_spans = [
        (0.115, 0.28),
        (0.175, 0.54),
        (0.245, 0.72),
        (0.315, 0.74),
        (0.385, 0.68),
        (0.450, 0.56),
        (0.510, 0.42),
        (0.562, 0.26),
    ]
    torso_rings = _curved_belly_rings(torso_sec, z_spans, t_segs, t_half_w)
    t_front = core.ring_front_set(t_segs, t_half_w)
    t_back = core.ring_back_set(t_segs, 4)

    def _pika_torso_pal(k: int, i: int) -> str:
        if i in t_front and 1 <= k <= 5:
            return "yellow_hi"
        if i in t_back:
            return "yellow_dk"
        return "yellow"

    body.loft(
        torso_rings,
        _pika_torso_pal,
        closed=True,
        cap_start="yellow_dk",
        cap_end="yellow",
    )

    # Crisp dark-brown horizontal dorsal stripes hugging the curved back smoothly (zero jaggy edges)
    for stripe_z, span_deg in ((0.245, 44.0), (0.352, 40.0)):
        s_rings = []
        for dz in (-0.019, 0.019):
            z_cur = stripe_z + dz
            ring = []
            for idx in range(7):
                a = math.pi * 0.5 + math.radians(-span_deg + 2.0 * span_deg * idx / 6.0)
                ring.append(torso_sec.pt(a, z_cur, grow=0.005))
            for idx in range(6, -1, -1):
                a = math.pi * 0.5 + math.radians(-span_deg + 2.0 * span_deg * idx / 6.0)
                ring.append(torso_sec.pt(a, z_cur, grow=-0.016))
            s_rings.append(ring)
        body.loft(s_rings, "brown", closed=True, cap_start="brown", cap_end="brown")

    # Cute waving little yellow arms & 5-fingered paws curving warmly from pear shoulders
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.132 * side, -0.018, 0.440), 0.056, 0.056, 0.054, "yellow", segs=10, rings=6)
        body.tag = tag
        w_pos = Vector((0.214 * side, -0.136, 0.426))
        body.limb(
            [
                ((0.122 * side, -0.018, 0.440), 0.052, 0.050),
                ((0.204 * side, -0.056, 0.416), 0.044, 0.042),
                ((0.220 * side, -0.102, 0.418), 0.036, 0.035),
                (w_pos, 0.028, 0.026),
            ],
            "yellow",
            segs=10,
            cap_start="yellow",
            cap_end="yellow_hi",
            smooth_path=True,
        )
        _add_cute_pikachu_paw(body, w_pos, side)

    # Sturdy plump hind haunches + long neat rabbit feet grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.130 * side, 0.012, 0.205), 0.102, 0.110, 0.096, "yellow", segs=12, rings=6)
        body.tag = tag
        body.limb(
            [
                ((0.108 * side, 0.012, 0.204), 0.092, 0.098),
                ((0.136 * side, -0.014, 0.118), 0.068, 0.074),
                ((0.136 * side, 0.016, 0.064), 0.050, 0.056),
                ((0.136 * side, -0.002, 0.028), 0.044, 0.048),
            ],
            lambda k, _i: "yellow" if k <= 3 else "yellow_dk",
            segs=10,
            cap_start="yellow",
            cap_end="yellow",
            smooth_path=True,
        )
        _add_rabbit_foot(body, 0.136 * side, side)

    # Bold sweeping jagged golden lightning-bolt tail with chunky brown base clearly visible in BOTH front & 3/4 views
    body.tag = "body"
    body.sphere((0.0, 0.230, 0.220), 0.044, 0.044, 0.038, "brown", segs=10, rings=5)
    body.tag = "tail"
    _add_sharp_bolt_seg(body, Vector((0.0, 0.195, 0.214)), Vector((0.145, 0.242, 0.244)), 0.054, 0.064, 0.038, "brown", "brown_dk")
    _add_sharp_bolt_seg(body, Vector((0.145, 0.242, 0.244)), Vector((0.258, 0.256, 0.298)), 0.064, 0.076, 0.038, "brown", "brown_dk")
    body.tag = "bolt_fx"
    _add_sharp_bolt_seg(body, Vector((0.258, 0.256, 0.298)), Vector((0.208, 0.234, 0.386)), 0.074, 0.096, 0.038, "yellow", "yellow_hi")
    _add_sharp_bolt_seg(body, Vector((0.208, 0.234, 0.386)), Vector((0.354, 0.266, 0.488)), 0.096, 0.124, 0.038, "yellow", "yellow_hi")
    _add_sharp_bolt_seg(body, Vector((0.354, 0.266, 0.488)), Vector((0.296, 0.244, 0.578)), 0.122, 0.148, 0.038, "yellow", "bolt_glow")

    # Bold sharp beveled lightning-bolt paddle tip sweeping dynamically outward & upward behind left shoulder
    paddle_n = Vector((0.24, -0.97, 0.0)).normalized()
    paddle_pts = [
        Vector((0.244, 0.228, 0.558)),
        Vector((0.360, 0.258, 0.516)),
        Vector((0.594, 0.334, 0.898)),
        Vector((0.378, 0.262, 0.844)),
    ]
    prev_mk = body.mat_kind
    body.mat_kind = "gloss"
    body.bevel_plate(paddle_pts, paddle_n * 0.038, "yellow_hi", "yellow", "bolt_glow", bevel=0.30)
    body.mat_kind = prev_mk

    core.finalize(body, mat_pal, col, seed=44, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.22), (0.0, 0.0, 0.37)),
        ("Body", "Root", (0.0, 0.0, 0.37), (0.0, -0.02, 0.52)),
        ("Head", "Body", (0.0, -0.03, 0.52), (0.0, -0.042, 0.77)),
        ("Ear.L", "Head", (0.092, 0.000, 0.715), (0.315, 0.080, 1.060)),
        ("Ear.R", "Head", (-0.092, 0.000, 0.715), (-0.315, 0.080, 1.060)),
        ("Tail", "Body", (0.0, 0.230, 0.220), (0.258, 0.256, 0.298)),
        ("BoltFx", "Tail", (0.258, 0.256, 0.298), (0.480, 0.295, 0.850)),
        ("Arm.L", "Body", (0.132, -0.018, 0.440), (0.214, -0.136, 0.426)),
        ("Arm.R", "Body", (-0.132, -0.018, 0.440), (-0.214, -0.136, 0.426)),
        ("Leg.L", "Root", (0.108, 0.0, 0.18), (0.136, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.108, 0.0, 0.18), (-0.136, -0.06, 0.02)),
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
                "Ear.L": [((0, 1, 0), 10 * s + 6 * twitch)],
                "Ear.R": [((0, 1, 0), -10 * s)],
                "Arm.L": [((1, 0, 0), -7 * s)],
                "Arm.R": [((1, 0, 0), 7 * s)],
                "Tail": [((0, 1, 0), 15 * s), ((0, 0, 1), 8 * c)],
                "BoltFx": [((0, 0, 1), 6 * cr), ((1, 0, 0), 4 * cr2)],
            },
            (0, 0, 0.018 * abs(s)),
            {
                "BoltFx": {"scale": (1.0 + 0.08 * cr, 1.0 + 0.07 * cr2, 1.0 + 0.08 * cr)},
            },
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        hop = abs(s)
        cr = math.sin(6 * math.pi * t)
        cr2 = math.sin(8 * math.pi * t)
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
                "BoltFx": [((0, 0, 1), 9 * cr), ((0, 1, 0), 6 * cr2)],
            },
            (0, 0, 0.062 * hop),
            {
                "BoltFx": {"scale": (1.0 + 0.10 * cr, 1.0 + 0.09 * cr2, 1.0 + 0.10 * cr)},
            },
        )

    def attack(t):
        # Anticipation crouch/charge -> electric tackle leap + rapid tail-whip & bolt crackle surge -> landing
        if t < 0.24:
            w = math.sin(math.pi * 0.5 * (t / 0.24))
            cr = math.sin(6 * math.pi * t)
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Head": [((1, 0, 0), 10 * w)],
                    "Ear.L": [((1, 0, 0), 18 * w)],
                    "Ear.R": [((1, 0, 0), 18 * w)],
                    "Tail": [((0, 0, 1), -24 * w)],
                    "BoltFx": [((0, 0, 1), 8 * cr * w)],
                },
                (0, 0.07 * w, -0.03 * w),
                {
                    "BoltFx": {"scale": (1.0 + 0.10 * w, 1.0 - 0.08 * w, 1.0 + 0.10 * w)},
                },
            )
        u = (t - 0.24) / 0.76
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        cr = math.sin(8 * math.pi * u)
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 26 * p)],
                "Head": [((1, 0, 0), 10 * blend - 14 * p)],
                "Ear.L": [((1, 0, 0), 18 * blend - 30 * p)],
                "Ear.R": [((1, 0, 0), 18 * blend - 30 * p)],
                "Arm.L": [((1, 0, 0), -30 * p)],
                "Arm.R": [((1, 0, 0), -30 * p)],
                "Tail": [((0, 0, 1), -24 * blend + 36 * math.sin(4 * math.pi * u))],
                "BoltFx": [((0, 0, 1), 16 * cr * p), ((0, 1, 0), 12 * cr * p)],
            },
            (0, -0.24 * p + 0.07 * blend, 0.14 * p - 0.03 * blend),
            {
                "BoltFx": {
                    "scale": (
                        1.0 + 0.10 * blend + 0.24 * p + 0.08 * cr * p,
                        1.0 - 0.08 * blend + 0.26 * p,
                        1.0 + 0.10 * blend + 0.24 * p + 0.08 * cr * p,
                    )
                },
            },
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(4 * math.pi * t) * (1.0 - t)
        cr = math.sin(6 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "Head": [((0, 0, 1), 12 * sh)],
                "Ear.L": [((0, 1, 0), 34 * p)],
                "Ear.R": [((0, 1, 0), -34 * p)],
                "Tail": [((0, 1, 0), 22 * sh)],
                "BoltFx": [((0, 0, 1), 14 * cr)],
            },
            (0, 0.14 * p, 0.03 * p),
            {
                "BoltFx": {"scale": (1.0 - 0.14 * p, 1.0 - 0.16 * p, 1.0 - 0.14 * p)},
            },
        )

    bake_and_finish(
        "voltajoe",
        col,
        arm,
        [("Idle", 2.0, idle), ("Walk", 0.7, walk), ("Attack", 0.85, attack), ("Hit", 0.6, hit)],
        "Root",
        target_z=0.50,
        ortho_scale=1.28,
        face_target=(head_c[0], head_c[1] - head_rad[1], head_c[2]),
    )


# ======================================================================================
# 5. BOULDAJOE (Rock) — ~0.74 m monolithic planar-cleaved granite boulder golem with muscular stone fists
# ======================================================================================
def _add_monolith_boulder(
    part: core.Part,
    center: tuple[float, float, float],
    radii: tuple[float, float, float],
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
    seed_phase: float = 0.0,
    keep_front_flush: bool = False,
    subdiv: int = 2,
    symmetric_x: bool = False,
    squash_p: float = 2.6,
    pal_hi: str = "stone_hi",
    pal_mid: str = "stone",
    pal_dk: str = "stone_dk",
    pal_deep: str = "stone_deep",
):
    """Construct ONE bold monolithic chiseled granite boulder via planar cleavage (no bumpy cobbles)."""
    c = Vector(center)
    rx, ry, rz = radii
    rot = Euler(rot_euler, "XYZ").to_matrix()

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
    for _ in range(subdiv):
        edge_mid: dict[tuple[int, int], int] = {}

        def _mid(a: int, b: int) -> int:
            key = (a, b) if a < b else (b, a)
            if key not in edge_mid:
                edge_mid[key] = len(verts)
                verts.append((verts[a] + verts[b]).normalized())
            return edge_mid[key]

        next_f = []
        for a, b, c_i in faces:
            mab = _mid(a, b)
            mbc = _mid(b, c_i)
            mca = _mid(c_i, a)
            next_f.extend([(a, mab, mca), (mab, b, mbc), (mca, mbc, c_i), (mab, mbc, mca)])
        faces = next_f

    if symmetric_x:
        cleave_planes = [
            (Vector((0.72, 0.36, 0.58)).normalized(), 0.65),
            (Vector((-0.72, 0.36, 0.58)).normalized(), 0.65),
            (Vector((0.76, -0.28, -0.50)).normalized(), 0.66),
            (Vector((-0.76, -0.28, -0.50)).normalized(), 0.66),
            (Vector((0.68, 0.58, -0.44)).normalized(), 0.67),
            (Vector((-0.68, 0.58, -0.44)).normalized(), 0.67),
            (Vector((0.0, 0.78, 0.62)).normalized(), 0.68),
            (Vector((0.0, -0.24, 0.96)).normalized(), 0.68),
            (Vector((0.0, 0.16, -0.98)).normalized(), 0.68),
            (Vector((0.88, -0.34, 0.22)).normalized(), 0.70),
            (Vector((-0.88, -0.34, 0.22)).normalized(), 0.70),
        ]
    else:
        cleave_planes = [
            (Vector((math.cos(seed_phase), math.sin(seed_phase), 0.62)).normalized(), 0.65),
            (Vector((math.cos(seed_phase + 1.9), math.sin(seed_phase + 1.9), -0.52)).normalized(), 0.67),
            (Vector((math.cos(seed_phase + 3.8), math.sin(seed_phase + 3.8), 0.34)).normalized(), 0.66),
            (Vector((math.cos(seed_phase + 5.1), math.sin(seed_phase + 5.1), -0.28)).normalized(), 0.68),
            (Vector((math.sin(seed_phase * 0.8), -math.cos(seed_phase * 0.8), 0.82)).normalized(), 0.69),
            (Vector((-math.sin(seed_phase * 1.1), math.cos(seed_phase * 1.1), -0.78)).normalized(), 0.70),
            (Vector((math.cos(seed_phase + 0.9), -math.sin(seed_phase + 0.9), 0.08)).normalized(), 0.71),
            (Vector((-math.cos(seed_phase + 2.6), math.sin(seed_phase + 2.6), -0.10)).normalized(), 0.72),
        ]

    def _cleave_pt(u: Vector) -> Vector:
        p = u.copy()
        for pn, dc in cleave_planes:
            d = p.dot(pn)
            if d > dc:
                p -= pn * ((d - dc) * 0.96)
        norm_p = max(1e-5, (abs(p.x) ** squash_p + abs(p.y) ** squash_p + abs(p.z) ** squash_p) ** (1.0 / squash_p))
        p = p.lerp(p / norm_p, 0.34)
        w = rot @ p
        if keep_front_flush:
            w_u = rot @ u
            if w_u.y < -0.30:
                fw = min(1.0, (-w_u.y - 0.30) / 0.45)
                w = w.lerp(w_u * 0.97, fw * 0.95)
        return c + Vector((w.x * rx, w.y * ry, w.z * rz))

    world_pts = [_cleave_pt(v) for v in verts]
    b_verts = [part.vert(p) for p in world_pts]
    for a, b, c_i in faces:
        pa, pb, pc = world_pts[a], world_pts[b], world_pts[c_i]
        nrm = (pb - pa).cross(pc - pa)
        pk = pal_mid
        if nrm.length > 1e-6:
            nrm.normalize()
            lit = nrm.dot(core.LIGHT)
            if lit > 0.46:
                pk = pal_hi
            elif lit < -0.28:
                pk = pal_deep
            elif lit < 0.05:
                pk = pal_dk
        part.face((b_verts[a], b_verts[b], b_verts[c_i]), pk)


def build_bouldajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "stone": "#9c9a92",
        "stone_hi": "#c6c3b8",
        "stone_dk": "#75736c",
        "stone_deep": "#52504b",
        "granite_ridge": "#b2afa5",
        "fissure": "#3e3d38",
    }
    tags = ["root", "body", "head", "arm_l", "arm_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Bouldajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Bouldajoe_Face")

    rock = core.Part("Bouldajoe_Rock")
    rock.tag = "body"
    boulder_c = (0.0, 0.02, 0.45)
    boulder_r = (0.355, 0.295, 0.320)
    head_c = (0.0, boulder_c[1] - boulder_r[1], boulder_c[2])

    # Embed Joe's face FLUSH directly into Geodude's monolithic planar-cleaved granite boulder
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Bouldajoe_Face",
        center=boulder_c,
        radius_xyz=boulder_r,
        face_scale=(0.66, 0.62),
        bone_tag="body",
        rim_part=None,
        rim_pal=None,
        protrude=0.018,
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=5,
        uv_fn=uv_fn,
        jitter=0.015,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # 1) Broad monolithic planar-cleaved granite boulder torso (Onix-style crisp flat angular slabs)
    _add_monolith_boulder(
        rock,
        boulder_c,
        boulder_r,
        rot_euler=(0.0, 0.0, 0.0),
        seed_phase=0.45,
        keep_front_flush=True,
        subdiv=2,
        symmetric_x=True,
        squash_p=2.3,
    )
    # Interlocking upper crown & lower keel granite slabs giving bold chunky Gen-1 boulder silhouette
    _add_monolith_boulder(
        rock,
        (0.0, 0.06, 0.58),
        (0.295, 0.240, 0.215),
        rot_euler=(-0.12, 0.0, 0.0),
        seed_phase=1.35,
        keep_front_flush=True,
        subdiv=2,
        symmetric_x=True,
        squash_p=2.4,
        pal_hi="granite_ridge",
    )
    _add_monolith_boulder(
        rock,
        (0.0, 0.04, 0.29),
        (0.275, 0.228, 0.165),
        rot_euler=(0.14, 0.0, 0.0),
        seed_phase=2.45,
        keep_front_flush=True,
        subdiv=2,
        symmetric_x=True,
        squash_p=2.4,
        pal_hi="stone",
        pal_mid="stone_dk",
    )

    # Heavy overhanging V-angled faceted granite brow plates cleanly framing above Joe's face (zero clipping!)
    rock.tag = "body"
    glab_pts = [
        Vector((-0.044, -0.258, 0.608)),
        Vector((0.0, -0.278, 0.594)),
        Vector((0.044, -0.258, 0.608)),
        Vector((0.040, -0.195, 0.688)),
        Vector((-0.040, -0.195, 0.688)),
    ]
    rock.bevel_plate(glab_pts, Vector((0.0, 0.088, 0.016)), "granite_ridge", "stone_dk", "stone_hi", bevel=0.28)
    for side in (1, -1):
        brow_pts = [
            Vector((0.018 * side, -0.268, 0.598)),
            Vector((0.128 * side, -0.240, 0.625)),
            Vector((0.222 * side, -0.175, 0.642)),
            Vector((0.212 * side, -0.115, 0.706)),
            Vector((0.110 * side, -0.155, 0.702)),
            Vector((0.018 * side, -0.198, 0.674)),
        ]
        rock.bevel_plate(
            brow_pts,
            Vector((0.008 * side, 0.090, 0.018)),
            "granite_ridge",
            "stone_dk",
            "stone_hi",
            bevel=0.28,
        )
        # Integrated cleaved cheek/temple granite slabs hugging the sides of Joe's face
        cheek_pts = [
            Vector((0.215 * side, -0.205, 0.505)),
            Vector((0.312 * side, -0.118, 0.500)),
            Vector((0.318 * side, -0.098, 0.355)),
            Vector((0.218 * side, -0.195, 0.340)),
        ]
        rock.bevel_plate(
            cheek_pts,
            Vector((-0.050 * side, 0.085, 0.0)),
            "stone_hi",
            "stone_dk",
            "stone",
            bevel=0.28,
        )
        # Lower flank granite bevels
        flank_pts = [
            Vector((0.205 * side, -0.095, 0.318)),
            Vector((0.310 * side, -0.010, 0.308)),
            Vector((0.292 * side, 0.125, 0.232)),
            Vector((0.182 * side, 0.068, 0.192)),
        ]
        rock.bevel_plate(flank_pts, Vector((-0.055 * side, 0.020, 0.036)), "stone_dk", "stone_deep", "stone", bevel=0.28)

    # Integrated angled granite jaw/chin facets sloping smoothly into underbelly (no rectangular brick!)
    chin_rock_pts = [
        Vector((-0.115, -0.238, 0.276)),
        Vector((0.0, -0.252, 0.266)),
        Vector((0.115, -0.238, 0.276)),
        Vector((0.155, -0.145, 0.188)),
        Vector((0.0, -0.138, 0.174)),
        Vector((-0.155, -0.145, 0.188)),
    ]
    rock.bevel_plate(chin_rock_pts, Vector((0.0, 0.092, 0.032)), "stone", "stone_dk", "stone_hi", bevel=0.34)

    back_pts = [
        Vector((-0.165, 0.240, 0.565)),
        Vector((0.165, 0.240, 0.565)),
        Vector((0.220, 0.270, 0.395)),
        Vector((0.0, 0.280, 0.265)),
        Vector((-0.220, 0.270, 0.395)),
    ]
    rock.bevel_plate(back_pts, Vector((0.0, -0.080, 0.0)), "stone_dk", "stone_deep", "stone", bevel=0.28)

    # Heavy granite shoulder sockets anchoring torso deeply into arms
    for side in (1, -1):
        _add_monolith_boulder(
            rock,
            (0.268 * side, 0.015, 0.448),
            (0.138, 0.132, 0.132),
            rot_euler=(0.0, 0.15 * side, 0.0),
            seed_phase=3.1,
            subdiv=1,
            symmetric_x=True,
        )

    core.finalize(rock, mat_pal, col, seed=55, jitter=0.032, shade_min=0.72)

    # 2) Massive muscular segmented granite arms: sculpted rocky deltoids, thick faceted forearms, chiseled 5-finger fists!
    arms = core.Part("Bouldajoe_Arms")
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        arms.tag = tag
        # Sculpted rocky deltoid monolith deeply seated inside torso shoulder socket
        _add_monolith_boulder(
            arms,
            (0.288 * side, 0.014, 0.445),
            (0.148, 0.138, 0.142),
            rot_euler=(0.10, -0.18 * side, 0.22 * side),
            seed_phase=1.1,
            subdiv=2,
            squash_p=2.7,
            pal_hi="granite_ridge",
        )

        # Muscular planar-cleaved granite upper arm / bicep sweeping outward to strong faceted elbow
        _add_monolith_boulder(
            arms,
            (0.455 * side, 0.025, 0.365),
            (0.165, 0.128, 0.126),
            rot_euler=(0.18, 0.32 * side, 0.08 * side),
            seed_phase=2.2,
            subdiv=2,
            squash_p=2.8,
        )
        # Heavy faceted elbow boulder block
        _add_monolith_boulder(
            arms,
            (0.605 * side, 0.022, 0.315),
            (0.134, 0.126, 0.122),
            rot_euler=(-0.15, 0.10 * side, -0.25 * side),
            seed_phase=3.4,
            subdiv=2,
            squash_p=2.8,
            pal_hi="stone",
            pal_mid="stone_dk",
        )
        # Bridging faceted stone bicep-to-elbow strut so joints remain 100% solid under animation
        arms.limb(
            [
                ((0.268 * side, 0.014, 0.442), 0.108, 0.106),
                ((0.445 * side, 0.024, 0.368), 0.118, 0.114),
                ((0.605 * side, 0.022, 0.315), 0.108, 0.106),
            ],
            "stone",
            segs=8,
            cap_start="stone_dk",
            cap_end="stone",
        )

        # Thick faceted muscular granite forearm flexing boldly forward & upward!
        _add_monolith_boulder(
            arms,
            (0.660 * side, -0.138, 0.415),
            (0.146, 0.175, 0.140),
            rot_euler=(-0.48, 0.20 * side, 0.28 * side),
            seed_phase=4.2,
            subdiv=2,
            squash_p=2.9,
            pal_hi="granite_ridge",
        )
        arms.limb(
            [
                ((0.605 * side, 0.022, 0.315), 0.108, 0.106),
                ((0.672 * side, -0.125, 0.405), 0.130, 0.126),
                ((0.608 * side, -0.285, 0.485), 0.112, 0.108),
            ],
            "stone",
            segs=8,
            cap_start="stone",
            cap_end="stone",
        )
        # Broad chiseled forearm dorsal granite ridge slab
        fore_pts = [
            Vector((0.630 * side, -0.068, 0.438)),
            Vector((0.725 * side, -0.135, 0.478)),
            Vector((0.718 * side, -0.238, 0.425)),
            Vector((0.625 * side, -0.168, 0.362)),
        ]
        arms.bevel_plate(fore_pts, Vector((-0.090 * side, 0.028, 0.0)), "granite_ridge", "stone", "stone_hi", bevel=0.26)

        # Chiseled 5-fingered rocky fist held ready to punch!
        fx, fy, fz = 0.576 * side, -0.332, 0.512
        fist_eul = (-0.14, 0.16 * side, 0.62 * side)
        fist_rot = Euler(fist_eul, "XYZ").to_matrix()
        _add_monolith_boulder(
            arms,
            (fx, fy, fz),
            (0.144, 0.128, 0.122),
            rot_euler=fist_eul,
            seed_phase=5.0,
            subdiv=1,
            squash_p=3.0,
        )
        # Chiseled faceted knuckle ridge bar
        knuckle_bar = Vector((fx, fy, fz)) + fist_rot @ Vector((0.0, -0.052, 0.064))
        arms.sphere(knuckle_bar, 0.132, 0.082, 0.054, "granite_ridge", segs=8, rings=4)

        # 4 distinct curled multi-joint faceted stone fingers with chiseled knuckle bosses
        for i, (lat_off, len_mul) in enumerate(((-0.074, 0.98), (-0.025, 1.08), (0.025, 1.02), (0.074, 0.88))):
            f_pal = "stone_hi" if i in (0, 1) else ("stone" if i == 2 else "stone_dk")
            k_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-lat_off * side, -0.088, 0.058))
            f1_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-lat_off * side, -0.112, 0.002))
            f2_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-lat_off * side, -0.094, -0.054))
            arms.sphere(k_pos, 0.042, 0.042, 0.038, "granite_ridge", segs=6, rings=4)
            arms.limb([(k_pos, 0.036, 0.035), (f1_pos, 0.038 * len_mul, 0.036), (f2_pos, 0.030, 0.028)], f_pal, segs=6, cap_start=f_pal, cap_end="stone_dk")

        # Chunky opposable faceted stone thumb wrapping tightly across inner fist
        th0_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-0.110 * side, -0.018, 0.028))
        th1_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-0.106 * side, -0.062, 0.012))
        th2_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-0.056 * side, -0.112, -0.016))
        arms.limb([(th0_pos, 0.042, 0.040), (th1_pos, 0.046, 0.042), (th2_pos, 0.036, 0.032)], "granite_ridge", segs=6, cap_start="stone", cap_end="stone_hi")

    core.finalize(arms, mat_pal, col, seed=56, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.30)),
        ("Body", "Root", (0.0, 0.03, 0.30), (0.0, 0.03, 0.68)),
        ("Head", "Body", (0.0, -0.14, 0.36), (0.0, -0.14, 0.58)),
        ("Arm.L", "Body", (0.288, 0.014, 0.445), (0.576, -0.332, 0.512)),
        ("Arm.R", "Body", (-0.288, 0.014, 0.445), (-0.576, -0.332, 0.512)),
    ]
    arm = core.build_armature_from_spec("Bouldajoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict({"root": "Root", "body": "Body", "head": "Head", "arm_l": "Arm.L", "arm_r": "Arm.R"}),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        s2 = math.sin(4 * math.pi * t)
        return (
            {
                "Body": [((0, 0, 1), 6 * c), ((1, 0, 0), 4.5 * s)],
                "Head": [((1, 0, 0), -5 * s), ((0, 0, 1), 6 * c)],
                "Arm.L": [((1, 0, 0), 14 * s), ((0, 1, 0), 8 * c), ((0, 0, 1), 6 * s2)],
                "Arm.R": [((1, 0, 0), -14 * s), ((0, 1, 0), -8 * c), ((0, 0, 1), -6 * s2)],
            },
            (0, 0, 0.052 * s + 0.052),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 12), ((0, 1, 0), 7 * s)],
                "Head": [((1, 0, 0), -5)],
                "Arm.L": [((1, 0, 0), -22 * s), ((0, 0, 1), 10 * c)],
                "Arm.R": [((1, 0, 0), 22 * s), ((0, 0, 1), -10 * c)],
            },
            (0, 0, 0.060 * abs(s) + 0.035),
        )

    def attack(t):
        # Coiled windup -> crushing double-boulder haymaker -> hover recovery
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -18 * w)],
                    "Head": [((1, 0, 0), 10 * w)],
                    "Arm.L": [((1, 0, 0), 26 * w), ((0, 1, 0), -22 * w)],
                    "Arm.R": [((1, 0, 0), 26 * w), ((0, 1, 0), 22 * w)],
                },
                (0, 0.09 * w, 0.07 * w),
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -18 * blend + 28 * p)],
                "Head": [((1, 0, 0), 10 * blend - 16 * p)],
                "Arm.L": [((1, 0, 0), 26 * blend - 72 * p), ((0, 1, 0), -22 * blend), ((0, 0, 1), 24 * p)],
                "Arm.R": [((1, 0, 0), 26 * blend - 72 * p), ((0, 1, 0), 22 * blend), ((0, 0, 1), -24 * p)],
            },
            (0, -0.22 * p + 0.09 * blend, 0.14 * p + 0.07 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -24 * p), ((0, 0, 1), 14 * sh)],
                "Head": [((1, 0, 0), -14 * p), ((0, 0, 1), -12 * sh)],
                "Arm.L": [((0, 1, 0), -28 * p), ((1, 0, 0), 16 * p)],
                "Arm.R": [((0, 1, 0), 28 * p), ((1, 0, 0), 16 * p)],
            },
            (0, 0.16 * p, 0.06 * p),
        )

    bake_and_finish(
        "bouldajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.9, walk), ("Attack", 0.95, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.44,
        ortho_scale=1.74,
        face_target=head_c,
        face_ortho=0.58,
    )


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
    """Build a crisp 5-station low-poly cambered songbird feather with center rachis rib and paddle tip."""
    pal_bot = pal_bot or pal_top
    b, m, t = Vector(base), Vector(mid), Vector(tip)
    ctrl = m * 2.0 - (b + t) * 0.5
    s_vals = (0.0, 0.24, 0.50, 0.76, 1.0)
    pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in s_vals]
    widths = [
        width_base,
        width_base * 0.44 + width_mid * 0.62,
        width_mid,
        width_mid * 0.72,
        width_mid * 0.34,
    ]
    thicks = [
        thick,
        thick * 0.90,
        thick * 0.74,
        thick * 0.50,
        thick * 0.26,
    ]
    rings = []
    n_pts = len(pts)
    for i, p in enumerate(pts):
        tan = pts[min(i + 1, n_pts - 1)] - pts[max(i - 1, 0)]
        u, v = core.ortho_frame(tan, up_hint)
        hw, ht = widths[i] * 0.5, thicks[i] * 0.5
        rings.append(
            [
                p + u * hw - v * (ht * 0.08),
                p + u * (hw * 0.44) + v * (ht * 0.48),
                p + v * (ht * 0.96),
                p - u * (hw * 0.44) + v * (ht * 0.48),
                p - u * hw - v * (ht * 0.08),
                p - v * (ht * 0.66),
            ]
        )
    vr = part.loft(rings, lambda _k, idx: pal_top if idx in (0, 1, 2, 3) else pal_bot, cap_start=pal_bot)
    tan_end = (t - pts[-2]).normalized() if (t - pts[-2]).length > 1e-5 else Vector((0, 1, 0))
    part.fan(vr[-1], t + tan_end * (width_mid * 0.14), pal_top)


def build_aerojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "brown": "#a86f3e",
        "brown_hi": "#c98b52",
        "choc": "#663f1e",
        "feather_band": "#8c5930",
        "cream": "#f7edd2",
        "cream_sh": "#dfd0ac",
        "wing_cream": "#f4e6bf",
        "crest_gold": "#f7e6ab",
        "crest_gold_dk": "#dbc076",
        "mask": "#1b1c24",
        "beak": "#ebb55c",
        "beak_hi": "#f7cf7e",
        "beak_dk": "#b87f2e",
        "foot": "#e39d8c",
        "foot_hi": "#f2b6a6",
        "foot_dk": "#b87364",
        "talon_claw": "#f4ede0",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Aerojoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Aerojoe_Face")

    head_c = (0.0, -0.115, 0.665)
    head_rad = (0.194, 0.186, 0.178)

    body = core.Part("Aerojoe_Body")
    # Generous plump avian head with flush Joe face
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Aerojoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="brown",
        pal_rim=None,
        face_scale=(0.76, 0.72),
        tag="head",
        segs=18,
        rings=10,
        protrude=0.008,
        mat_kind="body",
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=6,
        uv_fn=uv_fn,
        jitter=0.014,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # Cream chin/throat cushion & sharp hooked tan-yellow beak cleanly seated directly below Joe's face
    # Face bottom z ~ 0.665 - 0.178 * sin(35.2 deg) = 0.562; beak sits cleanly at z in [0.518, 0.562].
    body.tag = "head"
    body.sphere((0.0, -0.168, 0.556), 0.118, 0.108, 0.056, "cream", segs=14, rings=7)

    def _add_pidgey_beak():
        upper_pts = [
            Vector((0.0, -0.228, 0.562)),
            Vector((0.0, -0.302, 0.560)),
            Vector((0.0, -0.358, 0.544)),
            Vector((0.0, -0.390, 0.512)),
        ]
        u_w = (0.060, 0.044, 0.022, 0.004)
        u_h = (0.032, 0.025, 0.016, 0.004)
        rings = []
        for i, (p, hw, hh) in enumerate(zip(upper_pts, u_w, u_h)):
            tan = upper_pts[min(i + 1, 3)] - upper_pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, Vector((0, 0, 1)))
            if u.x < 0:
                u = -u
            rings.append([
                p + v * hh,
                p + u * hw - v * (hh * 0.25),
                p - v * (hh * 0.45),
                p - u * hw - v * (hh * 0.25),
            ])
        vr = body.loft(rings, lambda _k, idx: "beak_hi" if idx in (0, 3) else "beak", closed=True, cap_start="beak_dk")
        body.fan(vr[-1], upper_pts[-1] + Vector((0.0, -0.008, -0.012)), "beak_dk")

        lower_pts = [
            Vector((0.0, -0.228, 0.536)),
            Vector((0.0, -0.292, 0.532)),
            Vector((0.0, -0.340, 0.526)),
        ]
        l_w = (0.040, 0.026, 0.008)
        l_h = (0.016, 0.012, 0.004)
        l_rings = []
        for i, (p, hw, hh) in enumerate(zip(lower_pts, l_w, l_h)):
            tan = lower_pts[min(i + 1, 2)] - lower_pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, Vector((0, 0, 1)))
            if u.x < 0:
                u = -u
            l_rings.append([p + v * (hh * 0.3), p + u * hw, p - v * hh, p - u * hw])
        body.loft(l_rings, "beak_dk", closed=True, cap_start="beak_dk", cap_end="beak_dk")

    prev_mk = body.mat_kind
    body.mat_kind = "gloss"
    _add_pidgey_beak()
    body.mat_kind = prev_mk

    # Plump cream cheek puffs & crisp solid dark eye-streak accents hugging the outer skull cleanly
    for side in (1, -1):
        body.sphere((0.120 * side, -0.145, 0.592), 0.072, 0.078, 0.056, "cream", segs=12, rings=6)
        # Compute points along the outer skull ellipsoid (1.05x radius) so the streak never dips into skull facets
        hc = Vector(head_c)
        hr = Vector(head_rad)
        streak_dirs = [
            Vector((0.68 * side, -0.73, 0.14)).normalized(),
            Vector((0.86 * side, -0.48, 0.10)).normalized(),
            Vector((0.96 * side, -0.20, 0.02)).normalized(),
            Vector((0.95 * side, 0.10, -0.12)).normalized(),
        ]
        st_rings = []
        rads_s = ((0.016, 0.012), (0.022, 0.014), (0.018, 0.012), (0.008, 0.006))
        for idx_s, (dvec, (rw, rh)) in enumerate(zip(streak_dirs, rads_s)):
            pt_s = hc + Vector((dvec.x * hr.x * 1.015, dvec.y * hr.y * 1.015, dvec.z * hr.z * 1.015))
            tan_s = (
                streak_dirs[min(idx_s + 1, len(streak_dirs) - 1)]
                - streak_dirs[max(idx_s - 1, 0)]
            ).normalized()
            u_s, v_s = core.ortho_frame(tan_s, Vector((side, 0.0, 0.0)))
            st_rings.append(core.axis_ring(pt_s, u_s, v_s, rw, rh, 6))
        body.loft(st_rings, "mask", closed=True, cap_start="mask", cap_end="mask")

    # Lush swept 3-plume cream-and-chestnut forehead crest (compact, cohesive, deeply seated!)
    def _add_volumetric_crest_plume(pts_raw, w_vals, h_vals, p_top, p_bot):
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
        body.fan(vr[-1], pts[-1] + tan_end * 0.022, p_top)

    # Chestnut crown crest base sweeping smoothly into nape
    _add_volumetric_crest_plume(
        [(0.0, -0.140, 0.765), (0.0, -0.010, 0.858), (0.0, 0.155, 0.865), (0.0, 0.295, 0.785)],
        [0.146, 0.168, 0.125, 0.022],
        [0.105, 0.118, 0.088, 0.016],
        "brown_hi",
        "brown",
    )
    # 1) Center tall swept cream-gold forehead plume
    _add_volumetric_crest_plume(
        [(0.0, -0.158, 0.782), (0.0, -0.032, 0.902), (0.0, 0.150, 0.936), (0.0, 0.325, 0.855)],
        [0.106, 0.130, 0.102, 0.018],
        [0.072, 0.088, 0.064, 0.012],
        "crest_gold",
        "crest_gold_dk",
    )
    # 2 & 3) Flanking swept cream-and-chestnut crest plumes
    for side in (1, -1):
        _add_volumetric_crest_plume(
            [(0.058 * side, -0.145, 0.770), (0.088 * side, -0.025, 0.868), (0.116 * side, 0.132, 0.880), (0.140 * side, 0.285, 0.790)],
            [0.090, 0.112, 0.086, 0.015],
            [0.062, 0.076, 0.054, 0.010],
            "crest_gold",
            "brown_hi",
        )

    # Plump, proud, compact songbird torso & generous warm-cream chest/belly (18 segs x 7 stations, strict L/R symmetry)
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.16, 0.085, 0.132, 0.130, 0.134),
            (0.22, 0.035, 0.204, 0.204, 0.194),
            (0.30, -0.015, 0.252, 0.250, 0.224),
            (0.39, -0.048, 0.262, 0.258, 0.226),
            (0.47, -0.074, 0.232, 0.224, 0.204),
            (0.54, -0.095, 0.186, 0.174, 0.170),
            (0.60, -0.108, 0.150, 0.136, 0.142),
        ],
        pf=0.90,
        pb=1.0,
    )

    def _pidgey_torso_pal(k: int, i: int) -> str:
        d = min(i, 18 - 1 - i)
        if k <= 3 and d <= 3:
            return "cream_sh" if (k == 0 or d == 3) else "cream"
        if k >= 4 and d <= 2:
            return "cream_sh" if d == 2 else "cream"
        if d >= 7:
            return "choc"
        if d == 6 and k >= 3:
            return "brown_hi"
        return "brown"

    body.loft(
        [torso_sec.ring(z, 18) for z in torso_sec.z],
        _pidgey_torso_pal,
        cap_start="cream_sh",
        cap_end="cream",
    )

    # Broad layered chestnut mantle wings with overlapping cream primary feather tips (proud spars, zero membrane clipping!)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = "body"
        body.sphere((0.175 * side, -0.020, 0.468), 0.088, 0.088, 0.082, "brown", segs=10, rings=6)
        body.tag = tag
        s_w = Vector((0.175 * side, -0.020, 0.468))
        e_w = Vector((0.305 * side, 0.015, 0.518))
        w_w = Vector((0.445 * side, 0.048, 0.562))
        t_w = Vector((0.595 * side, 0.105, 0.592))
        body.sphere(s_w, 0.086, 0.086, 0.080, "brown", segs=10, rings=6)
        # Proud solid leading wing spar
        body.limb(
            [(s_w, 0.072, 0.060), (e_w, 0.060, 0.050), (w_w, 0.046, 0.036), (t_w, 0.020, 0.016)],
            "brown_hi",
            segs=10,
            cap_start="brown",
            cap_end="choc",
            smooth_path=True,
        )

        # Tier 3 (rear shingle deck): 6 broad overlapping cream primary flight feathers (cleanly behind coverts)
        for idx in range(6):
            u = idx / 5.0
            base_p = w_w.lerp(t_w, u * 0.88) + Vector((0.0, 0.036 + idx * 0.004, -0.026))
            ang_out = 0.18 + (1.0 - u) * 0.42
            f_len = 0.25 - abs(u - 0.35) * 0.06
            tip_p = base_p + Vector((math.cos(ang_out) * f_len * side, 0.095 + idx * 0.004, math.sin(ang_out) * f_len * 0.45 - u * 0.13))
            mid_p = base_p.lerp(tip_p, 0.52) + Vector((0.0, 0.002, 0.010))
            _add_rounded_feather(
                body,
                base_p,
                mid_p,
                tip_p,
                0.098,
                0.114,
                0.020,
                "wing_cream",
                "cream_sh",
                up_hint=Vector((0, -1, 0)),
            )

        # Tier 2 (middle shingle deck): 5 broad overlapping warm-cream secondary flight feathers (parallel plane behind Tier 1)
        for idx in range(5):
            u = idx / 4.0
            base_p = s_w.lerp(w_w, 0.08 + u * 0.88) + Vector((0.0, 0.030 + idx * 0.004, -0.032))
            tip_p = base_p + Vector((0.082 * side, 0.092 + idx * 0.004, -0.205 + u * 0.035))
            mid_p = base_p.lerp(tip_p, 0.52) + Vector((0.0, 0.002, 0.010))
            _add_rounded_feather(
                body,
                base_p,
                mid_p,
                tip_p,
                0.114,
                0.128,
                0.020,
                "wing_cream",
                "cream_sh",
                up_hint=Vector((0, -1, 0)),
            )

        # Tier 1 (front upper mantle deck): 7 broad overlapping chestnut-brown covert feathers cleanly in front/above Tier 2
        for idx in range(7):
            u = idx / 6.0
            base_p = s_w.lerp(t_w, u * 0.90) + Vector((0.0, -0.012 + idx * 0.003, 0.002))
            tip_p = base_p + Vector((0.070 * side, 0.076 + idx * 0.003, -0.145 + u * 0.035))
            mid_p = base_p.lerp(tip_p, 0.52) + Vector((0.0, -0.014, 0.014))
            _add_rounded_feather(
                body,
                base_p,
                mid_p,
                tip_p,
                0.108,
                0.122,
                0.026,
                "brown_hi" if idx % 2 == 0 else "brown",
                "choc",
                up_hint=Vector((0, -1, 0)),
            )

    # Crisp layered 7-feather chestnut & cream-underside tail fan (strictly L/R symmetric)
    body.tag = "tail"
    body.sphere((0.0, 0.165, 0.225), 0.084, 0.078, 0.064, "choc", segs=10, rings=5)
    tail_specs = [
        (-0.120, -0.315, -0.030, 0.016, "brown", "choc"),
        (-0.080, -0.210, -0.042, 0.010, "feather_band", "cream_sh"),
        (-0.040, -0.105, -0.050, 0.004, "brown_hi", "choc"),
        (0.000, 0.000, -0.055, 0.000, "feather_band", "cream_sh"),
        (0.040, 0.105, -0.050, 0.004, "brown_hi", "choc"),
        (0.080, 0.210, -0.042, 0.010, "feather_band", "cream_sh"),
        (0.120, 0.315, -0.030, 0.016, "brown", "choc"),
    ]
    for bx, tx, dz, y_stag, p_top, p_bot in tail_specs:
        _add_rounded_feather(
            body,
            Vector((bx * 0.58, 0.155 + y_stag, 0.225)),
            Vector((tx * 0.60, 0.335 + y_stag, 0.250 + dz * 0.40)),
            Vector((tx, 0.525 + y_stag, 0.305 + dz)),
            0.098,
            0.124,
            0.022,
            p_top,
            p_bot,
            up_hint=Vector((0, -1, 0)),
        )

    # Plump feathered cream thigh breeches & sturdy pink 3-toed talons grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.118 * side, 0.010, 0.225), 0.078, 0.080, 0.072, "cream", segs=10, rings=5)
        body.tag = tag
        thigh_pts = [
            Vector((0.120 * side, 0.010, 0.245)),
            Vector((0.124 * side, 0.008, 0.200)),
            Vector((0.124 * side, 0.006, 0.160)),
            Vector((0.124 * side, 0.004, 0.136)),
        ]
        thigh_r = ((0.088, 0.092), (0.090, 0.094), (0.062, 0.064), (0.036, 0.038))
        t_rings = [core.ellipse_ring(p.x, p.y, p.z, rx, ry, 12) for p, (rx, ry) in zip(thigh_pts, thigh_r)]
        body.loft(t_rings, lambda k, _i: "cream_sh" if k >= 2 else "cream", closed=True, cap_start="cream", cap_end="cream_sh")

        body.limb(
            [
                ((0.124 * side, 0.006, 0.172), 0.044, 0.044),
                ((0.124 * side, 0.004, 0.102), 0.034, 0.036),
                ((0.124 * side, -0.022, 0.028), 0.032, 0.038),
            ],
            "foot",
            segs=8,
            cap_start="cream_sh",
            cap_end="foot_dk",
        )
        body.sphere((0.124 * side, -0.024, 0.026), 0.036, 0.040, 0.024, "foot", segs=8, rings=5)
        for dx, yaw in ((-0.038, -0.34), (0.0, 0.0), (0.038, 0.34)):
            toe_base = Vector((0.124 * side + dx * 0.55, -0.038, 0.024))
            toe_mid = Vector((0.124 * side + dx + math.sin(yaw) * 0.018, -0.088, 0.020))
            toe_tip = Vector((0.124 * side + dx + math.sin(yaw) * 0.026, -0.110, 0.016))
            body.limb(
                [(toe_base, 0.018, 0.017), (toe_mid, 0.015, 0.014), (toe_tip, 0.011, 0.011)],
                "foot_hi",
                segs=6,
                cap_start="foot",
                cap_end="foot_dk",
            )
            body.mat_kind = "gloss"
            body.cone(
                toe_tip,
                toe_tip + Vector((math.sin(yaw) * 0.014, -0.044, -0.012)),
                0.013,
                "talon_claw",
                segs=6,
            )
            body.mat_kind = prev_mk
        rear_tip = Vector((0.124 * side, 0.046, 0.016))
        body.limb(
            [((0.124 * side, -0.004, 0.022), 0.016, 0.014), (rear_tip, 0.011, 0.010)],
            "foot_dk",
            segs=6,
            cap_start="foot",
            cap_end="foot_dk",
        )
        body.mat_kind = "gloss"
        body.cone(rear_tip, Vector((0.124 * side, 0.082, 0.004)), 0.012, "talon_claw", segs=6)
        body.mat_kind = prev_mk

    core.finalize(body, mat_pal, col, seed=66, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.01, 0.24), (0.0, 0.0, 0.38)),
        ("Body", "Root", (0.0, 0.0, 0.37), (0.0, -0.09, 0.56)),
        ("Head", "Body", (0.0, -0.10, 0.58), (0.0, -0.115, 0.82)),
        ("Wing.L", "Body", (0.175, -0.020, 0.468), (0.595, 0.105, 0.592)),
        ("Wing.R", "Body", (-0.175, -0.020, 0.468), (-0.595, 0.105, 0.592)),
        ("Tail", "Body", (0.0, 0.165, 0.225), (0.0, 0.48, 0.28)),
        ("Leg.L", "Root", (0.118, 0.010, 0.225), (0.124, -0.022, 0.024)),
        ("Leg.R", "Root", (-0.118, 0.010, 0.225), (-0.124, -0.022, 0.024)),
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
                "Body": [((1, 0, 0), 4.5 * s)],
                "Head": [((0, 0, 1), 8 * c), ((1, 0, 0), -3 * s)],
                "Wing.L": [((0, 1, 0), 18 * s), ((0, 0, 1), -5 * c)],
                "Wing.R": [((0, 1, 0), -18 * s), ((0, 0, 1), 5 * c)],
                "Tail": [((1, 0, 0), 12 * s)],
            },
            (0, 0, 0.020 * abs(s)),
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
        target_z=0.49,
        ortho_scale=1.90,
        face_target=(head_c[0], head_c[1] - head_rad[1], head_c[2]),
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
