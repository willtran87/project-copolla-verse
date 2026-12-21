"""v23 high-detail low-poly Batch 4 (#081-#103) Copollamon builder overrides.

Reuses shared rig, face, sculpting, material, and GLB export helpers from
`blender.core`, `blender.joe_face`, and `blender.gen1_custom_late` without
modifying any shared files.

Species covered (all 20 Batch 4):
  magnemitejoe, magnetonjoe, farfetchdjoe, doduojoe, dodriojoe,
  seeljoe, dewgongjoe, grimerjoe, mukjoe, shellderjoe,
  cloysterjoe, haunterjoe, drowzeejoe, hypnojoe, krabbyjoe,
  kinglerjoe, voltorbjoe, electrodejoe, exeggcutejoe, exeggutorjoe
"""

from __future__ import annotations

import math
import os
import time

import bpy
from mathutils import Vector

from blender import core  # noqa: E402
from blender.gen1_custom_late import (  # noqa: E402
    _radial_seam_weight_fns,
    _register_fx,
    arched_paw,
    biped_leg,
    catmull_tube,
    cross_screw,
    curved_blade,
    finish_late_creature,
    fluffy_collar,
    horseshoe_magnet,
    mat_slot,
    neck_bridge,
    sculpt_beak_ridge,
    setup_late_creature,
)


# --------------------------------------------------------------------------------------
# Helper: Snappier bivalve animation export for shellderjoe & cloysterjoe
# --------------------------------------------------------------------------------------
def _finish_bivalve_snappy(
    spec: dict,
    col,
    mat_pal: dict,
    body: core.Part,
    bones: list[tuple],
    face_target: tuple[float, float, float],
    clap_axis: tuple[float, float, float] = (0.0, 0.0, 1.0),
) -> None:
    """Export bivalve creature with snappier shell-clap & bob Idle/Walk/Attack/Hit clips.

    Addresses qa-verifier Phase 1 flag that shellderjoe & cloysterjoe had the lowest
    Idle/Walk rotation amplitude (14.1 deg / 20.9 deg) of all 151 Copollamon.
    """
    cid = spec["id"]
    title = spec.get("title", cid.capitalize())
    seed = int(spec.get("seed", sum(ord(c) for c in cid) * 17))
    ax = clap_axis

    core.finalize(body, mat_pal, col, seed=seed + 1, jitter=0.022, shade_min=0.76, smooth_angle=44.0)

    arm = core.build_armature_from_spec(title, bones, col)
    bone_map = {
        "root": "Root",
        "body": "Body",
        "head": "Head",
        "tail": "Tail",
        "arm_l": "Arm.L",
        "arm_r": "Arm.R",
        "leg_l": "Leg.L",
        "leg_r": "Leg.R",
    }
    w_dict = {t: (lambda _co, b=b: {b: 1.0}) for t, b in bone_map.items()}
    core.skin_by_tags(arm, w_dict)

    def _idle(t: float):
        tau = 2.0 * math.pi * t
        s = math.sin(tau)
        c = math.cos(tau)
        s2 = math.sin(2.0 * tau)
        clap = 0.5 - 0.5 * math.cos(2.0 * tau)
        return (
            {
                "Body": [((1, 0, 0), 9.0 * s), ((0, 1, 0), 7.5 * c)],
                "Head": [((1, 0, 0), -7.0 * s2), ((0, 0, 1), 8.0 * s)],
                "Arm.L": [(ax, 18.0 * clap)],
                "Arm.R": [(ax, -18.0 * clap)],
            },
            (0.0, 0.0, 0.042 * (0.5 - 0.5 * c)),
            {},
        )

    def _walk(t: float):
        tau = 2.0 * math.pi * t
        s = math.sin(tau)
        c2 = math.cos(2.0 * tau)
        clap = abs(s)
        return (
            {
                "Body": [((1, 0, 0), 12.0 * c2), ((0, 1, 0), 10.0 * s)],
                "Head": [((1, 0, 0), -9.0 * c2), ((0, 0, 1), 7.0 * s)],
                "Arm.L": [(ax, 20.0 * clap)],
                "Arm.R": [(ax, -20.0 * clap)],
            },
            (0.024 * s, -0.012 * abs(s), 0.044 * clap),
            {},
        )

    def _attack(t: float):
        if t < 0.30:
            wind = core.smooth(0.0, 0.30, t)
            strike, snap = 0.0, 0.0
        elif t < 0.44:
            wind = 1.0 - core.smooth(0.30, 0.44, t)
            strike = core.smooth(0.30, 0.44, t)
            snap = math.sin(core.smooth(0.30, 0.44, t) * math.pi)
        elif t < 0.62:
            wind = 0.0
            strike = 1.0 - 0.14 * core.smooth(0.44, 0.62, t)
            snap = -0.35 * math.sin(core.smooth(0.44, 0.62, t) * math.pi)
        else:
            wind = 0.0
            strike = 0.86 * (1.0 - core.smooth(0.62, 1.0, t))
            snap = 0.0
        return (
            {
                "Body": [((1, 0, 0), -14.0 * wind + 24.0 * strike)],
                "Head": [((1, 0, 0), 12.0 * wind - 20.0 * strike)],
                "Arm.L": [(ax, 30.0 * wind - 22.0 * strike - 9.0 * snap)],
                "Arm.R": [(ax, -30.0 * wind + 22.0 * strike + 9.0 * snap)],
            },
            (0.0, 0.10 * wind - 0.24 * strike, 0.04 * wind + 0.04 * strike),
            {},
        )

    def _hit(t: float):
        if t < 0.16:
            recoil = core.smooth(0.0, 0.16, t)
            wobble = 0.0
        else:
            fd = 1.0 - core.smooth(0.16, 1.0, t)
            recoil = fd
            wobble = math.sin((t - 0.16) / 0.84 * math.pi * 3.0) * fd
        return (
            {
                "Body": [((1, 0, 0), -26.0 * recoil), ((0, 1, 0), 16.0 * wobble)],
                "Head": [((1, 0, 0), 18.0 * recoil), ((0, 0, 1), -12.0 * wobble)],
                "Arm.L": [(ax, 30.0 * recoil + 12.0 * wobble)],
                "Arm.R": [(ax, -30.0 * recoil - 12.0 * wobble)],
            },
            (0.025 * wobble, 0.18 * recoil, 0.04 * recoil),
            {},
        )

    bpy.context.view_layer.update()
    total = sum(len(ob.data.polygons) for ob in core.OBJECTS)
    print(f"[{cid}:v23_b4] {total} tris | {len(arm.data.bones)} bones")

    scene = bpy.context.scene
    scene.render.fps = core.FPS
    clips = []
    for cname, secs, fn in (
        ("Idle", 2.4, _idle),
        ("Walk", 0.85, _walk),
        ("Attack", 0.95, _attack),
        ("Hit", 0.65, _hit),
    ):
        act, frames = core.bake_clip(arm, cname, secs, fn, root_bone="Root")
        clips.append((cname, act, frames))

    core.assign_action(arm, None)
    core.reset_pose(arm)
    scene.frame_set(0)
    core.stash_clips(arm, clips)

    glb_path = os.path.join(core.PUBLIC_MODELS_DIR, "creatures", f"{cid}.glb")
    for attempt in range(4):
        try:
            core.export_model(arm, core.OBJECTS, None, glb_path)
            break
        except (OSError, RuntimeError):
            if attempt == 3:
                raise
            time.sleep(0.15 * (attempt + 1))

    if spec.get("preview"):
        preview_path = os.path.join(core.PREVIEW_DIR, f"{cid}.png")
        for attempt in range(6):
            try:
                if os.path.exists(preview_path):
                    try:
                        os.remove(preview_path)
                    except OSError:
                        pass
                core.render_preview_sheet(
                    preview_path,
                    target_z=float(spec.get("target_z", 0.50)),
                    ortho_scale=float(spec.get("ortho_scale", 1.50)),
                    face_target=face_target,
                    face_ortho=float(spec.get("face_ortho", 0.54)),
                )
                break
            except (OSError, RuntimeError):
                if attempt == 5:
                    raise
                time.sleep(0.35 * (attempt + 1))


# --------------------------------------------------------------------------------------
# Helper: Crisp beveled metallic orb
# --------------------------------------------------------------------------------------
def _steel_orb_v23(body: core.Part, center: tuple[float, float, float], r: float, pal_main: str = "main", pal_dk: str = "steel_dk"):
    cx, cy, cz = center
    segs = 16
    with mat_slot(body, "metal"):
        body.sphere(center, r, r, r, pal_main, segs=segs, rings=10)
        for z_off, rad_mul in ((0.74, 0.70), (-0.74, 0.70)):
            zc = cz + r * z_off
            rc = r * rad_mul
            r_in = rc * 0.89
            rings = [
                core.ellipse_ring(cx, cy, zc - 0.009, r_in, r_in, segs),
                core.ellipse_ring(cx, cy, zc, rc * 1.04, rc * 1.04, segs),
                core.ellipse_ring(cx, cy, zc + 0.009, r_in, r_in, segs),
            ]
            body.loft(rings, pal_dk, closed=True)


# --------------------------------------------------------------------------------------
# 1. magnemitejoe (#081)
# --------------------------------------------------------------------------------------
# --------------------------------------------------------------------------------------
# Shared v46 Brushed-Steel Electric Helpers (magnemitejoe & magnetonjoe ONLY)
# --------------------------------------------------------------------------------------
def _brushed_steel_orb_v46(
    body: core.Part,
    center: tuple[float, float, float],
    r: float,
    segs: int = 26,
    pal_lt: str = "mag_lt",
    pal_mid: str = "mag_mid",
    pal_sh: str = "mag_sh",
):
    """Sculpt a jewel-faceted brushed-steel metallic sphere with crisp machined latitude facets."""
    cx, cy, cz = center
    lat_specs = [
        (-81.0, 1.000, pal_sh),
        (-70.0, 1.000, pal_sh),
        (-58.0, 1.000, pal_sh),
        (-45.0, 1.000, pal_sh),
        (-32.0, 1.000, pal_mid),
        (-19.0, 1.000, pal_mid),
        (-6.0, 1.000, pal_mid),
        (6.0, 1.000, pal_mid),
        (19.0, 1.000, pal_mid),
        (32.0, 1.000, pal_lt),
        (45.0, 1.000, pal_lt),
        (58.0, 1.000, pal_lt),
        (70.0, 1.000, pal_lt),
        (81.0, 1.000, pal_lt),
    ]
    rings = []
    for deg, r_mul, _pk in lat_specs:
        phi = math.radians(deg)
        cp, sp = math.cos(phi), math.sin(phi)
        rr = r * r_mul
        rings.append([
            Vector((
                cx + rr * cp * math.cos(-math.pi / 2 + 2.0 * math.pi * s / segs),
                cy + rr * cp * math.sin(-math.pi / 2 + 2.0 * math.pi * s / segs),
                cz + rr * sp,
            ))
            for s in range(segs)
        ])

    def _orb_pal(k: int, i: int) -> str:
        base_p = lat_specs[k][2]
        # Subtle L/R symmetric brushed-steel panel accents strictly on side/rear meridians
        sd = core.ring_sym_dist(i, segs)
        if base_p == pal_mid and sd >= 5 and k in (5, 7) and sd % 3 == 0:
            return pal_lt if k == 7 else pal_sh
        return base_p

    with mat_slot(body, "metal"):
        vr_orb = body.loft(rings, _orb_pal, closed=True)
        body.fan(vr_orb[0], Vector((cx, cy, cz - r)), pal_sh, closed=True, flip=True)
        body.fan(vr_orb[-1], Vector((cx, cy, cz + r)), pal_lt, closed=True, flip=False)


def _chamfered_face_bezel_v46(
    body: core.Part,
    center: tuple[float, float, float],
    r: float,
    face_scale: tuple[float, float],
    protrude: float,
    bezel_w: float,
    pal_lt: str = "mag_lt",
    pal_mid: str = "mag_mid",
    pal_sh: str = "mag_sh",
    pal_dk: str = "mag_dk",
):
    """Add a crisp 24-seg 3D chamfered brushed-steel bezel framing a flush Joe face (zero face clip)."""
    cx, cy, cz = center
    max_u = min(math.radians(54.0), math.radians(42.0) * face_scale[0])
    max_v = min(math.radians(54.0), math.radians(44.0) * face_scale[1])

    def _surf(u: float, v: float, off: float) -> Vector:
        su, cu = math.sin(u), math.cos(u)
        sv, cv = math.sin(v), math.cos(v)
        px = cx + r * su * cv
        py = cy - r * cu * cv
        pz = cz + r * sv
        n = Vector((su * cv, -cu * cv, sv)).normalized()
        return Vector((px, py, pz)) + n * off

    du = bezel_w / max(0.08, r)
    dv = bezel_w / max(0.08, r)
    n_seg = 24
    thetas = [2.0 * math.pi * i / n_seg for i in range(n_seg)]
    ring_specs = [
        (max_u + du * 0.10, max_v + dv * 0.10, protrude - 0.004, pal_dk),
        (max_u + du * 0.28, max_v + dv * 0.28, protrude + 0.006, pal_lt),
        (max_u + du * 0.68, max_v + dv * 0.68, protrude + 0.005, pal_mid),
        (max_u + du * 1.04, max_v + dv * 1.04, 0.002, pal_sh),
        (max_u + du * 1.12, max_v + dv * 1.12, -0.010, pal_dk),
    ]
    rings = [
        [_surf(ru * math.cos(th), rv * math.sin(th), off) for th in thetas]
        for ru, rv, off, _p in ring_specs
    ]
    with mat_slot(body, "metal"):
        vr = [[body.vert(p) for p in ring] for ring in rings]
        n_r = len(vr)
        for k in range(n_r):
            a = vr[k]
            b = vr[(k + 1) % n_r]
            for i in range(n_seg):
                j = (i + 1) % n_seg
                # Top half catches crisp highlight; lower half cools to mid/shadow
                th_m = 2.0 * math.pi * (i + 0.5) / n_seg
                if k == 0:
                    p_col = pal_lt if math.sin(th_m) > -0.2 else pal_mid
                elif k == 1:
                    p_col = pal_lt if math.sin(th_m) > 0.15 else (pal_mid if math.sin(th_m) > -0.45 else pal_sh)
                elif k == 2:
                    p_col = pal_mid if math.sin(th_m) > -0.25 else pal_sh
                else:
                    p_col = pal_dk
                body.face((a[i], a[j], b[j], b[i]), p_col)


def _phillips_screw_v46(
    body: core.Part,
    p_base: Vector,
    p_top: Vector,
    cap_r: float,
    pal_lt: str = "mag_lt",
    pal_mid: str = "mag_mid",
    pal_sh: str = "mag_sh",
    pal_dk: str = "mag_dk",
):
    """Sculpt a chunky machined steel screw seated in a chamfered collar with a true 3D recessed Phillips '+' slot."""
    axis = p_top - p_base
    ln = axis.length
    d = axis.normalized()
    u, v = core.ortho_frame(d, Vector((0.0, -1.0, 0.0)))
    shaft_r = cap_r * 0.50

    with mat_slot(body, "metal"):
        # Stepped chamfered steel mounting collar deeply rooted inside sphere
        collar_rings = [
            core.axis_ring(p_base - d * 0.025, u, v, shaft_r * 1.72, shaft_r * 1.72, 12),
            core.axis_ring(p_base + d * (ln * 0.14), u, v, shaft_r * 1.66, shaft_r * 1.66, 12),
            core.axis_ring(p_base + d * (ln * 0.22), u, v, shaft_r * 1.38, shaft_r * 1.38, 12),
            core.axis_ring(p_base + d * (ln * 0.25), u, v, shaft_r * 1.04, shaft_r * 1.04, 12),
        ]
        body.loft(
            collar_rings,
            lambda k, _i: pal_dk if k == 2 else pal_mid,
            closed=True,
            cap_start=pal_dk,
            cap_end=pal_dk,
        )

        # Crisp 3-ridge machined threaded shaft
        sh_rings = [
            core.axis_ring(p_base + d * (ln * f), u, v, shaft_r * rm, shaft_r * rm, 12)
            for f, rm in ((0.20, 0.98), (0.32, 1.18), (0.43, 0.92), (0.54, 1.18), (0.65, 0.92), (0.74, 1.04))
        ]
        body.loft(
            sh_rings,
            lambda k, _i: pal_mid if k % 2 == 1 else pal_lt,
            closed=True,
            cap_start=pal_dk,
            cap_end=pal_lt,
        )

        # Solid lower screw-head skirt + inner dark slot floor dome (watertight base for the 4 slotted crown wedges)
        core_rings = [
            core.axis_ring(p_base + d * (ln * 0.70), u, v, cap_r * 0.76, cap_r * 0.76, 16),
            core.axis_ring(p_base + d * (ln * 0.78), u, v, cap_r * 1.02, cap_r * 1.02, 16),
            core.axis_ring(p_base + d * (ln * 0.87), u, v, cap_r * 1.02, cap_r * 1.02, 16),
            core.axis_ring(p_base + d * (ln * 0.93), u, v, cap_r * 0.92, cap_r * 0.92, 16),
        ]
        body.loft(
            core_rings,
            lambda k, _i: pal_dk if k >= 2 else (pal_sh if k == 0 else pal_mid),
            closed=True,
            cap_start=pal_dk,
            cap_end=pal_dk,
        )

        # 4 beveled solid steel quadrant crown wedges forming a crisp recessed '+' Phillips cross-slot
        slot_half = cap_r * 0.145
        outer_r = cap_r * 0.98
        top_r = cap_r * 0.80
        z_bot = ln * 0.84
        z_mid = ln * 0.94
        z_top = ln * 1.00
        # Quadrant signs (+u/+v, -u/+v, -u/-v, +u/-v)
        for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
            # 5-point outer arc from +X axis toward +Y axis inside this quadrant
            r_in_base = slot_half * 1.414
            # Build 4-sided cross-section rings from inner corner (slot_half*sx, slot_half*sy) outward
            # Actually a clean 2D wedge polygon extruded from z_bot -> z_mid -> z_top (beveled inward at top)
            def _quad_poly(r_arc: float, s_off: float, z_h: float) -> list[Vector]:
                c_pt = p_base + d * z_h
                ang_start = math.asin(min(0.95, s_off / max(1e-5, r_arc)))
                ang_end = math.pi * 0.5 - ang_start
                pts_local = [(s_off, s_off)]
                for step in range(4):
                    a = ang_start + (ang_end - ang_start) * step / 3.0
                    pts_local.append((r_arc * math.cos(a), r_arc * math.sin(a)))
                # Ensure consistent CCW winding in (u, v) regardless of quadrant reflection
                vecs = [c_pt + u * (lx * sx) + v * (ly * sy) for lx, ly in pts_local]
                if sx * sy < 0:
                    vecs.reverse()
                return vecs

            w_rings = [
                _quad_poly(outer_r * 0.94, slot_half * 0.95, z_bot),
                _quad_poly(outer_r, slot_half, z_mid),
                _quad_poly(top_r, slot_half * 1.15, z_top),
            ]
            body.loft(
                w_rings,
                lambda k, _i: pal_lt if k >= 1 else pal_mid,
                closed=True,
                cap_start=pal_dk,
                cap_end=pal_lt,
            )


def _beveled_horseshoe_v46(
    body: core.Part,
    anchor: Vector,
    dir_out: Vector,
    up_hint: Vector,
    scale: float,
    pal_lt: str = "mag_lt",
    pal_mid: str = "mag_mid",
    pal_dk: str = "mag_dk",
    pal_red: str = "pole_red",
    pal_red_hi: str = "pole_red_hi",
    pal_blue: str = "pole_blue",
    pal_blue_hi: str = "pole_blue_hi",
    flip_poles: bool = False,
):
    """Sculpt a thick, smoothly arched 8-sided beveled steel horseshoe magnet with vibrant crimson & cobalt poles."""
    d_out = dir_out.normalized()
    # Plane of the horseshoe: X' = d_out, Z' = orthogonal up in horseshoe plane
    z_ax = (up_hint - d_out * up_hint.dot(d_out)).normalized()
    y_ax = z_ax.cross(d_out).normalized()

    r_arc = 0.148 * scale
    arc_c = anchor + d_out * (0.142 * scale)
    prong_len = 0.128 * scale

    # Semicircular U-arch from +90 deg (top) through 180 deg (back at anchor) to +270 deg (bottom), plus straight prongs
    raw_pts: list[Vector] = []
    # Top prong tip -> arch start
    raw_pts.append(arc_c + z_ax * r_arc + d_out * prong_len)
    raw_pts.append(arc_c + z_ax * r_arc + d_out * (prong_len * 0.42))
    # Arch: angle theta from +90 deg to +270 deg (9 stations = 22.5 deg steps for super smooth curve!)
    for k in range(9):
        th = math.radians(90.0 + 180.0 * k / 8.0)
        raw_pts.append(arc_c + d_out * (r_arc * math.cos(th)) + z_ax * (r_arc * math.sin(th)))
    # Bottom arch end -> bottom prong tip
    raw_pts.append(arc_c - z_ax * r_arc + d_out * (prong_len * 0.42))
    raw_pts.append(arc_c - z_ax * r_arc + d_out * prong_len)

    hw = 0.056 * scale
    ht = 0.052 * scale
    ch = 0.56

    def _bar_ring(pos: Vector, tan: Vector, sc: float = 1.0) -> list[Vector]:
        # Keep y_ax consistently aligned along cross-thickness so bevels never twist
        t_n = tan.normalized()
        u = (y_ax - t_n * y_ax.dot(t_n)).normalized()
        v = t_n.cross(u).normalized()
        wu, wv = hw * sc, ht * sc
        cu, cv = wu * ch, wv * ch
        pts_2d = [
            (wu, cv),
            (cu, wv),
            (-cu, wv),
            (-wu, cv),
            (-wu, -cv),
            (-cu, -wv),
            (cu, -wv),
            (wu, -cv),
        ]
        return [pos + u * px + v * py for px, py in pts_2d]

    p_top = pal_blue if flip_poles else pal_red
    p_top_hi = pal_blue_hi if flip_poles else pal_red_hi
    p_bot = pal_red if flip_poles else pal_blue
    p_bot_hi = pal_red_hi if flip_poles else pal_blue_hi

    m = len(raw_pts)
    tans = [(raw_pts[min(k + 1, m - 1)] - raw_pts[max(k - 1, 0)]).normalized() for k in range(m)]

    stations: list[tuple[Vector, Vector, float, str, str]] = []
    # Top pole bevel tip -> seam groove
    stations.append((raw_pts[0] + d_out * (0.008 * scale), tans[0], 0.84, p_top_hi, p_top))
    stations.append((raw_pts[0], tans[0], 1.03, p_top_hi, p_top))
    stations.append((raw_pts[1] + d_out * (0.012 * scale), tans[1], 1.03, p_top_hi, p_top))
    stations.append((raw_pts[1], tans[1], 0.93, pal_dk, pal_dk))
    stations.append((raw_pts[1] - d_out * (0.012 * scale), tans[1], 0.93, pal_dk, pal_dk))
    stations.append((raw_pts[1] - d_out * (0.020 * scale), tans[1], 1.00, pal_lt, pal_mid))
    # Smooth brushed-steel arch
    for k in range(2, m - 2):
        c_hi = pal_lt if k in (2, 3, m - 4, m - 3) else pal_mid
        stations.append((raw_pts[k], tans[k], 1.00, c_hi, pal_mid))
    # Bottom seam groove -> bottom pole bevel tip
    stations.append((raw_pts[-2] - d_out * (0.020 * scale), tans[-2], 1.00, pal_lt, pal_mid))
    stations.append((raw_pts[-2] - d_out * (0.012 * scale), tans[-2], 0.93, pal_dk, pal_dk))
    stations.append((raw_pts[-2], tans[-2], 0.93, pal_dk, pal_dk))
    stations.append((raw_pts[-2] + d_out * (0.012 * scale), tans[-2], 1.03, p_bot_hi, p_bot))
    stations.append((raw_pts[-1], tans[-1], 1.03, p_bot_hi, p_bot))
    stations.append((raw_pts[-1] + d_out * (0.008 * scale), tans[-1], 0.84, p_bot_hi, p_bot))

    rings = [_bar_ring(pos, tan, sc) for pos, tan, sc, _hi, _base in stations]
    with mat_slot(body, "metal"):
        body.loft(
            rings,
            lambda k, idx: stations[k][3] if idx in (0, 1, 2, 6, 7) else stations[k][4],
            closed=True,
            cap_start=p_top,
            cap_end=p_bot,
        )


# --------------------------------------------------------------------------------------
# 1. magnemitejoe (#081)
# --------------------------------------------------------------------------------------
def build_magnemite_v23(spec: dict):
    c = (0.0, -0.02, 0.50)
    r = 0.278
    fs = (0.68, 0.68)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "mag_dk": "#3e5268",
            "mag_lt": "#e4effa",
            "mag_mid": "#b9cfe3",
            "mag_sh": "#94aec7",
            "pole_red": "#eb323e",
            "pole_red_hi": "#ff525e",
            "pole_blue": "#296de8",
            "pole_blue_hi": "#4b8cff",
        },
        face_mode="flush",
        flush_c=c,
        flush_r=(r, r, r),
        flush_scale=fs,
        flush_tag="body",
        flush_rim="mag_dk",
        flush_rim_width=0.008,
        flush_protrude=0.014,
    )
    body.tag = "body"
    cx, cy, cz = c

    # Razor-crisp brushed-steel faceted sphere + chamfered metallic bezel around Joe's face
    _brushed_steel_orb_v46(body, c, r, segs=26)
    _chamfered_face_bezel_v46(body, c, r, fs, protrude=0.014, bezel_w=0.028)

    # Subtle machined rear panel inspection bolts for added low-poly detail on back hemisphere
    with mat_slot(body, "metal"):
        for rx_m, ry_m, rz_m in (
            (0.140, 0.175, 0.110),
            (-0.140, 0.175, 0.110),
            (0.140, 0.175, -0.110),
            (-0.140, 0.175, -0.110),
        ):
            body.sphere(Vector((cx + rx_m, cy + ry_m, cz + rz_m)), 0.026, 0.026, 0.026, "mag_sh", segs=10, rings=5)

    # Detailed slotted Phillips head top screw + twin lower cheek screws seated in chamfered collars
    _phillips_screw_v46(
        body,
        Vector((cx, cy, cz + r * 0.80)),
        Vector((cx, cy, cz + r + 0.132)),
        0.112,
    )
    for sx_s in (-1, 1):
        dir_screw = Vector((0.64 * sx_s, -0.54, -0.54)).normalized()
        p_in = Vector((cx, cy, cz)) + dir_screw * (r * 0.78)
        p_tip = Vector((cx, cy, cz)) + dir_screw * (r + 0.095)
        _phillips_screw_v46(body, p_in, p_tip, 0.072)

    # Thicker sculpted beveled horseshoe magnets mounted via sturdy steel collars
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        d_out = Vector((float(side), 0.0, 0.0))
        sock_c = Vector((cx + (r + 0.012) * side, cy, cz + 0.008))

        # Orb-side sturdy stepped brushed-steel socket collar deeply rooted in orb
        body.tag = "body"
        with mat_slot(body, "metal"):
            c_rings = [
                core.axis_ring(Vector((cx + (r - 0.036) * side, cy, cz + 0.008)), Vector((0, 1, 0)), Vector((0, 0, 1)), 0.096, 0.096, 16),
                core.axis_ring(Vector((cx + (r - 0.010) * side, cy, cz + 0.008)), Vector((0, 1, 0)), Vector((0, 0, 1)), 0.096, 0.096, 16),
                core.axis_ring(Vector((cx + (r + 0.002) * side, cy, cz + 0.008)), Vector((0, 1, 0)), Vector((0, 0, 1)), 0.088, 0.088, 16),
                core.axis_ring(Vector((cx + (r + 0.014) * side, cy, cz + 0.008)), Vector((0, 1, 0)), Vector((0, 0, 1)), 0.072, 0.072, 16),
            ]
            body.loft(c_rings, lambda k, _i: "mag_lt" if k in (1, 2) else "mag_mid", closed=True, cap_start="mag_dk", cap_end="mag_dk")

        # Articulated steel ball knuckle + yoke stem + thick beveled horseshoe magnet
        body.tag = tag
        with mat_slot(body, "metal"):
            body.sphere(sock_c, 0.064, 0.066, 0.066, "mag_dk", segs=12, rings=8)
            stem_a = sock_c - d_out * 0.018
            stem_b = sock_c + d_out * 0.088
            body.limb(
                [(stem_a, 0.052, 0.052), (stem_b, 0.048, 0.048)],
                "mag_mid",
                segs=12,
                cap_start="mag_dk",
                cap_end="mag_mid",
            )
            anchor = sock_c + d_out * 0.076
            _beveled_horseshoe_v46(body, anchor, d_out, Vector((0.0, 0.0, 1.0)), scale=1.0)

    bones = [
        ("Root", None, (0.0, -0.02, 0.14), (0.0, -0.02, cz)),
        ("Body", "Root", (0.0, -0.02, cz), (0.0, -0.02, cz + 0.28)),
        ("Head", "Body", (0.0, -0.05, cz), (0.0, -0.05, cz + 0.22)),
        ("Tail", "Body", (0.0, 0.18, cz), (0.0, 0.36, cz)),
        ("Arm.L", "Body", (cx + r + 0.012, cy, cz + 0.008), (cx + r + 0.32, cy, cz + 0.03)),
        ("Arm.R", "Body", (cx - r - 0.012, cy, cz + 0.008), (cx - r - 0.32, cy, cz + 0.03)),
        ("Leg.L", "Root", (0.14, 0.0, 0.22), (0.14, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.22), (-0.14, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=c)


# --------------------------------------------------------------------------------------
# 2. magnetonjoe (#082)
# --------------------------------------------------------------------------------------
def build_magneton_v23(spec: dict):
    from mathutils import Matrix

    c_top = (0.0, -0.03, 0.888)
    c_l = (0.218, -0.02, 0.512)
    c_r = (-0.218, -0.02, 0.512)
    r_top = 0.214
    r_sub = 0.194
    fs = (0.74, 0.74)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "mag_dk": "#3e5268",
            "mag_lt": "#e4effa",
            "mag_mid": "#b9cfe3",
            "mag_sh": "#94aec7",
            "pole_red": "#eb323e",
            "pole_red_hi": "#ff525e",
            "pole_blue": "#296de8",
            "pole_blue_hi": "#4b8cff",
        },
        face_mode="flush",
        flush_c=c_top,
        flush_r=(r_top, r_top, r_top),
        flush_scale=fs,
        flush_tag="body",
        flush_rim="mag_dk",
        flush_rim_width=0.008,
        flush_protrude=0.015,
        extra_flush_heads=[
            ("leg_l", c_l, (r_sub, r_sub, r_sub), fs, "mag_dk", 0.014),
            ("leg_r", c_r, (r_sub, r_sub, r_sub), fs, "mag_dk", 0.014),
        ],
    )

    def _weld_collar_v46(pa: tuple[float, float, float], pb: tuple[float, float, float], r_shaft: float):
        va, vb = Vector(pa), Vector(pb)
        d = (vb - va).normalized()
        u, v = core.ortho_frame(d, Vector((0.0, -1.0, 0.0)))
        mid = (va + vb) * 0.5
        rings = [
            core.axis_ring(va, u, v, r_shaft * 0.84, r_shaft * 0.84, 14),
            core.axis_ring(mid - d * 0.056, u, v, r_shaft * 1.00, r_shaft * 1.00, 14),
            core.axis_ring(mid - d * 0.036, u, v, r_shaft * 1.30, r_shaft * 1.30, 14),
            core.axis_ring(mid - d * 0.012, u, v, r_shaft * 1.38, r_shaft * 1.38, 14),
            core.axis_ring(mid, u, v, r_shaft * 1.18, r_shaft * 1.18, 14),
            core.axis_ring(mid + d * 0.012, u, v, r_shaft * 1.38, r_shaft * 1.38, 14),
            core.axis_ring(mid + d * 0.036, u, v, r_shaft * 1.30, r_shaft * 1.30, 14),
            core.axis_ring(mid + d * 0.056, u, v, r_shaft * 1.00, r_shaft * 1.00, 14),
            core.axis_ring(vb, u, v, r_shaft * 0.84, r_shaft * 0.84, 14),
        ]
        body.loft(
            rings,
            lambda k, _i: "mag_dk" if k == 4 else ("mag_lt" if k in (2, 5) else ("mag_sh" if k in (0, 7) else "mag_mid")),
            closed=True,
            cap_start="mag_dk",
            cap_end="mag_dk",
        )

    def _magneton_horseshoe_v46(
        sphere_c: tuple[float, float, float],
        sphere_r: float,
        side: int,
        mag_tag: str,
        socket_tag: str,
        tilt_xz_deg: float,
        scale: float,
        z_local_off: float = 0.0,
        flip_poles: bool = False,
    ):
        rot = Matrix.Rotation(math.radians(-tilt_xz_deg * side), 4, "Y")
        c0 = Vector(sphere_c) + Vector((0.0, 0.0, z_local_off))
        dir_out = (rot @ Vector((float(side), 0.0, 0.0))).normalized()
        up_vec = (rot @ Vector((0.0, 0.0, 1.0))).normalized()
        sock_c = c0 + dir_out * (sphere_r + 0.008 * scale)

        body.tag = socket_tag
        with mat_slot(body, "metal"):
            u_s, v_s = core.ortho_frame(dir_out, Vector((0.0, -1.0, 0.0)))
            c_rings = [
                core.axis_ring(c0 + dir_out * (sphere_r - 0.032), u_s, v_s, 0.078 * scale, 0.078 * scale, 12),
                core.axis_ring(c0 + dir_out * (sphere_r - 0.002), u_s, v_s, 0.076 * scale, 0.076 * scale, 12),
                core.axis_ring(sock_c, u_s, v_s, 0.062 * scale, 0.062 * scale, 12),
            ]
            body.loft(c_rings, lambda k, _i: "mag_lt" if k == 1 else "mag_mid", closed=True, cap_start="mag_dk", cap_end="mag_dk")

        body.tag = mag_tag
        with mat_slot(body, "metal"):
            body.sphere(sock_c, 0.052 * scale, 0.054 * scale, 0.054 * scale, "mag_dk", segs=10, rings=6)
            stem_a = sock_c - dir_out * (0.016 * scale)
            stem_b = sock_c + dir_out * (0.074 * scale)
            body.limb([(stem_a, 0.044 * scale, 0.044 * scale), (stem_b, 0.040 * scale, 0.040 * scale)], "mag_mid", segs=10)
            anchor = sock_c + dir_out * (0.064 * scale)
            _beveled_horseshoe_v46(body, anchor, dir_out, up_vec, scale=scale, flip_poles=flip_poles)

    # Top brushed-steel orb + chamfered bezel + 3 solid weld-collars + top Phillips screw
    body.tag = "body"
    _brushed_steel_orb_v46(body, c_top, r_top, segs=22)
    _chamfered_face_bezel_v46(body, c_top, r_top, fs, protrude=0.015, bezel_w=0.024)
    with mat_slot(body, "metal"):
        _weld_collar_v46(c_top, c_l, 0.076)
        _weld_collar_v46(c_top, c_r, 0.076)
        _weld_collar_v46(c_l, c_r, 0.074)
    _phillips_screw_v46(
        body,
        Vector((c_top[0], c_top[1], c_top[2] + r_top * 0.80)),
        Vector((c_top[0], c_top[1], c_top[2] + r_top + 0.106)),
        0.088,
    )

    # Lower 2 orbs + chamfered bezels + Phillips screws + 4 radial magnets
    for tag, ctr, side_s in (("leg_l", c_l, 1), ("leg_r", c_r, -1)):
        body.tag = tag
        _brushed_steel_orb_v46(body, ctr, r_sub, segs=20)
        _chamfered_face_bezel_v46(body, ctr, r_sub, fs, protrude=0.014, bezel_w=0.022)
        dir_screw = Vector((0.60 * side_s, -0.52, -0.60)).normalized()
        p_in = Vector(ctr) + dir_screw * (r_sub * 0.78)
        p_tip = Vector(ctr) + dir_screw * (r_sub + 0.076)
        _phillips_screw_v46(body, p_in, p_tip, 0.062)
        _magneton_horseshoe_v46(ctr, r_sub, side_s, tag, tag, tilt_xz_deg=-10.0, scale=0.84, z_local_off=0.0)
        _magneton_horseshoe_v46(ctr, r_sub, side_s, tag, tag, tilt_xz_deg=-70.0, scale=0.80, z_local_off=0.0)

    # Top orb's 2 radial upward-angled magnets
    for tag, side_s in (("arm_l", 1), ("arm_r", -1)):
        _magneton_horseshoe_v46(c_top, r_top, side_s, tag, "body", tilt_xz_deg=26.0, scale=0.88, z_local_off=0.018)

    bones = [
        ("Root", None, (0.0, -0.02, 0.30), (0.0, -0.02, 0.60)),
        ("Body", "Root", (0.0, -0.02, 0.60), c_top),
        ("Head", "Body", c_top, (0.0, -0.03, c_top[2] + 0.22)),
        ("Tail", "Body", (0.0, 0.16, 0.64), (0.0, 0.34, 0.64)),
        ("Arm.L", "Body", (r_top, -0.03, c_top[2]), (r_top + 0.22, -0.03, c_top[2] + 0.10)),
        ("Arm.R", "Body", (-r_top, -0.03, c_top[2]), (-r_top - 0.22, -0.03, c_top[2] + 0.10)),
        ("Leg.L", "Body", c_l, (c_l[0], c_l[1], c_l[2] + 0.18)),
        ("Leg.R", "Body", c_r, (c_r[0], c_r[1], c_r[2] + 0.18)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=(0.0, -0.06, 0.68))


# --------------------------------------------------------------------------------------
# 3. farfetchdjoe (#083)
# --------------------------------------------------------------------------------------
def _sculpt_plume_paddle(
    part: core.Part,
    pts_ctrl: list[tuple[float, float, float]],
    widths: list[float],
    thicks: list[float],
    pal_fn,
    pal_edge: str | None = None,
    up_hint: Vector = Vector((0.0, 0.0, 1.0)),
    samples: int = 3,
    tip_round: bool = True,
):
    """Sculpt a plush, watertight, faceted feather/leaf/plume paddle with central ridge."""
    pts = core.catmull([Vector(p) for p in pts_ctrl], samples=samples)
    m = len(pts)
    w_s = core.catmull([Vector((w, t, 0.0)) for w, t in zip(widths, thicks)], samples=samples)
    rings = []
    prev_u = None
    for i, (p, wt) in enumerate(zip(pts, w_s)):
        tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
        if tan.length < 1e-6:
            tan = Vector((0.0, 0.0, 1.0))
        else:
            tan.normalize()
        if prev_u is None:
            u, v = core.ortho_frame(tan, up_hint)
        else:
            u = prev_u - tan * prev_u.dot(tan)
            if u.length < 1e-4:
                u, v = core.ortho_frame(tan, up_hint)
            else:
                u.normalize()
                v = tan.cross(u).normalized()
        prev_u = u
        hw = max(0.004, wt.x * 0.5)
        ht = max(0.003, wt.y * 0.5)
        # 8-vertex plush diamond-oval cross-section for crisp faceted ridge
        rings.append([
            p + u * hw,
            p + u * (hw * 0.55) + v * (ht * 0.72),
            p + v * ht,
            p - u * (hw * 0.55) + v * (ht * 0.72),
            p - u * hw,
            p - u * (hw * 0.55) - v * (ht * 0.56),
            p - v * (ht * 0.80),
            p + u * (hw * 0.55) - v * (ht * 0.56),
        ])

    def _p(k: int, idx: int) -> str:
        if callable(pal_fn):
            return pal_fn(k, idx, m)
        if pal_edge and idx in (0, 4, 5, 6, 7):
            return pal_edge
        return pal_fn

    vr = part.loft(rings, _p, closed=True, cap_start=_p(0, 6))
    tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else Vector((0, 0, 1))
    tip_ext = max(0.004, widths[-1] * (0.14 if tip_round else 0.08))
    part.fan(vr[-1], pts[-1] + tan_end * tip_ext, _p(m - 1, 2))


def build_farfetchd_v23(spec: dict):
    head_c = (0.0, -0.068, 0.675)
    head_r = (0.174, 0.164, 0.152)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "belly_cream": "#f6edd8",
            "belly_sh": "#dfd2b7",
            "vmark_dk": "#181414",
            "bill_gold": "#f6aa1c",
            "bill_hi": "#ffc845",
            "bill_dk": "#c87810",
            "bill_seam": "#7a4408",
            "foot_orange": "#f08e18",
            "foot_dk": "#c46b0c",
            "leek_bulb": "#f7faf2",
            "leek_bulb_sh": "#dce3d1",
            "leek_stalk": "#cce69c",
            "leek_emerald": "#3f9e22",
            "leek_leaf_hi": "#6ac438",
            "leek_leaf_dk": "#2c7316",
            "main": "#8f5d38",
            "dark": "#52321b",
            "plumage_hi": "#aa7248",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.74, 0.70),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    hx, hy, hz = head_c
    rx, ry, rz = head_r
    body.tag = "head"

    # Bold dark-brown/black V-shaped brow chevron inlaid flush on head surface above Joe's face
    def _head_pt(x_off: float, z_norm: float, r_scale: float = 1.0) -> Vector:
        z_off = z_norm * rz
        rem = max(0.04, 1.0 - (x_off / rx) ** 2 - (z_off / rz) ** 2)
        y_off = -ry * math.sqrt(rem)
        return Vector((hx + x_off * r_scale, hy + y_off * r_scale, hz + z_off * r_scale))

    with mat_slot(body, "matte"):
        for side_v in (1.0, -1.0):
            arm_rings = []
            for frac, x_span, z_n, w_arm in (
                (0.00, 0.000, 0.56, 0.017),
                (0.35, 0.030, 0.66, 0.016),
                (0.70, 0.060, 0.76, 0.013),
                (1.00, 0.086, 0.85, 0.006),
            ):
                p_in = _head_pt(side_v * x_span, z_n, 0.91)
                p_out = _head_pt(side_v * x_span, z_n, 1.032)
                p_up = _head_pt(side_v * x_span, min(0.95, z_n + w_arm / rz), 1.005)
                p_dn = _head_pt(side_v * x_span, max(0.46, z_n - w_arm / rz), 1.005)
                arm_rings.append([p_out, p_up, p_in, p_dn])
            body.loft(arm_rings, "vmark_dk", closed=True, cap_start="vmark_dk", cap_end="vmark_dk")
        # Faceted central V-apex jewel knot seated cleanly on forehead
        body.sphere(_head_pt(0.0, 0.555, 0.985), 0.019, 0.015, 0.017, "vmark_dk", segs=8, rings=4)

        # Proud 3-feather swept-back crest deeply seated in the crown
        body.sphere((hx, hy + 0.016, hz + rz * 0.88), 0.046, 0.046, 0.036, "main", segs=8, rings=5)
        for dx, tilt_y, h_c, w_b, w_m in (
            (0.0, 0.165, 0.232, 0.066, 0.078),
            (0.082, 0.195, 0.172, 0.054, 0.064),
            (-0.082, 0.195, 0.172, 0.054, 0.064),
        ):
            _sculpt_plume_paddle(
                body,
                [
                    (dx * 0.20, hy + 0.018, hz + rz * 0.56),
                    (dx * 0.74, hy + tilt_y * 0.46, hz + rz * 0.76 + h_c * 0.52),
                    (dx * 1.14, hy + tilt_y, hz + rz * 0.76 + h_c),
                ],
                [w_b, w_m, w_b * 0.28],
                [0.034, 0.028, 0.012],
                lambda _k, idx, _m: "plumage_hi" if idx in (1, 2, 3) else "main",
                up_hint=Vector((0.0, -0.82, 0.57)),
                samples=2,
                tip_round=True,
            )

    # Classic broad spoon-flared golden-orange duck bill seated solidly beneath Joe's face (ZERO side-view gap!)
    with mat_slot(body, "gloss"):
        bill_rings = [
            core.axis_ring(Vector((hx, hy - ry * 0.26, hz - rz * 0.68)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.088, 0.040, 14),
            core.axis_ring(Vector((hx, hy - ry * 0.72, hz - rz * 0.72)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.094, 0.032, 14),
            core.axis_ring(Vector((hx, hy - ry * 1.24, hz - rz * 0.76)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.096, 0.024, 14),
            core.axis_ring(Vector((hx, hy - ry * 1.68, hz - rz * 0.76)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.076, 0.016, 14),
            core.axis_ring(Vector((hx, hy - ry * 1.90, hz - rz * 0.71)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.036, 0.008, 14),
        ]
        # Sculpted dorsal culmen ridge + gentle upturned duck-bill tip
        for k_b, r_b in enumerate(bill_rings):
            if k_b in (1, 2):
                r_b[3].z += 0.008
                r_b[4].z += 0.006
                r_b[2].z += 0.006
        body.loft(
            bill_rings,
            lambda k, i: "bill_hi" if (i in (2, 3, 4) and k <= 2) else ("bill_dk" if i in (8, 9, 10, 11, 12) else "bill_gold"),
            closed=True,
            cap_start="bill_dk",
            cap_end="bill_gold",
        )
        # Subtle dark mouth-parting shadow & tucked lower mandible
        lower_rings = [
            core.axis_ring(Vector((hx, hy - ry * 0.26, hz - rz * 0.79)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.072, 0.021, 12),
            core.axis_ring(Vector((hx, hy - ry * 0.96, hz - rz * 0.84)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.068, 0.016, 12),
            core.axis_ring(Vector((hx, hy - ry * 1.56, hz - rz * 0.81)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.038, 0.008, 12),
        ]
        body.loft(
            lower_rings,
            lambda _k, i: "bill_seam" if i in (2, 3, 4) else "bill_dk",
            closed=True,
            cap_start="bill_dk",
            cap_end="bill_dk",
        )

    # Plump, proud warm-brown wild-duck torso with strictly symmetric snowy-cream belly & proud duck rump
    body.tag = "body"
    hip_z, top_z = 0.20, 0.585
    segs = 24
    duck_sec = core.Sec(
        [
            (0.165, 0.072, 0.175, 0.162, 0.195),
            (0.215, 0.042, 0.252, 0.236, 0.268),
            (0.285, 0.012, 0.288, 0.270, 0.286),
            (0.365, -0.014, 0.276, 0.262, 0.262),
            (0.445, -0.036, 0.236, 0.222, 0.224),
            (0.515, -0.054, 0.186, 0.174, 0.178),
            (top_z, -0.068, 0.152, 0.144, 0.148),
        ],
        pf=0.92,
        pb=1.0,
    )
    z_rings = [0.165, 0.202, 0.248, 0.300, 0.355, 0.410, 0.465, 0.520, top_z]
    # Cream belly rises cleanly from underbelly up to mid-chest (strictly symmetric!)
    front_sets = {
        0: core.ring_front_set(segs, 4),
        1: core.ring_front_set(segs, 5),
        2: core.ring_front_set(segs, 5),
        3: core.ring_front_set(segs, 4),
        4: core.ring_front_set(segs, 3),
        5: core.ring_front_set(segs, 2),
    }

    def _duck_torso_pal(k: int, i: int) -> str:
        if i in front_sets.get(k, set()):
            return "belly_sh" if k == 0 else "belly_cream"
        if k in (2, 3) and core.ring_sym_dist(i, segs) in (7, 9):
            return "plumage_hi"
        return "main"

    body.loft(
        [duck_sec.ring(z, segs) for z in z_rings],
        _duck_torso_pal,
        closed=True,
        cap_start="belly_sh",
        cap_end="main",
    )
    # Smooth feathered duck neck/shoulder collar bridging seamlessly into the head base
    neck_bridge(
        body,
        (0.0, -0.068, top_z - 0.03),
        0.152,
        0.142,
        head_c,
        (1, 1, 1),
        "main",
        pal_front="main",
        head_r=head_r,
        segs=14,
    )

    # Expressive brown feathered wings: right wing jaunty swept-back flight feathers, left wing gripping leek
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.232 * side, -0.02, 0.465))
        if side == 1:
            el = Vector((0.292, -0.090, 0.405))
            wr = Vector((0.268, -0.175, 0.370))
        else:
            el = Vector((-0.318, -0.038, 0.405))
            wr = Vector((-0.285, -0.115, 0.338))
        body.sphere(sh, 0.068, 0.064, 0.058, "main", segs=10, rings=6)
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.060, 0.048), (0.054, 0.042), (0.046, 0.036)],
            segs=10,
            samples=3,
            pal_fn=lambda k, i: "plumage_hi" if i in (1, 2, 3) else "main",
            cap_start="main",
            cap_end="main",
        )
        # 5 lush overlapping chestnut flight feathers sweeping smoothly backward along the wing
        feather_specs = (
            (0.24, 0.115, 0.028, 0.135, 0.066),
            (0.42, 0.130, 0.008, 0.150, 0.072),
            (0.60, 0.125, -0.012, 0.142, 0.068),
            (0.78, 0.108, -0.032, 0.122, 0.058),
            (0.94, 0.088, -0.048, 0.098, 0.048),
        )
        for u_pos, f_len, f_dz, f_dy, f_w in feather_specs:
            if u_pos < 0.5:
                s_t = u_pos * 2.0
                p_root = sh * (1.0 - s_t) + el * s_t
            else:
                s_t = (u_pos - 0.5) * 2.0
                p_root = el * (1.0 - s_t) + wr * s_t
            _sculpt_plume_paddle(
                body,
                [
                    p_root,
                    p_root + Vector((0.024 * side, f_dy * 0.55, f_dz * 0.55 - 0.012)),
                    p_root + Vector((f_len * 0.24 * side, f_dy, f_dz - 0.026)),
                ],
                [f_w * 0.88, f_w, f_w * 0.44],
                [0.026, 0.022, 0.011],
                lambda _k, idx, _m: "plumage_hi" if idx in (1, 2, 3) else ("dark" if idx == 6 else "main"),
                up_hint=Vector((0.0, 0.88, 0.48)),
                samples=2,
                tip_round=True,
            )

    # Iconic lush green-and-white spring-onion leek held at a heroic samurai diagonal inside arm_l wing
    body.tag = "arm_l"
    stalk_b = Vector((0.205, -0.182, 0.122))
    stalk_m = Vector((0.285, -0.202, 0.378))
    stalk_t = Vector((0.398, -0.212, 0.642))

    # Sculpted feathered wing-finger pinions clasping cleanly across the front of the leek stalk
    grip_c = stalk_m * 0.97 + Vector((0.0, 0.0, -0.004))
    for gz_off, gw, g_pitch in ((0.030, 0.032, 0.016), (0.0, 0.036, 0.0), (-0.030, 0.030, -0.016)):
        _sculpt_plume_paddle(
            body,
            [
                grip_c + Vector((-0.024, 0.034, gz_off + 0.006)),
                grip_c + Vector((0.044, 0.004, gz_off + 0.002)),
                grip_c + Vector((0.026, -0.056, gz_off - 0.008 + g_pitch)),
            ],
            [gw * 1.15, gw * 1.25, gw * 0.55],
            [0.024, 0.022, 0.012],
            lambda _k, idx, _m: "plumage_hi" if idx in (1, 2, 3) else "main",
            up_hint=Vector((0.45, -0.85, 0.25)),
            samples=2,
            tip_round=True,
        )

    # Crisp pearly-white leek bulb base -> celadon sheath -> emerald upper stalk
    bulb_secs = [
        (0.090, 0.026),
        (0.114, 0.056),
        (0.150, 0.064),
        (0.198, 0.054),
        (0.252, 0.046),
    ]
    bulb_rings = []
    bulb_segs = 14
    for bz, br in bulb_secs:
        t_z = (bz - 0.090) / (0.252 - 0.090)
        cx_b = stalk_b.x * (1.0 - t_z * 0.34) + stalk_m.x * (t_z * 0.34)
        cy_b = stalk_b.y * (1.0 - t_z * 0.34) + stalk_m.y * (t_z * 0.34)
        ring = []
        for i in range(bulb_segs):
            ang = 2.0 * math.pi * i / bulb_segs
            r_mod = br * (1.0 + 0.04 * math.cos(7.0 * ang))
            ring.append(Vector((cx_b + r_mod * math.cos(ang), cy_b + r_mod * math.sin(ang), bz)))
        bulb_rings.append(ring)
    body.loft(
        bulb_rings,
        lambda k, _i: "leek_bulb_sh" if k == 0 else "leek_bulb",
        closed=True,
        cap_start="leek_bulb_sh",
        cap_end="leek_bulb",
    )

    catmull_tube(
        body,
        [stalk_b + Vector((0.020, -0.006, 0.096)), stalk_m, stalk_t],
        [(0.047, 0.047), (0.045, 0.045), (0.043, 0.043)],
        segs=12,
        samples=4,
        pal_fn=lambda k, _i: "leek_bulb" if k <= 3 else ("leek_stalk" if k <= 5 else "leek_emerald"),
        cap_start="leek_bulb",
        cap_end="leek_emerald",
    )
    # 3 lush layered spring-onion leaf blades fanning gracefully upward & outward (ZERO face/head clipping!)
    with mat_slot(body, "matte"):
        for dx_l, dy_l, dz_l, w_l, curl_y, uh in (
            (-0.045, -0.030, 0.25, 0.092, -0.055, Vector((0.35, 0.85, 0.38))),
            (0.055, -0.010, 0.31, 0.106, -0.040, Vector((0.0, 0.88, 0.45))),
            (0.148, -0.035, 0.24, 0.090, -0.055, Vector((-0.35, 0.85, 0.38))),
        ):
            _sculpt_plume_paddle(
                body,
                [
                    stalk_t - Vector((0, 0, 0.052)),
                    stalk_t + Vector((dx_l * 0.56, dy_l * 0.40, dz_l * 0.54)),
                    stalk_t + Vector((dx_l, dy_l + curl_y, dz_l)),
                ],
                [w_l * 0.78, w_l, w_l * 0.48],
                [0.036, 0.030, 0.016],
                lambda _k, idx, _m: "leek_leaf_hi" if idx in (1, 2, 3) else ("leek_leaf_dk" if idx == 6 else "leek_emerald"),
                up_hint=uh.normalized(),
                samples=2,
                tip_round=True,
            )

    # Sturdy orange webbed duck feet solidly joined to legs at z=0.0 (ZERO floating ankle gap!)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.122 * side
        # Feathered brown thigh cuff bridging deeply from hip into orange shin
        body.sphere((lx * 0.94, 0.005, hip_z + 0.015), 0.064, 0.062, 0.058, "main", segs=10, rings=5)
        body.limb(
            [
                ((lx * 0.94, 0.005, hip_z + 0.01), 0.042, 0.042),
                ((lx, -0.004, 0.095), 0.032, 0.032),
                ((lx, -0.008, 0.018), 0.033, 0.033),
            ],
            "foot_orange",
            segs=10,
            cap_start="foot_orange",
            cap_end="foot_orange",
        )
        # Solid sculpted ankle joint bulb fusing shin and foot seamlessly
        ankle = Vector((lx, -0.008, 0.022))
        body.sphere(ankle, 0.038, 0.040, 0.028, "foot_orange", segs=10, rings=5)
        # 3 sculpted splayed duck toes resting solidly on ground (z=0.0..0.024)
        toe_tips = [
            Vector((lx - 0.058, -0.124, 0.011)),
            Vector((lx, -0.148, 0.011)),
            Vector((lx + 0.058, -0.124, 0.011)),
        ]
        for tt in toe_tips:
            t_mid = ankle * 0.48 + tt * 0.52 + Vector((0, 0, 0.002))
            catmull_tube(
                body,
                [ankle, t_mid, tt],
                [(0.020, 0.016), (0.017, 0.013), (0.012, 0.010)],
                segs=8,
                samples=2,
                pal_fn="foot_orange",
                cap_start="foot_orange",
                cap_end="foot_orange",
            )
            body.sphere(tt, 0.014, 0.014, 0.011, "foot_orange", segs=6, rings=4)
        # Rear hallux/heel pad grounded cleanly behind ankle
        catmull_tube(
            body,
            [ankle, Vector((lx, 0.036, 0.013))],
            [(0.022, 0.017), (0.013, 0.011)],
            segs=7,
            samples=1,
            pal_fn="foot_orange",
            cap_start="foot_orange",
            cap_end="foot_orange",
        )
        # Scalloped twin duck-foot webbing fans spanning cleanly between toes at z=0.0..0.020
        for t_a, t_b, notch in (
            (toe_tips[0], toe_tips[1], Vector((lx - 0.028, -0.118, 0.0))),
            (toe_tips[1], toe_tips[2], Vector((lx + 0.028, -0.118, 0.0))),
        ):
            body.bevel_plate(
                [
                    (ankle.x, ankle.y, 0.0),
                    (t_a.x, t_a.y + 0.012, 0.0),
                    (notch.x, notch.y, 0.0),
                    (t_b.x, t_b.y + 0.012, 0.0),
                ],
                (0.0, 0.0, 0.019),
                "foot_dk",
                "foot_orange",
                "foot_dk",
                bevel=0.22,
            )

    # Jaunty 5-feather fanned brown duck tail tucked cleanly at rear rump
    body.tag = "tail"
    body.sphere((0.0, 0.175, 0.228), 0.082, 0.076, 0.068, "main", segs=10, rings=5)
    for dx, dz_t, fl_y, w_t in (
        (0.0, 0.135, 0.45, 0.076),
        (0.056, 0.105, 0.42, 0.066),
        (-0.056, 0.105, 0.42, 0.066),
        (0.105, 0.068, 0.37, 0.054),
        (-0.105, 0.068, 0.37, 0.054),
    ):
        _sculpt_plume_paddle(
            body,
            [
                (dx * 0.28, 0.160, 0.228),
                (dx * 0.78, 0.305, 0.282 + dz_t * 0.55),
                (dx * 1.12, fl_y, 0.320 + dz_t),
            ],
            [w_t * 0.85, w_t, w_t * 0.34],
            [0.028, 0.024, 0.011],
            lambda _k, idx, _m: "plumage_hi" if idx in (1, 2, 3) else ("dark" if idx == 6 else "main"),
            samples=2,
        )

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.068, top_z)),
        ("Head", "Body", (0.0, -0.068, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.17, 0.22), (0.0, 0.42, 0.36)),
        ("Arm.L", "Body", (0.23, -0.02, 0.465), (0.24, -0.18, 0.37)),
        ("Arm.R", "Body", (-0.23, -0.02, 0.465), (-0.27, -0.14, 0.34)),
        ("Leg.L", "Root", (0.122, 0.0, hip_z), (0.122, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.122, 0.0, hip_z), (-0.122, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 4 & 5. doduojoe (#084) & dodriojoe (#085)
# --------------------------------------------------------------------------------------
def _dodo_beak(body: core.Part, hc, hr, length: float, width: float, drop_z: float, pal_top: str, pal_bot: str):
    """Unified watertight triangular avian beak seated deeply below Joe's chin with zero side-view gap."""
    hx, hy, hz = hc
    rx, ry, rz = hr
    b = Vector((hx, hy - ry * 0.32, hz - rz * 0.77))
    t = Vector((hx, hy - ry * 0.88 - length, hz - rz * 0.82 - drop_z))
    rings = []
    for s, w_sc, h_top_sc, h_bot_sc, dz in (
        (0.00, 1.00, 0.44, 0.62, 0.000),
        (0.28, 0.82, 0.40, 0.54, -drop_z * 0.12),
        (0.58, 0.54, 0.34, 0.42, -drop_z * 0.40),
        (0.84, 0.24, 0.22, 0.24, -drop_z * 0.78),
    ):
        p = b.lerp(t, s) + Vector((0.0, 0.0, dz * 0.25))
        hw = width * 0.54 * w_sc
        ht = width * 0.50 * h_top_sc
        hb = width * 0.52 * h_bot_sc
        rings.append([
            p + Vector((0.0, 0.0, ht)),
            p + Vector((hw, 0.0, -ht * 0.06)),
            p + Vector((hw * 0.56, 0.0, -hb * 0.68)),
            p + Vector((0.0, 0.0, -hb)),
            p + Vector((-hw * 0.56, 0.0, -hb * 0.68)),
            p + Vector((-hw, 0.0, -ht * 0.06)),
        ])
    vr = body.loft(
        rings,
        lambda _k, i: pal_top if i in (0, 1, 5) else pal_bot,
        closed=True,
        cap_start=pal_bot,
    )
    body.fan(vr[-1], t, pal_top)


def _dodo_running_leg(
    body: core.Part,
    side: int,
    tag: str,
    hip_z: float,
    lx: float,
    pal_drum: str,
    pal_drum_dk: str,
    pal_knee_feather: str,
    pal_leg: str,
    pal_leg_sh: str,
    pal_claw: str,
    drum_r: float = 0.135,
    shin_r: float = 0.058,
    toe_len: float = 0.145,
    stride_y: float = 0.0,
):
    """Muscular avian ostrich leg with feathered thigh cuff, scaly faceted tan shin & 3-toed talons on Z=0."""
    body.tag = "body"
    with mat_slot(body, "matte"):
        body.sphere((lx * 0.88, 0.01 + stride_y * 0.25, hip_z + 0.04), drum_r * 1.12, drum_r * 1.08, drum_r * 1.10, pal_drum, segs=10, rings=5)

    body.tag = tag
    drum_top = (lx, 0.01 + stride_y * 0.25, hip_z + 0.03)
    drum_mid = (lx * 1.03, 0.044 + stride_y * 0.45, hip_z * 0.82)
    knee = (lx * 1.04, 0.082 + stride_y * 0.65, hip_z * 0.56)
    ankle = (lx * 1.03, -0.024 + stride_y, 0.042)

    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [drum_top, drum_mid, knee],
            [(drum_r, drum_r * 0.98), (drum_r * 0.86, drum_r * 0.86), (drum_r * 0.54, drum_r * 0.56)],
            segs=10,
            samples=2,
            pal_fn=lambda k, _i: pal_drum_dk if k >= 3 else pal_drum,
            cap_start=pal_drum,
            cap_end=pal_drum_dk,
        )
        # Clean downward-overlapping thigh feather cuff hugging the hock joint
        for ci in range(6):
            ca = 2.0 * math.pi * ci / 6.0
            ca_x, ca_y = math.cos(ca), math.sin(ca)
            p0 = Vector((knee[0] + ca_x * drum_r * 0.26, knee[1] + ca_y * drum_r * 0.26, knee[2] + 0.038))
            p1 = Vector((knee[0] + ca_x * drum_r * 0.40, knee[1] + ca_y * drum_r * 0.40, knee[2] + 0.004))
            p2 = Vector((knee[0] + ca_x * drum_r * 0.30, knee[1] + ca_y * drum_r * 0.30, knee[2] - 0.032))
            _sculpt_plume_paddle(
                body,
                [p0, p1, p2],
                [drum_r * 0.44, drum_r * 0.48, drum_r * 0.16],
                [0.024, 0.018, 0.008],
                pal_knee_feather,
                up_hint=Vector((ca_x, ca_y, 0.35)).normalized(),
                samples=1,
                tip_round=True,
            )

    # Muscular scaly tan tarsometatarsus shin with subtle scale-ring facets
    shin_pts = [
        knee,
        (knee[0] * 0.5 + ankle[0] * 0.5, (knee[1] + ankle[1]) * 0.5 + 0.018, (knee[2] + ankle[2]) * 0.5),
        ankle,
    ]
    catmull_tube(
        body,
        shin_pts,
        [(shin_r * 1.18, shin_r * 1.22), (shin_r * 0.98, shin_r * 1.04), (shin_r * 0.96, shin_r * 1.02)],
        segs=10,
        samples=3,
        pal_fn=lambda k, _i: pal_leg_sh if k % 2 == 1 else pal_leg,
        cap_start=pal_leg,
        cap_end=pal_leg,
    )
    body.sphere(knee, shin_r * 1.16, shin_r * 1.20, shin_r * 1.14, pal_leg, segs=8, rings=4)

    # Grounded 3-toed ostrich foot & talons solidly planted on Z=0
    cx, cy = ankle[0], -0.036 + stride_y
    body.loft(
        [
            core.ellipse_ring(cx, cy + 0.012, 0.000, 0.064, 0.080, 10),
            core.ellipse_ring(cx, cy + 0.012, 0.030, 0.068, 0.084, 10),
            core.ellipse_ring(cx, cy + 0.020, 0.052, 0.048, 0.058, 10),
        ],
        pal_leg,
        closed=True,
        cap_start=pal_leg,
        cap_end=pal_leg,
    )
    # 3 distinct clawed forward/spread ostrich toes (inner, center primary, outer)
    for yaw_deg, t_scale, t_r in (
        (-25.0 * side, 0.88, 0.023),
        (2.0 * side, 1.06, 0.027),
        (28.0 * side, 0.88, 0.023),
    ):
        yr = math.radians(yaw_deg)
        dx, dy = math.sin(yr), -math.cos(yr)
        p0 = Vector((cx + dx * 0.038, cy + dy * 0.042, 0.024))
        p1 = p0 + Vector((dx * toe_len * t_scale * 0.52, dy * toe_len * t_scale * 0.52, -0.008))
        p2 = p0 + Vector((dx * toe_len * t_scale, dy * toe_len * t_scale, -0.012))
        catmull_tube(
            body,
            [p0, p1, p2],
            [(t_r, t_r * 0.90), (t_r * 0.86, t_r * 0.78), (t_r * 0.72, t_r * 0.64)],
            segs=8,
            samples=1,
            pal_fn=lambda k, _i: pal_leg_sh if k == 1 else pal_leg,
            cap_start=pal_leg,
            cap_end=pal_leg,
        )
        with mat_slot(body, "gloss"):
            c_tip = Vector((p2.x + dx * 0.058, p2.y + dy * 0.058, 0.001))
            body.cone(p2, c_tip, t_r * 0.74, pal_claw, segs=6, r_tip=0.003)
    # Compact rear heel spur / hallux planted near ground
    rp0 = Vector((cx, cy + 0.046, 0.026))
    rp1 = Vector((cx, cy + 0.114, 0.010))
    body.cone(rp0, rp1, 0.023, pal_leg_sh, segs=6, r_tip=0.008)


def _sculpt_feathery_kiwi_body(
    body: core.Part,
    body_cz: float,
    rx_b: float,
    ry_b: float,
    rz_b: float,
    pal_mid: str,
    pal_dk: str,
    pal_hi: str,
    pal_lower: str | None = None,
):
    """Sculpt a plump feathery oval kiwi-ostrich body with organic layered plumage facets."""
    segs_b = 24
    lower_p = pal_lower or pal_dk
    kiwi_sec = core.Sec(
        [
            (body_cz - rz_b * 0.98, 0.03, rx_b * 0.44, rx_b * 0.46, ry_b * 0.50),
            (body_cz - rz_b * 0.76, 0.02, rx_b * 0.80, rx_b * 0.82, ry_b * 0.88),
            (body_cz - rz_b * 0.44, 0.01, rx_b * 0.98, rx_b * 0.98, ry_b * 1.03),
            (body_cz - rz_b * 0.10, 0.00, rx_b * 1.05, rx_b * 1.03, ry_b * 1.08),
            (body_cz + rz_b * 0.24, -0.01, rx_b * 0.98, rx_b * 0.96, ry_b * 1.02),
            (body_cz + rz_b * 0.56, -0.02, rx_b * 0.80, rx_b * 0.78, ry_b * 0.84),
            (body_cz + rz_b * 0.82, -0.03, rx_b * 0.52, rx_b * 0.50, ry_b * 0.54),
            (body_cz + rz_b * 0.98, -0.03, rx_b * 0.26, rx_b * 0.26, ry_b * 0.28),
        ],
        pf=0.95,
        pb=1.05,
    )
    rings = [kiwi_sec.ring(z, segs_b) for z in kiwi_sec.z]
    for k_r, ring in enumerate(rings[1:6], start=1):
        amp = 0.018 if k_r in (1, 2) else 0.014
        for i, v in enumerate(ring):
            ang = 2.0 * math.pi * i / segs_b
            fl = 1.0 + amp * math.cos(12.0 * ang + k_r * 0.6)
            v.x *= fl
            v.y *= fl

    def _body_pal(k: int, i: int) -> str:
        if k == 0:
            return lower_p
        if k >= 5:
            return pal_hi
        if k == 4:
            sd = core.ring_sym_dist(i, segs_b)
            return pal_hi if sd % 2 == 0 else pal_mid
        return pal_mid

    with mat_slot(body, "matte"):
        body.loft(rings, _body_pal, closed=True, cap_start=lower_p, cap_end=pal_hi)


def build_doduo_family_v23(spec: dict):
    """Gen-1 Dodrio (#085): dark-brown feathered body, lush spiky black ruff, 3 dynamic tan necks, V-crests, 5-feather coral-pink tail fan."""
    if spec["id"] != "dodriojoe":
        return build_doduo_v23(spec)

    hip_z, body_cz, body_r = 0.56, 0.82, 0.352
    head_c = (0.0, -0.20, 1.71)
    head_r = (0.176, 0.166, 0.156)
    head_l = (0.43, -0.18, 1.48)
    head_r_pos = (-0.42, -0.09, 1.56)
    sub_r = (0.168, 0.158, 0.148)
    extras = [
        ("arm_l", head_l, sub_r, "choc_mid", None, (0.86, 0.82)),
        ("arm_r", head_r_pos, sub_r, "choc_mid", None, (0.86, 0.82)),
    ]

    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "claw": "#f2f4f8",
            "tail_cream": "#faecd9",
            "tail_buff": "#f29f96",
            "tail_pink": "#e26a67",
            "neck_tan": "#e5c69a",
            "neck_sh": "#caa575",
            "ruff_blk": "#1d1a20",
            "ruff_char": "#342e39",
            "choc_dk": "#582f15",
            "choc_mid": "#7e4621",
            "choc_hi": "#9c5c30",
            "beak_tan": "#ebd0a4",
            "beak_dk": "#cca978",
            "leg_tan": "#e2c498",
            "leg_sh": "#c8a373",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="choc_mid",
        sculpt_rim=None,
        sculpt_scale=(0.86, 0.82),
        sculpt_segs=16,
        sculpt_rings=9,
        extra_sculpted_heads=extras,
    )

    head_list = [("head", head_c, head_r)] + [(t, ec, er) for t, ec, er, _, _, _ in extras]
    for h_tag, hc, hr in head_list:
        body.tag = h_tag
        with mat_slot(body, "matte"):
            # Iconic sweeping V-shaped twin black crest plumes rising cleanly from each skull
            for side_p in (1, -1):
                p0 = (hc[0] + 0.016 * side_p, hc[1] + 0.010, hc[2] + hr[2] * 0.42)
                p1 = (hc[0] + 0.092 * side_p, hc[1] + 0.145, hc[2] + hr[2] * 0.90 + 0.085)
                p2 = (hc[0] + 0.152 * side_p, hc[1] + 0.285, hc[2] + hr[2] * 0.96 + 0.145)
                _sculpt_plume_paddle(
                    body,
                    [p0, p1, p2],
                    [0.058, 0.070, 0.016],
                    [0.034, 0.026, 0.008],
                    "ruff_blk",
                    pal_edge="ruff_char",
                    up_hint=Vector((0.0, -0.78, 0.62)),
                    samples=2,
                    tip_round=False,
                )
            # Subtle tucked occipital brown collar inside skull base for clean tan-neck seating
            body.sphere((hc[0], hc[1] + 0.016, hc[2] - hr[2] * 0.52), hr[0] * 0.52, hr[1] * 0.50, hr[2] * 0.36, "choc_dk", segs=10, rings=5)
        with mat_slot(body, "gloss"):
            _dodo_beak(body, hc, hr, 0.215, 0.080, 0.025, "beak_tan", "beak_dk")

    # Plump dark-brown feathered body
    body.tag = "body"
    _sculpt_feathery_kiwi_body(
        body,
        body_cz,
        body_r * 1.10,
        body_r * 1.08,
        body_r * 0.96,
        "choc_mid",
        "choc_dk",
        "choc_hi",
        pal_lower="choc_dk",
    )

    top_z = body_cz + body_r * 0.66
    with mat_slot(body, "matte"):
        # Lush, full spiky black-feathered neck-base ruff/collar ringing all 3 neck roots (strictly L/R symmetric!)
        body.sphere((0.0, -0.04, top_z + 0.01), 0.245, 0.215, 0.118, "ruff_blk", segs=16, rings=6)
        for ri in range(14):
            ra = 2.0 * math.pi * (ri + 0.5) / 14.0
            rx_d, ry_d = math.sin(ra), -math.cos(ra)
            is_front = ry_d < 0.25
            sp_len = 0.24 if is_front else 0.18
            z_lift = 0.14 if (ri % 2 == 0) else 0.07
            p0 = Vector((rx_d * 0.12, -0.04 + ry_d * 0.10, top_z - 0.01))
            p1 = Vector((rx_d * (0.18 + sp_len * 0.55), -0.04 + ry_d * (0.15 + sp_len * 0.55), top_z + 0.05 + z_lift * 0.45))
            p2 = Vector((rx_d * (0.20 + sp_len), -0.04 + ry_d * (0.17 + sp_len), top_z + z_lift))
            _sculpt_plume_paddle(
                body,
                [p0, p1, p2],
                [0.115, 0.130, 0.018],
                [0.050, 0.036, 0.012],
                "ruff_blk",
                pal_edge="ruff_char",
                up_hint=Vector((rx_d * 0.30, ry_d * 0.30, 0.92)).normalized(),
                samples=1,
                tip_round=False,
            )

    # Dramatic upright fanned tail plume of 5 layered coral-pink/cream-tipped feathers
    body.tag = "tail"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.23, body_cz + 0.03), 0.142, 0.122, 0.115, "choc_dk", segs=10, rings=5)
        for ang, tilt_z, len_y, y_layer, w_b, w_m, w_tip in (
            (-0.60, 0.48, 0.45, 0.23, 0.155, 0.235, 0.195),
            (-0.29, 0.64, 0.50, 0.21, 0.170, 0.260, 0.220),
            (0.00, 0.74, 0.53, 0.19, 0.185, 0.285, 0.240),
            (0.29, 0.64, 0.50, 0.21, 0.170, 0.260, 0.220),
            (0.60, 0.48, 0.45, 0.23, 0.155, 0.235, 0.195),
        ):
            p0 = (math.sin(ang) * 0.05, y_layer, body_cz + 0.03)
            p1 = (math.sin(ang) * 0.30, y_layer + len_y * 0.52, body_cz + 0.04 + tilt_z * 0.54)
            p2 = (math.sin(ang) * 0.54, y_layer + len_y, body_cz + 0.04 + tilt_z)
            _sculpt_plume_paddle(
                body,
                [p0, p1, p2],
                [w_b, w_m, w_tip],
                [0.048, 0.038, 0.020],
                lambda k, _idx, m: "tail_pink" if k < m * 0.44 else ("tail_buff" if k < m * 0.74 else "tail_cream"),
                up_hint=Vector((0.0, 0.65, 0.76)),
                samples=3,
                tip_round=True,
            )

    # 3 bold dynamically curving tan necks fanning proudly out of the black ruff
    neck_defs = [
        ("head", head_c, (0.0, -0.04, top_z - 0.01), (0.0, 0.085, top_z + 0.22), (0.0, -0.16, top_z + 0.47)),
        ("arm_l", head_l, (0.115, -0.04, top_z - 0.02), (0.31, 0.055, top_z + 0.14), (0.42, -0.14, top_z + 0.31)),
        ("arm_r", head_r_pos, (-0.115, -0.04, top_z - 0.02), (-0.30, 0.065, top_z + 0.16), (-0.41, -0.06, top_z + 0.36)),
    ]
    for n_tag, hc, base_n, c1, c2 in neck_defs:
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere(base_n, 0.095, 0.092, 0.080, "ruff_blk", segs=10, rings=5)
        body.tag = n_tag
        top_n = (hc[0], hc[1] + 0.014, hc[2] - 0.078)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [base_n, c1, c2, top_n],
                [(0.062, 0.062), (0.048, 0.048), (0.045, 0.045), (0.056, 0.056)],
                segs=10,
                samples=3,
                pal_fn=lambda k, _i: "neck_sh" if k <= 1 else "neck_tan",
                cap_start="neck_sh",
                cap_end="neck_tan",
            )

    # Powerful scaly tan ostrich legs with 3-toed talons (L/R Y-aligned so front torso/thigh color symmetry holds!)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _dodo_running_leg(
            body,
            side,
            tag,
            hip_z,
            0.160 * side,
            "choc_mid",
            "choc_dk",
            "choc_dk",
            "leg_tan",
            "leg_sh",
            "claw",
            drum_r=0.138,
            shin_r=0.058,
            toe_len=0.152,
            stride_y=0.0,
        )

    h_top = head_c[2]
    w_body, w_tail = _radial_seam_weight_fns(Vector((0.0, 0.23, body_cz + 0.03)), half_w=0.24, b_a="Body", b_b="Tail")
    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, body_cz + 0.22)),
        ("Head", "Body", (0.0, -0.04, top_z), (head_c[0], head_c[1], h_top + 0.14)),
        ("Tail", "Body", (0.0, 0.23, body_cz + 0.03), (0.0, 0.54, body_cz + 0.36)),
        ("Arm.L", "Body", (0.115, -0.04, top_z - 0.01), (head_l[0], head_l[1], head_l[2] + 0.14)),
        ("Arm.R", "Body", (-0.115, -0.04, top_z - 0.01), (head_r_pos[0], head_r_pos[1], head_r_pos[2] + 0.14)),
        ("Leg.L", "Root", (0.15, 0.0, hip_z), (0.16, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.15, 0.0, hip_z), (-0.16, 0.0, 0.02)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="dodo",
        face_target=(0.0, -0.14, 1.58),
        weight_overrides={"body": w_body, "tail": w_tail},
    )


# --------------------------------------------------------------------------------------
# 6 & 7. seeljoe (#086) & dewgongjoe (#087)
# Subtle ice-blue beveled shading so silhouettes pop cleanly on white backgrounds!
# --------------------------------------------------------------------------------------
def _sculpt_seal_paddle(
    part: core.Part,
    root_pts: list[tuple[float, float, float]],
    mid_pts: list[tuple[float, float, float]],
    tip_pts: list[tuple[float, float, float]],
    thick_root: float,
    thick_mid: float,
    thick_tip: float,
    pal_top: str,
    pal_bot: str,
    pal_rim: str,
    side: int = 1,
    rows: int = 8,
    sub: int = 3,
    lobes: int = 3,
    lobe_amp: float = 0.08,
    lobe_leading_fade: bool = True,
    pleat_amp: float = 0.008,
    ribbon_wave: float = 0.0,
    up_hint: Vector = Vector((0.0, 0.0, 1.0)),
):
    """Sculpt a plush, watertight, faceted seal flipper or fluke mirrored cleanly for L/R."""
    rp = core.catmull([Vector(p) for p in root_pts], samples=sub)
    mp = core.catmull([Vector(p) for p in mid_pts], samples=sub)
    tp = core.catmull([Vector(p) for p in tip_pts], samples=sub)
    cols = len(rp)

    def _mir(v: Vector) -> Vector:
        return Vector((v.x * side, v.y, v.z))

    def _face(vs, pal_name: str):
        part.face(vs[::-1] if side < 0 else vs, pal_name)

    grid = []
    for r in range(rows + 1):
        v = r / rows
        row = []
        for j in range(cols):
            u = j / max(1, cols - 1)
            if lobes > 0 and lobe_amp > 0.0:
                lobe_wave = abs(math.sin(lobes * math.pi * u)) ** 0.78
                fade = (0.25 + 0.75 * (u ** 0.75)) if lobe_leading_fade else 1.0
                v_reach = min(1.08, v * (1.0 + lobe_amp * fade * (v ** 1.35) * (lobe_wave - 0.30)))
            else:
                v_reach = v
            vc = max(0.0, v_reach)
            # Quadratic Bezier interpolation root -> mid -> tip for graceful sweeping arch
            p = rp[j] * ((1.0 - vc) ** 2) + mp[j] * (2.0 * (1.0 - vc) * vc) + tp[j] * (vc * vc)
            if vc > 1.0:
                p = p + (tp[j] - mp[j]) * (vc - 1.0)

            across = rp[min(j + 1, cols - 1)] - rp[max(j - 1, 0)]
            along = tp[j] - rp[j]
            n = across.cross(along)
            if n.length < 1e-6:
                n = Vector(up_hint)
            else:
                n.normalize()
            if n.dot(up_hint) < 0:
                n = -n

            # Subtle longitudinal pleat ridges & optional silk-ribbon wave
            pleat_freq = max(2, lobes) * 2.0 * math.pi
            pleat = pleat_amp * math.cos(pleat_freq * u) * math.sin(math.pi * min(1.0, v))
            wave = ribbon_wave * math.sin(1.4 * math.pi * v + 0.7 * math.pi * u) * (v ** 1.1)
            p = p + n * (pleat + wave)

            # Plush airfoil thickness profile: fuller in center, cleanly beveled at outer margins
            edge_env = math.sin(math.pi * u) ** 0.45
            edge_taper = max(0.26, edge_env)
            if v < 0.45:
                tv = thick_root + (thick_mid - thick_root) * (v / 0.45)
            else:
                tv = thick_mid + (thick_tip - thick_mid) * ((v - 0.45) / 0.55)
            ht = 0.5 * tv * (0.42 + 0.58 * edge_taper)
            row.append((_mir(p), _mir(n), ht))
        grid.append(row)

    top = [[part.vert(p + n * ht) for (p, n, ht) in row] for row in grid]
    bot = [[part.vert(p - n * ht) for (p, n, ht) in row] for row in grid]

    for r in range(rows):
        for j in range(cols - 1):
            _face((top[r][j], top[r][j + 1], top[r + 1][j + 1], top[r + 1][j]), pal_top)
            _face((bot[r][j], bot[r + 1][j], bot[r + 1][j + 1], bot[r][j + 1]), pal_bot)
    for j in range(cols - 1):
        _face((top[rows][j], top[rows][j + 1], bot[rows][j + 1], bot[rows][j]), pal_rim)
        _face((top[0][j], bot[0][j], bot[0][j + 1], top[0][j + 1]), pal_top)
    for r in range(rows):
        _face((top[r][0], top[r + 1][0], bot[r + 1][0], bot[r][0]), pal_rim)
        _face((top[r][cols - 1], bot[r][cols - 1], bot[r + 1][cols - 1], top[r + 1][cols - 1]), pal_rim)


def build_seal_v23(spec: dict):
    is_dewgong = spec["id"] == "dewgongjoe"
    z_lift = 0.085 if is_dewgong else 0.115
    if is_dewgong:
        head_c = (0.0, -0.340, 0.640 + z_lift)
        head_r = (0.168, 0.160, 0.148)
        sculpt_scale = (0.74, 0.70)
    else:
        head_c = (0.0, -0.285, 0.455 + z_lift)
        head_r = (0.196, 0.184, 0.168)
        sculpt_scale = (0.72, 0.68)

    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "tongue_pk": "#f06e9a",
            "tongue_sh": "#d6527e",
            "seal_mid": "#f1f6fd" if is_dewgong else "#eef4fb",
            "seal_sh": "#c5d8ee" if is_dewgong else "#c3d5ea",
            "seal_hi": "#feffff" if is_dewgong else "#fcfbf7",
            "fluke_lt": "#e6effb" if is_dewgong else "#e3edf9",
            "muzzle_cr": "#f7f9fe" if is_dewgong else "#f6e3bf",
            "ivory": "#fcf3d4" if is_dewgong else "#fcf5de",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="seal_mid",
        sculpt_rim=None,
        sculpt_scale=sculpt_scale,
        sculpt_segs=18,
        sculpt_rings=11,
    )
    body.tag = "head"
    if is_dewgong:
        # Serene rounded alabaster muzzle & subtle downward ivory tusks cleanly below Joe's chin
        muz_y = head_c[1] - head_r[1] * 0.80
        muz_z = head_c[2] - head_r[2] * 0.79
        body.sphere((0.0, head_c[1] - 0.052, head_c[2] - 0.114), 0.096, 0.082, 0.052, "seal_mid", segs=14, rings=7)
        for side in (1, -1):
            body.sphere((0.036 * side, muz_y - 0.006, muz_z - 0.005), 0.050, 0.045, 0.028, "muzzle_cr", segs=12, rings=6)
        body.sphere((0.0, muz_y - 0.014, muz_z + 0.003), 0.042, 0.038, 0.023, "muzzle_cr", segs=12, rings=6)
        with mat_slot(body, "gloss"):
            for side in (1, -1):
                body.cone(
                    (0.042 * side, muz_y - 0.024, muz_z - 0.008),
                    (0.043 * side, muz_y - 0.031, muz_z - 0.046),
                    0.012,
                    "ivory",
                    segs=8,
                    r_tip=0.002,
                )
            # Sleek, sharply tapered beveled ivory forehead unicorn horn deeply seated inside skull
            h0 = Vector((0.0, head_c[1] - 0.016, head_c[2] + head_r[2] * 0.34))
            h1 = Vector((0.0, head_c[1] - 0.062, head_c[2] + head_r[2] + 0.048))
            h2 = Vector((0.0, head_c[1] - 0.114, head_c[2] + head_r[2] + 0.130))
            h3 = Vector((0.0, head_c[1] - 0.162, head_c[2] + head_r[2] + 0.208))
            catmull_tube(
                body,
                [h0, h1, h2, h3],
                [(0.046, 0.048), (0.030, 0.032), (0.015, 0.016), (0.004, 0.004)],
                segs=10,
                samples=3,
                pal_fn="ivory",
                cap_start="ivory",
                cap_end="ivory",
            )
            body.sphere((0.0, head_c[1] - 0.036, head_c[2] + head_r[2] * 0.76), 0.042, 0.042, 0.032, "ivory", segs=10, rings=5)
    else:
        # Plump, adorable pale-cream whiskered sea-lion muzzle, cute fangs & protruding pink tongue below Joe's chin
        muz_y = head_c[1] - head_r[1] * 0.85
        muz_z = head_c[2] - head_r[2] * 0.80
        body.sphere((0.0, head_c[1] - 0.064, head_c[2] - 0.128), 0.090, 0.082, 0.052, "seal_mid", segs=14, rings=7)
        for side in (1, -1):
            # Plump outer whisker pad
            body.sphere((0.046 * side, muz_y - 0.008, muz_z - 0.004), 0.060, 0.054, 0.038, "muzzle_cr", segs=12, rings=6)
            # Soft secondary cheek puff for plush rounded muzzle profile
            body.sphere((0.072 * side, muz_y + 0.010, muz_z - 0.006), 0.036, 0.034, 0.026, "muzzle_cr", segs=10, rings=5)
        # Central upper lip / snout bridge
        body.sphere((0.0, muz_y - 0.018, muz_z + 0.005), 0.050, 0.046, 0.030, "muzzle_cr", segs=12, rings=6)
        # Soft lower jaw cradle behind tongue
        body.sphere((0.0, muz_y + 0.004, muz_z - 0.032), 0.050, 0.044, 0.024, "muzzle_cr", segs=10, rings=5)
        with mat_slot(body, "gloss"):
            for side in (1, -1):
                body.cone(
                    (0.050 * side, muz_y - 0.036, muz_z - 0.014),
                    (0.046 * side, muz_y - 0.042, muz_z - 0.052),
                    0.013,
                    "ivory",
                    segs=8,
                    r_tip=0.0025,
                )
            # Cheerful sculpted protruding pink tongue curving forward and down from the muzzle
            t_pts = [
                Vector((0.0, muz_y + 0.006, muz_z - 0.016)),
                Vector((0.0, muz_y - 0.028, muz_z - 0.024)),
                Vector((0.0, muz_y - 0.060, muz_z - 0.038)),
                Vector((0.0, muz_y - 0.078, muz_z - 0.048)),
            ]
            catmull_tube(
                body,
                t_pts,
                [(0.038, 0.017), (0.044, 0.018), (0.036, 0.015), (0.020, 0.010)],
                segs=10,
                samples=3,
                pal_fn=lambda k, _i: "tongue_sh" if k == 0 else "tongue_pk",
                cap_start="tongue_sh",
                cap_end="tongue_pk",
                up_hint=Vector((0.0, 0.0, 1.0)),
            )
            body.sphere(t_pts[-1], 0.020, 0.018, 0.011, "tongue_pk", segs=10, rings=5)
            # Crisp beveled ivory forehead horn deeply seated inside skull
            h0 = Vector((0.0, head_c[1] - 0.018, head_c[2] + head_r[2] * 0.36))
            h1 = Vector((0.0, head_c[1] - 0.058, head_c[2] + head_r[2] + 0.036))
            h2 = Vector((0.0, head_c[1] - 0.100, head_c[2] + head_r[2] + 0.090))
            h3 = Vector((0.0, head_c[1] - 0.134, head_c[2] + head_r[2] + 0.134))
            catmull_tube(
                body,
                [h0, h1, h2, h3],
                [(0.050, 0.052), (0.034, 0.036), (0.018, 0.019), (0.005, 0.005)],
                segs=10,
                samples=3,
                pal_fn="ivory",
                cap_start="ivory",
                cap_end="ivory",
            )
            body.sphere((0.0, head_c[1] - 0.035, head_c[2] + head_r[2] * 0.76), 0.046, 0.046, 0.034, "ivory", segs=10, rings=5)

    if is_dewgong:
        # Ultra-graceful, sleek arched alabaster-white manatee-dugong torso & S-curved tail
        ctrl = [
            (0.0, -0.305, 0.595 + z_lift),
            (0.0, -0.245, 0.440 + z_lift),
            (0.0, -0.085, 0.255 + z_lift),
            (0.0, 0.145, 0.185 + z_lift),
            (0.0, 0.385, 0.245 + z_lift),
            (0.0, 0.540, 0.430 + z_lift),
            (0.0, 0.525, 0.595 + z_lift),
            (0.0, 0.465, 0.680 + z_lift),
        ]
        r_b = 0.256
        rads = [
            (0.132, 0.124),
            (0.214, 0.196),
            (r_b, r_b * 0.88),
            (0.222, 0.196),
            (0.156, 0.136),
            (0.104, 0.086),
            (0.074, 0.058),
            (0.052, 0.042),
        ]
    else:
        # Smooth, chubby curved snowy-white sea-lion torso arching cleanly into upturned tail
        ctrl = [
            (0.0, -0.255, 0.415 + z_lift),
            (0.0, -0.180, 0.310 + z_lift),
            (0.0, -0.025, 0.215 + z_lift),
            (0.0, 0.180, 0.195 + z_lift),
            (0.0, 0.365, 0.250 + z_lift),
            (0.0, 0.485, 0.355 + z_lift),
            (0.0, 0.515, 0.430 + z_lift),
        ]
        r_b = 0.330
        rads = [
            (0.168, 0.148),
            (0.285, 0.252),
            (r_b, r_b * 0.84),
            (0.290, 0.242),
            (0.192, 0.162),
            (0.114, 0.092),
            (0.072, 0.056),
        ]

    def seal_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if center.y > -0.05 and nrm.z < -0.48:
            return "seal_sh"
        if nrm.z > 0.22 or (center.y < 0.04 and nrm.y < -0.10):
            return "seal_hi"
        return "seal_mid"

    pts, _ = catmull_tube(
        body,
        ctrl,
        rads,
        segs=24 if is_dewgong else 22,
        samples=6,
        tag_fn=lambda t: "tail" if t > 0.76 else "body",
        cap_start="seal_mid",
        cap_end="seal_mid",
        pal_pos_fn=seal_pal,
        up_hint=Vector((0, 0, 1)),
    )
    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) > 0.76)
    p_seam = tuple(pts[seam_i])
    w_body, w_tail = _radial_seam_weight_fns(pts[seam_i], half_w=0.45, b_a="Body", b_b="Tail")

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        if is_dewgong:
            body.sphere((r_b * 0.58 * side, -0.165, 0.265 + z_lift), 0.086, 0.105, 0.072, "seal_mid", segs=12, rings=6)
        else:
            body.sphere((r_b * 0.58 * side, -0.145, 0.215 + z_lift), 0.096, 0.110, 0.076, "seal_mid", segs=12, rings=6)
        body.tag = tag
        if is_dewgong:
            # Gracefully swept downward-curving streamlined teardrop flippers (NO rigid horizontal airplane wings!)
            f_root = [
                (r_b * 0.50, -0.240, 0.295 + z_lift),
                (r_b * 0.62, -0.175, 0.275 + z_lift),
                (r_b * 0.60, -0.105, 0.255 + z_lift),
                (r_b * 0.48, -0.040, 0.238 + z_lift),
            ]
            f_mid = [
                (r_b + 0.09, -0.205, 0.155 + z_lift),
                (r_b + 0.15, -0.105, 0.130 + z_lift),
                (r_b + 0.13, 0.005, 0.115 + z_lift),
                (r_b + 0.07, 0.085, 0.118 + z_lift),
            ]
            f_tip = [
                (r_b + 0.16, 0.045, 0.025 + z_lift),
                (r_b + 0.18, 0.135, 0.012 + z_lift),
                (r_b + 0.14, 0.205, 0.012 + z_lift),
                (r_b + 0.08, 0.235, 0.025 + z_lift),
            ]
            _sculpt_seal_paddle(
                body,
                f_root,
                f_mid,
                f_tip,
                thick_root=0.078,
                thick_mid=0.042,
                thick_tip=0.014,
                pal_top="seal_hi",
                pal_bot="seal_sh",
                pal_rim="fluke_lt",
                side=side,
                rows=9,
                sub=4,
                lobes=0,
                lobe_amp=0.0,
                pleat_amp=0.006,
                up_hint=Vector((0.68, -0.18, 0.70)),
            )
        else:
            # Sweeping downward-and-back streamlined sea-lion front flippers with 3 rounded scalloped tips
            f_root = [
                (r_b * 0.54, -0.215, 0.225 + z_lift),
                (r_b * 0.64, -0.145, 0.208 + z_lift),
                (r_b * 0.60, -0.075, 0.192 + z_lift),
                (r_b * 0.48, -0.005, 0.180 + z_lift),
            ]
            f_mid = [
                (r_b + 0.08, -0.215, 0.105 + z_lift),
                (r_b + 0.13, -0.120, 0.085 + z_lift),
                (r_b + 0.12, -0.010, 0.075 + z_lift),
                (r_b + 0.06, 0.070, 0.080 + z_lift),
            ]
            f_tip = [
                (r_b + 0.17, -0.105, -0.015 + z_lift),
                (r_b + 0.23, 0.025, -0.032 + z_lift),
                (r_b + 0.20, 0.135, -0.032 + z_lift),
                (r_b + 0.12, 0.195, -0.015 + z_lift),
            ]
            _sculpt_seal_paddle(
                body,
                f_root,
                f_mid,
                f_tip,
                thick_root=0.088,
                thick_mid=0.050,
                thick_tip=0.020,
                pal_top="seal_hi",
                pal_bot="seal_sh",
                pal_rim="fluke_lt",
                side=side,
                rows=9,
                sub=4,
                lobes=3,
                lobe_amp=0.10,
                lobe_leading_fade=True,
                pleat_amp=0.008,
                up_hint=Vector((0.58, -0.25, 0.77)),
            )

    body.tag = "tail"
    t_tip = Vector(ctrl[-1])
    body.sphere(t_tip, 0.068, 0.064, 0.056, "seal_mid", segs=12, rings=6)
    if is_dewgong:
        # Lush multi-layered flowing white ribbon-like forked tail fin arching grandly behind
        fl_root = [
            (0.000, t_tip.y - 0.034, t_tip.z - 0.016),
            (0.032, t_tip.y - 0.012, t_tip.z + 0.004),
            (0.036, t_tip.y + 0.014, t_tip.z + 0.018),
            (0.010, t_tip.y + 0.034, t_tip.z + 0.024),
        ]
        # Primary broad sweeping silk-ribbon outer flukes curling gracefully outward & forward-down at tips
        fl_mid = [
            (0.16, t_tip.y - 0.065, t_tip.z + 0.042),
            (0.26, t_tip.y - 0.005, t_tip.z + 0.070),
            (0.24, t_tip.y + 0.075, t_tip.z + 0.088),
            (0.13, t_tip.y + 0.125, t_tip.z + 0.090),
        ]
        fl_tip = [
            (0.32, t_tip.y - 0.190, t_tip.z - 0.010),
            (0.45, t_tip.y - 0.115, t_tip.z + 0.045),
            (0.41, t_tip.y + 0.005, t_tip.z + 0.105),
            (0.24, t_tip.y + 0.120, t_tip.z + 0.125),
        ]
        # Secondary layered inner flowing ribbon veil lobes nestled smoothly along the trailing fork
        in_root = [
            (0.000, t_tip.y - 0.018, t_tip.z - 0.010),
            (0.024, t_tip.y + 0.000, t_tip.z + 0.008),
            (0.026, t_tip.y + 0.018, t_tip.z + 0.018),
            (0.006, t_tip.y + 0.032, t_tip.z + 0.022),
        ]
        in_mid = [
            (0.12, t_tip.y - 0.010, t_tip.z + 0.055),
            (0.17, t_tip.y + 0.040, t_tip.z + 0.080),
            (0.15, t_tip.y + 0.095, t_tip.z + 0.090),
            (0.07, t_tip.y + 0.125, t_tip.z + 0.085),
        ]
        in_tip = [
            (0.21, t_tip.y + 0.045, t_tip.z + 0.105),
            (0.29, t_tip.y + 0.115, t_tip.z + 0.130),
            (0.24, t_tip.y + 0.190, t_tip.z + 0.135),
            (0.09, t_tip.y + 0.220, t_tip.z + 0.115),
        ]
        for side in (1, -1):
            _sculpt_seal_paddle(
                body,
                fl_root,
                fl_mid,
                fl_tip,
                thick_root=0.054,
                thick_mid=0.034,
                thick_tip=0.013,
                pal_top="seal_hi",
                pal_bot="seal_sh",
                pal_rim="fluke_lt",
                side=side,
                rows=10,
                sub=4,
                lobes=0,
                lobe_amp=0.0,
                pleat_amp=0.006,
                ribbon_wave=0.022,
                up_hint=Vector((0.0, -0.55, 0.84)),
            )
            _sculpt_seal_paddle(
                body,
                in_root,
                in_mid,
                in_tip,
                thick_root=0.044,
                thick_mid=0.026,
                thick_tip=0.011,
                pal_top="seal_hi",
                pal_bot="fluke_lt",
                pal_rim="seal_sh",
                side=side,
                rows=9,
                sub=3,
                lobes=0,
                lobe_amp=0.0,
                pleat_amp=0.005,
                ribbon_wave=-0.016,
                up_hint=Vector((0.0, -0.62, 0.78)),
            )
    else:
        # Plush arched split crescent sea-lion tail flukes curling gracefully outward & upward behind
        fl_root = [
            (0.000, t_tip.y - 0.032, t_tip.z - 0.014),
            (0.032, t_tip.y - 0.008, t_tip.z + 0.004),
            (0.034, t_tip.y + 0.016, t_tip.z + 0.016),
            (0.008, t_tip.y + 0.034, t_tip.z + 0.022),
        ]
        fl_mid = [
            (0.14, t_tip.y - 0.045, t_tip.z + 0.035),
            (0.20, t_tip.y + 0.005, t_tip.z + 0.065),
            (0.18, t_tip.y + 0.068, t_tip.z + 0.085),
            (0.10, t_tip.y + 0.115, t_tip.z + 0.085),
        ]
        fl_tip = [
            (0.25, t_tip.y - 0.115, t_tip.z + 0.025),
            (0.35, t_tip.y - 0.045, t_tip.z + 0.085),
            (0.31, t_tip.y + 0.055, t_tip.z + 0.125),
            (0.16, t_tip.y + 0.135, t_tip.z + 0.125),
        ]
        for side in (1, -1):
            _sculpt_seal_paddle(
                body,
                fl_root,
                fl_mid,
                fl_tip,
                thick_root=0.064,
                thick_mid=0.040,
                thick_tip=0.017,
                pal_top="seal_hi",
                pal_bot="seal_sh",
                pal_rim="fluke_lt",
                side=side,
                rows=9,
                sub=4,
                lobes=2,
                lobe_amp=0.05,
                lobe_leading_fade=True,
                pleat_amp=0.007,
                up_hint=Vector((0.0, -0.60, 0.80)),
            )

    if is_dewgong:
        arm_tip = (r_b + 0.15, 0.12, 0.02 + z_lift)
        arm_root = (r_b * 0.64, -0.165, 0.265 + z_lift)
    else:
        arm_tip = (r_b + 0.19, 0.02, -0.01 + z_lift)
        arm_root = (r_b * 0.66, -0.145, 0.210 + z_lift)

    bones = [
        ("Root", None, (0.0, 0.04, 0.12 + z_lift), (0.0, -0.10, 0.24 + z_lift)),
        ("Body", "Root", (0.0, -0.10, 0.24 + z_lift), (0.0, head_c[1] + 0.036, head_c[2] - 0.08)),
        ("Head", "Body", (0.0, head_c[1] + 0.036, head_c[2] - 0.08), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", p_seam, t_tip),
        ("Arm.L", "Body", arm_root, arm_tip),
        ("Arm.R", "Body", (-arm_root[0], arm_root[1], arm_root[2]), (-arm_tip[0], arm_tip[1], arm_tip[2])),
        ("Leg.L", "Root", (0.14, 0.22, 0.16 + z_lift), (0.14, 0.22, 0.02 + z_lift)),
        ("Leg.R", "Root", (-0.14, 0.22, 0.16 + z_lift), (-0.14, 0.22, 0.02 + z_lift)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="swim",
        face_target=head_c,
        weight_overrides={"body": w_body, "tail": w_tail},
    )


# --------------------------------------------------------------------------------------
# 8 & 9. grimerjoe (#088) & mukjoe (#089)
# Distinct Gen-1 royal-violet Grimer mound vs towering hunched deep-plum Muk toxic titan
# --------------------------------------------------------------------------------------
def build_sludge_v23(spec: dict):
    is_muk = spec["id"] == "mukjoe"
    r = 0.38 if is_muk else 0.245
    fc = (0.0, -0.230 if is_muk else -0.150, 0.565 if is_muk else 0.452)
    fr = (0.212, 0.182, 0.182) if is_muk else (0.186, 0.166, 0.166)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra=(
            {
                "ooze_main": "#6c428f",
                "ooze_hi": "#9364bc",
                "ooze_dk": "#452560",
                "ooze_deep": "#2a143d",
                "ooze_lip": "#512c70",
                "ooze_maw": "#1a0928",
            }
            if is_muk
            else {
                "ooze_main": "#a270c8",
                "ooze_hi": "#c89ceb",
                "ooze_dk": "#6d4391",
                "ooze_deep": "#4a2868",
                "ooze_lip": "#7e50a6",
                "ooze_maw": "#240f36",
            }
        ),
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.74, 0.72) if is_muk else (0.76, 0.74),
        flush_tag="body",
        flush_rim="ooze_deep" if is_muk else "ooze_dk",
        flush_rim_width=0.018 if is_muk else 0.015,
        flush_protrude=0.018,
    )
    body.tag = "body"
    segs = 40 if is_muk else 36

    def sym_wave(phi: float, phase: float = 0.0) -> float:
        # phi=0 is front center (-Y); purely even cosine harmonics guarantee exact L/R symmetry.
        cp = math.cos(phase)
        sp = math.sin(phase)
        return (
            0.34 * math.cos(2.0 * phi)
            + 0.28 * cp * math.cos(4.0 * phi)
            + 0.20 * sp * math.cos(3.0 * phi)
            + 0.16 * math.cos(6.0 * phi)
            + 0.10 * cp * math.cos(5.0 * phi)
        )

    def wring(
        z: float,
        cy: float,
        rx: float,
        ry: float,
        amp: float,
        front_damp: float = 1.0,
        dz: float = 0.0,
        phase: float = 0.0,
        front_bulge: float = 0.0,
        brow_push: float = 0.0,
        back_hump: float = 0.0,
        maw_depth: float = 0.0,
    ):
        pts = []
        maw_phi = 0.66 if is_muk else 0.64
        for i in range(segs):
            phi = 2.0 * math.pi * i / segs
            s, c = math.sin(phi), math.cos(phi)  # s = X sign, -c = Y sign (front at phi=0)
            ap = abs(phi if phi <= math.pi else 2.0 * math.pi - phi)
            front_w = max(0.0, c) ** 2
            back_w = max(0.0, -c) ** 1.6
            fd = 1.0 - (1.0 - front_damp) * front_w
            w = 1.0 + amp * fd * sym_wave(phi, phase) + front_bulge * front_w + back_hump * back_w
            brow_dy = 0.0
            brow_dz = 0.0
            if brow_push != 0.0 and c > 0.22:
                arch = math.sin(min(math.pi, ap * 1.48))
                brow_dy = -brow_push * (0.58 + 0.42 * arch)
                brow_dz = -brow_push * (0.48 if is_muk else 0.18) * (1.0 - arch)
            maw_dy = 0.0
            if maw_depth > 0.0 and ap < maw_phi:
                u_m = math.cos(0.5 * math.pi * ap / maw_phi)
                maw_dy = maw_depth * (u_m * u_m)
            # Keep gentle organic Z-undulation across flanks & back (damped gently around face/maw)
            dz_mod = 1.0 - 0.55 * front_w
            vz = max(0.0, z + dz * dz_mod * (0.65 * math.cos(4.0 * phi) + 0.35 * math.cos(6.0 * phi)) + brow_dz)
            pts.append(Vector((s * rx * w, cy - c * ry * w + brow_dy + maw_dy, vz)))
        return pts

    # 1. Continuous cohesive base-to-crown molten sludge mound + broad undulating puddle skirt (zero shelf seam!)
    with mat_slot(body, "body"):
        if is_muk:
            keys = [
                (0.000, 0.045, 0.76, 0.64, 0.19, 0.85, 0.000, 0.00, 0.00, 0.000, 0.04, 0.000),
                (0.022, 0.042, 0.80, 0.67, 0.20, 0.85, 0.014, 0.15, 0.02, 0.000, 0.05, 0.000),
                (0.055, 0.036, 0.71, 0.60, 0.17, 0.74, 0.018, 0.35, 0.02, 0.000, 0.06, 0.000),
                (0.095, 0.028, 0.62, 0.52, 0.14, 0.62, 0.016, 0.60, 0.03, 0.000, 0.07, 0.000),
                (0.142, 0.020, 0.56, 0.47, 0.12, 0.50, 0.014, 0.85, 0.03, 0.000, 0.08, 0.015),
                (0.190, 0.012, 0.52, 0.44, 0.10, 0.36, 0.014, 1.10, 0.04, 0.000, 0.10, 0.075),
                (0.245, 0.002, 0.49, 0.42, 0.09, 0.24, 0.012, 1.35, 0.02, 0.000, 0.12, 0.115),
                (0.310, -0.006, 0.46, 0.40, 0.08, 0.16, 0.011, 1.60, 0.01, 0.000, 0.14, 0.120),
                (0.375, -0.014, 0.44, 0.39, 0.07, 0.12, 0.009, 1.85, 0.01, 0.000, 0.15, 0.082),
                (0.428, -0.020, 0.42, 0.38, 0.06, 0.06, 0.007, 2.05, 0.02, 0.000, 0.15, 0.000),
                (fc[2] - fr[2] * 0.54, fc[1] + 0.032, fr[0] * 1.92, fr[1] * 1.14, 0.05, 0.0, 0.006, 0.4, 0.01, 0.000, 0.15, 0.000),
                (fc[2] - fr[2] * 0.08, fc[1] + 0.040, fr[0] * 1.82, fr[1] * 1.12, 0.05, 0.0, 0.006, 0.6, 0.01, 0.000, 0.14, 0.000),
                (fc[2] + fr[2] * 0.34, fc[1] + 0.052, fr[0] * 1.66, fr[1] * 1.10, 0.05, 0.0, 0.006, 0.8, 0.01, 0.000, 0.12, 0.000),
                (fc[2] + fr[2] * 0.72, fc[1] + 0.068, fr[0] * 1.46, fr[1] * 1.06, 0.05, 0.0, 0.005, 1.0, 0.01, 0.036, 0.10, 0.000),
                (fc[2] + fr[2] * 1.02, fc[1] + 0.088, fr[0] * 1.20, fr[1] * 1.00, 0.04, 0.0, 0.004, 1.2, 0.00, 0.024, 0.07, 0.000),
                (0.815, fc[1] + 0.118, 0.220, 0.195, 0.03, 0.0, 0.003, 1.4, 0.00, 0.010, 0.04, 0.000),
                (0.885, fc[1] + 0.144, 0.150, 0.140, 0.02, 0.0, 0.000, 1.6, 0.00, 0.000, 0.01, 0.000),
                (0.935, fc[1] + 0.165, 0.075, 0.075, 0.01, 0.0, 0.000, 1.8, 0.00, 0.000, 0.00, 0.000),
            ]
        else:
            keys = [
                (0.000, 0.024, 0.52, 0.46, 0.19, 0.85, 0.000, 0.00, 0.00, 0.000, 0.03, 0.000),
                (0.018, 0.022, 0.55, 0.49, 0.20, 0.85, 0.012, 0.15, 0.02, 0.000, 0.03, 0.000),
                (0.046, 0.018, 0.48, 0.43, 0.17, 0.74, 0.014, 0.35, 0.02, 0.000, 0.04, 0.000),
                (0.082, 0.014, 0.41, 0.37, 0.13, 0.60, 0.012, 0.60, 0.02, 0.000, 0.04, 0.000),
                (0.125, 0.008, 0.36, 0.32, 0.11, 0.45, 0.011, 0.85, 0.03, 0.000, 0.05, 0.010),
                (0.172, 0.002, 0.33, 0.29, 0.09, 0.32, 0.010, 1.10, 0.03, 0.000, 0.05, 0.045),
                (0.222, -0.004, 0.31, 0.27, 0.08, 0.22, 0.009, 1.35, 0.02, 0.000, 0.06, 0.072),
                (0.275, -0.010, 0.29, 0.25, 0.07, 0.14, 0.008, 1.60, 0.01, 0.000, 0.06, 0.072),
                (0.322, -0.014, 0.28, 0.24, 0.06, 0.08, 0.006, 1.85, 0.01, 0.000, 0.06, 0.030),
                (fc[2] - fr[2] * 0.54, fc[1] + 0.024, fr[0] * 1.48, fr[1] * 0.98, 0.05, 0.0, 0.005, 0.4, 0.01, 0.000, 0.06, 0.000),
                (fc[2] - fr[2] * 0.08, fc[1] + 0.030, fr[0] * 1.42, fr[1] * 0.96, 0.04, 0.0, 0.005, 0.6, 0.01, 0.000, 0.06, 0.000),
                (fc[2] + fr[2] * 0.34, fc[1] + 0.040, fr[0] * 1.32, fr[1] * 0.94, 0.04, 0.0, 0.004, 0.8, 0.01, 0.000, 0.05, 0.000),
                (fc[2] + fr[2] * 0.72, fc[1] + 0.052, fr[0] * 1.16, fr[1] * 0.92, 0.04, 0.0, 0.004, 1.0, 0.01, 0.022, 0.04, 0.000),
                (fc[2] + fr[2] * 1.06, fc[1] + 0.078, fr[0] * 0.90, fr[1] * 0.84, 0.03, 0.0, 0.003, 1.2, 0.00, 0.010, 0.02, 0.000),
                (0.665, fc[1] + 0.112, 0.125, 0.120, 0.02, 0.0, 0.000, 1.4, 0.00, 0.000, 0.01, 0.000),
                (0.700, fc[1] + 0.136, 0.064, 0.066, 0.01, 0.0, 0.000, 1.6, 0.00, 0.000, 0.00, 0.000),
            ]
        body_rings = [wring(*row) for row in keys]
        body.loft(
            body_rings,
            lambda k, _i: "ooze_deep" if k == 0 else ("ooze_dk" if k == 1 else "ooze_main"),
            cap_start="ooze_deep",
            cap_end="ooze_main",
        )

        # 2. Broad, thick billowing puddle wave cushions & layered horizontal/diagonal melted skirt folds
        if is_muk:
            puddle_billows = (
                (26, 0.22, 0.16, 0.56, 0.052, "ooze_main"),
                (64, 0.23, 0.18, 0.61, 0.054, "ooze_main"),
                (106, 0.22, 0.18, 0.60, 0.050, "ooze_main"),
                (148, 0.20, 0.17, 0.55, 0.046, "ooze_dk"),
            )
            skirt_rolls = (
                [
                    (0.16, -0.35, 0.14),
                    (0.36, -0.31, 0.11),
                    (0.54, -0.14, 0.09),
                    (0.58, 0.14, 0.09),
                    (0.40, 0.42, 0.10),
                ],
                [(0.065, 0.048), (0.115, 0.072), (0.128, 0.076), (0.118, 0.070), (0.075, 0.052)],
            )
            mid_rolls = (
                [
                    (0.24, -0.26, 0.36),
                    (0.40, -0.22, 0.28),
                    (0.50, -0.02, 0.22),
                    (0.44, 0.26, 0.20),
                ],
                [(0.062, 0.048), (0.096, 0.070), (0.104, 0.074), (0.072, 0.054)],
            )
        else:
            puddle_billows = (
                (28, 0.15, 0.12, 0.39, 0.038, "ooze_main"),
                (72, 0.16, 0.13, 0.42, 0.038, "ooze_main"),
                (118, 0.15, 0.12, 0.40, 0.036, "ooze_main"),
                (156, 0.13, 0.11, 0.37, 0.032, "ooze_dk"),
            )
            skirt_rolls = (
                [
                    (0.11, -0.24, 0.11),
                    (0.26, -0.21, 0.08),
                    (0.38, -0.09, 0.068),
                    (0.40, 0.12, 0.068),
                    (0.28, 0.30, 0.078),
                ],
                [(0.046, 0.034), (0.078, 0.050), (0.088, 0.054), (0.080, 0.048), (0.052, 0.036)],
            )
            mid_rolls = (
                [
                    (0.18, -0.17, 0.28),
                    (0.28, -0.13, 0.22),
                    (0.34, 0.04, 0.17),
                    (0.26, 0.22, 0.16),
                ],
                [(0.040, 0.032), (0.066, 0.048), (0.070, 0.050), (0.046, 0.034)],
            )

        for side in (1, -1):
            for ang_deg, sx_r, sy_r, rr, h_z, pk in puddle_billows:
                phi = math.radians(ang_deg) * side
                lx = math.sin(phi) * rr
                ly = (0.035 if is_muk else 0.020) - math.cos(phi) * rr * 0.86
                # Keep z_center >= h_z + 0.002 so puddle cushions never dip below z = 0.0!
                body.sphere((lx, ly, h_z * 0.86 + 0.004), sx_r, sy_r, h_z, pk, segs=11, rings=5)
            for ctrl_pts, rads in (skirt_rolls, mid_rolls):
                catmull_tube(
                    body,
                    [(side * p[0], p[1], p[2]) for p in ctrl_pts],
                    rads,
                    segs=10 if is_muk else 9,
                    samples=2,
                    pal_fn="ooze_main",
                    cap_start="ooze_main",
                    cap_end="ooze_main",
                )

        # 3. Cohesive shoulder mountains, hunched crown & cascading back/shoulder drapes
        if is_muk:
            body.sphere((0.0, 0.09, 0.73), 0.34, 0.28, 0.21, "ooze_main", segs=14, rings=7)
            body.sphere((0.0, 0.01, 0.84), 0.24, 0.22, 0.14, "ooze_main", segs=12, rings=6)
            body.sphere((0.0, 0.20, 0.46), 0.38, 0.27, 0.29, "ooze_main", segs=12, rings=7)
            for side in (1, -1):
                body.sphere((side * 0.36, 0.03, 0.59), 0.27, 0.24, 0.23, "ooze_main", segs=12, rings=7)
                body.sphere((side * 0.27, 0.07, 0.74), 0.22, 0.20, 0.17, "ooze_main", segs=10, rings=6)
                sh_fold = [
                    [
                        Vector((side * 0.22, -0.08, 0.68)),
                        Vector((side * 0.45, -0.14, 0.63)),
                        Vector((side * 0.54, 0.04, 0.60)),
                        Vector((side * 0.44, 0.25, 0.63)),
                        Vector((side * 0.20, 0.26, 0.68)),
                    ],
                    [
                        Vector((side * 0.28, -0.10, 0.55)),
                        Vector((side * 0.53, -0.18, 0.50)),
                        Vector((side * 0.62, 0.05, 0.47)),
                        Vector((side * 0.51, 0.28, 0.50)),
                        Vector((side * 0.24, 0.28, 0.55)),
                    ],
                    [
                        Vector((side * 0.32, -0.08, 0.42)),
                        Vector((side * 0.56, -0.16, 0.37)),
                        Vector((side * 0.64, 0.06, 0.34)),
                        Vector((side * 0.52, 0.27, 0.37)),
                        Vector((side * 0.26, 0.26, 0.42)),
                    ],
                    [
                        Vector((side * 0.32, -0.05, 0.28)),
                        Vector((side * 0.52, -0.11, 0.24)),
                        Vector((side * 0.59, 0.06, 0.22)),
                        Vector((side * 0.48, 0.23, 0.24)),
                        Vector((side * 0.26, 0.22, 0.28)),
                    ],
                ]
                body.loft(
                    sh_fold,
                    "ooze_main",
                    closed=True,
                    cap_start="ooze_main",
                    cap_end="ooze_main",
                )
        else:
            for side in (1, -1):
                body.sphere((side * 0.23, 0.02, 0.40), 0.162, 0.152, 0.145, "ooze_main", segs=10, rings=6)
                body.sphere((side * 0.15, 0.06, 0.54), 0.142, 0.136, 0.125, "ooze_main", segs=10, rings=5)
                sh_fold = [
                    [
                        Vector((side * 0.14, -0.06, 0.50)),
                        Vector((side * 0.29, -0.09, 0.46)),
                        Vector((side * 0.34, 0.03, 0.44)),
                        Vector((side * 0.28, 0.17, 0.46)),
                        Vector((side * 0.12, 0.18, 0.50)),
                    ],
                    [
                        Vector((side * 0.18, -0.07, 0.38)),
                        Vector((side * 0.34, -0.10, 0.34)),
                        Vector((side * 0.39, 0.04, 0.32)),
                        Vector((side * 0.32, 0.19, 0.34)),
                        Vector((side * 0.15, 0.20, 0.38)),
                    ],
                    [
                        Vector((side * 0.20, -0.05, 0.26)),
                        Vector((side * 0.34, -0.08, 0.23)),
                        Vector((side * 0.38, 0.05, 0.21)),
                        Vector((side * 0.31, 0.18, 0.23)),
                        Vector((side * 0.16, 0.18, 0.26)),
                    ],
                ]
                body.loft(
                    sh_fold,
                    "ooze_main",
                    closed=True,
                    cap_start="ooze_main",
                    cap_end="ooze_main",
                )
            body.sphere((0.0, 0.12, 0.38), 0.23, 0.19, 0.20, "ooze_main", segs=12, rings=6)
            body.sphere((0.0, 0.04, 0.58), 0.195, 0.175, 0.130, "ooze_main", segs=12, rings=6)

        # Integrated heavy overhanging sludge brow hoods & cheek jowls (strictly outside Joe's face rim!)
        if is_muk:
            catmull_tube(
                body,
                [
                    (-0.295, fc[1] + fr[1] * 0.36, fc[2] + fr[2] * 0.42),
                    (-0.175, fc[1] + fr[1] * 0.04, fc[2] + fr[2] * 0.88),
                    (0.000, fc[1] - fr[1] * 0.16, fc[2] + fr[2] * 0.94),
                    (0.175, fc[1] + fr[1] * 0.04, fc[2] + fr[2] * 0.88),
                    (0.295, fc[1] + fr[1] * 0.36, fc[2] + fr[2] * 0.42),
                ],
                [(0.072, 0.060), (0.092, 0.074), (0.088, 0.070), (0.092, 0.074), (0.072, 0.060)],
                segs=10,
                samples=2,
                pal_fn="ooze_main",
                cap_start="ooze_main",
                cap_end="ooze_main",
            )
            for side in (1, -1):
                catmull_tube(
                    body,
                    [
                        (side * 0.225, fc[1] + fr[1] * 0.06, fc[2] - fr[2] * 0.05),
                        (side * 0.265, fc[1] + fr[1] * 0.04, fc[2] - fr[2] * 0.50),
                        (side * 0.245, fc[1] + fr[1] * 0.14, fc[2] - fr[2] * 0.92),
                    ],
                    [(0.070, 0.060), (0.084, 0.070), (0.068, 0.056)],
                    segs=9,
                    samples=2,
                    pal_fn="ooze_main",
                    cap_start="ooze_main",
                    cap_end="ooze_main",
                )
        else:
            catmull_tube(
                body,
                [
                    (-0.228, fc[1] + fr[1] * 0.38, fc[2] + fr[2] * 0.46),
                    (-0.145, fc[1] + fr[1] * 0.08, fc[2] + fr[2] * 0.92),
                    (0.000, fc[1] - fr[1] * 0.08, fc[2] + fr[2] * 1.00),
                    (0.145, fc[1] + fr[1] * 0.08, fc[2] + fr[2] * 0.92),
                    (0.228, fc[1] + fr[1] * 0.38, fc[2] + fr[2] * 0.46),
                ],
                [(0.056, 0.046), (0.072, 0.058), (0.068, 0.056), (0.072, 0.058), (0.056, 0.046)],
                segs=10,
                samples=2,
                pal_fn="ooze_main",
                cap_start="ooze_main",
                cap_end="ooze_main",
            )
            for side in (1, -1):
                catmull_tube(
                    body,
                    [
                        (side * 0.184, fc[1] + fr[1] * 0.08, fc[2] - fr[2] * 0.08),
                        (side * 0.210, fc[1] + fr[1] * 0.04, fc[2] - fr[2] * 0.46),
                        (side * 0.192, fc[1] + fr[1] * 0.12, fc[2] - fr[2] * 0.84),
                    ],
                    [(0.052, 0.044), (0.060, 0.050), (0.050, 0.042)],
                    segs=8,
                    samples=2,
                    pal_fn="ooze_main",
                    cap_start="ooze_main",
                    cap_end="ooze_main",
                )

    # 4. Sculpted gaping dark-violet sludge grin (Grimer) / cavernous melting toxic maw (Muk) BELOW Joe's chin!
    # Maw cavity sits proud of the recessed torso dent and is cleanly framed by protruding upper & lower lips!
    n_maw = 16
    if is_muk:
        maw_w = 0.235
        maw_rings = []
        for k in range(n_maw + 1):
            u = -1.0 + 2.0 * (k / n_maw)
            x = u * maw_w
            cu = math.sqrt(max(0.0, 1.0 - u * u))
            y_front = -0.386 + 0.105 * (u * u)
            y_back = y_front + 0.140
            z_top = 0.362 + 0.036 * (cu ** 1.15)
            z_bot = 0.338 - 0.155 * (cu ** 1.05)
            z_mid = 0.5 * (z_top + z_bot)
            z_h = max(0.012, 0.5 * (z_top - z_bot))
            ring = []
            for j in range(10):
                th = 2.0 * math.pi * j / 10
                py = 0.5 * (y_front + y_back) - 0.5 * (y_back - y_front) * math.cos(th)
                pz = z_mid - z_h * math.sin(th)
                ring.append(Vector((x, py, pz)))
            maw_rings.append(ring)
        with mat_slot(body, "gloss"):
            body.loft(maw_rings, "ooze_maw", closed=True, cap_start="ooze_maw", cap_end="ooze_maw")

        with mat_slot(body, "body"):
            # Upper overhanging toxic lip seamlessly roofing the cavernous maw (strictly below Joe's chin z=0.451!)
            catmull_tube(
                body,
                [
                    (-0.236, -0.255, 0.365),
                    (-0.132, -0.355, 0.398),
                    (0.000, -0.388, 0.410),
                    (0.132, -0.355, 0.398),
                    (0.236, -0.255, 0.365),
                ],
                [(0.028, 0.024), (0.034, 0.028), (0.036, 0.030), (0.034, 0.028), (0.028, 0.024)],
                segs=10,
                samples=2,
                pal_fn="ooze_lip",
                cap_start="ooze_lip",
                cap_end="ooze_lip",
            )
            # Heavy jutting lower melting toxic jaw/lip cleanly proud of the belly (y=-0.452)
            catmull_tube(
                body,
                [
                    (-0.236, -0.262, 0.352),
                    (-0.150, -0.384, 0.238),
                    (0.000, -0.448, 0.178),
                    (0.150, -0.384, 0.238),
                    (0.236, -0.262, 0.352),
                ],
                [(0.036, 0.030), (0.056, 0.046), (0.068, 0.054), (0.056, 0.046), (0.036, 0.030)],
                segs=10,
                samples=2,
                pal_fn="ooze_main",
                cap_start="ooze_main",
                cap_end="ooze_main",
            )
            body.sphere((0.0, -0.444, 0.145), 0.105, 0.075, 0.062, "ooze_main", segs=10, rings=5)
            body.sphere((0.0, -0.470, 0.078), 0.125, 0.088, 0.052, "ooze_main", segs=10, rings=5)
    else:
        maw_w = 0.182
        maw_rings = []
        for k in range(n_maw + 1):
            u = -1.0 + 2.0 * (k / n_maw)
            x = u * maw_w
            cu = math.sqrt(max(0.0, 1.0 - u * u))
            y_front = -0.278 + 0.086 * (u * u)
            y_back = y_front + 0.105
            # Wide cheeky upturned dark-violet grin cleanly open between upper & lower lips
            z_top = 0.320 - 0.014 * (cu ** 1.4)
            z_bot = 0.308 - 0.142 * (cu ** 1.05)
            z_mid = 0.5 * (z_top + z_bot)
            z_h = max(0.012, 0.5 * (z_top - z_bot))
            ring = []
            for j in range(10):
                th = 2.0 * math.pi * j / 10
                py = 0.5 * (y_front + y_back) - 0.5 * (y_back - y_front) * math.cos(th)
                pz = z_mid - z_h * math.sin(th)
                ring.append(Vector((x, py, pz)))
            maw_rings.append(ring)
        with mat_slot(body, "gloss"):
            body.loft(maw_rings, "ooze_maw", closed=True, cap_start="ooze_maw", cap_end="ooze_maw")

        with mat_slot(body, "body"):
            # Sleek cheeky upper smile arch aligned cleanly with z_top (zero gap under chin!)
            catmull_tube(
                body,
                [
                    (-0.182, -0.184, 0.322),
                    (-0.100, -0.260, 0.312),
                    (0.000, -0.284, 0.306),
                    (0.100, -0.260, 0.312),
                    (0.182, -0.184, 0.322),
                ],
                [(0.020, 0.016), (0.025, 0.021), (0.027, 0.022), (0.025, 0.021), (0.020, 0.016)],
                segs=9,
                samples=2,
                pal_fn="ooze_lip",
                cap_start="ooze_lip",
                cap_end="ooze_lip",
            )
            # Wide lower sludge grin lip proud of the belly (y=-0.315) flowing into melted front fold
            catmull_tube(
                body,
                [
                    (-0.182, -0.186, 0.310),
                    (-0.116, -0.270, 0.214),
                    (0.000, -0.312, 0.162),
                    (0.116, -0.270, 0.214),
                    (0.182, -0.186, 0.310),
                ],
                [(0.022, 0.018), (0.036, 0.030), (0.044, 0.036), (0.036, 0.030), (0.022, 0.018)],
                segs=9,
                samples=2,
                pal_fn="ooze_main",
                cap_start="ooze_main",
                cap_end="ooze_main",
            )
            for side in (1, -1):
                body.sphere((side * 0.180, -0.178, 0.316), 0.026, 0.024, 0.024, "ooze_main", segs=8, rings=4)
            body.sphere((0.0, -0.314, 0.128), 0.074, 0.056, 0.048, "ooze_main", segs=9, rings=5)
            body.sphere((0.0, -0.336, 0.072), 0.092, 0.068, 0.042, "ooze_main", segs=9, rings=5)

    # 5. Glossy viscous ooze bubbles across puddle rim & Muk's towering shoulders
    with mat_slot(body, "gloss"):
        if is_muk:
            for side in (1, -1):
                for bx, by, br, pk in (
                    (0.42, -0.48, 0.062, "ooze_main"),
                    (0.64, -0.16, 0.058, "ooze_main"),
                    (0.60, 0.24, 0.060, "ooze_main"),
                    (0.35, 0.52, 0.052, "ooze_dk"),
                ):
                    bz_r = br * 0.46
                    body.sphere((side * bx, by, bz_r + 0.004), br, br * 0.96, bz_r, pk, segs=9, rings=5)
                for bx, by, bz, br, pk in (
                    (0.33, -0.10, 0.66, 0.052, "ooze_hi"),
                    (0.48, 0.05, 0.58, 0.056, "ooze_hi"),
                    (0.40, -0.20, 0.28, 0.050, "ooze_main"),
                    (0.24, 0.15, 0.69, 0.048, "ooze_hi"),
                ):
                    body.sphere((side * bx, by, bz), br, br * 0.94, br * 0.84, pk, segs=8, rings=5)
        else:
            for side in (1, -1):
                for bx, by, br, pk in (
                    (0.32, -0.36, 0.042, "ooze_main"),
                    (0.46, 0.04, 0.040, "ooze_main"),
                    (0.30, 0.36, 0.036, "ooze_dk"),
                ):
                    bz_r = br * 0.46
                    body.sphere((side * bx, by, bz_r + 0.004), br, br * 0.96, bz_r, pk, segs=8, rings=4)

    # 6. Expressive reaching sludge arms, 3-fingered melted claws/hands & bulbous viscous drips
    if is_muk:
        arm_r = 0.166
        sh_x, sh_y, sh_z = 0.46, -0.02, 0.55
        wr_x, wr_y, wr_z = 0.56, -0.54, 0.29
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = "body"
            sh = Vector((side * sh_x, sh_y, sh_z))
            with mat_slot(body, "body"):
                body.sphere(sh, 0.215, 0.195, 0.185, "ooze_main", segs=12, rings=6)

                body.tag = tag
                el = Vector((side * 0.66, -0.18, 0.44))
                fa = Vector((side * 0.64, -0.38, 0.35))
                wr = Vector((side * wr_x, wr_y, wr_z))
                catmull_tube(
                    body,
                    [sh, el, fa, wr],
                    [
                        (arm_r * 1.24, arm_r * 1.12),
                        (arm_r * 1.16, arm_r * 1.04),
                        (arm_r * 1.06, arm_r * 0.94),
                        (arm_r * 0.95, arm_r * 0.86),
                    ],
                    segs=11,
                    samples=3,
                    pal_fn="ooze_main",
                    cap_start="ooze_main",
                    cap_end="ooze_main",
                )
                body.sphere(el, arm_r * 1.18, arm_r * 1.08, arm_r * 1.02, "ooze_main", segs=10, rings=6)
                palm = wr + Vector((-side * 0.03, -0.09, -0.01))
                body.sphere(palm, arm_r * 1.14, arm_r * 1.08, arm_r * 0.84, "ooze_main", segs=10, rings=6)
                for fx_off, fz_off, f_len, f_pk in (
                    (-0.72, 0.12, 0.210, "ooze_hi"),
                    (0.00, 0.26, 0.240, "ooze_main"),
                    (0.70, 0.08, 0.195, "ooze_main"),
                ):
                    fb = palm + Vector((side * fx_off * arm_r * 0.82, -arm_r * 0.64, fz_off * arm_r * 0.42))
                    fm = fb + Vector((side * (fx_off * 0.05 - 0.02), -f_len * 0.56, fz_off * 0.08 - 0.01))
                    ft = fb + Vector((side * (fx_off * 0.07 - 0.04), -f_len, fz_off * 0.08 - 0.070))
                    catmull_tube(
                        body,
                        [fb, fm, ft],
                        [(arm_r * 0.44, arm_r * 0.40), (arm_r * 0.36, arm_r * 0.32), (arm_r * 0.18, arm_r * 0.17)],
                        segs=8,
                        samples=2,
                        pal_fn=f_pk,
                        cap_start=f_pk,
                        cap_end=f_pk,
                    )
                # Heavy bulbous viscous teardrop ooze drips hanging off elbow, forearm & palm (strictly z >= 0.05)
                for d_org, d_len, d_r, d_pk in (
                    (el + Vector((0.0, 0.0, -arm_r * 0.28)), 0.20, 0.082, "ooze_main"),
                    (fa + Vector((side * 0.02, -0.02, -arm_r * 0.30)), 0.15, 0.064, "ooze_dk"),
                    (palm + Vector((-side * 0.05, -0.04, -arm_r * 0.26)), 0.12, 0.052, "ooze_hi"),
                ):
                    with mat_slot(body, "gloss" if d_pk == "ooze_hi" else "body"):
                        catmull_tube(
                            body,
                            [
                                d_org,
                                d_org + Vector((-side * 0.01, 0.01, -d_len * 0.45)),
                                d_org + Vector((-side * 0.02, 0.02, -d_len * 0.80)),
                                d_org + Vector((-side * 0.02, 0.02, -d_len)),
                            ],
                            [(d_r, d_r * 0.90), (d_r * 0.64, d_r * 0.60), (d_r * 0.86, d_r * 0.82), (d_r * 0.42, d_r * 0.40)],
                            segs=8,
                            samples=2,
                            pal_fn=d_pk,
                            cap_start=d_pk,
                            cap_end=d_pk,
                        )
    else:
        # Grimer: wide expressive outward-sweeping stance with splayed 3-fingered hands & bulbous drips
        arm_r = 0.102
        sh_x, sh_y, sh_z = 0.25, 0.00, 0.39
        wr_x, wr_y, wr_z = 0.52, -0.15, 0.47
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = "body"
            sh = Vector((side * sh_x, sh_y, sh_z))
            with mat_slot(body, "body"):
                body.sphere(sh, 0.136, 0.126, 0.122, "ooze_main", segs=10, rings=6)

                body.tag = tag
                el = Vector((side * 0.37, -0.05, 0.32))
                fa = Vector((side * 0.46, -0.11, 0.40))
                wr = Vector((side * wr_x, wr_y, wr_z))
                catmull_tube(
                    body,
                    [sh, el, fa, wr],
                    [
                        (arm_r * 1.20, arm_r * 1.10),
                        (arm_r * 1.12, arm_r * 1.00),
                        (arm_r * 0.98, arm_r * 0.88),
                        (arm_r * 0.92, arm_r * 0.84),
                    ],
                    segs=10,
                    samples=3,
                    pal_fn="ooze_main",
                    cap_start="ooze_main",
                    cap_end="ooze_main",
                )
                body.sphere(el, arm_r * 1.15, arm_r * 1.06, arm_r * 0.98, "ooze_main", segs=9, rings=5)
                palm = wr + Vector((side * 0.04, -0.03, 0.03))
                body.sphere(palm, arm_r * 1.08, arm_r * 0.96, arm_r * 0.92, "ooze_main", segs=10, rings=5)
                # Splayed 3 fingers reaching outward/upward/slightly forward so clearly readable in front & 3/4 views
                for fx_off, fy_off, fz_off, f_len, f_pk in (
                    (-0.22, -0.58, 0.72, 0.125, "ooze_hi"),
                    (0.45, -0.35, 0.82, 0.145, "ooze_main"),
                    (0.92, -0.15, 0.16, 0.120, "ooze_hi"),
                ):
                    dir_v = Vector((side * fx_off, fy_off, fz_off)).normalized()
                    fb = palm + dir_v * (arm_r * 0.55)
                    fm = fb + dir_v * (f_len * 0.55)
                    ft = fb + dir_v * f_len + Vector((0.0, -0.015, -0.010))
                    catmull_tube(
                        body,
                        [fb, fm, ft],
                        [(arm_r * 0.38, arm_r * 0.35), (arm_r * 0.31, arm_r * 0.28), (arm_r * 0.17, arm_r * 0.16)],
                        segs=8,
                        samples=2,
                        pal_fn=f_pk,
                        cap_start=f_pk,
                        cap_end=f_pk,
                    )
                # Bulbous viscous teardrop drips hanging clearly off elbow, forearm & outer palm
                for d_org, d_len, d_r, d_pk in (
                    (el + Vector((side * 0.01, 0.0, -arm_r * 0.32)), 0.145, 0.058, "ooze_main"),
                    (fa + Vector((side * 0.02, -0.01, -arm_r * 0.30)), 0.115, 0.046, "ooze_dk"),
                    (palm + Vector((side * 0.04, 0.0, -arm_r * 0.28)), 0.115, 0.042, "ooze_hi"),
                ):
                    with mat_slot(body, "gloss" if d_pk == "ooze_hi" else "body"):
                        catmull_tube(
                            body,
                            [
                                d_org,
                                d_org + Vector((0.0, 0.0, -d_len * 0.45)),
                                d_org + Vector((side * 0.005, 0.0, -d_len * 0.80)),
                                d_org + Vector((side * 0.005, 0.0, -d_len)),
                            ],
                            [(d_r, d_r * 0.90), (d_r * 0.60, d_r * 0.56), (d_r * 0.86, d_r * 0.82), (d_r * 0.42, d_r * 0.40)],
                            segs=8,
                            samples=2,
                            pal_fn=d_pk,
                            cap_start=d_pk,
                            cap_end=d_pk,
                        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, 0.22)),
        ("Body", "Root", (0.0, 0.0, 0.22), (0.0, fc[1], fc[2] + 0.18)),
        ("Head", "Body", (0.0, fc[1], fc[2]), (0.0, fc[1], fc[2] + fr[2])),
        ("Tail", "Body", (0.0, r * 0.85, 0.14), (0.0, r * 1.45, 0.16)),
        ("Arm.L", "Body", (sh_x, sh_y, sh_z), (wr_x, wr_y, wr_z)),
        ("Arm.R", "Body", (-sh_x, sh_y, sh_z), (-wr_x, wr_y, wr_z)),
        ("Leg.L", "Root", (r * 0.72, 0.0, 0.14), (r * 0.72, 0.0, 0.02)),
        ("Leg.R", "Root", (-r * 0.72, 0.0, 0.14), (-r * 0.72, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="float", face_target=fc)


# --------------------------------------------------------------------------------------
# 10 & 11. shellderjoe (#090) & cloysterjoe (#091)
# Wider scalloped purple bivalve / layered spiked shell + SNAPPY shell-clap animations!
# --------------------------------------------------------------------------------------
def build_bivalve_v23(spec: dict):
    is_cloyster = spec["id"] == "cloysterjoe"
    cz = 0.66 if is_cloyster else 0.34
    pearl_r = 0.198 if is_cloyster else 0.195
    flush_c = (0.0, -0.06 if is_cloyster else -0.05, cz)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra=(
            {
                "main": "#746aa8",
                "hi": "#a69ed4",
                "dark": "#26203c",
                "inner": "#5a537e",
                "groove": "#463e6e",
                "horn": "#dcd6eb",
            }
            if is_cloyster
            else {
                "main": "#8581bc",
                "hi": "#a9a5dc",
                "groove": "#69659e",
                "dark": "#504b80",
                "inner": "#28243a",
                "pearl": "#1c1b24",
                "tongue": "#e892a6",
                "tongue_dk": "#c26880",
            }
        ),
        face_mode="flush",
        flush_c=flush_c,
        flush_r=(pearl_r, pearl_r, pearl_r),
        flush_scale=(0.82, 0.82) if is_cloyster else (0.80, 0.78),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.017 if is_cloyster else 0.018,
    )
    body.tag = "head"
    with mat_slot(body, "gloss"):
        body.sphere(flush_c, pearl_r, pearl_r, pearl_r, "dark" if is_cloyster else "pearl", segs=18, rings=12)

    if is_cloyster:
        with mat_slot(body, "gloss"):
            body.tag = "head"
            # Heavy obsidian pearl core + sculptural curved pale lavender-ivory forehead horn cleanly above Joe's brow
            body.sphere((0.0, flush_c[1] + 0.015, cz + pearl_r * 0.78), 0.084, 0.078, 0.066, "dark", segs=10, rings=5)
            catmull_tube(
                body,
                [
                    (0.0, flush_c[1] + 0.01, cz + pearl_r * 0.72),
                    (0.0, flush_c[1] - 0.10, cz + pearl_r + 0.11),
                    (0.0, flush_c[1] - 0.22, cz + pearl_r + 0.27),
                    (0.0, flush_c[1] - 0.30, cz + pearl_r + 0.37),
                ],
                [(0.084, 0.080), (0.060, 0.056), (0.030, 0.028), (0.006, 0.006)],
                segs=8,
                samples=2,
                pal_fn=lambda k, _i: "hi" if k <= 1 else "horn",
                cap_start="hi",
                cap_end="horn",
            )
            # Subtle sculpted brow ridges framing Joe's pearl face cleanly
            for side in (1, -1):
                body.cone(
                    (0.04 * side, flush_c[1] - 0.12, cz + 0.13),
                    (0.14 * side, flush_c[1] - 0.07, cz + 0.16),
                    (0.028, 0.012),
                    "inner",
                    segs=5,
                )

            # Heavy armored rear bivalve hinge spine & sculpted cool-slate back dome
            body.tag = "body"
            body.sphere((0.0, 0.21, cz), 0.30, 0.23, 0.44, "main", segs=14, rings=8)
            body.sphere((0.0, 0.30, cz), 0.20, 0.15, 0.32, "groove", segs=12, rings=6)
            body.sphere((0.0, 0.14, cz + 0.40), 0.20, 0.16, 0.14, "main", segs=10, rings=5)
            body.sphere((0.0, 0.14, cz - 0.40), 0.19, 0.15, 0.13, "main", segs=10, rings=5)

            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                inner_pal = "inner"

                # Deeply corrugated lavender-slate inner mantle shell framing the pearl chamber
                mantle_pts = [
                    (0.05 * side, 0.09, cz + 0.40),
                    (0.25 * side, 0.00, cz + 0.34),
                    (0.36 * side, -0.06, cz + 0.18),
                    (0.38 * side, -0.07, cz + 0.00),
                    (0.36 * side, -0.06, cz - 0.18),
                    (0.25 * side, 0.00, cz - 0.34),
                    (0.05 * side, 0.09, cz - 0.40),
                    (0.11 * side, 0.21, cz - 0.21),
                    (0.13 * side, 0.22, cz + 0.21),
                ]
                body.bevel_plate(mantle_pts, (0.058 * side, 0.032, 0.0), inner_pal, inner_pal, "dark", bevel=0.22)
                # 7 bold smooth curved inner-shell flute ribs echoing official Cloyster's grooved interior
                for ang_deg in (-62.0, -42.0, -21.0, 0.0, 21.0, 42.0, 62.0):
                    a = math.radians(ang_deg)
                    ca, sa = math.cos(a), math.sin(a)
                    p0 = Vector((0.12 * side, 0.14, cz + sa * 0.22))
                    p1 = Vector(((0.18 + 0.17 * ca) * side, 0.01, cz + sa * 0.31))
                    p2 = Vector(((0.14 + 0.23 * ca) * side, -0.06, cz + sa * 0.36))
                    catmull_tube(
                        body,
                        [p0, p1, p2],
                        [(0.034, 0.028), (0.032, 0.026), (0.022, 0.018)],
                        segs=6,
                        samples=1,
                        pal_fn="hi" if int(round(ang_deg)) % 2 == 0 else inner_pal,
                        cap_start=inner_pal,
                        cap_end="hi",
                    )

                # Sculpted scalloped bivalve outer clam armor (vertical scalloped clam wing, NOT a spiky urchin ball!)
                outer_pts = [
                    (0.07 * side, 0.05, cz + 0.50),
                    (0.32 * side, -0.02, cz + 0.44),
                    (0.47 * side, -0.08, cz + 0.25),
                    (0.51 * side, -0.10, cz + 0.02),
                    (0.47 * side, -0.07, cz - 0.22),
                    (0.32 * side, -0.01, cz - 0.42),
                    (0.07 * side, 0.08, cz - 0.49),
                    (0.18 * side, 0.28, cz - 0.25),
                    (0.20 * side, 0.29, cz + 0.25),
                ]
                body.bevel_plate(outer_pts, (0.118 * side, 0.072, 0.0), "main", "main", "groove", bevel=0.28)
                body.sphere((0.25 * side, 0.12, cz), 0.22, 0.25, 0.43, "main", segs=14, rings=8)

                # 5 broad organic scalloped clam-shell outer flute lobes with recessed dark-groove shadow creases
                for idx_f, ang_deg in enumerate((-52.0, -26.0, 0.0, 26.0, 52.0)):
                    a = math.radians(ang_deg)
                    ca, sa = math.cos(a), math.sin(a)
                    p0 = Vector((0.15 * side, 0.21, cz + sa * 0.24))
                    p1 = Vector(((0.18 + 0.30 * ca) * side, 0.04 - 0.07 * ca, cz + sa * 0.39))
                    p2 = Vector(((0.16 + 0.34 * ca) * side, -0.07 - 0.03 * ca, cz + sa * 0.45))
                    catmull_tube(
                        body,
                        [p0, p1, p2],
                        [(0.068, 0.056), (0.072, 0.058), (0.044, 0.036)],
                        segs=7,
                        samples=1,
                        pal_fn=lambda k, _i, alt=idx_f: ("hi" if k >= 1 else "main") if alt % 2 == 0 else "main",
                        cap_start="groove",
                        cap_end="hi",
                    )

                # Signature Gen-1 Cloyster armored shell horns: FEWER, MUCH BOLDER, CHUNKIER flared horns!
                horn_specs = [
                    # Bold upper crown crest horn
                    ((0.17 * side, 0.08, cz + 0.43), (0.28 * side, 0.04, cz + 0.60), (0.34 * side, 0.07, cz + 0.72), 0.122),
                    # GIANT iconic sweeping upper-outer Cloyster blade-horn (defining silhouette!)
                    ((0.30 * side, 0.03, cz + 0.32), (0.56 * side, -0.04, cz + 0.54), (0.82 * side, -0.08, cz + 0.74), 0.158),
                    # Thick bold mid-lateral flaring horn
                    ((0.42 * side, -0.01, cz + 0.02), (0.62 * side, -0.03, cz + 0.01), (0.78 * side, -0.04, cz - 0.02), 0.132),
                    # Bold lower-outer flared buttress horn
                    ((0.35 * side, 0.03, cz - 0.28), (0.52 * side, 0.02, cz - 0.42), (0.66 * side, 0.01, cz - 0.54), 0.122),
                ]
                for b_pt, m_pt, t_pt, r_sp in horn_specs:
                    catmull_tube(
                        body,
                        [b_pt, m_pt, t_pt],
                        [(r_sp, r_sp * 0.90), (r_sp * 0.64, r_sp * 0.56), (0.014, 0.014)],
                        segs=8,
                        samples=2,
                        pal_fn=lambda k, _i: "main" if k <= 1 else ("hi" if k == 2 else "horn"),
                        cap_start="groove",
                        cap_end="horn",
                    )
                # 2 heavy sculpted rear dorsal armor horns for dramatic 3/4 depth
                for b_pt, t_pt, r_sp in (
                    ((0.28 * side, 0.21, cz + 0.20), (0.56 * side, 0.38, cz + 0.40), 0.112),
                    ((0.29 * side, 0.21, cz - 0.18), (0.54 * side, 0.36, cz - 0.34), 0.102),
                ):
                    b_v, t_v = Vector(b_pt), Vector(t_pt)
                    m_v = b_v.lerp(t_v, 0.45)
                    catmull_tube(
                        body,
                        [b_v, m_v, t_v],
                        [(r_sp, r_sp), (r_sp * 0.58, r_sp * 0.58), (0.014, 0.014)],
                        segs=7,
                        samples=1,
                        pal_fn=lambda k, _i: "groove" if k == 0 else "main",
                        cap_start="groove",
                        cap_end="hi",
                    )
    else:
        # Authentic Gen-1 Shellder: hinged thick-walled smooth arched bivalve clam shells in cool
        # periwinkle-lavender, 2 chunky lavender upper horns + 2 lower rear spurs, glossy obsidian pearl,
        # and a big wide softly rounded fleshy pink tongue rolling over the front lower lip!
        def _shellder_valve_rings(stations, is_upper: bool, n_arc: int = 12):
            """Build watertight closed crescent cross-section rings from rear hinge (+Y) to front lip (-Y).
            Outward normals mathematically guaranteed on both outer shell & concave inner cavity!
            """
            rings = []
            for y_s, acz, rx_s, ah_s, th_s, sdrop in stations:
                ring = []
                # Outer convex arc (n_arc+1 samples from right side -> crown/bottom -> left side)
                # For upper (+Z outer): +X -> -X gives t x (-Y) = +Z outward.
                # For lower (-Z outer): -X -> +X gives t x (-Y) = -Z outward.
                for j in range(n_arc + 1):
                    u = 1.0 - 2.0 * (j / n_arc) if is_upper else -1.0 + 2.0 * (j / n_arc)
                    phi = u * (math.pi * 0.5)
                    # Smooth 3-lobe clam fluting (gentle central & flanking crests + 2 subtle radial valleys)
                    flute = 1.0 + 0.048 * math.cos(3.0 * phi)
                    sx = math.sin(phi) * rx_s * flute
                    ca = math.cos(phi)
                    if is_upper:
                        sz = acz + (ca * ah_s * flute) - (1.0 - ca) * sdrop
                    else:
                        # Subtle smooth front U-dip near center for the lolling tongue
                        front_dip = 0.018 * (ca * ca) if y_s < -0.18 else 0.0
                        sz = acz - (ca * ah_s * flute) + (1.0 - ca) * sdrop + front_dip
                    ring.append(Vector((sx, y_s, sz)))
                # Inner concave arc returning back (n_arc-1 interior samples, avoiding duplicate rim verts)
                for j in range(1, n_arc):
                    u = -1.0 + 2.0 * (j / n_arc) if is_upper else 1.0 - 2.0 * (j / n_arc)
                    phi = u * (math.pi * 0.5)
                    flute_in = 1.0 + 0.020 * math.cos(3.0 * phi)
                    rx_in = max(0.03, rx_s - th_s * 0.92)
                    ah_in = max(0.03, ah_s - th_s)
                    sx = math.sin(phi) * rx_in * flute_in
                    ca = math.cos(phi)
                    if is_upper:
                        sz = acz + (ca * ah_in * flute_in) - (1.0 - ca) * (sdrop * 0.85)
                    else:
                        front_dip = 0.018 * (ca * ca) if y_s < -0.18 else 0.0
                        sz = acz - (ca * ah_in * flute_in) + (1.0 - ca) * (sdrop * 0.85) + front_dip
                    ring.append(Vector((sx, y_s, sz)))
                rings.append(ring)
            return rings

        n_arc = 12

        def _valve_pal(k: int, i: int) -> str:
            # Outer arc quads are i = 0 .. n_arc-1; inner cavity quads are i >= n_arc
            if i >= n_arc:
                return "inner"
            # Strictly symmetric mirror index mi in 0 .. (n_arc//2 - 1) around center top/bottom
            mi = i if i < (n_arc // 2) else (n_arc - 1 - i)
            if k == 0:
                return "dark"
            # Subtle smooth radial flute valley shading at mi == 2 (mirror symmetric on both halves!)
            if mi == 2 and k >= 1:
                return "groove"
            if mi in (4, 5) and k in (2, 3, 4):
                return "hi"
            return "main"

        with mat_slot(body, "gloss"):
            # Solid rear bivalve hinge core anchoring pearl + both clam shells cleanly together
            body.tag = "body"
            body.sphere((0.0, 0.14, cz), 0.215, 0.185, 0.175, "inner", segs=12, rings=8)
            body.sphere((0.0, 0.24, cz), 0.175, 0.125, 0.155, "dark", segs=12, rings=7)

            # UPPER SHELL HOOD (arm_l): wide flared Gen-1 clam visor hood with smooth lobes & chunky blunt horns!
            body.tag = "arm_l"
            up_stations = [
                (0.28, cz + 0.04, 0.155, 0.115, 0.038, 0.01),
                (0.16, cz + 0.03, 0.335, 0.240, 0.044, 0.03),
                (0.00, cz + 0.02, 0.420, 0.258, 0.044, 0.05),
                (-0.15, cz + 0.01, 0.435, 0.236, 0.036, 0.06),
                (-0.26, cz + 0.01, 0.395, 0.200, 0.024, 0.05),
                (-0.31, cz + 0.01, 0.340, 0.180, 0.012, 0.04),
            ]
            body.loft(_shellder_valve_rings(up_stations, True, n_arc=n_arc), _valve_pal, cap_start="dark", cap_end="main")
            # Sculpted rounded clam-beak umbo crest at rear top of upper shell
            body.sphere((0.0, 0.21, cz + 0.18), 0.155, 0.120, 0.098, "main", segs=10, rings=6)
            # 2 Iconic chunky blunt-tipped periwinkle-lavender upper Shellder horns (deeply rooted!)
            for side in (1, -1):
                h_pts = [
                    (0.225 * side, 0.04, cz + 0.19),
                    (0.340 * side, 0.04, cz + 0.29),
                    (0.415 * side, 0.05, cz + 0.36),
                ]
                catmull_tube(
                    body,
                    h_pts,
                    [(0.078, 0.070), (0.054, 0.048), (0.030, 0.028)],
                    segs=8,
                    samples=2,
                    pal_fn=lambda k, _i: "main" if k <= 1 else "hi",
                    cap_start="main",
                    cap_end="hi",
                )
                body.sphere(h_pts[-1], 0.032, 0.028, 0.028, "hi", segs=8, rings=5)

            # LOWER SHELL CRADLE (arm_r): wide grounded cupped lower bivalve + 2 stout rear-lateral spurs!
            body.tag = "arm_r"
            lo_stations = [
                (0.28, cz - 0.03, 0.155, 0.120, 0.038, 0.01),
                (0.16, cz - 0.03, 0.330, 0.252, 0.044, 0.02),
                (0.00, cz - 0.03, 0.405, 0.298, 0.044, 0.03),
                (-0.15, cz - 0.04, 0.400, 0.275, 0.036, 0.03),
                (-0.25, cz - 0.05, 0.355, 0.225, 0.024, 0.02),
                (-0.30, cz - 0.06, 0.300, 0.192, 0.012, 0.01),
            ]
            body.loft(_shellder_valve_rings(lo_stations, False, n_arc=n_arc), _valve_pal, cap_start="dark", cap_end="main")
            # 2 stout lower-rear lateral lavender shell spurs (matching official Gen-1 Shellder!)
            for side in (1, -1):
                sp_pts = [
                    (0.250 * side, 0.09, cz - 0.13),
                    (0.385 * side, 0.13, cz - 0.16),
                    (0.455 * side, 0.15, cz - 0.17),
                ]
                catmull_tube(
                    body,
                    sp_pts,
                    [(0.068, 0.060), (0.046, 0.040), (0.024, 0.022)],
                    segs=8,
                    samples=2,
                    pal_fn=lambda k, _i: "dark" if k == 0 else "main",
                    cap_start="dark",
                    cap_end="main",
                )
                body.sphere(sp_pts[-1], 0.026, 0.022, 0.022, "main", segs=7, rings=4)

            # BIG, WIDE, PLUMP, SOFTLY ROUNDED PINK TONGUE rolling boldly out & down over the front lower lip!
            body.tag = "body"
            tongue_pts = [
                (0.0, -0.07, cz - 0.170),
                (0.0, -0.22, cz - 0.176),
                (0.0, -0.34, cz - 0.228),
                (0.0, -0.395, cz - 0.308),
            ]
            catmull_tube(
                body,
                tongue_pts,
                [(0.094, 0.038), (0.118, 0.036), (0.124, 0.032), (0.100, 0.026)],
                segs=12,
                samples=3,
                pal_fn="tongue",
                cap_start="tongue_dk",
                cap_end="tongue",
            )
            # Broad soft rounded tongue tip pillow + subtle center tongue-groove crease line!
            body.sphere((0.0, -0.402, cz - 0.312), 0.104, 0.048, 0.026, "tongue", segs=12, rings=6)
            catmull_tube(
                body,
                [
                    (0.0, -0.14, cz - 0.150),
                    (0.0, -0.26, cz - 0.162),
                    (0.0, -0.35, cz - 0.218),
                ],
                [(0.013, 0.008), (0.012, 0.007), (0.009, 0.006)],
                segs=6,
                samples=1,
                pal_fn="tongue_dk",
                cap_start="tongue_dk",
                cap_end="tongue_dk",
            )

    if is_cloyster:
        bones = [
            ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, cz)),
            ("Body", "Root", (0.0, 0.02, cz), (0.0, 0.02, cz + 0.22)),
            ("Head", "Body", (0.0, -0.06, cz), (0.0, -0.10, cz + 0.20)),
            ("Tail", "Body", (0.0, 0.18, cz), (0.0, 0.34, cz)),
            ("Arm.L", "Body", (0.14, 0.04, cz), (0.38, -0.04, cz + 0.12)),
            ("Arm.R", "Body", (-0.14, 0.04, cz), (-0.38, -0.04, cz + 0.12)),
            ("Leg.L", "Root", (0.14, 0.0, 0.16), (0.14, 0.0, 0.02)),
            ("Leg.R", "Root", (-0.14, 0.0, 0.16), (-0.14, 0.0, 0.02)),
        ]
    else:
        # True rear bivalve clam hinge pivots so upper/lower shells open & clap cleanly around the back hinge!
        bones = [
            ("Root", None, (0.0, 0.02, 0.08), (0.0, 0.02, cz)),
            ("Body", "Root", (0.0, 0.02, cz), (0.0, 0.02, cz + 0.20)),
            ("Head", "Body", (0.0, -0.05, cz), (0.0, -0.09, cz + 0.18)),
            ("Tail", "Body", (0.0, 0.16, cz), (0.0, 0.30, cz)),
            ("Arm.L", "Body", (0.0, 0.24, cz + 0.03), (0.0, -0.24, cz + 0.22)),
            ("Arm.R", "Body", (0.0, 0.24, cz - 0.03), (0.0, -0.24, cz - 0.16)),
            ("Leg.L", "Root", (0.14, 0.0, 0.14), (0.14, 0.0, 0.02)),
            ("Leg.R", "Root", (-0.14, 0.0, 0.14), (-0.14, 0.0, 0.02)),
        ]
    clap_axis = (0.0, 0.0, 1.0) if is_cloyster else (-1.0, 0.0, 0.0)
    _finish_bivalve_snappy(spec, col, mat_pal, body, bones, face_target=flush_c, clap_axis=clap_axis)


# --------------------------------------------------------------------------------------
# 12. haunterjoe (#093) — EXACT 2 floating clawed hands (documented exception)
# --------------------------------------------------------------------------------------
def build_haunter_v23(spec: dict):
    hc = (0.0, -0.02, 0.59)
    hr = (0.286, 0.246, 0.238)
    fs = (0.74, 0.70)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "h_main": "#4f2c8a",
            "h_mid": "#6e46b2",
            "h_dark": "#2d1559",
            "h_deep": "#190936",
            "h_hi": "#9b72e6",
            "h_crimson": "#c81d4e",
            "h_crimson_dk": "#7a0c2c",
            "h_fang": "#f7f5ff",
            "h_fang_sh": "#d6d0ea",
        },
        face_mode="flush",
        flush_c=hc,
        flush_r=hr,
        flush_scale=fs,
        flush_tag="head",
        flush_rim="h_dark",
        flush_rim_width=0.010,
        flush_protrude=0.012,
    )

    def _surf_skull(u: float, v: float, out: float = 0.0) -> Vector:
        su, cu = math.sin(u), math.cos(u)
        sv, cv = math.sin(v), math.cos(v)
        px = hc[0] + hr[0] * su * cv
        py = hc[1] - hr[1] * cu * cv
        pz = hc[2] + hr[2] * sv
        if out == 0.0:
            return Vector((px, py, pz))
        nrm = Vector((su * cv / hr[0], -cu * cv / hr[1], sv / hr[2])).normalized()
        return Vector((px, py, pz)) + nrm * out

    def _spectral_horn(ctrl_pts: list[tuple[float, float, float]], rads: list[tuple[float, float]], pal_hi: str, pal_lo: str):
        """Sculpt a razor-sharp 6-sided faceted spectral horn spire deeply seated in the skull."""
        pts = core.catmull([Vector(p) for p in ctrl_pts], samples=3)
        rs = core.catmull([Vector((rx, rz, 0.0)) for rx, rz in rads], samples=3)
        m = len(pts)
        rings = []
        for i, (p, wh) in enumerate(zip(pts, rs)):
            tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
            if tan.length < 1e-6:
                tan = Vector((0.0, 1.0, 0.0))
            else:
                tan.normalize()
            u, v = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
            hw = max(0.0025, wh.x)
            hh = max(0.0030, wh.y)
            rings.append([
                p + v * hh,
                p + u * (hw * 0.84) + v * (hh * 0.30),
                p + u * hw - v * (hh * 0.35),
                p - v * hh,
                p - u * hw - v * (hh * 0.35),
                p - u * (hw * 0.84) + v * (hh * 0.30),
            ])
        vr = body.loft(
            rings,
            lambda k, idx: pal_hi if idx in (0, 1, 5) and k >= 1 else pal_lo,
            closed=True,
            cap_start=pal_lo,
        )
        tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else Vector((0.0, 1.0, 0.0))
        body.fan(vr[-1], pts[-1] + tan_end * 0.026, pal_hi, closed=True)

    # 1. Sleek sinister dark-violet phantom skull (flush face seating, smooth cranium & lower jaw)
    body.tag = "head"
    body.sphere(hc, hr[0], hr[1], hr[2], "h_main", segs=20, rings=12)
    # Subtle swept-back cranium occipital taper for iconic sleek ghost silhouette
    body.sphere((0.0, hc[1] + 0.075, hc[2] + 0.030), 0.235, 0.220, 0.195, "h_main", segs=16, rings=8)

    # 2. Sharper swept-back 3-pair spiky dark-violet spectral gas horns deeply seated in skull
    for side in (1, -1):
        # Upper ear-spire (tall, sweeping up & back like Gengar's ears)
        _spectral_horn(
            [
                (0.075 * side, hc[1] + 0.015, hc[2] + 0.095),
                (0.245 * side, hc[1] + 0.135, hc[2] + 0.275),
                (0.415 * side, hc[1] + 0.325, hc[2] + 0.445),
            ],
            [(0.115, 0.132), (0.068, 0.082), (0.004, 0.005)],
            "h_mid",
            "h_dark",
        )
        # Mid cheek-spire (bold sweeping lateral-rear spike)
        _spectral_horn(
            [
                (0.105 * side, hc[1] + 0.020, hc[2] + 0.005),
                (0.305 * side, hc[1] + 0.175, hc[2] + 0.075),
                (0.485 * side, hc[1] + 0.375, hc[2] + 0.135),
            ],
            [(0.108, 0.122), (0.062, 0.072), (0.004, 0.005)],
            "h_mid",
            "h_dark",
        )
        # Lower jaw-spire (sleek lower swept spike)
        _spectral_horn(
            [
                (0.095 * side, hc[1] + 0.030, hc[2] - 0.080),
                (0.255 * side, hc[1] + 0.175, hc[2] - 0.100),
                (0.415 * side, hc[1] + 0.345, hc[2] - 0.125),
            ],
            [(0.090, 0.102), (0.050, 0.058), (0.004, 0.005)],
            "h_main",
            "h_deep",
        )

    # 3. Crisp mischievous jagged white-and-crimson toothy grin sculpted cleanly BELOW Joe's chin (ZERO face clipping!)
    # Face lowest Z is hc[2] - hr[2]*sin(44*0.70) = 0.59 - 0.122 = 0.468m (v_face_max = -0.538 rad).
    # Keep entire grin strictly at v <= -0.625 at center (z <= 0.450m) curving cleanly up outside face corners.
    u_grin_max = 0.62
    n_arc = 17
    cavity_rings = []
    rim_rings = []
    for k in range(n_arc):
        t = -1.0 + 2.0 * k / (n_arc - 1)
        u = t * u_grin_max
        # Center v_top = -0.635 (z=0.449), corners v_top = -0.34 (outside |u|>0.54 face rim)
        v_top = -0.635 + 0.295 * (t * t)
        span_v = 0.310 * max(0.22, 1.0 - 0.72 * (t * t))
        v_bot = max(-1.18, v_top - span_v)
        cavity_rings.append([
            _surf_skull(u, v_top, 0.004),
            _surf_skull(u, v_bot, 0.004),
            _surf_skull(u, v_bot, -0.016),
            _surf_skull(u, v_top, -0.016),
        ])
        rim_rings.append([
            _surf_skull(u, v_bot + 0.012, 0.009),
            _surf_skull(u, v_bot - 0.042, 0.007),
            _surf_skull(u, v_bot - 0.042, -0.010),
            _surf_skull(u, v_bot + 0.012, -0.010),
        ])
    body.loft(
        cavity_rings,
        lambda _k, i: "h_crimson" if i in (0, 1) else "h_crimson_dk",
        closed=True,
        cap_start="h_crimson_dk",
        cap_end="h_crimson_dk",
    )
    body.loft(rim_rings, "h_dark", closed=True, cap_start="h_dark", cap_end="h_dark")

    # 7 crisp interlocking jagged white sawtooth fangs over the crimson mouth (leaving bold crimson zigzag gaps!)
    with mat_slot(body, "gloss"):
        n_teeth = 7
        t_span = 1.66
        t_step = t_span / n_teeth
        for ti in range(n_teeth):
            t0 = -t_span * 0.5 + ti * t_step + 0.024
            t1 = -t_span * 0.5 + (ti + 1) * t_step - 0.024
            tm = (t0 + t1) * 0.5
            # Alternate sharp upper-pointing fangs (odd) and upper-hanging fangs (even) for Haunter's jagged zigzag grin
            is_up = (ti % 2 == 1)
            tooth_rings = []
            for idx_s, t in enumerate((t0, tm, t1)):
                u = t * u_grin_max
                v_top = -0.640 + 0.295 * (t * t)
                span_v = 0.295 * max(0.22, 1.0 - 0.72 * (t * t))
                v_bot = max(-1.16, v_top - span_v)
                if is_up:
                    va = v_top - (0.015 if idx_s == 1 else span_v * 0.76)
                    vb = v_bot
                else:
                    va = v_top
                    vb = v_bot + (0.015 if idx_s == 1 else span_v * 0.76)
                tooth_rings.append([
                    _surf_skull(u, va, 0.012),
                    _surf_skull(u, vb, 0.012),
                    _surf_skull(u, vb, -0.005),
                    _surf_skull(u, va, -0.005),
                ])
            body.loft(
                tooth_rings,
                lambda _k, i: "h_fang_sh" if i in (1, 2) else "h_fang",
                closed=True,
                cap_start="h_fang_sh",
                cap_end="h_fang_sh",
            )

    # 4. Sleek tapered ghostly neck transition & swept shoulder tufts (no flat saucer shelf!)
    body.tag = "body"
    collar_rings = [
        core.ellipse_ring(0.0, 0.02, 0.34, 0.195, 0.168, 16),
        core.ellipse_ring(0.0, 0.02, 0.39, 0.218, 0.180, 16),
        core.ellipse_ring(0.0, 0.01, 0.44, 0.228, 0.185, 16),
    ]
    body.loft(collar_rings, lambda k, _i: "h_main" if k >= 1 else "h_dark", closed=True, cap_start="h_dark", cap_end="h_main")
    for side in (1, -1):
        _spectral_horn(
            [
                (0.11 * side, 0.02, 0.39),
                (0.24 * side, 0.11, 0.37),
                (0.36 * side, 0.25, 0.34),
            ],
            [(0.064, 0.068), (0.040, 0.044), (0.004, 0.005)],
            "h_main",
            "h_dark",
        )

    # 5. Sleeker tapered ghostly wisp tail beneath the torso (sinuous S-taper + swept wisp points)
    body.tag = "tail"
    catmull_tube(
        body,
        [(0.0, 0.01, 0.44), (0.0, 0.06, 0.31), (0.0, 0.17, 0.18), (0.0, 0.34, 0.09), (0.0, 0.54, 0.07), (0.0, 0.68, 0.12)],
        [(0.212, 0.180), (0.180, 0.150), (0.126, 0.104), (0.068, 0.056), (0.024, 0.022), (0.004, 0.004)],
        segs=14,
        samples=2,
        pal_fn=lambda k, _i: "h_main" if k <= 5 else ("h_dark" if k <= 7 else "h_deep"),
        cap_start="h_main",
        cap_end="h_deep",
    )
    # 4 sleek swept-back trailing spectral wisp tendrils curving smoothly backward & up at tips
    for dx_w, dy_w, dz_w, r0, pal_w in (
        (0.095, 0.48, 0.08, 0.058, "h_main"),
        (-0.095, 0.48, 0.08, 0.058, "h_main"),
        (0.175, 0.36, 0.14, 0.048, "h_dark"),
        (-0.175, 0.36, 0.14, 0.048, "h_dark"),
    ):
        _spectral_horn(
            [
                (dx_w * 0.22, 0.05, 0.32),
                (dx_w * 0.68, dy_w * 0.58, 0.16 + dz_w * 0.35),
                (dx_w, dy_w, dz_w + 0.02),
            ],
            [(r0, r0 * 1.15), (r0 * 0.62, r0 * 0.72), (0.004, 0.004)],
            "h_mid" if pal_w == "h_main" else "h_main",
            pal_w,
        )

    # 6. Exact 2 dramatic, crisply sculpted floating 3-clawed shadow hands (canonical floating Haunter hands!)
    for side, tag, dz_h in ((1, "arm_l", 0.018), (-1, "arm_r", -0.018)):
        body.tag = tag
        wr = Vector((0.445 * side, -0.355, 0.455 + dz_h))
        fwd = Vector((-0.26 * side, -1.0, 0.06)).normalized()
        up_v = Vector((0.0, 0.0, 1.0))
        rt_v = Vector((side, 0.0, 0.0))

        # Sculpted faceted palm block + sturdy 3-point severed ghostly wrist cuff
        body.sphere(wr, 0.106, 0.108, 0.078, "h_main", segs=12, rings=6)
        body.sphere(wr + fwd * 0.042, 0.094, 0.088, 0.066, "h_mid", segs=10, rings=5)
        for wx_o, wz_o in ((0.0, 0.008), (0.032 * side, 0.028), (-0.028 * side, -0.024)):
            w_base = wr - fwd * 0.008
            w_tip = wr - fwd * 0.112 + Vector((0.024 * side + wx_o, 0.02, -0.012 + wz_o))
            body.cone(w_base, w_tip, (0.056, 0.014), "h_dark", segs=6)

        # 3 dramatic articulated, sharply tapered hooked spectral claws
        for f_off, f_z, f_len, r_f in (
            (-0.076, 0.024, 0.215, 0.040),
            (0.000, 0.052, 0.255, 0.044),
            (0.076, 0.018, 0.205, 0.038),
        ):
            f_base = wr + rt_v * (f_off * 0.78) + fwd * 0.042 + up_v * (f_z * 0.28)
            f_knuck = f_base + fwd * (f_len * 0.48) + rt_v * (f_off * 0.62) + up_v * (f_z * 1.15)
            f_tip = f_knuck + fwd * (f_len * 0.52) + rt_v * (f_off * 0.22) - up_v * 0.088
            catmull_tube(
                body,
                [f_base, f_knuck, f_tip],
                [(r_f, r_f * 0.88), (r_f * 0.66, r_f * 0.58), (0.004, 0.004)],
                segs=8,
                samples=2,
                pal_fn=lambda k, _i: "h_main" if k <= 1 else ("h_mid" if k <= 3 else "h_hi"),
                cap_start="h_main",
                cap_end="h_hi",
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.30)),
        ("Body", "Root", (0.0, 0.0, 0.30), (0.0, -0.02, 0.46)),
        ("Head", "Body", (0.0, -0.02, 0.46), (0.0, -0.02, hc[2] + hr[2])),
        ("Tail", "Head", (0.0, 0.10, 0.34), (0.0, 0.34, 0.08)),
        ("Arm.L", "Body", (0.31, -0.22, 0.44), (0.47, -0.36, 0.45)),
        ("Arm.R", "Body", (-0.31, -0.22, 0.44), (-0.47, -0.36, 0.45)),
        ("Leg.L", "Root", (0.14, 0.06, 0.22), (0.14, 0.08, 0.08)),
        ("Leg.R", "Root", (-0.14, 0.06, 0.22), (-0.14, 0.08, 0.08)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="float", face_target=hc)


# --------------------------------------------------------------------------------------
# 13 & 14. drowzeejoe (#096) & hypnojoe (#097)
# --------------------------------------------------------------------------------------
def build_drowzee_family_v23(spec: dict):
    is_hypno = spec["id"] == "hypnojoe"
    head_c = (0.0, -0.105, 1.065) if is_hypno else (0.0, -0.115, 0.832)
    head_r = (0.178, 0.168, 0.152) if is_hypno else (0.194, 0.186, 0.164)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "fur_ruff": "#f8fafc",
            "fur_shade": "#cbd5e1",
            "ear_in": "#5c3419",
            "choc_dk": "#54341c",
            "gold_sh": "#d9a92c",
            "pend_silver": "#e2e8f0",
            "pend_gold": "#fbbf24",
            "pend_rim": "#64748b",
            "pend_cord": "#475569",
            "claw_ivory": "#fef3c7",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74) if is_hypno else (0.74, 0.70),
    )

    def _closed_torus_loft(rings: list[list[Vector]], pal_fn):
        """Skin a closed loop of cross-section rings into a watertight manifold torus/collar."""
        vr = [[body.vert(p) for p in r] for r in rings]
        n_ring = len(vr)
        m_pts = len(vr[0])
        for k in range(n_ring):
            a = vr[k]
            b = vr[(k + 1) % n_ring]
            for i in range(m_pts):
                j = (i + 1) % m_pts
                p_name = pal_fn(k, i) if callable(pal_fn) else pal_fn
                body.face((a[i], b[i], b[j], a[j]), p_name)
        return vr

    def _sculpt_tapir_trunk(
        ctrl_pts: list[tuple[float, float, float]],
        radii: list[tuple[float, float]],
        segs_n: int = 16,
        samples: int = 4,
        creases: tuple[int, ...] = (),
        pointed_tip: bool = False,
        nostril_dimples: bool = False,
    ):
        """Sculpt curved faceted tapir proboscis with dorsal bridge folds and optional nostril dimples."""
        pts = core.catmull([Vector(p) for p in ctrl_pts], samples=samples)
        rv = core.catmull([Vector((r[0], r[1], 0.0)) for r in radii], samples=samples)
        m = len(pts)
        rings = []
        prev_u = None
        for idx, (p, r) in enumerate(zip(pts, rv)):
            tan = pts[min(idx + 1, m - 1)] - pts[max(idx - 1, 0)]
            tan = Vector((0.0, -1.0, 0.0)) if tan.length < 1e-6 else tan.normalized()
            if prev_u is None:
                u, v = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
            else:
                u = prev_u - tan * prev_u.dot(tan)
                if u.length < 1e-4:
                    u, v = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
                else:
                    u.normalize()
                    v = tan.cross(u).normalized()
            # Ensure u aligns cleanly with +X and v points toward +Z/forward dorsal for exact L/R symmetry
            if abs(u.x) < 0.5:
                u = Vector((1.0, 0.0, 0.0))
                v = tan.cross(u).normalized()
            elif u.x < 0:
                u = -u
                v = tan.cross(u).normalized()
            prev_u = u

            crease_bump = 0.0
            for ck in creases:
                if abs(idx - ck) <= 1:
                    crease_bump += 0.0045 if idx == ck else -0.0025

            ring = []
            for i in range(segs_n):
                ang = 2.0 * math.pi * i / segs_n
                ca, sa = math.cos(ang), math.sin(ang)
                # Subtle dorsal ridge/crease on upper arc (sa > 0) and fuller lateral cheeks
                dorsal = max(0.0, sa)
                ventral = max(0.0, -sa)
                rx_i = max(0.004, r.x + 0.003 * (1.0 - abs(sa)) + crease_bump * 0.35 * dorsal)
                ry_i = max(0.004, r.y + crease_bump * dorsal)
                # Recessed nostril dimples on front-lower tip of Drowzee's bulbous trunk
                dimple = 0.0
                if nostril_dimples and idx in (m - 3, m - 2):
                    if 0.35 < abs(ca) < 0.85 and sa < -0.15:
                        dimple = -0.011
                pt_r = p + u * (rx_i * ca) + v * (ry_i * sa)
                if dimple != 0.0:
                    pt_r += (p - pt_r).normalized() * (-dimple)
                ring.append(pt_r)
            rings.append(ring)

        def _snout_pal(k: int, i: int) -> str:
            ang = 2.0 * math.pi * i / segs_n
            ca, sa = math.cos(ang), math.sin(ang)
            if nostril_dimples and k in (m - 3, m - 2) and 0.30 < abs(ca) < 0.88 and sa < -0.10:
                return "choc_dk"
            if k >= int(m * 0.55) and sa < -0.25:
                return "gold_sh"
            return "main"

        vr = body.loft(rings, _snout_pal, closed=True, cap_start="main")
        tip_dir = (pts[-1] - pts[-2]).normalized() if m >= 2 else Vector((0.0, 0.0, -1.0))
        tip_ext = 0.022 if pointed_tip else 0.012
        body.fan(vr[-1], pts[-1] + tip_dir * tip_ext, "main", closed=True)

    hip_z = 0.43 if is_hypno else 0.26
    top_z = 0.91 if is_hypno else 0.72
    r_b = 0.220 if is_hypno else 0.296
    pend_top_tup = (0.365, -0.445, 0.875)
    if is_hypno:
        _register_fx("orb", "Arm.L", pend_top_tup, (pend_top_tup[0], pend_top_tup[1], pend_top_tup[2] - 0.40))

    body.tag = "head"
    if is_hypno:
        # Tall, sharp, swept-back triangular ears with recessed dark-brown inner hollows (deeply seated in skull)
        for side in (1, -1):
            ear_pts = [
                Vector((0.080 * side, head_c[1] + 0.012, head_c[2] + head_r[2] * 0.20)),
                Vector((0.156 * side, head_c[1] + 0.042, head_c[2] + head_r[2] * 0.72)),
                Vector((0.232 * side, head_c[1] + 0.082, head_c[2] + head_r[2] + 0.068)),
                Vector((0.292 * side, head_c[1] + 0.118, head_c[2] + head_r[2] + 0.146)),
                Vector((0.332 * side, head_c[1] + 0.145, head_c[2] + head_r[2] + 0.198)),
            ]
            ear_w = [0.082, 0.090, 0.072, 0.042, 0.013]
            ear_t = [0.046, 0.046, 0.036, 0.022, 0.008]
            ear_rings = []
            for idx, (ep, ew, et) in enumerate(zip(ear_pts, ear_w, ear_t)):
                tan = (ear_pts[min(idx + 1, 4)] - ear_pts[max(idx - 1, 0)]).normalized()
                u_e, v_e = core.ortho_frame(tan, Vector((0.0, 1.0, 0.12)))
                if v_e.y < 0:
                    u_e = -u_e
                    v_e = -v_e
                prof = [
                    ep + u_e * ew,
                    ep + u_e * (ew * 0.65) + v_e * (et * 0.72),
                    ep + v_e * et,
                    ep - u_e * (ew * 0.65) + v_e * (et * 0.72),
                    ep - u_e * ew,
                    ep - u_e * (ew * 0.62) - v_e * (et * 0.22),
                    ep - v_e * (et * 0.04),
                    ep + u_e * (ew * 0.62) - v_e * (et * 0.22),
                ]
                ear_rings.append(prof)
            vr_ear = body.loft(
                ear_rings,
                lambda k, i: "ear_in" if (1 <= k <= 3 and i in (5, 6)) else "main",
                closed=True,
                cap_start="main",
            )
            tip_dir = (ear_pts[-1] - ear_pts[-2]).normalized()
            body.fan(vr_ear[-1], ear_pts[-1] + tip_dir * 0.028, "main", closed=True)

        # Prominent sleek pointed downward-curving golden tapir nose cleanly below Joe's chin & clearing ruff
        _sculpt_tapir_trunk(
            [
                (0.0, head_c[1] - head_r[1] * 0.30, head_c[2] - head_r[2] * 0.88),
                (0.0, head_c[1] - head_r[1] * 1.24, head_c[2] - head_r[2] * 0.94),
                (0.0, head_c[1] - head_r[1] * 2.02, head_c[2] - head_r[2] * 1.12),
                (0.0, head_c[1] - head_r[1] * 2.12, head_c[2] - head_r[2] * 1.54),
                (0.0, head_c[1] - head_r[1] * 1.90, head_c[2] - head_r[2] * 1.90),
            ],
            [(0.060, 0.046), (0.052, 0.044), (0.040, 0.036), (0.025, 0.023), (0.009, 0.009)],
            segs_n=14,
            samples=4,
            creases=(5, 9),
            pointed_tip=True,
            nostril_dimples=False,
        )
    else:
        # Compact rounded-triangular upright tapir ears deeply seated in upper-lateral skull (monotonic curve, zero tip fold)
        for side in (1, -1):
            ear_pts = [
                Vector((0.116 * side, head_c[1] + 0.014, head_c[2] + head_r[2] * 0.32)),
                Vector((0.168 * side, head_c[1] + 0.010, head_c[2] + head_r[2] * 0.68)),
                Vector((0.214 * side, head_c[1] + 0.002, head_c[2] + head_r[2] * 0.98)),
                Vector((0.244 * side, head_c[1] - 0.006, head_c[2] + head_r[2] * 1.18)),
                Vector((0.256 * side, head_c[1] - 0.012, head_c[2] + head_r[2] * 1.24)),
            ]
            ear_w = [0.062, 0.068, 0.052, 0.028, 0.011]
            ear_t = [0.038, 0.038, 0.028, 0.016, 0.007]
            ear_rings = []
            for idx, (ep, ew, et) in enumerate(zip(ear_pts, ear_w, ear_t)):
                tan = (ear_pts[min(idx + 1, 4)] - ear_pts[max(idx - 1, 0)]).normalized()
                u_e, v_e = core.ortho_frame(tan, Vector((0.0, 1.0, 0.14)))
                if v_e.y < 0:
                    u_e = -u_e
                    v_e = -v_e
                prof = [
                    ep + u_e * ew,
                    ep + u_e * (ew * 0.66) + v_e * (et * 0.74),
                    ep + v_e * et,
                    ep - u_e * (ew * 0.66) + v_e * (et * 0.74),
                    ep - u_e * ew,
                    ep - u_e * (ew * 0.56) - v_e * (et * 0.24),
                    ep - v_e * (et * 0.04),
                    ep + u_e * (ew * 0.56) - v_e * (et * 0.24),
                ]
                ear_rings.append(prof)
            vr_ear = body.loft(
                ear_rings,
                lambda k, i: "choc_dk" if (1 <= k <= 2 and i in (5, 6)) else "main",
                closed=True,
                cap_start="main",
            )
            tip_dir = (ear_pts[-1] - ear_pts[-2]).normalized()
            body.fan(vr_ear[-1], ear_pts[-1] + tip_dir * 0.010, "main", closed=True)

        # Plump fleshy curving golden tapir trunk cleanly seated right beneath Joe's face (zero gap, zero clip)
        _sculpt_tapir_trunk(
            [
                (0.0, head_c[1] - 0.045, head_c[2] - head_r[2] * 0.64),
                (0.0, head_c[1] - head_r[1] * 0.98, head_c[2] - head_r[2] * 0.74),
                (0.0, head_c[1] - head_r[1] * 1.62, head_c[2] - head_r[2] * 0.90),
                (0.0, head_c[1] - head_r[1] * 1.94, head_c[2] - head_r[2] * 1.22),
                (0.0, head_c[1] - head_r[1] * 1.90, head_c[2] - head_r[2] * 1.50),
            ],
            [(0.076, 0.052), (0.068, 0.052), (0.074, 0.060), (0.080, 0.068), (0.052, 0.044)],
            segs_n=16,
            samples=4,
            creases=(6, 10),
            pointed_tip=False,
            nostril_dimples=True,
        )

    body.tag = "body"
    segs = 36
    if is_hypno:
        # Sinuous, lean athletic golden-yellow humanoid-tapir torso (V-tapered chest, trim waist, poised hips)
        t_sec = core.Sec(
            [
                (hip_z - 0.05, 0.030, r_b * 0.78, r_b * 0.68, r_b * 0.72),
                (hip_z + 0.03, 0.022, r_b * 0.88, r_b * 0.76, r_b * 0.82),
                (hip_z + 0.11, 0.012, r_b * 0.78, r_b * 0.68, r_b * 0.74),
                (hip_z + 0.19, 0.002, r_b * 0.71, r_b * 0.64, r_b * 0.69),
                (hip_z + 0.27, -0.010, r_b * 0.82, r_b * 0.72, r_b * 0.78),
                (hip_z + 0.35, -0.024, r_b * 0.96, r_b * 0.82, r_b * 0.88),
                (hip_z + 0.41, -0.038, r_b * 1.02, r_b * 0.86, r_b * 0.92),
                (hip_z + 0.45, -0.054, r_b * 0.88, r_b * 0.76, r_b * 0.82),
                (top_z, -0.074, 0.140, 0.126, 0.136),
            ],
            pf=0.92,
            pb=1.0,
        )
        rings = [t_sec.ring(z, segs) for z in t_sec.z]
        body.loft(rings, "main", closed=True, cap_start="main", cap_end="main")
    else:
        # Plump iconic pear-shaped Gen-1 tapir torso with organic strictly L/R symmetric wavy scalloped border
        segs_d = 40
        t_sec = core.Sec(
            [
                (hip_z - 0.05, 0.042, r_b * 0.74, r_b * 0.70, r_b * 0.74),
                (hip_z + 0.02, 0.026, r_b * 1.02, r_b * 0.98, r_b * 1.00),
                (hip_z + 0.09, 0.010, r_b * 1.12, r_b * 1.14, r_b * 1.08),
                (hip_z + 0.16, -0.002, r_b * 1.14, r_b * 1.16, r_b * 1.08),
                (hip_z + 0.22, -0.012, r_b * 1.08, r_b * 1.08, r_b * 1.04),
                (hip_z + 0.28, -0.024, r_b * 0.98, r_b * 0.96, r_b * 0.98),
                (hip_z + 0.34, -0.038, r_b * 0.88, r_b * 0.84, r_b * 0.90),
                (hip_z + 0.40, -0.056, r_b * 0.76, r_b * 0.72, r_b * 0.80),
                (top_z, -0.086, 0.158, 0.146, 0.154),
            ],
            pf=0.92,
            pb=1.0,
        )
        z_bot = hip_z - 0.05
        z_mid = hip_z + 0.235
        z_top = top_z
        fracs_bot = (0.0, 0.20, 0.44, 0.70, 0.90, 0.96, 1.0)
        fracs_top = (0.04, 0.14, 0.32, 0.56, 0.80, 1.0)
        rings = []

        def _wave_z(th_rel: float) -> float:
            # Smooth bouncy scalloped lobes (center-front golden dip, symmetric chocolate side-front arches)
            return z_mid - 0.076 * math.cos(4.0 * th_rel) + 0.014 * math.cos(2.0 * th_rel) + 0.012 * math.cos(8.0 * th_rel)

        for idx_f, fb in enumerate(fracs_bot):
            ring = []
            grow = 0.004 if idx_f >= 5 else 0.0
            for i in range(segs_d):
                th_rel = 2.0 * math.pi * i / segs_d
                th = -math.pi * 0.5 + th_rel
                zw = _wave_z(th_rel)
                z_k = z_bot + fb * (zw - z_bot)
                ring.append(t_sec.pt(th, z_k, grow=grow, zout=z_k))
            rings.append(ring)

        for idx_f, ft in enumerate(fracs_top):
            ring = []
            grow = 0.007 if idx_f == 0 else (0.003 if idx_f == 1 else 0.0)
            for i in range(segs_d):
                th_rel = 2.0 * math.pi * i / segs_d
                th = -math.pi * 0.5 + th_rel
                zw = _wave_z(th_rel)
                z_k = zw + ft * (z_top - zw)
                ring.append(t_sec.pt(th, z_k, grow=grow, zout=z_k))
            rings.append(ring)

        body.loft(
            rings,
            lambda k, _i: ("dark" if k <= 5 else "main"),
            closed=True,
            cap_start="choc_dk",
            cap_end="main",
        )

    neck_bridge(body, (0.0, -0.086 if not is_hypno else -0.074, top_z - 0.03), 0.144 if is_hypno else 0.160, 0.130 if is_hypno else 0.148, head_c, (1, 1, 1), "main", segs=16, head_r=head_r)

    if is_hypno:
        # Much fuller, lusher multi-layered fluffy scalloped snowy-white collar ruff framing Joe's face & shoulders
        collar_c = Vector((0.0, -0.068, top_z - 0.005))
        with mat_slot(body, "matte"):
            # Layer 1: High-rising billowing rear/side cloud collar framing cheeks & neck (dips cleanly below chin/nose)
            n_up = 36
            up_rings = []
            for k in range(n_up):
                phi = -math.pi * 0.5 + 2.0 * math.pi * k / n_up
                dv = Vector((math.cos(phi), math.sin(phi), 0.0))
                front = max(0.0, -dv.y)
                back = max(0.0, dv.y)
                side_w = abs(dv.x)
                ang_0 = 2.0 * math.pi * k / n_up
                puff = 0.5 + 0.5 * math.cos(10.0 * ang_0)
                r_c = 0.194 + 0.036 * side_w + 0.020 * puff - 0.020 * front
                z_c = collar_c.z + 0.056 + 0.062 * (back ** 1.1) + 0.048 * (side_w ** 1.35) - 0.095 * (front ** 1.35)
                rad_u = 0.048 + 0.014 * puff + 0.010 * side_w
                rad_z = 0.042 + 0.012 * puff + 0.012 * back
                center_k = Vector((collar_c.x + dv.x * r_c, collar_c.y + dv.y * r_c, z_c))
                ring = [
                    center_k + dv * (rad_u * math.cos(2.0 * math.pi * i / 8)) + Vector((0, 0, rad_z * math.sin(2.0 * math.pi * i / 8)))
                    for i in range(8)
                ]
                up_rings.append(ring)
            _closed_torus_loft(
                up_rings,
                lambda _k, i: "fur_shade" if i in (5, 6, 7) else "fur_ruff",
            )

            # Layer 2: Soft rounded billowing scalloped mantle bridging upper ruff to chest V-bib
            n_ruff = 40
            mantle_rings = []
            for k in range(n_ruff):
                phi = -math.pi * 0.5 + 2.0 * math.pi * k / n_ruff
                dv = Vector((math.cos(phi), math.sin(phi), 0.0))
                front = max(0.0, -dv.y)
                back = max(0.0, dv.y)
                side_w = abs(dv.x)
                ang_0 = 2.0 * math.pi * k / n_ruff
                scallop = 0.5 + 0.5 * math.cos(12.0 * ang_0)
                r_in = 0.130
                r_out = 0.258 + 0.052 * side_w + 0.024 * scallop - 0.014 * back
                z_top = collar_c.z + 0.048 + 0.042 * back + 0.024 * side_w - 0.072 * (front ** 1.15) + 0.010 * scallop
                z_mid = collar_c.z - 0.010 - 0.078 * (front ** 1.2) - 0.008 * scallop + 0.020 * back
                z_bot = collar_c.z - 0.072 - 0.112 * (front ** 1.25) - 0.022 * scallop + 0.022 * back
                r_mid = 0.5 * (r_in + r_out) + 0.020
                ring = [
                    Vector((collar_c.x + dv.x * r_in, collar_c.y + dv.y * r_in, z_top)),
                    Vector((collar_c.x + dv.x * (r_in + 0.058), collar_c.y + dv.y * (r_in + 0.058), z_top + 0.028)),
                    Vector((collar_c.x + dv.x * (r_out - 0.010), collar_c.y + dv.y * (r_out - 0.010), z_top - 0.006)),
                    Vector((collar_c.x + dv.x * (r_out + 0.014), collar_c.y + dv.y * (r_out + 0.014), z_mid)),
                    Vector((collar_c.x + dv.x * (r_out - 0.012), collar_c.y + dv.y * (r_out - 0.012), z_bot)),
                    Vector((collar_c.x + dv.x * r_mid, collar_c.y + dv.y * r_mid, z_bot - 0.018)),
                    Vector((collar_c.x + dv.x * (r_in + 0.024), collar_c.y + dv.y * (r_in + 0.024), z_bot + 0.024)),
                    Vector((collar_c.x + dv.x * r_in, collar_c.y + dv.y * r_in, z_mid)),
                ]
                mantle_rings.append(ring)
            _closed_torus_loft(
                mantle_rings,
                lambda _k, i: "fur_shade" if i in (4, 5, 6) else "fur_ruff",
            )

            # Layer 3: 14 plump rounded overlapping cloud-fur lobes around neck & cascading V-bib
            for i_p in range(14):
                ang = -math.pi * 0.5 + 2.0 * math.pi * i_p / 14
                dv = Vector((math.cos(ang), math.sin(ang), 0.0))
                front = max(0.0, -dv.y)
                back = max(0.0, dv.y)
                side_w = abs(dv.x)
                p0 = collar_c + Vector((dv.x * 0.145, dv.y * 0.135, 0.028 - 0.040 * front + 0.024 * back))
                p1 = collar_c + Vector((dv.x * (0.238 + 0.044 * side_w), dv.y * (0.214 + 0.018 * front), -0.012 - 0.076 * (front ** 1.15) + 0.032 * back))
                p2 = collar_c + Vector((dv.x * (0.288 + 0.054 * side_w - 0.020 * back), dv.y * (0.246 + 0.020 * front - 0.020 * back), -0.070 - 0.126 * (front ** 1.2) + 0.024 * back))
                rw = 0.062 + 0.010 * side_w
                rh = 0.050 + 0.008 * front
                catmull_tube(
                    body,
                    [p0, p1, p2],
                    [(rw * 0.78, rh * 0.78), (rw, rh), (rw * 0.52, rh * 0.52)],
                    segs=8,
                    samples=2,
                    pal_fn=lambda k, ii: "fur_shade" if (k >= 2 and 3 <= ii <= 5) else "fur_ruff",
                    cap_start="fur_ruff",
                    cap_end="fur_shade",
                    up_hint=Vector((0.0, 0.0, 1.0)),
                )
                body.sphere(p1, rw * 0.92, rw * 0.92, rh * 0.92, "fur_ruff", segs=8, rings=5)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh_x = (0.195 if is_hypno else 0.215) * side
        sh_y = -0.035 if is_hypno else -0.055
        sh_z = (top_z - 0.105) if is_hypno else (top_z - 0.110)
        body.sphere((sh_x, sh_y, sh_z), 0.076 if is_hypno else 0.092, 0.072 if is_hypno else 0.088, 0.074 if is_hypno else 0.088, "main", segs=10, rings=6)
        body.tag = tag
        sh = Vector((sh_x, sh_y, sh_z))
        if is_hypno:
            el = Vector((0.345 * side, -0.175, top_z - 0.125 if side == 1 else top_z - 0.095))
            wr = Vector(pend_top_tup) + Vector((0.0, 0.046, 0.016)) if side == 1 else Vector((-0.320, -0.375, top_z + 0.075))
        else:
            # Plump expressive outstretched hypnotic tapir arms
            el = Vector((0.340 * side, -0.195, top_z - 0.115 if side == 1 else top_z - 0.095))
            wr = Vector((0.310 * side, -0.405, top_z - 0.050 if side == 1 else top_z - 0.015))
        body.sphere(sh, 0.064 if is_hypno else 0.086, 0.062 if is_hypno else 0.082, 0.062 if is_hypno else 0.082, "main", segs=10, rings=6)
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.060, 0.058) if is_hypno else (0.084, 0.080), (0.050, 0.048) if is_hypno else (0.070, 0.066), (0.042, 0.040) if is_hypno else (0.058, 0.054)],
            segs=12,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Sculpted palm & articulated fingers
        body.sphere(wr, 0.046 if is_hypno else 0.060, 0.044 if is_hypno else 0.056, 0.040 if is_hypno else 0.052, "main", segs=10, rings=6)
        if is_hypno and side == 1:
            # Gripping hand cleanly pinching pendulum cord top knot at pend_top_tup
            pt = Vector(pend_top_tup)
            for f_off, f_rad in ((Vector((-0.025, 0.015, 0.022)), 0.014), (Vector((0.023, 0.015, 0.020)), 0.013)):
                f_k = wr + f_off
                catmull_tube(
                    body,
                    [f_k, (f_k + pt) * 0.5 + Vector((0.0, -0.010, 0.008)), pt],
                    [(f_rad, f_rad), (f_rad * 0.88, f_rad * 0.88), (f_rad * 0.72, f_rad * 0.72)],
                    segs=8,
                    samples=2,
                    pal_fn="main",
                    cap_start="main",
                    cap_end="main",
                )
            for f_ang in (-0.18, 0.14, 0.44):
                f_k = wr + Vector((math.sin(f_ang) * 0.032, -0.026, -0.012))
                f_m = f_k + Vector((math.sin(f_ang) * 0.020, -0.024, -0.020))
                f_t = f_m + Vector((0.0, 0.018, -0.016))
                catmull_tube(body, [f_k, f_m, f_t], [(0.013, 0.012), (0.011, 0.010), (0.009, 0.008)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        elif not is_hypno:
            # Expressive hypnotic wiggly-fingered outstretched hands (3 gently S-curved fingers per hand)
            fwd_h = Vector((-0.06 * side, -1.0, 0.12)).normalized()
            up_h = Vector((0.0, 0.0, 1.0))
            side_h = Vector((side, 0.0, 0.0))
            for f_idx, f_ang in enumerate((-0.58, 0.0, 0.58)):
                f_dir = (fwd_h * math.cos(f_ang) + side_h * math.sin(f_ang)).normalized()
                # Subtle organic wiggly wave offset per finger so they read lively & hypnotic
                wiggle = 0.016 if f_idx == 1 else -0.014
                f_p0 = wr + f_dir * 0.030
                f_p1 = wr + f_dir * 0.068 + up_h * (0.020 + wiggle * 0.5)
                f_p2 = wr + f_dir * 0.102 + up_h * (-0.010 - wiggle * 0.6)
                f_p3 = wr + f_dir * 0.132 + up_h * (0.010 + wiggle)
                r_f0 = 0.024
                catmull_tube(
                    body,
                    [f_p0, f_p1, f_p2, f_p3],
                    [(r_f0, r_f0), (r_f0 * 0.88, r_f0 * 0.88), (r_f0 * 0.74, r_f0 * 0.74), (r_f0 * 0.58, r_f0 * 0.58)],
                    segs=8,
                    samples=2,
                    pal_fn="main",
                    cap_start="main",
                    cap_end="main",
                )
                body.sphere(f_p3, r_f0 * 0.64, r_f0 * 0.64, r_f0 * 0.62, "main", segs=8, rings=4)
        else:
            # Hypno R-hand: 4 slender hypnotic fingers + thumb
            fwd_h = Vector((-0.08 * side, -1.0, 0.36)).normalized()
            up_h = Vector((0.0, 0.0, 1.0))
            side_h = Vector((side, 0.0, 0.0))
            for f_ang in (-0.54, -0.18, 0.18, 0.54):
                f_dir = (fwd_h * math.cos(f_ang) + side_h * math.sin(f_ang) + up_h * 0.08).normalized()
                f_p0 = wr + f_dir * 0.026
                f_p1 = wr + f_dir * 0.056 + up_h * 0.016
                f_p2 = wr + f_dir * 0.092 + up_h * 0.024
                r_f0 = 0.015
                catmull_tube(
                    body,
                    [f_p0, f_p1, f_p2],
                    [(r_f0, r_f0), (r_f0 * 0.84, r_f0 * 0.84), (r_f0 * 0.64, r_f0 * 0.64)],
                    segs=8,
                    samples=2,
                    pal_fn="main",
                    cap_start="main",
                    cap_end="main",
                )
                body.sphere(f_p2, r_f0 * 0.68, r_f0 * 0.68, r_f0 * 0.66, "main", segs=8, rings=4)
            # Expressive opposing thumb on hypnotic casting hand
            t_p0 = wr + Vector((0.026, -0.012, -0.014))
            t_p1 = wr + Vector((0.054, -0.036, -0.010))
            t_p2 = wr + Vector((0.072, -0.060, 0.004))
            catmull_tube(body, [t_p0, t_p1, t_p2], [(0.015, 0.015), (0.013, 0.013), (0.010, 0.010)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
            body.sphere(t_p2, 0.010, 0.010, 0.010, "main", segs=8, rings=4)

    if is_hypno:
        body.tag = "fx_a"
        with mat_slot(body, "metal"):
            pend_top = Vector(pend_top_tup)
            # Pinched cord knot embedded firmly between thumb & index -> taut cord -> bail clasp -> gleaming faceted silver-gold ring
            body.sphere(pend_top, 0.017, 0.017, 0.017, "pend_gold", segs=10, rings=5)
            ring_r = 0.088
            ring_tube_r = 0.019
            ring_c = pend_top + Vector((0.0, -0.006, -0.325))
            bail_c = ring_c + Vector((0.0, 0.0, ring_r + 0.014))
            catmull_tube(
                body,
                [pend_top, pend_top.lerp(bail_c, 0.5), bail_c],
                [(0.0095, 0.0095), (0.009, 0.009), (0.0105, 0.0105)],
                segs=8,
                samples=2,
                pal_fn="pend_cord",
                cap_start="pend_cord",
                cap_end="pend_gold",
            )
            # Sculpted silver-gold clasp collar & bail bead gripping the top of the ring solidly
            body.sphere(bail_c, 0.022, 0.020, 0.026, "pend_gold", segs=10, rings=6)
            body.sphere(bail_c + Vector((0.0, 0.0, -0.014)), 0.016, 0.018, 0.014, "pend_rim", segs=8, rings=4)
            # Gleaming 8-faceted beveled silver-gold RING (open center torus, zero floating!)
            fwd_n = Vector((0.36, -0.933, 0.0)).normalized()
            side_n = Vector((0.933, 0.36, 0.0)).normalized()
            up_n = Vector((0.0, 0.0, 1.0))
            n_ring = 24
            ring_prof = [
                (1.00, 0.36),
                (0.70, 0.88),
                (0.00, 1.00),
                (-0.70, 0.88),
                (-1.00, 0.36),
                (-0.70, -0.88),
                (0.00, -1.00),
                (0.70, -0.88),
            ]
            pend_rings = []
            for k in range(n_ring):
                phi = 2.0 * math.pi * k / n_ring
                rad_dir = side_n * math.cos(phi) + up_n * math.sin(phi)
                c_k = ring_c + rad_dir * ring_r
                pend_rings.append([
                    c_k + rad_dir * (ring_tube_r * dr) + fwd_n * (ring_tube_r * 0.84 * df)
                    for dr, df in ring_prof
                ])
            _closed_torus_loft(
                pend_rings,
                lambda _k, i: "pend_gold" if i in (0, 2, 4, 6) else ("pend_silver" if i in (1, 3) else "pend_rim"),
            )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        if is_hypno:
            # Sinuous poised Hypno legs with dynamic bent knees & 3-toed feet
            body.tag = tag
            hip_x_h = 0.142
            fx_h = hip_x_h * 1.12 * side
            knee_pt = Vector((hip_x_h * 1.06 * side, -0.070, hip_z * 0.56))
            body.sphere((hip_x_h * 0.86 * side, 0.022, hip_z), 0.092, 0.092, 0.088, "main", segs=10, rings=6)
            catmull_tube(
                body,
                [
                    (hip_x_h * 0.90 * side, 0.022, hip_z),
                    knee_pt,
                    (fx_h, 0.014, 0.044),
                ],
                [(0.086, 0.088), (0.068, 0.070), (0.048, 0.050)],
                segs=12,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(knee_pt + Vector((0.0, -0.014, 0.0)), 0.052, 0.054, 0.050, "main", segs=8, rings=5)
            arched_paw(body, fx_h, -0.044, 0.0, 0.132, 0.192, 0.058, "main", pal_claw="claw_ivory", claw_count=3)
        else:
            # Chunky chocolate-brown tapir thighs & sturdy 2-toed tapir feet
            body.tag = tag
            hip_x_d = 0.168
            fx_d = hip_x_d * 1.07 * side
            body.sphere((hip_x_d * 0.86 * side, 0.018, hip_z + 0.020), 0.132, 0.132, 0.120, "dark", segs=10, rings=6)
            catmull_tube(
                body,
                [
                    (hip_x_d * 0.90 * side, 0.018, hip_z + 0.020),
                    (hip_x_d * 1.02 * side, -0.024, hip_z * 0.56),
                    (fx_d, 0.008, 0.055),
                ],
                [(0.126, 0.128), (0.098, 0.102), (0.082, 0.086)],
                segs=12,
                samples=3,
                pal_fn="dark",
                cap_start="dark",
                cap_end="dark",
            )
            arched_paw(body, fx_d, -0.048, 0.0, 0.168, 0.216, 0.074, "dark", pal_claw="choc_dk", claw_count=2, claw_len=0.040, claw_r=0.022)

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.07, top_z)),
        ("Head", "Body", (0.0, -0.07, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, hip_z + 0.04), (0.0, 0.32, hip_z + 0.08)),
        ("Arm.L", "Body", (0.195 if is_hypno else 0.215, -0.035 if is_hypno else -0.055, top_z - 0.105), pend_top_tup if is_hypno else (0.310, -0.405, top_z - 0.050)),
        ("Arm.R", "Body", (-(0.195 if is_hypno else 0.215), -0.035 if is_hypno else -0.055, top_z - 0.105), (-0.345, -0.345, top_z + 0.060) if is_hypno else (-0.310, -0.405, top_z - 0.015)),
        ("Leg.L", "Root", (0.142 if is_hypno else 0.168, 0.0, hip_z), (0.142 if is_hypno else 0.168, -0.04, 0.02)),
        ("Leg.R", "Root", (-(0.142 if is_hypno else 0.168), 0.0, hip_z), (-(0.142 if is_hypno else 0.168), -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 15 & 16. krabbyjoe (#098) & kinglerjoe (#099)
# Robust faceted two-tone armored crab carapace, sturdy segmented legs, & Kingler's giant left crusher claw
# --------------------------------------------------------------------------------------
def _build_kingler_v23(spec: dict):
    """Armored crustacean boss Kingler (#099): colossal left crusher claw with serrated teeth, 5-spike crimson crown, grounded legs."""
    rx, ry, rz, cz = 0.445, 0.305, 0.268, 0.375
    flush_c = (0.0, -0.030, cz + rz * 0.03)
    flush_r = (rx * 0.78, ry * 0.94, rz * 0.80)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "shell_red": "#ea5c26",
            "shell_hi": "#f7884e",
            "shell_dk": "#b43912",
            "crown_red": "#d83e18",
            "belly_crm": "#f4e5cd",
            "belly_lt": "#fbf3e4",
            "belly_dk": "#d2bc9b",
            "leg_crm": "#ede0cb",
            "leg_dk": "#b9aa95",
            "claw_mouth": "#4e1e13",
            "claw_tip": "#fdf5e4",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.68, 0.66),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    body.tag = "body"
    with mat_slot(body, "gloss"):
        # 1) Armored two-tone carapace (vermilion-orange dome over cream belly/jaw)
        crab_sec = core.Sec(
            [
                (cz - rz * 0.94, 0.014, rx * 0.58, ry * 0.58, ry * 0.64),
                (cz - rz * 0.66, 0.008, rx * 0.86, ry * 0.82, ry * 0.88),
                (cz - rz * 0.26, 0.004, rx * 0.98, ry * 0.92, ry * 0.98),
                (cz + rz * 0.02, 0.002, rx * 1.07, ry * 0.99, ry * 1.06),
                (cz + rz * 0.28, 0.006, rx * 1.03, ry * 0.95, ry * 1.03),
                (cz + rz * 0.56, 0.014, rx * 0.85, ry * 0.78, ry * 0.84),
                (cz + rz * 0.82, 0.020, rx * 0.56, ry * 0.52, ry * 0.56),
                (cz + rz * 0.98, 0.026, rx * 0.28, ry * 0.26, ry * 0.28),
                (cz + rz * 1.04, 0.028, rx * 0.12, ry * 0.11, ry * 0.13),
            ],
            pf=0.90,
            pb=1.0,
        )
        body.loft(
            [crab_sec.ring(z, 22) for z in crab_sec.z],
            lambda k, _i: "belly_dk" if k == 0 else ("belly_crm" if k <= 2 else ("shell_hi" if k >= 6 else "shell_red")),
            cap_start="belly_dk",
            cap_end="shell_hi",
        )

        # Beveled dorsal carapace crest & lateral armored carapace plates
        body.sphere((0.0, 0.04, cz + rz * 0.72), rx * 0.48, ry * 0.52, rz * 0.22, "shell_hi", segs=12, rings=6)
        for side in (1, -1):
            for ang_deg, sc_r, pk in ((68, 0.078, "shell_red"), (92, 0.088, "shell_hi"), (116, 0.072, "shell_red")):
                a = math.radians(ang_deg)
                bx = math.sin(a) * rx * 0.86 * side
                by = -math.cos(a) * ry * 0.84
                bz = cz + rz * 0.06
                tx = math.sin(a) * (rx * 1.20) * side
                ty = -math.cos(a) * (ry * 1.05)
                tz = cz + rz * 0.18
                body.cone((bx, by, bz), (tx, ty, tz), (sc_r, sc_r * 0.62), pk, segs=6, r_tip=0.010)

            # Sculpted cream-tan cheek-jaw flare framing outer corners of Joe's face cleanly
            fang_pts = [
                Vector((rx * 0.58 * side, -ry * 0.72, cz - rz * 0.36)),
                Vector((rx * 0.74 * side, -ry * 0.74, cz - rz * 0.16)),
                Vector((rx * 0.74 * side, -ry * 0.72, cz + rz * 0.18)),
            ]
            catmull_tube(
                body,
                fang_pts,
                [(0.056, 0.044), (0.048, 0.036), (0.014, 0.012)],
                segs=7,
                samples=2,
                pal_fn=lambda k, _i: "belly_lt" if k >= 3 else "belly_crm",
                cap_start="belly_dk",
                cap_end="belly_lt",
            )

        # Crisp sculpted cream-tan serrated lower jaw carapace cleanly below Joe's chin (zero face clipping)
        catmull_tube(
            body,
            [
                Vector((-0.26, -ry * 0.74, cz - rz * 0.40)),
                Vector((-0.14, -ry * 0.89, cz - rz * 0.56)),
                Vector((0.0, -ry * 0.94, cz - rz * 0.59)),
                Vector((0.14, -ry * 0.89, cz - rz * 0.56)),
                Vector((0.26, -ry * 0.74, cz - rz * 0.40)),
            ],
            [(0.042, 0.034), (0.038, 0.032), (0.038, 0.032), (0.038, 0.032), (0.042, 0.034)],
            segs=7,
            samples=2,
            pal_fn="belly_crm",
            cap_start="belly_dk",
            cap_end="belly_dk",
        )
        for jx_off, jh, fang_w in (
            (-0.185, 0.072, 0.044),
            (-0.105, 0.058, 0.040),
            (-0.038, 0.054, 0.036),
            (0.038, 0.054, 0.036),
            (0.105, 0.058, 0.040),
            (0.185, 0.072, 0.044),
        ):
            jb = Vector((jx_off, -ry * 0.90, cz - rz * 0.60))
            jt = Vector((jx_off * 1.08, -ry * 0.98, cz - rz * 0.58 + jh))
            body.cone(jb, jt, fang_w, "belly_lt", segs=5, r_tip=0.008)

        # Dramatic jagged 5-spike crimson royal carapace crown sweeping across upper dome
        for ang_deg, h_sp, rx_sp, ry_sp, pk in (
            (-44, 0.23, 0.072, 0.044, "crown_red"),
            (-22, 0.30, 0.080, 0.048, "shell_red"),
            (0, 0.36, 0.088, 0.052, "shell_hi"),
            (22, 0.30, 0.080, 0.048, "shell_red"),
            (44, 0.23, 0.072, 0.044, "crown_red"),
        ):
            a = math.radians(ang_deg)
            p_base = Vector((math.sin(a) * 0.21, -0.035, cz + rz * 0.56))
            p_tip = Vector((math.sin(a) * 0.35, 0.015, cz + rz * 0.58 + h_sp))
            body.cone(p_base, p_tip, (rx_sp, ry_sp), pk, segs=6, up_hint=Vector((0.0, -1.0, 0.0)), r_tip=0.010)

    # 2) 4 beefy articulated armored crab legs grounded solidly on Z=0
    leg_sc = 1.22
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        for y_off, tip_y in ((-0.095, -0.22), (0.110, 0.24)):
            body.tag = "body"
            sock = Vector((rx * 0.72 * side, y_off, cz - rz * 0.30))
            body.sphere(sock, 0.088 * leg_sc, 0.088 * leg_sc, 0.082 * leg_sc, "belly_dk", segs=8, rings=5)

            body.tag = tag
            p0 = Vector((rx * 0.74 * side, y_off, cz - rz * 0.30))
            p1 = Vector(((rx + 0.15 * leg_sc) * side, y_off + tip_y * 0.32, cz + 0.03))
            p2 = Vector(((rx + 0.24 * leg_sc) * side, y_off + tip_y * 0.72, cz * 0.44))
            p3 = Vector(((rx + 0.28 * leg_sc) * side, y_off + tip_y, 0.002))

            with mat_slot(body, "matte"):
                # Beefy cream-tan armored femur (merus) with clean joint shading
                catmull_tube(
                    body,
                    [p0, (p0 + p1) * 0.52 + Vector((0.0, 0.0, 0.016)), p1],
                    [(0.062 * leg_sc, 0.060 * leg_sc), (0.056 * leg_sc, 0.056 * leg_sc), (0.050 * leg_sc, 0.050 * leg_sc)],
                    segs=8,
                    samples=1,
                    pal_fn=lambda k, _i: "leg_dk" if k == 0 else "leg_crm",
                    cap_start="belly_dk",
                    cap_end="leg_crm",
                )
                # Heavy armored knee joint collar
                body.sphere(p1, 0.064 * leg_sc, 0.064 * leg_sc, 0.060 * leg_sc, "belly_lt", segs=8, rings=5)
                # Muscular cream-tan carpus/shin sweeping down to ankle
                catmull_tube(
                    body,
                    [p1, (p1 + p2) * 0.5 + Vector((0.016 * side, 0.0, 0.0)), p2],
                    [(0.052 * leg_sc, 0.052 * leg_sc), (0.048 * leg_sc, 0.048 * leg_sc), (0.042 * leg_sc, 0.042 * leg_sc)],
                    segs=8,
                    samples=1,
                    pal_fn="leg_crm",
                    cap_start="leg_crm",
                    cap_end="leg_dk",
                )
                # Ankle cuff & grounded dactyl foot planted solidly at Z=0
                body.sphere(p2, 0.050 * leg_sc, 0.050 * leg_sc, 0.048 * leg_sc, "belly_lt", segs=8, rings=5)
                catmull_tube(
                    body,
                    [p2, p2.lerp(p3, 0.55) + Vector((0.014 * side, 0.0, 0.0)), p3],
                    [(0.042 * leg_sc, 0.042 * leg_sc), (0.030 * leg_sc, 0.028 * leg_sc), (0.014 * leg_sc, 0.014 * leg_sc)],
                    segs=7,
                    samples=1,
                    pal_fn=lambda k, _i: "leg_crm" if k <= 1 else "belly_lt",
                    cap_start="leg_crm",
                    cap_end="belly_lt",
                )
                spur_tip = Vector((p3.x - 0.046 * leg_sc * side, p3.y + tip_y * 0.14, 0.004))
                body.cone(p2.lerp(p3, 0.55), spur_tip, 0.024 * leg_sc, "leg_dk", segs=6, r_tip=0.008 * leg_sc)

    def _sculpt_kingler_crusher(wr: Vector, side: int):
        """Sculpt Kingler's monumental heavily-armored left crusher claw with serrated ivory teeth."""
        with mat_slot(body, "gloss"):
            # Monumental armored palm + hooked fixed upper crusher jaw (propodus)
            palm_pts = [
                wr,
                wr + Vector((0.068 * side, -0.032, 0.145)),
                wr + Vector((0.125 * side, -0.058, 0.340)),
                wr + Vector((0.065 * side, -0.092, 0.510)),
                wr + Vector((-0.110 * side, -0.118, 0.535)),
                wr + Vector((-0.245 * side, -0.125, 0.425)),
            ]
            palm_rads = [
                (0.110, 0.096),
                (0.205, 0.155),
                (0.200, 0.148),
                (0.152, 0.115),
                (0.088, 0.072),
                (0.024, 0.022),
            ]
            catmull_tube(
                body,
                palm_pts,
                palm_rads,
                segs=10,
                samples=3,
                pal_fn=lambda k, i: "shell_hi" if (k >= 6 and i in (0, 1, 9)) else ("shell_dk" if k <= 1 else "shell_red"),
                cap_start="shell_dk",
                cap_end="shell_hi",
            )

            # Hinged movable lower jaw (dactylus) with armored joint boss
            hinge_c = wr + Vector((-0.078 * side, -0.048, 0.115))
            body.sphere(hinge_c, 0.096, 0.084, 0.092, "shell_dk", segs=8, rings=5)
            jaw_pts = [
                hinge_c,
                wr + Vector((-0.155 * side, -0.086, 0.235)),
                wr + Vector((-0.175 * side, -0.114, 0.355)),
                wr + Vector((-0.115 * side, -0.126, 0.420)),
            ]
            jaw_rads = [
                (0.108, 0.090),
                (0.096, 0.078),
                (0.068, 0.058),
                (0.024, 0.020),
            ]
            catmull_tube(
                body,
                jaw_pts,
                jaw_rads,
                segs=9,
                samples=3,
                pal_fn=lambda k, _i: "shell_hi" if k >= 5 else "shell_red",
                cap_start="shell_dk",
                cap_end="shell_hi",
            )

            # Recessed dark-maroon inner crusher throat cavity
            throat_c = wr + Vector((-0.020 * side, -0.046, 0.205))
            body.sphere(throat_c, 0.092, 0.072, 0.105, "claw_mouth", segs=8, rings=4)

            # Bold outer carapace crest spines along colossal crusher outer ridge
            for kz, slen in ((0.155, 0.155), (0.285, 0.185), (0.415, 0.145)):
                body.cone(
                    wr + Vector((0.155 * side, -0.040, kz)),
                    wr + Vector((0.155 * side + slen * side, -0.032, kz + 0.065)),
                    0.068,
                    "shell_hi",
                    segs=6,
                    r_tip=0.014,
                )

            # Bold interlocking serrated ivory crushing teeth across the crusher jaw gape
            for tp, dir_v, t_rad, t_len in (
                (palm_pts[2] + Vector((-0.088 * side, -0.055, 0.015)), Vector((-0.88 * side, -0.26, -0.24)), 0.046, 0.092),
                (palm_pts[3] + Vector((-0.068 * side, -0.048, -0.015)), Vector((-0.78 * side, -0.26, -0.46)), 0.052, 0.102),
                (palm_pts[4] + Vector((-0.020 * side, -0.036, -0.038)), Vector((-0.34 * side, -0.22, -0.88)), 0.044, 0.088),
                (jaw_pts[1] + Vector((0.048 * side, -0.040, 0.020)), Vector((0.86 * side, -0.22, 0.34)), 0.046, 0.088),
                (jaw_pts[2] + Vector((0.036 * side, -0.034, 0.018)), Vector((0.76 * side, -0.22, 0.54)), 0.040, 0.078),
            ):
                dv = dir_v.normalized()
                body.cone(tp - dv * 0.015, tp + dv * t_len, t_rad, "claw_tip", segs=5, r_tip=0.010)

    def _sculpt_kingler_small_pincer(wr: Vector, side: int):
        """Sculpt Kingler's visibly smaller, nimble right pincer claw preserving Gen-1 asymmetry."""
        sc = 0.88
        with mat_slot(body, "gloss"):
            palm_pts = [
                wr,
                wr + Vector((0.042 * sc * side, -0.024 * sc, 0.095 * sc)),
                wr + Vector((0.072 * sc * side, -0.042 * sc, 0.215 * sc)),
                wr + Vector((0.032 * sc * side, -0.068 * sc, 0.315 * sc)),
                wr + Vector((-0.072 * sc * side, -0.088 * sc, 0.325 * sc)),
                wr + Vector((-0.145 * sc * side, -0.095 * sc, 0.258 * sc)),
            ]
            palm_rads = [
                (0.066 * sc, 0.060 * sc),
                (0.118 * sc, 0.092 * sc),
                (0.112 * sc, 0.084 * sc),
                (0.084 * sc, 0.064 * sc),
                (0.048 * sc, 0.040 * sc),
                (0.014 * sc, 0.014 * sc),
            ]
            catmull_tube(
                body,
                palm_pts,
                palm_rads,
                segs=10,
                samples=3,
                pal_fn=lambda k, i: "shell_hi" if (k >= 6 and i in (0, 1, 9)) else ("shell_dk" if k <= 1 else "shell_red"),
                cap_start="shell_dk",
                cap_end="shell_hi",
            )
            thumb_pts = [
                wr + Vector((-0.035 * sc * side, -0.028 * sc, 0.065 * sc)),
                wr + Vector((-0.082 * sc * side, -0.056 * sc, 0.135 * sc)),
                wr + Vector((-0.098 * sc * side, -0.082 * sc, 0.205 * sc)),
                wr + Vector((-0.062 * sc * side, -0.092 * sc, 0.245 * sc)),
            ]
            thumb_rads = [
                (0.068 * sc, 0.058 * sc),
                (0.058 * sc, 0.048 * sc),
                (0.038 * sc, 0.034 * sc),
                (0.014 * sc, 0.012 * sc),
            ]
            catmull_tube(
                body,
                thumb_pts,
                thumb_rads,
                segs=8,
                samples=3,
                pal_fn=lambda k, _i: "shell_hi" if k >= 5 else "shell_red",
                cap_start="shell_dk",
                cap_end="shell_hi",
            )

    # 3) Beefy articulated armored crab arms & asymmetric claws
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((rx * 0.76 * side, -0.02, cz + 0.02))
        body.sphere(sh, 0.088, 0.086, 0.080, "belly_dk", segs=8, rings=5)

        body.tag = tag
        is_crusher = side == 1
        el = Vector(((rx + (0.19 if is_crusher else 0.16)) * side, -0.08, cz + 0.09))
        wr = Vector(((rx + (0.28 if is_crusher else 0.21)) * side, -0.17 if is_crusher else -0.13, cz + (0.16 if is_crusher else 0.18)))
        arm_r = 0.082 if is_crusher else 0.050

        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh, el, wr],
                [(arm_r * 0.85, arm_r * 0.85), (arm_r * 0.92, arm_r * 0.90), (arm_r * 1.15, arm_r * 1.08)],
                segs=8,
                samples=2,
                pal_fn="leg_crm",
                cap_start="belly_dk",
                cap_end="leg_dk",
            )
            body.sphere(el, arm_r * 1.04, arm_r * 1.04, arm_r * 0.98, "belly_lt", segs=8, rings=5)
            body.sphere(wr, arm_r * 1.18, arm_r * 1.10, arm_r * 1.08, "belly_lt", segs=8, rings=5)

        if is_crusher:
            _sculpt_kingler_crusher(wr, side)
        else:
            _sculpt_kingler_small_pincer(wr, side)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, cz)),
        ("Body", "Root", (0.0, 0.0, cz), (0.0, -0.02, cz + 0.14)),
        ("Head", "Body", (0.0, -0.04, cz), (0.0, -0.10, cz + 0.14)),
        ("Tail", "Body", (0.0, 0.16, cz), (0.0, 0.34, cz)),
        ("Arm.L", "Body", (rx * 0.76, -0.02, cz + 0.02), (rx + 0.28, -0.17, cz + 0.48)),
        ("Arm.R", "Body", (-rx * 0.76, -0.02, cz + 0.02), (-rx - 0.21, -0.13, cz + 0.32)),
        ("Leg.L", "Root", (rx * 0.72, 0.0, cz - rz * 0.30), (rx + 0.34, 0.0, 0.02)),
        ("Leg.R", "Root", (-rx * 0.72, 0.0, cz - rz * 0.30), (-rx - 0.34, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="crab", face_target=flush_c)


def build_crab_v23(spec: dict):
    # Strictly preserve v51 Kingler! This function upgrades krabbyjoe ONLY.
    if spec["id"] == "kinglerjoe":
        return _build_kingler_v23(spec)
    rx, ry, rz, cz = 0.365, 0.258, 0.232, 0.320
    flush_c = (0.0, -0.024, cz + rz * 0.05)
    flush_r = (rx * 0.82, ry * 0.96, rz * 0.86)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "shell_red": "#ea642c",
            "shell_hi": "#f78d54",
            "shell_dk": "#b83e16",
            "crown_red": "#df481e",
            "belly_crm": "#f4e5cd",
            "belly_lt": "#fbf3e4",
            "belly_dk": "#d4bfa0",
            "leg_crm": "#ece0cc",
            "leg_dk": "#b8aa96",
            "claw_mouth": "#522216",
            "claw_tip": "#fdf4e2",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.70, 0.68),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    body.tag = "body"
    with mat_slot(body, "gloss"):
        # 1) Faceted vermilion-orange upper dome carapace over cream lower jaw/belly
        crab_sec = core.Sec(
            [
                (cz - rz * 0.94, 0.014, rx * 0.58, ry * 0.58, ry * 0.64),
                (cz - rz * 0.66, 0.008, rx * 0.86, ry * 0.82, ry * 0.88),
                (cz - rz * 0.24, 0.004, rx * 0.98, ry * 0.92, ry * 0.98),
                (cz + rz * 0.04, 0.002, rx * 1.08, ry * 1.00, ry * 1.07),
                (cz + rz * 0.30, 0.006, rx * 1.03, ry * 0.95, ry * 1.03),
                (cz + rz * 0.58, 0.014, rx * 0.85, ry * 0.78, ry * 0.84),
                (cz + rz * 0.84, 0.020, rx * 0.56, ry * 0.52, ry * 0.56),
                (cz + rz * 0.98, 0.026, rx * 0.28, ry * 0.26, ry * 0.28),
                (cz + rz * 1.04, 0.028, rx * 0.12, ry * 0.11, ry * 0.13),
            ],
            pf=0.90,
            pb=1.0,
        )
        body.loft(
            [crab_sec.ring(z, 22) for z in crab_sec.z],
            lambda k, _i: "belly_dk" if k == 0 else ("belly_crm" if k <= 2 else ("shell_hi" if k >= 6 else "shell_red")),
            cap_start="belly_dk",
            cap_end="shell_hi",
        )

        # Crisp dorsal carapace ridge & beveled lateral scalloped shell plates (strictly symmetric)
        body.sphere((0.0, 0.04, cz + rz * 0.74), rx * 0.46, ry * 0.50, rz * 0.22, "shell_hi", segs=12, rings=6)
        for side in (1, -1):
            for ang_deg, sc_r, pk in ((68, 0.072, "shell_red"), (92, 0.082, "shell_hi"), (116, 0.068, "shell_red")):
                a = math.radians(ang_deg)
                bx = math.sin(a) * rx * 0.86 * side
                by = -math.cos(a) * ry * 0.84
                bz = cz + rz * 0.06
                tx = math.sin(a) * (rx * 1.20) * side
                ty = -math.cos(a) * (ry * 1.05)
                tz = cz + rz * 0.18
                body.cone((bx, by, bz), (tx, ty, tz), (sc_r, sc_r * 0.62), pk, segs=6, r_tip=0.010)

            # Sculpted cream cheek-jaw flares framing outer corners of Joe's face cleanly
            fang_pts = [
                Vector((rx * 0.58 * side, -ry * 0.72, cz - rz * 0.34)),
                Vector((rx * 0.74 * side, -ry * 0.74, cz - rz * 0.14)),
                Vector((rx * 0.74 * side, -ry * 0.72, cz + rz * 0.20)),
            ]
            catmull_tube(
                body,
                fang_pts,
                [(0.048, 0.038), (0.042, 0.032), (0.012, 0.010)],
                segs=7,
                samples=2,
                pal_fn=lambda k, _i: "belly_lt" if k >= 3 else "belly_crm",
                cap_start="belly_dk",
                cap_end="belly_lt",
            )

        # Sculpted cream lower jaw/mouth carapace with serrated edge cleanly below Joe's chin (ZERO face clipping)
        catmull_tube(
            body,
            [
                Vector((-0.215, -ry * 0.74, cz - rz * 0.38)),
                Vector((-0.115, -ry * 0.89, cz - rz * 0.54)),
                Vector((0.0, -ry * 0.94, cz - rz * 0.57)),
                Vector((0.115, -ry * 0.89, cz - rz * 0.54)),
                Vector((0.215, -ry * 0.74, cz - rz * 0.38)),
            ],
            [(0.036, 0.030), (0.032, 0.028), (0.032, 0.028), (0.032, 0.028), (0.036, 0.030)],
            segs=7,
            samples=2,
            pal_fn="belly_crm",
            cap_start="belly_dk",
            cap_end="belly_dk",
        )
        for jx_off, jh, fang_w in (
            (-0.148, 0.054, 0.034),
            (-0.086, 0.044, 0.030),
            (-0.030, 0.040, 0.026),
            (0.030, 0.040, 0.026),
            (0.086, 0.044, 0.030),
            (0.148, 0.054, 0.034),
        ):
            jb = Vector((jx_off, -ry * 0.90, cz - rz * 0.58))
            jt = Vector((jx_off * 1.06, -ry * 0.96, cz - rz * 0.56 + jh))
            body.cone(jb, jt, fang_w, "belly_lt", segs=5, r_tip=0.007)

        # Krabby's twin faceted vermilion brow horns with sculpted socket collars above dome
        for side in (1, -1):
            body.sphere((side * 0.146, -0.084, cz + rz * 0.56), 0.052, 0.046, 0.038, "shell_dk", segs=8, rings=4)
            catmull_tube(
                body,
                [
                    Vector((side * 0.146, -0.086, cz + rz * 0.52)),
                    Vector((side * 0.178, -0.098, cz + rz * 0.88)),
                    Vector((side * 0.206, -0.094, cz + rz * 1.24)),
                ],
                [(0.046, 0.042), (0.034, 0.032), (0.014, 0.012)],
                segs=8,
                samples=2,
                pal_fn=lambda k, _i: "shell_red" if k <= 2 else "shell_hi",
                cap_start="shell_dk",
                cap_end="shell_hi",
            )

    # 2) 4 sturdy jointed cream-and-vermilion crab legs grounded solidly on Z=0
    leg_sc = 1.06
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        for y_off, tip_y in ((-0.090, -0.21), (0.105, 0.22)):
            body.tag = "body"
            sock = Vector((rx * 0.72 * side, y_off, cz - rz * 0.28))
            body.sphere(sock, 0.084 * leg_sc, 0.084 * leg_sc, 0.078 * leg_sc, "shell_dk", segs=8, rings=5)

            body.tag = tag
            p0 = Vector((rx * 0.74 * side, y_off, cz - rz * 0.28))
            p1 = Vector(((rx + 0.145 * leg_sc) * side, y_off + tip_y * 0.32, cz + 0.025))
            p2 = Vector(((rx + 0.235 * leg_sc) * side, y_off + tip_y * 0.72, cz * 0.44))
            p3 = Vector(((rx + 0.275 * leg_sc) * side, y_off + tip_y, 0.002))

            with mat_slot(body, "gloss"):
                # Vermilion-orange armored upper femur (merus) matching Gen-1 Krabby palette
                catmull_tube(
                    body,
                    [p0, (p0 + p1) * 0.52 + Vector((0.0, 0.0, 0.016)), p1],
                    [(0.056 * leg_sc, 0.056 * leg_sc), (0.050 * leg_sc, 0.052 * leg_sc), (0.044 * leg_sc, 0.046 * leg_sc)],
                    segs=8,
                    samples=1,
                    pal_fn=lambda k, i: "shell_hi" if i in (1, 2, 3) else ("shell_dk" if k == 0 else "shell_red"),
                    cap_start="shell_dk",
                    cap_end="shell_red",
                )
            with mat_slot(body, "matte"):
                # Cream-tan knee joint collar & muscular lower carpus/dactyl grounded on Z=0
                body.sphere(p1, 0.058 * leg_sc, 0.058 * leg_sc, 0.054 * leg_sc, "belly_lt", segs=8, rings=5)
                catmull_tube(
                    body,
                    [p1, (p1 + p2) * 0.5 + Vector((0.015 * side, 0.0, 0.0)), p2],
                    [(0.048 * leg_sc, 0.048 * leg_sc), (0.044 * leg_sc, 0.044 * leg_sc), (0.038 * leg_sc, 0.038 * leg_sc)],
                    segs=8,
                    samples=1,
                    pal_fn="leg_crm",
                    cap_start="leg_crm",
                    cap_end="leg_dk",
                )
                body.sphere(p2, 0.046 * leg_sc, 0.046 * leg_sc, 0.044 * leg_sc, "belly_lt", segs=8, rings=5)
                catmull_tube(
                    body,
                    [p2, p2.lerp(p3, 0.55) + Vector((0.012 * side, 0.0, 0.0)), p3],
                    [(0.038 * leg_sc, 0.038 * leg_sc), (0.028 * leg_sc, 0.026 * leg_sc), (0.013 * leg_sc, 0.013 * leg_sc)],
                    segs=7,
                    samples=1,
                    pal_fn=lambda k, _i: "leg_crm" if k <= 1 else "belly_lt",
                    cap_start="leg_crm",
                    cap_end="belly_lt",
                )
                spur_tip = Vector((p3.x - 0.044 * leg_sc * side, p3.y + tip_y * 0.14, 0.004))
                body.cone(p2.lerp(p3, 0.55), spur_tip, 0.022 * leg_sc, "leg_dk", segs=6, r_tip=0.007 * leg_sc)

    def _sculpt_krabby_pincer(wr: Vector, side: int, sc: float):
        """Beefy faceted symmetric crimson-vermilion crab pincer with sharp inner claw notches."""
        with mat_slot(body, "gloss"):
            # Beefy broad armored palm + hooked fixed upper jaw (propodus) with crisp open pincer gape
            palm_pts = [
                wr,
                wr + Vector((0.048 * sc * side, -0.022 * sc, 0.098 * sc)),
                wr + Vector((0.084 * sc * side, -0.042 * sc, 0.220 * sc)),
                wr + Vector((0.042 * sc * side, -0.066 * sc, 0.324 * sc)),
                wr + Vector((-0.066 * sc * side, -0.084 * sc, 0.342 * sc)),
                wr + Vector((-0.142 * sc * side, -0.090 * sc, 0.285 * sc)),
            ]
            palm_rads = [
                (0.074 * sc, 0.066 * sc),
                (0.136 * sc, 0.104 * sc),
                (0.130 * sc, 0.098 * sc),
                (0.096 * sc, 0.074 * sc),
                (0.056 * sc, 0.046 * sc),
                (0.015 * sc, 0.014 * sc),
            ]
            catmull_tube(
                body,
                palm_pts,
                palm_rads,
                segs=10,
                samples=3,
                pal_fn=lambda k, i: "shell_hi" if (k >= 6 and i in (0, 1, 9)) else ("shell_dk" if k <= 1 else "shell_red"),
                cap_start="shell_dk",
                cap_end="shell_hi",
            )

            # Hinged movable opposing inner thumb (dactylus) with sculpted joint boss & open crescent gap
            hinge_c = wr + Vector((-0.044 * sc * side, -0.032 * sc, 0.072 * sc))
            body.sphere(hinge_c, 0.062 * sc, 0.056 * sc, 0.060 * sc, "shell_dk", segs=8, rings=5)
            thumb_pts = [
                hinge_c,
                wr + Vector((-0.096 * sc * side, -0.060 * sc, 0.146 * sc)),
                wr + Vector((-0.114 * sc * side, -0.082 * sc, 0.214 * sc)),
                wr + Vector((-0.078 * sc * side, -0.090 * sc, 0.252 * sc)),
            ]
            thumb_rads = [
                (0.070 * sc, 0.060 * sc),
                (0.062 * sc, 0.052 * sc),
                (0.042 * sc, 0.036 * sc),
                (0.015 * sc, 0.013 * sc),
            ]
            catmull_tube(
                body,
                thumb_pts,
                thumb_rads,
                segs=8,
                samples=3,
                pal_fn=lambda k, _i: "shell_hi" if k >= 5 else "shell_red",
                cap_start="shell_dk",
                cap_end="shell_hi",
            )

            # Recessed dark-maroon inner pincer throat shadow inside the crescent jaw cleft
            throat_c = wr + Vector((-0.012 * sc * side, -0.030 * sc, 0.130 * sc))
            body.sphere(throat_c, 0.056 * sc, 0.044 * sc, 0.064 * sc, "claw_mouth", segs=8, rings=4)

            # Crisp sharp inner claw notches & serrated ivory-cream pincer teeth inside the jaw gape
            for tp, dir_v, t_rad, t_len in (
                (palm_pts[2] + Vector((-0.054 * sc * side, -0.040 * sc, 0.008 * sc)), Vector((-0.86 * side, -0.24, -0.26)), 0.026 * sc, 0.052 * sc),
                (palm_pts[3] + Vector((-0.042 * sc * side, -0.034 * sc, -0.010 * sc)), Vector((-0.76 * side, -0.24, -0.46)), 0.028 * sc, 0.056 * sc),
                (thumb_pts[1] + Vector((0.030 * sc * side, -0.028 * sc, 0.012 * sc)), Vector((0.86 * side, -0.22, 0.34)), 0.024 * sc, 0.048 * sc),
                (thumb_pts[2] + Vector((0.022 * sc * side, -0.022 * sc, 0.012 * sc)), Vector((0.74 * side, -0.22, 0.54)), 0.020 * sc, 0.040 * sc),
            ):
                dv = dir_v.normalized()
                body.cone(tp - dv * 0.008, tp + dv * t_len, t_rad, "claw_tip", segs=5, r_tip=0.006 * sc)

    # 3) Beefy symmetric articulated crab arms & proud crimson-vermilion pincers
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((rx * 0.76 * side, -0.02, cz + 0.01))
        body.sphere(sh, 0.082, 0.080, 0.076, "belly_dk", segs=8, rings=5)

        body.tag = tag
        sc = 1.24
        el = Vector(((rx + 0.17) * side, -0.08, cz + 0.08))
        wr = Vector(((rx + 0.23) * side, -0.14, cz + 0.18))

        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh, el, wr],
                [(0.054, 0.054), (0.050, 0.050), (0.064, 0.058)],
                segs=8,
                samples=2,
                pal_fn=lambda k, _i: "shell_red" if k >= 3 else "leg_crm",
                cap_start="belly_dk",
                cap_end="shell_dk",
            )
            body.sphere(el, 0.062, 0.062, 0.058, "belly_lt", segs=8, rings=5)
            body.sphere(wr, 0.068, 0.062, 0.062, "shell_dk", segs=8, rings=5)

        _sculpt_krabby_pincer(wr, side, sc)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, cz)),
        ("Body", "Root", (0.0, 0.0, cz), (0.0, -0.02, cz + 0.14)),
        ("Head", "Body", (0.0, -0.04, cz), (0.0, -0.10, cz + 0.14)),
        ("Tail", "Body", (0.0, 0.16, cz), (0.0, 0.34, cz)),
        ("Arm.L", "Body", (rx * 0.76, -0.02, cz + 0.01), (rx + 0.23, -0.14, cz + 0.36)),
        ("Arm.R", "Body", (-rx * 0.76, -0.02, cz + 0.01), (-rx - 0.23, -0.14, cz + 0.36)),
        ("Leg.L", "Root", (rx * 0.72, 0.0, cz - rz * 0.28), (rx + 0.32, 0.0, 0.02)),
        ("Leg.R", "Root", (-rx * 0.72, 0.0, cz - rz * 0.28), (-rx - 0.32, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="crab", face_target=flush_c)


# --------------------------------------------------------------------------------------
# 17 & 18. voltorbjoe (#100) & electrodejoe (#101)
# Razor-crisp jewel-faceted Pokeball orbs, recessed gunmetal seam + chamfered rim,
# fierce V-brow plates (Voltorb) / smug brow hood + wide mischievous toothy grin (Electrode)
# --------------------------------------------------------------------------------------
def build_voltorb_family_v23(spec: dict):
    is_elec = spec["id"] == "electrodejoe"
    r = 0.392 if is_elec else 0.320
    c = (0.0, 0.0, 0.53 if is_elec else 0.47)
    face_s = (0.64, 0.56) if is_elec else (0.72, 0.58)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "orb_red": "#e4323b",
            "orb_red_hi": "#f4525a",
            "orb_red_dk": "#a81a24",
            "orb_wht": "#f5f7fb",
            "orb_wht_hi": "#ffffff",
            "orb_wht_sh": "#d6deec",
            "seam_dk": "#151923",
            "seam_mid": "#414b5f",
            "seam_rim": "#96a4ba",
            "seam_hi": "#dce5f4",
            "teeth": "#ffffff",
            "teeth_sh": "#e2e8f2",
        },
        face_mode="flush",
        flush_c=c,
        flush_r=(r, r, r),
        flush_scale=face_s,
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.015,
    )
    body.tag = "body"

    # Jewel-like flat-shaded Pokeball sphere: 28 crisp meridional cuts x 11 latitude facets per dome
    segs = 28
    top_p, bot_p = ("orb_wht", "orb_red") if is_elec else ("orb_red", "orb_wht")
    top_hi, bot_hi = ("orb_wht_hi", "orb_red_hi") if is_elec else ("orb_red_hi", "orb_wht_hi")
    top_sh, bot_sh = ("orb_wht_sh", "orb_red_dk") if is_elec else ("orb_red_dk", "orb_wht_sh")

    def _orb_pt(u: float, v: float, rad_mul: float = 1.0, extra_out: float = 0.0) -> Vector:
        cu, su = math.cos(u), math.sin(u)
        cv, sv = math.cos(v), math.sin(v)
        rr = r * rad_mul + extra_out
        return Vector((c[0] + rr * su * cv, c[1] - rr * cu * cv, c[2] + rr * sv))

    def _loft_sym(rings: list[list[Vector]], pal, closed: bool = True, cap_start: str | None = None, cap_end: str | None = None):
        """Loft rings using X=0 mirror-symmetric triangle diagonals so left/right halves match identically."""
        vr = [[body.vert(p) for p in ring] for ring in rings]
        n = len(vr[0])
        m = n if closed else n - 1
        for k, (a, b, pa, pb) in enumerate(zip(vr[:-1], vr[1:], rings[:-1], rings[1:])):
            for i in range(m):
                j = (i + 1) % n
                p_name = pal(k, i) if callable(pal) else pal
                x_mid = 0.25 * (pa[i].x + pa[j].x + pb[j].x + pb[i].x)
                if x_mid >= 0.0:
                    body.face((a[i], a[j], b[j]), p_name)
                    body.face((a[i], b[j], b[i]), p_name)
                else:
                    body.face((a[i], a[j], b[i]), p_name)
                    body.face((a[j], b[j], b[i]), p_name)
        if cap_start:
            body.face(vr[0][::-1], cap_start)
        if cap_end:
            body.face(vr[-1], cap_end)
        return vr

    def _lat_rings(lats):
        out = []
        for phi, rm in lats:
            cp, sp = math.cos(phi), math.sin(phi)
            r_xy = max(0.012, r * cp * rm)
            out.append(
                [
                    Vector((
                        c[0] + r_xy * math.sin(2.0 * math.pi * i / segs),
                        c[1] - r_xy * math.cos(2.0 * math.pi * i / segs),
                        c[2] + r * sp * rm,
                    ))
                    for i in range(segs)
                ]
            )
        return out

    degs = (86.0, 79.0, 71.0, 62.0, 52.5, 43.0, 33.5, 24.5, 16.5, 9.8, 4.8)
    bot_lats = [(-math.radians(d), 1.0) for d in degs] + [(-math.radians(4.3), 0.986), (-math.radians(4.0), 0.910)]
    top_lats = [(math.radians(4.0), 0.910), (math.radians(4.3), 0.986)] + [(math.radians(d), 1.0) for d in reversed(degs)]
    bot_rings = _lat_rings(bot_lats)
    top_rings = _lat_rings(top_lats)
    with mat_slot(body, "gloss"):
        _loft_sym(
            bot_rings,
            lambda k, _i: bot_sh if (k <= 1 or k >= len(bot_rings) - 3) else (bot_hi if k == 4 else bot_p),
            closed=True,
            cap_start=bot_sh,
            cap_end=bot_sh,
        )
        _loft_sym(
            top_rings,
            lambda k, _i: top_sh if (k <= 1 or k >= len(top_rings) - 2) else (top_hi if k in (7, 8) else top_p),
            closed=True,
            cap_start=top_sh,
            cap_end=top_hi,
        )

    # Recessed dark-gunmetal equatorial seam channel with chamfered metallic rims & inner track rib
    seam_spec = [
        (-math.radians(4.5), 0.880, "seam_dk"),
        (-math.radians(4.3), 1.006, "seam_rim"),
        (-math.radians(3.4), 1.018, "seam_hi"),
        (-math.radians(2.6), 1.010, "seam_rim"),
        (-math.radians(2.0), 0.972, "seam_mid"),
        (-math.radians(1.4), 0.938, "seam_dk"),
        (-math.radians(0.6), 0.954, "seam_mid"),
        (math.radians(0.6), 0.954, "seam_mid"),
        (math.radians(1.4), 0.938, "seam_dk"),
        (math.radians(2.0), 0.972, "seam_mid"),
        (math.radians(2.6), 1.010, "seam_rim"),
        (math.radians(3.4), 1.018, "seam_hi"),
        (math.radians(4.3), 1.006, "seam_rim"),
        (math.radians(4.5), 0.880, "seam_dk"),
    ]
    seam_rings = _lat_rings([(phi, rm) for phi, rm, _ in seam_spec])
    seam_pals = [p for _, _, p in seam_spec]
    with mat_slot(body, "metal"):
        _loft_sym(
            seam_rings,
            lambda k, _i: seam_pals[min(k + 1, len(seam_pals) - 1)],
            closed=True,
            cap_start="seam_dk",
            cap_end="seam_dk",
        )

        # Machined octagonal rear Pokeball hinge assembly + symmetric lateral bevel clasps
        clasp_specs = [
            (180.0, 0.088 if is_elec else 0.072, 0.032, True),
            (90.0, 0.052 if is_elec else 0.044, 0.020, False),
            (-90.0, 0.052 if is_elec else 0.044, 0.020, False),
        ]
        for az_deg, hub_r, ext_out, is_rear in clasp_specs:
            a = math.radians(az_deg)
            nrm = Vector((math.sin(a), -math.cos(a), 0.0))
            u, v = core.ortho_frame(nrm, Vector((0.0, 0.0, 1.0)))
            hub_base = Vector(c) + nrm * (r * 0.88)
            hub_rings = [
                core.axis_ring(hub_base, u, v, hub_r * 1.22, hub_r * 0.80, 10),
                core.axis_ring(Vector(c) + nrm * (r + ext_out * 0.25), u, v, hub_r * 1.12, hub_r * 0.74, 10),
                core.axis_ring(Vector(c) + nrm * (r + ext_out * 0.72), u, v, hub_r * 0.94, hub_r * 0.62, 10),
                core.axis_ring(Vector(c) + nrm * (r + ext_out), u, v, hub_r * 0.66, hub_r * 0.44, 10),
                core.axis_ring(Vector(c) + nrm * (r + ext_out * 0.68), u, v, hub_r * 0.42, hub_r * 0.28, 10),
            ]
            body.loft(
                hub_rings,
                lambda k, _i: "seam_dk" if k >= 3 else ("seam_hi" if k == 2 else ("seam_rim" if k == 1 else "seam_mid")),
                closed=True,
                cap_start="seam_dk",
                cap_end="seam_dk",
            )
            pin_r = hub_r * (0.28 if is_rear else 0.24)
            pin_rings = [
                core.axis_ring(Vector(c) + nrm * (r + ext_out * 0.45), u, v, pin_r, pin_r * 0.72, 10),
                core.axis_ring(Vector(c) + nrm * (r + ext_out * 1.08), u, v, pin_r * 0.74, pin_r * 0.54, 10),
            ]
            body.loft(pin_rings, "seam_hi", closed=True, cap_start="seam_dk", cap_end="seam_hi")

    if is_elec:
        # Electrode: continuous smug white brow hood & angled brow ridges cleanly framing Joe's eyes (zero peach forehead gap)
        brow_stations = []
        for k in range(15):
            s = -1.0 + 2.0 * k / 14.0
            sa = abs(s)
            u = s * math.radians(29.5)
            v_bot = math.radians(13.8 + 3.4 * math.sin(math.pi * min(1.0, sa * 0.92)) - 1.5 * sa)
            v_ridge = v_bot + math.radians(3.4 - 1.1 * sa)
            v_top = max(math.radians(28.5), v_bot + math.radians(14.0))
            out_pk = 0.024 * (1.0 - 0.25 * sa)
            brow_stations.append([
                _orb_pt(u, v_bot + math.radians(1.2), 0.90),
                _orb_pt(u, v_bot, 1.0, 0.017),
                _orb_pt(u, v_ridge, 1.0, out_pk),
                _orb_pt(u, v_top, 1.0, 0.016 * (1.0 - 0.45 * sa)),
                _orb_pt(u, v_top - math.radians(1.5), 0.90),
            ])
        with mat_slot(body, "gloss"):
            _loft_sym(
                brow_stations,
                lambda _k, i: "seam_rim" if i == 0 else ("orb_wht_hi" if i == 1 else "orb_wht"),
                closed=True,
                cap_start="orb_wht_sh",
                cap_end="orb_wht_sh",
            )
        # Subtle smug brow-edge shadow line tucked along the lower brow rim
        elec_furrow = [
            _orb_pt(math.radians(-28.0), math.radians(13.8 + 3.4 * math.sin(math.pi * 0.87) - 1.4), 1.0, 0.013),
            _orb_pt(math.radians(-14.0), math.radians(13.8 + 3.4 * math.sin(math.pi * 0.44) - 0.7), 1.0, 0.016),
            _orb_pt(0.0, math.radians(13.8), 1.0, 0.017),
            _orb_pt(math.radians(14.0), math.radians(13.8 + 3.4 * math.sin(math.pi * 0.44) - 0.7), 1.0, 0.016),
            _orb_pt(math.radians(28.0), math.radians(13.8 + 3.4 * math.sin(math.pi * 0.87) - 1.4), 1.0, 0.013),
        ]
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                elec_furrow,
                [(0.0025, 0.002), (0.0040, 0.003), (0.0045, 0.0035), (0.0040, 0.003), (0.0025, 0.002)],
                segs=5,
                samples=2,
                pal_fn="seam_mid",
                cap_start="seam_mid",
                cap_end="seam_mid",
            )

        # Electrode's iconic wide mischievous curved white toothy grin (strictly BELOW Joe's chin, ZERO clipping!)
        u_grin_max = math.radians(37.5)
        n_arc = 17
        cavity_rings = []
        for k in range(n_arc):
            t = -1.0 + 2.0 * k / (n_arc - 1)
            u = t * u_grin_max
            v_top = -math.radians(28.2) + math.radians(19.6) * (t * t)
            taper = max(0.24, 1.0 - 0.74 * (t * t))
            v_bot = v_top - math.radians(14.8) * taper
            cavity_rings.append([
                _orb_pt(u, v_top, 1.0, 0.008),
                _orb_pt(u, v_bot, 1.0, 0.008),
                _orb_pt(u, v_bot, 0.92),
                _orb_pt(u, v_top, 0.92),
            ])
        with mat_slot(body, "matte"):
            _loft_sym(cavity_rings, "seam_dk", closed=True, cap_start="seam_dk", cap_end="seam_dk")

        # 9 crisp snowy-white faceted tooth blocks with bold dark vertical tooth seam gaps
        n_teeth = 9
        t_span = 1.84
        t_step = t_span / n_teeth
        gap = 0.015
        with mat_slot(body, "gloss"):
            for ti in range(n_teeth):
                t0 = -t_span * 0.5 + ti * t_step + gap
                t1 = -t_span * 0.5 + (ti + 1) * t_step - gap
                tm = (t0 + t1) * 0.5
                tooth_rings = []
                for t in (t0, tm, t1):
                    u = t * u_grin_max
                    v_top = -math.radians(28.9) + math.radians(19.6) * (t * t)
                    taper = max(0.24, 1.0 - 0.74 * (t * t))
                    v_bot = v_top - math.radians(12.6) * taper
                    tooth_rings.append([
                        _orb_pt(u, v_top, 1.0, 0.015),
                        _orb_pt(u, v_bot, 1.0, 0.015),
                        _orb_pt(u, v_bot, 0.96),
                        _orb_pt(u, v_top, 0.96),
                    ])
                _loft_sym(
                    tooth_rings,
                    lambda _k, i: "teeth_sh" if i in (1, 2) else "teeth",
                    closed=True,
                    cap_start="teeth_sh",
                    cap_end="teeth_sh",
                )
    else:
        # Voltorb: continuous fierce sculpted angled crimson V-brow armor hood cleanly covering upper forehead (v >= 14.5 deg)
        brow_stations = []
        for k in range(15):
            s = -1.0 + 2.0 * k / 14.0
            sa = abs(s)
            u = s * math.radians(34.0)
            v_bot = math.radians(14.6 + 15.2 * sa)
            v_ridge = v_bot + math.radians(4.8 - 1.6 * sa)
            v_top = max(math.radians(30.5), v_bot + math.radians(15.5))
            out_pk = 0.025 * (1.06 - 0.28 * sa)
            brow_stations.append([
                _orb_pt(u, v_bot + math.radians(0.8), 0.90),
                _orb_pt(u, v_bot, 1.0, 0.018),
                _orb_pt(u, v_ridge, 1.0, out_pk),
                _orb_pt(u, v_top, 1.0, 0.018 * (1.0 - 0.45 * sa)),
                _orb_pt(u, v_top - math.radians(1.5), 0.90),
            ])
        with mat_slot(body, "gloss"):
            _loft_sym(
                brow_stations,
                lambda _k, i: "seam_dk" if i == 0 else ("orb_red_hi" if i == 1 else "orb_red"),
                closed=True,
                cap_start="orb_red_dk",
                cap_end="orb_red_dk",
            )

        # Crisp dark brow-furrow bevel trim tucked tightly under the V-brow apex
        furrow_pts = [
            _orb_pt(math.radians(-30.0), math.radians(28.2), 1.0, 0.012),
            _orb_pt(math.radians(-15.0), math.radians(21.4), 1.0, 0.017),
            _orb_pt(0.0, math.radians(14.4), 1.0, 0.020),
            _orb_pt(math.radians(15.0), math.radians(21.4), 1.0, 0.017),
            _orb_pt(math.radians(30.0), math.radians(28.2), 1.0, 0.012),
        ]
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                furrow_pts,
                [(0.004, 0.003), (0.007, 0.005), (0.009, 0.006), (0.007, 0.005), (0.004, 0.003)],
                segs=6,
                samples=3,
                pal_fn="seam_dk",
                cap_start="seam_dk",
                cap_end="seam_dk",
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, c[2])),
        ("Body", "Root", (0.0, 0.0, c[2]), (0.0, 0.0, c[2] + 0.22)),
        ("Head", "Body", (0.0, -0.04, c[2] + 0.06), (0.0, -0.04, c[2] + 0.24)),
        ("Tail", "Body", (0.0, r * 0.8, c[2]), (0.0, r + 0.16, c[2])),
        ("Arm.L", "Body", (r, 0.0, c[2]), (r + 0.16, 0.0, c[2])),
        ("Arm.R", "Body", (-r, 0.0, c[2]), (-r - 0.16, 0.0, c[2])),
        ("Leg.L", "Root", (0.12, 0.0, 0.22), (0.12, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.22), (-0.12, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=(0.0, -0.16, c[2]))


# --------------------------------------------------------------------------------------
# 19. exeggcutejoe (#102)
# Lively tilted 6-egg pastel-pink cluster, natural crack seams, jagged shell crown + amber yolk, 6 clear Joe faces
# --------------------------------------------------------------------------------------
def build_exeggcute_v23(spec: dict):
    """6 plump pastel-pink faceted Gen-1 Exeggcute eggs with varied lively tilts, jagged cracked-shell yolk & 6 clear Joe faces."""
    from mathutils import Euler  # local import keeps top-of-file untouched

    # Cozy grounded nest: front 3 + nestled mid-elevated L/R + rear-center jagged cracked yolk egg
    eggs = [
        ("body", (0.008, -0.168, 0.172), (0.152, 0.146, 0.174), (-5.0, 7.0, 4.0), False),
        ("arm_l", (0.268, -0.118, 0.168), (0.146, 0.140, 0.168), (-4.0, -17.0, 9.0), False),
        ("arm_r", (-0.266, -0.114, 0.168), (0.146, 0.140, 0.168), (-5.0, 17.0, -9.0), False),
        ("leg_l", (0.194, 0.018, 0.394), (0.142, 0.136, 0.166), (-6.0, 11.0, 6.0), False),
        ("leg_r", (-0.194, 0.022, 0.394), (0.142, 0.136, 0.166), (-5.0, -12.0, -7.0), False),
        ("tail", (0.000, 0.088, 0.478), (0.158, 0.150, 0.192), (-4.0, -5.0, 2.0), True),
    ]
    _, c0, r0, _, _ = eggs[0]
    extra_f = []
    for tag, ctr, rads, _tilt, is_crk in eggs[1:]:
        if is_crk:
            extra_f.append((tag, (ctr[0], ctr[1], ctr[2] - 0.036), (rads[0], rads[1], rads[2] * 0.74), (0.74, 0.66), None, 0.012))
        else:
            extra_f.append((tag, ctr, rads, (0.78, 0.72), None, 0.012))

    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "yolk": "#f59e0b",
            "yolk_mid": "#fbbf24",
            "yolk_hi": "#fde047",
            "yolk_dk": "#b45309",
            "shell_sh": "#dc849a",
            "shell_hi": "#fcc7d3",
            "shell_lip": "#fff4f7",
            "shell_in": "#f5ccd6",
            "crack": "#54303e",
        },
        face_mode="flush",
        flush_c=c0,
        flush_r=r0,
        flush_scale=(0.78, 0.72),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.012,
        extra_flush_heads=extra_f,
    )

    for idx_e, (_tag, ctr, _rads, tilt_deg, is_crk) in enumerate(eggs):
        piv = Vector((ctr[0], ctr[1], ctr[2] - (0.036 if is_crk else 0.0)))
        rot_m = Euler(tuple(math.radians(a) for a in tilt_deg), "XYZ").to_matrix()
        head_ob = core.OBJECTS[idx_e]
        for v in head_ob.data.vertices:
            v.co = piv + rot_m @ (v.co - piv)
        head_ob.data.update()

    def _rot_pts(pts: list[Vector], piv: Vector, rot_m) -> list[Vector]:
        return [piv + rot_m @ (p - piv) for p in pts]

    def _add_crack_seam(ctr, rx, ry, rz, piv: Vector, rot_m, pts_ang_z: list[tuple[float, float]]):
        cx, cy, cz = ctr
        pts = []
        for ang, z_frac in pts_ang_z:
            z_off = z_frac * rz
            s_v = max(-0.96, min(0.96, z_frac))
            c_v = math.sqrt(max(0.02, 1.0 - s_v * s_v))
            px = cx + (rx * c_v + 0.0012) * math.sin(ang)
            py = cy - (ry * c_v + 0.0012) * math.cos(ang)
            pz = cz + z_off
            pts.append(piv + rot_m @ (Vector((px, py, pz)) - piv))
        rads = [(0.0032, 0.0020)] * len(pts)
        rads[0] = (0.0012, 0.0012)
        rads[-1] = (0.0012, 0.0012)
        with mat_slot(body, "matte"):
            catmull_tube(body, pts, rads, segs=5, samples=1, pal_fn="crack", cap_start="crack", cap_end="crack")

    def _sculpt_egg(ctr, rx, ry, rz, tilt_deg, is_crk: bool, idx_e: int):
        cx, cy, cz = ctr
        piv = Vector(ctr)
        rot_m = Euler(tuple(math.radians(a) for a in tilt_deg), "XYZ").to_matrix()
        segs = 18
        if not is_crk:
            z_bot = cz - rz * 0.96
            egg_sec = core.Sec(
                [
                    (z_bot, cy, rx * 0.28, ry * 0.28, ry * 0.28),
                    (cz - rz * 0.76, cy, rx * 0.76, ry * 0.76, ry * 0.78),
                    (cz - rz * 0.46, cy, rx * 0.98, ry * 0.97, ry * 0.99),
                    (cz - rz * 0.14, cy, rx * 1.02, ry * 1.00, ry * 1.02),
                    (cz + rz * 0.18, cy, rx * 0.96, ry * 0.94, ry * 0.96),
                    (cz + rz * 0.48, cy, rx * 0.84, ry * 0.82, ry * 0.84),
                    (cz + rz * 0.72, cy, rx * 0.64, ry * 0.62, ry * 0.64),
                    (cz + rz * 0.88, cy, rx * 0.42, ry * 0.40, ry * 0.42),
                    (cz + rz * 0.98, cy, rx * 0.20, ry * 0.20, ry * 0.20),
                ],
                pf=0.95,
                pb=1.0,
            )
            rings = []
            for z in egg_sec.z:
                ring = egg_sec.ring(z, segs)
                for v in ring:
                    v.x += cx
                rings.append(_rot_pts(ring, piv, rot_m))
            vr = body.loft(
                rings,
                lambda k, _i: "shell_sh" if k <= 1 else ("shell_hi" if k >= 5 else "main"),
                closed=True,
                cap_start="shell_sh",
            )
            apex = piv + rot_m @ Vector((0.0, 0.0, rz * 1.02))
            body.fan(vr[-1], apex, "shell_hi")

            # Delicate natural jagged hairline cracks along upper crown & flanks (strictly clear of Joe face!)
            crack_presets = (
                ([(0.78, 0.56), (0.60, 0.68), (0.74, 0.78), (0.56, 0.88)], [(0.60, 0.68), (0.42, 0.78)]),
                ([(-0.74, 0.58), (-0.56, 0.70), (-0.70, 0.80), (-0.52, 0.89)], [(-0.56, 0.70), (-0.36, 0.80)]),
                ([(0.76, 0.58), (0.58, 0.70), (0.70, 0.82), (0.54, 0.90)], [(0.58, 0.70), (0.40, 0.82)]),
                ([(-0.80, 0.54), (-0.62, 0.66), (-0.76, 0.78), (-0.58, 0.88)], [(-0.62, 0.66), (-0.44, 0.76)]),
                ([(0.74, 0.58), (0.54, 0.70), (0.68, 0.80), (0.50, 0.90)], [(0.54, 0.70), (0.36, 0.80)]),
            )
            main_c, branch_c = crack_presets[idx_e % len(crack_presets)]
            _add_crack_seam(ctr, rx, ry, rz, piv, rot_m, main_c)
            _add_crack_seam(ctr, rx, ry, rz, piv, rot_m, branch_c)
            if idx_e % 2 == 0:
                _add_crack_seam(ctr, rx, ry, rz, piv, rot_m, [(-1.02, 0.02), (-1.18, -0.16), (-1.04, -0.34), (-1.20, -0.48)])
            else:
                _add_crack_seam(ctr, rx, ry, rz, piv, rot_m, [(1.04, 0.00), (1.20, -0.18), (1.06, -0.36), (1.22, -0.50)])
        else:
            # Cracked rear-center egg: tall irregular jagged broken crown + exposed shell lip + sculpted golden-amber yolk
            crk_sec = core.Sec(
                [
                    (cz - rz * 0.96, cy, rx * 0.30, ry * 0.30, ry * 0.30),
                    (cz - rz * 0.68, cy, rx * 0.84, ry * 0.82, ry * 0.84),
                    (cz - rz * 0.36, cy, rx * 1.00, ry * 0.98, ry * 1.00),
                    (cz - rz * 0.04, cy, rx * 1.01, ry * 0.99, ry * 1.01),
                    (cz + rz * 0.22, cy, rx * 0.94, ry * 0.92, ry * 0.94),
                    (cz + rz * 0.40, cy, rx * 0.86, ry * 0.84, ry * 0.86),
                ],
                pf=0.95,
                pb=1.0,
            )
            raw_outer = [crk_sec.ring(z, segs) for z in crk_sec.z]
            for ring in raw_outer:
                for v in ring:
                    v.x += cx

            shard_dz = (
                0.068, -0.014, 0.044, -0.020, 0.072, -0.010,
                0.048, -0.022, 0.064, -0.014, 0.040, -0.020,
                0.070, -0.012, 0.046, -0.018, 0.062, -0.014,
            )
            top_rim = raw_outer[-1]
            for i, v in enumerate(top_rim):
                v.z += shard_dz[i % len(shard_dz)]

            lip_rim = []
            inner_cup = []
            for v in top_rim:
                dx, dy = v.x - cx, v.y - cy
                lip_rim.append(Vector((cx + dx * 0.90, cy + dy * 0.90, v.z - 0.004)))
                inner_cup.append(Vector((cx + dx * 0.76, cy + dy * 0.76, cz + rz * 0.08)))
            all_rings = [_rot_pts(r_pts, piv, rot_m) for r_pts in (raw_outer + [lip_rim, inner_cup])]
            body.loft(
                all_rings,
                lambda k, _i: "shell_sh" if k <= 1 else ("shell_lip" if k == len(raw_outer) - 1 else ("shell_in" if k >= len(raw_outer) else "main")),
                closed=True,
                cap_start="shell_sh",
                cap_end="shell_in",
            )
            _add_crack_seam(ctr, rx, ry, rz, piv, rot_m, [(-0.84, 0.32), (-0.70, 0.12), (-0.88, -0.08), (-0.74, -0.26)])
            _add_crack_seam(ctr, rx, ry, rz, piv, rot_m, [(0.86, 0.30), (0.72, 0.10), (0.90, -0.10), (0.76, -0.28)])

            # Sculpted gleaming golden-amber egg yolk nestled inside the broken shell crown
            y_base_z = cz + rz * 0.20
            yolk_rings_raw = []
            for lat_f, rad_xy, z_off in (
                (0.0, 0.74, 0.00),
                (0.25, 0.78, 0.15),
                (0.50, 0.70, 0.30),
                (0.75, 0.50, 0.42),
                (0.92, 0.24, 0.48),
            ):
                ring_y = []
                for i in range(16):
                    th = 2.0 * math.pi * i / 16
                    wob = 1.0 + 0.06 * math.sin(3.0 * th + lat_f * 2.0)
                    ring_y.append(
                        Vector((
                            cx + rx * rad_xy * wob * math.cos(th),
                            cy + ry * rad_xy * wob * math.sin(th),
                            y_base_z + rz * z_off,
                        ))
                    )
                yolk_rings_raw.append(_rot_pts(ring_y, piv, rot_m))
            vr_y = body.loft(
                yolk_rings_raw,
                lambda k, _i: "yolk_dk" if k == 0 else ("yolk_hi" if k >= 2 else "yolk_mid"),
                closed=True,
                cap_start="yolk_dk",
            )
            body.fan(vr_y[-1], piv + rot_m @ Vector((0.0, 0.0, (y_base_z - cz) + rz * 0.51)), "yolk_hi")

            collar_raw = []
            for rad_xy, z_off in ((0.76, 0.06), (0.83, 0.14), (0.77, 0.21), (0.64, 0.20)):
                ring_c = [
                    Vector((
                        cx + rx * rad_xy * (1.0 + 0.06 * math.cos(5.0 * 2.0 * math.pi * i / 16)) * math.cos(2.0 * math.pi * i / 16),
                        cy + ry * rad_xy * (1.0 + 0.06 * math.cos(5.0 * 2.0 * math.pi * i / 16)) * math.sin(2.0 * math.pi * i / 16),
                        y_base_z + rz * z_off,
                    ))
                    for i in range(16)
                ]
                collar_raw.append(_rot_pts(ring_c, piv, rot_m))
            body.loft(
                collar_raw,
                lambda k, _i: "yolk" if k <= 1 else "yolk_mid",
                closed=True,
                cap_start="yolk_dk",
                cap_end="yolk",
            )

    with mat_slot(body, "gloss"):
        for idx_e, (tag, ctr, (rx, ry, rz), tilt_deg, is_crk) in enumerate(eggs):
            body.tag = tag
            _sculpt_egg(ctr, rx, ry, rz, tilt_deg, is_crk, idx_e)

    e_map = {t: c for t, c, _, _, _ in eggs}
    bones = [
        ("Root", None, (0.0, 0.0, 0.04), (0.0, 0.0, 0.14)),
        ("Body", "Root", (e_map["body"][0], e_map["body"][1], 0.04), (e_map["body"][0], e_map["body"][1], 0.32)),
        ("Head", "Body", (e_map["body"][0], e_map["body"][1], 0.20), (e_map["body"][0], e_map["body"][1], 0.35)),
        ("Tail", "Root", (e_map["tail"][0], e_map["tail"][1] - 0.02, 0.30), (e_map["tail"][0], e_map["tail"][1], 0.60)),
        ("Arm.L", "Root", (0.18, -0.10, 0.14), (e_map["arm_l"][0], e_map["arm_l"][1], 0.30)),
        ("Arm.R", "Root", (-0.18, -0.10, 0.14), (e_map["arm_r"][0], e_map["arm_r"][1], 0.30)),
        ("Leg.L", "Root", (0.16, 0.02, 0.24), (e_map["leg_l"][0], e_map["leg_l"][1], 0.50)),
        ("Leg.R", "Root", (-0.16, 0.02, 0.24), (e_map["leg_r"][0], e_map["leg_r"][1], 0.50)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=(0.0, -0.05, 0.34))


# --------------------------------------------------------------------------------------
# 20. exeggutorjoe (#103)
# 3 fuller coconut Joe heads + lush cascading 8-frond palm canopy + sturdy trunk legs
# --------------------------------------------------------------------------------------
def build_exeggutor_v23(spec: dict):
    head_c = (0.0, -0.215, 0.905)
    head_r = (0.198, 0.188, 0.206)
    c_l = (0.332, -0.075, 0.878)
    c_r = (-0.332, -0.075, 0.878)
    sub_r = (0.188, 0.178, 0.196)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "palm_tan": "#d6b274",
            "palm_bark": "#b58d50",
            "palm_hi": "#e8ca92",
            "coco_main": "#e6ca94",
            "coco_sh": "#ba9356",
            "frond_mid": "#35ad42",
            "frond_hi": "#6ee060",
            "frond_dk": "#1c6b27",
            "claw_ivory": "#f8f4e8",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="coco_main",
        sculpt_rim=None,
        sculpt_scale=(0.82, 0.80),
        sculpt_segs=16,
        sculpt_rings=10,
        extra_sculpted_heads=[
            ("arm_l", c_l, sub_r, "coco_main", None, (0.82, 0.80)),
            ("arm_r", c_r, sub_r, "coco_main", None, (0.82, 0.80)),
        ],
    )
    body.tag = "body"
    hip_z = 0.25
    top_z = 0.80

    # Thicker tapered ring-textured palm-bark trunk (subtle diamond-scale bark rings, warm tan tone)
    trunk_rings_spec = [
        (0.140, 0.025, 0.355, 0.312, 0.332, "palm_bark"),
        (0.190, 0.018, 0.392, 0.344, 0.366, "palm_tan"),
        (0.245, 0.014, 0.398, 0.350, 0.374, "palm_hi"),
        (0.256, 0.012, 0.382, 0.336, 0.358, "palm_bark"),
        (0.305, 0.009, 0.386, 0.340, 0.362, "palm_tan"),
        (0.355, 0.007, 0.368, 0.324, 0.346, "palm_hi"),
        (0.366, 0.005, 0.354, 0.312, 0.332, "palm_bark"),
        (0.415, 0.003, 0.356, 0.314, 0.334, "palm_tan"),
        (0.465, 0.001, 0.336, 0.298, 0.316, "palm_hi"),
        (0.476, -0.001, 0.322, 0.286, 0.304, "palm_bark"),
        (0.525, -0.003, 0.322, 0.286, 0.304, "palm_tan"),
        (0.575, -0.006, 0.302, 0.268, 0.286, "palm_hi"),
        (0.586, -0.008, 0.288, 0.256, 0.272, "palm_bark"),
        (0.635, -0.011, 0.290, 0.258, 0.274, "palm_tan"),
        (0.685, -0.014, 0.268, 0.240, 0.254, "palm_hi"),
        (0.696, -0.016, 0.256, 0.228, 0.242, "palm_bark"),
        (0.750, -0.019, 0.254, 0.226, 0.240, "palm_tan"),
        (top_z, -0.022, 0.242, 0.216, 0.230, "palm_bark"),
    ]
    trunk = core.Sec([row[:5] for row in trunk_rings_spec], pf=0.93, pb=1.0)
    with mat_slot(body, "matte"):
        def _trunk_pal(k: int, i: int) -> str:
            base_p = trunk_rings_spec[k][5]
            sd = core.ring_sym_dist(i, 20)
            if base_p == "palm_tan" and (sd + k) % 2 == 0:
                return "palm_hi"
            return base_p

        body.loft(
            [trunk.ring(row[0], 20) for row in trunk_rings_spec],
            _trunk_pal,
            cap_start="palm_bark",
            cap_end="palm_bark",
        )

    # Sturdy muscular palm-root thighs & prominent 2-toed stomping feet grounded solidly at Z = 0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hx = 0.255 * side
        with mat_slot(body, "matte"):
            body.sphere((hx * 0.86, -0.02, hip_z + 0.05), 0.180, 0.172, 0.158, "palm_tan", segs=12, rings=7)
            catmull_tube(
                body,
                [(hx * 0.86, -0.02, hip_z + 0.05), (hx * 1.02, -0.08, 0.14), (hx * 1.06, -0.14, 0.06)],
                [(0.172, 0.164), (0.150, 0.144), (0.132, 0.128)],
                segs=12,
                samples=2,
                pal_fn=lambda k, _i: "palm_bark" if k in (1, 3) else "palm_tan",
                cap_start="palm_tan",
                cap_end="palm_bark",
            )
        arched_paw(
            body,
            hx * 1.08,
            -0.17,
            0.0,
            0.268,
            0.330,
            0.126,
            "palm_tan",
            pal_claw="claw_ivory",
            claw_count=2,
            claw_len=0.088,
            claw_r=0.032,
            toe_pal="palm_hi",
        )

    # Woody crown collar + clean lower coconut husk cups rooting all 3 horizontal heads solidly into trunk
    body.tag = "head"
    with mat_slot(body, "matte"):
        body.sphere((0.0, -0.03, 0.81), 0.252, 0.232, 0.138, "palm_bark", segs=16, rings=7)
        body.sphere((head_c[0], head_c[1] + 0.05, head_c[2] - 0.13), 0.148, 0.142, 0.095, "coco_sh", segs=12, rings=5)

    for t_h, ch in (("arm_l", c_l), ("arm_r", c_r)):
        body.tag = t_h
        sd = 1 if t_h == "arm_l" else -1
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.09 * sd, -0.02, 0.74), 0.128, 0.128),
                    ((ch[0] * 0.78, ch[1] + 0.03, ch[2] - 0.06), 0.138, 0.138),
                ],
                "palm_bark",
                segs=10,
                cap_start="palm_bark",
                cap_end="coco_sh",
            )
            body.sphere((ch[0], ch[1] + 0.04, ch[2] - 0.12), 0.138, 0.132, 0.088, "coco_sh", segs=12, rings=5)

    # Glorious exploding crown of 8 broad gracefully arching V-ribbed & serrated tropical palm fronds
    def _palm_frond(base: Vector, peak: Vector, tip: Vector, width: float, thick: float, pal_top: str, pal_bot: str, pal_rib: str):
        """Loft a broad, faceted, V-ribbed gull-wing tropical palm frond with rhythmic leaflet serrations."""
        ctrl = peak * 2.0 - (base + tip) * 0.5
        n_st = 11
        pts = [base * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + tip * (s * s) for s in [i / (n_st - 1) for i in range(n_st)]]
        rings = []
        for i, p in enumerate(pts):
            s = i / (n_st - 1)
            tan = pts[min(i + 1, n_st - 1)] - pts[max(i - 1, 0)]
            if tan.length < 1e-6:
                tan = Vector((1.0, 0.0, 0.0))
            else:
                tan.normalize()
            u, v = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
            env_w = math.sin(max(0.08, s) * math.pi * 0.94) ** 0.65
            # Crisp faceted leaflet serration along mid-blade
            if 2 <= i <= n_st - 3:
                serr = 1.12 if i % 2 == 1 else 0.88
            else:
                serr = 1.0
            hw = max(0.008, width * 0.5 * (0.28 if i == 0 else env_w * serr))
            ht = max(0.006, thick * 0.5 * (1.18 - 0.78 * s))
            droop = ht * 0.45
            rings.append([
                p + v * (ht * 1.18),                    # 0: top midrib ridge
                p + u * (hw * 0.48) + v * (ht * 0.58),  # 1: right inner wing
                p + u * hw - v * droop,                 # 2: right serrated blade edge
                p + u * (hw * 0.48) - v * (ht * 0.55),  # 3: right underside bevel
                p - v * (ht * 1.08),                    # 4: underside midrib keel
                p - u * (hw * 0.48) - v * (ht * 0.55),  # 5: left underside bevel
                p - u * hw - v * droop,                 # 6: left serrated blade edge
                p - u * (hw * 0.48) + v * (ht * 0.58),  # 7: left inner wing
            ])
        vr = body.loft(
            rings,
            lambda k, idx: pal_rib if idx in (0, 7) and k <= 6 else (pal_top if idx in (0, 1, 6, 7) else pal_bot),
            closed=True,
            cap_start=pal_bot,
        )
        tan_end = (pts[-1] - pts[-2]).normalized() if (pts[-1] - pts[-2]).length > 1e-5 else (tip - base).normalized()
        body.fan(vr[-1], tip + tan_end * 0.028, pal_top, closed=True)

    body.tag = "head"
    with mat_slot(body, "matte"):
        crown_pt = Vector((0.0, 0.02, 1.01))
        body.sphere(crown_pt, 0.155, 0.148, 0.110, "frond_dk", segs=12, rings=6)
        body.sphere(crown_pt + Vector((0.0, 0.0, 0.05)), 0.112, 0.106, 0.080, "frond_mid", segs=10, rings=5)

        # 8 broad, gloriously arching & sunburst-flaring tropical palm fronds cleanly above all 3 heads
        frond_specs = [
            # Pair 1: Tall sunburst-flaring upper crown fronds (soaring upward-outward like Gen-1 art!)
            (-114.0, 0.28, 0.44, 0.64, 0.46, 0.36, 0.050, "frond_hi", "frond_mid", "frond_hi"),
            (-66.0, 0.28, 0.44, 0.64, 0.46, 0.36, 0.050, "frond_hi", "frond_mid", "frond_hi"),
            # Pair 2: Upper-lateral arching tropical fronds
            (-150.0, 0.44, 0.38, 0.88, 0.22, 0.41, 0.054, "frond_hi", "frond_dk", "frond_hi"),
            (-30.0, 0.44, 0.38, 0.88, 0.22, 0.41, 0.054, "frond_hi", "frond_dk", "frond_hi"),
            # Pair 3: Grand wide-sweeping lateral canopy fronds
            (12.0, 0.48, 0.36, 0.94, 0.10, 0.43, 0.056, "frond_mid", "frond_dk", "frond_hi"),
            (168.0, 0.48, 0.36, 0.94, 0.10, 0.43, 0.056, "frond_mid", "frond_dk", "frond_hi"),
            # Pair 4: Lush rear-upward sunburst canopy fronds
            (58.0, 0.36, 0.44, 0.78, 0.34, 0.39, 0.052, "frond_mid", "frond_dk", "frond_hi"),
            (122.0, 0.36, 0.44, 0.78, 0.34, 0.39, 0.052, "frond_mid", "frond_dk", "frond_hi"),
        ]
        for deg, r_peak, z_peak, r_tip, z_tip, w_f, th_f, p_top, p_bot, p_rib in frond_specs:
            ang = math.radians(deg)
            dx, dy = math.cos(ang), math.sin(ang)
            b = crown_pt + Vector((dx * 0.02, dy * 0.02, 0.02))
            m = crown_pt + Vector((dx * r_peak, dy * r_peak, z_peak))
            t = crown_pt + Vector((dx * r_tip, dy * r_tip, z_tip))
            _palm_frond(b, m, t, w_f, th_f, p_top, p_bot, p_rib)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.03, top_z)),
        ("Head", "Body", (0.0, -0.03, top_z), (0.0, -0.10, 1.18)),
        ("Tail", "Body", (0.0, 0.15, 0.25), (0.0, 0.36, 0.31)),
        ("Arm.L", "Body", (0.09, -0.02, 0.74), (c_l[0], c_l[1], c_l[2] + 0.15)),
        ("Arm.R", "Body", (-0.09, -0.02, 0.74), (c_r[0], c_r[1], c_r[2] + 0.15)),
        ("Leg.L", "Root", (0.225, -0.02, hip_z), (0.285, -0.15, 0.03)),
        ("Leg.R", "Root", (-0.225, -0.02, hip_z), (-0.285, -0.15, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=(0.0, -0.06, 0.88))


def build_doduo_v23(spec: dict):
    """Gen-1 Doduo (#084): plump chestnut-brown oval kiwi body, 2 dynamic curving tan necks, 2 Joe faces, cream-tan beaks, 3-toed legs."""
    hip_z, body_cz, body_r = 0.50, 0.71, 0.302
    # Lively asymmetric V/S pose: one head taller & leaning forward, other slightly lower & outward
    head_c = (0.260, -0.150, 1.37)
    head_r = (0.162, 0.154, 0.146)
    head2_c = (-0.270, -0.080, 1.27)
    head2_r = (0.162, 0.154, 0.146)
    extras = [("arm_l", head2_c, head2_r, "main", None, (0.86, 0.82))]

    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "claw": "#f2f4f8",
            "neck_tan": "#e5c89e",
            "neck_sh": "#cca778",
            "main": "#8f542c",
            "plumage_dk": "#66391b",
            "plumage_hi": "#b27042",
            "beak_tan": "#ebd0a4",
            "beak_dk": "#cca978",
            "tail_tan": "#cf9e6e",
            "leg_tan": "#e2c498",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.86, 0.82),
        sculpt_segs=16,
        sculpt_rings=9,
        extra_sculpted_heads=extras,
    )

    head_list = [("head", head_c, head_r)] + [(t, ec, er) for t, ec, er, _, _, _ in extras]
    for h_tag, hc, hr in head_list:
        body.tag = h_tag
        with mat_slot(body, "matte"):
            # Snug tucked occipital shadow cap inside skull bottom for seamless tan-neck join
            body.sphere((hc[0], hc[1] + 0.015, hc[2] - hr[2] * 0.52), hr[0] * 0.52, hr[1] * 0.50, hr[2] * 0.36, "plumage_dk", segs=10, rings=5)
        with mat_slot(body, "gloss"):
            _dodo_beak(body, hc, hr, 0.195, 0.074, 0.022, "beak_tan", "beak_dk")

    # Plump feathered chestnut-brown oval kiwi-ostrich body
    body.tag = "body"
    _sculpt_feathery_kiwi_body(
        body,
        body_cz,
        body_r * 1.15,
        body_r * 1.14,
        body_r * 0.94,
        "main",
        "plumage_dk",
        "plumage_hi",
    )

    # Compact layered chestnut-tan kiwi tail tuft tucked cleanly at the rear (Tail parented to Body)
    body.tag = "tail"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.24, body_cz + 0.01), 0.132, 0.118, 0.105, "plumage_dk", segs=10, rings=5)
        for ang, tilt_z, len_y, y_l, w_b, w_m, p_top in (
            (-0.36, 0.14, 0.28, 0.22, 0.120, 0.165, "main"),
            (0.00, 0.22, 0.33, 0.20, 0.135, 0.185, "tail_tan"),
            (0.36, 0.14, 0.28, 0.22, 0.120, 0.165, "main"),
        ):
            p0 = (math.sin(ang) * 0.05, y_l, body_cz + 0.01)
            p1 = (math.sin(ang) * 0.16, y_l + len_y * 0.52, body_cz + tilt_z * 0.54)
            p2 = (math.sin(ang) * 0.25, y_l + len_y, body_cz + tilt_z)
            _sculpt_plume_paddle(
                body,
                [p0, p1, p2],
                [w_b, w_m, w_m * 0.60],
                [0.044, 0.036, 0.018],
                p_top,
                pal_edge="plumage_dk",
                up_hint=Vector((0.0, 0.45, 0.88)),
                samples=2,
                tip_round=True,
            )

    # Two sleek curving tan necks angled apart in a graceful V/S pose from symmetric feathered shoulder tufts
    top_z = body_cz + body_r * 0.64
    neck_specs = [
        ("head", head_c, (0.105, -0.045, top_z - 0.03), (0.185, 0.045, top_z + 0.15), (0.260, -0.105, top_z + 0.34)),
        ("arm_l", head2_c, (-0.105, -0.045, top_z - 0.03), (-0.205, 0.050, top_z + 0.11), (-0.270, -0.040, top_z + 0.25)),
    ]
    for n_tag, hc, base_n, c1, c2 in neck_specs:
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere(base_n, 0.104, 0.100, 0.084, "main", segs=10, rings=5)
            body.sphere((base_n[0], base_n[1], base_n[2] + 0.020), 0.088, 0.084, 0.042, "plumage_dk", segs=10, rings=4)
        body.tag = n_tag
        top_n = (hc[0], hc[1] + 0.014, hc[2] - 0.072)
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [base_n, c1, c2, top_n],
                [(0.054, 0.054), (0.042, 0.042), (0.040, 0.040), (0.050, 0.050)],
                segs=10,
                samples=3,
                pal_fn=lambda k, _i: "neck_sh" if k <= 1 else "neck_tan",
                cap_start="neck_sh",
                cap_end="neck_tan",
            )

    # Strong muscular scaly tan ostrich legs with 3-toed talons grounded on Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _dodo_running_leg(
            body,
            side,
            tag,
            hip_z,
            0.142 * side,
            "main",
            "plumage_dk",
            "plumage_dk",
            "leg_tan",
            "neck_sh",
            "claw",
            drum_r=0.122,
            shin_r=0.050,
            toe_len=0.140,
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, body_cz + 0.18)),
        ("Head", "Body", (0.105, -0.045, top_z - 0.02), (head_c[0], head_c[1], head_c[2] + 0.14)),
        ("Tail", "Body", (0.0, 0.22, body_cz), (0.0, 0.48, body_cz + 0.16)),
        ("Arm.L", "Body", (-0.105, -0.045, top_z - 0.02), (head2_c[0], head2_c[1], head2_c[2] + 0.14)),
        ("Arm.R", "Body", (-0.12, 0.0, body_cz - 0.10), (-0.22, 0.0, body_cz - 0.12)),
        ("Leg.L", "Root", (0.14, 0.0, hip_z), (0.142, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.14, 0.0, hip_z), (-0.142, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="dodo", face_target=(0.0, -0.10, 1.32))


V23_B4_BUILDERS = {
    "magnemitejoe": build_magnemite_v23,
    "magnetonjoe": build_magneton_v23,
    "farfetchdjoe": build_farfetchd_v23,
    "doduojoe": build_doduo_v23,
    "dodriojoe": build_doduo_family_v23,
    "seeljoe": build_seal_v23,
    "dewgongjoe": build_seal_v23,
    "grimerjoe": build_sludge_v23,
    "mukjoe": build_sludge_v23,
    "shellderjoe": build_bivalve_v23,
    "cloysterjoe": build_bivalve_v23,
    "haunterjoe": build_haunter_v23,
    "drowzeejoe": build_drowzee_family_v23,
    "hypnojoe": build_drowzee_family_v23,
    "krabbyjoe": build_crab_v23,
    "kinglerjoe": build_crab_v23,
    "voltorbjoe": build_voltorb_family_v23,
    "electrodejoe": build_voltorb_family_v23,
    "exeggcutejoe": build_exeggcute_v23,
    "exeggutorjoe": build_exeggutor_v23,
}
