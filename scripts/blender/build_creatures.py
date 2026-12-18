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
                face_pal = pal_e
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
    """Build a crisp multi-layered flame: 8-seg inner core, 7 swirling tongues & ember wisps."""
    prev_kind = part.mat_kind
    prev_tag = part.tag
    part.mat_kind = "emissive"
    if tag_core:
        part.tag = tag_core
    bx, by, bz = base
    # 8-seg crisp low-poly inner teardrop core
    in_sec = core.Sec(
        [
            (bz + height * 0.01, by - radius * 0.08, radius * 0.44, radius * 0.44, radius * 0.44),
            (bz + height * 0.24, by - radius * 0.11, radius * 0.58, radius * 0.58, radius * 0.54),
            (bz + height * 0.52, by - radius * 0.07, radius * 0.36, radius * 0.36, radius * 0.34),
            (bz + height * 0.75, by - radius * 0.02, radius * 0.14, radius * 0.14, radius * 0.14),
        ]
    )
    in_rings = [[Vector((p.x + bx, p.y, p.z)) for p in in_sec.ring(z, 8)] for z in in_sec.z]
    in_vr = part.loft(in_rings, pal_in, cap_start=pal_in)
    part.fan(in_vr[-1], Vector((bx + radius * 0.04, by + radius * 0.04, bz + height * 0.88)), pal_in)

    # 7 swirling tapered outer flame tongues cupping the core
    tongue_specs = [
        (0.0, 1.06, 0.72, 0.24, 0.28),
        (0.88, 0.94, 0.64, 0.30, 0.32),
        (-0.88, 0.90, 0.64, -0.28, 0.32),
        (1.78, 0.78, 0.56, 0.34, 0.34),
        (-1.78, 0.76, 0.56, -0.32, 0.34),
        (2.58, 0.62, 0.46, 0.24, 0.28),
        (-2.58, 0.60, 0.46, -0.24, 0.28),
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
        b_pt = Vector((bx + sx * radius * r_mul, by + cy * radius * r_mul * 0.7, bz + height * 0.02))
        m_pt = Vector((bx + sx_m * radius * 0.68, by + cy_m * radius * 0.52, bz + height * 0.46 * h_mul))
        t_pt = Vector((bx + sx_t * radius * 0.16, by + cy_t * radius * 0.12, bz + height * h_mul))
        mid_pal = "flame_mid" if ("flame_mid" in core.PALETTE and abs(ang) > 0.4) else pal_out
        _add_curved_blade(
            part,
            b_pt,
            m_pt,
            t_pt,
            radius * w_mul,
            radius * w_mul * 1.10,
            radius * 0.26,
            mid_pal,
            pal_in if abs(ang) < 1.0 else pal_out,
            up_hint=Vector((0, -1, 0)),
        )

    # Subtle ember wisps nestled close to upper flame silhouette
    if tag_outer:
        part.tag = tag_outer
    for wx, wy, wz, wr, wh, w_pal in (
        (radius * 0.28, radius * 0.08, height * 0.72, radius * 0.08, height * 0.14, pal_in),
        (-radius * 0.30, -radius * 0.04, height * 0.66, radius * 0.075, height * 0.13, pal_out),
    ):
        w_base = Vector((bx + wx, by + wy, bz + wz))
        part.sphere(w_base, wr, wr, wr * 1.15, w_pal, segs=5, rings=4)
        part.cone(w_base + Vector((0, 0, wr * 0.4)), w_base + Vector((wx * 0.12, wy * 0.12, wh)), wr * 0.62, w_pal, segs=5)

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

    core.export_model(arm, core.OBJECTS, blend_path, glb_path)
    core.render_preview_sheet(preview_path, target_z=target_z, ortho_scale=ortho_scale, face_target=face_target, face_ortho=face_ortho)


# ======================================================================================
# 1. PYROJOE (Fire) — ~1.06 m bipedal flame lizard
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

    head_c = (0.0, -0.048, 0.742)
    head_rad = (0.158, 0.168, 0.150)

    body = core.Part("Pyrojoe_Body")
    # True sculpted low-poly Charmander lizard-dino cranium + flush Joe face (zero tall human hoodie)
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Pyrojoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="orange",
        pal_rim="orange_dk",
        face_scale=(0.74, 0.76),
        tag="head",
        segs=14,
        rings=8,
        rim_width=0.012,
        protrude=0.009,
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

    # Subtle lizard-dino lower snout/jaw contour & smooth cheek fullness (tucked below face plate, never occluding Joe)
    body.tag = "head"
    body.sphere((0.0, -0.072, 0.664), 0.136, 0.146, 0.070, "orange", segs=12, rings=6)
    body.sphere((0.0, -0.110, 0.648), 0.094, 0.098, 0.044, "orange", segs=10, rings=5)

    # Slender anatomical neck bridge curving Charmander head smoothly into shoulders (orange throat, strip-free)
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.57, -0.018, 0.112, 0.098, 0.114),
            (0.62, -0.028, 0.102, 0.090, 0.106),
            (0.68, -0.042, 0.096, 0.086, 0.102),
        ],
        pf=0.92,
        pb=1.0,
    )
    body.loft(
        [neck_sec.ring(z, 12) for z in neck_sec.z],
        lambda _k, i: "orange_dk" if i in (5, 6) else "orange",
        cap_start="orange",
        cap_end="orange",
    )

    # Pear-shaped segs=12 salamander torso: narrower shoulders, plump pear belly, symmetric tapered cream front
    torso_sec = core.Sec(
        [
            (0.17, 0.032, 0.132, 0.122, 0.142),
            (0.24, 0.028, 0.194, 0.180, 0.198),
            (0.32, 0.022, 0.214, 0.198, 0.214),
            (0.40, 0.014, 0.200, 0.184, 0.200),
            (0.48, 0.004, 0.168, 0.152, 0.172),
            (0.54, -0.008, 0.136, 0.122, 0.142),
            (0.59, -0.018, 0.112, 0.098, 0.116),
        ],
        pf=0.88,
        pb=1.0,
    )
    rings = [torso_sec.ring(z, 12) for z in torso_sec.z]

    def pyro_torso_pal(k: int, i: int) -> str:
        if k in (1, 2) and i in (10, 11, 0, 1):
            return "cream"
        if k in (0, 3, 4) and i in (11, 0):
            return "cream"
        return "orange_dk" if i in (4, 5, 6, 7) else "orange"

    body.loft(rings, pyro_torso_pal, cap_start="orange_dk", cap_end="orange")

    # Plump curved thigh haunches -> bent knees -> 10-seg arched 3-clawed salamander feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.124 * side, 0.016, 0.276), 0.100, 0.114, 0.100, "orange", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.124 * side, 0.014, 0.274), 0.094, 0.106),
                ((0.156 * side, -0.042, 0.168), 0.072, 0.082),
                ((0.158 * side, 0.008, 0.090), 0.056, 0.062),
                ((0.158 * side, -0.016, 0.038), 0.052, 0.060),
            ],
            lambda k, _i: "orange" if k <= 1 else "orange_dk",
            segs=8,
            cap_start="orange",
            cap_end="orange",
        )
        _add_arched_paw(
            body,
            0.158 * side,
            -0.058,
            0.0,
            0.120,
            0.164,
            0.064,
            "orange",
            "claw",
            claw_count=3,
            claw_len=0.048,
            claw_r=0.014,
            toe_pal="orange_hi",
        )

    # Expressive outstretched/bent salamander guard arms + sculpted 3-clawed hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.118 * side, -0.010, 0.542), 0.062, 0.062, 0.060, "orange", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.132 * side, -0.014, 0.538), 0.056, 0.056, 0.054, "orange", segs=8, rings=5)
        body.limb(
            [
                ((0.118 * side, -0.012, 0.540), 0.050, 0.050),
                ((0.206 * side, -0.042, 0.495), 0.045, 0.045),
                ((0.224 * side, -0.115, 0.462), 0.038, 0.036),
                ((0.200 * side, -0.168, 0.446), 0.032, 0.030),
            ],
            "orange",
            segs=8,
            cap_start="orange",
            cap_end="orange_hi",
        )
        body.sculpted_claw_hand(
            wrist=(0.200 * side, -0.168, 0.446),
            forward=(-0.22 * side, -0.94, -0.20),
            up=(0.12 * side, -0.20, 0.97),
            side=(0.94 * side, -0.24 * side, 0.0),
            radius=0.034,
            pal_hand="orange_hi",
            pal_claw="claw",
            fingers=3,
        )

    # Smoothly curved S-tapered tail + cream underside + vibrant multi-layered emissive flame
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.10, 0.280), 0.106, 0.106),
            ((0.0, 0.22, 0.240), 0.084, 0.084),
            ((0.0, 0.35, 0.252), 0.066, 0.066),
            ((0.0, 0.45, 0.315), 0.052, 0.052),
        ],
        lambda _k, i: "cream_sh" if i in (5, 6, 7) else "orange",
        segs=8,
        cap_start="orange_dk",
        cap_end="orange",
        smooth_path=True,
    )
    body.tag = "tail2"
    body.tail(
        [
            ((0.0, 0.43, 0.305), 0.052, 0.052),
            ((0.0, 0.52, 0.400), 0.040, 0.040),
            ((0.0, 0.575, 0.495), 0.030, 0.030),
            ((0.0, 0.59, 0.575), 0.022, 0.022),
        ],
        lambda _k, i: "cream" if i in (5, 6, 7) else "orange_hi",
        segs=8,
        cap_start="orange",
        cap_end="flame_out",
        smooth_path=True,
    )
    _add_layered_flame(
        body,
        Vector((0.0, 0.59, 0.565)),
        height=0.29,
        radius=0.128,
        pal_out="flame_out",
        pal_in="flame_in",
        tag_core="flame_a",
        tag_outer="flame_b",
    )

    core.finalize(body, mat_pal, col, seed=11, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.42)),
        ("Body", "Root", (0.0, 0.0, 0.42), (0.0, -0.02, 0.61)),
        ("Head", "Body", (0.0, -0.035, 0.62), (0.0, -0.048, 0.89)),
        ("Tail1", "Root", (0.0, 0.12, 0.28), (0.0, 0.45, 0.315)),
        ("Tail2", "Tail1", (0.0, 0.45, 0.315), (0.0, 0.59, 0.575)),
        ("FlameA", "Tail2", (0.0, 0.59, 0.565), (0.0, 0.59, 0.80)),
        ("FlameB", "Tail2", (0.0, 0.59, 0.565), (0.0, 0.59, 0.80)),
        ("Arm.L", "Body", (0.135, -0.02, 0.54), (0.200, -0.168, 0.446)),
        ("Arm.R", "Body", (-0.135, -0.02, 0.54), (-0.200, -0.168, 0.446)),
        ("Leg.L", "Root", (0.116, 0.014, 0.28), (0.156, -0.02, 0.04)),
        ("Leg.R", "Root", (-0.116, 0.014, 0.28), (-0.156, -0.02, 0.04)),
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
# 2. BULBAJOE (Grass) — ~0.90 m quadruped sprout dino with back bulb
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

    head_c = (0.0, -0.255, 0.365)
    head_rad = (0.215, 0.175, 0.145)

    body = core.Part("Bulbajoe_Body")
    # True wide, low-slung toad cranium (rx > rz) with flush Joe face (zero tall human hoodie)
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Bulbajoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="teal",
        pal_rim="teal_dk",
        face_scale=(0.60, 0.80),
        tag="head",
        segs=14,
        rings=8,
        rim_width=0.012,
        protrude=0.009,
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

    # Broad toad cheek fullness, chunky triangular frog-dino ear-horns & flush forehead spots
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.150 * side, -0.235, 0.340), 0.072, 0.076, 0.064, "teal", segs=8, rings=5)
        body.limb(
            [
                ((0.148 * side, -0.225, 0.456), 0.066, 0.070),
                ((0.172 * side, -0.205, 0.526), 0.042, 0.046),
                ((0.188 * side, -0.185, 0.576), 0.012, 0.014),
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
        (
            [_toad_pt(-12, 42), _toad_pt(10, 40), _toad_pt(18, 56), _toad_pt(2, 68), _toad_pt(-15, 58)],
            Vector((0.0, -0.003, 0.004)),
        ),
        (
            [_toad_pt(25, 36), _toad_pt(42, 38), _toad_pt(46, 56), _toad_pt(28, 58)],
            Vector((0.003, -0.003, 0.004)),
        ),
        (
            [_toad_pt(-42, 38), _toad_pt(-25, 36), _toad_pt(-28, 58), _toad_pt(-46, 56)],
            Vector((-0.003, -0.003, 0.004)),
        ),
    ):
        body.bevel_plate(s_pts, ext_v, "spot", "teal", "spot", bevel=0.22)

    # Wide, thick sloped quadruped neck-shoulder collar sealing toad head smoothly into broad shoulders
    body.tag = "body"
    body.limb(
        [
            ((0.0, -0.19, 0.345), 0.195, 0.140),
            ((0.0, -0.08, 0.338), 0.220, 0.156),
            ((0.0, 0.03, 0.332), 0.236, 0.168),
        ],
        "teal",
        segs=12,
        cap_start="teal",
        cap_end="teal",
    )

    # Sculpted 8-ring segs=12 broad frog-dino quadruped torso (length > height)
    torso_sec = core.Sec(
        [
            (0.15, 0.08, 0.18, 0.24, 0.23),
            (0.20, 0.08, 0.245, 0.310, 0.298),
            (0.26, 0.07, 0.275, 0.345, 0.332),
            (0.32, 0.07, 0.276, 0.348, 0.334),
            (0.38, 0.08, 0.250, 0.312, 0.302),
            (0.43, 0.09, 0.208, 0.258, 0.252),
            (0.47, 0.10, 0.158, 0.195, 0.195),
            (0.50, 0.11, 0.114, 0.140, 0.145),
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

    # Flush beveled teal-green spots conforming tightly to torso flanks & haunches
    spot_specs = [
        (math.radians(20), 0.29, 0.054, 0.042, (0.008, 0.001, 0.002)),
        (math.radians(160), 0.29, 0.056, 0.042, (-0.008, 0.001, 0.002)),
        (math.radians(52), 0.28, 0.050, 0.036, (0.006, 0.006, 0.001)),
        (math.radians(128), 0.28, 0.050, 0.036, (-0.006, 0.006, 0.001)),
        (math.radians(-18), 0.29, 0.042, 0.032, (0.007, -0.004, 0.001)),
    ]
    for th_c, z_c, r_th, r_z, ext_v in spot_specs:
        spot_pts = []
        for k in range(7):
            a = 2.0 * math.pi * k / 7.0
            wob = 1.0 + 0.14 * math.sin(a * 2.0 + th_c)
            th = th_c + math.cos(a) * r_th * wob * 3.6
            zz = z_c + math.sin(a) * r_z * wob
            spot_pts.append(torso_sec.pt(th, zz, grow=-0.003))
        body.bevel_plate(spot_pts, Vector(ext_v), "spot", "teal_dk", "spot", bevel=0.34)

    # Plump tilted-back garlic/onion bulb smoothly blended into the broad back (length > height)
    body.tag = "bulb"
    bulb_sec = core.Sec(
        [
            (0.37, 0.11, 0.210, 0.210, 0.210),
            (0.44, 0.13, 0.252, 0.252, 0.252),
            (0.52, 0.16, 0.240, 0.240, 0.240),
            (0.60, 0.19, 0.190, 0.190, 0.190),
            (0.67, 0.22, 0.118, 0.118, 0.118),
            (0.74, 0.25, 0.052, 0.052, 0.052),
            (0.79, 0.27, 0.018, 0.018, 0.018),
        ]
    )
    bulb_rings = [bulb_sec.ring(z, 12) for z in bulb_sec.z]
    body.loft(
        bulb_rings,
        lambda k, i: "bulb_tip" if k >= 5 else ("bulb_rib" if i % 3 == 0 else ("bulb_hi" if i % 3 == 1 else "bulb")),
        cap_start="bulb",
        cap_end="bulb_tip",
    )
    # Tier 1: 6 broad lower garlic calyx lobes hugging the lower bulb curve
    for i in range(6):
        a = math.radians(i * 60 + 15)
        ca, sa = math.cos(a), math.sin(a)
        inward = Vector((-ca, -sa, 0.30)).normalized()
        _add_curved_blade(
            body,
            Vector((ca * 0.195, 0.12 + sa * 0.195, 0.39)),
            Vector((ca * 0.254, 0.15 + sa * 0.254, 0.49)),
            Vector((ca * 0.200, 0.19 + sa * 0.200, 0.61)),
            0.154,
            0.160,
            0.028,
            "bulb_hi",
            "bulb_rib",
            up_hint=inward,
        )
    # Tier 2: 6 upper hugging petals converging cleanly into the tilted onion-bud apex
    for i in range(6):
        a = math.radians(i * 60 + 45)
        ca, sa = math.cos(a), math.sin(a)
        inward = Vector((-ca, -sa, 0.30)).normalized()
        _add_curved_blade(
            body,
            Vector((ca * 0.175, 0.16 + sa * 0.175, 0.51)),
            Vector((ca * 0.165, 0.21 + sa * 0.165, 0.63)),
            Vector((ca * 0.080, 0.26 + sa * 0.080, 0.75)),
            0.128,
            0.120,
            0.024,
            "bulb_hi",
            "bulb",
            up_hint=inward,
        )
    # Tier 3: 4 tight rounded bud apex petals converging neatly at bulb crown
    for i in range(4):
        a = math.radians(i * 90 + 25)
        ca, sa = math.cos(a), math.sin(a)
        inward = Vector((-ca, -sa, 0.30)).normalized()
        _add_curved_blade(
            body,
            Vector((ca * 0.092, 0.22 + sa * 0.092, 0.65)),
            Vector((ca * 0.060, 0.25 + sa * 0.060, 0.735)),
            Vector((ca * 0.012, 0.275 + sa * 0.012, 0.790)),
            0.078,
            0.066,
            0.020,
            "bulb_tip",
            "bulb_hi",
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

    # Sturdy wide-set quadruped legs with seamless teal upper thigh/shoulder & 10-seg arched clawed paws
    quad_specs = [
        ("leg_fl", 1, True, 0.190, -0.13),
        ("leg_fr", -1, True, 0.190, -0.13),
        ("leg_bl", 1, False, 0.198, 0.25),
        ("leg_br", -1, False, 0.198, 0.25),
    ]
    for tag, side, is_front, lx_abs, ly in quad_specs:
        body.tag = "body"
        body.sphere((lx_abs * 0.84 * side, ly, 0.245), 0.090, 0.094, 0.086, "teal", segs=8, rings=5)
        body.tag = tag
        x0 = lx_abs * 0.86 * side
        x1 = lx_abs * side
        if is_front:
            pts = [
                ((x0, ly, 0.24), 0.080, 0.086),
                ((x1 * 1.04, ly + 0.038, 0.140), 0.064, 0.070),
                ((x1, ly - 0.012, 0.038), 0.058, 0.064),
            ]
        else:
            pts = [
                ((x0, ly, 0.25), 0.094, 0.100),
                ((x1 * 1.04, ly - 0.046, 0.160), 0.070, 0.076),
                ((x1 * 1.02, ly + 0.036, 0.086), 0.058, 0.064),
                ((x1, ly - 0.012, 0.036), 0.056, 0.062),
            ]
        body.limb(pts, lambda k, _i: "teal" if k <= 1 else "teal_dk", segs=8, cap_start="teal", cap_end="teal")
        _add_arched_paw(
            body,
            x1,
            ly - 0.042,
            0.0,
            0.114,
            0.134,
            0.056,
            "teal",
            "claw",
            claw_count=3,
            claw_len=0.042,
            claw_r=0.013,
            toe_pal="teal_hi",
        )

    core.finalize(body, mat_pal, col, seed=22, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.08, 0.25), (0.0, 0.08, 0.40)),
        ("Body", "Root", (0.0, 0.08, 0.32), (0.0, -0.13, 0.36)),
        ("Head", "Body", (0.0, -0.16, 0.34), (0.0, -0.255, 0.50)),
        ("Bulb", "Body", (0.0, 0.12, 0.39), (0.0, 0.25, 0.76)),
        ("Vine.L", "Bulb", (0.175, 0.07, 0.40), (0.185, 0.19, 0.53)),
        ("Vine.R", "Bulb", (-0.175, 0.07, 0.40), (-0.185, 0.19, 0.53)),
        ("LegFL", "Root", (0.190, -0.13, 0.24), (0.190, -0.13, 0.02)),
        ("LegFR", "Root", (-0.190, -0.13, 0.24), (-0.190, -0.13, 0.02)),
        ("LegBL", "Root", (0.198, 0.25, 0.25), (0.198, 0.25, 0.02)),
        ("LegBR", "Root", (-0.198, 0.25, 0.25), (-0.198, 0.25, 0.02)),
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
# 3. AQUAJOE (Water) — ~0.96 m bipedal aqua turtle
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

    head_c = (0.0, -0.048, 0.695)
    head_rad = (0.162, 0.162, 0.146)

    body = core.Part("Aquajoe_Body")
    # Cute round baby-turtle head with flush Joe face (zero tall human hoodie)
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Aquajoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="aqua",
        pal_rim="aqua_dk",
        face_scale=(0.74, 0.74),
        tag="head",
        segs=14,
        rings=8,
        rim_width=0.012,
        protrude=0.009,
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

    # Subtle cute baby-turtle lower cheek & rounded snout-chin curve
    body.tag = "head"
    body.sphere((0.0, -0.068, 0.628), 0.124, 0.124, 0.062, "aqua", segs=12, rings=6)
    for side in (1, -1):
        body.sphere((0.106 * side, -0.062, 0.658), 0.056, 0.056, 0.048, "aqua", segs=8, rings=4)

    # Smooth curved neck collar sealing baby-turtle head into plastron & white shell collar
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.55, -0.020, 0.128, 0.112, 0.128),
            (0.60, -0.030, 0.116, 0.102, 0.118),
            (0.65, -0.040, 0.106, 0.094, 0.110),
        ],
        pf=0.92,
        pb=0.98,
    )
    body.loft(
        [neck_sec.ring(z, 12) for z in neck_sec.z],
        lambda _k, i: "aqua" if i in (11, 0) else "aqua_dk",
        cap_start="aqua",
        cap_end="aqua",
    )

    # Smooth, strip-free contoured cream plastron belly (segs=12, symmetric shading)
    plas_sec = core.Sec(
        [
            (0.19, -0.012, 0.140, 0.124, 0.124),
            (0.26, -0.020, 0.186, 0.160, 0.148),
            (0.34, -0.026, 0.204, 0.174, 0.158),
            (0.42, -0.026, 0.202, 0.172, 0.156),
            (0.50, -0.022, 0.180, 0.154, 0.146),
            (0.57, -0.024, 0.136, 0.114, 0.120),
        ],
        pf=0.92,
        pb=0.96,
    )
    body.loft(
        [plas_sec.ring(z, 12) for z in plas_sec.z],
        lambda k, i: "plastron_dk" if (k == 0 or i in (4, 5, 6, 7)) else "plastron",
        cap_start="plastron_dk",
        cap_end="plastron",
    )

    # Chunky domed glossy brown carapace shell wrapping visibly around the sides + thick continuous cream rim
    shell_center = Vector((0.0, 0.064, 0.392))
    body.sphere(shell_center, 0.242, 0.198, 0.244, "shell", segs=14, rings=7)
    rim_tilt = Euler((math.radians(-8.0), 0.0, 0.0), "XYZ").to_matrix()
    rim_segs = 14
    rim_prof = [
        (0.218, 0.230, -0.024),
        (0.256, 0.262, -0.014),
        (0.268, 0.272, 0.014),
        (0.242, 0.250, 0.036),
        (0.210, 0.222, 0.026),
    ]
    rim_rings = []
    for rx_r, rz_r, dy_r in rim_prof:
        ring = []
        for i in range(rim_segs):
            a = 2.0 * math.pi * i / rim_segs
            local = Vector((rx_r * math.cos(a), dy_r, rz_r * math.sin(a)))
            ring.append(Vector((0.0, 0.012, 0.392)) + rim_tilt @ local)
        rim_rings.append(ring)
    body.loft(rim_rings, "rim", closed=True)

    # Flush-seated hexagonal scute plates conforming smoothly inside the curved carapace dome
    scute_specs = [
        ((0.0, 0.194, 0.506), 0.074, 0.058, (-0.48, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.246, 0.395), 0.090, 0.078, (0.0, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.194, 0.286), 0.074, 0.058, (0.48, 0.0, 0.0), "shell_hi"),
        ((0.122, 0.172, 0.456), 0.062, 0.054, (-0.28, 0.0, 0.56), "shell"),
        ((-0.122, 0.172, 0.456), 0.062, 0.054, (-0.28, 0.0, -0.56), "shell"),
        ((0.122, 0.172, 0.332), 0.062, 0.054, (0.28, 0.0, 0.56), "shell"),
        ((-0.122, 0.172, 0.332), 0.062, 0.054, (0.28, 0.0, -0.56), "shell"),
    ]
    for c_pt, rx, rz, rot_e, pk in scute_specs:
        c_vec = Vector(c_pt)
        rot_m = Euler(rot_e, "XYZ").to_matrix()
        hex_outer = [
            c_vec + rot_m @ Vector((rx * math.cos(a), 0.0, rz * math.sin(a)))
            for a in (math.pi / 6 + k * math.pi / 3 for k in range(6))
        ]
        body.bevel_plate(hex_outer, rot_m @ Vector((0.0, 0.010, 0.0)), pk, "shell", "shell_hi", bevel=0.36)

    # Blended shoulders + rounded aqua flipper-arms with clean 3-clawed hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.156 * side, -0.022, 0.498), 0.068, 0.062, 0.062, "aqua", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.164 * side, -0.022, 0.496), 0.058, 0.052),
                ((0.238 * side, -0.068, 0.436), 0.050, 0.044),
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

    # Plump, smooth curled squirrel-wave tail matching 007_aquajoe.png (clean silhouette, no floating foam balls)
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.13, 0.22), 0.084, 0.084),
            ((0.0, 0.27, 0.21), 0.098, 0.098),
            ((0.0, 0.41, 0.27), 0.122, 0.122),
            ((0.0, 0.49, 0.39), 0.118, 0.118),
            ((0.0, 0.46, 0.50), 0.088, 0.088),
            ((0.0, 0.37, 0.52), 0.058, 0.058),
            ((0.0, 0.32, 0.46), 0.036, 0.036),
            ((0.0, 0.35, 0.41), 0.020, 0.020),
        ],
        lambda k, _i: "splash" if k >= 16 else "aqua",
        segs=10,
        cap_start="aqua_dk",
        cap_end="splash",
        smooth_path=True,
    )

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
# 4. VOLTAJOE (Electric) — ~0.86 m thunder rodent with lightning tail & red cheeks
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
        "bolt_glow": "#e3b83b",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "tail", "bolt_fx", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Voltajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Voltajoe_Face")

    head_c = (0.0, -0.042, 0.625)
    head_rad = (0.168, 0.156, 0.144)

    body = core.Part("Voltajoe_Body")
    # Chubby round yellow mouse cranium + flush Joe face (zero tall human hoodie)
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Voltajoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="yellow",
        pal_rim="yellow_dk",
        face_scale=(0.70, 0.74),
        tag="head",
        segs=14,
        rings=8,
        rim_width=0.011,
        protrude=0.009,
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

    # Plump chubby Pikachu cheeks + prominent circular emissive red electric cheek pouches
    body.tag = "head"
    for side in (1, -1):
        body.sphere((0.118 * side, -0.068, 0.576), 0.064, 0.056, 0.052, "yellow", segs=8, rings=5)
        prev_mk = body.mat_kind
        body.mat_kind = "emissive"
        body.sphere((0.118 * side, -0.140, 0.576), 0.040, 0.030, 0.038, "cheek", segs=12, rings=6)
        body.mat_kind = prev_mk

    # Leaf-tapered long Pikachu ears angled outward & slightly back with crisp dark tips
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        body.sphere((0.100 * side, 0.004, 0.732), 0.044, 0.040, 0.040, "yellow", segs=8, rings=4)
        body.limb(
            [
                ((0.102 * side, 0.004, 0.736), 0.038, 0.034),
                ((0.158 * side, 0.022, 0.822), 0.048, 0.038),
                ((0.218 * side, 0.042, 0.900), 0.042, 0.034),
                ((0.262 * side, 0.060, 0.958), 0.032, 0.026),
            ],
            "yellow",
            segs=8,
            cap_start="yellow_dk",
            cap_end="yellow",
        )
        body.limb(
            [
                ((0.262 * side, 0.060, 0.958), 0.032, 0.026),
                ((0.296 * side, 0.076, 1.006), 0.021, 0.017),
                ((0.324 * side, 0.088, 1.046), 0.005, 0.004),
            ],
            "tip",
            segs=8,
            cap_start="tip",
            cap_end="tip",
        )

    # Smooth anatomical neck collar sealing mouse cranium into plush pear body
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.49, -0.014, 0.118, 0.106, 0.118),
            (0.53, -0.024, 0.108, 0.096, 0.108),
            (0.57, -0.034, 0.100, 0.088, 0.100),
        ],
        pf=0.92,
        pb=0.98,
    )
    body.loft(
        [neck_sec.ring(z, 12) for z in neck_sec.z],
        lambda _k, i: "yellow_hi" if i in (11, 0) else "yellow",
        cap_start="yellow",
        cap_end="yellow",
    )

    # Plump pear-shaped Pikachu torso (segs=12, rounder lower belly/hips, zero chest strips)
    torso_sec = core.Sec(
        [
            (0.14, 0.022, 0.158, 0.148, 0.158),
            (0.20, 0.020, 0.202, 0.184, 0.194),
            (0.27, 0.016, 0.210, 0.190, 0.200),
            (0.34, 0.010, 0.194, 0.174, 0.186),
            (0.41, 0.002, 0.168, 0.150, 0.162),
            (0.47, -0.008, 0.138, 0.122, 0.136),
            (0.52, -0.016, 0.112, 0.100, 0.112),
        ],
        pf=0.92,
        pb=0.98,
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda k, i: "yellow_hi" if (k >= 1 and i in (10, 11, 0, 1)) else "yellow",
        cap_start="yellow_dk",
        cap_end="yellow",
    )

    # Flush dark-brown dorsal stripes hugging the curved back surface cleanly
    for z0, z1, span_deg in ((0.265, 0.308, 38), (0.360, 0.398, 32)):
        a_pts = [math.pi * 0.5 + math.radians(d) for d in (-span_deg, -span_deg * 0.5, 0.0, span_deg * 0.5, span_deg)]
        pts_st = [torso_sec.pt(a, z0, grow=-0.008 if idx in (0, 4) else -0.002) for idx, a in enumerate(a_pts)]
        pts_st += [torso_sec.pt(a, z1, grow=-0.008 if idx in (0, 4) else -0.002) for idx, a in enumerate(reversed(a_pts))]
        body.bevel_plate(pts_st, Vector((0.0, 0.007, 0.0)), "brown", "brown", "brown", bevel=0.34)

    # Short plump Pikachu forepaws held naturally at chest height
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.128 * side, -0.016, 0.432), 0.056, 0.056, 0.054, "yellow", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.132 * side, -0.018, 0.430), 0.050, 0.050),
                ((0.172 * side, -0.072, 0.398), 0.040, 0.040),
                ((0.138 * side, -0.156, 0.382), 0.032, 0.030),
            ],
            "yellow",
            segs=8,
            cap_start="yellow",
            cap_end="yellow_hi",
        )
        body.sculpted_claw_hand(
            wrist=(0.138 * side, -0.156, 0.382),
            forward=(-0.28 * side, -0.90, -0.18),
            up=(0.10 * side, -0.18, 0.98),
            side=(0.94 * side, -0.26 * side, 0.0),
            radius=0.026,
            pal_hand="yellow_hi",
            pal_claw="claw",
            fingers=4,
        )

    # Plump rounded thighs + slim rodent hind feet grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.108 * side, 0.010, 0.215), 0.084, 0.092, 0.082, "yellow", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.108 * side, 0.010, 0.210), 0.078, 0.086),
                ((0.118 * side, -0.036, 0.120), 0.058, 0.064),
                ((0.118 * side, 0.008, 0.065), 0.046, 0.050),
                ((0.118 * side, -0.012, 0.030), 0.042, 0.048),
            ],
            lambda k, _i: "yellow" if k <= 1 else "yellow_dk",
            segs=8,
            cap_start="yellow",
            cap_end="yellow",
        )
        _add_arched_paw(
            body,
            0.118 * side,
            -0.066,
            0.0,
            0.092,
            0.160,
            0.054,
            "yellow",
            pal_claw="claw",
            claw_count=3,
            claw_len=0.022,
            claw_r=0.009,
            toe_pal="yellow_hi",
        )

    # Crisp beveled lightning-bolt tail seated naturally at rump, angled cleanly outward like 025_voltajoe.png
    body.tag = "tail"
    _add_beveled_bolt(
        body,
        [
            ((0.0, 0.110, 0.232), (0.062, 0.225, 0.312), 0.052, "brown"),
            ((0.062, 0.225, 0.312), (0.032, 0.216, 0.394), 0.054, "yellow_dk"),
        ],
        edge_pal="bolt_glow",
        edge_kind="emissive",
    )
    body.tag = "bolt_fx"
    _add_beveled_bolt(
        body,
        [
            ((0.032, 0.216, 0.394), (0.135, 0.320, 0.510), 0.068, "yellow"),
            ((0.135, 0.320, 0.510), (0.090, 0.310, 0.608), 0.084, "yellow"),
            ((0.090, 0.310, 0.608), (0.240, 0.490, 0.825), 0.122, "yellow_hi"),
        ],
        edge_pal="bolt_glow",
        edge_kind="emissive",
    )

    core.finalize(body, mat_pal, col, seed=44, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.22), (0.0, 0.0, 0.37)),
        ("Body", "Root", (0.0, 0.0, 0.37), (0.0, -0.02, 0.52)),
        ("Head", "Body", (0.0, -0.03, 0.52), (0.0, -0.042, 0.76)),
        ("Ear.L", "Head", (0.102, 0.004, 0.736), (0.315, 0.085, 1.036)),
        ("Ear.R", "Head", (-0.102, 0.004, 0.736), (-0.315, 0.085, 1.036)),
        ("Tail", "Root", (0.0, 0.11, 0.21), (0.035, 0.21, 0.388)),
        ("BoltFx", "Tail", (0.035, 0.21, 0.388), (0.220, 0.47, 0.80)),
        ("Arm.L", "Body", (0.135, -0.02, 0.43), (0.138, -0.156, 0.382)),
        ("Arm.R", "Body", (-0.135, -0.02, 0.43), (-0.138, -0.156, 0.382)),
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
# 5. BOULDAJOE (Rock) — ~0.74 m Geodude boulder golem (flush Joe, integrated muscular arms)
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
    boulder_r = (0.325, 0.265, 0.270)
    head_c = (0.0, boulder_c[1] - boulder_r[1], boulder_c[2])

    # Embed Joe's face FLUSH directly into the craggy front face of Geodude's granite boulder
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Bouldajoe_Face",
        center=boulder_c,
        radius_xyz=boulder_r,
        face_scale=(0.74, 0.74),
        bone_tag="body",
        rim_part=rock,
        rim_pal="stone_dk",
        rim_width=0.016,
        protrude=0.013,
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

    # Craggy faceted granite boulder torso matching 074_bouldajoe.png (broad angular crown, zero tall cone)
    boulder_sec = core.Sec(
        [
            (0.14, 0.02, 0.18, 0.15, 0.16),
            (0.22, 0.02, 0.265, 0.205, 0.225),
            (0.32, 0.02, 0.318, 0.250, 0.265),
            (0.43, 0.02, 0.325, 0.265, 0.275),
            (0.54, 0.02, 0.280, 0.225, 0.240),
            (0.62, 0.03, 0.195, 0.155, 0.175),
        ],
        pf=0.86,
        pb=0.80,
    )
    rings = []
    for k, z in enumerate(boulder_sec.z):
        ring = boulder_sec.ring(z, 14)
        lumpy = []
        for i, p in enumerate(ring):
            if p.y < -0.06 and abs(p.x) < 0.25 and 0.21 < z < 0.59:
                lumpy.append(p)
                continue
            bump = 1.0 + 0.085 * math.sin(i * 2.1 + k * 1.4) + 0.050 * math.cos(i * 3.3 - k * 0.9)
            lumpy.append(Vector((p.x * bump, 0.02 + (p.y - 0.02) * bump, p.z + 0.014 * math.sin(i * 1.7 + k))))
        rings.append(lumpy)

    rock.loft(
        rings,
        lambda k, i: "stone_hi" if (k >= 3 and (k + i) % 3 == 0) else ("stone_dk" if (k <= 1 or (k + i) % 4 == 2) else "stone"),
        cap_start="stone_deep",
        cap_end="granite_ridge",
    )

    # Signature Geodude sculpted angular V-brow ridges & faceted chin/crown crags framing Joe's face cleanly (on Body so zero clipping!)
    rock.tag = "body"
    # Crisp faceted angular V-brow rock plates dipping cleanly toward the bridge of the nose
    for side in (1, -1):
        brow_pts = [
            Vector((0.002 * side, -0.242, 0.514)),
            Vector((0.125 * side, -0.206, 0.562)),
            Vector((0.206 * side, -0.132, 0.556)),
            Vector((0.190 * side, -0.104, 0.606)),
            Vector((0.110 * side, -0.168, 0.610)),
            Vector((0.000 * side, -0.214, 0.552)),
        ]
        rock.bevel_plate(
            brow_pts,
            Vector((0.008 * side, 0.038, 0.012)),
            "granite_ridge",
            "stone_dk",
            "stone_hi",
            bevel=0.28,
        )
    # Sculpted craggy faceted lower jaw/chin ridge blending naturally beneath Joe's face
    chin_pts = [
        Vector((-0.136, -0.178, 0.272)),
        Vector((-0.058, -0.230, 0.248)),
        Vector((0.058, -0.230, 0.248)),
        Vector((0.136, -0.178, 0.272)),
        Vector((0.114, -0.162, 0.228)),
        Vector((0.0, -0.204, 0.208)),
        Vector((-0.114, -0.162, 0.228)),
    ]
    rock.bevel_plate(chin_pts, Vector((0.0, 0.042, -0.008)), "stone_dk", "stone_deep", "stone", bevel=0.28)
    # Broad faceted boulder crown plates (craggy geometric rock facets, zero smooth spheres)
    rock.octa((0.05, -0.01, 0.625), 0.148, 0.128, 0.068, "granite_ridge")
    rock.octa((-0.08, 0.03, 0.616), 0.138, 0.122, 0.068, "stone_hi")

    # Integrated shoulder boulder mounds bridging body cleanly into muscular arms
    for side in (1, -1):
        rock.sphere((0.295 * side, 0.02, 0.43), 0.118, 0.114, 0.118, "stone", segs=8, rings=5)
        rock.octa((0.30 * side, 0.05, 0.46), 0.096, 0.090, 0.090, "granite_ridge")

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

    # 2) Heavy articulated muscular stone arms sweeping wide outward & flexing upward like 074_bouldajoe.png
    arms = core.Part("Bouldajoe_Arms")
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        arms.tag = tag
        arms.sphere((0.31 * side, 0.02, 0.43), 0.118, 0.114, 0.118, "granite_ridge", segs=8, rings=5)

        # Muscular segmented upper arm sweeping outward -> elbow crag -> upward-flexed brawler forearm
        arms.limb(
            [
                ((0.31 * side, 0.02, 0.43), 0.102, 0.104),
                ((0.48 * side, -0.02, 0.36), 0.122, 0.124),
                ((0.59 * side, -0.04, 0.31), 0.098, 0.100),
            ],
            "stone",
            segs=8,
            cap_start="stone_dk",
            cap_end="stone_hi",
        )
        arms.octa((0.60 * side, -0.04, 0.30), 0.110, 0.104, 0.104, "stone_dk")
        arms.limb(
            [
                ((0.59 * side, -0.06, 0.32), 0.102, 0.102),
                ((0.59 * side, -0.14, 0.41), 0.122, 0.116),
                ((0.54 * side, -0.22, 0.47), 0.102, 0.098),
            ],
            "stone_hi",
            segs=8,
            cap_start="stone",
            cap_end="stone",
        )

        # Heavy sculpted 5-fingered raised stone fist angled slightly inward for strong silhouette
        fx, fy, fz = 0.52 * side, -0.27, 0.49
        arms.box((fx, fy, fz), 0.174, 0.156, 0.142, "stone", rot_euler=(-0.14, 0.10 * side, 0.54 * side))
        arms.box((fx, fy - 0.015, fz + 0.054), 0.168, 0.112, 0.050, "granite_ridge", rot_euler=(-0.08, 0.10 * side, 0.54 * side))

        # 4 curled multi-joint stone fingers with heavy raised knuckle bosses
        fist_rot = Euler((-0.14, 0.10 * side, 0.54 * side), "XYZ").to_matrix()
        for i, (lat_off, len_mul) in enumerate(((-0.054, 0.96), (-0.018, 1.04), (0.018, 0.98), (0.054, 0.86))):
            f_pal = "stone_hi" if i in (0, 1) else ("stone" if i == 2 else "stone_dk")
            k_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-lat_off * side, -0.062, 0.048))
            f1_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-lat_off * side, -0.086, 0.004))
            f2_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-lat_off * side, -0.078, -0.038))
            arms.octa(k_pos, 0.026, 0.026, 0.024, "granite_ridge")
            arms.box(
                f1_pos,
                0.038,
                0.060 * len_mul,
                0.054,
                f_pal,
                rot_euler=(0.35, 0.10 * side, 0.54 * side),
            )
            arms.box(
                f2_pos,
                0.034,
                0.052 * len_mul,
                0.044,
                "stone_dk" if i >= 2 else "stone",
                rot_euler=(-0.45, 0.10 * side, 0.54 * side),
            )

        # Opposable stone thumb wrapping across inner fist
        th1_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-0.076 * side, -0.032, 0.016))
        th2_pos = Vector((fx, fy, fz)) + fist_rot @ Vector((-0.046 * side, -0.076, -0.006))
        arms.box(th1_pos, 0.054, 0.088, 0.056, "granite_ridge", rot_euler=(0.24, 0.18 * side, -0.15 * side))
        arms.box(th2_pos, 0.048, 0.064, 0.048, "stone", rot_euler=(0.15, 0.10 * side, -0.45 * side))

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

    head_c = (0.0, -0.095, 0.715)
    head_rad = (0.154, 0.160, 0.144)

    body = core.Part("Aerojoe_Body")
    # Rounded avian head with flush Joe face (zero tall human hoodie)
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        "Aerojoe_Head",
        center=head_c,
        radii_xyz=head_rad,
        pal_main="brown",
        pal_rim="choc",
        face_scale=(0.72, 0.72),
        tag="head",
        segs=14,
        rings=8,
        rim_width=0.011,
        protrude=0.009,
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

    # Cream cheek-crest collar, dark eye-mask streak, subtle beak ridge below Joe's chin, & 3-feather crest
    body.tag = "head"
    # Subtle sculpted low-poly songbird beak ridge tucked cleanly below Joe's chin/mouth area (never occluding Joe's face)
    prev_mk = body.mat_kind
    body.mat_kind = "gloss"
    beak_top = [
        Vector((-0.026, -0.206, 0.630)),
        Vector((0.0, -0.212, 0.640)),
        Vector((0.026, -0.206, 0.630)),
        Vector((0.018, -0.246, 0.624)),
        Vector((0.0, -0.270, 0.614)),
        Vector((-0.018, -0.246, 0.624)),
    ]
    body.bevel_plate(beak_top, Vector((0.0, 0.008, -0.014)), "beak", "beak_dk", "beak", bevel=0.26)
    body.mat_kind = prev_mk

    # Smooth cream cheek-crest collar & Pidgey dark cheek-stripe plumage hugging the cranium
    body.sphere((0.0, -0.135, 0.614), 0.104, 0.078, 0.050, "cream", segs=12, rings=6)
    for side in (1, -1):
        body.sphere((0.112 * side, -0.088, 0.638), 0.050, 0.052, 0.044, "cream", segs=8, rings=4)
        _add_rounded_feather(
            body,
            Vector((0.108 * side, -0.092, 0.652)),
            Vector((0.138 * side, -0.045, 0.684)),
            Vector((0.144 * side, 0.018, 0.712)),
            0.058,
            0.064,
            0.018,
            "cream",
            "cream_sh",
            up_hint=Vector((side, -0.2, 0.3)).normalized(),
        )
        # Signature dark Pidgey ear-covert streak hugging behind the cheek
        _add_rounded_feather(
            body,
            Vector((0.122 * side, -0.065, 0.712)),
            Vector((0.144 * side, -0.015, 0.704)),
            Vector((0.142 * side, 0.036, 0.692)),
            0.048,
            0.052,
            0.016,
            "choc",
            "choc",
            up_hint=Vector((side, 0.0, 0.2)).normalized(),
        )
        # Cream brow-crest feathers sweeping over the temples
        _add_rounded_feather(
            body,
            Vector((0.072 * side, -0.165, 0.802)),
            Vector((0.122 * side, -0.055, 0.858)),
            Vector((0.156 * side, 0.075, 0.888)),
            0.060,
            0.070,
            0.022,
            "cream",
            "cream_sh",
            up_hint=Vector((0.2 * side, -0.4, 0.9)).normalized(),
        )

    # Swept-back 3-plume Pidgey crown crest rising cleanly from brow & arching over rounded crown
    for ox, oy, oz, mx, my, mz, tx, ty, tz, wb, wm, pk_top, pk_bot in (
        (0.0, -0.135, 0.835, 0.0, -0.01, 0.955, 0.0, 0.18, 1.028, 0.090, 0.106, "brown", "choc"),
        (0.052, -0.132, 0.825, 0.088, -0.02, 0.925, 0.120, 0.14, 0.975, 0.072, 0.084, "cream", "brown"),
        (-0.052, -0.132, 0.825, -0.088, -0.02, 0.925, -0.120, 0.14, 0.975, 0.072, 0.084, "cream", "brown"),
    ):
        _add_rounded_feather(
            body,
            Vector((ox, oy, oz)),
            Vector((mx, my, mz)),
            Vector((tx, ty, tz)),
            wb,
            wm,
            0.030,
            pk_top,
            pk_bot,
            up_hint=Vector((0, -1, 0)),
        )

    # Thick feathered neck plumage collar sealing avian head smoothly into forward-leaning cream breast
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.57, -0.062, 0.152, 0.136, 0.146),
            (0.62, -0.076, 0.136, 0.122, 0.134),
            (0.67, -0.088, 0.118, 0.106, 0.118),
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

    # Forward-leaning plump, strip-free low-poly songbird torso (segs=14) with proud rounded cream breast
    torso_sec = core.Sec(
        [
            (0.22, 0.078, 0.116, 0.112, 0.124),
            (0.28, 0.044, 0.174, 0.172, 0.178),
            (0.35, 0.008, 0.222, 0.222, 0.214),
            (0.43, -0.022, 0.238, 0.240, 0.222),
            (0.50, -0.042, 0.224, 0.220, 0.208),
            (0.56, -0.052, 0.186, 0.178, 0.178),
            (0.61, -0.058, 0.148, 0.136, 0.146),
        ],
        pf=0.90,
        pb=1.0,
    )
    rings = [torso_sec.ring(z, 14) for z in torso_sec.z]

    def pidgey_torso_pal(k: int, i: int) -> str:
        if i in (12, 13, 0, 1) or (k <= 3 and i in (11, 2)):
            return "cream_sh" if k == 0 else "cream"
        if i in (6, 7) and k >= 1:
            return "choc"
        return "brown"

    body.loft(rings, pidgey_torso_pal, cap_start="cream_sh", cap_end="brown")

    # Ruffled cream chest-bib feathers hugging smoothly along the lower breast contour (016_aerojoe.png)
    for idx in range(5):
        ang = (idx - 2) * 0.34
        fx = math.sin(ang) * 0.155
        fy = -0.185 + (1.0 - math.cos(ang)) * 0.07
        _add_rounded_feather(
            body,
            Vector((fx * 0.85, fy + 0.020, 0.335)),
            Vector((fx * 0.96, fy + 0.004, 0.292)),
            Vector((fx * 1.02, fy + 0.032, 0.256)),
            0.064,
            0.068,
            0.016,
            "cream",
            "cream_sh",
            up_hint=Vector((math.sin(ang), -math.cos(ang), 0.1)).normalized(),
        )

    # Curved, cupped, swept-back avian wings hugging the forward-leaning flanks
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = "body"
        body.sphere((0.172 * side, -0.026, 0.505), 0.080, 0.084, 0.074, "brown", segs=8, rings=5)
        body.tag = tag
        wing_shell = [
            ((0.172 * side, -0.030, 0.515), 0.060, 0.084),
            ((0.236 * side, 0.015, 0.455), 0.056, 0.098),
            ((0.248 * side, 0.090, 0.398), 0.048, 0.092),
            ((0.216 * side, 0.180, 0.340), 0.034, 0.072),
            ((0.170 * side, 0.270, 0.285), 0.018, 0.044),
        ]
        body.limb(
            wing_shell,
            lambda k, i: "cream" if (k >= 12 and i in (2, 3, 4)) else ("choc" if k >= 12 else "brown"),
            segs=8,
            cap_start="brown",
            cap_end="cream",
            up_hint=Vector((0.0, 0.0, 1.0)),
            smooth_path=True,
        )
        # Layered swept-back primary flight feathers tucked cleanly along the lower-rear wing edge
        for idx in range(4):
            u = idx / 3.0
            bx = (0.216 - u * 0.024) * side
            by = 0.110 + u * 0.055
            bz = 0.400 - u * 0.040
            tx = (0.200 - u * 0.032) * side
            ty = 0.285 + u * 0.045
            tz = 0.305 - u * 0.054
            _add_rounded_feather(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5 + 0.014 * side, (by + ty) * 0.5 - 0.006, (bz + tz) * 0.5 + 0.008)),
                Vector((tx, ty, tz)),
                0.060,
                0.066,
                0.018,
                "cream" if idx >= 2 else "feather_band",
                "cream_sh",
                up_hint=Vector((side * 0.85, 0.20, 0.45)).normalized(),
            )
        # 3 overlapping upper shoulder covert feathers sculpting the rounded brown wing cap
        for idx in range(3):
            u = idx / 2.0
            bx = (0.188 + u * 0.028) * side
            by = -0.012 + u * 0.038
            bz = 0.505 - u * 0.030
            tx = (0.224 + (1.0 - u) * 0.018) * side
            ty = 0.145 + u * 0.040
            tz = 0.402 - u * 0.038
            _add_rounded_feather(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5 + 0.016 * side, (by + ty) * 0.5, (bz + tz) * 0.5 + 0.010)),
                Vector((tx, ty, tz)),
                0.066,
                0.072,
                0.018,
                "brown" if idx % 2 == 0 else "choc",
                "feather_band",
                up_hint=Vector((side * 0.85, 0.20, 0.45)).normalized(),
            )

    # 7 cleanly fanned swept-back tail feathers matching 016_aerojoe.png
    body.tag = "tail"
    for idx, (p_top, p_bot) in enumerate(
        (
            ("choc", "brown"),
            ("feather_band", "cream_sh"),
            ("choc", "brown"),
            ("brown", "cream_sh"),
            ("choc", "brown"),
            ("feather_band", "cream_sh"),
            ("choc", "brown"),
        )
    ):
        ang = (idx - 3) * 0.18
        tx = math.sin(ang) * 0.25
        ty = 0.52 + math.cos(ang) * 0.055
        tz = 0.305 - abs(idx - 3) * 0.008
        _add_rounded_feather(
            body,
            Vector((tx * 0.22, 0.175, 0.278)),
            Vector((tx * 0.62, 0.35, 0.288)),
            Vector((tx, ty, tz)),
            0.070,
            0.088,
            0.028,
            p_top,
            p_bot,
        )

    # Plump feathered thigh puffs, angled songbird tarsi & 3-forward + rear glossy hooked talons grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.098 * side, -0.004, 0.272), 0.068, 0.072, 0.064, "cream_sh", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.098 * side, -0.004, 0.275), 0.062, 0.066),
                ((0.105 * side, 0.008, 0.185), 0.044, 0.046),
            ],
            "brown",
            segs=8,
            cap_start="cream_sh",
            cap_end="brown",
        )
        body.limb(
            [
                ((0.105 * side, 0.008, 0.195), 0.026, 0.026),
                ((0.105 * side, 0.024, 0.100), 0.020, 0.022),
                ((0.105 * side, -0.012, 0.022), 0.020, 0.024),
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
            mid_pt = Vector((0.105 * side + dx * 0.56, -0.016 + dy * 0.56, 0.022))
            tip_pt = Vector((0.105 * side + dx, -0.016 + dy, 0.014))
            body.limb(
                [((0.105 * side, -0.016, 0.020), 0.014, 0.014), (mid_pt, 0.011, 0.011), (tip_pt, 0.009, 0.009)],
                "foot",
                segs=5,
                cap_end="foot",
            )
            body.mat_kind = "gloss"
            hook_mid = Vector((0.105 * side + dx * 1.15, -0.016 + dy * 1.18, 0.012))
            hook_tip = Vector((0.105 * side + dx * 1.28, -0.016 + dy * 1.32, 0.002))
            body.limb(
                [(tip_pt, 0.009, 0.009), (hook_mid, 0.006, 0.006), (hook_tip, 0.002, 0.002)],
                "talon_claw",
                segs=5,
                cap_start="talon_claw",
                cap_end="talon_claw",
                smooth_path=False,
            )
            body.mat_kind = prev_mk
        rear_mid = Vector((0.105 * side, 0.026, 0.020))
        rear_tip = Vector((0.105 * side, 0.058, 0.013))
        body.limb(
            [((0.105 * side, 0.002, 0.020), 0.013, 0.013), (rear_mid, 0.010, 0.010), (rear_tip, 0.008, 0.008)],
            "foot",
            segs=5,
            cap_end="foot",
        )
        body.mat_kind = "gloss"
        body.limb(
            [
                (rear_tip, 0.008, 0.008),
                ((0.105 * side, 0.072, 0.010), 0.005, 0.005),
                ((0.105 * side, 0.082, 0.002), 0.002, 0.002),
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
        ("Root", None, (0.0, 0.02, 0.26), (0.0, 0.02, 0.40)),
        ("Body", "Root", (0.0, 0.01, 0.40), (0.0, -0.055, 0.61)),
        ("Head", "Body", (0.0, -0.075, 0.61), (0.0, -0.095, 0.86)),
        ("Wing.L", "Body", (0.172, -0.03, 0.515), (0.22, 0.22, 0.32)),
        ("Wing.R", "Body", (-0.172, -0.03, 0.515), (-0.22, 0.22, 0.32)),
        ("Tail", "Root", (0.0, 0.175, 0.278), (0.0, 0.42, 0.255)),
        ("Leg.L", "Root", (0.098, -0.004, 0.275), (0.105, -0.012, 0.022)),
        ("Leg.R", "Root", (-0.098, -0.004, 0.275), (-0.105, -0.012, 0.022)),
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
