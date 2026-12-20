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
    c_top = (0.0, -0.03, 0.655)
    c_l = (0.184, -0.02, 0.355)
    c_r = (-0.184, -0.02, 0.355)
    r_top = 0.200
    r_sub = 0.186
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={"steel_dk": "#4b6178", "main": "#b8d0e4"},
        face_mode="flush",
        flush_c=c_top,
        flush_r=(r_top, r_top, r_top),
        flush_scale=(0.76, 0.76),
        flush_tag="body",
        flush_rim="steel_dk",
        flush_rim_width=0.022,
        flush_protrude=0.017,
        extra_flush_heads=[
            ("leg_l", c_l, (r_sub, r_sub, r_sub), (0.76, 0.76), "steel_dk", 0.013),
            ("leg_r", c_r, (r_sub, r_sub, r_sub), (0.76, 0.76), "steel_dk", 0.013),
        ],
    )
    with mat_slot(body, "metal"):
        body.tag = "body"
        _steel_orb_v23(body, c_top, r_top)
        body.limb([(c_top, 0.095, 0.095), (c_l, 0.095, 0.095)], "steel_dk", segs=8)
        body.limb([(c_top, 0.095, 0.095), (c_r, 0.095, 0.095)], "steel_dk", segs=8)
        body.limb([(c_l, 0.084, 0.084), (c_r, 0.084, 0.084)], "steel_dk", segs=8)
        body.tag = "leg_l"
        _steel_orb_v23(body, c_l, r_sub)
        body.tag = "leg_r"
        _steel_orb_v23(body, c_r, r_sub)

        body.tag = "body"
        cross_screw(body, (0.0, -0.03, c_top[2] + r_top * 0.86), (0.0, -0.03, c_top[2] + r_top + 0.082), 0.068, "horn")

    for tag, ctr, r_u, side_s in (("arm_l", c_top, r_top, 1), ("arm_r", c_top, r_top, -1)):
        body.tag = tag
        horseshoe_magnet(body, (ctr[0] + (r_u + 0.056) * side_s, ctr[1], ctr[2] + 0.055), side_s, 1.14, "horn", "hi", "dark", pitch_deg=26 * side_s)

    for tag, ctr, side_s in (("leg_l", c_l, 1), ("leg_r", c_r, -1)):
        body.tag = tag
        horseshoe_magnet(body, (ctr[0] + (r_sub + 0.056) * side_s, ctr[1], ctr[2] - 0.01), side_s, 1.08, "horn", "hi", "dark", pitch_deg=-14 * side_s)
        horseshoe_magnet(body, (ctr[0] - 0.04 * side_s, ctr[1] + 0.04, ctr[2] - r_sub - 0.025), side_s, 0.94, "horn", "hi", "dark", pitch_deg=72 * side_s)
        with mat_slot(body, "metal"):
            cross_screw(body, (ctr[0] + 0.125 * side_s, ctr[1] - 0.055, ctr[2] - r_sub * 0.64), (ctr[0] + 0.185 * side_s, ctr[1] - 0.095, ctr[2] - r_sub - 0.028), 0.050, "horn")

    bones = [
        ("Root", None, (0.0, -0.02, 0.14), (0.0, -0.02, 0.42)),
        ("Body", "Root", (0.0, -0.02, 0.42), c_top),
        ("Head", "Body", c_top, (0.0, -0.03, c_top[2] + 0.22)),
        ("Tail", "Body", (0.0, 0.16, 0.48), (0.0, 0.34, 0.48)),
        ("Arm.L", "Body", (r_top, -0.03, c_top[2]), (r_top + 0.20, -0.03, c_top[2] + 0.06)),
        ("Arm.R", "Body", (-r_top, -0.03, c_top[2]), (-r_top - 0.20, -0.03, c_top[2] + 0.06)),
        ("Leg.L", "Body", c_l, (c_l[0], c_l[1], c_l[2] + 0.18)),
        ("Leg.R", "Body", c_r, (c_r[0], c_r[1], c_r[2] + 0.18)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=(0.0, -0.06, 0.49))


# --------------------------------------------------------------------------------------
# 3. farfetchdjoe (#083)
# --------------------------------------------------------------------------------------
def build_farfetchd_v23(spec: dict):
    head_c = (0.0, -0.09, 0.67)
    head_r = (0.160, 0.152, 0.134)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#f59e0b", "leaf": "#5aa81c", "vmark": "#1a1a20", "stalk": "#d8ecc0"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
    )
    body.tag = "head"
    # Bold black V-forehead mark cleanly above Joe's eyes
    for side in (1, -1):
        v_b = Vector((0.0, head_c[1] - head_r[1] * 0.96, head_c[2] + head_r[2] * 0.44))
        v_m = Vector((0.044 * side, head_c[1] - head_r[1] * 0.85, head_c[2] + head_r[2] * 0.68))
        v_t = Vector((0.088 * side, head_c[1] - head_r[1] * 0.60, head_c[2] + head_r[2] * 0.90))
        catmull_tube(body, [v_b, v_m, v_t], [(0.017, 0.013), (0.017, 0.013), (0.012, 0.010)], segs=6, samples=1, pal_fn="vmark", cap_start="vmark", cap_end="vmark")
    # Fuller swept 3-feather duck crest
    for dx, tilt_y, h_c, w_c in ((0.0, 0.11, 0.215, 0.044), (0.048, 0.15, 0.175, 0.038), (-0.048, 0.15, 0.175, 0.038)):
        curved_blade(
            body,
            (dx * 0.50, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.60),
            (dx, head_c[1] + tilt_y * 0.5, head_c[2] + head_r[2] * 0.78 + h_c * 0.55),
            (dx * 1.25, head_c[1] + tilt_y, head_c[2] + head_r[2] * 0.78 + h_c),
            w_c,
            w_c * 1.18,
            0.020,
            "main",
            "dark",
        )
    # Wider golden duck bill strictly below Joe's chin
    with mat_slot(body, "gloss"):
        sculpt_beak_ridge(body, head_c, head_r, 0.112, 0.094, "horn", drop_z=0.019)

    # Plumper sleek wild-duck torso with wide symmetric cream belly
    body.tag = "body"
    hip_z, top_z = 0.20, 0.55
    segs = 16
    duck_sec = core.Sec(
        [
            (hip_z - 0.03, 0.05, 0.195, 0.180, 0.200),
            (hip_z + 0.12, 0.01, 0.285, 0.268, 0.265),
            (hip_z + 0.25, -0.04, 0.238, 0.222, 0.220),
            (top_z, -0.08, 0.125, 0.115, 0.122),
        ],
        pf=0.90,
        pb=1.0,
    )
    # Strictly left-right symmetric front belly quad indices for segs=16 (quads 0,1,2 mirror 15,14,13)
    front_i = {0, 1, 2, 13, 14, 15}
    body.loft([duck_sec.ring(z, segs) for z in duck_sec.z], lambda k, i: "hi" if (i in front_i and k <= 2) else "main", cap_start="hi", cap_end="main")
    neck_bridge(body, (0.0, -0.07, top_z - 0.02), 0.118, 0.110, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)

    # Fuller swept layered duck wing-arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.225 * side, -0.02, 0.46))
        el = Vector((0.33 * side, -0.07, 0.40))
        wr = Vector((0.28 * side, -0.19, 0.35))
        body.sphere(sh, 0.056, 0.054, 0.050, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.052, 0.040), (0.048, 0.036), (0.040, 0.028)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        for f_off, fl in ((0.0, 0.185), (0.050, 0.160), (-0.050, 0.160)):
            curved_blade(
                body,
                el + Vector((0, 0, f_off * 0.4)),
                el + Vector((0.065 * side, 0.04, f_off - 0.02)),
                el + Vector((fl * 0.56 * side, 0.13, f_off - 0.05)),
                0.064,
                0.076,
                0.026,
                "main",
                "dark",
                up_hint=Vector((0.0, 0.90, 0.40)),
            )

    # Crisp diagonal leek tucked cleanly under left wing (white bulb -> pale-green stalk -> 3 broad leafy blades)
    body.tag = "arm_l"
    stalk_b = Vector((0.23, -0.15, 0.11))
    stalk_m = Vector((0.29, -0.19, 0.38))
    stalk_t = Vector((0.39, -0.24, 0.65))
    body.sphere(stalk_b + Vector((0.0, 0.0, 0.022)), 0.048, 0.048, 0.058, "hi", segs=10, rings=6)
    catmull_tube(
        body,
        [stalk_b, stalk_m, stalk_t],
        [(0.045, 0.045), (0.040, 0.040), (0.038, 0.038)],
        segs=10,
        samples=3,
        pal_fn=lambda k, _i: "hi" if k <= 1 else ("stalk" if k == 2 else "leaf"),
        cap_start="hi",
        cap_end="leaf",
    )
    with mat_slot(body, "matte"):
        for dx_l, dz_l, w_l in ((-0.085, 0.29, 0.082), (0.020, 0.34, 0.088), (0.120, 0.27, 0.078)):
            curved_blade(
                body,
                stalk_t - Vector((0, 0, 0.06)),
                stalk_t + Vector((dx_l * 0.62, -0.02, dz_l * 0.50)),
                stalk_t + Vector((dx_l, -0.04, dz_l)),
                w_l * 0.78,
                w_l,
                0.024,
                "leaf",
                "leaf",
                up_hint=Vector((0.0, 0.90, 0.40)),
            )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.12 * side
        body.limb([((lx * 0.92, 0.0, hip_z), 0.042, 0.042), ((lx, 0.00, 0.015), 0.028, 0.028)], "horn", segs=8, cap_start="horn", cap_end="horn")
        body.sphere((lx, 0.00, 0.028), 0.035, 0.036, 0.029, "horn", segs=8, rings=5)
        body.bevel_plate(
            [(lx - 0.026, 0.044, 0.0), (lx + 0.026, 0.044, 0.0), (lx + 0.078, -0.112, 0.0), (lx, -0.145, 0.0), (lx - 0.078, -0.112, 0.0)],
            (0.0, 0.0, 0.036),
            "horn",
            "horn",
            "horn",
            bevel=0.22,
        )

    body.tag = "tail"
    for dx, dz_t in ((0.0, 0.05), (0.064, 0.015), (-0.064, 0.015)):
        curved_blade(body, (dx * 0.4, 0.19, 0.22), (dx, 0.32, 0.26 + dz_t), (dx * 1.4, 0.44, 0.30 + dz_t), 0.048, 0.056, 0.020, "main", "dark")

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.08, top_z)),
        ("Head", "Body", (0.0, -0.08, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.19, 0.22), (0.0, 0.44, 0.30)),
        ("Arm.L", "Body", (0.22, -0.02, 0.46), (0.31, -0.20, 0.40)),
        ("Arm.R", "Body", (-0.22, -0.02, 0.46), (-0.31, -0.20, 0.40)),
        ("Leg.L", "Root", (0.12, 0.0, hip_z), (0.12, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, hip_z), (-0.12, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 4 & 5. doduojoe (#084) & dodriojoe (#085)
# --------------------------------------------------------------------------------------
def build_doduo_family_v23(spec: dict):
    is_dodrio = spec["id"] == "dodriojoe"
    if is_dodrio:
        hip_z, body_cz, body_r = 0.60, 0.86, 0.365
        head_c = (0.0, -0.12, 1.56)
        head_r = (0.194, 0.178, 0.168)
        extras = [
            ("arm_l", (0.41, -0.14, 1.39), (0.184, 0.170, 0.160), "main", None, (0.88, 0.84)),
            ("arm_r", (-0.41, -0.14, 1.39), (0.184, 0.170, 0.160), "main", None, (0.88, 0.84)),
        ]
    else:
        hip_z, body_cz, body_r = 0.54, 0.78, 0.315
        head_c = (0.195, -0.10, 1.40)
        head_r = (0.162, 0.152, 0.144)
        extras = [("arm_l", (-0.195, -0.10, 1.22), head_r, "main", None, (0.88, 0.84))]

    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#e2e8f0", "tail_plume": "#f49ea0", "tail_cream": "#f8dec8", "neck_blk": "#221c22"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.88, 0.84),
        extra_sculpted_heads=extras,
    )
    head_list = [("head", head_c, head_r)] + [(t, ec, er) for t, ec, er, _, _, _ in extras]
    for h_tag, hc, hr in head_list:
        body.tag = h_tag
        if is_dodrio:
            # Sleek iconic Gen-1 Dodrio twin V-crest plumes cleanly swept back on each of the 3 heads
            for side_p in (1, -1):
                p0 = (hc[0] + 0.025 * side_p, hc[1] + 0.02, hc[2] + hr[2] * 0.64)
                p1 = (hc[0] + 0.105 * side_p, hc[1] + 0.11, hc[2] + hr[2] * 0.90 + 0.14)
                p2 = (hc[0] + 0.175 * side_p, hc[1] + 0.21, hc[2] + hr[2] * 0.95 + 0.24)
                curved_blade(body, p0, p1, p2, 0.052, 0.064, 0.024, "neck_blk", "neck_blk")
        with mat_slot(body, "gloss"):
            sculpt_beak_ridge(body, hc, hr, 0.225 if is_dodrio else 0.175, 0.084 if is_dodrio else 0.072, "horn", drop_z=0.028 if is_dodrio else 0.024, pal_under="hi")
            sculpt_beak_ridge(body, (hc[0], hc[1] + 0.01, hc[2] - 0.022), hr, 0.165 if is_dodrio else 0.128, 0.060 if is_dodrio else 0.052, "hi", drop_z=0.032 if is_dodrio else 0.028, pal_under="horn")

    # Plump crisp-faceted feathered ostrich globe body
    body.tag = "body"
    segs_b = 14 if is_dodrio else 16
    ost_sec = core.Sec(
        [
            (body_cz - body_r * 0.94, 0.04, body_r * 0.62, body_r * 0.66, body_r * 0.70),
            (body_cz - body_r * 0.56, 0.02, body_r * 0.98, body_r * 1.04, body_r * 1.08),
            (body_cz - body_r * 0.10, 0.00, body_r * 1.15, body_r * 1.18, body_r * 1.22),
            (body_cz + body_r * 0.34, -0.01, body_r * 1.08, body_r * 1.10, body_r * 1.14),
            (body_cz + body_r * 0.74, -0.03, body_r * 0.78, body_r * 0.82, body_r * 0.84),
            (body_cz + body_r * 0.96, -0.04, body_r * 0.36, body_r * 0.38, body_r * 0.40),
        ],
        pf=0.94,
        pb=1.0,
    )
    ost_rings = [ost_sec.ring(z, segs_b) for z in ost_sec.z]
    for i, v in enumerate(ost_rings[1]):
        v.z += 0.020 * (1.0 if i % 2 == 0 else -1.0)
    with mat_slot(body, "matte"):
        body.loft(ost_rings, lambda k, _i: ("neck_blk" if (is_dodrio and k == 0) else "main"), cap_start="neck_blk" if is_dodrio else "main", cap_end="main")
        n_plumes = 10 if is_dodrio else 12
        for i in range(n_plumes):
            ang = -math.pi / 2 + 2.0 * math.pi * i / float(n_plumes)
            body.fur_plume(
                (math.cos(ang) * body_r * 0.88, 0.01 + math.sin(ang) * body_r * 0.92, body_cz - body_r * 0.14),
                (math.cos(ang) * body_r * 1.10, 0.01 + math.sin(ang) * body_r * 1.12, body_cz - body_r * 0.36),
                (math.cos(ang) * body_r * 0.96, 0.01 + math.sin(ang) * body_r * 1.00, body_cz - body_r * 0.58),
                0.105, 0.060, "main", "neck_blk" if is_dodrio else "main", segs=5,
            )

    # Lush sweeping coral-pink & cream triple tail fan plumes on Dodrio / cream fan on Doduo
    body.tag = "tail"
    with mat_slot(body, "matte"):
        if is_dodrio:
            for ang, tilt_z, w_b, w_m, p_top in (
                (-0.56, 0.32, 0.155, 0.265, "tail_plume"),
                (0.00, 0.44, 0.170, 0.285, "tail_cream"),
                (0.56, 0.32, 0.155, 0.265, "tail_plume"),
            ):
                p0 = Vector((math.sin(ang) * 0.08, 0.16, body_cz + 0.04))
                p1 = Vector((math.sin(ang) * 0.30, 0.52, body_cz + tilt_z * 0.58))
                p2 = Vector((math.sin(ang) * 0.52, 0.80, body_cz + tilt_z))
                curved_blade(body, p0, p1, p2, w_b, w_m, 0.042, p_top, "tail_plume", up_hint=Vector((0.0, 0.42, 0.90)))
        else:
            for ang, tilt_z in ((-0.48, 0.22), (0.0, 0.32), (0.48, 0.22)):
                p0 = (math.sin(ang) * 0.05, 0.22, body_cz + 0.02)
                p1 = (math.sin(ang) * 0.21, 0.46, body_cz + tilt_z * 0.55)
                p2 = (math.sin(ang) * 0.34, 0.68, body_cz + tilt_z)
                curved_blade(body, p0, p1, p2, 0.125, 0.190, 0.036, "hi", "wing", up_hint=Vector((0.0, 0.5, 0.85)))

    # Fuller graceful S-curved black-feathered necks rising cleanly into the 3 large heads
    neck_specs = [("head", head_c)] + [(t, ec) for t, ec, _, _, _, _ in extras]
    top_z = body_cz + body_r * 0.72
    neck_pal = "neck_blk" if is_dodrio else "wing"
    for n_tag, hc in neck_specs:
        bx = 0.125 * (1 if hc[0] > 0.01 else (-1 if hc[0] < -0.01 else 0))
        body.tag = "body"
        body.sphere((bx, -0.03, top_z - 0.02), 0.135 if is_dodrio else 0.118, 0.126 if is_dodrio else 0.112, 0.105 if is_dodrio else 0.094, "neck_blk" if is_dodrio else "main", segs=10, rings=5)
        body.tag = n_tag
        base_n = (bx, -0.03, top_z - 0.01)
        c1 = (bx * 1.28 + hc[0] * 0.16, 0.055, top_z + (hc[2] - top_z) * 0.35)
        c2 = (hc[0] * 0.92, -0.055, top_z + (hc[2] - top_z) * 0.72)
        top_n = (hc[0], hc[1] + 0.012, hc[2] - (0.088 if is_dodrio else 0.072))
        if is_dodrio:
            rad_n = [(0.105, 0.105), (0.080, 0.080), (0.074, 0.074), (0.088, 0.088)]
            body.sphere((hc[0], hc[1] + 0.01, hc[2] - 0.096), 0.106, 0.100, 0.082, "main", segs=10, rings=5)
        else:
            rad_n = [(0.088, 0.088), (0.066, 0.066), (0.060, 0.060), (0.072, 0.072)]
            body.sphere((hc[0], hc[1] + 0.01, hc[2] - 0.076), 0.086, 0.082, 0.066, "main", segs=10, rings=5)
        catmull_tube(
            body,
            [base_n, c1, c2, top_n],
            rad_n,
            segs=8 if is_dodrio else 10,
            samples=2,
            pal_fn=neck_pal,
            cap_start=neck_pal,
            cap_end=neck_pal,
        )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.155 * side if is_dodrio else 0.145 * side
        body.sphere((lx, 0.01, hip_z + 0.05), 0.148, 0.144, 0.150, "neck_blk" if is_dodrio else "main", segs=10, rings=5)
        knee = (lx * 1.05, 0.095, hip_z * 0.54)
        ankle = (lx * 1.05, -0.025, 0.044)
        catmull_tube(
            body,
            [(lx, 0.01, hip_z + 0.02), knee, ankle],
            [(0.096, 0.096), (0.064, 0.064), (0.052, 0.052)],
            segs=8,
            samples=2,
            pal_fn="hi",
            cap_start="hi",
            cap_end="hi",
        )
        body.sphere(knee, 0.070, 0.070, 0.070, "hi", segs=8, rings=4)
        arched_paw(body, lx * 1.05, -0.090, 0.0, 0.205, 0.268, 0.072, "hi", pal_claw="claw", claw_count=3, claw_len=0.086, claw_r=0.025)
        body.cone((lx * 1.05, 0.025, 0.036), (lx * 1.05, 0.125, 0.018), 0.026, "hi", segs=6, r_tip=0.008)

    h_top = head_c[2]
    if is_dodrio:
        w_body, w_tail = _radial_seam_weight_fns(Vector((0.0, 0.24, body_cz + 0.02)), half_w=0.24, b_a="Body", b_b="Tail")
        bones = [
            ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
            ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, body_cz + 0.20)),
            ("Head", "Body", (0.0, -0.04, body_cz + 0.20), (0.0, -0.12, h_top + 0.14)),
            ("Tail", "Body", (0.0, 0.24, body_cz + 0.02), (0.0, 0.56, body_cz + 0.18)),
            ("Arm.L", "Body", (0.10, -0.04, body_cz + 0.20), (0.41, -0.14, 1.54)),
            ("Arm.R", "Body", (-0.10, -0.04, body_cz + 0.20), (-0.41, -0.14, 1.54)),
            ("Leg.L", "Root", (0.14, 0.0, hip_z), (0.14, 0.0, 0.02)),
            ("Leg.R", "Root", (-0.14, 0.0, hip_z), (-0.14, 0.0, 0.02)),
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
        return
    else:
        bones = [
            ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
            ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, body_cz + 0.18)),
            ("Head", "Body", (0.08, -0.03, body_cz + 0.18), (0.195, -0.10, 1.54)),
            ("Tail", "Body", (0.0, 0.18, body_cz - 0.04), (0.0, 0.44, body_cz + 0.12)),
            ("Arm.L", "Body", (-0.08, -0.03, body_cz + 0.18), (-0.195, -0.10, 1.36)),
            ("Arm.R", "Body", (-0.12, 0.0, body_cz - 0.10), (-0.22, 0.0, body_cz - 0.12)),
            ("Leg.L", "Root", (0.12, 0.0, hip_z), (0.12, 0.0, 0.02)),
            ("Leg.R", "Root", (-0.12, 0.0, hip_z), (-0.12, 0.0, 0.02)),
        ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="dodo", face_target=(0.0, -0.10, 1.56 if is_dodrio else 1.38))


# --------------------------------------------------------------------------------------
# 6 & 7. seeljoe (#086) & dewgongjoe (#087)
# Subtle ice-blue beveled shading so silhouettes pop cleanly on white backgrounds!
# --------------------------------------------------------------------------------------
def build_seal_v23(spec: dict):
    is_dewgong = spec["id"] == "dewgongjoe"
    z_lift = 0.065 if is_dewgong else 0.075
    head_c = (0.0, -0.35 if is_dewgong else -0.32, (0.56 if is_dewgong else 0.45) + z_lift)
    head_r = (0.172, 0.162, 0.144) if is_dewgong else (0.176, 0.166, 0.148)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "tongue": "#ea6d98",
            "snow": "#d4e6f7" if not is_dewgong else "#e2effb",
            "snow_sh": "#7ca6d4" if not is_dewgong else "#8ab3dc",
            "snow_hi": "#eef6fe" if not is_dewgong else "#f6faff",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="snow",
        sculpt_rim="snow_sh",
        sculpt_scale=(0.78, 0.74),
        sculpt_rim_width=0.014,
    )
    body.tag = "head"
    # Plump bilateral lower muzzle cleanly below Joe's chin (zero face clip)
    muz_y = head_c[1] - head_r[1] * 0.72
    muz_z = head_c[2] - head_r[2] * 0.78
    for side in (1, -1):
        body.sphere((0.038 * side, muz_y, muz_z), 0.056, 0.048, 0.038, "snow_hi", segs=10, rings=5)
    body.sphere((0.0, muz_y - 0.010, muz_z - 0.012), 0.048, 0.042, 0.032, "snow_hi", segs=10, rings=5)

    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone(
                (0.052 * side, muz_y - 0.016, muz_z + (0.004 if not is_dewgong else -0.006)),
                (0.060 * side, muz_y - 0.032, muz_z + (0.054 if not is_dewgong else -0.048)),
                0.018,
                "horn",
                segs=6,
            )
        if not is_dewgong:
            body.sphere((0.0, muz_y - 0.032, muz_z - 0.028), 0.034, 0.028, 0.018, "tongue", segs=8, rings=4)
        if is_dewgong:
            body.cone(
                (0.0, head_c[1] - 0.025, head_c[2] + head_r[2] * 0.58),
                (0.0, head_c[1] - 0.155, head_c[2] + head_r[2] * 0.74 + 0.30),
                0.056,
                "horn",
                segs=8,
            )
        else:
            body.cone(
                (0.0, head_c[1] - 0.030, head_c[2] + head_r[2] * 0.74),
                (0.0, head_c[1] - 0.135, head_c[2] + head_r[2] * 0.76 + 0.22),
                0.044,
                "horn",
                segs=8,
            )

    if is_dewgong:
        # Graceful S-arched dugong body curving sideways & up so tail fluke reads powerfully in 3/4 & front views
        ctrl = [
            (0.0, head_c[1] + 0.040, head_c[2] - 0.075),
            (0.0, -0.26, 0.39 + z_lift),
            (0.0, -0.08, 0.24 + z_lift),
            (0.02, 0.16, 0.175 + z_lift),
            (0.14, 0.38, 0.235 + z_lift),
            (0.28, 0.52, 0.385 + z_lift),
            (0.36, 0.56, 0.520 + z_lift),
        ]
        r_b = 0.290
        rads = [
            (0.132, 0.126),
            (r_b * 0.84, r_b * 0.80),
            (r_b, r_b * 0.90),
            (r_b * 0.82, r_b * 0.76),
            (r_b * 0.54, r_b * 0.48),
            (0.108, 0.086),
            (0.078, 0.058),
        ]
    else:
        # Plump, curvy sea-lion body with tail arching up & slightly aside for strong 3/4 & front readability
        ctrl = [
            (0.0, head_c[1] + 0.040, head_c[2] - 0.080),
            (0.0, -0.22, 0.31 + z_lift),
            (0.0, -0.03, 0.205 + z_lift),
            (0.01, 0.21, 0.175 + z_lift),
            (0.08, 0.43, 0.275 + z_lift),
            (0.16, 0.54, 0.435 + z_lift),
        ]
        r_b = 0.288
        rads = [
            (0.135, 0.128),
            (r_b * 0.90, r_b * 0.84),
            (r_b, r_b * 0.90),
            (r_b * 0.80, r_b * 0.74),
            (r_b * 0.48, r_b * 0.44),
            (0.082, 0.062),
        ]

    def seal_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.z > 0.28:
            return "snow_sh"
        if nrm.z < -0.26 or (center.y < -0.02 and nrm.y < -0.26):
            return "snow_hi"
        return "snow"

    pts, _ = catmull_tube(
        body,
        ctrl,
        rads,
        segs=18 if is_dewgong else 16,
        samples=5,
        tag_fn=lambda t: "tail" if t > 0.58 else "body",
        cap_start="snow",
        cap_end="snow_sh",
        pal_pos_fn=seal_pal,
        up_hint=Vector((1, 0, 0)),
    )
    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) > 0.58)
    p_seam = tuple(pts[seam_i])
    w_body, w_tail = _radial_seam_weight_fns(pts[seam_i], half_w=0.48, b_a="Body", b_b="Tail")

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((r_b * 0.74 * side, -0.15, 0.19 + z_lift), 0.105, 0.115, 0.088, "snow", segs=10, rings=5)
        body.tag = tag
        if is_dewgong:
            b = Vector((r_b * 0.68 * side, -0.15, 0.19 + z_lift))
            m = Vector(((r_b + 0.24) * side, -0.19, 0.10 + z_lift))
            t = Vector(((r_b + 0.54) * side, 0.04, 0.025 + z_lift))
            curved_blade(body, b, m, t, 0.165, 0.235, 0.048, "snow", "snow_sh", up_hint=Vector((0.0, -0.60, 0.80)))
        else:
            b = Vector((r_b * 0.74 * side, -0.15, 0.19 + z_lift))
            m = Vector(((r_b + 0.18) * side, -0.21, 0.10 + z_lift))
            t = Vector(((r_b + 0.36) * side, -0.10, 0.022 + z_lift))
            curved_blade(body, b, m, t, 0.175, 0.225, 0.052, "snow", "snow_sh", up_hint=Vector((0.0, -0.65, 0.75)))

    body.tag = "tail"
    t_tip = Vector(ctrl[-1])
    body.sphere(t_tip, 0.068, 0.068, 0.058, "snow_sh", segs=8, rings=5)
    if is_dewgong:
        # Wide sweeping multi-lobed ribbon-like tail fluke curling elegantly to read in 3/4 & front views
        for side in (1, -1):
            curved_blade(
                body,
                t_tip,
                t_tip + Vector((0.20 * side + 0.08, 0.04, 0.12)),
                t_tip + Vector((0.40 * side + 0.14, 0.10, 0.20)),
                0.180,
                0.265,
                0.032,
                "snow",
                "snow_sh",
                up_hint=Vector((-0.25, -0.75, 0.60)),
            )
            curved_blade(
                body,
                t_tip,
                t_tip + Vector((0.10 * side + 0.05, 0.08, 0.15)),
                t_tip + Vector((0.18 * side + 0.08, 0.18, 0.26)),
                0.145,
                0.205,
                0.028,
                "snow_sh",
                "snow",
                up_hint=Vector((-0.25, -0.75, 0.60)),
            )
    else:
        # Wide ruffled forked tail fluke curving clearly into 3/4 & front views
        for side in (1, -1):
            curved_blade(
                body,
                t_tip,
                t_tip + Vector((0.16 * side + 0.04, 0.06, 0.12)),
                t_tip + Vector((0.30 * side + 0.06, 0.12, 0.22)),
                0.145,
                0.215,
                0.034,
                "snow",
                "snow_sh",
                up_hint=Vector((-0.15, -0.75, 0.65)),
            )
            curved_blade(
                body,
                t_tip,
                t_tip + Vector((0.08 * side + 0.02, 0.09, 0.13)),
                t_tip + Vector((0.15 * side + 0.04, 0.16, 0.24)),
                0.115,
                0.165,
                0.028,
                "snow_sh",
                "snow",
                up_hint=Vector((-0.15, -0.75, 0.65)),
            )

    bones = [
        ("Root", None, (0.0, 0.04, 0.12 + z_lift), (0.0, -0.10, 0.24 + z_lift)),
        ("Body", "Root", (0.0, -0.10, 0.24 + z_lift), (0.0, head_c[1] + 0.040, head_c[2] - 0.08)),
        ("Head", "Body", (0.0, head_c[1] + 0.040, head_c[2] - 0.08), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", p_seam, t_tip),
        ("Arm.L", "Body", (r_b * 0.74, -0.15, 0.19 + z_lift), (r_b + 0.40, -0.06, 0.025 + z_lift)),
        ("Arm.R", "Body", (-r_b * 0.74, -0.15, 0.19 + z_lift), (-r_b - 0.40, -0.06, 0.025 + z_lift)),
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
# --------------------------------------------------------------------------------------
def build_sludge_v23(spec: dict):
    is_muk = spec["id"] == "mukjoe"
    r = 0.37 if is_muk else 0.235
    fc = (0.0, -0.150 if is_muk else -0.132, 0.56 if is_muk else 0.43)
    fr = (r * 0.88, r * 0.78, r * 0.76)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "main": "#9464b8" if is_muk else "#a474c8",
            "hi": "#c096e0" if is_muk else "#ccaae8",
            "dark": "#563870" if is_muk else "#644282",
        },
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.76, 0.74) if is_muk else (0.80, 0.78),
        flush_tag="body",
        flush_rim="dark",
        flush_rim_width=0.018,
        flush_protrude=0.018,
    )
    body.tag = "body"
    segs = 24
    ph = 0.0  # keep strictly left-right symmetric ripples on front torso!

    def wave(th, k=1.0):
        return 0.50 * math.cos(2 * th) + 0.32 * math.cos(4 * th) + 0.20 * math.cos(6 * th + ph * k)

    def wring(z, cy, rx, ry, amp, k=1.0, front_damp=1.0, dz=0.0):
        pts = []
        for i in range(segs):
            th = -math.pi / 2 + 2.0 * math.pi * i / segs
            fd = 1.0 - (1.0 - front_damp) * max(0.0, -math.sin(th)) ** 2
            w = 1.0 + amp * fd * wave(th, k)
            pts.append(Vector((math.cos(th) * rx * w, cy + math.sin(th) * ry * w, max(0.0, z + dz * math.cos(4 * th)))))
        return pts

    with mat_slot(body, "gloss"):
        pud = [
            wring(0.0, 0.04, r * 2.65, r * 2.45, 0.22, 0.4),
            wring(0.032, 0.04, r * 2.60, r * 2.40, 0.20, 0.5),
            wring(0.080, 0.035, r * 2.15, r * 1.98, 0.16, 0.7),
        ]
        body.loft(pud, lambda k, _i: "dark" if k == 0 else "main", cap_start="dark", cap_end="main")

        # Oozing horizontal wave-fold body rings (symmetric colors for torso-color-symmetry!)
        body_rings = []
        keys = [
            (0.05, 0.035, r * 2.08, r * 1.88, 0.18, 0.8, 0.8, 0.015),
            (0.15, 0.025, r * 1.80, r * 1.58, 0.14, 1.0, 0.6, 0.016),
            (0.24, 0.015, r * 1.52, r * 1.32, 0.10, 1.2, 0.4, 0.008),
            (0.32, 0.010, r * 1.44, r * 1.24, 0.08, 1.3, 0.3, 0.0),
            (fc[2] - fr[2] * 0.34, fc[1] + 0.075, fr[0] * 1.28, fr[1] * 1.02, 0.04, 1.4, 0.0, 0.0),
            (fc[2] + fr[2] * 0.32, fc[1] + 0.085, fr[0] * 1.30, fr[1] * 1.02, 0.04, 1.6, 0.0, 0.0),
            (fc[2] + fr[2] * 0.78, fc[1] + 0.105, fr[0] * 1.12, fr[1] * 1.08, 0.05, 1.8, 0.0, 0.0),
            (fc[2] + fr[2] * 1.12, fc[1] + 0.175, fr[0] * 0.82, fr[1] * 0.88, 0.05, 2.0, 0.0, 0.0),
            (fc[2] + fr[2] * 1.28, fc[1] + 0.235, fr[0] * 0.42, fr[1] * 0.48, 0.04, 2.2, 0.0, 0.0),
        ]
        for z, cy, rx, ry, amp, k, fd, dz in keys:
            body_rings.append(wring(z, cy, rx, ry, amp, k, front_damp=fd, dz=dz))
        body.loft(body_rings, lambda k, _i: "dark" if k in (1, 3) else ("hi" if k == 2 else "main"), cap_start="main", cap_end="main")

        # Symmetric dripping ooze skirt lobes below Joe's face window
        for side in (1, -1):
            for ang_deg, sz_mul, pk in ((28, 0.62, "hi"), (68, 0.56, "main"), (110, 0.60, "main"), (148, 0.58, "hi")):
                th = -math.pi / 2 + math.radians(ang_deg) * side
                rr = r * 1.68
                lx, ly = math.cos(th) * rr, 0.02 + math.sin(th) * rr * 0.92
                lz = 0.105
                sz = r * sz_mul
                body.sphere((lx, ly, lz), sz, sz * 0.95, 0.088 if is_muk else 0.072, pk, segs=9, rings=5)
                body.cone(
                    (lx * 1.03, ly * 1.02, lz - 0.01),
                    (lx * 1.04, ly * 1.03, 0.012),
                    (sz * 0.34, sz * 0.30),
                    "dark",
                    segs=6,
                    r_tip=0.010,
                )

        # Symmetric slumped shoulders & dorsal back lump
        for side in (1, -1):
            body.sphere((side * (fr[0] * 1.28 + 0.02), fc[1] + 0.10, fc[2] - 0.02), r * 0.60, r * 0.58, r * 0.50, "main", segs=10, rings=6)
            body.sphere((side * (fr[0] * 1.40 + 0.05), fc[1] + 0.13, fc[2] - 0.16), r * 0.52, r * 0.50, r * 0.42, "dark", segs=9, rings=5)
        body.sphere((0.0, fc[1] + r * 1.45, fc[2] + fr[2] * 0.15), r * 0.80, r * 0.68, r * 0.58, "hi", segs=10, rings=6)
        body.sphere((0.0, fc[1] + r * 1.15, fc[2] + fr[2] * 0.92), r * 0.50, r * 0.46, r * 0.36, "main", segs=10, rings=5)

        # Forward-reaching dripping sludge arms with chunky 3-fingered hands
        arm_r = 0.148 if is_muk else 0.106
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            sh = (side * (fr[0] * 1.18), fc[1] + 0.06, fc[2] - 0.02)
            el = (side * (fr[0] * 1.52 + 0.12), fc[1] - 0.15, fc[2] - 0.05)
            wr = (side * (fr[0] * 1.58 + 0.22), fc[1] - (0.45 if is_muk else 0.31), fc[2] - (0.14 if is_muk else 0.10))
            catmull_tube(
                body,
                [sh, el, wr],
                [(arm_r * 1.25, arm_r * 1.12), (arm_r * 1.08, arm_r * 0.96), (arm_r * 0.98, arm_r * 0.84)],
                segs=10,
                samples=3,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
            body.sphere(el, arm_r * 1.14, arm_r * 1.06, arm_r * 1.00, "hi", segs=9, rings=5)
            body.sphere((wr[0], wr[1] - arm_r * 0.42, wr[2] - 0.005), arm_r * 1.12, arm_r * 1.06, arm_r * 0.78, "main", segs=9, rings=5)
            for f_i, f_off in enumerate((-1.0, 0.0, 1.0)):
                fx = wr[0] + f_off * arm_r * 0.68
                fy = wr[1] - arm_r * (1.36 + 0.22 * (1.0 - abs(f_off)))
                body.sphere((fx, fy, wr[2] - 0.015), arm_r * 0.35, arm_r * 0.56, arm_r * 0.35, "dark" if f_i == 1 else "main", segs=7, rings=4)
            body.cone((el[0], el[1] - 0.01, el[2] - arm_r * 0.55), (el[0], el[1] - 0.02, 0.04), (arm_r * 0.54, arm_r * 0.46), "dark", segs=6, r_tip=0.012)
            body.cone((wr[0], wr[1] - 0.02, wr[2] - arm_r * 0.45), (wr[0], wr[1] - 0.03, 0.015), (arm_r * 0.42, arm_r * 0.36), "main", segs=6, r_tip=0.010)

    arm_reach = 0.32 if is_muk else 0.22
    bones = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, 0.20)),
        ("Body", "Root", (0.0, 0.0, 0.20), (0.0, fc[1], fc[2] + 0.16)),
        ("Head", "Body", (0.0, fc[1], fc[2]), (0.0, fc[1], fc[2] + fr[2])),
        ("Tail", "Body", (0.0, r * 0.85, 0.14), (0.0, r * 1.45, 0.16)),
        ("Arm.L", "Body", (fr[0] * 1.22, fc[1] + 0.06, fc[2] - 0.02), (fr[0] * 1.30 + 0.20, fc[1] - arm_reach, 0.10)),
        ("Arm.R", "Body", (-fr[0] * 1.22, fc[1] + 0.06, fc[2] - 0.02), (-fr[0] * 1.30 - 0.20, fc[1] - arm_reach, 0.10)),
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
    head_c = (0.0, -0.09, 1.04 if is_hypno else 0.84)
    head_r = (0.175, 0.165, 0.148) if is_hypno else (0.184, 0.174, 0.152)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={"silver": "#e2e8f0", "fur_ruff": "#f8fafc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    hip_z = 0.38 if is_hypno else 0.27
    top_z = 0.86 if is_hypno else 0.71
    r_b = 0.270 if is_hypno else 0.345
    pend_top_tup = (r_b + 0.18, -0.40, top_z + 0.02)
    if is_hypno:
        _register_fx("orb", "Arm.L", pend_top_tup, (pend_top_tup[0], pend_top_tup[1], pend_top_tup[2] - 0.38))

    body.tag = "head"
    if is_hypno:
        # Large pointed cat-like yellow ears rooted deeply into skull
        for side in (1, -1):
            body.cone(
                (0.118 * side, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.56),
                (0.280 * side, head_c[1] + 0.07, head_c[2] + head_r[2] * 0.56 + 0.29),
                (0.088, 0.056),
                "main",
                segs=8,
            )
            body.cone(
                (0.130 * side, head_c[1] - 0.015, head_c[2] + head_r[2] * 0.58),
                (0.245 * side, head_c[1] + 0.03, head_c[2] + head_r[2] * 0.58 + 0.22),
                (0.052, 0.024),
                "dark",
                segs=6,
            )
        # Long expressive curved tapir nose cleanly below Joe's chin (zero face clip)
        trunk_pts = [
            (0.0, head_c[1] - head_r[1] * 0.58, head_c[2] - head_r[2] * 0.76),
            (0.0, head_c[1] - head_r[1] * 1.18, head_c[2] - head_r[2] * 0.84),
            (0.0, head_c[1] - head_r[1] * 1.72, head_c[2] - head_r[2] * 1.12),
            (0.0, head_c[1] - head_r[1] * 1.88, head_c[2] - head_r[2] * 1.48),
        ]
        catmull_tube(
            body,
            trunk_pts,
            [(0.056, 0.048), (0.048, 0.042), (0.036, 0.032), (0.024, 0.022)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
    else:
        # Larger rounded dark-lined tapir ears deeply rooted in skull
        for side in (1, -1):
            ear_c = (0.155 * side, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.64)
            body.sphere(ear_c, 0.082, 0.054, 0.086, "main", segs=10, rings=6)
            body.sphere((0.152 * side, head_c[1] - 0.014, head_c[2] + head_r[2] * 0.62), 0.056, 0.034, 0.060, "dark", segs=8, rings=5)
        # Clearly readable curved droopy yellow tapir trunk hanging gracefully below Joe's chin
        t_pts = [
            (0.0, head_c[1] - head_r[1] * 0.60, head_c[2] - head_r[2] * 0.78),
            (0.0, head_c[1] - head_r[1] * 1.32, head_c[2] - head_r[2] * 0.86),
            (0.0, head_c[1] - head_r[1] * 1.92, head_c[2] - head_r[2] * 1.18),
            (0.0, head_c[1] - head_r[1] * 1.88, head_c[2] - head_r[2] * 1.66),
        ]
        catmull_tube(
            body,
            t_pts,
            [(0.076, 0.062), (0.074, 0.062), (0.064, 0.056), (0.054, 0.048)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    body.tag = "body"
    segs = 20
    if is_hypno:
        # Broader, athletic golden-yellow tapir torso (no skinny stick-figure)
        t_sec = core.Sec(
            [
                (hip_z - 0.04, 0.02, r_b * 0.82, r_b * 0.78, r_b * 0.80),
                (hip_z + 0.14, 0.01, r_b * 0.90, r_b * 0.84, r_b * 0.88),
                (hip_z + 0.28, -0.01, r_b * 1.08, r_b * 0.92, r_b * 0.96),
                (hip_z + 0.39, -0.03, r_b * 1.02, r_b * 0.86, r_b * 0.90),
                (top_z, -0.06, 0.160, 0.142, 0.148),
            ],
            pf=0.92,
            pb=1.0,
        )
    else:
        # Plump standing yellow-and-brown tapir
        t_sec = core.Sec(
            [
                (hip_z - 0.05, 0.04, r_b * 0.78, r_b * 0.76, r_b * 0.78),
                (hip_z + 0.04, 0.03, r_b * 1.06, r_b * 1.02, r_b * 1.06),
                (hip_z + 0.16, 0.01, r_b * 1.16, r_b * 1.10, r_b * 1.14),
                (hip_z + 0.27, -0.01, r_b * 1.04, r_b * 0.98, r_b * 1.02),
                (hip_z + 0.37, -0.03, r_b * 0.84, r_b * 0.80, r_b * 0.84),
                (top_z, -0.07, 0.155, 0.142, 0.148),
            ],
            pf=0.92,
            pb=1.0,
        )
    rings = [t_sec.ring(z, segs) for z in t_sec.z]
    if not is_hypno:
        # Crisp strictly symmetric wavy yellow-to-brown waist transition (cos(4*theta) stays bilateral)
        for i, v in enumerate(rings[2]):
            th = -math.pi / 2 + 2.0 * math.pi * i / segs
            v.z += 0.048 * math.cos(4.0 * th)
        for i, v in enumerate(rings[3]):
            th = -math.pi / 2 + 2.0 * math.pi * i / segs
            v.z += 0.030 * math.cos(4.0 * th)
    body.loft(rings, lambda k, _i: ("dark" if (not is_hypno and k <= 2) else "main"), cap_start="dark" if not is_hypno else "main", cap_end="main")
    neck_bridge(body, (0.0, -0.05, top_z - 0.02), 0.132, 0.115, head_c, (1, 1, 1), "main", head_r=head_r)

    if is_hypno:
        # HUGE plush sculpted fluffy snow-white fur neck collar/ruff (two overlapping tiers of soft fur puffs)
        collar_c = Vector((0.0, -0.045, top_z - 0.025))
        body.rounded_belt_or_collar(collar_c, 0.215, 0.195, 0.095, "fur_ruff", "hi", segs=16)
        for tier_i, (n_puffs, rx, ry, dz, pr, pz) in enumerate((
            (14, 0.235, 0.205, 0.015, 0.092, 0.072),
            (12, 0.205, 0.180, -0.048, 0.084, 0.068),
        )):
            for i in range(n_puffs):
                ang = 2.0 * math.pi * (i + 0.5 * tier_i) / n_puffs
                px = rx * math.cos(ang)
                py = collar_c.y + ry * math.sin(ang)
                body.sphere((px, py, collar_c.z + dz), pr, pr * 0.94, pz, "fur_ruff", segs=8, rings=5)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((r_b * 0.80 * side, -0.02, top_z - 0.095), 0.092, 0.088, 0.088, "main", segs=10, rings=5)
        body.tag = tag
        sh = Vector((r_b * 0.78 * side, -0.02, top_z - 0.095))
        if is_hypno:
            el = Vector(((r_b + 0.16) * side, -0.14, top_z - 0.10))
            wr = Vector(((r_b + 0.18 if side == 1 else r_b + 0.15) * side, -0.40 if side == 1 else -0.26, top_z + 0.02 if side == 1 else top_z + 0.10))
        else:
            el = Vector(((r_b + 0.09) * side, -0.16, top_z - 0.06 if side == 1 else top_z + 0.02))
            wr = Vector(((r_b + 0.13) * side, -0.34 if side == 1 else -0.26, top_z + 0.05 if side == 1 else top_z + 0.19))
        body.sphere(sh, 0.078 if is_hypno else 0.082, 0.074 if is_hypno else 0.078, 0.074 if is_hypno else 0.078, "main", segs=10, rings=5)
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.072, 0.068) if is_hypno else (0.078, 0.072), (0.060, 0.058) if is_hypno else (0.066, 0.062), (0.050, 0.048) if is_hypno else (0.052, 0.050)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sculpted_claw_hand(wr, Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.054, "main", "main", fingers=3)

    if is_hypno:
        body.tag = "fx_a"
        with mat_slot(body, "metal"):
            pend_top = Vector(pend_top_tup)
            # Solidly anchor cord clasp into left hand
            body.sphere(pend_top, 0.022, 0.022, 0.022, "silver", segs=8, rings=4)
            pend_ring = pend_top + Vector((0.020, -0.020, -0.34))
            body.limb([(pend_top, 0.014, 0.014), (pend_ring + Vector((0, 0, 0.120)), 0.014, 0.014)], "silver", segs=8)
            r_out = 0.125
            r_in = 0.072
            fwd_n = Vector((0.36, -0.93, 0.0)).normalized()
            side_n = Vector((0.93, 0.36, 0.0)).normalized()
            up_n = Vector((0.0, 0.0, 1.0))
            t_ring = []
            for th_i in range(6):
                a_t = 2.0 * math.pi * th_i / 6.0
                r_mid = 0.5 * (r_out + r_in)
                dr = 0.5 * (r_out - r_in)
                dz = 0.024
                t_ring.append((r_mid + dr * math.cos(a_t), dz * math.sin(a_t)))
            ring_verts = []
            for seg_i in range(18):
                phi = 2.0 * math.pi * seg_i / 18.0
                rad_dir = side_n * math.cos(phi) + up_n * math.sin(phi)
                ring_verts.append([pend_ring + rad_dir * rr + fwd_n * yy for rr, yy in t_ring])
            vr_p = [[body.vert(p) for p in r] for r in ring_verts]
            for seg_i in range(18):
                seg_j = (seg_i + 1) % 18
                for k_i in range(6):
                    k_j = (k_i + 1) % 6
                    body.face((vr_p[seg_i][k_i], vr_p[seg_j][k_i], vr_p[seg_j][k_j], vr_p[seg_i][k_j]), "silver")

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        leg_col = "main" if is_hypno else "dark"
        biped_leg(
            body,
            side,
            tag,
            0.195 if is_hypno else 0.185,
            hip_z,
            0.095 if is_hypno else 0.088,
            0.068 if is_hypno else 0.066,
            leg_col,
            leg_col,
            claw_count=3 if is_hypno else 2,
            pal_claw="main" if not is_hypno else "hi",
            foot_size=(0.145, 0.195, 0.064) if is_hypno else (0.140, 0.185, 0.064),
        )

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, hip_z + 0.04), (0.0, 0.34, hip_z + 0.08)),
        ("Arm.L", "Body", (r_b * 0.78, -0.02, top_z - 0.095), (r_b + 0.18, -0.38, top_z + 0.02)),
        ("Arm.R", "Body", (-r_b * 0.78, -0.02, top_z - 0.095), (-r_b - 0.14, -0.24, top_z + 0.08)),
        ("Leg.L", "Root", (0.195 if is_hypno else 0.185, 0.0, hip_z), (0.195 if is_hypno else 0.185, -0.04, 0.02)),
        ("Leg.R", "Root", (-(0.195 if is_hypno else 0.185), 0.0, hip_z), (-(0.195 if is_hypno else 0.185), -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 15 & 16. krabbyjoe (#098) & kinglerjoe (#099)
# Thicker armored crab legs, two-tone carapace, huge asymmetric crowned pincer on Kingler
# --------------------------------------------------------------------------------------
def build_crab_v23(spec: dict):
    is_kingler = spec["id"] == "kinglerjoe"
    rx = 0.39 if is_kingler else 0.34
    ry = 0.30 if is_kingler else 0.26
    rz = 0.280 if is_kingler else 0.240
    cz = 0.37 if is_kingler else 0.32
    flush_c = (0.0, -0.012, cz + rz * 0.05)
    flush_r = (rx * 0.90, ry * 0.98, rz * 0.90)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={"shell": "#e86c36"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.72, 0.72),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    body.tag = "body"
    with mat_slot(body, "gloss"):
        crab_sec = core.Sec(
            [
                (cz - rz * 0.94, 0.010, rx * 0.68, ry * 0.68, ry * 0.74),
                (cz - rz * 0.56, 0.006, rx * 0.94, ry * 0.88, ry * 0.96),
                (cz - rz * 0.14, 0.004, rx * 1.05, ry * 0.96, ry * 1.06),
                (cz + rz * 0.24, 0.006, rx * 0.99, ry * 0.92, ry * 1.02),
                (cz + rz * 0.62, 0.012, rx * 0.78, ry * 0.72, ry * 0.80),
                (cz + rz * 0.88, 0.018, rx * 0.45, ry * 0.42, ry * 0.48),
                (cz + rz * 1.02, 0.022, rx * 0.17, ry * 0.16, ry * 0.20),
            ],
            pf=0.92,
            pb=1.0,
        )
        body.loft([crab_sec.ring(z, 16) for z in crab_sec.z], lambda k, _i: "hi" if k <= 2 else "main", cap_start="hi", cap_end="main")
        for tx in (-rx * 0.54, -rx * 0.36, rx * 0.36, rx * 0.54):
            body.cone((tx, -ry * 0.80, cz - rz * 0.64), (tx, -ry * 0.84, cz - rz * 0.43), 0.026, "hi", segs=5)
        for side in (1, -1):
            body.cone((rx * 0.86 * side, 0.0, cz + 0.03), ((rx + 0.12) * side, 0.04, cz + 0.11), 0.052, "main", segs=6)
            body.cone((rx * 0.74 * side, 0.10, cz + 0.07), ((rx + 0.08) * side, 0.16, cz + 0.15), 0.044, "main", segs=6)
        if is_kingler:
            for ang_deg, h_sp, rad_sp in ((-38, 0.20, 0.050), (-14, 0.27, 0.056), (14, 0.27, 0.056), (38, 0.20, 0.050)):
                a = math.radians(ang_deg)
                body.cone(
                    (math.sin(a) * 0.16, -0.02, cz + rz * 0.68),
                    (math.sin(a) * 0.27, 0.03, cz + rz * 0.68 + h_sp),
                    rad_sp,
                    "main",
                    segs=6,
                )

    # Thicker armored crab legs with cream joint rings
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        for y_off, tip_y in ((-0.10, -0.16), (0.11, 0.17)):
            body.tag = "body"
            sock = (rx * 0.78 * side, y_off, cz - 0.06)
            body.sphere(sock, 0.080, 0.080, 0.074, "hi", segs=8, rings=5)
            body.tag = tag
            p0 = (rx * 0.80 * side, y_off, cz - 0.06)
            p1 = ((rx + 0.15) * side, y_off + tip_y * 0.35, cz + 0.08)
            p2 = ((rx + 0.25) * side, y_off + tip_y * 0.72, cz * 0.48)
            p3 = ((rx + 0.29) * side, y_off + tip_y, 0.016)
            body.limb(
                [(p0, 0.072, 0.072), (p1, 0.062, 0.062), (p2, 0.048, 0.048), (p3, 0.025, 0.022)],
                "main",
                segs=8,
                cap_start="main",
                cap_end="dark",
            )
            body.sphere(p1, 0.066, 0.066, 0.066, "hi", segs=8, rings=5)
            body.sphere(p2, 0.052, 0.052, 0.052, "hi", segs=8, rings=5)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((rx * 0.78 * side, -0.02, cz + 0.03))
        body.sphere(sh, 0.078, 0.078, 0.072, "main", segs=8, rings=5)

        body.tag = tag
        is_crusher = is_kingler and side == -1
        sc = 2.48 if is_crusher else (0.94 if is_kingler else 1.26)
        el = Vector(((rx + 0.19) * side, -0.08, cz + 0.15))
        wr = Vector(((rx + 0.25) * side, -0.18, cz + 0.26 * min(1.50, sc)))
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.060, 0.060), (0.056, 0.056), (0.056 * sc, 0.054 * sc)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        with mat_slot(body, "gloss"):
            palm_c = wr + Vector((0.0, -0.04, 0.070 * sc))
            body.sphere(palm_c, 0.096 * sc, 0.088 * sc, 0.112 * sc, "main", segs=10, rings=6)
            if is_crusher:
                for kz in (-0.10, 0.01, 0.11):
                    body.cone(palm_c + Vector((-0.074 * sc, 0.02, kz)), palm_c + Vector((-0.145 * sc, 0.04, kz + 0.050)), 0.050, "main", segs=6)
            for j_s, j_len in ((1, 0.185 * sc), (-1, 0.145 * sc)):
                jb = wr + Vector((0.032 * j_s * side, -0.06, 0.108 * sc))
                jm = jb + Vector((0.054 * j_s * side, -0.078, j_len * 0.55))
                jt = jb + Vector((-0.024 * j_s * side, -0.112, j_len))
                curved_blade(body, jb, jm, jt, 0.070 * sc, 0.080 * sc, 0.050 * sc, "main", "hi", up_hint=Vector((0, -1, 0)))

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, cz)),
        ("Body", "Root", (0.0, 0.0, cz), (0.0, -0.02, cz + 0.14)),
        ("Head", "Body", (0.0, -0.04, cz), (0.0, -0.10, cz + 0.14)),
        ("Tail", "Body", (0.0, 0.16, cz), (0.0, 0.34, cz)),
        ("Arm.L", "Body", (rx * 0.78, -0.02, cz + 0.03), (rx + 0.26, -0.20, cz + 0.34)),
        ("Arm.R", "Body", (-rx * 0.78, -0.02, cz + 0.03), (-rx - 0.26, -0.20, cz + (0.46 if is_kingler else 0.34))),
        ("Leg.L", "Root", (rx * 0.80, 0.0, cz - 0.06), (rx + 0.27, 0.0, 0.02)),
        ("Leg.R", "Root", (-rx * 0.80, 0.0, cz - 0.06), (-rx - 0.27, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="crab", face_target=flush_c)


# --------------------------------------------------------------------------------------
# 17 & 18. voltorbjoe (#100) & electrodejoe (#101)
# Crisp machined Pokeball equatorial seam + subtle symmetric brow contour above Joe's eyes
# --------------------------------------------------------------------------------------
def build_voltorb_family_v23(spec: dict):
    is_elec = spec["id"] == "electrodejoe"
    r = 0.355 if is_elec else 0.310
    c = (0.0, 0.0, 0.48)
    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "seam_dk": "#232833",
            "seam_rim": "#8e9bb0",
            "spark_gold": "#facc15",
            "shell_red": "#e2363e",
            "shell_wht": "#f4f6fa",
        },
        face_mode="flush",
        flush_c=c,
        flush_r=(r, r, r),
        flush_scale=(0.76, 0.76),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.015,
    )
    body.tag = "body"
    # Rich jewel-like 26-seg x 16-ring flat-shaded pure Pokeball sphere (~1,650-1,800 tris, 100% Gen-1 faithful!)
    segs = 26
    top_p, bot_p = ("shell_wht", "shell_red") if is_elec else ("shell_red", "shell_wht")

    def _lat_rings(lats):
        out = []
        for phi, rm in lats:
            cp, sp = math.cos(phi), math.sin(phi)
            r_xy = max(0.014, r * cp * rm)
            out.append([Vector((r_xy * math.cos(2 * math.pi * i / segs), r_xy * math.sin(2 * math.pi * i / segs), c[2] + r * sp)) for i in range(segs)])
        return out

    bot_rings = _lat_rings([
        (-math.pi * 0.475, 1.0),
        (-math.pi * 0.42, 1.0),
        (-math.pi * 0.35, 1.0),
        (-math.pi * 0.27, 1.0),
        (-math.pi * 0.19, 1.0),
        (-math.pi * 0.11, 1.0),
        (-math.pi * 0.055, 1.0),
        (-math.pi * 0.028, 0.994),
    ])
    top_rings = _lat_rings([
        (math.pi * 0.028, 0.994),
        (math.pi * 0.055, 1.0),
        (math.pi * 0.11, 1.0),
        (math.pi * 0.19, 1.0),
        (math.pi * 0.27, 1.0),
        (math.pi * 0.35, 1.0),
        (math.pi * 0.42, 1.0),
        (math.pi * 0.475, 1.0),
    ])
    with mat_slot(body, "gloss"):
        body.loft(bot_rings, bot_p, cap_start=bot_p, cap_end=None)
        body.loft(top_rings, top_p, cap_start=None, cap_end=top_p)

    # Multi-step machined metallic equatorial Pokeball seam channel with beveled silver rim lips
    seam_rings = _lat_rings([
        (-math.pi * 0.034, 1.006),
        (-math.pi * 0.024, 0.985),
        (-math.pi * 0.016, 0.946),
        (math.pi * 0.016, 0.946),
        (math.pi * 0.024, 0.985),
        (math.pi * 0.034, 1.006),
    ])
    with mat_slot(body, "metal"):
        body.loft(seam_rings, lambda k, _i: "seam_rim" if k in (0, 4) else "seam_dk", closed=True)

        # Subtle flush rear Pokeball hinge cap seated cleanly along equatorial band
        a = math.radians(180)
        sx, sy = math.sin(a) * r * 0.96, -math.cos(a) * r * 0.96
        nrm = Vector((math.sin(a), -math.cos(a), 0.0))
        u, v = core.ortho_frame(nrm, Vector((0.0, 0.0, 1.0)))
        hub_r = 0.068
        hub_rings = [
            core.axis_ring(Vector((sx, sy, c[2])) - nrm * 0.010, u, v, hub_r * 1.08, hub_r * 1.08, 12),
            core.axis_ring(Vector((sx, sy, c[2])) + nrm * 0.014, u, v, hub_r, hub_r, 12),
            core.axis_ring(Vector((sx, sy, c[2])) + nrm * 0.024, u, v, hub_r * 0.68, hub_r * 0.68, 12),
        ]
        body.loft(hub_rings, lambda k, _i: "seam_rim" if k == 1 else "seam_dk", closed=True, cap_start="seam_dk", cap_end="seam_rim")

    # Tight contour-hugging sculpted brow ridges cleanly above Joe's face window (fierce V on Voltorb, smug arches on Electrode)
    for side in (1, -1):
        if is_elec:
            brow_pts = [
                Vector((0.038 * side, -r * 0.87, c[2] + r * 0.45)),
                Vector((0.095 * side, -r * 0.82, c[2] + r * 0.51)),
                Vector((0.150 * side, -r * 0.76, c[2] + r * 0.47)),
            ]
            brow_rads = [(0.012, 0.011), (0.015, 0.012), (0.011, 0.010)]
        else:
            brow_pts = [
                Vector((0.030 * side, -r * 0.89, c[2] + r * 0.42)),
                Vector((0.092 * side, -r * 0.83, c[2] + r * 0.47)),
                Vector((0.155 * side, -r * 0.74, c[2] + r * 0.53)),
            ]
            brow_rads = [(0.013, 0.011), (0.016, 0.013), (0.012, 0.010)]
        with mat_slot(body, "matte"):
            catmull_tube(body, brow_pts, brow_rads, segs=8, samples=2, pal_fn="seam_dk", cap_start="seam_dk", cap_end="seam_dk")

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
    eggs = [
        ("body", (0.00, -0.145, 0.172), (0.142, 0.136, 0.176), True, False),
        ("arm_l", (0.228, -0.095, 0.185), (0.136, 0.132, 0.168), True, False),
        ("arm_r", (-0.220, -0.100, 0.202), (0.140, 0.136, 0.176), True, True),
        ("leg_l", (0.165, 0.120, 0.275), (0.134, 0.130, 0.165), True, False),
        ("leg_r", (-0.165, 0.120, 0.268), (0.134, 0.130, 0.165), True, False),
        ("tail", (0.00, 0.100, 0.308), (0.138, 0.134, 0.172), True, False),
    ]
    _, c0, r0, _, _ = eggs[0]
    extra_f = []
    for tag, ctr, rads, has_f, is_crk in eggs[1:]:
        if not has_f:
            continue
        if is_crk:
            extra_f.append((tag, (ctr[0], ctr[1], ctr[2] - rads[2] * 0.16), (rads[0], rads[1], rads[2] * 0.78), (0.72, 0.66), None, 0.010))
        else:
            extra_f.append((tag, ctr, rads, (0.76, 0.74), None, 0.010))

    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={"yolk": "#facc15"},
        face_mode="flush",
        flush_c=c0,
        flush_r=r0,
        flush_scale=(0.76, 0.74),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.010,
        extra_flush_heads=extra_f,
    )
    with mat_slot(body, "gloss"):
        for tag, ctr, (rx, ry, rz), _hf, is_crk in eggs:
            body.tag = tag
            if not is_crk:
                body.sphere(ctr, rx, ry, rz, "main", segs=14, rings=8)
            else:
                cz_b = ctr[2] - rz * 0.16
                crk_sec = core.Sec(
                    [
                        (ctr[2] - rz, ctr[1], rx * 0.25, ry * 0.25, ry * 0.25),
                        (ctr[2] - rz * 0.55, ctr[1], rx * 0.88, ry * 0.88, ry * 0.88),
                        (cz_b, ctr[1], rx, ry, ry),
                        (ctr[2] + rz * 0.38, ctr[1], rx * 0.88, ry * 0.88, ry * 0.88),
                    ],
                    pf=0.96,
                    pb=1.0,
                )
                rings = [crk_sec.ring(z, 12) for z in crk_sec.z]
                for ring in rings:
                    for v in ring:
                        v.x += ctr[0]
                for i, v in enumerate(rings[-1]):
                    v.z += 0.038 if (i % 2 == 0) else -0.018
                body.loft(rings, "main", cap_start="main", cap_end="dark")
                body.sphere((ctr[0], ctr[1], ctr[2] + rz * 0.30), rx * 0.68, ry * 0.68, rz * 0.30, "yolk", segs=12, rings=6)

    e_map = {t: c for t, c, _, _, _ in eggs}
    bones = [
        ("Root", None, (0.0, 0.02, 0.04), (0.0, 0.02, 0.14)),
        ("Body", "Root", (e_map["body"][0], e_map["body"][1], 0.04), (e_map["body"][0], e_map["body"][1], 0.32)),
        ("Head", "Body", (e_map["body"][0], e_map["body"][1], 0.20), (e_map["body"][0], e_map["body"][1], 0.38)),
        ("Tail", "Root", (e_map["tail"][0], e_map["tail"][1], 0.16), (e_map["tail"][0], e_map["tail"][1], 0.44)),
        ("Arm.L", "Root", (e_map["arm_l"][0], e_map["arm_l"][1], 0.04), (e_map["arm_l"][0], e_map["arm_l"][1], 0.30)),
        ("Arm.R", "Root", (e_map["arm_r"][0], e_map["arm_r"][1], 0.04), (e_map["arm_r"][0], e_map["arm_r"][1], 0.30)),
        ("Leg.L", "Root", (e_map["leg_l"][0], e_map["leg_l"][1], 0.12), (e_map["leg_l"][0], e_map["leg_l"][1], 0.38)),
        ("Leg.R", "Root", (e_map["leg_r"][0], e_map["leg_r"][1], 0.12), (e_map["leg_r"][0], e_map["leg_r"][1], 0.38)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=(0.0, -0.02, 0.24))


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
    """Dedicated crisp-faceted Gen-1 Doduo (#084): plump brown kiwi body, twin curved cream-tan necks, two round heads & beaks."""
    hip_z, body_cz, body_r = 0.50, 0.72, 0.305
    head_c = (0.215, -0.10, 1.36)
    head_r = (0.162, 0.152, 0.146)
    head2_c = (-0.215, -0.15, 1.27)
    extras = [("arm_l", head2_c, head_r, "main", None, (0.86, 0.82))]

    col, mat_pal, body, _pal = setup_late_creature(
        spec,
        pal_extra={
            "claw": "#e2e8f0",
            "neck_tan": "#e2c8a4",
            "plumage_dk": "#7b4c28",
            "tail_tan": "#e6cfb0",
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

    # Twin crisp round brown heads with sleek cheek framing & sharp yellow beaks strictly below Joe's chin
    head_list = [("head", head_c, head_r)] + [(t, ec, er) for t, ec, er, _, _, _ in extras]
    for h_tag, hc, hr in head_list:
        body.tag = h_tag
        with mat_slot(body, "matte"):
            # Sleek feathered lower-cheek tufts framing neck transition cleanly behind face
            for c_side in (1, -1):
                body.sphere(
                    (hc[0] + hr[0] * 0.62 * c_side, hc[1] + hr[1] * 0.22, hc[2] - hr[2] * 0.38),
                    0.048,
                    0.056,
                    0.042,
                    "main",
                    segs=6,
                    rings=4,
                )
            body.sphere((hc[0], hc[1] + 0.015, hc[2] - hr[2] * 0.64), 0.078, 0.074, 0.058, "plumage_dk", segs=8, rings=4)
        with mat_slot(body, "gloss"):
            sculpt_beak_ridge(body, hc, hr, 0.175, 0.068, "horn", drop_z=0.024, pal_under="hi")
            sculpt_beak_ridge(body, (hc[0], hc[1] + 0.012, hc[2] - 0.022), hr, 0.128, 0.048, "hi", drop_z=0.028, pal_under="horn")

    # Plump crisp-faceted warm-brown fuzzy kiwi/ostrich body (no wings, strict L/R color symmetry)
    body.tag = "body"
    segs_b = 16
    kiwi_sec = core.Sec(
        [
            (body_cz - body_r * 0.92, 0.04, body_r * 0.56, body_r * 0.58, body_r * 0.64),
            (body_cz - body_r * 0.66, 0.02, body_r * 0.92, body_r * 0.94, body_r * 1.00),
            (body_cz - body_r * 0.32, 0.01, body_r * 1.10, body_r * 1.08, body_r * 1.14),
            (body_cz + body_r * 0.04, -0.01, body_r * 1.14, body_r * 1.12, body_r * 1.18),
            (body_cz + body_r * 0.42, -0.03, body_r * 0.98, body_r * 0.96, body_r * 1.02),
            (body_cz + body_r * 0.74, -0.04, body_r * 0.68, body_r * 0.68, body_r * 0.72),
            (body_cz + body_r * 0.95, -0.05, body_r * 0.32, body_r * 0.32, body_r * 0.34),
        ],
        pf=0.94,
        pb=1.0,
    )
    kiwi_rings = [kiwi_sec.ring(z, segs_b) for z in kiwi_sec.z]
    for i, v in enumerate(kiwi_rings[1]):
        v.z -= 0.014 * (1.0 if i % 2 == 0 else -1.0)
    with mat_slot(body, "matte"):
        body.loft(
            kiwi_rings,
            lambda k, _i: "plumage_dk" if k == 0 else "main",
            cap_start="plumage_dk",
            cap_end="main",
        )

    # Small neat brown/tan kiwi tail tuft at rear
    body.tag = "tail"
    with mat_slot(body, "matte"):
        for ang, tilt_z, p_top in ((-0.36, 0.18, "main"), (0.0, 0.26, "tail_tan"), (0.36, 0.18, "main")):
            p0 = (math.sin(ang) * 0.05, 0.22, body_cz + 0.02)
            p1 = (math.sin(ang) * 0.17, 0.42, body_cz + tilt_z * 0.55)
            p2 = (math.sin(ang) * 0.26, 0.58, body_cz + tilt_z)
            curved_blade(body, p0, p1, p2, 0.105, 0.145, 0.032, p_top, "plumage_dk", up_hint=Vector((0.0, 0.5, 0.85)))

    # Twin gracefully curved long cream-tan necks rising from twin brown neck sockets on front-top of torso
    neck_specs = [("head", head_c, 1), ("arm_l", head2_c, -1)]
    top_z = body_cz + body_r * 0.70
    for n_tag, hc, side_n in neck_specs:
        bx = 0.125 * side_n
        by = -0.07
        body.tag = "body"
        sock_c = Vector((bx, by, top_z - 0.01))
        body.sphere(sock_c, 0.106, 0.102, 0.088, "main", segs=10, rings=5)
        body.sphere(sock_c + Vector((0, 0, 0.025)), 0.086, 0.082, 0.052, "plumage_dk", segs=9, rings=4)
        body.tag = n_tag
        p0 = (bx, by, top_z)
        p1 = (bx * 1.15 + hc[0] * 0.15, by - 0.045, top_z + (hc[2] - top_z) * 0.24)
        p2 = (hc[0] * 0.84, hc[1] + 0.075, top_z + (hc[2] - top_z) * 0.52)
        p3 = (hc[0] * 0.94, hc[1] + 0.030, top_z + (hc[2] - top_z) * 0.78)
        p4 = (hc[0], hc[1] + 0.016, hc[2] - 0.078)
        catmull_tube(
            body,
            [p0, p1, p2, p3, p4],
            [(0.068, 0.068), (0.056, 0.056), (0.050, 0.050), (0.052, 0.052), (0.062, 0.062)],
            segs=9,
            samples=2,
            pal_fn="neck_tan",
            cap_start="neck_tan",
            cap_end="neck_tan",
        )

    # Sturdy long slender pale-tan ostrich legs with brown feathered thighs & 3-toed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        lx = 0.145 * side
        body.sphere((lx * 0.90, 0.01, hip_z + 0.04), 0.124, 0.120, 0.122, "main", segs=8, rings=4)
        body.tag = tag
        body.sphere((lx, 0.01, hip_z + 0.02), 0.108, 0.106, 0.108, "plumage_dk", segs=8, rings=4)
        knee = (lx * 1.04, 0.092, hip_z * 0.54)
        ankle = (lx * 1.04, -0.022, 0.042)
        catmull_tube(
            body,
            [(lx, 0.01, hip_z + 0.01), knee, ankle],
            [(0.080, 0.080), (0.054, 0.054), (0.046, 0.046)],
            segs=8,
            samples=1,
            pal_fn="hi",
            cap_start="hi",
            cap_end="hi",
        )
        body.sphere(knee, 0.060, 0.060, 0.060, "hi", segs=7, rings=4)
        arched_paw(body, lx * 1.04, -0.086, 0.0, 0.190, 0.250, 0.066, "hi", pal_claw="claw", claw_count=3, claw_len=0.080, claw_r=0.022)
        body.cone((lx * 1.04, 0.024, 0.034), (lx * 1.04, 0.120, 0.016), 0.024, "hi", segs=5, r_tip=0.007)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, body_cz + 0.18)),
        ("Head", "Body", (0.12, -0.06, body_cz + 0.18), (head_c[0], head_c[1], head_c[2] + 0.14)),
        ("Tail", "Body", (0.0, 0.18, body_cz - 0.02), (0.0, 0.44, body_cz + 0.12)),
        ("Arm.L", "Body", (-0.12, -0.06, body_cz + 0.18), (head2_c[0], head2_c[1], head2_c[2] + 0.14)),
        ("Arm.R", "Body", (-0.12, 0.0, body_cz - 0.10), (-0.22, 0.0, body_cz - 0.12)),
        ("Leg.L", "Root", (0.13, 0.0, hip_z), (0.13, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.13, 0.0, hip_z), (-0.13, 0.0, 0.02)),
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
