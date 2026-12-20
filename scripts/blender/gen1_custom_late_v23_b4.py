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
def build_magnemite_v23(spec: dict):
    c = (0.0, -0.02, 0.50)
    r = 0.235
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "steel_dk": "#4b6078",
            "steel_lt": "#d2e2f0",
            "steel_mid": "#9eb8cf",
            "pole_red": "#dc3842",
            "pole_blue": "#3672cf",
        },
        face_mode="flush",
        flush_c=c,
        flush_r=(r, r, r),
        flush_scale=(0.74, 0.74),
        flush_tag="body",
        flush_rim="steel_dk",
        flush_rim_width=0.026,
        flush_protrude=0.016,
    )
    body.tag = "body"
    # Crisp 18-seg x 10-ring brushed metallic steel orb with machined trim collars
    segs = 18
    with mat_slot(body, "metal"):
        body.sphere(c, r, r, r, "steel_mid", segs=segs, rings=10)
        # Machined top, bottom & rear decorative steel trim bands
        for z_off, rad_mul in ((0.72, 0.72), (-0.72, 0.72), (0.0, 1.005)):
            zc = c[2] + r * z_off
            rc = r * rad_mul
            r_in = rc * (0.97 if z_off == 0.0 else 0.89)
            rings = [
                core.ellipse_ring(c[0], c[1], zc - 0.010, r_in, r_in, segs),
                core.ellipse_ring(c[0], c[1], zc, rc * 1.03, rc * 1.03, segs),
                core.ellipse_ring(c[0], c[1], zc + 0.010, r_in, r_in, segs),
            ]
            body.loft(rings, "steel_dk", closed=True)

        # Detailed stepped Phillips screw helper (threaded collar + beveled dome cap + recessed cross slot)
        def _detailed_screw(p_base: Vector, p_top: Vector, cap_r: float):
            axis = p_top - p_base
            ln = axis.length
            d = axis.normalized()
            u, v = core.ortho_frame(d, Vector((0.0, -1.0, 0.0)))
            # Hexagonal mounting washer + threaded shaft rings + beveled screw head
            shaft_r = cap_r * 0.44
            wash_rings = [
                core.axis_ring(p_base - d * 0.015, u, v, shaft_r * 1.45, shaft_r * 1.45, 6),
                core.axis_ring(p_base + d * (ln * 0.14), u, v, shaft_r * 1.40, shaft_r * 1.40, 6),
                core.axis_ring(p_base + d * (ln * 0.18), u, v, shaft_r, shaft_r, 6),
            ]
            body.loft(wash_rings, "steel_dk", closed=True, cap_start="steel_dk", cap_end="steel_dk")
            # Threaded shaft (3 crisp ridges)
            sh_rings = []
            for f, rm in ((0.16, 1.0), (0.30, 1.18), (0.42, 0.94), (0.54, 1.18), (0.66, 0.94), (0.76, 1.05)):
                sh_rings.append(core.axis_ring(p_base + d * (ln * f), u, v, shaft_r * rm, shaft_r * rm, 10))
            body.loft(sh_rings, "steel_lt", closed=True, cap_start="steel_dk", cap_end="steel_lt")
            # Beveled dome screw cap
            cap_rings = [
                core.axis_ring(p_base + d * (ln * 0.72), u, v, cap_r * 0.88, cap_r * 0.88, 12),
                core.axis_ring(p_base + d * (ln * 0.82), u, v, cap_r * 1.04, cap_r * 1.04, 12),
                core.axis_ring(p_base + d * (ln * 0.96), u, v, cap_r * 0.86, cap_r * 0.86, 12),
                core.axis_ring(p_top, u, v, cap_r * 0.44, cap_r * 0.44, 12),
            ]
            body.loft(cap_rings, "steel_lt", closed=True, cap_start="steel_dk", cap_end="steel_lt")
            # Crisp dark Phillips cross-slot bars atop screw cap
            for b_dir in (u, v):
                p_a = p_top + d * 0.004 - b_dir * (cap_r * 0.56)
                p_b = p_top + d * 0.004 + b_dir * (cap_r * 0.56)
                body.limb([(p_a, cap_r * 0.13, cap_r * 0.10), (p_b, cap_r * 0.13, cap_r * 0.10)], "steel_dk", segs=6)

        # Bold top Phillips screw + two front-angled lower cheek Phillips screws
        _detailed_screw(Vector((0.0, -0.02, c[2] + r * 0.84)), Vector((0.0, -0.02, c[2] + r + 0.105)), 0.082)
        for sx_s in (-0.135, 0.135):
            _detailed_screw(
                Vector((sx_s, -0.125, c[2] - r * 0.64)),
                Vector((sx_s * 1.48, -0.205, c[2] - r - 0.032)),
                0.056,
            )

    # Chunky sculpted beveled horseshoe magnets seated in flanged side sockets (crisp red & blue poles!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sock_c = Vector((c[0] + (r - 0.015) * side, c[1], c[2] + 0.015))
        with mat_slot(body, "metal"):
            body.sphere(sock_c, 0.056, 0.062, 0.062, "steel_dk", segs=10, rings=6)

        body.tag = tag
        # Mounting stem bridging socket cleanly into magnet bend
        with mat_slot(body, "metal"):
            stem_a = Vector((c[0] + (r - 0.020) * side, c[1], c[2] + 0.015))
            stem_b = Vector((c[0] + (r + 0.068) * side, c[1], c[2] + 0.015))
            body.limb([(stem_a, 0.044, 0.044), (stem_b, 0.040, 0.040)], "steel_dk", segs=8)

            # Iconic beveled U-shaped horseshoe magnet arc (upper red pole, lower blue pole — strictly symmetric!)
            mx0 = c[0] + (r + 0.065) * side
            my0 = c[1]
            mz0 = c[2] + 0.015
            u_pts = [
                Vector((mx0 + 0.195 * side, my0, mz0 + 0.140)),
                Vector((mx0 + 0.120 * side, my0, mz0 + 0.140)),
                Vector((mx0 + 0.032 * side, my0, mz0 + 0.120)),
                Vector((mx0, my0, mz0 + 0.050)),
                Vector((mx0, my0, mz0 - 0.050)),
                Vector((mx0 + 0.032 * side, my0, mz0 - 0.120)),
                Vector((mx0 + 0.120 * side, my0, mz0 - 0.140)),
                Vector((mx0 + 0.195 * side, my0, mz0 - 0.140)),
            ]
            u_rads = [(0.046, 0.042)] * len(u_pts)

            def _mag_pal(k, _i, total_k=14):
                if k <= 2:
                    return "pole_red"
                if k >= total_k - 3:
                    return "pole_blue"
                return "steel_lt"

            catmull_tube(
                body,
                u_pts,
                u_rads,
                segs=8,
                samples=2,
                pal_fn=_mag_pal,
                cap_start="pole_red",
                cap_end="pole_blue",
                up_hint=Vector((0.0, -1.0, 0.0)),
            )
            # Crisp dark seam bands separating steel body from painted red/blue magnet pole tips
            for pz, p_col in ((mz0 + 0.140, "pole_red"), (mz0 - 0.140, "pole_blue")):
                body.limb(
                    [
                        (Vector((mx0 + 0.118 * side, my0, pz)), 0.049, 0.045),
                        (Vector((mx0 + 0.136 * side, my0, pz)), 0.049, 0.045),
                    ],
                    "steel_dk",
                    segs=8,
                )
                body.limb(
                    [
                        (Vector((mx0 + 0.190 * side, my0, pz)), 0.047, 0.043),
                        (Vector((mx0 + 0.228 * side, my0, pz)), 0.046, 0.042),
                    ],
                    p_col,
                    segs=8,
                )

    bones = [
        ("Root", None, (0.0, -0.02, 0.14), (0.0, -0.02, c[2])),
        ("Body", "Root", (0.0, -0.02, c[2]), (0.0, -0.02, c[2] + 0.24)),
        ("Head", "Body", (0.0, -0.05, c[2]), (0.0, -0.05, c[2] + 0.20)),
        ("Tail", "Body", (0.0, 0.16, c[2]), (0.0, 0.34, c[2])),
        ("Arm.L", "Body", (r, -0.02, c[2]), (r + 0.26, -0.02, c[2] + 0.04)),
        ("Arm.R", "Body", (-r, -0.02, c[2]), (-r - 0.26, -0.02, c[2] + 0.04)),
        ("Leg.L", "Root", (0.12, 0.0, 0.22), (0.12, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.22), (-0.12, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=c)


# --------------------------------------------------------------------------------------
# 2. magnetonjoe (#082)
# --------------------------------------------------------------------------------------
def build_magneton_v23(spec: dict):
    from mathutils import Matrix

    c_top = (0.0, -0.03, 0.776)
    c_l = (0.198, -0.02, 0.434)
    c_r = (-0.198, -0.02, 0.434)
    r_top = 0.214
    r_sub = 0.194
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "steel_lt": "#d6e4f2",
            "steel_mid": "#9ab6cf",
            "steel_band": "#455c74",
            "pole_red": "#e23a44",
            "pole_blue": "#3274d8",
        },
        face_mode="flush",
        flush_c=c_top,
        flush_r=(r_top, r_top, r_top),
        flush_scale=(0.75, 0.75),
        flush_tag="body",
        flush_rim="steel_band",
        flush_rim_width=0.024,
        flush_protrude=0.016,
        extra_flush_heads=[
            ("leg_l", c_l, (r_sub, r_sub, r_sub), (0.75, 0.75), "steel_band", 0.015),
            ("leg_r", c_r, (r_sub, r_sub, r_sub), (0.75, 0.75), "steel_band", 0.015),
        ],
    )

    def _magneton_orb(ctr: tuple[float, float, float], rad: float):
        segs = 20
        cx, cy, cz = ctr
        body.sphere(ctr, rad, rad, rad, "steel_mid", segs=segs, rings=11)
        for z_off, rad_mul, in_mul in ((0.72, 0.72, 0.89), (-0.72, 0.72, 0.89), (0.0, 1.005, 0.97)):
            zc = cz + rad * z_off
            rc = rad * rad_mul
            r_in = rc * in_mul
            rings = [
                core.ellipse_ring(cx, cy, zc - 0.010, r_in, r_in, segs),
                core.ellipse_ring(cx, cy, zc, rc * 1.035, rc * 1.035, segs),
                core.ellipse_ring(cx, cy, zc + 0.010, r_in, r_in, segs),
            ]
            body.loft(rings, "steel_band", closed=True)

    def _coupler_collar(pa: tuple[float, float, float], pb: tuple[float, float, float], r_shaft: float):
        va, vb = Vector(pa), Vector(pb)
        axis = vb - va
        d = axis.normalized()
        u, v = core.ortho_frame(d, Vector((0.0, -1.0, 0.0)))
        mid = (va + vb) * 0.5
        # Solid structural inner bar anchored all the way to sphere centers + stepped machined collar
        rings = [
            core.axis_ring(va, u, v, r_shaft * 0.86, r_shaft * 0.86, 12),
            core.axis_ring(mid - d * 0.044, u, v, r_shaft, r_shaft, 12),
            core.axis_ring(mid - d * 0.024, u, v, r_shaft * 1.24, r_shaft * 1.24, 12),
            core.axis_ring(mid, u, v, r_shaft * 1.32, r_shaft * 1.32, 12),
            core.axis_ring(mid + d * 0.024, u, v, r_shaft * 1.24, r_shaft * 1.24, 12),
            core.axis_ring(mid + d * 0.044, u, v, r_shaft, r_shaft, 12),
            core.axis_ring(vb, u, v, r_shaft * 0.86, r_shaft * 0.86, 12),
        ]
        body.loft(
            rings,
            lambda k, _i: "steel_mid" if k in (2, 3) else "steel_band",
            closed=True,
            cap_start="steel_band",
            cap_end="steel_band",
        )

    def _magneton_screw(p_base: Vector, p_top: Vector, cap_r: float):
        axis = p_top - p_base
        ln = axis.length
        d = axis.normalized()
        u, v = core.ortho_frame(d, Vector((0.0, -1.0, 0.0)))
        shaft_r = cap_r * 0.44
        wash_rings = [
            core.axis_ring(p_base - d * 0.018, u, v, shaft_r * 1.48, shaft_r * 1.48, 8),
            core.axis_ring(p_base + d * (ln * 0.16), u, v, shaft_r * 1.42, shaft_r * 1.42, 8),
            core.axis_ring(p_base + d * (ln * 0.22), u, v, shaft_r, shaft_r, 8),
        ]
        body.loft(wash_rings, "steel_band", closed=True, cap_start="steel_band", cap_end="steel_band")
        sh_rings = [
            core.axis_ring(p_base + d * (ln * f), u, v, shaft_r * rm, shaft_r * rm, 10)
            for f, rm in ((0.18, 1.0), (0.32, 1.18), (0.44, 0.94), (0.56, 1.18), (0.68, 0.94), (0.76, 1.05))
        ]
        body.loft(sh_rings, "steel_lt", closed=True, cap_start="steel_band", cap_end="steel_lt")
        cap_rings = [
            core.axis_ring(p_base + d * (ln * 0.72), u, v, cap_r * 0.88, cap_r * 0.88, 14),
            core.axis_ring(p_base + d * (ln * 0.82), u, v, cap_r * 1.05, cap_r * 1.05, 14),
            core.axis_ring(p_base + d * (ln * 0.96), u, v, cap_r * 0.86, cap_r * 0.86, 14),
            core.axis_ring(p_top, u, v, cap_r * 0.44, cap_r * 0.44, 14),
        ]
        body.loft(cap_rings, "steel_lt", closed=True, cap_start="steel_band", cap_end="steel_lt")
        for b_dir in (u, v):
            p_a = p_top + d * 0.004 - b_dir * (cap_r * 0.56)
            p_b = p_top + d * 0.004 + b_dir * (cap_r * 0.56)
            body.limb([(p_a, cap_r * 0.13, cap_r * 0.10), (p_b, cap_r * 0.13, cap_r * 0.10)], "steel_band", segs=6)

    def _magneton_horseshoe(
        sphere_c: tuple[float, float, float],
        sphere_r: float,
        side: int,
        mag_tag: str,
        socket_tag: str,
        tilt_xz_deg: float,
        scale: float,
        z_local_off: float = 0.0,
    ):
        rot = Matrix.Rotation(math.radians(-tilt_xz_deg * side), 4, "Y")
        c0 = Vector(sphere_c) + Vector((0.0, 0.0, z_local_off))
        dir_out = (rot @ Vector((float(side), 0.0, 0.0))).normalized()
        body.tag = socket_tag
        sock_c = c0 + dir_out * (sphere_r - 0.012)
        with mat_slot(body, "metal"):
            body.sphere(sock_c, 0.052 * scale, 0.056 * scale, 0.056 * scale, "steel_band", segs=10, rings=6)

        body.tag = mag_tag
        with mat_slot(body, "metal"):
            stem_a = c0 + dir_out * (sphere_r - 0.024)
            stem_b = c0 + dir_out * (sphere_r + 0.056 * scale)
            body.limb([(stem_a, 0.042 * scale, 0.042 * scale), (stem_b, 0.038 * scale, 0.038 * scale)], "steel_band", segs=8)

            anchor = c0 + dir_out * (sphere_r + 0.052 * scale)
            local_u = [
                Vector((0.175 * side, 0.0, 0.125)),
                Vector((0.105 * side, 0.0, 0.125)),
                Vector((0.028 * side, 0.0, 0.108)),
                Vector((0.0, 0.0, 0.044)),
                Vector((0.0, 0.0, -0.044)),
                Vector((0.028 * side, 0.0, -0.108)),
                Vector((0.105 * side, 0.0, -0.125)),
                Vector((0.175 * side, 0.0, -0.125)),
            ]
            u_pts = [anchor + (rot @ (p * scale)) for p in local_u]
            u_rads = [(0.042 * scale, 0.038 * scale)] * len(u_pts)

            def _mag_pal(k, _i, total_k=14):
                if k <= 2:
                    return "pole_red"
                if k >= total_k - 3:
                    return "pole_blue"
                return "steel_lt"

            catmull_tube(
                body,
                u_pts,
                u_rads,
                segs=10,
                samples=2,
                pal_fn=_mag_pal,
                cap_start="pole_red",
                cap_end="pole_blue",
                up_hint=Vector((0.0, -1.0, 0.0)),
            )
            for pz, p_col in ((0.125, "pole_red"), (-0.125, "pole_blue")):
                b0 = anchor + (rot @ (Vector((0.103 * side, 0.0, pz)) * scale))
                b1 = anchor + (rot @ (Vector((0.121 * side, 0.0, pz)) * scale))
                t0 = anchor + (rot @ (Vector((0.170 * side, 0.0, pz)) * scale))
                t1 = anchor + (rot @ (Vector((0.206 * side, 0.0, pz)) * scale))
                body.limb([(b0, 0.045 * scale, 0.041 * scale), (b1, 0.045 * scale, 0.041 * scale)], "steel_band", segs=10)
                body.limb([(t0, 0.043 * scale, 0.039 * scale), (t1, 0.042 * scale, 0.038 * scale)], p_col, segs=10)

    with mat_slot(body, "metal"):
        body.tag = "body"
        _magneton_orb(c_top, r_top)
        _coupler_collar(c_top, c_l, 0.088)
        _coupler_collar(c_top, c_r, 0.088)
        _coupler_collar(c_l, c_r, 0.082)

        body.tag = "leg_l"
        _magneton_orb(c_l, r_sub)
        body.tag = "leg_r"
        _magneton_orb(c_r, r_sub)

        body.tag = "body"
        _magneton_screw(
            Vector((0.0, -0.03, c_top[2] + r_top * 0.84)),
            Vector((0.0, -0.03, c_top[2] + r_top + 0.104)),
            0.080,
        )

    for tag, side_s in (("arm_l", 1), ("arm_r", -1)):
        _magneton_horseshoe(c_top, r_top, side_s, tag, "body", tilt_xz_deg=18.0, scale=0.96, z_local_off=0.025)

    for tag, ctr, side_s in (("leg_l", c_l, 1), ("leg_r", c_r, -1)):
        _magneton_horseshoe(ctr, r_sub, side_s, tag, tag, tilt_xz_deg=-8.0, scale=0.90, z_local_off=0.0)
        _magneton_horseshoe(ctr, r_sub, side_s, tag, tag, tilt_xz_deg=-84.0, scale=0.82, z_local_off=0.0)
        body.tag = tag
        with mat_slot(body, "metal"):
            _magneton_screw(
                Vector((ctr[0] + 0.115 * side_s, ctr[1] - 0.112, ctr[2] - r_sub * 0.62)),
                Vector((ctr[0] + 0.186 * side_s, ctr[1] - 0.192, ctr[2] - r_sub - 0.034)),
                0.054,
            )

    bones = [
        ("Root", None, (0.0, -0.02, 0.22), (0.0, -0.02, 0.52)),
        ("Body", "Root", (0.0, -0.02, 0.52), c_top),
        ("Head", "Body", c_top, (0.0, -0.03, c_top[2] + 0.22)),
        ("Tail", "Body", (0.0, 0.16, 0.56), (0.0, 0.34, 0.56)),
        ("Arm.L", "Body", (r_top, -0.03, c_top[2]), (r_top + 0.22, -0.03, c_top[2] + 0.08)),
        ("Arm.R", "Body", (-r_top, -0.03, c_top[2]), (-r_top - 0.22, -0.03, c_top[2] + 0.08)),
        ("Leg.L", "Body", c_l, (c_l[0], c_l[1], c_l[2] + 0.18)),
        ("Leg.R", "Body", c_r, (c_r[0], c_r[1], c_r[2] + 0.18)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=(0.0, -0.06, 0.59))


# --------------------------------------------------------------------------------------
# 3. farfetchdjoe (#083)
# --------------------------------------------------------------------------------------
def build_farfetchd_v23(spec: dict):
    head_c = (0.0, -0.075, 0.695)
    head_r = (0.168, 0.160, 0.148)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "belly_cream": "#f6edd8",
            "vmark_dk": "#221610",
            "bill_gold": "#f4a41c",
            "bill_dk": "#c87810",
            "foot_orange": "#ee8d16",
            "leek_bulb": "#f4f7ec",
            "leek_stalk": "#cbe498",
            "leek_emerald": "#43a022",
            "leek_leaf_hi": "#68be34",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    body.tag = "head"
    # Crisp dark-brown V-shaped forehead brow mark hugging the curved forehead above Joe's face
    for side in (1, -1):
        v_pts = [
            Vector((0.0, head_c[1] - head_r[1] * 0.84, head_c[2] + head_r[2] * 0.62)),
            Vector((0.033 * side, head_c[1] - head_r[1] * 0.76, head_c[2] + head_r[2] * 0.75)),
            Vector((0.062 * side, head_c[1] - head_r[1] * 0.54, head_c[2] + head_r[2] * 0.86)),
        ]
        catmull_tube(
            body,
            v_pts,
            [(0.012, 0.008), (0.011, 0.008), (0.007, 0.005)],
            segs=8,
            samples=2,
            pal_fn="vmark_dk",
            cap_start="vmark_dk",
            cap_end="vmark_dk",
        )

    # Bold 3-feather tufted head crest deeply seated inside the crown
    for dx, tilt_y, h_c, w_c in (
        (0.0, 0.125, 0.215, 0.052),
        (0.052, 0.165, 0.165, 0.044),
        (-0.052, 0.165, 0.165, 0.044),
    ):
        curved_blade(
            body,
            (dx * 0.35, head_c[1] + 0.012, head_c[2] + head_r[2] * 0.56),
            (dx * 0.92, head_c[1] + tilt_y * 0.48, head_c[2] + head_r[2] * 0.76 + h_c * 0.54),
            (dx * 1.28, head_c[1] + tilt_y, head_c[2] + head_r[2] * 0.76 + h_c),
            w_c * 0.86,
            w_c * 1.18,
            0.024,
            "main",
            "dark",
        )

    # Sleek golden-yellow spoon-shaped duck bill cleanly seated below Joe's chin (upper + lower bill)
    with mat_slot(body, "gloss"):
        hx, hy, hz = head_c
        rx, ry, rz = head_r
        bill_rings = [
            core.axis_ring(Vector((hx, hy - ry * 0.58, hz - rz * 0.66)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.062, 0.028, 12),
            core.axis_ring(Vector((hx, hy - ry * 0.86, hz - rz * 0.70)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.070, 0.026, 12),
            core.axis_ring(Vector((hx, hy - ry * 1.24, hz - rz * 0.74)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.066, 0.020, 12),
            core.axis_ring(Vector((hx, hy - ry * 1.54, hz - rz * 0.78)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.048, 0.013, 12),
            core.axis_ring(Vector((hx, hy - ry * 1.66, hz - rz * 0.80)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.022, 0.007, 12),
        ]
        body.loft(bill_rings, lambda _k, i: "bill_dk" if i in (7, 8, 9, 10) else "bill_gold", closed=True, cap_start="bill_dk", cap_end="bill_gold")
        # Tucked lower bill jaw
        lower_rings = [
            core.axis_ring(Vector((hx, hy - ry * 0.56, hz - rz * 0.78)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.046, 0.016, 10),
            core.axis_ring(Vector((hx, hy - ry * 1.06, hz - rz * 0.82)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.042, 0.012, 10),
            core.axis_ring(Vector((hx, hy - ry * 1.40, hz - rz * 0.85)), Vector((1, 0, 0)), Vector((0, 0, 1)), 0.022, 0.007, 10),
        ]
        body.loft(lower_rings, "bill_dk", closed=True, cap_start="bill_dk", cap_end="bill_dk")

    # Plump, proud, richly faceted wild-duck torso with smooth contoured L/R symmetric cream belly
    body.tag = "body"
    hip_z, top_z = 0.21, 0.57
    segs = 22
    duck_sec = core.Sec(
        [
            (0.175, 0.060, 0.165, 0.155, 0.175),
            (0.225, 0.032, 0.238, 0.225, 0.235),
            (0.295, 0.004, 0.278, 0.262, 0.264),
            (0.375, -0.020, 0.272, 0.256, 0.255),
            (0.450, -0.042, 0.238, 0.222, 0.222),
            (0.515, -0.062, 0.178, 0.166, 0.170),
            (top_z, -0.072, 0.132, 0.122, 0.126),
        ],
        pf=0.92,
        pb=1.0,
    )
    z_rings = [0.175, 0.210, 0.255, 0.305, 0.360, 0.415, 0.470, 0.520, top_z]
    front_sets = {
        0: core.ring_front_set(segs, 3),
        1: core.ring_front_set(segs, 4),
        2: core.ring_front_set(segs, 5),
        3: core.ring_front_set(segs, 5),
        4: core.ring_front_set(segs, 5),
        5: core.ring_front_set(segs, 4),
        6: core.ring_front_set(segs, 3),
        7: core.ring_front_set(segs, 2),
    }
    body.loft(
        [duck_sec.ring(z, segs) for z in z_rings],
        lambda k, i: "belly_cream" if i in front_sets.get(k, set()) else "main",
        closed=True,
        cap_start="belly_cream",
        cap_end="main",
    )
    neck_bridge(body, (0.0, -0.072, top_z - 0.02), 0.128, 0.118, head_c, (1, 1, 1), "main", pal_front="belly_cream", head_r=head_r)

    # Expressive articulated brown feathered wings (with layered primary feathers) + firm leek grip on arm_l
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.235 * side, -0.02, 0.475))
        if side == 1:
            el = Vector((0.325, -0.095, 0.415))
            wr = Vector((0.275, -0.185, 0.365))
        else:
            el = Vector((-0.340, -0.060, 0.410))
            wr = Vector((-0.305, -0.155, 0.345))
        body.sphere(sh, 0.062, 0.060, 0.056, "main", segs=10, rings=6)
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.056, 0.046), (0.052, 0.040), (0.044, 0.032)],
            segs=10,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # 5 layered primary & covert feathers fanning cleanly along the wing edge
        for f_idx, (u_pos, f_len, f_dz, f_dy, f_w) in enumerate((
            (0.25, 0.165, 0.048, 0.11, 0.058),
            (0.42, 0.195, 0.018, 0.13, 0.066),
            (0.60, 0.215, -0.014, 0.14, 0.068),
            (0.78, 0.195, -0.042, 0.12, 0.062),
            (0.94, 0.160, -0.064, 0.09, 0.050),
        )):
            p_root = sh * (1.0 - u_pos) + el * min(1.0, u_pos * 1.4) * 0.5 + wr * max(0.0, u_pos - 0.3) * 0.7
            if u_pos < 0.5:
                s_t = u_pos * 2.0
                p_root = sh * (1.0 - s_t) + el * s_t
            else:
                s_t = (u_pos - 0.5) * 2.0
                p_root = el * (1.0 - s_t) + wr * s_t
            curved_blade(
                body,
                p_root,
                p_root + Vector((0.065 * side, f_dy * 0.52, f_dz * 0.55 - 0.015)),
                p_root + Vector((f_len * 0.55 * side, f_dy, f_dz - 0.035)),
                f_w * 0.84,
                f_w,
                0.024,
                "main",
                "dark",
                up_hint=Vector((0.0, 0.88, 0.48)),
            )

        if side == 1:
            # Sculpted feathered pinion clasp firmly wrapping around the leek stalk at wr
            clasp_pts = [
                wr + Vector((-0.025, 0.025, 0.020)),
                wr + Vector((0.032, 0.005, 0.012)),
                wr + Vector((0.036, -0.048, -0.002)),
                wr + Vector((-0.014, -0.054, -0.010)),
            ]
            catmull_tube(
                body,
                clasp_pts,
                [(0.028, 0.022), (0.026, 0.020), (0.022, 0.017), (0.014, 0.012)],
                segs=8,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="dark",
            )

    # Richly sculpted tall spring-onion leek stalk firmly gripped by arm_l
    body.tag = "arm_l"
    stalk_b = Vector((0.235, -0.150, 0.115))
    stalk_m = Vector((0.285, -0.195, 0.375))
    stalk_t = Vector((0.375, -0.245, 0.655))

    # Ribbed pale-white leek bulb base (8 sculpted low-poly vertical flutes)
    bulb_secs = [
        (0.085, 0.022, 1.0),
        (0.110, 0.048, 1.08),
        (0.145, 0.064, 1.10),
        (0.185, 0.060, 1.08),
        (0.225, 0.048, 1.03),
    ]
    bulb_rings = []
    bulb_segs = 16
    for bz, br, rib_amp in bulb_secs:
        ring = []
        for i in range(bulb_segs):
            ang = 2.0 * math.pi * i / bulb_segs
            r_mod = br * (1.0 + (rib_amp - 1.0) * math.cos(8.0 * ang))
            ring.append(Vector((stalk_b.x + r_mod * math.cos(ang), stalk_b.y + r_mod * math.sin(ang), bz)))
        bulb_rings.append(ring)
    body.loft(bulb_rings, lambda k, _i: "leek_bulb" if k <= 2 else "leek_stalk", closed=True, cap_start="leek_bulb", cap_end="leek_stalk")

    # Main emerald-green leek stalk transitioning cleanly from bulb -> stalk -> crown
    catmull_tube(
        body,
        [stalk_b + Vector((0, 0, 0.08)), stalk_m, stalk_t],
        [(0.046, 0.046), (0.041, 0.041), (0.039, 0.039)],
        segs=12,
        samples=4,
        pal_fn=lambda k, _i: "leek_bulb" if k <= 1 else ("leek_stalk" if k <= 3 else "leek_emerald"),
        cap_start="leek_bulb",
        cap_end="leek_emerald",
    )
    # 3 lush layered curled green leek leaves fanning gracefully from the stalk crown
    with mat_slot(body, "matte"):
        for dx_l, dy_l, dz_l, w_l, curl_y in (
            (-0.105, -0.04, 0.30, 0.090, -0.075),
            (0.015, -0.02, 0.36, 0.098, -0.055),
            (0.130, -0.04, 0.28, 0.086, -0.070),
        ):
            curved_blade(
                body,
                stalk_t - Vector((0, 0, 0.065)),
                stalk_t + Vector((dx_l * 0.56, dy_l * 0.4, dz_l * 0.54)),
                stalk_t + Vector((dx_l, dy_l + curl_y, dz_l)),
                w_l * 0.72,
                w_l,
                0.026,
                "leek_leaf_hi",
                "leek_emerald",
                up_hint=Vector((0.0, 0.88, 0.45)),
            )

    # Sturdy orange-yellow 3-toed webbed duck feet solidly planted at z=0.0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.125 * side
        # Feathered brown thigh cuff bridging into sturdy orange shin
        body.sphere((lx * 0.94, 0.01, hip_z + 0.01), 0.058, 0.056, 0.054, "main", segs=10, rings=5)
        body.limb(
            [((lx * 0.94, 0.01, hip_z), 0.042, 0.042), ((lx, 0.00, 0.026), 0.030, 0.030)],
            "foot_orange",
            segs=10,
            cap_start="foot_orange",
            cap_end="foot_orange",
        )
        body.sphere((lx, 0.00, 0.032), 0.038, 0.038, 0.030, "foot_orange", segs=10, rings=5)
        # 3 distinct sculpted splayed duck toes + webbing sheets seated on ground
        toe_tips = [
            Vector((lx - 0.058, -0.118, 0.014)),
            Vector((lx, -0.145, 0.014)),
            Vector((lx + 0.058, -0.118, 0.014)),
        ]
        ankle = Vector((lx, -0.012, 0.024))
        for tt in toe_tips:
            t_mid = ankle * 0.48 + tt * 0.52 + Vector((0, 0, 0.005))
            catmull_tube(
                body,
                [ankle, t_mid, tt],
                [(0.020, 0.016), (0.017, 0.014), (0.012, 0.010)],
                segs=8,
                samples=2,
                pal_fn="foot_orange",
                cap_start="foot_orange",
                cap_end="foot_orange",
            )
            body.sphere(tt, 0.014, 0.014, 0.012, "foot_orange", segs=6, rings=4)
        # Beveled duck-foot webbing plate spanning all 3 toes cleanly at z=0.0..0.024
        body.bevel_plate(
            [
                (lx - 0.026, 0.028, 0.0),
                (lx + 0.026, 0.028, 0.0),
                (lx + 0.062, -0.114, 0.0),
                (lx, -0.142, 0.0),
                (lx - 0.062, -0.114, 0.0),
            ],
            (0.0, 0.0, 0.024),
            "foot_orange",
            "foot_orange",
            "foot_orange",
            bevel=0.22,
        )

    # Sculpted multi-layered feathered duck tail
    body.tag = "tail"
    body.sphere((0.0, 0.165, 0.225), 0.072, 0.065, 0.058, "main", segs=10, rings=5)
    for dx, dz_t, fl_y, w_t in (
        (0.0, 0.075, 0.44, 0.064),
        (0.058, 0.045, 0.41, 0.056),
        (-0.058, 0.045, 0.41, 0.056),
        (0.105, 0.010, 0.37, 0.046),
        (-0.105, 0.010, 0.37, 0.046),
    ):
        curved_blade(
            body,
            (dx * 0.32, 0.16, 0.22),
            (dx * 0.85, 0.30, 0.26 + dz_t * 0.6),
            (dx * 1.25, fl_y, 0.31 + dz_t),
            w_t * 0.82,
            w_t,
            0.022,
            "main",
            "dark",
        )

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.072, top_z)),
        ("Head", "Body", (0.0, -0.072, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.17, 0.22), (0.0, 0.44, 0.34)),
        ("Arm.L", "Body", (0.23, -0.02, 0.475), (0.28, -0.19, 0.37)),
        ("Arm.R", "Body", (-0.23, -0.02, 0.475), (-0.31, -0.16, 0.35)),
        ("Leg.L", "Root", (0.125, 0.0, hip_z), (0.125, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.125, 0.0, hip_z), (-0.125, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 4 & 5. doduojoe (#084) & dodriojoe (#085)
# --------------------------------------------------------------------------------------
def build_doduo_family_v23(spec: dict):
    """Majestic dark-chocolate-brown Gen-1 Dodrio (#085) with 3 S-curved black necks, V-crests, and creamy-tan tail fan."""
    if spec["id"] != "dodriojoe":
        return build_doduo_v23(spec)

    def _bird_beak(hc, hr, length: float, width: float, drop_z: float, pal_top: str, pal_bot: str):
        hx, hy, hz = hc
        rx, ry, rz = hr
        # Upper mandible: solid 5-sided faceted pyramid seated cleanly below Joe's chin
        b = Vector((hx, hy - ry * 0.62, hz - rz * 0.65))
        t = Vector((hx, hy - ry * 0.90 - length, hz - rz * 0.72 - drop_z))
        rings_u = []
        for s, w_sc, h_sc, dz in (
            (0.00, 1.00, 1.00, 0.000),
            (0.35, 0.76, 0.78, -drop_z * 0.25),
            (0.72, 0.42, 0.44, -drop_z * 0.62),
        ):
            p = b.lerp(t, s) + Vector((0.0, 0.0, dz * 0.15))
            hw = width * 0.5 * w_sc
            hh = width * 0.44 * h_sc
            rings_u.append([
                p + Vector((0.0, 0.0, hh)),
                p + Vector((hw, 0.0, 0.0)),
                p + Vector((hw * 0.55, 0.0, -hh * 0.45)),
                p + Vector((-hw * 0.55, 0.0, -hh * 0.45)),
                p + Vector((-hw, 0.0, 0.0)),
            ])
        vr_u = body.loft(rings_u, pal_top, closed=True, cap_start=pal_top)
        body.fan(vr_u[-1], t, pal_top)
        # Lower mandible tucked cleanly underneath
        b2 = Vector((hx, hy - ry * 0.58, hz - rz * 0.74))
        t2 = Vector((hx, hy - ry * 0.85 - length * 0.76, hz - rz * 0.78 - drop_z * 1.10))
        rings_l = []
        for s, w_sc, h_sc in ((0.0, 0.78, 0.65), (0.55, 0.52, 0.45)):
            p = b2.lerp(t2, s)
            hw = width * 0.42 * w_sc
            hh = width * 0.26 * h_sc
            rings_l.append([
                p + Vector((0.0, 0.0, hh * 0.4)),
                p + Vector((hw, 0.0, 0.0)),
                p + Vector((0.0, 0.0, -hh)),
                p + Vector((-hw, 0.0, 0.0)),
            ])
        vr_l = body.loft(rings_l, pal_bot, closed=True, cap_start=pal_bot)
        body.fan(vr_l[-1], t2, pal_bot)

    def _ostrich_foot(cx: float, cy: float, pal_leg: str, pal_claw: str):
        # Compact sculpted foot pad grounded at z = 0.0
        body.loft(
            [
                core.ellipse_ring(cx, cy + 0.015, 0.000, 0.068, 0.088, 10),
                core.ellipse_ring(cx, cy + 0.012, 0.036, 0.076, 0.096, 10),
                core.ellipse_ring(cx, cy + 0.022, 0.066, 0.056, 0.068, 10),
            ],
            pal_leg,
            closed=True,
            cap_start=pal_leg,
            cap_end=pal_leg,
        )
        # 3 bold forward-splayed articulated toes + glossy claws
        for yaw_deg, t_len, t_r in ((-28.0, 0.125, 0.026), (0.0, 0.150, 0.030), (28.0, 0.125, 0.026)):
            yr = math.radians(yaw_deg)
            dx, dy = math.sin(yr), -math.cos(yr)
            p0 = Vector((cx + dx * 0.045, cy + dy * 0.055, 0.028))
            p1 = p0 + Vector((dx * t_len * 0.52, dy * t_len * 0.52, -0.004))
            p2 = p0 + Vector((dx * t_len, dy * t_len, -0.006))
            catmull_tube(
                body,
                [p0, p1, p2],
                [(t_r, t_r * 0.92), (t_r * 0.88, t_r * 0.82), (t_r * 0.72, t_r * 0.68)],
                segs=7,
                samples=1,
                pal_fn=pal_leg,
                cap_start=pal_leg,
                cap_end=pal_leg,
            )
            with mat_slot(body, "gloss"):
                c_tip = p2 + Vector((dx * 0.068, dy * 0.068, -0.015))
                body.cone(p2, c_tip, t_r * 0.78, pal_claw, segs=6, r_tip=0.003)
        # Rear heel spur toe
        rp0 = Vector((cx, cy + 0.058, 0.038))
        rp1 = Vector((cx, cy + 0.135, 0.024))
        body.cone(rp0, rp1, 0.028, pal_leg, segs=6, r_tip=0.016)
        with mat_slot(body, "gloss"):
            body.cone(rp1, Vector((cx, cy + 0.175, 0.012)), 0.017, pal_claw, segs=5, r_tip=0.003)

    hip_z, body_cz, body_r = 0.58, 0.84, 0.365
    head_c = (0.0, -0.14, 1.64)
    head_r = (0.188, 0.174, 0.165)
    head_l = (0.40, -0.18, 1.42)
    head_r_pos = (-0.39, -0.11, 1.49)
    sub_r = (0.180, 0.166, 0.158)
    extras = [
        ("arm_l", head_l, sub_r, "choc_mid", None, (0.88, 0.84)),
        ("arm_r", head_r_pos, sub_r, "choc_mid", None, (0.88, 0.84)),
    ]

    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "claw": "#eef2f6",
            "tail_cream": "#f6e4c8",
            "tail_buff": "#e5c39c",
            "neck_blk": "#201a20",
            "neck_char": "#342c34",
            "choc_dk": "#5c3318",
            "choc_mid": "#7c4722",
            "choc_hi": "#a86738",
            "beak_tan": "#e2bf8c",
            "beak_dk": "#c59c66",
            "leg_tan": "#e0c59e",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="choc_mid",
        sculpt_rim=None,
        sculpt_scale=(0.88, 0.84),
        sculpt_segs=14,
        sculpt_rings=8,
        extra_sculpted_heads=extras,
    )

    head_list = [("head", head_c, head_r)] + [(t, ec, er) for t, ec, er, _, _, _ in extras]
    for h_tag, hc, hr in head_list:
        body.tag = h_tag
        with mat_slot(body, "matte"):
            # Bold twin jet-black V-crest plumes deeply rooted inside skull (base_out << 0.025m)
            for side_p in (1, -1):
                p0 = (hc[0] + 0.018 * side_p, hc[1] + 0.015, hc[2] + hr[2] * 0.34)
                p1 = (hc[0] + 0.115 * side_p, hc[1] + 0.11, hc[2] + hr[2] * 0.92 + 0.15)
                p2 = (hc[0] + 0.195 * side_p, hc[1] + 0.22, hc[2] + hr[2] * 0.96 + 0.27)
                curved_blade(body, p0, p1, p2, 0.068, 0.088, 0.036, "neck_blk", "neck_char", up_hint=Vector((0, -1, 0.3)))
            # Flush occipital throat plumage framing neck join behind skull
            body.sphere((hc[0], hc[1] + 0.022, hc[2] - hr[2] * 0.56), hr[0] * 0.66, hr[1] * 0.62, hr[2] * 0.46, "choc_dk", segs=10, rings=5)
        with mat_slot(body, "gloss"):
            _bird_beak(hc, hr, 0.185, 0.084, 0.026, "beak_tan", "beak_dk")

    # Plump dark-chocolate-brown feathered Gen-1 Dodrio body (flush sweeping plumage, no stripes/spikes)
    body.tag = "body"
    segs_b = 18
    ost_sec = core.Sec(
        [
            (body_cz - body_r * 0.92, 0.05, body_r * 0.52, body_r * 0.56, body_r * 0.62),
            (body_cz - body_r * 0.68, 0.03, body_r * 0.92, body_r * 0.96, body_r * 1.02),
            (body_cz - body_r * 0.34, 0.01, body_r * 1.12, body_r * 1.14, body_r * 1.20),
            (body_cz + body_r * 0.04, -0.01, body_r * 1.16, body_r * 1.16, body_r * 1.22),
            (body_cz + body_r * 0.40, -0.02, body_r * 1.04, body_r * 1.04, body_r * 1.08),
            (body_cz + body_r * 0.72, -0.03, body_r * 0.76, body_r * 0.76, body_r * 0.80),
            (body_cz + body_r * 0.96, -0.04, body_r * 0.38, body_r * 0.38, body_r * 0.40),
        ],
        pf=0.92,
        pb=1.0,
    )
    ost_rings = [ost_sec.ring(z, segs_b) for z in ost_sec.z]
    for k_r, ring in enumerate(ost_rings[1:5], start=1):
        amp = 0.030 if k_r in (1, 2) else 0.018
        for i, v in enumerate(ring):
            ang = 2.0 * math.pi * i / segs_b
            fl = 1.0 + amp * math.cos(9.0 * ang + k_r * 0.7)
            v.x *= fl
            v.y *= fl
    with mat_slot(body, "matte"):
        body.loft(
            ost_rings,
            lambda k, _i: "choc_dk" if k == 0 else "choc_mid",
            closed=True,
            cap_start="choc_dk",
            cap_end="choc_mid",
        )
        # Flush overlapping faceted flank/rump feather scallops cleanly outside body contour toward tail
        for i in range(12):
            sym_i = min(i, 11 - i)
            ang = -math.pi / 2 + 2.0 * math.pi * (i + 0.5) / 12.0
            ca, sa = math.cos(ang), math.sin(ang)
            b_p = Vector((ca * body_r * 0.98, sa * body_r * 1.00, body_cz - body_r * 0.08))
            m_p = Vector((ca * body_r * 1.18, sa * body_r * 1.22 + 0.04, body_cz - body_r * 0.34))
            t_p = Vector((ca * body_r * 0.94, sa * body_r * 0.98 + 0.10, body_cz - body_r * 0.62))
            p_f = "choc_dk" if sa > 0.15 else ("choc_mid" if sym_i % 2 == 0 else "choc_hi")
            curved_blade(
                body, b_p, m_p, t_p, 0.215, 0.235, 0.056,
                p_f, "choc_dk",
                up_hint=Vector((ca, sa, 0.25)).normalized(),
            )
        # Fluffy dark chest-shoulder plumage collar where all 3 black necks root
        body.sphere((0.0, -0.02, body_cz + body_r * 0.68), 0.245, 0.205, 0.125, "choc_dk", segs=14, rings=6)

    # Dramatic 3-plume creamy-tan arched tail fan + flanking coverts (sweeping tall & visible)
    body.tag = "tail"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.24, body_cz + 0.03), 0.145, 0.125, 0.115, "choc_dk", segs=10, rings=5)
        for ang, tilt_z, len_y, w_b, w_m, p_top, p_bot in (
            (-0.62, 0.68, 0.68, 0.200, 0.330, "tail_cream", "tail_buff"),
            (0.00, 0.82, 0.78, 0.220, 0.360, "tail_cream", "tail_buff"),
            (0.62, 0.68, 0.68, 0.200, 0.330, "tail_cream", "tail_buff"),
        ):
            p0 = Vector((math.sin(ang) * 0.06, 0.18, body_cz + 0.04))
            p1 = Vector((math.sin(ang) * 0.36, 0.18 + len_y * 0.48, body_cz + tilt_z * 0.54))
            p2 = Vector((math.sin(ang) * 0.64, 0.18 + len_y, body_cz + tilt_z))
            curved_blade(body, p0, p1, p2, w_b, w_m, 0.056, p_top, p_bot, up_hint=Vector((0.0, 0.32, 0.94)))
            catmull_tube(
                body,
                [p0 + Vector((0, 0, 0.015)), p1 + Vector((0, 0, 0.018)), p2 * 0.96 + p0 * 0.04],
                [(0.026, 0.020), (0.020, 0.014), (0.008, 0.008)],
                segs=5, samples=1, pal_fn="tail_plume", cap_start="tail_plume", cap_end="tail_cream",
            )
        for ang in (-0.32, 0.32):
            p0 = Vector((math.sin(ang) * 0.05, 0.22, body_cz - 0.02))
            p1 = Vector((math.sin(ang) * 0.24, 0.44, body_cz + 0.26))
            p2 = Vector((math.sin(ang) * 0.40, 0.60, body_cz + 0.42))
            curved_blade(body, p0, p1, p2, 0.155, 0.225, 0.042, "tail_buff", "tail_plume", up_hint=Vector((0.0, 0.38, 0.92)))

    # 3 expressive S-curved jet-black feathered necks at dynamic staggered heights & angles
    top_z = body_cz + body_r * 0.72
    neck_defs = [
        ("head", head_c, (0.0, -0.04, top_z - 0.04), (0.0, 0.075, top_z + 0.18), (0.0, -0.17, top_z + 0.38)),
        ("arm_l", head_l, (0.14, -0.04, top_z - 0.05), (0.31, 0.055, top_z + 0.10), (0.40, -0.16, top_z + 0.24)),
        ("arm_r", head_r_pos, (-0.14, -0.04, top_z - 0.05), (-0.30, 0.055, top_z + 0.12), (-0.39, -0.11, top_z + 0.28)),
    ]
    for n_tag, hc, base_n, c1, c2 in neck_defs:
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere(base_n, 0.128, 0.122, 0.105, "neck_blk", segs=10, rings=5)
            body.sphere((base_n[0], base_n[1], base_n[2] + 0.025), 0.118, 0.112, 0.055, "choc_dk", segs=10, rings=4)
        body.tag = n_tag
        top_n = (hc[0], hc[1] + 0.015, hc[2] - 0.082)
        with mat_slot(body, "matte"):
            body.sphere((hc[0], hc[1] + 0.012, hc[2] - 0.095), 0.104, 0.098, 0.082, "choc_mid", segs=10, rings=5)
            catmull_tube(
                body,
                [base_n, c1, c2, top_n],
                [(0.098, 0.096), (0.076, 0.076), (0.070, 0.070), (0.084, 0.084)],
                segs=10,
                samples=2,
                pal_fn=lambda k, _i: "neck_char" if k % 2 == 1 else "neck_blk",
                cap_start="neck_blk",
                cap_end="neck_blk",
            )

    # Strong sculpted feathered drumsticks & sturdy 3-toed ostrich talons
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        lx = 0.160 * side
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((lx * 0.88, 0.01, hip_z + 0.05), 0.155, 0.152, 0.155, "choc_mid", segs=10, rings=5)
        body.tag = tag
        with mat_slot(body, "matte"):
            # Feathered muscular drumstick tapering to a jagged feathered cuff above the hock
            drum_top = (lx, 0.01, hip_z + 0.04)
            drum_bot = (lx * 1.04, 0.045, hip_z * 0.66)
            catmull_tube(
                body,
                [drum_top, ((drum_top[0] + drum_bot[0]) * 0.5, 0.03, hip_z * 0.86), drum_bot],
                [(0.145, 0.142), (0.125, 0.125), (0.096, 0.096)],
                segs=10,
                samples=1,
                pal_fn=lambda k, _i: "choc_dk" if k >= 2 else "choc_mid",
                cap_start="choc_mid",
                cap_end="choc_dk",
            )
            for ci in range(7):
                ca = 2.0 * math.pi * ci / 7.0
                body.cone(
                    (drum_bot[0] + math.cos(ca) * 0.068, drum_bot[1] + math.sin(ca) * 0.068, drum_bot[2] + 0.02),
                    (drum_bot[0] + math.cos(ca) * 0.105, drum_bot[1] + math.sin(ca) * 0.105, drum_bot[2] - 0.06),
                    0.042, "choc_dk" if ci % 2 == 0 else "choc_mid", segs=5,
                )
        knee = (lx * 1.05, 0.102, hip_z * 0.52)
        ankle = (lx * 1.05, -0.022, 0.048)
        catmull_tube(
            body,
            [drum_bot, knee, ankle],
            [(0.078, 0.078), (0.066, 0.068), (0.056, 0.058)],
            segs=9,
            samples=2,
            pal_fn=lambda k, _i: "beak_dk" if k % 3 == 1 else "leg_tan",
            cap_start="leg_tan",
            cap_end="leg_tan",
        )
        body.sphere(knee, 0.072, 0.074, 0.072, "leg_tan", segs=8, rings=4)
        _ostrich_foot(lx * 1.05, -0.042, "leg_tan", "claw")

    h_top = head_c[2]
    w_body, w_tail = _radial_seam_weight_fns(Vector((0.0, 0.24, body_cz + 0.02)), half_w=0.24, b_a="Body", b_b="Tail")
    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, body_cz + 0.22)),
        ("Head", "Body", (0.0, -0.04, top_z - 0.03), (0.0, -0.14, h_top + 0.14)),
        ("Tail", "Body", (0.0, 0.24, body_cz + 0.02), (0.0, 0.58, body_cz + 0.24)),
        ("Arm.L", "Body", (0.14, -0.04, top_z - 0.04), (head_l[0], head_l[1], head_l[2] + 0.14)),
        ("Arm.R", "Body", (-0.14, -0.04, top_z - 0.04), (head_r_pos[0], head_r_pos[1], head_r_pos[2] + 0.14)),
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
        face_target=(0.0, -0.12, 1.56),
        weight_overrides={"body": w_body, "tail": w_tail},
    )


# --------------------------------------------------------------------------------------
# 6 & 7. seeljoe (#086) & dewgongjoe (#087)
# Subtle ice-blue beveled shading so silhouettes pop cleanly on white backgrounds!
# --------------------------------------------------------------------------------------
def build_seal_v23(spec: dict):
    is_dewgong = spec["id"] == "dewgongjoe"
    z_lift = 0.065 if is_dewgong else 0.110
    if is_dewgong:
        head_c = (0.0, -0.345, 0.610 + z_lift)
        head_r = (0.166, 0.156, 0.142)
    else:
        head_c = (0.0, -0.285, 0.435 + z_lift)
        head_r = (0.190, 0.178, 0.160)

    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "tongue_pk": "#ea6d98",
            "seal_mid": "#eaf2fc" if is_dewgong else "#d8e9fa",
            "seal_sh": "#8fb4de" if is_dewgong else "#7aa5d6",
            "seal_hi": "#f7fbff" if is_dewgong else "#f0f7fe",
            "fluke_lt": "#cce0f5" if is_dewgong else "#bed7f2",
            "muzzle_cr": "#f2f6fc" if is_dewgong else "#f6ecda",
            "ivory": "#fbf2d4" if is_dewgong else "#fcf6e2",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="seal_mid",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
    )
    body.tag = "head"
    if is_dewgong:
        # Serene sleek arctic dugong lower-chin contour blended seamlessly under Joe's face
        muz_y = head_c[1] - head_r[1] * 0.40
        muz_z = head_c[2] - head_r[2] * 0.62
        body.sphere((0.0, muz_y, muz_z), 0.115, 0.095, 0.068, "seal_mid", segs=12, rings=6)
        # Sharper sculpted ivory crown unicorn horn seated deeply above Joe's brow
        with mat_slot(body, "gloss"):
            body.cone(
                (0.0, head_c[1] - 0.015, head_c[2] + head_r[2] * 0.54),
                (0.0, head_c[1] - 0.165, head_c[2] + head_r[2] + 0.275),
                0.052,
                "ivory",
                segs=8,
                r_tip=0.004,
            )
    else:
        # Cute plump warm-cream cheek pads & playful pink tongue tucked cleanly below Joe's chin
        muz_y = head_c[1] - head_r[1] * 0.72
        muz_z = head_c[2] - head_r[2] * 0.74
        body.sphere((0.0, head_c[1] - 0.085, head_c[2] - 0.112), 0.108, 0.088, 0.058, "seal_mid", segs=12, rings=6)
        for side in (1, -1):
            body.sphere((0.038 * side, muz_y, muz_z), 0.050, 0.044, 0.032, "muzzle_cr", segs=10, rings=5)
        body.sphere((0.0, muz_y - 0.005, muz_z + 0.004), 0.042, 0.036, 0.026, "muzzle_cr", segs=10, rings=5)
        with mat_slot(body, "gloss"):
            for side in (1, -1):
                body.cone(
                    (0.034 * side, muz_y - 0.018, muz_z - 0.008),
                    (0.036 * side, muz_y - 0.022, muz_z - 0.032),
                    0.009,
                    "ivory",
                    segs=5,
                    r_tip=0.002,
                )
            body.sphere((0.0, muz_y - 0.020, muz_z - 0.024), 0.032, 0.026, 0.013, "tongue_pk", segs=8, rings=4)
            # Crisp sculpted ivory forehead unicorn horn seated deeply inside skull above brow
            body.cone(
                (0.0, head_c[1] - 0.016, head_c[2] + head_r[2] * 0.56),
                (0.0, head_c[1] - 0.140, head_c[2] + head_r[2] + 0.175),
                0.048,
                "ivory",
                segs=8,
                r_tip=0.007,
            )

    if is_dewgong:
        # Longer, gracefully arched luminous arctic dugong/mermaid body with swan-like neck curve
        ctrl = [
            (0.0, head_c[1] + 0.042, head_c[2] - 0.070),
            (0.0, -0.255, 0.440 + z_lift),
            (0.0, -0.105, 0.255 + z_lift),
            (0.020, 0.145, 0.185 + z_lift),
            (0.165, 0.385, 0.265 + z_lift),
            (0.315, 0.535, 0.460 + z_lift),
            (0.395, 0.575, 0.650 + z_lift),
        ]
        r_b = 0.276
        rads = [
            (0.125, 0.120),
            (r_b * 0.76, r_b * 0.72),
            (r_b, r_b * 0.88),
            (r_b * 0.86, r_b * 0.76),
            (r_b * 0.56, r_b * 0.48),
            (0.104, 0.084),
            (0.072, 0.056),
        ]
    else:
        # Plump, charming S-arched sea-lion body with expressive curved chest & neck
        ctrl = [
            (0.0, head_c[1] + 0.044, head_c[2] - 0.072),
            (0.0, -0.185, 0.295 + z_lift),
            (0.0, -0.025, 0.215 + z_lift),
            (0.008, 0.195, 0.190 + z_lift),
            (0.065, 0.415, 0.280 + z_lift),
            (0.130, 0.545, 0.450 + z_lift),
        ]
        r_b = 0.324
        rads = [
            (0.144, 0.132),
            (r_b * 0.84, r_b * 0.74),
            (r_b, r_b * 0.84),
            (r_b * 0.86, r_b * 0.72),
            (r_b * 0.52, r_b * 0.44),
            (0.090, 0.068),
        ]

    def seal_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.z > 0.22:
            return "seal_sh"
        if nrm.z < -0.24 or (center.y < -0.04 and nrm.y < -0.24):
            return "seal_hi"
        return "seal_mid"

    pts, _ = catmull_tube(
        body,
        ctrl,
        rads,
        segs=18 if is_dewgong else 16,
        samples=5,
        tag_fn=lambda t: "tail" if t > 0.76 else "body",
        cap_start="seal_mid",
        cap_end="seal_sh",
        pal_pos_fn=seal_pal,
        up_hint=Vector((0, 0, 1)),
    )
    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) > 0.76)
    p_seam = tuple(pts[seam_i])
    w_body, w_tail = _radial_seam_weight_fns(pts[seam_i], half_w=0.45, b_a="Body", b_b="Tail")

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((r_b * 0.72 * side, -0.150, 0.205 + z_lift), 0.110, 0.118, 0.090, "seal_mid", segs=10, rings=5)
        body.tag = tag
        if is_dewgong:
            # Long graceful sweeping winged pectoral flippers cleanly seated into shoulders
            b = Vector((r_b * 0.66 * side, -0.150, 0.205 + z_lift))
            m = Vector(((r_b + 0.25) * side, -0.185, 0.115 + z_lift))
            t = Vector(((r_b + 0.52) * side, 0.065, 0.030 + z_lift))
            catmull_tube(
                body,
                [b, m, t],
                [(0.056, 0.044), (0.038, 0.030), (0.015, 0.012)],
                segs=8,
                samples=3,
                pal_fn="seal_mid",
                cap_start="seal_mid",
                cap_end="seal_sh",
            )
            curved_blade(body, b, m, t, 0.180, 0.255, 0.046, "fluke_lt", "seal_sh", up_hint=Vector((0.0, -0.60, 0.80)))
        else:
            # Broad sculpted aquatic sea-lion front flippers cleanly seated into shoulders
            b = Vector((r_b * 0.72 * side, -0.150, 0.200 + z_lift))
            m = Vector(((r_b + 0.14) * side, -0.205, 0.105 + z_lift))
            t = Vector(((r_b + 0.29) * side, -0.070, 0.025 + z_lift))
            catmull_tube(
                body,
                [b, m, t],
                [(0.060, 0.046), (0.042, 0.032), (0.018, 0.014)],
                segs=8,
                samples=3,
                pal_fn="seal_mid",
                cap_start="seal_mid",
                cap_end="seal_sh",
            )
            curved_blade(body, b, m, t, 0.200, 0.260, 0.056, "fluke_lt", "seal_sh", up_hint=Vector((0.0, -0.65, 0.75)))

    body.tag = "tail"
    t_tip = Vector(ctrl[-1])
    body.sphere(t_tip, 0.076, 0.076, 0.064, "seal_sh", segs=10, rings=5)
    if is_dewgong:
        # Dramatic wide flowing wavy-edged split mermaid-tail fluke with crisp faceted ice-blue shading
        for side in (1, -1):
            curved_blade(
                body,
                t_tip,
                t_tip + Vector((0.21 * side + 0.06, 0.05, 0.13)),
                t_tip + Vector((0.42 * side + 0.10, 0.11, 0.24)),
                0.185,
                0.285,
                0.044,
                "fluke_lt",
                "seal_sh",
                up_hint=Vector((-0.22, -0.75, 0.62)),
            )
            curved_blade(
                body,
                t_tip + Vector((0.02 * side, 0.01, 0.01)),
                t_tip + Vector((0.11 * side + 0.04, 0.09, 0.16)),
                t_tip + Vector((0.19 * side + 0.06, 0.19, 0.28)),
                0.145,
                0.220,
                0.036,
                "seal_sh",
                "fluke_lt",
                up_hint=Vector((-0.22, -0.75, 0.62)),
            )
    else:
        # Sweeping flared forked sea-lion tail fluke with crisp readable facets
        for side in (1, -1):
            curved_blade(
                body,
                t_tip,
                t_tip + Vector((0.16 * side + 0.03, 0.05, 0.12)),
                t_tip + Vector((0.29 * side + 0.05, 0.11, 0.24)),
                0.155,
                0.230,
                0.044,
                "fluke_lt",
                "seal_sh",
                up_hint=Vector((-0.12, -0.75, 0.65)),
            )
            curved_blade(
                body,
                t_tip,
                t_tip + Vector((0.08 * side + 0.02, 0.08, 0.14)),
                t_tip + Vector((0.14 * side + 0.03, 0.15, 0.25)),
                0.120,
                0.175,
                0.036,
                "seal_sh",
                "fluke_lt",
                up_hint=Vector((-0.12, -0.75, 0.65)),
            )

    bones = [
        ("Root", None, (0.0, 0.04, 0.12 + z_lift), (0.0, -0.10, 0.24 + z_lift)),
        ("Body", "Root", (0.0, -0.10, 0.24 + z_lift), (0.0, head_c[1] + 0.036, head_c[2] - 0.08)),
        ("Head", "Body", (0.0, head_c[1] + 0.036, head_c[2] - 0.08), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", p_seam, t_tip),
        ("Arm.L", "Body", (r_b * 0.72, -0.150, 0.205 + z_lift), (r_b + 0.42, -0.05, 0.03 + z_lift)),
        ("Arm.R", "Body", (-r_b * 0.72, -0.150, 0.205 + z_lift), (-r_b - 0.42, -0.05, 0.03 + z_lift)),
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
# Distinct Gen-1 royal-violet Grimer mound vs heavy sprawling deep-plum Muk toxic titan
# --------------------------------------------------------------------------------------
def build_sludge_v23(spec: dict):
    is_muk = spec["id"] == "mukjoe"
    r = 0.36 if is_muk else 0.235
    fc = (0.0, -0.188 if is_muk else -0.148, 0.485 if is_muk else 0.430)
    fr = (0.232, 0.202, 0.202) if is_muk else (0.188, 0.168, 0.168)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra=(
            {
                "ooze_main": "#744996",
                "ooze_hi": "#9768b8",
                "ooze_dk": "#4b2b66",
                "ooze_deep": "#301944",
            }
            if is_muk
            else {
                "ooze_main": "#a372ca",
                "ooze_hi": "#c296e4",
                "ooze_dk": "#6e4492",
                "ooze_deep": "#4c2a6a",
            }
        ),
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.74, 0.72) if is_muk else (0.78, 0.76),
        flush_tag="body",
        flush_rim="ooze_dk",
        flush_rim_width=0.018 if is_muk else 0.015,
        flush_protrude=0.018,
    )
    body.tag = "body"
    segs = 32 if is_muk else 26

    def sym_wave(phi: float, phase: float = 0.0) -> float:
        # phi=0 is front center (-Y); cosine harmonics guarantee exact L/R symmetry.
        return 0.44 * math.cos(2.0 * phi) + 0.34 * math.cos(4.0 * phi) + 0.22 * math.cos(6.0 * phi + phase)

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
    ):
        pts = []
        for i in range(segs):
            phi = 2.0 * math.pi * i / segs
            s, c = math.sin(phi), math.cos(phi)  # s = X sign, -c = Y sign (front at phi=0)
            front_w = max(0.0, c) ** 2
            fd = 1.0 - (1.0 - front_damp) * front_w
            w = 1.0 + amp * fd * sym_wave(phi, phase) + front_bulge * front_w
            # Sculpted brow overhang pushes front-lateral brow slightly forward & dips center on Muk
            brow_dy = 0.0
            brow_dz = 0.0
            if brow_push != 0.0 and c > 0.25:
                arch = math.sin(min(math.pi, abs(phi) * 1.45))
                brow_dy = -brow_push * (0.55 + 0.45 * arch)
                brow_dz = -brow_push * (0.45 if is_muk else -0.25) * (1.0 - arch)
            vz = max(0.0, z + dz * (1.0 - 0.65 * front_w) * math.cos(4.0 * phi) + brow_dz)
            pts.append(Vector((s * rx * w, cy - c * ry * w + brow_dy, vz)))
        return pts

    with mat_slot(body, "gloss"):
        # Continuous multi-wave melted puddle skirt (all vertices z >= 0.0, zero pebble-necklace spheres)
        if is_muk:
            pud = [
                wring(0.000, 0.06, 0.84, 0.75, 0.20, front_damp=0.78, dz=0.0),
                wring(0.024, 0.06, 0.86, 0.77, 0.21, front_damp=0.78, dz=0.012),
                wring(0.064, 0.055, 0.76, 0.68, 0.17, front_damp=0.68, dz=0.018),
                wring(0.115, 0.045, 0.64, 0.57, 0.12, front_damp=0.52, dz=0.014),
            ]
        else:
            pud = [
                wring(0.000, 0.03, 0.54, 0.49, 0.17, front_damp=0.78, dz=0.0),
                wring(0.018, 0.03, 0.55, 0.50, 0.18, front_damp=0.78, dz=0.010),
                wring(0.050, 0.028, 0.48, 0.43, 0.14, front_damp=0.65, dz=0.014),
                wring(0.092, 0.022, 0.40, 0.36, 0.09, front_damp=0.48, dz=0.010),
            ]
        body.loft(
            pud,
            lambda k, _i: "ooze_deep" if k == 0 else ("ooze_dk" if k == 1 else "ooze_main"),
            cap_start="ooze_deep",
            cap_end="ooze_main",
        )

        # Smooth organic melted-wave sludge mound torso (uniform rich purple, NO zebra striping)
        if is_muk:
            keys = [
                (0.075, 0.040, 0.64, 0.54, 0.12, 0.45, 0.016, 0.0, 0.04, 0.0),
                (0.180, 0.020, 0.58, 0.47, 0.09, 0.30, 0.014, 0.2, 0.05, 0.0),
                (0.295, 0.000, 0.50, 0.40, 0.07, 0.20, 0.010, 0.4, 0.04, 0.0),
                (fc[2] - fr[2] * 0.40, fc[1] + 0.088, fr[0] * 1.88, fr[1] * 1.28, 0.05, 0.0, 0.0, 0.0, 0.02, 0.0),
                (fc[2] + fr[2] * 0.14, fc[1] + 0.098, fr[0] * 1.76, fr[1] * 1.22, 0.04, 0.0, 0.0, 0.0, 0.01, 0.0),
                (fc[2] + fr[2] * 0.68, fc[1] + 0.112, fr[0] * 1.46, fr[1] * 1.15, 0.04, 0.0, 0.0, 0.0, 0.01, 0.026),
                (fc[2] + fr[2] * 1.04, fc[1] + 0.155, fr[0] * 1.00, fr[1] * 0.94, 0.03, 0.0, 0.0, 0.0, 0.0, 0.014),
                (fc[2] + fr[2] * 1.24, fc[1] + 0.215, fr[0] * 0.48, fr[1] * 0.54, 0.02, 0.0, 0.0, 0.0, 0.0, 0.0),
            ]
        else:
            keys = [
                (0.065, 0.020, 0.40, 0.35, 0.10, 0.45, 0.012, 0.0, 0.04, 0.0),
                (0.155, 0.008, 0.35, 0.30, 0.08, 0.30, 0.012, 0.2, 0.04, 0.0),
                (0.245, -0.005, 0.30, 0.26, 0.05, 0.15, 0.008, 0.4, 0.03, 0.0),
                (fc[2] - fr[2] * 0.40, fc[1] + 0.072, fr[0] * 1.40, fr[1] * 1.12, 0.04, 0.0, 0.0, 0.0, 0.02, 0.0),
                (fc[2] + fr[2] * 0.16, fc[1] + 0.080, fr[0] * 1.34, fr[1] * 1.08, 0.03, 0.0, 0.0, 0.0, 0.01, 0.0),
                (fc[2] + fr[2] * 0.72, fc[1] + 0.095, fr[0] * 1.16, fr[1] * 1.04, 0.03, 0.0, 0.0, 0.0, 0.01, 0.018),
                (fc[2] + fr[2] * 1.12, fc[1] + 0.140, fr[0] * 0.80, fr[1] * 0.84, 0.02, 0.0, 0.0, 0.0, 0.0, 0.010),
                (fc[2] + fr[2] * 1.34, fc[1] + 0.190, fr[0] * 0.40, fr[1] * 0.44, 0.02, 0.0, 0.0, 0.0, 0.0, 0.0),
            ]
        body_rings = [wring(*row) for row in keys]
        body.loft(
            body_rings,
            lambda k, _i: "ooze_hi" if k >= 6 else "ooze_main",
            cap_start="ooze_main",
            cap_end="ooze_hi",
        )

        # Low half-submerged puddle wave folds (carefully kept above z >= 0.0!)
        skirt_lobes = (
            ((34, 0.24, 0.56, 0.068, "ooze_main"), (96, 0.22, 0.58, 0.062, "ooze_dk"))
            if is_muk
            else ((36, 0.15, 0.37, 0.048, "ooze_main"), (102, 0.14, 0.36, 0.044, "ooze_dk"))
        )
        for side in (1, -1):
            for ang_deg, sz_r, rr, h_z, pk in skirt_lobes:
                phi = math.radians(ang_deg) * side
                lx, ly = math.sin(phi) * rr, (0.04 if is_muk else 0.02) - math.cos(phi) * rr * 0.90
                body.sphere((lx, ly, h_z + 0.004), sz_r, sz_r * 0.94, h_z, pk, segs=10, rings=5)

        if is_muk:
            # Bubbling toxic ooze blisters embedded safely above z = 0.0 in Muk's wide puddle
            for side in (1, -1):
                for bx, by, br, pk in ((0.46, -0.42, 0.072, "ooze_hi"), (0.68, -0.06, 0.064, "ooze_main"), (0.50, 0.40, 0.068, "ooze_dk")):
                    bz_r = br * 0.58
                    body.sphere((side * bx, by, bz_r + 0.004), br, br * 0.96, bz_r, pk, segs=8, rings=5)
                    body.sphere((side * bx, by, 0.020), br * 1.28, br * 1.20, 0.018, "ooze_dk", segs=8, rings=4)

            # Heavy cascading overhanging melted shoulder folds on Muk
            for side in (1, -1):
                sh_fold = [
                    [
                        Vector((side * 0.24, -0.06, 0.56)),
                        Vector((side * 0.42, -0.14, 0.52)),
                        Vector((side * 0.50, 0.02, 0.49)),
                        Vector((side * 0.40, 0.22, 0.52)),
                        Vector((side * 0.22, 0.24, 0.56)),
                    ],
                    [
                        Vector((side * 0.30, -0.08, 0.47)),
                        Vector((side * 0.50, -0.16, 0.43)),
                        Vector((side * 0.58, 0.04, 0.40)),
                        Vector((side * 0.48, 0.25, 0.43)),
                        Vector((side * 0.26, 0.26, 0.47)),
                    ],
                    [
                        Vector((side * 0.34, -0.06, 0.38)),
                        Vector((side * 0.52, -0.14, 0.34)),
                        Vector((side * 0.60, 0.05, 0.31)),
                        Vector((side * 0.50, 0.24, 0.34)),
                        Vector((side * 0.28, 0.23, 0.38)),
                    ],
                ]
                body.loft(sh_fold, lambda k, _i: "ooze_hi" if k == 0 else ("ooze_dk" if k == 2 else "ooze_main"), closed=True, cap_start="ooze_hi", cap_end="ooze_dk")
                body.sphere((side * 0.36, 0.14, 0.42), 0.24, 0.22, 0.18, "ooze_main", segs=10, rings=6)
        else:
            # Grimer's rounder slumped shoulders & taller charming mound dome
            for side in (1, -1):
                body.sphere((side * 0.24, 0.04, 0.38), 0.145, 0.140, 0.135, "ooze_main", segs=10, rings=6)
            body.sphere((0.0, 0.14, 0.36), 0.22, 0.18, 0.18, "ooze_main", segs=10, rings=6)
            body.sphere((0.0, 0.08, 0.57), 0.18, 0.16, 0.14, "ooze_hi", segs=10, rings=5)

        # Sculpted brow & cheek bolsters (half-recessed INSIDE head dome so they merge organically)
        if is_muk:
            for side in (1, -1):
                brow_ctrl = [
                    (side * 0.022, fc[1] - fr[1] * 0.44, fc[2] + fr[2] * 0.66),
                    (side * 0.125, fc[1] - fr[1] * 0.34, fc[2] + fr[2] * 0.78),
                    (side * 0.240, fc[1] + fr[1] * 0.02, fc[2] + fr[2] * 0.62),
                ]
                catmull_tube(
                    body,
                    brow_ctrl,
                    [(0.044, 0.036), (0.062, 0.048), (0.056, 0.046)],
                    segs=8,
                    samples=2,
                    pal_fn="ooze_dk",
                    cap_start="ooze_dk",
                    cap_end="ooze_dk",
                )
        else:
            for side in (1, -1):
                brow_ctrl = [
                    (side * 0.025, fc[1] + fr[1] * 0.05, fc[2] + fr[2] * 0.82),
                    (side * 0.110, fc[1] + fr[1] * 0.08, fc[2] + fr[2] * 0.88),
                    (side * 0.195, fc[1] + fr[1] * 0.24, fc[2] + fr[2] * 0.68),
                ]
                catmull_tube(
                    body,
                    brow_ctrl,
                    [(0.040, 0.034), (0.050, 0.040), (0.046, 0.038)],
                    segs=8,
                    samples=2,
                    pal_fn="ooze_main",
                    cap_start="ooze_main",
                    cap_end="ooze_main",
                )

        # Expressive reaching sludge arms & 3-fingered ooze hands
        if is_muk:
            # Muk: huge heavy looming toxic claws sweeping wide-forward with viscous ooze tendrils
            arm_r = 0.156
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = "body"
                sh = Vector((side * 0.40, -0.02, 0.42))
                body.sphere(sh, 0.19, 0.18, 0.16, "ooze_main", segs=10, rings=6)

                body.tag = tag
                el = Vector((side * 0.60, -0.14, 0.35))
                wr = Vector((side * 0.56, -0.40, 0.30))
                catmull_tube(
                    body,
                    [sh, el, wr],
                    [(arm_r * 1.20, arm_r * 1.08), (arm_r * 1.06, arm_r * 0.96), (arm_r * 0.96, arm_r * 0.86)],
                    segs=10,
                    samples=3,
                    pal_fn="ooze_main",
                    cap_start="ooze_main",
                    cap_end="ooze_main",
                )
                body.sphere(el, arm_r * 1.12, arm_r * 1.04, arm_r * 0.96, "ooze_hi", segs=9, rings=5)
                palm = wr + Vector((-side * 0.02, -0.08, -0.01))
                body.sphere(palm, arm_r * 1.10, arm_r * 1.06, arm_r * 0.82, "ooze_main", segs=10, rings=5)
                for fx_off, fz_off, f_len, f_pk in (
                    (-0.68, 0.08, 0.17, "ooze_hi"),
                    (0.00, 0.22, 0.20, "ooze_main"),
                    (0.68, 0.05, 0.16, "ooze_dk"),
                ):
                    fb = palm + Vector((side * fx_off * arm_r * 0.82, -arm_r * 0.62, fz_off * arm_r * 0.42))
                    fm = fb + Vector((side * (fx_off * 0.04 - 0.02), -f_len * 0.55, fz_off * 0.07 - 0.01))
                    ft = fb + Vector((side * (fx_off * 0.06 - 0.04), -f_len, fz_off * 0.08 - 0.06))
                    catmull_tube(
                        body,
                        [fb, fm, ft],
                        [(arm_r * 0.40, arm_r * 0.36), (arm_r * 0.32, arm_r * 0.28), (arm_r * 0.16, arm_r * 0.15)],
                        segs=7,
                        samples=2,
                        pal_fn=f_pk,
                        cap_start=f_pk,
                        cap_end=f_pk,
                    )
                # Thick viscous curved ooze drips melting from elbow & forearm (organic lobes, not pegs)
                catmull_tube(
                    body,
                    [el + Vector((0.0, 0.0, -arm_r * 0.35)), el + Vector((-side * 0.03, 0.01, -arm_r * 0.95)), el + Vector((-side * 0.06, 0.03, -arm_r * 1.45))],
                    [(arm_r * 0.54, arm_r * 0.46), (arm_r * 0.40, arm_r * 0.36), (arm_r * 0.26, arm_r * 0.24)],
                    segs=7,
                    samples=2,
                    pal_fn="ooze_dk",
                    cap_start="ooze_dk",
                    cap_end="ooze_dk",
                )
        else:
            # Grimer: two expressive forward-and-upward reaching arms with 3-fingered ooze hands
            arm_r = 0.098
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = "body"
                sh = Vector((side * 0.24, -0.02, 0.35))
                body.sphere(sh, 0.118, 0.112, 0.105, "ooze_main", segs=9, rings=5)

                body.tag = tag
                el = Vector((side * 0.36, -0.14, 0.33))
                wr = Vector((side * 0.40, -0.30, 0.46))
                catmull_tube(
                    body,
                    [sh, el, wr],
                    [(arm_r * 1.16, arm_r * 1.06), (arm_r * 1.04, arm_r * 0.94), (arm_r * 0.92, arm_r * 0.84)],
                    segs=10,
                    samples=3,
                    pal_fn="ooze_main",
                    cap_start="ooze_main",
                    cap_end="ooze_main",
                )
                body.sphere(el, arm_r * 1.08, arm_r * 1.02, arm_r * 0.96, "ooze_main", segs=8, rings=5)
                palm = wr + Vector((side * 0.01, -0.05, 0.03))
                body.sphere(palm, arm_r * 1.02, arm_r * 0.96, arm_r * 0.86, "ooze_hi", segs=9, rings=5)
                for fx_off, fz_off, f_len, f_pk in (
                    (-0.66, 0.22, 0.11, "ooze_hi"),
                    (0.00, 0.42, 0.13, "ooze_main"),
                    (0.66, 0.16, 0.105, "ooze_hi"),
                ):
                    fb = palm + Vector((side * fx_off * arm_r * 0.72, -arm_r * 0.46, fz_off * arm_r * 0.42))
                    fm = fb + Vector((side * fx_off * 0.03, -f_len * 0.50, fz_off * 0.07 + 0.035))
                    ft = fb + Vector((side * fx_off * 0.05, -f_len * 0.88, fz_off * 0.09 + 0.045))
                    catmull_tube(
                        body,
                        [fb, fm, ft],
                        [(arm_r * 0.36, arm_r * 0.33), (arm_r * 0.29, arm_r * 0.27), (arm_r * 0.16, arm_r * 0.15)],
                        segs=7,
                        samples=2,
                        pal_fn=f_pk,
                        cap_start=f_pk,
                        cap_end=f_pk,
                    )
                # Soft rounded melted ooze drip lobe under elbow (not a sharp peg)
                body.sphere(el + Vector((0.0, 0.0, -arm_r * 0.78)), arm_r * 0.52, arm_r * 0.48, arm_r * 0.68, "ooze_dk", segs=7, rings=4)

    bones = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, 0.22)),
        ("Body", "Root", (0.0, 0.0, 0.22), (0.0, fc[1], fc[2] + 0.16)),
        ("Head", "Body", (0.0, fc[1], fc[2]), (0.0, fc[1], fc[2] + fr[2])),
        ("Tail", "Body", (0.0, r * 0.85, 0.14), (0.0, r * 1.45, 0.16)),
        ("Arm.L", "Body", (0.40 if is_muk else 0.24, -0.02, 0.42 if is_muk else 0.35), (0.56 if is_muk else 0.40, -0.40 if is_muk else -0.30, 0.30 if is_muk else 0.46)),
        ("Arm.R", "Body", (-0.40 if is_muk else -0.24, -0.02, 0.42 if is_muk else 0.35), (-0.56 if is_muk else -0.40, -0.40 if is_muk else -0.30, 0.30 if is_muk else 0.46)),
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
    hc = (0.0, -0.02, 0.58)
    hr = (0.262, 0.228, 0.226)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "main": "#5a4d7c",
            "dark": "#352b4f",
            "hi": "#7c6ea3",
            "mouth": "#231236",
            "tongue": "#d45684",
        },
        face_mode="flush",
        flush_c=hc,
        flush_r=hr,
        flush_scale=(0.78, 0.76),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.018,
    )
    body.tag = "head"
    # Wide angular menacing Gen-1 Haunter ghost skull (deep smoky plum-indigo, diamond cheek-flare)
    skull_sec = core.Sec(
        [
            (hc[2] - 0.220, hc[1] + 0.015, 0.175, 0.172, 0.170),
            (hc[2] - 0.105, hc[1] - 0.005, 0.264, 0.218, 0.220),
            (hc[2] + 0.015, hc[1] - 0.006, 0.292, 0.230, 0.238),
            (hc[2] + 0.135, hc[1] + 0.012, 0.262, 0.204, 0.228),
            (hc[2] + 0.228, hc[1] + 0.048, 0.155, 0.130, 0.160),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([skull_sec.ring(z, 16) for z in skull_sec.z], "main", cap_start="dark", cap_end="main")
    # Sculpted triangular bat-brow peaks + angular cheekbone flares framing Joe's face cleanly (zero clip)
    for side in (1, -1):
        catmull_tube(
            body,
            [
                (0.03 * side, hc[1] - 0.170, hc[2] + 0.145),
                (0.16 * side, hc[1] - 0.140, hc[2] + 0.195),
                (0.27 * side, hc[1] - 0.030, hc[2] + 0.215),
            ],
            [(0.034, 0.026), (0.046, 0.032), (0.040, 0.030)],
            segs=6,
            samples=1,
            pal_fn="main",
            cap_start="main",
            cap_end="dark",
        )
        body.cone(
            (0.20 * side, hc[1] - 0.03, hc[2] - 0.02),
            (0.35 * side, hc[1] + 0.07, hc[2] - 0.04),
            (0.076, 0.012),
            "main",
            segs=5,
        )

    # 3 pairs of THICK, BROAD, SWEPT-BACK BAT-LIKE GHOST HORNS (broad vertical fin profile in front/3-4!)
    for side in (1, -1):
        for b_pt, m_pt, t_pt, r0, r1, p_top in (
            # Massive broad upper-ear wing horn (sweeping high & back like Gen-1 Haunter!)
            (
                (0.11 * side, hc[1] + 0.03, hc[2] + 0.12),
                (0.30 * side, hc[1] + 0.17, hc[2] + 0.30),
                (0.52 * side, hc[1] + 0.38, hc[2] + 0.44),
                (0.115, 0.145),
                (0.072, 0.095),
                "main",
            ),
            # Massive broad mid-cheek sweeping ghost horn
            (
                (0.15 * side, hc[1] + 0.03, hc[2] + 0.01),
                (0.35 * side, hc[1] + 0.20, hc[2] + 0.09),
                (0.56 * side, hc[1] + 0.38, hc[2] + 0.14),
                (0.108, 0.128),
                (0.065, 0.082),
                "main",
            ),
            # Thick lower-cheek swept blade horn
            (
                (0.14 * side, hc[1] + 0.04, hc[2] - 0.10),
                (0.29 * side, hc[1] + 0.18, hc[2] - 0.12),
                (0.45 * side, hc[1] + 0.34, hc[2] - 0.14),
                (0.092, 0.106),
                (0.056, 0.068),
                "dark",
            ),
        ):
            catmull_tube(
                body,
                [b_pt, m_pt, t_pt],
                [r0, r1, (0.010, 0.010)],
                segs=6,
                samples=2,
                pal_fn=lambda k, _i, pt=p_top: pt if k <= 2 else "hi",
                cap_start="dark",
                cap_end="hi",
            )
            # Broad vertical fin web bridging horn cleanly into skull (up_hint along Y so fin is tall in front view!)
            curved_blade(
                body,
                b_pt,
                m_pt,
                t_pt,
                r0[1] * 1.15,
                r1[1] * 1.15,
                0.046,
                p_top,
                "dark",
                up_hint=Vector((0, 1, 0)),
            )
        # Crown back dorsal peak
        body.cone(
            (0.06 * side, hc[1] + 0.05, hc[2] + 0.16),
            (0.13 * side, hc[1] + 0.24, hc[2] + 0.36),
            (0.086, 0.012),
            "main",
            segs=6,
        )

    # Wide iconic upturned jagged Cheshire ghost-grin + deep plum cavity & pink tongue cleanly below Joe's chin
    jm_y = hc[1] - hr[1] * 0.72
    jm_z = hc[2] - hr[2] * 0.77
    body.sphere((0.0, jm_y + 0.022, jm_z - 0.018), 0.175, 0.058, 0.056, "mouth", segs=12, rings=6)
    body.sphere((0.0, jm_y - 0.004, jm_z - 0.032), 0.086, 0.048, 0.025, "tongue", segs=8, rings=4)
    # Bold jagged purple lower jaw teeth curving up toward cheek corners (zero face clip!)
    for dx_j, dz_j, h_t in (
        (0.0, -0.050, 0.056),
        (0.050, -0.044, 0.062),
        (-0.050, -0.044, 0.062),
        (0.100, -0.024, 0.058),
        (-0.100, -0.024, 0.058),
        (0.148, 0.004, 0.048),
        (-0.148, 0.004, 0.048),
    ):
        body.cone(
            (dx_j, jm_y + 0.014, jm_z + dz_j - 0.028),
            (dx_j * 1.05, jm_y - 0.026, jm_z + dz_j + h_t),
            (0.032, 0.005),
            "main",
            segs=4,
        )

    # Chunky jagged spiky spectral lower ghost body & trailing wisps
    body.tag = "tail"
    catmull_tube(
        body,
        [(0.0, 0.02, 0.48), (0.0, 0.11, 0.30), (0.0, 0.25, 0.14), (0.0, 0.42, 0.06)],
        [(0.220, 0.185), (0.165, 0.138), (0.095, 0.078), (0.016, 0.016)],
        segs=10,
        samples=3,
        pal_fn="main",
        cap_start="main",
        cap_end="dark",
    )
    for dx_w, dy_w, dz_w, rw in (
        (0.0, 0.46, 0.03, 0.100),
        (0.145, 0.34, 0.06, 0.092),
        (-0.145, 0.34, 0.06, 0.092),
        (0.245, 0.22, 0.12, 0.078),
        (-0.245, 0.22, 0.12, 0.078),
    ):
        body.cone(
            (dx_w * 0.34, 0.07, 0.37),
            (dx_w, dy_w, dz_w),
            (rw, 0.012),
            "dark" if abs(dx_w) > 0.17 else "main",
            segs=6,
        )

    # Exact 2 BIG expressive angular 3-clawed disembodied floating ghost hands thrust forward & wide!
    for side, tag, dz_h, dy_h in ((1, "arm_l", 0.02, -0.39), (-1, "arm_r", -0.02, -0.39)):
        body.tag = tag
        wr = Vector((0.46 * side, dy_h, 0.44 + dz_h))
        fwd = Vector((-0.20 * side, -1.0, 0.10)).normalized()
        up_v = Vector((0.0, 0.0, 1.0))
        rt_v = Vector((side, 0.0, 0.0))
        # Tapered ghostly cuff-wrist + broad angular palm
        body.cone(wr + Vector((0.10 * side, 0.12, -0.04)), wr, (0.022, 0.084), "dark", segs=6)
        body.sphere(wr, 0.092, 0.096, 0.074, "main", segs=8, rings=5)
        # 3 long menacing spread hooked claws with crisp pale-lavender tips
        for f_off, f_z, f_len in ((-0.064, 0.030, 0.190), (0.0, 0.048, 0.215), (0.064, 0.020, 0.180)):
            f_base = wr + rt_v * (f_off * 0.85) + fwd * 0.045 + up_v * (f_z * 0.35)
            f_mid = f_base + fwd * (f_len * 0.54) + rt_v * (f_off * 0.72) + up_v * (f_z * 0.92)
            f_tip = f_mid + fwd * (f_len * 0.48) + rt_v * (f_off * 0.38) - up_v * 0.058
            catmull_tube(
                body,
                [f_base, f_mid, f_tip],
                [(0.034, 0.032), (0.026, 0.024), (0.006, 0.006)],
                segs=6,
                samples=1,
                pal_fn=lambda k, _i: "main" if k <= 1 else "hi",
                cap_start="main",
                cap_end="hi",
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.30)),
        ("Body", "Root", (0.0, 0.0, 0.30), (0.0, -0.02, 0.46)),
        ("Head", "Body", (0.0, -0.02, 0.46), (0.0, -0.02, hc[2] + hr[2])),
        ("Tail", "Head", (0.0, 0.12, 0.34), (0.0, 0.30, 0.09)),
        ("Arm.L", "Body", (0.33, -0.22, 0.44), (0.49, -0.35, 0.44)),
        ("Arm.R", "Body", (-0.33, -0.22, 0.44), (-0.49, -0.35, 0.44)),
        ("Leg.L", "Root", (0.14, 0.06, 0.22), (0.14, 0.08, 0.08)),
        ("Leg.R", "Root", (-0.14, 0.06, 0.22), (-0.14, 0.08, 0.08)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="float", face_target=hc)


# --------------------------------------------------------------------------------------
# 13 & 14. drowzeejoe (#096) & hypnojoe (#097)
# --------------------------------------------------------------------------------------
def build_drowzee_family_v23(spec: dict):
    is_hypno = spec["id"] == "hypnojoe"
    head_c = (0.0, -0.10, 1.06) if is_hypno else (0.0, -0.095, 0.855)
    head_r = (0.178, 0.168, 0.152) if is_hypno else (0.188, 0.178, 0.158)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "fur_ruff": "#f8fafc",
            "fur_shade": "#e2e8f0",
            "ear_in": "#5c3419",
            "pend_silver": "#dbe4ee",
            "pend_rim": "#94a3b8",
            "pend_face": "#f1f5f9",
            "claw_ivory": "#fef3c7",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
    )
    hip_z = 0.39 if is_hypno else 0.25
    top_z = 0.88 if is_hypno else 0.73
    r_b = 0.258 if is_hypno else 0.278
    pend_top_tup = (r_b + 0.15, -0.40, top_z + 0.03)
    if is_hypno:
        _register_fx("orb", "Arm.L", pend_top_tup, (pend_top_tup[0], pend_top_tup[1], pend_top_tup[2] - 0.38))

    body.tag = "head"
    if is_hypno:
        # Broad-based curved feline-tapir ears angled outward (~38 deg), seated deeply inside skull
        for side in (1, -1):
            eb = (0.095 * side, head_c[1] + 0.018, head_c[2] + head_r[2] * 0.34)
            em = (0.195 * side, head_c[1] + 0.036, head_c[2] + head_r[2] + 0.062)
            et = (0.275 * side, head_c[1] + 0.052, head_c[2] + head_r[2] + 0.128)
            curved_blade(body, eb, em, et, 0.155, 0.115, 0.044, "main", "main", up_hint=Vector((0.0, 1.0, 0.25)))
            ib = (0.105 * side, head_c[1] - 0.006, head_c[2] + head_r[2] * 0.40)
            im = (0.188 * side, head_c[1] + 0.012, head_c[2] + head_r[2] + 0.054)
            it = (0.246 * side, head_c[1] + 0.028, head_c[2] + head_r[2] + 0.100)
            curved_blade(body, ib, im, it, 0.100, 0.072, 0.024, "ear_in", "ear_in", up_hint=Vector((0.0, 1.0, 0.25)))

        # Sculpted downward-curving tapir snout cleanly below Joe's chin (zero face clip, clears fur ruff)
        trunk_pts = [
            (0.0, head_c[1] - head_r[1] * 0.54, head_c[2] - head_r[2] * 0.78),
            (0.0, head_c[1] - head_r[1] * 1.16, head_c[2] - head_r[2] * 0.85),
            (0.0, head_c[1] - head_r[1] * 1.66, head_c[2] - head_r[2] * 1.12),
            (0.0, head_c[1] - head_r[1] * 1.78, head_c[2] - head_r[2] * 1.48),
        ]
        catmull_tube(
            body,
            trunk_pts,
            [(0.066, 0.056), (0.060, 0.052), (0.046, 0.042), (0.036, 0.034)],
            segs=12,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sphere(trunk_pts[-1], 0.040, 0.038, 0.038, "main", segs=10, rings=5)
    else:
        # Cute rounded angled chocolate-lined tapir ears seated deeply inside skull
        for side in (1, -1):
            ear_c = Vector((0.158 * side, head_c[1] + 0.020, head_c[2] + head_r[2] * 0.68))
            ang_ear = math.radians(22.0 * side)
            u_e = Vector((math.cos(ang_ear), 0.0, -math.sin(ang_ear)))
            v_e = Vector((0.0, 1.0, 0.0))
            w_e = Vector((math.sin(ang_ear), 0.0, math.cos(ang_ear)))
            ear_rings = []
            for t_z, r_u, r_v in ((-0.88, 0.62, 0.72), (-0.42, 0.96, 0.96), (0.05, 1.04, 1.00), (0.54, 0.88, 0.86), (0.90, 0.52, 0.54)):
                rc = ear_c + w_e * (t_z * 0.096)
                ear_rings.append([
                    rc + u_e * (0.088 * r_u * math.cos(2.0 * math.pi * i / 12)) + v_e * (0.048 * r_v * math.sin(2.0 * math.pi * i / 12))
                    for i in range(12)
                ])
            vr_ear = body.loft(ear_rings, "main", closed=True)
            body.fan(vr_ear[0], ear_c - w_e * 0.098, "main", closed=True, flip=True)
            body.fan(vr_ear[-1], ear_c + w_e * 0.098, "main", closed=True, flip=False)
            # Chocolate-brown inner ear oval seated cleanly on front face of ear
            in_c = ear_c - v_e * 0.026
            body.sphere(in_c, 0.056, 0.028, 0.062, "dark", segs=10, rings=6)

        # Plump, slightly shorter curved tapir snout with smooth rounded tip cleanly below Joe's chin
        t_pts = [
            (0.0, head_c[1] - head_r[1] * 0.54, head_c[2] - head_r[2] * 0.78),
            (0.0, head_c[1] - head_r[1] * 1.10, head_c[2] - head_r[2] * 0.84),
            (0.0, head_c[1] - head_r[1] * 1.48, head_c[2] - head_r[2] * 1.08),
            (0.0, head_c[1] - head_r[1] * 1.54, head_c[2] - head_r[2] * 1.38),
            (0.0, head_c[1] - head_r[1] * 1.55, head_c[2] - head_r[2] * 1.50),
        ]
        catmull_tube(
            body,
            t_pts,
            [(0.074, 0.062), (0.070, 0.060), (0.062, 0.054), (0.052, 0.046), (0.028, 0.025)],
            segs=12,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    body.tag = "body"
    segs = 24
    if is_hypno:
        # Hunched athletic pear-shaped golden-yellow tapir torso (tapered waist, broad shoulders, rounded hips)
        t_sec = core.Sec(
            [
                (hip_z - 0.05, 0.03, r_b * 0.74, r_b * 0.72, r_b * 0.74),
                (hip_z + 0.05, 0.02, r_b * 0.94, r_b * 0.88, r_b * 0.90),
                (hip_z + 0.14, 0.01, r_b * 0.84, r_b * 0.78, r_b * 0.80),
                (hip_z + 0.24, -0.01, r_b * 0.92, r_b * 0.84, r_b * 0.86),
                (hip_z + 0.34, -0.03, r_b * 1.06, r_b * 0.90, r_b * 0.94),
                (hip_z + 0.42, -0.05, r_b * 0.94, r_b * 0.82, r_b * 0.86),
                (top_z, -0.07, 0.165, 0.148, 0.155),
            ],
            pf=0.92,
            pb=1.0,
        )
        rings = [t_sec.ring(z, segs) for z in t_sec.z]
        body.loft(rings, "main", closed=True, cap_start="main", cap_end="main")
    else:
        # Hunched plump pear-shaped two-tone golden-yellow upper / rich chocolate-brown lower tapir torso
        t_sec = core.Sec(
            [
                (hip_z - 0.05, 0.04, r_b * 0.72, r_b * 0.70, r_b * 0.72),
                (hip_z + 0.04, 0.03, r_b * 0.98, r_b * 0.94, r_b * 0.96),
                (hip_z + 0.12, 0.015, r_b * 1.08, r_b * 1.04, r_b * 1.06),
                (hip_z + 0.19, 0.005, r_b * 1.05, r_b * 1.01, r_b * 1.03),
                (hip_z + 0.25, -0.005, r_b * 0.98, r_b * 0.94, r_b * 0.96),
                (hip_z + 0.32, -0.02, r_b * 0.90, r_b * 0.86, r_b * 0.88),
                (hip_z + 0.40, -0.045, r_b * 0.78, r_b * 0.74, r_b * 0.76),
                (top_z, -0.075, 0.148, 0.136, 0.142),
            ],
            pf=0.92,
            pb=1.0,
        )
        rings = [t_sec.ring(z, segs) for z in t_sec.z]
        # Smooth, strictly symmetric 4-lobe undulating waist scallops integrated cleanly into torso
        for k_w, amp_w in ((2, 0.024), (3, 0.038), (4, 0.038), (5, 0.022)):
            for i, v in enumerate(rings[k_w]):
                th_rel = 2.0 * math.pi * i / segs
                v.z += amp_w * math.cos(4.0 * th_rel)
        body.loft(rings, lambda k, _i: ("dark" if k <= 3 else "main"), closed=True, cap_start="dark", cap_end="main")

    neck_bridge(body, (0.0, -0.07, top_z - 0.03), 0.146, 0.134, head_c, (1, 1, 1), "main", segs=14, head_r=head_r)

    if is_hypno:
        # Lush sculpted pillowy fluffy white fur neck ruff collar (soft rounded clouds, NO sharp icicles!)
        collar_c = Vector((0.0, -0.06, top_z - 0.035))
        with mat_slot(body, "matte"):
            body.rounded_belt_or_collar(collar_c + Vector((0.0, 0.0, 0.015)), 0.190, 0.172, 0.095, "fur_ruff", "fur_shade", segs=16)
            # Lower pillowy scalloped fur clouds draping over shoulders & chest V-bib
            for i in range(14):
                ang = -math.pi / 2 + 2.0 * math.pi * i / 14
                dv = Vector((math.cos(ang), math.sin(ang), 0.0))
                front = max(0.0, -dv.y)
                back = max(0.0, dv.y)
                rx_p = 0.215 * (1.0 + 0.14 * front - 0.10 * back)
                ry_p = 0.192 * (1.0 + 0.14 * front - 0.10 * back)
                dz_p = -0.018 - 0.055 * (front ** 1.3) + 0.015 * back
                p_c = collar_c + Vector((dv.x * rx_p, dv.y * ry_p, dz_p))
                rad_h = 0.074 * (1.0 + 0.18 * front)
                body.sphere(p_c, rad_h, rad_h * 0.94, rad_h * 0.88, "fur_ruff", segs=10, rings=6)
                # Subtle rounded outer cloud puff tip slightly lower
                p_tip = collar_c + Vector((dv.x * (rx_p + 0.038), dv.y * (ry_p + 0.038), dz_p - 0.028 * (0.6 + front)))
                body.sphere(p_tip, rad_h * 0.68, rad_h * 0.64, rad_h * 0.62, "fur_shade", segs=8, rings=5)
            # Upper soft ring of smaller clouds hugging the neck
            for i in range(12):
                ang = -math.pi / 2 + math.pi / 12 + 2.0 * math.pi * i / 12
                dv = Vector((math.cos(ang), math.sin(ang), 0.0))
                front = max(0.0, -dv.y)
                p_u = collar_c + Vector((dv.x * 0.175, dv.y * 0.158, 0.032 - 0.030 * front))
                body.sphere(p_u, 0.062, 0.058, 0.054, "fur_ruff", segs=9, rings=5)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh_x = (r_b * 0.78 if is_hypno else r_b * 0.76) * side
        sh_z = top_z - 0.085
        body.sphere((sh_x, -0.03, sh_z), 0.086, 0.082, 0.082, "main", segs=10, rings=6)
        body.tag = tag
        sh = Vector((sh_x, -0.03, sh_z))
        if is_hypno:
            el = Vector(((r_b + 0.14) * side, -0.15, top_z - 0.10))
            wr = Vector(pend_top_tup) if side == 1 else Vector((-(r_b + 0.14), -0.28, top_z + 0.08))
        else:
            el = Vector(((r_b + 0.10) * side, -0.18, top_z - 0.06 if side == 1 else top_z + 0.00))
            wr = Vector(((r_b + 0.12) * side, -0.35 if side == 1 else -0.30, top_z + 0.05 if side == 1 else top_z + 0.17))
        body.sphere(sh, 0.074 if is_hypno else 0.076, 0.070 if is_hypno else 0.072, 0.070 if is_hypno else 0.072, "main", segs=10, rings=6)
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.068, 0.064) if is_hypno else (0.072, 0.068), (0.056, 0.054) if is_hypno else (0.060, 0.058), (0.048, 0.046) if is_hypno else (0.048, 0.046)],
            segs=10,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Expressive palm + rounded fingers (Drowzee) or articulated gesturing fingers (Hypno)
        body.sphere(wr, 0.048, 0.044, 0.042, "main", segs=8, rings=5)
        fwd_h = Vector((0.0, -1.0, -0.18 if (not is_hypno and side == 1) else 0.08)).normalized()
        up_h = Vector((0.0, 0.0, 1.0))
        side_h = Vector((side, 0.0, 0.0))
        for f_ang in (-0.42, 0.0, 0.42):
            f_dir = (fwd_h * math.cos(f_ang) + side_h * math.sin(f_ang) + up_h * (-0.18 if is_hypno else -0.08)).normalized()
            f_p0 = wr + f_dir * 0.025
            f_p1 = wr + f_dir * 0.072
            body.limb([(f_p0, 0.017, 0.016), (f_p1, 0.012, 0.012)], "main", segs=6, cap_start="main", cap_end="main")
            body.sphere(f_p1, 0.013, 0.013, 0.012, "main", segs=6, rings=4)

    if is_hypno:
        body.tag = "fx_a"
        with mat_slot(body, "metal"):
            pend_top = Vector(pend_top_tup)
            # Small clasp seated solidly between pinched fingers -> continuous faceted cord -> sleek silver coin disc!
            body.sphere(pend_top, 0.020, 0.020, 0.020, "pend_rim", segs=8, rings=4)
            coin_c = pend_top + Vector((0.014, -0.016, -0.34))
            coin_r = 0.082
            cord_end = coin_c + Vector((0.0, 0.0, coin_r + 0.016))
            catmull_tube(
                body,
                [pend_top, pend_top.lerp(cord_end, 0.5) + Vector((0.006, -0.008, 0.0)), cord_end],
                [(0.010, 0.010), (0.009, 0.009), (0.010, 0.010)],
                segs=8,
                samples=2,
                pal_fn="pend_rim",
                cap_start="pend_rim",
                cap_end="pend_rim",
            )
            body.sphere(cord_end, 0.018, 0.014, 0.020, "pend_rim", segs=8, rings=5)
            # Sleek solid faceted silver coin medallion with beveled rim & embossed center face
            fwd_n = Vector((0.36, -0.93, 0.0)).normalized()
            side_n = Vector((0.93, 0.36, 0.0)).normalized()
            up_n = Vector((0.0, 0.0, 1.0))
            n_coin = 20
            coin_rings = []
            for y_off, r_sc in ((-0.014, 0.62), (-0.012, 0.92), (0.0, 1.02), (0.012, 0.92), (0.014, 0.62)):
                ring = []
                for si in range(n_coin):
                    phi = 2.0 * math.pi * si / n_coin
                    rad_dir = side_n * math.cos(phi) + up_n * math.sin(phi)
                    ring.append(coin_c + rad_dir * (coin_r * r_sc) + fwd_n * y_off)
                coin_rings.append(ring)
            vr_c = body.loft(
                coin_rings,
                lambda k, _i: "pend_rim" if k in (1, 2) else "pend_silver",
                closed=True,
            )
            body.fan(vr_c[0], coin_c - fwd_n * 0.016, "pend_face", closed=True, flip=True)
            body.fan(vr_c[-1], coin_c + fwd_n * 0.016, "pend_face", closed=True, flip=False)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        leg_col = "main" if is_hypno else "dark"
        biped_leg(
            body,
            side,
            tag,
            0.175 if is_hypno else 0.165,
            hip_z,
            0.098 if is_hypno else 0.098,
            0.068 if is_hypno else 0.072,
            leg_col,
            leg_col,
            claw_count=3 if is_hypno else 2,
            pal_claw="main" if not is_hypno else "claw_ivory",
            foot_size=(0.140, 0.195, 0.064) if is_hypno else (0.142, 0.192, 0.066),
        )

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.06, top_z)),
        ("Head", "Body", (0.0, -0.06, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, hip_z + 0.04), (0.0, 0.32, hip_z + 0.08)),
        ("Arm.L", "Body", (r_b * 0.78, -0.03, top_z - 0.085), pend_top_tup if is_hypno else (r_b + 0.12, -0.35, top_z + 0.05)),
        ("Arm.R", "Body", (-r_b * 0.78, -0.03, top_z - 0.085), (-r_b - 0.14, -0.28, top_z + 0.08 if is_hypno else top_z + 0.17)),
        ("Leg.L", "Root", (0.175 if is_hypno else 0.165, 0.0, hip_z), (0.175 if is_hypno else 0.165, -0.04, 0.02)),
        ("Leg.R", "Root", (-(0.175 if is_hypno else 0.165), 0.0, hip_z), (-(0.175 if is_hypno else 0.165), -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 15 & 16. krabbyjoe (#098) & kinglerjoe (#099)
# Robust faceted two-tone armored crab carapace, sturdy segmented legs, & Kingler's giant left crusher claw
# --------------------------------------------------------------------------------------
def build_crab_v23(spec: dict):
    is_kingler = spec["id"] == "kinglerjoe"
    rx = 0.42 if is_kingler else 0.36
    ry = 0.29 if is_kingler else 0.25
    rz = 0.255 if is_kingler else 0.215
    cz = 0.40 if is_kingler else 0.35
    flush_c = (0.0, -0.028 if is_kingler else -0.024, cz + rz * 0.04)
    flush_r = (rx * 0.80, ry * 0.95, rz * 0.84) if is_kingler else (rx * 0.84, ry * 0.96, rz * 0.88)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "shell_red": "#e66232",
            "shell_hi": "#f48858",
            "shell_dk": "#b23e1a",
            "belly_crm": "#f5e3c2",
            "belly_dk": "#d8bf96",
            "claw_tip": "#fdf2dc",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.72, 0.70) if is_kingler else (0.74, 0.72),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    body.tag = "body"
    with mat_slot(body, "gloss"):
        # Sculpted two-tone faceted armored carapace with crisp overhanging coral-red rim
        crab_sec = core.Sec(
            [
                (cz - rz * 0.92, 0.012, rx * 0.62, ry * 0.62, ry * 0.68),
                (cz - rz * 0.62, 0.008, rx * 0.88, ry * 0.84, ry * 0.90),
                (cz - rz * 0.22, 0.004, rx * 0.98, ry * 0.92, ry * 0.98),
                (cz + rz * 0.02, 0.002, rx * 1.07, ry * 0.98, ry * 1.06),
                (cz + rz * 0.26, 0.006, rx * 1.02, ry * 0.94, ry * 1.02),
                (cz + rz * 0.60, 0.014, rx * 0.82, ry * 0.75, ry * 0.82),
                (cz + rz * 0.88, 0.022, rx * 0.48, ry * 0.45, ry * 0.50),
                (cz + rz * 1.02, 0.028, rx * 0.18, ry * 0.17, ry * 0.20),
            ],
            pf=0.90,
            pb=1.0,
        )
        body.loft(
            [crab_sec.ring(z, 20) for z in crab_sec.z],
            lambda k, _i: "belly_dk" if k == 0 else ("belly_crm" if k <= 2 else ("shell_hi" if k >= 5 else "shell_red")),
            cap_start="belly_dk",
            cap_end="shell_hi",
        )

        # Crisp dorsal carapace ridge & beveled lateral scalloped shell plates (symmetric)
        body.sphere((0.0, 0.05, cz + rz * 0.78), rx * 0.42, ry * 0.48, rz * 0.22, "shell_hi", segs=10, rings=5)
        for side in (1, -1):
            for ang_deg, sc_r, pk in ((68, 0.068, "shell_red"), (92, 0.076, "shell_hi"), (116, 0.064, "shell_red")):
                a = math.radians(ang_deg)
                bx = math.sin(a) * rx * 0.90 * side
                by = -math.cos(a) * ry * 0.88
                bz = cz + rz * 0.08
                tx = math.sin(a) * (rx * 1.18) * side
                ty = -math.cos(a) * (ry * 1.05)
                tz = cz + rz * 0.18
                body.cone((bx, by, bz), (tx, ty, tz), (sc_r, sc_r * 0.65), pk, segs=6)

        if is_kingler:
            # 4 bold regal coral-red crown spikes seated deeply INSIDE upper carapace above Joe's brow
            for ang_deg, h_sp, rad_sp, pk in (
                (-36, 0.25, 0.070, "shell_red"),
                (-12, 0.33, 0.078, "shell_hi"),
                (12, 0.33, 0.078, "shell_hi"),
                (36, 0.25, 0.070, "shell_red"),
            ):
                a = math.radians(ang_deg)
                base_pt = (math.sin(a) * 0.175, -0.03, cz + rz * 0.54)
                tip_pt = (math.sin(a) * 0.32, 0.02, cz + rz * 0.54 + h_sp)
                body.cone(base_pt, tip_pt, (rad_sp, rad_sp * 0.80), pk, segs=6)
            # Subtle armored brow flanks beside crown
            for side in (1, -1):
                body.cone(
                    (side * 0.24, -0.08, cz + rz * 0.44),
                    (side * 0.30, -0.07, cz + rz * 0.82),
                    0.048,
                    "shell_dk",
                    segs=6,
                )
        else:
            # Krabby: chunky faceted shell eye-stalk nubs cleanly flanking Joe's brow (seated deeply inside shell)
            for side in (1, -1):
                stalk_b = Vector((side * 0.155, -0.085, cz + rz * 0.48))
                stalk_t = Vector((side * 0.195, -0.095, cz + rz * 1.04))
                body.cone(stalk_b, stalk_t, 0.046, "shell_red", segs=6, r_tip=0.032)
                body.sphere(stalk_t + Vector((0.0, 0.0, 0.010)), 0.042, 0.038, 0.038, "belly_crm", segs=8, rings=4)

    # 4 sturdy articulated segmented crab legs planted firmly on the ground
    leg_sc = 1.14 if is_kingler else 1.0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        for y_off, tip_y in ((-0.095, -0.24), (0.105, 0.24)):
            body.tag = "body"
            sock = Vector((rx * 0.76 * side, y_off, cz - rz * 0.26))
            body.sphere(sock, 0.092 * leg_sc, 0.092 * leg_sc, 0.084 * leg_sc, "belly_dk", segs=8, rings=5)

            body.tag = tag
            p0 = Vector((rx * 0.78 * side, y_off, cz - rz * 0.26))
            p1 = Vector(((rx + 0.16 * leg_sc) * side, y_off + tip_y * 0.34, cz + 0.05))
            p2 = Vector(((rx + 0.27 * leg_sc) * side, y_off + tip_y * 0.72, cz * 0.50))
            p3 = Vector(((rx + 0.33 * leg_sc) * side, y_off + tip_y, 0.014))

            # Muscular coral-red femur (merus)
            body.limb(
                [(p0, 0.078 * leg_sc, 0.088 * leg_sc), ((p0 + p1) * 0.5, 0.074 * leg_sc, 0.082 * leg_sc), (p1, 0.064 * leg_sc, 0.068 * leg_sc)],
                "shell_red",
                segs=8,
                cap_start="shell_dk",
                cap_end="shell_red",
            )
            # Beveled cream knee joint collar
            body.sphere(p1, 0.072 * leg_sc, 0.072 * leg_sc, 0.068 * leg_sc, "belly_crm", segs=8, rings=5)
            # Broad coral-red foreleg (carpus)
            body.limb(
                [(p1, 0.064 * leg_sc, 0.068 * leg_sc), ((p1 + p2) * 0.5, 0.058 * leg_sc, 0.062 * leg_sc), (p2, 0.048 * leg_sc, 0.052 * leg_sc)],
                "shell_hi",
                segs=8,
                cap_start="shell_red",
                cap_end="shell_red",
            )
            # Cream ankle cuff & tapered foot claw planted at Z = 0.014
            body.sphere(p2, 0.054 * leg_sc, 0.054 * leg_sc, 0.052 * leg_sc, "belly_crm", segs=8, rings=5)
            body.limb(
                [(p2, 0.046 * leg_sc, 0.046 * leg_sc), (p3, 0.020 * leg_sc, 0.018 * leg_sc)],
                "belly_crm",
                segs=7,
                cap_start="belly_crm",
                cap_end="shell_dk",
            )

    def _build_faceted_palm(center: Vector, sx: float, sy: float, sz: float, pal_a: str, pal_b: str):
        rings = []
        for kz, r_m in ((-1.0, 0.36), (-0.52, 0.86), (0.0, 1.04), (0.56, 0.92), (1.0, 0.44)):
            z = center.z + kz * sz
            ring_pts = []
            for i in range(10):
                th = 2.0 * math.pi * i / 10
                # Slight outer ridge chamfer for crisp armored crab-claw silhouette
                ridge = 1.0 + 0.10 * math.cos(2.0 * th)
                ring_pts.append(Vector((center.x + math.cos(th) * sx * r_m * ridge, center.y + math.sin(th) * sy * r_m, z)))
            rings.append(ring_pts)
        body.loft(rings, lambda k, _i: pal_b if k in (1, 2) else pal_a, cap_start=pal_a, cap_end=pal_b)

    # Arms & pincer claws (Kingler's iconic MASSIVE crushing LEFT claw is on side == 1, Arm.L!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((rx * 0.78 * side, -0.02, cz + 0.02))
        body.sphere(sh, 0.088, 0.086, 0.080, "shell_dk", segs=8, rings=5)

        body.tag = tag
        is_crusher = is_kingler and side == 1
        sc = 2.22 if is_crusher else (0.98 if is_kingler else 1.18)
        el = Vector(((rx + (0.20 if is_crusher else 0.17)) * side, -0.08, cz + 0.10))
        wr = Vector(((rx + (0.26 if is_crusher else 0.21)) * side, -0.21 if is_crusher else -0.17, cz + (0.20 if is_crusher else 0.21)))

        catmull_tube(
            body,
            [sh, el, wr],
            [(0.064, 0.064), (0.060, 0.060), (0.056 * sc, 0.052 * sc)],
            segs=8,
            samples=2,
            pal_fn="shell_red",
            cap_start="shell_dk",
            cap_end="shell_red",
        )
        body.sphere(el, 0.068, 0.068, 0.064, "belly_crm", segs=8, rings=5)
        body.sphere(wr, 0.060 * sc, 0.056 * sc, 0.054 * sc, "shell_dk", segs=8, rings=5)

        with mat_slot(body, "gloss"):
            palm_c = wr + Vector((-0.02 * side if is_crusher else -0.01 * side, -0.05, 0.068 * sc))
            _build_faceted_palm(palm_c, 0.102 * sc, 0.086 * sc, 0.108 * sc, "shell_red", "shell_hi")

            if is_crusher:
                # Bold outer carapace spines along the massive crushing left claw
                for kz, slen in ((-0.09, 0.125), (0.01, 0.145), (0.11, 0.120)):
                    body.cone(
                        palm_c + Vector((0.072 * sc, 0.01, kz)),
                        palm_c + Vector((0.072 * sc + slen, 0.02, kz + 0.048)),
                        0.056,
                        "shell_hi",
                        segs=6,
                    )

            # Sculpted opening pincer jaws (angled slightly inward/forward so open jaws + teeth read clearly)
            jaw_up = Vector((0.38 * side, -0.92, 0.0)) if is_crusher else Vector((0.0, -1.0, 0.0))
            for j_s, j_len, j_w in ((1, 0.195 * sc, 0.076 * sc), (-1, 0.155 * sc, 0.064 * sc)):
                spread = 0.052 if is_crusher else 0.038
                jb = palm_c + Vector((spread * j_s * side, -0.04, 0.062 * sc))
                jm = jb + Vector((0.076 * j_s * side, -0.068, j_len * 0.56))
                jt = jb + Vector((-0.018 * j_s * side, -0.105, j_len))
                curved_blade(body, jb, jm, jt, j_w, j_w * 1.12, 0.050 * sc, "shell_hi", "shell_red", up_hint=jaw_up)

                if is_crusher:
                    # Bold faceted ivory-cream crusher teeth clearly protruding into jaw opening
                    in_dir = Vector((-j_s * side, -0.18, 0.0)).normalized()
                    for t_frac, t_rad, t_len in ((0.28, 0.034, 0.068), (0.54, 0.038, 0.078), (0.78, 0.030, 0.056)):
                        tb = jb * ((1.0 - t_frac) ** 2) + (jm * 2.0 - (jb + jt) * 0.5) * (2.0 * (1.0 - t_frac) * t_frac) + jt * (t_frac ** 2)
                        body.cone(tb - in_dir * 0.012, tb + in_dir * t_len + Vector((0.0, -0.01, 0.012)), t_rad, "claw_tip", segs=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, cz)),
        ("Body", "Root", (0.0, 0.0, cz), (0.0, -0.02, cz + 0.14)),
        ("Head", "Body", (0.0, -0.04, cz), (0.0, -0.10, cz + 0.14)),
        ("Tail", "Body", (0.0, 0.16, cz), (0.0, 0.34, cz)),
        ("Arm.L", "Body", (rx * 0.78, -0.02, cz + 0.02), (rx + (0.26 if is_kingler else 0.21), -0.21 if is_kingler else -0.17, cz + (0.44 if is_kingler else 0.32))),
        ("Arm.R", "Body", (-rx * 0.78, -0.02, cz + 0.02), (-rx - 0.21, -0.17, cz + 0.32)),
        ("Leg.L", "Root", (rx * 0.76, 0.0, cz - rz * 0.26), (rx + 0.30, 0.0, 0.02)),
        ("Leg.R", "Root", (-rx * 0.76, 0.0, cz - rz * 0.26), (-rx - 0.30, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="crab", face_target=flush_c)


# --------------------------------------------------------------------------------------
# 17 & 18. voltorbjoe (#100) & electrodejoe (#101)
# Crisp machined Pokeball equatorial seam + subtle symmetric brow contour above Joe's eyes
# --------------------------------------------------------------------------------------
def build_voltorb_family_v23(spec: dict):
    is_elec = spec["id"] == "electrodejoe"
    r = 0.372 if is_elec else 0.314
    c = (0.0, 0.0, 0.50 if is_elec else 0.48)
    face_s = (0.65, 0.65) if is_elec else (0.72, 0.72)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "orb_red": "#e2353d",
            "orb_red_dk": "#b01f2a",
            "orb_wht": "#f4f6fa",
            "orb_wht_sh": "#dce3ef",
            "seam_dk": "#202531",
            "seam_rim": "#96a3b8",
            "seam_hi": "#cdd7e7",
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

    # Rich jewel-like flat-shaded Pokeball sphere (34-seg on grander Electrode, 32-seg on Voltorb)
    segs = 34 if is_elec else 32
    top_p, bot_p = ("orb_wht", "orb_red") if is_elec else ("orb_red", "orb_wht")
    top_sh, bot_sh = ("orb_wht_sh", "orb_red_dk") if is_elec else ("orb_red_dk", "orb_wht_sh")

    def _orb_pt(u: float, v: float, rad_mul: float = 1.0) -> Vector:
        cu, su = math.cos(u), math.sin(u)
        cv, sv = math.cos(v), math.sin(v)
        rr = r * rad_mul
        return Vector((c[0] + rr * su * cv, c[1] - rr * cu * cv, c[2] + rr * sv))

    def _lat_rings(lats):
        out = []
        for phi, rm in lats:
            cp, sp = math.cos(phi), math.sin(phi)
            r_xy = max(0.012, r * cp * rm)
            out.append(
                [
                    Vector((c[0] + r_xy * math.cos(2.0 * math.pi * i / segs), c[1] + r_xy * math.sin(2.0 * math.pi * i / segs), c[2] + r * sp * rm))
                    for i in range(segs)
                ]
            )
        return out

    degs = (86.0, 79.0, 70.0, 60.0, 50.0, 40.0, 30.0, 21.0, 13.0, 7.0, 3.8)
    bot_lats = [(-math.radians(d), 1.0) for d in degs] + [(-math.radians(2.5), 0.992)]
    top_lats = [(math.radians(2.5), 0.992)] + [(math.radians(d), 1.0) for d in reversed(degs)]
    bot_rings = _lat_rings(bot_lats)
    top_rings = _lat_rings(top_lats)
    with mat_slot(body, "gloss"):
        body.loft(bot_rings, bot_p, closed=True, cap_start=bot_p, cap_end=bot_sh)
        body.loft(top_rings, top_p, closed=True, cap_start=top_sh, cap_end=top_p)

    # Watertight stepped beveled metallic equatorial Pokeball seam channel with recessed dark groove
    seam_spec = [
        (-math.radians(3.8), 0.860, "seam_dk"),
        (-math.radians(3.4), 1.007, "seam_rim"),
        (-math.radians(2.6), 1.013, "seam_hi"),
        (-math.radians(1.9), 0.985, "seam_rim"),
        (-math.radians(1.3), 0.946, "seam_dk"),
        (math.radians(1.3), 0.946, "seam_dk"),
        (math.radians(1.9), 0.985, "seam_rim"),
        (math.radians(2.6), 1.013, "seam_hi"),
        (math.radians(3.4), 1.007, "seam_rim"),
        (math.radians(3.8), 0.860, "seam_dk"),
    ]
    seam_rings = _lat_rings([(phi, rm) for phi, rm, _ in seam_spec])
    seam_pals = [p for _, _, p in seam_spec]
    with mat_slot(body, "metal"):
        body.loft(
            seam_rings,
            lambda k, _i: seam_pals[min(k + 1, len(seam_pals) - 1)],
            closed=True,
            cap_start="seam_dk",
            cap_end="seam_dk",
        )

        # Machined rear Pokeball hinge latch + symmetric lateral bevel clasps seated into equatorial seam
        for az_deg, hub_r, ext_out in ((180.0, 0.074 if is_elec else 0.062, 0.028), (90.0, 0.044, 0.018), (-90.0, 0.044, 0.018)):
            a = math.radians(az_deg)
            nrm = Vector((math.sin(a), -math.cos(a), 0.0))
            u, v = core.ortho_frame(nrm, Vector((0.0, 0.0, 1.0)))
            hub_base = Vector(c) + nrm * (r * 0.92)
            hub_rings = [
                core.axis_ring(hub_base, u, v, hub_r * 1.12, hub_r * 0.72, 12),
                core.axis_ring(Vector(c) + nrm * (r + ext_out * 0.35), u, v, hub_r * 1.04, hub_r * 0.66, 12),
                core.axis_ring(Vector(c) + nrm * (r + ext_out * 0.85), u, v, hub_r * 0.86, hub_r * 0.54, 12),
                core.axis_ring(Vector(c) + nrm * (r + ext_out), u, v, hub_r * 0.58, hub_r * 0.38, 12),
            ]
            body.loft(
                hub_rings,
                lambda k, _i: "seam_hi" if k == 2 else ("seam_rim" if k == 1 else "seam_dk"),
                closed=True,
                cap_start="seam_dk",
                cap_end="seam_rim",
            )

    if is_elec:
        # Electrode: clean, grand, smooth reversed Pokeball orb with subtle flush white upper brow-crest bevel
        for side in (1, -1):
            brow_pts = [
                _orb_pt(math.radians(5.0 * side), math.radians(31.2), 0.986),
                _orb_pt(math.radians(16.0 * side), math.radians(33.2), 1.001),
                _orb_pt(math.radians(28.0 * side), math.radians(27.5), 0.978),
            ]
            with mat_slot(body, "gloss"):
                catmull_tube(
                    body,
                    brow_pts,
                    [(0.016, 0.007), (0.020, 0.008), (0.010, 0.005)],
                    segs=8,
                    samples=3,
                    pal_fn="orb_wht_sh",
                    cap_start="orb_wht_sh",
                    cap_end="orb_wht_sh",
                )
    else:
        # Voltorb: flush-hugging angled V-brow furrow carved cleanly above Joe's forehead
        hood_pts = [
            _orb_pt(math.radians(-30.0), math.radians(41.2), 0.974),
            _orb_pt(math.radians(-15.0), math.radians(36.4), 0.997),
            _orb_pt(0.0, math.radians(32.2), 1.005),
            _orb_pt(math.radians(15.0), math.radians(36.4), 0.997),
            _orb_pt(math.radians(30.0), math.radians(41.2), 0.974),
        ]
        with mat_slot(body, "gloss"):
            catmull_tube(
                body,
                hood_pts,
                [(0.008, 0.005), (0.018, 0.009), (0.022, 0.011), (0.018, 0.009), (0.008, 0.005)],
                segs=8,
                samples=3,
                pal_fn="orb_red_dk",
                cap_start="orb_red_dk",
                cap_end="orb_red_dk",
            )
        crest_pts = [
            _orb_pt(math.radians(-28.0), math.radians(40.5), 0.980),
            _orb_pt(math.radians(-14.5), math.radians(35.8), 1.002),
            _orb_pt(0.0, math.radians(31.6), 1.010),
            _orb_pt(math.radians(14.5), math.radians(35.8), 1.002),
            _orb_pt(math.radians(28.0), math.radians(40.5), 0.980),
        ]
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                crest_pts,
                [(0.005, 0.004), (0.010, 0.006), (0.012, 0.007), (0.010, 0.006), (0.005, 0.004)],
                segs=8,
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
# Tight nestled 6-egg cluster with prominent cracked golden-yolk egg & multi-Joe faces
# --------------------------------------------------------------------------------------
def build_exeggcute_v23(spec: dict):
    """6 plump glossy blush-pink faceted Gen-1 Exeggcute eggs in a huddled cluster + taller cracked golden-yolk egg."""
    eggs = [
        ("body", (0.00, -0.155, 0.175), (0.152, 0.146, 0.175), False),
        ("arm_l", (0.242, -0.095, 0.182), (0.148, 0.142, 0.178), False),
        ("arm_r", (-0.242, -0.095, 0.182), (0.148, 0.142, 0.178), False),
        ("leg_l", (0.172, 0.075, 0.340), (0.144, 0.138, 0.174), False),
        ("leg_r", (-0.172, 0.075, 0.340), (0.144, 0.138, 0.174), False),
        ("tail", (0.00, 0.085, 0.445), (0.156, 0.148, 0.194), True),
    ]
    _, c0, r0, _ = eggs[0]
    extra_f = []
    for tag, ctr, rads, is_crk in eggs[1:]:
        if is_crk:
            extra_f.append((tag, (ctr[0], ctr[1], ctr[2] - rads[2] * 0.08), (rads[0], rads[1], rads[2] * 0.84), (0.76, 0.70), None, 0.011))
        else:
            extra_f.append((tag, ctr, rads, (0.78, 0.74), None, 0.011))

    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "yolk": "#facc15",
            "yolk_hi": "#fde047",
            "yolk_dk": "#ca8a04",
            "shell_sh": "#df879c",
            "shell_hi": "#fbc4d0",
            "crack": "#4e2d3b",
        },
        face_mode="flush",
        flush_c=c0,
        flush_r=r0,
        flush_scale=(0.78, 0.74),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.011,
        extra_flush_heads=extra_f,
    )

    def _add_crack_seam(ctr, rx, ry, rz, pts_ang_z: list[tuple[float, float]]):
        cx, cy, cz = ctr
        pts = []
        for ang, z_frac in pts_ang_z:
            # Ellipsoid surface point with tiny outward bevel (+0.002m) away from Joe's face
            z_off = z_frac * rz
            s_v = max(-0.96, min(0.96, z_frac))
            c_v = math.sqrt(max(0.02, 1.0 - s_v * s_v))
            px = cx + (rx * c_v + 0.0025) * math.sin(ang)
            py = cy - (ry * c_v + 0.0025) * math.cos(ang)
            pz = cz + z_off
            pts.append(Vector((px, py, pz)))
        rads = [(0.0065, 0.0045)] * len(pts)
        rads[0] = (0.0025, 0.0025)
        rads[-1] = (0.0025, 0.0025)
        catmull_tube(body, pts, rads, segs=5, samples=1, pal_fn="crack", cap_start="crack", cap_end="crack")

    def _sculpt_egg(ctr, rx, ry, rz, is_crk: bool, idx_e: int):
        cx, cy, cz = ctr
        segs = 16
        if not is_crk:
            # Plump tapered egg-seed loft (wider lower belly, softly tapering upper dome)
            z_bot = max(0.0, cz - rz)
            egg_sec = core.Sec(
                [
                    (z_bot, cy, rx * 0.28, ry * 0.28, ry * 0.28),
                    (cz - rz * 0.72, cy, rx * 0.80, ry * 0.80, ry * 0.82),
                    (cz - rz * 0.34, cy, rx * 1.02, ry * 1.00, ry * 1.02),
                    (cz + rz * 0.06, cy, rx * 0.99, ry * 0.98, ry * 1.00),
                    (cz + rz * 0.48, cy, rx * 0.84, ry * 0.82, ry * 0.84),
                    (cz + rz * 0.80, cy, rx * 0.56, ry * 0.54, ry * 0.56),
                    (cz + rz * 0.97, cy, rx * 0.22, ry * 0.22, ry * 0.22),
                ],
                pf=0.95,
                pb=1.0,
            )
            rings = [egg_sec.ring(z, segs) for z in egg_sec.z]
            for ring in rings:
                for v in ring:
                    v.x += cx
            vr = body.loft(
                rings,
                lambda k, _i: "shell_sh" if k == 0 else ("shell_hi" if k >= 4 else "main"),
                closed=True,
                cap_start="shell_sh",
            )
            body.fan(vr[-1], (cx, cy, cz + rz * 1.02), "shell_hi")
            # Varied asymmetric diagonal eggshell crack seams (strictly outside Joe face plate!)
            crack_presets = (
                [(-0.56, 0.72), (-0.34, 0.56), (-0.12, 0.70), (0.08, 0.58)],
                [(0.64, 0.68), (0.42, 0.52), (0.58, 0.34), (0.76, 0.22)],
                [(-0.68, 0.62), (-0.48, 0.46), (-0.64, 0.28)],
                [(0.48, 0.76), (0.28, 0.60), (0.52, 0.48), (0.72, 0.56)],
                [(-0.46, 0.74), (-0.28, 0.58), (-0.52, 0.42)],
            )
            _add_crack_seam(ctr, rx, ry, rz, crack_presets[idx_e % len(crack_presets)])
            if idx_e % 2 == 0:
                _add_crack_seam(ctr, rx, ry, rz, [(1.15, -0.06), (1.34, -0.26), (1.12, -0.44)])
            else:
                _add_crack_seam(ctr, rx, ry, rz, [(-1.12, -0.08), (-1.32, -0.26), (-1.10, -0.46)])
        else:
            # Taller rear-center cracked egg with hollow serrated broken crown & sculpted golden yolk crest
            crk_sec = core.Sec(
                [
                    (cz - rz * 0.96, cy, rx * 0.30, ry * 0.30, ry * 0.30),
                    (cz - rz * 0.62, cy, rx * 0.88, ry * 0.86, ry * 0.88),
                    (cz - rz * 0.22, cy, rx * 1.02, ry * 1.00, ry * 1.02),
                    (cz + rz * 0.14, cy, rx * 0.96, ry * 0.94, ry * 0.96),
                    (cz + rz * 0.42, cy, rx * 0.84, ry * 0.82, ry * 0.84),
                ],
                pf=0.95,
                pb=1.0,
            )
            outer_rings = [crk_sec.ring(z, segs) for z in crk_sec.z]
            for ring in outer_rings:
                for v in ring:
                    v.x += cx
            for i, v in enumerate(outer_rings[-1]):
                v.z += 0.044 if (i % 2 == 0) else -0.016
            # Inner shell lip so cracked rim has crisp thickness
            inner_top = []
            for v in outer_rings[-1]:
                dx, dy = v.x - cx, v.y - cy
                inner_top.append(Vector((cx + dx * 0.84, cy + dy * 0.84, v.z - 0.008)))
            inner_bot = [Vector((cx + (v.x - cx) * 0.72, cy + (v.y - cy) * 0.72, cz + rz * 0.12)) for v in outer_rings[-1]]
            all_rings = outer_rings + [inner_top, inner_bot]
            body.loft(
                all_rings,
                lambda k, _i: "shell_sh" if k == 0 else ("hi" if k >= len(outer_rings) else "main"),
                closed=True,
                cap_start="shell_sh",
                cap_end="crack",
            )
            _add_crack_seam(ctr, rx, ry, rz, [(-0.78, 0.36), (-0.64, 0.14), (-0.82, -0.08)])
            _add_crack_seam(ctr, rx, ry, rz, [(0.82, 0.32), (0.68, 0.10), (0.86, -0.14)])
            # Sculpted golden-yellow yolk crest nestled inside broken shell crown
            yolk_c = (cx, cy, cz + rz * 0.36)
            body.sphere(yolk_c, rx * 0.74, ry * 0.74, rz * 0.36, "yolk", segs=14, rings=7)
            for li in range(6):
                la = 2.0 * math.pi * li / 6.0 + 0.25
                body.sphere(
                    (cx + math.cos(la) * rx * 0.36, cy + math.sin(la) * ry * 0.36, cz + rz * 0.46),
                    rx * 0.32, ry * 0.30, rz * 0.22,
                    "yolk_hi" if li % 2 == 0 else "yolk",
                    segs=8, rings=4,
                )
            body.sphere((cx, cy, cz + rz * 0.56), rx * 0.40, ry * 0.38, rz * 0.22, "yolk_hi", segs=10, rings=5)

    with mat_slot(body, "gloss"):
        for idx_e, (tag, ctr, (rx, ry, rz), is_crk) in enumerate(eggs):
            body.tag = tag
            _sculpt_egg(ctr, rx, ry, rz, is_crk, idx_e)

    e_map = {t: c for t, c, _, _ in eggs}
    bones = [
        ("Root", None, (0.0, 0.0, 0.04), (0.0, 0.0, 0.14)),
        ("Body", "Root", (e_map["body"][0], e_map["body"][1], 0.04), (e_map["body"][0], e_map["body"][1], 0.32)),
        ("Head", "Body", (e_map["body"][0], e_map["body"][1], 0.20), (e_map["body"][0], e_map["body"][1], 0.35)),
        ("Tail", "Root", (e_map["tail"][0], e_map["tail"][1] - 0.02, 0.28), (e_map["tail"][0], e_map["tail"][1], 0.58)),
        ("Arm.L", "Root", (0.16, -0.10, 0.14), (e_map["arm_l"][0], e_map["arm_l"][1], 0.32)),
        ("Arm.R", "Root", (-0.16, -0.10, 0.14), (e_map["arm_r"][0], e_map["arm_r"][1], 0.32)),
        ("Leg.L", "Root", (0.15, 0.02, 0.22), (e_map["leg_l"][0], e_map["leg_l"][1], 0.46)),
        ("Leg.R", "Root", (-0.15, 0.02, 0.22), (e_map["leg_r"][0], e_map["leg_r"][1], 0.46)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=(0.0, -0.05, 0.30))


# --------------------------------------------------------------------------------------
# 20. exeggutorjoe (#103)
# 3 fuller coconut Joe heads + lush cascading 8-frond palm canopy + sturdy trunk legs
# --------------------------------------------------------------------------------------
def build_exeggutor_v23(spec: dict):
    head_c = (0.0, -0.17, 0.87)
    head_r = (0.206, 0.190, 0.194)
    c_l = (0.312, -0.075, 0.84)
    c_r = (-0.312, -0.075, 0.84)
    sub_r = (0.195, 0.180, 0.184)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "main": "#b5966a",
            "bark": "#967448",
            "bark_lt": "#d6be8c",
            "coconut": "#ead7ad",
            "leaf": "#3fb046",
            "leaf_hi": "#6ad85f",
            "dark": "#266e32",
            "claw": "#f7f3e8",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="coconut",
        sculpt_rim=None,
        sculpt_scale=(0.82, 0.80),
        extra_sculpted_heads=[
            ("arm_l", c_l, sub_r, "coconut", None, (0.82, 0.80)),
            ("arm_r", c_r, sub_r, "coconut", None, (0.82, 0.80)),
        ],
    )
    body.tag = "body"
    hip_z = 0.24
    top_z = 0.76
    # Authentic stocky pear-shaped ringed Gen-1 Exeggutor palm trunk (wide chubby hips tapering up!)
    trunk_keys = [
        (hip_z - 0.06, 0.025, 0.385, 0.340, 0.360),
        (hip_z + 0.04, 0.015, 0.405, 0.355, 0.375),
        (hip_z + 0.10, 0.010, 0.335, 0.295, 0.315),
        (hip_z + 0.14, 0.008, 0.365, 0.320, 0.340),
        (hip_z + 0.23, 0.004, 0.290, 0.258, 0.276),
        (hip_z + 0.27, 0.002, 0.318, 0.282, 0.298),
        (hip_z + 0.36, -0.003, 0.252, 0.224, 0.240),
        (hip_z + 0.40, -0.006, 0.278, 0.248, 0.264),
        (top_z, -0.020, 0.235, 0.212, 0.225),
    ]
    trunk = core.Sec(trunk_keys, pf=0.92, pb=1.0)
    with mat_slot(body, "matte"):
        body.loft(
            [trunk.ring(z, 18) for z in trunk.z],
            lambda k, _i: "bark" if k % 2 == 1 else ("bark_lt" if k in (0, 2, 4) else "main"),
            cap_start="main",
            cap_end="bark",
        )
    # Chunky splayed dinosaur-palm legs & big prominent forward-angled 2-clawed feet!
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hx = 0.275 * side
        body.sphere((hx * 0.90, -0.02, hip_z + 0.04), 0.155, 0.150, 0.142, "main", segs=10, rings=6)
        catmull_tube(
            body,
            [(hx * 0.90, -0.02, hip_z + 0.04), (hx * 1.04, -0.08, 0.14), (hx * 1.08, -0.13, 0.06)],
            [(0.148, 0.142), (0.128, 0.124), (0.115, 0.112)],
            segs=10,
            samples=2,
            pal_fn=lambda k, _i: "bark" if k == 2 else "main",
            cap_start="main",
            cap_end="bark",
        )
        arched_paw(body, hx * 1.10, -0.16, 0.0, 0.235, 0.295, 0.105, "main", pal_claw="claw", claw_count=2, claw_len=0.072, claw_r=0.026)

    # Woody crown collar & thick coconut head sockets solidly rooting all 3 heads into trunk
    body.tag = "head"
    body.sphere((0.0, -0.05, 0.79), 0.245, 0.225, 0.135, "bark", segs=12, rings=6)
    for t_h, ch in (("arm_l", c_l), ("arm_r", c_r)):
        body.tag = t_h
        sd = 1 if t_h == "arm_l" else -1
        body.limb(
            [
                ((0.10 * sd, -0.02, 0.72), 0.118, 0.118),
                ((ch[0] * 0.82, ch[1] + 0.03, ch[2] - 0.07), 0.132, 0.132),
            ],
            "bark",
            segs=8,
        )

    # Lush 10-frond graceful cascading tropical palm fountain — fits cleanly in frame & arches like Gen-1 Exeggutor!
    body.tag = "head"
    with mat_slot(body, "matte"):
        crown_pt = Vector((0.0, 0.02, 1.04))
        body.sphere(crown_pt, 0.215, 0.205, 0.115, "dark", segs=12, rings=6)
        # 6 sweeping long cascading outer palm fronds arcing up then gracefully DROOPING outward!
        for deg in (-150.0, -30.0, 15.0, 65.0, 115.0, 165.0):
            ang = math.radians(deg)
            dx, dy = math.cos(ang), math.sin(ang)
            b = crown_pt + Vector((dx * 0.03, dy * 0.03, 0.01))
            m = crown_pt + Vector((dx * 0.52, dy * 0.52, 0.34))
            t = crown_pt + Vector((dx * 1.05, dy * 1.05, -0.06 if dy >= -0.2 else 0.06))
            curved_blade(body, b, m, t, 0.215, 0.320, 0.034, "leaf", "dark", up_hint=Vector((0, 0, 1)))
            catmull_tube(
                body,
                [b + Vector((0, 0, 0.018)), m + Vector((0, 0, 0.022)), t + Vector((0, 0, 0.008))],
                [(0.030, 0.022), (0.022, 0.016), (0.007, 0.007)],
                segs=5,
                samples=1,
                pal_fn="leaf_hi",
                cap_start="dark",
                cap_end="leaf_hi",
            )
        # 4 energetic upper-fountain palm sprays arcing proudly above crown within frame
        for deg in (-110.0, -70.0, 35.0, 145.0):
            ang = math.radians(deg)
            dx, dy = math.cos(ang), math.sin(ang)
            b = crown_pt + Vector((dx * 0.02, dy * 0.02, 0.05))
            m = crown_pt + Vector((dx * 0.30, dy * 0.30, 0.36))
            t = crown_pt + Vector((dx * 0.72, dy * 0.72, 0.22 if dy < 0 else 0.14))
            curved_blade(body, b, m, t, 0.175, 0.265, 0.030, "leaf_hi", "leaf", up_hint=Vector((0, 0, 1)))

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.03, top_z)),
        ("Head", "Body", (0.0, -0.03, top_z), (0.0, -0.10, 1.16)),
        ("Tail", "Body", (0.0, 0.15, 0.25), (0.0, 0.36, 0.31)),
        ("Arm.L", "Body", (0.08, -0.02, 0.70), (c_l[0], c_l[1], c_l[2] + 0.15)),
        ("Arm.R", "Body", (-0.08, -0.02, 0.70), (c_r[0], c_r[1], c_r[2] + 0.15)),
        ("Leg.L", "Root", (0.245, -0.02, hip_z), (0.295, -0.14, 0.03)),
        ("Leg.R", "Root", (-0.245, -0.02, hip_z), (-0.295, -0.14, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=(0.0, -0.06, 0.85))


def build_doduo_v23(spec: dict):
    """Plump fluffy warm-brown Gen-1 Doduo (#084) kiwi-ostrich with twin dynamic S-curved tan necks, 2 heads & beaks."""

    def _bird_beak(hc, hr, length: float, width: float, drop_z: float, pal_top: str, pal_bot: str):
        hx, hy, hz = hc
        rx, ry, rz = hr
        b = Vector((hx, hy - ry * 0.62, hz - rz * 0.65))
        t = Vector((hx, hy - ry * 0.90 - length, hz - rz * 0.72 - drop_z))
        rings_u = []
        for s, w_sc, h_sc, dz in (
            (0.00, 1.00, 1.00, 0.000),
            (0.35, 0.76, 0.78, -drop_z * 0.25),
            (0.72, 0.42, 0.44, -drop_z * 0.62),
        ):
            p = b.lerp(t, s) + Vector((0.0, 0.0, dz * 0.15))
            hw = width * 0.5 * w_sc
            hh = width * 0.44 * h_sc
            rings_u.append([
                p + Vector((0.0, 0.0, hh)),
                p + Vector((hw, 0.0, 0.0)),
                p + Vector((hw * 0.55, 0.0, -hh * 0.45)),
                p + Vector((-hw * 0.55, 0.0, -hh * 0.45)),
                p + Vector((-hw, 0.0, 0.0)),
            ])
        vr_u = body.loft(rings_u, pal_top, closed=True, cap_start=pal_top)
        body.fan(vr_u[-1], t, pal_top)
        b2 = Vector((hx, hy - ry * 0.58, hz - rz * 0.74))
        t2 = Vector((hx, hy - ry * 0.85 - length * 0.76, hz - rz * 0.78 - drop_z * 1.10))
        rings_l = []
        for s, w_sc, h_sc in ((0.0, 0.78, 0.65), (0.55, 0.52, 0.45)):
            p = b2.lerp(t2, s)
            hw = width * 0.42 * w_sc
            hh = width * 0.26 * h_sc
            rings_l.append([
                p + Vector((0.0, 0.0, hh * 0.4)),
                p + Vector((hw, 0.0, 0.0)),
                p + Vector((0.0, 0.0, -hh)),
                p + Vector((-hw, 0.0, 0.0)),
            ])
        vr_l = body.loft(rings_l, pal_bot, closed=True, cap_start=pal_bot)
        body.fan(vr_l[-1], t2, pal_bot)

    def _ostrich_foot(cx: float, cy: float, pal_leg: str, pal_claw: str):
        body.loft(
            [
                core.ellipse_ring(cx, cy + 0.015, 0.000, 0.062, 0.080, 10),
                core.ellipse_ring(cx, cy + 0.012, 0.032, 0.070, 0.088, 10),
                core.ellipse_ring(cx, cy + 0.020, 0.058, 0.050, 0.062, 10),
            ],
            pal_leg,
            closed=True,
            cap_start=pal_leg,
            cap_end=pal_leg,
        )
        for yaw_deg, t_len, t_r in ((-28.0, 0.115, 0.024), (0.0, 0.138, 0.027), (28.0, 0.115, 0.024)):
            yr = math.radians(yaw_deg)
            dx, dy = math.sin(yr), -math.cos(yr)
            p0 = Vector((cx + dx * 0.042, cy + dy * 0.050, 0.026))
            p1 = p0 + Vector((dx * t_len * 0.52, dy * t_len * 0.52, -0.004))
            p2 = p0 + Vector((dx * t_len, dy * t_len, -0.005))
            catmull_tube(
                body,
                [p0, p1, p2],
                [(t_r, t_r * 0.92), (t_r * 0.88, t_r * 0.82), (t_r * 0.72, t_r * 0.68)],
                segs=7,
                samples=1,
                pal_fn=pal_leg,
                cap_start=pal_leg,
                cap_end=pal_leg,
            )
            with mat_slot(body, "gloss"):
                c_tip = p2 + Vector((dx * 0.062, dy * 0.062, -0.014))
                body.cone(p2, c_tip, t_r * 0.78, pal_claw, segs=6, r_tip=0.003)
        rp0 = Vector((cx, cy + 0.052, 0.034))
        rp1 = Vector((cx, cy + 0.120, 0.022))
        body.cone(rp0, rp1, 0.025, pal_leg, segs=6, r_tip=0.015)
        with mat_slot(body, "gloss"):
            body.cone(rp1, Vector((cx, cy + 0.156, 0.010)), 0.016, pal_claw, segs=5, r_tip=0.003)

    hip_z, body_cz, body_r = 0.52, 0.75, 0.310
    head_c = (0.215, -0.10, 1.40)
    head_r = (0.168, 0.158, 0.152)
    head2_c = (-0.215, -0.14, 1.31)
    head2_r = (0.166, 0.156, 0.150)
    extras = [("arm_l", head2_c, head2_r, "main", None, (0.86, 0.82))]

    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "claw": "#eef2f6",
            "neck_tan": "#dfc39c",
            "neck_sh": "#caa77a",
            "plumage_dk": "#754624",
            "plumage_hi": "#b47848",
            "beak_tan": "#e2bf8c",
            "beak_dk": "#c59c66",
            "tail_tan": "#ead2b0",
            "leg_tan": "#e0c59e",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.86, 0.82),
        sculpt_segs=14,
        sculpt_rings=8,
        extra_sculpted_heads=extras,
    )

    head_list = [("head", head_c, head_r)] + [(t, ec, er) for t, ec, er, _, _, _ in extras]
    for h_tag, hc, hr in head_list:
        body.tag = h_tag
        with mat_slot(body, "matte"):
            # Soft flush occipital & crown feather tuft sloping smoothly backward (no pineapple spikes!)
            body.fur_plume(
                (hc[0], hc[1] + 0.02, hc[2] + hr[2] * 0.48),
                (hc[0], hc[1] + 0.09, hc[2] + hr[2] * 0.92 + 0.025),
                (hc[0], hc[1] + 0.16, hc[2] + hr[2] * 0.86 + 0.045),
                0.088, 0.050, "main", "plumage_hi", segs=5,
            )
            body.sphere((hc[0], hc[1] + 0.022, hc[2] - hr[2] * 0.56), hr[0] * 0.64, hr[1] * 0.60, hr[2] * 0.46, "plumage_dk", segs=10, rings=5)
        with mat_slot(body, "gloss"):
            _bird_beak(hc, hr, 0.152, 0.068, 0.022, "beak_tan", "beak_dk")

    # Plump, richly feathered warm-brown Gen-1 Doduo kiwi-ostrich body (flush overlapping plumage)
    body.tag = "body"
    segs_b = 18
    kiwi_sec = core.Sec(
        [
            (body_cz - body_r * 0.94, 0.05, body_r * 0.48, body_r * 0.50, body_r * 0.58),
            (body_cz - body_r * 0.68, 0.03, body_r * 0.90, body_r * 0.92, body_r * 1.00),
            (body_cz - body_r * 0.34, 0.01, body_r * 1.10, body_r * 1.08, body_r * 1.16),
            (body_cz + body_r * 0.04, -0.01, body_r * 1.14, body_r * 1.12, body_r * 1.20),
            (body_cz + body_r * 0.42, -0.02, body_r * 1.00, body_r * 0.98, body_r * 1.04),
            (body_cz + body_r * 0.74, -0.03, body_r * 0.72, body_r * 0.70, body_r * 0.74),
            (body_cz + body_r * 0.96, -0.04, body_r * 0.34, body_r * 0.34, body_r * 0.36),
        ],
        pf=0.92,
        pb=1.0,
    )
    kiwi_rings = [kiwi_sec.ring(z, segs_b) for z in kiwi_sec.z]
    for k_r, ring in enumerate(kiwi_rings[1:5], start=1):
        amp = 0.028 if k_r in (1, 2) else 0.018
        for i, v in enumerate(ring):
            ang = 2.0 * math.pi * i / segs_b
            fl = 1.0 + amp * math.cos(9.0 * ang + k_r * 0.7)
            v.x *= fl
            v.y *= fl
    with mat_slot(body, "matte"):
        body.loft(
            kiwi_rings,
            lambda k, _i: "plumage_dk" if k == 0 else "main",
            closed=True,
            cap_start="plumage_dk",
            cap_end="main",
        )
        # Flush overlapping rump & flank feather scallops cleanly outside body contour toward tail (strict L/R symmetry)
        for i in range(12):
            sym_i = min(i, 11 - i)
            ang = -math.pi / 2 + 2.0 * math.pi * (i + 0.5) / 12.0
            ca, sa = math.cos(ang), math.sin(ang)
            b_p = Vector((ca * body_r * 0.96, sa * body_r * 0.98, body_cz - body_r * 0.08))
            m_p = Vector((ca * body_r * 1.16, sa * body_r * 1.20 + 0.04, body_cz - body_r * 0.34))
            t_p = Vector((ca * body_r * 0.92, sa * body_r * 0.96 + 0.10, body_cz - body_r * 0.62))
            p_f = "plumage_dk" if sa > 0.15 else ("main" if sym_i % 2 == 0 else "plumage_hi")
            curved_blade(
                body, b_p, m_p, t_p, 0.195, 0.215, 0.052,
                p_f, "plumage_dk",
                up_hint=Vector((ca, sa, 0.25)).normalized(),
            )

    # Layered warm-brown & cream-tan kiwi tail fan
    body.tag = "tail"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.21, body_cz + 0.02), 0.125, 0.110, 0.100, "plumage_dk", segs=10, rings=5)
        for ang, tilt_z, len_y, w_b, w_m, p_top in (
            (-0.46, 0.26, 0.44, 0.125, 0.195, "main"),
            (-0.20, 0.36, 0.50, 0.135, 0.210, "tail_tan"),
            (0.00, 0.40, 0.54, 0.145, 0.225, "tail_tan"),
            (0.20, 0.36, 0.50, 0.135, 0.210, "tail_tan"),
            (0.46, 0.26, 0.44, 0.125, 0.195, "main"),
        ):
            p0 = (math.sin(ang) * 0.05, 0.18, body_cz + 0.03)
            p1 = (math.sin(ang) * 0.20, 0.18 + len_y * 0.52, body_cz + tilt_z * 0.55)
            p2 = (math.sin(ang) * 0.32, 0.18 + len_y, body_cz + tilt_z)
            curved_blade(body, p0, p1, p2, w_b, w_m, 0.038, p_top, "plumage_dk", up_hint=Vector((0.0, 0.45, 0.88)))

    # 2 graceful dynamic S-curved tan-brown necks rising from feathered brown neck collars
    top_z = body_cz + body_r * 0.70
    neck_specs = [
        ("head", head_c, (0.120, -0.05, top_z - 0.03), (0.24, 0.065, top_z + 0.15), (0.22, -0.14, top_z + 0.33)),
        ("arm_l", head2_c, (-0.120, -0.05, top_z - 0.03), (-0.24, 0.050, top_z + 0.12), (-0.22, -0.16, top_z + 0.26)),
    ]
    for n_tag, hc, base_n, c1, c2 in neck_specs:
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere(base_n, 0.114, 0.108, 0.090, "main", segs=10, rings=5)
            body.sphere((base_n[0], base_n[1], base_n[2] + 0.024), 0.098, 0.092, 0.048, "plumage_dk", segs=10, rings=4)
        body.tag = n_tag
        top_n = (hc[0], hc[1] + 0.015, hc[2] - 0.076)
        with mat_slot(body, "matte"):
            body.sphere((hc[0], hc[1] + 0.012, hc[2] - 0.088), 0.092, 0.088, 0.072, "main", segs=10, rings=5)
            catmull_tube(
                body,
                [base_n, c1, c2, top_n],
                [(0.068, 0.068), (0.054, 0.054), (0.048, 0.048), (0.062, 0.062)],
                segs=10,
                samples=2,
                pal_fn="neck_tan",
                cap_start="neck_tan",
                cap_end="neck_tan",
            )

    # Muscular feathered drumsticks tapering into sturdy tan ostrich legs with 3 clawed toes
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        lx = 0.148 * side
        body.tag = "body"
        with mat_slot(body, "matte"):
            body.sphere((lx * 0.88, 0.01, hip_z + 0.04), 0.138, 0.134, 0.138, "main", segs=10, rings=5)
        body.tag = tag
        with mat_slot(body, "matte"):
            drum_top = (lx, 0.01, hip_z + 0.03)
            drum_bot = (lx * 1.04, 0.042, hip_z * 0.66)
            catmull_tube(
                body,
                [drum_top, ((drum_top[0] + drum_bot[0]) * 0.5, 0.025, hip_z * 0.86), drum_bot],
                [(0.128, 0.125), (0.108, 0.108), (0.084, 0.084)],
                segs=9,
                samples=1,
                pal_fn=lambda k, _i: "plumage_dk" if k >= 2 else "main",
                cap_start="main",
                cap_end="plumage_dk",
            )
            for ci in range(7):
                ca = 2.0 * math.pi * ci / 7.0
                body.cone(
                    (drum_bot[0] + math.cos(ca) * 0.058, drum_bot[1] + math.sin(ca) * 0.058, drum_bot[2] + 0.018),
                    (drum_bot[0] + math.cos(ca) * 0.092, drum_bot[1] + math.sin(ca) * 0.092, drum_bot[2] - 0.052),
                    0.036, "plumage_dk" if ci % 2 == 0 else "main", segs=5,
                )
        knee = (lx * 1.05, 0.095, hip_z * 0.52)
        ankle = (lx * 1.05, -0.020, 0.045)
        catmull_tube(
            body,
            [drum_bot, knee, ankle],
            [(0.068, 0.068), (0.058, 0.060), (0.050, 0.052)],
            segs=9,
            samples=2,
            pal_fn=lambda k, _i: "neck_sh" if k % 3 == 1 else "leg_tan",
            cap_start="leg_tan",
            cap_end="leg_tan",
        )
        body.sphere(knee, 0.064, 0.066, 0.064, "leg_tan", segs=8, rings=4)
        _ostrich_foot(lx * 1.05, -0.038, "leg_tan", "claw")

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, body_cz + 0.20)),
        ("Head", "Body", (0.125, -0.05, top_z - 0.02), (head_c[0], head_c[1], head_c[2] + 0.14)),
        ("Tail", "Body", (0.0, 0.20, body_cz - 0.02), (0.0, 0.48, body_cz + 0.15)),
        ("Arm.L", "Body", (-0.125, -0.05, top_z - 0.02), (head2_c[0], head2_c[1], head2_c[2] + 0.14)),
        ("Arm.R", "Body", (-0.12, 0.0, body_cz - 0.10), (-0.22, 0.0, body_cz - 0.12)),
        ("Leg.L", "Root", (0.14, 0.0, hip_z), (0.15, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.14, 0.0, hip_z), (-0.15, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="dodo", face_target=(0.0, -0.10, 1.34))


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
