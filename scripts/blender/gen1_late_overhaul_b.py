"""Copollamon Batch 6 Gen-1 reference-fidelity overhaul builders (#127-#151, 22 species).

Exposes ``OVERHAUL_B_BUILDERS: dict[str, callable(spec)]`` consumed by
``gen1_custom_late._get_v15_overrides()``.
"""

from __future__ import annotations

import math
from mathutils import Vector

from blender import core
from blender import gen1_custom_late as L


# --------------------------------------------------------------------------------------
# 1. PORYGONJOE (#137) — Crisp chamfered origami-polygon magenta/cyan cyber-duck
# --------------------------------------------------------------------------------------
def build_porygonjoe_ob(spec: dict):
    """Crisp chamfered origami-polygon magenta/cyan cyber-duck matching Gen-1 Porygon
    with beveled geometric head crest, long angular duck-beak, V-keeled cyan chest,
    swept-back origami wing-flanks, tall angled tail, and faceted floating-look prism feet.
    """
    head_c = (0.0, -0.07, 0.72)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "pink": "#e65b80",
            "pink_hi": "#f2819e",
            "pink_dk": "#b83c60",
            "cyan": "#3ac6da",
            "cyan_hi": "#6ee6f4",
            "cyan_dk": "#2395a8",
        },
        face_mode="flush",
        flush_c=(0.0, -0.198, 0.735),
        flush_r=(0.138, 0.022, 0.118),
        flush_scale=(0.82, 0.78),
        flush_tag="head",
        flush_rim="pink_dk",
        flush_rim_width=0.015,
        flush_protrude=0.014,
    )

    def _pory_ring(pts_2d, z_val, y_off=0.0, sx=1.0, sy=1.0):
        return [Vector((x * sx, y * sy + y_off, z_val)) for (x, y) in pts_2d]

    # Chamfered 10-sided origami cyber-duck head with bold swept-back angular crown
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        hy, hz = head_c[1], head_c[2]
        # Base 10-gon cross-section in XY (CCW when viewed from +Z)
        h_prof = [
            (-0.115, -0.145), (0.115, -0.145),
            (0.185, -0.085), (0.235, 0.015),
            (0.190, 0.145), (0.120, 0.245),
            (-0.120, 0.245), (-0.190, 0.145),
            (-0.235, 0.015), (-0.185, -0.085),
        ]
        head_rings = [
            _pory_ring(h_prof, hz - 0.135, hy, 0.80, 0.82),
            _pory_ring(h_prof, hz - 0.065, hy - 0.005, 0.96, 0.96),
            _pory_ring(h_prof, hz + 0.020, hy, 1.04, 1.05),
            _pory_ring(h_prof, hz + 0.105, hy + 0.025, 0.90, 0.96),
            _pory_ring(h_prof, hz + 0.175, hy + 0.060, 0.64, 0.76),
            _pory_ring(h_prof, hz + 0.215, hy + 0.095, 0.34, 0.48),
        ]
        body.loft(
            head_rings,
            lambda k, i: "pink_hi" if k >= 4 else ("pink_dk" if i in (4, 5, 6, 7) and k <= 1 else "pink"),
            cap_start="pink_dk",
            cap_end="pink_hi",
        )
        # Sculpted angular rear cyber-crest ridge tapering sharply back from head crown
        crest_rings = [
            [Vector((-0.095, hy + 0.09, hz + 0.04)), Vector((0.095, hy + 0.09, hz + 0.04)), Vector((0.070, hy + 0.16, hz + 0.17)), Vector((-0.070, hy + 0.16, hz + 0.17))],
            [Vector((-0.072, hy + 0.21, hz + 0.07)), Vector((0.072, hy + 0.21, hz + 0.07)), Vector((0.048, hy + 0.26, hz + 0.19)), Vector((-0.048, hy + 0.26, hz + 0.19))],
            [Vector((-0.026, hy + 0.33, hz + 0.10)), Vector((0.026, hy + 0.33, hz + 0.10)), Vector((0.016, hy + 0.35, hz + 0.18)), Vector((-0.016, hy + 0.35, hz + 0.18))],
        ]
        body.loft(crest_rings, lambda k, _i: "pink_hi" if k == 2 else "pink", cap_start="pink", cap_end="pink_hi")

        # Iconic long proud faceted origami cyan duck-bill beak cleanly below Joe's chin
        beak_prof = [
            (-0.110, 0.045), (0.0, 0.068), (0.110, 0.045),
            (0.132, 0.0), (0.088, -0.048), (0.0, -0.058),
            (-0.088, -0.048), (-0.132, 0.0),
        ]
        beak_rings = []
        for by_o, bz_o, sx_b, sz_b in (
            (hy - 0.095, hz - 0.125, 1.00, 1.00),
            (hy - 0.205, hz - 0.136, 0.86, 0.86),
            (hy - 0.325, hz - 0.150, 0.62, 0.66),
            (hy - 0.425, hz - 0.164, 0.34, 0.42),
            (hy - 0.470, hz - 0.170, 0.16, 0.22),
        ):
            # Map beak_prof (x, z_local) in XZ plane, reversed so outward normals face away from center
            ring = [Vector((x * sx_b, by_o, bz_o + zl * sz_b)) for (x, zl) in beak_prof]
            beak_rings.append(ring)
        body.loft(
            beak_rings,
            lambda k, i: "cyan_hi" if (i in (0, 1, 2) or k >= 3) else ("cyan_dk" if i in (4, 5, 6) else "cyan"),
            cap_start="cyan_dk",
            cap_end="cyan_hi",
        )

    # Bold chamfered cyber-duck torso: sharp V-keeled cyan chest prism + angular magenta back carapace
    body.tag = "body"
    hip_z, top_z = 0.16, 0.54
    with L.mat_slot(body, "matte"):
        t_prof = [
            (-0.140, -0.175), (0.0, -0.295), (0.140, -0.175),
            (0.245, -0.045), (0.265, 0.085), (0.185, 0.235),
            (0.0, 0.285), (-0.185, 0.235), (-0.265, 0.085), (-0.245, -0.045),
        ]
        torso_rings = [
            _pory_ring(t_prof, hip_z, 0.01, 0.82, 0.84),
            _pory_ring(t_prof, hip_z + 0.085, 0.0, 1.04, 1.06),
            _pory_ring(t_prof, hip_z + 0.190, -0.005, 1.12, 1.12),
            _pory_ring(t_prof, hip_z + 0.285, -0.015, 0.98, 1.00),
            _pory_ring(t_prof, top_z, -0.035, 0.64, 0.66),
        ]

        def pory_torso_pal(k: int, i: int) -> str:
            # Strictly symmetric L/R cyan front chest quads: 0 (0->1), 1 (1->2), 2 (2->3), 9 (9->0)
            if i in (0, 1, 2, 9):
                return "cyan_hi" if k in (1, 2) else ("cyan_dk" if k == 0 else "cyan")
            if k == 0:
                return "pink_dk"
            return "pink_hi" if k >= 3 else "pink"

        body.loft(torso_rings, pory_torso_pal, cap_start="cyan_dk", cap_end="pink")

        # Faceted octagonal neck prism seamlessly bridging torso and head
        neck_prof = [(-0.080, -0.115), (0.0, -0.145), (0.080, -0.115), (0.115, 0.0), (0.080, 0.105), (-0.080, 0.105), (-0.115, 0.0)]
        body.loft(
            [
                _pory_ring(neck_prof, top_z - 0.025, -0.035, 1.0, 1.0),
                _pory_ring(neck_prof, (top_z + head_c[2]) * 0.5, -0.045, 0.90, 0.90),
                _pory_ring(neck_prof, head_c[2] - 0.085, -0.055, 0.96, 0.96),
            ],
            lambda k, i: "cyan" if i in (0, 1) and k == 0 else "pink",
            cap_start="pink",
            cap_end="pink",
        )

        # Crisp swept-back angular origami shoulder/wing-pods on both torso flanks
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            wing_r = []
            for dx, dy, dz, sx_w, sz_w in (
                (0.21, -0.02, 0.36, 0.05, 0.11),
                (0.31, 0.06, 0.38, 0.07, 0.12),
                (0.34, 0.19, 0.36, 0.045, 0.085),
                (0.28, 0.31, 0.33, 0.018, 0.032),
            ):
                ring = [
                    Vector((dx * side, dy - 0.05, dz + sz_w)),
                    Vector(((dx + sx_w) * side, dy + 0.02, dz + sz_w * 0.35)),
                    Vector(((dx + sx_w * 0.85) * side, dy + 0.03, dz - sz_w * 0.65)),
                    Vector((dx * side, dy - 0.04, dz - sz_w)),
                    Vector(((dx - sx_w * 0.55) * side, dy - 0.02, dz)),
                ]
                if side == -1:
                    ring.reverse()
                wing_r.append(ring)
            body.loft(wing_r, lambda k, _i: "pink_hi" if k == 1 else "pink_dk", cap_start="pink_dk", cap_end="pink_hi")

        # Bold beveled polygonal cyan origami cyber-feet seated cleanly on flanks (proper winding!)
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            ix, ox = 0.155 * side, 0.365 * side
            mx = 0.275 * side
            foot_rings = [
                [
                    Vector((ix, -0.32, 0.0)), Vector((ox * 0.92, -0.30, 0.0)),
                    Vector((ox, -0.20, 0.0)), Vector((ox, 0.15, 0.0)),
                    Vector((mx, 0.21, 0.0)), Vector((ix, 0.19, 0.0)),
                ],
                [
                    Vector((ix, -0.30, 0.075)), Vector((ox * 0.90, -0.27, 0.062)),
                    Vector((ox * 0.97, -0.18, 0.062)), Vector((ox * 0.97, 0.14, 0.068)),
                    Vector((mx, 0.19, 0.078)), Vector((ix, 0.18, 0.088)),
                ],
                [
                    Vector((ix, -0.18, 0.175)), Vector((mx * 1.02, -0.16, 0.155)),
                    Vector((mx * 1.05, -0.06, 0.155)), Vector((mx * 1.05, 0.11, 0.160)),
                    Vector((mx * 0.95, 0.15, 0.170)), Vector((ix, 0.15, 0.185)),
                ],
                [
                    Vector((ix * 0.88, -0.08, 0.265)), Vector((mx * 0.86, -0.06, 0.245)),
                    Vector((mx * 0.88, 0.02, 0.245)), Vector((mx * 0.88, 0.09, 0.245)),
                    Vector((mx * 0.84, 0.11, 0.255)), Vector((ix * 0.88, 0.10, 0.268)),
                ],
            ]
            if side == -1:
                for ring in foot_rings:
                    ring.reverse()
            body.loft(foot_rings, lambda k, _i: "cyan_hi" if k == 2 else ("cyan_dk" if k == 0 else "cyan"), cap_start="cyan_dk", cap_end="cyan_hi")

        # Tall sharp chamfered hexagonal cyan origami cyber-tail sweeping sharply upward
        body.tag = "tail"
        tail_r = []
        for ty, tz, rx_t, ry_t in (
            (0.20, 0.21, 0.092, 0.072),
            (0.30, 0.36, 0.082, 0.065),
            (0.39, 0.54, 0.064, 0.052),
            (0.47, 0.72, 0.040, 0.034),
            (0.51, 0.84, 0.016, 0.016),
        ):
            tail_r.append(
                [
                    Vector((-rx_t, ty - ry_t * 0.7, tz + ry_t * 0.4)),
                    Vector((0.0, ty - ry_t, tz + ry_t * 0.65)),
                    Vector((rx_t, ty - ry_t * 0.7, tz + ry_t * 0.4)),
                    Vector((rx_t * 0.82, ty + ry_t * 0.7, tz - ry_t * 0.4)),
                    Vector((0.0, ty + ry_t, tz - ry_t * 0.6)),
                    Vector((-rx_t * 0.82, ty + ry_t * 0.7, tz - ry_t * 0.4)),
                ]
            )
        body.loft(tail_r, lambda k, i: "cyan_hi" if (k >= 2 or i in (0, 1, 2)) else "cyan_dk", cap_start="cyan_dk", cap_end="cyan_hi")

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.04, top_z)),
        ("Head", "Body", (0.0, -0.04, top_z), (0.0, head_c[1], head_c[2] + 0.20)),
        ("Tail", "Body", (0.0, 0.20, 0.24), (0.0, 0.50, 0.82)),
        ("Arm.L", "Body", (0.22, 0.0, 0.36), (0.34, 0.19, 0.36)),
        ("Arm.R", "Body", (-0.22, 0.0, 0.36), (-0.34, 0.19, 0.36)),
        ("Leg.L", "Root", (0.24, 0.0, 0.20), (0.26, -0.05, 0.02)),
        ("Leg.R", "Root", (-0.24, 0.0, 0.20), (-0.26, -0.05, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.20, 0.72))


# --------------------------------------------------------------------------------------
# 2. PINSIRJOE (#127) — Massive serrated ivory pincer horns + segmented beetle carapace
# --------------------------------------------------------------------------------------
def build_pinsirjoe_ob(spec: dict):
    """Rugged armored stag-beetle Pinsir with proportionate thick serrated ivory pincers,
    menacing vertical-toothed mouth cavity, segmented exoskeleton, and raised grapple arms.
    """
    fc = (0.0, -0.04, 0.60)
    fr = (0.355, 0.285, 0.335)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"horn": "#f4efe4", "horn_sh": "#d9d0be", "mouth": "#241612"},
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.70, 0.64),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    body.tag = "body"
    hip_z = 0.22
    crown_z = fc[2] + fr[2]
    # Heavy rugged segmented chitinous umber-brown stag-beetle carapace (wider shoulders & armor crease!)
    pin_sec = core.Sec(
        [
            (hip_z - 0.04, 0.03, 0.285, 0.250, 0.270),
            (hip_z + 0.09, 0.01, 0.375, 0.300, 0.320),
            (hip_z + 0.19, 0.00, 0.345, 0.280, 0.300),
            (fc[2] - 0.11, fc[1], fr[0] * 1.12, fr[1] * 0.98, fr[1] * 1.08),
            (fc[2] + 0.02, fc[1], fr[0] * 1.06, fr[1] * 1.00, fr[1] * 1.06),
            (fc[2] + fr[2] * 0.72, fc[1], fr[0] * 0.84, fr[1] * 0.76, fr[1] * 0.78),
            (crown_z, fc[1] + 0.01, fr[0] * 0.52, fr[1] * 0.44, fr[1] * 0.46),
        ],
        pf=0.93,
        pb=1.0,
    )
    body.loft(
        [pin_sec.ring(z, 18) for z in pin_sec.z],
        lambda k, _i: "dark" if k in (2, 3) else "main",
        cap_start="dark",
        cap_end="main",
    )
    # Sculpted dorsal wing-case elytra seam & layered armored abdominal ridges
    body.cone((0.0, fc[1] + fr[1] * 0.94, crown_z - 0.04), (0.0, 0.29, hip_z + 0.02), 0.036, "dark", segs=6)
    for side in (1, -1):
        body.sphere((0.14 * side, 0.14, fc[2] + 0.03), 0.185, 0.155, 0.255, "main", segs=10, rings=6)
        # Angled brow armor ridges cleanly framing Joe's face (zero clip!)
        L.catmull_tube(
            body,
            [
                (0.03 * side, fc[1] - fr[1] * 0.86, fc[2] + 0.15),
                (0.16 * side, fc[1] - fr[1] * 0.74, fc[2] + 0.19),
                (0.28 * side, fc[1] - 0.04, fc[2] + 0.16),
            ],
            [(0.032, 0.024), (0.042, 0.030), (0.038, 0.028)],
            segs=6,
            samples=1,
            pal_fn="dark",
            cap_start="dark",
            cap_end="main",
        )
        # Layered horizontal abdominal carapace armor bands
        for z_seam, y_in, y_out, x_out in (
            (hip_z + 0.06, -0.23, -0.05, 0.36),
            (hip_z + 0.13, -0.25, -0.05, 0.38),
            (hip_z + 0.20, -0.24, -0.05, 0.35),
        ):
            body.cone((0.06 * side, y_in, z_seam), (x_out * side, y_out, z_seam + 0.02), 0.026, "dark", segs=5)

    # Menacing wider vertical-toothed mouth cavity cleanly recessed below Joe's chin (zero face clip!)
    mz = fc[2] - 0.270
    my = fc[1] - fr[1] * 0.92
    body.sphere((0.0, my + 0.015, mz), 0.145, 0.052, 0.122, "mouth", segs=12, rings=6)
    for side in (1, -1):
        body.cone((0.132 * side, my + 0.005, mz - 0.112), (0.132 * side, my + 0.005, mz + 0.112), 0.030, "dark", segs=5)
    with L.mat_slot(body, "matte"):
        for tz_off in (-0.084, -0.056, -0.028, 0.0, 0.028, 0.056, 0.084):
            for side in (1, -1):
                body.cone(
                    (0.122 * side, my - 0.010, mz + tz_off),
                    (0.006 * side, my - 0.048, mz + tz_off),
                    (0.024, 0.008),
                    "horn",
                    segs=5,
                )

    # BOLD, CHUNKY, CLAMPING IVORY STAG-BEETLE PINCERS with unmistakable projecting jagged sawtooth spikes!
    body.tag = "body"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            # Sturdy dark-brown armored horn-socket collars on crown
            body.sphere((0.18 * side, -0.01, crown_z - 0.06), 0.155, 0.136, 0.122, "dark", segs=10, rings=6)
            pts_p = [
                (0.18 * side, -0.01, crown_z - 0.09),
                (0.43 * side, -0.04, crown_z + 0.15),
                (0.41 * side, -0.10, crown_z + 0.42),
                (0.11 * side, -0.17, crown_z + 0.63),
            ]
            L.catmull_tube(
                body,
                pts_p,
                [(0.152, 0.114), (0.132, 0.098), (0.098, 0.074), (0.022, 0.020)],
                segs=10,
                samples=3,
                pal_fn=lambda k, _i: "horn_sh" if k == 0 else "horn",
                cap_start="horn_sh",
                cap_end="horn",
            )
            # 6 bold chunky triangular inward-projecting sawtooth spikes starting from the INNER horn edge!
            for dz_s, dx_s, dy_s, rad_s, len_s in (
                (0.05, 0.25, -0.03, 0.056, 0.155),
                (0.16, 0.34, -0.05, 0.058, 0.185),
                (0.27, 0.36, -0.07, 0.056, 0.195),
                (0.38, 0.34, -0.10, 0.052, 0.185),
                (0.48, 0.27, -0.12, 0.046, 0.160),
                (0.56, 0.19, -0.15, 0.038, 0.120),
            ):
                b = Vector((dx_s * side, dy_s, crown_z + dz_s))
                body.cone(b, b + Vector((-len_s * side, -0.032, 0.022)), (rad_s, 0.008), "horn", segs=6)

    # Strong muscular armored beetle arms raised high & wide in Pinsir's iconic grappling pose!
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.35 * side, -0.02, 0.57), 0.138, 0.122, 0.116, "dark", segs=10, rings=5)
        body.tag = tag
        sh = Vector((0.37 * side, -0.02, 0.57))
        el = Vector((0.59 * side, -0.08, 0.65))
        wr = Vector((0.58 * side, -0.20, 0.89))
        body.sphere(sh, 0.118, 0.105, 0.100, "main", segs=8, rings=5)
        L.catmull_tube(
            body,
            [sh, el, wr],
            [(0.092, 0.088), (0.078, 0.074), (0.066, 0.064)],
            segs=9,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Spined beetle elbow guard & fierce 3-clawed grappling hand
        body.sphere(el, 0.086, 0.080, 0.080, "dark", segs=8, rings=5)
        body.cone(el, el + Vector((0.11 * side, 0.04, -0.04)), (0.036, 0.006), "dark", segs=5)
        body.sculpted_claw_hand(
            wr,
            Vector((-0.25 * side, -0.45, 0.86)).normalized(),
            Vector((0, -1, 0)),
            Vector((side, 0, 0)),
            0.074,
            "main",
            "horn",
            fingers=3,
        )

    # Thick armored beetle thighs, knee guards & sturdy 3-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.22 * side, 0.0, hip_z + 0.01), 0.122, 0.115, 0.108, "dark", segs=8, rings=5)
        L.biped_leg(body, side, tag, 0.23, hip_z + 0.01, 0.112, 0.080, "main", "dark", pal_claw="horn", claw_count=3, foot_size=(0.158, 0.205, 0.068))

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, crown_z - 0.10)),
        ("Head", "Body", (0.0, -0.02, crown_z - 0.10), (0.0, -0.06, crown_z + 0.44)),
        ("Tail", "Body", (0.0, 0.24, 0.28), (0.0, 0.42, 0.32)),
        ("Arm.L", "Body", (0.35, -0.02, 0.56), (0.55, -0.19, 0.84)),
        ("Arm.R", "Body", (-0.35, -0.02, 0.56), (-0.55, -0.19, 0.84)),
        ("Leg.L", "Root", (0.22, 0.0, hip_z + 0.01), (0.23, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.22, 0.0, hip_z + 0.01), (-0.23, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.06, fc[2] + 0.14))


# --------------------------------------------------------------------------------------
# 3. TAUROSJOE (#128) — Furry mane + curved horns + 3 braided whip tails
# --------------------------------------------------------------------------------------
def build_taurosjoe_ob(spec: dict):
    """Taurosjoe with shaggy dark-brown mane, curved horns, 3 forehead studs, and 3 tails."""
    head_c = (0.0, -0.28, 0.62)
    head_r = (0.165, 0.155, 0.142)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"mane": "#5e4028", "horn": "#d8dee6", "hoof": "#382418"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.76),
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Curved silver-white bull horns sweeping forward & up
        for side in (1, -1):
            L.catmull_tube(
                body,
                [
                    (0.13 * side, head_c[1] + 0.02, head_c[2] + 0.06),
                    (0.27 * side, head_c[1] - 0.05, head_c[2] + 0.14),
                    (0.32 * side, head_c[1] - 0.18, head_c[2] + 0.28),
                    (0.24 * side, head_c[1] - 0.24, head_c[2] + 0.42),
                ],
                [(0.062, 0.058), (0.048, 0.045), (0.032, 0.030), (0.012, 0.012)],
                segs=7,
                samples=3,
                pal_fn="horn",
                cap_start="horn",
                cap_end="horn",
            )
            # Small pointed bull ears below horns
            body.cone((0.14 * side, head_c[1] + 0.04, head_c[2] + 0.01), (0.24 * side, head_c[1] + 0.08, head_c[2] - 0.03), 0.042, "main", segs=5)
        # 3 silver forehead studs cleanly above Joe's brow
        for sx, sz_off in ((0.0, 0.145), (0.050, 0.135), (-0.050, 0.135)):
            body.sphere((sx, head_c[1] - 0.095, head_c[2] + sz_off), 0.018, 0.015, 0.018, "horn", segs=6, rings=4)

    # Muscular bovine torso + lush layered shaggy dark-brown mane
    body.tag = "body"
    z_hip = 0.40
    L.catmull_tube(
        body,
        [(0.0, 0.34, z_hip - 0.02), (0.0, 0.14, z_hip), (0.0, -0.06, z_hip + 0.06), (0.0, -0.22, z_hip + 0.16)],
        [(0.18, 0.17), (0.23, 0.22), (0.27, 0.25), (0.24, 0.23)],
        segs=12,
        samples=3,
        pal_fn=lambda k, _i: "mane" if k >= 7 else "main",
        cap_start="main",
        cap_end="mane",
    )
    with L.mat_slot(body, "matte"):
        # Thick furry mane collar + chest ruff + crown tufts (seated behind face plane)
        body.sphere((0.0, -0.13, 0.54), 0.290, 0.235, 0.255, "mane", segs=12, rings=6)
        for ang in range(0, 360, 36):
            rad = math.radians(ang)
            bx, bz = 0.22 * math.sin(rad), 0.54 + 0.18 * math.cos(rad)
            body.cone((bx, -0.13, bz), (bx * 1.42, -0.06, bz + 0.08 * math.cos(rad)), 0.090, "mane", segs=5)
        # Crown mane ridge cleanly behind brow
        for mz_off, my_off in ((0.15, 0.03), (0.18, 0.08), (0.15, 0.13)):
            body.cone((0.0, head_c[1] + my_off, head_c[2] + mz_off), (0.0, head_c[1] + my_off + 0.08, head_c[2] + mz_off + 0.12), 0.080, "mane", segs=6)

    # Sturdy hooved quadruped legs
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, 0.16, -0.18),
        ("arm_r", True, -1, 0.16, -0.18),
        ("leg_l", False, 1, 0.16, 0.28),
        ("leg_r", False, -1, 0.16, 0.28),
    ):
        L.quad_leg(body, is_f, side, tag, lx, ly, z_hip, 0.065, 0.042, "main", "hoof", hoof=True)

    # 3 braided whip tails fanning out with dark-brown tufts
    body.tag = "tail"
    for side_x, lift_z, arc_y in ((0.0, 0.28, 0.36), (0.24, 0.22, 0.34), (-0.24, 0.22, 0.34)):
        t_pts = [
            (0.0, 0.34, z_hip + 0.02),
            (side_x * 0.45, 0.50, z_hip + lift_z * 0.65),
            (side_x * 0.90, 0.44 + arc_y * 0.5, z_hip + lift_z),
            (side_x * 1.05, 0.36 + arc_y, z_hip + lift_z * 0.72),
        ]
        L.catmull_tube(body, t_pts, [(0.032, 0.032), (0.024, 0.024), (0.018, 0.018), (0.014, 0.014)], segs=6, samples=2, pal_fn="main", cap_start="main", cap_end="mane")
        tip = Vector(t_pts[-1])
        body.cone(tip - Vector((0, 0.02, 0)), tip + Vector((side_x * 0.18, 0.12, -0.05)), 0.065, "mane", segs=6)

    bones = [
        ("Root", None, (0.0, 0.05, 0.28), (0.0, 0.05, z_hip)),
        ("Body", "Root", (0.0, 0.05, z_hip), (0.0, -0.20, 0.56)),
        ("Head", "Body", (0.0, -0.20, 0.56), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.32, z_hip + 0.02), (0.0, 0.66, z_hip + 0.24)),
        ("Arm.L", "Root", (0.16, -0.18, z_hip), (0.16, -0.18, 0.02)),
        ("Arm.R", "Root", (-0.16, -0.18, z_hip), (-0.16, -0.18, 0.02)),
        ("Leg.L", "Root", (0.16, 0.28, z_hip), (0.16, 0.28, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.28, z_hip), (-0.16, 0.28, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# 4. MAGIKARPJOE (#129) — Crisp flat-shaded carp + 3-point gold crown + whiskers
# --------------------------------------------------------------------------------------
def build_magikarpjoe_ob(spec: dict):
    """Crisp flat-shaded orange-red carp with gold crown fin, whiskers, and scalloped tail."""
    fc = (0.0, -0.20, 0.42)
    fr = (0.20, 0.18, 0.20)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"main": "#ea5c38", "dark": "#b8361c", "hi": "#f6ecd8", "gold": "#f5c438", "lip": "#f4989c"},
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.76, 0.72),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.016,
    )

    body.tag = "body"
    # Carp body lofted from snout/head back to tail peduncle (tagged body; tail fin is on body/tail with smooth blend)
    with L.mat_slot(body, "matte"):
        carp_rings = []
        ctrl = [
            (0.0, -0.22, 0.42, 0.16, 0.19),
            (0.0, -0.06, 0.42, 0.22, 0.26),
            (0.0, 0.12, 0.40, 0.20, 0.25),
            (0.0, 0.28, 0.37, 0.14, 0.18),
            (0.0, 0.42, 0.35, 0.07, 0.10),
        ]
        segs = 14
        for cx, cy, cz, rx, rz in ctrl:
            ring = []
            for i in range(segs):
                th = -math.pi / 2 + 2.0 * math.pi * i / segs
                ring.append(Vector((cx + math.cos(th) * rx, cy, cz + math.sin(th) * rz)))
            carp_rings.append(ring)
        body.loft(
            carp_rings,
            lambda k, i: "hi" if (i in (0, 1, segs - 1) and k in (1, 2)) else ("dark" if k == 3 else "main"),
            cap_start="main",
            cap_end="main",
        )

    # Pink carp lips below Joe's face + long golden barbels (seated cleanly into snout)
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, -0.25, 0.30), 0.105, 0.085, 0.055, "lip", segs=10, rings=5)
        for side in (1, -1):
            L.catmull_tube(
                body,
                [
                    (0.08 * side, -0.24, 0.30),
                    (0.22 * side, -0.28, 0.20),
                    (0.28 * side, -0.22, 0.08),
                ],
                [(0.022, 0.022), (0.016, 0.016), (0.008, 0.008)],
                segs=6,
                samples=2,
                pal_fn="gold",
                cap_start="gold",
                cap_end="gold",
            )

    # 3-pronged gold dorsal crown fin + side pectoral white fins + tail fin (all cleanly seated on body)
    body.tag = "body"
    with L.mat_slot(body, "matte"):
        for dy_f, dz_f, w_f in ((-0.08, 0.25, 0.06), (0.02, 0.29, 0.07), (0.12, 0.23, 0.06)):
            L.curved_blade(
                body,
                (0.0, 0.04 + dy_f * 0.5, 0.56),
                (0.0, 0.06 + dy_f * 0.8, 0.56 + dz_f * 0.55),
                (0.0, 0.08 + dy_f, 0.56 + dz_f),
                w_f,
                w_f * 1.1,
                0.018,
                "gold",
                "gold",
                up_hint=Vector((1, 0, 0)),
            )
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            p_root = [(0.16 * side, -0.08 + 0.03 * i, 0.36 - 0.015 * i) for i in range(5)]
            p_tip = [(0.42 * side, 0.02 + 0.05 * i, 0.28 - 0.03 * i) for i in range(5)]
            L.b5b_ribbon_fin(body, p_root, p_tip, Vector((0, 0, 1)), 0.014, lambda _r, _j, _c=0: "hi", "hi", rows=3, wave=0.01, scallop=0.12, rise=0.0)

        body.tag = "tail"
        t_root = [(0.0, 0.33, 0.30 + 0.03 * i) for i in range(5)]
        t_tip = [(0.0, 0.72 - 0.04 * abs(i - 2), 0.16 + 0.10 * i) for i in range(5)]
        L.b5b_ribbon_fin(body, t_root, t_tip, Vector((1, 0, 0)), 0.016, lambda _r, _j, _c=0: "hi", "hi", rows=4, wave=0.01, scallop=0.18, rise=0.0)

    def _carp_tail_w(pos: Vector):
        if pos.y < 0.26:
            return {"Body": 1.0}
        if pos.y > 0.44:
            return {"Tail": 1.0}
        t = (pos.y - 0.26) / 0.18
        return {"Body": 1.0 - t, "Tail": t}

    bones = [
        ("Root", None, (0.0, 0.0, 0.16), (0.0, 0.0, 0.40)),
        ("Body", "Root", (0.0, 0.0, 0.40), (0.0, -0.14, 0.42)),
        ("Head", "Body", (0.0, -0.14, 0.42), (0.0, -0.22, 0.52)),
        ("Tail", "Body", (0.0, 0.28, 0.37), (0.0, 0.66, 0.35)),
        ("Arm.L", "Body", (0.16, -0.04, 0.36), (0.42, 0.12, 0.26)),
        ("Arm.R", "Body", (-0.16, -0.04, 0.36), (-0.42, 0.12, 0.26)),
        ("Leg.L", "Root", (0.10, 0.10, 0.24), (0.10, 0.10, 0.08)),
        ("Leg.R", "Root", (-0.10, 0.10, 0.24), (-0.10, 0.10, 0.08)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=fc, weight_overrides={"tail": _carp_tail_w})


# --------------------------------------------------------------------------------------
# 5. GYARADOSJOE (#130) — Sweeping sea-dragon coils + swept crown + roaring whiskers
# --------------------------------------------------------------------------------------
def build_gyaradosjoe_ob(spec: dict):
    """Gyaradosjoe with swept-back 3-point crown (no face-crowding fan), whiskers, and coils."""
    head_c = (0.0, -0.16, 1.02)
    head_r = (0.186, 0.176, 0.146)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"crest": "#1e56b8", "crimson": "#d92b3a"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )

    # Swept-UP & BACK 3-point royal-blue crown crest + sleek swept-back cheek fins (clean front silhouette)
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for dx, dz_off, dy_off, w0, w1 in (
            (0.0, 0.42, 0.26, 0.072, 0.090),
            (0.14, 0.34, 0.26, 0.058, 0.074),
            (-0.14, 0.34, 0.26, 0.058, 0.074),
        ):
            L.curved_blade(
                body,
                (dx * 0.35, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.68),
                (dx * 0.75, head_c[1] + dy_off * 0.55, head_c[2] + head_r[2] * 0.74 + dz_off * 0.55),
                (dx * 1.15, head_c[1] + dy_off, head_c[2] + head_r[2] * 0.76 + dz_off),
                w0,
                w1,
                0.024,
                "crest",
                "dark",
            )
        for side in (1, -1):
            # Sleek swept-back cheek fins (angled backward +Y so they don't look like a flat fan)
            for f_dz, f_dy in ((-0.01, 0.32), (0.07, 0.34)):
                L.curved_blade(
                    body,
                    (0.155 * side, head_c[1] + 0.03, head_c[2] + f_dz),
                    (0.24 * side, head_c[1] + f_dy * 0.55, head_c[2] + f_dz + 0.04),
                    (0.30 * side, head_c[1] + f_dy, head_c[2] + f_dz + 0.08),
                    0.052,
                    0.068,
                    0.018,
                    "hi",
                    "crest",
                    up_hint=Vector((0, 1, 0)),
                )

        # Wide roaring lower dragon jaw + ivory fangs + long sweeping cream/blue whiskers
        jaw_arc = [
            (0.145, head_c[1] + 0.02, head_c[2] - head_r[2] * 0.72),
            (0.112, head_c[1] - 0.11, head_c[2] - head_r[2] * 0.94),
            (0.000, head_c[1] - 0.17, head_c[2] - head_r[2] * 1.04),
            (-0.112, head_c[1] - 0.11, head_c[2] - head_r[2] * 0.94),
            (-0.145, head_c[1] + 0.02, head_c[2] - head_r[2] * 0.72),
        ]
        L.catmull_tube(
            body,
            jaw_arc,
            [(0.040, 0.036), (0.044, 0.034), (0.042, 0.030), (0.044, 0.034), (0.040, 0.036)],
            segs=8,
            samples=2,
            pal_fn=lambda k, i: "crimson" if i in (0, 1) else ("hi" if i in (4, 5, 6) else "main"),
            cap_start="main",
            cap_end="main",
            up_hint=Vector((0, 0, 1)),
        )
        for side in (1, -1):
            body.cone((0.105 * side, head_c[1] - 0.14, head_c[2] - head_r[2] * 0.84), (0.110 * side, head_c[1] - 0.16, head_c[2] - head_r[2] * 0.32), 0.022, "horn", segs=6)
            L.catmull_tube(
                body,
                [
                    (0.148 * side, head_c[1] - 0.09, head_c[2] - head_r[2] * 0.78),
                    (0.34 * side, head_c[1] - 0.22, head_c[2] - 0.14),
                    (0.48 * side, head_c[1] - 0.12, head_c[2] - 0.42),
                    (0.36 * side, head_c[1] - 0.04, head_c[2] - 0.66),
                ],
                [(0.028, 0.028), (0.022, 0.022), (0.015, 0.015), (0.006, 0.006)],
                segs=6,
                samples=2,
                pal_fn=lambda k, _i: "main" if k <= 2 else "hi",
                cap_start="main",
                cap_end="hi",
            )

    # Sweeping sea-dragon coils with cream scute belly plates
    z_c = 0.14
    ctrl = [
        (0.52, 0.74, z_c + 0.09),
        (0.44, 0.42, z_c + 0.01),
        (0.16, 0.16, z_c),
        (-0.24, 0.24, z_c + 0.02),
        (-0.28, 0.58, z_c + 0.09),
        (0.02, 0.64, 0.36),
        (0.05, 0.38, 0.56),
        (0.00, 0.14, 0.74),
        (0.00, -0.04, 0.86),
        (0.00, -0.14, 0.94),
    ]
    rads = [
        (0.052, 0.052),
        (0.118, 0.115),
        (0.156, 0.148),
        (0.172, 0.160),
        (0.176, 0.164),
        (0.168, 0.156),
        (0.156, 0.145),
        (0.140, 0.132),
        (0.122, 0.116),
        (0.102, 0.098),
    ]
    belly_dir = Vector((0.0, -0.82, -0.57)).normalized()

    def gyar_scute_pal(k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.dot(belly_dir) > 0.20 or (center.z > 0.44 and nrm.y < -0.32):
            return "dark" if (k % 3 == 0 and nrm.dot(belly_dir) < 0.35) else "hi"
        return "main"

    pts, _tans = L.catmull_tube(
        body,
        ctrl,
        rads,
        segs=14,
        samples=3,
        tag_fn=lambda t: "tail" if t < 0.36 else "body",
        cap_start="dark",
        cap_end="main",
        pal_pos_fn=gyar_scute_pal,
    )

    for idx in (8, 12, 16, 20, 24):
        if idx < len(pts) - 1:
            body.tag = "tail" if idx < 11 else "body"
            p = pts[idx]
            for dz_b, len_b in ((0.0, 0.38), (0.08, 0.28)):
                L.curved_blade(
                    body,
                    (p.x, p.y + 0.07, p.z + 0.03 + dz_b * 0.4),
                    (p.x, p.y + 0.25, p.z + 0.15 + dz_b),
                    (p.x, p.y + len_b + 0.08, p.z + 0.26 + dz_b * 1.3),
                    0.072,
                    0.096,
                    0.018,
                    "horn",
                    "dark",
                    up_hint=Vector((1, 0, 0)),
                )

    body.tag = "tail"
    t0 = Vector(ctrl[0])
    for dz_f, dy_f, w_f in ((0.16, 0.24, 0.075), (0.05, 0.32, 0.092), (-0.05, 0.32, 0.092), (-0.15, 0.24, 0.075)):
        L.curved_blade(body, t0 - Vector((0.03, 0.02, 0.0)), t0 + Vector((0.12, dy_f * 0.55, dz_f * 0.55)), t0 + Vector((0.24, dy_f, dz_f)), w_f, w_f * 1.32, 0.018, "crest", "hi")

    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) >= 0.36)
    p_seam = tuple(pts[seam_i])
    w_seam = L._curve_arc_weight_fn(pts, seam_i, half_w=0.90, b_lo="Tail", b_hi="Body")

    bones = [
        ("Root", None, (0.0, 0.30, z_c), (0.02, 0.20, 0.36)),
        ("Body", "Root", p_seam, (0.0, -0.14, 0.92)),
        ("Head", "Body", (0.0, -0.14, 0.92), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", p_seam, ctrl[0]),
        ("Arm.L", "Body", (0.14, 0.0, 0.65), (0.28, -0.05, 0.62)),
        ("Arm.R", "Body", (-0.14, 0.0, 0.65), (-0.28, -0.05, 0.62)),
        ("Leg.L", "Root", (0.22, 0.24, z_c), (0.22, 0.24, 0.02)),
        ("Leg.R", "Root", (-0.22, 0.24, z_c), (-0.22, 0.24, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="serpent", face_target=head_c, weight_overrides={"body": w_seam, "tail": w_seam})


# --------------------------------------------------------------------------------------
# 6. DITTOJOE (#132) — Organic undulating lavender slime blob
# --------------------------------------------------------------------------------------
def build_dittojoe_ob(spec: dict):
    """Dittojoe as a plump, joyful, smoothly undulating soft lavender-pink jelly blob."""
    fc = (0.0, -0.105, 0.335)
    fr = (0.215, 0.185, 0.185)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"main": "#c896e0", "dark": "#a470c2", "hi": "#e6c6f6"},
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.76, 0.72),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.014,
    )
    body.tag = "body"
    segs = 28

    def blob_ring(z: float, cy: float, rx: float, ry: float, amp: float):
        pts = []
        for i in range(segs):
            th = -math.pi / 2 + 2.0 * math.pi * i / segs
            w = 1.0 + amp * (0.45 * math.sin(3.0 * th) + 0.35 * math.cos(4.0 * th) + 0.20 * math.sin(5.0 * th))
            pts.append(Vector((math.cos(th) * rx * w, cy + math.sin(th) * ry * w, max(0.0, z))))
        return pts

    # Smoothly curved bell-dome profile with 14 rings (no sharp terraced stair-steps)
    with L.mat_slot(body, "gloss"):
        ring_specs = [
            (0.00, 0.020, 0.415, 0.340, 0.12),
            (0.03, 0.018, 0.410, 0.335, 0.11),
            (0.07, 0.014, 0.392, 0.320, 0.095),
            (0.12, 0.008, 0.365, 0.298, 0.080),
            (0.18, 0.000, 0.334, 0.274, 0.065),
            (0.24, -0.008, 0.304, 0.250, 0.052),
            (0.30, -0.012, 0.276, 0.228, 0.042),
            (0.36, -0.012, 0.248, 0.208, 0.035),
            (0.41, -0.008, 0.220, 0.186, 0.030),
            (0.46, -0.002, 0.188, 0.162, 0.025),
            (0.50, 0.004, 0.150, 0.132, 0.020),
            (0.535, 0.008, 0.105, 0.095, 0.015),
            (0.560, 0.010, 0.055, 0.050, 0.010),
        ]
        rings = [blob_ring(z, cy, rx, ry, amp) for z, cy, rx, ry, amp in ring_specs]
        body.loft(rings, lambda k, _i: "dark" if k <= 1 else ("hi" if k >= 10 else "main"), cap_start="dark", cap_end="hi")

        # Soft rounded bubbly organic jelly domes on crown and grounded base puddle lobes
        body.sphere((0.0, 0.03, 0.505), 0.115, 0.105, 0.075, "hi", segs=14, rings=8)
        for side in (1, -1):
            body.sphere((0.125 * side, 0.01, 0.485), 0.098, 0.092, 0.072, "hi", segs=12, rings=8)
            # Soft rounded jelly puddle lobes grounded cleanly at Z=0
            body.sphere((0.32 * side, 0.08, 0.062), 0.125, 0.115, 0.062, "main", segs=12, rings=8)
            body.sphere((0.26 * side, -0.14, 0.056), 0.115, 0.105, 0.056, "main", segs=12, rings=8)
        body.sphere((0.0, 0.25, 0.060), 0.145, 0.115, 0.060, "main", segs=12, rings=8)

        # Gentle waving rounded pseudopod arm-nubs
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            L.catmull_tube(
                body,
                [(0.24 * side, -0.02, 0.30), (0.34 * side, -0.03, 0.32), (0.42 * side, -0.04, 0.36)],
                [(0.092, 0.086), (0.082, 0.078), (0.062, 0.060)],
                segs=12,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="hi",
            )
            body.sphere((0.425 * side, -0.04, 0.365), 0.064, 0.062, 0.060, "main", segs=10, rings=6)

    bones = [
        ("Root", None, (0.0, 0.0, 0.06), (0.0, 0.0, 0.18)),
        ("Body", "Root", (0.0, 0.0, 0.18), (0.0, -0.01, 0.42)),
        ("Head", "Body", (0.0, -0.01, 0.42), (0.0, 0.0, 0.56)),
        ("Tail", "Body", (0.0, 0.18, 0.16), (0.0, 0.32, 0.14)),
        ("Arm.L", "Body", (0.24, -0.02, 0.30), (0.42, -0.04, 0.36)),
        ("Arm.R", "Body", (-0.24, -0.02, 0.30), (-0.42, -0.04, 0.36)),
        ("Leg.L", "Root", (0.14, 0.0, 0.12), (0.14, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.12), (-0.14, 0.0, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="float", face_target=fc)


# --------------------------------------------------------------------------------------
# 7-10. EEVEELUTIONS (#133-#136) — Graceful quadruped fox/canine builds
# --------------------------------------------------------------------------------------
def build_eeveelution_ob(spec: dict):
    """Eevee, Vaporeon, Jolteon, and Flareon with crisp flat-shaded collars, ears, and tails."""
    return L.build_eeveelution_late(spec)


# --------------------------------------------------------------------------------------
# 11-12. OMANYTE & OMASTAR (#138-#139) — Plump spiraled ammonite shells + 10 tentacles
# --------------------------------------------------------------------------------------
def _build_plump_ammonite_shell(
    body: core.Part,
    center: tuple[float, float, float],
    radius: float,
    pal_shell: str,
    pal_ridge: str,
    pal_aperture: str,
    is_omastar: bool,
    pal_spike: str,
):
    """Build a broad, plump, smoothly coiled ammonite nautilus shell with crisp suture ribs."""
    c = Vector(center)
    n_pts = 26
    ctrl = []
    rads = []
    # Spiral from inner core outward to wide forward-facing aperture over the head
    # Angle goes from inner curl (ang=-1.2) around 1.55 turns to front hood (ang=5.35 rad ~ 306 deg, pointing -Y/+Z)
    for i in range(n_pts):
        t = i / (n_pts - 1)
        ang = -0.95 + t * 6.20
        rad_spiral = radius * (0.08 + 0.72 * (t ** 1.05))
        tube_r = radius * (0.12 + 0.48 * (t ** 0.92))
        pt = c + Vector((0.0, math.cos(ang) * rad_spiral, math.sin(ang) * rad_spiral))
        pt.z = max(pt.z, tube_r * 0.95 + 0.14)
        ctrl.append(pt)
        # up_hint=X -> ra is radial/vertical plumpness, rb is lateral X width (broad rounded nautilus!)
        rads.append((tube_r * 1.12, tube_r * 1.58))

    with L.mat_slot(body, "gloss"):
        L.catmull_tube(
            body,
            ctrl,
            rads,
            segs=18,
            samples=2,
            pal_fn=lambda k, _i: pal_ridge if (k >= 6 and k % 4 == 0) else pal_shell,
            cap_start=pal_ridge,
            cap_end=pal_shell,
            up_hint=Vector((1, 0, 0)),
        )
        # Broad plump lateral whorl cheeks + crisp raised spiral umbilicus coil on both flanks
        for side in (1, -1):
            body.sphere(
                (c.x + radius * 0.42 * side, c.y + radius * 0.02, c.z - radius * 0.04),
                radius * 0.34,
                radius * 0.62,
                radius * 0.60,
                pal_shell,
                segs=14,
                rings=7,
            )
            w_ctrl = []
            w_rads = []
            for j in range(18):
                u = j / 17.0
                a_w = 0.25 + u * 8.6
                rw = radius * (0.07 + 0.48 * u)
                w_ctrl.append(c + Vector((radius * (0.64 + 0.11 * u) * side, math.cos(a_w) * rw, math.sin(a_w) * rw)))
                tr_w = radius * (0.038 + 0.042 * u)
                w_rads.append((tr_w, tr_w))
            L.catmull_tube(
                body,
                w_ctrl,
                w_rads,
                segs=6,
                samples=1,
                pal_fn=pal_ridge,
                cap_start=pal_ridge,
                cap_end=pal_ridge,
                up_hint=Vector((side, 0, 0)),
            )

        # Crisp arched aperture lip + deep dark recessed shell interior framing the head
        lip_p = ctrl[-1]
        rx_l, rz_l = rads[-1][1] * 0.96, rads[-1][0] * 0.96
        lip_pts = [
            (lip_p.x - rx_l, lip_p.y + 0.02, lip_p.z - rz_l * 0.55),
            (lip_p.x - rx_l * 0.82, lip_p.y - 0.01, lip_p.z + rz_l * 0.55),
            (lip_p.x, lip_p.y - 0.02, lip_p.z + rz_l * 0.96),
            (lip_p.x + rx_l * 0.82, lip_p.y - 0.01, lip_p.z + rz_l * 0.55),
            (lip_p.x + rx_l, lip_p.y + 0.02, lip_p.z - rz_l * 0.55),
        ]
        L.catmull_tube(
            body,
            lip_pts,
            [(0.028, 0.028)] * 5,
            segs=8,
            samples=2,
            pal_fn=pal_ridge,
            cap_start=pal_ridge,
            cap_end=pal_ridge,
        )
        body.sphere(
            (0.0, lip_p.y + 0.04, lip_p.z - 0.05),
            rads[-1][1] * 0.86,
            0.13,
            rads[-1][0] * 0.86,
            pal_aperture,
            segs=14,
            rings=6,
        )

        # Omastar: bold smoothly tapered curved ivory-tan shell spikes along the outer dorsal whorl
        if is_omastar:
            spike_fracs = (0.34, 0.46, 0.58, 0.70, 0.82, 0.93)
            for k, frac in enumerate(spike_fracs):
                idx = min(len(ctrl) - 1, int(frac * (len(ctrl) - 1)))
                p = ctrl[idx]
                dir_out = (p - c)
                if dir_out.length < 1e-5:
                    continue
                dir_out.normalize()
                if p.z < c.z - radius * 0.25:
                    continue
                # Dorsal curved horn-spike sweeping backward/upward
                base_d = p + dir_out * (rads[idx][0] * 0.85)
                mid_d = p + dir_out * (rads[idx][0] * 1.65) + Vector((0.0, 0.04, 0.04))
                tip_d = p + dir_out * (rads[idx][0] * 2.45) + Vector((0.0, 0.11, 0.06))
                L.curved_blade(
                    body,
                    base_d,
                    mid_d,
                    tip_d,
                    radius * 0.26,
                    radius * 0.17,
                    radius * 0.22,
                    pal_spike,
                    pal_ridge,
                    up_hint=Vector((1, 0, 0)),
                )
                # Staggered lateral curved spikes on alternating whorls
                if k % 2 == 1:
                    for side in (1, -1):
                        d_lat = (dir_out + Vector((0.62 * side, 0.06, 0.12))).normalized()
                        b_l = p + d_lat * (rads[idx][1] * 0.78)
                        m_l = p + d_lat * (rads[idx][1] * 1.32) + Vector((0.04 * side, 0.04, 0.03))
                        t_l = p + d_lat * (rads[idx][1] * 1.85) + Vector((0.07 * side, 0.09, 0.05))
                        L.curved_blade(
                            body,
                            b_l,
                            m_l,
                            t_l,
                            radius * 0.21,
                            radius * 0.14,
                            radius * 0.18,
                            pal_spike,
                            pal_ridge,
                            up_hint=Vector((0, -1, 0)),
                        )


def build_ammonite_ob(spec: dict):
    """Omanyte and Omastar with plump spiraled ammonite shell and 10 curled tentacles."""
    is_omastar = spec["id"] == "omastarjoe"
    head_c = (0.0, -0.25, 0.28) if is_omastar else (0.0, -0.24, 0.26)
    head_r = (0.152, 0.140, 0.122)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "shell": "#e8ddc0",
            "ridge": "#9c7b4e",
            "aperture": "#2a221d",
            "horn": "#f3ebd4",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.82, 0.78),
    )

    body.tag = "body"
    sh_c = (0.0, 0.13, 0.62 if is_omastar else 0.56)
    _build_plump_ammonite_shell(
        body,
        sh_c,
        radius=0.40 if is_omastar else 0.37,
        pal_shell="hi",
        pal_ridge="ridge",
        pal_aperture="aperture",
        is_omastar=is_omastar,
        pal_spike="horn",
    )

    # Smooth sky-blue mantle linking head cleanly inside the recessed shell aperture
    body.sphere((0.0, -0.10, 0.24), 0.23, 0.20, 0.17, "main", segs=14, rings=7)

    if is_omastar:
        # Fierce spiky ivory beak-jaw rim cleanly below Joe's chin (zero face clip!)
        body.tag = "head"
        with L.mat_slot(body, "gloss"):
            jaw_z = head_c[2] - head_r[2] * 0.96
            jaw_y = head_c[1] - 0.088
            body.sphere((0.0, jaw_y, jaw_z), 0.088, 0.056, 0.036, "aperture", segs=10, rings=5)
            for fx, fy, fz, tip_z, rad in (
                (0.0, jaw_y - 0.048, jaw_z - 0.008, 0.032, 0.020),
                (0.036, jaw_y - 0.040, jaw_z - 0.006, 0.028, 0.017),
                (-0.036, jaw_y - 0.040, jaw_z - 0.006, 0.028, 0.017),
                (0.068, jaw_y - 0.022, jaw_z - 0.002, 0.024, 0.015),
                (-0.068, jaw_y - 0.022, jaw_z - 0.002, 0.024, 0.015),
            ):
                body.cone((fx, fy, fz), (fx * 0.92, fy - 0.014, fz + tip_z), rad, "horn", segs=6)

    # 10 plump smoothly curving twisting sky-blue tentacles fanning organically underneath to ground at z=0
    t_scale = 1.18 if is_omastar else 1.0
    tent_specs = [
        # 2 upper cheek tentacles curling outward & up
        ("arm_l", (0.14, -0.21, 0.23), (0.29, -0.27, 0.22), (0.37, -0.22, 0.34), 0.050),
        ("arm_r", (-0.14, -0.21, 0.23), (-0.29, -0.27, 0.22), (-0.37, -0.22, 0.34), 0.050),
        # 4 mid-fan tentacles curving down to z=0 then curling upward at tips
        ("arm_l", (0.15, -0.17, 0.16), (0.32, -0.27, 0.044), (0.44, -0.33, 0.11), 0.048),
        ("arm_l", (0.17, -0.04, 0.15), (0.36, -0.06, 0.042), (0.46, -0.10, 0.10), 0.046),
        ("arm_r", (-0.15, -0.17, 0.16), (-0.32, -0.27, 0.044), (-0.44, -0.33, 0.11), 0.048),
        ("arm_r", (-0.17, -0.04, 0.15), (-0.36, -0.06, 0.042), (-0.46, -0.10, 0.10), 0.046),
        # 4 front/back grounded tentacles fanning smoothly to z=0
        ("leg_l", (0.09, -0.14, 0.15), (0.15, -0.31, 0.040), (0.19, -0.41, 0.065), 0.048),
        ("leg_l", (0.11, 0.04, 0.16), (0.28, 0.18, 0.040), (0.38, 0.26, 0.065), 0.046),
        ("leg_r", (-0.09, -0.14, 0.15), (-0.15, -0.31, 0.040), (-0.19, -0.41, 0.065), 0.048),
        ("leg_r", (-0.11, 0.04, 0.16), (-0.28, 0.18, 0.040), (-0.38, 0.26, 0.065), 0.046),
    ]
    for t_tag, p0, p1, p2, r0 in tent_specs:
        body.tag = t_tag
        r_base = r0 * t_scale
        p1_g = (p1[0], p1[1], max(p1[2], r_base * 0.72))
        L.catmull_tube(
            body,
            [p0, p1_g, p2],
            [(r_base, r_base * 0.92), (r_base * 0.72, r_base * 0.68), (r_base * 0.26, r_base * 0.26)],
            segs=8,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.24)),
        ("Body", "Root", (0.0, 0.0, 0.24), (0.0, 0.08, 0.58)),
        ("Head", "Body", (0.0, -0.14, 0.26), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.22, 0.44), (0.0, 0.52, 0.56)),
        ("Arm.L", "Body", (0.16, -0.14, 0.20), (0.40, -0.28, 0.24)),
        ("Arm.R", "Body", (-0.16, -0.14, 0.20), (-0.40, -0.28, 0.24)),
        ("Leg.L", "Body", (0.11, -0.04, 0.16), (0.22, -0.16, 0.04)),
        ("Leg.R", "Body", (-0.11, -0.04, 0.16), (-0.22, -0.16, 0.04)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


# --------------------------------------------------------------------------------------
# 13. KABUTO (#140) — Richly faceted domed horseshoe-crab carapace + 4 tucked crab legs
# --------------------------------------------------------------------------------------
def build_kabutojoe_ob(spec: dict):
    """Sleek domed mahogany-brown horseshoe-crab shell matching Gen-1 Kabuto:
    crisp 16-seg faceted carapace with stepped trim skirt, raised dorsal keel, twin
    shiny black dorsal eye-spots, deep dark arched face bay, and 4 tucked amber legs.
    """
    flush_c = (0.0, -0.220, 0.195)
    flush_r = (0.225, 0.175, 0.145)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "shell_mid": "#9a6332",
            "shell_hi": "#b97e48",
            "shell_dk": "#683e1c",
            "cavity": "#151722",
            "leg_mid": "#a9783f",
            "leg_dk": "#6e4a20",
            "ocelli": "#101218",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.82, 0.80),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.012,
    )

    body.tag = "body"
    R, RYF, RYB, CY = 0.41, 0.37, 0.44, 0.05
    rim_z, dome_h = 0.125, 0.43
    segs = 16
    keys = [
        (rim_z - 0.025, CY, R * 0.94, RYF * 0.92, RYB * 0.94),
        (rim_z + 0.002, CY, R * 1.04, RYF * 1.02, RYB * 1.04),
    ]
    for deg in (8, 22, 36, 50, 64, 76, 85):
        a = math.radians(deg)
        ca, sa = math.cos(a), math.sin(a)
        keys.append((rim_z + dome_h * sa, CY - 0.01 * sa, R * ca, RYF * ca, RYB * ca))
    top_z = rim_z + dome_h + 0.018
    keys.append((top_z, CY - 0.01, 0.042, 0.042, 0.042))
    shell_sec = core.Sec(keys, pf=0.90, pb=0.96)
    z_bay = 0.335

    def _kab_ring(zv):
        ring = shell_sec.ring(zv, segs)
        if zv < z_bay:
            out = []
            for idx, pt in enumerate(ring):
                th = -math.pi / 2 + 2.0 * math.pi * idx / segs
                fa = max(0.0, (-math.sin(th) - 0.16) / 0.84)
                if fa > 0.0:
                    pt = Vector((pt.x, pt.y, max(pt.z, zv + (z_bay - zv) * (fa ** 0.72))))
                out.append(pt)
            return out
        return ring

    with L.mat_slot(body, "gloss"):
        body.loft(
            [_kab_ring(z) for z in shell_sec.z],
            lambda k, _i: "shell_dk" if k <= 1 else ("shell_hi" if k >= 6 else "shell_mid"),
            cap_start="cavity",
            cap_end="shell_hi",
        )
        # Sculpted central dorsal keel spine + lateral horseshoe carapace ribs
        keel = []
        for yy in (-0.18, -0.02, 0.14, 0.28, 0.40):
            kz = L.b6b_dome_z(shell_sec, 0.0, yy, rim_z, top_z)
            keel.append(((0.0, yy, kz + 0.008), 0.028, 0.020))
        body.limb(keel, "shell_dk", segs=6, cap_start="shell_dk", cap_end="shell_dk", smooth_path=True)
        # Paired shiny dark dorsal ocelli eye-spots cleanly seated on the upper carapace
        for side in (1, -1):
            ex, ey = 0.155 * side, -0.01
            ez = L.b6b_dome_z(shell_sec, ex, ey, rim_z, top_z)
            body.sphere((ex, ey, ez + 0.002), 0.036, 0.028, 0.016, "ocelli", segs=8, rings=4)
            # Subtle lateral carapace rib ridges sweeping back along the dome
            rib = []
            for ry_r, rx_r in ((0.02, 0.24), (0.16, 0.27), (0.30, 0.23)):
                rz_r = L.b6b_dome_z(shell_sec, rx_r * side, ry_r, rim_z, top_z)
                rib.append(((rx_r * side, ry_r, rz_r + 0.003), 0.016, 0.012))
            body.limb(rib, "shell_dk", segs=5, cap_start="shell_dk", cap_end="shell_dk")

    # Deep matte-black shadowed underside cavity cleanly framing Joe's face (sealing arch gap)
    with L.mat_slot(body, "matte"):
        body.tag = "body"
        body.sphere((0.0, CY - 0.02, rim_z + 0.065), R * 0.94, RYF * 0.92, 0.145, "cavity", segs=14, rings=7)
        body.tag = "head"
        body.sphere((flush_c[0], flush_c[1] + 0.014, flush_c[2] + 0.015), flush_r[0] * 1.04, flush_r[1] * 1.04, flush_r[2] * 1.12, "cavity", segs=14, rings=8)
        body.tag = "body"

    # 4 neatly tucked articulated golden-brown horseshoe-crab legs (2 front + 2 rear, grounded at z=0)
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            # Front tucked scuttling claw-leg
            body.tag = "arm_l" if side == 1 else "arm_r"
            L.catmull_tube(
                body,
                [
                    (0.16 * side, -0.14, 0.14),
                    (0.27 * side, -0.22, 0.085),
                    (0.31 * side, -0.25, 0.032),
                    (0.25 * side, -0.28, 0.014),
                ],
                [(0.036, 0.034), (0.032, 0.030), (0.024, 0.022), (0.010, 0.010)],
                segs=7,
                samples=2,
                pal_fn=lambda k, _i: "leg_dk" if k >= 4 else "leg_mid",
                cap_start="leg_mid",
                cap_end="leg_dk",
            )
            # Rear tucked scuttling leg pair
            body.tag = "leg_l" if side == 1 else "leg_r"
            for ly, rx_m, rx_t in ((0.06, 0.34, 0.36), (0.24, 0.30, 0.32)):
                L.catmull_tube(
                    body,
                    [
                        (0.18 * side, ly, 0.14),
                        (rx_m * side, ly + 0.01, 0.082),
                        (rx_t * side, ly + 0.02, 0.018),
                    ],
                    [(0.034, 0.032), (0.026, 0.024), (0.012, 0.012)],
                    segs=7,
                    samples=1,
                    pal_fn=lambda k, _i: "leg_dk" if k >= 2 else "leg_mid",
                    cap_start="leg_mid",
                    cap_end="leg_dk",
                )

    bones = [
        ("Root", None, (0.0, 0.02, 0.06), (0.0, 0.02, 0.14)),
        ("Body", "Root", (0.0, 0.02, 0.14), (0.0, -0.08, 0.32)),
        ("Head", "Body", (0.0, -0.16, 0.18), (0.0, -0.22, 0.34)),
        ("Tail", "Body", (0.0, 0.24, 0.14), (0.0, 0.42, 0.12)),
        ("Arm.L", "Body", (0.18, -0.16, 0.12), (0.31, -0.25, 0.02)),
        ("Arm.R", "Body", (-0.18, -0.16, 0.12), (-0.31, -0.25, 0.02)),
        ("Leg.L", "Body", (0.20, 0.12, 0.12), (0.34, 0.12, 0.02)),
        ("Leg.R", "Body", (-0.20, 0.12, 0.12), (-0.34, 0.12, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=flush_c)


# --------------------------------------------------------------------------------------
# 14. KABUTOPS (#141) — Broad horseshoe-crab helmet + HUGE curved ivory scythes
# --------------------------------------------------------------------------------------
def build_kabutopsjoe_ob(spec: dict):
    """Kabutops with broad swept-back horseshoe-crab helmet, armored mantis arms, and huge curved ivory scythes."""
    head_c = (0.0, -0.15, 0.85)
    head_r = (0.168, 0.152, 0.120)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"scythe": "#f5f0dc", "claw": "#f5f0dc", "plate": "#d9ccb0", "spine": "#b8ab8e"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    # Broad, sharp, smoothly swept-back horseshoe-crab cranial helmet shield
    body.tag = "head"
    hz, hy = head_c[2], head_c[1]
    with L.mat_slot(body, "gloss"):
        visor_rings = [
            [
                Vector((0.0, hy - 0.195, hz + 0.042)),
                Vector((0.205, hy - 0.105, hz + 0.032)),
                Vector((0.355, hy + 0.055, hz + 0.058)),
                Vector((0.265, hy + 0.220, hz + 0.088)),
                Vector((0.0, hy + 0.175, hz + 0.075)),
                Vector((-0.265, hy + 0.220, hz + 0.088)),
                Vector((-0.355, hy + 0.055, hz + 0.058)),
                Vector((-0.205, hy - 0.105, hz + 0.032)),
            ],
            [
                Vector((0.0, hy - 0.208, hz + 0.088)),
                Vector((0.235, hy - 0.085, hz + 0.084)),
                Vector((0.425, hy + 0.090, hz + 0.126)),
                Vector((0.295, hy + 0.255, hz + 0.155)),
                Vector((0.0, hy + 0.155, hz + 0.128)),
                Vector((-0.295, hy + 0.255, hz + 0.155)),
                Vector((-0.425, hy + 0.090, hz + 0.126)),
                Vector((-0.235, hy - 0.085, hz + 0.084)),
            ],
            [
                Vector((0.0, hy - 0.135, hz + 0.125)),
                Vector((0.165, hy - 0.050, hz + 0.138)),
                Vector((0.295, hy + 0.095, hz + 0.172)),
                Vector((0.185, hy + 0.195, hz + 0.185)),
                Vector((0.0, hy + 0.120, hz + 0.168)),
                Vector((-0.185, hy + 0.195, hz + 0.185)),
                Vector((-0.295, hy + 0.095, hz + 0.172)),
                Vector((-0.165, hy - 0.050, hz + 0.138)),
            ],
            [
                Vector((0.0, hy - 0.045, hz + 0.165)),
                Vector((0.080, hy + 0.015, hz + 0.174)),
                Vector((0.130, hy + 0.085, hz + 0.190)),
                Vector((0.075, hy + 0.135, hz + 0.192)),
                Vector((0.0, hy + 0.095, hz + 0.186)),
                Vector((-0.075, hy + 0.135, hz + 0.192)),
                Vector((-0.130, hy + 0.085, hz + 0.190)),
                Vector((-0.080, hy + 0.015, hz + 0.174)),
            ],
        ]
        body.loft(visor_rings, "main", cap_start="dark", cap_end="main")
        # Sharp swept-back horseshoe-crab wing tips + central dorsal ridge + dorsal eye slits
        for side in (1, -1):
            L.curved_blade(
                body,
                (0.18 * side, hy - 0.02, hz + 0.068),
                (0.39 * side, hy + 0.15, hz + 0.145),
                (0.56 * side, hy + 0.38, hz + 0.275),
                0.155,
                0.165,
                0.048,
                "main",
                "dark",
                up_hint=Vector((0, 0, 1)),
            )
            body.sphere((0.115 * side, hy - 0.095, hz + 0.128), 0.028, 0.042, 0.014, "dark", segs=8, rings=4)
        L.curved_blade(
            body,
            (0.0, hy - 0.16, hz + 0.085),
            (0.0, hy - 0.02, hz + 0.172),
            (0.0, hy + 0.14, hz + 0.192),
            0.038,
            0.032,
            0.022,
            "dark",
            "main",
            up_hint=Vector((0, 0, 1)),
        )

    # Sleek segmented chitinous brown-and-cream abdominal armor plates (strictly symmetric)
    body.tag = "body"
    hip_z, top_z = 0.28, 0.73
    segs = 14
    torso = core.Sec(
        [
            (hip_z - 0.03, 0.06, 0.155, 0.132, 0.152),
            (hip_z + 0.10, 0.03, 0.140, 0.128, 0.134),
            (hip_z + 0.20, -0.01, 0.192, 0.158, 0.162),
            (hip_z + 0.30, -0.035, 0.258, 0.195, 0.192),
            (top_z - 0.06, -0.08, 0.232, 0.180, 0.180),
            (top_z, -0.11, 0.122, 0.102, 0.112),
        ],
        pf=0.88,
        pb=1.0,
    )
    front_i = {0, 1, 12, 13}
    body.loft(
        [torso.ring(z, segs) for z in torso.z],
        lambda k, i: "plate" if (i in front_i and k >= 1) else "dark",
        cap_start="dark",
        cap_end="dark",
    )
    # Crisp symmetric segmented abdominal chitin ridges on front
    for pz, pw in ((0.35, 0.115), (0.43, 0.138), (0.51, 0.162), (0.59, 0.152)):
        cy_p, _, ryf_p, _ = torso.at(pz)
        body.sphere((0.0, cy_p - ryf_p * 0.72, pz), pw, 0.055, 0.032, "plate", segs=12, rings=5)

    L.neck_bridge(body, (0.0, -0.10, top_z - 0.02), 0.11, 0.10, head_c, (1, 1, 1), "dark", pal_front="plate", head_r=head_r)
    with L.mat_slot(body, "gloss"):
        body.sphere((0.0, 0.07, 0.54), 0.225, 0.145, 0.205, "dark", segs=12, rings=7)
        for sz in (0.43, 0.54, 0.65):
            L.curved_blade(
                body,
                (0.0, 0.15, sz),
                (0.0, 0.25, sz + 0.05),
                (0.0, 0.34, sz + 0.12),
                0.054,
                0.042,
                0.024,
                "main",
                "dark",
                up_hint=Vector((1, 0, 0)),
            )

    # Armored brown mantis forearms + HUGE thick razor-curved glossy ivory scythe blades
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.24 * side, -0.04, 0.66))
        el = Vector((0.39 * side, -0.09, 0.55))
        wr = Vector((0.36 * side, -0.27, 0.62))
        body.sphere(sh + Vector((0.0, 0.0, 0.015)), 0.090, 0.078, 0.072, "dark", segs=10, rings=5)
        L.catmull_tube(
            body,
            [sh, el, wr],
            [(0.056, 0.052), (0.054, 0.048), (0.048, 0.044)],
            segs=9,
            samples=2,
            pal_fn="main",
            cap_start="dark",
            cap_end="dark",
        )
        # Armored mantis elbow spur & forearm crest
        L.curved_blade(
            body,
            el + Vector((0.01 * side, 0.02, -0.01)),
            el + Vector((0.07 * side, 0.09, 0.02)),
            el + Vector((0.10 * side, 0.17, 0.07)),
            0.064,
            0.048,
            0.028,
            "dark",
            "main",
            up_hint=Vector((0, 0, 1)),
        )
        # HUGE thick razor-curved glossy ivory scythe blade angled so broad face reads from BOTH front & 3/4!
        with L.mat_slot(body, "gloss"):
            L.curved_blade(
                body,
                wr + Vector((0.0, 0.02, 0.02)),
                wr + Vector((0.11 * side, -0.28, 0.05)),
                wr + Vector((-0.04 * side, -0.56, -0.52)),
                0.155,
                0.195,
                0.062,
                "scythe",
                "spine",
                up_hint=Vector((0.55 * side, -0.65, 0.50)),
            )

    # Strong crouched 2-clawed raptor legs
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        fx = 0.152 * side
        body.sphere((fx * 0.90, 0.01, hip_z + 0.02), 0.098, 0.106, 0.100, "main", segs=9, rings=5)
        body.limb(
            [
                ((fx * 0.92, 0.01, hip_z + 0.01), 0.092, 0.098),
                ((fx * 1.05, -0.06, hip_z * 0.52), 0.056, 0.060),
                ((fx, 0.01, 0.040), 0.042, 0.046),
            ],
            "dark",
            segs=8,
            cap_start="main",
            cap_end="dark",
        )
        L.arched_paw(body, fx, -0.048, 0.0, 0.120, 0.175, 0.054, "main", pal_claw="horn", claw_count=2)

    # Sleek tapering curved fossil tail
    body.tag = "tail"
    L.catmull_tube(
        body,
        [(0.0, 0.14, 0.30), (0.0, 0.38, 0.24), (0.0, 0.66, 0.31), (0.0, 0.84, 0.42)],
        [(0.070, 0.064), (0.048, 0.046), (0.026, 0.024), (0.008, 0.008)],
        segs=8,
        samples=2,
        pal_fn="dark",
        cap_start="dark",
        cap_end="dark",
    )

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.10, top_z)),
        ("Head", "Body", (0.0, -0.10, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.30), (0.0, 0.64, 0.34)),
        ("Arm.L", "Body", (0.20, -0.04, 0.66), (0.34, -0.27, 0.62)),
        ("Arm.R", "Body", (-0.20, -0.04, 0.66), (-0.34, -0.27, 0.62)),
        ("Leg.L", "Root", (0.14, 0.0, hip_z), (0.14, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.14, 0.0, hip_z), (-0.14, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 15. AERODACTYL (#142) — Fierce pterosaur jaw/crest + jagged wings with teal underside
# --------------------------------------------------------------------------------------
def build_aerodactyljoe_ob(spec: dict):
    """Aerodactyl with swept horns, jagged wings with teal underside, and barbed tail."""
    head_c = (0.0, -0.24, 0.73)
    head_r = (0.150, 0.165, 0.125)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={"claw": "#ece6dc", "teal": "#2d9b9b"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
    )
    body.tag = "head"
    hy, hz = head_c[1], head_c[2]
    for side in (1, -1):
        L.curved_blade(
            body,
            (0.068 * side, hy - 0.02, hz + head_r[2] * 0.32),
            (0.128 * side, hy + 0.24, hz + head_r[2] * 0.68 + 0.08),
            (0.185 * side, hy + 0.54, hz + head_r[2] * 0.72 + 0.14),
            0.078,
            0.062,
            0.026,
            "main",
            "dark",
            up_hint=Vector((0, -0.35, 0.94)),
        )
        L.curved_blade(
            body,
            (0.022 * side, hy - head_r[1] * 0.80, hz + head_r[2] * 0.60),
            (0.078 * side, hy - head_r[1] * 0.62, hz + head_r[2] * 0.76),
            (0.118 * side, hy - head_r[1] * 0.18, hz + head_r[2] * 0.70),
            0.036,
            0.028,
            0.016,
            "dark",
            "main",
            up_hint=Vector((0, -0.3, 0.95)),
        )
    L.curved_blade(
        body,
        (0.0, hy + 0.02, hz + head_r[2] * 0.55),
        (0.0, hy + 0.24, hz + head_r[2] * 0.84 + 0.06),
        (0.0, hy + 0.44, hz + head_r[2] * 0.78 + 0.08),
        0.056,
        0.044,
        0.022,
        "dark",
        "main",
        up_hint=Vector((0, -0.3, 0.95)),
    )
    jaw_rings = [
        [Vector((-0.102, hy - 0.05, hz - 0.056)), Vector((0.102, hy - 0.05, hz - 0.056)), Vector((0.110, hy - 0.04, hz - 0.108)), Vector((0.0, hy - 0.04, hz - 0.150)), Vector((-0.110, hy - 0.04, hz - 0.108))],
        [Vector((-0.078, hy - 0.21, hz - 0.068)), Vector((0.078, hy - 0.21, hz - 0.068)), Vector((0.084, hy - 0.20, hz - 0.118)), Vector((0.0, hy - 0.20, hz - 0.148)), Vector((-0.084, hy - 0.20, hz - 0.118))],
        [Vector((-0.048, hy - 0.37, hz - 0.080)), Vector((0.048, hy - 0.37, hz - 0.080)), Vector((0.052, hy - 0.36, hz - 0.118)), Vector((0.0, hy - 0.36, hz - 0.136)), Vector((-0.052, hy - 0.36, hz - 0.118))],
        [Vector((-0.016, hy - 0.52, hz - 0.092)), Vector((0.016, hy - 0.52, hz - 0.092)), Vector((0.018, hy - 0.51, hz - 0.114)), Vector((0.0, hy - 0.51, hz - 0.124)), Vector((-0.018, hy - 0.51, hz - 0.114))],
    ]
    body.loft(jaw_rings, lambda k, i: "dark" if i in (2, 3, 4) else "main", cap_start="main", cap_end="main")
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            for dy_t, dx_t, h_t in ((0.13, 0.072, 0.036), (0.23, 0.056, 0.036), (0.33, 0.040, 0.032), (0.43, 0.024, 0.026)):
                body.cone((dx_t * side, hy - dy_t, hz - 0.074), (dx_t * 0.92 * side, hy - dy_t - 0.014, hz - 0.074 + h_t), 0.013, "claw", segs=4)

    body.tag = "body"
    hip_z, top_z = 0.25, 0.62
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.11, 0.145, 0.135, 0.155),
            (hip_z + 0.12, 0.02, 0.215, 0.195, 0.205),
            (hip_z + 0.25, -0.09, 0.205, 0.190, 0.185),
            (top_z, -0.18, 0.112, 0.105, 0.115),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso.ring(z, 12) for z in torso.z], "main", cap_start="main", cap_end="main")
    L.neck_bridge(body, (0.0, -0.17, top_z - 0.02), 0.105, 0.100, head_c, (1, 1, 1), "main", head_r=head_r)

    # Jagged pterosaur wings with crisp teal underside membrane
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.155 * side, -0.05, 0.54), 0.068, 0.068, 0.068, "dark", segs=8, rings=5)
        L.bat_wing(
            body,
            side,
            tag,
            shoulder=(0.16, -0.05, 0.54),
            elbow=(0.58, 0.05, 0.90),
            tip=(1.54, 0.24, 1.22),
            bottom_pts=[
                (1.26, 0.26, 0.74),
                (1.06, 0.26, 0.42),
                (0.82, 0.22, 0.56),
                (0.62, 0.18, 0.34),
                (0.41, 0.14, 0.48),
                (0.23, 0.08, 0.30),
            ],
            pal_strut="main",
            pal_mem="wing",
            pal_mem_back="teal",
            thumb_claw=True,
        )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.125 * side, 0.04, hip_z + 0.02), 0.086, 0.095, 0.092, "main", segs=8, rings=5)
        L.biped_leg(body, side, tag, 0.135, hip_z, 0.062, 0.034, "main", "dark", pal_claw="claw", claw_count=3, foot_size=(0.115, 0.160, 0.048))

    body.tag = "tail"
    t_pts = [(0.0, 0.17, 0.27), (0.0, 0.50, 0.23), (0.0, 0.86, 0.36), (0.0, 1.16, 0.60)]
    L.catmull_tube(body, t_pts, [(0.072, 0.068), (0.050, 0.048), (0.035, 0.033), (0.022, 0.022)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
    body.bevel_plate([(0.0, 1.08, 0.55), (0.28, 1.02, 0.48), (0.0, 1.44, 0.78), (-0.28, 1.02, 0.48)], 0.040, "main", "dark", "dark", bevel=0.18)

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.18, top_z)),
        ("Head", "Body", (0.0, -0.18, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, 0.27), (0.0, 1.04, 0.54)),
        ("Arm.L", "Body", (0.16, -0.05, 0.54), (1.22, 0.24, 1.00)),
        ("Arm.R", "Body", (-0.16, -0.05, 0.54), (-1.22, 0.24, 1.00)),
        ("Leg.L", "Root", (0.13, 0.0, hip_z), (0.13, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.13, 0.0, hip_z), (-0.13, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


# --------------------------------------------------------------------------------------
# 16. SNORLAX (#143) — Huge round belly + cream face-patch + clawed feet
# --------------------------------------------------------------------------------------
def build_snorlaxjoe_ob(spec: dict):
    """Snorlax with huge round cream belly, cream face-patch, and clawed feet."""
    return L.build_snorlax_late(spec)


# --------------------------------------------------------------------------------------
# 17-19. LEGENDARY BIRDS (#144-#146) — Dramatic swept wingspans, matte flat tones
# --------------------------------------------------------------------------------------
def build_articunojoe_ob(spec: dict):
    """Articuno with 3-crest ice crown, dramatic wingspan, and flowing icy ribbon tail."""
    return L.build_articunojoe(spec)


def build_zapdosjoe_ob(spec: dict):
    """Zapdos with jagged layered electric wings/tail and spiky crest."""
    return L.build_zapdosjoe(spec)


def build_moltresjoe_ob(spec: dict):
    """Moltres with layered flat-shaded matte flame wings, crest, and tail."""
    return L.build_moltresjoe(spec)


# --------------------------------------------------------------------------------------
# 20-21. DRATINI & DRAGONAIR (#147-#148) — Graceful S-coiled azure serpents + pearls
# --------------------------------------------------------------------------------------
def build_dratinijoe_ob(spec: dict):
    """Adorable plump S-coiled baby sky-blue dragon matching Gen-1 Dratini:
    broad expressive ground S-coil with continuous symmetric cream belly, rounded head
    with white snout-tip & brow gem, and sculpted cupped white cheek wing-ears.
    """
    head_c = (0.04, -0.12, 0.72)
    head_r = (0.165, 0.155, 0.142)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "sky": "#6d9ee8",
            "sky_dk": "#4b79c6",
            "cream": "#f4f6fa",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="sky",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Cute plump white snout nose neatly below Joe's chin + crisp white forehead oval crest
        body.sphere((head_c[0], head_c[1] - head_r[1] * 0.64, head_c[2] - head_r[2] * 0.74), 0.076, 0.056, 0.036, "cream", segs=10, rings=6)
        body.sphere((head_c[0], head_c[1] - head_r[1] * 0.78, head_c[2] + head_r[2] * 0.76), 0.032, 0.020, 0.034, "cream", segs=8, rings=5)
        # Sculpted curled white cheek wing-fins (3 overlapping cupped petals per side)
        for side in (1, -1):
            body.sphere((head_c[0] + 0.135 * side, head_c[1] + 0.02, head_c[2] + 0.01), 0.042, 0.038, 0.052, "cream", segs=8, rings=5)
            for dz_f, span_f, up_f, w0, w1 in (
                (0.055, 0.26, 0.12, 0.062, 0.088),
                (-0.005, 0.21, 0.06, 0.056, 0.078),
                (-0.058, 0.15, 0.00, 0.044, 0.060),
            ):
                L.curved_blade(
                    body,
                    (head_c[0] + 0.130 * side, head_c[1] + 0.02, head_c[2] + dz_f),
                    (head_c[0] + (0.145 + span_f * 0.55) * side, head_c[1] + 0.06, head_c[2] + dz_f + up_f * 0.65),
                    (head_c[0] + (0.145 + span_f) * side, head_c[1] + 0.11, head_c[2] + dz_f + up_f),
                    w0,
                    w1,
                    0.020,
                    "cream",
                    "cream",
                    up_hint=Vector((0, 1, 0)),
                )

    # Plump, graceful sweeping S-coiled dragon body resting solidly at ground z=0.115
    z_c = 0.118
    ctrl = [
        (0.46, 0.42, z_c + 0.08),
        (0.42, 0.14, z_c),
        (0.16, -0.04, z_c),
        (-0.22, 0.04, z_c + 0.01),
        (-0.34, 0.30, z_c + 0.04),
        (-0.14, 0.38, 0.25),
        (0.10, 0.24, 0.40),
        (0.08, 0.05, 0.54),
        (0.04, -0.07, 0.65),
    ]
    rads = [0.024, 0.072, 0.112, 0.126, 0.124, 0.116, 0.104, 0.092, 0.082]

    def drat_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        t_up = core.smooth(0.20, 0.46, center.z)
        b_dir = Vector((0.0, -0.58 - 0.42 * t_up, -0.80 * (1.0 - t_up))).normalized()
        if nrm.dot(b_dir) > 0.26:
            return "cream"
        return "sky"

    pts, _ = L.catmull_tube(
        body,
        ctrl,
        rads,
        segs=14,
        samples=3,
        tag_fn=lambda t: "tail" if t < 0.36 else "body",
        cap_start="sky",
        cap_end="sky",
        pal_pos_fn=drat_pal,
    )
    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) >= 0.36)
    p_seam = tuple(pts[seam_i])
    w_seam = L._curve_arc_weight_fn(pts, seam_i, half_w=0.20, b_lo="Tail", b_hi="Body")

    bones = [
        ("Root", None, (0.0, 0.16, z_c), (0.0, 0.16, 0.26)),
        ("Body", "Root", p_seam, (0.04, -0.07, 0.65)),
        ("Head", "Body", (0.04, -0.07, 0.65), (head_c[0], head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", p_seam, ctrl[0]),
        ("Arm.L", "Body", (0.14, 0.02, 0.46), (0.24, -0.02, 0.44)),
        ("Arm.R", "Body", (-0.08, 0.02, 0.46), (-0.18, -0.02, 0.44)),
        ("Leg.L", "Root", (0.18, 0.10, z_c), (0.18, 0.10, 0.02)),
        ("Leg.R", "Root", (-0.18, 0.10, z_c), (-0.18, 0.10, 0.02)),
    ]
    L.finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="serpent",
        face_target=head_c,
        weight_overrides={"body": w_seam, "tail": w_seam},
    )


def build_dragonairjoe_ob(spec: dict):
    """Regal, graceful S-coiled cerulean serpent matching Gen-1 Dragonair:
    broad sweeping coiled base & centered swan-neck, ivory forehead horn, feathered white
    wing-ears, faceted sapphire throat pearl, and twin sapphire crystal tail pearls.
    """
    head_c = (0.0, -0.13, 1.00)
    head_r = (0.148, 0.142, 0.128)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "azure": "#5c92e4",
            "azure_dk": "#3a6cc2",
            "cream": "#f4f7fc",
            "horn": "#f8f5ec",
            "orb": "#2264dc",
            "orb_hi": "#62a8ff",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="azure",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        body.sphere((head_c[0], head_c[1] - head_r[1] * 0.56, head_c[2] - head_r[2] * 0.76), 0.062, 0.046, 0.028, "cream", segs=10, rings=5)
        body.sphere((head_c[0], head_c[1] - 0.052, head_c[2] + head_r[2] * 0.72), 0.036, 0.036, 0.018, "cream", segs=8, rings=4)
    with L.mat_slot(body, "gloss"):
        body.cone(
            (head_c[0], head_c[1] - 0.046, head_c[2] + head_r[2] * 0.72),
            (head_c[0], head_c[1] - 0.145, head_c[2] + head_r[2] * 0.72 + 0.21),
            0.030,
            "horn",
            segs=8,
        )
    # Lush sweeping feathery white wing-ears arcing gracefully upward behind temples
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere((head_c[0] + 0.118 * side, head_c[1] + 0.02, head_c[2] + 0.02), 0.044, 0.038, 0.052, "cream", segs=8, rings=5)
            for idx_w, (dz_w, span_w, up_w, w0, w1) in enumerate((
                (0.095, 0.42, 0.22, 0.064, 0.090),
                (0.030, 0.34, 0.14, 0.060, 0.082),
                (-0.028, 0.24, 0.06, 0.050, 0.068),
                (-0.075, 0.15, -0.01, 0.038, 0.048),
            )):
                L.curved_blade(
                    body,
                    (head_c[0] + 0.116 * side, head_c[1] + 0.02, head_c[2] + dz_w),
                    (head_c[0] + (0.140 + span_w * 0.55) * side, head_c[1] + 0.08, head_c[2] + dz_w + up_w * 0.58),
                    (head_c[0] + (0.140 + span_w) * side, head_c[1] + 0.15, head_c[2] + dz_w + up_w),
                    w0,
                    w1,
                    0.018,
                    "cream",
                    "cream",
                    up_hint=Vector((0, 1, 0)),
                )

    # Graceful sweeping S-coiled dragon silhouette (broad base coil + centered upper chest/neck + raised tail tip!)
    z_c = 0.110
    ctrl = [
        (0.52, 0.40, 0.56),
        (0.48, 0.30, 0.25),
        (0.30, 0.12, z_c),
        (-0.04, -0.02, z_c),
        (-0.34, 0.16, z_c + 0.02),
        (-0.28, 0.44, 0.20),
        (-0.04, 0.42, 0.44),
        (0.00, 0.22, 0.66),
        (0.00, 0.02, 0.84),
        (0.00, -0.09, 0.94),
    ]
    rads = [0.024, 0.056, 0.098, 0.120, 0.120, 0.112, 0.100, 0.088, 0.076, 0.068]

    def dair_pal(_k, _i, center: Vector, pos: Vector) -> str:
        # Keep the raised tail tip azure so the twin sapphire pearls pop cleanly
        if center.x > 0.38 and center.z > 0.24:
            return "azure"
        nrm = (pos - center).normalized()
        t_up = core.smooth(0.20, 0.50, center.z)
        b_dir = Vector((0.0, -0.58 - 0.42 * t_up, -0.80 * (1.0 - t_up))).normalized()
        if nrm.dot(b_dir) > 0.26:
            return "cream"
        return "azure"

    pts, _ = L.catmull_tube(
        body,
        ctrl,
        rads,
        segs=14,
        samples=3,
        tag_fn=lambda t: "tail" if t < 0.38 else "body",
        cap_start="azure",
        cap_end="azure",
        pal_pos_fn=dair_pal,
    )
    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) >= 0.38)
    p_seam = tuple(pts[seam_i])
    w_seam = L._curve_arc_weight_fn(pts, seam_i, half_w=0.22, b_lo="Tail", b_hi="Body")

    # Gleaming faceted sapphire-blue throat crystal pearl + twin sapphire tail crystal pearls!
    with L.mat_slot(body, "gloss"):
        body.tag = "body"
        # Throat pearl collar centered cleanly right below the chin on the upper neck
        body.sphere((0.0, -0.06, 0.82), 0.078, 0.076, 0.078, "orb", segs=12, rings=7)
        body.sphere((0.0, -0.10, 0.84), 0.034, 0.030, 0.034, "orb_hi", segs=8, rings=4)
        # Twin faceted sapphire crystal orbs embedded seamlessly along the raised tail tip
        body.tag = "tail"
        for idx_o, orb_r in ((1, 0.056), (3, 0.064)):
            op = pts[min(len(pts) - 1, idx_o)]
            body.sphere(op, orb_r, orb_r, orb_r, "orb", segs=10, rings=6)

    bones = [
        ("Root", None, (0.0, 0.16, z_c), (0.0, 0.16, 0.28)),
        ("Body", "Root", p_seam, (0.0, -0.09, 0.94)),
        ("Head", "Body", (0.0, -0.09, 0.94), (head_c[0], head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", p_seam, ctrl[0]),
        ("Arm.L", "Body", (0.12, 0.10, 0.66), (0.22, 0.04, 0.64)),
        ("Arm.R", "Body", (-0.12, 0.10, 0.66), (-0.22, 0.04, 0.64)),
        ("Leg.L", "Root", (0.20, 0.12, z_c), (0.20, 0.12, 0.02)),
        ("Leg.R", "Root", (-0.20, 0.12, z_c), (-0.20, 0.12, 0.02)),
    ]
    L.finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="serpent",
        face_target=head_c,
        weight_overrides={"body": w_seam, "tail": w_seam},
    )


# --------------------------------------------------------------------------------------
# 22. MEW (#151) — Whimsical floating psychic-kitten pose + big curled paws + bulb tail
# --------------------------------------------------------------------------------------
def build_mewjoe_ob(spec: dict):
    """Iconic whimsical floating pastel-pink kitten matching Gen-1 Mew:
    curved hovering S-arch torso, rounded cat ears with soft inner facets, dainty chest
    forepaws, oversized curled oval floating hind paws, and long sweeping teardrop tail.
    """
    head_c = (0.0, -0.15, 0.72)
    head_r = (0.162, 0.150, 0.132)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "pink": "#f7acc6",
            "pink_hi": "#fde4ee",
            "pink_dk": "#d880a0",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="pink",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )

    # Cute rounded triangular cat ears (proportional kitten ears, not tall bunny ears!)
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            L.curved_blade(
                body,
                (0.082 * side, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.44),
                (0.145 * side, head_c[1] + 0.030, head_c[2] + head_r[2] * 0.80 + 0.045),
                (0.172 * side, head_c[1] + 0.042, head_c[2] + head_r[2] * 0.86 + 0.088),
                0.086,
                0.070,
                0.034,
                "pink",
                "pink_dk",
                up_hint=Vector((0, -1, 0.25)),
            )
            body.sphere((0.125 * side, head_c[1] + 0.008, head_c[2] + head_r[2] * 0.74 + 0.025), 0.028, 0.015, 0.034, "pink_hi", segs=7, rings=4)

    # Graceful curved hovering feline S-arch torso (14-seg crisp flat-shaded facets!)
    body.tag = "body"
    hip_z, top_z = 0.36, 0.62
    mew_sec = core.Sec(
        [
            (hip_z - 0.04, 0.065, 0.132, 0.124, 0.132),
            (hip_z + 0.04, 0.035, 0.168, 0.158, 0.165),
            (hip_z + 0.13, -0.010, 0.146, 0.138, 0.144),
            (top_z - 0.05, -0.065, 0.114, 0.108, 0.114),
            (top_z, -0.105, 0.088, 0.084, 0.088),
        ],
        pf=0.94,
        pb=1.0,
    )
    body.loft([mew_sec.ring(z, 14) for z in mew_sec.z], "pink", cap_start="pink", cap_end="pink")
    L.neck_bridge(body, (0.0, -0.095, top_z - 0.02), 0.086, 0.080, head_c, (1, 1, 1), "pink", head_r=head_r)

    # Dainty little forepaws posed gently near the chest (clean shoulder sockets!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.100 * side, -0.068, 0.545))
        body.sphere(sh, 0.040, 0.038, 0.038, "pink", segs=8, rings=5)
        body.tag = tag
        el = Vector((0.145 * side, -0.145, 0.485))
        paw = Vector((0.088 * side, -0.215, 0.475))
        L.catmull_tube(
            body,
            [sh, el, paw],
            [(0.034, 0.032), (0.027, 0.026), (0.026, 0.024)],
            segs=8,
            samples=2,
            pal_fn="pink",
            cap_start="pink",
            cap_end="pink",
        )
        body.sphere(paw, 0.030, 0.034, 0.024, "pink_hi", segs=8, rings=5)

    # Iconic plump rounded Mew thighs + BIG elongated curled oval hovering hind paws!
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        # Plump rounded haunch cleanly seated into hips
        body.sphere((0.128 * side, 0.042, 0.370), 0.104, 0.108, 0.114, "pink", segs=12, rings=7)
        # Curled floating lower leg
        L.catmull_tube(
            body,
            [
                (0.132 * side, 0.040, 0.345),
                (0.172 * side, -0.020, 0.220),
                (0.155 * side, -0.080, 0.145),
            ],
            [(0.068, 0.066), (0.046, 0.044), (0.050, 0.046)],
            segs=10,
            samples=2,
            pal_fn="pink",
            cap_start="pink",
            cap_end="pink",
        )
        # Big signature oval Mew hind paw sweeping gracefully down-and-forward
        L.catmull_tube(
            body,
            [
                (0.152 * side, -0.060, 0.155),
                (0.156 * side, -0.155, 0.095),
                (0.152 * side, -0.265, 0.048),
            ],
            [(0.066, 0.046), (0.088, 0.056), (0.064, 0.038)],
            segs=12,
            samples=2,
            pal_fn=lambda k, i: "pink_hi" if i in (0, 1, 11) else "pink",
            cap_start="pink",
            cap_end="pink",
        )
        for tx_o in (-0.030, 0.0, 0.030):
            body.sphere((0.152 * side + tx_o, -0.295, 0.044), 0.022, 0.030, 0.018, "pink_hi", segs=6, rings=4)

    # Signature sweeping slender pink ribbon-tail arcing gracefully behind & high overhead into a seamless ovoid bulb!
    body.tag = "tail"
    t_ctrl = [
        (0.0, 0.16, 0.36),
        (0.16, 0.42, 0.32),
        (0.30, 0.56, 0.58),
        (0.18, 0.46, 0.90),
        (-0.08, 0.28, 1.08),
        (-0.26, 0.08, 1.06),
        (-0.34, -0.02, 1.02),
    ]
    L.catmull_tube(
        body,
        t_ctrl,
        [(0.034, 0.034), (0.024, 0.024), (0.020, 0.020), (0.022, 0.022), (0.026, 0.024), (0.044, 0.036), (0.064, 0.046)],
        segs=8,
        samples=3,
        pal_fn=lambda k, _i: "pink_hi" if k >= 15 else "pink",
        cap_start="pink",
        cap_end="pink_hi",
    )
    body.sphere(t_ctrl[-1], 0.068, 0.076, 0.048, "pink_hi", segs=10, rings=6)

    bones = [
        ("Root", None, (0.0, 0.0, 0.18), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.36), (0.16, 0.46, 0.84)),
        ("Arm.L", "Body", (0.10, -0.07, 0.54), (0.09, -0.22, 0.47)),
        ("Arm.R", "Body", (-0.10, -0.07, 0.54), (-0.09, -0.22, 0.47)),
        ("Leg.L", "Root", (0.13, 0.04, 0.36), (0.15, -0.18, 0.06)),
        ("Leg.R", "Root", (-0.13, 0.04, 0.36), (-0.15, -0.18, 0.06)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="hover", face_target=head_c)


OVERHAUL_B_BUILDERS: dict[str, callable] = {
    "pinsirjoe": build_pinsirjoe_ob,
    "taurosjoe": build_taurosjoe_ob,
    "gyaradosjoe": build_gyaradosjoe_ob,
    "dittojoe": build_dittojoe_ob,
    "eeveejoe": build_eeveelution_ob,
    "vaporeonjoe": build_eeveelution_ob,
    "jolteonjoe": build_eeveelution_ob,
    "flareonjoe": build_eeveelution_ob,
    "porygonjoe": build_porygonjoe_ob,
    "omanytejoe": build_ammonite_ob,
    "omastarjoe": build_ammonite_ob,
    "kabutojoe": build_kabutojoe_ob,
    "kabutopsjoe": build_kabutopsjoe_ob,
    "aerodactyljoe": build_aerodactyljoe_ob,
    "snorlaxjoe": build_snorlaxjoe_ob,
    "articunojoe": build_articunojoe_ob,
    "zapdosjoe": build_zapdosjoe_ob,
    "moltresjoe": build_moltresjoe_ob,
    "dratinijoe": build_dratinijoe_ob,
    "dragonairjoe": build_dragonairjoe_ob,
    "mewjoe": build_mewjoe_ob,
}
