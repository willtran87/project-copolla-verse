"""Build and export Batch B of the 6 Gen 1 Title Screen Joe-faced creatures in Blender 5.1.

Creatures:
  1. gastlyjoe    (#092 Gastly)    sleek obsidian orb with billowing asymmetrical translucent purple cloud miasma
  2. dittojoe     (#132 Ditto)     soft-faceted undulating lilac jelly mound with blended side lobes & wavy top
  3. pidgeottojoe (#017 Pidgeotto) forward-angled raptor with sculpted hawk cranium, swept crimson crest & fanned tail
  4. onixjoe      (#095 Onix)      towering 14-boulder serpentine arch with chiseled boulder brow/jaw & tall horn
  5. ponytajoe    (#077 Ponyta)    TRUE HORIZONTAL EQUINE HORSE with arched neck, sculpted horse head, hooves & flame mane/tail
  6. magikarpjoe  (#129 Magikarp)  mid-leap curved orange carp with sculpted fish head, diamond scales, gold crown & whiskers

Every creature wears Joe's exact 1024px face via `joe_face.py`, faces -Y, is grounded at Z=0,
and exports 4 NLA clips in exact order: Idle, Walk, Attack, Hit.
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
from blender.build_creatures import _add_curved_blade, bake_and_finish, make_w_dict  # noqa: E402


def _make_translucent_vc_mat(
    name: str,
    alpha: float = 0.56,
    roughness: float = 0.80,
    emit_strength: float = 0.14,
) -> bpy.types.Material:
    """Create a double-sided translucent vertex-colored material for wispy gas/aura meshes."""
    mat, nt, bsdf = core.new_principled(name, roughness=roughness, metallic=0.0)
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    vc.location = (-280, 0)
    nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Alpha"].default_value = alpha
    spec_in = bsdf.inputs.get("Specular IOR Level")
    if spec_in is not None:
        spec_in.default_value = 0.06
    if emit_strength > 0.0:
        emit_col = bsdf.inputs.get("Emission Color")
        emit_str = bsdf.inputs.get("Emission Strength")
        if emit_col is not None and emit_str is not None:
            nt.links.new(vc.outputs["Color"], emit_col)
            emit_str.default_value = emit_strength
    if hasattr(mat, "blend_method"):
        mat.blend_method = "BLEND"
    mat.use_backface_culling = False
    return mat


def _setup_sculpted_creature(
    title: str,
    pal: dict[str, str],
    tags: list[str],
    head_c: tuple[float, float, float],
    head_r: tuple[float, float, float],
    seed: int,
    head_pal: str,
    rim_pal: str | None = None,
    face_scale: tuple[float, float] = (0.74, 0.70),
    head_tag: str = "head",
    segs: int = 12,
    rings: int = 8,
    rim_width: float = 0.014,
    protrude: float = 0.008,
    mat_kind: str = "body",
):
    """Initialize scene, materials, and a sculpted low-poly Pokémon head carrying Joe's flush face."""
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials(f"Mat_{title}")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, f"Mat_{title}_Face")

    body = core.Part(f"{title}_Body")
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        f"{title}_Face",
        head_c,
        head_r,
        head_pal,
        pal_rim=rim_pal,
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


def _add_chiseled_boulder(
    part: core.Part,
    center: tuple[float, float, float],
    radii: tuple[float, float, float],
    pal_main: str,
    pal_hi: str,
    pal_dk: str,
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
    crag_dir: tuple[float, float, float] = (0.4, -0.2, 0.6),
    segs: int = 10,
    jitter_amp: float = 1.0,
    rings: int = 6,
    keep_front_flush: bool = False,
):
    """Build a rugged chiseled low-poly rock boulder with rich faceted mineral planes."""
    c = Vector(center)
    rx, ry, rz = radii
    rot = Euler(rot_euler, "XYZ").to_matrix()

    bot = part.vert(c + rot @ Vector((0.0, 0.0, -rz * 0.94)))
    top = part.vert(c + rot @ Vector((0.0, 0.0, rz * 0.94)))
    ring_verts = []
    for r in range(1, rings):
        phi = -math.pi / 2 + math.pi * r / rings
        cp, sp = math.cos(phi), math.sin(phi)
        row = []
        for s in range(segs):
            th = 2.0 * math.pi * s / segs + (0.20 if r % 2 == 1 else -0.10)
            wob = 1.0 + jitter_amp * (0.095 * math.sin(3.0 * th + r * 1.7) + 0.065 * math.cos(2.0 * th - r))
            if keep_front_flush and math.sin(th) < -0.25:
                wob = min(wob, 0.96)
            local = Vector((rx * wob * cp * math.cos(th), ry * wob * cp * math.sin(th), rz * sp))
            row.append(part.vert(c + rot @ local))
        ring_verts.append(row)

    for s in range(segs):
        sn = (s + 1) % segs
        part.face((bot, ring_verts[0][sn], ring_verts[0][s]), pal_dk)
        part.face((ring_verts[-1][s], ring_verts[-1][sn], top), pal_hi)
    for r in range(len(ring_verts) - 1):
        a, b = ring_verts[r], ring_verts[r + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            pk = pal_hi if (r >= len(ring_verts) - 2 and s % 3 == 0) else (pal_dk if (r == 0 and s % 2 == 1) else pal_main)
            part.face((a[s], a[sn], b[sn], b[s]), pk)

    d = Vector(crag_dir)
    if d.length > 1e-6:
        d.normalize()
    part.octa(
        c + Vector((d.x * rx * 0.28, d.y * ry * 0.28, d.z * rz * 0.28)),
        rx * 0.62,
        ry * 0.58,
        rz * 0.60,
        pal_hi,
    )


def _add_flowing_flame_wave(
    body: core.Part,
    pts: list[tuple[float, float, float]],
    r_base: float,
    pal_out: str,
    pal_mid: str,
    pal_in: str,
    curl_vec: tuple[float, float, float] = (0.0, 0.06, 0.04),
    segs: int = 5,
    base_pal: str | None = None,
):
    """Build a gracefully S-curved multi-tongue 3D flame plume along a 3-point or 4-point path."""
    if len(pts) >= 4:
        b, m1, m2, t = Vector(pts[0]), Vector(pts[1]), Vector(pts[2]), Vector(pts[3])
        m = m1.lerp(m2, 0.5)
    else:
        b, m, t = Vector(pts[0]), Vector(pts[1]), Vector(pts[2])
        m1 = b.lerp(m, 0.55)
        m2 = m.lerp(t, 0.45)
    cv = Vector(curl_vec)

    # Sculpted rounded flame base tuft
    body.sphere(b, r_base * 0.90, r_base * 0.98, r_base * 0.90, base_pal or pal_out, segs=7, rings=4)

    # Smooth S-curved outer flame ribbon using catmull-rom lofted rings
    curve_pts = core.catmull([b, m1 + cv * 0.25, m2 - cv * 0.15, t + cv * 0.35], samples=2)
    mc = len(curve_pts)
    rings_out = []
    for i, p in enumerate(curve_pts):
        u_t = i / max(1, mc - 1)
        tan = (curve_pts[min(i + 1, mc - 1)] - curve_pts[max(i - 1, 0)]).normalized()
        u_ax, v_ax = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
        env = max(0.03, (0.65 + 0.55 * math.sin(u_t * math.pi * 0.72)) * (1.0 - u_t ** 1.45))
        rings_out.append(core.axis_ring(p, u_ax, v_ax, r_base * 1.06 * env, r_base * 0.84 * env, segs))
    body.loft(
        rings_out,
        lambda k, _i: pal_mid if k / max(1, mc - 2) >= 0.55 else pal_out,
        closed=True,
        cap_start=base_pal or pal_out,
        cap_end=pal_mid,
    )

    # Bright golden inner core tongue
    body.fur_plume(
        b + Vector((0.0, -0.015, 0.010)),
        b.lerp(m, 0.82) + cv * 0.32,
        b.lerp(t, 0.72) + Vector((r_base * 0.16, 0.012, 0.012)),
        r_base * 1.24,
        r_base * 1.02,
        pal_in,
        pal_mid,
        segs=5,
    )


def _add_equine_leg(
    body: core.Part,
    tag: str,
    lx: float,
    ly: float,
    top_z: float,
    pal_coat: str,
    pal_sh: str,
    pal_hoof: str,
    flame_pal: tuple[str, str, str] = ("flame_out", "flame_mid", "flame_in"),
):
    """Build a sleek athletic articulated equine leg with knee/hock joint, crisp multi-tongue fetlock flame & wedge hoof."""
    body.tag = tag
    is_front = ly < 0.05
    side = 1.0 if lx >= 0.0 else -1.0

    # Muscular upper shoulder/thigh cap
    body.sphere((lx * 0.88, ly, top_z), 0.072, 0.078, 0.074, pal_coat, segs=9, rings=5)

    if is_front:
        leg_pts = [
            ((lx * 0.92, ly, top_z), 0.058, 0.064),
            ((lx * 0.98, ly + 0.016, top_z * 0.68), 0.042, 0.046),
            ((lx * 0.99, ly - 0.010, top_z * 0.44), 0.032, 0.036),
            ((lx * 1.00, ly + 0.004, top_z * 0.20), 0.025, 0.027),
            ((lx * 1.00, ly - 0.008, 0.062), 0.028, 0.030),
        ]
        knee_pt = (lx * 0.99, ly - 0.010, top_z * 0.44)
    else:
        leg_pts = [
            ((lx * 0.92, ly, top_z), 0.072, 0.082),
            ((lx * 0.99, ly - 0.018, top_z * 0.72), 0.050, 0.058),
            ((lx * 1.01, ly + 0.058, top_z * 0.48), 0.036, 0.042),
            ((lx * 1.00, ly + 0.018, top_z * 0.22), 0.025, 0.028),
            ((lx * 1.00, ly - 0.006, 0.062), 0.028, 0.030),
        ]
        knee_pt = (lx * 1.01, ly + 0.058, top_z * 0.48)

    body.limb(leg_pts, pal_coat, segs=8, cap_start=pal_coat, cap_end=pal_sh, smooth_path=False)
    body.sphere(knee_pt, 0.033, 0.035, 0.033, pal_sh, segs=7, rings=4)

    # Angled wedge dark-slate equine hoof grounded cleanly at Z=0
    hx, hy = lx, ly - 0.014
    r_bot = core.ellipse_ring(hx, hy - 0.010, 0.000, 0.040, 0.050, 8)
    r_mid = core.ellipse_ring(hx, hy - 0.004, 0.028, 0.037, 0.045, 8)
    r_top = core.ellipse_ring(hx, hy + 0.004, 0.064, 0.030, 0.034, 8)
    body.loft([r_bot, r_mid, r_top], pal_hoof, cap_start=pal_hoof, cap_end=pal_hoof)

    # Multi-tongue swept-back orange-and-gold fetlock flame licks hugging the cannon bone
    _add_flowing_flame_wave(
        body,
        [
            (hx, hy + 0.002, 0.072),
            (hx + 0.034 * side, hy + 0.088, 0.155),
            (hx + 0.046 * side, hy + 0.140, 0.255),
            (hx + 0.022 * side, hy + 0.185, 0.345),
        ],
        0.038,
        flame_pal[0],
        flame_pal[1],
        flame_pal[2],
        curl_vec=(0.022 * side, 0.025, 0.032),
        segs=6,
        base_pal=flame_pal[2],
    )
    _add_flowing_flame_wave(
        body,
        [
            (hx, hy + 0.000, 0.098),
            (hx + 0.042 * side, hy + 0.062, 0.175),
            (hx + 0.030 * side, hy + 0.112, 0.262),
        ],
        0.030,
        flame_pal[1],
        flame_pal[2],
        flame_pal[2],
        curl_vec=(-0.016 * side, 0.022, 0.024),
        segs=5,
        base_pal=flame_pal[2],
    )
    _add_curved_blade(
        body,
        Vector((hx + 0.004 * side, hy + 0.022, 0.112)),
        Vector((hx + 0.024 * side, hy + 0.082, 0.195)),
        Vector((hx + 0.012 * side, hy + 0.142, 0.285)),
        0.038,
        0.042,
        0.016,
        flame_pal[0],
        flame_pal[1],
        up_hint=Vector((1, 0, 0)),
    )


# ======================================================================================
# 1. GASTLYJOE (#092 Gastly) — obsidian orb + billowing translucent purple cloud miasma
# ======================================================================================
def build_gastlyjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "obsidian": "#141022",
        "obsidian_dk": "#0b0815",
        "obsidian_rim": "#231b38",
        "gas_deep": "#44266e",
        "gas_violet": "#663e9c",
        "gas_orchid": "#8e5ec9",
        "gas_wisp": "#b488e2",
    }
    tags = ["root", "body", "head", "gas_a", "gas_b", "wisps"]
    orb_c = (0.0, -0.02, 0.62)
    orb_r = (0.305, 0.305, 0.305)
    head_c = (0.0, orb_c[1] - orb_r[1], orb_c[2])

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Gastlyjoe")
    mat_gas_inner = _make_translucent_vc_mat("Mat_Gastlyjoe_GasInner", alpha=0.60, roughness=0.80, emit_strength=0.14)
    mat_gas_outer = _make_translucent_vc_mat("Mat_Gastlyjoe_GasOuter", alpha=0.36, roughness=0.86, emit_strength=0.18)
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Gastlyjoe_Face")

    body = core.Part("Gastlyjoe_Body")
    body.tag = "head"
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Gastlyjoe_Face",
        center=orb_c,
        radius_xyz=orb_r,
        face_scale=(0.86, 0.84),
        bone_tag="head",
        rim_part=None,
        rim_pal=None,
        rim_width=0.008,
        protrude=0.008,
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=201,
        uv_fn=uv_fn,
        jitter=0.014,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # Crisp faceted near-black / deep charcoal-indigo spherical gas core (16 segs x 10 rings)
    body.tag = "head"
    body.sphere(orb_c, orb_r[0], orb_r[1], orb_r[2], "obsidian", segs=16, rings=10)
    core.finalize(body, mat_pal, col, seed=202, jitter=0.024, shade_min=0.72)

    def _add_swirl_plume(part: core.Part, pts_rads, pal_base: str, pal_tip: str, segs_p: int = 8):
        rings_p = []
        m = len(pts_rads)
        for idx, (pt, rx, ry) in enumerate(pts_rads):
            p = Vector(pt)
            if idx == 0:
                tan = (Vector(pts_rads[1][0]) - p).normalized()
            elif idx == m - 1:
                tan = (p - Vector(pts_rads[m - 2][0])).normalized()
            else:
                tan = (Vector(pts_rads[idx + 1][0]) - Vector(pts_rads[idx - 1][0])).normalized()
            u_ax, v_ax = core.ortho_frame(tan, Vector((0.0, -1.0, 0.0)))
            rings_p.append(core.axis_ring(p, u_ax, v_ax, rx, ry, segs_p))
        part.loft(
            rings_p,
            lambda k, _i: pal_tip if k >= m - 2 else pal_base,
            closed=True,
            cap_start=pal_base,
            cap_end=pal_tip,
        )

    # Layer 1: Sculpted billowing deep-violet & violet gas mass solidly anchored behind the core orb
    gas_in = core.Part("Gastlyjoe_GasInner")
    inner_clouds = [
        ("gas_a", (0.00, 0.16, 0.62), (0.34, 0.24, 0.33), "gas_deep", 12, 6),
        ("gas_a", (0.24, 0.13, 0.79), (0.24, 0.20, 0.23), "gas_violet", 11, 6),
        ("gas_b", (-0.23, 0.13, 0.76), (0.23, 0.19, 0.22), "gas_violet", 11, 6),
        ("gas_a", (0.32, 0.13, 0.54), (0.23, 0.19, 0.21), "gas_deep", 11, 6),
        ("gas_b", (-0.30, 0.13, 0.52), (0.22, 0.19, 0.20), "gas_deep", 11, 6),
        ("gas_a", (0.13, 0.15, 0.90), (0.20, 0.18, 0.19), "gas_orchid", 10, 5),
        ("gas_b", (-0.11, 0.15, 0.88), (0.19, 0.17, 0.18), "gas_violet", 10, 5),
        ("gas_a", (0.17, 0.15, 0.38), (0.19, 0.17, 0.17), "gas_deep", 10, 5),
        ("gas_b", (-0.17, 0.15, 0.37), (0.18, 0.17, 0.17), "gas_deep", 10, 5),
        ("gas_a", (0.00, 0.28, 0.63), (0.27, 0.22, 0.26), "gas_violet", 11, 6),
    ]
    for tag, ctr, rads, pk, sg, rg in inner_clouds:
        gas_in.tag = tag
        gas_in.sphere(ctr, rads[0], rads[1], rads[2], pk, segs=sg, rings=rg)

    core.finalize(gas_in, mat_gas_inner, col, seed=203, jitter=0.022, shade_min=0.76)

    # Layer 2: Airy billowing lavender & violet swirling smoke puffs solidly anchored into inner gas (0 floating parts)
    gas_out = core.Part("Gastlyjoe_GasOuter")
    outer_clouds = [
        ("gas_b", (0.36, 0.16, 0.84), (0.19, 0.17, 0.18), "gas_orchid", 10, 5),
        ("gas_a", (0.45, 0.17, 0.63), (0.19, 0.17, 0.19), "gas_wisp", 10, 5),
        ("gas_b", (0.35, 0.17, 0.42), (0.17, 0.16, 0.16), "gas_orchid", 10, 5),
        ("gas_b", (-0.28, 0.16, 0.86), (0.18, 0.16, 0.17), "gas_violet", 10, 5),
        ("gas_a", (-0.39, 0.17, 0.62), (0.18, 0.16, 0.17), "gas_orchid", 10, 5),
        ("gas_b", (-0.30, 0.17, 0.42), (0.16, 0.15, 0.15), "gas_violet", 10, 5),
        ("gas_a", (0.04, 0.17, 0.95), (0.19, 0.17, 0.18), "gas_orchid", 10, 5),
        ("gas_a", (0.00, 0.18, 0.31), (0.19, 0.16, 0.14), "gas_deep", 10, 5),
        # Sculpted overlapping outer billows & wispy smoke-puff clusters (deeply bridged, zero tentacles)
        ("wisps", (0.48, 0.17, 0.90), (0.125, 0.115, 0.120), "gas_wisp", 9, 5),
        ("wisps", (0.55, 0.19, 0.72), (0.115, 0.105, 0.115), "gas_orchid", 9, 5),
        ("wisps", (0.45, 0.19, 0.44), (0.105, 0.095, 0.100), "gas_orchid", 9, 5),
        ("wisps", (-0.42, 0.17, 0.88), (0.115, 0.105, 0.110), "gas_orchid", 9, 5),
        ("wisps", (-0.50, 0.19, 0.66), (0.110, 0.100, 0.108), "gas_wisp", 9, 5),
        ("wisps", (-0.39, 0.19, 0.39), (0.100, 0.092, 0.095), "gas_violet", 9, 5),
        ("wisps", (0.16, 0.18, 1.07), (0.120, 0.110, 0.115), "gas_wisp", 9, 5),
        ("wisps", (-0.14, 0.18, 1.03), (0.110, 0.100, 0.105), "gas_orchid", 9, 5),
        ("wisps", (0.28, 0.19, 0.28), (0.100, 0.092, 0.090), "gas_violet", 9, 5),
        ("wisps", (-0.23, 0.19, 0.27), (0.095, 0.088, 0.088), "gas_violet", 9, 5),
    ]
    for tag, ctr, rads, pk, sg, rg in outer_clouds:
        gas_out.tag = tag
        gas_out.sphere(ctr, rads[0], rads[1], rads[2], pk, segs=sg, rings=rg)

    # 4 short plump swirling smoke-curl lobes (wide rounded tips, zero thin crab-leg hooks)
    swirl_plumes = [
        ("gas_a", [((0.36, 0.16, 0.84), 0.125, 0.110), ((0.49, 0.18, 0.94), 0.105, 0.092), ((0.56, 0.19, 0.88), 0.072, 0.066)], "gas_orchid", "gas_wisp"),
        ("gas_b", [((-0.30, 0.16, 0.84), 0.120, 0.105), ((-0.43, 0.18, 0.94), 0.098, 0.086), ((-0.49, 0.19, 0.87), 0.066, 0.060)], "gas_violet", "gas_orchid"),
        ("wisps", [((0.06, 0.17, 0.94), 0.120, 0.105), ((0.14, 0.19, 1.09), 0.096, 0.086), ((0.06, 0.20, 1.15), 0.068, 0.062)], "gas_orchid", "gas_wisp"),
        ("wisps", [((0.42, 0.17, 0.62), 0.118, 0.105), ((0.56, 0.19, 0.66), 0.095, 0.086), ((0.59, 0.20, 0.57), 0.066, 0.060)], "gas_orchid", "gas_wisp"),
    ]
    for tag, pts_rads, p_base, p_tip in swirl_plumes:
        gas_out.tag = tag
        _add_swirl_plume(gas_out, pts_rads, p_base, p_tip, segs_p=8)

    core.finalize(gas_out, mat_gas_outer, col, seed=204, jitter=0.020, shade_min=0.78)

    bones = [
        ("Root", None, (0.0, 0.0, 0.20), (0.0, 0.0, 0.42)),
        ("Body", "Root", (0.0, 0.0, 0.46), (0.0, 0.0, 0.78)),
        ("Head", "Body", (0.0, 0.0, 0.54), (0.0, 0.0, 0.78)),
        ("GasA", "Body", (0.0, 0.12, 0.62), (0.0, 0.12, 0.90)),
        ("GasB", "Body", (0.0, 0.12, 0.62), (0.0, 0.12, 0.90)),
        ("Wisps", "Body", (0.0, 0.12, 0.62), (0.0, 0.12, 0.90)),
    ]
    arm = core.build_armature_from_spec("Gastlyjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict({"root": "Root", "body": "Body", "head": "Head", "gas_a": "GasA", "gas_b": "GasB", "wisps": "Wisps"}),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        s2 = math.sin(4 * math.pi * t)
        c2 = math.cos(4 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 6 * s), ((0, 1, 0), 5 * c)],
                "Head": [((0, 0, 1), 8 * c), ((1, 0, 0), 4 * s)],
                "GasA": [((0, 1, 0), 22 * s), ((0, 0, 1), 12 * c)],
                "GasB": [((0, 1, 0), -22 * s2), ((0, 0, 1), -12 * c2)],
                "Wisps": [((0, 0, 1), 18 * s)],
            },
            (0, 0, 0.055 * s + 0.055),
            {
                "GasA": {"scale": (1.02 + 0.12 * s, 1.02 - 0.08 * c, 1.02 + 0.12 * s), "loc": (0.0, 0.015 * (1.0 + c), 0.018 * s)},
                "GasB": {"scale": (1.02 - 0.12 * s, 1.02 + 0.08 * c2, 1.02 - 0.12 * s), "loc": (0.0, 0.015 * (1.0 - c), -0.018 * s)},
                "Wisps": {"scale": (1.02 + 0.14 * c2, 1.02 + 0.12 * s2, 1.02 + 0.14 * c2), "loc": (0.018 * s, 0.010 * (1.0 + c), 0.026 * c)},
            },
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        s2 = math.sin(4 * math.pi * t)
        c2 = math.cos(4 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 14), ((0, 1, 0), 7 * s)],
                "GasA": [((0, 1, 0), 28 * s), ((1, 0, 0), -10)],
                "GasB": [((0, 1, 0), -28 * s2), ((1, 0, 0), -8)],
                "Wisps": [((0, 0, 1), 22 * s)],
            },
            (0, 0, 0.06 + 0.04 * abs(s)),
            {
                "GasA": {"scale": (1.02 + 0.12 * s2, 1.02 - 0.08 * c2, 1.02 + 0.12 * s2), "loc": (0.0, 0.020 * (1.0 + c), 0.015 * s2)},
                "GasB": {"scale": (1.02 - 0.12 * s2, 1.02 + 0.08 * c2, 1.02 - 0.12 * s2), "loc": (0.0, 0.020 * (1.0 - c), -0.015 * s2)},
                "Wisps": {"scale": (1.02 + 0.14 * s2, 1.02 + 0.10 * c2, 1.02 + 0.14 * s2), "loc": (0.022 * c, 0.025, 0.024 * s)},
            },
        )

    def attack(t):
        if t < 0.30:
            w = math.sin(math.pi * 0.5 * (t / 0.30))
            return (
                {"Body": [((1, 0, 0), -14 * w)], "GasA": [((0, 1, 0), -35 * w)], "GasB": [((0, 1, 0), 35 * w)]},
                (0, 0.12 * w, 0.04 * w),
                {
                    "GasA": {"scale": (1.0 - 0.12 * w, 1.0 - 0.10 * w, 1.0 - 0.12 * w)},
                    "GasB": {"scale": (1.0 - 0.12 * w, 1.0 - 0.10 * w, 1.0 - 0.12 * w)},
                    "Wisps": {"scale": (0.90, 0.90, 0.90)},
                },
            )
        u = (t - 0.30) / 0.70
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 22 * p)],
                "Head": [((1, 0, 0), -10 * p)],
                "GasA": [((0, 1, 0), 180 * u)],
                "GasB": [((0, 1, 0), -180 * u)],
                "Wisps": [((0, 0, 1), 65 * p)],
            },
            (0, -0.26 * p + 0.12 * blend, 0.08 * p),
            {
                "GasA": {"scale": (1.0 + 0.30 * p, 1.0 + 0.24 * p, 1.0 + 0.30 * p), "loc": (0.0, 0.04 * p, 0.03 * p)},
                "GasB": {"scale": (1.0 + 0.28 * p, 1.0 + 0.26 * p, 1.0 + 0.28 * p), "loc": (0.0, 0.05 * p, -0.02 * p)},
                "Wisps": {"scale": (1.0 + 0.25 * p, 1.0 + 0.25 * p, 1.0 + 0.25 * p), "loc": (0.0, 0.03 * p, 0.05 * p)},
            },
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "GasA": [((0, 1, 0), 26 * p), ((1, 0, 0), -14 * p)],
                "GasB": [((0, 1, 0), -26 * p), ((1, 0, 0), -14 * p)],
                "Wisps": [((0, 0, 1), -32 * p)],
            },
            (0, 0.16 * p, 0.04 * p),
            {
                "GasA": {"scale": (1.0 + 0.22 * p, 1.0 + 0.16 * p, 1.0 + 0.22 * p), "loc": (0.02 * p, 0.06 * p, 0.04 * p)},
                "GasB": {"scale": (1.0 + 0.22 * p, 1.0 + 0.16 * p, 1.0 + 0.22 * p), "loc": (-0.02 * p, 0.06 * p, 0.03 * p)},
                "Wisps": {"scale": (1.0 + 0.30 * p, 1.0 + 0.30 * p, 1.0 + 0.30 * p), "loc": (0.0, 0.08 * p, 0.05 * p)},
            },
        )

    bake_and_finish(
        "gastlyjoe",
        col,
        arm,
        [("Idle", 2.2, idle), ("Walk", 0.9, walk), ("Attack", 0.85, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.62,
        ortho_scale=1.56,
        face_target=head_c,
    )


# ======================================================================================
# 2. DITTOJOE (#132 Ditto) — soft-faceted undulating lilac slime mound at Z=0
# ======================================================================================
def build_dittojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "lilac_pink": "#b79bdc",
        "lilac_hi": "#d5c0f0",
        "lilac_dk": "#8d73b8",
        "lilac_mid": "#a487cc",
    }
    tags = ["root", "body", "head", "arm_l", "arm_r"]
    blob_c = (0.0, 0.01, 0.305)
    blob_r = (0.405, 0.320, 0.305)
    head_c = (0.0, blob_c[1] - blob_r[1], blob_c[2])

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Dittojoe")
    for m in mat_pal:
        if m.node_tree:
            bsdf = m.node_tree.nodes.get("Principled BSDF")
            if bsdf is not None:
                bsdf.inputs["Roughness"].default_value = 0.28
                spec_in = bsdf.inputs.get("Specular IOR Level")
                if spec_in is not None:
                    spec_in.default_value = 0.65
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Dittojoe_Face")

    body = core.Part("Dittojoe_Body")
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Dittojoe_Face",
        center=blob_c,
        radius_xyz=blob_r,
        face_scale=(0.74, 0.72),
        bone_tag="body",
        rim_part=None,
        rim_pal=None,
        rim_width=0.008,
        protrude=0.012,
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=211,
        uv_fn=uv_fn,
        jitter=0.014,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # v13: unified undulating amorphous lavender jelly-blob with ruffled base skirt & seamless lifted stub-arms.
    z_top = 0.625
    rz_top = z_top - blob_c[2]
    z_levels = [0.0, 0.016, 0.042, 0.080, 0.128, 0.185, 0.245, 0.305, 0.365, 0.425, 0.480, 0.530, 0.572, 0.602, 0.618, 0.625]
    n_seg = 28
    rings = []
    for k, z in enumerate(z_levels):
        tl = z / z_top
        if z >= blob_c[2]:
            sv = (z - blob_c[2]) / rz_top
        else:
            sv = max(-0.56, (z - blob_c[2]) / blob_r[2])
        sv = min(0.985, sv)
        cv = math.sqrt(max(0.0, 1.0 - sv * sv))

        sv_e = max(-0.56, min(0.985, (z - blob_c[2]) / blob_r[2]))
        cv_e = math.sqrt(max(0.0, 1.0 - sv_e * sv_e))

        # Thick rounded puddle skirt flare (tucks slightly at z=0 for soft jelly roll)
        flare_base = 0.185 * ((1.0 - min(1.0, z / 0.18)) ** 1.35)
        if z < 0.018:
            flare_base *= 0.88
        s_rx = blob_r[0] * 0.94 * cv + flare_base
        s_ry = blob_r[1] * 0.96 * cv + flare_base * 0.88
        e_rx = blob_r[0] * cv_e + flare_base * 0.50
        e_ry = blob_r[1] * cv_e + flare_base * 0.42

        face_h_w = max(0.0, min(1.0, (0.54 - z) / 0.08)) * max(0.0, min(1.0, (z - 0.05) / 0.13))
        skirt_w = max(0.0, 1.0 - z / 0.28) ** 1.15
        mid_w = math.sin(math.pi * min(1.0, tl))
        crown_w = max(0.0, (tl - 0.58) / 0.42)
        arm_env = math.exp(-((z - 0.365) / 0.095) ** 2)

        ring = []
        for i in range(n_seg):
            th = -math.pi / 2 + 2.0 * math.pi * i / n_seg
            a_sym = th + math.pi / 2  # 0 at front (-Y), symmetric for +/-X
            ct, st = math.cos(th), math.sin(th)
            back_side = max(0.0, min(1.0, (st + 0.28) / 0.82))
            face_blend = face_h_w * (1.0 - back_side)

            rx = s_rx * (1.0 - face_blend) + e_rx * face_blend
            ry = s_ry * (1.0 - face_blend) + e_ry * face_blend

            # Soft organic melted-blob skirt + smooth rounded crown lobes (no sharp UFO corners!)
            lobe_mod = (
                skirt_w * (0.17 * math.cos(5.0 * a_sym) + 0.08 * math.cos(3.0 * a_sym))
                + mid_w * (0.048 * math.cos(3.0 * a_sym) + 0.028 * math.cos(2.0 * a_sym))
                + crown_w * (0.052 * (-math.cos(2.0 * a_sym)) + 0.024 * math.cos(4.0 * a_sym))
            )
            # Soft rounded stub-arms blended broadly into the gelatinous torso
            ang_r = abs(math.atan2(math.sin(th), math.cos(th)))
            ang_l = abs(math.atan2(math.sin(th - math.pi), math.cos(th - math.pi)))
            arm_bulge = arm_env * (math.exp(-((ang_r / 0.48) ** 2)) + math.exp(-((ang_l / 0.48) ** 2)))

            w = 1.0 + lobe_mod * (1.0 - face_blend * 0.94)
            arm_x = 0.145 * arm_bulge * (1.0 if ct >= 0 else -1.0)
            z_off = (
                skirt_w * 0.016 * math.cos(5.0 * a_sym) * (1.0 - face_blend)
                + crown_w * (1.0 - tl) * 0.032 * (-math.cos(2.0 * a_sym)) * (1.0 - face_blend)
                + 0.048 * arm_bulge
            )
            px = rx * ct * w + arm_x * (1.0 - face_blend * 0.95)
            py = blob_c[1] + ry * st * w
            pz = max(0.0, z + z_off)
            ring.append(Vector((px, py, pz)))
        rings.append(ring)

    body.tag = "body"
    vr = body.loft(
        rings,
        "lilac_pink",
        cap_start="lilac_mid",
        cap_end="lilac_hi",
    )
    for v in vr[0] + vr[1]:
        v[body.vtag] = core.TAG_IDX["root"]
    for row in vr[2:]:
        for v in row:
            if v.co.x > 0.38 and 0.24 < v.co.z < 0.52:
                v[body.vtag] = core.TAG_IDX["arm_l"]
            elif v.co.x < -0.38 and 0.24 < v.co.z < 0.52:
                v[body.vtag] = core.TAG_IDX["arm_r"]

    core.finalize(body, mat_pal, col, seed=212, jitter=0.020, shade_min=0.74, faceted=True)

    bones = [
        ("Root", None, (0.0, 0.02, 0.06), (0.0, 0.02, 0.18)),
        ("Body", "Root", (0.0, 0.02, 0.14), (0.0, 0.02, 0.50)),
        ("Head", "Body", (0.0, 0.03, 0.52), (0.0, 0.03, 0.70)),
        ("Arm.L", "Body", (0.39, 0.02, 0.33), (0.57, -0.01, 0.41)),
        ("Arm.R", "Body", (-0.39, 0.02, 0.33), (-0.57, -0.01, 0.38)),
    ]
    arm = core.build_armature_from_spec("Dittojoe", bones, col)
    w_map = make_w_dict({"root": "Root", "body": "Body", "head": "Head", "arm_l": "Arm.L", "arm_r": "Arm.R"})

    def _ditto_w(co: Vector) -> dict[str, float]:
        t_root = 1.0 - core.smooth(0.05, 0.24, co.z)
        t_al = core.smooth(0.32, 0.44, co.x) * core.smooth(0.18, 0.28, co.z) * (1.0 - core.smooth(0.48, 0.58, co.z))
        t_ar = core.smooth(0.32, 0.44, -co.x) * core.smooth(0.18, 0.28, co.z) * (1.0 - core.smooth(0.48, 0.58, co.z))
        w_body = max(0.0, 1.0 - t_root - t_al - t_ar)
        return {"Root": t_root, "Body": w_body, "Arm.L": t_al, "Arm.R": t_ar}

    w_map["root"] = _ditto_w
    w_map["body"] = _ditto_w
    w_map["arm_l"] = _ditto_w
    w_map["arm_r"] = _ditto_w
    core.skin_by_tags(arm, w_map)

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        w2 = math.sin(4 * math.pi * t)
        c2 = math.cos(4 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 7 * s), ((1, 0, 0), 5 * c), ((0, 0, 1), 5 * s)],
                "Head": [((0, 0, 1), 9 * s), ((0, 1, 0), 8 * c)],
                "Arm.L": [((0, 1, 0), 22 * s), ((0, 0, 1), 12 * c)],
                "Arm.R": [((0, 1, 0), -22 * s), ((0, 0, 1), -12 * c)],
            },
            (0, 0, 0.022 * max(0.0, w2)),
            {
                "Root": {"scale": (1.0 + 0.08 * w2, 1.0, 1.0 + 0.08 * w2)},
                "Body": {"scale": (1.0 - 0.08 * w2, 1.0 + 0.10 * w2, 1.0 - 0.08 * w2)},
                "Head": {"scale": (1.0 + 0.08 * c2, 1.0 - 0.06 * c2, 1.0 + 0.08 * c2)},
                "Arm.L": {"scale": (1.0 + 0.08 * s, 1.0 + 0.14 * c, 1.0 + 0.08 * s)},
                "Arm.R": {"scale": (1.0 - 0.08 * s, 1.0 - 0.14 * c, 1.0 - 0.08 * s)},
            },
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        hop = abs(s)
        sq = math.cos(4 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 12 * hop - 5 * (1.0 - hop)), ((0, 1, 0), 9 * s)],
                "Head": [((1, 0, 0), -8 * hop), ((0, 1, 0), -10 * s)],
                "Arm.L": [((0, 1, 0), 28 * s), ((1, 0, 0), -18 * hop)],
                "Arm.R": [((0, 1, 0), 28 * s), ((1, 0, 0), -18 * hop)],
            },
            (0, 0, 0.080 * hop),
            {
                "Root": {"scale": (1.0 + 0.12 * (1.0 - hop), 1.0, 1.0 + 0.12 * (1.0 - hop))},
                "Body": {"scale": (1.0 - 0.11 * sq, 1.0 + 0.15 * sq, 1.0 - 0.11 * sq)},
                "Head": {"scale": (1.0 + 0.10 * sq, 1.0 - 0.08 * sq, 1.0 + 0.10 * sq)},
                "Arm.L": {"scale": (1.0, 1.0 + 0.16 * hop, 1.0)},
                "Arm.R": {"scale": (1.0, 1.0 + 0.16 * hop, 1.0)},
            },
        )

    def attack(t):
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Head": [((1, 0, 0), 10 * w)],
                    "Arm.L": [((0, 1, 0), -32 * w), ((0, 0, 1), -16 * w)],
                    "Arm.R": [((0, 1, 0), 32 * w), ((0, 0, 1), 16 * w)],
                },
                (0, 0.08 * w, 0.01 * w),
                {
                    "Root": {"scale": (1.0 + 0.18 * w, 1.0, 1.0 + 0.18 * w)},
                    "Body": {"scale": (1.0 + 0.22 * w, 1.0 - 0.20 * w, 1.0 + 0.22 * w)},
                    "Head": {"scale": (1.0 + 0.10 * w, 1.0 - 0.10 * w, 1.0 + 0.10 * w)},
                },
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 28 * p)],
                "Head": [((1, 0, 0), 10 * blend - 18 * p)],
                "Arm.L": [((0, 1, 0), -32 * blend), ((0, 0, 1), -16 * blend + 48 * p), ((1, 0, 0), 26 * p)],
                "Arm.R": [((0, 1, 0), 32 * blend), ((0, 0, 1), 16 * blend - 48 * p), ((1, 0, 0), 26 * p)],
            },
            (0, -0.25 * p + 0.08 * blend, 0.09 * p),
            {
                "Root": {"scale": (1.0 + 0.18 * blend - 0.10 * p, 1.0, 1.0 + 0.18 * blend - 0.10 * p)},
                "Body": {"scale": (1.0 + 0.22 * blend - 0.12 * p, 1.0 - 0.20 * blend + 0.24 * p, 1.0 + 0.22 * blend - 0.12 * p)},
                "Head": {"scale": (1.0 + 0.10 * blend + 0.12 * p, 1.0 - 0.10 * blend + 0.14 * p, 1.0 + 0.10 * blend + 0.12 * p)},
                "Arm.L": {"scale": (1.0, 1.0 + 0.30 * p, 1.0)},
                "Arm.R": {"scale": (1.0, 1.0 + 0.30 * p, 1.0)},
            },
        )

    def hit(t):
        p = math.sin(math.pi * t)
        wob = math.sin(4 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p), ((0, 1, 0), 12 * wob)],
                "Head": [((1, 0, 0), -12 * p), ((0, 0, 1), 14 * wob)],
                "Arm.L": [((0, 1, 0), -36 * p), ((0, 0, 1), 16 * wob)],
                "Arm.R": [((0, 1, 0), 36 * p), ((0, 0, 1), -16 * wob)],
            },
            (0, 0.13 * p, 0.03 * p),
            {
                "Root": {"scale": (1.0 + 0.16 * p, 1.0, 1.0 + 0.16 * p)},
                "Body": {"scale": (1.0 + 0.20 * p + 0.08 * wob, 1.0 - 0.18 * p, 1.0 + 0.20 * p - 0.08 * wob)},
                "Arm.L": {"scale": (1.0, 1.0 + 0.18 * p, 1.0)},
                "Arm.R": {"scale": (1.0, 1.0 + 0.18 * p, 1.0)},
            },
        )

    bake_and_finish(
        "dittojoe",
        col,
        arm,
        [("Idle", 2.0, idle), ("Walk", 0.75, walk), ("Attack", 0.85, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.33,
        ortho_scale=1.24,
        face_target=head_c,
    )


# ======================================================================================
# 3. PIDGEOTTOJOE (#017 Pidgeotto) — forward-angled raptor with swept crimson crest
# ======================================================================================
def build_pidgeottojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "brown": "#9b673f",
        "brown_dk": "#6b4326",
        "cream": "#f6ead0",
        "crest": "#e4566e",
        "crest_hi": "#f68295",
        "crest_dk": "#b8364e",
        "gold": "#e8b44c",
        "leg_pink": "#d6a092",
        "beak": "#eab5b5",
        "claw": "#ece4d4",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    head_c = (0.0, -0.175, 0.800)
    head_r = (0.156, 0.168, 0.138)
    col, mat_pal, body = _setup_sculpted_creature(
        "Pidgeottojoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=221,
        head_pal="brown",
        rim_pal=None,
        face_scale=(0.86, 0.82),
        segs=14,
        rings=9,
        rim_width=0.008,
        protrude=0.008,
        mat_kind="body",
    )

    # Cream raptor cheek plumage, dark raptor eye-streak accents & sleek compact beak below face rim
    body.tag = "head"
    body.limb(
        [
            ((0.0, -0.265, 0.682), 0.036, 0.020),
            ((0.0, -0.335, 0.678), 0.018, 0.014),
            ((0.0, -0.372, 0.665), 0.004, 0.004),
        ],
        "beak",
        segs=7,
        cap_start="beak",
        cap_end="beak",
        smooth_path=False,
    )
    for side in (1, -1):
        body.sphere((0.084 * side, -0.165, 0.755), 0.056, 0.068, 0.050, "cream", segs=9, rings=5)
        streak = [
            Vector((0.102 * side, -0.212, 0.835)),
            Vector((0.155 * side, -0.145, 0.855)),
            Vector((0.158 * side, -0.075, 0.800)),
            Vector((0.122 * side, -0.145, 0.788)),
        ]
        body.bevel_plate(streak, Vector((-0.016 * side, 0.018, 0.0)), "brown_dk", "brown", "brown_dk", bevel=0.20)

    # Long sweeping flowing crimson-pink head crest streaming smoothly backward from cranium (deeply rooted)
    def _add_swept_crest_feather(pts_raw, w0, w_mid, thick, p_top, p_bot):
        pts = core.catmull([Vector(p) for p in pts_raw], samples=3)
        m = len(pts)
        rings = []
        for i, p in enumerate(pts):
            t = i / max(1, m - 1)
            tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, Vector((0, 0, 1)))
            if u.x < 0:
                u = -u
            w = (w0 * (1.0 - 0.25 * t) + w_mid * math.sin(math.pi * min(1.0, t * 0.90))) * (1.0 - 0.82 * (t ** 3.0))
            w = max(0.010, w)
            th = max(0.006, thick * (1.0 - 0.65 * (t ** 2.2)))
            hw, ht = w * 0.5, th * 0.5
            rings.append(
                [
                    p + u * hw - v * (ht * 0.10),
                    p + u * (hw * 0.45) + v * (ht * 0.55),
                    p + v * ht,
                    p - u * (hw * 0.45) + v * (ht * 0.55),
                    p - u * hw - v * (ht * 0.10),
                    p - v * (ht * 0.60),
                ]
            )
        vr = body.loft(rings, lambda k, idx: p_top if idx in (0, 1, 2, 3) else p_bot, cap_start=p_bot)
        tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else Vector((0, 1, -0.3))
        body.fan(vr[-1], pts[-1] + tan_end * 0.015, p_top)

    # Central flowing crimson-pink plume rooted inside cranium, hugging crown and streaming backward
    _add_swept_crest_feather(
        [(0.0, -0.185, 0.875), (0.0, -0.045, 0.955), (0.0, 0.165, 0.915), (0.0, 0.385, 0.765)],
        0.072,
        0.094,
        0.036,
        "crest_hi",
        "crest",
    )
    # Lower layering plume beneath central crest
    _add_swept_crest_feather(
        [(0.0, -0.130, 0.870), (0.0, 0.055, 0.918), (0.0, 0.265, 0.855), (0.0, 0.425, 0.705)],
        0.060,
        0.076,
        0.030,
        "crest",
        "crest_dk",
    )
    # Sweeping side crest plumes hugging the crown & streaming smoothly backward
    for side in (1, -1):
        _add_swept_crest_feather(
            [(0.036 * side, -0.175, 0.868), (0.064 * side, -0.045, 0.935), (0.092 * side, 0.150, 0.888), (0.110 * side, 0.345, 0.730)],
            0.062,
            0.078,
            0.030,
            "crest_hi",
            "crest",
        )
        _add_swept_crest_feather(
            [(0.066 * side, -0.160, 0.855), (0.098 * side, -0.030, 0.905), (0.122 * side, 0.135, 0.848), (0.138 * side, 0.295, 0.690)],
            0.052,
            0.064,
            0.026,
            "crest",
            "crest_dk",
        )

    # Forward-angled avian raptor body (sleek cream breast & brown back)
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.22, 0.08, 0.118, 0.110, 0.128),
            (0.36, 0.01, 0.192, 0.178, 0.190),
            (0.50, -0.06, 0.210, 0.194, 0.198),
            (0.62, -0.11, 0.168, 0.154, 0.162),
            (0.72, -0.15, 0.130, 0.120, 0.126),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda k, i: "cream" if i in (0, 1, 10, 11) else ("brown_dk" if i in (5, 6) else "brown"),
        cap_start="brown_dk",
        cap_end="cream",
    )

    # Layered wing feather tiers seated inside body-tagged shoulder sockets
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = "body"
        body.sphere((0.152 * side, -0.03, 0.595), 0.068, 0.070, 0.066, "brown", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.160 * side, -0.03, 0.60), 0.074, 0.076, 0.070, "brown", segs=8, rings=5)
        body.limb(
            [
                ((0.16 * side, -0.03, 0.60), 0.048, 0.044),
                ((0.32 * side, 0.05, 0.83), 0.038, 0.034),
                ((0.52 * side, 0.16, 0.98), 0.026, 0.022),
                ((0.70 * side, 0.26, 1.07), 0.014, 0.012),
            ],
            "brown_dk",
            segs=7,
            cap_start="brown",
            cap_end="brown_dk",
            smooth_path=True,
        )
        covert_pts = [
            Vector((0.16 * side, -0.02, 0.60)),
            Vector((0.32 * side, 0.06, 0.83)),
            Vector((0.59 * side, 0.21, 1.00)),
            Vector((0.55 * side, 0.24, 0.80)),
            Vector((0.35 * side, 0.16, 0.63)),
            Vector((0.18 * side, 0.07, 0.48)),
        ]
        body.bevel_plate(covert_pts, Vector((0.0, 0.024, -0.018)), "brown", "brown_dk", "brown_dk", bevel=0.20)

        # Tier 1: overlapping cream primary/secondary flight feathers
        feather_specs = [
            ((0.53 * side, 0.18, 0.97), (0.69 * side, 0.26, 1.03), (0.84 * side, 0.34, 1.05), 0.112, 0.108, "cream", "brown_dk"),
            ((0.49 * side, 0.18, 0.89), (0.66 * side, 0.27, 0.92), (0.81 * side, 0.35, 0.92), 0.116, 0.112, "cream", "brown"),
            ((0.44 * side, 0.17, 0.80), (0.61 * side, 0.26, 0.81), (0.76 * side, 0.34, 0.78), 0.116, 0.112, "cream", "brown_dk"),
            ((0.38 * side, 0.16, 0.72), (0.54 * side, 0.24, 0.70), (0.68 * side, 0.32, 0.65), 0.112, 0.106, "cream", "brown"),
            ((0.31 * side, 0.14, 0.63), (0.45 * side, 0.22, 0.59), (0.58 * side, 0.29, 0.52), 0.106, 0.100, "cream", "brown_dk"),
            ((0.24 * side, 0.11, 0.55), (0.35 * side, 0.18, 0.49), (0.46 * side, 0.24, 0.41), 0.098, 0.092, "cream", "brown"),
        ]
        for b_v, m_v, t_v, wb, wm, pt, pb in feather_specs:
            _add_curved_blade(body, Vector(b_v), Vector(m_v), Vector(t_v), wb, wm, 0.020, pt, pb, up_hint=Vector((0, -1, 0)))

        # Tier 2: brown upper covert feathers overlapping the flight feather bases
        covert_tiers = [
            ((0.44 * side, 0.13, 0.87), (0.55 * side, 0.20, 0.89), (0.65 * side, 0.26, 0.88), 0.088, 0.084, "brown", "brown_dk"),
            ((0.37 * side, 0.12, 0.77), (0.47 * side, 0.19, 0.77), (0.57 * side, 0.25, 0.73), 0.090, 0.084, "brown", "brown_dk"),
            ((0.29 * side, 0.10, 0.66), (0.38 * side, 0.17, 0.64), (0.47 * side, 0.22, 0.59), 0.088, 0.082, "brown", "brown_dk"),
        ]
        for b_v, m_v, t_v, wb, wm, pt, pb in covert_tiers:
            _add_curved_blade(body, Vector(b_v), Vector(m_v), Vector(t_v), wb, wm, 0.018, pt, pb, up_hint=Vector((0, -1, 0)))

    # Bold fanned crimson-and-gold tail feathers
    body.tag = "tail"
    tail_feathers = [
        (-0.08, -0.28, 0.08, "crest", "crest_dk"),
        (-0.04, -0.14, 0.06, "gold", "crest"),
        (0.0, 0.0, 0.05, "crest_hi", "gold"),
        (0.04, 0.14, 0.06, "gold", "crest"),
        (0.08, 0.28, 0.08, "crest", "crest_dk"),
    ]
    for bx, tx, dz, p_top, p_bot in tail_feathers:
        _add_curved_blade(
            body,
            Vector((bx * 0.65, 0.15, 0.27)),
            Vector((tx * 0.72, 0.32, 0.20 + dz * 0.35)),
            Vector((tx * 1.12, 0.48, 0.12 + dz * 0.55)),
            0.114,
            0.142,
            0.026,
            p_top,
            p_bot,
            up_hint=Vector((0, -1, 0)),
        )

    # Grounded raptor legs with plump feathered cream thighs seated in body sockets & glossy hooked talons at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.105 * side, 0.02, 0.275), 0.062, 0.066, 0.062, "cream", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.108 * side, 0.015, 0.265), 0.082, 0.088, 0.088, "cream", segs=10, rings=6)
        body.limb(
            [
                ((0.105 * side, 0.02, 0.24), 0.044, 0.044),
                ((0.11 * side, -0.01, 0.14), 0.034, 0.034),
                ((0.11 * side, -0.02, 0.024), 0.028, 0.034),
            ],
            "leg_pink",
            segs=7,
            cap_start="cream",
            cap_end="leg_pink",
        )
        body.sphere((0.11 * side, -0.025, 0.024), 0.032, 0.036, 0.024, "leg_pink", segs=7, rings=4)
        for dx, yaw in ((-0.030, -0.25), (0.0, 0.0), (0.030, 0.25)):
            body.cone((0.11 * side + dx, -0.04, 0.020), (0.11 * side + dx + math.sin(yaw) * 0.025, -0.120, 0.005), 0.014, "claw", segs=5)
        body.cone((0.11 * side, 0.00, 0.020), (0.11 * side, 0.068, 0.005), 0.013, "claw", segs=5)

    core.finalize(body, mat_pal, col, seed=222, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.01, 0.44), (0.0, -0.12, 0.70)),
        ("Head", "Body", (0.0, -0.14, 0.71), (0.0, -0.18, 0.94)),
        ("Wing.L", "Body", (0.16, -0.03, 0.60), (0.65, 0.24, 0.98)),
        ("Wing.R", "Body", (-0.16, -0.03, 0.60), (-0.65, 0.24, 0.98)),
        ("Tail", "Root", (0.0, 0.16, 0.27), (0.0, 0.40, 0.09)),
        ("Leg.L", "Root", (0.105, 0.02, 0.28), (0.11, -0.02, 0.02)),
        ("Leg.R", "Root", (-0.105, 0.02, 0.28), (-0.11, -0.02, 0.02)),
    ]
    arm = core.build_armature_from_spec("Pidgeottojoe", bones, col)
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
                "Wing.L": [((0, 1, 0), 16 * s), ((0, 0, 1), -6 * c)],
                "Wing.R": [((0, 1, 0), -16 * s), ((0, 0, 1), 6 * c)],
                "Tail": [((1, 0, 0), 12 * s)],
            },
            (0, 0, 0.018 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        flap = math.sin(4 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 10)],
                "Wing.L": [((0, 1, 0), 28 * flap)],
                "Wing.R": [((0, 1, 0), -28 * flap)],
                "Leg.L": [((1, 0, 0), 20 * s)],
                "Leg.R": [((1, 0, 0), -20 * s)],
                "Tail": [((1, 0, 0), 10 * flap)],
            },
            (0, 0, 0.055 + 0.03 * flap),
        )

    def attack(t):
        if t < 0.25:
            w = math.sin(math.pi * 0.5 * (t / 0.25))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w)],
                    "Head": [((1, 0, 0), 8 * w)],
                    "Wing.L": [((0, 1, 0), 30 * w), ((0, 0, 1), -16 * w)],
                    "Wing.R": [((0, 1, 0), -30 * w), ((0, 0, 1), 16 * w)],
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
                "Head": [((1, 0, 0), 8 * blend - 16 * p)],
                "Wing.L": [((0, 1, 0), 30 * blend - 42 * p), ((0, 0, 1), -16 * blend + 26 * p)],
                "Wing.R": [((0, 1, 0), -30 * blend + 42 * p), ((0, 0, 1), 16 * blend - 26 * p)],
                "Leg.L": [((1, 0, 0), -32 * p)],
                "Leg.R": [((1, 0, 0), -32 * p)],
                "Tail": [((1, 0, 0), -16 * blend + 22 * p)],
            },
            (0, -0.22 * p + 0.07 * blend, 0.14 * p + 0.08 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {"Body": [((1, 0, 0), -18 * p)], "Wing.L": [((0, 1, 0), 32 * p)], "Wing.R": [((0, 1, 0), -32 * p)]},
            (0, 0.12 * p, 0.04 * p),
        )

    bake_and_finish(
        "pidgeottojoe",
        col,
        arm,
        [("Idle", 2.2, idle), ("Walk", 0.8, walk), ("Attack", 0.85, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.62,
        ortho_scale=1.68,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
        face_ortho=0.46,
    )


# ======================================================================================
# 4. ONIXJOE (#095 Onix) — towering 14-boulder arch with chiseled boulder brow/jaw & horn
# ======================================================================================
def build_onixjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "stone": "#8b919d",
        "stone_hi": "#b1b8c4",
        "stone_dk": "#5c626e",
        "crevice_rock": "#3a3f4a",
        "horn": "#9ea6b5",
        "horn_dk": "#5a606d",
    }
    tags = ["root", "seg2", "seg1", "neck", "head", "tail1", "tail2"]
    boulder_head_c = (0.0, -0.30, 1.60)
    boulder_head_r = (0.415, 0.435, 0.365)
    head_c = (0.0, boulder_head_c[1] - boulder_head_r[1], boulder_head_c[2])

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Onixjoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Onixjoe_Face")

    boulders = core.Part("Onixjoe_Boulders")
    boulders.tag = "head"
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Onixjoe_Face",
        center=boulder_head_c,
        radius_xyz=boulder_head_r,
        face_scale=(0.74, 0.72),
        bone_tag="head",
        rim_part=None,
        rim_pal=None,
        rim_width=0.011,
        protrude=0.020,
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=231,
        uv_fn=uv_fn,
        jitter=0.014,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # Massive angular chiseled granite cranium + craggy temporal/dorsal rock plates
    _add_chiseled_boulder(
        boulders,
        boulder_head_c,
        boulder_head_r,
        "stone",
        "stone_hi",
        "stone_dk",
        rot_euler=(0.06, 0.0, 0.0),
        crag_dir=(0.0, 0.58, 0.72),
        segs=12,
        jitter_amp=1.05,
        rings=6,
        keep_front_flush=True,
    )
    _add_chiseled_boulder(
        boulders,
        (0.0, -0.07, 1.72),
        (0.375, 0.345, 0.325),
        "stone_hi",
        "stone",
        "stone_dk",
        rot_euler=(-0.15, 0.06, 0.0),
        crag_dir=(0.2, 0.4, 0.8),
        segs=10,
        jitter_amp=1.10,
        rings=6,
    )
    # Angular occipital/temporal rock ridges for bold craggy silhouette
    for side in (1, -1):
        boulders.octa((0.28 * side, -0.06, 1.78), 0.16, 0.19, 0.18, "stone_hi")
        boulders.octa((0.22 * side, 0.05, 1.56), 0.15, 0.17, 0.16, "stone_dk")

    # Integrated dramatic V-slanted granite brow plates & angular cheek armor framing Joe's face
    for side in (1, -1):
        v_brow = [
            Vector((0.00 * side, -0.555, 1.785)),
            Vector((0.25 * side, -0.455, 1.870)),
            Vector((0.35 * side, -0.230, 1.945)),
            Vector((0.15 * side, -0.245, 1.965)),
            Vector((0.00 * side, -0.375, 1.925)),
        ]
        boulders.bevel_plate(v_brow, Vector((-0.032 * side, 0.175, -0.080)), "stone_hi", "stone_dk", "stone", bevel=0.24)

        cheek_armor = [
            Vector((0.235 * side, -0.415, 1.725)),
            Vector((0.435 * side, -0.240, 1.740)),
            Vector((0.460 * side, -0.115, 1.575)),
            Vector((0.380 * side, -0.190, 1.385)),
            Vector((0.210 * side, -0.375, 1.370)),
            Vector((0.275 * side, -0.365, 1.575)),
        ]
        boulders.bevel_plate(cheek_armor, Vector((-0.090 * side, 0.155, -0.012)), "stone_hi", "stone_dk", "stone", bevel=0.22)

    # Heavy jutting chiseled granite lower jaw prow below Joe's chin
    jaw_prow = [
        Vector((-0.260, -0.405, 1.375)),
        Vector((0.000, -0.555, 1.345)),
        Vector((0.260, -0.405, 1.375)),
        Vector((0.230, -0.310, 1.215)),
        Vector((0.000, -0.480, 1.195)),
        Vector((-0.230, -0.310, 1.215)),
    ]
    boulders.bevel_plate(jaw_prow, Vector((0.0, 0.175, 0.055)), "stone_dk", "crevice_rock", "stone", bevel=0.22)

    # Massive curved faceted granite spire horn rooted deeply inside the V-brow cranium
    boulders.octa((0.0, -0.35, 1.84), 0.19, 0.19, 0.14, "stone_dk")
    boulders.limb(
        [
            ((0.0, -0.32, 1.74), 0.172, 0.196),
            ((0.0, -0.41, 1.94), 0.140, 0.162),
            ((0.0, -0.45, 2.18), 0.098, 0.114),
            ((0.0, -0.40, 2.42), 0.052, 0.064),
            ((0.0, -0.31, 2.66), 0.012, 0.016),
        ],
        "horn",
        segs=8,
        cap_start="stone_dk",
        cap_end="stone_hi",
        smooth_path=True,
    )

    # 13 massive interlocking chiseled boulders forming a towering S-curve serpentine arch (14 boulders total)
    boulder_chain = [
        ("neck", (0.08, 0.06, 1.72), (0.375, 0.355, 0.340), (0.22, 0.34, 0.12), "stone_hi", "stone", "stone_dk", (0.2, 0.1, 0.8), 11, 1.10),
        ("neck", (0.22, 0.29, 1.72), (0.395, 0.370, 0.355), (0.32, -0.24, 0.45), "stone", "stone_hi", "stone_dk", (0.4, 0.3, 0.7), 11, 1.08),
        ("seg1", (0.33, 0.48, 1.46), (0.380, 0.355, 0.345), (-0.25, 0.42, 0.20), "stone_hi", "stone", "stone_dk", (0.6, 0.3, 0.3), 10, 1.12),
        ("seg1", (0.36, 0.54, 1.14), (0.355, 0.335, 0.325), (0.12, -0.34, 0.52), "stone", "stone_hi", "stone_dk", (0.7, 0.4, 0.1), 10, 1.10),
        ("seg1", (0.25, 0.48, 0.83), (0.328, 0.310, 0.298), (0.42, 0.22, -0.25), "stone_dk", "stone", "stone_hi", (0.5, 0.5, 0.2), 10, 1.10),
        ("seg2", (0.07, 0.38, 0.54), (0.300, 0.285, 0.272), (-0.32, 0.12, 0.62), "stone", "stone_hi", "stone_dk", (0.2, 0.6, 0.3), 9, 1.08),
        ("seg2", (-0.13, 0.26, 0.29), (0.272, 0.260, 0.245), (0.24, -0.42, 0.14), "stone_hi", "stone", "stone_dk", (-0.3, 0.5, 0.4), 9, 1.06),
        ("root", (-0.31, 0.12, 0.200), (0.242, 0.232, 0.215), (0.15, 0.34, -0.32), "stone_dk", "stone", "stone_hi", (-0.5, 0.2, 0.6), 9, 1.08),
        ("root", (-0.44, -0.06, 0.165), (0.202, 0.196, 0.180), (-0.22, -0.24, 0.44), "stone", "stone_hi", "stone_dk", (-0.7, -0.2, 0.4), 8, 1.06),
        ("tail1", (-0.41, -0.23, 0.135), (0.160, 0.160, 0.148), (0.34, 0.14, -0.22), "stone_hi", "stone", "stone_dk", (-0.6, -0.4, 0.4), 8, 1.08),
        ("tail1", (-0.28, -0.34, 0.118), (0.126, 0.126, 0.120), (-0.14, 0.42, 0.34), "stone", "stone_hi", "stone_dk", (-0.4, -0.6, 0.4), 8, 1.06),
        ("tail2", (-0.16, -0.37, 0.138), (0.098, 0.098, 0.096), (0.24, -0.34, 0.54), "stone_hi", "stone", "stone_dk", (-0.1, -0.6, 0.6), 7, 1.08),
        ("tail2", (-0.06, -0.33, 0.178), (0.072, 0.072, 0.074), (-0.34, 0.22, -0.42), "stone_dk", "stone", "stone_hi", (0.2, -0.4, 0.7), 7, 1.05),
    ]
    prev_pos = Vector((0.0, -0.15, 1.54))
    prev_r = 0.34
    for idx_b, (tag, ctr, rads, rot_e, pm, phi, pdk, cdir, bsegs, jamp) in enumerate(boulder_chain):
        boulders.tag = tag
        cur_pos = Vector(ctr)
        joint_pos = prev_pos.lerp(cur_pos, 0.50)
        jr = min(prev_r, rads[0]) * 0.80
        boulders.sphere(joint_pos, jr, jr, jr, "crevice_rock", segs=8, rings=5)
        _add_chiseled_boulder(boulders, ctr, rads, pm, phi, pdk, rot_euler=rot_e, crag_dir=cdir, segs=bsegs, jitter_amp=jamp, rings=5)
        if idx_b < 7:
            # Secondary dorsal/lateral crag facet for imposing granite mineral silhouette
            d_off = Vector((-cdir[0], -cdir[1], abs(cdir[2]) + 0.35))
            if d_off.length > 1e-5:
                d_off.normalize()
            boulders.octa(
                cur_pos + Vector((d_off.x * rads[0] * 0.42, d_off.y * rads[1] * 0.42, d_off.z * rads[2] * 0.42)),
                rads[0] * 0.48,
                rads[1] * 0.46,
                rads[2] * 0.48,
                pdk if idx_b % 2 == 0 else phi,
            )
        prev_pos = cur_pos
        prev_r = rads[0]

    boulders.tag = "tail2"
    boulders.cone((-0.06, -0.33, 0.172), (0.04, -0.25, 0.25), 0.044, "stone_hi", segs=6)

    core.finalize(boulders, mat_pal, col, seed=233, jitter=0.042, shade_min=0.68)

    bones = [
        ("Root", None, (-0.29, 0.13, 0.10), (-0.29, 0.13, 0.30)),
        ("Seg2", "Root", (-0.12, 0.26, 0.28), (0.07, 0.38, 0.62)),
        ("Seg1", "Seg2", (0.14, 0.42, 0.70), (0.28, 0.44, 1.44)),
        ("Neck", "Seg1", (0.22, 0.30, 1.54), (0.06, 0.00, 1.66)),
        ("Head", "Neck", (0.02, -0.14, 1.56), (0.0, -0.25, 1.88)),
        ("Tail1", "Root", (-0.42, -0.12, 0.14), (-0.28, -0.34, 0.13)),
        ("Tail2", "Tail1", (-0.22, -0.36, 0.13), (-0.02, -0.30, 0.22)),
    ]
    arm = core.build_armature_from_spec("Onixjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "seg2": "Seg2",
                "seg1": "Seg1",
                "neck": "Neck",
                "head": "Head",
                "tail1": "Tail1",
                "tail2": "Tail2",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Seg2": [((0, 0, 1), 8 * s)],
                "Seg1": [((1, 0, 0), 5 * c), ((0, 0, 1), -10 * s)],
                "Neck": [((1, 0, 0), 5 * s), ((0, 1, 0), 4 * c)],
                "Head": [((1, 0, 0), -7 * c), ((0, 0, 1), 10 * s)],
                "Tail1": [((0, 0, 1), 14 * s)],
                "Tail2": [((0, 0, 1), 18 * c), ((1, 0, 0), 8 * s)],
            },
            (0, 0, 0.015 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Seg2": [((0, 0, 1), 14 * s), ((0, 1, 0), 6 * c)],
                "Seg1": [((0, 0, 1), -14 * s), ((1, 0, 0), 8)],
                "Neck": [((0, 0, 1), 8 * c)],
                "Head": [((0, 0, 1), 10 * s), ((1, 0, 0), -6)],
                "Tail1": [((0, 0, 1), 18 * c)],
                "Tail2": [((0, 0, 1), -22 * s)],
            },
            (0, 0, 0.025 * abs(s)),
        )

    def attack(t):
        if t < 0.30:
            w = math.sin(math.pi * 0.5 * (t / 0.30))
            return (
                {
                    "Seg2": [((1, 0, 0), -14 * w)],
                    "Seg1": [((1, 0, 0), -16 * w)],
                    "Neck": [((1, 0, 0), -14 * w)],
                    "Head": [((1, 0, 0), -12 * w)],
                    "Tail1": [((0, 0, 1), -16 * w)],
                    "Tail2": [((0, 0, 1), -12 * w)],
                },
                (0, 0.08 * w, 0.02 * w),
            )
        u = (t - 0.30) / 0.70
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Seg2": [((1, 0, 0), -14 * blend + 22 * p)],
                "Seg1": [((1, 0, 0), -16 * blend + 30 * p)],
                "Neck": [((1, 0, 0), -14 * blend + 24 * p)],
                "Head": [((1, 0, 0), -12 * blend + 40 * p)],
                "Tail1": [((0, 0, 1), -16 * blend + 26 * p)],
                "Tail2": [((0, 0, 1), -12 * blend + 42 * p)],
            },
            (0, -0.26 * p + 0.08 * blend, 0.04 * p),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Seg2": [((1, 0, 0), -20 * p)],
                "Seg1": [((1, 0, 0), -26 * p)],
                "Neck": [((1, 0, 0), -22 * p)],
                "Head": [((1, 0, 0), -26 * p), ((0, 0, 1), 16 * sh)],
                "Tail1": [((0, 1, 0), -18 * p)],
                "Tail2": [((0, 1, 0), 34 * p)],
            },
            (0, 0.20 * p, 0.04 * p),
        )

    bake_and_finish(
        "onixjoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.9, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=1.24,
        ortho_scale=2.76,
        face_target=head_c,
        face_ortho=0.58,
    )


# ======================================================================================
# 5. PONYTAJOE (#077 Ponyta) — TRUE HORIZONTAL EQUINE HORSE with flame mane & tail
# ======================================================================================
def build_ponytajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "cream": "#f7f0da",
        "cream_sh": "#dfd2b4",
        "ear_pink": "#e89ca4",
        "hoof": "#2b303c",
        "flame_out": "#e44c26",
        "flame_mid": "#f08528",
        "flame_in": "#f8dc48",
    }
    tags = ["root", "body", "head", "tail", "mane_a", "mane_b", "tail_flame", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.425, 0.960)
    head_r = (0.158, 0.180, 0.142)
    col, mat_pal, body = _setup_sculpted_creature(
        "Ponytajoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=241,
        head_pal="cream",
        rim_pal=None,
        face_scale=(0.82, 0.78),
        segs=12,
        rings=7,
        rim_width=0.008,
        protrude=0.008,
        mat_kind="body",
    )

    def _flame_ribbon(
        pts_rads,
        inner_offset=(0.0, -0.015, 0.012),
        base_ball: bool = True,
        segs_f: int = 6,
        with_inner: bool = True,
    ):
        if base_ball:
            b_pt, brx, bry = pts_rads[0]
            body.sphere(b_pt, brx * 0.95, bry * 0.95, brx * 0.95, "flame_out", segs=7, rings=4)
        rings_f = []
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
            rings_f.append(core.axis_ring(p, u_ax, v_ax, rx, ry, segs_f))
        body.loft(
            rings_f,
            lambda k, _i: "flame_mid" if k >= m - 2 else "flame_out",
            closed=True,
            cap_start="flame_out",
            cap_end="flame_mid",
        )
        if with_inner:
            off_v = Vector(inner_offset)
            rings_in = []
            in_pts = pts_rads[:-1] if len(pts_rads) >= 4 else pts_rads
            mi = len(in_pts)
            for idx, (pt, rx, ry) in enumerate(in_pts):
                p = Vector(pt) + off_v * (1.0 - 0.3 * idx / max(1, mi - 1))
                if idx == 0:
                    tan = (Vector(in_pts[1][0]) - Vector(in_pts[0][0])).normalized()
                elif idx == mi - 1:
                    tan = (Vector(in_pts[mi - 1][0]) - Vector(in_pts[mi - 2][0])).normalized()
                else:
                    tan = (Vector(in_pts[idx + 1][0]) - Vector(in_pts[idx - 1][0])).normalized()
                u_ax, v_ax = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
                sc = 0.72 if idx < mi - 1 else 0.30
                rings_in.append(core.axis_ring(p, u_ax, v_ax, rx * sc, ry * sc, 5))
            body.loft(rings_in, "flame_in", closed=True, cap_start="flame_in", cap_end="flame_in")

    # Horse head with compact rounded equine muzzle/chin & pointed ears cleanly seated into skull
    body.tag = "head"
    jaw_rings = [
        core.ellipse_ring(0.0, -0.415, 0.888, 0.128, 0.056, 8),
        core.ellipse_ring(0.0, -0.485, 0.876, 0.106, 0.048, 8),
        core.ellipse_ring(0.0, -0.538, 0.864, 0.084, 0.040, 8),
        core.ellipse_ring(0.0, -0.572, 0.854, 0.058, 0.030, 8),
    ]
    body.loft(jaw_rings, lambda _k, i: "cream_sh" if i in (0, 7) else "cream", closed=True, cap_start="cream", cap_end="cream_sh")
    for side in (1, -1):
        body.sphere((0.112 * side, -0.375, 0.935), 0.064, 0.072, 0.056, "cream", segs=8, rings=4)
        body.cone((0.066 * side, -0.375, 0.975), (0.180 * side, -0.245, 1.210), 0.046, "cream", segs=6, r_tip=0.008)
        body.cone((0.072 * side, -0.394, 0.985), (0.162 * side, -0.275, 1.175), 0.025, "ear_pink", segs=5, r_tip=0.006)

    # Sculpted S-curved forehead flame crest solidly seated into skull
    body.tag = "head"
    body.sphere((0.0, -0.395, 1.022), 0.086, 0.098, 0.068, "flame_out", segs=8, rings=4)
    _flame_ribbon(
        [
            ((0.0, -0.405, 1.022), 0.058, 0.088),
            ((0.0, -0.355, 1.165), 0.052, 0.098),
            ((0.0, -0.195, 1.300), 0.038, 0.076),
            ((0.0, 0.025, 1.365), 0.022, 0.044),
            ((0.0, 0.210, 1.430), 0.008, 0.012),
        ],
        inner_offset=(0.0, -0.022, 0.015),
        base_ball=False,
        segs_f=6,
    )
    for side in (1, -1):
        _flame_ribbon(
            [
                ((0.022 * side, -0.370, 1.015), 0.044, 0.068),
                ((0.052 * side, -0.240, 1.150), 0.040, 0.072),
                ((0.038 * side, -0.045, 1.235), 0.026, 0.048),
                ((0.012 * side, 0.145, 1.285), 0.008, 0.010),
            ],
            inner_offset=(0.010 * side, -0.014, 0.012),
            base_ball=False,
            segs_f=5,
            with_inner=False,
        )

    # Sleek warm-cream horizontal equine body & graceful arched neck (crisp 12-seg / 10-seg facets)
    body.tag = "body"
    body.limb(
        [
            ((0.0, -0.19, 0.52), 0.162, 0.166),
            ((0.0, -0.25, 0.64), 0.138, 0.148),
            ((0.0, -0.31, 0.76), 0.120, 0.128),
            ((0.0, -0.37, 0.87), 0.110, 0.116),
            ((0.0, -0.41, 0.94), 0.104, 0.108),
        ],
        "cream",
        segs=10,
        cap_start="cream",
        cap_end="cream",
        smooth_path=False,
    )
    body.sphere((0.0, -0.20, 0.50), 0.212, 0.194, 0.172, "cream", segs=10, rings=5)
    body.limb(
        [
            ((0.0, -0.21, 0.50), 0.208, 0.172),
            ((0.0, -0.08, 0.50), 0.196, 0.166),
            ((0.0, 0.06, 0.505), 0.192, 0.162),
            ((0.0, 0.19, 0.515), 0.202, 0.166),
            ((0.0, 0.30, 0.525), 0.188, 0.154),
            ((0.0, 0.37, 0.520), 0.134, 0.112),
        ],
        "cream",
        segs=12,
        cap_start="cream",
        cap_end="cream_sh",
        up_hint=Vector((0, 0, 1)),
        smooth_path=False,
    )
    for sx, sy, sz in ((0.162, -0.19, 0.48), (-0.162, -0.19, 0.48), (0.164, 0.24, 0.50), (-0.164, 0.24, 0.50)):
        body.sphere((sx, sy, sz), 0.084, 0.106, 0.104, "cream", segs=8, rings=4)
    # Croup flame socket sphere on body so Tail never trips distal clipping
    body.sphere((0.0, 0.33, 0.53), 0.118, 0.124, 0.112, "flame_out", segs=8, rings=4)

    # Rich sculpted layered flame mane (orange-red base solidly seated into neck -> golden-yellow tongues)
    body.tag = "body"
    body.limb(
        [
            ((0.0, -0.37, 0.93), 0.076, 0.084),
            ((0.0, -0.31, 0.81), 0.080, 0.088),
            ((0.0, -0.23, 0.68), 0.084, 0.092),
            ((0.0, -0.08, 0.58), 0.086, 0.092),
            ((0.0, 0.12, 0.57), 0.082, 0.086),
            ((0.0, 0.26, 0.57), 0.074, 0.078),
        ],
        "flame_out",
        segs=7,
        cap_start="flame_out",
        cap_end="flame_mid",
        smooth_path=False,
    )
    mane_waves = [
        ("mane_a", [((0.0, -0.36, 0.92), 0.068, 0.096), ((0.03, -0.28, 1.12), 0.062, 0.104), ((-0.02, -0.06, 1.25), 0.044, 0.078), ((0.01, 0.18, 1.36), 0.010, 0.014)], (0.01, -0.024, 0.014), True),
        ("mane_b", [((0.0, -0.27, 0.77), 0.064, 0.090), ((-0.03, -0.18, 0.98), 0.056, 0.096), ((0.03, 0.06, 1.10), 0.040, 0.070), ((0.0, 0.28, 1.19), 0.010, 0.012)], (-0.01, -0.022, 0.014), True),
        ("mane_a", [((0.0, -0.15, 0.63), 0.058, 0.084), ((0.03, -0.05, 0.84), 0.052, 0.086), ((0.02, 0.18, 0.94), 0.032, 0.052), ((0.0, 0.35, 1.01), 0.008, 0.010)], (0.01, -0.020, 0.012), True),
        ("mane_b", [((0.0, 0.03, 0.57), 0.052, 0.074), ((-0.02, 0.14, 0.71), 0.044, 0.070), ((0.0, 0.34, 0.78), 0.008, 0.010)], (0.0, -0.016, 0.010), False),
    ]
    for tag, pts_r, in_off, w_in in mane_waves:
        body.tag = tag
        _flame_ribbon(pts_r, inner_offset=in_off, base_ball=True, segs_f=6, with_inner=w_in)

    # Rich billowing multi-tongue S-curved flame tail solidly anchored into croup
    body.tag = "tail"
    _flame_ribbon(
        [
            ((0.0, 0.34, 0.53), 0.074, 0.104),
            ((0.0, 0.48, 0.67), 0.068, 0.098),
            ((0.0, 0.62, 0.81), 0.046, 0.068),
            ((0.0, 0.74, 0.94), 0.012, 0.016),
        ],
        inner_offset=(0.0, -0.022, 0.018),
        base_ball=False,
        segs_f=6,
        with_inner=False,
    )
    body.tag = "tail_flame"
    _flame_ribbon(
        [
            ((0.0, 0.32, 0.53), 0.082, 0.118),
            ((0.02, 0.49, 0.75), 0.076, 0.126),
            ((-0.02, 0.70, 0.96), 0.054, 0.094),
            ((0.01, 0.91, 1.18), 0.012, 0.018),
        ],
        inner_offset=(0.0, -0.028, 0.020),
        base_ball=False,
        segs_f=7,
        with_inner=True,
    )
    for side in (1, -1):
        _flame_ribbon(
            [
                ((0.02 * side, 0.33, 0.53), 0.064, 0.092),
                ((0.09 * side, 0.52, 0.70), 0.056, 0.094),
                ((0.13 * side, 0.72, 0.87), 0.038, 0.064),
                ((0.10 * side, 0.89, 1.05), 0.010, 0.014),
            ],
            inner_offset=(0.014 * side, -0.020, 0.016),
            base_ball=False,
            segs_f=6,
            with_inner=True,
        )
    _flame_ribbon(
        [
            ((0.0, 0.34, 0.52), 0.060, 0.086),
            ((0.0, 0.58, 0.62), 0.052, 0.084),
            ((0.0, 0.80, 0.73), 0.034, 0.056),
            ((0.0, 0.97, 0.86), 0.010, 0.014),
        ],
        inner_offset=(0.0, -0.018, 0.016),
        base_ball=False,
        segs_f=6,
        with_inner=True,
    )

    # 4 articulated slender equine legs with dark charcoal hooves grounded at Z=0 & seated fetlock flames
    for tag, lx, ly in (("leg_fl", 0.172, -0.20), ("leg_fr", -0.172, -0.20), ("leg_bl", 0.174, 0.25), ("leg_br", -0.174, 0.25)):
        body.tag = tag
        is_front = ly < 0.05
        side = 1.0 if lx >= 0.0 else -1.0
        top_z = 0.47
        body.sphere((lx * 0.88, ly, top_z), 0.072, 0.078, 0.074, "cream", segs=8, rings=4)
        if is_front:
            leg_pts = [
                ((lx * 0.92, ly, top_z), 0.056, 0.062),
                ((lx * 0.98, ly + 0.016, top_z * 0.68), 0.042, 0.046),
                ((lx * 0.99, ly - 0.010, top_z * 0.44), 0.032, 0.036),
                ((lx * 1.00, ly + 0.004, top_z * 0.20), 0.025, 0.027),
                ((lx * 1.00, ly - 0.008, 0.062), 0.028, 0.030),
            ]
            knee_pt = (lx * 0.99, ly - 0.010, top_z * 0.44)
        else:
            leg_pts = [
                ((lx * 0.92, ly, top_z), 0.070, 0.080),
                ((lx * 0.99, ly - 0.018, top_z * 0.72), 0.048, 0.056),
                ((lx * 1.01, ly + 0.058, top_z * 0.48), 0.035, 0.040),
                ((lx * 1.00, ly + 0.018, top_z * 0.22), 0.025, 0.028),
                ((lx * 1.00, ly - 0.006, 0.062), 0.028, 0.030),
            ]
            knee_pt = (lx * 1.01, ly + 0.058, top_z * 0.48)
        body.limb(leg_pts, "cream", segs=8, cap_start="cream", cap_end="cream_sh", smooth_path=False)
        body.sphere(knee_pt, 0.032, 0.034, 0.032, "cream_sh", segs=7, rings=4)

        hx, hy = lx, ly - 0.014
        r_bot = core.ellipse_ring(hx, hy - 0.010, 0.000, 0.040, 0.050, 8)
        r_mid = core.ellipse_ring(hx, hy - 0.004, 0.028, 0.037, 0.045, 8)
        r_top = core.ellipse_ring(hx, hy + 0.004, 0.064, 0.030, 0.034, 8)
        body.loft([r_bot, r_mid, r_top], "hoof", closed=True, cap_start="hoof", cap_end="hoof")

        # Sculpted curved fetlock flames solidly seated into rear of pastern/ankle (zero floating pieces)
        _flame_ribbon(
            [
                ((hx, hy + 0.012, 0.078), 0.028, 0.036),
                ((hx + 0.022 * side, hy + 0.076, 0.165), 0.026, 0.040),
                ((hx + 0.032 * side, hy + 0.125, 0.265), 0.016, 0.026),
                ((hx + 0.014 * side, hy + 0.166, 0.345), 0.005, 0.008),
            ],
            inner_offset=(0.006 * side, -0.012, 0.010),
            base_ball=True,
            segs_f=6,
            with_inner=True,
        )

    core.finalize(body, mat_pal, col, seed=242, jitter=0.022, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.02, 0.40), (0.0, 0.02, 0.54)),
        ("Body", "Root", (0.0, 0.02, 0.50), (0.0, -0.22, 0.56)),
        ("Head", "Body", (0.0, -0.28, 0.70), (0.0, -0.40, 0.98)),
        ("ManeFlameA", "Body", (0.0, -0.16, 0.66), (0.0, -0.16, 0.98)),
        ("ManeFlameB", "Body", (0.0, -0.10, 0.66), (0.0, -0.10, 0.98)),
        ("Tail", "Body", (0.0, 0.34, 0.53), (0.0, 0.52, 0.66)),
        ("TailFlame", "Tail", (0.0, 0.35, 0.50), (0.0, 0.35, 0.86)),
        ("LegFL", "Root", (0.174, -0.20, 0.45), (0.174, -0.20, 0.02)),
        ("LegFR", "Root", (-0.174, -0.20, 0.45), (-0.174, -0.20, 0.02)),
        ("LegBL", "Root", (0.176, 0.25, 0.45), (0.176, 0.25, 0.02)),
        ("LegBR", "Root", (-0.176, 0.25, 0.45), (-0.176, 0.25, 0.02)),
    ]
    arm = core.build_armature_from_spec("Ponytajoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "mane_a": "ManeFlameA",
                "mane_b": "ManeFlameB",
                "tail": "Tail",
                "tail_flame": "TailFlame",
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
        f1 = math.sin(4 * math.pi * t)
        f2 = math.cos(4 * math.pi * t)
        f3 = math.sin(6 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 4 * s)],
                "Head": [((1, 0, 0), -5 * s), ((0, 0, 1), 7 * c)],
                "ManeFlameA": [((0, 1, 0), 8 * f1), ((1, 0, 0), 5 * f2)],
                "ManeFlameB": [((0, 1, 0), -8 * f2), ((1, 0, 0), -5 * f3)],
                "Tail": [((0, 0, 1), 16 * s), ((1, 0, 0), 9 * c)],
                "TailFlame": [((0, 1, 0), 16 * f1), ((1, 0, 0), 9 * f3)],
            },
            (0, 0, 0.015 * abs(s)),
            {
                "ManeFlameA": {"scale": (1.0 - 0.08 * f1, 1.04 + 0.14 * f1, 1.0 - 0.08 * f1)},
                "ManeFlameB": {"scale": (1.0 + 0.08 * f2, 1.04 + 0.14 * f2, 1.0 + 0.08 * f2)},
                "TailFlame": {"scale": (1.0 - 0.08 * f3, 1.05 + 0.16 * f3, 1.0 - 0.08 * f3)},
            },
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        gallop = math.sin(2 * math.pi * t + 0.5)
        f1 = math.sin(4 * math.pi * t)
        f2 = math.cos(4 * math.pi * t)
        f3 = math.sin(8 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 6 * gallop)],
                "Head": [((1, 0, 0), -5 * gallop)],
                "ManeFlameA": [((1, 0, 0), -14), ((0, 1, 0), 12 * f1)],
                "ManeFlameB": [((1, 0, 0), -12), ((0, 1, 0), -12 * f2)],
                "LegFL": [((1, 0, 0), 28 * s)],
                "LegBR": [((1, 0, 0), 28 * s)],
                "LegFR": [((1, 0, 0), -28 * s)],
                "LegBL": [((1, 0, 0), -28 * s)],
                "Tail": [((1, 0, 0), 16 * gallop)],
                "TailFlame": [((1, 0, 0), -14), ((0, 1, 0), 16 * f3)],
            },
            (0, 0, 0.032 * abs(s)),
            {
                "ManeFlameA": {"scale": (0.96, 1.06 + 0.16 * f1, 0.96)},
                "ManeFlameB": {"scale": (0.96, 1.06 + 0.16 * f2, 0.96)},
                "TailFlame": {"scale": (0.95, 1.08 + 0.18 * f3, 0.95)},
            },
        )

    def attack(t):
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -20 * w)],
                    "LegFL": [((1, 0, 0), -42 * w)],
                    "LegFR": [((1, 0, 0), -42 * w)],
                    "ManeFlameA": [((1, 0, 0), 10 * w)],
                    "ManeFlameB": [((1, 0, 0), 12 * w)],
                },
                (0, 0.06 * w, 0.06 * w),
                {
                    "ManeFlameA": {"scale": (1.0 + 0.12 * w, 1.0 + 0.18 * w, 1.0 + 0.12 * w)},
                    "ManeFlameB": {"scale": (1.0 + 0.12 * w, 1.0 + 0.18 * w, 1.0 + 0.12 * w)},
                    "TailFlame": {"scale": (1.0 + 0.15 * w, 1.0 + 0.22 * w, 1.0 + 0.15 * w)},
                },
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        f = math.sin(6 * math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -20 * blend + 20 * p)],
                "Head": [((1, 0, 0), 14 * p)],
                "ManeFlameA": [((1, 0, 0), -16 * p), ((0, 1, 0), 14 * f)],
                "ManeFlameB": [((1, 0, 0), -14 * p), ((0, 1, 0), -14 * f)],
                "TailFlame": [((1, 0, 0), -16 * p), ((0, 1, 0), 18 * f)],
                "LegFL": [((1, 0, 0), -42 * blend + 36 * p)],
                "LegFR": [((1, 0, 0), -42 * blend + 36 * p)],
                "LegBL": [((1, 0, 0), -38 * p)],
                "LegBR": [((1, 0, 0), -38 * p)],
            },
            (0, -0.26 * p + 0.06 * blend, 0.08 * p + 0.06 * blend),
            {
                "ManeFlameA": {"scale": (1.0 + 0.16 * p, 1.0 + 0.34 * p + 0.06 * f, 1.0 + 0.16 * p)},
                "ManeFlameB": {"scale": (1.0 + 0.16 * p, 1.0 + 0.34 * p - 0.06 * f, 1.0 + 0.16 * p)},
                "TailFlame": {"scale": (1.0 + 0.22 * p, 1.0 + 0.42 * p + 0.08 * f, 1.0 + 0.22 * p)},
            },
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -18 * p)],
                "Head": [((1, 0, 0), -10 * p)],
                "Tail": [((1, 0, 0), -16 * p)],
                "ManeFlameA": [((0, 1, 0), 18 * p)],
                "ManeFlameB": [((0, 1, 0), -18 * p)],
            },
            (0, 0.14 * p, 0.03 * p),
            {
                "ManeFlameA": {"scale": (1.0 - 0.16 * p, 1.0 - 0.24 * p, 1.0 - 0.16 * p)},
                "ManeFlameB": {"scale": (1.0 - 0.16 * p, 1.0 - 0.24 * p, 1.0 - 0.16 * p)},
                "TailFlame": {"scale": (1.0 - 0.18 * p, 1.0 - 0.28 * p, 1.0 - 0.18 * p)},
            },
        )

    bake_and_finish(
        "ponytajoe",
        col,
        arm,
        [("Idle", 2.2, idle), ("Walk", 0.75, walk), ("Attack", 0.85, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.68,
        ortho_scale=1.78,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
        face_ortho=0.44,
    )


# ======================================================================================
# 6. MAGIKARPJOE (#129 Magikarp) — sculpted carp head + diamond scales + gold crown & whiskers
# ======================================================================================
def build_magikarpjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "orange": "#f25322",
        "orange_dk": "#c53514",
        "orange_scale": "#ff7038",
        "belly": "#f9b879",
        "lip_pink": "#f29ca8",
        "gold_pearl": "#f7cb28",
        "gold_dk": "#d49b15",
        "white": "#f5f7fb",
        "cream_fin": "#fff9e8",
        "splash": "#5ec2f5",
        "splash_hi": "#b8ebff",
    }
    tags = ["root", "splash", "body", "head", "fin_l", "fin_r", "tail"]
    head_c = (0.0, -0.155, 0.595)
    head_r = (0.186, 0.180, 0.166)
    col, mat_pal, body = _setup_sculpted_creature(
        "Magikarpjoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=251,
        head_pal="orange",
        rim_pal=None,
        face_scale=(0.88, 0.84),
        segs=16,
        rings=10,
        rim_width=0.008,
        protrude=0.008,
        mat_kind="body",
    )

    # Plump pink Magikarp lip contour tucked cleanly below Joe's chin & 3-peak royal-gold dorsal crown fin
    body.tag = "head"
    body.sphere((0.0, -0.288, 0.444), 0.072, 0.044, 0.024, "lip_pink", segs=10, rings=5)
    crown_pts = [
        Vector((-0.026, -0.06, 0.62)),
        Vector((-0.095, -0.02, 0.92)),
        Vector((-0.045, 0.02, 0.84)),
        Vector((0.000, 0.08, 1.06)),
        Vector((0.045, 0.13, 0.85)),
        Vector((0.095, 0.21, 0.95)),
        Vector((0.026, 0.23, 0.62)),
        Vector((0.000, 0.07, 0.58)),
    ]
    body.bevel_plate(
        [p + Vector((-0.022, 0.0, 0.0)) for p in crown_pts],
        Vector((0.044, 0.012, 0.0)),
        "gold_pearl",
        "gold_pearl",
        "gold_dk",
        bevel=0.24,
    )
    body.rounded_belt_or_collar((0.0, 0.04, 0.625), 0.084, 0.112, 0.042, "gold_dk", "gold_pearl", segs=10)

    # Smoothly drooping curved golden whiskers (barbels) sweeping gracefully down & outward
    for side in (1, -1):
        body.tail(
            [
                ((0.145 * side, -0.19, 0.48), 0.028, 0.028),
                ((0.235 * side, -0.20, 0.39), 0.024, 0.024),
                ((0.335 * side, -0.18, 0.28), 0.020, 0.020),
                ((0.430 * side, -0.13, 0.20), 0.015, 0.015),
                ((0.505 * side, -0.07, 0.16), 0.010, 0.010),
                ((0.555 * side, -0.01, 0.19), 0.005, 0.005),
            ],
            "gold_pearl",
            segs=7,
            cap_start="gold_dk",
            cap_end="gold_pearl",
            smooth_path=True,
        )

    # Dramatic curving mid-leap carp body lofted along an arched J-curve behind the head
    body.tag = "body"
    carp_pts = [
        ((0.0, -0.06, 0.56), 0.168, 0.182),
        ((0.0, 0.02, 0.47), 0.196, 0.224),
        ((0.0, 0.10, 0.37), 0.190, 0.216),
        ((0.0, 0.18, 0.29), 0.142, 0.170),
        ((0.0, 0.26, 0.25), 0.094, 0.116),
        ((0.0, 0.34, 0.27), 0.058, 0.080),
    ]
    carp_rings = []
    m_c = len(carp_pts)
    for k, (pt_t, rx, rv) in enumerate(carp_pts):
        pos = Vector(pt_t)
        if k == 0:
            tan = Vector(carp_pts[1][0]) - pos
        elif k == m_c - 1:
            tan = pos - Vector(carp_pts[m_c - 2][0])
        else:
            tan = Vector(carp_pts[k + 1][0]) - Vector(carp_pts[k - 1][0])
        u, v = core.ortho_frame(tan, Vector((0, 0, 1)))
        if u.x < 0:
            u = -u
        ring = []
        n_c = 12
        for i in range(n_c):
            ang = 2.0 * math.pi * i / n_c
            ring.append(pos + u * (rx * math.cos(ang)) + v * (rv * math.sin(ang)))
        carp_rings.append(ring)

    body.loft(
        carp_rings,
        lambda k, i: "belly" if (k <= 3 and i in (8, 9, 10)) else ("orange_dk" if i in (2, 3, 4) else "orange"),
        cap_start="orange",
        cap_end="orange_dk",
    )

    # Crisp gill-plate crescent & prominent staggered diamond scale plates on both flanks
    for side in (1, -1):
        gill_pts = [
            Vector((0.155 * side, -0.10, 0.65)),
            Vector((0.195 * side, -0.03, 0.57)),
            Vector((0.190 * side, 0.01, 0.45)),
            Vector((0.145 * side, -0.07, 0.42)),
        ]
        body.bevel_plate(gill_pts, Vector((0.024 * side, 0.014, 0.0)), "orange_dk", "orange", "orange_scale", bevel=0.22)

        scale_coords = [
            (0.184, 0.03, 0.54),
            (0.196, 0.09, 0.47),
            (0.182, 0.15, 0.40),
            (0.188, 0.06, 0.40),
            (0.165, 0.13, 0.32),
            (0.142, 0.19, 0.34),
        ]
        for sx, sy, sz in scale_coords:
            dx = sx * side
            d_pts = [
                Vector((dx, sy, sz + 0.042)),
                Vector((dx + 0.010 * side, sy + 0.044, sz)),
                Vector((dx, sy, sz - 0.042)),
                Vector((dx + 0.010 * side, sy - 0.040, sz)),
            ]
            body.bevel_plate(d_pts, Vector((-0.020 * side, 0.0, 0.0)), "orange_scale", "orange", "orange_dk", bevel=0.24)

    # Jagged royal-gold ventral belly fin beneath the curve
    ventral_pts = [
        Vector((-0.012, 0.05, 0.24)),
        Vector((-0.012, 0.03, 0.12)),
        Vector((-0.012, 0.09, 0.17)),
        Vector((-0.012, 0.13, 0.11)),
        Vector((-0.012, 0.18, 0.18)),
        Vector((-0.012, 0.21, 0.23)),
    ]
    body.bevel_plate(ventral_pts, Vector((0.024, 0.0, 0.0)), "gold_pearl", "gold_pearl", "gold_dk", bevel=0.20)

    # Rayed cream-white pectoral fins
    for side, tag in ((1, "fin_l"), (-1, "fin_r")):
        body.tag = tag
        fin_pts = [
            Vector((0.18 * side, 0.00, 0.44)),
            Vector((0.36 * side, 0.03, 0.56)),
            Vector((0.49 * side, 0.07, 0.51)),
            Vector((0.43 * side, 0.08, 0.45)),
            Vector((0.50 * side, 0.10, 0.40)),
            Vector((0.42 * side, 0.10, 0.35)),
            Vector((0.45 * side, 0.10, 0.30)),
            Vector((0.31 * side, 0.08, 0.29)),
            Vector((0.18 * side, 0.05, 0.35)),
        ]
        body.bevel_plate(fin_pts, Vector((0.0, 0.022, -0.016)), "cream_fin", "white", "white", bevel=0.20)
        for ry_tip, rz_tip in ((0.06, 0.49), (0.09, 0.40), (0.09, 0.32)):
            body.limb(
                [((0.19 * side, 0.02, 0.40), 0.011), ((0.44 * side, ry_tip, rz_tip), 0.005)],
                "orange_dk",
                segs=5,
                cap_end="white",
            )

    # Dramatic forked caudal tail fin angled cleanly behind the carp curve
    body.tag = "tail"
    upper_lobe = [
        Vector((0.01, 0.32, 0.28)),
        Vector((0.15, 0.45, 0.61)),
        Vector((0.23, 0.57, 0.71)),
        Vector((0.16, 0.56, 0.50)),
        Vector((0.06, 0.43, 0.33)),
    ]
    lower_lobe = [
        Vector((0.00, 0.32, 0.25)),
        Vector((0.08, 0.44, 0.31)),
        Vector((0.20, 0.56, 0.25)),
        Vector((0.17, 0.54, 0.13)),
        Vector((0.05, 0.41, 0.16)),
    ]
    body.bevel_plate(upper_lobe, Vector((-0.028, 0.012, 0.0)), "cream_fin", "white", "orange", bevel=0.20)
    body.bevel_plate(lower_lobe, Vector((-0.028, 0.012, 0.0)), "cream_fin", "white", "orange", bevel=0.20)
    body.limb(
        [((0.01, 0.32, 0.29), 0.024), ((0.14, 0.45, 0.60), 0.016), ((0.23, 0.57, 0.71), 0.007)],
        "orange",
        segs=6,
        cap_end="orange_dk",
    )
    body.limb(
        [((0.00, 0.32, 0.24), 0.022), ((0.10, 0.45, 0.18), 0.014), ((0.17, 0.54, 0.13), 0.006)],
        "orange",
        segs=6,
        cap_end="orange_dk",
    )

    # Sculpted glossy aqua splash burst grounded cleanly at Z=0
    body.tag = "splash"
    body.sphere((0.0, 0.04, 0.028), 0.28, 0.26, 0.028, "splash", segs=12, rings=4)
    body.sphere((0.0, 0.08, 0.10), 0.18, 0.17, 0.09, "splash", segs=10, rings=5)
    for i in range(8):
        ang = 2.0 * math.pi * i / 8.0 + 0.25
        ca, sa = math.cos(ang), math.sin(ang)
        r_mid = 0.23 + 0.02 * (i % 2)
        r_tip = 0.33 + 0.04 * (i % 2)
        z_tip = 0.17 + 0.04 * (i % 2)
        _add_curved_blade(
            body,
            Vector((ca * 0.14, 0.05 + sa * 0.14, 0.025)),
            Vector((ca * r_mid, 0.05 + sa * r_mid, 0.11)),
            Vector((ca * r_tip, 0.05 + sa * r_tip, z_tip)),
            0.095,
            0.075,
            0.028,
            "splash_hi",
            "splash",
            up_hint=Vector((0, 0, 1)),
        )
        body.sphere((ca * (r_tip + 0.015), 0.05 + sa * (r_tip + 0.015), z_tip + 0.030), 0.022, 0.022, 0.026, "splash_hi", segs=6, rings=4)

    core.finalize(body, mat_pal, col, seed=252, jitter=0.026, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.05, 0.04), (0.0, 0.05, 0.22)),
        ("Splash", "Root", (0.0, 0.0, 0.0), (0.0, 0.0, 0.24)),
        ("Body", "Root", (0.0, 0.10, 0.26), (0.0, 0.02, 0.58)),
        ("Head", "Body", (0.0, -0.07, 0.52), (0.0, -0.155, 0.76)),
        ("Fin.L", "Body", (0.18, 0.02, 0.41), (0.45, 0.08, 0.41)),
        ("Fin.R", "Body", (-0.18, 0.02, 0.41), (-0.45, 0.08, 0.41)),
        ("Tail", "Body", (0.0, 0.32, 0.26), (0.14, 0.51, 0.47)),
    ]
    arm = core.build_armature_from_spec("Magikarpjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "splash": "Splash",
                "body": "Body",
                "head": "Head",
                "fin_l": "Fin.L",
                "fin_r": "Fin.R",
                "tail": "Tail",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        flop = math.sin(4 * math.pi * t)
        ripple = abs(s)
        return (
            {
                "Body": [((0, 1, 0), 10 * s), ((1, 0, 0), 4 * flop)],
                "Head": [((0, 0, 1), 6 * s)],
                "Fin.L": [((0, 1, 0), 18 * flop)],
                "Fin.R": [((0, 1, 0), -18 * flop)],
                "Tail": [((0, 0, 1), 22 * flop)],
                "Splash": [((0, 0, 1), 10 * s)],
            },
            (0, 0, 0.045 * ripple),
            {
                "Splash": {"scale": (0.96 + 0.12 * ripple, 0.90 + 0.24 * abs(flop), 0.96 + 0.12 * ripple), "loc": (0.0, 0.0, -0.025 * ripple)},
            },
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        hop = abs(s)
        ripple = abs(math.sin(4 * math.pi * t))
        return (
            {
                "Body": [((0, 1, 0), 16 * s), ((1, 0, 0), 12 * hop)],
                "Fin.L": [((0, 1, 0), 28 * s)],
                "Fin.R": [((0, 1, 0), 28 * s)],
                "Tail": [((0, 0, 1), 28 * s)],
                "Splash": [((0, 0, 1), 18 * s)],
            },
            (0, 0, 0.11 * hop),
            {
                "Splash": {"scale": (0.94 + 0.20 * ripple, 0.86 + 0.34 * hop, 0.94 + 0.20 * ripple), "loc": (0.0, 0.0, -0.075 * hop)},
            },
        )

    def attack(t):
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {"Body": [((1, 0, 0), -18 * w)], "Head": [((1, 0, 0), -12 * w)], "Tail": [((0, 0, 1), 25 * w)], "Splash": [((0, 0, 1), -14 * w)]},
                (0, 0.06 * w, 0.08 * w),
                {
                    "Splash": {"scale": (1.0 + 0.14 * w, 1.0 - 0.14 * w, 1.0 + 0.14 * w), "loc": (0.0, 0.0, -0.05 * w)},
                },
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -18 * blend + 26 * p)],
                "Head": [((1, 0, 0), -12 * blend + 16 * p)],
                "Fin.L": [((0, 0, 1), 36 * p)],
                "Fin.R": [((0, 0, 1), -36 * p)],
                "Tail": [((0, 0, 1), 25 * blend - 36 * p)],
                "Splash": [((0, 0, 1), -14 * blend + 24 * p)],
            },
            (0, -0.24 * p + 0.06 * blend, 0.14 * p + 0.08 * blend),
            {
                "Splash": {
                    "scale": (1.0 + 0.30 * p + 0.14 * blend, 1.0 + 0.42 * p - 0.14 * blend, 1.0 + 0.30 * p + 0.14 * blend),
                    "loc": (0.0, 0.0, -0.10 * p - 0.05 * blend),
                },
            },
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p), ((0, 1, 0), 14 * p)],
                "Fin.L": [((0, 1, 0), -30 * p)],
                "Fin.R": [((0, 1, 0), 30 * p)],
                "Splash": [((0, 0, 1), -20 * p)],
            },
            (0, 0.14 * p, 0.06 * p),
            {
                "Splash": {"scale": (1.0 + 0.24 * p, 1.0 - 0.18 * p, 1.0 + 0.24 * p), "loc": (0.0, 0.0, -0.04 * p)},
            },
        )

    bake_and_finish(
        "magikarpjoe",
        col,
        arm,
        [("Idle", 1.8, idle), ("Walk", 0.75, walk), ("Attack", 0.85, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.52,
        ortho_scale=1.50,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
        face_ortho=0.48,
    )


BUILDERS = {
    "gastlyjoe": build_gastlyjoe,
    "dittojoe": build_dittojoe,
    "pidgeottojoe": build_pidgeottojoe,
    "onixjoe": build_onixjoe,
    "ponytajoe": build_ponytajoe,
    "magikarpjoe": build_magikarpjoe,
}


def main():
    selected = []
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    for i, arg in enumerate(args):
        if arg == "--only" and i + 1 < len(args):
            selected.extend(tok for tok in args[i + 1].split(",") if tok in BUILDERS)
        elif arg.startswith("--only="):
            selected.extend(tok for tok in arg.split("=", 1)[1].split(",") if tok in BUILDERS)
        elif arg in BUILDERS:
            selected.append(arg)
    targets = selected or list(BUILDERS.keys())
    for cid in targets:
        BUILDERS[cid]()
    print(f"Built {len(targets)} Batch B title-screen creatures successfully.")


if __name__ == "__main__":
    main()
