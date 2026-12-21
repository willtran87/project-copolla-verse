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
    """Unmistakable crisp geometric angular origami cyber-duck Porygon:
    bold faceted angular prism pink head cleanly framing Joe's face + sharp protruding
    geometric pink origami beak integrated directly into the lower jaw below Joe's chin,
    sleek sharp-chamfered crimson-pink & electric-cyan angular wedge torso, sleek angled
    cyan geometric prism feet, and a sharp upward-pointing angular cyan prism tail.
    """
    head_c = (0.0, -0.140, 0.685)
    flush_c = (0.0, -0.205, 0.685)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "pink": "#ef527b",
            "pink_hi": "#ff85a6",
            "pink_dk": "#b82d52",
            "cyan": "#32c8dc",
            "cyan_hi": "#72efff",
            "cyan_dk": "#188fa3",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=(0.145, 0.025, 0.125),
        flush_scale=(0.82, 0.78),
        flush_tag="head",
        flush_rim="pink_dk",
        flush_rim_width=0.009,
        flush_protrude=0.005,
    )

    def _pory_ring(pts_2d, z_val, y_off=0.0, sx=1.0, sy=1.0):
        return [Vector((x * sx, y * sy + y_off, z_val)) for (x, y) in pts_2d]

    # 1. Bold angular origami-prism pink head cleanly framing Joe's face + integrated pink wedge beak
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        hy, hz = head_c[1], head_c[2]
        # Crisp 8-vertex angular hexagonal-chamfer prism head; front wall sits at y=hy-0.090=-0.230
        # so Joe's flush face plate seats 100% flush; jaw extends down to hz-0.148=0.537 so the
        # beak emerges seamlessly from the lower front head!
        head_rings = [
            # Lower jaw floor (seals around top of neck & lower beak keel)
            [
                Vector((-0.096, hy - 0.080, hz - 0.148)), Vector((0.096, hy - 0.080, hz - 0.148)),
                Vector((0.132, hy - 0.015, hz - 0.140)), Vector((0.126, hy + 0.092, hz - 0.118)),
                Vector((0.074, hy + 0.186, hz - 0.086)), Vector((-0.074, hy + 0.186, hz - 0.086)),
                Vector((-0.126, hy + 0.092, hz - 0.118)), Vector((-0.132, hy - 0.015, hz - 0.140)),
            ],
            # Chin / beak-root transition ridge
            [
                Vector((-0.116, hy - 0.092, hz - 0.096)), Vector((0.116, hy - 0.092, hz - 0.096)),
                Vector((0.156, hy - 0.015, hz - 0.088)), Vector((0.148, hy + 0.105, hz - 0.064)),
                Vector((0.086, hy + 0.215, hz - 0.028)), Vector((-0.086, hy + 0.215, hz - 0.028)),
                Vector((-0.148, hy + 0.105, hz - 0.064)), Vector((-0.156, hy - 0.015, hz - 0.088)),
            ],
            # Mid-face wall (wide bold angular cheek silhouette framing Joe's face)
            [
                Vector((-0.128, hy - 0.090, hz - 0.032)), Vector((0.128, hy - 0.090, hz - 0.032)),
                Vector((0.168, hy - 0.015, hz - 0.022)), Vector((0.160, hy + 0.115, hz + 0.002)),
                Vector((0.092, hy + 0.235, hz + 0.034)), Vector((-0.092, hy + 0.235, hz + 0.034)),
                Vector((-0.160, hy + 0.115, hz + 0.002)), Vector((-0.168, hy - 0.015, hz - 0.022)),
            ],
            # Upper brow crease (sharp origami ridge above Joe's forehead)
            [
                Vector((-0.124, hy - 0.088, hz + 0.082)), Vector((0.124, hy - 0.088, hz + 0.082)),
                Vector((0.162, hy - 0.010, hz + 0.092)), Vector((0.152, hy + 0.122, hz + 0.122)),
                Vector((0.086, hy + 0.242, hz + 0.154)), Vector((-0.086, hy + 0.242, hz + 0.154)),
                Vector((-0.152, hy + 0.122, hz + 0.122)), Vector((-0.162, hy - 0.010, hz + 0.092)),
            ],
            # Sharp flat-slanted origami crown roof (rising cleanly to rear peak!)
            [
                Vector((-0.080, hy - 0.022, hz + 0.126)), Vector((0.080, hy - 0.022, hz + 0.126)),
                Vector((0.114, hy + 0.036, hz + 0.138)), Vector((0.110, hy + 0.145, hz + 0.168)),
                Vector((0.056, hy + 0.228, hz + 0.186)), Vector((-0.056, hy + 0.228, hz + 0.186)),
                Vector((-0.110, hy + 0.145, hz + 0.168)), Vector((-0.114, hy + 0.036, hz + 0.138)),
            ],
        ]

        def _pory_head_pal(k: int, i: int) -> str:
            sym_i = min(i, 8 - i)
            if k >= 3:
                return "pink_hi" if sym_i <= 2 else "pink"
            if k <= 1 or sym_i >= 3:
                return "pink_dk"
            return "pink_hi" if sym_i == 0 else "pink"

        body.loft(head_rings, _pory_head_pal, cap_start="pink_dk", cap_end="pink_hi")

        # Crisp flat geometric origami cheek panels, jaw plates, temple bevels & rear facets
        for side in (1, -1):
            cheek_plate = [
                Vector((0.156 * side, hy - 0.012, hz + 0.072)),
                Vector((0.148 * side, hy + 0.112, hz + 0.102)),
                Vector((0.144 * side, hy + 0.105, hz - 0.018)),
                Vector((0.154 * side, hy - 0.015, hz - 0.044)),
            ]
            body.bevel_plate(cheek_plate, Vector((-0.026 * side, 0.0, 0.0)), "pink_hi", "pink", "pink_dk", bevel=0.07)
            jaw_plate = [
                Vector((0.146 * side, hy - 0.015, hz - 0.050)),
                Vector((0.138 * side, hy + 0.095, hz - 0.026)),
                Vector((0.122 * side, hy + 0.088, hz - 0.114)),
                Vector((0.128 * side, hy - 0.015, hz - 0.134)),
            ]
            body.bevel_plate(jaw_plate, Vector((-0.022 * side, 0.0, 0.0)), "pink", "pink_dk", "pink_dk", bevel=0.06)
            temple_facet = [
                Vector((0.118 * side, hy - 0.086, hz + 0.078)),
                Vector((0.154 * side, hy - 0.012, hz + 0.088)),
                Vector((0.110 * side, hy + 0.034, hz + 0.132)),
                Vector((0.076 * side, hy - 0.020, hz + 0.124)),
            ]
            body.bevel_plate(temple_facet, Vector((-0.020 * side, 0.018, -0.020)), "pink_hi", "pink", "pink_dk", bevel=0.06)
            rear_cheek = [
                Vector((0.148 * side, hy + 0.120, hz + 0.108)),
                Vector((0.084 * side, hy + 0.236, hz + 0.140)),
                Vector((0.088 * side, hy + 0.230, hz + 0.034)),
                Vector((0.152 * side, hy + 0.112, hz + 0.002)),
            ]
            body.bevel_plate(rear_cheek, Vector((-0.022 * side, -0.018, 0.0)), "pink", "pink_dk", "pink_dk", bevel=0.06)

        crown_plate = [
            Vector((-0.076, hy - 0.018, hz + 0.125)),
            Vector((0.076, hy - 0.018, hz + 0.125)),
            Vector((0.102, hy + 0.132, hz + 0.170)),
            Vector((0.050, hy + 0.222, hz + 0.192)),
            Vector((-0.050, hy + 0.222, hz + 0.192)),
            Vector((-0.102, hy + 0.132, hz + 0.170)),
        ]
        body.bevel_plate(crown_plate, Vector((0.0, 0.0, -0.026)), "pink_hi", "pink", "pink_dk", bevel=0.06)
        brow_plate = [
            Vector((-0.116, hy - 0.088, hz + 0.080)),
            Vector((0.116, hy - 0.088, hz + 0.080)),
            Vector((0.078, hy - 0.022, hz + 0.126)),
            Vector((-0.078, hy - 0.022, hz + 0.126)),
        ]
        body.bevel_plate(brow_plate, Vector((0.0, 0.024, -0.020)), "pink_hi", "pink", "pink_dk", bevel=0.06)

        # Sharp protruding geometric pink origami beak integrated directly into the lower head jaw
        # Face bottom is z=0.614; beak top ridge sits cleanly at z=0.595 (-0.090 from hz=0.685) -> 1.9cm clear!
        beak_rings = [
            # Deep root seated inside lower head jaw
            [
                Vector((-0.082, hy + 0.015, hz - 0.084)), Vector((0.082, hy + 0.015, hz - 0.084)),
                Vector((0.116, hy + 0.015, hz - 0.116)), Vector((0.072, hy + 0.015, hz - 0.156)),
                Vector((0.0, hy + 0.015, hz - 0.164)), Vector((-0.072, hy + 0.015, hz - 0.156)),
                Vector((-0.116, hy + 0.015, hz - 0.116)),
            ],
            # Emerging flush from front lower head wall cleanly below Joe's chin
            [
                Vector((-0.076, hy - 0.088, hz - 0.090)), Vector((0.076, hy - 0.088, hz - 0.090)),
                Vector((0.110, hy - 0.088, hz - 0.120)), Vector((0.068, hy - 0.088, hz - 0.158)),
                Vector((0.0, hy - 0.088, hz - 0.164)), Vector((-0.068, hy - 0.088, hz - 0.158)),
                Vector((-0.110, hy - 0.088, hz - 0.120)),
            ],
            # Mid sharp origami wedge
            [
                Vector((-0.052, hy - 0.215, hz - 0.108)), Vector((0.052, hy - 0.215, hz - 0.108)),
                Vector((0.078, hy - 0.215, hz - 0.132)), Vector((0.044, hy - 0.215, hz - 0.158)),
                Vector((0.0, hy - 0.215, hz - 0.162)), Vector((-0.044, hy - 0.215, hz - 0.158)),
                Vector((-0.078, hy - 0.215, hz - 0.132)),
            ],
            # Sharp chisel origami tip
            [
                Vector((-0.024, hy - 0.335, hz - 0.124)), Vector((0.024, hy - 0.335, hz - 0.124)),
                Vector((0.036, hy - 0.335, hz - 0.138)), Vector((0.020, hy - 0.335, hz - 0.152)),
                Vector((0.0, hy - 0.335, hz - 0.154)), Vector((-0.020, hy - 0.335, hz - 0.152)),
                Vector((-0.036, hy - 0.335, hz - 0.138)),
            ],
        ]
        body.loft(
            beak_rings,
            lambda k, i: "pink_hi" if i == 0 else ("pink_dk" if i in (2, 3, 4) else "pink"),
            cap_start="pink_dk",
            cap_end="pink_hi",
        )
        beak_top = [
            Vector((-0.070, hy - 0.090, hz - 0.088)),
            Vector((0.070, hy - 0.090, hz - 0.088)),
            Vector((0.022, hy - 0.326, hz - 0.122)),
            Vector((-0.022, hy - 0.326, hz - 0.122)),
        ]
        body.bevel_plate(beak_top, Vector((0.0, 0.0, -0.018)), "pink_hi", "pink", "pink_dk", bevel=0.06)
        for side in (1, -1):
            beak_cheek = [
                Vector((0.074 * side, hy - 0.092, hz - 0.092)),
                Vector((0.106 * side, hy - 0.092, hz - 0.120)),
                Vector((0.076 * side, hy - 0.212, hz - 0.132)),
                Vector((0.050 * side, hy - 0.212, hz - 0.110)),
            ]
            body.bevel_plate(beak_cheek, Vector((-0.016 * side, 0.0, -0.012)), "pink", "pink_dk", "pink_dk", bevel=0.05)

    # 2. Sleek sharp-chamfered crimson-pink & electric-cyan angular wedge torso + neck collar
    #    Keep torso + neck as one "body" manifold ending at z=0.548 (inside head jaw z=0.537,
    #    well below face_bottom - 0.055 = 0.559 -> ZERO bone_mismatch AND ZERO animated edge tear!)
    body.tag = "body"
    hip_z, top_z = 0.135, 0.495
    with L.mat_slot(body, "matte"):
        t_prof = [
            (0.000, -0.275),
            (0.124, -0.165),
            (0.184, -0.005),
            (0.140, 0.162),
            (0.000, 0.218),
            (-0.140, 0.162),
            (-0.184, -0.005),
            (-0.124, -0.165),
        ]
        torso_rings = [
            _pory_ring(t_prof, hip_z, 0.042, 0.50, 0.52),
            _pory_ring(t_prof, 0.195, 0.022, 0.82, 0.84),
            _pory_ring(t_prof, 0.285, 0.002, 1.02, 1.02),
            _pory_ring(t_prof, 0.375, -0.015, 0.96, 0.96),
            _pory_ring(t_prof, 0.445, -0.045, 0.78, 0.78),
            _pory_ring(t_prof, top_z, -0.082, 0.54, 0.56),
        ]

        def pory_torso_pal(k: int, i: int) -> str:
            sym_i = min(i, 7 - i)
            if k <= 1:
                if sym_i == 0:
                    return "cyan_hi" if k == 1 else "cyan"
                if sym_i == 1:
                    return "cyan" if k == 1 else "cyan_dk"
                return "pink_dk"
            if k == 2:
                if sym_i == 0:
                    return "cyan_hi"
                if sym_i == 1:
                    return "cyan"
                return "pink_dk" if sym_i >= 3 else "pink"
            if k == 3:
                return "pink_hi" if sym_i <= 1 else ("pink_dk" if sym_i >= 3 else "pink")
            return "pink_hi" if sym_i <= 1 else "pink"

        body.loft(torso_rings, pory_torso_pal, cap_start="cyan_dk", cap_end="pink")

        for side in (1, -1):
            chest_half = [
                Vector((0.000, -0.318, 0.330)),
                Vector((0.120 * side, -0.186, 0.352)),
                Vector((0.112 * side, -0.176, 0.205)),
                Vector((0.000, -0.278, 0.165)),
            ]
            body.bevel_plate(chest_half, Vector((-0.024 * side, 0.062, 0.0)), "cyan_hi", "cyan_dk", "cyan", bevel=0.06)
            chest_lower = [
                Vector((0.000, -0.276, 0.168)),
                Vector((0.104 * side, -0.174, 0.205)),
                Vector((0.064 * side, -0.098, 0.145)),
                Vector((0.000, -0.112, 0.138)),
            ]
            body.bevel_plate(chest_lower, Vector((-0.018 * side, 0.045, 0.025)), "cyan", "cyan_dk", "cyan_dk", bevel=0.06)
            sh_plate = [
                Vector((0.026 * side, -0.162, 0.456)),
                Vector((0.136 * side, -0.098, 0.420)),
                Vector((0.176 * side, 0.008, 0.366)),
                Vector((0.122 * side, 0.140, 0.386)),
                Vector((0.018 * side, 0.046, 0.474)),
            ]
            body.bevel_plate(sh_plate, Vector((0.0, 0.0, -0.028)), "pink_hi", "pink", "pink_dk", bevel=0.06)
            flank_plate = [
                Vector((0.188 * side, -0.008, 0.352)),
                Vector((0.148 * side, 0.148, 0.348)),
                Vector((0.142 * side, 0.138, 0.224)),
                Vector((0.186 * side, -0.008, 0.224)),
            ]
            body.bevel_plate(flank_plate, Vector((-0.032 * side, 0.0, 0.0)), "pink", "pink_dk", "pink_dk", bevel=0.06)
            back_plate = [
                Vector((0.000, 0.188, 0.392)),
                Vector((0.126 * side, 0.142, 0.356)),
                Vector((0.116 * side, 0.148, 0.232)),
                Vector((0.000, 0.214, 0.232)),
            ]
            body.bevel_plate(back_plate, Vector((-0.018 * side, -0.045, 0.0)), "pink_dk", "pink", "pink_dk", bevel=0.06)

        # Crisp hexagonal pink neck prism seated cleanly inside lower head jaw (z<=0.548)
        neck_prof = [
            (0.000, -0.108), (0.080, -0.064), (0.084, 0.050),
            (0.000, 0.092), (-0.084, 0.050), (-0.080, -0.064),
        ]
        body.loft(
            [
                _pory_ring(neck_prof, top_z - 0.030, -0.085, 1.04, 1.04),
                _pory_ring(neck_prof, 0.515, -0.108, 0.96, 0.96),
                _pory_ring(neck_prof, 0.548, -0.120, 0.90, 0.90),
            ],
            lambda k, i: "pink_hi" if min(i, 5 - i) == 0 else ("pink_dk" if min(i, 5 - i) >= 2 else "pink"),
            cap_start="pink_dk",
            cap_end="pink",
        )

    # 3. Sleek crisp angled cyan geometric wedge-prism feet (Z=0)
    with L.mat_slot(body, "matte"):
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            ix, ox = 0.084 * side, 0.212 * side
            mx = 0.156 * side
            foot_rings = [
                # Ground sole plane (z=0.0)
                [
                    Vector((ix + 0.012 * side, -0.195, 0.0)),
                    Vector((mx * 0.96, -0.212, 0.0)),
                    Vector((ox * 0.92, -0.148, 0.0)),
                    Vector((ox * 0.96, 0.082, 0.0)),
                    Vector((mx, 0.118, 0.0)),
                    Vector((ix + 0.010 * side, 0.110, 0.0)),
                ],
                # Crisp lower wall ridge
                [
                    Vector((ix + 0.010 * side, -0.210, 0.042)),
                    Vector((mx * 0.98, -0.228, 0.036)),
                    Vector((ox, -0.158, 0.042)),
                    Vector((ox, 0.088, 0.082)),
                    Vector((mx, 0.124, 0.092)),
                    Vector((ix + 0.008 * side, 0.116, 0.096)),
                ],
                # Crisp angled upper ramp deck (inner upper hip corner seats into torso at |x|=0.082, z=0.178!)
                [
                    Vector((ix + 0.014 * side, -0.125, 0.112)),
                    Vector((mx * 0.86, -0.135, 0.096)),
                    Vector((ox * 0.84, -0.075, 0.098)),
                    Vector((ox * 0.84, 0.076, 0.148)),
                    Vector((mx * 0.90, 0.104, 0.165)),
                    Vector((ix - 0.006 * side, 0.096, 0.178)),
                ],
            ]
            if side == -1:
                for ring in foot_rings:
                    ring.reverse()
            body.loft(
                foot_rings,
                lambda k, _i: "cyan_hi" if k >= 1 else "cyan",
                cap_start="cyan_dk",
                cap_end="cyan_hi",
            )
            ramp_plate = [
                Vector((ix + 0.018 * side, -0.195, 0.044)),
                Vector((ox * 0.94, -0.148, 0.044)),
                Vector((ox * 0.82, 0.070, 0.152)),
                Vector((ix + 0.008 * side, 0.084, 0.174)),
            ]
            body.bevel_plate(ramp_plate, Vector((0.0, 0.020, -0.024)), "cyan_hi", "cyan", "cyan_dk", bevel=0.06)
            side_plate = [
                Vector((ox * 0.95, -0.145, 0.006)),
                Vector((ox * 0.95, 0.080, 0.008)),
                Vector((ox * 0.96, 0.082, 0.078)),
                Vector((ox * 0.96, -0.152, 0.038)),
            ]
            body.bevel_plate(side_plate, Vector((-0.020 * side, 0.0, 0.0)), "cyan", "cyan_dk", "cyan_dk", bevel=0.06)
            toe_plate = [
                Vector((ix + 0.014 * side, -0.198, 0.004)),
                Vector((mx * 0.96, -0.214, 0.004)),
                Vector((mx * 0.96, -0.222, 0.034)),
                Vector((ix + 0.012 * side, -0.204, 0.038)),
            ]
            body.bevel_plate(toe_plate, Vector((0.0, 0.022, 0.0)), "cyan_dk", "cyan", "cyan_dk", bevel=0.05)

        # 4. Sharp upward-pointing angular cyan prism tail
        body.tag = "tail"
        tail_rings = []
        for ty, tz, rx_t, ry_f, ry_b in (
            (0.110, 0.220, 0.092, 0.092, 0.086),
            (0.190, 0.288, 0.084, 0.088, 0.082),
            (0.270, 0.430, 0.068, 0.074, 0.068),
            (0.340, 0.590, 0.050, 0.056, 0.050),
            (0.400, 0.740, 0.030, 0.036, 0.032),
            (0.440, 0.840, 0.010, 0.014, 0.012),
        ):
            tail_rings.append([
                Vector((0.0, ty - ry_f, tz + ry_f * 0.36)),
                Vector((rx_t * 0.86, ty - ry_f * 0.10, tz + ry_f * 0.04)),
                Vector((rx_t * 0.78, ty + ry_b * 0.60, tz - ry_b * 0.24)),
                Vector((0.0, ty + ry_b, tz - ry_b * 0.42)),
                Vector((-rx_t * 0.78, ty + ry_b * 0.60, tz - ry_b * 0.24)),
                Vector((-rx_t * 0.86, ty - ry_f * 0.10, tz + ry_f * 0.04)),
            ])
        body.loft(
            tail_rings,
            lambda k, i: "cyan_hi" if (k >= 3 or min(i, 5 - i) == 0) else ("cyan_dk" if min(i, 5 - i) >= 2 else "cyan"),
            cap_start="cyan_dk",
            cap_end="cyan_hi",
        )
        for side in (1, -1):
            tail_facet = [
                Vector((0.064 * side, 0.210, 0.308)),
                Vector((0.054 * side, 0.280, 0.440)),
                Vector((0.028 * side, 0.360, 0.630)),
                Vector((0.016 * side, 0.315, 0.590)),
            ]
            body.bevel_plate(tail_facet, Vector((-0.020 * side, 0.0, 0.0)), "cyan_hi", "cyan", "cyan_dk", bevel=0.06)

    bones = [
        ("Root", None, (0.0, 0.00, 0.08), (0.0, 0.00, hip_z)),
        ("Body", "Root", (0.0, 0.00, hip_z), (0.0, -0.07, top_z)),
        ("Head", "Body", (0.0, -0.10, 0.53), (0.0, head_c[1], head_c[2] + 0.16)),
        ("Tail", "Body", (0.0, 0.18, 0.28), (0.0, 0.44, 0.83)),
        ("Arm.L", "Body", (0.14, -0.02, 0.34), (0.24, -0.02, 0.34)),
        ("Arm.R", "Body", (-0.14, -0.02, 0.34), (-0.24, -0.02, 0.34)),
        ("Leg.L", "Root", (0.09, -0.02, 0.16), (0.17, -0.05, 0.02)),
        ("Leg.R", "Root", (-0.09, -0.02, 0.16), (-0.17, -0.05, 0.02)),
    ]
    L.finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="biped",
        face_target=flush_c,
    )


# --------------------------------------------------------------------------------------
# 2. PINSIRJOE (#127) — Massive serrated ivory pincer horns + segmented beetle carapace
# --------------------------------------------------------------------------------------
def build_pinsirjoe_ob(spec: dict):
    """Fierce armored stag-beetle titan Gen-1 Pinsir: broad faceted mahogany carapace
    with overlapping chitin shoulder/pectoral/abdominal armor plates & dorsal elytra,
    massive curved faceted ivory pincer horns with 6 beveled inward serrated teeth deeply
    seated in armored brow sockets, menacing vertical toothy white-and-crimson jaw cleanly
    below Joe's chin, muscular armored 3-clawed arms, and stomping horned beetle feet.
    """
    fc = (0.0, -0.05, 0.635)
    fr = (0.335, 0.275, 0.305)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "pin_shell": "#9b6c52",
            "pin_hi": "#bc8b6c",
            "pin_dk": "#5a3a2b",
            "pin_chitin": "#784f3a",
            "pin_belly": "#855943",
            "pin_ivory": "#f5efe0",
            "pin_ivory_sh": "#d4c8af",
            "pin_mouth": "#16100f",
        },
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.66, 0.60),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )

    def _pincer_tooth(b: Vector, tip: Vector, r_w: float, r_h: float):
        """Sharp beveled stag-beetle mandible tooth solidly embedded in inner horn wall."""
        axis = tip - b
        length = axis.length
        if length < 1e-5:
            return
        d = axis / length
        u = Vector((0.0, 1.0, 0.0))
        v = d.cross(u).normalized()
        pts = [
            b,
            b + d * (length * 0.42),
            b + d * (length * 0.80),
            tip,
        ]
        rings = []
        for p, sw, sh in zip(pts[:-1], (1.0, 0.82, 0.42), (1.0, 0.72, 0.34)):
            hw = r_w * sw
            hh = r_h * sh
            rings.append([
                p + u * hw,
                p + u * (hw * 0.38) + v * hh,
                p - u * (hw * 0.38) + v * hh,
                p - u * hw,
                p - u * (hw * 0.38) - v * hh,
                p + u * (hw * 0.38) - v * hh,
            ])
        vr = body.loft(rings, lambda k, _i: "pin_ivory_sh" if k == 0 else "pin_ivory", cap_start="pin_ivory_sh")
        body.fan(vr[-1], pts[-1], "pin_ivory")

    body.tag = "body"
    hip_z = 0.21
    crown_z = fc[2] + fr[2]
    segs_t = 22

    # Broad faceted mahogany-brown stag-beetle carapace with muscular taper & armored dome crown
    pin_sec = core.Sec(
        [
            (hip_z - 0.04, 0.03, 0.290, 0.242, 0.262),
            (hip_z + 0.06, 0.01, 0.382, 0.290, 0.312),
            (hip_z + 0.16, -0.01, 0.420, 0.312, 0.330),
            (hip_z + 0.27, -0.02, 0.394, 0.295, 0.314),
            (fc[2] - 0.11, fc[1], fr[0] * 1.15, fr[1] * 0.99, fr[1] * 1.08),
            (fc[2] + 0.02, fc[1], fr[0] * 1.08, fr[1] * 1.01, fr[1] * 1.06),
            (fc[2] + fr[2] * 0.72, fc[1] + 0.005, fr[0] * 0.85, fr[1] * 0.78, fr[1] * 0.80),
            (crown_z, fc[1] + 0.015, fr[0] * 0.50, fr[1] * 0.44, fr[1] * 0.46),
        ],
        pf=0.92,
        pb=1.0,
    )
    with L.mat_slot(body, "matte"):
        body.loft(
            [pin_sec.ring(z, segs_t) for z in pin_sec.z],
            lambda k, i: "pin_dk" if k == 2 else ("pin_hi" if k >= 5 else ("pin_belly" if k <= 1 else "pin_shell")),
            cap_start="pin_dk",
            cap_end="pin_hi",
        )

        # Crisp dorsal wing-case elytra armor plates & dark thoracic suture on back
        body.cone((0.0, 0.26, crown_z - 0.22), (0.0, 0.28, hip_z + 0.02), (0.036, 0.024), "pin_dk", segs=6)
        for side in (1, -1):
            elytra_plate = [
                Vector((0.030 * side, 0.312, 0.650)),
                Vector((0.252 * side, 0.258, 0.605)),
                Vector((0.292 * side, 0.262, 0.370)),
                Vector((0.200 * side, 0.312, 0.235)),
                Vector((0.032 * side, 0.338, 0.245)),
            ]
            body.bevel_plate(elytra_plate, Vector((-0.022 * side, -0.085, 0.0)), "pin_chitin", "pin_dk", "pin_dk", bevel=0.26)
            # Proud sculpted armored brow ridge & temple cheek plates framing Joe's face cleanly (zero face clip!)
            brow_plate = [
                Vector((0.048 * side, fc[1] - fr[1] * 0.90, fc[2] + 0.168)),
                Vector((0.225 * side, fc[1] - fr[1] * 0.66, fc[2] + 0.205)),
                Vector((0.295 * side, fc[1] - 0.05, fc[2] + 0.165)),
                Vector((0.195 * side, fc[1] - 0.08, fc[2] + 0.240)),
                Vector((0.055 * side, fc[1] - fr[1] * 0.74, fc[2] + 0.238)),
            ]
            body.bevel_plate(brow_plate, Vector((0.0, 0.075, -0.045)), "pin_dk", "pin_shell", "pin_chitin", bevel=0.28)
            cheek_plate = [
                Vector((0.245 * side, fc[1] - fr[1] * 0.68, fc[2] + 0.075)),
                Vector((0.345 * side, fc[1] - 0.07, fc[2] + 0.058)),
                Vector((0.360 * side, fc[1] - 0.05, fc[2] - 0.088)),
                Vector((0.240 * side, fc[1] - fr[1] * 0.74, fc[2] - 0.095)),
            ]
            body.bevel_plate(cheek_plate, Vector((-0.072 * side, 0.055, 0.0)), "pin_hi", "pin_dk", "pin_chitin", bevel=0.26)

            # Proud chitinous pectoral & shoulder armor collar sweeping smoothly around upper thorax
            pect_plate = [
                Vector((0.035 * side, -0.336, 0.458)),
                Vector((0.242 * side, -0.292, 0.495)),
                Vector((0.392 * side, -0.110, 0.515)),
                Vector((0.402 * side, 0.090, 0.495)),
                Vector((0.258 * side, 0.262, 0.462)),
                Vector((0.045 * side, 0.312, 0.452)),
            ]
            body.bevel_plate(pect_plate, Vector((0.0, 0.0, -0.082)), "pin_chitin", "pin_dk", "pin_dk", bevel=0.24)

        # Proud overlapping 4-tier segmented abdominal chitin armor plates below mouth (strictly L/R symmetric!)
        for seg_idx, (z_top, z_bot, w_plate, d_out, p_face) in enumerate((
            (0.308, 0.270, 0.275, 0.052, "pin_shell"),
            (0.266, 0.230, 0.268, 0.048, "pin_belly"),
            (0.226, 0.192, 0.248, 0.044, "pin_shell"),
            (0.188, 0.156, 0.214, 0.038, "pin_belly"),
        )):
            yf_t = pin_sec.front_y(0.0, z_top) - d_out
            yf_b = pin_sec.front_y(0.0, z_bot) - d_out * 0.90
            abd_pts = [
                Vector((-w_plate * 0.58, yf_t + 0.038, z_top)),
                Vector((0.0, yf_t, z_top + 0.008)),
                Vector((w_plate * 0.58, yf_t + 0.038, z_top)),
                Vector((w_plate, yf_t + 0.115, z_top - 0.010)),
                Vector((w_plate * 0.94, yf_b + 0.110, z_bot + 0.008)),
                Vector((w_plate * 0.54, yf_b + 0.038, z_bot)),
                Vector((0.0, yf_b, z_bot - 0.006)),
                Vector((-w_plate * 0.54, yf_b + 0.038, z_bot)),
                Vector((-w_plate * 0.94, yf_b + 0.110, z_bot + 0.008)),
                Vector((-w_plate, yf_t + 0.115, z_top - 0.010)),
            ]
            body.bevel_plate(abd_pts, Vector((0.0, 0.082, 0.0)), p_face, "pin_dk", "pin_dk", bevel=0.28)

        # Menacing vertical toothy ivory-and-chitin jaw cleanly sculpted BELOW Joe's chin (zero face clip, NO red lips!)
        mz = 0.372
        my = -0.312
        # Deep dark recessed chitin maw behind the vertical teeth
        body.sphere((0.0, my + 0.022, mz), 0.164, 0.050, 0.086, "pin_mouth", segs=16, rings=6)
        # Beveled dark brown chitin jaw bezel framing the dark maw cleanly
        jaw_pts = []
        for i in range(15):
            ang = 2.0 * math.pi * (i % 14) / 14
            jaw_pts.append((math.cos(ang) * 0.162, my + 0.010 + (abs(math.cos(ang)) ** 1.4) * 0.032, mz + math.sin(ang) * 0.078))
        L.catmull_tube(
            body,
            jaw_pts,
            [(0.020, 0.018)] * len(jaw_pts),
            segs=7,
            samples=1,
            pal_fn="pin_dk",
            up_hint=Vector((0, -1, 0)),
        )
        # 9 crisp vertical interlocking faceted ivory tooth columns inside the dark maw
        for tx_abs, h_frac in ((0.0, 1.0), (0.038, 0.94), (0.076, 0.82), (0.112, 0.64), (0.142, 0.44)):
            sides = (0,) if tx_abs == 0.0 else (1, -1)
            for sgn_x in sides:
                tx = tx_abs * sgn_x
                y_tooth = my - 0.018 + (tx_abs / 0.15) * 0.032
                h_col = 0.068 * h_frac
                body.cone(
                    (tx, y_tooth, mz + h_col),
                    (tx, y_tooth - 0.004, mz - h_col),
                    (0.015, 0.013),
                    "pin_ivory",
                    segs=6,
                    r_tip=0.011,
                )

        # MASSIVE CURVED FACETED IVORY PINCER HORNS with 6 beveled serrated teeth deeply seated in armored brow sockets!
        for side in (1, -1):
            # Hexagonal beveled chitin brow socket deeply seated inside crown
            sock_pts = []
            for k_s in range(6):
                ang_s = 2.0 * math.pi * k_s / 6.0
                sock_pts.append(Vector((
                    0.195 * side + math.cos(ang_s) * 0.155,
                    -0.015 + math.sin(ang_s) * 0.132,
                    crown_z - 0.055,
                )))
            body.bevel_plate(sock_pts, Vector((0.0, 0.0, -0.095)), "pin_dk", "pin_chitin", "pin_dk", bevel=0.24)
            body.sphere((0.190 * side, -0.012, crown_z - 0.075), 0.158, 0.138, 0.118, "pin_dk", segs=10, rings=5)

            pts_p = core.catmull([
                Vector((0.185 * side, -0.01, crown_z - 0.10)),
                Vector((0.365 * side, -0.02, crown_z + 0.07)),
                Vector((0.480 * side, -0.05, crown_z + 0.27)),
                Vector((0.445 * side, -0.09, crown_z + 0.46)),
                Vector((0.285 * side, -0.14, crown_z + 0.60)),
                Vector((0.105 * side, -0.17, crown_z + 0.66)),
            ], samples=3)
            rads_p = core.catmull([
                Vector((0.152, 0.118, 0.0)),
                Vector((0.142, 0.108, 0.0)),
                Vector((0.128, 0.096, 0.0)),
                Vector((0.104, 0.078, 0.0)),
                Vector((0.070, 0.054, 0.0)),
                Vector((0.018, 0.014, 0.0)),
            ], samples=3)
            # Build crisp faceted 8-sided stag-mandible loft (flattened ridge cross-section!)
            m_p = len(pts_p)
            h_rings = []
            prev_u = None
            for i_p, (p, rv) in enumerate(zip(pts_p, rads_p)):
                tan = (pts_p[min(i_p + 1, m_p - 1)] - pts_p[max(i_p - 1, 0)]).normalized()
                if prev_u is None:
                    u_v, v_v = core.ortho_frame(tan, Vector((0.0, -1.0, 0.0)))
                else:
                    u_v = (prev_u - tan * prev_u.dot(tan)).normalized()
                    v_v = tan.cross(u_v).normalized()
                prev_u = u_v
                rw, rh = max(0.010, rv.x), max(0.008, rv.y)
                h_rings.append([
                    p + u_v * rw,
                    p + u_v * (rw * 0.55) + v_v * (rh * 0.88),
                    p + v_v * rh,
                    p - u_v * (rw * 0.55) + v_v * (rh * 0.88),
                    p - u_v * rw,
                    p - u_v * (rw * 0.55) - v_v * (rh * 0.88),
                    p - v_v * rh,
                    p + u_v * (rw * 0.55) - v_v * (rh * 0.88),
                ])
            vr_h = body.loft(
                h_rings,
                lambda k, i: "pin_ivory_sh" if (k <= 2 or i in (4, 5, 6)) else "pin_ivory",
                cap_start="pin_ivory_sh",
            )
            body.fan(vr_h[-1], pts_p[-1] + (pts_p[-1] - pts_p[-2]).normalized() * 0.024, "pin_ivory")

            # 6 bold sharp inward-pointing serrated stag-beetle teeth along inner mandible edge
            for b_pt, t_pt, rw, rh in (
                ((0.275 * side, -0.025, crown_z + 0.05), (0.145 * side, -0.045, crown_z + 0.085), 0.050, 0.040),
                ((0.350 * side, -0.040, crown_z + 0.16), (0.180 * side, -0.060, crown_z + 0.195), 0.056, 0.046),
                ((0.390 * side, -0.058, crown_z + 0.27), (0.195 * side, -0.078, crown_z + 0.305), 0.058, 0.048),
                ((0.382 * side, -0.078, crown_z + 0.38), (0.190 * side, -0.098, crown_z + 0.410), 0.054, 0.044),
                ((0.325 * side, -0.105, crown_z + 0.49), (0.155 * side, -0.125, crown_z + 0.512), 0.046, 0.038),
                ((0.232 * side, -0.135, crown_z + 0.58), (0.095 * side, -0.155, crown_z + 0.592), 0.036, 0.028),
            ):
                _pincer_tooth(Vector(b_pt), Vector(t_pt), rw, rh)

    # Strong muscular armored beetle arms raised wide in Pinsir's iconic grappling pose!
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.38 * side, -0.02, 0.56), 0.132, 0.118, 0.112, "pin_dk", segs=10, rings=5)
        body.tag = tag
        sh = Vector((0.43 * side, -0.02, 0.56))
        el = Vector((0.65 * side, -0.09, 0.65))
        wr = Vector((0.62 * side, -0.22, 0.91))
        with L.mat_slot(body, "matte"):
            # Beveled chitin shoulder pauldron
            pauldron = [
                Vector((0.35 * side, -0.12, 0.64)),
                Vector((0.49 * side, -0.10, 0.66)),
                Vector((0.52 * side, 0.08, 0.64)),
                Vector((0.37 * side, 0.10, 0.62)),
            ]
            body.bevel_plate(pauldron, Vector((0.0, 0.0, -0.08)), "pin_chitin", "pin_dk", "pin_dk", bevel=0.26)
            body.sphere(sh, 0.112, 0.102, 0.098, "pin_shell", segs=10, rings=5)
            L.catmull_tube(
                body,
                [sh, el, wr],
                [(0.102, 0.094), (0.088, 0.080), (0.076, 0.070)],
                segs=10,
                samples=3,
                pal_fn=lambda k, _i: "pin_chitin" if k in (2, 5) else "pin_shell",
                cap_start="pin_shell",
                cap_end="pin_dk",
            )
            # Armored beetle elbow guard + spike + fierce 3-clawed grappling hand
            body.sphere(el, 0.096, 0.090, 0.090, "pin_dk", segs=8, rings=5)
            body.cone(el, el + Vector((0.14 * side, 0.05, -0.05)), (0.044, 0.008), "pin_dk", segs=6)
            body.sculpted_claw_hand(
                wr,
                Vector((-0.26 * side, -0.45, 0.85)).normalized(),
                Vector((0, -1, 0)),
                Vector((side, 0, 0)),
                0.088,
                "pin_shell",
                "pin_ivory",
                fingers=3,
            )

    # Sturdy armored beetle thighs, knee guards & stomping horned beetle feet grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.245 * side, 0.0, hip_z + 0.01), 0.142, 0.130, 0.122, "pin_dk", segs=10, rings=5)
        body.tag = tag
        with L.mat_slot(body, "matte"):
            p_hip = Vector((0.252 * side, 0.0, hip_z + 0.01))
            p_knee = Vector((0.272 * side, -0.050, 0.140))
            p_ank = Vector((0.268 * side, -0.018, 0.058))
            L.catmull_tube(
                body,
                [p_hip, p_knee, p_ank],
                [(0.128, 0.122), (0.110, 0.104), (0.094, 0.090)],
                segs=10, samples=2, pal_fn=lambda k, _i: "pin_dk" if k >= 3 else "pin_shell",
                cap_start="pin_shell", cap_end="pin_dk",
            )
            # Beveled knee armor shield
            body.sphere(p_knee, 0.104, 0.104, 0.088, "pin_chitin", segs=8, rings=4)
            # Broad stomping armored beetle foot base grounded at Z=0
            f_c = Vector((0.270 * side, -0.058, 0.044))
            body.sphere(f_c, 0.138, 0.158, 0.044, "pin_dk", segs=10, rings=5)
            # 3 bold stomping horned beetle toe-claws & rear spur
            for dx_t, dy_t, r_t in ((-0.076 * side, -0.235, 0.036), (0.0, -0.265, 0.040), (0.076 * side, -0.235, 0.036)):
                t_base = f_c + Vector((dx_t * 0.45, -0.055, -0.008))
                t_mid = f_c + Vector((dx_t * 0.78, dy_t * 0.65, -0.014))
                t_tip = Vector((f_c.x + dx_t, f_c.y + dy_t, 0.032))
                L.curved_blade(body, t_base, t_mid, t_tip, r_t * 1.45, r_t, 0.030, "pin_ivory", "pin_ivory_sh", up_hint=Vector((0, 0, 1)))
            body.cone(f_c + Vector((0.0, 0.090, -0.006)), Vector((f_c.x, f_c.y + 0.195, 0.010)), 0.030, "pin_dk", segs=6)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, crown_z - 0.10)),
        ("Head", "Body", (0.0, -0.02, crown_z - 0.10), (0.0, -0.06, crown_z + 0.44)),
        ("Tail", "Body", (0.0, 0.24, 0.28), (0.0, 0.42, 0.32)),
        ("Arm.L", "Body", (0.38, -0.02, 0.56), (0.58, -0.20, 0.86)),
        ("Arm.R", "Body", (-0.38, -0.02, 0.56), (-0.58, -0.20, 0.86)),
        ("Leg.L", "Root", (0.235, 0.0, hip_z + 0.01), (0.252, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.235, 0.0, hip_z + 0.01), (-0.252, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.06, fc[2] + 0.12))


# --------------------------------------------------------------------------------------
# 3. TAUROSJOE (#128) — Furry mane + curved horns + 3 braided whip tails
# --------------------------------------------------------------------------------------
def build_taurosjoe_ob(spec: dict):
    """Powerful muscular Gen-1 charging bull: athletic warm-tan bovine torso with
    sculpted shoulder/haunch musculature, tapered athletic bull legs with mane cuffs &
    crisp dark split hooves, lush multi-layered swept shaggy chocolate-brown neck & chest
    mane framing Joe's face cleanly, sculpted bovine muzzle, 3 gleaming metallic-silver
    forehead studs, sweeping curved metallic-silver bull horns, dark-lined bull ears,
    and 3 graceful curving whip-tails ending in fluffy dark-brown fur tufts.
    """
    head_c = (0.0, -0.375, 0.655)
    head_r = (0.190, 0.178, 0.162)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "tau_hide": "#cc914b",
            "tau_hide_hi": "#e2aa63",
            "tau_hide_dk": "#99652b",
            "tau_mane": "#58381f",
            "tau_mane_hi": "#734b2a",
            "tau_mane_dk": "#3a2313",
            "tau_horn": "#dbe3ed",
            "tau_horn_hi": "#f1f6fc",
            "tau_horn_dk": "#7b8592",
            "tau_horn_collar": "#443429",
            "tau_stud": "#e3ecf6",
            "tau_stud_rim": "#6c7888",
            "tau_muzzle": "#4b301d",
            "tau_hoof": "#241913",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="tau_hide",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    def _forehead_stud(center_pt: tuple[float, float, float], normal_dir: Vector, r_outer: float) -> None:
        n = normal_dir.normalized()
        u, v = core.ortho_frame(n, Vector((1.0, 0.0, 0.0)))
        c_p = Vector(center_pt)
        rings = [
            core.axis_ring(c_p - n * 0.022, u, v, r_outer * 1.06, r_outer * 1.06, 14),
            core.axis_ring(c_p + n * 0.002, u, v, r_outer * 1.02, r_outer * 1.02, 14),
            core.axis_ring(c_p + n * 0.008, u, v, r_outer * 0.76, r_outer * 0.76, 14),
        ]
        vr = body.loft(
            rings,
            lambda k, _i: "tau_stud_rim" if k == 0 else "tau_stud",
            closed=True,
            cap_start="tau_stud_rim",
        )
        body.fan(vr[-1], c_p + n * 0.011, "tau_stud")

    def _cloven_hoof(cx: float, cy: float, r_ankle: float) -> None:
        with L.mat_slot(body, "gloss"):
            # Crisp dark split (cloven) bull hooves grounded cleanly at z=0.0
            for toe_s in (1, -1):
                tx = cx + toe_s * r_ankle * 0.52
                r0 = core.ellipse_ring(tx, cy - 0.022, 0.000, r_ankle * 0.52, r_ankle * 0.96, 8)
                r1 = core.ellipse_ring(tx * 0.98 + cx * 0.02, cy - 0.015, 0.026, r_ankle * 0.48, r_ankle * 0.86, 8)
                r2 = core.ellipse_ring(cx + toe_s * r_ankle * 0.36, cy - 0.006, 0.056, r_ankle * 0.44, r_ankle * 0.74, 8)
                body.loft([r0, r1, r2], "tau_hoof", closed=True, cap_start="tau_hoof", cap_end="tau_hoof")
            body.sphere((cx, cy + 0.012, 0.048), r_ankle * 0.92, r_ankle * 0.96, 0.038, "tau_hoof", segs=8, rings=4)

    def _layered_mane_lock(base: Vector, mid: Vector, tip: Vector, w: float, th: float, p_main: str, p_tip: str) -> None:
        pts = core.catmull([base, mid, tip], samples=3)
        m = len(pts)
        rings = []
        for i, p in enumerate(pts):
            t = i / max(1, m - 1)
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            u, v = core.ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
            # Full, rounded scalloped fur lobe (soft tapered tip instead of sharp porcupine needle!)
            env = max(0.32, (0.68 + 0.44 * math.sin(t * math.pi * 0.72)) * (1.0 - 0.68 * (t ** 1.65)))
            hw, ht = w * 0.5 * env, th * 0.5 * env
            rings.append([
                p + u * hw,
                p + u * (hw * 0.52) + v * (ht * 0.82),
                p + v * ht,
                p - u * (hw * 0.52) + v * (ht * 0.82),
                p - u * hw,
                p - v * (ht * 0.68),
            ])
        vr = body.loft(rings, lambda k, _i: p_tip if k >= m - 3 else p_main, closed=True, cap_start=p_main)
        body.fan(vr[-1], tip + (tip - mid).normalized() * 0.014, p_tip)

    # 1. Chiseled bovine head: cohesive muzzle below Joe's chin, dark-lined ears, horns & 3 silver studs
    body.tag = "head"
    hy, hz = head_c[1], head_c[2]
    with L.mat_slot(body, "matte"):
        # Cohesive broad sculpted bovine muzzle cleanly below Joe's chin (zero face clipping!)
        mz_y = hy - head_r[1] * 0.62
        mz_z = hz - head_r[2] * 0.82
        L.catmull_tube(
            body,
            [(0.0, hy - 0.01, mz_z + 0.016), (0.0, mz_y, mz_z), (0.0, mz_y - 0.044, mz_z - 0.008)],
            [(0.120, 0.044), (0.116, 0.044), (0.092, 0.036)],
            segs=12,
            samples=2,
            pal_fn=lambda k, i: "tau_muzzle" if (k >= 2 or i in (3, 4, 5, 6, 7)) else "tau_hide_dk",
            cap_start="tau_hide_dk",
            cap_end="tau_muzzle",
            up_hint=Vector((0.0, 0.0, 1.0)),
        )

        # Expressive dark-lined bull ears emerging cleanly outside the mane beneath horn bases
        for side in (1, -1):
            L.catmull_tube(
                body,
                [
                    (0.140 * side, hy + 0.005, hz - 0.010),
                    (0.245 * side, hy - 0.015, hz - 0.032),
                    (0.345 * side, hy - 0.018, hz - 0.058),
                ],
                [(0.048, 0.034), (0.054, 0.028), (0.015, 0.010)],
                segs=10,
                samples=2,
                pal_fn=lambda k, i: "tau_mane_dk" if (k >= 1 and i in (0, 1, 9)) else "tau_hide",
                cap_start="tau_hide",
                cap_end="tau_hide_dk",
                up_hint=Vector((0.0, -0.35, 0.94)),
            )

    with L.mat_slot(body, "metal"):
        # Bold sweeping curved metallic-silver bull horns deeply seated in skull
        for side in (1, -1):
            body.sphere((0.118 * side, hy + 0.018, hz + 0.068), 0.078, 0.076, 0.074, "tau_horn_collar", segs=10, rings=5)
            horn_pts = [
                (0.102 * side, hy + 0.018, hz + 0.068),
                (0.228 * side, hy - 0.015, hz + 0.095),
                (0.368 * side, hy - 0.115, hz + 0.172),
                (0.422 * side, hy - 0.245, hz + 0.308),
                (0.335 * side, hy - 0.295, hz + 0.455),
                (0.225 * side, hy - 0.265, hz + 0.552),
            ]
            L.catmull_tube(
                body,
                horn_pts,
                [(0.072, 0.068), (0.064, 0.060), (0.052, 0.048), (0.038, 0.036), (0.022, 0.020), (0.004, 0.004)],
                segs=12,
                samples=3,
                pal_fn=lambda k, i: "tau_horn_dk" if k >= 12 else ("tau_horn_hi" if i in (0, 1, 11) else "tau_horn"),
                cap_start="tau_horn_collar",
                cap_end="tau_horn_dk",
            )

        # 3 gleaming circular metallic-silver forehead studs cleanly above Joe's brow
        for sz_off, sy_off, sr, nz, ny in (
            (0.148, -0.092, 0.028, 0.72, -0.69),
            (0.112, -0.124, 0.026, 0.54, -0.84),
            (0.076, -0.146, 0.024, 0.34, -0.94),
        ):
            _forehead_stud((0.0, hy + sy_off, hz + sz_off), Vector((0.0, ny, nz)), sr)

    # 2. Muscular warm-tan charging bull torso & lush layered chocolate-brown shaggy mane
    body.tag = "body"
    z_hip = 0.44
    with L.mat_slot(body, "matte"):
        torso_pts = [
            (0.0, 0.45, z_hip - 0.01),
            (0.0, 0.34, z_hip + 0.01),
            (0.0, 0.19, z_hip + 0.03),
            (0.0, 0.03, z_hip + 0.07),
            (0.0, -0.14, z_hip + 0.14),
            (0.0, -0.27, z_hip + 0.18),
            (0.0, -0.34, z_hip + 0.19),
        ]
        torso_rads = [
            (0.172, 0.165),
            (0.222, 0.212),
            (0.205, 0.202),
            (0.268, 0.256),
            (0.352, 0.312),
            (0.298, 0.272),
            (0.218, 0.204),
        ]
        L.catmull_tube(
            body,
            torso_pts,
            torso_rads,
            segs=20,
            samples=3,
            pal_fn=lambda k, _i: "tau_mane" if k >= 10 else ("tau_hide_hi" if k in (5, 6, 7, 8, 9) else ("tau_hide_dk" if k <= 1 else "tau_hide")),
            cap_start="tau_hide_dk",
            cap_end="tau_mane",
        )
        # Sculpted athletic shoulder & haunch muscle bulges
        for side in (1, -1):
            body.sphere((0.118 * side, 0.34, z_hip + 0.02), 0.128, 0.152, 0.126, "tau_hide", segs=12, rings=6)

        # Lush sculpted multi-layered shaggy mane cape hugging shoulders & chest cleanly (zero spiky needles!)
        body.sphere((0.0, -0.19, 0.59), 0.365, 0.265, 0.280, "tau_mane", segs=16, rings=9)
        body.sphere((0.0, -0.14, 0.68), 0.315, 0.235, 0.225, "tau_mane_hi", segs=14, rings=7)
        body.sphere((0.0, -0.26, 0.44), 0.265, 0.195, 0.170, "tau_mane_dk", segs=14, rings=6)
        body.sphere((0.0, -0.04, 0.60), 0.310, 0.190, 0.230, "tau_mane", segs=14, rings=7)

        # Overlapping soft-tipped scalloped mane ruff lobes staying cohesive within the shoulder cape
        for tier_y, tier_rx, tier_rz, c_z, plume_len, plume_w, plume_t, n_pairs, sweep_in in (
            (-0.26, 0.295, 0.230, 0.60, 0.14, 0.175, 0.110, 6, -0.18),
            (-0.16, 0.310, 0.238, 0.59, 0.14, 0.185, 0.116, 6, -0.24),
            (-0.06, 0.275, 0.205, 0.58, 0.12, 0.175, 0.108, 5, -0.28),
        ):
            for idx_p in range(n_pairs + 1):
                ang = math.pi * idx_p / n_pairs
                ca, sa = math.cos(ang), math.sin(ang)
                p_main = "tau_mane_hi" if idx_p % 2 == 0 else "tau_mane"
                p_tip = "tau_mane" if idx_p % 2 == 0 else "tau_mane_dk"
                sides = (0,) if (idx_p == 0 or idx_p == n_pairs) else (1, -1)
                len_scale = 0.62 if idx_p == n_pairs else (0.85 if idx_p == 0 else 1.0)
                for s_x in sides:
                    bx = s_x * tier_rx * sa
                    bz = c_z + tier_rz * ca
                    # Hug smoothly inward onto the shoulder/ribcage rather than poking out into mid-air!
                    out_dir = Vector((s_x * sa * sweep_in, 0.92, ca * 0.10 - 0.28)).normalized()
                    b_pt = Vector((bx * 0.92, tier_y, bz))
                    m_pt = b_pt + out_dir * (plume_len * len_scale * 0.54)
                    t_pt = b_pt + out_dir * (plume_len * len_scale)
                    _layered_mane_lock(b_pt, m_pt, t_pt, plume_w * len_scale, plume_t * len_scale, p_main, p_tip)

        # Flowing dorsal shaggy mane crest arching smoothly into the shoulder hump
        for mz_off, my_off, m_len in ((0.13, 0.04, 0.18), (0.17, 0.13, 0.20), (0.15, 0.23, 0.18)):
            b_pt = Vector((0.0, hy + my_off, hz + mz_off))
            m_pt = b_pt + Vector((0.0, 0.09, 0.02))
            t_pt = b_pt + Vector((0.0, m_len, -0.02))
            _layered_mane_lock(b_pt, m_pt, t_pt, 0.175, 0.110, "tau_mane_hi", "tau_mane")

    # 3. Tapered athletic muscular bull legs with upper mane cuffs & crisp dark split hooves
    with L.mat_slot(body, "matte"):
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            lx, ly = 0.222 * side, -0.175
            body.tag = "body"
            body.sphere((lx * 0.88, ly, z_hip + 0.04), 0.125, 0.128, 0.122, "tau_mane", segs=12, rings=6)
            body.tag = tag
            L.catmull_tube(
                body,
                [
                    (lx * 0.88, ly, z_hip + 0.04),
                    (lx * 1.03, ly + 0.025, z_hip * 0.62),
                    (lx * 1.00, ly - 0.015, 0.16),
                    (lx * 0.98, ly - 0.012, 0.048),
                ],
                [(0.104, 0.112), (0.078, 0.084), (0.052, 0.054), (0.045, 0.048)],
                segs=12,
                samples=2,
                pal_fn=lambda k, _i: "tau_mane_dk" if k <= 2 else ("tau_hide_dk" if k >= 5 else "tau_hide"),
                cap_start="tau_mane",
                cap_end="tau_hoof",
            )
            _cloven_hoof(lx * 0.98, ly - 0.012, 0.050)

        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            lx, ly = 0.200 * side, 0.35
            body.tag = "body"
            body.sphere((lx * 0.86, ly, z_hip + 0.03), 0.136, 0.148, 0.132, "tau_hide", segs=12, rings=6)
            body.tag = tag
            L.catmull_tube(
                body,
                [
                    (lx * 0.86, ly, z_hip + 0.03),
                    (lx * 1.04, ly - 0.045, z_hip * 0.64),
                    (lx * 1.01, ly + 0.055, z_hip * 0.34),
                    (lx * 0.98, ly - 0.012, 0.048),
                ],
                [(0.120, 0.134), (0.086, 0.098), (0.056, 0.062), (0.045, 0.048)],
                segs=12,
                samples=2,
                pal_fn=lambda k, _i: "tau_hide_dk" if k >= 5 else ("tau_hide_hi" if k <= 1 else "tau_hide"),
                cap_start="tau_hide",
                cap_end="tau_hoof",
            )
            _cloven_hoof(lx * 0.98, ly - 0.012, 0.050)

    # 4. 3 graceful curving whip-tails rooted solidly at the rump, ending in soft fluffy dark-brown tufts
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, 0.43, z_hip + 0.02), 0.086, 0.082, 0.080, "tau_hide_dk", segs=10, rings=5)
        tail_paths = [
            [(0.0, 0.41, z_hip + 0.02), (0.0, 0.64, z_hip + 0.08), (0.0, 0.82, z_hip + 0.24), (0.0, 0.96, z_hip + 0.34)],
            [(0.03, 0.41, z_hip + 0.02), (0.20, 0.58, z_hip + 0.06), (0.38, 0.72, z_hip + 0.20), (0.45, 0.62, z_hip + 0.33)],
            [(-0.03, 0.41, z_hip + 0.02), (-0.20, 0.58, z_hip + 0.06), (-0.38, 0.72, z_hip + 0.20), (-0.45, 0.62, z_hip + 0.33)],
        ]
        for t_pts in tail_paths:
            pts_s, tans_s = L.catmull_tube(
                body,
                t_pts,
                [(0.044, 0.044), (0.028, 0.028), (0.022, 0.022), (0.018, 0.018)],
                segs=9,
                samples=4,
                pal_fn=lambda k, _i: "tau_hide_dk" if k >= 9 else "tau_hide",
                cap_start="tau_hide",
                cap_end="tau_mane",
            )
            tip = pts_s[-1]
            t_dir = tans_s[-1].normalized()
            tu, tv = core.ortho_frame(t_dir, Vector((0.0, 0.0, 1.0)))
            # Soft volumetric fluffy fur tuft at each whip-tail tip
            body.sphere(tip + t_dir * 0.042, 0.074, 0.074, 0.078, "tau_mane_hi", segs=10, rings=6)
            _layered_mane_lock(tip - t_dir * 0.01, tip + t_dir * 0.075, tip + t_dir * 0.145, 0.132, 0.120, "tau_mane_hi", "tau_mane")
            for ang in (0.0, 1.05, -1.05, 2.09, -2.09, 3.14):
                rad_v = tu * math.cos(ang) + tv * math.sin(ang)
                b_f = tip + rad_v * 0.022
                m_f = tip + t_dir * 0.055 + rad_v * 0.064
                e_f = tip + t_dir * 0.122 + rad_v * 0.032
                _layered_mane_lock(b_f, m_f, e_f, 0.088, 0.074, "tau_mane", "tau_mane_dk")

    bones = [
        ("Root", None, (0.0, 0.06, 0.28), (0.0, 0.06, z_hip)),
        ("Body", "Root", (0.0, 0.06, z_hip), (0.0, -0.22, 0.58)),
        ("Head", "Body", (0.0, -0.22, 0.58), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.41, z_hip + 0.02), (0.0, 0.80, z_hip + 0.42)),
        ("Arm.L", "Root", (0.222, -0.175, z_hip), (0.222, -0.175, 0.02)),
        ("Arm.R", "Root", (-0.222, -0.175, z_hip), (-0.222, -0.175, 0.02)),
        ("Leg.L", "Root", (0.200, 0.35, z_hip), (0.200, 0.35, 0.02)),
        ("Leg.R", "Root", (-0.200, 0.35, z_hip), (-0.200, 0.35, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# --------------------------------------------------------------------------------------
# 4. MAGIKARPJOE (#129) — Crisp flat-shaded plump carp + 3-point gold crown + barbels
# --------------------------------------------------------------------------------------
def build_magikarpjoe_ob(spec: dict):
    """Iconic plump vibrant vermilion-orange faceted carp: crisp overlapping faceted scale
    bands across flanks, wide gaping pale-pink-cream oval carp lips cleanly below Joe's chin
    (zero face clipping), long sweeping graceful curved golden catfish barbels, tall crisp
    3-spiked royal-gold dorsal & ventral crown fins, sculpted white-and-gold pectoral fins,
    and one proud fanned snowy-white caudal tail fin.
    """
    flush_c = (0.0, -0.145, 0.548)
    flush_r = (0.165, 0.132, 0.168)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "main": "#f04e2b",
            "dark": "#c22e12",
            "karp_scale": "#ff7048",
            "karp_scale_hi": "#ff926e",
            "karp_belly": "#f8eac6",
            "gold": "#f7c834",
            "gold_hi": "#ffe478",
            "karp_gold_dk": "#c88a12",
            "karp_mouth": "#2d090e",
            "karp_white": "#fcfaf4",
            "lip": "#f7b4be",
            "lip_hi": "#fbd4d8",
            "lip_dk": "#d98490",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.76, 0.72),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.012,
    )

    # 1. Plump arched vermilion-orange carp body with cream-gold belly & overlapping scale bands
    body.tag = "body"
    ctrl_carp = [
        (0.0, -0.248, 0.510),
        (0.0, -0.155, 0.520),
        (0.0, -0.045, 0.512),
        (0.0, 0.085, 0.490),
        (0.0, 0.215, 0.445),
        (0.0, 0.325, 0.415),
        (0.0, 0.415, 0.415),
    ]
    rads_carp = [
        (0.118, 0.148),
        (0.188, 0.226),
        (0.222, 0.270),
        (0.218, 0.274),
        (0.164, 0.212),
        (0.098, 0.128),
        (0.054, 0.076),
    ]

    def _carp_body_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.z < -0.40 and -0.18 <= pos.y <= 0.33:
            return "karp_belly"
        if nrm.z > 0.58:
            return "dark"
        return "main"

    with L.mat_slot(body, "matte"):
        L.catmull_tube(
            body,
            ctrl_carp,
            rads_carp,
            segs=24,
            samples=3,
            cap_start="main",
            cap_end="dark",
            pal_pos_fn=_carp_body_pal,
            up_hint=Vector((0, 0, 1)),
        )

        # Curved flush gill-operculum plate + dense overlapping faceted scale bands along flanks
        for side in (1, -1):
            gill_pts = [
                Vector((0.105 * side, -0.068, 0.688)),
                Vector((0.188 * side, -0.092, 0.592)),
                Vector((0.214 * side, -0.095, 0.492)),
                Vector((0.194 * side, -0.082, 0.388)),
                Vector((0.132 * side, -0.050, 0.320)),
                Vector((0.154 * side, -0.015, 0.390)),
                Vector((0.174 * side, -0.010, 0.505)),
                Vector((0.148 * side, -0.014, 0.630)),
            ]
            body.bevel_plate(gill_pts, Vector((-0.056 * side, 0.0, 0.0)), "karp_scale", "dark", "main", bevel=0.18)

            # 5 staggered overlapping scale bands conforming smoothly to the curved carp flanks
            scale_rows = [
                # Band 1 (y ~ -0.01)
                (0.180, -0.012, 0.632, 0.056, 0.054, "karp_scale_hi"),
                (0.212, -0.008, 0.545, 0.062, 0.058, "karp_scale"),
                (0.216, -0.005, 0.448, 0.062, 0.058, "karp_scale_hi"),
                (0.192, -0.006, 0.358, 0.054, 0.052, "karp_scale"),
                # Band 2 (y ~ 0.062)
                (0.184, 0.060, 0.620, 0.058, 0.056, "karp_scale"),
                (0.214, 0.064, 0.525, 0.064, 0.060, "karp_scale_hi"),
                (0.210, 0.062, 0.425, 0.062, 0.058, "karp_scale"),
                (0.178, 0.058, 0.335, 0.052, 0.050, "karp_scale_hi"),
                # Band 3 (y ~ 0.135)
                (0.164, 0.134, 0.588, 0.056, 0.054, "karp_scale_hi"),
                (0.196, 0.138, 0.495, 0.062, 0.058, "karp_scale"),
                (0.188, 0.136, 0.400, 0.058, 0.056, "karp_scale_hi"),
                (0.152, 0.132, 0.320, 0.048, 0.046, "karp_scale"),
                # Band 4 (y ~ 0.208)
                (0.142, 0.206, 0.545, 0.052, 0.050, "karp_scale"),
                (0.160, 0.210, 0.458, 0.056, 0.052, "karp_scale_hi"),
                (0.146, 0.208, 0.375, 0.050, 0.048, "karp_scale"),
                # Band 5 (y ~ 0.275)
                (0.114, 0.274, 0.492, 0.046, 0.044, "karp_scale_hi"),
                (0.118, 0.276, 0.412, 0.046, 0.044, "karp_scale"),
                (0.102, 0.274, 0.345, 0.040, 0.038, "karp_scale_hi"),
            ]
            for sx, sy, sz, rh, rw, s_pal in scale_rows:
                dx = sx * side
                inw = Vector((-0.050 * side, 0.0, -(sz - 0.49) * 0.12))
                s_pts = [
                    Vector((dx - 0.014 * side, sy - rw * 0.78, sz)),
                    Vector((dx - 0.005 * side, sy - rw * 0.10, sz + rh * 0.90)),
                    Vector((dx, sy + rw * 0.88, sz + rh * 0.45)),
                    Vector((dx, sy + rw * 0.88, sz - rh * 0.45)),
                    Vector((dx - 0.005 * side, sy - rw * 0.10, sz - rh * 0.90)),
                ]
                body.bevel_plate(s_pts, inw, s_pal, "main", "dark", bevel=0.16)

    # 2. Wide gaping pale-pink-cream oval carp lips cleanly below Joe's chin + graceful golden barbels
    body.tag = "head"
    lip_c = Vector((0.0, -0.246, 0.354))
    tilt_rad = math.radians(-12.0)
    ct, st = math.cos(tilt_rad), math.sin(tilt_rad)
    with L.mat_slot(body, "gloss"):
        # Deep dark mouth cavity behind wide oval lips
        body.sphere(lip_c + Vector((0.0, 0.026, 0.006)), 0.078, 0.042, 0.042, "karp_mouth", segs=12, rings=6)
        lip_rings = []
        n_lip = 18
        for i in range(n_lip):
            th = 2.0 * math.pi * i / n_lip
            lx = math.cos(th) * 0.084
            lz_raw = math.sin(th) * 0.040
            c_ring = lip_c + Vector((lx, -lz_raw * st, lz_raw * ct))
            rad_d = Vector((math.cos(th) * 0.85, -math.sin(th) * st, math.sin(th) * ct * 1.15)).normalized()
            fwd = Vector((0.0, -ct, -st)).normalized()
            sub_r = []
            for j in range(10):
                ph = 2.0 * math.pi * j / 10.0
                sub_r.append(c_ring + rad_d * (math.cos(ph) * 0.022) + fwd * (math.sin(ph) * 0.022))
            lip_rings.append(sub_r)
        lip_rings.append(lip_rings[0])
        body.loft(
            lip_rings,
            lambda k, j: "lip_hi" if j in (1, 2, 3, 4) else ("lip_dk" if j in (7, 8) else "lip"),
            closed=True,
        )

        # Long sweeping graceful curved golden catfish barbels sprouting from lip corners
        for side in (1, -1):
            b_pts = [
                (0.090 * side, -0.215, 0.356),
                (0.178 * side, -0.242, 0.358),
                (0.315 * side, -0.258, 0.285),
                (0.455 * side, -0.205, 0.205),
                (0.555 * side, -0.105, 0.178),
                (0.605 * side, -0.010, 0.260),
            ]
            L.catmull_tube(
                body,
                b_pts,
                [(0.028, 0.028), (0.025, 0.025), (0.020, 0.020), (0.015, 0.015), (0.010, 0.010), (0.006, 0.006)],
                segs=8,
                samples=4,
                pal_fn="gold",
                cap_start="karp_gold_dk",
                cap_end="gold_hi",
            )
            body.sphere(b_pts[-1], 0.008, 0.008, 0.008, "gold_hi", segs=6, rings=4)

    # 3. Tall crisp 3-spiked royal-gold dorsal & ventral crown fins
    body.tag = "body"
    with L.mat_slot(body, "matte"):
        crown_pts = [
            Vector((0.0, -0.095, 0.695)),
            Vector((0.0, -0.102, 0.995)),
            Vector((0.0, -0.022, 0.855)),
            Vector((0.0, 0.045, 1.095)),
            Vector((0.0, 0.118, 0.848)),
            Vector((0.0, 0.202, 0.985)),
            Vector((0.0, 0.220, 0.650)),
        ]
        body.bevel_plate(
            [p + Vector((-0.026, 0.0, 0.0)) for p in crown_pts],
            Vector((0.052, 0.0, 0.0)),
            "gold",
            "gold",
            "karp_gold_dk",
            bevel=0.28,
        )
        for ry, rz in ((-0.096, 0.980), (0.045, 1.075), (0.194, 0.970)):
            body.limb([((0.0, 0.035, 0.700), 0.022, 0.022), ((0.0, ry, rz), 0.006, 0.006)], "gold_hi", segs=6, cap_end="gold_hi")

        ventral_pts = [
            Vector((0.0, 0.015, 0.280)),
            Vector((0.0, 0.022, 0.088)),
            Vector((0.0, 0.088, 0.168)),
            Vector((0.0, 0.145, 0.068)),
            Vector((0.0, 0.200, 0.168)),
            Vector((0.0, 0.252, 0.098)),
            Vector((0.0, 0.258, 0.280)),
        ]
        body.bevel_plate(
            [p + Vector((-0.024, 0.0, 0.0)) for p in ventral_pts],
            Vector((0.048, 0.0, 0.0)),
            "gold",
            "gold",
            "karp_gold_dk",
            bevel=0.26,
        )
        for ry, rz in ((0.026, 0.096), (0.145, 0.076), (0.248, 0.106)):
            body.limb([((0.0, 0.135, 0.260), 0.018, 0.018), ((0.0, ry, rz), 0.005, 0.005)], "gold_hi", segs=6, cap_end="gold_hi")

        # 4. Sculpted white-and-gold pectoral fan fins (leading spine seated flush on leading edge!)
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            p_root = [
                (0.142 * side, -0.058, 0.392),
                (0.162 * side, 0.006, 0.382),
                (0.158 * side, 0.072, 0.372),
                (0.138 * side, 0.132, 0.362),
            ]
            p_tip = [
                (0.515 * side, 0.018, 0.378),
                (0.555 * side, 0.120, 0.345),
                (0.495 * side, 0.224, 0.302),
                (0.372 * side, 0.264, 0.270),
            ]
            L.b5b_ribbon_fin(
                body,
                p_root,
                p_tip,
                Vector((0.0, 0.0, 1.0)),
                0.024,
                lambda r, j, _c=0: "gold" if j == 0 else ("karp_belly" if r == 0 else "karp_white"),
                "gold",
                rows=4,
                wave=0.012,
                scallop=0.10,
                rise=0.0,
            )
            # Royal-gold leading spine aligned flush along p_root[0] -> p_tip[0]
            L.catmull_tube(
                body,
                [
                    (0.138 * side, -0.058, 0.392),
                    (0.265 * side, -0.032, 0.388),
                    (0.395 * side, -0.006, 0.383),
                    (0.515 * side, 0.018, 0.378),
                ],
                [(0.022, 0.018), (0.018, 0.015), (0.014, 0.012), (0.008, 0.008)],
                segs=6,
                samples=2,
                pal_fn="gold_hi",
                cap_start="karp_gold_dk",
                cap_end="gold",
            )

        # 5. ONE proud crisp fanned snowy-white caudal tail fin centered cleanly at X=0!
        body.tag = "tail"
        t_root = [
            (0.0, 0.382, 0.468),
            (0.0, 0.382, 0.442),
            (0.0, 0.378, 0.415),
            (0.0, 0.382, 0.388),
            (0.0, 0.382, 0.362),
        ]
        t_tip = [
            (0.0, 0.765, 0.795),
            (0.0, 0.815, 0.610),
            (0.0, 0.655, 0.415),
            (0.0, 0.815, 0.220),
            (0.0, 0.750, 0.060),
        ]
        L.b5b_ribbon_fin(
            body,
            t_root,
            t_tip,
            Vector((1.0, 0.0, 0.0)),
            0.024,
            lambda r, j, _c=0: "main" if (j in (0, 8) and r >= 1) else ("karp_belly" if r == 0 else "karp_white"),
            "karp_white",
            rows=5,
            wave=0.003,
            scallop=0.14,
            rise=0.0,
        )
        # Sculpted caudal fin-ray ribs seated cleanly into tail peduncle at X=0
        for z_off, y_tip, z_tip, r_pal in (
            (0.038, 0.765, 0.790, "main"),
            (0.018, 0.795, 0.595, "karp_white"),
            (0.000, 0.645, 0.415, "karp_white"),
            (-0.018, 0.795, 0.235, "karp_white"),
            (-0.038, 0.750, 0.068, "main"),
        ):
            L.catmull_tube(
                body,
                [
                    (0.0, 0.355, 0.415 + z_off * 0.6),
                    (0.0, 0.515, 0.415 + (z_tip - 0.415) * 0.40),
                    (0.0, y_tip, z_tip),
                ],
                [(0.022, 0.022), (0.015, 0.015), (0.007, 0.007)],
                segs=6,
                samples=2,
                pal_fn=r_pal,
                cap_start="karp_belly",
                cap_end=r_pal,
            )

    def _carp_body_w(pos: Vector):
        # Smoothly blend Head -> Body across gill collar (-0.07..+0.02) and Body -> Tail across peduncle (0.24..0.36)
        if pos.y <= -0.07:
            return {"Head": 1.0}
        if pos.y < 0.02:
            t = (pos.y + 0.07) / 0.09
            return {"Head": 1.0 - t, "Body": t}
        if pos.y <= 0.24:
            return {"Body": 1.0}
        if pos.y < 0.36:
            t = (pos.y - 0.24) / 0.12
            return {"Body": 1.0 - t, "Tail": t}
        return {"Tail": 1.0}

    bones = [
        ("Root", None, (0.0, 0.0, 0.18), (0.0, 0.0, 0.46)),
        ("Body", "Root", (0.0, 0.0, 0.46), (0.0, -0.08, 0.50)),
        ("Head", "Body", (0.0, -0.08, 0.50), (0.0, -0.22, 0.54)),
        ("Tail", "Body", (0.0, 0.32, 0.415), (0.0, 0.74, 0.415)),
        ("Arm.L", "Body", (0.14, -0.04, 0.38), (0.48, 0.10, 0.30)),
        ("Arm.R", "Body", (-0.14, -0.04, 0.38), (-0.48, 0.10, 0.30)),
        ("Leg.L", "Root", (0.10, 0.10, 0.24), (0.10, 0.10, 0.12)),
        ("Leg.R", "Root", (-0.10, 0.10, 0.24), (-0.10, 0.10, 0.12)),
    ]
    L.finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="swim",
        face_target=flush_c,
        weight_overrides={"body": _carp_body_w, "tail": _carp_body_w},
    )


# --------------------------------------------------------------------------------------
# 5. GYARADOSJOE (#130) — Sweeping sea-dragon coils + swept crown + roaring whiskers
# --------------------------------------------------------------------------------------
def build_gyaradosjoe_ob(spec: dict):
    """Ferocious, sleek S-coiled cerulean Gen-1 Gyarados sea-serpent matching Dragonair's
    sinuous craftsmanship: continuous watertight S-curve serpent loft with zero motion gaps,
    strictly L/R-symmetric flush segmented pale-cream ventral belly plates from throat to tail,
    dramatic 3-pointed beveled azure crown crest & flared cheek fins, bold curled cream
    whisker-barbels, roaring crimson-lined fanged lower jaw cleanly below Joe's chin,
    spiky multi-tiered cream dorsal crest fins, and sweeping fanned azure sea-dragon tail.
    """
    head_c = (0.0, -0.18, 1.08)
    head_r = (0.190, 0.180, 0.152)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "gy_blue": "#2076dc",
            "gy_blue_hi": "#4b9cf7",
            "gy_blue_dk": "#134796",
            "gy_crest": "#1753b8",
            "gy_belly": "#f5e4aa",
            "gy_belly_sh": "#d9c27e",
            "gy_ivory": "#f8f4e8",
            "gy_crimson": "#d6293a",
            "gy_crimson_dk": "#961826",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="gy_blue",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=18,
        sculpt_rings=10,
    )

    def _gyar_serpent_loft(ctrl_pts, radii, segs: int, samples: int, tag_fn, pal_ring_fn, cap_s: str, cap_e: str):
        """Twist-free watertight S-coiled serpent loft with locked L/R-symmetric segmented belly plates."""
        pts = core.catmull([Vector(p) for p in ctrl_pts], samples=samples)
        rv = core.catmull([Vector((r, r, 0.0)) for r in radii], samples=samples)
        m = len(pts)
        rings = []
        tans = []
        for i, (p, r) in enumerate(zip(pts, rv)):
            t_u = i / max(1, m - 1)
            tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
            tan = tan.normalized() if tan.length > 1e-6 else Vector((0, 0, 1))
            tans.append(tan)
            t_up = core.smooth(0.24, 0.56, p.z)
            # Keep lower coil ventral orientation locked toward front-bottom so belly band never twists sideways!
            v_target = Vector((0.0, -0.45 - 0.55 * t_up, -0.89 * (1.0 - t_up))).normalized()
            v_proj = v_target - tan * v_target.dot(tan)
            if v_proj.length < 1e-4:
                v_dir, u_dir = core.ortho_frame(tan, Vector((0, -1, 0)))
            else:
                v_dir = v_proj.normalized()
                u_dir = v_dir.cross(tan).normalized()

            # Fade cream belly band smoothly to zero before tail fin tip so there's no diagonal stripe!
            belly_fade = core.smooth(0.10, 0.24, t_u)
            belly_half = math.radians(56.0) * belly_fade + math.radians(10.0) * core.smooth(0.75, 1.0, t_u)
            belly_half = max(math.radians(8.0), belly_half)
            dorsal_span = 2.0 * math.pi - 2.0 * belly_half
            scute_bulge = 1.02 if (i % 3 == 1 and t_u > 0.16) else (0.94 if (i % 3 == 0 and t_u > 0.16) else 0.98)

            ring = []
            for s_i in range(segs):
                if s_i <= 3:
                    ang = belly_half * (s_i / 3.0)
                elif s_i >= segs - 3:
                    ang = 2.0 * math.pi - belly_half * ((segs - s_i) / 3.0)
                else:
                    ang = belly_half + dorsal_span * ((s_i - 3) / (segs - 6))
                c_a, s_a = math.cos(ang), math.sin(ang)
                is_belly = (s_i <= 3 or s_i >= segs - 3)
                r_v = r.x * (scute_bulge if is_belly else 1.0)
                r_u = r.x * (0.98 if is_belly else 1.02)
                ring.append(p + v_dir * (r_v * c_a) + u_dir * (r_u * s_a))
            rings.append(ring)

        vr = []
        prev_tag = body.tag
        for i, ring in enumerate(rings):
            body.tag = tag_fn(i / max(1, m - 1))
            vr.append([body.vert(co) for co in ring])

        for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
            t_k = (k + 0.5) / max(1, m - 1)
            for i in range(segs):
                j = (i + 1) % segs
                body.face((a[i], a[j], b[j], b[i]), pal_ring_fn(k, i, t_k, pts[k]))
        tan_s = (pts[1] - pts[0]).normalized()
        body.tag = "tail"
        body.fan(vr[0][::-1], pts[0] - tan_s * 0.020, cap_s)
        body.tag = "body"
        body.face(vr[-1], cap_e)
        body.tag = prev_tag
        return pts, tans

    def _beveled_fin_ray(ctrl_pts, widths, thicks, up_h: Vector, pal_top: str, pal_edge: str, pal_back: str):
        pts = core.catmull([Vector(p) for p in ctrl_pts], samples=2)
        ws = core.catmull([Vector((w, 0, 0)) for w in widths], samples=2)
        ts = core.catmull([Vector((th, 0, 0)) for th in thicks], samples=2)
        rings = []
        n_p = len(pts)
        for i, (p, wv, tv) in enumerate(zip(pts, ws, ts)):
            tan = pts[min(i + 1, n_p - 1)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, up_h)
            hw, ht = max(0.004, wv.x * 0.5), max(0.003, tv.x * 0.5)
            rings.append([
                p + u * hw,
                p + u * (hw * 0.45) + v * (ht * 0.78),
                p + v * ht,
                p - u * (hw * 0.45) + v * (ht * 0.78),
                p - u * hw,
                p - u * (hw * 0.45) - v * (ht * 0.62),
                p - v * (ht * 0.85),
                p + u * (hw * 0.45) - v * (ht * 0.62),
            ])
        vr = body.loft(
            rings[:-1],
            lambda _k, idx: pal_top if idx in (1, 2) else (pal_edge if idx in (0, 3) else pal_back),
            closed=True,
            cap_start=pal_back,
        )
        tip_tan = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], pts[-1] + tip_tan * 0.012, pal_top)

    # 1. Fierce sea-dragon head: brow armor, 3-pointed azure crown crest, cheek fins,
    #    curled cream whisker-barbels, and roaring crimson-lined fanged lower jaw BELOW Joe's chin
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Armored azure brow-crest cap deeply seated inside skull
        body.sphere(
            (0.0, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.58),
            0.145,
            0.132,
            0.074,
            "gy_crest",
            segs=12,
            rings=6,
        )
        # Dramatic 3-pointed azure crown crest deeply seated in skull crown
        crown_rays = [
            (
                [
                    (0.0, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.45),
                    (0.0, head_c[1] + 0.095, head_c[2] + head_r[2] + 0.16),
                    (0.0, head_c[1] + 0.195, head_c[2] + head_r[2] + 0.34),
                    (0.0, head_c[1] + 0.270, head_c[2] + head_r[2] + 0.49),
                ],
                [0.095, 0.130, 0.088, 0.012],
                [0.044, 0.036, 0.022, 0.008],
                "gy_blue_hi",
                "gy_blue",
                "gy_blue_dk",
            ),
            (
                [
                    (0.058, head_c[1] + 0.020, head_c[2] + head_r[2] * 0.42),
                    (0.145, head_c[1] + 0.105, head_c[2] + head_r[2] + 0.12),
                    (0.225, head_c[1] + 0.205, head_c[2] + head_r[2] + 0.25),
                    (0.268, head_c[1] + 0.275, head_c[2] + head_r[2] + 0.37),
                ],
                [0.078, 0.102, 0.068, 0.010],
                [0.038, 0.030, 0.018, 0.007],
                "gy_blue",
                "gy_crest",
                "gy_blue_dk",
            ),
        ]
        for pts_c, ws, ths, p_hi, p_ed, p_bk in crown_rays:
            _beveled_fin_ray(pts_c, ws, ths, Vector((0.0, -1.0, 0.25)), p_hi, p_ed, p_bk)
            if abs(pts_c[0][0]) > 1e-4:
                _beveled_fin_ray([(-p[0], p[1], p[2]) for p in pts_c], ws, ths, Vector((0.0, -1.0, 0.25)), p_hi, p_ed, p_bk)

        # Sweeping 3-ray scalloped azure & cream cheek/ear fins deeply seated in sides of head
        for side in (1, -1):
            body.sphere((0.150 * side, head_c[1] + 0.020, head_c[2] - 0.005), 0.070, 0.070, 0.082, "gy_crest", segs=10, rings=5)
            for f_dz, f_dx, f_dy, fw, p_top, p_ed in (
                (0.11, 0.40, 0.24, 0.095, "gy_blue_hi", "gy_blue"),
                (0.01, 0.45, 0.28, 0.104, "gy_belly", "gy_belly_sh"),
                (-0.09, 0.38, 0.23, 0.090, "gy_blue_hi", "gy_blue"),
            ):
                _beveled_fin_ray(
                    [
                        (0.125 * side, head_c[1] + 0.020, head_c[2] + f_dz * 0.30),
                        (f_dx * 0.54 * side, head_c[1] + f_dy * 0.48, head_c[2] + f_dz * 0.68),
                        (f_dx * side, head_c[1] + f_dy, head_c[2] + f_dz),
                    ],
                    [fw * 0.85, fw * 1.15, 0.012],
                    [0.032, 0.024, 0.008],
                    Vector((0.0, 0.90, 0.36)),
                    p_top,
                    p_ed,
                    "gy_blue_dk",
                )

        # Roaring azure-armored lower dragon jaw with crimson inner floor & fangs BELOW Joe's chin!
        jaw_z = head_c[2] - head_r[2] * 0.94  # ~0.937
        jaw_arc = [
            (0.155, head_c[1] + 0.01, jaw_z + 0.020),
            (0.132, head_c[1] - 0.14, jaw_z - 0.035),
            (0.000, head_c[1] - 0.23, jaw_z - 0.060),
            (-0.132, head_c[1] - 0.14, jaw_z - 0.035),
            (-0.155, head_c[1] + 0.01, jaw_z + 0.020),
        ]
        def _jaw_pal(_k, _i, c_mid: Vector, p_mid: Vector) -> str:
            if p_mid.z < c_mid.z - 0.014:
                return "gy_belly"
            # Inner mouth rim facing toward skull center (0, head_c[1], ...)
            to_c = Vector((0.0, head_c[1] + 0.02, 0.0)) - Vector((c_mid.x, c_mid.y, 0.0))
            if to_c.length > 1e-4:
                to_c.normalize()
                if (Vector((p_mid.x, p_mid.y, 0.0)) - Vector((c_mid.x, c_mid.y, 0.0))).dot(to_c) > 0.008 and p_mid.z > c_mid.z - 0.004:
                    return "gy_crimson"
            return "gy_blue"

        L.catmull_tube(
            body,
            jaw_arc,
            [(0.048, 0.042), (0.056, 0.042), (0.052, 0.038), (0.056, 0.042), (0.048, 0.042)],
            segs=10,
            samples=2,
            pal_pos_fn=_jaw_pal,
            cap_start="gy_blue",
            cap_end="gy_blue",
            up_hint=Vector((0, 0, 1)),
        )
        # Sculpted crimson inner mouth floor & tongue cleanly recessed inside the blue lower mandible
        body.sphere((0.0, head_c[1] - 0.12, jaw_z - 0.028), 0.108, 0.096, 0.028, "gy_crimson_dk", segs=12, rings=5)
        body.sphere((0.0, head_c[1] - 0.16, jaw_z - 0.020), 0.072, 0.074, 0.024, "gy_crimson", segs=10, rings=5)

        # 4 sharp faceted ivory fangs projecting forward & up from the forward rim (strictly clear of Joe's face!)
        for side in (1, -1):
            body.cone(
                (0.112 * side, head_c[1] - 0.16, jaw_z - 0.028),
                (0.118 * side, head_c[1] - 0.19, jaw_z + 0.046),
                0.026,
                "gy_ivory",
                segs=6,
            )
            body.cone(
                (0.052 * side, head_c[1] - 0.21, jaw_z - 0.045),
                (0.056 * side, head_c[1] - 0.23, jaw_z + 0.022),
                0.020,
                "gy_ivory",
                segs=5,
            )
            # Bold curled cream whisker-barbels deeply seated in cheek corners, sweeping outward & curling back/up
            L.catmull_tube(
                body,
                [
                    (0.140 * side, head_c[1] - 0.04, head_c[2] - 0.088),
                    (0.280 * side, head_c[1] - 0.14, head_c[2] - 0.115),
                    (0.415 * side, head_c[1] - 0.21, head_c[2] - 0.160),
                    (0.485 * side, head_c[1] - 0.16, head_c[2] - 0.145),
                    (0.460 * side, head_c[1] - 0.08, head_c[2] - 0.070),
                    (0.395 * side, head_c[1] - 0.03, head_c[2] - 0.025),
                ],
                [(0.034, 0.032), (0.028, 0.028), (0.022, 0.022), (0.017, 0.017), (0.012, 0.012), (0.005, 0.005)],
                segs=9,
                samples=3,
                pal_fn=lambda k, _i: "gy_blue" if k <= 2 else ("gy_belly" if k <= 6 else "gy_ivory"),
                cap_start="gy_blue",
                cap_end="gy_ivory",
            )

    # 2. Sleek S-coiled cerulean sea-serpent body with strictly L/R-symmetric flush segmented cream belly!
    z_c = 0.190
    ctrl = [
        (0.56, 0.36, 0.64),
        (0.58, 0.30, 0.42),
        (0.48, 0.16, z_c),
        (0.14, -0.04, z_c - 0.010),
        (-0.30, 0.02, z_c),
        (-0.40, 0.34, 0.24),
        (-0.18, 0.48, 0.42),
        (0.00, 0.32, 0.66),
        (0.00, 0.10, 0.84),
        (0.00, -0.08, 0.96),
        (0.00, -0.16, 1.03),
    ]
    rads = [0.056, 0.118, 0.168, 0.194, 0.198, 0.192, 0.182, 0.168, 0.150, 0.132, 0.114]

    segs = 24
    belly_quads = {21, 22, 23, 0, 1, 2}
    dorsal_hi_quads = {10, 11, 12, 13}

    def _gyar_ring_pal(k: int, i: int, t_k: float, _pt: Vector) -> str:
        if t_k < 0.14:
            return "gy_blue"
        if i in belly_quads:
            return "gy_belly_sh" if (k % 3 == 0 and t_k > 0.16) else "gy_belly"
        if i in dorsal_hi_quads and t_k > 0.16:
            return "gy_blue_hi" if k % 2 == 1 else "gy_blue"
        return "gy_blue"

    with L.mat_slot(body, "matte"):
        pts, tans = _gyar_serpent_loft(
            ctrl,
            rads,
            segs=segs,
            samples=4,
            tag_fn=lambda t: "tail" if t < 0.30 else "body",
            pal_ring_fn=_gyar_ring_pal,
            cap_s="gy_blue_dk",
            cap_e="gy_blue",
        )
        rv_s = core.catmull([Vector((r, r, 0.0)) for r in rads], samples=4)

        # 3. Spiky multi-tiered pale-cream dorsal crest fins marching cleanly along upper spine!
        for idx in (8, 13, 18, 23, 28, 33, 37):
            if idx < len(pts) - 1:
                t_idx = idx / max(1, len(pts) - 1)
                body.tag = "tail" if t_idx < 0.30 else "body"
                p = pts[idx]
                tan = tans[idx]
                rad = rv_s[idx].x
                d_up = Vector((0.30 if idx <= 10 else 0.0, 0.42, 0.90)).normalized()
                d_up = (d_up - tan * d_up.dot(tan))
                if d_up.length < 1e-4:
                    d_up = Vector((0.0, 0.0, 1.0))
                d_up.normalize()
                side_ax = tan.cross(d_up).normalized()
                base_fin = p + d_up * (rad * 0.72)
                body.sphere(base_fin, 0.056, 0.056, 0.056, "gy_blue_dk", segs=8, rings=4)
                s_fin = 0.68 if idx <= 10 else 1.0
                # Multi-tiered sharp cream dorsal crest spines (primary tall central + flanking secondary)
                for off_t, lat_s, len_b, w_b in (
                    (-0.025, 0.0, 0.34 * s_fin, 0.088 * s_fin),
                    (0.035, 0.032, 0.24 * s_fin, 0.068 * s_fin),
                    (0.035, -0.032, 0.24 * s_fin, 0.068 * s_fin),
                ):
                    b = base_fin + tan * off_t + side_ax * lat_s
                    m = b + d_up * (len_b * 0.52) + tan * (-0.06 * s_fin) + side_ax * (lat_s * 0.5)
                    t = b + d_up * len_b + tan * (-0.14 * s_fin) + side_ax * (lat_s * 0.8)
                    _beveled_fin_ray(
                        [b, m, t],
                        [w_b, w_b * 1.10, 0.010],
                        [0.030 * s_fin, 0.022 * s_fin, 0.008],
                        side_ax,
                        "gy_ivory",
                        "gy_belly",
                        "gy_belly_sh",
                    )

        # 4. Sweeping fanned webbed azure sea-dragon caudal tail fin!
        body.tag = "tail"
        t0 = Vector(ctrl[0])
        t_dir = (pts[0] - pts[1]).normalized()
        body.sphere(t0, 0.078, 0.078, 0.078, "gy_crest", segs=10, rings=5)
        # Sculpted continuous webbed fan membrane connecting all 4 azure fin rays
        fan_outer, fan_inner = [], []
        n_fan_u, n_fan_v = 12, 4
        ray_u = [-0.92, -0.32, 0.32, 0.92]
        for iv in range(n_fan_v + 1):
            vf = iv / n_fan_v
            ro, ri = [], []
            for iu in range(n_fan_u + 1):
                u = -1.0 + 2.0 * (iu / n_fan_u)
                # Scalloped webbing dips subtly between the 4 main ray ribs
                d_ray = min(abs(u - ru) for ru in ray_u)
                scallop = 1.0 - 0.16 * (vf ** 1.4) * min(1.0, (d_ray / 0.30) ** 1.4)
                reach = (0.04 + 0.44 * vf) * scallop
                spread_z = u * (0.05 + 0.30 * vf)
                spread_x = 0.28 * reach + 0.04 * (1.0 - abs(u)) * vf
                spread_y = 0.32 * reach
                p_c = t0 + Vector((spread_x, spread_y, spread_z))
                th_w = 0.014 * (1.0 - 0.60 * vf)
                n_w = Vector((-0.65, 0.72, 0.0)).normalized()
                ro.append(p_c + n_w * th_w)
                ri.append(p_c - n_w * th_w)
            fan_outer.append(ro)
            fan_inner.append(ri)
        body.shell(
            fan_outer,
            fan_inner,
            lambda k, _i: "gy_blue_hi" if k >= 3 else ("gy_belly" if k in (1, 2) else "gy_blue"),
            "gy_crest",
            pal_rim="gy_blue_dk",
        )
        for dz_f, dx_f, dy_f, w_f, pal_top, pal_ed in (
            (0.32, 0.20, 0.24, 0.075, "gy_blue_hi", "gy_crest"),
            (0.12, 0.28, 0.34, 0.088, "gy_blue_hi", "gy_blue"),
            (-0.10, 0.28, 0.34, 0.088, "gy_blue_hi", "gy_blue"),
            (-0.28, 0.20, 0.24, 0.075, "gy_blue_hi", "gy_crest"),
        ):
            _beveled_fin_ray(
                [
                    t0 - t_dir * 0.02,
                    t0 + Vector((dx_f * 0.52, dy_f * 0.52, dz_f * 0.52)),
                    t0 + Vector((dx_f, dy_f, dz_f)),
                ],
                [w_f * 0.85, w_f * 1.15, 0.012],
                [0.030, 0.022, 0.008],
                Vector((0.0, 0.0, 1.0)),
                pal_top,
                pal_ed,
                "gy_blue_dk",
            )

    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) >= 0.30)
    p_seam = tuple(pts[seam_i])
    w_seam = L._curve_arc_weight_fn(pts, seam_i, half_w=0.60, b_lo="Tail", b_hi="Body")

    bones = [
        ("Root", None, (0.0, 0.20, z_c), (0.0, 0.20, 0.44)),
        ("Body", "Root", p_seam, (0.0, -0.16, 1.03)),
        ("Head", "Body", (0.0, -0.16, 1.03), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", p_seam, ctrl[0]),
        ("Arm.L", "Body", (0.14, 0.04, 0.68), (0.28, -0.02, 0.65)),
        ("Arm.R", "Body", (-0.14, 0.04, 0.68), (-0.28, -0.02, 0.65)),
        ("Leg.L", "Root", (0.22, 0.20, z_c), (0.22, 0.20, 0.02)),
        ("Leg.R", "Root", (-0.22, 0.20, z_c), (-0.22, 0.20, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="serpent", face_target=head_c, weight_overrides={"body": w_seam, "tail": w_seam})


# --------------------------------------------------------------------------------------
# 6. DITTOJOE (#132) — Taller, plumper, bouncy Gen-1 lavender-pink jelly blob
# --------------------------------------------------------------------------------------
def build_dittojoe_ob(spec: dict):
    """Gen-1 Ditto (#132) wide, blobby, asymmetric waving amoeba jelly cushion:
    broad undulating melted-jelly puddle base resting solidly on Z=0, asymmetric wavy
    multi-lobed pudding crown, two cute stubby blobby arm-nubs (one raised in a playful
    wave, one reaching out slightly lower), and luscious jewel-like flat-shaded
    lavender-orchid facets cleanly framing Joe's face with zero clipping.
    """
    fc = (0.0, -0.088, 0.295)
    fr = (0.210, 0.215, 0.165)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "dit_main": "#c992e4",
            "dit_hi": "#d8a8f0",
            "dit_lt": "#e4bef7",
            "dit_dk": "#ab76c7",
            "dit_mid": "#b984d4",
        },
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.012,
    )
    body.tag = "body"
    segs = 26

    def blob_ring(z: float, cy: float, rx: float, ry: float, skirt_amp: float, crown_amp: float = 0.0):
        pts = []
        for i in range(segs):
            # th = -pi/2 at i=0 (front-center x=0, y=-1)
            th = -math.pi / 2 + 2.0 * math.pi * i / segs
            phi = 2.0 * math.pi * i / segs
            ca, sa = math.cos(th), math.sin(th)
            # Broad undulating organic melted-jelly perimeter waves (soft asymmetric lobes)
            lobe_wave = (
                0.38 * math.cos(3.0 * phi)
                + 0.28 * math.sin(2.0 * phi + 0.4)
                + 0.22 * math.cos(5.0 * phi - 0.3)
                - 0.14 * math.cos(2.0 * phi)
            )
            w = 1.0 + skirt_amp * lobe_wave
            # Asymmetric wavy multi-lobed pudding crown
            crown_lobe = (
                0.55 * (1.0 - math.cos(2.0 * phi))
                + 0.28 * math.sin(phi + 0.35)
                + 0.18 * math.cos(3.0 * phi - 0.5)
            )
            zc = max(0.004, z + crown_amp * crown_lobe)
            pts.append(Vector((ca * rx * w, cy + sa * ry * w, zc)))
        return pts

    # Wide, low-slung jewel-faceted jelly cushion dome with broad puddle base & asymmetric wavy crown
    with L.mat_slot(body, "body"):
        ring_specs = [
            (0.004, 0.022, 0.455, 0.345, 0.175, 0.000),
            (0.028, 0.022, 0.495, 0.375, 0.185, 0.002),
            (0.060, 0.020, 0.478, 0.360, 0.150, 0.003),
            (0.100, 0.016, 0.432, 0.328, 0.108, 0.003),
            (0.145, 0.012, 0.394, 0.302, 0.070, 0.003),
            (0.195, 0.008, 0.366, 0.284, 0.042, 0.004),
            (0.250, 0.004, 0.344, 0.274, 0.026, 0.008),
            (0.305, 0.000, 0.326, 0.268, 0.022, 0.014),
            (0.360, 0.002, 0.304, 0.252, 0.028, 0.022),
            (0.410, 0.006, 0.270, 0.224, 0.038, 0.028),
            (0.452, 0.010, 0.220, 0.182, 0.046, 0.030),
            (0.484, 0.012, 0.158, 0.130, 0.042, 0.020),
            (0.504, 0.014, 0.092, 0.076, 0.028, 0.010),
            (0.514, 0.014, 0.038, 0.032, 0.012, 0.002),
        ]
        rings = [blob_ring(z, cy, rx, ry, sa, ca) for z, cy, rx, ry, sa, ca in ring_specs]

        def _ditto_pal(k: int, _i: int) -> str:
            if k <= 1:
                return "dit_dk"
            if k <= 3:
                return "dit_mid"
            if k >= 10:
                return "dit_lt"
            if k >= 7:
                return "dit_hi"
            return "dit_main"

        vr = body.loft(rings, _ditto_pal, closed=True, cap_start="dit_dk")
        body.fan(vr[-1], Vector((0.02, 0.014, 0.518)), "dit_lt")

        # Soft broad asymmetric wavy pudding crown lobes above Joe's face (no pointy center peak)
        body.sphere((0.145, 0.008, 0.452), 0.155, 0.130, 0.082, "dit_hi", segs=14, rings=7)
        body.sphere((-0.142, 0.014, 0.440), 0.142, 0.122, 0.074, "dit_hi", segs=14, rings=7)
        body.sphere((-0.022, 0.036, 0.468), 0.128, 0.114, 0.064, "dit_lt", segs=12, rings=6)

        # Two cute stubby blobby arm-nubs: +X raised in a playful wave, -X reaching out slightly lower
        # Arm.L (raised playful wave)
        body.tag = "body"
        body.sphere((0.265, -0.012, 0.305), 0.112, 0.100, 0.102, "dit_main", segs=12, rings=6)
        body.tag = "arm_l"
        L.catmull_tube(
            body,
            [
                (0.258, -0.012, 0.305),
                (0.335, -0.020, 0.352),
                (0.398, -0.028, 0.404),
                (0.428, -0.034, 0.440),
            ],
            [(0.108, 0.098), (0.096, 0.088), (0.080, 0.074), (0.062, 0.058)],
            segs=12,
            samples=3,
            pal_fn=lambda k, _i: "dit_lt" if k >= 7 else ("dit_hi" if k >= 4 else "dit_main"),
            cap_start="dit_main",
            cap_end="dit_lt",
        )
        body.sphere((0.428, -0.034, 0.440), 0.064, 0.060, 0.060, "dit_lt", segs=10, rings=5)

        # Arm.R (reaching out slightly lower)
        body.tag = "body"
        body.sphere((-0.278, -0.010, 0.255), 0.114, 0.102, 0.102, "dit_main", segs=12, rings=6)
        body.tag = "arm_r"
        L.catmull_tube(
            body,
            [
                (-0.270, -0.010, 0.255),
                (-0.348, -0.018, 0.268),
                (-0.415, -0.026, 0.284),
                (-0.448, -0.030, 0.296),
            ],
            [(0.110, 0.100), (0.098, 0.090), (0.082, 0.076), (0.064, 0.060)],
            segs=12,
            samples=3,
            pal_fn=lambda k, _i: "dit_lt" if k >= 7 else ("dit_hi" if k >= 4 else "dit_main"),
            cap_start="dit_main",
            cap_end="dit_lt",
        )
        body.sphere((-0.448, -0.030, 0.296), 0.066, 0.062, 0.062, "dit_lt", segs=10, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.06), (0.0, 0.0, 0.20)),
        ("Body", "Root", (0.0, 0.0, 0.20), (0.0, -0.01, 0.42)),
        ("Head", "Body", (0.0, -0.01, 0.42), (0.0, 0.0, 0.56)),
        ("Tail", "Body", (0.0, 0.18, 0.14), (0.0, 0.32, 0.12)),
        ("Arm.L", "Body", (0.265, -0.012, 0.305), (0.428, -0.034, 0.440)),
        ("Arm.R", "Body", (-0.278, -0.010, 0.255), (-0.448, -0.030, 0.296)),
        ("Leg.L", "Root", (0.16, 0.0, 0.12), (0.16, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.0, 0.12), (-0.16, 0.0, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="float", face_target=fc)


# --------------------------------------------------------------------------------------
# 7-10. EEVEELUTIONS (#133-#136) — Graceful quadruped fox/canine builds
# --------------------------------------------------------------------------------------
def build_vaporeonjoe_v34(spec: dict):
    """Regal high-detail Gen-1 Vaporeon: sleek arched cerulean-aqua aquatic-cat stance,
    broader gleaming cream-and-aqua scalloped webbed head-ears & sleek dorsal head crest
    seated deeply in skull, dramatic radial pleated white neck frill collar cleanly framing
    Joe's face, continuous bold dark-navy serrated dorsal fin-ridge down back & tail,
    and a sweeping arched mermaid tail ending in lush scalloped caudal flukes.
    """
    head_c = (0.0, -0.34, 0.59)
    head_r = (0.146, 0.140, 0.124)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "vap_fin": "#f7eab0",
            "vap_fin_hi": "#fcf4ce",
            "vap_navy": "#153a72",
            "vap_lt": "#74c2f5",
            "vap_frill_sh": "#dce6f2",
            "vap_claw": "#e8eff8",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    def _scalloped_fin_fan(
        root_pts,
        tip_pts,
        ray_fracs: tuple[float, ...],
        thick_root: float,
        thick_tip: float,
        scallop_depth: float,
        pal_sheet: str,
        pal_ray: str,
        pal_edge: str,
        rows: int = 5,
        cols_per_bay: int = 4,
    ):
        """Build a closed manifold scalloped, ribbed aquatic fin with integrated ray ridges."""
        n_bays = len(ray_fracs) - 1
        cols = n_bays * cols_per_bay + 1
        r_curve = core.catmull([Vector(p) for p in root_pts], samples=3)
        t_curve = core.catmull([Vector(p) for p in tip_pts], samples=3)

        def _sample_curve(curve, u: float) -> Vector:
            f = max(0.0, min(1.0, u)) * (len(curve) - 1)
            i0 = min(int(f), len(curve) - 2)
            return curve[i0].lerp(curve[i0 + 1], f - i0)

        # Compute scallop & ray profile across u in [0, 1]
        u_vals = []
        bay_s = []
        for b in range(n_bays):
            f0, f1 = ray_fracs[b], ray_fracs[b + 1]
            for c_i in range(cols_per_bay):
                s = c_i / cols_per_bay
                u_vals.append(f0 + (f1 - f0) * s)
                bay_s.append(s)
        u_vals.append(ray_fracs[-1])
        bay_s.append(0.0)

        grid = []
        for r in range(rows + 1):
            v = r / rows
            row = []
            for j in range(cols):
                u = u_vals[j]
                s = bay_s[j]
                # Concave scalloped arc between adjacent fin rays toward outer margin
                scallop_pull = scallop_depth * math.sin(math.pi * s) * (v ** 1.45)
                v_eff = max(0.0, v - scallop_pull)
                p0 = _sample_curve(r_curve, u)
                p1 = _sample_curve(t_curve, u)
                p = p0.lerp(p1, v_eff)
                # Subtle longitudinal camber for lively organic aquatic silhouette
                p_prev = _sample_curve(r_curve, max(0.0, u - 0.03)).lerp(_sample_curve(t_curve, max(0.0, u - 0.03)), v_eff)
                p_next = _sample_curve(r_curve, min(1.0, u + 0.03)).lerp(_sample_curve(t_curve, min(1.0, u + 0.03)), v_eff)
                across = p_next - p_prev
                along = p1 - p0
                n = across.cross(along)
                if n.length < 1e-6:
                    n = Vector((0.0, -1.0, 0.0))
                n.normalize()
                # Integrated raised rib thickness along each fin ray
                ray_dist = min(abs(u - rf) for rf in ray_fracs)
                rib_boost = max(0.0, 1.0 - ray_dist / 0.055)
                th = (thick_root + (thick_tip - thick_root) * v) * (1.0 + 0.95 * rib_boost * (1.0 - 0.45 * v))
                is_ray = ray_dist < 0.038
                row.append((p, n, th * 0.5, is_ray))
            grid.append(row)

        top = [[body.vert(p + n * ht) for (p, n, ht, _ir) in row] for row in grid]
        bot = [[body.vert(p - n * ht) for (p, n, ht, _ir) in row] for row in grid]

        for r in range(rows):
            for j in range(cols - 1):
                is_border = j == 0 or j == cols - 2
                on_ray = grid[r][j][3] or grid[r][j + 1][3]
                if is_border or r == rows - 1:
                    fpal = pal_edge
                elif on_ray:
                    fpal = pal_ray
                else:
                    fpal = pal_sheet
                body.face((top[r][j], top[r][j + 1], top[r + 1][j + 1], top[r + 1][j]), fpal)
                body.face((bot[r][j], bot[r + 1][j], bot[r + 1][j + 1], bot[r][j + 1]), fpal)
        for j in range(cols - 1):
            body.face((top[rows][j], top[rows][j + 1], bot[rows][j + 1], bot[rows][j]), pal_edge)
            body.face((top[0][j], bot[0][j], bot[0][j + 1], top[0][j + 1]), pal_ray)
        for r in range(rows):
            body.face((top[r][0], top[r + 1][0], bot[r + 1][0], bot[r][0]), pal_edge)
            body.face((top[r][cols - 1], bot[r][cols - 1], bot[r + 1][cols - 1], top[r + 1][cols - 1]), pal_edge)

    # Broader gleaming cream-and-aqua scalloped webbed head-ears & sleek dorsal head crest seated deeply in skull
    body.tag = "head"
    hz = head_c[2] + head_r[2] * 0.74
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            e_root = [
                (0.064 * side, head_c[1] + 0.012, head_c[2] + 0.072),
                (0.074 * side, head_c[1] + 0.014, head_c[2] + 0.025),
                (0.074 * side, head_c[1] + 0.014, head_c[2] - 0.018),
                (0.066 * side, head_c[1] + 0.012, head_c[2] - 0.052),
            ]
            e_tip = [
                (0.495 * side, head_c[1] + 0.145, head_c[2] + 0.300),
                (0.545 * side, head_c[1] + 0.165, head_c[2] + 0.185),
                (0.505 * side, head_c[1] + 0.150, head_c[2] + 0.065),
                (0.375 * side, head_c[1] + 0.105, head_c[2] - 0.020),
            ]
            _scalloped_fin_fan(
                e_root,
                e_tip,
                (0.0, 0.36, 0.70, 1.0),
                thick_root=0.028,
                thick_tip=0.010,
                scallop_depth=0.10,
                pal_sheet="vap_fin",
                pal_ray="vap_navy",
                pal_edge="main",
                rows=5,
                cols_per_bay=5,
            )

        # Sleek tapered cerulean-aqua central head crest fin with dark-navy spine
        L.curved_blade(
            body,
            (0.0, head_c[1] + 0.010, hz - 0.055),
            (0.0, head_c[1] + 0.055, hz + 0.125),
            (0.0, head_c[1] + 0.115, hz + 0.275),
            0.128,
            0.098,
            0.028,
            "main",
            "vap_navy",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )

    # Sleek arched cerulean-aqua quadruped stance flowing seamlessly into sweeping mermaid tail
    torso_z = 0.295
    body_r = 0.188
    y_chest, y_rump = -0.19, 0.21
    spine_ctrl = [
        (0.0, y_chest - 0.09, torso_z + 0.085),
        (0.0, y_chest, torso_z + 0.042),
        (0.0, -0.05, torso_z + 0.006),
        (0.0, 0.09, torso_z + 0.004),
        (0.0, y_rump, torso_z + 0.005),
        (0.0, 0.42, 0.235),
        (0.0, 0.64, 0.265),
        (0.0, 0.78, 0.365),
        (0.0, 0.79, 0.455),
        (0.0, 0.74, 0.505),
    ]
    spine_rads = [
        (body_r * 0.62, body_r * 0.56),
        (body_r * 1.12, body_r * 0.98),
        (body_r * 0.90, body_r * 0.80),
        (body_r * 0.92, body_r * 0.84),
        (body_r * 1.06, body_r * 0.94),
        (0.146, 0.132),
        (0.110, 0.100),
        (0.076, 0.070),
        (0.052, 0.048),
        (0.036, 0.034),
    ]
    with L.mat_slot(body, "matte"):
        pts_st, tans_st = L.catmull_tube(
            body,
            spine_ctrl,
            spine_rads,
            segs=16,
            samples=3,
            tag_fn=lambda t: "tail" if t > 0.44 else "body",
            pal_pos_fn=lambda k, _i, center, pos: "vap_lt" if (center.y < -0.08 and (pos - center).normalized().y < -0.22 and (pos - center).normalized().z < 0.22) else "main",
            cap_start="main",
            cap_end="vap_navy",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        seam_i = next(i for i in range(len(pts_st)) if i / max(1, len(pts_st) - 1) > 0.44)
        w_seam = L._curve_arc_weight_fn(pts_st, seam_i, half_w=0.22, b_lo="Body", b_hi="Tail")

        body.tag = "body"
        neck_b = (0.0, y_chest - 0.02, torso_z + body_r * 0.56)
        L.neck_bridge(body, neck_b, body_r * 0.66, body_r * 0.58, head_c, (1, 1, 1), "main", pal_front="vap_lt", head_r=head_r)

        # Dramatic radial pleated white neck frill collar cupping up behind head & draping smoothly down chest
        collar_c = Vector((0.0, -0.265, 0.465))
        n_ang = 44
        n_pleats = 11
        top_rings = []
        bot_rings = []
        radii_fracs = (0.26, 0.52, 0.78, 1.00)
        for rf in radii_fracs:
            tr, br = [], []
            for i in range(n_ang):
                th = -math.pi / 2 + 2.0 * math.pi * i / n_ang
                phi = 2.0 * math.pi * i / n_ang
                ca, sa = math.cos(th), math.sin(th)
                pleat_wave = math.cos(n_pleats * phi)
                scallop = 1.0 + 0.11 * (rf ** 1.15) * pleat_wave
                rx_f = 0.325 * rf * scallop
                ry_f = 0.215 * rf * scallop
                back_cup = max(0.0, sa)
                front_drop = max(0.0, -sa)
                side_cup = (1.0 - abs(sa))
                z_cup = (0.120 * back_cup + 0.060 * side_cup - 0.135 * front_drop) * (rf ** 1.1)
                z_pleat = 0.020 * (rf ** 1.2) * pleat_wave
                thick_h = 0.020 * (1.0 - 0.62 * rf)
                px = collar_c.x + ca * rx_f
                py = collar_c.y + sa * ry_f + 0.025 * front_drop * rf
                pz = collar_c.z + z_cup + z_pleat
                tr.append(Vector((px, py, pz + thick_h)))
                br.append(Vector((px, py, pz - thick_h)))
            top_rings.append(tr)
            bot_rings.append(br)
        collar_rings = top_rings + list(reversed(bot_rings))
        body.loft(
            collar_rings,
            lambda k, i: "vap_frill_sh" if (k in (1, 2, 5, 6) and i % 4 in (1, 2)) else "hi",
            closed=True,
        )

    # Sleek aquatic cerulean-blue cat paws grounded at Z=0
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, body_r * 0.84, y_chest + 0.04),
        ("arm_r", True, -1, body_r * 0.84, y_chest + 0.04),
        ("leg_l", False, 1, body_r * 0.88, y_rump - 0.04),
        ("leg_r", False, -1, body_r * 0.88, y_rump - 0.04),
    ):
        L.quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.01, 0.054, 0.032, "main", "main", pal_claw=None, claw_count=3)

    # Continuous bold dark-navy serrated dorsal fin-ridge rising proudly above back & tail surface!
    with L.mat_slot(body, "matte"):
        rv_st = core.catmull([Vector((r[0], r[1], 0.0)) for r in spine_rads], samples=3)
        ridge_start = 4
        ridge_end = len(pts_st) - 2
        ridge_pts = []
        for idx in range(ridge_start, ridge_end + 1):
            p = pts_st[idx]
            tan = tans_st[idx]
            r_surf = rv_st[idx].x
            up_v = tan.cross(Vector((1.0, 0.0, 0.0)))
            if up_v.length < 1e-5:
                up_v = Vector((0.0, 0.0, 1.0))
            else:
                up_v.normalize()
            if idx <= seam_i + 4:
                if up_v.z < 0.0:
                    up_v = -up_v
            else:
                if (up_v.z + up_v.y * 0.6) < 0.0:
                    up_v = -up_v
            ridge_pts.append((idx, p, tan, up_v, r_surf))

        # Continuous sawtooth serrated fin ribbon seated just inside actual spine surface
        n_r = len(ridge_pts)
        base_rings = []
        for s_i, (idx, p, tan, up_v, r_surf) in enumerate(ridge_pts):
            t_r = s_i / max(1, n_r - 1)
            tooth = 1.0 if (s_i % 2 == 1) else 0.28
            h_crest = (0.098 - 0.036 * t_r) * tooth
            w_base = 0.024 * (1.0 - 0.30 * t_r)
            w_top = 0.005
            base_c = p + up_v * max(0.015, r_surf - 0.022)
            top_c = p + up_v * (r_surf + h_crest) + tan * (0.016 if (s_i % 2 == 1) else 0.0)
            body.tag = "tail" if idx >= seam_i else "body"
            base_rings.append(
                [
                    base_c + Vector((w_base, 0.0, 0.0)),
                    top_c + Vector((w_top, 0.0, 0.0)),
                    top_c - Vector((w_top, 0.0, 0.0)),
                    base_c - Vector((w_base, 0.0, 0.0)),
                ]
            )
        body.tag = "tail"
        body.loft(base_rings, "vap_navy", closed=True, cap_start="vap_navy", cap_end="vap_navy")

        # Sweeping arched mermaid tail ending in lush scalloped caudal flukes (gracefully framed below ear height!)
        fb = Vector(spine_ctrl[-1])
        body.sphere(fb, 0.042, 0.040, 0.038, "vap_navy", segs=8, rings=5)
        for side in (1, -1):
            fluke_root = [
                fb + Vector((0.010 * side, -0.020, -0.012)),
                fb + Vector((0.024 * side, 0.004, 0.006)),
                fb + Vector((0.012 * side, 0.028, 0.018)),
            ]
            fluke_tip = [
                fb + Vector((0.33 * side, -0.09, -0.06)),
                fb + Vector((0.43 * side, -0.02, 0.04)),
                fb + Vector((0.32 * side, 0.07, 0.11)),
            ]
            _scalloped_fin_fan(
                fluke_root,
                fluke_tip,
                (0.0, 0.50, 1.0),
                thick_root=0.032,
                thick_tip=0.009,
                scallop_depth=0.11,
                pal_sheet="main",
                pal_ray="vap_navy",
                pal_edge="vap_navy",
                rows=5,
                cols_per_bay=5,
            )

    t0 = (0.0, y_rump + 0.05, torso_z - 0.01)
    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, torso_z)),
        ("Body", "Root", (0.0, 0.02, torso_z), neck_b),
        ("Head", "Body", neck_b, (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", t0, (0.0, 0.72, 0.45)),
        ("Arm.L", "Root", (body_r * 0.74, y_chest + 0.04, torso_z - 0.02), (body_r * 0.74, y_chest + 0.01, 0.02)),
        ("Arm.R", "Root", (-body_r * 0.74, y_chest + 0.04, torso_z - 0.02), (-body_r * 0.74, y_chest + 0.01, 0.02)),
        ("Leg.L", "Root", (body_r * 0.80, y_rump - 0.04, torso_z - 0.02), (body_r * 0.80, y_rump - 0.07, 0.02)),
        ("Leg.R", "Root", (-body_r * 0.80, y_rump - 0.04, torso_z - 0.02), (-body_r * 0.80, y_rump - 0.07, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c, weight_overrides={"body": w_seam, "tail": w_seam})


def build_jolteonjoe_v34(spec: dict):
    """High-detail Gen-1 Jolteon lightning-fox build:
    sleek athletic crouched lightning-fox torso & agile digitigrade legs with grounded paws,
    tall dark-lined pointed fox ears with crisp outer lightning notches deeply seated on skull,
    bold spiky cheek tufts, dramatic L/R-symmetric jagged snowy-white lightning-bolt neck ruff
    flaring sharply around chest & shoulders, and bold sunlit-yellow lightning-wedge hindquarters
    & rear electric spine fringe.
    """
    head_c = (0.0, -0.320, 0.560)
    head_r = (0.156, 0.144, 0.126)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "jolt_white": "#fbfcfe",
            "jolt_white_hi": "#ffffff",
            "jolt_white_sh": "#dce4f0",
            "jolt_ear_in": "#221830",
            "jolt_gold_lt": "#ffdf48",
            "jolt_amber": "#c99114",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    def _lightning_spike(
        base,
        mid,
        tip,
        w_base: float,
        w_mid: float,
        thick: float,
        pal_top: str,
        pal_bot: str,
        up_hint: Vector = Vector((0.0, 0.0, 1.0)),
    ):
        """Sculpt a crisp jewel-faceted 3D triangular lightning-spike prism."""
        b, m, t = Vector(base), Vector(mid), Vector(tip)
        ctrl = m * 2.0 - (b + t) * 0.5
        pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in (0.0, 0.25, 0.52, 0.78, 1.0)]
        widths = [w_base, w_base * 0.42 + w_mid * 0.56, w_mid * 0.88, w_mid * 0.46, max(0.005, w_mid * 0.08)]
        thicks = [thick, thick * 0.88, thick * 0.70, thick * 0.42, max(0.003, thick * 0.12)]
        rings = []
        for i, p in enumerate(pts):
            tan = pts[min(i + 1, 4)] - pts[max(i - 1, 0)]
            u, v = core.ortho_frame(tan, up_hint)
            hw, ht = widths[i] * 0.5, thicks[i] * 0.5
            rings.append([
                p + u * hw,
                p + v * ht,
                p - u * hw,
                p - v * (ht * 0.74),
            ])
        vr = body.loft(rings, lambda _k, idx: pal_top if idx in (0, 1) else pal_bot, cap_start=pal_bot)
        tan_end = (t - pts[-2]).normalized() if (t - pts[-2]).length > 1e-5 else (t - b).normalized()
        body.fan(vr[-1], t + tan_end * max(0.004, w_mid * 0.06), pal_top)

    # Tall swept dark-lined pointed fox ears with built-in outer lightning-notch silhouette seated deeply in skull
    body.tag = "head"
    hz = head_c[2] + head_r[2] * 0.72
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            eb = Vector((0.056 * side, head_c[1] + 0.012, hz - 0.058))
            et = eb + Vector((0.295 * side, 0.092, 0.388))
            ear_prof = (
                (0.00, 0.052, 0.052, 0.048),
                (0.24, 0.088, 0.092, 0.054),
                (0.47, 0.074, 0.122, 0.048),
                (0.51, 0.070, 0.072, 0.042),
                (0.71, 0.050, 0.098, 0.036),
                (0.75, 0.046, 0.054, 0.028),
                (0.90, 0.024, 0.028, 0.018),
            )
            e_rings = []
            for tf, w_in, w_out, t_e in ear_prof:
                p_e = eb.lerp(et, tf) + Vector((0.0, 0.004 * math.sin(tf * math.pi), 0.0))
                x_mid = 0.5 * (w_out - w_in) * side
                e_rings.append([
                    p_e + Vector((w_out * side, 0.010, 0.0)),
                    p_e + Vector((x_mid + (w_out + w_in) * 0.12 * side, 0.028, 0.0)),
                    p_e + Vector((-w_in * side, 0.010, 0.0)),
                    p_e + Vector((x_mid - (w_out + w_in) * 0.14 * side, -t_e * 0.36, 0.0)),
                    p_e + Vector((x_mid + (w_out + w_in) * 0.14 * side, -t_e * 0.36, 0.0)),
                ])
            vr_ear = body.loft(e_rings, "main", cap_start="main")
            body.fan(vr_ear[-1], et, "main")
            # Broad dark indigo-charcoal inner ear hollow cleanly framed inside yellow outer rim
            L.curved_blade(
                body,
                eb + Vector((0.012 * side, -0.014, 0.042)),
                eb.lerp(et, 0.48) + Vector((0.004 * side, -0.018, 0.006)),
                eb.lerp(et, 0.84) + Vector((-0.004 * side, -0.010, -0.006)),
                0.082,
                0.104,
                0.018,
                "jolt_ear_in",
                "jolt_ear_in",
                up_hint=Vector((0.0, 1.0, 0.32)),
            )

            # Bold spiky fox cheek tufts flaring sharply out-and-back (clearly visible in front & 3/4 view)
            for dz, x_out, y_back, w_q in ((-0.024, 0.228, 0.125, 0.068), (0.026, 0.242, 0.155, 0.072)):
                qb = Vector((0.098 * side, head_c[1] + 0.020, head_c[2] + dz))
                qm = Vector(((0.105 + (x_out - 0.105) * 0.52) * side, head_c[1] + 0.020 + y_back * 0.48, head_c[2] + dz + 0.018))
                qt = Vector((x_out * side, head_c[1] + 0.020 + y_back, head_c[2] + dz + 0.048))
                _lightning_spike(qb, qm, qt, w_q, w_q * 0.82, 0.034, "jolt_gold_lt", "main", up_hint=Vector((0.0, 0.25, 0.96)))
            # Crisp crown forehead spikes between ears
            _lightning_spike(
                (0.022 * side, head_c[1] + 0.006, hz - 0.018),
                (0.032 * side, head_c[1] + 0.018, hz + 0.024),
                (0.046 * side, head_c[1] + 0.036, hz + 0.068),
                0.046,
                0.036,
                0.024,
                "jolt_gold_lt",
                "main",
                up_hint=Vector((0.0, -1.0, 0.2)),
            )

    # Sleek athletic lightning-fox torso with sculpted V-chest (no low belly sag) & strong haunches
    body.tag = "body"
    torso_z = 0.304
    body_r = 0.194
    y_chest, y_rump = -0.172, 0.208
    spine_ctrl = [
        (0.0, y_chest - 0.09, torso_z + 0.072),
        (0.0, y_chest, torso_z + 0.028),
        (0.0, -0.04, torso_z - 0.002),
        (0.0, 0.08, torso_z + 0.008),
        (0.0, y_rump - 0.02, torso_z + 0.024),
        (0.0, y_rump + 0.08, torso_z + 0.018),
    ]
    spine_rads = [
        (body_r * 0.62, body_r * 0.54),
        (body_r * 1.04, body_r * 0.90),
        (body_r * 0.78, body_r * 0.70),
        (body_r * 0.82, body_r * 0.74),
        (body_r * 1.04, body_r * 0.90),
        (body_r * 0.78, body_r * 0.66),
    ]
    with L.mat_slot(body, "matte"):
        L.catmull_tube(
            body,
            spine_ctrl,
            spine_rads,
            segs=16,
            samples=3,
            pal_fn=lambda k, i: "jolt_gold_lt" if (k <= 4 and i in (1, 2, 14, 15)) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        neck_b = (0.0, y_chest - 0.02, torso_z + body_r * 0.48)
        L.neck_bridge(body, neck_b, body_r * 0.68, body_r * 0.58, head_c, (1, 1, 1), "main", head_r=head_r)

        # Bold strictly-symmetric jagged snowy-white lightning-bolt neck ruff flaring sharply across chest & shoulders
        collar_c = Vector((0.0, -0.240, 0.434))
        n_ang = 24
        ruff_base_rings = []
        for rf, z_off, th_h in ((0.42, 0.010, 0.028), (0.76, -0.008, 0.020), (1.00, -0.020, 0.011)):
            tr_r, br_r = [], []
            for i in range(n_ang):
                th = -math.pi / 2 + 2.0 * math.pi * i / n_ang
                ca, sa = math.cos(th), math.sin(th)
                front_d = max(0.0, -sa)
                back_u = max(0.0, sa)
                is_peak = (i % 2 == 0)
                zig = (1.14 if is_peak else 0.88) if rf > 0.6 else 1.0
                px = ca * 0.195 * rf * zig
                py = collar_c.y + sa * 0.145 * rf * zig + 0.025 * back_u * rf
                pz = collar_c.z + z_off + (0.065 * back_u - 0.095 * front_d) * rf
                tr_r.append(Vector((px, py, pz + th_h)))
                br_r.append(Vector((px, py, pz - th_h)))
            ruff_base_rings.append((tr_r, br_r))
        body.loft(
            [r[0] for r in ruff_base_rings] + list(reversed([r[1] for r in ruff_base_rings])),
            lambda k, i: "jolt_white_sh" if k >= 3 else ("jolt_white_hi" if k <= 1 else "jolt_white"),
            closed=True,
        )

        # Tier 1: Strictly symmetric bold flat-faceted lightning-bolt collar blades flaring radially around chest & shoulders
        _lightning_spike(
            (0.0, collar_c.y - 0.090, collar_c.z - 0.008),
            (0.0, collar_c.y - 0.118, collar_c.z - 0.108),
            (0.0, collar_c.y - 0.088, collar_c.z - 0.215),
            0.132,
            0.114,
            0.040,
            "jolt_white_hi",
            "jolt_white_sh",
            up_hint=Vector((0.0, -1.0, 0.25)),
        )
        _lightning_spike(
            (0.0, collar_c.y + 0.090, collar_c.z + 0.022),
            (0.0, collar_c.y + 0.170, collar_c.z + 0.088),
            (0.0, collar_c.y + 0.245, collar_c.z + 0.155),
            0.118,
            0.096,
            0.048,
            "jolt_white_hi",
            "jolt_white_sh",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        for side in (1, -1):
            ruff_specs = (
                (0.058, -0.072, -0.012, 0.175, -0.098, -0.192, 0.126, 0.108, 0.044, (0.25 * side, -0.95, 0.20)),
                (0.098, -0.038, -0.004, 0.328, -0.024, -0.122, 0.138, 0.118, 0.046, (0.20 * side, -0.75, 0.62)),
                (0.112, 0.005, 0.006, 0.365, 0.062, -0.032, 0.134, 0.114, 0.044, (0.15 * side, -0.25, 0.95)),
                (0.095, 0.050, 0.018, 0.305, 0.155, 0.078, 0.124, 0.104, 0.044, (0.25 * side, 0.20, 0.95)),
                (0.055, 0.080, 0.024, 0.190, 0.220, 0.148, 0.112, 0.094, 0.042, (0.45 * side, 0.15, 0.88)),
            )
            for x0, dy0, dz0, x2, dy2, dz2, w0, w1, thk, uv_t in ruff_specs:
                p0 = Vector((x0 * side, collar_c.y + dy0, collar_c.z + dz0))
                p2 = Vector((x2 * side, collar_c.y + dy2, collar_c.z + dz2))
                p1 = p0.lerp(p2, 0.50) + Vector((0.012 * side, -0.010 if dy2 < 0 else 0.006, 0.012))
                _lightning_spike(p0, p1, p2, w0, w1, thk, "jolt_white_hi", "jolt_white_sh", up_hint=Vector(uv_t))

            for x0, dy0, dz0, x2, dy2, dz2 in (
                (0.052, -0.068, 0.004, 0.152, -0.088, -0.082),
                (0.092, -0.015, 0.012, 0.252, 0.018, -0.010),
                (0.078, 0.048, 0.020, 0.220, 0.145, 0.098),
            ):
                p0 = Vector((x0 * side, collar_c.y + dy0, collar_c.z + dz0))
                p2 = Vector((x2 * side, collar_c.y + dy2, collar_c.z + dz2))
                p1 = p0.lerp(p2, 0.50) + Vector((0.0, 0.0, 0.010))
                _lightning_spike(p0, p1, p2, 0.088, 0.076, 0.036, "jolt_white_hi", "jolt_white")

    # Agile athletic fox legs & crisp grounded paws at Z=0 (clean golden hips, no dark blotches!)
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, body_r * 0.88, y_chest + 0.035),
        ("arm_r", True, -1, body_r * 0.88, y_chest + 0.035),
        ("leg_l", False, 1, body_r * 0.92, y_rump - 0.040),
        ("leg_r", False, -1, body_r * 0.92, y_rump - 0.040),
    ):
        body.tag = "body"
        body.sphere((lx * side * 0.82, ly, torso_z - 0.010), 0.084, 0.088, 0.086, "main", segs=8, rings=5)
        L.quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.012, 0.062, 0.034, "main", "main", pal_claw=None, claw_count=3)
        body.tag = tag
        _lightning_spike(
            (lx * side * 0.94, ly, 0.155),
            (lx * side * 1.06, ly + 0.075, 0.185),
            (lx * side * 1.18, ly + 0.150, 0.235),
            0.058,
            0.048,
            0.032,
            "jolt_gold_lt",
            "jolt_amber",
            up_hint=Vector((0.0, 0.0, 1.0)),
        )

    # Bold swept-back sunlit-yellow dorsal spine fringe + wide spiky hindquarters sunburst crown
    body.tag = "body"
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            for dy_t, dz_t, ln, x_out in ((-0.07, 0.095, 0.17, 0.125), (0.04, 0.105, 0.21, 0.165)):
                p0 = Vector((body_r * 0.26 * side, dy_t, torso_z + dz_t * 0.55))
                p2 = Vector(((body_r * 0.34 + x_out) * side, dy_t + ln * 0.92, torso_z + dz_t + ln * 0.38))
                p1 = p0.lerp(p2, 0.50) + Vector((0.0, 0.0, 0.018))
                _lightning_spike(p0, p1, p2, 0.110, 0.094, 0.056, "jolt_gold_lt", "main", up_hint=Vector((0.28 * side, 0.0, 1.0)))
        for dy_t, ln in ((-0.08, 0.16), (0.04, 0.20)):
            p0 = Vector((0.0, dy_t, torso_z + body_r * 0.48))
            p2 = Vector((0.0, dy_t + ln * 0.94, torso_z + body_r * 0.72 + ln * 0.56))
            p1 = p0.lerp(p2, 0.50) + Vector((0.0, 0.0, 0.020))
            _lightning_spike(p0, p1, p2, 0.114, 0.098, 0.060, "jolt_gold_lt", "main", up_hint=Vector((1.0, 0.0, 0.0)))

    body.tag = "tail"
    rump_c = Vector((0.0, y_rump + 0.01, torso_z + 0.015))
    with L.mat_slot(body, "matte"):
        body.sphere(rump_c, 0.140, 0.146, 0.124, "main", segs=10, rings=6)
        for ang_deg, ln, z_lift_q, w_b in (
            (-45, 0.32, 0.21, 0.140),
            (-22, 0.36, 0.26, 0.146),
            (0, 0.39, 0.29, 0.152),
            (22, 0.36, 0.26, 0.146),
            (45, 0.32, 0.21, 0.140),
        ):
            a = math.radians(ang_deg)
            p0 = rump_c + Vector((math.sin(a) * 0.045, -0.02, 0.022))
            p2 = rump_c + Vector((math.sin(a) * 0.34, ln * math.cos(a * 0.4), z_lift_q))
            p1 = p0.lerp(p2, 0.50) + Vector((0.0, 0.01, 0.020))
            _lightning_spike(p0, p1, p2, w_b, w_b * 0.86, 0.074, "jolt_gold_lt", "main", up_hint=Vector((0.28 * math.sin(a), 0.12, 1.0)))
        for ang_deg, ln, z_lift_q, w_b in (
            (-68, 0.30, 0.09, 0.136),
            (-38, 0.36, 0.14, 0.140),
            (-14, 0.40, 0.18, 0.144),
            (14, 0.40, 0.18, 0.144),
            (38, 0.36, 0.14, 0.140),
            (68, 0.30, 0.09, 0.136),
        ):
            a = math.radians(ang_deg)
            p0 = rump_c + Vector((math.sin(a) * 0.055, 0.0, 0.0))
            p2 = rump_c + Vector((math.sin(a) * 0.41, ln * math.cos(a * 0.48), z_lift_q))
            p1 = p0.lerp(p2, 0.50) + Vector((0.0, 0.0, 0.014))
            _lightning_spike(p0, p1, p2, w_b, w_b * 0.85, 0.072, "main", "jolt_amber", up_hint=Vector((0.22 * math.sin(a), 0.0, 1.0)))
        for ang_deg, ln, z_lift_q in ((-46, 0.28, -0.02), (-16, 0.33, 0.03), (16, 0.33, 0.03), (46, 0.28, -0.02)):
            a = math.radians(ang_deg)
            p0 = rump_c + Vector((math.sin(a) * 0.045, 0.01, -0.02))
            p2 = rump_c + Vector((math.sin(a) * 0.32, ln * math.cos(a * 0.42), z_lift_q))
            p1 = p0.lerp(p2, 0.50)
            _lightning_spike(p0, p1, p2, 0.122, 0.104, 0.066, "main", "jolt_amber", up_hint=Vector((0.0, 0.0, 1.0)))

    def _jolt_tail_w(pos: Vector):
        if pos.y < y_rump - 0.02:
            return {"Body": 1.0}
        if pos.y > y_rump + 0.14:
            return {"Tail": 1.0}
        t = (pos.y - (y_rump - 0.02)) / 0.16
        return {"Body": 1.0 - t, "Tail": t}

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, torso_z)),
        ("Body", "Root", (0.0, 0.02, torso_z), neck_b),
        ("Head", "Body", neck_b, (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, y_rump + 0.02, torso_z + 0.01), (0.0, 0.56, 0.46)),
        ("Arm.L", "Root", (body_r * 0.76, y_chest + 0.035, torso_z - 0.02), (body_r * 0.76, y_chest + 0.005, 0.02)),
        ("Arm.R", "Root", (-body_r * 0.76, y_chest + 0.035, torso_z - 0.02), (-body_r * 0.76, y_chest + 0.005, 0.02)),
        ("Leg.L", "Root", (body_r * 0.80, y_rump - 0.040, torso_z - 0.02), (body_r * 0.80, y_rump - 0.070, 0.02)),
        ("Leg.R", "Root", (-body_r * 0.80, y_rump - 0.040, torso_z - 0.02), (-body_r * 0.80, y_rump - 0.070, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c, weight_overrides={"tail": _jolt_tail_w})


def build_eeveelution_ob(spec: dict):
    """Ultra-cute, sleek Gen-1 Eevee fox-cub quadruped:
    graceful dark-brown-lined angled fox ears deeply seated in skull, cute feathered crown
    fur tuft, lush multi-tiered pillowy cream neck mane framing Joe's face cleanly, sleek
    compact warm-brown torso & dainty 3-toed paws, and a grand lush cream-tipped brushy
    fox tail curving proudly behind.
    """
    head_c = (0.0, -0.315, 0.555)
    head_r = (0.146, 0.140, 0.124)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "eev_brown": "#c28240",
            "eev_brown_lt": "#da9c56",
            "eev_brown_dk": "#784822",
            "eev_cream": "#f7ebd2",
            "eev_cream_hi": "#fff6e6",
            "eev_cream_sh": "#dec79b",
            "eev_ear_in": "#422410",
            "eev_paw": "#6b3e1e",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="eev_brown",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    def _mane_petal(base, mid, tip, w_base: float, w_mid: float, thick: float, pal_front: str, pal_back: str, out_dir: Vector):
        """Sculpt a plush, pillowy jewel-faceted fur mane petal with strictly symmetric outward color orientation."""
        b, m, t = Vector(base), Vector(mid), Vector(tip)
        ctrl = m * 2.0 - (b + t) * 0.5
        pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in (0.0, 0.24, 0.50, 0.76, 1.0)]
        widths = [w_base, w_base * 0.35 + w_mid * 0.74, w_mid, w_mid * 0.68, max(0.016, w_mid * 0.20)]
        thicks = [thick, thick * 0.94, thick * 0.80, thick * 0.54, max(0.010, thick * 0.22)]
        out_n = out_dir.normalized()
        rings = []
        for i, p in enumerate(pts):
            tan = (pts[min(i + 1, 4)] - pts[max(i - 1, 0)]).normalized()
            v = out_n - tan * out_n.dot(tan)
            if v.length < 1e-5:
                u, v = core.ortho_frame(tan, Vector((0.0, -1.0, 0.0)))
            else:
                v.normalize()
                u = v.cross(tan).normalized()
            hw, ht = widths[i] * 0.5, thicks[i] * 0.5
            rings.append([
                p + u * hw,
                p + u * (hw * 0.56) + v * (ht * 0.74),
                p + v * ht,
                p - u * (hw * 0.56) + v * (ht * 0.74),
                p - u * hw,
                p - u * (hw * 0.56) - v * (ht * 0.58),
                p - v * (ht * 0.76),
                p + u * (hw * 0.56) - v * (ht * 0.58),
            ])
        vr = body.loft(rings, lambda _k, idx: pal_front if idx in (0, 1, 2, 3, 4) else pal_back, cap_start=pal_back)
        tan_end = (t - pts[-2]).normalized() if (t - pts[-2]).length > 1e-5 else (t - b).normalized()
        body.fan(vr[-1], t + tan_end * max(0.006, w_mid * 0.07), pal_front)

    # Bigger graceful dark-brown-lined angled fox ears deeply seated in skull
    body.tag = "head"
    hz = head_c[2] + head_r[2] * 0.74
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            eb = Vector((0.062 * side, head_c[1] + 0.015, hz - 0.052))
            em1 = eb + Vector((0.095 * side, 0.024, 0.125))
            em2 = eb + Vector((0.205 * side, 0.050, 0.245))
            et = eb + Vector((0.292 * side, 0.076, 0.335))
            e_rings = []
            for p_e, w_e, t_e in (
                (eb, 0.096, 0.042),
                (em1, 0.172, 0.054),
                (em2, 0.152, 0.042),
                (eb.lerp(et, 0.85), 0.076, 0.024),
            ):
                e_rings.append(
                    [
                        p_e + Vector((w_e * 0.52 * side, 0.012, 0.0)),
                        p_e + Vector((w_e * 0.18 * side, 0.032, 0.0)),
                        p_e + Vector((-w_e * 0.52 * side, 0.012, 0.0)),
                        p_e + Vector((-w_e * 0.20 * side, -t_e * 0.36, 0.0)),
                        p_e + Vector((w_e * 0.20 * side, -t_e * 0.36, 0.0)),
                    ]
                )
            vr_ear = body.loft(e_rings, "eev_brown", cap_start="eev_brown")
            body.fan(vr_ear[-1], et, "eev_brown")
            # Broad dark-chocolate inner ear hollow cleanly framed inside outer warm-brown rim
            L.curved_blade(
                body,
                eb + Vector((0.010 * side, -0.015, 0.038)),
                em1.lerp(em2, 0.44) + Vector((0.010 * side, -0.020, 0.010)),
                eb.lerp(et, 0.82) + Vector((0.0, -0.012, -0.008)),
                0.088,
                0.118,
                0.022,
                "eev_ear_in",
                "eev_ear_in",
                up_hint=Vector((0.0, 1.0, 0.32)),
            )

        # Cute soft short warm-brown crown fur tufts nestled gently above Joe's brow
        tuft_root = Vector((0.0, head_c[1] + 0.006, head_c[2] + head_r[2] * 0.72))
        body.sphere(tuft_root, 0.056, 0.054, 0.040, "eev_brown", segs=10, rings=5)
        L.curved_blade(
            body,
            tuft_root + Vector((0.0, -0.006, -0.005)),
            Vector((0.0, head_c[1] + 0.008, hz + 0.024)),
            Vector((0.0, head_c[1] + 0.026, hz + 0.052)),
            0.072,
            0.054,
            0.026,
            "eev_brown_lt",
            "eev_brown",
            up_hint=Vector((0.0, -1.0, 0.2)),
        )
        for side in (1, -1):
            L.curved_blade(
                body,
                tuft_root + Vector((0.014 * side, 0.004, -0.006)),
                Vector((0.036 * side, head_c[1] + 0.014, hz + 0.016)),
                Vector((0.056 * side, head_c[1] + 0.034, hz + 0.038)),
                0.058,
                0.044,
                0.022,
                "eev_brown_lt",
                "eev_brown",
                up_hint=Vector((0.0, -1.0, 0.2)),
            )

    # Sleek compact warm-brown fox-cub torso
    body.tag = "body"
    torso_z = 0.285
    body_r = 0.184
    y_chest, y_rump = -0.175, 0.205
    spine_ctrl = [
        (0.0, y_chest - 0.085, torso_z + 0.072),
        (0.0, y_chest, torso_z + 0.028),
        (0.0, -0.04, torso_z - 0.004),
        (0.0, 0.09, torso_z + 0.006),
        (0.0, y_rump - 0.02, torso_z + 0.018),
        (0.0, y_rump + 0.08, torso_z + 0.004),
    ]
    spine_rads = [
        (body_r * 0.60, body_r * 0.54),
        (body_r * 1.12, body_r * 0.96),
        (body_r * 0.95, body_r * 0.84),
        (body_r * 0.94, body_r * 0.84),
        (body_r * 1.10, body_r * 0.94),
        (body_r * 0.78, body_r * 0.66),
    ]
    with L.mat_slot(body, "matte"):
        L.catmull_tube(
            body,
            spine_ctrl,
            spine_rads,
            segs=16,
            samples=2,
            pal_fn=lambda k, i: "eev_brown_lt" if (k <= 4 and i in (1, 2, 14, 15)) else "eev_brown",
            cap_start="eev_brown",
            cap_end="eev_brown",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        neck_b = (0.0, y_chest - 0.015, torso_z + body_r * 0.50)
        L.neck_bridge(body, neck_b, body_r * 0.66, body_r * 0.56, head_c, (1, 1, 1), "eev_brown", pal_front="eev_cream", head_r=head_r)

        # LUSH MULTI-TIERED FLUFFY CREAM NECK MANE framing Joe's face cleanly (soft cloud-collar + symmetric petals)
        collar_c = Vector((0.0, -0.220, 0.422))
        n_ang = 32
        cloud_rings = []
        for rf, z_bias in (
            (0.42, 0.048),
            (0.76, 0.028),
            (1.00, -0.012),
            (0.82, -0.068),
            (0.46, -0.098),
        ):
            ring = []
            for i in range(n_ang):
                th = -math.pi / 2 + 2.0 * math.pi * i / n_ang
                phi = 2.0 * math.pi * i / n_ang
                ca, sa = math.cos(th), math.sin(th)
                front_drop = max(0.0, -sa)
                back_lift = max(0.0, sa)
                lobe = 1.0 + 0.08 * (rf ** 1.1) * math.cos(8.0 * phi)
                rx_m = 0.214 * rf * lobe + 0.018 * rf * front_drop
                ry_m = 0.182 * rf * lobe + 0.018 * rf * front_drop
                pz = collar_c.z + z_bias - 0.084 * front_drop * rf + 0.040 * back_lift * rf
                ring.append(Vector((ca * rx_m, collar_c.y + sa * ry_m, pz)))
            cloud_rings.append(ring)
        body.loft(
            cloud_rings,
            lambda k, _i: "eev_cream_hi" if k == 1 else ("eev_cream_sh" if k >= 3 else "eev_cream"),
            closed=True,
        )

        # Overlapping pillowy cream fur-petals (100% L/R color symmetry via explicit out_dir)
        _mane_petal((0.0, -0.285, 0.405), (0.0, -0.358, 0.295), (0.0, -0.305, 0.185), 0.175, 0.205, 0.128, "eev_cream_hi", "eev_cream_sh", Vector((0.0, -1.0, 0.25)))
        for side in (1, -1):
            _mane_petal(
                (0.072 * side, -0.285, 0.410),
                (0.148 * side, -0.340, 0.318),
                (0.126 * side, -0.292, 0.215),
                0.145,
                0.168,
                0.108,
                "eev_cream_hi",
                "eev_cream_sh",
                Vector((0.55 * side, -0.82, 0.22)),
            )
            _mane_petal(
                (0.108 * side, -0.228, 0.425),
                (0.232 * side, -0.242, 0.370),
                (0.224 * side, -0.215, 0.278),
                0.138,
                0.164,
                0.102,
                "eev_cream",
                "eev_cream_sh",
                Vector((0.92 * side, -0.32, 0.22)),
            )
            _mane_petal(
                (0.102 * side, -0.148, 0.448),
                (0.210 * side, -0.118, 0.415),
                (0.200 * side, -0.095, 0.335),
                0.130,
                0.152,
                0.095,
                "eev_cream",
                "eev_cream_sh",
                Vector((0.90 * side, 0.35, 0.22)),
            )
            _mane_petal(
                (0.062 * side, -0.108, 0.468),
                (0.110 * side, -0.038, 0.468),
                (0.092 * side, 0.005, 0.408),
                0.124,
                0.145,
                0.090,
                "eev_cream_hi",
                "eev_cream",
                Vector((0.45 * side, 0.85, 0.30)),
            )
        _mane_petal((0.0, -0.098, 0.478), (0.0, -0.015, 0.486), (0.0, 0.040, 0.425), 0.135, 0.155, 0.092, "eev_cream_hi", "eev_cream", Vector((0.0, 1.0, 0.30)))

    # Dainty fox-cub legs & rounded 3-toed warm-brown paws grounded cleanly at Z=0
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, body_r * 0.86, y_chest + 0.04),
        ("arm_r", True, -1, body_r * 0.86, y_chest + 0.04),
        ("leg_l", False, 1, body_r * 0.90, y_rump - 0.04),
        ("leg_r", False, -1, body_r * 0.90, y_rump - 0.04),
    ):
        body.tag = "body"
        body.sphere((lx * side * 0.82, ly, torso_z - 0.01), 0.074, 0.078, 0.076, "eev_brown", segs=8, rings=5)
        L.quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.02, 0.056, 0.033, "eev_brown", "eev_brown", pal_claw=None, claw_count=3)

    # Grand lush cream-tipped brushy fox tail curving proudly behind with crisp zig-zag collar!
    body.tag = "tail"
    t0 = (0.0, y_rump + 0.01, torso_z + 0.015)
    tail_ctrl = [
        t0,
        (0.0, 0.36, 0.33),
        (0.0, 0.52, 0.48),
        (0.0, 0.54, 0.66),
        (0.0, 0.45, 0.80),
        (0.0, 0.34, 0.89),
        (0.0, 0.27, 0.94),
    ]
    tail_rads = [
        (0.088, 0.084),
        (0.180, 0.168),
        (0.228, 0.212),
        (0.204, 0.190),
        (0.132, 0.122),
        (0.056, 0.052),
        (0.012, 0.012),
    ]

    def _eev_tail_pal(k, i, center: Vector, pos: Vector) -> str:
        # Crisp symmetric zig-zag transition from warm chestnut base to lush cream tip
        zig = 1 if (i % 2 == 0) else 0
        if k >= 8 + zig:
            return "eev_cream_hi" if (pos - center).z > 0.02 else "eev_cream"
        if k >= 7:
            return "eev_cream_sh" if zig else "eev_brown_lt"
        return "eev_brown_dk" if (pos - center).z < -0.06 else "eev_brown"

    with L.mat_slot(body, "matte"):
        pts_t, _tans_t = L.catmull_tube(
            body,
            tail_ctrl,
            tail_rads,
            segs=16,
            samples=3,
            pal_pos_fn=_eev_tail_pal,
            cap_start="eev_brown",
            cap_end="eev_cream_hi",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )

    def _eev_tail_w(pos: Vector):
        if pos.y < y_rump - 0.02:
            return {"Body": 1.0}
        if pos.y > y_rump + 0.14:
            return {"Tail": 1.0}
        t = (pos.y - (y_rump - 0.02)) / 0.16
        return {"Body": 1.0 - t, "Tail": t}

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, torso_z)),
        ("Body", "Root", (0.0, 0.02, torso_z), neck_b),
        ("Head", "Body", neck_b, (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", t0, (0.0, 0.52, 0.66)),
        ("Arm.L", "Root", (body_r * 0.74, y_chest + 0.04, torso_z - 0.02), (body_r * 0.74, y_chest + 0.01, 0.02)),
        ("Arm.R", "Root", (-body_r * 0.74, y_chest + 0.04, torso_z - 0.02), (-body_r * 0.74, y_chest + 0.01, 0.02)),
        ("Leg.L", "Root", (body_r * 0.80, y_rump - 0.04, torso_z - 0.02), (body_r * 0.80, y_rump - 0.07, 0.02)),
        ("Leg.R", "Root", (-body_r * 0.80, y_rump - 0.04, torso_z - 0.02), (-body_r * 0.80, y_rump - 0.07, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c, weight_overrides={"tail": _eev_tail_w})


def build_flareonjoe_v35(spec: dict):
    """High-detail Gen-1 Flareon matching v42 Eevee/Vaporeon craft:
    sleek warm-amber fox quadruped silhouette, dark-lined pointed fox ears deeply seated in skull,
    iconic curling golden-cream forehead flame tuft above Joe's brow, lush sculpted multi-tiered
    golden-cream flame-tuft neck mane (zero lumpy spheres!), dainty 3-toed paws, and a grand
    billowing flame-shaped golden-cream plume tail ending in an upward-curling flame lick.
    """
    head_c = (0.0, -0.320, 0.555)
    head_r = (0.146, 0.140, 0.124)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "fl_cream": "#f6de86",
            "fl_cream_hi": "#fdf0b6",
            "fl_cream_sh": "#dcb954",
            "fl_orange_lt": "#f48644",
            "fl_dark": "#ad3a16",
            "fl_ear_in": "#2c1610",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    def _flame_petal(base, mid, tip, w_base: float, w_mid: float, thick: float, pal_front: str, pal_back: str, out_dir: Vector):
        """Sculpt a plush jewel-faceted flame-fur petal lock with strictly symmetric outward color orientation."""
        b, m, t = Vector(base), Vector(mid), Vector(tip)
        ctrl = m * 2.0 - (b + t) * 0.5
        pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in (0.0, 0.24, 0.50, 0.76, 1.0)]
        widths = [w_base, w_base * 0.34 + w_mid * 0.72, w_mid, w_mid * 0.62, max(0.012, w_mid * 0.14)]
        thicks = [thick, thick * 0.92, thick * 0.76, thick * 0.48, max(0.008, thick * 0.18)]
        out_n = out_dir.normalized()
        rings = []
        for i, p in enumerate(pts):
            tan = (pts[min(i + 1, 4)] - pts[max(i - 1, 0)]).normalized()
            v = out_n - tan * out_n.dot(tan)
            if v.length < 1e-5:
                u, v = core.ortho_frame(tan, Vector((0.0, -1.0, 0.0)))
            else:
                v.normalize()
                u = v.cross(tan).normalized()
            hw, ht = widths[i] * 0.5, thicks[i] * 0.5
            rings.append([
                p + u * hw,
                p + u * (hw * 0.54) + v * (ht * 0.72),
                p + v * ht,
                p - u * (hw * 0.54) + v * (ht * 0.72),
                p - u * hw,
                p - u * (hw * 0.54) - v * (ht * 0.56),
                p - v * (ht * 0.74),
                p + u * (hw * 0.54) - v * (ht * 0.56),
            ])
        vr = body.loft(rings, lambda _k, idx: pal_front if idx in (0, 1, 2, 3) else pal_back, cap_start=pal_back)
        tan_end = (t - pts[-2]).normalized() if (t - pts[-2]).length > 1e-5 else (t - b).normalized()
        body.fan(vr[-1], t + tan_end * max(0.006, w_mid * 0.07), pal_front)

    # Tall dark-hollowed orange fox ears deeply seated in skull + iconic curling flame forehead tuft
    body.tag = "head"
    hz = head_c[2] + head_r[2] * 0.74
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            eb = Vector((0.060 * side, head_c[1] + 0.014, hz - 0.052))
            et = eb + Vector((0.185 * side, 0.072, 0.345))
            # Smooth inner edge; subtle fur notch ONLY on outer edge
            ear_prof = (
                (0.00, 0.045, 0.045, 0.040),
                (0.28, 0.073, 0.073, 0.048),
                (0.58, 0.060, 0.078, 0.040),
                (0.63, 0.056, 0.048, 0.032),
                (0.84, 0.032, 0.032, 0.020),
            )
            e_rings = []
            for tf, w_in, w_out, t_e in ear_prof:
                p_e = eb.lerp(et, tf) + Vector((0.0, 0.005 * math.sin(tf * math.pi), 0.0))
                x_mid = 0.5 * (w_out - w_in) * side
                e_rings.append([
                    p_e + Vector((w_out * side, 0.010, 0.0)),
                    p_e + Vector((x_mid + (w_out + w_in) * 0.12 * side, 0.028, 0.0)),
                    p_e + Vector((-w_in * side, 0.010, 0.0)),
                    p_e + Vector((x_mid - (w_out + w_in) * 0.14 * side, -t_e * 0.35, 0.0)),
                    p_e + Vector((x_mid + (w_out + w_in) * 0.14 * side, -t_e * 0.35, 0.0)),
                ])
            vr_ear = body.loft(e_rings, "main", cap_start="main")
            body.fan(vr_ear[-1], et, "main")
            L.curved_blade(
                body,
                eb + Vector((0.008 * side, -0.014, 0.036)),
                eb.lerp(et, 0.46) + Vector((0.004 * side, -0.018, 0.008)),
                eb.lerp(et, 0.83) + Vector((-0.002 * side, -0.012, -0.008)),
                0.072,
                0.090,
                0.020,
                "fl_ear_in",
                "fl_ear_in",
                up_hint=Vector((0.0, 1.0, 0.28)),
            )

        # Iconic sculpted curling golden-cream forehead flame tuft sweeping cleanly above Joe's brow
        tuft_root = Vector((0.0, head_c[1] + 0.004, head_c[2] + head_r[2] * 0.62))
        _flame_petal(
            tuft_root + Vector((0.0, -0.002, -0.006)),
            Vector((0.0, head_c[1] - 0.038, hz + 0.064)),
            Vector((0.0, head_c[1] + 0.036, hz + 0.146)),
            0.112,
            0.100,
            0.088,
            "fl_cream_hi",
            "fl_cream_sh",
            Vector((0.0, -0.88, 0.48)),
        )
        _flame_petal(
            tuft_root + Vector((0.0, 0.022, -0.004)),
            Vector((0.0, head_c[1] + 0.048, hz + 0.056)),
            Vector((0.0, head_c[1] + 0.098, hz + 0.108)),
            0.084,
            0.072,
            0.058,
            "fl_cream",
            "fl_cream_sh",
            Vector((0.0, -0.4, 0.9)),
        )

    # Sleek warm-amber fox quadruped torso
    body.tag = "body"
    torso_z = 0.290
    body_r = 0.194
    y_chest, y_rump = -0.185, 0.215
    spine_ctrl = [
        (0.0, y_chest - 0.085, torso_z + 0.072),
        (0.0, y_chest, torso_z + 0.028),
        (0.0, -0.04, torso_z - 0.004),
        (0.0, 0.09, torso_z + 0.006),
        (0.0, y_rump - 0.02, torso_z + 0.018),
        (0.0, y_rump + 0.08, torso_z + 0.006),
    ]
    spine_rads = [
        (body_r * 0.60, body_r * 0.54),
        (body_r * 1.14, body_r * 0.98),
        (body_r * 0.94, body_r * 0.82),
        (body_r * 0.94, body_r * 0.84),
        (body_r * 1.12, body_r * 0.96),
        (body_r * 0.80, body_r * 0.68),
    ]
    with L.mat_slot(body, "matte"):
        L.catmull_tube(
            body,
            spine_ctrl,
            spine_rads,
            segs=16,
            samples=3,
            pal_fn=lambda k, i: "fl_orange_lt" if (k <= 4 and i in (1, 2, 14, 15)) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        neck_b = (0.0, y_chest - 0.02, torso_z + body_r * 0.50)
        L.neck_bridge(body, neck_b, body_r * 0.66, body_r * 0.56, head_c, (1, 1, 1), "main", pal_front="fl_cream", head_r=head_r)

        # Lush sculpted multi-tiered golden-cream flame-tuft neck mane (cloud-collar + layered flame-fur petals)
        collar_c = Vector((0.0, -0.228, 0.425))
        n_ang = 32
        cloud_rings = []
        for rf, z_bias in (
            (0.42, 0.052),
            (0.76, 0.030),
            (1.00, -0.012),
            (0.84, -0.072),
            (0.46, -0.104),
        ):
            ring = []
            for i in range(n_ang):
                th = -math.pi / 2 + 2.0 * math.pi * i / n_ang
                phi = 2.0 * math.pi * i / n_ang
                ca, sa = math.cos(th), math.sin(th)
                front_drop = max(0.0, -sa)
                back_lift = max(0.0, sa)
                lobe = 1.0 + 0.09 * (rf ** 1.1) * math.cos(8.0 * phi)
                rx_m = 0.226 * rf * lobe + 0.020 * rf * front_drop
                ry_m = 0.190 * rf * lobe + 0.020 * rf * front_drop
                pz = collar_c.z + z_bias - 0.094 * front_drop * rf + 0.044 * back_lift * rf
                ring.append(Vector((ca * rx_m, collar_c.y + sa * ry_m, pz)))
            cloud_rings.append(ring)
        body.loft(
            cloud_rings,
            lambda k, _i: "fl_cream_hi" if k == 1 else ("fl_cream_sh" if k >= 3 else "fl_cream"),
            closed=True,
        )

        _flame_petal((0.0, -0.295, 0.402), (0.0, -0.378, 0.285), (0.0, -0.312, 0.165), 0.190, 0.224, 0.138, "fl_cream_hi", "fl_cream_sh", Vector((0.0, -1.0, 0.24)))
        for side in (1, -1):
            _flame_petal(
                (0.080 * side, -0.290, 0.408),
                (0.166 * side, -0.354, 0.312),
                (0.145 * side, -0.296, 0.200),
                0.156,
                0.184,
                0.116,
                "fl_cream_hi",
                "fl_cream_sh",
                Vector((0.55 * side, -0.82, 0.22)),
            )
            _flame_petal(
                (0.116 * side, -0.232, 0.422),
                (0.252 * side, -0.248, 0.365),
                (0.244 * side, -0.212, 0.268),
                0.148,
                0.176,
                0.110,
                "fl_cream",
                "fl_cream_sh",
                Vector((0.92 * side, -0.32, 0.22)),
            )
            _flame_petal(
                (0.110 * side, -0.148, 0.445),
                (0.226 * side, -0.115, 0.415),
                (0.212 * side, -0.082, 0.332),
                0.138,
                0.164,
                0.102,
                "fl_cream",
                "fl_cream_sh",
                Vector((0.90 * side, 0.36, 0.24)),
            )
            _flame_petal(
                (0.066 * side, -0.104, 0.466),
                (0.118 * side, -0.028, 0.474),
                (0.098 * side, 0.020, 0.414),
                0.128,
                0.150,
                0.094,
                "fl_cream_hi",
                "fl_cream",
                Vector((0.45 * side, 0.85, 0.30)),
            )
            _flame_petal(
                (0.064 * side, -0.285, 0.432),
                (0.136 * side, -0.312, 0.398),
                (0.162 * side, -0.278, 0.352),
                0.092,
                0.106,
                0.066,
                "fl_cream_hi",
                "fl_cream",
                Vector((0.68 * side, -0.68, 0.36)),
            )
        _flame_petal((0.0, -0.096, 0.476), (0.0, -0.008, 0.492), (0.0, 0.055, 0.435), 0.140, 0.160, 0.096, "fl_cream_hi", "fl_cream", Vector((0.0, 1.0, 0.30)))

    # Dainty fox legs & 3-toed warm-amber paws grounded cleanly at Z=0
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, body_r * 0.86, y_chest + 0.04),
        ("arm_r", True, -1, body_r * 0.86, y_chest + 0.04),
        ("leg_l", False, 1, body_r * 0.90, y_rump - 0.04),
        ("leg_r", False, -1, body_r * 0.90, y_rump - 0.04),
    ):
        body.tag = "body"
        body.sphere((lx * side * 0.82, ly, torso_z - 0.01), 0.078, 0.084, 0.080, "main", segs=8, rings=5)
        L.quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.015, 0.058, 0.034, "main", "main", pal_claw=None, claw_count=3)
        body.tag = tag
        L.curved_blade(
            body,
            (lx * side * 0.94, ly, 0.13),
            (lx * side * 0.99, ly + 0.06, 0.16),
            (lx * side * 1.04, ly + 0.11, 0.20),
            0.042,
            0.040,
            0.020,
            "fl_orange_lt",
            "fl_dark",
            up_hint=Vector((0.0, 0.0, 1.0)),
        )

    # Grand billowing flame-shaped golden-cream plume tail curving proudly to an upward flame lick
    body.tag = "tail"
    t0 = (0.0, y_rump + 0.01, torso_z + 0.02)
    tail_ctrl = [
        t0,
        (0.0, 0.39, 0.33),
        (0.0, 0.58, 0.45),
        (0.0, 0.65, 0.61),
        (0.0, 0.60, 0.74),
        (0.0, 0.56, 0.84),
        (0.0, 0.59, 0.91),
    ]
    tail_rads = [
        (0.090, 0.088),
        (0.185, 0.172),
        (0.230, 0.212),
        (0.195, 0.180),
        (0.115, 0.105),
        (0.048, 0.044),
        (0.010, 0.010),
    ]
    with L.mat_slot(body, "matte"):
        L.catmull_tube(
            body,
            tail_ctrl,
            tail_rads,
            segs=16,
            samples=3,
            pal_pos_fn=lambda _k, _i, center, pos: "fl_cream_hi" if (pos - center).z > 0.03 else ("fl_cream_sh" if (pos - center).z < -0.05 else "fl_cream"),
            cap_start="main",
            cap_end="fl_cream_hi",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )
        # Lush integrated flame-tuft locks along the dorsal ridge & flanks (zero protruding tiny horns!)
        _flame_petal((0.0, 0.36, 0.42), (0.0, 0.34, 0.58), (0.0, 0.29, 0.70), 0.205, 0.175, 0.130, "fl_cream_hi", "fl_cream", Vector((0.0, -0.75, 0.66)))
        _flame_petal((0.0, 0.48, 0.56), (0.0, 0.48, 0.73), (0.0, 0.44, 0.84), 0.180, 0.150, 0.115, "fl_cream_hi", "fl_cream", Vector((0.0, -0.75, 0.66)))
        for side in (1, -1):
            _flame_petal(
                (0.08 * side, 0.44, 0.40),
                (0.20 * side, 0.55, 0.52),
                (0.17 * side, 0.62, 0.67),
                0.185,
                0.155,
                0.118,
                "fl_cream",
                "fl_cream_sh",
                Vector((0.88 * side, 0.25, 0.40)),
            )
            _flame_petal(
                (0.07 * side, 0.54, 0.55),
                (0.16 * side, 0.62, 0.69),
                (0.10 * side, 0.59, 0.82),
                0.150,
                0.125,
                0.095,
                "fl_cream_hi",
                "fl_cream",
                Vector((0.82 * side, 0.20, 0.54)),
            )

    def _fl_tail_w(pos: Vector):
        if pos.y < y_rump - 0.02:
            return {"Body": 1.0}
        if pos.y > y_rump + 0.14:
            return {"Tail": 1.0}
        t = (pos.y - (y_rump - 0.02)) / 0.16
        return {"Body": 1.0 - t, "Tail": t}

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, torso_z)),
        ("Body", "Root", (0.0, 0.02, torso_z), neck_b),
        ("Head", "Body", neck_b, (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", t0, (0.0, 0.58, 0.68)),
        ("Arm.L", "Root", (body_r * 0.74, y_chest + 0.04, torso_z - 0.02), (body_r * 0.74, y_chest + 0.01, 0.02)),
        ("Arm.R", "Root", (-body_r * 0.74, y_chest + 0.04, torso_z - 0.02), (-body_r * 0.74, y_chest + 0.01, 0.02)),
        ("Leg.L", "Root", (body_r * 0.80, y_rump - 0.04, torso_z - 0.02), (body_r * 0.80, y_rump - 0.07, 0.02)),
        ("Leg.R", "Root", (-body_r * 0.80, y_rump - 0.04, torso_z - 0.02), (-body_r * 0.80, y_rump - 0.07, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c, weight_overrides={"tail": _fl_tail_w})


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


def _build_omastar_shell(
    body: core.Part,
    center: tuple[float, float, float],
    radius: float,
    pal_shell: str,
    pal_ridge: str,
    pal_aperture: str,
    pal_spike: str,
):
    """Build Omastar's faceted spiraled cream-tan ammonite shell with bold conical bone spikes."""
    c = Vector(center)
    n_ctrl = 13
    ctrl = []
    rads = []
    # Spiral 1.5 turns from inner core around to a forward-facing hood (-Y/-Z) cleanly above Joe's head
    for i in range(n_ctrl):
        t = i / (n_ctrl - 1)
        ang = -5.95 + t * 9.35  # ends at ~3.40 rad (195 deg -> -Y front, slightly above eye-line!)
        rad_spiral = radius * (0.08 + 0.72 * (t ** 1.05))
        tube_r = radius * (0.12 + 0.48 * (t ** 0.92))
        pt = c + Vector((0.0, math.cos(ang) * rad_spiral, math.sin(ang) * rad_spiral))
        pt.z = max(pt.z, tube_r * 0.92 + 0.18)
        ctrl.append(pt)
        rads.append((tube_r * 1.12, tube_r * 1.52))

    with L.mat_slot(body, "matte"):
        pts_s = core.catmull(ctrl, samples=2)
        rv_s = core.catmull([Vector((ra, rb, 0.0)) for ra, rb in rads], samples=2)
        m = len(pts_s)
        rings = []
        prev_u = None
        up_hint = Vector((1.0, 0.0, 0.0))
        for i, (p, r) in enumerate(zip(pts_s, rv_s)):
            tan = pts_s[min(i + 1, m - 1)] - pts_s[max(i - 1, 0)]
            tan = tan.normalized() if tan.length > 1e-6 else Vector((0.0, 0.0, 1.0))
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
            rib = 1.05 if (i >= 5 and i % 3 == 0) else 1.0
            rings.append(core.axis_ring(p, u, v, max(1e-4, r.x * rib), max(1e-4, r.y * rib), 16))

        body.loft(
            rings,
            lambda k, _i: pal_ridge if (k >= 5 and k % 3 == 0) else pal_shell,
            closed=True,
            cap_start=pal_ridge,
            cap_end=pal_shell,
        )

        # Lateral rounded whorl cheeks & raised spiral umbilicus coil on both sides
        for side in (1, -1):
            body.sphere(
                (c.x + radius * 0.42 * side, c.y + radius * 0.02, c.z - radius * 0.03),
                radius * 0.34,
                radius * 0.60,
                radius * 0.58,
                pal_shell,
                segs=12,
                rings=6,
            )
            w_ctrl = []
            w_rads = []
            for j in range(13):
                u = j / 12.0
                a_w = 0.25 + u * 8.6
                rw = radius * (0.07 + 0.46 * u)
                w_ctrl.append(c + Vector((radius * (0.64 + 0.10 * u) * side, math.cos(a_w) * rw, math.sin(a_w) * rw)))
                tr_w = radius * (0.036 + 0.040 * u)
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

        # Bold arched FRONT aperture hood rim & recessed dark interior framing Joe's sky-blue head
        lip_p = pts_s[-1]
        rx_l, rz_l = rv_s[-1].y * 0.96, rv_s[-1].x * 0.96
        lip_pts = [
            (lip_p.x - rx_l, lip_p.y + 0.02, lip_p.z - rz_l * 0.45),
            (lip_p.x - rx_l * 0.80, lip_p.y - 0.03, lip_p.z + rz_l * 0.48),
            (lip_p.x, lip_p.y - 0.05, lip_p.z + rz_l * 0.92),
            (lip_p.x + rx_l * 0.80, lip_p.y - 0.03, lip_p.z + rz_l * 0.48),
            (lip_p.x + rx_l, lip_p.y + 0.02, lip_p.z - rz_l * 0.45),
        ]
        L.catmull_tube(
            body,
            lip_pts,
            [(0.032, 0.032)] * 5,
            segs=7,
            samples=2,
            pal_fn=pal_ridge,
            cap_start=pal_ridge,
            cap_end=pal_ridge,
        )
        body.sphere(
            (0.0, lip_p.y + 0.03, lip_p.z - 0.06),
            rv_s[-1].y * 0.82,
            0.12,
            rv_s[-1].x * 0.82,
            pal_aperture,
            segs=12,
            rings=6,
        )

        # Bold conical bone spikes solidly seated along the outer spiral crest (top, back & hood)
        spike_fracs = (0.40, 0.56, 0.71, 0.85)
        for k, frac in enumerate(spike_fracs):
            idx = min(m - 1, int(frac * (m - 1)))
            p = pts_s[idx]
            dir_out = p - c
            if dir_out.length < 1e-5:
                continue
            dir_out.normalize()
            if p.z < c.z - radius * 0.20:
                continue
            ra_i, rb_i = rv_s[idx].x, rv_s[idx].y
            d_c = (dir_out + Vector((0.0, 0.04, 0.14))).normalized()
            b_c = p + dir_out * (ra_i * 0.58)
            t_c = p + dir_out * (ra_i * 0.95) + d_c * (radius * 0.56)
            body.cone(b_c, t_c, radius * 0.180, pal_spike, segs=8, r_tip=0.004)
            if k in (1, 2, 3):
                for side in (1, -1):
                    d_lat = (dir_out + Vector((0.74 * side, 0.04, 0.16))).normalized()
                    b_l = p + d_lat * (rb_i * 0.48)
                    t_l = p + d_lat * (rb_i * 0.86) + d_lat * (radius * 0.48)
                    body.cone(b_l, t_l, radius * 0.148, pal_spike, segs=8, r_tip=0.004)


def _build_nautilus_shell_v43(
    body: core.Part,
    center: tuple[float, float, float],
    scale: float,
    pal_shell: str,
    pal_shell_hi: str,
    pal_ridge: str,
    pal_aperture: str,
    is_omastar: bool = False,
    pal_spike: str = "oma_bone",
    pal_spike_dk: str = "oma_bone_dk",
):
    """Build Gen-1 Omanyte/Omastar's iconic towering logarithmic spiral ammonite shell:
    grand coiled spiral ribbed ivory-beige chambers with crisp warm-tan suture ridges,
    sculpted multi-turn flank whorl coils, sleek hooded aperture rim framing the head,
    and (for Omastar) a ring of sharp sculpted ivory bone spikes along the dorsal & flank ridges.
    """
    c = Vector(center)
    tilt = math.radians(-16.0)
    ct, st = math.cos(tilt), math.sin(tilt)
    ang_end = 3.68  # arches cleanly over the cerulean crown without overhanging Joe's face
    ang_span = 1.78 * 2.0 * math.pi

    # Build u parameter list with crisp sculpted 3D convex chamber ribs between paired suture grooves
    suture_us = (0.28, 0.36, 0.44, 0.52, 0.60, 0.68, 0.76, 0.84, 0.905, 0.96)
    u_samples: list[tuple[float, bool, float]] = []
    n_base = 48
    raw_us = [i / (n_base - 1) for i in range(n_base)]
    for u in raw_us:
        if any(abs(u - su) < 0.006 for su in suture_us):
            continue
        phase = min(abs(u - su) for su in suture_us) / 0.032
        swell = 1.0 + (0.068 * min(1.0, phase) if u >= 0.24 else 0.0)
        u_samples.append((u, False, swell))
    for su in suture_us:
        u_samples.append((su - 0.0028, True, 0.912))
        u_samples.append((su + 0.0028, True, 0.912))
    u_samples.sort(key=lambda x: x[0])

    pts_s = []
    rad_yz = []
    rad_x = []
    is_suture = []
    for u, sut, ch_mod in u_samples:
        ang = ang_end - (1.0 - u) * ang_span
        grow = math.exp(1.70 * (u - 1.0))
        rad_sp = scale * 0.258 * grow
        tube_r = scale * 0.175 * (0.14 + 0.86 * (grow ** 0.88))
        ly = math.cos(ang) * rad_sp
        lz = math.sin(ang) * rad_sp
        ry = ly * ct - lz * st
        rz = ly * st + lz * ct
        p = c + Vector((0.0, ry, rz))
        p.z = max(p.z, tube_r * 0.62 + 0.10)
        pts_s.append(p)
        # Sleek tapered hood rim width at the front aperture so it frames the head gracefully
        hood_taper = 1.0 - 0.12 * max(0.0, (u - 0.88) / 0.12)
        rad_yz.append(tube_r * 1.06 * ch_mod)
        rad_x.append(tube_r * 1.40 * ch_mod * hood_taper)
        is_suture.append(sut)

    n_rings = len(pts_s)
    with L.mat_slot(body, "matte"):
        rings = []
        prev_u = None
        up_hint = Vector((1.0, 0.0, 0.0))
        for i, p in enumerate(pts_s):
            tan = pts_s[min(i + 1, n_rings - 1)] - pts_s[max(i - 1, 0)]
            tan = tan.normalized() if tan.length > 1e-6 else Vector((0.0, 0.0, 1.0))
            if prev_u is None:
                u_vec, v_vec = core.ortho_frame(tan, up_hint)
            else:
                u_vec = prev_u - tan * prev_u.dot(tan)
                if u_vec.length < 1e-4:
                    u_vec, v_vec = core.ortho_frame(tan, up_hint)
                else:
                    u_vec.normalize()
                    v_vec = tan.cross(u_vec).normalized()
            prev_u = u_vec
            rings.append(core.axis_ring(p, u_vec, v_vec, max(1e-4, rad_yz[i]), max(1e-4, rad_x[i]), 22))

        def _shell_pal(k: int, idx: int) -> str:
            if is_suture[k] and is_suture[k + 1]:
                return pal_ridge
            if k >= 10 and idx in (0, 1, 2, 20, 21):
                return pal_shell_hi
            return pal_shell

        body.loft(rings, _shell_pal, closed=True, cap_start=pal_ridge, cap_end=pal_shell)

        # Continuous sculpted spiral flank whorl coils curving cleanly along the outer umbilicus
        for side in (1, -1):
            w_ctrl = []
            w_rads = []
            for j in range(28):
                u_w = 0.08 + 0.72 * (j / 27.0)
                a_w = ang_end - (1.0 - u_w) * ang_span
                gw = math.exp(1.70 * (u_w - 1.0))
                rw = scale * 0.258 * gw * 0.72
                ly = math.cos(a_w) * rw
                lz = math.sin(a_w) * rw
                ry = ly * ct - lz * st
                rz = ly * st + lz * ct
                tube_w = scale * 0.175 * (0.14 + 0.86 * (gw ** 0.88))
                lat_x = max(scale * 0.060, tube_w * 1.44 * 0.96) * side
                w_ctrl.append(c + Vector((lat_x, ry, rz)))
                tw = scale * (0.010 + 0.014 * gw)
                w_rads.append((tw * 0.80, tw))
            L.catmull_tube(
                body,
                w_ctrl,
                w_rads,
                segs=8,
                samples=2,
                pal_fn=pal_ridge,
                cap_start=pal_ridge,
                cap_end=pal_ridge,
                up_hint=Vector((side, 0.0, 0.0)),
            )
            body.sphere(c + Vector((scale * 0.068 * side, 0.0, 0.0)), scale * 0.036, scale * 0.048, scale * 0.048, pal_shell, segs=10, rings=5)

        # Sleek dark shadowed inner aperture recess tucked snugly under the ivory brow hood (zero face clipping!)
        brow_idx = min(range(n_rings), key=lambda ii: abs(u_samples[ii][0] - 0.94))
        brow_p = pts_s[brow_idx]
        rx_l = rad_x[brow_idx] * 0.80
        body.sphere(
            (0.0, brow_p.y + 0.02, brow_p.z - rad_yz[brow_idx] * 0.48),
            rx_l * 0.78,
            0.085 * scale,
            0.050 * scale,
            pal_aperture,
            segs=14,
            rings=5,
        )

    # Omastar: bold ring of sharp sculpted ivory bone spikes marching along dorsal spiral ridge & upper flanks
    if is_omastar:
        with L.mat_slot(body, "gloss"):
            spike_us = (0.48, 0.58, 0.67, 0.76, 0.84, 0.91)
            for k, su in enumerate(spike_us):
                idx = min(range(n_rings), key=lambda ii: abs(u_samples[ii][0] - su))
                p = pts_s[idx]
                dir_out = p - c
                if dir_out.length < 1e-5:
                    continue
                dir_out.normalize()
                if dir_out.z < -0.05:
                    continue
                sp_len = scale * (0.128 + 0.055 * math.sin(math.pi * (k + 0.4) / len(spike_us)))
                sp_rad = scale * (0.046 + 0.020 * (k / max(1, len(spike_us) - 1)))
                base_pt = p + dir_out * (rad_yz[idx] * 0.42)
                tip_pt = p + dir_out * (rad_yz[idx] * 0.98 + sp_len)
                body.cone(base_pt, tip_pt, sp_rad, pal_spike, segs=8, up_hint=Vector((1.0, 0.0, 0.0)), r_tip=0.004)
                body.sphere(p + dir_out * (rad_yz[idx] * 0.92), sp_rad * 1.15, sp_rad * 1.15, sp_rad * 0.56, pal_spike_dk, segs=8, rings=4)

            # Symmetric paired L/R lateral bone spikes framing the outer shell ridge
            for su, sp_scale in ((0.73, 0.88), (0.85, 1.0)):
                idx = min(range(n_rings), key=lambda ii: abs(u_samples[ii][0] - su))
                p = pts_s[idx]
                dir_out = (p - c).normalized()
                for side in (1, -1):
                    lat_dir = (Vector((0.76 * side, 0.0, 0.65)) + dir_out * 0.45).normalized()
                    sp_len = scale * 0.125 * sp_scale
                    sp_rad = scale * 0.044 * sp_scale
                    base_pt = p + lat_dir * (rad_x[idx] * 0.36)
                    tip_pt = p + lat_dir * (rad_x[idx] * 0.86 + sp_len)
                    body.cone(base_pt, tip_pt, sp_rad, pal_spike, segs=8, up_hint=Vector((0.0, 1.0, 0.0)), r_tip=0.004)
                    body.sphere(p + lat_dir * (rad_x[idx] * 0.80), sp_rad * 1.14, sp_rad * 1.14, sp_rad * 0.54, pal_spike_dk, segs=8, rings=4)


def build_omanytejoe_v35(spec: dict):
    """High-detail Gen-1 Omanyte:
    MUCH grander coiled spiral ribbed ivory-beige ammonite shell towering prominently above
    and behind its cerulean head, sleek hooded shell rim cleanly framing Joe's face (zero clipping!),
    and 10 lively curling pale-blue tentacles fanning organically underneath.
    """
    head_c = (0.0, -0.24, 0.29)
    head_r = (0.156, 0.144, 0.126)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "oma_cream": "#efe6ce",
            "oma_cream_lt": "#faf4e6",
            "oma_ridge": "#9c7c52",
            "oma_aperture": "#1d1714",
            "oma_sky_dk": "#368ec4",
            "oma_sky_hi": "#82d0f8",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.82, 0.78),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    body.tag = "body"
    _build_nautilus_shell_v43(
        body,
        center=(0.0, 0.25, 0.43),
        scale=1.28,
        pal_shell="oma_cream",
        pal_shell_hi="oma_cream_lt",
        pal_ridge="oma_ridge",
        pal_aperture="oma_aperture",
        is_omastar=False,
    )

    # Cozy cerulean hooded mantle rising smoothly straight into the cream shell hood
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, -0.10, 0.28), 0.238, 0.220, 0.182, "main", segs=16, rings=8)
        body.sphere((0.0, -0.04, 0.19), 0.212, 0.202, 0.125, "oma_sky_dk", segs=14, rings=6)

    # 10 lively curling pale-blue tentacles fanning organically underneath & forward
    tent_specs = [
        ("arm_l", [(0.13, -0.20, 0.25), (0.31, -0.27, 0.25), (0.42, -0.21, 0.36), (0.37, -0.13, 0.43)], 0.058),
        ("arm_r", [(-0.13, -0.20, 0.25), (-0.31, -0.27, 0.25), (-0.42, -0.21, 0.36), (-0.37, -0.13, 0.43)], 0.058),
        ("arm_l", [(0.08, -0.19, 0.17), (0.14, -0.37, 0.068), (0.21, -0.49, 0.120), (0.18, -0.46, 0.175)], 0.054),
        ("arm_r", [(-0.08, -0.19, 0.17), (-0.14, -0.37, 0.068), (-0.21, -0.49, 0.120), (-0.18, -0.46, 0.175)], 0.054),
        ("arm_l", [(0.14, -0.14, 0.17), (0.32, -0.26, 0.065), (0.45, -0.34, 0.125), (0.43, -0.28, 0.185)], 0.054),
        ("arm_r", [(-0.14, -0.14, 0.17), (-0.32, -0.26, 0.065), (-0.45, -0.34, 0.125), (-0.43, -0.28, 0.185)], 0.054),
        ("leg_l", [(0.13, -0.04, 0.17), (0.35, -0.06, 0.060), (0.50, -0.08, 0.125), (0.47, -0.02, 0.190)], 0.052),
        ("leg_r", [(-0.13, -0.04, 0.17), (-0.35, -0.06, 0.060), (-0.50, -0.08, 0.125), (-0.47, -0.02, 0.190)], 0.052),
        ("leg_l", [(0.10, 0.07, 0.17), (0.28, 0.22, 0.062), (0.40, 0.32, 0.125)], 0.050),
        ("leg_r", [(-0.10, 0.07, 0.17), (-0.28, 0.22, 0.062), (-0.40, 0.32, 0.125)], 0.050),
    ]
    with L.mat_slot(body, "matte"):
        for t_tag, t_pts, r0 in tent_specs:
            body.tag = t_tag
            if len(t_pts) == 4:
                t_rads = [(r0, r0 * 0.92), (r0 * 0.78, r0 * 0.72), (r0 * 0.46, r0 * 0.42), (r0 * 0.18, r0 * 0.16)]
            else:
                t_rads = [(r0, r0 * 0.92), (r0 * 0.70, r0 * 0.66), (r0 * 0.20, r0 * 0.18)]
            L.catmull_tube(
                body,
                t_pts,
                t_rads,
                segs=10,
                samples=4,
                pal_fn=lambda k, _i: "oma_sky_hi" if k >= 10 else ("oma_sky_dk" if k == 0 else "main"),
                cap_start="oma_sky_dk",
                cap_end="oma_sky_hi",
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.24)),
        ("Body", "Root", (0.0, 0.0, 0.24), (0.0, 0.10, 0.56)),
        ("Head", "Body", (0.0, -0.15, 0.25), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.22, 0.42), (0.0, 0.50, 0.54)),
        ("Arm.L", "Body", (0.14, -0.14, 0.20), (0.38, -0.24, 0.34)),
        ("Arm.R", "Body", (-0.14, -0.14, 0.20), (-0.38, -0.24, 0.34)),
        ("Leg.L", "Body", (0.12, -0.02, 0.17), (0.28, -0.08, 0.06)),
        ("Leg.R", "Body", (-0.12, -0.02, 0.17), (-0.28, -0.08, 0.06)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


def build_ammonite_ob(spec: dict):
    """Fiercer prehistoric Gen-1 Omastar titan: grand coiled ribbed ivory-beige fossil shell
    ringed with sharp sculpted ivory bone spikes towering prominently above & behind Joe's face,
    crisp sharp dark hooked parrot-beak fangs cleanly sculpted BELOW Joe's chin (zero face clipping!),
    and 10 dynamic reaching/curling cerulean tentacles fanning fiercely outward.
    """
    head_c = (0.0, -0.26, 0.34)
    head_r = (0.172, 0.156, 0.138)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "oma_shell": "#efe6ce",
            "oma_shell_hi": "#faf4e6",
            "oma_ridge": "#9c7c52",
            "oma_aperture": "#181416",
            "oma_beak": "#1d222c",
            "oma_beak_hi": "#3c4558",
            "oma_bone": "#faf4e2",
            "oma_bone_dk": "#d4c5a3",
            "oma_sky_dk": "#368ec4",
            "oma_sky_hi": "#78caf6",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    body.tag = "body"
    _build_nautilus_shell_v43(
        body,
        center=(0.0, 0.28, 0.49),
        scale=1.42,
        pal_shell="oma_shell",
        pal_shell_hi="oma_shell_hi",
        pal_ridge="oma_ridge",
        pal_aperture="oma_aperture",
        is_omastar=True,
        pal_spike="oma_bone",
        pal_spike_dk="oma_bone_dk",
    )

    # Muscular cerulean hooded mantle rising smoothly straight into the cream shell hood
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, -0.10, 0.33), 0.260, 0.238, 0.198, "main", segs=16, rings=8)
        body.sphere((0.0, -0.04, 0.23), 0.230, 0.218, 0.138, "oma_sky_dk", segs=14, rings=6)

    # Crisp sharp dark hooked parrot-beak & curved fangs cleanly sculpted BELOW Joe's chin (zero face clipping!)
    body.tag = "head"
    jaw_z = head_c[2] - head_r[2] * 0.85
    jaw_y = head_c[1] - 0.036
    with L.mat_slot(body, "matte"):
        # Smooth spherical lower chin blend + dark recessed mouth socket (zero flat shelf!)
        body.sphere((0.0, jaw_y + 0.025, jaw_z - 0.006), 0.072, 0.056, 0.038, "oma_sky_dk", segs=12, rings=6)
        body.sphere((0.0, jaw_y - 0.012, jaw_z + 0.002), 0.052, 0.038, 0.022, "oma_aperture", segs=10, rings=5)
    with L.mat_slot(body, "gloss"):
        # Central sharp dark hooked upper parrot beak curving forward and downward
        L.catmull_tube(
            body,
            [
                (0.0, jaw_y - 0.010, jaw_z + 0.018),
                (0.0, jaw_y - 0.058, jaw_z + 0.010),
                (0.0, jaw_y - 0.088, jaw_z - 0.014),
                (0.0, jaw_y - 0.076, jaw_z - 0.044),
            ],
            [(0.032, 0.028), (0.026, 0.022), (0.014, 0.012), (0.003, 0.003)],
            segs=8,
            samples=2,
            pal_fn=lambda k, _i: "oma_beak_hi" if k <= 2 else "oma_beak",
            cap_start="oma_beak",
            cap_end="oma_beak",
        )
        # Symmetric sharp hooked dark-beak side fangs + sharp lower curved fangs
        for side in (1, -1):
            L.catmull_tube(
                body,
                [
                    (0.034 * side, jaw_y - 0.014, jaw_z + 0.012),
                    (0.046 * side, jaw_y - 0.054, jaw_z - 0.002),
                    (0.036 * side, jaw_y - 0.066, jaw_z - 0.032),
                ],
                [(0.020, 0.018), (0.014, 0.013), (0.003, 0.003)],
                segs=7,
                samples=2,
                pal_fn=lambda k, _i: "oma_bone" if k >= 2 else "oma_beak",
                cap_start="oma_beak",
                cap_end="oma_bone",
            )
            L.catmull_tube(
                body,
                [
                    (0.024 * side, jaw_y - 0.018, jaw_z - 0.024),
                    (0.028 * side, jaw_y - 0.052, jaw_z - 0.020),
                    (0.018 * side, jaw_y - 0.060, jaw_z + 0.002),
                ],
                [(0.015, 0.014), (0.010, 0.010), (0.003, 0.003)],
                segs=6,
                samples=2,
                pal_fn="oma_bone",
                cap_start="oma_bone_dk",
                cap_end="oma_bone",
            )

    # 10 dynamic reaching/curling cerulean tentacles fanning fiercely outward
    tent_specs = [
        ("arm_l", [(0.16, -0.21, 0.33), (0.35, -0.28, 0.39), (0.48, -0.23, 0.54), (0.42, -0.14, 0.64)], 0.068),
        ("arm_r", [(-0.16, -0.21, 0.33), (-0.35, -0.28, 0.39), (-0.48, -0.23, 0.54), (-0.42, -0.14, 0.64)], 0.068),
        ("arm_l", [(0.17, -0.14, 0.23), (0.40, -0.20, 0.14), (0.58, -0.24, 0.24), (0.62, -0.16, 0.36)], 0.064),
        ("arm_r", [(-0.17, -0.14, 0.23), (-0.40, -0.20, 0.14), (-0.58, -0.24, 0.24), (-0.62, -0.16, 0.36)], 0.064),
        ("leg_l", [(0.11, -0.18, 0.19), (0.19, -0.40, 0.062), (0.26, -0.56, 0.115), (0.24, -0.58, 0.195)], 0.060),
        ("leg_r", [(-0.11, -0.18, 0.19), (-0.19, -0.40, 0.062), (-0.26, -0.56, 0.115), (-0.24, -0.58, 0.195)], 0.060),
        ("leg_l", [(0.14, -0.02, 0.19), (0.36, -0.03, 0.060), (0.53, -0.04, 0.115), (0.56, 0.04, 0.190)], 0.058),
        ("leg_r", [(-0.14, -0.02, 0.19), (-0.36, -0.03, 0.060), (-0.53, -0.04, 0.115), (-0.56, 0.04, 0.190)], 0.058),
        ("leg_l", [(0.12, 0.09, 0.19), (0.32, 0.26, 0.064), (0.46, 0.37, 0.140)], 0.056),
        ("leg_r", [(-0.12, 0.09, 0.19), (-0.32, 0.26, 0.064), (-0.46, 0.37, 0.140)], 0.056),
    ]
    with L.mat_slot(body, "matte"):
        for t_tag, t_pts, r0 in tent_specs:
            body.tag = t_tag
            if len(t_pts) == 4:
                t_rads = [(r0, r0 * 0.92), (r0 * 0.78, r0 * 0.74), (r0 * 0.48, r0 * 0.44), (r0 * 0.18, r0 * 0.18)]
            else:
                t_rads = [(r0, r0 * 0.92), (r0 * 0.68, r0 * 0.64), (r0 * 0.20, r0 * 0.18)]
            L.catmull_tube(
                body,
                t_pts,
                t_rads,
                segs=10,
                samples=4,
                pal_fn=lambda k, _i: "oma_sky_hi" if k >= 10 else ("oma_sky_dk" if k == 0 else "main"),
                cap_start="oma_sky_dk",
                cap_end="oma_sky_hi",
            )

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.0, 0.28), (0.0, 0.08, 0.64)),
        ("Head", "Body", (0.0, -0.15, 0.30), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.24, 0.50), (0.0, 0.56, 0.64)),
        ("Arm.L", "Body", (0.17, -0.15, 0.26), (0.46, -0.24, 0.44)),
        ("Arm.R", "Body", (-0.17, -0.15, 0.26), (-0.46, -0.24, 0.44)),
        ("Leg.L", "Body", (0.12, -0.04, 0.19), (0.28, -0.20, 0.06)),
        ("Leg.R", "Body", (-0.12, -0.04, 0.19), (-0.28, -0.20, 0.06)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


# --------------------------------------------------------------------------------------
# 13. KABUTO (#140) — High-domed segmented chestnut-brown trilobite carapace + 4 legs
# --------------------------------------------------------------------------------------
def build_kabutojoe_ob(spec: dict):
    """Wide, sleek, glossy mahogany-chestnut Gen-1 Kabuto horseshoe-crab carapace:
    broad smooth-faceted domed brown shell with subtle sculpted longitudinal carapace
    ridge grooves & crisp dark-brown outer rim (zero flat beige stripes!), 2 inset
    crimson-red dorsal ocelli eyes, pitch-dark shadowed under-carapace cavity cleanly
    cradling Joe's face, and 4 sturdy articulated tucked amber-brown arachnid legs
    grounded solidly on Z=0.
    """
    flush_c = (0.0, -0.214, 0.204)
    flush_r = (0.146, 0.124, 0.096)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "carapace_mid": "#96582a",
            "carapace_hi": "#b87440",
            "carapace_dk": "#663717",
            "rim_dk": "#3c1e0b",
            "shell_cavity": "#05060a",
            "ocelli_red": "#dc1e32",
            "ocelli_hi": "#ff5c6c",
            "ocelli_ring": "#2e1508",
            "leg_front_mid": "#c68535",
            "leg_front_hi": "#dfa24c",
            "leg_front_dk": "#734414",
            "leg_rear_mid": "#aa6e2c",
            "leg_rear_hi": "#c58742",
            "leg_rear_dk": "#613812",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.86, 0.84),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.006,
    )

    body.tag = "body"
    R, RYF, RYB, CY = 0.435, 0.405, 0.475, 0.035
    rim_z, top_z = 0.135, 0.465
    z_bay = 0.318
    segs = 28

    def _rim_z(th: float) -> float:
        fa = max(0.0, (-math.sin(th) - 0.18) / 0.82)
        return rim_z + (z_bay - rim_z) * (fa ** 1.22)

    def _dome_pt(th: float, s: float, r_mult: float = 1.0, z_bias: float = 0.0) -> Vector:
        ca, sa = math.cos(th), math.sin(th)
        ry = RYF if sa < 0.0 else RYB
        rs = math.cos(s * math.pi * 0.5) * r_mult
        x = R * ca * rs
        y = CY + ry * sa * rs - 0.012 * s
        zr = _rim_z(th) + 0.018
        # Sculpted longitudinal horseshoe-crab axial keel + subtle pleural ridge grooves
        axial = 0.024 * math.exp(-((x / 0.068) ** 2)) * (1.0 - 0.45 * s)
        pleural_groove = -0.014 * math.exp(-(((abs(x) - 0.140) / 0.040) ** 2)) * (1.0 - 0.35 * s)
        outer_swell = 0.008 * math.exp(-(((abs(x) - 0.225) / 0.055) ** 2)) * (1.0 - 0.45 * s)
        z = zr + (top_z - zr) * (math.sin(s * math.pi * 0.5) ** 0.74) + axial + pleural_groove + outer_swell + z_bias
        return Vector((x, y, z))

    def _kab_ring_fn(s: float, r_mult: float = 1.0, z_bias: float = 0.0):
        return [_dome_pt(-math.pi / 2 + 2.0 * math.pi * i / segs, s, r_mult, z_bias) for i in range(segs)]

    # Watertight closed manifold carapace: dark brown rim underside -> crisp dark-brown outer rim -> mahogany dome
    carapace_rings = [
        _kab_ring_fn(0.24, r_mult=0.80, z_bias=-0.016),
        _kab_ring_fn(0.02, r_mult=0.92, z_bias=-0.014),
        _kab_ring_fn(0.00, r_mult=1.036, z_bias=-0.008),
        _kab_ring_fn(0.02, r_mult=1.036, z_bias=0.004),
        _kab_ring_fn(0.08, r_mult=1.00, z_bias=0.006),
        _kab_ring_fn(0.22, r_mult=1.00, z_bias=0.0),
        _kab_ring_fn(0.36, r_mult=1.00, z_bias=0.0),
        _kab_ring_fn(0.50, r_mult=1.002, z_bias=0.002),
        _kab_ring_fn(0.64, r_mult=1.00, z_bias=0.0),
        _kab_ring_fn(0.78, r_mult=1.00, z_bias=0.0),
        _kab_ring_fn(0.90, r_mult=1.00, z_bias=0.0),
        _kab_ring_fn(0.97, r_mult=1.00, z_bias=0.0),
    ]

    def _kab_pal(k: int, i: int) -> str:
        sym_i = min(i, 27 - i)
        if k <= 3:
            return "rim_dk"
        if k >= 9:
            return "carapace_hi"
        if sym_i in (2, 3, 11) and 4 <= k <= 7:
            return "carapace_dk"
        if sym_i in (0, 13) and k >= 5:
            return "carapace_hi"
        return "carapace_mid"

    with L.mat_slot(body, "gloss"):
        body.loft(
            carapace_rings,
            _kab_pal,
            closed=True,
            cap_start="rim_dk",
            cap_end="carapace_hi",
        )
        for side in (1, -1):
            p_c = _dome_pt(-math.pi / 2 + 0.44 * side, 0.44, r_mult=1.0, z_bias=0.000)
            p_u = (_dome_pt(-math.pi / 2 + 0.50 * side, 0.44) - _dome_pt(-math.pi / 2 + 0.38 * side, 0.44)).normalized()
            p_v = (_dome_pt(-math.pi / 2 + 0.44 * side, 0.50) - _dome_pt(-math.pi / 2 + 0.44 * side, 0.38)).normalized()
            n_surf = p_u.cross(p_v).normalized()
            if n_surf.z < 0:
                n_surf = -n_surf
            rim_pts = [
                p_c + p_u * (0.034 * math.cos(a)) + p_v * (0.022 * math.sin(a)) + n_surf * 0.001
                for a in (0.0, 0.785, 1.571, 2.356, 3.142, 3.927, 4.712, 5.498)
            ]
            body.bevel_plate(rim_pts, -n_surf * 0.020, "ocelli_ring", "ocelli_ring", "ocelli_ring", bevel=0.22)
            gem_pts = [
                p_c + p_u * (0.025 * math.cos(a)) + p_v * (0.016 * math.sin(a)) + n_surf * 0.005
                for a in (0.0, 0.785, 1.571, 2.356, 3.142, 3.927, 4.712, 5.498)
            ]
            body.bevel_plate(gem_pts, -n_surf * 0.018, "ocelli_hi", "ocelli_red", "ocelli_red", bevel=0.28)

    # Pitch-dark matte shadowed under-carapace cavity cleanly cradling Joe's face (zero specular glare!)
    with L.mat_slot(body, "matte"):
        body.tag = "body"
        body.sphere((0.0, CY + 0.02, rim_z + 0.038), R * 0.74, RYF * 0.74, 0.095, "shell_cavity", segs=16, rings=7)
        inner_hood = [
            _kab_ring_fn(0.01, r_mult=0.98, z_bias=-0.015),
            _kab_ring_fn(0.08, r_mult=0.93, z_bias=-0.022),
            _kab_ring_fn(0.28, r_mult=0.86, z_bias=-0.024),
            _kab_ring_fn(0.60, r_mult=0.74, z_bias=-0.026),
        ]
        body.loft(inner_hood, lambda _k, _i: "shell_cavity", closed=True, cap_start="shell_cavity", cap_end="shell_cavity")
        body.tag = "head"
        body.sphere(
            (flush_c[0], flush_c[1] + 0.028, flush_c[2] + 0.004),
            flush_r[0] * 1.06,
            flush_r[1] * 1.06,
            flush_r[2] * 1.06,
            "shell_cavity",
            segs=14,
            rings=8,
        )
        body.tag = "body"

    # 4 sturdy articulated tucked amber-brown arachnid legs grounded solidly on Z=0
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            # Front tucked amber-brown arachnid leg pair (arm_l / arm_r)
            body.tag = "arm_l" if side == 1 else "arm_r"
            f_knee = (0.228 * side, -0.212, 0.132)
            f_ank = (0.236 * side, -0.232, 0.046)
            body.limb(
                [
                    ((0.140 * side, -0.125, 0.148), 0.044, 0.042),
                    (f_knee, 0.044, 0.040),
                    (f_ank, 0.032, 0.030),
                    ((0.198 * side, -0.252, 0.014), 0.018, 0.016),
                    ((0.184 * side, -0.260, 0.004), 0.008, 0.006),
                ],
                lambda k, i: "leg_front_dk" if (k >= 3 or i in (3, 4)) else ("leg_front_hi" if i in (0, 1) else "leg_front_mid"),
                segs=8,
                cap_start="leg_front_dk",
                cap_end="leg_front_dk",
                smooth_path=False,
            )
            body.sphere(f_knee, 0.044, 0.042, 0.042, "leg_front_hi", segs=8, rings=4)

            # Rear tucked amber-brown arachnid leg pair (leg_l / leg_r)
            body.tag = "leg_l" if side == 1 else "leg_r"
            r_knee = (0.268 * side, 0.098, 0.118)
            r_ank = (0.276 * side, 0.112, 0.042)
            body.limb(
                [
                    ((0.160 * side, 0.080, 0.148), 0.044, 0.042),
                    (r_knee, 0.042, 0.038),
                    (r_ank, 0.030, 0.028),
                    ((0.236 * side, 0.126, 0.014), 0.018, 0.016),
                    ((0.220 * side, 0.132, 0.004), 0.008, 0.006),
                ],
                lambda k, i: "leg_rear_dk" if (k >= 3 or i in (3, 4)) else ("leg_rear_hi" if i in (0, 1) else "leg_rear_mid"),
                segs=8,
                cap_start="leg_rear_dk",
                cap_end="leg_rear_dk",
                smooth_path=False,
            )
            body.sphere(r_knee, 0.042, 0.040, 0.040, "leg_rear_hi", segs=8, rings=4)

    bones = [
        ("Root", None, (0.0, 0.02, 0.08), (0.0, 0.02, 0.15)),
        ("Body", "Root", (0.0, 0.02, 0.15), (0.0, -0.06, 0.34)),
        ("Head", "Body", (0.0, -0.15, 0.19), (0.0, -0.23, 0.30)),
        ("Tail", "Body", (0.0, 0.24, 0.16), (0.0, 0.42, 0.14)),
        ("Arm.L", "Body", (0.15, -0.13, 0.14), (0.23, -0.24, 0.01)),
        ("Arm.R", "Body", (-0.15, -0.13, 0.14), (-0.23, -0.24, 0.01)),
        ("Leg.L", "Body", (0.17, 0.08, 0.14), (0.27, 0.12, 0.01)),
        ("Leg.R", "Body", (-0.17, 0.08, 0.14), (-0.27, 0.12, 0.01)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=flush_c)


# --------------------------------------------------------------------------------------
# 14. KABUTOPS (#141) — Razor crescent trilobite dome + battle-stance scythes
# --------------------------------------------------------------------------------------
def build_kabutopsjoe_ob(spec: dict):
    """Fierce blade-warrior Gen-1 Kabutops:
    wide sleek razor-edged crescent chestnut-brown trilobite dome helmet with dark
    shadow-recess cleanly framing Joe's face (zero face clipping), lean armored chitin
    thorax with strictly L/R-symmetric flush segmented cream carapace belly and dark
    chitin flank gills, serrated triangular dorsal carapace spikes, muscular articulated
    arms poised in an aggressive forward slashing battle stance wielding twin gleaming
    ivory forward-curving scythe-blades, digitigrade predator legs with sharp hooked
    toes, and a sleek armored tapered tail.
    """
    head_c = (0.0, -0.145, 0.855)
    head_r = (0.156, 0.142, 0.116)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "kab_brown": "#a56d3b",
            "kab_brown_hi": "#c58a50",
            "kab_dk": "#52321b",
            "kab_shadow": "#191311",
            "kab_slate": "#2c2624",
            "kab_slate_lt": "#4a403c",
            "kab_plate": "#e2cda3",
            "kab_plate_sh": "#c4ab7d",
            "kab_ivory": "#f8f4e6",
            "kab_ivory_sh": "#d9cfb6",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="kab_shadow",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=14,
        sculpt_rings=9,
    )

    def _mirrored_loft(rings_pos: list[list[Vector]], pal_pos_fn, cap_s: str | None = None, cap_e: str | None = None):
        """Build a strictly L/R-symmetric loft on +X and mirror exact geometry & colors to -X."""
        n_ring = len(rings_pos[0])
        vr_l = body.loft(rings_pos, pal_pos_fn, closed=True, cap_start=cap_s, cap_end=cap_e)
        rings_neg = [[Vector((-p.x, p.y, p.z)) for p in r][::-1] for r in rings_pos]
        vr_r = body.loft(
            rings_neg,
            lambda k, i: pal_pos_fn(k, (n_ring - 2 - i) % n_ring),
            closed=True,
            cap_start=cap_s,
            cap_end=cap_e,
        )
        return vr_l, vr_r

    # 1. Wide sleek razor-edged crescent chestnut-brown trilobite dome helmet (zero face clipping)
    body.tag = "head"
    hz, hy = head_c[2], head_c[1]
    # 16-point horseshoe/crescent perimeter ordered symmetrically from front center around L -> rear -> R
    crescent_pts = [
        Vector((0.000, hy - 0.175, hz + 0.082)),   # 0: front visor brow apex (Z=0.937 > face top ~0.914)
        Vector((0.112, hy - 0.152, hz + 0.072)),   # 1: front-L brow
        Vector((0.240, hy - 0.092, hz + 0.040)),   # 2: temple-L brow
        Vector((0.375, hy - 0.005, hz + 0.002)),   # 3: outer cheek flange-L
        Vector((0.478, hy + 0.125, hz - 0.028)),   # 4: wide crescent shoulder-L
        Vector((0.505, hy + 0.325, hz - 0.048)),   # 5: swept-back razor crescent wingtip-L
        Vector((0.355, hy + 0.258, hz + 0.004)),   # 6: inner crescent notch-L
        Vector((0.180, hy + 0.205, hz + 0.028)),   # 7: rear inner-L
        Vector((0.000, hy + 0.188, hz + 0.038)),   # 8: rear nape center
        Vector((-0.180, hy + 0.205, hz + 0.028)),  # 9: rear inner-R
        Vector((-0.355, hy + 0.258, hz + 0.004)),  # 10: inner crescent notch-R
        Vector((-0.505, hy + 0.325, hz - 0.048)),  # 11: swept-back razor crescent wingtip-R
        Vector((-0.478, hy + 0.125, hz - 0.028)),  # 12: wide crescent shoulder-R
        Vector((-0.375, hy - 0.005, hz + 0.002)),  # 13: outer cheek flange-R
        Vector((-0.240, hy - 0.092, hz + 0.040)),  # 14: temple-R brow
        Vector((-0.112, hy - 0.152, hz + 0.072)),  # 15: front-R brow
    ]
    dome_anchor = Vector((0.0, hy + 0.015, hz + 0.095))

    def _helmet_ring(sx: float, sy: float, z_base: float, dome_arch: float = 0.0, tip_pinch: float = 0.0) -> list[Vector]:
        ring = []
        for idx_p, p in enumerate(crescent_pts):
            dx = p.x - dome_anchor.x
            dy = p.y - dome_anchor.y
            # Smooth rounded cephalon dome: broad arch across central skull, tapering smoothly to wingtips
            lat_f = max(0.0, 1.0 - (abs(p.x) / 0.52) ** 1.6)
            px = dome_anchor.x + dx * sx
            py = dome_anchor.y + dy * sy
            if idx_p in (5, 11) and tip_pinch > 0.0:
                px *= (1.0 - tip_pinch * 0.20)
                py -= tip_pinch * 0.060
            # Blend smoothly toward rounded dome crown height (hz + 0.185) as rings converge
            pz = p.z * (1.0 - dome_arch) + (hz + 0.168) * dome_arch + z_base * (0.35 + 0.65 * lat_f)
            ring.append(Vector((px, py, pz)))
        return ring

    helmet_rings = [
        _helmet_ring(0.76, 0.72, 0.032, dome_arch=0.0),                   # 0: inner dark shadow cavity ceiling
        _helmet_ring(0.89, 0.88, -0.014, dome_arch=0.0),                  # 1: inner dark shadow rim underside
        _helmet_ring(1.04, 1.03, -0.004, dome_arch=0.0),                  # 2: razor-edged outer crescent lip
        _helmet_ring(0.99, 0.99, 0.024, dome_arch=0.14),                  # 3: crisp beveled outer shoulder
        _helmet_ring(0.80, 0.78, 0.052, dome_arch=0.45, tip_pinch=0.35),  # 4: broad rounded mid dome
        _helmet_ring(0.52, 0.50, 0.066, dome_arch=0.78, tip_pinch=0.70),  # 5: smooth upper dome crown
        _helmet_ring(0.20, 0.24, 0.068, dome_arch=0.96, tip_pinch=0.92),  # 6: sleek rounded axial ridge crown
    ]

    def _helmet_pal(k: int, i: int) -> str:
        # 16-vert symmetric ring: face i mirrors face (15 - i)
        sym_i = min(i, 15 - i)
        if k == 0:
            return "kab_shadow"
        if k == 1:
            return "kab_dk"
        if k == 2:
            return "kab_dk" if sym_i in (4, 5, 6) else "kab_brown"
        if k >= 5 or sym_i == 0:
            return "kab_brown_hi"
        return "kab_brown"

    with L.mat_slot(body, "gloss"):
        body.loft(helmet_rings, _helmet_pal, closed=True, cap_start="kab_shadow", cap_end="kab_brown_hi")
        # Crisp axial dorsal trilobite keel ridge & sleek recessed dorsal brow slits hugging the dome
        L.catmull_tube(
            body,
            [
                (0.0, hy - 0.160, hz + 0.092),
                (0.0, hy - 0.055, hz + 0.184),
                (0.0, hy + 0.055, hz + 0.188),
                (0.0, hy + 0.138, hz + 0.118),
            ],
            [(0.011, 0.009), (0.016, 0.012), (0.015, 0.012), (0.010, 0.008)],
            segs=6,
            samples=1,
            pal_fn="kab_dk",
            cap_start="kab_dk",
            cap_end="kab_dk",
        )
        for side in (1, -1):
            # Recessed dark armored dorsal ocelli slits on upper front dome
            eye_slit = [
                Vector((0.088 * side, hy - 0.130, hz + 0.132)),
                Vector((0.148 * side, hy - 0.105, hz + 0.122)),
                Vector((0.160 * side, hy - 0.068, hz + 0.138)),
                Vector((0.098 * side, hy - 0.092, hz + 0.148)),
            ]
            body.bevel_plate(eye_slit, Vector((-0.008 * side, 0.012, -0.016)), "kab_shadow", "kab_dk", "kab_dk", bevel=0.18)

    with L.mat_slot(body, "matte"):
        # Sleek dark shadow neck-shroud framing Joe's chin cleanly inside the shadow-recess
        body.sphere((0.0, hy + 0.010, hz - 0.040), 0.138, 0.128, 0.092, "kab_shadow", segs=14, rings=7)

    # 2. Lean armored chitin thorax + strictly L/R-symmetric flush segmented cream carapace belly + flank gills
    body.tag = "body"
    hip_z, top_z = 0.28, 0.74
    segs_t = 16
    torso = core.Sec(
        [
            (hip_z - 0.03, 0.055, 0.146, 0.120, 0.136),
            (hip_z + 0.09, 0.030, 0.130, 0.114, 0.122),
            (hip_z + 0.21, -0.005, 0.190, 0.148, 0.152),
            (hip_z + 0.33, -0.038, 0.246, 0.182, 0.182),
            (top_z - 0.06, -0.078, 0.216, 0.162, 0.168),
            (top_z, -0.105, 0.118, 0.098, 0.108),
        ],
        pf=0.88,
        pb=1.0,
    )
    front_chest = core.ring_front_set(segs_t, 2)

    def _torso_pal(k: int, i: int) -> str:
        # Strictly L/R symmetric: ring starts at -pi/2 so face i mirrors face (15 - i)
        if i in front_chest and k >= 1:
            return "kab_plate_sh" if k >= 2 else "kab_dk"
        return "kab_brown_hi" if k >= 4 else ("kab_brown" if k >= 2 else "kab_dk")

    with L.mat_slot(body, "matte"):
        body.loft([torso.ring(z, segs_t) for z in torso.z], _torso_pal, cap_start="kab_dk", cap_end="kab_dk")

        # Strictly L/R-symmetric flush segmented cream carapace belly plates (4 overlapping beveled armor tiers)
        belly_tiers = [
            (0.688, 0.598, 0.120, 0.168, 0.154),
            (0.594, 0.506, 0.150, 0.138, 0.122),
            (0.502, 0.418, 0.118, 0.108, 0.092),
            (0.414, 0.330, 0.090, 0.082, 0.064),
        ]
        for z_top, z_bot, w_top, w_mid, w_bot in belly_tiers:
            z_mid = (z_top + z_bot) * 0.5
            cy_t, _, ryf_t, _ = torso.at(z_top)
            cy_m, _, ryf_m, _ = torso.at(z_mid)
            cy_b, _, ryf_b, _ = torso.at(z_bot)
            # Seat cleanly proud of the front thorax profile (pf=0.88) so every plate reads crisply
            y_c_top = cy_t - ryf_t * 1.04 - 0.012
            y_s_top = cy_t - ryf_t * 0.76 - 0.008
            y_s_mid = cy_m - ryf_m * 0.84 - 0.010
            y_s_bot = cy_b - ryf_b * 0.82 - 0.010
            y_c_bot = cy_b - ryf_b * 1.06 - 0.014
            plate_pts = [
                Vector((0.0, y_c_top, z_top + 0.004)),
                Vector((w_top, y_s_top, z_top - 0.005)),
                Vector((w_mid, y_s_mid, z_mid)),
                Vector((w_bot, y_s_bot, z_bot + 0.006)),
                Vector((0.0, y_c_bot, z_bot - 0.005)),
                Vector((-w_bot, y_s_bot, z_bot + 0.006)),
                Vector((-w_mid, y_s_mid, z_mid)),
                Vector((-w_top, y_s_top, z_top - 0.005)),
            ]
            body.bevel_plate(plate_pts, Vector((0.0, 0.048, 0.004)), "kab_plate", "kab_dk", "kab_plate_sh", bevel=0.22)

        # Dark chitin gills / ribs along flanks (strictly symmetric, cleanly proud of ribcage flanks)
        for side in (1, -1):
            for gz, gw, gy in (
                (0.615, 0.238, -0.044),
                (0.535, 0.224, -0.024),
                (0.455, 0.190, -0.002),
            ):
                gill_pts = [
                    Vector((gw * 0.78 * side, gy - 0.048, gz + 0.022)),
                    Vector((gw * 1.08 * side, gy + 0.010, gz + 0.006)),
                    Vector((gw * 1.00 * side, gy + 0.056, gz - 0.020)),
                    Vector((gw * 0.74 * side, gy - 0.002, gz - 0.006)),
                ]
                body.bevel_plate(gill_pts, Vector((-0.044 * side, 0.010, 0.0)), "kab_slate_lt", "kab_dk", "kab_slate", bevel=0.22)

        L.neck_bridge(body, (0.0, -0.098, top_z - 0.02), 0.106, 0.094, head_c, (1, 1, 1), "kab_dk", pal_front="kab_shadow", head_r=head_r)

    # 3. Dorsal chitin carapace shield & serrated triangular dorsal carapace spikes
    with L.mat_slot(body, "gloss"):
        back_shield = [
            Vector((0.00, 0.068, 0.705)),
            Vector((0.15, 0.088, 0.665)),
            Vector((0.20, 0.118, 0.545)),
            Vector((0.14, 0.132, 0.405)),
            Vector((0.00, 0.138, 0.345)),
            Vector((-0.14, 0.132, 0.405)),
            Vector((-0.20, 0.118, 0.545)),
            Vector((-0.15, 0.088, 0.665)),
        ]
        body.bevel_plate(back_shield, Vector((0.0, -0.065, 0.0)), "kab_brown", "kab_dk", "kab_brown_hi", bevel=0.26)
        # 4 sharp serrated triangular dorsal carapace spikes along upper back
        for sz, sy, sp_len, sp_h in (
            (0.655, 0.092, 0.145, 0.068),
            (0.570, 0.122, 0.165, 0.074),
            (0.485, 0.135, 0.140, 0.064),
            (0.405, 0.132, 0.105, 0.052),
        ):
            spike_rings = [
                [
                    Vector((0.0, sy - 0.025, sz + sp_h * 0.55)),
                    Vector((0.026, sy - 0.015, sz)),
                    Vector((0.0, sy - 0.025, sz - sp_h * 0.45)),
                    Vector((-0.026, sy - 0.015, sz)),
                ],
                [
                    Vector((0.0, sy + sp_len * 0.48, sz + sp_h * 0.72)),
                    Vector((0.016, sy + sp_len * 0.45, sz + 0.015)),
                    Vector((0.0, sy + sp_len * 0.42, sz - sp_h * 0.12)),
                    Vector((-0.016, sy + sp_len * 0.45, sz + 0.015)),
                ],
            ]
            vr_sp = body.loft(spike_rings, lambda _k, idx: "kab_brown_hi" if idx in (0, 3) else "kab_dk", closed=True, cap_start="kab_dk")
            body.fan(vr_sp[-1], Vector((0.0, sy + sp_len, sz + sp_h * 0.85)), "kab_brown_hi")

    # 4. Aggressive slashing battle stance: muscular articulated elbows + gleaming ivory forward-curving scythe-blades
    # Build +X scythe rings once and mirror strictly to -X so L/R silhouette & colors match identically
    scythe_ctrl_r = [
        (Vector((0.395, -0.255, 0.685)), 0.072, 0.044),
        (Vector((0.455, -0.385, 0.785)), 0.132, 0.052),
        (Vector((0.452, -0.535, 0.790)), 0.150, 0.046),
        (Vector((0.405, -0.665, 0.685)), 0.120, 0.036),
        (Vector((0.340, -0.728, 0.545)), 0.070, 0.024),
        (Vector((0.280, -0.715, 0.425)), 0.020, 0.012),
    ]
    sc_pts = core.catmull([p for p, _w, _t in scythe_ctrl_r], samples=2)
    sc_wh = core.catmull([Vector((w, t, 0.0)) for _p, w, t in scythe_ctrl_r], samples=2)
    ns = len(sc_pts)
    scythe_rings_pos = []
    up_scythe = Vector((0.52, -0.45, 0.72)).normalized()
    for i_s, (p_s, wh) in enumerate(zip(sc_pts, sc_wh)):
        tan_s = (sc_pts[min(i_s + 1, ns - 1)] - sc_pts[max(i_s - 1, 0)]).normalized()
        u_s, v_s = core.ortho_frame(tan_s, up_scythe)
        w_s, t_s = max(0.010, wh.x), max(0.008, wh.y)
        # Asymmetric crescent airfoil: beveled spine (+u_s) -> broad gleaming faces -> razor inner cutting edge (-u_s)
        scythe_rings_pos.append([
            p_s + u_s * (w_s * 0.48),
            p_s + u_s * (w_s * 0.32) + v_s * (t_s * 0.56),
            p_s - u_s * (w_s * 0.14) + v_s * (t_s * 0.32),
            p_s - u_s * (w_s * 0.56),
            p_s - u_s * (w_s * 0.14) - v_s * (t_s * 0.32),
            p_s + u_s * (w_s * 0.32) - v_s * (t_s * 0.56),
        ])

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.235 * side, -0.035, 0.655))
        body.sphere(sh + Vector((0.0, 0.0, 0.015)), 0.092, 0.084, 0.078, "kab_dk", segs=10, rings=5)
        body.tag = tag
        el = Vector((0.395 * side, 0.060, 0.545))
        wr = Vector((0.395 * side, -0.265, 0.685))
        with L.mat_slot(body, "matte"):
            # Muscular articulated upper arm (shoulder -> bent elbow) + forearm (elbow -> raised forward wrist)
            L.catmull_tube(
                body,
                [sh, Vector((0.325 * side, 0.025, 0.590)), el],
                [(0.062, 0.056), (0.056, 0.052), (0.058, 0.054)],
                segs=9,
                samples=2,
                pal_fn="kab_brown",
                cap_start="kab_dk",
                cap_end="kab_dk",
            )
            body.sphere(el, 0.064, 0.064, 0.062, "kab_dk", segs=8, rings=5)
            # Swept armored elbow spur fin
            L.curved_blade(
                body,
                el + Vector((0.0, 0.01, -0.01)),
                el + Vector((0.06 * side, 0.10, 0.02)),
                el + Vector((0.09 * side, 0.21, 0.07)),
                0.072,
                0.052,
                0.028,
                "kab_brown_hi",
                "kab_dk",
                up_hint=Vector((0, 0, 1)),
            )
            L.catmull_tube(
                body,
                [el, Vector((0.395 * side, -0.095, 0.595)), wr],
                [(0.058, 0.054), (0.066, 0.060), (0.054, 0.050)],
                segs=9,
                samples=2,
                pal_fn=lambda k, _i: "kab_brown_hi" if k >= 2 else "kab_brown",
                cap_start="kab_dk",
                cap_end="kab_dk",
            )
            # Armored mantis wrist cuff
            body.rounded_belt_or_collar(wr, 0.062, 0.060, 0.036, "kab_dk", "kab_brown_hi", segs=10)
        with L.mat_slot(body, "gloss"):
            if side == 1:
                s_rings = scythe_rings_pos
                s_pal = lambda _k, idx: "kab_ivory_sh" if idx in (0, 1, 5) else "kab_ivory"
            else:
                s_rings = [[Vector((-p.x, p.y, p.z)) for p in r][::-1] for r in scythe_rings_pos]
                s_pal = lambda _k, idx: "kab_ivory_sh" if ((6 - 2 - idx) % 6) in (0, 1, 5) else "kab_ivory"
            svr = body.loft(s_rings, s_pal, closed=True, cap_start="kab_dk")
            tan_tip = (sc_pts[-1] - sc_pts[-2]).normalized()
            tip_p = sc_pts[-1] + tan_tip * 0.032
            body.fan(svr[-1], Vector((tip_p.x * side, tip_p.y, tip_p.z)), "kab_ivory")

    # 5. Digitigrade armored predator legs with sharp hooked toes (strictly mirrored +X -> -X)
    thigh_ctrl_r = [
        ((0.145, 0.010, hip_z + 0.02), 0.088, 0.094),
        ((0.185, -0.045, hip_z - 0.035), 0.092, 0.098),
        ((0.195, -0.105, 0.215), 0.062, 0.066),
    ]
    t_pts_base = core.catmull([Vector(p) for p, _rx, _ry in thigh_ctrl_r], samples=2)
    t_rads_base = core.catmull([Vector((rx, ry, 0.0)) for _p, rx, ry in thigh_ctrl_r], samples=2)
    thigh_rings_pos = []
    nt = len(t_pts_base)
    for kt, (pos, rr) in enumerate(zip(t_pts_base, t_rads_base)):
        tan_t = t_pts_base[min(kt + 1, nt - 1)] - t_pts_base[max(kt - 1, 0)]
        u_t, v_t = core.ortho_frame(tan_t, Vector((0, 0, 1)))
        thigh_rings_pos.append(core.axis_ring(pos, u_t, v_t, max(0.01, rr.x), max(0.01, rr.y), 8, start=math.pi / 2))

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.142 * side, 0.010, hip_z + 0.02), 0.102, 0.108, 0.100, "kab_brown", segs=10, rings=5)
        body.tag = tag
        if side == 1:
            t_rings = thigh_rings_pos
            t_pal = lambda k, i: "kab_brown_hi" if i in (0, 1, 7) else ("kab_dk" if k >= 4 else "kab_brown")
        else:
            t_rings = [[Vector((-p.x, p.y, p.z)) for p in r][::-1] for r in thigh_rings_pos]
            t_pal = lambda k, i: "kab_brown_hi" if ((8 - 2 - i) % 8) in (0, 1, 7) else ("kab_dk" if k >= 4 else "kab_brown")
        body.loft(t_rings, t_pal, closed=True, cap_start="kab_brown", cap_end="kab_dk")

        knee = Vector((0.195 * side, -0.105, 0.215))
        hock = Vector((0.178 * side, 0.036, 0.125))
        ankle = Vector((0.168 * side, -0.048, 0.034))
        body.sphere(knee, 0.062, 0.064, 0.060, "kab_dk", segs=8, rings=5)
        body.cone(knee, knee + Vector((0.012 * side, -0.075, 0.045)), (0.034, 0.007), "kab_dk", segs=5)
        body.limb(
            [
                (knee, 0.056, 0.058),
                (hock, 0.048, 0.052),
                (ankle, 0.042, 0.044),
            ],
            lambda k, _i: "kab_dk" if k >= 2 else "kab_brown",
            segs=8,
            cap_start="kab_dk",
            cap_end="kab_dk",
            smooth_path=True,
        )
        body.cone(hock, hock + Vector((0.008 * side, 0.072, 0.024)), 0.024, "kab_dk", segs=5)
        # Armored predator footpad + 2 sharp hooked forward ivory toes + rear dewclaw grounded cleanly at Z=0
        body.sphere((0.168 * side, -0.062, 0.026), 0.054, 0.064, 0.026, "kab_dk", segs=8, rings=5)
        for toe_ang, toe_len in ((-0.24, 0.125), (0.24, 0.125)):
            dx = math.sin(toe_ang) * toe_len
            dy = -math.cos(toe_ang) * toe_len
            toe_base = Vector((0.168 * side + dx * 0.25, -0.072 + dy * 0.25, 0.026))
            toe_mid = Vector((0.168 * side + dx * 0.72, -0.072 + dy * 0.72, 0.022))
            toe_tip = Vector((0.168 * side + dx * 1.12, -0.072 + dy * 1.12, 0.003))
            body.limb([(toe_base, 0.022, 0.018), (toe_mid, 0.017, 0.015)], "kab_brown", segs=6, cap_start="kab_dk", up_hint=Vector((0, 0, 1)))
            body.cone(toe_mid, toe_tip, 0.016, "kab_ivory", segs=5)
        body.cone((0.168 * side, -0.032, 0.022), (0.168 * side, 0.045, 0.004), 0.016, "kab_ivory", segs=5)

    # 6. Sleek armored tapered tail (parented to "Body")
    body.tag = "tail"
    with L.mat_slot(body, "gloss"):
        tail_pts, _ = L.catmull_tube(
            body,
            [(0.0, 0.125, 0.305), (0.0, 0.340, 0.252), (0.0, 0.575, 0.315), (0.0, 0.800, 0.425)],
            [(0.080, 0.072), (0.056, 0.052), (0.032, 0.030), (0.007, 0.007)],
            segs=9,
            samples=2,
            pal_fn=lambda k, i: "kab_brown_hi" if (k % 2 == 0 and i in (0, 1, 8)) else ("kab_brown" if k % 2 == 0 else "kab_dk"),
            cap_start="kab_dk",
            cap_end="kab_brown_hi",
        )
        for tz, ty, t_h in ((0.270, 0.26, 0.045), (0.282, 0.45, 0.040), (0.355, 0.64, 0.032)):
            body.cone((0.0, ty, tz), (0.0, ty + 0.065, tz + t_h), 0.020, "kab_brown_hi", segs=4)

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.098, top_z)),
        ("Head", "Body", (0.0, -0.098, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.125, 0.305), (0.0, 0.64, 0.35)),
        ("Arm.L", "Body", (0.235, -0.035, 0.655), (0.395, -0.265, 0.685)),
        ("Arm.R", "Body", (-0.235, -0.035, 0.655), (-0.395, -0.265, 0.685)),
        ("Leg.L", "Root", (0.145, 0.0, hip_z), (0.168, -0.048, 0.02)),
        ("Leg.R", "Root", (-0.145, 0.0, hip_z), (-0.168, -0.048, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


# --------------------------------------------------------------------------------------
# 15. AERODACTYL (#142) — Fierce prehistoric slate-violet pterosaur + proud 8-sided spars
# --------------------------------------------------------------------------------------
def build_aerodactyljoe_ob(spec: dict):
    """Ferocious prehistoric pterosaur wyvern Gen-1 Aerodactyl:
    dramatic swept-back twin-horned dinosaur skull crest & angular cheek plates,
    fanged lavender-grey pterosaur jaw cleanly integrated beneath Joe's face with
    gleaming white fangs (zero face clip!), muscular V-tapered keeled torso with
    dorsal spine fins, massive wide-span leathery deep-purple bat-dragon wings with
    proud 8-sided lilac wing-bone spars over 0.0075m membranes & sharp wing-thumb claws,
    fierce crouched raptorial talons, and a long sweeping whip-tail tipped with a bold
    barbed arrow-spear clearly visible in 3/4 view (Tail parented to Body).
    """
    head_c = (0.0, -0.19, 0.78)
    head_r = (0.156, 0.164, 0.132)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "aero_stone": "#a69eb8",
            "aero_stone_hi": "#c6bed8",
            "aero_stone_dk": "#736b86",
            "aero_wing": "#704894",
            "aero_wing_hi": "#8d62b2",
            "aero_wing_dk": "#4b2c68",
            "aero_claw": "#f6f0e4",
            "aero_mouth": "#241422",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="aero_stone",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=16,
        sculpt_rings=10,
    )

    body.tag = "head"
    hy, hz = head_c[1], head_c[2]
    with L.mat_slot(body, "matte"):
        # Dramatic swept-back twin-horned dinosaur skull crest deeply rooted into angular brow ridges
        for side in (1, -1):
            horn_pts = [
                Vector((0.052 * side, hy - 0.035, hz + head_r[2] * 0.44)),
                Vector((0.124 * side, hy + 0.130, hz + head_r[2] * 0.88 + 0.028)),
                Vector((0.195 * side, hy + 0.315, hz + head_r[2] * 1.02 + 0.072)),
                Vector((0.258 * side, hy + 0.485, hz + head_r[2] * 1.04 + 0.112)),
            ]
            horn_rings = []
            for idx_h, (hp, w_h, t_h) in enumerate(zip(horn_pts, (0.104, 0.080, 0.048, 0.014), (0.074, 0.056, 0.034, 0.010))):
                tan = horn_pts[min(idx_h + 1, 3)] - horn_pts[max(idx_h - 1, 0)]
                u, v = core.ortho_frame(tan, Vector((0.35 * side, 0.0, 0.94)))
                horn_rings.append([
                    hp + u * (w_h * 0.55),
                    hp + v * (t_h * 0.65),
                    hp - u * (w_h * 0.45),
                    hp - v * (t_h * 0.55),
                    hp + u * (w_h * 0.12) - v * (t_h * 0.55),
                ])
            vr_horn = body.loft(horn_rings, lambda k, _i: "aero_stone_dk" if k >= 2 else "aero_stone_hi", cap_start="aero_stone")
            body.fan(vr_horn[-1], horn_pts[-1] + (horn_pts[-1] - horn_pts[-2]).normalized() * 0.035, "aero_stone_dk")

            L.curved_blade(
                body,
                (0.028 * side, hy - head_r[1] * 0.68, hz + head_r[2] * 0.58),
                (0.102 * side, hy - head_r[1] * 0.28, hz + head_r[2] * 0.72),
                (0.146 * side, hy + 0.09, hz + head_r[2] * 0.66),
                0.054,
                0.042,
                0.026,
                "aero_stone_hi",
                "aero_stone_dk",
                up_hint=Vector((0.28 * side, -0.30, 0.91)),
            )
            L.curved_blade(
                body,
                (0.114 * side, hy - 0.04, hz - 0.004),
                (0.132 * side, hy + 0.04, hz - 0.038),
                (0.122 * side, hy + 0.12, hz - 0.068),
                0.060,
                0.044,
                0.030,
                "aero_stone",
                "aero_stone_dk",
                up_hint=Vector((side, 0.0, 0.15)),
            )

        # Bold angular central sagittal dinosaur crest swept cleanly back from skull crown
        L.curved_blade(
            body,
            (0.0, hy - 0.040, hz + head_r[2] * 0.64),
            (0.0, hy + 0.145, hz + head_r[2] * 1.15 + 0.055),
            (0.0, hy + 0.365, hz + head_r[2] * 1.22 + 0.110),
            0.084,
            0.054,
            0.034,
            "aero_stone_hi",
            "aero_stone_dk",
            up_hint=Vector((0.0, 0.28, 0.96)),
        )

        # Fierce angular fanged lavender-grey pterosaur jaw integrated cleanly beneath Joe's chin (solid chin prow!)
        jaw_rings = [
            [
                Vector((-0.124, hy - 0.005, hz - 0.072)),
                Vector((0.124, hy - 0.005, hz - 0.072)),
                Vector((0.130, hy + 0.005, hz - 0.126)),
                Vector((0.0, hy + 0.005, hz - 0.172)),
                Vector((-0.130, hy + 0.005, hz - 0.126)),
            ],
            [
                Vector((-0.100, hy - 0.095, hz - 0.086)),
                Vector((0.100, hy - 0.095, hz - 0.086)),
                Vector((0.104, hy - 0.085, hz - 0.140)),
                Vector((0.0, hy - 0.085, hz - 0.180)),
                Vector((-0.104, hy - 0.085, hz - 0.140)),
            ],
            [
                Vector((-0.068, hy - 0.180, hz - 0.100)),
                Vector((0.068, hy - 0.180, hz - 0.100)),
                Vector((0.070, hy - 0.170, hz - 0.150)),
                Vector((0.0, hy - 0.170, hz - 0.182)),
                Vector((-0.070, hy - 0.170, hz - 0.150)),
            ],
            [
                Vector((-0.032, hy - 0.245, hz - 0.114)),
                Vector((0.032, hy - 0.245, hz - 0.114)),
                Vector((0.034, hy - 0.235, hz - 0.154)),
                Vector((0.0, hy - 0.235, hz - 0.174)),
                Vector((-0.034, hy - 0.235, hz - 0.154)),
            ],
            [
                Vector((-0.010, hy - 0.275, hz - 0.120)),
                Vector((0.010, hy - 0.275, hz - 0.120)),
                Vector((0.012, hy - 0.268, hz - 0.146)),
                Vector((0.0, hy - 0.268, hz - 0.158)),
                Vector((-0.012, hy - 0.268, hz - 0.146)),
            ],
        ]
        body.loft(
            jaw_rings,
            lambda _k, i: "aero_mouth" if i == 0 else ("aero_stone_dk" if i in (2, 3) else "aero_stone"),
            closed=True,
            cap_start="aero_stone_dk",
            cap_end="aero_stone_hi",
        )
        # Solid armored chin prow & jawbone rails so no black mouth seam shows at the jaw tip
        body.sphere((0.0, hy - 0.265, hz - 0.132), 0.024, 0.028, 0.024, "aero_stone_hi", segs=8, rings=4)
        for side in (1, -1):
            L.catmull_tube(
                body,
                [
                    (0.116 * side, hy - 0.015, hz - 0.080),
                    (0.088 * side, hy - 0.115, hz - 0.098),
                    (0.048 * side, hy - 0.200, hz - 0.114),
                    (0.008 * side, hy - 0.268, hz - 0.124),
                ],
                [(0.020, 0.018), (0.018, 0.016), (0.016, 0.014), (0.012, 0.011)],
                segs=6,
                samples=2,
                pal_fn="aero_stone_hi",
                cap_start="aero_stone_dk",
                cap_end="aero_stone_hi",
            )

    with L.mat_slot(body, "gloss"):
        # Bold gleaming white dinosaur fangs along jaw rim & upper cheek corner (strictly below/outside Joe's face!)
        for side in (1, -1):
            for dy_t, dx_t, dz_t, r_t, h_t in (
                (0.080, 0.095, -0.086, 0.015, 0.040),
                (0.140, 0.074, -0.096, 0.016, 0.044),
                (0.195, 0.050, -0.108, 0.015, 0.040),
                (0.242, 0.024, -0.118, 0.013, 0.036),
            ):
                body.cone(
                    (dx_t * side, hy - dy_t, hz + dz_t),
                    (dx_t * 0.86 * side, hy - dy_t - 0.012, hz + dz_t + h_t),
                    r_t,
                    "aero_claw",
                    segs=5,
                    r_tip=0.002,
                )
            body.cone(
                (0.112 * side, hy - 0.065, hz - 0.042),
                (0.106 * side, hy - 0.082, hz - 0.094),
                0.016,
                "aero_claw",
                segs=5,
                r_tip=0.002,
            )

    # Lean muscular V-tapered pterosaur wyvern torso + keeled sternum + dorsal spine fins
    body.tag = "body"
    hip_z, top_z = 0.27, 0.65
    torso = core.Sec(
        [
            (hip_z - 0.03, 0.075, 0.124, 0.116, 0.128),
            (hip_z + 0.05, 0.045, 0.144, 0.130, 0.142),
            (hip_z + 0.14, 0.005, 0.172, 0.148, 0.154),
            (hip_z + 0.24, -0.045, 0.204, 0.164, 0.158),
            (hip_z + 0.32, -0.085, 0.194, 0.152, 0.148),
            (top_z - 0.02, -0.115, 0.146, 0.126, 0.128),
            (top_z + 0.02, -0.136, 0.114, 0.104, 0.110),
        ],
        pf=0.90,
        pb=1.02,
    )
    with L.mat_slot(body, "matte"):
        chest_hi = core.ring_front_set(18, 2)
        chest_mid = core.ring_front_set(18, 4)
        body.loft(
            [torso.ring(z, 18) for z in torso.z],
            lambda k, i: (
                "aero_stone_hi"
                if (k in (2, 3, 4) and i in chest_hi)
                else ("aero_stone" if (k in (2, 3, 4) and i in chest_mid) else "aero_stone")
            ),
            closed=True,
            cap_start="aero_stone_dk",
            cap_end="aero_stone",
        )
        # Sculpted keeled pterosaur sternum prow & dorsal spine fins
        L.curved_blade(
            body,
            (0.0, -0.158, 0.40),
            (0.0, -0.214, 0.51),
            (0.0, -0.198, 0.61),
            0.064,
            0.048,
            0.026,
            "aero_stone_hi",
            "aero_stone_dk",
            up_hint=Vector((0.0, -1.0, 0.15)),
        )
        for bz, by, br in ((0.58, 0.052, 0.056), (0.48, 0.108, 0.052), (0.37, 0.145, 0.046), (0.28, 0.165, 0.038)):
            L.curved_blade(
                body,
                (0.0, by - 0.015, bz),
                (0.0, by + 0.054, bz + 0.038),
                (0.0, by + 0.102, bz + 0.066),
                br,
                br * 0.72,
                0.026,
                "aero_stone_hi",
                "aero_stone_dk",
                up_hint=Vector((0.0, 0.42, 0.91)),
            )
        # Muscular reptilian neck bridging smoothly into skull
        L.catmull_tube(
            body,
            [
                (0.0, -0.122, top_z - 0.01),
                (0.0, -0.158, 0.705),
                (0.0, -0.180, 0.750),
            ],
            [(0.114, 0.108), (0.100, 0.096), (0.094, 0.090)],
            segs=12,
            samples=2,
            pal_fn="aero_stone",
            cap_start="aero_stone",
            cap_end="aero_stone",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )

    # Massive sweeping leathery deep-purple bat-dragon wings (100% framed in front view) with PROUD 8-sided lilac spars
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.162 * side, -0.032, 0.575))
        body.sphere(sh, 0.082, 0.080, 0.080, "aero_stone_dk", segs=10, rings=6)

        body.tag = tag
        el = Vector((0.405 * side, 0.035, 0.735))
        wr = Vector((0.645 * side, -0.045, 1.055))
        tp = Vector((1.105 * side, 0.175, 1.245))

        f1 = Vector((0.975 * side, 0.175, 0.745))
        f2 = Vector((0.775 * side, 0.155, 0.565))
        f3 = Vector((0.525 * side, 0.120, 0.585))
        fl = Vector((0.155 * side, 0.055, 0.350))

        with L.mat_slot(body, "matte"):
            half_thick = 0.0075

            def _finger_ray(f_tip: Vector, n_steps: int = 5) -> list[Vector]:
                mid_camber = Vector((0.0, -0.014, 0.022))
                out = []
                for step in range(n_steps):
                    s = step / (n_steps - 1)
                    p = wr.lerp(f_tip, s) + mid_camber * math.sin(s * math.pi)
                    out.append(p)
                return out

            ray_f3 = _finger_ray(f3, 5)
            ray_f2 = _finger_ray(f2, 5)
            ray_f1 = _finger_ray(f1, 5)

            s_fl_f3 = fl.lerp(f3, 0.50) + Vector((0.0, 0.012, 0.065))
            s_f3_f2 = f3.lerp(f2, 0.50) + Vector((0.0, 0.010, 0.125))
            s_f2_f1 = f2.lerp(f1, 0.50) + Vector((-0.02 * side, 0.010, 0.145))
            s_f1_tp = f1.lerp(tp, 0.52) + Vector((-0.03 * side, 0.010, 0.125))
            tp_trail = wr.lerp(tp, 0.94) + Vector((0.0, 0.022, -0.055))

            def _add_bay_shell(lead_list: list[Vector], trail_list: list[Vector], n_ch: int = 5, camber: float = 0.030, pal_off: int = 0):
                n_s = len(lead_list)
                out_r, in_r = [], []
                for k in range(n_s):
                    lp = lead_list[k]
                    tp_p = trail_list[k]
                    u_k = k / max(1, n_s - 1)
                    span_env = math.sin(u_k * math.pi) * 0.75 + 0.25
                    chord_dir = tp_p - lp
                    if chord_dir.length < 1e-5:
                        chord_dir = Vector((0.0, 0.0, -1.0))
                    else:
                        chord_dir.normalize()
                    k0 = max(0, k - 1)
                    k1 = min(n_s - 1, k + 1)
                    span_dir = lead_list[k1] - lead_list[k0]
                    if span_dir.length < 1e-5:
                        span_dir = trail_list[k1] - trail_list[k0]
                    if span_dir.length < 1e-5:
                        span_dir = Vector((side, 0.0, 0.0))
                    else:
                        span_dir.normalize()
                    nrm = span_dir.cross(chord_dir)
                    if nrm.length < 1e-5:
                        nrm = Vector((0.0, -1.0, 0.0))
                    else:
                        nrm.normalize()
                    if nrm.y > 0.0:
                        nrm = -nrm
                    o_row, i_row = [], []
                    for c_i in range(n_ch):
                        v_f = c_i / (n_ch - 1)
                        end_fade = math.sin(u_k * math.pi)
                        p_s = lp.lerp(tp_p, v_f) + Vector((0.0, -0.012 * end_fade * math.sin(v_f * math.pi), camber * span_env * end_fade * math.sin(v_f * math.pi)))
                        o_row.append(p_s + nrm * half_thick)
                        i_row.append(p_s - nrm * half_thick)
                    out_r.append(o_row)
                    in_r.append(i_row)
                body.shell(
                    out_r,
                    in_r,
                    lambda k, _i: "aero_wing_hi" if (k + pal_off) % 2 == 0 else "aero_wing",
                    "aero_wing_dk",
                    pal_rim="aero_wing_dk",
                )

            def _add_fan_bay(apex: Vector, ray_a: list[Vector], ray_b: list[Vector], trail_mid: Vector, pal_off: int = 0):
                n_s = 5
                n_c = len(ray_a)
                t_a = ray_a[-1]
                t_b = ray_b[-1]
                trail_pts = [
                    t_a,
                    t_a.lerp(trail_mid, 0.55) + Vector((0.0, 0.004, 0.024)),
                    trail_mid,
                    t_b.lerp(trail_mid, 0.55) + Vector((0.0, 0.004, 0.024)),
                    t_b,
                ]
                out_r, in_r = [], []
                for k in range(n_s):
                    u_k = k / (n_s - 1)
                    end_fade = math.sin(u_k * math.pi)
                    tp_p = trail_pts[k]
                    span_dir = (t_b - t_a).normalized()
                    chord_dir = (tp_p - apex).normalized()
                    nrm = span_dir.cross(chord_dir)
                    if nrm.length < 1e-5:
                        nrm = Vector((0.0, -1.0, 0.0))
                    else:
                        nrm.normalize()
                    if nrm.y > 0.0:
                        nrm = -nrm
                    o_row, i_row = [], []
                    for c_i in range(n_c):
                        v_f = c_i / (n_c - 1)
                        p_lin = ray_a[c_i].lerp(ray_b[c_i], u_k)
                        p_edge = apex.lerp(tp_p, v_f)
                        p_s = p_lin.lerp(p_edge, v_f * end_fade) + Vector((0.0, -0.012 * end_fade * math.sin(v_f * math.pi), 0.024 * end_fade * math.sin(v_f * math.pi)))
                        o_row.append(p_s + nrm * half_thick)
                        i_row.append(p_s - nrm * half_thick)
                    out_r.append(o_row)
                    in_r.append(i_row)
                body.shell(
                    out_r,
                    in_r,
                    lambda k, _i: "aero_wing_hi" if (k + pal_off) % 2 == 0 else "aero_wing",
                    "aero_wing_dk",
                    pal_rim="aero_wing_dk",
                )

            bay0_lead = [sh, sh.lerp(el, 0.52), el, el.lerp(wr, 0.52), wr]
            bay0_trail = [fl, fl.lerp(s_fl_f3, 0.55), s_fl_f3, s_fl_f3.lerp(f3, 0.55), f3]
            _add_bay_shell(bay0_lead, bay0_trail, n_ch=5, camber=0.028, pal_off=0)

            _add_fan_bay(wr, ray_f3, ray_f2, s_f3_f2, pal_off=1)
            _add_fan_bay(wr, ray_f2, ray_f1, s_f2_f1, pal_off=0)

            bay3_lead = [wr, wr.lerp(tp, 0.25), wr.lerp(tp, 0.52), wr.lerp(tp, 0.78), tp]
            bay3_trail = [f1, f1.lerp(s_f1_tp, 0.55), s_f1_tp, s_f1_tp.lerp(tp_trail, 0.55), tp_trail]
            _add_bay_shell(bay3_lead, bay3_trail, n_ch=5, camber=0.032, pal_off=1)

            # PROUD 8-sided closed leading-edge lilac wing-bone spar (inscribed >= 0.0175m > 0.0075m membrane!)
            lead_ctrl = [
                sh,
                sh.lerp(el, 0.52),
                el,
                el.lerp(wr, 0.52),
                wr,
                wr.lerp(tp, 0.25),
                wr.lerp(tp, 0.52),
                wr.lerp(tp, 0.78),
                tp,
            ]
            lead_spar_rads = []
            for k, lp in enumerate(lead_ctrl):
                u = k / (len(lead_ctrl) - 1)
                r_maj = max(0.020, 0.056 * (1.0 - 0.58 * (u ** 1.05)))
                r_min = max(0.019, r_maj * 0.94)
                lead_spar_rads.append((lp, r_maj, r_min))
            body.limb(
                lead_spar_rads,
                "aero_stone_hi",
                segs=8,
                cap_start="aero_stone_dk",
                cap_end="aero_stone",
                smooth_path=False,
            )

            body.sphere(el, 0.048, 0.046, 0.046, "aero_stone_hi", segs=8, rings=5)
            body.sphere(wr, 0.052, 0.050, 0.052, "aero_stone_dk", segs=8, rings=5)

            # PROUD 8-sided closed finger spars along exact ray curves
            for ray in (ray_f3, ray_f2, ray_f1):
                spar_pts = []
                for step, p_s in enumerate(ray):
                    s = step / (len(ray) - 1)
                    r_f = 0.029 * (1.0 - s) + 0.0185 * s
                    spar_pts.append((p_s, r_f, r_f * 0.95))
                body.limb(
                    spar_pts,
                    "aero_stone",
                    segs=8,
                    cap_start="aero_stone_dk",
                    cap_end="aero_stone_dk",
                    smooth_path=False,
                )

            # Sharp hooked wing-thumb claw & sleek gripping wing digits at wrist
            for fx_o, fy_o, fz_o, r_ph, hook_x in (
                (-0.048 * side, -0.095, 0.118, 0.022, -0.075 * side),
                (0.010 * side, -0.075, 0.105, 0.019, 0.020 * side),
                (0.068 * side, -0.045, 0.082, 0.017, 0.085 * side),
            ):
                p_knuck = wr + Vector((fx_o * 0.25, fy_o * 0.25, 0.018))
                p_joint = wr + Vector((fx_o * 0.72, fy_o * 0.78, fz_o * 0.75))
                p_tip = wr + Vector((hook_x, fy_o * 1.32, fz_o * 0.90))
                body.limb(
                    [(p_knuck, r_ph, r_ph), (p_joint, r_ph * 0.76, r_ph * 0.76)],
                    "aero_stone_hi",
                    segs=6,
                    cap_start="aero_stone_dk",
                    cap_end="aero_stone",
                    smooth_path=False,
                )
                with L.mat_slot(body, "gloss"):
                    body.limb(
                        [(p_joint, r_ph * 0.72, r_ph * 0.72), (p_tip, 0.002, 0.002)],
                        "aero_claw",
                        segs=6,
                        cap_start="aero_claw",
                        cap_end="aero_claw",
                        smooth_path=False,
                    )

    # Fierce crouched raptorial hind legs & 3-taloned clawed feet grounded cleanly at z=0
    with L.mat_slot(body, "matte"):
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = "body"
            body.sphere((0.122 * side, 0.02, hip_z + 0.01), 0.098, 0.106, 0.100, "aero_stone", segs=10, rings=6)
            body.tag = tag
            p_hip = Vector((0.132 * side, 0.020, hip_z + 0.01))
            p_knee = Vector((0.162 * side, -0.072, 0.172))
            p_ank = Vector((0.150 * side, 0.024, 0.058))
            p_pad = Vector((0.150 * side, -0.032, 0.028))
            L.catmull_tube(
                body,
                [p_hip, p_knee, p_ank],
                [(0.090, 0.094), (0.058, 0.064), (0.042, 0.044)],
                segs=8,
                samples=2,
                pal_fn=lambda k, _i: "aero_stone_dk" if k >= 3 else "aero_stone",
                cap_start="aero_stone",
                cap_end="aero_stone_dk",
            )
            body.sphere(p_knee, 0.058, 0.064, 0.058, "aero_stone_hi", segs=8, rings=4)
            body.sphere(p_pad, 0.066, 0.076, 0.030, "aero_stone_dk", segs=8, rings=4)
            with L.mat_slot(body, "gloss"):
                for dx_c, dy_c, dz_c in ((-0.040 * side, -0.114, 0.008), (0.0 * side, -0.135, 0.006), (0.042 * side, -0.110, 0.008)):
                    c0 = p_pad + Vector((dx_c * 0.45, -0.035, -0.004))
                    c1 = p_pad + Vector((dx_c * 0.85, dy_c * 0.72, -0.008))
                    c2 = Vector((p_pad.x + dx_c, p_pad.y + dy_c, dz_c))
                    L.catmull_tube(
                        body,
                        [c0, c1, c2],
                        [(0.019, 0.017), (0.013, 0.012), (0.002, 0.002)],
                        segs=6,
                        samples=2,
                        pal_fn="aero_claw",
                        cap_start="aero_stone_dk",
                        cap_end="aero_claw",
                    )
                body.cone(
                    p_pad + Vector((0.0, 0.048, -0.004)),
                    Vector((p_pad.x, p_pad.y + 0.120, 0.006)),
                    0.016,
                    "aero_claw",
                    segs=6,
                    r_tip=0.002,
                )

        # Long sweeping whip-tail tipped with a bold barbed arrow-spear clearly visible in 3/4 & side views (parented to Body)
        body.tag = "tail"
        t_pts = [
            (0.0, 0.11, 0.27),
            (0.0, 0.32, 0.15),
            (0.0, 0.54, 0.14),
            (0.0, 0.74, 0.19),
            (0.0, 0.90, 0.25),
        ]
        L.catmull_tube(
            body,
            t_pts,
            [(0.078, 0.074), (0.052, 0.048), (0.036, 0.034), (0.026, 0.026), (0.020, 0.020)],
            segs=9,
            samples=3,
            pal_fn=lambda k, _i: "aero_stone_dk" if k >= 9 else "aero_stone",
            cap_start="aero_stone",
            cap_end="aero_stone_dk",
        )
        # Bold wide 3D barbed arrow-spear (positioned cleanly below wing trailing edge in 3/4 view & inside side frame!)
        sp_base = Vector((0.0, 0.88, 0.24))
        sp_neck = Vector((0.0, 0.93, 0.27))
        sp_mid = Vector((0.0, 0.97, 0.29))
        sp_tip = Vector((0.0, 1.09, 0.37))
        sp_wing_l = Vector((0.165, 0.78, 0.20))
        sp_wing_r = Vector((-0.165, 0.78, 0.20))
        sp_top = Vector((0.0, 0.95, 0.33))
        sp_bot = Vector((0.0, 0.98, 0.24))
        v_base = body.vert(sp_base)
        v_neck = body.vert(sp_neck)
        v_mid = body.vert(sp_mid)
        v_tip = body.vert(sp_tip)
        v_wl = body.vert(sp_wing_l)
        v_wr = body.vert(sp_wing_r)
        v_top = body.vert(sp_top)
        v_bot = body.vert(sp_bot)
        # Upper beveled arrow-spear faces (outward-pointing winding)
        body.face((v_neck, v_wl, v_top), "aero_stone_hi")
        body.face((v_wl, v_tip, v_top), "aero_stone_hi")
        body.face((v_neck, v_top, v_wr), "aero_stone_hi")
        body.face((v_top, v_tip, v_wr), "aero_stone_hi")
        # Lower beveled arrow-spear faces
        body.face((v_neck, v_bot, v_wl), "aero_stone_dk")
        body.face((v_wl, v_bot, v_tip), "aero_stone_dk")
        body.face((v_neck, v_wr, v_bot), "aero_stone_dk")
        body.face((v_wr, v_tip, v_bot), "aero_stone_dk")
        # Rear barbed socket notch faces connecting cleanly back to whip-tail shaft
        body.face((v_base, v_wl, v_neck), "aero_stone_dk")
        body.face((v_base, v_neck, v_wr), "aero_stone_dk")
        body.face((v_base, v_wr, v_mid), "aero_stone_dk")
        body.face((v_base, v_mid, v_wl), "aero_stone_dk")
        body.cone(sp_base, sp_mid, 0.028, "aero_stone", segs=6, r_tip=0.016)

    bones = [
        ("Root", None, (0.0, 0.02, 0.14), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.11, top_z)),
        ("Head", "Body", (0.0, -0.11, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.11, 0.27), (0.0, 0.92, 0.23)),
        ("Arm.L", "Body", (0.162, -0.032, 0.575), (0.98, 0.16, 1.12)),
        ("Arm.R", "Body", (-0.162, -0.032, 0.575), (-0.98, 0.16, 1.12)),
        ("Leg.L", "Root", (0.132, 0.02, hip_z), (0.150, -0.032, 0.02)),
        ("Leg.R", "Root", (-0.132, 0.02, hip_z), (-0.150, -0.032, 0.02)),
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
    """Breathtaking LEGENDARY Gen-1 Articuno glacial phoenix matching & surpassing v45 galejoe:
    sweeping 3-pointed crystalline ice-blue diamond head crest deeply seated in skull,
    sleek 2-part hooked grey raptor beak cleanly below Joe's chin, lush snowy-white frosted
    multi-tiered chest plumage, grand sweeping multi-tiered cerulean-and-frost-blue shingled
    wings (proud 8-sided wing spars over slim 0.0075m covert membranes — zero clipping!),
    feathered cerulean thighs with slender grey talons, and a MAGNIFICENT long flowing
    undulating crystalline ice-blue ribbon tail sweeping visibly outward to shine heroically
    in BOTH front AND 3/4 views!
    """
    head_c = (0.0, -0.12, 0.85)
    head_r = (0.156, 0.148, 0.132)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "art_crest": "#1d4fd8",
            "art_crest_hi": "#4b89fb",
            "art_frost": "#eef7ff",
            "art_frost_sh": "#c4e2fa",
            "art_ice": "#92d4fe",
            "art_cerulean": "#3b88d8",
            "art_beak": "#98a6b8",
            "art_beak_dk": "#475569",
            "art_claw": "#2c3545",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=16,
        sculpt_rings=9,
    )

    def _feathered_raptor_leg(side: int, tag: str, hip_x: float, hip_z: float):
        """Sculpted teardrop feathered thigh + slender grey avian shin & 3+1 raptor talons."""
        body.tag = "body"
        body.sphere((hip_x * side, 0.01, hip_z + 0.01), 0.074, 0.076, 0.070, "main", segs=10, rings=5)
        body.tag = tag
        with L.mat_slot(body, "matte"):
            thigh_pts = [
                Vector((hip_x * side, 0.010, hip_z + 0.020)),
                Vector((hip_x * 1.05 * side, 0.004, hip_z - 0.045)),
                Vector((hip_x * 1.08 * side, -0.004, hip_z - 0.105)),
                Vector((hip_x * 1.08 * side, -0.014, hip_z - 0.145)),
            ]
            thigh_r = ((0.082, 0.086), (0.088, 0.092), (0.064, 0.066), (0.038, 0.040))
            t_rings = [core.ellipse_ring(p.x, p.y, p.z, rx, ry, 12) for p, (rx, ry) in zip(thigh_pts, thigh_r)]
            body.loft(t_rings, lambda k, _i: "art_ice" if k >= 2 else "main", closed=True, cap_start="main", cap_end="art_ice")
        with L.mat_slot(body, "gloss"):
            body.limb(
                [
                    ((hip_x * 1.08 * side, -0.012, hip_z - 0.125), 0.038, 0.038),
                    ((hip_x * 1.08 * side, 0.012, 0.105), 0.030, 0.032),
                    ((hip_x * 1.08 * side, -0.014, 0.028), 0.032, 0.036),
                ],
                "art_beak_dk",
                segs=8,
                cap_start="art_ice",
                cap_end="art_beak_dk",
                smooth_path=True,
            )
            fx = hip_x * 1.08 * side
            body.sphere((fx, -0.016, 0.028), 0.036, 0.040, 0.026, "art_beak_dk", segs=8, rings=4)
            for ang in (-0.42, 0.0, 0.42):
                dx = math.sin(ang) * 0.074
                dy = -0.082 * math.cos(ang)
                mid_pt = (fx + dx * 0.58, -0.022 + dy * 0.58, 0.028)
                tip_pt = (fx + dx, -0.022 + dy, 0.014)
                body.limb(
                    [((fx, -0.022, 0.026), 0.018, 0.018), (mid_pt, 0.015, 0.015), (tip_pt, 0.010, 0.010)],
                    "art_beak",
                    segs=6,
                    cap_end="art_beak_dk",
                    smooth_path=False,
                )
                body.cone(tip_pt, (fx + dx * 1.38, -0.022 + dy * 1.42, 0.002), 0.011, "art_claw", segs=6)
            body.limb(
                [((fx, 0.004, 0.026), 0.016, 0.016), ((fx, 0.052, 0.016), 0.011, 0.011)],
                "art_beak_dk",
                segs=6,
                cap_end="art_beak_dk",
                smooth_path=False,
            )
            body.cone((fx, 0.050, 0.016), (fx, 0.088, 0.002), 0.012, "art_claw", segs=6)

    # 1. Sweeping 3-pointed crystalline ice-blue diamond head crest deeply seated inside skull
    body.tag = "head"
    hz = head_c[2] + head_r[2] * 0.64
    with L.mat_slot(body, "matte"):
        crest_root = Vector((0.0, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.52))
        body.sphere(crest_root, 0.078, 0.080, 0.064, "art_crest", segs=10, rings=5)

        def _crystal_diamond_plume(p_root: Vector, p_mid1: Vector, p_mid2: Vector, p_tip: Vector, w_max: float, th: float, pal_hi: str, pal_lo: str, up_h: Vector):
            pts = core.catmull([p_root, p_mid1, p_mid2, p_tip], samples=2)
            m = len(pts)
            rings = []
            prev_u = None
            for i, p in enumerate(pts):
                u = i / max(1, m - 1)
                tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
                if prev_u is None:
                    u_v, v_v = core.ortho_frame(tan, up_h)
                else:
                    u_v = (prev_u - tan * prev_u.dot(tan)).normalized()
                    v_v = tan.cross(u_v).normalized()
                prev_u = u_v
                # Crisp crystalline diamond profile: narrow root -> wide sharp angular diamond -> needle crystal tip
                if u < 0.58:
                    env_w = 0.34 + 0.82 * (u / 0.58)
                else:
                    env_w = 1.16 * max(0.05, 1.0 - ((u - 0.58) / 0.42) ** 1.15)
                hw = max(0.004, w_max * env_w * 0.5)
                ht = max(0.003, th * (1.0 - 0.65 * u) * 0.5)
                rings.append([
                    p + u_v * hw,
                    p + u_v * (hw * 0.25) + v_v * (ht * 0.90),
                    p + v_v * ht,
                    p - u_v * (hw * 0.25) + v_v * (ht * 0.90),
                    p - u_v * hw,
                    p - u_v * (hw * 0.25) - v_v * (ht * 0.72),
                    p - v_v * (ht * 0.82),
                    p + u_v * (hw * 0.25) - v_v * (ht * 0.72),
                ])
            vr = body.loft(rings, lambda k, idx: "art_ice" if k >= m - 3 else (pal_hi if idx <= 3 else pal_lo), cap_start=pal_lo)
            tan_end = (pts[-1] - pts[-2]).normalized()
            body.fan(vr[-1], p_tip + tan_end * 0.020, pal_hi)

        # Center tallest crystalline diamond crest plume
        _crystal_diamond_plume(
            crest_root + Vector((0.0, -0.015, 0.0)),
            Vector((0.0, head_c[1] + 0.04, hz + 0.16)),
            Vector((0.0, head_c[1] + 0.15, hz + 0.34)),
            Vector((0.0, head_c[1] + 0.28, hz + 0.48)),
            0.148,
            0.046,
            "art_crest_hi",
            "art_crest",
            Vector((0.0, -1.0, 0.28)),
        )
        # Flanking symmetric diamond crystal plumes
        for side in (1, -1):
            _crystal_diamond_plume(
                crest_root + Vector((0.024 * side, -0.005, -0.005)),
                Vector((0.080 * side, head_c[1] + 0.06, hz + 0.13)),
                Vector((0.145 * side, head_c[1] + 0.16, hz + 0.26)),
                Vector((0.195 * side, head_c[1] + 0.26, hz + 0.36)),
                0.128,
                0.040,
                "art_crest",
                "art_crest_hi",
                Vector((0.22 * side, -1.0, 0.28)),
            )

    # 2. Sleek 2-part hooked grey raptor beak cleanly below Joe's chin (modeled on galejoe craft)
    with L.mat_slot(body, "gloss"):
        hx, hy, hz_b = head_c
        rx_h, ry_h, rz_h = head_r
        upper_pts = [
            Vector((hx, hy - ry_h * 0.66, hz_b - rz_h * 0.56)),
            Vector((hx, hy - ry_h * 0.90 - 0.046, hz_b - rz_h * 0.58 - 0.004)),
            Vector((hx, hy - ry_h * 0.94 - 0.092, hz_b - rz_h * 0.60 - 0.018)),
            Vector((hx, hy - ry_h * 0.94 - 0.122, hz_b - rz_h * 0.62 - 0.048)),
        ]
        u_w = (0.048, 0.034, 0.018, 0.004)
        u_h = (0.024, 0.019, 0.012, 0.003)
        b_rings = []
        for i, (p, hw, hh) in enumerate(zip(upper_pts, u_w, u_h)):
            tan = upper_pts[min(i + 1, 3)] - upper_pts[max(i - 1, 0)]
            u_b, v_b = core.ortho_frame(tan, Vector((0, 0, 1)))
            if u_b.x < 0:
                u_b = -u_b
            b_rings.append([p + v_b * hh, p + u_b * hw - v_b * (hh * 0.25), p - v_b * (hh * 0.45), p - u_b * hw - v_b * (hh * 0.25)])
        vr_bk = body.loft(b_rings, lambda _k, idx: "art_beak" if idx in (0, 3) else "art_beak_dk", closed=True, cap_start="art_beak_dk")
        body.fan(vr_bk[-1], upper_pts[-1] + Vector((0.0, -0.008, -0.010)), "art_beak_dk")
        lower_pts = [
            Vector((hx, hy - ry_h * 0.68, hz_b - rz_h * 0.72)),
            Vector((hx, hy - ry_h * 0.90 - 0.040, hz_b - rz_h * 0.74)),
            Vector((hx, hy - ry_h * 0.92 - 0.078, hz_b - rz_h * 0.76)),
        ]
        l_rings = []
        for i, (p, hw, hh) in enumerate(zip(lower_pts, (0.032, 0.020, 0.007), (0.012, 0.009, 0.003))):
            tan = lower_pts[min(i + 1, 2)] - lower_pts[max(i - 1, 0)]
            u_b, v_b = core.ortho_frame(tan, Vector((0, 0, 1)))
            if u_b.x < 0:
                u_b = -u_b
            l_rings.append([p + v_b * (hh * 0.3), p + u_b * hw, p - v_b * hh, p - u_b * hw])
        body.loft(l_rings, "art_beak_dk", closed=True, cap_start="art_beak_dk", cap_end="art_beak_dk")

    # 3. Sleek cerulean-blue avian torso + lush multi-tiered snowy-white frosted chest plumage!
    body.tag = "body"
    hip_z, top_z = 0.30, 0.69
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.09, 0.132, 0.122, 0.142),
            (hip_z + 0.12, 0.02, 0.218, 0.200, 0.200),
            (hip_z + 0.27, -0.05, 0.212, 0.194, 0.190),
            (top_z, -0.09, 0.116, 0.106, 0.116),
        ],
        pf=0.90,
        pb=1.0,
    )
    segs_t = 20
    front_3 = core.ring_front_set(segs_t, 3)
    front_2 = core.ring_front_set(segs_t, 2)
    with L.mat_slot(body, "matte"):
        def _art_torso_pal(k, i):
            if k in (1, 2):
                return "art_frost" if i in front_3 else ("art_cerulean" if i in core.ring_back_set(segs_t, 3) else "main")
            return "art_frost" if i in front_2 else "main"

        body.loft([torso.ring(z, segs_t) for z in torso.z], _art_torso_pal, cap_start="main", cap_end="main")
        L.neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.106, 0.096, head_c, (1, 1, 1), "main", pal_front="art_frost", segs=12, head_r=head_r)

        # Lush snowy-white frosted chest plumage: sleek sculpted collar + 2 overlapping tiers of diamond frost plumes!
        body.sphere((0.0, -0.165, 0.630), 0.122, 0.072, 0.066, "art_frost", segs=12, rings=6)
        # Upper frost collar plumes (5 broad overlapping frosty feathers)
        for idx in range(5):
            ang = (idx - 2) * 0.28
            bx = math.sin(ang) * 0.112
            by = -math.cos(ang) * 0.148 - 0.055
            tx = math.sin(ang) * 0.158
            ty = -math.cos(ang) * 0.198 - 0.038
            L.curved_blade(
                body,
                Vector((bx, by, 0.648)),
                Vector(((bx + tx) * 0.5, (by + ty) * 0.5 - 0.012, 0.578)),
                Vector((tx, ty, 0.508 + abs(idx - 2) * 0.016)),
                0.088, 0.106, 0.018,
                "art_frost", "art_frost_sh",
                up_hint=Vector((math.sin(ang), -math.cos(ang), 0.22)).normalized(),
            )
        # Lower sleek snowy-white frosted breast plumes (7 cascading diamond feathers framing the chest cleanly)
        for idx in range(7):
            ang = (idx - 3) * 0.23
            bx = math.sin(ang) * 0.136
            by = -math.cos(ang) * 0.185 - 0.045
            tx = math.sin(ang) * 0.164
            ty = -math.cos(ang) * 0.215 - 0.012
            L.curved_blade(
                body,
                Vector((bx, by, 0.562)),
                Vector((bx * 0.45 + tx * 0.55, by * 0.45 + ty * 0.55 - 0.012, 0.462)),
                Vector((tx, ty, 0.352 + abs(idx - 3) * 0.020)),
                0.098, 0.114, 0.018,
                "art_frost" if idx in (2, 3, 4) else "art_frost_sh", "art_frost_sh",
                up_hint=Vector((math.sin(ang), -math.cos(ang), 0.18)).normalized(),
            )

    # 4. GRAND SWEEPING MULTI-TIERED CERULEAN & FROST-BLUE SHINGLED WINGS (8-sided spars + 0.0075m membranes, zero clip!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.168 * side, -0.02, 0.60), 0.088, 0.084, 0.080, "main", segs=10, rings=5)
        body.tag = tag
        s_w = Vector((0.168 * side, -0.02, 0.600))
        e_w = Vector((0.415 * side, 0.02, 0.790))
        w_w = Vector((0.720 * side, 0.08, 0.985))
        t_w = Vector((1.240 * side, 0.21, 1.210))
        with L.mat_slot(body, "matte"):
            body.sphere(s_w, 0.076, 0.072, 0.070, "main", segs=10, rings=5)
            # Proud 8-sided leading wing spar
            body.limb(
                [
                    (s_w + Vector((0, 0.005, -0.004)), 0.052, 0.044),
                    (e_w + Vector((0, 0.005, -0.004)), 0.044, 0.038),
                    (w_w + Vector((0, 0.005, -0.004)), 0.034, 0.028),
                    (t_w + Vector((0, 0.004, -0.002)), 0.015, 0.013),
                ],
                "art_cerulean",
                segs=8,
                cap_start="main",
                cap_end="art_ice",
                smooth_path=True,
            )
            # Slim 0.0075m cambered upper-wing covert membrane bridging spar cleanly
            c_out = [
                [s_w + Vector((0, -0.004, 0.010)), e_w + Vector((0, -0.004, 0.010)), w_w + Vector((0, -0.004, 0.010)), t_w + Vector((0, -0.002, 0.004))],
                [Vector((0.23 * side, 0.14, 0.48)), Vector((0.44 * side, 0.18, 0.62)), Vector((0.69 * side, 0.22, 0.78)), t_w + Vector((-0.03 * side, 0.04, -0.05))],
            ]
            c_in = [[p + Vector((0.0, 0.0075, -0.002)) for p in row] for row in c_out]
            body.shell(c_out, c_in, "main", "art_ice", pal_rim="art_cerulean")

            # Tier 3 (Rear shingle layer): 9 sweeping primary crystalline flight feathers
            for idx in range(9):
                u = idx / 8.0
                base_p = w_w.lerp(t_w, u * 0.92) + Vector((0.0, 0.034 + idx * 0.005, -0.014))
                ang_out = 0.22 + (1.0 - u) * 0.54
                f_len = 0.56 - abs(u - 0.35) * 0.14
                tip_p = base_p + Vector((math.cos(ang_out) * f_len * side, 0.16 + idx * 0.006, math.sin(ang_out) * f_len * 0.82 - u * 0.26))
                mid_p = base_p.lerp(tip_p, 0.52) + Vector((0.0, -0.012, 0.022))
                L.curved_blade(
                    body, base_p, mid_p, tip_p,
                    0.114, 0.128, 0.020,
                    "art_frost" if idx >= 6 else "art_ice", "art_ice",
                    up_hint=Vector((0.0, -1.0, 0.18)),
                )

            # Tier 2 (Middle shingle layer): 8 lush cerulean-to-frost secondary flight feathers
            for idx in range(8):
                u = idx / 7.0
                base_p = s_w.lerp(w_w, 0.10 + u * 0.88) + Vector((0.0, 0.022 + idx * 0.004, -0.032))
                tip_p = base_p + Vector((0.20 * side, 0.16 + idx * 0.005, -0.42 + u * 0.08))
                mid_p = base_p.lerp(tip_p, 0.52) + Vector((0.0, -0.010, 0.020))
                L.curved_blade(
                    body, base_p, mid_p, tip_p,
                    0.126, 0.142, 0.020,
                    "art_ice" if idx >= 5 else "main", "art_cerulean",
                    up_hint=Vector((0.0, -1.0, 0.18)),
                )

            # Tier 1 (Front shingle layer): 7 crisp scalloped sapphire-cerulean upper coverts
            for idx in range(7):
                u = idx / 6.0
                base_p = (s_w.lerp(w_w, u * 1.05) if u < 0.72 else w_w.lerp(t_w, (u - 0.72) / 0.28 * 0.42)) + Vector((0.0, 0.003 + idx * 0.003, -0.006))
                tip_p = base_p + Vector((0.12 * side, 0.095 + idx * 0.004, -0.22 + u * 0.05))
                mid_p = base_p.lerp(tip_p, 0.52) + Vector((0.0, -0.010, 0.018))
                L.curved_blade(
                    body, base_p, mid_p, tip_p,
                    0.118, 0.130, 0.020,
                    "art_crest_hi" if idx % 2 == 0 else "main", "art_cerulean",
                    up_hint=Vector((0.0, -1.0, 0.22)),
                )

    # 5. Feathered cerulean thighs & slender grey talons grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        _feathered_raptor_leg(side, tag, 0.114, hip_z)

    # 6. MAGNIFICENT LONG FLOWING UNDULATING CRYSTALLINE ICE-BLUE RIBBON TAIL
    # Sweeps gracefully downward & outward to the side below the wing so it shines heroically in BOTH front & 3/4 views without blocking the head!
    body.tag = "tail"
    tail_ctrl = [
        Vector((0.0, 0.14, 0.31)),
        Vector((0.18, 0.30, 0.18)),
        Vector((0.46, 0.42, 0.14)),
        Vector((0.66, 0.58, 0.24)),
        Vector((0.58, 0.80, 0.40)),
        Vector((0.24, 0.90, 0.46)),
        Vector((-0.14, 0.84, 0.38)),
        Vector((-0.34, 0.72, 0.28)),
        Vector((-0.26, 0.60, 0.22)),
    ]
    tail_rads = [
        Vector((0.088, 0.024, 0.0)),
        Vector((0.112, 0.022, 0.0)),
        Vector((0.122, 0.020, 0.0)),
        Vector((0.120, 0.018, 0.0)),
        Vector((0.112, 0.016, 0.0)),
        Vector((0.098, 0.015, 0.0)),
        Vector((0.078, 0.013, 0.0)),
        Vector((0.052, 0.011, 0.0)),
        Vector((0.016, 0.008, 0.0)),
    ]
    t_pts = core.catmull(tail_ctrl, samples=3)
    t_rv = core.catmull(tail_rads, samples=3)
    m_t = len(t_pts)
    t_rings = []
    for i_t, (p, rv) in enumerate(zip(t_pts, t_rv)):
        tan = (t_pts[min(i_t + 1, m_t - 1)] - t_pts[max(i_t - 1, 0)]).normalized()
        # Keep ribbon plane nearly horizontal/cambered so it reads gracefully without forming a vertical billboard wall
        u_v, v_v = core.ortho_frame(tan, Vector((0.0, 0.15, 1.0)))
        hw, ht = max(0.010, rv.x), max(0.006, rv.y)
        # Beveled crystalline diamond-ribbon cross section with crisp central spine ridge
        t_rings.append([
            p + u_v * hw,
            p + u_v * (hw * 0.34) + v_v * (ht * 0.72),
            p + v_v * ht,
            p - u_v * (hw * 0.34) + v_v * (ht * 0.72),
            p - u_v * hw,
            p - u_v * (hw * 0.34) - v_v * (ht * 0.72),
            p - v_v * ht,
            p + u_v * (hw * 0.34) - v_v * (ht * 0.72),
        ])
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, 0.14, 0.31), 0.088, 0.082, 0.070, "main", segs=10, rings=5)
        vr_t = body.loft(
            t_rings,
            lambda k, idx: "art_frost" if k >= m_t - 4 else ("art_ice" if (k >= m_t // 2 or idx in (0, 4)) else ("art_crest_hi" if idx in (2, 6) else "main")),
            cap_start="main",
        )
        t_end_tan = (t_pts[-1] - t_pts[-2]).normalized()
        body.fan(vr_t[-1], t_pts[-1] + t_end_tan * 0.052, "art_frost")

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.15, 0.31), (0.28, 0.76, 0.36)),
        ("Arm.L", "Body", (0.168, -0.02, 0.60), (0.94, 0.18, 0.96)),
        ("Arm.R", "Body", (-0.168, -0.02, 0.60), (-0.94, 0.18, 0.96)),
        ("Leg.L", "Root", (0.114, 0.0, hip_z), (0.123, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.114, 0.0, hip_z), (-0.123, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_zapdosjoe_ob(spec: dict):
    """Fierce crackling LEGENDARY Gen-1 Zapdos thunderbird:
    dramatic dual-tier spiky golden-and-jet-black razor-edged lightning wings (proud 8-sided
    wing spars + slim 0.0075m covert membranes, crisp L/R symmetric lightning-bolt wingtips,
    zero wing clipping!), swept spiky golden thunder-crest crown deeply seated in skull,
    long sharp needle-like golden beak cleanly below Joe's chin, tightly sculpted golden-black
    electric collar, jagged black-and-gold tail plumes, and feathered dark-taloned feet.
    """
    head_c = (0.0, -0.13, 0.85)
    head_r = (0.158, 0.150, 0.134)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "zap_gold": "#f7cb24",
            "zap_hi": "#ffeb68",
            "zap_shade": "#d8a212",
            "zap_black": "#171923",
            "zap_black_hi": "#2a2e3d",
            "zap_beak": "#df961c",
            "zap_beak_hi": "#f7ba3c",
            "zap_beak_dk": "#9b5c0c",
            "zap_claw": "#181a24",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="zap_gold",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=16,
        sculpt_rings=9,
    )

    def _bolt_feather(p_root: Vector, p_mid: Vector, p_tip: Vector, w_base: float, w_mid: float, thick: float, pal_top: str, pal_bot: str, up_h: Vector, zig_off: Vector | None = None):
        """Crisp faceted 8-sided razor-edged lightning-bolt feather blade."""
        pts_ctrl = [p_root, p_mid]
        if zig_off is not None:
            pts_ctrl.append(p_mid.lerp(p_tip, 0.55) + zig_off)
        pts_ctrl.append(p_tip)
        pts = core.catmull(pts_ctrl, samples=2)
        m = len(pts)
        rings = []
        prev_u = None
        for i, p in enumerate(pts):
            u = i / max(1, m - 1)
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            if prev_u is None:
                u_v, v_v = core.ortho_frame(tan, up_h)
            else:
                u_v = (prev_u - tan * prev_u.dot(tan)).normalized()
                v_v = tan.cross(u_v).normalized()
            prev_u = u_v
            if u < 0.45:
                w_cur = w_base * (1.0 - u * 0.18) + w_mid * (u * 0.45)
            else:
                w_cur = w_mid * max(0.05, 1.0 - ((u - 0.45) / 0.55) ** 1.32)
            t_cur = max(0.005, thick * (1.0 - 0.68 * u))
            hw, ht = w_cur * 0.5, t_cur * 0.5
            rings.append([
                p + u_v * hw,
                p + u_v * (hw * 0.35) + v_v * ht,
                p + v_v * (ht * 1.15),
                p - u_v * (hw * 0.35) + v_v * ht,
                p - u_v * hw,
                p - u_v * (hw * 0.35) - v_v * (ht * 0.85),
                p - v_v * ht,
                p + u_v * (hw * 0.35) - v_v * (ht * 0.85),
            ])
        vr = body.loft(rings, lambda _k, idx: pal_top if idx in (0, 1, 2, 3) else pal_bot, cap_start=pal_bot)
        tan_end = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], p_tip + tan_end * 0.022, pal_top)

    # 1. Swept spiky golden thunder-crest crown deeply seated in skull
    body.tag = "head"
    hz = head_c[2] + head_r[2] * 0.68
    with L.mat_slot(body, "matte"):
        crest_root = Vector((0.0, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.52))
        body.sphere(crest_root, 0.095, 0.092, 0.068, "zap_gold", segs=10, rings=5)
        # Front swept-back spiky thunder-crest blades (angled dynamically upward & backward like Gen-1 Zapdos!)
        for ang_deg, h_sp, y_back, w_sp, pal_sp in (
            (0, 0.44, 0.32, 0.088, "zap_hi"),
            (-22, 0.45, 0.34, 0.084, "zap_gold"),
            (22, 0.45, 0.34, 0.084, "zap_gold"),
            (-46, 0.38, 0.34, 0.076, "zap_hi"),
            (46, 0.38, 0.34, 0.076, "zap_hi"),
            (-68, 0.28, 0.30, 0.066, "zap_gold"),
            (68, 0.28, 0.30, 0.066, "zap_gold"),
        ):
            a = math.radians(ang_deg)
            p0 = Vector((math.sin(a) * 0.036, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.52))
            p2 = Vector((math.sin(a) * (0.08 + h_sp * 0.85), head_c[1] + y_back, hz + math.cos(a) * h_sp))
            p1 = p0.lerp(p2, 0.46) + Vector((0.0, -0.025, 0.045))
            _bolt_feather(p0, p1, p2, w_sp, w_sp * 0.90, 0.028, pal_sp, "zap_shade", Vector((0.0, -1.0, 0.30)))
        # Rear crown spike tier & swept-back temple lightning plumes
        for ang_deg, h_sp in ((-14, 0.38), (14, 0.38), (-38, 0.34), (38, 0.34)):
            a = math.radians(ang_deg)
            p0 = Vector((math.sin(a) * 0.032, head_c[1] + 0.05, head_c[2] + head_r[2] * 0.54))
            p2 = Vector((math.sin(a) * (0.07 + h_sp * 0.82), head_c[1] + 0.40, hz + math.cos(a) * h_sp * 0.82))
            p1 = p0.lerp(p2, 0.50) + Vector((0.0, 0.01, 0.04))
            _bolt_feather(p0, p1, p2, 0.070, 0.064, 0.024, "zap_hi", "zap_gold", Vector((0.0, -1.0, 0.35)))
        for side in (1, -1):
            c0 = Vector((0.095 * side, head_c[1] + 0.02, head_c[2] + 0.01))
            c2 = Vector((0.205 * side, head_c[1] + 0.24, head_c[2] + 0.08))
            _bolt_feather(c0, c0.lerp(c2, 0.5) + Vector((0.0, -0.01, 0.01)), c2, 0.054, 0.046, 0.020, "zap_hi", "zap_shade", Vector((0, -1, 0.2)))

    # 2. Long sharp needle-like golden beak cleanly below Joe's chin (2-part sculpted beak, zero face clip!)
    with L.mat_slot(body, "gloss"):
        hx, hy, hz_b = head_c
        rx_h, ry_h, rz_h = head_r
        upper_pts = [
            Vector((hx, hy - ry_h * 0.66, hz_b - rz_h * 0.58)),
            Vector((hx, hy - ry_h * 0.90 - 0.110, hz_b - rz_h * 0.62 - 0.008)),
            Vector((hx, hy - ry_h * 0.94 - 0.220, hz_b - rz_h * 0.66 - 0.018)),
            Vector((hx, hy - ry_h * 0.96 - 0.315, hz_b - rz_h * 0.70 - 0.032)),
        ]
        b_rings = []
        for p, hw, hh in zip(upper_pts, (0.042, 0.028, 0.014, 0.004), (0.022, 0.015, 0.009, 0.003)):
            b_rings.append([
                p + Vector((0.0, 0.0, hh)),
                p + Vector((hw, 0.0, -hh * 0.25)),
                p + Vector((0.0, 0.0, -hh * 0.50)),
                p + Vector((-hw, 0.0, -hh * 0.25)),
            ])
        vr_bk = body.loft(b_rings, lambda _k, idx: "zap_beak_hi" if idx in (0, 3) else "zap_beak", closed=True, cap_start="zap_beak_dk")
        body.fan(vr_bk[-1], upper_pts[-1] + Vector((0.0, -0.016, -0.003)), "zap_beak_hi")
        lower_pts = [
            Vector((hx, hy - ry_h * 0.68, hz_b - rz_h * 0.74)),
            Vector((hx, hy - ry_h * 0.90 - 0.090, hz_b - rz_h * 0.76 - 0.004)),
            Vector((hx, hy - ry_h * 0.92 - 0.195, hz_b - rz_h * 0.78 - 0.010)),
        ]
        l_rings = []
        for p, hw, hh in zip(lower_pts, (0.028, 0.016, 0.005), (0.010, 0.007, 0.003)):
            l_rings.append([
                p + Vector((0.0, 0.0, hh * 0.3)),
                p + Vector((hw, 0.0, 0.0)),
                p + Vector((0.0, 0.0, -hh)),
                p + Vector((-hw, 0.0, 0.0)),
            ])
        body.loft(l_rings, "zap_beak_dk", closed=True, cap_start="zap_beak_dk", cap_end="zap_beak_dk")

    # 3. Muscular faceted golden thunderbird torso + crisp layered golden & jet-black electric ruff
    body.tag = "body"
    hip_z, top_z = 0.30, 0.70
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.09, 0.160, 0.150, 0.172),
            (hip_z + 0.13, 0.02, 0.242, 0.220, 0.220),
            (hip_z + 0.29, -0.05, 0.224, 0.204, 0.204),
            (top_z, -0.10, 0.126, 0.116, 0.122),
        ],
        pf=0.92,
        pb=1.0,
    )
    with L.mat_slot(body, "matte"):
        body.loft([torso.ring(z, 20) for z in torso.z], "zap_gold", cap_start="zap_gold", cap_end="zap_gold")
        L.neck_bridge(body, (0.0, -0.09, top_z - 0.02), 0.112, 0.102, head_c, (1, 1, 1), "zap_gold", segs=12, head_r=head_r)

        # Lower jet-black under-ruff electric spikes tightly hugging chest & shoulders (V-tapered sternum!)
        for i in range(10):
            ang = -math.pi / 2 + math.pi / 10 + 2.0 * math.pi * i / 10
            ca, sa = math.cos(ang), math.sin(ang)
            front_b = max(0.0, -sa)
            r_in = 0.255 + 0.025 * front_b
            p0 = Vector((ca * 0.11, -0.08 + sa * 0.10, 0.59))
            p2 = Vector((ca * r_in, -0.10 + sa * (r_in * 0.80), 0.44 - 0.07 * front_b))
            p1 = p0.lerp(p2, 0.5) + Vector((0.0, -0.014, 0.012))
            _bolt_feather(p0, p1, p2, 0.078, 0.068, 0.022, "zap_black_hi", "zap_black", Vector((0, 0, 1)))

        # Upper bold 12-point jagged golden sunburst electric collar ruff (tight chest-hugging V-taper!)
        for i in range(12):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 12
            ca, sa = math.cos(ang), math.sin(ang)
            is_long = (i % 2 == 0)
            front_b = max(0.0, -sa)
            r_out = (0.285 if is_long else 0.240) + 0.025 * front_b
            p0 = Vector((ca * 0.11, -0.08 + sa * 0.10, 0.65))
            p2 = Vector((ca * r_out, -0.10 + sa * (r_out * 0.78), (0.50 if is_long else 0.47) - 0.07 * front_b))
            p1 = p0.lerp(p2, 0.5) + Vector((0.0, -0.018, 0.018))
            _bolt_feather(
                p0, p1, p2,
                0.088 if is_long else 0.074,
                0.080 if is_long else 0.066,
                0.022,
                "zap_hi" if is_long else "zap_gold",
                "zap_shade",
                Vector((0.0, 0.0, 1.0)),
            )

    # 4. DRAMATIC DUAL-TIER SPIKY GOLDEN-AND-JET-BLACK RAZOR-EDGED LIGHTNING WINGS
    # (proud 8-sided spars + slim 0.0075m covert membranes, strict L/R symmetry, zero wing clipping!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.18 * side, -0.01, 0.61), 0.090, 0.086, 0.082, "zap_gold", segs=10, rings=5)
        body.tag = tag
        sh = Vector((0.18 * side, -0.01, 0.61))
        el = Vector((0.48 * side, 0.03, 0.79))
        wr = Vector((0.86 * side, 0.09, 0.96))
        tp = Vector((1.28 * side, 0.18, 1.13))
        with L.mat_slot(body, "matte"):
            body.sphere(sh, 0.076, 0.072, 0.070, "zap_gold", segs=10, rings=5)
            # Proud 8-sided leading wing spar
            body.limb(
                [
                    (sh + Vector((0, 0.005, -0.004)), 0.056, 0.048),
                    (el + Vector((0, 0.005, -0.004)), 0.046, 0.040),
                    (wr + Vector((0, 0.005, -0.004)), 0.036, 0.030),
                    (tp + Vector((0, 0.004, -0.002)), 0.016, 0.014),
                ],
                "zap_gold",
                segs=8,
                cap_start="zap_gold",
                cap_end="zap_hi",
                smooth_path=True,
            )
            # Slim 0.0075m cambered golden covert wing membrane bridging spar cleanly
            c_out = [
                [sh + Vector((0, -0.004, 0.010)), el + Vector((0, -0.004, 0.010)), wr + Vector((0, -0.004, 0.010)), tp + Vector((0, -0.002, 0.004))],
                [Vector((0.25 * side, 0.11, 0.48)), Vector((0.48 * side, 0.14, 0.62)), Vector((0.76 * side, 0.17, 0.78)), tp + Vector((-0.03 * side, 0.04, -0.05))],
            ]
            c_in = [[p + Vector((0.0, 0.0075, -0.002)) for p in row] for row in c_out]
            body.shell(c_out, c_in, "zap_hi", "zap_shade", pal_rim="zap_gold")

            spar = core.catmull([sh, el, wr, tp], samples=5)

            # Tier 1 (Lower/Rear JET-BLACK jagged electric-bolt flight blades — sharp swept lightning tips!)
            black_bolts = (
                (0.10, 0.24, 0.14, -0.44, 0.185),
                (0.21, 0.34, 0.17, -0.40, 0.195),
                (0.32, 0.43, 0.19, -0.34, 0.200),
                (0.43, 0.51, 0.21, -0.24, 0.202),
                (0.54, 0.58, 0.21, -0.13, 0.198),
                (0.65, 0.63, 0.21, -0.01, 0.192),
                (0.76, 0.64, 0.19, 0.10, 0.180),
                (0.87, 0.60, 0.17, 0.20, 0.162),
                (0.96, 0.52, 0.14, 0.28, 0.138),
            )
            for t_u, dx_f, dy_f, dz_f, w_b in black_bolts:
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, 0.022, -0.016))
                tip = b + Vector((dx_f * side, dy_f, dz_f))
                mid = b.lerp(tip, 0.48) + Vector((0.0, 0.020, -0.018))
                _bolt_feather(b, mid, tip, w_b, w_b * 0.92, 0.026, "zap_black_hi", "zap_black", Vector((0.0, -1.0, 0.25)), zig_off=Vector((0.022 * side, 0.0, -0.024)))

            # Tier 2 (Main BRIGHT GOLDEN-YELLOW jagged lightning wing blades layered cleanly in front!)
            gold_bolts = (
                (0.08, 0.20, 0.09, -0.34, 0.178, "zap_gold"),
                (0.19, 0.28, 0.12, -0.28, 0.186, "zap_hi"),
                (0.30, 0.36, 0.14, -0.22, 0.192, "zap_gold"),
                (0.41, 0.44, 0.15, -0.14, 0.194, "zap_hi"),
                (0.52, 0.51, 0.15, -0.03, 0.190, "zap_gold"),
                (0.63, 0.56, 0.15, 0.08, 0.184, "zap_hi"),
                (0.74, 0.57, 0.14, 0.18, 0.172, "zap_gold"),
                (0.85, 0.52, 0.12, 0.25, 0.154, "zap_hi"),
                (0.95, 0.45, 0.09, 0.31, 0.132, "zap_gold"),
            )
            for t_u, dx_f, dy_f, dz_f, w_b, pal_w in gold_bolts:
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, -0.004, 0.004))
                tip = b + Vector((dx_f * side, dy_f, dz_f))
                mid = b.lerp(tip, 0.48) + Vector((0.0, -0.016, 0.014))
                _bolt_feather(b, mid, tip, w_b, w_b * 0.92, 0.026, pal_w, "zap_shade", Vector((0.0, -1.0, 0.25)), zig_off=Vector((0.020 * side, 0.0, -0.018)))

            # Tier 3 (Upper leading-edge jagged shoulder & covert lightning spikes!)
            covert_bolts = (
                (0.14, 0.15, 0.06, -0.07, 0.118, "zap_hi"),
                (0.28, 0.20, 0.08, -0.02, 0.124, "zap_gold"),
                (0.42, 0.24, 0.09, 0.04, 0.128, "zap_hi"),
                (0.56, 0.25, 0.09, 0.10, 0.124, "zap_gold"),
                (0.70, 0.24, 0.08, 0.16, 0.116, "zap_hi"),
                (0.84, 0.21, 0.07, 0.21, 0.104, "zap_gold"),
            )
            for t_u, dx_f, dy_f, dz_f, w_b, pal_c in covert_bolts:
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, -0.014, 0.016))
                tip = b + Vector((dx_f * side, dy_f, dz_f))
                mid = b.lerp(tip, 0.50) + Vector((0.0, -0.012, 0.020))
                _bolt_feather(b, mid, tip, w_b, w_b * 0.88, 0.024, pal_c, "zap_gold", Vector((0.0, -0.90, 0.44)))

            # Swept-outward diagonal jagged upper-wing elbow & wrist lightning spurs
            for t_u, dx_s, dy_s, dz_s in ((0.32, 0.22, -0.04, 0.18), (0.64, 0.26, -0.02, 0.20)):
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx]
                tip = b + Vector((dx_s * side, dy_s, dz_s))
                mid = b.lerp(tip, 0.50) + Vector((0.02 * side, -0.02, 0.02))
                _bolt_feather(b, mid, tip, 0.096, 0.084, 0.024, "zap_hi", "zap_gold", Vector((0.0, -1.0, 0.2)))

    # 5. Sculpted feathered golden thighs, sturdy amber shins & fierce dark-taloned gripping feet at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.128 * side, 0.0, hip_z + 0.01), 0.094, 0.094, 0.088, "zap_gold", segs=10, rings=5)
        body.tag = tag
        with L.mat_slot(body, "matte"):
            thigh_pts = [
                Vector((0.130 * side, 0.006, hip_z + 0.02)),
                Vector((0.136 * side, 0.000, hip_z - 0.048)),
                Vector((0.138 * side, -0.008, hip_z - 0.112)),
                Vector((0.138 * side, -0.016, hip_z - 0.152)),
            ]
            thigh_r = ((0.094, 0.098), (0.100, 0.104), (0.072, 0.074), (0.044, 0.046))
            t_rings = [core.ellipse_ring(p.x, p.y, p.z, rx, ry, 12) for p, (rx, ry) in zip(thigh_pts, thigh_r)]
            body.loft(t_rings, lambda k, _i: "zap_shade" if k >= 2 else "zap_gold", closed=True, cap_start="zap_gold", cap_end="zap_shade")
        with L.mat_slot(body, "gloss"):
            fx = 0.138 * side
            body.limb(
                [
                    ((fx, -0.014, hip_z - 0.130), 0.044, 0.044),
                    ((fx, 0.012, 0.105), 0.036, 0.038),
                    ((fx, -0.016, 0.030), 0.038, 0.042),
                ],
                "zap_beak",
                segs=8,
                cap_start="zap_shade",
                cap_end="zap_beak_dk",
                smooth_path=True,
            )
            body.sphere((fx, -0.018, 0.030), 0.040, 0.044, 0.028, "zap_beak", segs=8, rings=4)
            for ang in (-0.42, 0.0, 0.42):
                dx = math.sin(ang) * 0.082
                dy = -0.092 * math.cos(ang)
                mid_pt = (fx + dx * 0.58, -0.024 + dy * 0.58, 0.030)
                tip_pt = (fx + dx, -0.024 + dy, 0.016)
                body.limb(
                    [((fx, -0.024, 0.028), 0.020, 0.020), (mid_pt, 0.016, 0.016), (tip_pt, 0.011, 0.011)],
                    "zap_beak_hi",
                    segs=6,
                    cap_end="zap_beak_dk",
                    smooth_path=False,
                )
                body.cone(tip_pt, (fx + dx * 1.40, -0.024 + dy * 1.44, 0.002), 0.013, "zap_claw", segs=6)
            body.limb(
                [((fx, 0.004, 0.028), 0.018, 0.018), ((fx, 0.056, 0.018), 0.012, 0.012)],
                "zap_beak_dk",
                segs=6,
                cap_end="zap_beak_dk",
                smooth_path=False,
            )
            body.cone((fx, 0.054, 0.018), (fx, 0.094, 0.002), 0.014, "zap_claw", segs=6)

    # 6. Spiked dual-layered golden & jet-black lightning tail fan!
    body.tag = "tail"
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, 0.16, 0.33), 0.084, 0.076, 0.070, "zap_gold", segs=8, rings=4)
        for ang_deg, len_t, z_off, w_t in (
            (-44, 0.52, 0.02, 0.130),
            (-22, 0.62, -0.02, 0.140),
            (0, 0.66, -0.03, 0.144),
            (22, 0.62, -0.02, 0.140),
            (44, 0.52, 0.02, 0.130),
        ):
            a = math.radians(ang_deg)
            p0 = Vector((math.sin(a) * 0.05, 0.16, 0.32))
            p2 = Vector((math.sin(a) * 0.38, 0.16 + math.cos(a) * len_t, 0.36 + z_off))
            p1 = p0.lerp(p2, 0.5)
            _bolt_feather(p0, p1, p2, w_t, w_t * 0.90, 0.026, "zap_black_hi", "zap_black", Vector((0.0, 0.3, 0.95)))
        for ang_deg, len_t, z_off, w_t, pal_t in (
            (-32, 0.54, 0.10, 0.130, "zap_gold"),
            (-12, 0.62, 0.14, 0.138, "zap_hi"),
            (12, 0.62, 0.14, 0.138, "zap_hi"),
            (32, 0.54, 0.10, 0.130, "zap_gold"),
        ):
            a = math.radians(ang_deg)
            p0 = Vector((math.sin(a) * 0.04, 0.16, 0.34))
            p2 = Vector((math.sin(a) * 0.32, 0.16 + math.cos(a) * len_t, 0.40 + z_off))
            p1 = p0.lerp(p2, 0.5) + Vector((0.0, 0.0, 0.025))
            _bolt_feather(p0, p1, p2, w_t, w_t * 0.90, 0.026, pal_t, "zap_shade", Vector((0.0, 0.3, 0.95)))

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.10, top_z)),
        ("Head", "Body", (0.0, -0.10, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.33), (0.0, 0.66, 0.42)),
        ("Arm.L", "Body", (0.18, -0.01, 0.61), (1.02, 0.14, 0.95)),
        ("Arm.R", "Body", (-0.18, -0.01, 0.61), (-1.02, 0.14, 0.95)),
        ("Leg.L", "Root", (0.130, 0.0, hip_z), (0.138, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.130, 0.0, hip_z), (-0.138, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_moltresjoe_ob(spec: dict):
    """Blazing LEGENDARY Gen-1 Moltres solar phoenix:
    sleek sculpted golden-amber avian body & graceful arched swan-neck, dramatic multi-layered
    flickering golden-orange-to-crimson flame crown crest deeply seated in skull, sleek hooked
    golden beak cleanly below Joe's chin, MASSIVE soaring flame wings sculpted from lush
    overlapping undulating golden-orange-crimson fire plumes solidly rooted along proud
    8-sided wing spars & slim 0.0075m covert membranes (NOT flat zig-zag boards — zero clipping!),
    muscular feathered talons, and a glorious streaming multi-tiered phoenix fire tail!
    """
    head_c = (0.0, -0.14, 0.86)
    head_r = (0.146, 0.140, 0.126)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "mol_crimson": "#d93216",
            "mol_orange": "#f2661e",
            "mol_yellow": "#fde047",
            "mol_gold_hi": "#fad958",
            "mol_gold_dk": "#cc911c",
            "mol_beak": "#df8424",
            "mol_beak_dk": "#964a12",
            "mol_claw": "#3d1a0a",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=16,
        sculpt_rings=9,
    )
    L._register_fx("flame", "Tail", (0.0, 0.14, 0.31), (0.0, 0.72, 0.54))

    def _flame_plume(pts_ctrl: list[Vector], w_max: float, th: float, p_core: str, p_mid: str, p_tip: str, up_h: Vector, ripple_amp: float = 0.018, side_sgn: int = 0):
        """Undulating S-curved 8-sided sculpted flame tongue (rich low-poly fire plume, zero flat boards)."""
        pts = core.catmull(pts_ctrl, samples=3)
        m = len(pts)
        rings = []
        prev_u = None
        for i, p_raw in enumerate(pts):
            u = i / max(1, m - 1)
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            if prev_u is None:
                u_v, v_v = core.ortho_frame(tan, up_h)
            else:
                u_v = (prev_u - tan * prev_u.dot(tan)).normalized()
                v_v = tan.cross(u_v).normalized()
            prev_u = u_v
            # Mirror-symmetric S-flicker wave along flame plume
            wave = math.sin(u * math.pi * 2.2) * ripple_amp * math.sin(u * math.pi) * side_sgn
            p = p_raw + u_v * wave
            env = (0.42 + 0.74 * math.sin(math.pi * (u ** 0.70))) * (1.0 - 0.88 * (u ** 2.0))
            hw = max(0.005, w_max * env * 0.5)
            ht = max(0.003, th * (1.0 - 0.70 * u) * 0.5)
            rings.append([
                p + u_v * hw,
                p + u_v * (hw * 0.38) + v_v * (ht * 0.82),
                p + v_v * ht,
                p - u_v * (hw * 0.38) + v_v * (ht * 0.82),
                p - u_v * hw,
                p - u_v * (hw * 0.38) - v_v * (ht * 0.68),
                p - v_v * (ht * 0.80),
                p + u_v * (hw * 0.38) - v_v * (ht * 0.68),
            ])
        def _fp_pal(k: int, idx: int) -> str:
            t_k = k / max(1, m - 2)
            if t_k >= 0.62:
                return p_tip
            if t_k <= 0.30:
                return p_core if idx in (0, 1, 2, 3) else p_mid
            return p_mid if idx in (0, 1, 2, 3) else p_tip
        vr = body.loft(rings, _fp_pal, cap_start=p_core)
        tan_end = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], pts[-1] + tan_end * 0.022, p_tip)

    # 1. Dramatic multi-layered flickering golden-orange-to-crimson flame crown crest deeply seated in skull
    body.tag = "head"
    hz = head_c[2] + head_r[2] * 0.56
    with L.mat_slot(body, "emissive"):
        crest_root = Vector((0.0, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.46))
        body.sphere(crest_root, 0.082, 0.084, 0.066, "mol_orange", segs=10, rings=5)
        # Tall center roaring flame crest
        _flame_plume(
            [
                Vector((0.0, head_c[1] - 0.01, hz - 0.03)),
                Vector((0.0, head_c[1] + 0.09, hz + 0.17)),
                Vector((0.0, head_c[1] + 0.25, hz + 0.34)),
                Vector((0.0, head_c[1] + 0.46, hz + 0.42)),
                Vector((0.0, head_c[1] + 0.62, hz + 0.34)),
            ],
            0.128, 0.046, "mol_yellow", "mol_orange", "mol_crimson", Vector((0.0, -1.0, 0.35)), ripple_amp=0.016,
        )
        # Flanking fiery crest plumes + inner golden fire cores
        for side in (1, -1):
            _flame_plume(
                [
                    Vector((0.022 * side, head_c[1] + 0.00, hz - 0.03)),
                    Vector((0.076 * side, head_c[1] + 0.10, hz + 0.14)),
                    Vector((0.136 * side, head_c[1] + 0.26, hz + 0.27)),
                    Vector((0.172 * side, head_c[1] + 0.44, hz + 0.31)),
                ],
                0.108, 0.038, "mol_yellow", "mol_orange", "mol_crimson", Vector((0.20 * side, -1.0, 0.35)), ripple_amp=0.015, side_sgn=side,
            )
            _flame_plume(
                [
                    Vector((0.036 * side, head_c[1] + 0.02, hz - 0.04)),
                    Vector((0.102 * side, head_c[1] + 0.13, hz + 0.09)),
                    Vector((0.180 * side, head_c[1] + 0.28, hz + 0.16)),
                    Vector((0.230 * side, head_c[1] + 0.42, hz + 0.14)),
                ],
                0.090, 0.032, "mol_orange", "mol_crimson", "mol_crimson", Vector((0.35 * side, -1.0, 0.35)), ripple_amp=0.014, side_sgn=side,
            )
            _flame_plume(
                [
                    crest_root + Vector((0.018 * side, 0.0, 0.0)),
                    Vector((0.052 * side, head_c[1] + 0.13, hz + 0.15)),
                    Vector((0.088 * side, head_c[1] + 0.28, hz + 0.24)),
                ],
                0.078, 0.030, "mol_yellow", "mol_yellow", "mol_orange", Vector((0.12 * side, -1.0, 0.35)), ripple_amp=0.010, side_sgn=side,
            )

    # 2. Sleek 2-part hooked golden beak cleanly below Joe's chin (zero face clip!)
    with L.mat_slot(body, "gloss"):
        hx, hy, hz_b = head_c
        rx_h, ry_h, rz_h = head_r
        upper_pts = [
            Vector((hx, hy - ry_h * 0.66, hz_b - rz_h * 0.56)),
            Vector((hx, hy - ry_h * 0.90 - 0.052, hz_b - rz_h * 0.58 - 0.004)),
            Vector((hx, hy - ry_h * 0.94 - 0.105, hz_b - rz_h * 0.60 - 0.018)),
            Vector((hx, hy - ry_h * 0.94 - 0.140, hz_b - rz_h * 0.62 - 0.052)),
        ]
        b_rings = []
        for p, hw, hh in zip(upper_pts, (0.044, 0.030, 0.016, 0.004), (0.022, 0.017, 0.011, 0.003)):
            b_rings.append([
                p + Vector((0.0, 0.0, hh)),
                p + Vector((hw, 0.0, -hh * 0.25)),
                p + Vector((0.0, 0.0, -hh * 0.45)),
                p + Vector((-hw, 0.0, -hh * 0.25)),
            ])
        vr_bk = body.loft(b_rings, lambda _k, idx: "mol_beak" if idx in (0, 3) else "mol_beak_dk", closed=True, cap_start="mol_beak_dk")
        body.fan(vr_bk[-1], upper_pts[-1] + Vector((0.0, -0.008, -0.010)), "mol_beak_dk")
        lower_pts = [
            Vector((hx, hy - ry_h * 0.68, hz_b - rz_h * 0.72)),
            Vector((hx, hy - ry_h * 0.90 - 0.044, hz_b - rz_h * 0.74)),
            Vector((hx, hy - ry_h * 0.92 - 0.088, hz_b - rz_h * 0.76)),
        ]
        l_rings = []
        for p, hw, hh in zip(lower_pts, (0.030, 0.018, 0.006), (0.011, 0.008, 0.003)):
            l_rings.append([
                p + Vector((0.0, 0.0, hh * 0.3)),
                p + Vector((hw, 0.0, 0.0)),
                p + Vector((0.0, 0.0, -hh)),
                p + Vector((-hw, 0.0, 0.0)),
            ])
        body.loft(l_rings, "mol_beak_dk", closed=True, cap_start="mol_beak_dk", cap_end="mol_beak_dk")

    # 3. Sleek sculpted golden-amber avian body & graceful arched swan-like neck
    body.tag = "body"
    hip_z, top_z = 0.29, 0.66
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.08, 0.120, 0.112, 0.130),
            (hip_z + 0.12, 0.01, 0.172, 0.160, 0.165),
            (hip_z + 0.26, -0.04, 0.156, 0.146, 0.150),
            (top_z, -0.06, 0.094, 0.090, 0.094),
        ],
        pf=0.92,
        pb=1.0,
    )
    segs_t = 20
    front_2 = core.ring_front_set(segs_t, 2)
    with L.mat_slot(body, "matte"):
        body.loft(
            [torso.ring(z, segs_t) for z in torso.z],
            lambda k, i: "mol_gold_hi" if i in front_2 else ("mol_gold_dk" if i in core.ring_back_set(segs_t, 3) else "main"),
            cap_start="mol_gold_dk",
            cap_end="main",
        )
        neck_ctrl = [
            (0.0, -0.05, top_z - 0.03),
            (0.0, -0.02, top_z + 0.07),
            (0.0, -0.07, head_c[2] - head_r[2] * 0.62),
            (0.0, head_c[1] + 0.02, head_c[2] - head_r[2] * 0.35),
        ]
        L.catmull_tube(
            body,
            neck_ctrl,
            [(0.092, 0.086), (0.076, 0.072), (0.072, 0.068), (0.078, 0.074)],
            segs=12,
            samples=3,
            pal_fn=lambda k, i: "mol_gold_hi" if i in (0, 11) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=Vector((1.0, 0.0, 0.0)),
        )

    # 4. MASSIVE SOARING FLAME WINGS: proud 8-sided spars + slim 0.0075m membranes + lush undulating fire plumes!
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.148 * side, -0.01, 0.60))
        body.sphere(sh, 0.072, 0.068, 0.068, "main", segs=10, rings=5)
        body.tag = tag
        el = Vector((0.46 * side, 0.03, 0.78))
        wr = Vector((0.84 * side, 0.09, 0.96))
        tp = Vector((1.26 * side, 0.19, 1.15))
        with L.mat_slot(body, "matte"):
            body.sphere(sh, 0.060, 0.058, 0.056, "main", segs=10, rings=5)
            # Proud 8-sided leading wing spar
            body.limb(
                [
                    (sh + Vector((0, 0.004, -0.004)), 0.052, 0.044),
                    (el + Vector((0, 0.004, -0.004)), 0.044, 0.038),
                    (wr + Vector((0, 0.004, -0.004)), 0.034, 0.028),
                    (tp + Vector((0, 0.003, -0.002)), 0.016, 0.014),
                ],
                "main",
                segs=8,
                cap_start="main",
                cap_end="mol_orange",
                smooth_path=True,
            )
            # Slim 0.0075m cambered golden-orange covert wing membrane bridging spar cleanly
            c_out = [
                [sh + Vector((0, -0.004, 0.010)), el + Vector((0, -0.004, 0.010)), wr + Vector((0, -0.004, 0.010)), tp + Vector((0, -0.002, 0.004))],
                [Vector((0.22 * side, 0.13, 0.48)), Vector((0.45 * side, 0.17, 0.62)), Vector((0.73 * side, 0.21, 0.78)), tp + Vector((-0.03 * side, 0.04, -0.05))],
            ]
            c_in = [[p + Vector((0.0, 0.0075, -0.002)) for p in row] for row in c_out]
            body.shell(c_out, c_in, "mol_gold_hi", "mol_orange", pal_rim="mol_crimson")

            spar = core.catmull([sh, el, wr, tp], samples=5)
            # Layer 1 (Upper golden shoulder coverts cleanly bridging wing spar into fire plumes)
            for t_u, f_len, f_back, f_drop, f_w in (
                (0.10, 0.16, 0.10, -0.08, 0.118),
                (0.24, 0.20, 0.12, -0.04, 0.124),
                (0.38, 0.22, 0.13, 0.02, 0.126),
                (0.54, 0.22, 0.12, 0.06, 0.120),
                (0.70, 0.20, 0.10, 0.10, 0.110),
            ):
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, -0.008, 0.016))
                m = b + Vector((f_len * 0.50 * side, f_back * 0.50, f_drop * 0.50 + 0.025))
                t = b + Vector((f_len * side, f_back, f_drop + 0.04))
                L.curved_blade(body, b, m, t, f_w, f_w * 1.15, 0.024, "mol_gold_hi", "main", up_hint=Vector((0.0, 0.85, 0.52)))

        with L.mat_slot(body, "emissive"):
            # Layer 2 (Broad soaring undulating crimson-orange-yellow outer phoenix fire plumes)
            outer_flames = (
                (0.08, 0.24, 0.20, -0.34, 0.185, 0.14),
                (0.19, 0.34, 0.24, -0.24, 0.198, 0.18),
                (0.30, 0.42, 0.27, -0.14, 0.205, 0.16),
                (0.42, 0.50, 0.29, -0.04, 0.210, 0.22),
                (0.54, 0.54, 0.29, 0.06, 0.205, 0.20),
                (0.66, 0.58, 0.28, 0.16, 0.196, 0.22),
                (0.78, 0.60, 0.25, 0.26, 0.182, 0.20),
                (0.88, 0.54, 0.21, 0.32, 0.160, 0.18),
                (0.97, 0.46, 0.17, 0.40, 0.136, 0.16),
            )
            for t_u, f_len, f_back, f_drop, f_w, curl_z in outer_flames:
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, 0.010, -0.008))
                p1 = b + Vector((f_len * 0.36 * side, f_back * 0.36, f_drop * 0.24 - 0.03))
                p2 = b + Vector((f_len * 0.74 * side, f_back * 0.72, f_drop * 0.60 + curl_z * 0.58))
                t = b + Vector((f_len * side, f_back, f_drop + curl_z))
                _flame_plume([b, p1, p2, t], f_w * 1.15, 0.036, "mol_yellow", "mol_orange", "mol_crimson", Vector((0.0, 0.88, 0.42)), ripple_amp=0.020, side_sgn=side)

            # Layer 3 (Sweeping roaring orange-gold leading flame crests arching dynamically along wing sweep!)
            inner_flames = (
                (0.12, 0.24, 0.10, 0.18, 0.148),
                (0.25, 0.30, 0.13, 0.24, 0.156),
                (0.38, 0.34, 0.15, 0.30, 0.162),
                (0.51, 0.36, 0.16, 0.34, 0.160),
                (0.64, 0.36, 0.15, 0.36, 0.152),
                (0.77, 0.34, 0.14, 0.36, 0.138),
                (0.89, 0.30, 0.11, 0.36, 0.120),
            )
            for t_u, f_len, f_back, f_up, f_w in inner_flames:
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, -0.008, 0.010))
                p1 = b + Vector((f_len * 0.36 * side, f_back * 0.36, f_up * 0.44 + 0.03))
                p2 = b + Vector((f_len * 0.72 * side, f_back * 0.72, f_up * 0.82 + 0.04))
                t = b + Vector((f_len * side, f_back, f_up))
                _flame_plume([b, p1, p2, t], f_w, 0.032, "mol_yellow", "mol_orange", "mol_crimson", Vector((0.0, -0.85, 0.52)), ripple_amp=0.018, side_sgn=side)

    # 5. Sculpted feathered golden-amber thighs & dark-taloned phoenix feet grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.108 * side, 0.0, hip_z + 0.01), 0.072, 0.072, 0.068, "main", segs=10, rings=5)
        body.tag = tag
        with L.mat_slot(body, "matte"):
            thigh_pts = [
                Vector((0.110 * side, 0.006, hip_z + 0.02)),
                Vector((0.115 * side, 0.000, hip_z - 0.045)),
                Vector((0.118 * side, -0.008, hip_z - 0.105)),
                Vector((0.118 * side, -0.015, hip_z - 0.145)),
            ]
            thigh_r = ((0.080, 0.084), (0.086, 0.090), (0.062, 0.064), (0.038, 0.040))
            t_rings = [core.ellipse_ring(p.x, p.y, p.z, rx, ry, 12) for p, (rx, ry) in zip(thigh_pts, thigh_r)]
            body.loft(t_rings, lambda k, _i: "mol_gold_dk" if k >= 2 else "main", closed=True, cap_start="main", cap_end="mol_gold_dk")
        with L.mat_slot(body, "gloss"):
            fx = 0.118 * side
            body.limb(
                [
                    ((fx, -0.012, hip_z - 0.125), 0.038, 0.038),
                    ((fx, 0.012, 0.105), 0.030, 0.032),
                    ((fx, -0.014, 0.028), 0.032, 0.036),
                ],
                "mol_beak",
                segs=8,
                cap_start="mol_gold_dk",
                cap_end="mol_beak_dk",
                smooth_path=True,
            )
            body.sphere((fx, -0.016, 0.028), 0.036, 0.040, 0.026, "mol_beak", segs=8, rings=4)
            for ang in (-0.42, 0.0, 0.42):
                dx = math.sin(ang) * 0.076
                dy = -0.084 * math.cos(ang)
                mid_pt = (fx + dx * 0.58, -0.022 + dy * 0.58, 0.028)
                tip_pt = (fx + dx, -0.022 + dy, 0.014)
                body.limb(
                    [((fx, -0.022, 0.026), 0.018, 0.018), (mid_pt, 0.015, 0.015), (tip_pt, 0.010, 0.010)],
                    "mol_beak",
                    segs=6,
                    cap_end="mol_beak_dk",
                    smooth_path=False,
                )
                body.cone(tip_pt, (fx + dx * 1.40, -0.022 + dy * 1.44, 0.002), 0.012, "mol_claw", segs=6)
            body.limb(
                [((fx, 0.004, 0.026), 0.016, 0.016), ((fx, 0.052, 0.016), 0.011, 0.011)],
                "mol_beak_dk",
                segs=6,
                cap_end="mol_beak_dk",
                smooth_path=False,
            )
            body.cone((fx, 0.050, 0.016), (fx, 0.090, 0.002), 0.013, "mol_claw", segs=6)

    # 6. Glorious streaming multi-tiered phoenix fire tail (undulating golden-orange-crimson flame ribbons)
    body.tag = "tail"
    with L.mat_slot(body, "emissive"):
        body.sphere((0.0, 0.13, 0.31), 0.082, 0.078, 0.070, "mol_crimson", segs=10, rings=5)
        tail_plumes = (
            (0.0, 0.06, 0.38, 1.12, 0.24, "fx_a", "mol_yellow", "mol_orange", "mol_crimson"),
            (0.22, 0.08, 0.42, 0.98, 0.21, "fx_b", "mol_yellow", "mol_orange", "mol_crimson"),
            (-0.22, 0.08, 0.42, 0.98, 0.21, "fx_a", "mol_yellow", "mol_orange", "mol_crimson"),
            (0.36, 0.00, 0.24, 0.84, 0.18, "tail", "mol_orange", "mol_crimson", "mol_crimson"),
            (-0.36, 0.00, 0.24, 0.84, 0.18, "tail", "mol_orange", "mol_crimson", "mol_crimson"),
            (0.11, 0.18, 0.52, 0.82, 0.17, "fx_b", "mol_yellow", "mol_yellow", "mol_orange"),
            (-0.11, 0.18, 0.52, 0.82, 0.17, "fx_a", "mol_yellow", "mol_yellow", "mol_orange"),
            (0.0, 0.14, 0.46, 0.72, 0.16, "tail", "mol_yellow", "mol_yellow", "mol_orange"),
        )
        for dx, dz_m, dz_t, len_y, w_f, b_tag, p_c, p_m, p_t in tail_plumes:
            body.tag = b_tag
            b = Vector((dx * 0.16, 0.13, 0.31))
            p1 = Vector((dx * 0.48, 0.13 + len_y * 0.30, 0.24 + dz_m * 0.2))
            p2 = Vector((dx * 0.85, 0.13 + len_y * 0.66, 0.32 + dz_m + dz_t * 0.42))
            t = Vector((dx * 1.18, 0.13 + len_y, 0.38 + dz_t))
            s_sgn = 1 if dx > 0 else (-1 if dx < 0 else 0)
            _flame_plume([b, p1, p2, t], w_f * 1.14, 0.038, p_c, p_m, p_t, Vector((0.40 * s_sgn, 0.2, 0.85)), ripple_amp=0.030, side_sgn=s_sgn)

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.06, top_z)),
        ("Head", "Body", (0.0, -0.06, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.31), (0.0, 0.68, 0.50)),
        ("Arm.L", "Body", (0.148, -0.01, 0.60), (0.94, 0.16, 0.96)),
        ("Arm.R", "Body", (-0.148, -0.01, 0.60), (-0.94, 0.16, 0.96)),
        ("Leg.L", "Root", (0.110, 0.0, hip_z), (0.118, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.110, 0.0, hip_z), (-0.118, -0.04, 0.02)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


# --------------------------------------------------------------------------------------
# 20-21. DRATINI & DRAGONAIR (#147-#148) — Graceful S-coiled azure serpents + pearls
# --------------------------------------------------------------------------------------
def build_dratinijoe_ob(spec: dict):
    """Gen-1 Dratini (#147) graceful adorable coiled sky-blue baby dragon:
    smoothly tapering sky-blue serpentine body looping in a lush grounded S-coil
    with a continuous strictly symmetric pearl-white belly stripe down chest & coil
    underside, larger expressive dragon head with sculpted rounded pearl-white snout
    pad cleanly seated below Joe's face (zero side-view gap), sculpted white oval
    brow jewel centered on forehead, and prominent scalloped 3-lobed white
    winged-crest head fins sweeping back symmetrically from both temples.
    """
    head_c = (0.0, -0.115, 0.795)
    head_r = (0.172, 0.164, 0.148)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "peri_blue": "#74a4ee",
            "peri_hi": "#98c2fa",
            "peri_dk": "#4f7cc8",
            "belly_cream": "#f7f9fe",
            "belly_sh": "#dce6f8",
            "gem_white": "#ffffff",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="peri_blue",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=18,
        sculpt_rings=10,
    )

    def _serpent_loft(ctrl_pts, radii, segs: int, samples: int, tag_fn, pal_ring_fn, cap_s: str, cap_e: str):
        pts = core.catmull([Vector(p) for p in ctrl_pts], samples=samples)
        rv = core.catmull([Vector((r, r, 0.0)) for r in radii], samples=samples)
        m = len(pts)
        rings = []
        for i, (p, r) in enumerate(zip(pts, rv)):
            t_u = i / max(1, m - 1)
            tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
            tan = tan.normalized() if tan.length > 1e-6 else Vector((0, 0, 1))
            t_up = core.smooth(0.18, 0.42, p.z)
            v_target = Vector((0.0, -0.68 - 0.32 * t_up, -0.73 * (1.0 - t_up))).normalized()
            v_proj = v_target - tan * v_target.dot(tan)
            if v_proj.length < 1e-4:
                v_dir, u_dir = core.ortho_frame(tan, Vector((0, -1, 0)))
            else:
                v_dir = v_proj.normalized()
                u_dir = v_dir.cross(tan).normalized()

            belly_half = math.radians(54.0) * core.smooth(0.03, 0.25, t_u) + math.radians(12.0) * core.smooth(0.75, 1.0, t_u)
            belly_half = max(math.radians(8.0), belly_half)
            dorsal_span = 2.0 * math.pi - 2.0 * belly_half

            ring = []
            for s_i in range(segs):
                if s_i <= 3:
                    ang = belly_half * (s_i / 3.0)
                elif s_i >= segs - 3:
                    ang = 2.0 * math.pi - belly_half * ((segs - s_i) / 3.0)
                else:
                    ang = belly_half + dorsal_span * ((s_i - 3) / (segs - 6))
                c_a, s_a = math.cos(ang), math.sin(ang)
                r_eff = r.x * (0.94 if c_a > 0.30 else 1.0)
                ring.append(p + v_dir * (r_eff * c_a) + u_dir * (r.x * s_a))
            rings.append(ring)

        vr = []
        prev_tag = body.tag
        for i, ring in enumerate(rings):
            body.tag = tag_fn(i / max(1, m - 1))
            vr.append([body.vert(co) for co in ring])

        for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
            t_k = (k + 0.5) / max(1, m - 1)
            for i in range(segs):
                j = (i + 1) % segs
                body.face((a[i], a[j], b[j], b[i]), pal_ring_fn(k, i, t_k, pts[k]))
        tan_s = (pts[1] - pts[0]).normalized()
        body.tag = "tail"
        body.fan(vr[0][::-1], pts[0] - tan_s * 0.024, cap_s)
        body.tag = "body"
        body.face(vr[-1], cap_e)
        body.tag = prev_tag
        return pts

    body.tag = "head"
    with L.mat_slot(body, "matte"):
        # Sculpted rounded pearl-white snout pad cleanly seated below Joe's face & flush into head/neck (zero side-view gap!)
        body.sphere(
            (head_c[0], head_c[1] - head_r[1] * 0.56, head_c[2] - head_r[2] * 0.88),
            0.108, 0.098, 0.052, "belly_cream", segs=18, rings=9,
        )
        # Smooth sky-blue lower jaw/throat bridge tucking snout cleanly into upper neck
        body.sphere(
            (head_c[0], head_c[1] - 0.015, head_c[2] - head_r[2] * 0.82),
            0.118, 0.112, 0.068, "peri_blue", segs=14, rings=7,
        )

        # Prominent scalloped 3-lobed white winged-crest head fins sweeping back symmetrically from both temples
        for side in (1, -1):
            wing_stations = [
                # (root_in, outer_edge, thickness) — 3 distinct rounded scalloped wing lobes + crisp notches
                ((0.096, head_c[1] + 0.022, head_c[2] - 0.042), (0.165, head_c[1] + 0.068, head_c[2] - 0.048), 0.020),  # rounded lower base
                ((0.102, head_c[1] + 0.018, head_c[2] - 0.028), (0.260, head_c[1] + 0.102, head_c[2] - 0.020), 0.032),  # lobe 1 peak (bottom)
                ((0.106, head_c[1] + 0.014, head_c[2] - 0.008), (0.205, head_c[1] + 0.074, head_c[2] + 0.008), 0.036),  # deep scallop notch 1
                ((0.108, head_c[1] + 0.012, head_c[2] + 0.014), (0.312, head_c[1] + 0.132, head_c[2] + 0.074), 0.038),  # lobe 2 peak (middle)
                ((0.104, head_c[1] + 0.010, head_c[2] + 0.036), (0.242, head_c[1] + 0.104, head_c[2] + 0.108), 0.040),  # deep scallop notch 2
                ((0.095, head_c[1] + 0.012, head_c[2] + 0.056), (0.348, head_c[1] + 0.170, head_c[2] + 0.212), 0.038),  # lobe 3 broad curve (upper)
                ((0.086, head_c[1] + 0.018, head_c[2] + 0.068), (0.332, head_c[1] + 0.192, head_c[2] + 0.265), 0.026),  # rounded upper crest
                ((0.078, head_c[1] + 0.026, head_c[2] + 0.076), (0.275, head_c[1] + 0.185, head_c[2] + 0.268), 0.016),  # soft curved wing tip
            ]
            if side == -1:
                wing_stations = list(reversed(wing_stations))
            front_grid = []
            back_grid = []
            for p_in_raw, p_out_raw, th in wing_stations:
                p_in = Vector((p_in_raw[0] * side, p_in_raw[1], p_in_raw[2]))
                p_out = Vector((p_out_raw[0] * side, p_out_raw[1], p_out_raw[2]))
                p_m1 = p_in.lerp(p_out, 0.36) + Vector((0.0, -0.014, 0.010))
                p_m2 = p_in.lerp(p_out, 0.72) + Vector((0.0, -0.010, 0.008))
                row_f = []
                row_b = []
                for pt, half_t in ((p_in, th * 0.45), (p_m1, th * 0.65), (p_m2, th * 0.45), (p_out, 0.006)):
                    row_f.append(pt + Vector((0.0, -half_t, -half_t * 0.25)))
                    row_b.append(pt + Vector((0.0, half_t, half_t * 0.25)))
                front_grid.append(row_f)
                back_grid.append(row_b)
            body.shell(
                front_grid,
                back_grid,
                lambda _k, j: "belly_cream" if j <= 2 else "belly_sh",
                "belly_sh",
                pal_rim="belly_cream",
            )

    # Sculpted white oval brow jewel centered on forehead cleanly above Joe's eyebrows
    with L.mat_slot(body, "gloss"):
        gc = Vector((head_c[0], head_c[1] - head_r[1] * 0.78, head_c[2] + head_r[2] * 0.74))
        n_gem = Vector((0.0, -0.78 / head_r[1], 0.74 / head_r[2])).normalized()
        u_gem = Vector((1.0, 0.0, 0.0))
        v_gem = n_gem.cross(u_gem).normalized()
        g_base = []
        g_rim = []
        for gi in range(8):
            ang = 2.0 * math.pi * gi / 8.0
            off = u_gem * (math.cos(ang) * 0.022) + v_gem * (math.sin(ang) * 0.032)
            g_base.append(gc + off - n_gem * 0.014)
            g_rim.append(gc + off * 0.82 + n_gem * 0.006)
        vr_gem = body.loft([g_base, g_rim], lambda _k, _i: "belly_sh" if _k == 0 else "gem_white", closed=True, cap_start="belly_sh")
        body.fan(vr_gem[-1], gc + n_gem * 0.014, "gem_white")

    # Lush grounded S-coiled baby-dragon body rising in a graceful arched S-neck
    ctrl = [
        (0.50, 0.04, 0.028),
        (0.32, -0.14, 0.064),
        (0.04, -0.18, 0.094),
        (-0.24, -0.06, 0.114),
        (-0.30, 0.18, 0.125),
        (-0.14, 0.30, 0.205),
        (0.00, 0.22, 0.345),
        (0.00, 0.06, 0.495),
        (0.00, -0.04, 0.640),
        (0.00, -0.10, 0.765),
    ]
    rads = [0.016, 0.050, 0.088, 0.114, 0.126, 0.120, 0.110, 0.100, 0.090, 0.084]

    segs = 24
    belly_quads = {21, 22, 23, 0, 1, 2}
    dorsal_hi_quads = {10, 11, 12, 13}

    def _drat_ring_pal(_k, i: int, t_k: float, _pt: Vector) -> str:
        if t_k < 0.03:
            return "peri_blue"
        if i in belly_quads:
            return "belly_cream"
        if i in dorsal_hi_quads and t_k > 0.22:
            return "peri_hi"
        return "peri_blue"

    with L.mat_slot(body, "matte"):
        pts = _serpent_loft(
            ctrl,
            rads,
            segs=segs,
            samples=4,
            tag_fn=lambda t: "tail" if t < 0.36 else "body",
            pal_ring_fn=_drat_ring_pal,
            cap_s="peri_blue",
            cap_e="peri_blue",
        )
    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) >= 0.36)
    p_seam = tuple(pts[seam_i])
    w_seam = L._curve_arc_weight_fn(pts, seam_i, half_w=0.20, b_lo="Tail", b_hi="Body")

    bones = [
        ("Root", None, (0.0, 0.06, 0.11), (0.0, 0.06, 0.24)),
        ("Body", "Root", p_seam, (0.0, -0.10, 0.75)),
        ("Head", "Body", (0.0, -0.10, 0.75), (head_c[0], head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", p_seam, ctrl[0]),
        ("Arm.L", "Body", (0.12, 0.04, 0.56), (0.22, 0.00, 0.54)),
        ("Arm.R", "Body", (-0.12, 0.04, 0.56), (-0.22, 0.00, 0.54)),
        ("Leg.L", "Root", (0.16, 0.06, 0.11), (0.16, 0.06, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.06, 0.11), (-0.16, 0.06, 0.02)),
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
    """Regal, graceful Gen-1 Dragonair (#148) harmonized with v51 Dratini:
    smoothly tapering celestial sapphire-blue serpent coil resting cleanly on Z=0
    with continuous strictly L/R-symmetric pearl-white belly stripe, larger expressive
    dragon head with pearl-white snout pad & cute subtle sculpted white forehead horn,
    prominent sculptural feathered white winged-crest ear-fins sweeping grandly back
    from both temples, and 3 gleaming faceted deep-sapphire crystalline orb-jewels
    (1 on upper throat collar + 2 near the gracefully tapering tail tip).
    """
    head_c = (0.0, -0.115, 0.990)
    head_r = (0.168, 0.160, 0.144)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "cerulean": "#5c98ec",
            "cerulean_hi": "#88bafa",
            "cerulean_dk": "#3668bc",
            "snow_white": "#f7f9fe",
            "snow_sh": "#dce6f8",
            "wing_hi": "#ffffff",
            "horn_white": "#fcfaf2",
            "horn_sh": "#dfe6f4",
            "sapphire": "#1b54d4",
            "sapphire_hi": "#68b0ff",
            "sapphire_dk": "#0d2b7a",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="cerulean",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=18,
        sculpt_rings=10,
    )

    def _serpent_loft(ctrl_pts, radii, segs: int, samples: int, tag_fn, pal_ring_fn, cap_s: str, cap_e: str):
        pts = core.catmull([Vector(p) for p in ctrl_pts], samples=samples)
        rv = core.catmull([Vector((r, r, 0.0)) for r in radii], samples=samples)
        m = len(pts)
        rings = []
        for i, (p, r) in enumerate(zip(pts, rv)):
            t_u = i / max(1, m - 1)
            tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
            tan = tan.normalized() if tan.length > 1e-6 else Vector((0, 0, 1))
            t_up = core.smooth(0.18, 0.44, p.z)
            v_target = Vector((0.0, -0.58 - 0.42 * t_up, -0.82 * (1.0 - t_up))).normalized()
            v_proj = v_target - tan * v_target.dot(tan)
            if v_proj.length < 1e-4:
                v_dir, u_dir = core.ortho_frame(tan, Vector((0, -1, 0)))
            else:
                v_dir = v_proj.normalized()
                u_dir = v_dir.cross(tan).normalized()

            belly_half = math.radians(52.0) * core.smooth(0.03, 0.24, t_u) + math.radians(10.0) * core.smooth(0.76, 1.0, t_u)
            belly_half = max(math.radians(8.0), belly_half)
            dorsal_span = 2.0 * math.pi - 2.0 * belly_half

            ring = []
            for s_i in range(segs):
                if s_i <= 3:
                    ang = belly_half * (s_i / 3.0)
                elif s_i >= segs - 3:
                    ang = 2.0 * math.pi - belly_half * ((segs - s_i) / 3.0)
                else:
                    ang = belly_half + dorsal_span * ((s_i - 3) / (segs - 6))
                c_a, s_a = math.cos(ang), math.sin(ang)
                r_eff = r.x * (0.94 if c_a > 0.30 else 1.0)
                ring.append(p + v_dir * (r_eff * c_a) + u_dir * (r.x * s_a))
            rings.append(ring)

        vr = []
        prev_tag = body.tag
        for i, ring in enumerate(rings):
            body.tag = tag_fn(i / max(1, m - 1))
            vr.append([body.vert(co) for co in ring])

        for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
            t_k = (k + 0.5) / max(1, m - 1)
            for i in range(segs):
                j = (i + 1) % segs
                body.face((a[i], a[j], b[j], b[i]), pal_ring_fn(k, i, t_k, pts[k]))
        tan_s = (pts[1] - pts[0]).normalized()
        body.tag = "tail"
        body.fan(vr[0][::-1], pts[0] - tan_s * 0.020, cap_s)
        body.tag = "body"
        body.face(vr[-1], cap_e)
        body.tag = prev_tag
        return pts

    def _sapphire_orb(center: Vector, radius: float):
        """Sculpt a gleaming 12-faceted diamond-cut deep-sapphire crystal orb with L/R symmetric brilliance."""
        segs_o, rings_o = 12, 6
        orb_rings = []
        for ir in range(1, rings_o):
            phi = math.pi * ir / rings_o
            sp, cp = math.sin(phi), math.cos(phi)
            ring = []
            for iseg in range(segs_o):
                th = 2.0 * math.pi * iseg / segs_o - math.pi / 2.0
                ring.append(center + Vector((radius * sp * math.cos(th), radius * sp * math.sin(th), radius * cp)))
            orb_rings.append(ring)

        def _orb_pal(k: int, i: int) -> str:
            sym_i = min(i, segs_o - 1 - i)
            if (k == 0 and sym_i <= 3) or (k == 1 and sym_i <= 1):
                return "sapphire_hi"
            if (k == 1 and sym_i == 2) or (k == 2 and sym_i <= 2):
                return "sapphire"
            if k >= 3 or sym_i >= 4:
                return "sapphire_dk"
            return "sapphire"

        vr_o = body.loft(orb_rings, _orb_pal, closed=True)
        body.fan(vr_o[0][::-1], center + Vector((0.0, 0.0, radius)), "sapphire_hi")
        body.fan(vr_o[-1], center - Vector((0.0, 0.0, radius)), "sapphire_dk")

    # 1. Pearl-white snout pad cleanly tucked below Joe's chin & sapphire throat bridge (harmonized with v51 Dratini)
    body.tag = "head"
    with L.mat_slot(body, "matte"):
        body.sphere(
            (head_c[0], head_c[1] - head_r[1] * 0.54, head_c[2] - head_r[2] * 0.86),
            0.098, 0.090, 0.045, "snow_white", segs=18, rings=9,
        )
        body.sphere(
            (head_c[0], head_c[1] - 0.014, head_c[2] - head_r[2] * 0.80),
            0.110, 0.106, 0.062, "cerulean", segs=14, rings=7,
        )

    # 2. Cute subtle sculpted white forehead horn cleanly centered & seated in skull
    with L.mat_slot(body, "gloss"):
        horn_ctrl = [
            Vector((head_c[0], head_c[1] - 0.025, head_c[2] + head_r[2] * 0.62)),
            Vector((head_c[0], head_c[1] - 0.062, head_c[2] + head_r[2] * 0.94)),
            Vector((head_c[0], head_c[1] - 0.096, head_c[2] + head_r[2] + 0.026)),
            Vector((head_c[0], head_c[1] - 0.118, head_c[2] + head_r[2] + 0.056)),
        ]
        horn_pts = core.catmull(horn_ctrl, samples=2)
        horn_rads = [0.024, 0.020, 0.015, 0.010, 0.006, 0.003, 0.0015]
        horn_rings = []
        for idx, (hp, hr) in enumerate(zip(horn_pts, horn_rads)):
            tan = horn_pts[min(idx + 1, len(horn_pts) - 1)] - horn_pts[max(idx - 1, 0)]
            u, v = core.ortho_frame(tan, Vector((0, -1, 0)))
            horn_rings.append(core.axis_ring(hp, u, v, hr, hr, 8, start=math.pi / 2))
        vr_h = body.loft(
            horn_rings[:-1],
            lambda _k, idx: "horn_white" if idx in (0, 1, 6, 7) else "horn_sh",
            closed=True,
            cap_start="horn_sh",
        )
        body.fan(vr_h[-1], horn_pts[-1], "horn_white")

    # 3. Prominent sculptural feathered white winged-crest ear-fins sweeping grandly back from both temples
    # Continuous sculpted multi-lobed shell per side (graceful swept-back feathered angel-wing crests)
    with L.mat_slot(body, "matte"):
        for side in (1, -1):
            primary_stations = [
                # (root_in, outer_edge, thickness) — sweeping grandly backward & outward with 3 broad rounded feather scallops
                ((0.090, head_c[1] + 0.018, head_c[2] - 0.044), (0.168, head_c[1] + 0.088, head_c[2] - 0.046), 0.024),  # soft lower base
                ((0.094, head_c[1] + 0.018, head_c[2] - 0.028), (0.252, head_c[1] + 0.146, head_c[2] - 0.018), 0.032),  # lobe 1 (lower swept feather)
                ((0.098, head_c[1] + 0.016, head_c[2] - 0.008), (0.218, head_c[1] + 0.126, head_c[2] + 0.008), 0.036),  # soft notch 1
                ((0.100, head_c[1] + 0.016, head_c[2] + 0.012), (0.312, head_c[1] + 0.205, head_c[2] + 0.056), 0.038),  # lobe 2 (mid swept feather)
                ((0.096, head_c[1] + 0.016, head_c[2] + 0.034), (0.268, head_c[1] + 0.186, head_c[2] + 0.088), 0.036),  # soft notch 2
                ((0.092, head_c[1] + 0.018, head_c[2] + 0.054), (0.348, head_c[1] + 0.268, head_c[2] + 0.156), 0.034),  # lobe 3 (main swept plume)
                ((0.086, head_c[1] + 0.022, head_c[2] + 0.070), (0.315, head_c[1] + 0.295, head_c[2] + 0.214), 0.026),  # graceful upper crest arch
                ((0.078, head_c[1] + 0.028, head_c[2] + 0.082), (0.242, head_c[1] + 0.268, head_c[2] + 0.232), 0.018),  # curled leading edge
                ((0.072, head_c[1] + 0.034, head_c[2] + 0.086), (0.185, head_c[1] + 0.215, head_c[2] + 0.205), 0.012),  # soft tapered tip
            ]
            covert_stations = [
                ((0.090, head_c[1] + 0.008, head_c[2] - 0.034), (0.160, head_c[1] + 0.068, head_c[2] - 0.028), 0.022),
                ((0.096, head_c[1] + 0.006, head_c[2] - 0.006), (0.218, head_c[1] + 0.108, head_c[2] + 0.022), 0.028),
                ((0.096, head_c[1] + 0.006, head_c[2] + 0.022), (0.194, head_c[1] + 0.098, head_c[2] + 0.048), 0.028),
                ((0.092, head_c[1] + 0.008, head_c[2] + 0.046), (0.245, head_c[1] + 0.148, head_c[2] + 0.102), 0.024),
                ((0.084, head_c[1] + 0.014, head_c[2] + 0.062), (0.205, head_c[1] + 0.142, head_c[2] + 0.132), 0.016),
            ]
            for stations, y_camber in ((primary_stations, -0.014), (covert_stations, -0.018)):
                st = list(reversed(stations)) if side == -1 else stations
                front_grid = []
                back_grid = []
                for p_in_raw, p_out_raw, th in st:
                    p_in = Vector((p_in_raw[0] * side, p_in_raw[1], p_in_raw[2]))
                    p_out = Vector((p_out_raw[0] * side, p_out_raw[1], p_out_raw[2]))
                    p_m1 = p_in.lerp(p_out, 0.36) + Vector((0.0, y_camber, 0.010))
                    p_m2 = p_in.lerp(p_out, 0.72) + Vector((0.0, y_camber * 0.75, 0.008))
                    row_f = []
                    row_b = []
                    for pt, half_t in ((p_in, th * 0.48), (p_m1, th * 0.68), (p_m2, th * 0.46), (p_out, 0.007)):
                        row_f.append(pt + Vector((0.0, -half_t, -half_t * 0.22)))
                        row_b.append(pt + Vector((0.0, half_t, half_t * 0.22)))
                    front_grid.append(row_f)
                    back_grid.append(row_b)
                body.shell(
                    front_grid,
                    back_grid,
                    lambda _k, j: "snow_white" if j <= 2 else "snow_sh",
                    "snow_sh",
                    pal_rim="snow_white",
                )

    # 4. Regal graceful looping sapphire-blue celestial serpent coil resting cleanly on Z=0
    z_c = 0.106
    ctrl = [
        (0.34, 0.16, 0.56),
        (0.45, 0.22, 0.42),
        (0.51, 0.14, 0.24),
        (0.38, -0.06, 0.104),
        (0.08, -0.14, z_c),
        (-0.24, -0.05, z_c + 0.006),
        (-0.36, 0.17, 0.130),
        (-0.16, 0.35, 0.255),
        (0.00, 0.23, 0.455),
        (0.00, 0.06, 0.675),
        (0.00, -0.06, 0.855),
        (0.00, -0.108, 0.955),
    ]
    rads = [0.011, 0.025, 0.046, 0.078, 0.104, 0.112, 0.114, 0.108, 0.098, 0.088, 0.080, 0.076]

    segs = 28
    # Indices 25, 26, 27, 0, 1, 2 form the 6 exact symmetric ventral belly quads
    belly_quads = {25, 26, 27, 0, 1, 2}
    dorsal_hi_quads = {12, 13, 14, 15}

    def _dair_ring_pal(_k, i: int, t_k: float, _pt: Vector) -> str:
        if t_k < 0.18:
            return "cerulean"
        if i in belly_quads:
            return "snow_white"
        if i in dorsal_hi_quads and t_k > 0.18:
            return "cerulean_hi"
        return "cerulean"

    with L.mat_slot(body, "matte"):
        pts = _serpent_loft(
            ctrl,
            rads,
            segs=segs,
            samples=5,
            tag_fn=lambda t: "tail" if t < 0.38 else "body",
            pal_ring_fn=_dair_ring_pal,
            cap_s="cerulean",
            cap_e="cerulean",
        )
    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) >= 0.38)
    p_seam = tuple(pts[seam_i])
    w_seam = L._curve_arc_weight_fn(pts, seam_i, half_w=0.22, b_lo="Tail", b_hi="Body")

    # 5. 3 gleaming faceted deep-sapphire crystalline orb-jewels:
    #    1 nestled cleanly on upper throat collar (below pearl snout) + 2 cradling the gracefully tapering tail tip!
    with L.mat_slot(body, "gloss"):
        body.tag = "body"
        # Clean flush sapphire-cerulean bezel socket on the upper throat (cleanly spaced below pearl snout)
        orb_c = Vector((0.0, -0.132, 0.758))
        body.sphere((0.0, -0.094, 0.762), 0.044, 0.042, 0.046, "cerulean_dk", segs=12, rings=6)
        _sapphire_orb(orb_c, 0.056)

        # Twin gleaming faceted sapphire crystal orbs cradling the gracefully tapering tail tip
        body.tag = "tail"
        for idx_o, orb_r in ((4, 0.048), (10, 0.060)):
            i_cl = min(len(pts) - 2, max(1, idx_o))
            op = pts[i_cl]
            tan_o = (pts[i_cl + 1] - pts[i_cl - 1]).normalized()
            u_o, v_o = core.ortho_frame(tan_o, Vector((0, -1, 0)))
            bez_rings = [
                core.axis_ring(op - tan_o * (orb_r * 0.54), u_o, v_o, orb_r * 0.38, orb_r * 0.38, 10),
                core.axis_ring(op, u_o, v_o, orb_r * 0.56, orb_r * 0.56, 10),
                core.axis_ring(op + tan_o * (orb_r * 0.54), u_o, v_o, orb_r * 0.32, orb_r * 0.32, 10),
            ]
            body.loft(bez_rings, "cerulean_dk", closed=True, cap_start="cerulean_dk", cap_end="cerulean_dk")
            _sapphire_orb(op, orb_r)

    bones = [
        ("Root", None, (0.0, 0.14, z_c), (0.0, 0.14, 0.28)),
        ("Body", "Root", p_seam, (0.0, -0.108, 0.955)),
        ("Head", "Body", (0.0, -0.108, 0.955), (head_c[0], head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", p_seam, ctrl[0]),
        ("Arm.L", "Body", (0.12, 0.08, 0.68), (0.22, 0.02, 0.66)),
        ("Arm.R", "Body", (-0.12, 0.08, 0.68), (-0.22, 0.02, 0.66)),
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


# --------------------------------------------------------------------------------------
# 22. MEW (#151) — Whimsical floating psychic-kitten pose + big curled paws + bulb tail
# --------------------------------------------------------------------------------------
def build_mewjoe_ob(spec: dict):
    """Adorable, slender, graceful jewel-faceted pastel-pink Gen-1 Mew (#151):
    dainty kitten head with subtle nose bridge below Joe's face & deeply seated rounded
    triangular cat ears, poised tiny floating chest forepaws, slender thighs & oversized
    tapered bunny-kitten hind feet in weightless hover, and Mew's iconic long sinuous
    S-looping pastel-pink tail ending in a plump oval teardrop-bulb tip sweeping visibly
    outward to the side/top in both front & 3/4 views.
    """
    head_c = (0.0, -0.145, 0.730)
    head_r = (0.166, 0.150, 0.136)
    col, mat_pal, body, _pal = L.setup_late_creature(
        spec,
        pal_extra={
            "pink": "#f7acc6",
            "pink_mid": "#f9bdd3",
            "pink_hi": "#fbd0e0",
            "pink_dk": "#dd85a5",
            "pink_ear_in": "#df84a4",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="pink",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.70),
        sculpt_segs=20,
        sculpt_rings=10,
        sculpt_mat="body",
    )

    def _mew_ear(side: int):
        # Deeply seated broader rounded triangular kitten ear angled gently outward (~38 deg)
        pts_e = [
            Vector((0.066 * side, head_c[1] + 0.012, head_c[2] + 0.036)),
            Vector((0.106 * side, head_c[1] + 0.018, head_c[2] + head_r[2] * 0.68)),
            Vector((0.146 * side, head_c[1] + 0.022, head_c[2] + head_r[2] * 0.86 + 0.022)),
            Vector((0.174 * side, head_c[1] + 0.024, head_c[2] + head_r[2] * 0.92 + 0.044)),
            Vector((0.186 * side, head_c[1] + 0.025, head_c[2] + head_r[2] * 0.94 + 0.056)),
        ]
        ws = [0.068, 0.064, 0.048, 0.028, 0.014]
        ths = [0.034, 0.030, 0.022, 0.014, 0.008]
        rings = []
        # Orient u consistently along +X*side and v forward (-Y) so winding is outward on both sides
        up_h = Vector((0.0, -1.0, 0.22))
        for k_e, p_e in enumerate(pts_e[:-1]):
            tan = pts_e[min(k_e + 1, len(pts_e) - 1)] - pts_e[max(k_e - 1, 0)]
            u, v = core.ortho_frame(tan, up_h)
            hw, ht = ws[k_e], ths[k_e]
            # Symmetric 8-point rounded triangular cross-section (indices 1,2,3 face front)
            rings.append([
                p_e + u * hw,
                p_e + u * (hw * 0.56) + v * (ht * 0.42),
                p_e + v * (ht * 0.30),
                p_e - u * (hw * 0.56) + v * (ht * 0.42),
                p_e - u * hw,
                p_e - u * (hw * 0.58) - v * (ht * 0.88),
                p_e - v * ht,
                p_e + u * (hw * 0.58) - v * (ht * 0.88),
            ])

        def _ear_pal(_k, idx_f):
            # Inner front facets strictly symmetric around index 2
            if _k >= 1 and idx_f in (1, 2):
                return "pink_ear_in"
            if idx_f in (0, 3):
                return "pink_mid"
            return "pink"

        vr = body.loft(rings, _ear_pal, closed=True, cap_start="pink")
        tan_tip = (pts_e[-1] - pts_e[-2]).normalized()
        body.fan(vr[-1], pts_e[-1] + tan_tip * 0.010, "pink_mid")

    def _mew_hind_paw(side: int):
        # Graceful oversized tapered bunny-kitten hind foot dangling in weightless poise
        heel = Vector((0.114 * side, -0.014, 0.155))
        arch_mid = Vector((0.120 * side, -0.116, 0.095))
        toe_tip = Vector((0.126 * side, -0.244, 0.030))
        ctrl_p = arch_mid * 2.0 - (heel + toe_tip) * 0.5
        stations = [
            (0.00, 0.032, 0.028),
            (0.18, 0.044, 0.033),
            (0.42, 0.064, 0.036),
            (0.68, 0.078, 0.035),
            (0.86, 0.068, 0.028),
            (0.98, 0.040, 0.017),
        ]
        S = Vector((side, 0.0, 0.0))
        n_seg = 16
        rings = []
        pts_p = [heel * ((1.0 - s) ** 2) + ctrl_p * (2.0 * (1.0 - s) * s) + toe_tip * (s * s) for s, _, _ in stations]
        for k_p, (s_t, rx_p, rz_p) in enumerate(stations):
            p_p = pts_p[k_p]
            tan = pts_p[min(k_p + 1, len(pts_p) - 1)] - pts_p[max(k_p - 1, 0)]
            U = S.cross(tan).normalized()
            if U.z < 0:
                U = -U
            ring = []
            for i in range(n_seg):
                a = -math.pi * 0.5 + 2.0 * math.pi * i / n_seg
                ca, sa = math.cos(a), math.sin(a)
                rz_local = rz_p * (0.68 if sa < 0 else 1.12)
                # Subtle 3-toe dorsal scallop along the distal front paw
                toe_ripple = 0.0
                if s_t >= 0.65 and sa > 0.10:
                    toe_ripple = 0.004 * sa * math.cos(4.0 * math.acos(max(-1.0, min(1.0, ca))))
                ring.append(p_p + S * (rx_p * ca) + U * (rz_local * sa + toe_ripple))
            rings.append(ring)

        def _paw_pal(k_p, i_p):
            if k_p >= 1 and i_p in (0, 1, 2, n_seg - 2, n_seg - 1):
                return "pink_hi"
            if k_p >= 4:
                return "pink_mid"
            return "pink"

        vr_p = body.loft(rings, _paw_pal, closed=True, cap_start="pink")
        tan_tip = (pts_p[-1] - pts_p[-2]).normalized()
        body.fan(vr_p[-1], pts_p[-1] + tan_tip * 0.014, "pink_mid")

    # --- Dainty kitten head: soft integrated cheeks & gentle jawline below Joe's face, deeply seated ears ---
    body.tag = "head"
    for side in (1, -1):
        body.sphere(
            (0.088 * side, head_c[1] - 0.028, head_c[2] - 0.040),
            0.072,
            0.066,
            0.054,
            "pink",
            segs=12,
            rings=7,
        )
        _mew_ear(side)
    # Integrated gentle kitten chin-jaw cushion (no protruding goatee pill)
    body.sphere((0.0, head_c[1] - 0.036, head_c[2] - 0.068), 0.094, 0.080, 0.052, "pink", segs=12, rings=6)

    # --- Slender, graceful hovering feline S-arch torso ---
    body.tag = "body"
    hip_z, top_z = 0.35, 0.635
    mew_sec = core.Sec(
        [
            (hip_z - 0.045, 0.056, 0.116, 0.108, 0.116),
            (hip_z + 0.035, 0.032, 0.148, 0.138, 0.146),
            (hip_z + 0.105, -0.002, 0.136, 0.128, 0.134),
            (hip_z + 0.175, -0.044, 0.116, 0.108, 0.114),
            (hip_z + 0.235, -0.082, 0.098, 0.092, 0.098),
            (top_z, -0.108, 0.084, 0.080, 0.084),
        ],
        pf=0.95,
        pb=1.0,
    )
    vr_torso = body.loft(
        [mew_sec.ring(z, 24) for z in mew_sec.z],
        lambda k, _i: "pink_mid" if k >= 4 else "pink",
        closed=True,
        cap_end="pink",
    )
    body.fan(vr_torso[0], Vector((0.0, 0.058, hip_z - 0.062)), "pink", closed=True, flip=True)
    L.neck_bridge(body, (0.0, -0.098, top_z - 0.018), 0.084, 0.078, head_c, (1, 1, 1), "pink", segs=16, head_r=head_r)

    # --- Tiny cute poised floating forepaws tucked charmingly near upper chest ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.086 * side, -0.078, 0.562))
        body.sphere(sh, 0.036, 0.036, 0.036, "pink", segs=10, rings=6)
        body.tag = tag
        el = Vector((0.124 * side, -0.136, 0.518))
        paw = Vector((0.070 * side, -0.204, 0.532))
        L.catmull_tube(
            body,
            [sh, el, paw],
            [(0.030, 0.028), (0.024, 0.023), (0.022, 0.020)],
            segs=10,
            samples=3,
            pal_fn="pink",
            cap_start="pink",
            cap_end="pink",
        )
        body.sphere(paw, 0.024, 0.026, 0.020, "pink_mid", segs=8, rings=5)
        fwd_p = (paw - el).normalized()
        in_p = Vector((-0.82 * side, -0.45, 0.25)).normalized()
        up_p = fwd_p.cross(in_p).normalized()
        for j_f in (-1, 0, 1):
            d_f = (fwd_p * 0.62 + in_p * (0.48 + 0.16 * j_f) + up_p * (0.20 * j_f)).normalized()
            f0 = paw + d_f * 0.012
            f1 = paw + d_f * 0.034
            L.catmull_tube(
                body,
                [f0, f1],
                [(0.009, 0.008), (0.006, 0.005)],
                segs=6,
                samples=1,
                pal_fn="pink_hi",
                cap_start="pink_mid",
                cap_end="pink_hi",
                up_hint=up_p,
            )

    # --- Sleek rounded Mew thighs & graceful oversized tapered bunny-kitten hind feet ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.092 * side, 0.020, 0.365), 0.072, 0.084, 0.092, "pink", segs=12, rings=7)
        body.tag = tag
        body.sphere((0.098 * side, 0.018, 0.362), 0.074, 0.086, 0.096, "pink", segs=14, rings=8)
        L.catmull_tube(
            body,
            [
                (0.100 * side, 0.016, 0.342),
                (0.122 * side, -0.028, 0.242),
                (0.114 * side, -0.014, 0.155),
            ],
            [(0.056, 0.058), (0.038, 0.040), (0.034, 0.034)],
            segs=12,
            samples=3,
            pal_fn="pink",
            cap_start="pink",
            cap_end="pink",
        )
        _mew_hind_paw(side)

    # --- SIGNATURE SILHOUETTE: Long, slender, sinuous S-looping pastel-pink tail ending in a
    # plump oval teardrop-bulb tip sweeping visibly outward to the side/top in front & 3/4 views ---
    body.tag = "tail"
    t_ctrl = [
        Vector((0.00, 0.12, 0.34)),
        Vector((0.15, 0.28, 0.26)),
        Vector((0.34, 0.32, 0.35)),
        Vector((0.43, 0.22, 0.56)),
        Vector((0.34, 0.14, 0.78)),
        Vector((0.40, 0.12, 0.94)),
        Vector((0.34, 0.10, 1.01)),
    ]
    pts_t, tans_t = L.catmull_tube(
        body,
        t_ctrl,
        [
            (0.036, 0.036),
            (0.023, 0.023),
            (0.018, 0.018),
            (0.017, 0.017),
            (0.017, 0.017),
            (0.019, 0.019),
            (0.023, 0.021),
        ],
        segs=14,
        samples=5,
        pal_fn="pink",
        cap_start="pink",
        cap_end=None,
    )
    # Seamless plump oval teardrop-bulb tip curving gracefully upward/inward at side-top
    p_neck = pts_t[-1]
    t_dir = Vector((-0.55, -0.10, 0.83)).normalized()
    u_p, v_p = core.ortho_frame(t_dir, Vector((0.0, 0.0, 1.0)))
    bulb_prof = [
        (-0.010, 0.023, 0.021, "pink"),
        (0.018, 0.038, 0.032, "pink"),
        (0.056, 0.056, 0.044, "pink"),
        (0.098, 0.062, 0.048, "pink_mid"),
        (0.136, 0.048, 0.038, "pink_mid"),
        (0.162, 0.026, 0.022, "pink_mid"),
    ]
    pad_rings = []
    for dist, rx_p, rz_p, _pal_p in bulb_prof:
        pad_rings.append(core.axis_ring(p_neck + t_dir * dist, u_p, v_p, rx_p, rz_p, 14))
    vr_pad = body.loft(
        pad_rings,
        lambda k_p, _i: bulb_prof[min(k_p + 1, len(bulb_prof) - 1)][3],
        closed=True,
        cap_start="pink",
    )
    body.fan(vr_pad[-1], p_neck + t_dir * 0.174, "pink_mid")

    bones = [
        ("Root", None, (0.0, 0.0, 0.18), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.12, 0.34), (0.34, 0.18, 0.72)),
        ("Arm.L", "Body", (0.086, -0.078, 0.562), (0.070, -0.204, 0.532)),
        ("Arm.R", "Body", (-0.086, -0.078, 0.562), (-0.070, -0.204, 0.532)),
        ("Leg.L", "Root", (0.098, 0.018, 0.362), (0.124, -0.195, 0.052)),
        ("Leg.R", "Root", (-0.098, 0.018, 0.362), (-0.124, -0.195, 0.052)),
    ]
    w_body, w_tail = L._radial_seam_weight_fns(Vector((0.0, 0.14, 0.34)), half_w=0.14, b_a="Body", b_b="Tail")
    L.finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="hover",
        face_target=head_c,
        weight_overrides={"body": w_body, "tail": w_tail},
    )


# --------------------------------------------------------------------------------------
# 22. JYNX (#124) — Flowing blonde hair cascades + crimson pleated opera gown + gold bodice
# --------------------------------------------------------------------------------------
def build_jynxjoe_ob(spec: dict):
    """Iconic opera-diva Gen-1 Jynx (#124):
    voluminous flowing wavy platinum-blonde hair locks cascading cleanly over both shoulders
    (framing Joe's face cleanly with zero clipping!), tucked sculpted rosy-pink lips cleanly
    below Joe's chin, rich sculpted royal-crimson opera gown with dramatic scalloped flared hem
    & golden-white empire-waist bodice trim, expressive purple-skinned arms with large graceful
    5-finger hands held in an operatic pose, and grounded shoes cleanly underneath the hem.
    """
    head_c = (0.0, -0.055, 0.828)
    head_r = (0.148, 0.140, 0.128)
    col, mat_pal, body, pal = L.setup_late_creature(
        spec,
        pal_extra={
            "plat_hi": "#fff3b0",
            "plat_mid": "#f5da6c",
            "plat_sh": "#d6b038",
            "plat_dk": "#af881e",
            "plate_gold": "#f3cd4a",
            "plate_hi": "#fff4b8",
            "plate_sh": "#c49622",
            "crimson_dk": "#961527",
            "crimson_hi": "#ef4d60",
            "gown_white": "#f8fafc",
            "gown_cream": "#dfe7f4",
            "purple_hi": "#7a52a8",
            "violet_dk": "#3e225e",
            "lip_rose": "#f4649c",
            "lip_hi": "#ff9cc4",
            "lip_dk": "#c83872",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="dark",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=16,
        sculpt_rings=9,
    )

    def _hair_wave_lock(pts_ctrl: list[Vector], rads_ctrl: list[tuple[float, float]], p_hi: str, p_sh: str, side: int = 1):
        """Sculpted 10-sided faceted flowing ribbon-wave hair lock with strictly L/R symmetric shading."""
        pts = core.catmull(pts_ctrl, samples=4)
        rv = core.catmull([Vector((w, t, 0.0)) for w, t in rads_ctrl], samples=4)
        m = len(pts)
        rings = []
        prev_u = None
        for i, (p, r) in enumerate(zip(pts, rv)):
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            if prev_u is None:
                u_v, v_v = core.ortho_frame(tan, Vector((0.0, -1.0, 0.0)))
            else:
                u_v = prev_u - tan * prev_u.dot(tan)
                if u_v.length < 1e-4:
                    u_v, v_v = core.ortho_frame(tan, Vector((0.0, -1.0, 0.0)))
                else:
                    u_v.normalize()
                    v_v = tan.cross(u_v).normalized()
            # Ensure u_v points consistently outward (+side * X) so ring shading is 100% L/R symmetric!
            if u_v.x * side < 0:
                u_v = -u_v
                v_v = tan.cross(u_v).normalized()
            prev_u = u_v
            hw, ht = max(0.006, r.x), max(0.005, r.y)
            ring = []
            for s_i in range(10):
                ang = 2.0 * math.pi * s_i / 10.0
                ring.append(p + u_v * (hw * math.cos(ang)) + v_v * (ht * math.sin(ang)))
            rings.append(ring)
        if side == -1:
            rings = [r[::-1] for r in rings]
        vr = body.loft(rings, lambda k, idx: p_hi if k < m - 3 else p_sh, cap_start=p_hi)
        tan_end = (pts[-1] - pts[-2]).normalized()
        body.fan(vr[-1], pts[-1] + tan_end * 0.016, p_hi)

    body.tag = "head"
    # 1. Sculpted rosy-pink opera-diva lips tucked cleanly below Joe's chin (zero face clipping, zero beak look!)
    with L.mat_slot(body, "gloss"):
        u_ctrl = [
            Vector((-0.050, head_c[1] - head_r[1] * 0.56, head_c[2] - 0.092)),
            Vector((-0.022, head_c[1] - head_r[1] * 0.72, head_c[2] - 0.088)),
            Vector((0.000, head_c[1] - head_r[1] * 0.75, head_c[2] - 0.090)),
            Vector((0.022, head_c[1] - head_r[1] * 0.72, head_c[2] - 0.088)),
            Vector((0.050, head_c[1] - head_r[1] * 0.56, head_c[2] - 0.092)),
        ]
        L.catmull_tube(
            body, u_ctrl,
            [(0.005, 0.005), (0.012, 0.010), (0.011, 0.010), (0.012, 0.010), (0.005, 0.005)],
            segs=8, samples=2, pal_fn="lip_hi", cap_start="lip_dk", cap_end="lip_dk",
        )
        l_ctrl = [
            Vector((-0.046, head_c[1] - head_r[1] * 0.56, head_c[2] - 0.095)),
            Vector((-0.020, head_c[1] - head_r[1] * 0.73, head_c[2] - 0.104)),
            Vector((0.000, head_c[1] - head_r[1] * 0.76, head_c[2] - 0.106)),
            Vector((0.020, head_c[1] - head_r[1] * 0.73, head_c[2] - 0.104)),
            Vector((0.046, head_c[1] - head_r[1] * 0.56, head_c[2] - 0.095)),
        ]
        L.catmull_tube(
            body, l_ctrl,
            [(0.005, 0.005), (0.014, 0.012), (0.015, 0.013), (0.014, 0.012), (0.005, 0.005)],
            segs=8, samples=2, pal_fn="lip_rose", cap_start="lip_dk", cap_end="lip_dk",
        )

    # 2. Voluminous flowing wavy platinum-blonde hair locks cascading cleanly over both shoulders
    # Full smooth parted crown covering top/back of skull cleanly (no little yellow bump, no face clip!)
    with L.mat_slot(body, "matte"):
        body.sphere((0.0, head_c[1] + 0.024, head_c[2] + head_r[2] * 0.36), 0.168, 0.150, 0.118, "plat_mid", segs=16, rings=8)
        for side in (1, -1):
            # Sleek center-parted temple sweep arcing smoothly over sides of head & curling over shoulders
            _hair_wave_lock(
                [
                    Vector((0.012 * side, head_c[1] - 0.022, head_c[2] + head_r[2] * 0.90)),
                    Vector((0.115 * side, head_c[1] - 0.020, head_c[2] + head_r[2] * 0.74)),
                    Vector((0.188 * side, head_c[1] - 0.016, head_c[2] - 0.010)),
                    Vector((0.262 * side, head_c[1] - 0.014, 0.665)),
                    Vector((0.205 * side, head_c[1] - 0.032, 0.495)),
                    Vector((0.258 * side, head_c[1] - 0.034, 0.355)),
                ],
                [(0.038, 0.028), (0.058, 0.040), (0.072, 0.046), (0.084, 0.048), (0.066, 0.040), (0.018, 0.014)],
                "plat_hi", "plat_mid", side=side,
            )
            # Layer 1: Voluminous billowing S-wave lock flaring dramatically at cheek/shoulder & waist
            _hair_wave_lock(
                [
                    Vector((0.024 * side, head_c[1] + 0.014, head_c[2] + head_r[2] * 0.88)),
                    Vector((0.148 * side, head_c[1] + 0.012, head_c[2] + head_r[2] * 0.68)),
                    Vector((0.252 * side, head_c[1] + 0.008, 0.765)),
                    Vector((0.335 * side, head_c[1] + 0.016, 0.610)),
                    Vector((0.255 * side, head_c[1] + 0.020, 0.430)),
                    Vector((0.328 * side, head_c[1] + 0.022, 0.275)),
                ],
                [(0.046, 0.034), (0.074, 0.048), (0.092, 0.054), (0.100, 0.058), (0.082, 0.048), (0.020, 0.014)],
                "plat_hi", "plat_mid", side=side,
            )
            # Layer 2: Outer sweeping S-wave diva lock creating rich silhouette & shoulder cascade
            _hair_wave_lock(
                [
                    Vector((0.042 * side, head_c[1] + 0.042, head_c[2] + head_r[2] * 0.76)),
                    Vector((0.188 * side, head_c[1] + 0.046, 0.860)),
                    Vector((0.312 * side, head_c[1] + 0.056, 0.685)),
                    Vector((0.358 * side, head_c[1] + 0.068, 0.495)),
                    Vector((0.285 * side, head_c[1] + 0.078, 0.330)),
                    Vector((0.342 * side, head_c[1] + 0.086, 0.205)),
                ],
                [(0.050, 0.036), (0.080, 0.048), (0.098, 0.056), (0.092, 0.054), (0.076, 0.044), (0.018, 0.014)],
                "plat_mid", "plat_sh", side=side,
            )

        # Layer 3: 5 sculpted wavy back-cape locks fanning gracefully down the back (symmetric L/R)
        for bx_f, dy_b, z_end, w_b in (
            (0.00, 0.00, 0.21, 0.088),
            (0.095, 0.01, 0.22, 0.084),
            (-0.095, 0.01, 0.22, 0.084),
            (0.185, 0.02, 0.23, 0.078),
            (-0.185, 0.02, 0.23, 0.078),
        ):
            _hair_wave_lock(
                [
                    Vector((bx_f * 0.42, head_c[1] + 0.080, head_c[2] + head_r[2] * 0.44)),
                    Vector((bx_f * 0.82, head_c[1] + 0.146 + dy_b, 0.71)),
                    Vector((bx_f * 1.06, head_c[1] + 0.194 + dy_b, 0.52)),
                    Vector((bx_f * 0.98, head_c[1] + 0.214 + dy_b, 0.36)),
                    Vector((bx_f * 1.10, head_c[1] + 0.204 + dy_b, z_end)),
                ],
                [(w_b * 0.65, 0.040), (w_b, 0.050), (w_b * 1.04, 0.052), (w_b * 0.90, 0.044), (0.018, 0.014)],
                "plat_mid", "plat_dk", side=(1 if bx_f >= 0 else -1),
            )

    # 3. Rich sculpted royal-crimson opera gown with dramatic scalloped flared hem & golden-white empire-waist bodice trim
    body.tag = "body"
    hip_z, top_z = 0.24, 0.700
    segs = 40
    gown_sec = core.Sec(
        [
            (0.044, 0.020, 0.505, 0.455, 0.475),
            (0.115, 0.018, 0.425, 0.385, 0.402),
            (0.200, 0.014, 0.328, 0.298, 0.312),
            (0.315, 0.008, 0.228, 0.208, 0.218),
            (0.455, -0.004, 0.160, 0.150, 0.156),
            (0.555, -0.016, 0.210, 0.180, 0.188),
            (0.625, -0.024, 0.186, 0.160, 0.170),
            (0.655, -0.030, 0.142, 0.126, 0.134),
            (top_z, -0.042, 0.112, 0.102, 0.110),
        ],
        pf=0.90,
        pb=1.0,
    )
    g_rings = [gown_sec.ring(z, segs) for z in gown_sec.z]
    for k_idx, ring in enumerate(g_rings[:5]):
        amp_r = (0.120, 0.094, 0.064, 0.034, 0.012)[k_idx]
        amp_z = (0.016, 0.010, 0.005, 0.0, 0.0)[k_idx]
        for i, v in enumerate(ring):
            ang = 2.0 * math.pi * i / segs
            pleat = math.cos(10.0 * ang)
            fl = 1.0 + amp_r * pleat
            v.x *= fl
            v.y *= fl
            if amp_z > 0.0:
                v.z = max(0.038, v.z + amp_z * pleat)

    def _gown_pal(k: int, i: int) -> str:
        sym_i = core.ring_sym_dist(i, segs)
        if k == 0:
            return "gown_white"
        if k == 1:
            return "crimson_dk" if sym_i % 2 == 0 else "main"
        if k in (2, 3):
            return "crimson_hi" if sym_i % 2 == 0 else "main"
        if k == 4:
            return "plate_gold"
        if k in (5, 6):
            return "main"
        return "dark"

    with L.mat_slot(body, "matte"):
        body.loft(g_rings, _gown_pal, closed=True, cap_start="gown_cream", cap_end="dark")

        # Continuous scalloped white-cream petticoat ruffle peeking cleanly below crimson hem (z=0.028..0.072)
        ruff_rings = []
        for rz, rr_scale, r_amp in ((0.072, 0.440, 0.05), (0.048, 0.495, 0.09), (0.028, 0.515, 0.11)):
            rring = []
            for i in range(segs):
                ang = -math.pi * 0.5 + 2.0 * math.pi * i / segs
                scallop = 1.0 + r_amp * math.cos(10.0 * ang)
                rring.append(Vector((math.cos(ang) * rr_scale * scallop, 0.020 + math.sin(ang) * (rr_scale * 0.90) * scallop, rz + 0.006 * math.cos(10.0 * ang))))
            ruff_rings.append(rring)
        body.loft(ruff_rings, lambda k, i: "gown_white" if k == 1 else "gown_cream", closed=True, cap_start="gown_cream", cap_end="gown_cream")

        # Sculpted royal-crimson sweetheart bustier & flush golden-white empire-waist bodice trim (strictly symmetric!)
        for side in (1, -1):
            body.sphere((0.080 * side, -0.154, 0.560), 0.092, 0.060, 0.066, "main", segs=12, rings=6)
            # Flush golden-white upper sweetheart neckline trim hugging the crimson bodice edge
            L.catmull_tube(
                body,
                [
                    Vector((0.000, -0.188, 0.606)),
                    Vector((0.078 * side, -0.180, 0.624)),
                    Vector((0.154 * side, -0.128, 0.614)),
                    Vector((0.186 * side, -0.042, 0.616)),
                ],
                [(0.015, 0.013), (0.017, 0.015), (0.015, 0.013), (0.013, 0.012)],
                segs=8, samples=2, pal_fn="plate_hi", cap_start="plate_gold", cap_end="plate_sh",
            )
            # Flush golden-white princess seam trim down from bustier to empire waist sash
            L.catmull_tube(
                body,
                [
                    Vector((0.110 * side, -0.168, 0.564)),
                    Vector((0.092 * side, -0.155, 0.512)),
                    Vector((0.076 * side, -0.144, 0.460)),
                ],
                [(0.011, 0.010), (0.011, 0.010), (0.011, 0.010)],
                segs=6, samples=2, pal_fn="gown_white", cap_start="plate_gold", cap_end="plate_sh",
            )
        # Flush golden-white empire-waist sash + centered golden brooch medallion
        body.rounded_belt_or_collar((0.0, -0.004, 0.460), 0.166, 0.154, 0.042, "plate_gold", "gown_white", segs=24)
        body.sphere((0.0, -0.158, 0.460), 0.032, 0.022, 0.026, "plate_hi", segs=10, rings=5)

        # Puffed royal-crimson shoulder sleeves with crisp golden-white cuff trim seated solidly at shoulders
        for side in (1, -1):
            body.sphere((0.200 * side, -0.012, 0.620), 0.102, 0.096, 0.094, "main", segs=12, rings=6)
            body.sphere((0.242 * side, -0.022, 0.586), 0.074, 0.070, 0.062, "gown_white", segs=10, rings=5)

    L.neck_bridge(body, (0.0, -0.042, top_z - 0.02), 0.102, 0.094, head_c, (1, 1, 1), "dark", head_r=head_r)

    # 4. Expressive purple-skinned diva arms & large graceful 5-finger hands in an operatic pose
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.206 * side, -0.016, 0.618))
        el = Vector((0.358 * side, -0.095, 0.498))
        wr = Vector((0.452 * side, -0.242, 0.592))
        with L.mat_slot(body, "matte"):
            L.catmull_tube(body, [sh, el], [(0.058, 0.054), (0.044, 0.042)], segs=10, samples=2, pal_fn="main", cap_start="main", cap_end="crimson_dk")
            L.catmull_tube(body, [el, wr], [(0.042, 0.040), (0.036, 0.034)], segs=10, samples=2, pal_fn="dark", cap_start="dark", cap_end="purple_hi")
            # Sculpted purple palm & large graceful 5-fingered operatic diva hand (soft rounded fingertips, NO claws!)
            fwd_h = Vector((0.36 * side, -0.88, 0.30)).normalized()
            up_h = Vector((0.0, 0.28, 0.96)).normalized()
            side_h = fwd_h.cross(up_h).normalized() * side
            palm_p1 = wr + fwd_h * 0.038
            palm_p2 = wr + fwd_h * 0.078
            L.catmull_tube(
                body,
                [wr, palm_p1, palm_p2],
                [(0.040, 0.030), (0.054, 0.032), (0.050, 0.026)],
                segs=8, samples=2, pal_fn="purple_hi", cap_start="dark", cap_end="purple_hi", up_hint=up_h,
            )
            # 4 graceful splayed fingers + expressive opposable thumb
            finger_specs = (
                (-0.58, 0.064, 0.015, 0.012),  # pinky
                (-0.18, 0.078, 0.016, 0.012),  # ring
                (0.18, 0.084, 0.016, 0.012),   # middle
                (0.54, 0.074, 0.016, 0.012),   # index
            )
            for f_ang, f_len, f_r0, f_up in finger_specs:
                f_dir = (fwd_h * math.cos(f_ang) + side_h * math.sin(f_ang)).normalized()
                f0 = palm_p2 - fwd_h * 0.008 + side_h * (math.sin(f_ang) * 0.025)
                f1 = f0 + f_dir * (f_len * 0.52) + up_h * (f_up * 1.4)
                f2 = f0 + f_dir * f_len + up_h * (f_up * 0.4)
                L.catmull_tube(
                    body, [f0, f1, f2],
                    [(f_r0, f_r0), (f_r0 * 0.85, f_r0 * 0.85), (f_r0 * 0.65, f_r0 * 0.65)],
                    segs=6, samples=2, pal_fn="purple_hi", cap_start="purple_hi", cap_end="purple_hi",
                )
                body.sphere(f2, f_r0 * 0.68, f_r0 * 0.68, f_r0 * 0.68, "purple_hi", segs=6, rings=4)
            # Graceful thumb
            t0 = palm_p1 - side_h * 0.026 - up_h * 0.008
            t1 = t0 + (fwd_h * 0.60 - side_h * 0.72 + up_h * 0.34).normalized() * 0.042
            t2 = t1 + (fwd_h * 0.72 - side_h * 0.48 + up_h * 0.42).normalized() * 0.036
            L.catmull_tube(
                body, [t0, t1, t2],
                [(0.017, 0.017), (0.015, 0.015), (0.011, 0.011)],
                segs=6, samples=2, pal_fn="purple_hi", cap_start="purple_hi", cap_end="purple_hi",
            )
            body.sphere(t2, 0.012, 0.012, 0.012, "purple_hi", segs=6, rings=4)

    # 5. Grounded opera slippers seated cleanly beneath the scalloped gown hem (z=0, max overlap 0.012m < 0.025m)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.160 * side, -0.320, 0.020), 0.064, 0.125, 0.020, "dark", segs=10, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, 0.24), (0.0, 0.34, 0.24)),
        ("Arm.L", "Body", (0.206, -0.016, 0.618), (0.452, -0.242, 0.592)),
        ("Arm.R", "Body", (-0.206, -0.016, 0.618), (-0.452, -0.242, 0.592)),
        ("Leg.L", "Body", (0.160, -0.28, 0.095), (0.160, -0.320, 0.020)),
        ("Leg.R", "Body", (-0.160, -0.28, 0.095), (-0.160, -0.320, 0.020)),
    ]
    L.finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


OVERHAUL_B_BUILDERS: dict[str, callable] = {
    "jynxjoe": build_jynxjoe_ob,
    "pinsirjoe": build_pinsirjoe_ob,
    "taurosjoe": build_taurosjoe_ob,
    "magikarpjoe": build_magikarpjoe_ob,
    "gyaradosjoe": build_gyaradosjoe_ob,
    "dittojoe": build_dittojoe_ob,
    "eeveejoe": build_eeveelution_ob,
    "vaporeonjoe": build_vaporeonjoe_v34,
    "jolteonjoe": build_jolteonjoe_v34,
    "flareonjoe": build_flareonjoe_v35,
    "porygonjoe": build_porygonjoe_ob,
    "omanytejoe": build_omanytejoe_v35,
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
