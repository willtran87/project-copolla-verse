"""Build and export Batch B of the 6 Gen 1 Title Screen Joe-faced creatures in Blender 5.1.

Creatures:
  1. gastlyjoe    (#092 Gastly)    sleek dark-obsidian orb with flush bezel & layered translucent purple gas plumes
  2. dittojoe     (#132 Ditto)     soft-faceted organic undulating lilac slime mound with lumpy pseudo-arms & flush face
  3. pidgeottojoe (#017 Pidgeotto) proud brown-and-cream raptor with sleek swept crimson crest, arched wings & fanned tail
  4. onixjoe      (#095 Onix)      towering 14-boulder serpentine stone arch with massive chiseled boulder head & tall horn
  5. ponytajoe    (#077 Ponyta)    graceful arched-neck cream-white flame horse with slender legs, hooves & swirling flames
  6. magikarpjoe  (#129 Magikarp)  leaping curved orange carp with diamond scales, royal-gold crown fin, barbels & splashy tail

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
from blender.build_creatures_ext import setup_creature  # noqa: E402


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


def _add_chiseled_boulder(
    part: core.Part,
    center: tuple[float, float, float],
    radii: tuple[float, float, float],
    pal_main: str,
    pal_hi: str,
    pal_dk: str,
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
    crag_dir: tuple[float, float, float] = (0.4, -0.2, 0.6),
):
    """Build a rugged chiseled low-poly rock boulder with faceted mineral planes."""
    c = Vector(center)
    rx, ry, rz = radii
    rot = Euler(rot_euler, "XYZ").to_matrix()

    # Main 7-sided 4-ring faceted boulder rotated cleanly for irregular rock planes
    segs, rings = 7, 4
    bot = part.vert(c + rot @ Vector((0.0, 0.0, -rz * 0.96)))
    top = part.vert(c + rot @ Vector((0.0, 0.0, rz * 0.96)))
    ring_verts = []
    for r in range(1, rings):
        phi = -math.pi / 2 + math.pi * r / rings
        cp, sp = math.cos(phi), math.sin(phi)
        row = []
        for s in range(segs):
            th = 2.0 * math.pi * s / segs + (0.22 if r % 2 == 1 else -0.10)
            # Subtle deterministic angular facet variation per vertex
            wob = 1.0 + 0.09 * math.sin(3.0 * th + r * 1.7) + 0.06 * math.cos(2.0 * th - r)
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
            pk = pal_hi if (r == 1 and s % 3 == 0) else (pal_dk if (r == 0 and s % 2 == 1) else pal_main)
            part.face((a[s], a[sn], b[sn], b[s]), pk)

    # Integrated chiseled rock ridge slab along crag_dir
    d = Vector(crag_dir)
    if d.length > 1e-6:
        d.normalize()
    part.octa(
        c + Vector((d.x * rx * 0.28, d.y * ry * 0.28, d.z * rz * 0.28)),
        rx * 0.64,
        ry * 0.60,
        rz * 0.62,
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
):
    """Build a gracefully S-curved multi-tongue flame wave along a 3-point path."""
    b, m, t = Vector(pts[0]), Vector(pts[1]), Vector(pts[2])
    cv = Vector(curl_vec)
    # Broad outer orange-red flame tongue
    _add_curved_blade(
        body,
        b,
        m,
        t,
        r_base * 1.95,
        r_base * 2.25,
        r_base * 0.62,
        pal_out,
        pal_mid,
        up_hint=Vector((0, -1, 0)),
    )
    # Sculpted mid-layer swirling tongue
    body.fur_plume(
        b + Vector((0.0, -0.01, 0.008)),
        m + cv * 0.45,
        t.lerp(m, 0.08) + cv * 0.25,
        r_base * 1.45,
        r_base * 1.20,
        pal_mid,
        pal_out,
        segs=segs,
    )
    # Bright golden inner core tongue
    body.fur_plume(
        b + Vector((0.0, -0.018, 0.010)),
        b.lerp(m, 0.85) + cv * 0.20,
        b.lerp(t, 0.72) + Vector((r_base * 0.14, 0.01, 0.01)),
        r_base * 1.05,
        r_base * 0.85,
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
    """Build a slender articulated equine leg with knee/hock joint, cannon bone, ankle flame & wedge hoof."""
    body.tag = tag
    is_front = ly < 0.05
    side = 1.0 if lx >= 0.0 else -1.0

    # Muscular upper shoulder/thigh cap
    body.sphere((lx * 0.88, ly, top_z), 0.058, 0.068, 0.064, pal_coat, segs=8, rings=5)

    if is_front:
        leg_pts = [
            ((lx * 0.92, ly, top_z), 0.050, 0.058),
            ((lx * 0.98, ly + 0.014, top_z * 0.68), 0.036, 0.042),
            ((lx * 0.99, ly - 0.008, top_z * 0.44), 0.030, 0.032),  # carpus / knee
            ((lx * 1.00, ly + 0.004, top_z * 0.20), 0.023, 0.025),  # slender cannon
            ((lx * 1.00, ly - 0.008, 0.062), 0.026, 0.028),          # fetlock
        ]
        knee_pt = (lx * 0.99, ly - 0.008, top_z * 0.44)
    else:
        leg_pts = [
            ((lx * 0.92, ly, top_z), 0.060, 0.072),
            ((lx * 0.99, ly - 0.016, top_z * 0.72), 0.044, 0.052),
            ((lx * 1.01, ly + 0.055, top_z * 0.48), 0.032, 0.038),  # hock joint angled back
            ((lx * 1.00, ly + 0.016, top_z * 0.22), 0.023, 0.026),  # slender hind cannon
            ((lx * 1.00, ly - 0.006, 0.062), 0.026, 0.028),          # fetlock
        ]
        knee_pt = (lx * 1.01, ly + 0.055, top_z * 0.48)

    body.limb(leg_pts, pal_coat, segs=8, cap_start=pal_coat, cap_end=pal_sh, smooth_path=False)
    body.sphere(knee_pt, 0.030, 0.032, 0.030, pal_sh, segs=7, rings=4)

    # Angled wedge dark-slate equine hoof grounded cleanly at Z=0
    hx, hy = lx, ly - 0.014
    r_bot = core.ellipse_ring(hx, hy - 0.010, 0.000, 0.034, 0.044, 8)
    r_mid = core.ellipse_ring(hx, hy - 0.004, 0.028, 0.032, 0.040, 8)
    r_top = core.ellipse_ring(hx, hy + 0.004, 0.064, 0.026, 0.030, 8)
    body.loft([r_bot, r_mid, r_top], pal_hoof, cap_start=pal_hoof, cap_end=pal_hoof)

    # Swept fetlock flame tuft curling up behind the ankle
    _add_flowing_flame_wave(
        body,
        [
            (hx + 0.006 * side, hy + 0.022, 0.072),
            (hx + 0.018 * side, hy + 0.092, 0.165),
            (hx + 0.024 * side, hy + 0.145, 0.255),
        ],
        0.028,
        flame_pal[0],
        flame_pal[1],
        flame_pal[2],
        curl_vec=(0.010 * side, 0.025, 0.025),
        segs=5,
    )


# ======================================================================================
# 1. GASTLYJOE (#092 Gastly) — sleek obsidian orb + layered translucent purple gas plumes
# ======================================================================================
def build_gastlyjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "obsidian": "#1c1629",
        "obsidian_dk": "#100c1a",
        "obsidian_rim": "#2c2340",
        "gas_deep": "#4c2f75",
        "gas_violet": "#6a4599",
        "gas_orchid": "#8a5eb8",
        "gas_wisp": "#a87ad4",
    }
    tags = ["root", "body", "head", "gas_a", "gas_b", "wisps"]
    orb_c = (0.0, -0.01, 0.62)
    orb_r = (0.285, 0.285, 0.285)
    head_c = (0.0, orb_c[1] - orb_r[1], orb_c[2])

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Gastlyjoe")
    mat_gas_inner = _make_translucent_vc_mat("Mat_Gastlyjoe_GasInner", alpha=0.66, roughness=0.78, emit_strength=0.14)
    mat_gas_outer = _make_translucent_vc_mat("Mat_Gastlyjoe_GasOuter", alpha=0.40, roughness=0.86, emit_strength=0.20)
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Gastlyjoe_Face")

    body = core.Part("Gastlyjoe_Body")
    body.tag = "head"
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Gastlyjoe_Face",
        center=orb_c,
        radius_xyz=orb_r,
        face_scale=(0.82, 0.80),
        bone_tag="head",
        rim_part=body,
        rim_pal="obsidian_rim",
        rim_width=0.015,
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

    # Sleek faceted dark-charcoal/obsidian core orb (clean & dominant in front, zero grape wall!)
    body.tag = "body"
    body.sphere(orb_c, orb_r[0], orb_r[1], orb_r[2], "obsidian", segs=16, rings=9)
    body.sphere((0.0, 0.04, 0.62), 0.255, 0.240, 0.255, "obsidian_dk", segs=12, rings=6)
    core.finalize(body, mat_pal, col, seed=202, jitter=0.022, shade_min=0.72)

    # Layer 1: Swirling translucent inner purple gas veil wrapping 3D around the orb (back, sides & top)
    gas_in = core.Part("Gastlyjoe_GasInner")
    veil_angles = [i * (2.0 * math.pi / 10.0) + 0.14 for i in range(10)]
    for idx, ang in enumerate(veil_angles):
        gas_in.tag = "gas_a" if idx % 2 == 0 else "gas_b"
        ca, sa = math.cos(ang), math.sin(ang)
        r_start = 0.235
        r_mid = 0.370 + 0.035 * (idx % 3)
        r_tip = 0.460 + 0.045 * ((idx + 1) % 3)
        swirl_m = ang + 0.28
        swirl_t = ang + 0.52
        y_depth = 0.02 + 0.10 * (idx % 3)
        b_pt = Vector((ca * r_start, y_depth * 0.5, orb_c[2] + sa * r_start * 0.94))
        m_pt = Vector((math.cos(swirl_m) * r_mid, y_depth + 0.06, orb_c[2] + math.sin(swirl_m) * r_mid * 0.98))
        t_pt = Vector((math.cos(swirl_t) * r_tip, y_depth + 0.10 * (1 if idx % 2 == 0 else -0.4), orb_c[2] + math.sin(swirl_t) * r_tip * 1.02))
        pk_a = "gas_deep" if idx % 2 == 0 else "gas_violet"
        pk_b = "gas_violet" if idx % 2 == 0 else "gas_orchid"
        _add_curved_blade(
            gas_in,
            b_pt,
            m_pt,
            t_pt,
            0.22 + 0.03 * (idx % 2),
            0.27 + 0.04 * ((idx + 1) % 2),
            0.11,
            pk_a,
            pk_b,
            up_hint=Vector((0, -1, 0)),
        )
        gas_in.fur_plume(
            b_pt + Vector((0.0, 0.03, 0.0)),
            m_pt + Vector((0.0, 0.05, 0.015)),
            t_pt + Vector((math.cos(swirl_t) * 0.04, 0.04, math.sin(swirl_t) * 0.04)),
            0.19,
            0.16,
            pk_b,
            "gas_orchid",
            segs=6,
        )

    # Volumetric translucent rear & side mist cushion so side/3-4 profiles feel deep and smoky
    for idx, (ox, oy, oz, rx, ry, rz, pk) in enumerate(
        (
            (0.00, 0.21, 0.65, 0.29, 0.22, 0.28, "gas_deep"),
            (0.18, 0.18, 0.72, 0.21, 0.18, 0.21, "gas_violet"),
            (-0.18, 0.18, 0.72, 0.21, 0.18, 0.21, "gas_violet"),
            (0.16, 0.18, 0.48, 0.19, 0.16, 0.18, "gas_deep"),
            (-0.16, 0.18, 0.48, 0.19, 0.16, 0.18, "gas_deep"),
            (0.00, 0.34, 0.66, 0.22, 0.17, 0.22, "gas_violet"),
        )
    ):
        gas_in.tag = "gas_a" if idx % 2 == 0 else "gas_b"
        gas_in.sphere((ox, oy, oz), rx, ry, rz, pk, segs=8, rings=5)

    core.finalize(gas_in, mat_gas_inner, col, seed=203, jitter=0.025, shade_min=0.78)

    # Layer 2: Outer wispy undulating translucent purple smoke plumes & floating mist droplets
    gas_out = core.Part("Gastlyjoe_GasOuter")
    outer_specs = [
        # (ang, r0, r1, r2, w0, w1, swirl, y0, y2, pal_top, pal_bot)
        (0.25, 0.30, 0.48, 0.62, 0.16, 0.20, 0.42, 0.04, 0.18, "gas_orchid", "gas_wisp"),
        (0.92, 0.30, 0.46, 0.64, 0.17, 0.22, 0.36, 0.10, 0.24, "gas_violet", "gas_orchid"),
        (1.58, 0.30, 0.49, 0.66, 0.18, 0.21, 0.30, 0.14, 0.30, "gas_orchid", "gas_wisp"),
        (2.22, 0.30, 0.47, 0.63, 0.16, 0.20, 0.38, 0.08, 0.20, "gas_violet", "gas_orchid"),
        (2.88, 0.30, 0.50, 0.65, 0.17, 0.22, 0.40, 0.03, 0.16, "gas_orchid", "gas_wisp"),
        (3.55, 0.29, 0.46, 0.59, 0.15, 0.18, 0.34, 0.12, 0.26, "gas_violet", "gas_orchid"),
        (4.18, 0.29, 0.44, 0.57, 0.16, 0.19, 0.36, 0.16, 0.32, "gas_deep", "gas_violet"),
        (4.85, 0.29, 0.43, 0.55, 0.15, 0.18, 0.32, 0.14, 0.28, "gas_violet", "gas_orchid"),
        (5.52, 0.30, 0.46, 0.60, 0.16, 0.20, 0.38, 0.08, 0.22, "gas_orchid", "gas_wisp"),
    ]
    for idx, (ang, r0, r1, r2, w0, w1, swirl, y0, y2, pt, pb) in enumerate(outer_specs):
        gas_out.tag = "gas_b" if idx % 2 == 0 else "gas_a"
        a1 = ang + swirl * 0.55
        a2 = ang + swirl
        p0 = Vector((math.cos(ang) * r0, y0, orb_c[2] + math.sin(ang) * r0))
        p1 = Vector((math.cos(a1) * r1, (y0 + y2) * 0.52, orb_c[2] + math.sin(a1) * r1))
        p2 = Vector((math.cos(a2) * r2, y2, orb_c[2] + math.sin(a2) * r2))
        _add_curved_blade(gas_out, p0, p1, p2, w0, w1, 0.075, pt, pb, up_hint=Vector((0, -1, 0)))

    # Small ethereal detached smoke wisps/droplets drifting around the outer halo
    gas_out.tag = "wisps"
    for wx, wy, wz, rx, rz, pk in (
        (0.52, 0.16, 0.96, 0.044, 0.056, "gas_wisp"),
        (-0.54, 0.15, 0.90, 0.040, 0.052, "gas_orchid"),
        (0.58, 0.19, 0.54, 0.046, 0.048, "gas_wisp"),
        (-0.55, 0.17, 0.46, 0.042, 0.046, "gas_orchid"),
        (0.18, 0.20, 1.12, 0.040, 0.052, "gas_wisp"),
        (-0.22, 0.20, 1.09, 0.036, 0.046, "gas_orchid"),
        (0.34, 0.21, 0.26, 0.038, 0.040, "gas_violet"),
        (-0.32, 0.21, 0.27, 0.038, 0.040, "gas_violet"),
    ):
        gas_out.sphere((wx, wy, wz), rx, rx * 0.78, rz, pk, segs=7, rings=4)

    core.finalize(gas_out, mat_gas_outer, col, seed=204, jitter=0.025, shade_min=0.80)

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
        target_z=0.60,
        ortho_scale=1.52,
        face_target=head_c,
    )


# ======================================================================================
# 2. DITTOJOE (#132 Ditto) — soft-faceted organic undulating lilac slime mound at Z=0
# ======================================================================================
def build_dittojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "slime_pink": "#d094db",
        "slime_hi": "#e4b8ed",
        "slime_dk": "#a268b0",
        "slime_lilac": "#bd7ec9",
    }
    tags = ["root", "body", "head", "arm_l", "arm_r"]
    blob_c = (0.0, 0.02, 0.34)
    blob_r = (0.34, 0.25, 0.23)
    head_c = (0.0, blob_c[1] - blob_r[1], blob_c[2])

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Dittojoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Dittojoe_Face")

    body = core.Part("Dittojoe_Body")
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Dittojoe_Face",
        center=blob_c,
        radius_xyz=blob_r,
        face_scale=(0.72, 0.72),
        bone_tag="body",
        rim_part=body,
        rim_pal="slime_lilac",
        rim_width=0.015,
        protrude=0.009,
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

    # Smoothly sloping continuous amorphous slime mound (NO stepped wedding-cake rings!)
    # Front face patch conforms smoothly to the `blob_c`/`blob_r` ellipsoid while sides/base/crown undulate organically.
    z_levels = [0.00, 0.055, 0.125, 0.200, 0.275, 0.345, 0.415, 0.475, 0.525, 0.562]
    n_seg = 18
    rings = []
    for k, z in enumerate(z_levels):
        t = z / 0.57
        # Smooth pear/bell silhouette curve for sides/back
        s_rx = 0.47 * (1.0 - 0.50 * (t ** 1.35)) + 0.025 * math.sin(math.pi * t)
        s_ry = 0.34 * (1.0 - 0.48 * (t ** 1.35)) + 0.020 * math.sin(math.pi * t)

        # Ellipsoid cross-section for front face zone
        sv = max(-0.92, min(0.92, (z - blob_c[2]) / blob_r[2]))
        cv = math.sqrt(max(0.0, 1.0 - sv * sv))
        e_rx = blob_r[0] * cv
        e_ry = blob_r[1] * cv

        # Blend smoothly toward ellipsoid only across front face height (0.16 <= z <= 0.52)
        face_h_w = max(0.0, min(1.0, (z - 0.14) / 0.08)) * max(0.0, min(1.0, (0.54 - z) / 0.07))
        skirt_w = max(0.0, 1.0 - z / 0.24)
        mid_w = math.sin(math.pi * t)
        crown_w = max(0.0, (z - 0.44) / 0.14)

        ring = []
        for i in range(n_seg):
            th = -math.pi / 2 + 2.0 * math.pi * i / n_seg
            ct, st = math.cos(th), math.sin(th)
            # 1 on back/sides, smoothly 0 across front face (-Y, st < 0)
            back_side = max(0.0, min(1.0, (st + 0.35) / 0.85))
            face_blend = face_h_w * (1.0 - back_side)

            rx = s_rx * (1.0 - face_blend) + e_rx * face_blend
            ry = s_ry * (1.0 - face_blend) + e_ry * face_blend

            # Organic multi-lobe amoeba wave (strongest at puddle skirt & asymmetric lobes, 0 on face patch)
            lobe_mod = (
                skirt_w * (0.12 * math.cos(5.0 * th + 0.30) + 0.05 * math.sin(3.0 * th - 0.40))
                + mid_w * back_side * 0.06 * math.cos(3.0 * th + 0.55)
                + crown_w * (0.08 * math.cos(2.0 * th + 0.18) + 0.04 * math.sin(3.0 * th))
            )
            w = 1.0 + lobe_mod * (1.0 - face_blend)
            # Gentle vertical rim wave at Z=0.055 and wavy crown contour
            z_off = skirt_w * 0.012 * math.sin(5.0 * th) * (1.0 - t) + crown_w * 0.014 * math.cos(2.0 * th + 0.25)
            ring.append(Vector((rx * ct * w, blob_c[1] + ry * st * w, max(0.0, z + z_off))))
        rings.append(ring)

    body.tag = "body"
    vr = body.loft(
        rings,
        lambda k, _i: "slime_dk" if k <= 1 else ("slime_lilac" if k == 2 else ("slime_hi" if k >= 7 else "slime_pink")),
        cap_start="slime_dk",
        cap_end="slime_hi",
    )
    for v in vr[0] + vr[1]:
        v[body.vtag] = core.TAG_IDX["root"]

    # Soft asymmetric wavy crown lobes (broad undulating slime humps, NOT round Mickey ears!)
    body.tag = "head"
    body.sphere((-0.125, 0.028, 0.535), 0.165, 0.132, 0.086, "slime_hi", segs=10, rings=6)
    body.sphere((0.132, 0.035, 0.520), 0.156, 0.126, 0.078, "slime_hi", segs=10, rings=6)
    body.sphere((0.010, 0.042, 0.542), 0.140, 0.118, 0.070, "slime_pink", segs=9, rings=5)

    # Lumpy pillowy pseudo-arms bulging smoothly out of the flanks (soft amoeba lobes, NOT pegs!)
    for side, tag, az in ((1, "arm_l", 0.365), (-1, "arm_r", 0.345)):
        body.tag = tag
        body.sphere((0.26 * side, 0.00, az - 0.02), 0.125, 0.115, 0.110, "slime_pink", segs=9, rings=5)
        body.sphere((0.36 * side, -0.015, az + 0.025), 0.095, 0.088, 0.082, "slime_hi", segs=9, rings=5)
        body.sphere((0.42 * side, -0.025, az + 0.048), 0.068, 0.064, 0.062, "slime_hi", segs=8, rings=5)

    core.finalize(body, mat_pal, col, seed=212, jitter=0.024, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.02, 0.06), (0.0, 0.02, 0.18)),
        ("Body", "Root", (0.0, 0.02, 0.14), (0.0, 0.02, 0.44)),
        ("Head", "Body", (0.0, 0.03, 0.48), (0.0, 0.03, 0.64)),
        ("Arm.L", "Body", (0.27, 0.00, 0.35), (0.47, -0.03, 0.42)),
        ("Arm.R", "Body", (-0.27, 0.00, 0.33), (-0.47, -0.03, 0.40)),
    ]
    arm = core.build_armature_from_spec("Dittojoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict({"root": "Root", "body": "Body", "head": "Head", "arm_l": "Arm.L", "arm_r": "Arm.R"}),
    )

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
        ortho_scale=1.22,
        face_target=head_c,
    )


# ======================================================================================
# 3. PIDGEOTTOJOE (#017 Pidgeotto) — raptor with swept crimson crest, arched wings & tail fan
# ======================================================================================
def build_pidgeottojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "brown": "#9b673f",
        "brown_dk": "#6b4326",
        "cream": "#f6ead0",
        "crest": "#e2476f",
        "crest_hi": "#ff6f8d",
        "crest_dk": "#b83155",
        "gold": "#e8b44c",
        "leg_pink": "#d6a092",
        "claw": "#ece4d4",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    head_c = (0.0, -0.10, 0.86)
    head_s = (0.80, 0.76, 0.76)
    col, mat_pal, body = setup_creature(
        "pidgeottojoe",
        "Pidgeottojoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=221,
        cowl_main="brown",
        cowl_accent="brown_dk",
        cowl_extra=0.020,
    )

    # Sleek tapered crimson crest sweeping back and draping past the nape (matching 017_pidgeottojoe.png)
    body.tag = "head"
    _add_curved_blade(
        body,
        Vector((0.0, -0.10, 0.99)),
        Vector((0.0, 0.08, 1.15)),
        Vector((0.0, 0.42, 1.01)),
        0.105,
        0.140,
        0.036,
        "crest_hi",
        "crest",
        up_hint=Vector((0, 0, 1)),
    )
    _add_curved_blade(
        body,
        Vector((0.0, -0.06, 0.97)),
        Vector((0.0, 0.14, 1.09)),
        Vector((0.0, 0.46, 0.92)),
        0.085,
        0.115,
        0.028,
        "crest",
        "crest_dk",
        up_hint=Vector((0, 0, 1)),
    )
    for side in (1, -1):
        _add_curved_blade(
            body,
            Vector((0.052 * side, -0.07, 0.98)),
            Vector((0.086 * side, 0.11, 1.11)),
            Vector((0.105 * side, 0.37, 0.97)),
            0.072,
            0.092,
            0.024,
            "crest",
            "crest_hi",
            up_hint=Vector((0, 0, 1)),
        )

    # Natural proud chest-to-neck transition with smooth cream breast & warm brown raptor back
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.22, 0.05, 0.120, 0.112, 0.132),
            (0.36, 0.01, 0.185, 0.172, 0.188),
            (0.50, -0.02, 0.195, 0.185, 0.192),
            (0.63, -0.045, 0.155, 0.142, 0.155),
            (0.72, -0.068, 0.118, 0.106, 0.118),
            (0.785, -0.085, 0.098, 0.088, 0.100),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda k, i: "cream" if (i in (0, 1, 2, 10, 11) and k <= 4) or (i in (0, 1, 11) and k == 5) else ("brown_dk" if i in (5, 6, 7) else "brown"),
        cap_start="brown_dk",
        cap_end="brown",
    )

    # Arched, swept-back feathered wings raised dynamically in flight poise (NO T-pose!)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        # Muscular brown shoulder covert bridge
        body.sphere((0.155 * side, 0.00, 0.625), 0.072, 0.074, 0.068, "brown", segs=8, rings=5)
        body.limb(
            [
                ((0.15 * side, 0.00, 0.63), 0.048, 0.044),
                ((0.30 * side, 0.07, 0.85), 0.038, 0.034),
                ((0.50 * side, 0.17, 0.99), 0.026, 0.022),
                ((0.68 * side, 0.27, 1.07), 0.014, 0.012),
            ],
            "brown_dk",
            segs=7,
            cap_start="brown",
            cap_end="brown_dk",
            smooth_path=True,
        )
        # Upper covert wing membrane
        covert_pts = [
            Vector((0.15 * side, 0.01, 0.63)),
            Vector((0.31 * side, 0.08, 0.85)),
            Vector((0.58 * side, 0.22, 1.01)),
            Vector((0.54 * side, 0.25, 0.81)),
            Vector((0.34 * side, 0.18, 0.65)),
            Vector((0.17 * side, 0.09, 0.50)),
        ]
        body.bevel_plate(covert_pts, Vector((0.0, 0.024, -0.018)), "brown", "cream", "brown_dk", bevel=0.20)

        # Overlapping fanned cream & brown primary/secondary flight feathers swept backward
        feather_specs = [
            ((0.52 * side, 0.19, 0.98), (0.67 * side, 0.26, 1.04), (0.80 * side, 0.34, 1.06), 0.090, 0.088, "cream", "brown_dk"),
            ((0.48 * side, 0.19, 0.90), (0.64 * side, 0.27, 0.93), (0.79 * side, 0.35, 0.93), 0.094, 0.092, "brown", "cream"),
            ((0.43 * side, 0.18, 0.81), (0.59 * side, 0.26, 0.82), (0.74 * side, 0.34, 0.79), 0.096, 0.092, "cream", "brown_dk"),
            ((0.37 * side, 0.17, 0.73), (0.52 * side, 0.24, 0.71), (0.66 * side, 0.32, 0.66), 0.094, 0.088, "cream", "brown"),
            ((0.30 * side, 0.15, 0.64), (0.43 * side, 0.22, 0.60), (0.56 * side, 0.29, 0.53), 0.090, 0.084, "brown", "cream"),
            ((0.23 * side, 0.12, 0.56), (0.34 * side, 0.18, 0.50), (0.44 * side, 0.24, 0.42), 0.084, 0.078, "cream", "brown_dk"),
        ]
        for b_v, m_v, t_v, wb, wm, pt, pb in feather_specs:
            _add_curved_blade(body, Vector(b_v), Vector(m_v), Vector(t_v), wb, wm, 0.020, pt, pb, up_hint=Vector((0, -1, 0)))

    # Broad fanned crimson-and-gold tail feathers clearly visible in Front, 3/4, and Side views
    body.tag = "tail"
    tail_feathers = [
        (-0.08, -0.29, 0.06, "crest", "crest_dk"),
        (-0.04, -0.15, 0.04, "gold", "crest"),
        (0.0, 0.0, 0.03, "crest_hi", "gold"),
        (0.04, 0.15, 0.04, "gold", "crest"),
        (0.08, 0.29, 0.06, "crest", "crest_dk"),
    ]
    for bx, tx, dz, p_top, p_bot in tail_feathers:
        _add_curved_blade(
            body,
            Vector((bx * 0.65, 0.13, 0.28)),
            Vector((tx * 0.68, 0.26, 0.17 + dz * 0.25)),
            Vector((tx * 1.05, 0.40, 0.06 + dz * 0.45)),
            0.092,
            0.118,
            0.026,
            p_top,
            p_bot,
            up_hint=Vector((0, -1, 0)),
        )

    # Grounded raptor legs with feathered cream thighs & glossy hooked talons at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.105 * side, 0.01, 0.265), 0.072, 0.078, 0.082, "cream", segs=10, rings=6)
        body.limb(
            [
                ((0.105 * side, 0.01, 0.24), 0.044, 0.044),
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

    core.finalize(body, mat_pal, col, seed=222, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), (0.0, -0.04, 0.72)),
        ("Head", "Body", (0.0, -0.07, 0.74), (0.0, -0.10, 1.00)),
        ("Wing.L", "Body", (0.15, 0.00, 0.63), (0.64, 0.24, 0.98)),
        ("Wing.R", "Body", (-0.15, 0.00, 0.63), (-0.64, 0.24, 0.98)),
        ("Tail", "Root", (0.0, 0.13, 0.28), (0.0, 0.36, 0.10)),
        ("Leg.L", "Root", (0.105, 0.01, 0.28), (0.11, -0.02, 0.02)),
        ("Leg.R", "Root", (-0.105, 0.01, 0.28), (-0.11, -0.02, 0.02)),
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
        target_z=0.64,
        ortho_scale=1.68,
        face_target=head_c,
    )


# ======================================================================================
# 4. ONIXJOE (#095 Onix) — towering 14-boulder serpentine stone arch with massive head & horn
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
    boulder_head_c = (0.0, -0.24, 1.56)
    boulder_head_r = (0.285, 0.285, 0.295)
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
        face_scale=(0.74, 0.74),
        bone_tag="head",
        rim_part=boulders,
        rim_pal="stone_dk",
        rim_width=0.018,
        protrude=0.010,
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

    # Massive armored chiseled boulder head (#1 of 14) framing Joe's face with angular brow & jaw slabs
    boulders.sphere(boulder_head_c, boulder_head_r[0], boulder_head_r[1], boulder_head_r[2], "stone", segs=8, rings=4)
    boulders.sphere((0.0, -0.10, 1.64), 0.285, 0.245, 0.260, "stone_hi", segs=7, rings=4)
    boulders.sphere((0.0, -0.08, 1.48), 0.260, 0.230, 0.210, "stone_dk", segs=7, rings=4)
    for side in (1, -1):
        boulders.sphere((0.155 * side, -0.18, 1.60), 0.155, 0.170, 0.155, "stone_hi", segs=7, rings=4)
        boulders.sphere((0.145 * side, -0.19, 1.44), 0.145, 0.160, 0.135, "stone_dk", segs=7, rings=4)
    # Broad chiseled rock jaw slab below Joe's chin
    boulders.sphere((0.0, -0.25, 1.32), 0.205, 0.175, 0.105, "stone_dk", segs=7, rings=4)

    # Towering dramatic stone forehead horn rising cleanly out of the armored brow
    boulders.octa((0.0, -0.31, 1.79), 0.135, 0.135, 0.105, "stone_hi")
    boulders.limb(
        [
            ((0.0, -0.32, 1.78), 0.104, 0.112),
            ((0.0, -0.34, 1.94), 0.076, 0.082),
            ((0.0, -0.36, 2.10), 0.044, 0.048),
            ((0.0, -0.37, 2.26), 0.012, 0.014),
        ],
        "horn",
        segs=6,
        cap_start="stone_dk",
        cap_end="stone_hi",
    )

    # 13 chiseled boulders forming a towering S-curve serpentine arch (14 boulders total!)
    boulder_chain = [
        # (tag, center, radii, rot_euler, pal_main, pal_hi, pal_dk, crag_dir)
        ("neck", (0.07, 0.02, 1.66), (0.265, 0.255, 0.250), (0.2, 0.3, 0.1), "stone_hi", "stone", "stone_dk", (0.2, 0.1, 0.8)),
        ("neck", (0.18, 0.24, 1.69), (0.275, 0.265, 0.260), (0.3, -0.2, 0.4), "stone", "stone_hi", "stone_dk", (0.4, 0.3, 0.7)),
        ("seg1", (0.28, 0.43, 1.48), (0.280, 0.265, 0.255), (-0.2, 0.4, 0.2), "stone_hi", "stone", "stone_dk", (0.6, 0.3, 0.3)),
        ("seg1", (0.31, 0.51, 1.19), (0.275, 0.260, 0.250), (0.1, -0.3, 0.5), "stone", "stone_hi", "stone_dk", (0.7, 0.4, 0.1)),
        ("seg1", (0.23, 0.47, 0.89), (0.265, 0.250, 0.240), (0.4, 0.2, -0.2), "stone_dk", "stone", "stone_hi", (0.5, 0.5, 0.2)),
        ("seg2", (0.07, 0.38, 0.59), (0.255, 0.245, 0.230), (-0.3, 0.1, 0.6), "stone", "stone_hi", "stone_dk", (0.2, 0.6, 0.3)),
        ("seg2", (-0.12, 0.26, 0.31), (0.245, 0.235, 0.220), (0.2, -0.4, 0.1), "stone_hi", "stone", "stone_dk", (-0.3, 0.5, 0.4)),
        ("root", (-0.29, 0.13, 0.195), (0.220, 0.210, 0.195), (0.1, 0.3, -0.3), "stone_dk", "stone", "stone_hi", (-0.5, 0.2, 0.6)),
        ("root", (-0.43, -0.05, 0.165), (0.185, 0.180, 0.165), (-0.2, -0.2, 0.4), "stone", "stone_hi", "stone_dk", (-0.7, -0.2, 0.4)),
        ("tail1", (-0.41, -0.23, 0.135), (0.145, 0.145, 0.135), (0.3, 0.1, -0.2), "stone_hi", "stone", "stone_dk", (-0.6, -0.4, 0.4)),
        ("tail1", (-0.29, -0.34, 0.120), (0.118, 0.118, 0.115), (-0.1, 0.4, 0.3), "stone", "stone_hi", "stone_dk", (-0.4, -0.6, 0.4)),
        ("tail2", (-0.17, -0.37, 0.145), (0.092, 0.092, 0.092), (0.2, -0.3, 0.5), "stone_hi", "stone", "stone_dk", (-0.1, -0.6, 0.6)),
        ("tail2", (-0.06, -0.34, 0.190), (0.068, 0.068, 0.072), (-0.3, 0.2, -0.4), "stone_dk", "stone", "stone_hi", (0.2, -0.4, 0.7)),
    ]
    prev_pos = Vector((0.0, -0.14, 1.48))
    prev_r = 0.23
    for tag, ctr, rads, rot_e, pm, phi, pdk, cdir in boulder_chain:
        boulders.tag = tag
        cur_pos = Vector(ctr)
        joint_pos = prev_pos.lerp(cur_pos, 0.50)
        jr = min(prev_r, rads[0]) * 0.68
        boulders.sphere(joint_pos, jr, jr, jr, "crevice_rock", segs=7, rings=4)
        _add_chiseled_boulder(boulders, ctr, rads, pm, phi, pdk, rot_euler=rot_e, crag_dir=cdir)
        prev_pos = cur_pos
        prev_r = rads[0]

    # Tapered rocky tail tip
    boulders.tag = "tail2"
    boulders.cone((-0.05, -0.33, 0.20), (0.04, -0.27, 0.27), 0.052, "stone_hi", segs=6)

    core.finalize(boulders, mat_pal, col, seed=233, jitter=0.042, shade_min=0.68)

    bones = [
        ("Root", None, (-0.29, 0.13, 0.10), (-0.29, 0.13, 0.30)),
        ("Seg2", "Root", (-0.12, 0.26, 0.28), (0.07, 0.38, 0.62)),
        ("Seg1", "Seg2", (0.14, 0.42, 0.70), (0.28, 0.44, 1.44)),
        ("Neck", "Seg1", (0.22, 0.30, 1.54), (0.06, 0.00, 1.66)),
        ("Head", "Neck", (0.02, -0.14, 1.56), (0.0, -0.24, 1.88)),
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
        return (
            {
                "Seg2": [((1, 0, 0), -12 * p)],
                "Seg1": [((1, 0, 0), -16 * p)],
                "Neck": [((1, 0, 0), -12 * p)],
                "Head": [((1, 0, 0), -14 * p)],
                "Tail2": [((0, 1, 0), 20 * p)],
            },
            (0, 0.14 * p, 0.02 * p),
        )

    bake_and_finish(
        "onixjoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.9, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=1.12,
        ortho_scale=2.52,
        face_target=head_c,
        face_ortho=0.52,
    )


# ======================================================================================
# 5. PONYTAJOE (#077 Ponyta) — graceful arched-neck flame horse with hooves & swirling flames
# ======================================================================================
def build_ponytajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "cream": "#f7f0da",
        "cream_sh": "#dfd2b4",
        "hoof": "#415478",
        "flame_out": "#e44c26",
        "flame_mid": "#f08528",
        "flame_in": "#f8dc48",
    }
    tags = ["root", "body", "head", "tail", "mane_a", "mane_b", "tail_flame", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.30, 1.03)
    head_s = (0.76, 0.74, 0.74)
    col, mat_pal, body = setup_creature(
        "ponytajoe",
        "Ponytajoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=241,
        cowl_main="cream",
        cowl_accent="cream_sh",
        cowl_extra=0.018,
    )

    # Pointed equine ears swept slightly outward/back + S-curved sweeping flame crown crest
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.082 * side, -0.25, 1.15), (0.140 * side, -0.17, 1.27), 0.030, "cream", segs=5)
    body.tag = "mane_a"
    _add_flowing_flame_wave(
        body,
        [(0.0, -0.32, 1.13), (0.0, -0.18, 1.36), (0.0, 0.14, 1.44)],
        0.072,
        "flame_out",
        "flame_mid",
        "flame_in",
        curl_vec=(0.0, -0.04, 0.05),
        segs=6,
    )
    body.tag = "mane_b"
    _add_flowing_flame_wave(
        body,
        [(0.0, -0.25, 1.13), (0.02, -0.05, 1.33), (0.0, 0.24, 1.34)],
        0.068,
        "flame_out",
        "flame_mid",
        "flame_in",
        curl_vec=(0.015, 0.03, 0.04),
        segs=6,
    )

    # Graceful equine torso (deep chest, slim waist, rounded croup) + S-arched equine neck!
    body.tag = "body"
    # Arched horse neck rising cleanly from deep chest/withers into Joe's jawline
    body.limb(
        [
            ((0.0, -0.12, 0.56), 0.118, 0.140),
            ((0.0, -0.19, 0.71), 0.092, 0.112),
            ((0.0, -0.25, 0.86), 0.084, 0.098),
            ((0.0, -0.285, 0.98), 0.090, 0.096),
        ],
        "cream",
        segs=10,
        cap_start="cream",
        cap_end="cream",
        smooth_path=True,
    )
    # Deep rounded chest & sculpted athletic foal barrel tapering smoothly to hindquarters
    body.sphere((0.0, -0.16, 0.55), 0.140, 0.145, 0.145, "cream", segs=10, rings=6)
    body.limb(
        [
            ((0.0, -0.16, 0.55), 0.138, 0.142),
            ((0.0, -0.02, 0.56), 0.144, 0.152),
            ((0.0, 0.14, 0.57), 0.134, 0.140),
            ((0.0, 0.29, 0.59), 0.136, 0.142),
            ((0.0, 0.39, 0.58), 0.080, 0.082),
        ],
        "cream",
        segs=10,
        cap_start="cream",
        cap_end="cream_sh",
        up_hint=Vector((0, 0, 1)),
        smooth_path=True,
    )
    for sx, sy, sz in ((0.082, -0.14, 0.53), (-0.082, -0.14, 0.53), (0.090, 0.27, 0.56), (-0.090, 0.27, 0.56)):
        body.sphere((sx, sy, sz), 0.068, 0.076, 0.076, "cream", segs=8, rings=5)

    # Flowing cascading neck-and-withers flame mane (lush overlapping continuous wave, zero rib gaps!)
    mane_specs = [
        ((0.0, -0.24, 1.07), (0.0, -0.05, 1.28), (0.0, 0.18, 1.28), 0.082),
        ((0.0, -0.20, 0.96), (0.0, 0.01, 1.15), (0.0, 0.24, 1.14), 0.082),
        ((0.0, -0.15, 0.85), (0.0, 0.06, 1.02), (0.0, 0.28, 1.01), 0.078),
        ((0.0, -0.10, 0.75), (0.0, 0.12, 0.91), (0.0, 0.32, 0.90), 0.074),
        ((0.0, -0.03, 0.67), (0.0, 0.18, 0.82), (0.0, 0.36, 0.81), 0.068),
        ((0.0, 0.06, 0.63), (0.0, 0.24, 0.75), (0.0, 0.42, 0.73), 0.060),
    ]
    for idx, (b_pt, m_pt, t_pt, rad) in enumerate(mane_specs):
        body.tag = "mane_a" if idx % 2 == 0 else "mane_b"
        _add_flowing_flame_wave(
            body,
            [b_pt, m_pt, t_pt],
            rad,
            "flame_out",
            "flame_mid",
            "flame_in",
            curl_vec=(0.016 * (1 if idx % 2 == 0 else -1), 0.04, 0.03),
            segs=5,
        )

    # Roaring billowing S-curved flame tail erupting from croup
    body.tag = "tail_flame"
    _add_flowing_flame_wave(
        body,
        [(0.0, 0.36, 0.59), (0.0, 0.56, 0.86), (0.0, 0.78, 1.04)],
        0.105,
        "flame_out",
        "flame_mid",
        "flame_in",
        curl_vec=(0.0, 0.04, 0.06),
        segs=6,
    )
    _add_flowing_flame_wave(
        body,
        [(0.0, 0.39, 0.58), (0.095, 0.60, 0.78), (0.135, 0.78, 0.90)],
        0.072,
        "flame_out",
        "flame_mid",
        "flame_in",
        curl_vec=(0.02, 0.04, 0.04),
        segs=5,
    )
    _add_flowing_flame_wave(
        body,
        [(0.0, 0.39, 0.58), (-0.095, 0.60, 0.78), (-0.135, 0.78, 0.90)],
        0.072,
        "flame_out",
        "flame_mid",
        "flame_in",
        curl_vec=(-0.02, 0.04, 0.04),
        segs=5,
    )
    _add_flowing_flame_wave(
        body,
        [(0.0, 0.42, 0.58), (0.0, 0.66, 0.68), (0.0, 0.86, 0.76)],
        0.060,
        "flame_mid",
        "flame_in",
        "flame_in",
        curl_vec=(0.0, 0.04, 0.03),
        segs=5,
    )

    # 4 slender equine legs with angled dark-blue hooves & ankle flame tufts at Z=0
    for tag, lx, ly in (("leg_fl", 0.096, -0.15), ("leg_fr", -0.096, -0.15), ("leg_bl", 0.104, 0.27), ("leg_br", -0.104, 0.27)):
        _add_equine_leg(body, tag, lx, ly, 0.51, "cream", "cream_sh", "hoof")

    core.finalize(body, mat_pal, col, seed=242, jitter=0.026, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.06, 0.44), (0.0, 0.06, 0.60)),
        ("Body", "Root", (0.0, 0.06, 0.56), (0.0, -0.16, 0.64)),
        ("Head", "Body", (0.0, -0.22, 0.78), (0.0, -0.30, 1.08)),
        ("ManeFlameA", "Body", (0.0, -0.08, 0.68), (0.0, -0.08, 1.00)),
        ("ManeFlameB", "Body", (0.0, -0.04, 0.68), (0.0, -0.04, 1.00)),
        ("Tail", "Body", (0.0, 0.36, 0.59), (0.0, 0.53, 0.72)),
        ("TailFlame", "Tail", (0.0, 0.37, 0.56), (0.0, 0.37, 0.92)),
        ("LegFL", "Root", (0.096, -0.15, 0.48), (0.096, -0.15, 0.02)),
        ("LegFR", "Root", (-0.096, -0.15, 0.48), (-0.096, -0.15, 0.02)),
        ("LegBL", "Root", (0.104, 0.27, 0.48), (0.104, 0.27, 0.02)),
        ("LegBR", "Root", (-0.104, 0.27, 0.48), (-0.104, 0.27, 0.02)),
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
                "ManeFlameA": [((0, 1, 0), 14 * f1), ((1, 0, 0), 8 * f2)],
                "ManeFlameB": [((0, 1, 0), -14 * f2), ((1, 0, 0), -8 * f3)],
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
        target_z=0.76,
        ortho_scale=1.78,
        face_target=head_c,
        face_ortho=0.46,
    )


# ======================================================================================
# 6. MAGIKARPJOE (#129 Magikarp) — leaping orange carp with diamond scales & splashy tail
# ======================================================================================
def build_magikarpjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "orange": "#f25322",
        "orange_dk": "#c53514",
        "orange_scale": "#ff7038",
        "belly": "#f9b879",
        "gold_pearl": "#f7cb28",
        "gold_dk": "#d49b15",
        "white": "#f5f7fb",
        "cream_fin": "#fff9e8",
        "splash": "#5ec2f5",
        "splash_hi": "#b8ebff",
    }
    tags = ["root", "splash", "body", "head", "fin_l", "fin_r", "tail"]
    head_c = (0.0, -0.13, 0.62)
    head_s = (0.94, 0.90, 0.90)
    col, mat_pal, body = setup_creature(
        "magikarpjoe",
        "Magikarpjoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=251,
        cowl_main="orange",
        cowl_accent="orange_dk",
        cowl_extra=0.022,
    )

    # Jagged 3-peak royal-gold dorsal crown fin (unified cambered fin plate, zero + cross!)
    body.tag = "head"
    crown_pts = [
        Vector((-0.026, -0.05, 0.78)),
        Vector((-0.095, -0.01, 0.97)),
        Vector((-0.045, 0.03, 0.90)),
        Vector((0.000, 0.09, 1.09)),
        Vector((0.045, 0.14, 0.91)),
        Vector((0.095, 0.22, 0.99)),
        Vector((0.026, 0.24, 0.77)),
        Vector((0.000, 0.08, 0.73)),
    ]
    body.bevel_plate(
        [p + Vector((-0.016, 0.0, 0.0)) for p in crown_pts],
        Vector((0.032, 0.012, 0.0)),
        "gold_pearl",
        "gold_pearl",
        "gold_dk",
        bevel=0.22,
    )
    body.rounded_belt_or_collar((0.0, 0.04, 0.77), 0.085, 0.115, 0.040, "gold_dk", "gold_pearl", segs=10)

    # Flowing curved golden side barbels sweeping cleanly below cheek corners
    for side in (1, -1):
        body.tail(
            [
                ((0.145 * side, -0.14, 0.49), 0.024, 0.024),
                ((0.28 * side, -0.15, 0.40), 0.020, 0.020),
                ((0.43 * side, -0.11, 0.34), 0.015, 0.015),
                ((0.55 * side, -0.02, 0.42), 0.006, 0.006),
            ],
            "gold_pearl",
            segs=6,
            cap_start="gold_dk",
            cap_end="gold_pearl",
            smooth_path=True,
        )

    # Curving leaping carp body lofted along an arched J-curve from head to narrow tail peduncle
    body.tag = "body"
    carp_pts = [
        # (pos, rx_side, ry_vert)
        ((0.0, -0.05, 0.61), 0.165, 0.185),
        ((0.0, 0.01, 0.51), 0.195, 0.228),
        ((0.0, 0.08, 0.40), 0.192, 0.222),
        ((0.0, 0.16, 0.31), 0.145, 0.175),
        ((0.0, 0.24, 0.26), 0.095, 0.120),
        ((0.0, 0.32, 0.28), 0.058, 0.082),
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
        # Ensure u is +X and v is roughly -Y/upward belly-to-back
        if u.x < 0:
            u = -u
        ring = []
        n_c = 12
        for i in range(n_c):
            ang = 2.0 * math.pi * i / n_c
            # Lateral compression: narrower in X, taller/deeper in dorsal-ventral v
            ring.append(pos + u * (rx * math.cos(ang)) + v * (rv * math.sin(ang)))
        carp_rings.append(ring)

    body.loft(
        carp_rings,
        lambda k, i: "belly" if (k <= 3 and i in (8, 9, 10)) else ("orange_dk" if i in (2, 3, 4) else "orange"),
        cap_start="orange",
        cap_end="orange_dk",
    )

    # Crisp gill-plate crescent behind Joe's cowl & jagged royal-gold ventral belly fin
    for side in (1, -1):
        gill_pts = [
            Vector((0.155 * side, -0.09, 0.68)),
            Vector((0.195 * side, -0.02, 0.60)),
            Vector((0.190 * side, 0.02, 0.48)),
            Vector((0.145 * side, -0.06, 0.45)),
        ]
        body.bevel_plate(gill_pts, Vector((0.022 * side, 0.014, 0.0)), "orange_dk", "orange", "orange_scale", bevel=0.22)

        # Crisp staggered diamond scale plates on both flanks
        scale_coords = [
            (0.184, 0.03, 0.56),
            (0.196, 0.09, 0.49),
            (0.180, 0.14, 0.42),
            (0.188, 0.06, 0.42),
            (0.165, 0.13, 0.34),
            (0.142, 0.19, 0.36),
        ]
        for sx, sy, sz in scale_coords:
            dx = sx * side
            d_pts = [
                Vector((dx, sy, sz + 0.038)),
                Vector((dx + 0.008 * side, sy + 0.040, sz)),
                Vector((dx, sy, sz - 0.038)),
                Vector((dx + 0.008 * side, sy - 0.036, sz)),
            ]
            body.bevel_plate(d_pts, Vector((-0.018 * side, 0.0, 0.0)), "orange_scale", "orange", "orange_dk", bevel=0.24)

    # Jagged royal-gold ventral belly fin beneath the curve
    ventral_pts = [
        Vector((-0.012, 0.05, 0.25)),
        Vector((-0.012, 0.03, 0.13)),
        Vector((-0.012, 0.09, 0.18)),
        Vector((-0.012, 0.13, 0.12)),
        Vector((-0.012, 0.18, 0.19)),
        Vector((-0.012, 0.21, 0.24)),
    ]
    body.bevel_plate(ventral_pts, Vector((0.024, 0.0, 0.0)), "gold_pearl", "gold_pearl", "gold_dk", bevel=0.20)

    # Rayed cream-white pectoral fins
    for side, tag in ((1, "fin_l"), (-1, "fin_r")):
        body.tag = tag
        fin_pts = [
            Vector((0.18 * side, 0.00, 0.45)),
            Vector((0.36 * side, 0.03, 0.57)),
            Vector((0.49 * side, 0.07, 0.52)),
            Vector((0.43 * side, 0.08, 0.46)),
            Vector((0.50 * side, 0.10, 0.41)),
            Vector((0.42 * side, 0.10, 0.36)),
            Vector((0.45 * side, 0.10, 0.31)),
            Vector((0.31 * side, 0.08, 0.30)),
            Vector((0.18 * side, 0.05, 0.36)),
        ]
        body.bevel_plate(fin_pts, Vector((0.0, 0.022, -0.016)), "cream_fin", "white", "white", bevel=0.20)
        for ry_tip, rz_tip in ((0.06, 0.50), (0.09, 0.41), (0.09, 0.33)):
            body.limb(
                [((0.19 * side, 0.02, 0.41), 0.011), ((0.44 * side, ry_tip, rz_tip), 0.005)],
                "orange_dk",
                segs=5,
                cap_end="white",
            )

    # Dramatic splashy forked caudal tail fin angled slightly to frame Joe's face cleanly!
    body.tag = "tail"
    upper_lobe = [
        Vector((0.01, 0.31, 0.29)),
        Vector((0.15, 0.44, 0.62)),
        Vector((0.23, 0.56, 0.72)),
        Vector((0.16, 0.55, 0.51)),
        Vector((0.06, 0.42, 0.34)),
    ]
    lower_lobe = [
        Vector((0.00, 0.31, 0.26)),
        Vector((0.08, 0.43, 0.32)),
        Vector((0.20, 0.55, 0.26)),
        Vector((0.17, 0.53, 0.14)),
        Vector((0.05, 0.40, 0.17)),
    ]
    body.bevel_plate(upper_lobe, Vector((-0.028, 0.012, 0.0)), "cream_fin", "white", "orange", bevel=0.20)
    body.bevel_plate(lower_lobe, Vector((-0.028, 0.012, 0.0)), "cream_fin", "white", "orange", bevel=0.20)
    # Orange outer spine edge on the tail fin (iconic Gen-1 Magikarp detail!)
    body.limb(
        [((0.01, 0.31, 0.30), 0.024), ((0.14, 0.44, 0.61), 0.016), ((0.23, 0.56, 0.72), 0.007)],
        "orange",
        segs=6,
        cap_end="orange_dk",
    )
    body.limb(
        [((0.00, 0.31, 0.25), 0.022), ((0.10, 0.44, 0.19), 0.014), ((0.17, 0.53, 0.14), 0.006)],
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

    core.finalize(body, mat_pal, col, seed=252, jitter=0.028, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.05, 0.04), (0.0, 0.05, 0.22)),
        ("Splash", "Root", (0.0, 0.0, 0.0), (0.0, 0.0, 0.24)),
        ("Body", "Root", (0.0, 0.10, 0.26), (0.0, 0.02, 0.62)),
        ("Head", "Body", (0.0, -0.06, 0.54), (0.0, -0.13, 0.80)),
        ("Fin.L", "Body", (0.18, 0.02, 0.42), (0.45, 0.08, 0.42)),
        ("Fin.R", "Body", (-0.18, 0.02, 0.42), (-0.45, 0.08, 0.42)),
        ("Tail", "Body", (0.0, 0.31, 0.27), (0.14, 0.50, 0.48)),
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
        ortho_scale=1.48,
        face_target=head_c,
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
