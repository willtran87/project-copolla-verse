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

    # Subtle floating ember wisps around upper flame
    if tag_outer:
        part.tag = tag_outer
    for wx, wy, wz, wr, wh, w_pal in (
        (radius * 0.42, radius * 0.10, height * 0.86, radius * 0.10, height * 0.18, pal_in),
        (-radius * 0.45, -radius * 0.05, height * 0.78, radius * 0.09, height * 0.16, pal_out),
        (radius * 0.12, radius * 0.26, height * 1.04, radius * 0.08, height * 0.14, pal_in),
    ):
        w_base = Vector((bx + wx, by + wy, bz + wz))
        part.sphere(w_base, wr, wr, wr * 1.15, w_pal, segs=5, rings=4)
        part.cone(w_base + Vector((0, 0, wr * 0.4)), w_base + Vector((wx * 0.15, wy * 0.15, wh)), wr * 0.65, w_pal, segs=5)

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
        "flame_out": "#cc4622",
        "flame_mid": "#dd782c",
        "flame_in": "#e2ae3d",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "tail1", "tail2", "flame_a", "flame_b", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Pyrojoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Pyrojoe_Face")

    head_c = (0.0, -0.05, 0.80)
    head_s = (0.98, 0.94, 0.96)
    head_part, uv_fn = joe_face.build_joe_head_part("Pyrojoe_Head", head_c, head_s, bone_tag="head")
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

    body = core.Part("Pyrojoe_Body")
    # Smooth round Charmander head cowl (no stray horns/spikes, matching 004_pyrojoe.png)
    add_head_cowl(body, head_c, head_s, "orange", "orange_hi", cowl_extra=0.020, tag="head")

    # Low-poly anatomical neck bridge sealing head cowl smoothly into Charmander shoulders
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.64, -0.030, 0.118, 0.104, 0.118),
            (0.68, -0.036, 0.112, 0.098, 0.112),
            (0.73, -0.044, 0.108, 0.094, 0.108),
        ],
        pf=0.92,
        pb=1.0,
    )
    body.loft(
        [neck_sec.ring(z, 12) for z in neck_sec.z],
        lambda _k, i: "cream" if i in (0, 1, 11) else "orange",
        cap_start="orange",
        cap_end="orange",
    )

    # Contoured segs=12 muscular dino torso with hip haunches, ribbed cream belly scales & dorsal crests
    torso_sec = core.Sec(
        [
            (0.20, 0.032, 0.145, 0.135, 0.155),
            (0.26, 0.026, 0.195, 0.178, 0.198),
            (0.33, 0.020, 0.218, 0.196, 0.216),
            (0.41, 0.012, 0.208, 0.186, 0.206),
            (0.49, 0.002, 0.182, 0.162, 0.184),
            (0.56, -0.010, 0.152, 0.134, 0.156),
            (0.62, -0.022, 0.126, 0.110, 0.130),
            (0.67, -0.030, 0.106, 0.094, 0.110),
        ],
        pf=0.88,
        pb=1.0,
    )
    rings = [torso_sec.ring(z, 12) for z in torso_sec.z]

    def pyro_torso_pal(k: int, i: int) -> str:
        if i in (0, 1, 11):
            return "cream"
        return "orange_dk" if i in (5, 6, 7) else "orange"

    body.loft(rings, pyro_torso_pal, cap_start="orange_dk", cap_end="orange")

    # Seamlessly blended thigh haunches -> bent knees -> ankles -> 10-seg arched 3-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.118 * side, 0.016, 0.285), 0.095, 0.106, 0.096, "orange", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.112 * side, 0.012, 0.285), 0.088, 0.098),
                ((0.136 * side, -0.040, 0.165), 0.068, 0.075),
                ((0.140 * side, 0.010, 0.090), 0.056, 0.062),
                ((0.140 * side, -0.016, 0.038), 0.052, 0.060),
            ],
            "orange_dk",
            segs=8,
            cap_start="orange",
            cap_end="orange",
        )
        _add_arched_paw(
            body,
            0.140 * side,
            -0.054,
            0.0,
            0.118,
            0.160,
            0.064,
            "orange",
            "claw",
            claw_count=3,
            claw_len=0.050,
            claw_r=0.014,
            toe_pal="orange_hi",
        )

    # Seamlessly blended shoulder deltoids + bent forward guard arms + sculpted 3-clawed hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.122 * side, -0.008, 0.548), 0.066, 0.066, 0.064, "orange", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.138 * side, -0.014, 0.542), 0.058, 0.058, 0.056, "orange", segs=8, rings=5)
        body.limb(
            [
                ((0.120 * side, -0.012, 0.546), 0.052, 0.052),
                ((0.205 * side, -0.048, 0.492), 0.048, 0.048),
                ((0.202 * side, -0.125, 0.456), 0.040, 0.038),
                ((0.176 * side, -0.180, 0.442), 0.034, 0.032),
            ],
            "orange",
            segs=8,
            cap_start="orange",
            cap_end="orange_hi",
        )
        body.sculpted_claw_hand(
            wrist=(0.176 * side, -0.180, 0.442),
            forward=(-0.22 * side, -0.94, -0.22),
            up=(0.12 * side, -0.20, 0.97),
            side=(0.94 * side, -0.24 * side, 0.0),
            radius=0.036,
            pal_hand="orange_hi",
            pal_claw="claw",
            fingers=3,
        )

    # Crisp curved S-tapered tail + cream underside + multi-layered emissive flame
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.11, 0.295), 0.104, 0.104),
            ((0.0, 0.22, 0.255), 0.084, 0.084),
            ((0.0, 0.34, 0.265), 0.068, 0.068),
            ((0.0, 0.43, 0.320), 0.056, 0.056),
        ],
        lambda _k, i: "cream_sh" if i in (5, 6, 7) else "orange",
        segs=8,
        cap_start="orange_dk",
        cap_end="orange",
    )
    body.tag = "tail2"
    body.tail(
        [
            ((0.0, 0.41, 0.310), 0.056, 0.056),
            ((0.0, 0.50, 0.395), 0.044, 0.044),
            ((0.0, 0.555, 0.485), 0.034, 0.034),
            ((0.0, 0.57, 0.560), 0.025, 0.025),
        ],
        lambda _k, i: "cream" if i in (5, 6, 7) else "orange_hi",
        segs=8,
        cap_start="orange",
        cap_end="flame_out",
    )
    _add_layered_flame(
        body,
        Vector((0.0, 0.57, 0.55)),
        height=0.25,
        radius=0.105,
        pal_out="flame_out",
        pal_in="flame_in",
        tag_core="flame_a",
        tag_outer="flame_b",
    )

    core.finalize(body, mat_pal, col, seed=11, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.42)),
        ("Body", "Root", (0.0, 0.0, 0.42), (0.0, -0.02, 0.64)),
        ("Head", "Body", (0.0, -0.04, 0.66), (0.0, -0.05, 0.96)),
        ("Tail1", "Root", (0.0, 0.14, 0.29), (0.0, 0.43, 0.32)),
        ("Tail2", "Tail1", (0.0, 0.43, 0.32), (0.0, 0.57, 0.56)),
        ("FlameA", "Tail2", (0.0, 0.57, 0.55), (0.0, 0.57, 0.77)),
        ("FlameB", "Tail2", (0.0, 0.57, 0.55), (0.0, 0.57, 0.77)),
        ("Arm.L", "Body", (0.145, -0.02, 0.54), (0.176, -0.180, 0.442)),
        ("Arm.R", "Body", (-0.145, -0.02, 0.54), (-0.176, -0.180, 0.442)),
        ("Leg.L", "Root", (0.115, 0.01, 0.27), (0.14, -0.02, 0.04)),
        ("Leg.R", "Root", (-0.115, 0.01, 0.27), (-0.14, -0.02, 0.04)),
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
        target_z=0.55,
        ortho_scale=1.32,
        face_target=head_c,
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

    head_c = (0.0, -0.25, 0.44)
    head_s = (1.02, 0.92, 0.90)
    head_part, uv_fn = joe_face.build_joe_head_part("Bulbajoe_Head", head_c, head_s, bone_tag="head")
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

    body = core.Part("Bulbajoe_Body")
    add_head_cowl(body, head_c, head_s, "teal", "teal_dk", cowl_extra=0.022, tag="head")

    # Sculpted pointed cat-dino ears with center rib framing Joe's face
    body.tag = "head"
    for side in (1, -1):
        _add_curved_blade(
            body,
            Vector((0.112 * side, -0.21, 0.555)),
            Vector((0.155 * side, -0.19, 0.635)),
            Vector((0.175 * side, -0.15, 0.700)),
            0.092,
            0.072,
            0.044,
            "teal",
            "teal_dk",
            up_hint=Vector((0, -1, 0)),
        )

    # Low-poly anatomical neck collar sealing head cleanly into stout Bulbasaur shoulders
    body.tag = "body"
    body.limb(
        [
            ((0.0, -0.19, 0.39), 0.146, 0.128),
            ((0.0, -0.08, 0.37), 0.168, 0.146),
            ((0.0, 0.02, 0.35), 0.178, 0.156),
        ],
        "teal",
        segs=12,
        cap_start="teal",
        cap_end="teal",
    )

    # Sculpted 8-ring segs=12 stout frog-dino body
    torso_sec = core.Sec(
        [
            (0.17, 0.09, 0.15, 0.21, 0.21),
            (0.22, 0.08, 0.22, 0.28, 0.27),
            (0.28, 0.07, 0.25, 0.31, 0.30),
            (0.34, 0.07, 0.255, 0.315, 0.305),
            (0.40, 0.08, 0.235, 0.285, 0.275),
            (0.45, 0.09, 0.195, 0.235, 0.230),
            (0.49, 0.10, 0.145, 0.175, 0.175),
            (0.52, 0.11, 0.105, 0.125, 0.130),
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

    # Beveled organic teal-green spots conforming flush to torso flanks & haunches
    spot_specs = [
        (math.radians(22), 0.32, 0.052, 0.044, (0.016, 0.002, 0.003)),
        (math.radians(158), 0.31, 0.054, 0.046, (-0.016, 0.002, 0.003)),
        (math.radians(52), 0.29, 0.048, 0.038, (0.012, 0.012, 0.002)),
        (math.radians(130), 0.30, 0.046, 0.038, (-0.012, 0.012, 0.002)),
        (math.radians(-18), 0.31, 0.040, 0.034, (0.014, -0.008, 0.002)),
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

    # Rounded onion-bud back bulb matching 001_bulbajoe.png (clean teardrop silhouette, no tall spiky crown)
    body.tag = "bulb"
    bulb_sec = core.Sec(
        [
            (0.42, 0.12, 0.195, 0.195, 0.195),
            (0.49, 0.12, 0.242, 0.242, 0.242),
            (0.58, 0.12, 0.228, 0.228, 0.228),
            (0.67, 0.12, 0.176, 0.176, 0.176),
            (0.76, 0.12, 0.105, 0.105, 0.105),
            (0.84, 0.12, 0.044, 0.044, 0.044),
            (0.89, 0.12, 0.016, 0.016, 0.016),
        ]
    )
    bulb_rings = [bulb_sec.ring(z, 12) for z in bulb_sec.z]
    body.loft(
        bulb_rings,
        lambda k, i: "bulb_tip" if k >= 5 else ("bulb_rib" if i % 3 == 0 else ("bulb_hi" if i % 3 == 1 else "bulb")),
        cap_start="bulb",
        cap_end="bulb_tip",
    )
    # Tier 1: 6 wide lower calyx petals hugging the bulb smoothly
    for i in range(6):
        a = math.radians(i * 60 + 15)
        ca, sa = math.cos(a), math.sin(a)
        inward = Vector((-ca, -sa, 0.25)).normalized()
        _add_curved_blade(
            body,
            Vector((ca * 0.180, 0.12 + sa * 0.180, 0.44)),
            Vector((ca * 0.255, 0.12 + sa * 0.255, 0.54)),
            Vector((ca * 0.240, 0.12 + sa * 0.240, 0.64)),
            0.145,
            0.155,
            0.030,
            "bulb_hi",
            "bulb_rib",
            up_hint=inward,
        )
    # Tier 2: 6 mid hugging petals converging toward the rounded onion bud tip
    for i in range(6):
        a = math.radians(i * 60 + 45)
        ca, sa = math.cos(a), math.sin(a)
        inward = Vector((-ca, -sa, 0.25)).normalized()
        _add_curved_blade(
            body,
            Vector((ca * 0.165, 0.12 + sa * 0.165, 0.53)),
            Vector((ca * 0.195, 0.12 + sa * 0.195, 0.67)),
            Vector((ca * 0.125, 0.12 + sa * 0.125, 0.80)),
            0.122,
            0.126,
            0.026,
            "bulb_hi",
            "bulb",
            up_hint=inward,
        )
    # Tier 3: 5 closed crown petals forming the twisted onion bud apex
    for i in range(5):
        a = math.radians(i * 72 + 24)
        ca, sa = math.cos(a), math.sin(a)
        inward = Vector((-ca, -sa, 0.25)).normalized()
        _add_curved_blade(
            body,
            Vector((ca * 0.105, 0.12 + sa * 0.105, 0.66)),
            Vector((ca * 0.095, 0.12 + sa * 0.095, 0.79)),
            Vector((ca * 0.032, 0.12 + sa * 0.032, 0.90)),
            0.088,
            0.076,
            0.022,
            "bulb_tip",
            "bulb_hi",
            up_hint=inward,
        )

    # Twin curled expressive vine whips with buds & sculpted leaves
    for side, tag in ((1, "vine_l"), (-1, "vine_r")):
        body.tag = tag
        body.limb(
            [
                ((0.15 * side, 0.04, 0.45), 0.024, 0.024),
                ((0.25 * side, -0.01, 0.51), 0.021, 0.021),
                ((0.32 * side, -0.08, 0.58), 0.017, 0.017),
                ((0.29 * side, -0.17, 0.64), 0.014, 0.014),
                ((0.23 * side, -0.22, 0.62), 0.011, 0.011),
            ],
            "vine",
            segs=7,
            cap_start="bulb",
            cap_end="bulb_hi",
        )
        # Side leaf along mid-vine
        _add_curved_blade(
            body,
            Vector((0.25 * side, -0.01, 0.51)),
            Vector((0.33 * side, -0.05, 0.57)),
            Vector((0.38 * side, -0.11, 0.62)),
            0.038,
            0.048,
            0.016,
            "bulb_hi",
            "bulb_rib",
        )
        # Terminal bud & twin curled leaf
        body.sphere((0.225 * side, -0.225, 0.622), 0.022, 0.026, 0.022, "bud", segs=7, rings=4)
        _add_curved_blade(
            body,
            Vector((0.23 * side, -0.22, 0.62)),
            Vector((0.19 * side, -0.27, 0.65)),
            Vector((0.15 * side, -0.29, 0.68)),
            0.042,
            0.050,
            0.016,
            "bulb_tip",
            "bulb_hi",
        )

    # Sturdy articulated quadruped legs with seamless teal upper thigh/shoulder & 10-seg arched clawed paws
    quad_specs = [
        ("leg_fl", 1, True, 0.16, -0.12),
        ("leg_fr", -1, True, 0.16, -0.12),
        ("leg_bl", 1, False, 0.17, 0.24),
        ("leg_br", -1, False, 0.17, 0.24),
    ]
    for tag, side, is_front, lx_abs, ly in quad_specs:
        body.tag = "body"
        body.sphere((lx_abs * 0.86 * side, ly, 0.255), 0.082, 0.088, 0.082, "teal", segs=8, rings=5)
        body.tag = tag
        x0 = lx_abs * 0.88 * side
        x1 = lx_abs * side
        if is_front:
            pts = [
                ((x0, ly, 0.25), 0.074, 0.080),
                ((x1 * 1.03, ly + 0.040, 0.145), 0.062, 0.068),
                ((x1, ly - 0.012, 0.038), 0.056, 0.062),
            ]
        else:
            pts = [
                ((x0, ly, 0.26), 0.088, 0.096),
                ((x1 * 1.04, ly - 0.048, 0.165), 0.068, 0.074),
                ((x1 * 1.02, ly + 0.036, 0.088), 0.056, 0.062),
                ((x1, ly - 0.012, 0.036), 0.054, 0.060),
            ]
        body.limb(pts, lambda k, _i: "teal" if k <= 1 else "teal_dk", segs=8, cap_start="teal", cap_end="teal")
        _add_arched_paw(
            body,
            x1,
            ly - 0.042,
            0.0,
            0.108,
            0.128,
            0.054,
            "teal",
            "claw",
            claw_count=3,
            claw_len=0.042,
            claw_r=0.013,
            toe_pal="teal_hi",
        )

    core.finalize(body, mat_pal, col, seed=22, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.08, 0.26), (0.0, 0.08, 0.42)),
        ("Body", "Root", (0.0, 0.08, 0.34), (0.0, -0.12, 0.40)),
        ("Head", "Body", (0.0, -0.16, 0.38), (0.0, -0.25, 0.58)),
        ("Bulb", "Body", (0.0, 0.12, 0.44), (0.0, 0.12, 0.85)),
        ("Vine.L", "Bulb", (0.15, 0.04, 0.46), (0.28, -0.18, 0.64)),
        ("Vine.R", "Bulb", (-0.15, 0.04, 0.46), (-0.28, -0.18, 0.64)),
        ("LegFL", "Root", (0.16, -0.12, 0.25), (0.16, -0.12, 0.02)),
        ("LegFR", "Root", (-0.16, -0.12, 0.25), (-0.16, -0.12, 0.02)),
        ("LegBL", "Root", (0.17, 0.24, 0.26), (0.17, 0.24, 0.02)),
        ("LegBR", "Root", (-0.17, 0.24, 0.26), (-0.17, 0.24, 0.02)),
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
        target_z=0.48,
        ortho_scale=1.24,
        face_target=head_c,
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

    head_c = (0.0, -0.05, 0.74)
    head_s = (0.98, 0.96, 0.92)
    head_part, uv_fn = joe_face.build_joe_head_part("Aquajoe_Head", head_c, head_s, bone_tag="head")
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

    body = core.Part("Aquajoe_Body")
    add_head_cowl(body, head_c, head_s, "aqua", "aqua_dk", cowl_extra=0.018, tag="head")

    # Low-poly anatomical neck collar sealing head cowl smoothly into plastron/carapace
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.58, -0.024, 0.128, 0.112, 0.128),
            (0.62, -0.032, 0.118, 0.104, 0.118),
            (0.67, -0.042, 0.110, 0.096, 0.110),
        ],
        pf=0.92,
        pb=0.98,
    )
    body.loft(
        [neck_sec.ring(z, 12) for z in neck_sec.z],
        lambda _k, i: "aqua" if i in (0, 1, 11) else "aqua_dk",
        cap_start="aqua",
        cap_end="aqua",
    )

    # Contoured cream plastron belly (segs=12) + raised ribbed plastron plates
    plas_sec = core.Sec(
        [
            (0.20, -0.010, 0.145, 0.130, 0.130),
            (0.27, -0.018, 0.188, 0.160, 0.150),
            (0.35, -0.022, 0.204, 0.172, 0.160),
            (0.43, -0.022, 0.202, 0.170, 0.158),
            (0.51, -0.020, 0.184, 0.154, 0.148),
            (0.59, -0.026, 0.136, 0.114, 0.120),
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

    # Domed glossy brown carapace shell + clean continuous cream perimeter rim + raised hexagonal scute plates
    shell_center = Vector((0.0, 0.075, 0.405))
    body.sphere(shell_center, 0.220, 0.185, 0.240, "shell", segs=14, rings=7)
    # Continuous tilted oval rim hugging the carapace-plastron seam with zero floating gaps
    rim_tilt = Euler((math.radians(-8.0), 0.0, 0.0), "XYZ").to_matrix()
    rim_segs = 14
    rim_prof = [
        (0.205, 0.232, -0.018),
        (0.234, 0.258, -0.012),
        (0.244, 0.266, 0.012),
        (0.224, 0.246, 0.030),
        (0.198, 0.220, 0.024),
    ]
    rim_rings = []
    for rx_r, rz_r, dy_r in rim_prof:
        ring = []
        for i in range(rim_segs):
            a = 2.0 * math.pi * i / rim_segs
            local = Vector((rx_r * math.cos(a), dy_r, rz_r * math.sin(a)))
            ring.append(Vector((0.0, 0.028, 0.405)) + rim_tilt @ local)
        rim_rings.append(ring)
    body.loft(rim_rings, "rim", closed=True)

    # Glossy raised hexagonal scute plates mapped flush onto the curved carapace dome
    scute_specs = [
        ((0.0, 0.208, 0.525), 0.082, 0.068, (-0.42, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.242, 0.410), 0.096, 0.084, (0.0, 0.0, 0.0), "shell_hi"),
        ((0.0, 0.208, 0.295), 0.082, 0.068, (0.42, 0.0, 0.0), "shell_hi"),
        ((0.122, 0.180, 0.470), 0.068, 0.060, (-0.24, 0.0, 0.54), "shell"),
        ((-0.122, 0.180, 0.470), 0.068, 0.060, (-0.24, 0.0, -0.54), "shell"),
        ((0.122, 0.180, 0.345), 0.068, 0.060, (0.24, 0.0, 0.54), "shell"),
        ((-0.122, 0.180, 0.345), 0.068, 0.060, (0.24, 0.0, -0.54), "shell"),
    ]
    for c_pt, rx, rz, rot_e, pk in scute_specs:
        c_vec = Vector(c_pt)
        rot_m = Euler(rot_e, "XYZ").to_matrix()
        hex_outer = [
            c_vec + rot_m @ Vector((rx * math.cos(a), 0.0, rz * math.sin(a)))
            for a in (math.pi / 6 + k * math.pi / 3 for k in range(6))
        ]
        body.bevel_plate(hex_outer, rot_m @ Vector((0.0, 0.022, 0.0)), pk, "shell", "shell_hi", bevel=0.30)

    # Blended shoulders + natural bent guard webbed flipper-hands with glossy claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.158 * side, -0.022, 0.500), 0.068, 0.062, 0.062, "aqua", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.165 * side, -0.022, 0.498), 0.058, 0.050),
                ((0.242 * side, -0.068, 0.438), 0.050, 0.042),
                ((0.215 * side, -0.182, 0.395), 0.042, 0.030),
            ],
            "aqua",
            segs=8,
            cap_start="aqua",
            cap_end="aqua_dk",
        )
        # Webbed hand palm + 3 webbed fingers + glossy claws
        w_pos = Vector((0.215 * side, -0.184, 0.394))
        fwd_h = Vector((-0.24 * side, -0.92, -0.22)).normalized()
        up_h = Vector((0.10 * side, -0.20, 0.97)).normalized()
        side_h = Vector((0.94 * side, -0.24 * side, 0.0)).normalized()
        body.sculpted_claw_hand(
            wrist=w_pos,
            forward=fwd_h,
            up=up_h,
            side=side_h,
            radius=0.036,
            pal_hand="aqua",
            pal_claw="claw",
            fingers=3,
        )
        # Sculpted aqua webbing membranes spanning between fingers
        for f0, f1 in ((-0.75, 0.0), (0.0, 0.75)):
            p_base = w_pos + fwd_h * 0.024 + side_h * ((f0 + f1) * 0.5 * 0.024)
            p_a = w_pos + fwd_h * 0.062 + side_h * (f0 * 0.034)
            p_b = w_pos + fwd_h * 0.062 + side_h * (f1 * 0.034)
            body.bevel_plate([p_base, p_a, p_b], up_h * 0.008, "aqua_dk", "aqua", "aqua_dk", bevel=0.20)

    # Blended hip sockets + legs + 10-seg webbed arched feet grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.118 * side, -0.008, 0.245), 0.088, 0.092, 0.086, "aqua_dk", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.118 * side, -0.010, 0.240), 0.084, 0.086),
                ((0.130 * side, -0.045, 0.140), 0.068, 0.072),
                ((0.130 * side, 0.005, 0.080), 0.060, 0.066),
                ((0.130 * side, -0.018, 0.034), 0.058, 0.068),
            ],
            "aqua_dk",
            segs=8,
            cap_start="aqua_dk",
            cap_end="aqua",
        )
        _add_arched_paw(
            body,
            0.130 * side,
            -0.056,
            0.0,
            0.128,
            0.164,
            0.064,
            "aqua",
            "claw",
            claw_count=3,
            claw_len=0.044,
            claw_r=0.013,
            toe_pal="aqua_dk",
        )
        # Toe webbing pads
        for wx_off in (-0.022, 0.022):
            body.bevel_plate(
                [
                    Vector((0.130 * side + wx_off - 0.014, -0.105, 0.012)),
                    Vector((0.130 * side + wx_off + 0.014, -0.105, 0.012)),
                    Vector((0.130 * side + wx_off + 0.016, -0.142, 0.010)),
                    Vector((0.130 * side + wx_off - 0.016, -0.142, 0.010)),
                ],
                Vector((0.0, 0.0, 0.010)),
                "aqua_dk",
                "aqua",
                "aqua_dk",
                bevel=0.22,
            )

    # Smoothly curved spiral squirrel-wave tail (no sharp polygon kink)
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.14, 0.24), 0.086, 0.086),
            ((0.0, 0.26, 0.23), 0.096, 0.096),
            ((0.0, 0.38, 0.28), 0.112, 0.112),
            ((0.0, 0.47, 0.38), 0.108, 0.108),
            ((0.0, 0.46, 0.49), 0.084, 0.084),
            ((0.0, 0.38, 0.53), 0.056, 0.056),
            ((0.0, 0.32, 0.47), 0.034, 0.034),
            ((0.0, 0.35, 0.41), 0.018, 0.018),
        ],
        lambda k, _i: "splash" if k >= 16 else "aqua",
        segs=8,
        cap_start="aqua_dk",
        cap_end="splash",
        smooth_path=True,
    )
    prev_mk = body.mat_kind
    body.mat_kind = "gloss"
    for side in (1, -1):
        _add_curved_blade(
            body,
            Vector((0.025 * side, 0.33, 0.29)),
            Vector((0.038 * side, 0.49, 0.40)),
            Vector((0.022 * side, 0.44, 0.54)),
            0.044,
            0.056,
            0.022,
            "splash",
            "aqua_dk",
            up_hint=Vector((1, 0, 0)),
        )
    # Sculpted foam curl puffs seated directly on the spiral crest
    for fx, fy, fz, fr, pk in (
        (0.0, 0.34, 0.465, 0.042, "foam"),
        (0.034, 0.38, 0.515, 0.028, "splash"),
        (-0.034, 0.38, 0.515, 0.028, "splash"),
        (0.0, 0.42, 0.540, 0.024, "foam"),
    ):
        body.sphere((fx, fy, fz), fr, fr, fr * 0.92, pk, segs=7, rings=5)
    body.mat_kind = prev_mk

    core.finalize(body, mat_pal, col, seed=33, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.24), (0.0, 0.0, 0.40)),
        ("Body", "Root", (0.0, 0.0, 0.40), (0.0, -0.02, 0.60)),
        ("Head", "Body", (0.0, -0.04, 0.60), (0.0, -0.05, 0.90)),
        ("Tail", "Root", (0.0, 0.14, 0.24), (0.0, 0.44, 0.38)),
        ("Arm.L", "Body", (0.18, -0.02, 0.50), (0.215, -0.184, 0.394)),
        ("Arm.R", "Body", (-0.18, -0.02, 0.50), (-0.215, -0.184, 0.394)),
        ("Leg.L", "Root", (0.12, -0.01, 0.24), (0.13, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.12, -0.01, 0.24), (-0.13, -0.04, 0.02)),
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
        target_z=0.50,
        ortho_scale=1.26,
        face_target=head_c,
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
        "cheek": "#cc362b",
        "brown": "#6c3f1d",
        "tip": "#222024",
        "bolt_glow": "#e3b83b",
        "claw": "#f5f1e6",
    }
    tags = ["root", "body", "head", "ear_l", "ear_r", "tail", "bolt_fx", "arm_l", "arm_r", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Voltajoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Voltajoe_Face")

    head_c = (0.0, -0.04, 0.66)
    head_s = (0.94, 0.90, 0.88)
    head_part, uv_fn = joe_face.build_joe_head_part("Voltajoe_Head", head_c, head_s, bone_tag="head")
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

    body = core.Part("Voltajoe_Body")
    add_head_cowl(body, head_c, head_s, "yellow", "yellow_dk", cowl_extra=0.020, tag="head")

    # Clean glowing emissive red electric cheek pouches flanking Joe's face (no extra yellow ear-lump!)
    body.tag = "head"
    for side in (1, -1):
        prev_mk = body.mat_kind
        body.mat_kind = "emissive"
        body.sphere((0.120 * side, -0.100, 0.600), 0.038, 0.022, 0.036, "cheek", segs=8, rings=5)
        body.mat_kind = prev_mk

    # Curved tapered long ears with crisp dark tips
    for side, tag in ((1, "ear_l"), (-1, "ear_r")):
        body.tag = tag
        body.sphere((0.092 * side, 0.010, 0.785), 0.046, 0.042, 0.042, "yellow", segs=8, rings=4)
        body.limb(
            [
                ((0.095 * side, 0.010, 0.790), 0.044, 0.038),
                ((0.145 * side, 0.024, 0.875), 0.046, 0.038),
                ((0.195 * side, 0.042, 0.945), 0.038, 0.031),
                ((0.232 * side, 0.058, 1.000), 0.030, 0.024),
            ],
            "yellow",
            segs=8,
            cap_start="yellow_dk",
            cap_end="yellow",
        )
        body.limb(
            [
                ((0.232 * side, 0.058, 1.000), 0.030, 0.024),
                ((0.264 * side, 0.072, 1.045), 0.020, 0.016),
                ((0.292 * side, 0.084, 1.086), 0.005, 0.004),
            ],
            "tip",
            segs=8,
            cap_start="tip",
            cap_end="tip",
        )

    # Low-poly anatomical neck collar sealing head cowl into sleek rodent shoulders
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.53, -0.018, 0.104, 0.094, 0.106),
            (0.57, -0.028, 0.096, 0.086, 0.098),
            (0.60, -0.036, 0.090, 0.082, 0.092),
        ],
        pf=0.92,
        pb=0.98,
    )
    body.loft(
        [neck_sec.ring(z, 12) for z in neck_sec.z],
        lambda _k, i: "cream" if i in (0, 1, 11) else "yellow",
        cap_start="yellow",
        cap_end="yellow",
    )

    # Sleek crisp low-poly segs=12 electric rodent torso
    torso_sec = core.Sec(
        [
            (0.15, 0.020, 0.145, 0.135, 0.145),
            (0.21, 0.020, 0.180, 0.164, 0.178),
            (0.28, 0.016, 0.190, 0.172, 0.186),
            (0.35, 0.010, 0.182, 0.162, 0.178),
            (0.42, 0.002, 0.160, 0.142, 0.156),
            (0.49, -0.008, 0.132, 0.118, 0.132),
            (0.55, -0.018, 0.102, 0.092, 0.104),
        ],
        pf=0.92,
        pb=0.98,
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda k, i: "cream" if (k >= 1 and i in (0, 1, 11)) else "yellow",
        cap_start="yellow_dk",
        cap_end="yellow",
    )

    # Sculpted dark-brown dorsal stripes hugging the curved back surface seamlessly
    for z0, z1, span_deg in ((0.275, 0.320, 40), (0.375, 0.415, 34)):
        a_pts = [math.pi * 0.5 + math.radians(d) for d in (-span_deg, -span_deg * 0.5, 0.0, span_deg * 0.5, span_deg)]
        pts_st = [torso_sec.pt(a, z0, grow=-0.008 if idx in (0, 4) else -0.002) for idx, a in enumerate(a_pts)]
        pts_st += [torso_sec.pt(a, z1, grow=-0.008 if idx in (0, 4) else -0.002) for idx, a in enumerate(reversed(a_pts))]
        body.bevel_plate(pts_st, Vector((0.0, 0.010, 0.0)), "brown", "brown", "brown", bevel=0.34)

    # Blended shoulders + natural bent nimble Pikachu arms + articulated 4-fingered forepaws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.122 * side, -0.014, 0.435), 0.054, 0.054, 0.052, "yellow", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.126 * side, -0.016, 0.432), 0.048, 0.048),
                ((0.174 * side, -0.072, 0.394), 0.038, 0.038),
                ((0.138 * side, -0.162, 0.376), 0.031, 0.030),
            ],
            "yellow",
            segs=8,
            cap_start="yellow",
            cap_end="yellow_hi",
        )
        body.sculpted_claw_hand(
            wrist=(0.138 * side, -0.162, 0.376),
            forward=(-0.24 * side, -0.92, -0.22),
            up=(0.10 * side, -0.20, 0.97),
            side=(0.94 * side, -0.24 * side, 0.0),
            radius=0.028,
            pal_hand="yellow_hi",
            pal_claw="claw",
            fingers=4,
        )

    # Blended hip haunches + bent hind legs & 10-seg sculpted arched rodent feet (seamless yellow thighs)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.104 * side, 0.010, 0.215), 0.080, 0.088, 0.080, "yellow", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.105 * side, 0.010, 0.210), 0.076, 0.084),
                ((0.115 * side, -0.038, 0.120), 0.056, 0.062),
                ((0.115 * side, 0.008, 0.065), 0.044, 0.048),
                ((0.115 * side, -0.012, 0.030), 0.040, 0.046),
            ],
            lambda k, _i: "yellow" if k <= 1 else "yellow_dk",
            segs=8,
            cap_start="yellow",
            cap_end="yellow",
        )
        _add_arched_paw(
            body,
            0.115 * side,
            -0.065,
            0.0,
            0.092,
            0.158,
            0.054,
            "yellow",
            pal_claw="claw",
            claw_count=3,
            claw_len=0.024,
            claw_r=0.009,
            toe_pal="yellow_hi",
        )

    # Crisp beveled lightning-bolt tail rooted solidly into lower back (zero stick gap!)
    body.tag = "tail"
    _add_beveled_bolt(
        body,
        [
            ((0.0, 0.11, 0.21), (0.042, 0.25, 0.32), 0.046, "brown"),
            ((0.042, 0.25, 0.32), (-0.025, 0.24, 0.42), 0.044, "yellow_dk"),
        ],
        edge_pal="bolt_glow",
        edge_kind="emissive",
    )
    body.tag = "bolt_fx"
    _add_beveled_bolt(
        body,
        [
            ((-0.025, 0.24, 0.42), (0.065, 0.37, 0.56), 0.056, "yellow"),
            ((0.065, 0.37, 0.56), (-0.025, 0.36, 0.67), 0.068, "yellow"),
            ((-0.025, 0.36, 0.67), (0.055, 0.58, 0.88), 0.104, "yellow_hi"),
        ],
        edge_pal="bolt_glow",
        edge_kind="emissive",
    )

    core.finalize(body, mat_pal, col, seed=44, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.22), (0.0, 0.0, 0.38)),
        ("Body", "Root", (0.0, 0.0, 0.38), (0.0, -0.02, 0.54)),
        ("Head", "Body", (0.0, -0.03, 0.54), (0.0, -0.04, 0.80)),
        ("Ear.L", "Head", (0.095, 0.01, 0.79), (0.285, 0.080, 1.075)),
        ("Ear.R", "Head", (-0.095, 0.01, 0.79), (-0.285, 0.080, 1.075)),
        ("Tail", "Root", (0.0, 0.14, 0.22), (-0.025, 0.24, 0.42)),
        ("BoltFx", "Tail", (-0.025, 0.24, 0.42), (0.045, 0.56, 0.85)),
        ("Arm.L", "Body", (0.135, -0.02, 0.43), (0.138, -0.162, 0.376)),
        ("Arm.R", "Body", (-0.135, -0.02, 0.43), (-0.138, -0.162, 0.376)),
        ("Leg.L", "Root", (0.105, 0.0, 0.18), (0.115, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.105, 0.0, 0.18), (-0.115, -0.04, 0.02)),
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
        target_z=0.52,
        ortho_scale=1.24,
        face_target=head_c,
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
    boulder_c = (0.0, 0.02, 0.40)
    boulder_r = (0.315, 0.265, 0.285)
    head_c = (0.0, boulder_c[1] - boulder_r[1], boulder_c[2])

    # Embed Joe's face FLUSH directly into the craggy front face of Geodude's granite boulder
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Bouldajoe_Face",
        center=boulder_c,
        radius_xyz=boulder_r,
        face_scale=(0.76, 0.76),
        bone_tag="body",
        rim_part=rock,
        rim_pal="stone_dk",
        rim_width=0.015,
        protrude=0.014,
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

    # Unified craggy granite boulder torso matching 074_bouldajoe.png (zero separate cowl, zero stray floating crumbs!)
    boulder_sec = core.Sec(
        [
            (0.12, 0.02, 0.16, 0.14, 0.15),
            (0.20, 0.02, 0.25, 0.20, 0.22),
            (0.32, 0.02, 0.305, 0.250, 0.265),
            (0.42, 0.02, 0.315, 0.265, 0.275),
            (0.54, 0.02, 0.265, 0.220, 0.235),
            (0.65, 0.03, 0.16, 0.14, 0.16),
        ],
        pf=0.88,
        pb=0.82,
    )
    rings = []
    for k, z in enumerate(boulder_sec.z):
        ring = boulder_sec.ring(z, 14)
        lumpy = []
        for i, p in enumerate(ring):
            if p.y < -0.06 and abs(p.x) < 0.25 and 0.20 < z < 0.60:
                lumpy.append(p)
                continue
            bump = 1.0 + 0.075 * math.sin(i * 2.1 + k * 1.4) + 0.045 * math.cos(i * 3.3 - k * 0.9)
            lumpy.append(Vector((p.x * bump, 0.02 + (p.y - 0.02) * bump, p.z + 0.012 * math.sin(i * 1.7 + k))))
        rings.append(lumpy)

    rock.loft(
        rings,
        lambda k, i: "stone_hi" if (k >= 3 and (k + i) % 3 == 0) else ("stone_dk" if (k <= 1 or (k + i) % 4 == 2) else "stone"),
        cap_start="stone_deep",
        cap_end="granite_ridge",
    )

    # Integrated craggy rock brow ridge & crown facets (skinned gently to Head for subtle brow expressiveness)
    rock.tag = "head"
    rock.sphere((0.0, 0.03, 0.635), 0.165, 0.145, 0.085, "granite_ridge", segs=8, rings=4)
    rock.octa((0.0, 0.12, 0.60), 0.145, 0.130, 0.095, "stone_hi")

    rock.tag = "body"
    # Integrated shoulder boulder mounds bridging body cleanly into muscular arms
    for side in (1, -1):
        rock.sphere((0.285 * side, 0.02, 0.44), 0.118, 0.115, 0.118, "stone", segs=8, rings=5)
        rock.octa((0.29 * side, 0.06, 0.48), 0.092, 0.088, 0.088, "granite_ridge")

    # Stratified granite back/flank rock ridges & mineral fissures
    for pos, rx, ry, rz, pk in (
        ((0.0, 0.24, 0.44), 0.190, 0.120, 0.165, "stone_dk"),
        ((0.20, 0.18, 0.36), 0.115, 0.125, 0.125, "granite_ridge"),
        ((-0.20, 0.18, 0.36), 0.115, 0.125, 0.125, "stone_dk"),
    ):
        rock.octa(pos, rx, ry, rz, pk)
    for f_pts in (
        [Vector((-0.18, 0.22, 0.50)), Vector((0.02, 0.28, 0.44)), Vector((0.19, 0.21, 0.38))],
        [Vector((-0.24, 0.12, 0.33)), Vector((-0.05, 0.26, 0.28)), Vector((0.14, 0.24, 0.24))],
    ):
        rock.limb([(p, 0.012, 0.010) for p in f_pts], "fissure", segs=5, cap_start="fissure", cap_end="fissure", smooth_path=False)

    core.finalize(rock, mat_pal, col, seed=55, jitter=0.040, shade_min=0.72)

    # 2) Muscular segmented stone arms emerging smoothly from shoulder boulders with heavy rocky fists
    arms = core.Part("Bouldajoe_Arms")
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        arms.tag = tag
        arms.sphere((0.31 * side, 0.02, 0.45), 0.122, 0.118, 0.122, "granite_ridge", segs=8, rings=5)

        # Muscular segmented upper arm -> elbow crag -> coiled brawler forearm
        arms.limb(
            [
                ((0.31 * side, 0.02, 0.45), 0.104, 0.106),
                ((0.46 * side, -0.02, 0.41), 0.122, 0.124),
                ((0.55 * side, -0.06, 0.35), 0.098, 0.100),
            ],
            "stone",
            segs=8,
            cap_start="stone_dk",
            cap_end="stone_hi",
        )
        arms.octa((0.56 * side, -0.05, 0.35), 0.108, 0.102, 0.102, "stone_dk")
        arms.limb(
            [
                ((0.55 * side, -0.08, 0.33), 0.102, 0.102),
                ((0.52 * side, -0.19, 0.28), 0.120, 0.116),
                ((0.46 * side, -0.29, 0.27), 0.102, 0.098),
            ],
            "stone_hi",
            segs=8,
            cap_start="stone",
            cap_end="stone",
        )

        # Heavy sculpted 5-fingered stone fist with beveled rocky knuckle plates
        fx, fy, fz = 0.44 * side, -0.35, 0.27
        arms.box((fx, fy, fz), 0.178, 0.158, 0.142, "stone", rot_euler=(0.10, 0.06 * side, 0.22 * side))
        arms.box((fx, fy - 0.02, fz + 0.054), 0.172, 0.114, 0.050, "granite_ridge", rot_euler=(0.16, 0.06 * side, 0.22 * side))

        # 4 curled multi-joint stone fingers with heavy raised knuckle bosses
        for i, (lat_off, len_mul) in enumerate(((-0.056, 0.96), (-0.019, 1.04), (0.019, 0.98), (0.056, 0.86))):
            f_x = fx - lat_off * side
            f_y = fy - 0.072
            f_z = fz + 0.018
            f_pal = "stone_hi" if i in (0, 1) else ("stone" if i == 2 else "stone_dk")
            arms.octa((f_x, f_y + 0.014, f_z + 0.036), 0.026, 0.028, 0.026, "granite_ridge")
            arms.box(
                (f_x, f_y - 0.014, f_z - 0.012),
                0.038,
                0.060 * len_mul,
                0.054,
                f_pal,
                rot_euler=(0.48, 0.0, 0.18 * side),
            )
            arms.box(
                (f_x, f_y - 0.008, f_z - 0.054),
                0.035,
                0.052 * len_mul,
                0.044,
                "stone_dk" if i >= 2 else "stone",
                rot_euler=(-0.35, 0.0, 0.18 * side),
            )

        # Opposable stone thumb wrapping across inner fist
        arms.box(
            (fx - 0.078 * side, fy - 0.032, fz + 0.016),
            0.054,
            0.090,
            0.056,
            "granite_ridge",
            rot_euler=(0.24, 0.18 * side, -0.45 * side),
        )
        arms.box(
            (fx - 0.048 * side, fy - 0.078, fz - 0.006),
            0.048,
            0.064,
            0.048,
            "stone",
            rot_euler=(0.15, 0.10 * side, -0.78 * side),
        )

    core.finalize(arms, mat_pal, col, seed=56, jitter=0.036, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.03, 0.28), (0.0, 0.03, 0.68)),
        ("Head", "Body", (0.0, -0.14, 0.34), (0.0, -0.14, 0.56)),
        ("Arm.L", "Body", (0.33, 0.02, 0.48), (0.44, -0.35, 0.27)),
        ("Arm.R", "Body", (-0.33, 0.02, 0.48), (-0.44, -0.35, 0.27)),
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
        ortho_scale=1.56,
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
        "foot": "#d9a88c",
        "talon_claw": "#3b2c22",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Aerojoe")
    face_img = joe_face.build_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Aerojoe_Face")

    head_c = (0.0, -0.06, 0.82)
    head_s = (1.00, 0.95, 0.94)
    head_part, uv_fn = joe_face.build_joe_head_part("Aerojoe_Head", head_c, head_s, bone_tag="head")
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

    body = core.Part("Aerojoe_Body")
    add_head_cowl(body, head_c, head_s, "brown", "cream", cowl_extra=0.024, tag="head")

    # Swept 3-plume Pidgey-style crest arching cleanly back from crown
    body.tag = "head"
    for ox, oy, oz, mx, my, mz, tx, ty, tz, wb, wm, pk_top, pk_bot in (
        (0.0, -0.03, 0.985, 0.0, 0.08, 1.115, 0.0, 0.25, 1.205, 0.076, 0.096, "cream", "brown"),
        (0.045, -0.01, 0.975, 0.088, 0.095, 1.07, 0.132, 0.23, 1.13, 0.064, 0.078, "brown", "choc"),
        (-0.045, -0.01, 0.975, -0.088, 0.095, 1.07, -0.132, 0.23, 1.13, 0.064, 0.078, "brown", "choc"),
    ):
        _add_rounded_feather(
            body,
            Vector((ox, oy, oz)),
            Vector((mx, my, mz)),
            Vector((tx, ty, tz)),
            wb,
            wm,
            0.028,
            pk_top,
            pk_bot,
            up_hint=Vector((0, -1, 0)),
        )

    # Low-poly anatomical neck plumage collar sealing head into chest (no stray floating cheek stick!)
    body.tag = "body"
    neck_sec = core.Sec(
        [
            (0.66, -0.012, 0.136, 0.118, 0.136),
            (0.70, -0.028, 0.122, 0.106, 0.122),
            (0.74, -0.044, 0.108, 0.094, 0.110),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft(
        [neck_sec.ring(z, 12) for z in neck_sec.z],
        lambda _k, i: "cream" if i in (0, 1, 11) else "brown",
        cap_start="brown",
        cap_end="brown",
    )

    # Plump crisp low-poly feathered avian torso (segs=12)
    torso_sec = core.Sec(
        [
            (0.22, 0.045, 0.115, 0.105, 0.120),
            (0.29, 0.025, 0.172, 0.162, 0.178),
            (0.37, 0.006, 0.218, 0.205, 0.216),
            (0.45, -0.004, 0.232, 0.218, 0.226),
            (0.53, -0.010, 0.215, 0.198, 0.210),
            (0.60, -0.012, 0.176, 0.154, 0.178),
            (0.67, -0.014, 0.134, 0.116, 0.140),
        ],
        pf=0.90,
        pb=1.0,
    )
    rings = [torso_sec.ring(z, 12) for z in torso_sec.z]

    def pidgey_torso_pal(k: int, i: int) -> str:
        if i in (0, 1, 2, 10, 11) or (k <= 3 and i in (3, 9)):
            return "cream_sh" if k == 0 else "cream"
        if i in (5, 6, 7) and k >= 1:
            return "choc"
        return "brown"

    body.loft(rings, pidgey_torso_pal, cap_start="cream_sh", cap_end="brown")

    # Layered sculpted cream breast plumage scallops cascading cleanly over chest
    for z_top, z_bot, span_deg, pk in (
        (0.62, 0.54, 46, "cream"),
        (0.55, 0.46, 54, "cream_sh"),
        (0.47, 0.37, 52, "cream"),
    ):
        for off_deg in (-26, 0, 26):
            a_top = [
                -math.pi * 0.5 + math.radians(off_deg + d * span_deg * 0.28)
                for d in (-1.0, -0.5, 0.0, 0.5, 1.0)
            ]
            pts_plume = [torso_sec.pt(a, z_top, grow=-0.008) for a in a_top] + [
                torso_sec.pt(a, z_bot - 0.012 * (1.0 - abs(d)), grow=0.003)
                for a, d in zip(reversed(a_top), (1.0, 0.5, 0.0, -0.5, -1.0))
            ]
            body.bevel_plate(pts_plume, Vector((0.0, -0.007, -0.003)), pk, "cream_sh", "cream_sh", bevel=0.36)

    # Sleek folded/swept-back feathered songbird wings matching 016_aerojoe.png (continuous silhouette, zero gap!)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = "body"
        body.sphere((0.165 * side, 0.012, 0.545), 0.072, 0.076, 0.068, "brown", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.172 * side, 0.014, 0.545), 0.068, 0.072, 0.064, "brown", segs=8, rings=5)
        # Cohesive folded wing body plate hugging the flanks & sweeping backward
        wing_plate = [
            Vector((0.17 * side, 0.00, 0.57)),
            Vector((0.33 * side, 0.10, 0.55)),
            Vector((0.40 * side, 0.24, 0.43)),
            Vector((0.28 * side, 0.26, 0.30)),
            Vector((0.18 * side, 0.14, 0.34)),
        ]
        body.bevel_plate(wing_plate, Vector((-0.015 * side, 0.020, -0.018)), "brown", "cream", "choc", bevel=0.22)
        # Tier 1: 5 swept-back primary flight feathers emerging seamlessly from wing plate
        for idx in range(5):
            u = idx / 4.0
            bx = (0.28 + u * 0.10) * side
            by = 0.12 + u * 0.10
            bz = 0.50 - u * 0.08
            tx = (0.37 + (1.0 - u) * 0.09) * side
            ty = 0.26 + u * 0.10
            tz = 0.42 - u * 0.16
            _add_rounded_feather(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5, (by + ty) * 0.5 - 0.010, (bz + tz) * 0.5 + 0.015)),
                Vector((tx, ty, tz)),
                0.068,
                0.076,
                0.022,
                "choc" if idx % 2 == 0 else "feather_band",
                "cream",
            )
        # Tier 2: 4 overlapping upper covert feathers
        for idx in range(4):
            u = idx / 3.0
            bx = (0.18 + u * 0.14) * side
            by = 0.03 + u * 0.07
            bz = 0.55 - u * 0.03
            tx = (0.24 + u * 0.14) * side
            ty = 0.16 + u * 0.07
            tz = 0.43 - u * 0.04
            _add_rounded_feather(
                body,
                Vector((bx, by, bz)),
                Vector(((bx + tx) * 0.5, (by + ty) * 0.5 - 0.008, (bz + tz) * 0.5 + 0.012)),
                Vector((tx, ty, tz)),
                0.068,
                0.074,
                0.020,
                "brown" if idx % 2 == 0 else "feather_band",
                "cream_sh",
            )

    # 7 fanned overlapping banded tail feathers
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
        ang = (idx - 3) * 0.20
        tx = math.sin(ang) * 0.24
        ty = 0.37 + math.cos(ang) * 0.045
        tz = 0.195 - abs(idx - 3) * 0.010
        _add_rounded_feather(
            body,
            Vector((tx * 0.22, 0.14, 0.295)),
            Vector((tx * 0.64, 0.26, 0.250)),
            Vector((tx, ty, tz)),
            0.064,
            0.078,
            0.022,
            p_top,
            p_bot,
        )

    # Pale tan-pink songbird legs & 3-forward + rear glossy hooked talons grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.095 * side, 0.00, 0.275), 0.060, 0.064, 0.058, "brown", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.095 * side, 0.00, 0.28), 0.056, 0.060),
                ((0.105 * side, 0.01, 0.19), 0.042, 0.044),
            ],
            "brown",
            segs=8,
            cap_start="cream_sh",
            cap_end="brown",
        )
        body.limb(
            [
                ((0.105 * side, 0.01, 0.20), 0.026, 0.026),
                ((0.105 * side, 0.02, 0.10), 0.020, 0.022),
                ((0.105 * side, -0.010, 0.022), 0.020, 0.024),
            ],
            "foot",
            segs=8,
            cap_start="foot",
            cap_end="foot",
        )
        prev_mk = body.mat_kind
        # 3 forward toes with curved glossy hooked talons grounded at Z=0
        for ang in (-0.38, 0.0, 0.38):
            dx = math.sin(ang) * 0.058
            dy = -0.068 * math.cos(ang)
            mid_pt = Vector((0.105 * side + dx * 0.56, -0.014 + dy * 0.56, 0.022))
            tip_pt = Vector((0.105 * side + dx, -0.014 + dy, 0.014))
            body.limb(
                [((0.105 * side, -0.014, 0.020), 0.014, 0.014), (mid_pt, 0.011, 0.011), (tip_pt, 0.009, 0.009)],
                "foot",
                segs=5,
                cap_end="foot",
            )
            body.mat_kind = "gloss"
            hook_mid = Vector((0.105 * side + dx * 1.15, -0.014 + dy * 1.18, 0.012))
            hook_tip = Vector((0.105 * side + dx * 1.28, -0.014 + dy * 1.32, 0.002))
            body.limb(
                [(tip_pt, 0.009, 0.009), (hook_mid, 0.006, 0.006), (hook_tip, 0.002, 0.002)],
                "talon_claw",
                segs=5,
                cap_start="talon_claw",
                cap_end="talon_claw",
                smooth_path=False,
            )
            body.mat_kind = prev_mk
        # Rear hallux toe with curved glossy hooked talon grounded at Z=0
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
        ("Root", None, (0.0, 0.0, 0.26), (0.0, 0.0, 0.40)),
        ("Body", "Root", (0.0, 0.0, 0.40), (0.0, -0.02, 0.65)),
        ("Head", "Body", (0.0, -0.04, 0.65), (0.0, -0.06, 0.97)),
        ("Wing.L", "Body", (0.17, 0.01, 0.56), (0.53, 0.10, 0.50)),
        ("Wing.R", "Body", (-0.17, 0.01, 0.56), (-0.53, 0.10, 0.50)),
        ("Tail", "Root", (0.0, 0.14, 0.30), (0.0, 0.36, 0.22)),
        ("Leg.L", "Root", (0.095, 0.00, 0.28), (0.105, -0.010, 0.022)),
        ("Leg.R", "Root", (-0.095, 0.00, 0.28), (-0.105, -0.010, 0.022)),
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
        target_z=0.56,
        ortho_scale=1.50,
        face_target=head_c,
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
