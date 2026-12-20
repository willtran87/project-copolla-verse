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


# ======================================================================================
# 1. PYROJOE (Fire) — ~1.06 m bipedal flame lizard
# ======================================================================================
def build_pyrojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "orange": "#f27e28",
        "orange_hi": "#fa9e4b",
        "orange_dk": "#c95b14",
        "cream": "#f8e4b8",
        "cream_sh": "#dfc08a",
        "flame_out": "#e84418",
        "flame_mid": "#f58a22",
        "flame_in": "#ffe048",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "tail1", "tail2", "flame_a", "flame_b", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Pyrojoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Pyrojoe_Face")

    head_c = (0.0, -0.076, 0.742)
    head_rad = (0.168, 0.174, 0.160)

    def _add_charmander_flame(part: core.Part, base: Vector, height: float, radius: float):
        """Sleek tapered teardrop flame solidly seated over the tail tip with glowing core & swirling licks."""
        prev_kind = part.mat_kind
        prev_tag = part.tag
        part.mat_kind = "emissive"
        bx, by, bz = base

        # 1) Glowing golden-yellow inner teardrop core rooted inside tail tip
        part.tag = "flame_a"
        in_sec = core.Sec(
            [
                (bz - height * 0.03, by, radius * 0.24, radius * 0.24, radius * 0.24),
                (bz + height * 0.18, by - radius * 0.05, radius * 0.56, radius * 0.52, radius * 0.50),
                (bz + height * 0.44, by - radius * 0.04, radius * 0.46, radius * 0.42, radius * 0.42),
                (bz + height * 0.70, by, radius * 0.22, radius * 0.20, radius * 0.20),
            ]
        )
        in_rings = [[Vector((p.x + bx, p.y, p.z)) for p in in_sec.ring(z, 10)] for z in in_sec.z]
        in_vr = part.loft(
            in_rings,
            lambda k, _i: "flame_in" if k <= 1 else "flame_mid",
            closed=True,
            cap_start="flame_in",
        )
        part.fan(in_vr[-1], Vector((bx + radius * 0.02, by + radius * 0.02, bz + height * 0.88)), "flame_in")

        # 2) Tapered outer orange-amber teardrop enveloping the tail tip cleanly (zero flat onion base)
        part.tag = "flame_b"
        outer_sec = core.Sec(
            [
                (bz - height * 0.06, by, radius * 0.26, radius * 0.26, radius * 0.26),
                (bz + height * 0.06, by + radius * 0.01, radius * 0.62, radius * 0.56, radius * 0.58),
                (bz + height * 0.24, by + radius * 0.03, radius * 0.80, radius * 0.66, radius * 0.74),
                (bz + height * 0.48, by + radius * 0.04, radius * 0.64, radius * 0.52, radius * 0.60),
                (bz + height * 0.72, by + radius * 0.04, radius * 0.36, radius * 0.30, radius * 0.36),
                (bz + height * 0.90, by + radius * 0.03, radius * 0.14, radius * 0.12, radius * 0.14),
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
        out_vr = part.loft(
            out_rings,
            lambda k, i: "flame_in" if (k in (1, 2) and i in (11, 0)) else ("flame_mid" if k <= 2 else "flame_out"),
            closed=True,
            cap_start="flame_mid",
        )
        part.fan(out_vr[-1], Vector((bx - radius * 0.03, by + radius * 0.06, bz + height * 1.06)), "flame_out")

        # 3) Sleek hugging flame tongues swirling upward along the teardrop contour
        tongue_specs = (
            (0.0, 1.08, 0.54, 0.22, 0.36, "flame_in", "flame_mid", "flame_a"),
            (1.15, 0.94, 0.48, 0.30, 0.42, "flame_mid", "flame_out", "flame_b"),
            (-1.15, 0.92, 0.48, -0.28, 0.42, "flame_mid", "flame_out", "flame_b"),
            (2.25, 0.82, 0.44, 0.32, 0.42, "flame_out", "flame_mid", "flame_b"),
            (-2.25, 0.80, 0.44, -0.32, 0.42, "flame_out", "flame_mid", "flame_b"),
        )
        for ang, h_mul, w_mul, twist, r_mul, p_top, p_bot, t_tag in tongue_specs:
            part.tag = t_tag
            sx, cy = math.sin(ang), math.cos(ang)
            sx_m, cy_m = math.sin(ang + twist), math.cos(ang + twist)
            sx_t, cy_t = math.sin(ang + twist * 0.5), math.cos(ang + twist * 0.5)
            b_pt = Vector((bx + sx * radius * r_mul, by + cy * radius * r_mul * 0.82, bz + height * 0.04))
            m_pt = Vector((bx + sx_m * radius * 0.78, by + cy_m * radius * 0.68, bz + height * 0.46 * h_mul))
            t_pt = Vector((bx + sx_t * radius * 0.16, by + cy_t * radius * 0.14, bz + height * h_mul))
            rad_out = Vector((-sx_m, -cy_m, 0.22)).normalized()
            _add_curved_blade(
                part,
                b_pt,
                m_pt,
                t_pt,
                radius * w_mul,
                radius * w_mul * 1.04,
                radius * 0.24,
                p_top,
                p_bot,
                up_hint=rad_out,
            )

        part.tag = prev_tag
        part.mat_kind = prev_kind

    body = core.Part("Pyrojoe_Body")
    # Expressive rounded reptilian Charmander cranium + flush Joe face cleanly framed
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Pyrojoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="orange",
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
        seed=1,
        uv_fn=uv_fn,
        jitter=0.015,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # Smooth rounded reptilian cranium fullness & lower chin strictly below Joe's face (zero beanie step)
    body.tag = "head"
    body.sphere((0.0, -0.116, 0.638), 0.084, 0.068, 0.042, "orange", segs=10, rings=5)
    for side in (1, -1):
        body.sphere((0.058 * side, -0.100, 0.802), 0.066, 0.072, 0.052, "orange", segs=10, rings=5)
        body.sphere((0.094 * side, -0.092, 0.676), 0.058, 0.062, 0.048, "orange", segs=10, rings=6)

    # Smooth forward-angling neck bridge carrying cream throat seamlessly into shoulders
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.54, -0.024, 0.134, 0.120, 0.138),
            (0.60, -0.046, 0.120, 0.110, 0.122),
            (0.67, -0.068, 0.108, 0.098, 0.110),
        ],
        pf=0.92,
        pb=1.0,
    )
    neck_front = core.ring_front_set(18, 1)
    neck_back = core.ring_back_set(18, 2)
    body.loft(
        [neck_sec.ring(z, 18) for z in neck_sec.z],
        lambda k, i: "cream" if (k == 0 and i in neck_front) else ("orange_dk" if i in neck_back else "orange"),
        closed=True,
        cap_start="orange",
        cap_end="orange",
    )

    # Agile tapered pear salamander torso with smooth L/R symmetric flush pale-cream belly
    torso_sec = core.Sec(
        [
            (0.16, 0.042, 0.144, 0.132, 0.150),
            (0.22, 0.032, 0.200, 0.184, 0.202),
            (0.28, 0.022, 0.224, 0.206, 0.222),
            (0.35, 0.012, 0.218, 0.200, 0.216),
            (0.42, 0.000, 0.194, 0.178, 0.194),
            (0.48, -0.012, 0.162, 0.148, 0.166),
            (0.54, -0.024, 0.134, 0.120, 0.138),
            (0.59, -0.034, 0.114, 0.100, 0.118),
        ],
        pf=0.90,
        pb=1.0,
    )
    t_segs = 20
    rings = [torso_sec.ring(z, t_segs) for z in torso_sec.z]
    belly_wide = core.ring_front_set(t_segs, 3)
    belly_mid = core.ring_front_set(t_segs, 2)
    belly_tip = core.ring_front_set(t_segs, 1)
    t_back = core.ring_back_set(t_segs, 3)

    def pyro_torso_pal(k: int, i: int) -> str:
        if k == 0 and i in belly_mid:
            return "cream_sh"
        if k in (1, 2) and i in belly_wide:
            return "cream"
        if k in (3, 4) and i in belly_mid:
            return "cream"
        if k in (5, 6) and i in belly_tip:
            return "cream"
        return "orange_dk" if i in t_back else "orange"

    body.loft(rings, pyro_torso_pal, closed=True, cap_start="orange_dk", cap_end="orange")

    # Muscular tapered thighs -> forward-bent knees -> planted 3-clawed orange feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.132 * side, 0.016, 0.270), 0.116, 0.128, 0.114, "orange", segs=10, rings=6)
        body.tag = tag
        body.limb(
            [
                ((0.106 * side, 0.016, 0.272), 0.112, 0.124),
                ((0.164 * side, -0.056, 0.168), 0.088, 0.100),
                ((0.162 * side, -0.002, 0.088), 0.064, 0.070),
                ((0.162 * side, -0.022, 0.038), 0.058, 0.064),
            ],
            lambda k, _i: "orange" if k <= 3 else "orange_dk",
            segs=10,
            cap_start="orange",
            cap_end="orange",
            smooth_path=True,
        )
        _add_arched_paw(
            body,
            0.162 * side,
            -0.068,
            0.0,
            0.128,
            0.172,
            0.064,
            "orange",
            "claw",
            claw_count=3,
            claw_len=0.046,
            claw_r=0.014,
            toe_pal="orange_hi",
        )

    # Sleek forward-reaching 3-clawed arms seated deeply inside shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.118 * side, -0.022, 0.530), 0.064, 0.064, 0.062, "orange", segs=10, rings=6)
        body.tag = tag
        body.limb(
            [
                ((0.096 * side, -0.022, 0.528), 0.062, 0.060),
                ((0.172 * side, -0.066, 0.484), 0.054, 0.052),
                ((0.200 * side, -0.152, 0.450), 0.046, 0.044),
                ((0.166 * side, -0.218, 0.436), 0.038, 0.036),
            ],
            "orange",
            segs=10,
            cap_start="orange",
            cap_end="orange_hi",
            smooth_path=True,
        )
        body.sculpted_claw_hand(
            wrist=(0.166 * side, -0.218, 0.436),
            forward=(-0.30 * side, -0.92, -0.16),
            up=(0.14 * side, -0.16, 0.98),
            side=(0.94 * side, -0.30 * side, 0.0),
            radius=0.039,
            pal_hand="orange_hi",
            pal_claw="claw",
            fingers=3,
        )

    # Upward-sweeping orange tail (symmetric cream underside) + dynamic flame seated onto tip
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.048, 0.256), 0.142, 0.132),
            ((0.0, 0.190, 0.222), 0.118, 0.112),
            ((0.0, 0.336, 0.236), 0.092, 0.090),
            ((0.0, 0.468, 0.312), 0.068, 0.068),
        ],
        lambda k, i: ("cream_sh" if k <= 2 else "cream") if i in (7, 8, 9, 10) else "orange",
        segs=12,
        cap_start="orange_dk",
        cap_end="orange",
        smooth_path=True,
    )
    body.tag = "tail2"
    body.tail(
        [
            ((0.0, 0.452, 0.300), 0.068, 0.068),
            ((0.0, 0.550, 0.402), 0.052, 0.052),
            ((0.0, 0.606, 0.508), 0.040, 0.040),
            ((0.0, 0.620, 0.604), 0.030, 0.030),
        ],
        lambda _k, i: "cream" if i in (8, 9) else "orange_hi",
        segs=12,
        cap_start="orange",
        cap_end="flame_mid",
        smooth_path=True,
    )
    _add_charmander_flame(body, Vector((0.0, 0.620, 0.588)), height=0.33, radius=0.125)

    core.finalize(body, mat_pal, col, seed=11, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.42)),
        ("Body", "Root", (0.0, 0.0, 0.42), (0.0, -0.038, 0.61)),
        ("Head", "Body", (0.0, -0.056, 0.62), (0.0, -0.072, 0.89)),
        ("Tail1", "Body", (0.0, 0.12, 0.28), (0.0, 0.48, 0.320)),
        ("Tail2", "Tail1", (0.0, 0.48, 0.320), (0.0, 0.62, 0.600)),
        ("FlameA", "Tail2", (0.0, 0.62, 0.588), (0.0, 0.62, 0.82)),
        ("FlameB", "Tail2", (0.0, 0.62, 0.588), (0.0, 0.62, 0.82)),
        ("Arm.L", "Body", (0.140, -0.032, 0.530), (0.188, -0.210, 0.448)),
        ("Arm.R", "Body", (-0.140, -0.032, 0.530), (-0.188, -0.210, 0.448)),
        ("Leg.L", "Root", (0.122, 0.016, 0.28), (0.162, -0.026, 0.04)),
        ("Leg.R", "Root", (-0.122, 0.016, 0.28), (-0.162, -0.026, 0.04)),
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
                "Arm.L": [((0, 1, 0), 8 * s), ((1, 0, 0), -4 * c)],
                "Arm.R": [((0, 1, 0), -8 * s), ((1, 0, 0), -4 * c)],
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
                "Body": [((0, 1, 0), 5 * s), ((1, 0, 0), 8)],
                "Head": [((0, 0, 1), -5 * s), ((1, 0, 0), -4)],
                "Leg.L": [((1, 0, 0), 28 * s)],
                "Leg.R": [((1, 0, 0), -28 * s)],
                "Arm.L": [((1, 0, 0), -22 * s), ((0, 0, 1), 6 * c)],
                "Arm.R": [((1, 0, 0), 22 * s), ((0, 0, 1), 6 * c)],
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
                    "Arm.L": [((1, 0, 0), 18 * w), ((0, 1, 0), -18 * w)],
                    "Arm.R": [((1, 0, 0), 18 * w), ((0, 1, 0), 18 * w)],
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
                "Body": [((1, 0, 0), -10 * blend + 24 * p)],
                "Head": [((1, 0, 0), 6 * blend - 14 * p)],
                "Arm.L": [((1, 0, 0), 18 * blend - 48 * p), ((0, 0, 1), 26 * p)],
                "Arm.R": [((1, 0, 0), 18 * blend - 48 * p), ((0, 0, 1), -26 * p)],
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
                "Arm.L": [((0, 1, 0), -30 * p)],
                "Arm.R": [((0, 1, 0), 30 * p)],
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
        ortho_scale=1.24,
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

    head_c = (0.0, -0.256, 0.356)
    head_rad = (0.232, 0.184, 0.150)

    def _add_flush_spot(part: core.Part, pts: list[Vector], inward_vec: Vector, pal_spot: str = "spot"):
        """Seat an angular skin spot flush on the surface with zero raised rim or sunken bevel ring."""
        part.bevel_plate(pts, inward_vec, pal_spot, "teal_dk", pal_spot, bevel=0.0)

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
    ):
        """Build a tightly-wrapped ribbed garlic-clove sepal hugging bulb_sec and tucking into the crown."""
        s_vals = (0.0, 0.28, 0.56, 0.80, 1.0)
        pts = []
        rads_out = []
        for s in s_vals:
            zz = z_start + (z_end - z_start) * s
            cur_ang = ang + twist * s
            surf_p = bulb_sec.pt(-math.pi / 2 + cur_ang, zz, grow=0.008 + 0.012 * math.sin(math.pi * s))
            cy, _, _, _ = bulb_sec.at(zz)
            rad = Vector((surf_p.x, surf_p.y - cy, 0.0))
            if rad.length < 1e-4:
                rad = Vector((math.sin(cur_ang), -math.cos(cur_ang), 0.0))
            rad.normalize()
            if s > 0.85:
                # Tuck tip cleanly inward toward the closed crown apex
                surf_p = surf_p.lerp(Vector((0.0, cy, z_end)), 0.45)
            pts.append(surf_p)
            rads_out.append((rad + Vector((0.0, 0.0, 0.25 * s))).normalized())

        widths = [
            w_base,
            w_base * 0.42 + w_mid * 0.65,
            w_mid,
            w_mid * 0.58,
            max(0.012, w_mid * 0.14),
        ]
        thicks = [
            thick,
            thick * 0.92,
            thick * 0.78,
            thick * 0.52,
            max(0.006, thick * 0.18),
        ]
        rings = []
        n_pts = len(pts)
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, n_pts - 1)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, rads_out[i])
            hw, ht = widths[i] * 0.5, thicks[i] * 0.5
            rings.append(
                [
                    p + u * hw - v * (ht * 0.15),
                    p + u * (hw * 0.40) + v * (ht * 0.50),
                    p + v * ht,
                    p - u * (hw * 0.40) + v * (ht * 0.50),
                    p - u * hw - v * (ht * 0.15),
                    p - v * (ht * 0.65),
                ]
            )
        vr = part.loft(
            rings,
            lambda k, idx: ("bulb_tip" if k >= 3 else pal_top) if idx in (1, 2) else pal_rib,
            closed=True,
            cap_start=pal_rib,
        )
        tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else Vector((0, 0, 1))
        part.fan(vr[-1], pts[-1] + tan_end * 0.010, "bulb_tip")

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
        jitter=0.015,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # Broad sculpted toad cheeks, gentle brow ridges & crisp triangular ears deeply seated inside skull
    body.tag = "head"
    body.sphere((0.0, -0.252, 0.285), 0.165, 0.125, 0.068, "teal", segs=12, rings=6)
    for side in (1, -1):
        body.sphere((0.174 * side, -0.244, 0.312), 0.092, 0.090, 0.072, "teal", segs=10, rings=6)
        body.sphere((0.096 * side, -0.278, 0.432), 0.074, 0.066, 0.048, "teal_hi", segs=10, rings=5)
        # Crisp triangular toad ear deeply seated inside skull (root r^2 ~ 0.33 << 1.0 -> base_out = 0.0)
        e_root = Vector((0.112 * side, -0.214, 0.388))
        e_mid = Vector((0.166 * side, -0.204, 0.490))
        e_tip = Vector((0.188 * side, -0.192, 0.548))
        e_pts = [e_root, e_mid, e_tip]
        e_rads = [(0.084, 0.072), (0.048, 0.042), (0.008, 0.008)]
        e_rings = []
        for idx_e, (ep, (erx, ery)) in enumerate(zip(e_pts, e_rads)):
            tan_e = e_pts[min(idx_e + 1, 2)] - e_pts[max(idx_e - 1, 0)]
            eu, ev = core.ortho_frame(tan_e, Vector((0.0, -1.0, 0.0)))
            e_rings.append(core.axis_ring(ep, eu, ev, erx, ery, 6))
        body.loft(
            e_rings,
            lambda k, i: "teal_dk" if (k >= 1 and i in (1, 2)) else "teal",
            closed=True,
            cap_start="teal",
            cap_end="teal_dk",
        )

    def _toad_pt(u_deg: float, v_deg: float, grow: float = 0.006) -> Vector:
        u, v = math.radians(u_deg), math.radians(v_deg)
        return Vector(
            (
                head_c[0] + (head_rad[0] + grow) * math.sin(u) * math.cos(v),
                head_c[1] - (head_rad[1] + grow) * math.cos(u) * math.cos(v),
                head_c[2] + (head_rad[2] + grow) * math.sin(v),
            )
        )

    for s_pts, in_v in (
        # Flush angular forehead spots (extruded inward into cranium so zero coaster step)
        (
            [_toad_pt(-17, 42), _toad_pt(7, 41), _toad_pt(13, 57), _toad_pt(-4, 68), _toad_pt(-21, 56)],
            Vector((0.0, 0.006, -0.018)),
        ),
        (
            [_toad_pt(17, 37), _toad_pt(31, 39), _toad_pt(25, 50)],
            Vector((-0.006, 0.006, -0.014)),
        ),
        (
            [_toad_pt(-42, 39), _toad_pt(-25, 38), _toad_pt(-27, 54), _toad_pt(-46, 52)],
            Vector((0.008, 0.005, -0.014)),
        ),
    ):
        _add_flush_spot(body, s_pts, in_v, "spot")

    # Plush squat wide-stanced toad body (18-seg smooth low-poly facets)
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.13, 0.10, 0.218, 0.185, 0.242),
            (0.19, 0.11, 0.288, 0.240, 0.312),
            (0.26, 0.11, 0.316, 0.270, 0.344),
            (0.32, 0.11, 0.316, 0.270, 0.344),
            (0.38, 0.11, 0.282, 0.246, 0.310),
            (0.44, 0.11, 0.234, 0.204, 0.258),
            (0.48, 0.11, 0.178, 0.156, 0.200),
            (0.51, 0.11, 0.126, 0.114, 0.148),
        ],
        pf=0.92,
        pb=0.96,
    )
    t_segs = 18
    front_hi = core.ring_front_set(t_segs, 2)
    back_dk = core.ring_back_set(t_segs, 2)
    rings = [torso_sec.ring(z, t_segs) for z in torso_sec.z]
    body.loft(
        rings,
        lambda k, i: "teal_hi" if (k <= 3 and i in front_hi) else ("teal_dk" if i in back_dk else "teal"),
        closed=True,
        cap_start="teal_dk",
        cap_end="teal",
    )

    # Flush angular dark-teal spots on torso flanks & haunches
    spot_specs = [
        (math.radians(18), 0.29, 0.056, 0.044, (-0.014, -0.002, -0.002)),
        (math.radians(162), 0.29, 0.058, 0.044, (0.014, -0.002, -0.002)),
        (math.radians(48), 0.30, 0.054, 0.038, (-0.012, -0.010, -0.002)),
        (math.radians(132), 0.30, 0.054, 0.038, (0.012, -0.010, -0.002)),
        (math.radians(-16), 0.29, 0.044, 0.034, (-0.012, 0.006, -0.002)),
        (math.radians(-164), 0.29, 0.044, 0.034, (0.012, 0.006, -0.002)),
    ]
    for th_c, z_c, r_th, r_z, in_v in spot_specs:
        spot_pts = []
        for k in range(7):
            a = 2.0 * math.pi * k / 7.0
            wob = 1.0 + 0.14 * math.sin(a * 2.0 + th_c)
            th = th_c + math.cos(a) * r_th * wob * 3.6
            zz = z_c + math.sin(a) * r_z * wob
            spot_pts.append(torso_sec.pt(th, zz, grow=0.002))
        _add_flush_spot(body, spot_pts, Vector(in_v), "spot")

    # Grand, plump, tightly wrapped garlic-like emerald-green layered bulb crowning the back
    body.tag = "bulb"
    bulb_sec = core.Sec(
        [
            (0.35, 0.11, 0.256, 0.246, 0.248),
            (0.45, 0.14, 0.312, 0.300, 0.304),
            (0.55, 0.18, 0.298, 0.288, 0.294),
            (0.64, 0.22, 0.236, 0.228, 0.236),
            (0.72, 0.26, 0.146, 0.140, 0.148),
            (0.78, 0.28, 0.070, 0.068, 0.072),
            (0.83, 0.30, 0.022, 0.022, 0.022),
        ],
        pf=0.96,
        pb=0.96,
    )
    b_segs = 18
    bulb_rings = [bulb_sec.ring(z, b_segs) for z in bulb_sec.z]
    bulb_vr = body.loft(
        bulb_rings,
        lambda k, i: "bulb_tip" if k >= 4 else ("bulb_rib" if i % 3 == 0 else ("bulb_hi" if i % 3 == 1 else "bulb")),
        closed=True,
        cap_start="bulb",
    )
    body.fan(bulb_vr[-1], Vector((0.0, 0.31, 0.86)), "bulb_tip")

    # 6 overlapping ribbed garlic-clove sepals wrapping tightly around the bulb and tucking cleanly at the crown
    for idx_s in range(6):
        ang = math.radians(idx_s * 60.0 + 30.0)
        pal_s = "bulb_hi" if idx_s % 2 == 0 else "bulb"
        _add_garlic_sepal(
            body,
            bulb_sec,
            ang=ang,
            z_start=0.37,
            z_end=0.83,
            w_base=0.255,
            w_mid=0.275,
            thick=0.042,
            pal_top=pal_s,
            pal_rib="bulb_rib",
            twist=0.14 if idx_s % 2 == 0 else -0.14,
        )

    # Compact curled vine tendrils nestled snugly beside the bulb base (animated in Attack Vine Whip!)
    for side, tag in ((1, "vine_l"), (-1, "vine_r")):
        body.tag = tag
        body.limb(
            [
                ((0.185 * side, 0.08, 0.39), 0.022, 0.022),
                ((0.236 * side, 0.06, 0.45), 0.018, 0.018),
                ((0.230 * side, 0.14, 0.51), 0.015, 0.015),
                ((0.192 * side, 0.20, 0.53), 0.012, 0.012),
            ],
            "vine",
            segs=8,
            cap_start="bulb",
            cap_end="bulb_hi",
        )
        body.sphere((0.188 * side, 0.205, 0.532), 0.018, 0.022, 0.018, "bud", segs=6, rings=4)
        _add_curved_blade(
            body,
            Vector((0.192 * side, 0.20, 0.53)),
            Vector((0.210 * side, 0.23, 0.57)),
            Vector((0.192 * side, 0.26, 0.60)),
            0.034,
            0.040,
            0.014,
            "bulb_tip",
            "bulb_hi",
        )

    # Thick muscular 3-clawed planted pillar legs (wide squat toad stance)
    quad_specs = [
        ("leg_fl", 1, True, 0.236, -0.13),
        ("leg_fr", -1, True, 0.236, -0.13),
        ("leg_bl", 1, False, 0.244, 0.24),
        ("leg_br", -1, False, 0.244, 0.24),
    ]
    for tag, side, is_front, lx_abs, ly in quad_specs:
        body.tag = "body"
        body.sphere((lx_abs * 0.78 * side, ly, 0.246), 0.114, 0.116, 0.104, "teal", segs=10, rings=6)
        body.tag = tag
        x0 = lx_abs * 0.76 * side
        x1 = lx_abs * side
        if is_front:
            pts = [
                ((x0, ly, 0.246), 0.110, 0.116),
                ((x1 * 1.02, ly + 0.014, 0.146), 0.096, 0.102),
                ((x1, ly - 0.008, 0.046), 0.084, 0.088),
            ]
        else:
            pts = [
                ((x0, ly, 0.254), 0.122, 0.126),
                ((x1 * 1.04, ly - 0.024, 0.164), 0.102, 0.108),
                ((x1 * 1.02, ly + 0.018, 0.092), 0.086, 0.092),
                ((x1, ly - 0.010, 0.044), 0.080, 0.086),
            ]
        body.limb(pts, "teal", segs=12, cap_start="teal", cap_end="teal", smooth_path=True)
        _add_arched_paw(
            body,
            x1,
            ly - 0.042,
            0.0,
            0.150,
            0.164,
            0.068,
            "teal",
            "claw",
            claw_count=3,
            claw_len=0.052,
            claw_r=0.016,
            toe_pal="teal_hi",
        )
        # Flush dark-teal spots on outer thighs & forelegs
        sx_s = x1 + (0.078 if is_front else 0.086) * side
        sy_s = ly - (0.018 if is_front else 0.014)
        sz_s = 0.145 if is_front else 0.165
        leg_spot = [
            Vector((sx_s, sy_s - 0.028, sz_s + 0.022)),
            Vector((sx_s + 0.006 * side, sy_s - 0.004, sz_s + 0.036)),
            Vector((sx_s + 0.004 * side, sy_s + 0.026, sz_s + 0.012)),
            Vector((sx_s - 0.002 * side, sy_s + 0.016, sz_s - 0.028)),
            Vector((sx_s - 0.004 * side, sy_s - 0.022, sz_s - 0.018)),
        ]
        _add_flush_spot(body, leg_spot, Vector((-0.020 * side, 0.0, 0.0)), "spot")

    core.finalize(body, mat_pal, col, seed=22, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.08, 0.25), (0.0, 0.08, 0.40)),
        ("Body", "Root", (0.0, 0.08, 0.32), (0.0, -0.13, 0.36)),
        ("Head", "Body", (0.0, -0.16, 0.34), (0.0, -0.255, 0.50)),
        ("Bulb", "Body", (0.0, 0.12, 0.39), (0.0, 0.28, 0.82)),
        ("Vine.L", "Bulb", (0.185, 0.08, 0.40), (0.192, 0.20, 0.53)),
        ("Vine.R", "Bulb", (-0.185, 0.08, 0.40), (-0.192, 0.20, 0.53)),
        ("LegFL", "Root", (0.218, -0.13, 0.24), (0.236, -0.13, 0.02)),
        ("LegFR", "Root", (-0.218, -0.13, 0.24), (-0.236, -0.13, 0.02)),
        ("LegBL", "Root", (0.226, 0.24, 0.25), (0.244, 0.24, 0.02)),
        ("LegBR", "Root", (-0.226, 0.24, 0.25), (-0.244, 0.24, 0.02)),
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
        "aqua_hi": "#82cff4",
        "aqua_dk": "#3286bc",
        "shell": "#8f4924",
        "shell_hi": "#b56235",
        "shell_dk": "#683114",
        "rim": "#f4efe6",
        "plastron": "#f4e2a8",
        "plastron_dk": "#d4ba78",
        "foam": "#ffffff",
        "splash": "#dbf3ff",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Aquajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Aquajoe_Face")

    head_c = (0.0, -0.052, 0.686)
    head_rad = (0.172, 0.166, 0.152)

    def _build_squirtle_shell(part: core.Part):
        """Build a faceted mahogany-brown carapace dome + smooth continuous white rim torus."""
        shell_c = Vector((0.0, 0.038, 0.392))
        tilt = Euler((math.radians(-5.0), 0.0, 0.0), "XYZ").to_matrix()
        rx, rz, depth = 0.250, 0.244, 0.254
        n_seg = 16

        # 1) Domed faceted mahogany-brown back shell (embedded front collar into torso)
        dome_levels = [
            (0.84, -0.030),  # tucked inside torso behind rim
            (1.00, 0.018),
            (0.92, 0.092),
            (0.76, 0.168),
            (0.52, 0.224),
            (0.24, 0.252),
        ]
        dome_rings = []
        for sc, dy in dome_levels:
            ring = []
            for i in range(n_seg):
                a = 2.0 * math.pi * i / n_seg
                ring.append(shell_c + tilt @ Vector((rx * sc * math.cos(a), dy, rz * sc * math.sin(a))))
            dome_rings.append(ring)

        def _carapace_pal(k: int, i: int) -> str:
            if k == 0:
                return "shell_dk"
            if k in (1, 2):
                return "shell_hi" if i % 2 == 0 else "shell"
            return "shell_hi" if (k + i) % 2 == 0 else "shell"

        vr_dome = part.loft(dome_rings, _carapace_pal, closed=True)
        part.fan(vr_dome[-1], shell_c + tilt @ Vector((0.0, depth, 0.0)), "shell_hi")

        # 2) Flush sculpted central hexagonal scute facets along the dome (extruded inward)
        scute_specs = [
            ((0.0, 0.232, 0.512), 0.068, 0.056, (-0.42, 0.0, 0.0), "shell_hi"),
            ((0.0, 0.284, 0.394), 0.084, 0.070, (0.0, 0.0, 0.0), "shell_hi"),
            ((0.0, 0.238, 0.274), 0.068, 0.056, (0.42, 0.0, 0.0), "shell_hi"),
        ]
        for c_pt, srx, srz, rot_e, pk in scute_specs:
            c_vec = Vector(c_pt)
            rot_m = Euler(rot_e, "XYZ").to_matrix()
            hex_outer = [
                c_vec + rot_m @ Vector((srx * math.cos(a), 0.0, srz * math.sin(a)))
                for a in (math.pi / 6 + k * math.pi / 3 for k in range(6))
            ]
            part.bevel_plate(hex_outer, rot_m @ Vector((0.0, -0.016, 0.0)), pk, "shell_dk", "shell", bevel=0.0)

        # 3) Smooth continuous white/cream shell rim torus bridging carapace & sky-blue torso
        rim_c = Vector((0.0, 0.024, 0.392))
        rim_rx, rim_rz = 0.246, 0.240
        tube_r = 0.024
        n_cross = 8
        rim_rings = []
        for i in range(n_seg):
            a = 2.0 * math.pi * i / n_seg
            p_local = Vector((rim_rx * math.cos(a), 0.0, rim_rz * math.sin(a)))
            out_local = Vector((math.cos(a) / rim_rx, 0.0, math.sin(a) / rim_rz)).normalized()
            y_local = Vector((0.0, 1.0, 0.0))
            p_world = rim_c + tilt @ p_local
            u_w = (tilt @ out_local).normalized()
            v_w = (tilt @ y_local).normalized()
            rim_rings.append(core.axis_ring(p_world, u_w, v_w, tube_r * 0.90, tube_r * 1.12, n_cross))
        # Close loop along rim perimeter
        vr_rim = [[part.vert(p) for p in r] for r in rim_rings]
        for i in range(n_seg):
            ni = (i + 1) % n_seg
            ra, rb = vr_rim[i], vr_rim[ni]
            for j in range(n_cross):
                nj = (j + 1) % n_cross
                part.face((ra[j], rb[j], rb[nj], ra[nj]), "rim")

    body = core.Part("Aquajoe_Body")
    # Cute compact rounded sky-blue dome head cleanly framing Joe's face
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Aquajoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="aqua",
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
        seed=3,
        uv_fn=uv_fn,
        jitter=0.015,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # Plump baby-turtle cheeks & rounded lower jaw strictly below Joe's chin
    body.tag = "head"
    body.sphere((0.0, -0.094, 0.598), 0.092, 0.074, 0.044, "aqua", segs=10, rings=5)
    for side in (1, -1):
        body.sphere((0.096 * side, -0.072, 0.638), 0.058, 0.062, 0.048, "aqua", segs=10, rings=6)

    # Smooth curved neck collar sealing turtle head cleanly into plastron & shell rim
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.54, -0.020, 0.132, 0.118, 0.132),
            (0.59, -0.032, 0.120, 0.106, 0.122),
            (0.64, -0.044, 0.108, 0.096, 0.112),
        ],
        pf=0.92,
        pb=0.98,
    )
    neck_front = core.ring_front_set(18, 2)
    neck_back = core.ring_back_set(18, 3)
    body.loft(
        [neck_sec.ring(z, 18) for z in neck_sec.z],
        lambda _k, i: "aqua" if i in neck_front else ("aqua_dk" if i in neck_back else "aqua"),
        closed=True,
        cap_start="aqua",
        cap_end="aqua",
    )

    # Compact rounded torso with flush segmented pale-yellow plastron (100% L/R symmetric)
    plas_sec = core.Sec(
        [
            (0.18, -0.018, 0.148, 0.136, 0.124),
            (0.24, -0.028, 0.188, 0.174, 0.146),
            (0.30, -0.036, 0.204, 0.188, 0.156),
            (0.36, -0.038, 0.208, 0.192, 0.158),
            (0.41, -0.038, 0.204, 0.186, 0.154),
            (0.46, -0.034, 0.192, 0.176, 0.148),
            (0.51, -0.028, 0.168, 0.154, 0.136),
            (0.55, -0.024, 0.144, 0.132, 0.126),
            (0.58, -0.022, 0.128, 0.118, 0.118),
        ],
        pf=0.92,
        pb=0.96,
    )
    t_segs = 22
    plas_wide = core.ring_front_set(t_segs, 4)
    plas_mid = core.ring_front_set(t_segs, 3)
    plas_tip = core.ring_front_set(t_segs, 2)
    plas_back = core.ring_back_set(t_segs, 4)

    def aqua_torso_pal(k: int, i: int) -> str:
        # Smooth flush oval pale-yellow plastron with clean horizontal segment crease bands
        if k == 0 and i in plas_tip:
            return "plastron_dk"
        if k in (1, 3, 5):
            if i in (plas_wide if k in (1, 3) else plas_mid):
                return "plastron_dk"
        if k in (2, 4):
            if i in plas_wide:
                return "plastron"
        if k == 6 and i in plas_mid:
            return "plastron"
        if k == 7 and i in plas_tip:
            return "plastron_dk"
        return "aqua_dk" if i in plas_back else "aqua"

    body.loft(
        [plas_sec.ring(z, t_segs) for z in plas_sec.z],
        aqua_torso_pal,
        closed=True,
        cap_start="aqua_dk",
        cap_end="aqua",
    )

    # Domed rich mahogany-brown faceted back shell + clean sculpted white rim
    _build_squirtle_shell(body)

    # Expressive 3-fingered sky-blue arms seated cleanly in shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.146 * side, -0.018, 0.496), 0.074, 0.072, 0.068, "aqua", segs=10, rings=6)
        body.tag = tag
        body.limb(
            [
                ((0.118 * side, -0.018, 0.496), 0.068, 0.064),
                ((0.194 * side, -0.056, 0.448), 0.062, 0.056),
                ((0.236 * side, -0.106, 0.412), 0.052, 0.046),
                ((0.208 * side, -0.178, 0.396), 0.042, 0.036),
            ],
            "aqua",
            segs=10,
            cap_start="aqua",
            cap_end="aqua_hi",
            smooth_path=True,
        )
        w_pos = Vector((0.208 * side, -0.178, 0.396))
        fwd_h = Vector((-0.26 * side, -0.92, -0.18)).normalized()
        up_h = Vector((0.10 * side, -0.18, 0.97)).normalized()
        side_h = Vector((0.94 * side, -0.26 * side, 0.0)).normalized()
        body.sculpted_claw_hand(
            wrist=w_pos,
            forward=fwd_h,
            up=up_h,
            side=side_h,
            radius=0.034,
            pal_hand="aqua_hi",
            pal_claw="aqua_hi",
            fingers=3,
        )

    # Planted 3-toed legs seated cleanly under lower hips and grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.116 * side, -0.008, 0.242), 0.090, 0.094, 0.088, "aqua_dk", segs=10, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.098 * side, -0.010, 0.240), 0.088, 0.090),
                ((0.138 * side, -0.044, 0.140), 0.072, 0.076),
                ((0.138 * side, 0.004, 0.080), 0.062, 0.068),
                ((0.138 * side, -0.018, 0.034), 0.060, 0.068),
            ],
            lambda k, _i: "aqua" if k <= 4 else "aqua_dk",
            segs=10,
            cap_start="aqua_dk",
            cap_end="aqua",
            smooth_path=True,
        )
        _add_arched_paw(
            body,
            0.138 * side,
            -0.056,
            0.0,
            0.130,
            0.166,
            0.064,
            "aqua",
            "claw",
            claw_count=3,
            claw_len=0.036,
            claw_r=0.013,
            toe_pal="aqua_hi",
        )

    # Big iconic fluffy curled sky-blue squirrel-wave tail sweeping prominently upward behind shell
    body.tag = "tail"
    body.limb(
        [
            ((0.0, 0.09, 0.21), 0.086, 0.084),
            ((0.0, 0.25, 0.19), 0.116, 0.114),
            ((0.0, 0.44, 0.27), 0.138, 0.134),
            ((0.0, 0.56, 0.44), 0.136, 0.130),
            ((0.0, 0.49, 0.60), 0.112, 0.106),
            ((0.0, 0.34, 0.61), 0.084, 0.080),
            ((0.0, 0.27, 0.50), 0.056, 0.054),
            ((0.0, 0.33, 0.41), 0.034, 0.032),
            ((0.0, 0.39, 0.45), 0.018, 0.018),
        ],
        lambda k, i: "foam" if (k >= 17 and i in (2, 3, 4)) else ("splash" if (k >= 11 and i in (2, 3, 4)) else ("aqua_dk" if i in (8, 9, 10) else ("aqua_hi" if i in (2, 3, 4) else "aqua"))),
        segs=12,
        cap_start="aqua_dk",
        cap_end="splash",
        up_hint=Vector((1.0, 0.0, 0.0)),
        smooth_path=True,
    )

    core.finalize(body, mat_pal, col, seed=33, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.24), (0.0, 0.0, 0.40)),
        ("Body", "Root", (0.0, 0.0, 0.40), (0.0, -0.02, 0.58)),
        ("Head", "Body", (0.0, -0.035, 0.59), (0.0, -0.052, 0.84)),
        ("Tail", "Body", (0.0, 0.12, 0.22), (0.0, 0.46, 0.42)),
        ("Arm.L", "Body", (0.165, -0.02, 0.496), (0.208, -0.178, 0.396)),
        ("Arm.R", "Body", (-0.165, -0.02, 0.496), (-0.208, -0.178, 0.396)),
        ("Leg.L", "Root", (0.12, -0.01, 0.24), (0.138, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.12, -0.01, 0.24), (-0.138, -0.04, 0.02)),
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
                "Tail": [((0, 0, 1), 18 * s), ((1, 0, 0), 7 * c)],
                "Arm.L": [((0, 1, 0), 15 * s)],
                "Arm.R": [((0, 1, 0), -15 * s)],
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
        target_z=0.47,
        ortho_scale=1.20,
        face_target=(head_c[0], head_c[1] - head_rad[1], head_c[2]),
    )


# ======================================================================================
# 4. VOLTAJOE (Electric) — ~0.86 m thunder rodent with lightning tail & red cheeks
# ======================================================================================
def build_voltajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "yellow": "#f6c927",
        "yellow_hi": "#ffe35c",
        "yellow_dk": "#d89e14",
        "cream": "#fff1ba",
        "cheek": "#e02b24",
        "brown": "#6c3f1d",
        "tip": "#1c1a1e",
        "bolt_glow": "#fff078",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "tail", "bolt_fx", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Voltajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Voltajoe_Face")

    head_c = (0.0, -0.044, 0.620)
    head_rad = (0.186, 0.166, 0.150)

    def _add_five_finger_paw(part: core.Part, wrist: Vector, side: int):
        """Cute forward-held Pikachu paw with plump rounded palm and 5 distinct rounded yellow fingers."""
        palm_c = wrist + Vector((-0.008 * side, -0.018, -0.004))
        part.sphere(palm_c, 0.030, 0.032, 0.026, "yellow_hi", segs=8, rings=5)
        for fi in range(5):
            frac = (fi - 2.0) / 2.0  # -1.0 .. +1.0
            f_dir = Vector(((-0.24 + frac * 0.48) * side, -0.86, -0.08 + (1.0 - abs(frac)) * 0.22)).normalized()
            f_base = palm_c + f_dir * 0.018 + Vector((frac * 0.015 * side, 0.0, -abs(frac) * 0.004))
            f_tip = f_base + f_dir * (0.022 if fi in (1, 2, 3) else 0.017)
            part.limb(
                [(f_base, 0.009, 0.009), (f_tip, 0.005, 0.005)],
                "yellow_hi",
                segs=6,
                cap_start="yellow_hi",
                cap_end="yellow_hi",
            )

    def _add_rodent_foot(part: core.Part, x_c: float, y_c: float, side: int):
        """Forward-pointing 3-toed Pikachu rodent foot grounded cleanly at Z=0."""
        rx, ry, h = 0.048, 0.090, 0.050
        r0 = core.ellipse_ring(x_c, y_c, 0.0, rx * 0.88, ry * 0.92, 10)
        r1 = core.ellipse_ring(x_c, y_c - 0.004, h * 0.42, rx * 1.02, ry * 1.02, 10)
        r2 = core.ellipse_ring(x_c, y_c + 0.006, h * 0.82, rx * 0.82, ry * 0.78, 10)
        r3 = core.ellipse_ring(x_c, y_c + 0.018, h, rx * 0.56, ry * 0.50, 10)
        part.loft([r0, r1, r2, r3], "yellow", closed=True, cap_start="yellow", cap_end="yellow")
        for ti in (-1, 0, 1):
            dx = ti * 0.025 * side
            ty = y_c - ry * 0.80 + abs(ti) * 0.014
            t_base = Vector((x_c + dx * 0.75, ty + 0.012, 0.018))
            t_tip = Vector((x_c + dx * 1.10, ty - 0.032, 0.012))
            part.limb(
                [(t_base, 0.015, 0.014), ((t_base + t_tip) * 0.5, 0.013, 0.012), (t_tip, 0.006, 0.006)],
                "yellow_hi",
                segs=6,
                cap_start="yellow",
                cap_end="yellow_hi",
            )

    def _add_sharp_bolt_seg(part: core.Part, a: Vector, b: Vector, w_a: float, w_b: float, thick: float, pal_face: str, pal_edge: str):
        """Sharp flat-sided beveled zigzag lightning segment with chamfered crisp facets."""
        tan = b - a
        tan_n = tan.normalized() if tan.length > 1e-6 else Vector((0, 0, 1))
        # Keep flat face normal pointing roughly forward/sideways (-Y, +X)
        flat_n = Vector((0.35, -0.94, 0.0)).normalized()
        u = flat_n.cross(tan_n).normalized()
        v = tan_n.cross(u).normalized()
        ext = tan_n * (thick * 0.35)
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
            return [part.vert(p) for p in pts_r]

        ra = _ring(va, w_a, thick)
        rb = _ring(vb, w_b, thick)
        part.face(ra[::-1], pal_face)
        part.face(rb, pal_face)
        for idx in range(6):
            nxt = (idx + 1) % 6
            pk = pal_edge if idx in (0, 2, 3, 5) else pal_face
            part.face((ra[idx], ra[nxt], rb[nxt], rb[idx]), pk)

    body = core.Part("Voltajoe_Body")
    # Rounded chubby-cheeked Pikachu cranium + cleanly framed flush Joe face
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Voltajoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="yellow",
        pal_rim=None,
        face_scale=(0.74, 0.70),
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
        seed=4,
        uv_fn=uv_fn,
        jitter=0.015,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # Smooth chubby Pikachu cheeks + soft mouse chin + bold glossy crimson-red cheek pouches
    body.tag = "head"
    body.sphere((0.0, -0.082, 0.526), 0.114, 0.088, 0.044, "yellow", segs=12, rings=6)
    for side in (1, -1):
        body.sphere((0.118 * side, -0.064, 0.576), 0.072, 0.072, 0.056, "yellow", segs=10, rings=6)
        prev_mk = body.mat_kind
        body.mat_kind = "gloss"
        body.sphere((0.132 * side, -0.132, 0.576), 0.046, 0.038, 0.045, "cheek", segs=10, rings=6)
        body.mat_kind = prev_mk

    # Slender long yellow ears with crisp jet-black tips deeply seated into skull sockets (base_out = 0.0)
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        # Root starts deep inside skull (r^2 ~ 0.53 << 1.0) so zero earmuff bulge & base_out = 0.0
        body.limb(
            [
                ((0.088 * side, -0.004, 0.695), 0.036, 0.024),
                ((0.132 * side, 0.008, 0.764), 0.048, 0.028),
                ((0.194 * side, 0.024, 0.844), 0.052, 0.028),
                ((0.256 * side, 0.042, 0.918), 0.046, 0.024),
                ((0.296 * side, 0.056, 0.964), 0.036, 0.019),
            ],
            "yellow",
            segs=10,
            cap_start="yellow_dk",
            cap_end="yellow",
            up_hint=Vector((0.0, -1.0, 0.0)),
        )
        body.limb(
            [
                ((0.296 * side, 0.056, 0.964), 0.036, 0.019),
                ((0.338 * side, 0.072, 1.016), 0.021, 0.012),
                ((0.376 * side, 0.088, 1.064), 0.003, 0.002),
            ],
            "tip",
            segs=10,
            cap_start="tip",
            cap_end="tip",
            up_hint=Vector((0.0, -1.0, 0.0)),
        )

    # Smooth anatomical neck collar sealing mouse cranium seamlessly into plush pear body
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.49, -0.016, 0.132, 0.118, 0.128),
            (0.53, -0.026, 0.118, 0.106, 0.116),
            (0.57, -0.036, 0.108, 0.096, 0.108),
        ],
        pf=0.92,
        pb=0.98,
    )
    n_front = core.ring_front_set(18, 2)
    body.loft(
        [neck_sec.ring(z, 18) for z in neck_sec.z],
        lambda _k, i: "yellow_hi" if i in n_front else "yellow",
        closed=True,
        cap_start="yellow",
        cap_end="yellow",
    )

    # Adorable plump pear-shaped vibrant-yellow Pikachu torso (20-seg smooth facets)
    torso_sec = core.Sec(
        [
            (0.13, 0.024, 0.182, 0.170, 0.182),
            (0.19, 0.020, 0.234, 0.214, 0.226),
            (0.26, 0.016, 0.244, 0.222, 0.234),
            (0.33, 0.012, 0.224, 0.202, 0.216),
            (0.40, 0.004, 0.188, 0.168, 0.182),
            (0.47, -0.006, 0.148, 0.132, 0.144),
            (0.52, -0.016, 0.118, 0.104, 0.118),
        ],
        pf=0.92,
        pb=0.98,
    )
    t_segs = 20
    t_front = core.ring_front_set(t_segs, 3)
    t_back = core.ring_back_set(t_segs, 3)
    body.loft(
        [torso_sec.ring(z, t_segs) for z in torso_sec.z],
        lambda k, i: "yellow_hi" if (k >= 1 and i in t_front) else ("yellow_dk" if i in t_back else "yellow"),
        closed=True,
        cap_start="yellow_dk",
        cap_end="yellow",
    )

    # Two crisp rich-brown dorsal stripes seated flush across the lower back
    for z0, z1, span_deg in ((0.236, 0.292, 48), (0.338, 0.392, 42)):
        fracs = (-1.0, -0.75, -0.5, -0.25, 0.0, 0.25, 0.5, 0.75, 1.0)
        a_pts = [math.pi * 0.5 + math.radians(span_deg * f) for f in fracs]
        pts_st = []
        for f, a in zip(fracs, a_pts):
            taper = 1.0 - abs(f) ** 2
            zz = (z0 + z1) * 0.5 - (z1 - z0) * 0.5 * (0.48 + 0.52 * taper)
            pts_st.append(torso_sec.pt(a, zz, grow=0.005))
        for f, a in zip(reversed(fracs), reversed(a_pts)):
            taper = 1.0 - abs(f) ** 2
            zz = (z0 + z1) * 0.5 + (z1 - z0) * 0.5 * (0.48 + 0.52 * taper)
            pts_st.append(torso_sec.pt(a, zz, grow=0.005))
        body.bevel_plate(
            pts_st,
            lambda p: Vector((-p.x * 0.06, -(p.y + 0.01) * 0.06, 0.0)),
            "brown",
            "brown",
            "brown",
            bevel=0.0,
        )

    # Cute forward-held 5-fingered yellow paws curving seamlessly from pear shoulders
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.122 * side, -0.020, 0.422), 0.056, 0.056, 0.054, "yellow", segs=10, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.106 * side, -0.020, 0.422), 0.054, 0.052),
                ((0.172 * side, -0.068, 0.376), 0.046, 0.044),
                ((0.152 * side, -0.146, 0.348), 0.038, 0.036),
                ((0.114 * side, -0.188, 0.342), 0.028, 0.026),
            ],
            "yellow",
            segs=10,
            cap_start="yellow",
            cap_end="yellow_hi",
            smooth_path=True,
        )
        _add_five_finger_paw(body, Vector((0.114 * side, -0.188, 0.342)), side)

    # Sturdy hind haunches + forward-pointing 3-toed yellow feet grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.124 * side, 0.010, 0.215), 0.100, 0.108, 0.096, "yellow", segs=10, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.102 * side, 0.010, 0.212), 0.092, 0.098),
                ((0.132 * side, -0.036, 0.120), 0.068, 0.074),
                ((0.130 * side, 0.008, 0.066), 0.050, 0.056),
                ((0.130 * side, -0.010, 0.030), 0.046, 0.052),
            ],
            lambda k, _i: "yellow" if k <= 3 else "yellow_dk",
            segs=10,
            cap_start="yellow",
            cap_end="yellow",
            smooth_path=True,
        )
        _add_rodent_foot(body, 0.130 * side, -0.064, side)

    # Sharp beveled golden-yellow zigzag lightning-bolt tail with dark-brown base solidly seated in rump
    body.tag = "tail"
    _add_sharp_bolt_seg(body, Vector((0.0, 0.085, 0.222)), Vector((0.0, 0.195, 0.252)), 0.042, 0.048, 0.036, "brown", "brown")
    _add_sharp_bolt_seg(body, Vector((0.0, 0.195, 0.252)), Vector((0.076, 0.272, 0.308)), 0.048, 0.058, 0.036, "brown", "brown")
    body.tag = "bolt_fx"
    _add_sharp_bolt_seg(body, Vector((0.076, 0.272, 0.308)), Vector((0.022, 0.232, 0.386)), 0.056, 0.074, 0.036, "yellow", "yellow_hi")
    _add_sharp_bolt_seg(body, Vector((0.022, 0.232, 0.382)), Vector((0.140, 0.322, 0.478)), 0.074, 0.098, 0.036, "yellow", "yellow_hi")
    _add_sharp_bolt_seg(body, Vector((0.140, 0.322, 0.478)), Vector((0.082, 0.264, 0.556)), 0.096, 0.118, 0.036, "yellow", "bolt_glow")

    # Iconic sharp beveled lightning paddle tip sweeping upward-and-outward
    paddle_n = Vector((0.46, -0.89, 0.0)).normalized()
    paddle_pts = [
        Vector((0.058, 0.244, 0.542)),
        Vector((0.132, 0.304, 0.520)),
        Vector((0.365, 0.512, 0.858)),
        Vector((0.184, 0.354, 0.818)),
    ]
    prev_mk = body.mat_kind
    body.mat_kind = "gloss"
    body.bevel_plate(paddle_pts, paddle_n * 0.034, "yellow_hi", "yellow", "bolt_glow", bevel=0.30)
    body.mat_kind = prev_mk

    core.finalize(body, mat_pal, col, seed=44, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.22), (0.0, 0.0, 0.37)),
        ("Body", "Root", (0.0, 0.0, 0.37), (0.0, -0.02, 0.52)),
        ("Head", "Body", (0.0, -0.03, 0.52), (0.0, -0.042, 0.76)),
        ("Ear.L", "Head", (0.098, 0.002, 0.720), (0.315, 0.085, 1.050)),
        ("Ear.R", "Head", (-0.098, 0.002, 0.720), (-0.315, 0.085, 1.050)),
        ("Tail", "Body", (0.0, 0.14, 0.22), (0.076, 0.272, 0.302)),
        ("BoltFx", "Tail", (0.076, 0.272, 0.302), (0.280, 0.430, 0.820)),
        ("Arm.L", "Body", (0.144, -0.022, 0.432), (0.120, -0.186, 0.342)),
        ("Arm.R", "Body", (-0.144, -0.022, 0.432), (-0.120, -0.186, 0.342)),
        ("Leg.L", "Root", (0.108, 0.0, 0.18), (0.130, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.108, 0.0, 0.18), (-0.130, -0.04, 0.02)),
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
                "Arm.L": [((1, 0, 0), 6 * s)],
                "Arm.R": [((1, 0, 0), -6 * s)],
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
                "Arm.L": [((1, 0, 0), -34 * p)],
                "Arm.R": [((1, 0, 0), -34 * p)],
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
        ortho_scale=1.22,
        face_target=(head_c[0], head_c[1] - head_rad[1], head_c[2]),
    )


# ======================================================================================
# 5. BOULDAJOE (Rock) — ~0.74 m chiseled warm-granite Geodude boulder with huge flexing rock arms
# ======================================================================================
def build_bouldajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "stone": "#aba08f",
        "stone_hi": "#c8beac",
        "stone_dk": "#847a6b",
        "stone_deep": "#696054",
        "granite_ridge": "#b9af9d",
        "fissure": "#4c453c",
        "quartz": "#dcd4c4",
    }
    tags = ["root", "body", "head", "arm_l", "arm_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Bouldajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Bouldajoe_Face")

    rock = core.Part("Bouldajoe_Rock")
    rock.tag = "body"
    boulder_c = (0.0, 0.02, 0.42)
    boulder_r = (0.312, 0.272, 0.292)
    head_c = (0.0, boulder_c[1] - boulder_r[1], boulder_c[2])

    # Embed Joe's face FLUSH directly into Geodude's chiseled polygonal granite boulder
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Bouldajoe_Face",
        center=boulder_c,
        radius_xyz=boulder_r,
        face_scale=(0.74, 0.70),
        bone_tag="body",
        rim_part=None,
        rim_pal=None,
        protrude=0.015,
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

    # Compact, rugged 14-seg polygonal warm-granite boulder torso with crisp chiseled facets
    boulder_sec = core.Sec(
        [
            (0.12, 0.02, 0.165, 0.155, 0.155),
            (0.19, 0.02, 0.255, 0.220, 0.225),
            (0.28, 0.02, 0.305, 0.250, 0.255),
            (0.42, 0.02, 0.316, 0.272, 0.276),
            (0.55, 0.02, 0.278, 0.244, 0.248),
            (0.64, 0.03, 0.205, 0.178, 0.190),
            (0.71, 0.03, 0.115, 0.100, 0.110),
        ],
        pf=1.0,
        pb=0.90,
    )
    rings = []
    b_segs = 14
    for k, z in enumerate(boulder_sec.z):
        ring = boulder_sec.ring(z, b_segs)
        lumpy = []
        for i, p in enumerate(ring):
            # Keep Joe face front window smooth and clean (zero clipping!)
            if p.y < -0.06 and abs(p.x) < 0.24 and 0.24 < z < 0.57:
                lumpy.append(p)
                continue
            ang = -math.pi / 2 + 2.0 * math.pi * i / b_segs
            sym = abs(math.cos(ang))
            bump = (
                1.0
                + 0.095 * math.cos(sym * 5.0 + k * 1.4)
                + 0.048 * math.sin(sym * 8.0 - k * 1.1)
                + (0.040 if (k % 2 == 0 and sym > 0.35) else -0.020)
            )
            dz = 0.016 * math.cos(sym * 4.5 + k * 1.2)
            lumpy.append(Vector((p.x * bump, 0.02 + (p.y - 0.02) * bump, p.z + dz)))
        rings.append(lumpy)

    rock.loft(
        rings,
        lambda k, i: ("stone_hi" if (k + i) % 3 == 0 else ("stone_dk" if (k + i) % 3 == 1 else "stone")) if k >= 1 else "stone_dk",
        cap_start="stone_deep",
        cap_end="granite_ridge",
    )

    # Angular chiseled rocky V-brow ridges, cheek planes & layered granite slabs framing Joe's face cleanly
    rock.tag = "body"
    glab_pts = [
        Vector((-0.026, -0.242, 0.538)),
        Vector((0.0, -0.252, 0.526)),
        Vector((0.026, -0.242, 0.538)),
        Vector((0.022, -0.212, 0.592)),
        Vector((-0.022, -0.212, 0.592)),
    ]
    rock.bevel_plate(glab_pts, Vector((0.0, 0.052, 0.014)), "granite_ridge", "stone_dk", "stone_hi", bevel=0.26)
    for side in (1, -1):
        brow_pts = [
            Vector((0.000 * side, -0.248, 0.526)),
            Vector((0.116 * side, -0.214, 0.576)),
            Vector((0.204 * side, -0.138, 0.582)),
            Vector((0.192 * side, -0.095, 0.636)),
            Vector((0.104 * side, -0.160, 0.636)),
            Vector((0.000 * side, -0.210, 0.580)),
        ]
        rock.bevel_plate(
            brow_pts,
            Vector((0.012 * side, 0.050, 0.016)),
            "granite_ridge",
            "stone_dk",
            "stone_hi",
            bevel=0.26,
        )
        # Cleaved craggy cheek/jaw granite plates framing the lower sides of Joe's face
        cheek_pts = [
            Vector((0.170 * side, -0.192, 0.448)),
            Vector((0.248 * side, -0.130, 0.444)),
            Vector((0.252 * side, -0.116, 0.340)),
            Vector((0.178 * side, -0.184, 0.330)),
        ]
        rock.bevel_plate(
            cheek_pts,
            Vector((-0.024 * side, 0.044, 0.0)),
            "stone_hi",
            "stone_dk",
            "stone",
            bevel=0.28,
        )

    # Polygonal granite dome & lower-flank facets breaking up the boulder silhouette
    for pos, rx, ry, rz, pk in (
        ((0.0, 0.02, 0.662), 0.190, 0.165, 0.078, "stone_hi"),
        ((0.125, 0.00, 0.625), 0.148, 0.135, 0.072, "granite_ridge"),
        ((-0.125, 0.00, 0.625), 0.148, 0.135, 0.072, "stone_hi"),
        ((0.205, -0.04, 0.285), 0.105, 0.098, 0.092, "stone_dk"),
        ((-0.205, -0.04, 0.285), 0.105, 0.098, 0.092, "granite_ridge"),
    ):
        rock.octa(pos, rx, ry, rz, pk)

    # Solidly anchored boulder shoulder mounds bridging torso into huge muscular flexing arms
    for side in (1, -1):
        rock.sphere((0.245 * side, 0.01, 0.415), 0.130, 0.124, 0.124, "stone", segs=9, rings=5)
        rock.octa((0.262 * side, 0.015, 0.442), 0.114, 0.106, 0.106, "granite_ridge")
        sh_pts = [
            Vector((0.215 * side, -0.068, 0.465)),
            Vector((0.278 * side, -0.046, 0.498)),
            Vector((0.290 * side, 0.064, 0.484)),
            Vector((0.228 * side, 0.084, 0.422)),
        ]
        rock.bevel_plate(sh_pts, Vector((-0.032 * side, 0.0, -0.018)), "stone_hi", "stone_dk", "stone", bevel=0.28)

    # Stratified granite back/flank rock ridges & mineral fissures
    for pos, rx, ry, rz, pk in (
        ((0.0, 0.23, 0.43), 0.185, 0.125, 0.165, "stone_dk"),
        ((0.185, 0.17, 0.37), 0.115, 0.120, 0.120, "granite_ridge"),
        ((-0.185, 0.17, 0.37), 0.115, 0.120, 0.120, "stone_dk"),
    ):
        rock.octa(pos, rx, ry, rz, pk)
    for f_pts in (
        [Vector((-0.16, 0.21, 0.50)), Vector((0.02, 0.27, 0.44)), Vector((0.17, 0.20, 0.38))],
        [Vector((-0.21, 0.12, 0.33)), Vector((-0.04, 0.25, 0.28)), Vector((0.13, 0.23, 0.24))],
    ):
        rock.limb([(p, 0.012, 0.010) for p in f_pts], "fissure", segs=5, cap_start="fissure", cap_end="fissure", smooth_path=False)

    core.finalize(rock, mat_pal, col, seed=55, jitter=0.040, shade_min=0.72)

    # 2) Two HUGE powerful muscular segmented faceted granite arms flexing dynamically forward!
    arms = core.Part("Bouldajoe_Arms")
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        arms.tag = tag
        # Broad chiseled rock deltoid cap seating deeply into torso shoulder socket
        arms.sphere((0.268 * side, 0.008, 0.415), 0.136, 0.130, 0.132, "stone", segs=10, rings=6)
        arms.octa((0.295 * side, 0.005, 0.438), 0.122, 0.114, 0.118, "granite_ridge")

        # Chunky angular faceted granite bicep sweeping outward, forward & downward to strong elbow
        arms.limb(
            [
                ((0.272 * side, 0.008, 0.415), 0.104, 0.104),
                ((0.365 * side, -0.028, 0.362), 0.138, 0.130),
                ((0.438 * side, -0.062, 0.312), 0.154, 0.140),
                ((0.495 * side, -0.095, 0.268), 0.114, 0.110),
            ],
            lambda k, i: "granite_ridge" if (k in (1, 2) and i in (1, 2, 3)) else ("stone_dk" if i in (5, 6, 7) else "stone"),
            segs=9,
            cap_start="stone_dk",
            cap_end="stone_hi",
        )
        # Sculpted faceted bicep peak & angular elbow rock spur
        arms.octa((0.415 * side, -0.055, 0.375), 0.112, 0.096, 0.092, "stone_hi")
        arms.octa((0.520 * side, -0.065, 0.238), 0.118, 0.112, 0.112, "stone_dk")

        # Massive thick faceted granite forearm flexing powerfully forward & upward!
        arms.limb(
            [
                ((0.495 * side, -0.098, 0.275), 0.106, 0.104),
                ((0.512 * side, -0.182, 0.322), 0.154, 0.140),
                ((0.498 * side, -0.265, 0.372), 0.148, 0.134),
                ((0.456 * side, -0.342, 0.418), 0.118, 0.112),
            ],
            lambda k, i: "stone_hi" if (k == 1 and i in (0, 1, 8)) else ("stone_dk" if i in (3, 4, 5) else "stone"),
            segs=9,
            cap_start="stone",
            cap_end="stone",
        )
        arms.octa((0.538 * side, -0.222, 0.340), 0.094, 0.102, 0.094, "granite_ridge")

        # Massive 5-knuckle clenched granite fist angled dynamically forward-inward
        fx, fy, fz = 0.432 * side, -0.376, 0.442
        fist_eul = (-0.18, 0.14 * side, 0.72 * side)
        fist_rot = Euler(fist_eul, "XYZ").to_matrix()
        arms.sphere((fx, fy, fz), 0.138, 0.124, 0.114, "stone", segs=10, rings=6)
        knuckle_bar = Vector((fx, fy, fz)) + fist_rot @ Vector((0.0, -0.044, 0.060))
        arms.sphere(knuckle_bar, 0.128, 0.084, 0.052, "granite_ridge", segs=9, rings=5)

        # 4 tightly-packed curled multi-joint faceted stone fingers with boulder knuckle bosses
        for i, (lat_off, len_mul) in enumerate(((-0.070, 0.98), (-0.024, 1.08), (0.024, 1.02), (0.070, 0.88))):
            f_pal = "stone_hi" if i in (0, 1) else ("stone" if i == 2 else "stone_dk")
            k_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-lat_off * side, -0.084, 0.056))
            f1_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-lat_off * side, -0.104, 0.002))
            f2_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-lat_off * side, -0.088, -0.050))
            arms.sphere(k_pos, 0.040, 0.040, 0.036, "granite_ridge", segs=7, rings=4)
            arms.limb([(k_pos, 0.033, 0.033), (f1_pos, 0.035 * len_mul, 0.033), (f2_pos, 0.028, 0.026)], f_pal, segs=7, cap_start=f_pal, cap_end="stone_dk")

        # Chunky opposable faceted stone thumb wrapping tightly across inner fist
        th0_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-0.104 * side, -0.016, 0.026))
        th1_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-0.100 * side, -0.056, 0.010))
        th2_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-0.054 * side, -0.104, -0.016))
        arms.limb([(th0_pos, 0.038, 0.036), (th1_pos, 0.042, 0.038), (th2_pos, 0.033, 0.030)], "granite_ridge", segs=7, cap_start="stone", cap_end="stone_hi")

    core.finalize(arms, mat_pal, col, seed=56, jitter=0.036, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.03, 0.28), (0.0, 0.03, 0.66)),
        ("Head", "Body", (0.0, -0.14, 0.34), (0.0, -0.14, 0.56)),
        ("Arm.L", "Body", (0.265, 0.01, 0.415), (0.432, -0.376, 0.442)),
        ("Arm.R", "Body", (-0.265, 0.01, 0.415), (-0.432, -0.376, 0.442)),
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
                "Body": [((0, 0, 1), 7 * c), ((1, 0, 0), 4.5 * s)],
                "Head": [((1, 0, 0), -5 * s), ((0, 0, 1), 7 * c)],
                "Arm.L": [((1, 0, 0), 18 * s), ((0, 1, 0), 10 * c), ((0, 0, 1), 6 * s2)],
                "Arm.R": [((1, 0, 0), -18 * s), ((0, 1, 0), -10 * c), ((0, 0, 1), -6 * s2)],
            },
            (0, 0, 0.058 * s + 0.058),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 12), ((0, 1, 0), 7 * s)],
                "Head": [((1, 0, 0), -5)],
                "Arm.L": [((1, 0, 0), -26 * s), ((0, 0, 1), 10 * c)],
                "Arm.R": [((1, 0, 0), 26 * s), ((0, 0, 1), -10 * c)],
            },
            (0, 0, 0.065 * abs(s) + 0.035),
        )

    def attack(t):
        # Coiled windup -> crushing double-boulder haymaker -> hover recovery
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -18 * w)],
                    "Head": [((1, 0, 0), 10 * w)],
                    "Arm.L": [((1, 0, 0), 30 * w), ((0, 1, 0), -26 * w)],
                    "Arm.R": [((1, 0, 0), 30 * w), ((0, 1, 0), 26 * w)],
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
                "Arm.L": [((1, 0, 0), 30 * blend - 82 * p), ((0, 1, 0), -26 * blend), ((0, 0, 1), 28 * p)],
                "Arm.R": [((1, 0, 0), 30 * blend - 82 * p), ((0, 1, 0), 26 * blend), ((0, 0, 1), -28 * p)],
            },
            (0, -0.24 * p + 0.09 * blend, 0.14 * p + 0.07 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -26 * p), ((0, 0, 1), 14 * sh)],
                "Head": [((1, 0, 0), -14 * p), ((0, 0, 1), -12 * sh)],
                "Arm.L": [((0, 1, 0), -34 * p), ((1, 0, 0), 18 * p)],
                "Arm.R": [((0, 1, 0), 34 * p), ((1, 0, 0), 18 * p)],
            },
            (0, 0.16 * p, 0.06 * p),
        )

    bake_and_finish(
        "bouldajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.9, walk), ("Attack", 0.95, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.42,
        ortho_scale=1.64,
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
        "brown": "#b37e4a",
        "brown_hi": "#c9945d",
        "choc": "#6b4728",
        "feather_band": "#8f5f36",
        "cream": "#f7eed6",
        "cream_sh": "#e2d3b3",
        "mask": "#1c1d24",
        "beak": "#e5ae52",
        "beak_dk": "#bd842d",
        "foot": "#dba56e",
        "talon_claw": "#3b2c22",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Aerojoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Aerojoe_Face")

    head_c = (0.0, -0.132, 0.628)
    head_rad = (0.174, 0.170, 0.156)

    body = core.Part("Aerojoe_Body")
    # Rounded avian head with flush Joe face (richer faceted cranium)
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Aerojoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="brown",
        pal_rim=None,
        face_scale=(0.82, 0.78),
        tag="head",
        segs=16,
        rings=9,
        protrude=0.007,
        mat_kind="body",
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=6,
        uv_fn=uv_fn,
        jitter=0.015,
        shade_min=0.84,
        base_override="#ffffff",
    )

    def _pidgey_beak_ridge(base: Vector, mid: Vector, tip: Vector, w_base: float, w_mid: float, h_base: float, pal_up: str, pal_lo: str):
        pts = core.catmull([base, mid, tip], samples=3)
        m = len(pts)
        rings = []
        for i, p in enumerate(pts):
            t = i / max(1, m - 1)
            w = max(0.004, (w_base * (1.0 - t) + w_mid * math.sin(math.pi * min(1.0, t * 0.9))) * (1.0 - 0.85 * (t ** 2.2)))
            h = max(0.004, h_base * (1.0 - 0.78 * (t ** 1.4)))
            hw, hh = w * 0.5, h * 0.5
            rings.append([
                p + Vector((hw, 0.0, 0.0)),
                p + Vector((hw * 0.35, 0.0, hh * 0.80)),
                p + Vector((0.0, 0.0, hh)),
                p + Vector((-hw * 0.35, 0.0, hh * 0.80)),
                p + Vector((-hw, 0.0, 0.0)),
                p + Vector((0.0, 0.0, -hh * 0.65)),
            ])
        vr = body.loft(rings, lambda _k, idx: pal_up if idx in (0, 1, 2, 3) else pal_lo, cap_start=pal_lo)
        tan_end = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], tip + tan_end * 0.010, pal_up)

    # Sleek golden-tan bird beak cleanly tucked below Joe's chin (zero face clipping)
    body.tag = "head"
    body.sphere((0.0, -0.180, 0.522), 0.104, 0.094, 0.048, "cream", segs=12, rings=6)
    prev_mk = body.mat_kind
    body.mat_kind = "gloss"
    _pidgey_beak_ridge(
        Vector((0.0, -0.228, 0.526)),
        Vector((0.0, -0.312, 0.518)),
        Vector((0.0, -0.366, 0.498)),
        0.078,
        0.062,
        0.056,
        "beak",
        "beak_dk",
    )
    _pidgey_beak_ridge(
        Vector((0.0, -0.228, 0.504)),
        Vector((0.0, -0.290, 0.498)),
        Vector((0.0, -0.335, 0.495)),
        0.058,
        0.044,
        0.030,
        "beak_dk",
        "beak_dk",
    )
    body.mat_kind = prev_mk

    # Plump cream cheek cushions & crisp black cheek-mask accents beside Joe's face
    for side in (1, -1):
        body.sphere((0.118 * side, -0.145, 0.556), 0.058, 0.056, 0.048, "cream", segs=10, rings=5)
        _add_rounded_feather(
            body,
            Vector((0.112 * side, -0.150, 0.562)),
            Vector((0.156 * side, -0.095, 0.586)),
            Vector((0.160 * side, -0.020, 0.610)),
            0.068,
            0.076,
            0.024,
            "cream",
            "cream_sh",
            up_hint=Vector((side, -0.2, 0.3)).normalized(),
        )
        # Sleek black Pidgey cheek-mask stripe hugging the temple/cheek beside Joe's face
        _add_curved_blade(
            body,
            Vector((0.118 * side, -0.242, 0.635)),
            Vector((0.168 * side, -0.155, 0.608)),
            Vector((0.158 * side, -0.042, 0.576)),
            0.052,
            0.062,
            0.022,
            "mask",
            "mask",
            up_hint=Vector((side * 0.80, -0.55, 0.22)).normalized(),
        )
        _add_curved_blade(
            body,
            Vector((0.118 * side, -0.218, 0.602)),
            Vector((0.164 * side, -0.128, 0.578)),
            Vector((0.150 * side, -0.032, 0.552)),
            0.038,
            0.044,
            0.018,
            "mask",
            "choc",
            up_hint=Vector((side * 0.80, -0.55, 0.18)).normalized(),
        )

    # Bold 3-plume swept cream-and-brown head crest deeply seated in skull
    for ox, oy, oz, mx, my, mz, tx, ty, tz, wb, wm, th, pk_top, pk_bot in (
        (0.0, -0.148, 0.725, 0.0, -0.055, 0.880, 0.0, 0.195, 0.922, 0.128, 0.148, 0.050, "cream", "brown"),
        (0.046, -0.142, 0.715, 0.072, -0.030, 0.840, 0.092, 0.155, 0.862, 0.096, 0.110, 0.038, "brown_hi", "choc"),
        (-0.046, -0.142, 0.715, -0.072, -0.030, 0.840, -0.092, 0.155, 0.862, 0.096, 0.110, 0.038, "brown_hi", "choc"),
        # Cream forehead cheek-crest base accents hugging crown seamlessly
        (0.030, -0.195, 0.722, 0.050, -0.115, 0.798, 0.062, 0.015, 0.822, 0.056, 0.064, 0.024, "cream", "cream_sh"),
        (-0.030, -0.195, 0.722, -0.050, -0.115, 0.798, -0.062, 0.015, 0.822, 0.056, 0.064, 0.024, "cream", "cream_sh"),
    ):
        _add_rounded_feather(
            body,
            Vector((ox, oy, oz)),
            Vector((mx, my, mz)),
            Vector((tx, ty, tz)),
            wb,
            wm,
            th,
            pk_top,
            pk_bot,
            up_hint=Vector((0, -1, 0)),
        )

    # Smooth feathered neck plumage collar sealing head cleanly into plump cream breast
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.45, -0.088, 0.188, 0.172, 0.180),
            (0.51, -0.104, 0.162, 0.148, 0.156),
            (0.57, -0.120, 0.136, 0.124, 0.134),
        ],
        pf=0.90,
        pb=1.0,
    )
    segs_n = 14
    body.loft(
        [neck_sec.ring(z, segs_n) for z in neck_sec.z],
        lambda _k, i: "cream" if i in core.ring_front_set(segs_n, 2) else "brown",
        closed=True,
        cap_start="brown",
        cap_end="brown",
    )

    # Plump proud songbird torso with smooth contoured flush cream breast/belly (strictly L/R symmetric)
    torso_sec = core.Sec(
        [
            (0.18, 0.158, 0.122, 0.122, 0.136),
            (0.22, 0.092, 0.198, 0.200, 0.200),
            (0.27, 0.028, 0.246, 0.248, 0.236),
            (0.33, -0.020, 0.260, 0.258, 0.242),
            (0.39, -0.054, 0.244, 0.240, 0.224),
            (0.45, -0.080, 0.208, 0.202, 0.192),
            (0.51, -0.102, 0.168, 0.158, 0.158),
        ],
        pf=0.90,
        pb=1.0,
    )
    segs_t = 18
    rings = [torso_sec.ring(z, segs_t) for z in torso_sec.z]
    front_3 = core.ring_front_set(segs_t, 3)
    front_2 = core.ring_front_set(segs_t, 2)
    back_2 = core.ring_back_set(segs_t, 2)

    def pidgey_torso_pal(k: int, i: int) -> str:
        if (k <= 4 and i in front_3) or (k > 4 and i in front_2):
            return "cream_sh" if k == 0 else "cream"
        if i in back_2 and k >= 1:
            return "choc"
        return "brown"

    body.loft(rings, pidgey_torso_pal, closed=True, cap_start="cream_sh", cap_end="brown")

    # Sculpted multi-layered brown & cream feathered wings with distinct primary feathers
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = "body"
        sh = Vector((0.188 * side, -0.032, 0.422))
        body.sphere(sh, 0.092, 0.102, 0.086, "brown", segs=10, rings=6)
        body.tag = tag
        el = Vector((0.285 * side, 0.032, 0.426))
        wr = Vector((0.335 * side, 0.150, 0.390))
        tp = Vector((0.305 * side, 0.315, 0.330))
        body.sphere(sh, 0.072, 0.076, 0.068, "brown_hi", segs=10, rings=5)
        body.limb(
            [(sh, 0.056, 0.050), (el, 0.048, 0.044), (wr, 0.034, 0.032), (tp, 0.014, 0.014)],
            "brown",
            segs=8,
            cap_start="brown",
            cap_end="choc",
            smooth_path=True,
        )
        # Compact upper-covert bolster strictly tucked inside the feather roots
        w_out = [
            [sh + Vector((0, 0, 0.012)), el + Vector((0, 0, 0.012)), wr + Vector((0, 0, 0.008)), tp],
            [Vector((0.195 * side, 0.095, 0.355)), Vector((0.265 * side, 0.145, 0.352)), Vector((0.295 * side, 0.225, 0.330)), tp + Vector((-0.02 * side, 0.04, -0.01))],
        ]
        w_in = [[p + Vector((-0.014 * side, 0.008, -0.014)) for p in row] for row in w_out]
        body.shell(w_out, w_in, "brown", "choc", pal_rim="choc")

        spar = core.catmull([sh, el, wr, tp], samples=4)
        ns = len(spar)

        # Tier 1: Distinct fanned primary flight feathers (sweeping proudly back & slightly out)
        for idx in range(6):
            u = 0.45 + 0.52 * (idx / 5.0)
            s_pt = spar[min(ns - 1, int(round(u * (ns - 1))))]
            f = idx / 5.0
            tip_pt = s_pt + Vector(((-0.02 - 0.10 * f) * side, 0.23 + 0.10 * f, -0.08 - 0.02 * f))
            mid_pt = s_pt.lerp(tip_pt, 0.52) + Vector((0.020 * side, -0.008, 0.018))
            _add_rounded_feather(
                body,
                s_pt + Vector((0.0, 0.008, -0.008)),
                mid_pt,
                tip_pt,
                0.086,
                0.096 * (1.0 - 0.14 * f),
                0.024,
                "cream" if idx >= 3 else "brown",
                "cream_sh",
                up_hint=Vector((side * 0.78, 0.15, 0.60)).normalized(),
            )

        # Tier 2: Broad secondary flight feathers (brown/feather_band with cream undersides)
        for idx in range(5):
            u = 0.12 + 0.38 * (idx / 4.0)
            s_pt = spar[min(ns - 1, int(round(u * (ns - 1))))]
            tip_pt = s_pt + Vector((0.02 * side, 0.21 + 0.02 * idx, -0.10 + 0.01 * idx))
            mid_pt = s_pt.lerp(tip_pt, 0.52) + Vector((0.020 * side, -0.006, 0.016))
            _add_rounded_feather(
                body,
                s_pt + Vector((0.0, 0.006, -0.004)),
                mid_pt,
                tip_pt,
                0.090,
                0.100,
                0.024,
                "feather_band" if idx % 2 == 1 else "brown",
                "cream_sh",
                up_hint=Vector((side * 0.80, 0.12, 0.58)).normalized(),
            )

        # Tier 3: Rich scalloped brown & chocolate upper covert feathers along shoulder & leading wing
        for idx in range(6):
            u = 0.08 + 0.70 * (idx / 5.0)
            s_pt = spar[min(ns - 1, int(round(u * (ns - 1))))]
            f = idx / 5.0
            tip_pt = s_pt + Vector((0.02 * side, 0.13 + 0.02 * idx, -0.07 * (1.0 - 0.3 * f)))
            mid_pt = s_pt.lerp(tip_pt, 0.52) + Vector((0.018 * side, -0.006, 0.016))
            _add_rounded_feather(
                body,
                s_pt + Vector((0.0, -0.006, 0.012)),
                mid_pt,
                tip_pt,
                0.086,
                0.094 * (1.0 - 0.16 * f),
                0.022,
                "brown_hi" if idx % 2 == 0 else "choc",
                "brown",
                up_hint=Vector((side * 0.82, 0.08, 0.56)).normalized(),
            )

    # Broad fanned chestnut-brown & chocolate tail feathers deeply rooted in rump
    body.tag = "tail"
    for idx, (p_top, p_bot) in enumerate(
        (
            ("brown", "feather_band"),
            ("feather_band", "brown"),
            ("brown", "feather_band"),
            ("feather_band", "brown"),
            ("brown", "feather_band"),
            ("feather_band", "brown"),
            ("brown", "feather_band"),
        )
    ):
        ang = (idx - 3) * 0.25
        tx = math.sin(ang) * 0.38
        ty = 0.58 + math.cos(ang) * 0.085
        tz = 0.355 - abs(idx - 3) * 0.014
        roll_u = Vector((0.42 * math.sin(ang), 0.0, 0.90)).normalized()
        _add_rounded_feather(
            body,
            Vector((tx * 0.16, 0.175, 0.232)),
            Vector((tx * 0.58, 0.395, 0.302)),
            Vector((tx, ty, tz)),
            0.120,
            0.158,
            0.038,
            p_top,
            p_bot,
            up_hint=roll_u,
        )
    for idx, (p_top, p_bot) in enumerate(
        (
            ("choc", "brown"),
            ("brown_hi", "feather_band"),
            ("choc", "brown"),
            ("brown_hi", "feather_band"),
            ("choc", "brown"),
        )
    ):
        ang = (idx - 2) * 0.24
        tx = math.sin(ang) * 0.30
        ty = 0.49 + math.cos(ang) * 0.068
        tz = 0.386 - abs(idx - 2) * 0.012
        roll_u = Vector((0.38 * math.sin(ang), 0.0, 0.92)).normalized()
        _add_rounded_feather(
            body,
            Vector((tx * 0.18, 0.175, 0.262)),
            Vector((tx * 0.60, 0.355, 0.336)),
            Vector((tx, ty, tz)),
            0.108,
            0.136,
            0.034,
            p_top,
            p_bot,
            up_hint=roll_u,
        )

    # Plump feathered thigh puffs seated in lower torso & sturdy 3-toed tan bird talons at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.108 * side, 0.008, 0.214), 0.088, 0.090, 0.086, "cream_sh", segs=10, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.108 * side, 0.008, 0.242), 0.070, 0.074),
                ((0.112 * side, 0.018, 0.136), 0.050, 0.052),
            ],
            "brown",
            segs=8,
            cap_start="cream_sh",
            cap_end="brown",
        )
        body.limb(
            [
                ((0.112 * side, 0.018, 0.146), 0.034, 0.034),
                ((0.112 * side, 0.028, 0.082), 0.028, 0.030),
                ((0.112 * side, -0.010, 0.022), 0.024, 0.028),
            ],
            "foot",
            segs=8,
            cap_start="foot",
            cap_end="foot",
        )
        prev_mk = body.mat_kind
        for ang in (-0.42, 0.0, 0.42):
            dx = math.sin(ang) * 0.068
            dy = -0.078 * math.cos(ang)
            mid_pt = Vector((0.112 * side + dx * 0.56, -0.014 + dy * 0.56, 0.022))
            tip_pt = Vector((0.112 * side + dx, -0.014 + dy, 0.014))
            body.limb(
                [((0.112 * side, -0.014, 0.020), 0.016, 0.016), (mid_pt, 0.013, 0.013), (tip_pt, 0.011, 0.011)],
                "foot",
                segs=6,
                cap_end="foot",
            )
            body.mat_kind = "gloss"
            hook_mid = Vector((0.112 * side + dx * 1.15, -0.014 + dy * 1.18, 0.012))
            hook_tip = Vector((0.112 * side + dx * 1.30, -0.014 + dy * 1.34, 0.002))
            body.limb(
                [(tip_pt, 0.010, 0.010), (hook_mid, 0.006, 0.006), (hook_tip, 0.002, 0.002)],
                "talon_claw",
                segs=5,
                cap_start="talon_claw",
                cap_end="talon_claw",
                smooth_path=False,
            )
            body.mat_kind = prev_mk
        rear_mid = Vector((0.112 * side, 0.028, 0.020))
        rear_tip = Vector((0.112 * side, 0.062, 0.013))
        body.limb(
            [((0.112 * side, 0.004, 0.020), 0.015, 0.015), (rear_mid, 0.012, 0.012), (rear_tip, 0.010, 0.010)],
            "foot",
            segs=6,
            cap_end="foot",
        )
        body.mat_kind = "gloss"
        body.limb(
            [
                (rear_tip, 0.009, 0.009),
                ((0.112 * side, 0.076, 0.010), 0.005, 0.005),
                ((0.112 * side, 0.086, 0.002), 0.002, 0.002),
            ],
            "talon_claw",
            segs=5,
            cap_start="talon_claw",
            cap_end="talon_claw",
            smooth_path=False,
        )
        body.mat_kind = prev_mk

    core.finalize(body, mat_pal, col, seed=66, jitter=0.030, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.02, 0.22), (0.0, 0.0, 0.36)),
        ("Body", "Root", (0.0, 0.0, 0.35), (0.0, -0.088, 0.51)),
        ("Head", "Body", (0.0, -0.108, 0.52), (0.0, -0.132, 0.76)),
        ("Wing.L", "Body", (0.188, -0.032, 0.415), (0.44, 0.20, 0.32)),
        ("Wing.R", "Body", (-0.188, -0.032, 0.415), (-0.44, 0.20, 0.32)),
        ("Tail", "Body", (0.0, 0.175, 0.242), (0.0, 0.48, 0.34)),
        ("Leg.L", "Root", (0.108, 0.008, 0.242), (0.112, -0.010, 0.022)),
        ("Leg.R", "Root", (-0.108, 0.008, 0.242), (-0.112, -0.010, 0.022)),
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
        target_z=0.52,
        ortho_scale=1.38,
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
