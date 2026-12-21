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
# 1. GASTLYJOE (#092 Gastly) — dark charcoal-indigo orb, fangs & swirling spectral gas halo
# ======================================================================================
def build_gastlyjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "obsidian": "#1c172e",
        "obsidian_dk": "#100c1e",
        "obsidian_rim": "#2d244a",
        "fang": "#f7f4ff",
        "fang_sh": "#dcd4ef",
        "gas_deep": "#45207d",
        "gas_violet": "#6c38bd",
        "gas_orchid": "#9b64e3",
        "gas_wisp": "#d4b7ff",
    }
    tags = ["root", "body", "head", "gas_a", "gas_b", "wisps"]
    orb_c = (0.0, -0.02, 0.62)
    orb_r = (0.310, 0.310, 0.310)
    head_c = (0.0, orb_c[1] - orb_r[1], orb_c[2])

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Gastlyjoe")
    mat_gas_inner = _make_translucent_vc_mat("Mat_Gastlyjoe_GasInner", alpha=0.60, roughness=0.78, emit_strength=0.14)
    mat_gas_outer = _make_translucent_vc_mat("Mat_Gastlyjoe_GasOuter", alpha=0.40, roughness=0.84, emit_strength=0.22)
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Gastlyjoe_Face")

    body = core.Part("Gastlyjoe_Body")
    body.tag = "head"
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Gastlyjoe_Face",
        center=orb_c,
        radius_xyz=orb_r,
        face_scale=(0.80, 0.78),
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

    # Crisp dark-charcoal/indigo jewel-faceted Gen-1 Gastly core orb (24 segs x 14 rings)
    body.tag = "head"
    body.sphere(orb_c, orb_r[0], orb_r[1], orb_r[2], "obsidian", segs=24, rings=14)

    # Tiny mischievous triangular white fangs seated deeply into the lower dark orb cleanly below Joe's chin
    for side in (1, -1):
        fang_pts = [
            Vector((0.068 * side, -0.205, 0.436)),
            Vector((0.066 * side, -0.256, 0.430)),
            Vector((0.062 * side, -0.272, 0.412)),
            Vector((0.056 * side, -0.278, 0.394)),
        ]
        fang_rads = [(0.020, 0.014), (0.017, 0.012), (0.010, 0.007), (0.003, 0.002)]
        fang_rings = []
        for idx, (fp, (frx, fry)) in enumerate(zip(fang_pts, fang_rads)):
            tan = (fang_pts[min(idx + 1, 3)] - fang_pts[max(idx - 1, 0)]).normalized()
            u_ax, v_ax = core.ortho_frame(tan, Vector((0.0, -1.0, 0.0)))
            fang_rings.append(core.axis_ring(fp, u_ax, v_ax, frx, fry, 6))
        f_vr = body.loft(
            fang_rings,
            lambda k, _i: "fang_sh" if k == 0 else "fang",
            closed=True,
            cap_start="fang_sh",
        )
        body.fan(f_vr[-1], fang_pts[-1] + Vector((-0.002 * side, -0.002, -0.008)), "fang")

    core.finalize(body, mat_pal, col, seed=202, jitter=0.026, shade_min=0.72)

    def _add_spectral_plume(
        part: core.Part,
        ctrl_pts_rads: list[tuple[tuple[float, float, float], float, float]],
        pal_base: str,
        pal_mid: str,
        pal_tip: str,
        segs_p: int = 10,
        samples: int = 3,
        ribbon_mod: float = 0.14,
        twist_rad: float = 0.48,
        tip_extend: float = 0.010,
        cap_start: bool = True,
    ):
        """Sculpt an undulating, smoothly curled spectral smoke plume with crisp faceted planes."""
        raw_pts = [Vector(p) for p, _, _ in ctrl_pts_rads]
        pts = core.catmull(raw_pts, samples=samples)
        m = len(pts)
        n_ctrl = len(ctrl_pts_rads)
        rings_p = []
        for i, p in enumerate(pts):
            u = i / max(1, m - 1)
            f_idx = u * (n_ctrl - 1)
            i0 = min(n_ctrl - 1, int(f_idx))
            i1 = min(n_ctrl - 1, i0 + 1)
            frac = f_idx - i0
            rx = ctrl_pts_rads[i0][1] * (1.0 - frac) + ctrl_pts_rads[i1][1] * frac
            ry = ctrl_pts_rads[i0][2] * (1.0 - frac) + ctrl_pts_rads[i1][2] * frac
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            u_ax, v_ax = core.ortho_frame(tan, Vector((0.0, -1.0, 0.15)))
            ang_tw = twist_rad * u
            ct, st = math.cos(ang_tw), math.sin(ang_tw)
            u_rot = u_ax * ct + v_ax * st
            v_rot = -u_ax * st + v_ax * ct
            ring = []
            for s in range(segs_p):
                th = 2.0 * math.pi * s / segs_p
                pinch = 1.0 + ribbon_mod * math.cos(2.0 * th)
                ring.append(p + u_rot * (rx * pinch * math.cos(th)) + v_rot * (ry * pinch * math.sin(th)))
            rings_p.append(ring)

        def _mpal(k: int, _i: int) -> str:
            uk = k / max(1, m - 2)
            if uk >= 0.66:
                return pal_tip
            if uk >= 0.30:
                return pal_mid
            return pal_base

        vr = part.loft(rings_p, _mpal, closed=True, cap_start=pal_base if cap_start else None)
        tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else Vector((0.0, 0.0, 1.0))
        part.fan(vr[-1], pts[-1] + tan_end * tip_extend, pal_tip)

    def _add_spectral_corona_ring(
        part: core.Part,
        center: tuple[float, float, float],
        r_maj: float,
        r_min_w: float,
        r_min_d: float,
        segs_u: int = 28,
        segs_v: int = 10,
    ):
        """Sculpt an undulating sculpted violet spectral gas corona hugging behind the orb."""
        cx, cy, cz = center
        rings = []
        for iu in range(segs_u):
            phi = 2.0 * math.pi * iu / segs_u
            wave = 1.0 + 0.13 * math.sin(5.0 * phi + 0.4) + 0.07 * math.cos(3.0 * phi - 0.8)
            rad = r_maj * wave
            px = cx + rad * math.cos(phi)
            pz = cz + rad * math.sin(phi)
            py = cy + 0.030 * math.sin(4.0 * phi + 0.6)
            pos = Vector((px, py, pz))
            rad_dir = Vector((math.cos(phi), 0.0, math.sin(phi)))
            depth_dir = Vector((0.0, 1.0, 0.0))
            rw = r_min_w * (0.90 + 0.22 * math.sin(6.0 * phi))
            rd = r_min_d * (0.92 + 0.18 * math.cos(5.0 * phi))
            row = []
            for iv in range(segs_v):
                th = 2.0 * math.pi * iv / segs_v
                pinch = 1.0 + 0.14 * math.cos(2.0 * th)
                row.append(pos + rad_dir * (rw * pinch * math.cos(th)) + depth_dir * (rd * pinch * math.sin(th)))
            rings.append(row)
        vr = part.loft(
            rings,
            lambda k, i: "gas_orchid" if (k + i) % 5 == 0 else ("gas_violet" if i % 2 == 0 else "gas_deep"),
            closed=True,
        )
        for s in range(segs_v):
            sn = (s + 1) % segs_v
            part.face((vr[-1][s], vr[-1][sn], vr[0][sn], vr[0][s]), "gas_deep")

    # Layer 1: Sculpted undulating royal-violet spectral corona & sweeping inner smoke billows
    gas_in = core.Part("Gastlyjoe_GasInner")
    gas_in.tag = "gas_a"
    _add_spectral_corona_ring(gas_in, (0.0, 0.13, 0.62), r_maj=0.340, r_min_w=0.125, r_min_d=0.105, segs_u=28, segs_v=10)

    inner_plumes = [
        # Sweeping upper-right crescent smoke plume
        ("gas_a", [((0.18, 0.12, 0.78), 0.135, 0.095), ((0.35, 0.12, 0.89), 0.122, 0.086), ((0.37, 0.11, 1.04), 0.082, 0.058), ((0.24, 0.09, 1.13), 0.032, 0.024)], "gas_deep", "gas_violet", "gas_orchid"),
        # Sweeping upper-left crescent smoke plume
        ("gas_b", [((-0.18, 0.12, 0.76), 0.135, 0.095), ((-0.36, 0.12, 0.89), 0.120, 0.084), ((-0.43, 0.11, 1.03), 0.078, 0.056), ((-0.33, 0.09, 1.13), 0.030, 0.022)], "gas_deep", "gas_violet", "gas_orchid"),
        # Right flank swirling smoke wave
        ("gas_a", [((0.26, 0.10, 0.56), 0.135, 0.095), ((0.44, 0.08, 0.62), 0.118, 0.082), ((0.50, 0.03, 0.75), 0.074, 0.052), ((0.43, 0.00, 0.86), 0.028, 0.020)], "gas_deep", "gas_violet", "gas_orchid"),
        # Left flank downward-sweeping smoke wave
        ("gas_b", [((-0.26, 0.10, 0.56), 0.132, 0.092), ((-0.44, 0.08, 0.50), 0.115, 0.080), ((-0.50, 0.03, 0.62), 0.072, 0.050), ((-0.44, 0.00, 0.74), 0.028, 0.020)], "gas_deep", "gas_violet", "gas_orchid"),
        # Top-crown rising flame-smoke crest
        ("gas_a", [((-0.02, 0.13, 0.84), 0.128, 0.090), ((0.02, 0.14, 0.99), 0.110, 0.076), ((-0.04, 0.11, 1.12), 0.068, 0.048), ((0.03, 0.08, 1.20), 0.026, 0.018)], "gas_deep", "gas_violet", "gas_orchid"),
        # Lower-right billowing base cloud curl
        ("gas_b", [((0.18, 0.12, 0.42), 0.128, 0.090), ((0.35, 0.10, 0.36), 0.110, 0.078), ((0.44, 0.06, 0.44), 0.070, 0.050), ((0.40, 0.02, 0.54), 0.028, 0.020)], "gas_deep", "gas_violet", "gas_orchid"),
        # Lower-left billowing base cloud curl
        ("gas_a", [((-0.16, 0.12, 0.40), 0.126, 0.088), ((-0.34, 0.10, 0.34), 0.108, 0.076), ((-0.42, 0.06, 0.42), 0.068, 0.048), ((-0.38, 0.02, 0.52), 0.026, 0.018)], "gas_deep", "gas_violet", "gas_orchid"),
        # Rear volumetric billowing smoke crests for lush 3/4 & side-view depth
        ("wisps", [((0.00, 0.22, 0.52), 0.145, 0.110), ((0.04, 0.34, 0.68), 0.122, 0.092), ((-0.02, 0.32, 0.88), 0.078, 0.058), ((0.02, 0.24, 1.03), 0.028, 0.020)], "gas_deep", "gas_violet", "gas_orchid"),
        ("gas_a", [((0.18, 0.18, 0.58), 0.118, 0.092), ((0.28, 0.26, 0.72), 0.096, 0.074), ((0.24, 0.24, 0.90), 0.060, 0.046), ((0.14, 0.16, 1.02), 0.024, 0.018)], "gas_deep", "gas_violet", "gas_orchid"),
        ("gas_b", [((-0.18, 0.18, 0.56), 0.116, 0.090), ((-0.28, 0.26, 0.68), 0.094, 0.072), ((-0.25, 0.24, 0.86), 0.058, 0.044), ((-0.16, 0.16, 0.98), 0.022, 0.016)], "gas_deep", "gas_violet", "gas_orchid"),
    ]
    for tag, pts_r, p0, p1, p2 in inner_plumes:
        gas_in.tag = tag
        _add_spectral_plume(gas_in, pts_r, p0, p1, p2, segs_p=10, samples=3, ribbon_mod=0.14, twist_rad=0.45, tip_extend=0.010)

    core.finalize(gas_in, mat_gas_inner, col, seed=203, jitter=0.020, shade_min=0.76)

    # Layer 2: Translucent bright-lavender swirling outer flame-smoke plumes & tapering trailing wisps
    gas_out = core.Part("Gastlyjoe_GasOuter")
    outer_plumes = [
        # Upper-right sweeping S-curved flame-smoke ribbon
        ("gas_a", [((0.24, 0.10, 0.78), 0.105, 0.074), ((0.45, 0.10, 0.88), 0.092, 0.064), ((0.50, 0.07, 1.04), 0.058, 0.040), ((0.39, 0.04, 1.14), 0.028, 0.020), ((0.27, 0.02, 1.17), 0.010, 0.008)], "gas_violet", "gas_orchid", "gas_wisp"),
        # Upper-left tall swirling smoke plume
        ("gas_b", [((-0.24, 0.10, 0.76), 0.105, 0.074), ((-0.44, 0.10, 0.90), 0.090, 0.062), ((-0.52, 0.07, 1.05), 0.056, 0.038), ((-0.45, 0.04, 1.17), 0.026, 0.018), ((-0.34, 0.02, 1.22), 0.010, 0.008)], "gas_violet", "gas_orchid", "gas_wisp"),
        # Crown billowing lavender flame-smoke curl
        ("gas_a", [((0.02, 0.12, 0.88), 0.098, 0.070), ((-0.04, 0.11, 1.05), 0.084, 0.058), ((0.06, 0.08, 1.18), 0.050, 0.035), ((0.16, 0.05, 1.24), 0.022, 0.016), ((0.22, 0.03, 1.24), 0.009, 0.007)], "gas_violet", "gas_orchid", "gas_wisp"),
        # Far-right curling lateral smoke wisp-plume
        ("gas_a", [((0.32, 0.08, 0.56), 0.102, 0.072), ((0.50, 0.05, 0.62), 0.084, 0.058), ((0.57, 0.00, 0.75), 0.050, 0.036), ((0.53, -0.04, 0.87), 0.022, 0.016), ((0.44, -0.05, 0.93), 0.009, 0.007)], "gas_violet", "gas_orchid", "gas_wisp"),
        # Far-left curling lateral smoke wisp-plume
        ("gas_b", [((-0.30, 0.08, 0.52), 0.098, 0.070), ((-0.48, 0.05, 0.49), 0.082, 0.056), ((-0.56, 0.00, 0.60), 0.048, 0.034), ((-0.52, -0.04, 0.72), 0.020, 0.015), ((-0.44, -0.05, 0.79), 0.009, 0.007)], "gas_violet", "gas_orchid", "gas_wisp"),
        # Lower-right curling mist swirl
        ("gas_b", [((0.22, 0.10, 0.39), 0.096, 0.068), ((0.39, 0.07, 0.33), 0.080, 0.056), ((0.48, 0.03, 0.41), 0.046, 0.032), ((0.45, -0.01, 0.52), 0.016, 0.012)], "gas_deep", "gas_orchid", "gas_wisp"),
        # Lower-left curling mist swirl
        ("gas_a", [((-0.20, 0.10, 0.37), 0.094, 0.066), ((-0.37, 0.07, 0.31), 0.078, 0.054), ((-0.45, 0.03, 0.39), 0.044, 0.030), ((-0.42, -0.01, 0.49), 0.015, 0.011)], "gas_deep", "gas_orchid", "gas_wisp"),
        # Lower-center cradling mist wave
        ("wisps", [((-0.08, 0.13, 0.33), 0.092, 0.064), ((0.06, 0.13, 0.28), 0.076, 0.052), ((0.22, 0.10, 0.28), 0.046, 0.032), ((0.33, 0.06, 0.32), 0.015, 0.011)], "gas_deep", "gas_violet", "gas_orchid"),
        # Rear-upper swirling spectral plume
        ("wisps", [((0.04, 0.24, 0.70), 0.102, 0.072), ((0.13, 0.33, 0.86), 0.082, 0.058), ((0.08, 0.29, 1.04), 0.048, 0.034), ((-0.02, 0.23, 1.13), 0.016, 0.012)], "gas_violet", "gas_orchid", "gas_wisp"),
    ]
    for tag, pts_r, p0, p1, p2 in outer_plumes:
        gas_out.tag = tag
        _add_spectral_plume(gas_out, pts_r, p0, p1, p2, segs_p=10, samples=3, ribbon_mod=0.16, twist_rad=0.55, tip_extend=0.010)

    # Graceful tapering trailing wisps orbiting tightly within 0.008-0.011m of outer plumes (0 floating errors!)
    trailing_wisps = [
        ("wisps", [((0.46, 0.05, 1.00), 0.036, 0.026), ((0.50, 0.02, 1.07), 0.026, 0.018), ((0.45, 0.00, 1.13), 0.012, 0.009)], "gas_orchid", "gas_wisp", "gas_wisp"),
        ("wisps", [((-0.47, 0.06, 1.10), 0.036, 0.026), ((-0.50, 0.04, 1.18), 0.026, 0.018), ((-0.44, 0.02, 1.24), 0.012, 0.009)], "gas_orchid", "gas_wisp", "gas_wisp"),
        ("wisps", [((-0.54, -0.02, 0.65), 0.032, 0.022), ((-0.57, -0.04, 0.73), 0.022, 0.016), ((-0.51, -0.05, 0.79), 0.011, 0.008)], "gas_orchid", "gas_wisp", "gas_wisp"),
        ("wisps", [((0.55, -0.02, 0.78), 0.032, 0.022), ((0.57, -0.04, 0.86), 0.022, 0.016), ((0.50, -0.05, 0.92), 0.011, 0.008)], "gas_orchid", "gas_wisp", "gas_wisp"),
        ("wisps", [((0.44, 0.04, 0.35), 0.034, 0.024), ((0.49, 0.02, 0.30), 0.022, 0.016), ((0.45, 0.00, 0.25), 0.011, 0.008)], "gas_violet", "gas_orchid", "gas_wisp"),
        ("wisps", [((-0.41, 0.04, 0.33), 0.032, 0.024), ((-0.46, 0.02, 0.28), 0.022, 0.016), ((-0.42, 0.00, 0.23), 0.011, 0.008)], "gas_violet", "gas_orchid", "gas_wisp"),
        ("wisps", [((0.04, 0.08, 1.16), 0.032, 0.024), ((-0.03, 0.06, 1.22), 0.022, 0.016), ((-0.10, 0.04, 1.25), 0.011, 0.008)], "gas_orchid", "gas_wisp", "gas_wisp"),
    ]
    for tag, pts_r, p0, p1, p2 in trailing_wisps:
        gas_out.tag = tag
        _add_spectral_plume(gas_out, pts_r, p0, p1, p2, segs_p=8, samples=2, ribbon_mod=0.14, twist_rad=0.35, tip_extend=0.005)

    core.finalize(gas_out, mat_gas_outer, col, seed=204, jitter=0.018, shade_min=0.78)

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
        "brown": "#9d6a42",
        "brown_hi": "#bd8758",
        "brown_dk": "#684124",
        "mask": "#1b1411",
        "cream": "#f6ead0",
        "cream_dk": "#ddd0ac",
        "wing_cream": "#efe2b4",
        "crest": "#e2435e",
        "crest_hi": "#f77389",
        "crest_dk": "#a8243c",
        "gold": "#efb73b",
        "gold_hi": "#fad366",
        "gold_dk": "#c48b1e",
        "claw": "#f4ede0",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    head_c = (0.0, -0.185, 0.820)
    head_r = (0.162, 0.174, 0.148)
    col, mat_pal, body = _setup_sculpted_creature(
        "Pidgeottojoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=221,
        head_pal="brown",
        rim_pal=None,
        face_scale=(0.84, 0.80),
        segs=18,
        rings=10,
        rim_width=0.008,
        protrude=0.008,
        mat_kind="body",
    )

    # Cream raptor cheek/throat plumage bridging seamlessly into hooked golden-tan beak (ZERO side-view gap!)
    # Face bottom z = 0.820 - 0.148 * sin(35.2 deg) = 0.735, y = -0.185 - 0.174 * 0.817 = -0.327.
    body.tag = "head"
    body.sphere((0.0, -0.220, 0.720), 0.102, 0.098, 0.052, "cream", segs=12, rings=6)

    def _add_raptor_beak():
        # Deep skull-rooted upper culmen emerging directly at lower chin edge (y=-0.325, z=0.732) -> hooked tip
        upper_pts = [
            Vector((0.0, -0.240, 0.725)),
            Vector((0.0, -0.312, 0.730)),
            Vector((0.0, -0.376, 0.720)),
            Vector((0.0, -0.422, 0.692)),
            Vector((0.0, -0.440, 0.650)),
        ]
        u_w = (0.058, 0.048, 0.032, 0.015, 0.004)
        u_h = (0.034, 0.030, 0.024, 0.015, 0.004)
        rings = []
        for i, (p, hw, hh) in enumerate(zip(upper_pts, u_w, u_h)):
            tan = upper_pts[min(i + 1, 4)] - upper_pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, Vector((0, 0, 1)))
            if u.x < 0:
                u = -u
            rings.append([
                p + v * hh,
                p + u * hw - v * (hh * 0.25),
                p - v * (hh * 0.50),
                p - u * hw - v * (hh * 0.25),
            ])
        vr = body.loft(rings, lambda _k, idx: "gold_hi" if idx in (0, 3) else "gold", closed=True, cap_start="gold_dk")
        body.fan(vr[-1], upper_pts[-1] + Vector((0.0, -0.006, -0.016)), "gold_dk")

        lower_pts = [
            Vector((0.0, -0.240, 0.700)),
            Vector((0.0, -0.312, 0.698)),
            Vector((0.0, -0.372, 0.692)),
            Vector((0.0, -0.408, 0.680)),
        ]
        l_w = (0.046, 0.036, 0.022, 0.007)
        l_h = (0.020, 0.016, 0.011, 0.004)
        l_rings = []
        for i, (p, hw, hh) in enumerate(zip(lower_pts, l_w, l_h)):
            tan = lower_pts[min(i + 1, 3)] - lower_pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, Vector((0, 0, 1)))
            if u.x < 0:
                u = -u
            l_rings.append([p + v * (hh * 0.35), p + u * hw, p - v * hh, p - u * hw])
        body.loft(l_rings, "gold_dk", closed=True, cap_start="gold_dk", cap_end="gold_dk")

    prev_mk = body.mat_kind
    body.mat_kind = "gloss"
    _add_raptor_beak()
    body.mat_kind = prev_mk

    for side in (1, -1):
        body.sphere((0.095 * side, -0.186, 0.768), 0.064, 0.076, 0.056, "cream", segs=10, rings=6)
        # Sleek contour-hugging dark raptor eye-mask streaks visible right at temple edge flanking Joe's eyes
        mask_pts = [
            Vector((0.098 * side, -0.324, 0.842)),
            Vector((0.128 * side, -0.292, 0.846)),
            Vector((0.154 * side, -0.228, 0.842)),
            Vector((0.156 * side, -0.155, 0.826)),
            Vector((0.130 * side, -0.098, 0.806)),
        ]
        mask_ws = [0.005, 0.007, 0.008, 0.007, 0.004]
        mask_hs = [0.008, 0.011, 0.012, 0.009, 0.004]
        m_rings = []
        for i, (p, rw, rh) in enumerate(zip(mask_pts, mask_ws, mask_hs)):
            tan = mask_pts[min(i + 1, 4)] - mask_pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, Vector((side, 0, 0)))
            m_rings.append(core.axis_ring(p, u, v, rw, rh, 6))
        body.loft(m_rings, "mask", closed=True, cap_start="mask", cap_end="mask")

    # Sweeping backwards-flowing lush magenta-crimson 3-plume head crest (solidly seated along crown & nape, zero side-view gap!)
    def _add_swept_crest_plume(pts_raw, w_vals, h_vals, p_top, p_bot):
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
                    p + u * (hw * 0.55) + v * (ht * 0.72),
                    p + v * ht,
                    p - u * (hw * 0.55) + v * (ht * 0.72),
                    p - u * hw - v * (ht * 0.12),
                    p - u * (hw * 0.45) - v * (ht * 0.85),
                    p + u * (hw * 0.45) - v * (ht * 0.85),
                ]
            )
        vr = body.loft(rings, lambda _k, idx: p_top if idx in (0, 1, 2, 3) else p_bot, cap_start=p_bot)
        tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else Vector((0, 1, 0.2))
        body.fan(vr[-1], pts[-1] + tan_end * 0.026, p_top)

    # Solid crest base bridging crown to nape so crest never floats above skull in side view
    _add_swept_crest_plume(
        [(0.0, -0.220, 0.865), (0.0, -0.095, 0.920), (0.0, 0.085, 0.938), (0.0, 0.295, 0.955)],
        [0.140, 0.180, 0.145, 0.030],
        [0.105, 0.125, 0.095, 0.020],
        "crest",
        "crest_dk",
    )
    # Plume 1 (Central broad sweeping plume)
    _add_swept_crest_plume(
        [(0.0, -0.220, 0.875), (0.0, -0.085, 0.942), (0.0, 0.145, 0.975), (0.0, 0.425, 1.015), (0.0, 0.585, 1.045)],
        [0.124, 0.182, 0.168, 0.096, 0.018],
        [0.090, 0.108, 0.086, 0.046, 0.012],
        "crest_hi",
        "crest",
    )
    # Plume 2 & 3 (Flanking symmetric sweeping plumes hugging tightly down into brow & flaring cleanly backward)
    for side in (1, -1):
        _add_swept_crest_plume(
            [(0.058 * side, -0.205, 0.862), (0.104 * side, -0.055, 0.916), (0.155 * side, 0.155, 0.932), (0.198 * side, 0.395, 0.942)],
            [0.092, 0.138, 0.114, 0.016],
            [0.068, 0.082, 0.058, 0.010],
            "crest",
            "crest_dk",
        )

    # Proud contoured forward-angled raptor chest, mantle & flush strictly L/R symmetric cream breast/belly
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.20, 0.10, 0.114, 0.108, 0.122),
            (0.29, 0.05, 0.178, 0.168, 0.176),
            (0.39, -0.01, 0.220, 0.214, 0.202),
            (0.49, -0.06, 0.232, 0.228, 0.208),
            (0.59, -0.11, 0.204, 0.196, 0.188),
            (0.68, -0.14, 0.164, 0.156, 0.156),
            (0.75, -0.16, 0.132, 0.124, 0.128),
        ],
        pf=0.88,
        pb=1.0,
    )

    def _pidgeotto_torso_pal(k: int, i: int) -> str:
        d = min(i, 18 - 1 - i)
        if k <= 3 and d <= 3:
            return "cream_dk" if d == 3 else "cream"
        if k >= 4 and d <= 2:
            return "cream_dk" if d == 2 else "cream"
        if d >= 7:
            return "brown_dk"
        if d == 6 and k >= 3:
            return "brown_hi"
        return "brown"

    body.loft(
        [torso_sec.ring(z, 18) for z in torso_sec.z],
        _pidgeotto_torso_pal,
        cap_start="brown_dk",
        cap_end="cream",
    )

    # Majestic 3-tier shingled raptor wings with proud 8-sided leading spars & broad overlapping plumage (zero comb gaps!)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = "body"
        body.sphere((0.148 * side, -0.05, 0.620), 0.078, 0.078, 0.074, "brown", segs=10, rings=6)
        body.tag = tag
        s_w = Vector((0.148 * side, -0.05, 0.625))
        e_w = Vector((0.345 * side, -0.02, 0.755))
        w_w = Vector((0.555 * side, 0.02, 0.905))
        t_w = Vector((0.825 * side, 0.12, 1.020))
        body.sphere(s_w, 0.074, 0.074, 0.070, "brown", segs=10, rings=6)
        body.limb(
            [(s_w, 0.054, 0.046), (e_w, 0.044, 0.038), (w_w, 0.034, 0.028), (t_w, 0.015, 0.013)],
            "brown_hi",
            segs=8,
            cap_start="brown",
            cap_end="brown_dk",
            smooth_path=True,
        )
        # Tapered cambered upper-wing covert plate
        c_out = [
            [s_w + Vector((0, -0.010, 0.012)), e_w + Vector((0, -0.010, 0.012)), w_w + Vector((0, -0.010, 0.012)), t_w + Vector((0, -0.004, 0.004))],
            [Vector((0.19 * side, 0.10, 0.50)), Vector((0.37 * side, 0.12, 0.60)), Vector((0.54 * side, 0.14, 0.73)), t_w + Vector((-0.03 * side, 0.04, -0.04))],
        ]
        c_in = [[p + Vector((0.0, 0.020, -0.012)) for p in row] for row in c_out]
        body.shell(c_out, c_in, "brown", "wing_cream", pal_rim="brown_dk")

        # Tier 3 (rear shingle layer): 7 broad sweeping primary flight feathers fanning cleanly past wingtip
        for idx in range(7):
            u = idx / 6.0
            base_p = w_w.lerp(t_w, u * 0.88) + Vector((0.0, 0.036 + idx * 0.007, -0.014))
            ang_out = 0.22 + (1.0 - u) * 0.52
            f_len = 0.36 - abs(u - 0.38) * 0.09
            tip_p = base_p + Vector((math.cos(ang_out) * f_len * side, 0.14 + idx * 0.008, math.sin(ang_out) * f_len * 0.68 - u * 0.18))
            mid_p = base_p.lerp(tip_p, 0.52) + Vector((0.0, -0.012, 0.018))
            _add_curved_blade(
                body,
                base_p,
                mid_p,
                tip_p,
                0.106,
                0.118,
                0.018,
                "wing_cream",
                "cream_dk",
                up_hint=Vector((0, -1, 0)),
            )

        # Tier 2 (middle shingle layer): 6 broad angled cream secondary flight feathers overlapping smoothly (zero comb gaps!)
        for idx in range(6):
            u = idx / 5.0
            base_p = s_w.lerp(w_w, 0.08 + u * 0.88) + Vector((0.0, 0.024 + idx * 0.006, -0.022))
            tip_p = base_p + Vector(((0.22 + 0.07 * u) * side, 0.15 + idx * 0.008, -0.22 + u * 0.06))
            mid_p = base_p.lerp(tip_p, 0.52) + Vector((0.0, -0.010, 0.016))
            _add_curved_blade(
                body,
                base_p,
                mid_p,
                tip_p,
                0.138,
                0.152,
                0.018,
                "wing_cream",
                "cream_dk",
                up_hint=Vector((0, -1, 0)),
            )

        # Tier 1 (front shingle layer): 6 broad warm-brown upper covert feathers along leading spar
        for idx in range(6):
            u = idx / 5.0
            base_p = s_w.lerp(w_w, u * 0.96) + Vector((0.0, 0.006 + idx * 0.005, -0.004))
            tip_p = base_p + Vector(((0.11 + 0.04 * u) * side, 0.09 + idx * 0.006, -0.15 + u * 0.04))
            mid_p = base_p.lerp(tip_p, 0.52) + Vector((0.0, -0.010, 0.014))
            _add_curved_blade(
                body,
                base_p,
                mid_p,
                tip_p,
                0.112,
                0.124,
                0.018,
                "brown_hi" if idx % 2 == 0 else "brown",
                "brown_dk",
                up_hint=Vector((0, -1, 0)),
            )

    # Dramatic 7-feather fanned crimson-and-gold tail plumage sweeping proudly backward & fanned wide
    body.tag = "tail"
    body.sphere((0.0, 0.16, 0.28), 0.082, 0.076, 0.064, "brown_dk", segs=10, rings=5)
    tail_specs = [
        (-0.140, -0.405, -0.030, 0.018, "crest", "crest_dk"),
        (-0.094, -0.270, -0.015, 0.010, "gold_hi", "gold_dk"),
        (-0.047, -0.135, -0.005, 0.004, "crest_hi", "crest"),
        (0.000, 0.000, 0.000, 0.000, "gold_hi", "gold_dk"),
        (0.047, 0.135, -0.005, 0.004, "crest_hi", "crest"),
        (0.094, 0.270, -0.015, 0.010, "gold_hi", "gold_dk"),
        (0.140, 0.405, -0.030, 0.018, "crest", "crest_dk"),
    ]
    for bx, tx, dz, y_stag, p_top, p_bot in tail_specs:
        _add_curved_blade(
            body,
            Vector((bx * 0.58, 0.15 + y_stag, 0.28)),
            Vector((tx * 0.62, 0.40 + y_stag, 0.29 + dz * 0.5)),
            Vector((tx, 0.66 + y_stag, 0.26 + dz)),
            0.118,
            0.152,
            0.022,
            p_top,
            p_bot,
            up_hint=Vector((0, -0.2, 1.0)),
        )

    # Feathered cream thigh breeches & fierce 3-talon golden raptor feet grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.112 * side, 0.015, 0.275), 0.072, 0.074, 0.068, "cream", segs=10, rings=5)
        body.tag = tag
        thigh_pts = [
            Vector((0.114 * side, 0.015, 0.295)),
            Vector((0.118 * side, 0.012, 0.245)),
            Vector((0.118 * side, 0.010, 0.200)),
            Vector((0.118 * side, 0.008, 0.175)),
        ]
        thigh_r = ((0.084, 0.088), (0.088, 0.092), (0.062, 0.064), (0.036, 0.038))
        t_rings = [core.ellipse_ring(p.x, p.y, p.z, rx, ry, 12) for p, (rx, ry) in zip(thigh_pts, thigh_r)]
        body.loft(t_rings, lambda k, _i: "cream_dk" if k >= 2 else "cream", closed=True, cap_start="cream", cap_end="cream_dk")
        body.limb(
            [
                ((0.118 * side, 0.010, 0.210), 0.042, 0.042),
                ((0.118 * side, 0.006, 0.125), 0.032, 0.034),
                ((0.118 * side, -0.022, 0.028), 0.030, 0.036),
            ],
            "gold",
            segs=8,
            cap_start="cream_dk",
            cap_end="gold_dk",
        )
        body.sphere((0.118 * side, -0.024, 0.026), 0.034, 0.038, 0.024, "gold", segs=8, rings=5)
        for dx, yaw in ((-0.036, -0.34), (0.0, 0.0), (0.036, 0.34)):
            toe_base = Vector((0.118 * side + dx * 0.55, -0.038, 0.024))
            toe_mid = Vector((0.118 * side + dx + math.sin(yaw) * 0.018, -0.088, 0.020))
            toe_tip = Vector((0.118 * side + dx + math.sin(yaw) * 0.026, -0.108, 0.016))
            body.limb(
                [(toe_base, 0.017, 0.016), (toe_mid, 0.014, 0.013), (toe_tip, 0.011, 0.011)],
                "gold_hi",
                segs=6,
                cap_start="gold",
                cap_end="gold_dk",
            )
            body.cone(
                toe_tip,
                toe_tip + Vector((math.sin(yaw) * 0.016, -0.046, -0.012)),
                0.013,
                "claw",
                segs=6,
            )
        rear_tip = Vector((0.118 * side, 0.044, 0.016))
        body.limb(
            [((0.118 * side, -0.002, 0.022), 0.016, 0.014), (rear_tip, 0.011, 0.010)],
            "gold_dk",
            segs=6,
            cap_start="gold",
            cap_end="gold_dk",
        )
        body.cone(rear_tip, Vector((0.118 * side, 0.084, 0.005)), 0.012, "claw", segs=6)

    core.finalize(body, mat_pal, col, seed=222, jitter=0.030, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.01, 0.44), (0.0, -0.12, 0.71)),
        ("Head", "Body", (0.0, -0.15, 0.72), (0.0, -0.19, 0.96)),
        ("Wing.L", "Body", (0.148, -0.05, 0.625), (0.82, 0.12, 1.02)),
        ("Wing.R", "Body", (-0.148, -0.05, 0.625), (-0.82, 0.12, 1.02)),
        ("Tail", "Body", (0.0, 0.16, 0.28), (0.0, 0.56, 0.26)),
        ("Leg.L", "Root", (0.112, 0.015, 0.28), (0.118, -0.022, 0.02)),
        ("Leg.R", "Root", (-0.112, 0.015, 0.28), (-0.118, -0.022, 0.02)),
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
        target_z=0.60,
        ortho_scale=2.16,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
        face_ortho=0.46,
    )


# ======================================================================================
# --------------------------------------------------------------------------------------
# 4. ONIXJOE (#095 Onix) — towering 12-boulder S-coiled craggy granite titan with armored head & horn
# ======================================================================================
def build_onixjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "stone": "#8992a0",
        "stone_hi": "#bac4d4",
        "stone_mid": "#6f7887",
        "stone_dk": "#4b5260",
        "crevice_rock": "#2b303a",
        "horn": "#a4aebf",
        "horn_hi": "#d4dceb",
        "horn_dk": "#525a68",
    }
    tags = ["root", "seg2", "seg1", "neck", "head", "tail1", "tail2"]
    boulder_head_c = (0.0, -0.44, 1.98)
    boulder_head_r = (0.455, 0.505, 0.395)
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
        face_scale=(0.68, 0.66),
        bone_tag="head",
        rim_part=None,
        rim_pal=None,
        rim_width=0.011,
        protrude=0.022,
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

    def _add_monolith_boulder(
        center: tuple[float, float, float],
        radii: tuple[float, float, float],
        rot_euler: tuple[float, float, float],
        seed_phase: float = 0.0,
        keep_front_flush: bool = False,
        subdiv: int = 2,
    ):
        """Construct ONE bold monolithic chiseled granite boulder via planar cleavage (no cobble bumps)."""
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

        # 8 bold asymmetric planar cleavage cuts creating broad flat chiseled granite slabs
        cleave_planes = [
            (Vector((math.cos(seed_phase), math.sin(seed_phase), 0.62)).normalized(), 0.66),
            (Vector((math.cos(seed_phase + 1.9), math.sin(seed_phase + 1.9), -0.52)).normalized(), 0.68),
            (Vector((math.cos(seed_phase + 3.8), math.sin(seed_phase + 3.8), 0.34)).normalized(), 0.67),
            (Vector((math.cos(seed_phase + 5.1), math.sin(seed_phase + 5.1), -0.28)).normalized(), 0.69),
            (Vector((math.sin(seed_phase * 0.8), -math.cos(seed_phase * 0.8), 0.82)).normalized(), 0.70),
            (Vector((-math.sin(seed_phase * 1.1), math.cos(seed_phase * 1.1), -0.78)).normalized(), 0.71),
            (Vector((math.cos(seed_phase + 0.9), -math.sin(seed_phase + 0.9), 0.08)).normalized(), 0.72),
            (Vector((-math.cos(seed_phase + 2.6), math.sin(seed_phase + 2.6), -0.10)).normalized(), 0.73),
        ]

        def _cleave_pt(u: Vector) -> Vector:
            p = u.copy()
            # Flatten cleanly onto cleavage planes for unmistakable flat-shaded chisel facets
            for pn, dc in cleave_planes:
                d = p.dot(pn)
                if d > dc:
                    p -= pn * ((d - dc) * 0.96)
            # Subtle blocky boulder squaring so silhouette reads as heavy carved stone
            norm_p = max(1e-5, (abs(p.x) ** 2.6 + abs(p.y) ** 2.6 + abs(p.z) ** 2.6) ** (1.0 / 2.6))
            p = p.lerp(p / norm_p, 0.32)
            w = rot @ p
            if keep_front_flush:
                # Keep front Joe-face window clean & flush so face plate seats with zero clipping
                w_u = rot @ u
                if w_u.y < -0.35:
                    fw = min(1.0, (-w_u.y - 0.35) / 0.45)
                    w = w.lerp(w_u * 0.97, fw * 0.95)
            return c + Vector((w.x * rx, w.y * ry, w.z * rz))

        world_pts = [_cleave_pt(v) for v in verts]
        b_verts = [boulders.vert(p) for p in world_pts]
        for a, b, c_i in faces:
            pa, pb, pc = world_pts[a], world_pts[b], world_pts[c_i]
            nrm = (pb - pa).cross(pc - pa)
            pk = "stone"
            if nrm.length > 1e-6:
                nrm.normalize()
                lit = nrm.dot(core.LIGHT)
                if lit > 0.46:
                    pk = "stone_hi"
                elif lit < -0.26:
                    pk = "stone_dk"
                elif lit < 0.12:
                    pk = "stone_mid"
            boulders.face((b_verts[a], b_verts[b], b_verts[c_i]), pk)

    # 1. Segment #1: Massive monolithic chiseled granite dragon head + swept occiput cleanly framing Joe's face
    _add_monolith_boulder(
        boulder_head_c,
        boulder_head_r,
        rot_euler=(0.0, 0.0, 0.0),
        seed_phase=0.35,
        keep_front_flush=True,
        subdiv=2,
    )
    # Swept craggy occipital skull crest overlapping solidly into Neck boulder #2
    _add_monolith_boulder(
        (0.0, -0.14, 2.08),
        (0.440, 0.415, 0.375),
        rot_euler=(-0.18, 0.0, 0.0),
        seed_phase=1.25,
        keep_front_flush=False,
        subdiv=2,
    )

    # Fierce V-angled supraorbital granite brow ridges + central glabella armor strictly above Joe's face (Z >= 2.13)
    glab_pts = [
        Vector((-0.072, -0.855, 2.145)),
        Vector((0.000, -0.905, 2.125)),
        Vector((0.072, -0.855, 2.145)),
        Vector((0.105, -0.665, 2.345)),
        Vector((-0.105, -0.665, 2.345)),
    ]
    boulders.bevel_plate(glab_pts, Vector((0.0, 0.270, -0.050)), "stone_hi", "stone_dk", "stone", bevel=0.26)

    for side in (1, -1):
        # Swept angry dragon granite brow ridge rising to sharp craggy temple horn (cleanly above Joe's eyes)
        v_brow = [
            Vector((0.016 * side, -0.885, 2.135)),
            Vector((0.255 * side, -0.825, 2.205)),
            Vector((0.465 * side, -0.495, 2.345)),
            Vector((0.335 * side, -0.355, 2.415)),
            Vector((0.145 * side, -0.525, 2.365)),
            Vector((0.016 * side, -0.695, 2.275)),
        ]
        boulders.bevel_plate(v_brow, Vector((-0.050 * side, 0.255, -0.105)), "stone_hi", "stone_dk", "stone", bevel=0.25)

        # Rugged faceted stone cheek-temple & mandible hinge armor framing Joe's face cleanly (|X| >= 0.25)
        cheek_armor = [
            Vector((0.245 * side, -0.805, 2.120)),
            Vector((0.475 * side, -0.515, 2.115)),
            Vector((0.555 * side, -0.225, 1.945)),
            Vector((0.475 * side, -0.315, 1.655)),
            Vector((0.265 * side, -0.735, 1.685)),
            Vector((0.305 * side, -0.765, 1.910)),
        ]
        boulders.bevel_plate(cheek_armor, Vector((-0.125 * side, 0.235, 0.010)), "stone_hi", "stone_dk", "stone_mid", bevel=0.24)

        # Chiseled lateral jaw buttresses seamlessly uniting cheeks and V-chin (no hollow gap!)
        jaw_wing = [
            Vector((0.145 * side, -0.845, 1.765)),
            Vector((0.315 * side, -0.725, 1.755)),
            Vector((0.365 * side, -0.465, 1.545)),
            Vector((0.215 * side, -0.685, 1.465)),
        ]
        boulders.bevel_plate(jaw_wing, Vector((-0.055 * side, 0.225, 0.045)), "stone_hi", "stone_dk", "stone_mid", bevel=0.24)

    # Solid granite lower-chin collar & heavy angular V-prow jaw seated snugly beneath Joe's face (ZERO hollow gap!)
    boulders.bevel_plate(
        [
            Vector((-0.255, -0.765, 1.815)),
            Vector((0.000, -0.865, 1.780)),
            Vector((0.255, -0.765, 1.815)),
            Vector((0.225, -0.545, 1.615)),
            Vector((-0.225, -0.545, 1.615)),
        ],
        Vector((0.0, 0.260, 0.045)),
        "stone_mid",
        "stone_dk",
        "stone_dk",
        bevel=0.22,
    )
    jaw_prow = [
        Vector((-0.255, -0.785, 1.770)),
        Vector((0.000, -0.935, 1.745)),
        Vector((0.255, -0.785, 1.770)),
        Vector((0.225, -0.555, 1.485)),
        Vector((0.000, -0.825, 1.435)),
        Vector((-0.225, -0.555, 1.485)),
    ]
    boulders.bevel_plate(jaw_prow, Vector((0.0, 0.295, 0.085)), "stone", "stone_dk", "stone_mid", bevel=0.24)

    # Sculpted granite horn-boss + tall prominent sharply faceted hexagonal forehead horn deeply seated in cranium
    boulders.bevel_plate(
        [
            Vector((-0.195, -0.685, 2.245)),
            Vector((0.000, -0.785, 2.215)),
            Vector((0.195, -0.685, 2.245)),
            Vector((0.225, -0.415, 2.325)),
            Vector((0.000, -0.325, 2.365)),
            Vector((-0.225, -0.415, 2.325)),
        ],
        Vector((0.0, 0.045, -0.185)),
        "stone_hi",
        "stone_dk",
        "stone_mid",
        bevel=0.26,
    )
    boulders.limb(
        [
            ((0.0, -0.48, 1.98), 0.235, 0.255),
            ((0.0, -0.58, 2.28), 0.192, 0.212),
            ((0.0, -0.62, 2.58), 0.136, 0.152),
            ((0.0, -0.56, 2.90), 0.076, 0.088),
            ((0.0, -0.43, 3.24), 0.012, 0.016),
        ],
        lambda k, i: "horn_dk" if k <= 1 else ("horn_hi" if (k >= 6 or i in (0, 5)) else "horn"),
        segs=6,
        cap_start="stone_dk",
        cap_end="horn_hi",
        smooth_path=True,
    )

    # 2. 11 towering monolithic chiseled granite body boulders (12 total segments with head)
    #    tapering dramatically down to a smooth tapered rocky tail tip (NO stray tail spikes!)
    boulder_chain = [
        # (tag, center, radii, rot_euler, subdiv, seed_phase)
        ("neck",  (0.12,  0.04, 2.04), (0.460, 0.445, 0.420), (0.20,  0.32,  0.14), 2, 1.8),
        ("neck",  (0.48,  0.38, 1.80), (0.485, 0.465, 0.440), (0.34, -0.26,  0.48), 2, 2.6),
        ("seg1",  (0.74,  0.42, 1.38), (0.455, 0.435, 0.415), (-0.28, 0.44,  0.22), 2, 3.4),
        ("seg1",  (0.78,  0.32, 0.92), (0.415, 0.400, 0.380), (0.18, -0.36,  0.54), 2, 4.2),
        ("seg2",  (0.56,  0.20, 0.55), (0.370, 0.355, 0.340), (0.44,  0.24, -0.28), 2, 5.0),
        ("seg2",  (0.20,  0.14, 0.33), (0.325, 0.315, 0.295), (-0.34, 0.16,  0.64), 2, 5.8),
        ("root",  (-0.18, 0.08, 0.295), (0.280, 0.270, 0.245), (0.26, -0.44,  0.20), 2, 6.6),
        ("root",  (-0.50, -0.06, 0.255), (0.235, 0.225, 0.210), (0.18,  0.36, -0.34), 2, 7.4),
        ("tail1", (-0.66, -0.28, 0.225), (0.195, 0.188, 0.175), (-0.24, -0.28, 0.46), 1, 8.2),
        ("tail1", (-0.54, -0.48, 0.210), (0.155, 0.150, 0.145), (0.36,  0.18, -0.26), 1, 9.0),
        ("tail2", (-0.36, -0.54, 0.230), (0.122, 0.118, 0.118), (-0.18, 0.44,  0.38), 1, 9.8),
    ]
    prev_pos = Vector((0.0, -0.14, 2.08))
    prev_r = 0.41
    for tag, ctr, rads, rot_e, sdiv, sphase in boulder_chain:
        boulders.tag = tag
        cur_pos = Vector(ctr)
        # Tightly tucked inner granite joint socket inside the overlapping rock seam (zero exposed gaps)
        joint_pos = prev_pos.lerp(cur_pos, 0.50)
        jr = min(prev_r, rads[0]) * 0.76
        boulders.sphere(joint_pos, jr, jr, jr, "stone_dk", segs=8, rings=5)
        _add_monolith_boulder(ctr, rads, rot_e, seed_phase=sphase, keep_front_flush=False, subdiv=sdiv)
        prev_pos = cur_pos
        prev_r = rads[0]

    # Clean tapered faceted granite tail-tip segments continuing smoothly along the S-coil (no stray spikes!)
    boulders.tag = "tail2"
    boulders.limb(
        [
            ((-0.36, -0.54, 0.23), 0.105, 0.102),
            ((-0.24, -0.53, 0.25), 0.082, 0.080),
            ((-0.14, -0.49, 0.28), 0.052, 0.052),
            ((-0.05, -0.42, 0.32), 0.018, 0.018),
        ],
        lambda k, i: "stone_dk" if k == 0 else ("stone_hi" if (k >= 4 or i in (0, 5)) else "stone"),
        segs=6,
        cap_start="stone_dk",
        cap_end="stone_hi",
        smooth_path=True,
    )

    core.finalize(boulders, mat_pal, col, seed=233, jitter=0.032, shade_min=0.66, faceted=True)

    bones = [
        ("Root", None, (-0.33, 0.01, 0.14), (-0.33, 0.01, 0.36)),
        ("Seg2", "Root", (0.38, 0.17, 0.42), (0.56, 0.20, 0.54)),
        ("Seg1", "Seg2", (0.76, 0.37, 1.15), (0.74, 0.42, 1.38)),
        ("Neck", "Seg1", (0.30, 0.21, 1.92), (0.12, 0.04, 2.04)),
        ("Head", "Neck", (0.04, -0.24, 2.01), (0.0, -0.44, 2.34)),
        ("Tail1", "Root", (-0.55, -0.18, 0.20), (-0.48, -0.46, 0.20)),
        ("Tail2", "Tail1", (-0.38, -0.46, 0.24), (-0.08, -0.30, 0.48)),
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
                "Seg2": [((0, 0, 1), 7 * s)],
                "Seg1": [((1, 0, 0), 5 * c), ((0, 0, 1), -9 * s)],
                "Neck": [((1, 0, 0), 5 * s), ((0, 1, 0), 4 * c)],
                "Head": [((1, 0, 0), -7 * c), ((0, 0, 1), 9 * s)],
                "Tail1": [((0, 0, 1), 12 * s)],
                "Tail2": [((0, 0, 1), 16 * c), ((1, 0, 0), 7 * s)],
            },
            (0, 0, 0.015 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Seg2": [((0, 0, 1), 12 * s), ((0, 1, 0), 5 * c)],
                "Seg1": [((0, 0, 1), -12 * s), ((1, 0, 0), 7)],
                "Neck": [((0, 0, 1), 7 * c)],
                "Head": [((0, 0, 1), 9 * s), ((1, 0, 0), -5)],
                "Tail1": [((0, 0, 1), 15 * c)],
                "Tail2": [((0, 0, 1), -18 * s)],
            },
            (0, 0, 0.025 * abs(s)),
        )

    def attack(t):
        if t < 0.30:
            w = math.sin(math.pi * 0.5 * (t / 0.30))
            return (
                {
                    "Seg2": [((1, 0, 0), -12 * w)],
                    "Seg1": [((1, 0, 0), -14 * w)],
                    "Neck": [((1, 0, 0), -12 * w)],
                    "Head": [((1, 0, 0), -10 * w)],
                    "Tail1": [((0, 0, 1), -14 * w)],
                    "Tail2": [((0, 0, 1), -10 * w)],
                },
                (0, 0.08 * w, 0.02 * w),
            )
        u = (t - 0.30) / 0.70
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Seg2": [((1, 0, 0), -12 * blend + 18 * p)],
                "Seg1": [((1, 0, 0), -14 * blend + 26 * p)],
                "Neck": [((1, 0, 0), -12 * blend + 20 * p)],
                "Head": [((1, 0, 0), -10 * blend + 32 * p)],
                "Tail1": [((0, 0, 1), -14 * blend + 22 * p)],
                "Tail2": [((0, 0, 1), -10 * blend + 36 * p)],
            },
            (0, -0.26 * p + 0.08 * blend, 0.04 * p),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Seg2": [((1, 0, 0), -16 * p)],
                "Seg1": [((1, 0, 0), -22 * p)],
                "Neck": [((1, 0, 0), -18 * p)],
                "Head": [((1, 0, 0), -22 * p), ((0, 0, 1), 14 * sh)],
                "Tail1": [((0, 1, 0), -15 * p)],
                "Tail2": [((0, 1, 0), 28 * p)],
            },
            (0, 0.20 * p, 0.04 * p),
        )

    bake_and_finish(
        "onixjoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.9, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=1.56,
        ortho_scale=3.62,
        face_target=head_c,
        face_ortho=0.62,
    )


# ======================================================================================
# 5. PONYTAJOE (#077 Ponyta) — athletic fiery cream pony with sculpted legs, hooves & flame mane/tail
# ======================================================================================
def build_ponytajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "cream": "#fbf3de",
        "cream_sh": "#e3d3b0",
        "ear_pink": "#eb9ca6",
        "hoof": "#282d3a",
        "hoof_hi": "#3b4254",
        "flame_out": "#df3618",
        "flame_mid": "#f7831e",
        "flame_in": "#fde84e",
    }
    tags = ["root", "body", "head", "tail", "mane_a", "mane_b", "tail_flame", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.435, 0.980)
    head_r = (0.152, 0.172, 0.140)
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
        segs=16,
        rings=10,
        rim_width=0.008,
        protrude=0.008,
        mat_kind="body",
    )

    def _sculpted_flame_plume(
        ctrl_pts_rads: list[tuple[tuple[float, float, float], float, float]],
        inner_offset=(0.0, -0.016, 0.012),
        segs_f: int = 8,
        with_inner: bool = True,
        samples: int = 3,
        tip_extend: float = 0.016,
        pinch_amp: float = 0.14,
    ):
        """Sculpt a lush, tapering S-curved flame tongue with crisp faceted blades and golden heart."""
        pts = core.catmull([Vector(p) for p, _, _ in ctrl_pts_rads], samples=samples)
        m = len(pts)
        n_ctrl = len(ctrl_pts_rads)
        rings_f = []
        for idx, p in enumerate(pts):
            u = idx / max(1, m - 1)
            f_idx = u * (n_ctrl - 1)
            i0 = min(n_ctrl - 1, int(f_idx))
            i1 = min(n_ctrl - 1, i0 + 1)
            frac = f_idx - i0
            rx = ctrl_pts_rads[i0][1] * (1.0 - frac) + ctrl_pts_rads[i1][1] * frac
            ry = ctrl_pts_rads[i0][2] * (1.0 - frac) + ctrl_pts_rads[i1][2] * frac
            tan = (pts[min(idx + 1, m - 1)] - pts[max(idx - 1, 0)]).normalized()
            u_ax, v_ax = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
            ring = []
            for s in range(segs_f):
                th = 2.0 * math.pi * s / segs_f
                pinch = 1.0 + pinch_amp * math.cos(2.0 * th)
                ring.append(p + u_ax * (rx * pinch * math.cos(th)) + v_ax * (ry * pinch * math.sin(th)))
            rings_f.append(ring)

        def _fpal(k: int, _i: int) -> str:
            uk = k / max(1, m - 2)
            if uk >= 0.65:
                return "flame_out"
            if uk >= 0.22:
                return "flame_mid"
            return "flame_in" if with_inner else "flame_mid"

        vr = body.loft(rings_f, _fpal, closed=True, cap_start="flame_in")
        tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else Vector((0.0, 1.0, 0.5))
        body.fan(vr[-1], pts[-1] + tan_end * tip_extend, "flame_out")

        if with_inner:
            off_v = Vector(inner_offset)
            in_ctrl = ctrl_pts_rads[:-1] if len(ctrl_pts_rads) >= 4 else ctrl_pts_rads
            in_pts = core.catmull([Vector(p) for p, _, _ in in_ctrl], samples=samples)
            mi = len(in_pts)
            ni_ctrl = len(in_ctrl)
            rings_in = []
            for idx, p in enumerate(in_pts):
                u = idx / max(1, mi - 1)
                f_idx = u * (ni_ctrl - 1)
                i0 = min(ni_ctrl - 1, int(f_idx))
                i1 = min(ni_ctrl - 1, i0 + 1)
                frac = f_idx - i0
                rx = in_ctrl[i0][1] * (1.0 - frac) + in_ctrl[i1][1] * frac
                ry = in_ctrl[i0][2] * (1.0 - frac) + in_ctrl[i1][2] * frac
                p_off = p + off_v * (1.0 - 0.35 * u)
                tan = (in_pts[min(idx + 1, mi - 1)] - in_pts[max(idx - 1, 0)]).normalized()
                u_ax, v_ax = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
                sc = 0.78 * (1.0 - 0.70 * (u ** 1.6))
                rings_in.append(core.axis_ring(p_off, u_ax, v_ax, rx * sc, ry * sc, 6))
            vr_in = body.loft(rings_in, "flame_in", closed=True, cap_start="flame_in")
            tan_in = (in_pts[-1] - in_pts[-2]).normalized() if (in_pts[-1] - in_pts[-2]).length > 1e-5 else Vector((0.0, 1.0, 0.5))
            body.fan(vr_in[-1], in_pts[-1] + off_v * 0.55 + tan_in * (tip_extend * 0.5), "flame_in")

    # Cute rounded cream equine muzzle cleanly below Joe's chin (ZERO face clipping!) & deeply seated pointed ears
    body.tag = "head"
    muzzle_pts = [
        ((0.0, -0.390, 0.902), 0.108, 0.058),
        ((0.0, -0.455, 0.886), 0.092, 0.050),
        ((0.0, -0.515, 0.870), 0.074, 0.041),
        ((0.0, -0.562, 0.858), 0.056, 0.032),
        ((0.0, -0.596, 0.850), 0.036, 0.022),
    ]
    muzzle_rings = []
    for idx, (mp, mrx, mrz) in enumerate(muzzle_pts):
        tan = (Vector(muzzle_pts[min(idx + 1, 4)][0]) - Vector(muzzle_pts[max(idx - 1, 0)][0])).normalized()
        u_ax, v_ax = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
        muzzle_rings.append(core.axis_ring(Vector(mp), u_ax, v_ax, mrx, mrz, 12))
    m_vr = body.loft(
        muzzle_rings,
        lambda k, i: "cream_sh" if (k >= 2 and i in (4, 5, 6, 7)) else "cream",
        closed=True,
        cap_start="cream",
    )
    body.fan(m_vr[-1], Vector((0.0, -0.614, 0.844)), "cream")

    for side in (1, -1):
        # Soft cheeks & cute tiny nostrils on rounded muzzle tip
        body.sphere((0.076 * side, -0.435, 0.918), 0.058, 0.076, 0.056, "cream", segs=10, rings=5)
        body.sphere((0.024 * side, -0.590, 0.856), 0.009, 0.009, 0.007, "cream_sh", segs=6, rings=3)

        # Deeply seated sculpted leaf-shaped pointed cream ears with pink inner concha
        ear_pts = [
            ((0.068 * side, -0.376, 0.995), 0.042, 0.028),
            ((0.098 * side, -0.355, 1.060), 0.048, 0.028),
            ((0.140 * side, -0.322, 1.135), 0.040, 0.022),
            ((0.178 * side, -0.292, 1.210), 0.022, 0.012),
            ((0.202 * side, -0.272, 1.252), 0.006, 0.004),
        ]
        ear_rings = []
        for idx, (ep, erx, ery) in enumerate(ear_pts):
            tan = (Vector(ear_pts[min(idx + 1, 4)][0]) - Vector(ear_pts[max(idx - 1, 0)][0])).normalized()
            u_ax, v_ax = core.ortho_frame(tan, Vector((0.0, -1.0, 0.0)))
            ear_rings.append(core.axis_ring(Vector(ep), u_ax, v_ax, erx, ery, 8))
        e_vr = body.loft(ear_rings, "cream", closed=True, cap_start="cream")
        body.fan(e_vr[-1], Vector((0.210 * side, -0.264, 1.266)), "cream")
        body.cone((0.088 * side, -0.382, 1.025), (0.180 * side, -0.296, 1.210), (0.025, 0.014), "ear_pink", segs=6, r_tip=0.005)

    # Sweeping multi-tongued forehead flame crest solidly seated inside skull
    body.tag = "head"
    _sculpted_flame_plume(
        [
            ((0.0, -0.395, 1.015), 0.064, 0.068),
            ((0.0, -0.375, 1.130), 0.076, 0.082),
            ((0.0, -0.265, 1.235), 0.058, 0.064),
            ((0.0, -0.155, 1.320), 0.028, 0.032),
            ((0.0, -0.125, 1.385), 0.008, 0.009),
        ],
        inner_offset=(0.0, -0.022, 0.010),
        segs_f=8,
        tip_extend=0.018,
    )
    for side in (1, -1):
        _sculpted_flame_plume(
            [
                ((0.032 * side, -0.382, 1.040), 0.046, 0.050),
                ((0.064 * side, -0.300, 1.125), 0.052, 0.056),
                ((0.056 * side, -0.185, 1.195), 0.032, 0.036),
                ((0.034 * side, -0.115, 1.260), 0.008, 0.009),
            ],
            inner_offset=(0.008 * side, -0.012, 0.006),
            segs_f=6,
            with_inner=False,
            tip_extend=0.014,
        )

    # Graceful arched equine neck & compact athletic cream pony barrel
    body.tag = "body"
    body.limb(
        [
            ((0.0, -0.20, 0.52), 0.152, 0.168),
            ((0.0, -0.25, 0.63), 0.132, 0.146),
            ((0.0, -0.31, 0.74), 0.116, 0.128),
            ((0.0, -0.37, 0.84), 0.104, 0.112),
            ((0.0, -0.41, 0.92), 0.096, 0.102),
            ((0.0, -0.43, 0.97), 0.092, 0.098),
        ],
        "cream",
        segs=14,
        cap_start="cream",
        cap_end="cream",
        smooth_path=True,
    )
    # Sculpted chest & compact tapered equine barrel (broad shoulders, tucked belly, rounded croup)
    body.sphere((0.0, -0.22, 0.49), 0.186, 0.182, 0.166, "cream", segs=14, rings=7)
    body.limb(
        [
            ((0.0, -0.22, 0.495), 0.184, 0.168),
            ((0.0, -0.11, 0.485), 0.172, 0.154),
            ((0.0, 0.03, 0.492), 0.164, 0.146),
            ((0.0, 0.16, 0.514), 0.182, 0.160),
            ((0.0, 0.26, 0.526), 0.172, 0.148),
            ((0.0, 0.34, 0.508), 0.126, 0.110),
        ],
        "cream",
        segs=16,
        cap_start="cream",
        cap_end="cream_sh",
        up_hint=Vector((0, 0, 1)),
        smooth_path=True,
    )
    # Sculpted shoulder & haunch muscle pads so legs seat deeply and seamlessly
    for sx, sy, sz, rx, ry, rz in (
        (0.132, -0.19, 0.485, 0.078, 0.098, 0.098),
        (-0.132, -0.19, 0.485, 0.078, 0.098, 0.098),
        (0.136, 0.21, 0.505, 0.082, 0.108, 0.106),
        (-0.136, 0.21, 0.505, 0.082, 0.108, 0.106),
    ):
        body.sphere((sx, sy, sz), rx, ry, rz, "cream", segs=10, rings=5)

    # Seated flame-root ridge embedded along the neck crest & upper spine/withers
    body.tag = "body"
    body.limb(
        [
            ((0.0, -0.37, 0.94), 0.062, 0.068),
            ((0.0, -0.30, 0.81), 0.068, 0.076),
            ((0.0, -0.21, 0.68), 0.072, 0.080),
            ((0.0, -0.09, 0.59), 0.068, 0.074),
            ((0.0, 0.07, 0.58), 0.058, 0.062),
            ((0.0, 0.23, 0.58), 0.050, 0.052),
            ((0.0, 0.32, 0.55), 0.064, 0.068),
        ],
        "flame_mid",
        segs=8,
        cap_start="flame_out",
        cap_end="flame_out",
        smooth_path=True,
    )

    # Rich multi-layered sweeping golden-orange-to-crimson flame mane & back flame crest (all seated in ridge!)
    mane_plumes = [
        ("mane_a", [((0.0, -0.35, 0.94), 0.066, 0.072), ((0.02, -0.23, 1.08), 0.074, 0.082), ((-0.02, -0.07, 1.18), 0.048, 0.054), ((0.01, -0.01, 1.29), 0.010, 0.012)], (0.01, -0.020, 0.012), True),
        ("mane_b", [((0.0, -0.27, 0.82), 0.066, 0.072), ((-0.02, -0.13, 0.96), 0.072, 0.080), ((0.02, 0.03, 1.05), 0.046, 0.052), ((-0.01, 0.09, 1.16), 0.010, 0.012)], (-0.01, -0.018, 0.012), True),
        ("mane_a", [((0.0, -0.18, 0.69), 0.062, 0.068), ((0.02, -0.03, 0.83), 0.068, 0.074), ((-0.01, 0.13, 0.92), 0.042, 0.048), ((0.01, 0.19, 1.02), 0.009, 0.011)], (0.01, -0.018, 0.010), True),
        ("mane_b", [((0.0, -0.07, 0.60), 0.058, 0.064), ((-0.02, 0.08, 0.72), 0.062, 0.068), ((0.02, 0.23, 0.79), 0.036, 0.042), ((0.00, 0.30, 0.88), 0.008, 0.010)], (0.0, -0.016, 0.010), True),
        # Back flame crest cascading cleanly along the withers/spine
        ("mane_a", [((0.0, 0.05, 0.58), 0.052, 0.058), ((0.01, 0.19, 0.68), 0.054, 0.060), ((-0.01, 0.32, 0.74), 0.030, 0.034), ((0.00, 0.38, 0.81), 0.008, 0.009)], (0.0, -0.014, 0.010), True),
        ("mane_b", [((0.0, 0.17, 0.57), 0.046, 0.052), ((0.00, 0.29, 0.66), 0.044, 0.050), ((0.00, 0.40, 0.71), 0.024, 0.028), ((0.00, 0.46, 0.77), 0.007, 0.008)], (0.0, -0.012, 0.008), False),
    ]
    for tag, pts_r, in_off, w_in in mane_plumes:
        body.tag = tag
        _sculpted_flame_plume(pts_r, inner_offset=in_off, segs_f=8, with_inner=w_in, tip_extend=0.026)

    for side, tag in ((1, "mane_a"), (-1, "mane_b")):
        body.tag = tag
        _sculpted_flame_plume(
            [
                ((0.038 * side, -0.27, 0.81), 0.048, 0.054),
                ((0.088 * side, -0.14, 0.91), 0.052, 0.058),
                ((0.072 * side, 0.02, 0.98), 0.030, 0.034),
                ((0.042 * side, 0.09, 1.07), 0.008, 0.010),
            ],
            inner_offset=(0.010 * side, -0.014, 0.010),
            segs_f=6,
            with_inner=False,
            tip_extend=0.020,
        )
        _sculpted_flame_plume(
            [
                ((0.036 * side, -0.14, 0.66), 0.042, 0.046),
                ((0.078 * side, 0.00, 0.74), 0.044, 0.048),
                ((0.062 * side, 0.14, 0.80), 0.024, 0.028),
                ((0.036 * side, 0.21, 0.87), 0.007, 0.008),
            ],
            inner_offset=(0.008 * side, -0.012, 0.008),
            segs_f=6,
            with_inner=False,
            tip_extend=0.018,
        )

    # Billowing sweeping multi-tongued fiery tail solidly seated into croup
    body.tag = "tail"
    _sculpted_flame_plume(
        [
            ((0.0, 0.28, 0.52), 0.078, 0.084),
            ((0.0, 0.44, 0.61), 0.086, 0.094),
            ((0.0, 0.60, 0.70), 0.056, 0.062),
            ((0.0, 0.65, 0.84), 0.012, 0.014),
        ],
        inner_offset=(0.0, -0.020, 0.014),
        segs_f=8,
        with_inner=True,
        tip_extend=0.026,
    )
    body.tag = "tail_flame"
    _sculpted_flame_plume(
        [
            ((0.0, 0.29, 0.53), 0.086, 0.094),
            ((0.01, 0.49, 0.66), 0.102, 0.112),
            ((-0.01, 0.68, 0.81), 0.066, 0.074),
            ((0.01, 0.75, 0.98), 0.026, 0.030),
            ((0.02, 0.72, 1.10), 0.008, 0.010),
        ],
        inner_offset=(0.0, -0.022, 0.016),
        segs_f=8,
        with_inner=True,
        tip_extend=0.020,
    )
    for side in (1, -1):
        _sculpted_flame_plume(
            [
                ((0.028 * side, 0.30, 0.52), 0.068, 0.074),
                ((0.105 * side, 0.50, 0.62), 0.072, 0.080),
                ((0.132 * side, 0.68, 0.74), 0.044, 0.050),
                ((0.092 * side, 0.73, 0.90), 0.010, 0.012),
            ],
            inner_offset=(0.012 * side, -0.018, 0.014),
            segs_f=7,
            with_inner=True,
            tip_extend=0.026,
        )
    _sculpted_flame_plume(
        [
            ((0.0, 0.30, 0.50), 0.064, 0.070),
            ((0.0, 0.52, 0.54), 0.066, 0.074),
            ((0.0, 0.72, 0.61), 0.042, 0.048),
            ((0.0, 0.86, 0.72), 0.010, 0.012),
        ],
        inner_offset=(0.0, -0.016, 0.012),
        segs_f=7,
        with_inner=True,
        tip_extend=0.024,
    )

    # 4 sculpted muscular tapered equine legs, crisp dark hooves, and sleek backward-swept fetlock flames
    for tag, lx, ly in (("leg_fl", 0.145, -0.19), ("leg_fr", -0.145, -0.19), ("leg_bl", 0.150, 0.22), ("leg_br", -0.150, 0.22)):
        body.tag = tag
        is_front = ly < 0.05
        side = 1.0 if lx >= 0.0 else -1.0
        if is_front:
            leg_pts = [
                ((lx * 0.86, ly, 0.49), 0.058, 0.068),
                ((lx * 0.96, ly + 0.025, 0.37), 0.042, 0.050),
                ((lx * 0.98, ly - 0.025, 0.245), 0.030, 0.034),
                ((lx * 0.99, ly + 0.002, 0.115), 0.022, 0.024),
                ((lx * 1.00, ly - 0.022, 0.062), 0.023, 0.026),
            ]
            joint_pt = (lx * 0.98, ly - 0.025, 0.245)
            fetlock_pt = (lx * 0.99, ly + 0.002, 0.115)
            hx, hy = lx * 1.00, ly - 0.022
        else:
            leg_pts = [
                ((lx * 0.86, ly - 0.01, 0.50), 0.068, 0.084),
                ((lx * 0.97, ly - 0.042, 0.37), 0.048, 0.060),
                ((lx * 0.99, ly + 0.065, 0.240), 0.032, 0.038),
                ((lx * 1.00, ly + 0.006, 0.115), 0.022, 0.024),
                ((lx * 1.00, ly - 0.018, 0.062), 0.023, 0.026),
            ]
            joint_pt = (lx * 0.99, ly + 0.065, 0.240)
            fetlock_pt = (lx * 1.00, ly + 0.006, 0.115)
            hx, hy = lx * 1.00, ly - 0.018

        body.limb(leg_pts, "cream", segs=10, cap_start="cream", cap_end="cream_sh", smooth_path=False)
        body.sphere(joint_pt, 0.029, 0.032, 0.028, "cream_sh", segs=8, rings=4)
        body.sphere(fetlock_pt, 0.024, 0.026, 0.024, "cream", segs=8, rings=4)

        # Crisp dark faceted equine hoof resting cleanly at Z=0
        r_bot = core.ellipse_ring(hx, hy - 0.014, 0.000, 0.035, 0.045, 10)
        r_wall = core.ellipse_ring(hx, hy - 0.010, 0.014, 0.035, 0.044, 10)
        r_mid = core.ellipse_ring(hx, hy - 0.004, 0.038, 0.030, 0.037, 10)
        r_top = core.ellipse_ring(hx, hy + 0.003, 0.066, 0.024, 0.028, 10)
        body.loft(
            [r_bot, r_wall, r_mid, r_top],
            lambda k, _i: "hoof_hi" if k == 1 else "hoof",
            closed=True,
            cap_start="hoof",
            cap_end="hoof",
        )

        # Sleek trailing backward-and-upward fetlock flames cleanly seated into back of ankle
        _sculpted_flame_plume(
            [
                (fetlock_pt, 0.024, 0.028),
                ((hx + 0.016 * side, hy + 0.068, 0.155), 0.028, 0.034),
                ((hx + 0.020 * side, hy + 0.118, 0.228), 0.018, 0.022),
                ((hx + 0.010 * side, hy + 0.145, 0.295), 0.005, 0.006),
            ],
            inner_offset=(0.004 * side, -0.008, 0.008),
            segs_f=7,
            with_inner=True,
            tip_extend=0.018,
        )
        _sculpted_flame_plume(
            [
                ((hx, hy + 0.010, 0.088), 0.018, 0.022),
                ((hx + 0.012 * side, hy + 0.055, 0.108), 0.018, 0.022),
                ((hx + 0.014 * side, hy + 0.095, 0.148), 0.008, 0.010),
            ],
            inner_offset=(0.0, -0.005, 0.005),
            segs_f=6,
            with_inner=False,
            tip_extend=0.014,
        )

    core.finalize(body, mat_pal, col, seed=242, jitter=0.022, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.02, 0.40), (0.0, 0.02, 0.54)),
        ("Body", "Root", (0.0, 0.02, 0.50), (0.0, -0.22, 0.56)),
        ("Head", "Body", (0.0, -0.28, 0.70), (0.0, -0.40, 0.98)),
        ("ManeFlameA", "Body", (0.0, -0.16, 0.66), (0.0, -0.16, 0.98)),
        ("ManeFlameB", "Body", (0.0, -0.10, 0.66), (0.0, -0.10, 0.98)),
        ("Tail", "Body", (0.0, 0.30, 0.52), (0.0, 0.52, 0.66)),
        ("TailFlame", "Tail", (0.0, 0.32, 0.50), (0.0, 0.32, 0.86)),
        ("LegFL", "Root", (0.145, -0.19, 0.46), (0.145, -0.19, 0.02)),
        ("LegFR", "Root", (-0.145, -0.19, 0.46), (-0.145, -0.19, 0.02)),
        ("LegBL", "Root", (0.150, 0.22, 0.46), (0.150, 0.22, 0.02)),
        ("LegBR", "Root", (-0.150, 0.22, 0.46), (-0.150, 0.22, 0.02)),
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
