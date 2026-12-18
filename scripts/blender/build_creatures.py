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
# 1. PYROJOE (Fire) â€” ~1.06 m bipedal flame lizard
# ======================================================================================
def build_pyrojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "orange": "#f08632",
        "orange_hi": "#f8a65a",
        "orange_dk": "#cc641a",
        "cream": "#f7e2b2",
        "cream_sh": "#dfc088",
        "flame_out": "#e84a1e",
        "flame_mid": "#f58a24",
        "flame_in": "#ffd23f",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "tail1", "tail2", "flame_a", "flame_b", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Pyrojoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Pyrojoe_Face")

    head_c = (0.0, -0.074, 0.742)
    head_rad = (0.168, 0.172, 0.158)

    body = core.Part("Pyrojoe_Body")
    # True sculpted low-poly Charmander lizard-dino cranium + flush Joe face (zero porthole rim)
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Pyrojoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="orange",
        pal_rim=None,
        face_scale=(0.84, 0.80),
        tag="head",
        segs=14,
        rings=8,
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

    # Sculpted lizard brow planes above forehead + slightly longer tapering reptilian snout strictly below Joe's chin
    body.tag = "head"
    for side in (1, -1):
        # Sculpted upper lizard brow plane framing forehead above Joe's brows (visible outside cranium)
        brow_pts = [
            Vector((0.012 * side, -0.218, 0.818)),
            Vector((0.100 * side, -0.188, 0.818)),
            Vector((0.150 * side, -0.106, 0.804)),
            Vector((0.124 * side, -0.062, 0.860)),
            Vector((0.048 * side, -0.128, 0.878)),
            Vector((0.000 * side, -0.170, 0.860)),
        ]
        body.bevel_plate(brow_pts, Vector((0.0, 0.042, -0.012)), "orange_hi", "orange", "orange", bevel=0.30)
        # Smooth cheek-to-jaw contour framing outer face margin cleanly
        body.sphere((0.106 * side, -0.104, 0.674), 0.066, 0.072, 0.056, "orange", segs=10, rings=6)
    # Tapering reptilian snout/chin flowing smoothly into neck strictly below Joe's chin (z <= 0.644)
    jaw_sec = core.Sec(
        [
            (0.578, -0.058, 0.120, 0.104, 0.114),
            (0.606, -0.082, 0.116, 0.118, 0.098),
            (0.628, -0.104, 0.100, 0.124, 0.084),
            (0.644, -0.116, 0.074, 0.106, 0.068),
        ],
        pf=0.88,
        pb=0.98,
    )
    body.loft(
        [jaw_sec.ring(z, 12) for z in jaw_sec.z],
        lambda k, i: "orange_hi" if (k >= 1 and i in (11, 0, 1)) else "orange",
        cap_start="orange_dk",
        cap_end="orange_hi",
    )
    # Smooth rounded snout tip blending continuously underneath
    body.sphere((0.0, -0.194, 0.622), 0.066, 0.056, 0.022, "orange_hi", segs=10, rings=5)

    # Smooth forward-angling neck bridge sealing Charmander head seamlessly into shoulders (strip-free)
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.54, -0.032, 0.130, 0.118, 0.128),
            (0.60, -0.050, 0.118, 0.108, 0.116),
            (0.67, -0.068, 0.106, 0.096, 0.108),
        ],
        pf=0.92,
        pb=1.0,
    )
    body.loft(
        [neck_sec.ring(z, 14) for z in neck_sec.z],
        lambda _k, i: "orange_dk" if i in (6, 7) else "orange",
        cap_start="orange",
        cap_end="orange",
    )

    # Livelier forward-leaning pear salamander torso: smooth teardrop cream belly from pelvis up to collarbone
    torso_sec = core.Sec(
        [
            (0.17, 0.040, 0.142, 0.130, 0.150),
            (0.22, 0.032, 0.192, 0.176, 0.196),
            (0.28, 0.022, 0.218, 0.200, 0.218),
            (0.34, 0.012, 0.218, 0.200, 0.216),
            (0.41, 0.000, 0.198, 0.184, 0.198),
            (0.47, -0.012, 0.170, 0.154, 0.174),
            (0.53, -0.024, 0.140, 0.126, 0.146),
            (0.58, -0.034, 0.118, 0.104, 0.122),
        ],
        pf=0.90,
        pb=1.0,
    )
    rings = [torso_sec.ring(z, 16) for z in torso_sec.z]

    def pyro_torso_pal(k: int, i: int) -> str:
        if k == 0 and i in (14, 15, 0, 1):
            return "cream_sh"
        if k in (1, 2) and i in (13, 14, 15, 0, 1, 2):
            return "cream"
        if k in (3, 4) and i in (14, 15, 0, 1):
            return "cream"
        if k in (5, 6) and i in (15, 0):
            return "cream"
        return "orange_dk" if i in (6, 7, 8, 9) else "orange"

    body.loft(rings, pyro_torso_pal, cap_start="orange_dk", cap_end="orange")

    # Stronger, muscular curved thigh haunches -> deeper forward-bent knees -> 10-seg arched 3-clawed salamander feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.136 * side, 0.016, 0.268), 0.118, 0.132, 0.114, "orange", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.136 * side, 0.016, 0.268), 0.108, 0.122),
                ((0.170 * side, -0.062, 0.162), 0.082, 0.094),
                ((0.166 * side, -0.002, 0.088), 0.062, 0.068),
                ((0.166 * side, -0.024, 0.038), 0.056, 0.062),
            ],
            lambda k, _i: "orange" if k <= 1 else "orange_dk",
            segs=8,
            cap_start="orange",
            cap_end="orange",
        )
        _add_arched_paw(
            body,
            0.166 * side,
            -0.068,
            0.0,
            0.124,
            0.168,
            0.064,
            "orange",
            "claw",
            claw_count=3,
            claw_len=0.048,
            claw_r=0.014,
            toe_pal="orange_hi",
        )

    # Livelier forward-poised salamander guard arms + sculpted 3-clawed hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.122 * side, -0.024, 0.538), 0.064, 0.064, 0.062, "orange", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.136 * side, -0.028, 0.534), 0.058, 0.058, 0.056, "orange", segs=8, rings=5)
        body.limb(
            [
                ((0.122 * side, -0.026, 0.536), 0.052, 0.052),
                ((0.218 * side, -0.062, 0.500), 0.046, 0.046),
                ((0.242 * side, -0.136, 0.484), 0.038, 0.036),
                ((0.214 * side, -0.194, 0.480), 0.032, 0.030),
            ],
            "orange",
            segs=8,
            cap_start="orange",
            cap_end="orange_hi",
        )
        body.sculpted_claw_hand(
            wrist=(0.214 * side, -0.194, 0.480),
            forward=(-0.26 * side, -0.92, -0.16),
            up=(0.14 * side, -0.16, 0.98),
            side=(0.94 * side, -0.26 * side, 0.0),
            radius=0.034,
            pal_hand="orange_hi",
            pal_claw="claw",
            fingers=3,
        )

    # Sweeping S-curved salamander tail + symmetric cream underside + rich volumetric teardrop flame
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.068, 0.256), 0.140, 0.130),
            ((0.0, 0.198, 0.222), 0.118, 0.112),
            ((0.0, 0.336, 0.232), 0.092, 0.090),
            ((0.0, 0.464, 0.304), 0.066, 0.066),
        ],
        lambda k, i: ("cream_sh" if k <= 1 else "cream") if i in (6, 7, 8) else "orange",
        segs=10,
        cap_start="orange_dk",
        cap_end="orange",
        smooth_path=True,
    )
    body.tag = "tail2"
    body.tail(
        [
            ((0.0, 0.448, 0.294), 0.066, 0.066),
            ((0.0, 0.548, 0.398), 0.048, 0.048),
            ((0.0, 0.606, 0.506), 0.034, 0.034),
            ((0.0, 0.620, 0.594), 0.024, 0.024),
        ],
        lambda _k, i: "cream" if i in (6, 7, 8) else "orange_hi",
        segs=10,
        cap_start="orange",
        cap_end="flame_out",
        smooth_path=True,
    )
    _add_layered_flame(
        body,
        Vector((0.0, 0.620, 0.584)),
        height=0.34,
        radius=0.148,
        pal_out="flame_out",
        pal_in="flame_in",
        tag_core="flame_a",
        tag_outer="flame_b",
    )

    core.finalize(body, mat_pal, col, seed=11, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.42)),
        ("Body", "Root", (0.0, 0.0, 0.42), (0.0, -0.038, 0.61)),
        ("Head", "Body", (0.0, -0.056, 0.62), (0.0, -0.072, 0.89)),
        ("Tail1", "Root", (0.0, 0.12, 0.28), (0.0, 0.48, 0.320)),
        ("Tail2", "Tail1", (0.0, 0.48, 0.320), (0.0, 0.62, 0.594)),
        ("FlameA", "Tail2", (0.0, 0.62, 0.584), (0.0, 0.62, 0.82)),
        ("FlameB", "Tail2", (0.0, 0.62, 0.584), (0.0, 0.62, 0.82)),
        ("Arm.L", "Body", (0.140, -0.032, 0.536), (0.214, -0.194, 0.480)),
        ("Arm.R", "Body", (-0.140, -0.032, 0.536), (-0.214, -0.194, 0.480)),
        ("Leg.L", "Root", (0.122, 0.016, 0.28), (0.166, -0.026, 0.04)),
        ("Leg.R", "Root", (-0.122, 0.016, 0.28), (-0.166, -0.026, 0.04)),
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
                    "Body": [((1, 0, 0), -14 * w)],
                    "Head": [((1, 0, 0), 8 * w)],
                    "Arm.L": [((1, 0, 0), 18 * w), ((0, 1, 0), -18 * w)],
                    "Arm.R": [((1, 0, 0), 18 * w), ((0, 1, 0), 18 * w)],
                    "Tail1": [((0, 0, 1), -22 * w)],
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
                "Body": [((1, 0, 0), -14 * blend + 26 * p)],
                "Head": [((1, 0, 0), 8 * blend - 14 * p)],
                "Arm.L": [((1, 0, 0), 18 * blend - 48 * p), ((0, 0, 1), 26 * p)],
                "Arm.R": [((1, 0, 0), 18 * blend - 48 * p), ((0, 0, 1), -26 * p)],
                "Tail1": [((0, 0, 1), -22 * blend + 32 * p), ((1, 0, 0), -18 * p)],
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
                "Body": [((1, 0, 0), -24 * p)],
                "Head": [((1, 0, 0), -14 * p), ((0, 0, 1), 14 * sh)],
                "Arm.L": [((0, 1, 0), -30 * p)],
                "Arm.R": [((0, 1, 0), 30 * p)],
                "Tail1": [((1, 0, 0), 18 * p)],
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
# 2. BULBAJOE (Grass) â€” ~0.90 m quadruped sprout dino with back bulb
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
        "bulb_rib": "#2c823b",
        "vine": "#389c46",
        "bud": "#b8ef6a",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "bulb", "vine_l", "vine_r", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Bulbajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Bulbajoe_Face")

    head_c = (0.0, -0.258, 0.368)
    head_rad = (0.228, 0.180, 0.152)

    body = core.Part("Bulbajoe_Body")
    # True wide, low-slung toad cranium (rx > rz) with flush Joe face (zero porthole rim)
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Bulbajoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="teal",
        pal_rim=None,
        face_scale=(0.84, 0.80),
        tag="head",
        segs=14,
        rings=8,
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

    # Subtle sculpted toad snout/cheek fullness strictly below Joe's chin, brow planes, ear-horns & forehead spots
    body.tag = "head"
    # (v6: jaw loft + chin pad removed; head-to-torso transition is handled by the torso silhouette itself)
    for side in (1, -1):
        # Fuller sculpted toad cheek pad & jaw-cheek blend framing outer lower face
        body.sphere((0.170 * side, -0.254, 0.326), 0.088, 0.086, 0.068, "teal", segs=8, rings=5)
        body.sphere((0.128 * side, -0.284, 0.284), 0.064, 0.064, 0.036, "teal", segs=8, rings=4)
        # Crisp chiseled toad brow plane sweeping from forehead above Joe's brows into stout ear-horn base
        brow_pts = [
            Vector((0.018 * side, -0.398, 0.434)),
            Vector((0.118 * side, -0.368, 0.440)),
            Vector((0.194 * side, -0.284, 0.430)),
            Vector((0.172 * side, -0.220, 0.486)),
            Vector((0.088 * side, -0.286, 0.496)),
            Vector((0.012 * side, -0.338, 0.484)),
        ]
        body.bevel_plate(brow_pts, Vector((0.0, 0.046, -0.014)), "teal_hi", "teal", "teal_dk", bevel=0.28)
        body.limb(
            [
                ((0.156 * side, -0.224, 0.452), 0.078, 0.080),
                ((0.180 * side, -0.204, 0.522), 0.048, 0.052),
                ((0.196 * side, -0.182, 0.578), 0.012, 0.014),
            ],
            lambda k, _i: "teal_dk" if k >= 1 else "teal",
            segs=6,
            cap_start="teal",
            cap_end="teal_dk",
            smooth_path=False,
        )

    def _toad_pt(u_deg: float, v_deg: float, grow: float = -0.002) -> Vector:
        u, v = math.radians(u_deg), math.radians(v_deg)
        return Vector(
            (
                head_c[0] + (head_rad[0] + grow) * math.sin(u) * math.cos(v),
                head_c[1] - (head_rad[1] + grow) * math.cos(u) * math.cos(v),
                head_c[2] + (head_rad[2] + grow) * math.sin(v),
            )
        )

    for s_pts, ext_v in (
        # Asymmetric central diamond/pentagon forehead patch + satellite triangles matching 001_bulbajoe.webp
        (
            [_toad_pt(-18, 43), _toad_pt(6, 42), _toad_pt(14, 58), _toad_pt(-4, 70), _toad_pt(-22, 57)],
            Vector((-0.002, -0.004, 0.006)),
        ),
        (
            [_toad_pt(16, 37), _toad_pt(30, 39), _toad_pt(24, 49)],
            Vector((0.003, -0.004, 0.005)),
        ),
        (
            [_toad_pt(-44, 39), _toad_pt(-26, 38), _toad_pt(-28, 54), _toad_pt(-48, 52)],
            Vector((-0.005, -0.003, 0.005)),
        ),
    ):
        body.bevel_plate(s_pts, ext_v, "spot", "teal_dk", "spot", bevel=0.24)

    # Wide, thick sloped quadruped neck-shoulder collar sealing toad head smoothly into broad shoulders
    body.tag = "body"
    # (front collar cylinder removed in v6: its cap read as a chest strip under Joe's chin)

    # Sculpted 8-ring segs=12 wider stout frog-dino quadruped torso (length > height)
    torso_sec = core.Sec(
        [
            (0.15, 0.10, 0.205, 0.17, 0.23),
            (0.20, 0.11, 0.272, 0.22, 0.298),
            (0.26, 0.11, 0.304, 0.26, 0.332),
            (0.32, 0.11, 0.306, 0.26, 0.334),
            (0.38, 0.11, 0.274, 0.24, 0.302),
            (0.43, 0.11, 0.228, 0.20, 0.252),
            (0.47, 0.11, 0.172, 0.15, 0.195),
            (0.50, 0.11, 0.122, 0.11, 0.145),
        ],
        pf=0.92,
        pb=0.96,
    )
    rings = [torso_sec.ring(z, 12) for z in torso_sec.z]
    body.loft(
        rings,
        lambda k, i: "teal_hi" if (k <= 3 and i in (0, 1, 11)) else ("teal_dk" if i in (5, 6, 7) else "teal"),
        cap_start="teal_dk",
        cap_end="teal",
    )

    # Flush beveled dark-teal spots conforming tightly to torso flanks & haunches
    spot_specs = [
        (math.radians(18), 0.29, 0.056, 0.044, (0.010, 0.001, 0.002)),
        (math.radians(162), 0.29, 0.058, 0.044, (-0.010, 0.001, 0.002)),
        (math.radians(48), 0.30, 0.054, 0.038, (0.008, 0.008, 0.002)),
        (math.radians(132), 0.30, 0.054, 0.038, (-0.008, 0.008, 0.002)),
        (math.radians(-16), 0.29, 0.044, 0.034, (0.008, -0.005, 0.002)),
        (math.radians(-164), 0.29, 0.044, 0.034, (-0.008, -0.005, 0.002)),
    ]
    for th_c, z_c, r_th, r_z, ext_v in spot_specs:
        spot_pts = []
        for k in range(7):
            a = 2.0 * math.pi * k / 7.0
            wob = 1.0 + 0.14 * math.sin(a * 2.0 + th_c)
            th = th_c + math.cos(a) * r_th * wob * 3.6
            zz = z_c + math.sin(a) * r_z * wob
            spot_pts.append(torso_sec.pt(th, zz, grow=-0.002))
        body.bevel_plate(spot_pts, Vector(ext_v), "spot", "teal_dk", "spot", bevel=0.34)

    # Plump tilted-back garlic/onion bulb smoothly blended into broad back with bolder flared 3-lobe dorsal leaves
    body.tag = "bulb"
    bulb_sec = core.Sec(
        [
            (0.36, 0.11, 0.244, 0.236, 0.236),
            (0.45, 0.14, 0.298, 0.288, 0.292),
            (0.54, 0.18, 0.286, 0.278, 0.284),
            (0.62, 0.22, 0.224, 0.218, 0.226),
            (0.69, 0.25, 0.138, 0.134, 0.142),
            (0.76, 0.28, 0.056, 0.056, 0.058),
        ]
    )
    bulb_rings = [bulb_sec.ring(z, 12) for z in bulb_sec.z]
    body.loft(
        bulb_rings,
        lambda k, i: "bulb_tip" if k >= 4 else ("bulb_rib" if i % 4 == 0 else ("bulb_hi" if i % 4 == 1 else "bulb")),
        cap_start="bulb",
        cap_end="bulb_tip",
    )
    # 3 bold flared dorsal bulb lobe leaves wrapping tightly around the plump garlic body and flaring cleanly at the crown
    lobe_specs = (
        (-0.98, 0.12, 0.85, 0.340, 0.360, 0.056, 0.088),
        (0.98, 0.12, 0.85, 0.340, 0.360, 0.056, 0.088),
        (3.14159, 0.00, 0.88, 0.330, 0.350, 0.056, 0.094),
    )
    for ang, flare_yaw, h_tip, wb, wm, th, flare_r in lobe_specs:
        sx, cy = math.sin(ang), math.cos(ang)
        sx_t, cy_t = math.sin(ang + flare_yaw), math.cos(ang + flare_yaw)
        inward = Vector((-sx, -cy, 0.30)).normalized()
        _add_curved_blade(
            body,
            Vector((sx * 0.215, 0.14 + cy * 0.205, 0.38)),
            Vector((sx * 0.310, 0.18 + cy * 0.300, 0.56)),
            Vector((sx_t * flare_r, 0.29 + cy_t * flare_r, h_tip)),
            wb,
            wm,
            th,
            "bulb_hi",
            "bulb_rib",
            up_hint=inward,
        )
    # 3 broad secondary calyx wrap leaves cradling the seams between the 3 main lobes for rich 3D fullness
    for i in range(3):
        a = math.radians(i * 120.0 + 35.0)
        sx, cy = math.sin(a), math.cos(a)
        inward = Vector((-sx, -cy, 0.32)).normalized()
        _add_curved_blade(
            body,
            Vector((sx * 0.220, 0.15 + cy * 0.210, 0.40)),
            Vector((sx * 0.268, 0.20 + cy * 0.258, 0.61)),
            Vector((sx * 0.096, 0.29 + cy * 0.096, 0.81)),
            0.255,
            0.235,
            0.042,
            "bulb_tip",
            "bulb",
            up_hint=inward,
        )

    # Compact curled vine tendrils tucked snugly beside the bulb base (animated in Attack Vine Whip!)
    for side, tag in ((1, "vine_l"), (-1, "vine_r")):
        body.tag = tag
        body.limb(
            [
                ((0.175 * side, 0.07, 0.39), 0.022, 0.022),
                ((0.230 * side, 0.05, 0.45), 0.018, 0.018),
                ((0.225 * side, 0.13, 0.51), 0.015, 0.015),
                ((0.185 * side, 0.19, 0.53), 0.012, 0.012),
            ],
            "vine",
            segs=7,
            cap_start="bulb",
            cap_end="bulb_hi",
        )
        body.sphere((0.180 * side, 0.195, 0.532), 0.018, 0.022, 0.018, "bud", segs=6, rings=4)
        _add_curved_blade(
            body,
            Vector((0.185 * side, 0.19, 0.53)),
            Vector((0.205 * side, 0.22, 0.57)),
            Vector((0.185 * side, 0.25, 0.61)),
            0.036,
            0.042,
            0.014,
            "bulb_tip",
            "bulb_hi",
        )

    # Wider stout toad stance with seamless teal upper thigh/shoulder & 10-seg arched clawed paws
    quad_specs = [
        ("leg_fl", 1, True, 0.228, -0.13),
        ("leg_fr", -1, True, 0.228, -0.13),
        ("leg_bl", 1, False, 0.236, 0.25),
        ("leg_br", -1, False, 0.236, 0.25),
    ]
    for tag, side, is_front, lx_abs, ly in quad_specs:
        body.tag = "body"
        body.sphere((lx_abs * 0.82 * side, ly, 0.245), 0.106, 0.108, 0.096, "teal", segs=10, rings=6)
        body.tag = tag
        x0 = lx_abs * 0.84 * side
        x1 = lx_abs * side
        if is_front:
            pts = [
                ((x0, ly, 0.245), 0.096, 0.102),
                ((x1 * 1.07, ly + 0.030, 0.145), 0.082, 0.088),
                ((x1, ly - 0.010, 0.042), 0.072, 0.078),
            ]
        else:
            pts = [
                ((x0, ly, 0.252), 0.112, 0.116),
                ((x1 * 1.08, ly - 0.044, 0.162), 0.086, 0.092),
                ((x1 * 1.04, ly + 0.032, 0.088), 0.072, 0.078),
                ((x1, ly - 0.012, 0.040), 0.068, 0.074),
            ]
        body.limb(pts, lambda k, _i: "teal" if k <= 1 else "teal_dk", segs=10, cap_start="teal", cap_end="teal")
        _add_arched_paw(
            body,
            x1,
            ly - 0.044,
            0.0,
            0.136,
            0.152,
            0.064,
            "teal",
            "claw",
            claw_count=3,
            claw_len=0.052,
            claw_r=0.015,
            toe_pal="teal_hi",
        )
        # Signature Bulbasaur dark-teal spot accents (main + small satellite) on outer thighs & forelegs
        sx_s = x1 + (0.066 if is_front else 0.074) * side
        sy_s = ly - (0.024 if is_front else 0.016)
        sz_s = 0.145 if is_front else 0.165
        leg_spot = [
            Vector((sx_s, sy_s - 0.028, sz_s + 0.020)),
            Vector((sx_s + 0.008 * side, sy_s - 0.004, sz_s + 0.034)),
            Vector((sx_s + 0.004 * side, sy_s + 0.024, sz_s + 0.012)),
            Vector((sx_s - 0.002 * side, sy_s + 0.014, sz_s - 0.026)),
            Vector((sx_s - 0.004 * side, sy_s - 0.020, sz_s - 0.018)),
        ]
        body.bevel_plate(leg_spot, Vector((-0.016 * side, 0.0, 0.0)), "spot", "teal_dk", "spot", bevel=0.30)
        sat_spot = [
            Vector((sx_s - 0.002 * side, sy_s - 0.012, sz_s + 0.052)),
            Vector((sx_s + 0.004 * side, sy_s + 0.006, sz_s + 0.058)),
            Vector((sx_s + 0.002 * side, sy_s + 0.014, sz_s + 0.042)),
        ]
        body.bevel_plate(sat_spot, Vector((-0.012 * side, 0.0, 0.0)), "spot", "teal_dk", "spot", bevel=0.25)

    core.finalize(body, mat_pal, col, seed=22, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.08, 0.25), (0.0, 0.08, 0.40)),
        ("Body", "Root", (0.0, 0.08, 0.32), (0.0, -0.13, 0.36)),
        ("Head", "Body", (0.0, -0.16, 0.34), (0.0, -0.255, 0.50)),
        ("Bulb", "Body", (0.0, 0.12, 0.39), (0.0, 0.28, 0.78)),
        ("Vine.L", "Bulb", (0.175, 0.07, 0.40), (0.185, 0.19, 0.53)),
        ("Vine.R", "Bulb", (-0.175, 0.07, 0.40), (-0.185, 0.19, 0.53)),
        ("LegFL", "Root", (0.218, -0.13, 0.24), (0.228, -0.13, 0.02)),
        ("LegFR", "Root", (-0.218, -0.13, 0.24), (-0.228, -0.13, 0.02)),
        ("LegBL", "Root", (0.226, 0.25, 0.25), (0.236, 0.25, 0.02)),
        ("LegBR", "Root", (-0.226, 0.25, 0.25), (-0.236, 0.25, 0.02)),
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
        target_z=0.44,
        ortho_scale=1.24,
        face_target=(head_c[0], head_c[1] - head_rad[1], head_c[2]),
    )


# ======================================================================================
# 3. AQUAJOE (Water) â€” ~0.96 m bipedal aqua turtle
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
        "splash": "#dff4ff",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Aquajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Aquajoe_Face")

    head_c = (0.0, -0.048, 0.698)
    head_rad = (0.172, 0.166, 0.152)

    body = core.Part("Aquajoe_Body")
    # Cute round baby-turtle head with flush Joe face (zero porthole rim)
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Aquajoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="aqua",
        pal_rim=None,
        face_scale=(0.84, 0.80),
        tag="head",
        segs=14,
        rings=8,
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

    # Plump baby-turtle cheeks, subtle brow fullness, & rounded lower snout-chin strictly below Joe's chin
    body.tag = "head"
    body.sphere((0.0, -0.112, 0.602), 0.110, 0.098, 0.042, "aqua", segs=12, rings=6)
    for side in (1, -1):
        body.sphere((0.110 * side, -0.074, 0.646), 0.068, 0.072, 0.056, "aqua", segs=10, rings=6)
        brow_pts = [
            Vector((0.014 * side, -0.192, 0.778)),
            Vector((0.096 * side, -0.164, 0.774)),
            Vector((0.144 * side, -0.094, 0.764)),
            Vector((0.116 * side, -0.052, 0.818)),
            Vector((0.044 * side, -0.110, 0.832)),
            Vector((0.000 * side, -0.148, 0.818)),
        ]
        body.bevel_plate(brow_pts, Vector((0.0, 0.040, -0.010)), "aqua", "aqua_dk", "aqua", bevel=0.30)

    # Smooth curved neck collar sealing baby-turtle head into plastron & white shell collar
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.55, -0.020, 0.130, 0.116, 0.132),
            (0.60, -0.030, 0.118, 0.104, 0.120),
            (0.65, -0.040, 0.108, 0.096, 0.112),
        ],
        pf=0.92,
        pb=0.98,
    )
    body.loft(
        [neck_sec.ring(z, 14) for z in neck_sec.z],
        lambda _k, i: "aqua" if i in (13, 0) else "aqua_dk",
        cap_start="aqua",
        cap_end="aqua",
    )

    # Smooth, strip-free contoured cream plastron belly (seated cleanly in front of wider brown shell dome)
    plas_sec = core.Sec(
        [
            (0.19, -0.022, 0.146, 0.132, 0.120),
            (0.26, -0.032, 0.184, 0.168, 0.144),
            (0.34, -0.038, 0.198, 0.180, 0.152),
            (0.42, -0.038, 0.196, 0.178, 0.150),
            (0.49, -0.034, 0.180, 0.162, 0.142),
            (0.55, -0.028, 0.152, 0.136, 0.128),
            (0.59, -0.024, 0.126, 0.114, 0.118),
        ],
        pf=0.92,
        pb=0.96,
    )
    body.loft(
        [plas_sec.ring(z, 14) for z in plas_sec.z],
        lambda k, i: "plastron_dk" if (k == 0 or i in (5, 6, 7, 8)) else "plastron",
        cap_start="plastron_dk",
        cap_end="aqua",
    )

    # Fuller domed glossy brown carapace shell visible wider around waist/shoulders (shifted back in +Y so plastron stays 100% clean!)
    shell_center = Vector((0.0, 0.088, 0.395))
    body.sphere(shell_center, 0.288, 0.204, 0.264, "shell", segs=14, rings=7)
    rim_tilt = Euler((math.radians(-6.0), 0.0, 0.0), "XYZ").to_matrix()
    rim_segs = 14
    rim_prof = [
        (0.220, 0.230, -0.024),
        (0.268, 0.264, -0.012),
        (0.282, 0.274, 0.014),
        (0.258, 0.254, 0.034),
        (0.222, 0.228, 0.024),
    ]
    rim_rings = []
    for rx_r, rz_r, dy_r in rim_prof:
        ring = []
        for i in range(rim_segs):
            a = 2.0 * math.pi * i / rim_segs
            local = Vector((rx_r * math.cos(a), dy_r, rz_r * math.sin(a)))
            ring.append(Vector((0.0, 0.016, 0.395)) + rim_tilt @ local)
        rim_rings.append(ring)
    body.loft(rim_rings, "rim", closed=True)

    # Flush-seated hexagonal scute plates conforming smoothly inside the fuller wider carapace dome
    scute_specs = [
        ((0.0, 0.214, 0.518), 0.082, 0.066, (-0.48, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.276, 0.398), 0.102, 0.086, (0.0, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.214, 0.274), 0.082, 0.066, (0.48, 0.0, 0.0), "shell_hi"),
        ((0.168, 0.188, 0.460), 0.070, 0.060, (-0.28, 0.0, 0.62), "shell"),
        ((-0.168, 0.188, 0.460), 0.070, 0.060, (-0.28, 0.0, -0.62), "shell"),
        ((0.168, 0.188, 0.330), 0.070, 0.060, (0.28, 0.0, 0.62), "shell"),
        ((-0.168, 0.188, 0.330), 0.070, 0.060, (0.28, 0.0, -0.62), "shell"),
    ]
    for c_pt, rx, rz, rot_e, pk in scute_specs:
        c_vec = Vector(c_pt)
        rot_m = Euler(rot_e, "XYZ").to_matrix()
        hex_outer = [
            c_vec + rot_m @ Vector((rx * math.cos(a), 0.0, rz * math.sin(a)))
            for a in (math.pi / 6 + k * math.pi / 3 for k in range(6))
        ]
        body.bevel_plate(hex_outer, rot_m @ Vector((0.0, 0.012, 0.0)), pk, "shell", "shell_hi", bevel=0.36)

    # Seamless collar-to-shoulder blend + rounded aqua flipper-arms with clean 3-clawed hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.152 * side, -0.018, 0.504), 0.074, 0.072, 0.068, "aqua", segs=10, rings=6)
        body.tag = tag
        body.limb(
            [
                ((0.168 * side, -0.020, 0.494), 0.062, 0.056),
                ((0.240 * side, -0.068, 0.436), 0.052, 0.046),
                ((0.214 * side, -0.175, 0.394), 0.040, 0.032),
            ],
            "aqua",
            segs=8,
            cap_start="aqua",
            cap_end="aqua_dk",
        )
        w_pos = Vector((0.214 * side, -0.178, 0.394))
        fwd_h = Vector((-0.24 * side, -0.92, -0.22)).normalized()
        up_h = Vector((0.10 * side, -0.20, 0.97)).normalized()
        side_h = Vector((0.94 * side, -0.24 * side, 0.0)).normalized()
        body.sculpted_claw_hand(
            wrist=w_pos,
            forward=fwd_h,
            up=up_h,
            side=side_h,
            radius=0.034,
            pal_hand="aqua",
            pal_claw="claw",
            fingers=3,
        )

    # Blended hip sockets + stout rounded aqua legs + 10-seg arched clawed feet grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.118 * side, -0.008, 0.245), 0.088, 0.092, 0.086, "aqua_dk", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.118 * side, -0.010, 0.240), 0.084, 0.086),
                ((0.136 * side, -0.045, 0.140), 0.068, 0.072),
                ((0.136 * side, 0.004, 0.080), 0.060, 0.066),
                ((0.136 * side, -0.018, 0.034), 0.058, 0.068),
            ],
            lambda k, _i: "aqua" if k <= 1 else "aqua_dk",
            segs=8,
            cap_start="aqua_dk",
            cap_end="aqua",
        )
        _add_arched_paw(
            body,
            0.136 * side,
            -0.056,
            0.0,
            0.126,
            0.162,
            0.064,
            "aqua",
            "claw",
            claw_count=3,
            claw_len=0.040,
            claw_r=0.013,
            toe_pal="aqua_dk",
        )

    # Crisper curled squirrel-tail wave swirl with visible spiral eye & wave-crest ridge
    body.tag = "tail"
    body.limb(
        [
            ((0.0, 0.12, 0.21), 0.088, 0.086),
            ((0.0, 0.27, 0.19), 0.114, 0.112),
            ((0.0, 0.44, 0.26), 0.132, 0.128),
            ((0.0, 0.54, 0.40), 0.124, 0.120),
            ((0.0, 0.49, 0.54), 0.098, 0.094),
            ((0.0, 0.36, 0.56), 0.072, 0.068),
            ((0.0, 0.29, 0.47), 0.048, 0.046),
            ((0.0, 0.34, 0.40), 0.028, 0.026),
            ((0.0, 0.39, 0.43), 0.014, 0.014),
        ],
        lambda k, i: "splash" if (k >= 19 or (k >= 10 and i in (2, 3))) else ("aqua_dk" if i in (7, 8) else "aqua"),
        segs=10,
        cap_start="aqua_dk",
        cap_end="splash",
        up_hint=Vector((1.0, 0.0, 0.0)),
        smooth_path=True,
    )
    # Crisp sculpted wave-crest foam blade wrapping outer upper swirl edge & subtle recessed spiral hub
    _add_curved_blade(
        body,
        Vector((0.0, 0.54, 0.44)),
        Vector((0.0, 0.47, 0.59)),
        Vector((0.0, 0.33, 0.54)),
        0.064,
        0.078,
        0.022,
        "splash",
        "foam",
        up_hint=Vector((0.0, 0.65, 0.76)),
    )
    body.sphere((0.0, 0.382, 0.438), 0.036, 0.040, 0.040, "aqua_dk", segs=8, rings=4)

    core.finalize(body, mat_pal, col, seed=33, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.24), (0.0, 0.0, 0.40)),
        ("Body", "Root", (0.0, 0.0, 0.40), (0.0, -0.02, 0.58)),
        ("Head", "Body", (0.0, -0.035, 0.59), (0.0, -0.048, 0.84)),
        ("Tail", "Root", (0.0, 0.14, 0.23), (0.0, 0.45, 0.39)),
        ("Arm.L", "Body", (0.175, -0.02, 0.50), (0.214, -0.178, 0.394)),
        ("Arm.R", "Body", (-0.175, -0.02, 0.50), (-0.214, -0.178, 0.394)),
        ("Leg.L", "Root", (0.12, -0.01, 0.24), (0.136, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.12, -0.01, 0.24), (-0.136, -0.04, 0.02)),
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
# 4. VOLTAJOE (Electric) â€” ~0.86 m thunder rodent with lightning tail & red cheeks
# ======================================================================================
def build_voltajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "yellow": "#f6c927",
        "yellow_hi": "#ffe35c",
        "yellow_dk": "#d89e14",
        "cream": "#fff1ba",
        "cheek": "#e3392d",
        "brown": "#6c3f1d",
        "tip": "#1e1c20",
        "bolt_glow": "#fff078",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "tail", "bolt_fx", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Voltajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Voltajoe_Face")

    head_c = (0.0, -0.044, 0.628)
    head_rad = (0.186, 0.164, 0.150)

    body = core.Part("Voltajoe_Body")
    # Wider chubby mouse cranium + flush Joe face (zero porthole rim)
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Voltajoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="yellow",
        pal_rim=None,
        face_scale=(0.82, 0.78),
        tag="head",
        segs=14,
        rings=8,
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

    # Wider chubby Pikachu cheeks + soft mouse chin below Joe + bolder circular red cheek pouches
    body.tag = "head"
    body.sphere((0.0, -0.074, 0.532), 0.114, 0.090, 0.042, "yellow", segs=12, rings=6)
    for side in (1, -1):
        body.sphere((0.138 * side, -0.070, 0.580), 0.082, 0.078, 0.060, "yellow", segs=8, rings=5)
        # Bolder plump circular beveled red electric cheek pouch seated prominently on front-outer cheek
        pouch_c = Vector((0.148 * side, -0.150, 0.576))
        pouch_n = Vector((0.48 * side, -0.87, -0.08)).normalized()
        pu, pv = core.ortho_frame(pouch_n, Vector((0, 0, 1)))
        pouch_pts = [
            pouch_c + pu * (0.052 * math.cos(a)) + pv * (0.048 * math.sin(a))
            for a in (2.0 * math.pi * k / 10.0 for k in range(10))
        ]
        prev_mk = body.mat_kind
        body.mat_kind = "body"
        body.bevel_plate(pouch_pts, -pouch_n * 0.026, "cheek", "cheek", "cheek", bevel=0.30)
        body.mat_kind = prev_mk

    # Leaf-tapered Pikachu ears angled outward with fuller blade & sharper dark tips
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        body.sphere((0.112 * side, 0.004, 0.736), 0.048, 0.040, 0.042, "yellow", segs=8, rings=4)
        body.limb(
            [
                ((0.116 * side, 0.002, 0.738), 0.048, 0.026),
                ((0.190 * side, 0.020, 0.826), 0.062, 0.030),
                ((0.258 * side, 0.040, 0.906), 0.054, 0.026),
                ((0.308 * side, 0.056, 0.960), 0.038, 0.019),
            ],
            "yellow",
            segs=8,
            cap_start="yellow_dk",
            cap_end="yellow",
            up_hint=Vector((0.0, -1.0, 0.0)),
        )
        body.limb(
            [
                ((0.308 * side, 0.056, 0.960), 0.038, 0.019),
                ((0.342 * side, 0.068, 0.998), 0.021, 0.011),
                ((0.368 * side, 0.078, 1.032), 0.003, 0.002),
            ],
            "tip",
            segs=8,
            cap_start="tip",
            cap_end="tip",
            up_hint=Vector((0.0, -1.0, 0.0)),
        )

    # Smooth anatomical neck collar sealing mouse cranium into plush pear body
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.49, -0.014, 0.126, 0.114, 0.124),
            (0.53, -0.024, 0.112, 0.100, 0.112),
            (0.57, -0.034, 0.104, 0.092, 0.104),
        ],
        pf=0.92,
        pb=0.98,
    )
    body.loft(
        [neck_sec.ring(z, 14) for z in neck_sec.z],
        lambda _k, i: "yellow_hi" if i in (13, 0) else "yellow",
        cap_start="yellow",
        cap_end="yellow",
    )

    # Fuller chubby pear-shaped Pikachu torso (segs=14, plump lower belly/hips, zero chest strips)
    torso_sec = core.Sec(
        [
            (0.14, 0.024, 0.194, 0.180, 0.190),
            (0.20, 0.020, 0.246, 0.224, 0.234),
            (0.27, 0.016, 0.252, 0.226, 0.236),
            (0.34, 0.010, 0.224, 0.198, 0.212),
            (0.41, 0.002, 0.182, 0.160, 0.174),
            (0.47, -0.006, 0.146, 0.128, 0.142),
            (0.52, -0.016, 0.116, 0.104, 0.116),
        ],
        pf=0.92,
        pb=0.98,
    )
    body.loft(
        [torso_sec.ring(z, 14) for z in torso_sec.z],
        lambda k, i: "yellow_hi" if (k >= 1 and i in (12, 13, 0, 1)) else "yellow",
        cap_start="yellow_dk",
        cap_end="yellow",
    )

    # Crisp dark-brown dorsal stripes wrapping wide enough to be clearly visible from 3/4 view
    for z0, z1, span_deg in ((0.250, 0.298, 68), (0.352, 0.396, 60)):
        fracs = (-1.0, -0.66, -0.33, 0.0, 0.33, 0.66, 1.0)
        a_pts = [math.pi * 0.5 + math.radians(span_deg * f) for f in fracs]
        pts_st = []
        for f, a in zip(fracs, a_pts):
            taper = (1.0 - abs(f) ** 2)
            zz = (z0 + z1) * 0.5 - (z1 - z0) * 0.5 * (0.45 + 0.55 * taper)
            pts_st.append(torso_sec.pt(a, zz, grow=-0.003))
        for f, a in zip(reversed(fracs), reversed(a_pts)):
            taper = (1.0 - abs(f) ** 2)
            zz = (z0 + z1) * 0.5 + (z1 - z0) * 0.5 * (0.45 + 0.55 * taper)
            pts_st.append(torso_sec.pt(a, zz, grow=-0.003))
        body.bevel_plate(
            pts_st,
            lambda p: Vector((p.x * 0.045, (p.y - 0.015) * 0.045, 0.0)),
            "brown",
            "brown",
            "brown",
            bevel=0.34,
        )

    # Cuter tapered Pikachu forepaws curving softly inward to hug the plump pear belly
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.146 * side, -0.022, 0.432), 0.062, 0.060, 0.058, "yellow", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.152 * side, -0.024, 0.430), 0.056, 0.054),
                ((0.194 * side, -0.072, 0.376), 0.046, 0.044),
                ((0.168 * side, -0.146, 0.346), 0.036, 0.034),
                ((0.128 * side, -0.184, 0.336), 0.024, 0.022),
            ],
            lambda k, _i: "yellow_hi" if k >= 2 else "yellow",
            segs=8,
            cap_start="yellow",
            cap_end="yellow_hi",
            smooth_path=True,
        )
        # Cute stubby rounded paw pad with tiny soft finger nubs (no sharp claws)
        paw_c = Vector((0.124 * side, -0.188, 0.334))
        body.sphere(paw_c, 0.024, 0.026, 0.022, "yellow_hi", segs=6, rings=4)
        for fi in (-1, 0, 1):
            body.sphere(
                paw_c + Vector(((-0.008 + fi * 0.007) * side, -0.020, 0.003 * (1 - abs(fi)))),
                0.008,
                0.011,
                0.008,
                "yellow_hi",
                segs=5,
                rings=3,
            )

    # Plump rounded thighs + slim rodent hind feet grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.124 * side, 0.010, 0.215), 0.096, 0.104, 0.092, "yellow", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.124 * side, 0.010, 0.210), 0.088, 0.094),
                ((0.132 * side, -0.036, 0.120), 0.064, 0.070),
                ((0.130 * side, 0.008, 0.065), 0.048, 0.052),
                ((0.130 * side, -0.012, 0.030), 0.044, 0.050),
            ],
            lambda k, _i: "yellow" if k <= 1 else "yellow_dk",
            segs=8,
            cap_start="yellow",
            cap_end="yellow",
        )
        _add_arched_paw(
            body,
            0.130 * side,
            -0.066,
            0.0,
            0.096,
            0.164,
            0.054,
            "yellow",
            pal_claw="claw",
            claw_count=3,
            claw_len=0.024,
            claw_r=0.009,
            toe_pal="yellow_hi",
        )

    # Sharper laterally-flared lightning-bolt tail + bold beveled trapezoidal paddle blade matching 025_voltajoe.webp
    body.tag = "tail"
    _add_beveled_bolt(
        body,
        [
            ((0.0, 0.148, 0.220), (0.106, 0.236, 0.292), 0.046, "brown"),
            ((0.106, 0.236, 0.292), (0.048, 0.194, 0.368), 0.052, "yellow_dk"),
        ],
        edge_pal="yellow_hi",
        edge_kind="gloss",
    )
    body.tag = "bolt_fx"
    _add_beveled_bolt(
        body,
        [
            ((0.048, 0.194, 0.368), (0.186, 0.296, 0.456), 0.066, "yellow"),
            ((0.186, 0.296, 0.456), (0.124, 0.242, 0.542), 0.082, "yellow"),
        ],
        edge_pal="bolt_glow",
        edge_kind="gloss",
    )
    # Crisp beveled lightning paddle blade kicking sharply outward-and-upward
    paddle_n = Vector((0.54, -0.84, 0.0)).normalized()
    paddle_pts = [
        Vector((0.096, 0.214, 0.534)),
        Vector((0.168, 0.278, 0.514)),
        Vector((0.402, 0.458, 0.816)),
        Vector((0.234, 0.324, 0.778)),
    ]
    prev_mk = body.mat_kind
    body.mat_kind = "gloss"
    body.bevel_plate(paddle_pts, paddle_n * 0.036, "yellow_hi", "yellow", "bolt_glow", bevel=0.30)
    body.mat_kind = prev_mk

    core.finalize(body, mat_pal, col, seed=44, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.22), (0.0, 0.0, 0.37)),
        ("Body", "Root", (0.0, 0.0, 0.37), (0.0, -0.02, 0.52)),
        ("Head", "Body", (0.0, -0.03, 0.52), (0.0, -0.042, 0.76)),
        ("Ear.L", "Head", (0.102, 0.004, 0.736), (0.315, 0.085, 1.036)),
        ("Ear.R", "Head", (-0.102, 0.004, 0.736), (-0.315, 0.085, 1.036)),
        ("Tail", "Root", (0.0, 0.11, 0.21), (0.055, 0.20, 0.388)),
        ("BoltFx", "Tail", (0.055, 0.20, 0.388), (0.310, 0.41, 0.81)),
        ("Arm.L", "Body", (0.146, -0.024, 0.43), (0.128, -0.184, 0.336)),
        ("Arm.R", "Body", (-0.146, -0.024, 0.43), (-0.128, -0.184, 0.336)),
        ("Leg.L", "Root", (0.108, 0.0, 0.18), (0.118, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.108, 0.0, 0.18), (-0.118, -0.04, 0.02)),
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
# 5. BOULDAJOE (Rock) â€” ~0.74 m Geodude boulder golem (flush Joe, integrated muscular arms)
# ======================================================================================
def build_bouldajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "stone": "#a89d8b",
        "stone_hi": "#c6bca9",
        "stone_dk": "#7b7162",
        "stone_deep": "#5f564a",
        "granite_ridge": "#b5aa97",
        "fissure": "#463f36",
        "quartz": "#dcd4c4",
    }
    tags = ["root", "body", "head", "arm_l", "arm_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Bouldajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Bouldajoe_Face")

    rock = core.Part("Bouldajoe_Rock")
    rock.tag = "body"
    boulder_c = (0.0, 0.02, 0.41)
    boulder_r = (0.332, 0.268, 0.275)
    head_c = (0.0, boulder_c[1] - boulder_r[1], boulder_c[2])

    # Embed Joe's face FLUSH directly into Geodude's craggy granite boulder (zero porthole rim!)
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Bouldajoe_Face",
        center=boulder_c,
        radius_xyz=boulder_r,
        face_scale=(0.84, 0.80),
        bone_tag="body",
        rim_part=None,
        rim_pal=None,
        protrude=0.010,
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

    # Deeper irregular angular rock-boulder facets on the torso sphere itself matching 074_bouldajoe.png
    boulder_sec = core.Sec(
        [
            (0.14, 0.02, 0.195, 0.160, 0.175),
            (0.22, 0.02, 0.285, 0.215, 0.245),
            (0.32, 0.02, 0.340, 0.260, 0.288),
            (0.43, 0.02, 0.348, 0.270, 0.296),
            (0.54, 0.02, 0.298, 0.232, 0.262),
            (0.63, 0.03, 0.210, 0.164, 0.195),
        ],
        pf=0.80,
        pb=0.72,
    )
    rings = []
    for k, z in enumerate(boulder_sec.z):
        ring = boulder_sec.ring(z, 9)
        lumpy = []
        for i, p in enumerate(ring):
            if p.y < -0.07 and abs(p.x) < 0.25 and 0.21 < z < 0.56:
                lumpy.append(p)
                continue
            bump = (
                1.0
                + 0.165 * math.sin(i * 2.4 + k * 1.7)
                + 0.095 * math.cos(i * 3.3 - k * 1.1)
                + (0.065 if (i + k) % 2 == 0 else -0.055)
            )
            dz = 0.024 * math.sin(i * 2.1 + k * 1.3)
            lumpy.append(Vector((p.x * bump, 0.02 + (p.y - 0.02) * bump, p.z + dz)))
        rings.append(lumpy)

    rock.loft(
        rings,
        lambda k, i: "stone_hi" if (k >= 3 and (k + i) % 3 == 0) else ("stone_dk" if (k <= 1 or (k + i) % 3 == 2) else "stone"),
        cap_start="stone_deep",
        cap_end="granite_ridge",
    )

    # Signature Geodude expressive rocky V-brow, angular torso rock slabs & chiseled jaw framing Joe's face
    rock.tag = "body"
    # Central glabella rock keystone sealing the V-brow cleanly above Joe's forehead
    glab_pts = [
        Vector((-0.024, -0.256, 0.518)),
        Vector((0.0, -0.264, 0.506)),
        Vector((0.024, -0.256, 0.518)),
        Vector((0.020, -0.228, 0.574)),
        Vector((-0.020, -0.228, 0.574)),
    ]
    rock.bevel_plate(glab_pts, Vector((0.0, 0.046, 0.012)), "granite_ridge", "stone_dk", "stone_hi", bevel=0.26)
    for side in (1, -1):
        brow_pts = [
            Vector((0.000 * side, -0.260, 0.506)),
            Vector((0.124 * side, -0.222, 0.562)),
            Vector((0.220 * side, -0.140, 0.568)),
            Vector((0.208 * side, -0.096, 0.628)),
            Vector((0.114 * side, -0.166, 0.630)),
            Vector((0.000 * side, -0.222, 0.564)),
        ]
        rock.bevel_plate(
            brow_pts,
            Vector((0.012 * side, 0.046, 0.016)),
            "granite_ridge",
            "stone_dk",
            "stone_hi",
            bevel=0.26,
        )
        # Bold cleaved craggy cheek/temple slabs breaking up the outer torso silhouette
        cheek_pts = [
            Vector((0.178 * side, -0.202, 0.442)),
            Vector((0.262 * side, -0.136, 0.440)),
            Vector((0.270 * side, -0.120, 0.332)),
            Vector((0.188 * side, -0.194, 0.324)),
        ]
        rock.bevel_plate(
            cheek_pts,
            Vector((-0.022 * side, 0.040, 0.0)),
            "stone_hi",
            "stone_dk",
            "stone",
            bevel=0.28,
        )
        temple_slab = [
            Vector((0.194 * side, -0.146, 0.580)),
            Vector((0.296 * side, -0.072, 0.564)),
            Vector((0.322 * side, 0.048, 0.520)),
            Vector((0.232 * side, 0.030, 0.618)),
        ]
        rock.bevel_plate(
            temple_slab,
            Vector((-0.024 * side, 0.014, -0.028)),
            "stone_hi" if side == 1 else "granite_ridge",
            "stone_dk",
            "stone",
            bevel=0.28,
        )
    # Sculpted craggy faceted lower jaw/chin ridge blending naturally beneath Joe's face
    chin_pts = [
        Vector((-0.156, -0.188, 0.258)),
        Vector((-0.064, -0.238, 0.232)),
        Vector((0.064, -0.238, 0.232)),
        Vector((0.156, -0.188, 0.258)),
        Vector((0.126, -0.166, 0.206)),
        Vector((0.0, -0.212, 0.186)),
        Vector((-0.126, -0.166, 0.206)),
    ]
    rock.bevel_plate(chin_pts, Vector((0.0, 0.048, -0.012)), "stone_dk", "stone_deep", "stone", bevel=0.26)
    # Asymmetric cleaved granite crown & lower-cheek rock blocks breaking up the round ball silhouette
    rock.octa((0.08, -0.01, 0.642), 0.168, 0.138, 0.082, "granite_ridge")
    rock.octa((-0.11, 0.03, 0.628), 0.154, 0.132, 0.078, "stone_hi")
    rock.octa((0.225, -0.05, 0.275), 0.115, 0.105, 0.095, "stone_dk")
    rock.octa((-0.235, -0.03, 0.305), 0.118, 0.108, 0.098, "granite_ridge")

    # Solidly anchored boulder shoulder mounds bridging torso cleanly into craggy muscular arms
    for side in (1, -1):
        rock.sphere((0.278 * side, 0.02, 0.426), 0.128, 0.124, 0.124, "stone", segs=8, rings=5)
        rock.octa((0.294 * side, 0.026, 0.452), 0.112, 0.104, 0.104, "granite_ridge")
        # Chiseled shoulder socket bevel ridge anchoring arm root into torso wall
        sh_pts = [
            Vector((0.245 * side, -0.068, 0.470)),
            Vector((0.305 * side, -0.044, 0.506)),
            Vector((0.318 * side, 0.066, 0.494)),
            Vector((0.255 * side, 0.088, 0.432)),
        ]
        rock.bevel_plate(sh_pts, Vector((-0.032 * side, 0.0, -0.018)), "stone_hi", "stone_dk", "stone", bevel=0.28)

    # Stratified granite back/flank rock ridges & mineral fissures
    for pos, rx, ry, rz, pk in (
        ((0.0, 0.24, 0.43), 0.195, 0.125, 0.165, "stone_dk"),
        ((0.21, 0.18, 0.36), 0.118, 0.125, 0.125, "granite_ridge"),
        ((-0.21, 0.18, 0.36), 0.118, 0.125, 0.125, "stone_dk"),
    ):
        rock.octa(pos, rx, ry, rz, pk)
    for f_pts in (
        [Vector((-0.18, 0.22, 0.50)), Vector((0.02, 0.28, 0.44)), Vector((0.19, 0.21, 0.38))],
        [Vector((-0.24, 0.12, 0.33)), Vector((-0.05, 0.26, 0.28)), Vector((0.14, 0.24, 0.24))],
    ):
        rock.limb([(p, 0.012, 0.010) for p in f_pts], "fissure", segs=5, cap_start="fissure", cap_end="fissure", smooth_path=False)

    core.finalize(rock, mat_pal, col, seed=55, jitter=0.040, shade_min=0.72)

    # 2) Heavy craggy faceted muscular stone arms anchored solidly & flexing upward like 074_bouldajoe.png
    arms = core.Part("Bouldajoe_Arms")
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        arms.tag = tag
        # Armored craggy rock deltoid cap seating deeply into torso shoulder socket
        arms.sphere((0.306 * side, 0.02, 0.43), 0.122, 0.118, 0.120, "stone", segs=6, rings=5)
        arms.octa((0.322 * side, 0.02, 0.448), 0.112, 0.106, 0.110, "granite_ridge")

        # Deeply craggy 6-seg faceted upper arm: pinched shoulder tendon -> bulging angular bicep -> elbow
        arms.limb(
            [
                ((0.318 * side, 0.02, 0.428), 0.090, 0.092),
                ((0.415 * side, 0.00, 0.392), 0.114, 0.108),
                ((0.478 * side, -0.018, 0.362), 0.136, 0.120),
                ((0.535 * side, -0.030, 0.338), 0.120, 0.110),
                ((0.592 * side, -0.042, 0.312), 0.086, 0.088),
            ],
            lambda k, i: "granite_ridge" if (k in (1, 2) and i in (1, 2)) else ("stone_dk" if i in (4, 5) else "stone"),
            segs=6,
            cap_start="stone_dk",
            cap_end="stone_hi",
        )
        # Sharp craggy bicep peak & elbow rock spur facets
        arms.octa((0.476 * side, -0.024, 0.412), 0.096, 0.082, 0.078, "stone_hi")
        arms.octa((0.614 * side, -0.022, 0.296), 0.118, 0.112, 0.114, "stone_dk")
        arms.octa((0.632 * side, -0.018, 0.288), 0.086, 0.082, 0.084, "granite_ridge")

        # Deeply faceted muscular rock forearm: elbow exit -> broad craggy ridge -> chiseled wrist
        arms.limb(
            [
                ((0.590 * side, -0.060, 0.320), 0.090, 0.090),
                ((0.600 * side, -0.118, 0.386), 0.134, 0.120),
                ((0.584 * side, -0.168, 0.432), 0.126, 0.114),
                ((0.542 * side, -0.222, 0.472), 0.098, 0.096),
            ],
            lambda k, i: "stone_hi" if (k == 1 and i in (0, 1, 5)) else ("stone_dk" if i in (2, 3) else "stone"),
            segs=6,
            cap_start="stone",
            cap_end="stone",
        )
        arms.octa((0.626 * side, -0.138, 0.408), 0.082, 0.090, 0.084, "granite_ridge")

        # Cohesive heavy sculpted 5-fingered raised stone fist with chunkier rock knuckles
        fx, fy, fz = 0.52 * side, -0.27, 0.49
        fist_eul = (-0.14, 0.10 * side, 0.54 * side)
        fist_rot = Euler(fist_eul, "XYZ").to_matrix()
        arms.box((fx, fy, fz), 0.196, 0.170, 0.156, "stone", rot_euler=fist_eul)
        # Bold faceted knuckle ridge cap integrated seamlessly over top-front of palm
        knuckle_bar = Vector((fx, fy, fz)) + fist_rot @ Vector((0.0, -0.032, 0.060))
        arms.box(knuckle_bar, 0.198, 0.126, 0.064, "granite_ridge", rot_euler=fist_eul)

        # 4 tightly-packed curled multi-joint stone fingers with chunky boulder knuckle bosses
        for i, (lat_off, len_mul) in enumerate(((-0.062, 0.98), (-0.021, 1.06), (0.021, 1.00), (0.062, 0.88))):
            f_pal = "stone_hi" if i in (0, 1) else ("stone" if i == 2 else "stone_dk")
            k_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-lat_off * side, -0.078, 0.052))
            f1_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-lat_off * side, -0.092, 0.004))
            f2_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-lat_off * side, -0.080, -0.042))
            arms.octa(k_pos, 0.038, 0.038, 0.034, "granite_ridge")
            arms.box(
                f1_pos,
                0.048,
                0.072 * len_mul,
                0.064,
                f_pal,
                rot_euler=(0.35, 0.10 * side, 0.54 * side),
            )
            arms.box(
                f2_pos,
                0.044,
                0.062 * len_mul,
                0.054,
                "stone_dk" if i >= 2 else "stone",
                rot_euler=(-0.45, 0.10 * side, 0.54 * side),
            )

        # Chunkier opposable stone thumb & thumb knuckle wrapping tightly across inner fist
        th1_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-0.086 * side, -0.034, 0.016))
        th2_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-0.052 * side, -0.082, -0.010))
        arms.octa(th1_pos + fist_rot @ Vector((-0.010 * side, -0.014, 0.020)), 0.036, 0.036, 0.034, "stone_hi")
        arms.box(th1_pos, 0.064, 0.100, 0.066, "granite_ridge", rot_euler=(0.24, 0.18 * side, -0.15 * side))
        arms.box(th2_pos, 0.056, 0.074, 0.056, "stone", rot_euler=(0.15, 0.10 * side, -0.45 * side))

    core.finalize(arms, mat_pal, col, seed=56, jitter=0.036, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.03, 0.28), (0.0, 0.03, 0.66)),
        ("Head", "Body", (0.0, -0.14, 0.34), (0.0, -0.14, 0.56)),
        ("Arm.L", "Body", (0.31, 0.02, 0.43), (0.52, -0.27, 0.49)),
        ("Arm.R", "Body", (-0.31, 0.02, 0.43), (-0.52, -0.27, 0.49)),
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
# 6. AEROJOE (Flying) â€” ~1.12 m Pidgey-style plump songbird with 3-feather crest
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
        "brown": "#b88854",
        "choc": "#6e4c2e",
        "feather_band": "#8c633b",
        "cream": "#f5ebd2",
        "cream_sh": "#e2d4b5",
        "beak": "#d8a084",
        "beak_dk": "#b87e64",
        "foot": "#d9a88c",
        "talon_claw": "#3b2c22",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Aerojoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Aerojoe_Face")

    head_c = (0.0, -0.156, 0.684)
    head_rad = (0.162, 0.162, 0.148)

    body = core.Part("Aerojoe_Body")
    # Rounded avian head with flush Joe face (zero porthole rim)
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Aerojoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="brown",
        pal_rim=None,
        face_scale=(0.82, 0.78),
        tag="head",
        segs=14,
        rings=8,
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

    # Cream cheek-crest collar, crisp dark eye-mask streak, clean beak strictly below chin, & bold 3-feather crest
    body.tag = "head"
    body.sphere((0.0, -0.200, 0.576), 0.092, 0.086, 0.042, "cream", segs=12, rings=6)
    # Clean sculpted two-part hooked avian beak strictly below Joe's chin (z <= 0.590, zero face occlusion)
    prev_mk = body.mat_kind
    body.mat_kind = "gloss"
    body.limb(
        [
            ((0.0, -0.266, 0.588), 0.040, 0.024),
            ((0.0, -0.326, 0.578), 0.026, 0.018),
            ((0.0, -0.368, 0.554), 0.005, 0.004),
        ],
        "beak",
        segs=6,
        cap_start="beak_dk",
        cap_end="beak",
        up_hint=Vector((0.0, 0.0, 1.0)),
    )
    body.limb(
        [
            ((0.0, -0.266, 0.564), 0.030, 0.013),
            ((0.0, -0.314, 0.562), 0.019, 0.009),
            ((0.0, -0.340, 0.564), 0.005, 0.003),
        ],
        "beak_dk",
        segs=6,
        cap_start="beak_dk",
        cap_end="beak_dk",
        up_hint=Vector((0.0, 0.0, 1.0)),
    )
    body.mat_kind = prev_mk

    # Plump cream cheek plumage, sharp dark Pidgey cheek-mask streaks, & sweeping cream brow plumes
    for side in (1, -1):
        body.sphere((0.118 * side, -0.158, 0.608), 0.054, 0.054, 0.044, "cream", segs=8, rings=4)
        _add_rounded_feather(
            body,
            Vector((0.120 * side, -0.162, 0.618)),
            Vector((0.154 * side, -0.108, 0.650)),
            Vector((0.158 * side, -0.036, 0.680)),
            0.062,
            0.070,
            0.022,
            "cream",
            "cream_sh",
            up_hint=Vector((side, -0.2, 0.3)).normalized(),
        )
        # Signature sharp dark chocolate Pidgey eye-to-cheek mask streak hugging outer skull surface
        _add_curved_blade(
            body,
            Vector((0.106 * side, -0.276, 0.688)),
            Vector((0.160 * side, -0.178, 0.670)),
            Vector((0.158 * side, -0.030, 0.646)),
            0.054,
            0.062,
            0.022,
            "choc",
            "choc",
            up_hint=Vector((side * 0.75, -0.60, 0.25)).normalized(),
        )
        _add_curved_blade(
            body,
            Vector((0.116 * side, -0.252, 0.652)),
            Vector((0.158 * side, -0.152, 0.630)),
            Vector((0.148 * side, -0.044, 0.612)),
            0.042,
            0.046,
            0.018,
            "choc",
            "choc",
            up_hint=Vector((side * 0.75, -0.60, 0.20)).normalized(),
        )
        # Sweeping cream brow-crest plumes framing temples cleanly above Joe's brows (z >= 0.748)
        _add_rounded_feather(
            body,
            Vector((0.058 * side, -0.244, 0.750)),
            Vector((0.120 * side, -0.132, 0.824)),
            Vector((0.152 * side, 0.022, 0.884)),
            0.078,
            0.092,
            0.028,
            "cream",
            "cream_sh",
            up_hint=Vector((0.2 * side, -0.4, 0.9)).normalized(),
        )

    # Fuller multi-tufted swept-back Pidgey crown crest rising cleanly over rounded crown
    for ox, oy, oz, mx, my, mz, tx, ty, tz, wb, wm, th, pk_top, pk_bot in (
        (0.0, -0.200, 0.796, 0.0, -0.076, 0.924, 0.0, 0.122, 1.015, 0.120, 0.140, 0.042, "brown", "choc"),
        (0.036, -0.174, 0.808, 0.062, -0.036, 0.928, 0.066, 0.142, 0.988, 0.084, 0.094, 0.032, "brown", "choc"),
        (-0.036, -0.174, 0.808, -0.062, -0.036, 0.928, -0.066, 0.142, 0.988, 0.084, 0.094, 0.032, "brown", "choc"),
        (0.062, -0.190, 0.786, 0.096, -0.076, 0.888, 0.124, 0.090, 0.946, 0.076, 0.088, 0.030, "cream", "brown"),
        (-0.062, -0.190, 0.786, -0.096, -0.076, 0.888, -0.124, 0.090, 0.946, 0.076, 0.088, 0.030, "cream", "brown"),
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

    # Smooth feathered neck plumage collar sealing forward-leaning avian head into proud cream breast
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.51, -0.108, 0.156, 0.138, 0.156),
            (0.57, -0.124, 0.136, 0.122, 0.138),
            (0.63, -0.140, 0.118, 0.106, 0.120),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft(
        [neck_sec.ring(z, 12) for z in neck_sec.z],
        lambda _k, i: "cream" if i in (10, 11, 0, 1) else "brown",
        cap_start="brown",
        cap_end="brown",
    )

    # Sleeker horizontal-leaning songbird torso (~40 deg forward tilt, proud breast, tapered tail rump, zero belly strips)
    torso_sec = core.Sec(
        [
            (0.24, 0.210, 0.092, 0.096, 0.112),
            (0.27, 0.142, 0.152, 0.160, 0.172),
            (0.32, 0.058, 0.204, 0.216, 0.212),
            (0.38, -0.016, 0.224, 0.232, 0.216),
            (0.45, -0.068, 0.210, 0.212, 0.198),
            (0.51, -0.098, 0.178, 0.172, 0.174),
            (0.56, -0.116, 0.148, 0.138, 0.148),
        ],
        pf=0.90,
        pb=1.0,
    )
    rings = [torso_sec.ring(z, 14) for z in torso_sec.z]

    def pidgey_torso_pal(k: int, i: int) -> str:
        if i in (12, 13, 0, 1) or (k <= 4 and i in (11, 2)):
            return "cream_sh" if k == 0 else "cream"
        if i in (6, 7) and k >= 1:
            return "choc"
        return "brown"

    body.loft(rings, pidgey_torso_pal, cap_start="cream_sh", cap_end="brown")

    # Smooth lower breast contour without horizontal skirt strip (016_aerojoe.png)
    # (Integrated clean loft belly already transitions smoothly into cream_sh underside)

    # Sharper folded brown wings hugging the sleeker tilted torso with pointed primary tips
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = "body"
        body.sphere((0.156 * side, -0.056, 0.464), 0.082, 0.094, 0.076, "brown", segs=10, rings=6)
        body.tag = tag
        wing_shell = [
            ((0.160 * side, -0.056, 0.470), 0.058, 0.084),
            ((0.214 * side, 0.016, 0.422), 0.052, 0.098),
            ((0.220 * side, 0.114, 0.368), 0.044, 0.088),
            ((0.188 * side, 0.226, 0.312), 0.030, 0.064),
            ((0.142 * side, 0.336, 0.264), 0.012, 0.028),
        ]
        body.limb(
            wing_shell,
            lambda k, i: "cream" if (k >= 11 and i in (2, 3, 4)) else ("choc" if k >= 11 else "brown"),
            segs=8,
            cap_start="brown",
            cap_end="cream",
            up_hint=Vector((0.0, 0.0, 1.0)),
            smooth_path=True,
        )
        # 5 sharper pointed primary flight feathers sweeping back along the tilted wing edge
        for idx in range(5):
            u = idx / 4.0
            bx = (0.204 - u * 0.032) * side
            by = 0.104 + u * 0.072
            bz = 0.376 - u * 0.040
            tx = (0.172 - u * 0.038) * side
            ty = 0.354 + u * 0.062
            tz = 0.266 - u * 0.046
            _add_curved_blade(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5 + 0.014 * side, (by + ty) * 0.5, (bz + tz) * 0.5 + 0.012)),
                Vector((tx, ty, tz)),
                0.064,
                0.068,
                0.020,
                "cream" if idx >= 3 else ("feather_band" if idx >= 1 else "brown"),
                "cream_sh",
                up_hint=Vector((side * 0.86, 0.18, 0.45)).normalized(),
            )
        # 4 sharper overlapping dark-brown upper covert feathers sculpting crisp folded wing shoulder
        for idx in range(4):
            u = idx / 3.0
            bx = (0.168 + u * 0.026) * side
            by = -0.052 + u * 0.048
            bz = 0.474 - u * 0.032
            tx = (0.204 + (1.0 - u) * 0.016) * side
            ty = 0.162 + u * 0.052
            tz = 0.372 - u * 0.038
            _add_curved_blade(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5 + 0.016 * side, (by + ty) * 0.5, (bz + tz) * 0.5 + 0.012)),
                Vector((tx, ty, tz)),
                0.068,
                0.074,
                0.020,
                "brown" if idx % 2 == 0 else "choc",
                "feather_band",
                up_hint=Vector((side * 0.86, 0.18, 0.45)).normalized(),
            )

    # Broader, crisper fanned chestnut-brown tail feathers sweeping up-and-back from tapered rump
    body.tag = "tail"
    for idx, (p_top, p_bot) in enumerate(
        (
            ("brown", "feather_band"),
            ("feather_band", "brown"),
            ("brown", "feather_band"),
            ("feather_band", "brown"),
            ("brown", "feather_band"),
        )
    ):
        ang = (idx - 2) * 0.29
        tx = math.sin(ang) * 0.31
        ty = 0.62 + math.cos(ang) * 0.075
        tz = 0.405 - abs(idx - 2) * 0.016
        roll_u = Vector((0.42 * math.sin(ang), 0.0, 0.90)).normalized()
        _add_rounded_feather(
            body,
            Vector((tx * 0.18, 0.225, 0.268)),
            Vector((tx * 0.58, 0.435, 0.342)),
            Vector((tx, ty, tz)),
            0.112,
            0.146,
            0.038,
            p_top,
            p_bot,
            up_hint=roll_u,
        )
    for idx, (p_top, p_bot) in enumerate(
        (
            ("choc", "brown"),
            ("brown", "feather_band"),
            ("choc", "brown"),
            ("brown", "feather_band"),
        )
    ):
        ang = (idx - 1.5) * 0.26
        tx = math.sin(ang) * 0.24
        ty = 0.52 + math.cos(ang) * 0.060
        tz = 0.432 - abs(idx - 1.5) * 0.012
        roll_u = Vector((0.38 * math.sin(ang), 0.0, 0.92)).normalized()
        _add_rounded_feather(
            body,
            Vector((tx * 0.20, 0.225, 0.298)),
            Vector((tx * 0.60, 0.385, 0.376)),
            Vector((tx, ty, tz)),
            0.100,
            0.124,
            0.034,
            p_top,
            p_bot,
            up_hint=roll_u,
        )

    # Plump feathered thigh puffs, angled songbird tarsi & 3-forward + rear glossy hooked talons grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.098 * side, 0.012, 0.276), 0.068, 0.072, 0.064, "cream_sh", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.098 * side, 0.012, 0.278), 0.062, 0.066),
                ((0.105 * side, 0.022, 0.185), 0.044, 0.046),
            ],
            "brown",
            segs=8,
            cap_start="cream_sh",
            cap_end="brown",
        )
        body.limb(
            [
                ((0.105 * side, 0.022, 0.195), 0.026, 0.026),
                ((0.105 * side, 0.034, 0.100), 0.020, 0.022),
                ((0.105 * side, -0.008, 0.022), 0.020, 0.024),
            ],
            "foot",
            segs=8,
            cap_start="foot",
            cap_end="foot",
        )
        prev_mk = body.mat_kind
        for ang in (-0.38, 0.0, 0.38):
            dx = math.sin(ang) * 0.060
            dy = -0.070 * math.cos(ang)
            mid_pt = Vector((0.105 * side + dx * 0.56, -0.012 + dy * 0.56, 0.022))
            tip_pt = Vector((0.105 * side + dx, -0.012 + dy, 0.014))
            body.limb(
                [((0.105 * side, -0.012, 0.020), 0.014, 0.014), (mid_pt, 0.011, 0.011), (tip_pt, 0.009, 0.009)],
                "foot",
                segs=5,
                cap_end="foot",
            )
            body.mat_kind = "gloss"
            hook_mid = Vector((0.105 * side + dx * 1.15, -0.012 + dy * 1.18, 0.012))
            hook_tip = Vector((0.105 * side + dx * 1.28, -0.012 + dy * 1.32, 0.002))
            body.limb(
                [(tip_pt, 0.009, 0.009), (hook_mid, 0.006, 0.006), (hook_tip, 0.002, 0.002)],
                "talon_claw",
                segs=5,
                cap_start="talon_claw",
                cap_end="talon_claw",
                smooth_path=False,
            )
            body.mat_kind = prev_mk
        rear_mid = Vector((0.105 * side, 0.030, 0.020))
        rear_tip = Vector((0.105 * side, 0.062, 0.013))
        body.limb(
            [((0.105 * side, 0.006, 0.020), 0.013, 0.013), (rear_mid, 0.010, 0.010), (rear_tip, 0.008, 0.008)],
            "foot",
            segs=5,
            cap_end="foot",
        )
        body.mat_kind = "gloss"
        body.limb(
            [
                (rear_tip, 0.008, 0.008),
                ((0.105 * side, 0.076, 0.010), 0.005, 0.005),
                ((0.105 * side, 0.086, 0.002), 0.002, 0.002),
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
        ("Root", None, (0.0, 0.03, 0.26), (0.0, 0.01, 0.40)),
        ("Body", "Root", (0.0, 0.01, 0.38), (0.0, -0.105, 0.56)),
        ("Head", "Body", (0.0, -0.125, 0.57), (0.0, -0.156, 0.82)),
        ("Wing.L", "Body", (0.168, -0.056, 0.470), (0.18, 0.26, 0.29)),
        ("Wing.R", "Body", (-0.168, -0.056, 0.470), (-0.18, 0.26, 0.29)),
        ("Tail", "Root", (0.0, 0.225, 0.278), (0.0, 0.50, 0.38)),
        ("Leg.L", "Root", (0.098, 0.012, 0.278), (0.105, -0.008, 0.022)),
        ("Leg.R", "Root", (-0.098, 0.012, 0.278), (-0.105, -0.008, 0.022)),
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
